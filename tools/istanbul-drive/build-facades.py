# Istanbul Drive: the houses' faces. Paints one bay of one floor at a time (3.2 m by 3 m) as a relief: layers of
# height, colour, roughness and glass, from which shade, normals and masks follow; then the rooms behind the
# glass. Everything here is the studio's own drawing.
#   python3 tools/istanbul-drive/build-facades.py public/assets/ayvago/istanbul-drive
# facade.webp (colour), facade-n.webp (normal x, normal y, roughness), facade-m.webp (tint, glass, see-through or, for
# the walls, the relief's height from 0.20 m behind the wall to 0.07 m before it): square tiles in rows of four from
# the top; rooms.webp: a strip of them.
import math, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
OUT = sys.argv[1]; N, S, W, H = 1024, 256, 3.2, 3.0; R = np.random.default_rng(34)

def noise(n, cells, seed, octaves=4, wrap=True):
    g = np.random.default_rng(seed); out = np.zeros((n, n)); amp = 1.0; tot = 0
    for o in range(octaves):
        c = cells * 2 ** o
        if c > n // 2: break
        a = g.random((c, c)); a = np.pad(a, 2, mode='wrap'); k = np.linspace(2, c + 2, n, endpoint=False) - 0.5; yy, xx = np.meshgrid(k, k, indexing='ij'); out += amp * ndimage.map_coordinates(a, [yy, xx], order=3); tot += amp; amp *= 0.5
    return out / tot
GRAIN = noise(N, 128, 1, 3); BLOT = noise(N, 3, 2, 5); STREAK = ndimage.gaussian_filter1d(noise(N, 85, 3, 2), 150, axis=0, mode='wrap'); STREAK = 0.5 + (STREAK - STREAK.mean()) / STREAK.std() * 0.028

class Tile:
    def __init__(s, wall=(0.80, 0.79, 0.77), rough=0.88, tint=1.0, dirt=1.0):
        s.h = np.zeros((N, N)) + (GRAIN - 0.5) * 0.004; s.c = np.ones((N, N, 3)) * wall; s.c *= (1 + (GRAIN[..., None] - 0.5) * 0.10) * (1 + (BLOT[..., None] - 0.5) * 0.13 * dirt); s.c *= 1 - np.clip(STREAK - 0.52, 0, 1)[..., None] * 0.9 * dirt
        s.r = np.full((N, N), rough); s.t = np.full((N, N), float(tint)); s.g = np.zeros((N, N)); s.a = np.ones((N, N)); s.rail = False
    def box(s, x0, y0, x1, y1):
        """Metres from the bay's lower left corner, to a slice of the picture."""
        f = lambda v, l: int(round(min(max(v / l, 0), 1) * N)); return slice(N - f(y1, H), N - f(y0, H)), slice(f(x0, W), f(x1, W))
    def rect(s, x0, y0, x1, y1, h=None, c=None, r=None, t=0.0, g=0.0, a=None, grain=0.05):
        b = s.box(x0, y0, x1, y1)
        if h is not None: s.h[b] = h
        if c is not None: s.c[b] = np.array(c) * (1 + (GRAIN[b][..., None] - 0.5) * grain)
        if r is not None: s.r[b] = r
        s.t[b] = t; s.g[b] = g
        if a is not None: s.a[b] = a
    def glass(s, x0, y0, x1, y1, h=-0.10): s.rect(x0, y0, x1, y1, h, (0.10, 0.12, 0.13), 0.06, 0, 1.0, grain=0)
    def window(s, x0, y0, x1, y1, sash=2, frame=(0.90, 0.90, 0.89), fw=0.055, depth=0.12, sill=True, transom=0.0, reveal=None):
        s.rect(x0, y0, x1, y1, -depth, reveal or (0.62, 0.61, 0.60), 0.8, 0.6)
        m = 0.03; s.rect(x0 + m, y0 + m, x1 - m, y1 - m, -depth + 0.035, frame, 0.42); w = (x1 - x0 - 2 * m) / sash
        for i in range(sash):
            a, b = x0 + m + i * w + fw, x0 + m + (i + 1) * w - fw * (0.55 if i < sash - 1 else 1); a = a if i == 0 else a - fw * 0.45; top = y1 - m - fw
            if transom: s.glass(a, top - transom + fw * 0.5, b, top, -depth); top -= transom + fw * 0.5
            s.rect(a - 0.012, y0 + m + fw - 0.012, b + 0.012, top + 0.012, -depth + 0.02, (0.10, 0.10, 0.10), 0.7); s.glass(a, y0 + m + fw, b, top, -depth)
        if sill: s.rect(x0 - 0.07, y0 - 0.06, x1 + 0.07, y0 + 0.012, 0.07, (0.82, 0.81, 0.79), 0.5); s.drip(x0 - 0.05, x1 + 0.05, y0 - 0.06)
    def drip(s, x0, x1, y):
        """Rain runs off the ends of a sill and leaves its tracks."""
        g = np.random.default_rng(int(x0 * 997 + y * 131)); px, py = N / W, N / H
        for x in list(g.uniform(x0, x1, 5)) + [x0 + 0.01, x1 - 0.01, x0 + 0.03, x1 - 0.03]:
            l, w = g.uniform(0.25, 0.8), g.uniform(0.012, 0.04); i0, i1 = int((x - w) * px) % N, int((x + w) * px) % N; j0, j1 = int(N - y * py), int(min(N, N - (y - l) * py))
            if i1 <= i0 or j1 <= j0: continue
            f = np.linspace(1, 0, j1 - j0)[:, None] * np.sin(np.linspace(0, math.pi, i1 - i0))[None]; s.c[j0:j1, i0:i1] *= (1 - 0.17 * f)[..., None]
    def cooler(s, x, y):
        """The outdoor half of an air conditioner on its brackets, 0.8 m wide."""
        s.rect(x + 0.08, y - 0.05, x + 0.72, y, 0.03, (0.45, 0.45, 0.45), 0.6); s.rect(x, y, x + 0.80, y + 0.56, 0.07, (0.88, 0.88, 0.86), 0.45); yy, xx = np.mgrid[0:N, 0:N]; X, Y = xx / N * W, (N - yy) / N * H; d = np.hypot(X - x - 0.30, Y - y - 0.28)
        m = d < 0.235; s.h[m] = 0.045; s.c[m] = np.where((np.sin(d[m] * 260) > 0.1)[:, None], 0.30, 0.10); m = d < 0.05; s.c[m] = 0.5; s.rect(x + 0.60, y + 0.06, x + 0.76, y + 0.5, 0.068, (0.72, 0.72, 0.71), 0.5); s.rect(x + 0.80, y + 0.12, x + 0.86, y + 0.16, 0.03, (0.9, 0.9, 0.88), 0.5); s.rect(x + 0.84, y - 0.5, x + 0.87, y + 0.16, 0.03, (0.85, 0.85, 0.82), 0.5)
    def pipe(s, x):
        """A downpipe from the roof."""
        px = N / W; i0, i1 = int((x - 0.05) * px), int((x + 0.05) * px); f = np.linspace(-1, 1, i1 - i0); s.h[:, i0:i1] = 0.02 + 0.05 * np.sqrt(1 - f * f * 0.98); s.c[:, i0:i1] = (np.array((0.80, 0.79, 0.76))[None] * (0.72 + 0.28 * np.sqrt(1 - f * f * 0.98))[:, None])[None]; s.t[:, i0:i1] = 0.35; s.r[:, i0:i1] = 0.5
        for y in (0.4, 1.9): s.rect(x - 0.075, y, x + 0.075, y + 0.04, 0.07, (0.62, 0.61, 0.6), 0.5)
    # thin bars stay out of the relief: a look that steps through it would miss every other one
    def bars(s, x0, y0, x1, y1, step=0.11, c=(0.12, 0.12, 0.13)):
        for x in np.arange(x0, x1, step): s.rect(x, y0, x + 0.018, y1, None, c, 0.5)
        for y in (y0 + 0.05, (y0 + y1) / 2, y1 - 0.07): s.rect(x0, y, x1, y + 0.022, None, c, 0.5)
    def joints(s, xs, ys, w=0.008, d=-0.012, k=0.62):
        for x in xs: b = s.box(x - w / 2, 0, x + w / 2, H); s.h[b] = d; s.c[b] *= k
        for y in ys: b = s.box(0, y - w / 2, W, y + w / 2); s.h[b] = d; s.c[b] *= k
    def done(s):
        px = N / W; h = s.h; hx = np.pad(h, 64, mode='wrap'); occ = np.zeros((N, N))
        for sig, k in ((4, 2.2), (14, 2.0), (40, 1.5)): occ += np.clip(ndimage.gaussian_filter(hx, sig)[64:-64, 64:-64] - h, 0, 0.2) * k     # corners hold less light
        up = np.zeros((N, N))
        for d in (0.02, 0.05, 0.1, 0.18, 0.3): up = np.maximum(up, np.clip(np.roll(h, int(d * px), 0) - h - d * 0.35, 0, 0.1) * 8 * (1 - d * 1.6))    # under a ledge
        c = s.c * (1 - np.clip(occ, 0, 0.62))[..., None] * (1 - np.clip(up, 0, 0.45) * (1 - s.g * 0.5))[..., None]; k = 90.0; g = ndimage.gaussian_filter(h, 1.6, mode='wrap'); nx = -ndimage.sobel(g, 1, mode='wrap') / 8 * k; ny = ndimage.sobel(g, 0, mode='wrap') / 8 * k; q = np.sqrt(nx * nx + ny * ny + 1)
        dn = lambda a: a.reshape(S, N // S, S, N // S, -1).mean((1, 3)); to8 = lambda a: (np.clip(a, 0, 1) * 255 + 0.5).astype(np.uint8)
        srgb = lambda a: np.where(a <= 0.0031308, a * 12.92, 1.055 * np.clip(a, 1e-6, 1) ** (1 / 2.4) - 0.055)
        return to8(srgb(dn(np.clip(c, 0, 1) ** 2.2))), to8(np.concatenate([dn(nx / q * 0.5 + 0.5), dn(ny / q * 0.5 + 0.5), dn(s.r)], -1)), to8(np.concatenate([dn(s.t), dn(s.g), dn(s.a if s.rail else (np.clip(h, -0.20, 0.07) + 0.20) / 0.27)], -1))

WHITE, DARK, WOOD, STEEL = (0.90, 0.90, 0.89), (0.13, 0.135, 0.145), (0.46, 0.29, 0.17), (0.55, 0.56, 0.58)
tiles, names = [], []
def add(name, t): names.append(name); tiles.append(t)

# --- plaster flats of the seventies to nineties
t = Tile(); t.rect(0, 0, W, 0.05, 0.02, (0.72, 0.71, 0.69), 0.85, 0.7); add('plain', t)
def slab(t): t.rect(0, 0, W, 0.10, 0.025, (0.74, 0.73, 0.71), 0.85, 0.65)
t = Tile(); slab(t); t.window(0.70, 0.95, 2.50, 2.45, 2); add('two', t)
t = Tile(); slab(t); t.window(0.35, 0.90, 2.85, 2.45, 3); t.rect(0.30, 2.45, 2.90, 2.62, 0.04, (0.84, 0.84, 0.83), 0.5); add('three', t)
t = Tile(); slab(t); t.rect(0.25, 0.10, 2.95, 2.55, -0.06, (0.70, 0.69, 0.67), 0.85, 0.8); t.window(0.35, 0.10, 1.95, 2.45, 2, sill=False, transom=0.45); t.window(2.05, 0.95, 2.85, 2.45, 1); add('door', t)
t = Tile(); slab(t); t.window(1.10, 1.45, 1.80, 2.25, 1); t.cooler(2.12, 0.62); t.pipe(0.45); add('small', t)       # and an air conditioner

# --- glass mosaic, the coat of the sixties and seventies
def btb(c):
    t = Tile(c, 0.42, 0.85, 0.35); k = R.random((128, 128, 1)) * 0.10 + 0.95; px = N / 128; idx = (np.arange(N) / px).astype(int); t.c *= k[idx][:, idx]; f = (np.arange(N) / px) % 1; j = (f < 0.13); t.c[j] *= 0.93; t.c[:, j] *= 0.93; t.h[j] -= 0.0007; t.h[:, j] -= 0.0007; return t
t = btb((0.80, 0.80, 0.78)); add('mosaic', t)
t = btb((0.80, 0.80, 0.78)); slab(t); t.window(0.40, 0.90, 2.80, 2.45, 3, frame=(0.80, 0.80, 0.79)); add('mosaic-w', t)

# --- the new blocks: stone sheets, floor-high glass in dark frames, composite wood
def stone(c=(0.80, 0.76, 0.69)): t = Tile(c, 0.55, 0.55, 0.45); t.c *= (1 + (noise(N, 2, 9, 5)[..., None] - 0.5) * 0.14) * (1 + (ndimage.gaussian_filter1d(noise(N, 40, 11, 3), 30, axis=1, mode='wrap')[..., None] - 0.5) * 0.35); return t
t = stone(); t.joints((0.8, 1.6, 2.4, 3.2), (0.0, 0.75, 1.5, 2.25)); add('stone', t)
t = stone(); t.joints((0.0, 3.2), (0.0, 1.5)); t.window(0.30, 0.06, 2.90, 2.72, 2, DARK, 0.05, 0.16, False, 0.0); t.rect(0, 2.80, W, 3.0, 0.03, (0.30, 0.30, 0.31), 0.5); add('stone-w', t)
t = stone(); t.joints((0.0, 3.2), (0.0, 1.5)); t.rect(1.70, 0.0, 3.05, 2.80, 0.03, WOOD, 0.6)
for y in np.arange(0.0, 2.8, 0.14): t.rect(1.70, y, 3.05, y + 0.012, 0.0, (0.16, 0.10, 0.06), 0.8)
t.window(0.25, 0.06, 1.62, 2.72, 1, DARK, 0.05, 0.14, False); add('wood', t)
t = Tile((0.2, 0.2, 0.21), 0.4, 0, 0.3); t.rect(0, 0, W, H, 0, DARK, 0.4)
for x in (0.04, 1.62): t.glass(x, 0.62, x + 1.54, 2.96, -0.03)
t.rect(0.04, 0.04, W - 0.04, 0.58, -0.02, (0.24, 0.27, 0.30), 0.2); add('curtain', t)
t = Tile((0.74, 0.74, 0.73), 0.7, 0.8, 0.7); t.window(0.0, 0.95, W, 2.35, 3, (0.32, 0.33, 0.35), 0.04, 0.10, True); add('ribbon', t)

# --- more of the same street: a cooler under the window, a balcony closed with glass, a bathroom on the yard's side
t = Tile(); slab(t); t.window(0.70, 0.98, 2.50, 2.45, 2, transom=0.42); t.cooler(1.55, 0.24); add('two-ac', t)
t = Tile(); slab(t); t.rect(0.0, 0.10, W, 0.95, 0.03, (0.80, 0.79, 0.77), 0.8, 1.0); t.rect(0.0, 0.93, W, 1.0, 0.07, (0.84, 0.83, 0.81), 0.5); t.rect(0.0, 1.0, W, 2.72, -0.02, WHITE, 0.4)
for i in range(5): t.glass(0.04 + i * 0.632, 1.05, 0.04 + i * 0.632 + 0.585, 2.22, -0.05); t.glass(0.04 + i * 0.632, 2.28, 0.04 + i * 0.632 + 0.585, 2.67, -0.05)
add('glazed', t)
t = Tile(); slab(t); t.window(0.35, 1.45, 0.95, 2.35, 1); t.window(1.75, 0.95, 2.95, 2.35, 2); t.pipe(1.35); add('bath', t)
def travertine():
    t = Tile((0.80, 0.735, 0.63), 0.6, 0.45, 0.5); v = ndimage.gaussian_filter1d(noise(N, 90, 71, 4), 46, axis=1, mode='wrap'); v = (v - v.mean()) / v.std(); t.c *= (1 + v * 0.032)[..., None]; g = np.random.default_rng(72).random((8, 6)); jy = np.minimum((np.arange(N) / N * 5).astype(int), 4); t.c *= (0.93 + 0.13 * g[jy][:, np.minimum((np.arange(N) / N * 4).astype(int), 3)])[..., None]; pit = (v < -2.35); t.c[pit] *= 0.82; t.h[pit] -= 0.004; t.joints((0.0, 0.8, 1.6, 2.4, 3.2), (0.0, 0.6, 1.2, 1.8, 2.4), 0.006); return t
t = travertine(); add('travert', t)
t = travertine(); t.window(0.45, 0.55, 2.75, 2.50, 2, DARK, 0.05, 0.16, True); add('travert-w', t)
t = travertine(); t.window(0.30, 0.06, 2.90, 2.50, 3, DARK, 0.05, 0.16, False); add('travert-d', t)
def bricks():
    t = Tile((0.56, 0.385, 0.30), 0.8, 0.0, 0.5); rows_, cols = 40, 14; j = np.arange(N) / N * rows_; r_ = j.astype(int); g = np.random.default_rng(73).random((rows_, cols * 2 + 2))
    for a in range(rows_): i = (np.arange(N) / N * cols + (a % 2) * 0.5); k = i.astype(int) % cols; m = r_ == a; t.c[m] *= (0.84 + 0.30 * g[a][k])[None, :, None]; e = (i % 1 < 0.035); b = m[:, None] & e[None]; t.c[b] = 0.50; t.h[b] = -0.006
    e = (j % 1) < 0.13; t.c[e] = 0.50; t.h[e] = -0.006; return t
t = bricks(); add('brick', t)
t = bricks(); t.rect(0.42, 0.62, 2.78, 2.62, 0.04, (0.80, 0.79, 0.77), 0.7); t.window(0.52, 0.72, 2.68, 2.52, 2, DARK, 0.05, 0.13, False); t.rect(0, 2.84, W, 3.0, 0.03, (0.74, 0.73, 0.71), 0.7); add('brick-w', t)

# --- the wooden mansions
def boards(): t = Tile((0.90, 0.89, 0.85), 0.72, 0.9, 0.6); [t.rect(0, y, W, y + 0.012, -0.012, (0.55, 0.54, 0.51), 0.8, 0.8) for y in np.arange(0, 3, 0.16)]; return t
t = boards(); add('boards', t)
t = boards(); t.rect(0.92, 0.55, 2.28, 2.72, 0.05, (0.94, 0.93, 0.90), 0.6); t.window(1.05, 0.65, 2.15, 2.55, 2, WHITE, 0.05, 0.06, False, 0.5)
for a in (0.42, 2.28): t.rect(a, 0.62, a + 0.50, 2.58, 0.05, (0.28, 0.40, 0.33), 0.6); [t.rect(a + 0.05, y, a + 0.45, y + 0.02, 0.025, (0.16, 0.24, 0.20), 0.7) for y in np.arange(0.70, 2.5, 0.07)]
add('boards-w', t)

# --- cut stone: mosques, stations, old schools
def ashlar(): t = Tile((0.78, 0.74, 0.66), 0.85, 0.3, 0.9); t.joints((), np.arange(0, 3, 0.375)); [t.rect(x + (i % 2) * 0.4, y, x + (i % 2) * 0.4 + 0.008, y + 0.375, -0.012, (0.45, 0.42, 0.37), 0.9) for i, y in enumerate(np.arange(0, 3, 0.375)) for x in np.arange(0, 3.2, 0.8)]; return t
t = ashlar(); add('ashlar', t)
t = ashlar(); yy, xx = np.mgrid[0:N, 0:N]; X, Y = xx / N * W, (N - yy) / N * H
for g_, d, col, gl in ((0.14, 0.05, (0.88, 0.85, 0.78), 0), (0.0, -0.18, (0.25, 0.24, 0.23), 0), (-0.05, -0.14, (0.10, 0.12, 0.13), 1)):
    m = (np.abs(X - 1.6) < 0.62 + g_) & (Y > 0.35 - g_) & ((Y < 1.75) | (np.hypot((X - 1.6), (Y - 1.75) * 0.86) < 0.62 + g_)); t.h[m] = d; t.c[m] = col; t.g[m] = gl; t.r[m] = 0.08 if gl else 0.7; t.t[m] = 0
for x in np.arange(1.1, 2.15, 0.2): b = t.box(x, 0.3, x + 0.025, 2.5); m = t.g[b] > 0; t.g[b] = np.where(m, 0, t.g[b]); t.c[b] = np.where(m[..., None], 0.2, t.c[b])
add('arch', t)

# --- street level
def plinth(c=(0.50, 0.49, 0.47)): t = Tile((0.78, 0.77, 0.75), 0.8, 0.8, 1.2); t.rect(0, 0, W, 0.45, 0.03, c, 0.55); return t
t = plinth(); add('base', t)
t = plinth(); t.window(0.55, 0.95, 2.65, 2.35, 2); t.bars(0.55, 0.92, 2.67, 2.38); add('base-w', t)
t = plinth(); t.rect(0.55, 0.0, 2.65, 2.62, -0.05, (0.62, 0.58, 0.52), 0.3); t.rect(0.72, 0.0, 2.48, 2.45, -0.20, (0.30, 0.20, 0.13), 0.45)
for x in (0.80, 1.63): t.glass(x + 0.10, 0.35, x + 0.67, 2.02, -0.19); t.rect(x, 2.10, x + 0.77, 2.40, -0.19, (0.10, 0.12, 0.13), 0.06, 0, 1)
t.rect(1.52, 0.9, 1.56, 1.3, -0.12, STEEL, 0.25); t.rect(2.68, 1.2, 2.84, 1.65, 0.03, STEEL, 0.3); add('entrance', t)
t = plinth(); t.rect(0.25, 0.0, 2.95, 2.45, -0.14, (0.60, 0.61, 0.62), 0.45); [t.rect(0.25, y, 2.95, y + 0.03, -0.165, (0.38, 0.39, 0.40), 0.5) for y in np.arange(0.1, 2.45, 0.12)]; add('shutter', t)
def shop(frame, band, low=0.25, door=True, split=2, stall=None):
    t = Tile((0.5, 0.5, 0.5), 0.5, 0, 0.3); t.rect(0, 0, W, H, 0, frame, 0.4, 0); t.rect(0, 2.45, W, H, 0.06, band, 0.5, 0)
    if stall: t.rect(0.06, 0.06, W - 0.06, low, 0.01, stall, 0.6)
    x1 = 2.18 if door else W - 0.06; w = (x1 - 0.06) / split
    for i in range(split): t.glass(0.06 + i * w, low + 0.04, 0.06 + (i + 1) * w - 0.05, 2.40, -0.05)
    if door: t.rect(2.20, 0, W, 2.45, -0.10, frame, 0.4, 0); t.glass(2.28, 0.10, 3.10, 2.36, -0.14); t.rect(2.34, 0.95, 2.37, 1.45, -0.05, STEEL, 0.2)
    return t
add('shop-dark', shop(DARK, (0.10, 0.10, 0.11))); add('shop-white', shop((0.86, 0.86, 0.85), (0.90, 0.90, 0.90), 0.12, True, 1))
add('shop-wood', shop((0.30, 0.18, 0.10), (0.24, 0.14, 0.08), 0.55, True, 2, (0.36, 0.22, 0.13))); add('shop-steel', shop(STEEL, (0.62, 0.63, 0.65), 0.20, False, 2)); add('shop-green', shop((0.10, 0.24, 0.19), (0.08, 0.20, 0.16), 0.60, True, 2, (0.12, 0.28, 0.22)))
t = shop(DARK, (0.10, 0.10, 0.11), 0.06, False, 3); add('shop-open', t)

# --- balcony fronts, one bay wide and 1.05 m high in the lower part; clear where the air is
def rail(): t = Tile((0.5, 0.5, 0.5), 0.5, 0, 0); t.rail = True; t.a[:] = 0; t.t[:] = 0; return t
def solid(q, *b, **k): q.rect(*b, a=1.0, **k)
t = rail(); solid(t, 0, 0, W, 0.16, h=0, c=(0.80, 0.79, 0.77), r=0.8, t=0.8); [solid(t, x, 0.16, x + 0.022, 1.02, h=0.02, c=(0.16, 0.16, 0.17), r=0.5) for x in np.arange(0.03, W, 0.107)]; solid(t, 0, 1.0, W, 1.06, h=0.03, c=(0.16, 0.16, 0.17), r=0.4); add('rail-bars', t)
t = rail(); solid(t, 0, 0, W, 0.20, h=0, c=(0.30, 0.30, 0.31), r=0.6); t.rect(0, 0.20, W, 1.04, 0, (0.60, 0.70, 0.72), 0.05, 0, 0.5, 0.36, 0); solid(t, 0, 1.03, W, 1.07, h=0.02, c=STEEL, r=0.25); [solid(t, x, 0.2, x + 0.03, 1.04, h=0.02, c=STEEL, r=0.25) for x in (0.0, 1.6, 3.17)]; add('rail-glass', t)
t = rail(); solid(t, 0, 0, W, 0.95, h=0, c=(0.80, 0.79, 0.77), r=0.85, t=1.0); solid(t, 0, 0.93, W, 1.05, h=0.05, c=(0.72, 0.71, 0.70), r=0.7, t=0.5); t.c[:] *= (1 - np.clip(STREAK - 0.5, 0, 1) * 0.9)[..., None]; add('rail-wall', t)
t = rail(); solid(t, 0, 0, W, 0.16, h=0, c=(0.84, 0.83, 0.81), r=0.8, t=0.6)
for x in np.arange(0.05, W, 0.128): solid(t, x, 0.16, x + 0.020, 1.0, h=0.02, c=(0.88, 0.88, 0.87), r=0.4); solid(t, x - 0.018, 0.54, x + 0.038, 0.60, h=0.03, c=(0.88, 0.88, 0.87), r=0.4)
for y in (0.24, 0.86, 1.0): solid(t, 0, y, W, y + (0.05 if y > 0.9 else 0.022), h=0.03, c=(0.90, 0.90, 0.89), r=0.35)
add('rail-white', t)
with ThreadPoolExecutor(4) as ex: tiles = list(ex.map(Tile.done, tiles))
print(len(tiles), names)
for i, f in enumerate(('facade', 'facade-n', 'facade-m')): Image.fromarray(np.concatenate([np.concatenate([(tiles[j + k] if j + k < len(tiles) else tiles[0])[i] for k in range(4)], 1) for j in range(0, len(tiles), 4)])).save(f'{OUT}/{f}.webp', quality=(84, 88, 90)[i], method=6)

# ------------------------------------------------------------------ the rooms behind the glass (seen as a flat picture some way in)

rooms = []; Q = 1024
def room(back, floor=(90, 70, 52), ceil=(210, 205, 198)):
    im = Image.new('RGB', (Q, Q), back); d = ImageDraw.Draw(im); d.rectangle((0, int(Q * 0.84), Q, Q), fill=floor); d.rectangle((0, 0, Q, int(Q * 0.10)), fill=ceil); return im, d
def keep(im, blur=3.0): a = np.asarray(im.filter(ImageFilter.GaussianBlur(blur)).resize((S, S), Image.LANCZOS)).astype(float); rooms.append(np.clip(a, 0, 255).astype(np.uint8))
pick = lambda l: tuple(l[int(R.integers(len(l)))])
im, d = room((122, 84, 56), (72, 52, 38), (54, 40, 30))                                 # a café
for x in range(0, Q, 64): d.line((x, 100, x, 860), fill=(104, 70, 46), width=5)
d.rectangle((60, 260, 620, 300), fill=(66, 42, 26)); d.rectangle((60, 400, 620, 440), fill=(66, 42, 26))
for y in (260, 400): [d.rectangle((x, y - int(R.integers(40, 90)), x + int(R.integers(16, 34)), y), fill=pick([(230, 222, 200), (170, 60, 40), (60, 90, 70), (210, 160, 70), (40, 50, 70)])) for x in range(80, 600, 44)]
d.rectangle((0, 600, 660, 870), fill=(52, 34, 24)); d.rectangle((0, 585, 680, 606), fill=(206, 190, 168))
for x in (180, 500, 830): d.line((x, 0, x, 170), fill=(30, 24, 20), width=6); d.ellipse((x - 52, 150, x + 52, 240), fill=(255, 226, 160))
for x in (740, 900): d.ellipse((x - 60, 640, x + 60, 672), fill=(196, 160, 118)); d.rectangle((x - 7, 660, x + 7, 850), fill=(40, 30, 26)); d.rectangle((x - 88, 640, x - 66, 860), fill=(90, 58, 34))
keep(im)
im, d = room((226, 221, 212), (176, 160, 140), (246, 244, 240))                         # clothes on rails, two dress forms
for y in (330, 640):
    d.rectangle((40, y - 12, 640, y - 4), fill=(60, 60, 62)); x = 56
    while x < 610: w = int(R.integers(14, 30)); d.polygon([(x, y), (x + w, y), (x + w + 5, y + int(R.integers(170, 230))), (x - 3, y + 200)], fill=pick([(38, 48, 74), (190, 60, 66), (236, 230, 216), (70, 96, 82), (210, 172, 120), (34, 34, 38), (150, 160, 190), (196, 120, 90)])); x += w + 4
for x, c in ((750, (150, 42, 60)), (910, (34, 52, 92))): d.ellipse((x - 26, 330, x + 26, 396), fill=(214, 196, 176)); d.polygon([(x - 62, 420), (x + 62, 420), (x + 40, 560), (x + 84, 800), (x - 84, 800), (x - 40, 560)], fill=c); d.rectangle((x - 5, 800, x + 5, 880), fill=(80, 80, 80))
keep(im)
im, d = room((206, 214, 212), (150, 146, 140), (244, 246, 246))                         # shelves full of goods
for y in range(170, 860, 118):
    d.rectangle((0, y + 92, Q, y + 104), fill=(120, 124, 126)); x = 6
    while x < Q: w = int(R.integers(22, 50)); h = int(R.integers(44, 88)); d.rectangle((x, y + 92 - h, x + w, y + 92), fill=pick([(214, 60, 48), (244, 190, 60), (66, 130, 76), (50, 96, 170), (240, 236, 228), (220, 120, 50), (130, 60, 120), (90, 170, 190)])); x += w + 5
keep(im)
im, d = room((236, 241, 243), (188, 192, 192), (252, 252, 252))                         # bright and tidy: a chemist, an optician
for y in range(200, 640, 110):
    d.rectangle((80, y + 80, 940, y + 90), fill=(180, 196, 202))
    for x in range(100, 930, 46): d.rectangle((x, y + 80 - int(R.integers(30, 62)), x + 28, y + 80), fill=pick([(250, 252, 252), (120, 176, 190), (196, 218, 226), (232, 150, 130), (90, 140, 120)]))
d.rectangle((160, 680, 860, 880), fill=(246, 248, 248)); d.rectangle((160, 668, 860, 690), fill=(120, 160, 166)); keep(im)
im, d = room((198, 158, 108), (110, 80, 56), (232, 214, 186))                           # bread and cakes
for y in range(190, 640, 130):
    d.rectangle((40, y + 96, 984, y + 110), fill=(112, 74, 44)); x = 60
    while x < 960: w = int(R.integers(44, 90)); d.ellipse((x, y + 96 - int(R.integers(34, 62)), x + w, y + 100), fill=pick([(206, 138, 66), (178, 104, 44), (226, 176, 104), (150, 84, 38)])); x += w + 4
d.rectangle((0, 660, Q, 870), fill=(236, 226, 206)); d.rectangle((20, 690, 1004, 790), fill=(255, 244, 214)); [d.ellipse((x, 720, x + 60, 780), fill=pick([(244, 220, 220), (120, 66, 44), (250, 240, 200), (206, 80, 90)])) for x in range(40, 980, 74)]; keep(im)
im, d = room((120, 92, 70), (92, 70, 54), (220, 212, 198))                              # books
for y in range(120, 860, 104):
    d.rectangle((0, y + 88, Q, y + 100), fill=(84, 58, 40)); x = 2
    while x < Q: w = int(R.integers(9, 22)); d.rectangle((x, y + 88 - int(R.integers(58, 84)), x + w, y + 88), fill=pick([(176, 52, 44), (40, 70, 110), (228, 214, 184), (60, 100, 74), (214, 160, 60), (90, 50, 80), (32, 34, 40), (150, 176, 190)])); x += w + 2
keep(im)
im, d = room((70, 78, 92), (84, 84, 88), (226, 230, 234)); d.rectangle((90, 210, 420, 500), fill=(196, 206, 220)); d.rectangle((480, 210, 930, 500), fill=(38, 60, 104)); d.rectangle((60, 640, 960, 880), fill=(200, 204, 208)); [d.rectangle((x, 560, x + 90, 640), fill=(26, 30, 38)) for x in (180, 460, 740)]; keep(im)   # desks: a bank, an agent
def curtains(c, gap, lamp):
    im, d = room((58, 52, 48) if not lamp else (150, 122, 88), (50, 42, 36), (120, 112, 100)); a = np.asarray(im).astype(float).copy(); x = np.arange(Q)
    if lamp: a[300:620, 420:600] = (236, 206, 150)
    f = 0.82 + 0.18 * np.sin(x / Q * 2 * math.pi * 17 + np.sin(x / Q * 2 * math.pi * 3) * 1.5); m = (np.abs(((x / Q * 2) % 1) - 0.5) > gap); a[:, m] = np.array(c) * f[m][:, None]; rooms.append(np.asarray(Image.fromarray(a.astype(np.uint8)).filter(ImageFilter.GaussianBlur(3)).resize((S, S), Image.LANCZOS)))
curtains((226, 222, 212), 0.10, False); curtains((196, 184, 164), 0.28, True); curtains((236, 234, 230), 0.46, False); curtains((140, 120, 110), 0.20, True); curtains((214, 216, 220), 0.36, True)
Image.fromarray(np.concatenate(rooms)).save(f'{OUT}/rooms.webp', quality=82, method=6); print(len(rooms), 'rooms')
