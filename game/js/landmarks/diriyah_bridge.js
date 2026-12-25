// The foot bridge over the wadi road between Bujairi and At-Turaif: a cream coloured, curved concrete bridge with bulging edge panels and a dark railing.
// Line and length (75 m): OpenStreetMap way 40604456. Free height 3.75 m: the sign on photos_2020s/diriyah/06. The section is measured by eye on that photo (guess).
// The car drives under it, so there is nothing to hit (footprint is empty); both ends stand in diriyah_turaif and diriyah_square.
import { as, Path, railing, bar, R as ATLAS, materialsFor } from '../kits/najdi.js'
const ID = 'diriyah_bridge', LINE = [[-1, -6], [0, 0], [-3, 6], [-8, 17], [-10, 30], [-9, 40], [-4, 51], [4, 58.5], [11, 65]], DECK = 5
export default {
  id: ID, name_ar: 'جسر البجيري', name_en: 'Bujairi foot bridge', lat: 24.734424, lon: 46.575981, height: 6, rot: 0, sources: ['OpenStreetMap contributors (ODbL)', 'photos/04_diriyah/01', 'photos_2020s/diriyah/06'], replaces: [40604456], footprint: [], materials: () => materialsFor(ID),
  build(b0, lod) {
    const b = as(b0, ID), P = new Path(LINE, false, 6), L = P.len, n = lod ? 9 : 34, B = b('najdi_parts'), F = b('najdi_floor'), [u0, v0, u1, v1] = ATLAS.concrete, cream = [1.12, 1.08, 0.94]
    // depth of the beam: thin over the road, deeper towards the hill
    const deep = s => 1.12 + 1.5 * Math.max(0, 1 - s / 34) ** 1.6 + 0.5 * Math.max(0, (s - 66) / 10)
    // half section: [out from the centre, height from the deck, down to the belly]
    const prof = d => [[2.35, 0], [2.4, 0.22], [2.75, 0.26], [3.15, 0.02], [3.34, -0.34], [3.2, -0.72], [2.7, -0.86], [2.15, -0.98 - (d - 1.12) * 0.7], [0, -d]], K = lod ? [0, 2, 4, 6, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8]
    const at = (s, o, h) => { const [x, y, nx, ny] = P.at(s); return [x + nx * o, DECK + h, -(y + ny * o)] }
    for (let i = 0; i < n; i++) { const s0 = (i * L) / n, s1 = ((i + 1) * L) / n
      for (const g of [1, -1]) { const A = prof(deep(s0)), C = prof(deep(s1)); for (let j = 0; j + 1 < K.length; j++) { const a = A[K[j]], c = A[K[j + 1]], d = C[K[j + 1]], e = C[K[j]], s = B.count, belly = K[j] >= 6, q = belly ? 1 : 2, tn = (belly ? [1, 0.9, 0.66] : cream).map(v => v * (1 + 0.03 * Math.sin(i * 2.7)))
        const N = (sq, k) => { const f = K[Math.max(0, j + k - 1)], h = K[Math.min(K.length - 1, j + k + 1)], p = A[f], t = A[h], [, , nx, ny] = P.at(sq), dh = t[1] - p[1], dx = t[0] - p[0], l = Math.hypot(dh, dx) || 1; return [(-dh / l) * nx * g, dx / l, (dh / l) * ny * g] }
        const V = [[s0, a, 0, 0], [s1, e, 1, 0], [s1, d, 1, 1], [s0, c, 0, 1]]; for (const [sq, p, u, k] of V) { const nn = N(sq, k), up = j === 0 ? [nn[0], 0, nn[2]] : nn; B.v(...at(sq, p[0] * g, p[1]), ...up, u0 + (u1 - u0) * u + q, v1 - (v1 - v0) * ((j + k) / K.length), ...tn) } g > 0 ? B.i.push(s, s + 3, s + 2, s, s + 2, s + 1) : B.i.push(s, s + 1, s + 2, s, s + 2, s + 3) } }
      const s = F.count; for (const [sq, o] of [[s0, 2.36], [s1, 2.36], [s1, -2.36], [s0, -2.36]]) F.v(...at(sq, o, 0), 0, 1, 0, 512 + 1024 + sq, o + 3, 0.95, 0.9, 0.82); F.i.push(s, s + 1, s + 2, s, s + 2, s + 3) }
    if (lod) return
    for (const g of [1, -1]) railing(b, Array.from({ length: 26 }, (_, i) => { const [x, , z] = at((i * L) / 25, 2.56 * g, 0); return [x, -z, DECK + 0.24] }), { h: 0.85, gap: 3, bars: 2, q: 0 })
    // the round height sign over the road
    for (const g of [1, -1]) { const [x, y, z] = at(57, 3.42 * g, -0.95), [, , nx, ny] = P.at(57), a = Math.atan2(ny * g, nx * g); bar(b, 'red', x, -z, y, 0.04, 0.72, 0.72, a, [1, 1, 1], 1, 0, 1); bar(b, 'white', x + nx * g * 0.03, -z + ny * g * 0.03, y + 0.1, 0.04, 0.52, 0.52, a, [1, 1, 1], 1, 0, 1) }
  },
}
