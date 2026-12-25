// Al Anoud Tower 1, "the swordfish" (north tower, next to the road). Pointed arch of two curved halves with a slot and two masts between them; 143 m, masts 155 m.
// Corrected Dec 2026: 1. place: OSM way 1301241780 is the low hall with the three curved roofs, the tower itself is not on the map; it stands 48 m further towards
// the road (satellite views 2023 and 2025, error about 4 m). The origin stays on the way, so tower and hall both stand right. 2. same depth up to the top, white curved
// roofs, east side, lights. Measured on photos king_fahd_road/12.jpg (2022, from the road), 11.jpg (Aug 2025, from above), 05.jpg (night, Sept 2026): shoulders 81 m,
// white cap from 117 m, eye on the north half, ledge at 89 m. The bank sign is left out (blank plate). Road on the -y side, north is -x.
import * as M from './_kf.js'
import { fish, looks } from './al_anoud_2.js'
const { lin, lerp, walls, lid, slab, cube, box4, face } = M
const CX = -6.4, CY = -48, D = 12.2, HX = 32, WHITE = lin('#d9dcdd'), PALE = lin('#aeb6b9'), CON = lin('#a9a294'), HALL = [[-30.9, -12], [24, -12], [24, 12], [-30.9, 12]]
export default {
  id: 'al_anoud_1', name_ar: 'برج العنود 1', name_en: 'Al Anoud Tower 1', lat: 24.70695, lon: 46.67572, height: 155, rot: -1.1643, replaces: [1301241780],
  sources: ['https://www.openstreetmap.org/way/1301241780', 'https://en.wikipedia.org/wiki/Al-Anoud_Tower', 'https://commons.wikimedia.org/wiki/File:SwordFish_Tower.jpg', 'https://commons.wikimedia.org/wiki/File:Al_Anoud_Tower.JPG'],
  footprint: box4(CX - HX, CX + HX, CY - D, CY + D), walls: [box4(CX - HX, CX + HX, CY - D - 1, CY + D + 1), HALL], materials: () => looks('al_anoud_1', 9),
  build(b, lod) {
    fish(b, lod, 'al_anoud_1', { cx: CX, cy: CY, D, SH: 81, CAP: 117, WH: 97, mid: [-15.4, 13.6, 89], halves: [{ a: -3.4, f: -29.5, top: 143, eye: [-11.4, 127.5, 3.1] }, { a: 0.4, f: 29.5, top: 139 }], boxes: [[-HX, -28, 81], [28, HX, 81]] })
    const g = b('al_anoud_1_glass'), t = lod ? g : b('al_anoud_1_white'), k = c => (lod ? c.map(v => v * 1.9) : c)
    // slot between the halves, two lattice masts in it, blank plate on the road side and at the north end
    walls(g, box4(CX - 3.4, CX + 0.4, CY - D + 1.5, CY + D - 1.5), 0, 100); lid(t, box4(CX - 3.4, CX + 0.4, CY - D + 1.5, CY + D - 1.5), 100, true, k(PALE)); for (const [y, h] of [[-5, 155], [2, 150]]) { t.cyl(CX - 1.5, 100, -(CY + y), 0.5, 0.42, 42, lod ? 3 : 6, k(WHITE), true); M.mast(t, CX - 1.5, CY + y, 142, h, 0.32, k(WHITE)); if (!lod) for (let q = 118; q < 142; q += 3) cube(t, CX - 1.5, CY + y, q, 1.7, 0.3, 1.7, PALE) }
    slab(t, box4(CX - 8, CX + 5, CY - D - 1.8, CY - D), 101, 106.5, k(WHITE)); slab(t, box4(CX - HX - 1.2, CX - HX, CY - 11, CY + 11), 80, 85.5, k(WHITE)); if (!lod) slab(t, box4(CX - 9.4, CX + 6.4, CY - D - 3, CY - D), 107.2, 107.9, WHITE)
    // low hall: three curved white roofs that step up towards the south, glass front to the north, plant block behind it
    walls(t, HALL, 0, 9.5, { flat: true, col: k(CON) }); slab(t, box4(24, 38, -14, 12), 0, 21, k(CON)); const m = lod ? 4 : 12; [[-32.5, -13, 0], [-14, 6, 2.2], [5, 24, 4.4]].forEach(([x0, x1, e]) => { for (let i = 0; i < m; i++) { const A = v => { const a = lerp(-1, 1, v / m); return [13 * a, 9.5 + e + 6 * (1 - a * a)] }, [y0, h0] = A(i), [y1, h1] = A(i + 1), N = M.nrm([0, 1, -(y0 + y1) / 28]); face(t, [[x0, h0, -y0], [x1, h0, -y0], [x1, h1, -y1], [x0, h1, -y1]], N, null, k(WHITE)); for (const [x, s] of [[x0, -1], [x1, 1]]) face(t, [[x, 9.4, -y0], [x, 9.4, -y1], [x, h1, -y1], [x, h0, -y0]], [s, 0, 0], null, k(PALE)) } })
    if (lod) return
    walls(g, box4(-31.4, -30.8, -8, 8), 2, 8); const L = b('al_anoud_1_red'); for (const y of [-6, 0, 6]) cube(L, -31.6, y, 1.6, 0.2, 0.25, 3.4); for (let i = 0; i < 5; i++) cube(t, 27 + (i % 2) * 6, -10 + i * 4.6, 21, 4, 2.6, 3.4, PALE); slab(t, box4(-38, -30, -10, 10), 4, 4.8, WHITE); for (const y of [-9, 9]) cube(t, -37, y, 0, 0.7, 4, 0.7, WHITE)
  },
}
