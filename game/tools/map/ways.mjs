// node tools/map/ways.mjs in.json out.json      in: { lanes, lights, rails, stations, landmarks, start, cell }
// Tells the map build how the game will really drive: every stretch of js/traffic.js with the turns it builds between the lanes, where trucks and
// buses may go, the walls of the metro as js/metro.js puts them, and the low parts (0.2 to 2.4 m) of the hand-made buildings as triangles on the map.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'
import { buildNet } from '../../js/traffic.js'; import { Buf } from '../../js/buf.js'; import { planMetro } from '../../js/metro.js'; import { doorsOf, wallsOf } from '../../js/landmarks/metro_entrance.js'; import { heavy } from './overlap.mjs'
const [, , from, to] = process.argv, L = JSON.parse(fs.readFileSync(from, 'utf8')), N = buildNet(L), H = Math.hypot, r = v => Math.round(v * 100) / 100, big = L.start ? heavy(L) : {}, here = path.dirname(fileURLToPath(import.meta.url))
const grid = new Map(), key = (x, y) => Math.floor(x / 8) * 100003 + Math.floor(y / 8) // lanes by their places, to tell which two lanes a turn joins
L.lanes.forEach((l, i) => { const p = l.p; for (let k = 0; k + 3 < p.length; k += 2) { const d = H(p[k + 2] - p[k], p[k + 3] - p[k + 1]), n = Math.ceil(d / 4) || 1; for (let q = 0; q <= n; q++) { const g = key(p[k] + ((p[k + 2] - p[k]) * q) / n, p[k + 1] + ((p[k + 3] - p[k + 1]) * q) / n); if (!grid.has(g)) grid.set(g, new Set()); grid.get(g).add(i) } } })
const on = (i, x, y) => { const p = L.lanes[i].p; let b = [9, 0], s = 0; for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1], l = H(dx, dy) || 1e-9, t = Math.max(0, Math.min(1, ((x - p[k]) * dx + (y - p[k + 1]) * dy) / l / l)), d = H(p[k] + dx * t - x, p[k + 1] + dy * t - y); if (d < b[0]) b = [d, s + t * l]; s += l } return b }
const at = (x, y) => { const o = new Map(); for (const u of [-1, 0, 1]) for (const v of [-1, 0, 1]) for (const i of grid.get(key(x + u * 8, y + v * 8)) || []) { const [d, s] = on(i, x, y); if (d < 0.6) o.set(i, [d, s]) } return o }
const total = L.lanes.map(l => { let s = 0; for (let k = 0; k + 3 < l.p.length; k += 2) s += H(l.p[k + 2] - l.p[k], l.p[k + 3] - l.p[k + 1]); return s })
const pre = N.succ.map(() => []); N.succ.forEach((t, a) => t.forEach(b => pre[b].push(a)))
const segs = N.segs.map((s, g) => {
  const o = N.off[g], e = N.off[g + 1], p = []; for (let i = o; i < e; i++) if (N.hs[g] > 0.8 || (i - o) % 2 === 0 || i === e - 1) p.push(r(N.X[i]), r(N.Y[i]), r(N.Z[i])); const q = { p, l: N.LY[o], b: s.built ? 1 : 0, to: N.succ[g] }
  for (const k in big) if (big[k]?.ok?.[g]) q[k] = N.succ[g].filter((_, i) => big[k].go[g][i])
  if (s.built) { let best = null; for (const [i, [d, a]] of at(N.X[o], N.Y[o])) for (const [j, [f, c]] of at(N.X[e - 1], N.Y[e - 1])) { if (i === j) continue; const m = L.lanes[i].next.includes(j) ? [j] : L.lanes[i].next.filter(t => L.lanes[t].next.includes(j)); const w = d + f + (m[0] === j ? 0 : 0.3) + 0.04 * Math.min(25, total[i] - a) + 0.04 * Math.min(25, c); if (m.length && (!best || w < best.d)) best = { d: w, i, j, via: m[0] === j ? -1 : m[0], a: r(a), c: r(c) } } if (best) Object.assign(q, best) }
  return q
})
const walls = []; if (L.rails?.length) for (const w of planMetro(L).walls) walls.push({ l: w.layer || 0, p: w.map(q => q.map(r)) }); if (L.stations?.length) for (const w of doorsOf(L).flatMap(wallsOf)) walls.push({ l: 0, p: w.map(q => q.map(r)), door: 1 })
const low = {}; for (const m of L.landmarks || []) { const f = path.join(here, '..', '..', 'js', 'landmarks', m.id + '.js'); if (!fs.existsSync(f)) continue; const M = (await import(pathToFileURL(f).href)).default, B = {}, c = Math.cos(m.rot || 0), d = Math.sin(m.rot || 0), out = (low[m.id] = []); M.build(k => (B[k] ||= new Buf()), 0)
  for (const k in B) { const { p, i } = B[k]; for (let q = 0; q + 2 < i.length; q += 3) { const T = [0, 1, 2].map(w => { const o = i[q + w] * 3; return [p[o], p[o + 1], p[o + 2]] }), y = T.map(v => v[1]); if (Math.max(...y) < 0.2 || Math.min(...y) > 2.4) continue; out.push(...T.flatMap(([x, , z]) => [r(m.x + x * c + z * d), r(m.y + x * d - z * c)])) } } }
fs.writeFileSync(to, JSON.stringify({ segs, walls, low, shut: N.shut || [] }))
