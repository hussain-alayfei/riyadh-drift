import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { createCar, stepCar, move, createRide, ride } from '../js/car-physics.js'
import { createScore, stepScore, crash } from '../js/score.js'
import { CARS, TRAFFIC, POLICE } from '../js/cars.js'
const DT = 1 / 120, deg = r => r * 57.2958
function drive(c, sec, inp, each) { for (let i = 0; i < Math.round(sec / DT); i++) { stepCar(c, typeof inp === 'function' ? inp(i * DT, c) : inp, DT); move(c, DT); each?.(c, i * DT) } return c }
const I = (throttle = 0, steer = 0, brake = 0, handbrake = 0) => ({ throttle, steer, brake, handbrake })
const at = v => { const c = createCar(); c.vx = v; c.w = v / 0.338; c.gear = 2; return c }

test('0 to 100 km/h takes 4 to 7 seconds in a straight line', () => {
  const c = createCar(); let t = 0; drive(c, 9, I(1), (k, s) => { if (!t && k.speed > 27.78) t = s })
  assert.ok(t > 4 && t < 7, `t=${t.toFixed(2)}`); assert.ok(Math.abs(c.z) < 0.01)
})
test('top speed is realistic', () => { const c = drive(createCar(), 60, I(1)); assert.ok(c.speed * 3.6 > 190 && c.speed * 3.6 < 290, `${c.speed * 3.6}`) })
test('brakes from 100 km/h within 50 m and stops', () => { const c = at(27.78); let d = 0; drive(c, 6, (t, k) => I(0, 0, k.speed > 0.9 ? 1 : 0), k => { if (k.speed > 1) d = k.x }); assert.ok(d < 50 && d > 28, `${d}`); assert.ok(c.speed < 1) })
test('stands still with no input', () => { const c = drive(createCar(), 5, I()); assert.ok(c.speed < 0.02) })
for (const car of CARS) {
  const start = v => { const c = createCar(0, 0, 0, car.phys); c.vx = c.u = c.speed = v; c.w = v / c.P.R; c.gear = 4; return c }, stop = (c, i) => { let d = null; drive(c, 9, () => i, k => { if (d === null && k.speed < 1) d = k.x }); return d }
  test(`${car.id}: a held brake stops the car and keeps it there; pressed again it reverses`, () => { const c = start(27.78); drive(c, 8, I(0, 0, 1)); assert.ok(Math.abs(c.u) < 0.3, `${c.u}`); drive(c, 0.2, I()); drive(c, 2, I(0, 0, 1)); assert.ok(c.u < -2, `${c.u}`) })
  test(`${car.id}: the brake wins over the gas, and Space alone stops the car on a straight`, () => { const b = stop(start(27.78), I(0, 0, 1)), g = stop(start(27.78), I(1, 0, 1)), h = stop(start(27.78), I(0, 0, 0, 1)); assert.ok(b < 41, `brake ${b}`); assert.ok(g !== null && g < b + 4, `with gas ${g}`); assert.ok(h !== null && h < 62, `Space ${h}`) })
}
test('reverses when brake is held at standstill, then drives forward again', () => { const c = drive(createCar(), 3, I(0, 0, 1)); assert.ok(c.u < -2, `${c.u}`); drive(c, 4, I(1)); assert.ok(c.u > 3, `${c.u}`) })
test('left input turns left, right input mirrors it exactly', () => {
  const a = at(12), b = at(12); drive(a, 2, I(0.3, 1)); drive(b, 2, I(0.3, -1))
  assert.ok(a.yaw > 0.8 && a.z < 0, `yaw ${a.yaw} z ${a.z}`); assert.ok(Math.abs(a.yaw + b.yaw) < 1e-9 && Math.abs(a.z + b.z) < 1e-9)
})
test('normal cornering at 50 km/h does not slide out', () => { const c = at(14); let m = 0; drive(c, 4, I(0.18, 0.6), k => { m = Math.max(m, Math.abs(deg(k.beta))) }); assert.ok(m < 12, `${m}`) })
for (const v of [13, 19, 25]) test(`handbrake entry at ${Math.round(v * 3.6)} km/h becomes a drift that can be held`, () => {
  const c = at(v), b = []; drive(c, 6, t => I(1, 1, 0, t < 0.45 ? 1 : 0), (k, t) => { if (t > 1.2) b.push(Math.abs(deg(k.beta))) })
  const lo = Math.min(...b), hi = Math.max(...b); assert.ok(lo > 14 && hi < 62, `angle ${lo.toFixed(1)}..${hi.toFixed(1)}`); assert.ok(c.speed * 3.6 > 28, `speed ${c.speed * 3.6}`)
})
test('a tap of the handbrake from walking speed starts a drift, gas alone does not', () => { for (const hb of [1, 0]) { const c = at(5); let m = 0; drive(c, 5, t => I(1, 1, 0, t < 0.5 ? hb : 0), k => { if (k.speed > 5) m = Math.max(m, Math.abs(deg(k.beta))) }); assert.ok(hb ? m > 14 : m < 11, `${hb}: ${m}`) } })
test('letting go of the steering straightens the car', () => { const c = at(19); drive(c, 2.5, t => I(1, 1, 0, t < 0.45 ? 1 : 0)); assert.ok(Math.abs(deg(c.beta)) > 14); drive(c, 1.8, I(0.4, 0)); assert.ok(Math.abs(deg(c.beta)) < 5 && Math.abs(c.r) < 0.25, `b ${deg(c.beta)} r ${c.r}`) })
test('drift can be thrown from left to right', () => { const c = at(20); drive(c, 2, t => I(1, 1, 0, t < 0.4 ? 1 : 0)); assert.ok(c.beta < -0.2, `${c.beta}`); drive(c, 1.6, I(1, -1)); assert.ok(c.beta > 0.2, `${c.beta}`) })
test('full lock and full throttle never spins backwards', () => { const c = at(16); drive(c, 12, t => I(1, 1, 0, t < 0.6 ? 1 : 0), k => { if (k.speed > 5) assert.ok(k.u > -0.5) }) })
test('random driving stays finite and bounded', () => {
  let s = 7; const R = () => ((s = (s * 48271) % 2147483647) / 2147483647); const c = createCar(); let inp = I()
  for (let k = 0; k < 240; k++) { inp = I(R() > 0.3 ? R() : 0, R() > 0.4 ? R() * 2 - 1 : 0, R() > 0.8 ? 1 : 0, R() > 0.85 ? 1 : 0); drive(c, 0.5, inp, q => assert.ok(Number.isFinite(q.x + q.z + q.yaw + q.w) && q.speed < 90 && Math.abs(q.r) < 5)) }
})
test('same feel at 60 and 120 steps per second', () => {
  const run = dt => { const c = at(19); for (let t = 0; t < 4; t += dt) { stepCar(c, I(1, 1, 0, t < 0.45 ? 1 : 0), dt); move(c, dt) } return c }
  const a = run(1 / 60), b = run(1 / 120); assert.ok(Math.abs(deg(a.beta - b.beta)) < 7 && Math.abs(a.speed - b.speed) < 1.6, `${deg(a.beta)} ${deg(b.beta)} ${a.speed} ${b.speed}`)
})
test('score grows in a drift, banks after it and is lost in a crash', () => {
  const s = createScore(), d = { drifting: true, beta: 0.5, speed: 15 }, n = { drifting: false, beta: 0, speed: 15 }
  for (let i = 0; i < 360; i++) stepScore(s, d, DT); assert.ok(s.run > 100 && s.mult === 2)
  for (let i = 0; i < 150; i++) stepScore(s, n, DT); assert.ok(s.total > 100 && s.run === 0 && s.best === s.total)
  const t = s.total; for (let i = 0; i < 240; i++) stepScore(s, d, DT); crash(s); assert.equal(s.total, t); assert.equal(s.event, 'lost')
})
test('the path turns exactly as fast as the tyre forces allow', () => {
  const c = at(19); let dir0 = 0, turn = 0, force = 0
  drive(c, 5, t => I(1, 1, 0, t < 0.45 ? 1 : 0), (k, t) => {
    const d = Math.atan2(-k.vz, k.vx); if (t > 3) { turn += Math.atan2(Math.sin(d - dir0), Math.cos(d - dir0)); const b = Math.atan2(-k.vx * Math.sin(k.yaw) - k.vz * Math.cos(k.yaw), k.vx * Math.cos(k.yaw) - k.vz * Math.sin(k.yaw)); force += ((k.ay * Math.cos(b) - k.ax * Math.sin(b)) / k.speed) * DT } dir0 = d
  }); assert.ok(Math.abs(turn / force - 1) < 0.06, `${turn} ${force}`)
})

// ---- every car the player can drive, with keyboard-like inputs: keys are down or up, nothing between
const DRIVE = CARS.filter(c => c.drive !== false), START = I(1, 1), HB = I(1, 1, 0, 1)
const roll = (car, v) => { const c = createCar(0, 0, 0, car.phys); c.vx = v; c.w = v / c.P.R; for (c.gear = 1; c.gear < c.P.gears.length && ((v / c.P.R) * c.P.gears[c.gear - 1] * c.P.final * 9.549) > c.P.redline * 0.7;) c.gear++; return c }
const kick = (sec = 0.45, s = 1) => t => (t < sec ? I(1, s, 0, 1) : I(1, s))
const tip = c => (Math.abs(c.py) * c.P.h) / ((c.P.tw / 2) * c.P.g) // 1 = the inner wheels leave the road
const TOP = { shas: [150, 185], landcruiser: [190, 215], sport: [250, 300], sedan: [195, 225], coupe: [190, 290] }

test('the car list is complete, the Shas is first, and every file is there', () => {
  assert.equal(CARS[0].id, 'shas'); assert.deepEqual(DRIVE.map(c => c.id), ['shas', 'landcruiser', 'sport', 'sedan', 'coupe'])
  for (const c of CARS) {
    for (const f of [c.glb, c.low, c.far]) if (f) assert.ok(existsSync(new URL('../' + f, import.meta.url)), f)
    assert.ok(c.low && c.far && c.ar && c.dims.length === 3 && c.paints.length && c.wheels.front > c.wheels.rear, c.id)
    if (c.phys) { const { a = 1.33, b = 1.47 } = c.phys; if (c.id !== 'coupe') assert.ok(Math.abs(c.wheels.front - a) < 0.01 && Math.abs(c.wheels.rear + b) < 0.01 && c.wheels.r === c.phys.R, `${c.id}: axles of the model and of the physics differ`) }
  }
})
/** triangles of a model with its four wheels, read from the glb's own list */
function tris(f) {
  const b = readFileSync(new URL('../' + f, import.meta.url)), J = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); let n = 0
  for (const o of J.nodes) if (o.mesh != null) n += J.meshes[o.mesh].primitives.reduce((s, p) => s + J.accessors[p.indices].count / 3, 0) * (o.name === 'wheel' || o.name === 'caliper' ? 4 : 1)
  return n
}
test('the traffic cars are complete, and every model keeps to its triangle limit', () => {
  assert.deepEqual(TRAFFIC.map(c => c.id), ['taxi', 'truck', 'bus', 'suvold', 'saloon', 'family']); assert.equal(new Set([...CARS, ...TRAFFIC, ...POLICE].map(c => c.id)).size, CARS.length + TRAFFIC.length + POLICE.length)
  for (const c of [...TRAFFIC, ...POLICE]) assert.ok(!c.phys && c.drive === false && c.ar && c.kind && c.dims.length === 3 && c.paints.length && c.wheels.front > c.wheels.rear, c.id)
  for (const c of [...CARS, ...TRAFFIC, ...POLICE]) for (const [f, max] of [[c.glb, 120000], [c.low, 4000], [c.far, 600]]) if (f) { const n = tris(f); assert.ok(n > 100 && n <= max, `${f}: ${n}`) }
})
test('patrol cars have both colours of the light bar in both models, and never join the normal traffic', () => {
  const mats = f => { const b = readFileSync(new URL('../' + f, import.meta.url)); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()).materials.map(m => m.name) }
  assert.deepEqual(POLICE.map(c => c.id), ['patrol', 'patrolsuv', 'secret']); for (const c of POLICE) { assert.ok(c.street === 0 && c.traffic === 0, c.id); for (const f of [c.low, c.far]) for (const m of ['bar_r', 'bar_b', 'lampf', 'lampr']) assert.ok(mats(f).includes(m), `${f}: ${m}`) }
  for (const f of [TRAFFIC.at(-1).low, TRAFFIC.at(-1).far]) assert.ok(mats(f).includes('lampf'), f)
})
for (const car of DRIVE) {
  const id = car.id
  test(`${id}: sensible top speed, straight line`, () => { const c = drive(createCar(0, 0, 0, car.phys), 60, I(1)); assert.ok(c.speed * 3.6 > TOP[id][0] && c.speed * 3.6 < TOP[id][1], `${c.speed * 3.6}`); assert.ok(Math.abs(c.z) < 0.01) })
  test(`${id}: brakes from 100 km/h within 55 m`, () => { const c = roll(car, 27.78); let d = 0; drive(c, 7, (t, k) => I(0, 0, k.speed > 0.9 ? 1 : 0), k => { if (k.speed > 1) d = k.x }); assert.ok(d > 28 && d < 55, `${d}`); assert.ok(c.speed < 1) })
  for (const v of [13, 20, 27]) test(`${id}: handbrake at ${Math.round(v * 3.6)} km/h, then the drift holds for 4 s`, () => {
    const c = roll(car, v), b = []; let most = 0; drive(c, 5.4, kick(), (k, t) => { if (t > 1.4) b.push(Math.abs(deg(k.beta))); most = Math.max(most, tip(k)) })
    const lo = Math.min(...b), hi = Math.max(...b); assert.ok(lo > 14 && hi < 62, `angle ${lo.toFixed(1)}..${hi.toFixed(1)}`); assert.ok(c.speed * 3.6 > 28, `${c.speed * 3.6}`); assert.ok(most < 1, `would tip over: ${most.toFixed(2)}`)
  })
  test(`${id}: tandem speed, 120 km/h`, () => { const c = roll(car, 33.3); let lo = 99, hi = 0; drive(c, 4.5, kick(), (k, t) => { const b = Math.abs(deg(k.beta)); if (t > 1.5) { lo = Math.min(lo, b); hi = Math.max(hi, b) } }); assert.ok(lo > 14 && hi < 62, `angle ${lo.toFixed(1)}..${hi.toFixed(1)}`); assert.ok(c.speed * 3.6 > 60, `${c.speed * 3.6}`) })
  test(`${id}: a beginner who taps the key keeps the drift`, () => { const c = roll(car, 17); let lo = 99; drive(c, 6, t => (t < 0.45 ? HB : I(1, t % 0.5 < 0.36 ? 1 : 0)), (k, t) => { assert.ok(k.u > -0.5 || k.speed < 5); if (t > 1.5) lo = Math.min(lo, Math.abs(deg(k.beta))) }); assert.ok(lo > 8, `${lo}`) })
  test(`${id}: a tap of the handbrake from walking speed starts a drift, gas alone does not`, () => { for (const hb of [1, 0]) { const c = roll(car, 5); let m = 0; drive(c, 5, t => I(1, 1, 0, t < 0.5 ? hb : 0), k => { if (k.speed > 5) m = Math.max(m, Math.abs(deg(k.beta))) }); assert.ok(hb ? m > 14 : m < 11, `${hb}: ${m}`) } })
  for (const [how, inp] of [['letting go', I(0.4, 0)], ['steering against it', null]]) test(`${id}: ${how} catches the slide without a spin`, () => {
    const c = roll(car, 20); drive(c, 2.5, kick()); assert.ok(Math.abs(deg(c.beta)) > 14); let done = false, worst = 0
    drive(c, 2.2, inp || ((t, k) => { if (Math.abs(k.beta) < 0.12) done = true; return I(0.3, done ? 0 : -1) }), k => { worst = Math.max(worst, Math.abs(deg(k.beta))); assert.ok(k.u > 0) })
    assert.ok(Math.abs(deg(c.beta)) < 5 && Math.abs(c.r) < 0.3, `angle ${deg(c.beta)} turn ${c.r}`); assert.ok(worst < 62, `${worst}`)
  })
  // Player feedback, 25 December 2026: at speed the car could not be controlled. Without the handbrake the car must stay on its line
  test(`${id}: plain keys at speed never throw the car sideways`, () => {
    for (const v of [14, 20, 28, 38]) for (const [how, f] of Object.entries({ 'gas and key held': t => I(1, t < 2.5 ? 1 : 0), 'quick left and right': t => I(1, t < 3 ? (Math.floor(t / 0.3) % 2 ? -1 : 1) : 0), 'gas let go in the bend': t => I(t < 1 ? 1 : 0, t < 2.5 ? 1 : 0), 'braking in the bend': t => I(t < 1 ? 1 : 0, t < 2.5 ? 1 : 0, t > 1 && t < 2.5 ? 1 : 0) })) {
      const c = roll(car, v); let m = 0; drive(c, 4, f, k => { if (k.speed > 8) m = Math.max(m, Math.abs(deg(k.beta))) }); assert.ok(m < 11 && c.arm === 0, `${how} at ${Math.round(v * 3.6)} km/h: ${m.toFixed(1)}`); assert.ok(Math.abs(c.r) < 0.05, `${how}: still turning ${c.r}`)
    }
  })
  test(`${id}: a short tap at 100 km/h moves the car less than half a lane, and the turn stops when the key is let go`, () => { const c = roll(car, 27.8); drive(c, 0.15, I(1, 1)); drive(c, 0.6, I(1)); const y = c.yaw; assert.ok(y > 0.004 && deg(y) < 3.5, `${deg(y)}`); assert.ok(-c.z > 0.1 && -c.z < 1.75, `${-c.z}`); drive(c, 1, I(1)); assert.ok(Math.abs(deg(c.yaw - y)) < 0.4, `${deg(c.yaw - y)}`) })
  test(`${id}: somebody with a reaction time of 0.22 s keeps his lane and changes it, from standstill to full speed`, () => {
    const c = createCar(0, 0, 0, car.phys), past = []; let key = 0, off = 0, n = 0, worst = 0, m = 0
    drive(c, 40, t => { const lane = (Math.floor(t / 5) % 2) * 3.5; past.push([c.z, c.yaw, c.speed]); const [z, yaw, v] = past[Math.max(0, past.length - 27)], e = Math.max(-0.16, Math.min(0.16, ((lane + z) * 0.9) / Math.max(6, v))) - yaw; key = Math.abs(e) > 0.022 ? Math.sign(e) : 0; if (t % 5 > 3) { const d = Math.abs(lane + c.z); off += d; n++; worst = Math.max(worst, d) } m = Math.max(m, Math.abs(deg(c.beta))); return I(1, key) })
    assert.ok(off / n < 0.8 && worst < 1.9 && m < 8, `off ${(off / n).toFixed(2)} m, worst ${worst.toFixed(2)} m, slide ${m.toFixed(1)}`)
  })
  test(`${id}: links left, right, left`, () => { const c = roll(car, 21), at = []; drive(c, 6.4, t => (t < 0.45 ? HB : I(1, t < 2 ? 1 : t < 4.2 ? -1 : 1)), (k, t) => { for (const s of [1.95, 4.15, 6.35]) if (Math.abs(t - s) < DT / 2) at.push(deg(k.beta)); assert.ok(tip(k) < 1.05, `would tip over: ${tip(k)}`) }); assert.ok(at[0] < -12 && at[1] > 12 && at[2] < -12, at.map(a => a.toFixed(1)).join(' ')) })
  test(`${id}: 60 s of random keys stay finite, on the wheels and bounded`, () => {
    let s = 11; const R = () => ((s = (s * 48271) % 2147483647) / 2147483647), c = createCar(0, 0, 0, car.phys)
    for (let k = 0; k < 150; k++) drive(c, 0.4, I(R() > 0.3 ? 1 : 0, R() > 0.35 ? (R() > 0.5 ? 1 : -1) : 0, R() > 0.8 ? 1 : 0, R() > 0.85 ? 1 : 0), q => { assert.ok(Number.isFinite(q.x + q.z + q.yaw + q.w + q.px + q.py + q.rpm) && q.speed < 90 && Math.abs(q.r) < 5); assert.ok(Math.abs(q.py * q.P.lean[0]) < 0.24 && Math.abs(q.px * q.P.lean[1]) < 0.2, `leans ${deg(q.py * q.P.lean[0])} ${deg(q.px * q.P.lean[1])}`) })
  })
}
test('the cars feel different: the Shas is slow to turn in and leans most, the sports car is the sharpest', () => {
  const m = Object.fromEntries(DRIVE.map(car => { const c = roll(car, 20); let t30 = 9, lean = 0; drive(c, 4, kick(), (k, t) => { if (t30 === 9 && Math.abs(deg(k.beta)) > 25) t30 = t; lean = Math.max(lean, Math.abs(deg(k.py * k.P.lean[0]))) }); return [car.id, { t30, lean }] })), all = Object.values(m)
  assert.ok(m.shas.lean > 2 * m.sport.lean && m.shas.lean === Math.max(...all.map(a => a.lean)), JSON.stringify(m)); assert.ok(m.sport.t30 < m.shas.t30 && m.sport.t30 < m.landcruiser.t30, JSON.stringify(m))
})

// ---------------------------------------------------------------- the body over slopes: King Fahd Road runs in a cutting, up to 6 per cent
/** drives straight along x at v m/s over road(x) and calls each(st, wheels, x) */
function rideOver(car, v, road, each, sec = 12, fps = 60, yaw = 0) {
  const { front, rear, track } = car.wheels, t = track / 2, W = [[front, -t], [front, t], [rear, -t], [rear, t]].map(([x, z], i) => ({ x, z, front: i < 2 })), st = createRide(W), c = createCar(0, 0, yaw, car.phys), co = Math.cos(yaw), si = Math.sin(yaw); c.speed = v; c.vx = v * co; c.vz = -v * si
  for (let i = 0; i < sec * fps; i++) { const s = (v * i) / fps; ride(st, W, c, s * co, -s * si, co, si, 1 / fps, (x, z) => road(x * co - z * si)); each(st, W, s) } return st
}
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * t - (t * t * t * t) / 2 } // its slope goes gently from 0 to 1 (area 0.5)
/** level, down into a cutting 8 m deep at 6 per cent, level, and up again; the bends in height are 40 m long */
const cutting = x => { const g = (a, u) => 0.06 * (u < a ? 0 : u < a + 40 ? 40 * smooth((u - a) / 40) : u - a - 20); return -g(40, x) + g(173.3, x) + g(230, x) - g(363.3, x) }
for (const car of DRIVE) for (const [v, fps] of [[33.3, 60], [33.3, 25], [14, 60]]) test(`${car.id}: rides through the cutting at ${Math.round(v * 3.6)} km/h, ${fps} pictures a second`, () => {
  // in a bend the springs give by a / k: that much is real
  const soft = createCar(0, 0, 0, car.phys).P.sus[0] / 1.95, give = (v * v * 0.06 * 1.5) / 40 / (260 * soft * soft); let sink = 0, wheel = 0, pitch = 0, low = 0; rideOver(car, v, cutting, (st, W, x) => { low = Math.min(low, cutting(x)); sink = Math.max(sink, Math.abs(st.y - cutting(x))); for (const w of W) wheel = Math.max(wheel, Math.abs(w.h - cutting(w.wx))); pitch = Math.max(pitch, Math.abs(st.p - (cutting(x + 1.4) - cutting(x - 1.4)) / 2.8)) }, 420 / v, fps)
  assert.ok(low < -7.9, `${low}`); assert.ok(wheel < 0.001, `a wheel is ${(wheel * 100).toFixed(1)} cm off the road`); assert.ok(sink < give * 1.15 + 0.004, `the body is ${(sink * 100).toFixed(1)} cm off`); assert.ok(pitch < 0.012, `pitch is ${deg(pitch).toFixed(2)} deg off`)
})
test('on a steady slope the body stands exactly as on the level, along and across', () => {
  for (const car of DRIVE) for (const yaw of [0, Math.PI, 2.2]) { const st = rideOver(car, 33.3, x => 0.06 * x, () => {}, 6, 60, yaw); assert.ok(Math.abs(st.y - st.y0) < 0.004 && Math.abs(st.p - 0.06) < 0.0005 && Math.abs(st.r) < 0.0005, `${car.id} yaw ${yaw}: ${st.y - st.y0} ${st.p} ${st.r}`) }
  const car = DRIVE[0], st = rideOver({ ...car }, 33.3, () => 0, () => {}, 4); assert.ok(Math.abs(st.y) < 0.004 && Math.abs(st.p) < 1e-6)
})
test('a kerb is soft, a jump to another place is not a jump of the body', () => {
  for (const car of DRIVE) { let top = 0, dip = 0, last = 0, step = 0; rideOver(car, 10, x => (x > 20 ? 0.15 : 0), (st, W) => { top = Math.max(top, st.y); dip = Math.min(dip, st.y); step = Math.max(step, Math.abs(W[0].h - last)); last = W[0].h }, 6); assert.ok(top < 0.26 && dip > -0.03 && step < 0.09, `${car.id} ${top} ${dip} ${step}`) }
  const car = DRIVE[2], W = [[1, -0.8], [1, 0.8], [-1, -0.8], [-1, 0.8]].map(([x, z], i) => ({ x, z, front: i < 2 })), st = createRide(W), c = createCar(0, 0, 0, car.phys); ride(st, W, c, 0, 0, 1, 0, 1 / 60, () => 0); ride(st, W, c, 900, 0, 1, 0, 1 / 60, () => -7.5)
  assert.equal(st.y, -7.5); assert.equal(st.vy, 0); assert.equal(W[0].h, -7.5); ride(st, W, c, 900, 0, 1, 0, 0, () => -7.5); assert.ok(Number.isFinite(st.y + st.p + st.r))
})
test('a wheel past the edge of a bridge does not fall down to the street', () => {
  const car = DRIVE[1], t = car.wheels.track / 2, W = [[car.wheels.front, -t], [car.wheels.front, t], [car.wheels.rear, -t], [car.wheels.rear, t]].map(([x, z], i) => ({ x, z, front: i < 2 })), st = createRide(W), c = createCar(0, 0, 0, car.phys)
  for (let i = 0; i < 60; i++) ride(st, W, c, i * 0.3, 0, 1, 0, 1 / 60, (x, z) => (z > 0.5 ? 0 : 6)); assert.ok(Math.abs(st.y - 6) < 0.01 && Math.abs(st.r) < 0.001)
})

