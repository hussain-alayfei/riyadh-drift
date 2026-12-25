"""Turns OpenStreetMap data into a level that the game streams in 400 m cells. The contract is in SPEC.md ("Level data").
uv run --offline --with shapely --with numpy --with pillow python -X utf8 tools/map/build.py king_fahd [--to other_levels_folder] [--first: only the slow first stage]
fetch.py loads the map once; net.py = roads and heights, world.py = surfaces, walls and limits, paint.py = markings, lanes, signs, props.py = the rest."""
import glob, hashlib, json, pickle, tempfile, math, os, sys, time, collections, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, shapely
from PIL import Image, ImageDraw, ImageFilter
from shapely.geometry import LineString, Polygon, Point, box
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from shapely.strtree import STRtree
import config, fetch, world, paint, clear, props, landmarks
from geo import *
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); CELL = 400; SUN = (237.0, 36.8)

class Index:
    """finds the things of one cell; big polygons are cut into columns first, which makes the cutting fast"""
    def __init__(s, g): s.g = [p for q in g for p in polys(q)]; s.t = STRtree(s.g)
    def cut(s, b, least=.05):
        out = []
        for j in s.t.query(b):
            g = s.g[j]; q = g if b.contains(g) else g.intersection(b); out += [p for p in polys(q) if p.area > least]
        return out
def split(g):
    out = []
    for p in (q for v in (g if isinstance(g, list) else [g]) for q in polys(v)):
        x0, y0, x1, y1 = p.bounds
        if (x1 - x0) * (y1 - y0) < 9e5: out.append(p); continue
        for i in range(math.floor(x0 / CELL), math.floor(x1 / CELL) + 1): out += polys(p.intersection(box(i * CELL, y0 - 1, (i + 1) * CELL, y1 + 1)))
    return out

def bounds(i, j): return i * CELL, j * CELL, (i + 1) * CELL, (j + 1) * CELL

flat3 = lambda q: [v for p in q for v in (r2(p[0]), r2(p[1]), r3(p[2]))]
def strips(W):
    """road surface of the decks: quads between two cross sections; a quad belongs to the cell of its centre"""
    out = collections.defaultdict(list); N = W.net; order = lambda d: (N.C[d['c']]['rank'], -d['w'].max(), d['c'])
    for d in W.D:
        # where a ramp already lies on the main road it sinks by 15 mm, so that the two surfaces do not flicker
        up = paint.join([e['poly'].buffer(-.12) for e in W.D if e is not d and e['lay'] == d['lay'] and order(e) < order(d) and e['poly'].intersects(d['poly'])]); zl, zr = d['z'] - .015 * paint.inside(up, d['L']), d['z'] - .015 * paint.inside(up, d['R'])
        cur = None; last = None
        for k in range(len(d['S']) - 1):
            m = (d['L'][k] + d['R'][k] + d['L'][k + 1] + d['R'][k + 1]) / 4; key = (int(m[0] // CELL), int(m[1] // CELL))
            if key != last: cur = dict(layer=d['lay'], l=flat3([[*d['L'][k], zl[k]]]), r=flat3([[*d['R'][k], zr[k]]])); out[key].append(cur); last = key
            cur['l'] += flat3([[*d['L'][k + 1], zl[k + 1]]]); cur['r'] += flat3([[*d['R'][k + 1], zr[k + 1]]])
    return out

def draw(im, g, col, P):
    d = ImageDraw.Draw(im)
    for p in polys(g):
        if not p.interiors: d.polygon([P(q) for q in p.exterior.coords], fill=col); continue
        m = Image.new('1', im.size); q = ImageDraw.Draw(m); q.polygon([P(v) for v in p.exterior.coords], fill=1); [q.polygon([P(v) for v in h.coords], fill=0) for h in p.interiors]; im.paste(col, (0, 0), m)

class Ground:
    """darkening beside buildings, lamp light, sun and shade"""
    def __init__(s, W):
        k = 1 / math.tan(math.radians(SUN[1])); a = math.radians(SUN[0] + 180); s.u = (math.sin(a) * k, math.cos(a) * k); s.b = [(b['g'], b['h']) for b in W.bl]
        H = {k: v['h'] or 40 for k, v in W.marks.items()}; H.update(W.cfg.get('shade', {})); s.b += [(p, H.get(k, 40)) for k, v in W.lmpoly.items() for _, g in v for p in polys(g)]; s.t = STRtree([g for g, _ in s.b]); hull = [box(min(g.bounds[0], g.bounds[0] + s.u[0] * h), min(g.bounds[1], g.bounds[1] + s.u[1] * h), max(g.bounds[2], g.bounds[2] + s.u[0] * h), max(g.bounds[3], g.bounds[3] + s.u[1] * h)) for g, h in s.b]; s.s = STRtree(hull)
        s.lamps = collections.defaultdict(list)
        for q in (q for q in W.lamps if len(q) < 5): s.lamps[(int(q[0] // CELL), int(q[1] // CELL))].append(q)
    def render(s, i, j):
        x0, y0, x1, y1 = bounds(i, j); n = 512; r = CELL / n; m = 40; N = n + 2 * m; X0, Y1 = x0 - m * r, y1 + m * r; P = lambda p: ((p[0] - X0) / r, (Y1 - p[1]) / r); area = box(X0, y0 - m * r, x1 + m * r, Y1)
        B = Image.new('L', (N, N), 0)
        for k in s.t.query(area): draw(B, s.b[k][0], 255, P)
        ao = Image.blend(B.filter(ImageFilter.GaussianBlur(3.2)), B.filter(ImageFilter.GaussianBlur(8.8)), .5).point(lambda v: 255 - int(v * .72))
        S = Image.new('L', (N, N), 255); d = ImageDraw.Draw(S)
        for k in s.s.query(area):
            g, h = s.b[k]; c = list(g.exterior.coords); q = [(x + s.u[0] * h, y + s.u[1] * h) for x, y in c]; d.polygon([P(v) for v in q], fill=0)
            for a in range(len(c) - 1): d.polygon([P(c[a]), P(c[a + 1]), P(q[a + 1]), P(q[a])], fill=0)
        S = S.filter(ImageFilter.GaussianBlur(.8)); G = np.zeros((n, n), np.float32)
        for u in (-1, 0, 1):
            for v in (-1, 0, 1):
                for x, y, a, kind, *_ in s.lamps.get((i + u, j + v), ()):
                    R, f = ((18, .8) if kind == 0 else (27, 1.0)); ox = 0 if kind == 2 else 2.5; x -= math.sin(a) * ox; y += math.cos(a) * ox; cx, cy = (x - x0) / r, (y1 - y) / r; k = int(R / r) + 1; a0, a1, b0, b1 = max(0, int(cx) - k), min(n, int(cx) + k), max(0, int(cy) - k), min(n, int(cy) + k)
                    if a0 >= a1 or b0 >= b1: continue
                    yy, xx = np.mgrid[b0:b1, a0:a1]; q = ((xx + .5 - cx) ** 2 + (yy + .5 - cy) ** 2) * r * r / (R * R); G[b0:b1, a0:a1] += f * np.clip(1 - q, 0, 1) ** 2
        c = lambda im: im.crop((m, m, m + n, m + n)); return Image.merge('RGB', (c(ao), Image.fromarray((np.clip(G, 0, 1) * 255).astype(np.uint8)), c(S)))

def deckmap(W, i, j, lay):
    """heights in mm + 1 as two bytes, two metres beyond the road edge (none where the ramp is still low)"""
    b = box(*bounds(i, j)); ds = [d for d in W.D if d['lay'] == lay and d['poly'].buffer(2.2).intersects(b)]
    if not ds: return None
    x0, y0, x1, y1 = bounds(i, j); n = 500; r = CELL / n; H = np.zeros((n, n), np.int32); best = np.full((n, n), 1e9)
    for d in ds:
        own = np.full((n, n), 1e9); Z = np.zeros((n, n)); E = np.full((n, n), 1e9); last = len(d['S']) - 1
        for q0 in range(0, last, 8):
            q1 = min(last, q0 + 8); P = Path(d['P'].cut(d['S'][q0], d['S'][q1])); c = np.vstack([d['L'][q0:q1 + 1], d['R'][q0:q1 + 1]]); u0, v0 = c.min(0) - 3; u1, v1 = c.max(0) + 3
            a0, a1, b0, b1 = max(0, int((u0 - x0) / r)), min(n, int((u1 - x0) / r) + 2), max(0, int((y1 - v1) / r)), min(n, int((y1 - v0) / r) + 2)
            if a0 >= a1 or b0 >= b1: continue
            yy, xx = np.mgrid[b0:b1, a0:a1]; p = np.c_[(xx.ravel() + .5) * r + x0, y1 - (yy.ravel() + .5) * r]; s, o = P.proj(p); s = s + d['S'][q0]; side = np.where(o > 0, np.interp(s, d['S'], d['hl']), np.interp(s, d['S'], d['w']) / 2); e = (np.abs(o) - side).reshape(yy.shape); o = np.abs(o).reshape(yy.shape); g = np.s_[b0:b1, a0:a1]; z = np.interp(s, d['S'], d['z']).reshape(yy.shape)
            up = (o < own[g] - 1e-6) & (e <= np.where(np.abs(z) < .7, 0, 2.0));   # beside the low start of a ramp the street is the ground: nobody is lifted there
            own[g] = np.where(up, o, own[g]); Z[g] = np.where(up, z, Z[g]); E[g] = np.where(up, np.maximum(e, 0), E[g])
        up = (E < 9) & (E < best - 1e-6); H[up] = np.round(np.abs(Z[up]) * 1000).astype(int) + 1; best[up] = E[up]
    if not H.any(): return None
    sky = Image.new('L', (n, n), 255)
    if lay < 0:
        P = lambda p: ((p[0] - x0) / r, (y1 - p[1]) / r)
        for g in W.covers:
            if g.intersects(b): draw(sky, g, 0, P)
    return Image.merge('RGB', (Image.fromarray((H >> 8).astype(np.uint8)), Image.fromarray((H & 255).astype(np.uint8)), sky))

def cells(W, out):
    t0 = time.time(); os.makedirs(out, exist_ok=True); I = {k: Index(split(v)) for k, v in dict(road=W.road, walk=W.walk, pave=W.pave, soil=W.soil, sand=W.sand, hedge=W.hedge).items()}; raised = Index(split(W.raised)); st = strips(W); gr = Ground(W); L = collections.defaultdict(lambda: collections.defaultdict(list)); at = lambda x, y: (math.floor(x / CELL), math.floor(y / CELL))
    def cutline(name, v, w, conv, least=.3):
        for p in v:
            p = np.asarray(p, float); (x0, y0), (x1, y1) = p[:, :2].min(0), p[:, :2].max(0)
            for i in range(math.floor(x0 / CELL), math.floor(x1 / CELL) + 1):
                for j in range(math.floor(y0 / CELL), math.floor(y1 / CELL) + 1):
                    for q in clip_line(p, *bounds(i, j)):
                        if sum(math.dist(a[:2], b[:2]) for a, b in zip(q, q[1:])) > least: L[(i, j)][name].append(conv(q))
    un = lambda f, k: np.asarray(f, float).reshape(-1, k); fl = lambda q: [r2(v) for p in q for v in p]
    cutline('curbs', [c.coords for c in W.curbs], 2, fl); cutline('solid', [un(f, 2) for f in W.solid], 2, fl); cutline('wear', [un(f, 2) for f in W.wear], 2, fl); cutline('walls', [l.coords for l in W.walls], 2, fl); cutline('walks', W.walks, 2, fl, 14)
    for k in ('dash3', 'solid3', 'wear3'): cutline(k, [un(f, 3) for f in getattr(W, k)], 3, fl)
    for lay, kind, p in W.dw: cutline('deckwalls', [p], 4, lambda q: dict(layer=lay, kind=kind, p=fl(q)), .02) if kind != 'pier' else L[at(*p[0][:2])]['deckwalls'].append(dict(layer=lay, kind=kind, p=fl(p)))
    for f in W.dash: L[at((f[0] + f[2]) / 2, (f[1] + f[3]) / 2)]['dash'].append(f)
    for k in ('zebra', 'trees', 'palms', 'lamps', 'cars', 'signs'):
        for f in getattr(W, k): L[at(f[0], f[1])][k].append(f)
    for k, v in (('jersey', W.jersey + W.median), ('fence', W.fence)):
        for x, y, a, l in v: L[at(x, y)][k].append([r2(x), r2(y), round(a, 4), r2(l)])
    for b in W.bl:
        k = at(b['c'].x, b['c'].y); b['k'] = len(L[k]['buildings']); e = dict(p=pj(b['g']), h=r2(b['h']), s=b['s'], shop=b['shop'], t=b['t'], n=b['n'], v=b['v']); b['cell'] = k; L[k]['buildings'].append(e)
        if b['h'] > 60: e['osm'] = b['i']
        if b['i'] < 0: e['e'] = 1                                  # not on the map at all: a house that fills the view
    for s in W.shops: L[s['B']['cell']]['shops'].append(dict(x=r2(s['x']), y=r2(s['y']), a=round(s['a'], 4), w=r2(s['w']), kind=s['kind'], b=s['B']['k'], **(dict(e=1) if s['est'] else {})))
    x0, y0, x1, y1 = W.show.bounds; keys = {(i, j) for i in range(math.floor(x0 / CELL), math.floor(x1 / CELL) + 1) for j in range(math.floor(y0 / CELL), math.floor(y1 / CELL) + 1) if box(*bounds(i, j)).intersection(W.show).area > 1} | set(L) | set(st); size = {}
    for i, j in sorted(keys):
        b = box(*bounds(i, j)); C = L[(i, j)]; o = {}
        for k in ('road', 'walk', 'pave', 'soil', 'sand'): o[k] = [pj(p) for p in I[k].cut(b)]
        for k in ('curbs', 'dash', 'solid', 'zebra', 'wear', 'jersey', 'fence'): o[k] = C.get(k, [])
        o['hedge'] = [pj(p) for p in I['hedge'].cut(b, 1)]
        for k in ('buildings', 'trees', 'palms', 'lamps', 'cars', 'signs', 'walls', 'shops', 'walks', 'deckwalls', 'dash3', 'solid3', 'wear3'): o[k] = C.get(k, [])
        o['strips'] = st.get((i, j), []); o['covers'] = [dict(p=pj(p), z0=world.ROOF, z1=0) for g in W.covers if g.intersects(b) for p in polys(g.intersection(b)) if p.area > .05]
        f = os.path.join(out, f'{i}_{j}'); json.dump(o, open(f + '.json', 'w', encoding='utf-8'), separators=(',', ':')); size[(i, j)] = os.path.getsize(f + '.json')
        x0, y0, x1, y1 = bounds(i, j); P = lambda p: ((p[0] - x0) / .4, (y1 - p[1]) / .4); im = Image.new('L', (1000, 1000), 255 if W.cfg.get('outside', 'soft') == 'soft' else 128)
        draw(im, W.show.intersection(b), 0, P); [draw(im, p, 128, P) for p in raised.cut(b)]; [draw(im, p, 255, P) for k in ('soil', 'sand') for p in I[k].cut(b)]; im.save(f + '_surface.png', optimize=True); gr.render(i, j).save(f + '_ground.png', optimize=True)
        for lay, n in ((-1, 'under'), (1, 'over')):
            q = deckmap(W, i, j, lay)
            if q: q.save(f'{f}_{n}.png', optimize=True)
    return sorted(keys), size

def minimap(W, d):
    """2 m per pixel; a very long level gets bigger pixels, so that the picture stays near 26 million pixels (about 100 MB in the browser)"""
    x0, y0, x1, y1 = W.show.bounds; x0, y0, x1, y1 = math.floor(x0), math.floor(y0), math.ceil(x1), math.ceil(y1); r = max(2., math.sqrt((x1 - x0) * (y1 - y0) / 26e6)); im = Image.new('RGB', (int((x1 - x0) / r), int((y1 - y0) / r)), (214, 194, 160)); P = lambda p: ((p[0] - x0) / r, (y1 - p[1]) / r)
    for g, c in ((W.raised, (226, 211, 182)), (unary_union(W.soil), (176, 184, 138)), (unary_union([b['g'] for b in W.bl if b['n']]), (188, 166, 128)), (W.solidlm, (10, 77, 163)), (W.road, (250, 246, 238)), (W.under, (168, 172, 178)), (unary_union(W.covers), (250, 246, 238)), (W.overp, (255, 236, 190))): draw(im, g, c, P)
    im.save(os.path.join(d, 'minimap.png'), optimize=True); json.dump([x0, y0, x1, y1], open(os.path.join(d, 'minimap.json'), 'w'))

def look(W, cfg):
    """a start in a driving lane with the wished sight ahead, a little to the side and free of taller buildings in front of it"""
    k = cfg['look']; lo, hi = cfg.get('look_d', (180, 520)); m = W.marks.get(k) if isinstance(k, str) else None; tx, ty = (m['x'], m['y']) if m else W.net.m(*k); H = (m or {}).get('h') or 30; B = [b for b in W.bl if b['n'] or b['h'] > 25]; T = STRtree([b['g'] for b in B]); best = None
    for l in W.lanes:
        if l['layer']: continue
        g = LineString(l['q']); r = W.rid.get(l['c'], -1)
        if cfg.get('look_road') and (r < 0 or cfg['look_road'] not in W.roads[r]['en']): continue
        big = r >= 0 and W.roads[r]['k'] in ('motorway', 'trunk', 'primary', 'secondary', 'tertiary')
        for s in np.arange(15, g.length - 25, 12.):
            p, q, e = (shapely.get_coordinates(g.interpolate(v))[0] for v in (s, min(g.length, s + 20), min(g.length, s + 110))); d = math.dist(p, (tx, ty))
            if not lo < d < hi: continue
            h = math.atan2(q[1] - p[1], q[0] - p[0]); a = abs(angdiff(math.atan2(ty - p[1], tx - p[0]), h)); bend = abs(angdiff(math.atan2(e[1] - p[1], e[0] - p[0]), h))
            if a > .5: continue
            ray = LineString([p, (tx, ty)]); hide = sum(1 for j in T.query(ray, predicate='intersects') if B[j]['h'] / max(8, B[j]['g'].distance(Point(p))) > .45 * H / d); sc = hide * 1.2 + abs(a - .2) * 2.5 + bend * 2 + (0 if big else .6) + max(0, 110 - (g.length - s)) / 110 + abs(d - (lo + hi) / 2) / (hi - lo)
            if best is None or sc < best[0]: best = (sc, p[0], p[1], h, d, a, hide)
    if best: print(f'         start {best[1]:.0f},{best[2]:.0f}: sight at {best[4]:.0f} m, {math.degrees(best[5]):.0f} degrees beside, {best[6]} buildings in front'); return best[1], best[2], round(best[3], 3)

def swap(new, goal):
    """moves a finished level into its place: the cells folder by two renames, the single files one by one, level.json last. A file that the game's
    server is just reading blocks a rename on Windows for a moment, so every step is tried again"""
    def go(f, *a):
        for k in range(40):
            try: return f(*a)
            except PermissionError:
                if k == 39: raise
                time.sleep(.25)
    old = os.path.join(goal, 'cells_old'); shutil.rmtree(old, ignore_errors=True); c = os.path.join(goal, 'cells')
    if os.path.isdir(c): go(os.rename, c, old)
    go(os.rename, os.path.join(new, 'cells'), c)
    for f in sorted(os.listdir(new), key=lambda f: f == 'level.json'): go(os.replace, os.path.join(new, f), os.path.join(goal, f))
    shutil.rmtree(old, ignore_errors=True); shutil.rmtree(new, ignore_errors=True)

def first(lv, say=lambda *a: None):
    """the slow first stage (roads, surfaces, walls, limits, metro). It is kept in the temp folder as long as its code, its settings and the landmark files stay the same"""
    cfg = config.LEVELS[lv]; el = fetch.load(cfg['fetch']); f = os.path.join(fetch.CACHE, f'ends_{lv}.txt')                  # the turnarounds need the limits, the limits need the roads: found once, then kept
    if cfg.get('ends', True):
        if not os.path.exists(f) or '--ends' in sys.argv: json.dump(world.ends(world.build(el, dict(cfg))), open(f, 'w')); say('turnarounds found')
        E = json.load(open(f)); cfg['extra'] = cfg.get('extra', []) + [dict(e, p=[tuple(p) for p in e['p']]) for e in E if 'p' in e]; cfg['bulbs'] = [e for e in E if 'bulb' in e]
    key = hashlib.md5(repr((sorted((k, repr(v)) for k, v in cfg.items()), landmarks.mods(), config.LANDMARKS, [os.path.getmtime(m.__file__) for m in (world, fetch, sys.modules['net'], sys.modules['geo'], sys.modules['metro'])])).encode()).hexdigest()[:12]; keep = os.path.join(tempfile.gettempdir(), f'riyadh_{lv}_{key}.pkl')
    if os.path.exists(keep): W = pickle.load(open(keep, 'rb'))
    else:
        W = world.build(el, cfg); [os.remove(p) for p in glob.glob(os.path.join(tempfile.gettempdir(), f'riyadh_{lv}_*.pkl'))]
        try:
            with open(keep, 'wb') as o: pickle.dump(W, o)
        except Exception as e: print('note: not kept:', e); os.remove(keep)
    W.cfg = cfg; return W

def main(lv):
    global SUN; SUN = tuple(config.LEVELS[lv].get('sun', SUN))         # azimuth and height: every level has its own hour
    T = time.time(); say = lambda *a: print(f'{time.time() - T:6.1f} s', *a, flush=True); goal = os.path.join(sys.argv[sys.argv.index('--to') + 1] if '--to' in sys.argv else os.path.join(ROOT, 'levels'), lv); os.makedirs(goal, exist_ok=True); d = os.path.join(ROOT, 'tools', 'map', 'out', 'new_' + lv); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)      # everything is written here and moved at the very end
    W = first(lv, say); cfg = W.cfg
    say('surfaces, walls and limits; turnarounds', len(cfg.get('extra', [])), '+', len(cfg.get('bulbs', [])), 'patched holes', W.patched); [print('        ', q) for q in W.railnote]; N = W.net; json.dump(W.marks, open(os.path.join(d, 'landmarks.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    paint.markings(W); say('markings'); paint.traffic(W); paint.names(W); clear.run(W, say); paint.signs(W); say('lanes', len(W.lanes), 'dropped', W.pruned, 'too tight', W.tight, 'too far', W.far, 'lights', len(W.lights), 'signs', len(W.signs)); props.buildings(W); props.shops(W); say('buildings', len(W.bl), 'shops', len(W.shops), 'from the map', W.real); props.green(W); say('trees', len(W.trees), 'palms', len(W.palms), 'lamps', len(W.lamps), 'parked cars', len(W.cars))
    out = os.path.join(d, 'cells'); keys, size = cells(W, out); say('cells', len(keys), 'largest json KB', max(size.values()) // 1024); minimap(W, d)
    lanes = []
    for l in W.lanes: e = paint.pack(l); e['road'] = W.rid.get(l['c'], -1); lanes.append(e)
    see = look(W, cfg) if cfg.get('look') and not cfg.get('start') else None
    if cfg.get('start') or see: x, y, yaw = cfg.get('start') or see
    else: b = max(W.lanes, key=lambda l: LineString(l['q']).length); x, y = b['q'][len(b['q']) // 2]; yaw = 0
    pl = [dict(ar=m['ar'], en=m['en'], x=m['x'], y=m['y']) for m in W.marks.values()] + [dict(ar=a, en=e, x=r2(N.m(lon, lat)[0]), y=r2(N.m(lon, lat)[1])) for a, e, lon, lat in cfg.get('places', [])]
    lev = dict(id=lv, name_ar=cfg['ar'], name_en=cfg['en'], origin=list(cfg['origin']), kx=round(N.kx, 3), ky=N.ky, sun=list(SUN), cell=CELL, cells=[list(k) for k in keys], play=[ring(W.play.exterior), *[ring(h) for h in W.play.interiors]], start=dict(x=r2(x), y=r2(y), yaw=yaw), roads=W.roads, lanes=lanes, lights=W.lights, places=pl, landmarks=[dict(id=k, x=m['x'], y=m['y'], rot=m['rot']) for k, m in W.marks.items()] + cfg.get('stands', []), signTexts=W.signTexts, **(dict(rails=W.rails, stations=W.stations) if W.rails or W.stations else {}),
        sources=['Map data (c) OpenStreetMap contributors, ODbL 1.0, openstreetmap.org/copyright, 2026-12-24', 'Heights of cuts, bridges and most buildings are estimates'], **cfg.get('level', {}))
    json.dump(lev, open(os.path.join(d, 'level.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    tot = sum(os.path.getsize(os.path.join(p, f)) for p, _, fs in os.walk(d) for f in fs); say('level.json KB', os.path.getsize(os.path.join(d, 'level.json')) // 1024, 'whole level MB', round(tot / 1e6, 1), 'km2', round(W.play.area / 1e6, 2)); swap(d, goal); say('moved to', goal)
    for w in N.warn: print('note:', w)
if __name__ == '__main__': main(sys.argv[1]) if '--first' not in sys.argv else [print(q) for W in [first(sys.argv[1], print)] for q in [*W.railnote, *W.net.warn]]
