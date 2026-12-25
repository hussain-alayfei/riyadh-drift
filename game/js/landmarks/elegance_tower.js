// The "bullet" glass tower south of Burj Rafal, probably Elegance Tower (130 m, 27 floors, published in the Wikipedia list; that this name belongs to this
// building is likely, not proven). Plan and place: OSM and the satellite view of 2023.
// Measured on photo CTBUH 105432 (from the south-south-east): outline (22 m wide at the foot, 27 m at a third of the height, 17 m under the dome), blue glass
// strip on the front with a pale line at every floor between white ribs, dark sides with a net of white lines, dark dome, white fin with a cross arm.
// Guess: the back is like the front, depth equal to the width, light at night.
import * as M from './_kf.js'
const { lin, slab, cube, along, patch, ledge, bar } = M
const H = 130, BODY = 106, TOP = 119, F = 3.95, RIB = lin('#e8ecec'), GREY = lin('#7e8a90'), N = 32
const W = [[0, 11], [12, 12], [38, 13.7], [58, 13.4], [80, 11.6], [96, 9.6], [BODY, 8]], half = y => { for (let i = 1; i < W.length; i++) if (y <= W[i][0]) { const [a, p] = W[i - 1], [b, q] = W[i], t = (y - a) / (b - a), p0 = W[Math.max(0, i - 2)][1], q1 = W[Math.min(W.length - 1, i + 1)][1]; return 0.5 * (2 * p + (q - p0) * t + (2 * p0 - 5 * p + 4 * q - q1) * t * t + (3 * p - p0 - 3 * q + q1) * t ** 3) } return 8 * Math.sqrt(Math.max(0, 1 - ((y - BODY) / (TOP - BODY)) ** 2)) }
const pt = (a, y, d = 0) => { const r = half(y) + d, c = Math.cos(a), s = Math.sin(a), e = 2.3, k = (Math.abs(c) ** e + Math.abs(s) ** e) ** (-1 / e); return [r * k * c, r * k * s] }, P3 = (a, y, d) => { const [x, z] = pt(a, y, d); return [x, y, -z] }
const FRONT = 0.62, side = i => { const a = ((i + 0.5) / N) * 2 * Math.PI, d = Math.abs(((a + Math.PI / 2 + Math.PI) % (2 * Math.PI)) - Math.PI), e = Math.abs(((a - Math.PI / 2 + Math.PI) % (2 * Math.PI)) - Math.PI); return Math.min(d, e) > FRONT }
export default {
  id: 'elegance_tower', name_ar: 'برج إليجانس', name_en: 'Elegance Tower', lat: 24.78712, lon: 46.63513, height: H, rot: 0.39, replaces: [1380326972],
  sources: ['https://www.openstreetmap.org/way/1380326972', 'https://en.wikipedia.org/wiki/List_of_tallest_buildings_in_Saudi_Arabia', 'https://www.skyscrapercenter.com/building/spimaco-addwaeih-tower/44945'],
  footprint: Array.from({ length: 16 }, (_, i) => pt((i / 16) * 2 * Math.PI, 38)),
  materials: () => ({
    elegance_tower_glass: M.glass({ pane: [1.4, F], tint: [206, 214, 62, 46], vary: 6, hl: ['#c8d6df', 0.32], vl: ['#5d86a8', 0.07], office: [2.8, F], zones: [[0, 0.3], [110, 0.3]], warm: 0.5, env: 1.9 }),
    elegance_tower_dark: M.glass({ pane: [1.4, F], tint: [205, 215, 16, 21], vary: 4, hl: ['#5a666d', 0.2], vl: ['#4a565d', 0.08], office: [2.8, F], zones: [[0, 0.3], [110, 0.2]], warm: 0.6, env: 1.5 }),
    elegance_tower_trim: M.kit.solid({ color: '#ffffff', rough: 0.4, metal: 0.3 }),
    elegance_tower_lamp: M.kit.solid({ color: '#dfe6e8', rough: 0.4, glow: 1.8, glowColor: '#cfe4ff' }),
  }),
  build(b, lod) {
    const g = b('elegance_tower_glass'), d = b('elegance_tower_dark'), t = lod ? d : b('elegance_tower_trim'), n = lod ? 16 : N, Y = lod ? [0, 38, 80, BODY, 115, TOP] : [0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 96, BODY, 110, 113.5, 116.5, 118.4, TOP]
    const L = Y.map(y => [y, Array.from({ length: n }, (_, i) => pt((i / n) * 2 * Math.PI, y))]), blue = (j, i) => Y[j] < BODY && !side(i * (N / n)); M.loft(g, L, { crease: 0.5, skip: (j, i) => !blue(j, i) }); M.loft(d, L, { crease: 0.5, skip: (j, i) => blue(j, i) })
    cube(t, 0, 0, TOP - 5, 1.6, H - TOP + 5, 0.7, RIB); cube(t, 0, 0, TOP + 3.4, 11, 0.5, 0.5, RIB); if (lod) { for (const s of [-1, 1]) for (const f of [-1, 1]) for (let i = 0; i < 3; i++) bar(t, P3((s * Math.PI) / 2 + f * FRONT, Y[i], 0.3), P3((s * Math.PI) / 2 + f * FRONT, Y[i + 1], 0.3), 1, 0.8, RIB); return }
    cube(t, 5.2, 0, TOP + 2.9, 1.6, 1.5, 1.2, GREY)
    const line = (f, y0, y1, w, m = 22) => { for (let i = 0; i < m; i++) { const a = y0 + ((y1 - y0) * i) / m, c = y0 + ((y1 - y0) * (i + 1)) / m; bar(t, P3(f(a), a, w * 0.35), P3(f(c), c, w * 0.35), w, w, RIB) } }
    for (const s of [-1, 1]) for (const e of [-1, 1]) { const m = (s * Math.PI) / 2; line(() => m + e * FRONT, 0, BODY, 0.75); line(() => m + e * FRONT * 0.62, 0, BODY, 0.3); line(y => m + e * (FRONT + 0.05 + 0.75 * Math.sin((y / BODY) * Math.PI)), 0, BODY, 0.5) }
    // net of the dark sides: lines that wind up and cross
    for (const s of [0, Math.PI]) for (let k = -2; k <= 2; k++) for (const e of [-1, 1]) line(y => s + k * 0.33 + e * (0.5 - y / BODY) * 0.66, 4, BODY - 2, 0.28, 16)
    ledge(t, L[13][1], BODY - 0.5, 0.35, 0.9, RIB); for (let i = 0; i < 8; i++) line(() => (i / 8) * 2 * Math.PI, BODY, TOP - 0.4, 0.22, 8)
    const Lm = b('elegance_tower_lamp'); for (const s of [-1, 1]) for (let y = 10; y < BODY; y += 8) for (const e of [-1, 1]) { const A = P3((s * Math.PI) / 2 + e * FRONT, y, 0.72), B = P3((s * Math.PI) / 2 + e * FRONT, y + 7.6, 0.72); bar(Lm, A, B, 0.18, 0.18) } cube(Lm, 0, 0, H - 0.4, 0.9, 0.5, 0.9)
    // foot: glass hall and flat canopies
    for (const p of along(L[0][1].filter((_, i) => i % 2 === 0), 2.7)) patch(t, p, [[-1, 0.3], [1, 0.3], [1, 5], [-1, 5]], 0.3, lin('#2f3b42')); for (const s of [-1, 1]) slab(t, M.rect(13, 6, 0, s * 13.4), 5, 5.8, RIB)
  },
}
