"""Small geometry helpers shared by the map tools. Everything is in metres, x east, y north."""
import math, random, zlib
import numpy as np, shapely
from shapely.geometry import LineString, Polygon, Point, box, MultiPolygon
from shapely.ops import unary_union

rnd = lambda *k: random.Random(zlib.crc32(repr(k).encode()))
FAR = Point(1e6, 1e6).buffer(1)

def polys(g):
    if g is None or g.is_empty: return []
    return [g] if g.geom_type == 'Polygon' else [p for q in getattr(g, 'geoms', []) for p in polys(q)]
def lines(g):
    if g is None or g.is_empty: return []
    return [g] if g.geom_type in ('LineString', 'LinearRing') else [p for q in getattr(g, 'geoms', []) for p in lines(q)]
def r2(v):
    v = round(float(v), 2); return int(v) if v == int(v) else v
def r3(v):
    v = round(float(v), 3); return int(v) if v == int(v) else v
flatc = lambda c: [r2(v) for p in c for v in p[:2]]
ring = lambda c: flatc(list(c.coords)[:-1])
pj = lambda p: [ring(p.exterior)] + [ring(h) for h in p.interiors if Polygon(h).area > .05]
def corner(g, r, q=6): return g.buffer(r, quad_segs=q).buffer(-r, quad_segs=q)

def tiled(g, fn, size=500, pad=40):
    """runs a slow local operation (rounding, widening) tile by tile: the same result, many times faster on a whole city part"""
    if g.is_empty: return g
    x0, y0, x1, y1 = g.bounds; out = []; shapely.prepare(g)
    for i in range(math.floor((x0 - pad) / size), math.floor((x1 + pad) / size) + 1):
        for j in range(math.floor((y0 - pad) / size), math.floor((y1 + pad) / size) + 1):
            b = box(i * size, j * size, (i + 1) * size, (j + 1) * size); w = box(i * size - pad, j * size - pad, (i + 1) * size + pad, (j + 1) * size + pad)
            if not g.intersects(w): continue
            r = fn(g.intersection(w)).intersection(b)
            if not r.is_empty: out.append(r)
    return unary_union(out)

class Path:
    """a polyline with arc length, fast point, heading and projection"""
    def __init__(s, pts):
        p = [tuple(pts[0][:2])]
        for q in pts[1:]:
            if math.hypot(q[0] - p[-1][0], q[1] - p[-1][1]) > .02: p.append(tuple(q[:2]))
        if len(p) < 2: p.append((p[0][0] + .05, p[0][1]))
        s.p = np.array(p, float); d = np.diff(s.p, axis=0); s.l = np.hypot(d[:, 0], d[:, 1]); s.u = d / s.l[:, None]; s.s = np.r_[0, np.cumsum(s.l)]; s.L = float(s.s[-1])
        s.A = np.arctan2(s.u[:, 1], s.u[:, 0]); s.g = LineString(s.p)
        # heading: turns smoothly from piece to piece, but only within 12 m of the corner, a long straight piece keeps its own
        h = np.unwrap(s.A); k = [(0, h[0])]
        for a, b, l, v in zip(s.s[:-1], s.s[1:], s.l, h): k += [(a + 12, v), (b - 12, v)] if l > 24.1 else [((a + b) / 2, v)]
        k.append((s.L, h[-1])); s.hs, s.ha = np.array([q[0] for q in k]), np.array([q[1] for q in k])
    def at(s, t):
        t = np.asarray(t, float); i = np.clip(np.searchsorted(s.s, t, 'right') - 1, 0, len(s.l) - 1); return s.p[i] + s.u[i] * np.clip(t - s.s[i], 0, s.l[i])[..., None]
    def head(s, t): return np.interp(t, s.hs, s.ha)
    def off(s, t, o):
        """points at arc length t, moved o metres to the left"""
        a = s.head(t); q = s.at(t); return q + np.stack([-np.sin(a), np.cos(a)], -1) * np.asarray(o, float)[..., None] if np.ndim(o) else q + np.stack([-np.sin(a), np.cos(a)], -1) * o
    def proj(s, q):
        """arc length and signed distance (left positive) of points q (n,2)"""
        q = np.atleast_2d(np.asarray(q, float)); best = np.full(len(q), 1e18); S = np.zeros(len(q)); D = np.zeros(len(q))
        for i in range(len(s.l)):
            v = q - s.p[i]; t = np.clip(v @ s.u[i], 0, s.l[i]); w = v - t[:, None] * s.u[i]; d = (w ** 2).sum(1); m = d < best
            if m.any(): best[m] = d[m]; S[m] = s.s[i] + t[m]; D[m] = np.sqrt(d[m]) * np.sign(s.u[i][0] * v[m, 1] - s.u[i][1] * v[m, 0])
        return S, D
    def cut(s, a, b):
        a = max(0, a); b = min(s.L, b); m = (s.s > a + .03) & (s.s < b - .03); return np.vstack([s.at(a), s.p[m], s.at(b)])

def clip_line(p, x0, y0, x1, y1):
    """cuts a polyline (rows x, y, more...) at an axis box, keeps its direction and interpolates the extra columns"""
    out, cur = [], []
    p = [tuple(map(float, q)) for q in p]
    for a, b in zip(p, p[1:]):
        t0, t1 = 0., 1.; ok = True
        for d, q0, lo, hi in ((b[0] - a[0], a[0], x0, x1), (b[1] - a[1], a[1], y0, y1)):
            if abs(d) < 1e-12:
                if q0 < lo or q0 >= hi: ok = False; break
            else:
                u, v = (lo - q0) / d, (hi - q0) / d
                if u > v: u, v = v, u
                t0, t1 = max(t0, u), min(t1, v)
        if not ok or t0 >= t1:
            if cur: out.append(cur); cur = []
            continue
        P = lambda t: a if t == 0 else b if t == 1 else tuple(m + (n - m) * t for m, n in zip(a, b))
        if not cur or t0 > 0:
            if cur: out.append(cur)
            cur = [P(t0)]
        cur.append(P(t1))
        if t1 < 1: out.append(cur); cur = []
    if cur: out.append(cur)
    return [c for c in out if sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(c, c[1:])) > .05]

class Grid:
    """remembers points, answers: is anything nearer than d?"""
    def __init__(s, c=12): s.c = c; s.g = {}
    def add(s, x, y): s.g.setdefault((int(x // s.c), int(y // s.c)), []).append((x, y))
    def free(s, x, y, d):
        k = int(d // s.c) + 1; i, j = int(x // s.c), int(y // s.c); d2 = d * d
        return not any((x - a) ** 2 + (y - b) ** 2 < d2 for u in range(i - k, i + k + 1) for v in range(j - k, j + k + 1) for a, b in s.g.get((u, v), ()))

def angdiff(a, b): return math.atan2(math.sin(a - b), math.cos(a - b))
def smoothstep(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
