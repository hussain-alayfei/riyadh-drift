// Al Nakheel Tower, 200 m to the tips of its two antennas: bright blue mirror shaft, slanted roof (168 to 177 m), two lower shoulders with stone bands.
// Corrected Dec 2026 with the 2023 photo "KAFD 20230411 114620 (cropped)" on Commons, which looks straight at the north side: the arched stone portal is 51 m high and stands on
// the north side between the shoulders (it was 24 m high and on the ends), the shoulders run down to the street, a round blue glass bulge sits 75 m up on the end towards the road.
// Published: 200 m. Measured there: roof 171 m, shoulders 107 m, portal 51 m. The map outline (18.7 x 17.8 m) is only the shaft at roof level: the photo gives about 27 x 25 m.
// Guess: the south side is made like the north side, foot. Road on the +x side.
import * as M from './_mid.js'
const { lin, face, walls, lid, slab, cube, box4, rect } = M
const H = 200, SX = 13.5, SY = 12.5, SH = 18.5, BEIGE = lin('#cdbb97'), BEIGE2 = lin('#b3a07c'), WHITE = lin('#dfe2e2'), ROOF = lin('#6d7075'), DARK = lin('#1a2230')
const top = (x, y) => 172.5 + y * 0.36 // the roof falls to the south
export default {
  id: 'al_nakheel', name_ar: 'برج النخيل', name_en: 'Al Nakheel Tower', lat: 24.74886, lon: 46.65272, height: H, rot: 0.4466, replaces: [1304839121],
  sources: ['https://www.openstreetmap.org/way/1304839121', 'https://en.wikipedia.org/wiki/Al-Nakheel_Tower', 'https://commons.wikimedia.org/wiki/File:KAFD_20230411_114620_%28cropped%29.jpg'],
  footprint: rect(2 * SH, 2 * SY),
  materials: () => ({
    al_nakheel_glass: M.curtain({ bay: 1.5, floor: 4.2, glass: '#6188b4', spandrelColor: '#4a6d97', frame: '#8ba6c4', mullion: 0.05, transom: 0.07, spandrel: 0.9, vary: 0.1, lit: 0.24, glow: 0.9, seed: 41, rough: 0.1, env: 1.7 }),
    al_nakheel_trim: M.kit.solid({ color: '#ffffff', rough: 0.6 }), al_nakheel_lamps: M.kit.solid({ color: '#e9e3d4', glow: 2.8, glowColor: '#ffe0ae' }), al_nakheel_red: M.kit.solid({ color: '#7a3030', glow: 4, glowColor: '#ff2a1c' }),
  }),
  build(b, lod) {
    const g = b('al_nakheel_glass'), t = lod ? g : b('al_nakheel_trim'), f = v => (lod ? v.map(q => q * 1.25) : v), shaft = rect(2 * SX, 2 * SY)
    walls(g, shaft, 0, top); lid(t, shaft, (x, y) => top(x, y) - 0.6, true, f(ROOF))
    for (const e of [1, -1]) {
      const h = e > 0 ? 107 : 104, ring = e > 0 ? box4(SX, SH, -10.5, 10.5) : box4(-SH, -SX, -10.5, 10.5); walls(g, ring, 0, h, { u0: 50 }); lid(t, ring, h, true, f(BEIGE2))
      for (let y = lod ? 21 : 25.2; y < h; y += lod ? 21 : 8.4) { const r = M.grow(ring, 0.35); walls(t, r, y, y + (lod ? 2.6 : 1.5), { flat: true, col: f(BEIGE), skip: (i, p, q) => Math.abs(p[0]) < SX && Math.abs(q[0]) < SX }); if (!lod) { lid(t, r, y + 1.5, true, BEIGE); lid(t, r, y, false, BEIGE2) } }
      walls(t, M.grow(ring, 0.4), h - 2.2, h + 1, { flat: true, col: f(BEIGE) }); if (!lod) lid(t, M.grow(ring, 0.4), h + 0.9, true, BEIGE2)
    }
    for (const y of [-4.6, 4.6]) { t.cyl(0, top(0, y) - 1, -y, 0.42, 0.28, 12, lod ? 3 : 8, f(WHITE), false); t.cyl(0, top(0, y) + 11, -y, 0.22, 0.12, H - top(0, y) - 11, lod ? 3 : 6, f(WHITE), true) }
    if (lod) { for (const e of [1, -1]) slab(t, box4(-8.6, 8.6, Math.min(e * SY, e * (SY + 2.6)), Math.max(e * SY, e * (SY + 2.6))), 0, 50, f(lin('#d3cec2'))); return }
    const l = b('al_nakheel_lamps'), r = b('al_nakheel_red'); for (const y of [-4.6, 4.6]) { cube(r, 0, y, H - 1, 0.45, 0.45, 0.45); cube(r, 0, y, top(0, y) + 11, 0.6, 0.5, 0.6) }
    for (const [x, y] of [[SX, SY], [SX, -SY], [-SX, SY], [-SX, -SY]]) { cube(t, x, y, 0, 0.7, top(x, y) + 0.7, 0.7, lin('#7f98b5'), 0, 31) } // thin corner trims
    walls(t, M.grow(shaft, 0.12), (x, y) => top(x, y) - 0.4, (x, y) => top(x, y) + 0.9, { flat: true, col: WHITE }); slab(t, box4(-6, 6, -9, -2), 168, 173.5, ROOF)
    // low stone foot, columned porch
    const F = rect(2 * SH + 0.9, 2 * SY - 2), STONE = lin('#d3cec2'), STONE2 = lin('#aca595')
    walls(t, F, 0, 5.4, { flat: true, col: BEIGE }); walls(t, M.grow(F, 0.35), 5, 6.4, { flat: true, col: BEIGE2 }); lid(t, M.grow(F, 0.35), 6.4, true, BEIGE)
    for (const e of [1, -1]) { // portal: a tall stone frame with a glazed arch, two outer posts, round top
      const W = 4.6, Y0 = 38, n = 16, T = 51, Q = 8.6, y = e * (SY + 2.6), N = [0, 0, -e], P = (u, h, d = 0) => [u, h, -(y - e * d)], q4 = (p, nn, col, m = t) => face(m, p, nn, null, col), R = u => 47.5 + 3.5 * Math.cos((u / Q) * Math.PI / 2)
      for (const v of [1, -1]) { q4([P(v * W, 0), P(v * Q, 0), P(v * Q, Y0), P(v * W, Y0)], N, STONE); q4([P(v * Q, 0), P(v * Q, 0, 2.6), P(v * Q, R(Q), 2.6), P(v * Q, R(Q))], [v, 0, 0], STONE); q4([P(v * W, 0), P(v * W, 0, 2.2), P(v * W, Y0, 2.2), P(v * W, Y0)], [-v, 0, 0], STONE2); cube(t, v * (Q - 0.7), y + e * 0.4, 0, 1.4, R(Q) + 0.6, 1.2, STONE); cube(t, v * (W + 0.5), y + e * 0.3, 0, 0.8, Y0, 0.9, STONE2, 0, 15) }
      for (let i = 0; i < n; i++) { const A = k => [-Math.cos(Math.PI * k / n) * W, Y0 + Math.sin(Math.PI * k / n) * W * 1.5], [p, q] = [A(i), A(i + 1)], [a, c] = [-Q + (2 * Q * i) / n, -Q + (2 * Q * (i + 1)) / n]
        q4([P(p[0], p[1]), P(q[0], q[1]), P(c, R(c)), P(a, R(a))], N, STONE); q4([P(a, R(a)), P(c, R(c)), P(c, R(c), 2.6), P(a, R(a), 2.6)], [0, 1, 0], STONE); q4([P(p[0], p[1]), P(q[0], q[1]), P(q[0], q[1], 2.2), P(p[0], p[1], 2.2)], M.nrm([-(p[0] + q[0]), -4, 0]), STONE2)
        face(g, [P(p[0], 0, 2.2), P(q[0], 0, 2.2), P(q[0], q[1], 2.2), P(p[0], p[1], 2.2)], N, [[p[0], 0], [q[0], 0], [q[0], q[1]], [p[0], p[1]]], 0.7) }
      for (const v of [1, -1]) q4([P(v * W, Y0), P(v * Q, Y0), P(v * Q, R(Q)), P(v * W, Y0)], N, STONE)
      for (let i = -1; i <= 1; i++) cube(t, i * 2.3, e * (SY + 0.55), 0, 0.22, i ? 43 : 44.6, 0.3, WHITE, 0, 15); for (let h = 8.4; h < 42; h += 8.4) cube(t, 0, e * (SY + 0.55), h, 2 * W, 0.4, 0.3, WHITE)
      slab(t, box4(-11, 11, Math.min(e * (SY + 2), e * (SY + 7)), Math.max(e * (SY + 2), e * (SY + 7))), 5.6, 6.6, STONE); for (let i = 0; i < 5; i++) t.cyl(-10 + i * 5, 0, -e * (SY + 6.3), 0.42, 0.38, 5.6, 8, STONE, false); for (const v of [-7.6, 0, 7.6]) cube(l, v, e * (SY + 4.5), 5.45, 0.6, 0.12, 0.6)
    }
    // round glass bulge on the shoulder towards the road
    { const C = [75, 10.4], m = 24, P = (r, a) => { const d = 3 * Math.sqrt(Math.max(0, 1 - (r / C[1]) ** 2)); return [SH + 0.05 + d, C[0] + r * Math.sin(a), -r * Math.cos(a)] }, rs = [0, 4, 7, 9, 10, C[1]]; for (let i = 0; i < m; i++) for (let j = 0; j < 5; j++) { const [a, c] = [(i / m) * 2 * Math.PI, ((i + 1) / m) * 2 * Math.PI], p = [P(rs[j], a), P(rs[j + 1], a), P(rs[j + 1], c), P(rs[j], c)], N = p.map(v => M.nrm([(v[0] - SH) * 4 + 2.5, v[1] - C[0], v[2]])); face(g, p, N, p.map(v => [v[2] + 60, v[1]]), 0.7) } }
    M.dots(l, [SH + 0.9, -9], [SH + 0.9, 9], 6.6, 4.5, 0.3)
  },
}
