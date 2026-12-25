// Al Faisaliah: four curved ribs that meet in a point, stacked office blocks with sunshades between three brace belts, a gold glass ball, an open lantern.
// Proportions measured on photos/02_faisaliah_tahlia 03 and 05 (the ball is 24 m wide): deck at 184 m, belts at 67, 119 and 164 m.
import { kit, face, beam, bx, loft, lid, ball, rod, side, mix, over } from './_south.js'
const id = 'al_faisaliah', H = 266.9, FL = 3.73, half = h => 0.25 + 20.2 * (1 - (Math.min(h, 262) / 262) ** 2.25), SHADE = '#c6cacc'
const BLOCKS = [[2, 18], [21, 32], [34, 44]], BELTS = [[18, 21], [32, 34], [44, 46]], DECK = 184
const sq = a => [[a, a], [a, -a], [-a, -a], [-a, a]]
export default {
  id, name_ar: 'برج الفيصلية', name_en: 'Al Faisaliah Tower', lat: 24.6902, lon: 46.68501, height: H, rot: -0.4184, replaces: [1445986915],
  sources: ['https://www.openstreetmap.org/way/1445986915', 'https://www.skyscrapercenter.com/building/al-faisaliah-center/701', 'https://www.fosterandpartners.com/projects/al-faisaliah-center', 'https://commons.wikimedia.org/wiki/File:Al-Faisaliyyah_Tower.jpg', 'https://commons.wikimedia.org/wiki/File:Riyadh_Skyline.jpg'],
  footprint: [[-20.97, -19.98], [20.84, -19.98], [20.97, 19.98], [-20.84, 19.98]],
  materials: () => ({
    [id + '_glass']: kit.curtain({ bay: 1.5, floor: FL, glass: '#33434e', frame: '#6d767b', mullion: 0.08, transom: 0.1, spandrel: 1.7, spandrelColor: SHADE, vary: 0.2, lit: 0.55, glow: 1.25, litColor: '#ffe0a0', env: 1.3 }),
    [id + '_metal']: kit.solid({ color: '#dcdfe0', rough: 0.42, metal: 0.15 }),
    [id + '_glow']: kit.solid({ color: '#b9b7a6', rough: 0.6, glow: 0.42, glowColor: '#ffd658' }),
    [id + '_ball']: kit.solid({ color: '#a18848', rough: 0.14, metal: 0.95, glow: 0.03, glowColor: '#c98a2c', env: 1.8 }),
  }),
  build(b, lod) {
    const g = b(id + '_glass'), G = b(id + '_glow'), M = lod ? g : b(id + '_metal'), B = lod ? g : b(id + '_ball'), k = lod ? [0.75, 0.85] : undefined, C = (hex, v) => (lod ? over(SHADE, hex) : v), white = C('#dcdfe0', 1)
    // four ribs, one lofted square bar each
    const cuts = lod ? [0, 60, 120, 175, 225, 257] : [0, 20, 40, 60, 80, 100, 120, 140, 160, 175, 190, 205, 220, 235, 248, 257]
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (let i = 0; i + 1 < cuts.length; i++) { const p = h => [sx * half(h), h, sz * half(h)], w = mix(1.9, 0.7, cuts[i] / 257) * (lod ? 1.25 : 1); beam(M, p(cuts[i]), p(cuts[i + 1]), w, w * 1.1, [sx, 0.1, sz], white, k) }
    // glass of the office blocks: sunshades sit in front of the light band of each floor
    for (const [f0, f1] of BLOCKS) { const st = lod ? f1 - f0 : 2, L = []; for (let f = f0; f <= f1; f += st) L.push([f * FL, sq(half(f * FL) - 0.6)]); loft(g, L) }
    if (!lod) for (let s = 0; s < 4; s++) { const T = side(s), q = (p, o, c) => face(M, p.map(T), T(o), undefined, c)
      for (const [f0, f1] of BLOCKS) for (let f = f0; f < f1; f++) { const y = f * FL, a = half(y + 1) - 0.6, w = a - 0.5, n = 7, d = 2 * w / n
        for (let i = 0; i < n; i++) { const x0 = -w + i * d + 0.1, x1 = x0 + d - 0.2, P = [[1.95, 0.05], [1.45, 0.8], [0.5, 1.15]]; q([[x0, y + P[0][0], a + P[0][1]], [x1, y + P[0][0], a + P[0][1]], [x1, y + P[1][0], a + P[1][1]], [x0, y + P[1][0], a + P[1][1]]], [0, 1, 0.8], 0.98); q([[x0, y + P[1][0], a + P[1][1]], [x1, y + P[1][0], a + P[1][1]], [x1, y + P[2][0], a + P[2][1]], [x0, y + P[2][0], a + P[2][1]]], [0, 0.3, 1], 0.92); q([[x0, y + P[2][0], a + P[2][1]], [x1, y + P[2][0], a + P[2][1]], [x1, y + 0.9, a], [x0, y + 0.9, a]], [0, -1, 0], 0.35) } }
    }
    // brace belts: a lit recess behind a shallow K of white beams
    for (const [f0, f1] of BELTS) { const y0 = f0 * FL, y1 = f1 * FL, a0 = half(y0), a1 = half(y1); if (!lod) { lid(M, sq(a0), y0, 0.8); lid(M, sq(a1), y1, 0.5, undefined, -1) } loft(G, [[y0, sq(a0 - (lod ? 1.5 : 2.6))], [y1, sq(a1 - (lod ? 1.2 : 1.6))]], { uv: k, col: 0.55 })
      for (let s = 0; s < 4; s++) { const T = side(s), bar = (p, q, w) => beam(M, T(p), T(q), w, lod ? 0.4 : 0.9, T([0, 0, 1]), white, k); bar([-a0, y0 + 0.4, a0], [a0, y0 + 0.4, a0], 0.9); bar([-a1, y1 - 0.4, a1], [a1, y1 - 0.4, a1], 0.9); bar([-a0 * 0.96, y0 + 0.8, a0], [0, y1 - 0.8, a1], 0.95); bar([a0 * 0.96, y0 + 0.8, a0], [0, y1 - 0.8, a1], 0.95); if (!lod) { const m = mix(a0, a1, 0.5); bar([-a1 * 0.97, y1 - 0.8, a1], [-m * 0.5, (y0 + y1) / 2, m], 0.6); bar([a1 * 0.97, y1 - 0.8, a1], [m * 0.5, (y0 + y1) / 2, m], 0.6) } } }
    // plain cladding below the deck, with panel joints, then the deck and its glass rail
    { const y = 46 * FL, a0 = half(y) - 0.4, a1 = half(DECK) - 0.4; loft(M, lod ? [[y, sq(a0)], [DECK, sq(a1)]] : [0, 1, 2, 3].map(i => [mix(y, DECK, i / 3), sq(mix(a0, a1, i / 3))]), { uv: k, col: C('#aeadA4'.toLowerCase(), 0.62) }); lid(M, sq(a1 + 0.8), DECK, C('#9a9a96', 0.5), k); if (!lod) { loft(M, [[DECK - 0.6, sq(a1 + 0.8)], [DECK, sq(a1 + 0.8)]]); for (let s = 0; s < 4; s++) { const T = side(s); for (let i = 0; i < 9; i++) { const x = mix(-a1, a1, i / 8); beam(M, T([x, DECK, a1 + 0.6]), T([x, DECK + 1.6, a1 + 0.8]), 0.12, 0.12, T([0, 0, 1])) } beam(M, T([-a1, DECK + 1.6, a1 + 0.8]), T([a1, DECK + 1.6, a1 + 0.8]), 0.14, 0.14, T([0, 0, 1])) } } }
    // the ball: triangular gold panes that all shine a little differently
    ball(B, 0, 197, 0, 12, lod ? 10 : 24, lod ? 6 : 14, { uv: k, col: C('#7d6a3a', 1), tint: (i, j, t) => 0.55 + ((i * 7 + j * 13 + t * 5) % 11) / 11 * (lod ? 0.4 : 0.75) }); if (!lod) rod(M, 0, DECK, 0, 4.5, 4.5, 3, 12, 0.5)
    // open lantern: dark decks on a mast, thin cross bracing, glass point
    const dk = C('#4b4f50', 0.25); for (const [i, h] of [211, 217, 222.5, 227.5, 232].entries()) if (!lod || i % 2 === 0) { const a = half(h) * 0.74; bx(M, -a, a, h, h + (lod ? 1.2 : 0.7), -a, a, dk, k, 'lrudbf') }
    rod(M, 0, 208, 0, lod ? 1.4 : 0.9, 0.7, 30, lod ? 4 : 8, dk, k)
    if (!lod) for (let s = 0; s < 4; s++) { const T = side(s), R = [206, 214, 221.5, 228.5, 235, 241]; for (let i = 0; i < 5; i++) { const a = half(R[i]), c = half(R[i + 1]); beam(G, T([-a, R[i], a]), T([c, R[i + 1], c]), 0.28, 0.28, T([0, 0, 1])); beam(G, T([a, R[i], a]), T([-c, R[i + 1], c]), 0.28, 0.28, T([0, 0, 1])); beam(M, T([-a, R[i], a]), T([a, R[i], a]), 0.35, 0.35, T([0, 0, 1])) } }
    { const a = half(240) - 0.35, t = half(257) + 0.1; loft(G, [[234, sq(0.6)], [240, sq(a)], [257, sq(t)]], { uv: k, col: [0.72, 0.86, 0.82] }) }
    rod(M, 0, 256, 0, 0.55, 0.06, H - 256, lod ? 4 : 8, white, k)
    // foot: glass hall between stone piers, a canopy on every side
    if (lod) loft(g, [[0, sq(half(0) - 0.6)], [2 * FL, sq(half(2 * FL) - 0.6)]], { uv: k, col: over(SHADE, '#8f8a7c') })
    else { const a = half(0) - 2.2, y = 2 * FL; loft(g, [[0, sq(a)], [y, sq(a)]], { v: [1.85, 3.65] }); lid(M, sq(half(y)), y, 0.7, undefined, -1); loft(M, [[y - 0.9, sq(half(y) - 0.1)], [y + 0.2, sq(half(y) - 0.1)]]); for (let s = 0; s < 4; s++) { const T = side(s); for (let i = 1; i < 7; i++) { const x = mix(-half(0), half(0), i / 7); beam(M, T([x, 0, a + 1]), T([x, y - 0.8, a + 1]), 1.1, 1.4, T([0, 0, 1]), [0.85, 0.76, 0.6]) } bx2(M, T, -7, 7, 4.3, 4.8, a, a + 6.5); for (const x of [-6.4, 6.4]) beam(M, T([x, 0, a + 6]), T([x, 4.3, a + 6]), 0.35, 0.35, T([0, 0, 1])) } }
  },
}
const bx2 = (b, T, x0, x1, y0, y1, z0, z1) => { const p = [[x0, y0, z0], [x1, y1, z1]].map(T); bx(b, Math.min(p[0][0], p[1][0]), Math.max(p[0][0], p[1][0]), y0, y1, Math.min(p[0][2], p[1][2]), Math.max(p[0][2], p[1][2]), 1, undefined, 'lrudbf') }
