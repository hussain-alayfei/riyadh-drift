// Crystal Tower 1, KAFD, 135 m. The photos (03_kafd/04 to 07) show the pair of Crystal Towers as pale stone wedges covered with diamond windows, not as blue
// glass: this follows the photos. Folds on the west side: photo 06. The map gives the ground outline.
// Checked Dec 2026 with kafd/05, 06, 08 (April 2025) and 09 (Feb 2025, night): wedge and diamonds fit; the lit stone was too dark at night. Published: 135 m.
import * as K from './_kafd.js'
const kit = typeof document === 'undefined' ? null : await import('./kit.js')
//            0 south-west     1             2             3 south-east     4               5
const B0 = [[-23.6, 0.5], [-19.8, -5.4], [16.3, -17.7], [31.1, 9.6], [-8, 9.9], [-46.7, 9.6]], M0 = [[-23, -3], [-17, -7.2], [14.4, -15.2], [27.4, 7.6], [-6, 9.4], [-36, 7.8]], T0 = [[-20, -4.4], [-15.5, -6.2], [12.6, -11.6], [23.4, 7], [-4, 8.2], [-25.5, 8.6]], HM = 40, HT = [127, 127.5, 132, 135, 131, 126.5]
export default {
  id: 'crystal_tower_1', name_ar: 'برج الكريستال 1', name_en: 'Crystal Tower 1', lat: 24.76337, lon: 46.64004, height: 135, rot: 0, replaces: [21156111],
  sources: ['https://www.openstreetmap.org/relation/21156111', 'https://www.thorntontomasetti.com/projects/kafd_crystal_towers', 'https://commons.wikimedia.org/wiki/File:KAFD_67_large.jpg'], footprint: B0,
  materials: () => ({
    crystal_tower_1_stone: K.skin({ key: 'kafd_diamonds', w: 24, h: 33.6, n: 1024, glow: 1, env: 0.9, seed: 37, base: { c: '#dcd4c4', r: 0.65, m: 0, e: '#ffe9c8', ek: 0.3 } }, (p, R) => { // triangular stone joints, diamond windows of three sizes
      const ux = 1.5, uy = 1.05, J = { c: '#bdb4a3', r: 0.8, m: 0, e: null, n: null }; for (let k = -40; k < 40; k++) { p.line(k * 3, 0, k * 3 + 48, 33.6, 0.05, J); p.line(k * 3, 0, k * 3 - 48, 33.6, 0.05, J) } for (let j = 0; j < 16; j++) p.rect(0, j * 2.1, 24, 0.04, J)
      const D = (x, y, s, lit) => { const q = [[x - ux * s, y], [x, y - uy * s], [x + ux * s, y], [x, y + uy * s]]; p.poly(q.map(v => [v[0] + 0.1, v[1] + 0.16]), { c: '#9b9384', r: 0.8, m: 0, n: [0, -0.5] }); p.poly(q, { c: '#34434f', k: 0.8 + R() * 0.45, r: 0.12, m: 0.7, e: lit ? '#ffe7bb' : '#040404', ek: lit ? 0.75 : 1 }); if (s > 1) for (const f of [-0.5, 0, 0.5]) p.line(x - ux * s * (1 - Math.abs(f)) * 0.98, y + uy * s * f, x + ux * s * (1 - Math.abs(f)) * 0.98, y + uy * s * f, 0.08, { c: '#8f9aa0', r: 0.4, m: 0.4, e: null }) }
      const set = [], free = (x, y, s) => set.every(([a, c, t]) => { const dx = Math.min(Math.abs(a - x), 24 - Math.abs(a - x)), dy = Math.min(Math.abs(c - y), 33.6 - Math.abs(c - y)); return dx / ux + dy / uy > (s + t) * 1.12 }); for (const [size, count] of [[2, 9], [1.4, 26], [0.85, 90], [0.42, 200]]) for (let k = 0, m = 0; k < 900 && m < count; k++) { const j = Math.floor(R() * 16), x = Math.floor(R() * 8) * 3 + (j % 2) * 1.5, y = j * 2.1; if (!free(x, y, size)) continue; set.push([x, y, size]); m++; D(x, y, size, size > 0.5 && R() < 0.1) } // big windows first, small ones fill the gaps
    }),
    crystal_tower_1_glass: kit.curtain({ bay: 1.5, floor: 4, glass: '#3a4b57', frame: '#7f8a90', spandrel: 0.4, lit: 0.6, glow: 0.9, seed: 91 }), crystal_tower_1_glow: kit.solid({ color: '#e2dac8', rough: 0.6, glow: 0.8, glowColor: '#ffdfae' }),
  }),
  build(b, lod) {
    const far = lod === 1, s = b('crystal_tower_1_stone'), h0 = far ? 0 : 7.5, R = K.lerpRing(B0, M0, h0 / HM), tone = i => [0.98, 1, 0.95, 1.02, 1, 0.97][i]; K.loft(s, R, h0, M0, HM, tone, { tile: [33.6, 3] }); K.loft(s, M0, HM, T0, HT, tone, { flip: 1, tile: [33.6, 3] }); K.cap(s, T0, HT.map(v => v - 1.1), 0.72); if (far) return
    const g = b('crystal_tower_1_glass'), w = b('crystal_tower_1_glow'), lob = K.grow(B0, -1.2); K.loft(g, lob, 0, lob, h0); K.cap(s, B0, h0, 0.7, true); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, l = Math.hypot(B0[j][0] - B0[i][0], B0[j][1] - B0[i][1]), m = Math.max(1, Math.round(l / 9)); for (let k = 0; k < m; k++) { const q = K.mix(K.grow(B0, -0.6)[i], K.grow(B0, -0.6)[j], (k + 0.5) / m); K.strut(s, K.at(K.mix(q, B0[i], 0.06), 0), K.at(q, h0), 0.9) } } K.ledge(w, K.grow(B0, -0.8), h0 - 0.35, 0.35, 0.25)
    const inn = K.grow(T0, -0.8); K.loft(s, [...inn].reverse(), [...HT].reverse().map(v => v - 1.2), [...inn].reverse(), [...HT].reverse(), 0.8); for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; K.face(s, [K.at(T0[i], HT[i]), K.at(T0[j], HT[j]), K.at(inn[j], HT[j]), K.at(inn[i], HT[i])], 1) } s.box(2, 127, 0, 12, 4, 6, 0.1, 0.7)
  },
}
