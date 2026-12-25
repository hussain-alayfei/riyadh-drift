// The metro as plain numbers: way, piers, timetable, trains, shapes, entrances. No page needed: node --test tests/metro.test.js
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
import * as M from '../js/metro.js'
import { Buf } from '../js/buf.js'
import KAFD from '../js/landmarks/kafd_metro_station.js'
import * as E from '../js/landmarks/metro_entrance.js'
import { OPEN } from '../js/landmarks/metro_station.js'
const file = new URL('../levels/king_fahd/level.json', import.meta.url), level = existsSync(file) ? JSON.parse(readFileSync(file)) : null, plan = level && M.planMetro(level), opt = { skip: !level }
const line = n => plan.lines.find(l => l.line === n), finite = b => ['p', 'n', 'u', 'c'].every(k => b[k].every(Number.isFinite)), here = plan?.here
/** two cars, 18 x 2.7 m each, seen from above: is there a line between them? */
const apart = (c, d) => { const X = d.x - c.x, Y = c.z - d.z; for (const w of [c.yaw, c.yaw + Math.PI / 2, d.yaw, d.yaw + Math.PI / 2]) { const a = Math.cos(w), s = Math.sin(w), r = o => Math.abs(Math.cos(o.yaw) * a + Math.sin(o.yaw) * s) * 9 + Math.abs(-Math.sin(o.yaw) * a + Math.cos(o.yaw) * s) * 1.35; if (Math.abs(X * a + Y * s) > r(c) + r(d)) return true } return false }
const local = (x, y) => { const c = Math.cos(here.rot), s = Math.sin(here.rot), X = x - here.x, Y = y - here.y; return [X * c + Y * s, Y * c - X * s] }

test('the viaducts reach KAFD station at the right heights and in the middle of the building', opt, () => {
  for (const [n, z, v0, v1] of [[1, 19, -1, 4], [4, 7.3, 3, 8]]) { const P = line(n).path; let k = 0; for (let i = 0; i < P.n; i++) { const [u, v] = local(P.x[i], P.y[i]); if (Math.abs(u) > 90 || (n === 4 && u > 15) || Math.abs(v) > 30) continue; k++; assert.ok(Math.abs(P.z[i] - z) < 0.3, `line ${n} u ${u.toFixed(0)}: rail ${P.z[i].toFixed(2)}`); assert.ok(v > v0 && v < v1, `line ${n} u ${u.toFixed(0)}: ${v.toFixed(1)} m beside the axis`) } assert.ok(k > 30) }
})
test('no steps, no sharp bends and no steep slopes on the way', opt, () => {
  for (const L of plan.lines) { const P = L.path; for (let i = 2; i < P.n - 2; i++) { assert.ok(Math.abs(P.z[i + 1] - P.z[i]) / P.ds < 0.05, `line ${L.line} s ${(i * P.ds).toFixed(0)}: slope`); const a = Math.abs(Math.atan2(Math.sin(P.a[i + 2] - P.a[i - 2]), Math.cos(P.a[i + 2] - P.a[i - 2]))); assert.ok(a / (4 * P.ds) < 1 / 80, `line ${L.line} s ${(i * P.ds).toFixed(0)}: bend`) } }
})
test('at and project belong together', opt, () => {
  for (const L of plan.lines) for (const s of [30, 400, L.path.L - 50]) for (const l of [-3, 0, 2]) { const q = M.at(L.path, s, l), [t, m] = M.project(L.path, q.x, q.y); assert.ok(Math.abs(t - s) < 0.3 && Math.abs(m - l) < 0.15, `${s} ${l} -> ${t} ${m}`) }
})
test('piers: on their line, not in a car lane on the ground, not in the station, spans as long as real ones', opt, () => {
  let bad = 0, n = 0; for (const L of plan.lines) { for (const p of L.piers) { n++; assert.ok(!plan.inside(p.x, p.y, 0)); assert.ok(Math.abs(p.l) < 7.6); for (const l of level.lanes) { if (l.layer) continue; const q = l.p; for (let i = 0; i + 3 < q.length; i += 2) { const dx = q[i + 2] - q[i], dy = q[i + 3] - q[i + 1], f = Math.min(1, Math.max(0, ((p.x - q[i]) * dx + (p.y - q[i + 1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(q[i] + dx * f - p.x, q[i + 1] + dy * f - p.y) < 2.2) { bad++; i = 1e9; break } } } }
    const G = L.piers.slice(1).map((p, i) => p.s - L.piers[i].s).sort((a, b) => a - b); assert.ok(G[G.length >> 1] > 24 && G[G.length >> 1] < 45, 'usual span ' + G[G.length >> 1]) }
  assert.ok(bad / n < 0.02, `${bad} of ${n} piers stand in a lane`)
})
test('trains stop with v = 0 at every station of their line, in the middle of the platform', opt, () => {
  for (const t of plan.trains) { const seen = new Set(); for (let q = 0; q < t.cycle; q += 2) { M.placeTrain(t, q - t.off); if (t.on && t.stop) { seen.add(t.stop); const st = t.L.stops.find(o => o.id === t.stop); assert.ok(t.v < 0.02); assert.ok(Math.abs(t.s - st.s) < 0.5) } } assert.deepEqual([...seen].sort(), t.L.stops.map(o => o.id).sort()) }
})
test('trains are plain numbers, never faster than allowed, and never jump', opt, () => {
  for (const t of plan.trains) { let last = null; for (let q = 0; q < Math.min(t.cycle, 1500); q += 0.25) { M.placeTrain(t, q); if (!t.on) { last = null; continue } for (const k of ['x', 'y', 'z', 'v', 'yaw']) assert.ok(Number.isFinite(t[k])); assert.ok(t.v >= 0 && t.v <= M.VMAX + 1e-6); if (last && last.dir === t.dir) { const d = Math.hypot(t.x - last.x, t.z - last.z); assert.ok(d <= Math.max(t.v, last.v) * 0.25 * 1.12 + 0.12, `line ${t.line}: ${d.toFixed(2)} m in a quarter of a second at ${t.v.toFixed(1)} m/s`); assert.ok(Math.abs(t.v - last.v) <= M.ACC * 0.25 * 1.3 + 0.05) } last = { x: t.x, z: t.z, v: t.v, dir: t.dir } } }
})
test('cars hang together and follow the track', opt, () => {
  for (const t of plan.trains.filter((_, i) => i < 4)) for (let q = 0; q < Math.min(t.cycle, 900); q += 3) { M.placeTrain(t, q); if (!t.on) continue; for (let i = 1; i < t.cars; i++) { const a = t.car[i - 1], b = t.car[i], d = Math.hypot(a.x - b.x, a.z - b.z); assert.ok(Math.abs(d - t.L.spec.pitch) < 0.3, `distance of two cars ${d.toFixed(2)}`) } }
})
test('two trains never stand in each other', opt, () => {
  const T = plan.trains; for (let q = 0; q < 1300; q += 1) { for (const t of T) M.placeTrain(t, q); for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (!a.on || !b.on || a.L !== b.L || Math.abs(a.s - b.s) > 2 * a.half + 5) continue; for (const c of a.car) for (const d of b.car) { assert.ok(apart(c, d), `line ${a.L.line} second ${q}: trains ${a.id} and ${b.id} touch`) } } }
})
test('trains run on the right', opt, () => {
  const t = plan.trains.find(t => t.L.line === 1); let n = 0; for (let q = 0; q < t.cycle; q += 5) { M.placeTrain(t, q); if (!t.on || t.s < 100 || t.s > 6000) continue; const [, l] = M.project(t.L.path, t.x, -t.z); assert.ok(l * t.dir < 0); n++ } assert.ok(n > 50)
})
test('walls are closed rings of real size', opt, () => {
  const all = [...plan.walls, ...E.doorsOf(level).flatMap(E.wallsOf), ...KAFD.walls]; assert.ok(all.length > 100); for (const w of all) { assert.ok(w.length >= 4); let a = 0; w.forEach((p, i) => { const q = w[(i + 1) % w.length]; assert.ok(p.every(Number.isFinite)); a += p[0] * q[1] - q[0] * p[1] }); assert.ok(Math.abs(a / 2) > 0.1) }
})
test('entrances: one at every door, none in a car lane', opt, () => {
  const D = E.doorsOf(level), n = level.stations.filter(s => !s.same).reduce((a, s) => a + s.doors.length / 3, 0); assert.equal(D.length, n); let bad = 0; for (const d of D) { assert.ok(d.s >= 0.75 && d.s <= 1); const c = Math.cos(d.a), s = Math.sin(d.a); let hit = false; for (const l of level.lanes) if (!l.layer) for (let i = 0; i + 1 < l.p.length; i += 2) { const X = l.p[i] - d.x, Y = l.p[i + 1] - d.y, u = X * c + Y * s, v = Y * c - X * s; if (u > -7.6 * d.s && u < 2.2 * d.s && Math.abs(v) < 3.6 * d.s) hit = true } if (hit) bad++ } assert.equal(bad, 0)
})
test('shapes: no broken numbers, not too many triangles', opt, () => {
  const n = (f, max) => { const b = new Buf(); f(b); assert.ok(finite(b)); assert.ok(b.i.length / 3 <= max, `${b.i.length / 3} triangles, allowed ${max}`); assert.ok(b.i.length > 0); return b.i.length / 3 }
  for (const [end, far, max] of [[1, 0, 1500], [0, 0, 1000], [1, 1, 200], [0, 1, 150]]) n(b => M.buildCar(b, end, !!far), max)
  for (const L of plan.lines) for (const s of [0, 1500, L.path.L - 240]) { n(b => M.buildPiece(b, L, Math.max(0, s), Math.min(L.path.L, s + 240), false), 13000); n(b => M.buildPiece(b, L, Math.max(0, s), Math.min(L.path.L, s + 240), true), 1500) }
  n(b => E.buildShell(b, false), 500); n(b => E.buildShell(b, true), 100); n(b => E.buildPortal(b, false), 400); n(b => E.buildPortal(b, true), 100)
  for (const [lod, max] of [[0, 30000], [1, 1500]]) { const B = {}; KAFD.build(k => (B[k] ||= new Buf()), lod); assert.deepEqual(Object.keys(B), ['kafd_metro_station']); assert.ok(finite(B.kafd_metro_station)); const t = B.kafd_metro_station.i.length / 3; assert.ok(t < max, `station ${lod}: ${t}`) }
})
test('a train fits through KAFD station', opt, () => {
  const b = new Buf(); KAFD.build(() => b, 0); for (const t of plan.trains.filter(t => t.L.line === 1).slice(0, 1)) for (let q = 0; q < t.cycle; q += 1) { M.placeTrain(t, q); if (!t.on) continue; const [u, v] = local(t.x, -t.z); if (Math.abs(u) > 105 || Math.abs(v) > 20) continue; assert.ok(Math.abs(v) + 1.4 < 8.5, `${v.toFixed(1)} m beside the axis at u ${u.toFixed(0)}`); assert.ok(t.y + 3.9 < 25) }
})
test('levels without rails, stations or the landmark do not break it', () => {
  for (const l of [{}, { rails: [], stations: [] }, { rails: [{ line: 1, up: false, p: [0, 0, -10, 100, 0, -10] }] }]) { const p = M.planMetro(l); assert.equal(p.trains.length, 0); assert.equal(p.lines.length, 0); assert.equal(E.doorsOf(l).length, 0) }
  const p = []; for (let i = 0; i <= 100; i++) p.push(i * 10, Math.sin(i / 20) * 80, 9.5); const q = M.planMetro({ rails: [{ line: 1, up: true, p, piers: [100, 40, 0, 9.5], w: 9 }], stations: [{ id: 'a', ar: 'أ', en: 'A', x: 500, y: 47.9, a: 0, line: 1, up: true, doors: [] }] }); assert.equal(q.lines.length, 1); assert.ok(q.trains.length >= 2); for (const t of q.trains) { M.placeTrain(t, 12); assert.ok(Number.isFinite(t.x + t.y + t.z + t.v)) } assert.ok(OPEN.half * 2 > M.TRAIN[1].cars * M.TRAIN[1].pitch)
})
