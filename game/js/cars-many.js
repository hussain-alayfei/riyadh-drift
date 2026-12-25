// Cars drawn many times: parked ones, traffic, the car on the workshop lift. One pool for each model; paint is tinted, lamps burn at night.
import * as THREE from 'three'
import { Buf } from './buf.js'
import { loadGlb } from './car-view.js'
import { cityLit } from './city.js'
import { createPool } from './pool.js'
import { NIGHT } from './shared.js'
export const COL = [[0.86, 0.86, 0.84], [0.8, 0.81, 0.82], [0.03, 0.03, 0.035], [0.33, 0.35, 0.37], [0.42, 0.36, 0.28], [0.23, 0.04, 0.05], [0.05, 0.1, 0.2]]
const LAMP = { lampf: 1, lampr: 2, amber: 3, bar_r: 4, bar_b: 5 }
/** paint stays tintable, everything else becomes one mesh with its colours baked in; uv.x remembers which parts are lamps */
export async function bake(url) {
  const g = await loadGlb(url), out = [new Buf(), new Buf()], n = new THREE.Vector3(), v = new THREE.Vector3(); g.scene.updateMatrixWorld(true)
  g.scene.traverse(m => { if (!m.isMesh) return; const nm = m.material.name, p = nm === 'paint' ? 0 : 1, b = out[p], c = m.material.color, a = m.geometry, s = b.count, q = a.attributes, lamp = LAMP[nm] || 0; for (let i = 0; i < q.position.count; i++) { v.fromBufferAttribute(q.position, i).applyMatrix4(m.matrixWorld); n.fromBufferAttribute(q.normal, i).transformDirection(m.matrixWorld); p ? b.v(v.x, v.y, v.z, n.x, n.y, n.z, lamp, 0, c.r, c.g, c.b) : b.v(v.x, v.y, v.z, n.x, n.y, n.z, 0, 0, 1) } if (a.index) for (let i = 0; i < a.index.count; i++) b.i.push(s + a.index.getX(i)); else for (let i = 0; i < q.position.count; i++) b.i.push(s + i) }); return out.map(b => b.geo())
}
export function carMats() {
  const paint = cityLit(new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.25, envMapIntensity: 1.6 }))
  // the second mesh gets, instead of a tint, three switches: brake 0..1, indicators 0..1 (4 and more: patrol lights, 4 = red now, 5 = blue now, 6 = dark now), lights 0 off, 1 on, 2 high beam
  const rest = cityLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.15, envMapIntensity: 1.4 }), { more: s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vPart; varying vec3 vSw;').replace('#include <color_vertex>', 'vColor = vec4(1.0); vColor.rgb *= color.rgb; vSw = vec3(0.0);\n#ifdef USE_INSTANCING_COLOR\nvSw = instanceColor.rgb;\n#endif\nvPart = uv.x;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vPart; varying vec3 vSw;').replace('#include <emissivemap_fragment>', 'if (vPart > 0.5) totalEmissiveRadiance += vPart < 1.5 ? vec3(1.0, 0.93, 0.8) * (min(vSw.b, 1.0) * uNight * 5.0 + max(vSw.b - 1.0, 0.0) * 9.0) : vPart < 2.5 ? vec3(1.0, 0.04, 0.02) * (vSw.r * 2.6 + min(vSw.b, 1.0) * uNight * 0.9) : vPart < 3.5 ? vec3(1.0, 0.42, 0.04) * (vSw.g < 3.0 ? vSw.g : 0.0) * 3.0 : vPart < 4.5 ? vec3(1.0, 0.03, 0.02) * (vSw.g > 3.5 && vSw.g < 4.5 ? 7.0 : 0.0) : vec3(0.05, 0.14, 1.0) * (vSw.g > 4.5 && vSw.g < 5.5 ? 8.0 : 0.0);') } })
  return { paint, rest }
}
const blob = () => { const bl = document.createElement('canvas'); bl.width = 128; bl.height = 64; const x = bl.getContext('2d'); x.filter = 'blur(6px)'; x.fillStyle = 'rgba(0,0,0,.92)'; x.beginPath(); x.roundRect(13, 12, 102, 40, 8); x.fill(); return new THREE.CanvasTexture(bl) }
export async function createCarsMany(scene, light) {
  const m = carMats(), pools = {}, blobM = new THREE.MeshBasicMaterial({ map: blob(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), blobG = new THREE.PlaneGeometry(1.17, 1.45).rotateX(-Math.PI / 2).translate(0, 0.03, 0); light.onEnv(e => { m.paint.envMap = m.rest.envMap = e }); void NIGHT
  const get = async car => (pools[car.id] ||= await (async () => { const [lo, fa] = await Promise.all([bake(car.low), bake(car.far)]), parts = g => [[g[0], m.paint], [g[1], m.rest, 'f']], b = blobG.clone().scale(car.dims[0], 1, car.dims[1]); return { car, pool: createPool(scene, [{ parts: [...parts(lo), [b, blobM]], max: 30 }, { parts: [...parts(fa), [b, blobM]], max: 1e9 }], { far: 420, max: 260, colors: true }) } })())
  return { mats: m, pools, get, update(cam, dx, dz) { for (const k in pools) pools[k].pool.update(cam, dx, dz) } }
}
