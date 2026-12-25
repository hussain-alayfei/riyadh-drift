// Aramco Tower, KAFD, 160 m: a square shaft whose sides swell and pinch every few floors, wrapped in louvres. From photos/03_kafd/02 and 07_highway/03.
// Checked Dec 2026 with kafd/01, 15 (April 2025 and later, from the north-east) and 04 (2023, from the south-east): pinches fit; the north side is green glass with thin floor lines up to about
// 76 m, louvres only above it. Published: 160 m. Guess: west side, entrance.
import * as K from './_kafd.js'
const kit = typeof document === 'undefined' ? null : await import('./kit.js')
const SQ = [[-14.4, -13.9], [14.4, -13.9], [14.4, 13.9], [-14.4, 13.9]], P = [[0, 0], [44, -0.5], [66, 0.1], [76, -0.4], [89, 1.5], [107, -1.4], [121, 1.5], [136, -1.1], [160, 0.3]] // height, swell in metres
const swell = y => { let k = 0; while (k < P.length - 2 && y > P[k + 1][0]) k++; const [a, u] = P[k], [c, v] = P[k + 1]; return u + ((v - u) * (y - a)) / (c - a) }, ring = (y, d = 0) => { const s = swell(y); return SQ.map(([x, z], i) => [x + Math.sign(x) * (s * (i % 2 ? 1 : 0.7) + d), z + Math.sign(z) * (s * (i % 2 ? 0.7 : 1) + d)]) }
export default {
  id: 'aramco_tower', name_ar: 'برج أرامكو', name_en: 'Aramco Tower', lat: 24.76812, lon: 46.64155, height: 160, rot: 0, replaces: [1355137738],
  sources: ['https://www.openstreetmap.org/way/1355137738', 'https://en.wikipedia.org/wiki/Aramco_Tower', 'https://commons.wikimedia.org/wiki/File:KAFD_12.jpg'], footprint: SQ,
  materials: () => ({
    aramco_tower_skin: K.skin({ w: 24, h: 32, n: 512, glow: 0.9, env: 1.3, seed: 17, base: { c: '#2c3135', r: 0.25, m: 0.5 } }, (p, R) => { // glass behind grey-brown louvres, two per floor
      for (let j = 0; j < 8; j++) { let on = R() < 0.4; for (let i = 0; i < 16; i++) { if (R() < 0.3) on = R() < 0.24; p.rect(i * 1.5 + 0.04, j * 4 + 0.7, 1.42, 3.2, { c: '#343f47', k: 0.8 + R() * 0.4, r: 0.12, m: 0.7, n: [(R() - 0.5) * 0.05, (R() - 0.5) * 0.05], e: on ? '#fff0d8' : '#030303', ek: on ? 0.4 + R() * 0.5 : 1 }) } p.rect(0, j * 4, 24, 0.62, { c: '#b4b2ac', r: 0.45, m: 0.4, n: [0, 0.35] }); p.rect(0, j * 4 + 2, 24, 0.5, { c: '#a4a29c', r: 0.45, m: 0.4, n: [0, 0.35] }); p.rect(0, j * 4 - 0.25, 24, 0.25, { c: '#15171a', r: 0.8, m: 0, n: [0, -0.4] }); p.rect(0, j * 4 + 1.78, 24, 0.22, { c: '#15171a', r: 0.8, m: 0, n: [0, -0.4] }) }
    }),
    aramco_tower_glass: kit.curtain({ bay: 1.5, floor: 4, glass: '#3a5550', frame: '#4d5a58', spandrel: 0.5, lit: 0.3, glow: 0.85, seed: 61 }), aramco_tower_trim: kit.solid({ color: '#b4b1aa', rough: 0.4, metal: 0.45 }), aramco_tower_edge: kit.solid({ color: '#1e2022', rough: 0.5, metal: 0.3 }),
  }),
  build(b, lod) {
    const far = lod === 1, g = b('aramco_tower_skin'), h0 = far ? 0 : 10
    for (let k = 0; k < P.length - 1; k++) { const a = Math.max(h0, P[k][0]), c = P[k + 1][0]; const low = !far && c <= 76; K.loft(g, ring(a), a, ring(c), c, 0.95 + 0.08 * (k % 2), { tile: [32, 1.5], skip: low ? [2] : null }); if (low) K.loft(b('aramco_tower_glass'), ring(a), a, ring(c), c, 1, { skip: [0, 1, 3] }) } // north side: green glass up to 76 m, louvres above
    K.cap(far ? g : b('aramco_tower_edge'), ring(159, -0.6), 157.5, far ? 0.6 : 2); if (far) return
    const t = b('aramco_tower_trim'), e = b('aramco_tower_edge'), gl = b('aramco_tower_glass')
    for (let y = 10; y < 160; y += y < 72 ? 4 : 2) { const r = ring(y); K.ledge(t, r, y, y < 72 ? 0.45 : 0.7, y < 72 ? 0.35 : 0.42, 0.85 + 0.2 * ((y / 2) % 3 === 0)) } // louvres
    for (let k = 0; k < P.length - 1; k++) { const a = Math.max(h0, P[k][0]), c = P[k + 1][0], A = ring(a, 0.45), C = ring(c, 0.45); for (let i = 0; i < 4; i++) K.strut(e, K.at(A[i], a), K.at(C[i], c), 0.9) } K.ledge(e, ring(160), 159, 0.5, 1); K.loft(e, K.grow(ring(160), -0.6).reverse(), 157.5, K.grow(ring(160), -0.6).reverse(), 160)
    e.box(2, 157.5, 1, 9, 2.4, 7, 0, 2.5); t.cyl(0, 157.5, -4, 1.2, 0.9, 1.4, 10)
    const lob = K.scale(SQ, 0.86); K.loft(gl, lob, 0, lob, h0, 1.1); K.cap(t, SQ, h0, 0.7, true); K.ledge(t, SQ, 9.2, 1.4, 0.7); for (let i = 0; i < 4; i++) for (const f of [0, 0.33, 0.67]) { const q = K.mix(SQ[i], SQ[(i + 1) % 4], f); K.strut(e, K.at(K.scale([q], 0.97)[0], 0), K.at(K.scale([q], 0.97)[0], h0), 0.9) } for (const s of [-1, 1]) { t.box(0, 4.6, s * 16.6, 11, 0.4, 6.4); for (const x of [-4.8, 4.8]) t.box(x, 0, s * 19, 0.35, 4.6, 0.35) }
  },
}
