// Builds the shapes of one 400 m cell from its json. Plain numbers only: runs in the Web Worker and in Node, never touches three.js.
// Map metres (x east, y north) become three.js (x, height, -y), measured from the cell's south-west corner.
import earcut from '../node_modules/three/src/extras/lib/earcut.js'
import { Buf } from './buf.js'
import { rng } from './shared.js'
export const KERB = 0.15, SHOP_H = 4.8, SHOP_W = 5.6, CELL = 400
export const FACADE = { stone: [3.6, 3.6], panel: [5.4, 3.7], glass: [3.4, 3.9], sandy: [4.2, 3.5], dark: [4.4, 3.8], villa: [4.4, 3.5], pink: [5.2, 5.2], podium: [6.4, 8] }
/** layers of the two texture arrays; G = ground, W = walls */
export const G = { asphalt: 0, walk: 1, pave: 2, sand: 3, grass: 4, concrete: 5, leaves: 6 }, GS = [8, 4, 6.4, 10, 6, 2, 2] // metres per repeat
export const W = { stone: 0, panel: 1, glass: 2, sandy: 3, dark: 4, villa: 5, pink: 6, podium: 7, concrete: 8, sheet: 9, shop: 10, plain: 14, metal: 15, retain: 16 }
const pts = f => { const o = []; for (let i = 0; i + 1 < f.length; i += 2) o.push([f[i], f[i + 1]]); return o }
export const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1] } return a / 2 }
const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
/** a Buf whose corners also remember their texture layer and a random seed */
export class LBuf extends Buf {
  constructor() { super(); this.l = []; this.layer = 0; this.seed = 0 }
  v(...a) { this.l.push(this.layer, this.seed, 0, 0); return super.v(...a) }
  on(layer, seed = 0) { this.layer = layer; this.seed = seed; return this }
  /** compact typed arrays that can be handed over without copying */
  pack(tight = true) {
    const n = this.count, N = new Int8Array(n * 4), C = new Uint8Array(n * 4); let r = 0
    for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) { N[i * 4 + k] = Math.round(this.n[i * 3 + k] * 127); C[i * 4 + k] = Math.max(0, Math.min(255, Math.round(this.c[i * 3 + k] * 127.5))) } C[i * 4 + 3] = 255 }
    const P = new Float32Array(this.p); let a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], P[i + k]); b[k] = Math.max(b[k], P[i + k]) } r = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2
    return { position: P, normal: N, uv: new Float32Array(this.u), color: C, layer: new Uint8Array(this.l), index: n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), sphere: n ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, r] : [0, 0, 0, 0] }
  }
}
export function flat(buf, polys, y, col = 1, size = 1) { // polygons with holes, seen from above
  for (const q of polys) {
    let o = pts(q[0]); if (o.length < 3) continue; if (area(o) < 0) o.reverse(); const hs = q.slice(1).map(pts).filter(h => h.length > 2), all = [o, ...hs].flat(), at = []; let k = o.length; for (const h of hs) { at.push(k); k += h.length }
    const f = earcut(all.flat(), at.length ? at : null, 2), s = buf.count; for (const p of all) buf.v(p[0], y, -p[1], 0, 1, 0, p[0] / size, p[1] / size, col)
    for (let i = 0; i < f.length; i += 3) { const [a, b, c] = [all[f[i]], all[f[i + 1]], all[f[i + 2]]]; (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? buf.tri(s + f[i], s + f[i + 1], s + f[i + 2]) : buf.tri(s + f[i], s + f[i + 2], s + f[i + 1]) }
  }
}
/** a ribbon along a line; f has 2 numbers a point, or 3 with height (d3) */
export function strip(buf, f, w, y, col = 1, len = 1, d3 = false) {
  const st = d3 ? 3 : 2, p = []; for (let i = 0; i + st - 1 < f.length; i += st) p.push([f[i], f[i + 1], d3 ? f[i + 2] : 0]); let d = 0
  for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], L = dist(a, b); if (L < 0.02) continue; const nx = (-(b[1] - a[1]) / L) * w / 2, ny = ((b[0] - a[0]) / L) * w / 2; buf.quad([a[0] - nx, a[2] + y, -(a[1] - ny)], [b[0] - nx, b[2] + y, -(b[1] - ny)], [b[0] + nx, b[2] + y, -(b[1] + ny)], [a[0] + nx, a[2] + y, -(a[1] + ny)], [0, 1, 0], [d / len, 0, (d + L) / len, 1], col); d += L }
}
const TINT = { stone: [[1, 1, 1], [1.05, 0.98, 0.9], [0.92, 0.9, 0.88]], panel: [[1, 1, 1], [0.86, 0.9, 0.95], [1, 0.96, 0.9]], glass: [[1, 1, 1], [0.86, 1, 1.02], [0.9, 0.94, 1.05]], sandy: [[1, 1, 1], [1.1, 1.02, 0.94], [0.88, 0.86, 0.84]], dark: [[1, 1, 1], [1.2, 1.14, 1.05]], villa: [[1, 1, 1], [0.94, 0.9, 0.84], [1.04, 1.02, 1], [0.9, 0.84, 0.76]], pink: [[1, 1, 1]], podium: [[1, 1, 1]] }
/** one building. fronts: 3D shop fronts already placed on it, so the painted ones leave that piece free */
export function building(buf, b, lod, fronts = []) {
  const o = pts(b.p[0] && b.p[0].length ? b.p[0] : b.p); if (o.length < 3) return; if (area(o) < 0) o.reverse(); const st = FACADE[b.s] ? b.s : 'stone', near = lod === 0, [bw, fh] = FACADE[st], R = rng((b.v || 0) * 7 + 13), tint = TINT[st][Math.floor(R() * TINT[st].length)], sd = Math.floor(R() * 255), y0 = 0.1, base = b.shop ? SHOP_H : 0, par = near ? Math.min(1.1, b.h * 0.08) : 0, floors = Math.max(1, Math.round((b.h - base - par) / fh)), oi = Math.floor(R() * 4), oj = Math.floor(R() * 4), top = b.h - par
  const tr = st === 'glass' || st === 'panel' ? 0.82 : st === 'dark' ? 0.36 : null, trimC = tr ? [tr, tr, tr * 1.02] : [tint[0] * 0.9, tint[1] * 0.82, tint[2] * 0.68]
  let run = Math.floor(R() * 16)
  for (let i = 0; i < o.length; i++) {
    const a = o[i], c = o[(i + 1) % o.length], l = dist(a, c); if (l < 0.05) continue; const nx = (c[1] - a[1]) / l, ny = -(c[0] - a[0]) / l, N = [nx, 0, -ny], P = (p, y, k = 0) => [p[0] + nx * k, y, -(p[1] + ny * k)], bays = l < bw * 0.55 ? 0 : Math.max(1, Math.round(l / bw)), u0 = oi / 4, u1 = bays ? u0 + bays / 4 : u0 + 0.012
    buf.on(W[st], sd).quad(P(a, base || y0), P(c, base || y0), P(c, top), P(a, top), N, [u0, oj / 4, u1, (oj + floors) / 4], tint)
    if (par) buf.quad(P(a, top), P(c, top), P(c, b.h), P(a, b.h), N, [u0, 0.985, u0 + 0.012, 0.995], tint)
    if (base) { // painted shop fronts, 4 to a texture layer
      const n = Math.max(1, Math.round(l / SHOP_W)), cut = fronts.filter(f => Math.abs((f[0] - a[0]) * nx + (f[1] - a[1]) * ny) < 1.5).map(f => { const t = ((f[0] - a[0]) * (c[0] - a[0]) + (f[1] - a[1]) * (c[1] - a[1])) / l; return [t - f[2] / 2, t + f[2] / 2] }).filter(q => q[1] > 0 && q[0] < l)
      if (l < 2.6) buf.on(W.concrete).quad(P(a, y0), P(c, y0), P(c, base), P(a, base), N, [0, 0, l / 2, 2.4], trimC)
      else for (let k = 0; k < n; k++, run++) { const s0 = (k / n) * l, s1 = ((k + 1) / n) * l, seg = [[s0, s1]]; for (const q of cut) for (let m = seg.length - 1; m >= 0; m--) { const [e, f] = seg[m]; if (q[0] < f && q[1] > e) { seg.splice(m, 1); if (q[0] - e > 0.3) seg.push([e, q[0]]); if (f - q[1] > 0.3) seg.push([q[1], f]) } }
        for (const [e, f] of seg) { const q = run % 16, whole = f - e > (s1 - s0) * 0.98, A = lerp(a, c, e / l), C = lerp(a, c, f / l), U = (q & 1) * 0.5, V = q & 2 ? 0 : 0.5; if (whole) buf.on(W.shop + (q >> 2), sd).quad(P(A, y0), P(C, y0), P(C, base), P(A, base), N, [U + 0.001, V + 0.001, U + 0.499, V + 0.499], 1); else buf.on(W.concrete).quad(P(A, y0), P(C, y0), P(C, base), P(A, base), N, [0, 0, (f - e) / 2, 2.4], trimC) } }
    }
    if (!near || l < 3) continue
    const an = Math.atan2(c[1] - a[1], c[0] - a[0]), mx = (a[0] + c[0]) / 2, my = (a[1] + c[1]) / 2, slab = (y, h, d, col, ex = 0) => buf.on(W.concrete).box(mx + nx * (d / 2 - 0.02), y, -(my + ny * (d / 2 - 0.02)), l + ex, h, d, an, col, 0.25)
    slab(b.h - 0.34, 0.42, st === 'villa' ? 0.18 : 0.4, trimC, 0.3)
    if (!b.shop && st !== 'pink') continue
    if (base) slab(base - 0.1, 0.22, 1.25, trimC, 0.1)
    if (st === 'stone' || st === 'sandy') for (let f = 1; f < floors; f += st === 'stone' ? 3 : 1) slab(base + ((top - base) * f) / floors - 0.12, 0.24, st === 'stone' ? 0.32 : 0.55, trimC)
    if ((st === 'glass' || st === 'dark' || st === 'panel') && bays > 1) for (let k = 0; k <= bays; k += st === 'panel' ? 2 : 1) { const q = lerp(a, c, k / bays); buf.box(q[0] + nx * 0.2, base, -(q[1] + ny * 0.2), 0.14, top - base, 0.4, an, trimC, 0.25, 13) }
    if (st === 'pink') for (let k = 0; k <= bays; k++) { const q = lerp(a, c, k / bays); buf.box(q[0] + nx * 0.25, 0.1, -(q[1] + ny * 0.25), 1.1, b.h - 0.4, 0.55, an, [0.92, 0.6, 0.5], 0.25, 13) }
  }
  const g = 0.72 + R() * 0.24, f = earcut(o.flat(), null, 2), s = buf.on(W.concrete).count, ry = b.h - (par ? 0.5 : 0); for (const p of o) buf.v(p[0], ry, -p[1], 0, 1, 0, p[0] / 8, p[1] / 8, g, g * 0.97, g * 0.92); for (let i = 0; i < f.length; i += 3) { const [a, c, e] = [o[f[i]], o[f[i + 1]], o[f[i + 2]]]; (c[0] - a[0]) * (e[1] - a[1]) - (c[1] - a[1]) * (e[0] - a[0]) > 0 ? buf.tri(s + f[i], s + f[i + 1], s + f[i + 2]) : buf.tri(s + f[i], s + f[i + 2], s + f[i + 1]) }
  if (near && b.h < 60) { // stair house, water tank and air conditioners on the roof
    const c = o.reduce((q, p) => [q[0] + p[0] / o.length, q[1] + p[1] / o.length], [0, 0]), an = Math.atan2(o[1][1] - o[0][1], o[1][0] - o[0][0]), y = b.h - 0.5, sz = Math.min(4, Math.sqrt(Math.abs(area(o))) * 0.24); buf.box(c[0], y, -c[1], sz, 2.7, sz * 1.2, an, trimC, 0.25); if (st !== 'glass') buf.cyl(c[0] + sz * 0.95, y + 0.6, -c[1] + sz * 0.4, 0.75, 0.75, 1.5, 8, [0.95, 0.95, 0.93]); if (b.shop) for (let k = 0; k < 4; k++) buf.box(c[0] + (R() - 0.5) * sz * 3, y, -c[1] + (R() - 0.5) * sz * 3, 1.6, 1.2, 1.1, an, [0.72, 0.73, 0.73], 0.25)
  }
}
const JERSEY = [[-0.3, 0], [0.3, 0], [0.3, 0.1], [0.14, 0.36], [0.1, 0.86], [-0.1, 0.86], [-0.14, 0.36], [-0.3, 0.1]]
function jersey(buf, x, y, a, l, red) { const c = Math.cos(a), s = Math.sin(a), h = l / 2 - 0.02, P = (t, q) => [x + c * t - s * q[0], q[1], -(y + s * t + c * q[0])]; for (let k = 1; k < 8; k++) { const p = JERSEY[k], q = JERSEY[(k + 1) % 8], nx = q[1] - p[1], ny = -(q[0] - p[0]), m = Math.hypot(nx, ny) || 1; buf.quad(P(h, p), P(-h, p), P(-h, q), P(h, q), [(-s * nx) / m, ny / m, (-c * nx) / m], [0, 0, l / 4, 0.2], red) } for (const e of [1, -1]) { const n = [c * e, 0, -s * e], v = buf.count; JERSEY.forEach(q => buf.v(...P(h * e, q), ...n, 0, 0, ...red)); for (let k = 1; k < 7; k++) e > 0 ? buf.tri(v, v + k, v + k + 1) : buf.tri(v, v + k + 1, v + k) } }

/** the whole cell. J = its json, ox/oy = its corner. Returns packed groups, lists for the repeated things and the solid edges for the physics */
export function buildCell(J, ox, oy, { lod = 0, custom = null } = {}) {
  const g = new LBuf(), w = new LBuf(), m = new LBuf(), near = lod === 0, mv = (f, d3) => { const o = new Array(f.length), st = d3 ? 3 : 2; for (let i = 0; i < f.length; i++) { const k = i % st; o[i] = k === 0 ? f[i] - ox : k === 1 ? f[i] - oy : f[i] } return o }, poly = q => q.map(r => mv(r)), A = k => J[k] || [], polys = k => A(k).map(poly)
  for (const [k, l, y, c] of near ? [['road', G.asphalt, 0, 1], ['walk', G.walk, KERB, 1], ['pave', G.pave, KERB, 0.94], ['soil', G.grass, KERB, 1], ['sand', G.sand, KERB, 1]] : [['road', G.asphalt, 0, 1], ['walk', G.walk, 0.05, 1], ['pave', G.pave, 0.05, 0.94], ['soil', G.grass, 0.05, 1], ['sand', G.sand, 0.05, 1]]) flat(g.on(l), polys(k), y, c, GS[l])
  // roads in cuttings and on flyovers
  for (const s of A('strips')) { const L = mv(s.l, true), R = mv(s.r, true), n = Math.min(L.length, R.length) / 3; g.on(G.asphalt); for (let i = 0; i + 1 < n; i++) { const p = (f, k) => [f[k * 3], f[k * 3 + 2], -f[k * 3 + 1]], a = p(R, i), b = p(R, i + 1), c = p(L, i + 1), d = p(L, i), q = g.count, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; let N = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; const l = Math.hypot(...N) || 1; N = N.map(e => (e / l) * Math.sign(N[1] || 1)); for (const e of [a, b, c, d]) g.v(...e, ...N, e[0] / 8, -e[2] / 8, 1); (N[1] > 0) === (uz * vx - ux * vz > 0) ? g.i.push(q, q + 1, q + 2, q, q + 2, q + 3) : g.i.push(q, q + 2, q + 1, q, q + 3, q + 2)
      if (s.layer > 0) { const t = 1.3, lo = e => [e[0], e[1] - t, e[2]], cc = [0.8, 0.79, 0.76]; w.on(W.concrete).oquad([lo(a), lo(b), lo(c), lo(d)], [0, -1, 0], [0.5, 0.49, 0.47]); const nl = Math.hypot(ux, uz) || 1, sn = [uz / nl, 0, -ux / nl], out = (vx * sn[0] + vz * sn[2]) > 0 ? -1 : 1; w.oquad([lo(a), lo(b), b, a], [sn[0] * out, 0, sn[2] * out], cc); w.oquad([lo(d), lo(c), c, d], [-sn[0] * out, 0, -sn[2] * out], cc) } } }
  for (const s of A('deckwalls')) { const f = s.p, par = s.kind === 'parapet', d = par ? 0.28 : 0.45, cc = par ? [0.86, 0.84, 0.8] : [0.78, 0.75, 0.69]; let run = 0; for (let i = 0; i + 7 < f.length; i += 4) { const a = [f[i] - ox, f[i + 1] - oy], b = [f[i + 4] - ox, f[i + 5] - oy], l = dist(a, b); if (l < 0.05) continue; const nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, P = (p, z, k) => [p[0] - nx * k, z, -(p[1] - ny * k)], uv = [0, f[i + 2] / 2, l / 2, f[i + 3] / 2]; const tall = s.kind === 'retaining' && Math.max(f[i + 3] - f[i + 2], f[i + 7] - f[i + 6]) > 1.1; w.on(tall ? W.retain : W.concrete).oquad([P(a, f[i + 2], 0), P(b, f[i + 6], 0), P(b, f[i + 7], 0), P(a, f[i + 3], 0)], [nx, 0, -ny], tall ? [1, 1, 1] : cc)
    if (tall) w.u.splice(-8, 8, run / 4, 0, (run + l) / 4, 0, (run + l) / 4, 1, run / 4, 1); else w.u.splice(-8, 8, uv[0], uv[1], uv[2], f[i + 6] / 2, uv[2], f[i + 7] / 2, uv[0], uv[3]); run += l; w.on(W.concrete); w.oquad([P(a, f[i + 3], 0), P(b, f[i + 7], 0), P(b, f[i + 7], d), P(a, f[i + 3], d)], [0, 1, 0], [0.95, 0.93, 0.88]); if (par) w.oquad([P(a, f[i + 2], d), P(b, f[i + 6], d), P(b, f[i + 7], d), P(a, f[i + 3], d)], [-nx, 0, ny], cc) } }
  for (const c of A('covers')) { const p = poly(c.p), o = pts(p[0]); if (area(o) < 0) o.reverse(); w.on(W.concrete); const s = w.count, t0 = w.i.length; flat(w, p, c.z0, [0.55, 0.54, 0.51], 2); for (let i = s; i < w.count; i++) w.n[i * 3 + 1] = -1; for (let i = t0; i < w.i.length; i += 3) [w.i[i], w.i[i + 1]] = [w.i[i + 1], w.i[i]]; const s1 = w.count; flat(w, p, c.z1 - 0.06, [0.7, 0.69, 0.66], 2); for (let i = 0; i < o.length; i++) { const a = o[i], b = o[(i + 1) % o.length], l = dist(a, b); if (l < 0.05) continue; w.quad([a[0], c.z0, -a[1]], [b[0], c.z0, -b[1]], [b[0], c.z1 - 0.06, -b[1]], [a[0], c.z1 - 0.06, -a[1]], [(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l], [0, 0, l / 2, 0.6], [0.84, 0.82, 0.78]) } void s1 }
  // buildings
  const fr = {}; for (const s of A('shops')) (fr[s.b] ||= []).push([s.x - ox, s.y - oy, s.w]); const cols = [], poles = []
  A('buildings').forEach((b, i) => { const q = { ...b, p: poly(Array.isArray(b.p[0]) ? b.p : [b.p]) }; if (custom && custom(q, lod)) { } else building(w, q, lod, near ? fr[i] : undefined); if (!near) return; let o = pts(Array.isArray(b.p[0]) ? b.p[0] : b.p); if (area(o) < 0) o.reverse(); for (let k = 0; k < o.length; k++) cols.push(o[k][0], o[k][1], o[(k + 1) % o.length][0], o[(k + 1) % o.length][1], Math.min(b.h, 14), 0.8, -0.4, 0, 0) })
  if (!near) return { ground: g.pack(), walls: w.pack() }
  // kerbs: open lines with the road on the left
  g.on(G.concrete); for (const f of A('curbs')) { const p = pts(mv(f)); let d = 0; for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], l = dist(a, b); if (l < 0.03) continue; const x = -(b[1] - a[1]) / l, y = (b[0] - a[0]) / l, H = KERB + 0.012, k = 0.2, P = (q, h, e) => [q[0] - x * e, h, -(q[1] - y * e)]; g.oquad([P(a, 0, 0), P(b, 0, 0), P(b, H, 0), P(a, H, 0)], [x, 0, -y], 1.02); g.u.splice(-8, 8, d / 2, 0, (d + l) / 2, 0, (d + l) / 2, 0.1, d / 2, 0.1); g.oquad([P(a, H, 0), P(b, H, 0), P(b, H, k), P(a, H, k)], [0, 1, 0], 1.12); g.u.splice(-8, 8, d / 2, 0, (d + l) / 2, 0, (d + l) / 2, 0.1, d / 2, 0.1); d += l } }
  // paint: tyre wear first, white lines on top of it
  const wear = (f, d3) => { const st = d3 ? 3 : 2, n = f.length / st; m.on(1); for (const o of [-0.82, 0.82]) { const q = []; for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1) * st, b = Math.min(n - 1, i + 1) * st, l = Math.hypot(f[b] - f[a], f[b + 1] - f[a + 1]) || 1; q.push(f[i * st] - ((f[b + 1] - f[a + 1]) / l) * o, f[i * st + 1] + ((f[b] - f[a]) / l) * o); if (d3) q.push(f[i * st + 2]) } strip(m, q, 0.85, 0.006, 1, 9, d3) } strip(m, f, 0.7, 0.007, 1, 5, d3) }
  for (const f of A('wear')) wear(mv(f)); for (const f of A('wear3')) wear(mv(f, true), true); m.on(0); const white = 0.86
  for (const f of A('dash')) strip(m, mv(f), 0.15, 0.012, white, 3); for (const f of A('solid')) strip(m, mv(f), 0.16, 0.012, white * 0.96, 3); for (const f of A('dash3')) strip(m, mv(f, true), 0.15, 0.014, white, 3, true); for (const f of A('solid3')) strip(m, mv(f, true), 0.16, 0.014, white * 0.96, 3, true)
  for (const [X0, Y0, a, wd] of A('zebra')) { const x = X0 - ox, y = Y0 - oy, c = Math.cos(a), s = Math.sin(a); for (let o = -wd / 2 + 0.7; o < wd / 2 - 0.5; o += 1.05) { const X = x + c * 2.4 - s * o, Y = y + s * 2.4 + c * o; strip(m, [X - c * 1.7, Y - s * 1.7, X + c * 1.7, Y + s * 1.7], 0.55, 0.013, white, 3) } strip(m, [x + c * 5.6 - s * (wd / 2 - 0.6), y + s * 5.6 + c * (wd / 2 - 0.6), x + c * 5.6 + s * (wd / 2 - 0.6), y + s * 5.6 - c * (wd / 2 - 0.6)], 0.42, 0.013, white, 3) }
  // barriers, fences, hedges, poles of signs and lights
  A('jersey').forEach(([x, y, a, l], i) => { jersey(w.on(W.concrete), x - ox, y - oy, a, l, i % 2 ? [0.92, 0.9, 0.86] : [0.84, 0.82, 0.78]); const c = Math.cos(a) * l / 2, s = Math.sin(a) * l / 2; cols.push(x - c, y - s, x + c, y + s, 6, 0.6, 0, 0, 0) })
  for (const [x, y, a, l] of A('fence')) { w.on(W.sheet).box(x - ox, 0.1, -(y - oy), l, 2.2, 0.06, a, [0.86, 0.87, 0.87], 0.0625); w.on(W.metal).box(x - ox - Math.cos(a) * l / 2, 0.1, -(y - oy - Math.sin(a) * l / 2), 0.08, 2.3, 0.1, a, [0.5, 0.5, 0.5]) }
  for (const q0 of A('hedge')) { const q = poly(q0); flat(g.on(G.leaves), [q], 0.52, 1, 2); const p = pts(q[0]); if (area(p) < 0) p.reverse(); let d = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = dist(a, b); if (l < 0.03) continue; g.quad([a[0], KERB, -a[1]], [b[0], KERB, -b[1]], [b[0], 0.52, -b[1]], [a[0], 0.52, -a[1]], [(b[1] - a[1]) / l, 0, (b[0] - a[0]) / l], [d / 2, 0, (d + l) / 2, 0.2], 0.8); d += l } }
  const steel = [0.62, 0.64, 0.66]; w.on(W.metal); for (const [X, Y, a, wd, , z = 0] of A('signs')) { const x = X - ox, y = Y - oy, c = Math.cos(a), s = Math.sin(a), off = wd / 2 + 1.1, px = x + s * off, py = y - c * off; w.cyl(px, Math.min(0, z), -py, 0.2, 0.16, 7.6 + Math.abs(z), 10, steel); w.box(x + s * (off / 2 - 1.2), z + 7.05, -(y - c * (off / 2 - 1.2)), 0.16, 0.18, off + 3.4, a, steel); w.box(x, z + 5.4, -y, 0.1, 3.6, 9.6, a, [0.55, 0.56, 0.57]); poles.push(px + ox, py + oy, 0.22) }
  for (const r of A('walls')) for (let i = 0; i + 3 < r.length; i += 2) cols.push(r[i], r[i + 1], r[i + 2], r[i + 3], 6, 0.6, 0, 0, 0)
  for (const s of A('shops')) { const c = Math.cos(s.a), d = Math.sin(s.a), h = Math.max(4.4, s.w) / 2, X = (u, v) => s.x - d * u - c * v, Y = (u, v) => s.y + c * u - d * v; for (const [a, b] of [[[-h, 0.3], [h, 0.3]], [[-h + 0.3, 0.3], [-h + 0.3, 3.3]], [[h - 0.3, 0.3], [h - 0.3, 3.3]]]) cols.push(X(...a), Y(...a), X(...b), Y(...b), 6, 0.6, 0, 0, 0) } // the front and both sides of a shop
  for (const s of A('deckwalls')) for (let i = 0; i + 7 < s.p.length; i += 4) cols.push(s.p[i], s.p[i + 1], s.p[i + 4], s.p[i + 5], 6, 0.5, 0.25, 0, s.layer)
  for (const p of A('trees')) poles.push(p[0], p[1], 0.17); for (const p of A('palms')) poles.push(p[0], p[1], 0.27); for (const p of A('lamps')) if (!p[4]) poles.push(p[0], p[1], 0.18)
  return { ground: g.pack(), paint: m.pack(), walls: w.pack(), cols: new Float32Array(cols), poles: new Float32Array(poles), trees: A('trees'), palms: A('palms'), lamps: A('lamps'), cars: A('cars'), signs: A('signs'), shops: A('shops'), walks: A('walks') }
}
