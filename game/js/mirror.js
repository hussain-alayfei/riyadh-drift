// The rear-view mirror: a small second picture, looking back. It is drawn only while somebody is close behind, and only every second frame.
import * as THREE from 'three'
const W = 640, H = 168, FAR = 170, damp = (k, dt) => 1 - Math.exp(-k * dt)
export function createMirror(renderer, scene, frameEl) {
  const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, colorSpace: THREE.SRGBColorSpace, internalFormat: 'RGBA8' }), cam = new THREE.PerspectiveCamera(15, W / H, 0.4, FAR), hud = new THREE.Scene(), flat = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1)
  rt.isXRRenderTarget = true // three then draws into it with the tone mapping and colours of the screen. Without this every material is compiled a second time when the mirror first opens (6 s on this PC)
  const g = new THREE.PlaneGeometry(1, 1), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)) // a mirror swaps left and right
  const quad = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { map: { value: rt.texture } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform sampler2D map; varying vec2 v; void main() { gl_FragColor = vec4(texture2D(map, v).rgb, 1.0); }' })); hud.add(quad); let on = 0, want = 0, n = 0, hold = 0
  return {
    cam, get on() { return on }, want(v) { if (v) hold = 1.6; want = v ? 1 : 0 },
    /** pools(cam, dx, dz) puts the cars that this camera sees into the drawing lists */
    draw(dt, x, y, z, yaw, h, back, pools) {
      hold -= dt; const t = want || hold > 0 ? 1 : 0; on += (t - on) * damp(9, dt); if (on < 0.02 && !t) { on = 0; if (frameEl.className) frameEl.className = ''; return } if (frameEl.className !== 'on' && t) frameEl.className = 'on'; if (!t && frameEl.className) frameEl.className = ''
      const c = Math.cos(yaw), s = Math.sin(yaw); if (n++ % 2 === 0) {
        cam.position.set(x - c * back, y + h, z + s * back); cam.lookAt(x - c * 30, y + 0.55, z + s * 30); cam.updateMatrixWorld(); pools(cam, -c, s)
        const auto = renderer.info.autoReset, tm = renderer.getRenderTarget(); renderer.info.autoReset = false; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(tm); renderer.info.autoReset = auto; pools(null)
      }
      const r = frameEl.getBoundingClientRect(), iw = innerWidth, ih = innerHeight; quad.scale.set(r.width / iw, r.height / ih, 1); quad.position.set((r.left + r.width / 2) / iw, 1 - (r.top + r.height / 2) / ih, 0)
      return true
    },
    /** while the game loads: one picture into the mirror, so nothing is prepared while driving */
    warm(x, y, z) { cam.position.set(x, y + 1.4, z); cam.lookAt(x - 30, y + 0.6, z); cam.updateMatrixWorld(); const a = renderer.getRenderTarget(), b = renderer.autoClear; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.autoClear = false; quad.scale.set(0.001, 0.001, 1); renderer.setRenderTarget(a); renderer.render(hud, flat); renderer.autoClear = b },
    /** after the street was drawn */
    show() { if (on < 0.3) return; const a = renderer.autoClear, b = renderer.info.autoReset; renderer.autoClear = renderer.info.autoReset = false; renderer.render(hud, flat); renderer.autoClear = a; renderer.info.autoReset = b },
  }
}
