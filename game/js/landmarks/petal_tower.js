// The "tulip" tower beside the bullet tower, west of it; probably the Spimaco Addwaeih tower (name likely, not proven). Not on OpenStreetMap.
// Measured: place and plan (22 x 24 m) from the satellite view of 2023, error about 5 m; shape on photo CTBUH 105432: petals with white curved edges that
// cross on every side, dark green glass, white ladder ribs on the east side, tips of different height above an open top. Height of the highest tip by comparing
// with the 130 m tower beside it on the same photo: about 86 m. (CTBUH estimates 101 m for the Spimaco tower.) Guess: west and north side, night light.
import * as M from './_kf.js'
const { lin, slab, along, patch, bar, lid } = M
const RIB = lin('#e9ebe6'), GREY = lin('#8a9288'), K = [[0, 0.8], [14, 0.9], [34, 1], [52, 0.96], [66, 0.83], [78, 0.68], [90, 0.52]], k = y => { for (let i = 1; i < K.length; i++) if (y <= K[i][0]) { const [a, p] = K[i - 1], [b, q] = K[i], t = (y - a) / (b - a), s = t * t * (3 - 2 * t) * 0.4 + t * 0.6; return p + (q - p) * s } return 0.52 }
const TIP = [72, 70, 77, 86], C = [[11.4, -10.6], [11.4, 10.6], [-11.4, 10.6], [-11.4, -10.6]], n = 10 // corners: SE, NE, NW, SW
const base = i => { const s = Math.floor(i / n) % 4, u = (i % n) / n, A = C[s], B = C[(s + 1) % 4], m = Math.sin(u * Math.PI) * 1.7, o = [[1, 0], [0, 1], [-1, 0], [0, -1]][s]; return [A[0] + (B[0] - A[0]) * u + o[0] * m, A[1] + (B[1] - A[1]) * u + o[1] * m] }
const top = i => { const s = Math.floor(i / n) % 4, u = (i % n) / n; return u < 0.5 ? 54 + (TIP[s] - 54) * (1 - 2 * u) ** 1.7 : 54 + (TIP[(s + 1) % 4] - 54) * (2 * u - 1) ** 1.7 }, at = (i, y, d = 0) => { const p = base(((i % (4 * n)) + 4 * n) % (4 * n)), l = Math.hypot(...p), q = k(y) + d / l; return [p[0] * q, y, -p[1] * q] }
export default {
  id: 'petal_tower', name_ar: 'برج البتلات', name_en: 'Petal tower', lat: 24.78714, lon: 46.63466, height: 86, rot: 0.39, replaces: [],
  sources: ['https://www.skyscrapercenter.com/building/spimaco-addwaeih-tower/44945'],
  footprint: Array.from({ length: 16 }, (_, i) => base(i * 2.5)),
  materials: () => ({
    petal_tower_glass: M.glass({ pane: [1.5, 3.9], tint: [128, 150, 14, 24], vary: 5, hl: ['#5c6a60', 0.3], vl: ['#57645b', 0.08], office: [3, 3.9], zones: [[0, 0.3], [60, 0.3]], dark: [[62, 90]], warm: 0.6, env: 1.6 }),
    petal_tower_trim: M.kit.solid({ color: '#ffffff', rough: 0.45, metal: 0.15 }),
    petal_tower_lamp: M.kit.solid({ color: '#e4e8e2', rough: 0.4, glow: 1.7, glowColor: '#e6fff0' }),
  }),
  build(b, lod) {
    const g = b('petal_tower_glass'), t = lod ? g : b('petal_tower_trim'), st = lod ? 5 : 1, m = lod ? 5 : 14, idx = Array.from({ length: (4 * n) / st }, (_, i) => i * st), G = Array.from({ length: m + 1 }, (_, j) => idx.map(i => at(i, (top(i) * j) / m)))
    let u = 0; const U = idx.concat(4 * n).map((i, q) => { if (q) { const [a, c] = [base(i - st), base(i % (4 * n))]; u += Math.hypot(a[0] - c[0], a[1] - c[1]) } return u }), uv = (j, i) => [U[i], (top((i * st) % (4 * n)) * j) / m]
    M.sheet(g, G, { uv, crease: 0.6 }); M.sheet(t, G.slice(-Math.ceil(m * 0.45)), { flip: true, crease: 0.6, col: GREY }); lid(t, idx.map(i => { const p = at(i, 52); return [p[0], -p[2]] }), 52, true, GREY)
    // white edges: along the open top and, on every side, two arcs from the lower corners to the opposite tips
    const w = lod ? 1.2 : 1, q = lod ? 5 : 16, rim = lod ? 5 : 1; for (let i = 0; i < 4 * n; i += rim) bar(t, at(i, top(i), 0.1), at(i + rim, top((i + rim) % (4 * n)), 0.1), w, w, RIB)
    const arc = (s, dir, from, ww) => { const f = v => { const a = dir > 0 ? v : 1 - v, y = 2 + (TIP[(s + (dir > 0 ? 1 : 0)) % 4] - 2) * v ** 0.92, e = from + (1 - from) * (1 - Math.cos((v ** 1.35 * Math.PI) / 2)); return [s * n + (dir > 0 ? e : 1 - e) * n * 0.999, Math.min(y, 200), a] }; for (let i = 0; i < q; i++) { const [i0, y0] = f(i / q), [i1, y1] = f((i + 1) / q), P = (x, y) => { const a = Math.floor(x), c = at(a, y, 0.35), e = at(a + 1, y, 0.35), z = x - a; return c.map((v, h) => v + (e[h] - v) * z) }; bar(t, P(i0, y0), P(i1, y1), ww, ww, RIB) } }
    for (let s = 0; s < 4; s++) for (const d of [1, -1]) arc(s, d, 0.06, w); if (lod) return
    // corner ribs, ladder ribs on the east side
    for (let s = 0; s < 4; s++) for (let i = 0; i < 14; i++) bar(t, at(s * n, (TIP[s] * i) / 14, 0.1), at(s * n, (TIP[s] * (i + 1)) / 14, 0.1), 0.5, 0.5, RIB)
    for (let y = 6; y < 58; y += 3.9) for (const i of [7, 8]) bar(t, at(i, y, 0.3), at(i + 1, y, 0.3), 0.7, 0.35, RIB);
    const L = b('petal_tower_lamp'); for (let i = 0; i < 4 * n; i++) bar(L, at(i, top(i) - 0.2, 0.68), at(i + 1, top((i + 1) % (4 * n)) - 0.2, 0.68), 0.18, 0.3)
    const r = Array.from({ length: 20 }, (_, i) => base(i * 2).map(v => v * 0.8)); for (const p of along(r, 3)) patch(t, p, [[-1.1, 0.3], [1.1, 0.3], [1.1, 4.4], [-1.1, 4.4]], 0.45, lin('#303a34')); slab(t, M.rect(10, 6, 0, -12), 4.6, 5.3, RIB)
  },
}
