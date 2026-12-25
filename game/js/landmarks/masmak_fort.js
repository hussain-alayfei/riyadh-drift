// قصر المصمك: mud-brick fort of 1865 to 1895. Outline, towers and gate side: OpenStreetMap way 1385940120. Local metres = metres east and north of 24.6312 N, 46.7133 E.
// Published: gate 3.6 x 2.65 m in the west wall, towers about 18 m (one source says 14), tower walls 1.25 m thick (en.wikipedia.org/wiki/Al_Masmak_Palace, saudipedia.com/en/al-masmak-palace).
// Measured on photo 01 with the gate as ruler: wall 10.7 m with a ledge at 7.5, collar of the towers 13.8, crowns 16.4 (north-west) and 18.4 (south-west), three plaster covers over the gate from 5.1 to 7 m,
// two staggered rows of small holes, guard box, wooden spouts, stone base course. From photos 02 and 03: flagpole of about 27 m before the gate (it was gone in 2023).
// Guesses: heights of the two eastern towers, the courts behind the walls, place of the square inner tower (seen only from the west), the back walls, and the terrace: the real ground slopes, the ground of the game is flat.
import { as, mass, Path, inset, ccw, floor, bar, skin, crenels, cliff, potLight, quad4, unit } from '../kits/najdi.js'
import { plate, G, place, round, pod, slab, dots, rocks, rock, crown, flagpole, mats } from './_masmak.js'
import { rng } from '../shared.js'

const id = 'masmak_fort', Y = G + 0.75, TAU = Math.PI * 2 // Y: sill of the gate, the zero of all measured heights
const A = [-31.6, 13.2], RING = [A, [-12.2, -28.4], [37.4, -11.6], [28, 29.6]], L0 = Math.hypot(19.4, 41.6), D = [19.4 / L0, -41.6 / L0], O = [D[1], -D[0]]
const at = (s, o) => [A[0] + D[0] * s + O[0] * o, A[1] + D[1] * s + O[1] * o] // s along the west wall from north to south, o metres in front of it
const TOWERS = [ // x, y, radii at the foot, collar and rim, heights of collar and rim above the sill, spare height of the crown
  { x: -33, y: 13.5, r: [5.1, 3.72, 3.62], c: 13.75, h: 15.35, s: 1, nw: true }, { x: -12.7, y: -30.5, r: [5.3, 3.8, 3.05], c: 13.6, h: 17.3, s: 2, sw: true }, { x: 38, y: -12.5, r: [5.1, 3.75, 3.4], c: 13.4, h: 16.2, s: 3 }, { x: 28.5, y: 30.5, r: [5.1, 3.75, 3.6], c: 13.5, h: 15.4, s: 4 }]
const CROWN = crown(18)
const PLAZA = [[-82, 10], [-46.5, -63], [-9, -44.5], [38, -20.5], [48, -18.5], [49, -13], [38.5, 26], [34.5, 37], [24, 36], [-28, 21.5], [-47.5, 20]] // paths round the fort on the map
/** outline of the terrace before the gate; q = how much wider this step is */
const terrace = q => [[5.5, -2], [5.5, 3.6], [9 - q * 0.6, 4.4], [10.5 - q, 7.4 + q], [21.5 + q * 0.4, 8 + q], [24.5 + q, 7 + q * 0.5], [25.5 + q * 0.3, 5.2], [33, 5.6], [42.5, 7.2], [47.6, 8.6], [52.4, 7.4], [54.8, 3.6], [54.8, -1.2], [52, -5.4], [48.5, -7]].map(p => at(...p))

function build(b0, lod = 0) {
  const b = as(b0, id), R0 = rng(11)
  const lower = mass(b, { ring: RING, tops: RING.map(() => [[0, 7.62], [1, 7.62]]), y: Y, foot: G - Y, r: 0.3, lod, k: 3, ly: -0.6, seed: 3, holes: [{ s: 16.3, w: 2.65, y: 0, h: 3.6, d: 0.85, part: 'door1' }] })
  const up = inset(RING, 0.045 * 8.2 - 0.09), upper = mass(b, { ring: up, tops: up.map(() => [[0, 10.7], [1, 10.7]]), y: Y, foot: 7.5, r: 0.3, roof: 9.6, roofIn: 0.9, lod, k: 3, ly: -0.6, inY: lod ? null : 9.5, t: 0.9, seed: 3, cap: 0.14, capTint: 1.14 })
  if (!lod) { const B = b('najdi_mud'), n = 60, u = upper.P.len / lower.P.len; for (let i = 0; i < n; i++) { const p = (i / n) * lower.P.len, q = ((i + 1) / n) * lower.P.len; quad4(B, [lower.F(p, Y + 7.5, -0.1), lower.F(q, Y + 7.5, -0.1), upper.F(q * u, Y + 7.5), upper.F(p * u, Y + 7.5)], [[0, -1, 0]], [[p, 68], [q, 68], [q, 68.1], [p, 68.1]], [0.5, 0.48, 0.45]) } } // the little ledge under the upper wall
  for (const t of TOWERS) {
    const [r0, r1, r2] = t.r, c = Y + t.c, h = Y + t.h, m = (z, f) => [r0 + (r1 - r0) * f, z]
    const W = round(b, t.x, t.y, lod ? [[r0, G], [r1, c], [r2, h - 0.45], [0.1, h - 0.5]] : [[r0 + 0.12, G], m(Y + 0.7, 0.08), m(Y + 3.5, 0.32), m(Y + 7, 0.58), m(Y + 10.4, 0.8), [r1, c], [r1 + 0.17, c - 0.07], [r1 + 0.18, c + 0.1], [(r1 + r2) / 2 + 0.12, (c + h) / 2], [r2 + 0.07, h - 0.04], [r2 - 0.01, h], [r2 - 0.05, h + 0.05, 0.85], [r2 - 0.42, h + 0.05, 0.85], [r2 - 0.42, h - 1.1], [0.05, h - 1.1]], { n: lod ? 9 : 36, ...CROWN, k: 3, ly: Y - 0.6, seed: t.s, wob: lod ? 0 : 0.045 })
    if (lod) { for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, P = d => [t.x + Math.cos(a + d) * r2, t.y + Math.sin(a + d) * r2], o = { k: 3, ly: Y - 0.6 }; plate(b, 'najdi_mud', P(-0.13), P(0.13), h - 0.5, h + 0.45, o); plate(b, 'najdi_mud', P(0.13), P(-0.13), h - 0.5, h + 0.45, o) } continue } // far: flat teeth, so that the crown does not vanish
    const ring = (z, n, dz) => { for (let i = 0; i < n; i++) { const a = ((i + 0.3 * Math.sin(i * 5.1 + t.s)) / n) * TAU; W.hole(a, Y + z + (i % 2 ? 0 : dz) + 0.06 * Math.sin(i * 3.7), 0.15, 0.23) } }
    ring(4.35, 26, 0.5); ring(8.75, 30, 0.5); ring(t.h - 0.95, 22, 0.42); if (t.h - t.c > 2.4) ring(t.c + 0.75, 20, 0.5)
    for (const [a, z, w, q] of t.sw ? [[3.0, 15.3, 0.42, 0.42], [3.75, 15.2, 0.5, 0.36], [2.75, 9.2, 0.4, 0.44]] : [[2.6, 8.9, 0.4, 0.42], [3.55, 8.85, 0.44, 0.42], [4.35, 8.8, 0.38, 0.5]]) W.on(a + (t.nw || t.sw ? 0 : t.s * 1.3), Y + z, 'darkwin', w, q)
    if (t.sw) { const a = 5.0, w = { F: (s, z, o = 0) => { const q = W.rad(z) + o, e = a + s / q; return [t.x + Math.cos(e) * q, z, -(t.y + Math.sin(e) * q)] }, k: 3, ly: Y - 0.6, tint: [1, 1, 1] }; pod(b, w, 0, c - 0.15, 0.95, 1.7, 0.75); bar(b, 'beam', t.x + Math.cos(a) * 4.3, t.y + Math.sin(a) * 4.3, Y + 15.9, 2.6, 0.12, 0.12, a, [0.55, 0.5, 0.46], 1, -0.1) }
  }
  // square inner tower, seen over the wall
  { const [x, y] = at(23, -14), q = 2.65, sq = [[-q, -q], [q, -q], [q, q], [-q, q]].map(([i, j]) => [x + D[0] * i - O[0] * j, y + D[1] * i - O[1] * j]), T = mass(b, { ring: ccw(sq), tops: sq.map(() => [[0, 15.7], [1, 15.7]]), y: Y, foot: 9.4, r: 0.12, lod, k: 1, ly: 9, inY: lod ? null : 14.8, t: 0.35, roof: 14.9, seed: 5, bat: 0.03, cap: 0.08 }); if (!lod) { crenels(b, T, 0, T.P.len, { gap: 0.72, w: 0.62, t: 0.28, sh: 0.24, steps: 3, k: 1 }); dots(b, T, 0.4, T.P.len - 0.4, Y + 15.1, 0.62, 0.12); T.spout(T.P.len * 0.62, Y + 14.7, 1.2) } }
  if (lod) { floor(b, 'najdi_mud', PLAZA, G, { tint: [0.86, 0.78, 0.74] }); floor(b, 'najdi_mud', ccw(terrace(0.6)), Y - 0.2, { tint: [0.86, 0.78, 0.74] }); const [x, y] = at(19, 9.4); flagpole(b, x, y, G, 27.5, { lod }); return }

  // west wall: covers, guard box with its patch, spouts, holes
  const w = lower, wu = upper
  for (const i of [-1, 0, 1]) { pod(b, w, 16 + i * 1.27, Y + 5.08, 0.74 + 0.06 * i, 1.92, 0.78, { e: 3 }); dots1(b, w, 16 + i * 1.27 - 0.05, Y + 5.95, 0.72) }
  slab(b, w, 35.7, Y + 5.2, 1.6, 2.35, 0.09); pod(b, wu, 35.55, Y + 7.42, 1.6, 1.8, 0.72, { e: 5, up: 0.78 }); for (const i of [-0.55, 0.55]) dots1(b, wu, 35.55 + i, Y + 7.75, 0.7)
  w.dec('door1', 16.75, Y, 1.05, 1.75, -0.8, [0.72, 0.7, 0.68]); w.dec('metal', 16.3, Y + 1.98, 2.6, 0.1, -0.8)
  w.spout(31, Y + 7.05, 1.25); w.spout(39.6, Y + 7.05, 1.25); dots(b, wu, 23, 34.5, Y + 8.3, 0.86); dots(b, wu, 36.8, 41.6, Y + 8.3, 0.86)
  for (let i = 1; i < 4; i++) { const e = w.P.e[i], l = e.l; dots(b, wu, e.s + 6, e.s + l - 6, Y + 8.3, 0.9); for (let s = 9; s < l - 6; s += 9.5) w.spout(e.s + s, Y + 7.05, 1.2) }
  // base course of yellow blocks, 40 cm, on the terrace in front and on the ground elsewhere
  const course = { bat: 0, t: 0.5, cap: 0.05, key: 'najdi_stone', m: 0, k: 2, soft: false, wob: 0.03, step: 6, tint: [1.12, 1.06, 0.92], capTint: 1.05 }
  skin(b, new Path([at(4, 0.26), at(14.75, 0.26)], false, 0.1), { ...course, y0: Y - 0.1, top: Y + 0.42, ly: Y }); skin(b, new Path([at(17.85, 0.26), at(43.5, 0.26)], false, 0.1), { ...course, y0: Y - 0.1, top: Y + 0.42, ly: Y, seed: 2 }); skin(b, new Path([at(45, -2), RING[1], RING[2], RING[3], A, at(1, -2)], false, 0.1), { ...course, y0: G - 0.1, top: G + 0.45, ly: G, s0: 5 })
  for (const t of TOWERS) round(b, t.x, t.y, [[t.r[0] + 0.36, G - 0.1], [t.r[0] + 0.34, (t.sw ? Y : G) + 0.4], [t.r[0] - 0.4, (t.sw ? Y : G) + 0.44]], { key: 'najdi_stone', n: 30, k: 2, ly: G, tint: [1.12, 1.06, 0.92], seed: t.s, wob: 0.05 })
  // paving, and five low steps up to the gate
  floor(b, 'najdi_crazy', PLAZA, G, { m: 1 }); for (let i = 0; i < 5; i++) { const q = i * 0.62, r = ccw(terrace(q)), h = Y - i * 0.15; if (i) floor(b, 'najdi_crazy', r, h, { m: 1, tint: [0.97, 0.95, 0.94] }); else floor(b, 'najdi_crazy', r, h, { m: 1 }); const B = b('najdi_stone'); r.forEach((p, j) => { const c = r[(j + 1) % r.length], l = Math.hypot(c[0] - p[0], c[1] - p[1]); quad4(B, [[p[0], h - 0.16, -p[1]], [c[0], h - 0.16, -c[1]], [c[0], h, -c[1]], [p[0], h, -p[1]]], [[(c[1] - p[1]) / l, 0, (c[0] - p[0]) / l]], [[j * 3, h - 0.16 + 64], [j * 3 + l, h - 0.16 + 64], [j * 3 + l, h + 64], [j * 3, h + 64]], [0.86, 0.74, 0.66]) }) }
  // boulders along the terrace edge and in the square, as in photos 01 and 02
  const heap = (p, h, n, o) => rocks(b, p.map(q => at(...q)), h, n, R0, o)
  heap([[4.6, 4.6], [6.5, 6], [8.6, 7.4]], G, 9, { size: [0.8, 2.6], spread: 0.6 }); heap([[25.8, 6.6], [33, 6.6], [42, 8.4], [48, 10]], G, 34, { size: [0.9, 2.3], spread: 1, k: 1 }); heap([[17.6, 3], [27, 3.4], [41, 4.6]], Y, 20, { size: [0.7, 1.9], spread: 0.8, k: 2 }); heap([[32, 13], [35, 13.6]], G, 5, { size: [0.9, 1.9], spread: 0.6 }); heap([[37, 19], [41, 20]], G, 5, { size: [1, 2], spread: 0.5 }); heap([[12, 33], [15, 36], [20, 37]], G, 9, { size: [1.2, 3], spread: 1 }); heap([[53, 12], [58, 18], [63, 25]], G, 20, { size: [1, 2.6], spread: 1.3 }); heap([[-3, 12], [-5, 20]], G, 7, { size: [0.8, 1.8] })
  // black guide pillar, carved stone bin, stone with a plate, lamps on the ground
  { const an = Math.atan2(D[1], D[0]), [x, y] = at(7.6, 1.1); bar(b, 'metal', x, y, Y, 0.62, 0.22, 2.3, an, [0.55, 0.55, 0.55]); const [u, v] = at(33, 14.6); bar(b, 'white', u, v, G, 0.62, 0.62, 1.05, an + 0.3, [0.86, 0.76, 0.6]); bar(b, 'metal', u, v, G + 1.05, 0.7, 0.7, 0.12, an + 0.3); const [e, f] = at(22.3, 1.3); rock(b, e, f, Y + 0.3, 1.5, rng(5), 2); bar(b, 'metal', ...at(22.3, 1.75), Y + 0.75, 0.5, 0.04, 0.3, an, [0.8, 0.7, 0.5]) }
  for (const s of [8.8, 13, 20, 26, 32, 38]) { const [x, y] = at(s, 1.9); potLight(b, x, y, Y, Math.atan2(-O[1], -O[0])) } for (const t of TOWERS) for (let i = 0; i < 5; i++) { const a = (t.nw ? 1.2 : t.sw ? 2.6 : t.s === 3 ? -1.7 : -0.4) + i * 0.75, r = t.r[0] + 1.5; potLight(b, t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, t.sw && a < 4.4 ? Y : G, a + Math.PI) }
  { const [x, y] = at(19, 9.4); flagpole(b, x, y, G, 27.5) }
}
function dots1(b, w, s, h, o) { const q = w.P.at(s); bar(b, 'beam', ...(p => [p[0], -p[2]])(w.F(s, h, o * 0.72)), h, 0.02, 0.1, 0.1, Math.atan2(q[3], q[2]), [0.16, 0.12, 0.1]) }

const PEOPLE = [['thobe_shemagh', 20, 14, 1.2, 'stand'], ['thobe', 21, 14.8, -1.9, 'stand'], ['abaya', 13, 22, 0.4, 'walk'], ['youth', 30, 24, 2.6, 'walk'], ['child', 14, 22.6, 0.4, 'walk'], ['thobe', 18, 5.5, 2, 'stand']]
export default {
  id, name_ar: 'قصر المصمك', name_en: 'Al Masmak fort', ...place(0, 0), height: 19.4, rot: 0,
  sources: ['OpenStreetMap way 1385940120 (ODbL)', 'https://en.wikipedia.org/wiki/Al_Masmak_Palace', 'https://saudipedia.com/en/al-masmak-palace', 'photos_2020s/masmak_dirah/01, 02, 03'],
  replaces: [1385940120], materials: () => mats(id, 'mud', 'stone', 'parts', 'crazy', 'flag'),
  footprint: [at(4.6, 5.4), at(9.5, 8.6), at(12, 10), at(23, 10.6), at(27, 8), at(42, 9.6), at(49, 10.4), at(55, 7), at(56, -2), [2, -31], [33, -17.4], [38, -18.2], [43.6, -13], [42.4, -8.4], [33.8, 28], [33.6, 33.6], [28, 36.2], [23, 33.6], [-29.5, 18.6], [-34.4, 19.2], [-38.6, 14]],
  palms: [[-52, -36, G, 1], [-49, -43, G, 1.1], [-55, -29, G, 0.95], [-44, -50, G, 1.05], [-70, 6, G, 1], [-62, 9, G, 0.9], [-54, 13, G, 1.1], [-22, -40, G, 1], [-14, -41, G, 0.9]], // places guessed from photo 02
  people: PEOPLE.map(([type, s, o, a, act]) => { const [x, y] = at(s, o); return { type, x, y, h: o < 7 ? Y : G, a, act } }), build
}
