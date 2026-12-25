// KAFD parcel 4.09, 182 m: a slab with a white folded side towards the road (diamond slits), dark green glass on the others and an open slot
// with balconies on the north side. It leans out to the south as it rises; the roof slopes down from the east corner. From photos/03_kafd/02, 07_highway/03.
// Checked Dec 2026 with kafd/15 (north side) and 04 (from the south-east): lean, slit side, dark glass and balcony slot fit. Published: 182 m.
import * as K from './_kafd.js'
const kit = typeof document === 'undefined' ? null : await import('./kit.js')
//            0 south-west  1 south-east  2 east corner 3 slot start  4 slot end    5 north     6 west
const TOP = [[-18, -14.4], [18.4, -14.4], [19.1, 8.9], [10.9, 13.6], [6.9, 16], [3.75, 17.8], [-19.7, 8.9]], BOT = [[-15.6, -10.6], [16.2, -9.6], [18.6, 8.9], [10.8, 13.4], [6.9, 15.7], [3.75, 17.4], [-18.2, 8.6]], HT = [168, 171.5, 182, 180, 177, 176, 170], MID = 62
const at = (i, h) => { const k = h < MID ? 0.12 * (h / MID) : 0.12 + 0.88 * ((h - MID) / (HT[i] - MID)); return K.at(K.mix(BOT[i], TOP[i], k), h) }
export default {
  id: 'kafd_parcel_409', name_ar: 'كافد 4.09', name_en: 'KAFD Parcel 4.09', lat: 24.77021, lon: 46.64091, height: 182, rot: 0, replaces: [1355137752],
  sources: ['https://www.openstreetmap.org/way/1355137752', 'https://commons.wikimedia.org/wiki/File:KAFD_12.jpg'], footprint: [[-18, -14], [17.8, -14], [19.1, 8.9], [3.75, 17.8], [-19.7, 8.9]],
  materials: () => ({
    kafd_parcel_409_white: K.skin({ w: 24, h: 56, n: 1024, glow: 1, env: 1, seed: 23, base: { c: '#d9dbd8', r: 0.5, m: 0.05 } }, (p, R) => { // upright white panels, twisted open here and there
      for (let i = 0; i < 16; i++) p.rect(i * 1.5, 0, 0.07, 56, { c: '#aab0ae', r: 0.7, m: 0 }); for (let j = 0; j < 14; j++) p.rect(0, j * 4, 24, 0.05, { c: '#c3c7c5', r: 0.7, m: 0 })
      const used = []; for (let k = 0, tries = 0; k < 17 && tries < 400; tries++) { const x = Math.floor(R() * 16) * 1.5 + 0.75, y = R() * 56, l = 7 + R() * 7; if (used.some(u => Math.min(Math.abs(u[0] - x), 24 - Math.abs(u[0] - x)) < 2.4 && Math.min(Math.abs(u[1] - y), 56 - Math.abs(u[1] - y)) < 11)) continue; used.push([x, y]); k++; const w = 0.62, lit = R() < 0.35, a = [x, y - l / 2], c = [x, y + l / 2]
        p.poly([a, [x + 2.3, y - 0.6], c, [x + w, y]], { c: '#f1f2ef', r: 0.45, m: 0.05, n: [-0.3, 0.05] }); p.poly([a, [x - w, y], c, [x - 2.2, y + 0.8]], { c: '#b9bdbb', r: 0.5, m: 0.05, n: [0.32, 0] }); p.poly([a, [x + w, y], c, [x - w, y]], { c: '#1a2126', r: 0.15, m: 0.6, e: lit ? '#ffe9c4' : '#030303', ek: lit ? 0.8 : 1 }) }
    }),
    kafd_parcel_409_glass: kit.curtain({ bay: 1.5, floor: 4, glass: '#2c4048', frame: '#46545a', spandrel: 0.9, spandrelColor: '#27343a', vary: 0.18, lit: 0.3, glow: 0.85, seed: 71, metal: 0.75 }),
    kafd_parcel_409_trim: kit.solid({ color: '#dfe0dc', rough: 0.55 }), kafd_parcel_409_glow: kit.solid({ color: '#e6e8e8', rough: 0.4, glow: 2.6, glowColor: '#eef4ff' }),
  }),
  build(b, lod) {
    const far = lod === 1, w = b('kafd_parcel_409_white'), g = far ? w : b('kafd_parcel_409_glass'), t = far ? w : b('kafd_parcel_409_trim'), n = TOP.length, h0 = far ? 0 : 9, dk = far ? [0.24, 0.32, 0.36] : 1, inn = (i, h) => { const p = at(i, h), q = K.unit([TOP[3][0] - TOP[4][0], 0, -(TOP[3][1] - TOP[4][1])]), m = [-q[2], 0, q[0]], s = m[0] * p[0] + m[2] * p[2] > 0 ? -1 : 1; return K.add(p, m, 5 * s) }
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (i === 3) continue; for (const [u, v] of [[h0, MID], [MID, null]]) { const a = at(i, u), c = at(j, u), D = at(j, v ?? HT[j]), e = at(i, v ?? HT[i]), m = i === 1 ? w : g, col = i === 1 ? 1 : dk; const tl = { tile: i === 1 ? [56, 1.5] : [32, 1.5] }; K.face(m, [a, c, D], col, tl); K.face(m, [a, D, e], col, tl)
        if (!far) { const nm = K.normal([a, c, D]); K.bar(t, a, e, 0.45, 0.3, nm, i === 1 ? 1 : 0.8); K.bar(t, c, D, 0.45, 0.3, nm, i === 1 ? 1 : 0.8); if (i === 0) K.bar(t, K.mix(a, c, 0.52), K.mix(e, D, 0.52), 4.2, 0.35, nm, 0.9) } } } // the south side has a white stripe
    { const a = inn(3, h0), c = inn(4, h0), D = inn(4, 178), e = inn(3, 178), k = far ? [0.8, 0.8, 0.78] : 0.92; K.face(t, [a, c, D, e], k, { out: true }); K.face(t, [at(3, h0), a, e, at(3, HT[3])], K.mul(k, 0.8), { out: at(2, 90) }); K.face(t, [at(4, h0), c, D, at(4, HT[4])], K.mul(k, 0.8), { out: at(5, 90) }) // slot
      if (!far) for (let y = 14; y < 176; y += 4) { const deep = (y - 14) % 20 === 0; K.face(t, [at(3, y), at(4, y), inn(4, y), inn(3, y)], 0.95, { out: [at(3, y)[0], y - 9, at(3, y)[2]] }); if (deep) { K.strut(t, at(3, y), at(4, y), 0.5, 1.4); K.face(t, [at(3, y - 0.6), at(4, y - 0.6), inn(4, y - 0.6), inn(3, y - 0.6)], 0.6, { out: [at(3, y)[0], y + 9, at(3, y)[2]] }) } else K.strut(t, inn(3, y), inn(4, y), 0.35, 0.35, 0.6) } }
    K.cap(t, TOP, HT.map(v => v - 1), far ? 0.75 : 0.7); if (far) return
    { const a = at(1, 158), c = at(2, 163), e = at(1, 170.6), d = at(2, 181), nm = K.normal([a, c, d]); for (let k = 0; k < 13; k++) { const f = (k + 0.75) / 13.5, A = K.add(K.mix(a, c, f), nm, 0.12), E = K.add(K.mix(e, d, f), nm, 0.12), s = K.unit(K.sub(c, a)); K.face(g, [K.add(A, [0, -4 - 3 * (k % 2), 0]), K.add(K.mix(A, E, 0.35), s, 0.42), K.add(E, s, 0.42), K.add(E, s, -0.42), K.add(K.mix(A, E, 0.35), s, -0.42)], 0.55, { out: true }) } } // the open slots along the top
    const glow = b('kafd_parcel_409_glow'), nm = K.normal([at(1, 70), at(2, 70), at(2, 120)]); K.bar(glow, at(2, 12), at(2, MID), 0.3, 0.5, nm); K.bar(glow, at(2, MID), at(2, 181), 0.3, 0.5, nm)
    const r0 = BOT, lob = K.grow(BOT, -1.1); K.loft(g, lob, 0, lob, h0, 1.1); K.cap(t, BOT, h0, 0.8, true); K.ledge(t, BOT, h0 - 0.9, 0.9, 0.9); for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(r0[j][0] - r0[i][0], r0[j][1] - r0[i][1]), m = Math.max(1, Math.round(l / 7)); for (let k = 0; k < m; k++) { const q = K.mix(K.grow(r0, -0.5)[i], K.grow(r0, -0.5)[j], k / m); K.strut(t, K.at(q, 0), K.at(q, h0), 0.8) } }
  },
}
