"""Clothes, hair, eyes and skins out of MakeHuman's own asset packs (CC0), put on a body of human.py. A garment hangs on the base mesh corner
by corner (.mhclo), so it follows whatever shape and age the body has; it bends with the bones its corners hang on. What it looks like comes
from its own pictures: build-people.py lays its charts into the figure's tile and samples them there."""
import glob, os
import numpy as np
from .human import B, BONES
from .wear import ASIS, HAIR, LEGS, SKIN, TOP, Part, bump, normals, rims, smooth

def lin(a): return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
class Picture:
    """A picture in steps of half its size, asked by texture coordinates (v up). Colours come out linear."""
    def __init__(s, path, colour=True, size=None):
        from PIL import Image
        i = Image.open(path); i = i.convert('RGBA'); a = np.asarray(i, np.float32) / 255.; s.steps = []
        if colour: k = a[..., 3:4]; a = np.concatenate([lin(a[..., :3]) * k, k], -1) # weighted by how much is there, so that edges keep their colour
        while True:
            s.steps.append(a)
            if min(a.shape[:2]) <= 32: break
            h, w = a.shape[0] // 2 * 2, a.shape[1] // 2 * 2; a = a[:h, :w]; a = (a[::2, ::2] + a[1::2, ::2] + a[::2, 1::2] + a[1::2, 1::2]) / 4
        s.colour = colour
    def __call__(s, uv, step=0.):
        k = int(np.clip(round(step), 0, len(s.steps) - 1)); a = s.steps[k]; h, w = a.shape[:2]; x, y = np.clip(uv[:, 0], 0, 1) * w - .5, (1 - np.clip(uv[:, 1], 0, 1)) * h - .5; i, j = np.floor(x).astype(int), np.floor(y).astype(int); fx, fy = (x - i)[:, None], (y - j)[:, None]; g = lambda p, q: a[np.clip(q, 0, h - 1), np.clip(p, 0, w - 1)]
        o = (g(i, j) * (1 - fx) + g(i + 1, j) * fx) * (1 - fy) + (g(i, j + 1) * (1 - fx) + g(i + 1, j + 1) * fx) * fy
        return np.concatenate([o[:, :3] / np.maximum(o[:, 3:4], 1e-3), o[:, 3:4]], 1) if s.colour else o
class Bumps:
    """The small relief of a cloth: a normal map, or a grey picture of heights turned into one. Out: how far the surface leans along u and v."""
    def __init__(s, path, strength=1.): s.p = Picture(path, False); a = s.p.steps[0]; s.grey = np.abs(a[::9, ::9, 0] - a[::9, ::9, 2]).mean() < .05; s.k = strength
    def __call__(s, uv, step=0.):
        if not s.grey: o = s.p(uv, step); return (o[:, :2] * 2 - 1) * s.k
        e = 2. ** step / s.p.steps[0].shape[0]; f = lambda x, y: s.p(uv + (x * e, y * e), step)[:, 0]; return np.stack([f(-1, 0) - f(1, 0), f(0, -1) - f(0, 1)], 1) * 4 * s.k

def pieces(n, F):
    """Which connected piece each face belongs to: 0 the largest."""
    p = np.arange(n)
    def up(a):
        while p[a] != a: p[a] = p[p[a]]; a = p[a]
        return a
    for f in F:
        a = up(f[0])
        for q in f[1:]: p[up(q)] = a
    r = np.array([up(f[0]) for f in F]); u, i, c = np.unique(r, return_inverse=True, return_counts=True); o = np.empty(len(u), int); o[np.argsort(-c, kind='stable')] = np.arange(len(u)); return o[i]

class Cloth:
    """One garment as it lies in the closet."""
    def __init__(s, folder, clo=None):
        s.d = folder; clo = clo or sorted(glob.glob(os.path.join(folder, '*.mhclo')))[0]; s.ref, s.wt, s.off, s.scale, s.hide, mode, s.mat, obj = [], [], [], {}, set(), None, None, None
        for l in open(clo, errors='replace'):
            q = l.split()
            if not q: continue
            if q[0] == '#':
                if q[1:2] == ['license'] or q[1:2] == ['license:']: assert q[2] == 'CC0', clo # nothing else comes into the game
            elif q[0] in ('x_scale', 'y_scale', 'z_scale'): s.scale['xyz'.index(q[0][0])] = (int(q[1]), int(q[2]), float(q[3]))
            elif q[0] == 'obj_file': obj = q[1]
            elif q[0] == 'material': s.mat = q[1]
            elif q[0] == 'verts': mode = 'v'
            elif q[0] == 'delete_verts': mode = 'd'
            elif mode == 'v' and q[0].lstrip('-').isdigit():
                if len(q) >= 9: s.ref.append([int(k) for k in q[:3]]); s.wt.append([float(k) for k in q[3:6]]); s.off.append([float(k) for k in q[6:9]])
                else: s.ref.append([int(q[0])] * 3); s.wt.append([1, 0, 0]); s.off.append([0, 0, 0])
            elif mode == 'd':
                i = 0
                while i < len(q):
                    if i + 2 < len(q) and q[i + 1] == '-': s.hide.update(range(int(q[i]), int(q[i + 2]) + 1)); i += 3
                    else: s.hide.add(int(q[i])); i += 1
        s.ref, s.wt, s.off = np.array(s.ref), np.array(s.wt), np.array(s.off); s.F, s.T, vt, n = [], [], [], 0
        for l in open(os.path.join(folder, obj), errors='replace'):
            if l.startswith('# license') or l.startswith('# LICENSE'): assert 'CC0' in l, obj
            if l.startswith('v '): n += 1
            elif l.startswith('vt '): vt.append([float(k) for k in l.split()[1:3]])
            elif l.startswith('f '):
                q = [p.split('/') for p in l.split()[1:]]; f = [int(p[0]) - 1 for p in q]; t = [int(p[1]) - 1 if len(p) > 1 and p[1] else 0 for p in q]
                if len(set(f)) == len(f): s.F.append(f); s.T.append(t)
        assert n == len(s.ref), (clo, n, len(s.ref)); s.vt = np.array(vt); s.piece = pieces(n, s.F); s.tex = {}
        for l in open(os.path.join(folder, s.mat), errors='replace'):
            q = l.split(None, 1)
            if len(q) == 2 and q[0].endswith('Texture'): s.tex[q[0][:-7]] = os.path.join(folder, os.path.basename(q[1].strip()))
        s.pic = Picture(s.tex['diffuse']) if os.path.exists(s.tex.get('diffuse', '')) else None; b = s.tex.get('normalmap') or s.tex.get('bump') or s.tex.get('bumpmap'); s.bumps = Bumps(b) if b and os.path.exists(b) else None
    def fit(s, v): k = np.array([abs(v[a, i] - v[b, i]) / d for i, (a, b, d) in sorted(s.scale.items())]) if len(s.scale) == 3 else np.ones(3); return (v[s.ref] * s.wt[..., None]).sum(1) + s.off * k
    def bones(s, w):
        """How the garment moves: as the corners it hangs on, evened out over the cloth."""
        W = np.clip((w[s.ref] * s.wt[..., None]).sum(1), 0, None); W /= np.maximum(W.sum(1, keepdims=True), 1e-9); e = np.array([(f[i], f[(i + 1) % len(f)]) for f in s.F for i in range(len(f))])
        for _ in range(4): N = np.zeros_like(W); c = np.zeros(len(W)); np.add.at(N, e[:, 0], W[e[:, 1]]); np.add.at(N, e[:, 1], W[e[:, 0]]); np.add.at(c, e[:, 0], 1); np.add.at(c, e[:, 1], 1); W = W * .5 + N / np.maximum(c, 1)[:, None] * .5
        return W

def part(cloth, v, w, name, kind, ok=None, tint=None, share=1., rough=.85, bumps=1., grey=0., out=0.):
    """A garment, or the pieces of it for which ok(piece, middle of the face, its uv) holds. tint: the colour (linear) that counts as 1 when the game dyes it
    (None: as it is); grey: how much of its own hues it loses first; out: metres it is lifted off what is under it."""
    F, T = cloth.F, [cloth.vt[t] for t in cloth.T]
    if ok is not None: mid = np.array([v[f].mean(0) for f in F]); m2 = np.array([t.mean(0) for t in T]); m = np.broadcast_to(np.asarray(ok(cloth.piece, mid, m2)), len(F)); F = [f for f, k in zip(F, m) if k]; T = [t for t, k in zip(T, m) if k]
    F = [([*f, f[2]] if len(f) == 3 else list(f)) if len(f) < 5 else list(f[:4]) for f in F]; T = [(np.concatenate([t, t[2:3]]) if len(t) == 3 else t[:4]) for t in T]; u, i = np.unique(np.array(F), return_inverse=True); f = i.reshape(-1, 4).tolist(); p = Part(name, v[u].copy(), f, w[u], kind, rough=rough, share=share); p.uv = [t.copy() for t in T]; p.pk = [t.copy() for t in T]; p.pic, p.bumps, p.bk, p.tint, p.grey = cloth.pic, cloth.bumps, bumps, tint, grey
    if out: p.v = p.v + normals(p.v, p.f) * out
    return p
def turned(v, n):
    """Whether the cloth is folded in at this edge already: there its outside looks at the middle of the opening."""
    c = v - v.mean(0); ax = np.linalg.svd(c, full_matrices=False)[2][2]; r = c - (c @ ax)[:, None] * ax; r /= np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-9); return (n * r).sum(1).mean() < .1
def hem(p, deep=.018, thick=.004, all=False):
    """Turns the open edges in, so that cloth has a thickness; the inside is dyed like the cloth beside it."""
    n = normals(p.v, p.f); at = {}
    for k, f in enumerate(p.f):
        for i in range(4):
            a, b = f[i], f[(i + 1) % 4]
            if a != b: at[(a, b)] = (k, i)
    start = len(p.f)
    for l in rims(p.f):
        if len(l) < 6: continue
        a = np.array(l); v = p.v[a]; m = len(a)
        if not all and turned(v, n[a]): continue
        inner, uvs = np.zeros((m, 3)), {}
        for i in range(m): # the way back into the cloth from the edge
            e = at.get((l[(i + 1) % m], l[i])) or at.get((l[i], l[(i + 1) % m]))
            if not e: continue
            k, c = e; f = p.f[k]; j0, j1 = f.index(l[i]), f.index(l[(i + 1) % m]); o0 = [q for q in range(4) if q not in (j0, j1)]; o0.sort(key=lambda q: (abs(q - j0) % 4 == 2, 0)); near = {j0: o0[0], j1: o0[-1]}; t, tk = p.uv[k], p.pk[k]; uvs[i] = [(t[j0], t[j1], t[near[j0]], t[near[j1]]), (tk[j0], tk[j1], tk[near[j0]], tk[near[j1]]), np.linalg.norm(p.v[f[near[j0]]] - p.v[l[i]])]; inner[i] += p.v[f[near[j0]]] - p.v[l[i]]; inner[(i + 1) % m] += p.v[f[near[j1]]] - p.v[l[(i + 1) % m]]
        for _ in range(3): inner = inner * .5 + (np.roll(inner, 1, 0) + np.roll(inner, -1, 0)) * .25
        inner /= np.maximum(np.linalg.norm(inner, axis=1, keepdims=True), 1e-9); q0 = v - n[a] * thick; q1 = q0 + inner * deep - n[a] * thick * .5; k = len(p.v); p.v = np.concatenate([p.v, q0, q1]); p.w = np.concatenate([p.w, p.w[a], p.w[a]]); p.c = np.concatenate([p.c, p.c[a], p.c[a] * .7]); p.r = np.concatenate([p.r, p.r[a], p.r[a]])
        for i in range(m):
            if i not in uvs: continue
            j = (i + 1) % m; (s0, s1, i0, i1), (k0, k1, l0, l1), far = uvs[i]; d1, d2 = min(1., thick / max(far, 1e-4)), min(1., (thick + deep) / max(far, 1e-4)); lean = lambda x, y, d: x + (y - x) * d
            for r, (g, h) in enumerate(((.12, .12 + .8 * d1), (.12 + .8 * d1, .12 + .8 * d2))): A = [l[j], l[i], k + i, k + j] if not r else [k + j, k + i, k + m + i, k + m + j]; p.f.append(A); p.uv.append(np.array([lean(s1, i1, g), lean(s0, i0, g), lean(s0, i0, h), lean(s1, i1, h)])); p.pk.append(np.array([lean(k1, l1, -g), lean(k0, l0, -g), lean(k0, l0, -h), lean(k1, l1, -h)]))
    p.lips.append((start, len(p.f))); return p
def mean(p, seen=None):
    """The colour of most of a part: what the game's dye takes the place of."""
    t = np.array([q.mean(0) for q in p.uv]); q = np.array(p.f); a = np.linalg.norm(np.cross(p.v[q[:, 2]] - p.v[q[:, 0]], p.v[q[:, 3]] - p.v[q[:, 1]]), axis=1); c = p.pic(t, 3); k = a * (c[:, 3] > .5); k = k / max(k.sum(), 1e-9); o = np.argsort(c[:, :3].sum(1)); s = np.cumsum(k[o]); mid = o[(s > .25) & (s < .75)]; mid = mid if len(mid) else o; return np.maximum((c[mid, :3] * k[mid, None]).sum(0) / max(k[mid].sum(), 1e-9), .004)
