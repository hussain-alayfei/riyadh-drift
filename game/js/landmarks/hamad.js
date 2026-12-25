// Hamad Tower: a sail (one upright edge, one long curve towards the road) and a braced glass box in front of it, joined to its southern side.
// Local x = south, z = west (King Fahd Road). Shape measured on photos/02_faisaliah_tahlia/05 and Commons "Hamad Tower Riyadh, 2023". The low block behind is a guess.
// Checked Dec 2026 with photo king_fahd_road/10.jpg (2023) and the satellite views 2023: outline, braces and white edges fit; added the roof terrace with the pool on the box.
// The strong blue lines of the 2018 photo are off in photo 05.jpg (Sept 2026), so they are only faint now. Height 163 m is published.
import { kit, face, beam, bx, loft, lid, mix, over } from './_south.js'
const id = 'hamad', H = 163, F = 3.9, P = 4 * F, Y0 = 5.4, BOX = Y0 + 6 * P, NAVY = '#2a425c', BAND = '#1f3047'
const ZE = -8, ZB = 17, XN = -24, XM = -0.7, XS = 37.5 // upright east edge, box west side, north end, joint, box south side
const zc = h => ZE + 0.8 + 33.2 * (1 - (Math.min(h, H) / H) ** 2.1) // the curved edge
export default {
  id, name_ar: 'برج حمد', name_en: 'Hamad Tower', lat: 24.69201, lon: 46.68273, height: H, rot: -1.1741, replaces: [1380326966],
  sources: ['https://www.openstreetmap.org/way/1380326966', 'https://en.wikipedia.org/wiki/Hamad_Tower', 'https://commons.wikimedia.org/wiki/File:Hamad_Tower_Riyadh%2C_2023.jpeg', 'https://commons.wikimedia.org/wiki/File:Riyadh_Skyline.jpg'],
  footprint: [[-38, -26.1], [-0.7, -26.1], [-0.7, -17], [37.8, -17], [37.8, 22], [-37.7, 22]],
  materials: () => ({
    [id + '_glass']: kit.curtain({ bay: 1.5, floor: F, glass: NAVY, frame: '#41566c', mullion: 0.05, transom: 0.08, spandrel: 1, spandrelColor: BAND, vary: 0.14, lit: 0.12, glow: 0.8, litColor: '#e8ecff', env: 1.7 }),
    [id + '_metal']: kit.solid({ color: '#d9d8d3', rough: 0.5, metal: 0.2 }),
    [id + '_led']: kit.solid({ color: '#e6e8ea', glow: 0.8, glowColor: '#8fc4ff' }),
    [id + '_soffit']: kit.solid({ color: '#aaa499', rough: 0.7, glow: 1.1, glowColor: '#6f50ff' }),
  }),
  build(b, lod) {
    const g = b(id + '_glass'), L = b(id + '_led'), M = lod ? g : b(id + '_metal'), U = lod ? g : b(id + '_soffit'), k = lod ? [0.75, 0.5] : undefined, C = (hex, v = 1) => (lod ? over(BAND, hex) : v), W = C('#d9d8d3'), D = C('#1b2026', 0.07), SO = C('#77736b', 1)
    const S = [1, 0, 0], N = [-1, 0, 0], E = [0, 0, -1], w8 = [0, 0, 1], n = 40, dh = (H - Y0) / n, wide = lod ? 1.5 : 1
    // curved metal skin and the upright eastern wall, with one long slot on every floor
    for (let i = 0; i < n; i += lod ? 2 : 1) { const y = Y0 + i * dh, y1 = y + dh * (lod ? 2 : 1), ys = y + (y1 - y) * (lod ? 0.75 : 0.62), j = i % 2 ? 1.2 : -1.2, a = XN + 3.5 + j, c = XM - 6 + j, out = [0, 0.3, 1]
      const q = (x0, x1, h0, h1, col) => { face(M, [[x0, h0, zc(h0)], [x1, h0, zc(h0)], [x1, h1, zc(h1)], [x0, h1, zc(h1)]], out, k, col); face(M, [[x0, h0, ZE], [x1, h0, ZE], [x1, h1, ZE], [x0, h1, ZE]], E, k, col) }
      q(XN, XM, y, ys, W); if (lod) q(XN, XM, ys, y1, C('#a3a29d')); else { q(XN, a, ys, y1, W); q(a, c, ys, y1, i > n - 3 ? W : D); q(c, XM, ys, y1, W) } }
    // glass of the sail: north side whole, south side above the box and as a strip beside it
    for (let i = 0; i < n; i += lod ? 2 : 1) { const y = Y0 + i * dh, y1 = y + dh * (lod ? 2 : 1), q = (x, z0, o) => { if (zc(y) > z0 + 0.2) face(g, [[x, y, z0], [x, y, zc(y)], [x, y1, Math.max(z0, zc(y1))], [x, y1, z0]], o) }; q(XN, ZE, N); q(XM, y >= BOX - 2 ? ZE : ZB, S)
      if (!lod && y < BOX - 4 && zc(y1) > ZB + 0.6) bx(M, XM, XM + 1.3, y, y + 0.45, ZB, zc(y1) - 0.2, 0.95, undefined, 'rudf') }
    // braces: crosses in panels four floors high
    const X = (x, o, y, y1) => { const z0 = zc(y) - 0.4, z1 = zc(y1) - 0.4, q = x + o[0] * 0.15; beam(M, [q, y, ZE + 0.4], [q, y1, z1], 0.8 * wide, 0.8, o, W, k); beam(M, [q, y, z0], [q, y1, ZE + 0.4], 0.8 * wide, 0.8, o, W, k); beam(M, [q, y, ZE], [q, y, z0], 0.7 * wide, 0.7, o, W, k) }
    for (let i = 0; i < 4; i++) X(XM, S, BOX + i * 16, Math.min(BOX + (i + 1) * 16, H - 1)); for (let i = 0; i < 10; i++) X(XN, N, Y0 + i * P, Math.min(Y0 + (i + 1) * P, H - 1))
    // white edges of the sail with light lines: both sides of the curve and the upright edge
    const m = lod ? 9 : 26; for (const [x, o] of [[XN, N], [XM, S]]) { for (let i = 0; i < m; i++) { const h0 = mix(0, H, i / m), h1 = mix(0, H, (i + 1) / m), A = [x + o[0] * 0.4, h0, zc(h0) - 0.4], B = [x + o[0] * 0.4, h1, zc(h1) - 0.4]; if (!lod) beam(M, A, B, 1.1, 1.2, o, W); beam(L, lod ? A : [A[0] + o[0] * 0.3, A[1], A[2] + 0.5], lod ? B : [B[0] + o[0] * 0.3, B[1], B[2] + 0.5], lod ? 0.9 : 0.75, lod ? 1.4 : 0.5, o) }
      const y = x === XM ? BOX : 0; if (!lod) beam(M, [x + o[0] * 0.4, y, ZE + 0.5], [x + o[0] * 0.4, H - 1, ZE + 0.5], 1.1, 1.2, o, W); beam(L, [x + o[0] * (lod ? 0.4 : 1.02), y, ZE + 0.3], [x + o[0] * (lod ? 0.4 : 1.02), H - 0.6, ZE + 0.3], lod ? 0.9 : 0.5, lod ? 1.1 : 0.12, o) }
    // the big oval ring near the tip on the upright wall
    { const c = lod ? 10 : 28, R = i => { const a = i / c * Math.PI * 2; return [(XN + XM) / 2 + Math.cos(a) * 6, 147 + Math.sin(a) * 7.5, ZE - 0.3] }; for (let i = 0; i < c; i++) beam(L, R(i), R(i + 1), 0.9, 0.6, E) }
    // the box: plain sides with white bands, braced south side whose lower triangles are deep balconies
    for (const [z, o] of [[ZB, w8], [ZE, E]]) { face(g, [[XM, Y0, z], [XS, Y0, z], [XS, BOX, z], [XM, BOX, z]], o); for (let i = 0; i <= 6; i++) beam(M, [XM, Y0 + i * P, z + o[2] * 0.15], [XS, Y0 + i * P, z + o[2] * 0.15], 0.8 * wide, 0.7, o, W, k); for (const x of [XM + 0.5, XS - 0.2]) beam(M, [x, 0, z], [x, BOX, z], 0.9, 0.9, o, W, k) }
    const zm = (ZE + ZB) / 2, d = 3.4; for (let i = 0; i < 6; i++) { const y = Y0 + i * P, y1 = y + P, c = [XS, (y + y1) / 2, zm], a = [XS, y, ZE], e = [XS, y, ZB], a1 = [XS, y1, ZE], e1 = [XS, y1, ZB], back = p => [p[0] - d, p[1], p[2]]
      face(g, [a, a1, c], S); face(g, [e, e1, c], S); face(g, [a1, e1, c], S)
      if (i === 0) face(g, [a, e, c], S); else if (lod) face(g, [a, e, c], S, k, C('#8a857c')); else { face(g, [a, e, c].map(back), S); face(U, [a, c, back(c), back(a)], [0, -1, 1]); face(U, [e, c, back(c), back(e)], [0, -1, -1]); face(M, [a, e, back(e), back(a)], [0, 1, 0], undefined, 0.8); beam(g, [XS - 0.3, y + 1.1, ZE + 2], [XS - 0.3, y + 1.1, ZB - 2], 0.9, 0.05, S) }
      for (const [p, q] of [[a, e1], [e, a1], [a, e]]) beam(M, [XS + 0.15, p[1], p[2]], [XS + 0.15, q[1], q[2]], 0.85 * wide, 0.8, S, W, k) }
    beam(M, [XS + 0.15, BOX, ZE], [XS + 0.15, BOX, ZB], 0.9, 0.8, S, W, k)
    { const r = [[XM, ZE], [XS, ZE], [XS, ZB], [XM, ZB]]; lid(M, r, BOX, C('#8d7a66', [0.42, 0.33, 0.25]), k); if (!lod) { loft(M, [[BOX, r], [BOX + 1.6, r]]); bx(M, 3, 9.5, BOX, BOX + 3.4, 1, 8, [0.95, 0.82, 0.7]); bx(M, 13, 29.5, BOX, BOX + 0.35, 1.5, 9, 1); lid(M, [[13.6, 2.1], [28.9, 2.1], [28.9, 8.4], [13.6, 8.4]], BOX + 0.4, [0.12, 0.42, 0.62]) } }
    // street level: a tall glass hall, columns, a canopy, and the low block behind the tower
    if (lod) { bx(g, XM, XS, 0, Y0, ZE, ZB, C('#5b6a74'), k, 'rfb'); for (const q of [[-37.7, XN, -21.8, 25.8], [XN, 34, -21.8, ZE]]) bx(g, q[0], q[1], 0, 9, q[2], q[3], C('#a9a79f'), k); return }
    loft(g, [[0, [[XM, ZE + 1.2], [XS - 1.4, ZE + 1.2], [XS - 1.4, ZB - 1.4], [XM, ZB - 1.4]]], [Y0, [[XM, ZE + 1.2], [XS - 1.4, ZE + 1.2], [XS - 1.4, ZB - 1.4], [XM, ZB - 1.4]]]], { v: [1.2, 3.7] })
    bx(M, XM, XS + 0.3, Y0 - 1, Y0, ZE - 0.2, ZB + 0.3, 0.95, undefined, 'lrudbf'); for (let i = 0; i <= 5; i++) bx(M, mix(XM + 1, XS - 0.8, i / 5) - 0.45, mix(XM + 1, XS - 0.8, i / 5) + 0.45, 0, Y0 - 1, ZB - 0.9, ZB, 1); for (let i = 1; i < 4; i++) bx(M, XS - 0.9, XS, 0, Y0 - 1, mix(ZE, ZB, i / 4) - 0.45, mix(ZE, ZB, i / 4) + 0.45, 1)
    bx(M, XM, XM + 8, 4.6, 5.1, ZB, 27, 1, undefined, 'lrudbf'); bx(M, XM + 7, XM + 7.5, 0, 4.6, 26, 26.5, 1)
    // skin of the sail comes down to the street as a white wall with an opening
    bx(M, XN, XM, 0, Y0, ZE, zc(0) - 0.3, 0.98, undefined, 'lrbf')
    for (const [x0, x1, z0, z1] of [[-37.7, XN, -21.8, 25.8], [XN, 34, -21.8, ZE]]) { bx(M, x0, x1, 0, 9, z0, z1, 0.88); bx(M, x0 - 0.15, x1 + 0.15, 8.6, 9.8, z0 - 0.15, z1 + 0.15, 1) }
    for (let i = 0; i < 3; i++) face(g, [[-36 + i * 4, 1, 25.9], [-33 + i * 4, 1, 25.9], [-33 + i * 4, 7.6, 25.9], [-36 + i * 4, 7.6, 25.9]], w8); for (let i = 0; i < 11; i++) face(g, [[-34 + i * 6, 1, -21.95], [-30 + i * 6, 1, -21.95], [-30 + i * 6, 7.6, -21.95], [-34 + i * 6, 7.6, -21.95]], E)
  },
}
