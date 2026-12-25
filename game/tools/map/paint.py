"""Paint on the road, the lanes that traffic follows, traffic lights, overhead signs and street names."""
import collections, json, math, os, subprocess, tempfile
import numpy as np, shapely
from shapely.geometry import LineString, Polygon, Point
from shapely.ops import unary_union
from shapely.strtree import STRtree
from geo import *
from net import RANK

def runs(m):
    """index ranges [a, b] where m is true"""
    i = np.nonzero(m)[0]
    return [] if not len(i) else [(g[0], g[-1]) for g in np.split(i, np.nonzero(np.diff(i) > 1)[0] + 1)]
def inside(g, p): return np.zeros(len(p), bool) if g is None or g.is_empty else shapely.contains_xy(g, p[:, 0], p[:, 1])
def join(v): g = unary_union(v) if v else None; (g is not None) and shapely.prepare(g); return g
def flat3(q): return [r2(v) for p in q for v in p[:3]]

def pieces(W):
    """stretches of equal width on one layer: (chain, way, a, b, deck or None)"""
    N = W.net; out = []; dk = collections.defaultdict(list)
    for d in W.D: dk[d['c']].append(d)
    for c in N.C:
        if c['minor']: continue
        cut = sorted({0, round(c['P'].L, 3), *[round(v, 3) for d in dk[c['i']] for v in (d['a'], d['b'])]}); st = []
        for p in c['parts']:
            r = N.R[p['w']]
            if st and (st[-1][0]['n'], st[-1][0]['w'], st[-1][0]['lw'], st[-1][0]['one']) == (r['n'], r['w'], r['lw'], r['one']): st[-1][2] = p['b']
            else: st.append([r, p['a'], p['b']])
        for r, a, b in st:
            e = [a, *[v for v in cut if a + .2 < v < b - .2], b]
            for u, v in zip(e, e[1:]):
                m = (u + v) / 2; d = next((d for d in dk[c['i']] if d['a'] <= m <= d['b']), None); out.append((c, r, u, v, d))
    return out

def markings(W):
    N = W.net; W.dash, W.solid, W.wear, W.dash3, W.solid3, W.wear3, W.zebra = [], [], [], [], [], [], []; PC = W.pieces = pieces(W); bf = []
    for c, r, a, b, d in PC: bf.append(LineString(c['P'].cut(a, b)).buffer(r['w'] / 2, cap_style='flat'))
    T = STRtree(bf); mn = [g for g in W.G if g['r']['minor'] and g['r']['k'] != 'service' and not g['r'].get('flat')]; MT = STRtree([g['buf'] for g in mn]); show = W.show; shapely.prepare(show)
    for i, (c, r, a, b, d) in enumerate(PC):
        if not show.intersects(bf[i]): continue
        P = c['P']; lay = d['lay'] if d else 0; hard, soft = [], []
        for j in T.query(bf[i], predicate='intersects'):
            o, q = PC[j], bf[j]
            if o[0] is c or (o[4]['lay'] if o[4] else 0) != lay: continue
            mid = o[0]['P'].proj(P.at(np.linspace(a, b, 9)))[0]; k = int(np.argmin([math.dist(o[0]['P'].at(m), P.at(s)) for m, s in zip(mid, np.linspace(a, b, 9))])); ang = abs(math.sin(float(o[0]['P'].head(mid[k])) - float(P.head(np.linspace(a, b, 9)[k]))))
            soft.append(q)
            if ang > .5 and not (o[0]['link'] and not c['link'] and ang < .7): hard.append(q.buffer(2.2, join_style='mitre'))
            elif (o[0]['rank'], -o[1]['n'], o[0]['i']) < (c['rank'], -r['n'], c['i']): hard.append(q)
        ms = [] if d else [mn[j]['buf'].buffer(1.1) for j in MT.query(bf[i], predicate='intersects')]
        H = join(hard); E = join([q.buffer(.25) for q in soft] + ms); n = max(3, int((b - a) / .5) + 1); S = np.linspace(a, b, n); lw = r['lw']; k = r['n']
        brk = np.array(sorted({a, b, *(d['S'][(d['S'] > a) & (d['S'] < b)] if d else ()), *P.s[(P.s > a) & (P.s < b)]}))
        def put(o, u, v, two, three):
            s = np.r_[u, brk[(brk > u + .05) & (brk < v - .05)], v]; q = P.off(s, o)
            if d: three.append(flat3(np.c_[q, np.interp(s, d['S'], d['z'])]))
            else: l = LineString(q).simplify(.04); two.append(flatc(l.coords))
        vis = lambda q: inside(show, q)
        for e in range(1, k):
            o = (e - k / 2) * lw; q = P.off(S, o); ok = vis(q) & ~inside(H, q)
            for u, v in runs(ok):
                u, v = S[u], S[v]
                if not r['one'] and e * 2 == k:
                    if v - u > 4: put(o, u, v, W.solid, W.solid3)
                    continue
                s = math.ceil((u - .5) / 9) * 9 + 1.0
                while s + 3 < v:
                    if s > u: put(o, s, s + 3, W.dash, W.dash3)
                    s += 9
        for sg in (-1, 1):
            o = sg * (r['w'] / 2 - .42); q = P.off(S, o); ok = vis(q) & ~inside(E, q)
            for u, v in runs(ok):
                if S[v] - S[u] > 4: put(o, S[u], S[v], W.solid, W.solid3)
        for e in range(k):
            o = (e + .5 - k / 2) * lw; q = P.off(S, o)
            for u, v in runs(vis(q)):
                if S[v] - S[u] > 8: put(o, S[u], S[v], W.wear, W.wear3)
    # crossings that are on the map
    big = [c for c in N.C if not c['minor'] and c['k'] != 'motorway']
    for c in big:
        for n, s in zip(c['nd'], c['s']):
            t = N.nt.get(n, {})
            if t.get('highway') != 'crossing' or t.get('crossing') in ('unmarked', 'no') or t.get('crossing:markings') == 'no': continue
            if abs(N.z(c['i'], s)) > .02 or any(d['c'] == c['i'] and d['a'] <= s <= d['b'] for d in W.D): continue
            p = c['P'].at(s); r = N.part(c, s)
            if not show.contains(Point(p)): continue
            js = [q - s for m, q in zip(c['nd'], c['s']) if m in N.joint and any(j != c['i'] and not N.C[j]['minor'] for j, _ in N.joint[m]) and abs(q - s) < 32]; fwd = [q for q in js if q > 0]; back = [q for q in js if q <= 0]
            h = float(c['P'].head(s)); leave = back and not fwd; a = h if leave else h + math.pi          # where the traffic comes from; on the way out of a crossing there is no stop line
            W.zebra.append([r2(p[0] - 2.4 * math.cos(a)), r2(p[1] - 2.4 * math.sin(a)), round(math.atan2(math.sin(a), math.cos(a)), 4), r2(r['w'])] + ([1] if leave and r['one'] else [])); c.setdefault('zeb', []).append(s)

# ---------------------------------------------------------------- lanes
def traffic(W):
    """lanes run from junction to junction and stop before the crossing road; the game builds the turns between them"""
    N = W.net; cfg = W.cfg; inner = [Polygon([N.m(*q) for q in p]) for p in cfg.get('traffic_minor', [])]; zone = unary_union(inner) if inner else None
    use = lambda c: not c['minor'] or any(N.R[p['w']].get('lay') for p in c['parts']) or c['k'] == 'unclassified' or (zone is not None and c['k'] in ('residential', 'living_street', 'service') and c['P'].L > 60 and not all(N.R[p['w']]['tags'].get('service') in ('parking_aisle', 'driveway') for p in c['parts']) and zone.contains(c['P'].g.interpolate(.5, normalized=True)))
    CH = {c['i']: c for c in N.C if use(c) and c['P'].g.intersects(W.play)}; jn = {n: [q for q in v if q[0] in CH] for n, v in N.joint.items()}; jn = {n: v for n, v in jn.items() if len({q[0] for q in v}) > 1}
    E = []                                                           # directed edges: chain, from arc length to arc length (falling when against the way)
    for c in CH.values():
        cut = {0.0: c['nd'][0], c['P'].L: c['nd'][-1]}
        for n, s in zip(c['nd'], c['s']):
            if n in jn: cut[s] = n
        for p, q in zip(c['parts'], c['parts'][1:]):
            if N.R[p['w']]['n'] != N.R[q['w']]['n'] or N.R[p['w']]['one'] != N.R[q['w']]['one']: cut[p['b']] = min(zip(c['nd'], c['s']), key=lambda k: abs(k[1] - p['b']))[0]
        ks = sorted(cut); ks = [k for i, k in enumerate(ks) if i == 0 or k - ks[i - 1] > .05]
        for a, b in zip(ks, ks[1:]):
            r = N.part(c, (a + b) / 2); n = r['n'] or 1
            if r['one']: E.append(dict(c=c, r=r, a=a, b=b, u=cut[a], v=cut[b], d=1, n=n, off=[(n / 2 - i - .5) * r['lw'] for i in range(n)]))
            else:
                m = max(1, n // 2); lw = r['lw'] if n > 1 else max(2.9, min(3.5, (r['w'] - 4.2) / 2))   # small streets: beside the parked cars; 2.9 = two cars pass each other
                for d in (1, -1): E.append(dict(c=c, r=r, a=a if d > 0 else b, b=b if d > 0 else a, u=cut[a] if d > 0 else cut[b], v=cut[b] if d > 0 else cut[a], d=d, n=m, off=[-(i + .5) * lw * d for i in range(m)]))
    for e in E: e['L'] = abs(e['b'] - e['a'])
    hd = lambda e, s: float(e['c']['P'].head(s)) + (0 if e['d'] > 0 else math.pi)
    # short pieces inside a junction
    ang = lambda n: max([abs(math.sin(float(N.C[i]['P'].head(s)) - float(N.C[j]['P'].head(q)))) for i, s in jn.get(n, ()) for j, q in jn.get(n, ()) if i != j] or [0]); hot = {n for n in jn if ang(n) > .57}
    up = {}
    def find(n):
        while up.get(n, n) != n: n = up[n]
        return n
    for e in E:
        e['in'] = e['L'] < 34 and e['u'] in hot and e['v'] in hot and e['c']['k'] != 'motorway' and abs(N.z(e['c']['i'], (e['a'] + e['b']) / 2)) < .05
        if e['in']: up[find(e['u'])] = find(e['v'])
    for e in E: e['in'] = e['in'] or (e['L'] < 34 and find(e['u']) == find(e['v']) and e['u'] != e['v'])
    ins, outs, mids = (collections.defaultdict(list) for _ in range(3))
    for i, e in enumerate(E):
        if e['in']: mids[e['u']].append(e); continue
        outs[e['u']].append(i); ins[find(e['v'])].append(i)
    around = collections.defaultdict(list)
    for e in E: around[find(e['u'])].append((e, e['a'], 1)); around[find(e['v'])].append((e, e['b'], -1))
    # how far a lane stays back from the crossing road
    def trim(e, s, sg, K):
        z = float(N.z(e['c']['i'], s)); P = e['c']['P']; h = float(P.head(s)); oth = []
        for o, q, g in around[K]:
            if o['c'] is e['c']: continue
            x = abs(math.sin(float(o['c']['P'].head(q)) - h)); small = x < .57
            if small and not (e['c']['link'] and not o['c']['link']): continue
            if abs(float(N.z(o['c']['i'], q)) - z) > 1: continue
            oth.append(LineString(o['c']['P'].cut(min(o['a'], o['b']) - 5, max(o['a'], o['b']) + 5)).buffer(o['r']['w'] / 2 + (1.2 if small else 1.6), cap_style='flat'))
        if not oth: return 0
        g = join(oth); m = min(48, e['L'] * .42); t = np.arange(0, m, 1.); q = P.at(s + sg * e['d'] * t); w = inside(g, q); k = np.nonzero(w)[0]; return float(t[k[-1]]) + 1 if len(k) else 0
    for i, e in enumerate(E):
        if e['in']: continue
        e['t0'] = trim(e, e['a'], 1, find(e['u'])); e['t1'] = trim(e, e['b'], -1, find(e['v'])); z = [abs(e['b'] - s) for s in e['c'].get('zeb', ()) if 0 < (e['b'] - s) * e['d'] < 40 and (s - e['a']) * e['d'] > 4]
        if z and e['t1'] > 0 and max(z) < e['t1'] + 14: e['t1'] = min(max(z) + 4.6, e['L'] * .6)
    no, only = set(), {}
    for q in N.rel:
        t = q.get('tags', {}); k = t.get('restriction', '')
        if t.get('type') != 'restriction' or not k: continue
        f = [m['ref'] for m in q['members'] if m['role'] == 'from']; v = [m['ref'] for m in q['members'] if m['role'] == 'via' and m['type'] == 'node']; o = [m['ref'] for m in q['members'] if m['role'] == 'to']
        if f and v and o:
            if k.startswith('no_'): no.add((v[0], f[0], o[0]))
            elif k.startswith('only_'): only[(v[0], f[0])] = o[0]
    wid = lambda e, end: N.part(e['c'], e['b'] - .1 * e['d'] if end else e['a'] + .1 * e['d'])['id']
    def reach(e):
        out = []; todo = [(e, [e])]; seen = set()
        while todo:
            q, path = todo.pop(0); n = q['v']; w = wid(q, 1)
            for o in [E[i] for i in outs[n]] + mids[n]:
                x = wid(o, 0)
                if o is q or (o['c'] is q['c'] and o['d'] != q['d']) or (n, w, x) in no or only.get((n, w), x) != x: continue
                if o['in']:
                    if id(o) not in seen and len(path) < 6: seen.add(id(o)); todo.append((o, path + [o]))
                elif not any(o is k for k, _ in out): out.append((o, path))
        return out
    # lanes, cut where the road changes its layer
    dk = collections.defaultdict(list)
    for d in W.D: dk[d['c']].append(d)
    LN = W.lanes = []; first, last = {}, {}
    for i, e in enumerate(E):
        if e['in']: continue
        s0, s1 = e['a'] + e['t0'] * e['d'], e['b'] - e['t1'] * e['d']; c = e['c']; cu = sorted({v for d in dk[c['i']] for v in (d['a'], d['b']) if min(s0, s1) + 1 < v < max(s0, s1) - 1}, reverse=e['d'] < 0); ks = [s0, *cu, s1]; prev = None
        for a, b in zip(ks, ks[1:]):
            m = (a + b) / 2; D = next((d for d in dk[c['i']] if d['a'] <= m <= d['b']), None); row = []; n = max(2, int(abs(b - a) / 4) + 1); S = np.linspace(a, b, n)
            for o in e['off']:
                p = c['P'].off(S, o); row.append(len(LN)); LN.append(dict(q=p, z=np.interp(S, D['S'], D['z']) if D else None, v=int(e['r']['v']), layer=D['lay'] if D else 0, c=c['i'], e=i, next=[], light=-1, minor=c['minor']))
            if prev: [LN[x]['next'].append(y) for x, y in zip(prev, row)]
            else: first[i] = row
            prev = row
        last[i] = prev
    turnof = lambda e, f: angdiff(hd(f, f['a'] + f['t0'] * f['d']), hd(e, e['b'] - e['t1'] * e['d']))
    W.far = 0
    for i, e in enumerate(E):
        if e['in']: continue
        A = last[i]; hh = hd(e, e['b'] - e['t1'] * e['d']); nx, ny = -math.sin(hh), math.cos(hh); R = reach(e); st = [(o, turnof(e, o)) for o, _ in R]
        for o, th in st:
            j = next(k for k in outs[o['u']] if E[k] is o); B = first[j]; pair = set()
            if min(e['r']['id'], o['r']['id']) < 0 and abs(th) > .5: pair = {(x, min(x, len(B) - 1)) for x in range(len(A))}      # invented turnaround: every lane may turn
            elif abs(th) < .75:
                la = [LN[x]['q'][-1] @ (nx, ny) for x in A]; lb = [LN[y]['q'][0] @ (nx, ny) for y in B]; D = np.abs(np.subtract.outer(la, lb)); near = float(D.min())
                for x in range(len(A)):
                    y = int(D[x].argmin())
                    if D[x, y] < max(near + .6, 2.4): pair.add((x, y))
                for y in range(len(B)):
                    x = int(D[:, y].argmin())
                    if D[x, y] < max(near + .6, 5.5): pair.add((x, y))
            elif th < 0: pair = {(len(A) - 1, len(B) - 1)}
            elif abs(th) > 2.5: pair = {(0, 0)}
            else: pair = {(0, 0)} | ({(1, 1)} if len(A) > 3 and len(B) > 1 else set())
            for x, y in pair:
                g = math.dist(LN[A[x]]['q'][-1], LN[B[y]]['q'][0])
                if g > 88: W.far += 1; continue
                LN[A[x]]['next'].append(B[y])
    # traffic lights
    W.lights = []; sig = [N.xy[n] for n, t in N.nt.items() if n in N.xy and (t.get('highway') == 'traffic_signals' or t.get('crossing') == 'traffic_signals')]; done = {}
    for x, y in sig:
        best = min(((math.dist(N.xy[n], (x, y)), n) for n in hot), default=(99, 0))
        if best[0] < 34: done.setdefault(find(best[1]), []).append((x, y))
    for k, K in enumerate(sorted(done)):
        ap = [i for i in ins[K] if E[i]['t1'] > 2 and not E[i]['c']['link'] and any(LN[x]['next'] for x in last[i])]; ap.sort(key=lambda i: hd(E[i], E[i]['b']))
        if len(ap) < 2: continue
        gr = []                                                      # opposite directions of one road take the same turn when neither may turn left across the other; else each approach has its own
        for i in ap: gr.append(i)
        for ph, i in enumerate(gr):
            e = E[i]; s = e['b'] - e['t1'] * e['d']; h = hd(e, s); w = min(o * e['d'] for o in e['off']) - e['r']['lw'] / 2 - 1.1; p = e['c']['P'].at(s); q = (p[0] - math.sin(h) * w, p[1] + math.cos(h) * w)
            for x in last[i]: LN[x]['light'] = len(W.lights)
            W.lights.append(dict(x=r2(q[0]), y=r2(q[1]), a=round(math.atan2(math.sin(h), math.cos(h)), 4), cross=k, phase=ph))
    fit(W); loosen(W)

def beside(Q, layer):
    """for every lane: the lanes that run beside it near its end, so that cars can change over before it stops (same rule as js/traffic.js)"""
    G = [LineString(q) for q in Q]; T = STRtree(G); out = []
    for i, g in enumerate(G):
        o = []; out.append(o)
        if g.length < 80: continue
        p, e = shapely.get_coordinates(shapely.line_interpolate_point(g, [g.length - 50, g.length - 45])); d = (e - p) / math.dist(p, e)
        for j in T.query(Point(p), predicate='dwithin', distance=4.6):
            if j == i or layer[i] != layer[j] or G[j].length < 80 or G[j].distance(Point(p)) < 2.6: continue
            s = G[j].project(Point(p)); a, b = shapely.get_coordinates(shapely.line_interpolate_point(G[j], [max(0, s - 1), min(G[j].length, s + 1)]))
            if (b - a) @ d / max(1e-6, math.dist(a, b)) > .98: o.append((int(j), G[j].length - s > 70))
    return out

def settle(E, live):
    """takes away what leads nowhere; a lane without a way on stays when cars can change to the lane beside it"""
    go = True; bs = beside([e['q'] for e in E], [e['layer'] for e in E]); on = [any(live[j] for j in e['next']) for e in E]
    while go:
        go = False
        for i, e in enumerate(E):
            if not live[i] or any(live[j] for j in e['next']): continue
            if on[i]: on[i] = False; go = True
            if not any(live[j] and (far or on[j]) for j, far in bs[i]): live[i] = False; go = True
    return live

def fit(W):
    """keeps what lies inside the playing area and drops lanes that lead nowhere"""
    LN = W.lanes; inn = W.play.buffer(-4); shapely.prepare(inn); new = []; first, last = {}, {}
    for i, l in enumerate(LN):
        q = l['q']; d = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; m = max(2, int(d[-1] / 1.5) + 1); s = np.linspace(0, d[-1], m); x = np.c_[np.interp(s, d, q[:, 0]), np.interp(s, d, q[:, 1])]; ok = inside(inn, x)
        for a, b in runs(ok):
            whole = (a == 0, b == m - 1)
            if s[b] - s[a] < (1 if whole[0] and whole[1] else 9): continue
            k = np.r_[s[a], d[(d > s[a] + .05) & (d < s[b] - .05)], s[b]]; g = np.c_[np.interp(k, d, q[:, 0]), np.interp(k, d, q[:, 1])]; e = dict(l, q=g, z=None if l['z'] is None else np.interp(k, d, l['z']), old=l['next'] if whole[1] else [], light=l['light'] if whole[1] else -1)
            if whole[0]: first[i] = len(new)
            new.append(e)
    for e in new: e['next'] = [first[j] for j in dict.fromkeys(e['old']) if j in first]
    for b in W.cfg.get('bulbs', []):                                 # the round turning places at closed ends
        x, y, h = b['bulb']; d = np.array([math.cos(h), math.sin(h)]); n = np.array([-d[1], d[0]]); a, z = [], []
        for i, e in enumerate(new):
            u, v = (e['q'] - (x, y)) @ d, (e['q'] - (x, y)) @ n; k = np.abs(u) < 40
            if e['layer'] or not k.any() or np.abs(v[k]).min() > b['w'] / 2: continue
            t = e['q'][-1] - e['q'][0]; c = (t @ d) / max(1e-6, math.hypot(*t))
            if abs(c) < .9: continue
            g = LineString(e['q']); r = np.arange(0, g.length, .5); uu = (shapely.get_coordinates(g.interpolate(r)) - (x, y)) @ d; ok = np.nonzero(uu < -15)[0]
            if not len(ok): e['next'] = []; e['q'] = e['q'][:1].repeat(2, 0); continue        # behind the turning place: nothing drives there
            e['q'] = np.array(shapely.ops.substring(g, float(r[ok[0]]), float(r[ok[-1]])).coords); p = e['q'][-1 if c > 0 else 0]; (a if c > 0 else z).append((abs(float((p - (x, y)) @ n)), i, p))
            if c > 0: e['next'] = []
        if not a or not z: continue
        _, i, p = max(a, key=lambda q: q[0]); _, j, q = max(z, key=lambda q: q[0]); t = np.linspace(-math.pi / 2, math.pi / 2, 15); k = np.linspace(0, 1, 9)[1:-1]; s = k * k * (3 - 2 * k); at = lambda u, v: np.c_[x + u * d[0] + v * n[0], y + u * d[1] + v * n[1]]; loc = lambda p: ((p - (x, y)) @ d, (p - (x, y)) @ n)
        (u0, v0), (u1, v1) = loc(p), loc(q); loop = np.vstack([p, at(u0 * (1 - k), v0 + (-8 - v0) * s), at(8 * np.cos(t), 8 * np.sin(t)), at(u1 * k, 8 + (v1 - 8) * s), q]); new[i]['next'] = [len(new)]; new.append(dict(new[i], q=loop, z=None, v=15, next=[j], old=[], light=-1))
    live = settle(new, [LineString(e['q']).length > 1 for e in new])
    W.pruned = live.count(False); ix = {}
    for i, e in enumerate(new):
        if live[i]: ix[i] = len(ix)
    W.lanes = [dict(e, next=[ix[j] for j in e['next'] if live[j]]) for i, e in enumerate(new) if live[i]]
    use = sorted({e['light'] for e in W.lanes if e['light'] >= 0}); li = {a: b for b, a in enumerate(use)}; W.lights = [W.lights[a] for a in use]
    for e in W.lanes: e['light'] = li.get(e['light'], -1)

def shut(lanes):
    """asks the game's own traffic code which lanes no car can leave: every turn at their end is too tight"""
    f = os.path.join(tempfile.gettempdir(), f'lanes_{os.getpid()}.json'); json.dump(dict(lanes=lanes, lights=[], roads=[]), open(f, 'w'))
    try: return json.loads(subprocess.run(['node', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lanes.mjs'), f], capture_output=True, encoding='utf-8', timeout=120).stdout)
    except Exception as e: print('note: traffic test not run:', e); return []
    finally: os.remove(f)

def pack(l):                                                         # a way made by clear.py keeps all its points: js/traffic.js would round it off
    q = l['q'] if l['z'] is not None or l.get('via') else np.array(LineString(l['q']).simplify(.05).coords); return dict(p=flatc(q), **(dict(z=[r2(v) for v in l['z']]) if l['z'] is not None else {}), v=l['v'], layer=l['layer'], next=l['next'], light=l['light'])

def loosen(W):
    """takes out the lanes that no car can leave, and what then leads nowhere"""
    W.tight = 0
    for _ in range(8):
        bad = shut([pack(l) for l in W.lanes])
        if not bad: break
        kill = set()
        for x, y, *_r in bad:
            d = [(math.dist(l['q'][-1], (x, y)), i) for i, l in enumerate(W.lanes)]; m, i = min(d)
            if m > 1: m, i = min((LineString(l['q']).distance(Point(x, y)) * 9 + a, i) for (a, i), l in zip(d, W.lanes))   # cut short by a turn before its end
            kill.add(i)
        live = settle(W.lanes, [i not in kill for i in range(len(W.lanes))])
        ix = {}; [ix.setdefault(i, len(ix)) for i in range(len(live)) if live[i]]; W.tight += live.count(False); W.lanes = [dict(l, next=[ix[j] for j in l['next'] if live[j]]) for i, l in enumerate(W.lanes) if live[i]]
    use = sorted({l['light'] for l in W.lanes if l['light'] >= 0}); li = {a: b for b, a in enumerate(use)}; W.lights = [W.lights[a] for a in use]     # a lamp whose lanes are gone goes too
    for l in W.lanes: l['light'] = li.get(l['light'], -1)

# ---------------------------------------------------------------- names and signs
def names(W):
    N = W.net; W.roads = []; W.rid = {}; dk = collections.defaultdict(list)
    for d in W.D: dk[d['c']].append(d)
    for c in N.C:
        if not (c['ar'] or c['en']) or not c['P'].g.intersects(W.show): continue
        ks = [0, *sorted(v for d in dk[c['i']] for v in (d['a'], d['b'])), c['P'].L]
        for a, b in zip(ks, ks[1:]):
            if b - a < 1: continue
            m = (a + b) / 2; D = next((d for d in dk[c['i']] if d['a'] <= m <= d['b']), None)
            sp = collections.Counter()                               # speed limit: the one that holds on most of this piece
            for q in c['parts']: r = N.R[q['w']]; sp[(r.get('limit', 50), r.get('told', False))] += max(0, min(b, q['b']) - max(a, q['a']))
            lim, told = max(sp, key=lambda q: (sp[q], q[1]))
            for g in lines(LineString(c['P'].cut(a, b)).intersection(W.show)): W.rid.setdefault(c['i'], len(W.roads)); W.roads.append(dict(ar=c['ar'], en=c['en'], k=c['k'], layer=D['lay'] if D else 0, limit=lim, **({} if told else dict(guess=True)), p=flatc(g.simplify(.4).coords)))

def signs(W):
    """blue gantries before the exits and crossings, with the names of the streets that really come next"""
    N = W.net; W.signs, W.signTexts = [], []; key = {}; used = []
    for c in N.C:
        if c['minor'] or c['link'] or c['rank'] > 3 or not c['one'] or not c['en']: continue
        ev = {}                                                      # name -> first place where that road is met
        for x in N.X:
            for p, q, s in ((x['up'], x['lo'], x['su']), (x['lo'], x['up'], x['sl'])):
                o = N.C[q['c']]
                if p['c'] == c['i'] and o['ar'] and o['en'] and not o['minor'] and not o['link'] and o['en'] != c['en'] and o['rank'] <= 4: ev.setdefault((round(s / 400), o['en']), (s, o))
        for n, s in zip(c['nd'], c['s']):
            for j, _ in N.joint.get(n, ()):
                o = N.C[j]
                if j != c['i'] and not o['minor'] and not o['link'] and o['ar'] and o['en'] and o['en'] != c['en'] and abs(math.sin(float(o['P'].head(_)) - float(c['P'].head(s)))) > .5: ev.setdefault((round(s / 400), o['en']), (s, o))
        ev = sorted(ev.values(), key=lambda q: q[0]); at = []
        if c['k'] in ('motorway', 'trunk'):                          # one gantry before each exit
            for n, s in zip(c['nd'], c['s']):
                if any(N.C[j]['link'] and q < 1 for j, q in N.joint.get(n, ()) if j != c['i']): at.append((s, 130, 'exit'))
        else: at = [(s, 110, 'right') for s, _ in ev]
        for s, back, how in at:
            q = s - back; nx = next(((t, o) for t, o in ev if t > s - 5 and t - s < 900), None)
            if q < 10 or nx is None or abs(float(N.z(c['i'], q))) > .02 or any(d['c'] == c['i'] and d['a'] - 6 < q < d['b'] + 6 for d in W.D): continue
            for q in np.arange(q, max(10, q - 60), -6.):             # the post stands on the right, 1.1 m beside the road: not in the way of a car, not in a house
                p = c['P'].at(q); h = float(c['P'].head(q)); r = N.part(c, q); o = r['w'] / 2 + 1.1; x, y = p[0] + math.sin(h) * o, p[1] - math.cos(h) * o
                if not W.way[0].near(x, y, .45) and not W.ball.dwithin(Point(x, y), .4) and not any(d['c'] == c['i'] and d['a'] - 6 < q < d['b'] + 6 for d in W.D): break
            else: continue
            if not W.play.contains(Point(p)) or any(math.dist(p, u) < 90 and abs(angdiff(h, v)) < 1 for u, v in used): continue
            o = nx[1]; nn = next((k for t, k in ev if t > nx[0] + 30 and k['en'] != o['en']), None); pan = [[c['ar'], c['en'], 'up']] + ([[nn['ar'], nn['en'], 'up']] if nn and c['k'] == 'motorway' else []) + [[o['ar'], o['en'], how]]
            k = repr(pan)
            if k not in key: key[k] = len(W.signTexts); W.signTexts.append(dict(panels=pan))
            used.append((p, h)); W.signs.append([r2(p[0]), r2(p[1]), round(math.atan2(math.sin(h), math.cos(h)), 4), r2(r['w']), key[k], 0])
