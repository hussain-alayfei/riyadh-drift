// ETLAL Residence. 165 m, 40 floors (published, CTBUH). Plan: crescent of 65 x 33 m from OSM.
// Measured: satellite view 8 Dec 2025 (finished, pale roof surfaces at both ends, round glass roof in the hollow); photo king_fahd_road/10.jpg (Jan 2023, brown
// with upright lines, crane on top). Facade from the drawing CTBUH 97649: upright gold-brown strips of different length over blue glass, open jagged top,
// pushed-out glass boxes and planted openings at mid height, a tall opening near the ground. Guess: place of each strip, the hollow side, light at night.
import * as M from './_kf.js'
const { lin, walls, lid, slab, cube, along, patch, bar } = M
const H = 165, F = 3.9, ROOF = 154, GOLD = [lin('#b98a45'), lin('#a87a39'), lin('#c79a55')], PALE = lin('#d9c8a8'), DARK = lin('#2c2a28'), GREEN = [lin('#4e7436'), lin('#6c8c42')], BLUE = lin('#8fb3c4')
const R = [[-31.5, -18.5], [-24.1, -18.8], [-23.7, -11.3], [-23.2, -7.8], [-22, -4.1], [-20, -1.2], [13.6, -0.3], [16.9, -3.5], [19.4, -7.5], [21.4, -11.4], [23.1, -18.8], [34, -16.9], [32.3, -11.8], [30.6, -7.7], [27.9, -2.9], [24.8, 1.7], [21.8, 4.8], [17.3, 8.2], [12.3, 10.9], [6.3, 12.9], [-0.9, 13.7], [-6, 13.7], [-11.8, 12.4], [-18.2, 10.7], [-23.8, 6.8], [-26.4, 3.9], [-29.1, -0.9], [-30.6, -8.1]]
const MID = [82, 98]
export default {
  id: 'etlal_residence', name_ar: 'برج إطلال', name_en: 'ETLAL Residence', lat: 24.674846, lon: 46.690126, height: H, rot: -0.7587, replaces: [1470059617],
  sources: ['https://www.openstreetmap.org/way/1470059617', 'https://www.skyscrapercenter.com/building/etlal-residence/31803'],
  footprint: R,
  materials: () => ({
    etlal_residence_glass: M.glass({ pane: [1.5, F], tint: [202, 212, 24, 42], vary: 8, hl: ['#d3c5a8', 0.55], vl: ['#8a6a3c', 0.12], office: [3, F], zones: [[0, 0.42], [160, 0.42]], warm: 0.92, env: 1.7 }),
    etlal_residence_trim: M.kit.solid({ color: '#ffffff', rough: 0.5, metal: 0.25 }),
    etlal_residence_lamp: M.kit.solid({ color: '#cbb692', rough: 0.4, glow: 1.6, glowColor: '#ffce8a' }),
  }),
  build(b, lod) {
    const g = b('etlal_residence_glass'), t = lod ? g : b('etlal_residence_trim'), r = lod ? R.filter((_, i) => i % 2 === 0 || i === 11) : R, core = M.grow(r, -2.6), fl = { flat: true }; let k = 77; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647
    walls(g, r, 0, MID[0], { smooth: true }); walls(g, core, MID[0], MID[1], { smooth: true }); lid(t, r, MID[0], true, PALE); lid(t, r, MID[1], false, PALE); walls(g, r, MID[1], ROOF, { smooth: true }); lid(t, r, ROOF, true, PALE)
    // gold strips, each some floors long, moved sideways from run to run
    const P = along(R, lod ? 9 : 2.15), top = P.map((_, i) => ROOF + 4 + (H - ROOF - 4) * Math.abs(Math.sin(i * 0.37)) * (0.7 + 0.3 * rnd()))
    P.forEach((p, i) => { for (const [a, z] of [[4, MID[0]], [MID[1], top[i]]]) { let y = a; while (y < z - 1) { const n = lod ? 40 : F * (2 + Math.floor(rnd() * 5)), e = Math.min(z, y + n), u = lod ? 0 : (rnd() - 0.5) * 1.1, w = lod ? 2.6 : 0.75 + rnd() * 0.25; if (lod || rnd() > 0.08) cube(t, p.x - p.ny * u + p.nx * 0.2, p.y + p.nx * u + p.ny * 0.2, y, w, e - y, 0.55, GOLD[Math.floor(rnd() * 3)], p.a, lod ? 16 : 31); y = e } } })
    if (lod) return
    // open top: rails between the strips
    for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length], p = P[i], y = Math.min(top[i], top[(i + 1) % P.length]) - 0.5; for (const h of [ROOF + 3.6, y]) if (h < H) bar(t, [p.x, h, -p.y], [q.x, h, -q.y], 0.5, 0.6, GOLD[i % 3]) }
    walls(t, core, ROOF, ROOF + 2.6, { ...fl, col: PALE }); for (const [x, y] of [[-26, -6], [26, -8], [0, 7]]) cube(t, x, y, ROOF, 7, 4.4, 5, PALE, y > 0 ? 0 : x > 0 ? -1.1 : 1.1)
    // planted openings: dark recess with a parapet, on the outer side
    const hole = (s, w, y, h) => { const p = along(R, 1).filter(q => q.ny > -0.2 && Math.hypot(q.x, q.y) > 12), q = p[Math.floor(s * p.length)]; cube(t, q.x + q.nx * 0.1, q.y + q.ny * 0.1, y, w, h, 1.4, DARK, q.a, 31); cube(t, q.x + q.nx * 0.6, q.y + q.ny * 0.6, y - 0.4, w + 0.8, 1.3, 1, GOLD[0], q.a, 63); cube(t, q.x + q.nx * 0.6, q.y + q.ny * 0.6, y + h, w + 0.8, 0.8, 1, GOLD[0], q.a, 63); for (let i = 0; i < w / 2; i++) { const u = -w / 2 + 1 + i * 2; cube(t, q.x - q.ny * u + q.nx, q.y + q.nx * u + q.ny, y + 0.9, 1.3, 0.7 + rnd() * 1.3, 0.8, GREEN[i % 2], q.a, 31) } }
    hole(0.52, 12, 16, 13); hole(0.3, 8, 34, 7); hole(0.68, 9, 60, 7); hole(0.42, 13, 119, 7); hole(0.78, 8, 108, 7); hole(0.14, 8, 112, 7); hole(0.22, 7, 134, 7)
    // the open belt: slabs, pushed-out glass boxes turned a little, plants
    for (let y = MID[0] + F; y < MID[1] - 1; y += F) { lid(t, M.grow(R, -0.4), y, true, PALE); lid(t, M.grow(R, -0.4), y - 0.5, false, PALE); walls(t, M.grow(R, -0.4), y - 0.5, y, { ...fl, col: PALE }) }
    along(R, 13).forEach((p, i) => { const j = i % 4, y = MID[0] + j * F, a = p.a + (rnd() - 0.5) * 0.35, w = 9 + rnd() * 4, c = Math.cos(a), s = Math.sin(a), d = 1.6 + rnd() * 1.4, B = [[-w / 2, -3], [w / 2, -3], [w / 2, 3], [-w / 2, 3]].map(([u, v]) => [p.x + p.nx * (d - 1.6) + u * c - v * s, p.y + p.ny * (d - 1.6) + u * s + v * c]); walls(g, B, y + 0.2, y + F - 0.1); slab(t, M.grow(M.ccw(B), 0.25), y + F - 0.1, y + F + 0.3, PALE); lid(t, B, y + 0.2, false, PALE); for (const u of [-w / 3, 0, w / 3]) cube(t, p.x + p.nx * (d - 0.8) + u * c, p.y + p.ny * (d - 0.8) + u * s, y + F + 0.3, 1.2, 0.8 + rnd(), 1, GREEN[i % 2], a, 31) })
    // hollow side: low house with a round glass roof
    slab(t, [[-19, -24], [17, -24], [13, -3], [-17, -3]], 0, 9, PALE); g.cyl(-2, 9, 13.5, 7.6, 6.8, 1.6, 28, BLUE); b('etlal_residence_lamp').cyl(-2, 9, 13.5, 7.9, 7.9, 0.4, 28, 1, true)
    const L = b('etlal_residence_lamp'); for (const p of along(R, 5)) { patch(t, p, [[-2.4, 0], [2.4, 0], [2.4, 0.8], [-2.4, 0.8]], 0.3, PALE); if (p.ny > -0.3) { cube(L, p.x + p.nx * 0.3, p.y + p.ny * 0.3, 3.7, 3.4, 0.25, 0.3, 1, p.a); cube(L, p.x - p.nx * 0.2, p.y - p.ny * 0.2, MID[1] - 0.3, 3, 0.2, 0.4, 1, p.a, 48) } }
  },
}
