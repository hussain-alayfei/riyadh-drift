// Olaya Towers, the shorter southern twin, mirrored: its open white spine faces the other tower.
// Corrected Dec 2026 with photo king_fahd_road/10.jpg (Jan 2023, from the Kingdom Centre bridge), olaya_kingdom/09 (2024) and the satellite views 2023 and 2025: the map outline
// (60 x 45 m) is drawn 14 degrees off and too long. Measured: about 48 x 47 m, turned to -24 degrees, glass up to 141 m, tilted roof plate with openings 9 to 15 m above it,
// white blade 163 m (error about 5 m). Published: 166.3 m, 34 floors. Red light under the roof plate and white lines: photo king_fahd_road/05.jpg (Sept 2026); violet in photos of 2018 to 2024.
import { olaya, olayaMaterials } from './_south.js'
const id = 'olaya_tower_2'
export default {
  id, name_ar: 'برج العليا (القصير)', name_en: 'Olaya Towers, shorter tower', lat: 24.69688, lon: 46.68221, height: 166.3, rot: -0.1707, replaces: [1380326962],
  sources: ['https://www.openstreetmap.org/way/1380326962', 'https://en.wikipedia.org/wiki/Olaya_Towers', 'https://commons.wikimedia.org/wiki/File:Olaya_Towers_%28xiquinhosilva%29_-_Flickr.jpg'],
  footprint: [[28.9, 16.57], [-17.42, 28.39], [-28.9, -16.57], [17.42, -28.39]],
  materials: () => olayaMaterials(id),
  build(b, lod) { olaya(b, id, lod, { s: -1, roof: 142, blade: 163, tip: 166.3, crown: [9, 15], turn: -0.25 }) },
}
