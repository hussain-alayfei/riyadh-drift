// KAFD Conference Centre: a low folded landscape of white pierced triangles over dark glass, with a pair of thin curved masts (50 m, +- 5 m, measured on kafd/04;
// 42 m before). Compared Dec 2026 with kafd/04 (April 2023): outline, folds and pierced skin fit.
// From photos/07_highway/03. The roof (up to 26 m) and its folds are by eye; the outline is the map outline, with fewer points.
import * as K from './_kafd.js'
const kit = typeof document === 'undefined' ? null : await import('./kit.js')
//          x, y, edge height, fold point (index in S), does it stand on the ground
const E = [[76.2, 2.5, 8, 0, 1], [68, 15, 14, 0, 0], [57.6, 45.6, 10, 0, 1], [31, 39.9, 15, 0, 0], [12.7, 31.1, 9, 0, 1], [16.7, 16.2, 14, 1, 0], [11.3, -0.7, 16, 2, 0], [4, -1.7, 16, 2, 0], [-3.9, 16.4, 13, 3, 1], [-23.5, 29.9, 15, 3, 0], [-49.7, 45.6, 9, 4, 1], [-56.7, 23.7, 15, 4, 0], [-76.2, -4.7, 9, 4, 1], [-72.7, -28.1, 14, 4, 0], [-35.9, -28.2, 10, 3, 1], [-9.3, -42.6, 15, 2, 0], [18.8, -35.3, 9, 1, 1], [50.8, -25.3, 14, 1, 0]]
const S = [[46, 14, 25], [32, -8, 20], [8, -20, 26], [-24, -5, 20.5], [-50, 6, 25.5]]
export default {
  id: 'kafd_conference', name_ar: 'مركز مؤتمرات كافد', name_en: 'KAFD Conference Centre', lat: 24.76069, lon: 46.64201, height: 50, rot: 0, replaces: [1220645872],
  sources: ['https://www.openstreetmap.org/way/1220645872', 'https://commons.wikimedia.org/wiki/File:KAFD_20230411_114853.jpg'], footprint: E.map(e => [e[0], e[1]]),
  materials: () => ({
    kafd_conference_lattice: K.skin({ w: 18, h: 18, n: 512, glow: 0.8, env: 0.9, seed: 19, base: { c: '#d8dad6', r: 0.6, m: 0.05 } }, (p, R) => { // irregular holes, bigger and smaller
      for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { if (R() < 0.12) continue; const x = i * 2 + (j % 2) + R() * 0.4, y = j * 2 + R() * 0.4, m = 4 + Math.floor(R() * 3), r = 0.5 + R() * 0.42, a = R() * 6.28, q = []; for (let k = 0; k < m; k++) { const f = a + (k / m) * 6.283 + (R() - 0.5) * 0.5; q.push([x + Math.cos(f) * r * 1.15, y + Math.sin(f) * r]) } p.poly(q, { c: '#5b6263', k: 0.75 + R() * 0.4, r: 0.8, m: 0, n: [0, -0.2], e: '#ffd39a', ek: 0.35 + R() * 0.3 }) }
    }),
    kafd_conference_white: kit.solid({ color: '#dfe1dd', rough: 0.5, double: true }), kafd_conference_glass: kit.curtain({ bay: 2, floor: 5, glass: '#2f3d47', frame: '#697379', spandrel: 0.3, lit: 0.6, glow: 0.9, seed: 121 }),
  }),
  build(b, lod) {
    const far = lod === 1, g = b('kafd_conference_lattice'), w = far ? g : b('kafd_conference_white'), n = E.length, P = i => [E[i % n][0], E[i % n][2], -E[i % n][1]], M = i => [S[i][0], S[i][2], -S[i][1]], T = []
    for (let i = 0; i < n; i++) { const a = P(i), c = P(i + 1), s = E[i][3], t = E[(i + 1) % n][3]; T.push([a, c, M(s)]); if (s !== t) T.push([c, M(t), M(s)]) }
    const facet = (q, k = 1) => { let m = q; if (K.normal(m)[1] < 0) m = [...m].reverse(); const nm = K.normal(m); K.face(g, m, (0.9 + 0.12 * ((Math.abs(m[0][0] * 7 + m[1][2] * 3) | 0) % 2)) * k); if (far) return; for (let i = 0; i < 3; i++) K.strut(w, m[i], m[(i + 1) % 3], 0.75, 0.9); const h = [0, 1, 2].map(i => K.mix(m[i], m[(i + 1) % 3], 0.5)); for (let i = 0; i < 3; i++) K.bar(w, h[i], h[(i + 1) % 3], 0.34, 0.25, nm); K.face(w, [...m].reverse().map(p => [p[0], p[1] - 0.5, p[2]]), 0.42) }
    for (const t of T) facet(t)
    for (let i = 0; i < n; i++) { if (!E[i][4]) continue; const a = P(i), c = [a[0] * 0.99, 0, a[2] * 0.99], l = K.mix(a, P(i + n - 1), 0.62), r = K.mix(a, P(i + 1), 0.62); for (const e of [l, r]) { const f = [a, e, c]; K.face(g, f, 0.85, { out: true }); if (!far) { K.face(w, [...f].map(p => [p[0] * 0.995, p[1], p[2] * 0.995]), 0.5, { out: K.mul(a, 1.4) }); K.strut(w, a, c, 0.8); K.strut(w, e, c, 0.8) } } } // folds that come down to the ground
    for (let i = 0; i < n; i++) { const a = P(i), e = P(i + 1), l = Math.hypot(...K.sub(e, a)); if (l < 9) continue; const c = K.mix(a, e, E[i][4] ? 0.72 : 0.3), G = [c[0] * 0.97, 0, c[2] * 0.97]; K.face(g, [a, e, G], 0.8 + 0.08 * (i % 3), { out: true }); if (!far) { K.strut(w, a, G, 0.7); K.strut(w, e, G, 0.7) } } // pierced triangles down to the ground, dark glass between them
    const ring = K.scale(E.map(e => [e[0], e[1]]), 0.86, [-2, -2]), top = E.map((e, i) => Math.min(e[2], E[(i + 1) % n][2], E[(i + n - 1) % n][2]) + 0.2); K.loft(far ? g : b('kafd_conference_glass'), ring, 0, ring, top, far ? [0.2, 0.25, 0.28] : 1)
    if (!far) for (let i = 0; i < n; i++) if (!E[i][4]) { const a = P(i), f = [a[0] * 0.95, 0, a[2] * 0.95]; K.strut(w, a, f, 0.7) }
    for (const s of [-1, 1]) { const m = far ? 3 : 12, pt = f => [8 + s * (2.6 - 2.3 * Math.sin((f * Math.PI) / 2)), 50 * f, -8 - s * 0.5]; for (let i = 0; i < m; i++) { const a = pt(i / m), c = pt((i + 1) / m), r0 = 1.1 * (1 - i / m) + 0.12, r1 = 1.1 * (1 - (i + 1) / m) + 0.12; for (const [x, z] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const X = -z, Z = x, C = (p, r, u) => [p[0] + (x + X * u) * r, p[1], p[2] + (z + Z * u) * r]; K.face(w, [C(a, r0, -1), C(a, r0, 1), C(c, r1, 1), C(c, r1, -1)], far ? 1.3 : 1, { out: [a[0], a[1], a[2]] }) } } }
  },
}
