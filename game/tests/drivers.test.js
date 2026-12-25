// The habits of the traffic: driver types, the impatient one, sirens, stops, exits, and 60 minutes on King Fahd Road without a scratch.
// The long run uses worker threads: this file starts itself again as a worker. LEVEL=<path of a level.json> takes another copy of the road, MINUTES=<n> another length, DENSITY=<n> more or fewer cars (the game drives King Fahd Road with 1.4), JOINS=<n> every n-th join for each of two seeds (24), THREADS=<n> how many at once (2).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads'
import { createTraffic } from '../js/traffic.js'; import { DRIVERS, PRESS, LINES } from '../js/drivers.js'; import { CARS, TRAFFIC } from '../js/cars.js'
const cars = [...CARS, ...TRAFFIC], DT = 1 / 60, H = Math.hypot, mean = l => l.reduce((a, b) => a + b, 0) / (l.length || 1), clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const FILE = process.env.LEVEL || new URL('../levels/king_fahd/level.json', import.meta.url), MINUTES = +process.env.MINUTES || 60

const boxes = (A, B, m = 0) => { // do two turned rectangles overlap? (separating axes)
  const ca = A.cx || 0, cb = B.cx || 0, dx = B.x + Math.cos(B.yaw) * cb - A.x - Math.cos(A.yaw) * ca, dy = A.z - Math.sin(A.yaw) * ca - B.z + Math.sin(B.yaw) * cb; if (H(dx, dy) > (H(A.l, A.w) + H(B.l, B.w)) / 2) return false; const k = Math.abs(Math.cos(B.yaw - A.yaw)), q = Math.abs(Math.sin(B.yaw - A.yaw))
  for (const [U, V] of [[A, B], [B, A]]) { const c = Math.cos(U.yaw), s = Math.sin(U.yaw); if (Math.abs(dx * c + dy * s) > (U.l + V.l * k + V.w * q) / 2 - m || Math.abs(dy * c - dx * s) > (U.w + V.l * q + V.w * k) / 2 - m) return false } return true
}
function touching(T, out, t) { for (let a = 0; a < T.list.length; a++) for (let b = a + 1; b < T.list.length; b++) { const A = T.list[a], B = T.list[b]; if (Math.abs(A.x - B.x) < 13 && Math.abs(A.z - B.z) < 13 && Math.abs(A.y - B.y) < 2 && A.layer === B.layer && boxes(A, B)) out.push(`${t.toFixed(1)} s: ${A.who} ${A.id} and ${B.who} ${B.id} at ${A.x.toFixed(0)}, ${-A.z.toFixed(0)}`) } }
/** a straight motorway, n lanes a side, the left one at y = -5 (eastbound) */
function highway({ n = 4, v = 100, long = 9000, limit } = {}) { const lanes = []; for (let i = 0; i < n; i++) for (const d of [1, -1]) lanes.push({ p: [-long * d, d * (-5 - 3.6 * i), 0, d * (-5 - 3.6 * i), long * d, d * (-5 - 3.6 * i)], v, road: 0, layer: 0, next: [], light: -1 }); return { lanes, lights: [], roads: [{ limit }] } }
const SPOT = '__spot'
/** the player on that motorway: drives in the left lane, plan(t, me, T) may change v (m/s wanted), dec (m/s2, how hard he brakes), y (place across) */
function ride({ seed = 1, kmh = 80, min = 3, plan, L = highway(), each, density = 1 }) {
  const T = createTraffic(L, { cars, seed, density }), me = { x: -8700, y: -5, v: kmh / 3.6, want: kmh / 3.6, to: -5, dec: 4, l: 4.885, w: 1.84 }, r = { T, hits: new Set(), crash: [], press: [], near: 0, on: 0 }; T.reset(me.x, -me.y); let cur = null
  for (let i = 0; i < min * 3600 && me.x < 8300; i++) {
    const t = i * DT; plan?.(t, me, T, cur); let a = clamp((me.want - me.v) / DT, -me.dec, 3); if (me.want >= me.v) for (const V of T.list) { const d = V.x + V.cx - me.x - (V.l + me.l) / 2; if (!V.free && d > -3 && d < 90 && Math.abs(-V.z - me.y) < 2) a = Math.min(a, d < 2 ? -8 : 2.5 * (1 - ((3 + me.v * 0.9 + Math.max(0, me.v * (me.v - V.v)) / 5) / d) ** 2)) } // he does not run into others himself
    me.v = Math.max(0, me.v + Math.max(a, -me.dec) * DT); me.x += me.v * DT; me.y += clamp(me.to - me.y, -1.6 * DT, 1.6 * DT); const P = { x: me.x, z: -me.y, y: 0, yaw: 0, v: me.v, vx: me.v, vz: 0, fx: 1, fz: 0, l: me.l, w: me.w, cx: 0 }
    T.step(DT, P); let near = 0, on = 0
    for (const V of T.list) {
      if (boxes(V, P)) r.hits.add(`${V.who} ${V.id} at ${t.toFixed(1)} s`); if (V.who !== 'impatient') continue; if (V.md > 0 && H(V.x - P.x, V.z - P.z) < 150) near++; if (V.md > 0 && V.tg?.id === -7) on++
      if (V.md === 1 && V.tg?.id === -7) { if (!cur || cur.id !== V.id || cur.end) r.press.push((cur = { id: V.id, V, t, gaps: [], flash: 0, bursts: 0, horn: 0, beam: 0, dark: 9, hz: 0, thanks: 0, end: 0, max: 0 })) }
      if (cur && cur.id === V.id) {
        const gap = me.x - me.l / 2 - V.x - V.cx - V.l / 2; if (V.md === 1 && !cur.end && V.tg?.id === -7) { cur.max = t - cur.t; if (gap < 8) { cur.close ??= t; if (t - cur.close > 3) cur.gaps.push(gap) } } else if (!cur.end) { cur.end = t; cur.why = V.md }
        if (V.beam && !cur.beam && !cur.end) { cur.flash++; if (cur.dark > 0.6) cur.bursts++; cur.dark = 0 } if (!V.beam) cur.dark += DT; cur.beam = V.beam; if (V.horn && !cur.end) cur.horn++; if (V.hazard && !cur.lamp && (!cur.end || t - cur.end < 14)) cur.hz++; if (V.hazard && (!cur.end || t - cur.end < 14)) cur.hs = (cur.hs || 0) + DT; cur.lamp = V.hazard; } if (cur && cur.id === V.id && (!cur.end || t - cur.end < 16)) { const gap = me.x - me.l / 2 - V.x - V.cx - V.l / 2; if (V.say === 'thanks') cur.thanks++; if (V.md === 4) cur.cut = true; if (gap < -me.l - V.l && Math.abs(-V.z - me.y) < 1 && cur.cut) cur.front = true
      }
    }
    r.near = Math.max(r.near, near); r.on = Math.max(r.on, on); if (i % 5 === 0) touching(T, r.crash, t); each?.(T, t, me, cur)
  }
  return r
}

/** A player who drives on the real lanes: left lane, changing speed, now and then hard on the brake, stops at red lights and behind others. */
function pilot(T, x, y, rnd) {
  const N = T.net, me = { g: -1, s: 0, v: 15, want: 22, dec: 4, next: 5, until: 0, l: 4.885, w: 1.84 }; let bd = 1e9; for (let i = 0; i < N.G.length; i += 5) { const g = N.G[i]; if (N.segs[g].built || N.VP[i] < 19 || N.len[g] < 200) continue; const d = H(N.X[i] - x, N.Y[i] - y); if (d < bd) { bd = d; me.g = g; me.s = (i - N.off[g]) * N.hs[g] } }
  const cell = () => N.noff[me.g] + Math.max(0, Math.min(N.noff[me.g + 1] - N.noff[me.g] - 1, Math.round(me.s / N.hs[me.g] / 4))), at = () => N.off[me.g] + clamp(Math.round(me.s / N.hs[me.g]), 0, N.off[me.g + 1] - N.off[me.g] - 1); for (let k = 0; k < 5 && N.nb[0][cell()] >= 0; k++) { const e = cell(); me.s = N.ns[0][e]; me.g = N.nb[0][e] }
  return t => {
    if (t > me.next) { me.next = t + 8 + rnd() * 25; if (rnd() < 0.3) { me.want = 3; me.dec = 6 + rnd() * 6; me.until = t + 2.5 } else { me.want = (45 + rnd() * 75) / 3.6; me.dec = 4 } } if (me.until && t > me.until) { me.until = 0; me.want = 24; me.dec = 4 }
    let i = at(); const c = N.TX[i], s = N.TY[i], x = N.X[i], y = N.Y[i], z = N.Z[i]; let a = clamp((me.want - me.v) / DT, -me.dec, 2.6), look = me.s, g = me.g, d = 0; while (d < 70) { const k = N.off[g] + clamp(Math.round(look / N.hs[g]), 0, N.off[g + 1] - N.off[g] - 1); if (N.VP[k] * 1.1 < me.v) a = Math.min(a, -((me.v ** 2 - (N.VP[k] * 1.1) ** 2) / (2 * Math.max(d, 1)))); look += 5; d += 5; if (look > N.len[g]) { if (N.light[g] >= 0 && T.lights()[N.light[g]] < 2) { a = Math.min(a, -(me.v ** 2) / (2 * Math.max(0.5, d - 8))); break } if (!N.succ[g].length) { a = Math.min(a, -3); break } look -= N.len[g]; g = N.succ[g][0] } }
    for (const V of T.list) { const dx = V.x + Math.cos(V.yaw) * V.cx - x, dy = -V.z + Math.sin(V.yaw) * V.cx - y, on = dx * c + dy * s; if (on < 0 || on > 80 || Math.abs(dy * c - dx * s) > 2.3 + on * 0.02 || Math.abs(V.y - z) > 3) continue; const f = on - (V.l + me.l) / 2; a = Math.min(a, f < 1.5 ? -9 : 2.6 * (1 - ((3 + me.v + Math.max(0, me.v * (me.v - V.v)) / 5) / f) ** 2)) }
    me.v = Math.max(0, me.v + clamp(a, -Math.max(me.dec, 8), 3) * DT); me.s += me.v * DT; if (me.s > N.len[me.g] && N.succ[me.g].length) { me.s -= N.len[me.g]; const S = N.succ[me.g]; me.g = S.reduce((b, q) => (Math.abs(N.turn[q]) + (N.VP[N.off[q]] < 14 ? 1 : 0) < Math.abs(N.turn[b]) + (N.VP[N.off[b]] < 14 ? 1 : 0) ? q : b), S[0]) }
    i = at(); const o = me.s - (i - N.off[me.g]) * N.hs[me.g], yaw = Math.atan2(N.TY[i], N.TX[i]); return { g: me.g, x: N.X[i] + N.TX[i] * o, z: -N.Y[i] - N.TY[i] * o, y: N.Z[i], layer: N.LY[i], yaw, v: me.v, vx: Math.cos(yaw) * me.v, vz: -Math.sin(yaw) * me.v, fx: Math.cos(yaw), fz: -Math.sin(yaw), l: me.l, w: me.w, cx: 0, end: !N.succ[me.g].length && me.s > N.len[me.g] - 30 }
  }
}
/** A robot player on the way `way` (lanes one after the other), from metre s. He makes room for nobody and brakes only for what is in front of him on his own way. */
function robot(N, way, s, v) {
  const wo = [0]; for (let i = 0; i < way.length; i++) wo.push(wo[i] + N.len[way[i]]); const Q = [0, 0, 0, 0, 0, 0], end = () => wo.at(-1), me = { s, v, way, wo, P: null, end }
  const at = q => { let k = 0; while (k < way.length - 1 && q > wo[k + 1]) k++; const g = way[k], i = N.off[g] + clamp(Math.round((q - wo[k]) / N.hs[g]), 0, N.off[g + 1] - N.off[g] - 1), o = q - wo[k] - (i - N.off[g]) * N.hs[g]; Q[0] = N.X[i] + N.TX[i] * o; Q[1] = N.Y[i] + N.TY[i] * o; Q[2] = N.TX[i]; Q[3] = N.TY[i]; Q[4] = N.VP[i]; Q[5] = i; me.g = g }
  me.grow = far => { while (end() < me.s + far && N.succ[way.at(-1)].length) { way.push(N.succ[way.at(-1)][0]); wo.push(end() + N.len[way.at(-1)]) } }
  me.pose = () => { at(me.s); const yaw = Math.atan2(Q[3], Q[2]), i = Q[5]; return (me.P = { x: Q[0], z: -Q[1], y: N.Z[i], layer: N.LY[i], yaw, v: me.v, vx: Q[2] * me.v, vz: -Q[3] * me.v, fx: Q[2], fz: -Q[3], l: 4.885, w: 1.84, cx: 0 }) }
  me.drive = (T, want, dec = 4) => { // want: m/s, or nothing for the speed of the road
    at(me.s); let v = me.v, a = clamp(((want ?? Q[4]) - v) / DT, -dec, 2.5); const near = T.list.filter(V => Math.abs(V.x - me.P.x) < 60 && Math.abs(V.z - me.P.z) < 60 && Math.abs(V.y - me.P.y) < 3)
    for (let d = 3; d < 60; d += 3) { at(me.s + d); if (Q[4] * 1.05 < v) a = Math.min(a, -(v * v - (Q[4] * 1.05) ** 2) / (2 * d)); for (let i = near.length - 1; i >= 0; i--) { const V = near[i], c = Math.cos(V.yaw), n = Math.sin(V.yaw), x = Q[0] - V.x - c * V.cx, y = Q[1] + V.z - n * V.cx; if (Math.abs(x * c + y * n) > V.l / 2 + 0.6 || Math.abs(y * c - x * n) > V.w / 2 + 0.95) continue; near.splice(i, 1); const f = d - 2.5 - 1, vl = Math.max(0, V.v * (c * Q[2] + n * Q[3])), need = v > vl ? (v * v - vl * vl) / (2 * Math.max(0.3, f - 1)) : 0; a = Math.min(a, f < 1.2 ? -9 : 2.6 * (1 - ((3 + v + Math.max(0, v * (v - vl)) / 5) / f) ** 2), need > 2.5 ? -need * 1.1 : 9) } }
    me.v = Math.max(0, v + clamp(a, -9, 3) * DT); me.s += me.v * DT; return me.pose()
  }
  me.pose(); return me
}
/** Watches the cars around a robot. A touch is the car's fault when it came from another lane, had to give way there (or nobody had), and he was in that place or less than 1.5 s from it when the car drove in (2.5 s when it only crept in or moved off there); or when it changed into his lane. Otherwise he ran into it himself. */
function watch(N, me) {
  const log = new Map(), ids = new Map(); return { hard: 0, see(T, t) {
    for (const V of T.list) {
      if (Math.abs(V.x - me.P.x) > 45 || Math.abs(V.z - me.P.z) > 45 || Math.abs(V.y - me.P.y) > 2) continue; const f = V.odo + V.fr; let h = ids.get(V.id); if (!h) ids.set(V.id, (h = { side: -9 })); if (V.fs >= 0 && me.way.includes(V.rt[0]) && !me.way.includes(V.fs)) h.side = t; if (V.v < 0.2) h.stood = true; else if (h.stood && V.v > 0.5) { h.stood = false; for (const [k, q] of log) if (q.id === V.id) log.delete(k) } // it moves off again: judge that anew
      for (let k = 0; k < Math.min(2, V.n); k++) for (const c of N.conf[V.rt[k]]) { const j = c.kind === 1 || c.pr > 0 || me.way.includes(V.rt[k]) ? -1 : me.way.indexOf(c.o), key = `${V.id} ${V.rt[k]} ${c.o} ${c.s0}`; if (j < 0 || f < V.ro[k] + c.s0 || log.has(key)) continue; const e = me.wo[j] + c.o0 - me.s - 2.44; log.set(key, { id: V.id, late: e > -(c.o1 - c.o0) - 5 && e / Math.max(3, me.v) < (V.v < 2 ? 2.5 : 1.5), end: V.ro[k] + c.s1 + V.rr + 2 }) }
      if (boxes(V, me.P)) { let bad = t - h.side < 3; for (const q of log.values()) if (q.id === V.id && q.late && V.odo < q.end) bad = true; return { t: +t.toFixed(1), who: V.who, id: V.id, bad, v: +V.v.toFixed(1), me: +me.v.toFixed(1), lane: V.rt[0], his: me.g, x: V.x | 0, y: -V.z | 0 } }
    } return null } }
}
/** He drives over the joins of a level, one after the other: 130 m on the way there, 50 m after it. */
function joins(T, every, from = 0) {
  const N = T.net, J = [], pre = N.succ.map(() => []), r = { n: 0, car: [], own: [] }; N.succ.forEach((S, g) => S.forEach(b => pre[b].push(g)))
  for (let g = 0; g < N.conf.length; g++) for (const c of N.conf[g]) if (c.kind === 2 && N.VP[N.off[g] + clamp(Math.round(c.s0 / N.hs[g]), 0, N.off[g + 1] - N.off[g] - 1)] > 6 && !J.some(q => q.g === g && Math.abs(q.s - c.s0) < 40)) J.push({ g, s: c.s0 })
  for (let j = from; j < J.length; j += every) {
    const way = [J[j].g]; let s = J[j].s - 130; while (s < 0) { const p = pre[way[0]].filter(b => !way.includes(b)).sort((a, b) => N.len[b] - N.len[a])[0]; if (p === undefined) { s = 2; break } way.unshift(p); s += N.len[p] }
    const me = robot(N, way, s, 0), past = me.wo[way.indexOf(J[j].g)] + J[j].s + 50, eye = watch(N, me); me.v = N.VP[N.off[way[0]] + clamp(Math.round(s / N.hs[way[0]]), 0, N.off[way[0] + 1] - N.off[way[0]] - 1)]; T.reset(me.pose().x, me.P.z); r.n++; let still = 0
    for (let i = 0; i < 1800 && me.s < past && still < 12; i++) { me.grow(70); T.step(DT, me.drive(T)); still = me.v < 0.1 ? still + DT : 0; const h = eye.see(T, i * DT); if (h) { (h.bad ? r.car : r.own).push({ j, ...h }); break } }
  }
  r.all = J.length; return r
}
/** A road and a ramp that joins it. The robot (on: lane 0 the road, 2 the ramp) comes to the join together with a car from the other lane, `off` metres ahead of it. stand: he stops there, `where` metres after the first place where they touch, for that many seconds; past = cars from the other lane that went on meanwhile. */
const ramp = () => { const p = []; for (let i = 0; i <= 40; i++) p.push(-700 + i * 17.5, -45 * (1 - i / 40) ** 2); const lane = (p, v, next) => ({ p, v, road: 0, layer: 0, next, light: -1 }); return { lanes: [lane([-1400, 0, -700, 0, 0, 0], 100, [1]), lane([0, 0, 1600, 0], 100, []), lane(p, 70, [1])], lights: [], roads: [{}] } }
function meet(T, on, off, kmh, stand = 0, where = 0) {
  const N = T.net, to = N.conf[on].find(c => c.kind === 2).s0, his = N.conf[2 - on].find(c => c.kind === 2).s0, me = robot(N, [on, 1], to - 260, kmh / 3.6), eye = watch(N, me), r = { hit: null, hard: 0, stood: 0, past: 0 }, still = new Map(), lane = new Map(); T.reset(me.P.x, me.P.z); let V = null, id = 0, keep, stop = 0, gone = 0
  for (let i = 0; i < (60 + stand * 2) * 60; i++) {
    const t = i * DT, left = to - me.s; if (!V && left < 230) { V = T.list.filter(W => W.rt[0] === 2 - on && W.v > 6).sort((a, b) => Math.abs(his - a.odo + a.ro[0] - left) - Math.abs(his - b.odo + b.ro[0] - left))[0]; id = V?.id } if (V && V.id !== id) V = null
    if (stand) { const d = to + where - me.s - 2.44; if (!gone && d < 0.4) { stop += DT; if (stop > stand) gone = t } me.drive(T, gone ? kmh / 3.6 : d < 0.4 ? 0 : Math.min(kmh / 3.6, Math.sqrt(6 * Math.max(0.05, d - 0.3))), 8) }
    else if (V && left > 120) me.drive(T, clamp(V.v + (left - (his - V.odo + V.ro[0]) + off) * 0.4, 3, 36), 5); else me.drive(T, (keep ??= me.v));
    T.step(DT, me.P); r.hit ??= eye.see(T, t); if (V && left < 120 && left > -5 && !stand) r.hard = Math.min(r.hard, V.a); if (!stand && (r.hit || left < -60)) break
    if (stand) for (const W of T.list) { const w = W.v < 0.2 ? (still.get(W.id) || 0) + DT : 0; still.set(W.id, w); if (gone && w > t - gone) r.stood = Math.max(r.stood, t - gone); if (stop > 0 && !gone && W.rt[0] === 1 && lane.get(W.id) === 2 - on) r.past++; lane.set(W.id, W.rt[0]) }
    if (gone && t > gone + 60) break
  }
  if (V) r.met = 1; return r
}
// red: over the line at a red light. rolled: passed it on amber and came to a stand behind a queue, bumper just past the end
async function long({ file, min, seed, spot, level }) {
  const { rng } = await import('../js/shared.js'), L = JSON.parse(fs.readFileSync(file)), T = createTraffic(L, { cars, seed, max: 60, density: +process.env.DENSITY || 1 }), rnd = rng(seed + 99), who = {}, r = { crash: [], hits: [], cars: 0, red: 0, rolled: 0, kmh: 0, n: 0, ms: 0, worst: {} }, mood = new Map(), on = new Map(), seen = new Set(); let P, go
  const start = () => { go = pilot(T, spot[0] + (rnd() - 0.5) * 300, spot[1] + (rnd() - 0.5) * 300, rnd); P = go(0); T.reset(P.x, P.z) }; start(); let t0 = 0
  for (let i = 0; i < min * 3600; i++) {
    const t = i * DT; P = go(t - t0); const a = performance.now(); T.step(DT, P); r.ms += performance.now() - a; const st = T.lights()
    for (const V of T.list) {
      r.n++; r.kmh += V.v * 3.6; if (!seen.has(V.id)) { seen.add(V.id); who[V.who] = (who[V.who] || 0) + 1 } if (boxes(V, P) && Math.abs(V.y - P.y) < 2) { const h = r.hits.at(-1); if (h?.id !== V.id) r.hits.push({ id: V.id, who: V.who, md: V.md, t: +t.toFixed(1), v: +V.v.toFixed(1), me: +P.v.toFixed(1), x: V.x | 0, y: -V.z | 0, on: +((V.x - P.x) * Math.cos(P.yaw) - (V.z - P.z) * Math.sin(P.yaw)).toFixed(1), lane: V.rt[0] === P.g }) }
      const g = V.rt[0], l = T.net.light[g]; if (l >= 0) { const q = V.odo - V.ro[0] + V.fr - T.net.len[g], o = on.get(V.id); if (o?.g === g && o.q < 0 && q >= 0 && st[l] === 0) V.v > 2 ? r.red++ : r.rolled++; on.set(V.id, { g, q }) }
      if (V.md && V.who === 'impatient') { const o = mood.get(V.id); if (!o || o.md !== V.md) mood.set(V.id, { md: V.md, t }); else r.worst[V.md] = Math.max(r.worst[V.md] || 0, t - o.t) } else mood.delete(V.id)
    }
    if (i % 5 === 0) touching(T, r.crash, t); if (P.end || (P.v < 0.1 && (r.still = (r.still || 0) + DT) > 100)) { r.still = 0; t0 = t; start(); on.clear(); mood.clear() } if (P.v > 1) r.still = 0
  }
  r.kmh /= r.n; r.cars = r.n / (min * 3600); r.ms /= min * 3600; r.who = who; r.s = T.stats; void level; return r
}
if (!isMainThread && workerData?.min) parentPort.postMessage(await long(workerData))
const run = j => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: j }); w.once('message', ok); w.once('error', no) })
const threads = async jobs => { const out = [], left = jobs.map((j, i) => [j, i]); await Promise.all(Array.from({ length: +process.env.THREADS || 2 }, async () => { while (left.length) { const [j, i] = left.shift(); out[i] = await run(j) } })); return out }

if (isMainThread) {
  test('the table: every type is complete, shares make 100, lines are Arabic, short and known', () => {
    let sum = 0; for (const [id, d] of Object.entries(DRIVERS)) { sum += d.share; for (const k of ['speed', 'gap', 'stand', 'pull', 'react', 'turn', 'yields']) assert.ok(d[k]?.length === 2 && d[k].every(v => v > 0), `${id}.${k}`); assert.ok(d.ar && Math.abs(d.lane) <= 1 && d.signal >= 0 && d.signal <= 1 && d.horn >= 0 && d.eager > 0, id); assert.ok(d.gap[1] >= 0.55, `${id} keeps too little distance`) }
    assert.ok(sum > 95 && sum < 105, `${sum} %`); for (const [k, l] of Object.entries(LINES)) { assert.ok(l.length > 1, k); for (const s of l) assert.ok(/[\u0600-\u06ff]/.test(s) && !/[A-Za-z]/.test(s) && s.length <= 40, s) }
    for (const kind of ['sedan', 'suv', 'pickup', 'taxi', 'truck', 'bus', 'sport', 'van']) assert.equal(Object.values(DRIVERS).reduce((s, d) => s + (d.cars[kind] || 0), 0), 100, kind)
  })
  test('entries: known driver, lamps 0 or 1, a line is there for one step and only near the player', () => {
    let said = 0; const last = new Map(); ride({ min: 2, seed: 3, each(T, t, me) { for (const V of T.list) { assert.ok(DRIVERS[V.who], V.who); assert.ok((V.beam === 0 || V.beam === 1) && (V.hazard === 0 || V.hazard === 1)); if (V.say) { said++; assert.ok(LINES[V.say], V.say); assert.notEqual(last.get(V.id), V.say); assert.ok(H(V.x - me.x, -V.z - me.y) < 66) } last.set(V.id, V.say) } } }); assert.ok(said > 0)
  })
  test('the impatient one comes from behind, sits close, flashes in bursts, one horn, passes on the right, cuts back in', () => {
    const all = []; for (const seed of [1, 2, 3, 4, 5, 6]) { const r = ride({ seed, kmh: [70, 80, 90][seed % 3], min: 5 }); assert.deepEqual([...r.hits], []); assert.deepEqual(r.crash, []); assert.ok(r.near <= PRESS.near && r.on <= 1, `${r.near} near, ${r.on} with the player`); all.push(...r.press.filter(p => p.end)) }
    const sat = all.filter(p => p.gaps.length > 30), gaps = sat.flatMap(p => p.gaps), cut = all.filter(p => p.front).length; console.log(`behind the player: ${all.length} times in 30 min, close ${sat.length}, distance ${Math.min(...gaps).toFixed(1)} to ${Math.max(...gaps).toFixed(1)} m (mean ${mean(gaps).toFixed(1)}), ${(mean(sat.map(p => p.flash))).toFixed(1)} flashes in ${mean(sat.map(p => p.bursts)).toFixed(1)} bursts, horn ${mean(sat.map(p => p.horn)).toFixed(2)}, longest ${Math.max(...all.map(p => p.max)).toFixed(0)} s, went past on the right and back in ${cut}`)
    assert.ok(all.length >= 15, `only ${all.length}`); assert.ok(sat.length >= 5 && mean(gaps) > 2.8 && mean(gaps) < 6.2 && Math.min(...gaps) > 1.8); assert.ok(sat.every(p => p.bursts >= 1 && p.flash >= 2 * p.bursts)); assert.ok(all.every(p => p.max < 60)); assert.ok(cut >= 4, `${cut} cut in`)
  })
  test('make room and he passes and thanks once with the hazard lights', () => {
    let room = 0, thanks = 0, once = 0, len = []; for (const seed of [1, 2, 3, 4, 5, 6]) {
      const r = ride({ seed, kmh: 80, min: 5, plan(t, me, T, cur) { const free = y => !T.list.some(V => Math.abs(-V.z - y) < 2 && V.x - me.x > -45 && V.x - me.x < 28); if (cur && !cur.end && cur.close && t - cur.close > 1.5 && me.to === -5 && free(-8.6)) { me.to = -8.6; cur.room = true; me.back = t + 16 } else if (me.to !== -5 && t > me.back && free(-5)) me.to = -5 } })
      assert.deepEqual([...r.hits], []); assert.deepEqual(r.crash, []); for (const p of r.press) if (p.room) { room++; if (p.hz) thanks++; if (p.hz === 1) { once++; len.push(p.hs) } assert.ok(p.hz <= 1, `${p.hz} times`) }
    } console.log(`made room ${room} times: thanked ${thanks}, hazard lights ${mean(len).toFixed(1)} s`); assert.ok(room >= 5, `${room}`); assert.ok(thanks / room > 0.7, `${thanks} of ${room}`); assert.ok(mean(len) > 1.4 && mean(len) < 2.6)
  })
  test('the player slams on the brake with him right behind: he stops every time', () => {
    let n = 0, least = 99; for (const kmh of [50, 80, 100, 130]) for (const dec of [6, 9, 12]) for (const seed of [1, 2]) {
      let hit = 0; const r = ride({ seed, kmh, min: 4, plan(t, me, T, cur) { if (cur && !cur.end && cur.close && t - cur.close > 2 && !hit) { hit = t; me.want = 0; me.dec = dec; n++ } if (hit && t > hit + 9) { me.want = kmh / 3.6; me.dec = 4; if (t > hit + 30) hit = 0 } }, each(T, t, me, cur) { if (hit && t < hit + 8) for (const V of T.list) { const gap = me.x - me.l / 2 - V.x - V.cx - V.l / 2; if (gap > -2 && Math.abs(-V.z - me.y) < 1.7) least = Math.min(least, gap) } } })
      assert.deepEqual([...r.hits], [], `${kmh} km/h, ${dec} m/s2, seed ${seed}`); assert.deepEqual(r.crash, [], `${kmh} km/h, ${dec} m/s2, seed ${seed}`)
    } console.log(`hard braking in front of him: ${n} times, 0 contacts, smallest distance left ${least.toFixed(2)} m`); assert.ok(n >= 15, `${n}`)
  })
  // (few cars: the row closes the right lane, so in full traffic a queue of others stands behind the player for ever and he never gets to him)
  test('no way past: he gives up after a while and is not stuck for ever', () => {
    let n = 0, max = 0, gives = 0; for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) { const r = ride({ seed, kmh: 70, min: 5, density: 0.2, L: highway({ n: 2 }), plan(t, me, T) { T.siren([-39, -26, -13, 0, 13, 26].map(d => ({ x: me.x + d, z: 8.6, yaw: 0, v: me.v, l: 4.9, w: 1.9, siren: 0 }))) } }); assert.deepEqual([...r.hits], []); assert.deepEqual(r.crash, []); n += r.press.length; gives += r.T.stats.gives; for (const p of r.press) max = Math.max(max, p.max) } console.log(`a row of cars on the right: ${n} times behind the player, longest ${max.toFixed(0)} s, gave up ${gives}`); assert.ok(n >= 3 && gives > 4, `${n} ${gives}`); assert.ok(max < 60, `${max} s`)
  })
  test('he does it to the others too, and they make room or get passed', () => {
    const s = { presses: 0, passes: 0, thanks: 0, gives: 0 }; for (const seed of [1, 2, 3]) { const T = createTraffic(highway(), { cars, seed }), crash = []; T.reset(-8000, 0); for (let i = 0; i < 9 * 3600; i++) { T.step(DT, { x: -8000 + (27 * i) / 60, z: 300, yaw: 0, v: 27, vx: 27, vz: 0, fx: 1, fz: 0, y: 99 }); if (i % 5 === 0) touching(T, crash, i * DT) } assert.deepEqual(crash, []); for (const k in s) s[k] += T.stats[k] }
    console.log(`with the traffic, 27 min: pressed ${s.presses}, passed on the right ${s.passes}, thanked ${s.thanks}, gave up ${s.gives}`); assert.ok(s.presses > 10 && s.passes > 1 && s.thanks > 2, JSON.stringify(s))
  })
  test('a join: the car beside the player lets him go first and brakes softly; he stands there for 30 s and nobody is stuck for ever', () => {
    const T = createTraffic(ramp(), { cars, seed: 1, density: 0.7 }), hard = []; let n = 0; for (const on of [0, 2]) for (const off of [-24, -16, -10, -5, 0, 5, 10, 16, 24]) for (const kmh of [50, 75, 100]) { const q = meet(T, on, off, kmh); if (!q.met) continue; n++; hard.push(q.hard); assert.ok(!q.hit?.bad, JSON.stringify(q.hit)) } hard.sort((a, b) => a - b)
    console.log(`a car and the player at a join together, ${n} times: 0 contacts, braking of the car ${(-mean(hard)).toFixed(1)} m/s2 on average, more than 5 in ${hard.filter(a => a < -5).length}`); assert.ok(n > 40, `${n}`); assert.ok(mean(hard) > -3.5 && hard[Math.floor(n * 0.1)] > -5, hard.slice(0, 8).join())
    let stood = 0, past = 0; for (const on of [0, 2]) for (const where of [-4, 5, 40]) for (let k = 0; k < 2; k++) { const q = meet(T, on, 0, 75, 30, where); assert.ok(!q.hit?.bad, JSON.stringify(q.hit)); stood = Math.max(stood, q.stood); if (where < 0) past += q.past } console.log(`he stands at the join for 30 s: ${past} cars of the other lane went on in 4 tries, after he left the last one moved off in ${stood.toFixed(0)} s`); assert.ok(past > 4, `${past}`); assert.ok(stood < 30, `${stood} s`)
  })
  test('joins of King Fahd Road, density 1.4: the player makes room for nobody, no car touches him', { skip: !fs.existsSync(FILE) }, () => {
    const L = JSON.parse(fs.readFileSync(FILE)), every = +process.env.JOINS || 24; for (const [seed, from] of [[13, 0], [20, every >> 1]]) { // the two seeds where cars touched him before they looked out for him at joins
      const r = joins(createTraffic(L, { cars, seed, max: 60, density: 1.4 }), every, from); console.log(`seed ${seed}: ${r.n} drives over joins (of ${r.all}), a car touched him ${r.car.length} times, he ran into others ${r.own.length} times ${JSON.stringify(r.own.slice(0, 3))}`); assert.ok(r.n > 20); assert.deepEqual(r.car, [])
    }
  })
  test('siren: the lane ahead clears, a silent patrol is only driven around', () => {
    const run = on => { let mine = 0, seen = 0, hits = 0, slow = [], crash = []; for (const seed of [1, 2, 3, 4]) { const T = createTraffic(highway(), { cars, seed }); T.reset(-4000, 5); const u = { x: -4000, z: 5, yaw: 0, v: 33, l: 4.9, w: 1.9, siren: on }; let i = 0
      for (; i < 60 * 60; i++) { let gap = 1e9, lead = 0; for (const V of T.list) { const d = V.x - u.x - (V.l + u.l) / 2; if (Math.abs(V.z - u.z) < 1.9 && d > -2 && d < gap) { gap = d; lead = V.v } } u.v = clamp(u.v + clamp(gap > 200 ? 3 : 3 * (1 - ((4 + u.v * 0.7 + Math.max(0, u.v * (u.v - lead)) / 6) / Math.max(gap, 0.5)) ** 2), -9, 3) * DT, 0, 36); u.x += u.v * DT; T.siren([u]); T.step(DT, { x: u.x - 60, z: 300, yaw: 0, v: u.v, vx: u.v, vz: 0, fx: 1, fz: 0, y: 99 }); slow.push(u.v * 3.6); if (i > 300) for (const V of T.list) { const d = V.x - u.x; if (d > 4 && d < 45 && V.z > 0) { seen++; if (Math.abs(V.z - u.z) < 1.9) mine++ } } for (const V of T.list) if (boxes(V, { ...u, cx: 0 })) hits++; if (i % 5 === 0) touching(T, crash, i * DT) } } return { share: mine / seen, kmh: mean(slow), hits, crash } }
    const a = run(1), b = run(0); console.log(`siren in the left lane: ${a.kmh.toFixed(0)} km/h, ${(100 * a.share).toFixed(0)} % of the cars within 45 m ahead are in its lane; without siren ${b.kmh.toFixed(0)} km/h, ${(100 * b.share).toFixed(0)} %`); assert.deepEqual(a.crash, []); assert.deepEqual(b.crash, []); assert.equal(a.hits, 0); assert.ok(a.kmh > b.kmh + 8, `${a.kmh} ${b.kmh}`); assert.ok(a.share < b.share * 0.75, `${a.share} ${b.share}`)
  })
  test('siren: a crossing lets it through', () => {
    const W = 3.5, lanes = [], lights = [], D = [[1, 0], [0, 1], [-1, 0], [0, -1]]; D.forEach(([c, s], d) => { lights.push({ x: 0, y: 0, a: 0, cross: 0, phase: d % 2 }); for (const i of [0, 1]) { const at = (a, r) => [a * c + r * s, a * s - r * c], n = lanes.length; lanes.push({ p: [...at(-600, 2.2 + W * i), ...at(-17, 2.2 + W * i)], v: 60, road: 0, layer: 0, next: [n + 1], light: d }, { p: [...at(17, 2.2 + W * i), ...at(600, 2.2 + W * i)], v: 60, road: 0, layer: 0, next: [], light: -1 }) } })
    let on = 0, off = 0; for (const siren of [1, 0]) for (const seed of [1, 2, 3]) { const T = createTraffic({ lanes, lights }, { cars, seed }); T.reset(0, 0); const crash = []; for (let i = 0; i < 4 * 3600; i++) { const t = (i * DT) % 40, u = { x: -500 + t * 20, z: 2.2, yaw: 0, v: 20, siren }; T.siren(t < 32 ? [u] : []); T.step(DT, { x: 0, z: 300, yaw: 0, v: 0, vx: 0, vz: 0, fx: 1, fz: 0, y: 99 }); if (Math.abs(u.x) < 14 && t < 32) for (const V of T.list) if (Math.abs(Math.cos(V.yaw)) < 0.5 && Math.abs(V.z) < 9 && Math.abs(V.x) < 13 && V.v > 2) siren ? on++ : off++; if (i % 5 === 0) touching(T, crash, i * DT) } assert.deepEqual(crash, []) }
    console.log(`crossing while the patrol drives through it, car-steps of cross traffic: siren ${on}, no siren ${off}`); assert.ok(off > 200, `${off}`); assert.ok(on < off * 0.1, `${on} of ${off}`)
  })
  test('speed comes from the road, density brings more cars, stops and late exits happen', () => {
    const kmh = L => { const T = createTraffic(L, { cars, seed: 2 }); T.reset(0, 0); let s = 0, n = 0; for (let i = 0; i < 3600; i++) { T.step(DT, { x: 0, z: 300, yaw: 0, v: 0, vx: 0, vz: 0, fx: 1, fz: 0, y: 99 }); for (const V of T.list) { s += V.v * 3.6; n++ } } return s / n }
    const a = kmh(highway({ limit: 100 })), b = kmh(highway({ limit: 60 })), c = kmh(highway()); console.log(`limit 100: ${a.toFixed(0)} km/h, limit 60: ${b.toFixed(0)}, no limit in the map, lane says 100: ${c.toFixed(0)}`); assert.ok(a > 85 && b < 70 && Math.abs(a - c) < 1)
    const n = density => { const T = createTraffic(highway(), { cars, seed: 2, density }); T.reset(0, 0); return T.list.length }; assert.ok(n(1) <= 60 && n(1.5) > n(1) * 1.3 && n(1.5) <= 90, `${n(1)} ${n(1.5)}`)
  })
  test(`${MINUTES} minutes on King Fahd Road with a player who brakes and changes speed: no contact in the traffic`, { skip: !fs.existsSync(FILE) }, async () => {
    const spots = [[2553, -4497], [2346, -3220], [282, 1256], [-1300, 3700]], jobs = spots.map((spot, i) => ({ file: FILE instanceof URL ? FILE.pathname.replace(/^\/([A-Z]:)/, '$1') : FILE, min: MINUTES / 4, seed: i + 1, spot })), R = await threads(jobs), who = {}, s = {}; let cars = 0
    for (const r of R) { for (const k in r.who) { who[k] = (who[k] || 0) + r.who[k]; cars += r.who[k] } for (const k in r.s) s[k] = (s[k] || 0) + r.s[k] }
    R.forEach((r, i) => console.log(`at ${spots[i]}: ${r.cars.toFixed(0)} cars, ${r.kmh.toFixed(0)} km/h, ${r.ms.toFixed(3)} ms a step, contacts ${r.crash.length}, on red ${r.red}, rolled a little over the line ${r.rolled}, touched the player ${r.hits.length} ${JSON.stringify(r.hits.slice(0, 4))}, longest mood ${JSON.stringify(Object.fromEntries(Object.entries(r.worst).map(([k, v]) => [k, Math.round(v)])))}`))
    console.log(`drivers: ${Object.entries(who).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${((100 * n) / cars).toFixed(1)} %`).join(', ')}`); console.log(JSON.stringify(s))
    for (const r of R) { assert.deepEqual(r.crash.slice(0, 5), []); assert.equal(r.red, 0); assert.deepEqual(r.hits.filter(h => h.who === 'impatient' && h.md > 0), []) } for (const [k, d] of Object.entries(DRIVERS)) assert.ok((100 * (who[k] || 0)) / cars > d.share * 0.4 && (100 * (who[k] || 0)) / cars < d.share * 1.9 + 2, `${k}: ${who[k]} of ${cars}`)
  })
}
