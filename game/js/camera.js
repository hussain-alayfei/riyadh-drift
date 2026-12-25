// The three driving cameras and the opening view.
import * as THREE from 'three'
const clamp = THREE.MathUtils.clamp, ang = a => Math.atan2(Math.sin(a), Math.cos(a)), damp = (k, dt) => 1 - Math.exp(-k * dt)
export function createCamera(camera, P) {
  const s = { mode: 0, yaw: 0, dist: 6.6, shake: 0, fov: 60, wall: 99, h: 0, orbit: 0, lift: 0, crowd: 0, push: 0 }, look = new THREE.Vector3(), pos = new THREE.Vector3()
  return Object.assign(s, {
    snap(yaw, h) { s.yaw = yaw; s.h = h; s.wall = 99 },
    /** menu: the car stands three-quarter to us, right of the middle, with the street behind it. size = car length */
    menu(x, y, z, yaw, t, size, side = 1) { const wide = clamp((innerWidth / innerHeight - 0.6) / 1.1, 0, 1), a = yaw + 0.02 + Math.sin(t * 0.09) * 0.03 + s.orbit, c = Math.cos(a), q = Math.sin(a), k = size / 4.8, sd = 1.9 * wide * side, d = 6.7 * k + (1 - wide) * 1.5; pos.set(x - c * d + q * sd, 0, z + q * d + c * sd); camera.position.set(pos.x, y + 0.95 * (0.6 + 0.4 * k), pos.z); look.set(pos.x + c * 10, y + 2.95 + (1 - wide) * 0.6, pos.z - q * 10); camera.lookAt(look); s.fov = 50 + (1 - wide) * 20; camera.fov = s.fov; camera.updateProjectionMatrix() },
    move(car, V, spec, x, y, z, yaw, dt, t) {
      const sp = car.speed, H = spec.dims[2], len = spec.dims[0]; s.h += (y - s.h) * damp(14, dt); if (Math.abs(y - s.h) > 2) s.h = y
      if (s.mode === 2) { const c = Math.cos(yaw), q = Math.sin(yaw), hy = V.hull.position.y; camera.position.set(x + c * (spec.hood?.[0] ?? 0.95), hy + (spec.hood?.[1] ?? 1.27), z - q * (spec.hood?.[0] ?? 0.95)); look.set(x + c * 20, hy + (spec.hood?.[1] ?? 1.27) - 0.12 + V.st.p * 14, z - q * 20); camera.lookAt(look); camera.rotateZ(-V.st.r * 0.6) } else {
        const tall = Math.max(0, H - 1.42), want = yaw + (car.u > 1 ? clamp(car.beta, -0.9, 0.9) * 0.62 : 0); s.yaw += ang(want - s.yaw) * damp(5.2, dt); s.lift += (s.crowd - s.lift) * damp(s.crowd > s.lift ? 3.4 : 1.6, dt); // somebody sits right behind: look over his roof
         const far = s.mode === 1 ? 2.6 : 0; s.push += (clamp(car.ax * 0.05, -0.35, 0.45) - s.push) * damp(2.2, dt); s.dist += (5.7 + (len - 4.8) * 0.8 + tall * 0.8 + far + Math.min(1.5, sp * 0.028) + s.push - s.dist) * damp(3, dt)
        const c = Math.cos(s.yaw), q = Math.sin(s.yaw), hy = 1.95 + tall * 0.85 + far * 0.4 + s.lift * 1.75, L0 = Math.hypot(s.dist, 0.9), d = P.reach({ x, y: 1.05, z }, { x: (-c * s.dist) / L0, y: 0.9 / L0, z: (q * s.dist) / L0 }, L0 + 0.4), free = Math.max(1.6, d - 0.4); s.wall += (free - s.wall) * (free < s.wall ? 1 : damp(3, dt)); const k = Math.min(1, s.wall / L0); s.shake *= Math.exp(-dt * 7)
        pos.set(x - c * s.dist * k, s.h + hy * (0.6 + 0.4 * k), z + q * s.dist * k); pos.y += Math.sin(t * 61) * s.shake * 0.09; pos.x += Math.sin(t * 47) * s.shake * 0.06; camera.position.copy(pos); look.set(x + c * 3.4, s.h + 1.12 + tall * 0.5, z - q * 3.4); camera.lookAt(look) }
      const f = (s.mode === 2 ? 66 : 58) + Math.min(17, sp * 0.29); s.fov += (f - s.fov) * damp(4, dt); camera.fov = s.fov; camera.updateProjectionMatrix()
    },
  })
}
