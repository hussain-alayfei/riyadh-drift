// Tadawul Tower, KAFD, 200 m: a smooth pale blue glass block whose corners slide from floor to roof, so big flat planes lean against each other.
// Folds read from photos/07_highway/03 (south-east) and 03_kafd/01 (north-east). The west side is not in any photo: a guess.
// Checked Dec 2026 with kafd/01, 03, 04, 15 (2023 to 2025) and a recent satellite view (folded star roof, now built): folds fit, the glass was too beige and is bluer now. Published: 200 m.
import * as K from './_kafd.js'
const kit = typeof document === 'undefined' ? null : await import('./kit.js')
//            0 south     1 fold SE       2 fold E       3 NE corner    4 NE corner b  5 fold N       6 north-west   7 west         8 south-west
const BOT = [[37.5, -6.5], [28.8, 10.6], [2, 25.6], [-22.4, 29.6], [-24.4, 28], [-32.9, -2], [-30.9, -29.9], [-4.2, -28], [35, -13]]
const TOP = [[42.7, -6], [13.9, 28.2], [-19.4, 29.8], [-22.6, 29.9], [-24.6, 28], [-32, -21], [-30.4, -29.4], [-2, -26], [40.4, -12.4]]
const HT = [186, 199.6, 199.2, 199, 198.6, 193, 192, 188, 185.5], FL = 4.4
export default {
  id: 'tadawul', name_ar: 'برج تداول', name_en: 'Tadawul Tower', lat: 24.76345, lon: 46.64256, height: 200, rot: 0, replaces: [21161092],
  sources: ['https://www.openstreetmap.org/relation/21161092', 'https://www.skyscrapercenter.com/building/tadawul-tower/8989', 'https://commons.wikimedia.org/wiki/File:KAFD_18.jpg'],
  footprint: [[42.7, -5.9], [28.8, 10.6], [6.1, 24.9], [-23.7, 30], [-32.9, -3], [-30.9, -29.9], [-4.2, -29.9], [40.8, -12.4]],
  materials: () => ({
    tadawul_glass: kit.curtain({ bay: 1.5, floor: FL, bays: 16, floors: 8, glass: '#86a2c2', vary: 0.05, frame: '#93a9bf', mullion: 0.05, transom: 0.07, spandrel: 1.1, spandrelColor: '#7f99b5', lean: 4, rough: 0.08, metal: 0.9, lit: 0.15, glow: 0.7, seed: 31, env: 1.7 }),
    tadawul_dark: kit.solid({ color: '#41515f', rough: 0.2, metal: 0.7 }), tadawul_trim: kit.solid({ color: '#a9b7c4', rough: 0.35, metal: 0.4 }), tadawul_glow: kit.solid({ color: '#b9c6d2', rough: 0.4, glow: 2.4, glowColor: '#e9f0ff' }),
  }),
  build(b, lod) {
    const far = lod === 1, g = b('tadawul_glass'), d = far ? g : b('tadawul_dark'), t = far ? g : b('tadawul_trim'), n = BOT.length, h0 = far ? 0 : 11, P = (i, h) => { i = (i + n) % n; return K.at(K.mix(BOT[i], TOP[i], h / HT[i]), h) }, tone = [0.95, 1.04, 0.98, 0.35, 1.02, 0.94, 0.96, 0.98, 0.9]
    for (let i = 0; i < n; i++) { const a = P(i, h0), c = P(i + 1, h0), D = P(i + 1, HT[(i + 1) % n]), e = P(i, HT[i]), m = i === 3 ? d : g, o = { out: true, tile: [35.2, 1.5] }; K.face(m, [a, c, D], tone[i], o); K.face(m, [a, D, e], tone[i], o)
      if (!far) { const nm = K.normal([a, c, D]); K.bar(d, K.add(a, nm, 0), e, 1.1, 0.12, nm); K.bar(t, K.add(e, [0, -0.4, 0]), K.add(D, [0, -0.4, 0]), 0.8, 0.2, nm); if (i !== 3) for (const [y, k] of [[66, 2], [128, 4], [134, 2]]) for (let q = 0; q < k; q++) { const Y = y + q * 1.3; K.bar(d, P(i, Y), P(i + 1, Y), 0.55, 0.16, nm) } } } // the louvre floors
    if (far) for (let i = 0; i < n; i++) { if (i === 3) continue; const k = [0.42, 0.5, 0.58], nm = K.normal([P(i, h0), P(i + 1, h0), P(i + 1, 180)]); K.bar(g, P(i, 0), P(i, HT[i]), 1.2, 0.3, nm, k, 'flat'); for (const [y, w] of [[66.6, 1.4], [131, 3]]) K.bar(g, P(i, y), P(i + 1, y), w, 0.3, nm, [0.62, 0.68, 0.74], 'flat') } // seams and louvre floors, flat
    if (far) { K.cap(t, TOP, HT.map(v => v - 1), 0.75); return }
    for (let i = 0; i < n; i++) K.face(t, [K.at(TOP[i], HT[i] - 1.2), K.at(TOP[(i + 1) % n], HT[(i + 1) % n] - 1.2), [2, 200, -1]], 0.72 + 0.14 * (i % 3), { out: [2, 150, -1] }) // folded silver roof, a star from above
    const lob = BOT.map(p => K.mix(p, [2, 2], 0.07)); K.loft(g, lob, 0, lob, h0, 1.1); K.cap(t, BOT, h0, 0.8, true); K.ledge(t, BOT.map((p, i) => K.mix(p, TOP[i], 11 / 195)), 10.3, 0.7, 0.8); for (let i = 0; i < n; i++) { if (i === 3) continue; const l = Math.hypot(BOT[(i + 1) % n][0] - BOT[i][0], BOT[(i + 1) % n][1] - BOT[i][1]), m = Math.max(1, Math.round(l / 8)); for (let k = 0; k < m; k++) { const q = K.mix(BOT[i], BOT[(i + 1) % n], (k + 0.5) / m); K.strut(t, K.at(q, 0), K.at(q, h0), 0.6) } }
    const can = [[8, 22], [22, 14], [27, 23], [13, 31]]; K.loft(t, can, 5.4, can, 5.9); K.cap(t, can, 5.9); K.cap(b('tadawul_glow'), can, 5.35, 1, true); for (const q of [can[2], can[3]]) K.strut(t, K.at(K.mix(q, can[0], 0.08), 0), K.at(K.mix(q, can[0], 0.08), 5.4), 0.4)
    const s = b('tadawul_glow'), W = i => K.mix(P(5, i), P(6, i), 0.25), nm = K.normal([P(5, h0), P(6, h0), P(6, 192)]); for (let y = 118; y < 190; y += 2.2) { const q = K.add(W(y), nm, 0.15); s.box(q[0], y, q[2], 0.6, 1.1, 1.6) } // a dotted light line, seen on the night photo
    t.box(6, 198, -3, 12, 1.2, 1.6, 0.5, 0.9) // window cleaning crane
  },
}
