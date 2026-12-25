"""Makes the ways of the cars free. The game drives on the lanes and builds the turns between them on its own (js/traffic.js); this stage asks that same
code how every car, truck and bus will really move (ways.mjs) and compares it with everything that is solid: walls of cuts and ramps, decks that are lower
than a roof, buildings, the low parts of the landmarks, metro ramps, piers and entrances, barriers, fences.
1. push   a lane that runs too close beside something hard moves sideways, gently, and takes its neighbours along
2. plan   a turn that touches something hard, or that crosses an island, gets a way of its own: straight on, arc, straight, arc, straight on
3. sweep  the ground that the cars really cover; props.py keeps trees, lamps, parked cars, shops and signs out of it"""
import collections, json, math, os, subprocess, tempfile
import numpy as np, shapely
from PIL import Image, ImageDraw
from shapely.geometry import LineString, Polygon, Point, box
from shapely.ops import unary_union
from shapely.strtree import STRtree
from geo import *
import paint
# length, width, middle of the body before the origin, axles before and behind the origin, height: the largest car, the truck, the bus of js/cars.js
CAR, TRUCK, BUS = (5.0, 1.92, -.2, 1.38, 1.55, 1.96), (5.8, 2.12, -.23, 1.68, 1.68, 2.87), (12., 2.54, -.15, 2.95, 2.95, 3.15); HERE = os.path.dirname(os.path.abspath(__file__))
SLAB, LOWBANK = 1.3, 4.0                                             # as in world.py
run_of = lambda q: np.r_[0, np.cumsum(np.hypot(*np.diff(q[:, :2], axis=0).T))]

def ask(W):
    """how the game will drive: see ways.mjs"""
    big = max((l for l in W.lanes if not l['layer'] and not l.get('via')), key=lambda l: run_of(l['q'])[-1]); m = big['q'][len(big['q']) // 2]
    L = dict(lanes=[dict(paint.pack(l), road=W.rid.get(l['c'], -1)) for l in W.lanes], lights=W.lights, roads=W.roads, rails=W.rails, stations=W.stations, landmarks=[dict(id=k, x=m['x'], y=m['y'], rot=m['rot']) for k, m in W.marks.items()] + W.cfg.get('stands', []), start=dict(x=float(m[0]), y=float(m[1])), cell=400)
    f = os.path.join(tempfile.gettempdir(), f'ways_{os.getpid()}'); json.dump(L, open(f + '.json', 'w'))
    try:
        r = subprocess.run(['node', '--max-old-space-size=4000', os.path.join(HERE, 'ways.mjs'), f + '.json', f + '.out'], capture_output=True, encoding='utf-8', timeout=280)
        if r.returncode: raise RuntimeError(r.stderr[-800:])
        D = json.load(open(f + '.out'))
    finally: [os.remove(f + e) for e in ('.json', '.out') if os.path.exists(f + e)]
    for s in D['segs']: s['p'] = np.array(s['p'], float).reshape(-1, 3)
    D['pre'] = [[] for _ in D['segs']]; [D['pre'][b].append(a) for a, s in enumerate(D['segs']) for b in s['to']]; return D

def body(p, B, a=None, b=None, grow=0., step=1.):
    """the places of a body on the way p: corners (n, 4, 2) and heights. a, b: how the way comes in and goes on"""
    wb = B[3] + B[4]; tail = a[-14:] if a is not None else np.empty((0, 3)); s0 = 0.
    q = np.vstack([v for v in (tail, p, b) if v is not None and len(v)]); keep = np.r_[True, np.hypot(*np.diff(q[:, :2], axis=0).T) > .01]; q = q[keep]; s = run_of(q); L = run_of(p)[-1]
    if len(tail): s0 = float(run_of(np.vstack([tail, p[:1]]))[-1])
    if s[-1] < .5: return np.empty((0, 4, 2)), np.empty(0)
    t = np.arange(max(0, s0 - (wb if len(tail) else 0)), s0 + L + .01, step); at = lambda u: np.c_[tuple(np.interp(u, s, q[:, k]) for k in range(3))]; r, f = at(t), at(np.minimum(t + wb, s[-1])); d = f[:, :2] - r[:, :2]; l = np.hypot(*d.T); ok = l > .5; r, f, d, l = r[ok], f[ok], d[ok], l[ok]
    d = d / l[:, None]; n = np.c_[-d[:, 1], d[:, 0]]; c = r[:, :2] + d * (B[4] + B[2]); h, w = B[0] / 2 + grow, B[1] / 2 + grow; return np.stack([c + d * h + n * w, c + d * h - n * w, c - d * h - n * w, c - d * h + n * w], 1), (r[:, 2] + f[:, 2]) / 2

class Hard:
    """everything solid: shape on the map, height from and to"""
    def __init__(s, W, D):
        g, z0, z1, name = [], [], [], []
        def add(p, a, b, n): (g.append(p), z0.append(a), z1.append(b), name.append(n)) if not p.is_empty else None
        for lay, kind, p in W.dw:                                    # the same thickness as in js/cellgeo.js, to the right of the line
            if kind == 'pier': add(Polygon(p[:, :2]).buffer(0), 0, float(p[:, 3].max()), 'pillar'); continue
            t = .28 if kind == 'parapet' else .45
            for a, b in zip(p, p[1:]):
                l = math.dist(a[:2], b[:2])
                if l < .05: continue
                n = np.array([-(b[1] - a[1]), b[0] - a[0]]) / l; add(Polygon([a[:2], b[:2], b[:2] - n * t, a[:2] - n * t]).buffer(.01), min(a[2], b[2]), max(a[3], b[3]), f'{kind} {lay}')
        for d in W.D:
            for q, z in zip(d['q'], d['zm']):
                if d['lay'] > 0: add(q, 0 if z < LOWBANK else z - SLAB, z, 'deck')
                elif z < -.15: add(q, z, -.05, 'hole')               # who drives above it is in the air; only the open part counts, see below
        cut = W.open; shapely.prepare(cut)
        for i, n in enumerate(name):
            if n == 'hole': g[i] = max(polys(g[i].intersection(cut)), key=lambda p: p.area, default=Polygon()) if cut.intersects(g[i]) else Polygon()
        for b in W.bld:
            if b['near'] and not b['lm']: add(b['g'], 0, 99, 'building')
        for k, v in D['low'].items():
            t = np.array(v, float).reshape(-1, 3, 2)
            if len(t): [add(p, 0, 2.4, 'landmark ' + k) for p in polys(shapely.union_all(shapely.buffer(shapely.convex_hull(shapely.multipoints(t)), .04, quad_segs=1), grid_size=.01))]
        for w in D['walls']: add(Polygon(w['p']).buffer(0), *((-9, 2) if w['l'] < 0 else (0, 6)), 'metro door' if w.get('door') else 'metro')
        for v, t, n in ((W.jersey, .3, 'barrier'), (W.fence, .08, 'fence')):
            for x, y, a, l in v: c, q = math.cos(a) * l / 2, math.sin(a) * l / 2; add(LineString([(x - c, y - q), (x + c, y + q)]).buffer(t, cap_style='flat'), 0, 1.5, n)
        s.g, s.z0, s.z1, s.name = np.array(g, object), np.array(z0, float), np.array(z1, float), np.array(name); s.t = STRtree(s.g)
    def hit(s, R, z, h):
        """pairs (place, thing) that touch; the wheels roll over the lowest 0.2 m"""
        if not len(R): return np.empty(0, int), np.empty(0, int)
        i, j = s.t.query(shapely.polygons(R), predicate='intersects'); hole = s.name[j] == 'hole'; ok = np.where(hole, (z[i] > s.z0[j] + .3) & (z[i] > -.6), (s.z0[j] < z[i] + h) & (s.z1[j] > z[i] + np.where(s.name[j] == 'deck', .4, .2))); return i[ok], j[ok]     # 0.4: the road of a ramp rises under the bonnet

# ---------------------------------------------------------------- 1. lanes beside a wall
def push(W, H, D):
    """keeps every lane 0.2 m free for the widest vehicle on it"""
    LN = W.lanes; step = 2.; P = []; N = []; own = []; pos = []; Z = []; first = [0]
    bus = [s['p'] for s in D['segs'] if 'bus' in s and not s['b']]; bt = STRtree([LineString(p[:, :2]) for p in bus]) if bus else None
    for i, l in enumerate(LN):
        q = l['q']; s = run_of(q); m = max(2, int(s[-1] / step) + 1); t = np.linspace(0, s[-1], m); x = np.c_[np.interp(t, s, q[:, 0]), np.interp(t, s, q[:, 1])]; d = np.gradient(x, axis=0); d /= np.maximum(1e-9, np.hypot(*d.T))[:, None]
        P.append(x); N.append(np.c_[-d[:, 1], d[:, 0]]); own.append(np.full(m, i)); pos.append(t); Z.append(np.interp(t, s, l['z']) if l['z'] is not None else np.zeros(m)); first.append(first[-1] + m)
    P, N, own, pos, Z = np.vstack(P), np.vstack(N), np.concatenate(own), np.concatenate(pos), np.concatenate(Z); lo, hi = np.full(len(P), -9.), np.full(len(P), 9.); T = np.c_[N[:, 1], -N[:, 0]]
    half = np.full(len(P), 1.26)
    if bt is not None: near = np.unique(bt.query(shapely.points(P), predicate='dwithin', distance=.3)[0]); half[near] = 1.47
    c = [P + T * a + N * b for a, b in ((1.1, 3), (1.1, -3), (-1.1, -3), (-1.1, 3))]; slab = shapely.polygons(np.stack(c, 1)); i, j = H.t.query(slab, predicate='intersects'); ok = (H.name[j] != 'hole') & (H.z0[j] < Z[i] + 2.9) & (H.z1[j] > Z[i] + .2); i, j = i[ok], j[ok]
    if len(i):
        x = shapely.intersection(slab[i], H.g[j]); c, k = shapely.get_coordinates(x, return_index=True); v = ((c - P[i[k]]) * N[i[k]]).sum(1); a = np.full(len(i), 9.); b = np.full(len(i), -9.); np.minimum.at(a, k, v); np.maximum.at(b, k, v)
        for u, x0, x1 in zip(i, a, b):                               # to the nearer free side
            if x0 > x1: continue
            if abs(x1 + half[u]) <= abs(x0 - half[u]): lo[u] = max(lo[u], x1 + half[u])
            else: hi[u] = min(hi[u], x0 - half[u])
    lo[lo < 0] = -9; hi[hi > 0] = 9; W.stuck = [(round(float(P[u][0])), round(float(P[u][1]))) for u in np.nonzero(lo > hi)[0]]
    link = []                                                        # lanes that go on in a straight line share the shift at their joint
    for a, l in enumerate(LN):
        for b in l['next']:
            u, v = first[a + 1] - 1, first[b]
            if math.dist(P[u], P[v]) < 1.5 and T[u] @ T[v] > .95: link.append((u, v))
    def spread(v):                                                   # 1 m sideways on 22 m of road
        v = v.copy()
        for _ in range(6):
            old = v.copy()
            for a, b in zip(first, first[1:]):
                w = v[a:b]
                if w.max() <= 0: continue
                k = pos[a:b] / 22; v[a:b] = np.maximum(np.maximum.accumulate(w + k) - k, np.maximum.accumulate((w - k)[::-1])[::-1] + k)
            for a, b in link: v[a] = v[b] = max(v[a], v[b])
            if np.abs(v - old).max() < .005: break
        return np.maximum(v, 0)
    pt = STRtree(shapely.points(P)); A, B = pt.query(shapely.points(P), predicate='dwithin', distance=4.8); side = ((P[B] - P[A]) * N[A]).sum(1); ok = (own[A] != own[B]) & (np.abs(((P[B] - P[A]) * T[A]).sum(1)) < 1.1) & (np.abs(Z[A] - Z[B]) < 2) & (side > 1.5); A, B, side = A[ok], B[ok], side[ok]; face = np.sign((T[A] * T[B]).sum(1))      # B runs on the left of A
    for _ in range(4):
        o = spread(np.where(lo > 0, lo, 0)) - spread(np.where(hi < 0, -hi, 0)); lost = np.minimum(2.85, side) - (side - o[A] + o[B] * face); m = lost > .02
        if not m.any(): break
        A_, B_, k = A[m], B[m], lost[m]; pin = np.abs(o); left = pin[A_] >= pin[B_]      # the one that did not have to move gives way
        for u, v, f, q, w in zip(A_, B_, face[m], k, left):
            if w: t = o[v] + f * q; (lo.__setitem__(v, max(lo[v], t)) if f > 0 else hi.__setitem__(v, min(hi[v], t)))
            else: hi[u] = min(hi[u], o[u] - q)
    W.pushed = []
    for i, l in enumerate(LN):
        a, b = first[i], first[i + 1]
        if np.abs(o[a:b]).max() < .03: continue
        z = None if l['z'] is None else Z[a:b].copy(); l['q'] = P[a:b] + N[a:b] * o[a:b, None]; l['z'] = z; k = a + int(np.abs(o[a:b]).argmax()); W.pushed.append((i, round(float(o[k]), 2), round(float(P[k][0])), round(float(P[k][1]))))

# ---------------------------------------------------------------- 2. turns
RADII = np.array([5.6, 6.5, 8, 10, 13, 17, 23, 32]); STIFF = dict(zip(RADII, (14, 8, 4, 2, 1, .5, 0, 0))); SHIFT = np.array([-24, -18, -13, -9, -6, -4, -2, 0, 2, 4, 6, 8, 10, 13, 16, 20, 25])
mod = lambda a: np.mod(a, 2 * math.pi)
def curves(p0, h0, p1, h1, R):
    """arc, straight, arc between two poses (Dubins), all numbers as arrays: 4 kinds x lengths of the three parts"""
    out = []
    for a, b in ((1, 1), (-1, -1), (1, -1), (-1, 1)):                # 1 = left
        c0 = p0 + R[:, None] * a * np.c_[-np.sin(h0), np.cos(h0)]; c1 = p1 + R[:, None] * b * np.c_[-np.sin(h1), np.cos(h1)]; d = c1 - c0; l = np.hypot(*d.T); th = np.arctan2(d[:, 1], d[:, 0])
        if a == b: s = l; g = th
        else: ok = l >= 2 * R; s = np.sqrt(np.maximum(0, l * l - 4 * R * R)); g = th + a * np.arctan2(2 * R, np.maximum(s, 1e-9)); s = np.where(ok, s, 1e6)
        out.append((a, b, mod(a * (g - h0)) * R, s, mod(b * (h1 - g)) * R))
    return out
def draw(p, h, R, a, b, l0, l1, l2, ds=.5):
    out = [np.array([p])]
    for k, l in ((a / R, l0), (0, l1), (b / R, l2)):
        if l < 1e-3: continue
        t = np.linspace(0, l, max(2, int(math.ceil(l / ds)) + 1))[1:]
        if k: x = np.c_[p[0] + (np.sin(h + k * t) - math.sin(h)) / k, p[1] - (np.cos(h + k * t) - math.cos(h)) / k]
        else: x = np.c_[p[0] + math.cos(h) * t, p[1] + math.sin(h) * t]
        out.append(x); p = x[-1]; h = h + k * l
    return np.vstack(out)

def pose(q, end, u):
    """place and heading u metres after the end of a lane (before its start: end = False); negative = back on the lane itself"""
    s = run_of(q); L = s[-1]; at = lambda t: np.array([np.interp(t, s, q[:, 0]), np.interp(t, s, q[:, 1])])
    if end: t = min(L, L + u); d = at(t) - at(max(0, t - 1.6)); p = at(t)
    else: t = max(0, -u); d = at(min(L, t + 1.6)) - at(t); p = at(t)
    d = d / max(1e-9, math.hypot(*d)); return (p + d * u if end and u > 0 else p - d * u if not end and u > 0 else p), math.atan2(d[1], d[0])

class Plan:
    def __init__(s, W, H): s.W, s.H, s.rp = W, H, polys(W.raised); s.rt = STRtree(s.rp or [Point(9e9, 9e9).buffer(1)])
    def field(s, c, r, z, h, lay):
        """a square of the map as pictures: what is hard, what is not road. 4 pixels per metre"""
        n = int(r * 8); im, sm = Image.new('1', (n, n)), Image.new('1', (n, n), int(lay != 0)); d, e = ImageDraw.Draw(im), ImageDraw.Draw(sm); P = lambda g: [((x - c[0] + r) * 4, (y - c[1] + r) * 4) for x, y, *_ in g.coords]; b = box(c[0] - r, c[1] - r, c[0] + r, c[1] + r); H = s.H
        def fill(d, g, v=1):
            for p in polys(g):
                if len(p.exterior.coords) > 3: d.polygon(P(p.exterior), fill=v); [d.polygon(P(q), fill=1 - v) for q in p.interiors]
        if not lay: [fill(e, s.rp[j]) for j in sorted(s.rt.query(b), key=lambda j: -s.rp[j].area) if s.rp]
        else: [fill(e, d_['poly'], 0) for d_ in s.W.D if d_['lay'] == lay and d_['poly'].intersects(b)]
        j = H.t.query(b); j = [k for k in j if (z > H.z0[k] + .3 and z > -.6 if H.name[k] == 'hole' else H.z0[k] < z + h and H.z1[k] > z + .2)]; [fill(d, g) for g in shapely.buffer(H.g[np.array(j)], .16, quad_segs=2)] if len(j) else None
        return np.array(im), np.array(sm)
    def best(s, a, b, B, lay, z, keep_a, keep_b, lit):
        """the cheapest free way from lane a to lane b (points), or None"""
        A, Bq = a[-1], b[0]; g = math.dist(A, Bq); c = (A + Bq) / 2; r = min(75, g / 2 + 42); hard, soft = s.field(c, r, z, B[5], lay); n = len(hard); La, Lb = run_of(a)[-1], run_of(b)[-1]
        ua = SHIFT[(SHIFT >= -max(0, min(keep_a, La * .45, 3 if lit else 99)))]; ub = SHIFT[(SHIFT >= -max(0, min(keep_b, Lb * .45)))]
        pa = [pose(a, True, u) for u in ua]; pb = [pose(b, False, u) for u in ub]; I, J, K = (v.ravel() for v in np.meshgrid(np.arange(len(ua)), np.arange(len(ub)), np.arange(len(RADII)), indexing='ij'))
        p0 = np.array([p for p, _ in pa])[I]; h0 = np.array([h for _, h in pa])[I]; p1 = np.array([p for p, _ in pb])[J]; h1 = np.array([h for _, h in pb])[J]; R = RADII[K]; base = np.array([STIFF[r] for r in RADII])[K] + np.abs(ua[I]) * .35 + np.abs(ub[J]) * .35 + (ua[I] < 0) * (8 if lit else 1.) + np.maximum(0, ua[I]) + np.maximum(0, ub[J]); cand = []
        for k, (x, y, l0, l1, l2) in enumerate(curves(p0, h0, p1, h1, R)):
            cost = base + l0 + l1 + l2 + 6 * (l0 / R + l2 / R); ok = np.nonzero(cost < min(260, 3 * g + 90))[0]; cand += [(cost[i], i, x, y, l0[i], l1[i], l2[i]) for i in ok]
        cand.sort(key=lambda v: v[0]); top = None; hl, hw = B[0] / 2, B[1] / 2; e = np.array([(u, v) for u in np.linspace(-hl, hl, 8) for v in (-hw, hw)] + [(hl, 0), (-hl, 0), (hl, hw / 2), (hl, -hw / 2)]); fail = 0
        near = {}
        def ends(u, v):                                              # what comes before and after the way, once per pair of ends
            if (u, v) not in near: q, w = part(a, 0, La + min(0, u))[-60:], part(b, max(0, -v), Lb)[:60]; near[u, v] = np.c_[q, np.zeros(len(q))], np.c_[w, np.zeros(len(w))]
            return near[u, v]
        dot = lambda pt: (lambda x: x[((x >= 0) & (x < n)).all(1)])(((pt - c + r) * 4).astype(int))
        for cost, i, x, y, l0, l1, l2 in cand:
            if top and cost >= top[0]: break
            fail += 1
            if fail > 2500: break
            u, v = ua[I[i]], ub[J[i]]; w = draw(p0[i], h0[i], R[i], x, y, l0, l1, l2, 1.); px = dot(w)
            if hard[px[:, 1], px[:, 0]].any(): fail -= .7; continue
            low = .3 * 9 * soft[px[:, 1], px[:, 0]].sum()            # the middle alone already tells how much of an island lies under the way
            if top and cost + .6 * low >= top[0]: continue
            w = np.vstack([*([A[None]] if u > 0 else []), w, *([Bq[None]] if v > 0 else [])]); pre, post = ends(u, v); q, _ = body(np.c_[w, np.zeros(len(w))], B, pre, post, step=.9)
            if not len(q): continue
            m = (q[:, 0] + q[:, 2]) / 2; d = (q[:, 0] - q[:, 3]); d /= np.hypot(*d.T)[:, None]; px = dot((m[:, None] + d[:, None] * e[None, :, :1] + np.stack([-d[:, 1], d[:, 0]], 1)[:, None] * e[None, :, 1:]).reshape(-1, 2))
            if hard[px[:, 1], px[:, 0]].any(): continue
            cost += .4 * soft[px[:, 1], px[:, 0]].sum()
            if top is None or cost < top[0]: top = (cost, i, x, y, l0, l1, l2, u, v)
        if not top: return None
        _, i, x, y, l0, l1, l2, u, v = top; w = draw(p0[i], h0[i], R[i], x, y, l0, l1, l2); return top[0], np.vstack([*([A[None]] if u > 0 else []), w, *([Bq[None]] if v > 0 else [])]), u, v

def part(q, a, b):
    s = run_of(q); a, b = max(0, a), min(s[-1], b); k = (s > a + .02) & (s < b - .02); f = lambda t: np.array([np.interp(t, s, q[:, c]) for c in range(q.shape[1])]); return np.vstack([f(a), q[k], f(b)])

def surface(W, p, la, lb, za, zb):
    """height of the road under a way that goes from layer la to lb"""
    s = run_of(p); k = s / max(1e-6, s[-1]); z = za + (zb - za) * k; best = np.full(len(p), 9.); out = z.copy()
    for d in W.D:
        if d['lay'] not in (la, lb): continue
        x0, y0, x1, y1 = d['poly'].bounds
        if not ((p[:, 0] > x0 - 1) & (p[:, 0] < x1 + 1) & (p[:, 1] > y0 - 1) & (p[:, 1] < y1 + 1)).any(): continue
        t, o = d['P'].proj(p[:, :2]); m = (np.abs(o) < np.interp(t, d['S'], d['w']) / 2 + .3) & (t >= d['a'] - .1) & (t <= d['b'] + .1); v = np.interp(t, d['S'], d['z']); e = np.abs(v - z); g = m & (e < best) & (e < 1.2); best[g] = e[g]; out[g] = v[g]
    if la == 0 or lb == 0: out = np.where((best > 8) & (np.abs(z) < 1.2), 0, out)      # beside the ramp there is the street
    out[0], out[-1] = za, zb; return out

def turns(W, H, say):
    """plans the turns that touch something; several rounds, because a lane that was cut back changes its other turns too"""
    LN = W.lanes; S = Plan(W, H); W.turned = []; W.unsolved = []; tried = collections.Counter()
    for turn in range(5):
        D = ask(W); segs = D['segs']; bad = []
        for g, s in enumerate(segs):
            if not s['b'] or 'i' not in s: continue
            a = segs[D['pre'][g][0]]['p'] if D['pre'][g] else None; b = segs[s['to'][0]]['p'] if s['to'] else None; kind = BUS if s.get('bus') else TRUCK if s.get('truck') else CAR; n = 0; what = collections.Counter()
            for B in {CAR, kind}: R, z = body(s['p'], B, a, b, .05); i, j = H.hit(R, z, B[5]); n += len(i); what.update(H.name[j])
            R, z = body(s['p'], CAR, a, b); soft = 0.
            if len(R) and s['l'] == 0 and np.abs(z).max() < .3 and S.rp:
                g_ = shapely.union_all(shapely.polygons(R)); soft = sum(g_.intersection(S.rp[k]).area for k in S.rt.query(g_, predicate='intersects'))
            dz = 0.
            if np.abs(s['p'][:, 2]).max() > .05: la, lb = LN[s['i']]['layer'], LN[s['j']]['layer']; dz = float(np.abs(surface(W, s['p'], la, lb, *s['p'][[0, -1], 2]) - s['p'][:, 2]).max())
            if not n and s['l'] == 0 and s['via'] < 0:               # a wide turn round the corner of a house gets its own way too
                c = LineString([LN[s['i']]['q'][-1], LN[s['j']]['q'][0]])
                if c.length > 1 and any(H.name[k] == 'building' for k in H.t.query(c, predicate='intersects')): n = 1; what['round a house'] += 1
            if n or soft > 2.5 or dz > .1: bad.append((g, n, soft, dz, kind, what))
        say(f'turns, round {turn + 1}:', len(bad), 'of', sum(s['b'] for s in segs), 'touch something hard', sum(1 for b in bad if b[1]), 'cross an island', sum(1 for b in bad if b[2] > 2.5), 'leave the deck', sum(1 for b in bad if b[3] > .1), dict(sum((b[5] for b in bad), collections.Counter()).most_common(8)))
        new = 0; cut_a, cut_b = {}, {}
        for g, n, soft, dz, kind, what in sorted(bad, key=lambda b: (b[1] == 0, -b[2])):
            s = segs[g]; i, j = s['i'], s['j']; key = (i, j); tried[key] += 1
            if tried[key] > 2 or i in cut_a or j in cut_b or (s['via'] >= 0 and (s['via'] in cut_a or s['via'] in cut_b)): continue
            a, b = LN[i], LN[j]; za = a['z'][-1] if a['z'] is not None else 0.; zb = b['z'][0] if b['z'] is not None else 0.; m = s['p']
            if not n and soft <= 2.5: w, u, v = m[:, :2], None, None; sa, sb = s['a'], s['c']      # only the height is wrong: the same way on the ground
            else:
                got = None
                for B in dict.fromkeys((kind, TRUCK if kind != CAR else CAR, CAR)):
                    if (got := S.best(a['q'], b['q'], B, a['layer'] if a['layer'] == b['layer'] else 0, float((za + zb) / 2), 24, 24, a['light'] >= 0)): break
                if not got or (not n and got[0] > 230): W.unsolved.append((i, j, n, round(soft, 1), round(float(m[len(m) // 2][0])), round(float(m[len(m) // 2][1])), dict(what))); continue
                _, w, u, v = got; La, Lb = run_of(a['q'])[-1], run_of(b['q'])[-1]; sa, sb = La + min(0, u), max(0, -v)
            la, lb = a['layer'], b['layer']; La, Lb = run_of(a['q'])[-1], run_of(b['q'])[-1]
            def trim(l, x, y):
                q = np.c_[l['q'], l['z'] if l['z'] is not None else np.zeros(len(l['q']))]; k = part(q, x, y); l['q'] = k[:, :2]; l['z'] = k[:, 2] if l['z'] is not None else None; return q
            if sa < La - .05:
                q = trim(a, 0, sa); piece = part(q, sa, La); cut_a[i] = 1
                for t in a['next']:
                    if LN[t].get('via'): V = LN[t]; o = np.c_[V['q'], V['z'] if V['z'] is not None else np.zeros(len(V['q']))]; o = np.vstack([piece[:-1], o]); V['q'] = o[:, :2]; V['z'] = o[:, 2] if V['z'] is not None else None
            if sb > .05:
                q = trim(b, sb, Lb); piece = part(q, 0, sb); cut_b[j] = 1
                for V in LN:
                    if V.get('via') and j in V['next']: o = np.c_[V['q'], V['z'] if V['z'] is not None else np.zeros(len(V['q']))]; o = np.vstack([o, piece[1:]]); V['q'] = o[:, :2]; V['z'] = o[:, 2] if V['z'] is not None else None
            za = a['z'][-1] if a['z'] is not None else 0.; zb = b['z'][0] if b['z'] is not None else 0.; w = np.vstack([a['q'][-1:], w, b['q'][:1]]); w = w[np.r_[True, np.hypot(*np.diff(w, axis=0).T) > .03]]; w[-1] = b['q'][0]
            z = surface(W, w, la, lb, za, zb) if la or lb or abs(za) + abs(zb) > .02 else None; th = abs(angdiff(pose(b['q'], False, 0)[1], pose(a['q'], True, 0)[1])); LN.append(dict(a, q=w, z=z, v=a['v'] if th < .5 else 40, layer=la if la == lb or abs(za) > abs(zb) else lb, next=[j], light=-1, via=1))
            old = s['via'] if s['via'] >= 0 else j; a['next'] = [len(LN) - 1 if t == old else t for t in a['next']] if old in a['next'] else a['next'] + [len(LN) - 1]; new += 1; W.turned.append((i, j, round(float(w[len(w) // 2][0])), round(float(w[len(w) // 2][1])), n, round(soft, 1), round(dz, 2)))
        say('         new ways', new, 'without a free way so far', len(W.unsolved))
        if not new: break
    return D

def against(W):
    """a planned way that runs against the traffic of another lane is given up when the cars have another way on"""
    LN = W.lanes; gone = set(); T = STRtree([LineString(l['q']) for l in LN])
    for k, V in enumerate(LN):
        if not V.get('via'): continue
        g = LineString(V['q']); t = np.arange(.5, max(.6, g.length), 1.); p = shapely.get_coordinates(g.interpolate(t)); u = np.gradient(p, axis=0) if len(p) > 1 else None; hit = 0
        if u is None: continue
        for a, j in zip(*T.query(shapely.points(p), predicate='dwithin', distance=1.3)):
            if j == k or j in gone or LN[j]['layer'] != V['layer']: continue
            h = LineString(LN[j]['q']); s = h.project(Point(p[a])); b, c = shapely.get_coordinates(h.interpolate([max(0, s - 1), min(h.length, s + 1)])); v = c - b
            if v @ u[a] < -.88 * math.hypot(*v) * math.hypot(*u[a]): hit += 1
        src = [l for l in LN if k in l['next']]
        if hit and all(len(l['next']) > 1 for l in src): gone.add(k); [l['next'].remove(k) for l in src]
    ix = {}; [ix.setdefault(i, len(ix)) for i in range(len(LN)) if i not in gone]; W.lanes = [dict(l, next=[ix[j] for j in l['next']]) for i, l in enumerate(LN) if i not in gone]; return len(gone)

def joints(W):
    """js/traffic.js wants a straight joint or a little room for a curve. With neither it builds a curve of no length, and cars on it have no place (NaN)"""
    LN = W.lanes; n = 0; full = lambda l: np.c_[l['q'], l['z'] if l['z'] is not None else np.zeros(len(l['q']))]
    def head(q, end):
        q = q[::-1] if end else q; d = np.hypot(*(q - q[0]).T); k = int(np.argmax(d > 1.5)) or len(q) - 1; v = (q[k] - q[0]) * (-1 if end else 1); return math.atan2(v[1], v[0])
    def keep(V, a, b): k = part(full(V), a, b); V['q'] = k[:, :2]; V['z'] = k[:, 2] if V['z'] is not None else None
    for i, a in enumerate(LN):
        for j in a['next']:
            b = LN[j]
            if not (a.get('via') or b.get('via')) or math.dist(a['q'][-1], b['q'][0]) > .35 or abs(angdiff(head(b['q'], False), head(a['q'], True))) < .08: continue
            V = a if a.get('via') else b; L = run_of(V['q'])[-1]
            if L > 5: keep(V, 0, L - 1.2) if V is a else keep(V, 1.2, L); n += 1
    return n

# ---------------------------------------------------------------- 3. the ground that cars cover
class Way:
    """the ground that the cars of one layer cover; near() answers how much room a thing leaves"""
    def __init__(s, D, layer):
        s.g = []
        for g, q in enumerate(D['segs']):
            if q['l'] != layer: continue
            a = D['segs'][D['pre'][g][0]]['p'] if D['pre'][g] else None; ways = [D['segs'][b]['p'] for b in q['to']] or [None]
            for B in [CAR, *([TRUCK] if 'truck' in q else []), *([BUS] if 'bus' in q else [])]:
                for b in ways:
                    R, _ = body(q['p'], B, a, b, step=1. if q['b'] else 1.8)
                    for k in range(0, len(R), 40): s.g.append(shapely.union_all(shapely.polygons(R[k:k + 41])))
        s.g = s.g or [Point(9e9, 9e9)]; s.t = STRtree(s.g); s.g = np.array(s.g, object)
    def near(s, x, y, r): return len(s.t.query(Point(x, y), predicate='dwithin', distance=r)) > 0
    def meets(s, g): return len(s.t.query(g, predicate='intersects')) > 0
    def under(s, g): return s.g[s.t.query(g, predicate='intersects')]
def slab(x, y, a, l, w, u=0.): c, s = math.cos(a), math.sin(a); return Polygon([(x + c * p - s * q, y + s * p + c * q) for p, q in ((u + l / 2, w / 2), (u + l / 2, -w / 2), (u - l / 2, -w / 2), (u - l / 2, w / 2))])

def lights(W):
    """the pole of a traffic light that stands in the way of a car moves to the nearest free place"""
    W.lampmoved = []; H = W.hard
    def free(x, y): return not W.way[0].near(x, y, .4) and not any(H.name[j] != 'hole' and H.z0[j] < 5 or H.name[j] == 'hole' for j in H.t.query(Point(x, y), predicate='dwithin', distance=.4))
    for l in W.lights:                                               # js/signals.js puts the pole 1.2 m ahead of the point
        a = l['a']; c, s = math.cos(a), math.sin(a); x, y = l['x'] + c * 1.2, l['y'] + s * 1.2
        if free(x, y): continue
        k = [(abs(u) * .7 + abs(v), u, v) for u in np.arange(-3, 9.1, .5) for v in np.arange(-6, 6.1, .4) if free(x + c * u - s * v, y + s * u + c * v)]
        if not k: W.lampmoved.append((round(x), round(y), None)); continue
        _, u, v = min(k); l['x'], l['y'] = r2(l['x'] + c * u - s * v), r2(l['y'] + s * u + c * v); W.lampmoved.append((round(x), round(y), round(math.hypot(u, v), 1)))

def run(W, say=lambda *a: None):
    D = ask(W); W.hard = H = Hard(W, D); push(W, H, D); say('lanes moved away from walls', len(W.pushed), 'no room at', sorted(set(W.stuck))[:9]); turns(W, H, say); lost = 0
    for i, j, n, soft, x, y, what in W.unsolved:                     # no free way: the turn is given up when the lane has another one
        if n and j in W.lanes[i]['next'] and len(W.lanes[i]['next']) > 1: W.lanes[i]['next'].remove(j); lost += 1
    say('turns given up', lost, 'left as they are', sorted({(x, y) for i, j, n, _, x, y, _ in W.unsolved if n and j in W.lanes[i]['next']})); say('ways against the traffic given up', against(W), 'joints with room for a curve', joints(W)); paint.loosen(W); W.drive = D = ask(W); W.way = {k: Way(D, k) for k in (-1, 0, 1)}; lights(W); say('lanes', len(W.lanes), 'poles of lights moved', len(W.lampmoved), [q for q in W.lampmoved if q[2] is None or q[2] > 3])
