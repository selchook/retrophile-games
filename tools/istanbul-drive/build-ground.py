# Istanbul Drive: what the ground and the roofs are made of. Every sheet repeats without a seam and is worked out from
# noise and simple shapes: a relief, its colour and its roughness.
#   python3 tools/istanbul-drive/build-ground.py public/assets/ayvago/istanbul-drive
# ground.webp (colour) and ground-n.webp (normal x, normal y, roughness): strips of 512 px tiles from the top, in the order of SHEETS.
import math, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
OUT = sys.argv[1]; N = 512
def noise(cells, seed, octaves=5, gain=0.5):
    g = np.random.default_rng(seed); out = np.zeros((N, N)); amp, tot = 1.0, 0
    for o in range(octaves):
        c = cells * 2 ** o
        if c > N // 2: break
        a = np.pad(g.random((c, c)), 3, mode='wrap'); k = np.linspace(3, c + 3, N, endpoint=False) - 0.5; yy, xx = np.meshgrid(k, k, indexing='ij'); out += amp * ndimage.map_coordinates(a, [yy, xx], order=3); tot += amp; amp *= gain
    return out / tot
def cells(n, seed, k=2):
    """Distances to the nearest and the next of n scattered points, and which one it is."""
    g = np.random.default_rng(seed); p = g.random((n, 2)) * N; q = np.concatenate([p + [i * N, j * N] for i in (-1, 0, 1) for j in (-1, 0, 1)]); from scipy.spatial import cKDTree
    yy, xx = np.mgrid[0:N, 0:N]; d, i = cKDTree(q).query(np.stack([yy, xx], -1).reshape(-1, 2), k=2); return d[:, 0].reshape(N, N), d[:, 1].reshape(N, N), (i[:, 0] % n).reshape(N, N)
mix = lambda a, b, t: np.asarray(a) * (1 - t[..., None]) + np.asarray(b) * t[..., None]
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
yy, xx = np.mgrid[0:N, 0:N] / N

def asphalt():                              # 5 m
    a, b, i = cells(60000, 5); g = np.random.default_rng(6).random(60000)[i]; stone = step(1.5, 0.5, a) * (g > 0.35); wear = noise(2, 7); patch = noise(5, 9, 4); h = stone * 0.5 + noise(128, 8, 2) * 0.5
    c = mix((0.092, 0.092, 0.095), (0.215, 0.211, 0.203), stone * (0.15 + 0.75 * g * g)) * (0.86 + 0.18 * wear + 0.12 * patch)[..., None]
    crack = np.abs(noise(4, 21, 6, 0.6) - 0.5) < 0.0022; c[crack] *= 0.74; h[crack] -= 0.6; return h * 1.0, c, 0.90 - 0.08 * stone + 0.05 * wear
def slabs(n, m, col, col2, seed, gap=0.012, bevel=0.03, run=0.0, rough=0.7):   # paving: n by m slabs, every row shifted by run
    g = np.random.default_rng(seed); r = np.floor(yy * m).astype(int); x = (xx * n + r * run) % n; i = np.floor(x).astype(int) % n; fx, fy = x % 1, (yy * m) % 1; d = np.minimum(np.minimum(fx, 1 - fx) / n, np.minimum(fy, 1 - fy) / m) * min(n, m); t = g.random((m, n))[r, i]; joint = step(gap, gap + bevel, d)
    c = mix(col, col2, t * 0.75 + 0.25 * noise(6, seed + 1)) * (0.80 + 0.24 * noise(3, seed + 2) + 0.10 * (noise(96, seed + 3, 2) - 0.5))[..., None]; c = mix(np.array(col) * 0.42, c, joint); return joint * 3.0 + (t - 0.5) * 1.2 + noise(96, seed + 4, 2) * 0.7, c, rough + 0.2 * (1 - joint) + 0.08 * (noise(5, seed) - 0.5)
def turf(seed, n, soil, lush):              # 4 m: blades drawn one over the other, thinner where the soil shows
    K = N * 2; g = np.random.default_rng(seed); im = Image.new('RGB', (K, K)); hi = Image.new('L', (K, K), 0); d, dh = ImageDraw.Draw(im), ImageDraw.Draw(hi); m = 0.65 * noise(4, seed + 1) + 0.35 * noise(18, seed + 2, 4); dry = noise(5, seed + 3); c0 = mix((0.105, 0.080, 0.055), (0.235, 0.185, 0.125), noise(60, seed + 4, 3)); c0 = c0 * (0.55 + 0.45 * step(0.75, 0.5, m))[..., None]
    im.paste(Image.fromarray((np.clip(c0, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)).resize((K, K), Image.BICUBIC)); P = g.random((n, 2)) * K; A = g.uniform(0, math.tau, n); Lg = g.uniform(9, 24, n); T = g.random(n)
    for k in range(n):
        x, y = P[k]; i, j = int(y / 2) % N, int(x / 2) % N
        if m[i, j] < soil + 0.10 * (T[k] - 0.5): continue
        t = k / n; w = np.clip((dry[i, j] - 0.5) * 2.4 + (T[k] - 0.62) * 1.1, 0, 0.8); col = (np.array((0.055, 0.105, 0.022)) * (1 - t) + np.array((0.165, 0.265, 0.062)) * t * lush) * (0.75 + 0.5 * T[k]); col = col * (1 - w) + np.array((0.29, 0.255, 0.115)) * (0.6 + 0.5 * t) * w; q = tuple(int(255 * v ** (1 / 2.2)) for v in col); ax, ay = math.cos(A[k]) * Lg[k], math.sin(A[k]) * Lg[k]
        for ox in ((0, K) if x < 26 else (0, -K) if x > K - 26 else (0,)):
            for oy in ((0, K) if y < 26 else (0, -K) if y > K - 26 else (0,)): L = [(x + ox, y + oy), (x + ox + ax, y + oy + ay)]; d.line(L, fill=q, width=3); dh.line(L, fill=int(60 + 195 * t), width=3)
    c = (np.asarray(im.resize((N, N), Image.LANCZOS)) / 255.0) ** 2.2; h = np.asarray(hi.resize((N, N), Image.LANCZOS)) / 255.0; return h * 5 + m * 3, c, np.full((N, N), 0.95)
def grass(): return turf(31, 42000, 0.22, 1.15)
def earth(): return turf(61, 26000, 0.49, 1.0)  # gardens between the houses
def pavers():                               # 2.4 m: interlocking blocks of 10 by 20 cm, laid in a herringbone
    n = 24; i, j = np.floor(xx * n).astype(int), np.floor(yy * n).astype(int); fx, fy = xx * n % 1, yy * n % 1; m = (i - j) % 4; far = np.full((N, N), 9.0); L, R, U, D = fx, 1 - fx, fy, 1 - fy
    d = np.select([m == 0, m == 1, m == 2, m == 3], [np.minimum(L, np.minimum(U, D)), np.minimum(R, np.minimum(U, D)), np.minimum(D, np.minimum(L, R)), np.minimum(U, np.minimum(L, R))]); bi = np.where(m == 1, i - 1, i) % n; bj = np.where(m == 2, j - 1, j) % n; g = np.random.default_rng(141); t, warm = g.random((n, n))[bj, bi], (g.random((n, n)) > 0.8)[bj, bi]
    k = step(0.03, 0.17, d); c = mix((0.270, 0.262, 0.250), (0.420, 0.408, 0.388), t * 0.7 + 0.3 * noise(6, 142)); c = np.where(warm[..., None], c * (1.06, 0.97, 0.90), c) * (0.82 + 0.26 * noise(3, 143, 6) + 0.22 * (noise(128, 144, 2) - 0.5))[..., None]; return k * 2.6 + (t - 0.5) * 0.9 + noise(110, 145, 2) * 0.7, mix((0.115, 0.108, 0.098), c, k), 0.86 - 0.05 * t
def tactile():                              # 1.6 m: yellow slabs of 40 cm with four bars, a guide for the feet of the blind
    fy, fx = xx * 4 % 1, yy * 4 % 1; j = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)); k = step(0.01, 0.03, j); b = np.abs((fy * 4) % 1 - 0.5); bar = step(0.30, 0.20, b) * step(0.05, 0.09, np.minimum(fx, 1 - fx)); w = noise(5, 191, 6); c = mix((0.40, 0.275, 0.050), (0.60, 0.42, 0.085), bar * 0.7 + 0.3 * noise(40, 192, 3)) * (0.62 + 0.62 * w)[..., None]; return bar * 3 + k * 2, mix((0.12, 0.11, 0.09), c, k), np.full((N, N), 0.78)
def sand():
    a = noise(4, 41); r = noise(70, 42, 3); return a * 3 + r * 1.2, mix((0.60, 0.50, 0.36), (0.80, 0.71, 0.55), a * 0.7 + r * 0.3), np.full((N, N), 0.95)
def concrete():                             # 4 m: yards and forecourts
    a, b = noise(3, 51, 6), noise(120, 52, 2); j = np.minimum(np.minimum(xx % 0.5, 0.5 - xx % 0.5), np.minimum(yy % 0.5, 0.5 - yy % 0.5)); k = step(0.002, 0.006, j); c = mix((0.40, 0.39, 0.37), (0.60, 0.585, 0.555), a) * (0.94 + 0.12 * b)[..., None]; return k * 2 + a * 1.5 + b * 0.5, c * (0.55 + 0.45 * k)[..., None], 0.84 + 0.1 * (a - 0.5)
def rocks():                                # 6.4 m: the breakwater's boulders
    a, b, i = cells(46, 71); g = np.random.default_rng(72).random(46)[i]; e = b - a; h = np.minimum(e, 34) / 34; h = 1 - (1 - h) ** 2; n = noise(12, 73); c = mix((0.30, 0.29, 0.27), (0.60, 0.57, 0.52), g * 0.6 + n * 0.4) * (0.22 + 0.78 * step(0, 15, e))[..., None]; return h * 22 + n * 5, c, 0.88 - 0.1 * g
def tiles():                                # 3.2 m: a tiled roof, rows run along x
    rows_, cols = 9, 14; fy = (yy * rows_) % 1; r = np.floor(yy * rows_).astype(int); fx = (xx * cols) % 1; i = np.floor(xx * cols).astype(int); t = np.random.default_rng(81).random((rows_, cols))[r, i]; wave = np.cos(fx * 2 * math.pi) * 0.5 + 0.5; h = wave * 5 + fy * 5; c = mix((0.46, 0.17, 0.09), (0.70, 0.33, 0.19), t * 0.8 + noise(20, 82) * 0.2) * (0.62 + 0.38 * step(0, 0.16, fy))[..., None] * (0.72 + 0.28 * wave)[..., None]; c = mix(c, (0.30, 0.27, 0.22), np.clip((noise(3, 83) - 0.52) * 2, 0, 0.5)); return h, c, np.full((N, N), 0.86)
def bitumen():                              # 5 m: a flat roof
    a, b = noise(3, 91, 6), noise(150, 92, 2); j = np.minimum(xx * 5 % 1, 1 - xx * 5 % 1); k = step(0.01, 0.03, j); c = mix((0.33, 0.33, 0.33), (0.56, 0.55, 0.53), a) * (0.9 + 0.2 * b)[..., None]; return k * 2 + b * 2, c * (0.75 + 0.25 * k)[..., None], np.full((N, N), 0.92)
def paint():                                # 2 m: road paint, worn down to the stones
    a, b, i = cells(5200, 101); w = noise(4, 102, 6, 0.65); hole = step(0.70, 0.80, w * 0.75 + 0.35 * noise(60, 103, 3)); c = mix((0.80, 0.80, 0.77), (0.26, 0.26, 0.26), hole * 0.85) * (0.93 + 0.1 * noise(40, 104))[..., None]; return step(3.4, 1.4, a) * 0.8 + (1 - hole) * 0.8, c, 0.62 + 0.25 * hole
def kerb():                                 # 1 m: kerb stone
    n = noise(80, 111, 3); j = np.minimum(xx, 1 - xx); k = step(0.004, 0.014, j); c = mix((0.40, 0.395, 0.385), (0.58, 0.575, 0.56), n * 0.6 + noise(3, 112) * 0.4) * (0.5 + 0.5 * k)[..., None]; return k * 3 + n, c, np.full((N, N), 0.8)
def cycle():                                # 3.2 m: the blue cycle path
    a = noise(4, 121); b = noise(130, 122, 2); return b * 1.6, mix(mix((0.070, 0.120, 0.180), (0.115, 0.185, 0.262), a * 0.5 + b * 0.5), (0.15, 0.155, 0.16), 0.75 * step(0.60, 0.74, noise(6, 123, 6, 0.65))), np.full((N, N), 0.86)
def tartan(): a = noise(3, 131); b = noise(140, 132, 2); return b * 2.4, mix((0.30, 0.11, 0.07), (0.46, 0.18, 0.11), a * 0.4 + b * 0.6), np.full((N, N), 0.92)
def render():                               # 4 m: smooth rendered walls, ledges, soffits
    a, b = noise(3, 171, 6), noise(140, 172, 2); s = ndimage.gaussian_filter1d(noise(64, 173, 3), 24, axis=0, mode='wrap'); s = (s - s.mean()) / s.std(); c = mix((0.60, 0.59, 0.57), (0.76, 0.75, 0.73), a) * (0.95 + 0.10 * b)[..., None] * (1 - 0.07 * np.clip(s - 0.6, 0, 2))[..., None]; return a * 2 + b * 1.2, c, 0.82 + 0.08 * (a - 0.5)
def hedge():                                # 1.6 m: clipped leaves, one over the other
    h = np.zeros((N, N)); c = np.zeros((N, N, 3)); g = np.random.default_rng(181); c[:] = (0.030, 0.048, 0.016)
    for k in range(5200):
        x, y, a, l, w = g.random() * N, g.random() * N, g.random() * math.tau, g.uniform(9, 15), g.uniform(4.5, 7); r = int(l) + 2; X, Y = np.meshgrid(np.arange(-r, r + 1), np.arange(-r, r + 1)); u = (X * math.cos(a) + Y * math.sin(a)) / l; v = (-X * math.sin(a) + Y * math.cos(a)) / w; m = np.abs(v) < (1 - u * u) * 0.95; m &= np.abs(u) < 1; ii, jj = (Y + int(y)) % N, (X + int(x)) % N; t = k / 5200
        col = mix((0.05, 0.10, 0.025), (0.17, 0.29, 0.07), np.full(X.shape, np.clip(t * 0.75 + g.uniform(-0.1, 0.3), 0, 1))) * (0.82 + 0.35 * (v > 0) - 0.3 * (np.abs(v) < 0.10))[..., None]; hh = t * 14 + (1 - np.abs(v)) * 3 + u * g.uniform(-3, 3); h[ii[m], jj[m]] = hh[m]; c[ii[m], jj[m]] = col[m]
    return h, c, np.full((N, N), 0.62)
SHEETS = [asphalt, pavers, grass, sand, concrete, earth, rocks, lambda: slabs(16, 32, (0.36, 0.33, 0.31), (0.53, 0.47, 0.43), 151, 0.03, 0.12, 0.5, 0.8), kerb, paint, tiles, bitumen, tartan, cycle, lambda: slabs(4, 8, (0.36, 0.352, 0.342), (0.50, 0.49, 0.475), 161, 0.006, 0.014, 0.5, 0.52), render, hedge, tactile]
def bake(f):
    h, c, r = f(); h = ndimage.gaussian_filter(h, 0.7, mode='wrap'); nx = -ndimage.sobel(h, 1, mode='wrap') / 8; ny = ndimage.sobel(h, 0, mode='wrap') / 8; q = np.sqrt(nx * nx + ny * ny + 1); occ = np.clip(ndimage.gaussian_filter(h, 5, mode='wrap') - h, 0, 8) * 0.045; c = np.clip(c * (1 - np.clip(occ, 0, 0.45))[..., None], 0, 1)
    c = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - 0.055); u8 = lambda a: (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8); return u8(c), u8(np.stack([nx / q * 0.5 + 0.5, ny / q * 0.5 + 0.5, r], -1))
with ThreadPoolExecutor(4) as ex: L = list(ex.map(bake, SHEETS))
ROW = 6 # sheets side by side: one long strip is more than a phone's largest texture
for i, f in enumerate(('ground', 'ground-n')): Image.fromarray(np.concatenate([np.concatenate([q[i] for q in L[k:k + ROW]], 1) for k in range(0, len(L), ROW)])).save(f'{OUT}/{f}.webp', quality=(80, 82)[i], method=6)
print(len(L), 'sheets')
