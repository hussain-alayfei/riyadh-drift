// قصر الحكم: the palace that closes the south side of Deera square. Sandstone like the mosque beside it (Rasem Badran, opened 1992; archnet.org/sites/956, en.wikipedia.org/wiki/Qasr_Al_Hukm).
// Outline: OpenStreetMap way 43511290 (ODbL), in its real place and direction, so rot is 0.
// Measured on two photos whose cameras were worked out from the map (error 1.7 pixels): photos_2020s/masmak_dirah/05 and commons.wikimedia.org/wiki/File:Qasr_Al_Hukm_Palace,_2022.jpg (Geektaker, CC0):
//   the whole front to the square with its cut corner, stepped openings, corbels, window groups and horns; the wall 16.4 m, falling to 14.9 m; the big tower (21.5 x 23.5 m, 36.5 m high) and its place.
// Guesses: how far back the two smaller towers and the middle block stand (each seen on one photo only); THE WHOLE FRONT TO THE ROAD (no free photo found: it repeats the parts of the real front);
//   the other sides, plain on purpose; the inner courts, drawn as flat roofs. No sign, crest or writing is drawn.
import { as, ccw, floor, bar, lantern } from '../kits/najdi.js'
import { G, place, local, mats, ashlar, plinth, lattice, block, plain, teeth, horns, pole } from './_masmak.js'

const id = 'qasr_hokm', C = [-215, -185], Y = G, loc = local(...C, 0), T = L => L.map(p => loc(...p)), len = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]), on = (p, q, m) => [0, 1].map(i => p[i] + ((q[i] - p[i]) * m) / len(p, q))
const [SE, E2, NE, P8, P9, P10, NW, W1, SW] = T([[-173.9, -243.3], [-172.4, -191.5], [-153.6, -127.8], [-163.7, -106.8], [-169.6, -110], [-180.3, -115.2], [-255.4, -154.3], [-274, -164], [-272.3, -246.7]]), RING = [SE, E2, NE, P8, P9, P10, NW, W1, SW]
const CA = on(P8, NE, 3.25), CC = on(P8, P9, 3.6) // the upper corner is cut off between these two points, 8.3 m above the ground
const box = (c, u, l, d) => { const v = [-u[1], u[0]], p = loc(...c); return [p, [p[0] + u[0] * l, p[1] + u[1] * l], [p[0] + u[0] * l + v[0] * d, p[1] + u[1] * l + v[1] * d], [p[0] + v[0] * d, p[1] + v[1] * d]] }, WEST = [-0.9994, -0.0345]
const TOWERS = [ // north-east corner, direction of the north side, length, depth, height
  { r: box([-222.2, -221.2], WEST, 21.5, 23.3), h: 36.5, big: 1 }, { r: box([-185, -218], WEST, 12.3, 17), h: 31.9 }, { r: box([-213.2, -218.3], WEST, 9.2, 14), h: 31.1 }]
const MID = box([-187.4, -151.1], [-0.874, -0.486], 34, 14), LOW = 14.9, HIGH = 16.4

const win = { part: 'darkwin', d: 0.32 }, lit = { part: 'litwin', d: 0.32 }, deep = { part: 'metal', d: 1.1, tint: [0.3, 0.28, 0.26] }
/** three tall slots, three squares and three triangles over them: the group near every corner */
const group = (hs, tr, e, m, n = 3) => { for (let i = 0; i < n; i++) { const x = m + (i - (n - 1) / 2) * 0.96; hs.push([e, x, 0.42, 11.85, 1.4, win], [e, x, 0.55, 13.7, 0.55, win]); tr.push([e, x, 14.65, 0.55, 0.42]) } }
/** opening with stepped upper corners, a dark room behind it with a lamp, and a rail */
function loggia(b, w, e, m, y, W, h, rail = 1.1) { const s = w.e(e, m); lattice(b, w, { s, w: W, y: Y + y, h }, 'open', { split: 1, step: 0.55, cut: 0.42 }); if (rail) for (const [z, t] of [[0.04, 0.12], [rail * 0.55, 0.07], [rail, 0.1]]) w.dec('metal', s, Y + y + z, W, t, -0.12, [1.5, 1.5, 1.6]); if (rail) { const n = Math.round(W / 0.24); for (let i = 1; i < n; i++) w.dec('metal', s - W / 2 + (i * W) / n, Y + y, 0.045, rail, -0.13, [1.5, 1.5, 1.6]) } const q = w.P.at(s, 0.75); lantern(b, q[0], q[1], Y + y + h - 1.15, 1.5) }

function front(b) { // the side to the square: north-east corner, along the wall to the cut corner, round it to the arcade of the mosque
  const F = [NE, CA], L = len(NE, CA), hs = [], tr = [], top = s => Y + (s < 9.6 ? HIGH : HIGH - 0.3 - ((s - 9.6) / (L - 9.6)) * (HIGH - 0.3 - LOW)); group(hs, tr, 0, 4.7); for (const m of [10.65, 14.16, 17.64]) hs.push([0, m, 0.7, 12.55, 0.7, win]); hs.push([0, 17.5, 2.9, 7.6, 4, deep])
  const w = ashlar(b, F, Y, top, { holes: hs, closed: false, seed: 4, inY: Y + 14 }); for (const [e, m, y, a, h] of tr) w.tri(w.e(e, m), Y + y, a, h); teeth(b, w, 0.25, 15.9, Y + 11.65, 24, 0.4, 0.17); plinth(b, w, 0.45, 0.05); loggia(b, w, 0, 17.5, 7.6, 2.9, 4); w.dec('metal', 19.2, Y + 1.15, 0.85, 0.8, 0.03, [2.2, 1.8, 1.3])
  const k = ashlar(b, [CA, P8, CC], Y, Y + 8.3, { closed: false, seed: 9 }); plinth(b, k, 0.45, 0.05); floor(b, 'najdi_ashlar', ccw([CA, P8, CC]), Y + 8.27) // the ledge
  const cl = len(CA, CC), u = ashlar(b, [CA, CC], Y + 8.3, Y + LOW, { closed: false, seed: 6, ly: Y, inY: Y + 14, holes: [[0, cl * 0.47, 2.9, 0, 3.2, deep], [0, cl * 0.48, 0.7, 4.0, 0.7, win]] }); loggia(b, u, 0, cl * 0.47, 8.3, 2.9, 3.2, 0)
  const z = ashlar(b, [CC, P9, P10], Y, Y + LOW, { closed: false, seed: 8, inY: Y + 14 }); plinth(b, z, 0.45, 0.05, [0])
  const c = Math.atan2(F[1][1] - NE[1], F[1][0] - NE[0]), h2 = on(NE, CA, 9.35), i = 0.3, X = [h2[0] - Math.sin(c) * i, h2[1] + Math.cos(c) * i]; block(b, ...X, Y + HIGH - 0.4, 1.5, 0.62, 0.85, c, { ly: Y + 3 }); block(b, ...X, Y + HIGH + 0.45, 0.85, 0.62, 0.42, c, { ly: Y + 3 }); for (const p of [[-164.8, -125.6], [-166.6, -133]]) { const q = loc(...p); block(b, ...q, Y + 14, 1.1, 0.8, 2.4, c, { ly: Y + 3 }); block(b, ...q, Y + 16.4, 0.6, 0.8, 0.5, c, { ly: Y + 3 }) }
}
function road(b) { // the side to the road (guess): corner bays like the real one at both ends, a gate in the middle of each part, openings with rails between them
  const l0 = len(SE, E2), l1 = len(E2, NE), L = l0 + l1, hs = [], tr = [], log = [], doors = [], top = s => Y + (s < 9.6 || s > L - 9.6 ? HIGH : LOW); group(hs, tr, 0, 4.7); group(hs, tr, 1, l1 - 4.7); group(hs, tr, 1, 5.6, 4); group(hs, tr, 0, l0 - 5.6, 4)
  for (const [e, l, a, z, g] of [[0, l0, 12, l0 - 10, 27], [1, l1, 11, l1 - 12, 33]]) { const n = Math.round((z - a) / 5.1); for (let i = 0; i <= n; i++) { const m = a + ((z - a) * i) / n; if (Math.abs(m - g) > 3.6) { hs.push([e, m, 0.8, 12.1, 0.8, (i * 5 + e) % 4 === 1 ? lit : win]); if (i % 3 === 1) { hs.push([e, m, 2.6, 6.9, 3.7, deep]); log.push([e, m]) } else { hs.push([e, m, 0.8, 8.3, 0.8, (i * 3 + e) % 5 === 2 ? lit : win]); tr.push([e, m, 9.5, 0.85, 0.42]) } } tr.push([e, m, 13.3, 0.85, 0.42]) } hs.push([e, g, 5.2, 0, 6.6, { part: 'door2', d: 1 }]); doors.push([e, g]); for (const [x, y] of [[-1.1, 7.9], [1.1, 7.9], [0, 8.9]]) tr.push([e, g + x, y, 1.5, 0.75]) }
  const w = ashlar(b, [SE, E2, NE], Y, top, { holes: hs, closed: false, seed: 2, inY: Y + 14 }); plinth(b, w, 0.45, 0.05); for (const [e, m, y, a, h] of tr) w.tri(w.e(e, m), Y + y, a, h); for (const [e, m] of log) loggia(b, w, e, m, 6.9, 2.6, 3.7)
  for (const [e, g] of doors) { lattice(b, w, { s: w.e(e, g), w: 5.2, y: Y, h: 6.6 }, 'open', { split: 0.62, step: 0.8, cut: 0.7 }); for (const x of [-3.9, 3.9]) { const p = w.P.at(w.e(e, g + x), -0.25); lantern(b, p[0], p[1], Y + 3.4, 1.7) } }
  teeth(b, w, 0.25, 9.4, Y + 11.65, 14, 0.4, 0.17); teeth(b, w, L - 9.4, L - 0.25, Y + 11.65, 14, 0.4, 0.17)
  for (const s of [9.35, L - 9.35]) { const [x, y, nx, ny] = w.P.at(s, 0.3), a = Math.atan2(nx, -ny); block(b, x, y, Y + LOW - 0.1, 1.5, 0.62, 2, a, { ly: Y + 3 }); block(b, x, y, Y + HIGH + 0.45, 0.85, 0.62, 0.42, a, { ly: Y + 3 }) }
}
function rest(b) { // court of the mosque, west and south side: plain walls with small windows as pictures
  const w = ashlar(b, [P10, NW, W1, SW, SE], Y, Y + LOW, { closed: false, seed: 5 }); w.P.e.forEach((e, i) => { if (i === 3) return; const n = Math.floor(e.l / 5.4); for (let j = 0; j < n; j++) { const s = e.s + e.l / 2 + (j - (n - 1) / 2) * 5.4; w.dec((j * 5 + i) % 4 ? 'darkwin' : 'litwin', s, Y + 11.6, 0.8, 0.8, 0.02); w.tri(s, Y + 12.9, 0.85, 0.42); if (j % 2) w.dec('darkwin', s, Y + 7.4, 0.8, 0.8, 0.02) } })
}
function tower(b, t, lod) {
  const { r, h, big } = t; if (lod) { plain(b, 'najdi_ashlar', r, Y + 13, Y + h, { k: 2, ly: Y + 13 }); for (const p of r) { const c = [(r[0][0] + r[2][0]) / 2, (r[0][1] + r[2][1]) / 2], l = Math.hypot(c[0] - p[0], c[1] - p[1]); block(b, p[0] + ((c[0] - p[0]) / l) * 0.8, p[1] + ((c[1] - p[1]) / l) * 0.8, Y + h - 0.02, 1.1, 1.1, 1.3, 0.035, { ly: Y + h - 14 }) } return }
  const hs = [], tr = []; if (big) for (const [e, m, n, g] of [[0, 11, 5, 1.55], [3, 11.6, 3, 1.55], [1, 11.6, 3, 1.55]]) for (let i = 0; i < n; i++) { const x = m + (i - (n - 1) / 2) * g; hs.push([e, x, 0.6, h - 6.2, 2.4, i % 2 ? win : lit]); tr.push([e, x, h - 3.2, 0.75, 0.45], [e, x, h - 2.0, 0.75, 0.45]) } else for (const e of [0, 3, 1]) for (const x of [-0.8, 0.8]) for (const y of [2.8, 4.1]) tr.push([e, len(r[e], r[(e + 1) % 4]) / 2 + x, h - y, 0.95, 0.5])
  const w = ashlar(b, r, Y + 13, Y + h, { k: 2, seed: 3 + r[0][0], holes: hs.map(q => { q[3] -= 13; return q }), inY: Y + h - 1 }); for (const [e, m, y, a, z] of tr) w.tri(w.e(e, m), Y + y, a, z); floor(b, 'najdi_ashlar', r, Y + h - 0.95); horns(b, r, Y + h - 0.03, { ly: Y + h - 14, s: 0.6, h: 1.4 })
  if (big) { pole(b, r[0][0] - 0.3, r[0][1] - 0.3, Y + h + 1.2, Y + h + 4.6, 0.07, 0.03, { n: 6, part: 'metal', tint: [1.6, 1.6, 1.7] }) }
}
function build(b0, lod = 0) {
  const b = as(b0, id); for (const t of TOWERS) tower(b, t, lod); plain(b, 'najdi_ashlar', MID, Y + 13, Y + 20, { k: 1, ly: Y + 13 })
  if (lod) { // far: plain walls, the cut corner as a step, one picture for every opening
    plain(b, 'najdi_ashlar', RING, G - 0.1, Y + LOW + 0.2, { k: 2, ly: Y }); for (const [p, q, a] of [[NE, P8, 0.4], [E2, NE, len(E2, NE) - 9.4], [SE, E2, 0.4]]) { const c = Math.atan2(q[1] - p[1], q[0] - p[0]), m = on(p, q, a + 4.6); block(b, m[0] - Math.sin(c) * 0.35, m[1] + Math.cos(c) * 0.35, Y + LOW, 9.6, 0.62, HIGH - LOW, c, { ly: Y }) }
    const put = (p, q, m, y, W, h, part) => { const c = [(q[0] - p[0]) / len(p, q), (q[1] - p[1]) / len(p, q)], [x, z] = on(p, q, m); bar(b, part, x + c[1] * 0.02, z - c[0] * 0.02, Y + y, W, 0.1, h, Math.atan2(c[1], c[0]), [1, 1, 1], 0, 0, 4) }
    put(NE, P8, 17.5, 7.6, 2.9, 4, 'darkwin'); put(NE, P8, 21.6, 8.3, 2.9, 3.2, 'darkwin'); put(NE, P8, 4.7, 11.9, 2.4, 2.4, 'darkwin'); for (const [p, q, l, g] of [[SE, E2, len(SE, E2), 27], [E2, NE, len(E2, NE), 33]]) { put(p, q, g, 0, 5.2, 6.6, 'door2'); for (let i = 0; i * 5.1 + 11 < l - 9; i++) { const m = 11 + i * 5.1; if (Math.abs(m - g) > 3.6) { put(p, q, m, 12.1, 0.9, 0.9, i % 4 === 1 ? 'litwin' : 'darkwin'); put(p, q, m, i % 3 === 1 ? 6.9 : 8.3, i % 3 === 1 ? 2.6 : 0.9, i % 3 === 1 ? 3.7 : 0.9, 'darkwin') } } } return }
  front(b); road(b); rest(b); floor(b, 'najdi_ashlar', ccw([SE, E2, NE, CA, CC, P9, P10, NW, W1, SW]), Y + 14.02, { tint: [0.92, 0.9, 0.88] }); horns(b, RING, Y + HIGH - 0.03, { ly: Y + 3, only: [0, 2] })
}
const PEOPLE = [['thobe_shemagh', -156, -104, 2, 'walk'], ['thobe', -154.5, -104.6, 2, 'walk'], ['abaya', -150, -118, -1.9, 'walk'], ['bisht', -163.6, -103, 1, 'talk'], ['thobe', -162.4, -102, -2.3, 'talk']]
export default {
  id, name_ar: 'قصر الحكم', name_en: 'Qasr al-Hokm', ...place(...C), height: 41, rot: 0,
  sources: ['OpenStreetMap way 43511290 (ODbL)', 'photos_2020s/masmak_dirah/05', 'commons.wikimedia.org/wiki/File:Qasr_Al_Hukm_Palace,_2022.jpg (Geektaker, CC0)', 'archnet.org/sites/956', 'en.wikipedia.org/wiki/Qasr_Al_Hukm'],
  replaces: [43511290], materials: () => mats(id, 'ashlar', 'parts'), footprint: RING, walls: [RING],
  people: PEOPLE.map(([type, x, y, a, act]) => { const p = loc(x, y); return { type, x: p[0], y: p[1], h: G, a, act } }), build
}
