// All effects are made here from maths: engines, tyres, wind, street, hits, crowd. No sound files.
// Engines: every cylinder fires at its real crank angle into its own bank of the exhaust. 8 rev points x 2 loads (gas on, gas off).
// All loops hold whole engine cycles and are driven by one rev value, so they stay in step and cross-fade without a wobble.
import { onNight } from './shared.js'
import { KEY } from './music.js'
const SR = 44100, LO = 22050, TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ramp = (v, a, b) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k) }
let seed = 9; const R = () => (seed = (seed * 48271) % 2147483647) / 2147483647, W = () => R() * 2 - 1
const NZ = 1 << 16, NOISE = new Float32Array(NZ); for (let i = 0; i < NZ; i++) NOISE[i] = W()
const PIPE = new Float32Array(SR * 4)
/** sets the average level of one or more channels together, never above `top` */
const level = (chs, rms, top = 0.98) => { let m = 0, p = 0; for (const a of chs) for (let i = 0; i < a.length; i++) { const v = a[i]; m += v * v; if (v > p) p = v; else if (-v > p) p = -v } m = Math.min(rms / Math.sqrt(m / (chs.length * chs[0].length) + 1e-12), top / (p + 1e-9)); for (const a of chs) for (let i = 0; i < a.length; i++) a[i] *= m; return chs }
/** resonances: list = [Hz, ring 0..1, gain]. Two passes over a loop make its end meet its start. */
function ring(x, list, sr, passes = 2, dry = 0) {
  const N = x.length, out = new Float32Array(N); if (dry) for (let i = 0; i < N; i++) out[i] = x[i] * dry
  for (const [f, r, a] of list) { const b = 2 * r * Math.cos((TAU * f) / sr), c = r * r, g = a * (1 - r) * 2 * Math.sin(Math.min(1.5, (TAU * f) / sr)) ** 0.5; let p = 0, q = 0; for (let s = 1; s < passes; s++) for (let i = 0; i < N; i++) { const z = x[i] * g + b * p - c * q; q = p; p = z } for (let i = 0; i < N; i++) { const z = x[i] * g + b * p - c * q; q = p; p = z; out[i] += z } }
  return out
}
/** the first n samples fade over what comes after the end, so any noise becomes a loop */
const seam = (a, n) => { const N = a.length - n; for (let i = 0; i < n; i++) { const k = i / n; a[i] = a[i] * Math.sqrt(k) + a[N + i] * Math.sqrt(1 - k) } return a.slice(0, N) }

// ---------------------------------------------------------------- engines
export const SOUND = { cyl: 6, idle: 900, redline: 7400, deep: 0.45, turbo: 0 } // version 1's car
/** Fills in what the car list leaves open. Optional extra fields: diesel, flat (flat-plane V8), pops 0..1, horn (Hz). */
export function engineSpec(s = {}) {
  const e = { ...SOUND, ...s }; e.deep = clamp(+e.deep || 0); e.turbo = clamp(+e.turbo || 0); e.diesel = s.diesel ?? (e.turbo > 0 && e.redline < 5200); e.sport = e.diesel ? 0 : clamp((e.redline - 6300) / 2000); e.flat = s.flat ?? (e.cyl === 8 && e.redline > 7600)
  // which bank each firing goes to. Cross-plane V8 1-2-7-3-4-5-6-8 (odd = left): one bank hears gaps of 180-90-180-270 degrees, the burble
  e.bank = e.cyl === 8 ? (e.flat ? [0, 1, 0, 1, 0, 1, 0, 1] : [0, 1, 0, 0, 1, 0, 1, 1]) : e.cyl === 6 ? [0, 1, 0, 1, 0, 1] : Array.from({ length: e.cyl }, () => 0)
  e.lean = e.cyl === 8 && !e.flat // the cross-plane V8 is heard more from one bank, or its burble would cancel out
  e.pops = s.pops ?? (e.diesel ? 0 : 0.18 + 0.82 * e.sport); e.horn = s.horn || 440 - 110 * e.deep
  const lo = e.idle * 0.94, hi = e.redline * 1.03; e.points = Array.from({ length: 8 }, (_, i) => lo * (hi / lo) ** (i / 7)); e.key = JSON.stringify([e.cyl, e.idle, e.redline, e.deep, e.turbo, e.diesel, e.flat, e.pops]); return e
}
const formants = E => { const k = 1.22 - 0.42 * E.deep + 0.2 * E.sport, s = E.sport; return E.diesel ? [[62, 0.98, 1.3], [118 * k, 0.978, 1], [265 * k, 0.97, 0.9], [560 * k, 0.95, 0.7], [1250 * k, 0.92, 0.42], [2300, 0.88, 0.2]] : [[88 * k, 0.978, 1 - 0.55 * s], [178 * k, 0.976, 1 - 0.2 * s], [405 * k, 0.968, 0.95], [880 * k, 0.95, 0.75 + 0.5 * s], [1750 * k, 0.93, 0.4 + 0.65 * s], [2850 * k, 0.91, 0.14 + 0.45 * s]] }
/** One loop. load 1 = gas on, 0 = gas off. Returns { l, r, rpm } with the exact revs of the loop. */
export function engineLoop(E, rpm, load) {
  const n = clamp((rpm - E.idle) / (E.redline - E.idle)), nc = Math.max(4, Math.round(((1.25 - 0.6 * n) * rpm) / 120)), N = Math.round((nc * 120 * SR) / rpm), per = N / nc, gap = per / E.cyl, idle = (1 - n) ** 5, s = E.sport
  const xl = new Float32Array(N), xr = new Float32Array(N), xi = new Float32Array(N), kn = new Float32Array(N), amp = [], head = []
  for (let k = 0; k < E.cyl; k++) { amp.push(1 + 0.1 * Math.sin(k * 2.4 + 1)); head.push((((k * 5) % E.cyl) / E.cyl) * (s > 0.5 ? 6 : 22)) } // cylinders are never equal, nor are their header pipes
  const fire = load ? 1 : 0.4 + 0.5 * idle, jit = 0.07 + 0.22 * idle + (load ? 0 : 0.12), decay = Math.min(SR * (0.0009 + 0.0009 * E.deep), gap * 0.36), rise = 3 + 9 * (1 - load) + 6 * E.deep * (1 - s), kD = Math.exp(-1 / decay), kR = Math.exp(-1 / rise), hiss = (0.16 + 0.3 * load) * (1 - 0.35 * E.deep), len = Math.min(N, Math.round(decay * 7)), push = Math.round(per * 0.21), gulp = Math.round(gap * 1.7)
  const PUSH = Float32Array.from({ length: push }, (_, i) => (0.2 - 0.17 * n) * Math.sin((Math.PI * i) / push)), GULP = Float32Array.from({ length: gulp }, (_, i) => Math.sin((Math.PI * i) / gulp) ** 2)
  let q = Math.floor(R() * NZ)
  for (let c = 0; c < nc; c++) for (let k = 0; k < E.cyl; k++) {
    const x = E.bank[k] ? xr : xl, a = amp[k] * fire * (1 + jit * W()), t0 = (c + k / E.cyl) * per + head[k] + W() * per * (0.0006 + 0.0022 * idle) + N, i0 = Math.floor(t0), f = t0 - i0
    let d = Math.exp(f / decay), r = Math.exp(f / rise); for (let i = 1; i < len; i++) { d *= kD; r *= kR; x[(i0 + i) % N] += a * d * (1 - r) * (1 + hiss * NOISE[(q = (q + 1) & (NZ - 1))]) } // the exhaust valve opens: a sharp pulse with rushing gas in it
    for (let i = 0; i < push; i++) x[(i0 + i) % N] += a * PUSH[i] // then the piston pushes the rest out
    if (load) { const j = i0 + Math.floor(per * 0.5); for (let i = 0; i < gulp; i++) xi[(j + i) % N] -= a * GULP[i] * (0.5 + 0.55 * NOISE[(q = (q + 1) & (NZ - 1))]) } // the intake gulps
    if (E.diesel) { const u = (0.42 + 0.7 * idle) * (load ? 0.8 : 0.35 + 0.65 * idle) * (1 + 0.45 * W()), f1 = (TAU * (1350 + 260 * W())) / SR, f2 = (TAU * (2350 + 420 * W())) / SR; for (let i = 0; i < 260; i++) kn[(i0 + i) % N] += u * (Math.sin(f1 * i) * Math.exp(-i / 58) + 0.5 * Math.sin(f2 * i) * Math.exp(-i / 34) + 0.25 * NOISE[(q + i) & (NZ - 1)] * Math.exp(-i / 22)) } // diesel knock: the block rings at every injection
    else { const j = i0 + Math.floor(per * 0.31), u = 0.05 + 0.1 * idle; for (let i = 0; i < 90; i++) kn[(j + i) % N] += u * NOISE[(q + i) & (NZ - 1)] * Math.exp(-i / 16) } // valve ticking
  }
  // each bank has its own pipe: the wave comes back upside down from the open end
  const pipe = (x, sec) => { const dl = Math.round(sec * SR * (1 - 0.3 * s)), rf = 0.46 + 0.14 * E.deep; let z = 0, dc = 0; PIPE.fill(0, 0, N); for (let p = 0; p < 2; p++) for (let i = 0; i < N; i++) { const j = i - dl; z += (PIPE[j < 0 ? j + N : j] - z) * 0.42; PIPE[i] = x[i] - rf * z } for (let i = 0; i < N; i++) dc += PIPE[i]; dc /= N; for (let i = 0; i < N; i++) x[i] = PIPE[i] - dc; return x }
  const one = E.cyl < 6, len1 = 0.0104 + 0.005 * E.deep, F = formants(E), yl = ring(pipe(xl, len1), F, SR, 2, 0.3), yr = one ? yl : ring(pipe(xr, len1 * (E.lean ? 1.08 : 1.01)), F, SR, 2, 0.3)
  // both ears; an open pipe throws high notes out better than low ones, more so at high revs
  const l = new Float32Array(N), r = new Float32Array(N), ev = E.lean ? 0 : 0.75 * n, [m1, m2, m3, m4] = (E.lean ? [0.95, 0.25, 0.75, 0.42] : [0.6, 0.4, 0.4, 0.6]).map(v => v + (0.5 - v) * ev), k1 = 1 - Math.exp((-TAU * 230) / SR), k2 = 1 - Math.exp((-TAU * 1150) / SR), up = (E.diesel ? 5 + 4 * n : (5.8 - 1.9 * E.deep + 2 * s) * (1 + 1.5 * n)) * (load ? 1 : 0.62), air = load * (0.5 + 1.6 * s) * n
  const ear = (o, g1, g2) => { let h = 0, j = 0; for (let p = 0; p < 2; p++) for (let i = 0; i < N; i++) { let a = yl[i] * g1 + yr[i] * g2; h += (a - h) * k1; a = h + (a - h) * up; j += (a - j) * k2; o[i] = a + (a - j) * air } }; ear(l, m1, m2); one ? r.set(l) : ear(r, m3, m4); level([l, r], 0.3, 9)
  const kI = 1.1 - 0.35 * E.deep, yi = load ? level([ring(xi, [[195 * kI, 0.985, 1.3], [430 * kI, 0.97, 0.7], [980 * kI, 0.94, 0.3 + 0.45 * s], [2100, 0.9, 0.1 + 0.2 * s]], SR)], 0.3, 9)[0] : xi
  const drive = load ? 1.5 + 0.5 * s : 0.9, gi = load * (0.42 + 0.3 * s), hp = 1 - Math.exp((-TAU * 26) / SR), out = o => { let z = 0, y = 0; for (let p = 0; p < 2; p++) for (let i = 0; i < N; i++) { let a = o[i] + yi[i] * gi + kn[i] * 0.2; a = Math.tanh(a * drive + 0.15 * a * a); z += (a - z) * hp; y += (a - z - y) * 0.72; o2[i] = y } o.set(o2) }, o2 = new Float32Array(N); out(l); one ? r.set(l) : out(r)
  level([l, r], 0.2); return { l, r, rpm: (nc * 120 * SR) / N }
}
function popSounds(E) { // unburnt fuel lighting up in the hot pipe: a crack with a low body
  const F = [[128, 0.994, 1.3], ...formants(E).slice(1).map(([f, q, g]) => [f * 1.2, 0.5 + q * 0.5, g])]; return [0, 1, 2, 3].map(k => { const N = Math.round(SR * 0.24), x = new Float32Array(N), t = 130 + 110 * k; for (let i = 0; i < N; i++) x[i] = Math.exp(-i / t) * (1 - Math.exp(-i / 5)) * (0.7 + 0.9 * W()) - 0.3 * Math.exp(-(((i - t * 2.5) / t) ** 2)) + 0.12 * W() * Math.exp(-i / 1500); const y = ring(x, F, SR, 1, 0.7); level([y], 0.16, 9); for (let i = 0; i < N; i++) y[i] = Math.tanh(y[i] * 2.2) * Math.min(1, i / 8, (N - i) / 2500); return level([y], 0.16, 0.9)[0] })
}
const engineParts = E => [...E.points.map((rpm, i) => o => (o.pull[i] = engineLoop(E, rpm, 1))), ...E.points.map((rpm, i) => o => (o.coast[i] = engineLoop(E, rpm, 0))), o => (o.pops = popSounds(E))]
export const buildEngine = s => { const spec = engineSpec(s), o = { spec, pull: [], coast: [] }; for (const f of engineParts(spec)) f(o); return o }

// ---------------------------------------------------------------- tyres and road
const wander = (N, hz, sr) => { const a = new Float32Array(N), st = hz / sr; let p = W(), n = W(), k = 0; for (let i = 0; i < N; i++) { if (k >= 1) { k -= 1; p = n; n = W() } a[i] = p + (n - p) * k * k * (3 - 2 * k); k += st } return a } // smooth random curve
function singLoop() { // rubber blocks stick and slip together: a wavering note near 800 Hz with overtones (tyre squeal lives between 500 and 1500 Hz)
  const X = 3000, N = LO * 3 + X, o = new Float32Array(N), slow = wander(N, 2.6, LO), mid = wander(N, 13, LO), fast = wander(N, 75, LO), am = wander(N, 38, LO), s2 = wander(N, 3.7, LO), f2 = wander(N, 60, LO); let a = 0, b = 0
  for (let i = 0; i < N; i++) { a += (TAU * 800 * (1 + 0.035 * slow[i] + 0.014 * mid[i] + 0.016 * fast[i])) / LO; b += (TAU * 1175 * (1 + 0.04 * s2[i] + 0.02 * f2[i])) / LO; o[i] = Math.tanh((0.78 + 0.3 * am[i]) * (Math.sin(a) + 0.5 * Math.sin(2 * a + 0.6) + 0.34 * Math.sin(3 * a + 1.9) + 0.15 * Math.sin(4 * a) + (0.42 + 0.3 * s2[i]) * (Math.sin(b) + 0.3 * Math.sin(2 * b))) + 0.22 * NOISE[i & (NZ - 1)]) }
  return level([seam(o, X)], 0.2)[0]
}
function rubLoop(rough) { // scrub: the soft start of a slide. rough: a smoking tyre, tearing and pulsing
  const X = 3000, N = LO * 3 + X, x = new Float32Array(N), a = wander(N, rough ? 95 : 40, LO), b = wander(N, rough ? 31 : 9, LO); for (let i = 0; i < N; i++) x[i] = W() * (rough ? Math.max(0.05, 0.25 + 1.8 * a[i] * a[i] + 0.35 * b[i]) : 0.7 + 0.25 * a[i] + 0.2 * b[i])
  return level([seam(ring(x, rough ? [[330, 0.95, 0.7], [610, 0.965, 1], [985, 0.965, 0.9], [1510, 0.95, 0.5], [2300, 0.9, 0.3]] : [[240, 0.95, 0.9], [470, 0.95, 1], [760, 0.93, 0.6], [1250, 0.9, 0.25]], LO, 1), X)], 0.2)[0]
}
function gravelLoop() { // stones hitting the wheel arches over a bed of sand
  const X = 2000, N = LO * 3 + X, x = new Float32Array(N); let s = 0; for (let i = 0; i < N; i++) { s += (W() - s) * 0.35; x[i] = s * 0.22 } for (let g = 0; g < 900; g++) { const t = Math.floor(R() * (N - 400)), a = R() ** 3 * 1.6, f = (TAU * (380 + 2400 * R() * R())) / LO, d = 14 + 50 * R(); for (let i = 0; i < d * 5; i++) x[t + i] += a * Math.sin(f * i) * Math.exp(-i / d) }
  return level([seam(x, X)], 0.17)[0]
}
function paveLoop() { // 24 joints between paving stones, no two alike; played faster with speed
  const N = LO * 2, x = new Float32Array(N); for (let j = 0; j < 24; j++) { const t = Math.floor(((j + 0.5 + W() * 0.06) * N) / 24), a = 0.7 + 0.5 * R(); for (let i = 0; i < 90; i++) x[(t + i) % N] += a * Math.exp(-i / 14) * (0.5 + 0.7 * W()) } return level([ring(x, [[95, 0.985, 1], [210, 0.97, 0.7], [520, 0.94, 0.35]], LO, 2, 0.1)], 0.16)[0]
}
const noiseLoop = () => { const X = 2000, N = LO * 4 + X, o = new Float32Array(N); let b = 0; for (let i = 0; i < N; i++) { b += (W() - b) * 0.3; o[i] = b } return level([seam(o, X)], 0.22)[0] }
function bedLoop(night) { // the far city: traffic that swells and fades; at night deeper, with air conditioners and a few crickets
  const X = 4000, N = LO * 7 + X; return level([0, 1].map(ch => { const o = new Float32Array(N), sw = wander(N, 0.55, LO), s2 = wander(N, 0.9, LO), k1 = night ? 0.025 : 0.045, k2 = night ? 0.09 : 0.2; let a = 0, b = 0, c = 0
    for (let i = 0; i < N; i++) { const w = W(); a += (w - a) * k1; b += (w - b) * k2; c += (b - c) * 0.03; o[i] = a * (1.5 + 0.8 * sw[i]) + (b - c) * (night ? 0.12 : 0.3) * (0.6 + 0.5 * s2[i]) }
    if (night) { const w = TAU / LO; for (let i = 0; i < N; i++) o[i] += 0.012 * (Math.sin(60 * w * i) + 0.8 * Math.sin(120 * w * i + ch)) * (1 + 0.3 * sw[i]); for (let k = 0; k < 9; k++) { const t0 = Math.floor(((k + 0.2 + 0.5 * R()) * (N - LO)) / 9), f = 4050 + 220 * ((k + ch) % 3); for (let j = 0; j < 4; j++) for (let i = 0; i < 700; i++) o[t0 + j * 1150 + i] += 0.007 * Math.sin(f * w * i) * Math.sin((Math.PI * i) / 700) ** 2 } }
    return seam(o, X) }), 0.12)
}
// ---------------------------------------------------------------- single sounds
const crunch = k => { // metal folding, then bits of glass and plastic that fall and roll
  const N = Math.round(SR * 1.15), x = new Float32Array(N); for (let i = 0; i < N; i++) x[i] = W() * (Math.exp(-i / 1100) + 0.07 * Math.exp(-i / 9000) + 0.35 * Math.exp(-(((i - 3800 - 900 * k) / 1300) ** 2)) + 0.16 * Math.exp(-(((i - 9500 + 1500 * k) / 1700) ** 2)))
  const y = ring(x, [148, 233, 371, 527, 794, 1130, 1720, 2480].map((f, i) => [f * (1 + 0.09 * W()), 0.9965 - 0.003 * i, 1.1 - 0.09 * i]), SR, 1, 0.16); for (let g = 0; g < 44; g++) { const u = R(), t = Math.floor(SR * (0.08 + 0.85 * u * u)), f = (TAU * (700 + 4000 * R() * R())) / SR, a = (0.05 + 0.13 * R()) * (1 - 0.7 * u), d = 90 + 260 * R(); for (let i = 0; i < d * 6 && t + i < N; i++) y[t + i] += a * (Math.sin(f * i) + 0.5 * Math.sin(f * 1.47 * i) + 0.4 * NOISE[(i + g * 999) & (NZ - 1)]) * Math.exp(-i / d) }
  for (let i = 0; i < N; i++) y[i] = Math.tanh(y[i] * 2) * Math.min(1, i / 12, (N - i) / 5000); return level([y], 0.16, 0.95)[0]
}
/** falling tones [from Hz, to Hz, decay in samples, level] plus a click of noise */
const damped = (sec, parts, noise = 0, nt = 60) => { const N = Math.round(SR * sec), o = new Float32Array(N); for (const [f0, f1, d, a] of parts) { let p = 0; for (let i = 0; i < N; i++) { p += (TAU * (f1 + (f0 - f1) * Math.exp(-i / (d * 0.3)))) / SR; o[i] += a * Math.sin(p) * Math.exp(-i / d) } } for (let i = 0; i < N; i++) o[i] = (o[i] + noise * W() * Math.exp(-i / nt)) * Math.min(1, i / 30, (N - i) / 600); return level([o], 1, 0.9)[0] }
function blowOff() { // the turbo lets go: a rush of air that flutters
  const N = Math.round(SR * 0.75), x = new Float32Array(N); let a = 0, b = 0; for (let i = 0; i < N; i++) { const t = i / SR, f = 0.36 * Math.exp(-t * 2.6) + 0.06, fl = 0.5 - 0.5 * Math.cos(TAU * (27 * t - 11 * t * t)); a += (W() - a) * f; b += (a - b) * f * 0.35; x[i] = (a - b) * (1 - Math.exp(-t * 160)) * Math.exp(-t * 4.6) * (1 - 0.8 * ramp(t, 0.04, 0.16) * fl) * Math.min(1, (N - i) / 2000) } return level([x], 0.14, 0.9)[0]
}
function crowd() { // a few friends by the road: a rising "ohh", claps, two whistles
  const N = LO * 2, voice = [new Float32Array(N), new Float32Array(N)], clap = [new Float32Array(N), new Float32Array(N)]
  for (let v = 0; v < 14; v++) { const f0 = [130, 165, 190, 240, 290, 350][v % 6] * (1 + 0.12 * W()), t0 = 0.03 + 0.28 * R(), dur = 1 + 0.6 * R(), pan = R(), x = new Float32Array(N), up = 0.35 + 0.3 * R(), wob = wander(N, 7, LO); let p = R(); for (let i = Math.floor(t0 * LO); i < N; i++) { const t = i / LO - t0, k = t / dur; if (k >= 1) break; p += (f0 * (1 + up * Math.sin(Math.PI * Math.min(1, k * 1.25)) + 0.03 * wob[i])) / LO; p -= Math.floor(p); x[i] = ((1 - 2 * p) * 0.8 + 0.3 * W()) * Math.min(1, t * 14) * (1 - k) ** 0.6 } const y = ring(x, v % 3 ? [[520, 0.975, 1.2], [980, 0.965, 0.8], [2500, 0.93, 0.24]] : [[720, 0.97, 1], [1240, 0.96, 0.9], [2650, 0.93, 0.28]], LO, 1); for (let i = 0; i < N; i++) { voice[0][i] += y[i] * (1 - pan); voice[1][i] += y[i] * pan } }
  for (let g = 0; g < 46; g++) { const t = Math.floor(LO * (0.35 + 1.45 * R())), a = (0.5 + 0.5 * R()) * Math.min(1, (N - t) / 9000), d = 60 + 60 * R(); for (let i = 0; i < 500 && t + i < N; i++) { const e = a * W() * Math.exp(-i / d); clap[g & 1][t + i] += e; clap[1 - (g & 1)][t + i] += e * 0.4 } }
  level(voice, 0.15, 9); for (const [t0, f, u] of [[0.42, 1750, 0.3], [0.95, 2050, 0.22]]) { let p = 0; const n = Math.floor(LO * 0.42), j = Math.floor(t0 * LO); for (let i = 0; i < n; i++) { const k = i / n; p += (TAU * f * (1 + u * Math.sin(Math.PI * k) - 0.1 * k)) / LO; const e = 0.05 * Math.sin(Math.PI * k) ** 0.7 * Math.sin(p); voice[0][j + i] += e; voice[1][j + i] += e * 0.7 } }
  return level(voice.map((s, k) => { const y = level([ring(clap[k], [[1050, 0.9, 1], [1650, 0.88, 0.7]], LO, 1)], 0.07, 9)[0]; for (let i = 0; i < N; i++) y[i] = Math.tanh((y[i] + s[i]) * 1.2) * Math.min(1, (N - i) / 6000); return y }), 0.16, 0.95)
}
/** a loudspeaker horn that follows a curve; the number of waves is made whole, so a loop of it joins */
const SPEAKER = Float32Array.from({ length: 1025 }, (_, i) => [1, 0.3, 0.36, 0.1, 0.15, 0.05, 0.05].reduce((s, a, k) => s + a * Math.sin(TAU * (k + 1) * (i / 1024) + k * 0.7), 0))
function speaker(sec, hz, amp) { const N = Math.round(LO * sec), o = new Float32Array(N); let n = 0, p = 0; for (let i = 0; i < N; i++) n += hz(i / LO) / LO; const k = Math.max(1, Math.round(n)) / n; for (let i = 0; i < N; i++) { p += (hz(i / LO) * k) / LO; p -= Math.floor(p); const x = p * 1024, j = x | 0; o[i] = (SPEAKER[j] + (SPEAKER[j + 1] - SPEAKER[j]) * (x - j)) * amp(i / LO) } return level([o], 0.2)[0] }
// Electronic police sirens are sold with 725 to 1575 or 1800 Hz (fedsig.com, two data sheets). The slow "wail": up in 1.5 s, down in 2.7 s, 14 times a minute (the pace is a guess).
const wailLoop = () => { const h = t => (t < 1.5 ? ramp(t, 0, 1.5) : 1 - ramp(t, 1.5, 4.2)); return speaker(4.2, t => 725 * 2.05 ** h(t), t => 0.72 + 0.28 * h(t)) }
const blipHz = t => (t < 0.13 ? 760 + 660 * ramp(t, 0, 0.13) : 1420 - 520 * ramp(t, 0.13, 0.24)), blipAmp = t => (t < 0 || t > 0.24 ? 0 : Math.min(1, t / 0.012, (0.24 - t) / 0.05)) // "whoop"
function humLoop() { // drive of an electric train at 125 Hz with its strongest note at 250 Hz (measured beside a BART train), a thin whine on top; played faster with speed
  const N = LO * 2, o = new Float32Array(N), a = wander(N, 5, LO); for (const [k, g] of [[1, 0.5], [2, 1], [3, 0.22], [4, 0.3], [6, 0.12], [11, 0.05], [13, 0.04]]) { const w = (TAU * 125 * k) / LO, b = (TAU * (125 * k + 0.5 * (k % 3))) / LO; for (let i = 0; i < N; i++) o[i] += g * (Math.sin(w * i + k) + 0.5 * Math.sin(b * i)) } for (let i = 0; i < N; i++) o[i] *= 1 + 0.12 * a[i] * Math.min(1, i / 3000, (N - i) / 3000); return level([o], 0.2)[0]
}
function caughtSound() { // a muted trombone that has been found out: two short notes, one that sags, and a small bell that forgives you. Written in F#, the game moves it into the key of the music
  const N = Math.round(LO * 1.12), o = new Float32Array(N), f0 = 185; for (const [t0, len, st, sag] of [[0, 0.15, 7, 0], [0.19, 0.15, 3, 0], [0.4, 0.58, 0, 3.2]]) { let p = 0; const n = Math.round(len * LO), j = Math.round(t0 * LO); for (let i = 0; i < n && j + i < N; i++) { const u = i / n, t = i / LO, f = f0 * 2 ** ((st - sag * u * u + (sag ? 0.45 * u * Math.sin(TAU * 6.5 * t) : 0)) / 12), c = 520 + 1300 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 1.5; p += f / LO; const e = Math.min(1, t / 0.012, (len - t) / 0.05); let v = 0; for (let k = 1; k < 11; k++) { const q = Math.log((k * f) / c); v += Math.exp(-q * q * 1.6) * Math.sin(TAU * k * p) } o[j + i] += e * v } }
  level([o], 0.2, 0.8); for (const [k, g] of [[8, 0.2], [12, 0.12], [21.6, 0.05]]) { const j = Math.round(0.86 * LO), w = (TAU * f0 * k) / LO; for (let i = 0; j + i < N; i++) o[j + i] += g * Math.sin(w * i) * Math.exp(-i / 1700) * Math.min(1, i / 20, (N - j - i) / 900) } return o
}
/** Makes every sound once, before the game starts. Give it the sound values of the cars to have ready (none: version 1's car). */
export function prebuild(sounds) {
  const list = [].concat(sounds || SOUND), eng = new Map(); for (const s of list) { const e = buildEngine(s); eng.set(e.spec.key, e) }
  return { eng, first: engineSpec(list[0]).key, sing: singLoop(), scrub: rubLoop(false), rough: rubLoop(true), gravel: gravelLoop(), pave: paveLoop(), noise: noiseLoop(), day: bedLoop(false), night: bedLoop(true), crunch: [0, 1, 2].map(crunch), blow: blowOff(), crowd: crowd(),
    thud: damped(0.4, [[105, 36, 4200, 1], [190, 80, 1500, 0.35]], 0.25, 160), kerb: damped(0.24, [[92, 48, 2300, 1], [310, 260, 700, 0.18]], 0.3, 120), cone: damped(0.2, [[235, 190, 1300, 1], [430, 390, 900, 0.5], [890, 850, 420, 0.22]], 0.35, 70),
    wail: wailLoop(), blip: speaker(0.25, blipHz, blipAmp), blips: speaker(2, t => blipHz(t % 0.32), t => (t < 0.64 ? blipAmp(t % 0.32) : 0)), hum: humLoop(), caught: caughtSound(), relay: damped(0.05, [[2300, 2100, 90, 0.5], [980, 900, 170, 0.6]], 0.5, 22) }
}

// ---------------------------------------------------------------- the live mix
export function createAudio(data, C = new (window.AudioContext || window.webkitAudioContext)()) {
  const gain = (v, to) => { const g = C.createGain(); g.gain.value = v; if (to) g.connect(to); return g }, filt = (type, f, q, to) => { const b = C.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.connect(to); return b }, pan = (p, to) => { const s = C.createStereoPanner(); s.pan.value = p; s.connect(to); return s }
  const buf = (chs, sr = SR) => { const l = Array.isArray(chs) ? chs : [chs], b = C.createBuffer(l.length, l[0].length, sr); l.forEach((a, i) => b.copyToChannel(a, i)); return b }, loop = (b, to, at = 0, rate = 1) => { const s = C.createBufferSource(); s.buffer = b; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(C.currentTime, at); return s }
  const ends = (s, ...n) => { s.onended = () => { s.disconnect(); for (const x of n) x?.disconnect() } } // a sound that is over leaves nothing behind
  const once = (b, to, v, rate = 1, t = C.currentTime, p = 0) => { const s = C.createBufferSource(), q = p ? pan(p, to) : null, g = gain(v, q || to); s.buffer = b; s.playbackRate.value = rate; s.connect(g); ends(s, g, q); s.start(t); return s }
  const knob = p => { let last = NaN; return (v, k = 0.05) => { if (Math.abs(v - last) <= 1e-4 * (1 + Math.abs(v))) return; last = v; p.setTargetAtTime(v, C.currentTime, k) } } // skips changes nobody can hear
  /** the same for a sound that somebody has to keep alive: when the calls stop, it fades out by itself after 0.7 s */
  const held = p => { let last = 0, until = 0; return (v, k = 0.08) => { const t = C.currentTime; if (Math.abs(v - last) <= 2e-3 * Math.abs(v) && (v === 0 || t < until - 0.4)) return; last = v; until = t + 0.7; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, k); if (v) p.setTargetAtTime(0, until, 0.15) } }
  // end of the chain: two volumes, a limiter, and a soft ceiling just under full scale
  const ceil = C.createWaveShaper(), cv = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.24 * Math.tanh((a - 0.7) / 0.24)) } ceil.curve = cv; ceil.connect(C.destination)
  const lim = C.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.16; lim.connect(gain(0.5 * MAKEUP, ceil))
  const master = gain(0.0001, lim), fxV = gain(0.64, master), muV = gain(0.54, master), duck = gain(1, muV), music = gain(1, duck), bright = filt('highshelf', 6000, 0.7, fxV); bright.gain.value = -9 // nothing harsh above 6 kHz
  const bus = gain(1, bright), far = gain(1, fxV) // bus = near the car (echoes in a tunnel), far = the street
  { const dl = C.createDelay(0.3), dr = C.createDelay(0.3), f = filt('lowpass', 1500, 0.5, dl); f.connect(dr); dl.delayTime.value = 0.071; dr.delayTime.value = 0.113; dl.connect(pan(-0.8, gain(0.1, bright))); dr.connect(pan(0.8, gain(0.085, bright))); bus.connect(f) } // the street answers from the buildings on both sides
  let space = 'open', cave = null
  const setSpace = s => { if (s === space) return; space = s; if (s === 'tunnel' && !cave) { const sr = C.sampleRate, N = Math.round(sr * 1.7), ir = C.createBuffer(2, N, sr); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let a = 0; for (let i = 0; i < N; i++) { const t = i / sr; a += (Math.random() * 2 - 1 - a) * (0.5 * Math.exp(-t * 2.4) + 0.07); d[i] = a * Math.exp(-t * 3.4) * Math.min(1, t * 90) } for (const [t, g] of [[0.011, 0.9], [0.019, 0.7], [0.031, 0.6], [0.047, 0.45]]) d[Math.round((t + ch * 0.0023) * sr)] += g * 0.5 } const cn = C.createConvolver(), send = gain(0, cn); cn.buffer = ir; cn.connect(gain(0.9, bright)); bus.connect(send); cave = knob(send.gain) } cave?.(s === 'tunnel' ? 0.75 : 0, 0.12) }

  // ---- engine
  const popV = gain(1.7, bus), eV = gain(0.3, bus), cut = gain(1, eV), eLP = filt('lowpass', 900, 0.5, cut); let mot = null, boost = 0
  const mount = set => { // all loops start together at the same point of the engine cycle
    const E = set.spec, out = gain(0.0001, eLP), t = C.currentTime, mk = o => { const g = gain(0, out), s = loop(buf([o.l, o.r]), g, 0, E.idle / o.rpm); return { n: g, g: g.gain, r: s.playbackRate, s, rpm: o.rpm } }, old = mot
    mot = { E, out, pull: set.pull.map(mk), coast: set.coast.map(mk), pops: set.pops.map(p => buf(p)), lg: set.pull.map(o => Math.log(o.rpm)) }; boost = 0; out.gain.setTargetAtTime(1, t, 0.08); if (old) { old.out.gain.setTargetAtTime(0, t, 0.08); const all = [...old.pull, ...old.coast]; all.forEach((l, i) => { ends(l.s, l.n, i ? null : old.out); l.s.stop(t + 0.7) }) } }
  const eng = data.eng; mount(eng.get(data.first)); let want = data.first
  const setCar = async s => { const E = engineSpec(s); want = E.key; if (!eng.has(want)) { const o = { spec: E, pull: [], coast: [] }; for (const f of engineParts(E)) { f(o); await new Promise(r => setTimeout(r, 0)) } eng.set(E.key, o) } if (want === E.key && mot.E.key !== E.key) mount(eng.get(E.key)) } // a new engine is made in small steps, so the picture does not freeze
  // ---- turbo
  const NB = buf(data.noise, LO), whV = gain(0, bus), wh = C.createOscillator(), wh2 = C.createOscillator(); wh.connect(whV); wh2.connect(gain(0.35, whV)); wh.start(); wh2.start(); const rushV = gain(0, bus), rushF = filt('bandpass', 2600, 1.1, rushV); loop(NB, rushF, 1.1)
  const kWf = knob(wh.frequency), kWf2 = knob(wh2.frequency), kWg = knob(whV.gain), kRg = knob(rushV.gain), kRf = knob(rushF.frequency), kLP = knob(eLP.frequency), kE = knob(eV.gain), blowB = buf(data.blow)
  // ---- tyres: left and right rear sing a little apart; the front pair is lighter and higher
  const tyF = filt('lowpass', 5200, 0.5, bus), sB = buf(data.sing, LO), tyre = (b, p, at = 0, rate = 1) => { const g = gain(0, p ? pan(p, tyF) : tyF), s = loop(b, g, at, rate); return { g: knob(g.gain), r: knob(s.playbackRate) } }
  const sL = tyre(sB, -0.45), sR = tyre(sB, 0.45, 1.37, 1.07), sF = tyre(sB, 0, 2.2, 1.3), sc = tyre(buf(data.scrub, LO)), ro = tyre(buf(data.rough, LO)), gr = tyre(buf(data.gravel, LO)), pv = tyre(buf(data.pave, LO))
  // ---- wind and road roar
  const wG = gain(0, bus), wB = filt('bandpass', 500, 0.5, wG), rG = gain(0, bus), rF = filt('lowpass', 300, 0.6, rG); loop(NB, wB); loop(NB, rF, 2.3); const kW = knob(wG.gain), kWF = knob(wB.frequency), kR = knob(rG.gain), kRF = knob(rF.frequency)
  // ---- the city, by day and by night
  const dayG = gain(0, far), nightG = gain(0, far), kD = knob(dayG.gain), kN = knob(nightG.gain); loop(buf(data.day, LO), dayG); loop(buf(data.night, LO), nightG); let dark = 0; const off = onNight(v => { dark = v; kD(0.34 * (1 - v), 0.6); kN(0.42 * v, 0.6) })
  /** where something is on the street: duller with distance, left or right. Give the end of the sound to `ends`. */
  const dull = d => 450 + 5200 * Math.exp(-d / 75), spot = (d, side) => { const p = pan(clamp(side || 0, -1, 1) * 0.8, bus), f = filt('lowpass', dull(d), 0.5, p); return [f, p] }
  /** a horn: notes in Hz, gates = [[start, length], ...] in seconds, or null to hold it (then the result lets go) */
  const beep = (to, notes, t, gates, v, cut = 2600, soft = 0.012, done) => { const lp = filt('lowpass', cut, 0.7, to), bp = filt('peaking', 1500, 1, lp), o = gain(0, bp); bp.gain.value = 7; let end = t; for (const [a, len] of gates || [[0, 0]]) { o.gain.setTargetAtTime(v, t + a, soft); if (gates) { end = t + a + len; o.gain.setTargetAtTime(0, end, 0.03) } }
    const os = notes.map(h => { const s = C.createOscillator(); s.type = 'sawtooth'; s.frequency.value = h; s.connect(o); s.start(t); if (gates) s.stop(end + 0.3); return s }); os[0].onended = () => { for (const x of [...os, o, bp, lp]) x.disconnect(); done?.() }; return () => { const e = C.currentTime; o.gain.setTargetAtTime(0, e, 0.03); os.forEach(s => s.stop(e + 0.3)) } }, two = f => [f, f * 1.256] // two notes, like most car horns
  const cr = data.crunch.map(b => buf(b)), thud = buf(data.thud), kerb = buf(data.kerb), coneB = buf(data.cone), crowdB = buf(data.crowd, LO), farF = filt('lowpass', 900, 0.5, far), echo = C.createDelay(1), fb = gain(0.35, echo); echo.delayTime.value = 0.21; echo.connect(fb); echo.connect(gain(0.35, far))

  // ---- things that move: patrols with a siren, trains. The list has no names and changes its order, so everything goes to the voice that was nearest to it
  const crew = (max, make) => { const V = []; return (list, set) => { const t = C.currentTime, L = list.filter(e => e && Number.isFinite(e.d)).slice(0, max).map(e => ({ ...e, voice: null })), free = new Set(V)
    for (const e of L) { const b = e.id != null && V.find(v => v.id === e.id && free.has(v)); if (b) { e.voice = b; free.delete(b) } }
    for (;;) { let best = 9, E, W; for (const e of L) if (!e.voice) for (const v of free) { const c = Math.abs(Math.log((e.d + 5) / (v.d + 5))) + 0.5 * Math.abs((e.pan || 0) - v.pan); if (c < best) { best = c; E = e; W = v } } if (!E) break; E.voice = W; free.delete(W) }
    for (const e of L) { if (!e.voice) { const slot = [0, 1, 2].find(k => !V.some(v => v.slot === k)); V.push(e.voice = Object.assign(make(slot, e), { slot })) } Object.assign(e.voice, { id: e.id, d: e.d, pan: e.pan || 0, heard: t }) }
    set(L); for (const v of free) { v.quiet(); if (t - v.heard > 1.5) { v.end(); V.splice(V.indexOf(v), 1) } } } }
  const wailB = buf(data.wail, LO), blipsB = buf(data.blips, LO), blipB = buf(data.blip, LO), humB = buf(data.hum, LO), caughtB = buf(data.caught, LO), relayB = buf(data.relay)
  const patrol = crew(3, (slot, e) => { const p = pan(clamp(e.pan || 0, -1, 1) * 0.8, bus), f = filt('lowpass', dull(e.d), 0.5, p), w = gain(0, f), b = gain(0, f), sw = loop(wailB, w, slot * 1.3), sb = loop(blipsB, b), kw = held(w.gain), kb = held(b.gain), kr = [knob(sw.playbackRate), knob(sb.playbackRate)], kf = knob(f.frequency), kp = knob(p.pan), tune = [1, 0.965, 1.04][slot]
    return { play(v, mode, d, side, speed) { const r = tune * 343 / (343 - clamp(speed || 0, -45, 45)); kw(mode === 'chirp' ? 0 : v); kb(mode === 'chirp' ? v : 0, 0.03); for (const k of kr) k(r, 0.12); kf(dull(d), 0.12); kp(clamp(side, -1, 1) * 0.8, 0.1) }, quiet() { kw(0, 0.14); kb(0, 0.14) }, end() { for (const x of [sw, sb]) x.stop(); for (const x of [sw, sb, w, b, f, p]) x.disconnect() } } })
  const train = crew(2, (slot, e) => { const p = pan(clamp(e.pan || 0, -1, 1) * 0.8, far), f = filt('lowpass', dull(e.d), 0.5, p), h = gain(0, f), n = gain(0, f), nf = filt('bandpass', 700, 0.6, n), sh = loop(humB, h, slot * 0.7), sn = loop(NB, nf, 1 + slot), kh = held(h.gain), kn = held(n.gain), kr = knob(sh.playbackRate), kb = knob(nf.frequency), kf = knob(f.frequency), kp = knob(p.pan)
    return { play(e) { const s = clamp(Math.abs(e.v || 0) / 22), a = clamp(1 - e.d / 170) ** 1.5 / (1 + e.d / 35); kh(a * (0.02 + 0.2 * ramp(s, 0, 0.7)), 0.25); kn(a * 0.62 * s ** 1.5, 0.25); kr(0.4 + 0.75 * s, 0.25); kb(450 + 1000 * s, 0.25); kf(dull(e.d), 0.25); kp(clamp(e.pan || 0, -1, 1) * 0.8, 0.25) }, quiet() { kh(0, 0.3); kn(0, 0.3) }, end() { for (const x of [sh, sn]) x.stop(); for (const x of [sh, sn, h, n, nf, f, p]) x.disconnect() } } })
  let horns = 0

  let on = true, fadeV = 0, last = C.currentTime, ld = 0, gear = null, pops = 0, nextPop = 0, nextCut = 0, cls = 0, thumpT = 0, nextFar = last + 5, stopHorn = null, sing = 0, wasLoad = 0, lastCr = 0; const VOL = 0.9
  const pop = (t, v) => once(mot.pops[Math.floor(Math.random() * 4)], popV, v, 0.85 + Math.random() * 0.4, t, Math.random() * 0.8 - 0.4), kM = knob(master.gain), dip = (to, back) => { const t = C.currentTime; duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(to, t, 0.02); duck.gain.setTargetAtTime(1, t + 0.18, back) }
  const api = {
    ctx: C, music, master, resume: () => C.resume(), setCar, setSpace, dispose() { off(); return C.close?.() },
    mute() { on = !on; kM(on ? Math.max(0.0001, VOL * fadeV) : 0.0001, 0.05); return on }, fade(v) { fadeV = v; kM(on ? Math.max(0.0001, VOL * v) : 0.0001, 0.12) },
    setMusic(v) { muV.gain.setTargetAtTime(clamp(v) ** 2 * 1.5, C.currentTime, 0.05) }, setEffects(v) { fxV.gain.setTargetAtTime(clamp(v) ** 2 * 0.79, C.currentTime, 0.05) },
    /** Every frame. c = the car (rpm, load, gear, shift, speed, u, w, beta, slipR, slipF, ax), sf = surface under it: 0 road, 128 paving, 255 sand. */
    update(c, sf = 0) {
      const t = C.currentTime, dt = clamp(t - last, 0.001, 0.1), E = mot.E, sp = Math.abs(c.speed || 0), load = clamp(c.load || 0); last = t; gear ??= c.gear
      ld += (load - ld) * (1 - Math.exp(-dt / (load > ld ? 0.035 : 0.06)))
      const n = clamp((c.rpm - E.idle) / (E.redline - E.idle), 0, 1.05), still = 1 - ramp(n, 0.02, 0.16), rpm = Math.max(300, c.rpm) * (1 + (still + 0.55 * sing) * (0.012 * Math.sin(t * 5.1) + 0.009 * Math.sin(t * 8.7 + 1) + 0.008 * Math.sin(t * 2.3))) // idle that breathes, and wheels that grab and slip in a drift
      const l = Math.log(rpm), P = mot.lg, q1 = ld ** 0.85, z1 = (1 - ld) ** 0.85; for (let i = 0; i < 8; i++) { let k = l < P[i] ? (i ? (l - P[i - 1]) / (P[i] - P[i - 1]) : 1) : i < 7 ? (P[i + 1] - l) / (P[i + 1] - P[i]) : 1; k = k > 0 ? k ** 0.8 : 0; const a = mot.pull[i], b = mot.coast[i]; a.g.setTargetAtTime(k * q1, t, 0.016); b.g.setTargetAtTime(k * z1, t, 0.016); a.r.setTargetAtTime(rpm / a.rpm, t, 0.016); b.r.setTargetAtTime(rpm / b.rpm, t, 0.016) }
      kLP(clamp(520 + 700 * E.sport + ld * (2600 + 2200 * E.sport) + n * (900 + 1700 * E.sport) + (E.diesel ? 1500 : 0), 300, 7000), 0.04); kE((0.24 + 0.05 * still + ld * 0.3 + n * (0.17 + 0.08 * E.sport)) * (1 + 0.13 * sing * Math.sin(t * 23 + 2 * Math.sin(t * 5))), 0.02)
      // gear change: the pull breaks for a moment, the driveline knocks
      if (c.gear !== gear) { const up = c.gear > gear; gear = c.gear; if (sp > 2) { cut.gain.setTargetAtTime(up ? 0.42 : 0.7, t, 0.012); cut.gain.setTargetAtTime(1, t + (up ? 0.12 : 0.06), 0.03); once(kerb, bus, 0.16 + 0.1 * E.deep, 0.8); if (up && E.pops > 0.3) { pop(t + 0.03, 0.42 * E.pops); pop(t + 0.085 + Math.random() * 0.03, 0.3 * E.pops) } } }
      // rev limiter: the spark is cut about 15 times a second
      if (c.rpm > E.redline * 0.985 && load > 0.5) { if (nextCut < t) nextCut = t + 0.01; while (nextCut < t + 0.05) { cut.gain.setTargetAtTime(0.2, nextCut, 0.004); cut.gain.setTargetAtTime(1, nextCut + 0.028, 0.006); if (E.pops > 0.4 && Math.random() < 0.4) pop(nextCut + 0.02, 0.22 * E.pops); nextCut += 0.064 + Math.random() * 0.008 } }
      // lift off at high revs: crackle and pops
      if (wasLoad > 0.6 && load < 0.3 && n > 0.4 && !(c.shift > 0) && E.pops > 0.05) { pops = Math.round((2 + 9 * E.pops) * n); nextPop = t + 0.05; wasLoad = 0 } wasLoad = load > wasLoad ? load : wasLoad * Math.exp(-dt * 6); if (load > 0.4) pops = 0
      while (pops > 0 && nextPop < t + 0.05 && n > 0.2) { const w = Math.max(t, nextPop); pop(w, E.pops * (0.3 + 0.55 * Math.random() ** 1.5) * (0.5 + 0.5 * n)); if (Math.random() < 0.35) pop(w + 0.022, E.pops * 0.25); pops--; nextPop = w + 0.035 + 0.15 * Math.random() }
      // turbo: spools up behind the gas, whistles, and lets go when the foot lifts
      if (E.turbo) { const b = ld * clamp(0.12 + n * 1.5), was = boost; boost += (b - boost) * (1 - Math.exp(-dt / (b > boost ? 0.5 : 0.22))); if (load < 0.35 && was > 0.42) { once(blowB, bus, 0.55 * E.turbo * was, 0.92 + 0.2 * Math.random()); boost = was * 0.4 } const wf = (1300 + 2300 * boost) * (1 + 0.012 * Math.sin(t * 3.1) + 0.008 * Math.sin(t * 7.7)); kWf(wf, 0.06); kWf2(wf * 1.31, 0.06); kWg(0.017 * E.turbo * boost ** 1.4 * (0.3 + 0.7 * ld), 0.06); kRg(0.24 * E.turbo * boost ** 2 * (0.3 + 0.7 * ld), 0.06); kRf(1200 + 1700 * boost, 0.08) } else { kWg(0); kRg(0) }
      // tyres: scrub first, then the note, then tearing when it smokes
      const spin = Math.abs((c.w || 0) * 0.34 - (c.u ?? sp)), side = sp * Math.abs(Math.sin(c.beta || 0)), sv = Math.max(spin * 0.7, side), s = clamp(((c.slipR || 0) - 0.95) / 4.8) * ramp(sv, 0.6, 5), soft = sf > 200 ? 1 : 0, pave = !soft && sf > 60 ? 1 : 0, grip = soft ? 0.03 : pave ? 0.5 : 1, heavy = 1 + clamp((c.ax || 0) * 0.02, -0.12, 0.12)
      sing += (s - sing) * (1 - Math.exp(-dt / (s > sing ? 0.09 : 0.13))); const q = sing, a = ramp(q, 0.12, 0.75), rough = ramp(q, 0.45, 1) * ramp(spin + side, 4, 13), fr = ramp((c.slipF || 0) - 1.4, 0, 3) * ramp(sp, 5, 14) * grip * (1 - 0.6 * a), side2 = clamp((c.beta || 0) * 1.6, -0.6, 0.6), hz = (0.8 + 0.2 * ramp(sv, 2, 16) + 0.1 * q) / heavy, wl = 1 + 0.035 * Math.sin(t * 1.3) + 0.03 * Math.sin(t * 3.1 + 1), wr = 1 + 0.035 * Math.sin(t * 1.7 + 2) + 0.03 * Math.sin(t * 2.6), fl = 1 + 0.16 * Math.sin(t * 2.2 + 1) + 0.12 * Math.sin(t * 5.3) // a long slide never holds one note
      sL.g(0.31 * a * grip * fl * (1 - side2 * 0.5), 0.04); sR.g(0.31 * a * grip * (2 - fl) * (1 + side2 * 0.5), 0.04); sL.r(hz * wl, 0.07); sR.r(hz * 1.07 * wr, 0.07); sF.g(0.13 * fr, 0.06); sF.r(1.18 + 0.12 * ramp(sp, 6, 25), 0.1); sc.g((0.42 * ramp(q, 0.02, 0.3) * (1 - 0.45 * a) + 0.2 * fr) * (soft ? 0.3 : 1), 0.05); sc.r(0.8 + 0.5 * ramp(sv, 0, 14), 0.08); ro.g(0.42 * rough * (soft ? 0.1 : 1), 0.06); ro.r(0.75 + 0.45 * ramp(sv, 3, 18), 0.08)
      const roll = ramp(sp, 0.5, 14); gr.g(soft * (0.5 * roll + 0.35 * ramp(spin, 2, 9)), 0.05); gr.r(0.7 + clamp((sp + spin * 0.5) / 26), 0.08); pv.g(pave * 0.6 * roll, 0.04); pv.r(clamp(sp / 11, 0.2, 2.6), 0.05)
      kW(Math.min(0.6, 0.62 * (sp / 50) ** 1.6 * (1 + 0.18 * Math.sin(t * 1.7) + 0.1 * Math.sin(t * 4.3 + 2))), 0.12); kWF(330 + sp * 17, 0.12); kR(Math.min(0.55, 0.5 * (sp / 30) ** 0.9), 0.1); kRF(170 + sp * 9, 0.1)
      // kerb: front wheels, then the rear ones a wheelbase later
      const k = soft ? 2 : pave; if (k !== cls) { if (sp > 1.5 && t > thumpT) { const v = clamp(0.25 + sp / 22) * (cls + k === 3 ? 0.5 : 1); once(kerb, bus, 0.8 * v, 0.9 + 0.2 * Math.random(), t, -0.2); once(kerb, bus, 0.7 * v, 0.8 + 0.15 * Math.random(), t + clamp(2.8 / sp, 0.04, 0.6), 0.2); thumpT = t + 0.22 } cls = k }
      if (t > nextFar) { nextFar = t + (dark > 0.5 ? 14 : 6) + Math.random() * 16; const p = pan(Math.random() * 1.6 - 0.8, farF), f = 330 + Math.random() * 130, len = 0.12 + 0.25 * Math.random(); beep(p, two(f), t, Math.random() < 0.5 ? [[0, len], [0.42, 0.16]] : [[0, len]], 0.035, 2600, 0.012, () => p.disconnect()) } // somebody far away uses the horn
    },
    /** A crash; v = speed change in m/s. Small values sound like a cone. The music steps back for big ones. */
    hit(v) { if (v < 2) return api.cone(); const t = C.currentTime, a = clamp(v / 10, 0.12, 1); lastCr = (lastCr + 1 + Math.floor(Math.random() * 2)) % 3; once(thud, bus, 0.35 + 1.25 * a, 1.15 - 0.3 * a); once(cr[lastCr], bus, 0.1 + 2.15 * a, 1.2 - 0.35 * a + 0.1 * Math.random(), t, Math.random() * 0.5 - 0.25); if (a > 0.55) once(cr[(lastCr + 1) % 3], bus, 0.9 * a, 0.72, t + 0.05); if (v > 3) dip(1 - 0.65 * a, 0.3 + 0.4 * a) },
    cone() { once(coneB, bus, 0.95, 0.85 + 0.35 * Math.random(), C.currentTime, Math.random() * 0.8 - 0.4) },
    /** horn() short, horn(true) holds, horn(false) lets go */
    horn(hold) { stopHorn?.(); stopHorn = null; if (hold === false) return; const stop = beep(bus, two(mot.E.horn), C.currentTime, hold ? null : [[0, 0.42]], 0.16); if (hold) stopHorn = stop },
    /** Another car uses its horn, d metres away; side -1 left .. 1 right; kind: nothing, 'short', 'long', 'truck' or 'party' (two, two, three). At most five at a time. */
    honk(d = 20, side = 0, kind) { if (horns > 4 || !(d < 400)) return; horns++; const [f, p] = spot(d, side), R = Math.random, big = kind === 'truck', h = big ? 150 + 35 * R() : 330 + 130 * R(), v = HONK / (1 + d / 18)
      const gates = kind === 'short' ? [[0, 0.09 + 0.04 * R()]] : kind === 'long' ? [[0, 1 + 0.5 * R()]] : big ? [[0, 0.8 + 0.4 * R()]] : kind === 'party' ? [0, 0.19, 0.52, 0.71, 1.04, 1.23, 1.42].map(a => [a, 0.105]) : R() < 0.4 ? [[0, 0.16 + 0.2 * R()], [0.5, 0.3]] : [[0, 0.16 + 0.3 * R()]]
      beep(f, big ? [h, h * 1.26, h * 1.5] : two(h), C.currentTime, gates, v * (big ? 0.95 : 1), big ? 1700 : 2600, big ? 0.05 : 0.012, () => { horns--; f.disconnect(); p.disconnect() }) },
    /** Once per picture: patrols with a siren, at most 3: [{ d metres, pan -1..1, v metres per second towards us, mode 'wail' | 'chirp' | 'off', id? }]. [] = silence. Without calls it fades by itself. */
    siren(list) { if (!Array.isArray(list)) return; patrol(list.filter(e => e && e.mode !== 'off'), L => { let sum = 0; for (const e of L) sum += (e.loud = SIREN / (1 + e.d / 28)) ** 2; const k = Math.min(1, (SIREN * 0.9) / (Math.sqrt(sum) + 1e-9)); for (const e of L) e.voice.play(e.loud * k, e.mode, e.d, e.pan || 0, e.v) }) }, // three close ones together are no louder than one
    /** "Pull over": n short siren blips from a patrol, 1 or 2 */
    chirp(d = 15, side = 0, n = 2) { if (!(d < 400)) return; const [f, p] = spot(d, side), t = C.currentTime, v = CHIRP / (1 + d / 28); for (let k = 0, m = clamp(Math.round(n) || 1, 1, 3); k < m; k++) { const s = C.createBufferSource(), g = gain(v, f); s.buffer = blipB; s.connect(g); ends(s, g, ...(k === m - 1 ? [f, p] : [])); s.start(t + k * 0.32) } dip(0.65, 0.5) },
    /** The high beams of the car behind: a tiny relay, on and off. Only closer than 10 m. */
    flash(d = 5) { if (!(d < 10)) return; const v = 0.3 * (1 - Math.max(0, d) / 10) ** 0.7, t = C.currentTime; once(relayB, bus, v, 0.95 + 0.1 * Math.random(), t); once(relayB, bus, v * 0.6, 0.82, t + 0.12) },
    /** Once per picture: trains near us, at most 2: [{ d, pan, v metres per second, id? }] */
    metro(list) { if (Array.isArray(list)) train(list.filter(e => e && e.d < 170), L => { for (const e of L) e.voice.play(e) }) },
    /** The police have got you: about one second, in the key of the music */
    caught() { let r = KEY.hz(0) / 370; while (r > 1.25) r /= 2; while (r < 0.75) r *= 2; once(caughtB, far, 0.68, r, C.currentTime + 0.05); dip(0.4, 0.7) },
    /** People by the road; level 0..1. */
    cheer(v = 0.6) { const t = C.currentTime + 0.12, a = clamp(v); once(crowdB, far, 0.28 + 0.5 * a, 0.97 + 0.08 * Math.random(), t, Math.random() * 0.8 - 0.4); if (a > 0.5) once(crowdB, far, 0.4 * a, 1.13, t + 0.21, 0.4); if (a > 0.8) once(crowdB, far, 0.4 * a, 0.87, t + 0.4, -0.5); dip(0.75, 0.6) },
    /** Points: notes from the key of the music, on its beat. */
    chime(big) { const { t: t0, step } = KEY.grid(C.currentTime), ns = big ? [0, 2, 4, 5, 7] : [2, 4]; ns.forEach((d, i) => { const f = KEY.hz(d), t = t0 + i * step, o = C.createOscillator(), m = C.createOscillator(), mg = gain(0, o.frequency), e = gain(0, far), len = i === ns.length - 1 ? 0.3 : 0.14; o.frequency.value = f; m.frequency.value = f * 3; mg.gain.setValueAtTime(f * 1.1, t); mg.gain.setTargetAtTime(0, t, 0.05); m.connect(mg); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(big ? 0.23 : 0.18, t + 0.004); e.gain.setTargetAtTime(0, t + 0.01, len); o.connect(e); if (big) e.connect(echo); o.start(t); m.start(t); ends(o, e); ends(m, mg); o.stop(t + len * 7); m.stop(t + len * 7) }) },
  }
  return api
}
const HONK = 0.17, SIREN = 0.6, CHIRP = 0.72 // of other cars, right beside us
const MAKEUP = 0.85 // sets the level after the browser's compressor, which adds gain by itself
