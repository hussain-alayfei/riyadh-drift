"""js/landmarks/_solid.js: the parts of every landmark that are drawn at the height of a car but lie outside its own walls, so that he does not drive
into them. They are added to the walls (js/landmarks/_rings.js), nothing is taken away. Run again after a landmark has changed: uv run --offline --with shapely python -X utf8 tools/map/outline.py"""
import json, math, os, subprocess, sys, tempfile
import shapely
from shapely.geometry import Polygon, LineString, Point
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); f = os.path.join(tempfile.gettempdir(), 'riyadh_low.json')
subprocess.run(['node', os.path.join(ROOT, 'tools/map/low.mjs'), f], check=True); D = json.load(open(f)); os.remove(f)
GAP = .85   # half the width of a gap that no car gets into
polys = lambda g: [p for p in getattr(g, 'geoms', [g]) if p.geom_type == 'Polygon' and not p.is_empty]
def outline(t):
    q = []
    for v in t:
        p = list(zip(v[::2], v[1::2])); a = Polygon(p)
        q.append(a.buffer(.03, join_style='mitre') if a.is_valid and a.area > 1e-4 else LineString(p).buffer(.05, cap_style='square', join_style='mitre'))
    u = unary_union(q).buffer(GAP, join_style='mitre', mitre_limit=1.5).buffer(-GAP, join_style='mitre', mitre_limit=1.5)   # narrow gaps are closed
    u = unary_union([Polygon(p.exterior) for p in polys(u)]); out = []
    for p in polys(u):
        r = p.simplify(.08); x0, y0, x1, y1 = r.bounds
        if max(x1 - x0, y1 - y0) < .22: continue   # thin posts: he knocks them over
        out.append([[round(a, 2), round(b, 2)] for a, b in orient(r).exterior.coords[:-1]])
    return out
if __name__ == '__main__':
    out, n = {}, 0
    for k in sorted(D):
        d = D[k]
        if d['live']: continue   # fountains and screens of the Boulevard carry their own list: water is not solid
        w = outline(d['t'])
        if not w: continue
        old = unary_union([Polygon(q).buffer(0) for q in (d['w'] or d['f']) if len(q) > 2]); new = unary_union([Polygon(q).buffer(0) for q in w])
        more = [orient(p.simplify(.08)) for p in polys(new.difference(old.buffer(.15)).buffer(-.12, join_style='mitre').buffer(.12, join_style='mitre')) if p.area > .2]
        more = [[[round(a, 2), round(b, 2)] for a, b in p.exterior.coords[:-1]] for p in more if len(p.exterior.coords) > 3]
        if not more: continue
        out[k] = more; m = sum(map(len, more)); n += m; w = more
        print(f"{k:32} rings {len(w):4} points {m:5}  area {old.area:8.0f} -> {new.area:8.0f} m2   solid but not drawn {old.difference(new).area:7.0f}   drawn but not solid {new.difference(old).area:7.0f}")
    s = '// Made by tools/map/outline.py from the drawn shapes, do not edit: closed lines (metres of the landmark, x and y) that a car cannot pass.\nexport const SOLID = {\n' + ',\n'.join(f"  {k}: {json.dumps(v, separators=(',', ':'))}" for k, v in out.items()) + '\n}\n'
    p = os.path.join(ROOT, 'js/landmarks/_solid.js')
    if '--dry' not in sys.argv: open(p + '.tmp', 'w', encoding='utf-8', newline='\n').write(s); os.replace(p + '.tmp', p)
    print(len(out), 'landmarks', n, 'points', len(s) // 1024, 'KB')
