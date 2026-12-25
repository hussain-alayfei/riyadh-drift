// A made-up tower that shows the contract. Copy it, do not edit it.
// kit.js paints with a canvas, so it is loaded only in the browser; build() also runs in Node.
const kit = typeof document === 'undefined' ? null : await import('./kit.js')
export default {
  id: '_example', name_ar: 'برج مثال', name_en: 'Example Tower', lat: 24.7, lon: 46.67, height: 120, sources: [], rot: 0, replaces: [], footprint: [[-15, -15], [15, -15], [15, 15], [-15, 15]],
  materials: () => ({ _example_glass: kit.curtain({ glass: '#5f7f95', lit: 0.35 }), _example_trim: kit.solid({ color: '#d4d6d6' }), _example_glow: kit.solid({ color: '#e8e2d0', glow: 3, glowColor: '#ffe2b0' }) }),
  build(b, lod) {
    const g = b('_example_glass'), w = 15, H = 120 // uv in metres: along the wall, height
    for (const [x, z, nx, nz] of [[1, 1, 0, 1], [1, -1, 1, 0], [-1, -1, 0, -1], [-1, 1, -1, 0]]) { const A = [-nz * w + nx * w, 0, nx * w + nz * w], B = [nz * w + nx * w, 0, -nx * w + nz * w]; g.quad(A, B, [B[0], H, B[2]], [A[0], H, A[2]], [nx, 0, nz], [0, 0, 2 * w, H]) }
    b('_example_trim').box(0, H, 0, 31, 1.2, 31, 0, 1); if (lod === 0) b('_example_glow').box(0, H + 1.2, 0, 1, 20, 1, 0, 1)
  },
}
