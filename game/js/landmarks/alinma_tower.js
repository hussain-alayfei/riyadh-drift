// Alinma Tower, UNDER CONSTRUCTION. Planned: 213 m, 42 floors, SOM (published). Built here as last seen: satellite view of 12 Sept 2025, frame about 130 m
// high (measured against the 126 m wall of the SAB tower on the same picture), dark upright fins on the lowest 44 m, red work platforms above, bare frame, cranes.
// Frame, slanted columns over the ground floor, green nets, crane places: ArchUp photos of 20 Jan and 20 Apr 2025. No newer picture found: today it is higher.
// Guess: number of columns, the cores, the back. Place read from the satellite view, error about 5 m. When it is finished, this file needs a new shape.
import * as M from './_kf.js'
const { lin, walls, lid, slab, cube, box4, along, bar } = M
const X = 23.5, Y = 18.5, F = 4.65, G0 = 16, N = 25, TOPF = G0 + (N - 1) * F, CLAD = 44, CON = lin('#a39d92'), CON2 = lin('#8a857b'), BRONZE = lin('#5a4a3c'), RED = lin('#a5382c'), NET = lin('#5f7d68'), YEL = lin('#d2a53a'), STEEL = lin('#8b3a30')
/** lattice arm from A to B: chords and zigzag */
const lattice = (t, A, B, w, step, col) => { const d = B.map((v, i) => v - A[i]), l = Math.hypot(...d), n = Math.round(l / step), up = Math.abs(d[1]) / l > 0.8, S = up ? [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, c]) => [a * w, 0, c * w]) : [[0, w, 0], [-d[2] / l * w, -w * 0.6, d[0] / l * w], [d[2] / l * w, -w * 0.6, -d[0] / l * w]], P = (k, i) => A.map((v, q) => v + (d[q] * k) / n + S[i][q]); S.forEach((_, i) => { bar(t, P(0, i), P(n, i), 0.28, 0.28, col); for (let k = 0; k < n; k++) bar(t, P(k, i), P(k + 1, (i + (k % 2 ? S.length - 1 : 1)) % S.length), 0.14, 0.14, col) }) }
export const crane = (t, L, x, y, h, a, tilt, lod) => { const top = [x, h, -y], c = Math.cos(a), s = Math.sin(a), J = 44, tip = [x + c * J * Math.cos(tilt), h + J * Math.sin(tilt), -y - s * J * Math.cos(tilt)], back = [x - c * 13, h + 1, -y + s * 13]; if (lod) { bar(t, [x, 0, -y], top, 1.6, 1.6, YEL); bar(t, top, tip, 1.2, 1.2, YEL); bar(t, top, back, 1.6, 1.6, YEL); return } lattice(t, [x, 0, -y], top, 0.95, 4, YEL); lattice(t, top, tip, 0.8, 3.4, STEEL); lattice(t, top, back, 0.8, 3.4, YEL); cube(t, x, y, h - 1, 2.6, 2.6, 2.6, YEL, a); bar(t, back, [back[0], back[1] - 3.4, back[2]], 2.6, 1.8, CON2, true); const apex = [x - c * 2, h + 10, -y + s * 2]; bar(t, top, apex, 0.5, 0.5, YEL); bar(t, apex, tip, 0.12, 0.12, YEL); bar(t, apex, back, 0.12, 0.12, YEL); const hook = tip.map((v, i) => top[i] + (v - top[i]) * 0.8); bar(t, hook, [hook[0], hook[1] - 26, hook[2]], 0.1, 0.1, CON2); L.box(tip[0], tip[1] + 0.8, tip[2], 0.7, 0.7, 0.7); L.box(apex[0], apex[1] + 0.3, apex[2], 0.7, 0.7, 0.7) }
export default {
  id: 'alinma_tower', name_ar: 'برج قيد الإنشاء', name_en: 'Alinma Tower (under construction)', lat: 24.8211, lon: 46.61783, height: 170, rot: 0.4, replaces: [],
  sources: ['https://www.skyscrapercenter.com/building/alinma-bank-tower/48678', 'https://archup.net/external-cladding-work-begins-on-alinma-tower-in-riyadh/', 'https://archup.net/important-developments-in-the-alinma-tower-project-in-al-yasmin-district-north-of-riyadh'],
  footprint: box4(-X, X, -Y, Y), walls: [box4(-X, X, -Y, Y), box4(-X - 9, X + 14, -Y - 11, Y + 10)],
  materials: () => ({
    alinma_tower_frame: M.kit.solid({ color: '#ffffff', rough: 0.9 }),
    alinma_tower_work: M.kit.solid({ color: '#d8d8cf', rough: 0.5, glow: 5, glowColor: '#e8f1ff' }),
    alinma_tower_red: M.kit.solid({ color: '#b04038', rough: 0.5, glow: 5, glowColor: '#ff2a18' }),
  }),
  build(b, lod) {
    const t = b('alinma_tower_frame'), L = lod ? t : b('alinma_tower_work'), R = lod ? t : b('alinma_tower_red'), fl = { flat: true }, cx = [-22, -13.2, -4.4, 4.4, 13.2, 22], cy = [-17, -5.7, 5.7, 17], O = box4(-X, X, -Y, Y)
    // floors, columns, two cores
    for (let f = 0; f < N; f += lod ? 3 : 1) { const y = G0 + f * F; slab(t, O, y - 0.55, y, f % 2 ? CON : CON2) }
    for (const x of cx) for (const y of cy) { if (Math.abs(x) < 20 && Math.abs(y) < 10) continue; if (lod && Math.abs(x) < 20 && Math.abs(x) > 5) continue; cube(t, x, y, G0, 1.4, TOPF - G0 + (lod ? 0 : 2.6), 1.4, CON, 0, 15) }
    for (const x of [-8, 8]) { walls(t, M.rect(12, 14, x, 0), 0, TOPF + 6, { ...fl, col: CON2 }); lid(t, M.rect(12, 14, x, 0), TOPF + (lod ? 6 : 3), true, CON2); if (!lod) walls(t, M.rect(10.8, 12.8, x, 0), TOPF + 3, TOPF + 6, { ...fl, inside: true, col: CON2 }) }
    // over the ground floor the columns lean inwards
    for (const x of cx) for (const s of [-1, 1]) { const x0 = x * 0.72; bar(t, [x0, 0, s * 12.5], [x, G0 - 0.5, s * 17], 1.8, 1.8, CON) } walls(t, box4(-15, 15, -10, 10), 0, G0 - 0.5, { ...fl, col: CON2 }); slab(t, box4(-X + 3, X - 3, -Y + 2.5, Y - 2.5), 8.6, 9.2, CON)
    // cladding: upright fins on the lower floors, on the road side and the south
    walls(t, M.grow(O, 0.3), G0 - 1, CLAD, { ...fl, col: lin('#3d3732'), skip: (i, p, q) => p[1] > 0 && q[1] > 0 }); if (!lod) for (const p of along(O, 1.45)) if (p.ny < 0.5) cube(t, p.x + p.nx * 0.55, p.y + p.ny * 0.55, G0 - 1, 0.35, CLAD - G0 + 1, 0.7, BRONZE, p.a, 31)
    // red work platforms and nets
    for (const y of [CLAD + 9.5, CLAD + 32.6, TOPF - 5]) { walls(t, M.grow(O, 1.6), y, y + 1.3, { ...fl, col: RED }); lid(t, M.grow(O, 1.6), y, true, RED); lid(t, M.grow(O, 1.6), y - 0.1, false, RED) } walls(t, M.grow(O, 0.5), TOPF - 13, TOPF - 7, { ...fl, col: NET, skip: (i, p, q) => p[0] > 20 && q[0] > 20 })
    crane(t, R, -X - 3.4, -6, 168, 2.3, 0.62, lod); crane(t, R, X + 3.4, 7, 152, -0.7, 0.3, lod)
    if (lod) return
    for (const p of along(O, 3)) cube(t, p.x, p.y, TOPF, 0.1, 1.3, 0.1, YEL, 0, 15); for (const p of along(O, 4.4)) if (Math.floor(p.x * 3 + p.y) % 3) cube(t, p.x, p.y, TOPF - F, 0.15, F + 2, 0.15, CON2, 0, 15)
    // hoist on the road side, work lamps on the bare floors
    lattice(t, [-X - 1.8, 0, -8], [-X - 1.8, TOPF, -8], 0.8, 4, STEEL); cube(t, -X - 3.4, 8, 60, 1.6, 3, 2.6, RED); for (let f = 7; f < N - 1; f++) for (let i = 0; i < 5; i++) if ((f * 7 + i * 3) % 5 < 2) for (const s of [-1, 1]) cube(L, -17.6 + i * 8.8, s * 17.6, G0 + f * F + 3.6, 1.1, 0.35, 0.35)
    // fence around the site, containers
    const W = box4(-X - 9, X + 14, -Y - 11, Y + 10); walls(t, W, 0, 2.6, { ...fl, col: lin('#7d6a54') }); walls(t, W, 0, 2.6, { ...fl, inside: true, col: lin('#7d6a54') }); for (let i = 0; i < 4; i++) cube(t, X + 8, -20 + i * 7.5, 0, 2.5, 2.6, 6, i % 2 ? lin('#d9dbd6') : lin('#3e6a8e'))
  },
}
