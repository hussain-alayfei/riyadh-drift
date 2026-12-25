"""The solid world of a level, still in one piece: road surfaces on three layers, blocks, kerbs, walls, paint, limits, buildings, props.
build.py cuts it into cells afterwards."""
import math, collections, re
import numpy as np, shapely, shapely.ops
from shapely.geometry import LineString, Polygon, Point, MultiPolygon, box, MultiLineString
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from shapely.strtree import STRtree
from geo import *
from net import Net, RANK, num
import config, landmarks, metro

DEEP, SOLID, SLAB, ROOF = -4.2, 4.0, 1.3, -.9     # covers start below DEEP; a ramp is a solid bank up to SOLID; thickness of a bridge; underside of a cover
minus = lambda a, b: a if b is None or b.is_empty else a.difference(b)

def core_area(el, cfg):
    """the wished playing area before it is fitted to the streets, and the road the level follows"""
    lo, la = cfg['origin']; kx, ky = 111320 * math.cos(math.radians(la)), 110800; m = lambda q: ((q[0] - lo) * kx, (q[1] - la) * ky); g = []; sp = None
    if cfg.get('spine'):
        nm, hw = cfg['spine']; nm = [nm] if isinstance(nm, str) else nm; xy = {e['id']: m((e['lon'], e['lat'])) for e in el if e['type'] == 'node'}
        ln = [LineString([xy[n] for n in e['nodes']]) for e in el if e['type'] == 'way' and e.get('tags', {}).get('highway') == hw and e['tags'].get('name:en') in nm and len(e['nodes']) > 1]
        a, b = cfg['clip']; cut = box(-3e4, m((lo, a))[1], 3e4, m((lo, b))[1]) if cfg.get('clip_by', 'lat') == 'lat' else box(m((a, la))[0], -3e4, m((b, la))[0], 3e4)
        sp = unary_union(ln).intersection(cut); side = cfg['side']; big = max(side) if isinstance(side, tuple) else side; q = corner(sp.buffer(big, cap_style='flat'), 40)
        if isinstance(side, tuple):                                  # (left, right) of the road as it runs north or east
            l = min(lines(shapely.ops.linemerge(sp) if sp.geom_type != 'LineString' else sp), key=lambda l: -l.length); c = np.array(l.simplify(3).coords); c = c if (c[-1] - c[0]).sum() > 0 else c[::-1]; one = LineString(c)
            q = q.intersection(corner(unary_union([one.buffer(side[0], single_sided=True, cap_style='flat'), one.buffer(-side[1], single_sided=True, cap_style='flat'), one.buffer(30)]), 60))
        g.append(q)
    for p in cfg.get('more', []): g.append(Polygon([m(q) for q in p]))
    for p in cfg.get('poly', []): g.append(Polygon(p))
    for q in cfg.get('rect', []): g.append(box(*q))                  # metres from the origin
    return unary_union(g), sp

class World: pass

def ends(W):
    """where big roads are closed at the limit: one turnaround between the two directions, so that traffic can go round (invented)"""
    N = W.net; out = []; P = []; rim = W.play.boundary; play = W.play; shapely.prepare(play); inn = lambda c, s: play.contains(Point(c['P'].at(min(max(s, 0), c['P'].L))))
    for c in N.C:
        if c['minor'] or c['link'] or not c['one'] or c['rank'] > 4: continue
        x = c['P'].g.intersection(rim)
        for q in getattr(x, 'geoms', [x]):
            if q.is_empty or q.geom_type != 'Point': continue
            s = float(c['P'].proj([(q.x, q.y)])[0][0]); h = float(c['P'].head(s)); a, b = inn(c, s - 6), inn(c, s + 6)
            if a != b: P.append(dict(c=c, s=s, out=a, h=h if a else h + math.pi, p=np.array([q.x, q.y])))
    used = set()
    for i, u in enumerate(P):
        if i in used or not u['out']: continue
        d = np.array([math.cos(u['h']), math.sin(u['h'])]); n = np.array([-d[1], d[0]]); lat = lambda j: float((P[j]['p'] - u['p']) @ n)
        g = [j for j, v in enumerate(P) if j not in used and math.cos(v['h'] - u['h']) > .9 and abs((v['p'] - u['p']) @ d) < 45 and abs(lat(j)) < 75]; o, k = [j for j in g if P[j]['out']], [j for j in g if not P[j]['out']]
        if not k: continue
        o = [j for j in o if lat(j) < max(map(lat, k))]; k = [j for j in k if o and lat(j) > min(map(lat, o))]; ok = False
        if not o or not k: continue
        for back in (15, 30, 45, 65, 90, 120):                                    # not where the road dives or climbs
            mid = u['p'] + d * (min(float((P[j]['p'] - u['p']) @ d) for j in o + k) - back); A, B = mid + n * (min(map(lat, o)) - 7), mid + n * (max(map(lat, k)) + 7); l = LineString([A, B]); ids = []; ok = True
            for j in o + k:
                c = P[j]['c']; x = c['P'].g.intersection(l)
                if x.is_empty: continue
                x = getattr(x, 'geoms', [x])[0]; s = float(c['P'].proj([(x.x, x.y)])[0][0]); ids.append((j, N.part(c, s)['id'])); ok = ok and np.abs(N.z(c['i'], np.linspace(max(0, s - 12), min(c['P'].L, s + 12), 7))).max() < .02
            ok = ok and any(P[j]['out'] for j, _ in ids) and any(not P[j]['out'] for j, _ in ids) and not l.intersects(W.under) and not l.intersects(W.overp)
            if ok: break
        if not ok: continue
        used |= set(g); out.append(dict(p=[tuple(np.round(A, 2).tolist()), tuple(np.round(B, 2).tolist())], join=[w for _, w in ids], n=3 if any(P[j]['c']['k'] == 'motorway' for j in o) else 2))
    lm = unary_union([g for v in W.lmpoly.values() for _, g in v]) if W.lmpoly else Polygon()
    for c in N.C:                                                    # a street with both directions on one carriageway gets a round turning place before the barrier
        if c['minor'] or c['link'] or c['one'] or c['rank'] > 4: continue
        x = c['P'].g.intersection(rim)
        for q in getattr(x, 'geoms', [x]):
            if q.is_empty or q.geom_type != 'Point': continue
            s = float(c['P'].proj([(q.x, q.y)])[0][0]); a, b = inn(c, s - 6), inn(c, s + 6)
            if a == b: continue
            m = s - 18 if a else s + 18; h = float(c['P'].head(min(max(m, 0), c['P'].L))) + (0 if a else math.pi)
            if not 34 < m < c['P'].L - 34 or np.abs(N.z(c['i'], np.linspace(m - 30, m + 14, 9))).max() > .02: continue
            p = c['P'].at(np.array([m]))[0]; disc = Point(p).buffer(12.5)
            if play.contains(disc.buffer(-1)) or play.intersection(disc).area > .8 * disc.area:
                if not disc.intersects(lm): out.append(dict(bulb=[r2(p[0]), r2(p[1]), round(h, 4)], w=r2(N.part(c, m)['w'])))
    return out

def build(el, cfg):
    W = World(); W.cfg = cfg; W.el = el; W.core, W.spine = core_area(el, cfg); W.show = W.core.buffer(cfg.get('margin', 150), join_style='mitre'); W.net = N = Net(el, cfg, W.show.buffer(60)); W.warn = N.warn
    surfaces(W); blocks(W); metro.run(W); W.bld = [b for b in W.bld if b['lm'] or not b['near'] or not W.railzone.intersects(b['g'])]; W.ball = unary_union([b['g'] for b in W.bld if b['near']]); limits(W); return W

# ---------------------------------------------------------------- surfaces of the three layers
def surfaces(W):
    N = W.net; keep = []; near = W.show.buffer(2); shapely.prepare(near)
    for d in N.decks:                                                # nothing beyond the rim of the level
        S = np.arange(d['a'], d['b'], 2.); m = np.nonzero(shapely.contains_xy(near, *N.C[d['c']]['P'].at(S).T))[0]
        for g in (np.split(m, np.nonzero(np.diff(m) > 1)[0] + 1) if len(m) else []):
            if len(g) > 4: keep.append(dict(d, a=d['a'] if g[0] == 0 else float(S[g[0]]), b=d['b'] if g[-1] == len(S) - 1 else float(S[g[-1]])))
    N.decks = keep; W.D = []; pieces = collections.defaultdict(list); W.mouth = []
    for d in N.decks:
        c = N.C[d['c']]; P = c['P']; n = max(2, int(math.ceil((d['b'] - d['a']) / 5)) + 1); S = np.linspace(d['a'], d['b'], n)
        ws = np.array([N.part(c, q)['w'] for q in S]); k = min(5, n // 2 * 2 - 1)
        if k > 1: ws = np.convolve(np.pad(ws, k // 2, mode='edge'), np.ones(k) / k, 'valid')
        hl = ws / 2
        if c['one'] and not c['minor']:                              # two directions that touch in a narrow cut share the middle
            for e in N.decks:
                o = N.C[e['c']]
                if e['lay'] != d['lay'] or o is c or not o['one'] or o['minor'] or not o['P'].g.dwithin(P.g, 20): continue
                q = P.at(S); so, _ = o['P'].proj(q); v = o['P'].at(so); h = P.head(S); si = (v[:, 0] - q[:, 0]) * -np.sin(h) + (v[:, 1] - q[:, 1]) * np.cos(h); m = (np.cos(o['P'].head(so) - h) < -.9) & (si > 3) & (so > e['a'] - 1) & (so < e['b'] + 1); hl = np.where(m, np.minimum(hl, si / 2), hl)
        L, R = P.off(S, hl), P.off(S, -ws / 2); z = np.interp(S, c['S'], c['Z']); lay = d['lay']; z = np.minimum(z, 0) if lay < 0 else np.maximum(z, 0)
        q = [Polygon([L[i], R[i], R[i + 1], L[i + 1]]) for i in range(n - 1)]; q = [g if g.is_valid else g.buffer(0) for g in q]
        tun = np.array([N.part(c, (S[i] + S[i + 1]) / 2)['tun'] for i in range(n - 1)]); zm = (z[:-1] + z[1:]) / 2
        W.D.append(dict(d, S=S, L=L, R=R, z=z, w=ws, hl=hl, q=q, zm=zm, tun=tun, P=P, poly=unary_union(q)))
        for i, e in ((0, d['a']), (n - 1, d['b'])):
            if abs(z[i]) < .06: W.mouth.append((lay, LineString([L[i], R[i]])))
    U = [d for d in W.D if d['lay'] < 0]; O = [d for d in W.D if d['lay'] > 0]; J = lambda g: unary_union(g).buffer(.02).buffer(-.02) if g else Polygon()
    W.under = J([d['poly'] for d in U]); W.overp = J([d['poly'] for d in O])
    deep = J([q for d in U for q, z in zip(d['q'], d['zm']) if z < DEEP]); W.bank = J([q for d in O for q, z in zip(d['q'], d['zm']) if z < SOLID])
    # ways on the ground: what is left of each way after the pieces in the decks
    W.G = []; dk = collections.defaultdict(list)
    for d in N.decks: dk[d['c']].append((d['a'], d['b']))
    for r in N.R.values():
        a, b = r['a'], r['b']; cuts = [(u, v) for u, v in dk[r['c']] if v > a + .05 and u < b - .05]; free = [(a, b, 0, 0)]
        for u, v in cuts: free = [x for p, q, m, n in free for x in (((p, min(q, u), m, 1) if u < q else (p, q, m, n)), ((max(p, v), q, 1, n) if v > p else (p, q, m, n))) if x[1] - x[0] > .3 and (x[1] <= u + .01 or x[0] >= v - .01)] if True else free
        for p, q, m, n in sorted(set(free)):
            g = LineString(N.C[r['c']]['P'].cut(p, q)); bf = g.buffer(r['w'] / 2, cap_style='flat', join_style='round')
            if r['minor']: bf = unary_union([bf] + [Point(g.coords[i]).buffer(r['w'] / 2) for i, at in ((0, m), (-1, n)) if not at])
            W.G.append(dict(r=r, a=p, b=q, g=g, buf=bf))
    hard = [g for g in W.G if not g['r'].get('flat')]                 # lanes over open paving have no road surface of their own
    for c in N.C:                                                    # round fill where two ways of one road meet at an angle
        if c['minor']: continue
        for p, q in zip(c['parts'], c['parts'][1:]):
            if not any(u - .5 < p['b'] < v + .5 for u, v in dk[c['i']]): pieces['fill'].append(Point(c['P'].at(p['b'])).buffer(min(N.R[p['w']]['w'], N.R[q['w']]['w']) / 2 - .02))
    pieces['fill'] += [Point(q['bulb'][:2]).buffer(12.5) for q in W.cfg.get('bulbs', [])]
    major = [g for g in W.G if not g['r']['minor']]; allb = unary_union([g['buf'] for g in hard] + pieces['fill'] + [Polygon(q) for q in W.cfg.get('tarmac', [])])
    # covers: everything on the ground that passes over a deep cut, and the tunnels
    top = unary_union([g['buf'].buffer(2.2 if not g['r']['minor'] else 1.4, cap_style='flat', join_style='mitre') for g in hard if g['g'].distance(deep) < 12]) if not deep.is_empty else Polygon()
    # where two ways meet at an angle their straight ends leave a notch: a round piece as wide as the narrower one closes it, else the wall of the cut juts into the road
    at = collections.defaultdict(list); [at[(round(q[0], 1), round(q[1], 1))].append(g['r']['w'] / 2 + (2.2 if not g['r']['minor'] else 1.4)) for g in hard if not deep.is_empty and g['g'].distance(deep) < 12 for q in (g['g'].coords[0], g['g'].coords[-1])]
    top = unary_union([top] + [Point(k).buffer(sorted(v)[-2]) for k, v in at.items() if len(v) > 1])
    cv = unary_union([deep.intersection(top)] + [q for d in U for q, z, t in zip(d['q'], d['zm'], d['tun']) if t and z < DEEP]).buffer(0)
    cv = cv.buffer(-1.2, join_style='mitre').buffer(1.2, join_style='mitre').buffer(4, join_style='mitre').buffer(-4, join_style='mitre').intersection(deep)
    if not deep.is_empty: cv = unary_union([cv, deep.intersection(unary_union([g['buf'].buffer(1.3, cap_style='flat', join_style='mitre') for g in hard if not g['r']['minor'] and g['g'].distance(deep) < 12]))]).buffer(.05).buffer(-.05)   # the smoothing above may leave a spike: never into a road
    W.cover = unary_union([p for p in polys(cv) if p.area > 45]); W.open = minus(W.under, W.cover).buffer(-.01).buffer(.01); W.open = unary_union([p for p in polys(W.open) if p.area > 1])
    # the streets on the ground
    st = tiled(allb, lambda g: corner(g, .9)); mj = tiled(unary_union([g['buf'] for g in major] + pieces['fill']), lambda g: corner(g, 7)); gap = [p for p in polys(mj.difference(st)) if p.area < 60]
    lots = []
    for e in N.way.values():
        t = e.get('tags', {})
        if t.get('amenity') == 'parking' and t.get('parking', 'surface') in ('surface', 'yes', 'street_side') and not t.get('building') and len(e['nodes']) > 3 and int(num(t.get('layer', 0)) or 0) >= 0:
            p = Polygon([N.xy[n] for n in e['nodes'] if n in N.xy]).buffer(0)
            if p.area > 80 and p.intersects(W.show): lots.append(p)
    W.lots = unary_union(lots) if lots else Polygon(); road = tiled(unary_union([st] + [g.buffer(.02) for g in gap] + ([W.lots] if lots else [])), lambda g: corner(g, .8, 4))
    raw = buildings_raw(W); del W.el; W.road = road.intersection(W.show)
    lm = [g for v in W.lmpoly.values() for _, g in v]                # hand-made buildings do not give way, so the street beside them does
    if lm: W.road = W.road.difference(unary_union(lm).buffer(1.2, join_style='mitre'))
    W.road = minus(minus(W.road, W.open), W.bank).simplify(.05); W.road = unary_union([p for p in polys(W.road.buffer(0)) if p.area > 12])
    W.raw = raw

def buildings_raw(W):
    N = W.net; out = []; lm = landmarks.owners(W.cfg); high = landmarks.heights(); reach = W.show.buffer(W.cfg.get('far', 500)); W.lmpoly = {}
    relo = {}
    for e in N.rel:
        t = e.get('tags', {})
        if t.get('building') or t.get('building:part'):
            for m in e['members']:
                if m['type'] == 'way' and m['role'] in ('outer', '') and m['ref'] in N.way: relo[m['ref']] = (e['id'], t)
    for i, e in N.way.items():
        t = e.get('tags', {}); src = i
        if i in relo and not t.get('building'): src, t = relo[i]
        if i in W.cfg.get('nobuild', ()): continue
        if W.cfg.get('metro') and t.get('railway') == 'station' and i not in lm: continue                              # street entrances: the metro module builds them
        if not t.get('building') or t['building'] in ('no', 'construction', 'roof') and i not in lm: continue
        if (num(t.get('layer', 0)) or 0) < 0 or t.get('location') == 'underground': continue
        nd = [N.xy[n] for n in e['nodes'] if n in N.xy]
        if len(nd) < 4: continue
        g = Polygon(nd).buffer(0); g = max(polys(g), key=lambda q: q.area, default=None)
        if g is None or g.area < 12: continue
        h = high.get(i) or num(t.get('height')) or (num(t.get('building:levels')) or 0) * 3.6 or None; near = g.intersects(W.show)
        if not near and not (h and h >= 30 and g.intersects(reach)): continue
        k = lm.get(i) or lm.get(src)
        if k: W.lmpoly.setdefault(k, []).append((i, g))
        out.append(dict(i=i, t=t, g=g, h=h, lm=k, near=near))
    for k, (lon, lat, l, w, a, h) in enumerate(W.cfg.get('boxes', [])):      # tall buildings that are newer than the map
        x, y = N.m(lon, lat); c, s = math.cos(a), math.sin(a); g = Polygon([(x + u * c - v * s, y + u * s + v * c) for u, v in ((-l / 2, -w / 2), (l / 2, -w / 2), (l / 2, w / 2), (-l / 2, w / 2))]).buffer(-3).buffer(3, quad_segs=3)
        if g.intersects(reach) and not any(o['g'].intersection(g).area > .3 * g.area and (o['h'] or 0) >= h for o in out): out.append(dict(i=-9000 - k, t={'building': 'commercial'}, g=g, h=h, lm=None, near=g.intersects(W.show)))
    # planted ground and houses that are not on the map, only where a level asks for them (Diriyah: palm valley, old houses)
    W.groves = []
    for q in W.cfg.get('groves', []):
        g = Polygon(q['p']) if 'p' in q else (lambda l: l.buffer(q['d'][1]).difference(l.buffer(q['d'][0])))(LineString([N.xy[n] for n in N.way[q['way']]['nodes'] if n in N.xy]))
        W.groves.append(g.intersection(box(*q['box'])) if 'box' in q else g)
    fill = []; W.filler = W.cfg.get('filler', [])
    if W.filler: base = unary_union([o['g'].buffer(5) for o in out] + [v for q in W.groves for v in polys(q.buffer(3))] + [W.road.buffer(7) if hasattr(W, 'road') and W.road else Polygon(), W.lots.buffer(7)] + [g['buf'].buffer(8) for g in W.G]); shapely.prepare(base)
    for k, q in enumerate(W.filler):                                 # low houses along bent lanes, some gaps
        z = Polygon(q['p']).intersection(W.show.buffer(-6)); R = rnd('fill', k); a = q.get('a', .3); c, s = math.cos(a), math.sin(a); X0, Y0, X1, Y1 = Polygon([(x * c + y * s, y * c - x * s) for x, y in z.convex_hull.exterior.coords]).bounds if not z.is_empty else (0, 0, 0, 0); row = 0
        for v in np.arange(Y0, Y1, 16.):
            row += 1; u = X0 + R.uniform(0, 6); v += 7 * (row // 2)                                     # two rows back to back, then a lane
            while u < X1 and v < Y1:
                w, d = R.uniform(9, 15), R.uniform(9, 13); ang = a + R.uniform(-.09, .09); x, y = u + w / 2, v + R.uniform(-1, 1); x, y = x * c - y * s, x * s + y * c; ca, sa = math.cos(ang), math.sin(ang)
                g = Polygon([(x + i * ca - j * sa, y + i * sa + j * ca) for i, j in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))])
                if R.random() < q.get('share', .7) and z.contains(g) and not base.intersects(g): fill.append(dict(i=-5000 - len(fill), t={'building': 'house'}, g=g, h=None, lm=None, near=True))
                u += w + R.uniform(1.5, 6)
    for k, q in enumerate(W.cfg.get('rows', [])):                    # quarters where the map has the streets but not the houses: rows along every street (invented)
        z = Polygon(q['m'] if 'm' in q else [N.m(*v) for v in q['p']]).intersection(W.show.buffer(-2)); near_ = [g['buf'] for g in W.G if g['buf'].intersects(z)] + [d['poly'].buffer(3) for d in W.D if d['poly'].intersects(z)] + [o['g'].buffer(1.5) for o in out if o['g'].intersects(z)] + [p.buffer(2) for p in polys(W.lots) if p.intersects(z)]
        for b in polys(z.difference(unary_union(near_))):
            c = b.representative_point(); R = rnd('rows', k, round(c.x), round(c.y)); D = q.get('d', 16)
            for p in polys(b.buffer(-q.get('set', 4.6), join_style='mitre')):
                p = orient(p.simplify(1.2), 1); done = []; fit = p.buffer(.3); shapely.prepare(fit)
                if p.area < 90: continue
                for e in sorted(zip(p.exterior.coords, p.exterior.coords[1:]), key=lambda e: -math.dist(*e)):
                    L = math.dist(*e); u = 0.
                    if L < 9: continue
                    ux, uy = (e[1][0] - e[0][0]) / L, (e[1][1] - e[0][1]) / L
                    while u < L - 8:
                        w = min(R.uniform(*q.get('w', (15, 34))), L - u); w = L - u if L - u - w < 9 else w; ok = False
                        for d in (D * R.uniform(.9, 1.1), D * .7, D * .5):
                            g = Polygon([(e[0][0] + ux * i - uy * j, e[0][1] + uy * i + ux * j) for i, j in ((u, 0), (u + w, 0), (u + w, d), (u, d))])
                            if fit.contains(g) and not any(g.intersection(o).area > .5 for o in done): ok = True; break
                        if not ok: u += 3; continue
                        done.append(g); u += w + R.choice([.0, .0, .0, 1.2, 4])
                        if R.random() < q.get('share', .94): fill.append(dict(i=-20000 - len(fill), t={'building': q.get('kind', 'yes')}, g=g.buffer(-.04, join_style='mitre'), h=None, lm=None, near=True))
    W.marks = landmarks.outlines(W.el, dict(W.cfg, _in=lambda x, y: W.show.contains(Point(x, y))))
    for k, g in landmarks.feet(W.marks).items():                       # the ground a finished model covers, also where OpenStreetMap has no building
        if g.intersects(W.show): W.lmpoly.setdefault(k, []).append((0, g))
    solid = unary_union([g for v in W.lmpoly.values() for _, g in v]).buffer(6) if W.lmpoly else Polygon()
    return out + [b for b in fill if not b['g'].intersects(solid)]

# ---------------------------------------------------------------- blocks, kerbs, walls of the cuts
def blocks(W):
    N = W.net; cfg = W.cfg; hole = unary_union([W.open, W.bank]); free = minus(W.show.difference(W.road), hole); bl = [p for p in polys(free) if p.area > 5]
    # buildings give way to the road, never the other way round
    rb = tiled(W.road, lambda g: g.buffer(.35, quad_segs=2)); rt = STRtree(polys(rb)); rp = polys(rb); ho = hole.buffer(.6); keep = []; shapely.prepare(ho)
    for b in W.raw:
        g = b['g']
        if b['near'] and not b['lm']:
            hit = [rp[j] for j in rt.query(g, predicate='intersects')]; c = g.difference(unary_union(hit)) if hit else g
            if ho.intersects(c): c = c.difference(ho)
            c = max(polys(c.buffer(-.4, join_style='mitre').buffer(.4, join_style='mitre')), key=lambda q: q.area, default=None)
            if c is None or c.area < 12 or c.area < .45 * g.area: continue
            b['g'] = c if c.area < g.area - .5 else g
        keep.append(b)
    # one building inside another: keep the higher one
    T = STRtree([b['g'] for b in keep]); drop = set()
    for i, j in zip(*T.query([b['g'].buffer(-.6) for b in keep], predicate='intersects')):
        if i < j and i not in drop and j not in drop:
            a, b = keep[i], keep[j]; x = a['g'].intersection(b['g']).area; sm, bg = (i, j) if a['g'].area < b['g'].area else (j, i); p, q = keep[sm], keep[bg]
            if x < .5 * p['g'].area: continue
            if x > .7 * q['g'].area: drop.add(sm if q['lm'] or (not p['lm'] and (q['h'] or 0) >= (p['h'] or 0)) else bg)   # drawn twice
            elif not p['lm'] and (p['h'] or 0) <= (q['h'] or 0) + 3: drop.add(sm)                                             # a low part inside; a tower on its podium stays
    W.bld = [b for i, b in enumerate(keep) if i not in drop]; W.ball = unary_union([b['g'] for b in W.bld if b['near']])
    green, sandy = [], []
    for e in N.way.values():
        t = e.get('tags', {}); u = t.get('leisure') in ('park', 'garden', 'pitch', 'playground') or t.get('landuse') in ('grass', 'forest', 'plant_nursery', 'village_green', 'recreation_ground') or t.get('natural') in ('scrub', 'shrubbery', 'wood', 'grassland'); v = t.get('natural') in ('sand', 'bare_rock') or t.get('landuse') in ('construction', 'greenfield', 'brownfield')
        if (u or v) and len(e['nodes']) > 3:
            p = Polygon([N.xy[n] for n in e['nodes'] if n in N.xy]) if sum(n in N.xy for n in e['nodes']) > 3 else None
            if p is not None: p = p.buffer(0); (green if u else sandy).append(p) if p.intersects(W.show) else None
    green += [Polygon(q) for q in cfg.get('lawn', [])]; green = unary_union(green + W.groves) if green or W.groves else Polygon(); sandy = unary_union(sandy) if sandy else Polygon()
    paved = unary_union([Polygon([N.m(*q) for q in p]) for p in cfg.get('paved', [])]) if cfg.get('paved') else Polygon()
    walk, pave, soil, sand, W.thin = [], [], [], [], []; W.blocks = bl
    # how much of each block is built on
    BT = STRtree(bl); full = np.zeros(len(bl)); nb = [b for b in W.bld if b['near']]
    for u, v in zip(*BT.query([b['g'].representative_point() for b in nb], predicate='within')): full[v] += nb[u]['g'].area
    for j, b in enumerate(bl):
        inner = b.buffer(-3.2); mean = 2 * b.area / b.length
        if inner.is_empty or inner.area < .22 * b.area or (mean < 9 and b.area > 60 and full[j] == 0):
            c = b.buffer(-.55); walk.append(b.difference(c)); (pave if paved.intersects(b) and not paved.is_empty else soil).append(c); W.thin.append(b); continue
        walk.append(b.difference(inner)); built = full[j] / inner.area
        g = inner.intersection(green) if not green.is_empty else Polygon(); rest = inner.difference(g) if not g.is_empty else inner
        if not g.is_empty: soil.append(g.difference(W.ball.intersection(box(*g.bounds)).buffer(1.5)) if built > 0 else g); rest = inner.difference(soil[-1])
        s = rest.intersection(sandy) if not sandy.is_empty else Polygon()
        if not s.is_empty: sand.append(s); rest = rest.difference(s)
        (sand if built < .12 and inner.area > 1500 and not rest.intersects(paved) else pave).append(rest)
    clean = lambda v: [p for g in v for p in polys(g.simplify(.04)) if p.area > .5]
    W.walk, W.pave, W.soil, W.sand = map(clean, (walk, pave, soil, sand)); W.raised = unary_union(bl)
    # kerbs: edge of the road, road on the left, not at the rim of the world, not where a cut or a ramp begins
    no = unary_union([W.show.boundary.buffer(.3), hole.buffer(.25)]); shapely.prepare(no); W.curbs = []
    for p in polys(W.road):
        p = orient(p, 1)
        for q in [p.exterior, *p.interiors]: W.curbs += [q] if not no.intersects(q) else merge_dir(LineString(q.coords).difference(no))
    W.dw = []
    def wall(g, layer, kind, z0, z1, skip, out=True):
        """walls along the edge of an area. out: the road is outside the area, so the outside lies on the left"""
        for p in polys(g):
            p = orient(p, -1 if out else 1)
            for q in [p.exterior, *p.interiors]:
                for l in merge_dir(minus(LineString(q.coords), skip)):
                    if l.length < .3: continue
                    c = np.array(shapely.segmentize(l, 6).coords); a, b = z0(c), z1(c); W.dw.append((layer, kind, np.c_[c, a, b]))
    cap = lambda lay: unary_union([l.buffer(.7, cap_style='square') for y, l in W.mouth if y == lay]) if any(y == lay for y, _ in W.mouth) else Polygon()
    mu, mo = cap(-1), cap(1); Z = lambda lay: (lambda c: deck_z(W, lay, c)); k = lambda v: (lambda c: np.full(len(c), float(v)))
    if not W.under.is_empty:
        wall(W.under, -1, 'retaining', Z(-1), k(0), mu, out=False)
        wall(W.open.buffer(.32, join_style='mitre'), 0, 'parapet', k(0), k(.95), mu)
    if not W.overp.is_empty:
        zo = Z(1); wall(W.overp, 1, 'parapet', zo, lambda c: zo(c) + .95, mo, out=False); wall(W.bank, 0, 'retaining', k(0), zo, mo); piers(W)
    for d in W.D:                                                    # a barrier in the middle where both directions share one deck
        m = np.nonzero(d['hl'] < d['w'] / 2 - .001)[0]
        for g in (np.split(m, np.nonzero(np.diff(m) > 1)[0] + 1) if len(m) else []):
            if len(g) > 1 and math.sin(float(d['P'].head(d['S'][g[0]]))) > 0: q = d['P'].off(d['S'][g], d['hl'][g] - .14)[::-1]; z = d['z'][g][::-1]; W.dw.append((d['lay'], 'parapet', np.c_[q, z, z + .95]))
    W.covers = [p for p in polys(W.cover) if p.area > 20]

def merge_dir(g):
    """joins line pieces end to start, never turns one round"""
    L = [list(l.coords) for l in lines(g) if l.length > .05]; key = lambda p: (round(p[0], 3), round(p[1], 3)); st = {}
    for i, l in enumerate(L): st.setdefault(key(l[0]), []).append(i)
    used = [False] * len(L); out = []; ends = {key(l[-1]) for l in L}
    for i in sorted(range(len(L)), key=lambda i: key(L[i][0]) in ends):
        if used[i]: continue
        used[i] = True; c = L[i]
        while True:
            n = [j for j in st.get(key(c[-1]), []) if not used[j]]
            if not n: break
            used[n[0]] = True; c = c + L[n[0]][1:]
        out.append(LineString(c))
    return out

def deck_z(W, lay, c):
    """height of the road of a layer beside or on it, at points c"""
    c = np.asarray(c, float)[:, :2]; best = np.full(len(c), 1e9); z = np.zeros(len(c))
    for d in W.D:
        if d['lay'] != lay: continue
        x0, y0, x1, y1 = d['poly'].bounds; m = np.nonzero((c[:, 0] > x0 - 6) & (c[:, 0] < x1 + 6) & (c[:, 1] > y0 - 6) & (c[:, 1] < y1 + 6))[0]
        if not len(m): continue
        if 'sub' not in d: d['sub'] = Path(d['P'].cut(d['a'], d['b']))
        s, o = d['sub'].proj(c[m]); v = np.interp(s + d['a'], d['S'], d['z']); e = np.abs(o) - np.interp(s + d['a'], d['S'], d['w']) / 2; g = e < best[m] - .01; best[m[g]] = e[g]; z[m[g]] = v[g]
    return z

def piers(W):
    rd = W.road.buffer(.8); ot = W.open.buffer(.5)
    for d in W.D:
        if d['lay'] < 0: continue
        s = d['a'] + 10
        while s < d['b']:
            z = float(np.interp(s, d['S'], d['z'])); step = 26
            if z > SOLID + 1:
                for k in (0, 4, -4, 8, -8, 12, -12):
                    q = s + k
                    if not d['a'] < q < d['b'] or np.interp(q, d['S'], d['z']) < SOLID + .8: continue
                    w = float(np.interp(q, d['S'], d['w'])) * .3; a = float(d['P'].head(q)); c = d['P'].at(q); f = lambda u, v: (c[0] + math.cos(a) * u - math.sin(a) * v, c[1] + math.sin(a) * u + math.cos(a) * v)
                    r = Polygon([f(-.7, -w), f(.7, -w), f(.7, w), f(-.7, w)])
                    if r.intersects(rd) or r.intersects(ot): continue
                    p = np.array(orient(r, -1).exterior.coords); W.dw.append((0, 'pier', np.c_[p, np.zeros(len(p)), np.full(len(p), float(np.interp(q, d['S'], d['z'])) - SLAB + .02)])); s = q; break
            s += step

# ---------------------------------------------------------------- where the player may drive
def limits(W):
    N = W.net; core = W.core; shapely.prepare(core); bl = [b for b in W.blocks if core.intersects(b)]; pick = []
    for b in bl:
        x = b.intersection(core); big = b.area > W.cfg.get('big', 60000)
        if x.area > .5 * b.area: pick.append(x if big else b)
        elif big or x.area > 15000: pick.append(x)
    R0 = unary_union(pick); shapely.prepare(R0); reach = core.buffer(40); shapely.prepare(reach); st = []
    for g in W.G:                                                    # whole streets beside the chosen blocks
        r = g['r']
        if not reach.intersects(g['g']): continue
        n = max(2, int(g['g'].length / 8)); q = [g['g'].interpolate((i + .5) / n, normalized=True) for i in range(n)]; ok = list(shapely.dwithin(R0, q, r['w'] / 2 + 6))
        run = []; L = g['g'].length / n
        for i, k in enumerate(ok + [False]):
            if k: run.append(i)
            elif run:
                a, b = run[0] * L, (run[-1] + 1) * L
                if b - a > 14: st.append(shapely.ops.substring(g['g'], a, b).buffer(r['w'] / 2 + .3, cap_style='flat'))
                run = []
    st += [Polygon(q).buffer(.3) for q in W.cfg.get('tarmac', [])]
    for p in polys(W.lots):                                          # car parks belong to it: the best places to drift
        x = p.intersection(core)
        if x.area > .5 * p.area or x.area > 3000: st.append((p if x.area > .5 * p.area and p.area < 60000 else x).buffer(.3))
    M = lambda g, r: tiled(g, lambda q: q.buffer(r, join_style='mitre')); R = tiled(unary_union([R0, *st]), lambda g: g.buffer(7, join_style='mitre').buffer(-7, join_style='mitre')); wide = M(R, 40)
    R = tiled(unary_union([R, W.open.intersection(wide), W.bank.intersection(wide)]), lambda g: g.buffer(9, join_style='mitre').buffer(-9, join_style='mitre'))
    ends = W.core.buffer(12, join_style='mitre'); R = R.intersection(ends) if W.cfg.get('hard', True) else R
    apron = M(R, 5).difference(W.road); inn = M(R, -3); shapely.prepare(inn); R = unary_union([R, apron]).difference(unary_union([b['g'] for b in W.bld if b['near'] and not inn.contains(b['g'].representative_point())]))
    R = tiled(R, lambda g: g.buffer(-1.6, join_style='mitre').buffer(1.6, join_style='mitre')); R = max(polys(R), key=lambda p: p.area); way = unary_union([W.road, W.open, W.overp])        # a hole that is mostly carriageway is a gap between two street pieces, not a closed block: it would fence off the street
    R = Polygon(R.exterior, [h for h in R.interiors if Polygon(h).area > 400 and Polygon(h).difference(W.ball).area > 200 and Polygon(h).intersection(way).area < .3 * Polygon(h).area]).simplify(.15)
    W.play = R; W.jersey, W.fence, W.walls = [], [], []; rim = R.boundary.buffer(3); bz = W.ball.intersection(rim).buffer(.5); low = unary_union([q for d in W.D for q, z in zip(d['q'], d['zm']) if abs(z) < 1.3] or [Polygon()]).buffer(.4); rd = unary_union([W.road.intersection(rim).buffer(-.15), low.intersection(rim)]); hole = unary_union([W.open, W.bank]).buffer(.45)
    def run_(l, step, out):
        n = max(1, round(l.length / step))
        for i in range(n):
            a, b = l.interpolate(i / n, normalized=True), l.interpolate((i + 1) / n, normalized=True); out.append((( a.x + b.x) / 2, (a.y + b.y) / 2, math.atan2(b.y - a.y, b.x - a.x), a.distance(b)))
    W.closed = []
    for q in [R.exterior, *R.interiors]:
        e = LineString(q.coords); on = e.intersection(rd)
        for l in lines(shapely.ops.linemerge(on) if on.geom_type == 'MultiLineString' else on): run_(l.simplify(.3), 3.0, W.jersey); W.closed.append(l)
        off = e.difference(rd).difference(bz).difference(hole.difference(low))
        for l in lines(shapely.ops.linemerge(off) if off.geom_type == 'MultiLineString' else off):
            if l.length > .4: l = l.simplify(.3); [run_(LineString(s), 4.0, W.fence) for s in zip(l.coords, l.coords[1:])]; W.walls.append(l)
    # a road in a cut or on a flyover that leaves the playing area is closed by a wall along the limit
    for lay in (-1, 1):
        ds = [d for d in W.D if d['lay'] == lay]; U = unary_union([d['poly'].buffer(.7) for d in ds]) if ds else Polygon()
        for q in [R.exterior, *R.interiors]:
            e = LineString(q.coords); e = e if (q.is_ccw == (q is R.exterior or q.equals(R.exterior))) else LineString(e.coords[::-1])
            for l in lines(shapely.ops.linemerge(x) if (x := e.intersection(U)).geom_type == 'MultiLineString' else x):
                if l.length < .4: continue
                p = shapely.get_coordinates(l.simplify(.4).segmentize(3.)); best = np.full(len(p), 1e9); z = np.zeros(len(p))
                for d in ds:
                    if not d['poly'].dwithin(l, 1): continue
                    s, o = d['P'].proj(p); o = np.abs(o); m = (o < best) & (s > d['a'] - 1) & (s < d['b'] + 1); best = np.where(m, o, best); z = np.where(m, np.interp(s, d['S'], d['z']), z)
                W.dw.append((lay, 'parapet', np.c_[p, z, z + .95]))
    # a last look: every half metre of the limit must be closed by something
    T = STRtree([*[LineString([(x - math.cos(a) * l / 2, y - math.sin(a) * l / 2), (x + math.cos(a) * l / 2, y + math.sin(a) * l / 2)]) for x, y, a, l in W.jersey], *W.walls, *[b['g'] for b in W.bld if b['near']], *[LineString(p[:, :2]) for l, k, p in W.dw if l == 0]]); W.patched = 0; gone = hole.difference(low); shapely.prepare(gone)
    for q in [R.exterior, *R.interiors]:
        e = LineString(q.coords); s = np.arange(0, e.length, .5); hit = np.zeros(len(s), bool); hit[np.unique(T.query(e.interpolate(s), predicate='dwithin', distance=.55)[0])] = True; hit |= shapely.contains_xy(gone, *shapely.get_coordinates(e.interpolate(s)).T); i = np.nonzero(~hit)[0]
        for g in (np.split(i, np.nonzero(np.diff(i) > 1)[0] + 1) if len(i) else []):
            l = shapely.ops.substring(e, max(0, s[g[0]] - 1), min(e.length, s[g[-1]] + 1)); W.patched += 1; W.walls.append(l); [run_(LineString(v), 4.0, W.fence) for v in zip(l.coords, l.coords[1:]) if math.dist(*v) > .3]
