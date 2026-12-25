"""writes levels/STATUS.md: one line per finished level"""
import collections, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import config
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '..', '..', 'levels')); o = ['# Levels: what is ready', '', 'Written by `tools/map/status.py` (map worker). Every level is tested with `tools/map/check.py <id>`; "real" = from OpenStreetMap, "filled in" = plausible guess, marked in the data (`t: 0` buildings with a guessed height, `e: 1` shops and houses that are not on the map).', '',
    '| Level | Tests | Cells | Map data on disk | Drivable area | Lanes | Buildings: real outline (height known / guessed) | Shops real / filled in | Parked cars, trees, palms, lamps (all filled in) |', '|---|---|---|---|---|---|---|---|---|']
for lv in config.LEVELS:
    d = os.path.join(ROOT, lv); r = os.path.join(HERE, 'out', lv + '.json')
    if not os.path.exists(os.path.join(d, 'level.json')) or not os.path.exists(r): continue
    r = json.load(open(r)); L = json.load(open(os.path.join(d, 'level.json'), encoding='utf-8')); c = collections.Counter(); fs = [os.path.join(p, f) for p, _, q in os.walk(d) for f in q if not f.startswith('env_')]
    for i, j in L['cells']:
        C = json.load(open(os.path.join(d, 'cells', f'{i}_{j}.json'), encoding='utf-8')); [c.update({k: len(C[k])}) for k in ('cars', 'trees', 'palms', 'lamps')]
        for b in C['buildings']: c['bx' if b.get('e') else 'bt' if b['t'] else 'be'] += 1
        for s in C['shops']: c['se' if s.get('e') else 'sr'] += 1
    ar = lambda q: abs(sum(q[k] * q[(k + 3) % len(q)] - q[(k + 2) % len(q)] * q[k + 1] for k in range(0, len(q), 2))) / 2e6
    o.append(f"| {lv} | {'all passed' if not r['bad'] else str(r['bad']) + ' FAILED'}, {r['at']} | {len(L['cells'])} | {sum(map(os.path.getsize, fs)) / 1e6:.1f} MB | {ar(L['play'][0]) - sum(map(ar, L['play'][1:])):.2f} km2 | {len(L['lanes'])} | {c['bt'] + c['be']} ({c['bt']} / {c['be']}){' + ' + str(c['bx']) + ' invented' if c['bx'] else ''} | {c['sr']} / {c['se']} | {c['cars']}, {c['trees']}, {c['palms']}, {c['lamps']} |")
open(os.path.join(ROOT, 'STATUS.md'), 'w', encoding='utf-8').write('\n'.join(o) + '\n'); print('\n'.join(o[5:]))
