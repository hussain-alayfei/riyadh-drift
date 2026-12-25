// Drift score: angle x speed over time, a combo that grows, banked when the slide ends, lost in a crash.
export function createScore(best = 0) { return { total: 0, run: 0, mult: 1, time: 0, angle: 0, idle: 9, best, active: false, event: null, last: 0 } }
export function stepScore(s, car, dt) {
  s.event = null
  const deg = Math.abs(car.beta) * 57.2958, kmh = car.speed * 3.6
  if (car.drifting && deg > 11 && kmh > 22) {
    s.active = true; s.idle = 0; s.time += dt; s.angle = deg
    s.mult = Math.min(5, 1 + Math.floor(s.time / 2.5)); s.run += deg * kmh * 0.055 * s.mult * dt
  } else if (s.active) {
    s.idle += dt
    if (s.idle > 1.1) bank(s)
  }
  return s
}
export function bank(s) {
  const p = Math.round(s.run); s.active = false
  if (p >= 50) { s.total += p; s.last = p; s.event = p > s.best ? 'best' : 'bank'; if (p > s.best) s.best = p }
  s.run = 0; s.time = 0; s.mult = 1; s.angle = 0
}
export function crash(s) { if (!s.active) return; s.active = false; s.last = Math.round(s.run); s.run = 0; s.time = 0; s.mult = 1; s.angle = 0; s.event = s.last >= 50 ? 'lost' : null }
