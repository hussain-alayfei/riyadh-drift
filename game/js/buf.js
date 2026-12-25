// A geometry collector. Plain arrays until geo(), so level data can be built in Node too.
const THREE = typeof document === 'undefined' ? null : await import('three') // a Web Worker and Node build without three
export class Buf {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.i = [] }
  get count() { return this.p.length / 3 }
  v(x, y, z, nx, ny, nz, u, v, c = 1, g = c, b = c) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(c, g, b); return this.count - 1 }
  tri(a, b, c) { this.i.push(a, b, c) }
  // quad a b c d counter-clockwise seen from the front; uv = [u0, v0, u1, v1]
  quad(a, b, c, d, n, uv, col = 1) { const [r, g, bl] = Array.isArray(col) ? col : [col, col, col], s = this.count; this.v(...a, ...n, uv[0], uv[1], r, g, bl); this.v(...b, ...n, uv[2], uv[1], r, g, bl); this.v(...c, ...n, uv[2], uv[3], r, g, bl); this.v(...d, ...n, uv[0], uv[3], r, g, bl); this.i.push(s, s + 1, s + 2, s, s + 2, s + 3) }
  // quad whose winding follows the wanted normals (one per corner or one for all)
  oquad(p, n, col = 1) { const N = Array.isArray(n[0]) ? n : [n, n, n, n], a = p[0], b = p[1], c = p[2], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], d = (u[1] * w[2] - u[2] * w[1]) * N[0][0] + (u[2] * w[0] - u[0] * w[2]) * N[0][1] + (u[0] * w[1] - u[1] * w[0]) * N[0][2], [r, g, bl] = Array.isArray(col) ? col : [col, col, col], s = this.count; p.forEach((q, i) => this.v(...q, ...N[i], 0, 0, r, g, bl)); d >= 0 ? this.i.push(s, s + 1, s + 2, s, s + 2, s + 3) : this.i.push(s, s + 2, s + 1, s, s + 3, s + 2) }
  // box around a base centre, turned by a; sizes along local x, up, local z
  box(x, y, z, sx, sy, sz, a = 0, col = 1, uvs = 1, faces = 63) {
    const c = Math.cos(a), s = Math.sin(a), P = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c], N = (lx, ly, lz) => [lx * c + lz * s, ly, -lx * s + lz * c], X = sx / 2, Z = sz / 2, q = (f, a1, b1, c1, d1, n, w, h) => faces & f && this.quad(P(...a1), P(...b1), P(...c1), P(...d1), N(...n), [0, 0, w * uvs, h * uvs], col)
    q(1, [-X, 0, Z], [X, 0, Z], [X, sy, Z], [-X, sy, Z], [0, 0, 1], sx, sy); q(2, [X, 0, -Z], [-X, 0, -Z], [-X, sy, -Z], [X, sy, -Z], [0, 0, -1], sx, sy)
    q(4, [X, 0, Z], [X, 0, -Z], [X, sy, -Z], [X, sy, Z], [1, 0, 0], sz, sy); q(8, [-X, 0, -Z], [-X, 0, Z], [-X, sy, Z], [-X, sy, -Z], [-1, 0, 0], sz, sy)
    q(16, [-X, sy, Z], [X, sy, Z], [X, sy, -Z], [-X, sy, -Z], [0, 1, 0], sx, sz); q(32, [-X, 0, -Z], [X, 0, -Z], [X, 0, Z], [-X, 0, Z], [0, -1, 0], sx, sz)
  }
  cyl(x, y, z, r0, r1, h, seg = 8, col = 1, cap = true) { const [r, g, b] = Array.isArray(col) ? col : [col, col, col], s = this.count; for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, c = Math.cos(a), d = Math.sin(a); this.v(x + c * r0, y, z + d * r0, c, 0, d, i / seg, 0, r, g, b); this.v(x + c * r1, y + h, z + d * r1, c, 0, d, i / seg, h, r, g, b) } for (let i = 0; i < seg; i++) this.i.push(s + 2 * i, s + 2 * i + 1, s + 2 * i + 2, s + 2 * i + 1, s + 2 * i + 3, s + 2 * i + 2); if (cap) { const k = this.v(x, y + h, z, 0, 1, 0, 0, 0, r, g, b), t = this.count; for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; this.v(x + Math.cos(a) * r1, y + h, z + Math.sin(a) * r1, 0, 1, 0, 0, 0, r, g, b) } for (let i = 0; i < seg; i++) this.i.push(k, t + i + 1, t + i) } }
  /** turned by a around the up axis, then moved: adds another collector's shapes to this one */
  put(o, x = 0, y = 0, z = 0, a = 0, s = 1) { const c = Math.cos(a), d = Math.sin(a), n = this.count; for (let i = 0; i < o.p.length; i += 3) { const X = o.p[i] * s, Z = o.p[i + 2] * s; this.p.push(x + X * c + Z * d, y + o.p[i + 1] * s, z - X * d + Z * c); const N = o.n[i], M = o.n[i + 2]; this.n.push(N * c + M * d, o.n[i + 1], -N * d + M * c) } for (const v of o.u) this.u.push(v); for (const v of o.c) this.c.push(v); for (const v of o.i) this.i.push(v + n); return this }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g }
}
