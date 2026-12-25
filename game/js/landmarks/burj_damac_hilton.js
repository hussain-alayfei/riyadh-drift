// Hilton Riyadh Olaya (Burj DAMAC). 152 m (stair slab, scraperbase), 172 m to the tip of the mast. Rebuilt Dec 2026: the older shape was a box, the real one is
// round. (The Wikipedia list says 200 m; the photo below does not allow that.)
// Measured: round tower 31 m wide, stair slab, lower slab, base disc 37 m, fan-shaped glass roof towards the road, roof with a triangle of glass: satellite views 2023
// and 2025. Heights from photo king_fahd_road/05.jpg (dusk, Sept 2026, from the north): rim 111 to 122 m, crown 146 m, stair slab 150 m, mast 170 m,
// lower slab 96 m (scale from the 80 m face and the 302 m of the Kingdom Centre beside it, same distance). Glass colour, white line at every floor, steps in the crown: photo CTBUH 107842 (from the road). Guess: ground floor, night light. No sign.
// Road on the +x side.
import * as M from './_kf.js'
const { lin, lerp, walls, lid, slab, cube, box4, loft, oval, along, patch, ledge, mast, bar } = M
const CX = -4.7, CY = 5.2, R = 15.5, RC = 12.6, F = 3.9, WHITE = lin('#dfe3e2'), GREY = lin('#b4b8ba'), GREY2 = lin('#8f9598'), DARK = lin('#20282c'), DECK = lin('#a7a196'), TEAL = lin('#8fb9b4')
const ring = (r, n) => M.shift(oval(r, r, n), CX, CY), rim = p => 116 - (4.5 * (p[0] - CX)) / R - (2 * (p[1] - CY)) / R, top = p => 131 - (14.5 * (p[0] - CX)) / RC - (5 * (p[1] - CY)) / RC
const SLAB = box4(-26.4, -19.2, 1, 8.4), LOW = [[-31, -14], [-15.5, -14], [-15.5, -4.6], [-24, -4.6], [-24, 0.6], [-31, 0.6]]
export default {
  id: 'burj_damac_hilton', name_ar: 'هيلتون الرياض العليا', name_en: 'Hilton Riyadh Olaya (Burj DAMAC)', lat: 24.71023, lon: 46.67219, height: 172, rot: 0.4078, replaces: [1012414580],
  sources: ['https://www.openstreetmap.org/way/1012414580', 'https://www.skyscrapercenter.com/building/burj-damac/16254', 'https://commons.wikimedia.org/wiki/Category:King_Fahd_Road,_Riyadh'],
  footprint: M.pairs([-27.53, 21.01, 27.07, 20.98, 28.42, -20.33, -27.53, -21.31]), walls: [ring(18.6, 14), LOW],
  materials: () => ({
    burj_damac_hilton_glass: M.glass({ pane: [1.52, F], tint: [178, 190, 22, 48], vary: 5, hl: ['#dfe5e3', 0.62], vl: ['#7f9c9b', 0.07], office: [3.04, F], zones: [[0, 0.32], [160, 0.32]], warm: 0.75, env: 1.9 }),
    burj_damac_hilton_stone: M.kit.curtain({ bay: 3.1, floor: F, glass: '#3f6a76', window: 0.26, wall: '#b3b8bb', frame: '#8d9396', spandrel: 2.2, wallRough: 0.6, lit: 0.2, glow: 0.8, seed: 62 }),
    burj_damac_hilton_trim: M.kit.solid({ color: '#ffffff', rough: 0.5, metal: 0.1 }), burj_damac_hilton_lamps: M.kit.solid({ color: '#dfe6e2', glow: 2.2, glowColor: '#c9ffe9' }),
  }),
  build(b, lod) {
    const g = b('burj_damac_hilton_glass'), t = lod ? g : b('burj_damac_hilton_trim'), s = lod ? t : b('burj_damac_hilton_stone'), n = lod ? 14 : 48, A = ring(R, n), C = ring(RC, n), k = (c, q = 1.7) => (lod ? c.map(v => v * q) : c)
    loft(g, [[0, A], [A.map(rim), A]], { crease: 0.3 }); loft(g, [[108, C], [C.map(top), C]], { crease: 0.3 }); lid(t, A, (x, y) => rim([x, y]) - 1, true, k(DECK)); lid(t, C, (x, y) => top([x, y]), true, k(lin('#6f7f80')))
    // stair slab with one dark slot per floor on the broad sides, mast, bridges to the tower; lower slab with small windows
    slab(t, SLAB, 0, 152, k(GREY)); mast(t, -22.8, 4.7, 152, 172, 0.45, k(WHITE)); if (lod) walls(t, LOW, 0, 95, { flat: true, col: k(GREY) }); else walls(s, LOW, 0, 95); lid(t, LOW, 95, true, k(DECK))
    for (let y = 99; y < 150; y += lod ? 2 * F : F) for (const [x, y0, a, w] of [[-22.8, 0.96, 0, 6.6], [-22.8, 8.44, 0, 6.6], [-19.16, 4.7, Math.PI / 2, 6.8]]) cube(t, x, y0, y, w, lod ? 2.2 : 1.25, 0.14, k(DARK), a, 15)
    const D = ring(18.6, n); slab(t, D, 10.4, 12.6, k(WHITE)); walls(g, M.grow(D, -0.8), 0, 10.4, { smooth: true }); if (lod) return
    // tower: rim band, terrace steps between rim and crown, white edge of the crown
    const band = (Q, f, h0, h1, out) => { const G = M.grow(Q, out); loft(t, [[Q.map(p => f(p) + h0), G], [Q.map(p => f(p) + h1), G]], { flat: true, crease: 0.3, col: WHITE }); loft(t, [[Q.map(p => f(p) + h1), G], [Q.map(p => f(p) + h1), M.grow(Q, -0.6)]], { flat: true, col: WHITE }) }
    band(A, rim, -1.6, 0.9, 0.45); band(C, top, -1.1, 0.4, 0.3); for (const r of [14.6, 13.7]) { const Q = ring(r, n), e = (R - r) * 3.2; loft(t, [[Q.map(p => rim(p) - 1), Q], [Q.map(p => rim(p) + e), Q]], { flat: true, crease: 0.3, col: TEAL }); loft(t, [[Q.map(p => rim(p) + e), Q], [Q.map(p => rim(p) + e), ring(r - 0.9, n)]], { flat: true, col: WHITE }) }
    // triangle of glass in the slanted roof, beams of the crown
    const T = [[2.5, 9.4], [-9.3, -1.8], [7.6, -7.2]].map(([x, y]) => [CX + x, CY + y]), P = p => [p[0], top(p) + 0.6, -p[1]]; M.face(g, [P(T[0]), P(T[1]), P(T[2]), P(T[2])], M.nrm([14.5 / RC, 1, -5 / RC]), [[0, 1], [9, 1], [5, 9], [5, 9]]); for (let i = 0; i < 3; i++) bar(t, P(T[i]), P(T[(i + 1) % 3]), 0.5, 0.5, WHITE)
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 2 * Math.PI, p = [CX + RC * Math.cos(a), CY + RC * Math.sin(a)], q = [CX + 8.6 * Math.cos(a), CY + 8.6 * Math.sin(a)]; bar(t, P(p), P(q), 0.25, 0.35, GREY2) }
    for (let y = 100; y < 116; y += F * 2) cube(t, -19.4, 5, y, 3.4, 0.5, 4, GREY); for (let y = 121; y < 143; y += 10) bar(t, [-19.2, y, -4.7], [-17, y, -4.9], 0.5, 0.5, GREY); ledge(t, LOW, 94.2, 0.2, 1.4, WHITE); cube(t, -23, -9.5, 95, 9, 3, 6, GREY2); ledge(t, SLAB, 151, 0.15, 1, WHITE)
    // low disc around the tower, fan-shaped glass roof towards the road, blue pool deck on the south side
    for (const p of along(M.grow(D, -0.8), 5.2)) cube(t, p.x + p.nx * 0.5, p.y + p.ny * 0.5, 0, 0.6, 10.4, 0.6, WHITE, 0, 15)
    const fan = (r, a) => [CX + r * Math.cos(a), CY + r * Math.sin(a)], m = 6; for (let i = 0; i < m; i++) { const a = lerp(-0.62, 0.55, i / m), c = lerp(-0.62, 0.55, (i + 1) / m), q = [fan(18.4, a), fan(32, a), fan(32, c), fan(18.4, c)], h = [9.4, 7, 7, 9.4]; M.face(t, q.map((p, j) => [p[0], h[j], -p[1]]), [0.17, 0.98, 0], null, lin('#a9bdbd')); M.face(t, q.map((p, j) => [p[0], h[j] - 0.3, -p[1]]), [0, -1, 0], null, GREY); bar(t, [q[0][0], 9.5, -q[0][1]], [q[1][0], 7.1, -q[1][1]], 0.3, 0.3, WHITE); cube(t, q[1][0], q[1][1], 0, 0.5, 7, 0.5, WHITE, 0, 15) }
    slab(t, box4(-27, 24, -20.6, -15), 0, 4.6, GREY); const l = b('burj_damac_hilton_lamps'); lid(l, box4(-13, 4, -19.8, -15.8), 4.66, true, lin('#2f7fae'))
    for (const p of along(D, 4)) cube(l, p.x + p.nx * 0.1, p.y + p.ny * 0.1, 10.2, 1.4, 0.18, 0.3, 1, p.a); for (const p of along(C, 2.6)) { const q = [p.x, p.y]; cube(l, p.x + p.nx * 0.4, p.y + p.ny * 0.4, top(q) - 1.4, 2.2, 0.22, 0.2, 1, p.a) } cube(l, -22.8, 4.7, 171.4, 0.5, 0.5, 0.5); for (const p of along(M.grow(D, -0.8), 5.2)) patch(l, p, [[-1.6, 9.2], [1.6, 9.2], [1.6, 9.5], [-1.6, 9.5]], 0.15)
  },
}
