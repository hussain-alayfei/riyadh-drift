"""Fetches OpenStreetMap in small boxes, one at a time, and keeps every box in tools/map/cache. A cached box is never asked for again.
OpenStreetMap contributors, ODbL 1.0. Boxes sit on one fixed 0.015 degree grid, so levels that overlap share them."""
import json, math, os, sys, time, urllib.request, urllib.error
HERE = os.path.dirname(os.path.abspath(__file__)); CACHE = os.path.join(HERE, 'cache'); D = 0.015
UA = 'riyadh-drift-map/1.0'

def tiles_of(boxes):
    """boxes: [(lon0, lat0, lon1, lat1)] -> sorted grid indices that touch any of them"""
    s = set()
    for a, b, c, d in boxes:
        for i in range(math.floor(a / D + 1e-9), math.ceil(c / D - 1e-9)):
            for j in range(math.floor(b / D + 1e-9), math.ceil(d / D - 1e-9)): s.add((i, j))
    return sorted(s)

def get(i, j, quiet=False):
    f = os.path.join(CACHE, f'{i}_{j}.json')
    if os.path.exists(f): return f
    os.makedirs(CACHE, exist_ok=True)
    u = f'https://api.openstreetmap.org/api/0.6/map.json?bbox={i * D:.4f},{j * D:.4f},{(i + 1) * D:.4f},{(j + 1) * D:.4f}'
    for k in range(3):
        try:
            t = time.time(); d = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=90).read(); json.loads(d)
            with open(f + '.part', 'wb') as o: o.write(d)
            os.replace(f + '.part', f)
            if not quiet: print(f'{i}_{j} {len(d) // 1024} KB {time.time() - t:.1f}s', flush=True)
            time.sleep(1.2); return f
        except (urllib.error.URLError, TimeoutError, ValueError) as e:
            print(i, j, 'error', e, flush=True)
            if getattr(e, 'code', 0) in (400, 403, 509, 429): raise
            time.sleep(6 * (k + 1))
    raise SystemExit(f'box {i}_{j} failed')

def load(boxes):
    """all elements of the boxes, once each"""
    el = {}
    for t in tiles_of(boxes):
        for e in json.load(open(get(*t), encoding='utf-8'))['elements']: el[(e['type'], e['id'])] = e
    return list(el.values())

if __name__ == '__main__':
    import config
    for l in sys.argv[1:]:
        T = tiles_of(config.LEVELS[l]['fetch']); print(l, len(T), 'boxes', flush=True)
        for t in T: get(*t)
