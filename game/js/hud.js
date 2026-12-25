// What is drawn over the picture while driving: speed, score, street name, map.
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), nf = v => Math.round(v).toLocaleString('en-US')
const txt = (id, v) => { const e = $(id); if (e.textContent !== v) e.textContent = v }, cls = (id, v) => { const e = $(id); if (e.className !== v) e.className = v }
export function createHud() {
  const m = $('mini').getContext('2d'), S = 440; let toastT = 0, sayT = 0, map = null, box = null, places = [], street = '', nameT = 0
  return {
    toast(t, best) { $('toast').textContent = t; $('toast').className = 'on' + (best ? ' best' : ''); toastT = 1.7 },
    /** a line somebody says: police = through the loudspeaker */
    say(t, police) { txt('say', t); cls('say', 'on' + (police ? ' police' : '')); sayT = 2.2 + t.length * 0.05 },
    /** 0..5 how much the police wants you; flash = lights on */
    heat(n, flash) { cls('heat', n > 0 ? 'on h' + Math.round(n) + (flash ? ' go' : '') : '') },
    caught(t, s) { const e = $('caught'); if (!t) return cls('caught', ''); e.firstElementChild.textContent = t; e.lastElementChild.textContent = s; cls('caught', 'on') },
    level(img, b, pl) { map = img; box = b; places = pl || []; street = ''; cls('street', '') },
    name(r) { const k = r ? r.ar + r.en : ''; if (k === street) return; street = k; nameT = 0; if (!r) return cls('street', ''); $('street').innerHTML = ''; const a = document.createElement('b'), e = document.createElement('span'); a.textContent = r.ar || r.en; e.textContent = r.ar ? r.en || '' : ''; e.lang = 'en'; e.dir = 'ltr'; $('street').append(a, e); $('street').className = 'on' },
    update(dt, { car, score, x, z, yaw, redline, cones, traffic, night }) {
      txt('kmh', String(Math.round(car.speed * 3.6))); txt('gear', car.gear < 0 ? 'R' : String(car.gear)); const r = clamp(car.rpm / redline, 0, 1); $('rev').firstElementChild.style.transform = `scaleX(${r.toFixed(3)})`; cls('rev', r > 0.88 ? 'hot' : ''); txt('total', nf(score.total)); txt('best', nf(score.best))
      cls('drift', score.active ? 'on' : ''); if (score.active) { txt('run', nf(score.run)); txt('mult', '×' + score.mult); txt('deg', Math.round(score.angle) + '°'); $('arc').style.strokeDasharray = `${clamp(score.angle / 70, 0.01, 1) * 100} 200` } if (toastT > 0 && (toastT -= dt) <= 0) cls('toast', ''); if (sayT > 0 && (sayT -= dt) <= 0) cls('say', ''); nameT += dt
      if (!map) return; const k = 2.1; m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 1; m.fillStyle = '#d6c2a0'; m.fillRect(0, 0, S, S); m.translate(S / 2, S * 0.6); m.rotate(yaw - Math.PI / 2); m.scale(k, k)
      // only the part of the picture that can be seen
      const ppm = map.width / (box[2] - box[0]), R = 190, sx = clamp((x - R - box[0]) * ppm, 0, map.width), sy = clamp((box[3] + z - R) * ppm, 0, map.height), ex = clamp((x + R - box[0]) * ppm, 0, map.width), ey = clamp((box[3] + z + R) * ppm, 0, map.height); if (ex > sx && ey > sy) m.drawImage(map, sx, sy, ex - sx, ey - sy, sx / ppm + box[0] - x, sy / ppm - box[3] - z, (ex - sx) / ppm, (ey - sy) / ppm)
      if (night) { m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 0.55 * night; m.fillStyle = '#101c30'; m.fillRect(0, 0, S, S); m.globalAlpha = 1; m.translate(S / 2, S * 0.6); m.rotate(yaw - Math.PI / 2); m.scale(k, k) }
      m.fillStyle = '#e4571b'; for (const c of cones) { m.beginPath(); m.arc(c.x - x, c.z - z, 1.5, 0, 7); m.fill() } const car0 = night > 0.5 ? '#ffe3a6' : '#3a4654'; for (const c of traffic || []) { m.fillStyle = c.siren ? (Math.floor(performance.now() / 180) % 2 ? '#e0202a' : '#1f5bff') : car0; if (Math.abs(c.x - x) < 130 && Math.abs(c.z - z) < 130) { m.beginPath(); m.arc(c.x - x, c.z - z, c.siren ? 3.4 : 1.7, 0, 7); m.fill() } }
      m.font = '600 11px Plex'; m.textAlign = 'center'; for (const p of places) { const X = p.x - x, Z = -p.y - z; if (Math.hypot(X, Z) > 125) continue; m.save(); m.translate(X, Z); m.rotate(-(yaw - Math.PI / 2)); m.fillStyle = '#0b56a6'; m.strokeStyle = 'rgba(255,255,255,.92)'; m.lineWidth = 3; m.strokeText(p.ar, 0, 0); m.fillText(p.ar, 0, 0); m.restore() }
      m.setTransform(1, 0, 0, 1, S / 2, S * 0.6); m.fillStyle = '#0b56a6'; m.strokeStyle = '#fff'; m.lineWidth = 5; m.lineJoin = 'round'; m.beginPath(); m.moveTo(0, -24); m.lineTo(17, 19); m.lineTo(0, 10); m.lineTo(-17, 19); m.closePath(); m.stroke(); m.fill()
    },
  }
}
