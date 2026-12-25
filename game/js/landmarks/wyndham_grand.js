// Wyndham Grand Riyadh, KAFD, 87 m, along the road. Matched by bearing to the white grid building in photos/07_highway/03: deep white frames round
// every window, a dark joint in the middle. Entrance and roof are guesses.
// Checked Dec 2026 with kafd/04 (April 2023, still unfinished at its south end there): white grid and dark joint fit. Height measured, not published.
import * as K from './_kafd.js'
const kit = typeof document === 'undefined' ? null : await import('./kit.js')
const R0 = [[-36.2, -11.4], [39.4, -11.4], [34.7, 10.9], [-36.3, 12.4]], H = 87, F = 4.05, h0 = 10.6
export default {
  id: 'wyndham_grand', name_ar: 'فندق ويندهام جراند', name_en: 'Wyndham Grand Riyadh', lat: 24.76469, lon: 46.64334, height: H, rot: 0, replaces: [1355145509],
  sources: ['https://www.openstreetmap.org/way/1355145509', 'https://commons.wikimedia.org/wiki/File:KAFD_20230411_114853.jpg'], footprint: R0,
  materials: () => ({
    wyndham_grand_wall: K.skin({ w: 30.4, h: 32.4, n: 512, glow: 0.95, env: 1, seed: 43, base: { c: '#dedcd6', r: 0.6, m: 0 } }, (p, R) => { for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x = i * 3.8, y = j * F, on = R() < 0.36, cur = R() < 0.4; p.rect(x + 0.5, y + 0.45, 2.8, 3.15, { c: '#a19f99', r: 0.7, m: 0, n: [0.2, -0.3] }); p.rect(x + 0.85, y + 0.5, 2.4, 2.75, { c: '#2b363e', k: 0.8 + R() * 0.4, r: 0.12, m: 0.7, e: on ? '#ffdca6' : '#030303', ek: on ? 0.5 + R() * 0.4 : 1 }); if (cur) p.rect(x + 0.9, y + 0.55, 0.9, 2.65, { c: '#8f8a7e', r: 0.8, m: 0, e: on ? '#c99a5e' : null }); p.rect(x + 2.0, y + 0.5, 0.07, 2.75, { c: '#5a646a', r: 0.4, m: 0.4, e: null }) } }),
    wyndham_grand_glass: kit.curtain({ bay: 1.9, floor: 4.05, glass: '#33434f', frame: '#6d7981', lit: 0.5, glow: 0.9, seed: 101 }), wyndham_grand_trim: kit.solid({ color: '#e2e0da', rough: 0.6 }), wyndham_grand_glow: kit.solid({ color: '#eae3d2', glow: 1.9, glowColor: '#ffd79c' }),
  }),
  build(b, lod) {
    const far = lod === 1, w = b('wyndham_grand_wall'), g = far ? w : b('wyndham_grand_glass'), t = far ? w : b('wyndham_grand_trim'), y0 = far ? 0 : h0, HR = H - 4.6
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, a = K.at(R0[i], y0), c = K.at(R0[j], y0), l = Math.hypot(...K.sub(c, a)), n = Math.max(1, Math.round(l / 3.8)), nm = K.normal([a, c, K.at(R0[j], 50)]), o = R0[i], jn = i % 2 ? -1 : Math.floor(n * 0.58), S = (k, y) => K.at(K.mix(R0[i], R0[j], k / n), y)
      const uv = q => [Math.hypot(q[0] - o[0], -q[2] - o[1]) / l * n * 3.8, q[1] - h0]; for (const [p, q, d] of jn < 0 ? [[0, n, 0]] : [[0, jn, 0], [jn, jn + 1, 1], [jn + 1, n, 0]]) K.face(d ? g : w, [S(p, y0), S(q, y0), S(q, HR), S(p, HR)], d ? (far ? 0.4 : 0.8) : 1, { uv, tile: [32.4, 3.8] })
      if (!far) { for (let k = 0; k <= n; k++) K.bar(t, S(k, y0), S(k, HR), 0.42, 0.75, nm); for (let y = h0; y <= HR; y += F) for (const [p, q] of jn < 0 ? [[0, n]] : [[0, jn], [jn + 1, n]]) K.bar(t, S(p, y), S(q, y), 0.42, 0.75, nm) } }
    K.cap(t, R0, HR, 0.8); const pent = K.grow(R0, -3.4); K.loft(g, pent, HR, pent, H, far ? 0.5 : 0.9); K.cap(t, K.grow(R0, far ? -3.4 : -2.2), H, 0.85); if (far) return
    K.ledge(t, R0, HR, 0.6, 1.1); K.ledge(t, pent, H - 0.5, 1.2, 0.5); K.cap(t, K.grow(R0, -2.2), H - 0.5, 0.7, true); const lob = K.grow(R0, -1.2); K.loft(g, lob, 0, lob, h0, 1); K.cap(t, R0, h0, 0.85, true); K.ledge(t, R0, h0 - 0.9, 0.7, 0.9); K.ledge(b('wyndham_grand_glow'), K.grow(R0, -0.6), h0 - 1.05, 0.35, 0.2)
    for (let i = 0; i < 4; i++) { const r = K.grow(R0, -0.5), l = Math.hypot(R0[(i + 1) % 4][0] - R0[i][0], R0[(i + 1) % 4][1] - R0[i][1]), m = Math.round(l / 7.6); for (let k = 0; k < m; k++) { const q = K.mix(r[i], r[(i + 1) % 4], k / m); K.strut(t, K.at(q, 0), K.at(q, h0), 0.9) } }
    for (const s of [1, -1]) { t.box(-4, 5, s * 16.4, 18, 0.7, 9.6); b('wyndham_grand_glow').box(-4, 4.9, s * 16.4, 17, 0.1, 8.8); for (const x of [-12, 4]) t.box(x, 0, s * 20.2, 0.7, 5, 0.7) } // drop-off roofs
  },
}
