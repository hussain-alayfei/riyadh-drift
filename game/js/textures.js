// Every surface in the game is painted here in code: no photo textures, no brand logos.
import * as THREE from 'three'
export const rng = seed => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 } }
export const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })] }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), mix = (a, b, t) => a + (b - a) * t
let ANISO = 8
export const setAniso = v => { ANISO = v }
export function tex(c, { srgb = false, repeat = true, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = ANISO; t.generateMipmaps = mip; if (!mip) t.minFilter = THREE.LinearFilter; return t
}
/** tileable value noise, values 0..1, n x n */
export function noise(n, cells, oct = 4, seed = 1, gain = 0.5) {
  const out = new Float32Array(n * n); let amp = 1, sum = 0
  for (let o = 0; o < oct; o++) {
    const c = cells << o, R = rng(seed * 31 + o * 7 + 3), g = new Float32Array(c * c); for (let i = 0; i < g.length; i++) g[i] = R()
    const X0 = new Int32Array(n), X1 = new Int32Array(n), F = new Float32Array(n)
    for (let x = 0; x < n; x++) { const f = (x / n) * c, i = Math.floor(f), t = f - i; X0[x] = i % c; X1[x] = (i + 1) % c; F[x] = t * t * (3 - 2 * t) }
    for (let y = 0; y < n; y++) { const a = X0[y] * c, b = X1[y] * c, fy = F[y], row = y * n; for (let x = 0; x < n; x++) { const p = g[a + X0[x]], q = g[a + X1[x]], r = g[b + X0[x]], s = g[b + X1[x]], fx = F[x], u = p + (q - p) * fx; out[row + x] += amp * (u + (r + (s - r) * fx - u) * fy) } }
    sum += amp; amp *= gain
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum
  return out
}
export function paint(n, f) { const [c, x] = canvas(n), im = x.createImageData(n, n), d = im.data, o = [0, 0, 0, 255]; for (let i = 0, y = 0; y < n; y++) for (let X = 0; X < n; X++, i += 4) { o[3] = 255; f(o, y * n + X, X, y); d[i] = o[0]; d[i + 1] = o[1]; d[i + 2] = o[2]; d[i + 3] = o[3] } x.putImageData(im, 0, 0); return c }
export function normalFrom(src, k) {
  const w = src.width, h = src.height, s = src.getContext('2d').getImageData(0, 0, w, h).data, [c, x] = canvas(w, h), im = x.createImageData(w, h), d = im.data
  for (let y = 0; y < h; y++) { const u = ((y + h - 1) % h) * w, v = ((y + 1) % h) * w, r = y * w; for (let X = 0; X < w; X++) { const l = (X + w - 1) % w, q = (X + 1) % w, dx = (s[(r + l) * 4] - s[(r + q) * 4]) * k, dy = (s[(v + X) * 4] - s[(u + X) * 4]) * k, m = 1 / Math.hypot(dx, dy, 255), i = (r + X) * 4; d[i] = 127.5 + dx * m * 127.5; d[i + 1] = 127.5 - dy * m * 127.5; d[i + 2] = 127.5 + 255 * m * 127.5; d[i + 3] = 255 } }
  x.putImageData(im, 0, 0); return c
}
const set = (color, height, orm, k = 2) => ({ map: tex(color, { srgb: true }), normalMap: tex(normalFrom(height, k)), ...(orm ? { roughnessMap: tex(orm), metalnessMap: null } : {}) })

export function asphalt() {
  const n = 1024, a = noise(n, 8, 4, 11), b = noise(n, 128, 2, 5), g = noise(n, 256, 1, 9), R = rng(4)
  const col = paint(n, (o, i) => { const s = g[i] > 0.8 ? 22 * (g[i] - 0.8) * 5 : g[i] < 0.16 ? -15 : 0, v = 117 + (a[i] - 0.5) * 20 + (b[i] - 0.5) * 30 + s; o[0] = v * 1.022; o[1] = v; o[2] = v * 0.965 })
  const hei = paint(n, (o, i) => { o[0] = o[1] = o[2] = clamp(120 + (b[i] - 0.5) * 120 + (g[i] - 0.5) * 110, 0, 255) }), x = col.getContext('2d'), h = hei.getContext('2d')
  const wrap = f => { for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { for (const c of [x, h]) { c.save(); c.translate(dx, dy) } f(); x.restore(); h.restore() } }
  for (let k = 0; k < 3; k++) { const px = R() * n, py = R() * n, w = 90 + R() * 170, l = 120 + R() * 220, s = R() > 0.5 ? 18 : -20; wrap(() => { x.fillStyle = s > 0 ? 'rgba(170,164,154,.12)' : 'rgba(30,30,32,.15)'; x.fillRect(px, py, w, l); x.strokeStyle = 'rgba(24,24,26,.3)'; x.lineWidth = 3; x.strokeRect(px, py, w, l); h.strokeStyle = 'rgba(60,60,60,.6)'; h.lineWidth = 3; h.strokeRect(px, py, w, l) }) }
  for (let k = 0; k < 9; k++) { const p = [[R() * n, R() * n]]; let an = R() * 6.28; for (let j = 0; j < 26; j++) { an += (R() - 0.5) * 0.9; const q = p[p.length - 1]; p.push([q[0] + Math.cos(an) * 14, q[1] + Math.sin(an) * 14]) } wrap(() => { for (const [c, s, w] of [[x, 'rgba(30,30,32,.42)', 1.5], [h, 'rgba(30,30,30,.8)', 2.2]]) { c.strokeStyle = s; c.lineWidth = w; c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.stroke() } }) }
  return set(col, hei, null, 1.5)
}
export function paving(stripes = true) { // interlocking blocks, 2 m tile
  const n = 512, R = rng(21), [c, x] = canvas(n), [hc, h] = canvas(n), a = noise(n, 8, 5, 3); x.fillStyle = '#8f8576'; x.fillRect(0, 0, n, n); h.fillStyle = '#383838'; h.fillRect(0, 0, n, n)
  const W = 64, H = 32
  for (let j = 0; j < 16; j++) for (let i = -1; i < 9; i++) { const X = i * W + (j % 2) * 32, r = rng(((i + 8) % 8) * 91 + j * 17 + 5)(), v = 172 + r * 34, red = stripes && (j >> 2) % 4 === 1; x.fillStyle = red ? `rgb(${v * 0.92},${v * 0.72},${v * 0.6})` : `rgb(${v},${v * 0.95},${v * 0.86})`; x.fillRect(X + 1.5, j * H + 1.5, W - 3, H - 3); const g = 168 + r * 40; h.fillStyle = `rgb(${g},${g},${g})`; h.fillRect(X + 2, j * H + 2, W - 4, H - 4) }
  const im = x.getImageData(0, 0, n, n); for (let i = 0; i < n * n; i++) { const k = 0.8 + a[i] * 0.4; im.data[i * 4] *= k; im.data[i * 4 + 1] *= k; im.data[i * 4 + 2] *= k } x.putImageData(im, 0, 0); return set(c, hc, null, 1)
}
export function sand() { const n = 512, a = noise(n, 6, 5, 8), b = noise(n, 128, 2, 2); return set(paint(n, (o, i) => { const v = 0.78 + a[i] * 0.26 + (b[i] - 0.5) * 0.26; o[0] = 203 * v; o[1] = 178 * v; o[2] = 140 * v }), paint(n, (o, i) => { o[0] = o[1] = o[2] = a[i] * 120 + b[i] * 120 }), null, 1.6) }
export function grass() { const n = 512, a = noise(n, 8, 4, 18), b = noise(n, 128, 2, 12); return set(paint(n, (o, i) => { const v = 0.55 + b[i] * 0.8, d = clamp((a[i] - 0.52) * 5, 0, 1); o[0] = mix(82, 150, d) * v; o[1] = mix(104, 132, d) * v; o[2] = mix(44, 84, d) * v }), paint(n, (o, i) => { o[0] = o[1] = o[2] = b[i] * 255 }), null, 2) }
export function concrete() { const n = 512, a = noise(n, 5, 6, 28), b = noise(n, 100, 2, 32); return set(paint(n, (o, i) => { const v = 178 + (a[i] - 0.5) * 30 + (b[i] - 0.5) * 20; o[0] = v; o[1] = v * 0.965; o[2] = v * 0.9 }), paint(n, (o, i) => { o[0] = o[1] = o[2] = a[i] * 90 + b[i] * 90 }), null, 1) }
/** the cream wall beside a sunken road: one bay, 4 m wide, with its recessed panel; bottom of the picture is the road */
export function retaining() {
  const n = 512, a = noise(n, 6, 5, 71), b = noise(n, 90, 2, 72), [c, x] = canvas(n), [hc, h] = canvas(n), R = rng(73); x.drawImage(paint(n, (o, i) => { const v = 214 + (a[i] - 0.5) * 26 + (b[i] - 0.5) * 14; o[0] = v; o[1] = v * 0.955; o[2] = v * 0.84 }), 0, 0); h.fillStyle = '#c8c8c8'; h.fillRect(0, 0, n, n)
  const panel = (g, k) => { g.beginPath(); g.moveTo(92 + k, 150 + k); g.lineTo(420 - k, 150 + k); g.lineTo(396 - k, 446 - k); g.lineTo(116 + k, 446 - k); g.closePath(); g.fill() } // wider at the top, like the real ones
  h.fillStyle = '#8a8a8a'; panel(h, 0); h.fillStyle = '#5a5a5a'; panel(h, 7); x.fillStyle = 'rgba(96,78,52,.20)'; panel(x, 5); { const g = x.createLinearGradient(0, 150, 0, 260); g.addColorStop(0, 'rgba(46,36,22,.62)'); g.addColorStop(1, 'rgba(46,36,22,0)'); x.fillStyle = g; panel(x, 5); const q = x.createLinearGradient(92, 0, 150, 0); q.addColorStop(0, 'rgba(46,36,22,.34)'); q.addColorStop(1, 'rgba(46,36,22,0)'); x.fillStyle = q; panel(x, 5) }
  h.fillStyle = '#f4f4f4'; h.fillRect(0, 0, n, 44); h.fillStyle = '#505050'; h.fillRect(0, 44, n, 6); x.fillStyle = 'rgba(255,250,236,.30)'; x.fillRect(0, 0, n, 42); x.fillStyle = 'rgba(40,32,20,.45)'; x.fillRect(0, 43, n, 9); for (const X of [0, 508]) { h.fillStyle = '#303030'; h.fillRect(X, 0, 4, n); x.fillStyle = 'rgba(50,40,26,.55)'; x.fillRect(X, 0, 4, n) }
  for (let k = 0; k < 46; k++) { const X = R() * n, l = 60 + R() * 330, g = x.createLinearGradient(0, 48, 0, 48 + l); g.addColorStop(0, `rgba(84,66,42,${0.06 + R() * 0.16})`); g.addColorStop(1, 'rgba(84,66,42,0)'); x.fillStyle = g; x.fillRect(X, 48, 3 + R() * 14, l) } { const g = x.createLinearGradient(0, 430, 0, n); g.addColorStop(0, 'rgba(48,40,30,0)'); g.addColorStop(1, 'rgba(48,40,30,.6)'); x.fillStyle = g; x.fillRect(0, 430, n, n - 430) } // rain streaks and tyre dust
  return set(c, hc, null, 2.2)
}
export function leaves(seed = 1, dry = 0) { // dense foliage, opaque, with a matching bump
  const n = 512, [c, x] = canvas(n), [hc, h] = canvas(n), R = rng(seed * 77 + 5); x.fillStyle = '#16210d'; x.fillRect(0, 0, n, n); h.fillStyle = '#202020'; h.fillRect(0, 0, n, n)
  for (let k = 0; k < 5200; k++) { const X = R() * n, Y = R() * n, t = k / 5200, l = 24 + t * 34 + R() * 12, a = R() * 6.28, s = 5 + R() * 6; for (const [dx, dy] of [[0, 0], [X > n - 12 ? -n : X < 12 ? n : 0, 0], [0, Y > n - 12 ? -n : Y < 12 ? n : 0]]) { x.fillStyle = `hsl(${76 + R() * 20 - dry * 34} ${22 + R() * 14}% ${l * 0.6}%)`; x.beginPath(); x.ellipse(X + dx, Y + dy, s, s * 0.42, a, 0, 7); x.fill(); h.fillStyle = `rgb(${60 + t * 180},0,0)`; h.beginPath(); h.ellipse(X + dx, Y + dy, s, s * 0.42, a, 0, 7); h.fill() } }
  return set(c, hc, null, 1.2)
}
export function leafCard() { const n = 256, [c, x] = canvas(n), R = rng(9); for (let k = 0; k < 420; k++) { const r = Math.sqrt(R()) * 112, a = R() * 6.28, X = 128 + Math.cos(a) * r, Y = 128 + Math.sin(a) * r, s = 5.5 + R() * 5.5; x.fillStyle = `hsl(${76 + R() * 20} ${23 + R() * 13}% ${15 + R() * 21}%)`; x.beginPath(); x.ellipse(X, Y, s, s * 0.45, R() * 6.28, 0, 7); x.fill() } return tex(c, { srgb: true, repeat: false }) }
export function frond() { // one leaf of a date palm, stem along +x: long thin leaflets that point forward, dark at the stem, dusty grey-green, dry at the tips
  const [c, x] = canvas(1024, 256), R = rng(3); x.lineCap = 'round'
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i < 92; i++) {
    const t = (i + R() * 0.7) / 92, X = 40 + t * 900, l = 116 * Math.min(1, 0.35 + t * 3.2) * (1 - Math.pow(Math.max(0, t - 0.35) / 0.72, 2) * 0.82), f = 0.62 + t * 0.7 + (R() - 0.5) * 0.25
    for (const s of [-1, 1]) { const w = 6.4 - t * 2.2, dry = R() < 0.07, L = (pass ? 34 : 21) + R() * 15, x1 = X + l * f, y1 = 128 + s * l * (0.98 + R() * 0.1), nx = -(y1 - 128), ny = x1 - X, n = Math.hypot(nx, ny); x.fillStyle = dry ? `hsl(${42 + R() * 10} 30% ${34 + R() * 10}%)` : `hsl(${78 + R() * 22} ${17 + R() * 11}% ${L}%)`; x.beginPath(); x.moveTo(X - 3, 128); x.quadraticCurveTo(X + l * f * 0.45 + (nx / n) * w * 0.5, 128 + s * l * 0.52 + (ny / n) * w * 0.5, x1, y1); x.quadraticCurveTo(X + l * f * 0.45 - (nx / n) * w * 0.5, 128 + s * l * 0.52 - (ny / n) * w * 0.5, X + 3, 128); x.fill() }
  }
  const g = x.createLinearGradient(0, 0, 1024, 0); g.addColorStop(0, '#8d7f55'); g.addColorStop(0.5, '#7c8052'); g.addColorStop(1, '#6d7748'); x.fillStyle = g; x.beginPath(); x.moveTo(0, 119); x.lineTo(1000, 126); x.lineTo(1000, 130); x.lineTo(0, 137); x.fill(); return tex(c, { srgb: true, repeat: false })
}
export function treeBark() { const n = 256, a = noise(n, 24, 4, 61), b = noise(n, 5, 4, 66), f = (i, x, y) => a[((y >> 3) * n + x) % (n * n)] * 0.7 + b[i] * 0.5; return set(paint(n, (o, i, x, y) => { const v = 66 + f(i, x, y) * 66; o[0] = v; o[1] = v * 0.92; o[2] = v * 0.8 }), paint(n, (o, i, x, y) => { o[0] = o[1] = o[2] = f(i, x, y) * 230 }), null, 2) }
export function bark() { const n = 256, a = noise(n, 8, 4, 6), [c, x] = canvas(n), [hc, h] = canvas(n); x.fillStyle = '#6d5a45'; x.fillRect(0, 0, n, n); h.fillStyle = '#555'; h.fillRect(0, 0, n, n); for (let j = 0; j < 8; j++) for (let i = -1; i < 9; i++) { const X = i * 32 + (j % 2) * 16, Y = j * 32; for (const [k, f] of [[x, `hsl(32 24% ${27 + ((i * 7 + j * 5) % 5) * 3}%)`], [h, '#c8c8c8']]) { k.fillStyle = f; k.beginPath(); k.moveTo(X + 2, Y + 30); k.lineTo(X + 16, Y + 2); k.lineTo(X + 30, Y + 30); k.fill() } } return set(c, hc, null, 2) }

// ---------------------------------------------------------------- façades
// each style paints 4 bays x 4 floors on 1024 x 1024: colour, height (for the normal map) and roughness/metalness
const S = 256
function facade(style) {
  const n = 1024, [cc, c] = canvas(n), [hc, h] = canvas(n), [oc, m] = canvas(n), R = rng(style.length * 97 + style.charCodeAt(0))
  const box = (x, y, w, hh, col, hei, ro = 0.85, me = 0) => { if (col) { c.fillStyle = col; c.fillRect(x, y, w, hh) } if (hei != null) { h.fillStyle = `rgb(${hei},${hei},${hei})`; h.fillRect(x, y, w, hh) } m.fillStyle = `rgb(0,${Math.round(ro * 255)},${Math.round(me * 255)})`; m.fillRect(x, y, w, hh) }
  const shade = (x, y, w, hh, a0, a1, vert = true) => { const g = vert ? c.createLinearGradient(0, y, 0, y + hh) : c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, `rgba(10,12,16,${a0})`); g.addColorStop(1, `rgba(10,12,16,${a1})`); c.fillStyle = g; c.fillRect(x, y, w, hh) }
  const glass = (x, y, w, hh, hue = 210, li = 24, sat = 26, me = 0.72) => { const v = li + 6 + (R() - 0.5) * 13; sat *= 0.72; box(x, y, w, hh, `hsl(${hue} ${sat}% ${v}%)`, 40, 0.07 + R() * 0.07, me); if (R() < 0.34) { const q = hh * (0.25 + R() * 0.6); c.fillStyle = `rgba(214,206,190,${0.1 + R() * 0.2})`; c.fillRect(x, y, w, q) } shade(x, y, w, Math.min(26, hh * 0.3), 0.55, 0); shade(x, y, Math.min(14, w * 0.2), hh, 0.4, 0, false) }
  const joints = (step, vstep, col) => { c.strokeStyle = col; c.lineWidth = 1.5; h.strokeStyle = '#7a7a7a'; h.lineWidth = 2; for (let y = 0; y < n; y += step) for (const k of [c, h]) { k.beginPath(); k.moveTo(0, y + 0.5); k.lineTo(n, y + 0.5); k.stroke() } for (let y = 0, r = 0; y < n; y += step, r++) for (let x = (r % 2) * vstep / 2; x < n; x += vstep) for (const k of [c, h]) { k.beginPath(); k.moveTo(x + 0.5, y); k.lineTo(x + 0.5, y + step); k.stroke() } }
  const each = f => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) f(i * S, j * S, i, j) }
  if (style === 'stone') { box(0, 0, n, n, '#cdb894', 170, 0.88); joints(32, 64, 'rgba(110,92,66,.28)'); each((x, y) => { box(x + 62, y + 40, 132, 176, '#e0d0b0', 205, 0.8); glass(x + 76, y + 54, 108, 150); box(x + 127, y + 54, 6, 150, '#3b3f45', 90, 0.4, 0.4); box(x + 54, y + 214, 148, 12, '#dccaa6', 235, 0.8); c.fillStyle = 'rgba(40,30,16,.28)'; c.fillRect(x + 54, y + 226, 148, 9) }) }
  if (style === 'panel') { box(0, 0, n, n, '#cfd2d2', 180, 0.42, 0.12); joints(128, 256, 'rgba(60,66,72,.6)'); each((x, y) => { box(x, y + 74, 256, 122, '#4b545c', 110, 0.4, 0.3); for (let k = 0; k < 4; k++) glass(x + k * 64 + 3, y + 78, 58, 114, 206, 27, 30); c.fillStyle = 'rgba(20,24,30,.3)'; c.fillRect(x, y + 196, 256, 7) }) }
  if (style === 'glass') { box(0, 0, n, n, '#2f4152', 150, 0.3, 0.5); each((x, y) => { for (let k = 0; k < 2; k++) { glass(x + k * 128 + 4, y + 4, 120, 176, 206, 36, 27, 0.86); const v = 38 + R() * 7; box(x + k * 128 + 4, y + 186, 120, 66, `hsl(208 20% ${v}%)`, 60, 0.16, 0.8) } box(x, y + 180, 256, 6, '#8fa0ae', 235, 0.35, 0.7) }); for (let k = 0; k < 8; k++) box(k * 128 - 3, 0, 6, n, '#93a4b2', 250, 0.35, 0.7) }
  if (style === 'sandy') { box(0, 0, n, n, '#cdb998', 165, 0.92); joints(64, 128, 'rgba(90,74,52,.18)'); each((x, y, i, j) => { const bal = (i + j) % 2 === 0; if (bal) { box(x + 34, y + 30, 188, 196, '#6e6252', 60, 0.95); shade(x + 34, y + 30, 188, 80, 0.7, 0.05); glass(x + 62, y + 72, 132, 152, 206, 20, 18); box(x + 30, y + 168, 196, 58, '#e0d2b8', 225, 0.85); for (let k = 0; k < 11; k++) box(x + 38 + k * 17, y + 176, 7, 42, '#a08f76', 120, 0.9) } else { box(x + 70, y + 52, 116, 168, '#ddcdb0', 205, 0.85); glass(x + 80, y + 62, 96, 148, 206, 20, 20); box(x + 125, y + 62, 6, 148, '#4a3b2b', 110, 0.6) } }) }
  if (style === 'dark') { box(0, 0, n, n, '#3a3d42', 150, 0.5, 0.4); each((x, y) => { glass(x + 10, y + 10, 236, 236, 212, 15, 22, 0.8); for (let k = 0; k < 9; k++) box(x + 14 + k * 27, y, 9, 256, k % 3 ? '#55504a' : '#6e655a', 240, 0.5, 0.5); box(x, y + 238, 256, 18, '#2b2d31', 225, 0.5, 0.4) }) }
  if (style === 'villa') { box(0, 0, n, n, '#dccfb4', 170, 0.94); each((x, y, i, j) => { const w = i % 2 ? 84 : 108, X = x + (256 - w) / 2; box(X - 10, y + 56, w + 20, 132, '#e9dfc8', 212, 0.9); glass(X, y + 66, w, 112, 206, 21, 16, 0.6); box(X + w / 2 - 3, y + 66, 6, 112, '#e8e4da', 120, 0.6); for (let k = 1; k < 5; k++) { c.fillStyle = 'rgba(30,30,32,.55)'; c.fillRect(X + (w * k) / 5, y + 66, 3, 112) } if ((i * 3 + j) % 5 === 0) { box(X + w + 16, y + 140, 46, 32, '#cfcdc6', 240, 0.6); box(X + w + 21, y + 145, 26, 22, '#8d8d8a', 200, 0.7) } }) }
  if (style === 'pink') { box(0, 0, n, n, '#cf8f7b', 165, 0.9); joints(128, 256, 'rgba(120,66,52,.35)'); each((x, y) => { box(x, y, 40, 256, '#dca08b', 225, 0.88); box(x + 216, y, 40, 256, '#dca08b', 225, 0.88); glass(x + 58, y + 70, 140, 120, 196, 20, 26); for (let k = 1; k < 4; k++) box(x + 58 + k * 35 - 2, y + 70, 5, 120, '#55342b', 120, 0.6); box(x + 40, y + 214, 176, 20, '#e3c08f', 230, 0.85); c.fillStyle = 'rgba(60,20,14,.3)'; c.fillRect(x + 40, y + 234, 176, 7) }) }
  if (style === 'podium') { box(0, 0, n, n, '#d8cfbd', 170, 0.75); joints(64, 128, 'rgba(120,108,88,.4)'); each((x, y, i) => { if (i % 2 === 0) { glass(x + 40, y + 10, 176, 236, 206, 30, 34, 0.8); for (let k = 1; k < 4; k++) box(x + 40 + k * 44 - 2, y + 10, 4, 236, '#a9b2ba', 160, 0.35, 0.7); box(x + 40, y + 122, 176, 5, '#a9b2ba', 160, 0.35, 0.7) } }) }
  // dust, water streaks and uneven tone, so nothing looks new
  const a = noise(256, 4, 5, style.length + 40), [dc, d] = canvas(256), im = d.createImageData(256, 256); for (let i = 0; i < 65536; i++) { im.data[i * 4] = 60; im.data[i * 4 + 1] = 46; im.data[i * 4 + 2] = 28; im.data[i * 4 + 3] = clamp((a[i] - 0.45) * 110, 0, 34) } d.putImageData(im, 0, 0); c.drawImage(dc, 0, 0, n, n)
  for (let k = 0; k < 90; k++) { const X = R() * n, Y = R() * n, l = 40 + R() * 190, g = c.createLinearGradient(0, Y, 0, Y + l); g.addColorStop(0, `rgba(70,54,34,${0.05 + R() * 0.1})`); g.addColorStop(1, 'rgba(70,54,34,0)'); c.fillStyle = g; c.fillRect(X, Y, 3 + R() * 12, l) }
  const orm = tex(oc); return { map: tex(cc, { srgb: true }), normalMap: tex(normalFrom(hc, 1.1)), roughnessMap: orm, metalnessMap: orm }
}
export const FACADE = { stone: [3.6, 3.6], panel: [5.4, 3.7], glass: [3.4, 3.9], sandy: [4.2, 3.5], dark: [4.4, 3.8], villa: [4.4, 3.5], pink: [5.2, 5.2], podium: [6.4, 8] }
export const facades = () => Object.fromEntries(Object.keys(FACADE).map(k => [k, facade(k)]))

export const SHOPS = [['صيدلية', '#0c7a4d', '#fff'], ['قهوة مختصة', '#1c1a18', '#f0d9ae'], ['مخبز وحلويات', '#8c2f1c', '#ffe9c4'], ['عطور وبخور', '#2b1b3d', '#e9c46a'], ['بصريات', '#f2f2ee', '#123f78'], ['مطعم مندي', '#7a1616', '#ffd76a'], ['خياط رجالي', '#efe9dc', '#3a2a1a'], ['مكتبة', '#0f4c81', '#fff'], ['ساعات', '#101318', '#d8dde3'], ['ورد وهدايا', '#f7e8ec', '#9b2246'], ['جوالات وصيانة', '#e8b007', '#17191c'], ['حلاق', '#17324d', '#fff'], ['أحذية وشنط', '#f4efe6', '#7b3f1d'], ['مغسلة ملابس', '#1583a8', '#fff'], ['أثاث ومفارش', '#5b4a36', '#f7eeda'], ['عصيرات', '#d65a1f', '#fff']]
export const SHOP_W = 5.6, SHOP_H = 4.8
export function shopfronts() { // 8 shops a strip, two strips stacked
  const W = 4096, H = 1024, [cc, c] = canvas(W, H), [oc, m] = canvas(W, H), [hc, h] = canvas(W, H), R = rng(88), w = W / 8, hh = H / 2, px = w / SHOP_W
  const orm = (x, y, a, b, ro, me) => { m.fillStyle = `rgb(0,${ro * 255},${me * 255})`; m.fillRect(x, y, a, b) }, hei = (x, y, a, b, v) => { h.fillStyle = `rgb(${v},${v},${v})`; h.fillRect(x, y, a, b) }
  orm(0, 0, W, H, 0.8, 0); hei(0, 0, W, H, 170); c.textAlign = 'center'; c.textBaseline = 'middle'
  SHOPS.forEach(([name, bg, fg], k) => {
    const x = (k % 8) * w, y = (k >> 3) * hh, g0 = y + hh - 3.15 * px, gh = 3.0 * px, X = x + 0.32 * px, gw = w - 0.64 * px
    c.fillStyle = ['#cbb793', '#c9c7c1', '#b99a72', '#d8d2c4'][k % 4]; c.fillRect(x, y, w, hh)
    // inside: warm lights, shelves, goods
    const kind = [1, 0, 1, 0, 2, 3, 2, 2, 1, 0, 2, 3, 1, 2, 0, 3][k], wall = [['#5b4c3d', '#241d18'], ['#7f7a70', '#3b3833'], ['#4d4a48', '#1e1c1b'], ['#64605a', '#2a2725']][kind], g = c.createLinearGradient(0, g0, 0, g0 + gh); g.addColorStop(0, wall[0]); g.addColorStop(1, wall[1]); c.save(); c.beginPath(); c.rect(X, g0, gw, gh); c.clip(); c.fillStyle = g; c.fillRect(X, g0, gw, gh); c.fillStyle = 'rgba(12,11,10,.35)'; c.beginPath(); c.moveTo(X, g0 + gh); c.lineTo(X + gw * 0.16, g0 + gh * 0.8); c.lineTo(X + gw * 0.84, g0 + gh * 0.8); c.lineTo(X + gw, g0 + gh); c.fill()
    const hu = R() * 360, person = (px0, s, col) => { const b = g0 + gh * 0.97; c.fillStyle = col; c.beginPath(); c.ellipse(px0, b - s * 0.9, s * 0.075, s * 0.095, 0, 0, 7); c.fill(); c.beginPath(); c.moveTo(px0 - s * 0.16, b - s * 0.76); c.quadraticCurveTo(px0, b - s * 0.86, px0 + s * 0.16, b - s * 0.76); c.lineTo(px0 + s * 0.13, b - s * 0.36); c.lineTo(px0 + s * 0.15, b); c.lineTo(px0 - s * 0.15, b); c.lineTo(px0 - s * 0.13, b - s * 0.36); c.fill() }
    if (kind === 1) for (let j = 0; j < 4; j++) { const sy = g0 + gh * (0.34 + j * 0.15); c.fillStyle = 'rgba(225,215,198,.3)'; c.fillRect(X + gw * 0.05, sy, gw * 0.9, 3); for (let i = 0; i < 40; i++) { if (R() < 0.22) continue; const q = 9 + R() * 11; c.fillStyle = `hsla(${R() < 0.6 ? 34 : hu} ${8 + R() * 22}% ${42 + R() * 30}% / .5)`; c.fillRect(X + gw * (0.055 + (i / 40) * 0.88), sy - q, gw * 0.017, q) } }
    if (kind === 0) { c.fillStyle = 'rgba(28,20,14,.85)'; c.fillRect(X + gw * 0.52, g0 + gh * 0.58, gw * 0.42, gh * 0.34); c.fillStyle = 'rgba(214,176,120,.55)'; c.fillRect(X + gw * 0.52, g0 + gh * 0.57, gw * 0.42, 5); for (let i = 0; i < 3; i++) { const q = X + gw * (0.12 + i * 0.13); c.fillStyle = 'rgba(20,15,11,.9)'; c.fillRect(q - 2, g0 + gh * 0.72, 4, gh * 0.24); c.beginPath(); c.ellipse(q, g0 + gh * 0.72, gw * 0.05, 5, 0, 0, 7); c.fill() } person(X + gw * 0.7, gh * 0.62, 'rgba(230,226,218,.42)') }
    if (kind === 2) for (let i = 0; i < 4; i++) { person(X + gw * (0.15 + i * 0.235), gh * (0.66 + R() * 0.05), `hsla(${hu + i * 25} ${10 + R() * 16}% ${36 + R() * 34}% / .8)`) }
    if (kind === 3) { for (let i = 0; i < 3; i++) { const q = X + gw * (0.09 + i * 0.3); c.fillStyle = 'rgba(205,216,222,.32)'; c.fillRect(q, g0 + gh * 0.24, gw * 0.2, gh * 0.36); c.fillStyle = 'rgba(18,17,16,.9)'; c.fillRect(q + gw * 0.05, g0 + gh * 0.55, gw * 0.1, gh * 0.4) } }
    for (let i = 0; i < 6; i++) { const lx = X + gw * (0.09 + i * 0.165), q = c.createRadialGradient(lx, g0 + 20, 1, lx, g0 + 20, 40); q.addColorStop(0, 'rgba(255,238,205,.75)'); q.addColorStop(1, 'rgba(255,226,180,0)'); c.fillStyle = q; c.fillRect(X, g0, gw, gh * 0.3) }
    // what the glass mirrors: bright sky above, the far side of the street below
    { const q = c.createLinearGradient(0, g0, 0, g0 + gh); q.addColorStop(0, 'rgba(176,190,204,.42)'); q.addColorStop(0.42, 'rgba(176,186,196,.2)'); q.addColorStop(0.46, 'rgba(96,90,82,.2)'); q.addColorStop(1, 'rgba(120,114,106,.12)'); c.fillStyle = q; c.fillRect(X, g0, gw, gh); c.fillStyle = 'rgba(225,232,238,.07)'; c.beginPath(); c.moveTo(X + gw * 0.1, g0); c.lineTo(X + gw * 0.34, g0); c.lineTo(X + gw * 0.12, g0 + gh); c.lineTo(X - gw * 0.12, g0 + gh); c.fill() }
    if (k % 3 === 1) { c.fillStyle = bg; c.fillRect(X + gw * 0.72, g0 + gh * 0.5, gw * 0.13, gh * 0.3); c.fillStyle = fg; c.fillRect(X + gw * 0.74, g0 + gh * 0.55, gw * 0.09, 6); c.fillRect(X + gw * 0.74, g0 + gh * 0.6, gw * 0.07, 4) } c.restore(); orm(X, g0, gw, gh, 0.06, 0.3); hei(X, g0, gw, gh, 60)
    if (k % 7 === 6) { c.fillStyle = '#a7a9a8'; c.fillRect(X, g0, gw, gh); for (let j = 0; j < gh; j += 12) { c.fillStyle = 'rgba(40,42,44,.4)'; c.fillRect(X, g0 + j, gw, 4); hei(X, g0 + j, gw, 5, 110) } orm(X, g0, gw, gh, 0.55, 0.5) }
    else for (const q of [0, 0.3, 0.5, 0.7, 1]) { c.fillStyle = '#30343a'; c.fillRect(X + gw * q - 4, g0, 8, gh); orm(X + gw * q - 4, g0, 8, gh, 0.4, 0.7); hei(X + gw * q - 4, g0, 8, gh, 210) }
    c.fillStyle = 'rgba(40,34,26,.5)'; c.fillRect(X, y + hh - 0.15 * px, gw, 0.15 * px)
    const sy = y + 0.28 * px, sh = 1.2 * px; c.fillStyle = 'rgba(10,10,12,.35)'; c.fillRect(x + 0.18 * px, sy + 6, w - 0.36 * px, sh); c.fillStyle = bg; c.fillRect(x + 0.2 * px, sy, w - 0.4 * px, sh); hei(x + 0.2 * px, sy, w - 0.4 * px, sh, 235); orm(x + 0.2 * px, sy, w - 0.4 * px, sh, 0.45, 0)
    c.fillStyle = fg; c.font = `700 ${sh * 0.62}px Plex`; c.direction = 'rtl'; c.fillText(name, x + w / 2, sy + sh * 0.5, w * 0.84)
  })
  const o = tex(oc); return { map: tex(cc, { srgb: true }), normalMap: tex(normalFrom(hc, 0.9)), roughnessMap: o, metalnessMap: o }
}
export function towerGlass() { // 16 panes x 16 floors; every pane leans a little, which gives the broken sky reflection of the real tower
  const n = 1024, q = n / 16, [cc, c] = canvas(n), [nc, x] = canvas(n), [oc, m] = canvas(n), R = rng(71)
  for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) { const v = 67 + R() * 9; c.fillStyle = `hsl(${203 + R() * 8} ${11 + R() * 7}% ${v}%)`; c.fillRect(i * q, j * q, q, q); x.fillStyle = `rgb(${127 + (R() - 0.5) * 9},${127 + (R() - 0.5) * 9},255)`; x.fillRect(i * q, j * q, q, q) }
  m.fillStyle = 'rgb(0,40,232)'; m.fillRect(0, 0, n, n)
  for (let j = 0; j < 16; j++) { c.fillStyle = 'rgba(66,86,108,.75)'; c.fillRect(0, j * q, n, 7); c.fillStyle = 'rgba(210,222,232,.5)'; c.fillRect(0, j * q + 7, n, 3); m.fillStyle = 'rgb(0,95,200)'; m.fillRect(0, j * q, n, 10) } for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(80,100,122,.5)'; c.fillRect(i * q, 0, 4, n) }
  const o = tex(oc); return { map: tex(cc, { srgb: true }), normalMap: tex(nc), roughnessMap: o, metalnessMap: o }
}
export function roadSign(kind) {
  const [cc, c] = canvas(1024, 384), P = { Olaya: [['طريق الملك فهد', 'King Fahd Rd', 'left'], ['شارع العليا', 'Olaya St', 'up'], ['طريق العروبة', 'Al Urubah Rd', 'right']], Uaroba: [['شارع العليا', 'Olaya St', 'left'], ['طريق العروبة', 'Al Urubah Rd', 'up'], ['برج المملكة', 'Kingdom Centre', 'right']] }[kind]
  P.forEach(([ar, en, d], i) => { const x = i * 341.3 + 5, w = 331; c.fillStyle = '#fff'; c.beginPath(); c.roundRect(x, 4, w, 376, 22); c.fill(); c.fillStyle = i === 1 ? '#0a6b45' : '#0b56a6'; c.beginPath(); c.roundRect(x + 8, 12, w - 16, 360, 16); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.font = '700 62px Plex'; c.fillText(ar, x + w / 2, 84, w - 40); c.direction = 'ltr'; c.font = '600 42px Plex'; c.fillText(en, x + w / 2, 158, w - 44); c.save(); c.translate(x + w / 2, 276); c.rotate({ left: -1.57, up: 0, right: 1.57 }[d]); c.beginPath(); c.moveTo(0, -72); c.lineTo(46, -14); c.lineTo(17, -14); c.lineTo(17, 66); c.lineTo(-17, 66); c.lineTo(-17, -14); c.lineTo(-46, -14); c.fill(); c.restore() })
  return tex(cc, { srgb: true, repeat: false })
}
export function plate() { const [cc, c] = canvas(512, 128); c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, 512, 128); c.strokeStyle = '#111'; c.lineWidth = 6; c.strokeRect(5, 5, 502, 118); c.beginPath(); c.moveTo(250, 5); c.lineTo(250, 123); c.moveTo(5, 64); c.lineTo(460, 64); c.moveTo(460, 5); c.lineTo(460, 123); c.stroke(); c.fillStyle = '#111'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 50px Plex'; c.fillText('٢٠٢٦', 128, 36); c.fillText('2026', 128, 96); c.fillText('د ر ف', 355, 36); c.fillText('D R F', 355, 96); return tex(cc, { srgb: true, repeat: false }) }
export function smoke() { const n = 512, h = n / 2, a = [1, 2, 3, 4].map(s => noise(h, 4, 5, s * 13)); const c = paint(n, (o, i, x, y) => { const q = (x >= h ? 1 : 0) + (y >= h ? 2 : 0), X = x % h, Y = y % h, d = Math.hypot(X - h / 2, Y - h / 2) / (h / 2), v = a[q][Y * h + X]; const e = clamp((1 - d) * 1.9 - (1 - v) * 0.95, 0, 1); o[0] = o[1] = o[2] = 205 + v * 50; o[3] = 255 * e * e * (3 - 2 * e) }); return tex(c, { srgb: true, repeat: false }) }
