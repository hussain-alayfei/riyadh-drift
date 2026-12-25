// Shared by js/metro.js, metro_entrance.js and kafd_metro_station.js: one material for everything of the Riyadh Metro, so that a train or a piece of viaduct is one draw call.
// What a face is made of travels in its uv: u = metres along, v = metres up + 1000 x kind. Geometry part: plain numbers, also runs in Node and in the Web Worker.
const inPage = typeof document !== 'undefined'
const [THREE, CT, TX] = inPage ? await Promise.all([import('three'), import('../city.js'), import('../textures.js')]) : []
/** concrete: cast pieces of 3 m, plain: concrete without joints, panel: smooth cladding, joint every 1.7 m, strip: white light at night, line: colour of the line, window: lit room of a train behind it,
 *  facet: ceiling of white triangles with small lamps, louvre: metal slats; lattice, shell, hall, panes: skin, lens-shaped nets, inside and roof lights of KAFD station; gloss: black glass, lamp: white in front, red behind, glass: lit hall behind it, stone: pale panels 1.2 x 0.6 m, holes: metal sheet with round holes (open stations) */
export const KIND = { concrete: 0, plain: 1, panel: 2, paint: 3, steel: 4, dark: 5, strip: 6, body: 7, line: 8, window: 9, gloss: 10, lamp: 11, roof: 12, glass: 13, stone: 14, holes: 15, soffit: 16, nose: 17, lattice: 18, shell: 19, hall: 20, panes: 21, facet: 22, louvre: 23 }
/** colours of the lines (published on the line maps, here by eye from photos), linear rgb */
export const LINE = { 1: [0.012, 0.32, 0.68], 2: [0.62, 0.02, 0.03], 3: [0.80, 0.19, 0.02], 4: [0.86, 0.44, 0.012], 5: [0.04, 0.42, 0.08], 6: [0.24, 0.05, 0.40] }
/** a four-cornered face. p: corners in order, n: one normal or four, uv: four [u, v], turned so that it looks along n */
export function quad(b, p, n, uv, kind, col) {
  const N = Array.isArray(n[0]) ? n : p.map(() => n), [a, c, d] = p, u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], m = N[0], up = (u[1] * w[2] - u[2] * w[1]) * m[0] + (u[2] * w[0] - u[0] * w[2]) * m[1] + (u[0] * w[1] - u[1] * w[0]) * m[2]
  const s = b.count; for (let i = 0; i < p.length; i++) b.v(p[i][0], p[i][1], p[i][2], N[i][0], N[i][1], N[i][2], uv[i][0], uv[i][1] + kind * 1000, col[0], col[1], col[2])
  for (let i = 1; i < p.length - 1; i++) up >= 0 ? b.tri(s, s + i, s + i + 1) : b.tri(s, s + i + 1, s + i)
}
/** a box around (x, y, z) = middle of its foot; sizes along x, up, along z; turned by a */
export function box(b, x, y, z, sx, sy, sz, a, kind, col, faces = 63) {
  const c = Math.cos(a), s = Math.sin(a), P = (i, j, k) => [x + i * sx / 2 * c + k * sz / 2 * s, y + (j > 0 ? sy : 0), z - i * sx / 2 * s + k * sz / 2 * c], N = (i, j, k) => [i * c + k * s, j, -i * s + k * c]
  const F = [[1, [0, 0, 1], sx, sy], [2, [0, 0, -1], sx, sy], [4, [1, 0, 0], sz, sy], [8, [-1, 0, 0], sz, sy], [16, [0, 1, 0], sx, sz], [32, [0, -1, 0], sx, sz]]
  for (const [bit, n, w, h] of F) if (faces & bit) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => (n[2] ? P(u, v, n[2]) : n[0] ? P(n[0], v, u) : P(u, n[1], v))); quad(b, q, N(...n), [[0, 0], [w, 0], [w, h], [0, h]], kind, col) }
}
const GLSL = `varying vec2 vM; varying vec3 vLine; varying vec4 vRun; varying float vLocal;
float mh(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float mn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mh(i), mh(i + vec2(1, 0)), f.x), mix(mh(i + vec2(0, 1)), mh(i + vec2(1, 1)), f.x), f.y); }
float joint(float x, float step, float w){ float f = fwidth(x), d = abs(fract(x / step + 0.5) - 0.5) * step; return (1.0 - smoothstep(w, w + max(f, 0.004) * 1.5, d)) * min(1.0, w * 2.5 / max(f, 1e-4)); }`
const LOOK = `#include <color_fragment>
  int K = int(floor(vM.y / 1000.0 + 0.5)); vec2 q = vec2(vM.x, vM.y - float(K) * 1000.0); float mR = 0.85, mM = 0.0; vec3 mE = vec3(0.0);
  if (vRun.w > 0.0 && (vLocal < vRun.y || vLocal > vRun.z)) discard;
  if (K <= 1 || K == 16) { float n = mn(q * 0.5) * 0.5 + mn(q * vec2(1.7, 0.22) + 7.0) * 0.5; diffuseColor.rgb *= mix(0.80, 1.14, n); if (K == 0) diffuseColor.rgb *= 1.0 - 0.45 * joint(q.x, 3.0, 0.02); if (K == 16) { diffuseColor.rgb *= 1.0 - 0.38 * joint(q.x, 1.7, 0.012); mR = 0.6; } else mR = 0.9; }
  else if (K == 2) { diffuseColor.rgb *= mix(0.94, 1.03, mn(q * 0.8)) * (1.0 - 0.5 * joint(q.x, 1.7, 0.010)); mR = 0.38; }
  else if (K == 3) mR = 0.36;
  else if (K == 4) { mR = 0.36; mM = 0.85; }
  else if (K == 6) { mR = 0.5; mE = vec3(0.92, 0.96, 1.0) * 2.2 * uNight; }
  else if (K == 7 || K == 8) { if (K == 8) diffuseColor.rgb = vLine; mR = 0.24; }
  else if (K == 12) mR = 0.55;
  else if (K == 10) mR = 0.10;
  else if (K == 9) { // the lit inside of a car: bright ceiling, poles, people who stand and sit
    float h = (q.y - 1.85), id = floor(q.x / 0.56), r = mh(vec2(id, vRun.w * 3.7 + 1.0)), x = (fract(q.x / 0.56) - 0.5) * 0.56 + (r - 0.5) * 0.12, top = 0.18 + 0.52 * mh(vec2(id, 5.0 + vRun.w)), man = step(0.42, r) * max(step(length(vec2(x, h - top)), 0.105), step(abs(x), 0.2 - 0.05 * smoothstep(top - 0.22, top - 0.1, h)) * step(h, top - 0.1));
    float room = 0.42 + 0.55 * smoothstep(0.55, 0.95, h) + 0.12 * step(fract(q.x / 1.55), 0.03); room *= 1.0 - 0.72 * man; mE = vec3(0.90, 0.96, 1.0) * room * mix(0.030, 1.05, uNight); mR = 0.07; }
  else if (K == 11) { mR = 0.2; mE = (vRun.x >= 0.0 ? vec3(1.0, 0.98, 0.94) * mix(1.6, 5.0, uNight) : vec3(1.0, 0.02, 0.01) * mix(0.7, 2.6, uNight)); }
  else if (K == 13) { float h = clamp(q.y / 5.0, 0.0, 1.0); diffuseColor.rgb *= 1.0 - 0.6 * joint(q.x, 1.5, 0.03); mE = vec3(1.0, 0.93, 0.80) * mix(0.02, 0.62, uNight) * (0.45 + 0.75 * h) * (0.8 + 0.4 * mn(q * 0.9)); mR = 0.08; }
  else if (K == 14) { float r = floor(q.y / 0.6); diffuseColor.rgb *= mix(0.86, 1.08, mh(vec2(floor((q.x + r * 0.5) / 1.2), r))) * (1.0 - 0.35 * max(joint(q.y, 0.6, 0.006), joint(q.x + r * 0.5, 1.2, 0.006))); mR = 0.8; }
  else if (K == 15) { vec2 c = q / 0.34, i = floor(c); float r = 0.10 + 0.30 * mh(i), d = length(fract(c) - 0.5 - (vec2(mh(i + 3.0), mh(i + 9.0)) - 0.5) * 0.3), f = fwidth(c.x) + fwidth(c.y), hole = (1.0 - smoothstep(r - f, r + f, d)) * step(0.3, mh(i + 17.0)); hole = mix(hole, 0.16, clamp(f * 1.2 - 0.3, 0.0, 1.0)); diffuseColor.rgb *= mix(1.0, 0.10, hole) * (1.0 - 0.35 * joint(q.x, 1.3, 0.012)); mE = vec3(1.0, 0.82, 0.55) * hole * 0.55 * uNight; mR = 0.5; mM = 0.3; }
  FRONT`
// KAFD station. The net: 6.5 rows of flat diamonds that get smaller to both tips, 1 m deep: the look goes through the front plane, the middle and the back plane
const NET = `float net(vec2 c, float open){ vec2 a = fract(c) - 0.5, b = fract(c + 0.5) - 0.5; float d = min(pow(abs(a.x), 1.35) + pow(abs(a.y), 1.35), pow(abs(b.x), 1.35) + pow(abs(b.y), 1.35)); float e = fwidth(c.x) + fwidth(c.y); return 1.0 - smoothstep(open - e * 0.5, open + e * 0.5 + 0.02, d); }`
const STATION = `else if (K == 18) { vec2 c = vec2(q.x / 3.9, q.y * 0.085); vec3 V = normalize(vWP - cameraPosition), dp1 = dFdx(vWP), dp2 = dFdy(vWP), N = normalize(cross(dp1, dp2)); vec2 d1 = dFdx(c), d2 = dFdy(c); if (dot(N, V) > 0.0) N = -N;
    vec3 A = cross(dp2, N), B = cross(N, dp1); float det = dot(dp1, A); det = abs(det) < 1e-9 ? 1e-9 : det; vec3 gx = (A * d1.x + B * d2.x) / det, gy = (A * d1.y + B * d2.y) / det, T = V / max(0.22, -dot(V, N)); vec2 sh = clamp(vec2(dot(gx, T), dot(gy, T)), -0.9, 0.9);
    float thin = smoothstep(0.10, 0.5, fwidth(c.x) + fwidth(c.y)), o0 = net(c, 0.242), o1 = net(c + sh * 0.35, 0.242), o2 = net(c + sh * 0.7, 0.232), hole = o0 * o1 * o2; hole = mix(hole, 0.40, thin); float side = mix(o0 * (1.0 - o1 * o2), 0.12, thin);
    vec3 cream = diffuseColor.rgb * 1.22; diffuseColor.rgb = mix(cream * (1.0 - 0.55 * side), vec3(0.018, 0.022, 0.026), hole); mR = mix(0.55, 0.12, hole); mE = vec3(1.0, 0.95, 0.84) * (hole * 0.88 + side * 0.15) * uNight + cream * vec3(1.0, 0.88, 0.68) * 0.09 * uNight; }
  else if (K == 19) { float lip = step(150.0, q.y); diffuseColor.rgb *= mix(0.95, 1.04, mn(q * vec2(0.35, 0.8))) * (1.0 - 0.55 * max(joint(q.x + (1.0 - lip) * q.y * 0.35, mix(4.1, 2.6, lip), 0.011), (1.0 - lip) * joint(q.y, 1.45, 0.009))); mR = 0.5; mE = diffuseColor.rgb * vec3(1.0, 0.86, 0.64) * mix(mix(0.05, 0.03, smoothstep(0.0, 14.0, q.y)), 0.03, lip) * uNight; }
  else if (K == 20) { float l = smoothstep(0.35, 0.5, abs(fract(q.x / 5.2) - 0.5)); diffuseColor.rgb *= 0.55; mE = vec3(1.0, 0.93, 0.80) * (0.09 + 0.45 * uNight) * (0.55 + 0.6 * l) * diffuseColor.rgb * 2.0; mR = 0.6; }
  else if (K == 21) { float c = cos(q.x * 0.120367), w = 5.2 * smoothstep(-0.1, 1.0, c) * (1.0 - smoothstep(84.0, 92.0, abs(q.x))), e = fwidth(q.y) + 0.02, in1 = 1.0 - smoothstep(w - e, w + e, abs(q.y)), j1 = max(joint(q.x, 1.7, 0.02), joint(q.y, 1.0, 0.02)), j2 = max(joint(q.x, 4.1, 0.011), joint(q.y, 1.45, 0.009)); diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.55 * j2), vec3(0.16, 0.19, 0.23) * (1.0 - 0.5 * j1), in1); mR = mix(0.5, 0.25, in1); mE = diffuseColor.rgb * vec3(1.0, 0.88, 0.68) * 0.05 * uNight; }
  else if (K == 22) { vec2 c = q / 1.25; vec3 d3 = vec3(c.x, c.x * 0.5 + c.y * 0.866, c.x * 0.5 - c.y * 0.866), id = floor(d3), f3 = fract(d3), w3 = fwidth(d3) + 0.012; vec3 g3 = min(f3, 1.0 - f3); float line = 1.0 - min(smoothstep(0.008, 0.008 + w3.x, g3.x), min(smoothstep(0.008, 0.008 + w3.y, g3.y), smoothstep(0.008, 0.008 + w3.z, g3.z))); float tone = mh(id.xy + id.z * 3.0), lampy = (1.0 - smoothstep(0.05, 0.075, length(fract(c * 0.5) - 0.5))) * step(0.35, mh(floor(c * 0.5)));
    diffuseColor.rgb *= mix(0.80, 1.0, tone) * (1.0 - 0.75 * line); mR = 0.5; mE = vec3(1.0, 0.95, 0.86) * uNight * (lampy * 2.5 + 0.20 * diffuseColor.r * mix(0.8, 1.2, tone)); }
  else if (K == 23) { float f = fwidth(q.y), s = abs(fract(q.y / 0.22) - 0.5) * 2.0; diffuseColor.rgb *= mix(mix(0.35, 1.0, smoothstep(0.25, 0.45, s)), 0.8, smoothstep(0.05, 0.16, f)); mR = 0.45; mM = 0.4; }`
let one = null, rail = null
const tab = (n, v, T) => `float ${n} = ${T[0][1].toFixed(3)}; ` + T.slice(1).map((p, i) => `${n} = mix(${n}, ${p[1].toFixed(3)}, clamp((${v} - ${T[i][0].toFixed(3)}) / ${(p[0] - T[i][0]).toFixed(3)}, 0.0, 1.0)); `).join('')
// the lines on the front of a train as seen from the side: x from the tip over the height, read off the photo in the maker's data sheet
const FRONT = `else if (K == 17) { float x = q.x, z = q.y, y = diffuseColor.r * 2.0, w = (fwidth(x) + fwidth(z)) * 0.6 + 1e-4;
    ${tab('xo', 'z', [[1.10, 0.10], [1.14, -0.12], [1.30, -0.42], [1.70, -0.86], [2.20, -1.24], [2.70, -1.62], [2.95, -1.95], [3.06, -2.4]])}
    ${tab('xi', 'z', [[1.42, 0.10], [1.47, -0.08], [1.60, -0.22], [1.90, -0.42], [2.40, -0.74], [3.00, -1.18], [3.45, -1.62], [3.70, -2.3]])}
    ${tab('zw', 'x', [[-2.25, 1.60], [-1.90, 1.57], [-1.30, 1.36], [-0.70, 1.08], [-0.30, 0.98], [0.05, 0.93]])}
    float white = 1.0 - smoothstep(-w, w, z - zw), ring = smoothstep(-w, w, x - xo) * smoothstep(-w, w, z - 1.12), glass = smoothstep(-w, w, x - xi) * smoothstep(-w, w, z - 1.45), well = (1.0 - smoothstep(0.60 - w, 0.60 + w, y)) * step(0.44, z) * (1.0 - ring) * step(-0.6, x), cab = step(-1.98, x) * smoothstep(-w, w, xo - 0.13 - x) * step(1.74, z) * step(z, 2.72);
    vec3 c = mix(vec3(0.012, 0.013, 0.015), vec3(0.80, 0.80, 0.79), white); c = mix(c, vec3(0.015), well); c = mix(c, vLine, ring * (1.0 - glass)); c = mix(c, vec3(0.014, 0.016, 0.02), glass); diffuseColor.rgb = c; mR = mix(0.24, 0.07, max(glass, cab));
    float led = smoothstep(-w, w, x - xi - 0.02) * smoothstep(-w, w, xi + 0.10 - x) * step(1.72, z) * step(z, 2.68), screen = glass * step(z, 3.02) * step(1.56, z) * smoothstep(0.12, 0.2, x - xi);
    mE = vec3(0.90, 0.96, 1.0) * mix(0.012, 0.42, uNight) * max(cab * 1.6, screen * (0.5 + 0.35 * z / 3.0)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75), led); mE = mix(mE, vRun.x >= 0.0 ? vec3(1.0, 0.98, 0.94) * mix(1.5, 5.0, uNight) : vec3(1.0, 0.02, 0.01) * mix(0.7, 2.6, uNight), led); }`
export function metroMaterial() {
  if (one) return one
  one = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, envMapIntensity: 1.25 })
  return CT.cityLit(one, { near: 1, more: s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vM; varying vec3 vLine; varying vec4 vRun; varying float vLocal;\n#ifdef USE_INSTANCING\nattribute vec3 aLine; attribute vec4 aRun;\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM = uv; vLocal = position.x;\n#ifdef USE_INSTANCING\nvLine = aLine; vRun = aRun;\n#else\nvLine = vec3(0.012, 0.32, 0.68); vRun = vec4(1.0, 0.0, 0.0, 0.0);\n#endif')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL + '\n' + NET).replace('#include <color_fragment>', LOOK.replace('FRONT', FRONT + '\n  ' + STATION)).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mM;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += mE;')
  } })
}
/** the pale railing on both sides of the viaduct: eight thin rails on flat posts, 2 m a tile. A see-through picture, so it stays calm from far away */
export function railingMaterial() {
  if (rail) return rail
  const n = 256, [c, x] = TX.canvas(n); x.fillStyle = '#000'; x.fillRect(0, 0, n, n); x.fillStyle = '#fff'; for (let i = 0; i < 8; i++) x.fillRect(0, 6 + i * 31, n, i ? 7 : 13); x.fillRect(n / 2 - 7, 0, 14, n)
  const t = TX.tex(c); rail = CT.cityLit(new THREE.MeshStandardMaterial({ color: 0xb9b7b0, alphaMap: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.35, envMapIntensity: 1 }), { near: 0 }); return rail
}
