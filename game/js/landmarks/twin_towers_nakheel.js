// Twin Towers (residences), west side of the road in Al Nakheel. 98.6 m, 24 floors, 2023 (published, CTBUH).
// Measured on photos CTBUH 117497, 117498 (from the foot) and 117500 (air view, 2024): two white towers with a narrow grey gap, every floor a white slab
// with a glass rail whose front edge is folded, the fold wanders from floor to floor; pool on the north roof: satellite view 23 Sept 2025. Plan: OSM.
// Guess: how far the slabs stand out (1.5 m), the exact place of every fold, the back, night light.
import * as M from './_kf.js'
const { lin, walls, lid, slab, cube, box4, along, patch } = M
const H = 98.6, F = 3.85, G0 = 5.2, WHITE = lin('#e9ecec'), RAIL = lin('#a9c0c4'), GREY = lin('#8d9598'), DARK = lin('#3a4246'), tri = v => Math.abs((((v % 2) + 2) % 2) - 1)
const core = s => M.ccw([[-18, s * 2], [16, s * 2], [16.4, s * 8], [13.4, s * 15.6], [-18, s * 15.6]])
/** slab edge of floor f: the front bends at a point that moves between the gap and the outer corner */
const edge = (s, f) => { const y = 5 + 8 * tri(f / 7 + (s > 0 ? 0.2 : 0.55)), e = f > 20 ? (f - 20) * 0.7 : 0, q = tri(f / 5); return M.ccw([[-19.2, s * 1.5], [17.2 - e, s * 1.5], [19.2 - e, s * y], [14.6 - e * 1.4 + q, s * (17.1 - e * 0.4)], [-4 + 6 * q, s * (17.1 - 0.9 * q)], [-19.2, s * 16.6]]) }
export default {
  id: 'twin_towers_nakheel', name_ar: 'البرجان التوأم', name_en: 'Twin Towers', lat: 24.754457, lon: 46.649812, height: H, rot: 0.379, replaces: [1305728394],
  sources: ['https://www.openstreetmap.org/way/1305728394', 'https://www.skyscrapercenter.com/building/twin-towers/48603'],
  footprint: box4(-19.2, 19.2, -17.1, 17.1),
  materials: () => ({
    twin_towers_nakheel_glass: M.glass({ pane: [1.6, F], tint: [192, 206, 14, 34], vary: 7, hl: ['#e4e8e8', 0.8], vl: ['#dfe3e3', 0.16], office: [3.2, F], zones: [[0, 0.42], [98, 0.42]], warm: 0.92, env: 1.6 }),
    twin_towers_nakheel_trim: M.kit.solid({ color: '#ffffff', rough: 0.45, metal: 0.1 }),
    twin_towers_nakheel_lamp: M.kit.solid({ color: '#e6e8e6', rough: 0.4, glow: 1.3, glowColor: '#ffe2b4' }),
  }),
  build(b, lod) {
    const g = b('twin_towers_nakheel_glass'), t = lod ? g : b('twin_towers_nakheel_trim'), fl = { flat: true }
    for (const s of [-1, 1]) {
      const c = core(s); walls(g, c, 0, H - 3.4); lid(t, c, H - 3.4, true, GREY)
      for (let f = 0; f < 24; f += lod ? 4 : 1) { const y = G0 + f * F - 0.9, r = edge(s, f); if (lod) { walls(t, r, y, y + 1.9, { ...fl, col: WHITE }); lid(t, r, y + 1.9, true, WHITE); continue } slab(t, r, y, y + 0.85, WHITE); walls(t, M.grow(r, -0.12), y + 0.85, y + 1.85, { ...fl, col: RAIL }); if (f % 3 === 1) for (const x of [-9, 2]) cube(t, x, s * 16, y + 0.85, 0.25, F - 0.85, 2, WHITE) }
      const top = edge(s, 23); walls(t, M.grow(top, -0.6), G0 + 23 * F, H, { ...fl, col: WHITE, skip: (i, p, q) => p[0] > 8 && q[0] > 8 })
      if (lod) continue
      for (const k of [-8, 4]) slab(t, box4(k - 4, k + 4, ...(s > 0 ? [4, 12] : [-12, -4])), H - 3.4, H - 0.4 + (k > 0 ? 1.6 : 0), k > 0 ? GREY : WHITE)
      if (s > 0) { slab(t, box4(9.5, 13, 3.4, 13), H - 3.4, H - 2.4, WHITE); lid(b('twin_towers_nakheel_lamp'), box4(9.9, 12.6, 3.8, 12.6), H - 2.36, true, lin('#3a94ad')) }
    }
    // the gap: grey metal wall set back, landings behind it
    slab(t, box4(-17, 9, -2.05, 2.05), 0, H - 5, GREY); if (lod) return
    for (let f = 0; f < 23; f++) { const y = G0 + f * F; cube(t, 9.4, 0, y, 1.8, 0.35, 3.2, DARK); cube(t, 9.1, 0, y + 0.7, 0.2, 2.2, 2.2, DARK) }
    const L = b('twin_towers_nakheel_lamp'); for (const s of [-1, 1]) { cube(L, 9.3, s * 1.75, 3, 0.15, H - 10, 0.12); for (const f of [0, 6, 12, 18]) for (const p of along(edge(s, f), 7)) if (p.nx > 0.3) patch(L, p, [[-3, G0 + f * F - 0.95], [3, G0 + f * F - 0.95], [3, G0 + f * F - 0.83], [-3, G0 + f * F - 0.83]], 0.05) }
    // garden wall towards the road, drop-off
    for (const s of [-1, 1]) cube(t, 23, s * 11, 0, 0.5, 1.6, 12, WHITE); slab(t, box4(16, 24, -3, 3), 3.6, 4.2, WHITE); for (const s of [-1, 1]) cube(t, 23.4, s * 2.6, 0, 0.4, 3.6, 0.4, WHITE)
  },
}
