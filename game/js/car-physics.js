// Car model, plain numbers only (no three.js, no Rapier) so it can be tested in Node.
// Body axes: x forward, y left, yaw counter-clockwise. World: X east, Z south; forward = (cos yaw, -sin yaw).
// CAR holds every number of version 1's car. Another car gives only what differs: createCar(x, z, yaw, phys).
export const CAR = {
  m: 1480, Iz: 2250, a: 1.33, b: 1.47, h: 0.46, tw: 1.6, R: 0.338, Iw: 3.6,          // mass, inertia, axles, centre of mass, track, wheel
  muF: 1.16, muR: 1.07, peakF: 0.125, peakR: 0.135, peakK: 0.11,                     // tyre grip and the slip where it peaks
  gears: [3.6, 2.25, 1.62, 1.25, 1.0, 0.82], final: 3.45, reverse: 3.4, eff: 0.9,
  torque: [[700, 230], [1500, 340], [2600, 440], [4000, 505], [5200, 510], [6400, 455], [7400, 370], [7800, 0]],
  idle: 900, redline: 7400, limit: 0, brakeF: 11500, brakeR: 6200, handbrake: 5200, eb: [8, 260], bite: 1.22, // bite: extra grip and brake force while braking outside a drift; limit: electronic top speed in m/s, 0 = none
  maxSteer: 0.72, drag: 0.66, roll: 190, g: 9.81,
  // hands: how fast the keys turn the wheel, the rack, and how much the front wheels follow a slide by themselves
  inRate: 4.6, outRate: 7.5, rack: 7, slideSteer: 0.2, follow: [0.6, 0.34],
  // calm hands at speed: a key answers at once but turns the wheel only a little (first: share at 8 and at 30 m/s), more while it is held (grow, per second); use: share of the grip at full lock, slow and fast
  first: [1, 0.3], grow: 0.75, use: [0.92, 0.7], steady: 9, // steady: stability control, per second: outside a drift the car turns as fast as the wheel asks and stops turning when it is let go
 
  // ways into a drift: power (per second, between two speeds), braking into the corner, lifting off, and the flick from side to side
  power: 1.9, powerV: [7.5, 24], trail: 0, lift: 0, flick: 0, tidy: 0.12,
  // the helping hand: angle at full lock, more with throttle, how firmly it holds
  ang: 0.42, angT: 0.2, hold: [5.2, 3.1, 7], keep: [0.72, 1.25, 42], floor: [5.5, 14.5],
  // body on springs: Hz and damping, lean per m/s2 (roll, pitch), how much the moving weight changes the grip
  sus: [1.95, 0.37], lean: [0.0062, 0.0036], lag: 0, lat: 0, swing: 0,
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const curve = (s, C) => Math.sin(C * Math.atan(Math.tan(Math.PI / (2 * C)) * s)) // 1 at s = 1, then falls slowly
export function engineTorque(rpm, p = CAR.torque) {
  if (rpm <= p[0][0]) return p[0][1]
  for (let i = 1; i < p.length; i++) if (rpm <= p[i][0]) return p[i - 1][1] + ((rpm - p[i - 1][0]) / (p[i][0] - p[i - 1][0])) * (p[i][1] - p[i - 1][1])
  return 0
}
const ready = new WeakMap()
/** a full set of numbers from the few a car gives; worked out once per car */
export function fullPhys(phys = CAR) {
  let P = ready.get(phys); if (P) return P
  P = { ...CAR, ...phys }; const k = P.redline / CAR.redline, w = (P.m * P.g) / (CAR.m * CAR.g)
  P.L = P.a + P.b; P.up = 7000 * k; P.lo = 3000 * k; P.dn = 3700 * k; P.dn2 = 3300 * k; P.dn3 = 5600 * k; P.cut = 7600 * k; P.nMin = 2500 * w; P.nMax = 12500 * w; P.flare = 1900 * k; P.pull = 1800 * k
  P.sk = (2 * Math.PI * P.sus[0]) ** 2; P.sd = 4 * Math.PI * P.sus[0] * P.sus[1]; ready.set(phys, P); return P
}
export function createCar(x = 0, z = 0, yaw = 0, phys = CAR) {
  const P = fullPhys(phys)
  return { P, x, z, yaw, vx: 0, vz: 0, r: 0, w: 0, gear: 1, rpm: P.idle, steer: 0, input: 0, shift: 0, ax: 0, ay: 0, beta: 0, speed: 0, u: 0, slipF: 0, slipR: 0, spin: 0, drifting: false, load: 0, braking: 0, arm: 0, over: 0,
    reach: 1, hot: 0, px: 0, py: 0, dpx: 0, dpy: 0, thr: 0, off: 0, side: 0, sideT: 0, hang: 0, stay: false, hbT: 0 } // stay: this press of the brake stopped the car, so it does not become reverse; hbT: seconds of handbrake without steering; px, py: the acceleration the leaning body feels, in m/s2
}
const ON = { mu: 1, drag: 0 }

/** Advances velocities (not position) by dt. inp: throttle 0..1, brake 0..1, steer -1..1 (left +), handbrake 0..1 */
export function stepCar(c, inp, dt, surf = ON) {
  const P = c.P, L = P.L, cy = Math.cos(c.yaw), sy = Math.sin(c.yaw)
  let u = c.vx * cy - c.vz * sy, v = -c.vx * sy - c.vz * cy, r = c.r
  const u0 = u, v0 = v
  // ---- pedals: brake becomes reverse when stopped
  let thr = clamp(inp.throttle || 0, 0, 1), brk = clamp(inp.brake || 0, 0, 1), hb = clamp(inp.handbrake || 0, 0, 1), rev = false
  // Player feedback, 25 December 2026: a held brake stops the car and keeps it there (let go and press again for reverse), it wins over the gas,
  // and Space held on a straight is a real brake too
  if (brk < 0.1) c.stay = false; else if (c.gear > 0 && u > 1.5) c.stay = true
  c.hbT = hb > 0.3 && Math.abs(inp.steer || 0) < 0.2 && c.arm < 0.3 && c.gear > 0 ? c.hbT + dt : 0
  if (c.gear > 0 && brk > 0.1) thr *= 1 - brk * (1 - c.arm)
  if (c.hbT > 0.2 && u > 1) brk = Math.max(brk, 0.7 * hb)
  if (c.gear < 0) { if (thr > 0.05 && u > -1.2) c.gear = 1; else if (thr > 0.05) { brk = thr; thr = 0 } else { thr = brk; brk = 0; rev = true } }
  else if (!c.stay && brk > 0.1 && u < 0.8 && thr < 0.05 && Math.abs(v) < 1.5) { c.gear = -1; rev = true; thr = brk; brk = 0 }
  // ---- steering: keyboard-friendly rate, and front wheels that follow the slide by themselves
  const back = inp.steer === 0 || Math.sign(inp.steer) !== Math.sign(c.input), U = Math.hypot(u, v), wild = Math.max(c.arm, hb > 0.3 ? 1 : 0) // wild: drifting or asking for it, then the hands are quick
  const f0 = P.first[0] + (P.first[1] - P.first[0]) * clamp((U - 8) / 22, 0, 1); c.reach = back ? f0 : Math.min(1, Math.max(c.reach, f0) + P.grow * dt)
  const most = inp.pad ? 1 : Math.max(c.reach, wild), rate = (back ? P.outRate : P.inRate) * dt
  c.input += clamp(clamp(inp.steer, -most, most) - c.input, -rate, rate)
  const beta = U > 1.5 && u > 0 ? Math.atan2(v - P.b * r, u) : 0 // slide angle at the rear axle
  const slide = u > 4 ? clamp((Math.abs(beta) - 0.09) / 0.14, 0, 1) : 0
  const grip = Math.min(0.6, (L * P.muR * P.g * surf.mu * (wild > 0.5 ? 0.95 : P.use[0] + (P.use[1] - P.use[0]) * clamp((U - 10) / 20, 0, 1)) * (1 - 0.3 * brk * (1 - wild))) / Math.max(u * u, 9) + 0.035)
  const follow = u > 3 ? Math.atan2(v + P.a * r, u) : 0
  const target = clamp(c.input * (grip * (1 - slide) + P.slideSteer * slide) + follow * slide * (P.follow[0] + P.follow[1] * c.arm), -P.maxSteer, P.maxSteer)
  c.steer += clamp(target - c.steer, -P.rack * dt, P.rack * dt)
  // ---- intent: only the handbrake asks for a drift; without it the car stays tidy.
  // Gas, braking, lifting off or a flick only carry on a drift that is already there (hot): a quick correction at speed must never throw the car sideways
  const inA = Math.abs(c.input); c.hot = c.arm > 0.5 && Math.abs(beta) > 0.12 ? 1.6 : Math.max(0, c.hot - dt)
  c.off = c.thr > 0.6 && thr < 0.25 ? 0.5 : Math.max(0, c.off - dt); c.thr += (thr - c.thr) * Math.min(1, dt * 12) // just lifted off?
  c.sideT = Math.max(0, c.sideT - dt); if (inA > 0.55) { const s = Math.sign(c.input); if (P.flick && c.hot > 0 && c.side === -s && c.sideT > 0 && U > 10 && thr > 0.3) { c.arm = Math.max(c.arm, P.flick); c.hang = 0.7 } c.side = s; c.sideT = 0.6 }
  c.hang = P.flick && c.arm > 0.5 && Math.abs(beta) > 0.2 && thr > 0.3 ? 0.5 : Math.max(0, c.hang - dt) // keeps the intent alive while a slide passes through straight
  if (hb > 0.3 && U > 4 && inA > 0.2) c.arm = 1
  else if (thr > 0.8 && inA > 0.75 && U > P.powerV[0] && c.hot > 0 && U < P.powerV[1]) c.arm = Math.min(1, c.arm + dt * P.power)
  else if (P.trail && c.hot > 0 && brk > 0.35 && inA > 0.55 && U > 10) c.arm = Math.min(1, c.arm + dt * P.trail)
  else if (P.lift && c.hot > 0 && c.off > 0 && inA > 0.55 && U > 11) { c.arm = Math.min(1, c.arm + dt * P.lift); c.hang = 0.5 }
  else if (c.hang > 0) { }
  else if (thr < 0.1 || Math.abs(beta) < 0.07 || U < 4.5) c.arm = Math.max(0, c.arm - dt * (thr < 0.1 ? 1.5 : 2.4))
  const arm = c.arm
  // ---- body on its springs. Heavy soft cars: the weight arrives late and swings past, and grip follows it
  { const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; for (let i = 0; i < n; i++) { c.dpx += (P.sk * (c.ax - c.px) - P.sd * c.dpx) * h; c.px += c.dpx * h; c.dpy += (P.sk * (c.ay - c.py) - P.sd * c.dpy) * h; c.py += c.dpy * h } }
  const axL = c.ax + (c.px - c.ax) * P.lag, side = clamp((Math.abs(c.py) * P.h) / (P.tw * P.g) * 2, 0, 1), loose = Math.min(1, Math.abs(c.py - c.ay) / 8)
  const bite = c.gear > 0 ? 1 + (P.bite - 1) * brk * (1 - wild) : 1
  const muRear = bite * P.muR * (1 + P.tidy * (1 - arm)) * surf.mu * (1 - P.lat * side * side) * (1 - P.swing * loose * arm), muFront = bite * P.muF * surf.mu * (1 - P.lat * side * side)
  // ---- gearbox
  const ratio = c.gear < 0 ? -P.reverse : P.gears[c.gear - 1]
  const wheelRpm = Math.abs(c.w * ratio * P.final) * 9.549
  if (c.gear > 0) {
    c.shift = Math.max(0, c.shift - dt)
    if (c.shift === 0) {
      const road = Math.abs(u) / P.R * P.final * 9.549
      c.over = wheelRpm > P.up ? c.over + dt : 0
      if (wheelRpm > P.up && c.gear < P.gears.length && (road * P.gears[c.gear] > P.lo || (c.over > 0.3 && U > 6 && c.gear < 3))) { c.gear++; c.shift = 0.16; c.over = 0 }
      else if (c.gear > 1 && wheelRpm < P.dn && road * P.gears[c.gear - 2] < (c.gear === 2 ? P.dn2 : P.dn3)) { c.gear--; c.shift = 0.12 }
    }
  }
  const rpmT = clamp(Math.max(wheelRpm, P.idle + thr * P.flare * (U < 6 ? 1 : 0)), P.idle, P.cut)
  c.rpm += (rpmT - c.rpm) * Math.min(1, dt * 22)
  const soft = P.limit ? clamp((P.limit - u) / 2, 0, 1) : 1
  const n = Math.max(1, Math.round(dt * 480)), h = dt / n
  let Fxs = 0, Fys = 0, slipR = 0, slipF = 0, spin = 0
  for (let i = 0; i < n; i++) {
    const Nf = clamp((P.m * (P.g * P.b - axL * P.h)) / L, P.nMin, P.nMax), Nr = P.m * P.g - Nf
    // front axle
    const cs = Math.cos(c.steer), sn = Math.sin(c.steer), vf = v + P.a * r
    const uf = u * cs + vf * sn, lf = -u * sn + vf * cs
    const af = lf / Math.max(Math.abs(uf), 2.6), Df = muFront * Nf
    const fxf = -clamp(uf * 4, -1, 1) * Math.min(brk * bite * P.brakeF * 0.92, Df * 0.92)
    const sF = Math.abs(af) / P.peakF, fyf = -Math.sign(af) * Df * curve(Math.min(sF, 12), 1.28) * Math.sqrt(1 - Math.min(0.95, (fxf / Df) ** 2))
    // rear axle: driven, combined slip
    const vr = v - P.b * r, Dr = muRear * Nr, wr = c.w * P.R, den = Math.max(Math.abs(u), Math.abs(wr) * 0.7, 3.2)
    const kx = (wr - u) / den / P.peakK, ky = vr / Math.max(Math.abs(u), 2.6, Math.abs(wr) * 0.35) / P.peakR, s = Math.hypot(kx, ky) + 1e-6
    const F = Dr * curve(Math.min(s, 14), 1.42), fxr = (F * kx) / s, fyr = (-F * ky) / s
    // wheel spin
    const cut = c.shift > 0 ? 0.6 : 1, rpmNow = Math.abs(c.w * ratio * P.final) * 9.549
    let T = thr * cut * soft * engineTorque(Math.max(rpmNow, P.pull), P.torque) * ratio * P.final * P.eff
    if (rpmNow > P.redline) T *= clamp(1 - (rpmNow - P.redline) / 250, 0, 1)
    T = clamp(T, -Dr * P.R * (1.04 + 0.5 * arm), Dr * P.R * (1.04 + 0.5 * arm)) // traction help, relaxed while drifting
    const kLim = 1.15 + (U < 7 ? 4.5 : 1.6) * arm; T *= 1 - (1 - arm) * (1 - Math.sqrt(Math.max(0.06, 1 - 0.85 * ky * ky))); T *= clamp(1 - (Math.abs(kx) - kLim) / (0.5 + arm), 0, 1)
    if (thr < 0.02) T -= Math.sign(c.w) * Math.min(Math.abs(c.w) * P.eb[0], P.eb[1]) * Math.min(1, Math.abs(ratio) / 2)
    const abs = u > 3 && wr >= 0 ? clamp((kx + 1.05) / 0.6, 0, 1) : 1, Tb = brk * bite * P.brakeR * P.R * 0.9 * (abs + (1 - abs) * wild) + hb * P.handbrake, stiff = (Dr * P.R * P.R) / (den * P.peakK) * (s < 1.5 ? 1.5 : 1.2 / s)
    let w = c.w + ((T - fxr * P.R) * h) / (P.Iw + h * stiff)
    const db = (Tb * h) / P.Iw; w = Math.abs(w) <= db ? 0 : w - Math.sign(w) * db; c.w = w
    const res = P.drag * U * u + clamp(u * 3, -1, 1) * (P.roll + surf.drag)
    const Fx = fxf * cs - fyf * sn + fxr - res, Fy = fyf * cs + fxf * sn + fyr - clamp(v * 3, -1, 1) * surf.drag * 0.5
    let Mz = P.a * (fyf * cs + fxf * sn) - P.b * fyr
    // drift helper: a gentle hand that keeps the angle where the player asks, never a rail
    if (U > 2.5) {
      const want = -c.input * (P.ang + P.angT * thr) * clamp(U / 13, 0.6, 1), path = c.ay / Math.max(U, 6), H = P.hold
      Mz += P.Iz * slide * arm * clamp((beta - want) * H[0] - (r - path) * H[1], -H[2], H[2])
      if (u > 4 && wild < 1) Mz += P.Iz * (1 - wild) * clamp(((u * (c.steer - 0.035 * c.input)) / L - r) * P.steady, -8, 8) * Math.min(1, (u - 4) / 4)
      const tidy = (1 - arm) * clamp((Math.abs(beta) - 0.06) / 0.05, 0, 1); if (tidy > 0) Mz += P.Iz * tidy * clamp(beta * 16 - (r - path) * 4, -9, 9)
      if (Math.abs(beta) > 0.85) Mz += P.Iz * Math.sign(beta) * (Math.abs(beta) - 0.85) * 26
    }
    const du = Fx / P.m, dv = Fy / P.m // body axes stay fixed during the step; the yaw moves on in move()
    u += du * h; v += dv * h; r += (Mz / P.Iz) * h
    if (U < 2.5) { const k = Math.exp(-h * (thr > 0.05 ? 3 : 9)); v *= k; r *= thr > 0.05 ? Math.exp(-h * 2) : k; if (thr < 0.02 && !rev) u *= Math.exp(-h * 2.5) }
    Fxs += Fx / P.m; Fys += Fy / P.m; slipR = Math.max(slipR, s); slipF = Math.max(slipF, sF); spin = (wr - u) / Math.max(den, 1)
  }
  r = clamp(r, -4.5, 4.5)
  const k = Math.min(1, dt * 14)
  c.ax += (Fxs / n - c.ax) * k; c.ay += (Fys / n - c.ay) * k
  // a slide should not eat all the speed while the throttle is down
  if (slide > 0 && thr > 0.5 && u > 5) { const U1 = Math.hypot(u, v), U0 = Math.hypot(u0, v0), K = P.keep; if (U1 < U0 && U1 > 1) { const f = 1 + ((U0 - U1) / U1) * K[0] * slide * clamp(K[1] - U0 / K[2], 0, 1); u *= f; v *= f } }
  // and a slow slide is kept alive, so a long drift does not die at walking pace
  if (slide > 0 && thr > 0.5 && u > 4) { const U1 = Math.hypot(u, v), f = 1 + (dt * P.floor[0] * slide * c.arm * thr * surf.mu * clamp((P.floor[1] - U1) / 6, 0, 1)) / U1; u *= f; v *= f }
  c.vx = u * cy - v * sy; c.vz = -u * sy - v * cy; c.r = r
  c.u = u; c.speed = Math.hypot(u, v); c.beta = c.speed > 2 && u > 0 ? Math.atan2(v - P.b * r, u) : 0
  c.slipR = slipR; c.slipF = slipF; c.spin = spin; c.load = thr * (c.shift > 0 ? 0.2 : 1); c.braking = brk
  c.drifting = Math.abs(c.beta) > 0.19 && c.speed > 6 && slipR > 1
  return c
}
export function move(c, dt) { c.x += c.vx * dt; c.z += c.vz * dt; c.yaw += c.r * dt }

// ---------------------------------------------------------------- the body on its springs over the road (only for the eye: car-view.js draws these numbers)
const TRAVEL = 0.07 // m the springs give before the bump stops; the tyres never come through the wings
/** wheels: [{ x, z, front }] in car axes, x forwards, z to the right. Adds to each: wx, wz place, h height to show, g road height, o step still being smoothed */
export function createRide(wheels) {
  const f = wheels.find(w => w.front), b = wheels.find(w => !w.front); for (const w of wheels) Object.assign(w, { h: 0, g: 0, o: 0, wx: NaN, wz: NaN })
  return { y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0, y0: 0, sf: 0, ss: 0, hc: 0, wb: f.x - b.x, mid: (f.x + b.x) / 2, tw: 2 * Math.abs(f.z) }
}
/** one spring: value s[x], speed s[v]. rate = how fast the road moves the target. The damper works against the road, so on a steady slope the body neither sinks nor lags */
function spring(s, x, v, target, k, d, dt, rate) { const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; for (let i = 0; i < n; i++) { s[v] += (k * (target - rate * (dt - i * h) - s[x]) + d * (rate - s[v])) * h; s[x] += s[v] * h } }
/** height(x, z) = the road. Fills s: y, p, r = body height, pitch and roll; y0, sf, ss = the road as a plane (height, slope forwards, slope to the right); hc = height in the middle */
export function ride(s, wheels, c, x, z, co, si, dt, height) {
  const hc = (s.hc = height(x, z)), q = dt > 0 ? 1 / dt : 0; let av = 0, fr = 0, rl = 0, gv = 0, gf = 0, gr = 0, jump = false
  for (const w of wheels) {
    const wx = x + w.x * co + w.z * si, wz = z - w.x * si + w.z * co, a = w.front ? 0.5 : -0.5, b = w.z > 0 ? 0.5 : -0.5, go = Math.hypot(wx - w.wx, wz - w.wz); let h = height(wx, wz); if (Math.abs(h - hc) > 0.5) h = hc // beyond the edge of a bridge
    let d = h - w.g; w.wx = wx; w.wz = wz; w.g = h
    if (!(go < 4 + c.speed * dt * 1.5) || Math.abs(d) > 0.6) { jump = true; w.o = d = 0 } // put somewhere else: no springs
    else if (Math.abs(d) > 0.003 + go * 0.12) { w.o += d; d = 0 } // a step (kerb, change of layer) is smoothed, a slope is followed exactly
    w.o *= 1 - Math.min(1, dt * 26); w.h = h - w.o; av += w.h / 4; fr += a * w.h; rl += b * w.h; gv += d / 4; gf += a * d; gr += b * d
  }
  const P = c.P, rough = Math.min(1, c.speed / 30) * 0.0016, soft = P.sus[0] / 1.95, sf = (s.sf = fr / s.wb), ss = (s.ss = rl / s.tw), y0 = (s.y0 = av - sf * s.mid), gy = (gv - (gf / s.wb) * s.mid) * q
  if (jump) { s.y = y0; s.p = sf; s.r = -ss; s.vp = s.vr = 0; s.vy = (sf * co + ss * si) * c.vx + (ss * co - sf * si) * c.vz; return s }
  spring(s, 'y', 'vy', y0 + ((Math.sin(x * 2.3) + Math.sin(z * 3.1)) * rough) / soft, 260 * soft * soft, 13 * soft, dt, gy); spring(s, 'p', 'vp', sf, 170 * soft * soft, 10 * soft, dt, (gf / s.wb) * q); spring(s, 'r', 'vr', -ss, 150 * soft * soft, 9 * soft, dt, (-gr / s.tw) * q)
  if (Math.abs(s.y - y0) > TRAVEL) { s.y = y0 + Math.sign(s.y - y0) * TRAVEL; s.vy = gy } return s
}
