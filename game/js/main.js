// Riyadh Drift: starts everything, runs the clock, joins the car, the street, the sound and the screen.
import * as THREE from 'three'
import * as T from './textures.js'
import { cityMaterials, cityLit, U } from './city.js'
import { createPlants } from './plants.js'
import { createStream } from './stream.js'
import { createSigns } from './signs.js'
import { createRoads, inside } from './roads.js'
import { createLight } from './light.js'
import { createPhysics, STEP } from './physics-world.js'
import { createCarsMany } from './cars-many.js'
import { createLife, createCones } from './life.js'
import { marksOf } from './marks.js'; import { createSignals } from './signals.js'
import { createCamera } from './camera.js'
import { createHud } from './hud.js'
import { createMirror } from './mirror.js'
import { prime } from './prime.js'
import { createPace, chipTimer, createHeld } from './pace.js'
import { createMenu } from './menu.js'
import { available, LEVELS } from './levels.js'
import { CARS, TRAFFIC, POLICE } from './cars.js'
import { createCarView } from './car-view.js'
import { createSmoke, createSkids } from './effects.js'
import { createScore, stepScore, crash } from './score.js'
import { prebuild, createAudio } from './audio.js'
import { NIGHT, setNight } from './shared.js'
import { rings } from './landmarks/_rings.js'

const $ = id => document.getElementById(id), qs = new URLSearchParams(location.search), clamp = THREE.MathUtils.clamp, dev = qs.has('dev'), later = () => new Promise(r => setTimeout(r, 0)), optional = f => import(f).catch(e => { if (dev) console.warn('not there yet: ' + f + ' ' + e.message); return null })
const canvas = $('view'), store = { get: (k, d) => { try { return localStorage.getItem('drift.' + k) ?? d } catch { return d } }, set: (k, v) => { try { localStorage.setItem('drift.' + k, v) } catch { } } }
const APP = (window.__APP__ = { ready: false, frameTimes: [], errors: [], log: {} }); addEventListener('error', e => APP.errors.push(e.message)); addEventListener('unhandledrejection', e => APP.errors.push(String(e.reason?.stack || e.reason)))
let mark = performance.now(); const lap = n => { const q = performance.now(); APP.log[n] = Math.round(q - mark); mark = q }

// ---------------------------------------------------------------- picture
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' }); renderer.debug.checkShaderErrors = dev
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; T.setAniso(Math.min(8, renderer.capabilities.getMaxAnisotropy())); { const g = renderer.getContext(), e = g.getExtension('WEBGL_debug_renderer_info'); APP.gpu = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '' }
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.3, 7000); let scale = +(qs.get('scale') || 1); const dpr = Math.min(devicePixelRatio || 1, 1.5)
const resize = () => { renderer.setPixelRatio(dpr * scale); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix() }; addEventListener('resize', resize); resize(); const pace = createPace(), chip = qs.has('fixed') ? { begin() { }, end() { } } : chipTimer(renderer.getContext(), t => pace.gpu(t)); let newScale = 0
await Promise.all([document.fonts.load('700 40px Plex', 'ابج'), document.fonts.load('600 40px Plex', 'abc')])
const levels = await available(dev), menu = createMenu({ levels, cars: CARS, store, app: qs.has('app') }); menu.progress(0.04, 'جاري التجهيز')
const [TR, PE, SH] = await Promise.all([optional('./traffic.js'), optional('./people.js'), optional('./shops/index.js')]), [PO, ME, DR] = await Promise.all([optional('./police.js'), optional('./metro.js'), optional('./drivers.js')]); lap('files')
setNight(+(qs.get('night') ?? (store.get('night', '0') === '1' ? 1 : 0)))
const light = createLight({ renderer, scene, sunAngles: [237, 36.8] }); lap('sky'); menu.progress(0.1); await later()
const mats = cityMaterials(); lap('textures'); menu.progress(0.24); await later()
const plants = createPlants(scene), landmarkMats = {}; Object.assign(landmarkMats, SH?.shopMaterials?.() || {}); lap('plants'); menu.progress(0.3); await later()
const P = await createPhysics(), car = P.car, many = await createCarsMany(scene, light); P.setCar(CARS.find(c => c.id === (qs.get('car') || store.get('car', ''))) || CARS[0]); lap('physics')
const here = u => fetch(u, { method: 'HEAD' }).then(r => r.ok, () => false), street = []; for (const c of [...CARS, ...TRAFFIC, ...POLICE]) if (c.low && c.far && (!dev || ((await here(c.low)) && (await here(c.far))))) street.push(c); if (!street.length) street.push(...['sedan', 'suv'].map((k, i) => ({ id: 'old_' + k, kind: k, dims: [4.8, 1.88 + i * 0.06, 1.5 + i * 0.4], low: `assets/${k}_low.glb`, far: `assets/${k}_far.glb` })))
const people = PE?.createPeople ? await PE.createPeople(scene, { max: 90 }) : null, life = await createLife({ scene, P, many, cars: street, people, shopCar: street.find(c => c.kind === 'sedan') || street[0] }), cones = createCones(scene, P); lap('life'); menu.progress(0.4); await later()
const smokeFx = createSmoke(scene, light.sunDir), skids = createSkids(scene), cam = createCamera(camera, P), hud = createHud(), score = createScore(+store.get('best', 0)), mirror = createMirror(renderer, scene, $('mirror')), pools = [plants.pools.trees, plants.pools.palms, ...plants.pools.lamps]; let V = null, spec = CARS[0], audio = null, music = null, offEnv = null
const mine = CARS.find(c => c.id === (qs.get('car') || store.get('car', ''))) || CARS[0], sounds = prebuild([mine.sound].filter(Boolean)); lap('sound'); menu.progress(0.46); await later()

// ---------------------------------------------------------------- the player's car
async function setCar(id) {
  const c = CARS.find(k => k.id === id) || CARS[0], x = car.x, z = car.z, yaw = car.yaw, next = await createCarView(scene, light.car, light.sunDir, c); offEnv?.(); if (V) { V.dispose ? V.dispose() : scene.remove(V.root) }
  V = next; spec = c; life.size = c.box ? [c.box[1] * 2, c.box[2] * 2, c.dims[2], c.box[0]] : c.dims; for (const m of Object.values(V.M)) if (m.isMeshStandardMaterial) cityLit(m); offEnv = light.onEnv(e => { for (const m of Object.values(V.M)) if (m.isMeshStandardMaterial) m.envMap = e }); V.paint(+store.get('paint.' + c.id, 0)); P.setCar(c); P.place(x, z, yaw, P.layer); store.set('car', c.id); audio?.setCar?.(c.sound); return c
}
// ---------------------------------------------------------------- a street: load, swap, leave
let L = null, S = null, tl = null, metro = null, cops = null, held = 0, signs = null, roads = null, START = null, levelId = null
async function setLevel(id) {
  menu.busy(true); if (S) { life.clear(); S.dispose(); signs.dispose(); tl?.dispose(); tl = null; metro?.dispose?.(); metro = cops = null; held = 0; hud.heat(0); hud.caught(); cones.set([]); for (const l of L.landmarks || []) P.removeCell('mark:' + l.id); P.removeCell('mark:trunks'); S = null } skids.clear(); smokeFx.P.length = 0
  const base = `levels/${id}`, J = await fetch(`${base}/level.json`).then(r => r.json()), [img, box] = await Promise.all([new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = `${base}/minimap.png` }), fetch(`${base}/minimap.json`).then(r => r.json()).then(b => b.box || b, () => null)])
  const found = await Promise.all((J.landmarks || []).map(l => optional(`./landmarks/${l.id}.js`))); J.landmarks = (J.landmarks || []).filter((l, i) => { const m = found[i]?.default; if (!m) return false; Object.assign(landmarkMats, m.materials()); l.mod = m; return true })
  if (J.kit) { const k = await optional(`./kits/${J.kit}.js`), mk = k?.materials || k?.najdiMaterials || k?.K?.materials; if (mk) Object.assign(landmarkMats, mk()) }
  L = J; levelId = id; { const q = LEVELS.find(l => l.id === id) || {}, c = q.lamp || [1, 0.8, 0.56]; J.mast = q.mast; U.uLamp.value.setRGB(...c); lampC.set(...c) } roads = createRoads(L); signs = createSigns(L.signTexts); hud.level(img, box, L.places); light.aim(L.sun || [237, 36.8]); await light.street(base); lap('level')
  L.marks = marksOf(L.landmarks, L.cell); tl = createSignals(scene, P, L); S = createStream({ renderer, scene, sun: light.sun, sunDir: light.sunDir, mats, plants, physics: P, level: L, base: base + '/', landmarkMats, signTex: signs, onCell: (k, c, o) => { c.marks = L.marks.get(`${c.i}_${c.j}`)?.people; life.addCell(k, c, o, S.surface); tl.cell(k, c) }, onDrop: k => { life.dropCell(k); tl.drop(k) } }); P.ground(S.surface, S.deck)
  for (const l of L.landmarks) { const q = [], c = Math.cos(l.rot || 0), s = Math.sin(l.rot || 0); for (const f of rings(l.mod)) { const w = f.map(([x, y]) => [l.x + x * c - y * s, l.y + x * s + y * c]); w.forEach((a, i) => { const b = w[(i + 1) % w.length]; q.push(a[0], a[1], b[0], b[1], 6, 0.6, -0.3, 0, 0) }) } for (const _ of P.addCell('mark:' + l.id, q, [])); }
  { const q = []; for (const m of L.marks.values()) for (const [k, r] of [['palms', 0.27], ['trees', 0.17]]) for (const p of m[k]) if (p.y < 1) q.push(p.x, -p.z, r * p.s); for (const _ of P.addCell('mark:trunks', [], q)); }
  const st = LEVELS.find(l => l.id === id)?.start || L.start; START = st.exact ? { x: st.x, z: -st.y, yaw: st.yaw, layer: st.layer || 0 } : roads.lane(st.x, -st.y, st.yaw) || { x: st.x, z: -st.y, yaw: st.yaw, layer: 0 }; await S.start(START.x, START.z, f => menu.progress(0.5 + f * 0.35)); lap('cells')
  P.place(START.x, START.z, START.yaw + Math.PI - 0.62, START.layer); car.steer = 0.42; cam.snap(START.yaw, P.h); { const l = []; for (let i = 0; i < 9; i++) { const d = 95 + i * 17, q = roads.lane(START.x + Math.cos(START.yaw) * d, START.z - Math.sin(START.yaw) * d, START.yaw, START.layer); if (q && !q.layer) l.push({ x: q.x, z: q.z }) } for (const [x, y, r, n] of L.rings || []) for (let i = 0; i < n; i++) l.push({ x: x + Math.cos((i / n) * 6.283) * r, z: -y + Math.sin((i / n) * 6.283) * r }); cones.set(l) }
  const most = LEVELS.find(l => l.id === id)?.cars ?? 60; if (TR?.createTraffic && L.lanes?.length && most) { const T = TR.createTraffic(L, { cars: street, seed: 7, max: most, density: +(qs.get('density') || LEVELS.find(l => l.id === id)?.density || 1) }); T.reset(START.x, START.z); life.setTraffic(T); if (PO?.createPolice && LEVELS.find(l => l.id === id)?.police !== false) { cops = PO.createPolice(L, T.net, { seed: 11 }); life.setPolice(cops) } life.ground = (x, z) => (car.layer ? 0 : S.surface(x, z)); life.onSay = e => { const t = DR?.LINES?.[e.say] || DR?.SAY?.[e.say]; if (t) hud.say(Array.isArray(t) ? t[Math.floor(Math.random() * t.length)] : t.ar || t) }; life.onHorn = (e, d) => { camera.getWorldDirection(dir); audio?.honk?.(d, ((e.x - car.x) * -dir.z + (e.z - car.z) * dir.x) / (d || 1), /truck|bus|tanker/.test(e.car) ? 'truck' : e.who === 'impatient' ? 'long' : 'short') } }
  if (ME?.createMetro && L.rails?.length) metro = await ME.createMetro({ scene, level: L, physics: P, stream: S });
  S.shadowNow(START.x, START.z); lap('shadows'); started = false; menu.busy(false); store.set('level', id)
}
// ---------------------------------------------------------------- keys by position (works with an Arabic keyboard too) and gamepad
const keys = new Set(), on = (...c) => c.some(k => keys.has(k)), input = { throttle: 0, brake: 0, steer: 0, handbrake: 0 }; let playing = false, started = false, script = null, dark = NIGHT.value, off = 0
const time = v => { dark = v; store.set('night', v ? '1' : '0'); menu.time(v) }
addEventListener('keydown', e => { if (/Arrow|Space/.test(e.code) && playing) e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (!playing) return; if (e.code === 'KeyR') reset(); if (e.code === 'KeyC') cam.mode = (cam.mode + 1) % 3; if (e.code === 'KeyM') hud.toast(audio?.mute() ? 'الصوت شغال' : 'الصوت مقفل'); if (e.code === 'KeyN') { time(dark ? 0 : 1); hud.toast(dark ? 'ليل' : 'نهار') } if (e.code === 'KeyH') audio?.horn?.(); if (e.code === 'KeyT') { music?.next?.(); const q = music?.title?.(); if (q) hud.toast(typeof q === 'string' ? q : q.ar) } if (e.code === 'Escape') pause() })
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear())
const MONEY = n => Math.round(n).toLocaleString('en-US') + ' ريال'
/** what the police did since the last picture */
function law(dt) {
  if (held > 0 && (held -= dt) <= 0) { hud.caught(); reset(); cops?.reset?.(car.x, car.z) } if (!cops) return
  hud.heat(cops.heat || 0, cops.units.some(u => u.siren && Math.hypot(u.x - car.x, u.z - car.z) < 160)); if (cops.say) hud.say(cops.say, true)
  for (const e of cops.events || []) {
    if (e.type === 'caught') { held = 4.6; crash(score); audio?.caught?.(); hud.caught('مسكوك!', e.offence === 'drift' ? `تفحيط: غرامة ${MONEY(e.sum || 20000)} وحجز السيارة ${e.count > 1 ? 'شهر' : '15 يوم'}` : e.sum ? `الغرامة ${MONEY(e.sum)}` : '') }
    if (e.type === 'fine' && e.sum) hud.toast('مخالفة ' + MONEY(e.sum)); if (e.type === 'lost') hud.toast('ضيّعوك!', true); if (e.type === 'warning') audio?.chirp?.(Math.min(60, near(e.unit || cops.units.find(u => u.siren) || cops.units[0])?.d ?? 20), 0, e.chirp || 2)
  }
}
/** where something is for the ear: metres, left -1 to right 1, metres per second towards us */
function near(e) { if (!e) return null; const x = e.x - camera.position.x, z = e.z - camera.position.z, d = Math.hypot(x, z) || 1, vx = Math.cos(e.yaw || 0) * (e.v || 0) - car.vx, vz = -Math.sin(e.yaw || 0) * (e.v || 0) - car.vz; return { d, pan: (x * -dir.z + z * dir.x) / d, v: -(vx * x + vz * z) / d } }
let flashed = 0
function hear() {
  if (!audio) return; if (audio.siren) audio.siren(cops ? cops.units.filter(u => u.siren && !(u.hit > 0)).map(u => ({ ...near(u), id: u.id, mode: cops.state === 'warning' || cops.state === 'watching' ? 'off' : 'wail' })).sort((a, b) => a.d - b.d).slice(0, 3) : [])
  const c = life.close, b = c && c.gap < 10 && c.e.beam ? 1 : 0; if (b && !flashed) audio.flash?.(c.gap); flashed = b
  if (metro && audio.metro) { const p = camera.position, m = metro.near(p.x, p.y, p.z), q = m && m.train; audio.metro(m ? [{ d: m.d, pan: q ? ((q.x - p.x) * -dir.z + (q.z - p.z) * dir.x) / (Math.hypot(q.x - p.x, q.z - p.z) || 1) : 0, v: m.v }] : []) }
}
function read() {
  if (held > 0) return Object.assign(input, { throttle: 0, brake: car.u > 0.8 ? 1 : 0, steer: 0, handbrake: 1 }) // the brake at a stand would be reverse
  if (script) return Object.assign(input, { throttle: 0, brake: 0, steer: 0, handbrake: 0 }, script(car))
  let th = on('KeyW', 'ArrowUp') ? 1 : 0, br = on('KeyS', 'ArrowDown') ? 1 : 0, st = (on('KeyA', 'ArrowLeft') ? 1 : 0) - (on('KeyD', 'ArrowRight') ? 1 : 0), hb = on('Space') ? 1 : 0; let pad = false; const g = navigator.getGamepads?.().find(Boolean)
  if (g) { const a = g.axes[0] || 0; if (Math.abs(a) > 0.1) pad = true, st = -Math.sign(a) * ((Math.abs(a) - 0.1) / 0.9) ** 1.4; th = Math.max(th, g.buttons[7]?.value || 0); br = Math.max(br, g.buttons[6]?.value || 0); hb = Math.max(hb, g.buttons[0]?.value || g.buttons[5]?.value || 0) }
  return Object.assign(input, { throttle: th, brake: br, steer: st, handbrake: hb, pad })
}
function reset() { const q = roads.lane(car.x, car.z, car.yaw, P.layer) || roads.lane(car.x, car.z, car.yaw) || START; P.place(q.x, q.z, q.yaw, q.layer); crash(score); cam.snap(q.yaw, P.h); smokeFx.P.length = 0; off = 0 }
async function startSound() { if (audio) return audio.resume(); try { audio = createAudio(sounds); audio.resume(); audio.setCar?.(spec.sound); audio.setMusic?.(+store.get('music', 0.6)); audio.setEffects?.(+store.get('effects', 0.9)); const M = await optional('./music.js'); if (M?.createMusic && audio.music) { music = M.createMusic(audio.ctx, audio.music); music.play?.() } } catch (e) { APP.errors.push('audio ' + e.message) } }
function play() { document.body.classList.remove('menu'); if (!started) { started = true; P.place(START.x, START.z, START.yaw, START.layer); cam.snap(START.yaw, P.h) } playing = true; canvas.focus(); keys.clear(); startSound(); audio?.fade(1); document.activeElement?.blur?.() }
function pause() { document.body.classList.add('menu'); playing = false; keys.clear(); audio?.fade(0.12); menu.paused(started) }
const inApp = qs.has('app'), full = () => document.documentElement.requestFullscreen?.().then(() => navigator.keyboard?.lock?.(['Escape'])).catch(() => { })
if (inApp) { const hi = () => fetch('/__hi').catch(() => { }); hi(); setInterval(hi, 20000); addEventListener('pagehide', () => navigator.sendBeacon('/__bye')) }
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && playing) pause() }); document.addEventListener('visibilitychange', () => audio?.fade(document.hidden ? 0 : playing ? 1 : 0.12))
menu.on({ go() { if (inApp && !document.fullscreenElement) full(); play() }, level: id => swap(id), car: id => setCar(id), paint(i) { V.paint(i); store.set('paint.' + spec.id, i) }, time, volume(k, v) { store.set(k, v); k === 'music' ? audio?.setMusic?.(v) : audio?.setEffects?.(v) }, async track() { await startSound(); audio?.fade(0.6); music?.next?.(); return music?.title?.() }, orbit(d) { cam.orbit += d } })
async function swap(id) { if (id === levelId) return; APP.hold = true; menu.progress(0.46, 'جاري تجهيز الشارع'); try { await setLevel(id); await warm() } finally { APP.hold = false } menu.ready(L) }

// ---------------------------------------------------------------- one step, one picture
let last = 0, acc = 0, smokeAcc = 0, hitCool = 0, nameT = 0, tun = 0; const dir = new THREE.Vector3(), lampC = new THREE.Vector3(1, 0.8, 0.56)
function advance(dt) {
  if (!playing && !script) { acc = 0; return }
  acc = Math.min(acc + dt, 0.1); const inp = read(); while (acc >= STEP) {
    life.step(STEP, car); P.step(inp); acc -= STEP; stepScore(score, car, STEP); hitCool -= STEP; if (score.event === 'bank') { hud.toast('+' + Math.round(score.last).toLocaleString('en-US')); audio?.chime(false) } if (score.event === 'best') { hud.toast('أفضل تفحيطة! +' + Math.round(score.last).toLocaleString('en-US'), true); audio?.chime(true); store.set('best', score.best) } if ((score.event === 'bank' || score.event === 'best') && score.last > 400) { const n = life.watchers(car.x, car.z); if (n > 1) audio?.cheer?.(clamp(0.25 + n / 14 + score.last / 6000, 0, 1)) }
    if (P.impact.cone) audio?.hit(1.8); if (P.impact.prop) { const e = P.impact.prop.ref || P.impact.prop; if (life.cars.includes(e)) life.deeds = { touch: e, hit: Math.max(life.deeds?.hit || 0, P.impact.hit) }; life.touch(P.impact.prop) } if (P.impact.hit > 1.4 && hitCool <= 0) { hitCool = 0.25; audio?.hit(P.impact.hit); cam.shake = Math.min(1.6, P.impact.hit * 0.16); if (P.impact.hit > 3.2) { const a = score.active && score.run > 50; crash(score); if (a) hud.toast('صدمت! راحت النقاط') } }
  }
  car.hand = inp.handbrake > 0.3; if (L.play?.length && !L.play.some(r => inside(r, car.x, -car.z))) { off += dt; if (off > 1.6) { hud.toast('نهاية الشارع'); reset() } } else off = 0
}
function draw(dt, t) {
  if (dark !== NIGHT.value) { const d = dark - NIGHT.value; setNight(Math.abs(d) < 0.02 ? dark : NIGHT.value + Math.sign(d) * Math.min(Math.abs(d), dt * 0.9)) } U.uTime.value = t; const nv = NIGHT.value
  const k = acc / STEP, x = P.prev.x + (car.x - P.prev.x) * k, z = P.prev.z + (car.z - P.prev.z) * k, yaw = P.prev.yaw + (car.yaw - P.prev.yaw) * k, y = P.prev.h + (P.h - P.prev.h) * k, sky = car.layer ? S.sky(x, z) : 1, sunK = (car.layer < 0 ? sky : S.light(x, z, 2)) * (1 - nv), sf = car.layer ? 0 : S.surface(x, z)
  V.update(car, x, z, yaw, dt, P.height, sunK); const beam = Math.max(nv > 0.3 ? 1 : 0, sky < 0.5 ? 0.8 : 0); V.lights?.(beam > 0); U.uHead.value += (beam - U.uHead.value) * Math.min(1, dt * 8); const cy = Math.cos(yaw), sy = Math.sin(yaw), ho = (spec.hood?.[0] ?? 1.9) + 0.2; U.uHeadP.value.set(x + cy * ho, y + 0.75, z - sy * ho); U.uHeadD.value.set(cy, -0.05, -sy).normalize(); tun += ((sky < 0.5 ? 1 : 0) - tun) * Math.min(1, dt * 3)
  smokeAcc += dt; const slip = clamp((car.slipR - 1.6) / 5, 0, 1) * clamp((car.speed + Math.abs(car.w * (spec.wheels?.r || 0.338)) * 0.4) / 8, 0, 1), rear = [V.wheels[2], V.wheels[3]], soft = w => !car.layer && S.surface(w.wx, w.wz) > 200; for (const [i, w] of V.wheels.entries()) { const s = i > 1 ? (car.slipR > 1.5 ? clamp((car.slipR - 1.5) / 3, 0, 1) : 0) : car.slipF > 2.2 && car.speed > 8 ? clamp((car.slipF - 2.2) / 5, 0, 0.5) : 0; skids.add(i, w.wx, w.h, w.wz, soft(w) ? 0 : s * 0.62, i > 1 ? 0.23 : 0.19) }
  if (nv > 0.01 || tun > 0.01) { const g = S.light(x, z, 1) * 1.5 + 0.07, r = (car.braking > 0.05 || car.hand ? 0.22 : 0.05) * nv, d = (1 - nv) * (1 - 0.6 * tun); smokeFx.light(d + nv * (lampC.x * g + r), d + nv * (lampC.y * g + r * 0.1), d + nv * (lampC.z * g + r * 0.1)) } else smokeFx.light(1, 1, 1)
  if (smokeAcc > 0.022) { smokeAcc = 0; for (const w of rear) { if (soft(w)) { if (car.speed > 4 || Math.abs(car.w) > 14) smokeFx.spawn(w.wx, w.h + 0.12, w.wz, car.vx, car.vz, clamp(car.speed / 18, 0.25, 0.9), 1) } else if (slip > 0.12) smokeFx.spawn(w.wx, w.h + 0.12, w.wz, car.vx, car.vz, slip) } }
  const menuView = !started && !script; if (menuView) cam.menu(x, y, z, START.yaw, t, spec.dims[0]); else cam.move(car, V, spec, x, y, z, yaw, dt, t); smokeFx.update(dt, camera); camera.getWorldDirection(dir); const n = Math.hypot(dir.x, dir.z) || 1, dx = dir.x / n, dz = dir.z / n
  if (!APP.freeze) S.update(x, z, car.speed > 3 ? car.vx / car.speed : dx, car.speed > 3 ? car.vz / car.speed : dz); for (const p of pools) p.update(camera.position, dx, dz); cones.sync(false); life.update(playing || script ? dt : dt * 0.6, camera, car, dx, dz); tl?.update(life.traffic?.lights()); law(dt); metro?.update(dt, camera); if (L) for (const l of L.landmarks) if (l.mod.uTime) l.mod.uTime.value = t
  hear(); if (audio) { audio.setSpace?.(tun > 0.5 ? 'tunnel' : 'open'); audio.update(car, sf); music?.energy?.(clamp((score.active ? 0.45 + score.mult * 0.11 : 0) + car.speed / 90, 0, 1)) } if ((nameT += dt) > 0.25) { nameT = 0; hud.name(roads.name(x, z, car.layer || 0)) }
  hud.update(dt, { car, score, x, z, yaw, redline: spec.phys?.redline || 7400, cones: cones.list, traffic: life.cars, night: nv }); const near = life.close; cam.crowd = near && near.gap < 14 && !menuView ? 1 - near.gap / 18 : 0; mirror.want(!menuView && near && (near.gap < 28 || near.e.beam || near.e.siren)); mirror.draw(dt, x, y, z, yaw, 1.25, spec.dims[0] * 0.18, (c, a, b) => { const w = c || camera, u = c ? a : dx, v = c ? b : dz; V.root.visible = !c; life.look(w, u, v); for (const p of pools) p.update(w.position, u, v) }); renderer.render(scene, camera); mirror.show()
}
function frame(ts) {
  requestAnimationFrame(frame); const raw = last ? ts - last : 16.7, dt = Math.min(0.05, raw / 1000); last = ts; if (APP.hold) return; if (newScale) { scale = newScale; newScale = 0; resize() } // before the picture: a new size empties the screen
  const c0 = performance.now(); advance(dt); chip.begin(); draw(dt, ts / 1000); chip.end(); APP.cpu = performance.now() - c0
  APP.frameTimes.push(raw); if (APP.frameTimes.length > 1800) APP.frameTimes.shift()
  if (playing && capped(raw, pace.time)) navigator.getBattery?.().then(b => { if (!b.charging) hud.say('وصّل الشاحن: المتصفح يبطّئ اللعبة على البطارية') }).catch(() => { })
  if (!qs.has('fixed') && !document.hidden) newScale = pace.frame(raw, scale) || (!playing && !script ? pace.up(scale) : 0)
}
const capped = createHeld()
/** everything is drawn once before the player sees it, so that nothing stutters later */
async function warm() { for (let i = 0; i < 3; i++) { smokeFx.spawn(car.x, 1, car.z, 0, 0, 1); skids.add(9, car.x + i, 0, car.z, 0.5) } cam.menu(car.x, P.h, car.z, START.yaw, 0, spec.dims[0]); for (const p of [plants.pools.trees, plants.pools.palms, ...plants.pools.lamps]) p.update(camera.position, 1, 0); life.update(0.016, camera, car, 1, 0); await prime({ renderer, scene, camera, mats: { ...mats, ...landmarkMats, signalSteel: tl?.steel }, shadow: l => S.shadowPrime(l) }); S.shadowNow(car.x, car.z); lap('shaders'); draw(0.016, 0); mirror.warm(car.x, P.h, car.z); smokeFx.P.length = 0; skids.clear(); lap('compile') }

const first = qs.get('level') || store.get('level', '') || levels[0]?.id; menu.progress(0.5, 'جاري تجهيز الشارع'); await setLevel(levels.some(l => l.id === first) ? first : levels[0].id); await setCar(qs.get('car') || store.get('car', CARS[0].id)); P.place(START.x, START.z, START.yaw + Math.PI - 0.62, START.layer); car.steer = 0.42; menu.progress(0.92); await warm(); menu.ready(L)
Object.defineProperties(APP, Object.getOwnPropertyDescriptors({ THREE, pace, renderer, scene, camera, P, car, score, cam, smokeFx, skids, light, life, people, cones, mats, plants, U, play, pause, reset, setLevel: swap, setCar, time, setNight: v => { dark = v; setNight(v) }, get V() { return V }, get S() { return S }, get metro() { return metro }, get cops() { return cops }, get TL() { return tl }, get L() { return L }, get START() { return START }, get roads() { return roads }, get audio() { return audio }, get music() { return music }, setScript: f => (script = f), sim: (sec, f) => { const s = script; script = f || script; for (let i = 0; i < sec * 60; i++) { advance(1 / 60); draw(1 / 60, i / 60) } script = s },
  shot(x, y, z, tx, ty, tz, fov = 55) { APP.hold = true; camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(x, y, z); camera.lookAt(tx, ty, tz); camera.getWorldDirection(dir); const n = Math.hypot(dir.x, dir.z) || 1; for (const p of [plants.pools.trees, plants.pools.palms, ...plants.pools.lamps]) p.update(camera.position, dir.x / n, dir.z / n); life.update(0, camera, car, dir.x / n, dir.z / n); renderer.render(scene, camera); return renderer.info.render },
  go: async (x, z, yaw, layer = 0) => { APP.hold = true; try { await S.start(x, z, () => {}); P.place(x, z, yaw, layer); life.traffic?.reset(x, z); cops?.reset?.(x, z); S.shadowNow(x, z); cam.snap(yaw, P.h) } finally { APP.hold = false } },
  state: () => ({ x: car.x, z: car.z, h: P.h, layer: P.layer, kmh: car.speed * 3.6, beta: car.beta * 57.3, gear: car.gear, scale, calls: renderer.info.render.calls, tris: renderer.info.render.triangles, near: S.stats.near, far: S.stats.far, err: S.stats.errors.slice(0, 3) }), bake: () => { V.root.visible = false; const d = light.shoot(START.x, 1.4 + P.h, START.z); V.root.visible = true; let s = ''; for (let i = 0; i < d.length; i += 8192) s += String.fromCharCode(...d.subarray(i, i + 8192)); return btoa(s) } }))
APP.ready = true; requestAnimationFrame(frame)
