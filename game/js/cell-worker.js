// The second CPU core: loads one cell or one landmark, builds its shapes and hands the finished arrays to the page.
import { buildCell, LBuf } from './cellgeo.js'
import { Buf } from './buf.js'
import { part, tileOf, SPLIT } from './shops/split.js'
const shopSeed = (i, j, k) => (i * 73 + j * 31 + k * 7) & 1023, shopLists = new Map() // the shops of the last cells, so a tile needs no second download
const loose = b => { const P = new Float32Array(b.p), n = b.count; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i + k]); hi[k] = Math.max(hi[k], P[i + k]) } return { position: P, normal: new Float32Array(b.n), uv: new Float32Array(b.u), color: new Float32Array(b.c), index: n > 65535 ? new Uint32Array(b.i) : new Uint16Array(b.i), sphere: n ? [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2] : [0, 0, 0, 0] } }
async function pixels(url) { const r = await fetch(url); if (!r.ok) return null; const b = await createImageBitmap(await r.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), c = new OffscreenCanvas(b.width, b.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(b, 0, 0); b.close(); return x.getImageData(0, 0, c.width, c.height) }
const optional = {}, load = f => (optional[f] ||= import(f).catch(e => { if (!/Failed to fetch|not found|404/i.test(String(e))) console.warn('worker', f, String(e)); return null }))
async function cell({ base, i, j, lod, kit }) {
  const r = await fetch(`${base}/cells/${i}_${j}.json`); if (!r.ok) return null; const J = await r.json(), near = lod === 0, extra = {}, pick = k => (extra[k] ||= new Buf()), K = kit ? await load(`./kits/${kit}.js`) : null
  const custom = K && ((b, l) => { if (b.s !== kit) return false; return K.house(pick, { ring: b.p[0], h: b.h, seed: b.v || 1, lod: l, b }) !== false })
  const out = buildCell(J, i * 400, j * 400, { lod, custom }); out.people = []; out.shopCars = []
  if (near) {
    const has = f => fetch(`${base}/cells/${i}_${j}_${f}.png`, { method: 'HEAD' }).then(q => q.ok).catch(() => false), [sf, gd] = await Promise.all([pixels(`${base}/cells/${i}_${j}_surface.png`), pixels(`${base}/cells/${i}_${j}_ground.png`)])
    if (sf) { const n = sf.width * sf.height, d = new Uint8Array(n); for (let k = 0; k < n; k++) d[k] = sf.data[k * 4]; out.surface = { w: sf.width, h: sf.height, d } }
    if (gd) { const n = gd.width, d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) d.set(gd.data.subarray(y * n * 4, (y + 1) * n * 4), (n - 1 - y) * n * 4); out.groundMap = d; out.gn = n }
    for (const [k, l] of [['under', -1], ['over', 1]]) if ((J.strips || []).some(s => s.layer === l) && await has(k)) { const q = await pixels(`${base}/cells/${i}_${j}_${k}.png`), n = q.width * q.height, d = new Uint16Array(n), b = new Uint8Array(n); for (let s = 0; s < n; s++) { d[s] = q.data[s * 4] * 256 + q.data[s * 4 + 1]; b[s] = q.data[s * 4 + 2] } out[k] = { w: q.width, h: q.height, d, b } }
    const S = (J.shops || []).length ? await load('./shops/index.js') : null
    if (S?.buildShop) { shopLists.set(`${base}|${i}|${j}`, J.shops); while (shopLists.size > 16) shopLists.delete(shopLists.keys().next().value); out.shopTiles = [...new Set(J.shops.map(s => tileOf(s.x - i * 400, s.y - j * 400)))] }
    if (S?.buildShop) for (const [k, s] of J.shops.entries()) { const local = {}, r2 = S.buildShop(n => (local[n] ||= new Buf()), s.kind, { w: s.w, seed: shopSeed(i, j, k) }), a = s.a + Math.PI / 2, x = s.x - i * 400, z = -(s.y - j * 400), c = Math.cos(a), d = Math.sin(a); for (const n in local) pick(n).put(SPLIT[n] ? part(local[n], 1) : local[n], x, 0.15, z, a); const at = p => ({ ...p, x: s.x + p.x * c + p.z * d, z: -s.y - p.x * d + p.z * c, y: (p.y || 0) + 0.15, a: (p.a || 0) + a }); for (const p of r2?.people || []) out.people.push(p.path ? { ...at(p), path: p.path.flatMap((v, m, A) => (typeof v !== 'number' ? [v] : m % 2 ? [] : [s.x + v * c + A[m + 1] * d, -s.y - v * d + A[m + 1] * c])) } : at(p)); for (const q of r2?.cars || []) out.shopCars.push(at(q)) }
  }
  out.extra = Object.fromEntries(Object.entries(extra).map(([k, b]) => [k, loose(b)])); return out
}
/** the small things of the shops of one tile */
async function shops({ base, i, j, tile }) {
  const S = await load('./shops/index.js'), id = `${base}|${i}|${j}`, L = shopLists.get(id) || (await (await fetch(`${base}/cells/${i}_${j}.json`)).json()).shops || [], B = {}; shopLists.set(id, L)
  for (const [k, s] of L.entries()) { if (tileOf(s.x - i * 400, s.y - j * 400) !== tile) continue; const local = {}; S.buildShop(n => (local[n] ||= new Buf()), s.kind, { w: s.w, seed: shopSeed(i, j, k) }); for (const n in local) if (SPLIT[n]) (B[n] ||= new Buf()).put(part(local[n], 0), s.x - i * 400, 0.15, -(s.y - j * 400), s.a + Math.PI / 2) }
  return { extra: Object.fromEntries(Object.entries(B).map(([k, b]) => [k, loose(b)])) }
}
async function landmark({ name, lod }) { const m = (await import(`./landmarks/${name}.js`)).default, B = {}; m.build(k => (B[k] ||= new Buf()), lod); return { extra: Object.fromEntries(Object.entries(B).map(([k, b]) => [k, loose(b)])) } }
const buffers = (o, s = new Set()) => { if (ArrayBuffer.isView(o)) s.add(o.buffer); else if (o && typeof o === 'object') for (const k in o) buffers(o[k], s); return s }
onmessage = async ({ data }) => { const t = performance.now(); try { const out = await ({ cell, shops, landmark })[data.type](data); postMessage({ id: data.id, out, ms: performance.now() - t }, [...buffers(out)]) } catch (e) { postMessage({ id: data.id, error: String(e?.stack || e) }) } }
void LBuf; postMessage({ ready: true })
