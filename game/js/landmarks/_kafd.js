// Shared helpers for the KAFD towers. Geometry part: plain numbers, also runs in Node and in the Web Worker. skin() is browser only.
// Plan points are [x, y] in local metres as in landmarks.json; three.js z = -y. Polygons are counter-clockwise seen from outside.
const inPage = typeof document !== 'undefined'
const [THREE, TX, SH, CT] = inPage ? await Promise.all([import('three'), import('../textures.js'), import('../shared.js'), import('../city.js')]) : []
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), at = (p, h) => [p[0], h, -p[1]], mul = (c, k) => (Array.isArray(c) ? c.map(v => v * k) : c * k)
export const pairs = f => Array.from({ length: f.length / 2 }, (_, i) => [f[2 * i], f[2 * i + 1]])
export const normal = p => { let n = [0, 0, 0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]) } return unit(n) }
const hash = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5; return v - Math.floor(v) }
/** cuts a wall at every tile height and slides each strip sideways by whole bays, so a repeated facade tile does not show. tile: [height of the tile, bay width] */
function strips(b, pts, col, o) {
  const [th, bay] = o.tile, lo = Math.min(...pts.map(p => p[1])), hi = Math.max(...pts.map(p => p[1])), n = normal(pts), side = Math.round(n[0] * 7 + n[2] * 13)
  const clip = (P, y, s) => { const r = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], a = (p[1] - y) * s, c = (q[1] - y) * s; if (a >= -1e-6) r.push(p); if ((a > 1e-6 && c < -1e-6) || (a < -1e-6 && c > 1e-6)) r.push(mix(p, q, a / (a - c))) }); return r }
  for (let k = Math.floor(lo / th + 1e-4); k * th < hi - 1e-3; k++) { let P = pts; if (k * th > lo) P = clip(P, k * th, 1); if ((k + 1) * th < hi) P = clip(P, (k + 1) * th, -1); if (P.length > 2) face(b, P, col, { ...o, tile: null, u0: (o.u0 || 0) + bay * Math.floor(hash(k * 3 + side) * 40) }) }
  return n
}
/** flat convex polygon. uv in metres: u along the horizontal, v = height (roofs: x and y). out: turn it away from the tower axis (or from the point given). uv(p) overrides. */
export function face(b, pts, col = 1, opt = {}) {
  const { out = false, uv = null, u0 = 0, v0 = 0 } = opt; if (opt.tile) return strips(b, pts, col, opt)
  let n = normal(pts); if (out) { const c = pts.reduce((s, p) => add(s, p, 1 / pts.length), [0, 0, 0]), o = out === true ? [0, c[1], 0] : out; if (dot(n, sub(c, o)) < 0) { pts = [...pts].reverse(); n = n.map(v => -v) } }
  const flat = Math.abs(n[1]) > 0.8, r = flat ? [1, 0, 0] : unit([n[2], 0, -n[0]]), [R, G, B] = Array.isArray(col) ? col : [col, col, col], s = b.count
  for (const p of pts) { const [u, v] = uv ? uv(p) : [dot(p, r) + u0, (flat ? -p[2] : p[1]) + v0]; b.v(p[0], p[1], p[2], n[0], n[1], n[2], u, v, R, G, B) }
  for (let i = 1; i < pts.length - 1; i++) b.tri(s, s + i, s + i + 1); return n
}
/** walls between two outlines with the same number of points; bent quads become two triangles. h0, h1: number or one height per point */
export function loft(b, r0, h0, r1, h1, col = 1, o = {}) {
  const n = r0.length, H = (h, i) => (Array.isArray(h) ? h[i] : h), C = i => (typeof col === 'function' ? col(i) : col)
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (o.skip?.includes(i)) continue; const A = at(r0[i], H(h0, i)), B = at(r0[j], H(h0, j)), D = at(r1[j], H(h1, j)), E = at(r1[i], H(h1, i)), m = normal([A, B, D]); if (Math.abs(dot(m, sub(E, A))) < 0.02) face(b, [A, B, D, E], C(i), o); else if ((i + (o.flip || 0)) % 2) { face(b, [A, B, D], C(i), o); face(b, [A, D, E], mul(C(i), 0.97), o) } else { face(b, [A, B, E], C(i), o); face(b, [B, D, E], mul(C(i), 0.97), o) } }
}
/** outline moved outwards by d (inwards if negative) */
export function grow(r, d) { const n = r.length; return r.map((p, i) => { const a = r[(i + n - 1) % n], c = r[(i + 1) % n], e = [p[0] - a[0], p[1] - a[1]], f = [c[0] - p[0], c[1] - p[1]], le = Math.hypot(...e) || 1, lf = Math.hypot(...f) || 1, u = [e[1] / le, -e[0] / le], v = [f[1] / lf, -f[0] / lf], k = Math.max(0.35, 1 + u[0] * v[0] + u[1] * v[1]); return [p[0] + (u[0] + v[0]) * d / k, p[1] + (u[1] + v[1]) * d / k] }) }
export const scale = (r, k, c = [0, 0]) => r.map(p => [c[0] + (p[0] - c[0]) * k, c[1] + (p[1] - c[1]) * k])
/** a roof or floor over any simple outline (ear cutting); h: number, list or function of the point */
export function cap(b, r, h, col = 1, down = false) {
  const H = i => (typeof h === 'function' ? h(r[i]) : Array.isArray(h) ? h[i] : h), id = r.map((_, i) => i), S = (a, c, d) => (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]); let guard = 0
  while (id.length > 2 && guard++ < 500) { let cut = -1; for (let k = 0; k < id.length && cut < 0; k++) { const i = id[(k + id.length - 1) % id.length], j = id[k], l = id[(k + 1) % id.length]; if (S(r[i], r[j], r[l]) <= 1e-9) { if (Math.abs(S(r[i], r[j], r[l])) <= 1e-9) { id.splice(k, 1); k = -1; if (id.length < 3) return } continue } if (!id.some(q => q !== i && q !== j && q !== l && S(r[i], r[j], r[q]) >= 0 && S(r[j], r[l], r[q]) >= 0 && S(r[l], r[i], r[q]) >= 0)) cut = k } if (cut < 0) return
    const i = id[(cut + id.length - 1) % id.length], j = id[cut], l = id[(cut + 1) % id.length], T = [at(r[i], H(i)), at(r[j], H(j)), at(r[l], H(l))]; face(b, down ? T.reverse() : T, col); id.splice(cut, 1) }
}
/** a bar lying on a face: from A to B, w wide, standing d out along n. ends: true closes them, 'flat' draws only the front (far versions) */
export function bar(b, A, B, w, d, n, col = 1, ends = false) {
  const t = unit(sub(B, A)), s = unit(cross(n, t)), h = w / 2, p = (P, k, e) => add(add(P, s, k * h), n, e), uv = q => [dot(sub(q, A), s), dot(sub(q, A), t)], q = (l, N) => { const m = normal(l); face(b, dot(m, N) < 0 ? l.reverse() : l, col, { uv }) }
  q([p(A, 1, d), p(A, -1, d), p(B, -1, d), p(B, 1, d)], n); if (ends === 'flat') return; q([p(A, 1, -0.05), p(A, 1, d), p(B, 1, d), p(B, 1, -0.05)], s); q([p(A, -1, -0.05), p(A, -1, d), p(B, -1, d), p(B, -1, -0.05)], s.map(v => -v))
  if (ends === true) { q([p(A, 1, 0), p(A, -1, 0), p(A, -1, d), p(A, 1, d)], t.map(v => -v)); q([p(B, 1, 0), p(B, -1, 0), p(B, -1, d), p(B, 1, d)], t) }
}
/** a free square bar between two points */
export function strut(b, A, B, w, d = w, col = 1) { const t = unit(sub(B, A)), u = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], s = unit(cross(t, u)), v = unit(cross(s, t)), c = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => P => add(add(P, s, i * w / 2), v, j * d / 2)), mid = mix(A, B, 0.5); for (let i = 0; i < 4; i++) { const f = c[i], g = c[(i + 1) % 4]; face(b, [f(A), g(A), g(B), f(B)], col, { out: mid }) } face(b, c.map(f => f(A)), col, { out: B }); face(b, c.map(f => f(B)), col, { out: A }) }
/** a thin shelf around an outline: front, top and underside. skip: edges to leave out */
export function ledge(b, r, h, d, th, col = 1, skip = null) { const o = grow(r, d), n = r.length; for (let i = 0; i < n; i++) { if (skip?.(i)) continue; const j = (i + 1) % n; face(b, [at(o[i], h), at(o[j], h), at(o[j], h + th), at(o[i], h + th)], col); face(b, [at(o[i], h + th), at(o[j], h + th), at(r[j], h + th), at(r[i], h + th)], col); face(b, [at(r[i], h), at(r[j], h), at(o[j], h), at(o[i], h)], mul(col, 0.8)) } }
export const lerpRing = (a, b, t) => a.map((p, i) => mix(p, b[i], t))
// ------------------------------------------------------------------------------------------------ painted facade (browser only)
const HEX = (c, k = 1) => { const v = parseInt(c.slice(1), 16); return `rgb(${[v >> 16, (v >> 8) & 255, v & 255].map(q => Math.max(0, Math.min(255, Math.round(q * k)))).join(',')})` }, cache = new Map()
/** A facade tile of w x h metres painted by draw(p, R). p.poly(points in metres, { c colour, k brightness, r roughness, m metalness, n [tilt x, tilt y], e night light colour, ek its strength }).
 *  Shapes over the border wrap around. The same key gives the same material again. */
export function skin({ key = null, w, h, n = 1024, base = {}, glow = 1, env = 1.4, seed = 1, day = 0 }, draw) {
  if (key && cache.has(key)) return cache.get(key)
  const sx = n / w, sy = n / h, [cc, c] = TX.canvas(n), [nc, x] = TX.canvas(n), [oc, o] = TX.canvas(n), [ec, e] = TX.canvas(n / 2)
  const path = (g, q, dx, dy, k) => { g.beginPath(); q.forEach((p, i) => { const X = (p[0] + dx) * sx * k, Y = (n - (p[1] + dy) * sy) * k; i ? g.lineTo(X, Y) : g.moveTo(X, Y) }); g.closePath(); g.fill() }
  const p = { w, h, poly(q, s) {
    const X = q.map(v => v[0]), Y = q.map(v => v[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y)
    if (s.c) c.fillStyle = HEX(s.c, s.k ?? 1); if (s.r != null) o.fillStyle = `rgb(0,${Math.round(s.r * 255)},${Math.round((s.m || 0) * 255)})`; const t = s.n || [0, 0]; x.fillStyle = `rgb(${Math.round(127.5 + t[0] * 127.5)},${Math.round(127.5 + t[1] * 127.5)},255)`; if (s.e !== null) e.fillStyle = s.e ? HEX(s.e, s.ek ?? 1) : '#000'
    for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { if (x1 + dx <= 0 || x0 + dx >= w || y1 + dy <= 0 || y0 + dy >= h) continue; if (s.c) path(c, q, dx, dy, 1); if (s.r != null) path(o, q, dx, dy, 1); if (s.n !== null) path(x, q, dx, dy, 1); if (s.e !== null) path(e, q, dx, dy, 0.5) }
  }, rect(a, d, u, v, s) { this.poly([[a, d], [a + u, d], [a + u, d + v], [a, d + v]], s) }, line(a, d, u, v, wd, s) { const l = Math.hypot(u - a, v - d) || 1, X = -(v - d) / l * wd / 2, Y = (u - a) / l * wd / 2; this.poly([[a - X, d - Y], [u - X, v - Y], [u + X, v + Y], [a + X, d + Y]], s) } }
  // text(words, middle x, middle y, letter height, { c, e, ek }): colour and light only, no wrap-around
  p.text = (t, X, Y, H, s) => { for (const [g, k, col, sc] of [[c, 1, s.c, 1], [e, 0.5, s.e, s.ek ?? 1]]) { if (!col) continue; g.save(); g.translate(X * sx * k, (n - Y * sy) * k); g.scale(sx * k / 100, sy * k / 100); g.font = `700 ${H * 100}px Plex, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = HEX(col, sc); g.fillText(t, 0, 0); g.restore() } }
  p.rect(0, 0, w, h, { c: '#888888', r: 0.6, m: 0, ...base }); draw(p, SH.rng(seed * 17 + 3))
  const orm = TX.tex(oc), mat = new THREE.MeshStandardMaterial({ map: TX.tex(cc, { srgb: true }), normalMap: TX.tex(nc), roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, emissive: 0xffffff, emissiveMap: TX.tex(ec, { srgb: true }), emissiveIntensity: day, envMapIntensity: env, vertexColors: true })
  for (const t of [mat.map, mat.normalMap, orm, mat.emissiveMap]) t.repeat.set(1 / w, 1 / h); SH.onNight(v => { mat.emissiveIntensity = day + v * glow }); CT.cityLit(mat, { near: 0 }); if (key) cache.set(key, mat); return mat
}
