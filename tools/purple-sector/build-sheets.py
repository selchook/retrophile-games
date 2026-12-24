#!/usr/bin/env python3
"""Paints Purple Sector's textures with numpy and Pillow (original work made for Ayvago):

    python3 tools/purple-sector/build-sheets.py <tree dir of build-trees.py> public/assets/ayvago/purple-sector

trees.webp (6 x 2 cells of 256 x 384), sky-<mood>.webp (the sky's upper half: u = azimuth,
v = (elevation / 90) ^ 0.6 from the bottom), ground textures that tile, the crowd and the facades.
"""
import sys, os, glob, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)

def save(a, name, q=82, **k):
    im = a if isinstance(a, Image.Image) else Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype(np.uint8))
    im.save(os.path.join(OUT, name), 'WEBP', quality=q, method=6, **k); print(name, im.size, os.path.getsize(os.path.join(OUT, name)) // 1024, 'KB')

# ---------------------------------------------------------------- noise
def periodic(n, beta, seed, lo=1, hi=None, m=None):
    """Tileable noise with a 1/f^beta spectrum, 0 mean, unit deviation."""
    m = m or n; r = np.random.default_rng(seed); fy = np.fft.fftfreq(m) * m; fx = np.fft.fftfreq(n) * n; f = np.hypot(*np.meshgrid(fx, fy)); amp = np.where((f >= lo) & (f <= (hi or n)), np.maximum(f, 1e-6) ** (-beta / 2), 0)
    a = np.fft.ifft2(np.fft.fft2(r.standard_normal((m, n))) * amp).real; return (a - a.mean()) / a.std()

GRID = 1024
def cloud_field(seed): return periodic(GRID, 3.1, seed, 2)
def sample(g, x, y):
    x, y = (x * GRID) % GRID, (y * GRID) % GRID; i, j = x.astype(int), y.astype(int); u, v = x - i, y - j; i1, j1 = (i + 1) % GRID, (j + 1) % GRID
    return (g[j, i] * (1 - u) + g[j, i1] * u) * (1 - v) + (g[j1, i] * (1 - u) + g[j1, i1] * u) * v
def hx(c): return np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)])
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

W, H = 2048, 448
def sky(name, zen, mid, hor, sun_az, sun_el, sun_col, cover, white, grey, seed, scale=1.0, wisps=0.0, glow=1.0, stars=False, q=80):
    az = (np.arange(W) + .5) / W * 2 * np.pi; v = 1 - (np.arange(H) + .5) / H; el = (v ** (1 / .6)) * np.pi / 2; A, E = np.meshgrid(az, el)
    d = np.stack([np.sin(A) * np.cos(E), np.sin(E), np.cos(A) * np.cos(E)], -1); s = np.array([math.sin(sun_az) * math.cos(sun_el), math.sin(sun_el), math.cos(sun_az) * math.cos(sun_el)]); mu = np.clip((d * s).sum(-1), -1, 1)
    t = np.sin(E)[..., None]; base = hx(hor) * (1 - step(0, .20, t)) + hx(mid) * step(0, .20, t); base = base * (1 - step(.12, .85, t)) + hx(zen) * step(.12, .85, t)
    sc = hx(sun_col); low = (1 - np.sin(E)) ** 3; base = base + (sc * (glow * (.30 * np.clip(mu, 0, 1) ** 8 + .45 * np.clip(mu, 0, 1) ** 60) * 1.0)[..., None]) * (.55 + .45 * low[..., None])
    if stars:
        r = np.random.default_rng(7); st = np.zeros((H, W)); n = 900; st[r.integers(0, int(H * .8), n), r.integers(0, W, n)] = r.random(n) ** 3; base = base + st[..., None] * .9 * step(.08, .4, t)
    if cover > 0:
        g, g2 = cloud_field(seed), periodic(GRID, 2.1, seed + 1, 10); k = .055 * scale / (np.sin(E) + .085); X, Y = d[..., 0] * k, d[..., 2] * k
        def body(x, y): return sample(g, x + .5, y + .5) + .17 * sample(g2, x * 1.7 + .2, y * 1.7)
        n = body(X, Y) + .055 * sample(g2, X * 5.3, Y * 5.3); th = 1.25 - 2.5 * cover; a = step(th, th + 1.05, n) ** .85; sx, sy = s[0] * .016, s[2] * .016; lit = np.clip((body(X, Y) - body(X + sx, Y + sy)) * .95 + .66 - .20 * np.clip(n - th - .4, 0, 2), 0, 1)
        silver = np.clip(mu, 0, 1) ** 12 * (1 - a) * .9; col = hx(grey) * (1 - lit[..., None]) + hx(white) * lit[..., None] + sc * silver[..., None] * .5; haze = step(.0, .13, t); a = a[..., None] * (.35 + .65 * haze) * .97
        col = col * haze + (col * .45 + base * .55) * (1 - haze); base = base * (1 - a) + col * a
    if wisps:
        g = periodic(GRID, 2.6, seed + 9, 3); k = .05 / (np.sin(E) + .12); n = sample(g, d[..., 0] * k * .55 + .3, d[..., 2] * k * 2.6); a = (step(.25, 2.2, n) * wisps)[..., None] * step(.02, .25, t); base = base * (1 - a) + (hx(white)) * a
    if sun_el > 0 and glow >= .8: disc = step(.99962, .99985, mu)[..., None]; base = base * (1 - disc) + np.array([1, .98, .92]) * disc
    save(base, f'sky-{name}.webp', q)

R = math.radians
SKIES = {
    'fair': dict(zen='#2f6fc0', mid='#6fa9e2', hor='#cfe4f4', sun_az=R(40), sun_el=R(42), sun_col='#fff0cf', cover=.42, white='#ffffff', grey='#93a7bf', seed=5),
    'coast': dict(zen='#1f63bd', mid='#5fa6e6', hor='#d6ecf6', sun_az=R(60), sun_el=R(48), sun_col='#fff4d8', cover=.27, white='#ffffff', grey='#a9bccf', seed=21, wisps=.55),
    'dusk': dict(zen='#394b86', mid='#c98a78', hor='#ffbf73', sun_az=R(70), sun_el=R(9), sun_col='#ffae4e', cover=.36, white='#ffd2a0', grey='#7d5a74', seed=33, wisps=.4, glow=1.5),
    'night': dict(zen='#070817', mid='#141433', hor='#4a2f5e', sun_az=R(200), sun_el=R(30), sun_col='#8b90d8', cover=.30, white='#3b3560', grey='#15142c', seed=41, glow=.3, stars=True),
    'alpine': dict(zen='#1a57ae', mid='#5a9ade', hor='#dbeaf5', sun_az=R(-50), sun_el=R(46), sun_col='#fff6e2', cover=.38, white='#ffffff', grey='#8fa5c2', seed=58, scale=.8),
    'spring': dict(zen='#4685cf', mid='#8fc0ea', hor='#f3ead2', sun_az=R(100), sun_el=R(28), sun_col='#ffeab4', cover=.36, white='#fffaf0', grey='#a8b4c8', seed=64, wisps=.35, glow=1.1),
    'grey': dict(zen='#7f8fa0', mid='#a4b1bd', hor='#ccd3d8', sun_az=R(30), sun_el=R(50), sun_col='#e8ecef', cover=.86, white='#dfe4e8', grey='#8d99a5', seed=72, glow=.35),
    'autumn': dict(zen='#4a78b4', mid='#a5bcd2', hor='#ffdca6', sun_az=R(-70), sun_el=R(20), sun_col='#ffd08a', cover=.40, white='#fff0da', grey='#a48f94', seed=83, wisps=.4, glow=1.25),
    'storm': dict(zen='#4b5661', mid='#6d7984', hor='#98a3ab', sun_az=R(30), sun_el=R(50), sun_col='#a8b2ba', cover=.92, white='#8e9aa4', grey='#4d5862', seed=91, glow=.12),
}
for k, a in SKIES.items(): sky(k, **a)

# ---------------------------------------------------------------- the ground (tileable, neutral: the game tints it)
n = 512
def ground(name, base, layers, q=78):
    a = np.ones((n, n, 3)) * base
    for col, amt in layers: a = a + (np.array(col) * np.asarray(amt)[..., None])
    save(a, name, q)
fine, mid, big = periodic(n, .2, 1, 40), periodic(n, 1.2, 2, 8), periodic(n, 2.4, 3, 1, 14)
chips = np.clip(periodic(n, .3, 4, 60, 150) - 1.55, 0, 2)
ground('asphalt.webp', .56, [((1, 1, 1.02), fine * .050 + mid * .022 + big * .018), ((1, 1, 1), chips * .16), ((-1, -1, -1), np.clip(periodic(n, .3, 5, 60, 150) - 1.5, 0, 2) * .16)], 74)
blade = periodic(n, .9, 6, 20); r = np.random.default_rng(8).standard_normal((n, n)); F = np.fft.fft2(r); fy, fx = np.meshgrid(np.fft.fftfreq(n), np.fft.fftfreq(n), indexing='ij'); st = np.fft.ifft2(F * np.exp(-((fx * 2.2) ** 2 * 6 + (fy * 11) ** 2 * 6))).real; st /= st.std()
ground('grass.webp', (.50, .60, .30), [((.10, .115, .055), st * .75 + fine * .35), ((.05, .055, .02), mid * .7 + big * .6), ((.16, .13, .04), np.clip(big - .7, 0, 2) * .5)], 76)
peb = periodic(n, .1, 11, 34, 90); peb2 = periodic(n, .1, 12, 20, 60); ground('gravel.webp', (.66, .60, .50), [((.13, .125, .115), np.tanh(peb * 1.3) + .55 * np.tanh(peb2)), ((.05, .045, .035), big), ((-.16, -.16, -.15), np.clip(-peb - 1, 0, 2))], 76)

# ---------------------------------------------------------------- the crowd: rows of people on steps (tiles in u)
r = np.random.default_rng(12); cw, ch, rows = 1024, 256, 8; im = Image.new('RGB', (cw * 2, ch * 2), '#3a3f49'); dr = ImageDraw.Draw(im); rh = ch * 2 / rows
SHIRTS = ['#e8e8ec', '#d94848', '#2f64c8', '#f0b429', '#2f9e62', '#8a4fd0', '#1f2430', '#ef7d3a', '#4fb7d6', '#d95f9d', '#c8ccd4', '#6d7686']; SKIN = ['#f0c9a4', '#d9a679', '#a9744b', '#7b4f32', '#f4d7bd']; HAIR = ['#2a1c14', '#5a3b22', '#111318', '#b98a4a', '#8d8d92', '#d7413b', '#2f64c8', '#f5f5f5']
for row in range(rows):
    y = row * rh; dr.rectangle([0, y, cw * 2, y + rh * .22], fill='#565d69'); dr.rectangle([0, y + rh * .22, cw * 2, y + rh], fill='#2c313a'); x = r.uniform(0, 14)
    while x < cw * 2 - 16:
        if r.random() < .90:
            c = SHIRTS[r.integers(len(SHIRTS))]; hh = r.uniform(.0, .12) * rh; top = y + rh * .20 - hh; w2 = r.uniform(15, 20); cx = x + 12
            dr.rounded_rectangle([cx - w2 / 2, top + rh * .33, cx + w2 / 2, y + rh * 1.02], 5, fill=c)
            if r.random() < .12: ax = cx + r.choice([-1, 1]) * w2 * .5; dr.line([ax, top + rh * .45, ax + r.uniform(-4, 4), top - rh * .02], fill=c, width=5); (r.random() < .5) and dr.rectangle([ax - 1, top - rh * .16, ax + 15, top + rh * .02], fill=SHIRTS[r.integers(len(SHIRTS))])
            dr.ellipse([cx - 6.4, top + rh * .06, cx + 6.4, top + rh * .36], fill=SKIN[r.integers(len(SKIN))]); dr.pieslice([cx - 7, top + rh * .02, cx + 7, top + rh * .34], 180, 360, fill=HAIR[r.integers(len(HAIR))])
        x += r.uniform(19, 25)
save(im.resize((cw, ch), Image.LANCZOS), 'crowd.webp', 78)

# ---------------------------------------------------------------- facades (day | lit windows): 4 styles side by side, 256 px each
fw, fh = 1024, 512; day = Image.new('RGB', (fw, fh)); lit = Image.new('RGB', (fw, fh)); dd, dl = ImageDraw.Draw(day), ImageDraw.Draw(lit)
STY = [('#c9bfae', '#51606f', 8, 16, .50, .60), ('#8f9aa5', '#2f4152', 12, 16, .84, .74), ('#b9836a', '#39434d', 8, 16, .44, .66), ('#dcdcd8', '#465e74', 6, 16, .90, .52)]
for i, (wall, glass, nx, ny, a, b) in enumerate(STY):
    x0 = i * 256; dd.rectangle([x0, 0, x0 + 255, fh], fill=wall); dl.rectangle([x0, 0, x0 + 255, fh], fill='#000000'); cw2, ch2 = 256 / nx, fh / ny
    for yy in range(ny):
        dd.rectangle([x0, yy * ch2, x0 + 255, yy * ch2 + 2], fill=tuple(int(v * .82) for v in Image.new('RGB', (1, 1), wall).getpixel((0, 0))))
        for xx in range(nx):
            q = [x0 + xx * cw2 + cw2 * (1 - a) / 2, yy * ch2 + ch2 * (1 - b) / 2 + 2, x0 + xx * cw2 + cw2 * (1 + a) / 2, yy * ch2 + ch2 * (1 + b) / 2]; g = Image.new('RGB', (1, 1), glass).getpixel((0, 0)); s = r.uniform(.75, 1.35); dd.rectangle(q, fill=tuple(int(min(255, v * s)) for v in g)); dd.line([q[0], q[1], q[2], q[1]], fill=tuple(int(min(255, v * s * 1.5)) for v in g), width=2)
            if r.random() < .46: k = r.uniform(.35, 1); c = [(255, 214, 140), (255, 236, 196), (190, 220, 255), (255, 180, 110)][r.integers(4)]; dl.rectangle(q, fill=tuple(int(v * k) for v in c))
save(day, 'facade.webp', 80); save(lit.filter(ImageFilter.GaussianBlur(.6)), 'windows.webp', 78)

# ---------------------------------------------------------------- the trees
fs = sorted(glob.glob(os.path.join(SRC, 'tree-*.png')))
if fs:
    sh = Image.new('RGBA', (1536, 768)); 
    for i, f in enumerate(fs):
        m = Image.open(f).convert('RGBA').resize((252, 378), Image.LANCZOS); sh.paste(m, ((i % 6) * 256 + 2, (i // 6) * 384 + 6))
    a = np.asarray(sh).astype(float) / 255; rgb, al = a[..., :3], a[..., 3]     # bleed the colours under the clear pixels, so mipmaps keep no dark rim
    acc, wt = rgb * al[..., None], al.copy(); fy, fx = np.fft.fftfreq(al.shape[0])[:, None], np.fft.fftfreq(al.shape[1])[None]
    for rad in (2, 5, 12, 30):
        bl = lambda z: np.maximum(0, np.fft.ifft2(np.fft.fft2(z) * np.exp(-2 * (np.pi * rad) ** 2 * (fx ** 2 + fy ** 2))).real); k0 = .02 / rad
        acc = acc + np.stack([bl(rgb[..., k] * al) for k in range(3)], -1) * k0; wt = wt + bl(al) * k0
    out = np.where(al[..., None] > .6, rgb, acc / np.maximum(wt, 1e-5)[..., None]); save(np.dstack([out, al]), 'trees.webp', 84, exact=True)
