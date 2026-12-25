// Riyad Bank Tower, KAFD, 264 m. South and east sides: deep bronze ribs. North side: plain dark glass. A cut slopes up from the ribs (238 m)
// to the back edge and is covered by an open steel grid. From photos/07_highway/03 and 03_kafd/01; the west side is a guess.
// Checked Dec 2026 with kafd/04 (2023), king_fahd_road/06 (April 2025, from the south) and a satellite view: cut, grid and ribs fit; the bronze was too light. Published: 264 m.
import * as K from './_kafd.js'
const kit = typeof document === 'undefined' ? null : await import('./kit.js')
//          0            1           2             3            4            5            6            7            8           9 notch      10
const R0 = [[32, 17.3], [23.5, 21.1], [-17.2, 21.1], [-22.2, 9.8], [-25.1, 4.9], [-21.1, -23.8], [-16, -27.6], [-5.6, -24.6], [10.3, -25.3], [13.5, -21.4], [15.6, -13.2]]
const H = 264, top = p => Math.min(H, 238 + Math.max(0, p[1] + 24) * 1.02), RIB = [3, 4, 5, 6, 7, 8]
export default {
  id: 'riyad_bank_hq', name_ar: 'برج بنك الرياض', name_en: 'Riyad Bank Tower', lat: 24.76251, lon: 46.64132, height: H, rot: 0, replaces: [1355137723],
  sources: ['https://www.openstreetmap.org/way/1355137723', 'https://gensler.com/projects/gulf-cooperation-council-gcc-bank?o=london', 'https://commons.wikimedia.org/wiki/File:KAFD_20230411_114853.jpg'], footprint: R0,
  materials: () => ({
    riyad_bank_hq_ribs: K.skin({ w: 12, h: 33.6, n: 512, glow: 0.9, env: 1.1, seed: 5, base: { c: '#4a4039', r: 0.5, m: 0.35 } }, (p, R) => {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 8; j++) { const x = i * 3, y = j * 4.2, on = R() < 0.2; p.rect(x + 1.7, y + 0.5, 1.15, 3.6, { c: '#20262b', k: 0.8 + R() * 0.4, r: 0.12, m: 0.75, e: on ? '#ffdca8' : '#030303', ek: on ? 0.4 + R() * 0.4 : 1 }) }
      for (let i = 0; i < 4; i++) { const x = i * 3; p.rect(x, 0, 0.85, 33.6, { c: '#51463d', r: 0.45, m: 0.4, n: [-0.45, 0] }); p.rect(x + 0.85, 0, 0.85, 33.6, { c: '#352e29', r: 0.45, m: 0.4, n: [0.45, 0] }) } for (let j = 0; j < 8; j++) p.rect(0, j * 4.2, 12, 0.12, { c: '#2c2622', r: 0.6, m: 0.2, e: null, n: null })
    }),
    riyad_bank_hq_glass: kit.curtain({ bay: 1.5, floor: 4.2, glass: '#485662', frame: '#626d75', mullion: 0.06, transom: 0.12, spandrel: 1.0, vary: 0.1, lit: 0.22, glow: 0.8, seed: 51, metal: 0.8 }),
    riyad_bank_hq_trim: kit.solid({ color: '#574b42', rough: 0.45, metal: 0.4, double: true }), riyad_bank_hq_steel: kit.solid({ color: '#b9bcbb', rough: 0.4, metal: 0.4, glow: 0.25, glowColor: '#ffdfb0' }),
  }),
  build(b, lod) {
    const far = lod === 1, r = b('riyad_bank_hq_ribs'), g = far ? r : b('riyad_bank_hq_glass'), t = far ? r : b('riyad_bank_hq_trim'), n = R0.length, h0 = far ? 0 : 14, HT = R0.map(top), dk = far ? [0.9, 1.25, 1.6] : 1
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, rib = RIB.includes(i), a = K.at(R0[i], h0), c = K.at(R0[j], h0), D = K.at(R0[j], HT[j]), e = K.at(R0[i], HT[i]); K.face(rib ? r : g, [a, c, D, e], rib ? 1 : dk, { tile: [33.6, rib ? 3 : 1.5] })
      if (!far) { const nm = K.normal([a, c, D]), l = Math.hypot(...K.sub(c, a)); if (rib) { const m = Math.max(1, Math.round(l / 3)); for (let k = 0; k < m; k++) { const A = K.mix(a, c, (k + 0.28) / m), E = K.mix(e, D, (k + 0.28) / m); K.bar(t, A, E, 0.75, 0.95, nm, 0.72 + 0.1 * (k % 2)) } } else { for (let y = 18; y < 236; y += 4.2) K.bar(t, K.mix(a, e, (y - h0) / (HT[i] - h0)), K.mix(c, D, (y - h0) / (HT[j] - h0)), 0.18, 0.22, nm, 0.55); K.bar(t, a, e, 0.8, 0.3, nm, 0.6) } } }
    // inside of the cut: roof at 236 m, back wall, and the steel grid over it
    const inn = K.grow(R0, -1.4); K.cap(t, inn, 235, 0.45); for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (HT[i] > 240 || HT[j] > 240) K.face(g, [K.at(inn[j], 235), K.at(inn[i], 235), K.at(inn[i], HT[i]), K.at(inn[j], HT[j])], far ? 0.5 : 0.6) }
    if (far) { K.cap(r, R0, HT.map(v => v - 0.5), [1.5, 1.6, 1.7]); return }
    const s = b('riyad_bank_hq_steel'), xs = [-22, 29], Z = (x, y) => K.at([x, y], top([x, y])), inside = (x, y) => { let q = false; for (let i = 0, j = n - 1; i < n; j = i++) { const [a, c] = R0[i], [d, e] = R0[j]; if ((c > y) !== (e > y) && x < ((d - a) * (y - c)) / (e - c) + a) q = !q } return q }, seg = (x0, y0, x1, y1, w) => { let st = null, pv = null; for (let k = 0; k <= 60; k++) { const x = x0 + ((x1 - x0) * k) / 60, y = y0 + ((y1 - y0) * k) / 60, q = inside(x, y); if (q && !st) st = [x, y]; if ((!q || k === 60) && st) { if (pv && Math.hypot(pv[0] - st[0], pv[1] - st[1]) > 1) K.strut(s, Z(...st), Z(...pv), w, w * 1.6); st = null } pv = [x, y] } }
    for (let x = xs[0]; x <= xs[1]; x += 3.4) seg(x, -28, x, 1.4, 0.3); for (let y = -24; y <= 1.4; y += 3.6) seg(-26, y, 33, y, 0.42); for (let x = -46; x < 30; x += 10.2) seg(x, -28, x + 30, 1.4, 0.24)
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; K.strut(s, K.at(R0[i], HT[i] - 0.45), K.at(R0[j], HT[j] - 0.45), 0.9) }
    const lob = K.grow(R0, -1.4); K.loft(g, lob, 0, lob, h0, 1.15); K.cap(t, R0, h0, 0.8, true); K.ledge(s, R0, h0 - 0.8, 0.5, 0.9, 0.7); for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(R0[j][0] - R0[i][0], R0[j][1] - R0[i][1]), m = Math.max(1, Math.round(l / 6.5)); for (let k = 0; k < m; k++) { const q = K.mix(R0[i], R0[j], k / m); K.strut(t, K.at(K.mix(q, [0, 0], 0.03), 0), K.at(K.mix(q, [0, 0], 0.03), h0), 0.9) } }
  },
}
