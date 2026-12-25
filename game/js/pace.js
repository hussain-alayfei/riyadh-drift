// Keeps the picture at 60 a second: measures how long the graphics chip needs, and draws a little less sharp when pictures come late.
// The old rule waited until every seventh picture was late; now a few late ones are enough, and the new size is worked out, not guessed.
const LATE = 22, WINDOW = 60, AIM = 12.6, FIXED = 0.22 // ms, pictures, ms, share of the time that does not depend on the size
/** the size (0.6 to 1 of full) that brings t milliseconds at size s down to AIM */
export const fit = (t, s, min = 0.6, most = 0.16) => Math.max(min, s - most, Math.min(1, s * Math.sqrt(Math.max(0.05, AIM - FIXED * t) / ((1 - FIXED) * t))))
export function createPace(min = 0.6) {
  let n = 0, late = 0, rest = 0; const G = [], mid = k => { const a = [...G].sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * k))] }
  return {
    /** one measured time of the graphics chip in ms */
    gpu(t) { if (t > 0 && t < 200) { G.push(t); if (G.length > 24) G.shift() } },
    get time() { return G.length > 5 ? mid(0.5) : 0 },
    /** one picture: raw = ms since the last one, s = size now. Gives the new size, or 0 when it can stay */
    frame(raw, s) {
      if (raw > 100) return 0; n++; if (raw > LATE) late++; if (n < WINDOW) return 0
      const many = late, t = G.length > 5 ? mid(0.75) : 0; n = late = 0; if (rest > 0) { rest--; return 0 }
      if (many < 3 || s <= min) return 0; if (t && t < 12.8) return 0 // late for another reason: a smaller picture would not help
      const q = t ? Math.min(fit(t, s, min), s - 0.04) : s - (many > 20 ? 0.15 : 0.08); rest = 1; G.length = 0; return Math.max(min, Math.round(q * 100) / 100)
    },
    /** in the menu: a chip with much time to spare may draw sharper again */
    up(s) { const t = G.length > 12 ? mid(0.75) : 99; if (s >= 1 || t > 8.5) return 0; G.length = 0; return Math.min(1, Math.round((s + 0.08) * 100) / 100) },
  }
}
/** true once when the browser itself holds the page at 30 pictures a second (Energy Saver on a low battery): steady 33 ms although the chip has time */
export function createHeld(need = 300) {
  let n = 0, odd = 0, told = false
  return (raw, chip) => { if (told || !raw) return false; if (raw > 30 && raw < 37 && chip < 15.5) n++; else if (++odd > 6) n = odd = 0; if (n < need) return false; return (told = true) }
}
/** times every sixth picture on the graphics chip; does nothing where the browser cannot */
export function chipTimer(gl, got) {
  const X = gl.getExtension('EXT_disjoint_timer_query_webgl2'), wait = []; let k = 0, on = null; if (!X) return { begin() { }, end() { } }
  return {
    begin() { if (gl.getParameter(X.GPU_DISJOINT_EXT)) { for (const q of wait) gl.deleteQuery(q); wait.length = 0 } while (wait.length && gl.getQueryParameter(wait[0], gl.QUERY_RESULT_AVAILABLE)) { const q = wait.shift(); got(gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q) } if (++k % 6 || wait.length > 3) return; on = gl.createQuery(); gl.beginQuery(X.TIME_ELAPSED_EXT, on) },
    end() { if (!on) return; gl.endQuery(X.TIME_ELAPSED_EXT); wait.push(on); on = null },
  }
}
