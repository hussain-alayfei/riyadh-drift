// Small things every part of the game shares. No three.js here, so it also runs in Node.
export const NIGHT = { value: 0 } // 0 day, 1 night; can be used directly as a shader uniform
const subs = new Set()
export const onNight = f => { subs.add(f); f(NIGHT.value); return () => subs.delete(f) }
export const setNight = v => { NIGHT.value = v; for (const f of subs) f(v) }
export const rng = s => { s = (s * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 } }
