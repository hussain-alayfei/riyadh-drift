// Sky Gardens by Rafal, 213 m (published), unfinished and on hold (CTBUH): a slim, straight, flat-topped slab of dark glass on a long low podium.
// Corrected Dec 2026 from photo king_fahd_road/04.jpg (Sept 2026, from the south): no light at all in the tower at night, a tower crane still stands at the
// side away from the road (mast about 17 m over the roof, steep jib), thin pale floor lines, two small lift houses on the roof.
// Guess: the shallow garden bays and the podium front. Road on the +y side.
import * as M from './_mid.js'
import { crane } from './alinma_tower.js'
const { lin, lerp, walls, lid, slab, cube, rect, pairs } = M
const H = 213, TOP = 208, X = 17.4, Y = 15.7, SLAB = lin('#3a3f4c'), DARK = lin('#1c202b'), STONE = lin('#b7ab98'), STONE2 = lin('#94897a'), WHITE = lin('#d9d8d3'), ROOF = lin('#77736c'), GREEN = lin('#3b4632')
const POD = pairs([-99.8, 44.1, 55.7, 40.9, 55.9, -16.3, 17.6, -16, -17.7, -16, -100, -14.6])
export default {
  id: 'sky_gardens_rafal', name_ar: 'رافال سكاي جاردنز', name_en: 'Sky Gardens by Rafal', lat: 24.73001, lon: 46.66198, height: H, rot: -1.1256, replaces: [1380326950, 1380326949],
  sources: ['https://www.openstreetmap.org/way/1380326950', 'https://www.openstreetmap.org/way/1380326949', 'https://www.skyscrapercenter.com/building/sky-gardens-by-rafal/22620'],
  footprint: POD,
  materials: () => ({
    sky_gardens_rafal_glass: M.curtain({ bay: 1.45, floor: 3.35, bays: 20, floors: 10, glass: '#474d5f', spandrelColor: '#30343f', frame: '#6a7080', mullion: 0.05, transom: 0.12, spandrel: 0.75, vary: 0.13, lit: 0, glow: 0.5, seed: 51, rough: 0.12, env: 1.3 }),
    sky_gardens_rafal_trim: M.kit.solid({ color: '#ffffff', rough: 0.65 }), sky_gardens_rafal_shop: M.kit.curtain({ bay: 2.6, floor: 6, glass: '#39444c', frame: '#cfcac0', mullion: 0.1, spandrel: 1, spandrelColor: '#a99d8b', lit: 0.12, glow: 0.7, seed: 52 }), sky_gardens_rafal_lamps: M.kit.solid({ color: '#efe9dc', glow: 2.6, glowColor: '#ffe4bb' }),
  }),
  build(b, lod) {
    const g = b('sky_gardens_rafal_glass')
    if (lod) { walls(g, rect(2 * X, 2 * Y), 0, TOP); lid(g, rect(2 * X, 2 * Y), TOP, true, 0.5); walls(g, rect(14, 12), TOP, H, { flat: true, col: 0.5 }); lid(g, rect(14, 12), H, true, 0.5); walls(g, POD, 0, 13, { flat: true, col: STONE.map(v => v * 2) }); lid(g, POD, 13, true, ROOF.map(v => v * 2)); crane(g, null, 9, -Y - 3.4, TOP + 17, 2.6, 1.32, true); return }
    const t = b('sky_gardens_rafal_trim'), l = b('sky_gardens_rafal_lamps'), s = b('sky_gardens_rafal_shop'), n = 2.1 // depth of the garden bays in the middle of each side
    const plan = (d, w) => [[-X, -Y], [-w, -Y], [-w, -Y + d], [w, -Y + d], [w, -Y], [X, -Y], [X, -w * 0.8], [X - d, -w * 0.8], [X - d, w * 0.8], [X, w * 0.8], [X, Y], [w, Y], [w, Y - d], [-w, Y - d], [-w, Y], [-X, Y], [-X, w * 0.8], [-X + d, w * 0.8], [-X + d, -w * 0.8], [-X, -w * 0.8]]
    walls(g, plan(n, 2.9), 13, TOP - 5); for (let y = 13 + 3.35 * 5, i = 0; y < TOP - 10; y += 3.35 * 5, i++) { slab(t, plan(0.25, 2.9).map(p => p), y - 0.3, y, SLAB); for (const [x, q, sx, sy] of [[0, Y - 1.1, 5, 1.2], [0, -Y + 1.1, 5, 1.2], [X - 1.1, 0, 1.2, 4], [-X + 1.1, 0, 1.2, 4]]) cube(t, x, q, y, sx, 1.1, sy, i % 2 ? GREEN : GREEN.map(v => v * 0.8)) }
    walls(t, rect(2 * X, 2 * Y), TOP - 5, TOP, { flat: true, col: DARK.map(v => v * 1.6) }); lid(t, rect(2 * X, 2 * Y), TOP - 5, false, DARK); lid(t, rect(2 * X, 2 * Y), TOP - 1, true, ROOF); walls(t, rect(2 * X - 0.8, 2 * Y - 0.8), TOP - 1, TOP, { flat: true, col: DARK, inside: true }); slab(t, rect(14, 12), TOP - 1, H, SLAB); slab(t, rect(6, 8, -11, 0), TOP - 1, H - 2.4, SLAB)
    for (let i = -8; i <= 8; i++) { for (const e of [1, -1]) cube(t, i * 2.08, e * (Y + 0.1), TOP - 5, 0.22, 5.2, 0.3, SLAB.map(v => v * 1.5)); if (Math.abs(i) < 8) for (const e of [1, -1]) cube(t, e * (X + 0.1), i * 1.95, TOP - 5, 0.3, 5.2, 0.22, SLAB.map(v => v * 1.5)) } crane(t, l, 9, -Y - 3.4, TOP + 17, 2.6, 1.32, false); slab(t, rect(3.4, 3, -9, 11), TOP - 1, TOP + 4.5, SLAB); slab(t, rect(2.6, 2.6, 11, 11), TOP - 1, TOP + 3.2, SLAB)
    // podium: shops below, two floors of parking behind stone fins above
    const P = M.ccw(POD); walls(t, POD, 0, 0.6, { flat: true, col: STONE2 }); walls(s, POD, 0.6, 6.4); walls(t, M.grow(POD, 0.5), 6.4, 7.6, { flat: true, col: STONE }); lid(t, M.grow(POD, 0.5), 6.4, false, STONE2); lid(t, M.grow(POD, 0.5), 7.6, true, STONE); walls(t, M.grow(POD, -0.5), 7.6, 12, { flat: true, col: DARK }); walls(t, M.grow(POD, 0.4), 11.6, 13.4, { flat: true, col: STONE }); lid(t, M.grow(POD, 0.4), 11.6, false, STONE2); lid(t, M.grow(POD, 0.4), 13, true, ROOF)
    P.forEach((p, i) => { const q = P[(i + 1) % P.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]), a = Math.atan2(q[1] - p[1], q[0] - p[0]), k = Math.round(L / 1.6); for (let j = 0; j < k; j++) { const x = lerp(p[0], q[0], (j + 0.5) / k), y = lerp(p[1], q[1], (j + 0.5) / k); cube(t, x, y, 7.6, 0.35, 4, 0.6, STONE, a, 15); if (j % 5 === 0) cube(t, x, y, 0, 1, 6.4, 1.1, STONE, a, 15); if (j % 5 === 2) cube(l, x + Math.sin(a) * 0.4, y - Math.cos(a) * 0.4, 6.3, 0.5, 0.1, 0.5, 1, a, 63) } })
    slab(t, M.box4(-8, 8, 40, 50), 5.2, 5.7, WHITE); for (const x of [-7, 7]) t.cyl(x, 0, -49, 0.28, 0.28, 5.2, 10, WHITE, false); for (const x of [-5, 0, 5]) cube(l, x, 46, 5.1, 0.5, 0.1, 0.5)
    for (let i = 0; i < 9; i++) cube(t, -90 + i * 8, 8 + (i % 3) * 9, 13, 2.6, 1.6, 2.2, lin('#a9aaa6'))
  },
}
