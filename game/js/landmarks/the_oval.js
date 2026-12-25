// The Oval Tower (residences), west side of the road. 105.3 m, 26 floors, 2024 (published, CTBUH).
// Measured on photos CTBUH 117919 to 117931 (2024, day and night): white tower, round front to the road, white slab edges that swing in and out from floor to
// floor, a plain white wall on the north side that rises above the roof with the plant behind upright slats; at night all floors shine white. Plan: OSM.
// Guess: how far the slabs swing (1 m), the west end. Sign on the wall left out.
import * as M from './_kf.js'
const { lin, walls, lid, slab, cube, box4, along } = M
const H = 105.3, F = 3.84, G0 = 6.2, ROOF = G0 + 25 * F, WHITE = lin('#eef0ef'), RAIL = lin('#b4c3c4'), DECK = lin('#d8d6cf'), GREY = lin('#a9b0b2')
const P = [[-24.4, 8.8], [-24.4, -7.2], [-18, -8.8], [-6, -10.4], [6, -11], [16, -10.2], [21.8, -7], [24, -1], [23.4, 5], [20.5, 8.8]]
const plan = (f, d = 0, n = 4) => { const c = M.curve(P.slice(1).map(([x, y], i) => { const w = x > 2 ? Math.sin(f * 0.62 + i * 0.5) * Math.min(1, (x - 2) / 14) : 0; return [x + w * 0.9, y + (y < 0 ? w * 0.7 : 0)] }), n, true); return M.grow([[-24.4, 8.8], ...c], d) }
export default {
  id: 'the_oval', name_ar: 'برج ذا أوفال', name_en: 'The Oval Tower', lat: 24.715285, lon: 46.669713, height: H, rot: 0.2981, replaces: [1304436846],
  sources: ['https://www.openstreetmap.org/way/1304436846', 'https://www.skyscrapercenter.com/building/the-oval/49134'],
  footprint: P,
  materials: () => ({
    the_oval_glass: M.glass({ pane: [1.6, F], tint: [150, 190, 8, 40], vary: 9, hl: ['#e9ebea', 0.9], vl: ['#e3e6e5', 0.26], office: [3.2, F], zones: [[0, 0.93], [105, 0.93]], warm: 0.2, glow: 1.5, env: 1.4 }),
    the_oval_trim: M.kit.solid({ color: '#ffffff', rough: 0.5, metal: 0.05, glow: 0.07, glowColor: '#dfe6ff' }),
    the_oval_lamp: M.kit.solid({ color: '#eceeee', rough: 0.4, glow: 1.5, glowColor: '#fff0dc' }),
  }),
  build(b, lod) {
    const g = b('the_oval_glass'), t = lod ? g : b('the_oval_trim'), n = lod ? 1 : 4, c = plan(0, -1.7, n)
    walls(g, c, 0, ROOF, { smooth: true }); lid(t, c, ROOF, true, DECK)
    for (let f = 0; f <= 25; f += lod ? 4 : 1) { const r = plan(f, 0, n), y = G0 + f * F - 0.55, h = lod ? 1.7 : 0.95; walls(t, r, y, y + h, { flat: true, smooth: true, col: WHITE }); lid(t, r, y + h, true, WHITE); if (lod) continue; lid(t, r, y, false, WHITE); if (f < 25) walls(t, M.grow(r, -0.15), y + h, y + h + 0.75, { flat: true, smooth: true, col: RAIL }) }
    // plain north wall and core, higher than the roof
    slab(t, box4(-24.6, 21, 7.6, 9.9), 0, ROOF + 3.4, WHITE); slab(t, box4(-16, 9, 1.5, 9.8), ROOF, ROOF + 4.2, WHITE); slab(t, box4(-15, 8, 2.2, 9.2), ROOF + 4.2, H, GREY); if (lod) return
    for (const p of along(box4(-16, 9, 1.5, 9.8), 0.9)) cube(t, p.x, p.y, ROOF + 4.2, 0.3, H - ROOF - 4.2, 0.3, WHITE, p.a, 31)
    // west end: narrow balconies between white uprights
    for (const y of [-6.8, -1.6, 3.6, 8.4]) cube(t, -24.6, y, 0, 0.7, ROOF, 0.6, WHITE, 0, 31)
    // pool deck, rail of the roof
    walls(t, plan(25, -0.4), ROOF, ROOF + 1.5, { flat: true, smooth: true, col: WHITE }); const L = b('the_oval_lamp'); slab(t, box4(11.5, 19, -6, 3), ROOF, ROOF + 0.7, WHITE); lid(L, box4(12, 18.5, -5.5, 2.5), ROOF + 0.74, true, lin('#48a5bd'))
    // light under every slab
    for (let f = 1; f <= 25; f++) for (const p of along(plan(f, -0.75), 4.2)) if (p.ny < 0.5) cube(L, p.x, p.y, G0 + f * F - 0.62, 4, 0.06, 0.5, 1, p.a, 32)
    // lobby: glass with a white canopy to the road
    slab(t, box4(18, 30, -5, 5), 4.4, 5.1, WHITE); for (const s of [-1, 1]) cube(t, 29, s * 4.2, 0, 0.6, 4.4, 0.6, WHITE); for (const s of [-1, 0, 1]) L.box(24.5, 4.36, s * 3, 6, 0.06, 0.3, 0, 1, 0, 32)
  },
}
