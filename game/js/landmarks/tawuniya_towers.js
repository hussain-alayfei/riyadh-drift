// Tawuniya Towers (NCCI headquarters, Omrania 1999). 100.6 m (published, Wikipedia list), 17 floors over a podium of 3 floors, granite and glass.
// Measured: both plans, the gap and the garden from the OSM building parts and the satellite views 2023 and 2025. Photo king_fahd_road/10.jpg
// (Jan 2023, from the north, far away): blue-green glass on the inner faces and the top, sand-coloured stone with a grid of small windows outside,
// the stone ends two floors lower. Guess: bridges in the gap (three levels), arcade of the podium, night light.
import * as M from './_kf.js'
const { lin, walls, lid, slab, cube, box4, along, patch, ledge, grow } = M
const H = 100.6, P = 13.5, F = 4.75, STONE = lin('#c6b294'), PALE = lin('#ddd2bd'), DECK = lin('#a8a294'), GREEN = lin('#5c7a45')
const S = [[36.6, -1.7], [20.6, -23.2], [15, -19.5], [5.6, -30], [5.4, 24.1], [14.4, 13.2], [19.8, 18.4]], NN = [[-33.4, -2.6], [-17.5, -24.1], [-11.9, -20.4], [-2.2, -31], [-1.8, 24.1], [-10.8, 12.6], [-16.5, 17.6]]
const inner = p => Math.abs(p[0]) < 6, BASE = [[-37, -24], [60, -24], [60, 24], [-37, 24]], VEE = [[20.8, -23.4], [47, -5], [58, -8], [40, 14], [37, 6], [20.5, 19], [15, 13.5], [36.4, -1.7]]
export default {
  id: 'tawuniya_towers', name_ar: 'أبراج التعاونية', name_en: 'Tawuniya Towers', lat: 24.686945, lon: 46.685521, height: H, rot: -1.1491, replaces: [412921948, 1470059615, 1470059616],
  sources: ['https://www.openstreetmap.org/way/412921948', 'https://en.wikipedia.org/wiki/List_of_tallest_buildings_in_Saudi_Arabia'],
  footprint: BASE,
  materials: () => ({
    tawuniya_towers_stone: M.kit.curtain({ bay: 2.35, floor: F, window: 0.55, wall: '#c8b496', glass: '#4b656c', spandrel: 2.1, transom: 0.2, wallRough: 0.6, lit: 0.22, glow: 0.8, seed: 31, rough: 0.15, env: 1.1 }),
    tawuniya_towers_glass: M.glass({ pane: [1.55, F], tint: [184, 198, 26, 40], vary: 5, hl: ['#7f9a9f', 0.16], vl: ['#5c787e', 0.08], office: [3.1, F], zones: [[0, 0.3], [100, 0.3]], warm: 0.6, env: 1.8 }),
    tawuniya_towers_trim: M.kit.solid({ color: '#ffffff', rough: 0.6 }),
    tawuniya_towers_lamp: M.kit.solid({ color: '#cfc7b6', rough: 0.4, glow: 1.5, glowColor: '#ffe0ad' }),
  }),
  build(b, lod) {
    const st = b('tawuniya_towers_stone'), g = b('tawuniya_towers_glass'), t = lod ? st : b('tawuniya_towers_trim'), fl = { flat: true }
    for (const R of [S, NN]) {
      const r = M.ccw(R), hot = (i, p, q) => inner(p) && inner(q), short = grow(r, -0.7) // the stone skin ends two floors below the glass
      walls(st, r, P, H - 2 * F, { skip: hot }); walls(g, short, H - 2 * F, H - 1.2, { skip: hot }); walls(g, r, P, H - 1.2, { skip: (i, p, q) => !hot(i, p, q) }); lid(t, r, H - 2 * F, true, PALE); lid(t, short, H - 2.4, true, DECK); if (lod) continue
      ledge(t, short, H - 1.2, 0.7, 1.2, PALE); walls(t, short, H - 2.4, H - 1.2, { ...fl, inside: true, col: PALE }); ledge(t, r, H - 2 * F - 0.5, 0.25, 0.9, PALE, { front: true })
      const c = r.reduce((s, p) => [s[0] + p[0] / r.length, s[1] + p[1] / r.length], [0, 0]); for (const k of [-9, 0, 9]) cube(t, c[0], c[1] + k, H - 2.4, 6, 2.6, 5, DECK) // plant
      r.forEach((p, i) => { const q = r[(i + 1) % r.length]; if (!hot(i, p, q)) cube(t, p[0], p[1], P, 0.8, H - 2 * F - P, 0.8, PALE, 0, 15) })
    }
    walls(st, BASE, 0, P); lid(t, BASE, P, true, DECK); if (lod) return
    // glass bridges across the gap
    for (const h of [P + 4 * F, P + 9 * F, P + 14 * F]) { walls(g, box4(-2.1, 5.6, -5.5, -1.5), h, h + F); lid(t, box4(-2.1, 5.6, -5.5, -1.5), h + F, true, PALE); lid(t, box4(-2.1, 5.6, -5.5, -1.5), h, false, PALE) }
    // garden roof and the sloping stone wedge towards the south (satellite view)
    lid(t, box4(38, 58, -21, 21), P + 0.06, true, GREEN); slab(t, VEE.slice(0, 5), P, P + 3.4, STONE); for (const p of along(VEE.slice(0, 5), 2.2)) cube(t, p.x, p.y, P + 3.4, 0.5, 0.9, 1.4, PALE, p.a)
    // arcade
    const L = b('tawuniya_towers_lamp'); for (const p of along(BASE, 6)) { patch(g, p, [[-2.2, 0.3], [2.2, 0.3], [2.2, 6], [-2.2, 6]], 0.12, 1, [[0, 0.6], [4.4, 0.6], [4.4, 4.4], [0, 4.4]]); cube(t, p.x + (-p.ny * p.w) / 2 + p.nx * 0.6, p.y + (p.nx * p.w) / 2 + p.ny * 0.6, 0, 1.2, P - 0.6, 1.3, PALE, p.a, 15); cube(L, p.x + p.nx * 0.5, p.y + p.ny * 0.5, 6.4, 2.6, 0.3, 0.3, 1, p.a) } ledge(t, BASE, P - 0.7, 1.4, 1.2, PALE)
  },
}
