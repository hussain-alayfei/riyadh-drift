// prints what the map needs to know about every hand-made landmark: place, turn, the OSM buildings it replaces, its solid outline
import { readdirSync } from 'node:fs'
const dir = new URL('../../js/landmarks/', import.meta.url), out = {}
for (const f of readdirSync(dir)) {
  if (!f.endsWith('.js') || f.startsWith('_') || f === 'kit.js') continue
  try { const m = (await import(new URL(f, dir))).default; if (m?.id) out[m.id] = { ar: m.name_ar, en: m.name_en, lat: m.lat, lon: m.lon, rot: m.rot || 0, h: m.height ?? null, replaces: m.replaces || [], foot: m.footprint || [], feet: m.footprints || m.walls || [m.footprint || []], walls: m.walls || [] } } catch (e) { console.error(f, e.message) }
}
console.log(JSON.stringify(out))
