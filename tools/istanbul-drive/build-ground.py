# Istanbul Drive: what the ground and the roofs are made of. Every sheet repeats without a seam and is worked out from
# noise and simple shapes: a relief, its colour and its roughness.
#   python3 tools/istanbul-drive/build-ground.py public/assets/ayvago/istanbul-drive
# ground.webp (colour) and ground-n.webp (normal x, normal y, roughness): strips of 512 px tiles from the top, in the order of SHEETS.
import math, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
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
    c = mix((0.200, 0.200, 0.203), (0.315, 0.312, 0.306), stone * (0.2 + 0.6 * g)) * (0.90 + 0.12 * wear + 0.08 * patch)[..., None]
    crack = np.abs(noise(4, 21, 6, 0.6) - 0.5) < 0.0022; c[crack] *= 0.74; h[crack] -= 0.6; return h * 1.0, c, 0.90 - 0.08 * stone + 0.05 * wear
def slabs(n, m, col, col2, seed, gap=0.012, bevel=0.03, run=0.0, rough=0.7):   # paving: n by m slabs, every row shifted by run
    g = np.random.default_rng(seed); r = np.floor(yy * m).astype(int); x = (xx * n + r * run) % n; i = np.floor(x).astype(int) % n; fx, fy = x % 1, (yy * m) % 1; d = np.minimum(np.minimum(fx, 1 - fx) / n, np.minimum(fy, 1 - fy) / m) * min(n, m); t = g.random((m, n))[r, i]; joint = step(gap, gap + bevel, d)
    c = mix(col, col2, t * 0.75 + 0.25 * noise(6, seed + 1)) * (0.80 + 0.24 * noise(3, seed + 2) + 0.10 * (noise(96, seed + 3, 2) - 0.5))[..., None]; c = mix(np.array(col) * 0.42, c, joint); return joint * 3.0 + (t - 0.5) * 1.2 + noise(96, seed + 4, 2) * 0.7, c, rough + 0.2 * (1 - joint) + 0.08 * (noise(5, seed) - 0.5)
def grass():                                # 4 m
    a = noise(90, 31, 3, 0.8); b = noise(5, 32); s = ndimage.gaussian_filter1d(noise(160, 33, 2), 3.0, axis=0, mode='wrap'); c = mix((0.105, 0.165, 0.045), (0.30, 0.37, 0.12), np.clip((s - 0.5) * 3.2 + 0.5, 0, 1)); c = mix(c, (0.40, 0.36, 0.18), np.clip((b - 0.52) * 2.2, 0, 0.45)); return s * 5 + a * 2, c * (0.80 + 0.4 * a)[..., None], np.full((N, N), 0.95)
def sand():
    a = noise(4, 41); r = noise(70, 42, 3); return a * 3 + r * 1.2, mix((0.60, 0.50, 0.36), (0.80, 0.71, 0.55), a * 0.7 + r * 0.3), np.full((N, N), 0.95)
def concrete():                             # 4 m: yards and forecourts
    a, b = noise(3, 51, 6), noise(120, 52, 2); j = np.minimum(np.minimum(xx % 0.5, 0.5 - xx % 0.5), np.minimum(yy % 0.5, 0.5 - yy % 0.5)); k = step(0.002, 0.006, j); c = mix((0.40, 0.39, 0.37), (0.60, 0.585, 0.555), a) * (0.94 + 0.12 * b)[..., None]; return k * 2 + a * 1.5 + b * 0.5, c * (0.55 + 0.45 * k)[..., None], 0.84 + 0.1 * (a - 0.5)
def earth():                                # 4 m: gardens between the houses
    a, b, i = cells(2600, 61); g = np.random.default_rng(62).random(2600)[i]; n = noise(5, 63); leaf = step(7, 3, a) * (g > 0.45); c = mix((0.17, 0.125, 0.085), (0.30, 0.235, 0.16), noise(40, 64, 4)); m = 0.6 * n + 0.4 * noise(22, 66, 4); c = mix(c, (0.19, 0.235, 0.095), step(0.30, 0.66, m) * 0.72); c = mix(c, (0.25, 0.30, 0.12), leaf * step(0.38, 0.6, n) * 0.7); return leaf * 2 + noise(40, 65, 4) * 4, c, np.full((N, N), 0.95)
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
    a = noise(4, 121); b = noise(130, 122, 2); return b * 1.6, mix((0.055, 0.14, 0.26), (0.10, 0.22, 0.37), a * 0.6 + b * 0.4), np.full((N, N), 0.86)
def tartan(): a = noise(3, 131); b = noise(140, 132, 2); return b * 2.4, mix((0.30, 0.11, 0.07), (0.46, 0.18, 0.11), a * 0.4 + b * 0.6), np.full((N, N), 0.92)
SHEETS = [asphalt, lambda: slabs(6, 6, (0.47, 0.455, 0.43), (0.64, 0.62, 0.585), 141, run=0.0), grass, sand, concrete, earth, rocks, lambda: slabs(16, 32, (0.36, 0.33, 0.31), (0.53, 0.47, 0.43), 151, 0.03, 0.12, 0.5, 0.8), kerb, paint, tiles, bitumen, tartan, cycle, lambda: slabs(4, 8, (0.52, 0.51, 0.50), (0.70, 0.69, 0.675), 161, 0.006, 0.014, 0.5, 0.52)]
def bake(f):
    h, c, r = f(); h = ndimage.gaussian_filter(h, 0.7, mode='wrap'); nx = -ndimage.sobel(h, 1, mode='wrap') / 8; ny = ndimage.sobel(h, 0, mode='wrap') / 8; q = np.sqrt(nx * nx + ny * ny + 1); occ = np.clip(ndimage.gaussian_filter(h, 5, mode='wrap') - h, 0, 8) * 0.045; c = np.clip(c * (1 - np.clip(occ, 0, 0.45))[..., None], 0, 1)
    c = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - 0.055); u8 = lambda a: (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8); return u8(c), u8(np.stack([nx / q * 0.5 + 0.5, ny / q * 0.5 + 0.5, r], -1))
with ThreadPoolExecutor(4) as ex: L = list(ex.map(bake, SHEETS))
for i, f in enumerate(('ground', 'ground-n')): Image.fromarray(np.concatenate([q[i] for q in L])).save(f'{OUT}/{f}.webp', quality=(80, 82)[i], method=6)
print(len(L), 'sheets')
