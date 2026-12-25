// The two big city materials (ground and walls), and the light of the night that everything in the street shares:
// street lamps from a map of the ground, the car's headlights, lit windows. All of it is switched by one number, NIGHT.
import * as THREE from 'three'
import * as T from './textures.js'
import { NIGHT } from './shared.js'
import { G, W } from './cellgeo.js'
export const ATLAS = 4, CELL = 400, AN = 512 // the ground map holds 4 x 4 cells around the car and wraps around
const white = () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t }, flatN = () => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); t.needsUpdate = true; return t }
export const U = {
  uNight: NIGHT, uGround: { value: null }, uLamp: { value: new THREE.Color(1.0, 0.80, 0.56) }, uLampK: { value: 3.4 }, uHeadP: { value: new THREE.Vector3(0, 0.7, 0) }, uHeadD: { value: new THREE.Vector3(1, -0.03, 0) }, uHead: { value: 0 }, uTime: { value: 0 }, uLit: { value: 0.34 },
}
export function groundMap(renderer) {
  const n = ATLAS * AN, t = new THREE.DataTexture(new Uint8Array(n * n * 4).fill(255), n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; U.uGround.value = t; renderer.initTexture(t)
  const piece = new THREE.DataTexture(new Uint8Array(AN * AN * 4), AN, AN, THREE.RGBAFormat), at = new THREE.Vector2(), mod = v => ((v % ATLAS) + ATLAS) % ATLAS
  return { texture: t, set(i, j, data) { piece.image.data = data; piece.needsUpdate = true; at.set(mod(i) * AN, mod(j) * AN); renderer.copyTextureToTexture(piece, t, null, at) } }
}
// ---------------------------------------------------------------- light shared by all street things
const LIGHT_VARS = `varying vec3 vWP; uniform float uNight, uLampK, uHead, uTime, uLit; uniform sampler2D uGround; uniform vec3 uLamp, uHeadP, uHeadD;
vec3 cityLight(vec3 p, vec3 n, float near){
  if (uNight < 0.01) return vec3(0.0);
  vec2 q = vec2(p.x, -p.z) + vec2(n.x, -n.z) * 1.6; float under = step(p.y, -0.6), l = near > 0.5 ? texture2D(uGround, q / ${(ATLAS * CELL).toFixed(1)}).g : 0.22; l = mix(l, 0.5, under);
  vec3 c = uLamp * l * uLampK * uNight * exp(-max(p.y - 4.0, 0.0) / 7.0) * (0.62 + 0.38 * n.y);
  if (uHead > 0.0) { vec3 d = p - uHeadP; float m = length(d); d /= max(m, 0.1); float a = dot(d, uHeadD), side = dot(d, vec3(-uHeadD.z, 0.0, uHeadD.x)), up = d.y - uHeadD.y; float beam = smoothstep(0.84, 0.985, a) * (1.0 - 0.85 * smoothstep(0.0, 0.05, up)) * (0.8 + 0.2 * smoothstep(0.02, 0.12, abs(side))); c += vec3(1.0, 0.95, 0.86) * beam * uHead * pow(max(dot(n, -d), 0.0), 0.6) * 1700.0 / (30.0 + m * m) * smoothstep(0.4, 3.0, m); }
  return c;
}
float ch(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`
const lightIn = `#include <lights_fragment_begin>
#if defined( RE_IndirectDiffuse )
{ vec3 wn = inverseTransformDirection(normal, viewMatrix); irradiance += cityLight(vWP, wn, CITY_NEAR); }
#endif`
/** gives any standard material the street's night light. inst: instanced things too. near: reads the ground map */
let kinds = 0; const ids = new WeakMap(), idOf = f => { if (!f) return 0; if (!ids.has(f)) ids.set(f, ++kinds); return ids.get(f) } // each patch is its own program
export function cityLit(mat, { near = 1, more = null } = {}) {
  const old = mat.onBeforeCompile, key = mat.customProgramCacheKey?.bind(mat); mat.onBeforeCompile = (s, r) => {
    old?.call(mat, s, r); Object.assign(s.uniforms, U)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 cw = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        cw = instanceMatrix * cw;
      #endif
      vWP = (modelMatrix * cw).xyz; }`)
    s.fragmentShader = `#define CITY_NEAR ${near.toFixed(1)}\n` + s.fragmentShader.replace('#include <common>', '#include <common>\n' + LIGHT_VARS).replace('#include <lights_fragment_begin>', lightIn); more?.(s)
  }; mat.customProgramCacheKey = () => (key ? key() : '') + 'city' + near + '_' + idOf(more); return mat
}
// ---------------------------------------------------------------- texture arrays
const N = 1024
function stack(layers) { // [{ color, normal, orm, rough, metal, mask(r, g, b, rough, metal) -> 0..1 }]
  const col = new Uint8Array(N * N * 4 * layers.length), nrm = new Uint8Array(N * N * 4 * layers.length), [, x] = T.canvas(N), read = (im, sx = 0, sy = 0, sw = im.width, sh = im.height) => { x.globalCompositeOperation = 'copy'; if (sw >= N) x.drawImage(im, sx, sy, sw, sh, 0, 0, N, N); else { x.clearRect(0, 0, N, N); x.globalCompositeOperation = 'source-over'; for (let j = 0; j < N; j += sh) for (let i = 0; i < N; i += sw) x.drawImage(im, sx, sy, sw, sh, i, j, sw, sh) } return x.getImageData(0, 0, N, N).data }
  layers.forEach((l, k) => {
    const r = l.rect || [], c = read(l.color, ...r), n = l.normal && read(l.normal, ...r), o = l.orm && read(l.orm, ...r), base = k * N * N * 4, ro = Math.round((l.rough ?? 0.9) * 255), me = Math.round((l.metal ?? 0) * 255), t = l.tint || [1, 1, 1]
    for (let y = 0; y < N; y++) { let s = y * N * 4, d = base + (N - 1 - y) * N * 4; for (let i = 0; i < N; i++, s += 4, d += 4) { col[d] = c[s] * t[0]; col[d + 1] = c[s + 1] * t[1]; col[d + 2] = c[s + 2] * t[2]; nrm[d] = n ? n[s] : 128; nrm[d + 1] = n ? n[s + 1] : 128; const R = o ? o[s + 1] : ro, M = o ? o[s + 2] : me; nrm[d + 2] = R; nrm[d + 3] = M; col[d + 3] = l.mask ? l.mask(R, M) : 0 } }
  })
  const make = (d, srgb) => { const t = new THREE.DataArrayTexture(d, N, N, layers.length); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; t.onUpdate = () => { t.image.data = null; t.onUpdate = null }; return t }
  return [make(col, true), make(nrm, false)]
}
const im = t => (t && t.image) || null, shadowSoft = `
float cityShadow(float s, vec4 c, float far){ vec2 q = abs(c.xy / c.w * 2.0 - 1.0); return mix(s, far, smoothstep(0.88, 0.99, max(q.x, q.y))); }`
const arrayPatch = (col, nrm, { vary, scale, farShadow, extra = '' }) => s => {
  s.uniforms.uCol = { value: col }; s.uniforms.uNrm = { value: nrm }
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 layer; flat varying float vLay, vSeed;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLay = layer.x; vSeed = layer.y;')
  let f = s.fragmentShader.replace('#include <common>', `#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uCol, uNrm; flat varying float vLay, vSeed; vec4 tC, tN, gMap;${shadowSoft}`)
    .replace('#include <map_fragment>', `tC = texture(uCol, vec3(vMapUv, vLay)); tN = texture(uNrm, vec3(vMapUv, vLay)); gMap = CITY_NEAR > 0.5 && vWP.y > -0.6 ? texture2D(uGround, vec2(vWP.x, -vWP.z) / ${(ATLAS * CELL).toFixed(1)}) : vec4(1.0); diffuseColor.rgb *= tC.rgb;\n${vary}`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * tN.b;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metalness * tN.a;')
    .replace('#include <normal_fragment_maps>', `{ vec3 mapN; mapN.xy = (tN.xy * 2.0 - 1.0) * (${scale}); mapN.z = sqrt(max(0.05, 1.0 - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN); }`).replace('#include <emissivemap_fragment>', extra)
  f = f.replace(lightIn, lightIn.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(/getShadow\( directionalShadowMap\[ i \],([^;]*?), vDirectionalShadowCoord\[ i \] \)/, `cityShadow(getShadow( directionalShadowMap[ i ],$1, vDirectionalShadowCoord[ i ] ), vDirectionalShadowCoord[ i ], ${farShadow})`))); s.fragmentShader = f
}
export function cityMaterials() {
  const t = { a: T.asphalt(), w: T.paving(), p: T.paving(false), s: T.sand(), g: T.grass(), c: T.concrete(), l: T.leaves(1), r: T.retaining() }, L = (q, rough, tint) => ({ color: im(q.map), normal: im(q.normalMap), rough, tint })
  const sr = v => ((v / 255 + 0.055) / 1.055) ** 2.4, tint = (r, g, b) => [r, g, b].map(v => sr(v) ** (1 / 2.2))
  const [gc, gn] = stack([L(t.a, 0.92), L(t.w, 0.88), L(t.p, 0.9, tint(0xdc, 0xd2, 0xc2)), L(t.s, 1), L(t.g, 1), L(t.c, 0.9), L(t.l, 0.85)])
  const fac = T.facades(), shop = T.shopfronts(), sheet = T.paint(64, (o, i, x) => { const v = 190 + Math.sin((x / 64) * 25.13) * 42; o[0] = v; o[1] = v * 1.01; o[2] = v }), plain = T.paint(64, o => { o[0] = o[1] = o[2] = 255 })
  const win = (r, m) => (r < 40 && m > 100 ? 255 : 0), sg = (r, m) => (r < 24 && m > 50 && m < 100 ? 255 : r > 105 && r < 125 && m < 8 ? 128 : 0), sr4 = k => [(k % 4) * 1024, 0, 1024, 1024]
  const wl = ['stone', 'panel', 'glass', 'sandy', 'dark', 'villa', 'pink', 'podium'].map(k => ({ color: im(fac[k].map), normal: im(fac[k].normalMap), orm: im(fac[k].roughnessMap), mask: win })); wl[W.concrete] = L(t.c, 0.88); wl[W.sheet] = { color: sheet, rough: 0.55, metal: 0.2 }; for (let k = 0; k < 4; k++) wl[W.shop + k] = { color: shopSheet(shop.map, k), normal: shopSheet(shop.normalMap, k), orm: shopSheet(shop.roughnessMap, k), mask: sg }; wl[W.plain] = { color: plain, rough: 0.6 }; wl[W.metal] = { color: plain, rough: 0.45, metal: 0.5 }; wl[W.retain] = L(t.r, 0.9); void sr4
  const [wc, wn] = stack(wl)
  const mean = ['0.178', '0.40', '0.42', '0.45', '0.10', '0.45', '0.05'], arr = (n, v) => `float[${n}](${v.map(q => (+q).toFixed(3)).join(',')})[int(vLay + 0.5)]`
  const groundVary = `{ vec2 g = vec2(vWP.x, -vWP.z); float av = ${arr(7, mean)}; float n1 = texture(uCol, vec3(g * 0.0113, vLay)).g, n2 = texture(uCol, vec3(g.yx * 0.0031 + 0.37, vLay)).g; if (vLay < 4.5) { diffuseColor.rgb *= mix(0.78, 1.22, clamp((n1 * 0.55 + n2 * 0.45) / av * 0.5, 0.0, 1.0)); diffuseColor.rgb *= mix(0.86, 1.14, clamp(texture(uCol, vec3(g.yx * 0.59, vLay)).g / av * 0.5, 0.0, 1.0)); } diffuseColor.rgb *= mix(0.42, 1.0, gMap.r); }`
  const mk = (o, near, patch) => { const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(2, 2, 2), roughness: 1, metalness: 1, vertexColors: true, map: white(), normalMap: flatN(), ...o }); return cityLit(m, { near, more: patch }) }
  const gp = arrayPatch(gc, gn, { vary: groundVary, scale: arr(7, [0.5, 0.8, 0.5, 1, 1, 0.9, 1.6]), farShadow: 'gMap.b' })
  const wallGlow = `{ if (vLay < 7.5) { if (uNight > 0.01 && tC.a > 0.4) { vec2 q = vMapUv * 4.0, id = floor(q); float h = ch(id + vSeed * 7.13), lit = step(1.0 - uLit, h), k = ch(id.yx + vSeed * 3.7 + 9.0); vec3 tone = k < 0.68 ? vec3(1.0, 0.72, 0.42) : k < 0.9 ? vec3(1.0, 0.88, 0.70) : vec3(0.72, 0.86, 1.0); totalEmissiveRadiance += tone * lit * tC.a * (0.16 + 0.75 * k * k) * (0.35 + 0.65 * fract(q.y)) * uNight; } }
    else if (vLay > 9.5 && vLay < 13.5) totalEmissiveRadiance += tC.rgb * (tC.a > 0.75 ? mix(0.12, 2.1, uNight) : tC.a > 0.25 ? 1.15 * uNight : 0.0); }`
  const wp = arrayPatch(wc, wn, { vary: '', scale: arr(17, [0.8, 0.8, 0.7, 1, 0.9, 0.8, 0.8, 0.8, 0.9, 0.5, 0.7, 0.7, 0.7, 0.7, 0, 0, 1]), farShadow: '1.0', extra: wallGlow })
  const out = { ground: mk({}, 1, gp), groundFar: mk({}, 0, gp), walls: mk({ envMapIntensity: 1.25 }, 1, wp), wallsFar: mk({ envMapIntensity: 1.25 }, 0, wp) }
  // paint on the road: white lines and tyre wear in one mesh
  const nz = T.noise(256, 16, 3, 4), sheet2 = T.paint(256, (o, i, x, y) => { const e = Math.min(1, Math.min(y, 255 - y) / 26), q = Math.sin((y / 255) * Math.PI); o[0] = 255 * Math.min(1, Math.max(0, (nz[i] - 0.24) * 5)) * (0.55 + e * 0.35); o[1] = 84 * q * q * Math.max(0, nz[i] * 1.5 - 0.3); o[2] = 0 }), pt = T.tex(sheet2)
  out.paint = cityLit(new THREE.MeshStandardMaterial({ map: pt, roughness: 0.8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, color: new THREE.Color(2, 2, 2), vertexColors: true }), { near: 1, more: s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 layer; flat varying float vLay;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLay = layer.x;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nflat varying float vLay;').replace('#include <map_fragment>', 'vec4 tp = texture2D(map, vMapUv); if (vLay < 0.5) { diffuseColor.rgb *= 0.87; diffuseColor.a = tp.r; } else { diffuseColor.rgb = vec3(0.0100); diffuseColor.a = tp.g; }') } })
  for (const q of Object.values(t)) for (const k in q) q[k]?.dispose?.(); return { ...out, arrays: [gc, gn, wc, wn] }
}
/** four painted shops (2 x 2) cut from the long strip of 16 */
function shopSheet(tex, k) { const s = tex.image, [c, x] = T.canvas(1024), w = s.width / 8, h = s.height / 2; for (let q = 0; q < 4; q++) { const n = k * 4 + q; x.drawImage(s, (n % 8) * w, n < 8 ? 0 : h, w, h, (q & 1) * 512, q & 2 ? 512 : 0, 512, 512) } return c }
/** packed arrays from the worker -> geometry */
export function geometry(p, wide = false) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.normal, p.normal instanceof Int8Array ? 4 : 3, p.normal instanceof Int8Array)); g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(p.color, p.color instanceof Uint8Array ? 4 : 3, p.color instanceof Uint8Array)); if (p.layer) g.setAttribute('layer', new THREE.BufferAttribute(p.layer, 4)); g.setIndex(new THREE.BufferAttribute(p.index, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(p.sphere[0], p.sphere[1], p.sphere[2]), p.sphere[3]); void wide
  for (const k of ['position', 'normal', 'uv', 'color', 'layer']) g.attributes[k]?.onUpload(function () { this.array = null }); return g
}
