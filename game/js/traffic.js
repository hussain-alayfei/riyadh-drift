// Moving traffic as plain numbers: no three.js, no DOM, so it also runs in Node.
//
// const T = createTraffic(level, { cars: CARS, seed: 7, max: 60, density: 1 }); T.reset(x, z)      // once, at the start of a level
//   density: 1 a normal day, 1.5 rush hour. It multiplies the cars per lane AND max (max 60, density 1.5 = up to 90 cars).
// T.step(dt, { x, z, yaw, v, fx, fz })   every frame. fx, fz = where the camera looks. Optional: y (height, so cars on a bridge ignore a
//                                        car under it), vx, vz (else measured from the positions), l, w (size of the car), cx (middle of the body seen from the origin: box[0]).
// T.list   the cars. Each: { id, x, y, z, yaw, pitch, v, car, color, brake 0..1, signal 1 left | -1 right | 0 (steady: the lamp blinks it),
//          horn (true for one step), layer, free, l, w, cx (as above) }. Entries are reused: a new car in an old entry has a new `id`.
//          who     driver type, a key of DRIVERS in js/drivers.js      beam    1 while the high beam is on: flashes of 0.12 s, already with their rhythm
//          hazard  1 while the hazard lights are on (steady, the lamp blinks them; signal is 0 then)
//          say     '' or, for one step, a key of LINES in js/drivers.js. Only cars within 60 m of the player talk, one every 2.6 s at most
// T.siren([{ x, z, yaw, v }])   cars ahead of these move right and slow down, junctions let them through. The list holds until the next call, [] ends it.
//          Optional: y (height), l, cx, siren. siren: false or 0 = a patrol without siren: the others only drive around it like around any car.
// T.release(i)   traffic lets go of a car: write x, z, yaw, v into the entry yourself; the others treat it as an obstacle. free = true.
// T.resume(i)    gives it back when it has come to rest near a lane; false when there is no room or no lane.
// T.remove(i)    takes it off the street. All three take the index or the entry. The last entry moves into the free place.
// T.lights(t = T.time) -> per level light 0 red, 1 amber, 2 green. The same array every time.
//
// Speed: roads[lane.road].limit when the map has it, else lane.v; a slow turning lane (under 45) keeps its own speed. Bends are slower by themselves.
// Reading of the level: lane.light = the lamp at the END of that lane, which is the stop line. Lamps of one `cross` with the same `phase` are
// green together, the phases take turns. Where a lane's end does not touch the start of its `next`, a smooth turn is built between them; a
// `next` that is met half way (a ramp beside a motorway) is cut there. Turns no car could make are closed (T.net.shut lists the
// lanes lost with them), and phases whose ways never touch share a green. Lanes that come closer than a car's width get a rule: fork, join, cross.
// Buses and trucks only take ways where their body does not swing into the lane beside (room), buses only roads with two lanes per direction.
import { rng } from './shared.js'
import { DRIVERS, PRESS } from './drivers.js'

const H = Math.hypot, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), FORK = 1, JOIN = 2, CROSS = 3
const NEAR = 150, FAR = 500, GONE = 640, CONE = 0.48 // spawn ring, removal distance, cosine of half the view cone (61 degrees, wider than any camera here)
const DENSE = 0.24 // cars per spawn place of weight 1, about 16 on a kilometre of lane
const TOUCH = 2.7, EVERY = 4, SOFT = 1.7 // centre lines nearer than this cannot be used side by side; neighbour table every 4 m; comfortable braking

// ================================================================ the road net, once per level
const run = p => { const s = [0]; for (let i = 1; i < p.length; i++) s.push(s[i - 1] + H(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return s }
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3], a[4]]
const total = p => run(p).at(-1)
function part(p, a, b) { // the piece between two lengths
  const s = run(p), o = [], at = q => { let i = 1; while (i < p.length - 1 && s[i] < q) i++; return mix(p[i - 1], p[i], (q - s[i - 1]) / (s[i] - s[i - 1])) }
  o.push(at(a)); for (let i = 1; i < p.length - 1; i++) if (s[i] > a + 0.05 && s[i] < b - 0.05) o.push(p[i]); o.push(at(b)); return o
}
function near(p, x, y) {
  let s = 0, r = { d: 1e9, s: 0, dx: 1, dy: 0 }
  for (let i = 1; i < p.length; i++) { const [ax, ay] = p[i - 1], dx = p[i][0] - ax, dy = p[i][1] - ay, l = H(dx, dy), t = clamp(((x - ax) * dx + (y - ay) * dy) / (l * l), 0, 1), d = H(ax + dx * t - x, ay + dy * t - y); if (d < r.d) r = { d, s: s + t * l, dx: dx / l, dy: dy / l }; s += l }
  return r
}
function dir(p, end) { // heading at an end, over at least 1.5 m
  const n = p.length, a = end ? p[n - 1] : p[0]; let b = a, i = 1
  for (; i < n; i++) { b = end ? p[n - 1 - i] : p[i]; if (H(b[0] - a[0], b[1] - a[1]) > 1.5) break }
  const l = H(b[0] - a[0], b[1] - a[1]) * (end ? -1 : 1); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]
}
function even(p, d = 1) { // the same line in even steps of about d metres
  const s = run(p), l = s.at(-1), n = Math.max(3, Math.round(l / d) + 1), o = []; let i = 1
  for (let k = 0; k < n; k++) { const q = (l * k) / (n - 1); while (i < p.length - 1 && s[i] < q) i++; o.push(mix(p[i - 1], p[i], (q - s[i - 1]) / (s[i] - s[i - 1] || 1))) }
  return o
}
function round(p) { // corners become curves; both ends stay where they are
  let m = 0; for (let i = 1; i + 1 < p.length; i++) { const ax = p[i][0] - p[i - 1][0], ay = p[i][1] - p[i - 1][1], bx = p[i + 1][0] - p[i][0], by = p[i + 1][1] - p[i][1]; m = Math.max(m, Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by))) }
  const d = total(p) < 60 ? 0.5 : 1, q = even(p, d); for (let k = (m > 0.45 ? 14 : m > 0.15 ? 6 : 2) / d / d; k > 0; k--) for (const c of [0, 1, 2]) { let a = q[0][c]; for (let i = 1; i + 1 < q.length; i++) { const b = q[i][c]; q[i][c] = (a + 2 * b + q[i + 1][c]) / 4; a = b } }
  return even(q, d)
}
const REACH = [0.2, 0.35, 0.5, 0.7, 0.95, 1.3]
function tight(A, B, u, w, a, b) { // smallest radius of the curve with handles a and b, 0 when it turns back on the spot
  let m = 1e9, px = 0, py = 0; for (let k = 0; k <= 16; k++) { const t = k / 16, q = 1 - t, c = [0, 1].map(i => { const p1 = A[i] + u[i] * a, p2 = B[i] - w[i] * b; return [3 * (q * q * (p1 - A[i]) + 2 * q * t * (p2 - p1) + t * t * (B[i] - p2)), 6 * (q * (p2 - 2 * p1 + A[i]) + t * (B[i] - 2 * p2 + p1))] }), l = H(c[0][0], c[1][0]); if (c[0][0] * px + c[1][0] * py < 0) return 0; px = c[0][0]; py = c[1][0]; m = Math.min(m, l ** 3 / (Math.abs(c[0][0] * c[1][1] - c[1][0] * c[0][1]) + 1e-6)) }
  return m
}
function bend(A, B, u, w) { // handles of the smooth curve from A (heading u) to B (heading w), and its smallest radius
  const dx = B[0] - A[0], dy = B[1] - A[1], g = H(dx, dy), X = u[0] * w[1] - u[1] * w[0], th = turnOf(u, w); let ha = g * 0.4, hb = ha
  if (Math.abs(th) > 2.5) { const on = dx * u[0] + dy * u[1], c = Math.max(4.5, Math.abs(dx * u[1] - dy * u[0]) * 0.667); ha = c + Math.max(0, on); hb = c + Math.max(0, -on) }
  else if (Math.abs(th) > 0.3) { const da = (dx * w[1] - dy * w[0]) / X, db = -(dx * u[1] - dy * u[0]) / X; if (da > 0.5 && db > 0.5) { ha = da * 0.58; hb = db * 0.58 } }
  let R = tight(A, B, u, w, ha, hb); if (R < 9) { const f = Math.max(g, 6); let top = Math.min(R, 9) - 0.04 * (ha + hb); for (const i of REACH) for (const j of REACH) { const r = tight(A, B, u, w, f * i, f * j), q = Math.min(r, 9) - 0.04 * f * (i + j); if (q > top + 0.3) { top = q; R = r; ha = f * i; hb = f * j } } }
  return [ha, hb, R]
}
const turnOf = (a, b) => Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1])

export function buildNet(L) {
  let dropped = 0
  const lanes = (L.lanes || []).map(l => { const p = [], lim = L.roads?.[l.road]?.limit, kmh = lim && !(l.v < 45 && l.v < lim) ? lim : l.v || 50; for (let i = 0, j = 0; i + 1 < l.p.length; i += 2, j++) { const q = [l.p[i], l.p[i + 1], l.z ? l.z[j] || 0 : 0, kmh / 3.6, l.layer || 0], b = p.at(-1); if (!b || H(q[0] - b[0], q[1] - b[1]) > 0.05) p.push(q) } return p.length > 1 ? { p, len: total(p), cuts: [], src: l } : null })
  const cutAt = (l, s) => { for (const c of l.cuts) if (Math.abs(c - s) < 4) return c; l.cuts.push(s); return s }
  let raw = []; lanes.forEach((a, i) => { if (a) for (const j of new Set(a.src.next || [])) { const b = lanes[j]; if (b && i !== j) raw.push([a, b]); else dropped++ } })
  // ---- a stub of a few metres between two turns (a gap in the median) is not a lane: turn from the road before it to the road after it
  for (const t of lanes) {
    if (!t || t.len > 8 || t.src.light >= 0) continue; const P = raw.filter(l => l[1] === t), S = raw.filter(l => l[0] === t); if (!P.length || !S.length) continue
    const u = dir(t.p, false), w = dir(t.p, true); if (!P.some(l => Math.abs(turnOf(dir(l[0].p, true), u)) > 0.35) && !S.some(l => Math.abs(turnOf(w, dir(l[1].p, false))) > 0.35)) continue
    raw = raw.filter(l => l[0] !== t && l[1] !== t); t.gone = true; for (const [a] of P) for (const [, b] of S) if (a !== b && !raw.some(l => l[0] === a && l[1] === b)) raw.push([a, b])
  }
  // ---- links; a lane that is met half way is cut there, and so is one that needs room for the turn
  const links = []
  for (const [a, b] of raw) {
    const A = a.p.at(-1), B = b.p[0], dx = B[0] - A[0], dy = B[1] - A[1], gap = H(dx, dy), u = dir(a.p, true), w = dir(b.p, false), th = Math.abs(turnOf(u, w)); let ca = a.len, cb = 0; a.out = b.in = true
    if (gap > 8) {
      const q = near(b.p, A[0], A[1]), r = near(a.p, B[0], B[1])
      if (q.d < 5 && q.s > 5 && q.s < b.len - 5 && q.dx * u[0] + q.dy * u[1] > 0.5) cb = cutAt(b, Math.min(b.len - 3, q.s + q.d * 6))
      else if (r.d < 5 && r.s > 5 && r.s < a.len - 5 && r.dx * w[0] + r.dy * w[1] > 0.5) ca = cutAt(a, Math.max(3, r.s - r.d * 6))
      else if (gap > 90) { dropped++; continue }
    }
    if (ca === a.len && cb === 0 && th > 0.5 && th < 2.6) {
      const X = u[0] * w[1] - u[1] * w[0], room = Math.min(12, 6.5 * Math.tan(th / 2)), ta = room - (dx * w[1] - dy * w[0]) / X, tb = room - (dy * u[0] - dx * u[1]) / X // metres missing before and after the corner
      if (tb > 1 && tb < 45 && tb < b.len * 0.6) cb = cutAt(b, tb); if (ta > 1 && ta < 45 && ta < a.len * 0.6 && !(a.src.light >= 0)) ca = cutAt(a, a.len - ta)
    }
    links.push([a, ca, b, cb])
  }
  for (const l of lanes) if (l) { const c = [0, ...l.cuts.sort((x, y) => x - y), l.len]; l.parts = l.gone ? [] : c.slice(1).map((e, i) => ({ a: c[i], b: e, p: part(l.p, c[i], e), next: [], prev: [], light: e === l.len && l.src.light >= 0 ? l.src.light : -1, road: l.src.road ?? -1 })); l.parts.forEach((q, i) => { const n = l.parts[i + 1]; if (n) { q.next.push(n); n.prev.push(q) } }) }
  for (const [a, ca, b, cb] of links) { const p = a.parts.find(q => q.b === ca), n = b.parts.find(q => q.a === cb); if (p !== n && !p.next.includes(n)) { p.next.push(n); n.prev.push(p) } }
  for (const l of lanes) if (l && !l.gone) { // ends that nobody uses any more because every turn leaves or enters earlier
    while (l.out && l.parts.length > 1 && !l.parts.at(-1).next.length) { const q = l.parts.pop(); for (const o of q.prev) o.next.splice(o.next.indexOf(q), 1) }
    while (l.in && l.parts.length > 1 && !l.parts[0].prev.length) { const q = l.parts.shift(); for (const o of q.next) o.prev.splice(o.prev.indexOf(q), 1) }
  }
  // ---- lanes that simply go on become one
  const all = lanes.flatMap(l => (l ? l.parts : [])), goes = a => { const b = a.next[0]; if (a.next.length !== 1 || a.light >= 0 || b.prev.length !== 1 || b === a) return null; const A = a.p.at(-1), B = b.p[0]; return H(A[0] - B[0], A[1] - B[1]) < 1.5 && Math.abs(turnOf(dir(a.p, true), dir(b.p, false))) < 0.65 ? b : null }
  let chains = []; const used = new Set(), start = a => { if (used.has(a)) return; const c = { p: a.p.slice(), road: a.road, head: a, len: 0 }; used.add(a); let l = total(a.p); for (let b; (b = goes(a)) && !used.has(b) && l < 2500; a = b) { used.add(b); l += total(b.p); const A = c.p.at(-1), B = b.p[0]; c.p.push(...(H(A[0] - B[0], A[1] - B[1]) < 0.3 ? b.p.slice(1) : b.p)) } c.light = a.light; c.to = a.next; c.len = l; chains.push(c); c.head.chain = c }
  for (const a of all) if (!(a.prev.length === 1 && goes(a.prev[0]) === a)) start(a)
  for (const a of all) start(a) // rings, and what the length limit left over
  for (const c of chains) { c.to = c.to.map(b => b.chain).filter(b => b && b !== c); c.t0 = c.t1 = 0 }
  // ---- make room for a curve where two lanes meet at an angle or side by side
  for (const a of chains) for (const b of a.to) {
    const A = a.p.at(-1), B = b.p[0], u = dir(a.p, true), w = dir(b.p, false), dx = B[0] - A[0], dy = B[1] - A[1], on = dx * u[0] + dy * u[1], side = Math.abs(dx * u[1] - dy * u[0]), th = Math.abs(turnOf(u, w)); let t = 0
    if (th < 0.5) t = side > 0.15 || on < -0.3 ? clamp((7 * side - on) / 2, 0, 16) : 0; else if (H(dx, dy) < 4) t = Math.min(10, 7 * Math.tan(Math.min(th, 2.2) / 2))
    if (th >= 0.2 && th < 0.5 && H(dx, dy) < 4) t = Math.max(t, 3)
    a.t1 = Math.max(a.t1, Math.min(t, a.len * 0.3)); b.t0 = Math.max(b.t0, Math.min(t, b.len * 0.3))
  }
  const width = (a, b) => { const S = part(a.p, a.t0, a.len - a.t1), E = part(b.p, b.t0, b.len - b.t1), A = S.at(-1), B = E[0], u = dir(S, true), w = dir(E, false); return H(B[0] - A[0], B[1] - A[1]) < 0.35 && Math.abs(turnOf(u, w)) < 0.22 ? 99 : bend(A, B, u, w)[2] }
  for (let k = 0; k < 5; k++) for (const a of chains) { // still too tight for a car: two metres more, unless there is another way on
    let top = 0, to = null; for (const b of a.to) { const R = width(a, b); if (R > top) { top = R; to = b } if (top > 4.5) break }
    if (to && top < 4.5) { if (a.light < 0) a.t1 = Math.max(a.t1, Math.min(a.t1 + 2, a.len * 0.45)); to.t0 = Math.max(to.t0, Math.min(to.t0 + 2, to.len * 0.45)) }
  }
  // ---- turns that fold back over their own lane are errors of the map: close them, and the lanes that lead nowhere else
  // Where another lane runs beside it the lane stays open without a way on: the cars change over before it ends.
  const beside = a => { if (a.len < 80) return false; const [q, e] = part(a.p, a.len - 50, a.len - 45), l = H(e[0] - q[0], e[1] - q[1]); return chains.some(c => { if (c === a || c.shut || c.len < 80) return false; const n = near(c.p, q[0], q[1]); return n.d > 2.6 && n.d < 4.6 && (n.dx * (e[0] - q[0]) + n.dy * (e[1] - q[1])) / l > 0.98 && (c.to.length || c.len - n.s > 70) }) }
  for (const a of chains) { const t = a.to.filter(b => width(a, b) > 2.3); dropped += a.to.length - t.length; if (a.to.length && !t.length) a.shut = !beside(a); a.to = t }
  for (let go = true; go;) { go = false; for (const a of chains) if (!a.shut && a.to.some(b => b.shut)) { a.to = a.to.filter(b => !b.shut); if (!a.to.length && !beside(a)) go = a.shut = true } }
  const shut = chains.filter(c => c.shut); chains = chains.filter(c => !c.shut)
  const segs = chains.map((c, i) => { c.i = i; const l = total(c.p); return { p: round(c.t0 || c.t1 ? part(c.p, c.t0, l - c.t1) : c.p), light: c.light, road: c.road, built: false, to: [] } })
  for (const c of chains) {
    const S = segs[c.i], made = []; let best = -1
    for (const b of c.to) {
      const E = segs[b.i], A = S.p.at(-1), B = E.p[0], u = dir(S.p, true), w = dir(E.p, false), dx = B[0] - A[0], dy = B[1] - A[1], g = H(dx, dy), th = turnOf(u, w)
      if (g < 0.35 && Math.abs(th) < 0.22) { S.to.push(b.i); best = 99; continue }
      const [ha, hb, R] = bend(A, B, u, w)
      best = Math.max(best, R); made.push([b, A, B, u, w, ha, hb, R])
    }
    for (const [b, A, B, u, w, ha, hb, R] of made) {
      if (R < 3.6 && best > R) { dropped++; continue } // no car can turn like that, and there is another way on
      const p = []; for (let k = 0; k <= 32; k++) { const t = k / 32, q = 1 - t, b0 = q * q * q, b1 = 3 * q * q * t, b2 = 3 * q * t * t, b3 = t * t * t; p.push([b0 * A[0] + b1 * (A[0] + u[0] * ha) + b2 * (B[0] - w[0] * hb) + b3 * B[0], b0 * A[1] + b1 * (A[1] + u[1] * ha) + b2 * (B[1] - w[1] * hb) + b3 * B[1], A[2] + (B[2] - A[2]) * t * t * (3 - 2 * t), Math.min(A[3], B[3]), t < 0.5 ? A[4] : B[4]]) }
      S.to.push(segs.length); segs.push({ p: even(p, 0.5), light: -1, road: S.road, built: true, to: [b.i] })
    }
  }
  // ---- into flat arrays
  const n = segs.length, off = new Int32Array(n + 1), len = new Float64Array(n), hs = new Float64Array(n), light = new Int32Array(n), turn = new Float64Array(n), rank = new Float64Array(n); segs.forEach((s, i) => { off[i + 1] = off[i] + s.p.length; light[i] = s.light })
  const M = off[n], X = new Float64Array(M), Y = new Float64Array(M), Z = new Float32Array(M), TX = new Float32Array(M), TY = new Float32Array(M), VP = new Float32Array(M), LY = new Int8Array(M), G = new Int32Array(M), hasZ = (L.lanes || []).some(l => l.z)
  segs.forEach((s, g) => {
    const o = off[g], m = s.p.length; len[g] = total(s.p); hs[g] = len[g] / (m - 1)
    s.p.forEach((q, i) => { X[o + i] = q[0]; Y[o + i] = q[1]; Z[o + i] = q[2]; LY[o + i] = q[4]; G[o + i] = g; const a = s.p[Math.max(0, i - 1)], b = s.p[Math.min(m - 1, i + 1)], l = H(b[0] - a[0], b[1] - a[1]); TX[o + i] = (b[0] - a[0]) / l; TY[o + i] = (b[1] - a[1]) / l })
    let sum = 0; for (let i = 0; i < m; i++) { const a = o + Math.max(0, i - 2), b = o + Math.min(m - 1, i + 2), t = turnOf([TX[a], TY[a]], [TX[b], TY[b]]), k = Math.abs(t) / ((b - a) * hs[g]); VP[o + i] = Math.min(s.p[i][3], Math.sqrt(2.8 / Math.max(k, 1e-5))); if (i && i * hs[g] < 45) sum += turnOf([TX[o + i - 1], TY[o + i - 1]], [TX[o + i], TY[o + i]]) }
    turn[g] = sum; const t = Math.abs(sum); rank[g] = s.p[0][3] * 3.6 - (t > 2.4 ? 70 : t > 0.6 ? (sum > 0 ? 45 : 30) : 0) // who gives way: turning, then the slower road
  })
  segs.forEach((s, a) => { for (const b of s.to) { const i = off[a + 1] - 1, j = off[b], k = Math.sqrt(8 / Math.max(1e-5, Math.abs(turnOf([TX[i], TY[i]], [TX[j], TY[j]])))); VP[i] = Math.min(VP[i], k); VP[j] = Math.min(VP[j], k) } }) // a small kink between two lanes is a bend too
  for (let g = 0; g < n; g++) for (let i = off[g + 1] - 2; i >= off[g]; i--) VP[i] = Math.min(VP[i], Math.sqrt(VP[i + 1] ** 2 + 2 * SOFT * hs[g])) // slow down in time
  const succ = segs.map(s => s.to), like = succ.map(t => t.map(b => { const a = Math.abs(turn[b]); return (a > 2.4 ? 0.35 : a > 0.6 ? (turn[b] > 0 ? 1.1 : 1.4) : 4) * (succ[b].length || len[b] > 150 ? 1 : 0.25) }))
  // ---- which lanes touch, and which run side by side
  const C = 4.7, size = 1 << Math.ceil(Math.log2(M * 2 + 2)), head = new Int32Array(size + 1), slot = new Int32Array(M), key = (cx, cy) => (Math.imul(cx, 73856093) ^ Math.imul(cy, 19349663)) & (size - 1)
  for (let i = 0; i < M; i++) head[key(Math.floor(X[i] / C), Math.floor(Y[i] / C)) + 1]++; for (let i = 0; i < size; i++) head[i + 1] += head[i]
  const fill = head.slice(); for (let i = 0; i < M; i++) slot[fill[key(Math.floor(X[i] / C), Math.floor(Y[i] / C))]++] = i
  const shareEnd = (a, b) => succ[a].some(x => succ[b].includes(x)), pre = succ.map(() => []); succ.forEach((t, a) => t.forEach(b => pre[b].push(a))); const shareStart = (a, b) => pre[a].some(x => pre[b].includes(x))
  const noff = new Int32Array(n + 1); for (let g = 0; g < n; g++) noff[g + 1] = noff[g] + Math.floor((off[g + 1] - off[g] - 1) / EVERY) + 1
  const nb = [new Int32Array(noff[n]).fill(-1), new Int32Array(noff[n]).fill(-1)], ns = [new Float32Array(noff[n]), new Float32Array(noff[n])], hits = new Map() // 0 left, 1 right
  for (let i = 0; i < M; i++) {
    const a = G[i], cx = Math.floor(X[i] / C), cy = Math.floor(Y[i] / C), k = i - off[a], coarse = !segs[a].built && k % EVERY === 0 ? noff[a] + k / EVERY : -1; let bl = 1.2, br = 1.2
    for (let u = -1; u < 2; u++) for (let w = -1; w < 2; w++) { const h = key(cx + u, cy + w); for (let e = head[h]; e < head[h + 1]; e++) {
      const j = slot[e], b = G[j]; if (b === a) continue; const dx = X[j] - X[i], dy = Y[j] - Y[i], d = dx * dx + dy * dy; if (d > 22) continue
      const level = hasZ ? Math.abs(Z[i] - Z[j]) < 3.2 : LY[i] === LY[j]
      if (b > a && d < TOUCH * TOUCH && (level || shareEnd(a, b) || shareStart(a, b))) { const id = a * n + b; let l = hits.get(id); if (!l) hits.set(id, (l = [])); l.push([k * hs[a], (j - off[b]) * hs[b], Math.sqrt(d)]) }
      if (coarse >= 0 && level && !segs[b].built && TX[i] * TX[j] + TY[i] * TY[j] > 0.98) { const on = Math.abs(dx * TX[i] + dy * TY[i]), side = TX[i] * dy - TY[i] * dx, q = Math.abs(side); if (q > 2.6 && q < 4.6 && on < (side > 0 ? bl : br)) { if (side > 0) bl = on; else br = on; const r = side > 0 ? 0 : 1; nb[r][coarse] = b; ns[r][coarse] = (j - off[b]) * hs[b] } }
    } }
  }
  const conf = succ.map(() => [])
  for (const [id, l] of hits) {
    const a = Math.floor(id / n), b = id % n; l.sort((p, q) => p[0] - q[0]); const near2 = succ[a].includes(b) || succ[b].includes(a) || succ[a].some(c => len[c] < 7 && succ[c].includes(b)) || succ[b].some(c => len[c] < 7 && succ[c].includes(a))
    for (let i = 0; i < l.length;) {
      let j = i, b0 = 1e9, b1 = -1, m = 1e9; do { b0 = Math.min(b0, l[j][1]); b1 = Math.max(b1, l[j][1]); m = Math.min(m, l[j][2]); j++ } while (j < l.length && l[j][0] - l[j - 1][0] < 8)
      let a0 = l[i][0], a1 = l[j - 1][0]; i = j; const ea = a1 > len[a] - 1.6, eb = b1 > len[b] - 1.6, sa = a0 < 1.6, sb = b0 < 1.6
      if (near2 && ((ea && sb) || (eb && sa))) continue // one after the other
      const kind = ea && eb && (shareEnd(a, b) || m < 1) ? JOIN : sa && sb && (shareStart(a, b) || H(X[off[a]] - X[off[b]], Y[off[a]] - Y[off[b]]) < 1) ? FORK : CROSS; if (kind === CROSS && m > 2.2) continue // side by side, never in the way
      const e = 0.8; a0 -= e; b0 -= e; if (kind === JOIN) { a1 = len[a]; b1 = len[b] } else { a1 += e; b1 += e } const d = rank[a] - rank[b], pr = Math.abs(d) < 5 ? 0 : Math.sign(d)
      conf[a].push({ kind, s0: a0, s1: a1, o: b, o0: b0, o1: b1, pr }); conf[b].push({ kind, s0: b0, s1: b1, o: a, o0: a0, o1: a1, pr: -pr })
    }
  }
  for (const c of conf) c.sort((p, q) => p.s0 - q.s0)
  // ---- where to stand at a red light: a metre before the end, or earlier when another way passes over that place
  const stop = Float64Array.from(len, l => l - 1); for (let g = 0; g < n; g++) if (light[g] >= 0) for (let e = conf[g].length - 1; e >= 0; e--) { const c = conf[g][e]; if (c.kind !== FORK && c.s1 > stop[g] - 0.5 && c.s0 > 1.5 && c.s0 > len[g] - 16) stop[g] = Math.min(stop[g], c.s0 - 0.7) }
  // ---- a lane that ends beside one that goes on: change over in time
  const fin = Float64Array.from(len); for (let g = 0; g < n; g++) if (!succ[g].length) for (let e = conf[g].length - 1; e >= 0; e--) { const c = conf[g][e]; if (c.s1 > fin[g] - 45 && c.s0 > 50) fin[g] = Math.min(fin[g], c.s0 - 1) } // not in the middle of a crossing
  const drop = succ.map((t, g) => { if (t.length || segs[g].built) return false; const e = noff[g] + Math.min(noff[g + 1] - noff[g] - 1, Math.floor(fin[g] / hs[g] / EVERY)); for (let r = 0; r < 2; r++) for (let k = e; k > Math.max(noff[g] - 1, e - 9); k--) if (nb[r][k] >= 0 && (succ[nb[r][k]].length || len[nb[r][k]] - ns[r][k] > 60)) return true; return false })
  // ---- where a car may appear: every 15 m, away from places where lanes touch. Weight = cars per lane by road class, 0..1
  const sp = []; for (let g = 0; g < n; g++) { if (segs[g].built) continue; for (let s = 9; s < len[g] - 14; s += 15) { if (conf[g].some(c => s > c.s0 - 14 && s < c.s1 + 8) || (!succ[g].length && fin[g] - s < 60)) continue; const i = off[g] + Math.round(s / hs[g]), v = segs[g].p[i - off[g]][3] * 3.6; sp.push([X[i], Y[i], g, s, v >= 90 ? 0.8 : v >= 60 ? 1 : v >= 45 ? 0.6 : 0.2]) } }
  return { n, off, len, hs, light, turn, X, Y, Z, TX, TY, VP, LY, G, succ, like, conf, nb, ns, noff, drop, stop, fin, sp, segs, head, slot, key, C, hasZ, dropped, shut: shut.map(c => [...c.p.at(-1).slice(0, 2), c.len]) }
}

// ================================================================ where a long vehicle can go
/** For every lane and each way on from it: 1 when a body of this size gets through without swinging into a lane beside it, and can go on from there. Buses also need two lanes per direction. */
function room(N, K) {
  const { n, off, len, hs, X, Y, Z, TX, TY, LY, G, succ, conf, nb, noff, segs, head, slot, key, C, drop } = N, reach = K.w / 2 + 1.12, pre = succ.map(() => []); succ.forEach((t, a) => t.forEach(b => pre[b].push(a)))
  const hasZ = Z.some(z => z !== 0), known = (l, o, s) => l.some(p => conf[p].some(c => c.o === o && s > c.o0 - 1.35 && s < c.o1 + 1.35)) // the rules of the crossing look after that place
  const free = (g, b) => {
    const way = [g]; for (let l = len[g], c = b; c >= 0 && way.length < 6; c = succ[c][0] ?? -1) { way.push(c); l += len[c]; if (l > len[g] + K.fr + 2) break }
    const all = [...pre[g], ...way], at = s => { let k = 0; while (k + 1 < way.length && s > len[way[k]]) s -= len[way[k++]]; return off[way[k]] + Math.max(0, Math.min(off[way[k] + 1] - off[way[k]] - 1, Math.round(s / hs[way[k]]))) }
    for (let s = 0; s <= len[g]; s += 1) {
      const i = at(s), j = at(s + K.wb), e = at(s + K.fr), q = at(s - K.rr); if (Math.abs(TX[q] * TY[e] - TY[q] * TX[e]) < 0.05 && Math.abs(TX[i] * TY[j] - TY[i] * TX[j]) < 0.05) continue // straight
      const dx = X[j] - X[i], dy = Y[j] - Y[i], l = H(dx, dy) || 1, c = dx / l, w = dy / l
      for (let t = -K.rr; t < K.fr + 1.1; t += 2.2) { const px = X[i] + c * t, py = Y[i] + w * t, cx = Math.floor(px / C), cy = Math.floor(py / C); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) { const h = key(cx + u, cy + v); for (let m = head[h]; m < head[h + 1]; m++) {
        const o = slot[m], x = X[o] - X[i], y = Y[o] - Y[i], on = x * c + y * w, a = G[o]; if (on < -K.rr - 0.3 || on > K.fr + 0.3 || Math.abs(y * c - x * w) > reach || all.includes(a) || (hasZ ? Math.abs(Z[o] - Z[i]) > 3.2 : LY[o] !== LY[i])) continue
        if (!known(all, a, (o - off[a]) * hs[a])) return false
      } } }
    }
    return true
  }
  const wide = g => { if (segs[g].built || len[g] < 40) return true; let k = 0; for (let e = noff[g]; e < noff[g + 1]; e++) if (nb[0][e] >= 0 || nb[1][e] >= 0) k++; return k > (noff[g + 1] - noff[g]) / 2 }
  const ok = succ.map((t, g) => (!K.slow || wide(g)) && (t.length > 0 || (!drop[g] && free(g, -1)))), go = succ.map((t, g) => t.map(b => (ok[g] && ok[b] && Math.abs(N.turn[b]) < 2.4 && free(g, b) ? 1 : 0)))
  for (let more = true; more;) { more = false; for (let g = 0; g < n; g++) if (ok[g] && succ[g].length) { let any = false; for (let k = 0; k < go[g].length; k++) if (go[g][k]) { if (ok[succ[g][k]]) any = true; else go[g][k] = 0 } if (!any) { ok[g] = false; more = true } } }
  return { ok, go }
}

// ================================================================ traffic lights
const AMBER = 3.4, ALLRED = 2
function buildLights(L, N) {
  const by = new Map(), S = (L.lights || []).map(() => null); (L.lights || []).forEach((l, i) => { const c = l.cross ?? i; if (!by.has(c)) by.set(c, []); by.get(c).push(i) }); let q = 0
  // ways[i]: the lanes a car uses in the 60 m behind lamp i. Phases whose ways never touch may be green together, otherwise a big junction with 12 phases keeps people waiting for four minutes.
  const ways = S.map(() => new Set()); for (let g = 0; g < N.n; g++) if (N.light[g] >= 0 && ways[N.light[g]]) { const go = (b, d) => { ways[N.light[g]].add(b); if (N.light[b] < 0 && d + N.len[b] < 60) for (const c of N.succ[b]) go(c, d + N.len[b]) }; for (const b of N.succ[g]) go(b, 0) }
  const clash = (i, j) => { for (const g of ways[i]) if (ways[j].has(g) || N.conf[g].some(c => c.kind !== FORK && ways[j].has(c.o))) return true; return false }
  for (const ids of by.values()) {
    const all = [...new Set(ids.map(i => L.lights[i].phase ?? 0))].sort((a, b) => a - b), of = p => ids.filter(i => (L.lights[i].phase ?? 0) === p), ph = []
    for (const p of all) { const g = all.length > 2 && ph.find(g => g.every(q => !of(p).some(i => of(q).some(j => clash(i, j))))); if (g) g.push(p); else ph.push([p]) }
    const green = ph.length > 5 ? 11 : ph.length > 3 ? 15 : ph.length > 2 ? 18 : 22, slot = green + AMBER + ALLRED, cycle = ph.length > 1 ? slot * ph.length : slot + 14; for (const i of ids) S[i] = { green, cycle, start: ph.findIndex(g => g.includes(L.lights[i].phase ?? 0)) * slot - ((q * 17) % cycle) }; q++
  }
  const out = new Uint8Array(S.length), left = new Float32Array(S.length) // and how long an amber still lasts
  return { out, left, at(t) { for (let i = 0; i < out.length; i++) { const s = S[i], u = (((t - s.start) % s.cycle) + s.cycle) % s.cycle; left[i] = s.green + AMBER - u; out[i] = u < s.green ? 2 : u < s.green + AMBER ? 1 : 0 } return out } }
}

// ================================================================ who drives what
const PLAIN = [['sedan', 4.7, 1.82, 1.45], ['suv', 4.9, 1.95, 1.85], ['pickup', 5.2, 1.85, 1.75], ['taxi', 4.8, 1.82, 1.48], ['truck', 6.4, 2.2, 2.7], ['bus', 11.5, 2.5, 3.1]].map(([id, l, w, h]) => ({ id, kind: id, dims: [l, w, h], wheels: { front: l * 0.29, rear: -l * 0.29 } }))
const WHITE = [0xf2f2ee, 0xf2f2ee, 0xf2f2ee, 0xf2f2ee, 0xc9ccce, 0xc9ccce, 0x8b9094, 0x8b9094, 0x1c1d20, 0x1c1d20, 0xb9ab90, 0x2f4a6b, 0x7a2224] // guess from street photos: mostly white, then silver, grey, black
const PART = { bus: 1 / 25, truck: 1 / 20, taxi: 1 / 12 } // of all cars, whatever else is in the list
const hex = h => (typeof h === 'number' ? h : parseInt(String(h).replace('#', ''), 16) || 0), pale = h => { const v = hex(h), r = v >> 16, g = (v >> 8) & 255, b = v & 255; return Math.min(r, g, b) > 165 && Math.max(r, g, b) - Math.min(r, g, b) < 40 } // white or silver
function kinds(cars) {
  return (cars?.length ? cars : PLAIN).filter(c => !/police|patrol|ambul|شرطة|مرور/.test(`${c.id} ${c.kind || ''}`.toLowerCase()) && c.traffic !== 0).map(c => { // patrols belong to js/police.js
    const t = `${c.id} ${c.kind || ''}`.toLowerCase(), k = /bus/.test(t) ? 'bus' : /truck|lorry|dyna|box|tank/.test(t) ? 'truck' : /taxi/.test(t) ? 'taxi' : /sport|coupe|super|muscle/.test(t) ? 'sport' : /pick|shas|hilux|cab/.test(t) ? 'pickup' : /suv|wagon|cruiser|4x4|jeep/.test(t) ? 'suv' : /van/.test(t) ? 'van' : 'sedan'
    const [l, w] = c.dims || [4.7, 1.85], a = Math.abs(+c.wheels?.front || l * 0.29), b = Math.abs(+c.wheels?.rear || l * 0.29), big = k === 'bus' || k === 'truck', cx = c.box?.[0] || 0 // cx: middle of the body, seen from the origin
    const lum = h => { const v = hex(h), r = v >> 16, g = (v >> 8) & 255, u = v & 255; return Math.max(r, g, u) - Math.min(r, g, u) > 60 ? 0.5 : Math.min(r, g, u) > 200 ? 6 : 1.8 }
    const green = h => { const v = hex(h); return ((v >> 8) & 255) > 1.25 * Math.max(v >> 16, v & 255) } // the new Riyadh taxis are green, the older ones white
    const paints = c.paints?.length ? c.paints.map(p => (Array.isArray(p) ? p[1] : p)) : big || k === 'taxi' ? [0xf2f2ee] : WHITE, pw = c.paints?.length ? paints.map(h => (k === 'taxi' ? (lum(h) > 5 ? 1 : green(h) ? 0.4 : 0.0001) : lum(h))) : paints.map(() => 1)
    const who = Object.keys(DRIVERS).map(id => [id, DRIVERS[id].cars[k] || 0]).filter(d => d[1] > 0)
    return { id: c.id, k, l, w, pt: pw.reduce((s, q) => s + q, 0), wb: a + b, rr: l / 2 - cx - b, fr: l / 2 + cx + b, rear: b, cx, big, slow: k === 'bus', paints, pw, pale: paints.filter(pale), who, wt: who.reduce((s, d) => s + d[1], 0), share: c.traffic ?? { sedan: 30, suv: 26, pickup: 15, taxi: 10, truck: 6, bus: 4, van: 6, sport: 3 }[k], part: c.traffic === undefined ? PART[k] || 0 : 0, cap: k === 'bus' ? 21 : k === 'truck' ? 23 : 60, go: null }
  })
}

const NR = 12, WORST = 8.5, FOOT = 11 // hardest braking of everybody, and of the impatient one while he sits close: his foot is on the pedal already (m/s2, dry road)
class Car {
  constructor() {
    this.id = 0; this.x = this.y = this.z = this.yaw = this.pitch = this.v = 0.5; this.car = ''; this.color = 0; this.brake = 0.5; this.signal = 0; this.horn = false; this.layer = 0; this.free = false
    this.who = ''; this.beam = this.hazard = 0; this.say = ''
    this.K = null; this.rt = new Int32Array(NR); this.ro = new Float64Array(NR); this.n = 0; this.odo = this.a = this.want = 0.5 // route: lanes ahead, and the reading of the distance counter where each begins
    this.ps = -1; this.po = 0.5; this.fs = -1; this.fo = this.c0 = this.cl = 0.5; this.cs = this.side = 0 // lane just left; lane change: from, its counter, start, length, still in the old lane, side
    this.gr = this.g0 = this.gp = 0.5; this.mk = 0; this.hp = this.sd = 0.5; this.red = false // right of way up to here, has to wait here (1e9 = nowhere)
    this.lf = this.lr = this.ls = this.lt = 0.5 // sideways: front axle, rear axle, slope, target
    this.s0 = this.T = this.am = this.b = this.sf = this.on = this.re = this.go = this.wait = this.jam = this.tc = this.th = this.block = this.age = this.cr = 0.5; this.polite = false
    this.l = this.w = this.wb = this.fr = this.rr = this.rear = this.cx = 0.5
    // the driver: number of the type, mood (0 = just driving), its time, pause, own gap and standing distance, how much closer he may be for a moment, lane he loves, pressed from behind for so long
    this.D = null; this.md = 0; this.mt = this.cd = this.T0 = this.S0 = this.B0 = this.rx = this.lb = this.lc = this.eg = this.hr = 0.5; this.push = this.pt = this.yl = 0.5; this.sy = 0
    this.tg = null; this.ti = 0; this.gone = this.wp = this.wh = this.wg = this.nf = this.ft = this.hz = 0.5; this.gu = this.tw = 0.5; this.fb = 0; this.hk = this.li = this.hunt = this.over = this.off = this.home = false; this.dist = 0; this.wt = 0; this.xl = this.xb = -1; this.sp = this.sq = 0.5
  }
}

export function createTraffic(L, { cars, seed = 1, max = 60, density = 1 } = {}) {
  const N = buildNet(L), { off, len, hs, X, Y, Z, TX, TY, VP, LY, succ, like, conf, nb, ns, noff, turn, drop, stop, fin, light, sp } = N, rnd = rng(seed), KS = kinds(cars), lamps = buildLights(L, N), lamp = lamps.out, left = lamps.left, users = succ.map(() => []), list = [], pool = []
  let share = 0; const Q = new Float64Array(8), R = new Float64Array(8), OB = new Float64Array(40 * 8), OH = new Float64Array(40), clock = new Float64Array(12), W0 = sp.map(p => p[4] * busy(p))
  const SX = Float64Array.from(sp, p => p[0]), SY = Float64Array.from(sp, p => p[1]), SG = Int32Array.from(sp, p => p[2]), SS = Float64Array.from(sp, p => p[3]), SW = Float64Array.from(W0), top = Math.max(1, ...new Set(W0)), most = Math.round(max * density)
  for (const K of KS) if (K.big) K.go = room(N, K)
  for (const K of KS) if (K.slow) { let all = 0, may = 0; K.go.ok.forEach((o, g) => { all += N.len[g]; if (o) may += N.len[g] }); if (may > all * 0.05 && may < all * 0.2) { K.share *= 1.4; if (K.part) K.part *= 1.4 } } // few roads are fit for a bus: more of them there
  for (const K of KS) if (!K.part) share += K.share
  const HOT = KS.find(k => k.id === PRESS.car) || KS.find(k => k.id === 'sedan') || KS.find(k => k.k === 'sedan') || null // what the impatient one drives
  const ME = { id: -7, x: 0, y: 1e9, z: 0, yaw: 0, l: 4.7, w: 1.9, cx: 0, v: 0, g: -1, s: 0, off: 0, acc: 0, a: 0, sd: 0, still: 0 }, ML = new Int32Array(24), MO = new Float64Array(24), SC = new Float64Array(6), rel = new Float64Array(2), SI = new Float64Array(12 * 8), EX = exits() // the player as the others see it: lane, place in it, metres beside its middle, speed along it, braking
  let hood = [], next = [] // spawn places within reach of the player, collected by the running count: picking from the whole city would hardly ever hit one
  let ids = 0, obs = 0, scan = 0, stuck = 0, spawned = 0, front = null, rear = null, sirens = 0, busyNow = 0, onMe = 0, due = -1, quiet = 0, mn = 0, hunter = null, hid = 0, since = 0 // hunter: the impatient one who is on his way to the player
  // clock: 0 time, 1 sum of weights being counted, 2 wanted cars, 3 spawn pause, 4..5 last player place, 6 horn pause
  const stats = { presses: 0, passes: 0, thanks: 0, gives: 0, onPlayer: 0, exits: 0, missed: 0, stops: 0 }
  const VMAX = Float64Array.from(N.segs, s => s.p[0][3]), between = (a, b) => a + (b - a) * rnd(), pick = r => between(r[0], r[1])
  const cell = (g, s) => noff[g] + Math.max(0, Math.min(noff[g + 1] - noff[g] - 1, Math.round(s / hs[g] / EVERY))), speedAt = (g, s) => VP[off[g] + Math.max(0, Math.min(off[g + 1] - off[g] - 1, Math.round(s / hs[g])))]

  // ---- more cars where the real road is full: before exits, after ramps, before the road dives into the underpass, around KAFD (how much more: guess)
  function busy([x, y, g, s]) {
    let w = 1; const v = N.segs[g].p[0][3] * 3.6, end = len[g] - s; if (v >= 70) { if (succ[g].length > 1 && end < 260) w *= 1.35; if (conf[g].some(c => c.kind === JOIN && s > c.s0 - 160 && s < c.s1 + 90)) w *= 1.2 }
    if (LY[off[g] + Math.round(s / hs[g])] === 0) for (let h = g, q = s, d = 0, k = 0; k < 4 && h >= 0 && d < 300; k++) { let dive = false; for (let i = Math.round(q / hs[h]); i < off[h + 1] - off[h] && d < 300; i += 20, d += 20 * hs[h]) if (LY[off[h] + i] < 0) { dive = true; break } if (dive) { w *= 1.35; break } h = succ[h][0] ?? -1; q = 0 }
    if ((L.places || []).some(p => /KAFD|King Abdullah Financial/i.test(p.en || '') && H(p.x - x, p.y - y) < 900)) w *= 1.35; return w
  }
  /** the way out to the right at the end of each fast lane, -1 where there is none */
  function exits() {
    return succ.map((S, g) => {
      if (S.length < 2 || N.segs[g].built || VP[off[g + 1] - 1] < 11 || len[g] < 40) return -1; const e = off[g + 1] - 1; let lo = 1e9, hi = -1e9, best = -1
      for (const b of S) { let h = b, d = 45; while (d > len[h] && succ[h].length) { d -= len[h]; h = succ[h][0] } const i = off[h] + Math.min(off[h + 1] - off[h] - 1, Math.round(d / hs[h])), side = TX[e] * (Y[i] - Y[e]) - TY[e] * (X[i] - X[e]); if (side < lo) { lo = side; best = b } hi = Math.max(hi, side) }
      return hi - lo > 2.4 ? best : -1
    })
  }

  // ---- geometry: a point of lane g at s, and of a car's own path at counter reading o -> Q = x, y, height, tangent
  function pt(g, s) { const o = off[g], m = off[g + 1] - o, q = s / hs[g]; let i = q | 0; if (q < 0) i = 0; else if (i > m - 2) i = m - 2; const f = q - i, k = o + i, e = f < 0 ? 0 : f > 1 ? 1 : f; Q[0] = X[k] + (X[k + 1] - X[k]) * f; Q[1] = Y[k] + (Y[k + 1] - Y[k]) * f; Q[2] = Z[k] + (Z[k + 1] - Z[k]) * e; Q[3] = TX[k] + (TX[k + 1] - TX[k]) * e; Q[4] = TY[k] + (TY[k + 1] - TY[k]) * e }
  function at(V, o) {
    let k = 0; while (k + 1 < V.n && o >= V.ro[k + 1]) k++; pt(V.rt[k], o - V.ro[k]); if (V.fs < 0) return
    let t = (o - V.c0) / V.cl; if (t >= 1) return; t = t < 0 ? 0 : t * t * t * (t * (t * 6 - 15) + 10); const x = Q[0], y = Q[1], z = Q[2], u = Q[3], w = Q[4]; pt(V.fs, o - V.fo); Q[0] += (x - Q[0]) * t; Q[1] += (y - Q[1]) * t; Q[2] += (z - Q[2]) * t; Q[3] += (u - Q[3]) * t; Q[4] += (w - Q[4]) * t
  }
  function pose(V) { // both axles stand on the path, so the heading turns like a real car's
    at(V, V.odo); const rx = Q[0] - Q[4] * V.lr, ry = Q[1] + Q[3] * V.lr, rz = Q[2]; at(V, V.odo + V.wb); const dx = Q[0] - Q[4] * V.lf - rx, dy = Q[1] + Q[3] * V.lf - ry, l = H(dx, dy) || 1
    V.yaw = Math.atan2(dy, dx); V.x = rx + (dx / l) * V.rear; V.z = -(ry + (dy / l) * V.rear); V.y = rz + (Q[2] - rz) * (V.rear / V.wb); V.pitch = Math.atan2(Q[2] - rz, V.wb); V.layer = LY[off[V.rt[0]] + Math.min(off[V.rt[0] + 1] - off[V.rt[0]] - 1, Math.max(0, ((V.odo - V.ro[0]) / hs[V.rt[0]]) | 0))]
  }
  /** where the middle of W is, seen from the middle of V: rel = metres ahead, metres to the left */
  function seen(V, W) { const c = Math.cos(V.yaw), s = Math.sin(V.yaw), dx = W.x + Math.cos(W.yaw) * W.cx - V.x - c * V.cx, dy = Math.sin(W.yaw) * W.cx - W.z - s * V.cx + V.z; rel[0] = dx * c + dy * s; rel[1] = dy * c - dx * s }
  /** the lane the player drives in */
  function find(P) {
    ME.g = -1; const x = OB[0], y = OB[1], c = OB[2], s = OB[3], cx = Math.floor(x / N.C), cy = Math.floor(y / N.C); let b = -1, bd = 4.8
    for (let u = -1; u < 2; u++) for (let w = -1; w < 2; w++) { const h = N.key(cx + u, cy + w); for (let e = N.head[h]; e < N.head[h + 1]; e++) { const j = N.slot[e], d = (X[j] - x) ** 2 + (Y[j] - y) ** 2; if (d < bd && TX[j] * c + TY[j] * s > 0.85 && (OH[0] > 1e8 || (N.hasZ ? Math.abs(Z[j] - OH[0]) < 3 : P.layer === undefined || LY[j] === P.layer))) { bd = d; b = j } } }
    if (b < 0) return; const g = N.G[b], dx = x - X[b], dy = y - Y[b]; ME.g = g; ME.s = (b - off[g]) * hs[g] + dx * TX[b] + dy * TY[b]; ME.off = TX[b] * dy - TY[b] * dx
  }
  /** where the player may go next: the lanes ahead of him and how far each one begins from his middle. Not past a red light he can stop at. Once he stands for a moment he is only something in the way, and nobody waits for him to move */
  function ways(dt) {
    ME.a = ME.acc; ME.sd = (ME.v * ME.v) / 8; ME.still = ME.v < 0.5 ? ME.still + dt : 0; mn = 0; if (ME.g < 0 || ME.still > 1.5) return; const far = 25 + ME.v * 6; ML[0] = ME.g; MO[0] = -ME.s; mn = 1
    for (let i = 0; i < mn; i++) { const g = ML[i], e = MO[i] + len[g], S = succ[g]; if (e > far || (light[g] >= 0 && lamp[light[g]] < 2 && e > 0 && (ME.v * ME.v) / (2 * Math.max(0.3, e - ME.l / 2)) < 4)) continue; for (let k = 0; k < S.length && mn < 24; k++) { let j = 0; while (j < mn && ML[j] !== S[k]) j++; if (j === mn) { ML[mn] = S[k]; MO[mn++] = e } } }
  }
  const mine = g => { for (let i = 0; i < mn; i++) if (ML[i] === g) return MO[i]; return NaN }
  const apart = V => mn > 0 && index(V, ME.g) < 0 && V.ps !== ME.g && V.fs !== ME.g // he is on another way than V
  // ---- who is on or heads for a lane
  const enter = (V, g) => { users[g].push(V) }
  function leave(V, g) { const U = users[g]; for (let i = 0; i < U.length; i++) if (U[i] === V) { U[i] = U[U.length - 1]; U.pop(); return } }
  function base(W, g) { for (let j = 0; j < W.n; j++) if (W.rt[j] === g) return W.ro[j]; return W.ps === g ? W.po : NaN }
  const index = (W, g) => { for (let j = 0; j < W.n; j++) if (W.rt[j] === g) return j; return -1 }
  function extend(V) {
    while (V.n < NR) {
      const g = V.rt[V.n - 1], end = V.ro[V.n - 1] + len[g], S = succ[g]; if ((end - V.odo > 210 && end - V.odo > (V.v * V.v) / 5 + 40) || !S.length) return; const P = like[g], F = V.K.go && V.K.go.ok[g] ? V.K.go.go[g] : null; let s = 0, i = 0; if (S.length > 1) { for (let k = 0; k < S.length; k++) s += F ? P[k] * F[k] : P[k]; s *= rnd(); for (let k = 0; k < S.length; k++) { const p = F ? P[k] * F[k] : P[k]; if (p > 0) { i = k; s -= p; if (s < 0) break } } }
      const b = S[i]; if (b === V.ps) return; for (let k = 0; k < V.n; k++) if (V.rt[k] === b) return // a ring shorter than the view ahead
      V.rt[V.n] = b; V.ro[V.n] = end; V.n++; enter(V, b)
    }
  }
  function forget(V) { for (let k = 0; k < V.n; k++) leave(V, V.rt[k]); if (V.ps >= 0) leave(V, V.ps); if (V.fs >= 0) leave(V, V.fs); V.n = 0; V.ps = V.fs = -1 }

  // ---- how hard to press which pedal
  function idm(V, v0, gap, vl) { // intelligent driver model. rx: right after somebody cut in, a driver puts up with a smaller gap and lets it grow again
    const v = V.v; let r = v / v0; r *= r; const free = v <= v0 ? V.am * (1 - r * r) : Math.max(-3 - Math.max(0, v - v0 - 2) * 0.6, -2 * (v - v0)); if (gap > 400) return free; if (gap < 0.1) return -WORST
    const z = (V.s0 + Math.max(0, v * V.T * V.rx + (v * (v - vl)) / (2 * Math.sqrt(V.am * V.b)))) / gap; return Math.max(V.tg && V.T < 0.1 ? -FOOT : gap < 6 ? -9.5 : -WORST, Math.min(free, V.am * (1 - z * z)))
  }
  function sight(V) { // whoever drives above the limit has to look further: the speed from which every bend ahead can still be made
    const v = V.v, far = (v * v) / 5.2 + 8; let m = 99, k = 0; for (let d = 4; d < far; d += 7) { const o = V.odo + d; while (k + 1 < V.n && o >= V.ro[k + 1]) k++; const g = V.rt[k], q = VP[off[g] + Math.min(off[g + 1] - off[g] - 1, ((o - V.ro[k]) / hs[g]) | 0)], w = q * q + 5.2 * d; if (q < VMAX[g] * 0.97 && w < m * m) m = Math.sqrt(w) } return m * 1.1
  }
  function halt(V, d) { // come to rest d metres ahead
    const v = V.v; if (d < 0.25) return v > 0.05 ? -Math.min(8.5, Math.max(3, (v * v) / (2 * Math.max(d, 0.1)))) : -1; const need = (v * v) / (2 * d); if (need > V.on) return -Math.min(8.5, need * 1.03); return v < 0.4 && d < 1 ? -0.4 : V.am * (1 - need / V.on)
  }
  const lead = (gap, W) => { if (gap < R[0]) { R[0] = gap; R[1] = W.v; R[5] = W.sd; front = W } } // R[5]: how far the car ahead still rolls before it has to stand

  /** V lets W go first where their lanes join: follow it when it is far enough ahead, otherwise ease off so that the gap is there when V gets to the place. gap: between the two, room: metres left before the place. The player beside V who draws away opens the gap by himself */
  function after(V, gap, room, W) {
    if (gap >= room) { if (W === ME && gap < V.s0 && W.v > V.v + 1) return -Math.min(2.5, V.v); lead(gap, W); return 9 } const v = V.v, d = Math.max(room, 0.05), t = (V.s0 + 0.35 * v + d - gap) / Math.max(W.v, 0.5); if (v * t <= d) return 9
    let q = (2 * (d - v * t)) / (t * t); if (v + q * t < 0) q = -(v * v) / (2 * d); if (d < 0.3 && v < 0.5) q = -1; return Math.max(-8.5, q)
  }

  /** V has to give way to W where their lanes join: is the gap good enough to go first? Drivers get bolder while they wait. */
  const slips = (V, d, W, e) => { const n = Math.max(0, W.v - V.v); return d / Math.max(V.v, 3) + 2.4 - Math.min(1.6, V.wait * 0.1) < e / Math.max(W.v, 3) && (n * n) / (2 * Math.max(e, 0.1)) < 2.4 + Math.min(2, V.wait * 0.1) }

  /** Is the player in this crossing, or there before V (on lane g) is through? more: seconds to spare */
  function bars(V, c, g, till, more) {
    if (!apart(V)) return false; const b = mine(c.o), d = b + c.o0 - ME.l / 2; if (!(b + c.o1 + ME.l / 2 > 0)) return false; if (d < 0 || (ME.v * ME.v) / (2 * Math.max(d, 0.3)) > 3.6) return true; if (c.pr > 0 || V.wait > 14 || ME.v < 2) return false
    const v = V.v, D = Math.max(0.1, till - V.odo - V.fr + V.l), o = off[g], m = off[g + 1] - o - 1, top = Math.max(3, v, 1.1 * Math.min(VP[o + clamp(Math.round(c.s0 / hs[g]), 0, m)], VP[o + clamp(Math.round(c.s1 / hs[g]), 0, m)])), e = Math.min(top, Math.sqrt(v * v + 4.4 * D)); return d / ME.v < (e - v) / 2.2 + Math.max(0, D - (e * e - v * v) / 4.4) / e + more
  }

  /** May V use this crossing now? Nobody who already has it, nobody with priority who would have to brake. */
  function clear(V, c, g, zone, till) {
    const U = users[c.o], D = Math.max(0.1, till - V.odo - V.fr + V.l), tc = (Math.sqrt(V.v * V.v + 4.4 * D) - V.v) / 2.2, late = V.wait > 14
    for (let i = 0; i < U.length; i++) {
      const W = U[i]; if (W === V || W.fs === c.o) continue; const b = base(W, c.o); if (b !== b) continue; const w0 = b + c.o0, f = W.odo + W.fr; if (W.odo - W.rr > b + c.o1) continue
      if (W.gr > w0 || f > w0) return false; const d = w0 - f, z = V.v * V.v / 4.4 + 2
      if (W.v < 0.5 && W.hp < w0 && !W.red && d < 14 && W.wait % 24 > 14 && zone - V.odo - V.fr > z) return false // it has waited long enough: let it out
      if (W.v > 1 && (W.v * W.v) / (2 * Math.max(d, 0.3)) > 3.6) return false
      if (c.pr <= 0 && !late && W.v > 2 && W.hp > w0 && (c.pr < 0 || W.id < V.id) && d / W.v < tc + (V.wait > 6 ? 0.2 : 1.2)) return false
    }
    if (bars(V, c, g, till, V.wait > 6 ? 0.2 : 1.2)) return false
    return true
  }

  function think(V, dt, P) {
    const v = V.v, f = V.odo + V.fr, tail = V.odo - V.rr
    // ---- the speed this driver wants here: road, bends ahead, own temper
    let v0 = VP[off[V.rt[0]] + Math.min(off[V.rt[0] + 1] - off[V.rt[0]] - 1, ((V.odo - V.ro[0]) / hs[V.rt[0]]) | 0)]; for (let k = 0; k < V.n; k++) { const d = V.ro[k] - V.odo - V.wb; if (d > (v * v) / 3 + 10) break; const g = V.rt[k], q = VP[off[g] + Math.min(off[g + 1] - off[g] - 1, d < 0 ? (-d / hs[g]) | 0 : 0)], w = d > 0 ? Math.sqrt(q * q + 2 * SOFT * d) : q; if (w < v0) v0 = w } // both axles count: the rear one is still in the bend when the front leaves it
    const road = v0; v0 = Math.min(V.K.cap, Math.max(1.5, v0 * (1 + ((v0 < VMAX[V.rt[0]] * 0.97 ? Math.min(V.sf, 1.3) : V.sf) - 1) * clamp(v0 / 14, 0.25, 1)))) // in front of a bend the hasty ones keep their nerves
    // ---- the car ahead
    R[0] = 1e9; R[1] = 0; R[5] = 1e9; front = null; const hor = 14 + v * 4.5
    for (let k = 0; k < V.n && R[0] > 1e8; k++) { const o = V.ro[k], g = V.rt[k], U = users[g]; if (o - f > hor) break; for (let i = 0; i < U.length; i++) { const W = U[i]; if (W === V) continue; const s = W.rt[0] === g ? W.odo - W.ro[0] : W.ps === g ? W.odo - W.po : W.fs === g ? W.odo - W.fo : NaN; if (s !== s) continue; const q = o + s; // also one whose tail is still here
      if (k === 0 && (q < V.odo || (q === V.odo && W.id > V.id))) continue; lead(q - W.rr - f, W) } }
    if (V.fs >= 0 && (V.cs || V.md !== 2)) { const U = users[V.fs]; for (let i = 0; i < U.length; i++) { const W = U[i]; if (W === V) continue; const s = W.rt[0] === V.fs ? W.odo - W.ro[0] : W.fs === V.fs ? W.odo - W.fo : NaN; if (s !== s) continue; const q = V.fo + s; if (q > V.odo) lead(q - W.rr - f, W) } }
    const ahead = front, room0 = R[0]
    // ---- the light
    // (a line that was moved back is only passed when the green lasts long enough to clear the end; a second light close behind the first is braked for in time)
    let a = 9, line = -1; V.red = false; V.hp = 1e9; const brk = (v * v) / 2.4 + 25
    for (let k = 0; k < V.n; k++) { if (V.ro[k] - f > brk) break; const li = light[V.rt[k]]; if (li < 0) continue; const end = V.ro[k] + len[V.rt[k]]; let q = V.ro[k] + stop[V.rt[k]]; const past = q < end - 1.01 && f > q + 0.95; if (past) q = end - 1; if (f > q + 0.95) continue; if (q - f > brk) break; const st = lamp[li], w = (v * v) / (2 * Math.max(0.1, q - f)), late = st === 1 && !past && (w < 3.2 || (w < 6.5 && (end - f) / Math.max(1, Math.min((v + Math.min(v, v0)) / 2, v + (Math.min(0, V.a) * left[li]) / 2)) > left[li] - 0.3)); if (line >= 0) { if (st === 0 || late) a = Math.min(a, halt(V, q - f)); break } line = q; if (st === 0 || late || (st === 2 && q < end - 1.01 && w < 3.2 && (v < 3 ? Math.sqrt(1.5 * (end - f)) + 1.5 : (end - f) / v + 0.8) > left[li]) || (sirens && !past && w < 5 && crossed(V, q))) { V.red = true; V.hp = q; a = Math.min(a, halt(V, q - f)); break } }
    // ---- the end of a lane
    const last = V.rt[V.n - 1]; if (!succ[last].length) { const d = V.ro[V.n - 1] + fin[last] - f - 1.5 - (drop[last] ? V.wb + 23 : 0); if (d < brk && (drop[last] || shown(X[off[last + 1] - 1], -Y[off[last + 1] - 1], P, 70))) { a = Math.min(a, halt(V, d)); V.hp = Math.min(V.hp, f + Math.max(0, d)) } }
    // ---- lanes that touch this one
    let g0 = -1, g1 = -1, ok = true, open = true, met = false, jz = 1e9, je = -1e9, gh = 0, h0 = 1e9, h1 = -1e9; // jz..je: places where lanes join, just before a crossing: wait in front of those too, not in the way of the others. h0..h1: a crossing the player is about to drive through
    for (let i = 0; i < list.length; i++) list[i].mk = 0
    for (let k = 0; k < V.n; k++) {
      const o = V.ro[k]; if (o > f + hor && o > g1 + V.l + 2) break; const C = conf[V.rt[k]]
      for (let e = 0; e < C.length; e++) {
        const c = C[e], z0 = o + c.s0, z1 = o + c.s1; if (z1 < tail) continue; if (z0 > f + hor && z0 > g1 + V.l + 2) break; const U = users[c.o]
        if (c.kind === FORK) { for (let i = 0; i < U.length; i++) { const W = U[i]; if (W === V || W.rt[0] !== c.o) continue; const s = W.odo - W.ro[0]; if (s - W.rr > c.o1) continue; const q = o + s; if (q > V.odo || (q === V.odo && W.id < V.id)) lead(q - W.rr - f, W) } } else if (c.kind === JOIN) {
          const inside = f - z0; if (g0 < 0 && inside < 0.5 && c.s1 - c.s0 < 20) { if (z0 > je + 1) jz = z0; je = Math.max(je, z1) }
          for (let i = 0; i < U.length; i++) {
            const W = U[i]; if (W === V || W.mk === V.id || W.ps === c.o || W.fs === c.o) continue; const j = index(W, c.o); if (j < 0) continue; const b = W.ro[j], wf = W.odo + W.fr - b - c.o0; W.mk = V.id // one decision for a pair of cars, at the first place where their lanes touch: otherwise two rules can make each wait for the other
            if (wf < 0 && W.hp < b + c.o0 && W.v < 1) continue; let dv = z1 - f, dw = b + len[c.o] - W.odo - W.fr, first // way to go to the point where they become one lane
            for (let m = k + 1, t = 0; m < V.n && !t; m++) { const u = index(W, V.rt[m]); if (u > j) { dv = V.ro[m] - f; dw = W.ro[u] - W.odo - W.fr; t = 1 } }
            if (inside >= 0) first = wf >= 0 && (dw < dv || (dw === dv && W.id < V.id)); else if (wf >= 0) first = true; else if (c.pr < 0) first = !slips(V, -inside, W, -wf); else if (c.pr > 0) first = slips(W, -wf, V, -inside); else { const tv = -inside / Math.max(v, 3), tw = -wf / Math.max(W.v, 3); first = tw < tv || (tw === tv && W.id < V.id) }
            if (!first) continue
            if (g0 >= 0 && open && z0 < g1 + V.l + 2 && wf >= 0 && W.v < 2.5) ok = false // do not wait for it in the middle of a crossing
            a = Math.min(a, after(V, dv - dw - W.l, -inside - 0.4, W))
          }
          if (!met && apart(V)) { // the player counts like any other car: whoever is there first goes first, and who is not on the bigger road waits for a good gap, also when he stands there with his nose just over the line
            const b = mine(c.o); if (b === b && b + len[c.o] > 0) {
              const wf = ME.l / 2 - b - c.o0, e = -wf, d = -inside; met = true; let dv = z1 - f, dw = b + len[c.o] - ME.l / 2; for (let m = k + 1, t = 0; m < V.n && !t; m++) { const u = mine(V.rt[m]); if (u > b) { dv = V.ro[m] - f; dw = u - ME.l / 2; t = 1 } }
              if ((wf >= 0 || ME.v > 1) && (inside >= 0 && !(wf < 0 && c.pr <= 0 && inside < 2 && v < 2.5) ? wf >= 0 && dw < dv : wf >= 0 || (c.pr <= 0 ? !slips(V, d, ME, e) : e / Math.max(ME.v, 3) < d / Math.max(v, 3) + 0.3))) {
                const way = z0 - 0.4 > h0 && z0 - 0.4 - V.l < h1, taken = way && h0 < V.gr // waiting in front of this join, V would stand across his lane
                if (g0 >= 0 && open && z0 < g1 + V.l + 2 && (way || (wf >= 0 && ME.v < 2.5))) ok = false
                if (taken && V.g0 > f + 0.3 && (v * v) / (2 * Math.max(0.3, V.g0 - 0.6 - f)) < 3.5) { V.hp = Math.min(V.hp, V.g0 - 0.6); a = Math.min(a, halt(V, V.g0 - 0.6 - f)) } // still room: wait in front of the crossing
                else if (!taken || wf >= 0) a = Math.min(a, after(V, dv - dw - ME.l, d - 0.4, ME)) // else: too late to stop, so out of his way
              }
            }
          }
        } else {
          if (mn && apart(V)) { const b = mine(c.o); if (b + c.o1 + ME.l / 2 > 0) { h0 = Math.min(h0, z0); h1 = Math.max(h1, z1) } }
          if (z0 < V.gr) { // the player comes sooner than it looked: give the right of way back while there is room to stop, or wait in front of his lane when V is in the crossing already
            const hard = (v * v) / (2 * Math.max(0.3, z0 - 0.6 - f)); if (!mn || f > z0 - 0.6 || hard > 8 || !bars(V, c, V.rt[k], z1, hard > 3.5 ? -0.5 : 0.4)) continue // hard only when they would meet for sure
            if (V.g0 <= f + 0.3 || (v * v) / (2 * Math.max(0.3, V.g0 - 0.6 - f)) > 3.5) { a = Math.min(a, halt(V, z0 - 0.6 - f)); continue } V.gr = V.g0 = V.gp
          }
          if (f > z0 + 0.4) { V.gr = Math.max(V.gr, z1); continue }
          if (g0 < 0) { gh = je > z0 - 3 && jz < z0 ? jz : z0; if (gh - f > (v * v) / 3 + 12) { open = false; g0 = 1e9; g1 = -1; continue } g0 = z0; g1 = z1 } else if (open && z0 < g1 + V.l + 2) g1 = Math.max(g1, z1); else { open = false; continue }
          if (ok) ok = clear(V, c, V.rt[k], z0, g1)
        }
      }
    }
    if (g0 >= 0 && g0 < 1e8) {
      if (ok && (V.hp < g1 + V.l - 0.7 || f + R[0] + (R[1] < 3 ? 0 : R[5]) < g1 + V.l + 1)) ok = false // red, or no room behind the crossing
      if (ok && sirens && f < gh && (v * v) / (2 * Math.max(0.3, gh - 0.6 - f)) < 5 && crossed(V, g0)) ok = false // a siren comes across: let it through first
      if (ok) { if (V.gr <= f) { V.gp = -1; V.g0 = g0 } else if (V.g0 <= f + 0.3) { V.gp = V.gr; V.g0 = g0 } V.gr = g1 + 0.01 } else { const q = line >= 0 && line <= g0 && g0 - line < 14 && f < line + 0.5 ? line : gh - 0.6; V.hp = Math.min(V.hp, q); a = Math.min(a, halt(V, q - f)) }
    }
    if (V.red && V.hp < line - 0.01) V.red = false // it is the crossing before the light that holds it, so its patience counts
    if (V.gr > f && V.g0 > f + 0.3 && (V.hp < V.g0 || (f + R[0] + (R[1] < 3 ? 0 : R[5]) < V.gr + V.l && (v * v) / (2 * (V.g0 - f)) < 2.5))) V.gr = V.g0 = V.gp // not using it, or no room behind it any more: give the right of way back
    // ---- what this driver has in mind. It may change the speed he wants and the gap he keeps
    V.sy = sirens ? alarm(V) : 0; if (V.who === 'impatient') { v0 = press(V, dt, v0, road, line, ahead, room0); if (road < VMAX[V.rt[0]] * 0.97) v0 = Math.min(v0, Math.max(1.5, road * 1.2)) } if (v > road * 1.08) v0 = Math.min(v0, Math.max(1.5, sight(V))); if (V.who === 'lost') v0 = lost(V, dt, v0); else if (V.D.stops) a = Math.min(a, errand(V, dt, line))
    if (V.push > 1.2 && V.yl < 12) v0 *= 1.07 // flashed at from behind: a little faster
    if (V.sy) v0 = V.sy > 1 || nb[1][cell(V.rt[0], V.odo - V.ro[0])] < 0 ? Math.max(4, Math.min(v0, road * 0.55)) : v0 * 0.85
    a = Math.min(a, idm(V, v0, R[0], R[1]))
    if (front && front.a < -4 && !front.free && v > 3) { const need = (v * v) / (2 * Math.max(0.3, R[0] - 0.8 + (R[1] * R[1]) / (2 * Math.max(6, -front.a)))); if (need > 4.5) a = Math.min(a, -Math.min(9.5, need)) } // the car ahead stands on its brake: as hard as it takes to stop behind it, now and not when the gap is gone
    // ---- the player and cars knocked off their lane
    V.lt = 0; if (obs) { const q = avoid(V, v0, dt); if (q < a) a = q }
    if (V.sy && V.fs < 0 && v > 2 && !V.lt && nb[1][cell(V.rt[0], V.odo - V.ro[0])] < 0) V.lt = V.K.big ? -0.3 : -0.6 // over to the kerb
    if (V.fs < 0 && !V.K.big && (V.tc -= dt) < 0) { V.tc = V.eg < 0.2 || V.sy || V.push > V.yl ? between(0.2, 0.45) : between(0.35, 0.8); if ((v > 4 || drop[V.rt[0]]) && V.md !== 1) change(V, v0, P) }
    // ---- the light is green and the car ahead sleeps
    if (V.hr && ahead && v < 0.3 && ahead.v < 0.1 && ahead.go > V.hr && room0 < 7 && !ahead.free && V.th <= 0 && clock[6] <= 0) { V.horn = true; V.th = between(5, 10); clock[6] = between(0.4, 1.4); talk(V, 'green') }
    V.want = a; V.sd = Math.max(0, Math.min(V.hp - f, R[0] + R[5] - V.s0))
  }

  // ================================================================ drivers with something in mind
  /** a line for the player to read: only near ones talk, one at a time */
  function talk(V, key) { if (quiet > 0 || H(V.x - ME.x, V.z - ME.z) > 60) return; V.say = key; quiet = 2.6 }
  /** metres from V's bumper to the player's, along V's own way; 1e9 when the player is not in it */
  function toMe(V) { if (ME.g < 0 || Math.abs(ME.off) > 1.75) return 1e9; const b = base(V, ME.g), d = b + ME.s - ME.l / 2 - V.odo - V.fr; return d === d && d > -1.5 && (OH[0] > 1e8 || Math.abs(OH[0] - V.y) < 3) ? d : 1e9 }
  function calm(V, pause, gap) { // back to a normal driver; the gap opens slowly
    V.md = 0; V.cd = pause; V.tg = null; V.fb = 0; V.beam = 0; V.T = V.T0; V.s0 = V.S0; V.b = V.B0; V.hunt = V === hunter; if (V.hunt) V.cd = Math.min(pause, 0.6); V.mt = 0; if (gap < 1e8) V.rx = Math.min(V.rx, clamp((gap - V.s0) / Math.max(1, V.v * V.T), 0.05, 1))
  }
  /** The impatient one. Moods: 0 driving, 1 behind somebody, flashing, 2 going past on the right, 3 the lane is free for him, 4 cutting back in. */
  function press(V, dt, v0, road, line, ahead, room0) {
    const v = V.v; let W = ahead && index(V, ahead.rt[0]) >= 0 ? ahead : null, gap = W ? room0 : 1e9, vl = W ? W.v : 0; const me = toMe(V); if (me < gap) { W = ME; gap = me; vl = ME.v }
    V.cd -= dt; if (V.hunt) { if (V === hunter || W === ME || base(V, ME.g) === base(V, ME.g)) v0 = Math.max(v0, Math.min(1.7 * road, ME.v + 8)); else V.hunt = false; if (V === hunter && V.home) v0 = Math.min(v0, Math.max(3, ME.v + clamp((V.dist - 11) / 5, -2, 8))) }
    if (V.md === 0) {
      if (V.cd <= 0) V.lb = V.D.lane; if (V.cd > 0 || (V === hunter && V.off) || !W || W.free || (W.tg && W.md) || gap > PRESS.see || vl > 0.92 * v0 || vl < 5 || V.red || V.fs >= 0 || (line >= 0 && line - V.odo < 60)) { V.wg = 0; return v0 }
      if (nb[0][cell(V.rt[0], V.odo - V.ro[0])] >= 0 && (V.wg += dt) < 4) return v0 // first he tries the left lane
      const by = H(V.x - ME.x, V.z - ME.z) < 160; if (by && (busyNow >= PRESS.near - (hunter && hunter !== V ? 1 : 0) || (W === ME && onMe))) return v0; if (W !== ME && W.push > 0 && clock[0] - W.pt < 1) return v0 // somebody else is at it already
      V.md = 1; V.tg = W; V.wt = clock[0]; V.ti = W.id; V.mt = V.gone = V.wg = 0; V.hk = false; V.li = rnd() < 0.4; V.wp = pick(PRESS.wait) * (V === hunter && W !== ME ? 0.5 : 1); V.wh = pick(PRESS.horn); V.gu = pick(PRESS.gives); V.nf = 0.1; V.tw = 0; stats.presses++; if (by) busyNow++; if (W === ME) { onMe++; stats.onPlayer++ }
    }
    const t = V.tg; if (t && (t.id !== V.ti || t.free || V.over)) { calm(V, 6, gap); return v0 }
    if (V.md === 1) {
      if (V.red || V.fs >= 0) { calm(V, 8, gap); return v0 }
      if (W !== t) {
        if ((V.gone += dt) < 0.3) return v0; const b = t === ME ? base(V, ME.g) : base(V, t.rt[0]); if (W && b === b && gap < 40) { calm(V, 1, gap); return v0 } // somebody came in between
        seen(V, t); if (Math.abs(rel[1]) < 9 && rel[0] > -8 && rel[0] < 60 && Math.cos(t.yaw - V.yaw) > 0.7) { V.md = 3; V.mt = 0; V.T = V.T0; V.s0 = V.S0; V.b = V.B0; V.fb = V.beam = 0 } else calm(V, 6, gap); return v0
      }
      V.gone = 0; if (gap > 110 || (vl < 3 && v < 1) || (t.tg && t.md) || V.over) { calm(V, 6, gap); return v0 }
      // how close: what he needs to stop behind somebody who brakes at 12.5 m/s2 while he manages 11
      V.s0 = 1.95 + 0.0046 * v * v; V.T = 0.02; V.rx = 1; V.b = 7; if (gap < PRESS.close) { V.mt += dt; if (t !== ME) { t.push = clock[0] - t.pt < 1 ? t.push + dt : dt; t.pt = clock[0]; if (V === hunter && t.yl > 3) t.yl = 3 } }
      if (V.fb === 0 && (V.nf -= dt) < 0) { const near = gap < PRESS.close; V.fb = near ? Math.round(pick(PRESS.burst)) : 2; V.beam = 1; V.ft = PRESS.on; V.nf = near ? pick(PRESS.rest) : between(2.2, 3.4); if (near && rnd() < 0.45) talk(V, 'flash') }
      if (!V.hk && V.mt > V.wh) { V.hk = true; V.horn = true; talk(V, 'horn') }
      if (V.mt > V.wp && (V.tw -= dt) < 0) { V.tw = 0.25; if (past(V, t, gap, vl, v0)) { V.md = 2; V.mt = 0; V.fb = V.beam = 0; stats.passes++; return v0 } const l = clamp(V.v * V.cr * 0.8, 18, 60); if (V === hunter && t !== ME && beside(V, 1, l, 1, v0) > -3 && SC[3] > vl - 1.5) { shift(V, 1, l); calm(V, 0, gap); return v0 } } // on his way to the player he takes the right lane even when it is not free all the way
      if (V.mt > V.gu || clock[0] - V.wt > PRESS.most) { if (V === hunter) hunter = null; stats.gives++; talk(V, 'gives'); calm(V, pick(PRESS.again), gap); V.lb = 0.6; return v0 }
      return Math.max(v0, 1.5 * v)
    }
    if (V.md === 2) { // on the right: past him, then back in before his nose
      if (!V.cs) { V.T = V.T0; V.s0 = V.S0; V.b = V.B0 } V.mt += dt; seen(V, t); const back = -rel[0] - (V.l + t.l) / 2; if (V.fs < 0 && back > 3) { const l = clamp(v * V.cr * 0.85, 20, 60); if (beside(V, 0, l, 2, v0) > -4) { shift(V, 0, l); V.md = 4; V.mt = 0; talk(V, 'pass'); return v0 } }
      if (V.mt > 14 || (V.mt > 6 && rel[0] > 8) || back > 60) calm(V, 8, gap); return Math.max(v0 * 1.06, Math.min(1.6 * road, t.v + 6))
    }
    if (V.md === 3) { V.mt += dt; seen(V, t); if (rel[0] < -1.5) { V.hz = PRESS.thanks; stats.thanks++; V.say = ''; quiet = Math.min(quiet, 0); talk(V, 'thanks'); calm(V, 14, gap) } else if (V.mt > 12 || rel[0] > 70) calm(V, 6, gap); return Math.max(v0, Math.min(1.6 * road, t.v + 5)) }
    if (V.md === 4 && ((V.mt += dt) > 12 || V.fs < 0)) calm(V, 12, gap); return v0
  }
  /** is there a way past on the right? The lane beside, and in it enough room beyond the car he wants to pass */
  function past(V, t, gap, vl, v0) {
    const l = clamp(V.v * V.cr * 0.8, 18, 60), q = beside(V, 1, l, 1, v0); if (q < -3) return false; const g = SC[0], s = SC[1], way = gap + t.l + V.l + 7, tp = Math.sqrt((2 * way) / 2.2)
    if (len[g] - s < V.v * 6 + way && succ[g].length !== 1) return false; if (SC[2] + (SC[3] - vl) * tp < way) return false; shift(V, 1, l); return true
  }
  /** The lost one: sees his exit too late and wants to be there now, lane by lane, only where there is room. */
  function lost(V, dt, v0) {
    if (V.md === 0) {
      if ((V.cd -= dt) > 0 || V.v < 9 || V.fs >= 0) return v0; V.cd = 0.6; let g = V.rt[0], s = V.odo - V.ro[0]
      for (let k = 1; k < 4; k++) { const e = cell(g, s), b = nb[1][e]; if (b < 0) return v0; s = ns[1][e]; g = b; const d = len[g] - s; if (EX[g] >= 0 && d > 55 + 55 * k && d < 420) { V.md = 1; V.mt = 0; V.xl = g; V.xb = EX[g]; V.tw = 0; talk(V, 'exit'); return v0 } }
      return v0
    }
    V.mt += dt; const g = V.rt[0], s = V.odo - V.ro[0]
    if (V.md === 1) {
      if (g === V.xl) {
        if (len[g] - s > 12) { if (V.rt[1] !== V.xb || V.n < 2) { for (let k = 1; k < V.n; k++) leave(V, V.rt[k]); V.rt[1] = V.xb; V.ro[1] = V.ro[0] + len[g]; V.n = 2; enter(V, V.xb); V.gr = V.g0 = V.gp = -1; extend(V) } V.md = 2; V.mt = 0; stats.exits++; talk(V, 'made') } else { V.md = 0; V.cd = 40 }
      } else if ((V.tw -= dt) < 0 && V.fs < 0) { // the next lane to the right, or too late
        V.tw = 0.2; const l = clamp(V.v * V.cr, 20, 60), e = cell(g, s); let go = false; for (let b = nb[1][e], q = ns[1][e], k = 0; k < 3 && b >= 0; k++) { if (b === V.xl) { go = len[b] - q > V.fr + V.wb + l; break } const c = cell(b, q); q = ns[1][c]; b = nb[1][c] }
        if (!go || V.mt > 30) { V.md = 0; V.cd = between(40, 70); stats.missed++; talk(V, 'missed') } else if (beside(V, 1, l, 1, v0) > -3.5) shift(V, 1, l)
      }
    } else if (g === V.xb || V.mt > 25) { V.md = 0; V.cd = between(60, 120) }
    return V.md ? v0 * 0.74 : v0
  }
  /** Taxis and delivery cars stop at the side with hazard lights, on slower roads and only where another lane leads past them. */
  function errand(V, dt, line) {
    const g = V.rt[0], s = V.odo - V.ro[0]
    if (V.md === 0) {
      if ((V.cd -= dt) > 0) return 9; V.cd = between(0.8, 1.6); if (V.v < 5 || V.fs >= 0 || line >= 0 || V.push > 0.5 || N.segs[g].built) return 9; const e = cell(g, s), d = (V.v * V.v) / 2.4 + 12; if (nb[1][e] >= 0 || nb[0][e] < 0 || speedAt(g, s) > 20) return 9
      if (len[g] - s < d + 90 || light[g] >= 0 && len[g] - s < d + 170 || nb[0][cell(g, s + d)] < 0 || nb[0][cell(g, s + d + 25)] < 0 || touches(g, s, s + d + 50) || H(V.x - ME.x, V.z - ME.z) < 45) return 9
      V.md = 1; V.mt = 0; V.sp = V.odo + V.fr + d; V.wp = between(7, 15); stats.stops++; talk(V, 'stop')
    }
    const d = V.sp - V.odo - V.fr; V.hz = Math.max(V.hz, 0.3); if (V.v < 0.3 && d < 3) V.mt += dt; if (V.mt > V.wp || d < -1 || V.age > 1e6) { V.md = 0; V.cd = pick(V.D.stops); return 9 } return halt(V, d)
  }

  // ================================================================ sirens: rows of x, y, cos, sin, speed, height, half length, siren on
  /** 1 = move over to the right, 2 = stay in the lane and slow down, 0 = nothing */
  function alarm(V) {
    let r = 0; const c = Math.cos(V.yaw), s = Math.sin(V.yaw); for (let i = 0; i < sirens; i++) { const o = i * 8; if (!SI[o + 7] || SI[o + 4] < 2) continue; const dx = V.x - SI[o], dy = -V.z - SI[o + 1], on = dx * SI[o + 2] + dy * SI[o + 3], side = dy * SI[o + 2] - dx * SI[o + 3]; if (on < -3 || on > Math.min(140, 35 + SI[o + 4] * 3.5) || Math.abs(side) > 8 || c * SI[o + 2] + s * SI[o + 3] < 0.6 || (SI[o + 5] < 1e8 && Math.abs(SI[o + 5] - V.y) > 3.5)) continue; if (Math.abs(side) < 2.3) return 1; r = 2 }
    return r
  }
  /** does a siren come across the place q metres on V's counter? */
  function crossed(V, q) {
    at(V, q + 3); const x = Q[0], y = Q[1], c = Math.cos(V.yaw), s = Math.sin(V.yaw); for (let i = 0; i < sirens; i++) { const o = i * 8; if (!SI[o + 7] || SI[o + 4] < 2) continue; const dx = x - SI[o], dy = y - SI[o + 1], on = dx * SI[o + 2] + dy * SI[o + 3], side = Math.abs(dy * SI[o + 2] - dx * SI[o + 3]), k = c * SI[o + 2] + s * SI[o + 3]; if (on < -12 || on > 25 + SI[o + 4] * 5 || side > 24 || (SI[o + 5] < 1e8 && Math.abs(SI[o + 5] - V.y) > 3.5)) continue; if (k > 0.75) continue; if (k < -0.75) { let t = 0; for (let j = 0; j < V.n && j < 3; j++) t += turn[V.rt[j]]; if (t < 0.6) continue } return true }
    return false
  }

  // ---- obstacles: 0 x, 1 y, 2 cos, 3 sin, 4 vx, 5 vy, 6 half length, 7 half width; row 0 is the player. OH = height, 1e9 when nobody told
  function put(x, z, yaw, vx, vz, l, w, h) { if (obs > 39) return; OH[obs] = h; const o = obs++ * 8; OB[o] = x; OB[o + 1] = -z; OB[o + 2] = Math.cos(yaw); OB[o + 3] = Math.sin(yaw); OB[o + 4] = vx; OB[o + 5] = -vz; OB[o + 6] = l / 2; OB[o + 7] = w / 2 }
  function hitAhead(V, o, reach, air = 0.35) { // first place of V's path that the obstacle covers now, or will when V gets there -> R[2] distance, R[3] its speed along the path, R[4] only later
    const f = V.odo + V.fr, m = V.w / 2 + air, hl = OB[o + 6] + m, hw = OB[o + 7] + m, c = OB[o + 2], s = OB[o + 3], sv = 1 / Math.max(V.v, 4); R[2] = 1e9
    for (let d = 0; d < reach; d += 2) {
      at(V, f + d); const x = Q[0] - Q[4] * V.lf - OB[o], y = Q[1] + Q[3] * V.lf - OB[o + 1]; let now = Math.abs(x * c + y * s) < hl && Math.abs(y * c - x * s) < hw; if (!now) { const t = Math.min(1.5, d * sv), u = x - OB[o + 4] * t, w = y - OB[o + 5] * t; if (!(Math.abs(u * c + w * s) < hl && Math.abs(w * c - u * s) < hw)) continue }
      R[2] = d; R[3] = OB[o + 4] * Q[3] + OB[o + 5] * Q[4]; R[4] = now ? 0 : 1; return
    }
  }
  function foot(V, gap) { // the impatient one behind the player: what his foot does when the gap gets short
    const vo = Math.max(0, ME.v), v = V.v; let q = 9; if (vo < v - 0.2 || ME.acc < -3) { const d = gap - 1.1 + (vo * vo) / 25, need = (v * v) / (2 * Math.max(d, 0.3)); if ((v * v) / (2 * FOOT) > d - 0.4) q = -Math.min(FOOT, need); else if (ME.acc < -3) q = Math.min(q, -need * clamp((need / FOOT - 0.5) * 4, 0, 1)) }
    return gap < 1.2 && v > vo ? Math.min(q, -8) : q
  }
  function avoid(V, v0, dt) {
    let a = 9; V.block -= dt; V.sq -= dt; const c = Math.cos(V.yaw), s = Math.sin(V.yaw), reach = Math.min(120, V.v * 3.8 + 10)
    for (let k = 0; k < obs; k++) {
      const o = k * 8, dx = OB[o] - V.x, dy = OB[o + 1] + V.z, d2 = dx * dx + dy * dy, r = reach + 12; if (d2 > r * r || (k > 0 && OB[o + 6] < 0)) continue; if (OH[k] < 1e8 && Math.abs(OH[k] - V.y) > 3) continue
      const hug = k === 0 && V.tg === ME ? (V.md === 1 ? toMe(V) : V.md === 2 && V.cs && ME.g === V.fs ? V.fo + ME.s - ME.l / 2 - V.odo - V.fr : 1e9) : 1e9 // the impatient one right behind the player, or just swinging out, measures bumper to bumper
      if (hug < 1e8) {
        const vo = Math.max(0, ME.v); let q = Math.min(idm(V, v0, Math.max(hug, 0.11), vo), foot(V, hug))
        if (q < a) a = q; if (hug < 9 && V.v > 5 && V.md === 1) V.lt = 0.3 * Math.sin(V.mt * 0.8 + V.id); continue // peeps past, left and right
      }
      if (k === 0 && V.who === 'impatient') { const d = toMe(V); if (d < 1e8) a = Math.min(a, foot(V, d)) }
      hitAhead(V, o, reach); let q = 9, by = false; if (R[2] < 2 && Math.abs(R[3]) < 0.5 && (V.wait > 3 || V.sq > 0)) { const d = R[2], w = R[3], l = R[4]; hitAhead(V, o, 8, 0.12); if (R[2] > 1e8) { by = true; V.sq = 1.5; q = V.v > 1.6 ? -1 : 1 } else { R[2] = d; R[3] = w; R[4] = l } } // stuck beside something that does not move: creep past
      if (R[2] < 1e8) { const vo = Math.max(-V.v, R[3]); q = R[2] < 0.6 && vo < 0.5 ? (V.v > 0.05 ? -8.5 : -1) : vo < 0.5 ? Math.min(halt(V, Math.max(0.1, R[2] - V.s0 * 0.6)), idm(V, v0, R[2] + 0.5, vo)) : idm(V, v0, R[2] + 0.5, vo); if (R[4]) q = Math.max(q, -6); if (k === 0) V.block = 0.3 }
      // beside or cutting in: lean away inside the own lane
      const px = dx + (OB[o + 4] - V.v * c) * 0.45, py = dy + (OB[o + 5] - V.v * s) * 0.45, lx = px * c + py * s, ly = py * c - px * s, nx = dx * c + dy * s, ny = dy * c - dx * s, ext = OB[o + 6] * Math.abs(OB[o + 3] * c - OB[o + 2] * s) + OB[o + 7] * Math.abs(OB[o + 2] * c + OB[o + 3] * s), side = Math.min(Math.abs(ly), Math.abs(ny)) - ext - V.w / 2
      if (!by && side < 1 && Math.min(Math.abs(lx), Math.abs(nx)) < V.l / 2 + OB[o + 6] + 5 && V.v > 1) { const m = V.K.big ? 0.4 : 0.75; V.lt = clamp(-Math.sign(ny || 1) * (1 - side) * 0.8, -m, m); if (side < 0.45 && nx > -1) q = Math.min(q, -2.5); if (k === 0 && side < 0.5) V.block = Math.max(V.block, 0.12) }
      if (q < a) a = q
      if (k === 0 && V.th <= 0 && clock[6] <= 0 && !V.red && ((a < -4.2 && V.v > 3) || (side < 0.35 && V.v > 5 && Math.abs(nx) < V.l) || (V.block > 0 && V.v < 0.5 && V.wait > V.re * 4 + 0.6))) { V.horn = true; V.th = between(4, 11); clock[6] = between(0.5, 1.6) }
    }
    return a
  }

  // ---- overtaking: go beside when that is clearly better and nobody has to brake hard
  function touches(g, a, b) { const C = conf[g]; for (let i = 0; i < C.length; i++) if (C[i].s0 < b && C[i].s1 > a - 8) return true; return false }
  /** Can V go over to the lane beside it (r 0 left, 1 right), in l metres? Returns the pedal it would press there, -99 when it cannot.
   *  how: 0 polite, 1 it has to, 2 cuts in: close, but only when it is faster than the car behind, 3 into the gap behind the player: the car behind has to be able to slow down gently. SC = lane, place in it, gap ahead, speed ahead, how hard the one behind has to brake, gap behind. */
  function beside(V, r, l, how, v0) {
    const A = V.rt[0], s = V.odo - V.ro[0], need = V.fr + V.wb + l + 6; if (V.fs >= 0 || fin[A] - s < (how === 1 && drop[A] ? V.fr + V.wb + 21 : need)) return -99
    const e = cell(A, s), B = nb[r][e]; if (B < 0 || (drop[B] && fin[B] - ns[r][e] < 260)) return -99; const b = ns[r][e]; if (len[B] - b < need || touches(A, s, s + need) || touches(B, b, b + need) || (light[A] >= 0 && len[A] - s < need + 20) || (light[B] >= 0 && len[B] - b < need + 20)) return -99
    const U = users[B]; let gl = 1e9, vl = 0, gr = 1e9, harm = 0; rear = null
    for (let i = 0; i < U.length; i++) { const W = U[i]; if (W === V) continue; const o = W.fs === B ? W.fo : base(W, B); if (o !== o) continue; const q = W.odo - o; if (q >= b) { const g = q - W.rr - b - V.fr; if (g < gl) { gl = g; vl = W.v } } else { const g = b - V.rr - q - W.fr; if (g < gr) { gr = g; rear = W } if (how === 2) { if (g < 3 + 0.08 * W.v || W.v > V.v - 0.8) return -99; continue } if (how === 3) { const d = Math.max(0, W.v - V.v); if (g < 4 + 0.15 * W.v || (d * d) / (2 * Math.max(0.5, g - 4)) > 1.5) return -99; continue } if (g < 2 + 0.25 * W.v) return -99; const w = idm(W, Math.max(W.v, 8) + 2, g, V.v); if (w < (how ? -3.2 : -2)) return -99; harm = Math.min(harm, w) } }
    if (gl < (how === 2 ? 4 + 0.5 * V.v : how === 3 ? 4 + 0.2 * V.v : 2.5 + 0.3 * V.v)) return -99; let q = idm(V, v0, gl, vl)
    for (let k = 0; k < obs; k++) { if (OH[k] < 1e8 && Math.abs(OH[k] - V.y) > 3) continue; const o = k * 8; if (k > 0) { pt(B, b); const x = OB[o] - Q[0], y = OB[o + 1] - Q[1], on = x * Q[3] + y * Q[4], vs = OB[o + 4] * Q[3] + OB[o + 5] * Q[4], g = -on - V.rr - OB[o + 6]; if (on < 0 && g < 3 + 0.35 * vs + Math.max(0, vs - V.v) * 3 && Math.abs(y * Q[3] - x * Q[4]) < OB[o + 7] + 1.4 && vs > 1) return -99 } for (let d = how === 2 ? -V.rr - 2.4 : -6; d < V.v * 3.5 + 10; d += how === 2 ? 2 : 4) { pt(B, b + d); const x = Q[0] - OB[o], y = Q[1] - OB[o + 1]; if (Math.abs(x * OB[o + 2] + y * OB[o + 3]) < OB[o + 6] + 1.6 && Math.abs(y * OB[o + 2] - x * OB[o + 3]) < OB[o + 7] + 1.6) { q = Math.min(q, d < V.fr + 3 ? -9 : idm(V, v0, d - V.fr, Math.max(0, OB[o + 4] * Q[3] + OB[o + 5] * Q[4]))); break } } }
    if (ME.g === B && !(OH[0] < 1e8 && Math.abs(OH[0] - V.y) > 3)) { const g = b - V.rr - ME.s - ME.l / 2; if (g > -ME.l && g < (how === 2 ? 4 + Math.max(0, ME.v - V.v + 1) * 2.5 : 3 + 0.35 * ME.v + Math.max(0, ME.v - V.v) * 2)) return -99 } // the player behind: never right before his bumper
    SC[0] = B; SC[1] = b; SC[2] = gl; SC[3] = vl; SC[4] = harm; SC[5] = gr; return q
  }
  /** go over: beside() was asked just before */
  function shift(V, r, l) {
    const A = V.rt[0], s = V.odo - V.ro[0], B = SC[0]; if (rear && SC[5] < rear.s0 + rear.v * rear.T) rear.rx = Math.min(rear.rx, clamp((SC[5] - rear.s0) / Math.max(1, rear.v * rear.T), 0.1, 1))
    for (let k = 1; k < V.n; k++) leave(V, V.rt[k]); if (V.ps >= 0) { leave(V, V.ps); V.ps = -1 } V.fs = A; V.fo = V.ro[0]; V.c0 = V.odo + V.wb; V.cl = Math.min(l, fin[A] - s - V.fr - V.wb - 2); V.cs = 1; V.side = r ? -1 : 1; V.rt[0] = B; V.ro[0] = V.odo - SC[1]; V.n = 1; V.gr = V.g0 = V.gp = -1; enter(V, B); extend(V); V.lc = V.age + between(5, 12)
  }
  function change(V, v0, P) {
    const A = V.rt[0], s = V.odo - V.ro[0], must = drop[A] && fin[A] - s < 220, cur = Math.min(idm(V, v0, R[0], R[1]), V.lt || V.block > 0 ? V.want : 9), e = cell(A, s), give = nb[1][e] >= 0 && (V.sy === 1 || V.push > V.yl), wish = V.lb !== 0 && V.age > V.lc && v0 > 15 && nb[V.lb < 0 ? 0 : 1][e] >= 0
    if (V === hunter && V.home && V.md === 0 && nb[0][e] >= 0) { const l = clamp(V.v * V.cr * 0.85, 20, 60); const T = V.T; V.T = 0.2; const q = beside(V, 0, l, 3, v0); V.T = T; if (q > -4) { shift(V, 0, l); V.rx = Math.min(V.rx, clamp((V.dist - V.s0 - 3) / Math.max(1, V.v * T), 0.1, 1)) } return } // into the gap behind the player
    if (!must && !give && !wish && cur > V.am * 0.45) return; if (V.md > 1) return
    const l = clamp(V.v * V.cr, 20, 95); let best = 0, side = -1
    for (let r = 0; r < 2; r++) { if ((give || V.sy) && !r) continue; const q = beside(V, r, l, must || give ? 1 : 0, v0); if (q < -90) continue; const win = q - cur + SC[4] * 0.25 + (must ? 4 : 0) + (give ? 3 : 0) - (r ? 0.1 : 0) + (v0 > 15 ? (r ? V.lb : -V.lb) : 0); if (win > V.eg && win > best) { best = win; side = r } }
    if (side < 0 || beside(V, side, l, must || give ? 1 : 0, v0) < -90) return; if (give && V.push > V.yl) { talk(V, 'yields'); V.push = 0 } else if (give && rnd() < 0.3) talk(V, 'siren'); shift(V, side, l)
  }

  function drive(V, dt) {
    // ---- a driver needs a moment to react when the way is free again
    let a = V.want; if (V.v < 0.1 && a > 0) { V.go += dt; if (V.go < V.re) a = -0.5 } else V.go = 0
    const j = dt * (a < V.a ? (a < -3.5 ? (V.md === 1 && V.tg ? 170 : 70) : 16) : 9); V.a += clamp(a - V.a, -j, j); if (V.v < 0.01 && a <= 0) V.a = Math.min(0, V.a)
    const v = V.v; V.v = Math.max(0, v + V.a * dt); const ds = (v + V.v) * 0.5 * dt; V.odo += ds; V.age += dt; V.th -= dt; if (V.rx < 1) V.rx = Math.min(1, V.rx + dt / 8); if (V.push > 0 && clock[0] - V.pt > 1.5) V.push = 0; if (V.red || V.v > 2) V.wait = 0; else if (V.v < 0.3) V.wait += dt; if (V.v > 2) V.jam = 0; else if (V.v < 0.3) V.jam += dt
    V.brake = V.v < 0.15 ? 1 : V.a < -0.7 ? Math.min(1, 0.6 - V.a * 0.08) : V.a > -0.3 ? 0 : V.brake
    while (V.n > 1 && V.odo >= V.ro[1]) { if (V.ps >= 0) leave(V, V.ps); V.ps = V.rt[0]; V.po = V.ro[0]; for (let k = 1; k < V.n; k++) { V.rt[k - 1] = V.rt[k]; V.ro[k - 1] = V.ro[k] } V.n-- }
    if (V.ps >= 0 && V.odo - V.rr > V.po + len[V.ps]) { leave(V, V.ps); V.ps = -1 }
    if (V.fs >= 0 && V.odo - V.c0 > V.cl * 0.74) { if (V.cs) { leave(V, V.fs); V.cs = 0 } if (V.odo > V.c0 + V.cl) V.fs = -1 }
    extend(V)
    // ---- sideways only while rolling: the front steers, the rear follows
    if (V.lt !== 0 || V.lf !== 0 || V.lr !== 0) { const m = V.lt ? 0.17 : 0.09, w = clamp((V.lt - V.lf) * 0.3, -m, m); V.ls += clamp(w - V.ls, -dt * 0.9, dt * 0.9); V.lf += V.ls * ds; V.lr += ((V.lf - V.lr) / V.wb) * ds; if (!V.lt && Math.abs(V.lf) + Math.abs(V.lr) < 0.004 && Math.abs(V.ls) < 0.002) V.lf = V.lr = V.ls = 0 }
    // ---- lamps: high beam in short flashes, hazard lights, indicators
    if (V.fb > 0 && (V.ft -= dt) <= 0) { if (V.beam) { V.beam = 0; V.fb--; V.ft = PRESS.off } else { V.beam = 1; V.ft = PRESS.on } }
    if (V.hz > 0) { V.hz -= dt; V.hazard = V.hz > 0 ? 1 : 0 }
    let sig = 0; if (V.fs >= 0) sig = V.polite && V.odo < V.c0 + V.cl * 0.8 ? V.side : 0; else if (V.md === 1 && V.who === 'lost') sig = -1; else if (V.md === 1 && V.li && V.tg) sig = 1; else for (let k = 0; k < V.n; k++) { const d = V.ro[k] - V.odo - V.fr; if (d > 18 + V.v * 2.6) break; const g = V.rt[k], t = turn[g]; if ((t > 0.6 || t < -0.6) && V.odo - V.ro[k] < Math.min(len[g] - 2, 40)) { sig = t > 0 ? 1 : -1; break } }
    V.signal = V.hazard ? 0 : sig; pose(V)
  }

  // ---- population
  function shown(x, z, P, r) { if (!P) return false; const dx = x - P.x, dz = z - P.z, d = H(dx, dz); if (d > r) return false; const fx = P.fx ?? Math.cos(P.yaw || 0), fz = P.fz ?? -Math.sin(P.yaw || 0), l = H(fx, fz) || 1; return d < 12 || (dx * fx + dz * fz) / l > CONE * d }
  function place(g, s, keep, star = false) {
    let K = star ? HOT : null; for (let i = 0; i < KS.length && !K; i++) { const q = KS[i].part; if (q && rnd() < 0.5) { let c = 0; for (let k = 0; k < list.length; k++) if (list[k].K.k === KS[i].k) c++; if (c < q * (list.length + 1) - 0.4) K = KS[i] } }
    let r = rnd() * share; for (let i = 0; i < KS.length && !K; i++) { r -= KS[i].part ? 0 : KS[i].share; if (r < 0) K = KS[i] } if (!K) K = KS[(rnd() * KS.length) | 0]
    const e = cell(g, s); if (K.big && (!K.go.ok[g] || nb[1][e] >= 0 || (K.slow && nb[0][e] < 0) || VP[off[g] + Math.round(s / hs[g])] < 11)) return null // heavy ones keep to the slow lane of real roads
    // ---- the driver: what suits the car and the road
    let who = star ? 'impatient' : 'normal'; if (!star) { r = rnd() * K.wt; for (const [id, w] of K.who) { r -= w; if (r < 0) { who = id; break } } const v = VP[off[g] + Math.round(s / hs[g])], one = nb[0][e] < 0 && nb[1][e] < 0; if (who === 'impatient') { let c = 0; for (const W of list) if (W.who === who) c++; if (!HOT || c > most * 0.12 || (!K.big && one && v < 14)) who = 'normal'; else K = HOT } else if (who === 'calm' && one) who = 'normal' }
    const V = pool.pop() || new Car(), D = DRIVERS[who]; V.K = K; V.l = K.l; V.w = K.w; V.wb = K.wb; V.fr = K.fr; V.rr = K.rr; V.rear = K.rear; V.cx = K.cx; V.car = K.id; r = rnd() * K.pt; let c = 0; for (; c < K.pw.length - 1; c++) { r -= K.pw[c]; if (r < 0) break } V.color = K.paints[c]; if (who === 'impatient' && K.pale.length && !K.pale.includes(V.color)) V.color = K.pale[(rnd() * K.pale.length) | 0]
    // temper: most drive a little over the limit and close, some crawl, a few race
    const t = (rnd() + rnd() + rnd()) / 3, q = r => r[0] + (r[1] - r[0]) * t; V.who = who; V.D = D; V.sf = q(D.speed) + (who === 'normal' ? (nb[1][e] >= 0 ? 0.05 : 0) + (nb[0][e] < 0 && nb[1][e] >= 0 ? 0.05 : 0) : 0); V.T = V.T0 = q(D.gap); V.s0 = V.S0 = q(D.stand); V.am = q(D.pull); V.b = K.big ? 2 : 1.9 + t * 0.9 + (who === 'impatient' ? 0.6 : 0); V.B0 = V.b; V.on = 1.5 + t; V.re = q(D.react); V.cr = q(D.turn); V.polite = rnd() < D.signal
    V.lb = D.lane; V.eg = D.eager; V.hr = D.horn; V.yl = pick(D.yields); V.lc = between(1, 9); V.rx = 1; V.md = V.sy = V.fb = V.beam = V.hazard = V.push = 0; V.pt = -9; V.hz = V.mt = V.gone = V.wg = V.tw = V.nf = V.ft = 0; V.tg = null; V.ti = 0; V.say = ''; V.hk = V.li = V.hunt = V.over = V.off = V.home = false; V.xl = V.xb = -1; V.sp = V.sq = 0; V.gu = 30; V.wp = V.wh = 5; V.cd = who === 'lost' ? between(0, 25) : D.stops ? between(4, D.stops[1]) : between(0, 6)
    V.id = ++ids; V.free = V.horn = V.red = false; V.hp = V.sd = 1e9; V.ps = V.fs = -1; V.cs = V.side = 0; V.lf = V.lr = V.ls = V.lt = 0; V.gr = V.g0 = V.gp = -1; V.a = V.want = V.go = V.wait = V.jam = V.age = V.th = V.block = 0; V.tc = rnd(); V.brake = V.signal = 0; V.odo = s; V.rt[0] = g; V.ro[0] = 0; V.n = 1; enter(V, g); extend(V)
    V.v = Math.min(K.cap, VP[off[g] + Math.round(s / hs[g])] * Math.min(star ? 1.4 : 1.1, V.sf)) * 0.92; if (star) V.v = Math.min(V.v, ME.v + 9)
    const f = V.odo + V.fr; for (let k = 0; k < V.n && V.ro[k] - f < 160; k++) { const C = conf[V.rt[k]]; for (let i = 0; i < C.length; i++) if (C[i].kind !== FORK && V.ro[k] + C[i].s1 > V.odo - V.rr) V.v = Math.min(V.v, Math.sqrt(4 * Math.max(0, V.ro[k] + C[i].s0 - f - 1))); if (light[V.rt[k]] >= 0) V.v = Math.min(V.v, Math.sqrt(4 * Math.max(0, V.ro[k] + len[V.rt[k]] - f - 1.5))); if (!succ[V.rt[k]].length) V.v = Math.min(V.v, Math.sqrt(4 * Math.max(0, V.ro[k] + len[V.rt[k]] - f - 2))) }
    if (star) for (let k = 0; k < V.n && V.ro[k] - f < 120; k++) { const U = users[V.rt[k]]; for (let i = 0; i < U.length; i++) { const W = U[i], w = W === V ? NaN : W.rt[0] === V.rt[k] ? W.ro[0] : W.fs === V.rt[k] ? W.fo : NaN; if (w !== w) continue; const q = V.ro[k] + W.odo - w; if (q > V.odo) V.v = Math.min(V.v, Math.sqrt(W.v * W.v + 8 * Math.max(0, q - W.rr - f - 5 - 0.4 * V.v))) } }
    pose(V); let bad = false
    for (let i = 0; i < sirens && !bad; i++) if (H(SI[i * 8] - V.x, SI[i * 8 + 1] + V.z) < 35) bad = true
    for (let i = 0; i < list.length && !bad; i++) { const W = list[i], d = H(W.x - V.x, W.z - V.z); if (d > 170) continue; if (d < (W.l + V.l) / 2 + 3 && Math.abs(W.y - V.y) < 3) { bad = true; break } if (W.free) { bad = d < 30; continue } const w = W.fs === g ? W.fo : base(W, g); if (w === w && W.odo - w <= s) bad = s - V.rr - (W.odo - w) - W.fr < 4 + keep * Math.max(W.v, V.v) + Math.max(0, W.v * W.v - V.v * V.v) / 4 }
    if (!bad) for (let k = 0; k < V.n && V.ro[k] - f < 120 && !bad; k++) { const U = users[V.rt[k]]; for (let i = 0; i < U.length; i++) { const W = U[i]; if (W === V) continue; const w = W.rt[0] === V.rt[k] ? W.ro[0] : W.fs === V.rt[k] ? W.fo : NaN; if (w !== w) continue; const q = V.ro[k] + W.odo - w; if (q > V.odo && q - W.rr - f < 4 + keep * V.v + Math.max(0, V.v * V.v - W.v * W.v) / (star ? 9 : 4)) { bad = true; break } } }
    if (bad) { forget(V); pool.push(V); return null } list.push(V); spawned++; return V
  }
  function removeAt(i) { const V = list[i]; if (!V) return; forget(V); V.id = -1; V.horn = false; V.say = ''; V.beam = V.hazard = 0; V.tg = null; const l = list.pop(); if (l !== V) list[i] = l; pool.push(V) }
  /** The star comes to the player: after a while in the left lane one starts far behind him, out of sight, or one that is behind him anyway takes an interest. */
  function cast(dt, P) {
    if (hunter && (hunter.id !== hid || hunter.free || hunter.tg === ME || clock[0] - since > 70 || H(hunter.x - P.x, hunter.z - P.z) > 340 || (hunter.x - P.x) * Math.cos(ME.yaw) - (hunter.z - P.z) * Math.sin(ME.yaw) > 6)) { if (hunter.id === hid) hunter.hunt = hunter.tg === ME; hunter = null } // there, too slow, or past the player
    if (hunter && ME.g >= 0) { // off: he is in another lane than the player. home: and nobody is between them in the player's lane
      const V = hunter, c = Math.cos(ME.yaw), s = Math.sin(ME.yaw), b = base(V, ME.g); V.off = b !== b; V.dist = (ME.x - V.x) * c - (ME.z - V.z) * s - (ME.l + V.l) / 2; V.home = V.off
      if (V.off) { const U = users[ME.g]; for (let i = 0; i < U.length; i++) { const W = U[i], q = (ME.x - W.x) * c - (ME.z - W.z) * s; if (W !== V && q > 0 && q < V.dist + 6 && base(W, ME.g) === base(W, ME.g) && W.odo - base(W, ME.g) < ME.s) { V.home = false; break } } }
    }
    if (ME.g < 0 || !HOT) return; const e = cell(ME.g, ME.s), lim = speedAt(ME.g, ME.s); if (nb[0][e] >= 0 || nb[1][e] < 0 || ME.v < 8 || ME.v > 1.3 * lim || lim < 13) return
    if (due < 0) due = pick(PRESS.first); if (onMe) { due = pick(PRESS.next); return } if ((due -= dt) > 0) return; due = 1; if (hunter) return
    // the nearest one already behind the player, but not the one who has just been there
    let old = null, od = 260, far = -1, fd = 280; for (let i = 0; i < list.length; i++) { const V = list[i], d = H(V.x - P.x, V.z - P.z); if (V.who === 'impatient' && d < 220 && !V.free && V.md === 0 && V.lb < 0 && !(V.ti === ME.id && V.cd > 0)) { const q = toMe(V); if (q < od) { od = q; old = V } } if (d > fd && !V.free && !shown(V.x, V.z, P, FAR)) { fd = d; far = i } }
    if (old) { hunter = old; hid = old.id; since = clock[0]; old.hunt = true; old.cd = 0; return }
    const C = [], right = nb[1][e], rs = ns[1][e]; for (const j of hood) {
      const dx = SX[j] - P.x, dz = -SY[j] - P.z, d = H(dx, dz); if (d < NEAR + 5 || d > 290 || shown(SX[j], -SY[j], P, 1e9)) continue
      let g = SG[j], way = -SS[j], k = 0; for (; k < 4 && g !== ME.g && g !== right; k++) { way += len[g]; g = succ[g].length ? succ[g][0] : -1; if (g < 0) break } way += g === right ? rs : ME.s; if ((g === ME.g || g === right) && way > 150 && way < 300) C.push([way, j]) // his lane has to lead to the player's, or to the one beside it
    }
    C.sort((a, b) => a[0] - b[0]); for (let i = 0; i < C.length && i < 8; i++) { // the nearest free place, so that few cars are between them
      if (list.length >= most) { if (far < 0) return; removeAt(far); far = -1 } const j = C[i][1], V = place(SG[j], SS[j], 0.4, true); if (!V) continue; hunter = V; hid = V.id; since = clock[0]; V.hunt = true; V.cd = 0; return
    }
  }
  function people(dt, P) {
    // ---- how many cars suit the streets around: a slow running count over all places
    if (sp.length) for (let k = Math.min(400, sp.length); k > 0; k--) { const d = H(SX[scan] - P.x, SY[scan] + P.z); if (d < FAR) clock[1] += SW[scan]; if (d < FAR + 260) next.push(scan); if (++scan === sp.length) { scan = 0; const h = hood; hood = next; next = h; next.length = 0; clock[2] = Math.min(most, Math.ceil(clock[1] * DENSE * density)); clock[1] = 0 } }
    const pv = H(clock[4], clock[5]), quick = clamp((pv - 6) / 10, 0, 1), back = GONE - quick * 330
    for (let i = list.length - 1; i >= 0; i--) {
      const V = list[i], dx = V.x - P.x, dz = V.z - P.z, d = H(dx, dz), end = !V.free && V.n === 1 && !succ[V.rt[0]].length && V.odo + V.fr > V.ro[0] + fin[V.rt[0]] - 0.3 - (V.v < 0.3 ? (drop[V.rt[0]] ? V.wb + 26 : 2.5) : 0); let go = d > GONE || (end && (!drop[V.rt[0]] || V.wait > 12) && !shown(V.x, V.z, P, 70))
      if (!go && d > back && dx * clock[4] + dz * clock[5] < 0 && !shown(V.x, V.z, P, FAR)) go = true // far behind a fast player: use it ahead instead
      if (!go && V.jam > 75 && !V.free && V.block <= 0 && d > 60 && !shown(V.x, V.z, P, FAR)) { go = true; stuck++ } // a jam nobody looks at: red lights count too, or a locked junction would never clear
      if (go) removeAt(i)
    }
    cast(dt, P)
    if ((clock[3] -= dt) > 0 || list.length >= clock[2] || !hood.length) return
    for (let k = Math.ceil(30 * top); k > 0; k--) {
      const j = hood[(rnd() * hood.length) | 0], dx = SX[j] - P.x, dz = -SY[j] - P.z, d = H(dx, dz); if (d < NEAR + 5 || d > FAR + 110 || rnd() * top > SW[j]) continue; const seen = shown(SX[j], -SY[j], P, 1e9); if (d < FAR + 5 ? seen : !seen) continue // ahead only beyond 500 m, where a car is 3 pixels wide
      if (quick > 0 && dx * clock[4] + dz * clock[5] < 0 && rnd() < quick * 0.85) continue; if (place(SG[j], SS[j], 1.1)) break
    }
    clock[3] = 0.12
  }

  /** the player was put down somewhere else: nobody who could not stop any more stays in front of him */
  function landed(P) {
    for (let i = list.length - 1; i >= 0; i--) { const V = list[i]; if (V.free || (P.y !== undefined && Math.abs(P.y - V.y) > 3)) continue; const dx = P.x - V.x, dy = V.z - P.z, c = Math.cos(V.yaw), s = Math.sin(V.yaw), on = dx * c + dy * s; if (H(dx, dy) < 12 || (on > 0 && on < 14 + (V.v * V.v) / 9 && Math.abs(dy * c - dx * s) < 5)) removeAt(i) }
  }
  function step(dt, P) {
    if (!(dt > 0)) return
    // ---- how the player really moves: a drifting car does not go where it points
    let vx = P.vx, vz = P.vz; if (vx === undefined) { vx = (P.x - clock[8]) / dt; vz = (P.z - clock[9]) / dt; if (!(H(vx, vz) < 95)) { vx = Math.cos(P.yaw || 0) * (P.v || 0); vz = -Math.sin(P.yaw || 0) * (P.v || 0) } } if (H(P.x - clock[8], P.z - clock[9]) > 95 * dt + 3) landed(P); clock[8] = P.x; clock[9] = P.z; const s = Math.min(1, dt * 12); clock[4] += (vx - clock[4]) * s; clock[5] += (vz - clock[5]) * s
    const go = vx * Math.cos(P.yaw || 0) - vz * Math.sin(P.yaw || 0); ME.acc += (clamp((go - ME.v) / dt, -20, 20) - ME.acc) * Math.min(1, dt * 25); ME.v = go; ME.x = P.x; ME.z = P.z; ME.yaw = P.yaw || 0; ME.l = P.l || 4.7; ME.w = P.w || 1.9; ME.cx = P.cx || 0; ME.y = P.y ?? 1e9; if (P.layer !== undefined && P.y === undefined) ME.y = 1e9; quiet -= dt
    for (let i = 0; i < list.length; i++) { list[i].horn = false; list[i].say = '' }
    const n = Math.max(1, Math.ceil(dt / 0.034)), h = dt / n; for (let i = 0; i < n; i++) tick(h, P); people(dt, P)
  }
  function tick(dt, P) {
    clock[0] += dt; clock[6] -= dt; lamps.at(clock[0]); obs = 0; ME.g = -1; if (P.ghost !== true) { put(P.x + Math.cos(P.yaw || 0) * (P.cx || 0), P.z - Math.sin(P.yaw || 0) * (P.cx || 0), P.yaw || 0, clock[4], clock[5], P.l || 4.7, P.w || 1.9, P.y ?? 1e9); find(P) } ways(dt)
    for (let i = 0; i < list.length; i++) { const V = list[i]; if (V.free) put(V.x + Math.cos(V.yaw) * V.cx, V.z - Math.sin(V.yaw) * V.cx, V.yaw, Math.cos(V.yaw) * V.v, -Math.sin(V.yaw) * V.v, V.l, V.w, V.y) }
    for (let i = 0; i < sirens; i++) { const o = i * 8, c = SI[o + 2], s = SI[o + 3], v = SI[o + 4]; if (obs > 39) break; OH[obs] = SI[o + 5]; const q = obs++ * 8; OB[q] = SI[o]; OB[q + 1] = SI[o + 1]; OB[q + 2] = c; OB[q + 3] = s; OB[q + 4] = c * v; OB[q + 5] = s * v; OB[q + 6] = SI[o + 6]; OB[q + 7] = 0.95 }
    busyNow = onMe = 0; for (let i = 0; i < list.length; i++) { const V = list[i]; if (V.who === 'impatient' && V.md > 0 && !V.free) { if (H(V.x - P.x, V.z - P.z) < 160) busyNow++; if (V.tg === ME) onMe++ } V.over = false }
    for (let i = list.length - 1, n = busyNow - PRESS.near + (hunter && hunter.md === 0 ? 1 : 0); i >= 0 && n > 0; i--) { const V = list[i]; if (V.who === 'impatient' && V.md > 0 && V.tg !== ME && V !== hunter && !V.free && H(V.x - P.x, V.z - P.z) < 160) { V.over = true; n--; busyNow-- } } // too many of them around the player: the others keep calm
    for (let i = 0; i < list.length; i++) if (!list[i].free) think(list[i], dt, P); for (let i = 0; i < list.length; i++) if (!list[i].free) drive(list[i], dt)
  }

  const which = i => (typeof i === 'number' ? i : list.indexOf(i))
  return {
    list, step, net: N, get time() { return clock[0] }, get stats() { return { wanted: clock[2], stuck, spawned, dropped: N.dropped, ...stats } }, lights: (t = clock[0]) => lamps.at(t),
    siren(units) { sirens = 0; for (const u of units || []) { if (sirens > 11) break; const o = sirens++ * 8, c = Math.cos(u.yaw || 0), s = Math.sin(u.yaw || 0); SI[o] = u.x + c * (u.cx || 0); SI[o + 1] = -u.z + s * (u.cx || 0); SI[o + 2] = c; SI[o + 3] = s; SI[o + 4] = u.v || 0; SI[o + 5] = u.y ?? 1e9; SI[o + 6] = (u.l || 4.9) / 2; SI[o + 7] = u.siren === undefined || u.siren ? 1 : 0 } },
    reset(x, z) {
      while (list.length) removeAt(list.length - 1); sirens = 0; due = -1; hunter = null; let w = 0; hood.length = next.length = 0; for (let i = 0; i < sp.length; i++) { const d = H(SX[i] - x, SY[i] + z); if (d < FAR) w += SW[i]; if (d < FAR + 260) hood.push(i) } clock[2] = Math.min(most, Math.ceil(w * DENSE * density)); clock[1] = clock[4] = clock[5] = 0; scan = 0; clock[8] = x; clock[9] = z
      for (let k = 0; k < 40000 && list.length < clock[2] && w; k++) { const j = hood[(rnd() * hood.length) | 0], d = H(SX[j] - x, SY[j] + z); if (d > 40 && d < FAR && rnd() * top < SW[j]) place(SG[j], SS[j], 0.9) }
      const P = { x, z, yaw: 0, v: 0, vx: 0, vz: 0, fx: 1, fz: 0, ghost: true }; ME.x = ME.z = 1e7; for (let i = 0; i < 240; i++) tick(1 / 30, P) // let queues and gaps settle before the first picture
      for (let i = list.length - 1; i >= 0; i--) if (H(list[i].x - x, list[i].z - z) < 28) removeAt(i); for (const V of list) { V.horn = false; V.say = '' }
    },
    release(i) { const V = list[which(i)]; if (V && !V.free) { forget(V); calm(V, 10, 1e9); V.free = true; V.signal = V.hz = V.hazard = 0; V.horn = false; V.say = ''; V.wait = 0 } return V },
    remove(i) { removeAt(which(i)) },
    resume(i) {
      const V = list[which(i)]; if (!V || !V.free) return false; const c = Math.cos(V.yaw), s = Math.sin(V.yaw), rx = V.x - c * V.rear, ry = -V.z - s * V.rear, cx = Math.floor(rx / N.C), cy = Math.floor(ry / N.C); let b = -1, bd = 9
      for (let u = -1; u < 2; u++) for (let w = -1; w < 2; w++) { const h = N.key(cx + u, cy + w); for (let e = N.head[h]; e < N.head[h + 1]; e++) { const j = N.slot[e], d = (X[j] - rx) ** 2 + (Y[j] - ry) ** 2; if (d < bd && TX[j] * c + TY[j] * s > 0.6 && LY[j] === V.layer) { bd = d; b = j } } }
      if (b < 0) return false; const g = N.G[b], q = (b - off[g]) * hs[g] + (rx - X[b]) * TX[b] + (ry - Y[b]) * TY[b]; if (q < 0 || q + V.fr > len[g] - 1 || touches(g, q - 4, q + V.fr + 4)) return false
      for (const W of list) if (W !== V && H(W.x - V.x, W.z - V.z) < (W.l + V.l) / 2 + (W.free ? 2 : W.v < 0.3 && (W.x - V.x) * c - (W.z - V.z) * s < 0 ? 0.3 : 2 + W.v)) return false // one that waits right behind is no hindrance
      V.free = false; V.odo = q; V.rt[0] = g; V.ro[0] = 0; V.n = 1; V.ps = V.fs = -1; V.gr = V.g0 = V.gp = -1; V.v = V.a = V.want = V.go = V.wait = 0; enter(V, g); extend(V); pt(g, q); const t = Math.atan2(s * Q[3] - c * Q[4], c * Q[3] + s * Q[4]); V.lr = (ry - Q[1]) * Q[3] - (rx - Q[0]) * Q[4]; V.lf = V.lr + Math.tan(t) * V.wb; V.ls = 0; pose(V); return true
    },
  }
}
