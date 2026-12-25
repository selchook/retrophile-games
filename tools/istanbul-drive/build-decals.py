# Istanbul Drive: what years of traffic leave on a road: darker wheel tracks, dust along the kerb, cracks and the tar
# that seals them, patches, oil, manhole covers, drains and fallen leaves. The studio's own drawing.
#   python3 tools/istanbul-drive/build-decals.py public/assets/ayvago/istanbul-drive
# decals.webp: 4 by 4 cells of 256 px with alpha, in the order of D in sheets.ts.
import math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
OUT = sys.argv[1]; N = 256; K = 4; Q = N * K
def noise(n, cells, seed, octaves=4, gain=0.5):
    g = np.random.default_rng(seed); out = np.zeros((n, n)); amp, tot = 1.0, 0
    for o in range(octaves):
        c = cells * 2 ** o
        if c > n // 2: break
        a = np.pad(g.random((c, c)), 3, mode='wrap'); k = np.linspace(3, c + 3, n, endpoint=False) - 0.5; yy, xx = np.meshgrid(k, k, indexing='ij'); out += amp * ndimage.map_coordinates(a, [yy, xx], order=3); tot += amp; amp *= gain
    return out / tot
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
yy, xx = (np.mgrid[0:N, 0:N] + 0.5) / N
def cell(rgb, a): c = np.zeros((N, N, 4)); c[..., :3] = rgb if np.ndim(rgb) == 3 else np.broadcast_to(rgb, (N, N, 3)); c[..., 3] = np.clip(a, 0, 1); return c
def draw(f, blur=1.0): im = Image.new('L', (Q, Q), 0); f(ImageDraw.Draw(im)); return np.asarray(im.filter(ImageFilter.GaussianBlur(blur)).resize((N, N), Image.LANCZOS)) / 255.0
def snake(d, g, p, a, n, w, wander=0.35, seg=14):
    pts = [p]
    for _ in range(n): a += g.normal(0, wander); p = (p[0] + math.cos(a) * seg, p[1] + math.sin(a) * seg); pts.append(p)
    d.line(pts, fill=255, width=w, joint='curve'); return pts
def track():                                # one wheel's way along a lane; repeats along v
    s = ndimage.gaussian_filter1d(noise(N, 60, 1, 2), 60, axis=0, mode='wrap'); s = 0.5 + (s - s.mean()) / s.std() * 0.12; return cell((0.055, 0.055, 0.058), np.sin(np.clip(xx, 0, 1) * math.pi) ** 1.5 * (0.45 + 0.5 * s) * (0.75 + 0.5 * noise(N, 3, 2, 5)))
def dust():                                 # along the kerb, thick at u = 0
    n = noise(N, 8, 3, 5); return cell(np.array((0.20, 0.175, 0.14)) * (0.7 + 0.6 * noise(N, 40, 4, 3))[..., None], step(1.0, 0.0, xx) ** 1.6 * (0.35 + 1.1 * step(0.35, 0.7, n)))
def seal(seed, n):                          # cracks filled with tar
    g = np.random.default_rng(seed)
    def f(d):
        for _ in range(n):
            p = snake(d, g, (g.uniform(0.1, 0.9) * Q, g.uniform(0.02, 0.25) * Q), math.pi / 2 + g.normal(0, 0.25), 50, int(g.uniform(20, 30)), 0.22)
            for q in p[8::13]: snake(d, g, q, g.uniform(0, math.tau), int(g.uniform(6, 18)), int(g.uniform(14, 20)), 0.3)
    m = draw(f, 5); edge = step(0.02, 0.1, np.minimum(np.minimum(xx, 1 - xx), np.minimum(yy, 1 - yy))); return cell((0.030, 0.030, 0.032), m * 0.92 * edge)
def crack(seed, n):
    g = np.random.default_rng(seed)
    def f(d):
        for _ in range(n):
            p = snake(d, g, (g.uniform(0.1, 0.9) * Q, g.uniform(0.05, 0.5) * Q), g.uniform(0.2, 2.9), 44, 6, 0.42, 12)
            for q in p[4::7]: snake(d, g, q, g.uniform(0, math.tau), int(g.uniform(5, 24)), 4, 0.5, 10)
    return cell((0.028, 0.028, 0.028), draw(f, 2) * 0.85)
def gator():                                # the net of cracks where the bed has given way
    g = np.random.default_rng(9); p = g.random((190, 2)) * N; from scipy.spatial import cKDTree; d, _ = cKDTree(p).query(np.stack([yy * N, xx * N], -1).reshape(-1, 2), k=2); e = (d[:, 1] - d[:, 0]).reshape(N, N); r = np.hypot(xx - 0.5, yy - 0.5) + 0.16 * (noise(N, 4, 10) - 0.5) * 2; return cell((0.03, 0.03, 0.03), (0.85 * step(2.0, 0.4, e) + 0.14) * step(0.46, 0.28, r))
def patch(seed, tone):                      # a square cut out and filled again, its edge sealed
    n = noise(N, 90, seed, 2); d = np.minimum(np.minimum(xx, 1 - xx), np.minimum(yy, 1 - yy)) * N + 3 * (noise(N, 12, seed + 1) - 0.5); tar = step(3.5, 6.5, d) * step(15, 10, d); c = np.array(tone) * (0.78 + 0.44 * n)[..., None]; c = c * (1 - tar[..., None]) + np.array((0.028, 0.028, 0.03)) * tar[..., None]; return cell(c, step(3.5, 5.5, d) * 0.95)
def cover(square=False):                    # cast iron with a waffle, in its frame
    X, Y = (xx - 0.5) * 2, (yy - 0.5) * 2; r = np.maximum(np.abs(X), np.abs(Y)) if square else np.hypot(X, Y); w = (np.abs(((X * 7) % 1) - 0.5) < 0.30) & (np.abs(((Y * 7) % 1) - 0.5) < 0.30); c = np.where(w[..., None], 0.17, 0.075) * np.array((1.0, 0.97, 0.93)); ring = (r > 0.70) & (r < 0.76); c[ring] = 0.02; frame = (r >= 0.76) & (r < 0.90); c[frame] = np.array((0.15, 0.145, 0.14)); c *= (0.75 + 0.5 * noise(N, 20, 12, 3))[..., None]; a = step(0.93, 0.90, r); dark = step(1.0, 0.9, r) * 0.6; return cell(c * a[..., None] + (1 - a)[..., None] * 0.03, np.maximum(a, dark))
def drain():                                # a grate at the kerb, slots across
    X, Y = (xx - 0.5) * 2, (yy - 0.5) * 2; r = np.maximum(np.abs(X), np.abs(Y)); slot = (np.abs(((Y * 6 + 0.5) % 1) - 0.5) < 0.27) & (np.abs(X) < 0.72) & (np.abs(Y) < 0.78) & (np.abs(X) > 0.05); c = np.where(slot[..., None], 0.008, 0.16) * np.array((1.0, 0.98, 0.95)) * (0.8 + 0.4 * noise(N, 24, 13, 3))[..., None]; return cell(c, step(0.98, 0.93, r))
def oil():
    r = np.hypot((xx - 0.5) * 1.5, yy - 0.5) + 0.26 * (noise(N, 5, 14, 5) - 0.5) * 2; g = np.random.default_rng(15); a = step(0.42, 0.12, r) * 0.55
    for _ in range(26): x, y, q = g.normal(0.5, 0.15), g.normal(0.5, 0.2), g.uniform(0.006, 0.026); a = np.maximum(a, step(q, q * 0.6, np.hypot(xx - x, yy - y)) * 0.8)
    return cell((0.022, 0.021, 0.022), a)
def leaves(seed):
    g = np.random.default_rng(seed); im = Image.new('RGBA', (Q, Q), (0, 0, 0, 0)); d = ImageDraw.Draw(im); sh = Image.new('L', (Q, Q), 0); ds = ImageDraw.Draw(sh)
    for _ in range(95):
        x, y = np.clip(g.normal(0.5, 0.21, 2), 0.06, 0.94) * Q; a, l, w = g.uniform(0, math.tau), g.uniform(20, 34), g.uniform(9, 16); t = np.linspace(0, math.tau, 13)[:-1]; P = [(x + math.cos(a) * math.cos(k) * l - math.sin(a) * math.sin(k) * w * (1 + 0.3 * math.cos(3 * k)), y + math.sin(a) * math.cos(k) * l + math.cos(a) * math.sin(k) * w * (1 + 0.3 * math.cos(3 * k))) for k in t]
        c = [(150, 104, 44), (176, 130, 52), (120, 78, 38), (140, 128, 54), (98, 66, 36), (166, 92, 40)][int(g.integers(6))]; k = g.uniform(0.75, 1.1); ds.polygon([(p[0] + 7, p[1] + 9) for p in P], fill=150); d.polygon(P, fill=tuple(int(v * k) for v in c) + (255,)); d.line([(x - math.cos(a) * l, y - math.sin(a) * l), (x + math.cos(a) * l * 1.3, y + math.sin(a) * l * 1.3)], fill=(74, 52, 28, 255), width=3)
    A = np.asarray(im.resize((N, N), Image.LANCZOS)) / 255.0; S = np.asarray(sh.filter(ImageFilter.GaussianBlur(4)).resize((N, N), Image.LANCZOS)) / 255.0 * 0.5; a = A[..., 3]; rgb = np.where(a[..., None] > 0.02, A[..., :3] / np.maximum(a, 0.02)[..., None], 0) ** 2.2; al = a + S * (1 - a); return cell(rgb * (a / np.maximum(al, 1e-3))[..., None], al)
def join(): return cell((0.025, 0.025, 0.027), step(0.5, 0.2, np.abs(xx - 0.5) * 6 + 0.5 * (noise(N, 16, 17) - 0.5)) * (0.55 + 0.6 * noise(N, 8, 18)))   # where two strips of asphalt meet; along v
L = [track(), dust(), seal(21, 2), seal(27, 3), crack(31, 2), crack(36, 3), gator(), patch(41, (0.080, 0.080, 0.083)), patch(47, (0.155, 0.152, 0.147)), cover(), cover(True), drain(), oil(), leaves(51), leaves(58), join()]
def out(c):
    c = c.copy(); a = c[..., 3]; f = np.stack([ndimage.gaussian_filter(c[..., i] * a, 3) for i in range(3)], -1) / np.maximum(ndimage.gaussian_filter(a, 3), 1e-3)[..., None]; k = (a < 0.02)[..., None]; rgb = np.where(k, f, c[..., :3]); rgb = np.where(rgb <= 0.0031308, rgb * 12.92, 1.055 * np.clip(rgb, 1e-6, 1) ** (1 / 2.4) - 0.055); return (np.clip(np.concatenate([rgb, a[..., None]], -1), 0, 1) * 255 + 0.5).astype(np.uint8)
L = [out(c) for c in L]; Image.fromarray(np.concatenate([np.concatenate(L[i:i + 4], 1) for i in range(0, 16, 4)])).save(f'{OUT}/decals.webp', quality=82, method=6, exact=True); print(len(L), 'decals')
