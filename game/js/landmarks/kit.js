// Facade materials for towers. UVs are metres: u along the wall, v = height above the ground. Browser only.
import * as THREE from 'three'
import { canvas, tex, normalFrom } from '../textures.js'
import { rng, onNight } from '../shared.js'
import { cityLit } from '../city.js'
const css = (c, k = 1) => { const q = new THREE.Color(c); return `rgb(${[q.r, q.g, q.b].map(v => Math.round(Math.min(1, THREE.MathUtils.clamp(v, 0, 1) ** (1 / 2.2) * k) * 255)).join(',')})` }
/** Glass and stone walls that repeat every `bays` x `floors`.
 *  bay, floor: size of one unit in metres. glass: pane colour. frame: mullion colour, mullion / transom: their widths in metres.
 *  spandrel: height in metres of the solid band at each floor, spandrelColor. window: 0..1 share of the bay that is glass (stone walls: 0.5).
 *  lean: how much panes tilt (broken reflections). rough, metal: of the glass. lit: share of offices lit at night, glow: their brightness, litColor. */
export function curtain({ bay = 1.5, floor = 4, bays = 16, floors = 8, glass = '#5b7488', vary = 0.12, frame = '#c3ccd2', mullion = 0.07, transom = 0.1, spandrel = 0.9, spandrelColor = null, window = 1, wall = '#cdb894', lean = 7, rough = 0.12, metal = 0.85, wallRough = 0.8, lit = 0.3, glow = 1.1, litColor = '#ffdca8', seed = 1, env = 1.6 } = {}) {
  const n = 512, W = n / bays, H = n / floors, sx = W / bay, sy = H / floor, [cc, c] = canvas(n), [nc, x] = canvas(n), [oc, m] = canvas(n), [ec, e] = canvas(256), R = rng(seed * 17 + 3)
  const orm = (r, k) => `rgb(0,${Math.round(r * 255)},${Math.round(k * 255)})`; e.fillStyle = '#000'; e.fillRect(0, 0, 256, 256); x.fillStyle = 'rgb(127,127,255)'; x.fillRect(0, 0, n, n)
  c.fillStyle = css(window < 1 ? wall : frame); c.fillRect(0, 0, n, n); m.fillStyle = orm(window < 1 ? wallRough : 0.4, window < 1 ? 0 : 0.6); m.fillRect(0, 0, n, n)
  for (let j = 0; j < floors; j++) { let on = R() < lit * 1.6; for (let i = 0; i < bays; i++) {
    const gw = W * window - (window < 1 ? 0 : mullion * sx), X = i * W + (W - gw) / 2, sp = spandrel * sy, Y = j * H + transom * sy / 2, gh = H - sp - transom * sy; if (R() < 0.35) on = R() < lit
    c.fillStyle = css(glass, 1 + (R() - 0.5) * 2 * vary); c.fillRect(X, Y, gw, gh); m.fillStyle = orm(rough, metal); m.fillRect(X, Y, gw, gh); x.fillStyle = `rgb(${127 + (R() - 0.5) * lean},${127 + (R() - 0.5) * lean},255)`; x.fillRect(X, Y, gw, gh)
    if (spandrel > 0 && window === 1) { c.fillStyle = css(spandrelColor || glass, (spandrelColor ? 1 : 0.8) + (R() - 0.5) * vary * 0.6); c.fillRect(X, Y + gh, gw, sp); m.fillStyle = orm(spandrelColor ? 0.5 : rough + 0.1, spandrelColor ? 0.3 : metal); m.fillRect(X, Y + gh, gw, sp) }
    if (on) { const k = 256 / n, b = 0.35 + R() * 0.65; e.globalAlpha = b; e.fillStyle = R() < 0.75 ? litColor : '#dfe9ff'; e.fillRect(X * k, Y * k, gw * k, gh * k); e.globalAlpha = 1; e.fillStyle = 'rgba(0,0,0,.45)'; e.fillRect(X * k, (Y + gh * 0.55) * k, gw * k, gh * 0.45 * k) }
  } }
  const o = tex(oc), mat = new THREE.MeshStandardMaterial({ map: tex(cc, { srgb: true }), normalMap: tex(nc), roughnessMap: o, metalnessMap: o, roughness: 1, metalness: 1, emissive: 0xffffff, emissiveMap: tex(ec, { srgb: true }), emissiveIntensity: 0, envMapIntensity: env, vertexColors: true })
  for (const t of [mat.map, mat.normalMap, o, mat.emissiveMap]) t.repeat.set(1 / (bay * bays), 1 / (floor * floors)); onNight(v => { mat.emissiveIntensity = v * glow }); return cityLit(mat, { near: 0 })
}
/** Plain material. glow: brightness at night (0 = none), glowColor. Vertex colours multiply the colour. */
export function solid({ color = '#d9d9d6', rough = 0.5, metal = 0, glow = 0, glowColor = null, day = 0, double = false, env = 1.2 } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, vertexColors: true, envMapIntensity: env, side: double ? THREE.DoubleSide : THREE.FrontSide, emissive: glowColor || color, emissiveIntensity: day }); onNight(v => { mat.emissiveIntensity = day + v * glow }); return cityLit(mat, { near: 0 })
}
