// Burj Rafal. 307.9 m to the mast tips, 68 floors, 2014 (published, CTBUH); roof about 250 m (published, scraperbase).
// Measured: plan and place from the OSM outline; four lobes, seams, scalloped top and masts from photos (below).
// Guess: how deep the seams are, height of the sandstone drum (26 m) and wing (19 m), colour of single panes.
// Photos looked at (not used in the game): CTBUH 1420, 48068, 32788, 36963, 4042, 22821 and 105432 (about 2022).
import * as M from './_kf.js'
const { lin, walls, lid, slab, cube, loft, scale, along, patch, ledge, mast, oval, clamp } = M
const ROOF = 250, W = 28.7, STONE = lin('#d3b182'), STONE2 = lin('#c39f6e'), WHITE = lin('#e9eef0'), DECK = lin('#8d8a84'), DARK = lin('#33495a')
// one quarter of the plan, from the notch at the narrow end to the seam in the middle of the broad side
const Q = [[23.9, 0], [28.7, 7.4], [25.4, 10.6], [20.6, 13.5], [15.6, 15.8], [10.2, 17.5], [5, 18.4], [0.75, 18.6], [0.75, 17.1]]
const RING = [...Q, ...Q.slice().reverse().map(([x, y]) => [-x, y]), ...Q.slice(1).map(([x, y]) => [-x, -y]), ...Q.slice(1).reverse().map(([x, y]) => [x, -y])]
const top = ([x]) => { const t = clamp(Math.abs(x) / W); return ROOF - 9.5 * (1 - t) ** 1.7 + (t > 0.93 ? -1.5 : 0) } // each lobe rises to its outer side
const SEAM = i => { const [x] = RING[i], [q] = RING[(i + 1) % RING.length]; return Math.abs(x) < 1 && Math.abs(q) < 1 }
const DRUM = oval(13.5, 13.5, 30, 42, 3), WING = M.curve(M.pairs([46, -12, 56.8, -15.5, 72.6, -13.2, 81, -8.4, 86.6, -1.8, 90.3, 5.9, 92, 14.2, 90, 29.1, 86.5, 44.2, 81.2, 55.8, 73.4, 67.9, 59, 74.9, 46.9, 74.2, 35.7, 68.4, 30.9, 62.5, 27.5, 55.3, 25.6, 48.8, 22.2, 36.2, 19.3, 19.9, 17, 15.8, 34, 12]), 3)
export default {
  id: 'burj_rafal', name_ar: 'برج رافال', name_en: 'Burj Rafal', lat: 24.792398, lon: 46.632341, height: 307.9, rot: 0.1634, replaces: [636647624, 636647621],
  sources: ['https://www.openstreetmap.org/way/636647624', 'https://www.skyscrapercenter.com/building/burj-rafal/9554', 'https://en.wikipedia.org/wiki/Burj_Rafal'],
  footprint: M.pairs([28.9, -8.9, 38.8, -10.2, 56.8, -15.5, 72.6, -13.2, 81, -8.4, 86.6, -1.8, 90.3, 5.9, 92, 14.2, 90, 29.1, 86.5, 44.2, 81.2, 55.8, 73.4, 67.9, 59, 74.9, 46.9, 74.2, 35.7, 68.4, 27.5, 55.3, 22.2, 36.2, 16.9, 15, 6.2, 18.2, -8.5, 18.6, -23.3, 11.2, -28.8, 5.8, -28.8, -7.7, -16.9, -14.8, -0.8, -18.6, 14.9, -16.2]),
  materials: () => ({
    burj_rafal_glass: M.glass({ pane: [1.55, 3.68], tint: [201, 209, 22, 69], vary: 4, hl: ['#f2f6f8', 0.26], vl: ['#a9b9c4', 0.07], office: [3.1, 3.68], zones: [[60, 0.06], [100, 0.5], [225, 0.45], [240, 0.12]], dark: [[88, 96], [150, 154], [200, 204]], warm: 0.93, glow: 1.3, env: 1.7 }),
    burj_rafal_stone: M.cladding({ color: '#d8b88a', size: [1.6, 0.9], joint: 0.22, vary: 0.05, rough: 0.85, metal: 0, env: 0.8, glow: 0.16, glowColor: '#ffb765' }),
    burj_rafal_trim: M.kit.solid({ color: '#ffffff', rough: 0.45, metal: 0.3 }),
    burj_rafal_warm: M.kit.solid({ color: '#51606a', rough: 0.2, metal: 0.6, glow: 1.5, glowColor: '#ffbe6e' }),
  }),
  build(b, lod) {
    const g = b('burj_rafal_glass'), t = b('burj_rafal_trim'), pick = (r, k) => (lod ? r.filter((_, i) => i % 2 === 0 || SEAM(i) || SEAM((i + r.length - 1) % r.length)) : r).map(p => [p[0] * k, p[1] * k])
    const R0 = pick(RING, 1), R1 = pick(RING, 0.955), seam = i => { const p = R0[i], q = R0[(i + 1) % R0.length]; return Math.abs(p[0]) < 1 && Math.abs(q[0]) < 1 }
    loft(g, [[0, R0], [R0.map(p => top([p[0]])), R1]], { crease: 0.75, skip: (j, i) => seam(i) })
    loft(t, [[0, R0], [R0.map(() => ROOF - 9), R1]], { flat: true, col: DARK, skip: (j, i) => !seam(i) })
    lid(t, R1, 239, true, DECK)
    for (const s of [-1, 1]) mast(t, 15 * s, 0, 239, 307.9, 0.75, WHITE)
    const far = r => r.filter((_, i) => i % 3 === 0)
    if (lod) { walls(t, DRUM.filter((_, i) => i % 3 === 0), 0, 26, { flat: true, col: STONE, smooth: true }); lid(t, DRUM.filter((_, i) => i % 3 === 0), 26, true, STONE2); walls(t, far(WING), 0, 19, { flat: true, col: STONE2 }); lid(t, far(WING), 19, true, DECK); return }
    loft(t, [[239, R1], [R0.map(p => top([p[0]])), R1]], { flat: true, col: lin('#9aa6ad'), flip: true }) // inside of the crown
    loft(t, [[R0.map(p => top([p[0]])), R1], [R0.map(p => top([p[0]]) + 0.35), scale(R1, 0.985)]], { flat: true, col: WHITE })
    slab(t, M.box4(-9, 9, -6, 6), 239, 244, lin('#7f868a')); for (const s of [-1, 1]) cube(t, 15 * s, 0, 239, 3, 2.5, 3, WHITE)
    // sandstone drum with rows of triangles, points up and points down in turn
    const st = b('burj_rafal_stone'), w = b('burj_rafal_warm')
    walls(st, DRUM, 0, 26, { smooth: true }); lid(st, DRUM, 25, true, 0.8); ledge(t, DRUM, 25.7, 0.35, 0.5, STONE)
    for (let k = 0; k < 5; k++) for (const p of along(DRUM, 3.0)) { const h = 5.4 + k * 4.1, u = k % 2 ? 0.7 : -0.7; patch(w, p, [[u - 1.05, h], [u + 1.05, h], [u, h + 2.6]], 0.1) }
    for (const p of along(DRUM, 4.2)) patch(w, p, [[-1.5, 0.3], [1.5, 0.3], [1.5, 4], [-1.5, 4]], 0.1)
    // curved wing with a grid of deep windows and an open pergola on the roof
    walls(st, WING, 0, 15); walls(st, WING, 15, 15.9); lid(st, WING, 15, true, 0.75)
    for (const p of along(WING, 4.4)) { for (const h of [0.6, 5.5, 10.4]) patch(w, p, [[-1.45, h], [1.45, h], [1.45, h + 3.3], [-1.45, h + 3.3]], 0.1, h > 1 ? 0.8 : 1); cube(st, p.x - p.nx * 0.6, p.y - p.ny * 0.6, 15, 0.7, 3.2, 1, 1, p.a, 15) }
    ledge(st, M.grow(WING, -1.1), 18.2, 1.3, 0.9)
    slab(st, M.oval(6, 9, 20, 62, 42), 15, 15.6, 1); lid(w, M.oval(5.4, 8.4, 20, 62, 42), 15.75, true, lin('#4fb9c9'))
    // folded glass canopy at the entrance (road side)
    for (let i = -4; i < 4; i++) { const x0 = 38 + i * 3.4, h = q => 6 + (Math.abs(q % 2) ? 1.5 : 0), P = [[x0, h(i), 10.2], [x0 + 3.4, h(i + 1), 10.2], [x0 + 3.4, h(i + 1) + 0.6, 21], [x0, h(i) + 0.6, 21]]; M.face(g, P, [0, 1, 0.1], [[0, 0], [3.4, 0], [3.4, 8], [0, 8]]); M.face(t, P.map(v => [v[0], v[1] - 0.12, v[2]]), [0, -1, 0], null, WHITE); if (i % 2 === 0) { M.bar(t, [x0, 0, 20], [x0, h(i) + 0.5, 20], 0.4, 0.4, WHITE); cube(w, x0, -19, 4.2, 0.6, 1.2, 0.6) } }
    walls(t, M.grow(scale(RING, 1), 0.15), 0, 0.9, { flat: true, col: lin('#6c6f70') })
  },
}
