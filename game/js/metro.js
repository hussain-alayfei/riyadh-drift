// The Riyadh Metro of a level: viaducts, piers, tracks, driverless trains with a timetable, street entrances. Built from `rails` and `stations` of level.json.
// createMetro({ scene, level, physics, stream? }) -> { update(dt, camera), trains, walls, stats, dispose() }. The first part is plain numbers and runs in Node.
//
// PUBLISHED  Line 1 viaduct (AECOM, congress ACHE 2017): box girder 2.2 m deep, deck 9 m, piers 2.0 x 2.2 m up to 19 m high, spans 24 to 38 m, long ones to 70 m with a deeper box at the piers.
//            Line 1 train (Siemens Inspiro data sheet): 4 cars, 75.7 m, 2.74 m wide, 3 doors of 1.4 m a side, floor 1.13 m over the rail, 80 km/h.
//            Lines 4 to 6 train (Alstom Metropolis, Railway Gazette): 2 cars, 36 m, 2.71 m wide, 3 doors a side. So two cars on Lines 4 and 6, not four.
// MEASURED   from the section drawing of the paper: walkways 0.9 m over the rail, railing to 1.9 m. From OpenStreetMap: the two tracks of every line in KAFD station (TRACKS).
//            From the architects' cut-away and a photo whose camera was solved from two towers: rail of Line 1 in KAFD station about 19 m high, of Lines 4 and 6 about 7.3 m (+- 1 m).
// GUESSED    all other heights (they come with the map), speed in curves, waiting times, how often a train comes, the portal at the tunnel, bearings, inside of the cars.
// Photos looked at: photos_2020s/kafd 01, 02, 10, 11, photos/03_kafd 01, 02 and the pages in SOURCES. Trains keep to the right, as the tracks are drawn in OpenStreetMap.
import { KIND as K, LINE, quad, box, metroMaterial, railingMaterial } from './landmarks/_metro.js'
import { Buf } from './buf.js'
import { buildOpen, OPEN } from './landmarks/metro_station.js'
const inPage = typeof document !== 'undefined', THREE = inPage ? await import('three') : null
export const SOURCES = ['https://static.elsevier.es/congresoACHE2017/pon122.pdf', 'https://assets.new.siemens.com/siemens/assets/api/uuid:07c858eb-efae-4950-92f8-7f515346c0e2/riyadh-metro-project-datasheet.pdf', 'https://www.ogup.cl/img/proyectos/file/000000005000/Riyadh%20metro_5714.pdf', 'https://www.railwaygazette.com/urban/2026/03/15/saudi-arabia-riyadhs-year-old-metro-looks-to-grow/', 'https://ribaj.com/buildings/king-abdullah-station-riyadh-saudi-arabia-metro-zaha-hadid-architects', 'https://www.openstreetmap.org/way/638634869', 'https://www.openstreetmap.org/way/1339442383']
export const TRAIN = { 1: { cars: 4, pitch: 18.93 }, 4: { cars: 2, pitch: 18 } }, BOGIE = 6.3, DS = 3, GAUGE = 2.1, EDGE = 4.5, SOFFIT = 2.72, VMAX = 20.5, ACC = 0.95, SIDE = 1.0, LOW = 7.4, HEADWAY = 150
// KAFD station in its own frame: u along the building to the south, v across to the east. [u, middle of both tracks, half their distance]
const HERE = { x: -1769.95, y: 4657.29, rot: -1.148, half: 104.5, wide: 21 }, KAFD_Z = { 1: 19, 4: 7.3 }, TRACKS = { 4: [[-190, 51, 2.3], [-180, 44.3, 2.9], [-160, 30.3, 3.9], [-140, 17, 5.4], [-120, 8.8, 7.2], [-100, 5.4, 7.9], [-60, 5.3, 8.3], [0, 5.25, 8.6], [24, 5.25, 8.6]] }
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t) }, turn = a => Math.atan2(Math.sin(a), Math.cos(a))
const table = (T, u) => { let i = 1; while (i < T.length - 1 && T[i][0] < u) i++; const a = T[i - 1], b = T[i], f = clamp((u - a[0]) / (b[0] - a[0]), 0, 1); return [a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f] }

// ------------------------------------------------------------------------------------------------ the way of a line
/** the middle line of a viaduct as numbers every DS metres: x east, y north, z top of the rail, a heading, g half the distance of the tracks */
export function makePath(rail, station = null, stops = []) {
  let P = []; for (let i = 0; i < rail.p.length; i += 3) P.push([rail.p[i], rail.p[i + 1], rail.p[i + 2], GAUGE]); const four = rail.line !== 1 && station
  const c = station && Math.cos(station.rot), s = station && Math.sin(station.rot), local = p => { const x = p[0] - station.x, y = p[1] - station.y; return [x * c + y * s, y * c - x * s] }, world = (u, v) => [station.x + u * c - v * s, station.y + u * s + v * c]
  if (four && TRACKS[4]) { // the map draws the two tracks apart in the station; the middle and the distance come from there
    const d = p => Math.hypot(p[0] - station.x, p[1] - station.y); if (d(P[0]) < d(P[P.length - 1])) P.reverse()
    if (d(P[P.length - 1]) < 140) { const k = P.findIndex(p => { const [u, v] = local(p); return u > -200 && Math.abs(v) < 75 }); if (k > 0) { const z = P[k][2]; P = P.slice(0, k); for (let u = -188; u <= 22; u += 6) { const [v, g] = table(TRACKS[4], u); P.push([...world(u, v), z, g]) } } }
  }
  if (!four) { // a line that ends in an open station: the station comes last, with room for the train and a little track behind it
    const d = (p, o) => Math.hypot(p[0] - o.x, p[1] - o.y), n = P.length, near = p => stops.some(o => d(p, o) < 60); if (near(P[0]) && !near(P[n - 1])) P.reverse()
    if (near(P[n - 1])) { const a = P[n - 3], b = P[n - 1], o = stops.find(o => d(b, o) < 60), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], miss = 62 - ((b[0] - o.x) * u[0] + (b[1] - o.y) * u[1]); for (let s = 6; s < miss; s += 6) P.push([b[0] + u[0] * s, b[1] + u[1] * s, b[2], b[3]]) }
  }
  for (let r = 0; r < 2; r++) { const Q = P.map(p => [...p]); for (let i = 1; i < P.length - 1; i++) for (let k = 0; k < 4; k++) Q[i][k] = (P[i - 1][k] + 2 * P[i][k] + P[i + 1][k]) / 4; P = Q }
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const L = S[S.length - 1], n = Math.max(2, Math.round(L / DS)) + 1, ds = L / (n - 1)
  const A = { n, ds, L, x: new Float64Array(n), y: new Float64Array(n), z: new Float64Array(n), a: new Float64Array(n), g: new Float64Array(n) }
  for (let i = 0, k = 0; i < n; i++) { const w = Math.min(L, i * ds); while (k < S.length - 2 && S[k + 1] < w) k++; const f = (w - S[k]) / (S[k + 1] - S[k] || 1), p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(P.length - 1, k + 2)], cr = j => { const a = p0[j], b = p1[j], e = p2[j], d = p3[j]; return 0.5 * (2 * b + (e - a) * f + (2 * a - 5 * b + 4 * e - d) * f * f + (3 * b - a - 3 * e + d) * f * f * f) }; A.x[i] = cr(0); A.y[i] = cr(1); A.z[i] = p1[2] + (p2[2] - p1[2]) * f; A.g[i] = p1[3] + (p2[3] - p1[3]) * f }
  if (station) { // the height in the station is known better than on the map: a flat piece there, 3.5 % down or up to the map's height
    const up = KAFD_Z[rail.line === 1 ? 1 : 4], flat = []; for (let i = 0; i < n; i++) { const [u, v] = local([A.x[i], A.y[i]]); if (Math.abs(u) < 112 && Math.abs(v) < 30) flat.push(i) }
    if (flat.length > 4) { const a = flat[0], b = flat[flat.length - 1]; for (let i = 0; i < n; i++) { const d = Math.max(0, a - i, i - b) * ds, h = 0.035 * Math.max(0, d - 12) + (0.035 * Math.min(d, 12) ** 2) / 24; A.z[i] = rail.line === 1 ? Math.max(A.z[i], up - h) : Math.min(Math.max(A.z[i], up), up + h) } }
    for (let r = 0; r < 3; r++) { const q = A.z.slice(); for (let i = 4; i < n - 4; i++) { let t = 0; for (let k = -4; k <= 4; k++) t += q[i + k]; A.z[i] = t / 9 } }
  }
  heads(A); return A
}
/** a point of the path: s metres from its start, l metres to the left of it; goes straight on over the ends */
export function at(P, s, l = 0, out = {}) {
  const w = clamp(s, 0, P.L), f0 = w / P.ds, i = Math.min(P.n - 2, Math.floor(f0)), f = f0 - i, o = s - w, a = P.a[i] + turn(P.a[i + 1] - P.a[i]) * f, c = Math.cos(a), d = Math.sin(a), j = o > 0 ? P.n - 1 : 1
  out.x = P.x[i] + (P.x[i + 1] - P.x[i]) * f + o * c - l * d; out.y = P.y[i] + (P.y[i + 1] - P.y[i]) * f + o * d + l * c; out.z = P.z[i] + (P.z[i + 1] - P.z[i]) * f + (o ? o * (P.z[j] - P.z[j - 1]) / P.ds : 0); out.a = a; out.g = P.g[i] + (P.g[i + 1] - P.g[i]) * f; return out
}
/** nearest place on the path: [s, distance to the left] */
export function project(P, x, y) { let b = 1e18, k = 0; for (let i = 0; i < P.n; i++) { const d = (P.x[i] - x) ** 2 + (P.y[i] - y) ** 2; if (d < b) { b = d; k = i } } const c = Math.cos(P.a[k]), s = Math.sin(P.a[k]), X = x - P.x[k], Y = y - P.y[k]; return [k * P.ds + X * c + Y * s, Y * c - X * s] }

// ------------------------------------------------------------------------------------------------ timetable
/** drives from s = from to s = to: as fast as curves, brakes and the stops allow. stops: [s of the middle of the train]. -> { T, S, V, end, at(t, out) } */
export function drive(P, from, to, stops, wait = 25, { v0 = null, v1 = null } = {}) {
  const dir = to > from ? 1 : -1, len = Math.abs(to - from), n = Math.max(2, Math.ceil(len / DS)) + 1, h = len / (n - 1), V = new Float64Array(n), S = new Float64Array(n), T = [], halt = stops.map(s => clamp(Math.round(Math.abs(s - from) / h), 0, n - 1))
  for (let i = 0; i < n; i++) { S[i] = from + dir * i * h; const k = clamp(Math.round(S[i] / P.ds), 4, P.n - 5), bend = Math.abs(turn(P.a[k + 4] - P.a[k - 4])) / (8 * P.ds); V[i] = Math.min(VMAX, Math.sqrt(SIDE / Math.max(1e-6, bend))) }
  stops.forEach((s, i) => { V[halt[i]] = 0; S[halt[i]] = s }); if (v0 != null) V[0] = v0; if (v1 != null) V[n - 1] = v1
  for (let i = 1; i < n; i++) V[i] = Math.min(V[i], Math.sqrt(V[i - 1] ** 2 + 2 * ACC * Math.abs(S[i] - S[i - 1]))); for (let i = n - 2; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[i + 1] ** 2 + 2 * ACC * Math.abs(S[i + 1] - S[i])))
  let t = 0; const D = []; for (let i = 0; i < n; i++) { if (i) t += (2 * Math.abs(S[i] - S[i - 1])) / Math.max(0.05, V[i] + V[i - 1]); T.push(t); const k = halt.indexOf(i); D.push(k >= 0 ? (Array.isArray(wait) ? wait[k] : wait) : 0); t += D[i] }
  return { T, D, S, V, dir, end: t, at(time, out) { // the time of leaving a point is T + D
    let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= time) a = m; else b = m } if (T[b] <= time) a = b
    if (a === n - 1 || time < T[a] + D[a]) { out.s = S[a]; out.v = 0; out.halt = D[a] > 0 ? halt.indexOf(a) : -1; if (a === n - 1 && !D[a]) out.v = V[a]; out.rest = Math.max(0, T[a] + D[a] - time); return out }
    const q = time - T[a] - D[a], e = Math.abs(S[a + 1] - S[a]) || 1e-6, acc = (V[a + 1] ** 2 - V[a] ** 2) / (2 * e); out.v = Math.max(0, V[a] + acc * q); out.s = S[a] + dir * Math.min(e, V[a] * q + (acc * q * q) / 2); out.halt = -1; out.rest = 0; return out
  } }
}
/** free place between the car lanes at (x, y), looking along a: [middle, width, a road in a cutting beside it?] measured to the left, or null when a lane runs right there */
export function laneGap(level, x, y, a, l0 = 0) {
  const c = Math.cos(a), s = Math.sin(a); let lo = -9, hi = 9, cut = false
  for (const l of level.lanes || []) { const p = l.p; for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i] - x, ay = p[i + 1] - y, bx = p[i + 2] - x, by = p[i + 3] - y; if (Math.min(ax * ax + ay * ay, bx * bx + by * by) > 6400) continue; let u0 = ax * c + ay * s, v0 = ay * c - ax * s, u1 = bx * c + by * s, v1 = by * c - bx * s; if (Math.max(u0, u1) < -2 || Math.min(u0, u1) > 2) continue
    const at = u => v0 + (v1 - v0) * clamp((u - u0) / (u1 - u0 || 1e-9), 0, 1); for (const v of [at(-2), at(2)]) { if (Math.abs(v) > 14) continue; if (l.layer < 0) cut = true; if (v < l0) lo = Math.max(lo, v + 1.75); else hi = Math.min(hi, v - 1.75) } } }
  return hi - lo < 0.5 ? null : [(lo + hi) / 2, hi - lo, cut]
}
/** where the line goes down into the tunnel it stands between two walls and takes the free strip between the lanes (the map is good to about 2 m) */
function ramp(level, L) {
  const P = L.path, d = L.portal; let i = d > 0 ? P.n - 1 : 0, k = i; while (k - d >= 0 && k - d < P.n && P.z[k - d] < LOW) k -= d; const lo = Math.min(i, k), hi = Math.max(i, k); if (hi - lo < 4) return; L.low = [lo * P.ds, hi * P.ds]
  let m = new Float64Array(P.n), w = new Float64Array(P.n), last = 0; for (let j = lo; j <= hi; j++) { const q = laneGap(level, P.x[j], P.y[j], P.a[j]); if (q && q[1] < 17) last = clamp(q[0], -2.6, 2.6); m[j] = last; w[j] = 1 }
  for (let j = 0; j < P.n; j++) { const e = Math.max(lo - j, j - hi, 0) * P.ds; w[j] = 1 - smooth(e / 50); if (e) m[j] = m[j < lo ? lo : hi] } const M = m.slice(); for (let j = 0; j < P.n; j++) { let t = 0, n = 0; for (let e = -8; e <= 8; e++) if (j + e >= 0 && j + e < P.n) { t += M[j + e]; n++ } m[j] = t / n }
  for (let j = 0; j < P.n; j++) { const l = m[j] * w[j]; P.x[j] -= Math.sin(P.a[j]) * l; P.y[j] += Math.cos(P.a[j]) * l; P.g[j] += (1.85 - P.g[j]) * w[j] } heads(P)
}
const heads = A => { for (let i = 0; i < A.n; i++) { const p = Math.max(0, i - 1), q = Math.min(A.n - 1, i + 1); A.a[i] = Math.atan2(A.y[q] - A.y[p], A.x[q] - A.x[p]) } }
/** everything that is known before anything is drawn: lines with their paths, trains, piers, walls. Plain numbers. */
export function planMetro(level) {
  const st = (level.landmarks || []).find(l => l.id === 'kafd_metro_station'), here = st ? { ...HERE, x: st.x, y: st.y, rot: st.rot } : null, lines = [], trains = [], piers = [], walls = [], colour = l => LINE[l] || LINE[1]
  const inside = (x, y, m = 0) => { if (!here) return false; const c = Math.cos(here.rot), s = Math.sin(here.rot), X = x - here.x, Y = y - here.y; return Math.abs(X * c + Y * s) < here.half + m && Math.abs(Y * c - X * s) < here.wide + m }
  const rails = (level.rails || []).filter(r => r.up && r.p?.length > 5), ups = (level.stations || []).filter(o => o.up)
  for (const r of rails) {
    const line = r.line, mine = ups.filter(o => o.line === line || o.lines?.includes(line)), P = makePath(r, here, mine), low = P.z[P.n - 1] < 2 ? 1 : P.z[0] < 2 ? -1 : 0, L = { line, path: P, portal: low, low: null, i: lines.length }; if (low) ramp(level, L)
    const spec = TRAIN[line === 1 || line === 2 ? 1 : 4], half = (spec.cars * spec.pitch) / 2, own = r.lines || [line], stops = []
    for (const o of mine) { const [s, d] = project(P, o.x, o.y); if (Math.abs(d) < 40 && s > -5 && s < P.L + 5) stops.push({ id: o.same || o.id, en: o.en, ar: o.ar, doors: o.doors || [], open: !(here && inside(o.x, o.y)), s: clamp(s, Math.min(half + 1, P.L / 2), P.L - half - 1) }) }
    stops.sort((a, b) => a.s - b.s); const last = stops[stops.length - 1], term = !!(last && P.L - last.s < 75); Object.assign(L, { lines: own, stops, term, half, spec }); lines.push(L); L.open = stops.filter(o => o.open)
    const S = stops.map(o => o.s), many = c => Math.max(1, Math.round(c / HEADWAY))
    if (term) { // the end of the line: in on the right track, out on the right track; every second train uses the other platform and changes over before the station
      const back = [last.s, ...S.slice(0, -1).reverse()], a = drive(P, -half, last.s, S, S.map((_, i) => (i === S.length - 1 ? 40 : 25)), { v0: VMAX }), b = drive(P, last.s, -half, back, back.map((_, i) => (i ? 25 : 0)), { v1: VMAX }), X = Math.max(60, last.open ? last.s - half - 75 : project(P, ...lift(here, -205, 60))[0]), n = Math.max(2, 2 * Math.round((a.end + b.end) / HEADWAY / 2)), cycle = Math.max(a.end + b.end + 5, n * 60)
      for (let k = 0; k < n; k++) trains.push({ L, k: k % 2, line: own[k % own.length], legs: [a, b], X, cycle, off: (k * cycle) / n })
    } else for (const dir of [1, -1]) { const d = dir > 0 ? drive(P, -half, P.L + half, S, 25, { v0: VMAX, v1: VMAX }) : drive(P, P.L + half, -half, [...S].reverse(), 25, { v0: VMAX, v1: VMAX }), n = many(d.end + 20), cycle = d.end + 20; for (let k = 0; k < n; k++) trains.push({ L, k: dir > 0 ? 0 : 1, line, legs: [d], X: 0, cycle, off: ((k + (dir > 0 ? 0 : 0.37)) * cycle) / n }) }
  }
  trains.forEach((t, i) => { t.id = i; t.cars = t.L.spec.cars; t.color = colour(t.line); t.half = t.L.half; t.car = Array.from({ length: t.cars }, () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, lo: -99, hi: 99, lead: 1, flip: 0, end: 0 })); t.x = t.y = t.z = t.v = t.yaw = 0; t.on = false; t.stop = null })
  // piers: from the map, on the corrected path; none in the station and none through a lower viaduct
  for (const L of lines) { const r = rails[L.i], P = L.path, own = []; for (let i = 0; i + 3 < (r.piers || []).length; i += 4) { const [x, y] = [r.piers[i], r.piers[i + 1]], [s, l] = project(P, x, y); if (s < 1 || s > P.L - 1 || Math.abs(l) > 7.5 || inside(x, y, 1.5)) continue; const q = at(P, s); if (q.z < LOW) continue; let hit = false; for (const M of lines) if (M !== L) { const [t, d] = project(M.path, x, y), e = at(M.path, t); if (t > 0 && t < M.path.L && Math.abs(d) < e.g + EDGE - GAUGE + 1.7 && e.z < q.z) hit = true } if (!hit) own.push({ x, y, a: q.a, z: q.z, s, l, deep: 0, wide: q.g - GAUGE, line: L.line }) }
    own.sort((a, b) => a.s - b.s)
    // where the map finds no room for a pier over a long way (narrow median of Olaya Street before the tunnel): slender piers in the free strip between the lanes
    const ends = [L.low && L.portal < 0 ? L.low[1] : 0, ...own.map(p => p.s), L.low && L.portal > 0 ? L.low[0] : P.L]; for (let i = 0; i < ends.length - 1; i++) { const a = ends[i], b = ends[i + 1], n = Math.round((b - a) / 32); if (b - a < 100) continue
      for (let k = 1; k < n; k++) for (const o of [0, 3, -3, 6, -6, 9, -9, 12, -12]) { const s = a + ((b - a) * k) / n + o, q = at(P, s); if (inside(q.x, q.y, 6)) break; let best = null; for (const l0 of [0, -3, 3]) { const f = laneGap(level, q.x, q.y, q.a, l0); if (f && f[1] > 2.3 && Math.abs(f[0]) < 4.2 && (!best || Math.abs(f[0]) < Math.abs(best[0]))) best = f } if (!best) continue; const l = best[1] > 14 ? 0 : best[0]; own.push({ x: q.x - Math.sin(q.a) * l, y: q.y + Math.cos(q.a) * l, a: q.a, z: q.z, s, l, deep: 0, wide: q.g - GAUGE, line: L.line, foot: best[2] ? -7 : 0, slim: best[1] < 5 }); break } }
    own.sort((a, b) => a.s - b.s); L.piers = own; for (let i = 1; i < own.length; i++) { const d = own[i].s - own[i - 1].s; if (d > 44) { const h = Math.min(1.7, 0.4 + (d - 44) * 0.055); own[i - 1].deep = Math.max(own[i - 1].deep, h); own[i].deep = Math.max(own[i].deep, h) } } piers.push(...own)
    for (const p of own) { const c = Math.cos(p.a), s = Math.sin(p.a); const ring = [[-1.05, -1.1], [1.05, -1.1], [1.05, 1.1], [-1.05, 1.1]].map(([u, v]) => [p.x + u * c - v * s, p.y + u * s + v * c]); walls.push(ring); if (p.foot) ring.layer = -1 }
    if (L.low) for (let s = L.low[0]; s < L.low[1] - 0.1; s += 14) { const e = Math.min(L.low[1], s + 14), f = (w, l) => { const q = at(P, w, l); return [q.x, q.y] }; walls.push([f(s, -3.65), f(e, -3.65), f(e, 3.65), f(s, 3.65)]) }
  }
  return { lines, trains, piers, walls, here, inside }
}
const lift = (h, u, v) => [h.x + u * Math.cos(h.rot) - v * Math.sin(h.rot), h.y + u * Math.sin(h.rot) + v * Math.cos(h.rot)]
const T0 = {}, B0 = {}, B1 = {}, C0 = {}
/** how much a bit of the train at s stands beside the middle: right-hand track, or over to the other platform */
export function lane(t, s, dir) { const own = -dir; if (!t.L.term) return own; const plat = t.k ? 1 : -1; return own + (plat - own) * smooth((s - t.X) / 55) }
/** puts a train where it is at time (seconds): t.x, t.y (height of the rail), t.z in the axes of the scene, t.v, t.yaw, t.stop, t.on and every car */
export function placeTrain(t, time) {
  let q = (time + t.off) % t.cycle; if (q < 0) q += t.cycle; let leg = 0; while (leg < t.legs.length && q > t.legs[leg].end) { q -= t.legs[leg].end; leg++ }
  t.on = leg < t.legs.length; if (!t.on) { t.v = 0; t.stop = null; return t }
  const D = t.legs[leg], P = t.L.path, o = D.at(q, T0), dir = D.dir; t.dir = dir; t.s = o.s; t.v = o.v; const near = t.L.stops.find(p => Math.abs(p.s - o.s) < 1); t.stop = o.v < 0.02 && near ? near.id : null; const m = at(P, o.s, 0, C0), l = lane(t, o.s, dir) * m.g; at(P, o.s, l, C0); t.x = C0.x; t.y = C0.z; t.z = -C0.y; t.yaw = C0.a + (dir < 0 ? Math.PI : 0); const bend = turn(at(P, o.s + 15, 0, B0).a - at(P, o.s - 15, 0, B1).a) / 30, pitch = t.L.spec.pitch / clamp(1 - l * bend, 0.9, 1.1) // on the inner track of a curve a metre of the middle line is shorter
  for (let i = 0; i < t.cars; i++) { const c = t.car[i], off = (i - (t.cars - 1) / 2) * pitch, s = o.s - dir * off; // car 0 leads
    const f = s + dir * BOGIE, b = s - dir * BOGIE; at(P, f, 0, B0); at(P, f, lane(t, f, dir) * B0.g, B0); at(P, b, 0, B1); at(P, b, lane(t, b, dir) * B1.g, B1)
    const X = B0.x - B1.x, Y = B0.y - B1.y; c.x = (B0.x + B1.x) / 2; c.z = -(B0.y + B1.y) / 2; c.y = (B0.z + B1.z) / 2; c.yaw = Math.atan2(Y, X); c.pitch = Math.atan2(B0.z - B1.z, Math.hypot(X, Y)); c.end = i === 0 || i === t.cars - 1 ? 1 : 0; c.lead = i === t.cars - 1 ? -1 : 1
    c.lo = dir > 0 ? -s : s - P.L; c.hi = dir > 0 ? P.L - s : s // nothing of the car is seen beyond the ends of the viaduct (tunnel, rim of the level)
  }
  return t
}

// ------------------------------------------------------------------------------------------------ shapes (plain numbers too)
const C = { beton: [0.46, 0.415, 0.345], deck: [0.40, 0.385, 0.35], pale: [0.62, 0.60, 0.555], tube: [0.60, 0.59, 0.555], under: [0.40, 0.365, 0.31], blue: [0.022, 0.05, 0.21], yellow: [0.60, 0.38, 0.03], rail: [0.33, 0.27, 0.22], third: [0.62, 0.61, 0.57], dark: [0.035, 0.035, 0.038], white: [0.9, 0.9, 0.9], grey: [0.27, 0.28, 0.29] }
const NEAR1 = [[K.concrete, C.beton, [[0, -2.72], [1.6, -2.70], [2.9, -2.40], [3.9, -1.88], [4.62, -1.2], [4.95, -0.62]], 1], [K.panel, C.pale, [[4.97, -0.62], [5.04, -0.25], [5.04, 0.05]], 1], [K.paint, C.blue, [[5.05, 0.05], [5.02, 0.5], [4.9, 0.88]], 1], [K.panel, C.pale, [[4.9, 0.88], [4.68, 0.92]]]]
const NEAR4 = [[K.soffit, C.under, [[0, -2.72], [1.6, -2.70], [2.9, -2.40], [3.9, -1.88], [4.62, -1.2], [4.95, -0.62]], 1], [K.paint, C.yellow, [[4.99, -0.62], [5.01, -0.52]]], [K.panel, C.tube, [[4.98, -0.52], [5.05, -0.1], [5.02, 0.45], [4.88, 0.88]], 1], [K.panel, C.tube, [[4.88, 0.88], [4.68, 0.92]]]]
const TOP = [[K.plain, C.deck, [[4.68, 0.90], [3.42, 0.90]]], [K.plain, C.deck, [[3.42, 0.90], [3.42, -0.52]]], [K.plain, C.deck, [[3.42, -0.52], [0, -0.52]]], [K.strip, C.pale, [[3.40, 0.86], [3.40, 0.78]]]]
// the ramp: two walls from the ground, tracks between them
const RAMP = [[K.paint, 'line', [[3.67, 0.05], [3.67, 0.86]]], [K.plain, C.pale, [[3.67, 0.86], [3.70, 0.96], [3.38, 0.96]]], [K.plain, C.deck, [[3.4, 0.96], [3.4, -0.52]]], [K.plain, C.deck, [[3.4, -0.52], [0, -0.52]]], [K.strip, C.pale, [[3.38, 0.80], [3.38, 0.70]]]]
const FAR = (a, ka, b, c, y) => [[ka, a, [[0, -2.72], [2.7, -2.46], [4.95, -0.62]], 1], [K.panel, b, [[4.97, -0.62], [5.04, y]]], [K.panel, c, [[5.04, y], [4.9, 0.9]]], [K.plain, C.deck, [[4.9, 0.9], [3.42, 0.9]]], [K.plain, C.deck, [[3.42, 0.9], [3.42, -0.52]]], [K.plain, C.deck, [[3.42, -0.52], [0, -0.52]]]]
const FAR1 = FAR(C.beton, K.concrete, C.pale, C.blue, 0.05), FAR4 = FAR(C.under, K.soffit, C.tube, C.tube, 0.1)
/** cuts through the viaduct from s0 to s1: every 12 m on a straight, closer in a curve */
function cuts(L, s0, s1, far) {
  const P = L.path, out = [], add = s => { const q = at(P, s), c = Math.cos(q.a), d = Math.sin(q.a); let deep = 0; for (const p of L.piers) if (p.deep) { const w = Math.abs(p.s - s) / 17; if (w < 1) deep = Math.max(deep, p.deep * (1 - w) ** 2) } out.push({ s, x: q.x, h: q.z, y: q.y, nx: -d, ny: c, a: q.a, e: q.g - GAUGE, g: q.g, deep }) }
  let s = s0; add(s); while (s < s1 - 0.01) { let k = 12; const a0 = at(P, s).a, bend = far ? 0.07 : 0.028; while (k > 3 && Math.abs(turn(at(P, Math.min(s1, s + k)).a - a0)) > bend) k -= 3; if (!far && L.piers.some(p => p.deep && Math.abs(p.s - s) < 20)) k = Math.min(k, 4); s = s1 - s - k < 2 ? s1 : s + k; add(s) } return out
}
/** one band of the cross section, drawn along the cuts on side 1 (left) or -1. pts: [distance from the middle, height over the rail] from the middle of the underside outwards and round */
function band(b, Q, pts, kind, col, side, soft, lat = null) {
  const N = pts.map((p, i) => { const f = (a, c) => { const d = c[0] - a[0], h = c[1] - a[1], l = Math.hypot(d, h) || 1; return [h / l, -d / l] }, u = i ? f(pts[i - 1], p) : null, v = i < pts.length - 1 ? f(p, pts[i + 1]) : null; if (!soft || !u || !v) return [u || v, v || u]; const m = [u[0] + v[0], u[1] + v[1]], l = Math.hypot(...m) || 1, w = [m[0] / l, m[1] / l]; return [w, w] })
  const pos = (q, p) => { const l = side * (lat ? lat(q, p[0]) : p[0] <= 1.6 ? p[0] * (1 + q.e / 1.6) : p[0] + q.e), h = q.h + p[1] - (p[1] < -1.25 ? q.deep * Math.min(1, (-1.25 - p[1]) / 1.4) : 0); return [q.x + q.nx * l, h, -(q.y + q.ny * l)] }, nor = (q, n) => [q.nx * n[0] * side, n[1], -q.ny * n[0] * side]
  let v = 0; for (let j = 0; j < pts.length - 1; j++) { const w = v + Math.hypot(pts[j + 1][0] - pts[j][0], pts[j + 1][1] - pts[j][1]); for (let i = 0; i < Q.length - 1; i++) { const p = Q[i], q = Q[i + 1]; quad(b, [pos(p, pts[j]), pos(q, pts[j]), pos(q, pts[j + 1]), pos(p, pts[j + 1])], [nor(p, N[j][1]), nor(q, N[j][1]), nor(q, N[j + 1][0]), nor(p, N[j + 1][0])], [[p.s, v], [q.s, v], [q.s, w], [p.s, w]], kind, col) } v = w }
}
/** a long bar along the track: l = middle as a function of the cut, half width, from height h0 to h1 */
const bar = (b, Q, l, w, h0, h1, kind, col) => { for (const [side, pts] of [[1, [[w, h0], [w, h1], [0, h1]]], [-1, [[w, h0], [w, h1], [0, h1]]]]) band(b, Q, pts, kind, col, side, false, (q, d) => side * l(q) + d) }
/** a piece of viaduct with its piers. far: the simple shape */
export function buildPiece(b, L, s0, s1, far) {
  const one = L.line === 1, set = far ? (one ? FAR1 : FAR4) : [...(one ? NEAR1 : NEAR4), ...TOP], lo = L.low ? clamp(L.low[0], s0, s1) : s1, hi = L.low ? clamp(L.low[1], s0, s1) : s1, runs = [[s0, lo, 0], [lo, hi, 1], [hi, s1, 0]].filter(r => r[1] - r[0] > 0.05)
  for (const [u0, u1, low] of runs) { const Q = cuts(L, u0, u1, far); for (const side of [1, -1]) {
    if (!low) { for (const [kind, col, pts, soft] of set) band(b, Q, pts, kind, col, side, soft); continue }
    for (const [kind, col, pts] of RAMP) if (!far || kind !== K.strip) band(b, Q.map(q => ({ ...q, e: 0, deep: 0 })), pts, kind, col === 'line' ? (one ? C.blue : C.yellow) : col, side, false)
    for (let i = 0; i < Q.length - 1; i++) { const p = Q[i], q = Q[i + 1], f = c => [c.x + c.nx * side * 3.65, -(c.y + c.ny * side * 3.65)], A = f(p), B = f(q); quad(b, [[A[0], -0.3, A[1]], [B[0], -0.3, B[1]], [B[0], q.h + 0.05, B[1]], [A[0], p.h + 0.05, A[1]]], [p.nx * side, 0, -p.ny * side], [[p.s, 0], [q.s, 0], [q.s, q.h], [p.s, p.h]], K.concrete, C.beton) }
  } }
  const Q = cuts(L, s0, s1, far)
  if (!far) {
    for (const t of [1, -1]) { for (const r of [1, -1]) { bar(b, Q, q => t * q.g + r * 0.7535, 0.036, -0.17, 0, K.steel, C.rail); bar(b, Q, q => t * q.g + r * 0.7535, 0.2, -0.52, -0.2, K.plain, C.deck) } bar(b, Q, q => t * (q.g - 1.72), 0.09, -0.08, 0.12, K.panel, C.third) }
    for (let s = Math.ceil(s0 / 3) * 3; s < s1; s += 3) { const q = at(L.path, s); for (const t of [1, -1]) { const l = t * (q.g - 1.66); box(b, q.x - Math.sin(q.a) * l, q.z - 0.52, -(q.y + Math.cos(q.a) * l), 0.07, 0.46, 0.12, q.a, K.steel, C.grey, 15) } }
  }
  const cap = (s, n) => { const q = at(L.path, s), box = [[[0, -2.72], [2.9, -2.4], [4.95, -0.62], [3.42, -0.52], [0, -0.52]], [[3.42, -0.52], [4.95, -0.62], [4.9, 0.9], [3.42, 0.9]]]; for (const ring of box) for (const d of [1, -1]) quad(b, ring.map(([l, h]) => [q.x - Math.sin(q.a) * l * d, q.z + h, -(q.y + Math.cos(q.a) * l * d)]), [Math.cos(q.a) * n, 0, -Math.sin(q.a) * n], ring, K.plain, C.beton) }
  if (s0 < 0.1 && L.portal !== -1) cap(0, -1); if (s1 > L.path.L - 0.1 && L.portal !== 1) cap(L.path.L, 1)
  if (L.low) { const s = L.portal > 0 ? L.low[0] : L.low[1]; if (s >= s0 && s < s1) { const q = at(L.path, s), n = L.portal > 0 ? -1 : 1, p = l => [q.x - Math.sin(q.a) * l, -(q.y + Math.cos(q.a) * l)], A = p(3.65), B = p(-3.65); cap(s, -n); quad(b, [[A[0], -0.3, A[1]], [B[0], -0.3, B[1]], [B[0], q.z - 0.6, B[1]], [A[0], q.z - 0.6, A[1]]], [Math.cos(q.a) * n, 0, -Math.sin(q.a) * n], [[0, 0], [7.3, 0], [7.3, 6], [0, 6]], K.concrete, C.beton) } }
  for (const p of L.piers) if (p.s >= s0 && p.s < s1) pier(b, p, far, one)
}
/** shaft with cut corners that grows into a wide flat head (photo kafd/10), two bearings and the two blocks under the box */
export function pier(b, p, far, one = true) {
  const H = p.z - SOFFIT - p.deep - 0.32, k = Math.min(1, H / 5), W = (one ? 2.55 : 3.0) + p.wide * 0.8, ca = Math.cos(p.a), sa = Math.sin(p.a), col = one ? [0.50, 0.46, 0.39] : [0.52, 0.485, 0.42], lv = far ? [0, H - 3.4 * k, H - 1.1 * k, H] : [0, H - 3.8 * k, H - 3 * k, H - 2.3 * k, H - 1.7 * k, H - 1.15 * k, H - 0.7 * k, H - 0.38, H]
  const arm = Math.abs(p.l || 0) > 2.7; if (arm) { const h = H, a = Math.min(-p.l - 2.5, -1.15), c = Math.max(-p.l + 2.5, 1.15), m = (a + c) / 2, x = p.x - m * sa, y = p.y + m * ca; box(b, x, h - 1.7, -y, 2.3, 1.7, c - a, p.a, K.plain, col); if (!far) for (const s of [1, -1]) { const v = -p.l + s * 1.5; box(b, p.x - v * sa, h, -(p.y + v * ca), 0.9, 0.34, 0.9, p.a, K.dark, C.dark, 15) } box(b, p.x, (p.foot || 0) - 0.3, -p.y, 2, h - 1.4 - (p.foot || 0), 2.2, p.a, K.plain, col, 15); return } // beside a carriageway: a post with an arm
  const lean = h => -(p.l || 0) * clamp((h - (H - 3.8 * k)) / (3.42 * k), 0, 1) ** 1.5, lat = h => 1.1 + (W - 1.1) * clamp((h - (H - 3.8 * k)) / (3.42 * k), 0, 1) ** 1.9, len = h => 1.0 + 0.32 * clamp((h - (H - 3.8 * k)) / (3.42 * k), 0, 1) ** 1.6, P = (u, w, h) => { const v = w + lean(h); return [p.x + u * ca - v * sa, h, -(p.y + u * sa + v * ca)] }
  const ring = h => { const u = len(h), v = lat(h), c = far ? 0 : 0.26; return far ? [[u, -v], [u, v], [-u, v], [-u, -v]] : [[u, -v + c], [u, v - c], [u - c, v], [-u + c, v], [-u, v - c], [-u, -v + c], [-u + c, -v], [u - c, -v]] }
  for (let j = 0; j < lv.length - 1; j++) { const a = ring(lv[j]), c = ring(lv[j + 1]), m = a.length, h0 = j ? lv[j] : (p.foot || 0) - 0.3, h1 = lv[j + 1]; for (let i = 0; i < m; i++) { const q = (i + 1) % m, A = P(...a[i], h0), B = P(...a[q], h0), D = P(...c[q], h1), E = P(...c[i], h1), u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], w = [E[0] - A[0], E[1] - A[1], E[2] - A[2]], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, mid = [(a[i][0] + a[q][0]) / 2, (a[i][1] + a[q][1]) / 2], o = [mid[0] * ca - mid[1] * sa, 0, -(mid[0] * sa + mid[1] * ca)], g = n[0] * o[0] + n[2] * o[2] < 0 ? -1 : 1, f = i * 3; quad(b, [A, B, D, E], n.map(v => (v * g) / l), [[f, h0], [f + 2, h0], [f + 2, h1], [f, h1]], K.plain, col) } }
  { const c = ring(H).map(q => P(...q, H)); quad(b, c, [0, 1, 0], c.map(() => [0, 0]), K.plain, col) }
  if (far) return
  for (const s of [1, -1]) { const q = P(0, s * Math.min(1.5, W - 0.8), H); box(b, q[0], H, q[2], 0.9, 0.34, 0.9, p.a, K.dark, C.dark, 15); const r = P(0, s * (2.75 + p.wide), H); box(b, r[0], p.z - 2.62, r[2], 1.5, 0.75, 0.55, p.a, K.plain, col) } // bearings, blocks
  for (const s of [1, -1]) { const h1 = H - 4.2 * k; if (h1 > 5) { const A = P(s * 1.012, -0.55, 0.9), B = P(s * 1.012, 0.55, 0.9); quad(b, [A, B, [B[0], h1, B[2]], [A[0], h1, A[2]]], [ca * s, 0, -sa * s], [[0, 0], [1.1, 0], [1.1, h1], [0, h1]], K.plain, col.map(v => v * 0.86)) } } // the flat sunk face
}
/** the mouth of the tunnel: a plain concrete house around both tracks, dark inside */
function portal(b, L) {
  const P = L.path, e = L.portal > 0 ? P.L : 0, dir = L.portal > 0 ? 1 : -1, len = 13, q = at(P, e - dir * len / 2), h = 5.5, top = at(P, e - dir * len).z + h, w = 8.2, ca = Math.cos(q.a), sa = Math.sin(q.a), M = (u, v, y) => [q.x + u * ca - v * sa, y, -(q.y + u * sa + v * ca)], f = -dir * len / 2
  for (const s of [1, -1]) { quad(b, [M(-len / 2, s * w / 2, -0.3), M(len / 2, s * w / 2, -0.3), M(len / 2, s * w / 2, top), M(-len / 2, s * w / 2, top)], [-sa * s, 0, -ca * s], [[0, 0], [len, 0], [len, top], [0, top]], K.concrete, C.beton); quad(b, [M(-len / 2, s * 3.5, 0), M(len / 2, s * 3.5, 0), M(len / 2, s * 3.5, top - 0.5), M(-len / 2, s * 3.5, top - 0.5)], [sa * s, 0, ca * s], [[0, 0], [len, 0], [len, top], [0, top]], K.dark, C.dark)
    quad(b, [M(f, s * 3.5, 0), M(f, s * w / 2, 0), M(f, s * w / 2, top), M(f, s * 3.5, top)], [-dir * ca, 0, dir * sa], [[0, 0], [0.5, 0], [0.5, top], [0, top]], K.plain, C.beton); quad(b, [M(f - dir * 0.02, s * 3.3, top - 0.9), M(f - dir * 0.02, s * 0.6, top - 0.9), M(f - dir * 0.02, s * 0.6, top - 0.75), M(f - dir * 0.02, s * 3.3, top - 0.75)], [-dir * ca, 0, dir * sa], [[0, 0], [4, 0], [4, 1], [0, 1]], K.strip, C.pale) }
  quad(b, [M(f, -3.5, top - 0.5), M(f, 3.5, top - 0.5), M(f, 3.5, top), M(f, -3.5, top)], [-dir * ca, 0, dir * sa], [[0, 0], [7, 0], [7, 0.5], [0, 0.5]], K.plain, C.beton); quad(b, [M(-len / 2, -w / 2, top), M(len / 2, -w / 2, top), M(len / 2, w / 2, top), M(-len / 2, w / 2, top)], [0, 1, 0], [[0, 0], [len, 0], [len, w], [0, w]], K.plain, C.beton); quad(b, [M(-len / 2, -3.5, top - 0.5), M(len / 2, -3.5, top - 0.5), M(len / 2, 3.5, top - 0.5), M(-len / 2, 3.5, top - 0.5)], [0, -1, 0], [[0, 0], [len, 0], [len, 9], [0, 9]], K.dark, C.dark)
  for (const [u, n] of [[-f, -dir], [-f + dir * 0.01, dir]]) quad(b, [M(u, -w / 2, -0.3), M(u, w / 2, -0.3), M(u, w / 2, top), M(u, -w / 2, top)], [n * ca, 0, -n * sa], [[0, 0], [w, 0], [w, top], [0, top]], n === dir ? K.concrete : K.dark, n === dir ? C.beton : [0.01, 0.01, 0.012])
}

// ------------------------------------------------------------------------------------------------ a car of the train
// half of the outline: [distance from the middle, height over the rail]; the walls lean in a little, the shoulder is round (photos kafd/10, Siemens data sheet)
const SHELL = [[0, 0.74], [1.22, 0.74], [1.32, 0.82], [1.365, 1.05], [1.37, 1.6], [1.365, 1.85], [1.345, 2.85], [1.315, 3.08], [1.21, 3.40], [0.96, 3.66], [0.55, 3.81], [0, 3.86]], HALF = 9.465, NOSE = 2.25
const skinOf = (h, x) => (h < 0.76 ? [K.dark, C.dark] : h < 0.86 ? [K.body, [0.45, 0.47, 0.5]] : h < 1.6 ? [K.body, [0.80, 0.80, 0.79]] : h < 3.0 ? [K.gloss, [0.012, 0.013, 0.015]] : h < 3.7 ? [K.line, C.white] : [K.roof, C.grey])
/** end = 1: with a nose at +x. Doors every 6.31 m, two big windows between them, a small one at the bellows */
export function buildCar(b, end, far) {
  const x0 = -HALF + 0.22, x1 = end ? HALF - NOSE : HALF - 0.22, doors = [HALF - 3.1, HALF - 9.41, HALF - 15.72].map(x => (end ? x : x + 0.02 - 0.05)), P = SHELL.length, R = SHELL.map(p => p)
  const wall = (xa, xb, j, side, kind, col) => { const p = R[j], q = R[j + 1], d = q[0] - p[0], h = q[1] - p[1], l = Math.hypot(d, h), n = [0, -d / l, (h / l) * -side]; quad(b, [[xa, p[1], -side * p[0]], [xb, p[1], -side * p[0]], [xb, q[1], -side * q[0]], [xa, q[1], -side * q[0]]], n, [[xa + 20, p[1]], [xb + 20, p[1]], [xb + 20, q[1]], [xa + 20, q[1]]], kind, col) }
  const cuts = []; if (!far) { for (const d of doors) cuts.push([d - 0.74, d - 0.70, 'seam'], [d - 0.70, d - 0.56, 'leaf'], [d - 0.56, d - 0.10, 'pane'], [d - 0.10, d - 0.02, 'leaf'], [d - 0.02, d + 0.02, 'seam'], [d + 0.02, d + 0.10, 'leaf'], [d + 0.10, d + 0.56, 'pane'], [d + 0.56, d + 0.70, 'leaf'], [d + 0.70, d + 0.74, 'seam']); const W = [[doors[1], doors[0]], [doors[2], doors[1]]]; for (const [u, v] of W) { const m = (u + v) / 2; cuts.push([m - 2.12, m - 0.14, 'win'], [m + 0.14, m + 2.12, 'win']) } cuts.push([x0 + 0.35, doors[2] - 1.15, 'win']); if (!end) cuts.push([doors[0] + 1.1, x1 - 0.35, 'win']) }
  cuts.sort((p, q) => p[0] - q[0])
  for (const side of [1, -1]) for (let j = 0; j < P - 1; j++) { const mid = (R[j][1] + R[j + 1][1]) / 2, [kind, col] = skinOf(mid); if (far && j === 5) { for (const [u, v] of [[doors[2] - 0.6, doors[2] + 0.6], [doors[2] + 1, doors[1] - 1], [doors[1] - 0.6, doors[1] + 0.6], [doors[1] + 1, doors[0] - 1], [doors[0] - 0.6, doors[0] + 0.6]]) wall(u, v, j, side, K.window, [0.02, 0.022, 0.025]); let x = x0; for (const [u, v] of [[doors[2] - 0.6, doors[2] + 0.6], [doors[2] + 1, doors[1] - 1], [doors[1] - 0.6, doors[1] + 0.6], [doors[1] + 1, doors[0] - 1], [doors[0] - 0.6, doors[0] + 0.6]]) { wall(x, u, j, side, kind, col); x = v } wall(x, x1, j, side, kind, col); continue }
    if (far || mid < 0.9 || mid > 3.0) { wall(x0, x1, j, side, kind, col); continue }
    let x = x0, from = x0; const emit = (u, v, k, c) => { if (u > from + 1e-6) wall(from, u, j, side, kind, col); wall(u, v, j, side, k, c); from = v }
    for (const [u, v, w] of cuts) { if (w === 'seam') emit(u, v, K.dark, C.dark); else if ((w === 'win' && j === 5) || (w === 'pane' && (j === 5 || j === 4))) emit(u, v, K.window, [0.02, 0.022, 0.025]) }
    if (from < x1) wall(from, x1, j, side, kind, col) }
  const face = (x, s, kind, col, k = 1) => { const pts = [...R.map(p => [x, 1.9 + (p[1] - 1.9) * k, -p[0] * k]), ...R.slice(1, -1).reverse().map(p => [x, 1.9 + (p[1] - 1.9) * k, p[0] * k])]; quad(b, pts, [s, 0, 0], pts.map(p => [p[2], p[1]]), kind, col) }
  face(x0, -1, K.dark, C.grey); if (!end) face(x1, 1, K.dark, C.grey)
  if (end) nose(b, x1, far)
  if (far) { box(b, 0, 0.12, 0, 16, 0.65, 2.0, 0, K.dark, C.dark, 15); return }
  for (const x of end ? [x0 - 0.22] : [x0 - 0.22, x1 + 0.22]) { const h = 0.22; for (let i = 0; i < 3; i++) box(b, x + (i - 1) * 0.15, 0.95, 0, 0.09, 2.45 + (i === 1 ? 0.1 : 0), 2.1 + (i === 1 ? 0.1 : 0), 0, K.dark, [0.06, 0.06, 0.065]) } // bellows
  for (const x of [-BOGIE, BOGIE]) { box(b, x, 0.30, 0, 2.9, 0.34, 2.3, 0, K.dark, C.dark); for (const d of [-1.05, 1.05]) for (const s of [1, -1]) { const m = 8, r = 0.425, pts = Array.from({ length: m }, (_, i) => [x + d + Math.cos((i / m) * 6.2832) * r, r + Math.sin((i / m) * 6.2832) * r, s * 0.84]); quad(b, pts, [0, 0, s], pts.map(() => [0, 0]), K.steel, [0.16, 0.15, 0.14]) } }
  for (const [x, l] of [[-2.6, 1.7], [-0.4, 2.0], [2.4, 2.6]]) box(b, x, 0.26, 0, l, 0.52, 2.3, 0, K.dark, [0.075, 0.075, 0.08])
  for (const x of end ? [-5.6, 3.2] : [-5.6, 5.6]) { box(b, x, 3.70, 0, 3.9, 0.24, 1.7, 0, K.roof, [0.36, 0.37, 0.37], 31); for (const d of [-1, 1]) box(b, x + d, 3.94, 0, 0.9, 0.03, 0.9, 0, K.dark, C.dark, 16) }
}
/** the front (photos of the maker's data sheet): a leaning windscreen, white horns left and right of the coupler. One smooth surface; the ring in the colour of the line, the
 *  black field with the cab window, the light strips and the glass are drawn on it by the shader (KIND.nose), which gets x from the tip, the height and |y| (in the colour) */
const TIP = [[0.30, -0.22], [0.42, -0.04], [0.7, 0.03], [0.95, 0.02], [1.12, -0.02], [1.45, -0.05], [1.9, -0.22], [2.4, -0.48], [2.9, -0.82], [3.3, -1.18], [3.6, -1.58], [3.78, -1.95], [3.86, -2.22]], FLANK = [[0.30, 1.16], [0.42, 1.24], [0.7, 1.31], ...SHELL.slice(3).map(p => [p[1], p[0]])]
const inter = (T, h) => { let i = 1; while (i < T.length - 1 && T[i][0] < h) i++; const a = T[i - 1], b = T[i]; return a[1] + (b[1] - a[1]) * clamp((h - a[0]) / (b[0] - a[0]), 0, 1) }
function nose(b, xb, far) {
  const Z = far ? [0.35, 0.95, 1.6, 2.4, 3.2, 3.7, 3.86] : [0.30, 0.42, 0.7, 0.95, 1.12, 1.45, 1.75, 2.1, 2.5, 2.9, 3.2, 3.45, 3.65, 3.78, 3.86], m = far ? 3 : 8, S = (f, z) => { const w = inter(FLANK, z), l = Math.max(0.03, HALF + inter(TIP, z) - xb), a = f * Math.PI / 2; return [xb + l * Math.sin(a) ** 0.82, z, w * Math.max(0, Math.cos(a)) ** 0.78] }
  const N = (f, z) => { const e = 0.012, d = 0.03, A = S(Math.max(0, f - e), z), B = S(Math.min(1, f + e), z), D = S(f, Math.max(0.3, z - d)), E = S(f, Math.min(3.86, z + d)), u = B.map((v, i) => v - A[i]), w = E.map((v, i) => v - D[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, s = n[0] + n[2] + (z > 3.5 ? n[1] : 0) < 0 ? -1 : 1; return n.map(v => v * s / l) }
  for (const side of [1, -1]) for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < m; i++) { const q = [[i / m, Z[j]], [(i + 1) / m, Z[j]], [(i + 1) / m, Z[j + 1]], [i / m, Z[j + 1]]], P = q.map(p => S(...p)), M = q.map(p => N(...p)), s = b.count
    P.forEach((p, k) => { const n = M[k], front = q[k][0] > 0.999; b.v(p[0], p[1], p[2] * side, front ? Math.hypot(n[0], n[2]) : n[0], n[1], front ? 0 : n[2] * side, p[0] - HALF, p[1] + K.nose * 1000, p[2] / 2, 0, 0) }); side > 0 ? b.i.push(s, s + 1, s + 2, s, s + 2, s + 3) : b.i.push(s, s + 2, s + 1, s, s + 3, s + 2) }
  if (!far) { box(b, HALF - 0.12, 0.62, 0, 0.5, 0.26, 0.34, 0, K.dark, [0.06, 0.06, 0.065]); box(b, HALF + 0.14, 0.60, 0, 0.12, 0.30, 0.30, 0, K.steel, [0.35, 0.35, 0.36]) }
}

// ------------------------------------------------------------------------------------------------ the page part
const PIECE = 240, NEARBY = 300, TRAINS = 330, SIGHT = 3300
export async function createMetro({ scene, level, physics = null, stream = null }) {
  const plan = planMetro(level), { lines, trains, walls } = plan, root = new THREE.Group(), mat = metroMaterial(), pieces = [], stats = { near: 0, far: 0, doors: 0, built: 0 }, later = () => new Promise(r => setTimeout(r, 0)); root.name = 'metro'
  const mesh = (g, m = mat) => { const q = new THREE.Mesh(g, m); q.castShadow = false; q.receiveShadow = true; q.matrixAutoUpdate = false; root.add(q); return q }, part = (g, from, n) => { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.setDrawRange(from, n); return q }
  // far shape: one set of numbers a line, drawn as the part before and the part behind the near pieces. Near shape: pieces of 240 m, made when the camera comes close
  for (const L of lines) { const k = Math.max(1, Math.round(L.path.L / PIECE)), F = new Buf(); L.pieces = []
    for (let i = 0; i < k; i++) { const s0 = (L.path.L * i) / k, s1 = i === k - 1 ? L.path.L : (L.path.L * (i + 1)) / k, from = F.i.length, extra = (b, far) => { if ((L.portal > 0 && i === k - 1) || (L.portal < 0 && i === 0)) portal(b, L); for (const o of L.open) if (o.s >= s0 && o.s < s1) buildOpen(b, at(L.path, o.s), o.doors, far) }; buildPiece(F, L, s0, s1, true); extra(F, true)
      const m = at(L.path, (s0 + s1) / 2), e = at(L.path, s0), p = { L, i, x: m.x, z: -m.y, r: Math.hypot(e.x - m.x, e.y - m.y) + 10, from, to: F.i.length, mesh: null, make() { const N = new Buf(); buildPiece(N, L, s0, s1, false); extra(N, false); p.mesh = mesh(N.geo()); p.tris = N.i.length / 3; stats.built++ } }; L.pieces.push(p); pieces.push(p); if (i % 6 === 5) await later() }
    const g = F.geo(); L.geo = g; stats.far += F.i.length / 3; L.far = [0, 1].map(() => { const q = mesh(part(g, 0, 0)); q.frustumCulled = false; return q }) }
  const fence = new Buf(); for (const L of lines) { const Q = cuts(L, 0, L.path.L, false), low = q => L.low && q.s >= L.low[0] - 0.01 && q.s <= L.low[1] + 0.01, shut = q => plan.inside(q.x, q.y, -2) || L.open.some(o => Math.abs(q.s - o.s) < OPEN.half) || (L.portal > 0 && q.s > L.path.L - 14) || (L.portal < 0 && q.s < 14)
    for (const side of [1, -1]) for (let i = 0; i < Q.length - 1; i++) { const p = Q[i], q = Q[i + 1], R = low(p) && low(q); if (shut(p) || shut(q)) continue; const P = (c, l, h) => [c.x + c.nx * side * (l + c.e), c.h + h, -(c.y + c.ny * side * (l + c.e))], n = [p.nx * side, 0.2, -p.ny * side]; const A = R ? [P(p, 3.55 - p.e, 0.95), P(q, 3.55 - q.e, 0.95), P(q, 3.55 - q.e, 1.9), P(p, 3.55 - p.e, 1.9)] : [P(p, 4.80, 0.90), P(q, 4.80, 0.90), P(q, 4.45, 1.96), P(p, 4.45, 1.96)], uv = [[p.s / 2, 0], [q.s / 2, 0], [q.s / 2, 1], [p.s / 2, 1]], g = fence.count; A.forEach((v, j) => fence.v(...v, ...n, ...uv[j], 1, 1, 1)); fence.i.push(g, g + 1, g + 2, g, g + 2, g + 3) } }
  if (fence.count) { const f = mesh(fence.geo(), railingMaterial()); f.renderOrder = 2; f.receiveShadow = false; f.frustumCulled = false }
  // cars: four kinds of shapes, each drawn once for all trains
  const total = Math.max(1, trains.reduce((n, t) => n + t.cars, 0)), kinds = ['end', 'mid', 'endFar', 'midFar'].map((k, i) => { const b = new Buf(); buildCar(b, i % 2 ? 0 : 1, i > 1); const m = new THREE.InstancedMesh(b.geo(), mat, total); m.count = 0; m.frustumCulled = false; m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const line = new THREE.InstancedBufferAttribute(new Float32Array(total * 3), 3), run = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4); line.setUsage(THREE.DynamicDrawUsage); run.setUsage(THREE.DynamicDrawUsage); m.geometry.setAttribute('aLine', line); m.geometry.setAttribute('aRun', run); root.add(m); stats[k] = b.i.length / 3; return { m, line, run } })
  const E = await import('./landmarks/metro_entrance.js'), gates = E.placeEntrances(root, level, mat); walls.push(...gates.walls); stats.doors = gates.count; stats.door = gates.tris
  scene.add(root)
  if (physics?.addCell) { const q = []; for (const w of walls) w.forEach((a, i) => { const c = w[(i + 1) % w.length]; for (const layer of w.layer ? [0, w.layer] : [0]) q.push(a[0], a[1], c[0], c[1], 6, 0.5, -0.25, 0, layer) }); for (const _ of physics.addCell('metro', q, [])); }
  // the sun's shadow is drawn by the stream from its own list; with `stream` the viaduct joins that list and throws its shadow on the road
  let mark = null; if (stream?.marks) { const g = new THREE.Group(); for (const p of pieces) { const c = part(p.L.geo, p.from, p.to - p.from); c.boundingSphere = new THREE.Sphere(new THREE.Vector3(p.x, 8, p.z), p.r + 20); const s = new THREE.Mesh(c, mat); s.castShadow = true; s.layers.set(1); s.matrixAutoUpdate = false; g.add(s) } g.visible = false; mark = { id: 'metro', x: 0, y: 0, z: 0, d: 0, ask: [1, 1], g: [null, g], lod: 1 }; stream.marks.push(mark); if (stream.shadow) stream.shadow.dirty = true }
  const M = new THREE.Matrix4(), O = new THREE.Vector3(), Q = new THREE.Quaternion(), size = new THREE.Vector3(1, 1, 1), eu = new THREE.Euler(0, 0, 0, 'YZX'), fr = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 11); let clock = 40
  /** which pieces are near; makes at most one new piece a call (all with now = true) */
  function look(p, now) { let made = false
    for (const L of lines) { let a = 1e9, b = -1, lo = 1e9, hi = -1; for (const q of L.pieces) { const d = Math.hypot(q.x - p.x, q.z - p.z) - q.r; if (d < NEARBY + 150 && !q.mesh && (now || !made)) { q.make(); made = true } if (q.mesh && d > 1300) { root.remove(q.mesh); q.mesh.geometry.dispose(); q.mesh = null; stats.built-- } q.on = d < NEARBY && !!q.mesh; if (q.on) { a = Math.min(a, q.i); b = Math.max(b, q.i) } if (d < SIGHT) { lo = Math.min(lo, q.i); hi = Math.max(hi, q.i) } }
      for (const q of L.pieces) { if (q.i >= a && q.i <= b && !q.mesh) q.make(); if (q.mesh) q.mesh.visible = q.i >= a && q.i <= b } // no holes: near pieces form one run
      const P = L.pieces, set = (m, i, j) => { m.visible = j >= i; if (m.visible) m.geometry.setDrawRange(P[i].from, P[j].to - P[i].from) }; if (hi < 0) { set(L.far[0], 1, 0); set(L.far[1], 1, 0) } else if (b < 0) { set(L.far[0], lo, hi); set(L.far[1], 1, 0) } else { set(L.far[0], lo, a - 1); set(L.far[1], b + 1, hi) } }
  }
  const api = {
    trains, walls, stats, plan, root, look, get time() { return clock }, set time(v) { clock = v },
    /** the train that is heard best at (x, y, z) in the scene: { d metres, v m/s, train } or null; for the sound */
    near(x, y, z, max = 160) { let best = null, d0 = max; for (const t of trains) if (t.on) for (const c of t.car) { const d = Math.hypot(c.x - x, c.y - y, c.z - z); if (d < d0) { d0 = d; best = t } } return best && { d: d0, v: best.v, train: best } },
    update(dt, camera) {
      clock += dt; const p = camera.position; look(p, false); camera.updateMatrixWorld(); fr.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); for (const k of kinds) k.m.count = 0
      for (const t of trains) { placeTrain(t, clock); const d = Math.hypot(t.x - p.x, t.z - p.z); if (!t.on || d > SIGHT) continue; const far = d > TRAINS
        for (let j = 0; j < t.cars; j++) { const c = t.car[j]; ball.center.set(c.x, c.y + 2, c.z); if (c.hi < -HALF || c.lo > HALF || !fr.intersectsSphere(ball)) continue; const k = kinds[(c.end ? 0 : 1) + (far ? 2 : 0)], i = k.m.count++, back = c.end && c.lead < 0, f = t.L.spec.pitch / 18.93; Q.setFromEuler(eu.set(0, c.yaw + (back ? Math.PI : 0), back ? -c.pitch : c.pitch)); M.compose(O.set(c.x, c.y, c.z), Q, size.set(f, 1, 1)); k.m.setMatrixAt(i, M); const a = k.line.array, r = k.run.array; a[i * 3] = t.color[0]; a[i * 3 + 1] = t.color[1]; a[i * 3 + 2] = t.color[2]; r[i * 4] = c.lead; r[i * 4 + 1] = (back ? -c.hi : c.lo) / f; r[i * 4 + 2] = (back ? -c.lo : c.hi) / f; r[i * 4 + 3] = 1 + t.id * 7 + j } }
      for (const k of kinds) { k.m.visible = k.m.count > 0; if (k.m.count) { k.m.instanceMatrix.needsUpdate = true; k.line.needsUpdate = true; k.run.needsUpdate = true } } gates.update(p)
    },
    dispose() { scene.remove(root); root.traverse(o => o.geometry?.dispose()); for (const L of lines) L.geo.dispose(); for (const k of kinds) k.m.dispose(); gates.dispose(); physics?.removeCell?.('metro'); if (mark) { const i = stream.marks.indexOf(mark); if (i >= 0) stream.marks.splice(i, 1) } },
  }
  return api
}
/** viewer.html?m=js/metro.js&part=train | viaduct | level (level: king_fahd itself, &at=x,y in map metres comes to the middle) */
export async function preview({ scene, params, onFrame, camera }) {
  const part = params.get('part') || 'level', mat = metroMaterial()
  if (part === 'train') { const line = +(params.get('line') || 1), b = [new Buf(), new Buf()]; buildCar(b[0], 1, params.has('far')); buildCar(b[1], 0, params.has('far')); const n = TRAIN[line === 1 ? 1 : 4], g = b.map(q => q.geo()); for (let i = 0; i < n.cars; i++) { const end = i === 0 || i === n.cars - 1, m = new THREE.InstancedMesh(end ? g[0].clone() : g[1].clone(), mat, 1), back = i === n.cars - 1; m.geometry.setAttribute('aLine', new THREE.InstancedBufferAttribute(new Float32Array(LINE[line]), 3)); m.geometry.setAttribute('aRun', new THREE.InstancedBufferAttribute(new Float32Array([back ? -1 : 1, -99, 99, 1 + i]), 4)); m.setMatrixAt(0, new THREE.Matrix4().makeRotationY(back ? Math.PI : 0).scale(new THREE.Vector3(n.pitch / 18.93, 1, 1)).setPosition(-i * n.pitch, 0.1, 0)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m) } window.__APP__.log.tris = b.map(q => q.i.length / 3); return }
  const level = await (await fetch('levels/king_fahd/level.json')).json(), [x, y] = (params.get('at') || '-1770,4657').split(',').map(Number), g = new THREE.Group(); g.position.set(-x, 0, y); g.updateMatrixWorld(true); scene.add(g)
  const m = await createMetro({ scene: g, level }); m.look({ x, z: -y }, true); const eye = { position: new THREE.Vector3(), projectionMatrix: camera.projectionMatrix, matrixWorldInverse: new THREE.Matrix4(), updateMatrixWorld() { camera.updateMatrixWorld(); this.matrixWorldInverse.copy(camera.matrixWorldInverse).multiply(new THREE.Matrix4().makeTranslation(-x, 0, y)) } }
  if (params.has('station')) { const l = level.landmarks.find(q => q.id === 'kafd_metro_station'), S = (await import('./landmarks/kafd_metro_station.js')).default, B = {}, mats = S.materials(); S.build(k => (B[k] ||= new Buf()), +(params.get('lod') || 0)); const s = new THREE.Group(); for (const k in B) { const q = new THREE.Mesh(B[k].geo(), mats[k]); q.castShadow = q.receiveShadow = true; s.add(q) } s.position.set(l.x, 0, -l.y); s.rotation.y = l.rot; g.add(s) }
  window.__APP__.metro = m; window.__APP__.log.stats = m.stats; let hold = params.has('time'); if (hold) m.time = +params.get('time'); onFrame(dt => { eye.position.copy(camera.position); eye.position.x += x; eye.position.z -= y; m.update(hold ? 0 : dt, eye) })
}
