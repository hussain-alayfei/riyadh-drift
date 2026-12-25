// KAFD World Trade Center: two slabs, 304 m and 257 m (the lower height measured on photos/03_kafd/07), with a glass cleft between them.
// Their short sides (east and west) carry the white bone-like screen, which runs over the long glass side as a triangle that grows downwards.
// Checked Dec 2026: south side from king_fahd_road/06 (April 2025: a glass triangle that ends in a point at 44 % of the height, all white below), north side from kafd/15,
// east and cleft from kafd/04, 05, 09 (2023 to 2025, night too). Published: 304 m. Measured: 257 m, outline from the map. Guess: west side, lobby.
import * as K from './_kafd.js'
const kit = typeof document === 'undefined' ? null : await import('./kit.js')
const A0 = [[-19.3, -8.5], [19.3, -8.5], [16.6, 9.5], [-17.6, 8.2]], B0 = [[-25, -32.2], [-15.2, -45.1], [18.9, -50.7], [22.3, -39.8], [28.1, -20.9], [2.8, -17.2], [-16.5, -19.4], [-22.3, -20]]
const HA = 257, HB = 304
export default {
  id: 'kafd_wtc', name_ar: 'مركز التجارة العالمي كافد', name_en: 'KAFD World Trade Center', lat: 24.76293, lon: 46.64069, height: HB, rot: 0, replaces: [1355137725, 1355137724],
  sources: ['https://www.openstreetmap.org/way/1355137725', 'https://www.skyscrapercenter.com/building/kafd-world-trade-center/10124', 'https://commons.wikimedia.org/wiki/File:KAFD_12.jpg'],
  footprint: [[-19.3, -8.5], [-15, -13], [-22.3, -20], [-25, -32.2], [-15.2, -45.1], [18.9, -50.7], [22.3, -39.8], [28.1, -20.9], [15, -13], [19.3, -8.5], [16.6, 9.5], [-17.6, 8.2]],
  materials: () => ({
    kafd_wtc_bone: K.skin({ w: 36, h: 50.4, n: 1024, glow: 1, env: 1, seed: 8, base: { c: '#dedad1', r: 0.55, m: 0.05, e: '#fff4e2', ek: 0.4 } }, (p, R) => { // floodlit at night with dark slots (photos_2020s/kafd/09). Long pointed slots between flowing white bands
      const F = 4.2; for (let j = 0; j < 12; j++) { let x = (j * 7.3) % 17, end = x + 36; while (x < end - 3) { const l = Math.min(end - x - 1, 12 + R() * 9), y = j * F + F / 2 + (R() - 0.5) * 0.5, t = 1.25 + R() * 0.45, a = 0.3 + R() * 0.2, lit = R() < 0.1, s = (R() - 0.5) * 1.8
        const q = [[x, y - s], [x + l * a, y + t], [x + l * (1 - a * 0.6), y + t * 0.62 + s * 0.4], [x + l, y + s], [x + l * (1 - a), y - t], [x + l * a * 0.6, y - t * 0.62 - s * 0.4]]
        p.poly(q.map(v => [v[0], v[1] + 0.18]), { c: '#8f8b83', r: 0.7, m: 0, n: [0, -0.6] }); p.poly(q, { c: '#1d262c', r: 0.12, m: 0.7, n: [0, 0], e: lit ? '#fff0d0' : '#050505', ek: lit ? 0.75 : 1 }); for (let v = x + 1.5; v < x + l - 1; v += 1.5) p.rect(v, y - t * 0.55, 0.07, t * 1.1, { c: '#46525a', r: 0.4, m: 0.4, e: null }); x += l + 0.9 + R() * 0.5 } }
      for (let y = 0; y < 50.4; y += 4.2) p.rect(0, y - 0.03, 36, 0.06, { c: '#b9b5ac', r: 0.7, m: 0, e: null, n: null })
    }),
    kafd_wtc_glass: kit.curtain({ bay: 1.5, floor: 4.2, glass: '#5b6e80', frame: '#8a959c', mullion: 0.06, transom: 0.22, spandrel: 1.0, spandrelColor: '#5c6871', lit: 0.26, glow: 0.8, seed: 21, metal: 0.75 }),
    kafd_wtc_trim: kit.solid({ color: '#dcd8cf', rough: 0.5 }),
    kafd_wtc_atrium: kit.solid({ color: '#8fa0a8', rough: 0.15, metal: 0.6, glow: 0.2, glowColor: '#cfe6ea' }),
  }),
  build(b, lod) {
    const far = lod === 1, g = b('kafd_wtc_glass'), w = b('kafd_wtc_bone'), t = far ? w : b('kafd_wtc_trim'), dark = 1, plain = 0.98, h0 = far ? 0 : 13
    // one slab: base ring, top ring, heights at the corners, white sides, and on which long side the white triangle runs
    const wt = { tile: [50.4, 4.5] }, gt = { tile: [33.6, 1.5] }
    const triangle = (a, c, d, e, s, f0, f1) => { const lo = s > 0 ? K.mix(a, c, f0) : K.mix(c, a, f0), hi = s > 0 ? K.mix(e, d, f1) : K.mix(d, e, f1), W = s > 0 ? [a, lo, hi, e] : [lo, c, d, hi], G = s > 0 ? [lo, c, d, hi] : [a, lo, hi, e]; K.face(w, W, plain, wt); K.face(g, G, dark, gt); if (!far) { const nm = K.normal(G); K.bar(t, lo, hi, 1.1, 0.4, nm); K.bar(t, s > 0 ? c : a, s > 0 ? d : e, 0.8, 0.3, nm) }; if (!far) K.bar(t, K.add(e, [0, -0.9, 0]), K.add(d, [0, -0.9, 0]), 1.9, 0.3, K.normal(G)) } // white from one edge, glass from the other, with a slanted border
    const slab = (r0, r1, top, white, tri) => {
      const n = r0.length, P = (i, h) => { i = (i + n) % n; const k = h / top[i]; return K.at(K.mix(r0[i], r1[i], k), h) }
      for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = P(i, h0), c = P(j, h0), d = P(j, top[j]), e = P(i, top[i])
        if (white.includes(i)) { K.face(w, [a, c, d], plain, wt); K.face(w, [a, d, e], plain, wt); if (!far) { const nm = K.normal([a, c, d]); K.bar(t, a, e, 0.9, 0.35, nm); K.bar(t, c, d, 0.9, 0.35, nm); K.bar(t, K.add(e, [0, -0.6, 0]), K.add(d, [0, -0.6, 0]), 1.4, 0.35, nm) } }
        else if (tri[i]) { const [s, f0, f1, fp = 0] = tri[i], full = [a, c]; if (fp) { K.face(w, [a, c, K.mix(c, d, fp), K.mix(a, e, fp)], plain, wt); full[0] = K.mix(a, e, fp); full[1] = K.mix(c, d, fp) } triangle(full[0], full[1], d, e, s, f0, f1) }
        else K.face(g, [a, c, d, e], dark, gt) }
      const q = r1.map((p, i) => [...p]); K.cap(t, q, top.map(v => v - 1.2), far ? 0.6 : 0.5)
      if (!far) { K.ledge(t, r0.map((p, i) => K.mix(p, r1[i], 13 / 260)), 12.2, 0.8, 0.9); const lobby = K.grow(r0, -2.2); K.loft(g, lobby, 0, lobby, 12.4, 1.2); K.cap(t, K.grow(r0, -0.2), 12.4, 0.7, true); for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(r0[j][0] - r0[i][0], r0[j][1] - r0[i][1]), m = Math.max(1, Math.round(l / 7)); for (let k = 0; k < m; k++) { const q0 = K.mix(r0[i], r0[j], k / m); K.strut(t, K.at(K.mix(q0, [0, i < 0 ? 0 : q0[1]], 0.02), 0), K.at(q0, 12.4), 0.9) } } }
    }
    const A1 = [[-17.2, -8.5], [16.6, -8.5], [14.6, 8.2], [-14.8, 7]], B1 = B0.map(([x, y]) => [x * 0.95, -34 + (y + 34) * 0.94])
    slab(A0, A1, [254, 257, 249, 246], [1, 3], { 2: [1, 0.66, 0.09] }); slab(B0, B1, [300, 300, 302, 304, 304, 304, 302, 300], [0, 2, 3, 7], { 4: [1, 0.7, 0.07], 1: [1, 0.94, 0.03, 0.44] })
    // the glass cleft between the slabs, with a tall triangle over each entrance
    const L = b(far ? 'kafd_wtc_glass' : 'kafd_wtc_atrium'), lk = far ? 1 : 0.8; for (const x of [-14.5, 14.5]) { const s = Math.sign(x), a = [x, -8.4], c = [x, -18.6], q = (y0, y1) => (s < 0 ? [K.at(a, y0), K.at(c, y0), K.at(c, y1), K.at(a, y1)].reverse() : [K.at(a, y0), K.at(c, y0), K.at(c, y1), K.at(a, y1)].reverse()); K.face(L, q(0, 238), lk, { out: [0, 119, 13.5], uv: null })
      if (!far) { for (let y = 16; y < 238; y += 8.4) t.box(x + s * 0.2, y, 13.5, 0.5, 0.5, 10.2); for (const z of [10.6, 13.5, 16.4]) t.box(x + s * 0.15, 0, z, 0.2, 238, 0.2, 0, 0.7); const T = [x + s * 1.2, 46, 13.5]; K.strut(t, [x + s * 5, 0, 7.8], T, 1.1); K.strut(t, [x + s * 5, 0, 19.2], T, 1.1); K.face(L, [[x + s * 5, 0, 7.8], [x + s * 5, 0, 19.2], T], 1.2, { out: [0, 20, 13.5] }) } }
    K.cap(t, [[-14.5, -18.6], [14.5, -18.6], [14.5, -8.4], [-14.5, -8.4]], 238, 0.6)
  },
}
