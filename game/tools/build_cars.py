"""Models all cars of the game from code. Own designs with real sizes, no brand marks.
Run: blender -b --factory-startup -noaudio --python-exit-code 1 -P tools/build_cars.py -- assets/cars shas [hero|low|far]
Axes in Blender: +X front, +Y left, +Z up (metres). In three.js: +X front, +Y up, +Z right.
This file is the kit; the cars are in build_cars_shas.py, build_cars_modern.py and build_cars_traffic.py."""
import bpy, bmesh, math, sys, os, time
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

def lin(h): return [((c / 255 + .055) / 1.055) ** 2.4 if c / 255 > .04045 else c / 255 / 12.92 for c in bytes.fromhex(h[1:])]
MATS = dict(paint=('#b8bec6', .4, .3), glass=('#0b0f13', .0, .05), black=('#0d0e10', 0, .6), trim=('#17191c', .2, .4), chrome=('#d5d8db', 1, .18), lampf=('#eef4ff', 0, .1), lampr=('#8e0b0b', 0, .18),
    tire=('#131314', 0, .88), rim=('#8d9196', .9, .3), rimlip=('#c9ccd0', 1, .2), disc=('#8a8c8f', 1, .35), caliper=('#c4161c', .1, .35), plate=('#f2f2ee', 0, .5), amber=('#d9780f', 0, .25), seam=('#08090a', 0, .8),
    lens=('#ffffff', 0, .03), inside=('#2a2826', 0, .85), lampw=('#e8e8e4', 0, .15), stripe=('#7a1f22', 0, .4), white=('#eceae4', 0, .45), sign=('#f5c518', 0, .4), green=('#1f7a4d', 0, .45), under=('#1a1b1c', .1, .8), dark=('#050607', 0, .7), gloss=('#07080a', .1, .08),
    bar_r=('#6e0a0e', 0, .15), bar_b=('#0b2590', 0, .15), police=('#0c0e13', .1, .25), teal=('#1c8c82', 0, .4))      # patrol cars: light bar, dark livery, slanted stripes
class Q:                                     # how fine: 0 hero, 1 low, 2 far
    q = 0
def pick(*v): return v[min(Q.q, len(v) - 1)]
def mat(n):
    m = bpy.data.materials.get(n)
    if m: return m
    m = bpy.data.materials.new(n); c, me, ro = MATS[n]; m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(c), 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro; m.diffuse_color = (*lin(c), 1); return m
def act(o):
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o
def apply(o):
    act(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def sm(o, ang=35, weighted=True):
    act(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(ang), keep_sharp_edges=False)
    if weighted: m = o.modifiers.new('w', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 60; apply(o)
def obj(name, verts, faces, mats, fm=None, smooth=35, fix=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], [tuple(int(i) for i in f) for f in faces]); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for m in mats: me.materials.append(mat(m))
    if fm is not None:
        for f, i in zip(me.polygons, fm): f.material_index = i
    if fix: bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth: sm(o, smooth, False)
    return o
def join(os_, name):
    os_ = [o for o in os_ if o and len(o.data.polygons)]; act(os_[0]); [o.select_set(True) for o in os_]
    if len(os_) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = name; o.data.name = name; return o
def drop(o): bpy.data.objects.remove(o)

# ---------------------------------------------------------------- curves
def pch(keys):
    """smooth curve through (t, v) keys that never overshoots"""
    k = sorted(keys); x = np.array([a for a, _ in k], float); y = np.array([b for _, b in k], float)
    if len(x) == 1: return lambda t: float(y[0])
    h = np.diff(x); d = np.diff(y) / h; m = np.zeros(len(x))
    for i in range(1, len(x) - 1):
        if d[i - 1] * d[i] > 0: w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    m[0], m[-1] = d[0], d[-1]
    def f(t):
        t = min(max(t, x[0]), x[-1]); i = min(int(np.searchsorted(x, t, side='right')) - 1, len(x) - 2); s = (t - x[i]) / h[i]
        return float((1 + 2 * s) * (1 - s) ** 2 * y[i] + s * (1 - s) ** 2 * h[i] * m[i] + s * s * (3 - 2 * s) * y[i + 1] + s * s * (s - 1) * h[i] * m[i + 1])
    return f
def lin1(keys):
    k = sorted(keys); xs = [a for a, _ in k]; ys = [b for _, b in k]; return lambda t: float(np.interp(t, xs, ys))
def rpoly(p, r, n=4):
    """polygon with rounded corners; r one number or one per corner"""
    if Q.q: n = 1
    if Q.q == 2: return p
    out = []; N = len(p); r = r if isinstance(r, (list, tuple)) else [r] * N
    for i in range(N):
        a, b, c = Vector(p[i - 1]), Vector(p[i]), Vector(p[(i + 1) % N]); u, w = a - b, c - b; t = min(r[i], .45 * u.length, .45 * w.length)
        if t < 1e-4: out.append(tuple(b)); continue
        s, e = b + u.normalized() * t, b + w.normalized() * t
        for k in range(n + 1): q = k / n; out.append(tuple(s * (1 - q) ** 2 + b * 2 * q * (1 - q) + e * q * q))
    return out
def section(P, R, B, ns, na):
    """half outline with fixed number of points: corners rounded by R, straight parts pushed out by B"""
    K = len(P); P = [np.array(p, float) for p in P]; ent = [None] * K; ext = [None] * K
    for i in range(K):
        if i in (0, K - 1): ent[i] = ext[i] = P[i]; continue
        u, w = P[i - 1] - P[i], P[i + 1] - P[i]; lu, lw = np.linalg.norm(u) + 1e-9, np.linalg.norm(w) + 1e-9; t = min(R[i], .46 * lu, .46 * lw); ent[i] = P[i] + u / lu * t; ext[i] = P[i] + w / lw * t
    out = [P[0]]
    for i in range(1, K):
        a, b = ext[i - 1], ent[i]; d = b - a; L = np.linalg.norm(d) + 1e-9; nr = np.array([-d[1], d[0]]) / L * -1
        for k in range(1, ns + 1): s = k / ns; out.append(a + d * s + nr * B[i - 1] * 4 * s * (1 - s))
        if i < K - 1:
            for k in range(1, na + 1): q = k / na; out.append(ent[i] * (1 - q) ** 2 + P[i] * 2 * q * (1 - q) + ext[i] * q * q)
    return np.array(out)
def inset(S, e):
    if e <= 0: return S
    T = np.gradient(S, axis=0); T /= np.linalg.norm(T, axis=1)[:, None] + 1e-9; N = np.stack([T[:, 1], -T[:, 0]], 1); c = S.mean(0)
    if ((S - c) * N).sum() < 0: N = -N
    r = S - N * e; r[0, 0] = r[-1, 0] = 0; r[:, 0] = np.maximum(r[:, 0], 0); return r

def loft(name, lines, t0, t1, R=0, B=0, ends=(0, 0), axis='x', step=.04, ns=4, na=4, caps=(True, True), at=(), deform=None, m='paint', grid=.06, smooth=35, curve=pch, solid=True):
    """lines: each a list of keys (t, y, s) from the centre line (y=0) round one side back to the centre line. axis x: s is height; axis z: s is the length x.
    ends: rounding radius at t0 and t1. deform(x, y, z) -> (x, y, z) shapes noses and roofs afterwards."""
    if Q.q == 1: step, ns, na, grid = step * 6, 1, 1, 9
    if Q.q == 2: step, ns, na, grid, ends = 9, 1, 0, 9, (0, 0)
    K = len(lines); fy = [curve([(k[0], k[1]) for k in l]) for l in lines]; fs = [curve([(k[0], k[2]) for k in l]) for l in lines]
    Rr = R if isinstance(R, (list, tuple)) else [R] * K; Bb = B if isinstance(B, (list, tuple)) else [B] * (K - 1); ne = 5 if Q.q == 0 else 1
    ts = [(t0 + ends[0] * (1 - math.sin(a)), ends[0] * (1 - math.cos(a))) for a in [math.pi / 2 * (1 - i / ne) for i in range(ne)]] if ends[0] else [(t0, 0)]
    te = [(t1 - ends[1] * (1 - math.sin(a)), ends[1] * (1 - math.cos(a))) for a in [math.pi / 2 * (i + 1) / ne for i in range(ne)]] if ends[1] else [(t1, 0)]
    a, b = t0 + ends[0], t1 - ends[1]; n = max(1, round((b - a) / step)); mid = {round(a + (b - a) * i / n, 4) for i in range(n + 1)} | {round(x, 4) for x in at if a < x < b}
    if not ends[0]: mid.discard(round(a, 4))
    if not ends[1]: mid.discard(round(b, 4))
    st = ts + [(t, 0) for t in sorted(mid)] + te; V = []; ring = None
    for t, e in st:
        P = [(0 if k in (0, K - 1) else fy[k](t), fs[k](t)) for k in range(K)]; S = section(P, Rr, Bb, ns, na) if na else np.array(P); S = inset(S, e); n = len(S); ring = 2 * n - 2
        pts = [(y, s) for y, s in S] + [(-y, s) for y, s in S[-2:0:-1]]; V += [(t, y, s) if axis == 'x' else (s, y, t) for y, s in pts]
    F = [(i * ring + j, i * ring + (j + 1) % ring, (i + 1) * ring + (j + 1) % ring, (i + 1) * ring + j) for i in range(len(st) - 1) for j in range(ring)]
    for on, i in zip(caps, (0, len(st) - 1)):
        if on: F.append([i * ring + j for j in range(ring)])
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], F); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    big = [f for f in bm.faces if len(f.verts) > 6]
    if grid < 5 and big:                                  # a fine grid on the flat ends, so they can be bent and shaded
        ax = (1, 2) if axis == 'x' else (0, 1)
        for d in ax:
            lo = min(v.co[d] for f in big for v in f.verts); hi = max(v.co[d] for f in big for v in f.verts); n = int((hi - lo) / grid)
            for k in range(1, n + 1):
                co = [0, 0, 0]; co[d] = lo + (hi - lo) * k / (n + 1); no = [0, 0, 0]; no[d] = 1; fs_ = [f for f in bm.faces if abs(f.normal[0 if axis == 'x' else 2]) > .9999 and (abs(f.calc_center_median()[0 if axis == 'x' else 2] - t0) < 1e-4 or abs(f.calc_center_median()[0 if axis == 'x' else 2] - t1) < 1e-4)]
                ge = set(fs_); [ge.update(f.verts) or ge.update(f.edges) for f in fs_]; bmesh.ops.bisect_plane(bm, geom=list(ge), plane_co=co, plane_no=no)
    if deform:
        for v in bm.verts: v.co = Vector(deform(*v.co))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(mat(m))
    if smooth: sm(o, smooth, False)
    return o
def shell(o, t=.03, inner='inside'):
    """turns an open skin into a wall with thickness; the inside gets its own material"""
    if Q.q: return o
    o.data.materials.append(mat(inner)); m = o.modifiers.new('s', 'SOLIDIFY'); m.thickness = t; m.offset = -1; m.material_offset = 1; m.material_offset_rim = 1; m.use_even_offset = False; apply(o); return o
def cut(o, cutters, overlap=False):
    """takes the cutters away from o in one pass; the new walls keep the cutter's material. overlap: the cutters touch each other.
    (The faster MANIFOLD solver mixes the materials up, so it is only the way out when EXACT fails.)"""
    c = [c for c in cutters if c and len(c.data.polygons)]
    if not c: return o
    c = join(c, 'cutter') if len(c) > 1 else c[0]; n0 = len(o.data.polygons); keep = o.data.copy(); t = time.time()
    for s in ('EXACT', 'MANIFOLD'):
        b = o.modifiers.new('b', 'BOOLEAN'); b.object = c; b.operation = 'DIFFERENCE'; b.solver = s; b.use_self = overlap
        try: b.material_mode = 'TRANSFER'
        except Exception: pass
        apply(o)
        if len(o.data.polygons) > .3 * n0 and len(o.data.polygons) != n0: break
        o.data = keep.copy()
    else: print('CARS cut did nothing:', o.name)
    if time.time() - t > 2: print('CARS slow cut', o.name, n0, 'faces', round(time.time() - t, 1), 's')
    drop(c); return o

# ---------------------------------------------------------------- laying things on the skin
class Skin:
    def __init__(s, objs):
        s.objs = objs; v, f = [], []
        for o in objs:
            b = len(v); v += [tuple(o.matrix_world @ p.co) for p in o.data.vertices]; f += [tuple(b + i for i in p.vertices) for p in o.data.polygons]
        s.t = BVHTree.FromPolygons(v, f)
    def hit(s, p, d):
        h = s.t.ray_cast(Vector(p), Vector(d)); return h[0], h[1]
def rays(view, a, b):
    if view == 'front': return (5, a, b), (-1, 0, 0)
    if view == 'rear': return (-6, a, b), (1, 0, 0)
    if view == 'left': return (a, 4, b), (0, -1, 0)
    if view == 'right': return (a, -4, b), (0, 1, 0)
    if view == 'top': return (a, b, 5), (0, 0, -1)
    _, cx, cy, sx, sy = view; f = math.radians(a); c, s = math.cos(f), math.sin(f)       # round a corner: a = degrees from the long axis
    return (cx + sx * 4 * c, sy * (cy + 4 * s), b), (-sx * c, -sy * s, 0)
def at(skin, view, a, b, lift=0):
    o, d = rays(view, a, b); h, n = skin.hit(o, d)
    if h is None: return None, None
    if n.dot(Vector(d)) > 0: n = -n
    return h + n * lift, n
def cells(poly, step):
    """a flat polygon cut into a grid, as bmesh in (a, b, 0)"""
    bm = bmesh.new(); bm.faces.new([bm.verts.new((x, y, 0)) for x, y in poly]); st = step if isinstance(step, tuple) else (step, step)
    for ax in (0, 1):
        lo, hi = min(p[ax] for p in poly), max(p[ax] for p in poly); n = int((hi - lo) / st[ax])
        for k in range(1, n + 1):
            c = [0, 0, 0]; c[ax] = lo + (hi - lo) * k / (n + 1); no = [0, 0, 0]; no[ax] = 1; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=c, plane_no=no)
    return bm
def st_(view, step):
    if step is None: step = pick(.035, .3, 9)
    return (step * 45, step) if isinstance(view, tuple) and not isinstance(step, tuple) else step
def turned(bm, look):
    for f in bm.faces:
        f.normal_update()
        if f.normal.dot(look(f)) < 0: f.normal_flip()
def where(view, p):
    """the other way round: a point on the car in the two numbers of a view"""
    if view in ('front', 'rear'): return p.y, p.z
    if view in ('left', 'right'): return p.x, p.z
    if view == 'top': return p.x, p.y
    _, cx, cy, sx, sy = view; return math.degrees(math.atan2(sy * p.y - cy, sx * (p.x - cx))), p.z
def inside(P, a, b):
    c = False
    for i in range(len(P)):
        (x0, y0), (x1, y1) = P[i - 1], P[i]
        if (y0 > b) != (y1 > b) and a < (x1 - x0) * (b - y0) / (y1 - y0) + x0: c = not c
    return c
def inlay(skin, view, poly, m, only=None):
    """simple models: the outline is cut into the skin itself and gets its material. A laid-on patch would sink into the coarse faces"""
    H = [Vector(rays(view, a, b)[0]) if only and not isinstance(view, tuple) else at(skin, view, a, b)[0] for a, b in poly]; n = len(poly)     # only(material, middle) -> bool: dye just these faces, the outline may reach past the skin
    if any(h is None for h in H): return print('CARS inlay misses the skin', view, poly[0])
    D = [Vector(rays(view, a, b)[1]) for a, b in poly]
    for o in skin.objs:
        bm = bmesh.new(); bm.from_mesh(o.data); ix = o.data.materials.find(m)
        def near(P):
            a0, a1, b0, b1 = min(p[0] for p in P), max(p[0] for p in P), min(p[1] for p in P), max(p[1] for p in P); out = []
            for f in bm.faces:
                c = f.calc_center_median(); u, w = where(view, c)
                if f.normal.dot(Vector(rays(view, u, w)[1])) > -.05: continue
                q = [where(view, v.co) for v in f.verts]
                if max(x for x, _ in q) > a0 and min(x for x, _ in q) < a1 and max(y for _, y in q) > b0 and min(y for _, y in q) < b1: out.append(f)
            return out
        bm.normal_update()
        for i in range(n):
            j = (i + 1) % n; e = H[j] - H[i]; no = e.cross(D[i] + D[j])
            if no.length < 1e-6: continue
            fs = near([poly[i], poly[j]]); ge = set(fs); [ge.update(f.verts) or ge.update(f.edges) for f in fs]
            if fs: bmesh.ops.bisect_plane(bm, geom=list(ge), dist=.0015, plane_co=H[i], plane_no=no.normalized()); bm.normal_update()
        hit = [f for f in near(poly) if inside(poly, *where(view, f.calc_center_median())) and (only is None or only(o.data.materials[f.material_index].name, f.calc_center_median()))]
        if hit:
            if ix < 0: o.data.materials.append(mat(m)); ix = len(o.data.materials) - 1
            for f in hit: f.material_index = ix
            bm.to_mesh(o.data)
        bm.free()
def patch(skin, view, poly, m, lift=.004, step=None, name='patch', push=0, smooth=60):
    """a panel cut from an outline and laid onto the body. push moves it inwards along the line of sight"""
    if Q.q: return inlay(skin, view, poly, m)
    bm = cells(poly, st_(view, step)); dead = []; D = {}
    for v in bm.verts:
        p, d = rays(view, v.co.x, v.co.y); h, n = skin.hit(p, d)
        if h is None: dead.append(v); continue
        if n.dot(Vector(d)) > 0: n = -n
        v.co = h + n * lift + Vector(d) * push; D[v.index] = n
    bmesh.ops.delete(bm, geom=dead, context='VERTS'); d0 = -Vector(rays(view, *np.mean(np.array(poly), 0))[1]); turned(bm, lambda f: d0)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(mat(m))
    if smooth and len(me.polygons): sm(o, smooth, False)
    return o
def pocket(skin, view, poly, depth, m='trim', out=.02, step=None, taper=1):
    """a cutter the shape of an outline that follows the skin: use with cut() for lamps, grilles and handles"""
    bm = cells(poly, st_(view, step)); d0 = Vector(rays(view, *np.mean(np.array(poly), 0))[1]); miss = False
    for v in bm.verts:
        p, d = rays(view, v.co.x, v.co.y); h, n = skin.hit(p, d)
        if h is None: miss = True; continue
        v.co = h - Vector(d) * out
    if miss: print('CARS pocket misses the skin', view, poly[0]); bm.free(); return None
    r = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:]); nv = [g for g in r['geom'] if isinstance(g, bmesh.types.BMVert)]; c = sum((v.co for v in nv), Vector()) / len(nv)
    for v in nv: v.co = c + (v.co - c) * taper + d0 * (depth + out)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); me = bpy.data.meshes.new('pocket'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('pocket', me); bpy.context.collection.objects.link(o); me.materials.append(mat(m)); return o
def dense(line, d=.04, closed=False):
    P = [Vector((*p, 0)) for p in line] + ([Vector((*line[0], 0))] if closed else []); out = []
    for a, b in zip(P, P[1:]): k = max(1, int((b - a).length / d)); out += [a.lerp(b, i / k) for i in range(k)]
    return out + [P[-1]]
def strip(skin, view, line, m='seam', w=.006, lift=.002, closed=False, push=0, d=None):
    """a thin line on the skin: panel gaps, rubber, creases"""
    if Q.q == 2: return None
    c = isinstance(view, tuple); P = dense(line, d or pick(.04, .12) * (45 if c else 1), closed); v, f = [], []; k = 45 if c else 1; up = Vector((0, 0, 0))
    for i, p in enumerate(P):
        a, b = (P[i - 1], P[(i + 1) % (len(P) - 1)]) if closed and i in (0, len(P) - 1) else (P[max(i - 1, 0)], P[min(i + 1, len(P) - 1)])
        if closed and i == 0: a = P[-2]
        if closed and i == len(P) - 1: b = P[1]
        t = b - a; t = Vector((t.x / k, t.y, 0)).normalized(); n = Vector((-t.y * k, t.x, 0)) * w / 2
        for s in (1, -1):
            q = p + n * s; o, dr = rays(view, q.x, q.y); h, nn = skin.hit(o, dr)
            if h is None: h, nn = (Vector(v[-2]) if len(v) > 1 else Vector((0, 0, 0))), up
            if nn.dot(Vector(dr)) > 0: nn = -nn
            v.append(tuple(h + nn * lift + Vector(dr) * push))
    f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(P) - 1)]; o = obj('strip', v, f, [m], smooth=0, fix=False); bm = bmesh.new(); bm.from_mesh(o.data); d0 = -Vector(rays(view, *np.mean(np.array([(p.x, p.y) for p in P]), 0))[1]); turned(bm, lambda f: d0); bm.to_mesh(o.data); bm.free(); sm(o, 60, False); return o
def tuck(o, skin, c, gap=.034, first=0):
    """pulls every corner of an inner part back behind the skin, seen from the point c inside the car"""
    c = Vector(c)
    for v in o.data.vertices[first:]:
        d = v.co - c; L = d.length
        if L < .01: continue
        h, n = skin.hit(c, d / L)
        if h is None: continue
        m = (h - c).length - gap / max(.35, abs(n.dot(d / L)))
        if L > m: v.co = c + d * (m / L)
    return o
def ledge(skin, view, z, w, out, th, m, inn=.2, zs=None, n=36):
    """a flat blade that follows the outline of the nose or the tail: splitter, lip, diffuser floor"""
    s = 1 if view == 'front' else -1; v = []; k = 0
    for i in range(n + 1):
        y = w * (2 * i / n - 1); h, _ = skin.hit(*[(5 * s, y, zs or z), (-s, 0, 0)])
        if h is None: continue
        e = out * (1 - (abs(y) / w) ** 6 * .8); k += 1; v += [(h.x + s * e, y, z), (h.x + s * (e - .004), y, z - th), (h.x - s * inn, y, z - th), (h.x - s * inn, y, z)]
    return obj('ledge', v, [(4 * i + j, 4 * i + (j + 1) % 4, 4 * i + 4 + (j + 1) % 4, 4 * i + 4 + j) for i in range(k - 1) for j in range(4)] + [list(range(4)), [4 * k - 4 + j for j in range(4)]], [m], smooth=30)
def plate(skin, view, z, m='trim'):
    """holder of the number plate; prints where cars.js has to put the plate itself"""
    s = 1 if view == 'front' else -1; x = max(s * at(skin, view, y, z + d)[0].x for y in (-.27, 0, .27) for d in (-.065, .065)) + .010; print('CARS plate', view, [round(s * (x + .004), 3), z])
    return rbox((s * (x - .03), 0, z), (.06, .56, .15), m, .006)
def mir(p): return [(-y, z) for y, z in p]
def both(f):
    """front, rear and top outlines: once for each side"""
    return [f(lambda p: p), f(mir)]

# ---------------------------------------------------------------- simple solids
def rbox(c, s, m, bev=.01, seg=2, rot=(0, 0, 0), taper=None, name='box'):
    """box with rounded edges; taper(x, y, z) -> (x, y, z) in unit coordinates -1..1 shapes it first"""
    v = [(x, y, z) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    if taper: v = [taper(*p) for p in v]
    v = [(p[0] * s[0] / 2, p[1] * s[1] / 2, p[2] * s[2] / 2) for p in v]; o = obj(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], [m], smooth=0)
    if bev and Q.q == 0: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = seg; b.limit_method = 'NONE'; apply(o); sm(o, 40)
    M = Matrix.Translation(c) @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X'); o.data.transform(M); return o
def lathe(pr, m, seg=48, c=(0, 0, 0), axis='y', smooth=35, wave=None, close=False):
    """turned part: profile (radius, along) round an axis; wave(i, j) changes the radius for tread blocks"""
    n = len(pr); v = []
    for i in range(seg):
        a = 2 * math.pi * i / seg; ca, sa = math.cos(a), math.sin(a)
        for j, (r, y) in enumerate(pr):
            if wave: r += wave(i, j)
            p = (r * ca, y, r * sa) if axis == 'y' else ((y, r * ca, r * sa) if axis == 'x' else (r * ca, r * sa, y)); v.append((p[0] + c[0], p[1] + c[1], p[2] + c[2]))
    f = [(i * n + j, i * n + j + 1, ((i + 1) % seg) * n + j + 1, ((i + 1) % seg) * n + j) for i in range(seg) for j in range(n - 1)]
    if close: f += [[i * n for i in range(seg)], [i * n + n - 1 for i in range(seg - 1, -1, -1)]]
    o = obj('lathe', v, f, [m], smooth=0); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.dissolve_degenerate(bm, edges=bm.edges, dist=1e-6); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free()
    if smooth: sm(o, smooth, False)
    return o
def cyl(r, w, c, m, seg=32, axis='y', r2=None): return lathe([(r, -w / 2), (r2 or r, w / 2)], m, seg, c, axis, close=True)
def tube(pts, r, m, seg=10, bend=.05, closed=False):
    """a bent pipe through points"""
    P = [Vector(p) for p in pts]; Q_ = []
    if not closed and bend:
        Q_.append(P[0])
        for a, b, c in zip(P, P[1:], P[2:]):
            u, w = (a - b), (c - b); t = min(bend, .45 * u.length, .45 * w.length); s, e = b + u.normalized() * t, b + w.normalized() * t; Q_ += [s * (1 - k) ** 2 + b * 2 * k * (1 - k) + e * k * k for k in (0, .25, .5, .75, 1)]
        Q_.append(P[-1])
    else: Q_ = P
    N = len(Q_); v = []; up = Vector((0, 0, 1)); ref = None
    for i, p in enumerate(Q_):
        t = ((Q_[(i + 1) % N] - Q_[i - 1]) if closed else (Q_[min(i + 1, N - 1)] - Q_[max(i - 1, 0)])).normalized()
        if ref is None: ref = t.cross(up if abs(t.z) < .9 else Vector((1, 0, 0))).normalized()
        ref = (ref - t * ref.dot(t)).normalized(); bi = t.cross(ref); v += [tuple(p + (ref * math.cos(2 * math.pi * k / seg) + bi * math.sin(2 * math.pi * k / seg)) * r) for k in range(seg)]
    f = [(i * seg + k, i * seg + (k + 1) % seg, ((i + 1) % N) * seg + (k + 1) % seg, ((i + 1) % N) * seg + k) for i in range(N if closed else N - 1) for k in range(seg)]
    if not closed: f += [list(range(seg)), [(N - 1) * seg + k for k in range(seg)]]
    return obj('tube', v, f, [m], smooth=50)
def ring(c, R, r, m, seg=32, k=8, axis='x'):
    pts = [(c[0], c[1] + R * math.cos(2 * math.pi * i / seg), c[2] + R * math.sin(2 * math.pi * i / seg)) if axis == 'x' else ((c[0] + R * math.cos(2 * math.pi * i / seg), c[1], c[2] + R * math.sin(2 * math.pi * i / seg))) for i in range(seg)]; return tube(pts, r, m, k, 0, True)
def prism(view, poly, lo, hi, m='trim'):
    """outline pushed straight through: view 'front' (y, z) along x, 'left' (x, z) along y, 'top' (x, y) along z"""
    P = {'front': lambda a, b, t: (t, a, b), 'left': lambda a, b, t: (a, t, b), 'top': lambda a, b, t: (a, b, t)}[view]; n = len(poly)
    return obj('prism', [P(a, b, lo) for a, b in poly] + [P(a, b, hi) for a, b in poly], [list(range(n)), list(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], [m], smooth=0)
def mirror(o):
    """the same part on the other side (y -> -y)"""
    if o is None: return None
    c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c); c.data.transform(Matrix.Scale(-1, 4, (0, 1, 0))); c.data.flip_normals(); return c
def pair(os_): return [x for o in os_ if o for x in (o, mirror(o))]

# ---------------------------------------------------------------- wheel arches
def arch_cut(x, z, r, y0, y1, m='black'):
    """a round tunnel from outside for one wheel, both sides"""
    seg = pick(56, 14, 8); out = []
    for s in (1, -1): out.append(lathe([(r, s * y0), (r, s * y1)], m, seg, (x, 0, z), smooth=0, close=True))
    return out
def arch_lip(skin, x, z, r, m='paint', w=.03, out=.012, a0=-12, a1=192, zmin=0, back=.05):
    """a rounded edge that follows the body round the wheel opening"""
    if Q.q: return []
    res = []
    for s in (1, -1):
        v = []; N = 52; pr = [(-.004, -back), (-.004, .35 * out), (.004, out), (w * .55, out), (w * .85, .55 * out), (w, .0015)]; k = len(pr); last = None
        for i in range(N + 1):
            a = math.radians(a0 + (a1 - a0) * i / N); e = min(1, (min(i, N - i) + .6) / 6); e = e * (2 - e)          # fades out at both ends
            for dr, dy in pr:
                dr, dy = (dr * e, dy * e) if dr > 0 else (dr, dy)
                px, pz = x + (r + dr) * math.cos(a), z + (r + dr) * math.sin(a); h, _ = skin.hit((px, s * 4, max(pz, zmin)), (0, -s, 0)); y = h.y if h else last; last = y; v.append((px, y + s * dy, pz))
        res.append(obj('lip', v, [(k * i + j, k * i + j + 1, k * i + j + k + 1, k * i + j + k) for i in range(N) for j in range(k - 1)], [m], smooth=50))
    return res

# ---------------------------------------------------------------- wheels. Axis along Y, outer face at +Y
def tyre(r, w, rim, block=False, seg=None):
    seg = seg or pick(72, 16, 8); h = w / 2; rr = rim + .004
    if Q.q: return lathe([(r, -h * .86), (r, h * .86), (rr, h * .84)], 'tire', seg)
    sh = .018 if not block else .024; pr = [(rr, -h * .80), (rr + .012, -h * .9), (rr + (r - rr) * .5, -h), (r - sh, -h * .97), (r - sh * .25, -h * .87)]; g = .008 if not block else .011; Y = [-.80, -.52, -.42, -.05, .05, .42, .52, .80]
    for a, b in ((0, 1), (2, 3), (4, 5), (6, 7)):
        y0, y1 = Y[a] * h * .92, Y[b] * h * .92; pr += [(r, y0), (r, y1)]
        if a < 6: pr += [(r - g, y1 + .001), (r - g, Y[b + 1] * h * .92 - .001)]
    pr += [(r - sh * .25, h * .87), (r - sh, h * .97), (rr + (r - rr) * .72, h * .995), (rr + (r - rr) * .5, h), (rr + (r - rr) * .3, h * .985), (rr + .012, h * .9), (rr, h * .80)]; n = len(pr)
    return lathe(pr, 'tire', 96 if block else seg, wave=(lambda i, j: -.009 if block and (i // 2) % 2 and (4 <= j <= 6 or n - 9 <= j <= n - 7 or j in (9, 10, 13, 14) and False) else 0), smooth=30)
def disc(r, w, y=0.0):
    return [lathe([(r * .33, y - .011), (r * 1.0, y - .011), (r, y + .011), (r * .55, y + .011), (r * .53, y + .03), (r * .2, y + .03)], 'disc', 40, smooth=30)]
def flat_disc(quads, y, m):
    """flat pieces on the outer face of a simple wheel, given as (x, z) corners"""
    v, f = [], []
    for q in quads:
        a, b, c = q[0], q[1], q[2]; up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0; q = q if up else q[::-1]; f.append(tuple(range(len(v), len(v) + len(q)))); v += [(x, y, z) for x, z in q]
    return obj('face', v, f, [m], smooth=0, fix=False)
def polar(r, a): return (r * math.cos(a), r * math.sin(a))
def steel_wheel(r, w, rim, m='rim'):
    """pressed steel wheel with round holes, five nuts and a hub"""
    h = w / 2; P = [tyre(r, w, rim, True)]
    if Q.q: return join(P + [cyl(rim, .02, (0, h * .45, 0), m, pick(9, 12, 6)), flat_disc([[polar(rim * s, 2 * math.pi * (i + t) / 8) for s, t in ((.60, .32), (.60, .68), (.80, .66), (.80, .34))] for i in range(8)], h * .45 + .013, 'dark'), flat_disc([[polar(rim * .2, 2 * math.pi * i / 6) for i in range(6)]], h * .45 + .015, 'trim')], 'wheel')
    P.append(lathe([(rim * .98, -h * .82), (rim * .93, -h * .5), (rim * .88, -h * .1), (rim * .88, h * .3), (rim * .97, h * .62), (rim * 1.03, h * .80), (rim * 1.05, h * .845), (rim * 1.02, h * .86), (rim * .985, h * .80)], m, 64, smooth=45))
    face = lathe([(.05, h * .42), (rim * .33, h * .40), (rim * .40, h * .44), (rim * .52, h * .60), (rim * .60, h * .62), (rim * .78, h * .50), (rim * .885, h * .28), (rim * .885, h * .22), (rim * .78, h * .44), (rim * .60, h * .56), (rim * .52, h * .54), (rim * .40, h * .38), (rim * .33, h * .34), (.05, h * .36), (.05, h * .42)], m, 64, smooth=40)
    cs = [];
    for i in range(10): a = 2 * math.pi * (i + .5) / 10; cs.append(lathe([(rim * .085, 0), (rim * .085, h * 1.4)], m, 14, (rim * .70 * math.cos(a), 0, rim * .70 * math.sin(a)), smooth=0, close=True))
    P.append(cut(face, cs)); sm(face, 40)
    for i in range(5): a = 2 * math.pi * i / 5 + .3; P.append(lathe([(.0, h * .56), (.010, h * .56), (.0125, h * .52), (.0125, h * .38)], 'chrome', 6, (rim * .30 * math.cos(a), 0, rim * .30 * math.sin(a)), smooth=20))
    P += [lathe([(0, h * .78), (.026, h * .78), (.034, h * .74), (.036, h * .60), (.044, h * .56), (.046, h * .36)], 'trim', 24, smooth=35)] + disc(rim * .74, w, -h * .1)
    return join(P, 'wheel')
def alloy(r, w, rim, n=5, pairs=True, sp=.026, fork=.11, lipm='rimlip', twist=0, dish=.35, hub=.2, seg=None, width2=None, fill=None):
    """cast wheel: n spokes or n pairs of spokes, each a tapering bar from hub to edge"""
    h = w / 2; P = [tyre(r, w, rim)]
    if Q.q:
        k = n if n > 7 else n * 2 if pairs else n; g = .30 if n <= 7 and pairs else .5; at_ = lambda i: 2 * math.pi * ((i // 2 + (.5 - g / 2 if i % 2 == 0 else .5 + g / 2)) / n if k == 2 * n else i / k); wd = min(.10, .9 / k)
        return join(P + [lathe([(0, h * .60), (rim * .95, h * .62)], 'dark', 12), lathe([(rim * .88, h * .72), (rim * 1.03, h * .85)], 'rim', 12), flat_disc([[polar(rim * .10, at_(i) - 1.2), polar(rim * .10, at_(i) + 1.2), polar(rim * .92, at_(i) + wd), polar(rim * .92, at_(i) - wd)] for i in range(k)] + [[polar(rim * .2, 2 * math.pi * i / 6) for i in range(6)]], h * .74, 'rim')], 'wheel')
    P.append(lathe([(rim * .98, -h * .82), (rim * .93, -h * .5), (rim * .90, h * .0), (rim * .92, h * .55), (rim * .965, h * .80)], 'rim', 64, smooth=45)); P.append(lathe([(rim * .955, h * .74), (rim * .965, h * .845), (rim * 1.0, h * .875), (rim * 1.03, h * .86), (rim * 1.03, h * .80)], lipm, 64, smooth=45))
    y_h, y_e = h * (.80 - dish), h * .80
    P.append(lathe([(0, y_h + .012), (rim * hub * .45, y_h + .012), (rim * hub * .55, y_h + .004), (rim * hub * .95, y_h), (rim * hub * 1.05, y_h - .012), (rim * hub * 1.05, y_h - .06)], 'rim', 40, smooth=35)); P.append(lathe([(0, y_h + .016), (rim * hub * .40, y_h + .016), (rim * hub * .44, y_h + .010)], 'trim', 24, smooth=35))
    for i in range(5): a = 2 * math.pi * (i + .5) / 5; P.append(cyl(.0085, .02, (rim * hub * .74 * math.cos(a), y_h + .002, rim * hub * .74 * math.sin(a)), 'trim', 8))
    ang = [2 * math.pi * i / n for i in range(n)]; A = [(a, o) for a in ang for o in ((-fork, fork) if pairs else (0,))]
    for a, off in A:
        v = []; K = 6
        for k in range(K + 1):
            t = k / K; rad = rim * (hub * .8 + (.968 - hub * .8) * t); an = a + off * (.45 + .9 * t) + twist * t * t; hw = sp * (1.05 - .35 * math.sin(math.pi * min(1, t * 1.15)) + .3 * t ** 3) * .5; hw = hw if not width2 else hw * (1 + (width2 - 1) * t); y1 = y_h + (y_e - y_h) * (t ** 1.6); y0 = y1 - .030 + .008 * t; c, s = math.cos(an), math.sin(an); tx, tz = -s, c
            v += [(rad * c - tx * hw * 1.25, y0, rad * s - tz * hw * 1.25), (rad * c - tx * hw, y1 - .004, rad * s - tz * hw), (rad * c - tx * hw * .72, y1, rad * s - tz * hw * .72), (rad * c + tx * hw * .72, y1, rad * s + tz * hw * .72), (rad * c + tx * hw, y1 - .004, rad * s + tz * hw), (rad * c + tx * hw * 1.25, y0, rad * s + tz * hw * 1.25)]
        f = [(6 * k + j, 6 * k + (j + 1) % 6, 6 * k + 6 + (j + 1) % 6, 6 * k + 6 + j) for k in range(K) for j in range(6)] + [list(range(6)), [6 * K + j for j in range(6)]]; o = obj('spoke', v, f, ['rim'], smooth=30); P.append(o)
    P += disc(rim * .80, w, -h * .05); return join(P, 'wheel')
def caliper(r, w, m='caliper'): return rbox((r * .66, -.005, r * .22), (.085, .10, .20), m, .016, rot=(0, -.32, 0), name='caliper')

# ---------------------------------------------------------------- out
def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)
def export(objs, name):
    for o in objs:
        used = sorted({p.material_index for p in o.data.polygons}); ms = [o.data.materials[i] for i in used]; ix = {a: b for b, a in enumerate(used)}; mi = [ix[p.material_index] for p in o.data.polygons]; o.data.materials.clear(); [o.data.materials.append(m) for m in ms]
        for p, i in zip(o.data.polygons, mi): p.material_index = i
    for x in bpy.context.selected_objects: x.select_set(False)
    [o.select_set(True) for o in objs]; f = os.path.join(OUT, name); bpy.ops.export_scene.gltf(filepath=f, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_texcoords=False, export_image_format='NONE')
    print('CARS', name, os.path.getsize(f) // 1024, 'KB', {o.name: tris(o) for o in objs}, 'total with 4 wheels', sum(tris(o) * (4 if o.name.startswith(('wheel', 'caliper')) else 1) for o in objs), flush=True)
def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def place_wheels(w, S):
    """for low and far models: the four wheels become part of the body"""
    out = []
    for x in (S['xf'], S['xr']):
        for s in (1, -1): o = w.copy(); o.data = w.data.copy(); bpy.context.collection.objects.link(o); o.data.transform(Matrix.Translation((x, s * S['ty'], S['r'])) @ Matrix.Rotation(0 if s > 0 else math.pi, 4, 'Z')); out.append(o)
    drop(w); return out
def simple_wheels(S, seg=8):
    """far away: a tread and one face each"""
    out = []
    for x in (S['xf'], S['xr']):
        for s in (1, -1):
            c = [(x + S['r'] * math.cos(2 * math.pi * (i + .5) / seg), S['r'] + S['r'] * math.sin(2 * math.pi * (i + .5) / seg)) for i in range(seg)]; y1 = s * (S['ty'] + S['rw'] / 2); y0 = y1 - s * .22
            f = [list(range(seg))] + [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)]; out.append(obj('w', [(a, y1, b) for a, b in c] + [(a, y0, b) for a, b in c], f, ['tire'], smooth=0, fix=False)); bm = bmesh.new(); bm.from_mesh(out[-1].data); mid = Vector((x, y1 - s * .11, S['r']))
            for q in bm.faces:
                q.normal_update()
                if q.normal.dot(q.calc_center_median() - mid) < 0: q.normal_flip()
            bm.to_mesh(out[-1].data); bm.free()
    return out
def tidy(o, deg=1.5):
    """joins faces that lie in one plane and have one material: the cuts of inlay() leave many"""
    act(o); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=.0004); bmesh.ops.dissolve_limit(bm, angle_limit=math.radians(deg), use_dissolve_boundaries=False, verts=bm.verts, edges=bm.edges, delimit={'MATERIAL'}); bmesh.ops.triangulate(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def shrink(o, n):
    """last step for far models: fold it down to n triangles if it has more"""
    n0 = tris(o); tidy(o, 5)
    if tris(o) > n: print('CARS too many triangles:', n0, '->', tris(o)); act(o); m = o.modifiers.new('t', 'TRIANGULATE'); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = n / tris(o); apply(o); sm(o, 45, False)
    return o

if __name__ == '__main__':
    sys.modules['build_cars'] = sys.modules['__main__']; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    a = sys.argv[sys.argv.index('--') + 1:]; OUT = a[0]; os.makedirs(OUT, exist_ok=True); which = a[1] if len(a) > 1 else 'all'; levels = [a[2]] if len(a) > 2 else ['hero', 'low', 'far']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    import build_cars_shas, build_cars_modern, build_cars_traffic, build_cars_police
    ALL = {**build_cars_shas.CARS, **build_cars_modern.CARS, **build_cars_traffic.CARS, **build_cars_police.CARS}
    for k, (fn, lv) in ALL.items():
        if which not in ('all', k): continue
        for l in levels:
            if l in lv: Q.q = ('hero', 'low', 'far').index(l); clear(); export(fn(), f'{k}.glb' if l == 'hero' else f'{k}_{l}.glb')
