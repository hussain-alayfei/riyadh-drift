// Moon Tower, 133 m, 27 floors, 2013 (published, CTBUH). Corrected Dec 2026: plan, glass, disc, balconies.
// Measured: half-moon plan (flat side to the west, bow towards the road) from the satellite views 2023 and 2025; on photo CTBUH 112577 (dusk, from the north):
// smooth grey-green glass without strong floor lines, circle of the same glass with a thin dark rim (centre 108 m, radius 11 m), roof line highest near the road,
// falling to the west, eight angled balconies on the road-side edge between 62 and 112 m, short bars on the west edge, mast.
// Guess: disc on the south side, entrance, night look. Road on the +x side.
import * as M from './_kf.js'
const { lin, lerp, clamp, face, walls, lid, slab, cube, pairs, bar, mast } = M
const H = 133, F = 4.6, RING = pairs([-22.44, -12.52, 24.81, -16.24, 21.46, 14.37, -25.87, 14.37]), DARK = lin('#3d4543'), PALE = lin('#c9cdc8'), WHITE = lin('#dfe2dc'), ROOF = lin('#b7a98f'), STONE = lin('#c9bda6')
const PTS = [[-18.5, -13.5], [-7, -14.2], [4.5, -10.6], [12.6, -3.8], [15.2, 2.6], [12.8, 8.6], [5.5, 14], [-5.5, 16.6], [-18.5, 16]]
const roof = x => 125.5 + 6.2 * Math.sin(clamp((x + 18.5) / 28) * Math.PI / 2) ** 1.3 - 2.2 * clamp((x - 9.5) / 6) ** 2
const path = n => { const c = M.curve(PTS, n, true), s = [0]; c.forEach((p, i) => { if (i) s.push(s[i - 1] + Math.hypot(p[0] - c[i - 1][0], p[1] - c[i - 1][1])) }); return { c, s, L: s[s.length - 1] } }, FINE = path(8)
/** point on the bow at arc length u, d metres in front of the glass */
const at = (u, d = 0) => { const { c, s, L } = FINE; u = clamp(u, 0, L); let i = 1; while (i < s.length - 1 && s[i] < u) i++; const q = (u - s[i - 1]) / (s[i] - s[i - 1]), w = k => { const a = c[Math.max(0, k - 1)], b = c[Math.min(c.length - 1, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l] }, m = w(i - 1), n = w(i), N = [lerp(m[0], n[0], q), lerp(m[1], n[1], q)]; return { x: lerp(c[i - 1][0], c[i][0], q) + N[0] * d, y: lerp(c[i - 1][1], c[i][1], q) + N[1] * d, n: N } }
export default {
  id: 'moon_tower', name_ar: 'برج القمر', name_en: 'Moon Tower', lat: 24.71888, lon: 46.66796, height: H, rot: 0.3141, replaces: [1304643950],
  sources: ['https://www.openstreetmap.org/way/1304643950', 'https://www.skyscrapercenter.com/building/moon-tower/14453', 'https://commons.wikimedia.org/wiki/File:King_Fahd_Road_Riyadh_SN_2012.JPG'],
  footprint: RING, walls: [PTS, M.oval(4.6, 4.6, 8, 20.5, 2)],
  materials: () => ({
    moon_tower_glass: M.glass({ pane: [1.5, F], tint: [96, 128, 4, 52], vary: 2.5, hl: ['#8d9790', 0.1], vl: ['#7c867f', 0.05], office: [3, F], zones: [[0, 0.3], [110, 0.24]], warm: 0.8, env: 1.8, rough: 0.11 }),
    moon_tower_trim: M.kit.solid({ color: '#ffffff', rough: 0.5, metal: 0.1 }), moon_tower_disc: M.glass({ pane: [1.5, F], tint: [96, 128, 4, 60], vary: 1.5, hl: ['#8d9790', 0.1], vl: ['#7c867f', 0.05], office: [3, F], zones: [[0, 0.1], [133, 0.1]], env: 2, rough: 0.08 }),
    moon_tower_glow: M.kit.solid({ color: '#454d4a', glow: 2.2, glowColor: '#f2f5ff' }), moon_tower_lamps: M.kit.solid({ color: '#efe9dc', glow: 3, glowColor: '#ffe2b4' }),
  }),
  build(b, lod) {
    const g = b('moon_tower_glass'), t = lod ? g : b('moon_tower_trim'), P = lod ? path(2) : path(5), n = P.c.length
    M.sheet(g, [P.c.map(p => [p[0], 0, -p[1]]), P.c.map(p => [p[0], roof(p[0]), -p[1]])], { closed: false, crease: 0.4, uv: (j, i) => [P.s[i], j ? roof(P.c[i][0]) : 0] })
    const w0 = P.c[n - 1], w1 = P.c[0]; face(g, [[w0[0], 0, -w0[1]], [w1[0], 0, -w1[1]], [w1[0], roof(w1[0]), -w1[1]], [w0[0], roof(w0[0]), -w0[1]]], [-1, 0, 0], [[0, 0], [29.5, 0], [29.5, 125.5], [0, 125.5]]); lid(t, P.c, (x, y) => roof(x) - (lod ? 0.2 : 1.6), true, lod ? lin('#e0cfae') : ROOF)
    // the moon on both faces: disc that follows the bow, thin dark rim
    const R = 11.2, cy = 107, na = lod ? 14 : 56, nr = lod ? 1 : 4, B = lod ? g : b('moon_tower_disc')
    for (const cu of [FINE.L * 0.745, FINE.L * 0.235]) { const Q = (r, a, d) => { const p = at(cu + r * Math.cos(a), d); return [[p.x, cy + r * Math.sin(a), -p.y], [p.n[0], 0, -p.n[1]], [cu + r * Math.cos(a), cy + r * Math.sin(a)]] }, quad = (m, r0, r1, a0, a1, d0, d1, col, uv) => { const q = [Q(r0, a0, d0), Q(r1, a0, d1), Q(r1, a1, d1), Q(r0, a1, d0)]; face(m, q.map(v => v[0]), q.map(v => v[1]), uv ? q.map(v => v[2]) : null, col) }
      for (let i = 0; i < na; i++) { const a0 = (i / na) * 2 * Math.PI, a1 = ((i + 1) / na) * 2 * Math.PI; if (!lod) for (let j = 0; j < nr; j++) quad(B, (R * j) / nr, (R * (j + 1)) / nr, a0, a1, 0.25, 0.25, 1, true); quad(lod ? t : b('moon_tower_glow'), R, R + (lod ? 1 : 0.6), a0, a1, 0.35, 0.35, lod ? DARK : 1, false) } }
    mast(t, 11, 6, 128, 141, 0.3, WHITE)
    // angled balconies on the road-side edge: each a slab with a slanted parapet, pointing out of the bow
    const u0 = FINE.L * 0.5; for (let k = 0; k < 8; k++) { const y = 62 + k * 7.1, big = k < 5, d = big ? 3.4 : 1.8, a = at(u0 - 6.5), c = at(u0 + 1.5), e = at(u0 - 1.2, d), f = at(u0 - 5, d * 0.7), q = M.ccw([[a.x, a.y], [f.x, f.y], [e.x, e.y], [c.x, c.y]]); if (lod) { if (k % 2 === 0) slab(t, q, y, y + 3, PALE); continue } slab(t, q, y, y + 0.7, PALE); walls(t, M.grow(q, 0.12), y + 0.4, y + 2, { flat: true, col: k % 2 ? DARK : lin('#59625e') }); lid(t, M.grow(q, 0.12), y + 2, true, DARK) }
    if (lod) return
    // short bars on the west edge, thin edge of the roof, plant
    for (let y = 9; y < 122; y += F) for (const u of [FINE.L - 5.4, 0.4]) { const p = at(u, 0.15), q = at(u + 5, 0.15); bar(t, [p.x, y, -p.y], [q.x, y, -q.y], 0.35, 0.9, WHITE) }
    for (let i = 0; i < n - 1; i++) { const p = P.c[i], q = P.c[i + 1]; bar(t, [p[0], roof(p[0]), -p[1]], [q[0], roof(q[0]), -q[1]], 0.5, 0.45, PALE) }
    for (const [x, y, w, h, d] of [[-13, 9, 8, 3, 6], [-13, -4, 8, 2.4, 9], [-3, 3, 7, 2.6, 8]]) cube(t, x, y, roof(x) - 1.6, w, h, d, WHITE)
    // foot: glass lobby, stone sill, round canopy towards the road, low wing on the north side
    const l = b('moon_tower_lamps'); for (let u = 2; u < FINE.L - 2; u += 5.2) { const p = at(u, 0.4); cube(t, p.x, p.y, 0, 0.7, 6.4, 0.7, STONE); const q = at(u + 2.6, 0.3); cube(l, q.x, q.y, 6.1, 0.8, 0.2, 0.4, 1, Math.atan2(-q.n[0], q.n[1])) } for (let u = 0; u < FINE.L - 0.1; u += FINE.L / 24) { const p = at(u, 0.3), q = at(u + FINE.L / 24, 0.3); bar(t, [p.x, 6.9, -p.y], [q.x, 6.9, -q.y], 0.8, 1, STONE) }
    t.cyl(20.5, 4.8, -2, 4.8, 4.8, 0.7, 24, WHITE); t.cyl(20.5, 0, -2, 0.5, 0.5, 4.8, 8, PALE); for (let i = 0; i < 6; i++) cube(l, 20.5 + 3.4 * Math.cos(i), 2 + 3.4 * Math.sin(i), 4.7, 0.5, 0.1, 0.5)
  },
}
