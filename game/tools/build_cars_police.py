"""The impatient family saloon and the two patrol cars. Low (< 4000 triangles) and far (< 600) models only; low is what stands in the mirror.
Family saloon: an own shape, no badge. Size 4.825 x 1.825 x 1.47, wheelbase 2.775: published size of a common Japanese saloon of 2012-17, the one that fills the streets of Riyadh. Outlines by eye.
Patrol cars, seen on:
  carscoops.com, Feb 2024 (defence show in Riyadh): a saloon with black body, white door panels, a big slanted black word on the doors, a word on the bonnet, white mirrors; behind it a white big wagon whose rear third
    is dark, cut off by a slanted edge with thin blue-green stripes, a black push bar, a light bar on the roof: blue on the car's right, white in the middle, red on its left
  spa.gov.sa N2406514, Sept 2025: patrol pickup with black push bar with two uprights and a flat, wide light bar
GUESS: no photo of 2023 to 2026 of a car of the traffic police was found. Its livery here is that of the 2024 saloon with the word of the traffic police on it. The wagon says 'police'.
No crest, no emblem, no maker's badge. The words are simple faces cut from the game's own free font (build_cars_words.py)."""
from build_cars import *
from build_cars_modern import LC, SD, modern, face_sd, face_lc, corner
from build_cars_traffic import W1
from build_cars_words import WORDS
from mathutils.geometry import tessellate_polygon
T = ('low', 'far')
def dye(skin, view, poly, m, ok=lambda c: True): inlay(skin, view, poly, m, lambda n, c: n == 'paint' and ok(c))     # colour on what is still paint: glass, lamps and gaps stay
def word(skin, view, text, c, h, m, right=1, slant=0, lift=.007, up=1):
    """a word laid on the skin. c = middle of its lower edge in the numbers of the view, h = height, right = which way it reads; on 'top' it reads along y"""
    if Q.q != 1: return []
    area = lambda p: sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p))); C = WORDS[text]; big = max(C, key=lambda p: abs(area(p))); sg = 1 if area(big) > 0 else -1
    V, F = [], []; outer = [p for p in C if area(p) * sg > 0]; holes = [p for p in C if area(p) * sg < 0]
    for o in outer:
        g = [o] + [q for q in holes if inside(o, *q[0])]; pts = [p for q in g for p in q]; b = len(V)
        for x, y in pts:
            u = (x + slant * y) * h * right; w = y * h * up; a = (c[0] + w, c[1] + u) if view == 'top' else (c[0] + u, c[1] + w); p, _ = at(skin, view, *a, lift)
            if p is None: raise ValueError(f'{text} runs off the skin at {a}')
            V.append(p)
        F += [[b + i for i in t] for t in tessellate_polygon([[Vector((*p, 0)) for p in q] for q in g])]
    d = -Vector(rays(view, *c)[1]); F = [f if (V[f[1]] - V[f[0]]).cross(V[f[2]] - V[f[0]]).dot(d) > 0 else f[::-1] for f in F]; return [obj('word', V, F, [m], smooth=0, fix=False)]
def bar(skin, v, x, z, w, h):
    """from afar a word is a dark line"""
    s = 1 if v == 'left' else -1; q = [at(skin, v, a, b, .02)[0] for a, b in ((x - w / 2, z), (x + w / 2, z), (x + w / 2, z + h), (x - w / 2, z + h))]; return obj('bar', q, [(0, 1, 2, 3)[::-s]], ['police'], smooth=0, fix=False)
def lightbar(x, z, w, l=.27, h=.085):
    """black base, red on the car's left, blue on its right, white in the middle"""
    y = w / 2; P = [rbox((x, s * y * .56, z + h / 2 + .03), (l, y * .80, h), m, 0, taper=lambda a, b, c: (a * (1 - .22 * (c + 1) / 2), b, c)) for s, m in ((1, 'bar_r'), (-1, 'bar_b'))]
    return P + [rbox((x, 0, z + h / 2 + .03), (l * .92, y * .32, h * .9), 'lampw' if Q.q == 1 else 'white', 0), rbox((x, 0, z + .018), (l * 1.05, w * 1.0, .036), 'black', 0)]
def pushbar(x, y, z0, z1, lamps):
    b = lambda c, s: rbox(c, s, 'black', 0); P = [b((x, s * y, (z0 + z1) / 2), (.07, .06, z1 - z0)) for s in (1, -1)] + [b((x + .005, 0, z1 - .03), (.06, y * 2 + .5, .055)), b((x + .005, 0, z0 + (z1 - z0) * .45), (.05, y * 2, .045))]
    return P + ([rbox((x + .038, s * y * .55, z1 - .03), (.02, y * .5, .04), m, 0) for s, m in ((1, 'bar_r'), (-1, 'bar_b'))] if lamps else [])

# ---------------------------------------------------------------- the family saloon
FA = dict(SD, id='family', xf=1.3875, xr=-1.3875, r=.332, rw=.215, ty=.785, rim=.212, arch=.380, x=(-2.49, 2.335), wheel=W1['wheel'], swell=(.014, .012),
    body=[[(0, 0, .19)], [(0, .64, .19)], [(-2.46, .76, .31), (-1.9, .82, .25), (-.8, .85, .19), (1.0, .85, .19), (1.9, .81, .20), (2.32, .70, .23)], [(-2.46, .82, .44), (-1.9, .86, .37), (-.8, .878, .31), (1.0, .878, .31), (1.9, .85, .32), (2.32, .76, .34)],
        [(-2.46, .838, .68), (-1.39, .893, .645), (.1, .897, .615), (1.39, .893, .60), (1.9, .86, .585), (2.32, .77, .56)], [(-2.46, .83, .945), (-1.39, .886, .93), (.1, .882, .885), (1.39, .872, .845), (1.9, .825, .80), (2.32, .735, .725)],
        [(-2.46, .775, 1.045), (-1.65, .82, 1.06), (-.85, .845, 1.02), (.1, .848, .985), (1.0, .832, .965), (1.5, .80, .935), (1.9, .75, .89), (2.32, .66, .79)], [(-2.46, .46, 1.08), (-1.65, .48, 1.095), (-.85, .48, 1.035), (.1, .48, 1.0), (1.0, .48, 1.02), (1.5, .48, .99), (1.9, .46, .935), (2.32, .42, .82)],
        [(-2.46, 0, 1.087), (-1.65, 0, 1.102), (-.85, 0, 1.045), (.1, 0, 1.01), (1.0, 0, 1.028), (1.5, 0, 1.0), (1.9, 0, .947), (2.32, 0, .83)]],
    nose=lambda x, y, z: x - (max(0, x - 1.5) / .83) ** 2 * (.20 * (abs(y) / .78) ** 2.4 + max(0, z - .66) * .42 + max(0, .34 - z) * .30) + (max(0, -1.9 - x) / .59) ** 2 * (.12 * (abs(y) / .84) ** 2.8 + max(0, z - .76) * .08 + max(0, .46 - z) * .30),
    cab=[[(.95, 0, 1.12), (1.00, 0, 1.03), (1.17, 0, .70), (1.355, 0, .33), (1.445, 0, .07)], [(.95, .60, 1.01), (1.00, .595, .92), (1.17, .55, .59), (1.355, .51, .23), (1.445, .46, -.03)], [(.95, .835, .79), (1.00, .82, .71), (1.17, .75, .42), (1.355, .665, .08), (1.445, .60, -.15)],
        [(.95, .862, -.35), (1.00, .848, -.35), (1.17, .78, -.35), (1.355, .70, -.35), (1.445, .635, -.35)], [(.95, .835, -1.47), (1.00, .82, -1.43), (1.17, .745, -1.26), (1.355, .655, -1.04), (1.445, .59, -.86)], [(.95, .66, -1.83), (1.00, .645, -1.76), (1.17, .595, -1.50), (1.355, .53, -1.20), (1.445, .47, -.97)], [(.95, 0, -1.92), (1.00, 0, -1.85), (1.17, 0, -1.59), (1.355, 0, -1.28), (1.445, 0, -1.04)]],
    cabz=(.95, 1.442), screen=[(-.745, 1.055), (.745, 1.055), (.585, 1.395), (-.585, 1.395)], back=[(-.63, 1.13), (.63, 1.13), (.52, 1.375), (-.52, 1.375)], side=[(.665, 1.04), (.11, 1.357), (-.86, 1.362), (-1.22, 1.20), (-1.33, 1.105)], pillars=[(-.26, -.23, .085), (-1.10, -.97, .035)],
    doors=[(.90, -.25), (-.25, -1.10)], zdoor=(.985, .32), hz=.87, handles=(-.05, -1.0), mir=(.72, .955, 1.085, (.12, .195, .14)), cf=(1.65, .22), cr=(-1.90, .22), fx=(-1.75, -.3, .95, 1.8))
def face_fa(S, skb, skc, sk):
    """big clear lamps beside a wide grille with bright bars: at 5 m in the mirror the lamps are what counts"""
    q = Q.q; cf = lambda s: corner(S, 1, s); cr = lambda s: corner(S, -1, s)
    P = [patch(skb, 'front', [(-.47, .725), (.47, .725), (.40, .56), (-.40, .56)], 'black'), patch(skb, 'front', [(-.50, .395), (.50, .395), (.60, .25), (-.60, .25)], 'black')]
    if q == 1: P += [patch(skb, 'front', [(-w, z), (w, z), (w, z + .018), (-w, z + .018)], 'chrome') for z, w in ((.585, .405), (.64, .43), (.695, .45))]
    for s in (1, -1):
        P += [patch(skb, cf(s), [(17, .585), (46, .60), (66, .705), (60, .765), (17, .725)], 'black')] if q == 1 else []
        P += [patch(skb, cf(s), [(19, .60), (36, .612), (39, .72), (19, .708)], 'lampf'), patch(skb, cf(s), [(41, .62), (48, .625), (61, .70), (57, .745), (43, .728)], 'lampf')] if q == 1 else [patch(skb, cf(s), [(17, .59), (46, .605), (64, .705), (58, .76), (17, .72)], 'lampf')]
        P += [patch(skb, cf(s), [(61.5, .707), (65, .713), (61, .752), (58.5, .745)], 'amber'), patch(skb, cf(s), [(31, .29), (56, .32), (53, .41), (35, .40)], 'black')] if q == 1 else []
        P += [patch(skb, cr(s), [(27, .80), (66, .815), (75, .90), (69, 1.0), (27, .985)], 'lampr')] + ([patch(skb, cr(s), [(29, .845), (45, .85), (45, .895), (29, .89)], 'lampw'), patch(skb, cr(s), [(47, .85), (62, .86), (64, .90), (47, .895)], 'amber'), patch(skb, 'left' if s > 0 else 'right', [(S['xr'] + .45, .235), (S['xf'] - .45, .235), (S['xf'] - .45, .285), (S['xr'] + .45, .285)], 'trim')] if q == 1 else [])
    if q == 1: P += [patch(skb, 'rear', [(-.44, .955), (.44, .955), (.44, .985), (-.44, .985)], 'chrome'), patch(skb, 'rear', [(-.31, .775), (.31, .775), (.31, .935), (-.31, .935)], 'trim'), patch(skb, 'rear', [(-.26, .80), (.26, .80), (.26, .91), (-.26, .91)], 'plate'), patch(skb, 'front', [(-.28, .415), (.28, .415), (.28, .545), (-.28, .545)], 'trim'), patch(skb, 'front', [(-.26, .43), (.26, .43), (.26, .53), (-.26, .53)], 'plate'), patch(skb, 'rear', [(-.60, .29), (.60, .29), (.66, .40), (-.66, .40)], 'black')]
    return [], P

# ---------------------------------------------------------------- the patrol cars
def patrol():
    """traffic police: black saloon with white doors"""
    S = dict(SD, id='patrol')
    def face(S, skb, skc, sk):
        C, P = face_sd(S, skb, skc, sk)
        for v in ('left', 'right'): dye(skb, v, [(.80, .20), (.80, 1.2), (-1.17, 1.2), (-1.17, .72), (-1.02, .50), (-1.00, .20)], 'white')     # both doors; the edge at the back follows the wheel arch
        for v in ('left', 'right'): dye(skc, v, [(.80, .9), (.80, 1.035), (-1.17, 1.085), (-1.17, .9)], 'white')
        dye(skc, 'top', [(.05, -.9), (.05, .9), (-1.02, .9), (-1.02, -.9)], 'white')
        if Q.q == 1:
            P += word(skb, 'left', 'المرور', (-.18, .47), .30, 'police', -1, .18) + word(skb, 'right', 'المرور', (-.18, .47), .30, 'police', 1, .18) + word(skb, 'top', 'المرور', (1.72, 0), .24, 'white', 1, 0, .007, -1) + word(skb, 'rear', 'المرور', (0, .545), .17, 'white', -1, 0, .016)
        else:
            P += [bar(skb, v, -.18, .60, .62, .14) for v in ('left', 'right')]
        return C, P + lightbar(-.36, 1.434, 1.12) + pushbar(2.30, .26, .26, .66, Q.q == 1) + [rbox((-1.50, s * .30, 1.075), (.05, .16, .04), m, 0) for s, m in ((1, 'bar_r'), (-1, 'bar_b')) if Q.q == 1]
    return modern(S, face)
def patrolsuv():
    """road security: white big wagon, the rear third dark behind a slanted edge with two stripes"""
    S = dict(LC, id='patrolsuv')
    def face(S, skb, skc, sk):
        C, P = face_lc(S, skb, skc, sk); e = lambda z, d=0: -1.62 + (z - .45) * .42 + d; back = lambda c: c.x < -1.7            # the slanted edge
        for v in ('left', 'right'):
            for k in (skb, skc): dye(k, v, [(e(.3), .3), (e(2.0), 2.0), (-2.9, 2.0), (-2.9, .3)], 'police')
            for d in (.10, .24): dye(skb, v, [(e(.3, d), .3), (e(1.3, d), 1.3), (e(1.3, d + .075), 1.3), (e(.3, d + .075), .3)], 'teal')
        dye(skb, 'rear', [(-1, .3), (1, .3), (1, 1.4), (-1, 1.4)], 'police', back); dye(skc, 'rear', [(-1, 1.0), (1, 1.0), (1, 2.0), (-1, 2.0)], 'police', back); dye(skc, 'top', [(-1.0, -1), (-1.0, 1), (-2.7, 1), (-2.7, -1)], 'police'); dye(skb, 'top', [(-1.2, -1), (-1.2, 1), (-2.9, 1), (-2.9, -1)], 'police'); dye(skb, 'front', [(-1.1, .3), (1.1, .3), (1.1, .74), (-1.1, .74)], 'trim', lambda c: c.x > 1.85)
        if Q.q == 1:
            P += word(skb, 'left', 'الشرطة', (-.10, .63), .31, 'police', -1, .18) + word(skb, 'right', 'الشرطة', (-.10, .63), .31, 'police', 1, .18) + word(skb, 'top', 'الشرطة', (1.72, 0), .27, 'police', 1, 0, .007, -1) + word(skb, 'rear', 'الشرطة', (0, .60), .16, 'white', -1, 0, .05)
        else:
            P += [bar(skb, v, -.10, .74, .80, .14) for v in ('left', 'right')]
        return C, P + lightbar(-.10, 1.895, 1.24, .30, .095) + pushbar(2.32, .30, .50, 1.02, Q.q == 1) + [rbox((-2.52, s * .34, 1.24), (.05, .18, .045), m, 0) for s, m in ((1, 'bar_r'), (-1, 'bar_b')) if Q.q == 1]
    return modern(S, face)
def secret():
    """unmarked: the ordinary saloon, no bar, no word. Red and blue lamps hide behind the grille and the rear window, almost black while they are off (guess, after research/gemini_saudi_driving.md)"""
    for n, c in (('bar_r', '#140406'), ('bar_b', '#04060f')):      # the names stay (the game lights them by name), the colours are this car's own: forget the ones a patrol car left behind. Keep this car last in CARS
        MATS[n] = (c, 0, .3); m = bpy.data.materials.get(n)
        if m: bpy.data.materials.remove(m)
    S = dict(SD, id='secret')
    def face(S, skb, skc, sk):
        C, P = face_sd(S, skb, skc, sk); a, b = (.36, .54) if Q.q == 1 else (.35, .55)
        P += [patch(skb, 'front', [(s * .12, a), (s * .44, a), (s * .40, b), (s * .12, b)][::s], m, .016) for s, m in ((1, 'bar_r'), (-1, 'bar_b'))]
        return C, P + [rbox((-1.50, s * .30, 1.075), (.05, .22, .05), m, 0) for s, m in ((1, 'bar_r'), (-1, 'bar_b'))]
    return modern(S, face)
CARS = {'family': (lambda: modern(FA, face_fa), T), 'patrol': (patrol, T), 'patrolsuv': (patrolsuv, T), 'secret': (secret, T)}
