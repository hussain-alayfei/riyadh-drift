// Overhead road signs with the real names of the streets ahead. One picture for each different sign.
import * as THREE from 'three'
import * as T from './textures.js'
import { cityLit } from './city.js'
import { onNight } from './shared.js'
const W = 1536, H = 576
function fit(x, t, weight, size, max) { let s = size; do { x.font = `${weight} ${s}px Plex`; s -= 3 } while (x.measureText(t).width > max && s > 20) }
function arrow(x, cx, cy, s, kind) { // white arrow, up unless told otherwise
  x.save(); x.translate(cx, cy); x.rotate({ left: -Math.PI / 4, right: Math.PI / 4, down: Math.PI, exit: Math.PI / 4 }[kind] || 0); x.lineWidth = s * 0.2; x.lineCap = 'butt'; x.lineJoin = 'miter'; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(0, s * 0.5); x.lineTo(0, -s * 0.36); x.moveTo(-s * 0.34, -s * 0.08); x.lineTo(0, -s * 0.44); x.lineTo(s * 0.34, -s * 0.08); x.stroke(); x.restore()
}
function draw(panels) {
  const [c, x] = T.canvas(W, H), n = Math.max(1, panels.length), w = W / n; x.fillStyle = '#0b4f9c'; x.fillRect(0, 0, W, H); const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,.05)'); g.addColorStop(1, 'rgba(0,0,0,.10)'); x.fillStyle = g; x.fillRect(0, 0, W, H)
  x.strokeStyle = '#fff'; x.lineWidth = 9; x.beginPath(); x.roundRect(16, 16, W - 32, H - 32, 30); x.stroke(); x.textAlign = 'center'; x.fillStyle = '#fff'
  // panels are listed left to right as the driver sees them
  panels.forEach(([ar, en, ar2], i) => { const cx = w * (i + 0.5); if (i) { x.beginPath(); x.moveTo(w * i, 16); x.lineTo(w * i, H - 16); x.stroke() } x.direction = 'rtl'; fit(x, ar, 700, 118, w - 70); x.fillText(ar, cx, 178); x.direction = 'ltr'; fit(x, en, 600, 74, w - 70); x.fillText(en, cx, 288); arrow(x, cx, 438, 178, ar2) })
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(60,45,25,${Math.random() * 0.05})`; x.fillRect(Math.random() * W, Math.random() * H, 2, 20 + Math.random() * 60) } return c // a little dust
}
export function createSigns(texts = []) {
  const plane = new THREE.PlaneGeometry(9.6, 3.6), mats = new Map(), off = onNight(v => { for (const m of mats.values()) m.emissiveIntensity = 0.55 * v })
  return { plane, get(t) { if (!mats.has(t)) { const q = texts[t] || { panels: [['الرياض', 'Riyadh', 'up']] }, map = T.tex(draw(q.panels), { srgb: true, repeat: false }), m = cityLit(new THREE.MeshStandardMaterial({ map, roughness: 0.45, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0 })); onNight(v => (m.emissiveIntensity = 0.55 * v))(); mats.set(t, m) } return mats.get(t) }, dispose() { off(); for (const m of mats.values()) { m.map.dispose(); m.dispose() } plane.dispose() } }
}
