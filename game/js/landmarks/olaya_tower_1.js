// Olaya Towers, the taller northern twin. Shape read from photos_2020s/olaya_kingdom 08, 09, 10 and faisaliah_tahlia 09.
// Corrected Dec 2026 with photo king_fahd_road/10.jpg (Jan 2023, from the Kingdom Centre bridge), olaya_kingdom/09 (2024) and the satellite views 2023 and 2025: the map outline
// (60 x 45 m) is drawn 14 degrees off and too long. Measured: about 48 x 47 m, turned to -24 degrees, glass up to 150 m, tilted roof plate with openings 12 to 18 m above it,
// white blade 177 m (error about 5 m). Published: 203.4 m to the mast tip, 38 floors. Red light under the roof plate and white lines: photo king_fahd_road/05.jpg (Sept 2026); violet in photos of 2018 to 2024.
import { olaya, olayaMaterials } from './_south.js'
const id = 'olaya_tower_1'
export default {
  id, name_ar: 'برج العليا (الطويل)', name_en: 'Olaya Towers, taller tower', lat: 24.69744, lon: 46.68235, height: 203.4, rot: -0.1707, replaces: [1380326961],
  sources: ['https://www.openstreetmap.org/way/1380326961', 'https://en.wikipedia.org/wiki/Olaya_Towers', 'https://commons.wikimedia.org/wiki/File:Olaya_Towers_%28xiquinhosilva%29_-_Flickr.jpg', 'https://commons.wikimedia.org/wiki/File:Olaya_Towers_2024.jpeg'],
  footprint: [[28.9, 20.77], [-17.42, 32.59], [-28.9, -12.37], [17.42, -24.19]],
  materials: () => olayaMaterials(id),
  build(b, lod) { olaya(b, id, lod, { s: 1, roof: 151, blade: 177, tip: 181, mast: 203.4, crown: [18, 12], turn: -0.25, dz: -4.2 }) },
}
