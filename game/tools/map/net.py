"""Roads: reads the OpenStreetMap ways, joins them to long chains and gives every chain a height.
Heights are ESTIMATES (OpenStreetMap has none for these roads): 6 m below ground under a crossing, 6.5 m above it on a flyover, slopes at most
6 per cent. Which road is above comes from the `layer`, `tunnel` and `bridge` tags; `force` in config.py settles the unclear ones."""
import math, collections, re
import numpy as np
from shapely.geometry import LineString, Polygon, Point
from shapely.ops import unary_union
from shapely.strtree import STRtree
from geo import *

SKIP = {'footway', 'steps', 'path', 'cycleway', 'pedestrian', 'construction', 'corridor', 'elevator', 'busway', 'proposed', 'platform', 'bus_stop', 'rest_area', 'services', 'bridleway', 'track', 'raceway', 'no', 'razed', 'abandoned'}
RANK = dict(motorway=0, trunk=1, primary=2, secondary=3, tertiary=4, unclassified=5, residential=6, living_street=7, service=8, track=9)
DOWN, UP, SLOPE, DS = -6.0, 6.5, .053, 2.0
KMH = dict(motorway=100, trunk=80, primary=70, secondary=60, tertiary=50, unclassified=40, residential=30, living_street=20, service=20, track=40)

def num(v):
    try: return float(re.split(r'[ ;m]', str(v))[0])
    except Exception: return None

class Net:
    def __init__(s, el, cfg, area=None):
        s.area = area; s.cfg = cfg; lo, la = cfg['origin']; s.kx, s.ky = 111320 * math.cos(math.radians(la)), 110800
        s.xy = {e['id']: ((e['lon'] - lo) * s.kx, (e['lat'] - la) * s.ky) for e in el if e['type'] == 'node'}
        s.nt = {e['id']: e['tags'] for e in el if e['type'] == 'node' and e.get('tags')}
        s.way = {e['id']: e for e in el if e['type'] == 'way'}; s.rel = [e for e in el if e['type'] == 'relation']
        s.warn = []; s.read(); s.extra(); s.chain(); s.cross(); s.heights()

    # ------------------------------------------------ ways
    def read(s):
        fix = s.cfg.get('names', {}); s.R = {}; drop = set(s.cfg.get('drop', ()))
        for i, e in s.way.items():
            t = e.get('tags', {}); h = t.get('highway')
            if h == 'track' and s.cfg.get('tracks'): pass
            elif not h or h in SKIP: continue
            if t.get('area') == 'yes' or i in drop or t.get('indoor') == 'yes': continue
            nd = [n for n in e['nodes'] if n in s.xy]
            if len(nd) < 2: continue
            if s.area is not None and not LineString([s.xy[n] for n in nd]).intersects(s.area): continue
            k = h.replace('_link', ''); link = h.endswith('_link')
            if k not in RANK: k = 'residential' if k == 'road' else None
            if not k: continue
            minor = k in ('service', 'residential', 'living_street', 'unclassified', 'track')
            tun = t.get('tunnel') not in (None, 'no', 'building_passage'); brg = t.get('bridge') not in (None, 'no')
            lay = t.get('layer', ''); lev = int(lay) if re.fullmatch(r'-?\d', lay) else -1 if tun else 1 if brg else 0
            if minor and (tun or lev < 0) and (k == 'service' or t.get('covered') or t.get('location') == 'underground'): continue   # garages
            if t.get('service') in ('driveway', 'drive-through') and t.get('access') in ('private', 'no'): continue
            ow = t.get('oneway'); one = ow in ('yes', '1', 'true', '-1') or (ow is None and (h in ('motorway', 'motorway_link') or t.get('junction') in ('roundabout', 'circular')))
            if ow == '-1': nd = nd[::-1]
            n = int(t['lanes']) if t.get('lanes', '').isdigit() and 0 < int(t['lanes']) < 9 else None
            if link: n = n or 1
            elif not minor: n = n or ({'motorway': 3, 'trunk': 3, 'primary': 3}.get(k, 2) if one else {'primary': 4, 'secondary': 4}.get(k, 2))
            if k == 'motorway' and not link: lw, w = 3.5, n * 3.5 + 1.5     # 16 m between the two directions and a 3 to 5 m median (research) leave 12 m
            elif k == 'trunk' and not link: lw, w = 3.6, n * 3.6 + 1.6
            elif link: lw, w = 3.6, n * 3.6 + 1.6
            elif not minor: lw, w = 3.5, n * 3.5 + 1.0
            else: lw, w = 3.3, {'service': 5.6 if t.get('service') in ('driveway', 'alley') else 6.2, 'living_street': 7.0, 'track': 7.0}.get(k, 7.2 if one else s.cfg.get('street', 8.6))
            tw = num(t.get('width')) if t.get('width') else None
            if tw and minor and 4 <= tw <= 30: w = tw
            en = t.get('name:en') or ''; ar = t.get('name:ar') or t.get('name') or ''
            if re.search(r'BRT|Bus', en + ar): en = ar = ''
            if not re.search('[\u0600-\u06ff]', ar): en, ar = en or ar, ''
            if re.search('[\u0600-\u06ff]', en): en = ''
            ar, en = fix.get(en, (ar, en)) if en in fix else (ar, en); ar, en = s.cfg.get('roadnames', {}).get(i, (ar, en))
            v = num(t.get('maxspeed')) or (KMH[k] * (.6 if link else 1))
            told = num(t.get('maxspeed')) if t.get('maxspeed') else None; limit = told or (100 if k == 'motorway' and not link else 60 if re.search('Branch', en) or 'الفرعي' in ar else 50)      # a sign on the map, else a guess
            s.R[i] = dict(limit=int(limit), told=bool(told), id=i, k=k, link=link, minor=minor, ar=ar, en=en, n=n, lw=lw, w=w, one=one, v=v, lev=lev, tun=tun, brg=brg, nd=nd, tags=t)
        s.lay(); s.squeeze()
        for i, o in s.cfg.get('width', {}).items():
            if i in s.R: s.R[i]['w'] = o

    def lay(s):
        """streets that a level adds: foot streets of the map that the game opens for cars (`lay`: p in metres, w, one, ar, en, flat, join). flat = lanes
        over open paving, no road surface. An end joins the next street within `join` metres, crossings are shared."""
        nid = -500000
        def split(r, q):                                             # a node of r at the point q
            nonlocal nid
            P = [s.xy[n] for n in r['nd']]; j = min(range(len(P) - 1), key=lambda j: LineString(P[j:j + 2]).distance(Point(q))); x = LineString(P[j:j + 2]); d = x.project(Point(q))
            if d < .6: return r['nd'][j]
            if d > x.length - .6: return r['nd'][j + 1]
            nid -= 1; s.xy[nid] = x.interpolate(d).coords[0]; r['nd'] = r['nd'][:j + 1] + [nid] + r['nd'][j + 1:]; return nid
        for k, q in enumerate(s.cfg.get('lay', [])):
            P = [tuple(map(float, p)) for p in q['p']]; shut = P[0] == P[-1]; old = [r for r in s.R.values() if not r['lev'] and not r['link']]; at = {}; ln = LineString(P)
            for end in (() if shut else (0, -1)):
                b = min(((LineString([s.xy[n] for n in r['nd']]).distance(Point(P[end])), r['id'], r) for r in old), default=None, key=lambda v: v[:2])
                if b and b[0] < q.get('join', 14): r = b[2]; g = LineString([s.xy[n] for n in r['nd']]); at[end] = split(r, g.interpolate(g.project(Point(P[end]))).coords[0])
            if 0 in at: P = ([s.xy[at[0]]] if math.dist(P[0], s.xy[at[0]]) > .6 else []) + (P if math.dist(P[0], s.xy[at[0]]) > .6 else [s.xy[at[0]]] + P[1:])
            if -1 in at: P = (P if math.dist(P[-1], s.xy[at[-1]]) > .6 else P[:-1]) + [s.xy[at[-1]]]
            nd = []
            for i, p in enumerate(P):
                if i == 0 and 0 in at: nd.append(at[0]); continue
                if i == len(P) - 1 and (-1 in at or shut): nd.append(nd[0] if shut else at[-1]); continue
                nid -= 1; s.xy[nid] = p; nd.append(nid)
            i = -2000 - k; w = q.get('w', 11); one = q.get('one', shut)
            e = dict(id=i, k='living_street', link=False, minor=True, ar=q.get('ar', ''), en=q.get('en', ''), n=1 if one else 2, lw=min(3.5, w / 2 - .4), w=w, one=one, v=q.get('v', 25), lev=0, tun=False, brg=False, nd=nd, tags={}, lay=True, flat=q.get('flat', False))
            for r in old:                                            # crossings on the way
                x = LineString([s.xy[n] for n in e['nd']]).intersection(LineString([s.xy[n] for n in r['nd']]))
                for g in getattr(x, 'geoms', [x]):
                    if g.is_empty or g.geom_type != 'Point': continue
                    n = split(r, g.coords[0])
                    if n in e['nd']: continue
                    m = split(e, g.coords[0]); e['nd'] = [n if v == m else v for v in e['nd']]
            if shut: h = len(e['nd']) // 2; s.R[i] = dict(e, nd=e['nd'][:h + 1]); s.R[i - 500] = dict(e, id=i - 500, nd=e['nd'][h:])   # a ring in two halves
            else: s.R[i] = e

    def squeeze(s):
        """two directions drawn close together: narrower lanes, then fewer (the map counts turning lanes for the whole street), so that they do not overlap"""
        big = [r for r in s.R.values() if r['one'] and not r['minor'] and not r['link'] and r['k'] != 'motorway']; G = [LineString([s.xy[n] for n in r['nd']]) for r in big]; T = STRtree(G or [Point(0, 0)])
        def ahead(g, q): a, b = g.interpolate(max(0, q - 3)), g.interpolate(min(g.length, q + 3)); return np.array([b.x - a.x, b.y - a.y]) / max(1e-6, a.distance(b))
        near = {}
        for i, (r, g) in enumerate(zip(big, G)):
            for q in np.linspace(.1, .9, max(2, int(g.length / 20))) * g.length:
                p = g.interpolate(q); u = ahead(g, q)
                for j in T.query(p, predicate='dwithin', distance=24):
                    if j == i or big[j]['lev'] != r['lev']: continue
                    x = G[j].project(p)
                    if .5 < x < G[j].length - .5 and ahead(G[j], x) @ u < -.95: near.setdefault((min(i, j), max(i, j)), []).append(G[j].distance(p))
        for (i, j), d in sorted(near.items()):
            a, b = big[i], big[j]; d = float(np.percentile(d, 25)) - .7
            if d < 5 or (a['w'] + b['w']) / 2 <= d: continue
            for r in (a, b): r['lw'] = max(3.1, min(r['lw'], (2 * d - 1.2) / (a['n'] + b['n']))); r['w'] = r['n'] * r['lw'] + .6
            while (a['w'] + b['w']) / 2 > d + .05 and max(a['n'], b['n']) > 1: r = max((a, b), key=lambda r: r['n']); r['n'] -= 1; r['w'] = r['n'] * r['lw'] + .6
        # the rule above looks at the usual distance; where the two drawings run together (turning lanes before a junction) the inner lanes of both
        # directions would still share a line: their middles stay 2.8 m apart along the whole way, except where both ways end in one node
        for (i, j) in sorted(near):
            a, b = big[i], big[j]; g, h = G[i], G[j]; same = [Point(s.xy[n]) for n in {a['nd'][0], a['nd'][-1]} & {b['nd'][0], b['nd'][-1]}]; m = []
            for q in np.arange(min(4., g.length / 4), g.length, 4.):
                p = g.interpolate(q); x = h.project(p)
                if .5 < x < h.length - .5 and ahead(h, x) @ ahead(g, q) < -.95 and not any(p.distance(k) < 25 for k in same): m.append(h.distance(p))
            if not m: continue
            m = min(m); need = lambda: ((a['n'] - 1) * a['lw'] + (b['n'] - 1) * b['lw']) / 2 + 2.8
            if need() <= m: continue
            for r in (a, b): r['lw'] = max(3.0, r['lw'] * min(1, (m - 2.8) / max(.1, need() - 2.8))); r['w'] = r['n'] * r['lw'] + .6
            while need() > m and max(a['n'], b['n']) > 1: r = max((a, b), key=lambda r: r['n']); r['n'] -= 1; r['w'] = r['n'] * r['lw'] + .6

    def extra(s):
        """roads that are not on the map: turnarounds at the ends of the level. Cuts the ways they meet."""
        s.invented = []; nid = -1
        for q in s.cfg.get('extra', []):
            P = [tuple(p) if len(p) == 2 else s.m(*p[:2]) for p in q['p']]; ln = LineString(P); hits = []
            for r in list(s.R.values()):
                if r['minor'] or (q.get('join') and r['id'] not in q['join']): continue
                nd = r['nd']
                for j in range(len(nd) - 1):
                    sg = LineString([s.xy[nd[j]], s.xy[nd[j + 1]]])
                    if sg.length > 0 and sg.intersects(ln):
                        x = sg.intersection(ln)
                        if x.geom_type != 'Point': continue
                        s.xy[nid] = (x.x, x.y); hits.append((ln.project(x), nid)); r['nd'] = nd[:j + 1] + [nid] + nd[j + 1:]; nid -= 1; break
            hits.sort()
            if len(hits) < 2: s.warn.append(f'extra road met {len(hits)} ways'); continue
            inner = []
            for d, p in [(ln.project(Point(p)), p) for p in P[1:-1]]:
                if hits[0][0] < d < hits[-1][0]: s.xy[nid] = p; inner.append((d, nid)); nid -= 1
            nd = [n for _, n in sorted(hits + inner)]; i = -1000 - len(s.invented); n = q.get('n', 2)
            s.R[i] = dict(id=i, k=q.get('k', 'primary'), link=True, minor=False, ar='', en='', n=n, lw=3.6, w=n * 3.6 + 2, one=True, v=30, lev=0, tun=False, brg=False, nd=nd, tags={}); s.invented.append(i)

    def m(s, lon, lat): return ((lon - s.cfg['origin'][0]) * s.kx, (lat - s.cfg['origin'][1]) * s.ky)

    # ------------------------------------------------ chains
    def chain(s):
        at = collections.defaultdict(list)
        for r in s.R.values(): at[r['nd'][0]].append((r['id'], 0)); at[r['nd'][-1]].append((r['id'], 1))
        def hd(i, e):   # direction leaving the end e outwards
            nd = s.R[i]['nd']; a, b = (nd[1], nd[0]) if e == 0 else (nd[-2], nd[-1]); (x0, y0), (x1, y1) = s.xy[a], s.xy[b]; return math.atan2(y1 - y0, x1 - x0)
        nxt = {}
        for n, L in at.items():
            c = []
            for u in range(len(L)):
                for v in range(u + 1, len(L)):
                    (i, e), (j, f) = L[u], L[v]; a, b = s.R[i], s.R[j]
                    if i == j or a['k'] != b['k'] or a['link'] != b['link'] or a['one'] != b['one']: continue
                    if a['one'] and e == f: continue
                    d = abs(angdiff(hd(i, e), hd(j, f) + math.pi))
                    if d < .8: c.append((d + (0 if a['en'] == b['en'] else .25), (i, e), (j, f)))
            for d, p, q in sorted(c):
                if p not in nxt and q not in nxt: nxt[p] = q; nxt[q] = p
        s.C = []; done = set()
        for i in sorted(s.R, key=lambda i: (RANK[s.R[i]['k']], i)):
            if i in done: continue
            # go to the first way of the chain
            a, e, seen = i, 0, {i}
            while (a, e) in nxt:
                b, f = nxt[(a, e)]
                if b in seen: break
                a, e = b, 1 - f; seen.add(b)
            seq = [(a, e == 1)]; done.add(a); e = 1 - e      # e = the end we leave from
            while (a, e) in nxt:
                b, f = nxt[(a, e)]
                if b in done: break
                seq.append((b, f == 1)); done.add(b); a, e = b, 1 - f
            nd, parts = [], []
            for j, rev in seq:
                q = s.R[j]['nd'][::-1] if rev else s.R[j]['nd']; nd += q if not nd else q[1:]; parts.append((j, rev, len(nd) - len(q), len(nd) - 1))
            P = Path([s.xy[n] for n in nd]); S = [float(P.proj([s.xy[n]])[0][0]) for n in nd] if len(nd) > 400 else None
            acc = [0.]
            for a_, b_ in zip(nd, nd[1:]): acc.append(acc[-1] + math.dist(s.xy[a_], s.xy[b_]))
            k = P.L / acc[-1] if acc[-1] else 1; acc = [q * k for q in acc]
            c = dict(i=len(s.C), P=P, nd=nd, s=acc, parts=[dict(w=j, a=acc[u], b=acc[v]) for j, _, u, v in parts], rank=RANK[s.R[seq[0][0]]['k']] + (.5 if s.R[seq[0][0]]['link'] else 0), k=s.R[seq[0][0]]['k'], link=s.R[seq[0][0]]['link'], minor=s.R[seq[0][0]]['minor'], one=s.R[seq[0][0]]['one'], w=max(s.R[j]['w'] for j, _ in seq))
            for q in c['parts']: s.R[q['w']].update(c=c['i'], a=q['a'], b=q['b'])
            nm = collections.Counter()
            for q in c['parts']: nm[(s.R[q['w']]['ar'], s.R[q['w']]['en'])] += q['b'] - q['a']
            c['ar'], c['en'] = max(nm, key=lambda q: (bool(q[0] or q[1]), nm[q])); s.C.append(c)
            for j, rev in seq:
                if rev: s.R[j]['nd'] = s.R[j]['nd'][::-1]
        for r in s.R.values(): c = s.C[r['c']]; r['P'] = Path(c['P'].cut(r['a'], r['b'])); r['g'] = r['P'].g
        s.node = collections.defaultdict(list)                       # node -> [(chain, arc length)]
        for c in s.C:
            for n, q in zip(c['nd'], c['s']): s.node[n].append((c['i'], q))
        s.joint = {n: v for n, v in s.node.items() if len({c for c, _ in v}) > 1}

    def part(s, c, q):
        for p in c['parts']:
            if q <= p['b'] + .01: return s.R[p['w']]
        return s.R[c['parts'][-1]['w']]

    # ------------------------------------------------ who passes above whom
    def cross(s):
        R = list(s.R.values()); T = STRtree([r['g'] for r in R]); s.X = []
        for a, b in zip(*T.query([r['g'] for r in R], predicate='intersects')):
            if a >= b: continue
            p, q = R[a], R[b]
            if p['c'] == q['c'] and not p['link']: continue
            if p['lev'] == q['lev']: continue
            x = p['g'].intersection(q['g']); sh = [Point(s.xy[n]) for n in set(p['nd']) & set(q['nd'])]
            for pt in ([x] if x.geom_type == 'Point' else [g for g in getattr(x, 'geoms', []) if g.geom_type == 'Point']):
                if any(pt.distance(n) < 1.5 for n in sh): continue
                up, lo = (p, q) if p['lev'] > q['lev'] else (q, p)
                su, sl = [float(s.C[r['c']]['P'].proj([(pt.x, pt.y)])[0][0]) for r in (up, lo)]
                s.X.append(dict(up=up, lo=lo, su=su, sl=sl, x=pt.x, y=pt.y))
        # the whole bridge a crossing belongs to
        def span(r, q, sign):
            c = s.C[r['c']]; a = b = q
            P = c['parts']; i = next(k for k, p in enumerate(P) if q <= p['b'] + .01); u = v = i
            while u > 0 and s.R[P[u - 1]['w']]['lev'] * sign > 0: u -= 1
            while v + 1 < len(P) and s.R[P[v + 1]['w']]['lev'] * sign > 0: v += 1
            return P[u]['a'], P[v]['b']
        force = s.cfg.get('force', {}); zreq = s.cfg.get('zreq', {}); s.D = collections.defaultdict(list); s.over = []
        for x in s.X:
            up, lo = x['up'], x['lo']; cu, cl = s.C[up['c']], s.C[lo['c']]; sn = max(.35, abs(math.sin(cu['P'].head(x['su']) - cl['P'].head(x['sl']))))
            fu, fl = force.get(up['id']), force.get(lo['id'])
            if fl == 'under' or fu == 'ground': pass_under = True
            elif fu == 'over': pass_under = False
            elif lo['lev'] < 0 and fl != 'ground': pass_under = True
            else: a, b = span(up, x['su'], 1); pass_under = up['lev'] > 0 and b - a < 100
            if lo['minor'] and pass_under and lo['lev'] >= 0 and fl != 'under': pass_under = False
            if pass_under: h = up['w'] / 2 + 3; s.D[lo['c']].append((x['sl'] - h / sn, x['sl'] + h / sn, zreq.get((lo['id'], up['id']), zreq.get(lo['id'], DOWN))))
            else: h = lo['w'] / 2 + 3; s.D[up['c']].append((x['su'] - h / sn, x['su'] + h / sn, zreq.get((up['id'], lo['id']), zreq.get(up['id'], UP))))
            s.over.append((x, pass_under))
        # a tunnel is deep along its whole length
        for r in s.R.values():
            if r['tun'] and force.get(r['id']) != 'ground' and any(c is lo['lo'] or c['lo']['c'] == r['c'] for c in s.X for lo in [c]): s.D[r['c']].append((r['a'], r['b'], zreq.get(r['id'], DOWN)))

        # and a bridge does not come down between two crossings
        for c in s.C:
            v = sorted(q for q in s.D.get(c['i'], ()) if q[2] > 0)
            for (a0, b0, z0), (a1, b1, z1) in zip(v, v[1:]):
                if a1 > b0 and all(s.R[p['w']]['brg'] for p in c['parts'] if p['b'] > b0 + .5 and p['a'] < a1 - .5): s.D[c['i']].append((b0, a1, min(z0, z1)))

    # ------------------------------------------------ heights
    def heights(s):
        def smooth(z, r):
            r = np.minimum(r, np.minimum(np.arange(len(z)), np.arange(len(z))[::-1])).astype(int); c = np.cumsum(np.r_[0, z]); i = np.arange(len(z)); return (c[i + r + 1] - c[i - r]) / (2 * r + 1)
        k = 6; pad = 2 * k * DS * .5
        # a road that ends in the middle of another one waits for it, else it cannot follow a ramp there; then the bigger, longer roads first
        left = sorted(s.C, key=lambda c: (c['rank'], -c['P'].L)); order = []; done = set()
        host = {c['i']: {j for nd in (c['nd'][0], c['nd'][-1]) for j, sj in s.node[nd] if j != c['i'] and 5 < sj < s.C[j]['P'].L - 5} for c in s.C}
        while left: c = next((c for c in left if host[c['i']] <= done), left[0]); left.remove(c); done.add(c['i']); order.append(c)
        for c in order:
            P = c['P']; n = max(2, int(math.ceil(P.L / DS)) + 1); S = np.linspace(0, P.L, n); lo = np.zeros(n); hi = np.zeros(n)
            for a, b, z in s.D.get(c['i'], ()):
                d = np.maximum(0, np.maximum(a - pad - S, S - b - pad)); t = np.sign(z) * np.maximum(0, abs(z) - SLOPE * d)
                if z < 0: lo = np.minimum(lo, t)
                else: hi = np.maximum(hi, t)
            z = lo + hi; fix = np.full(n, np.nan)
            for e, nd in ((0, c['nd'][0]), (1, c['nd'][-1])):
                for j, sj in s.node[nd]:
                    o = s.C[j]
                    if j == c['i'] or 'Z' not in o: continue
                    # follow the other road as long as both surfaces lie on each other
                    q = P.at(S); w = (s.part(c, 0 if e == 0 else P.L)['w'] + s.part(o, sj)['w']) / 2
                    near = np.arange(n) if e == 0 else np.arange(n)[::-1]; near = near[:int(160 / DS)]
                    so, do = o['P'].proj(q[near]); far = np.nonzero(np.abs(do) > w)[0]; m = far[0] if len(far) else len(near); zo = np.interp(so[:m], o['S'], o['Z'])
                    # a ramp that leaves a flat road stays flat as well until it is clear of it: else its deck rises out of the lanes of that road
                    side = 5 < sj < o['P'].L - 5 and m and 1 < so[:m].min() and so[:m].max() < o['P'].L - 1 and np.abs(z[near[:m]]).max() > .02
                    if m and (np.abs(zo).max() > .02 or side): fix[near[:m]] = zo
            f = np.nonzero(~np.isnan(fix))[0]
            if len(f):
                g = np.abs(S[:, None] - S[f][None]); lob = (fix[f][None] - SLOPE * g).max(1); hib = (fix[f][None] + SLOPE * g).min(1); z = np.clip(z, np.minimum(lob, hib), np.maximum(lob, hib))
            # round the edges of the ramps; near a road that is already fixed the window shrinks, so the joint stays exact
            r = np.full(n, k)
            if len(f): r = np.minimum(k, np.abs(S[:, None] - S[f][None]).min(1) / DS)
            z = smooth(smooth(z, r), r)
            z[np.abs(z) < .004] = 0; c['S'] = S; c['Z'] = z; c['slope'] = float(np.abs(np.diff(z) / np.diff(S)).max())
            if c['slope'] > .0605: a = int(np.abs(np.diff(z)).argmax()); q = P.at(S[a]); s.warn.append(f"slope {c['slope'] * 100:.1f}% on {c['en'] or c['k']} way {s.part(c, S[a])['id']} at {q[0]:.0f},{q[1]:.0f} z {z[a]:.1f}")
        for n, v in s.joint.items():                      # joints must agree
            h = [(float(np.interp(q, s.C[i]['S'], s.C[i]['Z'])), i) for i, q in v]
            if max(h)[0] - min(h)[0] > .05: x, y = s.xy[n]; s.warn.append(f"joint {x:.0f},{y:.0f}: " + ', '.join(f"{s.C[i]['en'] or s.C[i]['k'] + ('_link' if s.C[i]['link'] else '')} {z:.2f}" for z, i in h))
        # pieces that leave the ground
        s.decks = []
        for c in s.C:
            z = c['Z']; S = c['S']
            for sg in (-1, 1):
                m = np.nonzero(z * sg > .02)[0]
                if not len(m): continue
                for g in np.split(m, np.nonzero(np.diff(m) > 8)[0] + 1):
                    if np.abs(z[g]).max() < .3: continue
                    a, b = S[max(0, g[0] - 2)], S[min(len(S) - 1, g[-1] + 2)]; s.decks.append(dict(c=c['i'], lay=sg, a=float(a), b=float(b)))
    def z(s, i, q): return np.interp(q, s.C[i]['S'], s.C[i]['Z'])
