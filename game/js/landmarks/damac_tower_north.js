// DAMAC Towers, north building: same design as the south one (satellite views 2023 and 2025), a little shorter. See damac_tower_south.js for what is measured and what
// is a guess. Height 142 m to the mast (published list). Road on the +y side, north is -x.
import { tower, looks } from './damac_tower_south.js'
import { pairs, ccw } from './_kf.js'
const FOOT = pairs([-22.49, -17.14, -22.49, 16.75, 22.76, 16.64, 22.66, -16.26])
export default {
  id: 'damac_tower_north', name_ar: 'داماك تاورز (الشمالي)', name_en: 'DAMAC Towers, north', lat: 24.7096, lon: 46.67243, height: 142, rot: -1.1633, replaces: [1012414579],
  sources: ['https://www.openstreetmap.org/way/1012414579', 'https://commons.wikimedia.org/wiki/Category:King_Fahd_Road,_Riyadh'],
  footprint: FOOT, materials: () => looks('damac_tower_north', 81),
  build(b, lod) { tower(b, lod, 'damac_tower_north', { X: 22.4, Y: 9.2, y0: -4, T: 134, H: 142, foot: ccw(FOOT) }) },
}
