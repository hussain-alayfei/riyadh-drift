// The view from the Edge of the World: a plain about 112 m below, with dry river lines, scrub and car tracks, the escarpment going on to the north and south,
// and flat-topped hills on the horizon. After photos 01, 02 and 04. Everything here is a guess of the type, not a map. The ground of the plateau behind the rim
// goes on at -0.6 m, under the level's own ground, so that the horizon is closed on that side too.
import * as K from './_kafd.js'
import * as P from './_places.js'
const inPage = typeof document !== 'undefined', [THREE, city, TX] = inPage ? await Promise.all([import('three'), import('../city.js'), import('../textures.js')]) : []
const MESAS = [[-1500, 620, 150, 95, 62], [-1950, 900, 260, 120, 78], [-2300, -500, 210, 130, 70], [-1250, -1050, 170, 80, 55], [-2900, 250, 420, 150, 85], [-880, 1250, 120, 70, 48], [-2050, -1700, 380, 160, 90]] // x, y, long and short radius, height
export default {
  id: 'edge_plain', name_ar: 'السهل تحت حافة العالم', name_en: 'Plain below the Edge of the World', lat: 24.944, lon: 45.992, height: 1, rot: 0, replaces: [], footprint: [],
  sources: ['https://en.wikipedia.org/wiki/Edge_of_the_World_(Saudi_Arabia)', 'https://commons.wikimedia.org/wiki/Category:Edge_of_the_World_(Saudi_Arabia)'],
  materials() {
    const m = (o, e = 0.9) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, envMapIntensity: e, ...o }), plain = m({}, 0.8)
    plain.onBeforeCompile = s => { s.vertexShader = 'varying vec2 vG;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vG = uv;'); s.fragmentShader = `varying vec2 vG; vec2 gN;\n${P.GLSL}
      float ln(float v, float w, float a){ return smoothstep(w + a, max(w - a, 0.0) * 0.4, abs(v - 0.5)); } // a line where the noise crosses its middle
      vec3 ground(vec2 p, float px){ vec2 w = p + 70.0 * vec2(vn(p * 0.0061), vn(p * 0.0061 + 19.0)) + 16.0 * vec2(vn(p * 0.027 + 3.0), vn(p * 0.027 + 41.0)); float big = vn(p * 0.0017 + 5.0), mid = vn(w * 0.011 + 2.0), sm = px < 6.0 ? vn(p * 0.21) : 0.5, fi = px < 0.8 ? vn(p * 1.7) : 0.5;
        vec3 c = mix(vec3(0.46, 0.265, 0.125), vec3(0.34, 0.185, 0.09), smoothstep(0.35, 0.7, big)); c = mix(c, vec3(0.56, 0.36, 0.19), smoothstep(0.52, 0.8, mid) * 0.75); c *= 0.84 + 0.2 * sm + 0.14 * fi;
        float br = 0.35 + 0.9 * vn(p * 0.05 + 8.0), r1 = ln(vn(w * 0.0031 + 11.0), 0.0075, px * 0.0031) * br, r2 = ln(vn(w * 0.0094 + 23.0), 0.012, px * 0.0094) * br * smoothstep(0.4, 0.6, vn(p * 0.004 + 31.0)), r3 = px < 5.0 ? ln(vn(w * 0.031 + 7.0), 0.028, px * 0.031) * smoothstep(0.45, 0.65, vn(p * 0.009 + 2.0)) * 0.7 : 0.0; float bank = ln(vn(w * 0.0031 + 11.0 + vec2(0.012, -0.01)), 0.02, px * 0.0031);
        c *= 1.0 - 0.3 * bank * (1.0 - r1); c = mix(c, vec3(0.60, 0.43, 0.27), clamp(r1 * 0.75 + r2 * 0.5 + r3 * 0.4, 0.0, 0.8));
        float tr = min(abs(p.y - 90.0 * sin(p.x * 0.0052) - 60.0 * sin(p.x * 0.0017 + 1.0)), abs(p.x + 420.0 - 120.0 * sin(p.y * 0.0041))); c = mix(c, vec3(0.62, 0.46, 0.30), 0.45 * smoothstep(1.8 + px, 0.4, tr) * min(1.0, 2.5 / (px + 1.0)));
        vec2 q = p / 9.0, g = floor(q); float r = h2(g + 3.0), wet = clamp(r1 + r2 + bank, 0.0, 1.0); vec2 o = vec2(h2(g + 9.0), h2(g + 17.0)) * 0.6 + 0.2; float d = length((fract(q) - o) * 9.0) - (0.4 + 1.1 * h2(g + 27.0) * h2(g + 31.0)) * (0.75 + 0.5 * vn(q * 26.0)); c = mix(c, vec3(0.085, 0.075, 0.035), 0.75 * smoothstep(px, -px * 0.4 - 0.3, d) * step(0.9 - 0.45 * wet - 0.2 * step(0.62, vn(p * 0.006 + 13.0)), r) * min(1.0, 3.0 / (px + 0.1))); return c; }
      float hill(vec2 p){ vec2 w = p + 16.0 * vec2(vn(p * 0.027 + 3.0), vn(p * 0.027 + 41.0)); return vn(w * 0.011 + 2.0) * 22.0 + vn(w * 0.05) * 3.5; }\n` + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n { vec2 f = fwidth(vG); diffuseColor.rgb *= ground(vG, max(f.x, f.y)); }').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { float e = 2.0; float hc = hill(vG); vec2 g = vec2(hill(vG + vec2(e, 0.0)) - hc, hill(vG + vec2(0.0, e)) - hc) / e; normal = normalize(normal + (viewMatrix * vec4(-g.x, 0.0, g.y, 0.0)).xyz * 0.9); }') }
    plain.customProgramCacheKey = () => 'edge_plain_ground'; const sand = TX.sand(); delete sand.metalnessMap
    return { edge_plain_ground: city.cityLit(plain, { near: 0 }), edge_plain_rock: city.cityLit(m({ ...P.rockTex(TX), normalScale: new THREE.Vector2(1.5, 1.5) }), { near: 0 }), edge_plain_top: city.cityLit(m(sand, 1), { near: 0 }) }
  },
  build(b, lod) {
    const far = lod === 1, gr = b('edge_plain_ground'), rock = far ? gr : b('edge_plain_rock'), top = far ? null : b('edge_plain_top'), F = -112
    const radii = far ? [30, 400, 2000, 7800] : [30, 90, 160, 260, 400, 600, 900, 1350, 2000, 3000, 4800, 7800], m = far ? 24 : 72, s0 = gr.count; for (const r of radii) for (let i = 0; i <= m; i++) { const a = 1.35 + (i / m) * (6.2832 - 2.7), x = r * Math.cos(a), y = r * Math.sin(a), h = F + (r > 80 && r < 5000 ? (P.n2(x / 130, y / 130) - 0.5) * 7 : 0); gr.v(x, h, -y, 0, 1, 0, x, y, 1, 1, 1) }
    for (let j = 0; j < radii.length - 1; j++) for (let i = 0; i < m; i++) { const a = s0 + j * (m + 1) + i, c = a + m + 1; gr.tri(a, c, a + 1); gr.tri(a + 1, c, c + 1) }
    if (far) return
    const slab = (q, h) => { const s = top.count; q.forEach(([x, y]) => top.v(x, h, -y, 0, 1, 0, x / 4, y / 4, 0.92)); top.tri(s, s + 1, s + 2); top.tri(s, s + 2, s + 3) }
    // the escarpment goes on: nearer parts with narrow columns, then wider ones
    for (const d of [1, -1]) { const L = d > 0 ? [[-150, 420, 60], [40, 640, 0], [-210, 900, 0], [-60, 1240, 0], [-420, 1650, 0], [-300, 2200, 0], [-900, 2900, 0]] : [[-90, -390, 60], [60, -600, 0], [-170, -880, 0], [20, -1200, 0], [-340, -1600, 0], [-200, -2150, 0], [-760, -2900, 0]]
      const pts = []; for (let y = 168; y <= 230; y += 3) pts.push([P.rimX(d * y), d * y]); let c = pts[pts.length - 1]; for (const [x, y] of L) { const l = Math.hypot(x - c[0], y - c[1]), k = Math.ceil(l / 14); for (let i = 1; i <= k; i++) { const t = i / k, e = t * t * (3 - 2 * t), Y = c[1] + (y - c[1]) * t; pts.push([c[0] + (x - c[0]) * e - 46 * (P.n2(Y / 55, 7.7) - 0.5) - 20 * (P.n2(Y / 21, 2.2) - 0.5), Y]) } c = [x, y] }
      for (const [i0, i1, w, k] of [[0, 48, 14, 2], [48, 105, 30, 3], [105, pts.length - 1, 60, 4]]) { const seg = pts.slice(i0, i1 + 1); if (d < 0) seg.reverse(); const G = P.cliff(rock, seg, { w, k, seed: 40 + i0 + d, rows: k > 2 ? 1 : 2, top: -0.5, foot: F, scree: top }); for (let i = 0; i < G.length - 1; i++) { const a = G[i][0], e = G[i + 1][0], s = top.count; for (const v of [a, [2600, -0.6, a[2]], [2600, -0.6, e[2]], e]) top.v(v[0], v === a || v === e ? v[1] : -0.6, v[2], 0, 1, 0, v[0] / 4, -v[2] / 4, 0.92); top.tri(s, s + 1, s + 2); top.tri(s, s + 2, s + 3) } }
    }
    slab([[-1, -172], [2600, -172], [2600, 172], [-1, 172]], -0.6)
    MESAS.forEach(([x, y, a, c, h], i) => { const n = 22, ring = Array.from({ length: n }, (_, k) => { const t = (-k / n) * 6.2832, q = 0.72 + 0.56 * P.n2(k * 0.8, i * 3.3); return [x + a * q * Math.cos(t), y + c * q * Math.sin(t)] }), G = P.cliff(rock, ring, { w: 60, k: 4, seed: 70 + i, closed: true, top: F + h, wall: -h * 0.45, foot: F - 1, spread: h * 1.5, rows: 2, scree: top }), s = rock.count; rock.v(x, F + h + 1, -y, 0, 1, 0, 0, 0, ...P.lin('#c39a68')); G.forEach(q => rock.v(q[0][0], q[0][1], q[0][2], 0, 1, 0, q[0][0] / 8, q[0][2] / 8, ...P.lin('#bd9262'))); for (let k = 0; k < G.length; k++) rock.tri(s, s + 1 + ((k + 1) % G.length), s + 1 + k) })
  },
}
