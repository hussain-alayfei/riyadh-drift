"""levels/<id>/landmarks.json: the real outline of every hand-made tower, in level metres, for the people who model them.
python -X utf8 tools/map/landmarks.py king_fahd
ring = outline from OpenStreetMap as [x, y, ...] (east, north, level origin); local = the same outline around (x, y) turned by -rot, so that its
long axis lies on local x; rot = long axis, radians counter-clockwise from east; size = [along, across] metres; h = metres or null."""
import json, math, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import config, fetch
import shapely
from shapely.geometry import LineString, Point, Polygon
from shapely.ops import polygonize, unary_union
from geo import *
ROOT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))

def made(k): return os.path.exists(os.path.join(ROOT, 'js', 'landmarks', k + '.js'))

_mods = None
def mods():
    """what every finished js/landmarks/<id>.js says about itself (tools/map/marks.mjs)"""
    global _mods
    if _mods is None:
        try: _mods = json.loads(subprocess.run(['node', os.path.join(ROOT, 'tools', 'map', 'marks.mjs')], capture_output=True, encoding='utf-8', timeout=90).stdout)
        except Exception as e: print('note: landmark files not read:', e); _mods = {}
    return _mods

def owners(cfg):
    """OSM building -> landmark that stands in its place. A tower without a finished model keeps its plain building, the game skips the missing file"""
    d = {i: k for k, v in config.LANDMARKS.items() if made(k) for i in v}; d.update({i: k for k, m in mods().items() for i in m['replaces']}); d.update({i: k for k, m in cfg.get('marks', {}).items() if made(k) for i in m.get('osm', [])}); return d

def heights():
    """OSM building -> known height of a tower that has no model yet"""
    R = json.load(open(os.path.join(ROOT, '..', 'research', 'king_fahd_road.json'), encoding='utf-8')); return {config.LANDMARKS[t['id']][0]: t['height_m'] for t in R['towers'] + R['kafd'] if config.LANDMARKS.get(t['id']) and not made(t['id']) and t.get('height_m')}

def metres(cfg):
    lo, la = cfg['origin']; kx = 111320 * math.cos(math.radians(la)); return lambda a, b: ((a - lo) * kx, (b - la) * 110800)

def feet(marks):
    """solid outline of every finished landmark in level metres. The models are made in the frame of `local` (landmarks.json): the place and turn
    of the outline count, not the lat, lon and rot written in the model's own file (tested: only so do they cover the real outline)"""
    out = {}
    for k, e in marks.items():
        v = mods().get(k)
        if not v: continue
        c, s = math.cos(e['rot']), math.sin(e['rot']); g = unary_union([shapely.make_valid(Polygon([(e['x'] + a * c - b * s, e['y'] + a * s + b * c) for a, b in q])) for q in v['feet'] if len(q) > 2] or [Polygon()]); g = unary_union(polys(g))
        if g.area > .5: out[k] = g
    return out

def posts(marks):
    """every wall, post and bench of the finished models: nothing of the map stands there"""
    out = []
    for k, e in marks.items():
        c, s = math.cos(e['rot']), math.sin(e['rot'])
        for q in (mods().get(k) or {}).get('walls', []): out.append(LineString([(e['x'] + a * c - b * s, e['y'] + a * s + b * c) for a, b in [*q, q[0]]])) if len(q) > 1 else None
    return out

def outlines(el, cfg):
    m = metres(cfg); inside = cfg.get('_in', lambda x, y: True)
    xy = {e['id']: m(e['lon'], e['lat']) for e in el if e['type'] == 'node'}; way = {e['id']: e for e in el if e['type'] == 'way'}; rel = {e['id']: e for e in el if e['type'] == 'relation'}
    def poly(i):
        if i in way: p = [xy[n] for n in way[i]['nodes'] if n in xy]; return Polygon(p) if len(p) > 3 else None
        if i in rel:
            seg = [[xy[n] for n in way[k['ref']]['nodes'] if n in xy] for k in rel[i]['members'] if k['type'] == 'way' and k['role'] in ('outer', '') and k['ref'] in way]
            g = list(polygonize([LineString(s) for s in seg if len(s) > 1])); return max(g, key=lambda p: p.area) if g else None
    out = {}
    def one(k, ar, en, h, ids, x, y, foot=None):
        ps = [(i, poly(i)) for i in ids]; miss = [i for i, p in ps if p is None]; ps = [(i, p.buffer(0)) for i, p in ps if p is not None]; e = dict(ar=ar, en=en, h=h, osm=list(ids)); est = False
        if miss: print(k, 'not in the fetched boxes:', miss)
        if foot: ps = [(0, Polygon([m(*q) for q in foot]).buffer(0))] + ps; est = 'outline drawn by hand'
        if ps:
            g = max(polys(ps[0][1]), key=lambda p: p.area); q = list(g.minimum_rotated_rectangle.exterior.coords); a = max(zip(q, q[1:]), key=lambda s: math.dist(*s)); rot = math.atan2(a[1][1] - a[0][1], a[1][0] - a[0][0])
            while rot <= -math.pi / 2 + 1e-6: rot += math.pi
            while rot > math.pi / 2 + 1e-6: rot -= math.pi
            c = g.centroid; d = sorted(math.dist(*s) for s in zip(q, q[1:])); loc = [((u - c.x) * math.cos(rot) + (v - c.y) * math.sin(rot), -(u - c.x) * math.sin(rot) + (v - c.y) * math.cos(rot)) for u, v in list(g.exterior.coords)[:-1]]
            e.update(x=r2(c.x), y=r2(c.y), rot=round(rot, 4), size=[r2(d[-1]), r2(d[0])], ring=ring(g.exterior), local=flatc(loc))
            more = [ring(p.exterior) for i, v in ps[1:] for p in polys(v)]
            if more: e['more'] = more
            if est: e['estimated'] = est
        else: e.update(x=r2(x), y=r2(y), rot=0, ring=[], estimated='no outline on the map')
        out[k] = e
    R = json.load(open(os.path.join(ROOT, '..', 'research', 'king_fahd_road.json'), encoding='utf-8'))
    for t in R['towers'] + R['kafd']:
        if t['id'] in config.LANDMARKS and inside(*m(t['lon'], t['lat'])): one(t['id'], t['name_ar'], t['name_en'], t.get('height_m'), config.LANDMARKS[t['id']], *m(t['lon'], t['lat']))
    for k, v in cfg.get('marks', {}).items(): one(k, v['ar'], v['en'], v.get('h'), v.get('osm', []), *(m(*v['at']) if 'at' in v else (0, 0)), v.get('foot'))
    for k, v in mods().items():                  # finished models that no list above names (Diriyah) stand where their file says
        x, y = m(v['lon'], v['lat'])
        if k not in out and (len(v['foot']) > 2 or k in cfg.get('also', ())) and k not in config.LANDMARKS and inside(x, y): c, s = math.cos(v['rot']), math.sin(v['rot']); out[k] = dict(ar=v['ar'], en=v['en'], h=v['h'], osm=v['replaces'], x=r2(x), y=r2(y), rot=round(v['rot'], 4), ring=flatc([(x + a * c - b * s, y + a * s + b * c) for a, b in v['foot']]), local=flatc(v['foot']))
    return out

if __name__ == '__main__':
    lv = sys.argv[1]; cfg = config.LEVELS[lv]; out = outlines(fetch.load(cfg['fetch']), cfg); d = os.path.join(ROOT, 'levels', lv); os.makedirs(d, exist_ok=True)
    json.dump(out, open(os.path.join(d, 'landmarks.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    for k, e in out.items(): print(f"{k:28s} {e['x']:8.1f} {e['y']:8.1f} rot {math.degrees(e['rot']):6.1f} size {e.get('size')} h {e['h']} {len(e['ring']) // 2} corners {e.get('estimated', '')}")
