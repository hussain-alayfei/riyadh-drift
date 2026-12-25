"""The Riyadh Metro of a level: `rails` and `stations` for level.json (KING_FAHD_BRIEF.md, part 1.3).
REAL, from OpenStreetMap: the line of every track, where it runs under the ground, the stations, their street entrances, which lines share a viaduct.
GUESS: every height (OpenStreetMap has none), the places of the piers, the direction a door looks, the width of the deck.

rails:    [{ line, up, p: [x, y, z, ...], piers: [x, y, a, z, ...], w, gap, lines? }]   z = top of the rail, also in `piers` (the pier ends DEPTH = 2.6 m below it)
          p runs in the middle between both tracks. up: false = under the ground, only `p`, its z is a guess. lines = all lines that use this viaduct
          gap = metres between the two tracks, one number per point of p (4 to 5.5 on the line, up to 18 in KAFD station; 0 = only one track is drawn)
stations: [{ id, ar, en, x, y, a, line, up, doors: [x, y, a, ...], lines? }]        a = heading of the line; the a of a door points out into the street

Set by cfg['metro'] = the lines wanted. build.py calls run(W); alone it writes only these two lists into a finished level:
uv run --offline --with shapely --with numpy --with pillow python -X utf8 tools/map/metro.py king_fahd"""
import json, math, os, re, sys, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, shapely, shapely.ops
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
from geo import *

STEP = 6.0                                       # metres between two points of a rail
CLEAR, DEPTH = 5.5, 2.6                          # free height over a road (5.5 m is signed on the bridges of this road); deck and track, guess
BASE, GRADE = 9.5, .038                          # usual height of the rail over the ground; steepest slope (guess, usual for a metro)
DEEP = -16.0                                     # rail in the tunnels (guess)
WIDE = 9.0                                       # deck of a viaduct with two tracks (guess; the tracks are drawn 4 to 5.5 m apart)
BEYOND = 300.0                                   # so far past the rim of the level the line goes on

def track(N, ref):
    """the middle line of a metro line: the track that is drawn as one piece, moved half way to the other one where both are drawn"""
    rel = [e for e in N.rel if e.get('tags', {}).get('route') == 'subway' and e['tags'].get('ref') == str(ref)]; W = []
    for e in rel:
        v = [m['ref'] for m in e['members'] if m['type'] == 'way' and m['ref'] in N.way and N.way[m['ref']].get('tags', {}).get('railway') == 'subway']; W.append(list(dict.fromkeys(v)))
    if not any(W): return None
    g = lambda i: LineString([N.xy[n] for n in N.way[i]['nodes'] if n in N.xy]); under = lambda i: (lambda t: t.get('tunnel') not in (None, 'no') or t.get('layer', '0').startswith('-'))(N.way[i]['tags'])
    def merged(v): m = shapely.ops.linemerge([g(i) for i in v if sum(n in N.xy for n in N.way[i]['nodes']) > 1]); return max(lines(m), key=lambda l: l.length)
    best = max((v for v in W if v), key=lambda v: merged(v).length); main = merged(best); taken = {m['ref'] for e in N.rel if e.get('tags', {}).get('route') in ('subway', 'monorail') and e['tags'].get('ref') != str(ref) for m in e['members']}      # the second track is not always in the route: also every loose track beside it counts
    rest = [g(i) for i, e in N.way.items() if i not in best and i not in taken and e.get('tags', {}).get('railway') == 'subway' and e['tags'].get('service') != 'yard' and not under(i) and sum(n in N.xy for n in e['nodes']) > 1] + [g(i) for v in W for i in v if i not in best]; other = unary_union(rest) if rest else None
    s = np.arange(0, main.length, STEP); s = np.r_[s, main.length] if main.length - s[-1] > 1 else s; P = shapely.get_coordinates(main.interpolate(s)); Q = P.copy()
    if other is not None:
        near = shapely.get_coordinates(shapely.shortest_line(shapely.points(P), other)).reshape(-1, 2, 2)[:, 1]; d = np.hypot(*(near - P).T); half = np.where((d < 25)[:, None], (near - P) / 2, 0); gap = np.where(d < 25, d, 0)
        k = 5; half = np.stack([np.convolve(np.pad(half[:, c], k, mode='edge'), np.ones(2 * k + 1) / (2 * k + 1), 'valid') for c in (0, 1)], 1); Q = P + half
    else: gap = np.zeros(len(P))
    gu = [(g(i), under(i)) for i in best]; T = STRtree([a for a, _ in gu]); tun = np.array([gu[T.nearest(Point(p))][1] for p in P])
    for _ in range(2): Q[1:-1] = (Q[:-2] + 2 * Q[1:-1] + Q[2:]) / 4
    return Q, tun, gap

def over(W, line):
    """height of the highest road under a piece of the line, decks included; NaN on the open ground is 0"""
    z = 0.
    for d in W.D:
        if d['lay'] < 0 or not d['poly'].intersects(line): continue
        for q, v in zip(d['q'], d['zm']):
            if q.intersects(line): z = max(z, v)
    return z

def heights(W, Q, tun, ref, low_):
    """over all roads with CLEAR + DEPTH, flat in stations, at most GRADE steep; where the line leaves the ground it starts at street level"""
    n = len(Q); s = np.r_[0, np.cumsum(np.hypot(*np.diff(Q, axis=0).T))]; need = np.full(n, BASE); [need.__setitem__(np.hypot(*(Q - (x, y)).T) < r, h) for x, y, r, k, h in W.cfg.get('metro_low', ()) if k == ref]; dk = [d for d in W.D if d['lay'] > 0]; T = STRtree([d['poly'] for d in dk] or [Point(9e9, 9e9)])
    for i in range(n):
        g = LineString(Q[max(0, i - 1):i + 2]).buffer(WIDE / 2 + 1, cap_style='flat')
        for j in T.query(g, predicate='intersects') if dk else ():
            need[i] = max(need[i], max((v for q, v in zip(dk[j]['q'], dk[j]['zm']) if q.intersects(g)), default=0) + CLEAR + DEPTH)
        for g2, s2, z2 in low_:                                      # another line below this one
            if g2.dwithin(Point(Q[i]), WIDE + 1): need[i] = max(need[i], float(np.interp(g2.project(Point(Q[i])), s2, z2)) + 4.4 + DEPTH - .4)
    k = 6; wide = np.array([need[max(0, i - k):i + k + 1].max() for i in range(n)])          # the rounding below must not cut into the free height
    z = (wide[None] - GRADE * .9 * np.abs(s[:, None] - s[None])).max(1); z = np.convolve(np.pad(z, k, mode='edge'), np.ones(2 * k + 1) / (2 * k + 1), 'valid')
    gate = [i for i in range(1, n) if tun[i] != tun[i - 1]]; low = []
    for i in gate:
        o = i if tun[i - 1] else i - 1; z[~tun] = np.minimum(z, .35 + GRADE * np.abs(s - s[o]))[~tun]; low.append(o)
    if gate: d = np.abs(s[:, None] - s[low][None]).min(1); z[tun] = np.maximum(DEEP, .35 - GRADE * d)[tun]
    else: z[tun] = DEEP
    return s, z, need

def ground(W):
    """where no pier may stand: carriageways on all layers, open cuts, buildings; and, only as a second choice, car parks"""
    N = W.net; lots = W.lots if not W.lots.is_empty else Polygon(); show = W.show
    far = [LineString([N.xy[n] for n in e['nodes'] if n in N.xy]).buffer({'motorway': 7, 'trunk': 7, 'primary': 6.5, 'secondary': 6, 'tertiary': 5}.get(e['tags']['highway'].replace('_link', ''), 4)) for e in N.way.values() if e.get('tags', {}).get('highway') and sum(n in N.xy for n in e['nodes']) > 1 and e['tags']['highway'] not in ('footway', 'path', 'steps', 'cycleway', 'pedestrian', 'construction', 'proposed')]
    T = STRtree(far); rim = show.buffer(BEYOND + 60).difference(show); far = [far[j] for j in T.query(rim, predicate='intersects')]
    way = unary_union([W.road.difference(lots.buffer(.1)), *[g['buf'] for g in W.G if not g['r']['minor']], *[g.buffer(1.3) for g in (W.under, W.overp, W.open, W.bank)], *[g.difference(show) for g in far]])   # 1.3 m: the foot of a pier keeps clear of the walls too
    return way, lots, unary_union([W.ball, *[g for v in W.lmpoly.values() for _, g in v]])

def piers(W, Q, s, z, G):
    """places for the piers: about every 30 m, never on a road; over a wide road the span grows and the piers stand beside it (dynamic programming)"""
    way, lots, house = G; g = LineString(Q); near = g.buffer(12); way, lots, house = (shapely.intersection(v, near) for v in (way, lots, house)); [shapely.prepare(v) for v in (way, lots, house)]; L = g.length
    P = Path(Q); t = np.arange(1., P.L, 2.); zt = np.interp(t, s, z); C = []
    for q, h in zip(t, zt):
        if h < 5: continue
        a = float(P.head(q)); c = P.at(q); best = None
        for o in (0, .8, -.8, 1.6, -1.6, 2.4, -2.4, 3.6, -3.6, 5, -5, 6.4, -6.4):   # beside the middle: the head of the pier reaches under both tracks; past 2.4 m it is an arm (beside a carriageway)
            x, y = c[0] - math.sin(a) * o, c[1] + math.cos(a) * o; f = lambda u, v: (x + math.cos(a) * u - math.sin(a) * v, y + math.sin(a) * u + math.cos(a) * v); r = Polygon([f(-1.7, -1.9), f(1.7, -1.9), f(1.7, 1.9), f(-1.7, 1.9)])   # 1.8 x 2.2 m and 0.8 m of air
            if way.intersects(r) or house.intersects(r): continue
            k = abs(o) * .06 + (abs(o) > 2.5) * abs(o) * .5 + (1.2 if lots.intersects(r) else 0)
            if best is None or k < best[0]: best = (k, x, y)
        if best: C.append((q, best[0], best[1], best[2], a, h))
    if not C: return [], []
    U = np.array([c[0] for c in C]); run = np.r_[0, np.cumsum(np.diff(U) > 400)]; cost = np.zeros(len(C)); back = np.full(len(C), -1)
    for i, c in enumerate(C):
        j = np.nonzero((U < U[i] - 17) & (U > U[i] - 400) & (run == run[i]))[0]; first = ((U[i] - U[0]) / 10) ** 2 if U[i] - U[0] < 60 else 1e9; cost[i] = first
        if len(j): d = U[i] - U[j]; k = cost[j] + ((d - 30) / 9) ** 2 + np.maximum(0, d - 60) * .8; m = int(k.argmin()); (cost.__setitem__(i, k[m]), back.__setitem__(i, j[m])) if k[m] < first else None
        cost[i] += c[1]
    end = cost + ((U[-1] - U) / 10) ** 2; i = int(end.argmin()); out = []
    while i >= 0: out.append(C[i]); i = int(back[i])
    out = out[::-1]; return out, [round(b[0] - a[0]) for a, b in zip(out, out[1:])]

def slug(en): return re.sub(r'[^a-z0-9]+', '_', en.lower().replace(' metro', '')).strip('_')

def stations(W, ref, Q, s, tun):
    """stops of the line, with the entrances on the map"""
    N = W.net; g = LineString(Q); P = Path(Q); names = [(a, e, *N.m(lo, la)) for a, e, lo, la in W.cfg.get('places', []) if 'Metro' in e]; reach = W.show.buffer(BEYOND); S = []
    fix = W.cfg.get('metro_names', {})
    for n, t in N.nt.items():
        if n not in N.xy or not (t.get('railway') in ('stop', 'station') or t.get('public_transport') == 'stop_position' and t.get('subway') == 'yes'): continue
        p = Point(N.xy[n])
        if g.distance(p) > 40 or not reach.contains(p) or t.get('railway') == 'station' and not t.get('name'): continue
        q = float(P.proj([N.xy[n]])[0][0]); S.append((q, t.get('railway') != 'station', t, n))
    out = []
    for q, _, t, n in sorted(S, key=lambda v: (not v[1], v[0])):     # the stops first: they stand where the trains stop
        if any(abs(q - o['s']) < 220 for o in out): continue
        c = P.at(q); near = min(names, key=lambda v: math.dist(v[2:], c), default=None); ar, en = (near[0].replace('محطة مترو ', ''), near[1].replace(' Metro', '')) if near and math.dist(near[2:], c) < 260 else (t.get('name:ar') or t.get('name', ''), t.get('name:en', '')); ar, en = fix.get(en, (ar, en))
        out.append(dict(s=q, id=slug(en) or f'station_{n}', ar=re.sub('^محطة ', '', ar), en=en, x=r2(c[0]), y=r2(c[1]), a=round(angdiff(float(P.head(q)), 0), 4), line=ref, up=not bool(tun[min(len(tun) - 1, int(np.searchsorted(s, q)))])))
    return sorted(out, key=lambda o: o['s'])

def doors(W, S):
    """every entrance on the map goes to the nearest station; it is moved off the road when the map has it there"""
    N = W.net; E = [N.xy[n] for n, t in N.nt.items() if n in N.xy and t.get('railway') == 'subway_entrance']; area = [Polygon([N.xy[n] for n in e['nodes'] if n in N.xy]).buffer(0) for e in N.way.values() if e.get('tags', {}).get('railway') == 'station' and not (e['tags'].get('layer') or '').startswith('-') and sum(n in N.xy for n in e['nodes']) > 3]
    # the whole house of the entrance stands on the pavement: off the road, off thin medians, away from buildings (footprints of js/landmarks/metro_entrance.js)
    ok = W.raised.buffer(-.6).difference(unary_union([W.ball.buffer(.7), *[g.buffer(.1) for g in W.thin]])); shapely.prepare(ok); FOOT = {True: [(-7.2, -3.9), (2.9, -3.9), (2.9, 3.9), (-7.2, 3.9)], False: [(-7.6, -3.7), (2.2, -3.7), (2.2, 3.9), (-7.6, 3.9)]}; T = STRtree(area or [Point(9e9, 9e9)]); [o.setdefault('doors', []) for o in S]; moved = 0; W.doorlost = []
    def stand(up, x, y, a): c, s = math.cos(a), math.sin(a); return Polygon([(x + c * u - s * v, y + s * u + c * v) for u, v in FOOT[up]])
    for x, y in sorted(E):
        o = min(S, key=lambda o: math.dist((o['x'], o['y']), (x, y)), default=None)
        if not o or math.dist((o['x'], o['y']), (x, y)) > 280 or not W.show.contains(Point(x, y)): continue
        p = Point(x, y); a = None; j = T.query(p, predicate='dwithin', distance=5) if area else []
        if len(j): e = area[min(j, key=lambda k: area[k].exterior.distance(p))]; c = e.centroid; r = min(zip(e.exterior.coords, e.exterior.coords[1:]), key=lambda k: LineString(k).distance(p)); nx, ny = r[1][1] - r[0][1], r[0][0] - r[1][0]; k = 1 if (p.x - c.x) * nx + (p.y - c.y) * ny >= 0 else -1; a = math.atan2(ny * k, nx * k)
        if a is None: q = shapely.ops.nearest_points(W.road, p)[0]; a = math.atan2(q.y - p.y, q.x - p.x) if q.distance(p) > .1 else 0.
        best = None; near = [k['g'] for k in S for k in k.get('gd', ())]
        for d in (0, .7, 1.4, 2.1, 3, 4, 5, 6, 7.5, 9, 11, 13, 15, 18, 21, 24, 27, 30):  # nearest free place, turned as little as possible
            for h in (np.arange(0, 6.28, 6.28 / max(8, int(d * 3))) if d else (0,)):
                X, Y = x + math.cos(h) * d, y + math.sin(h) * d
                if not shapely.contains_xy(ok, X, Y): continue
                for t in (0, .26, -.26, .52, -.52, .79, -.79, 1.05, -1.05, 1.57, -1.57, 2.36, -2.36, 3.14):
                    k = d + abs(t) * 4
                    if best and k >= best[0]: continue
                    g = stand(o['up'], X, Y, a + t)
                    if ok.contains(g) and not any(g.intersects(q) for q in near): best = (k, X, Y, a + t, g)
            if best and d + .5 > best[0]: break
        if not best: W.doorlost.append((o['id'], r2(x), r2(y))); continue
        _, X, Y, a, g = best; moved += math.dist((X, Y), (x, y)) > 1
        if any(math.dist((X, Y), o['doors'][i:i + 2]) < 11 for i in range(0, len(o['doors']), 3)): continue
        o['doors'] += [r2(X), r2(Y), round(angdiff(a, 0), 4)]; o.setdefault('gd', []).append(dict(g=g.buffer(1)))
    W.doorzone = unary_union([k['g'] for o in S for k in o.pop('gd', ())]) if S else Polygon()
    return moved

def run(W):
    """W.rails, W.stations, W.railzone (what stands low under a viaduct has to go) and W.pierpts"""
    N = W.net; W.rails, W.stations, W.pierpts, W.railnote = [], [], [], []; W.railzone = W.doorzone = Polygon(); want = W.cfg.get('metro', ()); reach = W.show.buffer(BEYOND); shapely.prepare(reach); done = []; G = None; zones = []
    for ref in want:
        t = track(N, ref)
        if t is None: continue
        Q, tun, gap = t; ok = shapely.contains_xy(reach, *Q.T)
        same = next((d for d in done if (np.array([d['g'].distance(Point(p)) for p in Q[ok][::8]]) < 6).mean() > .9), None) if ok.any() else None
        if not ok.any(): continue
        if same: [r.update(lines=sorted({*r.get('lines', [r['line']]), ref})) for r in same['r'] + same['s']]; continue      # this line runs on tracks that are already there
        G = G or ground(W); s, z, need = heights(W, Q, tun, ref, [d['z'] for d in done]); d = dict(ref=ref, g=LineString(Q), r=[], s=[], z=(LineString(Q), s, z)); way = unary_union([G[0], *[d_['deck'] for d_ in done]]); d['deck'] = LineString(Q[~tun]).buffer(WIDE / 2 + .6, cap_style='flat') if (~tun).sum() > 1 else Polygon()
        for up in (False, True):
            m = ok & (tun != up)
            for g in np.split(np.nonzero(m)[0], np.nonzero(np.diff(np.nonzero(m)[0]) > 1)[0] + 1) if m.any() else []:
                a, b = max(0, g[0] - (g[0] > 0 and tun[g[0] - 1] != tun[g[0]])), g[-1]                             # pieces touch at the mouth of a tunnel
                if b - a < 2: continue
                r = dict(line=ref, up=up, p=[r2(v) for i in range(a, b + 1) for v in (*Q[i], z[i])])
                if up:
                    C, span = piers(W, Q[a:b + 1], s[a:b + 1] - s[a], z[a:b + 1], (way, *G[1:])); r.update(gap=[round(float(v), 1) for v in gap[a:b + 1]], piers=[v for c in C for v in (r2(c[2]), r2(c[3]), round(angdiff(c[4], 0), 4), r2(c[5]))], w=WIDE); W.pierpts += [(c[2], c[3], c[4]) for c in C]; zones.append(LineString(Q[a:b + 1][z[a:b + 1] < 15]).buffer(WIDE / 2, cap_style='flat')) if (z[a:b + 1] < 15).sum() > 1 else None
                    short = (z - need)[a:b + 1]; hard = np.array([need[i] > BASE + .1 for i in range(a, b + 1)]); W.railnote.append(f"line {ref}: {s[b] - s[a]:.0f} m open, rail {z[a:b + 1].min():.1f} to {z[a:b + 1].max():.1f} m high, steepest {np.abs(np.diff(z[a:b + 1]) / np.diff(s[a:b + 1])).max() * 100:.1f} %, {len(C)} piers, spans {min(span, default=0)} to {max(span, default=0)} m, mean {np.mean(span or [0]):.0f}; {int((short[hard] < -.05).sum())} places too low over a bridge")
                W.rails.append(r); d['r'].append(r)
        d['s'] = stations(W, ref, Q, s, tun); done.append(d); W.stations += d['s']
    for o in W.stations: o.pop('s', None)
    seen = {}
    for o in W.stations:                                             # one station with two viaducts: the second entry keeps its own place and heading
        if o['id'] in seen: o['same'] = o['id']; o['id'] += f"_l{o['line']}"
        else: seen[o['id']] = o
    first = [o for o in W.stations if 'same' not in o]; moved = doors(W, first); [o.setdefault('doors', []) for o in W.stations]
    W.railzone = unary_union(zones) if zones else Polygon(); W.railnote.append(f"{len(first)} stations, {sum(len(o['doors']) // 3 for o in first)} doors ({moved} moved off a road or wall, {len(W.doorlost)} without a free place: {W.doorlost})"); return W

if __name__ == '__main__':
    import glob, pickle, tempfile, config, world, paint, props
    lv = sys.argv[1]; f = max(glob.glob(os.path.join(tempfile.gettempdir(), f'riyadh_{lv}_*.pkl')), key=os.path.getmtime); W = pickle.load(open(f, 'rb')); W.cfg = config.LEVELS[lv]; run(W); print(*W.railnote, sep='\n')
    if '--dry' not in sys.argv:
        p = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'levels', lv, 'level.json'); L = json.load(open(p, encoding='utf-8')); L['rails'], L['stations'] = W.rails, W.stations; json.dump(L, open(p + '.part', 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':')); os.replace(p + '.part', p); print('written', len(W.rails), 'rails', len(W.stations), 'stations')
    for o in W.stations: print(o['id'], o['ar'], o['en'], o['x'], o['y'], 'up' if o['up'] else 'under', o.get('lines', o['line']), len(o['doors']) // 3, 'doors')
