// Shared helpers for the middle stretch of King Fahd Road (Kingdom Centre to Al Rajhi). Geometry is pure numbers (runs in a worker and in Node);
// the three materials at the end need the browser. Plans are [x, y] in local metres (y = map north side), three.js z = -y.
const inPage = typeof document !== 'undefined'
const THREE = inPage ? await import('three') : null, T = inPage ? await import('../textures.js') : null, C = inPage ? await import('../city.js') : null, S = inPage ? await import('../shared.js') : null
export const kit = inPage ? await import('./kit.js') : null
/** '#rrggbb' -> linear vertex colour, k = brightness */
export const lin = (h, k = 1) => [1, 3, 5].map(i => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return k * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) })
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const area = r => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1] }, 0) / 2
export const ccw = r => (area(r) < -1e-6 ? r.slice().reverse() : r)
export const pairs = a => a.reduce((o, v, i) => (i % 2 ? o[o.length - 1].push(v) : o.push([v]), o), [])
export const rect = (w, d, x = 0, y = 0) => [[x - w / 2, y - d / 2], [x + w / 2, y - d / 2], [x + w / 2, y + d / 2], [x - w / 2, y + d / 2]]
export const box4 = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
export const oval = (rx, ry, n = 24, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + rx * Math.cos((i / n) * 2 * Math.PI), y + ry * Math.sin((i / n) * 2 * Math.PI)])
/** pushes every side of a plan out by d */
export function grow(r, d) { r = ccw(r); const n = r.length; return r.map((p, i) => { const a = r[(i + n - 1) % n], b = r[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1, m = [u[1] / lu, -u[0] / lu], w = [v[1] / lv, -v[0] / lv], k = Math.max(0.45, 1 + m[0] * w[0] + m[1] * w[1]); return [p[0] + ((m[0] + w[0]) * d) / k, p[1] + ((m[1] + w[1]) * d) / k] }) }
/** four-cornered face with its own uvs; the winding follows the first normal */
export function face(b, P, N, uv = null, col = 1) {
  const M = Array.isArray(N[0]) ? N : [N, N, N, N], [r, g, l] = Array.isArray(col) ? col : [col, col, col], s = b.count, u = P[1].map((v, i) => v - P[0][i]), w = P[2].map((v, i) => v - P[0][i]), d = (u[1] * w[2] - u[2] * w[1]) * M[0][0] + (u[2] * w[0] - u[0] * w[2]) * M[0][1] + (u[0] * w[1] - u[1] * w[0]) * M[0][2]
  P.forEach((p, i) => b.v(...p, ...M[i], uv ? uv[i][0] : 0, uv ? uv[i][1] : 0, r, g, l)); d >= 0 ? b.i.push(s, s + 1, s + 2, s, s + 2, s + 3) : b.i.push(s, s + 2, s + 1, s, s + 3, s + 2)
}
export const nrm = v => { const l = Math.hypot(...v) || 1; return v.map(q => q / l) }
/** upright walls around a plan. flat: no texture (uv 0, the frame colour of a curtain). smooth: round plans. skip(i): leave a side out */
export function walls(b, ring, y0, y1, { col = 1, u0 = 0, flat = false, smooth = false, open = false, skip = null, inside = false } = {}) {
  const r = ccw(ring), n = r.length, N = r.map((p, i) => { const q = r[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, k = inside ? -1 : 1; return [(k * (q[1] - p[1])) / l, 0, (k * (q[0] - p[0])) / l] }); let u = u0
  for (let i = 0; i < (open ? n - 1 : n); i++) {
    const p = r[i], q = r[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (skip?.(i, p, q)) { u += l; continue }
    const a = smooth ? nrm(N[i].map((v, k) => v + N[(i + n - 1) % n][k])) : N[i], c = smooth ? nrm(N[i].map((v, k) => v + N[(i + 1) % n][k])) : N[i], h0 = typeof y0 === 'function' ? y0 : () => y0, h1 = typeof y1 === 'function' ? y1 : () => y1, A = h0(...p), B = h0(...q), D = h1(...p), E = h1(...q)
    face(b, [[p[0], A, -p[1]], [q[0], B, -q[1]], [q[0], E, -q[1]], [p[0], D, -p[1]]], [a, c, c, a], flat ? null : [[u, A], [u + l, B], [u + l, E], [u, D]], col); u += l
  }
}
/** a flat (or sloping: y may be a function of x, y) lid; cuts any simple plan into triangles */
export function lid(b, ring, y, up = true, col = 1) {
  const r = ccw(ring), Y = typeof y === 'function' ? y : () => y, [R, G, B] = Array.isArray(col) ? col : [col, col, col], s = b.count, e = 0.5, g = r[0], k = up ? 1 : -1, nx = -(Y(g[0] + e, g[1]) - Y(g[0], g[1])) / e, nz = (Y(g[0], g[1] + e) - Y(g[0], g[1])) / e, N = nrm([nx * k, k, nz * k]); for (const p of r) b.v(p[0], Y(...p), -p[1], ...N, 0, 0, R, G, B)
  const x = (a, c, d) => (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]), I = r.map((_, i) => i); let guard = 4000
  while (I.length > 2 && guard--) { let hit = false; for (let i = 0; i < I.length; i++) { const a = I[(i + I.length - 1) % I.length], c = I[i], d = I[(i + 1) % I.length], v = x(r[a], r[c], r[d]); if (v < -1e-9) continue; if (v > 1e-9 && I.some(j => j !== a && j !== c && j !== d && x(r[a], r[c], r[j]) > 1e-9 && x(r[c], r[d], r[j]) > 1e-9 && x(r[d], r[a], r[j]) > 1e-9)) continue; if (v > 1e-9) up ? b.tri(s + a, s + c, s + d) : b.tri(s + a, s + d, s + c); I.splice(i, 1); hit = true; break } if (!hit) break }
}
export function slab(b, ring, y0, y1, col = 1, o = {}) { walls(b, ring, y0, y1, { flat: true, ...o, col }); lid(b, ring, y1, true, col); if (o.under !== false) lid(b, ring, y0, false, col) }
/** straight bar between two points in three.js space */
export function bar(b, A, B, w, h = w, col = 1, ends = false) {
  const d = nrm(B.map((v, i) => v - A[i])), up = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], s = nrm([d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]]), t = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]], P = (o, a, c) => o.map((v, i) => v + (s[i] * a * w) / 2 + (t[i] * c * h) / 2), n = v => v.map(q => -q)
  face(b, [P(A, 1, -1), P(B, 1, -1), P(B, 1, 1), P(A, 1, 1)], s, null, col); face(b, [P(A, -1, -1), P(B, -1, -1), P(B, -1, 1), P(A, -1, 1)], n(s), null, col); face(b, [P(A, -1, 1), P(B, -1, 1), P(B, 1, 1), P(A, 1, 1)], t, null, col); face(b, [P(A, -1, -1), P(B, -1, -1), P(B, 1, -1), P(A, 1, -1)], n(t), null, col)
  if (ends) { face(b, [P(A, -1, -1), P(A, 1, -1), P(A, 1, 1), P(A, -1, 1)], n(d), null, col); face(b, [P(B, -1, -1), P(B, 1, -1), P(B, 1, 1), P(B, -1, 1)], d, null, col) }
}
/** small box given by its centre on plan (x, y), used for lamps, plant and fins; uv 0 */
export const cube = (b, x, y, h, sx, sh, sy, col = 1, a = 0, faces = 63) => b.box(x, h, -y, sx, sh, sy, a, col, 0, faces)
/** row of small lamps along a plan line */
export function dots(b, A, B, h, step, s = 0.5, a = 0) { const l = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.max(1, Math.round(l / step)); for (let i = 0; i <= n; i++) cube(b, lerp(A[0], B[0], i / n), lerp(A[1], B[1], i / n), h, s, s, s, 1, a, 31) }

// ---------------------------------------------------------------- materials (browser only)
/** towers mirror the hazy sky above the horizon, not the bare ground plane of the light map: bends reflections that would go down */
export function skyward(mat, k = 0.18) {
  const o = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat); mat.onBeforeCompile = (s, r) => { o.call(mat, s, r); s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );', `reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix ); { float ry = reflectVec.y; reflectVec.y = ry > 0.06 ? ry : 0.06 + (0.06 - ry) * ${k.toFixed(2)}; reflectVec = normalize( reflectVec ); }`)) }; mat.customProgramCacheKey = () => key() + 'skyward' + k; return mat
}
/** kit.curtain that mirrors the sky */
export const curtain = o => skyward(kit.curtain(o))
const std = (o, more) => C.cityLit(new THREE.MeshStandardMaterial({ vertexColors: true, ...o }), { near: 0, more })
/** mirror glass in square panes, every pane leans a little (from version 1). Offices are drawn by the shader, so the pattern never repeats:
 *  office: [width, height] metres, lit: share lit near the ground, litTop: near `top` metres, glow: brightness */
export function mirror({ pane = 2.5, tint = [203, 210, 21, 70], line = 0.5, rough = 0.157, metal = 0.91, env = 2.1, office = [5, 5], lit = 0.4, litTop = 0.05, top = 190, glow = 1, warm = 0.35 } = {}) {
  const n = 1024, k = 16, q = n / k, [cc, c] = T.canvas(n), [nc, x] = T.canvas(n), [oc, m] = T.canvas(n), R = T.rng(71), w = pane * k
  for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { c.fillStyle = `hsl(${tint[0] + R() * (tint[1] - tint[0])} ${tint[2] - 3 + R() * 7}% ${tint[3] - 3 + R() * 6}%)`; c.fillRect(i * q, j * q, q, q); x.fillStyle = `rgb(${127 + (R() - 0.5) * 7},${127 + (R() - 0.5) * 7},255)`; x.fillRect(i * q, j * q, q, q) }
  m.fillStyle = `rgb(0,${rough * 255},${metal * 255})`; m.fillRect(0, 0, n, n)
  for (let j = 0; j < k; j++) { c.fillStyle = `rgba(46,62,80,${line + 0.2})`; c.fillRect(0, j * q, n, 5); c.fillStyle = `rgba(214,226,234,${line * 0.8})`; c.fillRect(0, j * q + 5, n, 2); c.fillStyle = `rgba(46,62,80,${line})`; c.fillRect(j * q, 0, 4, n); m.fillStyle = 'rgb(0,95,190)'; m.fillRect(0, j * q, n, 7) }
  const o = T.tex(oc), t = { map: T.tex(cc, { srgb: true }), normalMap: T.tex(nc), roughnessMap: o, metalnessMap: o }; for (const y of [t.map, t.normalMap, o]) y.repeat.set(1 / w, 1 / w)
  return skyward(std({ ...t, roughness: 1, metalness: 1, envMapIntensity: env }, s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `if (uNight > 0.01) {
    vec2 q = vMapUv * ${w.toFixed(1)} / vec2(${office[0].toFixed(2)}, ${office[1].toFixed(2)}), id = floor(q), f = fract(q), fw = fwidth(q); float up = smoothstep(20.0, ${top.toFixed(1)}, vWP.y), row = ch(vec2(id.y + 3.0, 5.1)), d = mix(${lit.toFixed(3)}, ${litTop.toFixed(3)}, up) * (row > 0.82 ? 2.0 : row < 0.3 ? 0.25 : 1.0);
    float on = step(1.0 - d, ch(id + 17.3)) * (0.35 + 0.65 * ch(id * 1.7 + 4.1)), win = step(0.36, f.y) * step(f.y, 0.84) * step(0.05, abs(f.x - 0.5)) * step(abs(f.x - 0.5), 0.46), far = clamp(max(fw.x, fw.y) * 1.6 - 0.4, 0.0, 1.0);
    vec3 lc = mix(vec3(0.86, 0.93, 1.0), vec3(1.0, 0.72, 0.4), step(${(1 - warm).toFixed(2)}, ch(id.yx + 9.2))); totalEmissiveRadiance += lc * uNight * ${glow.toFixed(2)} * mix(on * win, d * 0.27, far); }`) }))
}
/** metal or stone cladding with fine joints. size: [w, h] metres of a panel; glow and glowColor: washed with light at night, brighter near v = 0 when wash (metres) is set */
export function cladding({ color = '#e8ecee', size = [2.5, 2.5], joint = 0.35, vary = 0.04, rough = 0.5, metal = 0.2, env = 1.2, glow = 0, glowColor = '#ffffff', double = false, across = true, wash = 0 } = {}) {
  const n = 512, k = 8, q = n / k, [cc, c] = T.canvas(n), R = T.rng(23), base = new THREE.Color(color), css = v => `rgb(${[base.r, base.g, base.b].map(u => Math.round(clamp(u ** (1 / 2.2) * v) * 255)).join(',')})`
  for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { c.fillStyle = css(1 + (R() - 0.5) * 2 * vary); c.fillRect(i * q, j * q, q, q) } c.fillStyle = `rgba(40,42,44,${joint})`; for (let j = 0; j < k; j++) { c.fillRect(0, j * q, n, 3); if (across) c.fillRect(j * q, 0, 2, n) }
  const map = T.tex(cc, { srgb: true }); map.repeat.set(1 / (size[0] * k), 1 / (size[1] * k)); const mat = std({ map, roughness: rough, metalness: metal, envMapIntensity: env, side: double ? THREE.DoubleSide : THREE.FrontSide, emissive: glowColor, emissiveMap: map, emissiveIntensity: 0 }, wash ? q => { q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= mix(1.5, 0.55, smoothstep(0.0, 1.0, vMapUv.y * ' + (size[1] * k).toFixed(1) + ' / ' + wash.toFixed(1) + '));') } : null); if (glow) S.onNight(v => { mat.emissiveIntensity = v * glow }); return mat
}
