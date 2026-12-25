// Al Rajhi Bank Tower, 205 m: four solid sand-pink corner piers (each two slabs of different height), a recessed dark glass core, a folded white canopy.
// Road on the -y side, 34 m away. No logo. Checked Dec 2026 with photos king_fahd_road/06.jpg (April 2025) and 04.jpg (dusk, Sept 2026): outline, share of glass (0.4 of the width),
// glass top 15 m below the piers and stone colour fit; more warm windows in the glass strip and only faint blue bars (they are not seen in 2026) at night. Foot and canopy: older photo.
import * as M from './_mid.js'
const { lin, lerp, face, walls, lid, slab, cube, rect, box4, nrm } = M
const H = 205, X = 29.5, Y = 28.45, CORE = 189.5, WHITE = lin('#eceae4'), DARK = lin('#1a2130'), ROOF = lin('#8d7f70')
const inn = y => 12.4 - 3 * (1 - y / H) ** 2 // the piers spread towards the middle near the ground
function pier(s, sx, sy, lod) {
  const rows = lod ? [0, 60, H] : [0, 15, 30, 50, 75, 100, 130, 165, H], part = (f, top, cap) => { const R = rows.filter(y => y < top).concat(top); for (let j = 0; j + 1 < R.length; j++) { const a = M.ccw(f(R[j])), c = M.ccw(f(R[j + 1])); let u = 0; for (let i = 0; i < 4; i++) { const p = a[i], q = a[(i + 1) % 4], r = c[(i + 1) % 4], t = c[i], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [(q[1] - p[1]) / L, 0, (q[0] - p[0]) / L]; face(s, [[p[0], R[j], -p[1]], [q[0], R[j], -q[1]], [r[0], R[j + 1], -r[1]], [t[0], R[j + 1], -t[1]]], n, [[u, R[j]], [u + L, R[j]], [u + L, R[j + 1]], [u, R[j + 1]]]); u += L } } lid(s, f(top), top, true, cap) }
  const o = (x0, x1, y0, y1) => box4(Math.min(sx * x0, sx * x1), Math.max(sx * x0, sx * x1), Math.min(sy * y0, sy * y1), Math.max(sy * y0, sy * y1))
  if (lod) return part(y => o(inn(y), X, inn(y), Y), H - 1, 0.55)
  part(y => o(inn(y), X, Y - 9.6, Y), H, 0.55); part(y => o(inn(y) + 0.2, X - 1.1, inn(y), Y - 10.3), H - 3, 0.55)
}
export default {
  id: 'al_rajhi_bank', name_ar: 'برج مصرف الراجحي', name_en: 'Al Rajhi Bank Tower', lat: 24.75012, lon: 46.65354, height: H, rot: -1.1442, replaces: [1318599960],
  sources: ['https://www.openstreetmap.org/way/1318599960', 'https://skyscrapercenter.com/building/al-rajhi-bank-tower/881', 'https://commons.wikimedia.org/wiki/File:KAFD_20230411_114620_%28cropped%29.jpg'],
  footprint: rect(2 * X, 2 * Y),
  materials: () => ({
    al_rajhi_bank_stone: M.cladding({ color: '#cfae8b', size: [4.4, 1.05], joint: 0.2, vary: 0.06, rough: 0.82, metal: 0, env: 1, glow: 0.05, glowColor: '#ffd9a8' }),
    al_rajhi_bank_glass: M.curtain({ bay: 1.6, floor: 5.1, glass: '#1c2740', spandrelColor: '#141b2b', frame: '#ffffff', mullion: 0.02, transom: 0.03, spandrel: 1.1, vary: 0.1, lit: 0.3, glow: 0.9, litColor: '#ffdca6', seed: 21, rough: 0.16, env: 1.1 }),
    al_rajhi_bank_trim: M.kit.solid({ color: '#ffffff', rough: 0.55 }), al_rajhi_bank_blue: M.kit.solid({ color: '#1d2940', rough: 0.3, metal: 0.5, glow: 0.45, glowColor: '#1b56ff' }), al_rajhi_bank_lamps: M.kit.solid({ color: '#efeade', glow: 2.6, glowColor: '#ffe6c0' }),
  }),
  build(b, lod) {
    const s = b('al_rajhi_bank_stone'), g = b('al_rajhi_bank_glass'), core = rect(2 * X - 8, 2 * Y - 8)
    for (const x of [1, -1]) for (const y of [1, -1]) pier(s, x, y, lod)
    walls(g, core, 0, CORE); lid(g, core, CORE, true, ROOF); if (lod) { walls(g, M.grow(rect(2 * X, 2 * Y), 5), 5.6, 7.4, { flat: true, col: 0.8 }); lid(g, M.grow(rect(2 * X, 2 * Y), 5), 7.4, true, 0.8); return }
    const t = b('al_rajhi_bank_trim'), l = b('al_rajhi_bank_blue'), w = b('al_rajhi_bank_lamps')
    // white beam and posts along the top of the glass, plant behind it
    for (const [d, a, L] of [[Y - 3.9, 0, 0], [Y - 3.9, Math.PI, 0], [X - 3.9, Math.PI / 2, 1], [X - 3.9, -Math.PI / 2, 1]]) { const c = Math.cos(a), q = Math.sin(a), P = (u, v) => [u * c - v * q, u * q + v * c]; const at = (u, v, h, su, sh, sv, col, buf = t) => { const p = P(u, v); cube(buf, p[0], p[1], h, su, sh, sv, col, a) }
      at(0, d, CORE + 2.1, 24.4, 0.7, 0.9, WHITE); for (let i = -4; i <= 4; i++) at(i * 2.95, d, CORE, 0.35, 2.1, 0.35, WHITE); at(0, d + 0.1, CORE - 0.4, 24.4, 0.5, 0.7, WHITE)
      for (let k = 1; k < 13; k++) { const h = 15.3 * k - 0.5; at(0, d + 0.06, h, 2 * inn(h) - 0.6, 0.45, 0.3, 1, l) } // blue light bars seen in the 2018 photo
      // folded canopy: ridges and valleys that alternate all round the foot
      const half = (L ? Y : X) + 6, D = L ? X : Y, n = Math.round((2 * half) / 4.4), z = i => { const u = lerp(-half, half, i / n), up = i % 2; return [[u, D - 1.2, up ? 9.2 : 6.6], [u * 1.0 + 0, D + 6.4, up ? 7.6 : 4.9]] }, v3 = ([u, v, h]) => { const p = P(u, v); return [p[0], h, -p[1]] }
      for (let i = 0; i < n; i++) { const [a0, a1] = z(i), [b0, b1] = z(i + 1), Q = [a0, b0, b1, a1].map(v3), e = Q[1].map((v, k) => v - Q[0][k]), f = Q[3].map((v, k) => v - Q[0][k]); let m = nrm([e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]); if (m[1] < 0) m = m.map(v => -v); face(t, Q, m, null, WHITE); face(t, Q.map(p => [p[0], p[1] - 0.22, p[2]]), m.map(v => -v), null, WHITE.map(v => v * 0.8)); if (i % 4 === 0 && i) { const k = z(i), f0 = v3([k[1][0], D + 5, 0]); M.bar(t, f0, v3([k[1][0] - 1.6, D + 4.4, 6]), 0.32, 0.32, WHITE); M.bar(t, f0, v3([k[1][0] + 1.6, D + 4.4, 6]), 0.32, 0.32, WHITE) } if (i % 4 === 2) { const p = P(z(i)[0][0], D + 3); cube(w, p[0], p[1], 5.3, 0.5, 0.12, 0.5) } }
      // entrance between the piers
      at(0, d + 0.4, 0, 18, 0.5, 5, lin('#a89f92')); for (let i = -4; i <= 4; i++) at(i * 2.1, d + 0.25, 0, 0.18, 6.4, 0.5, WHITE); at(0, d + 0.2, 6.4, 18.8, 0.5, 0.8, WHITE); at(0, d + 0.25, 6.2, 17.5, 0.18, 0.3, 1, w)
    }
    slab(t, rect(22, 20), CORE, CORE + 6, DARK.map(v => v * 3)); slab(t, rect(9, 24, 2, 0), CORE + 6, CORE + 9, DARK.map(v => v * 4))
    walls(t, M.grow(rect(2 * X, 2 * Y), 0.35), 0, 1.4, { flat: true, col: lin('#8f7a63'), skip: () => false })
  },
}
