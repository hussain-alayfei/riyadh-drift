// Things drawn many times (trees, lamps, parked cars): only the ones ahead of the camera, the closest in most detail. Items come and go with the cells.
import * as THREE from 'three'
const OFF = [0, 0, 0], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), FW = new THREE.Vector3(0, 0, 1), v3 = new THREE.Vector3(), s3 = new THREE.Vector3()
/** lods: [{ parts: [[geometry, material, 'f'?]], max }]; item: { x, y, z, a, s, sy, c: tint, f: switches for parts marked 'f' } */
export function createPool(scene, lods, { max = 4000, far = 900, cast = false, colors = false, night = false } = {}) {
  let mats = new Float32Array(256 * 16), items = [], dirty = false; const sets = new Map()
  const ls = lods.map(l => ({ ...l, n: 0, meshes: l.parts.map(([g, m, sw]) => { const k = new THREE.InstancedMesh(g, m, max); k.frustumCulled = false; k.castShadow = cast; k.receiveShadow = true; k.matrixAutoUpdate = false; k.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (colors) { k.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); k.instanceColor.setUsage(THREE.DynamicDrawUsage) } k.count = 0; k.visible = false; k.userData.sw = sw === 'f'; scene.add(k); return k }) }))
  const compose = i => { const it = items[i]; Q.setFromAxisAngle(UP, it.a || 0); if (it.p) Q.multiply(Q2.setFromAxisAngle(FW, it.p)); M4.compose(v3.set(it.x, it.y || 0, it.z), Q, s3.set(it.s || 1, it.sy || it.s || 1, it.s || 1)).toArray(mats, i * 16) }
  const rebuild = () => { items = []; for (const s of sets.values()) for (const it of s) items.push(it); if (mats.length < items.length * 16) mats = new Float32Array(items.length * 24); for (let i = 0; i < items.length; i++) { items[i].i = i; compose(i) } dirty = false }
  return {
    get items() { return items }, ls, set(key, list) { list?.length ? sets.set(key, list) : sets.delete(key); dirty = true }, move(it) { if (!dirty && items[it.i] === it) compose(it.i) },
    update(cam, dx, dz) {
      if (dirty) rebuild(); for (const l of ls) l.n = 0
      for (let i = 0; i < items.length; i++) { const it = items[i], X = it.x - cam.x, Z = it.z - cam.z, d = Math.sqrt(X * X + Z * Z); if (d > far || (d > 14 && X * dx + Z * dz < d * 0.42)) continue; let k = 0; while (k < ls.length - 1 && d > ls[k].max) k++; const l = ls[k]; if (l.n >= max) continue; const n = l.n++, s = i * 16, t = n * 16; for (const m of l.meshes) { const a = m.instanceMatrix.array; for (let q = 0; q < 16; q++) a[t + q] = mats[s + q]; if (colors) { const c = m.instanceColor.array, q = m.userData.sw ? it.f || OFF : it.c; c[n * 3] = q[0]; c[n * 3 + 1] = q[1]; c[n * 3 + 2] = q[2] } } }
      for (const l of ls) for (const m of l.meshes) { m.count = l.n; m.visible = l.n > 0; if (!l.n) continue; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, l.n * 16); m.instanceMatrix.needsUpdate = true; if (colors) { m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, l.n * 3); m.instanceColor.needsUpdate = true } }
      void night
    },
    dispose() { for (const l of ls) for (const m of l.meshes) { scene.remove(m); m.dispose() } },
  }
}
/** a still copy for the sun's shadow map, on layer 1 so that the normal camera never draws it */
export function shadowCopy(geos, mat, items, ox, oz) { return geos.map(g => { const k = new THREE.InstancedMesh(g, mat, items.length); items.forEach((it, i) => k.setMatrixAt(i, M4.compose(v3.set(it.x - ox, it.y || 0, it.z - oz), Q.setFromAxisAngle(UP, it.a || 0), s3.set(it.s || 1, it.sy || it.s || 1, it.s || 1)))); k.castShadow = true; k.frustumCulled = false; k.layers.set(1); return k }) }
