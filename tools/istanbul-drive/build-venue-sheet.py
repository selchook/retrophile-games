# Istanbul Drive: what the venues along the avenue are made of: parquet, marble, velvet, cane, glazed tiles, a printed menu.
# Every sheet but the pictures repeats without a seam and is worked out from noise and simple shapes.
#   python3 tools/istanbul-drive/build-venue-sheet.py public/assets/ayvago/istanbul-drive       (from the repository's root: it reads the bundled OFL fonts)
# venue.webp (colour), venue-n.webp (normal x, normal y, roughness, half the size): tiles in rows of ROW, in the order of SHEETS (games/istanbul-drive/sheets.ts: V).
import glob, io, math, sys
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage
from scipy.spatial import cKDTree
OUT = sys.argv[1]; N = 512; ROW = 6; yy, xx = np.mgrid[0:N, 0:N] / N
def noise(cx, cy, seed, octaves=5, gain=0.5):
    g = np.random.default_rng(seed); out = np.zeros((N, N)); amp, tot = 1.0, 0
    for o in range(octaves):
        a, b = cx * 2 ** o, cy * 2 ** o
        if max(a, b) > N // 2: break
        q = np.pad(g.random((b, a)), 3, mode='wrap'); X, Y = np.meshgrid(np.linspace(3, a + 3, N, endpoint=False) - .5, np.linspace(3, b + 3, N, endpoint=False) - .5); out += amp * ndimage.map_coordinates(q, [Y, X], order=3); tot += amp; amp *= gain
    return out / tot
mix = lambda a, b, t: np.asarray(a) * (1 - t[..., None]) + np.asarray(b) * t[..., None]
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
flat = lambda v: np.full((N, N), float(v))
bend = lambda a, dx, dy: ndimage.map_coordinates(a, [(yy + dy) * N % N, (xx + dx) * N % N], order=1, mode='wrap')

def plain(): n = noise(40, 40, 1, 3); return n * .5, mix((.90,) * 3, (.96,) * 3, n), .52 + .06 * noise(5, 5, 2)
def grain(seed, dark, light, pores, streak=1.0):
    """Wood, the grain running up: rings cut lengthwise, fine pores."""
    w = noise(3, 1, seed, 4); f = bend(noise(9, 1, seed + 1, 4), (w - .5) * .10, 0); ring = .5 + .5 * np.sin((f * 5.5 + w * 2.2) * math.tau); fine = noise(128, 4, seed + 2, 2); por = step(.62, .80, noise(200, 7, seed + 3, 1)); t = np.clip(.25 + .5 * ring * streak + .5 * (fine - .5) + .35 * (w - .5), 0, 1)
    return -por * pores + fine * .5, mix(dark, light, t) * (1 - .28 * por)[..., None], .46 + .16 * por + .06 * (1 - ring)
def oak(): return grain(11, (.36, .235, .125), (.60, .43, .26), 1.2)
def walnut(): return grain(21, (.085, .042, .022), (.235, .128, .070), .8, 1.1)
def chevron():                               # 1.8 m: oak laid in a chevron, six blades of 10 cm up each side
    C, n = 3, 18; col = np.floor(xx * C * 2).astype(int); fx = xx * C * 2 % 1; up = np.where(col % 2 == 0, fx, 1 - fx); v = (yy * n + up * 1.0 * n / (C * 2) * .9) ; r = np.floor(v).astype(int) % n; fy = v % 1; g = np.random.default_rng(31); tone = g.random((n, C * 2))[r, col]; src = [grain(33 + k, (.30, .195, .105), (.56, .40, .235), 1) for k in range(3)]; pick = (g.random((n, C * 2)) * 3).astype(int)[r, col]
    a = math.atan(.9 * n / (C * 2) / n * C * 2); U = (up * .16 * math.cos(a) + fy * .055 + tone * .7) % 1; W = (yy * 1.0 + up * .2 + tone) % 1; c = np.zeros((N, N, 3)); h = np.zeros((N, N))
    for k in range(3): m = pick == k; c[m] = src[k][1][(W[m] * N).astype(int) % N, (U[m] * N).astype(int) % N]; h[m] = src[k][0][(W[m] * N).astype(int) % N, (U[m] * N).astype(int) % N]
    j = np.minimum(np.minimum(fy, 1 - fy) / n * 1.0, np.minimum(fx, 1 - fx) / (C * 2)); k = step(.0012, .0036, j); c = c * (.78 + .44 * tone)[..., None]; return k * 1.6 + h * .5, c * (.45 + .55 * k)[..., None], .34 + .10 * (1 - k) + .08 * noise(6, 6, 34)
def veins(seed, n, sharp):
    w1, w2 = noise(3, 3, seed, 5, .55), noise(4, 4, seed + 1, 5, .55); out = np.zeros((N, N))
    for i in range(n): f = bend(noise(2 + i, 2 + i, seed + 5 + i, 4), (w1 - .5) * .5, (w2 - .5) * .5); out = np.maximum(out, (1 - np.clip(np.abs(f - .5) * sharp * (1 + .5 * i), 0, 1)) ** 2 * (1 - .18 * i) * step(.30, .62, noise(3, 3, seed + 40 + i, 3)))
    return out
def calacatta(): v = veins(41, 5, 26); s = veins(47, 3, 7) * .45; n = noise(3, 3, 49); c = mix((.86, .85, .83), (.93, .925, .915), n); c = mix(c, (.50, .49, .48), np.clip(s * .55, 0, 1)); c = mix(c, (.43, .37, .28), np.clip(v * .80, 0, 1)); return flat(0), c, .16 + .05 * n
def verde(): v = veins(51, 6, 24); n = noise(5, 5, 57, 6, .62); c = mix((.012, .040, .028), (.050, .125, .088), n); c = mix(c, (.44, .54, .47), np.clip(v * .72, 0, 1)); return flat(0), c, .13 + .05 * n
def nero(): v = veins(61, 5, 34); n = noise(5, 5, 67, 6); c = mix((.010, .010, .011), (.030, .029, .029), n); c = mix(c, (.62, .57, .50), np.clip(v * .75, 0, 1)); return flat(0), c, .13 + .04 * n
def terrazzo():                              # 1.6 m
    g = np.random.default_rng(71); P = g.random((900, 2)) * N; q = np.concatenate([P + [i * N, j * N] for i in (-1, 0, 1) for j in (-1, 0, 1)]); Y, X = np.mgrid[0:N, 0:N]; d, i = cKDTree(q).query(np.stack([Y, X], -1).reshape(-1, 2), k=2); a, b, i = d[:, 0].reshape(N, N), d[:, 1].reshape(N, N), (i[:, 0] % 900).reshape(N, N); size = g.uniform(.12, .75, 900)[i]; chip = step(.0, 1.6, (b - a) - 9 * (1 - size)) * (g.random(900) < .72)[i]; pal = np.array([(.42, .25, .16), (.62, .58, .50), (.20, .21, .20), (.66, .48, .34), (.80, .78, .73), (.33, .38, .33)]); return chip * .3, mix(mix((.70, .665, .61), (.77, .74, .69), noise(60, 60, 72, 3)), pal[g.integers(0, 6, 900)][i] * (.85 + .3 * noise(40, 40, 73, 2))[..., None], chip), .24 + .08 * noise(6, 6, 74)
def travertine(): n = noise(1, 14, 81, 6, .58); w = noise(3, 3, 82, 4); n = bend(n, 0, (w - .5) * .06); hole = step(.70, .80, noise(26, 90, 83, 3, .6)) * step(.45, .6, noise(3, 26, 84, 3)); c = mix((.60, .50, .385), (.80, .72, .60), n); return -hole * 5, mix(c, (.33, .26, .19), hole * .8), .58 + .2 * hole
def linen():                                 # 0.32 m: a loose, looped cloth
    n = 40; i, j = np.floor(xx * n), np.floor(yy * n); fx, fy = xx * n % 1 - .5, yy * n % 1 - .5; over = (i + j) % 2 == 0; h = np.where(over, np.sqrt(np.clip(1 - (fy * 2) ** 2, 0, 1)) * (1 - .25 * (fx * 2) ** 2), np.sqrt(np.clip(1 - (fx * 2) ** 2, 0, 1)) * (1 - .25 * (fy * 2) ** 2)); slub = .5 * noise(n, 5, 91, 3) + .5 * noise(5, n, 92, 3); return h * 2.4 + noise(150, 150, 93, 1) * .9, mix((.66,) * 3, (.96,) * 3, np.clip(h * .7 + slub * .5 - .1, 0, 1)), flat(.92)
def velvet(): a, b = noise(4, 4, 101, 5), noise(160, 160, 102, 1); return b * .8, mix((.68,) * 3, (.98,) * 3, np.clip(a * .9 + b * .15, 0, 1)), flat(.80)
def cane():                                  # 0.20 m: rattan woven over canes
    n = 16; i, j = np.floor(xx * n), np.floor(yy * n * 1.0); fx, fy = xx * n % 1 - .5, yy * n % 1 - .5; over = (i + j) % 2 == 0; h = np.where(over, (1 - (fy * 2) ** 2) * (1 - .35 * (fx * 2) ** 2), (1 - (fx * 2) ** 2) * .75 * (1 - .2 * (fy * 2) ** 2)); g = np.random.default_rng(111).random((n, n))[j.astype(int), i.astype(int)]; line = noise(3, 130, 112, 1); c = mix((.30, .185, .085), (.72, .53, .31), np.clip(h * .8 + (g - .5) * .3, 0, 1)); return h * 5 + line * .4, c * (.35 + .65 * step(0, .4, h))[..., None], .62 - .14 * h
def zellige():                               # 0.8 m: glazed tiles made by hand, 8 by 8
    n = 8; i, j = np.floor(xx * n).astype(int), np.floor(yy * n).astype(int); fx, fy = xx * n % 1, yy * n % 1; g = np.random.default_rng(121); t, a, b = (g.random((n, n))[j, i] for _ in range(3)); d = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)); k = step(.012, .045, d + (noise(40, 40, 122, 2) - .5) * .02); w = noise(14, 14, 123, 3); c = mix((.62,) * 3, (1.0,) * 3, np.clip(t * .7 + w * .5 - .1, 0, 1)); return k * 5 + w * 3.5 + ((a - .5) * fx + (b - .5) * fy) * 12 * k, mix((.74, .72, .68), c, k), .12 + .6 * (1 - k)
def fluted(): f = np.abs((xx * 16 % 1) - .5) * 2; h = np.sqrt(np.clip(1 - f ** 2.6, 0, 1)); n = noise(100, 3, 131, 2); return h * 11, mix((.24,) * 3, (.97,) * 3, h) * (.94 + .08 * n)[..., None], .50 - .08 * h + .05 * n
def brushed(): n = noise(3, 170, 141, 2); return n * .7, mix((.86,) * 3, (.99,) * 3, n), .24 + .12 * n
def leaves():                                # 0.8 m: box, clipped
    h = np.zeros((N, N)); c = np.zeros((N, N, 3)); g = np.random.default_rng(151); c[:] = (.012, .022, .007); K = 2600
    for k in range(K):
        x, y, a, l, w = g.random() * N, g.random() * N, g.random() * math.tau, g.uniform(10, 17), g.uniform(6, 9.5); r = int(l) + 2; X, Y = np.meshgrid(np.arange(-r, r + 1), np.arange(-r, r + 1)); u = (X * math.cos(a) + Y * math.sin(a)) / l; v = (-X * math.sin(a) + Y * math.cos(a)) / w; m = (np.abs(v) < (1 - u ** 4) * .95) & (np.abs(u) < 1); ii, jj = (Y + int(y)) % N, (X + int(x)) % N; t = k / K
        col = mix((.030, .070, .014), (.105, .205, .042), np.full(X.shape, np.clip(t * .8 + g.uniform(-.15, .3), 0, 1))) * (.80 + .35 * (v > 0) + .5 * (np.abs(v) < .08))[..., None]; hh = t * 16 + (1 - np.abs(v)) * 3 + u * g.uniform(-4, 4); h[ii[m], jj[m]] = hh[m]; c[ii[m], jj[m]] = col[m]
    return h, c, flat(.42)
def folds():                                 # 1 m: a curtain, a skirt: soft folds that run down
    f = bend(noise(9, 1, 161, 2, .4), (noise(2, 2, 162, 2) - .5) * .04, 0); f = (f - f.min()) / np.ptp(f); w = noise(150, 150, 163, 1); return f * 34 + w * .5, mix((.40,) * 3, (.98,) * 3, np.clip(f * .9 + .08, 0, 1)) * (.96 + .06 * w)[..., None], flat(.84)
def knit():                                  # 0.2 m: stitches
    n, m = 22, 26; fx, fy = xx * n % 1, yy * m; s = np.abs(fx - .5) * 2; v = (fy + s * .9) % 1; h = (1 - (np.abs(v - .5) * 2) ** 2) * (1 - (np.abs(s - .5) * 2) ** 4); return h * 4.5, mix((.52,) * 3, (.97,) * 3, np.clip(h + .1 * noise(9, 9, 171), 0, 1)), flat(.92)
def twill(): v = (xx * 60 + yy * 60) % 1; h = 1 - (np.abs(v - .5) * 2) ** 2; n = noise(60, 60, 181, 2); return h * 1.1, mix((.72,) * 3, (.95,) * 3, np.clip(h * .6 + n * .4, 0, 1)), flat(.86)
def cement(): a, b = noise(3, 3, 191, 6, .56), noise(90, 90, 192, 3); return a * 5 + b * .5, mix((.62, .60, .57), (.80, .785, .755), a), .66 + .08 * b
def deck():                                  # 1.2 m: boards of hard wood, 12 cm, screwed down
    n = 10; i = np.floor(xx * n).astype(int); fx = xx * n % 1; g = np.random.default_rng(201); s = [grain(203 + k, (.175, .105, .062), (.35, .235, .150), 1.1) for k in range(3)]; c = np.zeros((N, N, 3)); h = np.zeros((N, N)); pk, t = g.integers(0, 3, n)[i], g.random(n)[i]; X, Y = ((fx * .24 + t) * N).astype(int) % N, ((yy + t * 3) * N).astype(int) % N
    for k in range(3): m = pk == k; c[m] = s[k][1][Y[m], X[m]]; h[m] = s[k][0][Y[m], X[m]]
    e = np.minimum(fx, 1 - fx); k = step(.018, .055, e); screw = np.zeros((N, N)); 
    for sy in (.25, .75): r = np.hypot((np.minimum(np.abs(fx - .22), np.abs(fx - .78))) / n, (yy - sy)); screw = np.maximum(screw, step(.0055, .0035, r))
    c = c * (.80 + .45 * t)[..., None] * (.18 + .82 * k)[..., None]; return k * 5 + h - screw * 2, mix(c, (.42, .41, .39), screw * .8), .60 - .06 * k + .1 * noise(5, 5, 208)
def stone():                                 # 1.8 m: slabs of light limestone, 60 by 60
    n = 3; fx, fy = xx * n % 1, yy * n % 1; g = np.random.default_rng(211).random((n, n))[np.floor(yy * n).astype(int), np.floor(xx * n).astype(int)]; j = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)); k = step(.004, .013, j); a = noise(6, 6, 212, 6, .6); c = mix((.52, .485, .43), (.70, .665, .605), np.clip(a * .8 + g * .3 - .05, 0, 1)); return k * 2.4 + a, c * (.5 + .5 * k)[..., None], .50 + .12 * a
# ---- pictures
FONTS = {}
def face(name, size):
    if name not in FONTS:
        from fontTools.ttLib import TTFont
        def load(part): f = TTFont((glob.glob(f'src/core/fonts/**/{name}-{part}*.woff2', recursive=True) + glob.glob(f'node_modules/@fontsource/{name}/files/{name}-{part}600-normal.woff2'))[0]); f.flavor = None; o = io.BytesIO(); f.save(o); return o.getvalue(), set(f.getBestCmap())
        FONTS[name] = (*load('latin-[0-9w]' if name != 'nunito' else 'latin-'), load('latin-ext-')[0])
    a, s, b = FONTS[name]; return ImageFont.truetype(io.BytesIO(a), size), s, ImageFont.truetype(io.BytesIO(b), size)
def write(d, x, y, text, name, size, fill, ax=0.0):
    a, s, b = face(name, size); of = lambda ch: a if ord(ch) in s else b; w = sum(of(c).getlength(c) for c in text); x -= w * ax
    for ch in text: d.text((x, y), ch, font=of(ch), fill=fill, anchor='ls'); x += of(ch).getlength(ch)
lin = lambda im: (np.asarray(im.convert('RGB').resize((N, N), Image.LANCZOS)) / 255.0) ** 2.2
def menu():                                  # the board over the counter
    im = Image.new('RGB', (1024, 1024), '#17181a'); d = ImageDraw.Draw(im); W, G, D = '#efe6d2', '#cfa968', '#8d877a'
    for k, (head, rows) in enumerate([('KAHVE', [('Türk kahvesi', '95'), ('Espresso', '90'), ('Flat white', '125'), ('Cortado', '115'), ('Filtre', '110'), ('Soğuk kahve', '135')]), ('TATLI', [('San Sebastian', '210'), ('Fıstıklı ekler', '160'), ('Limonlu tart', '175'), ('Kruvasan', '120'), ('Paris-Brest', '195'), ('Güllaç', '165')])]):
        x0, x1 = 60 + k * 482, 482 + k * 482 - 20; write(d, x0, 130, head, 'cinzel', 58, G); d.line((x0, 160, x1, 160), fill=G, width=3)
        for i, (a, b) in enumerate(rows): y = 262 + i * 122; write(d, x0, y, a, 'nunito', 44, W); write(d, x1, y, b, 'nunito', 44, G, 1.0); d.line((x0, y + 30, x1, y + 30), fill='#33342f', width=2)
    return flat(0), lin(im), flat(.62)
def rug():                                   # a carpet's quarter-turn pattern, mirrored
    im = Image.new('RGB', (1024, 1024), '#5b1a1c'); d = ImageDraw.Draw(im); C = ['#d8c39a', '#23304a', '#8c2f28', '#b98a4a', '#e6dcc4', '#3b4a3a']
    for k, (m, c) in enumerate([(0, '#23304a'), (28, '#d8c39a'), (40, '#8c2f28'), (118, '#d8c39a'), (128, '#23304a')]): d.rectangle((m, m, 1023 - m, 1023 - m), fill=c)
    d.rectangle((140, 140, 883, 883), fill='#6b2022')
    for i in range(14):
        for (x, y) in ((80, 80 + i * 66.5), (944, 80 + i * 66.5), (80 + i * 66.5, 80), (80 + i * 66.5, 944)): r = 26; d.polygon([(x, y - r), (x + r, y), (x, y + r), (x - r, y)], fill=C[i % 2 * 3]); r = 12; d.polygon([(x, y - r), (x + r, y), (x, y + r), (x - r, y)], fill=C[4])
    for r, c in ((330, '#23304a'), (300, '#d8c39a'), (286, '#8c2f28'), (200, '#b98a4a'), (186, '#23304a'), (110, '#e6dcc4'), (96, '#6b2022'), (44, '#d8c39a')): d.polygon([(512 + r * (1.12 if j % 2 == 0 else .86) * math.cos(j * math.tau / 16), 512 + r * (1.12 if j % 2 == 0 else .86) * math.sin(j * math.tau / 16)) for j in range(16)], fill=c)
    for sx in (1, -1):
        for sy in (1, -1):
            for j in range(5):
                for i in range(5 - j): x, y = 512 + sx * (350 - i * 44), 512 + sy * (350 - j * 44); r = 13; d.polygon([(x, y - r), (x + r, y), (x, y + r), (x - r, y)], fill=C[(i + j) % 6])
    c = lin(im); n = noise(150, 150, 221, 1); w = noise(6, 6, 222); return n * 2.2 + c.mean(-1) * 2, c * (.72 + .3 * n + .2 * w)[..., None], flat(.95)
def art():                                   # four paintings, two by two
    im = Image.new('RGB', (1024, 1024)); d = ImageDraw.Draw(im); g = np.random.default_rng(231)
    d.rectangle((0, 0, 511, 511), fill='#e9e1d2'); [d.ellipse(b, fill=c) for b, c in (((120, 90, 330, 300), '#c65a35'), ((230, 210, 420, 400), '#26404d'), ((90, 280, 210, 400), '#d9a441'))]; d.line((60, 440, 450, 420), fill='#1d1d1d', width=8)
    d.rectangle((512, 0, 1023, 511), fill='#1f3b45'); d.polygon([(512, 300), (700, 210), (860, 290), (1023, 190), (1023, 511), (512, 511)], fill='#2f6a73'); d.polygon([(512, 380), (740, 330), (1023, 390), (1023, 511), (512, 511)], fill='#8fb8b2'); d.ellipse((840, 60, 930, 150), fill='#f0d9a0')
    d.rectangle((0, 512, 511, 1023), fill='#d9cdbd')
    for i in range(9): x = 50 + i * 48; h = g.integers(120, 380); d.rectangle((x, 980 - h, x + 34, 980), fill=['#7a2f2a', '#b9854c', '#2c3a44', '#8a8f7a'][i % 4])
    d.rectangle((512, 512, 1023, 1023), fill='#f3eee4'); [d.arc((600 + i * 14, 590 + i * 14, 940 - i * 14, 930 - i * 14), 200 - i * 9, 520 + i * 6, fill='#1b1b1d', width=5) for i in range(10)]
    n = noise(120, 120, 232, 2); return n * 1.5, lin(im) * (.9 + .16 * n)[..., None], flat(.72)
SHEETS = [plain, oak, walnut, chevron, calacatta, verde, nero, terrazzo, travertine, linen, velvet, cane, zellige, fluted, brushed, leaves, folds, knit, twill, cement, deck, stone, menu, rug, art]
def bake(f):
    h, c, r = f(); pic = f in (menu, rug, art); h = ndimage.gaussian_filter(h, .6, mode='wrap'); nx = -ndimage.sobel(h, 1, mode='wrap') / 8; ny = ndimage.sobel(h, 0, mode='wrap') / 8; q = np.sqrt(nx * nx + ny * ny + 1); c = np.clip(c, 0, 1); c = np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - .055); u8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); half = lambda a: a.reshape(N // 2, 2, N // 2, 2, -1).mean((1, 3))
    return u8(c), u8(half(np.stack([nx / q * .5 + .5, ny / q * .5 + .5, np.clip(r, .04, 1)], -1)))
with ThreadPoolExecutor(4) as ex: L = list(ex.map(bake, SHEETS))
while len(L) % ROW: L.append((np.full((N, N, 3), 128, np.uint8), np.full((N // 2, N // 2, 3), 128, np.uint8)))
for i, f in enumerate(('venue', 'venue-n')): Image.fromarray(np.concatenate([np.concatenate([q[i] for q in L[k:k + ROW]], 1) for k in range(0, len(L), ROW)])).save(f'{OUT}/{f}.webp', quality=(82, 84)[i], method=6)
print(len(SHEETS), 'sheets')
