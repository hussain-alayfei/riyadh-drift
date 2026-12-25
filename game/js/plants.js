// Trees, palms and street lamps: the shapes that are drawn many times.
import * as THREE from 'three'
import * as T from './textures.js'
import { Buf } from './buf.js'
import { cityLit, U } from './city.js'
import { createPool } from './pool.js'
const v3 = new THREE.Vector3(), std = o => cityLit(new THREE.MeshStandardMaterial({ roughness: 0.9, vertexColors: true, ...o }))
export function createPlants(scene) {
  // a crown is six lumps of leaves grown together: x, y, z, radius. Parts inside another lump are left out, hollows between them are darker.
  const LUMPS = [[0, 3.3, 0, 1.18], [0.86, 3.05, 0.22, 0.86], [-0.32, 3.0, 0.9, 0.82], [-0.82, 3.25, -0.34, 0.9], [0.24, 3.12, -0.9, 0.8], [0.16, 4.05, 0.1, 0.84]]
  const gapTo = (x, y, z, me) => { let d = 9; LUMPS.forEach(([a, b, c, r], k) => { if (k !== me) d = Math.min(d, Math.hypot(x - a, (y - b) * 1.15, z - c) - r) }); return d }
  const crown = (det, side, cards) => {
    const b = new Buf(), cb = new Buf(), R = T.rng(5)
    LUMPS.forEach(([lx, ly, lz, r], me) => {
      const g = new THREE.IcosahedronGeometry(1, me ? side : det), p = g.attributes.position, at = []
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = r * (1 + 0.08 * Math.sin(x * 5.1 + z * 3 + me) + 0.07 * Math.sin(y * 6 + x * 4.4 + me * 2)); at.push([lx + x * k, ly + y * k * 0.87, lz + z * k, x, y, z]) }
      for (let i = 0; i < p.count; i += 3) { const c = at.slice(i, i + 3), d = c.map(q => gapTo(q[0], q[1], q[2], me)); if (Math.max(...d) < -0.06) continue
        const a0 = Math.atan2(c[0][5], c[0][3]), id = c.map((q, k) => { let a = Math.atan2(q[5], q[3]); if (a - a0 > Math.PI) a -= Math.PI * 2; if (a0 - a > Math.PI) a += Math.PI * 2; const h = Math.max(0, Math.min(1, (q[1] - 2.3) / 2.2)), sh = (0.5 + 0.62 * h) * (0.6 + 0.4 * Math.min(1, Math.max(0, d[k] + 0.05) / 0.35)); return b.v(q[0], q[1], q[2], q[3], q[4], q[5], (a + me) * 0.9, q[1] * 0.8, sh) }); b.tri(...id) }
    })
    for (let k = 0, w = 0; k < cards && w < cards * 6; w++) { // loose leaves break the outline
      const me = Math.floor(R() * LUMPS.length), [lx, ly, lz, r] = LUMPS[me], a = R() * 6.28, y = R() * 1.8 - 0.8, q0 = Math.sqrt(Math.max(0, 1 - y * y)), n = new THREE.Vector3(Math.cos(a) * q0, y, Math.sin(a) * q0), c = new THREE.Vector3(lx + n.x * r * 1.0, ly + n.y * r * 0.87, lz + n.z * r * 1.0); if (gapTo(c.x, c.y, c.z, me) < 0.02) continue; k++
      const t = new THREE.Vector3(-n.z, 0, n.x).normalize().applyAxisAngle(n, R() * 6.28), u = n.clone().cross(t), e = 0.34 + R() * 0.26, q = (i, j) => c.clone().addScaledVector(t, i * e).addScaledVector(u, j * e).addScaledVector(n, 0.05 + 0.14 * i * j).toArray(); cb.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), n.toArray(), [0, 0, 1, 1])
    }
    return [b.geo(), cb.geo()]
  }
  const trunk = (h, w = 1) => { const b = new Buf(); b.cyl(0, 0, 0, 0.13 * w, 0.1 * w, h, 7, 0.9, false); for (const a of [0.5, 2.6, 4.7]) { const s = b.count; for (let i = 0; i <= 5; i++) { const q = (i / 5) * 6.28; for (const [y, o, r] of [[h - 0.5, 0, 0.075], [h + 0.9, 0.75, 0.05]]) b.v(Math.cos(a) * o + Math.cos(q) * r, y, Math.sin(a) * o + Math.sin(q) * r, Math.cos(q), 0, Math.sin(q), i / 5, y, 0.85) } for (let i = 0; i < 5; i++) b.i.push(s + 2 * i, s + 2 * i + 1, s + 2 * i + 2, s + 2 * i + 1, s + 2 * i + 3, s + 2 * i + 2) } return b.geo() }
  // a date palm: thick trunk with the stubs of cut leaves, a full crown; young leaves stand up, old ones hang
  const palm = (nf, seg, wide = 1) => {
    const t = new Buf(), f = new Buf(), R = T.rng(8), H = 6.6; for (let i = 0; i < 5; i++) { const y = (H * i) / 5; t.cyl(0, y, 0, 0.27 - i * 0.008, 0.262 - i * 0.008, H / 5, 9, 0.95, false) } t.cyl(0, H - 0.9, 0, 0.235, 0.4, 1.0, 9, [0.72, 0.6, 0.42], true)
    for (let k = 0; k < nf; k++) {
      const q0 = (k + 0.5) / nf, a = k * 2.39996 + (R() - 0.5) * 0.3, l = (3.15 + R() * 0.75) * (0.82 + 0.18 * Math.sin(q0 * 3.1)), ca = Math.cos(a), sa = Math.sin(a), roll = (R() - 0.5) * 0.7, age = q0 * q0; let e = 1.42 - q0 * 1.62 + (R() - 0.5) * 0.14, r = 0.12, y = H + 0.12 - q0 * 0.32; const droop = 0.85 + q0 * 0.75 + R() * 0.25, s = f.count
      for (let i = 0; i <= seg; i++) {
        const u = i / seg, w = 0.47 * wide, up = 0.3 * (1 - u) - 0.16 * u, ny = Math.cos(e), nr = -Math.sin(e), sh = (0.46 + 0.6 * Math.min(1, u * 1.5)) * (1.06 - 0.4 * age), c = [sh * (1 + 0.16 * age), sh, sh * (1 - 0.14 * age)]
        for (const q of [-1, 0, 1]) { const o = q * w, h = Math.abs(q) * up * w * 1.6 + q * roll * w; f.v(ca * (r + nr * h) - sa * o, y + ny * h, sa * (r + nr * h) + ca * o, ca * nr - sa * q * 0.35, ny + 0.25, sa * nr + ca * q * 0.35, u, 0.5 + q * 0.5, ...c) }
        r += Math.cos(e) * (l / seg); y += Math.sin(e) * (l / seg); e -= (droop / seg) * (0.55 + u * 0.9)
      }
      for (let i = 0; i < seg; i++) for (const q of [0, 1]) { const b = s + i * 3 + q; f.i.push(b, b + 1, b + 3, b + 1, b + 4, b + 3) }
    }
    return [t.geo(), f.geo()]
  }
  const leafM = std({ ...T.leaves(1), roughness: 0.85, normalScale: new THREE.Vector2(1.6, 1.6) }), barkM = std({ ...T.bark(), roughness: 0.95 }), trunkM = std({ ...T.treeBark(), roughness: 0.95 }), cardM = cityLit(new THREE.MeshStandardMaterial({ map: T.leafCard(), alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85 })), frondM = std({ map: T.frond(), alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.8 }), steelM = std({ roughness: 0.45, metalness: 0.5 })
  for (const m of [leafM, barkM, trunkM]) delete m.metalnessMap
  const [c0, k0] = crown(3, 2, 230), [c1, k1] = crown(1, 1, 80), [c2] = crown(1, 0, 0), tk = trunk(2.35), [pt, pf] = palm(52, 5), [, pf1] = palm(26, 3, 1.35)
  // the high masts of King Fahd Road carry a ring of six lamps
  const mast = H => { const b = new Buf(), c = [0.6, 0.62, 0.64]; b.cyl(0, 0, 0, 0.24, 0.24, 0.6, 10, c); b.cyl(0, 0.6, 0, 0.17, 0.08, H - 0.6, 10, c); b.cyl(0, H - 0.25, 0, 0.3, 0.3, 0.3, 10, c); for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); b.box(x * 0.7, H - 0.1, z * 0.7, 0.9, 0.07, 0.07, -a, c); b.box(x * 1.35, H - 0.16, z * 1.35, 0.72, 0.16, 0.34, -a, [0.42, 0.44, 0.46]); b.box(x * 1.35, H - 0.175, z * 1.35, 0.56, 0.015, 0.26, -a, [1.4, 1.36, 1.2]) } return b.geo() }
  const lamp = (two, H, ring) => { if (ring) return mast(H); const b = new Buf(), c = [0.6, 0.62, 0.64]; b.cyl(0, 0, 0, 0.17, 0.17, 0.5, 8, c); b.cyl(0, 0.5, 0, 0.11, 0.06, H - 0.5, 8, c); for (const s of two ? [1, -1] : [1]) { b.box(0, H - 0.1, s * 1.15, 0.07, 0.07, 2.3, 0, c); b.box(0, H - 0.12, s * 2.5, 0.3, 0.12, 0.8, 0, [0.42, 0.44, 0.46]); b.box(0, H - 0.135, s * 2.5, 0.24, 0.015, 0.66, 0, [1.4, 1.36, 1.2]) } return b.geo() }
  // the glow around a burning lamp, always turned to the camera
  const glowM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uNight: U.uNight, uLamp: U.uLamp }, vertexShader: 'uniform float uNight; varying vec2 q; varying float f; void main(){ q = uv * 2.0 - 1.0; vec4 v = modelViewMatrix * instanceMatrix * vec4(normal, 1.0); float d = -v.z; f = clamp(1.0 - d / 900.0, 0.0, 1.0); v.xy += position.xy * (uNight < 0.05 ? 0.0 : 1.5 + d * 0.012); v.z += 0.6; gl_Position = projectionMatrix * v; }', fragmentShader: 'uniform float uNight; uniform vec3 uLamp; varying vec2 q; varying float f; void main(){ float r = length(q); if (r > 1.0) discard; float a = pow(1.0 - r, 3.0) * 0.55 + smoothstep(0.16, 0.05, r) * 1.6; gl_FragColor = vec4(mix(uLamp, vec3(1.0), 0.28) * a * f * uNight, 1.0); }' })
  const glow = (two, H, ring) => { const g = new THREE.BufferGeometry(), p = [], n = [], u = [], ix = [], at = ring ? [0, 1, 2, 3, 4, 5].map(k => [Math.cos(k * Math.PI / 3) * 1.35, Math.sin(k * Math.PI / 3) * 1.35]) : (two ? [1, -1] : [1]).map(s => [0, s * 2.5]); for (const [ax, az] of at) { const k = p.length / 3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y, 0); n.push(ax, H - 0.2, az); u.push((x + 1) / 2, (y + 1) / 2) } ix.push(k, k + 1, k + 2, k, k + 2, k + 3) } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g }
  const kinds = [[false, 7], [false, 11.5], [true, 11.5], [false, 17, true]], pools = {
    trees: createPool(scene, [{ parts: [[c0, leafM], [k0, cardM], [tk, trunkM]], max: 38 }, { parts: [[c1, leafM], [k1, cardM], [tk, trunkM]], max: 110 }, { parts: [[c2, leafM], [tk, trunkM]], max: 1e9 }], { far: 620 }),
    palms: createPool(scene, [{ parts: [[pt, barkM], [pf, frondM]], max: 46 }, { parts: [[pt, barkM], [pf1, frondM]], max: 1e9 }], { far: 620 }),
    lamps: kinds.map(([two, H, ring]) => createPool(scene, [{ parts: [[lamp(two, H, ring), steelM], [glow(two, H, ring), glowM]], max: 1e9 }], { far: 800, max: 700 })),
  }
  for (const q of pools.lamps) for (const m of [q.ls[0].meshes[1]]) { m.renderOrder = 15; m.receiveShadow = false }
  const still = { trees: [[c2, trunk(2.35, 1.7)], leafM], palms: [[pt, pf1], frondM], lamps: kinds.map(([two, H, ring]) => [[lamp(two, H, ring)], steelM]) }
  return { pools, still }
}
