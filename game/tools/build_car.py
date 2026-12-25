"""Models the player's sports sedan, a parked sedan and an SUV from code. Own design, no brand marks.
Run: blender -b --factory-startup -noaudio --python-exit-code 1 -P tools/build_car.py -- assets out_preview_dir
Axes in Blender: +X front, +Y left, +Z up (metres). In three.js: +X front, +Y up, +Z right."""
import bpy, bmesh, math, sys, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
out, prev = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
def lin(h): return [((c / 255 + .055) / 1.055) ** 2.4 if c / 255 > .04045 else c / 255 / 12.92 for c in bytes.fromhex(h[1:])]
MATS = dict(paint=('#b8bec6', .55, .28), glass=('#0b0f13', .0, .05), black=('#0d0e10', 0, .55), trim=('#17191c', .2, .35), chrome=('#d5d8db', 1, .18), lampf=('#eef4ff', 0, .1), lampr=('#8e0b0b', 0, .18),
    tire=('#131314', 0, .85), rim=('#3a3d42', .9, .3), rimlip=('#c9ccd0', 1, .2), disc=('#8a8c8f', 1, .35), caliper=('#c4161c', .1, .35), plate=('#f2f2ee', 0, .5), amber=('#d9780f', 0, .25), seam=('#08090a', 0, .8))
def mat(n):
    m = bpy.data.materials.get(n)
    if m: return m
    m = bpy.data.materials.new(n); c, me, ro = MATS[n]; m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(c), 1); b.inputs['Metallic'].default_value = me; b.inputs['Roughness'].default_value = ro; m.diffuse_color = (*lin(c), 1); return m
def obj(name, verts, faces, mats, fm=None, smooth=40):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for m in mats: me.materials.append(mat(m))
    if fm:
        for f, i in zip(me.polygons, fm): f.material_index = i
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth: sm(o, smooth)
    return o
def act(o):
    for x in bpy.context.selected_objects: x.select_set(False)
    o.select_set(True); bpy.context.view_layer.objects.active = o
def sm(o, ang): act(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(ang), keep_sharp_edges=True)
def apply(o): 
    act(o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def subdiv(o, n):
    if not n: return
    m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = n; apply(o)
def cyl(name, r, w, c, m, seg=48, r2=None, axis='Y'):
    v, f = [], []
    for s, rr in ((-1, r), (1, r2 or r)):
        for i in range(seg):
            a = 2 * math.pi * i / seg; p = (rr * math.cos(a), s * w / 2, rr * math.sin(a))
            v.append((p[0] + c[0], p[1] + c[1], p[2] + c[2]) if axis == 'Y' else (p[1] + c[0], p[0] + c[1], p[2] + c[2]))
    f = [(i, (i + 1) % seg, seg + (i + 1) % seg, seg + i) for i in range(seg)] + [tuple(range(seg)), tuple(range(2 * seg - 1, seg - 1, -1))]
    return obj(name, v, f, [m], smooth=35)
def cube(name, c, s, m, bev=.01, seg=2):
    v = [(c[0] + sx * s[0] / 2, c[1] + sy * s[1] / 2, c[2] + sz * s[2] / 2) for sx in (-1, 1) for sy in (-1, 1) for sz in (-1, 1)]
    o = obj(name, v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], [m], smooth=0)
    if bev: b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = seg; apply(o); sm(o, 40)
    return o
def join(os_, name):
    act(os_[0]); [o.select_set(True) for o in os_]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.data.name = name; return o

def shell(name, st, sub, cap=(True, True)):
    """st: rows of (x, [(y,z)...half section from bottom centre to top centre])"""
    n = len(st[0][1]); v = []; ring = 2 * n - 2
    for x, h in st:
        xs = [x] * n if not isinstance(x, list) else x
        v += [(xs[i], y, z) for i, (y, z) in enumerate(h)] + [(xs[i], -h[i][0], h[i][1]) for i in range(n - 2, 0, -1)]
    f = [(a * ring + i, a * ring + (i + 1) % ring, (a + 1) * ring + (i + 1) % ring, (a + 1) * ring + i) for a in range(len(st) - 1) for i in range(ring)]
    for on, a in zip(cap, (0, len(st) - 1)):
        if on:
            L = lambda i: a * ring + i; R = lambda i: a * ring + (ring - i) % ring
            f += [(L(i), L(i + 1), R(i + 1), R(i)) if 0 < i < n - 2 else ((L(0), L(1), R(1)) if i == 0 else (L(i), L(i + 1), R(i))) for i in range(n - 1)]
    return v, f, ring

def lower(S, sub):
    st = []
    for x, w, zb, zsh, zt in S['body']:
        zm = zb + (zsh - zb) * .52
        st.append((x, [(0, zb), (.62 * w, zb), (.94 * w, zb + .025), (.985 * w, zb + (zsh - zb) * .24), (w, zm), (.988 * w, zsh - .085), (.965 * w, zsh - .012), (.875 * w, zsh + (zt - zsh) * .45), (.5 * w, zt), (0, zt + .012)]))
    v, f, ring = shell('body', st, sub); o = obj('body', v, f, ['paint', 'black'], smooth=0)
    cr = o.data.attributes.new('crease_edge', 'FLOAT', 'EDGE')
    for e in o.data.edges:
        a, b = e.vertices
        if abs(a - b) == ring and a % ring in (6, ring - 6): cr.data[e.index].value = .55      # shoulder line
        if abs(a - b) == ring and a % ring in (2, ring - 2): cr.data[e.index].value = .6
    subdiv(o, sub); return o
def cabin(S, sub):
    st = []; C = S['cabin']
    for x, yb, zb, yr, zr in C:
        st.append((x, [(0, zb - .12), (yb * .9, zb - .12), (yb, zb), (yb + (yr - yb) * .55, zb + (zr - zb) * .58), (yr + .012, zr - .035), (yr - .07, zr - .004), (yr * .5, zr + .012), (0, zr + .018)]))
    v, f, ring = shell('cabin', st, sub); fm = []; X = [r[0] for r in C]; W0, W1, R0, R1, D0, D1 = S['glass']
    for a in range(len(C) - 1):
        xm = (X[a] + X[a + 1]) / 2
        for i in range(ring):
            k = min(i, ring - 1 - i); g = 0
            if k in (2, 3) and D0 < xm < D1: g = 1
            if k >= 5 and (W0 < xm < W1 or R0 < xm < R1): g = 1
            if k in (2, 3) and any(abs(xm - p) < .06 for p in S['pillars']): g = 2
            fm.append(g)
    fm += [0] * (len(f) - len(fm)); o = obj('cabin', v, f, ['paint', 'glass', 'trim'], fm, smooth=0)
    cr = o.data.attributes.new('crease_edge', 'FLOAT', 'EDGE'); key = {}
    for p in o.data.polygons:
        for k in p.edge_keys: key.setdefault(k, set()).add(p.material_index)
    for e in o.data.edges:
        if len(key.get(tuple(sorted(e.vertices)), {0})) > 1: cr.data[e.index].value = .7
    subdiv(o, sub); return o

class Skin:
    def __init__(s, objs):
        v, f = [], []
        for o in objs:
            b = len(v); v += [tuple(p.co) for p in o.data.vertices]; f += [tuple(b + i for i in p.vertices) for p in o.data.polygons]
        s.t = BVHTree.FromPolygons(v, f)
    def hit(s, p, d):
        h = s.t.ray_cast(Vector(p), Vector(d)); return h[0], h[1]
def rays(view, a, b):
    if view == 'front': return (4, a, b), (-1, 0, 0)
    if view == 'rear': return (-4, a, b), (1, 0, 0)
    if view == 'left': return (a, 3, b), (0, -1, 0)
    if view == 'right': return (a, -3, b), (0, 1, 0)
    if view == 'top': return (a, b, 3), (0, 0, -1)
def patch(skin, view, poly, m, lift=.004, step=.03, name='patch', thick=0):
    """a panel cut from a 2D outline and laid onto the body"""
    bm = bmesh.new(); vs = [bm.verts.new((x, y, 0)) for x, y in poly]; bm.faces.new(vs)
    lo = [min(p[i] for p in poly) for i in (0, 1)]; hi = [max(p[i] for p in poly) for i in (0, 1)]
    for ax in (0, 1):
        n = int((hi[ax] - lo[ax]) / step)
        for k in range(1, n + 1):
            c = [0, 0, 0]; c[ax] = lo[ax] + (hi[ax] - lo[ax]) * k / (n + 1); no = [0, 0, 0]; no[ax] = 1
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=c, plane_no=no)
    bm.verts.ensure_lookup_table(); dead = []
    for v in bm.verts:
        p, d = rays(view, v.co.x, v.co.y); h, n = skin.hit(p, d)
        if h is None: dead.append(v); continue
        if n.dot(Vector(d)) > 0: n = -n
        v.co = h + n * lift
    bmesh.ops.delete(bm, geom=dead, context='VERTS')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(mat(m))
    want = -Vector(rays(view, 0, 0)[1]); bm = bmesh.new(); bm.from_mesh(me)
    for f in bm.faces:
        f.normal_update()
        if f.normal.dot(want) < 0: f.normal_flip()
    bm.to_mesh(me); bm.free(); sm(o, 60); return o
def seam(skin, view, line, m='seam', w=.007, lift=.0025):
    r = []
    P = [Vector((*p, 0)) for p in line]; Q = []
    for a, b in zip(P, P[1:]):
        k = max(1, int((b - a).length / .04)); Q += [a.lerp(b, i / k) for i in range(k)]
    Q.append(P[-1]); v, f = [], []
    for i, p in enumerate(Q):
        t = (Q[min(i + 1, len(Q) - 1)] - Q[max(i - 1, 0)]).normalized(); n = Vector((-t.y, t.x, 0)) * w / 2
        for s in (1, -1):
            q = p + n * s; o, d = rays(view, q.x, q.y); h, nn = skin.hit(o, d)
            if h is None: h, nn = Vector(o), Vector((0, 0, 0))
            if nn.dot(Vector(d)) > 0: nn = -nn
            v.append(tuple(h + nn * lift))
    for i in range(len(Q) - 1):
        q = (2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2); f.append(q)
    me = bpy.data.meshes.new('seam'); me.from_pydata(v, [], f); o = bpy.data.objects.new('seam', me); bpy.context.collection.objects.link(o); me.materials.append(mat(m))
    want = -Vector(rays(view, 0, 0)[1]); bm = bmesh.new(); bm.from_mesh(me)
    for fc in bm.faces:
        fc.normal_update()
        if fc.normal.dot(want) < 0: fc.normal_flip()
    bm.to_mesh(me); bm.free(); return o
def mir(p): return [(-y, z) for y, z in p]

SPORT = dict(L=4.8, xf=1.42, xr=-1.38, r=.338, rw=.25, ty=.805, arch=.40,
    body=[(-2.41, .66, .44, .88, .91), (-2.37, .82, .31, .96, .995), (-2.20, .905, .24, 1.00, 1.055), (-1.80, .945, .20, 1.005, 1.06), (-1.38, .962, .18, .985, 1.045), (-.95, .945, .165, .955, 1.02), (-.3, .925, .16, .93, .99), (.4, .92, .16, .908, .968), (.95, .93, .165, .892, .955), (1.42, .952, .17, .868, .925), (1.82, .935, .175, .82, .868), (2.12, .885, .175, .755, .795), (2.31, .78, .18, .68, .705), (2.40, .60, .22, .585, .60)],
    cabin=[(-1.86, .70, .98, .52, 1.045), (-1.62, .76, .98, .565, 1.13), (-1.02, .80, .965, .60, 1.325), (-.88, .805, .96, .605, 1.352), (-.38, .82, .945, .62, 1.402), (-.30, .82, .945, .62, 1.405), (.18, .82, .93, .62, 1.385), (.30, .82, .925, .615, 1.355), (.86, .81, .92, .60, 1.06), (1.14, .77, .915, .56, .935)],
    glass=(.30, 1.14, -1.86, -.88, -1.62, .86), pillars=(-.34,))
SEDAN = dict(SPORT, cabin=[(-1.95, .70, .98, .55, 1.06), (-1.72, .76, .98, .58, 1.16), (-1.22, .80, .965, .61, 1.40), (-1.08, .805, .96, .615, 1.425), (-.38, .82, .945, .63, 1.462), (-.30, .82, .945, .63, 1.464), (.22, .82, .93, .63, 1.44), (.34, .82, .925, .62, 1.405), (.92, .81, .92, .60, 1.08), (1.2, .77, .915, .56, .94)], glass=(.34, 1.2, -1.95, -1.08, -1.72, .92), arch=.385, r=.325, rw=.215, ty=.80)
SUV = dict(L=4.95, xf=1.48, xr=-1.38, r=.395, rw=.27, ty=.83, arch=.475,
    body=[(-2.44, .80, .55, 1.08, 1.11), (-2.40, .90, .42, 1.12, 1.15), (-2.24, .955, .36, 1.14, 1.18), (-1.80, .975, .32, 1.14, 1.18), (-1.38, .985, .30, 1.135, 1.175), (-.95, .975, .29, 1.125, 1.17), (-.3, .965, .29, 1.12, 1.165), (.4, .965, .29, 1.115, 1.16), (.95, .97, .29, 1.11, 1.17), (1.48, .985, .30, 1.10, 1.17), (1.95, .975, .31, 1.08, 1.15), (2.26, .945, .32, 1.04, 1.10), (2.40, .88, .34, .97, 1.01), (2.46, .76, .40, .88, .90)],
    cabin=[(-2.36, .84, 1.12, .70, 1.20), (-2.30, .86, 1.12, .715, 1.45), (-2.16, .865, 1.12, .725, 1.80), (-2.02, .87, 1.12, .73, 1.835), (-1.46, .873, 1.12, .735, 1.86), (-1.36, .873, 1.12, .735, 1.862), (-.42, .875, 1.115, .74, 1.875), (-.32, .875, 1.115, .74, 1.875), (.30, .87, 1.11, .735, 1.85), (.44, .87, 1.11, .73, 1.815), (.96, .86, 1.11, .71, 1.28), (1.12, .84, 1.11, .69, 1.13)], glass=(.44, 1.12, -2.36, -2.16, -2.02, .96), pillars=(-.37, -1.41))

def build(S, sub, sport, low=False):
    B = lower(S, sub); C = cabin(S, sub); skin0 = Skin([B])
    for x in (S['xf'], S['xr']):                                     # wheel arches
        for s in (1, -1):
            c = cyl('cut', S['arch'], .62, (x, s * (S['ty'] + .06), S['r'] + .005), 'black', 40 if not low else 20); b = B.modifiers.new('a', 'BOOLEAN'); b.object = c; b.operation = 'DIFFERENCE'; b.solver = 'EXACT'
            try: b.material_mode = 'TRANSFER'
            except Exception: pass
            apply(B); bpy.data.objects.remove(c)
    sm(B, 32); sm(C, 38); P = [B, C]; sk = Skin([B, C]); zt = lambda f: f
    suv = S is SUV or S['L'] > 4.9; k = 1.0
    V = [r for r in S['body']]; zf = V[-3][3]; zr = V[1][3]; wF = V[-2][1]; wR = V[1][1]
    st = .03 if not low else .09
    if not low:                                                      # arch lips
        for x in (S['xf'], S['xr']):
            for s in (1, -1):
                v, f = [], []; N = 44
                for i in range(N + 1):
                    a = math.radians(-14 + 208 * i / N); q = []
                    for rr, dy in ((S['arch'] - .004, .004), (S['arch'] + .004, .016), (S['arch'] + .022, .014), (S['arch'] + .034, .001)):
                        px, pz = x + rr * math.cos(a), S['r'] + .005 + rr * math.sin(a); h, _ = skin0.hit((px, s * 3, max(pz, V[5][2] + .05)), (0, -s, 0)); v.append((px, (h.y if h else s * .93) + s * dy, pz))
                f = [(4 * i + j, 4 * i + j + 1, 4 * i + j + 5, 4 * i + j + 4) for i in range(N) for j in range(3)]; P.append(obj('lip', v, f, ['paint'], smooth=50))
    # lights, grille, plates
    if not suv:
        hl = [(.44, .585), (.74, .625), (.865, .70), (.86, .735), (.70, .70), (.46, .645)]; dr = [(.47, .632), (.71, .683), (.845, .722), (.845, .712), (.71, .670), (.47, .618)]
        gr = [(-.42, .60), (.42, .60), (.50, .50), (.40, .41), (-.40, .41), (-.50, .50)]; lo = [(-.62, .235), (.62, .235), (.70, .33), (.52, .375), (-.52, .375), (-.70, .33)]
        tl = [(.30, .885), (.86, .875), (.88, .76), (.62, .765), (.30, .805)]; bar = [(-.30, .872), (.30, .872), (.30, .825), (-.30, .825)]; rp = (.665, .13); dif = [(-.74, .27), (.74, .27), (.66, .47), (-.66, .47)]; fp = .335
    else:
        hl = [(.50, .90), (.90, .92), (.92, .78), (.52, .74)]; dr = [(.52, .885), (.89, .905), (.89, .885), (.52, .865)]; gr = [(-.47, .93), (.47, .93), (.47, .66), (-.47, .66)]; lo = [(-.70, .42), (.70, .42), (.74, .54), (-.74, .54)]
        tl = [(.66, 1.06), (.90, 1.05), (.90, .74), (.70, .74)]; bar = [(-.5, .80), (.5, .80), (.5, .77), (-.5, .77)]; rp = (.90, .13); dif = [(-.70, .46), (.70, .46), (.74, .56), (-.74, .56)]; fp = .58
    for s in (0, 1):
        g = mir if s else (lambda p: p)
        P += [patch(sk, 'front', g(hl), 'trim', .004, st), patch(sk, 'front', g(dr), 'lampf', .008, st), patch(sk, 'rear', g(tl), 'lampr', .006, st)]
        if not low and not suv:
            for cx in (.60, .73): P.append(patch(sk, 'front', g([(cx + .032 * math.cos(a * math.pi / 5), .645 + (cx - .6) * .25 + .022 * math.sin(a * math.pi / 5)) for a in range(10)]), 'lampf', .008, .02))
            P.append(patch(sk, 'front', g([(.70, .27), (.80, .33), (.82, .42), (.76, .43)]), 'black', .004, st))
            P.append(patch(sk, 'rear', g([(.70, .52), (.82, .55), (.82, .52), (.70, .495)]), 'amber', .005, st))
    P += [patch(sk, 'front', gr, 'black', .004, st), patch(sk, 'front', lo, 'black', .004, st), patch(sk, 'rear', bar, 'lampr', .006, st), patch(sk, 'rear', dif, 'black', .005, st)]
    P += [patch(sk, 'rear', [(-.26, rp[0] - .065), (.26, rp[0] - .065), (.26, rp[0] + .065), (-.26, rp[0] + .065)], 'plate', .012, .2), patch(sk, 'front', [(-.26, fp - .06), (.26, fp - .06), (.26, fp + .06), (-.26, fp + .06)], 'plate', .014, .2)]
    zsill = V[6][2]; zs = V[6][3]
    if not low:
        for i in range(1, 6): z = gr[-1][1] - .06 + (.16 if not suv else .24) * i / 6 if not suv else .66 + .27 * i / 6; P.append(seam(sk, 'front', [(-.38, z), (.38, z)], 'trim' if not suv else 'chrome', .008 if not suv else .02, .008))
        dx0, dx1 = (-.98, .92); mid = -.34
        for v in ('left', 'right'):
            P += [seam(sk, v, [(dx1 + .03, zs - .02), (dx1, zs * .62), (dx1 - .06, zsill + .10), (dx0 + .32, zsill + .10), (dx0 + .08, zsill + .22), (dx0, zs * .60), (dx0 + .02, zs - .01)]), seam(sk, v, [(mid, zs - .01), (mid - .01, zsill + .10)])]
            for hx in ((-.72, -.52), (.02, .22)): P.append(patch(sk, v, [(hx[0], zs - .125), (hx[1], zs - .125), (hx[1], zs - .150), (hx[0], zs - .150)], 'paint', .016, .05))
            P.append(patch(sk, v, [(-1.0, zsill + .03), (1.0, zsill + .03), (.97, zsill + .085), (-.97, zsill + .085)], 'trim', .006, .06))
            P.append(patch(sk, v, [(1.86, .60 if not suv else .72), (1.98, .60 if not suv else .72), (1.98, .575 if not suv else .69), (1.86, .575 if not suv else .69)], 'amber', .005, .04))
        hz = (.62, 1.0) ; P += [seam(sk, 'top', [(1.06, s * .74), (1.55, s * .70), (2.02, s * .60), (2.2, s * .42)]) for s in (1, -1)]
        if not suv: P += [seam(sk, 'top', [(1.10, s * .34), (1.6, s * .30), (2.1, s * .24)], 'paint', .03, .006) for s in (1, -1)] + [seam(sk, 'top', [(-1.93, s * .66), (-2.28, s * .70)]) for s in (1, -1)] + [seam(sk, 'rear', [(-.70, .765), (.70, .765)])]
    zmir = zs + .09
    for s in (1, -1):
        m = cube('mirror', (.70, s * (.955 if not suv else 1.03), zmir), (.13, .20, .125), 'paint', .045, 3 if not low else 1); a = cube('arm', (.72, s * (.84 if not suv else .92), zmir - .05), (.07, .24, .035), 'trim', 0); P += [m, a]
        if not low: P.append(cube('mglass', (.632, s * (.96 if not suv else 1.035), zmir), (.006, .16, .09), 'glass', 0))
    if sport:
        P.append(cube('split', (2.06, 0, .188), (.62, 1.30, .02), 'black', .005)); P += [cube('skirt', (.02, s * .885, .188), (1.78, .10, .05), 'black', .008) for s in (1, -1)]
        # boot lip
        v, f = [], []; N = 24
        for i in range(N + 1):
            y = -.80 + 1.6 * i / N; e = 1 - (abs(y) / .80) ** 4 * .7; x = -2.24 + .10 * (y / .8) ** 2; h, _ = sk.hit((x, y, 3), (0, 0, -1)); h2, _ = sk.hit((x + .16, y, 3), (0, 0, -1)); z = h.z if h else 1; z2 = h2.z if h2 else 1
            v += [(x + .16, y, z2 + .001), (x - .015, y, z + .062 * e), (x - .035, y, z + .055 * e), (x - .005, y, z - .01)]
        f = [(4 * i + j, 4 * i + (j + 1) % 4, 4 * i + 4 + (j + 1) % 4, 4 * i + 4 + j) for i in range(N) for j in range(4)] + [(0, 1, 2, 3), (4 * N + 3, 4 * N + 2, 4 * N + 1, 4 * N)]; P.append(obj('lipwing', v, f, ['trim'], smooth=30))
        for s in (1, -1):
            for dy in (.46, .56): P += [cyl('ex', .043, .16, (-2.36, s * dy, .335), 'chrome', 20, axis='X'), cyl('exi', .036, .162, (-2.362, s * dy, .335), 'black', 16, axis='X')]
    P.append(cube('floor', (0, 0, V[6][2] + .05), (3.9, 1.3, .08), 'black', 0))
    return join(P, 'body')
def wheel(r, w, seg=56, spokes=10, low=False):
    P = []; pr = [(r * .70, -w / 2 + .006), (r * .74, -w / 2), (r * .955, -w / 2 + .012), (r, -w / 2 + .04), (r, w / 2 - .04), (r * .955, w / 2 - .012), (r * .74, w / 2), (r * .70, w / 2 - .006)]
    if low: seg = 18
    def lathe(pr, m, name, sg=seg, sa=35):
        v = [(a * math.cos(2 * math.pi * i / sg), y, a * math.sin(2 * math.pi * i / sg)) for i in range(sg) for a, y in pr]; n = len(pr)
        return obj(name, v, [(i * n + j, i * n + j + 1, ((i + 1) % sg) * n + j + 1, ((i + 1) % sg) * n + j) for i in range(sg) for j in range(n - 1)], [m], smooth=sa)
    P.append(lathe(pr, 'tire', 'tire')); P.append(lathe([(r * .73, w / 2 - .002), (r * .715, w / 2 + .004), (r * .69, w / 2 - .004), (r * .66, w / 2 - .05), (r * .63, -w / 2 + .02)], 'rimlip' if not low else 'rim', 'lip'))
    if low: P.append(cyl('face', r * .69, .01, (0, w / 2 - .03, 0), 'rim', 18)); return join(P, 'wheel')
    P.append(cyl('disc', r * .52, .022, (0, .0, 0), 'disc', 40)); P.append(cyl('hub', r * .17, .07, (0, w / 2 - .055, 0), 'rim', 24)); P.append(cyl('cap', r * .085, .012, (0, w / 2 - .016, 0), 'trim', 20))
    for i in range(spokes // 2):
        for off in (-.13, .13):
            a = 2 * math.pi * i / (spokes // 2); c0, c1 = a + off * .9, a + off * 1.55; hw0, hw1 = .020, .016; v = []
            for rad, ang, hw, y0, y1 in ((r * .13, c0, hw0, w / 2 - .070, w / 2 - .022), (r * .42, (c0 + c1) / 2, hw0, w / 2 - .072, w / 2 - .030), (r * .685, c1, hw1, w / 2 - .050, w / 2 - .010)):
                cx, cz = rad * math.cos(ang), rad * math.sin(ang); tx, tz = -math.sin(a), math.cos(a)
                v += [(cx - tx * hw, y0, cz - tz * hw), (cx + tx * hw, y0, cz + tz * hw), (cx + tx * hw * .7, y1, cz + tz * hw * .7), (cx - tx * hw * .7, y1, cz - tz * hw * .7)]
            f = [(4 * k + j, 4 * k + (j + 1) % 4, 4 * k + 4 + (j + 1) % 4, 4 * k + 4 + j) for k in range(2) for j in range(4)] + [(0, 1, 2, 3), (8, 9, 10, 11)]; P.append(obj('spoke', v, f, ['rim'], smooth=30))
    return join(P, 'wheel')
def export(objs, name):
    for x in bpy.context.selected_objects: x.select_set(False)
    [o.select_set(True) for o in objs]; bpy.ops.export_scene.gltf(filepath=os.path.join(out, name), export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_texcoords=False, export_image_format='NONE')
    print('CAR', name, os.path.getsize(os.path.join(out, name)) // 1024, 'KB', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs})
def caliper(r, w): return cube('caliper', (r * .36, .0, r * .22), (.075, .075, .16), 'caliper', .012)
def shot(name, objs, S, whl):
    sc = bpy.context.scene; extra = []
    for x in (S['xf'], S['xr']):
        for s in (1, -1):
            o = whl.copy(); bpy.context.collection.objects.link(o); o.location = (x, s * S['ty'], S['r']); o.rotation_euler = (0, 0, 0 if s > 0 else math.pi); extra.append(o)
    whl.hide_render = True; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']
    sky = w.node_tree.nodes.new('ShaderNodeTexSky'); w.node_tree.links.new(sky.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = .25
    try: sky.sun_elevation = math.radians(35); sky.sun_rotation = math.radians(60)
    except Exception: pass
    fl = obj('fl', [(-20, -20, 0), (20, -20, 0), (20, 20, 0), (-20, 20, 0)], [(0, 1, 2, 3)], ['seam'], smooth=0)
    sc.render.engine = 'BLENDER_EEVEE' if 'BLENDER_EEVEE' in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items] else 'BLENDER_EEVEE_NEXT'
    sc.render.resolution_x, sc.render.resolution_y = 900, 520; sc.view_settings.view_transform = 'AgX'
    try: sc.eevee.taa_render_samples = 16
    except Exception: pass
    cd = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', cd); bpy.context.collection.objects.link(cam); sc.camera = cam; cd.lens = 55
    for i, p in enumerate(((6.2, 4.4, 1.9), (-6.4, 4.2, 2.2), (0, 8.4, 1.1), (8, .01, 1.2))):
        cam.location = p; cam.rotation_euler = (Vector((0, 0, .62)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = os.path.join(prev, f'{name}_{i}.png'); bpy.ops.render.render(write_still=True)
    [bpy.data.objects.remove(o) for o in extra + [fl, cam]]; whl.hide_render = False
def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
which = (sys.argv[-1] if sys.argv[-1] in ('sport', 'low', 'far') else 'all'); os.makedirs(prev, exist_ok=True)
if which in ('all', 'sport'):
    b = build(SPORT, 2, True); w = wheel(SPORT['r'], SPORT['rw']); c = caliper(SPORT['r'], .25); export([b, w, c], 'car.glb'); c.hide_render = True; shot('sport', [b], SPORT, w); clear()
if which in ('all', 'low'):
    for S, n in ((SEDAN, 'sedan'), (SUV, 'suv')):
        b = build(S, 1, False, True); w = wheel(S['r'], S['rw'], low=True); 
        for x in (S['xf'], S['xr']):
            for s in (1, -1): o = w.copy(); o.data = w.data.copy(); bpy.context.collection.objects.link(o); o.location = (x, s * S['ty'], S['r']); o.rotation_euler = (0, 0, 0 if s > 0 else math.pi)
        ws = [o for o in bpy.data.objects if o.name.startswith('wheel') and o is not w]; act(ws[0]); [o.select_set(True) for o in ws]; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); b = join([b] + ws, 'body'); export([b], f'{n}_low.glb'); w.location = (0, 0, -50); shot(n, [b], dict(S), w); clear()

def far(S, name, suv):
    B = lower(S, 0); C = cabin(S, 0); [sm(o, 50) for o in (B, C)]; sk = Skin([B, C]); P = [B, C]
    for s in (1, -1):
        for x in (S['xf'], S['xr']): P += [cyl('t', S['r'], .22, (x, s * (S['ty'] + .035), S['r']), 'tire', 12), cyl('rm', S['r'] * .64, .02, (x, s * (S['ty'] + .15), S['r']), 'rim', 10)]
    y0, y1, z0, z1, q0, q1 = (.46, .84, .61, .70, .78, .87) if not suv else (.52, .88, .77, .90, .78, 1.02)
    for g in (lambda p: p, mir): P += [patch(sk, 'front', g([(y0, z0), (y1, z1), (y1, z1 + .035), (y0, z0 + .06)]), 'lampf', .012, 9), patch(sk, 'rear', g([(.55, q0), (.82, q0), (.82, q1), (.55, q1)]), 'lampr', .012, 9)]
    P.append(patch(sk, 'front', [(-.42, .44 if not suv else .66), (.42, .44 if not suv else .66), (.42, .58 if not suv else .88), (-.42, .58 if not suv else .88)], 'black', .012, 9)); export([join(P, 'body')], name)
if which in ('all', 'far'): far(SEDAN, 'sedan_far.glb', False); clear(); far(SUV, 'suv_far.glb', True); clear()
