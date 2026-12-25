"""Turns the saved OpenStreetMap extract of Olaya into level data for the game.

Run:  uv run --offline --with shapely --with numpy --with pillow python tools/build_map.py
In :  data/osm_raw.json   (api.openstreetmap.org, bbox 46.6640,24.7030,46.6860,24.7200, 2026-12-24, ODbL)
Out:  data/level.json, data/surface.png (0 road, 128 raised, 255 soft), data/ground_ao.png, data/minimap.png
Units are metres: x = east, y = north, origin at LO, LA. In three.js: (x, height, -y).
Heights come from OSM where tagged; every other height is an ESTIMATE from building type and size.
"""
import json, math, random, zlib, collections
from shapely.geometry import LineString, Polygon, MultiPolygon, Point, box
from shapely.ops import unary_union, linemerge
from shapely.strtree import STRtree
from shapely import affinity
from PIL import Image, ImageDraw, ImageFilter

LO, LA = 46.6765, 24.7112
KX, KY = 111320 * math.cos(math.radians(LA)), 110800
SUN_AZ, SUN_EL = 237.0, 36.8                # Riyadh, mid October, about 14:30 (computed from latitude and hour angle)
PLAY = box(-470, -480, 330, 480)          # the car stays in here
SHOW = box(-640, -640, 480, 640)          # detailed ground
raw = json.load(open('data/osm_raw.json', encoding='utf-8'))['elements']
ND = {e['id']: ((e['lon'] - LO) * KX, (e['lat'] - LA) * KY) for e in raw if e['type'] == 'node'}
WAYS = {e['id']: e for e in raw if e['type'] == 'way'}
pts = lambda w: [ND[n] for n in w['nodes'] if n in ND]
rnd = lambda *k: random.Random(zlib.crc32(repr(k).encode()))
polys = lambda g: [] if g.is_empty else ([g] if g.geom_type == 'Polygon' else [p for p in getattr(g, 'geoms', []) if p.geom_type == 'Polygon'])
lines = lambda g: [] if g.is_empty else ([g] if g.geom_type == 'LineString' else [p for p in getattr(g, 'geoms', []) if p.geom_type == 'LineString'])
r2 = lambda v: round(v, 2)
ring = lambda c: [r2(v) for p in list(c.coords)[:-1] for v in p]
pj = lambda p: [ring(p.exterior)] + [ring(h) for h in p.interiors]

# ---------- roads
roads = []
for w in WAYS.values():
    t = w.get('tags', {}); h = t.get('highway')
    if not h or h in ('footway', 'steps', 'path', 'cycleway', 'pedestrian', 'construction') or t.get('tunnel') or t.get('area') == 'yes': continue
    p = pts(w)
    if len(p) < 2: continue
    k = h.replace('_link', ''); link = h.endswith('_link'); nm = t.get('name:en') or t.get('name') or ''
    n = int(t['lanes']) if t.get('lanes', '').isdigit() else None
    if t.get('bridge') and 'Uaroba' not in nm and 'Orouba' not in nm: continue
    if k == 'motorway': n = n or 3; wd = n * 3.7 + (1.0 if link else 2.4)
    elif k in ('primary', 'secondary', 'tertiary') and not link: n = n or 2; wd = n * 3.5 + 1.0
    elif link: n = n or 1; wd = n * 3.6 + 1.4
    elif k == 'service': wd = 6.2
    else: wd = 8.6
    roads.append(dict(id=w['id'], k=k, link=link, name=nm, n=n, w=wd, g=LineString(p), minor=k in ('service', 'residential', 'living_street', 'unclassified')))
near = [r for r in roads if r['g'].intersects(SHOW)]
moto = unary_union([r['g'].buffer(r['w'] / 2, cap_style='flat', join_style='round') for r in near if r['k'] == 'motorway']).buffer(4).buffer(-4)
buf = {r['id']: r['g'].buffer(r['w'] / 2, cap_style='round' if r['minor'] else 'flat', join_style='round') for r in near}
street = unary_union([buf[r['id']] for r in near if r['k'] != 'motorway'])
def corner(g, r): return g.buffer(r, quad_segs=6).buffer(-r, quad_segs=6)
street = corner(street, 1.4)                                    # heal slivers, small curb returns
major = corner(unary_union([buf[r['id']] for r in near if r['k'] != 'motorway']), 7)   # bigger curb returns at crossings...
gap = [p for p in polys(major.difference(street)) if p.area < 60]                      # ...but never fill a median
street = unary_union([street] + [g.buffer(.02) for g in gap]).buffer(0)
bld_raw = []
parts_k = {264745922, 264745924, 264745925, 984443070}
for e in raw:
    t = e.get('tags', {})
    if e['type'] == 'way' and t.get('building') and e['id'] not in parts_k:
        p = pts(e)
        if len(p) > 3:
            g = Polygon(p).buffer(0)
            if g.area > 12: bld_raw.append((e['id'], t, max(polys(g), key=lambda q: q.area)))
    elif e['type'] == 'relation' and t.get('building'):
        for m in e['members']:
            if m['type'] == 'way' and m['role'] == 'outer' and m['ref'] in WAYS:
                p = pts(WAYS[m['ref']])
                if len(p) > 3: bld_raw.append((m['ref'], t, max(polys(Polygon(p).buffer(0)), key=lambda q: q.area)))
blds_all = unary_union([b[2] for b in bld_raw if b[2].intersects(SHOW)])
road_all = unary_union([street, moto]).intersection(SHOW).simplify(.06)
clear = road_all.buffer(0)
# ---------- blocks: raised sidewalk ring, paved or sandy inside, planted medians
blocks = [p for p in polys(SHOW.difference(clear)) if p.area > 6]
tower_c = Polygon(pts(WAYS[264745922])).centroid
walk, pave, soil, sand = [], [], [], []
for b in blocks:
    inner = b.buffer(-3.2)
    thin = inner.is_empty or inner.area < .22 * b.area
    if thin:
        core = b.buffer(-.55); walk.append(b.difference(core)); soil.append(core); continue
    walk.append(b.difference(inner))
    built = blds_all.intersection(inner).area / inner.area
    if b.distance(tower_c) < 1: 
        lawn = inner.buffer(-9).difference(blds_all.buffer(7)).buffer(-3).buffer(3)
        lawn = MultiPolygon([p for p in polys(lawn) if p.area > 250]); soil.append(lawn); pave.append(inner.difference(lawn))
    elif built < .12 and inner.area > 1500: sand.append(inner)
    else: pave.append(inner)
G = {k: unary_union([g for g in v if not g.is_empty]).simplify(.04) for k, v in dict(walk=walk, pave=pave, soil=soil, sand=sand).items()}
raised = unary_union(blocks)
curbs = [ring(r) for b in blocks for r in [b.exterior] + list(b.interiors) if not b.is_empty]

# ---------- markings
dash, solid, zebra, stops, wear = [], [], [], [], []
bigs = [r for r in near if not r['minor']]
for r in bigs:
    oth = unary_union([buf[o['id']] for o in bigs if o is not r and o['g'].distance(r['g']) < 25 and o['name'] != r['name'] and o['k'] != 'motorway' and not (o['link'] and r['link'])] or [Point(1e6, 1e6)])
    if r['k'] == 'motorway': oth = Point(1e6, 1e6).buffer(1)
    cross = unary_union([buf[o['id']] for o in bigs if not o['link'] and o['k'] != 'motorway' and 'Branch' not in o['name'] and o['name'] != r['name'] and o['g'].distance(r['g']) < 25] or [Point(1e6, 1e6)])
    g = r['g'].intersection(SHOW)
    for L in lines(linemerge(g) if g.geom_type == 'MultiLineString' else g):
        lw = 3.7 if r['k'] == 'motorway' else 3.5
        for i in range(1, r['n']):
            o = L.offset_curve((i - r['n'] / 2) * lw)
            for q in lines(o.difference(oth.buffer(2.5))):
                s = 2.0
                while s + 3 < q.length:
                    a, b = q.interpolate(s), q.interpolate(s + 3); dash.append([r2(a.x), r2(a.y), r2(b.x), r2(b.y)]); s += 9
        for sgn in (-1, 1):
            for q in lines(L.offset_curve(sgn * (r['w'] / 2 - .42)).difference(unary_union([oth, *[buf[o['id']] for o in near if o['minor'] and o['k'] != 'service' and o['g'].distance(r['g']) < 25]]).buffer(1.2))):
                if q.length > 4: solid.append([r2(v) for p in q.simplify(.05).coords for v in p])
        for i in range(r['n']):
            for q in lines(L.offset_curve((i + .5 - r['n'] / 2) * lw)):
                if q.length > 8: wear.append([r2(v) for p in q.simplify(.08).coords for v in p])
        if r['k'] != 'motorway' and not r['link'] and r['n'] >= 3:
            for q in lines(L.difference(cross.buffer(4))):
                for a, b in ((q.coords[0], q.coords[1]), (q.coords[-1], q.coords[-2])):
                    if Point(a).distance(cross) < 4.6 and q.length > 25 and PLAY.contains(Point(a)):
                        zebra.append([r2(a[0]), r2(a[1]), round(math.atan2(b[1] - a[1], b[0] - a[0]), 4), r2(r['w'])])

# ---------- play limits: motorway edge, road ends, fences
walls, jersey, fence = [], [], []
def run(line, step, out):
    n = max(1, round(line.length / step)); 
    for i in range(n):
        a, b = line.interpolate(i / n, normalized=True), line.interpolate((i + 1) / n, normalized=True)
        out.append([r2((a.x + b.x) / 2), r2((a.y + b.y) / 2), round(math.atan2(b.y - a.y, b.x - a.x), 4), r2(a.distance(b))])
free = PLAY.difference(moto.buffer(.4))
east = max(polys(free), key=lambda p: p.intersection(box(-300, -480, 330, 480)).area)
# west of the motorway stays scenery; the Orouba bridge over it is closed
edge = east.exterior
for L in lines(edge.difference(blds_all.buffer(.3))):
    on_road = L.intersection(road_all.buffer(-.2)); off = L.difference(road_all.buffer(-.2))
    for q in lines(on_road): run(q, 3.0, jersey)
    for q in lines(off):
        if q.length > .5: run(q, 4.0, jersey if q.distance(moto) < 1.2 else fence)
walls = [ring(edge)]

# ---------- buildings
KNOWN = {53152585: ('pink', 16), 53156607: ('pink', 12), 264745917: ('podium', 16)}
def road_near(p, names, d): return any(r['g'].distance(p) < d for r in bigs if any(n in r['name'] for n in names))
bl = []
for i, t, p in bld_raw:
    p = p.simplify(.12); R = rnd(i); a = p.area; b = t['building']; tagged = None
    try: tagged = float(str(t.get('height', '')).split()[0])
    except Exception: pass
    if tagged is None and t.get('building:levels', '').replace('.', '').isdigit(): tagged = float(t['building:levels']) * 3.6
    show = p.intersects(SHOW); c = p.representative_point()
    main = show and road_near(p, ['Olaya', 'Uaroba', 'King Fah', 'Orouba', 'العليا'], 30)
    if i in KNOWN: st, h = KNOWN[i]
    elif b == 'mosque': st, h = 'stone', 9
    elif main and a > 160: st = R.choice(['stone', 'panel', 'glass', 'sandy', 'dark', 'stone', 'panel']); h = R.choice([14, 18, 21, 25, 29, 36, 44] if a > 420 else [11, 14, 18, 21])
    elif b in ('commercial', 'apartments', 'hospital') or a > 900: st = R.choice(['stone', 'sandy', 'panel']); h = R.choice([11, 14, 14, 18, 21])
    elif b == 'residential': st = R.choice(['sandy', 'villa', 'stone']); h = R.choice([10.5, 13.5, 14])
    else: st = 'villa'; h = R.choice([7.5, 8.2, 9, 10.5])
    if tagged:
        h = tagged
        if h > 60: st = 'glass'
        elif i not in KNOWN and h >= 30: st = 'panel'
        elif i not in KNOWN and h == 20: st = 'stone'
    shop = bool(main and st not in ('podium',) and h >= 10)
    bl.append(dict(p=pj(p), h=r2(h), s=st, shop=int(shop), t=int(tagged is not None), n=int(show), v=R.randrange(1000)))

# ---------- props
trees, palms, lamps, cars, poles = [], [], [], [], []
bt = STRtree([b[2] for b in bld_raw]); bg = [b[2] for b in bld_raw]
def ok(p, clr): 
    q = Point(p); return PLAY.buffer(120).contains(q) and all(bg[j].distance(q) > clr for j in bt.query(q.buffer(clr)))
def along(L, step, start=0):
    s = start
    while s < L.length:
        a = L.interpolate(s); b = L.interpolate(min(s + .5, L.length)); 
        if a.distance(b) > .01: yield a, math.atan2(b.y - a.y, b.x - a.x), s
        s += step
minorbuf = unary_union([buf[r['id']] for r in near if r['minor']] or [Point(1e6, 0)])
def fam(name): return [r for r in bigs if name in r['name'] and not r['link'] and 'Branch' not in r['name']]
used = []
def free_of(p, d, bag): return all((p.x - q[0]) ** 2 + (p.y - q[1]) ** 2 > d * d for q in bag)
raisedin = raised.buffer(-.5)
for name, kind in (('Olaya', 'ficus'), ('Uaroba', 'palm')):
    fr = fam(name)
    for r in fr:
        for a, ang, s in along(r['g'], 8.0, 4):
            if not SHOW.contains(a): continue
            other = [(o['g'].distance(a), o) for o in fr if o is not r]
            cand = [(d, o) for d, o in other if 9 < d < 34]
            if cand:                                           # median between the two directions
                d, o = min(cand, key=lambda q: q[0]); q = o['g'].interpolate(o['g'].project(a)); m = Point((a.x + q.x) / 2, (a.y + q.y) / 2)
                if raisedin.contains(m) and free_of(m, 7.2, used):
                    used.append((m.x, m.y)); n = len(used)
                    if n % 4 == 0: lamps.append([r2(m.x), r2(m.y), round(ang, 3), 2])
                    elif kind == 'palm': palms.append([r2(m.x), r2(m.y)])
                    else: trees.append([r2(m.x), r2(m.y)])
            for sg in (-1, 1):                                  # sidewalk side
                o = r['w'] / 2 + 1.5; m = Point(a.x - math.sin(ang) * o * sg, a.y + math.cos(ang) * o * sg)
                if raisedin.contains(m) and free_of(m, 9.5, used) and ok((m.x, m.y), 2.6) and minorbuf.distance(m) > 2.5:
                    used.append((m.x, m.y)); (palms if (kind == 'palm' and len(used) % 3) else trees).append([r2(m.x), r2(m.y)])
for r in [r for r in bigs if 'Branch' in r['name']]:
    for a, ang, s in along(r['g'], 11, 5):
        for sg in (-1, 1):
            o = r['w'] / 2 + 1.7; m = Point(a.x - math.sin(ang) * o * sg, a.y + math.cos(ang) * o * sg)
            if SHOW.contains(m) and raisedin.contains(m) and free_of(m, 9, used) and ok((m.x, m.y), 2.6) and minorbuf.distance(m) > 2.5:
                used.append((m.x, m.y)); (lamps.append([r2(m.x), r2(m.y), round(ang + (math.pi if sg > 0 else 0), 3), 1]) if len(used) % 4 == 0 else palms.append([r2(m.x), r2(m.y)]))
for r in [r for r in near if r['k'] == 'residential']:
    R = rnd('cars', r['id']); jb = unary_union([buf[o['id']] for o in near if o is not r and o['g'].distance(r['g']) < 25] or [Point(1e6, 0)])
    for a, ang, s in along(r['g'], 6.6, 7):
        for sg in (-1, 1):
            o = r['w'] / 2 - 1.15; m = Point(a.x - math.sin(ang) * o * sg, a.y + math.cos(ang) * o * sg)
            if PLAY.contains(m) and R.random() < .42 and jb.distance(m) > 6 and free_of(m, 5.6, cars):
                cars.append([r2(m.x), r2(m.y), round(ang + (0 if sg < 0 else math.pi) + R.uniform(-.03, .03), 3), R.randrange(7)])
            o = r['w'] / 2 + .9; q = Point(a.x - math.sin(ang) * o * sg, a.y + math.cos(ang) * o * sg)
            if sg > 0 and int(s / 6.6) % 5 == 2 and PLAY.contains(q) and raised.contains(q) and jb.distance(q) > 2: lamps.append([r2(q.x), r2(q.y), round(ang + math.pi, 3), 0])
# cars parked nose-in on the forecourts of the shops, a second row where the forecourt is deep
deep = raised.buffer(-3.2); R = rnd('front'); front = []
for b in bl:
    if not b['shop']: continue
    g = Polygon(list(zip(b['p'][0][::2], b['p'][0][1::2]))); g = g if g.exterior.is_ccw else Polygon(list(g.exterior.coords)[::-1]); c = list(g.exterior.coords)
    for (ax, ay), (bx, by) in zip(c, c[1:]):
        l = math.hypot(bx - ax, by - ay)
        if l < 9: continue
        ux, uy = (bx - ax) / l, (by - ay) / l; nx, ny = uy, -ux; gap = R.uniform(0, 3)
        for o in (7.4, 19.5):
            s = 3 + gap
            while s < l - 3:
                m = Point(ax + ux * s + nx * o, ay + uy * s + ny * o); s += 2.85
                if len(front) > 1000 or R.random() > (.6 if o < 10 else .36) or not (PLAY.contains(m) and deep.contains(m)) or not ok((m.x, m.y), 4.2) or not free_of(m, 3.4, used) or not free_of(m, 2.75, front) or not free_of(m, 5.6, cars): continue
                front.append([r2(m.x), r2(m.y), round(math.atan2(-ny, -nx) + (math.pi if R.random() < .25 else 0) + R.uniform(-.04, .04), 3), R.randrange(7)])
cars += front; print('forecourt cars', len(front))
# lawn trees around the tower
L0 = unary_union([s for s in soil if s.area > 400 and s.distance(tower_c) < 260]); R = rnd('lawn'); x0, y0, x1, y1 = L0.bounds
for _ in range(900):
    q = Point(R.uniform(x0, x1), R.uniform(y0, y1))
    if len(palms) > 330: break
    if L0.buffer(-2).contains(q) and free_of(q, 11, used): used.append((q.x, q.y)); palms.append([r2(q.x), r2(q.y)])

signs = []
for nm, other, dist in (('Olaya', 'Uaroba', 95), ('Uaroba', 'Olaya', 95)):
    x = unary_union([buf[r['id']] for r in fam(other)])
    for L in lines(linemerge([r['g'] for r in fam(nm) if r['g'].intersects(SHOW)])):
        hit = L.intersection(x)
        if hit.is_empty: continue
        s = min(L.project(Point(c)) for q in (lines(hit) or []) for c in q.coords) - dist
        if s > 20:
            a, b = L.interpolate(s), L.interpolate(s + 1); ang = math.atan2(b.y - a.y, b.x - a.x); signs.append([r2(a.x), r2(a.y), round(ang, 4), 11.5, nm])
hedge = [q.buffer(-.45).simplify(.1) for g in soil for q in polys(g) if q.area < 3000 and q.distance(tower_c) > 60]
hedge = [q for g in hedge for q in polys(g) if q.area > 6]
kc = {str(k): pj(Polygon(pts(WAYS[k]))) [0] for k in (264745922, 264745924, 264745925, 984443070)}
f_lon, f_lat = 46.68494328571428, 24.690169599999997; k_lon, k_lat = 46.64149096, 24.76368186
far = dict(faisaliah=[r2((f_lon - LO) * KX), r2((f_lat - LA) * KY)], kafd=[r2((k_lon - LO) * KX), r2((k_lat - LA) * KY)])
names = [[r2(c.x), r2(c.y), round(a, 3), n] for n, c, a in []]
out = dict(meta=dict(source='OpenStreetMap contributors, ODbL 1.0', date='2026-12-24', origin=[LO, LA], play=list(PLAY.bounds), show=list(SHOW.bounds)),
    road=[pj(p) for p in polys(road_all)], **{k: [pj(p) for p in polys(v) if p.area > .5] for k, v in G.items()}, curbs=curbs, dash=dash, solid=solid, zebra=zebra, wear=wear,
    walls=walls, jersey=jersey, fence=fence, buildings=bl, trees=trees, palms=palms, lamps=lamps, cars=cars, signs=signs, hedge=[pj(q) for q in hedge], sun=[SUN_AZ, SUN_EL], tower=kc, far=far)
json.dump(out, open('data/level.json', 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)

# ---------- rasters
def raster(res, layers, bg=0, mode='L'):
    x0, y0, x1, y1 = SHOW.bounds; im = Image.new(mode, (round((x1 - x0) / res), round((y1 - y0) / res)), bg); d = ImageDraw.Draw(im); f = lambda c: [((x - x0) / res, (y1 - y) / res) for x, y in c.coords]
    for g, col in layers:
        for p in polys(g):
            m = Image.new('1', im.size) if p.interiors else None
            if m is None: d.polygon(f(p.exterior), fill=col); continue
            q = ImageDraw.Draw(m); q.polygon(f(p.exterior), fill=1); [q.polygon(f(h), fill=0) for h in p.interiors]; im.paste(col, (0, 0), m)
    return im
raster(.4, [(raised, 128), (unary_union([G['soil'], G['sand']]), 255)]).save('data/surface.png', optimize=True)
B = raster(.625, [(blds_all, 255)]); ao = Image.blend(B.filter(ImageFilter.GaussianBlur(4)), B.filter(ImageFilter.GaussianBlur(11)), .5); Image.eval(ao, lambda v: 255 - int(v * .72)).save('data/ground_ao.png', optimize=True)
# where buildings shade the ground (sun fixed), used to fade the car's own shadow
def shade():
    res = .5; x0, y0, x1, y1 = SHOW.bounds; im = Image.new('L', (round((x1 - x0) / res), round((y1 - y0) / res)), 255); d = ImageDraw.Draw(im); k = 1 / math.tan(math.radians(SUN_EL)); a = math.radians(SUN_AZ + 180); ux, uy = math.sin(a) * k, math.cos(a) * k
    P = lambda x, y: ((x - x0) / res, (y1 - y) / res)
    def prism(c, h):
        q = [(x + ux * h, y + uy * h) for x, y in c]; d.polygon([P(*p) for p in q], fill=0)
        for i in range(len(c) - 1): d.polygon([P(*c[i]), P(*c[i + 1]), P(*q[i + 1]), P(*q[i])], fill=0)
    for b in bl:
        if b['n']: f = b['p'][0]; c = [(f[i], f[i + 1]) for i in range(0, len(f), 2)]; prism(c + c[:1], b['h'])
    prism(list(Polygon(pts(WAYS[264745922])).exterior.coords), 195)
    for k2 in (264745924, 264745925): prism(list(Polygon(pts(WAYS[k2])).exterior.coords), 300)
    return im.filter(ImageFilter.GaussianBlur(1.2))
shade().save('data/shade.png', optimize=True)
mm = raster(1.0, [(SHOW, (214, 194, 160)), (raised, (226, 211, 182)), (G['soil'], (176, 184, 138)), (blds_all, (188, 166, 128)), (road_all, (250, 246, 238)), (moto, (120, 124, 130)), (Polygon(pts(WAYS[264745917])), (140, 160, 184)), (Polygon(pts(WAYS[264745922])), (10, 77, 163))], (214, 194, 160), 'RGB'); mm.save('data/minimap.png', optimize=True)
import os
print({k: len(v) for k, v in out.items() if isinstance(v, list)}, 'json KB', os.path.getsize('data/level.json') // 1024)
print('styles', collections.Counter(b['s'] for b in bl if b['n']), 'known heights in view', sum(b['t'] for b in bl if b['n']), 'of', sum(b['n'] for b in bl))
def gap_of(n):
    f = fam(n); d = [min((o['g'].distance(a) for o in f if o is not r), default=99) for r in f for a, _, _ in along(r['g'], 40, 20)]; return sorted(round(x, 1) for x in d if 3 < x < 40)[::6]
print('gaps Olaya', gap_of('Olaya'), 'Orouba', gap_of('Uaroba')); print('tower', kc['264745922'][:8], tower_c)
