import test from 'node:test'; import assert from 'node:assert/strict'
import { createCrowd, threat, TYPES, CLIPS, footAt, buildBody, bake } from '../js/people.js'
import { buildShop, KINDS } from '../js/shops/index.js'; import { Buf } from '../js/buf.js'
import { rng } from '../js/shared.js'
const DT = 1 / 60, still = { x: 1e4, z: 1e4, vx: 0, vz: 0, yaw: 0 }
const inside = (p, c, m = 0) => { const k = Math.cos(c.yaw), s = Math.sin(c.yaw), dx = p.x - c.x, dz = p.z - c.z; return Math.abs(dx * k - dz * s) < 2.45 + m && Math.abs(dx * s + dz * k) < 1.05 + m }

test('a drifting car driven at people never touches anyone', () => {
  const R = rng(5); let steps = 0, forced = 0
  for (let round = 0; round < 40; round++) {
    const C = createCrowd(); C.set(Array.from({ length: 60 }, (_, i) => ({ type: TYPES[i % 7], x: (R() - 0.5) * 70, z: (R() - 0.5) * 26, a: R() * 6.28, act: ['stand', 'talk', 'work', 'sit', 'film'][i % 5], seed: i + round * 100, ...(i % 3 ? {} : { path: [-30, i % 9, 30, i % 9 + 2] }) })))
    const v = 6 + R() * 34, c = { x: -80, z: (R() - 0.5) * 10, vx: v, vz: 0, yaw: 0 }; let h = 0, w = 0; const slide = (R() - 0.5) * 1.6
    for (let k = 0; k < 420; k++) {
      if (k % 40 === 0) { w = (R() - 0.5) * 1.4; if (R() < 0.4) { const q = C.list[Math.floor(R() * 60)]; w = Math.max(-1.5, Math.min(1.5, Math.atan2(q.z - c.z, q.x - c.x) - h)) } } // sometimes it is steered straight at somebody
      h += w * DT; c.vx = Math.cos(h) * v; c.vz = Math.sin(h) * v; c.yaw = -h + slide * Math.min(1, k / 100); c.x += c.vx * DT; c.z += c.vz * DT
      const was = C.list.map(p => [p.x, p.z]); C.step(DT, c); C.list.forEach((p, i) => { steps++; assert.ok(!inside(p, c, 0.3) || p.hidden, `round ${round} step ${k} person ${i}`); if (Math.hypot(p.x - was[i][0], p.z - was[i][1]) > 6.2 * DT) forced++ })
    }
  }
  assert.ok(forced / steps < 0.002, `jumps out of the way too fast: ${forced} of ${steps}`)
})
test('people who had to move come back to their place and their work', () => {
  const C = createCrowd(); C.set([{ type: 'thobe', x: 0, z: 1, a: 1, act: 'stand', seed: 1 }, { type: 'worker', x: 6, z: -1, a: 2, act: 'work', how: 'tyre', seed: 2 }, { type: 'youth', x: 3, z: 0.5, a: 0, act: 'sit', seed: 3 }])
  const c = { x: -40, z: 0, vx: 22, vz: 0, yaw: 0 }; let far = 0; for (let k = 0; k < 60 * 25; k++) { if (c.x < 200) c.x += c.vx * DT; else c.vx = 0; C.step(DT, c); far = Math.max(far, Math.abs(C.list[0].z)) }
  assert.ok(far > 3, 'stepped aside ' + far); for (const p of C.list) { assert.ok(Math.hypot(p.x - p.hx, p.z - p.hz) < 0.35, p.type + ' is back'); assert.equal(p.mode, 'post') } assert.equal(C.list[1].idle, 'tyre'); assert.ok(Math.abs(Math.sin((C.list[0].a - 1) / 2)) < 0.05)
})
test('a car that is slow, far or going away frightens nobody', () => {
  const o = {}; assert.equal(threat(0, 0, { x: -10, z: 0, vx: 1, vz: 0, yaw: 0 }, 0, o), false); assert.equal(threat(0, 0, { x: -200, z: 0, vx: 20, vz: 0, yaw: 0 }, 0, o), false); assert.equal(threat(0, 0, { x: 10, z: 0, vx: 20, vz: 0, yaw: 0 }, 0, o), false); assert.equal(threat(0, 9, { x: -30, z: 0, vx: 20, vz: 0, yaw: 0 }, 0, o), false)
  assert.equal(threat(0, 1, { x: -30, z: 0, vx: 20, vz: 0, yaw: 0 }, 0, o), true); assert.equal(o.side, 1); assert.equal(threat(0, 8, { x: -30, z: 0, vx: 20, vz: 0, yaw: 0 }, 0.36, o), true, 'the bend is seen coming')
})
test('walls: people run to the open side', () => {
  const C = createCrowd({ blocked: (x, z) => z < -1 }); C.set([{ type: 'thobe', x: 0, z: -0.6, act: 'stand', seed: 4 }]); const c = { x: -45, z: 0, vx: 18, vz: 0, yaw: 0 }; for (let k = 0; k < 200; k++) { c.x += c.vx * DT; C.step(DT, c); assert.ok(!inside(C.list[0], c)) } assert.ok(C.list[0].z > 1)
})
test('doors: in, away for a while, and out again', () => {
  const C = createCrowd(); C.set([{ type: 'abaya', x: 0, z: 5, path: [0, 5, 0, 0, 'door'], seed: 9 }]); const p = C.list[0]; let gone = 0, back = false, zmin = 9
  for (let k = 0; k < 60 * 60; k++) { C.step(DT, still); zmin = Math.min(zmin, p.z); if (p.hidden) gone += DT; if (gone && !p.hidden && p.z > 4) back = true } assert.ok(gone > 7.5, 'was inside ' + gone); assert.ok(back, 'came out'); assert.ok(zmin < -0.5, 'walked through the door')
})
test('shoppers carry bags out and leave empty', () => {
  const C = createCrowd(); C.set([{ type: 'youth', x: 0, z: 9, path: [0, 9, 'empty', 0, 0, 'gate', 0, -4, 'browse', 2, -4, 'pay', 'bags', 0, 0, 0, 9], seed: 3 }]); const p = C.list[0], seen = new Set(); for (let k = 0; k < 60 * 70; k++) { C.step(DT, still); seen.add(p.load + (p.v > 0.3 ? 'w' : 's')) } assert.ok(seen.has('1w') && seen.has('0w') && seen.has('0s'))
})
test('a good drift makes people film, a straight drive does not', () => {
  const run = slip => { const C = createCrowd(); C.set(Array.from({ length: 40 }, (_, i) => ({ type: 'youth', x: i - 20, z: 14, act: 'stand', seed: i }))); const c = { x: -30, z: 0, vx: 12, vz: 0, yaw: slip }; let film = 0; for (let k = 0; k < 240; k++) { c.x += c.vx * DT; C.step(DT, c); film = Math.max(film, C.list.filter(p => p.mode === 'watch').length) } return [film, C.list] }
  const [n, L] = run(0.6); assert.ok(n > 20, n + ' watch'); assert.equal(run(0)[0], 0); assert.ok(L.length === 40)
})
test('friends who meet stop, face each other and go on', () => {
  const C = createCrowd(); C.set([{ type: 'thobe', x: 0, z: 0, path: [0, 0, 60, 0], seed: 1 }, { type: 'thobe', x: 30, z: 0.9, path: [60, 0.9, 0, 0.9], seed: 2 }]); let chat = false; for (const p of C.list) p.chatT = -1
  for (let r = 0; r < 12 && !chat; r++) for (let k = 0; k < 600; k++) { C.step(DT, still); for (const p of C.list) if (p.mode === 'chat') chat = true; else p.chatT = -1 } assert.ok(chat); for (let k = 0; k < 60 * 30; k++) C.step(DT, still); assert.ok(C.list.every(p => p.mode !== 'chat' || p.t < 20))
})
test('people on the pavement do not run into the road when a car weaves past', () => {
  for (const [road, share] of [[(x, z) => z > 4.4, 0.002], [null, 0.1]]) { const C = createCrowd({ road }); C.set(Array.from({ length: 40 }, (_, i) => ({ type: TYPES[i % 7], x: i * 3 - 40, z: 3.2 + (i % 3) * 0.3, act: 'stand', seed: i }))); let crossed = 0, all = 0, ran = 0
  for (let r = 0; r < 4; r++) { const c = { x: -110, z: 7.4, vx: 17, vz: 0, yaw: 0 }; for (let k = 0; k < 60 * 14; k++) { const z = 7.4 + Math.sin(k * DT * 1.1) * 2.6; c.x += 17 * DT; c.vz = (z - c.z) / DT; c.z = z; C.step(DT, c); for (const p of C.list) { if (p.mode === 'flee') ran++; assert.ok(!inside(p, c)); all++; if (p.z > 6.5) crossed++ } } }
  assert.ok(ran > 100, 'they do step back'); assert.ok(crossed <= all * share, `${crossed} of ${all} steps on the road`) }
})
test('people in front of a shop press against its wall and stay off the road', () => {
  const C = createCrowd({ road: (x, z) => z > 4.4, blocked: (x, z) => z < 0 }); C.set(Array.from({ length: 24 }, (_, i) => ({ type: TYPES[i % 7], x: i * 3 - 36, z: 1.2 + (i % 4) * 0.35, act: 'stand', seed: i }))); let moved = 0
  for (const amp of [1.2, 2.6]) { const c = { x: -80, z: 7, vx: 17, vz: 0, yaw: 0 }; for (let k = 0; k < 600; k++) { const z = 7 + Math.sin(k / 60 * 1.1) * amp; c.x += 17 / 60; c.vz = (z - c.z) * 60; c.z = z; C.step(1 / 60, c); for (const p of C.list) { assert.ok(p.z < 4.9, `${p.type} on the road at ${p.z.toFixed(1)}`); assert.ok(p.z > -0.1, 'through the wall'); if (p.mode === 'flee') moved++ } } }
  assert.ok(moved > 0, 'nobody noticed the car')
})
test('words in a path: under a roof, out again, and a place to begin', () => {
  const path = [0, 9, 'empty', '', 0, 0, 'gate', 'in', 0, -4, 'pay', 'bags', 1, 0, 'out', '', 1, 9, 0, 9], C = createCrowd(); C.set([0, 0.4, 0.55, 0.9].map((at, i) => ({ type: 'thobe', x: 0, z: 9, path, at, seed: i })))
  assert.deepEqual(C.list.map(p => [p.in, p.load]), [[0, 0], [1, 0], [1, 1], [0, 1]]); assert.ok(C.list[1].z < 1 && C.list[3].z > 4); const p = C.list[0], seen = new Set(); for (let k = 0; k < 60 * 60; k++) { C.step(DT, still); seen.add(p.in + '' + p.load); if (p.z < -1) assert.equal(p.in, 1); if (p.z > 1.2) assert.equal(p.in, 0) } assert.ok(seen.has('10') && seen.has('11') && seen.has('01'))
  const c = { x: 0, z: 40, vx: 0, vz: -20, yaw: Math.PI / 2 }, q = createCrowd(); q.set([{ type: 'worker', x: 0, z: -3, act: 'work', how: 'hood', in: 1, seed: 1 }]); for (let k = 0; k < 90; k++) { c.z -= 20 * DT; q.step(DT, c); assert.notEqual(q.list[0].mode, 'flee') }
})
test('a new list keeps the people who were there already', () => {
  const a = { type: 'thobe', x: 0, z: 0, path: [0, 0, 80, 0], seed: 1 }, b = { type: 'youth', x: 5, z: 5, seed: 2 }, C = createCrowd(); C.set([a, b]); for (let k = 0; k < 600; k++) C.step(DT, still); const p = C.list[0], x = p.x; assert.ok(x > 5); C.set([b, { type: 'child', x: 1, z: 1, seed: 3 }, a]); assert.equal(C.list[2], p); assert.equal(p.x, x); assert.equal(C.list.length, 3)
})
test('feet do not slide: the planted foot goes back exactly as fast as the body goes forward', () => {
  for (const [clip, st] of [['walk', 0.6], ['walk_bags', 0.6], ['walk_box', 0.6]]) { const D = CLIPS[clip].stride; let worst = 0; for (let i = 0; i < 40; i++) { const u = st * (0.18 + (0.34 * i) / 40), h = 0.004, a = footAt(u, D, st, 0.1), b = footAt(u + h, D, st, 0.1); worst = Math.max(worst, Math.abs(b[0] - a[0] + D * h) / (D * h)) } assert.ok(worst < 0.02, clip + ' slides ' + worst) }
})
test('bodies: three levels, no broken points, feet on the ground', () => {
  const most = [3400, 1100, 190], few = []; for (const t of TYPES) for (const d of [0, 1, 2]) { const B = buildBody(t, d), n = B.i.length / 3; assert.ok(n < most[d], `${t} level ${d}: ${n} triangles`); few.push(n); const q = bake(B, ['stand', 'walk']); let lo = 9, hi = 0; for (let k = 0; k < q.P.length; k += 4) { assert.ok(Number.isFinite(q.P[k] + q.P[k + 1] + q.P[k + 2])); lo = Math.min(lo, q.P[k + 1]); hi = Math.max(hi, q.P[k + 1]) } assert.ok(lo > -0.07 && lo < 0.05, /* toes of a tipped foot dip in, toes do not bend */ `${t} ${d} lowest ${lo}`); assert.ok(hi > 1.68 && hi < 1.86, `${t} ${d} height ${hi}`) }
})
test('shops: every kind and width is sound', () => {
  for (const kind of KINDS) for (const w of [4.7, 6, 7.5, 9.6, 12, 14]) for (const seed of [0, 1, 2, 5, 77, 1023]) {
    const B = {}, r = buildShop(n => (B[n] ||= new Buf()), kind, { w, seed }), id = `${kind} ${w} m seed ${seed}`; let tris = 0
    for (const n in B) { assert.ok(['shop_in', 'shop_out', 'shop_sign', 'shop_glass'].includes(n), n); const b = B[n]; tris += b.i.length / 3; assert.ok(b.p.every(Number.isFinite) && b.n.every(Number.isFinite) && b.c.every(v => v >= 0 && v < 6), id); assert.ok(b.u.every(v => v >= -1e-6 && v <= 1.000001), id + ' uv'); for (let k = 0; k < b.p.length; k += 3) assert.ok(Math.abs(b.p[k]) < w / 2 + 0.35 && b.p[k + 1] > -0.2 && b.p[k + 1] < 4.7 && b.p[k + 2] > -r.depth - 0.01 && b.p[k + 2] < 3.1, `${id} ${n} sticks out at ${b.p.slice(k, k + 3)}`) }
    assert.ok(tris < 8600, `${id}: ${tris} triangles`); assert.ok(r.people.length >= 4, id); if (kind === 'workshop') assert.ok(r.cars.some(c => c.lift > 1.5), id)
    for (const p of r.people) { assert.ok(TYPES.includes(p.type)); if (!p.path) assert.ok(Math.abs(p.x) < w / 2 + 0.2 && p.z > -r.depth + 0.4 && p.z < 2.6, `${id} ${p.type} at ${p.x} ${p.z}`); else { let run = 0, nums = 0; for (const v of p.path) if (typeof v === 'string') { assert.equal(nums % 2, 0, id); run++ } else { assert.equal(run % 2, 0, id + ' words in pairs'); run = 0; nums++ } assert.equal(run % 2, 0, id) } }
    const S = r.people.filter(p => !p.path); for (const p of S) for (const q of S) assert.ok(p === q || Math.hypot(p.x - q.x, p.z - q.z) > 0.45, `${id}: two people in one place at ${p.x.toFixed(2)} ${p.z.toFixed(2)}`)
  }
})
