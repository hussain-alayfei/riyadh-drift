// Tamkeen Tower (also Arij Tower). 258.2 m, 58 floors, 2012 (published, CTBUH).
// Measured on photos: shaft ends near 213 m, two side piers go on to 258 m, between them a thin neck carries a drum with two masts; one row of
// small dark openings near 166 m; at night one light dash per floor draws a parabola on the broad faces. Plan and place: OSM outline, satellite view 2023.
// Guess: colour of the light (it changes: green, blue and red on photos), ring buildings at the foot (height 6 m), the same picture on the back.
// Photos looked at (not used in the game): CTBUH 19556, 2471, 31679, 4557, 25018, 29629, 44067.
import * as M from './_kf.js'
const { lin, lid, slab, cube, loft, scale, along, patch, ledge, mast, oval, box4, bar } = M
const TOP = 213, F = 4.1, H = 258.2, BEIGE = lin('#c9b092'), PINK = lin('#c2a48c'), DARK = lin('#2a2724'), DECK = lin('#8f8a80'), ROOF = lin('#a3674a'), k = y => 1 - 0.09 * (y / TOP)
const front = x => 14.6 + 3.2 * (1 - (x / 19.5) ** 2), N = 12, side = Array.from({ length: N + 1 }, (_, i) => { const x = -19.5 + (39 * i) / N; return [x, -front(x)] })
const RING = [...side, [21.2, -13], [21.8, -10.5], [21.8, 10.5], [21.2, 13], ...side.map(([x, y]) => [-x, -y]), [-21.2, 13], [-21.8, 10.5], [-21.8, -10.5], [-21.2, -13]]
const pier = (s, w = 6.4, d = 9.2) => box4(...(s > 0 ? [21.8 - w, 21.8] : [-21.8, -21.8 + w]), -d, d), LOW = [-1, 1].map(s => { const arc = (r, a, b) => Array.from({ length: 13 }, (_, i) => { const t = ((a + ((b - a) * i) / 12) * Math.PI) / 180; return [s * r * Math.cos(t), r * Math.sin(t)] }); return M.ccw([...arc(44, -52, 58), ...arc(31, 58, -52)]) })
export default {
  id: 'tamkeen', name_ar: 'برج تمكين', name_en: 'Tamkeen Tower', lat: 24.821468, lon: 46.619722, height: H, rot: 0.4561, replaces: [327896580],
  sources: ['https://www.openstreetmap.org/way/327896580', 'https://www.skyscrapercenter.com/building/tamkeen-tower/13955', 'https://commons.wikimedia.org/wiki/Category:Tamkeen_Tower'],
  footprint: RING.filter((_, i) => i % 2 === 0), walls: [RING.filter((_, i) => i % 2 === 0), ...LOW],
  materials: () => ({
    tamkeen_glass: M.glass({ pane: [1.5, F], tint: [34, 42, 20, 58], vary: 4, hl: ['#d9c3a4', 1.55], vl: ['#a68f73', 0.09], rough: 0.2, metal: 0.8, env: 1.5, office: [3, F], zones: [[0, 0.06], [200, 0.05]], glow: 0.6 }),
    tamkeen_trim: M.kit.solid({ color: '#ffffff', rough: 0.55, metal: 0.15 }),
    tamkeen_lens: M.glass({ pane: [1.5, F], tint: [46, 60, 11, 52], vary: 4, hl: ['#cdbb99', 0.8], vl: ['#a68f73', 0.09], rough: 0.13, metal: 0.88, env: 1.7, office: [3, F], zones: [[0, 0.06], [200, 0.05]], glow: 0.6 }),
    tamkeen_led: M.kit.solid({ color: '#c0b196', rough: 0.4, glow: 1.5, glowColor: '#00ff66' }),
    tamkeen_white: M.kit.solid({ color: '#dfe3df', rough: 0.4, glow: 2.6, glowColor: '#d5fff0' }),
  }),
  build(b, lod) {
    const g = b('tamkeen_glass'), t = lod ? g : b('tamkeen_trim'), thin = r => (lod ? r.filter((_, i) => i % 3 === 0) : r), R0 = thin(RING), Rk = y => scale(R0, k(y)), fl = { flat: true }
    loft(g, [[0, R0], [TOP, Rk(TOP)]], { crease: 0.85 }); lid(t, Rk(TOP), TOP - 0.5, true, DECK)
    for (const s of [-1, 1]) { // piers: they run up the narrow sides and stand free above the shaft, the outer edge a little higher
      const P = pier(s), y = p => (Math.abs(p[0]) > 18 ? H : H - 4), hi = P.map(y); loft(t, [[TOP - 1, scale(P, k(TOP))], [hi, scale(P, k(TOP))]], { ...fl, col: PINK }); const q = scale(P, k(TOP)); lid(t, q, (px, py) => H - 4 + (4 * (Math.abs(px) - 14.02)) / 5.82, true, PINK)
    }
    // drum: funnel, cylinder, roof, masts
    const D = r => oval(r, r * 0.86, lod ? 10 : 32); loft(t, [[TOP, D(3.4)], [226, D(3.4)], [229.5, D(12.6)], [248, D(13.2)]], { ...fl, col: BEIGE }); lid(t, D(13.2), 248, true, DECK)
    for (const s of [-1, 1]) mast(t, 3.6 * s, 0, 248, 272, 0.4, lin('#d9dcdc'))
    const L = b('tamkeen_led'), dash = (x, y, sgn, w = 2.6, h = 1.7) => { const kk = k(y), X = x * kk, Y = -sgn * front(x) * kk, p = { x: sgn * X, y: Y, nx: 0, ny: -sgn }; patch(L, p, [[-w / 2, y], [w / 2, y], [w / 2, y + h], [-w / 2, y + h]], 0.25) }
    for (const sgn of [1, -1]) for (let f = 10; f < 50; f += lod ? 2 : 1) { const y = f * F + 1, x = 14.4 * Math.sqrt(Math.max(0, (y - 40) / 166)); if (y > 206) break; dash(x, y, sgn, lod ? 4.4 : 3.5, lod ? 3 : 1.8); dash(-x, y, sgn, lod ? 4.4 : 3.5, lod ? 3 : 1.8) }
    for (const p of along(D(13.1), lod ? 9 : 3.4)) patch(L, p, [[-0.45, 232], [0.45, 232], [0.45, 246], [-0.45, 246]], 0.2)
    if (lod) { for (const r of LOW) { const q = r.filter((_, i) => i % 4 === 0 || i === 12 || i === 13 || i === 25); M.walls(t, q, 0, 6, { ...fl, col: BEIGE }); lid(t, q, 6, true, ROOF) } return }
    ledge(t, Rk(TOP), TOP - 1.6, 0.5, 1.8, BEIGE)
    // the glass lens inside the parabola stands a little in front of the banded wall
    const ln = b('tamkeen_lens'), G = [], U = []; for (let j = 0; j <= 16; j++) { const v = j / 16, y = 42 + (TOP - 5 - 42) * v * v, w = 14.2 * Math.sqrt((y - 40) / 168), row = []; for (let i = 0; i <= 10; i++) { const x = -w + (2 * w * i) / 10, e = 1 - (x / w) ** 2, kk = k(y); row.push([x * kk, y, (front(x) + 0.12 + 1.5 * e) * kk]) } G.push(row); U.push(row.map(p => [p[0] + 30, p[1]])) }
    for (const s of [1, -1]) M.sheet(ln, G.map(r => r.map(([x, y, z]) => [s * x, y, s * z])), { closed: false, uv: (j, i) => U[j][i], crease: 0.5 })
    // row of small dark openings, louvre slots of the piers, light bars of the piers
    for (const y0 of [164.6, 168.7]) for (const p of along(Rk(166), 2.9)) patch(t, p, [[-0.75, y0], [0.75, y0], [0.75, y0 + 1.7], [-0.75, y0 + 1.7]], 0.12, DARK)
    for (const s of [-1, 1]) { const P = scale(pier(s), k(TOP)); for (const h of [222, 225, 244, 247]) ledge(t, P, h, 0.1, 1.1, DARK, { front: true }); for (const h of [240, 243, 246]) for (const sg of [-1, 1]) cube(L, s * (18.4 * k(TOP)), sg * 9.2 * k(TOP), h, 4.6, 0.7, 0.5) }
    slab(t, D(6.5), 248, 251, PINK); for (const p of along(D(12.9), 2.6)) patch(t, p, [[-0.5, 231], [0.5, 231], [0.5, 247], [-0.5, 247]], 0.1, PINK)
    // lattice of the neck
    for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3, c = (r, q) => [r * Math.cos(q), r * 0.86 * Math.sin(q)], [x0, y0] = c(3.7, a), [x1, y1] = c(3.7, a + Math.PI / 3); bar(t, [x0, TOP, y0], [x1, 219.5, y1], 0.35, 0.35, lin('#e6e4de')); bar(t, [x0, 219.5, y0], [x1, 226, y1], 0.35, 0.35, lin('#e6e4de')) }
    // white line of lights on the east edge
    const W = b('tamkeen_white'); for (const s of [1, -1]) for (let y = 14; y < 210; y += F) cube(W, 21.95 * s * k(y), -11.5 * s * k(y), y, 0.35, 1.7, 1.2)
    // foot: dark arcade, entrance porch, one-storey ring buildings
    for (const y0 of [1, 5.2, 9.4]) for (const p of along(R0, 2.6)) patch(t, p, [[-0.8, y0], [0.8, y0], [0.8, y0 + 2.6], [-0.8, y0 + 2.6]], 0.1, DARK)
    for (const s of [1, -1]) { slab(t, box4(-8, 8, s > 0 ? -26 : 17, s > 0 ? -17 : 26), 6, 7.2, BEIGE); for (const x of [-7, -2.4, 2.4, 7]) cube(t, x, s * -25, 0, 1, 6, 1, BEIGE) }
    for (const r of LOW) { M.walls(t, r, 0, 6, { ...fl, col: BEIGE }); lid(t, r, 5.4, true, ROOF); ledge(t, r, 5.6, 0.3, 0.6, lin('#e7dcc8')); for (const p of along(r, 4)) patch(W, p, [[-1.2, 0.9], [1.2, 0.9], [1.2, 3.8], [-1.2, 3.8]], 0.1, lin('#53626a')) }
  },
}
