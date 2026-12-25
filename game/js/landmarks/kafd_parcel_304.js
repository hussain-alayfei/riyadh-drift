// KAFD parcel 3.04, 144.6 m: blue-green glass, folded once on every long side, under a sharply sloping roof. From photos/07_highway/03 (south-east).
// The north side is a guess.
// Checked Dec 2026 with kafd/04 (April 2023) and a recent satellite view: outline, slope and colour fit. Published: 144.6 m.
import * as K from './_kafd.js'
const kit = typeof document === 'undefined' ? null : await import('./kit.js')
const B0 = [[-25, -12.2], [19.6, -12.2], [35.6, 10.7], [-30.9, 10.7]], T0 = [[-25, -12.2], [14, -12.2], [33.5, 10.7], [-28, 10.7]], HT = [134, 138, 144.6, 139]
export default {
  id: 'kafd_parcel_304', name_ar: 'كافد 3.04', name_en: 'KAFD Parcel 3.04', lat: 24.76066, lon: 46.64031, height: 144.6, rot: 0, replaces: [1355137717],
  sources: ['https://www.openstreetmap.org/way/1355137717', 'https://commons.wikimedia.org/wiki/File:KAFD_20230411_114853.jpg'], footprint: B0,
  materials: () => ({
    kafd_parcel_304_skin: K.skin({ w: 24, h: 33.6, n: 512, glow: 0.9, env: 1.5, seed: 29, base: { c: '#3f6d85', r: 0.14, m: 0.75 } }, (p, R) => { // staggered light and dark panes
      for (let j = 0; j < 8; j++) { let on = false; for (let i = 0; i < 16; i++) { if (R() < 0.35) on = R() < 0.26; const y = j * 4.2, light = (i * 3 + j * 5) % 8 < 2, k = 0.85 + R() * 0.3; p.rect(i * 1.5 + 0.05, y + 0.9, 1.4, 3.2, { c: light ? '#a3b0b4' : '#5f7781', k, r: 0.1, m: 0.8, n: [(R() - 0.5) * 0.07, (R() - 0.5) * 0.07], e: on ? '#ffe2b6' : '#030303', ek: on ? 0.35 + R() * 0.5 : 1 }); p.rect(i * 1.5 + 0.05, y + 0.08, 1.4, 0.78, { c: '#4a5f68', k, r: 0.2, m: 0.6 }) } }
    }),
    kafd_parcel_304_trim: kit.solid({ color: '#c7ced1', rough: 0.45, metal: 0.25 }), kafd_parcel_304_glow: kit.solid({ color: '#dcdcd4', glow: 1.6, glowColor: '#ffe8c8' }),
  }),
  build(b, lod) {
    const far = lod === 1, g = b('kafd_parcel_304_skin'), t = far ? g : b('kafd_parcel_304_trim'), h0 = far ? 0 : 10, P = (i, h) => K.at(K.mix(B0[i % 4], T0[i % 4], h / HT[i % 4]), h), o = { out: true, tile: [33.6, 1.5] }
    for (let i = 0; i < 4; i++) { const a = P(i, h0), c = P(i + 1, h0), D = P(i + 1, HT[(i + 1) % 4]), e = P(i, HT[i]); if (i === 0 || i === 2) { K.face(g, [a, c, D], i ? 0.95 : 0.88, o); K.face(g, [a, D, e], i ? 0.9 : 1.02, o) } else { const q = K.mix(a, c, 0.62), r = K.mix(e, D, 0.3); K.face(g, [a, q, r, e], 1.08, o); K.face(g, [q, c, D], 0.8, o); K.face(g, [q, D, r], 0.92, o); } }
    K.cap(t, T0, HT.map(v => v - 0.6), far ? [2.4, 1.9, 1.7] : 1); if (far) return
    for (let i = 0; i < 4; i++) { K.strut(t, P(i, HT[i] - 0.4), P(i + 1, HT[(i + 1) % 4] - 0.4), 0.8); K.strut(t, P(i, h0), P(i, HT[i]), 0.35, 0.35, 0.8) } t.box(4, 138, 2, 10, 5.2, 0.4, 0.3); t.box(8, 140, -3, 16, 0.6, 0.6, 0.6)
    const lob = K.grow(B0, -1.2); K.loft(g, lob, 0, lob, h0, 0.95); K.cap(t, B0, h0, 0.75, true); K.ledge(t, B0, h0 - 0.9, 1.2, 0.9); K.ledge(b('kafd_parcel_304_glow'), K.grow(B0, -0.5), h0 - 1.1, 0.4, 0.2); for (let i = 0; i < 4; i++) { const r = K.grow(B0, -0.6), m = [6, 4, 8, 3][i]; for (let k = 0; k < m; k++) { const q = K.mix(r[i], r[(i + 1) % 4], k / m); K.strut(t, K.at(q, 0), K.at(q, h0), 0.7) } }
  },
}
