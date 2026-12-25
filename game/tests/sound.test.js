// node --test tests/sound.test.js
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'
import { prebuild, createAudio, engineSpec, engineLoop, buildEngine, SOUND } from '../js/audio.js'
import { TRACKS, createMusic, KEY } from '../js/music.js'
import { CARS } from '../js/cars.js'
import { CAR, createCar, stepCar } from '../js/car-physics.js'
const DIR = new URL('../assets/music/', import.meta.url), DIESEL = { cyl: 8, idle: 650, redline: 5300, deep: 0.95, turbo: 1, diesel: true }, FOUR = { cyl: 4, idle: 750, redline: 6500, deep: 0.4, turbo: 0 }
/** strength of a harmonic of the crank turn (order 4 = four times per turn) in a loop */
const order = (o, k) => { const x = o.l, w = (2 * Math.PI * k * o.rpm) / 60 / 44100; let a = 0, b = 0; for (let i = 0; i < x.length; i++) { a += x[i] * Math.cos(w * i); b += x[i] * Math.sin(w * i) } return Math.hypot(a, b) / x.length }

test('every engine: no broken numbers, no clipping, joins without a click, right revs', () => {
  for (const s of [undefined, DIESEL, FOUR, ...CARS.map(c => c.sound)]) { const o = buildEngine(s); assert.equal(o.pull.length, 8); assert.equal(o.coast.length, 8); assert.equal(o.pops.length, 4)
    for (const [i, p] of [...o.pull, ...o.coast].entries()) { assert.ok(Math.abs(p.rpm / o.spec.points[i % 8] - 1) < 0.002, 'revs'); const turns = (p.l.length / 44100) * p.rpm / 120; assert.ok(Math.abs(turns - Math.round(turns)) < 1e-6, 'whole engine cycles')
      for (const x of [p.l, p.r]) { let top = 0; const d = []; for (let j = 0; j < x.length; j++) { if (!Number.isFinite(x[j])) assert.fail('NaN'); top = Math.max(top, Math.abs(x[j])); if (j) d.push(Math.abs(x[j] - x[j - 1])) } assert.ok(top < 0.99 && top > 0.15, 'peak ' + top); d.sort((a, b) => a - b); assert.ok(Math.abs(x[0] - x.at(-1)) <= d[Math.floor(d.length * 0.999)] * 1.5, 'join') } } }
})
test('firing pattern: the strongest note is where the cylinder count puts it', () => {
  for (const [s, main, rest] of [[FOUR, 2, [1, 3]], [{ cyl: 6, idle: 650, redline: 6000, deep: 0.7, turbo: 0 }, 3, [1, 2]], [{ cyl: 8, idle: 850, redline: 7800, deep: 0.2, turbo: 0 }, 4, [1, 2, 3]]]) { const E = engineSpec(s), o = engineLoop(E, E.redline * 0.6, 1), m = order(o, main); for (const k of rest) assert.ok(m > 1.6 * order(o, k), `${s.cyl} cylinders: order ${main} over ${k}`) }
  const rough = E => { const o = engineLoop(E, E.redline * 0.5, 1); return Math.max(order(o, 1.5), order(o, 2.5)) / order(o, 4) }; assert.ok(rough(engineSpec(DIESEL)) > 3 * rough(engineSpec({ cyl: 8, idle: 850, redline: 7800, deep: 0.2 })), 'the cross-plane V8 burbles, the flat-plane one does not')
})
test('everything is made in under 700 ms (best of three: this PC is shared)', () => { let best = 1e9; for (let i = 0; i < 3 && best > 700; i++) { const t = performance.now(); prebuild([DIESEL]); best = Math.min(best, performance.now() - t) } assert.ok(best < 700, Math.round(best) + ' ms') })

// a stand-in for the browser's sound system that refuses broken numbers
function fakeContext() {
  const stats = { started: 0, params: 0 }, nodes = new Set(), live = new Set(); let now = 0; const ok = (...v) => v.forEach(x => { if (!Number.isFinite(x)) throw new Error('bad number for the sound system: ' + x) })
  const param = (v = 0) => ({ get value() { return v }, set value(x) { ok(x); v = x }, setTargetAtTime(x, t, k) { ok(x, t, k); if (k < 0 || t < 0) throw new Error('bad time'); stats.params++; v = x }, setValueAtTime(x, t) { ok(x, t); v = x }, linearRampToValueAtTime(x, t) { ok(x, t); v = x }, cancelScheduledValues: ok })
  const node = (more = {}) => { const n = { connect: d => { if (!d) throw new Error('connected to nothing'); nodes.add(n); return d }, disconnect() { nodes.delete(n) }, start(t = 0, o = 0) { ok(t, o); if (t < 0 || o < 0) throw new Error('bad start'); stats.started++; n.t0 = Math.max(t, now); n.end = Infinity; live.add(n) }, stop(t = 0) { ok(t); if (n.t0 === undefined) throw new Error('stop before start'); n.end = Math.max(t, now) }, ...more }; return n }
  /** time goes on; sounds that are over say so, like in the browser */
  const tick = d => { now += d; for (const n of live) if (now >= Math.min(n.end, n.buffer && !n.loop ? n.t0 + n.buffer.duration / n.playbackRate.value : Infinity)) { live.delete(n); n.onended?.() } return now }
  return { stats, tick, nodes, live, get currentTime() { return now }, sampleRate: 44100, destination: node(), resume: async () => { }, close: async () => { }, createGain: () => node({ gain: param(1) }), createBiquadFilter: () => node({ frequency: param(350), Q: param(1), gain: param() }), createStereoPanner: () => node({ pan: param() }), createDelay: () => node({ delayTime: param() }), createConvolver: () => node(), createWaveShaper: () => node(), createOscillator: () => node({ frequency: param(440) }),
    createDynamicsCompressor: () => node({ threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }), createBufferSource: () => node({ playbackRate: param(1) }), createBuffer: (c, n) => { const d = Array.from({ length: c }, () => new Float32Array(n)); return { duration: n / 44100, copyToChannel: (a, i) => d[i].set(a), getChannelData: i => d[i] } }, decodeAudioData: async () => ({}) }
}
test('the calls of version 1 still work', () => { const C = fakeContext(), a = createAudio(prebuild(), C); a.resume(); a.fade(1); a.fade(0.12); assert.equal(a.mute(), false); assert.equal(a.mute(), true); const c = createCar(); a.update(c, 0); a.hit(1.8); a.hit(9); a.chime(false); a.chime(true); assert.ok(C.stats.started > 20); assert.deepEqual({ ...SOUND }, { cyl: 6, idle: 900, redline: 7400, deep: 0.45, turbo: 0 }) })
test('30 s of wild driving in every car: the sound system never gets a broken number', async () => {
  const data = prebuild(CARS[0].sound), C = fakeContext(), a = createAudio(data, C); a.fade(1); a.setMusic(0.6); a.setEffects(0.9)
  for (const car of CARS) { await a.setCar(car.sound); const c = createCar(0, 0, 0, Object.keys(car.phys || {}).length ? car.phys : CAR); let drift = 0
    for (let i = 0; i < 1800; i++) { const t = i / 60, sf = t > 20 ? 255 : t > 18 ? 128 : 0, inp = { throttle: t < 1 ? 0 : t % 9 < 7 ? 1 : 0, brake: t % 9 > 8 ? 1 : 0, steer: Math.sin(t * 0.8), handbrake: t % 5 < 0.6 ? 1 : 0 }, soil = sf === 255 ? { mu: 0.6, drag: 1 } : undefined; for (let k = 0; k < 2; k++) stepCar(c, inp, 1 / 120, soil); a.update(c, sf); C.tick(1 / 60); drift = Math.max(drift, c.slipR); if (i % 400 === 90) { a.hit(i / 150); a.cheer(0.9); a.horn(); a.honk(30, -2); a.setSpace(i % 800 === 90 ? 'tunnel' : 'open') } } assert.ok(c.speed >= 0 && drift > 0.9, car.id + ' slid') }
  a.horn(true); a.horn(false); a.horn(false); a.cone(); a.update({ rpm: 900, gear: 1, load: 0 }, 0); await a.dispose()
})
test('tracks: files exist, stay under 3 MB, loops fit the bars', () => {
  assert.ok(TRACKS.length >= 3); assert.equal(new Set(TRACKS.map(t => t.id)).size, TRACKS.length)
  for (const t of TRACKS) { assert.ok(t.ar && fs.existsSync(new URL(t.file, DIR)), t.file); if (!t.loop) continue; const len = t.loop[1] - t.loop[0], bar = 240 / t.bpm; assert.ok(len >= 90 && len <= 150, t.id + ' length'); for (const [f, l] of [[t.file, t.loop], [t.layer, t.layerLoop]]) { assert.ok(fs.statSync(new URL(f, DIR)).size < 3e6, f + ' size'); const n = (l[1] - l[0]) / bar; assert.ok(Math.abs(n - Math.round(n)) < 1e-4 && Math.round(n) % 8 === 0, f + ' bars ' + n) } }
})
test('music player: contract, key and beat for the score notes', async () => {
  const C = fakeContext(), m = createMusic(C, C.createGain()), F = globalThis.fetch; globalThis.fetch = async () => new Response(new ArrayBuffer(8)); for (const k of ['play', 'stop', 'next', 'title', 'level', 'energy']) assert.equal(typeof m[k], 'function'); m.energy(0.5)
  try { assert.equal(await m.play(), true); assert.equal(m.title(), TRACKS[0].ar); assert.equal(KEY.beat, 60 / TRACKS[0].bpm); C.tick(10.01); const g = KEY.grid(10.01); assert.ok(g.t >= 10.0 && g.t - 10.01 < g.step + 1e-6); assert.ok(Math.abs(KEY.hz(5) / KEY.hz(0) - 2) < 1e-9); await m.next(); assert.equal(m.title(), TRACKS[1].ar); await m.play('night'); assert.equal(m.title(), TRACKS.find(t => t.id === 'night').ar); m.energy(NaN); m.energy(1); m.level(0.5); globalThis.fetch = async () => new Response('', { status: 404 }); const w = console.warn; console.warn = () => { }; m.stop(); assert.equal(m.playing, false); assert.equal(KEY.beat, 0); const m2 = createMusic(C, C.createGain()); assert.equal(await m2.next(), false); console.warn = w } finally { globalThis.fetch = F }
})

// ---------------------------------------------------------------- police, horns, trains
const STREET = prebuild(), ready = () => { const C = fakeContext(), a = createAudio(STREET, C), step = (sec, f) => { for (let i = 0; i < sec * 60; i++) { f?.(i / 60, i); a.update({ rpm: 900, gear: 1, load: 0, speed: 0 }, 0); C.tick(1 / 60) } }; a.fade(1); return { C, a, step } }
test('street loops: no broken numbers, no click at the join, calm peaks', () => {
  for (const k of ['wail', 'blip', 'blips', 'hum', 'caught', 'relay']) { const x = STREET[k]; let top = 0; const d = []; for (let i = 0; i < x.length; i++) { assert.ok(Number.isFinite(x[i]), k); top = Math.max(top, Math.abs(x[i])); if (i) d.push(Math.abs(x[i] - x[i - 1])) } assert.ok(top > 0.1 && top < 0.99, k + ' peak ' + top); d.sort((a, b) => a - b); if (['wail', 'blips', 'hum'].includes(k)) assert.ok(Math.abs(x[0] - x.at(-1)) <= d.at(-1) * 1.05, k + ' join'); else assert.ok(Math.abs(x[0]) < 0.05 && Math.abs(x.at(-1)) < 0.05, k + ' starts and ends at nothing') }
})
test('siren: three patrols that change places in the list keep their voices; off, silence and forgotten calls end them', () => {
  const { C, a, step } = ready(); step(1); const calm = C.nodes.size, n0 = C.live.size
  step(6, t => a.siren([{ d: 20 + 60 * t, pan: -0.8, v: -50, mode: 'wail' }, { d: 380 - 60 * t, pan: 0.8, v: 60, mode: 'wail' }, { d: 90, pan: 0, v: 0, mode: 'chirp' }].sort((x, y) => x.d - y.d))); assert.equal(C.live.size - n0, 6, 'two loops for each of three patrols, never restarted'); const s0 = C.stats.started
  step(3, t => a.siren([{ d: 30, pan: 0, v: 0, mode: 'off' }])); assert.equal(C.nodes.size, calm, 'off leaves nothing'); step(1, t => a.siren([{ d: 9, pan: 0, v: 0, mode: 'wail' }, { d: 9, pan: 0, v: 0, mode: 'wail' }, { d: 9, pan: 0, v: 0, mode: 'wail' }, { d: 9, pan: 0, v: 0, mode: 'wail' }])); assert.equal(C.stats.started - s0, 6, 'at most three'); a.siren(true); a.siren(); a.siren([null, { d: NaN }]); step(3, () => a.siren([])); assert.equal(C.nodes.size, calm)
})
/** the quietest moment within 3 s: a far horn (one every 6 s or more, under a second long) may sound while we count; something left behind would stay */
const least = (C, step, f) => { let n = 1e9, l = 1e9; for (let i = 0; i < 12; i++) { step(0.25, f); n = Math.min(n, C.nodes.size); l = Math.min(l, C.live.size) } return [n, l] }
test('60 s with everything at once, then silence: not one node is left', () => {
  const { C, a, step } = ready(); step(1); const [calm, n0] = least(C, step); let most = 0; const kinds = [undefined, 'long', 'short', 'truck', 'party', 'nonsense']
  step(60, (t, i) => { a.siren([0, 1, 2].filter(k => Math.sin(t * (0.7 + k * 0.3) + k) > 0).map(k => ({ d: 5 + 150 * Math.abs(Math.sin(t * 0.3 + k)), pan: Math.sin(t + k), v: 40 * Math.cos(t + k), mode: ['wail', 'chirp', 'off'][Math.floor(t / 5 + k) % 3] }))); a.metro(t % 20 < 12 ? [{ d: 20 + 5 * t, pan: 0.3, v: 22 * Math.abs(Math.sin(t / 5)) }, { d: 60, pan: -0.3, v: 0 }] : []); if (i % 9 === 0) a.honk(3 + (i % 90), Math.sin(i), kinds[(i / 9) % 6]); if (i % 50 === 0) a.chirp(20, -0.4, 1 + (i % 2)); if (i % 31 === 0) a.flash(4); if (i % 400 === 0) { a.caught(); a.cheer(1); a.chime(true); a.hit(9); a.horn() } most = Math.max(most, C.live.size - n0) })
  assert.ok(most < 60, 'sounds at the same time: ' + most); a.flash(12); a.flash(); a.honk(900); step(6, () => { a.siren([]); a.metro([]) }); const [nodes, live] = least(C, step, () => { a.siren([]); a.metro([]) }); assert.equal(nodes, calm, 'nodes'); assert.equal(live, n0, 'running sounds')
})
test('car changes leave nothing behind', async () => { const { C, a, step } = ready(); step(1); const calm = C.nodes.size; await a.setCar(FOUR); step(2); await a.setCar(SOUND); step(2); assert.equal(C.nodes.size, calm) })
