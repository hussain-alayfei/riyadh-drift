// Burj Ramla (residences), Al Yasmin. 150 m, 37 floors, 2023, Nikken Sekkei (published, CTBUH; ERGA says 35 floors).
// Measured: plan and place from OSM; satellite views 2023 and 2025: four blocks with a cross-shaped gap, dark blue roofs with pale edges, a big slatted roof over
// the garden on the south side. Facade from CTBUH picture 106258: pinkish stone balconies with planting, slim blue-grey glass strip in the middle, wooden slats.
// Guess: order of the balconies, light at night, the north side (built like the south side).
import * as M from './_kf.js'
const { lin, walls, lid, slab, cube, box4, along, patch } = M
const H = 150, F = 3.95, G0 = 7, ROOF = 146.4, STONE = lin('#c79f88'), SOFF = lin('#a98472'), RAIL = lin('#86989a'), PALE = lin('#dccfc0'), BLUE = lin('#33465a'), WOOD = lin('#8d6646'), GREEN = [lin('#3f5e2a'), lin('#5f7434'), lin('#33502a')], CON = lin('#8e8b86')
const Q = [[1, 1], [1, -1], [-1, -1], [-1, 1]], blk = ([sx, sy], d = 0) => M.ccw([[sx * (1.7 - d), sy * (1.5 - d)], [sx * (19.6 + d), sy * (1.5 - d)], [sx * (19.6 + d), sy * (15.4 + d)], [sx * (1.7 - d), sy * (15.4 + d)]])
export default {
  id: 'burj_ramla', name_ar: 'برج رملة', name_en: 'Burj Ramla', lat: 24.809444, lon: 46.624632, height: H, rot: 0.4213, replaces: [1308583182],
  sources: ['https://www.openstreetmap.org/way/1308583182', 'https://www.skyscrapercenter.com/building/burj-ramla/29255'],
  footprint: box4(-22.1, 22.1, -17.9, 17.9),
  materials: () => ({
    burj_ramla_glass: M.glass({ pane: [2.1, F], tint: [205, 215, 16, 34], vary: 7, hl: ['#b8917b', 1.05], vl: ['#b8917b', 0.5], office: [4.2, F], zones: [[0, 0.42], [150, 0.42]], warm: 0.95, env: 1.5 }),
    burj_ramla_strip: M.glass({ pane: [1.1, F], tint: [205, 214, 20, 58], vary: 4, hl: ['#8898a4', 0.12], vl: ['#7f8f9b', 0.08], office: [2.2, F], zones: [[0, 0.3], [150, 0.3]], warm: 0.4, env: 1.9 }),
    burj_ramla_trim: M.kit.solid({ color: '#ffffff', rough: 0.7 }),
    burj_ramla_lamp: M.kit.solid({ color: '#d9c4b0', rough: 0.4, glow: 1.6, glowColor: '#ffd49a' }),
  }),
  build(b, lod) {
    const g = b('burj_ramla_glass'), t = lod ? g : b('burj_ramla_trim'), st = lod ? g : b('burj_ramla_strip'), fl = { flat: true }
    walls(st, box4(-18, 18, -13.6, 13.6), 0, ROOF - 3); let k = 11; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647
    Q.forEach((q, n) => {
      const [sx, sy] = q; walls(g, blk(q), 0, ROOF); lid(t, blk(q), ROOF - 1, true, BLUE); walls(t, blk(q, 0.3), ROOF - 1.4, H - 1.6, { ...fl, col: PALE }); walls(t, blk(q, 0), ROOF - 1.4, H - 1.6, { ...fl, inside: true, col: PALE })
      // balconies wrap the outer corner; every other floor they reach further along the broad or the narrow side
      for (let f = 0; f < 35; f += lod ? 6 : 1) {
        const y = G0 + f * F, wide = (f + n) % 2, a = wide ? 2.6 : 8.4, c = wide ? 7.6 : 2.2, o = 2.4, R = M.ccw([[sx * a, sy * 15.4], [sx * a, sy * (15.4 + o)], [sx * (19.6 + o), sy * (15.4 + o)], [sx * (19.6 + o), sy * c], [sx * 19.6, sy * c], [sx * 19.6, sy * 15.4]])
        if (lod) { slab(t, R, y - 0.6, y + 1, STONE); continue }
        walls(t, R, y - 0.5, y + 0.55, { ...fl, col: STONE }); lid(t, R, y + 0.55, true, SOFF); lid(t, R, y - 0.5, false, SOFF); walls(t, M.grow(R, -0.1), y + 0.55, y + 1.2, { ...fl, col: RAIL, skip: (i, p, r) => (Math.abs(p[1]) < 15.5 && Math.abs(r[1]) < 15.5 && Math.abs(p[0]) < 19.7) })
        for (const p of along(R, 3.4)) { if (Math.abs(p.nx) + Math.abs(p.ny) < 0.5 || Math.max(Math.abs(p.x) - 19.6, Math.abs(p.y) - 15.4) < 2) continue; if (rnd() < 0.5) { const h = 0.9 + rnd() * 1.5; cube(t, p.x - p.nx * 0.5, p.y - p.ny * 0.5, y + 0.55, 1.4 + rnd() * 2, h, 0.9 + rnd() * 0.5, GREEN[Math.floor(rnd() * 3)], p.a + (rnd() - 0.5) * 0.3, 31) } }
      }
    })
    // garden roof of white slats on the south side
    const X = [-20, 21], Y = [-40, -18.4]; if (lod) { slab(t, box4(X[0], X[1], Y[0], Y[1]), 5.4, 6.4, PALE); return }
    for (let i = 0; i <= 24; i++) cube(t, X[0] + ((X[1] - X[0]) * i) / 24, (Y[0] + Y[1]) / 2, 5.6, 0.35, 0.7, Y[1] - Y[0], lin('#efece6'), 0, 31); for (const y of [Y[0], -29, Y[1]]) cube(t, 0.5, y, 5, 41, 0.6, 0.4, WOOD); for (const x of [-19, -6, 7, 20]) for (const y of [-39, -29]) cube(t, x, y, 0, 0.5, 5, 0.5, WOOD)
    // entrance: concrete frame, slats, trees
    slab(t, box4(-4, 4, -45, -38), 4.2, 5, CON); for (const s of [-1, 1]) { slab(t, box4(...(s > 0 ? [3.2, 4] : [-4, -3.2]), -45, -38), 0, 4.2, CON); for (let i = 0; i < 14; i++) cube(t, s * (6 + i * 0.7), -41, 0, 0.18, 4 + (i % 3) * 0.7, 0.18, WOOD, 0, 31) }
    const L = b('burj_ramla_lamp'); for (const s of [-1, 1]) for (let f = 2; f < 35; f += 1) if (f % 3 === 0) cube(L, 0, s * 13.7, G0 + f * F - 0.4, 2.6, 0.2, 0.15); for (const y of [-41.5]) L.box(0, 4.16, -y, 6, 0.06, 5, 0, 1, 0, 32)
    for (const q of Q) for (const p of along(blk(q), 5)) patch(t, p, [[-2.2, 0.2], [2.2, 0.2], [2.2, 1], [-2.2, 1]], 0.12, CON)
  },
}
