// Head office tower of a bank at the north end of the road (SAB Tower). 135 m, 30 floors, opened 2023 (published, CTBUH and the bank's news page).
// Measured: plan from OSM and the satellite views 2023 and 2025 (slab 37 x 51 m along the road, low wing 110 m); outline from ArchUp photos of April 2025:
// sand-coloured folded shell, highest over the road side, roof sloping down to the east, glass with thin white sun blades on the narrow ends.
// Staggered window strips on the long sides: CTBUH drawings 68578 to 68580. Guess: height of the wing (20 m), night light. No sign on the facade.
import * as M from './_kf.js'
const { lin, walls, lid, slab, cube, box4, along, patch, ledge, face } = M
const H = 135, X0 = -73.7, X1 = -36, Y = 25.7, F = 4.35, WHITE = lin('#dfd0b2'), SOFT = lin('#cbbb9c'), DECK = lin('#d9cfb9')
const PROF = [[X0, 0], [X0, 126], [-73.2, 130], [-71.6, 133], [-69, 134.8], [-66.3, 134.6], [-63.8, 133], [-38.6, 107.6], [-36.8, 105], [X1, 101.6], [X1, 0]], LOW = [[X1, 0], [X1, 20], [70, 20], [72.6, 18.8], [73.7, 16], [73.7, 0]]
const yTop = x => { for (let i = 1; i < PROF.length - 1; i++) { const [a, h] = PROF[i], [c, k] = PROF[i + 1]; if (x >= a && x <= c && c > a) return h + ((k - h) * (x - a)) / (c - a) } return 126 }
export default {
  id: 'sab_tower', name_ar: 'برج البنك شمال طريق الملك فهد', name_en: 'SAB Tower', lat: 24.822717, lon: 46.617382, height: H, rot: 0.371, replaces: [1171984883, 1380326975],
  sources: ['https://www.openstreetmap.org/way/1171984883', 'https://www.skyscrapercenter.com/building/saudi-british-bank-tower/31740', 'https://archup.net/alinma-tower-rises-into-riyadh-skyline-significant-construction-progress/'],
  footprint: [[X0, -Y], [73.7, -Y], [73.7, Y], [X0, Y]],
  materials: () => ({
    sab_tower_glass: M.glass({ pane: [1.5, F], tint: [186, 200, 24, 52], vary: 5, hl: ['#eef0ec', 0.6], vl: ['#7f979c', 0.07], office: [3, F], zones: [[0, 0.4], [100, 0.4], [134, 0.15]], warm: 0.7, env: 1.8 }),
    sab_tower_shell: M.cladding({ color: '#ddcdae', size: [3, F], joint: 0.16, vary: 0.02, rough: 0.45, metal: 0.2, env: 1.1 }),
    sab_tower_trim: M.kit.solid({ color: '#ffffff', rough: 0.45, metal: 0.15 }),
    sab_tower_lamp: M.kit.solid({ color: '#e2e2de', rough: 0.4, glow: 1.6, glowColor: '#fff1d8' }),
  }),
  build(b, lod) {
    const g = b('sab_tower_glass'), s = lod ? g : b('sab_tower_shell'), t = lod ? g : b('sab_tower_trim'), fl = { flat: true }, ex = (m, P, y0, y1, o = {}) => { let u = 0; for (let i = 0; i < P.length - 1; i++) { const [a, h] = P[i], [c, k] = P[i + 1], L = Math.hypot(c - a, k - h); face(m, [[a, h, -y0], [c, k, -y0], [c, k, -y1], [a, h, -y1]], [-(k - h) / L, (c - a) / L, 0], lod ? null : [[0, u], [0, u + L], [Math.abs(y1 - y0), u + L], [Math.abs(y1 - y0), u]], o.col ?? (lod ? WHITE : 1)); u += L } }
    ex(s, PROF, -Y, Y); ex(s, LOW, -Y, Y)
    // narrow ends: glass set back a little behind the white edge
    const end = (P, sy) => { const y = sy * (Y - 0.9), n = [0, 0, -sy], pts = P.filter((p, i) => i && i < P.length - 1), k = Math.min(...P.map(p => p[0])), xs = pts.map(p => p[0]); for (let i = 0; i < xs.length - 1; i++) { if (xs[i + 1] - xs[i] < 1e-6) continue; const [a, h] = pts[i], [c, q] = pts[i + 1]; face(g, [[a, 0, -y], [c, 0, -y], [c, q, -y], [a, h, -y]], n, [[a - k, 0], [c - k, 0], [c - k, q], [a - k, h]]) } }
    for (const sy of [-1, 1]) { end(PROF, sy); end(LOW, sy); if (lod) continue; for (const [P, w] of [[PROF, 1.5], [LOW, 1.2]]) for (let i = 0; i < P.length - 1; i++) { const [a, h] = P[i], [c, k] = P[i + 1], y = sy * Y, L = Math.hypot(c - a, k - h), nx = (k - h) / L, ny = -(c - a) / L; const A = (p, q) => [p + nx * w, q + ny * w]; const q0 = A(a, h), q1 = A(c, k); face(t, [[a, h, -y], [c, k, -y], [q1[0], q1[1], -y], [q0[0], q0[1], -y]], [0, 0, -sy], null, WHITE); face(t, [[q0[0], q0[1], -y], [q1[0], q1[1], -y], [q1[0], q1[1], -y + sy * 0.9], [q0[0], q0[1], -y + sy * 0.9]], [nx, ny, 0], null, SOFT) } }
    // long sides: strips of windows that step from floor to floor, one vertical slit; roof slope: two long sky-lights
    const strip = (x, nx, top, step) => { for (let f = 1; f * F < top - 6; f += step) for (let i = 0; i < 6; i++) { const u = -21.5 + i * 8.3 + ((f / step) % 3) * 1.9, w = 5.6; if (Math.abs(u + w / 2 - 8) < 1.2 || u + w > 24.6) continue; const p = { x, y: 0, nx, ny: 0 }, c = nx * u, d = nx * (u + w), lo = Math.min(c, d), hi = Math.max(c, d); patch(g, p, [[lo, f * F + 1.1], [hi, f * F + 1.1], [hi, f * F + (step > 1 ? 5.4 : 3.1)], [lo, f * F + (step > 1 ? 5.4 : 3.1)]], 0.07, 1, [[0, f * F + 1.1], [w, f * F + 1.1], [w, f * F + 3.4], [0, f * F + 3.4]]) } }
    strip(X0, -1, 118, lod ? 3 : 1); strip(X1, 1, 100, lod ? 3 : 1); if (lod) return
    patch(t, { x: X0, y: 8.9, nx: -1, ny: 0 }, [[-0.6, 2], [0.6, 2], [0.6, 128], [-0.6, 128]], 0.08, lin('#3c4a50'))
    for (const [y0, y1] of [[-21, -2], [2, 21]]) { const a = -60, c = -42, n = [0.71, 0.71, 0]; face(t, [[a, yTop(a) + 0.08, -y0], [c, yTop(c) + 0.08, -y0], [c, yTop(c) + 0.08, -y1], [a, yTop(a) + 0.08, -y1]], n, null, DECK) }
    // low wing: bands of glass between white floors, courtyard, sky-lights
    for (const sy of [-1, 1]) for (const h of [4.4, 9.3, 14.2]) cube(t, 18, sy * Y, h, 106, 1.1, 0.7, WHITE); for (let i = 0; i < 6; i++) cube(g, 20 + i * 6.4, 2, 20, 1.8, 0.7, 30, 1)
    // folded band that runs from the tower down into the wing, over the entrance
    for (const sy of [-1, 1]) { const y = sy * (Y + 0.1), B = [[X1 - 0.2, 34], [-22, 20.4], [-22, 18.6], [X1 - 0.2, 31]]; face(t, B.map(([x, h]) => [x, h, -y]), [0, 0, -sy], null, WHITE); face(t, [[X1, 34, -y], [-22, 20.4, -y], [-22, 20.4, -y + sy * 5], [X1, 34, -y + sy * 5]], [0.7, 0.7, 0], null, WHITE) }
    const L = b('sab_tower_lamp'); for (const sy of [-1, 1]) for (let i = 1; i < PROF.length - 2; i++) { const [a, h] = PROF[i], [c, k] = PROF[i + 1]; M.bar(L, [a, h + 0.05, -sy * (Y - 0.4)], [c, k + 0.05, -sy * (Y - 0.4)], 0.3, 0.2) } for (const x of [X0 + 0.9, X1 - 0.9]) for (const sy of [-1, 1]) cube(L, x, sy * (Y + 0.05), 2, 0.25, x < -60 ? 122 : 98, 0.15)
    for (const p of along([[X0, -Y], [73.7, -Y]], 7, { open: true })) patch(L, { ...p, nx: 0, ny: -1 }, [[-2.4, 0.4], [2.4, 0.4], [2.4, 3.6], [-2.4, 3.6]], 0.2, lin('#7e8d92'))
  },
}
