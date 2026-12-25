// Kingdom Centre, 302.3 m. Local x = the long axis (the opening is seen along y), the road is on the -x side.
// Plan and podium: OpenStreetMap outlines. Opening: measured on photos (edge on the glass starts at 187.5 m, the ridge in the middle at 202.5 m).
import * as M from './_mid.js'
const { lin, lerp, face, walls, lid, slab, cube, pairs, nrm } = M
const H = 302.3, A = 39.6, R = 59.5, B0 = 22.42, YO = 187.5, WO = 34.3, YI = 202.5, WI = 31.3
const zf = x => B0 - (R - Math.sqrt(R * R - x * x)), arc = x => R * Math.asin(x / R) // the broad faces are arcs of a circle
const POD = pairs([96.6, 136.3, 86.7, 119, 71.4, 119.2, 14.5, 20.2, 8.5, 21.7, 6.8, 21.8, 2.4, 22.2, -0.3, 22.4, -7.2, 22.1, -12.9, 21.3, -62.5, 120, -79, 121.1, -87, 138.9, -89.7, 133, -99.9, 127.8, -108.2, 120.5, -114.7, 111.7, -118.9, 101.3, -120.5, 89.7, -119.6, 78.6, -115.8, 67.1, -120, 59.2, -125.8, 62.1, -131.8, 47, -135.5, 34.6, -138.1, 19.1, -139.1, 1.5, -138.1, -13.7, -134.7, -32.8, -129.6, -50.1, -123.2, -47.1, -121.3, -53.8, -123.7, -61.1, -126.4, -69.1, -125.5, -84, -120.1, -98.1, -113, -109.7, -99.6, -120.3, -96, -132.4, -85.7, -113.8, -70.2, -115.2, -14.7, -20.3, -12.1, -21, -6.8, -21.7, -1.9, -22.4, 0.2, -22.4, 1.6, -22.3, 6.9, -22.2, 7.2, -22.1, 13.7, -21.1, 15.8, -20.5, 65, -119.5, 82.5, -120.3, 89.5, -137.5, 110.7, -83.7, 110.5, -20, 115.6, -15, 132.2, -25.9, 136.3, -18.2, 139.2, -10.3, 140.7, -0.7, 140.5, 1.6, 140.1, 8.4, 138, 18.2, 132.8, 27.6, 115.6, 14, 111.8, 17.4, 112.8, 84.2])
// the two malls: the podium outline cut along the sides of the tower
const EAST = [...POD.slice(0, 4), [30, 13.4], [38, 8], [38, -8], [30, -13.4], ...POD.slice(49)], WEST = [...POD.slice(9, 41), [-30, -13.4], [-38, -8], [-38, 8], [-30, 13.4]]
const WHITE = lin('#eef0ef'), GREY = lin('#8d9193'), DARK = lin('#33373a'), STONE = lin('#cdbfa6'), STONE2 = lin('#b3a58d'), ROOF = lin('#4b4d4d')

function tower(g, w, s0, lod) {
  const NX = lod ? 14 : 48, NU = lod ? 12 : 60, NC = lod ? 3 : 10
  const n = (x, s) => [x / R, 0, -s * Math.sqrt(1 - (x / R) ** 2)], P = (x, y, s) => [x, y, -s * zf(x)], uv = (x, y, s) => [-s * arc(x) + 60, y]
  for (const s of [1, -1]) {
    // below the opening
    const rows = lod ? [0, YO] : [0, 40, 80, 120, 155, YO]
    for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < NX; i++) { const a = lerp(-A, A, i / NX), c = lerp(-A, A, (i + 1) / NX), y0 = rows[j], y1 = rows[j + 1]; face(g, [P(a, y0, s), P(c, y0, s), P(c, y1, s), P(a, y1, s)], [n(a, s), n(c, s), n(c, s), n(a, s)], [uv(a, y0, s), uv(c, y0, s), uv(c, y1, s), uv(a, y1, s)]) }
    // the two horns, cut by the curve x = WO u, y = YO + (H - YO) u^2
    for (const e of [1, -1]) for (let k = 0; k < NU; k++) {
      const u0 = k / NU, u1 = (k + 1) / NU, y0 = YO + (H - YO) * u0 * u0, y1 = YO + (H - YO) * u1 * u1, X = (u, i) => e * lerp(WO * u, A, i / NC)
      for (let i = 0; i < NC; i++) { const q = [X(u0, i), X(u0, i + 1), X(u1, i + 1), X(u1, i)], h = [y0, y0, y1, y1]; face(g, q.map((x, m) => P(x, h[m], s)), q.map(x => n(x, s)), q.map((x, m) => uv(x, h[m], s))) }
      // white bevel from the glass edge to the ridge in the middle of the depth
      const o = u => P(e * WO * u, YO + (H - YO) * u * u, s), r = u => [e * WI * u, YI + (H - YI) * u ** (1 / 0.6), 0], N = u => { const v = Math.min(0.995, Math.max(0.004, u)), d = 0.004, a = o(v), t = o(v + d).map((q, i) => q - a[i]), c = r(v).map((q, i) => q - a[i]); let m = nrm([t[1] * c[2] - t[2] * c[1], t[2] * c[0] - t[0] * c[2], t[0] * c[1] - t[1] * c[0]]); return m[1] < 0 ? m.map(q => -q) : m }
      const L = u => WO * u * 1.2 + (H - YO) * u * u, n0 = N(u0), n1 = N(u1), nk = lod ? 1 : 3, bow = t => Math.sin(t * Math.PI) * 0.7
      for (let j = 0; j < nk; j++) { const t0 = j / nk, t1 = (j + 1) / nk, m = (u, t, q) => { const a = o(u), c = r(u); return a.map((v, i) => lerp(v, c[i], t) + q[i] * bow(t)) }; face(w, [m(u0, t0, n0), m(u1, t0, n1), m(u1, t1, n1), m(u0, t1, n0)], [n0, n1, n1, n0], [[L(u0), t0 * 24], [L(u1), t0 * 24], [L(u1), t1 * 24], [L(u0), t1 * 24]], WHITE) }
    }
  }
  // narrow ends: a glass slot between two white edges, the tops of the horns
  for (const e of [1, -1]) {
    const x = e * (A - 1.4), z = 7.33; face(g, [[x, 0, z], [x, 0, -z], [x, H, -z], [x, H, z]], [e, 0, 0], [[0, 0], [2 * z, 0], [2 * z, H], [0, H]], 0.55)
    for (const s of [1, -1]) { if (lod) continue; s0.box(e * (A - 0.55), 0, s * (z - 0.1), 1.9, H - 0.1, 0.75, 0, WHITE, 0, 31); for (const y of [92, 137, 171, 214, 258]) s0.box(e * (A - 1.2), y, s * 3.6, 0.5, 3.4, 2.2, 0, DARK, 0, 63) }
    const top = []; for (let i = 0; i <= 6; i++) { const q = lerp(WO, A, i / 6); top.push([e * q, zf(q)]) } lid(w, [...top, ...top.map(p => [p[0], -p[1]]).reverse()], H, true, GREY)
  }
  // the sky bridge: an hourglass on plan, faces leaning in towards the bottom, a dark band of windows, an arched underside
  const NB = lod ? 8 : 32, ze = x => 6.9 + 4.7 * (x / WO) ** 2, k = x => (x / 31) ** 2, at = (x, d, s) => [x, H - d, -s * (ze(x) - (d / 10) * 3)]
  const lines = [() => 0, x => 4 + 3 * k(x), x => 7 + 2.5 * k(x), x => 10 + 2.7 * k(x)]
  for (let i = 0; i < NB; i++) {
    const a = lerp(-WO, WO, i / NB), c = lerp(-WO, WO, (i + 1) / NB)
    for (const s of [1, -1]) for (let j = 0; j < 3; j++) { const d = lines[j], f = lines[j + 1], q = [at(a, f(a), s), at(c, f(c), s), at(c, d(c), s), at(a, d(a), s)], N = nrm([0, -0.28, -s]); if (j === 1) face(lod ? w : g, q, N, lod ? null : [[a + 40, 0.3], [c + 40, 0.3], [c + 40, 4.7], [a + 40, 4.7]], lod ? [0.02, 0.03, 0.035] : 0.34); else face(w, q, N, [[a + 40, f(a)], [c + 40, f(c)], [c + 40, d(c)], [a + 40, d(a)]], WHITE) }
    const lo = lines[3]; face(w, [at(a, lo(a), 1), at(c, lo(c), 1), at(c, lo(c), -1), at(a, lo(a), -1)], [0, -1, 0], [[a, 0], [c, 0], [c, 12], [a, 12]], WHITE); face(w, [at(a, 0, 1), at(c, 0, 1), at(c, 0, -1), at(a, 0, -1)], [0, 1, 0], null, GREY)
  }
}

function mall(b, ring, e, lod) {
  const s = b('kingdom_centre_base'), g = b('kingdom_centre_mall'), l = b('kingdom_centre_lamps'), far = (i, p, q) => Math.max(Math.abs(p[0]), Math.abs(q[0])) < 40 // sides hidden behind the tower
  const o = M.grow(ring, 0.5), brim = M.grow(ring, 3.2)
  walls(s, o, 0, 1.1, { flat: true, col: STONE2, skip: far }); walls(g, ring, 1.1, 15.2, { skip: far })
  for (const y of [5.2, 9.6]) { walls(s, o, y, y + 0.55, { flat: true, col: STONE, skip: far }); lid(s, o, y + 0.55, true, STONE); lid(s, o, y, false, STONE2) }
  // stone piers every 9 m
  const r = M.ccw(ring); r.forEach((p, i) => { const q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (far(i, p, q)) return; const n = Math.max(1, Math.round(L / 9)), a = Math.atan2(q[1] - p[1], q[0] - p[0]); for (let k = 0; k < n; k++) cube(s, lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n), 0, 1.3, 15.2, 1.5, STONE, a, 15) })
  // eaves and roof
  walls(s, brim, 15.2, 16.3, { flat: true, col: ROOF }); lid(s, brim, 15.2, false, STONE2); lid(s, brim, 16.3, true, ROOF); walls(l, M.grow(ring, 2.6), 15.02, 15.16, { flat: true, skip: far })
  // the raised curved roof over the outer side, on slim posts
  const T0 = 0.62, N = 26, top = [], P = (t, q, y) => { const a = lerp(-T0, T0, t), c = lerp(96, 146, q), k = Math.cos(a * 1.25); return [e * c * Math.cos(a), y, -c * Math.sin(a) * 1.02] }, hy = (t, q) => 18.2 + 6.4 * q * q + 2.2 * Math.sin(t * Math.PI)
  for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const f = (a, c, d = 0) => { const p = P(a / N, c / 4, 0); p[1] = hy(a / N, c / 4) + d; return p }, up = nrm([-e * 0.12, 1, 0]); face(s, [f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)], up, null, ROOF); face(s, [f(i, j, -0.9), f(i + 1, j, -0.9), f(i + 1, j + 1, -0.9), f(i, j + 1, -0.9)], up.map(v => -v), null, STONE)
    if (j === 3) face(s, [f(i, 4, -0.9), f(i + 1, 4, -0.9), f(i + 1, 4), f(i, 4)], [e, 0, 0], null, STONE); if (j === 0) face(s, [f(i, 0, -0.9), f(i + 1, 0, -0.9), f(i + 1, 0), f(i, 0)], [-e, 0, 0], null, STONE) }
  for (const t of [0, 1]) for (let j = 0; j < 4; j++) { const f = (c, d) => { const p = P(t, c / 4, 0); p[1] = hy(t, c / 4) + d; return p }; face(s, [f(j, -0.9), f(j + 1, -0.9), f(j + 1, 0), f(j, 0)], [0, 0, t ? -1 : 1], null, STONE) }
  for (let i = 1; i < N; i += 2) { const p = P(i / N, 0.72, 0), q = P(i / N, 0.2, 0); s.cyl(p[0], 16.2, p[2], 0.28, 0.28, hy(i / N, 0.72) - 16.8, 6, WHITE, false); s.cyl(q[0], 16.2, q[2], 0.28, 0.28, hy(i / N, 0.2) - 16.8, 6, WHITE, false) }
  walls(g, Array.from({ length: 13 }, (_, i) => { const p = P(i / 12, 0.45, 0); return [p[0], -p[2]] }).concat(Array.from({ length: 13 }, (_, i) => { const p = P(1 - i / 12, 0.1, 0); return [p[0], -p[2]] })), 16.3, 19.3, { u0: 3 })
}

function porch(b, s) { // entrance canopy between the malls, on both broad sides
  const w = b('kingdom_centre_base'), l = b('kingdom_centre_lamps'), y = s * 33, ring = M.ccw([[-15, s * 21.2], [15, s * 21.2], [17, s * 30], [11, s * 36], [-11, s * 36], [-17, s * 30]])
  slab(w, ring, 7.4, 8.1, WHITE); walls(w, M.grow(ring, -1.2), 8.1, 8.7, { flat: true, col: GREY }); lid(w, M.grow(ring, -1.2), 8.7, true, GREY); for (const x of [-12.5, -4.5, 4.5, 12.5]) { w.cyl(x, 0, -y, 0.42, 0.42, 7.4, 12, WHITE, false); w.cyl(x, 0, -s * 25, 0.42, 0.42, 7.4, 12, WHITE, false) }
  for (const x of [-9, -3, 3, 9]) for (const q of [26, 32]) cube(l, x, s * q, 7.3, 0.9, 0.12, 0.9, 1, 0, 32)
  w.box(0, 0, -s * 23.4, 26, 4.6, 3, 0, DARK, 0, 15); for (let i = -6; i <= 6; i++) w.box(i * 2, 0, -s * 24.95, 0.14, 4.6, 0.14, 0, GREY, 0, 15); w.box(0, 4.6, -s * 23.4, 27, 0.4, 4, 0, WHITE, 0)
  for (const x of [-13.5, 13.5]) for (const q of [31, 28]) { w.box(x, 8.1, -s * q, 0.1, 9, 0.1, 0, GREY, 0, 15) }
}

export default {
  id: 'kingdom_centre', name_ar: 'برج المملكة', name_en: 'Kingdom Centre', lat: 24.71135, lon: 46.67441, height: H, rot: 0.465, replaces: [264745917, 264745922, 264745924, 264745925, 984443070],
  sources: ['https://www.openstreetmap.org/way/264745922', 'https://www.openstreetmap.org/way/264745917', 'https://en.wikipedia.org/wiki/Kingdom_Centre', 'https://commons.wikimedia.org/wiki/File:Kingdom_Centre,_Feb2009.jpg'],
  footprint: POD,
  materials: () => ({
    kingdom_centre_glass: M.mirror({ pane: 2.5, office: [5, 5], lit: 0.34, litTop: 0.02, top: 185, glow: 0.95, warm: 0.4 }),
    kingdom_centre_rim: M.cladding({ color: '#ffffff', size: [2.5, 2.4], joint: 0.3, vary: 0.03, rough: 0.45, metal: 0.15, glow: 1.15, glowColor: '#0086ff', double: true, wash: 24 }), // blue as in the photos of 2018 and 2026; the real colour changes with the occasion
    kingdom_centre_base: M.kit.solid({ color: '#ffffff', rough: 0.7 }), kingdom_centre_mall: M.curtain({ bay: 1.8, floor: 4.4, glass: '#2c3a42', frame: '#8f9699', mullion: 0.07, spandrel: 0.7, lit: 0.45, glow: 0.9, seed: 5, env: 1.4 }),
    kingdom_centre_lamps: M.kit.solid({ color: '#f4efe4', glow: 3, glowColor: '#ffe3b8' }),
  }),
  build(b, lod) {
    tower(b('kingdom_centre_glass'), b('kingdom_centre_rim'), lod ? null : b('kingdom_centre_base'), lod)
    if (lod) { const DIM = STONE.map(v => v * 0.55); for (const r of [EAST, WEST]) { const q = r.filter((p, i) => i % 3 === 0 || Math.abs(p[0]) < 40); const g = b('kingdom_centre_glass'); walls(g, q, 0, 16, { flat: true, col: DIM }); lid(g, q, 16, true, ROOF) } return }
    mall(b, EAST, 1, lod); mall(b, WEST, -1, lod); porch(b, 1); porch(b, -1)
  },
}
