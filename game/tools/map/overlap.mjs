// Finds every place where cars and the street run through each other. It measures what the game really draws and what is really solid:
// the shapes come from js/cellgeo.js, the landmark, shop, kit, signal and metro files, the ways of the cars from js/traffic.js.
// node tools/map/overlap.mjs king_fahd [more levels] [--all] [--dir levels] [--json out.json]      table: level, kind, count, worst depth, three places
// Map metres (x east, y north), heights h. depth = how far a body would have to move, sideways, back or down, to be free.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'
import { buildCell } from '../../js/cellgeo.js'; import { buildNet, createTraffic } from '../../js/traffic.js'; import { CARS, TRAFFIC, POLICE } from '../../js/cars.js'
import { Buf } from '../../js/buf.js'; import { rng } from '../../js/shared.js'; import { marksOf } from '../../js/marks.js'; import * as ME from '../../js/metro.js'
import { LEVELS } from '../../js/levels.js'
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..'), H = Math.hypot, optional = f => import(pathToFileURL(path.join(ROOT, f)).href).catch(() => null)
export const DEEP = 0.1 // metres that count as an overlap
const C = 400, T = 4 // cell of the level, cell of the search grid
/** the largest private car of the street and the two long ones: length, width, height, middle of the body, axles before and behind the origin */
const body = c => ({ id: c.id, l: c.box[1] * 2, w: c.box[2] * 2, h: c.dims[2], cx: c.box[0], a: c.wheels.front, b: -c.wheels.rear }), STREET = [...CARS, ...TRAFFIC, ...POLICE]
export const CAR = { id: 'car', l: 5.0, w: 1.92, h: 1.96, cx: -0.2, a: 1.38, b: 1.55 }, TRUCK = body(TRAFFIC.find(c => c.id === 'truck')), BUS = body(TRAFFIC.find(c => c.id === 'bus'))

export async function load(id, dir = path.join(ROOT, 'levels')) {
  const base = path.join(dir, id), read = f => JSON.parse(fs.readFileSync(path.join(base, f), 'utf8')), L = read('level.json'), cells = L.cells.map(([i, j]) => ({ i, j, J: read(`cells/${i}_${j}.json`) }))
  const marks = []; for (const l of L.landmarks || []) { const m = (await optional(`js/landmarks/${l.id}.js`))?.default; if (m) marks.push({ ...l, rot: l.rot || 0, mod: m }) }
  const Z = (fs.existsSync(path.join(base, 'cells')) && L.kit && (await optional(`js/kits/${L.kit}.js`))) || null
  return { id, base, L, cells, marks, kit: Z, shops: await optional('js/shops/index.js'), conf: LEVELS.find(l => l.id === id) || {} }
}

// ================================================================ what is drawn, as triangles with a name
class Soup {
  constructor(want) { this.p = []; this.s = []; this.names = []; this.want = want; this.grid = new Map() }
  name(n) { if (this.names.at(-1) !== n) this.names.push(n); return this.names.length - 1 }
  /** one triangle: x, y, h of three corners */
  tri(s, a, b, c) {
    const x0 = Math.min(a[0], b[0], c[0]), x1 = Math.max(a[0], b[0], c[0]), y0 = Math.min(a[1], b[1], c[1]), y1 = Math.max(a[1], b[1], c[1]); let k = -1
    for (let i = Math.floor(x0 / T); i <= Math.floor(x1 / T); i++) for (let j = Math.floor(y0 / T); j <= Math.floor(y1 / T); j++) { const key = i * 100003 + j, w = this.want ? this.want.get(key) : ALLH; if (w === undefined) continue
      if (Math.min(a[2], b[2], c[2]) > w[1] || Math.max(a[2], b[2], c[2]) < w[0]) continue
      if (k < 0) { k = this.s.length; this.p.push(...a, ...b, ...c); this.s.push(s) } let l = this.grid.get(key); if (!l) this.grid.set(key, (l = [])); l.push(k) }
  }
  /** arrays of a shape in the axes of three.js, turned by a and moved to map place x, y */
  mesh(n, P, I, x = 0, y = 0, a = 0, up = 0) { const s = this.name(n), c = Math.cos(a), d = Math.sin(a), at = i => { const X = P[i * 3], Z = P[i * 3 + 2]; return [x + X * c + Z * d, y - (-X * d + Z * c), P[i * 3 + 1] + up] }; for (let i = 0; i + 2 < I.length; i += 3) this.tri(s, at(I[i]), at(I[i + 1]), at(I[i + 2])) }
  pole(n, x, y, r, h0, h1) { const s = this.name(n), m = 8; for (let i = 0; i < m; i++) { const a = (i / m) * 6.2832, b = ((i + 1) / m) * 6.2832, p = [x + Math.cos(a) * r, y + Math.sin(a) * r], q = [x + Math.cos(b) * r, y + Math.sin(b) * r]; this.tri(s, [...p, h0], [...q, h0], [...q, h1]); this.tri(s, [...p, h0], [...q, h1], [...p, h1]) } }
  near(x, y, r, f) { const seen = new Set(); for (let i = Math.floor((x - r) / T); i <= Math.floor((x + r) / T); i++) for (let j = Math.floor((y - r) / T); j <= Math.floor((y + r) / T); j++) for (const k of this.grid.get(i * 100003 + j) || []) if (!seen.has(k)) { seen.add(k); f(k) } }
}
const ALLH = [-1e9, 1e9]
export function drawn(V, want, { ground = false } = {}) {
  const S = new Soup(want), { L } = V, only = (J, ks) => Object.fromEntries(ks.map(k => [k, J[k] || []])), any = (J, ks) => ks.some(k => J[k]?.length)
  const PARTS = [['bridge', ['strips']], ['deckwalls', ['deckwalls']], ['cover', ['covers']], ['building', ['buildings', 'shops']], ['barrier', ['jersey']], ['fence', ['fence']], ['hedge', ['hedge']], ['road sign', ['signs']]]
  for (const { i, j, J } of V.cells) {
    const ox = i * C, oy = j * C, put = (n, g) => { if (g?.index.length) S.mesh(n, g.position, g.index, ox, oy) }
    for (const [n, ks] of PARTS) if (any(J, ks)) {
      if (n === 'deckwalls') { for (const k of new Set(J.deckwalls.map(s => `${s.kind} ${s.layer}`))) put({ 'parapet 0': 'wall beside a cut', 'parapet 1': 'wall on a bridge', 'parapet -1': 'wall in a cut', 'retaining 0': 'side of a ramp', 'retaining -1': 'wall of a cut', 'pier 0': 'bridge pillar' }[k] || k, buildCell({ deckwalls: J.deckwalls.filter(s => `${s.kind} ${s.layer}` === k) }, ox, oy).walls); continue }
      const extra = {}, pick = k => (extra[k] ||= new Buf()), custom = V.kit && n === 'building' ? (b, l) => (b.s !== L.kit ? false : V.kit.house(pick, { ring: b.p[0], h: b.h, seed: b.v || 1, lod: l, b }) !== false) : null
      const g = buildCell(only(J, ks), ox, oy, { custom }); put(n, g.walls); if (n !== 'building') put(n === 'bridge' ? 'road of a bridge or cut' : n, g.ground); for (const k in extra) put('building', { position: extra[k].p, index: extra[k].i })
    }
    if (ground) put('street', buildCell(only(J, ['road', 'walk', 'pave', 'soil', 'sand']), ox, oy).ground)
    if (V.shops) for (const [k, s] of (J.shops || []).entries()) { const B = {}; V.shops.buildShop(n => (B[n] ||= new Buf()), s.kind, { w: s.w, seed: (i * 73 + j * 31 + k * 7) & 1023 }); for (const n in B) S.mesh('shop', B[n].p, B[n].i, s.x, s.y, s.a + Math.PI / 2, 0.15) }
    for (const [x, y] of J.trees || []) S.pole('tree', x, y, 0.13, 0.15, 2.5); for (const [x, y] of J.palms || []) S.pole('palm', x, y, 0.27, 0.15, 6)
    for (const [x, y, , , ly, z = 0] of J.lamps || []) S.pole('lamp', x, y, 0.17, ly ? z : 0.15, (ly ? z : 0.15) + 6)
  }
  for (const m of V.marks) { const B = {}; m.mod.build(k => (B[k] ||= new Buf()), 0); for (const k in B) S.mesh('landmark ' + m.id, B[k].p, B[k].i, m.x, m.y, m.rot) }
  for (const c of marksOf(V.marks, L.cell).values()) { for (const p of c.palms) S.pole('palm', p.x, -p.z, 0.27 * p.s, p.y, p.y + 6); for (const p of c.trees) S.pole('tree', p.x, -p.z, 0.13 * p.s, p.y, p.y + 2.5) }
  for (const p of lights(L)) S.pole('traffic light', p.x, p.y, 0.21, 0.15, 6)
  if (L.rails?.length) { const M = ME.planMetro(L); for (const l of M.lines) { const b = new Buf(); ME.buildPiece(b, l, 0, l.path.L, false); S.mesh('metro', b.p, b.i) } V.metro = M }
  if (V.gates) for (const d of V.gates.doors) { const b = new Buf(); (d.up ? V.gates.E.buildPortal : V.gates.E.buildShell)(b, false); S.mesh('metro entrance', b.p.map(v => v * d.s), b.i, d.x, d.y, d.a) }
  return S
}
/** the poles of the traffic lights, as js/signals.js puts them */
export function lights(L) { const has = new Set((L.lanes || []).map(l => l.light)); return (L.lights || []).flatMap((g, i) => (has.has(i) ? [{ x: g.x + Math.cos(g.a) * 1.2, y: g.y + Math.sin(g.a) * 1.2 }] : [])) }

// ================================================================ a body in the soup
const cut = (p, k, v, s) => { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], u = s * (v - a[k]), w = s * (v - b[k]); if (u >= 0) o.push(a); if (u >= 0 !== w >= 0) { const t = u / (u - w); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]) } } return o }
function inBox(p, hl, hw, h0, h1) { for (const [k, v, s] of [[0, hl, 1], [0, -hl, -1], [1, hw, 1], [1, -hw, -1], [2, h1, 1], [2, h0, -1]]) { p = cut(p, k, v, s); if (p.length < 1) return false } return true }
/** how deep a triangle (in the axes of the body: ahead, left, up) reaches into it; h0 = what the wheels roll over */
export function depth(p, hl, hw, h0, h1) {
  if (Math.min(p[0][0], p[1][0], p[2][0]) > hl || Math.max(p[0][0], p[1][0], p[2][0]) < -hl || Math.min(p[0][1], p[1][1], p[2][1]) > hw || Math.max(p[0][1], p[1][1], p[2][1]) < -hw || Math.min(p[0][2], p[1][2], p[2][2]) > h1 || Math.max(p[0][2], p[1][2], p[2][2]) < h0) return 0
  let a = 0.02, b = Math.min(hl, hw, h1 - h0); if (!inBox(p, hl - a, hw - a, h0, h1 - a)) return 0; for (let k = 0; k < 7; k++) { const d = (a + b) / 2; if (inBox(p, hl - d, hw - d, h0, h1 - d)) a = d; else b = d } return a
}
/** the deepest thing in a body B whose origin is at x, y, h with heading a and slope q. out: name -> depth */
export function hits(S, B, x, y, h, a, q = 0, h0 = 0.2, skip = null) {
  const c = Math.cos(a), s = Math.sin(a), out = new Map(), P = S.p, hl = B.l / 2, hw = B.w / 2, mx = x + c * B.cx, my = y + s * B.cx
  S.near(mx, my, H(hl, hw), k => { const o = k * 9, t = []; for (let i = 0; i < 9; i += 3) { const X = P[o + i] - x, Y = P[o + i + 1] - y, u = X * c + Y * s; t.push([u - B.cx, Y * c - X * s, P[o + i + 2] - h - q * u]) } const d = depth(t, hl, hw, h0, B.h); if (d > 0) { const n = S.names[S.s[k]]; if (skip?.(n)) return; if (d > (out.get(n) || 0)) out.set(n, d) } })
  return out
}

// ================================================================ the ways of the cars
/** every place of a lane net: f(rear axle x, y, h, heading, slope, lane, metres). Both axles stand on the way, as in js/traffic.js */
export function* poses(N, B, step = 1, ok = null) {
  const at = (g, s) => { const o = N.off[g], m = N.off[g + 1] - o, q = Math.max(0, Math.min(m - 1.0001, s / N.hs[g])), i = Math.floor(q), f = q - i, k = o + i, e = Math.min(k + 1, o + m - 1); return [N.X[k] + (N.X[e] - N.X[k]) * f, N.Y[k] + (N.Y[e] - N.Y[k]) * f, N.Z[k] + (N.Z[e] - N.Z[k]) * f, N.LY[k]] }, wb = B.a + B.b
  const front = function* (g, s, d = 0) { if (s <= N.len[g] || d > 4) { yield at(g, s); return } let any = false; for (const [k, b] of N.succ[g].entries()) if (!ok || ok.go[g][k]) { any = true; yield* front(b, s - N.len[g], d + 1) } if (!any && !d) return }
  for (let g = 0; g < N.n; g++) { if (ok && !ok.ok[g]) continue; for (let s = 0; s <= N.len[g]; s += step) { const r = at(g, s); for (const f of front(g, s + wb)) { const dx = f[0] - r[0], dy = f[1] - r[1], l = H(dx, dy); if (l < 0.5) continue; yield { x: r[0] + (dx / l) * B.b, y: r[1] + (dy / l) * B.b, h: r[2] + (f[2] - r[2]) * (B.b / wb), a: Math.atan2(dy, dx), q: (f[2] - r[2]) / wb, g, s, layer: r[3] } } } }
}
/** where trucks and buses may go: asked from js/traffic.js itself */
export function heavy(L) { const out = {}; for (const id of ['truck', 'bus']) { const T0 = createTraffic(L, { cars: [TRAFFIC.find(c => c.id === id)], seed: 3, max: 20 }), S = L.start; T0.reset(S.x, -S.y); for (let k = 0; k < 600 && !T0.list.length; k++) { const p = L.lanes[(k * 37) % L.lanes.length].p, x = p[0], z = -p[1]; T0.reset(x, z); for (let q = 0; q < 4; q++) T0.step(0.1, { x, z, yaw: 0, v: 0, fx: 1, fz: 0 }) } out[id] = T0.list[0]?.K.go || null } return out }
/** the parked cars, exactly those that js/life.js puts there */
export function parked(V) {
  const pick = r => { const W = STREET.map(c => c.street ?? { bus: 0, truck: 0.15, sport: 0.25, taxi: 0.35 }[c.kind] ?? 1); let s = 0; r *= W.reduce((a, b) => a + b, 0); for (let i = 0; i < STREET.length; i++) if ((s += W[i]) >= r) return STREET[i]; return STREET[0] }, out = []
  for (const { i, j, J } of V.cells) { const R = rng(i * 131 + j * 17 + 5); for (const [x, y, a, f] of J.cars || []) { const k = pick(R()); R(); out.push({ x, y, a, f, B: body(k), cell: `${i}_${j}` }) } }
  return out
}
/** overlap of two boxes on the ground: the smallest push that frees them */
export function boxes(p, q) {
  const f = o => { const c = Math.cos(o.a), s = Math.sin(o.a); return { x: o.x + c * o.B.cx, y: o.y + s * o.B.cx, c, s, l: o.B.l / 2, w: o.B.w / 2 } }, a = f(p), b = f(q); let m = 1e9
  for (const [u, v] of [[a.c, a.s], [-a.s, a.c], [b.c, b.s], [-b.s, b.c]]) { const r = o => Math.abs(o.c * u + o.s * v) * o.l + Math.abs(-o.s * u + o.c * v) * o.w, d = r(a) + r(b) - Math.abs((b.x - a.x) * u + (b.y - a.y) * v); if (d <= 0) return 0; m = Math.min(m, d) } return m
}

// ================================================================ the count
/** groups single hits: one place is everything of one name within 12 m */
class Places {
  constructor() { this.m = new Map() }
  add(kind, what, d, x, y, more = '', a = 0, h = 0) { if (!this.m.has(kind)) this.m.set(kind, []); const l = this.m.get(kind); for (let i = l.length - 1; i >= Math.max(0, l.length - 400); i--) { const q = l[i]; if (q.what === what && H(q.x - x, q.y - y) < 12) { q.n++; if (d > q.d) Object.assign(q, { d, x, y, more, a, h }); return } } l.push({ what, d, x, y, more, a, h, n: 1 }) }
}
const mask = () => { const m = new Map(); return { m, add(x, y, r, h0, h1) { for (let i = Math.floor((x - r) / T); i <= Math.floor((x + r) / T); i++) for (let j = Math.floor((y - r) / T); j <= Math.floor((y + r) / T); j++) { const k = i * 100003 + j, w = m.get(k); if (!w) m.set(k, [h0, h1]); else { if (h0 < w[0]) w[0] = h0; if (h1 > w[1]) w[1] = h1 } } } } }

export async function measure(V, { least = DEEP } = {}) {
  const { L } = V, N = (V.N = buildNet(L)), R = new Places(), M = mask(), big = L.lanes?.length ? heavy(L) : {}, P = parked(V), E = await optional('js/landmarks/metro_entrance.js'); if (E && L.rails?.length) V.gates = { E, doors: E.doorsOf(L) }
  const runs = [[CAR, null], ...(big.truck ? [[TRUCK, big.truck]] : []), ...(big.bus ? [[BUS, big.bus]] : [])]
  for (const [B, ok] of runs) for (const p of poses(N, B, 2, ok)) for (const u of B.l > 8 ? [-4, 0, 4] : [0]) M.add(p.x + Math.cos(p.a) * (B.cx + u), p.y + Math.sin(p.a) * (B.cx + u), 4, p.h + 0.1, p.h + B.h + 0.5)
  for (const p of P) M.add(p.x, p.y, 4, 0.1, 3.4)
  for (const { J } of V.cells) { for (const w of J.walks || []) for (let i = 0; i < w.length; i += 2) M.add(w[i], w[i + 1], 3, 0.3, 2) }
  const S = drawn(V, M.m), pg = new Map(), grid = (x, y) => Math.floor(x / 12) * 100003 + Math.floor(y / 12); V.soup = S; for (const p of P) { const k = grid(p.x, p.y); if (!pg.has(k)) pg.set(k, []); pg.get(k).push(p) }
  const around = function* (x, y) { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) yield* pg.get(grid(x + i * 12, y + j * 12)) || [] }
  // a) cars on their way
  for (const [B, ok] of runs) for (const p of poses(N, B, 1, ok)) {
    for (const [n, d] of hits(S, B, p.x, p.y, p.h, p.a, p.q)) if (d > least) R.add('moving ' + B.id, n, d, p.x, p.y, `layer ${p.layer}`, p.a, p.h)
    if (Math.abs(p.h) < 1) for (const q of around(p.x, p.y)) { const d = boxes({ ...p, B }, q); if (d > least) R.add('moving ' + B.id, 'parked car', d, q.x, q.y, q.B.id) }
  }
  // b) parked cars
  for (const p of P) { for (const [n, d] of hits(S, p.B, p.x, p.y, 0, p.a, 0, 0.3)) if (d > least) R.add('parked car', n, d, p.x, p.y, p.B.id, p.a); for (const q of around(p.x, p.y)) if (q !== p && (q.x > p.x || (q.x === p.x && q.y > p.y))) { const d = boxes(p, q); if (d > least) R.add('parked car', 'parked car', d, p.x, p.y, p.B.id + ' ' + q.B.id) } }
  // c) people's paths: a body of 0.5 m
  const MAN = { id: 'man', l: 0.5, w: 0.5, h: 1.7, cx: 0 }
  for (const { J } of V.cells) for (const w of J.walks || []) for (let i = 0; i + 3 < w.length; i += 2) { const dx = w[i + 2] - w[i], dy = w[i + 3] - w[i + 1], l = H(dx, dy), n = Math.max(1, Math.ceil(l)); for (let k = 0; k < n; k++) { const x = w[i] + (dx * k) / n, y = w[i + 1] + (dy * k) / n; for (const [m, d] of hits(S, MAN, x, y, 0.15, Math.atan2(dy, dx), 0, 0.35)) if (d > least) R.add("people's path", m, d, x, y); for (const q of around(x, y)) { const d = boxes({ x, y, a: 0, B: MAN }, q); if (d > least) R.add("people's path", 'parked car', d, x, y) } } }
  return R
}
export const table = (id, R, most = 3) => [...R.m].flatMap(([kind, l]) => { const g = new Map(); for (const q of l) { if (!g.has(q.what)) g.set(q.what, []); g.get(q.what).push(q) } return [...g].map(([what, v]) => ({ level: id, kind, what, places: v.length, worst: +Math.max(...v.map(q => q.d)).toFixed(2), at: v.sort((a, b) => b.d - a.d).slice(0, most).map(q => `${q.x.toFixed(0)},${q.y.toFixed(0)} (${q.d.toFixed(2)}${q.more ? ' ' + q.more : ''})`).join('  ') })) })

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const a = process.argv.slice(2), opt = k => (a.includes(k) ? a[a.indexOf(k) + 1] : null), out = opt('--json'), dir = opt('--dir') ?? path.join(ROOT, 'levels'), ids = a.includes('--all') ? LEVELS.map(l => l.id).filter(i => fs.existsSync(path.join(dir, i, 'level.json'))) : a.filter((x, i) => !x.startsWith('--') && !['--json', '--dir'].includes(a[i - 1])), all = {}
  for (const id of ids) { const t = Date.now(), V = await load(id, dir), R = await measure(V); for (const r of table(id, R)) console.log(`${r.level.padEnd(10)} ${r.kind.padEnd(14)} ${r.what.padEnd(36)} ${String(r.places).padStart(4)}  ${r.worst.toFixed(2)} m  ${r.at}`); console.log(`${id}: ${((Date.now() - t) / 1000).toFixed(0)} s, ${V.soup.s.length} triangles near the ways`); all[id] = Object.fromEntries(R.m) }
  if (out) fs.writeFileSync(out, JSON.stringify(all))
}
