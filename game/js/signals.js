// Traffic lights: a pole with an arm at every stop line of the map, a head over each lane and one low on the pole for the first car.
// The places come from the level (OpenStreetMap), the colours from the same clock the traffic obeys. Sizes: 300 mm lamps, 5.5 m under the arm (usual sizes, not measured in Riyadh).
import * as THREE from 'three'
import { Buf } from './buf.js'
import { cityLit } from './city.js'
import { CELL } from './city.js'
const KERB = 0.15, STEEL = [0.42, 0.43, 0.44], BLACK = [0.028, 0.029, 0.03], EDGE = [0.72, 0.72, 0.68], LENS = [[0.1, 0.012, 0.01], [0.1, 0.055, 0.008], [0.008, 0.07, 0.045]], ARM = 6.75, UNDER = 5.5, OVER = 1.2
const LIT = [[5, 0.16, 0.08], [5, 1.9, 0.12], [0.18, 3.6, 1.7]]
let steel = null
/** the head: lamps look along -x (towards the driver who comes along +x). y = lower edge, z = place across the road */
function head(b, x, y, z) {
  b.box(x + 0.1, y, z, 0.2, 1.12, 0.36, 0, BLACK); b.box(x + 0.22, y - 0.12, z, 0.02, 1.36, 0.62, 0, BLACK); b.box(x + 0.205, y - 0.15, z, 0.012, 1.42, 0.68, 0, EDGE)
  for (let i = 0; i < 3; i++) {
    const cy = y + 0.92 - i * 0.36, s = b.count, [r, g, l] = LENS[i]; b.v(x - 0.012, cy, z, -1, 0, 0, 0, 0, r, g, l); for (let k = 0; k <= 14; k++) { const a = (k / 14) * Math.PI * 2; b.v(x - 0.012, cy + Math.sin(a) * 0.15, z + Math.cos(a) * 0.15, -1, 0, 0, 0, 0, r, g, l) } for (let k = 1; k <= 14; k++) b.tri(s, s + k, s + k + 1)
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI, e = ((k + 1) / 6) * Math.PI, p = (q, d) => [x - d, cy + Math.sin(q) * 0.17, z + Math.cos(q) * 0.17], n = q => [0, Math.sin(q), Math.cos(q)]; b.oquad([p(a, 0), p(e, 0), p(e, 0.2), p(a, 0.2)], [n(a), n(e), n(e), n(a)], BLACK); b.oquad([p(a, 0), p(e, 0), p(e, 0.2), p(a, 0.2)], [n(a), n(e), n(e), n(a)].map(v => v.map(w => -w)), BLACK) } // the hood
  }
}
/** one light: lat = distance of each lane from the pole, to the left of the driver */
export function post(lat) {
  const b = new Buf(), far = Math.max(...lat) + 0.55; b.cyl(0, 0, 0, 0.26, 0.26, 0.05, 10, STEEL); b.cyl(0, 0.05, 0, 0.125, 0.085, ARM + 0.25, 10, STEEL); b.box(0, 0.35, 0, 0.42, 1.0, 0.3, 0, [0.5, 0.5, 0.48])
  for (let i = 0; i < 6; i++) { const z = (-far * (i + 0.5)) / 6, w = 0.17 - i * 0.017; b.box(0, ARM - w / 2 + 0.02 * i, z, w, w, far / 6 + 0.01, 0, STEEL) }
  const at = [[-0.24, 2.35, 0], ...lat.map(l => [-0.24, UNDER, -l])]; for (const [x, y, z] of at) { head(b, x, y, z); if (z) b.box(0.03, UNDER + 1, z, 0.07, ARM - UNDER - 1, 0.07, 0, STEEL) } return { b, at }
}
function halo() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), d = g.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const r = Math.hypot((i % 64) - 31.5, (i >> 6) - 31.5) / 31.5, v = r < 0.19 ? 1 : r < 0.24 ? 1 - ((r - 0.19) / 0.05) * 0.86 : 0.14 * Math.max(0, 1 - (r - 0.24) / 0.76) ** 2; d.data.set([v * 255, v * 255, v * 255, 255], i * 4) } g.putImageData(d, 0, 0); return new THREE.CanvasTexture(c) }
export function createSignals(scene, P, level) {
  steel ||= cityLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 }))
  const lat = (level.lights || []).map(() => []); for (const l of level.lanes || []) if (l.light >= 0) { const g = level.lights[l.light], x = l.p[l.p.length - 2] - g.x, y = l.p[l.p.length - 1] - g.y; lat[l.light].push(Math.max(1.2, y * Math.cos(g.a) - x * Math.sin(g.a))) }
  const all = (level.lights || []).flatMap((g, i) => { if (!lat[i].length) return []; const c = Math.cos(g.a), s = Math.sin(g.a), { b, at } = post(lat[i].sort((p, q) => p - q)); return [{ i, a: g.a, c, s, x: g.x + c * OVER, y: g.y + s * OVER, b, at, was: -1 }] })
  const n = all.reduce((q, l) => q + l.at.length, 0), geo = new THREE.PlaneGeometry(1.5, 1.5).rotateY(-Math.PI / 2), mat = new THREE.MeshBasicMaterial({ map: halo(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), lamps = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); lamps.frustumCulled = false; lamps.count = n; lamps.visible = n > 0; lamps.renderOrder = 3; scene.add(lamps)
  const M = new THREE.Matrix4(), C = new THREE.Color(); let k = 0; for (const l of all) { l.k = k; k += l.at.length }
  const paint = (l, st) => { l.was = st; l.at.forEach(([x, y, z], j) => { M.makeRotationY(l.a).setPosition(l.x + (x - 0.03) * l.c + z * l.s, KERB + y + 0.92 - st * 0.36, -l.y - (x - 0.03) * l.s + z * l.c); lamps.setMatrixAt(l.k + j, M); lamps.setColorAt(l.k + j, C.setRGB(...LIT[st], THREE.LinearSRGBColorSpace)) }); lamps.instanceMatrix.needsUpdate = true; lamps.instanceColor.needsUpdate = true }
  for (const l of all) paint(l, 0)
  return {
    all, lamps, steel,
    /** the poles of one cell, when it comes near */
    cell(id, c) {
      const list = all.filter(l => Math.floor(l.x / CELL) === c.i && Math.floor(l.y / CELL) === c.j); if (!list.length || !c.group) return; const b = new Buf(); for (const l of list) b.put(l.b, l.x, KERB, -l.y, l.a)
      const m = new THREE.Mesh(b.geo(), steel); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; c.group.add(m); m.updateMatrixWorld(true); for (const _ of P.addCell('light:' + id, [], list.flatMap(l => [l.x, l.y, 0.14])));
    },
    drop(id) { P.removeCell('light:' + id) },
    /** st: colour of each light, 0 red, 1 amber, 2 green */
    update(st) { if (st) for (const l of all) if (st[l.i] !== l.was) paint(l, st[l.i]) },
    dispose() { scene.remove(lamps); lamps.dispose(); geo.dispose(); mat.map.dispose(); mat.dispose() },
  }
}
