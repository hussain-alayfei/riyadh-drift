// Shops are full of small things (tyres, tools, shelves). Far from the car only their big shapes are drawn; the small ones are loaded per tile.
import { Buf } from '../buf.js'
export const BIG = 0.35, TILE = 100, PER = 4 // square metres a triangle must have to be "big"; metres per tile; tiles per side of a 400 m cell
export const SPLIT = { shop_in: 1, shop_out: 1 } // the other shop materials (sign, glass) are always whole
/** tile number 0..15 of a shop inside its cell; lx, ly are metres from the cell's south-west corner */
export const tileOf = (lx, ly) => Math.min(PER - 1, Math.max(0, Math.floor(ly / TILE))) * PER + Math.min(PER - 1, Math.max(0, Math.floor(lx / TILE)))
/** metres from a point to a tile; (x, y) from the cell's corner */
export const tileGap = (t, x, y) => { const a = (t % PER) * TILE, b = Math.floor(t / PER) * TILE; return Math.hypot(Math.max(a - x, 0, x - a - TILE), Math.max(b - y, 0, y - b - TILE)) }
/** the big (want = 1) or the small (want = 0) triangles of a collector, as a new collector */
export function part(b, want, area = BIG) {
  const o = new Buf(), m = new Map(), p = b.p
  const take = k => { let n = m.get(k); if (n === undefined) { n = o.count; m.set(k, n); for (let q = 0; q < 3; q++) { o.p.push(p[k * 3 + q]); o.n.push(b.n[k * 3 + q]); o.c.push(b.c[k * 3 + q]) } o.u.push(b.u[k * 2], b.u[k * 2 + 1]) } return n }
  for (let i = 0; i < b.i.length; i += 3) {
    const [A, B, C] = [b.i[i] * 3, b.i[i + 1] * 3, b.i[i + 2] * 3], ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2]
    if ((Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2 >= area ? 1 : 0) === want) o.i.push(take(b.i[i]), take(b.i[i + 1]), take(b.i[i + 2]))
  }
  return o
}
