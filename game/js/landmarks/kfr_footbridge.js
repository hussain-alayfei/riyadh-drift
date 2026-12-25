// Covered footbridge over King Fahd Road, one piece that can be placed several times. Local x runs across the road, 0 is the median.
// Shape from photos of 2016 and 2021: pale blue-grey sides with one long eye-shaped opening, trusses behind it, a gently arched roof.
// Stairs, lift towers and the median pier are guesses in the same style. Clear height under the deck 5.7 m.
import * as M from './_mid.js'
const { lin, lerp, face, nrm, slab, cube, box4, walls } = M
const L = 35, W = 2.6, D0 = 5.7, D1 = 6.2, PALE = lin('#bcc6cf'), BLUE = lin('#7f93a8'), CONC = lin('#c9c5bb'), CONC2 = lin('#a8a49a'), STEEL = lin('#dfe3e5'), FLOOR = lin('#8b8880'), GLASS = lin('#4d6470')
const roof = x => 10.6 + 1.7 * (1 - (x / L) ** 2), eye = x => { const s = Math.sqrt(Math.max(0, 1 - Math.abs(x / 29) ** 2.6)); return [8.95 - 1.65 * s, 8.95 + (roof(x) - 0.75 - 8.95) * s] }
const END = e => box4(e > 0 ? 33 : -40.4, e > 0 ? 40.4 : -33, -20.5, 3.4)
export default {
  id: 'kfr_footbridge', name_ar: 'جسر مشاة طريق الملك فهد', name_en: 'King Fahd Road footbridge', lat: 24.7135, lon: 46.6726, height: 13.2, rot: 0.42, replaces: [],
  sources: ['https://commons.wikimedia.org/wiki/Category:King_Fahd_Road,_Riyadh'],
  footprint: [], // one outline would close the road; the solid parts are in footprints
  footprints: [END(-1), END(1), box4(-0.6, 0.6, -2.4, 2.4)],
  materials: () => ({
    kfr_footbridge_body: M.kit.solid({ color: '#ffffff', rough: 0.55, metal: 0.1 }), kfr_footbridge_glow: M.kit.solid({ color: '#dfe6ec', glow: 2.2, glowColor: '#dfeaff' }),
  }),
  build(b, lod) {
    const t = b('kfr_footbridge_body'), N = lod ? 12 : 44, X = i => lerp(-L, L, i / N), q = (P, n, c) => face(t, P, n, null, c)
    for (let i = 0; i < N; i++) {
      const a = X(i), c = X(i + 1), [la, ha] = eye(a), [lc, hc] = eye(c), ra = roof(a), rc = roof(c), n = nrm([ra - rc, c - a, 0])
      for (const e of [1, -1]) { const z = -e * W, v = [0, 0, -e], w = z + e * 0.28, u = [0, 0, e]
        q([[a, D0 - 0.25, z], [c, D0 - 0.25, z], [c, lc, z], [a, la, z]], v, PALE); q([[a, ha, z], [c, hc, z], [c, rc, z], [a, ra, z]], v, PALE); if (lod) continue
        q([[a, D1, w], [c, D1, w], [c, lc, w], [a, la, w]], u, PALE); q([[a, ha, w], [c, hc, w], [c, rc - 0.3, w], [a, ra - 0.3, w]], u, PALE)
        q([[a, la, z], [c, lc, z], [c, lc, w], [a, la, w]], nrm([la - lc, c - a, 0]), STEEL); q([[a, ha, z], [c, hc, z], [c, hc, w], [a, ha, w]], nrm([hc - ha, a - c, 0]), STEEL)
        q([[a, D0 - 0.25, z - e * 0.14], [c, D0 - 0.25, z - e * 0.14], [c, D1 + 0.25, z - e * 0.14], [a, D1 + 0.25, z - e * 0.14]], v, BLUE); q([[a, D1 + 0.25, z], [c, D1 + 0.25, z], [c, D1 + 0.25, z - e * 0.14], [a, D1 + 0.25, z - e * 0.14]], [0, 1, 0], BLUE) }
      q([[a, ra, -W - 0.35], [c, rc, -W - 0.35], [c, rc, W + 0.35], [a, ra, W + 0.35]], n, BLUE); q([[a, D0, -W], [c, D0, -W], [c, D0, W], [a, D0, W]], [0, -1, 0], CONC2); if (lod) continue
      for (const e of [1, -1]) q([[a, ra - 0.35, e * (W + 0.35)], [c, rc - 0.35, e * (W + 0.35)], [c, rc, e * (W + 0.35)], [a, ra, e * (W + 0.35)]], [0, 0, e], BLUE)
      q([[a, ra - 0.35, -W - 0.35], [c, rc - 0.35, -W - 0.35], [c, rc - 0.35, W + 0.35], [a, ra - 0.35, W + 0.35]], n.map(v => -v), STEEL); q([[a, D1, -W], [c, D1, -W], [c, D1, W], [a, D1, W]], [0, 1, 0], FLOOR)
    }
    // ends: lift tower, landing, stair along the kerb
    for (const e of [1, -1]) {
      const x = e * 36.9, r = (x0, x1, y0, y1) => box4(Math.min(e * x0, e * x1), Math.max(e * x0, e * x1), y0, y1)
      slab(t, r(L - 2, 40.2, -3.2, 3.2), D0 - 0.3, D1, CONC); slab(t, r(35.4, 38.4, 0.1, 3.1), lod ? 0 : 0.1, 13, PALE); slab(t, r(35.1, 38.7, -0.2, 3.3), 12.9, 13.2, BLUE)
      const n = 38, y0 = -3.2, S = i => y0 - (i / n) * 14.6 - (i > n / 2 ? 1.6 : 0) // two flights with a landing in between
      if (lod) { for (const s of [1, -1]) q([[x + s * 1.3, D1 + 1, 3.2], [x + s * 1.3, 1, 19.4], [x + s * 1.3, 0, 19.4], [x + s * 1.3, D0 - 0.8, 3.2]], [s, 0, 0], CONC); q([[x - 1.3, D1 + 0.9, 3.2], [x + 1.3, D1 + 0.9, 3.2], [x + 1.3, 1, 19.4], [x - 1.3, 1, 19.4]], [0, 1, 0.3], CONC); cube(t, e * 34.2, 0, 0, 1.4, D0, 3.4, CONC, 0, 15); continue }
      for (let i = 0; i < n; i++) { const h = D1 * (1 - (i + 1) / n), a = S(i), c = S(i + 1), y = -a; q([[x - 1.2, h, y], [x + 1.2, h, y], [x + 1.2, h, -c], [x - 1.2, h, -c]], [0, 1, 0], FLOOR); q([[x - 1.2, h, y], [x + 1.2, h, y], [x + 1.2, h + D1 / n, y], [x - 1.2, h + D1 / n, y]], [0, 0, 1], CONC2) }
      const m = [[y0, D1], [S(n / 2), D1 / 2], [S(n / 2) - 1.6, D1 / 2], [S(n), 0]] // solid concrete side walls that follow the steps
      for (const s of [1, -1]) for (let i = 0; i < 3; i++) { const [a, h] = m[i], [c, k] = m[i + 1], z = [x + s * 1.2, x + s * 1.45], lo = v => Math.max(0, v - 0.75), P = (xx, u, v) => [xx, v, -u]; for (const j of [0, 1]) q([P(z[j], a, lo(h)), P(z[j], c, lo(k)), P(z[j], c, k + 1.05), P(z[j], a, h + 1.05)], [j ? s : -s, 0, 0], CONC); q([P(z[0], a, h + 1.05), P(z[0], c, k + 1.05), P(z[1], c, k + 1.05), P(z[1], a, h + 1.05)], [0, 1, 0], CONC); if (s > 0) q([P(x - 1.45, a, lo(h)), P(x + 1.45, a, lo(h)), P(x + 1.45, c, lo(k)), P(x - 1.45, c, lo(k))], [0, -1, 0], CONC2) }
      for (const [y, h] of [[S(n / 2) - 0.8, D1 / 2 - 0.7], [-2, D0 - 0.3], [2, D0 - 0.3]]) cube(t, e * (y === 2 ? 34.3 : 36.9), y, 0, y === 2 ? 1.1 : 1.6, h, 0.9, CONC, 0, 15); cube(t, e * 34.3, -2, 0, 1.1, D0 - 0.3, 0.9, CONC, 0, 15)
      for (const [px, py, sx, sy] of [[36.9, 3.16, 1.9, 0.1], [36.9, 0.04, 1.9, 0.1], [38.44, 1.6, 0.1, 1.9]]) cube(t, e * px, py, 0.6, sx, 11.6, sy, GLASS, 0, 15); cube(t, e * 36.9, -0.02, 0.1, 1.5, 2.2, 0.16, STEEL) // glazed lift shaft and its door
      walls(t, r(L, 40.2, -3.2, -3.05), D1, D1 + 1.1, { flat: true, col: CONC, skip: (i, p, w) => Math.abs((p[0] + w[0]) / 2 - x) < 1 }); walls(t, r(40.05, 40.2, -3.2, 3.2), D1, D1 + 1.1, { flat: true, col: CONC }); slab(t, r(L - 0.5, 40.4, -3.4, 0), 9.9, 10.15, BLUE); for (const y of [-3, -0.3]) cube(t, e * 40, y, D1, 0.18, 3.8, 0.18, STEEL, 0, 15)
      const l = b('kfr_footbridge_glow'); cube(l, e * 37.5, -1.6, 9.82, 0.9, 0.1, 0.9)
    }
    // slim pier in the median
    cube(t, 0, 0, 0, lod ? 0.8 : 0.9, D0, lod ? 3.2 : 1.6, CONC, 0, 15); if (lod) return
    cube(t, 0, 0, D0 - 0.9, 1.1, 0.9, 2 * W, CONC, 0, 63); cube(t, 0, 0, 0, 1.5, 0.9, 4.2, CONC2, 0, 31)
    // truss behind the opening and lights
    const l = b('kfr_footbridge_glow'), n = 16; for (const e of [1, -1]) for (let i = 0; i <= n; i++) { const x = lerp(-27, 27, i / n), z = e * (W - 0.2), [lo, hi] = eye(x); M.bar(t, [x, lo, z], [x, hi, z], 0.14, 0.14, STEEL); if (i < n) { const c = lerp(-27, 27, (i + 1) / n), [l2, h2] = eye(c); i % 2 ? M.bar(t, [x, hi, z], [c, l2, z], 0.12, 0.12, STEEL) : M.bar(t, [x, lo, z], [c, h2, z], 0.12, 0.12, STEEL) } }
    for (let i = 0; i < 22; i++) { const x = lerp(-32, 32, i / 21); cube(l, x, 0, roof(x) - 0.5, 2.5, 0.12, 1.5) } for (const e of [1, -1]) cube(l, 0, e * (W + 0.17), D0 - 0.18, 2 * L - 2, 0.12, 0.1)
  },
}
