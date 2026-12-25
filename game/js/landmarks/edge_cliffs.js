// Edge of the World (Jebel Fihrayn, on the Tuwaiq escarpment): the plateau (height 0, east of x = 0) ends in a broken cliff of layered orange limestone with
// vertical cracks, free-standing pillars and a slope of rubble, 112 m down to the plain. After photos_2020s/edge_of_the_world/01 to 04. Guesses: the exact
// line of the rim, the depth, the layers and where the pillars stand; it is a type, not a survey of the place. Loose stones lie along the rim.
import * as K from './_kafd.js'
import * as P from './_places.js'
const inPage = typeof document !== 'undefined', [THREE, city, TX] = inPage ? await Promise.all([import('three'), import('../city.js'), import('../textures.js')]) : []
const PILLARS = [[-31, 19, 6.6, -4], [-47, -41, 8, -1.5], [-61, -49, 6, -8], [-108, 121, 7.5, -12], [-88, -112, 6, -20], [-27, 79, 5, -17]] // x, y, radius, top
export default {
  id: 'edge_cliffs', name_ar: 'جرف حافة العالم', name_en: 'Edge of the World cliffs', lat: 24.944, lon: 45.992, height: 1, rot: 0, replaces: [],
  sources: ['https://en.wikipedia.org/wiki/Edge_of_the_World_(Saudi_Arabia)', 'https://commons.wikimedia.org/wiki/Category:Edge_of_the_World_(Saudi_Arabia)'], footprint: [[-0.5, -172], [-0.5, 172], [-1.4, 172], [-1.4, -172]], // a thin line under the stones
  materials() { const m = (o, e) => city.cityLit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, envMapIntensity: e, ...o }), { near: 0 }), sand = TX.sand(); delete sand.metalnessMap
    return { edge_cliffs_rock: m({ ...P.rockTex(TX), normalScale: new THREE.Vector2(1.5, 1.5) }, 0.9), edge_cliffs_top: m(sand, 1) } },
  build(b, lod) {
    const far = lod === 1, rock = b('edge_cliffs_rock'), top = far ? rock : b('edge_cliffs_top'), path = [], st = far ? 7 : 1; for (let y = -172; y <= 172.01; y += st) path.push([P.rimX(y), y]) // northwards: the drop is on the left
    const lift = p => { const d = Math.max(0, -p[0] - 14); return Math.min(1.8, d * 0.035) + (P.n2(p[0] / 9, p[1] / 9) - 0.7) * Math.min(1, d / 10) * 0.9 - 0.12 }
    const G = P.cliff(rock, path, far ? { w: 34, k: 4, rows: 1, seed: 3, tops: lift } : { w: 7.4, seed: 3, tops: lift, scree: top }), S = P.lin('#f4e6cb'), Q = P.lin('#ffffff')
    const row = (c, t) => { const x = c[0] + (2 - c[0]) * t, y = -c[2], h = t === 0 ? c[1] : t === 1 ? -0.25 : x > -1 ? -0.02 : lift([x, y]) * Math.min(1, (-x - 1) / 4 + 0.05), k = Math.min(1, t * 2), d = (0.82 + 0.3 * P.n2(x / 4, y / 4)); return [x, h, -y, S.map((v, i) => (v * (1 - k) + Q[i] * k) * d)] }
    const T = far ? [0, 1] : [0, 0.1, 0.25, 0.45, 0.7, 0.88, 1], g = G.map(c => T.map(t => row(c[0], t)))
    for (let i = 0; i < g.length - 1; i++) for (let j = 0; j < T.length - 1; j++) { const q = [g[i][j], g[i][j + 1], g[i + 1][j + 1], g[i + 1][j]], s = top.count, n = K.unit(K.cross(K.sub(q[1], q[0]), K.sub(q[3], q[0]))); q.forEach(v => top.v(v[0], v[1], v[2], n[0], Math.abs(n[1]) + 0.6, n[2], v[0] / 4, -v[2] / 4, ...v[3])); top.tri(s, s + 1, s + 2); top.tri(s, s + 2, s + 3) }
    PILLARS.forEach(([x, y, r, h], i) => { const m = far ? 6 : 14, ring = Array.from({ length: m }, (_, k) => { const a = (-k / m) * 6.2832, q = r * (0.8 + 0.4 * P.n2(k * 0.9, i * 5)); return [x + q * Math.cos(a), y + q * 1.15 * Math.sin(a)] }), C = P.cliff(rock, ring, { w: far ? 12 : 6, k: far ? 3 : 1, rows: far ? 1 : 3, seed: 20 + i, closed: true, top: h, wall: -74 - h, spread: 40, scree: far ? null : top }), s = rock.count, c = [0, 1, 2].map(k => C.reduce((t, q) => t + q[0][k], 0) / C.length); rock.v(c[0], c[1] + 0.7, c[2], 0, 1, 0, c[0] / 8, c[2] / 8, ...P.lin('#d9c096')); C.forEach(q => rock.v(q[0][0], q[0][1], q[0][2], 0, 1, 0, q[0][0] / 8, q[0][2] / 8, ...P.lin('#cdb086'))); for (let k = 0; k < C.length; k++) rock.tri(s, s + 1 + ((k + 1) % C.length), s + 1 + k) })
    if (far) return
    const R = P.rnd(12); for (let y = -171; y < 171; y += 0.9 + R() * 1.2) { const r = 0.38 + R() * R() * 0.6; P.stone(rock, -0.95 + (R() - 0.5) * 0.5, r * 0.18, y, r, Math.floor(y * 7 + 5000), P.lin(['#dcc6a0', '#cba676', '#c08e58'][Math.floor(R() * 3)])) } // low stones along the rim
    for (let i = 0; i < 90; i++) { const y = -168 + R() * 336, x0 = P.rimX(y), x = x0 + 1.5 + R() * Math.max(0, -x0 - 4), r = 0.2 + R() * R() * 1.3; if (x < -2) P.stone(rock, x, lift([x, y]) * Math.min(1, (-x - 1) / 4 + 0.05) + r * 0.15, y, r, i, P.lin('#d3b98f')) } // on the headlands
    for (let i = 0; i < 70; i++) { const y = -165 + R() * 330, x = P.rimX(y) - 42 - R() * 34, r = 1 + R() * R() * 5; P.stone(rock, x, -101 - R() * 9, y, r, 300 + i, P.lin('#a87547')) } // fallen blocks at the foot
  },
}
