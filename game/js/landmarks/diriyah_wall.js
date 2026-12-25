// The city wall of At-Turaif above the wadi, with its watch towers (OpenStreetMap way 978220367, 316 m). It holds up the terrace of the town: 2.2 m above the wadi road in front, 5 m behind.
// Line known from the map. Number, place and height of the towers, and which parts are ruined, are a guess after the look of the restored walls in photos/04_diriyah.
import { as, wall, tower, materialsFor, potLight, Path, flow } from '../kits/najdi.js'
const G = 2.2, ID = 'diriyah_wall', tint = [1.02, 0.95, 0.89], L = [[120, -44], [40, -6], [6, 4], [-55, 30], [-88, 36], [-121, 43]]
export default {
  id: ID, name_ar: 'سور الدرعية', name_en: 'Diriyah City Wall', lat: 24.735082, lon: 46.573044, height: 14, rot: 0, replaces: [978220367], sources: ['OpenStreetMap way 978220367', 'photos/04_diriyah/05.jpg, 06.jpg'],
  footprint: [[120, -47], [122, -41], [42, -2], [8, 8], [-53, 34], [-87, 40], [-121, 47], [-122, 40], [-89, 32], [-56, 26], [4, 0], [39, -10]], materials: () => materialsFor(ID),
  build(b0, lod) {
    const b = as(b0, ID), T = [[120, -44, 9.5, 2.9, 0], [81, -25.5, 8.6, 2.6, 1], [40, -6, 11, 3.1, 0], [6, 4, 9, 2.7, 1], [-26, 17.6, 9.6, 2.8, 0], [-55, 30, 11.5, 3.2, 1], [-88, 36, 9, 2.7, 0], [-121, 43, 10, 2.9, 1]], st = ['restored', 'old', 'ruin']
    T.forEach(([x, y, h, r, s], i) => tower(b, { x, y, h, r, base: G, style: st[s], seed: i + 3, lod, tint, k: 2 }))
    for (let i = 0; i + 1 < T.length; i++) { const p = T[i], q = T[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), sty = ['restored', 'old', 'restored', 'ruin', 'old', 'restored', 'ruin'][i], top = sty === 'ruin' ? 6 : lod ? 6 : flow([[0, 7], [3, 6.8], [6, 5.7], [l * 0.4, 5.6], [l * 0.48, 6.3], [l * 0.56, 6.2], [l * 0.64, 5.5], [l - 6, 5.8], [l - 3, 6.9], [l, 7.1]])
      const w = wall(b, { path: [[p[0], p[1]], [q[0], q[1]]], y: G, top, T: 1.25, style: sty, seed: i * 3 + 5, lod, tint, base: 0.9, step: 4, ends: false }); if (lod) continue
      if (sty !== 'ruin') { w.row(4, l * 0.42, G + 4.5, 0.9, 0.32, 0.3); w.row(l * 0.62, l - 4, G + 4.4, 0.9, 0.32, 0.3); w.pyr(l * 0.52, G + 4.2, 3, 0.46, 0.34) } const a = Math.atan2(q[1] - p[1], q[0] - p[0]), nx = Math.sin(a), ny = -Math.cos(a); for (let s = 4; s < l - 3; s += 6.8) potLight(b, p[0] + Math.cos(a) * s + nx * 2.2, p[1] + Math.sin(a) * s + ny * 2.2, G, a + Math.PI / 2) }
  },
}
