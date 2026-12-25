// PIF Tower, KAFD, 385 m. A six-sided crystal: three glass seams (corners 8, 5, 2 of the map outline) and three solid corners (0, 7, 4) that
// push out in turn every 64 m, so the outer shell of slanted fins folds into long diamonds. Shape read from photos/03_kafd/01, 02, 07 and 07_highway/03.
// Checked Dec 2026 with photos_2020s/kafd/01 to 04 and 15 (2023, April 2025): folds measured there at 62, 128, 191, 256 and 319 m; the ridges of every second row, hidden before by a
// wrong normal, now show, so the diamonds close; plant floors as pale belts at 128 and 256 m; night gold as in kafd/09 (Feb 2025).
// Published: 385 m, 80 floors. Measured: outline (map), fold heights. Guess: entrance roofs, lobby.
import * as K from './_kafd.js'
const kit = typeof document === 'undefined' ? null : await import('./kit.js')
const H = 385, N = 6, LV = Array.from({ length: N + 1 }, (_, k) => (k * H) / N), V0 = 344 // V0: where the seams open to the sky
const SOLID = [[19.14, -26.66], [7.44, 26], [-28.88, 4.63]], SEAM = [[30.34, 2.82], [-24.29, 26], [-8.17, -28.9]] // solid corner i, then seam i, going round
const cs = [0.85, 0.89, 0.97, 0.955, 1, 0.925, 0.82], ss = [0.84, 0.93, 0.91, 0.975, 0.955, 0.965, 0.84], gap = [2.6, 4.2, 1.7, 5.2, 1.7, 4.4, 7.6] // size per level; half width of the seam
const solid = (i, k) => SOLID[i].map(v => v * cs[k]), seam = (i, k, side) => { const p = SEAM[i].map(v => v * ss[k]), q = side < 0 ? solid(i, k) : solid((i + 1) % 3, k), l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [p[0] + ((q[0] - p[0]) / l) * gap[k], p[1] + ((q[1] - p[1]) / l) * gap[k]] }
const topS = 380 // the solid corners end a little lower than the seam tips
export default {
  id: 'pif_tower', name_ar: 'برج صندوق الاستثمارات العامة', name_en: 'PIF Tower', lat: 24.76369, lon: 46.64152, height: H, rot: 0, replaces: [1318596527],
  sources: ['https://www.openstreetmap.org/way/1318596527', 'https://www.skyscrapercenter.com/riyadh/capital-market-authority-tower/8774/', 'https://commons.wikimedia.org/wiki/File:KAFD_18.jpg'],
  footprint: [[19.14, -26.66], [30.34, 2.82], [7.44, 26], [-24.29, 26], [-28.88, 4.63], [-8.17, -28.9]],
  materials: () => ({
    // slanted fins and a walkway on every floor in front of dark glass; at night the fins glow gold, some offices are lit
    pif_tower_skin: K.skin({ w: 18, h: 34.2, n: 1024, glow: 1.25, env: 1.5, seed: 4, base: { c: '#2a333b', r: 0.2, m: 0.55 } }, (p, R) => {
      const F = 34.2 / 8
      for (let j = 0; j < 8; j++) {
        const y = j * F, gold = [0.9, 0.55, 0.12, 0.8, 0.08, 0.6, 0.95, 0.1][j]; for (let i = 0; i < 12; i++) { const on = R() < (gold < 0.5 ? 0.45 : 0.1); p.rect(i * 1.5 + 0.04, y + 0.5, 1.42, F - 0.9, { c: '#36434f', k: 0.8 + R() * 0.4, r: 0.14, m: 0.6, n: [(R() - 0.5) * 0.06, (R() - 0.5) * 0.06], e: on ? (R() < 0.7 ? '#ffd9a0' : '#cfe0ff') : '#1a1206', ek: on ? 0.25 + R() * 0.4 : 1 }) }
        for (let i = 0; i < 12; i++) { const x = i * 1.5; p.poly([[x, y + 0.4], [x + 0.32, y + 0.4], [x + 1.22, y + F], [x + 0.9, y + F]], { c: '#80878e', k: 0.92 + R() * 0.12, r: 0.45, m: 0.5, n: [0.3, -0.1], e: '#ffb347', ek: 0.34 * gold }); p.poly([[x + 0.32, y + 0.4], [x + 0.46, y + 0.4], [x + 1.36, y + F], [x + 1.22, y + F]], { c: '#4d4e4e', r: 0.6, m: 0.4, n: [0.5, -0.1], e: '#c97a20', ek: 0.25 * gold }) }
        p.rect(0, y, 18, 0.36, { c: '#888e94', r: 0.5, m: 0.4, n: [0, 0.25], e: '#ffb347', ek: 0.7 * gold }); p.rect(0, y - 0.22, 18, 0.22, { c: '#15181b', r: 0.8, m: 0, n: [0, -0.4], e: '#ffa52e', ek: 0.95 * gold })
      }
    }),
    pif_tower_glass: kit.curtain({ bay: 1.5, floor: 4.275, glass: '#4c6276', frame: '#6f7a83', mullion: 0.06, transom: 0.1, spandrel: 0.9, lit: 0.45, glow: 0.9, seed: 9 }),
    pif_tower_trim: kit.solid({ color: '#9ba1a6', rough: 0.42, metal: 0.35 }),
    pif_tower_glow: kit.solid({ color: '#d8d2c4', glow: 2.6, glowColor: '#ffbe62' }),
  }),
  build(b, lod) {
    const g = b('pif_tower_skin'), far = lod === 1, trim = far ? g : b('pif_tower_trim'), light = far ? [3.4, 3.2, 3.0] : 1, h0 = far ? 0 : 12, h = k => LV[k]
    const wing = (i, side) => { // one face of the shell: from solid corner i to the seam before (side 1) or after it (side -1)
      const j = side < 0 ? i : (i + 2) % 3, C = k => K.at(solid(i, k), k === N ? topS : h(k)), S = k => K.at(seam(j, k, side), h(k)), out = [0, 0, 0]
      for (let k = 0; k < N; k++) {
        let c0 = C(k), s0 = S(k), c1 = C(k + 1), s1 = S(k + 1); const up = k % 2 === 0 // even rows: ridge from the solid corner below to the seam above
        if (k === 0 && h0) { c0 = K.mix(c0, c1, h0 / h(1)); s0 = K.mix(s0, s1, h0 / h(1)) }
        const col = 0.94 + 0.12 * ((k + i) % 2), o = { out: true, tile: [34.2, 1.5] }; let n1, n2; if (up) { n1 = K.face(g, [c0, s0, s1], col, o); n2 = K.face(g, [c0, s1, c1], col * 0.96, o) } else { n1 = K.face(g, [s0, c0, c1], col, o); n2 = K.face(g, [s0, c1, s1], col * 0.96, o) }
        { const m = K.mix(c0, s1, 0.5), w = n => (n[0] * m[0] + n[2] * m[2] < 0 ? n.map(v => -v) : n); n1 = w(n1); n2 = w(n2) } const nm = K.unit(K.add(n1, n2)); if (k < N - 1) K.bar(trim, up ? c0 : s0, up ? s1 : c1, far ? 1.3 : 0.95, 0.5, nm, light, far && 'flat'); if (k > 0) K.bar(trim, s0, c0, far ? 0.8 : 0.55, 0.45, nm, light, far && 'flat') // ridges of the diamonds
        K.bar(trim, s0, s1, far ? 1.5 : 1.25, 0.7, nm, light, far && 'flat'); if (!far) K.bar(trim, c0, c1, 0.5, 0.4, nm)
        if (!far) for (let f = Math.ceil(c0[1] / 4.275); f * 4.275 < c1[1] - 0.6; f++) { const y = f * 4.275, P = (a, e) => K.mix(a, e, Math.min(1, (y - a[1]) / (e[1] - a[1]))), A = P(c0, c1), B = P(s0, s1), D = up ? P(c0, s1) : P(s0, c1); for (const [q, r, n] of up ? [[B, D, n1], [D, A, n2]] : [[A, D, n1], [D, B, n2]]) shelf(q, r, n) }
      }
      for (const k of [2, 4]) for (const [q, r] of [[k - 1, -1], [k, 1]]) { // plant floors at the folds: a pale brown belt between two bars
        const t = 3.4 / h(1), P = f => (r < 0 ? K.mix(f(q), f(q + 1), 1 - t) : K.mix(f(q), f(q + 1), t)), A = [C(k), S(k), P(S), P(C)], c = K.mix(A[0], A[2], 0.5), n = K.unit([c[0], 0, c[2]]), O = A.map(v => K.add(v, n, 0.55)); K.face(trim, O, far ? [1.5, 1.3, 1.1] : [0.34, 0.29, 0.24], { out: true }); if (far) continue
        K.bar(trim, O[3], O[2], 0.8, 0.5, n, 1.02); for (let u = 1; u < 14; u++) K.bar(trim, K.mix(O[0], O[1], u / 14), K.mix(O[3], O[2], u / 14), 0.5, 0.35, n, [0.72, 0.62, 0.52], 'flat')
      }
      const e = 1.6, a0 = K.mix(C(5), C(6), 0.4), b0 = K.mix(S(5), S(6), 0.36), inn = p => { const q = Math.hypot(p[0], p[2]); return [p[0] * (1 - e / q), p[1], p[2] * (1 - e / q)] } // the open crown: inside of the shell and its rim
      K.face(g, [inn(a0), inn(b0), inn(S(N)), inn(C(N))], 0.55, { out: K.mix(a0, C(N), 0.5).map((v, q) => (q === 1 ? v : v * 3)) }); const rim = far ? g : b('pif_tower_glow'); K.face(rim, [C(N), S(N), inn(S(N)), inn(C(N))], far ? 2.6 : 1, { out: [0, 0, 0] })
      K.face(g, [S(N), K.mix(S(5), S(6), 0.36), inn(K.mix(S(5), S(6), 0.36)), inn(S(N))], 0.7, { out: K.at(solid(i, 6), 365) })
    }
    const shelf = (a, c, n) => { if (Math.hypot(...K.sub(a, c)) < 0.8) return; const d = K.unit([n[0], 0, n[2]]), A = K.add(a, d, 0.75), C = K.add(c, d, 0.75), T = [0, 0.3, 0], o = K.add(K.mix(a, c, 0.5), d, -3); K.face(trim, [A, C, K.add(C, T), K.add(A, T)], 0.8, { out: o }); K.face(trim, [a, c, C, A], 0.42, { out: K.add(o, [0, 5, 0]) }); K.face(trim, [K.add(a, T), K.add(c, T), K.add(C, T), K.add(A, T)], 0.75, { out: K.add(o, [0, -5, 0]) }) }
    for (let i = 0; i < 3; i++) { wing(i, 1); wing(i, -1) }
    const s = far ? g : b('pif_tower_glass'), sc = far ? [1.05, 1.25, 1.45] : 1, deep = (i, k, side) => { const p = seam(i, k, side), q = SEAM[i], l = Math.hypot(...q), d = far ? 1.4 : 2.6; return [p[0] - (q[0] / l) * d, p[1] - (q[1] / l) * d] }
    for (let i = 0; i < 3; i++) for (let k = 0; k < N; k++) { // the recessed glass seams, open as a V at the top
      const A = K.at(deep(i, k, -1), h(k)), B = K.at(deep(i, k, 1), h(k)), C = K.at(deep(i, k + 1, 1), h(k + 1)), D = K.at(deep(i, k + 1, -1), h(k + 1)), S = [K.at(seam(i, k, -1), h(k)), K.at(seam(i, k, 1), h(k)), K.at(seam(i, k + 1, 1), h(k + 1)), K.at(seam(i, k + 1, -1), h(k + 1))]
      if (k < N - 1) K.face(s, [A, B, C, D], sc, { out: true, tile: [34.2, 1.5] }); else { const m = K.mix(A, B, 0.5), v = K.mix(m, K.mix(C, D, 0.5), (V0 - h(5)) / (H - h(5))); K.face(s, [A, B, v], sc, { out: true }); K.face(s, [A, v, D], sc, { out: true }); K.face(s, [B, C, v], sc, { out: true }) }
      if (!far) { K.face(trim, [S[0], A, D, S[3]], 0.5, { out: K.at(solid(i, k), h(k)) }); K.face(trim, [B, S[1], S[2], C], 0.5, { out: K.at(solid((i + 1) % 3, k), h(k)) }) }
    }
    const ringAt = (y, z) => { const k = Math.min(N - 1, Math.floor(y / h(1))), t = y / h(1) - k, r = []; for (let i = 0; i < 3; i++) for (const f of [q => solid(i, q), q => seam(i, q, -1), q => seam(i, q, 1)]) r.push(K.mix(f(k), f(k + 1), t)); return z ? K.grow(r, z) : r }
    K.cap(g, ringAt(354, -2), 354, 0.6); if (far) return
    const roof = ringAt(354, -9); K.loft(trim, roof, 354, roof, 366, 0.55); K.cap(trim, roof, 366, 0.6) // plant room between the points
    const base = ringAt(12, -3.2), skirt = ringAt(12, 0); K.loft(s, base, 0, base, 12, 1.15); K.cap(trim, skirt, 12, 0.75, true) // glass lobby set back under the shell
    K.ledge(b('pif_tower_trim'), ringAt(12, 0), 11.2, 1.1, 0.9); for (let i = 0; i < 3; i++) { K.strut(trim, K.at(solid(i, 0), 0), K.at(K.mix(solid(i, 0), solid(i, 1), 0.19), 12), 1.6); for (const side of [-1, 1]) { const S0 = K.at(seam(i, 0, side), 0), S1 = K.at(K.mix(seam(i, 0, side), seam(i, 1, side), 0.19), 12); K.strut(trim, S0, S1, 1.3); const C = side < 0 ? solid(i, 0) : solid((i + 1) % 3, 0); for (const t of [0.35, 0.7]) { const q = K.mix(seam(i, 0, side), C, t); K.strut(trim, K.at(q, 0), K.at(q, 12), 0.7) } } // columns
      const p = SEAM[i].map(v => v * 0.84), l = Math.hypot(...p), d = [p[0] / l, p[1] / l], f = [-d[1], d[0]], O = (u, v) => [p[0] + d[0] * u + f[0] * v, p[1] + d[1] * u + f[1] * v], can = [O(-1, -9), O(7, -7), O(7, 7), O(-1, 9)]; K.cap(trim, can, 5.6); K.cap(b('pif_tower_glow'), can, 5.2, 1, true); K.loft(trim, can, 5.2, can, 5.6); for (const v of [-6, 6]) K.strut(trim, K.at(O(6, v), 0), K.at(O(6, v), 5.2), 0.35) } // entrance roof at each seam
    const lamp = b('pif_tower_glow'); for (let i = 0; i < 3; i++) for (const k of [2, 4, 5]) for (const side of [-1, 1]) { const q = seam(i, k, side), l = Math.hypot(...q); lamp.box(q[0] * (1 + 0.9 / l), h(k) - 0.5, -q[1] * (1 + 0.9 / l), 0.9, 1, 0.9) }
  },
}
