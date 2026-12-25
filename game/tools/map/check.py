"""Tests a finished level from its files only, and draws it.
uv run --offline --with shapely --with numpy --with pillow python -X utf8 tools/map/check.py king_fahd                       tests + overview picture
uv run ... tools/map/check.py king_fahd x0 y0 x1 y1 pixels_per_metre out.png        one part, close up
Pictures go to tools/map/out/ (not part of the game)."""
import json, math, os, sys, time, collections
import numpy as np, shapely
from PIL import Image, ImageDraw
from shapely.geometry import LineString, Polygon, Point, box
from shapely.strtree import STRtree
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.normpath(os.path.join(HERE, '..', '..')); CELL = 400
un = lambda f, k=2: np.asarray(f, float).reshape(-1, k)

def load(lv):
    d = os.path.join(ROOT, 'levels', lv); L = json.load(open(os.path.join(d, 'level.json'), encoding='utf-8')); C = {tuple(k): json.load(open(os.path.join(d, 'cells', f'{k[0]}_{k[1]}.json'), encoding='utf-8')) for k in L['cells']}; return d, L, C

def picture(L, C, x0, y0, x1, y1, S, out, text=True):
    im = Image.new('RGB', (int((x1 - x0) * S), int((y1 - y0) * S)), (120, 170, 200)); d = ImageDraw.Draw(im); P = lambda p: ((p[0] - x0) * S, (y1 - p[1]) * S); hit = [k for k in C if k[0] * CELL < x1 and (k[0] + 1) * CELL > x0 and k[1] * CELL < y1 and (k[1] + 1) * CELL > y0]
    def poly(p, c, o=None):
        if len(p) == 1: d.polygon([P(q) for q in un(p[0])], fill=c, outline=o); return
        q = np.vstack([un(r) for r in p]); a, b = P((q[:, 0].min(), q[:, 1].max())), P((q[:, 0].max(), q[:, 1].min())); ox, oy = int(a[0]) - 1, int(a[1]) - 1; m = Image.new('1', (max(1, int(b[0]) - ox + 2), max(1, int(b[1]) - oy + 2))); e = ImageDraw.Draw(m)
        for i, r in enumerate(p): e.polygon([(u - ox, v - oy) for u, v in map(P, un(r))], fill=int(i == 0))
        im.paste(c, (ox, oy), m)
    line = lambda f, c, w=1, k=2: d.line([P(q) for q in un(f, k)], fill=c, width=w)
    def bar(x, y, a, l, c, w): d.line([P((x - math.cos(a) * l / 2, y - math.sin(a) * l / 2)), P((x + math.cos(a) * l / 2, y + math.sin(a) * l / 2))], fill=c, width=w)
    dot = lambda x, y, r, c: d.ellipse([P((x, y))[0] - r * S, P((x, y))[1] - r * S, P((x, y))[0] + r * S, P((x, y))[1] + r * S], fill=c)
    for k in hit:
        for n, c in (('sand', (222, 196, 150)), ('soil', (160, 178, 118)), ('pave', (206, 196, 178)), ('walk', (228, 222, 208)), ('road', (84, 86, 92))): [poly(p, c) for p in C[k][n]]
    def deck(lay):
        for k in hit:
            for s in C[k]['strips']:
                if s['layer'] != lay: continue
                l, r = un(s['l'], 3), un(s['r'], 3)
                for i in range(len(l) - 1): z = (l[i][2] + r[i][2] + l[i + 1][2] + r[i + 1][2]) / 4; t = min(1, abs(z) / 6.5); c = (int(84 + 60 * t), int(86 + 20 * t), int(92 + 70 * t)) if lay < 0 else (int(90 + 60 * t), int(110 + 80 * t), int(130 + 100 * t)); d.polygon([P(l[i]), P(r[i]), P(r[i + 1]), P(l[i + 1])], fill=c)
            for w in C[k]['deckwalls']:
                if w['layer'] == lay or (lay == 1 and w['kind'] == 'pier') or (lay == -1 and w['layer'] == 0 and w['kind'] == 'parapet'): line(w['p'], {'retaining': (30, 30, 30), 'parapet': (235, 60, 40), 'pier': (0, 140, 140)}[w['kind']], max(1, int(S * .5)), 4)
            for n in ('dash3', 'solid3'): [line(f, (240, 240, 240), 1, 3) for f in C[k][n] if (un(f, 3)[:, 2].mean() < 0) == (lay < 0)]
    deck(-1)
    for k in hit: [poly(v['p'], (150, 146, 140)) for v in C[k]['covers']]
    w1 = max(1, int(S * .15))
    for k in hit:
        c = C[k]; [line(f, (250, 250, 245), w1) for n in ('dash', 'solid') for f in c[n]]; [line(f, (255, 255, 255), 1) for f in c['curbs']]
        for q in c['zebra']:
            x, y, a, w = q[:4]; bar(x + math.cos(a) * 2.4, y + math.sin(a) * 2.4, a + math.pi / 2, w - 1, (255, 255, 255), max(1, int(3.2 * S)))
            if len(q) < 5: bar(x + math.cos(a) * 5.6, y + math.sin(a) * 5.6, a + math.pi / 2, w - 1, (255, 255, 255), max(1, int(.5 * S)))
        [poly(p, (110, 150, 80)) for p in c['hedge']]
    for k in hit:
        for b in C[k]['buildings']: poly(b['p'], (196, 160, 118) if b['h'] < 30 else (150, 140, 170) if b['h'] < 60 else (110, 120, 190), (120, 95, 70))
    M = json.load(open(os.path.join(ROOT, 'levels', L['id'], 'landmarks.json'), encoding='utf-8'))
    import landmarks; feet = landmarks.feet(M)
    for k, m in M.items():
        for g in (landmarks.polys(feet[k]) if k in feet else []): poly([[v for q in g.exterior.coords for v in q[:2]]], (10, 77, 163))
        if m['ring'] and k not in feet: poly([m['ring']], (10, 77, 163))
    deck(1)
    for k in hit:
        c = C[k]; [dot(x, y, 1.8, (60, 120, 60)) for x, y in c['trees']]; [dot(x, y, 1.4, (30, 150, 90)) for x, y in c['palms']]; [dot(q[0], q[1], .8, (255, 210, 60)) for q in c['lamps']]; [bar(x, y, a, 4.6, (90, 60, 150), max(1, int(1.7 * S))) for x, y, a, _ in c['cars']]; [bar(*q, (255, 0, 200), max(1, int(.7 * S))) for q in c['jersey']]; [bar(*q, (0, 130, 0), max(1, int(.4 * S))) for q in c['fence']]
        for s in c['shops']: bar(s['x'], s['y'], s['a'] + math.pi / 2, s['w'], {'workshop': (200, 60, 0), 'market': (0, 160, 60), 'tyres': (20, 20, 20), 'cafe': (170, 80, 200)}[s['kind']], max(2, int(1.2 * S)))
        for s in c['signs']: bar(s[0], s[1], s[2] + math.pi / 2, s[3], (0, 90, 255), max(2, int(1.2 * S)))
    for r in L['play']: line([*r, *r[:2]], (0, 210, 0), max(1, int(S * .5)))
    for r in L.get('rails', []):                                     # metro: open line orange, under the ground dotted grey, piers black
        q = un(r['p'], 3)
        if r['up']: [d.line([P(q[i] + (*(np.array([-(q[i + 1] - q[i])[1], (q[i + 1] - q[i])[0]]) / max(.1, math.dist(q[i][:2], q[i + 1][:2])) * k * r['w'] / 2), 0)), P(q[i + 1] + (*(np.array([-(q[i + 1] - q[i])[1], (q[i + 1] - q[i])[0]]) / max(.1, math.dist(q[i][:2], q[i + 1][:2])) * k * r['w'] / 2), 0))], fill=(255, 120, 0), width=max(1, int(S * .5))) for i in range(len(q) - 1) for k in (-1, 1)]; [dot(x, y, 1.3, (0, 0, 0)) for x, y in un(r['piers'], 4)[:, :2]]
        else: [d.line([P(q[i]), P(q[i + 1])], fill=(90, 90, 90), width=max(1, int(S * .5))) for i in range(0, len(q) - 1, 2)]
    for o in L.get('stations', []):
        dot(o['x'], o['y'], 5, (255, 0, 0))
        for x, y, a in un(o['doors'], 3): dot(x, y, 2.2, (255, 0, 0)); bar(x + math.cos(a) * 3, y + math.sin(a) * 3, a, 6, (255, 0, 0), max(1, int(S * .5)))
    if S >= .8:
        for l in L['lanes']:
            p = un(l['p']); col = (255, 170, 0) if l['light'] < 0 else (255, 60, 60); d.line([P(q) for q in p], fill=col, width=max(1, int(S * .3))); m = len(p) // 2; a, b = p[m - 1], p[m]; h = math.atan2(b[1] - a[1], b[0] - a[0]); c = (a + b) / 2; d.polygon([P((c[0] + math.cos(h + t) * r, c[1] + math.sin(h + t) * r)) for t, r in ((0, 2.2), (2.5, 1.6), (-2.5, 1.6))], fill=col)
            for j in l['next']: d.line([P(p[-1]), P(L['lanes'][j]['p'][:2])], fill=(90, 220, 255), width=1)
        [dot(q['x'], q['y'], 1.3, (255, 0, 0)) for q in L['lights']]
    s = L['start']; dot(s['x'], s['y'], 4, (0, 255, 255)); im.save(out); return im

def tests(lv):
    d, L, C = load(lv); bad = 0; T0 = time.time()
    def say(ok, name, *a): nonlocal bad; bad += not ok; print('ok  ' if ok else 'FAIL', name, *a, flush=True)
    kb = {k: os.path.getsize(os.path.join(d, 'cells', f'{k[0]}_{k[1]}.json')) / 1024 for k in C}; say(max(kb.values()) < 250, 'cell json under 250 KB', f'largest {max(kb.values()):.0f}, mean {np.mean(list(kb.values())):.0f}, cells {len(C)}')
    LN = L['lanes']; Q = [un(l['p']) for l in LN]; play = Polygon(un(L['play'][0]), [un(r) for r in L['play'][1:]]); say(play.is_valid, 'play ring valid', f'{play.area / 1e6:.2f} km2')
    import paint; sd = paint.beside(Q, [l['layer'] for l in LN]); stop_ = [i for i, l in enumerate(LN) if not l['next'] and not any(far or LN[j]['next'] for j, far in sd[i])]; say(not stop_, 'every lane goes on, or cars can change lane before it stops', f"{len(LN)} lanes, {sum(len(q) and LineString(q).length for q in Q) / 1000:.1f} km, {sum(not l['next'] for l in LN)} end beside another, {len(stop_)} lead nowhere")
    gap = [math.dist(Q[i][-1], Q[j][0]) for i, l in enumerate(LN) for j in l['next']]; say(max(gap) <= 90, 'turns shorter than 90 m', f'longest {max(gap):.0f} m, {len(gap)} links')
    nl = sum(l['layer'] != 0 for l in LN); say(all(('z' in l) == (l['layer'] != 0) and ('z' not in l or len(l['z']) * 2 == len(l['p'])) for l in LN), 'lane heights', f'{nl} lanes on decks')
    # the rasters as one big picture per 0.8 m
    ks = list(C); i0, i1, j0, j1 = min(k[0] for k in ks), max(k[0] for k in ks) + 1, min(k[1] for k in ks), max(k[1] for k in ks) + 1; n = 500; r = .8; W, H = (i1 - i0) * n, (j1 - j0) * n; X0, Y1 = i0 * CELL, j1 * CELL
    surf = np.full((H, W), 200, np.uint8); under = np.zeros((H, W), np.int16); over = np.zeros((H, W), np.int16); seam = tot = 0; full = {}
    for (i, j) in ks:
        s = np.array(Image.open(os.path.join(d, 'cells', f'{i}_{j}_surface.png'))); full[(i, j)] = s; a, b = (j1 - 1 - j) * n, (i - i0) * n; surf[a:a + n, b:b + n] = s[1::2, 1::2]
        for nm, t in (('under', under), ('over', over)):
            f = os.path.join(d, 'cells', f'{i}_{j}_{nm}.png')
            if os.path.exists(f): q = np.array(Image.open(f)).astype(int); t[a:a + n, b:b + n] = q[..., 0] * 256 + q[..., 1]
    for (i, j), s in full.items():
        for o, x, y in (((i + 1, j), s[:, -1], None), ((i, j + 1), s[0], None)):
            if o in full: e = full[o][:, 0] if o[0] > i else full[o][-1]; seam += int((e != x).sum()); tot += len(x)
    say(seam / max(1, tot) < .03, 'cells join in the surface picture', f'{100 * seam / max(1, tot):.2f} % of the border pixels differ (kerbs running along or across count)')
    px = lambda p: (np.clip(((Y1 - p[:, 1]) / r).astype(int), 0, H - 1), np.clip(((p[:, 0] - X0) / r).astype(int), 0, W - 1))
    # area of each cell is covered once
    show = np.zeros(2); worst = 0
    for (i, j), c in C.items():
        g = [Polygon(un(p[0]), [un(h) for h in p[1:]]) for k in ('road', 'walk', 'pave', 'soil', 'sand') for p in c[k]]; a = sum(p.area for p in g); u = shapely.union_all([p.buffer(0) for p in g]).area if g else 0; worst = max(worst, a - u)
    say(worst < 60, 'ground pieces do not overlap', f'worst cell {worst:.1f} m2')
    # strips
    smax = dmax = 0; ends = collections.defaultdict(list)
    for k, c in C.items():
        for s in c['strips']:
            l, q = un(s['l'], 3), un(s['r'], 3); m = (l + q) / 2; ds = np.hypot(*np.diff(m[:, :2], axis=0).T); dmax = max(dmax, ds.max(initial=0)); smax = max(smax, (np.abs(np.diff(m[:, 2])) / np.maximum(ds, .5)).max(initial=0))
            for p in (l[0], l[-1]): ends[(s['layer'], round(p[0], 1), round(p[1], 1))].append(p[2])
    say(smax <= .0605, 'slopes at most 6 per cent', f'steepest {smax * 100:.1f} %'); say(dmax <= 8.01, 'strip pairs at most 8 m apart', f'{dmax:.1f} m'); st = max([max(v) - min(v) for v in ends.values()] or [0]); say(st < .03, 'no step between strips', f'{st:.3f} m')
    # raster heights against lanes on decks; lanes on the ground on asphalt
    e = []; off = on = 0; where = []
    for l, q in zip(LN, Q):
        g = LineString(q); s = np.arange(1, max(1.5, g.length - 1), 2.); p = shapely.get_coordinates(g.interpolate(s)); a, b = px(p)
        if l['layer']: t = (under if l['layer'] < 0 else over)[a, b]; cum = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; z = np.interp(s, cum, l['z']); e += [abs(abs(v) - (k - 1) / 1000) if k else 9 for v, k in zip(z, t)]
        else:
            m = surf[a, b] > 60; on += len(m); off += int(m.sum())
            if m.any(): where.append(tuple(p[m][0].round().astype(int).tolist()))
    if e: say(np.percentile(e, 99) < .06 and max(e) < .3, 'deck pictures carry the lane heights', f'99 % within {np.percentile(e, 99) * 1000:.0f} mm, worst {max(e):.2f} m')
    say(off / max(1, on) < .002, 'no kerb across a lane', f'{off} of {on} lane points on raised ground', where[:6])
    B = [Polygon(un(b['p'][0])).buffer(0) for c in C.values() for b in c['buildings']]; T = STRtree(B); hit = [(i, j) for i, (l, q) in enumerate(zip(LN, Q)) if l['layer'] == 0 for j in T.query(LineString(q).buffer(.9), predicate='intersects')]; say(not hit, 'no lane through a building', len(hit), [tuple(np.round(Q[i][0]).astype(int).tolist()) for i, _ in hit[:5]])
    LT = STRtree([LineString(q) for q in Q]); head = []
    for i, q in enumerate(Q):                                         # two directions never share a line
        g = LineString(q); p = shapely.get_coordinates(shapely.line_interpolate_point(g, np.linspace(.1, .9, max(2, int(g.length / 10))), normalized=True)); u = np.gradient(p, axis=0)
        for k, j in zip(*LT.query(shapely.points(p), predicate='dwithin', distance=1.2)):
            if j == i or LN[j]['layer'] != LN[i]['layer']: continue
            h = LineString(Q[j]); s = h.project(Point(p[k])); a, b = shapely.get_coordinates(shapely.line_interpolate_point(h, [max(0, s - 1), min(h.length, s + 1)])); v = b - a
            if v @ u[k] < -.9 * math.hypot(*v) * math.hypot(*u[k]): head.append(tuple(p[k].round().astype(int).tolist()))
    say(not head, 'no two directions on one line', len(head), head[:6])
    jn = [(i, j) for i, l in enumerate(LN) if l['layer'] == 0 for j in l['next'] if math.dist(Q[i][-1], Q[j][0]) > 1 and len(T.query(LineString([Q[i][-1], Q[j][0]]), predicate='intersects'))]; say(not jn, 'no turn through a building', len(jn), [tuple(np.round(Q[i][-1]).astype(int).tolist()) for i, _ in jn[:5]])
    rd = [(r, LineString(un(r['p']))) for r in L['roads']]; pit = [Polygon(un(h)) for h in L['play'][1:]]; shut = [(r['en'] or r['k'], *np.round(g.intersection(h).centroid.coords[0]).astype(int).tolist()) for r, g in rd for h in pit if g.intersection(h).length > 3]
    say(not shut, 'no street is fenced off inside the level', len(shut), shut[:6])
    big = [g for r, g in rd if r['en'] == L['name_en'] and r['k'] in ('motorway', 'trunk', 'primary', 'secondary')];      # the road the level is named after; others leave it at the sides
    full_ = Polygon(un(L['play'][0])).buffer(-40); LT = STRtree([LineString(v) for v in Q]); gone = [tuple(p.round().astype(int).tolist()) for g in big for p in shapely.get_coordinates(g.interpolate(np.arange(5, g.length, 10.))) if full_.contains(Point(p)) and not len(LT.query(Point(p), predicate='dwithin', distance=9))]
    say(len(gone) < 6, 'traffic lanes on the road of the level from end to end', f'{len(gone) * 10} m without', gone[:4])
    sag = []
    for l, q in zip(LN, Q):                                          # a flyover stays up between two crossings
        if l['layer'] == 1 and l.get('z'):
            z = np.array(l['z']); w = np.minimum(np.maximum.accumulate(z), np.maximum.accumulate(z[::-1])[::-1]) - z; k = int(w.argmax())
            if w[k] > 1: sag.append((*q[k].round().astype(int).tolist(), round(float(w[k]), 1)))
    say(not sag, 'no flyover comes down between two crossings', len(sag), sag[:6])
    PR = [un(r['piers'], 4)[:, :2] for r in L.get('rails', []) if r['up'] and len(r['piers'])]
    if PR:                                                           # read from the finished pictures, not from the shapes the piers were planned with
        q = np.vstack(PR); ok = np.array([play.contains(Point(v)) for v in q]); q = q[ok]; ring_ = [(0, 0)] + [(math.cos(t) * .9, math.sin(t) * .9) for t in np.arange(0, 6.28, .785)]; hit = np.zeros(len(q), bool)
        for v in ring_: a, b = px(q + v); hit |= (surf[a, b] < 60) | (under[a, b] > 0) | (over[a, b] > 0)
        LT = STRtree([LineString(v) for v in Q]); gap = min((LineString(Q[LT.nearest(Point(v))]).distance(Point(v)) for v in q), default=99)
        say(not hit.any() and gap > 2.6, 'no metro pier on a carriageway, in a cut or through a deck', f'{len(q)} piers inside the level, nearest lane {gap:.1f} m, {int(hit.sum())} bad {[tuple(v.round().astype(int).tolist()) for v in q[hit][:8]]}')
    say(all(0 <= l['light'] < len(L['lights']) or l['light'] == -1 for l in L['lanes']) and {l['light'] for l in L['lanes']} >= set(range(len(L['lights']))), 'every traffic light has a lane', f"{len(L['lights'])} lights")
    s = L['start']; a, b = px(np.array([[s['x'], s['y']]])); say(surf[a[0], b[0]] == 0 and play.contains(Point(s['x'], s['y'])), 'start is on a road')
    # flood fill on three layers from the start; barriers are drawn as lines, the play ring is NOT used, so a hole in the fence shows up
    im = Image.new('L', (W, H), 0); D = ImageDraw.Draw(im); P = lambda p: ((p[0] - X0) / r, (Y1 - p[1]) / r); iu, io = Image.new('L', (W, H), 0), Image.new('L', (W, H), 0); DU, DO = ImageDraw.Draw(iu), ImageDraw.Draw(io)
    M = json.load(open(os.path.join(d, 'landmarks.json'), encoding='utf-8')); [D.polygon([P(q) for q in un(m['ring'])], fill=1) for m in M.values() if m['ring']]
    for c in C.values():
        for b in c['buildings']: D.polygon([P(q) for q in un(b['p'][0])], fill=1)
        for f in c['walls']: D.line([P(q) for q in un(f)], fill=1, width=2)
        for x, y, a, l in c['jersey']: D.line([P((x - math.cos(a) * l / 2, y - math.sin(a) * l / 2)), P((x + math.cos(a) * l / 2, y + math.sin(a) * l / 2))], fill=1, width=2)
        for w in c['deckwalls']: {0: D, -1: DU, 1: DO}[w['layer']].line([P(q) for q in un(w['p'], 4)], fill=1, width=2)
    sm = [Image.new('L', (W, H), 0) for _ in range(2)]               # the pictures go 2 m past the road edge, a car does not
    for c in C.values():
        for f in c['strips']: ImageDraw.Draw(sm[f['layer'] > 0]).polygon([P(q) for q in np.vstack([un(f['l'], 3)[:, :2], un(f['r'], 3)[::-1, :2]])], fill=1)
    under, over = under * np.array(sm[0]), over * np.array(sm[1])
    fat = lambda i: (lambda m: m | np.roll(m, 1, 0) | np.roll(m, -1, 0) | np.roll(m, 1, 1) | np.roll(m, -1, 1))(np.array(i) > 0)   # a car is 1.8 m wide: it does not fit through a gap of a metre
    G = [(under > 0) & (np.array(iu) == 0), ((surf < 250) | (surf == 255)) & ~fat(im), (over > 0) & (np.array(io) == 0)]
    openc = np.zeros((H, W), bool)                                   # the hole of an open cut is no ground
    for (i, j) in ks:
        f = os.path.join(d, 'cells', f'{i}_{j}_under.png')
        if os.path.exists(f): q = np.array(Image.open(f)).astype(int); a, b = (j1 - 1 - j) * n, (i - i0) * n; openc[a:a + n, b:b + n] = (q[..., 0] * 256 + q[..., 1] > 350) & (q[..., 2] > 128)
    G[1] &= ~openc; G[1] &= ~(over > 350) | (over > 4600); lab = [label(g) for g in G]; par = {}
    def find(x):
        while par.get(x, x) != x: x = par[x]
        return x
    for t, h in ((0, under), (2, over)):                             # a ramp and the street meet where the height is nearly nothing
        m = (h > 0) & (h < 120) & G[t]; q = np.nonzero(m)
        bar_ = fat(im)
        for du, dv in ((0, 0), (2, 0), (-2, 0), (0, 2), (0, -2)):
            y, x = np.clip(q[0] + du, 0, H - 1), np.clip(q[1] + dv, 0, W - 1); ok = G[1][y, x] & ~bar_[np.clip(q[0] + du // 2, 0, H - 1), np.clip(q[1] + dv // 2, 0, W - 1)] & ~bar_[q[0], q[1]]
            for u, v in set(zip(lab[t][q][ok].tolist(), lab[1][y, x][ok].tolist())): par[find((t, u))] = find((1, v))
    home = find((1, int(lab[1][a[0] if False else px(np.array([[s['x'], s['y']]]))[0][0], px(np.array([[s['x'], s['y']]]))[1][0]])))
    reach = np.zeros((H, W), bool)
    for t in range(3): ids = np.array([u for u in range(1, lab[t].max() + 1) if find((t, u)) == home], int); reach |= np.isin(lab[t], ids) & G[t]
    miss = []; nn = 0; near = fat(fat(reach))                          # the car's middle stays off the barrier, a lane beside it still counts
    for l, q in zip(LN, Q): g = LineString(q); p = shapely.get_coordinates(g.interpolate(np.arange(0, g.length, 6.))); a, b = px(p); m = near[a, b]; nn += len(m); miss += [tuple(v) for v in p[~m].round().astype(int).tolist()]
    say(len(miss) < .004 * nn, 'the car reaches every lane', f'{100 - 100 * len(miss) / max(1, nn):.2f} %', collections.Counter((x // 60 * 60, y // 60 * 60) for x, y in miss).most_common(14))
    pm = Image.new('L', (W, H), 0); q = ImageDraw.Draw(pm); q.polygon([P(v) for v in play.buffer(3).exterior.coords], fill=1); out = reach & (np.array(pm) == 0); y, x = np.nonzero(out)
    if len(y) >= 40:                                                 # where on the limit, and on which layer, is it open?
        ins = np.array(pm) == 1; im = Image.new('L', (W, H), 0); ImageDraw.Draw(im).polygon([P(v) for v in play.buffer(-3).geoms[0].exterior.coords] if play.buffer(-3).geom_type == 'MultiPolygon' else [P(v) for v in play.buffer(-3).exterior.coords], fill=1); deep = np.array(im) == 1
        for t in range(3):                                           # walk along the limit: where can one step over it?
            ok = G[t] & np.isin(lab[t], [i for i in range(1, lab[t].max() + 1) if find((t, i)) == home]); found = []
            for ring_ in (play.exterior, *play.interiors):
                for p in shapely.get_coordinates(ring_.interpolate(np.arange(0, ring_.length, 1.5))):
                    a, b = px(np.array([p])); a, b = int(a[0]), int(b[0]); s_ = np.s_[max(0, a - 6):a + 7, max(0, b - 6):b + 7]; m = ok[s_]; i_, o_ = deep[s_] & m, ~ins[s_] & m
                    if not i_.any() or not o_.any(): continue
                    g_ = i_.copy()
                    while True:
                        h_ = g_.copy(); h_[1:] |= g_[:-1]; h_[:-1] |= g_[1:]; h_[:, 1:] |= g_[:, :-1]; h_[:, :-1] |= g_[:, 1:]; h_ &= m
                        if (h_ == g_).all(): break
                        g_ = h_
                    if (g_ & o_).any() and not any(math.dist(p, q) < 15 for q in found): found.append(tuple(round(float(v)) for v in p))
            print('     open on layer', t - 1, found[:12])
    say(len(y) < 40, 'no hole in the barriers', f'{len(y) * r * r:.0f} m2 outside', [(int(X0 + x[k] * r), int(Y1 - y[k] * r)) for k in range(0, len(y), max(1, len(y) // 5))][:6])
    inn = np.array(pm) > 0; print('     drivable:', f'{(reach & inn).sum() * r * r / 1e6:.2f} km2 reached, asphalt {(reach & inn & (surf < 60)).sum() * r * r / 1e6:.2f} km2'); bb = L['play'][0]; ys = [q[:, 1] for q in Q]; print('     lanes from y', round(min(v.min() for v in ys)), 'to', round(max(v.max() for v in ys)), 'x', round(min(q[:, 0].min() for q in Q)), 'to', round(max(q[:, 0].max() for q in Q)))
    # curbs keep the road on the left
    good = al = 0
    for c in C.values():
        for f in c['curbs']:
            q = un(f); k = len(q) // 2; v = q[k] - q[k - 1]; l = math.hypot(*v)
            if l < 1.5: continue
            m = (q[k] + q[k - 1]) / 2; h = np.array([[m[0] - v[1] / l, m[1] + v[0] / l]]); a, b = px(h); al += 1; good += surf[a[0], b[0]] < 60
    say(good / max(1, al) > .97, 'kerbs have the road on the left', f'{good} of {al}')
    # the game's own traffic code: lanes that no car can leave
    import paint
    sh = paint.shut(LN); say(not sh, 'no lane ends in a turn that is too tight', len(sh), sh[:6])
    # named streets are lit all along: no point on the ground is farther than 45 m from a lamp
    if not L.get('dark'):
        lp = STRtree(shapely.points([q[:2] for c in C.values() for q in c['lamps']] or [(9e9, 9e9)])); ln = [LineString(un(o['p'])) for o in L['roads'] if not o['layer']] + [LineString(q) for l, q in zip(LN, Q) if not l['layer']]; pts = np.vstack([shapely.get_coordinates(g.interpolate(np.arange(0, g.length, 8.))) for g in ln]); pts = pts[shapely.contains_xy(play, pts[:, 0], pts[:, 1])]
        hit = np.zeros(len(pts), bool); hit[np.unique(lp.query(shapely.points(pts), predicate='dwithin', distance=45)[0])] = True; dark = pts[~hit]; say(len(dark) < .003 * len(pts), 'named streets and all traffic lanes are lit', f'{100 * hit.mean():.2f} %', sorted({(int(x // 40 * 40), int(y // 40 * 40)) for x, y in dark})[::max(1, len(dark) // 60)][:12])
    # nothing grows through a bridge or on a slab
    ov = [Polygon(np.vstack([un(s['l'], 3)[:, :2], un(s['r'], 3)[::-1, :2]])).buffer(0) for c in C.values() for s in c['strips'] if s['layer'] > 0]; cv = [Polygon(un(v['p'][0])).buffer(0) for c in C.values() for v in c['covers']]; rw = [LineString(un(w['p'], 4)[:, :2]) for c in C.values() for w in c['deckwalls'] if w['kind'] == 'retaining' and len(w['p']) > 7]
    tp = shapely.points([p[:2] for c in C.values() for k in ('trees', 'palms') for p in c[k]] or [(9e9, 9e9)]); n3 = [len(np.unique(STRtree(g).query(tp, predicate='dwithin', distance=q)[0])) if g else 0 for g, q in ((ov, 4.5), (cv, .1), (rw, 2.5))]; say(sum(n3) == 0, 'no tree at a flyover, on a slab or at a retaining wall', n3)
    cnt = collections.Counter(); est = collections.Counter()
    for c in C.values():
        for k, v in c.items(): cnt[k] += len(v)
        for b in c['buildings']:
            if b['n']: est['height known' if b['t'] else 'height estimated'] += 1
        for s in c['shops']: est[s['kind'] + (' (estimated)' if s.get('e') else '')] += 1
    print('    ', dict(cnt)); print('    ', dict(est)); print(f"{'all tests passed' if not bad else str(bad) + ' FAILED'} in {time.time() - T0:.0f} s"); return bad

def label(g):
    """connected regions of a mask (4 neighbours), by runs in the rows"""
    H, W = g.shape; out = np.zeros((H, W), np.int32); par = [0]
    def find(x):
        while par[x] != x: par[x] = par[par[x]]; x = par[x]
        return x
    prev = []
    for y in range(H):
        d = np.diff(np.r_[0, g[y].astype(np.int8), 0]); a, b = np.nonzero(d == 1)[0], np.nonzero(d == -1)[0]; cur = []; k = 0
        for u, v in zip(a.tolist(), b.tolist()):
            while k < len(prev) and prev[k][1] <= u: k += 1
            m = k; l = 0
            while m < len(prev) and prev[m][0] < v:
                f = find(prev[m][2])
                if not l: l = f
                elif f != l: par[f] = l
                m += 1
            if not l: l = len(par); par.append(l)
            cur.append((u, v, l)); out[y, u:v] = l
        prev = cur
    m = np.array([find(i) for i in range(len(par))]); u, inv = np.unique(m, return_inverse=True); return inv[out].astype(np.int32)

if __name__ == '__main__':
    os.makedirs(os.path.join(HERE, 'out'), exist_ok=True); lv = sys.argv[1]
    if len(sys.argv) > 6: _, L, C = load(lv); picture(L, C, *map(float, sys.argv[2:7]), sys.argv[7]); sys.exit()
    bad = tests(lv); _, L, C = load(lv); x = [v for r in L['play'] for v in r[::2]]; y = [v for r in L['play'] for v in r[1::2]]; S = min(.45, 2600 / (max(y) - min(y) + 300)); picture(L, C, min(x) - 150, min(y) - 150, max(x) + 150, max(y) + 150, S, os.path.join(HERE, 'out', lv + '.png')); json.dump(dict(bad=bad, at=time.strftime('%H:%M')), open(os.path.join(HERE, 'out', lv + '.json'), 'w')); sys.exit(bad > 0)
