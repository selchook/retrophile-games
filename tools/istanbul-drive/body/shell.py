"""From a list of curves to the painted shell of a car, cut into its panels, and the file the game reads."""
import json, math, struct
import numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from .fields import Line, smin, smax, ramp, poly, path, bend, grad, pull, skin, cut, clean, rim, thin, roundline, reach, sided

BLACK, RUBBER, DARK, CHROME, STEEL = (.012, .012, .013), (.022, .022, .024), (.035, .036, .04), (.78, .79, .80), (.46, .47, .49)

class Shape:
    """The field of a body: a lower box with a curved plan, deck, nose and tail, and a cabin on it."""
    def __init__(s, **k):
        s.k = k; L = lambda n: Line(k[n]); s.plan, s.side, s.deck, s.belly, s.nose, s.tail = map(L, ('plan', 'side', 'deck', 'belly', 'nose', 'tail')); s.cabw, s.roof, s.ws, s.rw = map(L, ('cabw', 'roof', 'ws', 'rw')); s.base, s.ra, s.yw = k['base'], k['arch'], k['r']; s.extra = k.get('extra')
    def lower(s, p):
        k = s.k; x, y, z = p[:, 0], p[:, 1], p[:, 2]; pw = s.plan(z); w = pw - s.side(y); fl = k.get('flare', 0)
        if fl:
            for zw in (s.base / 2, -s.base / 2): d = np.hypot(z - zw, y - s.yw); w = w + fl * np.exp(-((d - s.ra) / k.get('flarew', .07)) ** 2) * ramp(1.05, .55, y / (s.yw + s.ra))
        for z0, y0, out, lz, ly in k.get('haunch', ()): w = w + out * np.exp(-((z - z0) / lz) ** 2) * np.exp(-((y - y0) / ly) ** 2)      # muscle over a wheel
        for yl, zs, deep, up, dn in k.get('hollow', ()): h = y - Line(yl)(z); w = w - Line([(a, b * deep) for a, b in zs])(z) * np.where(h > 0, np.exp(-(h / up) ** 2), np.exp(-(h / dn) ** 2))   # a hollow with a sharp upper edge
        for z0, y0, lz, ly, deep in k.get('scoop', ()): w = w - deep * np.exp(-((z - z0) / lz) ** 4 - ((y - y0) / ly) ** 4)     # behind a door handle
        if 'line' in k: # a crease along the flank: height by z, how far it stands out, how soft
            for yl, out, up, dn in k['line']: h = y - Line(yl)(z); w = w + out * np.where(h > 0, np.exp(-(h / up) ** 2), np.exp(-(h / dn) ** 2))
        q = np.minimum(np.abs(x) / np.maximum(pw, .3), 1.3); t = s.deck(z) - k['crown'] * q ** 2
        if 'bulge' in k: w0, h0, z0, z1 = k['bulge']; t = t + h0 * ramp(w0 + .07, w0 - .07, x) * ramp(z0, z0 + .5, z) * ramp(z1, z1 - .35, z)
        for pts, out, wi in k.get('fold', ()): t = t + out * np.exp(-((x - Line(pts)(z)) / wi) ** 2) * ramp(pts[0][0], pts[0][0] + .3, z) * ramp(pts[-1][0], pts[-1][0] - .3, z)     # a fold along the bonnet
        f = smax((x - w) * .97, y - t, k['edge']); f = smax(f, s.belly(z) - y, .05); bow, pn = k['bow']; tb, pt = k['tbow']; f = smax(f, (z - (s.nose(y) - bow * np.minimum(q, 1.15) ** pn)) * .95, k['knose']); return smax(f, ((s.tail(y) + tb * np.minimum(q, 1.15) ** pt) - z) * .95, k['ktail'])
    def cabin(s, p):
        k = s.k; x, y, z = p[:, 0], p[:, 1], p[:, 2]; w = s.cabw(z) - k['lean'] * np.maximum(y - k['belt'], -.05) - k.get('leanc', 0) * np.maximum(y - k['belt'], 0) ** 2; q = x / .7; f = smax((x - w) * .96, y - (s.roof(z) - k['rcrown'] * q ** 2), k['kroof']); a, b = k['wsbow'], k['rwbow']; f = smax(f, (z - (s.ws(y) - a * q ** 2)) * k.get('wsn', .7), k['kws']); return smax(f, ((s.rw(y) + b * q ** 2) - z) * k.get('rwn', .7), k['krw'])
    def __call__(s, p):
        f = smin(s.lower(p), s.cabin(p), s.k['join']); return s.extra(s, p, f) if s.extra else f

class Piece:
    def __init__(s, V, T, mat='paint', col=(1, 1, 1), glow=0, rough=.5, lift=0.0, skirt=0.0, dens=1.0, flat=None, gaps=False, on=True): s.V, s.T, s.mat, s.col, s.glow, s.rough, s.lift, s.skirt, s.dens, s.flat, s.gaps, s.on = V, T, mat, col, glow, rough, lift, skirt, dens, flat, gaps, on # on: both sides, or -1: only the right-hand one

class Shell:
    few = () # how far a moulding may cut a bend, and its longest piece: sparse()'s own unless set
    def __init__(s, shape, lo, hi, vox=.015):
        s.f = shape; s.V, s.T = skin(shape, lo, hi, vox); s.whole = (s.V, s.T); s.out = []; s.vox = vox; s.lines = []; s.low = -9; s.base = BVHTree.FromPolygons(s.V.tolist(), s.T.tolist())
    def take(s, g, **k):
        """Cuts the part where g(V) < 0 out of the paint; returns the piece."""
        a, b = cut(s.V, s.T, g(s.V)); s.V, s.T = clean(*b); q = Piece(*clean(*a), **k); q.V = pull(s.f, q.V, 1); s.V = pull(s.f, s.V, 1); s.out.append(q); return q
    def part(s, q, g, **k):
        """The same out of a piece."""
        a, b = cut(q.V, q.T, g(q.V)); q.V, q.T = clean(*b); n = Piece(*clean(*a), **{**dict(mat=q.mat, col=q.col, glow=q.glow, rough=q.rough, lift=q.lift, skirt=q.skirt, dens=q.dens), **k}); s.out.append(n); return n
    def drop(s, g): a, b = cut(s.V, s.T, g(s.V)); s.V, s.T = clean(*b); s.V = pull(s.f, s.V, 1)
    def gap(s, line, w=.0065): s.lines.append((line.kind, line.pts, w))
    def cast(s, kind, a, b, tree=None):
        """Where a look along an axis at (a, b) meets the body, and the way the surface faces there."""
        e = -1 if a < 0 and kind != 'side' and tree is None else 1; a = a * e; o, d = {'side': ((2, b, a), (-1, 0, 0)), 'front': ((a, b, 9), (0, 0, -1)), 'rear': ((a, b, -9), (0, 0, 1)), 'top': ((a, 5, b), (0, -1, 0))}[kind]; h = (tree or s.base).ray_cast(Vector(o), Vector(d)); return (None, None) if h[0] is None else (np.array(h[0]) * (e, 1, 1), np.array(h[1]) * (e, 1, 1))
    def stripe(s, kind, pts, w, m, col=BLACK, glow=0, rough=.5, lift=.002, bow=0.0, step=.03, tree=None, both=True, closed=False):
        """A band laid on the body along a line drawn in the side, front, rear or top view; bow: how far its middle stands up."""
        P = np.asarray(pts, float); P = np.concatenate([P, P[:1]]) if closed else P; o = [P[0]]
        for a, b in zip(P[:-1], P[1:]): n = max(1, int(np.ceil(np.linalg.norm(b - a) / step))); o += [a + (b - a) * (i + 1) / n for i in range(n)]
        runs, run = [], []
        for a, b in o:
            h, n = s.cast(kind, a, b, tree)
            if h is None or kind == 'side' and tree is not None and n[0] < .5:
                if len(run) > 1: runs.append(run)
                run = []
            else: run.append((h, n))
        if len(run) > 1: runs.append(run)
        for run in runs:
            H = np.array([h for h, _ in run]); N = grad(s.f, H * np.where(H[:, :1] < 0, -1, 1) ** np.array([1, 0, 0]), 6e-3) * np.where(H[:, :1] < 0, -1, 1) ** np.array([1, 0, 0]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); Q = np.concatenate([H[-2:-1], H, H[1:2]]) if closed else np.concatenate([H[:1] * 2 - H[1:2], H, H[-1:] * 2 - H[-2:-1]]); t = Q[2:] - Q[:-2]; x = np.cross(N, t); x /= np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-9); ww = np.broadcast_to(np.asarray(w, float), (len(H),)) if np.ndim(w) == 0 else np.interp(np.linspace(0, 1, len(H)), np.linspace(0, 1, len(w)), w)
            cols = [(-.5, 0), (0, bow), (.5, 0)] if bow else [(-.5, 0), (.5, 0)]; V = np.stack([H + x * (ww * a)[:, None] + N * (lift + b) for a, b in cols], 1); NN = np.stack([N + x * (a * 1.6 if bow else 0) for a, _ in cols], 1); NN /= np.linalg.norm(NN, axis=2, keepdims=True); k = len(cols); T = []
            for i in range(len(H) - 1):
                for j in range(k - 1): u = i * k + j; T += [(u, u + k, u + 1), (u + 1, u + k, u + k + 1)]
            T = np.array(T); V, NN = V.reshape(-1, 3), NN.reshape(-1, 3); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T if (f * NN[T[:, 0]]).sum() > 0 else T[:, ::-1]; m.add(V, NN, col, (glow, rough), T, both)
    def dot(s, kind, a, b, r, m, col=BLACK, glow=0, rough=.1, lift=.003, dome=0.0, n=20, both=True):
        """A round lens on the body."""
        h, _ = s.cast(kind, a, b)
        if h is None: return
        N = grad(s.f, h[None], 6e-3)[0]; N /= np.linalg.norm(N); F = {'side': (1, 0, 0), 'front': (0, 0, 1), 'rear': (0, 0, -1), 'top': (0, 1, 0)}[kind]; N = N * .4 + np.array(F) * .6; N /= np.linalg.norm(N); u = np.cross(N, (0, 1, 0) if abs(N[1]) < .9 else (0, 0, 1)); u /= np.linalg.norm(u); v = np.cross(N, u); t = 2 * np.pi * np.arange(n) / n; V, NN, T = [h + N * (lift + dome)], [N], []
        for k, (q, z) in enumerate(((.6, .75), (1, 0))): V += [h + (u * math.cos(x) + v * math.sin(x)) * r * q + N * (lift + dome * z) for x in t]; NN += [N + (u * math.cos(x) + v * math.sin(x)) * q * (1.2 if dome else 0) for x in t]
        T = [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)]
        for i in range(n): a0, a1 = 1 + i, 1 + (i + 1) % n; T += [(a0, a1, a1 + n), (a0, a1 + n, a0 + n)]
        V, NN, T = np.array(V), np.array(NN), np.array(T); NN /= np.linalg.norm(NN, axis=1, keepdims=True); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T if (f * NN[T[:, 0]]).sum() > 0 else T[:, ::-1]; m.add(V, NN, col, (glow, rough), T, both)
    def framed(s, g, w, frame, **k):
        """A window with its frame: the frame first, as a band of width w round it."""
        fr = s.take(lambda V: g(V) - w, **frame); return s.part(fr, g, **k)
    def trace(s, kind, pts, step=.025, tree=None, closed=False):
        """A line drawn in a view, laid on the body: runs of (points, the way the surface faces)."""
        P = np.asarray(pts, float); P = np.concatenate([P, P[:1]]) if closed else P; o = [P[0]]
        for a, b in zip(P[:-1], P[1:]): n = max(1, int(np.ceil(np.linalg.norm(b - a) / step))); o += [a + (b - a) * (i + 1) / n for i in range(n)]
        runs, run = [], []
        for a, b in o:
            h, n = s.cast(kind, a, b, tree)
            if h is None or kind == 'side' and tree is not None and n[0] < .4:
                if len(run) > 1: runs.append(run)
                run = []
            elif run and np.linalg.norm(h - run[-1]) > max(.06, step * 5):
                if len(run) > 1: runs.append(run)
                run = [h]
            elif not run or np.linalg.norm(h - run[-1]) > 1e-4: run.append(h)
        if len(run) > 1: runs.append(run)
        out = []
        for run in runs: H = np.array(run); E = np.where(H[:, :1] < 0, -1, 1) ** np.array([1, 0, 0]); N = grad(s.f, H * E, 6e-3) * E; out.append((H, N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)))
        return out
    def sweep(s, kind, pts, prof, m, col=BLACK, glow=0, rough=.5, closed=False, both=True, step=.025, away=None, tree=None, sharp=40, ends=False, taper=None, shut=False):
        """A moulding: the outline `prof` (across the line, up from the body) drawn along a line on the body. away: a field in the view; + in the outline points where it grows. shut: the outline closes."""
        u = {'side': (2, 1), 'front': (0, 1), 'rear': (0, 1), 'top': (0, 2)}[kind]; got = []
        for H, N in s.trace(kind, pts, step, tree, closed): H, N = sparse(H, N, *s.few); got += s.along(H, N, prof, m, col, glow, rough, both, closed and np.linalg.norm(H[0] - H[-1]) < 1e-3, away and (lambda p: away(p[:, u[0]], p[:, u[1]])), sharp, ends, taper, shut)
        return got
    def along(s, H, N, prof, m=None, col=BLACK, glow=0, rough=.5, both=True, loop=False, away=None, sharp=40, ends=False, taper=None, shut=False):
        """The same along points in space, each with its way up."""
        A = np.asarray(prof, float); A = np.concatenate([A, A[:1]]) if shut else A; d = np.diff(A, axis=0); sn = np.stack([-d[:, 1], d[:, 0]], 1) / np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9); k = len(d); va, vn = [], []; c0 = math.cos(math.radians(sharp)); area = .5 * (A[:-1, 0] * A[1:, 1] - A[1:, 0] * A[:-1, 1]).sum()
        if (area > 0) if shut else sn[:, 1].sum() < 0: sn = -sn
        for i in range(k):
            for e in (0, 1): j = i - 1 if e == 0 else i + 1; j = j % k if shut else j; n = sn[i] + sn[j] if 0 <= j < k and sn[i] @ sn[j] > c0 else sn[i]; va.append(A[i + e]); vn.append(n / max(np.linalg.norm(n), 1e-9))
        va, vn = np.array(va), np.array(vn); C0 = np.asarray(col, float); C0 = np.repeat(C0, 2, 0)[1:-1] if C0.ndim == 2 else C0; Q = np.concatenate([H[-2:-1], H, H[1:2]]) if loop else np.concatenate([H[:1] * 2 - H[1:2], H, H[-1:] * 2 - H[-2:-1]]); t = Q[2:] - Q[:-2]; x = np.cross(N, t); x /= np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-9)
        if away is not None: x = -x if (away(H + x * .004) - away(H - x * .004)).sum() < 0 else x
        f = np.ones(len(H)) if taper is None else np.interp(np.linspace(0, 1, len(H)), np.linspace(0, 1, len(taper)), taper); V = H[:, None] + x[:, None] * (va[None, :, :1] * f[:, None, None]) + N[:, None] * (va[None, :, 1:] * f[:, None, None]); NN = x[:, None] * vn[None, :, :1] + N[:, None] * vn[None, :, 1:]; n, w = len(H), len(va); T = []
        for j in range(0, w, 2): i = np.arange(n - 1) * w + j; T += [np.stack([i, i + w, i + 1], 1), np.stack([i + 1, i + w, i + w + 1], 1)]
        T = np.concatenate(T); V, NN = V.reshape(-1, 3), NN.reshape(-1, 3); g = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T if (g * NN[T[:, 0]]).sum() > 0 else T[:, ::-1]
        if m is None: return [(V, NN, T)]
        m.add(V, NN, np.tile(C0, (n, 1)) if C0.ndim == 2 else C0, (glow, rough), T, both)
        if ends:
            for i, e in ((0, -1), (n - 1, 1)): C = V.reshape(n, w, 3)[i][::2]; C = C if shut else np.concatenate([C, V.reshape(n, w, 3)[i][-1:]]); q = t[i] / max(np.linalg.norm(t[i]), 1e-9) * e; T2 = np.array([(0, j, j + 1) for j in range(1, len(C) - 1)]); g = np.cross(C[T2[:, 1]] - C[T2[:, 0]], C[T2[:, 2]] - C[T2[:, 0]]).sum(0); m.add(C, np.tile(q, (len(C), 1)), C0 if C0.ndim == 1 else C0[0], (glow, rough), T2 if g @ q > 0 else T2[:, ::-1], both)
        return [(V, NN, T)]

def sparse(H, N, tol=.0003, most=.09):
    """Leaves out points of a line where it runs nearly straight."""
    keep = {0, len(H) - 1}; todo = [(0, len(H) - 1)]
    while todo:
        a, b = todo.pop()
        if b - a < 2: continue
        e = H[b] - H[a]; l = np.linalg.norm(e); w = H[a + 1:b] - H[a]; t = np.clip((w @ e) / max(l * l, 1e-12), 0, 1); d = np.linalg.norm(w - t[:, None] * e, axis=1) + np.linalg.norm(N[a + 1:b] - (N[a] + (N[b] - N[a]) * t[:, None]), axis=1) * .004; i = int(np.argmax(d))
        if d[i] > tol or l > most or l < 1e-9: i = i if d[i] > tol else (b - a) // 2 - 1; keep.add(a + 1 + i); todo += [(a, a + 1 + i), (a + 1 + i, b)]
    k = sorted(keep); return H[k], N[k]
def roll(e=.006, deep=.018, r=.003, w=0.0): # how a sheet of metal ends: flat, over a small edge, down
    return [(w + e + .0009, -.0002), (w + r, 0), (w + r * .45, -r * .18), (w + r * .1, -r * .5), (w, -r * 1.05), (w, -deep)]

def seen(g, kind, f): g.kind = kind; g.pts = getattr(f, 'pts', None); return g
def side(f, x0=.32): return seen(lambda V: np.maximum(f(V[:, 2], V[:, 1]), x0 - V[:, 0]), 'side', f)
def front(f, z0): return seen(lambda V: np.maximum(f(V[:, 0], V[:, 1]), z0 - V[:, 2]), 'front', f)
def rear(f, z0): return seen(lambda V: np.maximum(f(V[:, 0], V[:, 1]), V[:, 2] - z0), 'rear', f)
def top(f, y0=.6): return seen(lambda V: np.maximum(f(V[:, 0], V[:, 2]), y0 - V[:, 1]), 'top', f)
def mir(pts): return list(pts) + [(-a, b) for a, b in reversed(list(pts)) if a > 1e-6]

class Mesh:
    """Triangles with everything the game wants to know at their corners."""
    def __init__(s): s.p, s.n, s.c, s.u, s.i, s.k = [], [], [], [], [], 0
    def add(s, V, N, C, U, T, both=False):
        V, N, T = np.asarray(V, float), np.asarray(N, float), np.asarray(T, int); C = np.broadcast_to(np.asarray(C, float), (len(V), 3)); U = np.broadcast_to(np.asarray(U, float), (len(V), 2))
        for e in ((-1,) if both == -1 else (1, -1) if both else (1,)): F = np.array([e, 1, 1]); s.p.append(V * F); s.n.append(N * F); s.c.append(C); s.u.append(U); s.i.append((T if e > 0 else T[:, ::-1]) + s.k); s.k += len(V)
    def arrays(s): return tuple(np.concatenate(a) if a else np.zeros((0, 3)) for a in (s.p, s.n, s.c, s.u, s.i))

def part_mesh(part, mesh, sharp=38, glow=0, rough=.5, both=False):
    """A Part of shapes.py (Blender axes) into a Mesh: corners split where faces meet sharply. part.g: (glow, rough) of each face."""
    V = np.array([(x, z, -y) for x, y, z in part.v], float); G = getattr(part, 'g', []); T = []; C = []; U = []
    for i, f in enumerate(part.f):
        g = G[i] if i < len(G) else (glow, rough)
        for a in range(1, len(f) - 1): T.append((f[0], f[a], f[a + 1])); C.append(part.col[i]); U.append(g)
    T = np.array(T); C = np.array(C, float); U = np.array(U, float); K = np.round(V / 1e-4).astype(np.int64); _, inv = np.unique(K, axis=0, return_inverse=True); inv = inv.reshape(-1); N = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); A = np.linalg.norm(N, axis=1); ok = A > 1e-10; T, C, U, N, A = T[ok], C[ok], U[ok], N[ok], A[ok]; H = N / A[:, None]
    m = len(T); corner = inv[T].reshape(-1); face = np.repeat(np.arange(m), 3); order = np.argsort(corner, kind='stable'); cs = corner[order]; fs = face[order]; start = np.searchsorted(cs, np.arange(cs.max() + 2)); out = np.zeros((m * 3, 3)); cosv = math.cos(math.radians(sharp))
    for v in range(len(start) - 1):
        a, b = start[v], start[v + 1]
        if b <= a: continue
        fi = fs[a:b]; h = H[fi]; w = (h @ h.T > cosv).astype(float); n = w @ N[fi]; out[order[a:b]] = n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
    P = V[T].reshape(-1, 3); CC = np.repeat(C, 3, 0); UU = np.repeat(U, 3, 0); mesh.add(P, out, CC, UU, np.arange(m * 3).reshape(-1, 3), both)

def finish(sh, meshes, budget, gapdark=.12, gaps=True, grooves=False, edges=3, plain=False):
    """Thins the pieces to about `budget` triangles for the half, shades them by the field, gives them edges. plain: the gaps between panels cut with fewer faces."""
    f = sh.f; P = [Piece(sh.V, sh.T, 'paint', (1, 1, 1), 0, .3, 0, .018)] + sh.out; area = lambda V, T: .5 * np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1).sum() if len(T) else 0; tot = sum(area(q.V, q.T) * q.dens for q in P)
    cuts = []
    if grooves: # the gaps are cut out of the metal; what runs down their sides comes after
        tree = BVHTree.FromPolygons(np.concatenate([q.V for q in P if q.mat == 'paint' or q.gaps]).tolist(), np.concatenate([q.T + k for q, k in zip([q for q in P if q.mat == 'paint' or q.gaps], np.cumsum([0] + [len(q.V) for q in P if q.mat == 'paint' or q.gaps]))]).tolist())
        for kind, pts, w in sh.lines: cuts += [(kind, H, N, w) for H, N in sh.trace(kind, pts, .012, tree)]
        for q in P:
            if q.mat == 'paint' or q.gaps:
                for kind, H, _, w in cuts: # first along the middle of the gap: a gap is narrower than a triangle, which would bridge it
                    (W, A), (_, B) = cut(q.V, q.T, sided(H, q.V, {'side': (2, 1), 'top': (0, 2)}.get(kind, (0, 1)))); q.V, q.T = clean(W, np.concatenate([A, B])); q.V, q.T = clean(*cut(q.V, q.T, reach(H, q.V) - w / 2 - .0055)[1])
    for q in P:
        if not len(q.T): continue
        V, T = thin(q.V, q.T, max(40, int(budget * area(q.V, q.T) * q.dens / tot) + len(rim(q.T)) // edges)); V, T = clean(V, T); E = rim(T); edge = np.zeros(len(V), bool); edge[E.reshape(-1)] = True; seam = np.abs(V[:, 0]) < 6e-4; W = pull(f, V, 2, .01); W[seam, 0] = 0; V = np.where(edge[:, None], V, W); N = grad(f, V, 4e-3); N[seam, 0] = 0; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
        X = V + N * q.lift; c = q.col(V) if callable(q.col) else q.col; u = (q.glow, q.rough); meshes[q.mat].add(X, N if q.flat is None else np.broadcast_to(np.array(q.flat, float), N.shape), c, u, T, q.on)
        if q.skirt:
            E = E[~(seam[E[:, 0]] & seam[E[:, 1]])]
            if len(E): a, b = X[E[:, 0]], X[E[:, 1]]; na, nb = N[E[:, 0]], N[E[:, 1]]; o = np.cross(b - a, na); o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9) * (1 if q.skirt > 0 else -1); k = len(E); Q = np.concatenate([a, b, b - nb * q.skirt, a - na * q.skirt]); i = np.arange(k); col = np.asarray(c if np.ndim(c) == 1 else (1, 1, 1)) * (.55 if q.mat == 'paint' else .6); lowc = col * gapdark * 2; meshes[q.mat].add(Q, np.concatenate([o] * 4), np.concatenate([np.tile(col, (2 * k, 1)), np.tile(lowc, (2 * k, 1))]), u, np.concatenate([np.stack([i, i + k * 3, i + k * 2], 1), np.stack([i, i + k * 2, i + k], 1)]), q.on)
    if cuts:
        dark = (.95, .30, .0) if plain else (.95, .42, .13, .05, .02, .0); turn = lambda w: [(w + .0062, -.0002), (w + .0004, -.0018), (w, -.016)] if plain else roll(.0055, .016, .003, w)
        for i, (kind, H, N, w) in enumerate(cuts):
            H, N = sparse(H, N, *((.0008, .16) if plain else ())); sh.along(H, N, [(-w / 2 - .003, -.013), (w / 2 + .003, -.013)], meshes['trim'], (.004, .004, .004), 0, .95)
            for e in (1, -1):
                for V, NN, T in sh.along(H, N, [(a * e, b) for a, b in turn(w / 2)]):
                    Q = np.concatenate([V, NN, np.tile(np.repeat(dark, 2)[1:-1], len(V) // (2 * len(dark) - 2))[:, None]], 1)
                    for j, (_, H2, _, w2) in enumerate(cuts):
                        if j != i and len(T): Q, T = cut(Q, T, reach(H2, Q[:, :3]) - w2 / 2)[1]
                    if len(T): I, T = np.unique(T, return_inverse=True); T = T.reshape(-1, 3); Q = Q[I]; meshes['paint'].add(Q[:, :3], Q[:, 3:6] / np.maximum(np.linalg.norm(Q[:, 3:6], axis=1, keepdims=True), 1e-9), np.repeat(Q[:, 6:], 3, 1), (0, .3), T, True)
    elif gaps and sh.lines:
        p, _, _, _, t = meshes['paint'].arrays(); tree = BVHTree.FromPolygons(p.tolist(), t.tolist())
        for kind, pts, w in sh.lines: sh.stripe(kind, pts, w, meshes['trim'], (.006, .006, .007), 0, .9, .0012, step=.022, tree=tree)
    return P

def shade(meshes, names, floor=.3, reach=.55, rays=40, blockers=None):
    """Soft shadow from the car on itself and from the road, into the colours."""
    vs, fs, k = [], [], 0
    for n in blockers or names:
        p, _, _, _, i = meshes[n].arrays()
        if len(i): vs.append(p); fs.append(i + k); k += len(p)
    vs.append(np.array([[-9, 0, -9], [9, 0, -9], [9, 0, 9], [-9, 0, 9]], float)); fs.append(np.array([[k, k + 2, k + 1], [k, k + 3, k + 2]])); tree = BVHTree.FromPolygons(np.concatenate(vs).tolist(), np.concatenate(fs).tolist(), epsilon=0.0); g = (1 + 5 ** .5) / 2; i = np.arange(rays); a = 2 * np.pi * i / g; h = np.sqrt((i + .5) / rays); D = np.stack([np.cos(a) * np.sqrt(1 - h * h), np.sin(a) * np.sqrt(1 - h * h), h], 1)
    for n in names:
        m = meshes[n]
        if not m.p: continue
        p, nn, c, u, t = m.arrays(); K = np.concatenate([np.round(np.abs(p[:, :1]) / .004), np.round(p[:, 1:] / .004), np.round(np.abs(nn[:, :1]) * 4), np.round(nn[:, 1:] * 4)], 1).astype(int); _, first, inv = np.unique(K, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); val = np.ones(len(first))
        for j, q in enumerate(first):
            v = Vector(nn[q]); o = Vector(p[q]) + v * .006; r = Vector((0, 0, 1)).rotation_difference(v); s = 0.0
            for d in D:
                hit = tree.ray_cast(o, r @ Vector(d), reach)
                if hit[0] is not None: s += 1 - (hit[3] / reach) ** .8 * .85
            val[j] = max(floor, 1 - .95 * s / rays)
        m.p, m.n, m.c, m.u, m.i, m.k = [p], [nn], [c * val[inv][:, None]], [u], [t], len(p)

SCALE = 1 / 8000
def write(path, nodes):
    """nodes: {name: ({material: Mesh}, (x, y, z), quaternion or None)} -> a small binary glTF: shorts for normals, bytes for colours."""
    out = bytearray(); views, accs, mats, meshes, tree = [], [], [], [], []
    def put(x, comp, kind, norm=False, stride=0, target=34962, box=False):
        while len(out) % 4: out.append(0)
        v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': x.nbytes, 'target': target}
        if stride: v['byteStride'] = stride
        views.append(v); out.extend(x.tobytes()); a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(x), 'type': kind}
        if norm: a['normalized'] = True
        if box: a['min'], a['max'] = x[:, :3].min(0).tolist(), x[:, :3].max(0).tolist()
        accs.append(a); return len(accs) - 1
    tot = {}
    for name, (parts, at, rot) in nodes.items():
        prim = []; far = max([float(np.abs(m.arrays()[0]).max()) for m in parts.values() if m.p] or [0]); scale = SCALE if far < 32000 * SCALE else far / 32000 # a bus is longer than shorts of an eighth of a millimetre reach
        for mat, m in parts.items():
            if not m.p: continue
            p, n, c, u, t = m.arrays(); fine = mat == 'paint'; p = np.concatenate([np.round(p / scale), np.zeros((len(p), 1))], 1).astype(np.int16); n = np.concatenate([np.round(np.clip(n, -1, 1) * (32767 if fine else 127)), np.zeros((len(n), 1))], 1).astype(np.int16 if fine else np.int8); c = np.concatenate([np.round(np.clip(c, 0, 1) ** (1 / 2.2) * 255), np.full((len(c), 1), 255)], 1).astype(np.uint8); card = mat == 'card'; u = u.astype(np.float32) if card else np.stack([np.round(u[:, 0]), np.round(np.clip(u[:, 1], 0, 1) * 250)], 1).astype(np.uint8); u = u if card else np.concatenate([u, np.zeros_like(u)], 1); R = np.concatenate([p.astype(np.int64), n // (64 if fine else 1), c // 2, np.round(u.astype(float) * 1e4).astype(np.int64)], 1); _, first, inv = np.unique(R, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); p, n, c, u, t = p[first], n[first], c[first], u[first], inv[t]; t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; tot[name + '.' + mat] = len(t)
            if mat not in mats: mats.append(mat)
            short = len(p) < 65535; A = {'POSITION': put(p, 5122, 'VEC3', stride=8, box=True), 'NORMAL': put(n, 5122 if fine else 5120, 'VEC3', True, 8 if fine else 4), 'COLOR_0': put(c, 5121, 'VEC4', True), 'TEXCOORD_0': put(u, 5126, 'VEC2') if card else put(u, 5121, 'VEC2', stride=4)}; prim.append({'attributes': A, 'indices': put(t.reshape(-1, 1).astype(np.uint16 if short else np.uint32), 5123 if short else 5125, 'SCALAR', target=34963), 'material': mats.index(mat)})
        meshes.append({'name': name, 'primitives': prim}); q = {'name': name, 'mesh': len(meshes) - 1, 'translation': [float(v) for v in at], 'scale': [scale] * 3}
        if rot is not None: q['rotation'] = [float(v) for v in rot]
        tree.append(q)
    while len(out) % 4: out.append(0)
    g = {'asset': {'version': '2.0', 'generator': 'tools/istanbul-drive'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': list(range(len(tree)))}], 'nodes': tree, 'meshes': meshes, 'materials': [{'name': m} for m in mats], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(out)}]}; j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(out)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(out), 0x004E4942) + bytes(out)); return tot
def glb(path, nodes):
    """nodes: {name: {attribute: one row per corner of each triangle}} -> a small binary glTF for figures with bones; returns its size."""
    out = bytearray(); views, accs, meshes, tree = [], [], [], []
    def put(x, comp, kind, norm=False, target=34962, box=False):
        while len(out) % 4: out.append(0)
        views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': x.nbytes, 'target': target, **({'byteStride': x.nbytes // len(x)} if target == 34962 else {})}); out.extend(x.tobytes()); accs.append({'bufferView': len(views) - 1, 'componentType': comp, 'count': len(x), 'type': kind, **({'normalized': True} if norm else {}), **({'min': x[:, :3].min(0).tolist(), 'max': x[:, :3].max(0).tolist()} if box else {})}); return len(accs) - 1
    pad = lambda x: np.concatenate([x, np.zeros((len(x), 1), x.dtype)], 1)
    for name, a in nodes.items():
        c = np.zeros((len(a['POSITION']), 4), np.uint8); c[:, :3] = np.asarray(a['COLOR_0'])[:, None] if np.ndim(a['COLOR_0']) == 1 else a['COLOR_0']; c[:, 3] = 255
        cols = [pad(np.round(a['POSITION'] / SCALE).astype(np.int16)), pad(np.round(np.clip(a['NORMAL'], -1, 1) * 127).astype(np.int8)), np.round(np.clip(a['TEXCOORD_0'], 0, 1) * 65535).astype(np.uint16), a['JOINTS_0'].astype(np.uint8), a['WEIGHTS_0'].astype(np.uint8), c] + ([pad(np.round(a['_FIST'] / SCALE).astype(np.int16))] if '_FIST' in a else []); _, first, inv = np.unique(np.concatenate([x.astype(np.int64) for x in cols], 1), axis=0, return_index=True, return_inverse=True); t = inv.reshape(-1, 3); t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]; seen = {}; order = [seen.setdefault(int(i), len(seen)) for i in t.reshape(-1)]; keep = first[list(seen)]; p, n, u, j, w, c, *g = (x[keep] for x in cols)
        meshes.append({'name': name, 'primitives': [{'attributes': {'POSITION': put(p, 5122, 'VEC3', box=True), 'NORMAL': put(n, 5120, 'VEC3', True), 'TEXCOORD_0': put(u, 5123, 'VEC2', True), 'JOINTS_0': put(j, 5121, 'VEC4'), 'WEIGHTS_0': put(w, 5121, 'VEC4', True), 'COLOR_0': put(c, 5121, 'VEC4', True), **({'_FIST': put(g[0], 5122, 'VEC3')} if g else {})}, 'indices': put(np.array(order, np.uint16).reshape(-1, 1), 5123, 'SCALAR', target=34963), 'material': 0}]}); tree.append({'name': name, 'mesh': len(meshes) - 1, 'scale': [SCALE] * 3})
    while len(out) % 4: out.append(0)
    g = {'asset': {'version': '2.0', 'generator': 'tools/istanbul-drive'}, 'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'], 'scene': 0, 'scenes': [{'nodes': list(range(len(tree)))}], 'nodes': tree, 'meshes': meshes, 'materials': [{'name': 'folk'}], 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(out)}]}; j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); data = struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(out)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(out), 0x004E4942) + bytes(out); open(path, 'wb').write(data); return len(data)
