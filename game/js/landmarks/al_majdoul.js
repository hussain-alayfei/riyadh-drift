// Al Majdoul Tower, 244 m: a square that turns about 140 degrees on its way up. Measured on photos: 0.6 degrees a metre, clockwise seen from above,
// (photos king_fahd_road/06 April 2025, 03 and 04 dusk 2025/2026: blue-white line of light on every floor edge, warm dots up the corners, few lit windows, grey louvres)
// always the same size; the map outline fits the TOP of the tower, so the foot is turned back from there. Road on the +y side.
import * as M from './_mid.js'
const { lin, face, nrm, walls, lid, slab, cube, pairs } = M
const H = 244, TOP = 236, NF = 52, F = TOP / NF, TURN = (141 * Math.PI) / 180, G = 18, E = 19, R0 = 16.6
const WHITE = lin('#dfe3e4'), RIB = lin('#a9adae'), LOUVRE = lin('#83878a'), STONE = lin('#c4b8a4'), ROOF = lin('#7d7c78')
const at = (side, u, d, y) => { const a = side * (Math.PI / 2) + TURN * (y / TOP - 1), c = Math.cos(a), s = Math.sin(a); return [d * c - u * s, y, d * s + u * c] } // u along the face, d out from the axis
const nor = (side, u, d, y) => { const p = at(side, u - 0.5, d, y), q = at(side, u + 0.5, d, y), r = at(side, u, d, y + 0.5), s = at(side, u, d, y - 0.5), a = q.map((v, i) => v - p[i]), b = r.map((v, i) => v - s[i]), n = nrm([a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]), o = at(side, 0, 1, y); return n[0] * o[0] + n[2] * o[2] < 0 ? n.map(v => -v) : n }
const POD = pairs([-27.6, 23.7, -22.5, 5.8, -7.4, -17.7, 3.3, -29.9, 8.9, -26.7, 18.8, -36.6, 30.2, -54.7, 39.2, -48.2, 46.9, -62, 71.8, -37.1, 55.3, -30.2, 63, -21.6, 55.9, -18, 50.2, -24.9, 34.3, -8.9, 5.1, 25, -22.3, 31.9])
const foot = d => [0, 1, 2, 3].map(s => { const p = at(s, d, d, 0); return [p[0], -p[2]] })
export default {
  id: 'al_majdoul', name_ar: 'برج المجدول', name_en: 'Al Majdoul Tower', lat: 24.73912, lon: 46.65923, height: H, rot: 1.2133, replaces: [1305968730, 1318599753],
  sources: ['https://www.openstreetmap.org/way/1305968730', 'https://en.wikipedia.org/wiki/Al-Majdoul_Tower', 'https://commons.wikimedia.org/wiki/File:Majdoul_Tower_Riyadh%2C_2023.jpg'],
  footprint: pairs([-27.6, 23.7, -25.7, 17.3, -26.7, -2.7, -13.5, -18.3, 2.8, -29.3, 3.3, -29.9, 8.9, -26.7, 18.8, -36.6, 30.2, -54.7, 39.2, -48.2, 46.9, -62, 71.8, -37.1, 55.3, -30.2, 63, -21.6, 55.9, -18, 50.2, -24.9, 34.3, -8.9, 20.4, 7.1, 5.1, 25, 2, 27, -22.3, 31.9]),
  materials: () => ({
    al_majdoul_glass: M.curtain({ bay: 1.5, floor: F, glass: '#8b9ea9', spandrelColor: '#62747f', frame: '#e3e7ea', mullion: 0.04, transom: 0.5, spandrel: 0.7, lit: 0.13, glow: 0.8, litColor: '#ffe6bd', seed: 11, rough: 0.14, env: 1.7 }),
    al_majdoul_trim: M.kit.solid({ color: '#ffffff', rough: 0.45, metal: 0.25 }), al_majdoul_glow: M.kit.solid({ color: '#dfe3e4', rough: 0.45, metal: 0.2, glow: 5, glowColor: '#b9d2ff' }), al_majdoul_dots: M.kit.solid({ color: '#c9ccca', glow: 6, glowColor: '#ffdf9a' }),
  }),
  build(b, lod) {
    const g = b('al_majdoul_glass'), l = b('al_majdoul_glow'), K = lod ? 1 : 3, step = lod ? 2 : 1, uv = (u, y) => [u + 30, y]
    for (let s = 0; s < 4; s++) for (let f = 0; f < NF; f += step) { // glass, floor by floor
      const y0 = f * F, y1 = (f + step) * F, dull = !lod && (f === 21 || f === 22 || f >= NF - 2)
      for (let k = 0; k < K; k++) { const a = -R0 + (2 * R0 * k) / K, c = a + (2 * R0) / K, P = [at(s, a, G, y0), at(s, c, G, y0), at(s, c, G, y1), at(s, a, G, y1)], N = [nor(s, a, G, y0), nor(s, c, G, y0), nor(s, c, G, y1), nor(s, a, G, y1)]; dull ? face(b('al_majdoul_trim'), P, N, null, LOUVRE) : face(g, P, N, [uv(a, y0), uv(c, y0), uv(c, y1), uv(a, y1)]) }
    }
    for (let s = 0; s < 4; s++) for (let f = 1; f <= NF; f++) { // the white sunshade of every floor
      const y = f * F, h = 0.5, D = G + 0.85, P = (u, d, v) => at(s, u, d, v), a = -R0, c = R0, n = nor(s, 0, D, y); face(l, [P(a, D, y - h), P(c, D, y - h), P(c, D, y), P(a, D, y)], n); if (lod) continue
      const t = b('al_majdoul_trim'); face(t, [P(a, G, y), P(c, G, y), P(c, D, y), P(a, D, y)], [0, 1, 0], null, WHITE); face(t, [P(a, G, y - h), P(c, G, y - h), P(c, D, y - h), P(a, D, y - h)], [0, -1, 0], null, RIB)
    }
    // corner ribbons: two light ribs with a darker bevel between them
    const S = [[R0, G], [R0, E], [E - 1.15, E]], n = lod ? 26 : 78, w = lod ? g : b('al_majdoul_trim')
    for (let s = 0; s < 4; s++) for (let i = 0; i < n; i++) {
      const y0 = (TOP * i) / n, y1 = (TOP * (i + 1)) / n, sec = lod ? [[R0, E - 0.4], null] : [...S, null], pt = (j, y) => { const L = sec.length - 1; return j < L ? at(s, sec[j][0], sec[j][1], y) : at(s + 1, -sec[2 * L - 1 - j][0], sec[2 * L - 1 - j][1], y) }, m = 2 * (sec.length - 1)
      for (let j = 0; j + 1 < m; j++) { const P = [pt(j, y0), pt(j + 1, y0), pt(j + 1, y1), pt(j, y1)], o = at(s + 0.5, 0, 1, y0), u = P[1].map((v, k) => v - P[0][k]), v = P[3].map((q, k) => q - P[0][k]); let N = nrm([u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]); if (N[0] * o[0] + N[2] * o[2] < -0.01) N = N.map(q => -q); else if (Math.abs(N[0] * o[0] + N[2] * o[2]) < 0.2 && j !== 2) { const side = at(s + (j < 2 ? 0 : 1), j < 2 ? -1 : 1, 0, y0); if (N[0] * side[0] + N[2] * side[2] < 0) N = N.map(q => -q) } face(w, P, N, null, lod ? 1.05 : j === 2 ? RIB : WHITE) }
    }
    // crown: open parapet, roof, round glass plant room
    const top = [0, 1, 2, 3].map(s => { const p = at(s, G, G, TOP); return [p[0], -p[2]] }), r = lod ? g : b('al_majdoul_trim'); lid(r, top, TOP - 1.2, true, ROOF); walls(g, M.oval(8.6, 8.6, lod ? 10 : 28), TOP - 1.2, H - 0.7, { smooth: true }); lid(r, M.oval(8.6, 8.6, lod ? 10 : 28), H - 0.7, true, ROOF)
    if (lod) { walls(g, POD, 0, 9, { flat: true, col: STONE }); lid(g, POD, 9, true, ROOF); return }
    const t = b('al_majdoul_trim'), d = b('al_majdoul_dots')
    walls(t, top, TOP - 1.2, TOP, { flat: true, col: WHITE }); walls(t, top, TOP - 1.2, TOP, { flat: true, col: RIB, inside: true }); slab(t, M.oval(9.1, 9.1, 28), H - 0.7, H, WHITE, { smooth: true })
    for (const s of [0, 2]) { const p = at(s, G - 4, G - 4, TOP), q = at(s, G + 1.5, G + 1.5, TOP); M.bar(t, [p[0], TOP - 1, p[2]], [p[0], TOP + 5, p[2]], 1, 1, WHITE); M.bar(t, [p[0], TOP + 4.6, p[2]], [q[0], TOP + 5.6, q[2]], 0.7, 0.8, WHITE, true) } // window cleaning cranes
    for (let s = 0; s < 4; s++) for (let f = 1; f <= NF; f++) for (const e of [-1, 1]) { const y = f * F - 2, o = at(s + (e < 0 ? 0 : 1), e < 0 ? R0 + 0.7 : -R0 - 0.7, E + 0.06, y), q = nor(s + (e < 0 ? 0 : 1), 0, E, y), k = [-q[2], 0, q[0]]; face(d, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [o[0] + k[0] * i * 0.24, y + j * 0.24, o[2] + k[2] * i * 0.24]), [q[0], 0, q[2]]) }
    // foot: tall lobby, podium, curved canopy towards the road
    walls(t, POD, 0, 0.9, { flat: true, col: STONE.map(v => v * 0.7) }); walls(g, M.grow(POD, -0.4), 0.9, 7.4); walls(t, M.grow(POD, 0.3), 7.4, 9.4, { flat: true, col: STONE }); lid(t, M.grow(POD, 0.3), 7.4, false, STONE); lid(t, M.grow(POD, 0.3), 9.4, true, ROOF)
    const pr = M.ccw(POD); pr.forEach((p, i) => { const q = pr[(i + 1) % pr.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.max(1, Math.round(L / 6)), a = Math.atan2(q[1] - p[1], q[0] - p[0]); for (let j = 0; j < k; j++) cube(t, p[0] + ((q[0] - p[0]) * j) / k, p[1] + ((q[1] - p[1]) * j) / k, 0, 0.8, 7.4, 0.9, STONE, a, 15) })
    const N = 18, c = (i, q) => { const a = Math.PI * (0.12 + (0.76 * i) / N), R = 15 + 12 * q; return [R * Math.cos(a) - 6, 6 + 4.4 * Math.sin(Math.PI * (i / N)) - q * 0.8, -(R * Math.sin(a) + 14)] } // canopy
    for (let i = 0; i < N; i++) { face(t, [c(i, 0), c(i + 1, 0), c(i + 1, 1), c(i, 1)], [0, 1, 0], null, WHITE); const k = [c(i, 0), c(i + 1, 0), c(i + 1, 1), c(i, 1)].map(p => [p[0], p[1] - 0.45, p[2]]); face(t, k, [0, -1, 0], null, RIB); face(t, [k[3], k[2], c(i + 1, 1), c(i, 1)], [0, 0, -1], null, WHITE); if (i % 3 === 0) M.bar(t, [c(i, 0.5)[0], 0, c(i, 0.5)[2]], c(i, 0.5), 0.45, 0.45, WHITE); if (i % 2) { const p = c(i, 0.6); d.box(p[0], p[1] - 0.6, p[2], 0.5, 0.12, 0.5, 0, 1, 0, 32) } }
    M.dots(d, [-20, 31.9], [3, 25.8], 7.2, 5, 0.35)
  },
}
void foot
