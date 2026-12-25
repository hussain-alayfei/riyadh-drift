// KAFD parcel 4.08, 126 m: a tapering glass tower whose north side is cut by one long slanted fold, dark rough glass under it and smooth glass above;
// the narrow east side is pale metal. From photos/03_kafd/02. The south side is a guess.
// Checked Dec 2026 with kafd/01 (April 2025) and 04 (April 2023): the slanted fold, rough lower glass and metal side fit. Published: 126 m.
import * as K from './_kafd.js'
const kit = typeof document === 'undefined' ? null : await import('./kit.js')
const B0 = [[-19.8, -16.1], [25.8, -13], [25.8, 13.7], [-29.8, 13.7]], T0 = [[-18.5, -10], [16.5, -8.5], [15, 9.5], [-21.5, 10.5]], HT = [121, 123.5, 126, 124]
export default {
  id: 'kafd_parcel_408', name_ar: 'كافد 4.08', name_en: 'KAFD Parcel 4.08', lat: 24.76809, lon: 46.64075, height: 126, rot: 0, replaces: [1355137741],
  sources: ['https://www.openstreetmap.org/way/1355137741', 'https://commons.wikimedia.org/wiki/File:KAFD_12.jpg'], footprint: B0,
  materials: () => ({
    kafd_parcel_408_glass: kit.curtain({ bay: 1.5, floor: 3.9, glass: '#7b8894', frame: '#929da6', vary: 0.2, lean: 22, spandrel: 0.8, lit: 0.28, glow: 0.85, seed: 81 }),
    kafd_parcel_408_metal: kit.solid({ color: '#b3b9bd', rough: 0.45, metal: 0.4 }), kafd_parcel_408_dark: kit.solid({ color: '#2a333b', rough: 0.3, metal: 0.5 }), kafd_parcel_408_glow: kit.solid({ color: '#d8d8d2', glow: 1.6, glowColor: '#ffe6c2' }),
  }),
  build(b, lod) {
    const far = lod === 1, plain = { out: true, uv: () => [0.75, 0.4] }, g = b('kafd_parcel_408_glass'), m = far ? g : b('kafd_parcel_408_metal'), d = far ? g : b('kafd_parcel_408_dark'), h0 = far ? 0 : 9, P = (i, h) => K.at(K.mix(B0[i % 4], T0[i % 4], h / HT[i % 4]), h), F1 = P(2, 74), F2 = P(3, 113), out = { out: true, tile: [31.2, 1.5] }
    K.face(g, [P(0, h0), P(1, h0), P(1, HT[1])], 0.95, out); K.face(g, [P(0, h0), P(1, HT[1]), P(0, HT[0])], 0.9, out)
    K.face(m, [P(1, h0), P(2, h0), P(2, HT[2])], far ? [2.5, 2.3, 2.1] : 1, far ? plain : out); K.face(m, [P(1, h0), P(2, HT[2]), P(1, HT[1])], far ? [2.45, 2.25, 2.05] : 0.96, far ? plain : out)
    K.face(g, [F1, P(2, HT[2]), P(3, HT[3]), F2], 1.12, out); const push = [0, 0, -1.6], a = K.add(P(2, h0), push), c = K.add(P(3, h0), push); K.face(g, [a, c, F2], 0.6, out); K.face(g, [a, F2, F1], 0.56, out) // the fold: dark, a little proud of the smooth part
    K.face(g, [P(3, h0), P(0, h0), P(0, HT[0])], 0.85, out); K.face(g, [P(3, h0), P(0, HT[0]), P(3, HT[3])], 0.82, out); K.cap(d, T0, HT.map(v => v - 1), far ? 0.45 : 1); if (far) return
    const n1 = K.normal([a, c, F2]), nn = n1[2] < 0 ? n1 : n1.map(v => -v); K.bar(m, F1, F2, 0.6, 0.5, nn); for (let y = 13; y < 112; y += 3.9) { const Q = (p, q) => K.mix(p, q, (y - p[1]) / (q[1] - p[1])), A = y < 74 ? Q(a, F1) : K.mix(F1, F2, (y - 74) / 39), C = Q(c, F2); K.bar(d, A, C, 0.35, 0.55, nn, 1.3) } // shingled ribs on the dark part
    const e = K.normal([P(1, h0), P(2, h0), P(2, HT[2])]); for (let k = 0; k < 26; k++) { const y = 16 + ((k * 37) % 100), f = 0.15 + ((k * 0.618) % 1) * 0.7, A = K.mix(P(1, y), P(2, y), f), C = K.mix(P(1, y + 7), P(2, y + 7), f); K.bar(d, A, C, 0.55, 0.08, e) } // slits
    for (let i = 0; i < 4; i++) { K.strut(m, P(i, HT[i] - 0.5), P(i + 1, HT[(i + 1) % 4] - 0.5), 0.9); K.strut(m, P(i, h0), P(i, HT[i]), 0.5) }
    const lob = K.grow(B0, -1.2); K.loft(g, lob, 0, lob, h0, 0.95); K.cap(m, B0, h0, 0.8, true); K.ledge(m, K.lerpRing(B0, T0, 0.06), h0 - 0.8, 1.4, 0.8); K.ledge(b('kafd_parcel_408_glow'), K.grow(B0, -0.6), h0 - 1, 0.4, 0.2); for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) { const q = K.mix(K.grow(B0, -0.6)[i], K.grow(B0, -0.6)[(i + 1) % 4], k / 5); K.strut(m, K.at(q, 0), K.at(q, h0), 0.7) } d.box(-2, 119, 0, 14, 5, 9, 0, 1.6)
  },
}
