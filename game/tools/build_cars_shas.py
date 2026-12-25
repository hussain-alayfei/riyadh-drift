"""The Shas: single-cab pickup. Length 5.23, width 1.87, height 1.96, wheelbase 3.18 m (published sizes of the 79-series single cab);
the track (1.50 mean), overhangs, window outlines and bed height are read from photos and drawings, so they are estimates."""
from build_cars import *
S = dict(xf=1.41, xr=-1.77, r=.40, rw=.255, ty=.75, arch=.475, rim=.218)
XN, XT, XB = 2.13, -2.93, -.715                       # grille face, tail, back of the cab

def swell(x, y, z, xw, a):
    """the wings bulge out round the wheels"""
    if abs(y) < .7: return 0
    d = math.hypot(x - xw, max(0, z - .43)); return a * math.exp(-(max(0, d - .47) / .16) ** 2) * min(1, max(0, (1.10 - z) / .12))
def shas():
    q = Q.q; P = []; r = S['r']; zb = .56
    # ---- front wings, bonnet and doors in one skin. Lines go from the middle of the floor round to the middle of the bonnet
    body = loft('body', [
        [(XB, 0, zb)], [(XB, .62, zb)],
        [(XB, .80, .53), (.66, .80, .53), (.95, .80, .56), (2.13, .80, .66)],
        [(XB, .842, .66), (.60, .842, .66), (1.0, .855, .70), (1.41, .868, .74), (2.13, .845, .78)],
        [(XB, .846, 1.085), (.70, .846, 1.085), (1.05, .86, 1.09), (1.45, .87, 1.09), (2.13, .845, 1.045)],
        [(XB, .838, 1.13), (.72, .838, 1.13), (.86, .80, 1.12), (.95, .79, 1.118), (2.13, .775, 1.07)],
        [(XB, .825, 1.255), (.70, .825, 1.255), (.80, .72, 1.225), (.86, .668, 1.13), (2.13, .615, 1.08)],
        [(XB, .80, 1.275), (.72, .80, 1.275), (.80, .69, 1.262), (.86, .650, 1.205), (2.13, .597, 1.135)],
        [(XB, .40, 1.28), (.76, .40, 1.275), (.86, .34, 1.232), (1.5, .33, 1.222), (2.13, .32, 1.168)],
        [(XB, 0, 1.285), (.76, 0, 1.28), (.86, 0, 1.240), (1.5, 0, 1.232), (2.13, 0, 1.176)]],
        XB, XN, R=[0, .03, .05, .06, .045, .03, .03, .035, .1, 0], B=[0, 0, 0, .006, .002, 0, 0, .002, 0], ends=(.03, .045), at=(.70, .76, .80, .86, .9), step=.05, ns=3, na=3, curve=lin1 if q == 2 else pch,
        deform=lambda x, y, z: (x - (max(0, x - 1.2) / .93) ** 2 * (.075 * (abs(y) / .85) ** 3 + max(0, z - 1.0) * .22), y + math.copysign(swell(x, y, z, S['xf'], .045), y), z))
    # ---- cab: stacked from the belt to the roof, so the pillars and the upright screen come out right
    cab = loft('cab', [
        [(1.24, 0, .815), (1.30, 0, .785), (1.86, 0, .425), (1.95, 0, .36)],
        [(1.24, .66, .775), (1.30, .655, .745), (1.86, .56, .39), (1.95, .54, .33)],
        [(1.24, .82, .70), (1.30, .81, .665), (1.86, .685, .32), (1.95, .65, .27)],
        [(1.24, .822, 0), (1.30, .815, 0), (1.86, .70, -.05), (1.95, .665, -.05)],
        [(1.24, .815, XB + .01), (1.30, .81, XB + .012), (1.86, .69, XB + .05), (1.95, .655, XB + .08)],
        [(1.24, 0, XB), (1.30, 0, XB + .002), (1.86, 0, XB + .04), (1.95, 0, XB + .07)]],
        1.24, 1.93, axis='z', R=[0, .10, .08, .5, .10, 0], B=[.004, 0, 0, 0, .004], ends=(0, .075), step=.05, ns=6, na=5, caps=(False, True), grid=.07,
        deform=lambda x, y, z: (x, y, z + (max(0, z - 1.80) / .13) * (.030 * (1 - (y / .72) ** 2) - .012 * ((x + .15) / .6) ** 2)))
    skb = Skin([body]); skc = Skin([cab]); sk = Skin([body, cab])
    if q == 2: return far(body, cab, sk)
    # ---- bed: an open steel box behind the cab
    bz0, bz1, bx0, bx1 = .74, 1.315, XT, XB - .035
    side = lambda y: [(bx0, y, 0)]
    bed = loft('bed', [[(bx0, 0, bz0)], [(bx0, .835, bz0)], [(bx0, .872, bz0 + .03)], [(bx0, .885, 1.0)], [(bx0, .880, bz1 - .045)], [(bx0, .870, bz1)], [(bx0, .80, bz1)], [(bx0, 0, bz1)]], bx0, bx1, R=[0, .02, .03, 0, .015, .018, .01, 0], B=[0, 0, 0, 0, 0, 0, 0], ends=(.035, .02), step=.06, ns=3, na=3, deform=lambda x, y, z: (x, y + math.copysign(swell(x, y, z, S['xr'], .028), y), z))
    if q < 2: bed = cut(bed, [prism('front', [(-.80, .90), (.80, .90), (.80, 1.6), (-.80, 1.6)], bx0 + .055, bx1 - .045, 'paint')])
    skd = Skin([bed])
    # ---- openings
    k = lambda pts, r_=.05: rpoly(pts, r_)
    side_win = k([(.585, 1.325), (.245, 1.835), (-.40, 1.835), (-.40, 1.325)], [.05, .06, .05, .05]); quarter = k([(-.475, 1.335), (-.475, 1.80), (-.60, 1.80), (-.60, 1.335)], .035); screen = k([(-.735, 1.305), (.735, 1.305), (.605, 1.86), (-.605, 1.86)], .07); back = k([(-.50, 1.40), (.50, 1.40), (.47, 1.78), (-.47, 1.78)], .06)
    if q == 0:
        shell(cab, .028)
        cut(cab, [prism('left', side_win, -2, 2, 'dark'), prism('left', quarter, -2, 2, 'dark'), prism('front', screen, .1, 2, 'dark'), prism('front', back, -2, -.5, 'dark')], True)
        cav = prism('top', [(-.64, -.755), (.62, -.755), (.74, -.60), (.74, .60), (.62, .755), (-.64, .755)], .66, 1.6, 'inside'); body = cut(body, [cav])
    P += [patch(skc, 'left', side_win, 'glass', pick(-.012, .004)), patch(skc, 'right', side_win, 'glass', pick(-.012, .004)), patch(skc, 'left', quarter, 'glass', pick(-.012, .004)), patch(skc, 'right', quarter, 'glass', pick(-.012, .004)), patch(skc, 'front', screen, 'glass', pick(-.012, .004)), patch(skc, 'rear', back, 'glass', pick(-.012, .004))]
    if q == 0:                                                          # rubber round every pane, and the black edge of the screen
        for v in ('left', 'right'): P += [strip(skc, v, side_win, 'trim', .022, .003, True), strip(skc, v, quarter, 'trim', .018, .003, True), strip(skc, v, [(-.437, 1.31), (-.437, 1.86)], 'trim', .05, .002)]
        P += [strip(skc, 'front', screen, 'trim', .032, .003, True), strip(skc, 'rear', back, 'trim', .026, .003, True), strip(skc, 'front', [(y * .955, 1.305 + (z - 1.305) * .97 + .009) for y, z in screen], 'dark', .035, -.0105, True)]
    # ---- wheel openings
    body = cut(body, arch_cut(S['xf'], r + .03, S['arch'], .36, 1.3)); bed = cut(bed, arch_cut(S['xr'], r + .03, S['arch'] - .02, .42, 1.3))
    P += arch_lip(skb, S['xf'], r + .03, S['arch'], 'paint', .05, .026, 17, 183, .60, .04) + arch_lip(skd, S['xr'], r + .03, S['arch'] - .02, 'paint', .045, .024, 26, 156, .76, .04)
    # ---- face: a black panel between two round lamps, square and upright
    face = k([(-.735, .775), (.735, .775), (.735, 1.045), (-.735, 1.045)], .05); mid = k([(-.435, .80), (.435, .80), (.435, 1.022), (-.435, 1.022)], .025)
    if q == 0: body = cut(body, [pocket(skb, 'front', face, .035, 'trim')]); sf = Skin([body]); body = cut(body, [pocket(sf, 'front', mid, .05, 'dark')])
    else: P.append(patch(skb, 'front', face, 'trim', .005)); sf = skb
    P += [strip(skb, 'front', face, 'chrome', .016, .004, True)] if q == 0 else []
    if q == 0:
        for z in (.838, .874, .911, .948, .985): P.append(rbox((2.062 + (z - .9) * -.05, 0, z), (.018, .872, .015), 'trim', .004))
        for y in (-.29, -.145, 0, .145, .29): P.append(rbox((2.052, y, .911), (.016, .012, .215), 'trim', .003))
    for s in (1, -1):
        h, _ = at(skb, 'front', s * .585, .91); x = h.x if h else 2.05
        if q == 0:
            c = (x - .012, s * .585, .91)
            P += [lathe([(.104, .012), (.112, .016), (.118, .012), (.118, -.03)], 'chrome', 48, c, 'x'), lathe([(.104, .010), (.098, -.030), (.080, -.045), (0, -.055)], 'chrome', 40, c, 'x'), lathe([(0, .028), (.05, .024), (.085, .015), (.104, .006)], 'lens', 40, c, 'x')]
            P += [ring((c[0] + .001, c[1], c[2]), .089, .0065, 'lampf', 40, 8), lathe([(0, .010), (.030, .004), (.036, -.012), (.036, -.05)], 'lampf', 28, (c[0] - .008, c[1], c[2] + .004), 'x'), lathe([(.038, .002), (.046, .002), (.050, -.04)], 'trim', 28, (c[0] - .008, c[1], c[2] + .004), 'x')]
        else: P.append(lathe([(0, .004), (.105, .002), (.115, -.02)], 'lampf', 12, (x + .008, s * .585, .91), 'x'))
    v = ('c', 1.90, .62)                                                 # indicators on the corners of the wings
    for s in (1, -1): P += [patch(skb, (*v, 1, s), k([(26, .845), (78, .845), (78, .975), (26, .975)] if q else [(27, .85), (76, .85), (76, .972), (27, .972)], .5 if q else .02), 'amber', .006)] + ([strip(skb, (*v, 1, s), [(27, .85), (76, .85), (76, .972), (27, .972)], 'trim', .012, .007, True)] if q == 0 else [])
    # ---- bumpers of folded steel, tow eyes, number plates
    bump = loft('bumper', [[(.0, 0, .515)], [(0, .84, .53)], [(0, .905, .56)], [(0, .905, .69)], [(0, .86, .725)], [(0, 0, .735)]], 1.98, 2.30, R=[0, .03, .03, .03, .02, 0], ends=(.0, .035), step=.05, ns=5, na=3, m='black', deform=lambda x, y, z: (x - .22 * (abs(y) / .9) ** 3.2 - (z - .73) * -.05, y, z))
    P.append(bump); skf = Skin([bump])
    if q == 0:
        P += [patch(skf, 'front', k([(-.60, .555), (-.30, .555), (-.30, .60), (-.60, .60)], .02), 'dark', .002), patch(skf, 'front', k([(.60, .555), (.30, .555), (.30, .60), (.60, .60)], .02), 'dark', .002)]
        for s in (1, -1):
            P += [lathe([(0, .012), (.03, .010), (.042, 0), (.046, -.01)], 'lampf', 24, (2.262 - .04, s * .655, .625), 'x'), lathe([(.046, .004), (.056, .008), (.060, 0), (.06, -.03)], 'trim', 24, (2.262 - .04, s * .655, .625), 'x'), tube([(2.20, s * .40, .50), (2.31, s * .40, .49), (2.31, s * .47, .49), (2.20, s * .47, .50)], .011, 'trim', 8, .03)]
        P += [rbox((2.292, 0, .628), (.02, .56, .145), 'trim', .006)]
    # ---- gaps between the panels
    if q == 0:
        for v in ('left', 'right'):
            sg = 1 if v == 'left' else -1
            P += [strip(sk, v, [(.70, 1.262), (.70, .62), (.655, .585), (-.35, .585), (-.425, .66), (-.425, 1.262)], w=.007), strip(skc, v, [(.655, 1.265), (.268, 1.868), (-.425, 1.868), (-.425, 1.262)], w=.006)]
            P += [strip(skb, v, [(.70, 1.115), (2.0, 1.075)], 'seam', .004, .001)]
            h, n = at(skb, v, -.31, 1.165); P += [patch(skb, v, k([(-.385, 1.140), (-.235, 1.140), (-.235, 1.190), (-.385, 1.190)], .02), 'seam', .002), rbox((-.31, h.y + sg * .024, 1.166), (.165, .018, .026), 'trim', .008, 3), rbox((-.382, h.y + sg * .010, 1.166), (.022, .034, .026), 'trim', .006), rbox((-.238, h.y + sg * .010, 1.166), (.022, .034, .026), 'trim', .006), cyl(.011, .006, (-.31, h.y + sg * .004, 1.105), 'chrome', 14)]
            for z in (.80, 1.18): P.append(rbox((.712, sg * .853, z), (.05, .014, .075), 'paint', .005))        # hinges on the outside
            # stickers along the side, like the ones it leaves the showroom with
            for z0, z1, m in ((.955, .985, 'stripe'), (.935, .947, 'trim')): P += [patch(skb, v, [(-.70, z0), (.66, z0), (.66, z1), (-.70, z1)], m, .0016), patch(skd, v, [(-1.24, z0), (-.76, z0), (-.76, z1), (-1.24, z1)], m, .0016), patch(skd, v, [(-2.80, z0 + .02), (-2.28, z0), (-2.28, z1), (-2.80, z1 + .004)], m, .0016)]
            P += [strip(skd, v, [(-2.90, 1.268), (-.78, 1.268)], 'seam', .005, .001), strip(skd, v, [(-2.90, .80), (-2.27, .80)], 'seam', .004, .001), strip(skd, v, [(-1.27, .80), (-.78, .80)], 'seam', .004, .001)]
            P += [strip(skb, v, [(.96, 1.0), (1.10, 1.0)], 'dark', .02, .002)] if False else []
        P += [strip(skb, 'top', [(.875, s * .655), (2.09, s * .60)], w=.007) for s in (1, -1)] + [strip(skb, 'top', [(.872, -.655), (.872, .655)], w=.010)]
        P += [patch(skb, 'top', [(.775, -.64), (.862, -.64), (.862, .64), (.775, .64)], 'trim', .006), rbox((.93, -.33, 1.243), (.012, .20, .008), 'black', .002), rbox((.93, .33, 1.243), (.012, .20, .008), 'black', .002)]
        for s in (1, -1): P += [strip(skb, 'top', [(.98, s * .30), (1.95, s * .27)], 'paint', .035, .006), rbox((1.72, s * .66, 1.128), (.05, .03, .03), 'black', .006)]
    else:
        for v in ('left', 'right'): P += [strip(sk, v, [(.70, 1.26), (.70, .60), (-.425, .60), (-.425, 1.26)], w=.014)]
    # ---- wipers, mirrors, drip rails, aerial, snorkel
    if q == 0:
        for y0 in (-.08, .50): P += [tube([(.80, y0, 1.275), (.745, y0 - .22, 1.352), (.735, y0 - .44, 1.362)], .006, 'black', 6, .02), tube([(.752, y0 - .02, 1.345), (.742, y0 - .50, 1.348)], .005, 'black', 6, 0)]
        for s in (1, -1):
            P += [tube([(.62, s * .800, 1.33), (.60, s * .92, 1.35), (.60, s * .92, 1.60), (.50, s * .765, 1.53)], .010, 'black', 8, .05), tube([(.700, s * .775, 1.262), (.345, s * .690, 1.860), (.18, s * .690, 1.905), (-.62, s * .680, 1.900), (-.66, s * .69, 1.85)], .010, 'paint', 8, .10)]
            P += [rbox((.60, s * .985, 1.475), (.085, .155, .245), 'trim', .03, 4, taper=lambda x, y, z: (x * (1 - .25 * abs(z)), y, z)), rbox((.555, s * .985, 1.475), (.006, .132, .215), 'chrome', .002)]
        P += [tube([(.60, .80, 1.29), (.38, .735, 1.62), (.12, .705, 2.18)], .003, 'black', 6, 0)]
        sn = [tube([(1.12, -.875, 1.00), (.86, -.880, 1.06), (.695, -.872, 1.24), (.335, -.752, 1.86), (.31, -.752, 2.02)], .042, 'trim', 14, .14), rbox((1.14, -.872, 1.00), (.30, .055, .115), 'trim', .025, 3), rbox((.325, -.752, 2.055), (.155, .12, .125), 'trim', .025, 3, taper=lambda x, y, z: (x * (1 + .12 * z), y, z)), rbox((.408, -.752, 2.06), (.006, .095, .095), 'dark', .002)] + [rbox((.52 - .13 * i, -.795 + .025 * i, 1.54 + .22 * i), (.05, .10, .025), 'trim', .004) for i in (0, 1)]
        snork = join(sn, 'snorkel')
    else:
        for s in (1, -1): P += [rbox((.60, s * .985, 1.475), (.08, .155, .245), 'trim', 0), rbox((.60, s * .87, 1.45), (.03, .14, .03), 'trim', 0)]
        P += [rbox((.52, -.815, 1.56), (.07, .07, .62), 'trim', 0, rot=(0, -.52, 0)), rbox((.33, -.752, 1.98), (.14, .11, .24), 'trim', 0)]
    # ---- bed details: ribs, tailgate, lamps, rails and the guard behind the cab
    zt = bz1
    if q == 0:
        P += [rbox(((bx0 + bx1) / 2, y, .912), (bx1 - bx0 - .14, .05, .018), 'paint', .006) for y in [-.66 + .165 * i for i in range(9)]]
        for x in (-1.77,):
            for s in (1, -1): P.append(rbox((x, s * .70, 1.0), (.86, .22, .22), 'paint', .06, 3, taper=lambda a, b, c: (a * (1 - .22 * (c + 1) / 2), b, c)))
        for s in (1, -1):
            P += [rbox((x, s * .802, 1.10), (.05, .02, .36), 'paint', .006) for x in (-2.55, -1.02)]
            P += [tube([(XB - .07, s * .845, zt), (XB - .07, s * .845, zt + .115), (XT + .06, s * .845, zt + .115), (XT + .06, s * .845, zt)], .0165, 'chrome', 12, .07)] + [tube([(x, s * .845, zt), (x, s * .845, zt + .115)], .012, 'chrome', 10, 0) for x in (-1.45, -2.18)] + [cyl(.028, .008, (x, s * .845, zt + .003), 'chrome', 14, 'z') for x in (XB - .07, -1.45, -2.18, XT + .06)]
        P += [tube([(XB - .075, -.72, zt), (XB - .075, -.72, 1.90), (XB - .075, .72, 1.90), (XB - .075, .72, zt)], .019, 'black', 12, .12), tube([(XB - .075, -.715, 1.60), (XB - .075, .715, 1.60)], .013, 'black', 10, 0)] + [tube([(XB - .075, y, 1.31), (XB - .075, y, 1.60)], .011, 'black', 8, 0) for y in (-.45, -.15, .15, .45)]
        # tailgate: a pressed frame, hinges and chain hooks
        P += [strip(skd, 'rear', [(-.765, 1.312), (-.765, .80), (.765, .80), (.765, 1.312)], w=.009), strip(skd, 'rear', k([(-.66, .88), (.66, .88), (.66, 1.22), (-.66, 1.22)], .05), 'seam', .006, .001, True), strip(skd, 'rear', k([(-.62, .915), (.62, .915), (.62, 1.185), (-.62, 1.185)], .04), 'paint', .03, .008, True)]
        P += [rbox((XT - .008, 0, 1.262), (.03, .17, .034), 'trim', .008), rbox((XT + .02, .80, 1.24), (.05, .03, .03), 'black', .006), rbox((XT + .02, -.80, 1.24), (.05, .03, .03), 'black', .006)]
    else:
        for s in (1, -1): P += [rbox(((bx0 + bx1) / 2, s * .845, zt + .10), (bx1 - bx0 - .05, .03, .03), 'chrome', 0), rbox((S['xr'], s * .70, 1.0), (.86, .22, .22), 'paint', 0)] + [rbox((x, s * .845, zt + .05), (.024, .024, .10), 'chrome', 0) for x in (XT + .06, -2.18, -1.45, XB - .09)] + [rbox((XB - .075, s * .72, 1.60), (.035, .035, .60), 'black', 0)]
        P += [rbox((XB - .075, 0, z), (.03, 1.44, .035), 'black', 0) for z in (1.60, 1.89)] + [rbox((XB - .075, y, 1.45), (.02, .02, .30), 'black', 0) for y in (-.3, 0, .3)]     # the guard: open bars, the cab's window shows behind them
        P += [strip(skd, 'rear', [(-.765, 1.30), (-.765, .81), (.765, .81), (.765, 1.30)], w=.014), rbox((XT - .008, 0, 1.262), (.03, .17, .034), 'trim', 0)]
    for s in (1, -1):                                                    # tall lamps on the corners of the bed
        y0, y1 = sorted((s * .782, s * .866)); z0, z1 = .87, 1.155
        P += [rbox((XT - .012, s * .824, (z0 + z1) / 2), (.045, .098, z1 - z0 + .02), 'trim', .012, 3), rbox((XT - .030, s * .824, z1 - .075), (.03, .080, .125), 'lampr', .010, 3), rbox((XT - .030, s * .824, z1 - .175), (.03, .080, .058), 'amber', .008, 3), rbox((XT - .030, s * .824, z0 + .042), (.03, .080, .062), pick('lampw', 'white'), .008, 3)]
    P += [rbox((XT - .045, 0, .60), (.15, 1.66, .115), 'black', .02, 3), rbox((XT - .05, 0, .661), (.13, 1.0, .010), 'trim', .003)] + [rbox((XT - .02, s * .58, .66), (.05, .06, .12), 'black', .01) for s in (1, -1)]
    P += [rbox((XT - .012, 0, .765), (.018, .56, .145), 'trim', .006)] if q == 0 else [patch(skd, 'rear', [(-.26, .76), (.26, .76), (.26, .86), (-.26, .86)], 'plate', .02)]
    # ---- frame, axles, leaf springs, tank, exhaust, mud flaps: he stands high, so all of it shows
    for s in (1, -1):
        P += [rbox((-.36, s * .43, .58), (5.0, .07, .13), 'under', .008), rbox((S['xr'] - .56, s * .80, .50), (.012, .30, .42), 'black', .004), rbox((S['xf'] - .545, s * .80, .50), (.012, .24, .30), 'black', .004)]
        if q == 0: P += [tube([(S['xr'] + .62, s * .56, .56), (S['xr'] + .3, s * .56, .50), (S['xr'], s * .56, .475), (S['xr'] - .3, s * .56, .50), (S['xr'] - .66, s * .56, .57)], .028, 'under', 8, .1), cyl(.028, .42, (S['xr'] + .10, s * .47, .66), 'under', 10, 'z'), rbox((.14, s * .80, .475), (1.02, .15, .035), 'trim', .010, 3), rbox((.45, s * .70, .50), (.04, .2, .05), 'under', .004), rbox((-.2, s * .70, .50), (.04, .2, .05), 'under', .004)]
    P += [cyl(.055, 1.36, (S['xr'], 0, .40), 'under', 16), cyl(.05, 1.36, (S['xf'], 0, .40), 'under', 16), rbox((-.1, 0, .60), (3.6, .8, .10), 'under', 0)]
    if q == 0:
        P += [lathe([(0, .16), (.07, .15), (.14, .09), (.165, 0), (.14, -.09), (.07, -.13), (.05, -.14)], 'under', 24, (S['xr'], .06, .40), 'x'), lathe([(0, .13), (.09, .11), (.13, 0), (.09, -.10), (.05, -.12)], 'under', 20, (S['xf'], .22, .40), 'x'), tube([(S['xr'] + .1, 0, .43), (.1, 0, .56)], .035, 'under', 12, 0), rbox((-.95, -.36, .53), (.95, .34, .24), 'under', .04, 3), cyl(.10, .62, (-1.05, .30, .55), 'under', 18, 'x'), tube([(-1.3, .30, .55), (-1.55, .33, .66), (-2.25, .33, .66), (-2.6, .52, .55), (-2.93, .56, .54)], .029, 'under', 12, .12), lathe([(.026, -.03), (.029, .02), (.026, .02)], 'dark', 14, (-2.93, .56, .54), 'x')]
        P += [lathe([(.215, -.10), (.36, -.11), (.385, -.06), (.385, .06), (.36, .11), (.215, .10)], 'tire', 32, (-2.50, 0, .62), 'z', close=True)]
        P += cabin_inside()
    if q: [tidy(o, 2.5) for o in (body, cab, bed)]
    sm(body, 32); sm(cab, 35); sm(bed, 32)
    return finish([body, cab, bed] + P, [snork] if q == 0 else [])

def cabin_inside():
    """bench, dashboard, wheel and a driver-less cab: plain, but it is there when light falls through the glass"""
    P = [rbox((-.10, 0, .70), (1.2, 1.4, .04), 'inside', 0)]
    for y, w in ((.36, .56), (-.22, .92)): P += [rbox((-.13, y, .86), (.52, w, .20), 'inside', .05, 3), rbox((-.44, y, 1.17), (.16, w, .60), 'inside', .06, 3, rot=(0, -.22, 0)), rbox((-.52, y + (.0 if y > 0 else .16), 1.545), (.09, .26, .17), 'inside', .04, 3, rot=(0, -.2, 0))]
    P += [rbox((-.55, -.38, 1.545), (.09, .26, .17), 'inside', .04, 3, rot=(0, -.2, 0)), rbox((.55, 0, 1.13), (.34, 1.46, .27), 'trim', .06, 4), rbox((.40, .36, 1.235), (.20, .36, .08), 'trim', .03, 3), rbox((.372, 0, 1.12), (.02, .30, .16), 'dark', .01)]
    P += [ring((0, 0, 0), .19, .014, 'trim', 32, 8), rbox((0, 0, 0), (.03, .13, .10), 'trim', .012), rbox((0, 0, .0), (.012, .36, .03), 'trim', .005), rbox((0, 0, -.09), (.012, .03, .18), 'trim', .005)]
    for o in P[-4:]: o.data.transform(Matrix.Translation((.27, .36, 1.235)) @ Matrix.Rotation(-.55, 4, 'Y'))
    P += [tube([(.45, .36, 1.12), (.29, .36, 1.22)], .022, 'trim', 10, 0), rbox((.42, 0, 1.76), (.03, .22, .06), 'trim', .012)]
    return P
def finish(parts, more=()):
    if Q.q == 0:
        w = steel_wheel(S['r'], S['rw'], S['rim'], 'rim'); c = caliper(S['r'], S['rw']); return [join(parts, 'body'), w, c, *more]
    return [join(parts + place_wheels(steel_wheel(S['r'], S['rw'], S['rim'], 'rim'), S), 'body')]
def far(body, cab, sk):
    P = [body, cab, rbox((-1.84, 0, .82), (2.17, 1.74, .16), 'paint', 0), rbox((-2.90, 0, 1.03), (.06, 1.76, .57), 'paint', 0), rbox((-.79, 0, 1.03), (.06, 1.76, .57), 'paint', 0), *[rbox((-1.84, s * .85, 1.03), (2.17, .06, .57), 'paint', 0) for s in (1, -1)], rbox((-.35, 0, .56), (4.9, 1.0, .16), 'under', 0), rbox((2.16, 0, .63), (.2, 1.78, .2), 'black', 0), patch(sk, 'front', [(-.73, .78), (.73, .78), (.73, 1.04), (-.73, 1.04)], 'trim', .01), rbox((-2.95, 0, .60), (.14, 1.66, .11), 'black', 0)]
    P += [patch(sk, 'front', [(-.72, 1.31), (.72, 1.31), (.60, 1.86), (-.60, 1.86)], 'glass', .012), patch(sk, 'rear', [(-.50, 1.40), (.50, 1.40), (.47, 1.78), (-.47, 1.78)], 'glass', .012)] + [patch(sk, v, [(.56, 1.33), (.24, 1.82), (-.55, 1.82), (-.55, 1.33)], 'glass', .012) for v in ('left', 'right')]
    for s in (1, -1):
        P += [obj('l', [(2.12, s * .585 + .11 * a, .91 + .11 * b) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(0, 1, 2, 3)], ['lampf'], smooth=0), obj('l', [(-2.945, s * .82 + .045 * a, 1.03 + .11 * b) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(3, 2, 1, 0)], ['lampr'], smooth=0)]
    P += simple_wheels(S)
    return [shrink(join(P, 'body'), 590)]
CARS = {'shas': (shas, ('hero', 'low', 'far'))}
