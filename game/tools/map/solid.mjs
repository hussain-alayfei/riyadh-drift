// Is everything solid that the player sees, and does he see everything that is solid? A small map (0.4 m per point) of every 400 m cell: from the lanes
// the car spreads over all ground that it can reach between the solid things of js/cellgeo.js, the landmarks, metro, entrances and poles.
// node --max-old-space-size=6000 tools/map/solid.mjs king_fahd [--dir levels]
//   seen, not solid   something drawn 0.35 to 1.3 m above the street that the car can drive into
//   solid, not seen   the car is stopped where nothing is drawn within 0.8 m
//   open side         on a bridge or in a cut: the car can leave the road where it is more than 0.5 m above or below the street
import path from 'node:path'; import { fileURLToPath } from 'node:url'
import { buildCell } from '../../js/cellgeo.js'; import { marksOf } from '../../js/marks.js'; import { load, drawn, lights } from './overlap.mjs'; import { rings } from '../../js/landmarks/_rings.js'
const H = Math.hypot, C = 400, R = 0.4, M = 12, W = Math.round((C + 2 * M) / R), HALF = 0.95, turned = (o, f) => { const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0); return f.map(([x, y]) => [o.x + x * c - y * s, o.y + x * s + y * c]) }
/** all solid walls [ax, ay, bx, by, thickness, inset, layer] and poles [x, y, r], as the game builds them */
export async function solids(V) {
  const { L } = V, S = [], P = [], ring = (w, t, ins, l) => w.forEach((a, i) => { const b = w[(i + 1) % w.length]; S.push([...a, ...b, t, ins, l]) })
  for (const { i, j, J } of V.cells) { const g = buildCell(J, i * C, j * C, {}); for (let k = 0; k < g.cols.length; k += 9) { const q = g.cols; S.push([q[k], q[k + 1], q[k + 2], q[k + 3], q[k + 5], q[k + 6], q[k + 8]]) } for (let k = 0; k < g.poles.length; k += 3) P.push([g.poles[k], g.poles[k + 1], g.poles[k + 2]]) }
  for (const m of V.marks) for (const f of rings(m.mod)) ring(turned(m, f), 0.6, -0.3, 0)
  for (const c of marksOf(V.marks, C).values()) for (const [k, r] of [['palms', 0.27], ['trees', 0.17]]) for (const p of c[k]) if (p.y < 1) P.push([p.x, -p.z, r * p.s])
  for (const p of lights(L)) P.push([p.x, p.y, 0.14])
  if (L.rails?.length) for (const w of V.metro.walls) for (const l of w.layer ? [0, w.layer] : [0]) ring(w, 0.5, -0.25, l)
  if (V.gates) for (const d of V.gates.doors) for (const w of V.gates.E.wallsOf(d)) ring(w, 0.5, -0.25, 0)
  return { S, P }
}
/** distance to the nearest marked point, in metres (two sweeps) */
function far(m) { const D = new Float32Array(W * W).fill(99), a = R, b = R * 1.414; for (let i = 0; i < W * W; i++) if (m[i]) D[i] = 0
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; D[i] = Math.min(D[i], D[i - 1] + a, D[i - W] + a, D[i - W - 1] + b, D[i - W + 1] + b) }
  for (let y = W - 2; y > 0; y--) for (let x = W - 2; x > 0; x--) { const i = y * W + x; D[i] = Math.min(D[i], D[i + 1] + a, D[i + W] + a, D[i + W + 1] + b, D[i + W - 1] + b) } return D }
const band = (t, h0, h1) => { let p = t; for (const [v, s] of [[h1, 1], [h0, -1]]) { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], u = s * (v - a[2]), w = s * (v - b[2]); if (u >= 0) o.push(a); if (u >= 0 !== w >= 0) { const k = u / (u - w); o.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, v]) } } p = o } return p }

export async function player(V) {
  const { L } = V, E = await import('../../js/landmarks/metro_entrance.js'); if (L.rails?.length) V.gates = { E, doors: E.doorsOf(L) }
  const G = drawn(V, { get: () => [0.35, 1.3] }), { S, P } = await solids(V), out = [], cell = new Map(), key = (i, j) => i * 100003 + j, put = (k, x0, y0, x1, y1, v) => { for (let i = Math.floor((x0 - M) / C); i <= Math.floor((x1 + M) / C); i++) for (let j = Math.floor((y0 - M) / C); j <= Math.floor((y1 + M) / C); j++) { const q = key(i, j); if (!cell.has(q)) cell.set(q, { S: [], P: [], T: [], l: [], d: [] }); cell.get(q)[k].push(v) } }
  for (const s of S) put('S', Math.min(s[0], s[2]), Math.min(s[1], s[3]), Math.max(s[0], s[2]), Math.max(s[1], s[3]), s); for (const p of P) put('P', p[0], p[1], p[0], p[1], p)
  for (let k = 0; k < G.s.length; k++) { const o = k * 9, p = G.p; put('T', Math.min(p[o], p[o + 3], p[o + 6]), Math.min(p[o + 1], p[o + 4], p[o + 7]), Math.max(p[o], p[o + 3], p[o + 6]), Math.max(p[o + 1], p[o + 4], p[o + 7]), k) }
  for (const l of L.lanes || []) for (let k = 0; k + 3 < l.p.length; k += 2) { const n = Math.max(1, Math.ceil(H(l.p[k + 2] - l.p[k], l.p[k + 3] - l.p[k + 1]) / 8)); for (let q = 0; q < n; q++) { const x = l.p[k] + ((l.p[k + 2] - l.p[k]) * q) / n, y = l.p[k + 1] + ((l.p[k + 3] - l.p[k + 1]) * q) / n, z = l.z ? l.z[k / 2] : 0; put('l', x, y, x, y, [x, y, z, l.layer]) } }
  for (const { i, j, J } of V.cells) for (const s of J.strips || []) for (let k = 0; k + 5 < s.l.length; k += 3) { const q = [s.l.slice(k, k + 3), s.l.slice(k + 3, k + 6), s.r.slice(k + 3, k + 6), s.r.slice(k, k + 3)]; put('d', Math.min(...q.map(p => p[0])), Math.min(...q.map(p => p[1])), Math.max(...q.map(p => p[0])), Math.max(...q.map(p => p[1])), { q, l: s.layer }) }
  const place = (kind, what, d, x, y, l) => { for (let i = out.length - 1; i >= Math.max(0, out.length - 900); i--) { const q = out[i]; if (q.kind === kind && q.what === what && H(q.x - x, q.y - y) < 12) { q.n++; if (d > q.d) Object.assign(q, { d, x, y }); return } } out.push({ kind, what, d, x, y, l, n: 1 }) }
  for (const { i, j, J } of V.cells) {
    const shops = (J.shops || []).map(s => [s.x, s.y, s.w / 2 + 1.2]), c = cell.get(key(i, j)); if (!c) continue; const x0 = i * C - M, y0 = j * C - M, at = (x, y) => { const u = Math.floor((x - x0) / R), v = Math.floor((y - y0) / R); return u < 0 || v < 0 || u >= W || v >= W ? -1 : v * W + u }, mine = k => { const u = k % W, v = (k - u) / W; return u * R >= M && v * R >= M && u * R < C + M && v * R < C + M }
    const line = (m, a, b, v) => { const n = Math.max(1, Math.ceil(H(b[0] - a[0], b[1] - a[1]) / (R * 0.6))); for (let q = 0; q <= n; q++) { const k = at(a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n); if (k >= 0) m[k] = v } }
    const fill = (m, q, f) => { const xs = q.map(p => p[0]), ys = q.map(p => p[1]); for (let y = Math.max(0, Math.floor((Math.min(...ys) - y0) / R)); y <= Math.min(W - 1, (Math.max(...ys) - y0) / R); y++) for (let x = Math.max(0, Math.floor((Math.min(...xs) - x0) / R)); x <= Math.min(W - 1, (Math.max(...xs) - x0) / R); x++) { const X = x0 + (x + 0.5) * R, Y = y0 + (y + 0.5) * R; let inn = false; for (let a = 0, b = q.length - 1; a < q.length; b = a++) if (q[a][1] > Y !== q[b][1] > Y && X < ((q[b][0] - q[a][0]) * (Y - q[a][1])) / (q[b][1] - q[a][1]) + q[a][0]) inn = !inn; if (inn) f(y * W + x) } }
    const Z = { '-1': new Float32Array(W * W).fill(NaN), 1: new Float32Array(W * W).fill(NaN) }; for (const d of c.d) { const z = d.q.reduce((s, p) => s + p[2], 0) / 4, m = Z[d.l]; fill(m, d.q, k => { if (!(Math.abs(m[k]) < Math.abs(z))) m[k] = z }) }
    for (const lay of [0, -1, 1]) {
      const seeds = c.l.filter(p => p[3] === lay && (lay ? Math.abs(p[2]) > 0.6 : Math.abs(p[2]) < 0.04)); if (!seeds.length) continue
      const solid = new Uint8Array(W * W); for (const [ax, ay, bx, by, t, ins, l] of c.S) { if (l !== lay) continue; const d = H(bx - ax, by - ay); if (d < 0.05) continue; const nx = (by - ay) / d, ny = -(bx - ax) / d; for (let o = -t / 2; o <= t / 2 + 1e-6; o += Math.min(0.2, t / 2)) line(solid, [ax + nx * (ins + o), ay + ny * (ins + o)], [bx + nx * (ins + o), by + ny * (ins + o)], 1) }
      if (!lay) for (const [x, y, r] of c.P) { const k = at(x, y); if (k >= 0) solid[k] = 1 }
      const D = far(solid), reach = new Uint8Array(W * W), Q = [], go = k => { if (k >= 0 && !reach[k] && D[k] >= HALF - 0.1) { reach[k] = 1; Q.push(k) } }
      for (const p of seeds) go(at(p[0], p[1]))
      while (Q.length) { const k = Q.pop(), u = k % W, v = (k - u) / W; if (u < 1 || v < 1 || u > W - 2 || v > W - 2) continue
        if (!lay) { if (Math.abs(Z[-1][k]) > 0.05 && Math.abs(Z[-1][k]) < 0.45 || Math.abs(Z[1][k]) > 0.05 && Math.abs(Z[1][k]) < 0.45) continue } // here he changes to the ramp
        else { const z = Z[lay][k]; if (!(Math.abs(z) >= 0.05)) { let m = 0; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) { const q = Math.abs(Z[lay][k + a + b * W]); if (q > m) m = q } if (m > 0.5 && mine(k)) place('open side', lay > 0 ? 'bridge' : 'cut', m, x0 + (u + 0.5) * R, y0 + (v + 0.5) * R, lay); continue } }
        go(k - 1); go(k + 1); go(k - W); go(k + W) }
      if (lay) continue
      const seen = new Uint8Array(W * W), F = far(reach), names = [...new Set(c.T.map(k => G.names[G.s[k]]))]; for (const k of c.T) { const o = k * 9, p = G.p, n = names.indexOf(G.names[G.s[k]]) + 1, q = band([[p[o], p[o + 1], p[o + 2]], [p[o + 3], p[o + 4], p[o + 5]], [p[o + 6], p[o + 7], p[o + 8]]], 0.35, 1.3); for (let a = 0; a < q.length; a++) line(seen, q[a], q[(a + 1) % q.length], n) }
      const N = far(seen)
      for (let k = 0; k < W * W; k++) { if (!mine(k)) continue; const x = x0 + ((k % W) + 0.5) * R, y = y0 + (Math.floor(k / W) + 0.5) * R
        if (seen[k] && names[seen[k] - 1] !== 'hedge' && F[k] < HALF - 0.35 && D[k] > 0.85) place('seen, not solid', names[seen[k] - 1], HALF - F[k], x, y, 0)
        if (solid[k] && N[k] > 0.8 && F[k] < HALF + 0.3) place('solid, not seen', shops.some(s => H(s[0] - x, s[1] - y) < s[2]) ? 'open front of a shop' : 'nothing drawn here', N[k], x, y, 0) }
    }
  }
  return out
}
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const a = process.argv.slice(2), dir = a.includes('--dir') ? a[a.indexOf('--dir') + 1] : undefined
  for (const id of a.filter((x, i) => !x.startsWith('--') && a[i - 1] !== '--dir')) { const t = Date.now(), o = await player(await load(id, dir)), g = new Map(); for (const q of o) { const k = q.kind.padEnd(16) + ' ' + q.what; if (!g.has(k)) g.set(k, []); g.get(k).push(q) }
    for (const [k, v] of [...g].sort()) { v.sort((p, q) => q.n - p.n); console.log(id.padEnd(10), k.padEnd(52), String(v.length).padStart(4), Math.max(...v.map(q => q.d)).toFixed(2), 'm ', v.slice(0, 4).map(q => `${q.x.toFixed(0)},${q.y.toFixed(0)} (${q.d.toFixed(2)}, ${q.n} points)`).join('  ')) } console.log(`${id}: ${((Date.now() - t) / 1000).toFixed(0)} s`) }
}
