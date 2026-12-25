// Al Swailem Tower (Hyatt Regency Olaya): a white portal frame around pale glass on the south side, curved white lattice fins on the east side.
// Read from photos/01_olaya_kingdom/03 (seen up Olaya Street) and Commons "Olaya Towers" (behind the twins). West and north sides are guesses.
// Corrected Dec 2026: height. Lists say 151 m, but photo king_fahd_road/10.jpg (Jan 2023) gives 131 m against the ground and the towers around it, and photo 05.jpg (Sept 2026)
// about 125 m next to the Olaya twins: 131 m is used (error about 6 m). Frame, pale mirror glass and the turn of the plan fit the photo and the satellite view of 2023.
import { kit, face, beam, bx, loft, lid, over } from './_south.js'
const id = 'al_swailem_hyatt', H = 131, F = 3.6, XA = -18.3, XB = 18.1, ZA = -11, ZB = 12.9, R = 126, BAND = '#7f97a3' // local x = south, z = west
const dep = h => 1.4 + 3.6 * (2 * h / H - 0.92) ** 2 // how far the fins stand out: wide at the foot and the top, slim in the middle
export default {
  id, name_ar: 'برج السويلم (حياة ريجنسي العليا)', name_en: 'Al Swailem Tower', lat: 24.6983, lon: 46.68239, height: H, rot: -1.1465, replaces: [1470059608],
  sources: ['https://www.openstreetmap.org/way/1470059608', 'https://en.wikipedia.org/wiki/List_of_tallest_buildings_in_Saudi_Arabia', 'https://commons.wikimedia.org/wiki/File:Olaya_Street_in_Riyadh.jpg', 'https://commons.wikimedia.org/wiki/File:Olaya_Towers_2024.jpeg'],
  footprint: [[-18.37, -12.88], [18.03, -12.88], [18.1, 11.07], [8.92, 14.94], [-8.32, 14.93], [-18.29, 10.36]],
  materials: () => ({
    [id + '_glass']: kit.curtain({ bay: 1.5, floor: F, glass: '#8ba3ae', frame: '#a9b8c0', mullion: 0.05, transom: 0.08, spandrel: 0.9, spandrelColor: BAND, vary: 0.1, lit: 0.22, glow: 0.9, env: 1.7, seed: 3 }),
    [id + '_white']: kit.solid({ color: '#dfe2e3', rough: 0.45, metal: 0.1 }),
    [id + '_led']: kit.solid({ color: '#dfe2e3', glow: 2, glowColor: '#ff4fb4' }),
  }),
  build(b, lod) {
    const g = b(id + '_glass'), W = lod ? g : b(id + '_white'), L = b(id + '_led'), k = lod ? [0.75, 0.5] : undefined, w = lod ? over(BAND, '#dfe2e3') : 1, ring = [[XA, ZA], [XB, ZA], [XB, ZB], [XA, ZB]], y0 = lod ? 0 : 7.2
    loft(g, [[y0, ring], [R, ring]]); lid(W, ring, R, lod ? over(BAND, '#aab0b2') : 0.7, k)
    // white portal frames on the two narrow sides and the west side, with the cross bar two thirds down
    for (const [x, o] of [[XB, 1], [XA, -1]]) { const p = (z0, z1, h0, h1, d = 0.9) => bx(W, Math.min(x, x + o * d), Math.max(x, x + o * d), h0, h1, z0, z1, w, k, 'lrudbf'); p(ZB - 2.2, ZB, 0, H - 1); p(ZA, ZA + 1.8, 0, H - 1); p(ZA + 1.8, ZB - 2.2, R - 7, H - 1); p(ZB - 6.4, ZB - 5.7, 7.2, R - 7, 0.5); p(ZA + 1.8, ZB - 2.2, 45, 46.6, 0.6); if (!lod) p(ZA + 1.8, ZB - 2.2, 7.2, 8.4) }
    { const p = (x0, x1, h0, h1, d = 0.9) => bx(W, x0, x1, h0, h1, ZB, ZB + d, w, k, 'lrudf'); p(XA, XA + 2, 0, H - 1); p(XB - 2, XB, 0, H - 1); p(XA + 2, XB - 2, R - 4, H - 1); if (!lod) { p(-0.5, 0.5, 7.2, R - 4, 0.6); for (let h = 26; h < R - 8; h += 18) p(XA + 2, XB - 2, h, h + 0.6, 0.4) } }
    bx(W, XA, XB, R, H - 1, ZA, ZA + 0.8, w, k)
    // four curved fins on the east side with a lattice between them
    const n = lod ? 6 : 22, X = [-13, -4.5, 4, 12.5], hs = Array.from({ length: n + 1 }, (_, i) => 3 + (H - 3) * i / n), z = h => ZA - dep(h)
    for (const [q, x] of X.entries()) for (let i = 0; i < n; i++) { const y = hs[i], y1 = hs[i + 1], hot = y > 102; for (const s of [-0.35, 0.35]) face(W, [[x + s, y, ZA], [x + s, y, z(y)], [x + s, y1, z(y1)], [x + s, y1, ZA]], [s, 0, 0], k, w); face(hot ? L : W, [[x - 0.35, y, z(y)], [x + 0.35, y, z(y)], [x + 0.35, y1, z(y1)], [x - 0.35, y1, z(y1)]], [0, 0, -1], k && !hot ? k : undefined, hot ? 1 : w) }
    const m = lod ? 6 : 14; for (let q = 0; q < 3; q++) for (let i = 0; i < m; i++) { const y = 8 + (R - 8) * i / m, y1 = 8 + (R - 8) * (i + 1) / m, d = h => z(h) * 0.98 + 0.02 * ZA; for (const [a, c] of [[X[q], X[q + 1]], [X[q + 1], X[q]]]) beam(W, [a, y, d(y)], [c, y1, d(y1)], lod ? 0.8 : 0.5, 0.5, [0, 0, -1], w, k) }
    if (lod) return
    // street level: hall behind columns, canopy on the south side and one along the street
    const r = [[XA + 1, ZA + 1.4], [XB - 1.6, ZA + 1.4], [XB - 1.6, ZB - 1.6], [XA + 1, ZB - 1.6]]; loft(g, [[0, r], [7.2, r]], { v: [1.1, 3.5] }); lid(W, ring, 7.2, 0.8, undefined, -1); loft(W, [[6.4, ring], [7.2, ring]])
    for (let i = 1; i < 5; i++) { const x = XA + (XB - XA) * i / 5; for (const q of [ZA + 0.5, ZB - 0.5]) bx(W, x - 0.45, x + 0.45, 0, 6.4, q - 0.45, q + 0.45) } bx(W, XB, XB + 6, 4.8, 5.4, -7, 8, 1, undefined, 'lrudbf'); for (const q of [-6.4, 7.4]) bx(W, XB + 5, XB + 5.5, 0, 4.8, q - 0.25, q + 0.25)
  },
}
