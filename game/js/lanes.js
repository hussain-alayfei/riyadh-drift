// Where the real traffic lanes are: the nearest lane point and its driving direction. Used for the start, the reset key and the tests.
const ang = a => Math.atan2(Math.sin(a), Math.cos(a))
export function laneFinder(L) {
  const lanes = L.wear.map(f => { const p = []; for (let i = 0; i < f.length; i += 2) p.push([f[i], -f[i + 1]]); return p }), [x0, y0, x1, y1] = L.meta.play
  return (x, z, yaw = null) => {
    let b = null, bd = 1e9
    for (const p of lanes) for (let i = 0; i + 1 < p.length; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l)), px = ax + dx * t, pz = az + dz * t
      if (px < x0 + 6 || px > x1 - 6 || -pz < y0 + 6 || -pz > y1 - 6) continue
      const h = Math.atan2(-dz, dx), d = Math.hypot(px - x, pz - z) + (yaw !== null && Math.abs(ang(h - yaw)) > 1.6 ? 9 : 0) // 9 m penalty for a lane that runs the other way
      if (d < bd) { bd = d; b = { x: px, z: pz, yaw: h } }
    }
    return b
  }
}
