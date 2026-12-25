// Ministry of Islamic Affairs, Al Waseel Tower: 163.2 m to the mast tip, 21 floors, 2011 (published, Scraperbase and Wikipedia).
// Rebuilt Dec 2026: the older model (a square tower on a wide dark podium, 144 m) had taken the block at the next crossing for its podium. The tower itself fills the
// whole long six-sided plan of the map and stands straight on the ground (satellite views 2023 and 2025).
// Measured on photo king_fahd_road/10.jpg (Jan 2023, from the Kingdom Centre bridge): glass field of the north end 11 to 78 m, seven dark slits 79 to 87 m, wall top 93 m,
// corner blocks with two openings 116 m, eaves of the spire 120 m, its point 138 m. From above: the spire is two triangles that meet at the mast. Warm lines at the
// edges at night: photo 05.jpg (Sept 2026). Guess: the long sides below the roof (seen only at a flat angle), south end like the north end, street level.
// Local x runs SSE along the road, the road is on the -y side.
import * as M from './_kf.js'
const { lin, lerp, face, walls, lid, slab, cube } = M
const F = 4.2, WALL = 93, DECK = 97, WHITE = lin('#e3e4e2'), PALE = lin('#c3c7c7'), DARK = lin('#1d2a30'), ROOF = lin('#9a7f66'), PLAN = M.ccw([[-32.6, 8.6], [1.3, 16.4], [31.5, 13.5], [31.5, -7.8], [1.6, -17.6], [-31.7, -11.6]])
const HORN = [[-28.7, 5.2], [-9, 7.6], [-8.4, 13.4], [-28.7, 10.4]]
export default {
  id: 'islamic_affairs', name_ar: 'وزارة الشؤون الإسلامية والدعوة والإرشاد', name_en: 'Ministry of Islamic Affairs, Al Waseel Tower', lat: 24.69311, lon: 46.68231, height: 163.2, rot: -1.1976, replaces: [1380326965],
  sources: ['https://www.openstreetmap.org/way/1380326965', 'https://www.scraperbase.com/Saudi%20Arabia/Riyadh/Al_Waseel_Tower', 'https://en.wikipedia.org/wiki/List_of_tallest_buildings_in_Riyadh', 'https://commons.wikimedia.org/wiki/File:Riyadh%2C_Saudi_Arabia_%282048x1367%29_%2836864830374%29.jpg'],
  footprint: PLAN,
  materials: () => ({
    islamic_affairs_glass: M.glass({ pane: [1.6, F], tint: [198, 208, 26, 25], vary: 4, hl: ['#e2e4e1', 0.6], vl: ['#41525b', 0.06], office: [3.2, F], zones: [[0, 0.3], [90, 0.22]], env: 1.5, rough: 0.15, seed: 7 }),
    islamic_affairs_stone: M.kit.solid({ color: '#ffffff', rough: 0.65, glow: 0.06, glowColor: '#ffe6c6' }), islamic_affairs_glow: M.kit.solid({ color: '#e6e2d8', glow: 2.4, glowColor: '#ffcf8e' }),
  }),
  build(b, lod) {
    const g = b('islamic_affairs_glass'), t = lod ? g : b('islamic_affairs_stone'), k = c => (lod ? c.map(v => v * 2.6) : c), P = M.ccw(PLAN)
    walls(g, P, 0, DECK); lid(t, P, DECK, true, k(ROOF))
    // both narrow ends: white wall around a tall glass field with white floor lines, seven dark slits, low parapet
    const ends = P.map((p, i) => [p, P[(i + 1) % 6]]).filter(([p, q]) => Math.abs(p[0] - q[0]) < 3)
    for (const [p, q] of ends) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / l, dy = (q[1] - p[1]) / l, W = { x: (p[0] + q[0]) / 2, y: (p[1] + q[1]) / 2, nx: dy, ny: -dx, a: Math.atan2(dy, dx) }, h = l / 2, w = 5.9, R = (u0, u1, h0, h1, off, col, m = t) => M.patch(m, W, [[u0, h0], [u1, h0], [u1, h1], [u0, h1]], off, col), at = (u, d) => [W.x + dx * u + W.nx * d, W.y + dy * u + W.ny * d]
      for (const [u0, u1, h0, h1] of [[-h, -w, 0, WALL + 4], [w, h, 0, WALL + 4], [-w, w, 78, 79.2], [-w, w, 87, WALL], [-w, w, 0, 11]]) { const c = at((u0 + u1) / 2, 0.45); lod ? R(u0, u1, h0, h1, 0.3, k(WHITE)) : cube(t, c[0], c[1], h0, u1 - u0, h1 - h0, 0.9, WHITE, W.a, 31) }
      if (lod) { R(-w, w, 79, 87, 0.3, DARK); continue }
      R(-w, w, 79.2, 87, 0.08, DARK); for (let i = 0; i <= 7; i++) { const c = at(lerp(-w, w, i / 7), 0.4); cube(t, c[0], c[1], 79.2, i % 7 ? 0.62 : 0.9, 7.8, 0.8, WHITE, W.a, 15) } for (let y = 11 + F; y < 77; y += F) { const c = at(0, 0.25); cube(t, c[0], c[1], y - 0.3, 2 * w, 0.6, 0.5, WHITE, W.a, 63) }
      for (const u of [-w - 0.5, w + 0.5]) { const c = at(u, 0.95); cube(b('islamic_affairs_glow'), c[0], c[1], 12, 0.3, 65, 0.12, 1, W.a, 15) } const e = at(0, 2.2); cube(t, e[0], e[1], 5, 9, 0.6, 4.4, WHITE, W.a); R(-3.4, 3.4, 0, 4.6, 1, DARK) }
    // long sides: white piers at the bends, a white ledge at every floor
    for (const p of P) cube(t, p[0] * 0.99, p[1] * 0.985, 0, 2.6, DECK + 1.4, 2.6, k(WHITE), 0, 31)
    if (lod) for (const y of [30, 60, 90]) M.ledge(t, P, y, 0.4, 3, k(WHITE), { front: true }); else { for (let y = 8; y < DECK; y += F) M.ledge(t, P, y, 0.85, 0.55, WHITE); M.ledge(t, P, DECK - 0.8, 0.9, 2.2, WHITE); for (const p of M.along(P, 8)) if (p.w > 3) cube(t, p.x + p.nx * 0.3, p.y + p.ny * 0.3, 6, 0.7, DECK - 6, 1, PALE, p.a, 15) }
    // four corner blocks with two square openings one above the other in the narrow outer side
    for (const sx of [1, -1]) for (const sy of [1, -1]) { const q = M.ccw(HORN.map(([x, y]) => [x * sx, y * sy])); slab(t, q, DECK, 116, k(WHITE)); if (lod) continue; for (const y of [100, 108]) { cube(t, sx * -28.8, sy * 7.8, y, 0.3, 5.6, 3.6, DARK); cube(t, sx * -18, sy * 6.35, y, 9, 5.6, 0.4, DARK, sx * sy * -0.121) } }
    // the spire: two triangles in plan that meet at the mast, their roofs rise from 120 to 138 m
    for (const s of [1, -1]) { const A = [-19.2 * s, -5.2], B = [-19.2 * s, 5.2], v = (p, h) => [p[0], h, -p[1]], O = [0, 0]; face(t, [v(A, DECK - 4), v(B, DECK - 4), v(B, 120), v(A, 120)], [-s, 0, 0], null, k(WHITE)); face(t, [v(A, 120), v(B, 120), [0, 138, 0], [0, 138, 0]], M.nrm([-18 * s, 19.2, 0]), null, k(WHITE)); for (const [p, e] of [[A, -1], [B, 1]]) { face(t, [v(p, DECK - 4), v(O, DECK - 4), [0, 138, 0], v(p, 120)], M.nrm([5.2 * s, 0, -19.2 * e]), null, k(PALE)) } if (!lod) { cube(t, A[0], 0, 119.4, 0.8, 0.7, 11.2, WHITE); cube(t, -7 * s, 0, 128, 0.9, 2.4, 1.1, DARK) } }
    cube(t, 0, 0, DECK, 1.7, 41.5, 1.7, k(WHITE)); M.mast(t, 0, 0, 138, 163.2, 0.42, k(WHITE))
    if (lod) return
    for (const p of M.along(P, 5.4)) { cube(t, p.x + p.nx * 0.5, p.y + p.ny * 0.5, 0, 1, 7, 1, PALE, p.a, 15); M.patch(t, p, [[-2, 0], [2, 0], [2, 6], [-2, 6]], 0.1, DARK) } for (let i = 0; i < 5; i++) cube(t, -12 + i * 6, i % 2 ? 10 : -10, DECK, 3.4, 1.8, 2.6, PALE)
  },
}
