// Where the car is: the name of the street under it, and the nearest driving lane (start, reset key, tests). Plain numbers, runs in Node.
const ang = a => Math.atan2(Math.sin(a), Math.cos(a)), C = 60
function grid(lines, get) { const m = new Map(); lines.forEach((l, li) => { const p = get(l); for (let i = 0; i + 3 < p.length; i += 2) { const [ax, ay, bx, by] = [p[i], p[i + 1], p[i + 2], p[i + 3]]; for (let gx = Math.floor(Math.min(ax, bx) / C); gx <= Math.floor(Math.max(ax, bx) / C); gx++) for (let gy = Math.floor(Math.min(ay, by) / C); gy <= Math.floor(Math.max(ay, by) / C); gy++) { const k = gx * 100000 + gy; (m.get(k) || m.set(k, []).get(k)).push([ax, ay, bx, by, li, i / 2]) } } }); return m }
function* around(m, x, y, r) { const gx = Math.floor(x / C), gy = Math.floor(y / C); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const q = m.get((gx + a) * 100000 + gy + b); if (q) yield* q } }
const near = ([ax, ay, bx, by], x, y) => { const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))), px = ax + dx * t, py = ay + dy * t; return [Math.hypot(px - x, py - y), px, py, Math.atan2(dy, dx), t] }
export function inside(ring, x, y) { let c = false; for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) if (ring[i + 1] > y !== ring[j + 1] > y && x < ((ring[j] - ring[i]) * (y - ring[i + 1])) / (ring[j + 1] - ring[i + 1]) + ring[i]) c = !c; return c }
export function createRoads(L) {
  const lanes = grid(L.lanes, l => l.p), roads = grid(L.roads, r => r.p), W = { motorway: 13, trunk: 11, primary: 9, secondary: 8, tertiary: 6 }
  return {
    /** nearest lane point, however far (open land can be 700 m from a street): { x, z, yaw, layer, y, lane }; with a heading, lanes that run the other way cost 9 m */
    lane(x, z, yaw = null, layer = null) { let b = null, bd = 1e9; for (const r of [1, 3, 8, 0]) { for (const s of r ? around(lanes, x, -z, r) : [...lanes.values()].flat()) { const l = L.lanes[s[4]]; if (layer !== null && (l.layer || 0) !== layer) continue; const [d0, px, py, h, t] = near(s, x, -z), d = d0 + (yaw !== null && Math.abs(ang(h - yaw)) > 1.6 ? 9 : 0); if (d < bd && (!L.play?.length || L.play.some(q => inside(q, px, py)))) { bd = d; b = { x: px, z: -py, yaw: h, layer: l.layer || 0, y: l.z ? l.z[s[5]] + (l.z[s[5] + 1] - l.z[s[5]]) * t : 0, lane: s[4] } } } if (b) return b } return b },
    /** { ar, en } of the street under or beside the car */
    name(x, z, layer = 0) { let b = null, bd = 34; for (const s of around(roads, x, -z, 1)) { const r = L.roads[s[4]]; if (!r.ar && !r.en) continue; const d = near(s, x, -z)[0] - (W[r.k] || 4) + ((r.layer || 0) === layer ? 0 : 14); if (d < bd) { bd = d; b = r } } return b },
  }
}
