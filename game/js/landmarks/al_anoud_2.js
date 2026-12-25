// Al Anoud Tower 2 (south tower of the pair). 155 m (published, OpenStreetMap). Rebuilt Dec 2026: the older shape was a guess, a clear photo now exists.
// Measured on photo king_fahd_road/11.jpg (Aug 2025, from the Kingdom Centre bridge) and the satellite views 2023 and 2025: quarter-circle outline, upright edge to the
// road, curve falling to the east; white metal cap from 114 m with a round eye on the north and south face, glass below, raised middle with white ribs up to 94 m under
// a ledge, glass boxes at both ends (east 76 m, west 112 m), a channel along the roof. Night: dotted cyan lines on the upright edges, small lights over the whole head, photo 05.jpg
// (Sept 2026). Guess: south face (like the north face), street level. Road on the -x side.
import * as M from './_kf.js'
const { lin, lerp, walls, lid, slab, cube, box4, face, patch, bar } = M
const WHITE = lin('#d9dcdd'), PALE = lin('#aeb6b9'), DARK = lin('#22302f'), DECK = lin('#8d9192'), F = 3.9
/** the family shape of both towers. halves: [{ a: upright edge, f: foot of the curve, top, eye }], SH: height of the foot; CAP: white from here on the faces, WH: on the
 *  roof curve; mid: [x0, x1, h] raised middle; boxes: [[x0, x1, h]]; D: half depth; (cx, cy): centre */
export function fish(b, lod, id, { cx = 0, cy = 0, D, halves, SH, CAP, WH, mid, boxes, sides = [1, -1] }) {
  const g = b(id + '_glass'), t = lod ? g : b(id + '_white'), k = c => (lod ? c.map(v => v * 1.9) : c), P = (x, y, h) => [cx + x, h, -(cy + y)], n = lod ? 6 : 18
  for (const q of halves) {
    const Y = x => SH + (q.top - SH) * Math.sqrt(Math.max(0, 1 - ((x - q.a) / (q.f - q.a)) ** 2)), X = Array.from({ length: n + 1 }, (_, i) => q.a + (q.f - q.a) * Math.sin((i / n) * Math.PI / 2)), up = Math.sign(q.f - q.a)
    for (let i = 0; i < n; i++) { const [p, r] = [X[i], X[i + 1]], [hp, hr] = [Y(p), Y(r)]
      for (const s of [1, -1]) { const y = s * D, N = [0, 0, -s], uv = (x, h) => [x + 70, h]; const gp = Math.min(hp, CAP), gr = Math.min(hr, CAP); face(g, [P(p, y, 0), P(r, y, 0), P(r, y, gr), P(p, y, gp)], N, [uv(p, 0), uv(r, 0), uv(r, gr), uv(p, gp)]); if (hp > CAP) face(t, [P(p, y, CAP), P(r, y, gr), P(r, y, hr), P(p, y, hp)], N, null, k(WHITE)) }
      const l = Math.hypot(r - p, hr - hp), N = [((hp - hr) / l) * up, Math.abs(r - p) / l, 0], strip = (B, y0, y1, d, col, uv) => face(B, [P(p, y0, hp + d), P(r, y0, hr + d), P(r, y1, hr + d), P(p, y1, hp + d)], N, uv ? [[0, hp], [0, hr], [2 * D, hr], [2 * D, hp]] : null, col)
      if ((hp + hr) / 2 < WH) strip(g, -D, D, 0, 1, true); else { strip(t, -D, D, 0, k(WHITE)); if (!lod) strip(t, -D * 0.3, D * 0.3, 0.12, i % 3 ? DARK : PALE) }
      if (!lod) for (const s of [1, -1]) for (const y of [D, D * 0.32]) bar(t, P(p, s * y, hp + 0.2), P(r, s * y, hr + 0.2), 0.4, 0.5, WHITE) }
    walls(g, up > 0 ? [[cx + q.a, cy + D], [cx + q.a, cy - D]] : [[cx + q.a, cy - D], [cx + q.a, cy + D]], 0, CAP, { open: true }); face(t, [P(q.a, D, CAP), P(q.a, -D, CAP), P(q.a, -D, q.top), P(q.a, D, q.top)], [-up, 0, 0], null, k(PALE))
    if (q.eye) for (const s of [1, -1]) { const [ex, eh, er] = q.eye, m = lod ? 8 : 28, y = s * (D + 0.15), Q = (r, a) => P(ex + r * Math.cos(a), y, eh + r * Math.sin(a)); for (let i = 0; i < m; i++) { const a = (i / m) * 2 * Math.PI, c = ((i + 1) / m) * 2 * Math.PI; face(t, [Q(0, a), Q(er, a), Q(er, c), Q(er, c)], [0, 0, -s], null, k(lin('#5b6063'))); if (!lod) bar(t, Q(er, a), Q(er, c), 0.35, 0.5, DARK) } }
  }
  for (const [x0, x1, h] of boxes) { const r = box4(cx + x0, cx + x1, cy - D - 0.6, cy + D + 0.6); walls(g, r, 0, h); lid(t, r, h, true, k(DECK)) }
  for (const s of sides) { const y0 = s * D, y1 = s * (D + 1.5), r = box4(cx + mid[0], cx + mid[1], cy + Math.min(y0, y1), cy + Math.max(y0, y1)); walls(g, r, 0, mid[2]); lid(t, r, mid[2], true, k(WHITE)); if (lod) slab(t, box4(cx + mid[0] - 1.5, cx + mid[1] + 1.5, cy + Math.min(y0, s * (D + 3)), cy + Math.max(y0, s * (D + 3))), mid[2], mid[2] + 1.4, k(WHITE)) }
  if (lod) return
  const L = b(id + '_red')
  for (const q of halves) for (const s of [1, -1]) for (let h = mid[2] + 5; h < q.top - 4; h += F) for (let x = Math.min(q.a, q.f) + 1.6; x < Math.max(q.a, q.f) - 1; x += 2.5) { const y = SH + (q.top - SH) * Math.sqrt(Math.max(0, 1 - ((x - q.a) / (q.f - q.a)) ** 2)), e = q.eye; if (h + 2.6 < y && (!e || Math.hypot(x - e[0], h - e[1]) > e[2] + 1.4)) patch(L, { x: cx + x, y: cy + s * D, nx: 0, ny: s }, [[-0.42, h], [0.42, h], [0.42, h + 1], [-0.42, h + 1]], 0.12) } // small lights over the whole head
  const wall = (x, s, d) => ({ x: cx + x, y: cy + s * (D + d), nx: 0, ny: s })
  for (const s of sides) {
    const y1 = s * (D + 1.5), m = 8; for (let i = 0; i <= m; i++) cube(t, cx + lerp(mid[0], mid[1], i / m), cy + y1 + s * 0.25, 5, 0.32, mid[2] - 5, 0.5, WHITE, 0, 15)
    slab(t, box4(cx + mid[0] - 1.6, cx + mid[1] + 1.6, cy + Math.min(s * D, s * (D + 3.6)), cy + Math.max(s * D, s * (D + 3.6))), mid[2], mid[2] + 0.7, WHITE); for (let i = 0; i <= 12; i++) cube(t, cx + lerp(mid[0], mid[1], i / 12), cy + s * (D + 2.4), mid[2] - 1.5, 0.3, 1.5, 1.9, PALE, 0, 47)
    // sun rails beside the raised middle and on the end boxes
    for (let h = 9; h < mid[2] - 2; h += F) for (const x of [mid[0] - 2.4, mid[1] + 2.4]) cube(t, cx + x, cy + s * (D + 0.45), h, 4.4, 0.28, 0.9, DARK, 0, 63)
    for (const [x0, x1, H] of boxes) for (let h = 9; h < H - 1; h += F) cube(t, cx + (x0 + x1) / 2, cy + s * (D + 0.95), h, x1 - x0 + 0.6, 0.28, 0.7, DARK, 0, 63)
    for (const x of [mid[0], mid[1]]) for (let h = 10; h < mid[2] - 2; h += F) patch(L, wall(x, s, 1.62), [[-0.45, h], [0.45, h], [0.45, h + 1.5], [-0.45, h + 1.5]], 0.32)
  }
  for (const [x0, x1, H] of boxes) for (const s of [1, -1]) for (let h = 8; h < H; h += F) { const e = Math.abs(x0) > Math.abs(x1) ? x0 : x1; cube(L, cx + e, cy + s * (D + 0.6), h, 0.7, 1.5, 0.7) }
  // street level: glass hall behind columns, canopy
  const lo = Math.min(...boxes.map(q => q[0])), hi = Math.max(...boxes.map(q => q[1])), R = box4(cx + lo, cx + hi, cy - D - 0.6, cy + D + 0.6); for (const p of M.along(R, 5.6)) { patch(t, p, [[-2.4, 0], [2.4, 0], [2.4, 5.4], [-2.4, 5.4]], 0.35, lin('#26393a')); cube(t, p.x - p.ny * p.w / 2 + p.nx * 0.7, p.y + p.nx * p.w / 2 + p.ny * 0.7, 0, 0.8, 6, 0.8, WHITE, 0, 15) } M.ledge(t, R, 6, 1.2, 0.9, WHITE)
}
export const looks = (id, seed) => ({
  [id + '_glass']: M.glass({ pane: [1.5, F], tint: [178, 188, 32, 43], vary: 3, hl: ['#4f8a8c', 0.12], vl: ['#4b7f82', 0.07], office: [3, F], zones: [[0, 0.24], [112, 0.18]], warm: 0.6, env: 1.8, seed }),
  [id + '_white']: M.kit.solid({ color: '#ffffff', rough: 0.45, metal: 0.25 }), [id + '_red']: M.kit.solid({ color: '#cfdcdc', glow: 3.4, glowColor: '#4fdcf0' }),
})
export default {
  id: 'al_anoud_2', name_ar: 'برج العنود 2', name_en: 'Al Anoud Tower 2', lat: 24.70637, lon: 46.67559, height: 155, rot: 0.3568, replaces: [1380326960],
  sources: ['https://www.openstreetmap.org/way/1380326960', 'https://www.skyscrapercenter.com/building/princess-alanood-investment-towers/29099'],
  footprint: [[29.66, 14], [-29.76, 14], [-29.65, -14], [29.76, -14]], materials: () => looks('al_anoud_2', 5),
  build(b, lod) { fish(b, lod, 'al_anoud_2', { D: 12.4, SH: 76, CAP: 114, WH: 114, halves: [{ a: -26, f: 27, top: 152, eye: [-15.4, 123.5, 3.6] }], mid: [-16.5, 15.5, 94], boxes: [[-29.7, -26, 112], [25.5, 29.7, 76]] }); const t = b(lod ? 'al_anoud_2_glass' : 'al_anoud_2_white'); M.mast(t, -25, 0, 150, 155, 0.25, WHITE) },
}
