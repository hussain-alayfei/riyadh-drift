// Hotel tower at 24.7022, 46.6786 (Courtyard hotel), east of King Fahd Road.
// Measured: height 91 m from photo king_fahd_road/10.jpg (Jan 2023, taken from the Kingdom Centre bridge at 300 m; scale checked on Al Faisaliah),
// plan from OSM (24 levels) and the satellite view of 2023: tall white frame around the north half, pool on the roof, lower wing behind.
// Guess: the south and side faces, podium height (9 m), night light.
import * as M from './_kf.js'
const { lin, walls, lid, slab, cube, box4, along, patch, ledge } = M
const H = 91, WHITE = lin('#dfe5e6'), JOINT = lin('#c3cbcd'), DECK = lin('#cdbfa6'), SAND = lin('#c9b592'), GREY = lin('#8d9598'), T = [[-19.5, -5.2], [25.8, -5.2], [25.8, 16.8], [-19.5, 16.8]], POD = [[-31.3, -29], [34.2, -27], [34.2, 24], [-33, 24]], F = 4.1, W = 45.3, X0 = -19.5
export default {
  id: 'courtyard_tower', name_ar: 'برج فندق على طريق الملك فهد', name_en: 'Courtyard hotel tower', lat: 24.702193, lon: 46.678618, height: H, rot: 0.4091, replaces: [1300428892, 1470059610],
  sources: ['https://www.openstreetmap.org/way/1470059610', 'https://www.openstreetmap.org/way/1300428892'],
  footprint: POD,
  materials: () => ({
    courtyard_tower_glass: M.glass({ pane: [1.5, F], tint: [185, 205, 20, 38], vary: 6, hl: ['#dfe5e6', 1.35], vl: ['#6d7d84', 0.07], rough: 0.12, metal: 0.86, env: 1.7, office: [3.9, F], zones: [[0, 0.35], [90, 0.3]], warm: 0.9, glow: 1 }),
    courtyard_tower_trim: M.kit.solid({ color: '#ffffff', rough: 0.4, metal: 0.25 }),
    courtyard_tower_lamp: M.kit.solid({ color: '#dfe5e6', rough: 0.4, glow: 1.6, glowColor: '#ffe3b8' }),
  }),
  build(b, lod) {
    const g = b('courtyard_tower_glass'), t = lod ? g : b('courtyard_tower_trim'), fl = { flat: true }
    walls(g, box4(X0 + 0.5, X0 + W - 0.5, -4.6, 16.2), 6, H - 5); lid(t, T, H - 3, true, DECK)
    // white frame: broad uprights left and right, high band on top, on the north and the south face
    for (const [y0, y1] of [[15.8, 16.8], [-5.2, -4.2]]) { for (const x of [X0, X0 + W - 5.2]) slab(t, box4(x, x + 5.2, y0, y1), 0, H - 5, WHITE); slab(t, box4(X0, X0 + W, y0, y1), H - 5, H, WHITE); slab(t, box4(X0, X0 + W, y0, y1), 6, 8.4, WHITE) }
    for (const x of [X0, X0 + W - 1]) { slab(t, box4(x, x + 1, -5.2, 0), 0, H, WHITE); slab(t, box4(x, x + 1, 11, 16.8), 0, H, WHITE); slab(t, box4(x, x + 1, 0, 11), H - 5, H, WHITE) }
    walls(t, POD, 0, 9, { ...fl, col: SAND }); lid(t, POD, 9, true, DECK); if (lod) return
    // joints in the frame, sign band without a name, plant wing and pool on the roof
    for (let k = 1; k < 6; k++) for (const x of [X0 + k * 0.87, X0 + W - k * 0.87]) cube(t, x, 16.82, 9, 0.05, H - 9, 0.06, JOINT, 0, 13); for (let h = 12; h < H; h += 3.2) for (const x of [X0 + 2.6, X0 + W - 2.6]) cube(t, x, 16.82, h, 5.2, 0.05, 0.06, JOINT, 0, 1 + 2)
    patch(t, { x: X0 + W / 2, y: 16.2, nx: 0, ny: 1 }, [[-17, H - 11.5], [17, H - 11.5], [17, H - 5.4], [-17, H - 5.4]], 0.3, WHITE); for (let i = -8; i <= 8; i++) patch(t, { x: X0 + W / 2 + i * 1.95, y: 16.2, nx: 0, ny: 1 }, [[-0.75, H - 10.7], [0.75, H - 10.7], [0.75, H - 6.3], [-0.75, H - 6.3]], 0.35, lin('#9fb0b5'))
    slab(t, box4(-6, 10, 4, 13), H - 3, H - 2.4, WHITE); lid(b('courtyard_tower_lamp'), box4(-5, 9, 5, 12), H - 2.35, true, lin('#2f8fa8')); slab(t, box4(12, 22, -2, 13), H - 3, H + 1.2, lin('#d8cfbd'))
    slab(t, box4(-15.5, 24, -13, -5.2), 9, 70, WHITE); walls(g, box4(-15.8, 24.3, -13.3, -5.2), 10, 68); lid(t, box4(-15.8, 24.3, -13.3, -5.2), 70, true, WHITE)
    for (const [x, w] of [[-12, 7], [-3, 8], [7, 8], [17, 7]]) cube(t, x, -21, 9, w, 3.6, 9, GREY)
    const L = b('courtyard_tower_lamp'); for (const p of along(POD, 4.2)) { patch(g, p, [[-1.6, 0.4], [1.6, 0.4], [1.6, 4], [-1.6, 4]], 0.08, 1, [[0, 1.5], [3, 1.5], [3, 4], [0, 4]]); patch(t, p, [[-1.6, 4.8], [1.6, 4.8], [1.6, 7.6], [-1.6, 7.6]], 0.08, lin('#5b6a70')) } ledge(t, POD, 8.4, 0.4, 0.9, WHITE)
    for (const y of [16.95, -5.35]) for (const h of [H - 0.4, H - 11.8]) cube(L, X0 + W / 2, y, h, h > H - 1 ? W : 34, 0.3, 0.2); slab(t, box4(-4, 10, 17, 27), 5.4, 6.2, WHITE); for (const x of [-3, 9]) cube(t, x, 26, 0, 0.7, 5.4, 0.7, WHITE)
  },
}
