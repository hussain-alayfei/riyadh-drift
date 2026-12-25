// Shared helpers of the southern towers. Pure numbers, runs in Node and in a Web Worker; only `kit` needs the browser.
// All points are [x, height, z] in three.js metres, z = minus the map y of the tower's own frame.
export const kit = typeof document === 'undefined' ? null : await import('./kit.js')
/** Lets the vertex colour darken the night glow too, so one lit stone material can hold dark window bays. */
export const shaded = m => { const old = m.onBeforeCompile, key = m.customProgramCacheKey?.bind(m); m.onBeforeCompile = (s, r) => { old.call(m, s, r); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vColor.rgb * vColor.rgb;') }; m.customProgramCacheKey = () => (key ? key() : '') + '|shaded'; return m }
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l] }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const mix = (a, b, t) => a + (b - a) * t, lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
/** Vertex colour that turns the solid band of a curtain (its spandrelColor `base`: matt, never lit) into `want`: far versions draw everything with one material. */
export const over = (base, want) => { const L = (h, i) => { const v = parseInt(h.slice(1 + i * 2, 3 + i * 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return [0, 1, 2].map(i => L(want, i) / L(base, i)) }
/** Flat polygon (3 or 4 corners, any winding) that looks towards `out`. uv: missing = metres (along the wall, height); [u, v] = one spot of the texture for the whole face; [[u, v], ...] = per corner. ns: normals per corner. */
export function face(b, p, out, uv, col = 1, ns) {
  let n = [0, 0, 0]; for (let i = 0; i < p.length; i++) { const a = p[i], c = p[(i + 1) % p.length]; n[0] += (a[1] - c[1]) * (a[2] + c[2]); n[1] += (a[2] - c[2]) * (a[0] + c[0]); n[2] += (a[0] - c[0]) * (a[1] + c[1]) } n = unit(n)
  const each = uv && Array.isArray(uv[0]); if (dot(n, out) < 0) { p = [...p].reverse(); n = n.map(v => -v); if (each) uv = [...uv].reverse(); if (ns) ns = [...ns].reverse() }
  const flat = Math.abs(n[1]) > 0.95, l = Math.hypot(n[0], n[2]) || 1, t = flat ? [1, 0, 0] : [n[2] / l, 0, -n[0] / l], [r, g, q] = Array.isArray(col) ? col : [col, col, col], s = b.count
  p.forEach((a, i) => { const w = each ? uv[i] : uv || [dot(a, t), flat ? a[2] : a[1]]; b.v(...a, ...(ns ? ns[i] : n), w[0], w[1], r, g, q) }); for (let i = 2; i < p.length; i++) b.tri(s, s + i - 1, s + i)
}
/** Box between two corners. f: which faces, letters of 'lrdubf' = -x +x -y +y -z +z. */
export function bx(b, x0, x1, y0, y1, z0, z1, col = 1, uv, f = 'lrubf') {
  const q = (a, c, d, e, o) => face(b, [a, c, d, e], o, uv, col)
  if (f.includes('l')) q([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]); if (f.includes('r')) q([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0])
  if (f.includes('b')) q([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]); if (f.includes('f')) q([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1])
  if (f.includes('u')) q([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]); if (f.includes('d')) q([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0])
}
/** Walls through rings of the same length: levels = [[height, [[x, z], ...]], ...]. o: { uv, col, open, along: windows follow a curved plan, v: [v0, v1] stretches one part of the texture over the height (tall halls), skip: (edge, level) => true } */
export function loft(b, levels, o = {}) {
  const N = levels[0][1].length, c = [0, 0]; for (const q of levels[0][1]) { c[0] += q[0] / N; c[1] += q[1] / N }
  const S = [0]; for (let i = 0; i < N; i++) { const a = levels[0][1][i], d = levels[0][1][(i + 1) % N]; S.push(S[i] + Math.hypot(d[0] - a[0], d[1] - a[1])) }
  for (let k = 0; k + 1 < levels.length; k++) for (let i = 0; i < N - (o.open ? 1 : 0); i++) {
    if (o.skip?.(i, k)) continue; const j = (i + 1) % N, [h0, A] = levels[k], [h1, B] = levels[k + 1], a = A[i], d = A[j], m = [(a[0] + d[0]) / 2 - c[0], 0, (a[1] + d[1]) / 2 - c[1]], e = [d[1] - a[1], 0, a[0] - d[0]], out = dot(e, m) < 0 ? e.map(v => -v) : e
    face(b, [[a[0], h0, a[1]], [d[0], h0, d[1]], [B[j][0], h1, B[j][1]], [B[i][0], h1, B[i][1]]], out, o.uv || (o.along || o.v ? [[S[i], o.v ? o.v[0] : h0], [S[i + 1], o.v ? o.v[0] : h0], [S[i + 1], o.v ? o.v[1] : h1], [S[i], o.v ? o.v[1] : h1]] : undefined), typeof o.col === 'function' ? o.col(i, k) : o.col)
  }
}
/** Flat lid over a ring that can be seen whole from its centre. */
export function lid(b, ring, y, col = 1, uv, up = 1) { const n = ring.length, c = ring.reduce((s, q) => [s[0] + q[0] / n, s[1] + q[1] / n], [0, 0]); ring.forEach((q, i) => { const r = ring[(i + 1) % n]; face(b, [[c[0], y, c[1]], [q[0], y, q[1]], [r[0], y, r[1]]], [0, up, 0], uv, col) }) }
/** Square bar from A to B, w across and d deep; ref = direction the deep side looks at (the wall's outside). ends: close them. */
export function beam(b, A, B, w, d, ref, col = 1, uv, ends = false) {
  const u = unit(sub(B, A)), s = unit(cross(u, ref)), n = cross(s, u), P = (q, i, j) => [0, 1, 2].map(k => q[k] + s[k] * i * w / 2 + n[k] * j * d / 2), neg = v => v.map(x => -x)
  for (const [i0, j0, i1, j1, o] of [[-1, 1, 1, 1, n], [1, 1, 1, -1, s], [-1, -1, -1, 1, neg(s)], [1, -1, -1, -1, neg(n)]]) face(b, [P(A, i0, j0), P(A, i1, j1), P(B, i1, j1), P(B, i0, j0)], o, uv, col)
  if (ends) { face(b, [P(A, -1, -1), P(A, 1, -1), P(A, 1, 1), P(A, -1, 1)], neg(u), uv, col); face(b, [P(B, -1, -1), P(B, 1, -1), P(B, 1, 1), P(B, -1, 1)], u, uv, col) }
}
/** Ball or dome with flat facets; from and to = share of the height (0 bottom, 1 top); tint(i, j) gives each facet its brightness. */
export function ball(b, x, y, z, r, seg, rings, { from = 0, to = 1, tint, uv, smooth = false, col = 1, ry = r } = {}) {
  const P = (i, j) => { const a = i / seg * Math.PI * 2, e = -Math.PI / 2 + Math.PI * mix(from, to, j / rings); return [x + Math.cos(a) * Math.cos(e) * r, y + Math.sin(e) * ry, z + Math.sin(a) * Math.cos(e) * r] }, N = q => unit([(q[0] - x) / r, (q[1] - y) / ry, (q[2] - z) / r])
  for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) { const o = j % 2 ? 0.5 : 0, q = smooth ? 0 : o, a = P(i + q, j), c = P(i + 1 + q, j), d = P(i + 1 + (smooth ? 0 : 0.5 - o), j + 1), e = P(i + (smooth ? 0 : 0.5 - o), j + 1), m = N([(a[0] + d[0]) / 2, (a[1] + d[1]) / 2, (a[2] + d[2]) / 2])
    if (smooth) { const p = [a, c, d, e]; face(b, p, m, uv, col, p.map(N)) } else { const t = k => { const v = tint ? tint(i, j, k) : 1; return Array.isArray(col) ? col.map(w => w * v) : col * v }; if (o) { face(b, [a, c, d], m, uv, t(0)); face(b, [a, d, e], m, uv, t(1)) } else { face(b, [a, c, e], m, uv, t(0)); face(b, [c, d, e], m, uv, t(1)) } } }
}
/** Round bar or cone with constant colour. */
export const rod = (b, x, y, z, r0, r1, h, seg = 6, col = 1, uv) => { const ring = r => Array.from({ length: seg }, (_, i) => { const a = i / seg * Math.PI * 2; return [x + Math.cos(a) * r, z + Math.sin(a) * r] }); loft(b, [[y, ring(r0)], [y + h, ring(r1)]], { col, uv }) }
/** The outline in map metres [x, y] as a ring [x, z]. */
export const plan = f => f.map(([x, y]) => [x, -y])
/** Quarter turns: makes a point function for side k (0..3) of a square tower; the side is drawn looking at +z. */
export const side = k => Object.assign(([x, y, z]) => k === 0 ? [x, y, z] : k === 1 ? [z, y, -x] : k === 2 ? [-x, y, -z] : [-z, y, x], { k })
/** bx() on side T of a square tower: x along that side, z = outwards. ox moves the tower's middle. */
export function sbox(b, T, x0, x1, y0, y1, z0, z1, col, f = 'lrubf', uv, ox = 0) { const p = T([x0, 0, z0]), q = T([x1, 0, z1]), m = ['lrbf', 'fblr', 'rlfb', 'bfrl'][T.k]; bx(b, Math.min(p[0], q[0]) + ox, Math.max(p[0], q[0]) + ox, y0, y1, Math.min(p[2], q[2]), Math.max(p[2], q[2]), col, uv, [...f].map(c => 'ud'.includes(c) ? c : m['lrbf'.indexOf(c)]).join('')) }
const GLASS = '#457f90', BAND = '#33616e'
/** Olaya Towers are twins: s = side of the white spine (+1 south, -1 north), roof, blade and tip = heights. The two open spines face each other. */
export function olaya(b0, id, lod, { s, roof, blade, tip, mast, crown = [18, 12], turn = 0, dx = 0, dz = 0 }) {
  // The outline in the map is drawn 14 degrees off: the tower is built straight first and then turned and moved into its real place.
  const bufs = {}, b = k => (bufs[k] ??= new (b0(k).constructor)()); twin(b, id, lod, { s, roof, blade, tip, mast, crown }); for (const k in bufs) b0(k).put(bufs[k], dx, 0, dz, turn)
}
function twin(b, id, lod, { s, roof, blade, tip, mast, crown }) {
  const g = b(id + '_glass'), W = lod ? g : b(id + '_white'), L = b(id + '_led'), C = b(id + (lod ? '_glass' : '_crown')), FL = 4.4, k = lod ? [0.9, 0.5] : undefined, n = Math.floor(roof / FL), top = n * FL
  const X = h => 23.9 - 1.2 * h / roof, Z = h => 23.2 - 1.6 * h / roof, zs = s * 23.2, zi = s * 16.4, wh = lod ? over(BAND, '#dfe3e4') : 1, dk = lod ? over(BAND, '#4a565c') : 0.22 // zs = outer edge of the spine, zi = its inner edge
  const ring = h => [[X(h), zs], [X(h), -s * Z(h)], [-X(h), -s * Z(h)], [-X(h), zs]]
  // bottom two floors are a glass hall behind columns
  loft(g, [[lod ? 0 : 8.8, ring(8.8)], [top, ring(top)]], { skip: i => lod && i % 2 === 0 }); lid(W, ring(top), top, lod ? wh.map(v => v * 0.5) : 0.6, k)
  if (!lod) { const r = ring(0).map(([x, z]) => [x * 0.93, z * 0.93]); loft(g, [[0, r], [8.8, r]], { v: [1.4, 4.2] }); lid(W, ring(8.8), 8.8, 0.8, k, -1); for (const x of [-1, 1]) { for (let i = 0; i < 6; i++) bx(W, x * 22.7 - 0.6, x * 22.7 + 0.6, 0, 8.8, -20.5 + i * 8.2 - 0.6, -20.5 + i * 8.2 + 0.6, 1, k, 'lrbf'); bx(W, x > 0 ? 19 : -28, x > 0 ? 28 : -19, 7.4, 8.4, -s * 14 - 9, -s * 14 + 9, 1, k, 'lrudbf') } for (const z of [-1, 1]) for (let i = 0; i < 7; i++) bx(W, -20.4 + i * 6.8 - 0.6, -20.4 + i * 6.8 + 0.6, 0, 8.8, z * 22.2 - 0.5, z * 21.4 + 0.5, 1, k, 'lrbf') }
  for (const x of [1, -1]) {
    const o = [x, 0, 0], E = (h, z, d = 0) => [x * (X(h) + d), h, z], dz = h => mix(-s * (Z(0) - 1), zi, Math.min(1, h / roof)) // dz = where the white bands stop on this floor
    // the slanted line between plain glass and white bands, lit at night
    if (!lod) beam(L, E(9, dz(9), 0.3), E(top, dz(top), 0.3), 0.7, 1, o)
    if (!lod) for (let i = 2; i <= n; i++) { const h = i * FL, z = dz(h); if (Math.abs(z - zi) < 0.6) continue; const d = 0.55, a = Math.min(z, zi), c = Math.max(z, zi), q = 1.15; face(W, [E(h, a, d), E(h, c, d), E(h - q, c, d), E(h - q, a, d)], o); face(W, [E(h, a, d), E(h, c, d), E(h, c), E(h, a)], [0, 1, 0]); face(W, [E(h - q, a, d), E(h - q, c, d), E(h - q, c), E(h - q, a)], [0, -1, 0], undefined, 0.8) }
    else for (let i = 0; i < n; i++) { const h0 = i * FL, h1 = h0 + FL, q = h1 - 1.15, f = h => -s * Z(h), w = s * 0.9, S = (a0, a1, c0, c1, y0, y1, m, u, c) => face(m, [E(y0, a0), E(y0, c0), E(y1, c1), E(y1, a1)], o, u, c) // side by side, never on top of each other: far away the depth buffer is coarse
      S(f(h0), f(h1), dz(h0), dz(h1), h0, h1, g); if (Math.abs(dz(h1) - zi) < 1) { S(dz(h0), dz(h1), zi, zi, h0, h1, g, k, wh); continue } S(dz(h0), dz(h1), dz(h0) + w, dz(h1) + w, h0, h1, L); S(dz(h0) + w, dz(q) + w, zi, zi, h0, q, g); S(dz(q) + w, dz(h1) + w, zi, zi, q, h1, g, k, wh) }
    // the open spine: dark recess, floor slabs, two white blades
    face(lod ? g : W, [E(lod ? 0 : 8.8, zi, lod ? 0 : 0.1), E(lod ? 0 : 8.8, zs, lod ? 0 : 0.1), E(top, zs, lod ? 0 : 0.1), E(top, zi, lod ? 0 : 0.1)], o, k, dk)
    if (!lod) for (let i = 2; i <= n; i++) bx(W, ...(x > 0 ? [X(top), X(i * FL) + 1.3] : [-X(i * FL) - 1.3, -X(top)]), i * FL - 0.7, i * FL, Math.min(zi, zs), Math.max(zi, zs), 1, k, 'lrud')
    for (const [z, h, w] of [[zs - s * 0.3, blade, 0.7], [zi, roof + 2, 0.8]]) { const A = [x * (X(0) + 0.4), 0, z], B = [x * (X(h) + 0.4), h, z]; const far = lod && z === zi; beam(lod && !far ? L : W, A, B, w * (lod ? 1.3 : 1), 2.6, o, far ? wh : 1, k, true) }
    if (!lod) beam(L, [x * (X(0) + 1.75), 10, zs - s * 0.3], [x * (X(blade) + 1.75), blade, zs - s * 0.3], 0.62, 0.14, o, 1)
    // pointed white fin next to the spine
    const f = x * (X(top) - 0.2), t = 0.9 * x, F = [[f, top, zi + s * 0.6], [f, top, zi - s * 12], [f, tip, zi + s * 0.2]]; face(W, F.map(p => [p[0] + t, p[1], p[2]]), o, k, wh); face(W, F, [-x, 0, 0], k, wh); if (!lod) face(W, [F[1], F[2], [F[2][0] + t, F[2][1], F[2][2]], [F[1][0] + t, F[1][1], F[1][2]]], [0, 0.3, -s], k, 0.9)
  }
  // crown: recessed storey that glows, under a tilted white roof plate
  { const x = X(top) - 3, z0 = -s * (Z(top) - 2.5), z1 = zi - s * 1, h0 = top + crown[0], h1 = top + crown[1]; for (const [p, q, o] of [[[-x, z0, h0], [x, z0, h0], [0, 0, -s]], [[x, z0, h0], [x, z1, h1], [1, 0, 0]], [[-x, z0, h0], [-x, z1, h1], [-1, 0, 0]], [[-x, z1, h1], [x, z1, h1], [0, 0, s]]]) face(C, [[p[0], top, p[1]], [q[0], top, q[1]], [q[0], q[2], q[1]], [p[0], p[2], p[1]]], o, k, lod ? over(BAND, '#5c6a74') : 1)
    const R = (u, v, d) => [u * (x + 3.4), mix(h1, h0 + 0.6, v) + d, mix(z1, z0 - s * 4, v)], c = [[-1, 0], [1, 0], [1, 1], [-1, 1]]; face(W, c.map(([u, v]) => R(u, v, 0.9)), [0, 1, 0], k, wh); if (!lod) face(W, c.map(([u, v]) => R(u, v, 0)), [0, -1, 0], k, 0.75); for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; face(W, [R(...p, 0), R(...q, 0), R(...q, 0.9), R(...p, 0.9)], [[0, 0, s], [1, 0, 0], [0, 0, -s], [-1, 0, 0]][i], k, wh) }
    if (!lod) { const q = (u0, u1, v0, v1) => face(W, [R(u0, v0, 0.96), R(u1, v0, 0.96), R(u1, v1, 0.96), R(u0, v1, 0.96)], [0, 1, 0], undefined, 0.07); for (const [v0, v1] of [[0.05, 0.42], [0.5, 0.66], [0.72, 0.84]]) for (const [u0, u1] of [[-0.86, -0.6], [-0.48, -0.06], [0.06, 0.48], [0.6, 0.86]]) q(u0, u1, v0, v1); for (let i = 0; i < 9; i++) q(-0.86 + i * 0.195, -0.77 + i * 0.195, 0.89, 0.985) // openings in the roof plate
      for (let i = 0; i < 6; i++) { const u = -x + 3 + i * (2 * x - 6) / 5, H0 = Math.min(h0, h1) - 3; bx(W, u - 0.35, u + 0.35, top, H0, s > 0 ? z0 - 0.4 : z0 - 0.1, s > 0 ? z0 + 0.1 : z0 + 0.4, 0.9, k, 'lrbf') } } }
  if (mast) { rod(W, X(top) - 1, top, zi, 0.7, 0.5, tip - top, lod ? 4 : 8, wh, k); rod(W, X(top) - 1, tip, zi, 0.45, 0.1, mast - tip, lod ? 3 : 6, wh, k) }
}
export const olayaMaterials = id => ({ [id + '_glass']: kit.curtain({ bay: 1.5, floor: 4.4, glass: GLASS, frame: '#8fb0ba', mullion: 0.06, transom: 0.12, spandrel: 1.1, spandrelColor: BAND, vary: 0.1, lit: 0.2, glow: 1, litColor: '#f2e6c4', seed: id.length + id.charCodeAt(id.length - 1) }), [id + '_white']: kit.solid({ color: '#e9ecec', rough: 0.45 }), [id + '_led']: kit.solid({ color: '#eceff0', glow: 2.2, glowColor: '#dcebff' }), [id + '_crown']: kit.solid({ color: '#5c6a74', rough: 0.3, metal: 0.4, glow: 0.13, glowColor: '#ff4a38' }) })
