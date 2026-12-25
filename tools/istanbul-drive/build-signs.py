# Istanbul Drive: the shop signs, two for each kind of shop, with made-up names (no real firm's).
#   python3 tools/istanbul-drive/build-signs.py public/assets/ayvago/istanbul-drive       (from the repository's root: it reads the bundled OFL fonts)
# signs.webp: 2 columns of 512 x 64, one row a kind of shop, in the order of build-map.py's SHOP; the last rows are street furniture.
import glob, io, sys
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
OUT = sys.argv[1]; W, H = 1024, 128; FONTS = {}
def font(name, size):
    if name not in FONTS:
        out = []
        for part in ('latin-[0-9w]', 'latin-ext-'): f = TTFont(glob.glob(f'src/core/fonts/**/{name}-{part}*.woff2', recursive=True)[0]); f.flavor = None; o = io.BytesIO(); f.save(o); out.append((o.getvalue(), set(f.getBestCmap())))
        FONTS[name] = out
    return [(ImageFont.truetype(io.BytesIO(d), size), s) for d, s in FONTS[name]]
def write(d, text, cx, base, size, face, fill, maxw):
    while True:
        fs = font(face, size); of = lambda ch: fs[0][0] if ord(ch) in fs[0][1] else fs[1][0]; w = sum(of(c).getlength(c) for c in text)
        if w <= maxw: break
        size = int(size * 0.93)
    x = cx - w / 2
    for ch in text: f = of(ch); d.text((x, base), ch, font=f, fill=fill, anchor='ls'); x += f.getlength(ch)
CREAM, INK = '#f4ead2', '#1d1f24'
SIGNS = [
    ('Çınaraltı Kahve', 'lobster', '#3b2417', CREAM), ('Lodos Kahve Evi', 'righteous', '#143b3a', '#f2d8a0'), ('Kumsal Lokantası', 'sansita-swashed', '#7d1f22', CREAM), ('Yakamoz Balık', 'lobster', '#12395e', '#ffffff'),
    ('Günbatımı Fırını', 'baloo-2', '#8a4a16', '#ffe9c0'), ('Simit Durağı', 'baloo-2', '#c23a1f', '#fff3d6'), ('LEYLAK BUTİK', 'cinzel', '#efe9ee', '#5a3266'), ('ATÖLYE NAR', 'exo-2', INK, '#f3f3f1'),
    ('Adım Ayakkabı', 'russo-one', '#23262b', '#f0b429'), ('TOPUK', 'cinzel', '#e9e2d6', '#7a2c2c'), ('İNCİ KUYUMCU', 'cinzel', '#141414', '#d9b45c'), ('ZÜMRÜT SAAT', 'cinzel', '#0f3b2c', '#e8d59a'),
    ('Martı Bankası', 'exo-2', '#10457f', '#ffffff'), ('Kule Finans', 'exo-2', '#e8ebee', '#1a4a6b'), ('Deniz Eczanesi', 'baloo-2', '#ffffff', '#c8202c'), ('Çiçek Eczanesi', 'baloo-2', '#ffffff', '#0a7a45'),
    ('Köşe Market', 'baloo-2', '#1d7a3c', '#fff6d0'), ('Mahalle Manavı', 'baloo-2', '#2f6d2a', '#ffe169'), ('Ayna Kuaför', 'righteous', '#2a2230', '#e8c7d8'), ('Makas Berber', 'russo-one', '#8e1f2a', '#ffffff'),
    ('Devre Elektronik', 'exo-2', '#0c2340', '#6fd0ff'), ('Pil & Kablo', 'russo-one', '#f2c21c', INK), ('SAYFA KİTABEVİ', 'cinzel', '#2c4a3b', CREAM), ('Mürekkep Kırtasiye', 'righteous', '#22457c', '#ffffff'),
    ('Mercek Optik', 'exo-2', '#f2f4f5', '#0f5f78'), ('Berrak Gözlük', 'exo-2', '#0e2f3a', '#dff3f5'), ('Anahtar Emlak', 'russo-one', '#d9601a', '#ffffff'), ('Rüzgâr Turizm', 'righteous', '#0d6fa8', '#ffffff'),
    ('Ahşap Ev', 'righteous', '#5a3a22', CREAM), ('Lamba Aydınlatma', 'exo-2', INK, '#ffd876'), ('Papatya Çiçekçilik', 'lobster', '#f5f1e4', '#3d7a3a'), ('Pati Dostu', 'baloo-2', '#f29a2e', '#ffffff'),
    ('Tempo Spor Salonu', 'racing-sans-one', '#16181c', '#d7ff3e'), ('Denge Yoga', 'righteous', '#dfe9e0', '#3a5c4a'), ('Gülüş Diş Kliniği', 'baloo-2', '#eaf6fb', '#167aa6'), ('Mavi Nokta Poliklinik', 'exo-2', '#14609c', '#ffffff'),
]
im = Image.new('RGB', (2 * W, 20 * H), '#777'); d = ImageDraw.Draw(im)
def cell(i, back): x, y = (i % 2) * W, (i // 2) * H; d.rectangle((x, y, x + W - 1, y + H - 1), fill=back); return x, y
for i, (t, f, b, c) in enumerate(SIGNS): x, y = cell(i, b); d.rectangle((x, y, x + W - 1, y + 5), fill=c); write(d, t, x + W / 2, y + 90, 84, f, c, W * 0.86)
for i, (t, b, c) in enumerate([('KİRALIK', '#d8232a', '#ffffff'), ('TAKSİ', '#f7c600', INK), ('BAĞDAT CADDESİ', '#1b4f9c', '#ffffff'), ('SAHİL YOLU', '#1b4f9c', '#ffffff')]): x, y = cell(36 + i, b); write(d, t, x + W / 2, y + 92, 88, 'exo-2', c, W * 0.9)
im.resize((W, 10 * H), Image.LANCZOS).save(f'{OUT}/signs.webp', quality=86, method=6)
