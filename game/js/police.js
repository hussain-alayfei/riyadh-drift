// Patrol cars: they drive with the traffic, see what the player does, warn him, chase him, box him in. Plain numbers, no three.js, runs in Node. js/offences.js judges, js/life.js draws.
//
// const C = createPolice(level, net, { seed: 11 }); C.step(dt, player, traffic); C.reset(x, z)      net = T.net or buildNet(level); traffic = T or null
//   player   { x, z, y, yaw, v, vx, vz, w0, beta, layer, fx, fz (where the camera looks), l, w, cx, touch, hit, surf, folk }: see js/offences.js
//   C.units  the patrol cars, like entries of T.list: { id, unit: true, car, color, x, y, z, yaw, pitch, v, brake, signal, siren, layer, l, w, cx, role }
//   C.state  calm | watching | warning | chase | block | caught | lost      C.heat 0..5      C.say a line for this step or ''      C.judge what is known about him
//   C.events of this step: { type: 'warning' | 'fine' | 'chase' | 'block' | 'caught' | 'lost' | 'stopped_other', offence, sum, count, chirp }      stopped_other = they stopped somebody else; chirp = so many short siren sounds
//   C.release(u) physics has the car now: write x, z, yaw, v into it. The same while u.hit > 0.   C.resume(u) back to its lane, false when none is near.   C.remove(u)
// Options: patrols (how many at most when all is calm, 2; 0 = none comes by itself), sight(x0, z0, x1, z1) -> true when a building stands between (else: guessed from the roads).
// The traffic should know ALL units, with siren or without: T.siren(C.units).
//
// They stay on the lanes of the net, always. They brake for everybody, and near the player they never drive faster than they can still stop: a touch comes from him, not from them.
// 'Near' always means: on his road, side by side or behind each other without a median between (his). A patrol on the carriageway beside takes the next way over, or another one is sent to his road.
// Beside him on another road at the same height it keeps level with him, and when he stands it stops there: the officer walks over the median.
// He gives up when he stands still: two seconds beside a patrol, or as long as an officer needs on foot from a patrol that cannot come closer.
// Nobody appears in his sight: new cars come from behind the camera or from more than 430 m away (the cars are drawn up to 420 m).
// How a stop goes (lights, one or two short siren sounds, high beam, loudspeaker, pull over to the right, a chase only when he runs) and the unmarked saloon: hints in research/gemini_saudi_driving.md, not checked.
// Everything else is a guess that plays well: no source says how a Riyadh patrol follows a car, and it is not meant to show it.
import { rng } from './shared.js'
import { POLICE } from './cars.js'
import { createRoads, createJudge, fine } from './offences.js'
const H = Math.hypot, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), turn = a => Math.atan2(Math.sin(a), Math.cos(a)), EVERY = 4, JOIN = 2, CROSS = 3
const FAR = 430, CONE = 0.46, BRAKE = 6, TOP = 64 // m; cosine of half the view; m/s2; m/s (230 km/h)
export const PLAN = {
  see: 125, chaseSee: 175, back: 28, // metres: ahead of a calm patrol, all round in a chase, behind a calm patrol (its mirrors)
  warn: 13, talk: 5.5, // seconds he has to stop, once the patrol is behind him; how long the talk takes
  second: 16, block: 34, // seconds of chase until the second car comes, until the road ahead is narrowed
  lost: [11, 14, 17], hold: 2, near: 5.5, // seconds out of sight until they give up (1, 2, 3 cars and more); seconds beside a patrol, metres between the two
  walk: 4, foot: 60, // an officer on foot: metres a second (he runs), metres at most between patrol and player
  over: 25, step: 1.5, // the road beside his: metres across, metres of height between the two, so that an officer can walk over
  alone: 6, rush: 12, // seconds with nobody on his road within 150 m until one more is sent there; seconds between two of these
  tip: 40, // seconds a patrol looks for him after something bad that no patrol saw
  racer: [30, 75], // seconds between two looks for a racing traffic car
}
export const SAY = {
  warning: ['يمين! وقف يمين!', 'على اليمين لو سمحت، وقّف', 'شغّل الفلشر ووقّف على جنب'],
  service: ['اطلع الخدمة ووقف على اليمين'], // on a main road
  slow: ['هدّ السرعة'], // he was too fast and still is
  way: ['وسّع الطريق'], // to the cars in front of the patrol
  hello: ['السلام عليكم، الرخصة والاستمارة', 'هلا والله، على وين مستعجل؟'],
  speed: ['هذا طريق مو مطار يا الحبيب', 'السيارة ما لها أجنحة، خفّف شوي'], red: ['الحمراء يعني وقّف، مو زينة', 'الإشارة تسلّم عليك، ما شفتها؟'], wrongway: ['كل الناس عكسك؟ لا، أنت اللي عكسهم', 'السهم يأشّر هناك يا الغالي'], drift: ['الكفرات تشتكي منك', 'وفّر الكفرات للحلبة'], other: ['انتبه لنفسك وللناس', 'خلّها على خير هالمرة'],
  chase: ['وقّف السيارة!', 'وقّف أحسن لك!', 'ما لك مفر، وقّف يمين', 'أقول لك وقف يمين، لا تسوي نفسك ما تسمع'],
  foot: ['خلّك مكانك، جايينك', 'طفّ السيارة وخلّك فيها'], // he stands, an officer comes on foot
  block: ['الطريق ضيّق قدّامك، خفّف!', 'الربع ينتظرونك قدّام'], caught: ['خلاص يا بطل، طفّ السيارة', 'مسكناك! انزل بهدوء'],
}
const FOLLOW = new Set(['tail', 'side', 'front'])

export function createPolice(L, N, { seed = 1, patrols = 2, sight = null, cars = POLICE } = {}) {
  const { X, Y, Z, TX, TY, VP, LY, off, hs, len, light, stop, succ, like, conf, nb, ns, noff, sp, segs, n } = N, rnd = rng(seed), roads = createRoads(L, N), judge = createJudge(L, N, roads), units = [], events = [], pre = succ.map(() => []), at = roads.out(), pl = roads.out(), Q = new Float64Array(5)
  succ.forEach((t, a) => t.forEach(b => pre[b].push(a)))
  // how fast a patrol in a hurry takes each metre of road: 6.5 m/s2 sideways, and it brakes in time for the next bend
  const VC = new Float32Array(X.length); for (let g = 0; g < n; g++) { const a = off[g], b = off[g + 1] - 1; for (let i = a; i <= b; i++) { const p = Math.max(a, i - 3), q = Math.min(b, i + 3), k = Math.abs(turn(Math.atan2(TY[q], TX[q]) - Math.atan2(TY[p], TX[p]))) / ((q - p) * hs[g] || 1); VC[i] = Math.min(TOP, Math.sqrt(6.5 / Math.max(k, 1e-5))) } } for (let k = 0; k < 2; k++) for (let g = 0; g < n; g++) { const b = off[g + 1] - 1; let e = succ[g].length ? 0 : 4; for (const h of succ[g]) e = Math.max(e, VC[off[h]]); VC[b] = Math.min(VC[b], e); for (let i = b - 1; i >= off[g]; i--) VC[i] = Math.min(VC[i], Math.sqrt(VC[i + 1] ** 2 + 2 * 4.5 * hs[g])) }
  let gone = 0, rush = 0, rushed = 0, ids = 0, clock = 0, state = 'calm', heat = 0, say = '', mode = 0, t = 0, chaseT = 0, unseen = 0, seen = false, extra = 0, deeds = [], drifts = 0, pause = 2, still = 0, talk = 0, aimed = -1, aimT = 0, last = null, blockT = 0, look = 0, job = null, jobT = 20, cam = 0, quiet = 0, hush = 0, sent = 0, tip = 0, look2 = 0, forced = null, spy = 60 + rnd() * 120, lone = 0, more = 0, waited = 0, afoot = false
  const field = () => ({ D: new Float64Array(n).fill(1e9), X: new Float64Array(n) }), A = field(), F = field(), his = new Map(), path = new Map(), kind = segs.map(q => { const r = L.roads?.[q.road]; return r ? `${r.en}|${r.k}` : '' }) // A: cost of the way to him, F: to his road further on. his: the lanes around him, path: the lanes he will take
  const idx = (g, s) => off[g] + clamp(Math.round(s / hs[g]), 0, off[g + 1] - off[g] - 1), cell = (g, s) => noff[g] + clamp(Math.round(s / hs[g] / EVERY), 0, noff[g + 1] - noff[g] - 1), pick = a => a[Math.floor(rnd() * a.length)], event = (type, o = {}) => events.push({ type, ...o })
  /** point of lane g at s: x, y, height, direction */
  function pt(g, s) { const o = off[g], m = off[g + 1] - o, q = clamp(s / hs[g], 0, m - 1.001), i = q | 0, f = q - i, k = o + i; Q[0] = X[k] + (X[k + 1] - X[k]) * f; Q[1] = Y[k] + (Y[k + 1] - Y[k]) * f; Q[2] = Z[k] + (Z[k + 1] - Z[k]) * f; const c = TX[k] + (TX[k + 1] - TX[k]) * f, d = TY[k] + (TY[k + 1] - TY[k]) * f, l = H(c, d) || 1; Q[3] = c / l; Q[4] = d / l }

  // ================================================================ driving: a car on a lane, q metres to the left of its middle
  function mover(o, g, s, v) { return Object.assign(o, { g, s, q: 0, dq: 0, qt: 0, v, rt: [g], skew: 0, tilt: 0, jam: 0, foot: 0, E: null, wait: 0, hold: 0, ch: 0, held: 0 }) }
  function pose(u) {
    pt(u.g, u.s); if (u.v > 0.4) u.tilt = Math.atan2(u.dq, Math.max(u.v, u.siren ? 1 : 3)); const w = Math.atan2(Q[4], Q[3]) + u.tilt + u.skew; u.x = Q[0] - Q[4] * u.q; u.z = -(Q[1] + Q[3] * u.q); const h = Q[2]; if (N.hasZ) { const i = idx(u.g, u.s), a = Math.max(off[u.g], i - 1), b = Math.min(off[u.g + 1] - 1, i + 1); u.pitch = Math.atan2(Z[b] - Z[a], (b - a) * hs[u.g] || 1) }
    u.y = h; u.layer = LY[idx(u.g, u.s)]; u.yaw = u.fresh ? w : u.yaw + clamp(turn(w - u.yaw), -0.09, 0.09); u.fresh = false
  }
  /** the lanes ahead for 240 m. Calm: any way, like the traffic. In a hurry: the way to the player */
  function route(u, hurry) {
    const r = u.rt, D = (u.E || A).D; while (r.length && r[0] !== u.g) r.shift(); if (!r.length) r.push(u.g); let d = len[u.g] - u.s
    const plan = aimed + (u.E === F ? 1e6 : 0); if (hurry && r.length > 1 && u.plan !== plan) r.length = 1; u.plan = plan; for (let k = 1; k < r.length; k++) d += len[r[k]]
    while (d < 240 && r.length < 14) { const g = r.at(-1), S = succ[g]; if (!S.length) break; let b = S[0]; if (S.length > 1) { if (hurry && S.some(k => D[k] < 1e8)) b = S.reduce((a, c) => (D[c] < D[a] ? c : a)); else { let w = 0; for (const p of like[g]) w += p; w *= rnd(); for (let k = 0; k < S.length; k++) if ((w -= like[g][k]) < 0) { b = S[k]; break } } } if (r.includes(b)) break; r.push(b); d += len[b] }
  }
  /** cost from the start of every lane to the nearest goal [lane, s, extra cost], backwards. X = where that lane has to be left: at its end, at the goal, or beside the next lane of the way */
  function aim({ D, X }, goals) {
    D.fill(1e9); const heap = [], push = (b, e, x) => { if (e < D[b] - (x < X[b] ? 8 : 0.01) || (e < D[b] + 45 && x > X[b] + 8)) { D[b] = e; X[b] = x; // of two ways that cost about the same, the one that leaves the lane later: who has passed the first can still take it
      heap.push([e, b]); for (let i = heap.length - 1; i > 0;) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[i], heap[p]] = [heap[p], heap[i]]; i = p } } }; for (const [g, s, c] of goals) push(g, s + c, s)
    while (heap.length) { const [d, a] = heap[0], z = heap.pop(); if (heap.length) { let i = 0; heap[0] = z; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= heap[i][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c } }
      if (d > D[a] || d - X[a] > 1800) continue; for (const b of pre[a]) push(b, d + len[b], len[b])
      for (let side = 0; side < 2; side++) for (let k = cell(a, X[a]); k >= noff[a]; k -= 6) { const b = nb[side][k]; if (b >= 0) push(b, ns[side][k] + Math.max(0, d - (k - noff[a]) * EVERY * hs[a]) + 14, ns[side][k]) } }
  }
  const way = (u, { D, X } = A) => { if (D[u.g] < 1e8 && u.s <= X[u.g] + 1) return Math.max(0, D[u.g] - u.s); let b = 1e9; for (const k of succ[u.g]) b = Math.min(b, D[k]); return len[u.g] - u.s + b }
  /** the lane he takes next, as far as one can tell: he stays on the same road, else where most people go */
  const onward = g => { const S = succ[g]; let w = -1, b; S.forEach((k, i) => { const e = like[g][i] + (kind[segs[k].built && succ[k].length ? succ[k][0] : k] === kind[g] ? 100 : 0); if (e > w) { w = e; b = k } }); return b }
  /** his road: every lane one can reach from his place by changing lanes and by going on (or back) at most 120 m. A median ends it */
  function around(g0, s0) {
    his.clear(); const todo = [[g0, s0, 0]]; for (let e; (e = todo.pop());) { const [g, s, dir] = e, lo = Math.max(0, s - (dir > 0 ? 0 : 120)), hi = Math.min(len[g], s + (dir < 0 ? 0 : 120)); if (lo > hi || his.has(g)) continue; his.set(g, [lo, hi])
      for (let side = 0; side < 2; side++) for (let k = cell(g, lo), z = cell(g, hi); k <= z; k += 3) { const b = nb[side][k]; if (b >= 0 && !his.has(b)) todo.push([b, ns[side][k] + s - (k - noff[g]) * EVERY * hs[g], dir]) }
      if (dir >= 0 && s + 120 > len[g]) for (const b of succ[g]) todo.push([b, s - len[g], 1]); if (dir <= 0 && s - 120 < 0) for (const b of pre[g]) todo.push([b, s + len[b], -1]) }
  }
  const mine = u => { const q = his.get(u.g); return !!q && u.s > q[0] - 6 && u.s < q[1] + 6 }
  /** the road before him for 750 m: lane -> [metres from him to its start, s where it first lies beside his way] */
  function road() {
    path.clear(); let g = pl.g, b = -pl.s; for (let j = 0; j < 60 && g !== undefined && b < 750 && !path.has(g); j++) { path.set(g, [b, Math.max(0, -b)]); const z = [[g, b]]; for (let e; (e = z.pop());) { const [a, c] = e; for (let side = 0; side < 2; side++) for (let k = cell(a, Math.max(0, -c)); k < noff[a + 1]; k += 4) { const q = nb[side][k], x = c + (k - noff[a]) * EVERY * hs[a] - ns[side][k]; if (q >= 0 && !path.has(q)) { path.set(q, [x, ns[side][k]]); z.push([q, x]) } } } b += len[g]; g = onward(g) }
  }
  const before = u => { const q = path.get(u.g); return q && u.s > q[1] - 15 ? q[0] + u.s : -1 } // how far ahead of him on his way

  // ---- everybody else, once per step: middle of the body, direction, speed
  let list = []; const others = []; function gather(P, traffic) {
    list = traffic?.list || [];
    others.length = 0; const put = (e, l, w, cx, me) => { const c = Math.cos(e.yaw), s = Math.sin(e.yaw); others.push({ e, x: e.x + c * cx, y: -e.z + s * cx, h: e.y ?? 0, c, s, v: me ? P.vx * c - P.vz * s : e.v, vx: me ? P.vx : c * e.v, vy: me ? -P.vz : s * e.v, l, w, me }) }
    P.vx ??= Math.cos(P.yaw) * P.v; P.vz ??= -Math.sin(P.yaw) * P.v; put(P, P.l || 4.7, P.w || 1.9, P.cx || 0, true); for (const e of traffic?.list || []) if (units.some(u => H(u.x - e.x, u.z - e.z) < 190) || (job && job.e === e)) put(e, e.l || 4.7, e.w || 1.85, e.cx || 0, false); for (const u of units) put(u, u.l, u.w, u.cx, false)
  }
  /** what stands in the way along lanes r from s on: calls f(gap, speed along, other, lateral). q0..q1 = the strip the car sweeps */
  function ahead(u, reach, f) {
    let d = -u.s; const R = Math.max(reach, 30), mx = u.x + Math.cos(u.yaw) * u.cx, my = -u.z + Math.sin(u.yaw) * u.cx
    for (const o of others) { if (o.e === u || H(o.x - mx, o.y - my) > R + 25 || Math.abs(o.h - u.y) > 2.6) { o.g = -2; continue } o.g = -1 }
    for (let k = 0; k < u.rt.length && d < R; k++) { const g = u.rt[k], a = off[g], m = off[g + 1] - a, i0 = k ? 0 : Math.max(0, Math.floor(u.s / hs[g]) - 4), i1 = Math.min(m - 1, Math.ceil((R - d) / hs[g])); for (let i = i0; i <= i1; i += 4) { const p = a + i; for (const o of others) { if (o.g !== -1) continue; const dx = o.x - X[p], dy = o.y - Y[p], on = dx * TX[p] + dy * TY[p]; if (on > 4.1 || on < -4.1) { continue } const side = TX[p] * dy - TY[p] * dx; if (Math.abs(side) > 6) continue; o.g = 1; const al = o.c * TX[p] + o.s * TY[p], hl = (Math.abs(al) * o.l + Math.sqrt(Math.max(0, 1 - al * al)) * o.w) / 2, hw = (Math.abs(al) * o.w + Math.sqrt(Math.max(0, 1 - al * al)) * o.l) / 2; f(d + i * hs[g] + on - hl - u.l / 2 - u.cx, o.vx * TX[p] + o.vy * TY[p], o, side, hw, -o.vx * TY[p] + o.vy * TX[p]) } } d += len[g] }
  }
  /** where a patrol will be in T seconds, put into Q */
  function then(u, T) { let s = u.s + Math.max(u.v, 2) * T, k = 0; while (s > len[u.rt[k] ?? u.g] && k < u.rt.length - 1) s -= len[u.rt[k++]]; pt(u.rt[k] ?? u.g, s); const q = u.q + (u.qt - u.q) * Math.min(1, T * 0.8); Q[0] -= Q[4] * q; Q[1] += Q[3] * q }
  /** one step along the lane. want = speed he likes, o = { b, T, g0, red (stops at red lights), acc, keep (gap to the player), qr (sideways m/s) } */
  function drive(u, dt, want, o, lights) {
    const V = o.red ? VP : VC, F = o.fast || 1; let v0 = Math.min(want, V[idx(u.g, u.s)] * F), d = len[u.g] - u.s; for (let k = 1; k < u.rt.length && d < 90; k++) { v0 = Math.min(v0, Math.sqrt((V[off[u.rt[k]]] * F) ** 2 + 2 * 3.2 * Math.max(0, d))); d += len[u.rt[k]] }
    if (!succ[u.rt.at(-1)].length) { let e = -u.s; for (const g of u.rt) e += len[g]; v0 = Math.min(v0, Math.sqrt(5 * Math.max(0, e - 8))) }
    let lim = 99; u.lead = 1e9; u.shut = false; const cap = (gap, vl) => { lim = Math.min(lim, gap > 0 ? Math.max(0, vl) + Math.sqrt(2 * o.b * gap) * 0.92 : Math.max(0, vl - 1.5)) }
    ahead(u, 18 + (u.v * u.v) / (1.7 * o.b), (gap, vl, W, side, hw, vs) => {
      const clearL = Math.abs(side - u.q) - hw - u.w / 2, soon = Math.abs(side + vs * 0.7 - (u.q + u.dq * 0.5)) - hw - u.w / 2; if (W.me && gap < 0 && gap > -u.l - W.l && clearL > 0 && soon < 0.25) lim = Math.min(lim, gap > -(u.l + W.l) / 2 ? Math.max(0, vl - 6) : 99) // he comes over to where this car is: it drops back and lets him
      if (gap < 0.5 && gap > -u.l - W.l - 0.5 && clearL < 0.6 && (side - u.q) * (u.qt - u.q) > 0 && Math.abs(u.qt - u.q) > 0.15) u.shut = true // a car is beside it: first past it, then over
      if (gap < -u.l || (gap < 0 && clearL > 0.1)) return; const m = W.me ? 0.45 : 0.3
      if (Math.min(clearL, gap < 25 ? soon : clearL) > m) return; if (gap < u.lead) { u.lead = gap; u.lw = W }
      const g0 = W.me ? o.keep ?? 3 : o.out && Math.abs(W.v) < 1 && Math.abs(u.q - u.qt) < 0.8 ? o.out : o.g0; // o.out: behind a standing car it leaves room to pull out
      cap(gap - g0, vl); if (W.me) lim = Math.min(lim, Math.sqrt(Math.max(0, 14 * (gap - 1.5 - u.v * 0.16) + Math.max(0, vl) ** 2 * 0.74))); else if (!o.T || o.out) lim = Math.min(lim, Math.sqrt(Math.max(0, 15 * (gap - 1 - u.v * 0.1) + Math.max(0, vl) ** 2 * 0.8))) // he may brake as hard as a car can, at any moment, and so may everybody else
      if (o.T && gap < 60) lim = Math.min(lim, Math.max(vl + (gap - g0 - o.T * Math.max(u.v, vl)) * 0.45, gap > g0 ? 0.6 : 0))
    })
    // two patrols whose lanes run together: who is further back lets the other one go first
    if (u.siren) for (const W of others) { const w = W.e; if (w === u || !w.unit || w.free || w.role === 'block' || Math.abs(W.h - u.y) > 2.6) continue; const x = W.x - u.x - Math.cos(u.yaw) * u.cx, y = W.y + u.z - Math.sin(u.yaw) * u.cx; if (x * x + y * y > 200) continue; const on = x * Math.cos(u.yaw) + y * Math.sin(u.yaw); if (on < -0.5 || (on < 0.5 && u.id < w.id)) continue
      for (const T of [0.5, 1.2, 2]) { then(u, T); const a = Q[0], b = Q[1], c = Q[3], e = Q[4]; then(w, T); const dx = Q[0] - a, dy = Q[1] - b; if (Math.abs(c * dy - e * dx) < 2.3 && Math.abs(dx * c + dy * e) < (u.l + w.l) / 2 + 1) { lim = Math.min(lim, Math.max(0, w.v - 3)); break } } }
    // red light, and ways that cross or join this one
    d = -u.s; for (let k = 0; k < u.rt.length && d < 110; k++) {
      const g = u.rt[k], li = light[g], e = d + stop[g] - u.l / 2 - u.cx; if (o.red && li >= 0 && lights && e > -1.5) { const st = lights[li]; if (st === 0 || (st === 1 && (u.v * u.v) / (2 * Math.max(0.1, e)) < 3.4)) { cap(e - 0.3, 0); u.wait = 0 } }
      for (const c of conf[g]) { if (c.kind !== JOIN && c.kind !== CROSS) continue; const z = d + c.s0 - u.l / 2 - u.cx, z1 = d + c.s1 + u.l / 2; if (z < 0.4 || z > 12 + u.v * 3) continue; const mine = z / Math.max(u.v, 4), out = z1 / Math.max(u.v, 5); let hit = false
        for (const W of others) { if (W.e === u || W.g === 1 || Math.abs(W.h - u.y) > 2.6 || (W.v < 0.6 && u.wait > 3)) continue; const p = idx(c.o, (c.o0 + c.o1) / 2), dx = X[p] - W.x, dy = Y[p] - W.y, w = H(dx, dy); if (w > 75) continue; const to = dx * W.c + dy * W.s, sd = Math.abs(dy * W.c - dx * W.s); if (to < -W.l || sd > Math.max(3, w * 0.35)) continue; const his = Math.max(0, to - W.l / 2) / Math.max(W.v, 0.5); if (his < out + (o.red ? 1.6 : 0.3) && (to + W.l + 3) / Math.max(W.v, 0.5) > mine - 0.4 && !(o.red && c.pr > 0 && his > 3.2)) { hit = true; break } }
        if (hit && u.wait < 9) cap(z - 0.8, o.red ? 0 : 2.5) }
      d += len[g] }
    u.wait = u.v < 0.7 ? u.wait + dt : 0
    const goal = Math.min(v0, lim), a = clamp((goal - u.v) / 0.22, goal < u.v - 1.2 ? -9 : -o.b, o.acc * (1 - Math.min(0.75, u.v / 80))), v1 = Math.max(0, u.v + a * dt); u.brake = a < -0.8 || (v1 < 0.3 && goal < 0.5) ? 1 : 0; const ds = ((u.v + v1) / 2) * dt; u.v = v1
    // sideways, softly, and never while standing
    const r = Math.min(o.qr, u.v * (u.siren && u.v < 7 ? 0.5 : 0.22)), e = u.shut ? 0 : u.qt - u.q, wd = clamp(e * 1.6, -r, r); if (u.shut) u.dq *= 0.8; u.dq += clamp(wd - u.dq, -5 * dt, 5 * dt); if (Math.abs(u.dq) > r) u.dq = Math.sign(u.dq) * r; u.q += u.dq * dt; u.skew *= Math.exp(-ds / 3.5)
    u.s += ds; while (u.s >= len[u.g]) { const g = u.rt[1] ?? succ[u.g][0]; if (g === undefined) { u.s = len[u.g] - 0.01; u.v = 0; break } u.s -= len[u.g]; u.g = g; u.rt.shift(); if (!u.rt.length) u.rt.push(g) }
    u.ch = Math.max(0, u.ch - dt); pose(u); u.signal = u.siren ? 0 : u.dq > 0.35 ? 1 : u.dq < -0.35 ? -1 : 0
  }
  /** over to the lane beside, 0 left, 1 right, when there is room */
  /** the gap behind him from which a patrol can still stop when he brakes as hard as a car can */
  const safe = (v, w) => 1.5 + v * 0.16 + (v * v - 0.74 * Math.max(0, w) ** 2) / 14
  function shift(u, side, tight = 1) {
    const k = cell(u.g, u.s), b = nb[side][k]; if (b < 0 || u.ch > 0 || Math.abs(u.q) > 1.2 || (u.v < 1.2 && !(u.siren && u.lead > 4.6))) return false; let s = clamp(ns[side][k] + u.s - (k - noff[u.g]) * EVERY * hs[u.g], 0, len[b]); if (len[b] - s < 12 && !succ[b].length) return false
    for (let j = 0; j < 2; j++) { pt(b, s); s = clamp(s + Q[3] * (u.x - Q[0]) + Q[4] * (-u.z - Q[1]), 0, len[b]) } pt(b, s); const x = Q[0], y = Q[1], c = Q[3], d = Q[4]; if (Math.abs(c * (u.x - x) + d * (-u.z - y)) > 0.4) return false // that lane begins further on
    for (const W of others) { if (W.e === u || Math.abs(W.h - u.y) > 2.6) continue; const dx = W.x - x - c * u.cx, dy = W.y - y - d * u.cx, on = dx * c + dy * d, sd = Math.abs(c * dy - d * dx); if (sd > 2.9 && !(W.e.unit && W.e.g === b && sd < 6)) continue; const vl = W.vx * c + W.vy * d, room = (W.l + u.l) / 2 + (W.me ? 1.5 : 1) * tight; const f = Math.max(0, vl - u.v), g = Math.max(0, u.v - vl); if (on > -room - Math.max(f * 1.1, (f * f) / 11) && on < room + Math.max(g * 0.7, (g * g) / 12, W.me ? safe(u.v, vl) - 3 : 0)) return false }
    u.q = c * (-u.z - y) - d * (u.x - x); u.g = b; u.s = s; u.qt = 0; u.ch = u.siren ? 0.8 : 1.3; u.rt = [b]; route(u, u.siren); return true
  }
  /** free road ahead in this lane and in the one beside: how fast could he go there in the next seconds? */
  function best(u, want) {
    const f = [0, 0, 0], c = [1e9, 1e9, 1e9], k = cell(u.g, u.s); for (let j = 0; j < 3; j++) { const b = j === 0 ? u.g : nb[j - 1][k]; if (b < 0) { f[j] = -99; continue } const s0 = j === 0 ? u.s : clamp(ns[j - 1][k] + u.s - (k - noff[u.g]) * EVERY * hs[u.g], 0, len[b]), save = [u.g, u.s, u.rt, u.q]; let w = want; u.g = b; u.s = s0; u.rt = j ? [b] : u.rt; if (j) route(u, u.siren); ahead(u, 30 + u.v * 3, (gap, vl, W, side, hw) => { if (W.me || Math.abs(side) - hw - u.w / 2 > 0.3 || gap < -u.l) return; w = Math.min(w, Math.max(0, vl) + Math.max(0, gap - 3) / 3) }); const E = u.E || A, x = E.X[b] - s0; c[j] = way(u, E) + (E.D[b] < 1e8 && x > -1 && E.X[b] < len[b] - 1 && b !== aimed ? 125 * clamp(1 - x / 220, 0, 1) : 0); f[j] = w; [u.g, u.s, u.rt, u.q] = save }
    if (u.siren) { const m = Math.min(...c); for (let j = 0; j < 3; j++) f[j] -= Math.min(40, (c[j] - m) * 0.12) } return f // a lane that does not lead to him costs speed, more and more towards the place where it has to be left
  }

  // ================================================================ coming and going
  const hidden = (P, x, y, l) => { const dx = x - P.x, dy = y + P.z, d = H(dx, dy); if (d > FAR) return true; const fx = P.fx ?? Math.cos(P.yaw), fz = P.fz ?? -Math.sin(P.yaw), k = (dx * fx - dy * fz) / (d * (H(fx, fz) || 1) || 1); return k < CONE && d > 45 && (d > 90 || k < -0.2) } // the mirror shows what is close behind
  const empty = (x, y, r, z, back = 0) => { for (const o of others) if (H(o.x - x, o.y - y) < r + o.l / 2 && Math.abs(o.h - z) < 3) return false; for (const e of list) { const dx = x - e.x, dy = y + e.z, d = H(dx, dy); if (d > 180 || Math.abs((e.y ?? 0) - z) > 3) continue; const c = Math.cos(e.yaw), q = Math.sin(e.yaw), on = dx * c + dy * q; if (d < r + 2.5 || (on > 0 && on < r + e.v * back && Math.abs(dy * c - dx * q) < 2.6)) return false } return true } // back: seconds that the next car behind has to be away
  function add(g, s, v, role, K = pick(cars.some(c => !c.unmarked) ? cars.filter(c => !c.unmarked) : cars)) {
    if (role === 'calm' && spy < 0 && cars.some(c => c.unmarked) && !units.some(u => cars.find(c => c.id === u.car)?.unmarked)) { spy = 240 + rnd() * 240; K = pick(cars.filter(c => c.unmarked)) } // rare: an ordinary saloon, until the lamps behind its grille flash
    const cx = K.box?.[0] || 0, u = mover({ id: ++ids + 9000, unit: true, car: K.id, color: (K.unmarked ? pick(K.paints) : K.paints[0])[1], x: 0, y: 0, z: 0, yaw: 0, pitch: 0, brake: 0, signal: 0, hazard: 0, horn: false, say: '', beam: 0, siren: false, layer: 0, l: K.dims[0], w: K.dims[1], cx, role, fresh: true, free: false, age: 0, sees: false }, g, s, v); units.push(u); pose(u); route(u, role !== 'calm'); return u }
  function spawn(P, hurry) {
    const [r0, r1] = hurry ? [95, 330] : [130, 620], near = []; for (const q of sp) { const d = H(q[0] - P.x, q[1] + P.z); if (d > r0 && d < r1) near.push(q) }
    let B = null, W = 1e9; for (let i = 0; i < 60 && near.length; i++) {
      const [q] = near.splice(Math.floor(rnd() * near.length), 1), [x, y, g, s] = q, z = Z[idx(g, s)]; if (!hurry && LY[idx(g, s)] !== (P.layer || 0) && H(x - P.x, y + P.z) < 200) continue
      if (!hidden(P, x, y) || !empty(x, y, 16, z, 1.5)) continue; if (!hurry) return add(g, s, Math.min(VP[idx(g, s)] * 0.8, 30), 'calm'); const w = way({ g, s }) + rnd() * 120; if (w < W && w < 600) { W = w; B = q } }
    return B && add(B[2], B[3], Math.min(VC[idx(B[2], B[3])], Math.max(14, P.v + 6)), 'tail') // the shortest way to him, more or less
  }
  /** nobody near him on his road: one more comes from 120 to 160 m behind him, also out of a side street that joins there */
  function behind(P) {
    const C = [], done = new Set(), todo = [[pl.g, pl.s, 0]]; for (let e; (e = todo.shift()) && done.size < 60;) { const [g, s, d] = e; if (done.has(g)) continue; done.add(g)
      if (!segs[g].built) for (let x = Math.max(d, 120); x <= Math.min(d + s, 160); x += 8) { const a = s - (x - d); C.push([g, a]); const k = cell(g, a); for (const l of [0, 1]) { const b = nb[l][k]; if (b >= 0 && !segs[b].built) C.push([b, clamp(ns[l][k] + a - (k - noff[g]) * EVERY * hs[g], 0, len[b])]) } } if (d + s < 160) for (const b of pre[g]) todo.push([b, len[b], d + s]) }
    while (C.length) { const [[g, s]] = C.splice(Math.floor(rnd() * C.length), 1); pt(g, s); const [x, y, z] = Q; if (H(x - P.x, y + P.z) < 90 || !hidden(P, x, y) || !empty(x, y, 9, z, 1.5) || way({ g, s }) > 400) continue
      if (units.length > 6) { const far = units.filter(u => u.role !== 'block' && !u.free && H(u.x - P.x, u.z - P.z) > 170 && hidden(P, u.x, -u.z)).sort((a, b) => H(b.x - P.x, b.z - P.z) - H(a.x - P.x, a.z - P.z))[0]; if (!far) return null; remove(far) }
      const u = add(g, s, Math.min(VC[idx(g, s)], Math.max(14, P.v + 6)), 'tail'); u.siren = true; ahead(u, 160, (gap, vl, W, side, hw) => { if (gap > -u.l && Math.abs(side) - hw - u.w / 2 < 0.3) u.v = Math.min(u.v, Math.sqrt(Math.max(0, 9 * (gap - 4)) + Math.max(0, vl) ** 2)) }); return u } // not faster than the cars before it allow
    return null
  }
  function remove(u) { const i = units.indexOf(u); if (i >= 0) units.splice(i, 1); if (job?.u === u) job.u = null }
  /** the place so many metres down his road */
  function down(goal) { if (pl.g < 0) return null; let g = pl.g, s = pl.s, d = 0; for (let k = 0; k < 60; k++) { const r = len[g] - s; if (d + r > goal) return [g, s + goal - d]; d += r; if ((g = onward(g)) === undefined) return null; s = 0 } return null }
  /** he drives fast: a patrol goes about its work somewhere ahead, too far to be drawn yet */
  function front(P) { const q = down(FAR + 25 + rnd() * 140); if (!q) return null; let [g, s] = q; if (segs[g].built || len[g] - s < 15) return null; for (let k = Math.floor(rnd() * 3); k > 0; k--) { const c = cell(g, s), side = rnd() < 0.6 ? 1 : 0, b = nb[side][c]; if (b >= 0) { s = clamp(ns[side][c], 0, len[b]); g = b } } pt(g, s); if (!hidden(P, Q[0], Q[1]) || !empty(Q[0], Q[1], 14, Q[2])) return null; return add(g, s, VP[idx(g, s)] * 0.7, 'calm') }
  /** some lanes of his road are closed by standing cars further on; at least one stays free */
  function block(P) {
    const q0 = down(450 + rnd() * 60); if (!q0) return false; let [g, s] = q0
    for (let k = 0; k < 8; k++, s += 14) { // a straight piece where all lanes run side by side
      if (segs[g].built || s > len[g] - 12 || kind[g] !== kind[pl.g]) return false; let row = [[g, s]]; for (const side of [0, 1]) for (let a = g, q = s, j = 0; j < 6; j++) { const c = cell(a, q), b = nb[side][c]; if (b < 0) break; q = clamp(ns[side][c], 0, len[b]); a = b; side ? row.push([a, q]) : row.unshift([a, q]) }
      if (row.length < 2 || conf[g].some(c => s > c.s0 - 25 && s < c.s1 + 15)) continue; const pts = row.map(([a, q]) => { pt(a, q); return [Q[0], Q[1], Q[2]] }); if (pts.some(([x, y]) => H(x - P.x, y + P.z) < FAR && !hidden(P, x, y))) return false
      const gap = Math.floor(rnd() * row.length), m = Math.min(row.length - 1, 2), free = row.map((_, i) => i).filter(i => i !== gap && empty(pts[i][0], pts[i][1], 7, pts[i][2], 3)).sort((a, b) => Math.abs(a - gap) - Math.abs(b - gap)).slice(0, m); if (!free.length) return false
      for (const i of free) { const u = add(row[i][0], row[i][1], 0, 'block'); u.siren = true; u.q = u.qt = i < gap ? 0.3 : i > gap ? -0.3 : 0; u.skew = i < gap ? -0.5 : 0.5; u.fresh = true; pose(u) } return true
    } return false
  }

  // ================================================================ what they want
  const sees = (u, P) => { const x = u.x, y = -u.z, d = H(P.x - x, -P.z - y); if (d > (mode ? PLAN.chaseSee : PLAN.see)) return false; if (!mode && d > PLAN.back && (P.x - x) * Math.cos(u.yaw) + (-P.z - y) * Math.sin(u.yaw) < d * 0.17) return false; if (d < 110 && mine(u)) return true; return sight ? !sight(x, u.z, P.x, P.z) && ((u.layer || 0) === (P.layer || 0) || d < 30) : roads.clear(x, y, u.layer, P.x, -P.z, P.layer) }
  const names = o => ({ offence: o.type, sum: fine(o, o.type === 'drift' ? drifts + 1 : 1) }), worst = () => deeds.reduce((a, b) => (fine(b) > fine(a) ? b : a), deeds[0] || { type: 'other' })
  function calmDown() { mode = 0; t = chaseT = unseen = extra = still = talk = 0; deeds = []; quiet = 9; judge.reset(); for (const u of units) { u.siren = false; if (u.role !== 'pull') u.role = u.role === 'block' ? 'leave' : 'calm'; u.qt = 0 } }
  function chase(o) { if (o) deeds.push(o); if (mode === 2) { extra++; return } mode = 2; if (pl.g >= 0) last = { g: pl.g, s: pl.s }; chaseT = t = sent = rushed = 0; gone = 0; unseen = 0; blockT = 0; lone = more = 0; afoot = false; for (const u of units) u.foot = 0; if (job) drop(); event('chase', names(worst())); say = pick(SAY.chase); for (const u of units) if (u.role !== 'block') { u.role = 'tail'; if (u.sees) u.siren = true } }
  function warn(o) { deeds.push(o); mode = 1; t = talk = waited = 0; if (job) drop(); event('warning', { ...names(o), chirp: 2 }); say = ask(o) }
  const ask = o => pick(o.type === 'speed' && judge.over > 12 && t > 1 ? SAY.slow : pl.g >= 0 && roads.limits[pl.g] >= 90 && rnd() < 0.5 ? SAY.service : SAY.warning)

  /** one of theirs behind him, the others at his side and in front */
  function hunt(u, dt, P, lights) {
    const c = Math.cos(u.yaw), s = Math.sin(u.yaw), M = others[0], dx = M.x - u.x - c * u.cx, dy = M.y + u.z - s * u.cx, on = dx * c + dy * s, d = H(dx, dy), along = M.vx * c + M.vy * s, i = idx(u.g, u.s), side = TX[i] * (M.y - Y[i]) - TY[i] * (M.x - X[i]), here = mine(u), near = here && d < 65 && Math.abs(on) > Math.abs(side) - 14 && (along > -2 || P.v < 3) && Math.abs(P.y - u.y || 0) < 3
    u.E = way(u, A) < 900 || way(u, F) > 1e8 ? A : F; route(u, true); u.siren = true; u.jam -= dt
    // on the road beside his: level with him, and when he stands, it stops there too, unless the way over is shorter than the walk
    const flat = !here && Math.abs((P.y ?? u.y) - u.y) <= PLAN.step, wide = Math.abs(side), rest = on - (u.v * u.v) / (2 * BRAKE); if (!flat || P.v > 4 || wide > PLAN.over + 3) u.by = false; else if (P.v < 3 && wide < PLAN.over && on < 70 && rest > -40 && way(u, A) / 12 + 2 > H(wide, Math.min(0, rest)) / PLAN.walk) u.by = true
    u.level = !here && !u.by && P.v >= 3 && wide > 5 && wide < 40 && Math.abs(on) < 260 && Math.cos(P.yaw - u.yaw) > 0.8
    if (u.by) { if (wide > 5) { const j = side > 0 ? 0 : 1; if (nb[j][cell(u.g, u.s)] < 0) u.qt = side > 0 ? 0.6 : -0.6; else if (u.v > 3) shift(u, j) } return drive(u, dt, Math.sqrt(8 * Math.max(0, on - 1)), { b: BRAKE, T: 0, g0: 2.2, acc: 5, qr: 1.6, keep: 3 }, lights) } u.qt = 0
    if (!near) { // on the way to him, or to his road further on when no way leads to him from here
      const W = way(u, u.E), far = before(u), f = u.ch <= 0 && (u.v > 4 || u.lead > 6) ? best(u, 60) : null; if (f) { const j = f[1] > f[0] + 1 && f[1] >= f[2] ? 0 : f[2] > f[0] + 1 ? 1 : -1; if (j >= 0) shift(u, j, 0.5) }
      if (far > 0 && on < 0 && way(u, A) > 900) return drive(u, dt, P.v < 3 ? (far < 140 ? 0 : 8) : Math.max(5, Math.min(P.v * 0.7, 16)), { b: BRAKE, T: 0.6, g0: 3, acc: 4, qr: 2 }, lights) // he is behind on this road: let him come
      return drive(u, dt, mode === 1 && P.v < 3 && d < 60 && !here ? 0 : u.level && (W > 120 || on < 0) ? Math.max(6, P.v + clamp(on * 0.2, -6, 16)) : W < 1e8 ? Math.max(P.v + clamp(d * 0.12, 6, 20), 17) : P.v < 3 ? 12 : clamp(P.v + on * 0.15, 6, 45), { b: BRAKE, T: 0.25, g0: 2.6, out: 7, acc: d > 70 ? 10 : 7, qr: 2.8 }, lights) } // a little help while he is far ahead
    // another car stands or crawls between the two: around it in a free lane, then up beside him
    if (on > 4 && u.lw && !u.lw.me && !u.lw.e.unit && u.lead < Math.min(50, on) && u.lw.v < Math.max(2, along + 1)) { u.jam = 4; if (u.ch <= 0) { const f = best(u, 40), j = f[1] > f[0] + 1 && f[1] >= f[2] ? 0 : f[2] > f[0] + 1 ? 1 : -1; if (j >= 0) shift(u, j, 0.5) } }
    const role = u.jam > 0 && on > -6 ? 'side' : u.role, gapS = Math.max(5.5 + P.v * 0.2, Math.abs(side) > 1.9 && u.role === 'tail' ? safe(P.v, P.v) : 0), want = role === 'tail' ? -(u.l + M.l) / 2 - (P.v < 5 ? 2.2 : gapS) : role === 'side' ? 1.5 : (u.l + M.l) / 2 + 5 + P.v * 0.25, off0 = role !== 'side' ? 0 : u.jam > 0 ? (side < -1.9 ? 3.5 : side > 1.9 ? -3.5 : -side) : (u.arm ||= nb[0][cell(u.g, u.s)] >= 0 || side < 0 ? 1 : -1) * 3.5, lat = side + (role === 'tail' ? 0 : off0)
    if (role === 'front' && on > -8) { /* pass him first in the lane beside */ const a = side > 1.8 ? 0 : side < -1.8 ? 1 : -1; if (a < 0) { const l = nb[0][cell(u.g, u.s)] >= 0 ? 0 : 1; shift(u, l) } } else if (role === 'front' ? on < -(u.l + M.l) / 2 - 4 : true) { if (lat > 1.9) shift(u, 0); else if (lat < -1.9) shift(u, 1) } else if (on < 0) { if (lat > 1.9) shift(u, 0); else if (lat < -1.9) shift(u, 1) }
    const e = on + want, back = on < 0 ? -on - (u.l + M.l) / 2 : 99; let w = Math.max(0, along) + clamp(e * 0.55, -7, 12); if (role === 'front' && on < -6) { w = Math.max(along - 3, 0); if (back < 3 + ((along - u.v) ** 2) / 9 + Math.max(0, along) * 0.18) w = Math.max(w, along + 1) } // in front of him: slowly slower, but never so that he cannot brake
    if (P.v < 2.5 && role !== 'front') w = Math.min(w, Math.max(0, Math.sqrt(6 * Math.max(0, e + 0.3))))
    return drive(u, dt, w, { b: BRAKE, T: 0, g0: 2.2, out: 7, acc: 6.5, qr: 2.2, keep: P.v < 4 ? 1.8 : 2.6 }, lights)
  }
  function visit(u, dt, P, lights) { u.E = A; const d = H(u.x - P.x, u.z - P.z), W = way(u); if (tip <= 0 || (u.sees && d < 70)) { u.role = 'calm'; return cruise(u, dt, P, lights) } route(u, W < 1e8); if (u.ch <= 0 && u.v > 5) { const f = best(u, 45), j = f[1] > f[0] + 2 && f[1] >= f[2] ? 0 : f[2] > f[0] + 2 ? 1 : -1; if (j >= 0) shift(u, j, 1.5) } drive(u, dt, Math.max(P.v + 7, 16), { red: true, fast: 1.45, b: 4, T: 0.9, g0: 3, acc: 3.5, qr: 1.5, keep: 6 }, lights) }
  function cruise(u, dt, P, lights) { route(u, false); if (!u.siren && u.ch <= 0 && u.v > 6 && (u.held += dt) > 2.5) { u.held = 0; const f = best(u, VP[idx(u.g, u.s)]); if (f[2] >= f[0] - 0.5) shift(u, 1, 2); else if (f[1] > f[0] + 3) shift(u, 0, 2) } drive(u, dt, VP[idx(u.g, u.s)] * (u.slow ??= 0.72 + rnd() * 0.18), { red: true, b: 3, T: 1.2, g0: 3, acc: 2.2, qr: 1, keep: 4 }, lights) }

  // ---- a racing car of the traffic is stopped at the side
  function drop() { const J = job; job = null; jobT = PLAN.racer[0] + rnd() * (PLAN.racer[1] - PLAN.racer[0]); if (J?.u) { J.u.role = 'calm'; J.u.siren = false; J.u.qt = 0 } if (J?.m && !J.e.hit) J.leave = true; if (J?.leave) leaving.push(J) }
  const leaving = []
  function others_(dt, P, traffic, lights) { // hand stopped cars back to the traffic
    for (let i = leaving.length - 1; i >= 0; i--) { const J = leaving[i], e = J.e; if (e.id !== J.id || e.hit || !traffic?.list.includes(e)) { leaving.splice(i, 1); continue } J.w = (J.w || 0) + dt; if (traffic.resume?.(e)) { leaving.splice(i, 1); continue } if (J.w > 4 && hidden(P, e.x, -e.z)) { traffic.remove?.(e); leaving.splice(i, 1); continue } J.m.qt = 0; route(J.m, false); drive(J.m, dt, 7, { red: true, b: 3, T: 1, g0: 3, acc: 2, qr: 1, keep: 3 }, lights); copy(J) }
    if (!job) { if (mode || !traffic?.release || (jobT -= dt) > 0) return; jobT = 3; for (const u of units) { if (u.role !== 'calm' || u.free) continue; for (const e of traffic.list) { if (e.free || e.hit || e.layer !== u.layer || !(e.who === 'racer' || (!e.who && e.v > 1.3 * VP[idx(u.g, u.s)]))) continue; const c = Math.cos(u.yaw), s = Math.sin(u.yaw), dx = e.x - u.x, dy = -e.z + u.z, a = dx * c + dy * s; if (a > 12 && a < 85 && Math.abs(c * dy - s * dx) < 9 && Math.cos(e.yaw - u.yaw) > 0.9 && H(e.x - P.x, e.z - P.z) < 280 && e.v > 8) { job = { u, e, id: e.id, t: 0, near: 0 }; u.role = 'pull'; u.siren = true; return } } } return }
    const { u, e } = job; job.t += dt; if (!u || e.id !== job.id || e.hit || !traffic.list.includes(e) || job.t > 60) return drop()
    if (!job.m) { const g = H(e.x - u.x, e.z - u.z); job.near = g < 26 ? job.near + dt : 0; if (job.t > 25 || g > 170) return drop(); if (job.near > 1.2 && roads.find(at, e.x, -e.z, Math.cos(e.yaw), Math.sin(e.yaw), 1, 2.5, e.y, e.layer, false) && traffic.release(e) !== false) { job.m = mover({ yaw: e.yaw, y: e.y, layer: e.layer, l: e.l || 4.7, w: e.w || 1.85, cx: e.cx || 0, x: e.x, z: e.z, siren: 0 }, at.g, at.s, e.v); job.m.q = at.off; job.e.free = true; job.own = e } return }
    const m = job.m, edge = nb[1][cell(m.g, m.s)] < 0; route(m, false); for (const o of others) if (o.e === e) { o.e = m; o.was = e } if (!edge) shift(m, 1); else m.qt = -0.75; drive(m, dt, edge && Math.abs(m.q + 0.75) < 0.4 ? 0 : 8, { b: 2.6, T: 0.8, g0: 3, acc: 2, qr: 1.2, keep: 3 }, lights); copy(job)
    if (m.v < 0.2 && u.v < 0.4) { if (!job.done) { job.done = true; event('stopped_other', { car: e.car }) } job.hold = (job.hold || 0) + dt; if (job.hold > 8) drop() }
  }
  const copy = J => { const { m, e } = J; e.x = m.x; e.y = m.y; e.z = m.z; e.yaw = m.yaw; e.v = m.v; e.brake = m.brake; e.pitch = m.pitch ?? e.pitch; e.layer = m.layer; e.signal = m.v > 0.3 ? -1 : 0; if ('hazard' in e) e.hazard = m.v < 0.3 ? 1 : 0 }

  // ================================================================ one step
  function step(dt, P, traffic) {
    events.length = 0; say = ''; if (!(dt > 0)) return; dt = Math.min(dt, 0.1); clock += dt; pause -= dt; quiet = Math.max(0, quiet - dt); hush -= dt; spy -= dt; for (const u of units) { u.beam = 0; if (u.hit > 0) u.free = true } const lights = traffic?.lights?.() || null; gather(P, traffic); const v = H(P.vx, P.vz)
    // ---- where he is, who sees him
    const cv = v > 2 ? P.vx / v : Math.cos(P.yaw), sv = v > 2 ? -P.vz / v : Math.sin(P.yaw), y = -P.z; if (!roads.find(pl, P.x, y, cv, sv, 1, 5, P.y, P.layer)) roads.find(pl, P.x, y, cv, sv, 1, 24, P.y, P.layer) || roads.find(pl, P.x, y, 1, 0, 0, 24, P.y, P.layer)
    if ((look -= dt) <= 0) { look = 0.2; if (pl.g >= 0) around(pl.g, pl.s); else if (last && mode) around(last.g, last.s); else his.clear(); seen = false; for (const u of units) seen = (u.sees = !u.free && sees(u, P)) || seen }
    if (seen && pl.g >= 0) last = { g: pl.g, s: pl.s }; if ((aimT -= dt) <= 0 && (mode || tip > 0)) { aimT = 0.5; if (!mode && pl.g >= 0) last = { g: pl.g, s: pl.s }; if (last && (seen || unseen < 2 || !mode)) { aimed = last.g; aim(A, [[last.g, last.s, 0]]) }
      if (mode && pl.g >= 0) { road(); const G = []; if (v > 4 && units.some(u => !u.free && FOLLOW.has(u.role) && !mine(u) && way(u) > 900)) for (const [g, [b, s]] of path) { const x = b + s; if (x > 700) continue; if (x > 70) G.push([g, s, 40 + x * 0.3]); else if (b + len[g] > 90) G.push([g, 80 - b, 64]) } aim(F, G) } }
    // ---- what he does
    const known = quiet > 0 ? [] : judge.step(dt, P, { list: traffic?.list, units, lights, seen }); if (quiet > 0) judge.step(dt, P, { list: traffic?.list, units, lights, seen: false })
    for (const o of known) if (o.witnessed && mode < 3) { if (mode === 2) { extra++; deeds.push(o) } else if (o.grave || mode === 1) chase(o); else warn(o) }
    for (const o of known) if (!o.witnessed && !mode && patrols) tip = PLAN.tip // somebody rang 911: a patrol comes to have a look. It still has to see something itself
    if (forced) { const o = forced; forced = null; o.grave ? chase(o) : warn(o) }
    cam -= dt; if (L.cameras && cam <= 0 && !mode) for (const q of L.cameras) { const dx = q.x - P.x, dy = q.y - y, a = dx * cv + dy * sv; if (a > 0 && a < 30 && Math.abs(dy * cv - dx * sv) < 18 && judge.limit && judge.over > 18) { cam = 20; event('fine', { ...names({ type: 'speed', over: judge.over }), camera: true }); break } }
    if (mode < 3) drifts = Math.min(drifts, 9); t += dt
    // ---- the states
    const chasers = units.filter(u => !u.free && FOLLOW.has(u.role)), body = u => { const c = Math.cos(P.yaw), s = Math.sin(P.yaw), M = others[0], dx = u.x + Math.cos(u.yaw) * u.cx - M.x, dy = -u.z + Math.sin(u.yaw) * u.cx - M.y; return H(Math.max(0, Math.abs(dx * c + dy * s) - (u.l + M.l) / 2), Math.max(0, Math.abs(c * dy - s * dx) - (u.w + M.w) / 2)) }
    if (mode === 0) { let k = 0; for (const q in judge.known) k = Math.max(k, judge.known[q]); state = k > 0.3 && seen ? 'watching' : state === 'watching' && t < 1.5 ? 'watching' : 'calm'; if (state === 'watching' && k > 0.3) t = 0; heat = state === 'watching' ? 1 : 0 }
    else if (mode === 1) { // a warning: he has time to stop at the side
      state = 'warning'; heat = 2; const u = units.filter(k => !k.free && k.role !== 'block').sort((a, b) => H(a.x - P.x, a.z - P.z) - H(b.x - P.x, b.z - P.z))[0]; for (const k of units) if (k !== u && k.role === 'tail') { k.role = 'calm'; k.siren = false } if (u) { u.role = 'tail'; u.siren = true } unseen = seen ? 0 : unseen + dt; const d = u ? H(u.x - P.x, u.z - P.z) : 1e9
      if (d > 45) t -= dt * 0.7; if (v < 1.2) { waited += dt; t -= dt } else waited = Math.max(0, waited - dt * 2); if (judge.over < 5 && v < 20) t -= dt * 0.4 // he listens: time to find a place
      if (hush < 0 && t > 4.5 && !talk && v > 3) { say = ask(deeds[0]); hush = 5 } if (u) u.beam = !talk && d < 60 && clock % 4 < 0.66 && clock % 0.33 < 0.17 ? 1 : 0
      if (v < 1.2 && (u && mine(u) ? d < 45 : waited > 12 && seen)) { still += dt; if (still > 1.2) { if (!talk) { say = pick(SAY.hello); hush = 0 } const a = talk; talk += dt; if (a < 2.6 && talk >= 2.6) say = pick(SAY[deeds[0].type] || SAY.other); if (talk > PLAN.talk) { const o = deeds[0]; event('fine', names(o)); calmDown() } } } else { still = 0; if (talk > 1 && v > 4) chase(); else if (v < 7 && v >= 1.2) t -= dt * 0.75; if (mode === 1 && v >= 1.2 && t > PLAN.warn && d < 60 && seen) chase(); else if (mode === 1 && unseen > 10) { event('lost', {}); calmDown() } } }
    else if (mode === 2) {
      chaseT += dt; unseen = seen ? 0 : unseen + dt; const time = chaseT + extra * 7, stage = time > PLAN.block ? 3 : time > PLAN.second ? 2 : 1, near = chasers.filter(u => H(u.x - P.x, u.z - P.z) < 420 && way(u) < 700); heat = 2 + stage
      // somebody on his road or on the way to it? If not for four seconds, one more is sent there, and who has no way to him gives up
      if (chasers.some(u => mine(u) || way(u) < 700)) lone = Math.max(0, lone - dt * 2); else if (seen && (lone += dt) > 4) { lone = 0; more = Math.min(more + 1, 4) }
      for (const u of chasers) { u.astray = mine(u) || u.by || u.level || way(u) < 900 || (way(u, F) < 1e8 && P.v > 3) || before(u) > 0 ? 0 : (u.astray || 0) + dt; if (u.astray > 8 && near.length) { u.role = 'calm'; u.siren = false; u.astray = 0; u.qt = 0 } } for (const u of units) if (u.role === 'calm' && !u.free && u.sees && way(u) < 300) u.role = 'side'
      // nobody on his road within 150 m for six seconds, though they know where he is: one more, from behind him. Not without end either
      gone = pl.g < 0 || units.some(u => u.siren && !u.free && u.role !== 'block' && H(u.x - P.x, u.z - P.z) < 150 && (mine(u) || (way(u) < 190 && kind[u.g] === kind[pl.g]))) ? 0 : gone + dt; rush -= dt
      if (gone > PLAN.alone && rush <= 0 && unseen < 7 && rushed < 1 + stage) { rush = 1; if (behind(P)) { rush = PLAN.rush; rushed++; gone = 0 } }
      // who does what: the closest one stays behind him
      const rank = near.sort((a, b) => (H(a.x - P.x, a.z - P.z) - (a.role === 'tail' ? 8 : 0)) - (H(b.x - P.x, b.z - P.z) - (b.role === 'tail' ? 8 : 0))); rank.forEach((u, i) => { u.role = i === 0 ? 'tail' : i === 1 ? (chaseT > 24 && u.beside > 2.5 ? 'front' : 'side') : 'side'; if (i > 1) u.arm = -(rank[1].arm || 1); u.beside = H(u.x - P.x, u.z - P.z) < 12 ? (u.beside || 0) + dt : Math.max(0, (u.beside || 0) - dt * 0.3) })
      if (near.length < stage && pause <= 0 && unseen < 9 && sent < 1 + stage + Math.min(2, extra) + more && units.length < 7 && aimed >= 0) { pause = 0.8; if (spawn(P, true)) { pause = 5; sent++ } } // help by radio, but not without end: he can get away
      if (stage === 3 && (blockT -= dt) <= 0 && v > 9 && seen) { blockT = 4; if (!units.some(u => u.role === 'block') && block(P)) { blockT = 26; event('block', names(worst())); say = pick(SAY.block); hush = 6 } } state = units.some(u => u.role === 'block') ? 'block' : 'chase'
      if (hush < 0 && seen && chasers.some(u => H(u.x - P.x, u.z - P.z) < 45)) { say = pick(SAY.chase); hush = 9 + rnd() * 6 }
      if (hush < 3 && !say) for (const u of chasers) if (u.lw && !u.lw.me && !u.lw.e.unit && u.lead < 14 && u.v < 13 && H(u.x - P.x, u.z - P.z) < 90) { say = pick(SAY.way); hush = 8; break }
      const all = units.filter(u => !u.free || u.v < 2), out = pl.g < 0 || Math.abs(pl.off) > 6; let hold = 0, got = false // out: he is off the road
      for (const u of all) { const ok = u.siren && Math.abs(u.y - (P.y ?? u.y)) < 3, gap = ok ? body(u) : 1e9, here = mine(u); if (ok && u.v < 6 && gap < (here || out ? (Math.abs(pl.off) > 3 ? PLAN.near * 2 : PLAN.near) : 2.6)) hold++ // a median lies between: only when they nearly touch
        u.foot = v < 1.6 && u.v < 1 && (here || (u.by && ok)) && gap < PLAN.foot && (gap < 18 || u.v < 0.3) ? u.foot + PLAN.walk * dt : Math.max(0, u.foot - 8 * dt); if (u.foot > 3 && !afoot) { afoot = true; if (hush < 7) { say = pick(SAY.foot); hush = 6 } } if (u.foot > Math.max(gap - 1, PLAN.walk * PLAN.hold)) got = true }
      still = (v < 1.6 && hold) || (v < 4 && hold > 2) ? still + dt : Math.max(0, still - dt * 2)
      if (still > PLAN.hold || got) { mode = 3; t = 0; state = 'caught'; heat = 5; const o = worst(), all = [...new Map(deeds.map(k => [k.type, k])).values()]; if (o.type === 'drift') { drifts++; event('caught', { offence: 'drift', sum: fine(o, drifts), count: drifts }) } else event('caught', { offence: o.type, sum: all.reduce((a, k) => a + fine(k), 0), count: 1 }); say = pick(SAY.caught) }
      else if (unseen > PLAN.lost[stage - 1]) { event('lost', names(worst())); calmDown(); mode = 4; state = 'lost' } }
    else if (mode === 3) { state = 'caught'; heat = 5; if (t > 7) calmDown() } else if (mode === 4) { state = 'lost'; heat = t < 1.2 ? 2 : 1; if (t > 3) mode = 0 }
    // ---- everybody drives
    others_(dt, P, traffic, lights)
    for (const u of [...units]) {
      u.age += dt; if (u.free) continue; const d = H(u.x - P.x, u.z - P.z), hid = hidden(P, u.x, -u.z)
      if (hid && (d > 680 || (u.role === 'leave' && d > 70) || ((u.role === 'calm' || u.role === 'visit') && ((d > 330 && u.age > 40) || (d > 230 && P.v > 13 && (u.x - P.x) * cv - (u.z - P.z) * sv < 0))) || (mode === 2 && FOLLOW.has(u.role) && way(u) > 900 && way(u, F) > 1e8 && d > 130 && u.age > 6) || (u.role === 'block' && d > 120 && u.age > 40))) { remove(u); if (!mode) pause = Math.max(pause, 12 + rnd() * 20); continue }
      if (mode === 3) { route(u, false); drive(u, dt, 0, { b: BRAKE, T: 0, g0: 2, acc: 3, qr: 1, keep: 2 }, lights) }
      else if (u.role === 'block') { u.v = 0; u.brake = 1; const k = (P.x - u.x) * cv + (y + u.z) * sv; u.off = before(u) > 0 || mine(u) || d < 60 ? 0 : (u.off || 0) + dt; if (mode !== 2 || u.off > 2) { u.role = 'leave'; u.siren = false } else if (k > 25 && d > 25 && d < 160) { u.role = 'tail'; u.qt = 0 } pose(u) }
      else if (u.role === 'pull' && job?.u === u) { route(u, false); const e = job.e, a = H(e.x - u.x, e.z - u.z); if (roads.find(at, e.x, -e.z, Math.cos(u.yaw), Math.sin(u.yaw), 1, 3, e.y, e.layer)) { const i = idx(u.g, u.s), side = TX[i] * (-e.z - Y[i]) - TY[i] * (e.x - X[i]); if (a < 70) { if (side > 1.9) shift(u, 0); else if (side < -1.9) shift(u, 1) } u.qt = job.m && nb[1][cell(u.g, u.s)] < 0 && a < 40 ? -0.6 : 0 } drive(u, dt, job.m && a < 13 ? Math.min(e.v, Math.max(0, a - 10)) : e.v + clamp((a - 16) * 0.5, -6, 9), { b: 5, T: 0, g0: 4, acc: 5, qr: 1.8, keep: 3 }, lights) }
      else if (mode && FOLLOW.has(u.role)) hunt(u, dt, P, lights); else if (u.role === 'visit') visit(u, dt, P, lights); else cruise(u, dt, P, lights)
    }
    tip -= dt; if (!mode && tip > 0 && tip < PLAN.tip - 2 && pause <= PLAN.tip && !units.some(u => u.role === 'visit' || H(u.x - P.x, u.z - P.z) < 160 || (u.x - P.x) * cv - (u.z - P.z) * sv > 0) && units.length < patrols + 2) { aimed = pl.g; if (pl.g >= 0 && (look2 -= dt) <= 0) { look2 = 1; if (P.v > 13) front(P); else { aim(A, [[pl.g, pl.s, 0]]); const u = spawn(P, true); if (u) { u.role = 'visit'; u.v = Math.min(u.v, 18) } } } }
    if (!mode && pause <= 0 && units.length < patrols) { pause = 1.5; if (P.v > 13 ? front(P) : spawn(P, false)) pause = 20 + rnd() * 25 }
  }
  return {
    step, units, events, judge, roads, get state() { return state }, get heat() { return heat }, get say() { return say }, get chaseTime() { return mode === 2 ? chaseT : 0 }, get deeds() { return deeds },
    reset() { units.length = 0; events.length = 0; leaving.length = 0; job = null; mode = 0; state = 'calm'; heat = 0; t = chaseT = unseen = extra = still = talk = 0; deeds = []; pause = 2; seen = false; last = null; aimed = -1; his.clear(); path.clear(); lone = more = 0; quiet = 3; jobT = 20; tip = 0; judge.reset() },
    release(u) { u.free = true; return true }, remove,
    resume(u) { const c = Math.cos(u.yaw), s = Math.sin(u.yaw); if (!roads.find(at, u.x, -u.z, c, s, 0, 7, u.y, u.layer)) return false; if (TX[at.i] * c + TY[at.i] * s < 0.2 && !roads.find(at, u.x, -u.z, c, s, 1, 9, u.y, u.layer)) return false; u.free = false; mover(u, at.g, at.s, Math.min(u.v, 8)); u.q = clamp(at.off, -4, 4); u.skew = clamp(turn(u.yaw - Math.atan2(TY[at.i], TX[at.i])), -1.4, 1.4); u.fresh = true; pose(u); return true },
    /** for tests: a patrol at a place of the road, or a chase from now on */
    put(x, z, yaw, role = 'calm', v = 12) { return roads.find(at, x, -z, Math.cos(yaw), Math.sin(yaw), 1, 12) ? add(at.g, at.s, v, role) : null }, force(o) { forced = o },
  }
}
