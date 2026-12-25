// The judge: watches the player and says what he did, with a sure value 0..1. Plain numbers, no three.js, runs in Node. js/police.js asks it, tests/police.test.js tests it.
//
// const J = createJudge(level, net); for (const o of J.step(dt, player, { list, lights, seen, units })) ...
//   player  { x, z, y, yaw, v, vx, vz, beta (slide angle), w0 (speed of the driven wheels, rad/s), l, w, layer }. For one step after a contact: touch (the entry he hit), hit (how hard, m/s).
//           surf: ground under him (0 road, 128 paving, 255 sand), folk: people within about 12 m. Without surf there is no offence on the pavement.
//   list    the traffic (T.list), lights = T.lights(), seen = does a witness see him now
//   -> [{ type, sure, witnessed, x, z, v, over, limit, grave }] each offence once; it can come again when he goes on with it
//   J.sure  { drift, speed, red, wrongway, hitrun, ram, pavement } 0..1, whoever sees it.   J.known  the same, but only from what a witness saw
//
// Two mistakes are possible: blaming the innocent and missing the guilty. So every kind of offence needs a while of evidence, and there are excuses:
//   pushed   somebody hit him: what the car does until it is calm again is not his doing (4 s at most)
//   danger   a car right in front, less than 2.2 s away, or braking hard close in front of him: a slide of up to 2 s to get around it is free
//   jump     the car was put somewhere else (reset, physics): forget everything, start again
// published  drifting: 20,000 riyals and 15 days without the car, second time 40,000 and a month, third 60,000 (article 69 of the traffic law, in Okaz 2117946 and 2104263, search summary; research/police_facts.md). Wrong way 3,000 to 6,000 (motory.com).
//            Speeding: 1,200 to 1,500 for 40 to 50 km/h over the limit, 1,500 to 2,000 above that (ksaexpats.com). Leaving an accident: up to 10,000 (gulfnews.com, 2023). FINES holds the lowest amount.
//            All from newspapers and car sites: none was checked against the table of the traffic department.
// guess      the other fines (red light, pavement, touching a patrol, small speeding)
// guess      every threshold in RULES: chosen with the scenes in tests/police.test.js
const H = Math.hypot, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ramp = (v, a, b) => clamp((v - a) / (b - a), 0, 1), turn = a => Math.atan2(Math.sin(a), Math.cos(a))
export const FIRE = 0.8 // so sure he has to be before anybody acts
export const RULES = {
  drift: { angle: 0.24, v: 6, once: [0.5, 1.45], again: [1.3, 2.7], fade: 18, gap: 0.35 }, // slide angle (14 degrees), m/s; seconds of one slide, of several within some 20 s: nothing .. sure
  speed: { free: 18, from: 10, per: 90, most: 0.4, down: 0.25, hold: 5 }, // up to 18 km/h over the limit is never an offence. (over - 10) / 90 per second. After a new, lower limit 5 s to slow down
  red: { v: 3.5, late: 0.45, on: 9, right: 0.5, slow: 9 }, // slower than 3.5 m/s is creeping; red for at least 0.45 s; 9 m past the line; a slow turn to the right is allowed
  wrongway: { v: 4, per: 3.2, down: 0.5 }, hitrun: { hit: 2.2, away: 42, wait: 3, stop: 2 }, pavement: { v: 3, folk: 13, empty: 48, down: 0.35 }, // metres on the pavement with and without people
}
export const FINES = { drift: [20000, 40000, 60000], red: [3000], wrongway: [3000], hitrun: [5000], ram: [3000], pavement: [1000], speed: [[50, 1500], [40, 1200], [30, 800], [20, 300], [0, 150]] }
export const fine = (o, n = 1) => { const f = FINES[o.type]; return !f ? 0 : o.type === 'speed' ? f.find(q => (o.over || 0) >= q[0])[1] : f[Math.min(f.length, n) - 1] }
const KINDS = ['drift', 'speed', 'red', 'wrongway', 'hitrun', 'ram', 'pavement']

/** Looks things up in the road net of js/traffic.js. All positions here are level coordinates: x east, y north (z of three.js = -y) */
export function createRoads(L, N) {
  const { X, Y, Z, TX, TY, LY, G, off, hs, len, head, slot, key, C, segs, succ } = N, B = 16, open = new Set(), id = (x, y) => (Math.floor(x / B) + 4096) * 8192 + Math.floor(y / B) + 4096
  for (let i = 0; i < X.length; i += 4) if (LY[i] >= 0) for (let u = -1; u < 2; u++) for (let w = -1; w < 2; w++) open.add(id(X[i] + u * B, Y[i] + w * B)) // open ground: within 16 to 32 m of a lane. Behind that a building is taken for granted (guess; the houses are not in level.json)
  const out = () => ({ g: -1, s: 0, off: 0, d: 1e9, i: -1 }), limits = segs.map((s, g) => { const q = L.roads?.[s.road]?.limit; if (q && !s.built) return q; let v = 0; for (const p of s.p) v = Math.max(v, p[3]); if (s.built) for (const b of succ[g]) v = Math.max(v, segs[b].p[0][3]); return Math.round(v * 3.6) })
  return {
    N, limits, out,
    /** nearest lane point. way 1: lanes that go along (c, s), -1: against it, 0: any. r = metres. built = also the turns inside junctions */
    find(q, x, y, c, s, way, r, z, layer, built = true) {
      q.g = -1; q.d = r * r; const n = Math.ceil(r / C), cx = Math.floor(x / C), cy = Math.floor(y / C); let b = -1
      for (let u = -n; u <= n; u++) for (let w = -n; w <= n; w++) { const h = key(cx + u, cy + w); for (let e = head[h]; e < head[h + 1]; e++) {
        const j = slot[e], dx = X[j] - x, dy = Y[j] - y, d = dx * dx + dy * dy; if (d >= q.d) continue; if (way && (TX[j] * c + TY[j] * s) * way < 0.75) continue
        if (N.hasZ && z !== undefined ? Math.abs(Z[j] - z) > 3 : layer !== undefined && LY[j] !== layer) continue; if (!built && segs[G[j]].built) continue; q.d = d; b = j } }
      if (b < 0) return false; const g = G[b], dx = x - X[b], dy = y - Y[b]; q.g = g; q.i = b; q.s = clamp((b - off[g]) * hs[g] + dx * TX[b] + dy * TY[b], 0, len[g]); q.off = TX[b] * dy - TY[b] * dx; q.d = Math.sqrt(q.d); return true
    },
    /** can one place see the other? Level coordinates */
    clear(x0, y0, l0, x1, y1, l1) {
      const d = H(x1 - x0, y1 - y0); if ((l0 || 0) !== (l1 || 0) && d > 30) return false // down in the cutting and up on the street
      for (let t = 12; t < d - 8; t += 9) if (!open.has(id(x0 + ((x1 - x0) * t) / d, y0 + ((y1 - y0) * t) / d))) return false; return true
    },
  }
}

export function createJudge(L, N, roads = createRoads(L, N)) {
  const { limits } = roads, { light, segs } = N, same = roads.out(), any = roads.out(), opp = roads.out(), one = { drift: 0, speed: 0, red: 0, wrongway: 0, hitrun: 0, ram: 0, pavement: 0 }, sure = { ...one }, known = { ...one }, out = [], R = RULES
  const ev = { slide: [0, 0], sum: [0, 0], speed: [0, 0], wrong: [0, 0], pave: [0, 0] }, fired = {}, now = {}, since = []; let last = null, past = [], pushed = 0, calm = 0, danger = 0, slip = 0, free = 0, straight = 9, slides = 0, freed = 0, power = 0, grace = 0, limit = 0, under = 0, over = 0, line = null, gate = null, crash = null, hits = [], clock = 0, shot = 0
  const before = new Map() // id -> [speed and direction 0.1 to 0.2 s ago, now]: after a contact the numbers in the list are already the new ones
  const wipe = () => { for (const k in ev) ev[k][0] = ev[k][1] = 0; for (const k of KINDS) { sure[k] = known[k] = 0; fired[k] = -99 } pushed = calm = danger = slip = free = slides = freed = power = limit = 0; straight = 9; line = gate = crash = null; hits = []; past = [] }
  const add = (e, d, seen) => { e[0] = clamp(e[0] + d, 0, 1.2); e[1] = clamp(e[1] + (d < 0 ? d : seen ? d : 0), 0, 1.2) }
  wipe()

  /** whose fault is a contact? Both speeds along the line between the two, from just before it. > 0: his own */
  function blame(P, e) {
    const o = past[0] || { vx: P.vx, vz: P.vz }, was = before.get(e.id)?.[0] || e, ex = e.x + Math.cos(e.yaw) * (e.cx || 0), ez = e.z - Math.sin(e.yaw) * (e.cx || 0), px = P.x + Math.cos(P.yaw) * (P.cx || 0), pz = P.z - Math.sin(P.yaw) * (P.cx || 0)
    // the side they touch with: of the four directions of the two bodies the one in which they are furthest apart
    const dx = ex - px, dz = ez - pz, ca = Math.cos(P.yaw), sa = -Math.sin(P.yaw), cb = Math.cos(e.yaw), sb = -Math.sin(e.yaw), la = (P.l || 4.7) / 2, wa = (P.w || 1.9) / 2, lb = (e.l || 4.7) / 2, wb = (e.w || 1.9) / 2; let nx = 1, nz = 0, far = -1e9
    for (const [ax, az] of [[ca, sa], [-sa, ca], [cb, sb], [-sb, cb]]) { const d = dx * ax + dz * az, k = Math.abs(d) - la * Math.abs(ca * ax + sa * az) - wa * Math.abs(-sa * ax + ca * az) - lb * Math.abs(cb * ax + sb * az) - wb * Math.abs(-sb * ax + cb * az); if (k > far + 0.02) { far = k; nx = d < 0 ? -ax : ax; nz = d < 0 ? -az : az } }
    // two cars side by side: the one that came over is the one that left the direction of the lane
    const i = same.g >= 0 ? same.i : any.g >= 0 ? any.i : -1; let cut = false
    if (i >= 0) { const tx = -N.TY[i], tz = -N.TX[i], q = dx * tx + dz * tz < 0 ? -1 : 1, he = -(Math.cos(was.yaw) * tx - Math.sin(was.yaw) * tz) * was.v * q, me = (o.vx * tx + o.vz * tz) * q; cut = (he > 1.4 && he > me + 1) || (Math.abs(he) > 2.4 && Math.abs(he) > Math.abs(me) + 1 && Math.cos(was.yaw) * N.TX[i] + Math.sin(was.yaw) * N.TY[i] > 0.35) } // he came over, or spins right across the lane: nobody can stop for that. A car that crosses at a junction is something else
    if (i >= 0 && Math.cos(P.yaw - e.yaw) > 0.8) { const tx = -N.TY[i], tz = -N.TX[i], q = nx * tx + nz * tz; if (Math.abs(q) > 0.8) { nx = q < 0 ? -tx : tx; nz = q < 0 ? -tz : tz } }
    const mine = o.vx * nx + o.vz * nz, his = -(Math.cos(was.yaw) * was.v * nx - Math.sin(was.yaw) * was.v * nz)
    return { mine, his, own: !cut && mine > his + 0.3 && mine > 0.8, hard: P.hit ?? Math.max(0, mine + his) }
  }
  function step(dt, P, { list = [], units = [], lights = null, seen = false } = {}) {
    out.length = 0; if (!(dt > 0)) return out; dt = Math.min(dt, 0.1); clock += dt; const x = P.x, y = -P.z, yaw = P.yaw, layer = P.layer
    const vx = P.vx ?? (last ? (x - last.x) / dt : 0), vz = P.vz ?? (last ? (P.z - last.z) / dt : 0), v = H(vx, vz), c = Math.cos(yaw), s = Math.sin(yaw), u = vx * c - vz * s, spin = last ? turn(yaw - last.yaw) / dt : 0
    if (lights) for (let i = 0; i < lights.length; i++) since[i] = lights[i] === 0 ? (since[i] ?? 9) + dt : 0
    // ---- the car was put somewhere else, or fell: nothing before counts, and the first moments after it do not either
    if (last && (H(x - last.x, P.z - last.z) > Math.max(v, last.v) * dt * 1.6 + 1.2 || Math.abs((P.y ?? 0) - (last.y ?? 0)) > 1.2)) { wipe(); grace = 1.6 }
    grace = Math.max(0, grace - dt)
    // ---- contacts: who hit whom
    const kick = last ? H(vx - last.vx, vz - last.vz) : 0; let e = P.touch || null
    if (!e && kick > 1.3 + 17 * dt) { let b = 7; for (const W of list) { const d = H(W.x - x, W.z - P.z); if (d < b && Math.abs((W.y ?? 0) - (P.y ?? W.y ?? 0)) < 2.5) { b = d; e = W } } if (!e) pushed = Math.max(pushed, 1.5) } // no car near: a wall or a kerb. The wobble after it is no drifting
    if (e && (P.touch || kick > 1.3 + 17 * dt)) {
      const b = blame(P, e); if (!b.own || pushed > 0) { if (b.his > 0.8 || kick > 0.6) pushed = Math.max(pushed, 4); calm = 0 } else if (e.unit) { if (b.hard > 2.5) { sure.ram = ramp(b.hard, 1, 3.5); known.ram = sure.ram } } else if (b.hard > R.hitrun.hit) { crash = { x, z: P.z, t: 0, hard: Math.max(b.hard, crash?.hard || 0), stop: 0, seen: seen || crash?.seen || false }; if (!hits.length || clock - hits.at(-1) > 0.6) hits.push(clock) }
    }
    if (pushed > 0) { pushed -= dt; calm = Math.abs(P.beta || 0) < 0.12 && Math.abs(spin) < 0.35 ? calm + dt : 0; if (calm > 0.7) pushed = 0 }
    past.push({ vx, vz, t: clock }); while (past.length > 1 && clock - past[0].t > 0.12) past.shift()
    if (clock - shot > 0.1) { shot = clock; for (const k of before.keys()) if (before.get(k)[2] < clock - 0.3) before.delete(k); for (const Q of [list, units]) for (const W of Q) if (Math.abs(W.x - x) < 40 && Math.abs(W.z - P.z) < 40) { const b = before.get(W.id); before.set(W.id, [b ? b[1] : { v: W.v, yaw: W.yaw }, { v: W.v, yaw: W.yaw }, clock]) } }
    // ---- a car right in front of him?
    const cv = v > 1 ? vx / v : c, sv = v > 1 ? -vz / v : s; danger = Math.max(0, danger - dt)
    if (v > 6) for (const W of list) { const dx = W.x - x, dy = -W.z - y, a = dx * cv + dy * sv; if (a < 1 || a > 45 || Math.abs((W.y ?? 0) - (P.y ?? W.y ?? 0)) > 2.5) continue; const b = dy * cv - dx * sv, wv = W.v * (Math.cos(W.yaw) * cv + Math.sin(W.yaw) * sv), side = W.v * (Math.sin(W.yaw) * cv - Math.cos(W.yaw) * sv), t = (a - 4.6) / Math.max(0.1, v - wv), o = before.get(W.id), stops = o && o[0].v - W.v > 0.55 && a - 4.6 < v * 0.9; if (((v - wv > 4 && t < 2.2) || stops) && Math.abs(b + side * clamp(t, 0, 2)) < 2.1) danger = 0.9 }
    // ---- where he is: the lane he follows, any lane near him
    const on = roads.find(same, x, y, cv, sv, 1, 4.6, P.y, layer), road = on || roads.find(any, x, y, 1, 0, 0, 9.2, P.y, layer), here = on ? same : any, ok = grace <= 0 && pushed <= 0
    // ---- drifting on a public road
    { const D = R.drift, b = u > 0.5 ? Math.abs(P.beta ?? Math.atan2(-vx * s - vz * c, u)) : v > 8 && Math.abs(spin) > 0.8 ? 1 : 0, sl = road && ok && (b > D.angle ? v > D.v || (v > 4 && Math.abs(spin) > 0.9) : false)
      if (sl) { if (straight > D.gap) { slip = 0; ev.slide[0] = ev.slide[1] = 0; slides++; free = danger > 0 && freed < 2 ? 2 : 0; if (free) freed++ } straight = 0; slip += dt; if (P.w0 !== undefined && Math.abs(P.w0) * 0.33 > v * 1.12) power += dt; if (slip > free) { ev.slide[0] += dt; ev.sum[0] += dt; if (seen) { ev.slide[1] += dt; ev.sum[1] += dt } } } else { straight += dt; if (straight > D.gap) { ev.slide[0] = ev.slide[1] = 0; power = Math.max(0, power - dt) } }
      const f = Math.exp(-dt / D.fade); ev.sum[0] *= f; ev.sum[1] *= f; if (ev.sum[0] < 0.2) { slides = Math.min(slides, 1); freed = 0 }
      const k = P.w0 === undefined || power > 0.25 ? 1 : 0.88, j = i => k * Math.max(ramp(ev.slide[i], ...D.once), slides > 1 ? ramp(ev.sum[i], ...D.again) : 0); sure.drift = Math.max(j(0), sure.drift - dt * 0.4); known.drift = Math.max(j(1), known.drift - dt * 0.4) }
    // ---- too fast, for a while
    { const S = R.speed, q = on && !segs[same.g].built ? limits[same.g] : road && !on ? limits[any.g] : 0; if (q) { if (q >= limit) { limit = q; under = 0 } else if ((under += dt) > S.hold || v * 3.6 < q + S.free) { limit = q; under = 0 } }
      over = limit ? v * 3.6 - limit : 0; add(ev.speed, over > S.free && road && ok ? Math.min(S.most, (over - S.from) / S.per) * dt : -S.down * dt, seen); sure.speed = Math.min(1, ev.speed[0]); known.speed = Math.min(1, ev.speed[1]) }
    // ---- red light: over the line, and on
    { const Q = R.red, g = on ? same.g : -1; if (line) { line.t += dt; const d = H(x - line.x, y - line.y), th = turn(yaw - line.yaw); line.top = Math.max(line.top, v); if (pushed > 0 || grace > 0 || (v < 0.8 && d < Q.on) || line.t > 6) line = null; else if (d > (line.top < Q.slow ? 16 : Q.on)) { if (!(th < -Q.right && line.top < Q.slow)) { const q = ramp(line.age, 0.15, Q.late) * ramp(line.v, Q.v - 1, Q.v); sure.red = q; if (line.seen || seen) known.red = q } line = null } }
      else { sure.red = Math.max(0, sure.red - dt * 0.3); known.red = Math.max(0, known.red - dt * 0.3) }
      if (g >= 0 && light[g] >= 0 && N.len[g] - same.s < 30) { const i = N.off[g + 1] - 1; gate = { li: light[g], x: N.X[i], y: N.Y[i], c: N.TX[i], s: N.TY[i] } }
        if (gate && last && lights) { const G = gate, a = (x - G.x) * G.c + (y - G.y) * G.s, b = (last.x - G.x) * G.c + (-last.z - G.y) * G.s; if (b <= 0 && a > 0 && Math.abs((y - G.y) * G.c - (x - G.x) * G.s) < 3.4 && ok && v > Q.v - 1 && u > 0 && lights[G.li] === 0 && since[G.li] > 0.15) line = { x, y, yaw, t: 0, v, top: v, age: since[G.li], seen }; if (a > 0 || a < -45) gate = null } }
    // ---- against the traffic
    { const W = R.wrongway; let f = 0; if (ok && road && (!on || same.d > 2.3) && v > W.v && (u > 0 || v > 6) && roads.find(opp, x, y, cv, sv, -1, 1.9, P.y, layer, false) && opp.s > 6 && opp.s < N.len[opp.g] - 6) {
      f = (v > 14 ? 1.6 : 1) * (u > 0 ? 1 : 0.6) * (on ? 0.5 : 1); for (const o of list) { const dx = o.x - x, dy = -o.z - y, a = dx * cv + dy * sv, b = dy * cv - dx * sv; if (o.v < v * 0.7 && (o.v < 1 || Math.cos(o.yaw) * cv + Math.sin(o.yaw) * sv > 0.7) && a > -16 && a < 30 && b < -1 && b > -7) { f *= 0.22; break } } } // something stands or crawls in his own lane: he goes round it
      now.wrongway = f > 0; add(ev.wrong, f ? (f * dt) / W.per : -W.down * dt, seen); sure.wrongway = Math.min(1, ev.wrong[0]); known.wrongway = Math.min(1, ev.wrong[1]) }
    // ---- hit a car and left
    { const C = R.hitrun; if (crash) { crash.t += dt; crash.seen ||= seen && crash.t < 4; const d = H(x - crash.x, P.z - crash.z); if (v < 1.2) crash.stop += dt; if (crash.stop > C.stop) crash = null; else if (d > C.away && crash.t > C.wait) { const q = clamp(0.62 + crash.hard / 12, 0, 1); sure.hitrun = q; if (crash.seen) known.hitrun = q; crash = null } } else { sure.hitrun = Math.max(0, sure.hitrun - dt * 0.2); known.hitrun = Math.max(0, known.hitrun - dt * 0.2) }
      hits = hits.filter(t => clock - t < 25); if (hits.length > 2) { sure.hitrun = 1; if (seen) known.hitrun = 1 } sure.ram = Math.max(0, sure.ram - dt * 0.3); known.ram = Math.max(0, known.ram - dt * 0.3) }
    // ---- on the pavement
    { const Q = R.pavement, p = P.surf > 60 && P.surf < 200 && v > Q.v && ok; add(ev.pave, p ? (v * dt) / (P.folk > 0 ? Q.folk : Q.empty) : -Q.down * dt, seen); sure.pavement = Math.min(1, ev.pave[0]); known.pavement = Math.min(1, ev.pave[1]) }
    now.drift = straight === 0; now.speed = over > R.speed.free; now.pavement = P.surf > 60 && P.surf < 200 && v > R.pavement.v // he is still doing it: somebody who already slows down is not blamed a second time
    for (const k of KINDS) { const w = known[k] >= FIRE, q = w ? known[k] : sure[k]; if (q < FIRE || now[k] === false) continue; const f = fired[k]; if (clock - f < 7 || (fired[k + 'w'] === w && clock - f < 7)) { if (!(w && !fired[k + 'w'])) continue } fired[k] = clock; fired[k + 'w'] = w; if (k === 'red' || k === 'hitrun' || k === 'ram') { sure[k] = 0; known[k] = 0; if (k === 'hitrun') hits = [] } out.push({ type: k, sure: q, witnessed: w, x, z: P.z, v, over: Math.max(0, over), limit, grave: k === 'drift' || k === 'ram' || k === 'hitrun' || k === 'pavement' || (k === 'speed' && over > 60) || (k === 'red' && v > 11) || (k === 'wrongway' && v > 14) }) }
    last = { x, z: P.z, y: P.y, yaw, v, vx, vz }; return out
  }
  return { step, sure, known, roads, get limit() { return limit }, get over() { return over }, get pushed() { return pushed > 0 }, get danger() { return danger > 0 }, reset() { wipe(); grace = 1.6; last = null }, get fault() { return blame } }
}
