// Ministry of Interior, "the upside-down pyramid". 55 m, six floors, finished about 1989 to 1992 (published, Wikipedia).
// Measured: plan and place from OSM (square with stepped corners, 155 x 140 m); number of floor bands, slope, rim, dome with a ring of oval windows
// from a photo on saudipedia.com (day, from the road) and the satellite view of 8 Dec 2025; pavilions in the middle of two sides from the same view.
// The raised service ramp (way 40870805) runs along x = 95.4 to 102 through the east pavilion in reality; here the pavilion ends at x = 92.5, so the ramp is free. The access
// road (way 40870823) passes under the roof of the south pavilion (y -82 to -75, 5.2 m clear), whose hall starts behind it.
// Guess: the height of every band (4.2 m), columns under the building, night light.
import * as M from './_kf.js'
const { lin, walls, lid, slab, cube, loft, along, patch, ledge, oval, box4 } = M
const SAND = lin('#cbb497'), LIGHT = lin('#ddcdb4'), SHADE = lin('#8c7963'), DARK = lin('#2b2a29'), PAVE = lin('#b9ab95'), WHITE = lin('#e8e6df')
/** square with n steps in every corner: half size a, step s */
const steps = (a, s, n = 4) => { const c = []; for (let i = 0; i < n; i++) c.push([a - s * i, a - s * (n - i)], [a - s * i, a - s * (n - i - 1)]); const q = c.filter((p, i) => i === 0 || p[0] !== c[i - 1][0] || p[1] !== c[i - 1][1]); return M.ccw([0, 1, 2, 3].flatMap(k => q.map(([x, y]) => [[x, y], [-y, x], [-x, -y], [y, -x]][k]))) }
const BASE = 12, N = 5, HF = 4.25, A = i => 55 + i * 4.55, ring = a => steps(a, 8.6 * (a / 77)), RIM = BASE + N * HF
export default {
  id: 'ministry_of_interior', name_ar: 'وزارة الداخلية', name_en: 'Ministry of Interior', lat: 24.670333, lon: 46.69574, height: 55, rot: -0.7868, replaces: [40870804],
  sources: ['https://www.openstreetmap.org/way/40870804', 'https://en.wikipedia.org/wiki/Ministry_of_Interior_building', 'https://saudipedia.com/en/ministry-of-interior'],
  footprint: ring(58), walls: [ring(58), box4(-13, 13, -102, -83.5), box4(76, 92.5, -13, 13)],
  materials: () => ({
    ministry_of_interior_stone: M.cladding({ color: '#cdb698', size: [2.4, 1.05], joint: 0.2, vary: 0.04, rough: 0.9, metal: 0, env: 0.8, glow: 0.12, glowColor: '#ffcf96' }),
    ministry_of_interior_glass: M.glass({ pane: [1.6, HF], tint: [28, 36, 10, 17], vary: 3, hl: ['#3a332c', 0.2], vl: ['#4c443b', 0.14], rough: 0.14, metal: 0.8, env: 1.3, office: [3.2, HF], zones: [[0, 0.3], [60, 0.25]], warm: 0.85, glow: 0.9 }),
    ministry_of_interior_trim: M.kit.solid({ color: '#ffffff', rough: 0.8 }),
    ministry_of_interior_lamp: M.kit.solid({ color: '#6b635a', rough: 0.4, glow: 1.8, glowColor: '#ffd9a0' }),
  }),
  build(b, lod) {
    const st = b('ministry_of_interior_stone'), g = b('ministry_of_interior_glass'), t = lod ? st : b('ministry_of_interior_trim'), fl = { flat: true }, R = lod ? a => steps(a, 13 * (a / 77), 2) : ring
    // five floors, each wider than the one below: dark glass set back under a sloping stone band
    for (let i = 0; i < N; i++) { const a = A(i), y = BASE + i * HF, a1 = a + 4.6; walls(g, R(a), y, y + 2.3); lid(st, R(a1 - 1.2), y + 2.3, false, SHADE); loft(st, [[y + 2.3, R(a1 - 1.2)], [y + HF, R(a1)]], { crease: 0.95 }); if (!lod) { for (const p of along(R(a), 6.4)) cube(t, p.x + p.nx * 0.5, p.y + p.ny * 0.5, y, 0.5, 2.3, 1, SHADE, p.a, 15); lid(st, R(a), y, false, SHADE) } }
    lid(st, R(A(0)), BASE, false, SHADE); ledge(st, R(77.8), RIM, 0.4, 1.1, LIGHT); walls(st, R(77.8), RIM, RIM + 1.1, { inside: true, col: 0.9 })
    // roof: slopes up in three terraces to the dome
    const T = [[77.6, RIM + 0.2], [52, RIM + 2.6], [51.4, RIM + 4.4], [37, RIM + 6.2], [36.5, RIM + 8.2], [30, RIM + 8.8]], RR = a => steps(a, 8.6 * (a / 77), lod ? 2 : 4)
    loft(st, T.map(([a, y]) => [y, RR(a)]), { crease: 0.97, col: j => (j % 2 ? 1 : 0.93) }); lid(st, RR(30), RIM + 8.8, true)
    // dome with its ring of oval windows and the knob on top
    const n = lod ? 14 : 40, y0 = RIM + 8.8, dome = Array.from({ length: lod ? 5 : 11 }, (_, k, m = lod ? 4 : 10) => { const e = (k / m) * (Math.PI / 2) * 0.985; return [y0 + 2.6 + 9.2 * Math.sin(e), oval(23.4 * Math.cos(e), 23.4 * Math.cos(e), n)] })
    walls(st, oval(24, 24, n), y0, y0 + 2, { smooth: true }); loft(st, [[y0 + 2, oval(24, 24, n)], [y0 + 2.6, oval(23.4, 23.4, n)]], {}); loft(st, dome, { crease: 0.3, col: 1.08 }); t.cyl(0, y0 + 11.6, 0, 1.3, 1.3, 0.9, 10, LIGHT); t.cyl(0, y0 + 12.4, 0, 1.9, 0.5, 1.3, 10, LIGHT)
    // ground floor: glass hall behind heavy columns
    walls(g, R(44), 0, BASE); if (lod) { M.walls(st, box4(-13, 13, -102, -83.5), 0, 7); slab(st, box4(-13, 13, -102, -76), 5.2, 7.2, 1); M.walls(st, box4(76, 92.5, -13, 13), 0, 7); lid(st, box4(76, 92.5, -13, 13), 7, true); return }
    for (const p of along(steps(52, 5.8), 11)) cube(st, p.x, p.y, 0, 2.2, BASE, 2.2, 1, p.a, 15); slab(t, R(60), 0, 0.5, PAVE)
    const W = b('ministry_of_interior_lamp')
    for (let i = 0; i < 28; i++) { const a = (i / 28) * 2 * Math.PI, e = 0.28, r = 23.5 * Math.cos(e), y = y0 + 2.6 + 9.2 * Math.sin(e), p = { x: r * Math.cos(a), y: r * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a) }; M.face(W, [[-0.75, -0.55, 0.32], [0.75, -0.55, 0.32], [0.75, 0.55, -0.02], [-0.75, 0.55, -0.02]].map(([u, h, o]) => [p.x - p.ny * u + p.nx * (o + 0.1), y + h, -(p.y + p.nx * u + p.ny * (o + 0.1))]), [p.nx * 0.95, 0.3, -p.ny * 0.95], null, DARK) }
    for (const p of along(RR(44), 13)) t.cyl(p.x, RIM + 5, -p.y, 1.1, 0.9, 1.4, 8, SHADE) // vents on the terrace
    for (const p of along(RR(63), 15)) t.cyl(p.x, RIM + 1.4, -p.y, 1.1, 0.9, 1.2, 8, SHADE)
    for (const p of along(ring(56), 13)) W.box(p.x, BASE - 0.15, -p.y, 1.2, 0.12, 1.2, 0, 1, 0, 32)
    // two entrance pavilions with round skylights, joined to the hall by a covered way
    for (const [x, y, w, d, hall] of [[0, -89, 26, 26, box4(-13, 13, -102, -83.5)], [84.25, 0, 16.5, 26, box4(76, 92.5, -13, 13)]]) { const r = M.rect(w, d, x, y); slab(st, r, 5.2, 7.2, 1); for (const p of along(M.grow(hall, -1.2), 6)) cube(st, p.x, p.y, 0, 1.3, 5.2, 1.3, 1, 0, 15); walls(g, M.grow(hall, -3.4), 0, 5.2); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) W.cyl(x + i * w * 0.27, 7.2, -(y + j * 7), 1.6, 1.2, 0.8, 10, WHITE); const k = x ? box4(44, 76, -4, 4) : box4(-4, 4, -76, -44); slab(st, k, 5, 6, 1) }
  },
}
