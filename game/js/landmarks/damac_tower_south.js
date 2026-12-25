// DAMAC Towers, south building. Rebuilt Dec 2026 (the older shape, a stone spine between glass shoulders, does not match the photos).
// Measured on photo CTBUH 112592 (from the road, clear day) and the satellite views 2023 and 2025: a slab along the road, blue glass on both broad sides in a wide
// sand-coloured frame, arched top that falls towards the north, upright band on the north side bends inwards, sand-coloured sun blades beside it, both frames stand
// higher than the roof and are tied by white struts, plant between them. Height 150 m to the mast (published list), frame 141 m. Guess: west side (like the
// east side), ends, ground floor, night light. The name on the arch is left out. Road on the +y side, north is -x.
import * as M from './_kf.js'
const { lin, lerp, walls, lid, slab, cube, box4, face, along, patch, bar, mast, pairs } = M
const TAN = lin('#cdb592'), TAN2 = lin('#a8916f'), WHITE = lin('#e6e4de'), DECK = lin('#a59a88'), GREY = lin('#8a8c8b'), F = 3.75
/** builds one of the two towers: X half length, Y half depth of the slab, y0 shift, T top of the arch, H tip of the mast, foot: plan of the podium */
export function tower(b, lod, id, { X, Y, y0 = 0, T, H, foot }) {
  const g = b(id + '_glass'), t = lod ? g : b(id + '_trim'), k = c => (lod ? c.map(v => v * 1.35) : c), n = lod ? 5 : 14
  const arc = x => { const u = (x / X - 0.35) / 1.35; return T - (u < 0 ? 12 * u * u + 1.5 * u ** 4 : 9 * u * u) } // highest at a third towards the south
  const inner = h => -X + 2.2 + 4.2 * (h / T) ** 2.2, bulge = x => 1.7 * (1 - (x / X) ** 2), at = (x, h, s, o = 0) => [x, h, -(y0 + s * (Y + bulge(x) + o))]
  for (const s of [1, -1]) {
    // broad side: glass, frame in front of it
    const xs = Array.from({ length: n + 1 }, (_, i) => -X + (2 * X * i) / n); for (let i = 0; i < n; i++) { const [a, c] = [xs[i], xs[i + 1]], q = v => M.nrm([(3.4 * v) / X ** 2, 0, -s]); face(g, [at(a, 0, s), at(c, 0, s), at(c, arc(c) - 5, s), at(a, arc(a) - 5, s)], [q(a), q(c), q(c), q(a)], [[a + 60, 0], [c + 60, 0], [c + 60, arc(c) - 5], [a + 60, arc(a) - 5]]) }
    const O = 0.9, plate = (p, col) => face(t, p, [0, 0, -s], null, k(col)); for (let i = 0; i < n; i++) { const [a, c] = [xs[i], xs[i + 1]], w = x => 7 - 1.6 * (x / X); plate([at(a, arc(a) - w(a), s, O), at(c, arc(c) - w(c), s, O), at(c, arc(c), s, O), at(a, arc(a), s, O)], TAN); if (!lod) { face(t, [at(a, arc(a), s, O), at(c, arc(c), s, O), at(c, arc(c), s, -0.6), at(a, arc(a), s, -0.6)], [0, 1, 0], null, TAN); face(t, [at(a, arc(a) - w(a), s, O), at(c, arc(c) - w(c), s, O), at(c, arc(c) - w(c), s), at(a, arc(a) - w(a), s)], [0, -1, 0], null, TAN2) } face(t, [at(a, arc(a) - 9, s, -0.6), at(c, arc(c) - 9, s, -0.6), at(c, arc(c), s, -0.6), at(a, arc(a), s, -0.6)], [0, 0, s], null, k(TAN2)) }
    const m = lod ? 3 : 12, up = (f0, f1) => { for (let j = 0; j < m; j++) { const h0 = (T - 6) * (j / m), h1 = (T - 6) * ((j + 1) / m); plate([at(f0(h0), h0, s, O), at(f1(h0), h0, s, O), at(f1(h1), Math.min(h1, arc(f1(h1)) - 3), s, O), at(f0(h1), Math.min(h1, arc(f0(h1)) - 3), s, O)], TAN); if (!lod) for (const [f, e] of [[f0, -1], [f1, 1]]) face(t, [at(f(h0), h0, s, O), at(f(h1), Math.min(h1, arc(f(h1)) - 3), s, O), at(f(h1), Math.min(h1, arc(f(h1)) - 3), s), at(f(h0), h0, s)], [e, 0, 0], null, TAN2) } }
    up(() => -X, inner); up(() => X - 3.6, () => X); if (lod) continue
    // sun blades: from the bent band towards the middle, thin lines beside the south band
    for (let h = 12; h < T - 14; h += F) { const x = inner(h); for (let i = 0; i < 2; i++) { const a = x + i * 4.6, c = a + 4.6; bar(t, at(a, h, s, 0.5), at(c, h, s, 0.5), 0.9, 0.45, TAN) } bar(t, at(X - 6.4, h, s, 0.35), at(X - 3.6, h, s, 0.35), 0.6, 0.3, TAN) }
  }
  // ends: glass between the frames, side of the frames
  for (const e of [1, -1]) { const x = e * X, h = arc(x) - 9; walls(g, e > 0 ? [[x - 0.8, y0 - Y], [x - 0.8, y0 + Y]] : [[x + 0.8, y0 + Y], [x + 0.8, y0 - Y]], 0, h, { open: true }); for (const s of [1, -1]) slab(t, box4(Math.min(x, x - e * 2), Math.max(x, x - e * 2), ...(s > 0 ? [y0 + Y - 1.6, y0 + Y + 0.9] : [y0 - Y - 0.9, y0 - Y + 1.6])), 0, arc(x), k(e > 0 ? WHITE : TAN)); if (!lod) for (let y = 13; y < h; y += F) cube(t, x - e * 0.7, y0, y, 0.3, 1, 2 * Y - 3, WHITE) }
  const RF = T - 17; lid(t, box4(-X + 0.8, X - 0.8, y0 - Y, y0 + Y), RF, true, k(DECK)); mast(t, X * 0.45, y0, RF, H, 0.4, k(WHITE)); walls(t, foot, 0, 6.4, { flat: true, col: k(TAN) }); lid(t, foot, 6.4, true, k(DECK)); if (lod) return
  for (const x of [-X * 0.62, -X * 0.1, X * 0.5]) for (const e of [1, -1]) bar(t, [x, RF + 5, -(y0 - e * (Y - 0.4))], [x + 6, RF + 5, -(y0 + e * (Y - 0.4))], 0.6, 0.6, WHITE)
  for (const [x, w, h] of [[-X * 0.75, 6, 4], [-X * 0.35, 9, 5.5], [X * 0.12, 7, 4.4], [X * 0.72, 8, 3.6]]) cube(t, x, y0, RF, w, h, 2 * Y - 5, GREY)
  // ground floor: glass between sand-coloured piers, canopy to the road
  const L = b(id + '_lamps'); for (const p of along(foot, 5.4)) { patch(g, p, [[-2, 0.4], [2, 0.4], [2, 5], [-2, 5]], 0.1, 1, [[0, 0.4], [4, 0.4], [4, 3.4], [0, 3.4]]); patch(L, p, [[-2, 5.2], [2, 5.2], [2, 5.4], [-2, 5.4]], 0.15) } M.ledge(t, foot, 5.8, 0.3, 0.9, WHITE)
  const fy = Math.max(...foot.map(p => p[1])); slab(t, box4(-6, 6, fy, fy + 6), 4.8, 5.4, WHITE); for (const x of [-5, 5]) cube(t, x, fy + 5.4, 0, 0.5, 4.8, 0.5, WHITE)
  for (const s of [1, -1]) for (let i = 0; i < 20; i++) { const a = lerp(-X, X, i / 20), c = lerp(-X, X, (i + 1) / 20); bar(L, at(a, arc(a) + 0.12, s, 0.8), at(c, arc(c) + 0.12, s, 0.8), 0.22, 0.2) } cube(L, X * 0.45, y0, H - 0.5, 0.5, 0.5, 0.5)
}
export const looks = (id, seed) => ({
  [id + '_glass']: M.glass({ pane: [1.55, F], tint: [212, 219, 44, 50], vary: 6, hl: ['#5f7396', 0.3], vl: ['#5a6f93', 0.09], office: [3.1, F], zones: [[0, 0.3], [140, 0.3]], warm: 0.9, env: 1.7, seed }),
  [id + '_trim']: M.kit.solid({ color: '#ffffff', rough: 0.55, metal: 0.12 }), [id + '_lamps']: M.kit.solid({ color: '#e6dcc6', glow: 1.8, glowColor: '#ffe0ab' }),
})
const FOOT = pairs([-26.87, -17.25, -26.74, 17.25, 2.86, 17.25, 26.87, 17.25, 26.74, -17.25])
export default {
  id: 'damac_tower_south', name_ar: 'داماك تاورز (الجنوبي)', name_en: 'DAMAC Towers, south', lat: 24.70896, lon: 46.67276, height: 150, rot: -1.129, replaces: [1012414578],
  sources: ['https://www.openstreetmap.org/way/1012414578', 'https://www.skyscrapercenter.com/building/damac-paramount-hotel/16253', 'https://commons.wikimedia.org/wiki/Category:King_Fahd_Road,_Riyadh'],
  footprint: FOOT, materials: () => looks('damac_tower_south', 71),
  build(b, lod) { tower(b, lod, 'damac_tower_south', { X: 25.6, Y: 9.4, y0: -4.5, T: 141, H: 150, foot: M.ccw(FOOT) }) },
}
