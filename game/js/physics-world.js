// Rapier holds the solid things (walls, poles, parked and moving cars, cones). The tyre model in car-physics.js drives the car body.
// Everything moves in the plane; which things the car can touch depends on its layer: ground 0, under -1 (a road in a cutting), over 1 (a flyover).
import RAPIER from '@dimforge/rapier3d-compat'
import { stepCar, createCar } from './car-physics.js'
export const STEP = 1 / 120
const yawQ = a => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }), groups = (m, f) => (m << 16) | f, FREE = { x: 0, y: 0, z: 0 }
const WALL = { 0: 0x01, '-1': 0x08, 1: 0x10 }, PROP = { 0: 0x04, '-1': 0x20, 1: 0x40 }, CAR = 0x02, ALLW = 0x19
export async function createPhysics() {
  await RAPIER.init()
  const w = new RAPIER.World({ x: 0, y: -9.81, z: 0 }); w.timestep = STEP; const fixed = w.createRigidBody(RAPIER.RigidBodyDesc.fixed()), sets = new Map()
  w.createCollider(RAPIER.ColliderDesc.cuboid(20000, 1, 20000).setTranslation(0, -1, 0).setFriction(0.8).setCollisionGroups(groups(ALLW, 0x64)), fixed)
  const car = createCar(), prev = { x: 0, z: 0, yaw: 0, h: 0 }, cur = { hit: 0, hitX: 0, hitZ: 0, cone: false, prop: null }, ray = new RAPIER.Ray(FREE, { x: 0, y: 0, z: 1 }), owner = new Map(), light = new Set()
  let body = null, hull = null, spec = null, wheels = [], surface = () => 0, deck = () => null, layer = 0, knocked = new Set(), h = 0
  const setLayer = v => { layer = car.layer = v; hull?.setCollisionGroups(groups(CAR, WALL[v] | PROP[v])) }
  const heightAt = (x, z, l = layer) => { if (l) { const d = deck(x, z, l); if (d !== null) return d } return surface(x, z) > 60 ? 0.15 : 0 }
  const boxProp = (p, dims, mass, l, kin) => { const b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, 0.7, p.z).setRotation(yawQ(p.a || 0)).enabledTranslations(true, false, true).enabledRotations(false, true, false).setLinearDamping(kin ? 0 : 3.2).setAngularDamping(kin ? 0 : 3.4).setSleeping(!kin)); const c = w.createCollider(RAPIER.ColliderDesc.cuboid(dims[0] / 2 - 0.02, 0.6, dims[1] / 2 - 0.02).setTranslation(dims[3] || 0, 0, 0).setMass(mass).setFriction(0.3).setRestitution(0.15).setCollisionGroups(groups(PROP[l], 0xffff)), b); owner.set(c.handle, p); return b }
  const api = {
    w, car, prev, impact: cur, RAPIER, get body() { return body }, get hull() { return hull }, get layer() { return layer }, get h() { return h }, setLayer, height: heightAt,
    /** where to read the ground from; both come from the stream */
    ground(s, d) { surface = s; deck = d }, get surface() { return surface },
    *addCell(id, cols, poles) {
      const b = w.createRigidBody(RAPIER.RigidBodyDesc.fixed()), list = { body: b, props: [] }; sets.set(id, list); let n = 0
      for (let i = 0; i < cols.length; i += 9) { const ax = cols[i], ay = cols[i + 1], bx = cols[i + 2], by = cols[i + 3], hh = cols[i + 4], t = cols[i + 5], inset = cols[i + 6], y0 = cols[i + 7], l = cols[i + 8], L = Math.hypot(bx - ax, by - ay); if (L < 0.05) continue; const nx = (by - ay) / L, ny = -(bx - ax) / L; w.createCollider(RAPIER.ColliderDesc.cuboid(L / 2, hh / 2, t / 2).setTranslation((ax + bx) / 2 + nx * inset, y0 + hh / 2, -((ay + by) / 2 + ny * inset)).setRotation(yawQ(Math.atan2(by - ay, bx - ax))).setFriction(0.25).setRestitution(0.12).setCollisionGroups(groups(WALL[l] || 1, 0xffff)), b); if (++n % 60 === 0) yield }
      for (let i = 0; i < poles.length; i += 3) { w.createCollider(RAPIER.ColliderDesc.cylinder(1.5, poles[i + 2]).setTranslation(poles[i], 1.5, -poles[i + 1]).setFriction(0.3).setRestitution(0.2).setCollisionGroups(groups(1, 0xffff)), b); if (++n % 60 === 0) yield }
    },
    /** parked cars can be shoved; they sleep until touched. p gets p.body */
    addParked(id, list) { const s = sets.get(id); for (const p of list) { p.body = boxProp(p, p.dims || [4.6, 1.8], p.mass || 1350, 0, false); s.props.push(p) } },
    removeCell(id) { const s = sets.get(id); if (!s) return; w.removeRigidBody(s.body); for (const p of s.props) if (p.body) { p.body.collider(0) && owner.delete(p.body.collider(0).handle); w.removeRigidBody(p.body); p.body = null } sets.delete(id) },
    /** moving cars near the player */
    addMover(p, dims, mass, l) { p.body = boxProp({ x: p.x, z: p.z, a: p.yaw, ref: p }, dims, mass, l, true); owner.set(p.body.collider(0).handle, p); return p.body },
    freeMover(p) { p.body.setLinearDamping(1.6); p.body.setAngularDamping(1.8) },
    removeMover(p) { if (!p.body) return; owner.delete(p.body.collider(0).handle); w.removeRigidBody(p.body); p.body = null },
    addCone(p) { const b = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, 0.02, p.z).setLinearDamping(0.35).setAngularDamping(0.7).setSleeping(true).setCcdEnabled(true)); for (const c of [RAPIER.ColliderDesc.cuboid(0.19, 0.02, 0.19).setTranslation(0, 0.02, 0).setMass(3.2).setFriction(0.7), RAPIER.ColliderDesc.cone(0.34, 0.15).setTranslation(0, 0.38, 0).setMass(0.9).setFriction(0.5).setRestitution(0.25)]) { const k = w.createCollider(c.setCollisionGroups(groups(PROP[0], 0xffff)), b); owner.set(k.handle, p); light.add(k.handle) } p.body = b; return b },
    removeCone(p) { for (let i = 0; i < p.body.numColliders(); i++) { const k = p.body.collider(i).handle; owner.delete(k); light.delete(k) } w.removeRigidBody(p.body); p.body = null },
    setCar(s) {
      spec = s; if (body) w.removeRigidBody(body); const P = s.phys || {}, m = P.m || 1480, Iz = P.Iz || 2250, [cx, hl, hw] = s.box || [0, s.dims[0] / 2, s.dims[1] / 2] // box: middle, half length, half width; the origin is the centre of gravity
      body = w.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(car.x, 0.72, car.z).setRotation(yawQ(car.yaw)).enabledTranslations(true, false, true).enabledRotations(false, true, false).setCcdEnabled(true).setCanSleep(false).setAdditionalMassProperties(m, FREE, { x: 600, y: Iz, z: 2100 }, { x: 0, y: 0, z: 0, w: 1 }))
      hull = w.createCollider(RAPIER.ColliderDesc.roundCuboid(hl - 0.26, 0.36, hw - 0.25, 0.24).setTranslation(cx, 0, 0).setDensity(0).setFriction(0.18).setRestitution(0.1), body); setLayer(layer); const q = s.wheels, t = q.track / 2; wheels = [[q.front, t], [q.front, -t], [q.rear, t], [q.rear, -t]]
    },
    place(x, z, yaw, l = 0) { Object.assign(car, createCar(x, z, yaw, spec?.phys)); setLayer(l); body.setTranslation({ x, y: 0.72, z }, true); body.setRotation(yawQ(yaw), true); body.setLinvel(FREE, true); body.setAngvel(FREE, true); prev.x = x; prev.z = z; prev.yaw = yaw; h = prev.h = heightAt(x, z); knocked = new Set() },
    step(inp) {
      prev.x = car.x; prev.z = car.z; prev.yaw = car.yaw; prev.h = h
      const c = Math.cos(car.yaw), s = Math.sin(car.yaw); let mu = 0, drag = 0
      if (layer) { mu = 4 } else for (const [a, b] of wheels) { const k = surface(car.x + a * c - b * s, car.z - a * s - b * c); if (k > 200) { mu += 0.62; drag += 780 } else if (k > 60) { mu += 0.94; drag += 60 } else mu += 1 }
      // on a slope the road pulls the car downhill
      if (layer) { const e = 1.4, gx = (heightAt(car.x + e, car.z) - heightAt(car.x - e, car.z)) / (2 * e), gz = (heightAt(car.x, car.z + e) - heightAt(car.x, car.z - e)) / (2 * e); if (Math.abs(gx) < 0.2 && Math.abs(gz) < 0.2) { car.vx -= 9.81 * gx * STEP; car.vz -= 9.81 * gz * STEP } }
      stepCar(car, inp, STEP, { mu: mu / 4, drag: drag / 4 })
      body.setLinvel({ x: car.vx, y: 0, z: car.vz }, true); body.setAngvel({ x: 0, y: car.r, z: 0 }, true); w.step()
      // cones fly off but never slow the car: one can jam under the hull and would stop it dead
      let solid = false, touch = false; cur.cone = false; cur.prop = null; w.contactPairsWith(hull, o => { if (!light.has(o.handle)) { solid = true; const p = owner.get(o.handle); if (p) cur.prop = p } else { touch = true; const p = owner.get(o.handle); if (!knocked.has(p) && !p.body.isSleeping()) { knocked.add(p); cur.cone = true } } })
      if (touch && !solid) { car.x += car.vx * STEP; car.z += car.vz * STEP; car.yaw += car.r * STEP; body.setTranslation({ x: car.x, y: 0.72, z: car.z }, true); body.setRotation(yawQ(car.yaw), true); cur.hit = cur.hitX = cur.hitZ = 0 } else {
        const v = body.linvel(), t = body.translation(), q = body.rotation(), yaw = 2 * Math.atan2(q.y, q.w), d = Math.atan2(Math.sin(yaw - car.yaw), Math.cos(yaw - car.yaw)); const dx = v.x - car.vx, dz = v.z - car.vz; cur.hit = Math.hypot(dx, dz); cur.hitX = dx; cur.hitZ = dz
        car.x = t.x; car.z = t.z; car.yaw += d; car.vx = v.x; car.vz = v.z; car.r = body.angvel().y }
      // entering or leaving a cutting or a flyover: only where it is level with the street
      if (layer === 0) { for (const l of [-1, 1]) { const d = deck(car.x, car.z, l); if (d !== null && Math.abs(d) > 0.05 && Math.abs(d) < 0.45) { setLayer(l); break } } } else { const d = deck(car.x, car.z, layer); if (d === null || Math.abs(d) < 0.02) setLayer(0) }
      const H = heightAt(car.x, car.z), k = Math.abs(H - h); h = layer ? h + (H - h) * (k > 0.5 ? 1 : 0.35) : H
    },
    /** distance to the first wall along a ray, for the camera */
    reach(o, d, max) { ray.origin = o; ray.dir = d; const q = w.castRay(ray, max, true, undefined, groups(0xffff, WALL[layer])); return q ? q.timeOfImpact : max },
  }
  return api
}
