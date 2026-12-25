// Saad bin Saud Palace, At-Turaif, Diriyah: a tall smooth box with the finest vent pattern of the quarter on the wall that faces the wadi (north).
// Outline from OpenStreetMap relation 310436. The pattern (rows, eight pyramids, band of vents and slots, windows, loopholes) was counted on photos/04_diriyah/06.jpg.
// Height about 16 m: measured on that photo against the mapped width (the wall seems 28 px per metre), so right to about 10 percent. South and west sides are a guess.
import { as, mass, floor, inset, materialsFor, potLight, buttress, najdiHouse } from '../kits/najdi.js'
const G = 9, ID = 'diriyah_saad', tint = [1.02, 0.95, 0.89]
export default {
  id: ID, name_ar: 'قصر سعد بن سعود', name_en: 'Saad bin Saud Palace', lat: 24.734117, lon: 46.572599, height: 28, rot: 0, replaces: [310436], sources: ['photos/04_diriyah/06.jpg', 'OpenStreetMap relation 310436'],
  footprint: [[24, -8], [24, 13], [14.1, 16.8], [-15, 11.5], [-23, 9], [-22, -12], [15.3, -9]], materials: () => materialsFor(ID),
  build(b0, lod) {
    const b = as(b0, ID), ring = [[15.1, -8.6], [14, 16.6], [10.1, 16], [10.2, 14.9], [-15, 11.2], [-14.1, -11.8]], h = 16, holes = [], u3 = 25.22 + 3.95 + 1.1, top = [[[0, 15.6], [0.5, 15.7], [1, 16]], [[0, 16], [1, 16.1]], [[0, 16.1], [1, 16.1]], [[0, 16.1], [0.1, 16.3], [1, 15.9]], [[0, 15.9], [0.3, 15.7], [1, 15.7]], [[0, 15.7], [0.4, 15.4], [1, 15.6]]]
    const win = [4.55, 9.15, 12.3, 16.7, 21.2, 24.0]
    for (const u of win) holes.push({ s: u3 + u, w: 0.55, y: 8.75, h: 0.6, d: 0.35, part: 'darkwin' }); for (const [y, hh, p] of [[12.2, 0.75, 'darkwin'], [10.8, 0.75, 'litwin'], [9.2, 0.75, 'darkwin'], [0.4, 0.9, 'hole']]) holes.push({ s: 25.22 + 2.7, w: 0.52, y, h: hh, d: 0.35, part: p })
    holes.push({ s: 25.22 + 3.95 + 1.1 + 25.5 + 23 + 12, w: 1.8, y: 0.05, h: 2.6, d: 0.45, part: 'gate', frame: 0.18 }, { s: 25.22 + 3.95 + 1.1 + 25.5 + 9, w: 1.1, y: 0.05, h: 2.15, d: 0.4, part: 'door2', frame: 0.16 }); for (const u of [4, 8, 16.5, 21, 25]) holes.push({ s: u3 + 25.5 + 23 + u, w: 0.6, y: 6.4, h: 0.9, d: 0.3, part: u % 2 ? 'litwin' : 'shutter', frame: 0.1, sill: true })
    const w = mass(b, { ring, tops: top, y: G, foot: -3, ly: -1, k: 3, tint, seed: 4, lod, inY: h - 1.4, holes, bat: 0.035, r: 0.45 }), court = [[[-4.5, -3.4], [6.1, -3.2], [6, 5.2], [-4.5, 4.6]], [[-12.6, -7.1], [-7.3, -6.9], [-7.4, 3.3], [-13, 3.2]]]
    floor(b, 'najdi_mud', inset(ring, 0.9), G + h - 1.4, { tint, holes: lod ? [] : court })
    // the stair head on the roof, and the lower rooms at both sides
    mass(b, { ring: [[-9.8, -9.2], [-3.6, -8.6], [-4, -4.2], [-10.1, -4.7]], tops: [[[0, 17.6], [1, 14.8]], [[0, 14.8], [1, 14.8]], [[0, 14.8], [0.75, 17.4], [1, 17.6]], [[0, 17.6], [1, 17.6]]], y: G, foot: 14, ly: 14.4, k: 1, tint, lod, seed: 6 })
    najdiHouse(b, { ring: [[-22, -5], [-14.7, -4.6], [-15.2, 8.8], [-22.6, 7.8]], h: 8.6, y: G, seed: 21, style: 'restored', m: 0, lod, upper: false, tint }); najdiHouse(b, { ring: [[14.6, -7], [23.6, -6.4], [23.2, 11.6], [13.9, 12.2]], h: 6.2, y: G, seed: 23, style: 'restored', m: 0, lod, upper: false, tint })
    if (lod) return
    for (const c of court) mass(b, { ring: [...c].reverse(), tops: c.map(() => [[0, h - 1.2], [1, h - 1.2]]), y: G, k: 1, tint, bat: 0, seed: 8, seg: 2 }); for (const c of court) floor(b, 'najdi_floor', c, G + 0.05)
    const Y = G; w.row(1.6, 23.6, Y + 13.3, 1.15, 0.3, 0.3); for (const [p, q] of [[1.7, 6.8], [8.3, 13.1], [14.3, 18.3], [19.7, 24.5]]) w.row(u3 + p, u3 + q, Y + 13.75, (q - p) / 6, 0.34, 0.3); for (const u of [2.8, 6.1, 9.15, 12.3, 15.25, 17.6, 20.3, 24.0]) w.pyr(u3 + u, Y + 11.9, 3, 0.48, 0.36)
    for (let i = 0; i < 35; i++) { const u = 2.1 + i * 0.665, near = win.some(v => Math.abs(v - u) < 0.42); if (u > 25) break; if (i % 2) { w.slot(u3 + u, Y + (near ? 9.75 : 9.15), near ? 1.05 : 1.65, 0.16); w.tri(u3 + u, Y + 10.9, 0.3, 0.26); if (!near) w.tri(u3 + u, Y + 8.8, 0.3, 0.26) } else for (let r = near ? 2 : 0; r < 6; r++) w.tri(u3 + u, Y + 8.8 + r * 0.42, 0.32, 0.27) }
    for (const u of [3.2, 5.7, 9, 12.1, 15.6, 17.6, 20.9, 24.1]) w.slot(u3 + u, Y + 6.1, 0.62, 0.24); for (let r = 0; r < 4; r++) w.tri(25.22 + 1.5, Y + 9.1 + r * 0.42, 0.3, 0.26); w.row(25.22 + 0.5, 25.22 + 3.4, Y + 13.75, 0.9); w.slot(25.22 + 2.3, Y + 6.6, 0.6, 0.22)
    for (const u of [3, 11, 19]) w.comb(u3 + 25.5 + 23 + u + 2, Y + 10.2, 1, { g: 0.55, rows: 4, peak: 2 }); w.row(u3 + 25.5 + 1, u3 + 25.5 + 22, Y + 13.4, 1); for (let i = 0; i < 5; i++) { w.spout(u3 + 25.5 + 23 + 3 + i * 5.6, Y + 14.3, 1.1); w.spout(4 + i * 4.2, Y + 14.5, 1.1) }
    w.lantern(u3 + 25.5 + 23 + 13.7, Y + 2.3, 1.2); buttress(b, -6, -11.0, -Math.PI / 2 + 0.11, { w: 1.4, d: 1.8, h: 5, y0: G, tint }); for (let i = 0; i < 7; i++) potLight(b, 8 - i * 3.6, 17.6 - i * 0.53, G - 4, -Math.PI / 2 + 0.15)
  },
}
