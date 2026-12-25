// The low part of every landmark (0.35 to 1.3 m above the street, what a car hits) as flat triangles in its own metres. For tools/map/outline.py.
// node tools/map/low.mjs out.json
import fs from 'node:fs'; import { Buf } from '../../js/buf.js'
const dir = new URL('../../js/landmarks/', import.meta.url), out = {}, H0 = 0.35, H1 = 1.3
const cut = (p, v, s) => { const o = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], u = s * (v - a[2]), w = s * (v - b[2]); if (u >= 0) o.push(a); if (u >= 0 !== w >= 0) { const k = u / (u - w); o.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, v]) } } return o }
for (const f of fs.readdirSync(dir)) {
  if (!f.endsWith('.js') || f.startsWith('_')) continue; const m = (await import(new URL(f, dir)).catch(() => null))?.default; if (!m?.build) continue
  const B = {}; m.build(k => (B[k] ||= new Buf()), 0); const L = []; for (const k in B) { const { p, i } = B[k]; for (let q = 0; q + 2 < i.length; q += 3) { const t = cut(cut([0, 1, 2].map(e => { const c = i[q + e] * 3; return [p[c], -p[c + 2], p[c + 1]] }), H1, 1), H0, -1); if (t.length > 2) L.push(t.flatMap(v => [+v[0].toFixed(3), +v[1].toFixed(3)])) } }
  out[m.id] = { t: L, w: m.walls || null, f: m.footprints || [m.footprint || []], live: 'uTime' in m, file: f }
}
fs.writeFileSync(process.argv[2], JSON.stringify(out))
