// Everything that lives in the street: parked cars, cones, traffic, people. Fills in and empties with the cells.
import * as THREE from 'three'
import { Buf } from './buf.js'
import { cityLit } from './city.js'
import { COL } from './cars-many.js'
import { rng, NIGHT } from './shared.js'
import { createGlow, carGlow } from './glow.js'
import { behind } from './behind.js'
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), ang = a => Math.atan2(Math.sin(a), Math.cos(a))
export function createCones(scene, P, N = 60) {
  const b = new Buf(), o = [0.86, 0.2, 0.03], w = [0.92, 0.92, 0.9]; b.box(0, 0, 0, 0.38, 0.04, 0.38, 0, [0.72, 0.17, 0.03]); b.cyl(0, 0.04, 0, 0.15, 0.115, 0.17, 14, o, false); b.cyl(0, 0.21, 0, 0.115, 0.085, 0.15, 14, w, false); b.cyl(0, 0.36, 0, 0.085, 0.055, 0.14, 14, o, false); b.cyl(0, 0.5, 0, 0.055, 0.03, 0.2, 14, o)
  const m = new THREE.InstancedMesh(b.geo(), cityLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 })), N); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; scene.add(m); let list = []
  return { get list() { return list }, set(l) { for (const p of list) P.removeCone(p); list = l.slice(0, N); for (const p of list) P.addCone(p); m.count = list.length; this.sync(true) }, sync(all) { let ch = all; list.forEach((p, i) => { if (!all && p.body.isSleeping()) return; const t = p.body.translation(); p.x = t.x; p.z = t.z; m.setMatrixAt(i, M.compose(V.copy(t), Q.copy(p.body.rotation()), ONE)); ch = true }); if (ch) m.instanceMatrix.needsUpdate = true } }
}
export async function createLife({ scene, P, many, cars, people, shopCar }) {
  const models = await Promise.all(cars.map(c => many.get(c))), parked = new Map(), folk = new Map(), pool = c => models[cars.indexOf(c)].pool; let traffic = null, police = null, movers = [], all = [], dirtyFolk = false, clock = 0; const glow = createGlow(scene)
  const spec = id => cars.find(k => k.id === id) || cars[0], C = new THREE.Color(), rgb = h => (Array.isArray(h) ? h : C.setHex(typeof h === 'number' ? h : parseInt(String(h).replace('#', ''), 16) || 0xd8d5cb).toArray())
  const pick = r => { let s = 0; const W = cars.map(c => c.street ?? { bus: 0, truck: 0.15, sport: 0.25, taxi: 0.35 }[c.kind] ?? 1), sum = W.reduce((a, b) => a + b, 0); r *= sum; for (let i = 0; i < cars.length; i++) if ((s += W[i]) >= r) return cars[i]; return cars[0] }, tint = (c, r) => (c.drive === false && /taxi|truck|bus/.test(c.kind) ? rgb(c.paints[Math.floor(r * r * c.paints.length)][1]) : COL[Math.floor(r * r * COL.length)]), solid = c => (c.box ? [c.box[1] * 2, c.box[2] * 2, c.dims[2], c.box[0]] : c.dims)
  const own = e => (e.unit ? police || {} : traffic)
  const life = {
    parked, close: null, ground: null, deeds: null, // what the player did since the last picture: { touch: traffic entry he hit, hit: how hard (m/s), surf: ground under him }
     get movers() { return movers }, get traffic() { return traffic }, get police() { return police }, get cars() { return all },
    addCell(id, c, o, surface) {
      const R = rng(c.i * 131 + c.j * 17 + 5), list = o.cars.map(([x, y, a]) => { const k = pick(R()); return { x, z: -y, a, y: surface(x, -y) > 60 ? 0.15 : 0, car: k, dims: solid(k), mass: k.phys?.m || 1500, c: tint(k, R()), f: [0, 0, 0] } })
      for (const q of o.shopCars || []) { const k = shopCar || pick(R()); list.push({ x: q.x, z: q.z, a: q.a, y: q.y, car: k, dims: solid(k), mass: 1e6, still: true, c: tint(k, R()), f: [0, 0, 0] }) }
      parked.set(id, list); P.addParked(id, list.filter(p => !p.still)); cars.forEach((k, i) => models[i].pool.set(id, list.filter(p => p.car === k)))
      // people of the shops, and a few walking along the pavement
      const F = [...(o.people || []), ...(c.marks || [])]; for (const w of o.walks || []) { let L = 0; for (let i = 2; i < w.length; i += 2) L += Math.hypot(w[i] - w[i - 2], w[i + 1] - w[i - 1]); if (L < 14) continue; const n = Math.min(3, Math.floor(L / 60 + R() * 0.8)); for (let k = 0; k < n; k++) { const p = []; for (let i = 0; i < w.length; i += 2) p.push(w[i], -w[i + 1]); const r = R(); F.push({ type: r < 0.42 ? 'thobe_shemagh' : r < 0.6 ? 'thobe' : r < 0.78 ? 'youth' : r < 0.93 ? 'abaya' : 'worker', x: p[0], z: p[1], y: 0.15, a: 0, act: 'walk', path: k & 1 ? p.reduceRight((q, _, i, s) => (i % 2 ? q : (q.push(s[i], s[i + 1]), q)), []) : p, speed: 1.05 + R() * 0.45, seed: Math.floor(R() * 1e6), at: R() }) } }
      folk.set(id, F); dirtyFolk = true
    },
    /** how many people stand or walk within r metres */
    watchers(x, z, r = 45) { let n = 0; for (const l of folk.values()) for (const p of l) if (Math.hypot((p.x ?? 1e9) - x, (p.z ?? 1e9) - z) < r) n++; return n },
    dropCell(id) { parked.delete(id); for (const m of models) m.pool.set(id, null); folk.delete(id); dirtyFolk = true },
    setTraffic(t) { for (const m of movers) { P.removeMover(m); m.hit = 0 } movers = []; traffic = t; police = null; all = []; life.close = null },
    /** patrol cars: { step(dt, player, traffic), units: [like a traffic entry, siren], release?(unit), resume?(unit), reset(x, z) } */
    setPolice(p) { police = p },
    step(dt, car) {
      // traffic close to the player gets a real body: it follows its plan until it is hit, then physics has it
      for (const e of movers) { const b = e.body; if (!b || e.hit) continue; const t = b.translation(), q = b.rotation(), yaw = 2 * Math.atan2(q.y, q.w); b.setLinvel({ x: Math.cos(e.yaw) * e.v + (e.x - t.x) * 9, y: 0, z: -Math.sin(e.yaw) * e.v + (e.z - t.z) * 9 }, true); b.setAngvel({ x: 0, y: ang(e.yaw - yaw) * 9, z: 0 }, true) } void dt; void car
    },
    touch(p) { const e = p?.ref || p; if (!e || !movers.includes(e) || e.hit) return false; e.hit = 1e-3; P.freeMover(e); (police?.units.includes(e) ? police.release?.(e) : traffic.release(e)); return true },
    update(dt, camera, car, dx, dz) {
      const cam = camera.position
      if (traffic) {
        const me = { x: car.x, z: car.z, y: P.h, v: car.speed, yaw: car.yaw, vx: car.vx, vz: car.vz, w0: car.w, beta: car.beta, layer: car.layer || 0, fx: dx, fz: dz, l: life.size?.[0], w: life.size?.[1], cx: life.size?.[3] || 0, surf: life.ground?.(car.x, car.z) ?? 0, folk: life.watchers(car.x, car.z, 12), ...life.deeds }; clock += dt
        if (police) { police.step(dt, me, traffic); traffic.siren?.(police.units) } traffic.step(dt, me); life.deeds = null; const S = (all = police ? [...traffic.list, ...police.units] : traffic.list), L0 = car.layer || 0, level = e => (e.layer || 0) === L0 || (Math.abs((e.y || 0) - me.y) < 1.2 && Math.hypot(e.x - car.x, e.z - car.z) < 42)
        // an entry can be reused for another car: its id tells. A car that was hit is left to physics, then drives on if it can
        movers = movers.filter(e => {
          const d = Math.hypot(e.x - car.x, e.z - car.z); if (e.mid !== e.id || !S.includes(e)) { P.removeMover(e); e.hit = 0; return false }
          if (e.hit) { e.hit += dt; const t = e.body.translation(), q = e.body.rotation(), v = e.body.linvel(); e.x = t.x; e.z = t.z; e.yaw = 2 * Math.atan2(q.y, q.w); e.v = Math.hypot(v.x, v.z); if (d > 90) { P.removeMover(e); e.hit = 0; own(e).remove?.(e); return false } if (e.hit > (e.unit ? 1.5 : 5) && e.v < (e.unit ? 6 : 0.3) && d > (e.unit ? 3 : 7)) { e.hit = e.unit ? 1 : 3.5; if (own(e).resume?.(e)) { P.removeMover(e); e.hit = 0; return false } } return true }
          if (d > 55 || e.bl !== L0 || !level(e)) { P.removeMover(e); return false } return true
        })
        for (const e of S) { if (!level(e)) continue; const d = Math.hypot(e.x - car.x, e.z - car.z); if (d < 42 && !e.body) { e.bl = L0; e.mid = e.id; e.hit = 0; P.addMover(e, solid(spec(e.car)), spec(e.car).phys?.m || 1500, L0); movers.push(e) } if (e.horn && d < 70) life.onHorn?.(e, d); if (e.say && d < 40) life.onSay?.(e) }
        for (let i = 0; i < cars.length; i++) {
          const m = models[i], l = S.filter(e => e.car === cars[i].id), was = m.traffic || []; let same = l.length === was.length; for (let k = 0; k < l.length && same; k++) same = l[k] === was[k] && l[k].iid === l[k].id
          if (!same) { m.traffic = l; m.pool.set('traffic', l.map(e => { if (e.iid !== e.id) { e.iid = e.id; e.it = { c: rgb(e.color), f: [0, 0, 1] } } return e.it })) }
          const blink = clock % 0.7 < 0.35 ? 1 : 0; for (const e of l) { const it = e.it; it.x = e.x; it.z = e.z; it.y = e.y || 0; it.a = e.yaw; it.p = e.pitch || 0; it.f[0] = e.brake > 0.05 ? 1 : 0; it.f[1] = e.siren ? 6 - [2, 0, 2, 0, 1, 0, 1, 0][Math.floor(clock * 9 + e.id * 3) % 8] : e.signal || e.hazard || e.hit ? blink : 0; it.f[2] = 1 + (e.beam ? 1 : 0); m.pool.move(it) }
        }
        glow.begin(); for (const e of S) if ((e.beam || e.siren) && Math.hypot(e.x - car.x, e.z - car.z) < 260) { const k = spec(e.car); carGlow(glow, e, k.dims[0], k.dims[2], clock, NIGHT.value) } glow.draw(camera); life.close = behind(S, car, life.size?.[0] || 4.8, 45, 2.6, L0)
      }
      for (const l of parked.values()) for (const p of l) { if (!p.body || p.body.isSleeping()) continue; const t = p.body.translation(), q = p.body.rotation(); p.x = t.x; p.z = t.z; p.a = 2 * Math.atan2(q.y, q.w); pool(p.car).move(p) }
      many.update(cam, dx, dz); if (people) { if (dirtyFolk) { dirtyFolk = false; people.set([...folk.values()].flat()) } people.update(dt, camera, car) } 
    },
    /** the cars that another camera sees (the mirror); null = back to the normal view */
    look(c, dx, dz) { many.update(c.position, dx, dz); glow.face(c) },
    clear() { life.setTraffic(null); glow.off(); for (const id of [...parked.keys()]) life.dropCell(id); for (const m of models) { m.traffic = null; m.pool.set('traffic', null) } folk.clear(); people?.set([]) },
  }
  return life
}
