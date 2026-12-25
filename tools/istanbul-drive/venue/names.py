"""Istanbul Drive's venues: their names, every one of them made up, how each is dressed, and the letters over its door.

python names.py <folder to work in> <folder of @fontsource packages> writes letters.json: outlines of the letters used (SIL OFL
faces, docs/assets/LICENSES.md); build(), inside Blender, turns them into solid letters.
"""
import json, math, sys

# name, house, face, cloth, woodwork, metal, front's tint, front's stone, walls
B, S, Z, K = '#c79a4b', '#aeb2b5', '#8a6238', '#26262a'
NAMES = [
    ('KAKULE & GÜL', 'kafe', 'cinzel', '#a8404e', '#1f3a34', B, '#efe6d6', 'stone', '#efe3d2'),
    ('Badem Saati', 'kafe', 'playfair-display', '#c98a5a', '#e9dfcc', B, '#f4eee2', 'stone', '#f3ead9'),
    ('Cumba Kahve', 'kafe', 'josefin-sans', '#2f5d62', '#7a3b2a', B, '#e9d9c0', 'travertine', '#eadcc6'),
    ('SİS & ŞEKER', 'kafe', 'marcellus', '#7f97a8', '#2a3440', S, '#e6e8e8', 'cement', '#dfe5e8'),
    ('Pötikare', 'kafe', 'great-vibes', '#b5303a', '#f1ece2', B, '#f6f1e8', 'stone', '#f6eee2'),
    ('KUMRU SOKAK', 'kafe', 'tenor-sans', '#6d7f56', '#3d4a35', B, '#ece4d2', 'travertine', '#ebe5d3'),
    ('TARÇIN PALAS', 'kafe', 'cinzel', '#8c3f22', '#4a1f1a', B, '#eadfce', 'stone', '#f0e0cb'),
    ('Lodos Kahve', 'kafe', 'poiret-one', '#d08a3a', '#1d2f45', B, '#e8e6e0', 'cement', '#e9e4d8'),
    ('Vişne & Vanilya', 'kafe', 'cormorant-garamond', '#7b1e36', '#5b1626', B, '#f3e9dc', 'stone', '#f5e8d9'),
    ('Zeytinli Köşk', 'lokanta', 'cormorant-garamond', '#5c6b3c', '#39452b', B, '#efe5d2', 'travertine', '#e9e2cd'),
    ('TUZ & DEFNE', 'lokanta', 'marcellus', '#2f4f46', '#22352f', B, '#d9d4ca', 'stone', '#e3ddcf'),
    ('Erguvan Sofrası', 'lokanta', 'playfair-display', '#8b3a62', '#4b2338', B, '#f0e4da', 'travertine', '#ecdfd6'),
    ('AKŞAM SEFASI', 'lokanta', 'cinzel', '#5a2a46', '#2d1c2b', Z, '#b9b2a8', 'stone', '#ddcfc6'),
    ('Poyraz Balık', 'lokanta', 'josefin-sans', '#1f4f7a', '#17344f', S, '#eef0ee', 'cement', '#dfe7ea'),
    ('Nar & Nane', 'lokanta', 'forum', '#9e2b2f', '#3e2318', B, '#ecdcc4', 'travertine', '#ecdcc8'),
    ('YASEMİN 1928', 'lokanta', 'tenor-sans', '#b08d57', '#1c1c20', B, '#4a4b4e', 'nero', '#e6dcc9'),
    ('NAZENİN', 'butik', 'bodoni-moda', '#c9a7a0', '#efe7dc', B, '#f5efe6', 'travertine', '#f3ebe2'),
    ('TÜL & TAFTA', 'butik', 'marcellus', '#a9728a', '#3a2a35', B, '#efe6df', 'stone', '#f1e6e2'),
    ('ATÖLYE MERİÇ', 'butik', 'jost', '#4c5f52', '#1d1e20', K, '#d8d6d0', 'cement', '#ebe9e2'),
    ('SERÇE', 'butik', 'poiret-one', '#d0a53f', '#23262b', B, '#ffffff', 'calacatta', '#f2eee6'),
    ('LİRİK', 'butik', 'bodoni-moda', '#8f1f2d', '#1a1a1d', S, '#5b5c60', 'nero', '#eeeae4'),
    ('ELVANE', 'butik', 'gilda-display', '#5d7d8c', '#e6e1d6', Z, '#f0e9dc', 'fluted', '#eef0ee'),
    ('KÂTİP', 'terzi', 'cinzel', '#2e3f34', '#1f2c25', B, '#e3dac8', 'stone', '#5c6a5e'),
    ('ÜTÜ & YAKA', 'terzi', 'jost', '#7a3b2e', '#23211f', B, '#d6cfc2', 'travertine', '#d9cbb6'),
    ('BAY PALTO', 'terzi', 'gilda-display', '#27364d', '#1a2434', B, '#e8e2d6', 'stone', '#516077'),
    ('Makaslı Han', 'terzi', 'playfair-display', '#6a4a2c', '#2b1d14', Z, '#dccdb4', 'travertine', '#cdb897'),
    ('SARAÇ NO 7', 'canta', 'josefin-sans', '#a2673a', '#efe8db', Z, '#e4d3b8', 'travertine', '#f0e7d8'),
    ('TOPUK & TOKA', 'canta', 'bodoni-moda', '#b04a5a', '#f3ece4', B, '#fbf7f2', 'calacatta', '#f6eeea'),
    ('KÖSELE EVİ', 'canta', 'forum', '#5b3a24', '#d9cdb9', B, '#8a8278', 'stone', '#e6dccb'),
    ('İNCİ & ZÜMRÜT', 'mucevher', 'cinzel', '#1d4a3c', '#12291f', B, '#ffffff', 'verde', '#dfe6dc'),
    ('SAFİR BAHÇE', 'mucevher', 'gilda-display', '#1e3566', '#141d36', S, '#ffffff', 'nero', '#dfe3ea'),
    ('Gümüş Saat', 'mucevher', 'petit-formal-script', '#6b2030', '#241318', B, '#fffaf2', 'calacatta', '#ede2d8'),
]
FACES = sorted({n[2] for n in NAMES}); LIGHT = {'cinzel': 600, 'josefin-sans': 600, 'poiret-one': 400, 'jost': 500, 'bodoni-moda': 700, 'cormorant-garamond': 700, 'playfair-display': 700}
def outlines(work, fonts):
    import glob; from fontTools.ttLib import TTFont; from fontTools.pens.recordingPen import DecomposingRecordingPen
    out = {'faces': {}}
    for face in FACES:
        w = LIGHT.get(face, 400); T = [TTFont(f) for s in ('latin', 'latin-ext') for f in glob.glob(f'{fonts}/**/{face}-{s}-{w}-normal.woff2', recursive=True)]; assert T, face; em = T[0]['head'].unitsPerEm; H = T[0].getGlyphSet(); L = {}
        def draw(ch):
            for t in T:
                m = t.getBestCmap()
                if ord(ch) in m:
                    gs = t.getGlyphSet(); pen = DecomposingRecordingPen(gs); gs[m[ord(ch)]].draw(pen); rings, r, at = [], [], None
                    for op, a in pen.value:
                        if op == 'moveTo': r = [a[0]]; at = a[0]
                        elif op == 'lineTo': r.append(a[0]); at = a[0]
                        elif op == 'qCurveTo':
                            pts = list(a); q0 = at
                            for i in range(len(pts) - 1): c = pts[i]; e = pts[i + 1] if i == len(pts) - 2 else ((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2); r += [tuple((1 - t) ** 2 * q0[k] + 2 * t * (1 - t) * c[k] + t * t * e[k] for k in (0, 1)) for t in (1 / 3, 2 / 3, 1)]; q0 = e
                            at = pts[-1]
                        elif op == 'curveTo': c, d, e = a; q0 = at; r += [tuple((1 - t) ** 3 * q0[k] + 3 * t * (1 - t) ** 2 * c[k] + 3 * t * t * (1 - t) * d[k] + t ** 3 * e[k] for k in (0, 1)) for t in (.2, .4, .6, .8, 1)]; at = e
                        elif op in ('closePath', 'endPath'): rings.append(r); r = []
                    return rings, gs[m[ord(ch)]].width
            raise SystemExit(f'{face} has no {ch}')
        cap = max(y for r in draw('H')[0] for _, y in r); used = sorted({c for n in NAMES if n[2] == face for c in n[0]} | {n[0][0] for n in NAMES if n[2] == face})
        for ch in used:
            rings, wd = draw(ch); R = []
            for r in rings:
                p = [r[0]]
                for q in r[1:]:
                    if math.hypot(q[0] - p[-1][0], q[1] - p[-1][1]) > cap * .012: p.append(q)
                if math.hypot(p[0][0] - p[-1][0], p[0][1] - p[-1][1]) < cap * .012: p.pop()
                q = [p[i] for i in range(len(p)) if abs((p[i][0] - p[i - 1][0]) * (p[(i + 1) % len(p)][1] - p[i][1]) - (p[i][1] - p[i - 1][1]) * (p[(i + 1) % len(p)][0] - p[i][0])) > cap * cap * 2e-5]; R.append([(round(x / cap, 4), round(y / cap, 4)) for x, y in (q if len(q) > 2 else p)])
            L[ch] = dict(w=round(wd / cap, 4), rings=R)
        out['faces'][face] = L
    json.dump(out, open(f'{work}/letters.json', 'w'), ensure_ascii=False); print({f: len(l) for f, l in out['faces'].items()}, 'points', sum(len(r) for l in out['faces'].values() for g in l.values() for r in g['rings']))
def build(path):
    import numpy as np; from mathutils.geometry import tessellate_polygon; from .kit import area, V
    F = json.load(open(path))['faces']; P, N, I, at, nv, ni = [], [], [], {}, [], []
    for face in FACES:
        for ch, q in F[face].items():
            if not q['rings']: at[face, ch] = (-1, q['w']); continue
            R = [np.array(r) for r in q['rings']]; big = max(R, key=lambda r: abs(area(r))); s = 1 if area(big) > 0 else -1; R = [r[::s] for r in R]; p = [[*v, 1] for r in R for v in r]; n = [[0, 0, 1]] * len(p); f = []; flat = np.array(p)
            hole = [area(r) < 0 for r in R]; tri = []; base = np.cumsum([0] + [len(r) for r in R])
            for k, r in enumerate(R): # each outer ring with the holes inside it
                if hole[k]: continue
                own = [j for j in range(len(R)) if hole[j] and inside(R[j][0], r)]; loops = [k, *own]; ids = [i for j in loops for i in range(base[j], base[j + 1])]; tri += [[ids[i] for i in t] for t in tessellate_polygon([[(x, y, 0) for x, y in R[j]] for j in loops])]
            for t in tri: a, b, c = flat[t][:, :2]; f.append(t if (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 else t[::-1])
            for r in R:
                m = len(r); d = np.roll(r, -1, 0) - r; L = np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9); d = d / L; o = np.stack([d[:, 1], -d[:, 0]], 1)
                for i in range(m):
                    j = (i + 1) % m; k = len(p); a = o[i] + o[i - 1] if o[i] @ o[i - 1] > .6 else o[i]; b = o[i] + o[j] if o[i] @ o[j] > .6 else o[i]; a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); p += [[*r[i], 0], [*r[j], 0], [*r[j], 1], [*r[i], 1]]; n += [[*a, 0], [*b, 0], [*b, 0], [*a, 0]]; f += [[k, k + 1, k + 2], [k, k + 2, k + 3]]
            at[face, ch] = (len(nv), q['w']); P.append(np.array(p)); N.append(np.array(n)); I.append(np.array(f)); nv.append(len(p)); ni.append(len(f) * 3)
    marks = []
    for name, house, face, cloth, wood, metal, tint, stone, walls in NAMES:
        track = .10 if name.isupper() and house in ('butik', 'canta', 'mucevher', 'terzi') else .05 if name.isupper() else 0; x, L = 0.0, []
        for ch in name:
            g, w = at[face, ch]
            if g >= 0: L.append([g, round(x, 3)])
            x += w + track
        mono = at[face, name[0]]; marks.append(dict(name=name, house=house, colours=[cloth, wood, metal, tint, walls], stone=V[stone], wide=round(x - track, 3), at=L, mono=[mono[0], round(mono[1], 3)]))
    p, n, i = np.concatenate(P), np.concatenate(N), np.concatenate(I).reshape(-1); assert abs(p).max() < 4; return [np.round(p * 8000).astype('<i2'), i.astype('<u2'), np.round(n * 127).astype('i1')], dict(nv=nv, ni=ni), marks
def inside(q, r):
    c = False
    for i in range(len(r)):
        a, b = r[i], r[i - 1]
        if (a[1] > q[1]) != (b[1] > q[1]) and q[0] < (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1]) + a[0]: c = not c
    return c
if __name__ == '__main__': outlines(sys.argv[1], sys.argv[2])
