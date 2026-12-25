// Al Nakhlah Tower (Palm Tower). 122 m, 27 floors, 2016 (published, CTBUH and Wikipedia list).
// Measured: slab 81 x 16 m and its place from OSM; white frame, dark glass box in front of it, roof garden with a glass roof and palms on top of the
// box, plant deck: satellite views 2023 and 2025 and CTBUH photo 83736 (from the south, about 2020).
// Guess: height of the box (107 m), depth of the box (7 m), the north side (same frame, without the garden), night light.
import * as M from './_kf.js'
const { lin, walls, lid, slab, cube, box4, patch, ledge, bar } = M
const H = 122, WHITE = lin('#e4e7e8'), GREY = lin('#b8bdc0'), DECK = lin('#a39a8c'), LEAF = lin('#4f6b38'), TRUNK = lin('#7a6149'), X = 40.5, Y = 8.1, BOX = box4(-33.5, 33.5, -15.2, -7.5), TOPB = 107, F = 4.3
const wall = (x0, x1, y, s) => ({ x: (x0 + x1) / 2, y, nx: 0, ny: s, a: s > 0 ? Math.PI : 0 })
export default {
  id: 'al_nakhlah', name_ar: 'برج النخلة', name_en: 'Al Nakhlah Tower', lat: 24.778382, lon: 46.640089, height: H, rot: 0.3983, replaces: [671450160],
  sources: ['https://www.openstreetmap.org/way/671450160', 'https://www.skyscrapercenter.com/building/al-nakhlah-tower/36234', 'https://en.wikipedia.org/wiki/List_of_tallest_buildings_in_Saudi_Arabia'],
  footprint: [[-X, Y], [-X, -Y], [-33.5, -Y], [-33.5, -15.2], [33.5, -15.2], [33.5, -Y], [X, -Y], [X, Y]],
  materials: () => ({
    al_nakhlah_glass: M.glass({ pane: [1.5, F], tint: [205, 215, 14, 30], vary: 4, hl: ['#5d676d', 0.12], vl: ['#444d53', 0.08], rough: 0.1, metal: 0.9, env: 1.6, office: [3, F], zones: [[0, 0.3], [110, 0.22]], warm: 0.45, glow: 1 }),
    al_nakhlah_trim: M.kit.solid({ color: '#ffffff', rough: 0.55, metal: 0.1 }),
    al_nakhlah_lamp: M.kit.solid({ color: '#dfe6e8', rough: 0.3, glow: 2.2, glowColor: '#eaf3ff' }),
  }),
  build(b, lod) {
    const g = b('al_nakhlah_glass'), t = lod ? g : b('al_nakhlah_trim'), fl = { flat: true }
    walls(g, M.rect(2 * X - 5, 2 * Y - 2), 0, H - 3); walls(g, BOX, 9, TOPB); lid(t, BOX, 9, false, GREY); lid(t, BOX, TOPB - 1.2, true, DECK); lid(t, M.rect(2 * X, 2 * Y), H - 1.6, true, DECK)
    // white frame: two end walls and a top beam on both sides
    for (const s of [-1, 1]) { slab(t, box4(...(s > 0 ? [X - 5, X] : [-X, -X + 5]), -Y, Y), 0, H - 9, WHITE); for (const e of [-1, 1]) slab(t, box4(...(e > 0 ? [X - 0.8, X] : [-X, -X + 0.8]), -Y, Y), H - 9, H, WHITE) }
    for (const s of [-1, 1]) slab(t, s < 0 ? box4(-X, X, -Y, -Y + 1.4) : box4(-X, X, Y - 1.4, Y), H - 9, H, WHITE)
    if (lod) { slab(t, box4(-34.6, -33.5, -16, -Y), 9, TOPB, WHITE); slab(t, box4(33.5, 34.6, -16, -Y), 9, TOPB, WHITE); return }
    const L = b('al_nakhlah_lamp')
    // the end walls are toothed: one small balcony per floor on the outer edge
    for (const s of [-1, 1]) for (let f = 1; f < 26; f++) { const y = f * F; for (const e of [-1, 1]) { cube(t, s * (X + 0.7), e * 5.2, y, 1.6, 1.3, 3.4, WHITE); patch(t, { x: s * X, y: e * 5.2, nx: s, ny: 0 }, [[-1.5, y + 1.4], [1.5, y + 1.4], [1.5, y + 3.9], [-1.5, y + 3.9]], 0.06, lin('#39444b')) } patch(t, { x: s * X, y: 0, nx: s, ny: 0 }, [[-2, y + 0.7], [2, y + 0.7], [2, y + 3.7], [-2, y + 3.7]], 0.06, lin('#39444b')) }
    // white rim around the glass box, roof garden with palms and a glass roof in the middle
    for (const [x0, x1] of [[-34.6, -33.5], [33.5, 34.6]]) slab(t, box4(x0, x1, -15.9, -Y), 9, TOPB + 1.2, WHITE); slab(t, box4(-33.5, 33.5, -15.9, -14.9), TOPB - 1.6, TOPB + 1.2, WHITE); slab(t, box4(-33.5, 33.5, -15.9, -14.9), 9, 10.4, WHITE)
    for (let i = 0; i < 8; i++) { const x = (i < 4 ? -30 + i * 5.4 : 13.6 + (i - 4) * 5.4), y = -11.3; bar(t, [x, TOPB - 1, -y], [x, TOPB + 4.6, -y], 0.35, 0.35, TRUNK); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a), P = [x, TOPB + 4.6, -y], Q = [x + c * 1.3, TOPB + 5.4, -y + s * 1.3], R = [x + c * 2.5, TOPB + 4.1, -y + s * 2.5]; bar(t, P, Q, 0.7, 0.08, LEAF); bar(t, Q, R, 0.55, 0.08, LEAF) } }
    slab(g, box4(-7.5, 10.5, -14, -8.2), TOPB + 4.6, TOPB + 4.9); for (const x of [-7, -1, 5, 10]) for (const y of [-13.6, -8.8]) cube(t, x, y, TOPB - 1.2, 0.35, 5.8, 0.35, WHITE)
    for (const x of [-21, 21]) patch(t, wall(x - 9, x + 9, -Y, -1), [[-9, H - 7.4], [9, H - 7.4], [9, H - 2.2], [-9, H - 2.2]], 0.06, lin('#4b565d')) // two wide openings in the top beam
    // north side: plain curtain wall between white uprights
    for (let i = -4; i <= 4; i++) cube(t, i * 8.6, Y - 0.6, 0, 0.7, H - 9, 1.2, WHITE, 0, 15)
    // plant on the roof
    const R = [[-34, 7, 3], [-24, 9, 2.4], [-13, 8, 3.2], [-3, 7, 2.2], [7, 9, 2.8], [18, 8, 2.2], [29, 9, 3]]; for (const [x, w, h] of R) cube(t, x, 1.2, H - 1.6, w, h, 8, GREY)
    // lobby: glass set back between white piers, dark door in the middle
    walls(g, box4(-32, 32, -13, -7), 0, 9); for (const x of [-32, -21.5, -11, 11, 21.5, 32]) cube(t, x, -14.8, 0, 1.6, 9, 1.6, WHITE); slab(t, box4(-6, 6, -20, -13), 5, 5.7, GREY); for (const x of [-5.4, 5.4]) cube(t, x, -19.5, 0, 0.5, 5, 0.5, WHITE)
    // light: a thin line around the frame and lamps under the box
    for (const y of [-8.25]) { cube(L, 0, y, H - 0.35, 2 * X, 0.35, 0.2); for (const s of [-1, 1]) cube(L, s * (X - 0.2), y, 1, 0.35, H - 1.5, 0.2) } for (let x = -30; x <= 30; x += 5) L.box(x, 8.8, 12, 0.7, 0.12, 0.7, 0, 1, 0, 32)
    ledge(t, M.rect(2 * X, 2 * Y), 0, 0.25, 0.8, GREY)
  },
}
