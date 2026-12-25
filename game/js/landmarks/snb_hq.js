// Saudi National Bank HQ, KAFD: a broad glass block covered in glass pyramids, a crown of folded triangles, a thin eye-shaped roof plate and a
// needle to 231 m. Proportions measured on photos/07_highway/03 (body 150 m, crown 164 m, plate 170 m); the outline is the map outline.
// Checked Dec 2026 with kafd/04 (April 2023), kafd/01 (April 2025) and a recent satellite view: outline, crown, plate and needle fit; glass and crown were too pale and beige, now blue grey.
// Published: 231 m to the tip. Guess: lobby, exact length of the plate, night light.
import * as K from './_kafd.js'
const kit = typeof document === 'undefined' ? null : await import('./kit.js')
const R0 = [[-49.3, -11.1], [-0.3, -32.9], [48.7, 4.7], [56.5, 22.4], [-4.4, 22.4], [-47.4, 10.8]], HB = 150, HC = 162, ST = 4.2
export default {
  id: 'snb_hq', name_ar: 'برج البنك الأهلي السعودي', name_en: 'Saudi National Bank HQ', lat: 24.76252, lon: 46.64213, height: 231.2, rot: 0, replaces: [1220645873],
  sources: ['https://www.openstreetmap.org/way/1220645873', 'https://www.burohappold.com/projects/samba-bank-hq/', 'https://commons.wikimedia.org/wiki/File:KAFD_20230411_114853.jpg'], footprint: R0,
  materials: () => ({
    snb_hq_studs: K.skin({ w: 24, h: 33.6, n: 1024, glow: 0.95, env: 1.6, seed: 12, base: { c: '#5e7688', r: 0.15, m: 0.8 } }, (p, R) => { // one glass pyramid per 3 x 4.2 m
      for (let j = 0; j < 8; j++) { let run = R() < 0.15; for (let i = 0; i < 8; i++) { const x = i * 3, y = j * ST, c = [x + 1.5, y + 2.0], k = 0.92 + R() * 0.16, Q = [[x + 0.12, y + 0.12], [x + 2.88, y + 0.12], [x + 2.88, y + ST - 0.12], [x + 0.12, y + ST - 0.12]]; if (R() < 0.4) run = R() < 0.13
        const e = run ? '#ffe4b8' : null, f = (a, d, s) => p.poly([Q[a], Q[d], c], { r: 0.1, m: 0.85, e: e || '#040404', ek: e ? s.q : 1, ...s }); f(0, 1, { c: '#25313b', k, n: [0, -0.62], q: 0.25 }); f(1, 2, { c: '#4c657d', k, n: [0.42, 0], q: 0.6 }); f(2, 3, { c: '#8da6bb', k, n: [0, 0.42], q: 0.35 }); f(3, 0, { c: '#5f7a95', k, n: [-0.42, 0], q: 0.7 })
        for (let q = 0; q < 4; q++) p.line(...Q[q], ...Q[(q + 1) % 4], 0.12, { c: '#7488a0', r: 0.4, m: 0.5, e: null }) } }
    }),
    snb_hq_glass: kit.curtain({ bay: 1.5, floor: 4.2, glass: '#2f3f4c', frame: '#7c8a94', lit: 0.4, glow: 0.8, seed: 41 }), snb_hq_trim: kit.solid({ color: '#76848f', rough: 0.4, metal: 0.4, double: true }), snb_hq_glow: kit.solid({ color: '#c9ced0', rough: 0.4, glow: 1.5, glowColor: '#ffe9c8' }),
  }),
  build(b, lod) {
    const far = lod === 1, g = b('snb_hq_studs'), d = far ? g : b('snb_hq_glass'), t = far ? g : b('snb_hq_trim'), n = R0.length, h0 = far ? 0 : 12.6, body = K.grow(R0, -0.6)
    // each side is a flat panel that stops short of the corners; dark zigzag glass fills the corners
    for (let i = 0; i < n; i++) { const a = body[i], c = body[(i + 1) % n], l = Math.hypot(c[0] - a[0], c[1] - a[1]), e = Math.min(1.8, l / 5), p = K.mix(a, c, e / l), q = K.mix(a, c, 1 - e / l), w = Math.max(1, Math.round((l - 2 * e) / 3)) * 3, o = p
      const f = K.normal([K.at(p, 0), K.at(q, 0), K.at(q, 9)]), out = P => K.add(P, f, 0.5), U = P => [((P[0] - o[0]) * (q[0] - p[0]) + (-P[2] - o[1]) * (q[1] - p[1])) / (l - 2 * e) * (w / (l - 2 * e)), P[1]]
      K.face(g, [out(K.at(p, h0)), out(K.at(q, h0)), out(K.at(q, HB)), out(K.at(p, HB))], 1, { uv: U, tile: [33.6, 3] })
      const z = body[(i + n - 1) % n], lz = Math.hypot(a[0] - z[0], a[1] - z[1]), pz = K.mix(a, z, Math.min(1.8, lz / 5) / lz), corner = [K.at(pz, h0), K.at(p, h0), K.at(p, HB), K.at(pz, HB)]; K.face(d, corner, far ? 0.3 : 0.7, { out: true })
      if (!far) { const r = Math.hypot(...a), u = [a[0] / r, a[1] / r]; for (let y = h0; y < HB - 1; y += ST) { const T = [a[0] + u[0] * 0.9, y + ST / 2, -a[1] - u[1] * 0.9], q4 = [K.at(pz, y), K.at(p, y), K.at(p, y + ST), K.at(pz, y + ST)]; for (let k = 0; k < 4; k++) K.face(k % 2 ? t : d, [q4[k], q4[(k + 1) % 4], T], [0.5, 0.75, 1, 0.75][k], { out: true }) } } }
    // the crown: folded triangles that open outwards, with sharp corners
    const low = K.grow(R0, 0.2), high = K.grow(R0, 5.2), rim = K.grow(R0, -7)
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(R0[j][0] - R0[i][0], R0[j][1] - R0[i][1]), m = Math.max(2, Math.round(l / (far ? 14 : 6.2))), Hc = 2.6
      for (let k = 0; k < m; k++) { const a = K.at(K.mix(low[i], low[j], k / m), HB - 0.5), c = K.at(K.mix(low[i], low[j], (k + 1) / m), HB - 0.5), e = K.at(K.mix(high[i], high[j], k / m), HC + (k === 0 ? Hc : 0)), f = K.at(K.mix(high[i], high[j], (k + 1) / m), HC + (k === m - 1 ? Hc : 0)), v = K.at(K.mix(low[i], low[j], (k + 0.5) / m), HB - 0.5), u = K.at(K.mix(K.mix(low[i], low[j], (k + 0.5) / m), K.mix(high[i], high[j], (k + 0.5) / m), 0.55), HC - 1.5)
        const lit = far ? [0.62, 0.7, 0.76] : 1.15, drk = far ? 0.45 : 0.55; K.face(t, [a, v, e], lit, { out: true }); K.face(t, [v, c, f], lit * 0.9 || K.mul(lit, 0.9), { out: true }); K.face(d, [v, u, e], drk, { out: true }); K.face(d, [v, f, u], drk, { out: true }) }
      K.face(t, [K.at(high[i], HC), K.at(high[j], HC), K.at(rim[j], HC - 3), K.at(rim[i], HC - 3)], far ? 0.5 : 0.6) }
    K.cap(t, rim, HC - 3, 0.5)
    // the plate, an eye shape 74 m long, tilted a little, and the needle. Plate length and place: by eye
    const eye = [], m = far ? 10 : 28; for (let k = 0; k < m; k++) { const a = (k / m) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); eye.push([4 + 39 * c, -3 + 17 * Math.sign(s) * Math.abs(s) ** 1.35]) } const eh = p => 168.5 + p[0] * 0.035, low2 = K.scale(eye, 0.72, [4, -3]), ee = eye.map(eh)
    K.loft(t, low2, 165.8, eye, ee, far ? 0.55 : 0.75); K.loft(t, eye, ee, eye, ee.map(v => v + 0.9), far ? 0.8 : 1); K.cap(t, eye, p => eh(p) + 0.9, far ? 0.8 : 0.95); K.cap(t, low2, 165.8, 0.5, true); t.box(4, HC - 3, 3, 26, 8, 14, 0, 0.55)
    const N = far ? 5 : 12, prof = [[169, 3.4], [173, 1.9], [179, 1.15], [190, 0.75], [231.2, 0.22]]; for (let k = 0; k < 4; k++) { const [y0, a0] = prof[k], [y1, a1] = prof[k + 1]; t.cyl(6, y0, 2, a0, a1, y1 - y0, N, far ? 1 : 1.2, k === 3) }
    if (far) return
    const lob = K.grow(R0, -2); K.loft(d, lob, 0, lob, h0, 1.1); K.cap(t, K.grow(R0, 0.1), h0, 0.85, true); K.ledge(t, body, h0 - 0.7, 1.2, 0.8); K.ledge(b('snb_hq_glow'), K.grow(R0, -1), h0 - 0.95, 0.5, 0.2)
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, l = Math.hypot(R0[j][0] - R0[i][0], R0[j][1] - R0[i][1]), m = Math.max(1, Math.round(l / 9)); for (let k = 0; k < m; k++) { const F = K.at(K.mix(R0[i], R0[j], (k + 0.5) / m), 0); K.strut(t, F, K.at(K.mix(R0[i], R0[j], k / m), h0), 0.7); K.strut(t, F, K.at(K.mix(R0[i], R0[j], (k + 1) / m), h0), 0.7) } } // triangular feet
    const lamp = b('snb_hq_glow'); for (let i = 0; i < n; i++) K.bar(lamp, K.at(low[i], HB - 0.3), K.at(low[(i + 1) % n], HB - 0.3), 0.35, 0.5, K.normal([K.at(low[i], 0), K.at(low[(i + 1) % n], 0), K.at(low[(i + 1) % n], 9)]))
  },
}
