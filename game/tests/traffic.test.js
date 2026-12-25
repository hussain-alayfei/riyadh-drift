// Moving traffic on a made-up town (crossroads with lights, motorway with ramps, U-turn, side streets), on version 1's Olaya and on every real level.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'
import { createTraffic } from '../js/traffic.js'; import { CARS, TRAFFIC } from '../js/cars.js'
const STREET = [...CARS, ...TRAFFIC] // what drives in the game; without a list the module has its own plain sizes
const DT = 1 / 60, H = Math.hypot, ang = a => Math.atan2(Math.sin(a), Math.cos(a)), BOX = 17 // half the crossing: the stop lines are 17 m from the middle

// ---- a two-way crossroads with four lights, a motorway above it with two ramps and a lane that ends, a U-turn, side streets without lights
function town() {
  const lanes = [], lights = [], W = 3.5, R = 620, dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]], inn = [], out = [], add = (p, v, road, o = {}) => lanes.push({ p, v, road, layer: 0, next: [], light: -1, ...o }) - 1
  dirs.forEach(([c, s], d) => { // driving direction d; people drive on the right, so the lanes lie to the right of the centre line
    const at = (a, r) => [a * c + r * s, a * s - r * c], v = d % 2 ? 50 : 70; lights.push({ x: at(-BOX, 9)[0], y: at(-BOX, 9)[1], a: 0, cross: 0, phase: d })
    inn[d] = [0, 1].map(i => add([...at(-R, 2.2 + W * i), ...at(-BOX, 2.2 + W * i)], v, d % 2, { light: d })); out[d] = [0, 1].map(i => add([...at(BOX, 2.2 + W * i), ...at(R, 2.2 + W * i)], v, d % 2))
  })
  for (let d = 0; d < 4; d++) { lanes[inn[d][0]].next = [out[d][0], out[(d + 1) % 4][0]]; lanes[inn[d][1]].next = [out[d][1], out[(d + 3) % 4][1]] }
  const bend = []; for (let k = 0; k <= 12; k++) { const q = -Math.PI / 2 + (Math.PI * k) / 12; bend.push(305 + 3.95 * Math.cos(q), 1.75 + 3.95 * Math.sin(q)) } // U-turn: joins half way, across the inner lane
  const u = add(bend, 20, 0); lanes[out[0][0]].next = [u]; lanes[u].next = [inn[2][1]]
  lanes[add([-300, -260, -300, -40, -299, -16, -294, -8, -284, -5.7], 40, 2)].next = [inn[0][1]]; add([160, -300, 160, 300], 40, 3); add([156, 300, 156, -300], 40, 3) // side street into the main road; a street straight across it
  const pt = (off, a) => [Math.sin(a) * (900 - off), 1150 - Math.cos(a) * (900 - off)], curve = (off, a0, a1) => { const p = []; for (let i = 0, n = Math.round(Math.abs(a1 - a0) / 0.02); i <= n; i++) p.push(...pt(off, a0 + ((a1 - a0) * i) / n)); return p }, up = { layer: 1 }
  const east = [0, 1, 2].map(i => add(curve(-6 - 3.6 * i, -0.7, 0.7), 110, 4, up)), west = [0, 1, 2].map(i => add(curve(6 + 3.6 * i, 0.7, -0.7), 110, 4, up)); add(curve(-16.8, -0.45, -0.2), 100, 4, up)
  lanes[add([...pt(-60, 0.02), ...pt(-34, 0.14), ...pt(-20, 0.24), ...pt(-16.8, 0.3)], 60, 5, up)].next = [east[2]]; lanes[west[2]].next = [add([...pt(16.8, -0.05), ...pt(20, -0.12), ...pt(40, -0.25), ...pt(80, -0.4)], 60, 5, up)]
  return { lanes, lights }
}
// ---- six kilometres of a wide straight road with service roads
function highway() { const lanes = [], add = (y, d, v, road) => lanes.push({ p: [-3000 * d, y, 0, y, 3000 * d, y], v, road, layer: 0, next: [], light: -1 }); for (let i = 0; i < 4; i++) { add(-5 - 3.6 * i, 1, 100, 0); add(5 + 3.6 * i, -1, 100, 0) } for (let i = 0; i < 2; i++) { add(-26 - 3.4 * i, 1, 60, 1); add(26 + 3.4 * i, -1, 60, 1) } return { lanes, lights: [] } }
// ---- version 1's lanes, joined end to start: untidy on purpose, with many crossings and no lights
function olaya() {
  const L = JSON.parse(fs.readFileSync(new URL('../data/level.json', import.meta.url))), Q = L.wear.filter(f => H(f[0] - f.at(-2), f[1] - f.at(-1)) > 12), dir = (f, e) => { const n = f.length, [a, b] = e ? [n - 4, n - 2] : [0, 2], dx = f[b] - f[a], dy = f[b + 1] - f[a + 1], l = H(dx, dy); return [dx / l, dy / l] }
  return { lights: [], lanes: Q.map((f, i) => { const u = dir(f, 1), best = {}; Q.forEach((q, j) => { if (i === j) return; const w = dir(q, 0), dx = q[0] - f.at(-2), dy = q[1] - f.at(-1), on = dx * u[0] + dy * u[1], side = u[0] * dy - u[1] * dx, d = H(dx, dy), th = Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1]), k = Math.abs(th) < 0.5 ? 's' : Math.abs(th) > 2.2 ? '' : th > 0 ? 'l' : 'r'; if (!k || d > 45 || on < 0 || (k === 's' ? Math.abs(side) > 2.5 : on < 3 || side * th < 0 || Math.abs(side) < 3)) return; const c = d + (k === 's' ? 5 * Math.abs(side) : 0); if (!best[k] || c < best[k][0]) best[k] = [c, j] }); return { p: f, v: f.length > 8 ? 60 : 40, road: 0, layer: 0, light: -1, next: Object.values(best).map(b => b[1]) } }) }
}

const boxes = (A, B, m = 0) => { // do two turned rectangles overlap? (separating axes)
  const ca = A.cx || 0, cb = B.cx || 0, dx = B.x + Math.cos(B.yaw) * cb - A.x - Math.cos(A.yaw) * ca, dy = A.z - Math.sin(A.yaw) * ca - B.z + Math.sin(B.yaw) * cb; if (H(dx, dy) > (H(A.l, A.w) + H(B.l, B.w)) / 2) return false; const k = Math.abs(Math.cos(B.yaw - A.yaw)), q = Math.abs(Math.sin(B.yaw - A.yaw))
  for (const [U, V] of [[A, B], [B, A]]) { const c = Math.cos(U.yaw), s = Math.sin(U.yaw); if (Math.abs(dx * c + dy * s) > (U.l + V.l * k + V.w * q) / 2 - m || Math.abs(dy * c - dx * s) > (U.w + V.l * q + V.w * k) / 2 - m) return false } return true
}
const still = (x, y, yaw, look = yaw) => () => ({ x, z: -y, yaw, v: 0, fx: Math.cos(look), fz: -Math.sin(look), y: 0 }), AWAY = still(3000, 3000, 0)
/** Runs the street and watches everything a player could notice. */
function watch(L, { min, seed = 1, start = [0, 0], player = () => ({ x: start[0], z: start[1], yaw: 0, v: 0, fx: 1, fz: 0, y: 99 }), each, max = 60, prep, cars }) {
  const T = createTraffic(L, { seed, max, cars }), r = { T, crash: [], stand: 0, turn: 0, hits: new Set(), horns: 0, spawns: [], cars: 0, kmh: 0, n: 0, lanes: 0, sig: 0 }, old = new Map(); T.reset(...start); prep?.(T)
  for (let i = 0; i < min * 3600; i++) {
    const P = { ...player(i * DT, T) }; T.step(DT, P); const p = { ...P, l: 4.7, w: 1.9 }
    for (const V of T.list) {
      let o = old.get(V.id); if (!o) { old.set(V.id, (o = { yaw: V.yaw, t: 0, x: V.x, z: V.z })); if (i) r.spawns.push([V.x - P.x, V.z - P.z, P.fx, P.fz]) } if (V.free) continue
      const d = Math.abs(ang(V.yaw - o.yaw)), go = H(V.x - o.x, V.z - o.z); assert.ok(Number.isFinite(V.x + V.z + V.y + V.yaw + V.v) && go < 1, `car ${V.id} jumped ${go} m`); r.turn = Math.max(r.turn, d - go * 0.2) // a car on full lock turns about 0.2 rad in a metre
      o.yaw = V.yaw; o.x = V.x; o.z = V.z; o.t = V.v < 0.3 ? o.t + DT : 0; r.stand = Math.max(r.stand, o.t); r.kmh += V.v * 3.6; r.n++; if (V.horn) r.horns++; if (V.signal) r.sig++; if (P.y === 0 && boxes(V, p)) r.hits.add(V.id)
    }
    if (i % 5 === 0) for (let a = 0; a < T.list.length; a++) for (let b = a + 1; b < T.list.length; b++) { const A = T.list[a], B = T.list[b]; if (Math.abs(A.x - B.x) < 13 && Math.abs(A.y - B.y) < 2 && (P.level || A.layer === B.layer) && boxes(A, B)) r.crash.push(`${(i * DT).toFixed(1)} s: ${A.id} and ${B.id} at ${A.x.toFixed(0)}, ${-A.z.toFixed(0)}`) }
    each?.(T, i * DT, P)
  }
  r.kmh /= r.n; r.cars = r.n / (min * 3600); return r
}

test('10 minutes in town: no contact, no red light, no endless jam, no jumping, all on their lanes', () => {
  const L = town(), segs = L.lanes.flatMap(l => { const o = []; for (let i = 0; i + 3 < l.p.length; i += 2) o.push(l.p.slice(i, i + 4)); return o }), off = (x, y) => { let m = 1e9; for (const [ax, ay, bx, by] of segs) { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); m = Math.min(m, H(ax + dx * t - x, ay + dy * t - y)) } return m }
  const D = [[1, 0], [0, 1], [-1, 0], [0, -1]], was = new Map(); let red = 0, passed = 0, far = 0, wide = 0, seen = 0, k = 0
  const r = watch(L, { min: 10, each(T) {
    const lamps = T.lights(); for (const V of T.list) { if (V.layer) continue; const c = Math.cos(V.yaw), s = Math.sin(V.yaw), fx = V.x + (c * V.l) / 2, fy = -V.z + (s * V.l) / 2; for (let d = 0; d < 4; d++) { const [a, b] = D[d]; if (c * a + s * b < 0.95) continue; const on = fx * a + fy * b + BOX, side = fx * b - fy * a; if (side < 0 || side > 8) continue; const o = was.get(V.id); if (o !== undefined && o < 0 && on >= 0) { passed++; if (lamps[d] === 0) red++ } was.set(V.id, on) } }
    if (k++ % 30 === 0) for (const V of T.list) { if (H(V.x, V.z) < BOX * 1.5 && !V.layer) continue; const d = off(V.x, -V.z); far = Math.max(far, d); seen++; if (d > 0.5) wide++ }
  } })
  console.log(`town: ${r.cars.toFixed(0)} cars, ${r.kmh.toFixed(0)} km/h, longest stand ${r.stand.toFixed(0)} s, ${passed} passed the lights, ${((100 * wide) / seen).toFixed(1)} % between lanes`)
  assert.deepEqual(r.crash, []); assert.equal(red, 0); assert.ok(passed > 100, `${passed}`); assert.ok(r.stand < 170, `one stood ${r.stand} s`); assert.ok(r.turn < 0.02, `heading jumped by ${r.turn}`); assert.ok(far < 3.7 && wide / seen < 0.03, `${far} m, ${wide / seen}`) // 3.6 m: from the end of the ramp over to the motorway lane beside it
  assert.ok(r.cars > 50 && r.kmh > 30 && r.kmh < 90); assert.ok(r.sig > 0)
})
test('more seeds and the untidy Olaya lanes: still no contact', () => { for (const seed of [2, 3]) { const r = watch(town(), { min: 4, seed }); assert.deepEqual(r.crash, []) } for (const seed of [1, 2]) { const r = watch(olaya(), { min: 4, seed, start: [-60, 600] }); assert.deepEqual(r.crash, []); assert.ok(r.kmh > 25, `${r.kmh}`) } })
test('a car parked across the road: a queue, horns, no contact, and off they go when it leaves', () => {
  let q = 0, gone = 0; const r = watch(town(), { min: 3, start: [150, 250], player: t => (t < 100 ? still(150, -4, Math.PI / 2) : AWAY)(), each(T, t) { const n = T.list.filter(V => V.v < 0.3 && V.x > 60 && V.x < 150 && V.z > 0 && V.z < 8).length; if (t < 100) q = Math.max(q, n); else if (t > 150) gone = Math.max(gone, n) } })
  assert.equal(r.hits.size, 0); assert.deepEqual(r.crash, []); assert.ok(q >= 6, `queue of ${q}`); assert.ok(r.horns > 5, `${r.horns} horns`); assert.equal(gone, 0, 'the queue is still there')
})
test('standing on a fast road: the others see it early, go round it and do not touch it', () => { const r = watch(highway(), { min: 3, start: [0, 400], player: still(0, -8.6, 0.6) }); assert.equal(r.hits.size, 0); assert.deepEqual(r.crash, []); assert.ok(r.kmh > 55, `${r.kmh}`) })
test('drifting in circles on the main road: they brake and lean away, hardly ever touching', () => { const r = watch(town(), { min: 3, start: [150, 250], player: t => ({ x: 150 + 8 * Math.cos(t), z: -8 * Math.sin(t), yaw: t + 2.1, v: 8, fx: -Math.sin(t), fz: -Math.cos(t), y: 0 }) }); console.log(`drift circles: ${r.hits.size} touched, ${r.horns} horns`); assert.deepEqual(r.crash, []); assert.ok(r.hits.size < 14, `${r.hits.size}`); assert.ok(r.horns > 3) })
test('new cars appear 150 to 500 m away and never in view, and the road ahead stays alive', () => {
  for (const kmh of [0, 90, 180]) { const v = kmh / 3.6; let least = 99; const r = watch(highway(), { min: Math.min(2, 5200 / (v + 0.1) / 60), start: [-2700, 200], player: t => ({ x: -2700 + v * t, z: -10, yaw: 0, v, fx: 1, fz: 0, y: 0 }), each(T, t, P) { if (t > 5) least = Math.min(least, T.list.filter(V => V.x > P.x && V.x < P.x + 500).length) } })
    for (const [x, z, fx, fz] of r.spawns) { const d = H(x, z); assert.ok(d >= 150, `${d} m`); assert.ok(d >= 500 || (x * fx + z * fz) / d < 0.5, `in view at ${d} m`) } assert.ok(r.spawns.length > 5); assert.ok(least >= 8, `${kmh} km/h: only ${least} cars ahead`); assert.deepEqual(r.crash, []) }
})
test('reset fills the street around a point at once', () => { const T = createTraffic(town(), { seed: 4 }); T.reset(100, 0); assert.ok(T.list.length > 50); assert.ok(T.list.every(V => H(V.x - 100, V.z) >= 28 && H(V.x - 100, V.z) < 900)); T.reset(-500, 0); assert.ok(T.list.length > 40) })
test('a car that was hit is let go, avoided by the others, and can drive on or be taken away', () => {
  const L = highway(); let V = null, id = 0, touched = 0, back = false; const r = watch(L, { min: 2, start: [0, 300], player: still(0, 200, 0), each(T, t) {
    if (!V && t > 1) { V = T.list.find(c => Math.abs(c.x) < 120 && !c.free && !c.layer && c.v > 15); if (V) { id = V.id; assert.equal(T.release(T.list.indexOf(V)), V); V.yaw += 0.35; V.v = 0 } } else if (V && !back) { assert.equal(V.id, id); assert.equal(V.free, true); for (const W of T.list) if (W !== V && boxes(V, W)) touched++; if (t > 40) back = T.resume(V) } else if (back && t > 60 && V.id === id) assert.ok(V.v > 10, 'it did not drive on')
  } }); assert.ok(V && back, 'never went back'); assert.equal(touched, 0); const n = r.T.list.length; r.T.remove(0); assert.equal(r.T.list.length, n - 1)
})
test('same seed, same street; another seed, another street', () => { const run = seed => { const T = createTraffic(town(), { seed }); T.reset(0, 0); const P = still(0, 0, 0)(); P.y = 99; for (let i = 0; i < 3600; i++) T.step(DT, P); return T.list.map(V => [V.id, V.x, V.z, V.yaw, V.v, V.car, V.color].join()).join('|') }; assert.equal(run(9), run(9)); assert.notEqual(run(9), run(10)) })
test('ids, sizes and colours come from the list of cars; buses stay in slow lanes', () => {
  const cars = [{ id: 'shas', kind: 'pickup', dims: [5, 1.7, 1.7], wheels: { front: 1.5, rear: -1.4 }, paints: [['أبيض', '#f4f4f0'], ['بيج', '#c9b48a']] }, { id: 'city_bus', kind: 'bus', dims: [11, 2.5, 3], wheels: { front: 3, rear: -3 }, paints: [['أبيض', '#ffffff']] }, { id: 'taxi', kind: 'taxi', dims: [4.8, 1.8, 1.5], paints: [['أبيض', '#ffffff'], ['أحمر', '#aa0000']] }]
  const T = createTraffic(highway(), { cars, seed: 3 }), n = {}; for (let k = 0; k < 6; k++) { T.reset(k * 300, 0); for (const V of T.list) { n[V.car] = (n[V.car] || 0) + 1; assert.ok(cars.find(c => c.id === V.car).paints.some(p => p[1] === V.color)); if (V.car === 'taxi') assert.equal(V.color, '#ffffff'); if (V.car === 'city_bus') assert.ok(Math.abs(Math.abs(V.z) - 15.8) < 0.3 || Math.abs(Math.abs(V.z) - 29.4) < 0.3, `bus at ${V.z}`) } } assert.ok(n.shas > n.city_bus && n.taxi > 0 && n.city_bus > 0, JSON.stringify(n))
})
test('the cars of the game: no contact, the right mix, and long ones only where they fit', () => {
  for (const [L, start] of [[town(), [0, 0]], [olaya(), [-60, 600]]]) {
    const n = {}, wide = (T, V) => { const g = V.rt[0], N = T.net; let k = 0; for (let e = N.noff[g]; e < N.noff[g + 1]; e++) if (N.nb[0][e] >= 0 || N.nb[1][e] >= 0) k++; return N.segs[g].built || N.len[g] < 40 || k > (N.noff[g + 1] - N.noff[g]) / 2 }; let all = 0, k = 0
    const r = watch(L, { min: 5, seed: 6, start, cars: STREET, each(T) { if (k++ % 60) return; for (const V of T.list) { all++; n[V.car] = (n[V.car] || 0) + 1; if (V.car === 'bus') assert.ok(wide(T, V), `bus on a narrow road at ${V.x}, ${-V.z}`) } } })
    const part = id => (n[id] || 0) / all; console.log(`the cars of the game: ${Object.keys(n).sort().map(id => `${id} ${(100 * part(id)).toFixed(1)} %`).join(', ')}`)
    assert.deepEqual(r.crash, []); assert.ok(part('bus') > 0.015 && part('bus') < 0.055, `bus ${part('bus')}`); assert.ok(part('truck') > 0.025 && part('truck') < 0.07, `truck ${part('truck')}`); assert.ok(part('taxi') > 0.05 && part('taxi') < 0.11, `taxi ${part('taxi')}`); assert.equal(Object.keys(n).length, STREET.length)
  }
})
test('60 cars cost less than 0.35 ms a step', () => {
  const T = createTraffic(town(), { seed: 5 }), P = still(150, -4, 1.5)(); T.reset(150, 60); for (let i = 0; i < 1500; i++) T.step(DT, P); const t = []; for (let k = 0; k < 40; k++) { const a = performance.now(); for (let i = 0; i < 100; i++) T.step(DT, P); t.push((performance.now() - a) / 100) } t.sort((a, b) => a - b); console.log(`one step with ${T.list.length} cars: ${t[20].toFixed(3)} ms (slowest hundred ${t[39].toFixed(3)})`); assert.ok(T.list.length > 55); assert.ok(t[20] < 0.35, `${t[20]} ms`)
})
test('heights: a car follows lane.z and tilts with it, and ignores a player on the bridge above', () => {
  const L = { lanes: [{ p: [-600, 0, -100, 0, 0, 0, 100, 0, 600, 0], z: [0, 0, -6, 0, 0], v: 60, road: 0, layer: 0, next: [], light: -1 }], lights: [] }; let low = 0, tilt = 0; const r = watch(L, { min: 2, start: [0, 300], player: () => ({ x: 0, z: 0, yaw: 1.5, v: 0, fx: 0, fz: 1, y: 0.5 }), each(T) { for (const V of T.list) { low = Math.min(low, V.y); tilt = Math.max(tilt, Math.abs(V.pitch)); if (Math.abs(V.x + 50) < 1) assert.ok(V.pitch < -0.04) } } })
  assert.ok(low < -5.7 && tilt < 0.07, `${low} ${tilt}`); assert.ok(r.kmh > 40, `${r.kmh}`)
})
// ---- the real levels, as soon as they exist
const dir = new URL('../levels/', import.meta.url); for (const id of fs.existsSync(dir) ? fs.readdirSync(dir) : []) {
  const f = new URL(`${id}/level.json`, dir); if (!fs.existsSync(f)) continue; const L = JSON.parse(fs.readFileSync(f)); if (!L.lanes?.length) continue
  test(`level ${id}: no contact and no red light at the start and at the busiest junctions`, () => {
    const by = {}; for (const l of L.lights || []) (by[l.cross] ??= []).push(l); const mid = (l, k) => l.reduce((t, q) => t + q[k], 0) / l.length, flat = !L.lanes.some(l => l.layer && !l.z)
    const spots = [L.start ? [L.start.x, L.start.y] : L.lanes[0].p.slice(0, 2), ...Object.values(by).sort((a, b) => b.length - a.length).slice(0, 4).map(l => [mid(l, 'x'), mid(l, 'y')])]
    for (const cars of [undefined, STREET]) for (const [x, y] of spots) {
      const on = new Map(); let red = 0, passed = 0
      const r = watch(L, { min: 2, cars, start: [x, -y], player: () => ({ x, z: -y, yaw: 0, v: 0, fx: 1, fz: 0, y: 99, level: flat }), each(T) { const st = T.lights(); for (const V of T.list) { const g = V.rt[0], l = T.net.light[g]; if (l < 0) continue; const q = V.odo - V.ro[0] + V.fr - T.net.len[g], o = on.get(V.id); if (o?.g === g && o.q < 0 && q >= 0) { passed++; if (st[l] === 0) red++ } on.set(V.id, { g, q }) } } })
      console.log(`${id}${cars ? ', cars of the game,' : ''} at ${x | 0}, ${y | 0}: ${r.cars.toFixed(0)} cars, ${r.kmh.toFixed(0)} km/h, longest stand ${r.stand.toFixed(0)} s, ${passed} passed the lights, ${red} on red, contacts ${r.crash.length}`)
      assert.deepEqual(r.crash.slice(0, 5), []); assert.equal(red, 0); assert.ok(r.turn < 0.03, `heading jumped by ${r.turn}`); assert.ok(r.kmh > 15, `${r.kmh} km/h`)
    }
  })
}

// King Fahd Road at 408, 254: a bus needs several crossings at once and the junction locks. Red lights once restarted the clock of the clean-up, and cars stood there for ten minutes.
test('a locked junction clears itself while nobody looks at it', { skip: !fs.existsSync(new URL('../levels/king_fahd/level.json', import.meta.url)) }, () => {
  const L = JSON.parse(fs.readFileSync(new URL('../levels/king_fahd/level.json', import.meta.url))), T = createTraffic(L, { cars: [...CARS, ...TRAFFIC], seed: 1, max: 60, density: 1.4 }), still = new Map(); let worst = 0
  for (let i = 0; i < 10 * 3600; i++) { const a = i * DT * 0.08, P = { x: 408 + 130 * Math.cos(a), z: -254 + 130 * Math.sin(a), y: 25, v: 10.4, yaw: -(a + Math.PI / 2), l: 4.7, w: 1.9 }; if (!i) T.reset(P.x, P.z); T.step(DT, P); if (i % 30) continue; for (const V of T.list) { const s = V.v < 0.3 ? (still.get(V.id) || 0) + 0.5 : V.v > 2 ? 0 : still.get(V.id) || 0; still.set(V.id, s); worst = Math.max(worst, s) } }
  console.log(`locked junction: the longest stand is ${worst} s`); assert.ok(worst < 150, `${worst} s`)
})
