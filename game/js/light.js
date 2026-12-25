// Sun, sky, haze and what shiny things mirror: day and night, blended by one number.
import * as THREE from 'three'
import { skyMaterial } from './sky.js'
import { NIGHT, onNight, setNight } from './shared.js'
const mix = THREE.MathUtils.lerp, C = (r, g, b) => new THREE.Color().setRGB(r, g, b)
export const rgbe = { // a photographed surrounding as a small file (?bake writes it)
  save(renderer, rt) { const n = rt.width, out = new Uint8Array(n * n * 24), a = new Uint16Array(n * n * 4), H = THREE.DataUtils.fromHalfFloat, swap = [1, 0, 2, 3, 4, 5]; for (let f = 0; f < 6; f++) { renderer.readRenderTargetPixels(rt, 0, 0, n, n, a, swap[f]); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const s = (y * n + (n - 1 - x)) * 4, d = ((f * n + y) * n + x) * 4, r = H(a[s]), g = H(a[s + 1]), b = H(a[s + 2]), m = Math.max(r, g, b); if (m < 1e-6) continue; const e = Math.ceil(Math.log2(m) + 1e-6), k = 255 / 2 ** e; out[d] = r * k; out[d + 1] = g * k; out[d + 2] = b * k; out[d + 3] = e + 128 } } return out },
  async load(url) { const r = await fetch(url).catch(() => null); if (!r?.ok) return null; const d = new Uint8Array(await r.arrayBuffer()), a = new Uint16Array(d.length), F = THREE.DataUtils.toHalfFloat, one = F(1), n = Math.round(Math.sqrt(d.length / 24)); for (let i = 0; i < d.length; i += 4) { const k = d[i + 3] ? 2 ** (d[i + 3] - 128) / 255 : 0; a[i] = F(d[i] * k); a[i + 1] = F(d[i + 1] * k); a[i + 2] = F(d[i + 2] * k); a[i + 3] = one }
    const t = new THREE.CubeTexture(Array.from({ length: 6 }, (_, f) => { const q = new THREE.DataTexture(a.subarray(f * n * n * 4, (f + 1) * n * n * 4), n, n, THREE.RGBAFormat, THREE.HalfFloatType); q.needsUpdate = true; return q })); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t },
}
export function createLight({ renderer, scene, sunAngles }) {
  const point = (v, q) => { const [az, el] = q.map(THREE.MathUtils.degToRad); return v.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)) }, sunDir = point(new THREE.Vector3(), sunAngles), sun = new THREE.DirectionalLight(0xffeed4, 4.5), hemi = new THREE.HemisphereLight(0xc3d0e0, 0xbfa684, 0.9); scene.add(sun, sun.target, hemi); scene.fog = new THREE.FogExp2(0xffffff, 0.0006)
  const sm = skyMaterial(sunDir), sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), sm); sky.frustumCulled = false; sky.renderOrder = 90; /* last of the solid things: sky behind houses costs nothing */ scene.add(sky)
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), em = skyMaterial(sunDir); em.uniforms.disc.value = 0; em.uniforms.gnd.value = 1; es.add(new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), em)); const mirror = () => { const was = NIGHT.value, q = [0, 1].map(v => { NIGHT.value = v; return pm.fromScene(es, 0, 0.1, 10).texture }); NIGHT.value = was; return q }, env = mirror()
  const car = [env[0], env[1]], users = new Set(), d = { sun: C(1, 0.855, 0.66), sky: C(0.546, 0.631, 0.745), gnd: C(0.521, 0.381, 0.231), fog: C(0.70, 0.655, 0.60) }, n = { sun: C(0.62, 0.74, 1), sky: C(0.10, 0.12, 0.20), gnd: C(0.16, 0.11, 0.07), fog: C(0.115, 0.082, 0.058) }; let side = -1
  const off = onNight(v => {
    sun.color.lerpColors(d.sun, n.sun, v); sun.intensity = mix(4.5, 0.14, Math.min(1, v * 1.15)); hemi.color.lerpColors(d.sky, n.sky, v); hemi.groundColor.lerpColors(d.gnd, n.gnd, v); hemi.intensity = mix(0.9, 0.55, v); scene.fog.color.lerpColors(d.fog, n.fog, v); scene.fog.density = mix(0.0006, 0.00066, v); scene.environmentIntensity = mix(0.42, 0.55, v); renderer.toneMappingExposure = mix(0.94, 1.12, v)
    const s = v > 0.5 ? 1 : 0; if (s !== side) { side = s; scene.environment = env[s]; for (const f of users) f(car[s]) }
  })
  let now = String(sunAngles)
  return { sun, hemi, sky, sunDir, env,
    /** another hour of the day for another place: angles in degrees, [from north clockwise, height]. A low sun is more golden. Call it before the street is built. */
    aim(q) { if (String(q) === now) return; now = String(q); point(sunDir, q); const low = Math.min(1, Math.max(0, (30 - q[1]) / 18)); d.sun.setRGB(1, 0.855 - 0.17 * low, 0.66 - 0.27 * low); d.fog.setRGB(0.70 + 0.03 * low, 0.655 - 0.02 * low, 0.60 - 0.07 * low); mirror().forEach((t, i) => { env[i].dispose(); env[i] = t; car[i] = t }); const v = NIGHT.value; side = -1; setNight(v < 0.5 ? v + 1e-4 : v - 1e-4); setNight(v) }, get car() { return car[side < 0 ? 0 : side] }, onEnv(f) { users.add(f); f(car[Math.max(0, side)]); return () => users.delete(f) },
    async street(base) { const t = await Promise.all(['day', 'night'].map(k => rgbe.load(`${base}/env_${k}.bin`))); t.forEach((c, i) => { car[i] = c ? pm.fromCubemap(c).texture : env[i]; c?.dispose() }); for (const f of users) f(car[Math.max(0, side)]); return t.every(Boolean) },
    /** what the car mirrors here, photographed from (x, y, z); only for ?bake */
    shoot(x, y, z, r = renderer) { const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(0.5, 5000, rt); cc.position.set(x, y, z); scene.add(cc); cc.update(r, scene); scene.remove(cc); return rgbe.save(r, rt) },
    set: setNight, dispose() { off(); scene.remove(sun, sun.target, hemi, sky) } }
}
