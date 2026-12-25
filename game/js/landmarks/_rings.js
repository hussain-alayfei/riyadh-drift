// What a car hits at a landmark: its own walls (or its outline) and the drawn parts outside them (made by tools/map/outline.py).
import { SOLID } from './_solid.js'
export const rings = m => [...(m.walls || m.footprints || [m.footprint || []]), ...(SOLID[m.id] || [])]
