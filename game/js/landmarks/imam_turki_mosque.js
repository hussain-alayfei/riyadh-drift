// جامع الإمام تركي بن عبد الله: the Friday mosque of Dirah, rebuilt in 1992 by Rasem Badran. Outlines: OpenStreetMap ways 40589083 (mosque) and 1385940112 (gallery towards the palace).
// Source for the building: en.wikipedia.org/wiki/Imam_Turki_bin_Abdullah_Grand_Mosque, saudipedia.com/en/imam-turki-bin-abdullah-grand-mosque.
// Measured: photos 04 and 05 were set on the map with the corners of the outline (both cameras fit within 2 pixels), then every opening was turned into metres; the two photos agree within 0.3 m.
// So these are measured: the east wall of 51.6 m with its bays, the portal, wall 14 m with a parapet at 14.8, minarets 4.9 m wide and 45.5 m high at the corners of the court, the north wing, the gallery.
// Guesses: the north side on the main road, the west and south sides, the court behind the portal, the second half of the north wing. The office sign on the north wing is left out on purpose.
import { as, Path, ccw, inset, floor, bar, R } from '../kits/najdi.js'
import { G, place, local, mats, ashlar, plinth, lattice, eye, block, teeth, gallery, plain, plate, PALE } from './_masmak.js'

const id = 'imam_turki_mosque', C = [-255, -40], loc = local(...C), T = L => L.map(p => loc(...p)), Y = G
const A = [-182.7, -68.5], N = [-226.8, 13.2], L0 = Math.hypot(N[0] - A[0], N[1] - A[1]), D = [(N[0] - A[0]) / L0, (N[1] - A[1]) / L0], O = [D[1], -D[0]], on = (s, o = 0) => [A[0] + D[0] * s + O[0] * o, A[1] + D[1] * s + O[1] * o]
const S0 = 51.6, S1 = 64.6, DP = 3.65 // the portal stands back between these places along the east wall
//               0      1             2            3            4          5          6           7           8          9          10       11        12            13            14            15             16             17
const RING = T([A, on(S0), on(S0, -DP), on(S1, -DP), on(S1), N, [-220.5, 16.4], [-210, -2.2], [-158.4, 23.5], [-166, 36], [-237.3, 26.6], [-352.6, 15.7], [-351.4, -5.9], [-344.1, -23.1], [-295.1, -124], [-275.9, -115], [-199.5, -76.4], [-188.9, -71.2]])
const STRIP = T([[-169.6, -110], [-188.9, -71.2], [-199.5, -76.4], [-180.3, -115.2]]), MIN = T([[-232.2, -84], [-277.8, 5.5]]), AN = Math.atan2(D[1], D[0])
const BAYS = [[6.05, 3.35, 'panel'], [10.1, 3.3, 'panel'], [14.1, 3.35, 'panel'], [26.25, 3.3, 'door'], [30.35, 3.2, 'door'], [34.5, 3.3, 'door'], [42.8, 3.4, 'door']], EYES = [6.2, 10.2, 14.25, 18.25, 26.35, 30.45, 34.65, 42.85]
const WL = Math.hypot(51.6, 25.7) // north wing
const row = (l, g, m = 0) => Array.from({ length: Math.max(1, Math.floor((l - 2 * m) / g)) }, (_, i, n) => l / 2 + (i - (Math.floor((l - 2 * m) / g) - 1) / 2) * g)

/** minaret: square shaft with stepped horns, two saw-tooth bands, small windows and a foot that widens in steps */
function minaret(b, [x, y], lod) {
  const q = 2.45, sq = r => [[-r, -r], [r, -r], [r, r], [-r, r]].map(([i, j]) => [x + Math.cos(AN) * i - Math.sin(AN) * j, y + Math.sin(AN) * i + Math.cos(AN) * j]), top = Y + 44.1
  if (lod) { plain(b, 'najdi_ashlar', sq(q), 13, top, { k: 3, ly: 13 }); for (const c of sq(q - 0.45)) block(b, ...c, top - 0.02, 0.9, 0.9, 1.3, AN); return }
  const hs = []; for (let e = 0; e < 4; e++) hs.push([e, q, 0.75, 39.7, 1.35, { part: 'darkwin' }], [e, q, 0.42, 33.4, 0.95, { part: 'darkwin' }], [e, q, 0.42, 30.1, 0.95, { part: 'darkwin' }], [e, q, 0.42, 26.2, 0.9, { part: 'darkwin' }], [e, q, 1.5, 22.6, 2.2, { part: 'darkwin', d: 0.5 }])
  const w = ashlar(b, sq(q), Y, top, { holes: hs, k: 3, ly: 13, inY: top - 1.2, seed: 7 }); floor(b, 'najdi_ashlar', sq(q - 0.4), top - 1.1)
  for (let e = 0; e < 4; e++) { const s = m => w.e(e, m), l = 2 * q; teeth(b, w, s(0.05), s(l - 0.05), Y + 43.3, 9); teeth(b, w, s(0.05), s(l - 0.05), Y + 37.8, 9); w.tri(s(q), Y + 41.55, 1.1, 0.62); w.tri(s(q), Y + 36.35, 0.62, 0.36); w.tri(s(q), Y + 35.75, 0.62, 0.36) }
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const p = (u, v) => [x + Math.cos(AN) * u - Math.sin(AN) * v, y + Math.sin(AN) * u + Math.cos(AN) * v], r = q - 0.25, B = (u, v, l, d, t) => block(b, ...p(u, v), top - 0.02, l, d, t, AN); B(i * r, j * r, 0.5, 0.5, 1.75); B(i * (r - 0.45), j * r, 0.4, 0.42, 1.0); B(i * (r - 0.9), j * r, 0.5, 0.42, 0.5); B(i * r, j * (r - 0.45), 0.42, 0.4, 1.0); B(i * r, j * (r - 0.9), 0.42, 0.5, 0.5) }
  for (let i = 0; i < 9; i++) { const c = Math.cos(AN), s = Math.sin(AN), l = 1.5 - i * 0.17; block(b, x + c * (q + l / 2), y + s * (q + l / 2), Y + 15.4 + i * 0.66, l, 2 * q, 0.67, AN, { ly: 14 }) } // stepped foot
}

function build(b0, lod = 0) {
  const b = as(b0, id), H = 14
  if (lod) {
    plain(b, 'najdi_ashlar', RING, G - 0.1, Y + 14.6); plain(b, 'najdi_ashlar', STRIP, G - 0.1, Y + 13.3); for (const m of MIN) minaret(b, m, 1)
    const w = ashlar(b, [RING[0], RING[1]], Y, Y + 14.6, { closed: false, lod: 1 }); for (const [s, l] of BAYS) w.dec('lattice', s, Y + 0.1, l, 5.3, 0.06, [0.7, 0.7, 0.7]); w.dec('metal', 22.2, Y, 3.3, 6.8, 0.06); for (const s of EYES) w.dec('darkwin', s, Y + 11, 1, 1.9, 0.06)
    const v = ashlar(b, [RING[7], RING[8]], Y, Y + 14.7, { closed: false, lod: 1 }); for (let s = 6.7; s < WL - 3; s += 4.2) { v.dec('metal', s, Y, 3.2, 3.1, 0.06); v.dec('darkwin', s, Y + 8.6, 2.4, 1.6, 0.06); v.dec('darkwin', s, Y + 12.3, 1, 1, 0.06) }
    const u = ashlar(b, [STRIP[0], STRIP[1]], Y, Y + 13.4, { closed: false, lod: 1 }); for (let s = 5.4; s < 42; s += 4.12) { u.dec('metal', s, Y, 3.1, 5.6, 0.06); u.dec('darkwin', s, Y + 7.7, 0.9, 0.9, 0.06) }
    const n = ashlar(b, [RING[9], RING[10], RING[11]], Y, Y + 14.6, { closed: false, lod: 1 }); for (let s = 5; s < n.P.len - 3; s += 8.2) { n.dec('darkwin', s, Y + 11, 1, 1.4, 0.06); n.dec('metal', s, Y, 3, 5, 0.06) }
    const p = ashlar(b, [RING[2], RING[3]], Y, Y + 15, { closed: false, lod: 1 }); p.dec('metal', 6.1, Y, 7.6, 11.4, 0.06, [2.4, 1.6, 0.9]); p.dec('lattice', 6.1, Y, 5, 6.7, 0.1, [0.8, 0.8, 0.8]); return
  }
  const win = { part: 'darkwin', d: 0.32 }, hs = [], E = (i, m, w, y, h, o = win) => hs.push([i, m, w, y, h, o]), len = i => { const p = RING[i], q = RING[(i + 1) % RING.length]; return Math.hypot(q[0] - p[0], q[1] - p[1]) }
  // east wall and the piece north of the portal
  for (const [s, l] of BAYS) E(0, s, l, 0, 5.6, { d: 0.9, part: 'metal' }); E(0, 22.2, 3.3, 0, 6.8, { d: 2.6, part: 'metal' }); for (const s of EYES) E(0, s, 0.9, 11.05, 0.9)
  E(1, 2, 2.4, 0, 5.3, { d: 1.2, part: 'metal' }); E(3, 1.65, 2.4, 0, 5.3, { d: 1.2, part: 'metal' }); E(2, 6.1, 7.6, 0, 11.5, { d: 1.5 }) // passages beside the portal, and its niche
  for (const s of [9, 17.5]) E(4, s, 3.3, 0, 5.6, { d: 0.9, part: 'metal' }); for (const s of [9, 13.2, 17.5]) E(4, s, 0.9, 11.05, 0.9)
  // north wing: arcade of 3.1 m, twin windows, single windows; two tall openings in the middle
  const arc = []; for (let s = 6.75; s < WL - 3; s += 4.2) arc.push(s); arc.forEach((s, i) => { const big = i === 4 || i === 5; E(7, s, 3.25, 0, big ? 5.9 : 3.1, { d: 0.9 }); if (!big) E(7, s, 0.85, 4.45, 1.2); if (big) { E(7, s, 0.8, 8.4, 2.1, { d: 0.6, part: 'darkwin' }); E(7, s, 0.95, 12.5, 1) } else { const lit = q => (((i * 5 + q * 3) % 7) < 2 ? { part: 'litwin', d: 0.32 } : win); E(7, s - 0.75, 1.05, 8.6, 1.65, lit(0)); E(7, s + 0.75, 1.05, 8.6, 1.65, lit(1)); E(7, s, 0.95, 12.3, 0.95, lit(2)) } }); E(7, 2.5, 0.85, 4.45, 1.2)
  // guessed sides: the same windows; doors to the main road in groups of three
  const far = [9, 10, 11, 12, 13, 14, 15]; for (const i of far) row(len(i), 4.12, 3).forEach((s, j) => { E(i, s, 0.9, 11.05, 0.9); if ((i === 9 || i === 10) && j % 5 < 3) E(i, s, 3.2, 0, 5.6, { d: 0.9, part: 'metal' }) })
  const w = ashlar(b, RING, Y, Y + H, { holes: hs, seed: 2 }), at = (i, m) => w.e(i, m); plinth(b, w, 0.5, 0.05)
  for (const [i, m, , y] of hs) if (y === 11.05) eye(w, at(i, m), Y + y); else if (y === 12.3 || y === 12.5) w.tri(at(i, m), Y + y + 1.12, 0.95, 0.42); else if (y === 8.4) w.tri(at(i, m), Y + 11, 0.95, 0.46)
  for (const [s, l, low] of BAYS) lattice(b, w, { s: at(0, s), w: l, y: Y, h: 5.6 }, low); for (const s of [9, 17.5]) lattice(b, w, { s: at(4, s), w: 3.3, y: Y, h: 5.6 })
  for (const i of far) for (const [j, m, l, y] of hs) if (j === i && y === 0) lattice(b, w, { s: at(i, m), w: l, y: Y, h: 5.6 }, 'door')
  w.dec('white', at(0, 21.4), Y, 1.7, 5.3, -2.5, [0.48, 0.3, 0.13]); w.dec('darkwin', at(0, 23.1), Y, 1.4, 3, -2.5)
  arc.forEach((s, i) => { const big = i === 4 || i === 5; if (big) lattice(b, w, { s: at(7, s), w: 3.25, y: Y, h: 5.9 }, 'open', { split: 0.6 }); else for (const g of [-1, 1]) { w.dec('metal', at(7, s) + g * 1.45, Y + 5.0, 0.62, 0.62, 0.02, [2.6, 1.7, 0.9]); w.dec('metal', at(7, s) + g * 0.85, Y + 5.55, 0.62, 0.3, 0.02, [2.6, 1.7, 0.9]) } }) // the stepped shadow gaps between the brackets
  gallery(b, RING[7], RING[8], 4.5, Y, 5.95, { doors: 12 })
  // parapet that stands back, higher block over the portal, second storey of the north wing
  const up = (ring, y0, y1, o = {}) => { ashlar(b, ring, Y + y0, Y + y1, { inY: Y + y1 - 0.5, k: 1, ly: 14, ...o }); floor(b, 'najdi_ashlar', inset(ring, 0.3), Y + y1 - 0.45, { tint: [0.95, 0.94, 0.92] }) }
  const back = inset(RING, 0.55), cut = T([on(4.2, -0.55), on(S0, -0.55), on(S0, -10), on(4.2, -10)]); up(cut, 13.7, 14.8); up(T([on(S1, -0.55), on(L0 - 0.4, -0.55), on(L0 - 0.4, -12), on(S1, -12)]), 13.7, 14.8); up(T([on(S0 + 0.02, -DP + 0.03), on(S1 - 0.02, -DP + 0.03), on(S1 - 0.02, -DP - 9), on(S0 + 0.02, -DP - 9)]), 13.9, 15.5, { ly: 0, k: 2 })
  const wing = (s, o) => [-210 + (51.6 / WL) * s - (25.7 / WL) * o, -2.2 + (25.7 / WL) * s + (51.6 / WL) * o]; up(T([wing(3, 1.2), wing(WL - 2, 1.2), wing(WL - 2, 9), wing(3, 9)]), 13.7, 15.6); up(T([wing(21, 3), wing(31, 3), wing(31, 8.8), wing(21, 8.8)]), 15.4, 18)
  // court behind the portal, open to the sky, and the roof round it
  const court = T([on(53, -DP - 1.5), on(63, -DP - 1.5), on(63, -DP - 14), on(53, -DP - 14)]), cr = [court[3], court[2], court[1], court[0]]
  floor(b, 'najdi_ashlar', back, Y + 13.6, { holes: [court], tint: [0.95, 0.94, 0.92] }); floor(b, 'najdi_granite', T([on(53, 0), on(63.4, 0), on(63.4, -DP - 14), on(53, -DP - 14)]), Y + 0.01)
  cr.forEach((p, i) => { const q = cr[(i + 1) % 4]; plate(b, 'najdi_ashlar', p, q, Y, Y + 13.6, { k: 2, ly: Y, tint: i === 2 ? [0.9, 0.88, 0.86] : [1, 1, 1] }) })
  for (let i = 0; i < 4; i++) { const [x, y] = loc(...on(54.8 + i * 2.2, -DP - 13)); block(b, x, y, Y, 0.55, 0.55, 4.4, AN, { ly: Y, k: 2 }) } { const [x, y] = loc(...on(58, -DP - 13)); block(b, x, y, Y + 4.4, 9.4, 1.2, 1.2, AN, { ly: Y, k: 2 }) }
  // the niche: stepped steel gate with three triangles over it
  const p2 = m => at(2, m), g0 = 3.6, g1 = 8.6, F = w.F, wall = (a, z, y0, y1) => plate(b, 'najdi_ashlar', ...[a, z].map(m => { const q = F(p2(m), Y, -1.5); return [q[0], -q[2]] }), Y + y0, Y + y1, { k: 2, ly: Y, u: 40 + a })
  wall(2.3, g0, 0, 11.5); wall(g1, 9.9, 0, 11.5); wall(g0, g0 + 0.6, 6.15, 11.5); wall(g1 - 0.6, g1, 6.15, 11.5); wall(g0 + 0.6, g1 - 0.6, 6.75, 11.5)
  const st = (a, z, y0, y1) => w.dec('metal', p2((a + z) / 2), Y + y0, z - a, y1 - y0, -1.42, [0.8, 0.75, 0.7]); st(g0, g0 + 0.12, 0, 6.15); st(g1 - 0.12, g1, 0, 6.15); st(g0, g1, 4.25, 4.42); st(g0, g1, 0.05, 0.15); st(g0, g0 + 0.7, 6.05, 6.17); st(g1 - 0.7, g1, 6.05, 6.17); st(g0 + 0.6, g1 - 0.6, 6.65, 6.77); for (let i = 1; i < 14; i++) { const x = g0 + (i * 5) / 14; st(x - 0.025, x + 0.025, 0, i < 2 || i > 12 ? 6.1 : 6.7) } for (let i = 1; i < 17; i++) if (i !== 11) st(g0, g1, i * 0.39 - 0.02, i * 0.39 + 0.02)
  { const Q = b('najdi_parts'); for (const [m, y] of [[6.1, 8.75], [5.05, 7.85], [7.15, 7.85]]) { const s = p2(m), c = Q.count, e = w.P.at(s), g = R.darkwin; for (const q of [F(s - 0.6, Y + y, -1.46), F(s + 0.6, Y + y, -1.46), F(s, Y + y + 0.62, -1.46)]) Q.v(...q, e[2], 0, -e[3], g[0] + 0.02, g[1] + 0.02, 0.6, 0.55, 0.5); Q.i.push(c, c + 1, c + 2) } }
  // gallery between mosque and palace: nine bays of 5.6 m height, a pale panel with slots in the middle
  const sh = [], bay = Array.from({ length: 9 }, (_, i) => 5.4 + i * 4.12); bay.forEach((s, i) => { sh.push([0, s, 3.2, 0, 5.6, { d: 0.9 }]); if (i !== 3 && i !== 4) sh.push([0, s, 0.85, 7.7, 0.85, win]) }); for (let i = 0; i < 5; i++) sh.push([0, 19.8 + (i - 2) * 0.95, 0.42, 9.2, 1.5, win])
  const v = ashlar(b, STRIP, Y, Y + 13.3, { holes: sh, seed: 4 }); plinth(b, v, 0.5, 0.05); for (const s of bay) if (Math.abs(s - 19.8) > 3) v.tri(v.e(0, s), Y + 10.15, 0.95, 0.42); v.dec('white', v.e(0, 19.8), Y + 6.1, 8.2, 2.5, 0.04, [0.82, 0.72, 0.54]); for (let i = 0; i < 5; i++) v.dec('darkwin', v.e(0, 19.8 + (i - 2) * 0.95), Y + 7.2, 0.5, 0.75, 0.07)
  gallery(b, STRIP[0], STRIP[1], 6.2, Y, 5.6, { doors: 6 }); floor(b, 'najdi_ashlar', inset(STRIP, 0.4), Y + 12.9, { tint: [0.95, 0.94, 0.92] })
  for (let i = 0; i < 9; i++) { const f = (i + 0.5) / 9, x = STRIP[0][0] + (STRIP[1][0] - STRIP[0][0]) * f - O[0] * 3.4, y = STRIP[0][1] + (STRIP[1][1] - STRIP[0][1]) * f - O[1] * 3.4; block(b, x, y, Y, 0.55, 0.55, 5.6, AN, { ly: Y, k: 2 }) }
  for (const m of MIN) minaret(b, m, 0)
  // round lamps on the edge of the roof
  for (const s of [11.2, 12.4, 13.6, 20.5, 41.5, 67, 68.4]) { const [x, y] = loc(...on(s, 0.35)); bar(b, 'metal', x, y, Y + 14.05, 0.9, 0.08, 0.08, AN + Math.PI / 2, [1.4, 1.3, 1.2]); bar(b, 'metal', ...loc(...on(s, 0.75)), Y + 14.1, 0.5, 0.5, 0.2, AN, [2.2, 2.1, 2]) }
}
export default {
  id, name_ar: 'جامع الإمام تركي بن عبدالله', name_en: 'Imam Turki bin Abdullah mosque', ...place(...C), height: 46, rot: 0,
  sources: ['OpenStreetMap ways 40589083, 1385940112 (ODbL)', 'https://en.wikipedia.org/wiki/Imam_Turki_bin_Abdullah_Grand_Mosque', 'https://saudipedia.com/en/imam-turki-bin-abdullah-grand-mosque', 'photos_2020s/masmak_dirah/04, 05'],
  replaces: [40589083, 1385940112], materials: () => mats(id, 'ashlar', 'parts', 'granite'),
  footprint: [...RING.slice(0, 17), STRIP[3], STRIP[0], STRIP[1]], build
}
