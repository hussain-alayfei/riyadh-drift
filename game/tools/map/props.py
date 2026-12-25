"""Buildings with height and style, shop fronts, trees, palms, lamps, parked cars, barriers on the median, walking lines."""
import math, collections
import numpy as np, shapely, shapely.ops
from PIL import Image, ImageDraw
from shapely.geometry import LineString, Polygon, Point
from shapely.geometry.polygon import orient
from shapely.ops import unary_union
from shapely.strtree import STRtree
from geo import *
from net import num
import landmarks
from paint import inside, runs
from clear import slab
KIND = dict(supermarket='market', convenience='market', greengrocer='market', grocery='market', butcher='market', bakery='market', dates='market', spices='market', department_store='market', wholesale='market', kiosk='market', confectionery='market', chocolate='market', pastry='market',
    tyres='tyres', car_parts='tyres', car_repair='workshop', motorcycle_repair='workshop', car='workshop', hardware='workshop', doityourself='workshop', trade='workshop', cafe='cafe', restaurant='cafe', fast_food='cafe', ice_cream='cafe', coffee='cafe', tea='cafe', food_court='cafe', juice_bar='cafe')
def kind_of(t):
    if t.get('craft'): return 'workshop'
    return KIND.get(t.get('shop')) or KIND.get(t.get('amenity')) or ('workshop' if t.get('amenity') == 'car_wash' else None)

def buildings(W):
    """height: tag, else levels x 3.6 m, else an ESTIMATE by type, size and street (t = 0)"""
    N = W.net; cfg = W.cfg; big = [c for c in N.C if not c['minor'] and not c['link'] and c['rank'] <= 3]; T = STRtree([c['P'].g for c in big]); zones = [(Polygon([N.m(*q) for q in z['p']]), z) for z in cfg.get('zones', [])]; W.bl = []
    known = cfg.get('known', {}); lmu = unary_union([g for v in W.lmpoly.values() for _, g in v]) if W.lmpoly else Polygon(); shapely.prepare(lmu); W.solidlm = lmu
    for b in W.bld:                                                  # a house corner that reaches into the way of a car is cut off
        hit = [g.buffer(.35) for g in W.way[0].under(b['g'].buffer(.3))] if b['near'] and not b['lm'] else []
        if hit: b['g'] = max(polys(b['g'].difference(unary_union(hit))), key=lambda p: p.area, default=b['g'])
    for b in W.bld:
        g = b['g'].simplify(.12); i = b['i']; t = b['t']; R = rnd(i); a = g.area
        if b['lm'] or (b['near'] and lmu.intersects(g) and g.intersection(lmu).area > .6 * a): continue
        typ = t.get('building'); h = b['h']; c = g.representative_point(); main = b['near'] and len(T.query(g, predicate='dwithin', distance=32)) > 0; z = next((z for p, z in zones if p.contains(c)), None)
        if i in known: st, e = known[i]
        elif typ == 'mosque' or t.get('amenity') == 'place_of_worship': st, e = 'stone', 9
        elif z: st = R.choice(z['s']); e = R.choice(z['h'] if a > z.get('a', 500) else z.get('low', z['h']))
        elif main and a > 160: st = R.choice(['stone', 'panel', 'glass', 'stone', 'panel', 'glass', 'sandy', 'dark']); e = R.choice([11, 11, 14, 14, 18, 18, 21, 25] if a > 420 else [8, 11, 11, 14])   # real fronts are mostly 3 to 6 floors, so the towers stand free
        elif typ in ('commercial', 'apartments', 'hospital', 'office', 'retail', 'hotel') or a > 900: st = R.choice(['stone', 'sandy', 'panel']); e = R.choice([8, 11, 11, 14, 14, 18])
        elif typ in ('warehouse', 'industrial', 'hangar', 'garage', 'garages'): st = 'sandy'; e = R.choice([6.5, 7.5, 8])
        elif typ == 'residential': st = R.choice(['sandy', 'villa', 'stone']); e = R.choice([10.5, 13.5, 14])
        else: st = 'villa'; e = R.choice([7.5, 8.2, 9, 10.5])
        if a < 40 and not h: e = min(e, 4.5)
        if h and i not in known:
            if h > 60: st = 'glass'
            elif h >= 30: st = 'panel' if not z else st
        rk = min((big[j]['rank'] for j in T.query(g, predicate='dwithin', distance=32)), default=9) if b['near'] else 9
        W.bl.append(dict(g=g, h=float(h or e), s=st, t=int(bool(h)), n=int(b['near']), v=R.randrange(1000), i=i, tg=t, main=main, rk=rk, shop=0, c=c))

def shops(W):
    """a straight front towards the street for every shop on the map; more, marked e = 1 (estimated), on the shop streets"""
    N = W.net; near = [b for b in W.bl if b['n']]; T = STRtree([b['g'] for b in near]); road = W.road; W.shops = []; shapely.prepare(road); used = collections.defaultdict(list); pc = W.play.buffer(40); shapely.prepare(pc)
    majors = STRtree([c['P'].g for c in N.C if not c['minor'] and c['k'] != 'motorway']); mg = [c for c in N.C if not c['minor'] and c['k'] != 'motorway']
    def fronts(b):
        if 'fr' in b: return b['fr']
        g = orient(b['g'].simplify(.5), 1); c = list(g.exterior.coords); b['fr'] = []
        for p, q in zip(c, c[1:]):
            l = math.dist(p, q)
            if l < 5.5: continue
            nx, ny = (q[1] - p[1]) / l, -(q[0] - p[0]) / l; m = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); d = next((s for s in range(2, 40, 2) if shapely.contains_xy(road, m[0] + nx * s, m[1] + ny * s)), None)
            if d is None: continue
            ray = LineString([(m[0] + nx * .4, m[1] + ny * .4), (m[0] + nx * min(d, 5), m[1] + ny * min(d, 5))])
            if any(near[j] is not b for j in T.query(ray, predicate='intersects')): continue
            j = majors.query(Point(m), predicate='dwithin', distance=d + 16); b['fr'].append(dict(p=p, q=q, l=l, a=math.atan2(ny, nx), d=d, big=min((mg[k]['rank'] for k in j), default=9)))
        return b['fr']
    def place(b, f, s, w, kind, est):
        w = min(w, f['l'] - 1); s = min(max(s, w / 2 + .5), f['l'] - w / 2 - .5); k = (b['i'], round(f['a'], 3), round(f['p'][0]))
        if w < 4 or any(abs(s - u) < (w + v) / 2 + .3 for u, v in used[k]): return False
        used[k].append((s, w)); t = s / f['l']; x, y = f['p'][0] + (f['q'][0] - f['p'][0]) * t, f['p'][1] + (f['q'][1] - f['p'][1]) * t
        if not shapely.contains_xy(pc, x, y): return False
        ca, sa = math.cos(f['a']), math.sin(f['a']); room = lambda d: not W.way[0].meets(slab(x + ca * d / 2, y + sa * d / 2, f['a'], d, w + .2))    # tables, tyres and crates stand up to 2.8 m before a front
        if not room(2.9) and kind == 'cafe': kind = 'market'
        if not room(1.75): return False
        W.shops.append(dict(x=x, y=y, a=f['a'], w=w, kind=kind, B=b, est=est)); b['shop'] = 1; return True
    poi = [(N.xy[n], t) for n, t in N.nt.items() if n in N.xy and kind_of(t)]
    for e in N.way.values():
        t = e.get('tags', {})
        if kind_of(t) and len(e['nodes']) > 3:
            p = [N.xy[n] for n in e['nodes'] if n in N.xy]
            if len(p) > 3: c = Polygon(p).buffer(0).centroid; (poi.append(((c.x, c.y), t)) if not c.is_empty else None)
    W.real = 0
    for (x, y), t in poi:
        j = T.query(Point(x, y), predicate='dwithin', distance=14)
        if not len(j): continue
        b = min((near[k] for k in j), key=lambda b: b['g'].distance(Point(x, y))); fr = fronts(b)
        if not fr: continue
        f = min(fr, key=lambda f: LineString([f['p'], f['q']]).distance(Point(x, y)) + f['big'] * 1.5); s = LineString([f['p'], f['q']]).project(Point(x, y)); k = kind_of(t); W.real += place(b, f, s, {'market': 14 if t.get('shop') == 'supermarket' else 8, 'cafe': 9}.get(k, 8), k, 0)
    mix = W.cfg.get('shops', dict(share=.4, kinds=['cafe', 'market', 'cafe', 'market']))
    for b in near:                                                   # plausible shops, only on streets that have some
        if b['h'] > 60 or b['g'].area < 90 or b['s'] in ('podium',) or b['tg'].get('building') == 'mosque' or b['tg'].get('amenity') in ('place_of_worship', 'school', 'hospital'): continue
        R = rnd('shop', b['i']); fr = [f for f in fronts(b) if f['big'] <= mix.get('rank', 4) and f['d'] < 26]
        if not fr or R.random() > mix['share']: continue
        f = max(fr, key=lambda f: f['l']); s = R.uniform(1, 3)
        for _ in range(mix.get('row', 3)):
            w = R.choice([6.5, 7.5, 9]); 
            if s + w > f['l'] - .5: break
            if R.random() < .75: place(b, f, s + w / 2, w, R.choice(mix['kinds']), 1)
            s += w + .6

def yards(W, sp, clear):
    """yards, squares and car parks that no street lamp reaches: tall masts on a grid of 30 m, beside the lanes and 1.5 m from every wall"""
    W.yard = 0
    if W.cfg.get('dark') or not W.cfg.get('yards'): return              # only where the open ground itself is driven on; elsewhere it would light every back yard
    r = 4.; x0, y0, x1, y1 = W.play.bounds; w, h = int((x1 - x0) / r) + 1, int((y1 - y0) / r) + 1; P = lambda c: [((x - x0) / r, (y1 - y) / r) for x, y, *_ in c]
    def mask(g):
        im = Image.new('1', (w, h)); d = ImageDraw.Draw(im)
        for p in sorted(g, key=lambda p: -Polygon(p.exterior).area):
            if len(p.exterior.coords) > 3: d.polygon(P(p.exterior.coords), fill=1); [d.polygon(P(q.coords), fill=0) for q in p.interiors]
        return np.array(im)
    solid = [b['g'] for b in W.bl if b['n']] + [p for v in W.lmpoly.values() for _, g in v for p in polys(g)]; raised = polys(W.raised); lots = polys(W.lots.intersection(W.play)) if not W.lots.is_empty else []
    paved = (mask(polys(W.road)) | mask(W.walk) | mask(W.pave)) & mask([W.play]) & ~mask(solid) & ~mask(polys(W.open)); G = np.zeros((h, w), np.float32)
    def shine(x, y, a, kind):                                        # the same light as in build.Ground
        R, f = (18, .8) if kind == 0 else (27, 1.); o = 0 if kind == 2 else 2.5; u, v = (x - math.sin(a) * o - x0) / r, (y1 - y - math.cos(a) * o) / r; k = int(R / r) + 1; a0, a1, b0, b1 = max(0, int(u) - k), min(w, int(u) + k + 1), max(0, int(v) - k), min(h, int(v) + k + 1)
        if a0 < a1 and b0 < b1: yy, xx = np.mgrid[b0:b1, a0:a1]; G[b0:b1, a0:a1] += f * np.clip(1 - ((xx + .5 - u) ** 2 + (yy + .5 - v) ** 2) * r * r / (R * R), 0, 1) ** 2
    for q in W.lamps:
        if len(q) < 5: shine(*q[:4])
    ground = unary_union(W.walk + W.pave + lots); shapely.prepare(ground); LT = STRtree([LineString(l['q']) for l in W.lanes if not l['layer']] + [g['g'] for g in W.G if g['r'].get('flat')] or [Point(0, 0)]); no = W.under.buffer(1).union(W.bank.buffer(1)); shapely.prepare(no)
    WT = STRtree(landmarks.posts(W.marks) + W.walls + [LineString(W.play.exterior.coords)]); kind = min(2, W.cfg.get('lamp', 2))
    def mast(x, y):
        p = Point(x, y)
        if not shapely.contains_xy(ground, x, y) or shapely.contains_xy(no, x, y) or not clear(x, y, 1.6) or not sp.free(x, y, 2.2) or len(WT.query(p, predicate='dwithin', distance=1.6)) or len(LT.query(p, predicate='dwithin', distance=3.4)): return False
        sp.add(x, y); shine(x, y, 0, kind); W.lamps.append([r2(x), r2(y), 0, kind]); W.yard += 1; return True
    dark = lambda x, y: paved[j, i] and G[j, i] < .15 if 0 <= (i := int((x - x0) / r)) < w and 0 <= (j := int((y1 - y) / r)) < h else False
    near = [(0, 0)] + [(math.cos(a) * d, math.sin(a) * d) for d in (3, 6, 9, 12) for a in np.arange(0, 6.28, 6.28 / (6 + d))]
    for y in np.arange(y0 + 15, y1, 30.):
        for x in np.arange(x0 + 15, x1, 30.):
            if dark(x, y): any(mast(x + u, y + v) for u, v in near)
    far = [(math.cos(a) * d, math.sin(a) * d) for d in range(2, 21, 3) for a in np.arange(0, 6.28, 6.28 / (6 + d))]
    for j, i in zip(*np.nonzero(paved & (G < .15))):                 # what is left in corners behind houses
        if G[j, i] < .15 and paved[max(0, j - 1):j + 2, max(0, i - 1):i + 2].all(): any(mast(x0 + (i + .5) * r + u, y1 - (j + .5) * r + v) for u, v in far)

def green(W):
    """what stands beside the roads"""
    N = W.net; W.trees, W.palms, W.lamps, W.cars, W.median = [], [], [], [], []; sp = Grid(12); show = W.show; raised = tiled(W.raised, lambda g: g.buffer(-.5, quad_segs=2))
    # crowns are up to 3.2 m wide: nothing grows under or beside a flyover, on the slab over a cut or at its walls; lamps need less room
    rail = getattr(W, 'railzone', Polygon()); no = unary_union([W.overp.buffer(4.6), W.under.buffer(2.7), W.cover.buffer(1), W.bank.buffer(2.7), rail.buffer(3)]); room = raised.difference(unary_union([W.overp.buffer(1.5), W.under.buffer(.6), rail.buffer(1)])); shapely.prepare(raised); shapely.prepare(no); shapely.prepare(room)
    solid = [b['g'] for b in W.bl if b['n']] + [g for v in W.lmpoly.values() for _, g in v]; BT = STRtree(solid); mb = [g['buf'] for g in W.G if g['r']['minor']]; MT = STRtree(mb); lots = W.lots; shapely.prepare(lots)
    clear = lambda x, y, d: not len(BT.query(Point(x, y), predicate='dwithin', distance=d)); off = lambda x, y, d: not len(MT.query(Point(x, y), predicate='dwithin', distance=d)); way = W.way[0]; on = lambda x, y: shapely.contains_xy(raised, x, y) and not shapely.contains_xy(no, x, y) and not way.near(x, y, .7)
    big = [c for c in N.C if not c['minor'] and not c['link'] and c['one']]; CT = STRtree([c['P'].g for c in big]); bufs = [g['buf'] for g in W.G if g['r']['id'] < 0]; ex = unary_union(bufs).buffer(2) if bufs else Polygon(); shapely.prepare(ex)
    flat = lambda c, s: abs(float(N.z(c['i'], s))) < .02 and not any(d['c'] == c['i'] and d['a'] <= s <= d['b'] for d in W.D); dk = {d['c'] for d in W.D}
    for x, y, a in getattr(W, 'pierpts', ()): [sp.add(x + u, y + v) for u in (-1, 1) for v in (-1, 1)]
    for o in getattr(W, 'stations', ()):                             # nothing stands in or before a metro entrance
        for i in range(0, len(o['doors']), 3): x, y, a = o['doors'][i:i + 3]; [sp.add(x + math.cos(a) * u - math.sin(a) * v, y + math.sin(a) * u + math.cos(a) * v) for u in (-3, 0, 3, 6) for v in (-2.5, 0, 2.5)]
    # lamps come first, trees keep away from them. Every big road is lit all along, also between its junctions: twin lamps in a narrow median,
    # else single ones on the right side of each direction (research: tall lamps on the outer verge of King Fahd Road)
    MG = Grid(12); LG = Grid(24)
    def lamp(x, y, a, kind):
        if not shapely.contains_xy(show, x, y) or not shapely.contains_xy(room, x, y) or not sp.free(x, y, 3.2) or not clear(x, y, .7) or not off(x, y, 1.2) or way.near(x, y, .5): return False
        sp.add(x, y); LG.add(x, y); W.lamps.append([r2(x), r2(y), round(a, 3), min(kind, W.cfg.get('lamp', 2))]); return True   # lamp=0: only low lamps (Diriyah)
    for c in sorted((c for c in N.C if not c['minor'] or c['ar'] or c['en']), key=lambda c: (c['link'], c['rank'], c['i'])):
        P = c['P']; s = 8.; kd = 0 if c['minor'] else 1
        while s < P.L - 3:
            ok = False
            for ds in (0, 4, -4, 8, -8, 12, -12, 16, -16):
                t = s + ds
                if not 1 < t < P.L - 1: continue
                p = P.at(np.array([t]))[0]; h = float(P.head(t)); L = (-math.sin(h), math.cos(h)); w = N.part(c, t)['w']; z = float(N.z(c['i'], t))
                if not shapely.contains_xy(show, *p) or z > .5: ok = True; break
                if not c['one']:
                    a = lamp(p[0] - L[0] * (w / 2 + 1.2), p[1] - L[1] * (w / 2 + 1.2), h, kd); b = (w > 9 or not a) and lamp(p[0] + L[0] * (w / 2 + 1.2), p[1] + L[1] * (w / 2 + 1.2), h + math.pi, kd); ok = a or b
                else:
                    if c['k'] != 'motorway' and not c['link'] and not c['minor']:
                        for j in CT.query(Point(p), predicate='dwithin', distance=30):
                            o = big[j]
                            if o is c or abs(o['rank'] - c['rank']) > 1: continue
                            so = float(o['P'].g.project(Point(p))); q = o['P'].at(np.array([so]))[0]; d = (q[0] - p[0]) * L[0] + (q[1] - p[1]) * L[1]; g = d - (w + N.part(o, so)['w']) / 2
                            if not 1.6 < g < 9 or math.cos(float(o['P'].head(so)) - h) > -.8: continue
                            m = (p[0] + L[0] * (w + g) / 2, p[1] + L[1] * (w + g) / 2)
                            if not MG.free(*m, 24): ok = True; break
                            if lamp(*m, h, 2): MG.add(*m); ok = True; break
                    ok = ok or lamp(p[0] - L[0] * (w / 2 + 1.2), p[1] - L[1] * (w / 2 + 1.2), h, kd)
                if ok: break
            if not ok and c['one']:                                  # no room on the right: the left edge
                for ds in (0, 5, -5, 10, -10, 15, -15):
                    t = min(P.L - 1, max(1, s + ds)); p = P.at(np.array([t]))[0]; h = float(P.head(t)); w = N.part(c, t)['w']
                    if lamp(p[0] - math.sin(h) * (w / 2 + 1), p[1] + math.cos(h) * (w / 2 + 1), h + math.pi, kd): break
            s += 38
    # car parks have tall twin masts of their own
    lane = STRtree([LineString(l['q']) for l in W.lanes] or [Point(0, 0)])
    for p in polys(lots):
        if p.area < 1500 or not p.intersects(W.play) or W.cfg.get('dark'): continue
        q = list(p.minimum_rotated_rectangle.exterior.coords); e = max(zip(q, q[1:]), key=lambda s: math.dist(*s)); a = math.atan2(e[1][1] - e[0][1], e[1][0] - e[0][0]); ca, sa = math.cos(a), math.sin(a); c = p.centroid; inn = p.buffer(-3); R = math.sqrt(p.minimum_rotated_rectangle.area) + math.dist(*e); step = W.cfg.get('mast', 44)
        for u in np.arange(-round(R / step) * step, R, step):
            for v in np.arange(-round(R / step) * step, R, step):
                x, y = c.x + u * ca - v * sa, c.y + u * sa + v * ca
                if inn.contains(Point(x, y)) and clear(x, y, 2) and LG.free(x, y, 24) and not len(lane.query(Point(x, y), predicate='dwithin', distance=2.8)): sp.add(x, y); LG.add(x, y); W.lamps.append([r2(x), r2(y), round(a, 3), 2])
    # what is still dark on a named street or under traffic gets a tall mast at the nearest corner (wide crossings)
    W.masts = 0; pl = W.play; shapely.prepare(pl)
    for g in [LineString(np.asarray(r['p']).reshape(-1, 2)) for r in W.roads if not r['layer']] + [LineString(l['q']) for l in W.lanes if not l['layer']]:
        for x, y in shapely.get_coordinates(g.interpolate(np.arange(0, g.length + 5, 10.))):
            if not LG.free(x, y, 40) or not shapely.contains_xy(pl, x, y): continue
            if any(lamp(x + math.cos(a) * d, y + math.sin(a) * d, a + math.pi / 2, 2) for d in range(5, 40, 3) for a in np.arange(0, 6.28, 6.28 / max(8, d))): W.masts += 1
    yards(W, sp, clear)
    done = set(); core = W.show
    for c in sorted(big, key=lambda c: (c['rank'], c['i'])):
        P = c['P']; moto = c['k'] == 'motorway'; palm = moto or rnd(c['en']).random() < W.cfg.get('palm', .55); st = 9.0 if moto else 8.0; S = np.arange(4, P.L, st); n = 0; med = []
        for s, p in zip(S, P.at(S)):
            if not shapely.contains_xy(show, *p) or (c['i'] in dk and not flat(c, s)): continue
            h = float(P.head(s)); w = N.part(c, s)['w']; L = (-math.sin(h), math.cos(h)); best = None
            for j in CT.query(Point(p), predicate='dwithin', distance=46):   # the other direction, on the left
                o = big[j]
                if o is c or abs(o['rank'] - c['rank']) > 1: continue
                so, _ = o['P'].proj([p]); q = o['P'].at(so[0]); d = (q[0] - p[0]) * L[0] + (q[1] - p[1]) * L[1]
                if d > 6 and math.cos(float(o['P'].head(so[0])) - h) < -.8 and (best is None or d < best[0]): best = (d, o, float(so[0]), q)
            if best:
                d, o, so, q = best; wo = N.part(o, so)['w']; gap = d - (w + wo) / 2; mid = w / 2 + gap / 2; m = (p[0] + L[0] * mid, p[1] + L[1] * mid)
                if gap < 24 and (o['i'], c['i']) not in done and (o['i'] not in dk or flat(o, so)):
                    if moto and not shapely.contains_xy(ex, *m): med.append((s, gap, w))
                    if gap > 1.9 and on(*m) and sp.free(*m, 7):
                        sp.add(*m); n += 1
                        (W.palms if palm else W.trees).append([r2(m[0]), r2(m[1])])
            # the right side
            for sg in ((-1,) if best or moto else (-1, 1)):
                o = w / 2 + 1.7; x, y = p[0] - L[0] * -sg * o, p[1] - L[1] * -sg * o
                if not on(x, y) or not sp.free(x, y, 9) or not clear(x, y, 2.6) or not off(x, y, 2.4): continue
                sp.add(x, y)
                if moto: (W.palms.append([r2(x), r2(y)]) if n % 3 == 0 else None)
                else: (W.palms if palm and len(W.palms) % 3 else W.trees).append([r2(x), r2(y)])
        for u in {o['i'] for o in big if o is not c}: done.add((c['i'], u))
        # concrete barriers on both edges of the motorway median, one line where it is narrow
        for (s, g, w), (s2, g2, _) in zip(med, med[1:]):
            if s2 - s > st + .5 or not flat(c, s) or not flat(c, s2): continue
            for lat in ((lambda g: w / 2 + .5), (lambda g: w / 2 + g - .5)) if min(g, g2) > 2.4 else ((lambda g: w / 2 + g / 2),):
                a, b = P.off(np.array([s, s2]), np.array([lat(g), lat(g2)])); m = (a + b) / 2
                if abs(g2 - g) < 3 and not shapely.intersects_xy(ex, *m) and not way.meets(slab(*m, math.atan2(b[1] - a[1], b[0] - a[0]), math.dist(a, b), .9)): W.median.append((m[0], m[1], math.atan2(b[1] - a[1], b[0] - a[0]), float(math.dist(a, b))))
    for d in W.D:                                                    # lamps on the flyovers stand on the parapet
        c = N.C[d['c']]
        if d['lay'] < 0 or c['minor'] or c['link']: continue
        for s in np.arange(d['a'] + 12, d['b'], 40.):
            z = float(np.interp(s, d['S'], d['z'])); p = d['P'].off(np.array([s]), .1 - float(np.interp(s, d['S'], d['w'])) / 2)[0]
            if z > .8 and not W.way[1].near(*p, .3): W.lamps.append([r2(p[0]), r2(p[1]), round(float(d['P'].head(s)), 3), 1, 1, r2(z)])
    # a parked car: room for the longest and widest one that js/life.js may put there
    HD = W.hard; CG = collections.defaultdict(list); W.nopark = collections.Counter()
    PT = STRtree([Point(x, y).buffer(.35) for v in (W.trees, W.palms, [l for l in W.lamps if len(l) < 5]) for x, y, *_ in v] + [Point(x + math.sin(a) * (w / 2 + 1.1), y - math.cos(a) * (w / 2 + 1.1)).buffer(.3) for x, y, a, w, *_ in W.signs] + [Point(l['x'] + math.cos(l['a']) * 1.2, l['y'] + math.sin(l['a']) * 1.2).buffer(.3) for l in W.lights] + [slab(s['x'] + math.cos(s['a']) * 1.4, s['y'] + math.sin(s['a']) * 1.4, s['a'], 2.9, s['w']) for s in W.shops] or [Point(9e9, 9e9)])
    def stands(x, y, a):
        g = slab(x, y, a, 6.1, 2.24, -.05); u0, v0 = int(x // 8), int(y // 8); why = None
        if way.meets(g): why = 'in the way of cars'
        elif any(HD.z0[j] < 2 for j in HD.t.query(g, predicate='intersects')): why = 'in something solid'
        elif len(BT.query(g, predicate='intersects')) or len(PT.query(g, predicate='intersects')): why = 'in a house or pole'
        elif any(g.intersects(o) for u in (-1, 0, 1) for v in (-1, 0, 1) for o in CG[(u0 + u, v0 + v)]): why = 'on each other'
        if why: W.nopark[why] += 1; return False
        CG[(u0, v0)].append(g); return True
    # small streets: parked cars and lamps
    for r in N.R.values():
        if r['k'] not in ('residential', 'unclassified', 'living_street') or not r['g'].intersects(show): continue
        R = rnd('cars', r['id']); P = r['P']; jb = [g['buf'] for g in W.G if False]; S = np.arange(7, P.L - 5, 6.6)
        if not len(S): continue
        ends = [N.xy[n] for n in r['nd'] if n in N.joint]
        for i, (s, p) in enumerate(zip(S, P.at(S))):
            h = float(P.head(s))
            if any(math.dist(p, e) < 13 for e in ends) or not shapely.contains_xy(show, *p): continue
            for sg in (-1, 1):
                o = r['w'] / 2 - 1.15; x, y = p[0] - math.sin(h) * o * sg, p[1] + math.cos(h) * o * sg
                if not r.get('lay') and R.random() < W.cfg.get('parked', .42) and sp.free(x, y, 5.6):
                    a = h + (0 if sg < 0 else math.pi) + R.uniform(-.03, .03); k = R.randrange(7)
                    if stands(x, y, a): sp.add(x, y); W.cars.append([r2(x), r2(y), round(a, 3), k])
                o = r['w'] / 2 + .9; x, y = p[0] - math.sin(h) * o * sg, p[1] + math.cos(h) * o * sg
                if sg > 0 and i % 5 == 2 and shapely.contains_xy(room, x, y) and clear(x, y, .4) and sp.free(x, y, 2) and LG.free(x, y, 24): sp.add(x, y); W.lamps.append([r2(x), r2(y), round(h + math.pi, 3), 0])
    # car parks and forecourts
    cnt = collections.Counter(); cell = lambda x, y: (int(x // 400), int(y // 400)); cg = Grid(6)
    for x in W.cars: cg.add(x[0], x[1]); cnt[cell(x[0], x[1])] += 1
    def park(x, y, a, R):
        if cnt[cell(x, y)] >= W.cfg.get('cars', 150) or not cg.free(x, y, 2.65) or not sp.free(x, y, 3) or not clear(x, y, 2.3): return
        a += (math.pi if R.random() < .3 else 0) + R.uniform(-.04, .04); k = R.randrange(7)
        if stands(x, y, a): cg.add(x, y); cnt[cell(x, y)] += 1; W.cars.append([r2(x), r2(y), round(a, 3), k])
    for p in polys(lots):
        q = list(p.minimum_rotated_rectangle.exterior.coords); e = max(zip(q, q[1:]), key=lambda s: math.dist(*s)); L = math.dist(*e); ux, uy = (e[1][0] - e[0][0]) / L, (e[1][1] - e[0][1]) / L; H = p.minimum_rotated_rectangle.area / L; c = p.centroid; inn = p.buffer(-2.4); shapely.prepare(inn); R = rnd('lot', round(c.x), round(c.y)); v = -H / 2 + 3.2; k = 0
        while v < H / 2 - 2.6:
            for u in np.arange(-L / 2 + 2, L / 2 - 2, 2.75):
                x, y = c.x + ux * u - uy * v, c.y + uy * u + ux * v
                if R.random() < .5 and shapely.contains_xy(inn, x, y) and off(x, y, 2.6): park(x, y, math.atan2(uy, ux) + math.pi / 2, R)
            v += 6.2 if k % 2 else 11.6; k += 1                      # two rows nose to nose: the longest car is 5.9 m
    for s in W.shops:
        R = rnd('front', round(s['x'])); c, d = math.cos(s['a']), math.sin(s['a'])
        for u in np.arange(-s['w'] / 2 + 1.4, s['w'] / 2, 2.85):
            for o in (8.0,):
                x, y = s['x'] + c * o - d * u, s['y'] + d * o + c * u
                if R.random() < .45 and on(x, y) and shapely.contains_xy(raised, x + c * 2.6, y + d * 2.6): park(x, y, s['a'] + math.pi, R)
    R = rnd('grove')
    for q in W.groves:                                               # date palms in rows that are not quite straight
        for p in polys(q.intersection(show)):
            x0, y0, x1, y1 = p.bounds; shapely.prepare(p)
            for u in np.arange(x0, x1, 8.6):
                for v in np.arange(y0, y1, 8.6):
                    x, y = u + R.uniform(-2.2, 2.2), v + R.uniform(-2.2, 2.2)
                    if R.random() < .85 and shapely.contains_xy(p, x, y) and on(x, y) and sp.free(x, y, 5.5) and clear(x, y, 2.6) and off(x, y, 2.4): sp.add(x, y); (W.palms if R.random() < .9 else W.trees).append([r2(x), r2(y)])
    # lawns
    R = rnd('lawn')
    for g in W.soil:
        if g.area > 500:
            x0, y0, x1, y1 = g.bounds; q = g.buffer(-2); shapely.prepare(q)
            for _ in range(int(min(400, g.area / 60))):
                x, y = R.uniform(x0, x1), R.uniform(y0, y1)
                if not q.is_empty and shapely.contains_xy(q, x, y) and not shapely.contains_xy(no, x, y) and sp.free(x, y, 9) and clear(x, y, 3) and off(x, y, 2): sp.add(x, y); (W.palms if R.random() < .5 else W.trees).append([r2(x), r2(y)])
    def trimmed(g): w = way.under(g); return g.difference(unary_union([q.buffer(.25) for q in w])) if len(w) else g      # no hedge where a car cuts the corner
    W.hedge = [p for g in W.soil if g.area < 3000 and g.area / g.length < 4 for q in polys(g.buffer(-.45).simplify(.1)) for p in polys(trimmed(q)) if p.area > 6]
    # lines that people can walk on: the pavement behind the row of trees and lamps; not on a narrow median, not through what stands there
    W.walks = []; pl = W.play.buffer(20); shapely.prepare(pl); thin = {id(g) for g in W.thin}; low = [HD.g[k].buffer(.7 if HD.name[k] == 'metro door' else .45) for k in range(len(HD.g)) if HD.name[k] not in ('hole', 'deck') and HD.z0[k] < 2] + [g.buffer(.45) for g in solid]
    low += [Point(x, y).buffer(r + .4, quad_segs=2) for v, r in ((W.trees, .13), (W.palms, .27), ([l for l in W.lamps if len(l) < 5], .17)) for x, y, *_ in v] + [slab(x, y, a, 6.1, 2.2).buffer(.35) for x, y, a, _ in W.cars] + [slab(s['x'] + math.cos(s['a']) * 1.4, s['y'] + math.sin(s['a']) * 1.4, s['a'], 2.8, s['w']).buffer(.35) for s in W.shops] + [g.buffer(.35) for g in W.hedge]
    low += [Point(l['x'] + math.cos(l['a']) * 1.2, l['y'] + math.sin(l['a']) * 1.2).buffer(.6) for l in W.lights] + [Point(x + math.sin(a) * (w / 2 + 1.1), y - math.cos(a) * (w / 2 + 1.1)).buffer(.6) for x, y, a, w, *_ in W.signs]; LT = STRtree(low or [Point(9e9, 9e9)])
    for b in W.blocks:
        if b.area < 250 or id(b) in thin or not pl.intersects(b): continue
        for p in polys(b.buffer(-2.6, quad_segs=2)):
            if p.length < 40: continue
            g = LineString(p.exterior.simplify(.15).coords).intersection(pl); j = LT.query(g, predicate='intersects'); g = g.difference(unary_union([low[k] for k in j])) if len(j) else g
            g = shapely.ops.linemerge(g) if g.geom_type == 'MultiLineString' else g; W.walks += [np.array(l.coords) for l in lines(g) if l.length > 14]
