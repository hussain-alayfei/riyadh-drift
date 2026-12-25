// Who is right behind the player? Plain numbers.
/** the nearest car right behind: list entries need x, z, yaw. Returns metres between the bumpers, or null. Plain numbers, tested in Node by tests/behind.test.js */
export function behind(list, car, len, reach = 45, side = 2.6, layer = 0) {
  const c = Math.cos(car.yaw), s = Math.sin(car.yaw); let best = null
  for (const e of list) { if ((e.layer || 0) !== layer) continue; const dx = e.x - car.x, dz = e.z - car.z, a = dx * c - dz * s, b = dx * s + dz * c; if (a > 0 || Math.abs(b) > side) continue; const gap = -a - (len + (e.l || 4.8)) / 2; if (gap < reach && (best === null || gap < best.gap)) best = { e, gap, side: b } }
  return best
}
