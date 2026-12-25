// Plays the tracks listed in assets/music/tracks.json. To add your own: see assets/music/README.md.
// Our tracks loop without a gap and come with a second "drift layer" that is mixed in while the car slides. Any other file is just played, then the next one.
const DIR = new URL('../assets/music/', import.meta.url), clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
async function list() {
  try { const u = new URL('tracks.json', DIR), t = typeof window === 'undefined' ? await (await import('node:fs/promises')).readFile(u, 'utf8') : await (await fetch(u)).text(), j = JSON.parse(t.replace(/^\uFEFF/, '')); return (Array.isArray(j) ? j : j.tracks).filter(x => x && x.file).map((x, i) => ({ ...x, id: x.id || 't' + i, ar: x.ar || x.id || x.file.replace(/\.\w+$/, ''), bpm: +x.bpm || 0 })) } catch (e) { console.warn('music list: ' + e.message); return [] } // a typing mistake in the list must not stop the game
}
export const TRACKS = await list()

/** The key and beat of what is playing now, for the score sounds. Without music: A minor pentatonic, no waiting. */
export const KEY = {
  root: 69, scale: [0, 3, 5, 7, 10], t0: 0, beat: 0, len: 0, rate: 1,
  hz(d) { const n = this.scale.length; return 440 * 2 ** ((this.root + this.scale[((d % n) + n) % n] + 12 * Math.floor(d / n) - 69) / 12) },
  /** the next sixteenth note after time t, and the length of one */
  grid(t) { if (!this.beat) return { t, step: 0.085 }; const step = this.beat / 4, k = Math.ceil((t - this.t0) / step - 0.02); return { t: Math.max(t, this.t0 + k * step), step } },
}
const quiet = () => Object.assign(KEY, { root: 69, scale: [0, 3, 5, 7, 10], beat: 0 })

/** out = where the music goes (audio.music). All calls are safe before the first click; the sound starts when the context runs. */
export function createMusic(ctx, out) {
  const g = v => { const n = ctx.createGain(); n.gain.value = v; return n }, vol = g(1), lp = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(), layer = g(0); lp.type = 'lowpass'; lp.frequency.value = 20000; lp.Q.value = 0.7; low.type = 'lowshelf'; low.frequency.value = 110; low.gain.value = 0; lp.connect(low); low.connect(vol); layer.connect(vol); vol.connect(out)
  const cache = new Map(), load = f => { if (!cache.has(f)) { cache.set(f, fetch(new URL(f, DIR)).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.arrayBuffer() }).then(b => ctx.decodeAudioData(b)).catch(e => { cache.delete(f); throw e })) } return cache.get(f) }
  let i = 0, now = null, turn = 0, heat = 0, used = false // used: the game steers the energy; until then the track just plays as it is
  const kill = (p, t, fade = 0.25) => { if (!p) return; p.bus.gain.cancelScheduledValues(t); p.bus.gain.setTargetAtTime(0, t, fade / 3); for (const s of p.src) s.stop?.(t + fade * 2); if (p.el) setTimeout(() => { p.el.pause(); URL.revokeObjectURL(p.el.src) }, fade * 2000) }
  const paint = (k = 0.25) => { const t = ctx.currentTime, e = heat, own = used && !!now?.loop; lp.frequency.setTargetAtTime(own ? 4500 * (20000 / 4500) ** clamp(e * 1.25) : 20000, t, k); low.gain.setTargetAtTime(own ? -2.5 * (1 - e) : 0, t, k); layer.gain.setTargetAtTime(own ? e ** 1.5 : 0, t, k * 0.7) }
  const api = {
    /** play() goes on with the current track, play(2) or play('night') picks one. Resolves true once it sounds. */
    async play(k) {
      if (!TRACKS.length) return false; const n = typeof k === 'string' ? TRACKS.findIndex(t => t.id === k) : k == null ? i : ((k % TRACKS.length) + TRACKS.length) % TRACKS.length; if (n < 0) return false; if (now && n === i) return true
      const was = i, T = TRACKS[n], me = ++turn; i = n
      try {
        if (T.loop) { // [start, end] in seconds; the file has a little more music on both sides, so the format's own padding cannot make a gap
          const [a, b] = await Promise.all([load(T.file), T.layer ? load(T.layer).catch(() => null) : null]); if (me !== turn) return false; const t = ctx.currentTime + 0.06, bus = g(0), src = []; bus.connect(lp); bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(1, t + 0.05)
          const go = (b, [x, y], to) => { const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = x; s.loopEnd = y; s.connect(to); s.start(t, x); src.push(s) }; go(a, T.loop, bus); let lb = null; if (b) { lb = g(1); lb.connect(layer); go(b, T.layerLoop, lb) }
          kill(now, ctx.currentTime); now = { bus, src, loop: true, lb }; if (lb) now.src.push({ stop: t => lb.gain.setTargetAtTime(0, t - 0.4, 0.1) }); Object.assign(KEY, { root: T.root ?? 69, scale: T.scale || [0, 3, 5, 7, 10], t0: t, beat: T.bpm ? 60 / T.bpm : 0 }); for (const f of [...cache.keys()]) if (f !== T.file && f !== T.layer) cache.delete(f) // only one track stays unpacked in memory
        } else { // your own file: streamed, then the next track
          const r = await fetch(new URL(T.file, DIR)); if (!r.ok) throw new Error(T.file + ' ' + r.status); const blob = await r.blob(); if (me !== turn) return false; const el = new Audio(URL.createObjectURL(blob)), bus = g(T.gain ?? 0.9), s = ctx.createMediaElementSource(el); s.connect(bus); bus.connect(lp); el.loop = TRACKS.length < 2; el.onended = () => { if (now?.el === el) { now = null; api.next() } }; await el.play(); if (me !== turn) { el.pause(); URL.revokeObjectURL(el.src); return false } kill(now, ctx.currentTime); now = { bus, src: [], el }; quiet()
        }
        paint(0.05); return true
      } catch (e) { if (me === turn) i = was; console.warn('music: ' + e.message); return false }
    },
    stop() { turn++; kill(now, ctx.currentTime, 0.5); now = null; quiet() },
    async next() { for (let k = 1, n = TRACKS.length, i0 = i; k <= n; k++) { const me = turn + 1; if (await api.play((i0 + k) % n)) return true; if (me !== turn) return false } return false }, // a file that is missing or broken is skipped
    title: () => TRACKS[i]?.ar || '', get index() { return i }, get playing() { return !!now },
    level(v) { vol.gain.setTargetAtTime(clamp(v) ** 2, ctx.currentTime, 0.06) },
    /** 0 = cruising: softer top and bass. 1 = full slide: all open, with the drift layer. Call it every frame if you like. */
    energy(v) { v = clamp(+v || 0); if (used && (v === heat || (Math.abs(v - heat) < 0.02 && v !== 0 && v !== 1))) return; const up = v > heat; used = true; heat = v; paint(up ? 0.12 : 0.7) },
  }
  return api
}
