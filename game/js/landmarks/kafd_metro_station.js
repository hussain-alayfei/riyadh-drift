// KAFD metro station (Lines 1, 4, 6; Zaha Hadid Architects, open since December 2024): a long white shell of three rows of waves a side, lens-shaped lattices under thick
// round lips, glass arches at the ground, a big round mouth at both ends. Line 1 runs through on the upper level, Lines 4 and 6 end on the lower one.
// PUBLISHED  up to 45 m wide, viaduct of Lines 4 and 6 26 m wide with one platform between the tracks, six platforms on four levels (RIBAJ, Dezeen).
// MEASURED   outline 209 x 40 m (OpenStreetMap); levels from the architects' cut-away with a person as the scale: Lines 4 and 6 rail 7.3 m, Line 1 rail 19 m, roof about 31 m;
//            ridge 32 to 33 m from a photo whose camera was solved from two towers of known height (before: 24 m, too low); waves of 52.2 m, sizes of the lenses from straight photos.
// GUESSED    depth of the lattice (1 m), how far the waves bulge, inside of the halls, the end walls. +- 1.5 m on all heights.
// x runs along the building to the south-south-east, y (= -z) across to King Fahd Road.
import { KIND as M, quad, box, metroMaterial } from './_metro.js'
const L = 104.4, PER = 52.2, TAU = Math.PI * 2, cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), sm = t => { t = cl(t); return t * t * (3 - 2 * t) }, mix = (a, b, f) => a + (b - a) * f
const WIDE = [[0, 17.4], [4, 18.0], [9, 18.7], [14, 18.6], [18, 17.9], [21, 16.6], [25, 14.6], [28, 12.4], [31, 9.6], [32.6, 8.2]], half = h => { let i = 1; while (i < WIDE.length - 1 && WIDE[i][0] < h) i++; const a = WIDE[i - 1], b = WIDE[i]; return mix(a[1], b[1], (h - a[0]) / (b[0] - a[0])) }
const wide = h => (half(h - 1.2) + half(h) * 2 + half(h + 1.2)) / 4, fade = u => sm((Math.abs(u) - 87) / 12), CREAM = [0.76, 0.70, 0.585], SHADE = [0.60, 0.55, 0.45]
/** heights of the borders from the ground to the ridge at u: ground, arch, lens 1, lip 1, lens 2, lip 2, lens 3, lip 3, ridge */
function edges(u) {
  const c = Math.cos((u / PER) * TAU), d = Math.abs(((u / PER + 1000) % 1) - 0.5) * PER, arch = d < 13.6 ? 6.4 * (1 - (d / 13.6) ** 2) ** 0.8 * (1 - fade(u)) : 0, open = 1 - fade(u), shut = Math.abs(u) < 1.5 * PER ? open : 0 // three lenses in rows 1 and 3, four in row 2; d: from the middle of the nearest arch
  const c1 = 18.3 + 2.7 * c, c2 = 25.65 - 2.35 * c, c3 = 30.5 + 2.1 * c, b1 = Math.min(12.35 - 4.35 * c, c1 - 0.7), lens = (lo, hi, top, lip, k = shut) => Math.max(lo, Math.min(top - lip, lo + Math.max(0, hi - lo) * k))
  return [0, arch, b1, lens(b1, 16.44 + 2.36 * c, c1, 0.7), c1, lens(c1, 23 - 3.6 * c, c2, 0.9, open), c2, lens(c2, 29 + 2.6 * c, c3, 0.8), c3]
}
/** the skin: half width at height h without lips and lenses; every lens swells out a little */
const base = (h, u) => wide(h) + 1.3 * Math.cos((u / PER) * TAU) * (h > 9 ? Math.cos((Math.PI * (h - 14)) / 8.2) : Math.cos((Math.PI * 5) / 8.2) * cl(h / 9) ** 2) * (1 - fade(u))
/** towards both ends the skin turns into a round tunnel: tt = share of the way from the ground to the axis */
const ROUND = tt => { const a = (tt * Math.PI) / 2; return [27.8 * Math.sin(a) ** 0.78, 18.1 * Math.max(0, Math.cos(a)) ** 0.52] }, squeeze = (u, h, v, roof = -1) => { const e = sm((Math.abs(u) - 76) / 26); if (e === 0) return [h, v]; const q = ROUND(roof >= 0 ? 0.74 + 0.26 * roof : 0.74 * cl(h / (30.5 + 2.1 * Math.cos((u / PER) * TAU))) ** 1.12); return [mix(h, q[0], e), mix(v, q[1], e)] }
const lipOut = (u, k) => mix(0.42, 1.15, 0.5 + 0.5 * Math.cos((u / PER) * TAU) * (k % 2 ? 1 : -1)) * (1 - 0.75 * fade(u))
/** a point of band i (0 glass arch, 1 skirt, 2/4/6 lattice, 3/5/7 lip, 8 roof) at f 0..1 from its lower to its upper border: [height, distance from the axis] */
function point(u, i, f, E = edges(u)) {
  if (i === 8) { const v3 = lens(u, 8), v = v3 * (1 - f), ax = 27.7 + 0.9 * Math.cos((u / PER) * TAU); return squeeze(u, mix(E[8], ax, sm(f * 1.15)), v, f) }
  const lo = E[i], hi = E[i + 1], h = mix(lo, hi, f)
  if (i === 0) return squeeze(u, h, base(h, u) - 1.7)
  if (i === 1) return squeeze(u, h, base(h, u) - 0.55 * sm(1 - (h - E[1]) / 2.2) * (E[1] > 0 ? 1 : 0))
  if (i % 2 === 0) { const o = cl((hi - lo) / 3.5); return squeeze(u, h, base(h, u) - o * ((i > 2 ? 0.45 : 0.05) + 0.95 * sm(f * 1.25 - 0.25))) }
  const a = f * Math.PI, r = (hi - lo) / 2, v0 = lens(u, i), v1 = lens(u, i + 1); return squeeze(u, (lo + hi) / 2 - r * Math.cos(a), mix(v0, v1, f) + lipOut(u, (i - 1) / 2) * Math.sin(a) ** 0.8)
}
/** where the skin stands at border i, on the inner side of the lips */
function lens(u, i) { const E = edges(u), h = E[i]; if (i === 8) return base(h, u) - 0.6; if (i % 2) { const o = cl((h - E[i - 1]) / 3.5); return base(h, u) - o * ((i > 3 ? 0.45 : 0.05) + 0.95) } return base(h, u) - (i > 2 ? 0.45 : 0.05) * cl((E[i + 1] - h) / 3.5) }
const at = (u, p, side) => [u, p[0], -side * p[1]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const FINE = [2, 4, 4, 5, 4, 5, 4, 5, 6], ROUGH = [1, 1, 1, 1, 1, 1, 1, 1, 1]
function shell(b, far) {
  const ns = far ? 24 : 128, S = far ? ROUGH : FINE
  for (let i = 0; i < 9; i++) for (const side of [1, -1]) {
    const m = S[i], G = []; for (let k = 0; k <= ns; k++) { const u = -L + (2 * L * k) / ns, E = edges(u), col = []; for (let j = 0; j <= m; j++) { const f = j / m, P = at(u, point(u, i, f, E), side), e = 0.03, U = sub(at(Math.min(L, u + 0.6), point(Math.min(L, u + 0.6), i, f), side), at(Math.max(-L, u - 0.6), point(Math.max(-L, u - 0.6), i, f), side)), g = far && i % 2 && i > 1 ? 0.5 : f, V = sub(at(u, point(u, i, Math.min(1, g + e), E), side), at(u, point(u, i, Math.max(0, g - e), E), side)); let n = Math.hypot(...V) < 1e-4 ? [0, 0.2, -side] : cross(U, V).map(v => -v * side); n = unit(n); if (i === 8 && f > 0.99) n = unit([n[0], Math.abs(n[1]) + 0.3, 0]); col.push([P, n]) } G.push(col) }
    for (let k = 0; k < ns; k++) { const u0 = -L + (2 * L * k) / ns, u1 = -L + (2 * L * (k + 1)) / ns, E0 = edges(u0), E1 = edges(u1), t0 = i === 8 ? 1 : E0[i + 1] - E0[i], t1 = i === 8 ? 1 : E1[i + 1] - E1[i]; if (t0 < 0.02 && t1 < 0.02) continue
      for (let j = 0; j < m; j++) { const A = G[k][j], B = G[k + 1][j], C = G[k + 1][j + 1], D = G[k][j + 1], hv = (E, f) => (i === 8 ? f * 9 : mix(E[i], E[i + 1], f)), lat = i === 2 || i === 4 || i === 6, sky = i === 8
        const kind = i === 0 ? M.glass : lat ? M.lattice : sky ? M.panes : M.shell, uv = (u, E, f) => (lat ? [u, f * 65] : i === 0 ? [u + 200, mix(E[0], E[1], f)] : i % 2 && i > 1 ? [u, 200 + f * 3.1] : i === 8 ? [u, 8 * (1 - f)] : [u, hv(E, f)]), f0 = j / m, f1 = (j + 1) / m
        quad(b, [A[0], B[0], C[0], D[0]], [A[1], B[1], C[1], D[1]], [uv(u0, E0, f0), uv(u1, E1, f0), uv(u1, E1, f1), uv(u0, E0, f1)], kind, i === 0 ? [0.035, 0.045, 0.05] : lat ? SHADE : CREAM) }
    }
    if (i === 0 && !far) for (let k = 0; k < ns; k++) { const u0 = -L + (2 * L * k) / ns, u1 = -L + (2 * L * (k + 1)) / ns, E0 = edges(u0), E1 = edges(u1); if (E0[1] < 0.02 && E1[1] < 0.02) continue; const f = (u, E, i, w) => at(u, point(u, i, w, E), side), n = [0, -0.8, -side * 0.6]; quad(b, [f(u0, E0, 0, 1), f(u1, E1, 0, 1), f(u1, E1, 1, 0), f(u0, E0, 1, 0)], n, [[u0, 0], [u1, 0], [u1, 1.4], [u0, 1.4]], M.shell, CREAM) } // underside of the arch
  }
}
/** the skin turns in at both ends: a round lip around one tall opening, and behind it the lining of the halls */
const RINGS = [[0, 0], [1.5, 0.05], [2.5, 0.2], [2.8, 0.42], [2.3, 0.66], [1.0, 0.86], [-0.8, 0.96], [-4, 1]] // [metres out, how far turned in]. Above the shelf the skin curls in to a round mouth just for Line 1, below it stays open
const turnIn = (h, v, q) => { const k = sm((h - 9.5) / 8), s = 1 - 0.107 * q, low = [11 + (h - 11) * s, v * (1 - 0.066 * q)], up = [h > 19 ? 19 + (h - 19) * (1 - 0.3 * q) : h, v * (1 - 0.4 * q)]; return [mix(low[0], up[0], k), mix(low[1], up[1], k)] }, plainIn = (h, v) => [11 + (h - 11) * 0.893, v * 0.934]
function contour(far) { const p = []; for (let i = 0; i < 9; i++) { if (i === 0) continue; const m = (far ? ROUGH : FINE)[i]; for (let j = 0; j < m; j++) p.push(point(L, i, j / m)) } p.push(point(L, 8, 1)); return [...p.map(q => [q[0], q[1]]), ...p.slice(0, -1).reverse().map(q => [q[0], -q[1]])] }
function ends(b, far) {
  const C = contour(far), n = C.length, R = far ? [RINGS[0], RINGS[3], RINGS[7]] : RINGS, P = (e, k, i) => { const [d, q] = R[k], [h, v] = turnIn(C[i][0], C[i][1], q); return [e * (L + d), h, -v] }
  for (const e of [1, -1]) { let run = 0; for (let i = 0; i < n - 1; i++) { const l = Math.hypot(C[i + 1][0] - C[i][0], C[i + 1][1] - C[i][1]); if (l < 0.01) continue
    for (let k = 0; k < R.length - 1; k++) { const q = [P(e, k, i), P(e, k, i + 1), P(e, k + 1, i + 1), P(e, k + 1, i)], nr = (kk, ii) => { const a = P(e, kk, Math.max(0, ii - 1)), c = P(e, kk, Math.min(n - 1, ii + 1)), f = P(e, Math.max(0, kk - 1), ii), g = P(e, Math.min(R.length - 1, kk + 1), ii); let m = unit(cross(sub(c, a), sub(g, f))); const mid = kk / (R.length - 1), o = [e * Math.sin(mid * Math.PI) + 0.01 * e, (P(e, kk, ii)[1] - 11) * 0.09 * Math.cos(mid * Math.PI), P(e, kk, ii)[2] * 0.09 * Math.cos(mid * Math.PI)]; return m[0] * o[0] + m[1] * o[1] + m[2] * o[2] < 0 ? m.map(v => -v) : m }
      quad(b, q, [nr(k, i), nr(k, i + 1), nr(k + 1, i + 1), nr(k + 1, i)], [[run, 200 + k], [run + l, 200 + k], [run + l, 201 + k], [run, 201 + k]], M.shell, CREAM) } run += l } }
  // the lining: the same outline from mouth to mouth
  const K = R.length - 1, H = (i, c) => { if (Math.abs(c) === 1) return P(1, K, i); const [h, v] = plainIn(C[i][0], C[i][1]); return [0, h, -v] }, cuts = far ? [-1, -0.9, 0.9, 1] : [-1, -0.92, -0.72, -0.4, 0, 0.4, 0.72, 0.92, 1], X = L + R[K][0], step = far ? 2 : 1; for (let i = 0; i + step < n; i += step) for (let c = 0; c < cuts.length - 1; c++) { const a = H(i, cuts[c]), d = H(i + step, cuts[c]), a1 = H(i, cuts[c + 1]), d1 = H(i + step, cuts[c + 1]), x0 = cuts[c] * X, x1 = cuts[c + 1] * X, nn = i => { const p = H(i, 0); return unit([0, (11 - p[1]) * 0.8, -p[2]]) }; quad(b, [[x0, a[1], a[2]], [x1, a1[1], a1[2]], [x1, d1[1], d1[2]], [x0, d[1], d[2]]], [nn(i), nn(i), nn(i + step), nn(i + step)], [[x0, a[1]], [x1, a[1]], [x1, d[1]], [x0, d[1]]], M.hall, CREAM) }
  // floors: the one under Line 1 shows as a thick white shelf in both mouths
  const w = 14.6, top = 16.15, X1 = L - 1.2; box(b, 0, 14.1, 0, 2 * X1, top - 14.1, 2 * w, 0, M.hall, CREAM, 48); for (const e of [1, -1]) { const prof = [[X1, 14.1], [X1 + 0.7, 14.35], [X1 + 0.95, 15.1], [X1 + 0.7, 15.9], [X1, top]]; for (let i = 0; i < 4; i++) { const [a, c] = [prof[i], prof[i + 1]]; quad(b, [[e * a[0], a[1], w + 1], [e * a[0], a[1], -w - 1], [e * c[0], c[1], -w - 1], [e * c[0], c[1], w + 1]], unit([e * (c[1] - a[1]), a[0] - c[0], 0]), [[0, 200 + i], [2 * w, 200 + i], [2 * w, 201 + i], [0, 201 + i]], M.shell, CREAM) } }
  // lower hall: wall under the viaduct of Lines 4 and 6 in the north, a high glass wall in the south
  const g = [0.035, 0.045, 0.05]; quad(b, [[-X1 + 1.5, 0, -17], [-X1 + 1.5, 0, 17], [-X1 + 1.5, 4.5, 17], [-X1 + 1.5, 4.5, -17]], [-1, 0, 0], [[0, 0], [34, 0], [34, 4.5], [0, 4.5]], M.glass, g); quad(b, [[X1 - 1, 0, -17], [X1 - 1, 0, 17], [X1 - 1, 14.2, 17], [X1 - 1, 14.2, -17]], [1, 0, 0], [[0, 0], [34, 0], [34, 14.2], [0, 14.2]], M.glass, g)
}
/** platforms, so that the inside is not empty when one looks through a mouth. Tracks: js/metro.js */
function halls(b) {
  const floor = [0.42, 0.41, 0.39], edge = [0.62, 0.40, 0.04], slab = (u0, u1, y0, y1, z, t) => { box(b, (u0 + u1) / 2, z - t, -(y0 + y1) / 2, u1 - u0, t, y1 - y0, 0, M.plain, floor); for (const y of [y0 + 0.35, y1 - 0.35]) quad(b, [[u0, z + 0.012, -y - 0.1], [u1, z + 0.012, -y - 0.1], [u1, z + 0.012, -y + 0.1], [u0, z + 0.012, -y + 0.1]], [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], M.paint, edge) }
  slab(-52, 52, 4.95, 10.4, 20.1, 1); slab(-52, 52, -8.6, -2.6, 20.1, 1); slab(-62, 22, -1.75, 12.2, 8.4, 1.2); slab(-L + 4, L - 3, -15.5, -5.7, 7.2, 0.6); slab(24, L - 3, -5.7, 16, 7.2, 0.6)
  for (const y of [4.3, -1.9]) for (let u = -48; u <= 48; u += 12) box(b, u, y > 4 ? 21.1 : 21.1, -(y > 4 ? 9.6 : -7.8), 1.6, 0.45, 0.5, 0, M.steel, [0.5, 0.5, 0.5])
  for (let u = -56; u <= 20; u += 9.5) box(b, u, 8.4, -5.2, 0.7, 5.8, 0.7, 0, M.shell, CREAM, 15)
  for (const [y, h, a, c] of [[7.6, 24.2, -50, 50], [-5.6, 24.2, -50, 50], [5.2, 14.0, -90, 20], [-10, 14.0, -90, 90]]) box(b, (a + c) / 2, h - 0.12, -y, c - a, 0.1, 0.5, 0, M.strip, [0.8, 0.8, 0.8], 32) // rows of light
}
/** the waving canopy of the bus stop on the side of King Fahd Road: white bowls on forked posts */
const POSTS = []; for (let u = -44.1; u <= 40; u += 14.7) POSTS.push(u)
function canopy(b, far) {
  const u0 = -51.4, u1 = 44, n = far ? 13 : 78, H = (u, f) => { const c = Math.cos(((u + 44.1) / 14.7) * TAU); return 3.75 - f * (1.05 * c - 0.05) - (1 - f) * 0.15 * c }, V = (u, f) => 18.9 + f * (3.3 + 0.55 * Math.cos(((u + 44.1) / 14.7) * TAU)), tip = u => sm((u - u0) / 5) * sm((u1 - u) / 5), P = (u, f, d = 0) => [u, H(u, f) + d, -mix(18.9, V(u, f), 0.12 + 0.88 * tip(u))], F = far ? [0, 1] : [0, 0.35, 0.7, 1]
  for (let k = 0; k < n; k++) { const a = u0 + ((u1 - u0) * k) / n, c = u0 + ((u1 - u0) * (k + 1)) / n, N = (u, f, s) => { const U = sub(P(u + 0.1, f), P(u - 0.1, f)), W = sub(P(u, Math.min(1, f + 0.05)), P(u, Math.max(0, f - 0.05))), m = unit(cross(U, W)); return m[1] * s < 0 ? m.map(v => -v) : m }
    for (let j = 0; j < F.length - 1; j++) for (const [s, d] of far ? [[1, 0]] : [[1, 0], [-1, -0.16]]) quad(b, [P(a, F[j], d), P(c, F[j], d), P(c, F[j + 1], d), P(a, F[j + 1], d)], [N(a, F[j], s), N(c, F[j], s), N(c, F[j + 1], s), N(a, F[j + 1], s)], [[a, 0], [c, 0], [c, 1], [a, 1]], s > 0 ? M.shell : M.hall, [0.84, 0.81, 0.75]); quad(b, [P(a, 1, -0.16), P(c, 1, -0.16), P(c, 1), P(a, 1)], [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]], M.paint, [0.80, 0.77, 0.70]) }
  if (!far) for (const u of POSTS) for (const s of [-1, 1]) { const A = [u + s * 0.22, 0, -21.1], B = [u + s * 0.32, 1.3, -21.1], D = [u + s * 1.15, 2.75, -21.1]; for (const [p, q, w0, w1] of [[A, B, 0.17, 0.17], [B, D, 0.17, 0.3]]) for (const [n, i] of [[[0, 0, 1], 2], [[0, 0, -1], 2], [[1, 0, 0], 0], [[-1, 0, 0], 0]]) { const o = i === 2 ? n[2] * 0.14 : n[0], f = (p, w, t) => (i === 2 ? [p[0] + t * w, p[1], p[2] + o] : [p[0] + o * w, p[1], p[2] + t * 0.14]); quad(b, [f(p, w0, -1), f(p, w0, 1), f(q, w1, 1), f(q, w1, -1)], n, [[0, 0], [1, 0], [1, 1], [0, 1]], M.paint, [0.80, 0.77, 0.70]) } }
}
const ring = []; for (let k = 0; k <= 16; k++) { const u = -L + (2 * L * k) / 16; ring.push([u, -(edges(u)[1] > 0.5 ? point(u, 0, 0)[1] : point(u, 1, 0)[1])]) } const foot = [...ring, ...ring.map(p => [p[0], -p[1]]).reverse()].map(p => p.map(v => Math.round(v * 100) / 100))
export default {
  id: 'kafd_metro_station', name_ar: 'محطة مترو كافد', name_en: 'KAFD Metro Station', lat: 24.76754, lon: 46.643, height: 32.6, rot: 0, replaces: [380080481],
  sources: ['https://www.openstreetmap.org/way/380080481', 'https://ribaj.com/buildings/king-abdullah-station-riyadh-saudi-arabia-metro-zaha-hadid-architects', 'https://www.archdaily.com/1024201/king-abdullah-financial-district-metro-station-zaha-hadid-architects', 'https://www.zaha-hadid.com/architecture/king-abdullah-financial-district-metro-station/', 'https://commons.wikimedia.org/wiki/File:KAFD_metro_station_2025.jpg', 'https://commons.wikimedia.org/wiki/File:KAFD_12.jpg'],
  footprint: foot, walls: [foot, ...POSTS.map(u => [[u - 0.35, 20.9], [u + 0.35, 20.9], [u + 0.35, 21.3], [u - 0.35, 21.3]])],
  materials: () => ({ kafd_metro_station: metroMaterial() }),
  build(b, lod) { const g = b('kafd_metro_station'), far = lod === 1; shell(g, far); ends(g, far); canopy(g, far); if (!far) halls(g) },
}
