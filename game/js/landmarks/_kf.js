// Helpers for the towers of King Fahd Road added in December 2026 (Burj Rafal, Tamkeen, ETLAL ...). Everything of _mid.js and three more tools.
// Pure numbers: builds in Node and in the worker. Plans are [x, y] in local metres (y = map north side), three.js z = -y.
export * from './_mid.js'
import { ccw, nrm, face, bar } from './_mid.js'
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** a sheet of points G[row][column] = [x, y, z], rows going up, columns anticlockwise seen from above. Normals point out and are rounded over
 *  edges flatter than `crease` (a cosine). uv(j, i), col(j, i) or one colour, skip(j, i) leaves a face out, flip: seen from inside */
export function sheet(b, G, { closed = true, uv = null, col = 1, crease = 0.8, skip = null, flip = false } = {}) {
  const m = G.length - 1, n = G[0].length, c = closed ? n : n - 1, N = Array.from({ length: m }, (_, j) => Array.from({ length: c }, (_, i) => { const k = (i + 1) % n, a = G[j][i], q = G[j][k], d = G[j + 1][k], e = G[j + 1][i]; const v = cross(sub(d, a), sub(e, q)); return Math.hypot(...v) < 1e-9 ? [0, 1, 0] : nrm(v) }))
  const at = (j, i) => (j < 0 || j >= m || (!closed && (i < 0 || i >= c)) ? null : N[j][(i + c) % c])
  for (let j = 0; j < m; j++) for (let i = 0; i < c; i++) {
    if (skip?.(j, i)) continue
    const k = (i + 1) % n, me = N[j][i], mix = (dj, di) => { let s = [...me]; for (const q of [at(j + dj, i), at(j, i + di), at(j + dj, i + di)]) if (q && dot(q, me) > crease) s = [s[0] + q[0], s[1] + q[1], s[2] + q[2]]; s = nrm(s); return flip ? s.map(v => -v) : s }
    face(b, [G[j][i], G[j][k], G[j + 1][k], G[j + 1][i]], [mix(-1, -1), mix(-1, 1), mix(1, 1), mix(1, -1)], uv ? [uv(j, i), uv(j, i + 1), uv(j + 1, i + 1), uv(j + 1, i)] : null, typeof col === 'function' ? col(j, i) : col)
  }
}
/** walls through plans at several heights: L = [[y, ring], ...], every ring the same number of points in the same order; y may be a list (one per point).
 *  u runs along the first ring, v is the height, so floors stay level. flat: no texture */
export function loft(b, L, o = {}) {
  const G = L.map(([y, r]) => r.map((p, i) => [p[0], Array.isArray(y) ? y[i] : y, -p[1]])), r = L[0][1], U = [o.u0 || 0]; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; U.push(U[i] + Math.hypot(q[0] - p[0], q[1] - p[1])) })
  sheet(b, G, { ...o, uv: o.flat ? null : (j, i) => [U[i], G[j][i % r.length][1]] })
}
export const scale = (r, k, l = k) => r.map(p => [p[0] * k, p[1] * l]), shift = (r, x, y) => r.map(p => [p[0] + x, p[1] + y]), turn = (r, a) => { const c = Math.cos(a), s = Math.sin(a); return r.map(p => [p[0] * c - p[1] * s, p[0] * s + p[1] * c]) }
/** rectangle with round corners, n steps in each corner */
export function round(w, d, r, n = 4, x = 0, y = 0) { const o = []; for (const [sx, sy, a] of [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]]) for (let i = 0; i <= n; i++) { const t = ((a + (90 * i) / n) * Math.PI) / 180; o.push([x + sx * (w / 2 - r) + r * Math.cos(t), y + sy * (d / 2 - r) + r * Math.sin(t)]) } return o }
/** walks along a plan: [{ x, y, nx, ny, a, i }] about every `step` metres; from, to: share of the length (0..1). nx, ny points out, a turns a box so that its x axis runs along the wall */
export function along(ring, step, { from = 0, to = 1, open = false, mid = true } = {}) {
  const r = ccw(ring), S = r.map((p, i) => [p, r[(i + 1) % r.length]]).slice(0, open ? -1 : undefined), len = S.map(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1])), T = len.reduce((a, v) => a + v, 0), L = T * (to - from), n = Math.max(1, Math.round(L / step)), out = []
  for (let k = 0; k < n + (mid ? 0 : 1); k++) { let s = T * from + (L * (k + (mid ? 0.5 : 0))) / n, i = 0; while (i < S.length - 1 && s > len[i]) s -= len[i++]; const [p, q] = S[i], l = len[i] || 1, dx = (q[0] - p[0]) / l, dy = (q[1] - p[1]) / l; out.push({ x: p[0] + dx * s, y: p[1] + dy * s, nx: dy, ny: -dx, a: Math.atan2(dy, dx), i, w: L / n }) } return out
}
/** flat picture on a wall: points [u, h] around the foot point p of along(), `off` metres in front of it */
export function patch(b, p, pts, off = 0.08, col = 1, uv = null) { const P = pts.map(([u, h]) => [p.x - p.ny * u + p.nx * off, h, -(p.y + p.nx * u + p.ny * off)]); if (P.length === 3) P.push(P[2]); face(b, P, [p.nx, 0, -p.ny], uv, col) }
/** ring of a bar profile along a plan at height y: ledges, cornices, light lines */
export function ledge(b, ring, y, out, h, col = 1, o = {}) { const r = ccw(ring), n = r.length, G = grow(r, out); for (let i = 0; i < n - (o.open ? 1 : 0); i++) { const k = (i + 1) % n, p = r[i], q = r[k], P = G[i], Q = G[k], N = nrm([Q[1] - P[1], 0, Q[0] - P[0]]); face(b, [[P[0], y, -P[1]], [Q[0], y, -Q[1]], [Q[0], y + h, -Q[1]], [P[0], y + h, -P[1]]], N, null, col); if (o.front) continue; face(b, [[p[0], y + h, -p[1]], [q[0], y + h, -q[1]], [Q[0], y + h, -Q[1]], [P[0], y + h, -P[1]]], [0, 1, 0], null, col); face(b, [[p[0], y, -p[1]], [q[0], y, -q[1]], [Q[0], y, -Q[1]], [P[0], y, -P[1]]], [0, -1, 0], null, col) } }
import { grow } from './_mid.js'
/** thin mast that narrows upwards */
export const mast = (b, x, y, h0, h1, r = 0.5, col = 1) => b.cyl(x, h0, -y, r, r * 0.35, h1 - h0, 6, col, true)
void bar
/** round line through the points of a plan (Catmull-Rom), n pieces per side */
export function curve(r, n = 4, open = false) { const m = r.length, g = i => (open ? r[Math.min(m - 1, Math.max(0, i))] : r[((i % m) + m) % m]), o = []; for (let i = 0; i < (open ? m - 1 : m); i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]; o.push([0, 1].map(j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3))) } if (open) o.push(r[m - 1]); return o }

// ---------------------------------------------------------------- glass (browser only)
const inPage = typeof document !== 'undefined'
const THREE = inPage ? await import('three') : null, T = inPage ? await import('../textures.js') : null, C = inPage ? await import('../city.js') : null
import { skyward } from './_mid.js'
/** Curtain wall whose windows light up without repeating. pane [w, h] metres; tint [hue0, hue1, saturation, lightness]; vary: spread of the lightness;
 *  hl, vl: [colour, metres] of the floor lines and the uprights; band: [colour, metres] solid strip at every floor; office [w, h];
 *  zones: [[height, share lit], ...] between the first and the last height; dark: [[y0, y1], ...] floors without light; warm: share of warm lamps */
export function glass({ pane = [1.5, 3.6], tint = [203, 210, 22, 60], vary = 6, hl = ['#e6ecef', 0.12], vl = ['#aebac2', 0.05], band = null, rough = 0.13, metal = 0.88, env = 1.8, office = [3, 3.6], zones = [[0, 0.3], [200, 0.3]], dark = [], warm = 0.8, glow = 1.1, lean = 6, color = '#ffffff', seed = 5 } = {}) {
  const n = 1024, k = 16, q = n / k, [cc, c] = T.canvas(n), [nc, x] = T.canvas(n), [oc, m] = T.canvas(n), R = T.rng(seed * 31 + 7), sx = q / pane[0], sy = q / pane[1]
  const W = v => Math.max(1.5, v * sx), H = v => Math.max(1.5, v * sy); m.fillStyle = `rgb(0,${rough * 255},${metal * 255})`; m.fillRect(0, 0, n, n)
  for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { c.fillStyle = `hsl(${tint[0] + R() * (tint[1] - tint[0])} ${tint[2] - 3 + R() * 6}% ${tint[3] + (R() - 0.5) * 2 * vary}%)`; c.fillRect(i * q, j * q, q, q); x.fillStyle = `rgb(${127 + (R() - 0.5) * lean},${127 + (R() - 0.5) * lean},255)`; x.fillRect(i * q, j * q, q, q) }
  for (let j = 0; j < k; j++) { if (band) { c.fillStyle = band[0]; c.fillRect(0, (j + 1) * q - H(band[1]), n, H(band[1])); m.fillStyle = 'rgb(0,120,90)'; m.fillRect(0, (j + 1) * q - H(band[1]), n, H(band[1])) } if (vl) { c.fillStyle = vl[0]; c.fillRect(j * q, 0, W(vl[1]), n); m.fillStyle = 'rgb(0,100,170)'; m.fillRect(j * q, 0, W(vl[1]), n) } }
  if (hl) for (let j = 0; j < k; j++) { c.fillStyle = hl[0]; c.fillRect(0, j * q, n, H(hl[1])); m.fillStyle = 'rgb(0,100,130)'; m.fillRect(0, j * q, n, H(hl[1])) }
  const o = T.tex(oc), t = { map: T.tex(cc, { srgb: true }), normalMap: T.tex(nc), roughnessMap: o, metalnessMap: o }; for (const y of [t.map, t.normalMap, o]) y.repeat.set(1 / (pane[0] * k), 1 / (pane[1] * k))
  const f = v => v.toFixed(3), Z = zones.slice(1).reduce((s, z, i) => `mix(${s}, ${f(z[1])}, smoothstep(${f(zones[i][0])}, ${f(z[0])}, vWP.y))`, f(zones[0][1])), D = dark.map(([a, b]) => ` * (1.0 - step(${f(a)}, vWP.y) * step(vWP.y, ${f(b)}))`).join('')
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, color, ...t, roughness: 1, metalness: 1, envMapIntensity: env })
  return skyward(C.cityLit(mat, { near: 0, more: s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `if (uNight > 0.01) {
    vec2 q = vMapUv * vec2(${f(pane[0] * k)}, ${f(pane[1] * k)}) / vec2(${f(office[0])}, ${f(office[1])}), id = floor(q), f = fract(q), fw = fwidth(q); float d = ${Z}${D}, patchy = ch(floor(id / vec2(4.0, 3.0)) + 7.7), row = ch(vec2(id.y + 3.0, 5.1)); d *= mix(0.25, 1.75, patchy) * (row < 0.15 ? 0.15 : 1.0);
    float on = step(1.0 - d, ch(id + 17.3)) * (0.35 + 0.65 * ch(id * 1.7 + 4.1)), win = step(0.1, f.y) * step(f.y, 0.78) * step(0.05, f.x) * step(f.x, 0.95), far = clamp(max(fw.x, fw.y) * 1.6 - 0.4, 0.0, 1.0);
    vec3 lc = mix(vec3(0.86, 0.93, 1.0), vec3(1.0, 0.63, 0.29), step(${f(1 - warm)}, ch(id.yx + 9.2))); totalEmissiveRadiance += lc * uNight * ${f(glow)} * mix(on * win, clamp(d, 0.0, 1.0) * 0.45, far); }`) } }))
}
