// Any car the player sees: body leaning on its springs, turning wheels, working lamps, and a flat shadow (the street shadows are baked once).
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { CARS, TRAFFIC, POLICE } from './cars.js'
import { NIGHT, onNight } from './shared.js'
import { createRide, ride } from './car-physics.js'
const loader = new GLTFLoader(); export const loadGlb = u => loader.loadAsync(u)
export const carById = id => CARS.find(c => c.id === id) || CARS[0]
export const PAINTS = carById('coupe').paints
// Saudi long plate: digits left, letters right, both scripts, and the country strip. The letters are made up.
let plateTex = null
export function plateTexture() {
  if (plateTex) return plateTex
  const cc = document.createElement('canvas'); cc.width = 768; cc.height = 168; const c = cc.getContext('2d'); c.fillStyle = '#f3f3ee'; c.fillRect(0, 0, 768, 168); c.strokeStyle = '#15161a'; c.lineWidth = 7; c.beginPath(); c.roundRect(6, 6, 756, 156, 14); c.stroke(); c.lineWidth = 5; c.beginPath(); c.moveTo(346, 6); c.lineTo(346, 162); c.moveTo(6, 84); c.lineTo(686, 84); c.moveTo(686, 6); c.lineTo(686, 162); c.stroke()
  c.fillStyle = '#15161a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 66px Plex, sans-serif'; c.fillText('٢ ٠ ٣ ٠', 176, 48); c.fillText('2 0 3 0', 176, 126); c.fillText('د ر ف', 516, 44); c.fillText('D R F', 516, 126); c.font = '700 24px Plex, sans-serif'; c.fillText('السعودية', 724, 30, 64); c.font = '700 30px Plex, sans-serif'; 'KSA'.split('').forEach((l, i) => c.fillText(l, 724, 72 + i * 30))
  plateTex = new THREE.CanvasTexture(cc); plateTex.colorSpace = THREE.SRGBColorSpace; plateTex.anisotropy = 8; return plateTex
}
/** see-through glass that still mirrors the street at full strength (plain opacity would fade the mirror too) */
function clear(m, opacity) {
  Object.assign(m, { transparent: true, opacity, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
  m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight = totalDiffuse * diffuseColor.a + totalSpecular + totalEmissiveRadiance;\n#include <opaque_fragment>') }; m.customProgramCacheKey = () => 'clear'; return m
}
export function carMaterials(env, see = false) {
  const S = o => new THREE.MeshStandardMaterial({ envMap: env, ...o }), glass = S({ color: 0x06090c, roughness: 0.04, metalness: 0.35, envMapIntensity: 1.3 })
  const M = {
    paint: new THREE.MeshPhysicalMaterial({ color: 0xa3121a, metalness: 0.45, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.035, envMap: env, envMapIntensity: 1.15 }), glass: see ? clear(S({ color: 0x0a0f10, roughness: 0.03, metalness: 0, envMapIntensity: 1.5 }), 0.62) : glass,
    black: S({ color: 0x0f1011, roughness: 0.62 }), trim: S({ color: 0x141517, roughness: 0.42, metalness: 0.1 }), gloss: S({ color: 0x07080a, roughness: 0.07, metalness: 0.1, envMapIntensity: 1.2 }), dark: S({ color: 0x030304, roughness: 0.7, envMapIntensity: 0.3 }), chrome: S({ color: 0xdfe2e5, roughness: 0.14, metalness: 1 }), seam: S({ color: 0x050506, roughness: 0.8, envMapIntensity: 0.3 }),
    lampf: S({ color: 0xf2f6ff, roughness: 0.12, metalness: 0.2, emissive: 0xdfe9ff, emissiveIntensity: 0.8 }), lampr: S({ color: 0x5a060a, roughness: 0.1, emissive: 0xff0014, emissiveIntensity: 0.12 }), lampw: S({ color: 0xd8dad8, roughness: 0.12, emissive: 0xfff6e6, emissiveIntensity: 0 }), amber: S({ color: 0xc96f0a, roughness: 0.18, emissive: 0xff7a00, emissiveIntensity: 0.06 }), lens: clear(S({ color: 0xffffff, roughness: 0.03, envMapIntensity: 1.2 }), 0.05),
    tire: S({ color: 0x161617, roughness: 0.92, envMapIntensity: 0.6 }), rim: S({ color: 0x34373c, roughness: 0.3, metalness: 0.9 }), rimlip: S({ color: 0xc4c8cc, roughness: 0.2, metalness: 1 }), disc: S({ color: 0x86898c, roughness: 0.4, metalness: 1 }), caliper: S({ color: 0xc4161c, roughness: 0.35 }), plate: S({ color: 0xf2f2ee, roughness: 0.45 }),
    inside: S({ color: 0x3a3632, roughness: 0.9, envMapIntensity: 0.5 }), under: S({ color: 0x17181a, roughness: 0.85, envMapIntensity: 0.35 }), stripe: S({ color: 0x7a1f22, roughness: 0.4 }), white: S({ color: 0xe9e7e1, roughness: 0.4 }), sign: S({ color: 0xf5c518, roughness: 0.4, emissive: 0xf5b800, emissiveIntensity: 0.1 }), green: S({ color: 0x1f7a4d, roughness: 0.4 }),
    bar_r: S({ color: 0x6e0a0e, roughness: 0.15, emissive: 0xff0808, emissiveIntensity: 0.1 }), bar_b: S({ color: 0x0b2590, roughness: 0.15, emissive: 0x0d24ff, emissiveIntensity: 0.1 }), police: S({ color: 0x0c0e13, roughness: 0.25, metalness: 0.1 }), teal: S({ color: 0x1c8c82, roughness: 0.4 }),
  }; for (const k in M) M[k].name = k; return M
}
let haloTex = null
function haloTexture() {
  if (haloTex) return haloTex; const cc = document.createElement('canvas'); cc.width = cc.height = 64; const c = cc.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.12, '#999'); g.addColorStop(0.4, '#222'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 64, 64)
  haloTex = new THREE.CanvasTexture(cc); haloTex.colorSpace = THREE.SRGBColorSpace; return haloTex
}
const eye = new THREE.Vector3()

/** left and right indicators come as one part: split it by side, so each can blink alone (z < 0 is left) */
function sides(m) { const g = m.geometry, p = g.attributes.position, ix = g.index.array, L = [], R = []; for (let i = 0; i < ix.length; i += 3) (p.getZ(ix[i]) + p.getZ(ix[i + 1]) + p.getZ(ix[i + 2]) < 0 ? L : R).push(ix[i], ix[i + 1], ix[i + 2]); return [L, R].map(a => { const q = g.clone(); q.setIndex(a); return q }) }

/** car: an entry of CARS. The view follows the numbers of stepCar(): update(c, x, z, yaw, dt, height, sun) */
export async function createCarView(scene, env, sunDir, car = carById('coupe')) {
  const [g, far] = await Promise.all([loadGlb(car.glb), loadGlb(car.far)]), see = !!g.scene.getObjectByProperty('name', 'body') && [...function* () { const a = []; g.scene.traverse(m => m.isMesh && a.push(m.material.name)); yield* a }()].includes('inside')
  const M = carMaterials(env, see), root = new THREE.Group(), hull = new THREE.Group(), { front: FX, rear: RX, r: R } = car.wheels, TF = car.wheels.track / 2, TB = (car.wheels.trackR || car.wheels.track) / 2; scene.add(root); root.add(hull); if (car.look) for (const k in car.look) { const { color, ...o } = car.look[k]; if (color != null) M[k].color.setHex(color); Object.assign(M[k], o) }
  M.amberR = M.amber.clone(); const mesh = (geo, mt) => { const m = new THREE.Mesh(geo, mt); m.receiveShadow = !mt.transparent; if (mt.transparent) m.renderOrder = mt === M.lens ? 2 : 3; return m }, parts = n => { const o = [], q = g.scene.getObjectByName(n); q?.traverse(m => m.isMesh && o.push(m)); return o }
  const body = new THREE.Group(), snork = new THREE.Group(); hull.add(body, snork); for (const m of parts('body')) { if (m.material.name === 'amber') { const [a, b] = sides(m); body.add(mesh(a, M.amber), mesh(b, M.amberR)) } else body.add(mesh(m.geometry, M[m.material.name] || M.trim)) } for (const m of parts('snorkel')) snork.add(mesh(m.geometry, M[m.material.name] || M.trim))
  const pm = Object.assign(M.plate, { map: plateTexture(), emissiveMap: plateTexture(), polygonOffset: true, polygonOffsetFactor: -4 }); pm.emissive.setHex(0xfff2dc); pm.emissiveIntensity = 0; car.plate.forEach(([x, y], i) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.114), pm); p.position.set(x, y, 0); p.rotation.y = i ? -Math.PI / 2 : Math.PI / 2; hull.add(p) })
  // wheels: four copies drawn together, one call per material. k = place and steering, sp = spin
  const wheels = [[FX, -TF], [FX, TF], [RX, -TB], [RX, TB]].map(([x, z], i) => { const k = new THREE.Group(), sp = new THREE.Group(), flip = new THREE.Matrix4().makeRotationY(z > 0 ? Math.PI : 0); k.add(sp); k.position.set(x, R, z); root.add(k); k.rotation.order = 'ZXY'; return { k, sp, x, z, y: R, h: 0, front: i < 2, flip } })
  const inst = (list, turn) => list.map(m => { const q = new THREE.InstancedMesh(m.geometry, M[m.material.name] || M.trim, 4); q.frustumCulled = false; q.receiveShadow = true; q.userData.turn = turn; root.add(q); return q }), rolling = [...inst(parts('wheel'), true), ...inst(parts('caliper'), false)], mw = new THREE.Matrix4()
  // sun shadow of the car: the simple model pressed flat onto the road, painted once per pixel
  const sg = []; far.scene.updateMatrixWorld(true); far.scene.traverse(m => m.isMesh && sg.push(m.geometry.clone().applyMatrix4(m.matrixWorld)))
  const sm = new THREE.MeshBasicMaterial({ color: 0x0b0a0a, transparent: true, opacity: 0.62, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, fog: false, side: THREE.DoubleSide }), shadow = new THREE.Group(); for (const q of sg) { const m = new THREE.Mesh(q, sm); m.renderOrder = 5; m.frustumCulled = false; m.matrixAutoUpdate = false; shadow.add(m) } shadow.matrixAutoUpdate = false; scene.add(shadow)
  const flat = new THREE.Matrix4()
  // a soft halo in front of burning lamps, one picture per lamp; it fades when the lamp looks away from the camera
  const gm = [0xe6eeff, 0xff1008].map(color => new THREE.SpriteMaterial({ map: haloTexture(), color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })), halo = [0, 0], lamps = []
  for (const [k, name] of ['lampf', 'lampr'].entries()) for (const side of [-1, 1]) {
    const c = [0, 0, 0, 0], v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], n = new THREE.Vector3(), e = new THREE.Vector3() // the middle of the lamp's area on this side
    for (const m of parts('body')) if (m.material.name === name) { const { index, attributes: { position } } = m.geometry; for (let i = 0; i < index.count; i += 3) { v.forEach((p, j) => p.fromBufferAttribute(position, index.getX(i + j))); const x = (v[0].x + v[1].x + v[2].x) / 3, z = (v[0].z + v[1].z + v[2].z) / 3; if (z * side < 0.2 || (k ? x > RX - 0.4 : x < FX + 0.3)) continue; const w = n.subVectors(v[1], v[0]).cross(e.subVectors(v[2], v[0])).length(); c[0] += x * w; c[1] += (v[0].y + v[1].y + v[2].y) / 3 * w; c[2] += z * w; c[3] += w } }
    if (!c[3]) continue; const q = new THREE.Sprite(gm[k]); q.position.set(c[0] / c[3] + (k ? -0.03 : 0.03), c[1] / c[3], c[2] / c[3]); q.scale.setScalar(k ? 0.9 : 1.5); q.visible = false; q.renderOrder = 6; hull.add(q); lamps.push(q)
    q.onBeforeRender = (_, __, cam) => { const w = q.matrixWorld.elements; eye.set(w[12], w[13], w[14]).sub(cam.position).normalize(); w[12] -= eye.x * 0.7; w[13] -= eye.y * 0.7; w[14] -= eye.z * 0.7 /* nearer, so the body does not cut it */; const f = (eye.x * Math.cos(root.rotation.y) - eye.z * Math.sin(root.rotation.y)) * (k ? 1 : -1); gm[k].opacity = halo[k] * Math.max(0, f) ** 1.5 }; q.userData.k = k
  }
  // soft dark patch where the body is close to the road
  const [len, wid] = car.dims, mid = car.box ? car.box[0] : 0, bc = document.createElement('canvas'); bc.width = 128; bc.height = 64; { const x = bc.getContext('2d'); x.filter = 'blur(7px)'; x.fillStyle = '#000'; x.beginPath(); x.roundRect(14, 13, 100, 38, 9); x.fill() } const bt = new THREE.CanvasTexture(bc), blob = new THREE.Mesh(new THREE.PlaneGeometry(len * 1.19, wid * 1.43).translate(mid, 0, 0).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: bt, transparent: true, opacity: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 })); blob.renderOrder = 4; scene.add(blob)
  const st = { ...createRide(wheels), spin: 0, spinR: 0, on: false, sig: 0, t: 0 }, to = (m, v, dt, k = 20) => { m.emissiveIntensity += (v - m.emissiveIntensity) * Math.min(1, dt * k) }, hr = R * 0.9
  const api = {
    root, hull, wheels, M, st, car,
    paint(i) { const [, hex, metal = 0.45] = car.paints[i] || car.paints[0]; M.paint.color.setHex(hex); M.paint.metalness = metal; M.paint.roughness = metal < 0.2 ? 0.5 : 0.42 },
    lights(on) { st.on = !!on }, signal(s) { st.sig = s }, /* -1 left, 1 right, 2 both, 0 off */ snorkel(on) { snork.visible = on },
    update(c, x, z, yaw, dt, height, sun) {
      root.position.set(x, 0, z); root.rotation.y = yaw; const co = Math.cos(yaw), si = Math.sin(yaw), P = c.P; ride(st, wheels, c, x, z, co, si, dt, height); const { sf, ss, y0, hc } = st; for (const w of wheels) w.k.position.y = R + w.h
      const p = st.p + c.px * P.lean[1], r = st.r + c.py * P.lean[0]; hull.rotation.set(r, 0, p); hull.position.set(hr * Math.sin(p), st.y, -hr * Math.sin(r)) // leans about an axis at hub height, not about the road
      st.spin -= (c.u / R) * dt; st.spinR -= c.w * dt
      wheels.forEach((w, i) => { w.k.rotation.set(-ss, w.front ? c.steer : 0, sf); w.sp.rotation.z = w.front ? st.spin : st.spinR; w.k.updateMatrix(); w.sp.updateMatrix(); for (const q of rolling) { mw.copy(w.k.matrix); if (q.userData.turn) mw.multiply(w.sp.matrix).multiply(w.flip); q.setMatrixAt(i, mw) } }); for (const q of rolling) q.instanceMatrix.needsUpdate = true
      // both shadows lie on the road's plane, y = c0 + gx * x + gz * z. At street level (layer 0) only kerbs differ, and there they stay flat
      const on = c.layer ? 1 : 0, base = (on ? y0 : hc) + 0.02, a = sf * on, b = ss * on, gx = a * co + b * si, gz = b * co - a * si, c0 = base - gx * x - gz * z, kx = sunDir.x / sunDir.y, kz = sunDir.z / sunDir.y, D = 1 / (1 - gx * kx - gz * kz)
      root.updateMatrixWorld(); hull.updateMatrixWorld(); flat.set(1 + gx * kx * D, -kx * D, gz * kx * D, c0 * kx * D, gx * D, 1 - D, gz * D, c0 * D, gx * kz * D, -kz * D, 1 + gz * kz * D, c0 * kz * D, 0, 0, 0, 1)
      for (const m of shadow.children) { m.matrix.multiplyMatrices(flat, hull.matrixWorld); m.matrixWorld.copy(m.matrix) } shadow.visible = sun > 0.03; sm.opacity = 0.62 * sun
      blob.position.set(x, base + 0.004, z); blob.rotation.set(-b, yaw, a, 'YZX')
      const brake = c.braking > 0.05 || c.hand, blink = (st.t = (st.t + dt) % 0.72) < 0.38; to(M.lampr, brake ? 2.1 : st.on ? 0.9 : 0.12, dt); pm.emissiveIntensity = st.on ? 0.25 : 0; halo[0] += ((st.on ? 0.85 : 0) - halo[0]) * Math.min(1, dt * 12); halo[1] += ((brake ? 1.2 : st.on ? 0.45 : 0) * (sun < 0.5 ? 1 : 0.35) - halo[1]) * Math.min(1, dt * 20); for (const q of lamps) q.visible = halo[q.userData.k] > 0.02; to(M.lampf, st.on ? 3.2 : 0.8, dt); to(M.lampw, c.gear < 0 ? 2.6 : 0, dt); to(M.amber, blink && (st.sig === -1 || st.sig === 2) ? 3 : 0.06, dt, 30); to(M.amberR, blink && st.sig > 0 ? 3 : 0.06, dt, 30)
    },
    dispose() { for (const o of [root, shadow, blob]) { scene.remove(o); o.traverse(m => { m.geometry?.dispose(); if (m.isInstancedMesh) m.dispose() }) } for (const k in M) M[k].dispose(); sm.dispose(); gm.forEach(m => m.dispose()); bt.dispose(); blob.material.dispose() },
  }
  api.paint(0); return api
}
/** viewer.html?m=js/car-view.js&lod=low|far&all=1 shows every simple model side by side
 *  viewer.html?m=js/car-view.js&car=shas&paint=0[&lod=low|far][&steer=0.4][&brake=1][&sig=2][&rev=1][&lights=1][&lean=6][&slope=0.06][&bank=0.04] */
export async function preview({ scene, params: q, env, sunDir, onFrame }) {
  const car = carById(q.get('car')), lod = q.get('lod'), A = window.__APP__, count = o => { let n = 0; o.traverse(m => m.isMesh && (n += (m.geometry.index.count / 3) * (m.isInstancedMesh ? m.count : 1))); return n }
  if (lod) { // the simple models, as the traffic uses them
    const list = q.get('all') ? [...CARS, ...TRAFFIC, ...POLICE] : [[...CARS, ...TRAFFIC, ...POLICE].find(c => c.id === q.get('car')) || CARS[0]]; A.log.tris = {}
    await Promise.all(list.map(async (c, i) => {
      const g = await loadGlb(c[lod]), M = carMaterials(env); M.rim.color.setHex(0x8d9196); M.paint.color.setHex(c.paints[(+q.get('paint') || 0) % c.paints.length][1]); for (const k in c.look || {}) if (c.look[k].color != null) M[k].color.setHex(c.look[k].color)
      g.scene.traverse(m => { if (m.isMesh) { m.material = M[m.material.name] || M.trim; m.castShadow = m.receiveShadow = true } }); g.scene.position.z = list.length > 1 ? (i - (list.length - 1) / 2) * 2.9 : 0; scene.add(g.scene); onNight(v => { M.lampf.emissiveIntensity = 0.8 + 2.4 * v; M.lampr.emissiveIntensity = 0.12 + 0.8 * v; M.sign.emissiveIntensity = 0.1 + 1.6 * v }); A.log.tris[c.id] = count(g.scene)
    })); return
  }
  const { createCar } = await import('./car-physics.js'), V = await createCarView(scene, env, sunDir, car), c = createCar(0, 0, 0, car.phys), n = k => +q.get(k) || 0; V.paint(n('paint')); V.signal(n('sig')); A.V = V; A.c = c; A.log.tris = count(V.root); A.log.meshes = V.root.children.length; const up = n('slope'), side = n('bank'), road = (x, z) => x * up + z * side; if (up || side) { c.layer = 1; const g = new THREE.Mesh(new THREE.PlaneGeometry(40, 12).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: 0.9 })), p = g.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, road(p.getX(i), p.getZ(i))); g.geometry.computeVertexNormals(); g.position.y = 1; scene.add(g) }
  c.steer = n('steer'); c.braking = n('brake'); c.gear = n('rev') ? -1 : 1; c.py = n('lean'); c.px = n('pitch'); if (q.get('snorkel') === '0') V.snorkel(false); onNight(v => V.lights(v > 0.5 || n('lights'))); onFrame(dt => V.update(c, 0, 0, n('yaw'), dt, up || side ? (x, z) => 1 + road(x, z) : () => 0, 1 - NIGHT.value))
}
