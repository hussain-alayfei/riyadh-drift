// The Curves Residence, north of the Twin Towers. 109.1 m, 27 floors, 2026 (published, CTBUH).
// Plan and place: OSM. Shape from the drawings CTBUH 119615 to 119620: two round wings towards the road with a hollow between them, wavy cream bands on every
// floor, the north wing about six floors higher, bronze slats on some floors. The concrete frame stood in 2024 (photo CTBUH 117500, ArchUp April 2025).
// Guess: the finished facade is built from the drawings, no photo of it seen; night light.
import * as M from './_kf.js'
const { lin, walls, lid, slab, cube, along } = M
const H = 109.1, F = 3.9, G0 = 6, LOW = 21, CREAM = lin('#e0d3bd'), RAIL = lin('#9fa9a4'), BRONZE = lin('#7a5b3c'), GREEN = [lin('#4f7038'), lin('#6a8a48')], DECK = lin('#c9bda6')
const S = [[-18.6, -16], [-8, -17], [6, -17], [15.5, -15.5], [19, -10], [16.5, -4.6], [8.5, 0], [16.5, 4.6], [19, 10], [15.5, 15.5], [6, 17], [-8, 17], [-18.6, 16], [-19.2, 6], [-19.2, -6]], N = [[-17, 2.4], [-4, 1.8], [8, 1.8], [16.5, 4.6], [19, 10], [15.5, 15.5], [6, 17], [-8, 17], [-18.6, 16], [-19.2, 9]]
const plan = (f, d = 0, n = 4) => { const P = f < LOW ? S : N; return M.grow(M.curve(P.map(([x, y], i) => { const w = x > 4 ? 0.9 * Math.sin(f * 0.75 + i * 1.3) : 0.35 * Math.sin(f * 0.75 + i); return [x + (x > 0 ? w : -Math.abs(w) * 0.5), y + Math.sign(y) * w * 0.4] }), n), d) }
export default {
  id: 'the_curves', name_ar: 'ذا كيرفز', name_en: 'The Curves Residence', lat: 24.755074, lon: 46.649468, height: H, rot: 0.379, replaces: [1305728395],
  sources: ['https://www.openstreetmap.org/way/1305728395', 'https://www.skyscrapercenter.com/building/the-curves-residence/49488'],
  footprint: S,
  materials: () => ({
    the_curves_glass: M.glass({ pane: [1.7, F], tint: [28, 40, 16, 24], vary: 6, hl: ['#6e5438', 0.3], vl: ['#6e5438', 0.14], office: [3.4, F], zones: [[0, 0.45], [109, 0.45]], warm: 0.95, env: 1.4 }),
    the_curves_trim: M.kit.solid({ color: '#ffffff', rough: 0.55, metal: 0.05 }),
    the_curves_lamp: M.kit.solid({ color: '#ddcfb6', rough: 0.4, glow: 1.1, glowColor: '#ffd79c' }),
  }),
  build(b, lod) {
    const g = b('the_curves_glass'), t = lod ? g : b('the_curves_trim'), n = lod ? 1 : 4, top = f => G0 + f * F
    walls(g, plan(0.01, -2, n), 0, top(LOW), { smooth: true }); walls(g, plan(LOW, -2, n), top(LOW), H - 3, { smooth: true }); lid(t, plan(LOW - 1, -1, n), top(LOW), true, DECK); lid(t, plan(LOW, -1, n), H - 3, true, DECK)
    for (let f = 0; f <= 26; f += lod ? 5 : 1) { const r = plan(f, 0, n), y = top(f) - 1.1; if (y + 2 > H) break; walls(t, r, y, y + (lod ? 2 : 1.35), { flat: true, smooth: true, col: CREAM }); lid(t, r, y + (lod ? 2 : 1.35), true, CREAM); if (lod) continue; lid(t, r, y, false, CREAM); walls(t, M.grow(r, -0.15), y + 1.35, y + 1.95, { flat: true, smooth: true, col: RAIL }) }
    if (lod) return
    walls(t, plan(26, -0.8), H - 3, H, { flat: true, smooth: true, col: CREAM }); walls(t, plan(20, -0.8), top(LOW), top(LOW) + 1.6, { flat: true, smooth: true, col: CREAM, skip: (i, p, q) => p[1] > 1 && q[1] > 1 })
    // bronze slats: lobby floors and one block of floors in each wing
    const slats = (f0, f1, ok) => { for (const p of along(plan(f0 + 0.5, -0.7), 0.85)) if (ok(p)) cube(t, p.x, p.y, top(f0), 0.18, (f1 - f0) * F - 1.1, 0.5, BRONZE, p.a, 31) }
    slats(0, 2, p => p.x > 0 && p.y > 2); slats(16, 18, p => p.x > 6 && p.y > 2); slats(14, 15, p => p.x > 4 && p.y < -4)
    // plants on some balconies
    let k = 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647; for (let f = 1; f < 27; f++) for (const p of along(plan(f, -0.6), 5.2)) if (rnd() < 0.2) { const h = 0.7 + rnd() * 0.7; cube(t, p.x, p.y, top(f) + 0.2, 2 + rnd() * 2, h, 0.8, GREEN[rnd() < 0.5 ? 0 : 1], p.a, 31) }
    slab(t, [[-13, 4], [2, 4], [2, 13], [-13, 13]], H - 3, H - 0.6, DECK); slab(t, [[-13, -12], [-3, -12], [-3, -3], [-13, -3]], top(LOW), top(LOW) + 2.6, DECK)
    const L = b('the_curves_lamp'); for (let f = 1; f < 27; f += 1) for (const p of along(plan(f, -0.9), 6)) if (p.x > 2) cube(L, p.x, p.y, top(f) - 1.2, 2.2, 0.08, 0.3, 1, p.a, 32)
    slab(t, [[14, -4], [25, -5], [25, 5], [14, 4]], 4.4, 5.1, CREAM); for (const s of [-1, 1]) cube(t, 24, s * 4, 0, 0.5, 4.4, 0.5, BRONZE)
  },
}
