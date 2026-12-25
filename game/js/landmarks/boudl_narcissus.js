// Boudl Tower (Narcissus Hotel): cream classical tower with corner piers, dark middle bays, a columned storey, balustrade, drum, dome and spire.
// At night gold all over: the green crown in the 2024 photos is National Day lighting (Kingdom Centre and Al Faisaliah are green in the same photos).
// Night light corrected Dec 2026 with photo olaya_kingdom/10.jpg (2024, night): dim amber stone, strings of lamps up the ribs and the corners, lamp pairs at the balconies.
// Heights measured on photos/01_olaya_kingdom/03 (150 m of tower over 27 m of width). Only the tower: the low hotel next to it is its own building in the map.
import { kit, shaded, face, beam, bx, loft, lid, ball, rod, side, sbox, over } from './_south.js'
const id = 'boudl_narcissus', H = 155, Q = 13.4, WALL = '#d8c79c'
const sq = a => [[a, a], [a, -a], [-a, -a], [-a, a]], circ = (r, n) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * Math.PI * 2) * r, Math.sin(i / n * Math.PI * 2) * r])
export default {
  id, name_ar: 'برج بودل / فندق نارسس', name_en: 'Boudl Tower and Narcissus Hotel', lat: 24.69521, lon: 46.68383, height: H, rot: 0.4418, replaces: [1380326964],
  sources: ['https://www.openstreetmap.org/way/1380326964', 'https://en.wikipedia.org/wiki/Narcissus_Hotel_and_Spa_Riyadh', 'https://commons.wikimedia.org/wiki/File:Narcissus_Hotel_and_Spa_Riyadh_2024.jpeg', 'https://commons.wikimedia.org/wiki/File:Olaya_Street_in_Riyadh.jpg'],
  footprint: [[13.66, 13.55], [-13.75, 13.55], [-13.66, -13.55], [13.75, -13.55]],
  materials: () => ({
    [id + '_wall']: kit.curtain({ bay: 2.9, floor: 4.2, bays: 8, floors: 8, window: 0.42, spandrel: 1.5, wall: WALL, glass: '#2c3742', lit: 0.16, glow: 0.9, litColor: '#ffc98a', vary: 0.2, env: 1.1 }),
    [id + '_stone']: shaded(kit.solid({ color: WALL, rough: 0.75, glow: 0.13, glowColor: '#ffb35c' })),
    [id + '_lamps']: kit.solid({ color: '#e6d9b8', glow: 4, glowColor: '#ffb45a' }),
    [id + '_dark']: kit.solid({ color: '#1d2733', rough: 0.15, metal: 0.8, env: 1.5 }),
  }),
  build(b, lod) {
    const S = b(id + '_stone'), K = S, w = lod ? S : b(id + '_wall'), D = lod ? S : b(id + '_dark'), k = undefined, C = (hex, v = 1) => (lod ? over(WALL, hex) : v), dark = C('#26313c'), wc = lod ? 0.76 : 1 // far away the windows only darken the stone
    const box = (B, T, x0, x1, y0, y1, z0, z1, col = 1, f = 'lruf', uv) => sbox(B, T, x0, x1, y0, y1, z0, z1, col, f, uv || (B === K ? undefined : k)), all = 'lrubf'
    // base storeys, string courses
    const cuts = [[0, 27, Q - 0.5]]; for (const [y0, y1, a] of cuts) loft(w, [[y0, sq(a)], [y1, sq(a)]], { col: wc })
    for (const [y, h, a] of lod ? [[25.5, 2.5, Q + 0.2]] : [[0, 1.4, Q + 0.1], [8.6, 0.9, Q + 0.15], [17, 0.6, Q], [25.6, 0.7, Q + 0.1], [26.3, 0.9, Q + 0.5]]) { loft(S, [[y, sq(a)], [y + h, sq(a)]], { uv: k }); if (!lod) lid(S, sq(a), y + h, 0.95); if (!lod) lid(S, sq(a), y, 0.6, undefined, -1) }
    // shaft: dark recess in the middle of every side, corner piers with stacked windows, five white ribs and an arch
    loft(D, [[27, sq(Q - 1.8)], [96, sq(Q - 1.8)]], { uv: k, col: dark }); for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const x0 = sx > 0 ? 7.1 : -Q, x1 = sx > 0 ? Q : -7.1, z0 = sz > 0 ? 7.1 : -Q, z1 = sz > 0 ? Q : -7.1; bx(w, x0, x1, 27, 96, z0, z1, wc, undefined, 'lrbf') }
    for (let s = 0; s < 4; s++) { const T = side(s), o = T([0, 0, 1]), r = lod ? [0] : [-3.4, -1.7, 0, 1.7, 3.4]; if (lod) box(S, T, -3.4, 3.4, 27, 90, Q - 1.8, Q - 1.1, C('#8f8a78'), 'lrf'); else { for (const x of r) box(S, T, x - 0.28, x + 0.28, 27, x === 0 ? 92 : Math.abs(x) < 2 ? 91 : 89, Q - 1.8, Q - 1.2, 1.08, 'lruf'); for (const x of [-4.6, 4.6]) box(S, T, x - 0.75, x + 0.75, 27, 88, Q - 1.8, Q - 0.7, 1, 'lruf')
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI, e = (i + 1) / 10 * Math.PI; beam(S, T([Math.cos(a) * 4.6, 88 + Math.sin(a) * 4.6, Q - 1.2]), T([Math.cos(e) * 4.6, 88 + Math.sin(e) * 4.6, Q - 1.2]), 1.3, 1.1, o) }
      // hoods, sills and small balconies on the piers
      for (const x of [-10.2, 10.2]) { box(S, T, x - 2.9, x - 2.2, 27, 95, Q, Q + 0.35, 1, 'lruf'); box(S, T, x + 2.2, x + 2.9, 27, 95, Q, Q + 0.35, 1, 'lruf'); for (const y of [40, 53, 66, 79]) { box(S, T, x - 2.7, x + 2.7, y, y + 0.6, Q, Q + 1, 1, 'lrudf'); box(S, T, x - 1.9, x + 1.9, y + 5.4, y + 5.9, Q, Q + 0.7, 1, 'lrudf') } } } }
    // big cornice in three steps
    for (const [y, h, a] of lod ? [[95, 5.5, Q + 0.6]] : [[95, 1.8, Q + 0.2], [96.8, 1.4, Q + 0.8], [98.2, 1.2, Q + 1.4], [99.4, 1.6, Q + 0.3]]) { loft(S, [[y, sq(a)], [y + h, sq(a)]], { uv: k }); lid(S, sq(a), y + h, C(WALL), k); if (!lod) lid(S, sq(a), y, 0.7, undefined, -1) }
    // columned storey, green at night
    loft(D, [[100, sq(9.3)], [116.5, sq(9.3)]], { uv: k, col: dark }); for (let s = 0; s < 4; s++) { const T = side(s); for (const x of lod ? [-6.5, 6.5] : [-7.4, -5.6, -2, 2, 5.6, 7.4]) { const p = T([x, 0, 10.6]); lod ? bx(K, p[0] - 1.1, p[0] + 1.1, 100.5, 116, p[2] - 1.1, p[2] + 1.1, 1, undefined, 'lrbf') : (rod(K, p[0], 101.6, p[2], 0.68, 0.58, 13.6, 10), bx(K, p[0] - 0.9, p[0] + 0.9, 100.8, 101.7, p[2] - 0.9, p[2] + 0.9), bx(K, p[0] - 0.9, p[0] + 0.9, 115, 116, p[2] - 0.9, p[2] + 0.9, 1, undefined, 'lrudbf')) } }
    for (const [x, z] of sq(10.4)) bx(K, x - 1.5, x + 1.5, 100.5, 116, z - 1.5, z + 1.5, 1, undefined, 'lrbf')
    for (const [y, h, a] of lod ? [[116, 6.5, 12.9]] : [[116, 1.6, 12], [117.6, 0.9, 12.8], [118.5, 0.9, 13.4], [119.4, 1, 12.2]]) { loft(K, [[y, sq(a)], [y + h, sq(a)]]); lid(K, sq(a), y + h); if (!lod) lid(K, sq(a), y, 0.7, undefined, -1) }
    if (!lod) for (let s = 0; s < 4; s++) { const T = side(s); box(K, T, -12, 12, 122, 122.5, 11.5, 12.1, 1, 'lrudbf'); for (let i = 0; i <= 26; i++) box(K, T, -12 + i * 0.92 - 0.17, -12 + i * 0.92 + 0.17, 120.4, 122, 11.6, 12, 1, 'lrbf'); for (const x of [-11.7, 0, 11.7]) box(K, T, x - 0.7, x + 0.7, 120.4, 123.4, 11.1, 12.4, 1, all) }
    // drum with dark windows, dome, lantern, spire
    const n = lod ? 10 : 28; loft(lod ? K : D, [[120, circ(8.3, n)], [128.6, circ(8.3, n)]], { col: lod ? 0.5 : 1 }); if (!lod) { for (const [x, z] of circ(8.6, 16)) rod(K, x, 120.4, z, 0.55, 0.5, 7.6, 8); loft(K, [[120.4, circ(9.2, n)], [122.6, circ(9.2, n)]]); lid(K, circ(9.2, n), 122.6) }
    loft(K, [[127.6, circ(9.4, n)], [129, circ(9.7, n)]]); lid(K, circ(9.7, n), 129); ball(K, 0, 129, 0, 8.9, n, lod ? 4 : 10, { from: 0.5, smooth: true, ry: 9.4 })
    for (const [y, h, r0, r1] of lod ? [[137.5, 8.5, 1.5, 1]] : [[137.6, 1, 2.2, 2.2], [138.6, 3.6, 1.35, 1.35], [142.2, 0.7, 2, 1.9], [142.9, 2.4, 1.2, 0.9], [145.3, 0.5, 1.3, 1.3]]) { rod(K, 0, y, 0, r0, r1, h, lod ? 5 : 12); if (!lod) lid(K, circ(r1, 12), y + h) } if (!lod) ball(K, 0, 146.7, 0, 1, 10, 6, { smooth: true }); rod(K, 0, 145.5, 0, 0.22, 0.05, H - 145.5, lod ? 3 : 6, 0.6)
    if (lod) return
    const Y = b(id + '_lamps'), spot = (T, x, y, z, w, h) => { const o = T([0, 0, 1]); face(Y, [[x - w, y, z], [x + w, y, z], [x + w, y + h, z], [x - w, y + h, z]].map(T), o) }
    for (let s = 0; s < 4; s++) { const T = side(s); for (let y = 28; y < 92; y += 1.7) { for (const x of [-3.4, -1.7, 0, 1.7, 3.4]) if (y < 87) spot(T, x, y, Q - 1.16, 0.2, 0.75); for (const x of [-Q + 0.35, Q - 0.35]) spot(T, x, y, Q + 0.06, 0.16, 0.6) } for (const x of [-10.2, 10.2]) for (const y of [41, 54, 67, 80, 92]) for (const e of [-1.5, 1.5]) spot(T, x + e, y, Q + 0.5, 0.42, 1.2); for (let x = -12; x <= 12; x += 2) { spot(T, x, 101.4, 12.5, 0.18, 0.5); spot(T, x, 117, 12.1, 0.18, 0.5) } }
    // street level: tall arches between half columns, a canopy on the east side
    for (let s = 0; s < 4; s++) { const T = side(s), o = T([0, 0, 1]); for (const x of [-9, -3, 3, 9]) { box(D, T, x - 1.7, x + 1.7, 1.4, 5.6, Q - 0.5, Q - 0.42, 1, 'f'); const A = Array.from({ length: 9 }, (_, i) => T([x + Math.cos(i / 8 * Math.PI) * 1.7, 5.6 + Math.sin(i / 8 * Math.PI) * 1.7, Q - 0.42])); for (let i = 0; i < 8; i++) { face(D, [T([x, 5.6, Q - 0.42]), A[i], A[i + 1]], o); beam(S, A[i], A[i + 1], 0.5, 0.5, o) } } for (const x of [-12, -6, 0, 6, 12]) { const p = T([x, 0, Q - 0.2]); rod(S, p[0], 1.4, p[2], 0.6, 0.52, 7.3, 10) } }
    bx(S, Q, Q + 5, 5.6, 6.6, -5, 5, 1, undefined, 'lrudbf'); for (const z of [-4.4, 4.4]) rod(S, Q + 4.3, 0, z, 0.42, 0.38, 5.6, 10)
  },
}
