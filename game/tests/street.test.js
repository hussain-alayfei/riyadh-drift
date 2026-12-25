// The real street, from the level's own cells: the car stops at walls, reset always finds a lane, wild driving stays inside, cones fly,
// and the road under and over the street works.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'
import { createPhysics } from '../js/physics-world.js'; import { createRoads, inside as within } from '../js/roads.js'; import { buildCell } from '../js/cellgeo.js'; import { CARS } from '../js/cars.js'; import { rings } from '../js/landmarks/_rings.js'
const dir = new URL('../levels/', import.meta.url), id = process.env.LEVEL || (fs.existsSync(new URL('king_fahd/level.json', dir)) ? 'king_fahd' : '_test'), read = f => JSON.parse(fs.readFileSync(new URL(`${id}/${f}`, dir)))
const L = read('level.json'), roads = createRoads(L), S = L.start, C = L.cell, near = L.cells.filter(([i, j]) => Math.hypot((i + 0.5) * C - S.x, (j + 0.5) * C - S.y) < 900), spec = CARS.find(c => c.id === 'sedan') || CARS[0]
const box = near.reduce((b, [i, j]) => [Math.min(b[0], i * C), Math.min(b[1], j * C), Math.max(b[2], i * C + C), Math.max(b[3], j * C + C)], [1e9, 1e9, -1e9, -1e9])
const geo = near.map(([i, j]) => [`${i}_${j}`, buildCell(read(`cells/${i}_${j}.json`), i * C, j * C, { lod: 0 })])
async function street(cells = geo) { const P = await createPhysics(); P.setCar(spec); for (const [k, g] of cells) for (const _ of P.addCell(k, g.cols, g.poles)); return P }
const go = (P, sec, i) => { let hit = 0; for (let k = 0; k < sec * 120; k++) { P.step({ throttle: 0, brake: 0, steer: 0, handbrake: 0, ...i }); hit = Math.max(hit, P.impact.hit) } return hit }
const push = (P, v) => { const c = P.car; c.vx = Math.cos(c.yaw) * v; c.vz = -Math.sin(c.yaw) * v }
const start = () => roads.lane(S.x, -S.y, S.a)

test('the start and any place in the level have a lane near them', () => { let tried = 0; for (let k = 0; k < 240; k++) { const x = box[0] + ((k * 97) % (box[2] - box[0])), y = box[1] + ((k * 61) % (box[3] - box[1])), q = roads.lane(x, -y); if (!within(L.play[0], x, y) || L.play.slice(1).some(h => within(h, x, y))) continue; tried++; assert.ok(q && Number.isFinite(q.x + q.z + q.yaw), `no lane near ${x}, ${y}`) } assert.ok(tried > 10, `only ${tried} places`); const q = start(); assert.ok(Math.hypot(q.x - S.x, q.z + S.y) < 12, `start is ${Math.hypot(q.x - S.x, q.z + S.y)} m from its lane`) })
test('walls stop the car and are felt as a crash', async () => {
  const P = await street(), c = P.car; let done = 0
  for (const [, g] of geo) for (let i = 0; i < g.cols.length && done < 12; i += 9) {
    const [ax, ay, bx, by, h, t, inset, y0, l] = g.cols.subarray(i, i + 9), n = Math.hypot(bx - ax, by - ay); if (n < 25 || h < 3 || l || y0 > 0.5) continue
    const nx = (by - ay) / n, ny = -(bx - ax) / n, mx = (ax + bx) / 2, my = (ay + by) / 2; let clear = 0
    for (const s of [1, -1]) { P.place(mx + nx * s * 9, -(my + ny * s * 9), Math.atan2(-ny * s, -nx * s)); push(P, 20); const hit = go(P, 1.2, {}), d = ((c.x - mx) * nx + (-c.z - my) * ny) * s; if (hit > 8) clear++; assert.ok(d > -Math.abs(inset) - t, `wall ${mx.toFixed()},${my.toFixed()} side ${s}: ended ${d.toFixed(1)} m from it`) }
    if (clear) done++
  }
  assert.ok(done >= 4, `only ${done} walls tested`)
})
test('driving wildly for 40 s stays inside the streets that are loaded', async () => {
  const P = await street(), c = P.car, q = start(); P.place(q.x, q.z, q.yaw); let r = 7
  for (let k = 0; k < 40; k++) { r = (r * 48271) % 2147483647; go(P, 1, { throttle: 1, steer: ((r % 200) - 100) / 100, handbrake: r % 5 === 0 ? 1 : 0, brake: r % 11 === 0 ? 1 : 0 }); if (c.speed < 1) { const n = roads.lane(c.x, c.z, c.yaw); P.place(n.x, n.z, n.yaw) } assert.ok(c.x > box[0] - 12 && c.x < box[2] + 12 && -c.z > box[1] - 12 && -c.z < box[3] + 12, `left at ${c.x},${c.z}`); assert.ok(Number.isFinite(c.yaw + c.r + c.vx)) }
})
test('a cone flies off and does not stop the car', async () => {
  const run = async cone => { const P = await street([]); if (cone) P.addCone(cone); P.place(0, 0, 0); push(P, 16); go(P, 1.6, {}); return P }
  const cone = { x: 10, z: 0 }, a = await run(null), b = await run(cone), t = cone.body.translation()
  assert.ok(b.car.speed > a.car.speed * 0.95, `with cone ${b.car.speed}, without ${a.car.speed}`); assert.ok(Math.hypot(t.x - 10, t.z) > 1, 'the cone did not move')
})
test('a road in a cutting takes the car down and brings it back up', async () => {
  const P = await street([]), dip = x => (x < 20 || x > 180 ? 0 : -6 * Math.min(1, (x - 20) / 60, (180 - x) / 60)) // 60 m slopes, 6 m deep
  P.ground(() => 0, (x, z, l) => (l === -1 && Math.abs(z) < 8 && x > 20 && x < 180 ? dip(x) : null)); P.place(0, 0, 0); push(P, 18); let low = 0, was = 0
  for (let k = 0; k < 14 * 120 && P.car.x < 220; k++) { P.step({ throttle: 0.6, brake: 0, steer: 0, handbrake: 0 }); low = Math.min(low, P.h); assert.ok(Math.abs(P.h - was) < 0.2, `jumped ${P.h - was} m at x ${P.car.x}`); was = P.h }
  assert.ok(low < -5.8, `lowest point ${low}`); assert.ok(P.car.x > 200, `stopped at ${P.car.x}`); assert.equal(P.layer, 0); assert.ok(Math.abs(P.h) < 0.05)
})
test('a parked car is pushed, not driven through', async () => {
  const P = await street([]), p = { x: 14, z: 0, a: Math.PI / 2, dims: [4.6, 1.8], mass: 1400 }; for (const _ of P.addCell('a', new Float32Array(0), new Float32Array(0))); P.addParked('a', [p]); P.place(0, 0, 0); push(P, 14); const hit = go(P, 1.5, {}), t = p.body.translation()
  assert.ok(hit > 3, `hit ${hit}`); assert.ok(t.x > 14.8, `moved to ${t.x}`); assert.ok(P.car.x < t.x, 'the car is past the parked one')
})
test('no landmark stands on a road', async () => {
  const bad = []; let seen = 0
  for (const l of L.landmarks || []) {
    const u = new URL(`../js/landmarks/${l.id}.js`, import.meta.url); if (!fs.existsSync(u)) continue; const m = (await import(u)).default, c = Math.cos(l.rot || 0), s = Math.sin(l.rot || 0); seen++
    for (const f of rings(m)) { if (f.length < 3) continue; const ring = f.map(([x, y]) => [l.x + x * c - y * s, l.y + x * s + y * c]), X = ring.map(p => p[0]), Y = ring.map(p => p[1]), x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y); let hit = 0
      for (const q of L.lanes) { if (q.layer) continue; for (let i = 0; i + 3 < q.p.length; i += 2) { if (Math.max(q.p[i], q.p[i + 2]) < x0 || Math.min(q.p[i], q.p[i + 2]) > x1 || Math.max(q.p[i + 1], q.p[i + 3]) < y0 || Math.min(q.p[i + 1], q.p[i + 3]) > y1) continue; const dx = q.p[i + 2] - q.p[i], dy = q.p[i + 3] - q.p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3)); for (let k = 0; k <= n; k++) if (within(ring, q.p[i] + (dx * k) / n, q.p[i + 1] + (dy * k) / n)) hit++ } }
      if (hit) bad.push(`${l.id}: ${hit} places`) }
  }
  assert.ok(seen || !(L.landmarks || []).length, 'no landmark file found'); assert.deepEqual(bad, [])
})
