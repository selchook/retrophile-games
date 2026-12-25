"""Purple Sector: the engine, made from a field recording of real racing cars (CC0, docs/assets/LICENSES.md).

  python3 tools/purple-sector/build-engine.py <folder with the recordings> public/assets/ayvago/purple-sector [--keep <dir>]

Needs numpy, scipy and ffmpeg. The folder holds 150337.ogg, freesound.org's own preview of that recording: single
cars that pull away through the gears close by (V8s that rev to 18,000).

Every good stretch of one car is straightened: its pitch is followed cycle by cycle and the recording is stretched so
that each engine cycle takes exactly CYCLE samples. Stretches of the same revs are then joined, on the cycle, into a
loop. All loops are equally long and in step, so the game plays them as one sound with one speed
(games/purple-sector/engine.ts):

  idle, low, mid, high   on the throttle, each with the tone the engine has at those revs
  off                    the same engine on a closed throttle: dull, uneven, burbling

and after them the short ones: four gear changes and six pops of the overrun. Everything goes one after another into
engine.ogg / engine.mp3; the printed line says what is where, and engine.ts keeps those places (LOOPS, SHIFTS, POPS).
Each loop has a little of its end in front and of its start behind, so a codec's delay never opens its seam.
"""
import json, os, subprocess, sys, tempfile, wave
import numpy as np
from scipy.signal import butter, sosfiltfilt, fftconvolve

SRC, OUT = sys.argv[1], sys.argv[2]
KEEP = sys.argv[sys.argv.index('--keep') + 1] if '--keep' in sys.argv else None
R = 44100
P = 90            # samples of one beat of a bank of cylinders: the loops stand at R / P = 490 beats a second
CYCLE = 4 * P     # two turns of the crank
N = CYCLE * 288   # a loop: 2.35 s

def load(i):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', f'{SRC}/{i}.ogg', '-ac', '1', '-ar', str(R), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, '<f4').astype(float)

def band(x, lo=None, hi=None, order=4):
    if lo: x = sosfiltfilt(butter(order, lo, 'hp', fs=R, output='sos'), x)
    if hi: x = sosfiltfilt(butter(order, hi, 'lp', fs=R, output='sos'), x)
    return x

# ---------------------------------------------------------------- following the pitch

def follow(x, lo, hi, hop=0.01, win=4096):
    """The beat of one bank over time: a comb of six harmonics, the smoothest path through it."""
    n = int((len(x) - win) / (hop * R)); w = np.hanning(win); F = np.arange(lo, hi, 1.0); b = win * 4 / R; cost = np.zeros((n, len(F)))
    for i in range(n):
        p = int(i * hop * R); s = np.log(np.abs(np.fft.rfft(x[p:p + win] * w, win * 4)) + 1e-3); s -= np.convolve(s, np.ones(801) / 801, 'same')
        for k in range(1, 7): cost[i] += s[np.round(F * k * b).astype(int)] / 6
        for k in range(1, 6): cost[i] -= s[np.round(F * (k + .5) * b).astype(int)] / 12
    best = cost[0].copy(); back = np.zeros(cost.shape, int)
    for i in range(1, n):
        q = np.full(len(F), -1e9); bk = np.zeros(len(F), int)
        for d in range(-6, 7):
            sh = np.full(len(F), -1e9); a, z = max(0, d), len(F) + min(0, d); sh[a:z] = best[a - d:z - d] - abs(d) * .03
            u = sh > q; q[u] = sh[u]; bk[u] = (np.arange(len(F)) - d)[u]
        best = q + cost[i]; back[i] = bk
    path = [int(best.argmax())]
    for i in range(n - 1, 0, -1): path.append(back[i][path[-1]])
    return np.arange(n) * hop + win / 2 / R, F[np.array(path[::-1])]

def straighten(x, t0, t1, lo, hi):
    """The stretch t0..t1 with every beat P samples long."""
    pad = 0.12; a = int((t0 - pad) * R); s = x[a:int((t1 + pad) * R)]; t, f = follow(s, lo, hi); at = np.arange(len(s)) / R
    f = np.interp(at, t, np.convolve(np.pad(f, 4, 'edge'), np.ones(9) / 9, 'valid')); ph = np.cumsum(f) / R
    for k, bw in ((1, 14), (2, 14), (2, 26)):   # then to a fraction of a beat, from the phase of the first two harmonics
        z = s * np.exp(-2j * np.pi * k * ph); sos = butter(3, bw, 'lp', fs=R, output='sos'); z = sosfiltfilt(sos, z.real) + 1j * sosfiltfilt(sos, z.imag)
        ph = ph + np.unwrap(np.angle(z)) / (2 * np.pi * k)
    ph = np.maximum.accumulate(ph); i0, i1 = int(pad * R), len(s) - int(pad * R); g = np.arange(np.ceil(ph[i0]), np.floor(ph[i1]), 1 / P); where = np.interp(g, ph, np.arange(len(s)))
    # band-limited reading between the samples
    j = np.floor(where).astype(int); u = where - j; y = np.zeros(len(g)); H = 12
    for k in range(-H + 1, H + 1): d = u - k; y += np.take(s, j + k, mode='clip') * np.sinc(d) * np.cos(np.pi * d / (2 * H)) ** 2
    return y, f[i0:i1].mean(), f[i0:i1].min(), f[i0:i1].max()

# ---------------------------------------------------------------- tone and level

def level(y, sec=0.12, floor=0.35):
    """The same loudness from end to end."""
    n = int(sec * R) | 1; w = np.hanning(n); w /= w.sum(); e = np.sqrt(np.convolve(np.pad(y * y, n // 2, 'reflect'), w, 'valid')); return y / np.maximum(e, floor * np.median(e))

THIRD = np.geomspace(60, 20000, 34)
def tone(y):
    """Loudness in thirds of an octave, in dB."""
    n = 8192; s = np.zeros(n // 2 + 1); w = np.hanning(n); c = 0
    for p in range(0, len(y) - n, n // 2): s += np.abs(np.fft.rfft(y[p:p + n] * w)) ** 2; c += 1
    s /= max(1, c); f = np.fft.rfftfreq(n, 1 / R); return np.array([10 * np.log10(s[(f >= q / 1.19) & (f <= q * 1.19)].mean() + 1e-9) for q in THIRD])

def shape(y, db, wrap=False):
    """Changes the tone by db at THIRD."""
    n = 4096; f = np.fft.rfftfreq(n, 1 / R); h = np.fft.irfft(10 ** (np.interp(np.log(np.maximum(f, 20)), np.log(THIRD), db) / 20)); h = np.roll(h, n // 2) * np.hanning(n)
    if wrap: return fftconvolve(np.concatenate([y[-n:], y, y[:n]]), h, 'same')[n:-n]
    return fftconvolve(y, h, 'same')

def split(y, cycles=7):
    """The part that repeats from cycle to cycle, and the rest (the hiss, the wind, the roughness)."""
    w = np.hanning(cycles + 2)[1:-1]; w /= w.sum(); h = cycles // 2; q = np.pad(y, h * CYCLE, 'wrap' if len(y) == N else 'reflect'); r = sum(q[k * CYCLE:k * CYCLE + len(y)] * w[k] for k in range(cycles)); return r, y - r

# ---------------------------------------------------------------- a loop out of stretches

def step(a, b, span=4):
    """How far b has to be moved (whole beats) to be in step with a."""
    n = min(len(a), len(b)) - span * P; A = band(a, None, 2600); B = band(b, None, 2600); return max(range(span), key=lambda k: float(np.dot(A[:n], B[k * P:k * P + n])))

def notes(y):
    """The first twelve harmonics as complex numbers."""
    t = np.arange(len(y)) / P; return np.array([(y * np.exp(-2j * np.pi * k * t)).mean() for k in range(1, 13)])

def turn(y, to):
    """Turns every harmonic of y (whole cycles long) to the phase it has in `to`, so that one sound fades into the other without a hollow in between."""
    B = np.fft.rfft(y); at = np.arange(1, 13) * len(y) / P; return np.fft.irfft(B * np.exp(1j * np.interp(np.arange(len(B)), at, np.unwrap(np.angle(to * np.conj(notes(y)))))), len(y))

def join(parts, fade=CYCLE * 14):
    """One loop: the parts in a ring, equally long, each start faded into the end before it."""
    m = len(parts); long = N // m + fade; ref = parts[0]; out = np.zeros(N); u = np.linspace(0, 1, fade)
    # half way between fading a tone (in step) and a noise (not)
    up = (np.sin(u * np.pi / 2) + u) / 2
    for i, p in enumerate(parts):
        p = p[(len(p) - long) // 2 // CYCLE * CYCLE:]; p = p[(step(ref[:20 * CYCLE], p[:24 * CYCLE]) if i else 0) * P:][:long].copy()
        if i == 0: ref = p
        if len(p) < long: raise SystemExit(f'part {i} is {(long - len(p)) / R:.2f} s too short')
        if i: p = turn(p, notes(parts[0]))
        p[:fade] *= up; p[-fade:] *= up[::-1]; out[np.arange(i * (N // m), i * (N // m) + long) % N] += p
    return out

def loop(x, spans, lo, hi, air):
    parts = []; f = []
    for a, b in spans: y, m, u, v = straighten(x, a, b, lo, hi); parts.append(level(y)); f.append(m); print(f'  {a:.2f}-{b:.2f}: {u:.0f}..{v:.0f} beats/s, {len(y) / R:.2f} s')
    T = [tone(p) for p in parts]; mean = np.mean(T, 0); parts = [level(shape(p, np.clip(mean - q, -9, 9))) for p, q in zip(parts, T)]
    r, h = split(join(parts)); return r + h * air, float(np.mean(f))

# ---------------------------------------------------------------- the other revs, out of the real ones

def peaks(y, beat):
    """The loudness of the engine's own notes over the pitch, as it plays at `beat`: a smooth curve through the harmonics."""
    r, _ = split(y); s = np.abs(np.fft.rfft(r[:N])) / N; k = np.arange(1, 24); at = np.round(k * N / P).astype(int); db = np.array([20 * np.log10(np.sqrt((s[a - 3:a + 4] ** 2).sum()) + 1e-7) for a in at])
    fit = np.polyfit(np.log(k), db, 3); return lambda f: np.polyval(fit, np.log(np.clip(f / beat, 1, 23)))

def lumps(depth, wild, seed):
    """Every beat of a cycle has its own strength (four cylinders are never alike), and at low revs no cycle is like the last."""
    g = np.random.default_rng(seed); own = np.array([1.0, -.55, .35, -.8]); b = 1 + depth * np.tile(own, N // CYCLE) + wild * g.standard_normal(N // P); b = np.clip(b, .12, 1.9)
    return np.interp(np.arange(N), np.arange(-1, N // P + 1) * P + P / 2, np.concatenate([[b[-1]], b, [b[0]]]))

def lower(y, native, beat, depth, wild, seed):
    """The loop as the engine sounds at fewer revs: the exhaust rings at the same pitches as before, so its tone does not sink with the notes."""
    e = peaks(y, native); g = np.maximum(THIRD, R / P); db = np.clip(e(g * beat * P / R) - e(g * native * P / R), -4, 15); return level(shape(y, db, True) * lumps(depth, wild, seed), .3)

def closed(y, native):
    """The throttle shut: no fire behind the notes, only the engine turning over and now and then a cylinder that still burns."""
    db = -np.clip(np.log2(np.maximum(THIRD, 1) / 620), 0, 9) * 7.5; q = shape(y, db, True); r, h = split(q); return level((r * .8 + h * 1.5) * lumps(.22, .3, 21), .4)

def fit(y, ref):
    """Brings a loop in step with another one."""
    A = np.fft.rfft(ref); B = np.fft.rfft(y); C = A * np.conj(B); C[np.fft.rfftfreq(N, 1 / R) > 2600] = 0; return turn(np.roll(y, int(np.argmax(np.fft.irfft(C, N)))), notes(ref))

# ---------------------------------------------------------------- the short ones

def thump(x, t, n=0.13):
    """A gear change: the blow behind the notes (all below the lowest note) and the crack on top of it."""
    lo = band(x, 45, 340); w = int(max(range(-60, 60), key=lambda k: (lo[int((t + k / 1000 - .012) * R):int((t + k / 1000 + .012) * R)] ** 2).sum())); a = int((t + w / 1000 - .02) * R); m = int(n * R)
    e = np.minimum(1, np.arange(m) / (.006 * R)) * np.exp(-np.maximum(0, np.arange(m) / R - .035) * 26) * np.minimum(1, (m - np.arange(m)) / (.02 * R)); return (lo[a:a + m] + band(x, 2600)[a:a + m] * .35 * np.exp(-np.arange(m) / R * 45)) * e

def pop(base, k):
    """Unburnt fuel that goes off in the hot exhaust."""
    g = np.random.default_rng(90 + k); m = int(.09 * R); s = 1.35 + .28 * k; b = np.interp(np.arange(m) * s, np.arange(len(base)), base, right=0); h = band(g.standard_normal(m + 2000), 480 + 90 * k, 2600 + 500 * k, 2)[1000:1000 + m]
    q = np.arange(m) / R; return b / np.abs(b).max() * .8 + h / np.abs(h).max() * .75 * np.exp(-q * (85 + 14 * k)) * np.minimum(1, q * 2500)

if __name__ == '__main__':
    x = band(load(150337), 45); y = band(x, 110)
    print('high'); high, fh = loop(y, [(8.22, 8.93), (24.82, 25.5), (90.55, 91.28), (58.3, 58.98)], 560, 700, .62)
    print('mid'); mid, fm = loop(y, [(10.52, 12.1), (30.72, 31.96), (25.66, 26.9), (66.98, 68.2)], 440, 560, .65)
    high = fit(high, mid)
    L = {'idle': lower(mid, fm, 225, .5, .16, 3), 'low': lower(mid, fm, 330, .24, .08, 5), 'mid': mid, 'high': high, 'off': closed(mid, fm)}
    L = {k: v / np.sqrt((v ** 2).mean()) for k, v in L.items()}
    shots = {f'shift{i}': thump(x, t) for i, t in enumerate((59.18, 60.45, 91.37, 92.97))}; shots.update({f'pop{i}': pop(shots[f'shift{i % 4}'], i) for i in range(6)})
    gain = .84 / max(np.abs(v).max() for v in L.values()); L = {k: v * gain for k, v in L.items()}; shots = {k: v / np.abs(v).max() * .9 for k, v in shots.items()}
    # one after another: the loops with their margins, the short ones with silence between them
    M = int(.12 * R) // CYCLE * CYCLE; out = []; at = 0; S = {'beat': R / P, 'loop': N / R, 'at': {}}
    for k, v in L.items(): out.append(np.concatenate([v[-M:], v, v[:M], np.zeros(2000)])); S['at'][k] = round((at + M) / R, 5); at += len(out[-1])
    for k, v in shots.items(): out.append(np.concatenate([v, np.zeros(int(.07 * R))])); S['at'][k] = [round(at / R, 4), round(len(v) / R, 3)]; at += len(out[-1])
    a = np.concatenate(out); print(f'beats: high {fh:.0f}, mid {fm:.0f}; {len(a) / R:.1f} s'); print(json.dumps(S))
    for k, v in L.items():
        r, h = split(v); same = np.corrcoef(band(v, None, 2600), band(L['mid'], None, 2600))[0, 1]; seam = abs(v[0] - v[-1]) / np.abs(np.diff(v)).mean()
        print(f'  {k:5s} notes over the rest {10 * np.log10((r ** 2).mean() / (h ** 2).mean()):5.1f} dB, peak {np.abs(v).max():.2f}, in step with mid {same:.2f}, seam {seam:.2f}')
    def save(path, y):
        w = wave.open(path, 'wb'); w.setparams((1, 2, R, 0, 'NONE', '')); w.writeframes((np.clip(y, -1, 1) * 32767).astype('<i2').tobytes()); w.close()
    os.makedirs(OUT, exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        save(d + '/a.wav', a)
        for e, q in (('ogg', ['-c:a', 'libvorbis', '-q:a', '5']), ('mp3', ['-c:a', 'libmp3lame', '-b:a', '112k'])): subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', d + '/a.wav', '-map_metadata', '-1', *q, f'{OUT}/engine.{e}'], check=True); print(e, os.path.getsize(f'{OUT}/engine.{e}') // 1024, 'KB')
    if KEEP:
        os.makedirs(KEEP, exist_ok=True); json.dump(S, open(KEEP + '/engine.json', 'w'))
        for k, v in L.items(): save(f'{KEEP}/{k}.wav', np.tile(v, 2))
        save(KEEP + '/shots.wav', np.concatenate([np.concatenate([v, np.zeros(R // 4)]) for v in shots.values()]))
