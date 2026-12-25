// Imam Mohammad bin Saud Mosque, At-Turaif, Diriyah: the great mosque beside Salwa Palace, today a consolidated ruin with rows of column stumps.
// Known: it exists as a ruin beside the palace (Saudipedia, Al-Madina). Its outline is not mapped, so size, plan, heights and the exact place are a guess.
// Local x to the north-west, y to the south-west (towards the prayer direction). Ground 5 m above the wadi road.
import { as, wall, mass, floor, arcade, materialsFor, potLight, skin, Path, flow } from '../kits/najdi.js'
import { rng } from '../shared.js'
const G = 5, ID = 'diriyah_mosque', tint = [1.03, 0.96, 0.9]
export default {
  id: ID, name_ar: 'جامع الإمام محمد بن سعود', name_en: 'Imam Mohammad bin Saud Mosque', lat: 24.734541, lon: 46.57521, height: 13, rot: (138 * Math.PI) / 180, replaces: [], sources: ['saudipedia.com (position)', 'photos/04_diriyah/05.jpg (column drums)'],
  footprint: [[-21, -14], [21, -14], [21, 15], [-21, 15]], materials: () => materialsFor(ID),
  build(b0, lod) {
    const b = as(b0, ID), R = rng(77), W = (path, top, style, seed, o = {}) => wall(b, { path, y: G, top, style, seed, lod, tint, T: 0.9, ...o })
    W([[21, 14], [21, -13.5], [14, -13.8]].reverse().map(p => p), 2.4, 'ruin', 2); W([[-20.5, -13.5], [-6, -13.7]], 1.9, 'ruin', 3); W([[-20.7, 14], [-20.6, -13.4]], 2.9, 'ruin', 4)
    // qibla wall with the niche, still standing high
    wall(b, { path: [[20.6, 14], [-20.6, 14]], y: G, top: lod ? 5 : flow([[0, 3.2], [6, 4.6], [10, 5.6], [15, 5.8], [24, 5.9], [27, 6.6], [30, 5.2], [36, 4.2], [41, 3]]), T: 1.1, style: 'old', seed: 5, lod, tint }); mass(b, { ring: [[-1.6, 13.9], [1.6, 13.9], [1.3, 16.4], [-1.3, 16.4]], tops: [[[0, 5.6], [1, 5.6]], [[0, 5.6], [1, 5]], [[0, 5], [1, 5]], [[0, 5], [1, 5.6]]], y: G, roof: 5.2, m: 2, lod, tint, seed: 7 })
    if (lod) { floor(b, 'najdi_floor', [[-20, -13], [20.4, -13], [20.4, 13.4], [-20, 13.4]], G + 0.06, { tint: [0.95, 0.88, 0.78] }); return }
    floor(b, 'najdi_floor', [[-20, -13], [20.4, -13], [20.4, -1.5], [-20, -1.5]], G + 0.05, { tint: [1, 0.95, 0.88] }); floor(b, 'najdi_mud', [[-20, -1.5], [20.4, -1.5], [20.4, 13.4], [-20, 13.4]], G + 0.1, { m: 1, tint: [0.98, 0.92, 0.85] })
    // rows of columns: stumps of stone drums, some still up to their capitals
    const drum = (x, y, h, r = 0.33) => { const n = 9, ring = Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 6.2832) * r, y + Math.sin((i / n) * 6.2832) * r]); skin(b, new Path(ring, true, 0.06), { y0: G, top: G + h, bat: 0.01, t: 0.2, cap: 0.05, key: 'najdi_stone', k: 1, ly: G, soft: false, wob: 0, step: 2, tint: [1.12, 1.08, 1.02], capTint: 1.05 }); floor(b, 'najdi_stone', ring.map(([p, q]) => [x + (p - x) * 0.9, y + (q - y) * 0.9]), G + h - 0.01) }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 13; i++) { const x = -18 + i * 3, y = 0.6 + j * 3.4; if (j === 3 && i > 3 && i < 10) continue; if (R() < 0.12) continue; drum(x, y, R() < 0.25 ? 1.8 + R() * 1.1 : 0.35 + R() * 0.8) }
    // one restored aisle of arches in front of the niche
    arcade(b, { from: [9, 10.8], to: [-9, 10.8], y: G, h: 4.4, n: 6, col: 2.2, r: 0.3, tint, seed: 3, k: 2 }); for (const x of [-12, -6, 0, 6, 12, 17]) potLight(b, x, 12.2, G + 0.1, Math.PI / 2); for (const [x, y] of [[-17, -9], [-15.6, -9.6], [16, -8], [17.2, -7.2], [15.4, -6.6]]) drum(x, y, 0.45, 0.36)
  },
}
