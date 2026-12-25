// The pieces every shop is built from. Pure numbers (runs in the geometry worker): local x along the front, y up, z out to the street, front at z = 0.
import { SIZE, CELL, SIGNS } from './atlas.js'
const { sin, cos, PI, hypot, min, max, abs, exp, round, sqrt } = Math, TAU = PI * 2
export const cellUV = (k, u, v) => { const c = CELL[k]; return [(c[0] + 2 + u * (c[2] - 4)) / SIZE, 1 - (c[1] + 2 + (1 - v) * (c[3] - 4)) / SIZE] }
export const signUV = (k, u, v) => (k < 0 ? [(0.2 + u * 0.6), 1 - (12 * SIGNS.row + 10 + (1 - v) * 12) / SIGNS.h] : [(1 + u * (SIGNS.w - 2)) / SIGNS.w, 1 - (k * SIGNS.row + 1 + (1 - v) * (SIGNS.row - 2)) / SIGNS.h])
/** light inside a room, worked out once for every corner: tubes on the ceiling, dark corners, dark under heavy things */
export function room({ w, d, h, lamps, amb = 0.2, power = 9, tint = [1, 1, 1], under = [] }) {
  const f = (p, n) => {
    let e = amb; for (const l of lamps) { const x = l[0] - p[0], y = l[1] - p[1], z = l[2] - p[2], q = x * x + y * y + z * z, r = sqrt(q) || 1, c = (x * n[0] + y * n[1] + z * n[2]) / r; e += (power / lamps.length) * 3 * max(0, (c + 0.3) / 1.3) / (q + 1.6) }
    const dk = (t, m) => { if (abs(m) < 0.6) e *= 1 - 0.34 * exp(-max(0, t) / 0.35) }; dk(p[1], n[1]); dk(h - p[1], n[1]); dk(w / 2 - abs(p[0]), n[0]); dk(d + p[2], n[2])
    if (n[1] > 0.9 && p[1] < 0.1) for (const u of under) { const a = max(0, abs(p[0] - u[0]) - u[2]), b = max(0, abs(p[2] - u[1]) - u[3]); e *= 1 - u[4] * exp(-hypot(a, b) / 0.3) }
    return min(e, 1.25)
  }; f.tint = tint; return f
}
/** draws into one collector. light(p, n) -> brightness of a corner, or nothing for things that stand in the street */
export function pen(b, light = null, uv = cellUV) {
  const T = light?.tint || [1, 1, 1], put = (p, n, u, c) => { const k = light ? light(p, n) : 1; return b.v(p[0], p[1], p[2], n[0], n[1], n[2], u[0], u[1], c[0] * k * T[0], c[1] * k * T[1], c[2] * k * T[2]) }, W = [1, 1, 1], C = c => (c == null ? W : typeof c === 'number' ? [c, c, c] : c)
  const P = { room: !!light,
    /** four corners, counter-clockwise from the front, lower left first */
    quad(a, q, c, d, n, k = 'plain', col = W, r = [0, 0, 1, 1]) { col = C(col); const s = put(a, n, uv(k, r[0], r[1]), col); put(q, n, uv(k, r[2], r[1]), col); put(c, n, uv(k, r[2], r[3]), col); put(d, n, uv(k, r[0], r[3]), col); b.tri(s, s + 1, s + 2); b.tri(s, s + 2, s + 3) },
    /** a flat piece o + u*U + v*V, cut in nu x nv; the picture repeats every tu x tv metres (0: once over all of it) */
    sheet(o, U, V, n, nu, nv, k, col = W, tu = 0, tv = 0) { const lu = hypot(...U), lv = hypot(...V), at = (u, v) => [o[0] + U[0] * u + V[0] * v, o[1] + U[1] * u + V[1] * v, o[2] + U[2] * u + V[2] * v]; if (tu) nu = max(nu, Math.ceil(lu / tu - 0.01)); if (tv) nv = max(nv, Math.ceil(lv / tv - 0.01))
      const cu = [], cv = []; if (tu) { const m = max(1, round(nu / (lu / tu))); for (let i = 0; i * tu < lu - 1e-3; i++) for (let j = 0; j < m; j++) { const a = (i + j / m) * tu, e = min(lu, (i + (j + 1) / m) * tu); if (e - a > 1e-3) cu.push([a / lu, e / lu, j / m, (e / tu) - i]) } } else for (let i = 0; i < nu; i++) cu.push([i / nu, (i + 1) / nu, i / nu, (i + 1) / nu])
      if (tv) { const m = max(1, round(nv / (lv / tv))); for (let i = 0; i * tv < lv - 1e-3; i++) for (let j = 0; j < m; j++) { const a = (i + j / m) * tv, e = min(lv, (i + (j + 1) / m) * tv); if (e - a > 1e-3) cv.push([a / lv, e / lv, j / m, (e / tv) - i]) } } else for (let i = 0; i < nv; i++) cv.push([i / nv, (i + 1) / nv, i / nv, (i + 1) / nv])
      for (const u of cu) for (const v of cv) P.quad(at(u[0], v[0]), at(u[1], v[0]), at(u[1], v[1]), at(u[0], v[1]), n, k, col, [u[2], v[2], u[3], v[3]]) },
    /** a box on its base centre, turned by a. cells: one name, or { f, b, r, l, u, d } for front, back, right, left, top, underside; skip: sides to leave out */
    box(x, y, z, sx, sy, sz, cells = 'plain', col = W, a = 0, skip = 'd') { const c = cos(a), s = sin(a), X = sx / 2, Z = sz / 2, L = (i, j, k) => [x + i * X * c + k * Z * s, y + j * sy, z - i * X * s + k * Z * c], N = (i, k) => [i * c + k * s, 0, -i * s + k * c], K = q => (typeof cells === 'string' ? cells : cells[q] || cells.o || 'plain'), F = (q, a1, a2, a3, a4, n) => skip.includes(q) || P.quad(a1, a2, a3, a4, n, K(q), Array.isArray(col) || typeof col === 'number' ? col : col[q] || col.o)
      F('f', L(-1, 0, 1), L(1, 0, 1), L(1, 1, 1), L(-1, 1, 1), N(0, 1)); F('b', L(1, 0, -1), L(-1, 0, -1), L(-1, 1, -1), L(1, 1, -1), N(0, -1)); F('r', L(1, 0, 1), L(1, 0, -1), L(1, 1, -1), L(1, 1, 1), N(1, 0)); F('l', L(-1, 0, -1), L(-1, 0, 1), L(-1, 1, 1), L(-1, 1, -1), N(-1, 0)); F('u', L(-1, 1, 1), L(1, 1, 1), L(1, 1, -1), L(-1, 1, -1), [0, 1, 0]); F('d', L(-1, 0, -1), L(1, 0, -1), L(1, 0, 1), L(-1, 0, 1), [0, -1, 0]) },
    /** turned shape around axis A (default up) at o. prof: [radius, along, v]; f: how many times the picture goes round; arc: part of the circle, from angle a0 */
    lathe(o, prof, seg, k = 'plain', col = W, { A = [0, 1, 0], f = 1, arc = TAU, a0 = 0 } = {}) { col = C(col); const h = abs(A[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], U = [A[1] * h[2] - A[2] * h[1], A[2] * h[0] - A[0] * h[2], A[0] * h[1] - A[1] * h[0]], V = [A[1] * U[2] - A[2] * U[1], A[2] * U[0] - A[0] * U[2], A[0] * U[1] - A[1] * U[0]]
      for (let i = 0; i + 1 < prof.length; i++) { const [r0, y0, v0] = prof[i], [r1, y1, v1] = prof[i + 1], dr = r1 - r0, dy = y1 - y0, l = hypot(dr, dy) || 1, nr = dy / l, ny = -dr / l; let s = -1; for (let j = 0; j <= seg; j++) { const t = a0 + (j / seg) * arc, c = cos(t), e = sin(t), D = [U[0] * c + V[0] * e, U[1] * c + V[1] * e, U[2] * c + V[2] * e], n = [D[0] * nr + A[0] * ny, D[1] * nr + A[1] * ny, D[2] * nr + A[2] * ny], g = (j / seg) * f, u = g - Math.floor(g - (j === seg || (g % 1 === 0 && j) ? 1e-6 : 0)), q = m => [o[0] + D[0] * m[0] + A[0] * m[1], o[1] + D[1] * m[0] + A[1] * m[1], o[2] + D[2] * m[0] + A[2] * m[1]], p = put(q([r0, y0]), n, uv(k, u, v0 ?? 0), col); put(q([r1, y1]), n, uv(k, u, v1 ?? 1), col); if (s < 0) s = p }
        for (let j = 0; j < seg; j++) { const q = s + 2 * j; b.tri(q, q + 3, q + 1); b.tri(q, q + 2, q + 3) } } },
    /** a round face with a whole picture on it (wheel, clock, table) facing N */
    disc(o, r, seg, k, col = W, N = [0, 1, 0]) { col = C(col); const h = abs(N[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], U = [h[1] * N[2] - h[2] * N[1], h[2] * N[0] - h[0] * N[2], h[0] * N[1] - h[1] * N[0]], V = [N[1] * U[2] - N[2] * U[1], N[2] * U[0] - N[0] * U[2], N[0] * U[1] - N[1] * U[0]], m = put(o, N, uv(k, 0.5, 0.5), col); for (let i = 0; i < seg; i++) { const t = (i / seg) * TAU, c = cos(t), s = sin(t); put([o[0] + (U[0] * c + V[0] * s) * r, o[1] + (U[1] * c + V[1] * s) * r, o[2] + (U[2] * c + V[2] * s) * r], N, uv(k, 0.5 + c * 0.492, 0.5 + s * 0.492), col) } for (let i = 0; i < seg; i++) b.tri(m, m + 1 + i, m + 1 + ((i + 1) % seg)) },
    /** a low heap over four corners (fruit in a crate): normals N at the corners, the picture once over all of it */
    heap(T, m, N, k, col = W) { col = C(col); const s = put(m, [0, 0.9, 0.43], uv(k, 0.5, 0.5), col); T.forEach((p, i) => put(p, N[i], uv(k, i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0), col)); for (let i = 0; i < 4; i++) b.tri(s, s + 1 + i, s + 1 + ((i + 1) & 3)) },
    /** a thin bar from p to q */
    bar(p, q, t, col = W, k = 'plain') { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = hypot(...d), A = [d[0] / l, d[1] / l, d[2] / l]; P.lathe(p, [[t, 0, 0], [t, l, 1]], 4, k, col, { A }) },
  }; return P
}
const RUB = [0.62, 0.62, 0.64], rub = P => (P.room ? RUB.map(v => v * 1.9) : RUB) // rubber looks black in a room, so it gets a little more light there
/** one tyre, lying (A up) or standing (A along its axle). r outer radius, t width; wheel: with a rim in it */
export function tyre(P, o, { r = 0.32, t = 0.21, A = [0, 1, 0], seg = 12, wheel = false, col = rub(P), open = true } = {}) {
  P.lathe(o, [[r * 0.94, 0, 0.02], [r, t * 0.16, 0.12], [r, t * 0.84, 0.88], [r * 0.94, t, 0.98]], seg, 'tread', col, { A, f: 3 })
  const e = [o[0] + A[0] * t, o[1] + A[1] * t, o[2] + A[2] * t]; P.disc(e, r * 0.94, seg, wheel ? 'rim' : 'side', col.map(v => (wheel ? min(1.05, v * 1.5) : v * 1.3)), A); if (!open) P.disc(o, r * 0.94, seg, 'side', col.map(v => v * 1.3), A.map(v => -v))
}
/** a pile of lying tyres */
export function pile(P, x, y, z, n, R, seg = 12) { const RUB = rub(P); for (let i = 0; i < n; i++) { const r = 0.31 + R() * 0.02, s = R() * 0.03, a = R() * 6, o = [x + cos(a) * s, y + i * 0.212, z + sin(a) * s]; P.lathe(o, [[r * 0.92, 0, 0.02], [r, 0.04, 0.14], [r, 0.17, 0.86], [r * 0.92, 0.21, 0.98]], seg, 'tread', RUB, { f: 3 }); if (i === n - 1) P.disc([o[0], o[1] + 0.21, o[2]], r * 0.92, seg, 'side', RUB.map(v => v * 1.35)) } }
/** a rack with tyres standing side by side, treads to the front (local z+ after turning by a) */
export function rack(P, x, y, z, L, rows, a, R, dy = 0.8, fine = true, end = 0) { const RUB = rub(P) // end: -1 or 1, the end of the rack that looks to the street and shows the sides of the tyres
  // fine: rounded shoulders, for racks seen from near
  const c = cos(a), s = sin(a), at = (i, j, k) => [x + i * c + k * s, y + j, z - i * s + k * c], steel = [0.1, 0.2, 0.42]
  for (const e of [-1, 1]) for (const k of [-0.2, 0.2]) { const q = at((e * L) / 2, 0, k); P.box(q[0], q[1], q[2], 0.05, rows * dy + 0.1, 0.05, 'plain', steel, a, 'du') }
  for (let r = 0; r < rows; r++) { for (const k of [-0.2, 0.2]) { const q = at(0, r * dy + 0.1, k); P.box(q[0], q[1], q[2], L, 0.05, 0.05, 'plain', steel, a, 'dblr') } let t = -L / 2 + 0.06; while (t < L / 2 - 0.25) { const w = 0.19 + R() * 0.05, rr = 0.3 + R() * 0.035, o = at(t, r * dy + 0.13 + rr, 0), A = [c, 0, -s]; P.lathe(o, fine && r ? [[rr * 0.9, 0.0, 0.02], [rr, w * 0.2, 0.15], [rr, w * 0.8, 0.85], [rr * 0.9, w, 0.98]] : [[rr, 0, 0.02], [rr, w, 0.98]], 5, 'tread', RUB.map(v => v * (0.85 + R() * 0.35)), { A, f: 2, arc: PI * 1.12, a0: faceArc(A, [s, 0, c]) }); if (end) half(P, end > 0 ? [o[0] + A[0] * w, o[1], o[2] + A[2] * w] : o, rr * 0.9, end > 0 ? A : A.map(v => -v), RUB.map(v => v * 1.3)); t += w + 0.012 } }
}
/** the side of a tyre in a rack, a plain eight-sided face */
const half = (P, o, r, N, col) => P.disc(o, r, 6, 'side', col, N)
/** start angle so that the drawn part of a circle around A looks towards D (and a little up) */
function faceArc(A, D) { const h = [0, 1, 0], U = [A[1] * h[2] - A[2] * h[1], A[2] * h[0] - A[0] * h[2], A[0] * h[1] - A[1] * h[0]], V = [A[1] * U[2] - A[2] * U[1], A[2] * U[0] - A[0] * U[2], A[0] * U[1] - A[1] * U[0]], y = [D[0] * 0.8, 0.6, D[2] * 0.8]; return Math.atan2(V[0] * y[0] + V[1] * y[1] + V[2] * y[2], U[0] * y[0] + U[1] * y[1] + U[2] * y[2]) - PI * 0.56 }
/** a white plastic chair facing local z+ after turning by a; the seat is 0.45 m high */
export function chair(P, x, y, z, a, col = [0.86, 0.85, 0.82], wood = false) {
  const c = cos(a), s = sin(a), at = (i, k) => [x + i * c + k * s, z - i * s + k * c], B = (i, j, k, w, h, d, cc = col) => { const q = at(i, k); P.box(q[0], y + j, q[1], w, h, d, wood ? 'wood' : 'plain', cc, a, h > 0.3 ? 'du' : '') }
  B(0, 0.41, 0.01, 0.43, 0.04, 0.43); for (const i of [-0.19, 0.19]) { B(i, 0, 0.19, 0.035, 0.41, 0.035); B(i, 0, -0.18, 0.035, 0.84, 0.035); if (!wood) B(i * 1.1, 0.62, 0.02, 0.04, 0.03, 0.4) } B(0, 0.6, -0.19, 0.36, 0.25, 0.025)
}
export function table(P, x, y, z, r = 0.36, top = 'wood', col = 1, h = 0.72) { P.lathe([x, y + h - 0.03, z], [[r, 0, 0], [r, 0.03, 0.1]], 14, 'plain', [0.12, 0.08, 0.05]); P.disc([x, y + h, z], r, 14, top, col); P.lathe([x, y, z], [[0.2, 0, 0], [0.19, 0.03, 0], [0.035, 0.05, 0], [0.035, h - 0.03, 1]], 7, 'plain', [0.05, 0.05, 0.05]) }
