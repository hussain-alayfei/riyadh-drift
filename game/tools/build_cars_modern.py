"""Land Cruiser wagon, sports car, family saloon: one builder, one table of numbers per car.
Published sizes (length, width, height, wheelbase, m): big wagon 4.95 1.98 1.93 2.85 (300 series); saloon 4.885 1.84 1.445 2.825 (a common Japanese saloon of 2018-24).
The sports car is an own design with the size of today's front-engined two-seaters (4.38 1.845 1.315 2.55 and 4.38 1.85 1.29 2.47), a little longer and lower.
Outlines of windows, lamps and creases are estimates by eye."""
from build_cars import *
def k_(p, r=.03): return rpoly(p, r)
def swell(S, x, y, z):
    if abs(y) < .62: return 0
    a = 0
    for xw, h in ((S['xf'], S['swell'][0]), (S['xr'], S['swell'][1])): d = math.hypot(x - xw, max(0, z - S['r'])); a += h * math.exp(-(max(0, d - S['arch']) / .15) ** 2) * min(1, max(0, (S['swtop'] - z) / .14))
    return a

LC = dict(id='landcruiser', xf=1.34, xr=-1.51, r=.40, rw=.265, ty=.8335, rim=.248, arch=.475, x=(-2.70, 2.245), ends=(.07, .06), swell=(.030, .030), swtop=1.02,
    body=[[(0, 0, .47)], [(0, .70, .47)],
        [(-2.66, .84, .56), (-2.1, .89, .50), (-1.0, .915, .43), (.85, .915, .43), (1.9, .89, .47), (2.24, .82, .50)],
        [(-2.66, .90, .66), (-2.1, .935, .60), (-1.0, .945, .56), (.85, .945, .56), (1.9, .93, .58), (2.24, .86, .62)],
        [(-2.66, .905, .80), (-1.5, .944, .78), (.8, .944, .77), (1.5, .948, .78), (2.24, .882, .80)],
        [(-2.66, .908, .985), (-1.5, .962, 1.000), (.8, .962, .985), (1.5, .956, .970), (2.24, .876, .935)],
        [(-2.66, .895, 1.095), (-1.5, .940, 1.110), (.8, .940, 1.100), (1.5, .930, 1.080), (2.24, .862, 1.020)],
        [(-2.66, .865, 1.185), (-1.5, .905, 1.205), (.55, .905, 1.195), (.95, .895, 1.175), (1.5, .885, 1.155), (2.24, .82, 1.07)],
        [(-2.66, .52, 1.21), (-1.5, .56, 1.23), (.75, .56, 1.23), (.95, .56, 1.235), (1.6, .56, 1.215), (2.24, .54, 1.115)],
        [(-2.66, 0, 1.215), (-1.5, 0, 1.235), (.75, 0, 1.23), (.95, 0, 1.215), (1.6, 0, 1.195), (2.24, 0, 1.10)]],
    R=[0, .04, .04, .045, .09, .014, .035, .045, .08, 0], B=[0, 0, 0, 0, 0, .002, 0, .008, 0],
    nose=lambda x, y, z: x - (max(0, x - 1.55) / .69) ** 2 * (.17 * (abs(y) / .92) ** 2.8 + max(0, z - .80) * .22 + max(0, .62 - z) * .35) + (max(0, -1.9 - x) / .8) ** 2 * (.10 * (abs(y) / .92) ** 3 + max(0, z - .84) * .24 + max(0, .60 - z) * .5),
    cab=[[(1.16, 0, 1.00), (1.24, 0, .905), (1.50, 0, .545), (1.80, 0, .155), (1.87, 0, .03)], [(1.16, .66, .90), (1.24, .655, .805), (1.80, .555, .075), (1.87, .52, -.05)], [(1.16, .865, .76), (1.24, .85, .665), (1.50, .775, .36), (1.80, .675, -.04), (1.87, .62, -.13)],
        [(1.16, .905, -.6), (1.24, .895, -.6), (1.50, .825, -.6), (1.80, .725, -.6), (1.87, .67, -.6)], [(1.16, .875, -2.40), (1.24, .865, -2.385), (1.50, .795, -2.30), (1.80, .695, -2.18), (1.87, .64, -2.10)], [(1.16, .74, -2.555), (1.24, .73, -2.54), (1.50, .69, -2.46), (1.80, .60, -2.33), (1.87, .56, -2.24)], [(1.16, 0, -2.605), (1.24, 0, -2.59), (1.50, 0, -2.51), (1.80, 0, -2.375), (1.87, 0, -2.28)]],
    cabz=(1.16, 1.865), cR=[0, .20, .12, 1.0, .12, .12, 0], cB=[.006, .004, .004, .004, .004, .006], cend=.075, cstep=.03, crown=lambda x, y, z, t: z + t * (.022 * (1 - (y / .7) ** 2) - .020 * ((x + .55) / 1.3) ** 2),
    screen=[(-.765, 1.255), (.765, 1.255), (.625, 1.785), (-.625, 1.785)], back=[(-.66, 1.28), (.66, 1.28), (.565, 1.715), (-.565, 1.715)],
    side=[(.60, 1.252), (.03, 1.755), (-1.98, 1.735), (-2.13, 1.66), (-2.20, 1.34), (-2.02, 1.262)], sr=[.04, .07, .10, .06, .06, .06], pillars=[(-.30, -.30, .10), (-1.42, -1.40, .11)], doors=[(.80, -.32), (-.32, -1.40)], zdoor=(1.19, .575), hz=1.02, handles=(-.13, -1.20),
    cavity=[(.70, .62), (-.98, .62), (-.98, .95), (-2.40, .95), (-2.40, 2), (.70, 2)], cavy=.80, mir=(.66, .985, 1.30, (.12, .205, .185)), seats=[(.02, 2, .78), (-.88, 3, .78)], dash=(.62, 1.10, .36), wheelp=(.36, .38, 1.17))
SP = dict(id='sport', xf=1.25, xr=-1.35, r=.345, rw=.285, ty=.785, rim=.272, arch=.392, x=(-2.31, 2.13), ends=(.035, .045), swell=(.036, .050), swtop=.82,
    body=[[(0, 0, .14)], [(0, .62, .14)],
        [(-2.3, .74, .30), (-1.8, .86, .20), (-.9, .865, .135), (.85, .865, .135), (1.7, .84, .14), (2.12, .76, .15)],
        [(-2.3, .82, .42), (-1.8, .89, .36), (-.9, .868, .25), (0, .838, .27), (.85, .878, .25), (1.7, .87, .26), (2.12, .80, .27)],
        [(-2.3, .84, .66), (-1.7, .895, .64), (-1.35, .900, .63), (-.8, .873, .58), (0, .848, .54), (.8, .878, .54), (1.25, .893, .54), (1.7, .885, .52), (2.12, .80, .49)],
        [(-2.3, .80, .885), (-1.8, .865, .900), (-1.35, .880, .885), (-.75, .860, .818), (0, .846, .776), (.8, .866, .764), (1.25, .878, .768), (1.7, .85, .718), (2.12, .745, .618)],
        [(-2.3, .745, .966), (-1.8, .795, .985), (-1.35, .80, .970), (-.75, .803, .912), (0, .80, .878), (.6, .79, .868), (1.25, .765, .878), (1.7, .725, .822), (2.12, .64, .680)],
        [(-2.3, .44, .994), (-1.8, .44, .992), (-1.35, .46, .962), (-.75, .46, .922), (0, .46, .890), (.62, .46, .892), (1.25, .46, .820), (1.7, .43, .768), (2.12, .38, .676)],
        [(-2.3, 0, 1.000), (-1.8, 0, .997), (-1.35, 0, .967), (-.75, 0, .927), (0, 0, .895), (.62, 0, .908), (1.25, 0, .842), (1.7, 0, .790), (2.12, 0, .690)]],
    R=[0, .03, .03, .05, .075, .035, .05, .13, 0], B=[0, 0, 0, .005, .008, .004, .006, 0],
    nose=lambda x, y, z: x - (max(0, x - 1.35) / .78) ** 2 * (.27 * (abs(y) / .8) ** 2.6 + max(0, z - .58) * .8 + max(0, .46 - z) * .20) + (max(0, -1.75 - x) / .56) ** 2 * (.13 * (abs(y) / .84) ** 3 + max(0, .92 - z) * .15 + max(0, .42 - z) * .30),
    cab=[[(.84, 0, .74), (.90, 0, .625), (1.05, 0, .33), (1.18, 0, .05), (1.255, 0, -.17)], [(.84, .56, .62), (.90, .55, .505), (1.05, .50, .22), (1.18, .45, -.05), (1.255, .40, -.26)], [(.84, .79, .36), (.90, .765, .26), (1.05, .675, .02), (1.18, .59, -.22), (1.255, .53, -.38)],
        [(.84, .815, -.35), (.90, .795, -.35), (1.05, .715, -.37), (1.18, .628, -.42), (1.255, .56, -.46)], [(.84, .79, -1.34), (.90, .765, -1.28), (1.05, .66, -1.08), (1.18, .57, -.83), (1.255, .50, -.66)], [(.84, .60, -2.06), (.90, .58, -1.95), (1.05, .50, -1.52), (1.18, .43, -1.08), (1.255, .38, -.78)], [(.84, 0, -2.18), (.90, 0, -2.06), (1.05, 0, -1.62), (1.18, 0, -1.16), (1.255, 0, -.82)]],
    cabz=(.84, 1.252), cR=[0, .25, .12, .6, .3, .2, 0], cB=[.004, .006, .004, .004, .004, .004], cend=.035, cstep=.013, crown=lambda x, y, z, t: z + t * (.028 * (1 - (y / .6) ** 2) - .02 * ((x + .44) / .4) ** 2),
    screen=[(-.725, .925), (.725, .925), (.535, 1.215), (-.535, 1.215)], back=[(-.555, 1.005), (.555, 1.005), (.44, 1.200), (-.44, 1.200)],
    side=[(.20, .935), (-.23, 1.172), (-.70, 1.180), (-1.16, 1.030), (-1.24, .965)], sr=[.03, .06, .10, .05, .03], pillars=[(-.78, -.66, .045)], doors=[(.56, -.70)], zdoor=(.862, .24), hz=.735, handles=(-.50,),
    cavity=[(.42, .24), (-.92, .24), (-.92, .72), (-1.45, .86), (-1.45, 1.5), (.42, 1.5)], cavy=.70, mir=(.33, .945, .985, (.12, .20, .105)), seats=[(-.22, 2, .25)], dash=(.36, .80, .24), wheelp=(.12, .37, .86))
SD = dict(id='sedan', xf=1.27, xr=-1.555, r=.334, rw=.22, ty=.795, rim=.222, arch=.382, x=(-2.655, 2.225), ends=(.07, .07), swell=(.016, .014), swtop=.78,
    body=[[(0, 0, .19)], [(0, .64, .19)],
        [(-2.62, .76, .30), (-2.1, .83, .24), (-.95, .855, .18), (.85, .855, .18), (1.8, .82, .19), (2.21, .70, .22)],
        [(-2.62, .82, .42), (-2.1, .87, .36), (-.95, .885, .30), (.85, .885, .30), (1.8, .86, .31), (2.21, .75, .33)],
        [(-2.62, .845, .66), (-1.55, .900, .63), (0, .905, .60), (1.27, .900, .58), (1.8, .872, .56), (2.21, .755, .52)],
        [(-2.62, .835, .92), (-1.55, .893, .915), (0, .890, .865), (1.27, .882, .815), (1.8, .835, .765), (2.21, .72, .675)],
        [(-2.62, .775, 1.030), (-1.8, .825, 1.050), (-1, .850, 1.005), (0, .855, .965), (.85, .840, .945), (1.4, .81, .910), (1.8, .755, .855), (2.21, .64, .735)],
        [(-2.62, .46, 1.068), (-1.8, .48, 1.085), (-1, .48, 1.02), (0, .48, .98), (.85, .48, 1.000), (1.4, .48, .965), (1.8, .46, .900), (2.21, .40, .765)],
        [(-2.62, 0, 1.075), (-1.8, 0, 1.092), (-1, 0, 1.03), (0, 0, .99), (.85, 0, 1.008), (1.4, 0, .975), (1.8, 0, .912), (2.21, 0, .775)]],
    R=[0, .03, .04, .05, .065, .024, .05, .11, 0], B=[0, 0, 0, .003, .006, .004, .006, 0],
    nose=lambda x, y, z: x - (max(0, x - 1.4) / .82) ** 2 * (.24 * (abs(y) / .78) ** 2.4 + max(0, z - .58) * .55 + max(0, .34 - z) * .30) + (max(0, -2.0 - x) / .65) ** 2 * (.13 * (abs(y) / .84) ** 2.8 + max(0, z - .72) * .10 + max(0, .46 - z) * .30),
    cab=[[(.93, 0, 1.02), (.98, 0, .935), (1.15, 0, .60), (1.33, 0, .215), (1.415, 0, -.03)], [(.93, .60, .91), (.98, .595, .825), (1.15, .55, .49), (1.33, .50, .115), (1.415, .45, -.13)], [(.93, .835, .68), (.98, .82, .60), (1.15, .745, .31), (1.33, .650, -.04), (1.415, .585, -.27)],
        [(.93, .862, -.4), (.98, .848, -.4), (1.15, .775, -.42), (1.33, .685, -.45), (1.415, .62, -.46)], [(.93, .835, -1.62), (.98, .82, -1.58), (1.15, .735, -1.38), (1.33, .640, -1.09), (1.415, .57, -.86)], [(.93, .66, -2.00), (.98, .645, -1.92), (1.15, .59, -1.60), (1.33, .52, -1.22), (1.415, .46, -.95)], [(.93, 0, -2.10), (.98, 0, -2.02), (1.15, 0, -1.70), (1.33, 0, -1.31), (1.415, 0, -1.02)]],
    cabz=(.93, 1.412), cR=[0, .22, .12, .6, .2, .16, 0], cB=[.004, .006, .004, .004, .004, .004], cend=.045, cstep=.016, crown=lambda x, y, z, t: z + t * (.028 * (1 - (y / .66) ** 2) - .022 * ((x + .5) / .55) ** 2),
    screen=[(-.745, 1.03), (.745, 1.03), (.575, 1.365), (-.575, 1.365)], back=[(-.625, 1.105), (.625, 1.105), (.50, 1.345), (-.50, 1.345)],
    side=[(.565, 1.018), (-.03, 1.330), (-.93, 1.338), (-1.34, 1.180), (-1.46, 1.085)], sr=[.03, .07, .10, .06, .03], pillars=[(-.34, -.31, .085), (-1.20, -1.05, .035)], doors=[(.80, -.33), (-.33, -1.20)], zdoor=(.965, .315), hz=.845, handles=(-.13, -1.10),
    cavity=[(.62, .32), (-1.12, .32), (-1.12, .80), (-1.70, .98), (-1.70, 1.7), (.62, 1.7)], cavy=.74, mir=(.61, .955, 1.065, (.12, .195, .135)), seats=[(.02, 2, .43), (-.76, 3, .40)], dash=(.56, .93, .28), wheelp=(.33, .37, .985))

def shapes(S):
    """body and cabin skins, the same numbers for all three levels"""
    q = Q.q; far_at = S.get('fx', ()) if q == 2 else ()
    d = lambda x, y, z: (S['nose'](x, y, z), y + math.copysign(swell(S, x, y, z), y) if y else 0, z)
    f = lambda k, L: [L[i] for i in S.get(k, range(len(L)))] if q == 2 else L
    b = loft('body', f('fl', S['body']), *S['x'], R=S['R'], B=S['B'], ends=S['ends'], step=.045, ns=3, na=3, grid=.05, deform=d, at=far_at, curve=pch)
    z0, z1 = S['cabz']; c = loft('cab', f('fc', S['cab']), z0, z1, axis='z', R=S['cR'], B=S['cB'], ends=(0, S['cend']), step=S['cstep'], ns=5, na=4, caps=(False, True), grid=.07, at=(z0 + (z1 - z0) * .55,) if q == 2 else (), deform=lambda x, y, z: (x, y, S['crown'](x, y, z, max(0, min(1, (z - z1 + .12) / .12)))))
    return b, c
def lamp(skin, view, poly, bars=(), eyes=(), er=.026, back='dark', depth=.06, flat='lampf', edge='trim'):
    """a lamp with depth: a dark hole, light strips and lenses inside, clear cover flush with the body. Returns (cutter, parts)"""
    if Q.q:     # on a white car a white lamp needs its dark housing
        patch(skin, view, poly, 'black' if Q.q == 1 and flat == 'lampf' else flat)
        if Q.q == 1 and flat == 'lampf': ca, cb = sum(a for a, _ in poly) / len(poly), sum(b for _, b in poly) / len(poly); patch(skin, view, [(ca + (a - ca) * .84, cb + (b - cb) * .56) for a, b in poly], flat)
        return None, []
    P = [patch(skin, view, poly, 'lens', .001), strip(skin, view, poly, 'seam', .006, .0015, True)]
    for b in bars: ln, m, w = b; P.append(strip(skin, view, ln, m, w, 0, False, .014))
    for a, b in eyes:
        h, n = at(skin, view, a, b, 0); d = Vector(rays(view, a, b)[1]); c = h + d * .030; x = 1 if d.x < 0 else -1
        P += [lathe([(0, .010 * x), (er * .7, .006 * x), (er * .92, -.006 * x)], flat, 20, c, 'x'), lathe([(er * .92, 0), (er * 1.12, .004 * x), (er * 1.2, -.03 * x)], 'chrome', 20, c, 'x')]
    return pocket(skin, view, poly, depth, back), P
def corner(S, end, s): return ('c', *(S['cf'] if end > 0 else S['cr']), end, s)

def modern(S, face):
    q = Q.q; P = []; body, cab = shapes(S); skb, skc, sk = Skin([body]), Skin([cab]), Skin([body, cab]); r = S['r']
    screen, back, side = k_(S['screen'], .06), k_(S['back'], .06), rpoly(S['side'], S['sr']); lift = pick(-.008, .004, .012); cuts = []
    if q == 0:
        nv = len(cab.data.vertices); shell(cab, .026); tuck(cab, skc, (-.35, 0, S['cabz'][0] + .16), .012, nv); cut(cab, [pocket(skc, v, side, .06, 'dark', step=.11) for v in ('left', 'right')] + [pocket(skc, 'front', screen, .13, 'dark', step=.11), pocket(skc, 'rear', back, .15, 'dark', step=.11)])     # the holes follow the skin: a straight one would come out through the roof corners
        cuts.append(prism('left', S['cavity'], -S['cavy'], S['cavy'], 'inside'))
    P += [patch(skc, 'left', side, 'glass', lift), patch(skc, 'right', side, 'glass', lift), patch(skc, 'front', screen, 'glass', lift), patch(skc, 'rear', back, 'glass', lift)]
    if q < 2: cuts += arch_cut(S['xf'], r + .01, S['arch'], .42, 1.3) + arch_cut(S['xr'], r + .01, S['arch'], .42, 1.3)
    if q < 2:
        for v in ('left', 'right'):
            for xb, xt, w in S['pillars']:
                zb, zt = S['zdoor'][0] + pick(.03, .075), max(z for _, z in side) + pick(.02, -.012); P.append(patch(skc, v, [(xb - w / 2, zb), (xb + w / 2, zb), (xt + w / 2, zt), (xt - w / 2, zt)], pick('trim', 'black'), pick(-.004, .008)))
    if q == 0:
        for v in ('left', 'right'): P.append(strip(skc, v, side, 'trim', .020, .0025, True))
        P += [strip(skc, 'front', screen, 'dark', .030, .002, True), strip(skc, 'rear', back, 'dark', .030, .002, True)]
        P += [strip(skc, 'front', [(y * .95, screen[0][1] + (z - screen[0][1]) * .93 + .012) for y, z in screen], 'dark', .045, -.0065, True)]
    c2, more = face(S, skb, skc, sk); cuts += c2; P += more; cut(body, cuts)
    if q == 0:
        P += arch_lip(skb, S['xf'], r + .01, S['arch'], S.get('lipm', 'paint'), S.get('lipw', .028), .008, *S.get('lipa', (2, 178)), zmin=S['zdoor'][1] - .06, back=.05) + arch_lip(skb, S['xr'], r + .01, S['arch'], S.get('lipm', 'paint'), S.get('lipw', .028), .008, *S.get('lipa', (2, 178)), zmin=S['zdoor'][1] - .06, back=.05)
    zt, zs = S['zdoor']
    if q == 0:
        for v in ('left', 'right'):
            sg = 1 if v == 'left' else -1
            for i, (a, b) in enumerate(S['doors']):
                if b - S['arch'] < S['xr'] + .12: R1 = S['arch'] + .065; t0, t1 = math.asin(max(-.9, min(.9, (zs - r) / R1))), math.acos(max(-1, min(1, (b - S['xr']) / R1))); line = [(a, zt), (a, zs + .05), (a - .05, zs)] + [(S['xr'] + R1 * math.cos(t0 + (t1 - t0) * i / 8), r + R1 * math.sin(t0 + (t1 - t0) * i / 8)) for i in range(9)] + [(b, zt)]
                else: line = [(a, zt), (a - .01, zs + .16), (a - .06, zs), (b + .04, zs), (b, zs + .05), (b, zt)]
                P.append(strip(sk, v, line, w=.006))
            for hx in S['handles']:
                hz = S['hz']; h, n = at(skb, v, hx, hz); P += [patch(skb, v, k_([(hx - .09, hz - .024), (hx + .09, hz - .024), (hx + .09, hz + .024), (hx - .09, hz + .024)], .022), 'seam', .0015), rbox((hx, h.y + sg * .012, hz + .004), (.185, .016, .024), S.get('hm', 'paint'), .007, 3)]
            mx, my, mz, ms = S['mir']; P += [rbox((mx, sg * my, mz), ms, S.get('mm', 'paint'), .036, 4, rot=(0, 0, sg * -.10), taper=lambda x, y, z: (x * (1 - .35 * (y * sg + 1) / 2), y, z * (1 - .16 * (y * sg + 1) / 2) - .06 * (x + 1))), rbox((mx - ms[0] * .47, sg * my, mz), (.008, ms[1] * .86, ms[2] * .80), 'chrome', .003, rot=(0, 0, sg * -.10)), rbox((mx + .01, (sg * (my - .03) + at(sk, v, mx + .01, mz - ms[2] * .52)[0].y - sg * .01) / 2, mz - ms[2] * .50), (ms[0] * .62, abs(sg * (my - .03) - at(sk, v, mx + .01, mz - ms[2] * .52)[0].y) + .02, .030), 'trim', .012, 3)]
        P += [strip(skb, 'top', l, w=.007) for l in S['hoodgap']] + interior(S, skc)
    elif q == 1:
        mx, my, mz, ms = S['mir']
        for s in (1, -1): P += [rbox((mx, s * my, mz), ms, S.get('mm', 'paint'), 0), (lambda y0, y1: rbox((mx, s * (y0 + y1) / 2, mz - ms[2] * .35), (ms[0] * .6, y1 - y0, .05), 'black', 0))(abs(at(sk, 'left', mx, mz - ms[2] * .35)[0].y) - .02, my)]
        for v in ('left', 'right'):
            for a, lo in [(a, zs + .02) for a, _ in S['doors']] + [(S['doors'][-1][1], max(zs + .12, r + math.sqrt(max(0, (S['arch'] + .03) ** 2 - (S['doors'][-1][1] - S['xr']) ** 2))))]: patch(skb, v, [(a - .007, lo), (a + .007, lo), (a + .007, zt - .035), (a - .007, zt - .035)], 'seam')     # cut into the skin: a laid-on line would sink at the shoulder
            for _, b in S['doors']: patch(skb, v, [(b + .08, S['hz'] - .013), (b + .24, S['hz'] - .013), (b + .24, S['hz'] + .013), (b + .08, S['hz'] + .013)], 'trim')
    x0, x1 = S['xr'] + S['arch'] + .05, S['xf'] - S['arch'] - .05; P.append(rbox(((S['xf'] + S['xr']) / 2, 0, S['body'][0][0][2] + .045), (S['xf'] - S['xr'] + 1.2, 1.24, .07), 'under', 0))
    if q == 0: P += [cyl(.03, S['ty'] * 2 - .2, (S['xr'], 0, r), 'under', 12), cyl(.03, S['ty'] * 2 - .2, (S['xf'], 0, r), 'under', 12)]
    if q: tidy(body, 2.5); tidy(cab, 2.5)
    sm(body, 30); sm(cab, 32); parts = [body, cab] + [p for p in P if p]
    if q == 0: return [join(parts, 'body'), S['wheel'](S), caliper(S['rim'], S['rw'])]
    if q == 1: return [join(parts + place_wheels(S['wheel'](S), S), 'body')]
    return [shrink(join(parts + simple_wheels(S), 'body'), 590)]

def interior(S, skc):
    P = []; x, z, h = S['dash']; w = S['cavy'] * 2
    P += [rbox((x, 0, z), (.36, w - .03, h), 'trim', .06, 4, taper=lambda a, b, c: (a * (1 - .25 * c), b, c)), rbox((x - .16, 0, z + .06), (.02, .32, .15), 'dark', .01), rbox((x - .35, 0, z - h * .75), (.75, .24, .22), 'trim', .03, 3)]
    for sx, n, zf in S['seats']:
        ys = (.37, -.37) if n == 2 else (0,); wd = .52 if n == 2 else w - .16
        for y in ys: P += [rbox((sx, y, zf + .10), (.52, wd, .20), 'inside', .06, 3), rbox((sx - .30, y, zf + .42), (.16, wd * .96, .62), 'inside', .06, 3, rot=(0, -.30, 0))]
        for y in ((.37, -.37) if n == 2 else (.42, 0, -.42)): P.append(rbox((sx - .42, y, zf + .80), (.10, .26, .15), 'inside', .04, 3, rot=(0, -.25, 0)))
    a, b, c = S['wheelp']; W = [ring((0, 0, 0), .185, .015, 'trim', 32, 8), rbox((0, 0, 0), (.04, .14, .11), 'trim', .015), rbox((0, 0, 0), (.014, .35, .035), 'trim', .006), rbox((0, 0, -.09), (.014, .035, .17), 'trim', .006)]
    for o in W: o.data.transform(Matrix.Translation((a, b, c)) @ Matrix.Rotation(-.42, 4, 'Y'))
    c0 = (-.35, 0, S['cabz'][0] + .16); return [tuck(o, skc, c0) for o in P + W]

# ---------------------------------------------------------------- the faces
def face_lc(S, skb, skc, sk):
    q = Q.q; C, P = [], []; cf = lambda s: corner(S, 1, s); cr = lambda s: corner(S, -1, s)
    gr = k_([(-.50, 1.052), (.50, 1.052), (.525, .90), (.455, .715), (-.455, .715), (-.525, .90)], .04)
    if q == 0:
        C.append(pocket(skb, 'front', gr, .055, 'dark')); P.append(strip(skb, 'front', gr, 'chrome', .030, .008, True))
        for z in (.775, .845, .915, .985): w = .47 + .05 * (z - .715) / .2 if z < .9 else .505; P += [strip(skb, 'front', [(-w, z), (w, z)], 'chrome', .020, 0, False, .012), strip(skb, 'front', [(-w, z - .020), (w, z - .020)], 'trim', .022, 0, False, .020)]
        for y in (-.36, -.24, -.12, 0, .12, .24, .36): P.append(strip(skb, 'front', [(y, .72), (y, 1.045)], 'trim', .010, 0, False, .032))
    else:
        P += [patch(skb, 'front', gr, 'black', .005 * (q + 1))]
        if q == 1: P += [patch(skb, 'front', [(-.50, z), (.50, z), (.50, z + .022), (-.50, z + .022)], 'chrome', .010, .3) for z in (.78, .86, .94, 1.02)]
    for s in (1, -1):
        hl = k_([(16, .905), (52, .925), (63, .955), (65, 1.012), (16, 1.040)], .8 if q == 0 else 0)
        c, p = lamp(skb, cf(s), hl, [([(19, 1.022), (61, .998)], 'lampf', .010), ([(19, .918), (50, .936)], 'lampf', .008), ([(62.5, .965), (62.5, 1.0)], 'amber', .02)], [(24, .97), (31, .969), (38.5, .967)], .023); C.append(c); P += p
        fog = [(24, .60), (56, .635), (56, .735), (24, .715)]
        if q == 0:
            C.append(pocket(skb, cf(s), k_(fog, 1.5), .035, 'trim')); P += [strip(skb, cf(s), [(27, .695), (53, .715)], 'chrome', .010, 0, False, .010)]; P += [strip(skb, cf(s), [(31, .655), (42, .664)], 'lampf', .030, 0, False, .012), strip(skb, cf(s), [(45, .666), (49, .669)], 'lampf', .030, 0, False, .012)]
            slot = k_([(12, .705), (25, .735), (26, .872), (15, .872)], .6); C.append(pocket(skb, cf(s), slot, .04, 'dark')); P += [strip(skb, cf(s), [(12.5, z), (25, z + .012)], 'paint', .017, 0, False, .004) for z in (.758, .797, .836)]     # black slots beside the grille
        elif q == 1: P += [patch(skb, cf(s), fog, 'trim', .005), patch(skb, cf(s), [(12, .705), (25, .735), (26, .872), (15, .872)], 'black')]
        # back: three-cell lamps that run round the corner
        tl = k_([(9, 1.000), (56, .985), (74, 1.010), (72, 1.100), (54, 1.118), (9, 1.128)], .8 if q == 0 else 0)
        c, p = lamp(skb, cr(s), tl, [([(11, 1.110), (54, 1.100), (69, 1.086)], 'lampr', .020), ([(66, 1.082), (68, 1.022)], 'lampr', .018), ([(11, 1.074), (62, 1.064)], 'lampr', .024), ([(11, 1.020), (34, 1.014)], 'lampw', .022), ([(36, 1.014), (62, 1.008)], 'amber', .022)], (), back='dark', flat='lampr'); C.append(c); P += p
        if q == 0: P += [strip(skb, cr(s), [(18, .655), (40, .665)], 'lampr', .022, .004), strip(skb, cf(s), [(70, .80), (82, .80)], 'amber', .016, .004)] + [strip(skb, 'left' if s > 0 else 'right', [(1.95, 1.012 + d), (.80, 1.040 + d), (-1.5, 1.052 + d), (-2.42, 1.040 + d)], m_, w_, .0012) for d, m_, w_ in ((0, 'stripe', .010), (.020, 'white', .014), (-.016, 'white', .007))]
        P += [strip(skb, 'left' if s > 0 else 'right', [(S['xr'] + .55, .515), (S['xf'] - .53, .515)], 'trim', .105, .006)] if q == 0 else [patch(skb, 'left' if s > 0 else 'right', [(S['xr'] + .54, .47), (S['xf'] - .54, .47), (S['xf'] - .54, .56), (S['xr'] + .54, .56)], 'trim')] if q == 1 else []
    lo = k_([(-.66, .515), (.66, .515), (.72, .665), (-.72, .665)], .03); P += [strip(skb, 'front', [(-.80, 1.040), (-.56, 1.078), (.56, 1.078), (.80, 1.040)], w=.007)] if q == 0 else []; P += [patch(skb, 'front', lo, 'black', .003 * (q + 1))] if q < 2 else []
    if q == 0:
        P += [strip(skb, 'front', [(-.56, z), (.56, z)], 'trim', .010, .008) for z in (.575, .615)] + [patch(skb, 'front', k_([(-.42, .488), (.42, .488), (.48, .528), (-.48, .528)], .02), 'chrome', .010), plate(skb, 'front', .60)]
        P += [strip(skb, 'rear', [(-.80, .70), (.80, .70)], 'seam', .007), strip(skb, 'rear', [(-.765, .972), (-.74, .74), (.74, .74), (.765, .972)], 'seam', .007)]
        P += [patch(skb, 'rear', k_([(-.66, .575), (.66, .575), (.70, .66), (-.70, .66)], .03), 'trim', .004), strip(skb, 'rear', [(-.60, 1.112), (.60, 1.112)], 'chrome', .030, .008), plate(skb, 'rear', .90)]
        P += [tube([(.02, s * .640, 1.862), (-.10, s * .640, 1.918), (-1.90, s * .625, 1.900), (-2.04, s * .620, 1.835)], .016, 'chrome', 10, .08) for s in (1, -1)] + [rbox((x, s * .635, 1.872), (.10, .035, .05), 'trim', .012) for s in (1, -1) for x in (-.62, -1.28)]
        P += [rbox((-2.33, 0, 1.812), (.30, 1.20, .035), 'paint', .014, 3, rot=(0, -.12, 0), taper=lambda x, y, z: (x, y * (1 - .05 * (1 - x)), z)), rbox((-2.47, 0, 1.80), (.012, .36, .014), 'lampr', .003), rbox((-1.95, 0, 1.885), (.16, .035, .06), 'paint', .015, 3, taper=lambda x, y, z: (x * (1 - .35 * (z + 1) / 2) - .2 * (z + 1), y, z))]
        for s in (1, -1): P += [rbox((-.09, s * .985, .435), (1.62, .14, .035), 'trim', .012, 3), rbox((-.09, s * .90, .46), (1.5, .10, .04), 'under', .01)]
        P += [strip(skc, v, [(.62, 1.236), (-2.02, 1.246)], 'chrome', .014, .006) for v in ('left', 'right')] + [strip(skb, 'left', k_([(-1.86, 1.0), (-1.66, 1.0), (-1.66, 1.14), (-1.86, 1.14)], .03), 'seam', .005, .001, True), tube([(-2.2, -.52, .47), (-2.60, -.55, .47)], .034, 'chrome', 14, 0)]
        P += [strip(skb, 'top', [(.98, s * .50), (2.10, s * .47)], 'paint', .05, .006) for s in (1, -1)] + wipers(S, skc, ((.02, .56), (-.60, .60)), 1.275)
    else:
        P += [patch(skb, 'rear', [(-.46, 1.085), (.46, 1.085), (.46, 1.115), (-.46, 1.115)], 'chrome', .012, .4), patch(skb, 'rear', [(-.26, .80), (.26, .80), (.26, .91), (-.26, .91)], 'plate', .012), patch(skb, 'front', [(-.26, .565), (.26, .565), (.26, .67), (-.26, .67)], 'plate', .02)] if q == 1 else []
        P += [rbox((-.98, s * .635, 1.905), (1.9, .035, .035), 'chrome', 0) for s in (1, -1)] if q == 1 else []
    return C, P
def wipers(S, skc, arms, z):
    out = []
    for y, l in arms: out += [strip(skc, 'front', [(y, z), (y + l, z + .035)], 'black', .016, .012), strip(skc, 'front', [(y + .1, z - .02), (y + l * .5, z + .018)], 'black', .012, .020)]
    return out
def face_sp(S, skb, skc, sk):
    q = Q.q; C, P = [], []; cf = lambda s: corner(S, 1, s); cr = lambda s: corner(S, -1, s); X = lambda v, y, z: at(skb, v, y, z)[0].x
    mid = k_([(-.50, .485), (.50, .485), (.59, .33), (.49, .180), (-.49, .180), (-.59, .33)], .03); st = lambda p, m, d: (C.append(pocket(skb, *p, d, m)) if q == 0 else P.append(patch(skb, *p, 'black', .004 * (q + 1))))
    st(('front', mid), 'dark', .09)
    if q == 0:                                                          # mouth: a mesh of thin slanted bars, a gloss frame
        ed = lambda z: .49 + .10 * (z - .18) / .15 if z < .33 else .59 - .09 * (z - .33) / .155
        P += [strip(skb, 'front', [(-ed(z) + .01, z), (ed(z) - .01, z)], 'trim', .010, 0, False, .03) for z in (.215, .255, .295, .335, .375, .415, .455)] + [strip(skb, 'front', [(y, .185), (y + .02, .48)], 'trim', .006, 0, False, .034) for y in [.08 * i for i in range(-5, 6)]] + [strip(skb, 'front', mid, 'gloss', .016, .003, True)]
    for s in (1, -1):
        hl = k_([(14, .552), (48, .602), (63, .664), (60, .682), (46, .656), (14, .606)], .6 if q == 0 else 0); v = 'left' if s > 0 else 'right'
        c, p = lamp(skb, cf(s), hl, [([(15.5, .597), (46, .647), (60, .673)], 'lampf', .010), ([(50, .620), (60, .658)], 'amber', .010)], [(21, .574), (28.5, .585), (36, .598)], .0145, depth=.055); C.append(c); P += p
        side_in = k_([(37, .205), (60, .225), (56, .470), (39, .435)], 1.2 if q == 0 else 0)
        if q < 2: st((cf(s), side_in), 'dark', .09)
        if q == 0: P += [strip(skb, cf(s), [(38, z), (58, z + .018)], 'trim', .010, 0, False, .035) for z in (.27, .32, .37)] + [strip(skb, cf(s), [(40, .420), (54.5, .452)], 'lampf', .011, 0, False, .004), strip(skb, cf(s), side_in, 'gloss', .012, .002, True)]
        tl = k_([(5, .812), (60, .812), (68, .840), (60, .872), (5, .872)], .4 if q == 0 else 0)
        c, p = lamp(skb, cr(s), tl, [([(4, .860), (62, .860)], 'lampr', .010), ([(19, .832), (46, .832)], 'lampr', .022), ([(48, .832), (61, .835)], 'amber', .018), ([(8, .832), (17, .832)], 'lampw', .018)], (), back='dark', flat='lampr', depth=.04); C.append(c); P += p
        gill = k_([(.70, .61), (.80, .665), (.755, .43), (.715, .40)], .012)
        if q == 0: C.append(pocket(skb, v, gill, .035, 'dark')); P.append(strip(skb, v, [(.80, .64), (.77, .47)], 'gloss', .012, 0, False, .006))
        P += [rbox((-.04, s * .862, .150), (1.72, .090, .036), 'gloss' if q == 0 else 'black', .010, 2)] if q < 2 else []
        for y in (.50, .615):
            if q == 0: x = X('rear', s * y, .335) + .005; P += [lathe([(.044, .05), (.050, .045), (.052, -.02), (.050, -.06)], 'chrome', 24, (x, s * y, .335), 'x'), lathe([(.044, .05), (.042, -.045)], 'dark', 20, (x, s * y, .335), 'x'), cyl(.043, .01, (x + .02, s * y, .335), 'dark', 16, 'x')]
        if q == 0: P += [strip(skb, cr(s), [(30, .515), (47, .530)], 'lampr', .014, .003), patch(skb, 'top', k_([(1.02, s * .30), (1.30, s * .27), (1.30, s * .40), (1.08, s * .42)], .02), 'dark', .002), strip(skb, 'top', [(.75, s * .33), (1.5, s * .235), (1.98, s * .20)], 'paint', .035, .005)] + [strip(skb, 'top', [(1.05 + .07 * i, s * .295), (1.08 + .07 * i, s * .405)], 'paint', .016, .008) for i in range(4)]
    dif = k_([(-.56, .165), (.56, .165), (.76, .31), (.70, .455), (-.70, .455), (-.76, .31)], .03); P.append(patch(skb, 'rear', dif, 'black', .004 * (q + 1)))
    if q == 0:
        P += [rbox((X('rear', y, .29) + .11, y, .235), (.28, .010, .12), 'gloss', .002) for y in (-.33, -.20, -.07, .07, .20, .33)] + [ledge(skb, 'rear', .195, .66, .012, .014, 'gloss', .30, .27), ledge(skb, 'front', .142, .74, .034, .014, 'gloss', .30, .19)]
        P += [plate(skb, 'front', .33), plate(skb, 'rear', .620), patch(skb, 'rear', k_([(-.35, .535), (.35, .535), (.35, .705), (-.35, .705)], .03), 'trim', .002)]
        P += [patch(skb, 'rear', [(-.27, .812), (.27, .812), (.27, .872), (-.27, .872)], 'dark', .0012), strip(skb, 'rear', [(-.27, .860), (.27, .860)], 'lampr', .010, .003)]
        P += [patch(skc, 'top', k_([(-.215, -.44), (-.215, .44), (-.42, .50), (-.80, .455), (-.86, .38), (-.86, -.38), (-.80, -.455), (-.42, -.50)], .05), 'gloss', .0022, name='roof')]
        # tail lip across the boot
        v, N = [], 40
        for i in range(N + 1):
            y = -.76 + 1.52 * i / N; e = 1 - (abs(y) / .76) ** 5 * .85; x = -2.262 + .16 * (abs(y) / .76) ** 2.6; h, _ = skb.hit((x + .17, y, 3), (0, 0, -1)); h2, _ = skb.hit((x + .02, y, 3), (0, 0, -1)); za, zb = h.z if h else .98, h2.z if h2 else .97
            v += [(x + .15, y, za + .001), (x + .06, y, zb + .018 * e), (x - .034, y, zb + .050 * e), (x - .042, y, zb + .040 * e), (x - .010, y, zb - .012)]
        P.append(obj('tail', v, [(5 * i + j, 5 * i + (j + 1) % 5, 5 * i + 5 + (j + 1) % 5, 5 * i + 5 + j) for i in range(N) for j in range(5)] + [list(range(5)), [5 * N + j for j in range(5)]], ['gloss'], smooth=40))
        P += wipers(S, skc, ((-.02, .54), (-.56, .56)), .945) + [strip(skb, 'rear', [(-.70, .955), (-.62, .72), (.62, .72), (.70, .955)], 'seam', .006)]
    else: P += [patch(skb, 'rear', [(-.26, .56), (.26, .56), (.26, .67), (-.26, .67)], 'plate', .012), patch(skb, 'top', [(-2.20, -.66), (-2.09, -.62), (-2.09, .62), (-2.20, .66)], 'black')] if q == 1 else []
    return C, P
def face_sd(S, skb, skc, sk):
    q = Q.q; C, P = [], []; cf = lambda s: corner(S, 1, s); cr = lambda s: corner(S, -1, s)
    gr = k_([(-.50, .575), (.50, .575), (.66, .30), (-.66, .30)], .035); up = k_([(-.34, .688), (.34, .688), (.40, .640), (-.40, .640)], .01)
    if q == 0:
        C.append(pocket(skb, 'front', gr, .06, 'dark')); P += [strip(skb, 'front', [(-.50 - .16 * (.575 - z) / .275 + .01, z), (.50 + .16 * (.575 - z) / .275 - .01, z)], 'trim', .020, 0, False, .014) for z in (.335, .378, .421, .464, .507, .550)] + [strip(skb, 'front', gr, 'chrome', .010, .003, True), patch(skb, 'front', up, 'trim', .002), strip(skb, 'front', [(-.36, .664), (.36, .664)], 'chrome', .012, .006)]
    else: P += [patch(skb, 'front', gr, 'black', .005 * (q + 1))]
    for s in (1, -1):
        hl = k_([(15, .640), (50, .672), (62, .722), (52, .738), (16, .690)], .6 if q == 0 else 0)
        c, p = lamp(skb, cf(s), hl, [([(17, .683), (54, .729)], 'lampf', .008), ([(18, .650), (44, .674)], 'lampf', .006), ([(55, .705), (60, .722)], 'amber', .012)], [(24, .668), (33, .680)], .019, depth=.055); C.append(c); P += p
        if q == 0: P += [patch(skb, cf(s), k_([(36, .34), (60, .37), (57, .47), (47, .46)], .8), 'trim', .002), strip(skb, cf(s), [(39, .375), (57, .395)], 'lampf', .010, .004)]
        tl = k_([(23, .830), (60, .840), (72, .905), (66, .965), (23, .960)], .8 if q == 0 else 0)
        c, p = lamp(skb, cr(s), tl, [([(26, .947), (66, .950)], 'lampr', .012), ([(26, .845), (26, .945)], 'lampr', .3 * .04), ([(28, .910), (62, .915)], 'lampr', .032), ([(28, .868), (44, .872)], 'lampw', .024), ([(46, .872), (62, .885)], 'amber', .024)], (), back='trim', flat='lampr', depth=.045); C.append(c); P += p
        if q == 0: P += [strip(skb, cr(s), [(28, .45), (46, .46)], 'lampr', .016, .003)]
        P += [strip(skb, 'left' if s > 0 else 'right', [(S['xr'] + .45, .235), (S['xf'] - .44, .235)], 'trim', .045, .004)] if q < 2 else []
    if q == 0:
        P += [plate(skb, 'front', .455), patch(skb, 'rear', k_([(-.38, .775), (.38, .775), (.36, .93), (-.36, .93)], .03), 'trim', -.001 + .0022), strip(skb, 'rear', [(-.50, .950), (.50, .950)], 'chrome', .016, .008), plate(skb, 'rear', .855), patch(skb, 'rear', k_([(-.62, .29), (.62, .29), (.70, .40), (-.70, .40)], .03), 'black', .003)]
        P += [strip(skb, 'rear', [(-.625, .815), (-.60, .74), (.60, .74), (.625, .815)], 'seam', .006), strip(skb, 'left', k_([(-1.80, .86), (-1.62, .86), (-1.62, .985), (-1.80, .985)], .03), 'seam', .005, .001, True)] + [strip(skc, v, [(.60, 1.004), (-1.46, 1.070)], 'chrome', .012, .005) for v in ('left', 'right')]
        P += [lathe([(.036, .03), (.046, .02), (.046, -.12), (.040, -.125), (.038, -.02)], 'chrome', 20, (at(skb, 'rear', s * .56, .34)[0].x + .095, s * .56, .34), 'x') for s in (1, -1)] + [cyl(.039, .01, (at(skb, 'rear', s * .56, .34)[0].x - .006, s * .56, .34), 'dark', 16, 'x') for s in (1, -1)] + wipers(S, skc, ((-.02, .56), (-.60, .58)), 1.05) + [rbox((-1.02, 0, 1.425), (.15, .035, .055), 'paint', .014, 3, taper=lambda x, y, z: (x * (1 - .4 * (z + 1) / 2) - .2 * (z + 1), y, z))]
    elif q == 1: P += [patch(skb, 'rear', [(-.26, .80), (.26, .80), (.26, .905), (-.26, .905)], 'plate', .010), patch(skb, 'front', [(-.26, .42), (.26, .42), (.26, .53), (-.26, .53)], 'plate', .016), patch(skb, 'rear', [(-.62, .29), (.62, .29), (.70, .40), (-.70, .40)], 'black', .004)]
    return C, P

LC.update(cf=(1.72, .33), cr=(-2.12, .33), hoodgap=[[(.86, s * .80), (1.05, s * .825), (2.02, s * .775)] for s in (1, -1)], lipa=(13, 167), fx=(-2.1, .75, 1.9), fl=(0, 2, 5, 7, 8, 9), fc=(0, 2, 3, 4, 6), hm='chrome', lipw=.030, wheel=lambda S: alloy(S['r'], S['rw'], S['rim'], 6, True, .046, .16, dish=.18, hub=.26))
SP.update(cf=(1.45, .20), cr=(-1.75, .20), mm='gloss', hoodgap=[[(.66, s * .735), (1.25, s * .665), (1.70, s * .60), (1.95, s * .44), (2.00, 0)] for s in (1, -1)], fx=(-1.5, -.3, .70, 1.7), fl=(0, 2, 4, 6, 7, 8), fc=(0, 2, 3, 4, 6), hm='trim', lipw=.018, wheel=lambda S: alloy(S['r'], S['rw'], S['rim'], 5, True, .026, .17, dish=.42, hub=.22))
SD.update(cf=(1.55, .22), cr=(-2.05, .22), hoodgap=[[(.88, s * .765), (1.4, s * .72), (1.8, s * .66), (2.02, s * .50), (2.075, 0)] for s in (1, -1)], fx=(-1.9, -.4, .85, 1.7), fl=(0, 2, 4, 6, 7, 8), fc=(0, 2, 3, 4, 6), lipw=.016, wheel=lambda S: alloy(S['r'], S['rw'], S['rim'], 10, False, .044, dish=.22, hub=.26, width2=.8))
CARS = {'landcruiser': (lambda: modern(LC, face_lc), ('hero', 'low', 'far')), 'sport': (lambda: modern(SP, face_sp), ('hero', 'low', 'far')), 'sedan': (lambda: modern(SD, face_sd), ('hero', 'low', 'far'))}
