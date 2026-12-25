// Builds the Olaya street scene from data/level.json. Map metres (x east, y north) become three.js (x, height, -y).
import * as THREE from 'three'
import * as T from './textures.js'
import { Buf } from './buf.js'
export { Buf }
const V2 = THREE.Vector2, KERB = 0.15
const pts = f => { const o = []; for (let i = 0; i < f.length; i += 2) o.push(new V2(f[i], f[i + 1])); return o }
const area = p => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i].x * q.y - q.x * p[i].y } return a / 2 }

function flat(buf, polys, y, col = 1) { // polygons with holes, seen from above
  for (const q of polys) {
    const o = pts(q[0]); if (area(o) < 0) o.reverse(); const hs = q.slice(1).map(pts).map(h => (area(h) > 0 ? h.reverse() : h)).filter(h => h.length > 2)
    const f = THREE.ShapeUtils.triangulateShape(o, hs), all = [o, ...hs].flat(), s = buf.count
    for (const p of all) buf.v(p.x, y, -p.y, 0, 1, 0, p.x, p.y, col)
    for (const t of f) buf.tri(s + t[0], s + t[1], s + t[2])
  }
}
function strip(buf, f, w, y, col = 1, len = 1) { // a ribbon along a polyline
  const p = pts(f); let d = 0
  for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], L = a.distanceTo(b); if (L < 0.02) continue; const nx = (-(b.y - a.y) / L) * w / 2, ny = ((b.x - a.x) / L) * w / 2; buf.quad([a.x - nx, y, -(a.y - ny)], [b.x - nx, y, -(b.y - ny)], [b.x + nx, y, -(b.y + ny)], [a.x + nx, y, -(a.y + ny)], [0, 1, 0], [d / len, 0, (d + L) / len, 1], col); d += L }
}

export function buildWorld(L, scene, { sunDir, envScene }) {
  const add = (buf, mat, { cast = true, recv = true, order = 0 } = {}) => { const m = new THREE.Mesh(buf instanceof Buf ? buf.geo() : buf, mat); m.castShadow = cast; m.receiveShadow = recv; m.renderOrder = order; m.matrixAutoUpdate = false; m.updateMatrix(); scene.add(m); return m }
  const S = L.meta.show, ao = new THREE.TextureLoader().load('data/ground_ao.png'); ao.colorSpace = THREE.NoColorSpace; ao.flipY = true
  const std = o => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, vertexColors: true, ...o })
  /** ground materials share one patch: world-size tiling, slow tone changes, darkening next to buildings */
  const ground = (t, size, { mean = 0.12, ...o } = {}, nk = 1) => {
    const m = std({ ...t, normalScale: new V2(nk, nk), ...o }); m.map.repeat.set(1 / size, 1 / size); m.normalMap.repeat.set(1 / size, 1 / size)
    m.onBeforeCompile = s => {
      s.uniforms.uAo = { value: ao }; s.uniforms.uBox = { value: new THREE.Vector4(S[0], S[1], 1 / (S[2] - S[0]), 1 / (S[3] - S[1])) }
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGr;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGr = vec2(position.x, -position.z);')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vGr; uniform sampler2D uAo; uniform vec4 uBox;')
        .replace('#include <map_fragment>', '#include <map_fragment>\n{ float n1 = texture2D(map, vGr * 0.0113).g, n2 = texture2D(map, vGr.yx * 0.0031 + 0.37).g; vec3 av = vec3(' + mean + '); diffuseColor.rgb *= mix(0.78, 1.22, clamp((n1 * 0.55 + n2 * 0.45) / av.g * 0.5, 0.0, 1.0)); diffuseColor.rgb *= mix(0.86, 1.14, clamp(texture2D(map, vGr.yx * ' + (4.7 / size).toFixed(4) + ').g / av.g * 0.5, 0.0, 1.0)); float k = texture2D(uAo, (vGr - uBox.xy) * uBox.zw).r; diffuseColor.rgb *= mix(0.42, 1.0, k); }')
    }
    return m
  }
  // ------------------------------------------------ ground
  const tAsph = T.asphalt(), tPave = T.paving(), tSand = T.sand(), tConc = T.concrete(), tGrass = T.grass()
  const gRoad = new Buf(), gWalk = new Buf(), gPave = new Buf(), gSoil = new Buf(), gSand = new Buf(), gKerb = new Buf(), gMark = new Buf(), gWear = new Buf(), gFar = new Buf()
  flat(gRoad, L.road, 0); flat(gWalk, L.walk, KERB); flat(gPave, L.pave, KERB, 0.94); flat(gSoil, L.soil, KERB); flat(gSand, L.sand, KERB)
  for (const f of L.curbs) {
    const p = pts(f), n = p.length; let d = 0, sgn = area(p) > 0 ? 1 : -1
    for (let i = 0; i < n; i++) { const a = p[i], b = p[(i + 1) % n], l = a.distanceTo(b); if (l < 0.03) continue; const nx = ((b.y - a.y) / l), ny = (-(b.x - a.x) / l), w = 0.2 // outward (towards the road)
      // rings come from the blocks: outer rings run clockwise or not, holes the other way; the road is always on the outer side of the block
      const ox = nx * sgn, oy = ny * sgn; const A = [a.x, 0, -a.y], B = [b.x, 0, -b.y], C = [b.x, KERB + 0.012, -b.y], D = [a.x, KERB + 0.012, -a.y], u = [d, 0, d + l, 0.2]
      if (sgn > 0) gKerb.quad(A, B, C, D, [ox, 0, -oy], u, 1.02); else gKerb.quad(B, A, D, C, [ox, 0, -oy], u, 1.02)
      const E = [a.x - ox * w, KERB + 0.012, -(a.y - oy * w)], F = [b.x - ox * w, KERB + 0.012, -(b.y - oy * w)]; if (sgn > 0) gKerb.quad(D, C, F, E, [0, 1, 0], u, 1.12); else gKerb.quad(C, D, E, F, [0, 1, 0], u, 1.12); d += l }
  }
  add(gRoad, ground(tAsph, 8, { roughness: 0.92, mean: 0.178 }, 0.5), { cast: false }); add(gWalk, ground(tPave, 2, { roughness: 0.88, mean: 0.4 }, 0.8), { cast: false })
  add(gPave, ground(T.paving(false), 3.2, { roughness: 0.9, color: 0xdcd2c2, mean: 0.42 }, 0.5), { cast: false }); add(gSand, ground(tSand, 5, { roughness: 1, mean: 0.45 }, 1), { cast: false }); add(gSoil, ground(tGrass, 3, { roughness: 1, mean: 0.1 }, 1), { cast: false })
  add(gKerb, std({ ...tConc, roughness: 0.9 }), { cast: false })
  // the rest of the city, a dusty plain under the far houses
  { const R = 5200, s = S, h = -0.06, q = (x0, y0, x1, y1) => gFar.quad([x0, h, -y0], [x1, h, -y0], [x1, h, -y1], [x0, h, -y1], [0, 1, 0], [x0 / 40, y0 / 40, x1 / 40, y1 / 40]); q(-R, -R, R, R); add(gFar, std({ map: (() => { const t = tSand.map.clone(); return t })(), color: 0xcfc2ad, roughness: 1 }), { cast: false, recv: false }) }
  // ------------------------------------------------ paint on the road
  const white = 0.86; for (const d of L.dash) strip(gMark, d, 0.15, 0.012, white, 3); for (const f of L.solid) strip(gMark, f, 0.16, 0.012, white * 0.96, 3)
  for (const [x, y, a, w] of L.zebra) { const c = Math.cos(a), s = Math.sin(a); for (let o = -w / 2 + 0.7; o < w / 2 - 0.5; o += 1.05) { const X = x + c * 2.4 - s * o, Y = y + s * 2.4 + c * o; strip(gMark, [X - c * 1.7, Y - s * 1.7, X + c * 1.7, Y + s * 1.7], 0.55, 0.013, white, 3) } strip(gMark, [x + c * 5.6 - s * (w / 2 - 0.6), y + s * 5.6 + c * (w / 2 - 0.6), x + c * 5.6 + s * (w / 2 - 0.6), y + s * 5.6 - c * (w / 2 - 0.6)], 0.42, 0.013, white, 3) }
  for (const f of L.wear) { const p = pts(f); for (const o of [-0.82, 0.82]) { const q = []; for (let i = 0; i < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], l = a.distanceTo(b) || 1; q.push(p[i].x - ((b.y - a.y) / l) * o, p[i].y + ((b.x - a.x) / l) * o) } strip(gWear, q, 0.85, 0.006, 1, 9) } strip(gWear, f, 0.7, 0.007, 1, 5) }
  const wn = T.noise(256, 16, 3, 4), markT = T.tex(T.paint(256, (o, i, x, y) => { const e = Math.min(1, Math.min(y, 255 - y) / 26); o[0] = o[1] = o[2] = 240; o[3] = 255 * Math.min(1, Math.max(0, (wn[i] - 0.24) * 5)) * (0.55 + e * 0.35) }), { srgb: true }), wearT = T.tex(T.paint(256, (o, i, x, y) => { const e = Math.sin((y / 255) * Math.PI); o[0] = 26; o[1] = 25; o[2] = 24; o[3] = 84 * e * e * Math.max(0, wn[i] * 1.5 - 0.3) }), { srgb: true })
  const paintM = (map, f) => std({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f, roughness: 0.8 }); add(gWear, paintM(wearT, -1), { cast: false, order: 1 }); add(gMark, paintM(markT, -2), { cast: false, order: 2 })
  // ------------------------------------------------ buildings
  const fac = T.facades(), shop = T.shopfronts(), B = {}, shopB = new Buf(), roof = new Buf(), trim = new Buf(); for (const k in fac) B[k] = new Buf()
  const TINT = { stone: [[1, 1, 1], [1.05, 0.98, 0.9], [0.92, 0.9, 0.88]], panel: [[1, 1, 1], [0.86, 0.9, 0.95], [1, 0.96, 0.9]], glass: [[1, 1, 1], [0.86, 1, 1.02], [0.9, 0.94, 1.05]], sandy: [[1, 1, 1], [1.1, 1.02, 0.94], [0.88, 0.86, 0.84]], dark: [[1, 1, 1], [1.2, 1.14, 1.05]], villa: [[1, 1, 1], [0.94, 0.9, 0.84], [1.04, 1.02, 1], [0.9, 0.84, 0.76]], pink: [[1, 1, 1]], podium: [[1, 1, 1]] }
  for (const b of L.buildings) {
    const o = pts(b.p[0]); if (area(o) < 0) o.reverse(); const st = b.s, [bw, fh] = T.FACADE[st], R = T.rng(b.v * 7 + 13), tint = TINT[st][Math.floor(R() * TINT[st].length)], buf = B[st], y0 = 0.1, base = b.shop ? T.SHOP_H : 0, par = b.n ? Math.min(1.1, b.h * 0.08) : 0, floors = Math.max(1, Math.round((b.h - base - par) / fh)), oi = Math.floor(R() * 4), oj = Math.floor(R() * 4), top = b.h - par
    const tr = st === 'glass' || st === 'panel' ? 0.82 : st === 'dark' ? 0.36 : null, trimC = tr ? [tr, tr, tr * 1.02] : [tint[0] * 0.9, tint[1] * 0.82, tint[2] * 0.68]
    let run = Math.floor(R() * 16)
    for (let i = 0; i < o.length; i++) {
      const a = o[i], c = o[(i + 1) % o.length], l = a.distanceTo(c); if (l < 0.05) continue; const nx = (c.y - a.y) / l, ny = -(c.x - a.x) / l, N = [nx, 0, -ny], P = (p, y, k = 0) => [p.x + nx * k, y, -(p.y + ny * k)], bays = l < bw * 0.55 ? 0 : Math.max(1, Math.round(l / bw)), u0 = oi / 4, u1 = bays ? u0 + bays / 4 : u0 + 0.012
      buf.quad(P(a, base || y0), P(c, base || y0), P(c, top), P(a, top), N, [u0, oj / 4, u1, (oj + floors) / 4], tint)
      if (par) buf.quad(P(a, top), P(c, top), P(c, b.h), P(a, b.h), N, [u0, 0.985, u0 + 0.012, 0.995], tint)
      if (base) { const n = Math.max(1, Math.round(l / T.SHOP_W)); if (l < 2.6) shopB.quad(P(a, y0), P(c, y0), P(c, base), P(a, base), N, [0.001, 0.5, 0.006, 1], 1); else for (let k = 0; k < n; k++, run++) { const q = run % 16, A = a.clone().lerp(c, k / n), C = a.clone().lerp(c, (k + 1) / n); shopB.quad(P(A, y0), P(C, y0), P(C, base), P(A, base), N, [(q % 8) / 8, q < 8 ? 0.5 : 0, (q % 8) / 8 + 0.125, q < 8 ? 1 : 0.5], 1) } }
      if (!b.n || l < 3) continue
      const ang = Math.atan2(c.y - a.y, c.x - a.x), mx = (a.x + c.x) / 2, my = (a.y + c.y) / 2, slab = (y, h, d, col, ex = 0) => trim.box(mx + nx * (d / 2 - 0.02), y, -(my + ny * (d / 2 - 0.02)), l + ex, h, d, ang, col, 0.5)
      slab(b.h - 0.34, 0.42, st === 'villa' ? 0.18 : 0.4, trimC, 0.3)
      if (!b.shop && st !== 'pink') continue
      if (base) { slab(base - 0.1, 0.22, 1.25, trimC, 0.1) }
      if (st === 'stone' || st === 'sandy') for (let f = 1; f < floors; f += st === 'stone' ? 3 : 1) slab(base + ((top - base) * f) / floors - 0.12, 0.24, st === 'stone' ? 0.32 : 0.55, trimC)
      if ((st === 'glass' || st === 'dark' || st === 'panel') && bays > 1) for (let k = 0; k <= bays; k += st === 'panel' ? 2 : 1) { const q = a.clone().lerp(c, k / bays); trim.box(q.x + nx * 0.2, base, -(q.y + ny * 0.2), 0.14, top - base, 0.4, ang, trimC, 0.5, 1 | 2 | 4 | 8) }
      if (st === 'pink') for (let k = 0; k <= bays; k++) { const q = a.clone().lerp(c, k / bays); trim.box(q.x + nx * 0.25, 0.1, -(q.y + ny * 0.25), 1.1, b.h - 0.4, 0.55, ang, [0.92, 0.6, 0.5], 0.5, 1 | 4 | 8) }
    }
    const f = THREE.ShapeUtils.triangulateShape(o, []), s = roof.count, g = 0.72 + R() * 0.24; for (const p of o) roof.v(p.x, b.h - (par ? 0.5 : 0), -p.y, 0, 1, 0, p.x / 4, p.y / 4, g, g * 0.97, g * 0.92); for (const t of f) roof.tri(s + t[0], s + t[1], s + t[2])
    if (b.n && b.h < 60) { // stair house, water tank and air conditioners on the roof
      const c = o.reduce((q, p) => q.add(p), new V2()).multiplyScalar(1 / o.length), e = o[1].clone().sub(o[0]), an = Math.atan2(e.y, e.x), y = b.h - 0.5, sz = Math.min(4, Math.sqrt(Math.abs(area(o))) * 0.24); trim.box(c.x, y, -c.y, sz, 2.7, sz * 1.2, an, trimC, 0.5); if (st !== 'glass') trim.cyl(c.x + sz * 0.95, y + 0.6, -c.y + sz * 0.4, 0.75, 0.75, 1.5, 8, [0.95, 0.95, 0.93]); if (b.shop) for (let k = 0; k < 4; k++) trim.box(c.x + (R() - 0.5) * sz * 3, y, -c.y + (R() - 0.5) * sz * 3, 1.6, 1.2, 1.1, an, [0.72, 0.73, 0.73], 0.5) }
  }
  const NK = { stone: 0.8, panel: 0.8, glass: 0.7, sandy: 1, dark: 0.9, villa: 0.8, pink: 0.8, podium: 0.8 }
  for (const k in B) add(B[k], std({ ...fac[k], roughness: 1, metalness: 1, normalScale: new V2(NK[k], NK[k]), envMapIntensity: 1.25 }))
  add(shopB, std({ ...shop, roughness: 1, metalness: 1, normalScale: new V2(0.7, 0.7) })); const conc = std({ ...tConc, roughness: 0.88 }); add(roof, conc); add(trim, conc)
  // ------------------------------------------------ Kingdom Centre: two horns joined by the sky bridge (sizes from OpenStreetMap parts: 302 m)
  {
    const cx = -211.2, cy = 15.4, th = (27 * Math.PI) / 180, A = 39.6, Bz = 21.6, H = 302, Y0 = 198, W = 35, g = new Buf(), lin = new Buf(), cap = new Buf(), ct = Math.cos(th), st = Math.sin(th), at = (x, y, z) => [cx + x * ct - z * st, y, -(cy + x * st + z * ct)], nrm = (x, z) => { const l = Math.hypot(x / A ** 2, z / Bz ** 2), a = x / A ** 2 / l, b = z / Bz ** 2 / l; return [a * ct - b * st, 0, -(a * st + b * ct)] }
    const ys = []; for (let i = 0; i <= 14; i++) ys.push(14 + ((Y0 - 14) * i) / 14); for (let i = 1; i <= 34; i++) ys.push(Y0 + (H - Y0) * (i / 34) ** 2)
    const w = y => (y <= Y0 ? 0 : W * Math.sqrt((y - Y0) / (H - Y0))), NS = 26, per = 104 // glass perimeter of a half, metres
    for (const sg of [1, -1]) {
      const s0 = g.count
      ys.forEach(y => { const ph = Math.acos(Math.min(1, w(y) / A)); for (let i = 0; i <= NS; i++) { const a = ph * (-1 + (2 * i) / NS), x = sg * A * Math.cos(a), z = Bz * Math.sin(a), n = nrm(x, z); g.v(...at(x, y, z), ...n, (a / Math.PI) * per / 24 * sg, y / 62, 1) } })
      for (let r = 0; r + 1 < ys.length; r++) for (let i = 0; i < NS; i++) { const a = s0 + r * (NS + 1) + i, b = a + 1, c = a + NS + 1, d = c + 1; sg > 0 ? g.i.push(a, b, c, b, d, c) : g.i.push(a, c, b, b, c, d) }
      // white inner lining of the opening, slightly proud of the glass
      let prev = null; ys.forEach(y => { if (y < Y0 - 0.01) return; const X = w(y), z = (Bz + 0.7) * Math.sqrt(1 - Math.min(1, X / A) ** 2), sl = (2 * X * (H - Y0)) / W ** 2, l = Math.hypot(1, sl), nx = (-sg * sl) / l, ny = 1 / l, n = [nx * ct, ny, -nx * st], q = [at(sg * X, y, -z), at(sg * X, y, z)]; if (prev) lin.oquad([prev.q[0], prev.q[1], q[1], q[0]], [prev.n, prev.n, n, n]); prev = { q, n } })
      // rim band that frames the opening on both faces
      for (const sz of [1, -1]) { let p = null; ys.forEach(y => { if (y < Y0 - 0.01) return; const X = w(y), X2 = Math.min(A, X + 2.6 * (0.35 + 0.65 * Math.sqrt(Math.max(0, (y - Y0) / (H - Y0))))), y2 = Math.max(Y0 - 4.2, y - 3.4 * (1 - (y - Y0) / (H - Y0))), Z = q => (Bz + 0.55) * Math.sqrt(1 - Math.min(1, q / A) ** 2), a = at(sg * X, y, sz * Z(X)), b = at(sg * X2, y2, sz * Z(X2)), n = nrm(sg * X, sz * Z(X)); if (p) lin.oquad([p.a, p.b, b, a], n); p = { a, b } }) }
    }
    // sky bridge: 65 m long, curved roof, a dark band of windows
    const N = 28, hw = 10.6, len = A + 0.5; const row = i => { const x = -len + (2 * len * i) / N, k = (x / len) ** 2; return { x, lo: H - 5.6 + k * 1.2 - 1.4 * (1 - k), hi: H + 2.4 - k * 1.8, z: hw * (1 - k * 0.12) } }
    for (let i = 0; i < N; i++) { const p = row(i), q = row(i + 1); for (const s of [1, -1]) { const n = [-s * st, 0, -s * ct], m = (r, y) => at(r.x, y, s * r.z), f = (y0, y1, col) => { cap.oquad([m(p, y0(p)), m(q, y0(q)), m(q, y1(q)), m(p, y1(p))], n, col) }; f(r => r.lo, r => r.lo + 1.7, [0.8, 0.8, 0.79]); f(r => r.lo + 1.7, r => r.lo + 4.1, [0.1, 0.12, 0.15]); f(r => r.lo + 4.1, r => r.hi, [0.8, 0.8, 0.79]) } cap.oquad([at(p.x, p.hi, p.z), at(p.x, p.hi, -p.z), at(q.x, q.hi, -q.z), at(q.x, q.hi, q.z)], [0, 1, 0], [0.7, 0.71, 0.72]); cap.oquad([at(p.x, p.lo, -p.z), at(p.x, p.lo, p.z), at(q.x, q.lo, q.z), at(q.x, q.lo, -q.z)], [0, -1, 0], [0.6, 0.6, 0.6]) }
    const tg = T.towerGlass(); add(g, std({ ...tg, roughness: 1, metalness: 1, normalScale: new V2(1, 1), envMapIntensity: 2.1 })); const metal = std({ color: 0xe9ecee, roughness: 0.42, metalness: 0.25, side: THREE.DoubleSide }); add(lin, metal); add(cap, metal)
  }
  // ------------------------------------------------ far landmarks: Faisaliah Tower (267 m) and the financial district, softened by the haze
  { const f = new Buf(), [fx, fy] = L.far.faisaliah, [kx, ky] = L.far.kafd, c = [0.62, 0.66, 0.7]; for (const [sx, sy] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { for (let i = 0; i < 10; i++) { const r = t => 27 * Math.pow(1 - t, 0.72), t0 = i / 10, t1 = (i + 1) / 10, y = t => t * 240, p = t => [fx + sx * r(t), y(t), -(fy + sy * r(t))]; const a = p(t0), b = p(t1), d = 1.9; f.box((a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2, d + 5 * (1 - t0), 24.4, d + 5 * (1 - t0), 0, c) } } f.box(fx, 0, -fy, 40, 160, 40, 0, [0.5, 0.56, 0.62]); f.box(fx, 160, -fy, 24, 40, 24, 0, [0.5, 0.56, 0.62]); const sp = new THREE.SphereGeometry(12, 16, 10); f.cyl(fx, 200, -fy, 11, 11, 20, 12, [0.75, 0.68, 0.4]); f.cyl(fx, 240, -fy, 1.5, 0.3, 27, 6, c); const R = T.rng(5); for (let i = 0; i < 26; i++) f.box(kx + (R() - 0.5) * 900, 0, -(ky + (R() - 0.5) * 900), 30 + R() * 26, i ? 70 + R() * 180 : 385, 30 + R() * 26, R(), [0.5, 0.56, 0.64]); sp.dispose(); add(f, std({ roughness: 0.5, metalness: 0.2 }), { cast: false, recv: false }) }
  // ------------------------------------------------ barriers, fences, hedges, signs
  const jer = new Buf(), fen = new Buf(), hed = new Buf(), steel = new Buf()
  L.jersey.forEach(([x, y, a, l], i) => { const c = Math.cos(a), s = Math.sin(a), pr = [[-0.3, 0], [0.3, 0], [0.3, 0.1], [0.14, 0.36], [0.1, 0.86], [-0.1, 0.86], [-0.14, 0.36], [-0.3, 0.1]], h = l / 2 - 0.02, red = i % 2 ? [0.92, 0.9, 0.86] : [0.84, 0.82, 0.78], P = (t, q) => [x + c * t - s * q[0], q[1], -(y + s * t + c * q[0])]; for (let k = 1; k < 8; k++) { const p = pr[k], q = pr[(k + 1) % 8], nx = q[1] - p[1], ny = -(q[0] - p[0]), m = Math.hypot(nx, ny) || 1; jer.quad(P(h, p), P(-h, p), P(-h, q), P(h, q), [(-s * nx) / m, ny / m, (-c * nx) / m], [0, 0, l / 2, 0.4], red) } for (const e of [1, -1]) { const n = [c * e, 0, -s * e], v = jer.count; pr.forEach(q => jer.v(...P(h * e, q), ...n, 0, 0, ...red)); for (let k = 1; k < 7; k++) e > 0 ? jer.tri(v, v + k, v + k + 1) : jer.tri(v, v + k + 1, v + k) } })
  for (const [x, y, a, l] of L.fence) { fen.box(x, 0.1, -y, l, 2.2, 0.06, a, [0.86, 0.87, 0.87], 1); steel.box(x - Math.cos(a) * l / 2, 0.1, -(y - Math.sin(a) * l / 2), 0.08, 2.3, 0.1, a, [0.5, 0.5, 0.5]) }
  for (const q of L.hedge) { flat(hed, [q], 0.52, 1); const p = pts(q[0]); if (area(p) < 0) p.reverse(); let d = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], l = a.distanceTo(b); if (l < 0.03) continue; hed.quad([a.x, KERB, -a.y], [b.x, KERB, -b.y], [b.x, 0.52, -b.y], [a.x, 0.52, -a.y], [(b.y - a.y) / l, 0, (b.x - a.x) / l], [d, 0, d + l, 0.4], 0.8); d += l } }
  const leafT = T.leaves(1), leafM = std({ ...leafT, roughness: 0.85, normalScale: new V2(1.6, 1.6) }), corr = T.tex(T.paint(64, (o, i, x) => { const v = 190 + Math.sin((x / 64) * 25.13) * 42; o[0] = v; o[1] = v * 1.01; o[2] = v }), { srgb: true })
  add(jer, conc); add(fen, std({ map: corr, roughness: 0.55, metalness: 0.2 })); add(hed, leafM)
  const signs = []
  for (const [x, y, a, w, k] of L.signs) { const ry = a - Math.PI / 2, c = Math.cos(a), s = Math.sin(a), off = w / 2 + 1.1, px = x + s * off, py = y - c * off; steel.cyl(px, 0, -py, 0.2, 0.16, 7.6, 10, [0.62, 0.64, 0.66]); steel.box(x + s * (off / 2 - 1.2), 7.05, -(y - c * (off / 2 - 1.2)), 0.16, 0.18, off + 3.4, a, [0.62, 0.64, 0.66]); const m = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 3.6), new THREE.MeshStandardMaterial({ map: T.roadSign(k), roughness: 0.5 })); m.position.set(x - c * 0.2, 7.2, -(y - s * 0.2)); m.rotation.y = ry; m.castShadow = true; m.updateMatrixWorld(); scene.add(m); signs.push(m); steel.box(x, 5.4, -y, 0.1, 3.6, 9.6, a, [0.55, 0.56, 0.57]) }
  // traffic lights beside the crossings
  const lamps3 = new Buf(); for (const [x, y, a, w] of L.zebra) { const c = Math.cos(a), s = Math.sin(a), o = w / 2 + 0.9, px = x + c * 1 - s * o, py = y + s * 1 + c * o; steel.cyl(px, 0, -py, 0.09, 0.07, 3.4, 8, [0.2, 0.2, 0.21]); steel.box(px, 3.4, -py, 0.3, 0.95, 0.3, a, [0.08, 0.08, 0.09]); [[0.9, 0.08, 0.05], [0.25, 0.16, 0.02], [0.03, 0.2, 0.1]].forEach((q, i) => lamps3.box(px + c * 0.16, 4.1 - i * 0.29, -(py + s * 0.16), 0.03, 0.2, 0.2, a, q)) }
  add(steel, std({ roughness: 0.45, metalness: 0.55 })); add(lamps3, new THREE.MeshBasicMaterial({ vertexColors: true }), { cast: false, recv: false })

  // ------------------------------------------------ things drawn many times: only the ones ahead of the camera, closest in most detail
  const pools = [], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), col = new THREE.Color()
  function pool(items, lods, { far = 900, cast = true, colors = null } = {}) { // lods: [{parts:[[geo,mat]], max}]
    const mats = new Float32Array(items.length * 16); const compose = i => { const it = items[i]; M4.compose(v3.set(it.x, it.y || 0, it.z), Q.setFromAxisAngle(UP, it.a || 0), s3.set(it.s || 1, it.sy || it.s || 1, it.s || 1)).toArray(mats, i * 16) }; items.forEach((_, i) => compose(i))
    const ls = lods.map(l => ({ ...l, n: 0, meshes: l.parts.map(([g, m]) => { const k = new THREE.InstancedMesh(g, m, items.length); k.frustumCulled = false; k.castShadow = cast; k.receiveShadow = true; k.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (colors) { k.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(items.length * 3), 3); k.instanceColor.setUsage(THREE.DynamicDrawUsage) } k.count = 0; scene.add(k); return k }) }))
    const p = { items, ls, far, compose, all() { ls.forEach((l, j) => l.meshes.forEach(m => { m.count = j === 0 ? items.length : 0; if (!j) { m.instanceMatrix.array.set(mats); m.instanceMatrix.needsUpdate = true } })) },
      update(cam, dx, dz) { for (const l of ls) l.n = 0; for (let i = 0; i < items.length; i++) { const it = items[i], X = it.x - cam.x, Z = it.z - cam.z, d = Math.hypot(X, Z); if (d > far || (d > 14 && X * dx + Z * dz < d * 0.42)) continue; let k = 0; while (k < ls.length - 1 && d > ls[k].max) k++; const l = ls[k], n = l.n++; for (const m of l.meshes) { const a = m.instanceMatrix.array, s = i * 16, t = n * 16; for (let q = 0; q < 16; q++) a[t + q] = mats[s + q]; if (colors) { col.fromArray(it.c); col.toArray(m.instanceColor.array, n * 3) } } } for (const l of ls) for (const m of l.meshes) { m.count = l.n; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, l.n * 16); m.instanceMatrix.needsUpdate = true; if (colors) { m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, l.n * 3); m.instanceColor.needsUpdate = true } } } }
    pools.push(p); return p
  }
  const Rt = T.rng(77), barkM = std({ ...T.bark(), roughness: 0.95 }), trunkM = std({ ...T.treeBark(), roughness: 0.95 }), cardT = T.leafCard(), cardM = new THREE.MeshStandardMaterial({ map: cardT, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.85 }), frondM = new THREE.MeshStandardMaterial({ map: T.frond(), alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.8 })
  // trimmed round street trees, like the ones in the photos of Olaya
  const crown = (det, cards) => { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position, b = new Buf(), idx = []; for (let i = 0; i < p.count; i++) { v3.fromBufferAttribute(p, i); const k = 1 + 0.07 * Math.sin(v3.x * 5.1 + v3.z * 3) + 0.06 * Math.sin(v3.y * 6 + v3.x * 4.4); const X = v3.x * 1.62 * k, Y = Math.max(-0.78, Math.min(0.86, v3.y * 1.12)) * 1.25 * k, Z = v3.z * 1.62 * k, n = v3.clone().set(v3.x, v3.y * 1.3, v3.z).normalize(), sh = 0.7 + 0.42 * Math.min(1, (v3.y + 1) * 0.8); idx.push(b.v(X, 3.35 + Y, Z, n.x, n.y, n.z, Math.atan2(v3.z, v3.x) * 1.4, Y * 0.8, sh)) } for (let i = 0; i < idx.length; i += 3) b.tri(idx[i], idx[i + 1], idx[i + 2]); const cb = new Buf(), R = T.rng(5); for (let k = 0; k < cards; k++) { const a = R() * 6.28, y = R() * 2 - 1, r = Math.sqrt(1 - y * y), n = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), t = new THREE.Vector3(-n.z, 0, n.x).normalize().applyAxisAngle(n, R() * 6.28), u = n.clone().cross(t), c = new THREE.Vector3(n.x * 1.58, 3.35 + Math.max(-0.78, Math.min(0.86, n.y * 1.12)) * 1.22, n.z * 1.58), e = 0.42 + R() * 0.26, q = (i, j) => c.clone().addScaledVector(t, i * e).addScaledVector(u, j * e).addScaledVector(n, 0.12 * i * j).toArray(); cb.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1), n.toArray(), [0, 0, 1, 1]) } return [b.geo(), cb.geo()] }
  const trunk = h => { const b = new Buf(); b.cyl(0, 0, 0, 0.13, 0.1, h, 7, 0.9, false); for (const a of [0.5, 2.6, 4.7]) { const s = b.count; for (let i = 0; i <= 5; i++) { const q = (i / 5) * 6.28; for (const [y, o, r] of [[h - 0.5, 0, 0.075], [h + 0.9, 0.75, 0.05]]) b.v(Math.cos(a) * o + Math.cos(q) * r, y, Math.sin(a) * o + Math.sin(q) * r, Math.cos(q), 0, Math.sin(q), i / 5, y, 0.85) } for (let i = 0; i < 5; i++) b.i.push(s + 2 * i, s + 2 * i + 1, s + 2 * i + 2, s + 2 * i + 1, s + 2 * i + 3, s + 2 * i + 2) } return b.geo() }
  const [c0, k0] = crown(3, 190), [c1, k1] = crown(2, 60), [c2] = crown(1, 0), tk = trunk(2.35)
  pool(L.trees.map(([x, y]) => ({ x, z: -y, y: KERB, a: Rt() * 6.28, s: 0.86 + Rt() * 0.3 })), [{ parts: [[c0, leafM], [k0, cardM], [tk, trunkM]], max: 45 }, { parts: [[c1, leafM], [k1, cardM], [tk, trunkM]], max: 130 }, { parts: [[c2, leafM], [tk, trunkM]], max: 1e9 }], { far: 700 })
  const palm = (nf, seg) => { const t = new Buf(), f = new Buf(), R = T.rng(8), H = 6.6; for (let i = 0; i < 5; i++) { const y = (H * i) / 5; t.cyl(0, y, 0, 0.25 - i * 0.012, 0.235 - i * 0.012, H / 5, 9, 0.95, false) } t.cyl(0, H - 0.5, 0, 0.24, 0.42, 0.75, 9, [0.75, 0.62, 0.42], true); for (let k = 0; k < nf; k++) { const a = k * 2.39996, up = 1 - k / nf, l = 2.7 + R() * 0.7, e0 = 0.15 + up * 1.15, ca = Math.cos(a), sa = Math.sin(a), droop = 1.5 + (1 - up) * 1.1; let r = 0.15, y = H + 0.2, e = e0; const s = f.count; for (let i = 0; i <= seg; i++) { const w = 0.62, tw = 0.35, ny = Math.cos(e), nr = -Math.sin(e), sh = 0.62 + 0.38 * (i / seg); for (const q of [-1, 0, 1]) f.v(ca * r - sa * q * w, y - Math.abs(q) * tw * 0.8, sa * r + ca * q * w, ca * nr - sa * q * 0.4, ny, sa * nr + ca * q * 0.4, i / seg, 0.5 + q * 0.5, sh); r += Math.cos(e) * (l / seg); y += Math.sin(e) * (l / seg); e -= droop / seg } for (let i = 0; i < seg; i++) for (const q of [0, 1]) { const b = s + i * 3 + q; f.i.push(b, b + 1, b + 3, b + 1, b + 4, b + 3) } } return [t.geo(), f.geo()] }
  frondM.vertexColors = true; const [pt, pf] = palm(34, 5), [, pf1] = palm(22, 3)
  pool(L.palms.map(([x, y]) => ({ x, z: -y, y: KERB, a: Rt() * 6.28, s: 0.92 + Rt() * 0.3, sy: 0.85 + Rt() * 0.4 })), [{ parts: [[pt, barkM], [pf, frondM]], max: 90 }, { parts: [[pt, barkM], [pf1, frondM]], max: 1e9 }], { far: 700 })
  const steelM = std({ roughness: 0.45, metalness: 0.5 }), lamp = (two, H) => { const b = new Buf(), c = [0.6, 0.62, 0.64]; b.cyl(0, 0, 0, 0.17, 0.17, 0.5, 8, c); b.cyl(0, 0.5, 0, 0.11, 0.06, H - 0.5, 8, c); for (const s of two ? [1, -1] : [1]) { b.box(0, H - 0.1, s * 1.15, 0.07, 0.07, 2.3, 0, c); b.box(0, H - 0.12, s * 2.5, 0.3, 0.12, 0.8, 0, [0.42, 0.44, 0.46]); b.box(0, H - 0.135, s * 2.5, 0.24, 0.015, 0.66, 0, [1.4, 1.36, 1.2]) } return b.geo() }
  for (const k of [2, 1, 0]) pool(L.lamps.filter(q => q[3] === k).map(([x, y, a]) => ({ x, z: -y, y: KERB, a: k === 2 ? a : a + Math.PI })), [{ parts: [[lamp(k === 2, k ? 11.5 : 7), steelM]], max: 1e9 }], { far: 800 })
  return { add, pool, pools, std, conc, steelM, signs, update(cam, dx, dz) { for (const p of pools) p.update(cam, dx, dz) } }
}

// ---------------------------------------------------------------- sky
export function skyMaterial(sun) {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: { sun: { value: sun }, disc: { value: 1 }, gnd: { value: 0 } }, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; uniform float disc, gnd;
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fb(vec2 p){ mat2 m = mat2(0.8, 0.6, -0.6, 0.8); float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p = m * p * 2.07 + 5.3; a *= 0.5; } return s; }
      void main(){ vec3 v = normalize(d); float y = max(v.y, 0.0), s = max(dot(v, sun), 0.0);
        vec3 c = mix(vec3(0.70, 0.655, 0.60), vec3(0.42, 0.54, 0.70), smoothstep(0.0, 0.20, y)); c = mix(c, vec3(0.155, 0.275, 0.50), smoothstep(0.10, 0.85, y));
        vec2 q = v.xz / (v.y + 0.16); float cl = smoothstep(0.50, 0.86, fb(q * vec2(0.7, 1.7) + 14.0)) * smoothstep(0.03, 0.30, y); c = mix(c, vec3(0.86, 0.85, 0.84), cl * 0.42);
        c += vec3(1.0, 0.80, 0.55) * (pow(s, 6.0) * 0.20 + pow(s, 60.0) * 0.45) * (0.5 + 0.5 * disc) + vec3(1.0, 0.93, 0.8) * smoothstep(0.99975, 0.99992, s) * 14.0 * disc;
        if (gnd > 0.5) c = mix(c, vec3(0.30, 0.265, 0.22), smoothstep(0.0, -0.05, v.y)); else c = mix(c, vec3(0.70, 0.655, 0.60), smoothstep(0.0, -0.02, v.y));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })
}
