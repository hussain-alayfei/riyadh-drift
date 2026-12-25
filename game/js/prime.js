// Draws everything once on the loading screen: every object of the scene, hidden ones too, and every material the street can still bring.
// The graphics driver prepares a shader the first time it is drawn with a kind of vertex data; while driving that was a pause of 80 to 170 ms.
import * as THREE from 'three'
const F = Float32Array, tri = (n, c, k, layer) => { const g = new THREE.BufferGeometry(), a = (T, m) => new T(3 * m).fill(T === F ? 0.5 : 100); g.setAttribute('position', new THREE.BufferAttribute(new F([-0.02, -0.02, 0, 0.02, -0.02, 0, 0, 0.02, 0]), 3)); g.setAttribute('normal', new THREE.BufferAttribute(a(n, n === F ? 3 : 4), n === F ? 3 : 4, n !== F)); g.setAttribute('uv', new THREE.BufferAttribute(a(F, 2), 2)); if (c) g.setAttribute('color', new THREE.BufferAttribute(a(c, k), k, c !== F)); if (layer) g.setAttribute('layer', new THREE.BufferAttribute(new Uint8Array(12), 4)); g.setIndex([0, 1, 2]); return g }
/** the kinds of vertex data the street uses: landmarks and stations; cells near and far; the same with texture layers */
const KINDS = () => [tri(F, F, 3), tri(Int8Array, Uint8Array, 4), tri(Int8Array, Uint8Array, 4, true)]
/** mats: { name: material }. shadow(list): draws these objects into the sun's shadow map once. Returns how many shaders are ready */
export async function prime({ renderer, scene, camera, mats, shadow = null }) {
  const kinds = KINDS(), box = new THREE.Group(), back = [], near = new THREE.Vector3(0, 0, -2).applyMatrix4(camera.matrixWorld); box.position.copy(near); box.quaternion.copy(camera.quaternion)
  for (const [k, m] of Object.entries(mats)) if (m?.isMaterial && !m.name) m.name = k
  for (const m of new Set(Object.values(mats).filter(m => m?.isMaterial))) for (const g of kinds) for (const cast of m.transparent ? [false] : [false, true]) { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; o.raycast = () => { }; box.add(o) }
  scene.add(box); box.updateMatrixWorld(true)
  scene.traverse(o => { if (o === scene) return; back.push([o, o.visible, o.frustumCulled, o.isInstancedMesh ? o.count : -1]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh && !o.count) o.count = 1 })
  try { await renderer.compileAsync(scene, camera); shadow?.(box.children.filter(o => o.castShadow)); renderer.render(scene, camera) } finally { for (const [o, v, f, n] of back) { o.visible = v; o.frustumCulled = f; if (n >= 0) o.count = n } scene.remove(box); kinds.forEach(g => g.dispose()) }
  return renderer.info.programs.length
}
