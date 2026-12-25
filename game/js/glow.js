// Soft lights that have no lamp of their own in the street: high beams that flash, the red and blue of a patrol car. A glow at the lamp and a patch on the road.
import * as THREE from 'three'
const N = 64, dot = () => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,.55)'); g.addColorStop(0.5, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c) }
export function createGlow(scene) {
  const map = dot(), mk = (geo, vert) => { const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: true, polygonOffset: !vert, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }); const k = new THREE.InstancedMesh(geo, m, N); k.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3); k.frustumCulled = false; k.count = 0; k.renderOrder = vert ? 6 : 3; scene.add(k); return k }
  const up = mk(new THREE.PlaneGeometry(1, 1), true), low = mk(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), false), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(); let a = [], b = []
  const fill = (k, l, face) => { k.count = Math.min(N, l.length); k.visible = k.count > 0; for (let i = 0; i < k.count; i++) { const q = l[i]; if (!face) Q.setFromAxisAngle(Y, q.a || 0); k.setMatrixAt(i, M.compose(P.set(q.x, q.y, q.z), face || Q, S.set(q.s, face ? q.s : 1, face ? 1 : q.t || q.s))); k.instanceColor.setXYZ(i, q.c[0] * q.k, q.c[1] * q.k, q.c[2] * q.k) } if (k.count) { k.instanceMatrix.needsUpdate = true; k.instanceColor.needsUpdate = true } }
  return {
    begin() { a = []; b = [] },
    lamp(x, y, z, s, c, k) { a.push({ x, y, z, s, c, k }) },
    /** a patch on the road: s long (along a), t wide */
    road(x, y, z, s, t, ang, c, k) { b.push({ x, y: y + 0.04, z, s, t, a: ang, c, k }) },
    draw(camera) { fill(up, a, camera.quaternion); fill(low, b, null) },
    face(camera) { fill(up, a, camera.quaternion) },
    off() { up.count = low.count = 0; up.visible = low.visible = false },
  }
}
const WHITE = [1, 0.95, 0.84], RED = [1, 0.05, 0.03], BLUE = [0.06, 0.16, 1]
/** where the light bar sits: metres ahead of the car's middle, height (tools/build_cars_police.py) */
const BAR = { patrol: [-0.36, 1.51], patrolsuv: [-0.1, 1.97], secret: [2.42, 0.45] }
/** the lights of one car: beam = high beam now, siren = patrol lights on. l, h = its length and height; night 0..1 */
export function carGlow(G, e, l, h, t, night) {
  const c = Math.cos(e.yaw), s = Math.sin(e.yaw), at = (a, b) => [e.x + c * a + s * b, e.z - s * a + c * b], y = e.y || 0, half = l / 2 + (e.cx || 0)
  if (e.beam) { for (const b of [-0.62, 0.62]) { const [x, z] = at(half + 0.06, b); G.lamp(x, y + 0.68, z, 0.62, WHITE, 2.4); G.lamp(x, y + 0.68, z, 1.3 + night * 0.9, WHITE, 0.16 + night * 0.3) } const [x, z] = at(half + 4.6, 0); G.road(x, y, z, 10, 5, e.yaw, WHITE, 0.12 + night * 0.5) }
  if (e.siren) { const p = Math.floor(t * 9 + (e.id || 0) * 3) % 8, r = p === 0 || p === 2, u = p === 4 || p === 6; if (r || u) { const col = r ? RED : BLUE, [x, z] = at(BAR[e.car]?.[0] ?? 0, r ? -0.36 : 0.36), H = y + (BAR[e.car]?.[1] ?? h + 0.1); G.lamp(x, H, z, 0.7, col, 3); G.lamp(x, H, z, 2.2 + night * 1.8, col, 0.5 + night * 0.7); const [X, Z] = at(0, 0); G.road(X, y, Z, 11, 11, 0, col, 0.1 + night * 0.55) } }
}
