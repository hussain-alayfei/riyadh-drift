// The Boulevard's glass globe: a cut-diamond of triangles on a narrower foot, lit from inside. The foot is 10.6 m across on OpenStreetMap (way 1218658184);
// the belt (16.5 m) and the height (11.6 m) are measured from photos_2020s/boulevard/07.jpg against that foot, so they are close guesses. Number of sides: guess.
import * as K from './_kafd.js'
import * as P from './_places.js'
const inPage = typeof document !== 'undefined', [THREE, kit, city, SH] = inPage ? await Promise.all([import('three'), import('./kit.js'), import('../city.js'), import('../shared.js')]) : []
export const uTime = { value: 0 }
const N = 12, H = 11.6, ring = (r, n = N, o = 0) => Array.from({ length: n }, (_, i) => { const a = ((i + o) / n) * Math.PI * 2; return [r * Math.cos(a), r * Math.sin(a)] })
export default {
  uTime, id: 'boulevard_dome', name_ar: 'الكرة الزجاجية في البوليفارد', name_en: 'Boulevard glass globe', lat: 24.767698, lon: 46.60459, height: H, rot: 0, replaces: [1218658184],
  sources: ['https://www.openstreetmap.org/node/11655051277', 'https://unsplash.com/ (photos_2020s/boulevard/07.jpg, MUHAMMAD KAMRAN KHAN)'], footprint: ring(5.6),
  materials() {
    const glass = new THREE.MeshStandardMaterial({ color: '#7fa39b', roughness: 0.12, metalness: 0.55, vertexColors: true, envMapIntensity: 1.5 }) // the light inside follows the colours of the screens
    glass.onBeforeCompile = s => { Object.assign(s.uniforms, { uTimeD: uTime, uNightD: SH.NIGHT }); s.vertexShader = 'varying vec2 vD;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vD = uv;'); s.fragmentShader = `uniform float uTimeD, uNightD; varying vec2 vD;\n${P.GLSL}\n` + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float kd, th, fd; show(0.0, uTimeD, kd, th, fd); vec3 ga, gb, gc; theme(th, ga, gb, gc); vec3 g = mix(gb, vec3(0.04, 0.62, 0.46), 0.55); float face = clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), cl = vn(vec2(vD.x * 26.0, vD.y * 5.0 + uTimeD * 0.05));
      totalEmissiveRadiance += g * (0.10 + 0.75 * pow(face, 1.6)) * (0.35 + 0.75 * cl) * mix(0.55, 1.0, smoothstep(0.3, 0.75, vD.y)) * (0.05 + 0.95 * uNightD) * 0.8;`) }
    glass.customProgramCacheKey = () => 'boulevard_dome_glass'
    return { boulevard_dome_glass: city.cityLit(glass, { near: 0 }), boulevard_dome_frame: kit.solid({ color: '#4b4f50', rough: 0.4, metal: 0.6 }), boulevard_dome_light: kit.solid({ color: '#ffcf8a', rough: 0.5, glow: 1.6, day: 0.25 }) }
  },
  build(b, lod) {
    const g = b('boulevard_dome_glass'), far = lod === 1, f = far ? null : b('boulevard_dome_frame'), W = 8.25, B = 0.63 * H, r = h => 5.3 + (W - 5.3) * (h / B)
    const tri = (p, h, k = 1) => { const q = p.map((v, i) => K.at(v, h[i])); let n = K.normal(q); if (n[1] * (h[0] > B - 0.1 ? 1 : 0) + (q[0][0] + q[1][0] + q[2][0]) * n[0] + (q[0][2] + q[1][2] + q[2][2]) * n[2] < 0) { q.reverse(); n = K.mul(n, -1) } const s = g.count; for (const v of q) g.v(...v, ...n, 0.5 + Math.atan2(-v[2], v[0]) / 6.2832, v[1] / H, k); g.tri(s, s + 1, s + 2) }
    const zip = (r0, h0, r1, h1) => { for (let i = 0; i < r0.length; i++) { const j = (i + 1) % r0.length; tri([r0[i], r0[j], r1[i]], [h0, h0, h1], 0.94 + 0.06 * (i % 2)); tri([r0[j], r1[j], r1[i]], [h0, h1, h1], 1) } } // r1 is turned by half a step
    const belt = ring(W), A = ring(W * 0.735, N, 0.5), T = ring(W * 0.42), top = [0, 0], hA = H * 0.86, hT = H * 0.97, foot = far ? [0, B] : [0, 0.24 * H, 0.43 * H, B]
    for (let i = 1; i < foot.length; i++) { const o = i % 2 ? 0 : 0.5, last = i === foot.length - 1; zip(ring(r(foot[i - 1]), N, far ? 0.5 : (i - 1) % 2 ? 0.5 : 0), foot[i - 1], ring(r(foot[i]), N, far ? 1 : i % 2 ? 0.5 : 1), foot[i]) }
    const turn = far ? 0 : 0.5, bl = ring(W, N, turn), aa = ring(W * 0.735, N, turn + 0.5), tt = ring(W * 0.42, N, turn + 1); zip(bl, B, aa, hA); zip(aa, hA, tt, hT); for (let i = 0; i < N; i++) tri([tt[i], tt[(i + 1) % N], top], [hT, hT, H])
    if (far) return
    const s = (p, h, q, k, w = 0.13) => K.strut(f, K.at(p, h), K.at(q, k), w, w, 1), o = v => v * 1.004
    for (const [R, h, w] of [[ring(o(r(0.1)), N * 2), 0.1, 0.3], [ring(o(r(foot[1])), N, 0.5), foot[1], 0.15], [ring(o(r(foot[2])), N), foot[2], 0.17], [ring(o(W), N, 0.5), B, 0.24], [aa, hA, 0.15], [tt, hT, 0.13]]) R.forEach((p, i) => s(p, h, R[(i + 1) % R.length], h, w))
    for (const [p, h, q, k] of [[bl, B, aa, hA], [aa, hA, tt, hT]]) p.forEach((v, i) => { s(v, h, q[i], k); s(v, h, q[(i + N - 1) % N], k) }); tt.forEach(p => s(p, hT, top, H, 0.11))
    for (let i = 0; i < N; i++) for (const d of [-1, 1]) { const a = ((i + 0.5) / N) * 6.2832; for (let j = 1; j < 4; j++) { const h0 = foot[j - 1], h1 = foot[j], t0 = a + d * 0.2618 * (1 - h0 / B), t1 = a + d * 0.2618 * (1 - h1 / B); s([Math.cos(t0) * o(r(h0)), Math.sin(t0) * o(r(h0))], h0, [Math.cos(t1) * o(r(h1)), Math.sin(t1) * o(r(h1))], h1, 0.12); const u0 = a + d * 0.2618 * (0.5 + h0 / B / 2), u1 = a + d * 0.2618 * (0.5 + h1 / B / 2); s([Math.cos(u0) * r(h0), Math.sin(u0) * r(h0)], h0, [Math.cos(u1) * r(h1), Math.sin(u1) * r(h1)], h1, 0.09) } } // leaning bars of the lower part
    for (let i = 0; i < N; i += 2) for (const [h0, h1] of [[0.35, 2.4], [3.0, 5.6]]) { const a = ((i + 0.5) / N) * 6.2832 + 0.2618 * 0.15, R0 = r(h0) + 0.1, R1 = r(h1) + 0.1; K.strut(b('boulevard_dome_light'), K.at([Math.cos(a) * R0, Math.sin(a) * R0], h0), K.at([Math.cos(a) * R1, Math.sin(a) * R1], h1), 0.09, 0.09, 1) } // warm light strips on some bars
    f.cyl(0, 0, 0, 5.75, 5.65, 0.16, 24, 1.6)
  },
}
