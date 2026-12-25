// The streets of the game, in menu order. A street shows up only when its data is there (levels/<id>/level.json).
// cars: the most cars driving at one time (60 when not given). start: a better starting place than the map's own.
// lamp: the colour of the street light at night. King Fahd Road is amber in the photos of 2020 to 2026, the new districts are white.
const AMBER = [1, 0.62, 0.27], WARM = [1, 0.74, 0.46], WHITE = [1, 0.9, 0.76]
export const LEVELS = [
  { id: 'king_fahd', ar: 'طريق الملك فهد', en: 'King Fahd Road', short: 'طريق الملك فهد', lamp: AMBER, mast: true, density: 1.4 },
  { id: 'kafd', ar: 'كافد', en: 'KAFD', short: 'كافد', lamp: WHITE, start: { x: 81.2, y: -453.8, yaw: 2.49 }, cars: 44 },
  { id: 'diriyah', ar: 'الدرعية', en: 'Diriyah', short: 'الدرعية', lamp: WARM, cars: 30 },
  { id: 'anas', ar: 'أنس بن مالك', en: 'Anas Bin Malik Rd', short: 'أنس بن مالك', lamp: WARM },
  { id: 'olaya', ar: 'العليا', en: 'Olaya St', short: 'العليا', lamp: WARM, start: { x: 118.5, y: -297, yaw: 1.999 } },
  { id: 'tahlia', ar: 'التحلية', en: 'Tahlia St', short: 'التحلية', lamp: WARM, start: { x: 309.8, y: 329.8, yaw: -2.708 } },
  { id: 'workshops', ar: 'الصناعية', en: 'Workshops', short: 'الصناعية', lamp: AMBER, cars: 36, start: { x: -204.4, y: 88.2, yaw: -3.099 } },
  { id: 'boulevard', ar: 'البوليفارد', en: 'Boulevard City', short: 'البوليفارد', lamp: WHITE, cars: 30, start: { x: 83.3, y: -50.5, yaw: 1.305 } },
  { id: 'masmak', ar: 'المصمك', en: 'Al Masmak', short: 'المصمك', lamp: WARM, cars: 24 },
  { id: 'stadium', ar: 'مواقف الاستاد', en: 'Stadium Car Park', short: 'الاستاد', lamp: WHITE, cars: 14 },
  { id: 'edge', ar: 'حافة العالم', en: 'Edge of the World', short: 'حافة العالم', lamp: WARM, cars: 0 },
]
export async function available(dev) {
  const ok = await Promise.all(LEVELS.map(l => (l.dev && !dev ? false : fetch(`levels/${l.id}/level.json`, { method: 'HEAD' }).then(r => r.ok, () => false)))); return LEVELS.filter((_, i) => ok[i])
}
