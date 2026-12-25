"""Composes, mixes and masters the game's own music from maths. No samples, no outside melodies.

    uv run --offline --with numpy --with scipy python -X utf8 tools/make_music.py drift     (or riyadh, night; each takes about half a minute)
    uv run --offline --with numpy --with scipy python -X utf8 tools/make_music.py list      writes tracks.json, keeps the tracks you added

Every track is built on a circle: tails that pass the end come back at the start, so the loop has no gap. The file holds a little more music on both
sides of the loop, so the padding of the sound format cannot be heard. Each track also gets an 8-bar "drift layer" that the game mixes in while sliding.
Harmony repeats every 8 bars in all sections, so the layer fits everywhere. ffmpeg must be installed.
"""
import json, os, subprocess, sys, tempfile
from functools import lru_cache
import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, lfilter, oaconvolve, sosfilt

SR, PAD = 48000, 0.25
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets', 'music')
RNG = np.random.default_rng(1446)
TAU = 2 * np.pi
hz = lambda m: 440.0 * 2 ** ((m - 69) / 12)
T = lambda sec: np.arange(int(sec * SR)) / SR
noise = lambda n: RNG.uniform(-1, 1, n)
def once(f):  # harmony repeats every 8 bars, so a note or chord is made one time only
    kept = {}
    def g(*a, **k): key = repr((a, sorted(k.items()))); return kept[key] if key in kept else kept.setdefault(key, f(*a, **k))
    return g

# ------------------------------------------------------------------ small tools
@lru_cache(None)
def sos(kind, f, o): return butter(o, f, kind, fs=SR, output='sos')
def filt(x, kind, f, o=2): return sosfilt(sos(kind, tuple(f) if isinstance(f, (list, tuple)) else f, o), x, axis=0)
def loopfilt(x, kind, f, o=2): k = SR; return filt(np.concatenate([x[-k:], x]), kind, f, o)[k:]  # a filter that already heard the end of the loop
def fade(x, a=0.002, r=0.01):
    n, i, j = len(x), max(1, int(a * SR)), max(1, int(r * SR)); w = np.ones(n); w[:i] = np.linspace(0, 1, i); w[-j:] *= np.linspace(1, 0, j); return x * (w if x.ndim == 1 else w[:, None])
def saw(f, n, ph=0.0):  # band-limited
    dt = np.broadcast_to(np.asarray(f, float) / SR, (n,)); p = (np.cumsum(dt) + ph) % 1; y = 2 * p - 1; a = p < dt; y[a] -= -(p[a] / dt[a] - 1) ** 2; b = p > 1 - dt; y[b] -= ((p[b] - 1) / dt[b] + 1) ** 2; return y
def square(f, n, ph=0.0): return 0.5 * (saw(f, n, ph) - saw(f, n, ph + 0.5))
def lufs(x):  # BS.1770 with gates
    y = sosfilt([[1.53512485958697, -2.69169618940638, 1.19839281085285, 1, -1.69065929318241, 0.73248077421585], [1, -2, 1, 1, -1.99004745483398, 0.99007225036621]], x, axis=0)
    p = np.cumsum(np.concatenate([[0], (y ** 2).sum(1)])); w, h = int(0.4 * SR), int(0.1 * SR); i = np.arange(0, len(x) - w, h); e = (p[i + w] - p[i]) / w + 1e-12; L = -0.691 + 10 * np.log10(e); e = e[L > -70]
    if not len(e): return -99
    L = -0.691 + 10 * np.log10(e); g = -0.691 + 10 * np.log10(e.mean()) - 10; return -0.691 + 10 * np.log10(e[L > g].mean())

class Song:
    def __init__(s, bpm, bars): s.bpm, s.bars, s.N, s.bus = bpm, bars, round(bars * 240 / bpm * SR), {}
    def at(s, bar, step=0.0): return int(round((bar * 16 + step) * 15 / s.bpm * SR))  # 16 steps in a bar
    def sec(s, steps): return steps * 15 / s.bpm
    def b(s, name): return s.bus.setdefault(name, np.zeros((s.N, 2), np.float32))
    def put(s, name, pos, x, g=1.0, pan=0.0):
        b = s.b(name); x = np.asarray(x); x = x if x.ndim == 2 else np.stack([x * np.sqrt(0.5 * (1 - pan)), x * np.sqrt(0.5 * (1 + pan))], 1) * 1.2
        pos %= s.N; k = 0
        while k < len(x): m = min(len(x) - k, s.N - pos); b[pos:pos + m] += x[k:k + m] * g; k += m; pos = 0
    def curve(s, pts, smooth=0.02):  # [(bar, value), ...] straight lines between points, joined around the loop
        t = np.arange(s.N) / s.N * s.bars; y = np.interp(t, [p[0] for p in pts], [p[1] for p in pts]); return uniform_filter1d(y, max(1, int(smooth * SR)), mode='wrap')
    def sweep(s, name, pts):  # moving low-pass: pts in Hz
        x, F = s.b(name), np.geomspace(180, 15000, 7); c = s.curve([(a, np.log(v)) for a, v in pts], 0.05); g = np.log(F); out = np.zeros_like(x)
        for i, f in enumerate(F):
            w = np.interp(c, g, np.eye(7)[i]); on = w > 0
            if on.any(): out += loopfilt(x, 'low', f, 2).astype(np.float32) * w[:, None].astype(np.float32)
        s.bus[name] = out
    def duck(s, names, hits, depth, rel=0.2):  # pumps with the kick
        n = int(rel * 2.2 * SR); t = np.arange(n) / SR; sh = 1 - depth * np.exp(-((t / rel) ** 2) * 1.6) * np.minimum(1, t / 0.004); g = np.ones(s.N)
        for p in hits: i = (p + np.arange(n)) % s.N; g[i] = np.minimum(g[i], sh)
        for k in names: s.bus[k] = s.b(k) * g[:, None].astype(np.float32)
    def echo(s, name, steps, fb=0.45, mix=0.35, lp=3200, n=6):  # ping-pong
        x = loopfilt(s.b(name), 'low', lp, 1); y = np.zeros_like(x); d = s.at(0, steps)
        for k in range(1, n + 1): r = np.roll(x, d * k, 0) * fb ** (k - 1); y += r[:, ::-1] if k % 2 else r
        s.bus[name] = (s.b(name) + mix * y).astype(np.float32)
    def room(s, sends, sec=1.8, lp=5000, hp=220, pre=0.018, name='room'):  # sends {bus: amount}
        x = sum(s.b(k) * v for k, v in sends.items()); n = int(sec * 1.4 * SR); t = np.arange(n) / SR; ir = np.stack([noise(n), noise(n)], 1) * np.exp(-t * 6.9 / sec)[:, None]; ir = filt(filt(ir, 'low', lp, 1), 'high', hp, 2); ir[:int(pre * SR)] = 0; ir /= np.sqrt((ir ** 2).sum(0))
        y = oaconvolve(x, ir, axes=0); out = y[:s.N].copy(); tail = y[s.N:]; out[:len(tail)] += tail; s.bus[name] = out.astype(np.float32)
    def level(s, target):  # each part gets its own loudness (LUFS over the bars where it plays)
        for k, v in target.items():
            if k in s.bus: s.bus[k] = s.bus[k] * float(10 ** ((v - lufs(s.bus[k])) / 20))

def limit(x, top):  # looks 4 ms ahead, on the circle
    n = int(0.004 * SR); p = np.abs(x).max(1); g = np.minimum(1, top / np.maximum(p, 1e-9)); g = -maximum_filter1d(-g, 2 * n + 1, mode='wrap'); rel = int(0.06 * SR); g = np.minimum(g, uniform_filter1d(-maximum_filter1d(-g, rel, mode='wrap'), rel, mode='wrap')); return x * uniform_filter1d(g, n, mode='wrap')[:, None]
def peak4(x):  # true peak
    n = 1 << 16; X = [np.abs(np.fft.irfft(np.fft.rfft(x[i:i + n], axis=0), 4 * n, axis=0)[8:-8]).max() * 4 for i in range(0, len(x) - n, n)]; return max(X)
def master(x, want, drive=1.0, top=-2.0):
    x = loopfilt(x, 'high', 28, 2); x = x - 0.35 * loopfilt(x, 'high', 7500, 1); x /= np.sqrt((x ** 2).mean()) * 5; x = np.tanh(x * drive) / drive; g = 1.0
    for _ in range(4): y = limit(x * g, 10 ** (top / 20)); g *= 10 ** ((want - lufs(y)) / 20)
    return limit(x * g, 10 ** (top / 20))
def save(name, x, rate):
    p = int(PAD * SR); y = np.concatenate([x[-p:], x, x[:p]]); f = os.path.join(tempfile.gettempdir(), f'rd_{name}_{os.getpid()}.wav'); wavfile.write(f, SR, y.astype(np.float32)); o = os.path.join(OUT, name + '.ogg')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', f, '-c:a', 'libopus', '-b:a', rate, '-vbr', 'on', o], check=True); os.remove(f); print(f'{name}.ogg {os.path.getsize(o) / 1e6:.2f} MB, loop {len(x) / SR:.3f} s, {lufs(x):.1f} LUFS, true peak {20 * np.log10(peak4(x)):.1f} dB')

# ------------------------------------------------------------------ instruments
def kick(f=47, drive=2.6, d=0.15): t = T(0.42); p = TAU * np.cumsum(f + 170 * np.exp(-t / 0.021) + 420 * np.exp(-t / 0.004)) / SR; return fade(np.tanh(drive * np.sin(p) * np.exp(-t / d)) + 0.25 * filt(noise(len(t)), 'band', (1500, 6000)) * np.exp(-t / 0.004), 0.0005, 0.05)
def clap(w=1.0): t = T(0.3); e = sum(np.where(t >= o, np.exp(-(t - o).clip(0) / 0.006), 0) for o in (0, 0.011, 0.021)) + np.where(t >= 0.031, np.exp(-(t - 0.031).clip(0) / 0.055 / w), 0) * 1.1; return fade(filt(noise(len(t)), 'band', (850, 3800)) * e * 2.2, 0.0005, 0.03)
def snare(): t = T(0.22); return fade(0.6 * np.sin(TAU * np.cumsum(185 + 90 * np.exp(-t / 0.01)) / SR) * np.exp(-t / 0.05) + filt(noise(len(t)), 'band', (900, 6500)) * np.exp(-t / 0.06) * 1.5, 0.0005, 0.03)
def hat(d=0.03): t = T(d * 5 + 0.02); m = sum(square(f, len(t), k * 0.13) for k, f in enumerate((3170, 4210, 5480, 6730))) * 0.2; return fade(filt(filt(noise(len(t)) + m, 'high', 6000), 'low', 11000) * np.exp(-t / d), 0.0005, 0.01)
def shaker(): t = T(0.09); return fade(filt(noise(len(t)), 'band', (4200, 8500)) * np.sin(np.pi * (t / t[-1]) ** 0.6) ** 2, 0.002, 0.01)
@once
def sub808(m, sec, to=None, drive=4.5):
    t = T(sec); f = hz(m) * np.ones(len(t))
    if to is not None: k = np.clip((t - sec * 0.45) / (sec * 0.3), 0, 1); f = hz(m + (to - m) * k)
    p = TAU * np.cumsum(f * (1 + 1.4 * np.exp(-t / 0.011))) / SR; y = np.sin(p) * np.exp(-t / 0.55); return fade(filt(np.tanh(drive * y + 0.35 * y * y), 'low', 2600, 1), 0.001, 0.02)
@once
def cowbell(m, sec=0.4, drive=3.0, det=0.0):  # two squares a fifth apart
    t = T(sec); f = hz(m + det); y = square(f, len(t)) + 0.85 * square(f * 1.4983, len(t), 0.3); y = filt(y, 'band', (f * 0.8, min(9000, f * 5)), 1); return fade(filt(np.tanh(drive * y * (0.55 * np.exp(-t / 0.028) + 0.45 * np.exp(-t / 0.17))), 'low', 6500, 1), 0.0008, 0.04)
@once
def pad(ms, sec, lp=1500, a=0.25, r=0.5, spread=0.09):
    n = int((sec + r) * SR); out = np.zeros((n, 2))
    for m in ms:
        for k in range(6): out[:, k % 2] += saw(hz(m + spread * (k - 2.5) / 2.5), n, RNG.random()); out[:, 1 - k % 2] += 0.3 * saw(hz(m + spread * (k - 2.5) / 2.5 + 0.02), n, RNG.random())
    return fade(filt(out, 'low', lp, 2), a, r) / (4 * len(ms))
@once
def choir(ms, sec, vow=((620, 90, 1), (1050, 110, 0.6), (2600, 200, 0.18)), a=0.18, r=0.5):  # voices from a buzz and three formants
    n = int((sec + r) * SR); t = np.arange(n) / SR; out = np.zeros((n, 2))
    for m in ms:
        for k in range(4): v = 0.1 * np.sin(TAU * (4.7 + 0.5 * RNG.random()) * t + 6 * RNG.random()) * np.minimum(1, t / 0.4); g = saw(hz(m + v + 0.08 * RNG.normal()), n, RNG.random()) + 0.12 * noise(n); y = sum(filt(g, 'band', (f - w, f + w), 1) * q for f, w, q in vow); p = RNG.uniform(0.2, 0.8); out += np.stack([y * (1 - p), y * p], 1)
    return fade(out, a, r) / (2 * len(ms))
@once
def pluck(m, sec=1.4, bright=0.5, damp=0.9965, course=True):  # oud: a double string struck near the bridge, in a wooden bowl
    n = int(sec * SR); out = np.zeros(n)
    for det, g in (((-0.025, 1), (0.03, 0.85)) if course else ((0, 1),)):
        P = SR / hz(m + det) - 1; k = int(P); f = P - k; h = np.array([0.12, 0.76, 0.12]); h = np.convolve(h, [1 - f, f]) * damp ** (110 / hz(m) + 0.35); a = np.zeros(k + 5); a[0] = 1; a[k:k + 4] = -h; L = int(P); e = np.zeros(n); q = filt(noise(L * 2), 'low', 1800 + 5200 * bright, 1)[L:]; q -= q.mean(); e[:L] = q; s = int(L * 0.17); e[s:s + L] -= 0.8 * q; out += g * lfilter([1.0], a, e)
    t = np.arange(n) / SR; body = 0.6 * out + 0.9 * filt(out, 'band', (95, 190), 1) + 0.8 * filt(out, 'band', (330, 520), 1) + 0.3 * filt(out, 'band', (900, 1700), 1); body += 0.5 * filt(noise(n), 'band', (1200, 3800), 1) * np.exp(-t / 0.004); return fade(body / np.abs(body).max(), 0.0005, 0.08)
def drum(f, d, slap=0.3, bend=0.3, modes=((1, 1), (1.59, 0.45), (2.14, 0.3), (2.65, 0.16))):  # a skin on a frame
    t = T(d * 5 + 0.05); y = sum(a * np.sin(TAU * np.cumsum(f * r * (1 + bend * np.exp(-t / 0.018))) / SR) * np.exp(-t * r ** 0.8 / d) for r, a in modes); return fade(np.tanh(1.3 * (y + slap * filt(noise(len(t)), 'band', (700, 4200)) * np.exp(-t / 0.009))), 0.0006, 0.03)
def hands(people=6, spread=0.012):  # a row of men clapping
    t = T(0.22); y = np.zeros((len(t), 2))
    for _ in range(people): o = abs(RNG.normal(0, spread)); c = RNG.uniform(900, 1700); e = np.where(t >= o, np.exp(-(t - o).clip(0) / RNG.uniform(0.007, 0.014)), 0); v = filt(noise(len(t)), 'band', (c * 0.65, c * 1.9), 1) * e; p = RNG.uniform(0.15, 0.85); y += np.stack([v * (1 - p), v * p], 1)
    return fade(y, 0.0004, 0.03)
def keys(m, sec, v=0.6, r=0.35):  # electric piano: a sine bent by a sine, with a small bell on top
    t = np.arange(int((sec + r) * SR)) / SR; f = hz(m); e = np.exp(-t / (1.5 * 2 ** ((60 - m) / 24))); return fade((np.sin(TAU * f * t + (0.5 + 1.5 * v) * np.exp(-t / 0.35) * np.sin(TAU * f * t)) + 0.13 * v * np.sin(TAU * f * 7 * t) * np.exp(-t / 0.05) + 0.2 * np.sin(TAU * 2 * f * t) * np.exp(-t / 0.4)) * e, 0.003, r) * v
@once
def lead(line, step, wave='square', cut=2400, glide=0.045, vib=0.12):  # [(start, length, note)] in steps, one voice that slides between notes
    end = max(a + l for a, l, _ in line); n = int((end * step + 0.4) * SR); p = np.zeros(n); g = np.zeros(n); t = np.arange(n) / SR
    for i, (a, l, m) in enumerate(line): i0, i1 = int(a * step * SR), int((a + l) * step * SR); p[i0:] = m; g[i0:i1] = 1
    p[:int(line[0][0] * step * SR) + 1] = line[0][2]; k = 1 - np.exp(-1 / (glide * SR / 3)); p = lfilter([k], [1, k - 1], p, zi=[p[0] * (1 - k)])[0]; g = uniform_filter1d(g, int(0.012 * SR)); p = p + vib * np.sin(TAU * 5.2 * t) * uniform_filter1d(g, int(0.5 * SR)) ** 2
    y = {'square': lambda: square(hz(p), n) + 0.3 * square(hz(p - 12 + 0.05), n), 'saw': lambda: saw(hz(p), n) + 0.7 * saw(hz(p + 0.09), n, 0.4) + 0.5 * saw(hz(p - 12), n, 0.7), 'air': lambda: np.sin(TAU * np.cumsum(hz(p)) / SR) + 0.28 * np.sin(2 * TAU * np.cumsum(hz(p)) / SR) + 0.1 * np.sin(3 * TAU * np.cumsum(hz(p)) / SR) + 0.10 * filt(noise(n), 'band', (900, 3200), 1)}[wave](); return filt(y * g, 'low', cut, 2)
def riser(sec, f0=300, f1=7000, up=True):  # wind that climbs (or falls)
    n = int(sec * SR); k = np.linspace(0, 1, n) if up else np.linspace(1, 0, n) ** 0.7; c = np.log(f0) + (np.log(f1) - np.log(f0)) * k; out = np.zeros((n, 2))
    for f in np.geomspace(f0, f1, 9): out += filt(np.stack([noise(n), noise(n)], 1), 'band', (f * 0.8, f * 1.25), 1) * np.exp(-(((np.log(f) - c) / 0.35) ** 2))[:, None]
    return fade(out * (k ** 1.6)[:, None], 0.02, 0.02)
def boom(): t = T(1.8); return fade(np.stack([np.tanh(2.2 * np.sin(TAU * np.cumsum(34 + 60 * np.exp(-t / 0.12)) / SR) * np.exp(-t / 0.5)) + 0.35 * filt(noise(len(t)), 'low', 2600, 1) * np.exp(-t / 0.35) for _ in (0, 1)], 1), 0.001, 0.3)

# ------------------------------------------------------------------ drift: 145 bpm, F sharp minor with a dark second step
def drift():
    s = Song(145, 64); Fs = 30
    tres = [0, 3, 6, 8, 11, 14]  # 3+3+2 twice: the same limp as the Gulf rhythms
    tune = [[78, 78, 81, 78, 76, 78], [78, 78, 83, 81, 79, 78], [74, 74, 78, 74, 73, 74], [76, 76, 79, 83, 81, 79], [78, 78, 81, 85, 83, 81], [78, 76, 78, 81, 79, 78], [83, 83, 81, 78, 81, 83], [85, 85, 83, 79, 78, 76]]
    root = [30, 30, 38, 28, 30, 30, 35, 37]; chord = [[54, 57, 61], [54, 57, 61], [50, 54, 57], [52, 55, 59], [54, 57, 61], [54, 57, 61], [47, 54, 50], [49, 55, 52]]
    K, C, S, H, O = kick(), clap(), snare(), [hat(0.022 + 0.004 * k) for k in range(4)], hat(0.085); bells = {}
    bell = lambda m, d=3.0: bells.setdefault((m, d), cowbell(m, 0.4, d)); kicks = []
    # 0-8 breath, 8-16 build, 16-32 drop, 32-40 break, 40-48 build, 48-64 bigger drop
    full = lambda b: 16 <= b < 32 or b >= 48
    for b in range(64):
        i, big, fill = b % 8, b >= 48, b % 8 == 7
        for k, st in enumerate(tres):
            if b < 40 or b >= 44 or k % 2 == 0: s.put('bell', s.at(b, st), bell(tune[i][k]), (1 if k in (0, 3) else 0.8), -0.12)
            if big: s.put('bell2', s.at(b, st), bell(tune[i][k] + 12, 2.0), 0.6, 0.35)
        if big and i % 2 == 1: [s.put('bell2', s.at(b, st), bell(m, 2.0), 0.55, -0.4) for st, m in ((9, 90), (10, 88), (12, 85), (13, 83), (15, 81))]
        if full(b):
            for st in (0, 4, 8, 12) + ((14,) if i % 4 == 3 else ()): s.put('kick', s.at(b, st), K); kicks.append(s.at(b, st))
            for st in (4, 12): s.put('clap', s.at(b, st), C); s.put('clap', s.at(b, st), S, 0.35)
            for st in range(16): s.put('hat', s.at(b, st + (0.12 if st % 2 else 0)), H[st % 4], (0.5, 0.32, 0.75, 0.36)[st % 4], 0.25)
            for st in (2, 6, 10, 14): s.put('hat', s.at(b, st), O, 0.62, -0.2)
            if big and i % 2: [s.put('hat', s.at(b, 12 + q * 0.5), H[0], 0.25 + 0.05 * q, 0.4) for q in range(8)]
            nx = root[(i + 1) % 8]; ln = [3, 3, 2, 3, 3, 2]
            for k, st in enumerate(tres): s.put('bass', s.at(b, st), sub808(root[i] + (12 if big and k == 2 else 0), s.sec(ln[k]) * 0.98, nx if k == 5 and nx != root[i] else None), 1 if k in (0, 3) else 0.85)
            if fill: [s.put('clap', s.at(b, st), S, 0.35 + 0.08 * q) for q, st in enumerate((8, 10, 11, 13, 14, 15))]
        elif 8 <= b < 16 or 40 <= b < 48:
            if b % 8 < 6 or b < 16: s.put('kick', s.at(b, 0), K, 0.8); kicks.append(s.at(b, 0)); s.put('bass', s.at(b, 0), sub808(root[i], s.sec(12)), 0.7)
            for st in range(0, 16, 2): s.put('hat', s.at(b, st), H[st % 4], 0.45, 0.25)
            q = b % 8  # snare roll: quarters, eighths, sixteenths, then a hole before the drop
            for st in {4: range(0, 16, 4), 5: range(0, 16, 4), 6: range(0, 16, 2), 7: range(0, 12)}.get(q, ()): s.put('roll', s.at(b, st), S, 0.35 + 0.65 * ((q - 4) * 16 + st) / 64)
        else:
            for st in (4, 12) if b >= 4 and b < 8 or b >= 36 else (): s.put('clap', s.at(b, st), C, 0.5)
            if b < 8 or b >= 36: [s.put('hat', s.at(b, st), H[1], 0.35, 0.25) for st in range(2, 16, 4)]
        s.put('pad', s.at(b), pad(chord[i], s.sec(16), 1100 if not full(b) else 700), 0.8 if not full(b) else 0.5)
        if 32 <= b < 40 or b < 8 or big: s.put('choir', s.at(b), choir([m + 12 for m in chord[i]], s.sec(16)), 1.0 if 32 <= b < 40 else 0.55)
        if big or 24 <= b < 32:  # growl under the bells
            ln = [(st, d - 0.4, tune[i][k] - 24) for k, (st, d) in enumerate(zip(tres, (3, 3, 2, 3, 3, 2)))]; s.put('growl', s.at(b), np.tanh(2.5 * lead(ln, s.sec(1), 'saw', 1700, 0.03, 0)), 0.8)
    for b in (16, 48): s.put('fx', s.at(b), boom(), 1.0); s.put('fx', s.at(b - 4), riser(s.sec(60)), 1.0); s.put('fx', s.at(b), riser(s.sec(32), 400, 6000, False), 0.6)
    for b in (0, 32): s.put('fx', s.at(b), boom(), 0.8); s.put('fx', s.at(b), riser(s.sec(48), 300, 5000, False), 0.7)
    s.sweep('bell', [(0, 1500), (6, 2200), (8, 1800), (15.7, 9000), (16, 12000), (32, 12000), (32.1, 2600), (40, 2200), (47.7, 9000), (48, 14000), (63.9, 14000), (64, 1500)])
    s.level(dict(kick=-17.5, bass=-17, clap=-23, hat=-31, roll=-26, bell=-20.5, bell2=-27, growl=-25.5, pad=-29, choir=-30, fx=-25))
    s.echo('bell', 3, 0.4, 0.22); s.echo('bell2', 6, 0.5, 0.35); s.duck(['bass', 'pad', 'growl', 'choir', 'bell', 'bell2'], kicks, 0.55, 0.13); s.room(dict(clap=0.35, bell=0.22, bell2=0.4, choir=0.8, pad=0.3, roll=0.5, fx=0.3), 1.9); s.level(dict(room=-28))
    x = master(sum(s.bus.values()), -14, 1.5)
    # drift layer: rolling hats, answering bells, a saw that pushes
    L = Song(145, 8); up = [90, 90, 86, 88, 90, 90, 95, 91]
    for b in range(8):
        for st in range(16): L.put('hat', L.at(b, st), H[(st * 3) % 4], (0.9, 0.4, 0.65, 0.45)[st % 4], 0.5 if st % 2 else -0.5)
        for q in range(6): L.put('hat', L.at(b, 14 + q / 3), H[0], 0.3 + 0.08 * q, -0.3 + 0.12 * q)
        for st in (2, 5, 7, 10, 13, 15): L.put('bell', L.at(b, st), bell(up[b] - (0 if st % 5 else 5), 4.0), 0.9 if st in (2, 10) else 0.65, 0.3 if st % 2 else -0.3)
        L.put('saw', L.at(b), np.tanh(1.8 * lead([(st, 1.2, root[b] + 24) for st in range(0, 16, 2)], L.sec(1), 'saw', 2600, 0.01, 0)), 0.7); [L.put('clap', L.at(b, st), C, 0.7) for st in (4, 7, 12, 15)]
    L.level(dict(hat=-29, bell=-24, saw=-27, clap=-27)); L.echo('bell', 3, 0.5, 0.4); L.room(dict(bell=0.3, clap=0.3), 1.4); L.level(dict(room=-32)); return x, sum(L.bus.values())

# ------------------------------------------------------------------ riyadh: 106 bpm, maqam Bayati on D (the second note sits a quarter tone low)
def riyadh():
    s = Song(106, 56); E = 63.5  # E half flat
    A = [[(0, 3, 62), (3, 3, 65), (6, 2, 67), (8, 3, 67), (11, 3, 65), (14, 2, E)], [(0, 5, 62), (6, 2, 60), (8, 2, 62), (10, 2, E), (12, 4, 65)], [(0, 3, 67), (3, 3, 69), (6, 2, 67), (8, 3, 65), (11, 3, 67), (14, 2, 65)], [(0, 3, E), (3, 1, 65), (4, 2, E), (6, 2, 60), (8, 8, 62)],
         [(0, 3, 69), (3, 3, 70), (6, 2, 69), (8, 3, 67), (11, 3, 69), (14, 2, 72)], [(0, 4, 70), (4, 2, 69), (6, 2, 67), (8, 7, 69)], [(0, 3, 67), (3, 1, 69), (4, 2, 67), (6, 2, 65), (8, 3, 67), (11, 3, 65), (14, 2, E)], [(0, 2, 65), (2, 2, E), (4, 2, 62), (6, 2, 60), (8, 8, 62)]]
    root = [38, 38, 43, 38, 38, 43, 36, 38]; air = [[62, 69], [62, 69], [67, 74], [62, 69], [62, 69], [67, 70], [60, 67], [62, 69]]
    dum, tak, ring, mir, mirh = drum(74, 0.17, 0.25), drum(330, 0.035, 0.9, 0.1), drum(196, 0.06, 0.4, 0.15), drum(205, 0.05, 0.35, 0.2), drum(410, 0.022, 0.8, 0.1); K = kick(50, 2.0, 0.13); Hd = [hands(7) for _ in range(6)]; Hs = [hands(3, 0.006) for _ in range(6)]; J = [hat(0.03), hat(0.05)]; ouds = {}; kicks = []
    def oud(m, v=0.6, d=1.4): return ouds.setdefault((m, round(v, 1), d), pluck(m, d, v))
    hum = lambda: RNG.normal(0, 0.09)  # people are never exactly on the grid
    # 0-8 oud alone with drone, 8-16 hands and drums, 16-32 full, 32-40 rest and build, 40-56 full with the singing line
    for b in range(56):
        i = b % 8; full = 16 <= b < 32 or b >= 40; drums = b >= 8 and not 32 <= b < 36; big = b >= 40
        for st, ln, m in A[i]:  # oud, with the quick double strokes of the plectrum on long notes
            s.put('oud', s.at(b, st + hum() * 0.5), oud(m, 0.7 if st % 8 == 0 else 0.5), 1 if st % 8 == 0 else 0.82, -0.18)
            if ln >= 5: [s.put('oud', s.at(b, st + 3 + q * 0.5), oud(m, 0.4, 0.5), 0.3 + 0.05 * q, -0.18) for q in range(int((ln - 3) * 2))]
            if st == 0: s.put('oud', s.at(b, st), oud(m - 12 if m != E else 50, 0.5), 0.6, -0.1)
        if b >= 24 and b < 32 or b >= 48: [s.put('oud2', s.at(b, st), oud(m + 12, 0.8, 0.9), 0.7, 0.4) for st, ln, m in A[i]]
        for half in (0, 8):
            if drums:  # D . . D . . T .  the Gulf rhythm, 3+3+2
                s.put('tar', s.at(b, half + hum() * 0.4), dum, 1.0, -0.1); s.put('tar', s.at(b, half + 3 + hum() * 0.5), dum, 0.75, 0.1); s.put('tar', s.at(b, half + 6 + hum() * 0.5), tak, 0.95, 0.15)
                for st, g in ((1, 0.25), (2, 0.4), (4, 0.3), (5, 0.45), (7, 0.5)): s.put('tar', s.at(b, half + st + hum() * 0.6), ring if st in (2, 5) else tak, g * 0.6, 0.3)
                for st, snd, g in ((0, mirh, 0.5), (1, mir, 0.7), (2, mirh, 0.4), (3, mirh, 0.6), (4, mir, 0.8), (5, mirh, 0.4), (6, mir, 0.6), (7, mir, 0.9)): s.put('mirwas', s.at(b, half + st + hum() * 0.4), snd, g, -0.45)
                s.put('jing', s.at(b, half + 6), J[1], 0.8, 0.2); s.put('jing', s.at(b, half + 2), J[0], 0.5, 0.2)
            if drums or b >= 4 and b < 8 or 34 <= b < 36:  # two rows of men: one row keeps the 3+3+2, the other answers in between
                for st, g in ((0, 1), (3, 0.85), (6, 1)): s.put('claps', s.at(b, half + st + hum()), Hd[RNG.integers(6)], g, 0)
                if b >= 12: [s.put('claps', s.at(b, half + st + hum()), Hs[RNG.integers(6)], g, 0) for st, g in ((1, 0.5), (2, 0.65), (4, 0.65), (5, 0.55), (7, 0.7))]
            if full:
                s.put('kick', s.at(b, half), K); kicks.append(s.at(b, half)); s.put('kick', s.at(b, half + 4), K, 0.7); kicks.append(s.at(b, half + 4))
                for st, ln, g, o in ((0, 3, 1, 0), (3, 3, 0.85, 0), (6, 2, 0.8, 12 if half else 0)): s.put('bass', s.at(b, half + st), sub808(root[i] - 12 if root[i] > 40 else root[i], s.sec(ln) * 0.95, None, 2.2) + 0, g);
        if full: [s.put('stab', s.at(b, st), pad([m + 0 for m in air[i]] + [air[i][0] + 12], s.sec(1.4), 2600, 0.004, 0.12), 0.8) for st in (3, 6, 11, 14)]
        s.put('pad', s.at(b), pad([m - 12 for m in air[i]] + air[i], s.sec(16), 900 if b < 16 else 1300), 1.0)
        if 16 <= b < 32 and i >= 4 or big: s.put('men', s.at(b), choir([air[i][0] - 12, air[i][1] - 12], s.sec(15), a=0.12), 0.8)
        if big: s.put('nay', s.at(b), lead([(st, ln - 0.2, m + 12) for st, ln, m in A[i]], s.sec(1), 'air', 4200, 0.06, 0.16), 0.9)
    for b in (16, 40): s.put('fx', s.at(b), boom(), 0.9); s.put('fx', s.at(b - 2), riser(s.sec(31)), 0.9); [s.put('roll', s.at(b - 1, st), mir if st % 2 else ring, 0.3 + 0.045 * st, -0.2 + 0.03 * st) for st in range(16)]
    s.put('fx', s.at(32), riser(s.sec(48), 300, 4500, False), 0.7); s.put('fx', s.at(0), riser(s.sec(48), 300, 4000, False), 0.6)
    s.sweep('stab', [(0, 900), (16, 900), (24, 4000), (32, 1200), (40, 2500), (56, 6000)]); s.sweep('pad', [(0, 700), (8, 1400), (16, 2500), (32, 2500), (34, 600), (39.8, 5000), (40, 3000), (56, 3000)])
    s.level(dict(kick=-20, bass=-18.5, tar=-19.5, mirwas=-26.5, jing=-37, claps=-22, oud=-19.5, oud2=-27, stab=-27, pad=-28, men=-26.5, nay=-24, fx=-27, roll=-28)); s.echo('oud', 6, 0.35, 0.2); s.echo('nay', 6, 0.4, 0.3); s.echo('stab', 3, 0.45, 0.4)
    s.duck(['bass', 'pad', 'stab', 'men'], kicks, 0.45, 0.14); s.room(dict(oud=0.35, oud2=0.5, claps=0.4, tar=0.2, men=0.6, nay=0.6, mirwas=0.25, stab=0.3, roll=0.4), 1.7); s.level(dict(room=-27)); x = master(sum(s.bus.values()), -14, 1.25)
    L = Song(106, 8)  # drift layer: faster hands, a buzzing synth oud, small drums
    for b in range(8):
        for st in range(16): L.put('claps', L.at(b, st + hum() * 0.6), Hs[st % 6], (1, 0.5, 0.65, 0.9, 0.55, 0.6, 1, 0.6)[st % 8]); L.put('mir', L.at(b, st), mirh if st % 3 else mir, 0.5 + 0.5 * (st % 3 == 0), 0.4 if st % 2 else -0.4); L.put('hat', L.at(b, st), J[0], 0.8 if st % 4 == 2 else 0.35, 0.2)
        L.put('buzz', L.at(b), np.tanh(2 * lead([(st, ln * 0.7, m) for st, ln, m in A[b]], L.sec(1), 'saw', 2300, 0.02, 0)), 0.7, 0.25)
    L.level(dict(claps=-25, mir=-27, hat=-34, buzz=-26)); L.echo('buzz', 3, 0.4, 0.3); L.room(dict(claps=0.4, buzz=0.3), 1.3); L.level(dict(room=-33)); return x, sum(L.bus.values())

# ------------------------------------------------------------------ night: 92 bpm, A minor, long soft chords
def night():
    s = Song(92, 48); ch = [[53, 57, 60, 64, 67], [52, 55, 59, 62, 66], [57, 60, 64, 67, 71], [57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [52, 55, 59, 62, 67], [55, 58, 62, 65, 69], [55, 58, 60, 64, 69]]; root = [41, 40, 45, 45, 41, 40, 43, 36]; ch[1][4] = 67  # F maj9, E m7, A m9, F maj9, E m7, G m9, C13
    mel = {0: [(4, 4, 76), (8, 3, 79), (11, 5, 76)], 1: [(4, 4, 74), (8, 8, 71)], 2: [(2, 2, 72), (4, 4, 74), (8, 8, 76)], 3: [(8, 2, 79), (10, 2, 76), (12, 4, 74)], 4: [(4, 4, 76), (8, 3, 81), (11, 5, 79)], 5: [(4, 4, 79), (8, 4, 76), (12, 4, 74)], 6: [(2, 2, 74), (4, 4, 77), (8, 8, 74)], 7: [(4, 4, 76), (8, 8, 72)]}
    K, Sn, Sh, H, Oh = kick(49, 1.5, 0.12), 0.5 * snare() + 0.8 * clap(0.8)[:len(snare())], shaker(), hat(0.02), hat(0.07); kicks = []; kc = {}
    key = lambda m, d, v: kc.setdefault((m, round(d, 2), round(v, 1)), keys(m, d, v))
    # 0-8 keys and pad, 8-16 beat, 16-32 full with the lead, 32-40 breathes, 40-48 full
    for b in range(48):
        i = b % 8; beat = b >= 8 and not 32 <= b < 36; full = 16 <= b < 32 or b >= 40; sw = 0.22  # late off-beats
        for st, d, v in ((0, 6, 0.7), (6 + sw, 4, 0.5), (10 + sw, 5, 0.6)) if b >= 8 else ((0, 14, 0.6),):
            for k, m in enumerate(ch[i]): s.put('keys', s.at(b, st + k * 0.06), key(m, s.sec(d), v + 0.1 * (k == 4)), 0.8, -0.35 + 0.17 * k)
        s.put('pad', s.at(b), pad([m + 12 for m in ch[i][1:]], s.sec(16), 1300, 0.6, 0.9), 1.0)
        for st, ln, o, g in ((0, 5, 0, 1), (6 + sw, 2, 0, 0.7), (8, 3, 0, 0.9), (11, 2, 12, 0.6), (14, 2, 7 if root[i] < 45 else -5, 0.65)) if beat else ((0, 14, 0, 0.8),) if b >= 4 else (): s.put('bass', s.at(b, st), fade(filt(np.tanh(1.6 * lead([(0, ln * 0.9, root[i] + o - (12 if root[i] > 43 else 0))], s.sec(1), 'square', 520, 0.02, 0) + 0), 'low', 900, 1), 0.004, 0.03), g)
        if beat:
            for st, g in ((0, 1), (7 + sw, 0.6), (10, 0.85)): s.put('kick', s.at(b, st), K, g); kicks.append(s.at(b, st))
            for st in (4, 12): s.put('snare', s.at(b, st), Sn)
            for st in range(16): s.put('shake', s.at(b, st + (sw if st % 2 else 0)), Sh, (0.6, 0.35, 0.9, 0.4)[st % 4], 0.35)
            for st in range(0, 16, 2): s.put('hat', s.at(b, st), Oh if st == 14 and i % 2 else H, 0.5 if st % 4 else 0.35, -0.3)
            if i == 7: [s.put('snare', s.at(b, st), Sn, g) for st, g in ((10 + sw, 0.35), (14, 0.4), (15 + sw, 0.55))]
        if full: s.put('lead', s.at(b), lead(mel[i], s.sec(1), 'square', 1900, 0.09, 0.14), 0.9, 0.1)
        if b >= 24 and b < 32 or b >= 40 or 32 <= b < 36:
            arp = [ch[i][k] + 12 for k in (0, 2, 4, 3, 1, 3, 4, 2)]; [s.put('arp', s.at(b, st * 2 + (0)), pluck(arp[st], 0.7, 0.35, 0.996, False), 0.6, 0.5 if st % 2 else -0.5) for st in range(8)]
    for b in (8, 16, 40): s.put('fx', s.at(b - 1), riser(s.sec(16), 300, 4000), 0.7); s.put('fx', s.at(b), riser(s.sec(40), 300, 4500, False), 0.5)
    s.sweep('keys', [(0, 900), (8, 2600), (16, 5000), (32, 5000), (33, 1200), (40, 4500), (47, 4500), (48, 900)]); s.sweep('pad', [(0, 700), (16, 1800), (32, 1500), (40, 2600), (47, 2000), (48, 700)])
    trem = 0.18 * np.sin(TAU * np.arange(s.N) * round(s.bars * 8) / s.N)[:, None] * [1, -1]; s.bus['keys'] = (s.b('keys') * (1 + trem)).astype(np.float32)
    s.level(dict(keys=-19, pad=-26, bass=-20, kick=-21, snare=-23.5, shake=-34, hat=-36, lead=-22.5, arp=-29, fx=-31)); s.echo('lead', 6, 0.42, 0.3); s.echo('arp', 3, 0.5, 0.5); s.echo('keys', 6, 0.3, 0.12)
    s.duck(['pad', 'bass', 'keys'], kicks, 0.3, 0.16); s.room(dict(keys=0.3, snare=0.35, lead=0.5, arp=0.5, pad=0.3), 2.4, 4200); s.level(dict(room=-27)); x = master(sum(s.bus.values()), -14, 1.15)
    L = Song(92, 8)  # drift layer: running plucks, tambourine, a wider pad
    for b in range(8):
        a = [ch[b][k] + 24 for k in (0, 2, 4, 2, 1, 3, 4, 3)]; [L.put('arp', L.at(b, st), pluck(a[(st * 3) % 8] - (12 if st % 4 == 0 else 0), 0.45, 0.6, 0.995, False), 0.9 if st % 4 == 0 else 0.6, 0.6 if st % 2 else -0.6) for st in range(16)]
        for st in range(16): L.put('shake', L.at(b, st), Sh, 1 if st % 4 == 2 else 0.5, -0.3);
        [L.put('snare', L.at(b, st), Sn, 0.6) for st in (4, 7, 12, 14)]; L.put('pad', L.at(b), pad([m + 12 for m in ch[b][1:]], L.sec(16), 3200, 0.1, 0.4), 1.0)
    L.level(dict(arp=-24, shake=-32, snare=-29, pad=-27)); L.echo('arp', 3, 0.5, 0.45); L.room(dict(arp=0.4, snare=0.3), 1.8); L.level(dict(room=-32)); return x, sum(L.bus.values())

TRACKS = [dict(id='drift', ar='هجولة', bpm=145, bars=64, root=66, scale=[0, 3, 5, 7, 10]), dict(id='riyadh', ar='سامري الليل', bpm=106, bars=56, root=62, scale=[0, 3, 5, 7, 10]), dict(id='night', ar='طريق الليل', bpm=92, bars=48, root=69, scale=[0, 3, 5, 7, 10])]
def listing():  # our three tracks first; anything you added stays as it is
    f = os.path.join(OUT, 'tracks.json'); old = json.load(open(f, encoding='utf-8-sig')) if os.path.exists(f) else []; mine = []
    for t in TRACKS: n, m = round(t['bars'] * 240 / t['bpm'] * SR) / SR, round(8 * 240 / t['bpm'] * SR) / SR; mine.append(dict(id=t['id'], ar=t['ar'], file=t['id'] + '.ogg', bpm=t['bpm'], root=t['root'], scale=t['scale'], loop=[PAD, round(PAD + n, 6)], layer=t['id'] + '_layer.ogg', layerLoop=[PAD, round(PAD + m, 6)]))
    json.dump(mine + [o for o in old if o.get('id') not in {t['id'] for t in TRACKS}], open(f, 'w', encoding='utf-8', newline='\n'), ensure_ascii=False, indent=1); print('tracks.json written')

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for a in sys.argv[1:] or ['list']:
        if a == 'list': listing(); continue
        x, layer = globals()[a](); save(a, x, '144k'); save(a + '_layer', limit(layer.astype(float), 0.7), '112k')
