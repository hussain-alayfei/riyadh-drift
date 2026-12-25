// The sky of Riyadh: dusty afternoon and city night, mixed by NIGHT.
import * as THREE from 'three'
import { NIGHT } from './shared.js'
export function skyMaterial(sun) {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: { value: sun }, disc: { value: 1 }, gnd: { value: 0 }, uNight: NIGHT }, vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 d; uniform vec3 sun; uniform float disc, gnd, uNight;
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.0-15.0)+10.0); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
      float fb(vec2 p){ mat2 m = mat2(0.8, 0.6, -0.6, 0.8); float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p = m * p * 2.07 + 5.3; a *= 0.5; } return s; }
      void main(){ vec3 v = normalize(d); float y = max(v.y, 0.0), s = max(dot(v, sun), 0.0);
        vec3 c = mix(vec3(0.70, 0.655, 0.60), vec3(0.42, 0.54, 0.70), smoothstep(0.0, 0.20, y)); c = mix(c, vec3(0.155, 0.275, 0.50), smoothstep(0.10, 0.85, y));
        vec2 q = v.xz / (v.y + 0.16); float cl = smoothstep(0.50, 0.86, fb(q * vec2(0.7, 1.7) + 14.0)) * smoothstep(0.03, 0.30, y); c = mix(c, vec3(0.86, 0.85, 0.84), cl * 0.42);
        c += vec3(1.0, 0.80, 0.55) * (pow(s, 6.0) * 0.20 + pow(s, 60.0) * 0.45) * (0.5 + 0.5 * disc) + vec3(1.0, 0.93, 0.8) * smoothstep(0.99975, 0.99992, s) * 14.0 * disc;
        if (gnd > 0.5) c = mix(c, vec3(0.30, 0.265, 0.22), smoothstep(0.0, -0.05, v.y)); else c = mix(c, vec3(0.70, 0.655, 0.60), smoothstep(0.0, -0.02, v.y));
        if (uNight > 0.001) { // city night: warm haze low down, deep blue above, a few stars, a half moon
          vec3 nc = mix(vec3(0.115, 0.082, 0.058), vec3(0.020, 0.026, 0.046), smoothstep(0.0, 0.22, y)); nc = mix(nc, vec3(0.0045, 0.0075, 0.018), smoothstep(0.10, 0.75, y)); nc += vec3(0.05, 0.036, 0.024) * cl * 0.30;
          vec3 g = v * 240.0, gi = floor(g); float st = h(gi.xy + gi.z * 17.0); nc += vec3(0.8, 0.85, 1.0) * step(0.9975, st) * smoothstep(0.45, 0.1, length(fract(g) - 0.5)) * smoothstep(0.12, 0.5, y) * 0.5;
          vec3 mo = normalize(vec3(-0.52, 0.55, -0.65)); float md = dot(v, mo); nc += vec3(0.95, 0.93, 0.85) * smoothstep(0.99991, 0.99995, md) * (1.0 - smoothstep(0.99991, 0.99996, dot(v, normalize(mo + vec3(0.0065, 0.004, 0.0))))) * 1.4 * disc + vec3(0.10, 0.11, 0.13) * pow(max(md, 0.0), 700.0) * disc;
          if (gnd > 0.5) nc = mix(nc, vec3(0.060, 0.046, 0.034), smoothstep(0.0, -0.05, v.y)); else nc = mix(nc, vec3(0.115, 0.082, 0.058), smoothstep(0.0, -0.02, v.y));
          c = mix(c, nc, uNight); }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })
}
