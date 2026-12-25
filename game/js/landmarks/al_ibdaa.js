// Al Ibdaa tower: two tan end walls with an upright western edge and a curved eastern one, sloped top, dark glass between them, three fields of X lattice in each wall.
// Corrected Dec 2026. Place: the tower with the big shadow on way 1300522076 (satellite view 2023), in the middle of its plot; the older note was 70 m off.
// Measured on photo king_fahd_road/10.jpg (Jan 2023, from the Kingdom Centre bridge): top 120 m, western edge 111.5 m, lattice fields 97-69, 63-39.5 and 34-10 m, wall 21 m wide
// at the foot and 13 to 17 m at the top. The sign is left out. Magenta light in the lattice: photo of 2018, photos/02_faisaliah_tahlia/05; not seen in a newer one.
// Guess: masts (up to 131 m), the low block and its glass roof (seen only from above). Road on the +x side.
import { kit, face, beam, bx, loft, lid, rod, over } from './_south.js'
const id = 'al_ibdaa', H = 131, F = 4, BAND = '#1b272d', D = 17, PY = 12.4, SX = 2.3, SZ = 0
const xl = h => -10 + 0.4 * h / 120, xr = h => 11.2 - 7.4 * (h / 120) ** 2.4, TOPL = 111.5, TOPR = 120 // upright edge, curved edge, both ends of the sloped top
export default {
  id, name_ar: 'برج الإبداع الوطني', name_en: 'Al Ibdaa tower', lat: 24.692, lon: 46.68143, height: H, rot: 0.4281, replaces: [1300522076],
  sources: ['https://commons.wikimedia.org/wiki/File:Riyadh_Skyline.jpg', 'https://commons.wikimedia.org/wiki/File:Riyadh%2C_Saudi_Arabia_%282048x1367%29_%2836864830374%29.jpg'],
  footprint: [[24.93, 24.78], [-26.04, 24.78], [-25.85, -24.06], [26.63, -25.02]],
  materials: () => ({
    [id + '_glass']: kit.curtain({ bay: 1.5, floor: F, glass: '#26363f', frame: '#4c5a60', mullion: 0.06, transom: 0.1, spandrel: 0.9, spandrelColor: BAND, vary: 0.18, lit: 0.2, glow: 1, env: 1.5 }),
    [id + '_tan']: kit.solid({ color: '#b89c6c', rough: 0.55, metal: 0.15 }),
    [id + '_lattice']: kit.solid({ color: '#cfc6b8', rough: 0.5, glow: 0.9, glowColor: '#ff3fc0' }),
  }),
  build(b, lod) {
    const g = b(id + '_glass'), L = b(id + '_lattice'), W = lod ? g : b(id + '_tan'), k = lod ? [0.75, 0.5] : undefined, C = (hex, v) => (lod ? over(BAND, hex) : v), tan = C('#b89c6c', 1), f0 = lod ? 0 : PY, V = (x, h, z) => [x + SX, h, z + SZ]
    // rows of the walls: solid, or open between the two edges of a lattice field
    const FIELDS = [[10, 34, -3.8, 4.4, -3.8, 4.4, 2], [39.5, 63, -3.8, 4.4, -3.8, 4.4, 2], [69, 97, -3.8, 3.2, -3.8, -0.3, 3]], hs = [f0, ...FIELDS.flatMap(([y0, y1]) => Array.from({ length: lod ? 2 : 5 }, (_, i) => y0 + (y1 - y0) * i / (lod ? 1 : 4))).filter(y => y > f0), 104, TOPL], n = hs.length - 1
    for (const s of [1, -1]) { const zo = s * D, zi = s * (D - 1.8), o = [0, 0, s], q = (p, c = tan) => face(W, p.map(([x, y]) => V(x, y, zo)), o, k, c)
      for (let i = 0; i < n; i++) { const y = hs[i], y1 = hs[i + 1], m = (y + y1) / 2, f = FIELDS.find(v => m > v[0] && m < v[1])
        if (f) { const A = h => f[2] + (f[4] - f[2]) * (h - f[0]) / (f[1] - f[0]), B = h => f[3] + (f[5] - f[3]) * (h - f[0]) / (f[1] - f[0]); q([[xl(y), y], [A(y), y], [A(y1), y1], [xl(y1), y1]]); q([[B(y), y], [xr(y), y], [xr(y1), y1], [B(y1), y1]]); face(g, [V(A(y), y, zi), V(B(y), y, zi), V(B(y1), y1, zi), V(A(y1), y1, zi)], o); if (!lod) for (const [Q, r] of [[A, 1], [B, -1]]) face(W, [V(Q(y), y, zi), V(Q(y), y, zo), V(Q(y1), y1, zo), V(Q(y1), y1, zi)], [r, 0, 0], undefined, 0.75) } else q([[xl(y), y], [xr(y), y], [xr(y1), y1], [xl(y1), y1]])
        for (const [f, r] of [[xl, -1], [xr, 1]]) face(W, [V(f(y), y, zo), V(f(y), y, zi), V(f(y1), y1, zi), V(f(y1), y1, zo)], [r, 0.1, 0], k, tan) }
      const T = [[xl(TOPL), TOPL], [xr(TOPL), TOPL], [xr(TOPR), TOPR]]; face(W, [...T, T[2]].map(([x, y]) => V(x, y, zo)), o, k, tan); face(W, [...T, T[2]].map(([x, y]) => V(x, y, zi)), [0, 0, -s], k, tan); for (const [i, j, N] of [[1, 2, [1, 0, 0]], [2, 0, [-0.5, 1, 0]]]) { const p = T[i], e = T[j]; face(W, [V(p[0], p[1], zo), V(e[0], e[1], zo), V(e[0], e[1], zi), V(p[0], p[1], zi)], N, k, tan) }
      for (const f of FIELDS) { const A = h => f[2] + (f[4] - f[2]) * (h - f[0]) / (f[1] - f[0]), B = h => f[3] + (f[5] - f[3]) * (h - f[0]) / (f[1] - f[0]); for (let i = 0; i < f[6]; i++) { const y = f[0] + (f[1] - f[0]) * i / f[6], y1 = f[0] + (f[1] - f[0]) * (i + 1) / f[6]; if (y1 <= f0 + 1) continue; for (const [p, e] of [[A(y), B(y1)], [B(y), A(y1)]]) beam(L, V(p, y, s * (D - 0.5)), V(e, y1, s * (D - 0.5)), lod ? 1 : 0.6, 0.5, o); if (!lod && i) beam(L, V(A(y), y, s * (D - 0.5)), V(B(y), y, s * (D - 0.5)), 0.5, 0.4, o) } }
    }
    // dark glass between the end walls, a little set back, with a sloped glass top, plant behind the western parapet
    const zi = D - 1.8; for (let i = 0; i < n; i++) { const y = hs[i], y1 = hs[i + 1]; for (const [f, r] of [[xl, 1], [xr, -1]]) face(g, [V(f(y) + r * 0.7, y, -zi), V(f(y) + r * 0.7, y, zi), V(f(y1) + r * 0.7, y1, zi), V(f(y1) + r * 0.7, y1, -zi)], [-r, 0.1, 0]) }
    face(g, [V(xr(TOPL) - 0.7, TOPL, -zi), V(xr(TOPL) - 0.7, TOPL, zi), V(xr(TOPR) - 0.6, TOPR - 1, zi), V(xr(TOPR) - 0.6, TOPR - 1, -zi)], [1, 0.1, 0]); face(W, [V(xl(TOPL), TOPL - 3, -zi), V(xl(TOPL), TOPL - 3, zi), V(xr(TOPR) - 0.6, TOPL - 3, zi), V(xr(TOPR) - 0.6, TOPL - 3, -zi)], [0, 1, 0], k, C('#6f6a60', 0.6)); face(W, [V(xr(TOPR) - 0.6, TOPL - 3, -zi), V(xr(TOPR) - 0.6, TOPL - 3, zi), V(xr(TOPR) - 0.6, TOPR - 1, zi), V(xr(TOPR) - 0.6, TOPR - 1, -zi)], [-1, 0, 0], k, C('#6f6a60', 0.7))
    for (const z of [-9, -5]) { const p = V(xr(TOPR) - 0.6, TOPR - 1, z); rod(W, p[0], p[1], p[2], 0.35, 0.08, H - TOPR + 1 + z * 0.15 + 0.7, lod ? 3 : 8, C('#d8d4cc', 1.2), k) }
    if (!lod) { for (let y = PY + F; y < TOPL; y += F) for (const [f, r] of [[xl, -1], [xr, 1]]) beam(W, V(f(y) + r * -0.5, y, -zi), V(f(y) + r * -0.5, y, zi), 0.35, 0.5, [r, 0, 0], 0.8); for (let i = 0; i < 4; i++) bx(W, SX - 7.4, SX - 2, TOPL - 3, TOPL - 0.6, SZ - 13 + i * 7, SZ - 8 + i * 7, 1.5) }
    // low block that fills the plot
    const R = [[24.9, 24.4], [25.8, -24.4], [-25.9, -24.4], [-25.9, 23.8]]
    if (lod) { loft(g, [[0, R], [PY, R]], { uv: k, col: C('#7f7057') }); lid(g, R, PY, C('#a59c8c'), k); return }
    const S = s => R.map(([x, z]) => [x * s, z * s]); loft(g, [[0, S(0.965)], [PY - 1, S(0.965)]]); lid(W, S(1), PY, [1.05, 1.15, 1.35]); loft(W, [[PY - 2.2, S(1)], [PY + 0.8, S(1)]]); lid(W, S(1), PY - 2.2, 0.7, undefined, -1); loft(W, [[5.4, S(0.985)], [6.4, S(0.985)]])
    for (let e = 0; e < 4; e++) for (let i = 0; i < 8; i++) { const p = R[e], q = R[(e + 1) % 4], x = p[0] + (q[0] - p[0]) * i / 8, z = p[1] + (q[1] - p[1]) * i / 8; bx(W, x * 0.98 - 0.6, x * 0.98 + 0.6, 0, PY - 2, z * 0.98 - 0.6, z * 0.98 + 0.6, 1) }
    bx(g, 15, 23, PY, PY + 0.8, -8, 11, undefined, undefined, 'lrubf'); for (const z of [-12, 15.5]) bx(W, 15, 21, PY, PY + 3.6, z - 3.2, z + 3.2, 1.15)
    bx(W, -4, 6, 4.6, 5.2, 22, 30, 1, undefined, 'lrudbf'); for (const x of [-3.4, 5.4]) bx(W, x - 0.3, x + 0.3, 0, 4.6, 28.8, 29.4, 1)
  },
}
