// King Fahad National Library: a square glass box on slim columns, wrapped in white stretched sails on steel cables.
// Read from photos_2020s/faisaliah_tahlia 01, 02, 03 and photos/02_faisaliah_tahlia/06. 95 m sides (source says about 90) and 25 m height (4 sail rows of 4.8 m over a 5 m hall) are measured by eye.
import { kit, face, beam, bx, loft, lid, ball, rod, side, over } from './_south.js'
const id = 'king_fahd_national_library', S = 47.5, Y0 = 5.2, NX = 17, NY = 4, A = S / NX, HB = 2.4, TOP = Y0 + NY * 2 * HB + 0.8, H = 28.4, BAND = '#2b3338'
const sq = a => [[a, a], [a, -a], [-a, -a], [-a, a]]
export default {
  id, name_ar: 'مكتبة الملك فهد الوطنية', name_en: 'King Fahad National Library', lat: 24.68566, lon: 46.68645, height: H, rot: -1.1548, replaces: [53447619],
  sources: ['https://www.openstreetmap.org/way/53447619', 'https://www.gerberarchitekten.de/en/project/king-fahad-national-library/', 'https://domusweb.it/en/architecture/2014/01/22/king_fahad_national_library.html', 'https://commons.wikimedia.org/wiki/File:King_Fahd_National_Library.jpg'],
  footprint: [[-S, -S], [S, -S], [S, S], [-S, S]], // the glass box only; the OSM outline is the whole square around it
  materials: () => ({
    [id + '_glass']: kit.curtain({ bay: 2.8, floor: 4.8, glass: '#33424a', frame: '#c9cdcd', mullion: 0.12, transom: 0.2, spandrel: 0.7, spandrelColor: BAND, vary: 0.15, lit: 0.5, glow: 0.7, litColor: '#ffe6b8', env: 1.2 }),
    [id + '_sail']: kit.solid({ color: '#ece6d6', rough: 0.75, glow: 0.62, glowColor: '#ffe0a8', double: true, env: 0.9 }),
    [id + '_white']: kit.solid({ color: '#dcdcd8', rough: 0.5 }),
  }),
  build(b, lod) {
    const g = b(id + '_glass'), C = b(id + '_sail'), W = lod ? g : b(id + '_white'), k = lod ? [1.4, 0.4] : undefined, w = lod ? over(BAND, '#d2d2cd') : 1
    loft(g, [[Y0, sq(S - 1.6)], [TOP, sq(S - 1.6)]]); loft(g, [[0, sq(S - 5)], [Y0, sq(S - 5)]], { v: [1, 4.5] }); if (!lod) lid(W, sq(S - 0.6), Y0 - 0.2, 0.8, undefined, -1)
    loft(W, [[TOP - 0.5, sq(S - 0.7)], [TOP + 0.5, sq(S - 0.7)]], { uv: k, col: w }); lid(W, sq(S - 0.7), TOP + 0.5, lod ? over(BAND, '#bdbcb6') : 0.86, k)
    // sails: left and right tips on the cable grid, the lower tip pulled out, the upper tip held back at the glass, so a dark eye opens above each one
    const n = lod ? 1 : 4, tips = [[-1, 0, 0.8], [0, -1, 1.75], [1, 0, 0.8], [0, 1, 0]], P = (i, j) => { // i, j 0..n across the diamond
      const u = i / n, v = j / n, m = (p, q, s) => p + (q - p) * s, sag = s => 4 * s * (1 - s), T = tips.map(t => t), E = [0, 1, 2].map(c => m(m(T[0][c], T[1][c], u), m(T[3][c], T[2][c], u), v))
      const pull = [0.06 * sag(u) * (1 - v), 0.06 * sag(v) * u, 0.36 * sag(u) * v, 0.36 * sag(v) * (1 - u)] // lower-left, lower-right, upper-right, upper-left edges bend inwards
      return [E[0] + (pull[0] - pull[1] - pull[2] + pull[3]) * 0.62, E[1] + (pull[0] + pull[1] - pull[2] - pull[3]) * 0.62, E[2] + 0.35 * sag(u) * sag(v)] }
    const grid = []; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) grid.push(P(i, j))
    const at = (i, j) => grid[j * (n + 1) + i], nor = grid.map((_, q) => { const i = q % (n + 1), j = (q / (n + 1)) | 0, a = at(Math.max(0, i - 1), j), c = at(Math.min(n, i + 1), j), d = at(i, Math.max(0, j - 1)), e = at(i, Math.min(n, j + 1)), u = [(c[0] - a[0]) * A, (c[1] - a[1]) * HB, c[2] - a[2]], v = [(e[0] - d[0]) * A, (e[1] - d[1]) * HB, e[2] - d[2]], x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...x) || 1, s = x[2] < 0 ? -1 : 1; return x.map(t => t * s / l) })
    for (let s = 0; s < 4; s++) { const T = side(s), out = T([0, 0, 1])
      for (let r = 0; r <= NY * 2 - 1; r++) for (let c = 0; c < NX - (r % 2); c++) { const x = -S + A * (2 * c + 1 + (r % 2)), y = Y0 + HB * (r + 1), z = S - 1.6, tone = 0.95 + 0.05 * ((c * 7 + r * 3) % 5) / 4
        if (lod) { const q = [[-0.94, 0.02], [0, -0.96], [0.94, 0.02], [0, 0.52]].map(([u, v], i) => T([x + u * A, y + v * HB, z + 0.5 + tips[i][2] * 0.35])); face(C, q, out, undefined, tone); continue }
        const p = grid.map(q => T([x + q[0] * A, y + q[1] * HB, z + q[2]])), m = nor.map(q => T(q)), s0 = C.count; p.forEach((q, i) => C.v(...q, ...m[i], 0, 0, tone)); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = s0 + j * (n + 1) + i; C.tri(a, a + 1, a + n + 2); C.tri(a, a + n + 2, a + n + 1) } }
      if (lod) continue
      // struts and masts of the cable net, columns of the open hall
      for (let i = 0; i <= NX; i += 2) { const x = -S + 1 + (2 * S - 2) * i / NX, r = T([x, 0, S - 2.4]); rod(W, r[0], 0, r[2], 0.42, 0.42, Y0, 10, 0.95) }
      for (let i = 1; i < NX; i += 3) { const x = -S + i * 2 * A, a = T([x, TOP + 0.5, S - 3]), t = T([x, H, S - 2.2]); beam(W, a, t, 0.22, 0.22, out, 0.8); for (const d of [-A * 2, A * 2]) beam(W, t, T([x + d, TOP + 0.4, S - 0.8]), 0.07, 0.07, out, 0.6); beam(W, t, T([x, TOP + 0.5, S - 9]), 0.07, 0.07, out, 0.6) }
      beam(W, T([-S, Y0 + 0.02, S - 0.4]), T([S, Y0 + 0.02, S - 0.4]), 0.18, 0.18, out, 0.9); beam(W, T([-S, TOP, S - 0.6]), T([S, TOP, S - 0.6]), 0.3, 0.5, out, 1)
    }
    // the glass dome of the old library shows above the roof
    ball(g, 0, TOP - 5.5, 0, 13, lod ? 10 : 28, lod ? 2 : 6, { from: 0.62, uv: [1.4, 0.4], smooth: true, col: over(BAND, '#5f7378'), ry: 8.4 }); if (lod) { rod(W, 0, TOP, 0, 0.3, 0.3, H - TOP, 3, w, k); return }
    for (const [x, z, a, d] of [[-24, -20, 9, 5], [26, 18, 7, 9], [-20, 26, 10, 4]]) bx(W, x, x + a, TOP + 0.5, TOP + 2.6, z, z + d, 0.7)
  },
}
