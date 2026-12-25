"""Istanbul Drive's venues, the workbench: boxes, turned and bent things, cloth, each face with its place on a sheet of venue.webp.

Metres; x along the shop's front (to the right for who looks at it from the street), y up, z out towards the street, the
front's plane at z = 0. A face knows its sheet (V), which colour of the venue's own dresses it (slot), its tint and how it glows.
"""
import math
import numpy as np
from mathutils.geometry import tessellate_polygon

SHEETS = ['plain', 'oak', 'walnut', 'chevron', 'calacatta', 'verde', 'nero', 'terrazzo', 'travertine', 'linen', 'velvet', 'cane', 'zellige', 'fluted', 'brushed', 'leaves', 'folds', 'knit', 'twill', 'cement', 'deck', 'stone', 'menu', 'rug', 'art']
SPAN = [2, 1.6, 1.6, 1.8, 2.4, 2.4, 2.4, 1.6, 2.4, .32, .6, .20, .8, .96, .5, .8, 1, .2, .12, 3, 1.2, 1.8, 1, 1, 1]
V = {n: i for i, n in enumerate(SHEETS)}
CLAD, FLOOR = 254, 253                       # a venue's own sheet for its front and for its floor
OWN, ACC, MET, JOI, FAC, WAL = range(6)      # slots: own colour, accent (cloth), metal, joinery, front, inner walls
WHITE = (1, 1, 1)
span = lambda s: SPAN[s] if s < len(SPAN) else 1.0
sheet = lambda s: V[s] if isinstance(s, str) else s
unit = lambda v: np.asarray(v, float) / max(np.linalg.norm(v), 1e-9)
def ry(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])

class M:
    """A mesh in the making: chunks of corners that are smooth among themselves."""
    def __init__(self): self.q = []; self.lamps = []; self.feet = []
    def add(self, v, f, uv, s, col=WHITE, slot=OWN, glow=0, crease=42):
        """v (n, 3), f triangles or quads (-1 fills), uv per corner in metres."""
        v = np.asarray(v, float).reshape(-1, 3); f = np.asarray(f, int); uv = np.asarray(uv, float); s = sheet(s)
        if f.shape[1] == 4: a = f[:, 3] >= 0; t = np.concatenate([f[:, [0, 1, 2]], f[a][:, [0, 2, 3]]]); u = np.concatenate([uv[:, [0, 1, 2]], uv[a][:, [0, 2, 3]]]); src = np.concatenate([np.arange(len(f)), np.nonzero(a)[0]])
        else: t, u, src = f, uv, np.arange(len(f))
        c = np.asarray(col, float); c = c[src] if c.ndim == 3 else np.repeat(np.broadcast_to(c, (len(f), 3))[src][:, None], 3, 1) # a colour for all, for each face, or for each corner
        g = np.broadcast_to(np.asarray(glow), (len(f),))[src]; P = v[t]; keep = np.linalg.norm(np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]), axis=1) > 1e-10
        self.q.append(dict(P=P[keep], uv=u[keep] / span(s), s=s, col=c[keep], slot=slot, glow=g[keep], crease=crease)); return self
    def join(self, o, at=(0, 0, 0), yaw=0.0, k=1.0, tilt=None):
        """Another mesh put into this one."""
        R = ry(yaw) @ (tilt if tilt is not None else np.eye(3)); K = np.asarray(k, float) * np.ones(3)
        for c in o.q: d = dict(c); d['P'] = (c['P'] * K) @ R.T + at; self.q.append(d)
        for x, y, z, w, r in o.lamps: p = R @ (np.array([x, y, z]) * K) + at; self.lamps.append((*p, w, r))
        for x0, z0, x1, z1, h in o.feet:
            c = np.array([[x, 0, z] for x in (x0, x1) for z in (z0, z1)]) * K @ R.T + at; self.feet.append((c[:, 0].min(), c[:, 2].min(), c[:, 0].max(), c[:, 2].max(), h + at[1]))
        return self
    def lamp(self, x, y, z, w=1.0, r=.05): self.lamps.append((x, y, z, w, r)); return self
    def foot(self, x0, z0, x1, z1, h=1.0): self.feet.append((x0, z0, x1, z1, h)); return self
    # ---------------------------------------------------------------- shapes
    def box(self, c, size, s, col=WHITE, slot=OWN, turn=False, bevel=0.0, glow=0, yaw=0.0, tilt=None, off=None, faces='xXyYzZ'):
        """Middle and size; turn: the sheet lies on its side; bevel: a soft edge that catches the light."""
        c, h = np.asarray(c, float), np.asarray(size, float) / 2; b = min(bevel, h.min() * .9); V_, F, U = [], [], []; R = ry(yaw) @ (tilt if tilt is not None else np.eye(3)); o = np.array([(c @ [.37, .71, .13]) % 1, (c @ [.91, .23, .57]) % 1]) if off is None else np.asarray(off)
        def quad(p, ax):
            i = len(V_); p = np.asarray(p, float); n = np.cross(p[1] - p[0], p[2] - p[0])
            if n @ (p.mean(0)) < 0: p = p[::-1]
            a, e = [(2, 1), (0, 2), (0, 1)][ax]; uv = np.stack([p[:, a], p[:, e]], 1); uv = uv[:, ::-1] if turn else uv; V_.extend(p); F.append([i, i + 1, i + 2, i + 3 if len(p) == 4 else -1]); uv = uv + o; U.append(np.concatenate([uv, uv[-1:]]) if len(p) == 3 else uv)
        for ax in range(3):
            u, w = [(1, 2), (0, 2), (0, 1)][ax]
            for sg in (1, -1):
                if ('xyz' if sg < 0 else 'XYZ')[ax] not in faces: continue
                q = np.zeros((4, 3)); q[:, ax] = sg * h[ax]; q[:, u] = np.array([-1, 1, 1, -1]) * (h[u] - b); q[:, w] = np.array([-1, -1, 1, 1]) * (h[w] - b); quad(q, ax)
        if b > 0:
            for ax in range(3):
                u, w = [(1, 2), (0, 2), (0, 1)][ax]
                for a in (1, -1):
                    for e in (1, -1): q = np.zeros((4, 3)); q[:, ax] = np.array([-1, 1, 1, -1]) * (h[ax] - b); q[:, u] = a * np.array([h[u], h[u], h[u] - b, h[u] - b]); q[:, w] = e * np.array([h[w] - b, h[w] - b, h[w], h[w]]); quad(q, w)
            for a in (1, -1):
                for e in (1, -1):
                    for g in (1, -1): d = np.array([a, e, g]); quad([d * [h[0], h[1] - b, h[2] - b], d * [h[0] - b, h[1], h[2] - b], d * [h[0] - b, h[1] - b, h[2]]], 1)
        return self.add(np.asarray(V_) @ R.T + c, F, np.asarray(U), s, col, slot, glow, 30 if b == 0 else 58)
    def pad(self, c, size, r, s, col=WHITE, slot=OWN, yaw=0.0, tilt=None, puff=.0):
        """A cushion: every edge round."""
        w, h, d = size; R = ry(yaw) @ (tilt if tilt is not None else np.eye(3)); r = min(r, h * .5, w * .45, d * .45); G = []
        for a, y in ((1, -h / 2), (.30, -h / 2 + r * .30), (0, -h / 2 + r), (0, h / 2 - r), (.30, h / 2 - r * .30), (1, h / 2)): o = pill(w - 2 * r * a, d - 2 * r * a, max(r * (1.05 - a), .004), 4); G.append(np.stack([o[:, 0], np.full(len(o), y), o[:, 1]], 1) @ R.T + c)
        G.append((np.array(G[-1]) - np.array(G[-1]).mean(0)) * .02 + np.array(G[-1]).mean(0) + R @ np.array([0, puff, 0])); return self.grid(G, s, col, slot, loop=True, crease=85)
    def slab(self, x0, x1, y0, y1, z0, z1, s, col=WHITE, **k): return self.box(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (x1 - x0, y1 - y0, z1 - z0), s, col, **k)
    def sheet(self, o, u, v, s, nu=1, nv=1, col=WHITE, slot=OWN, glow=0, uv=None, both=False):
        """A flat piece from o along u and v, cut nu by nv; its front where u x v points."""
        o, u, v = (np.asarray(q, float) for q in (o, u, v)); L, W = np.linalg.norm(u), np.linalg.norm(v); G = np.array([[o + u * i / nu + v * j / nv for i in range(nu + 1)] for j in range(nv + 1)]).reshape(-1, 3); T = np.array([[(L * i / nu, W * j / nv) if uv is None else (uv[0] + (uv[2] - uv[0]) * i / nu, uv[1] + (uv[3] - uv[1]) * j / nv) for i in range(nu + 1)] for j in range(nv + 1)]).reshape(-1, 2)
        F = np.array([[j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i] for j in range(nv) for i in range(nu)]); self.add(G, F, T[F] * (1 if uv is None else span(sheet(s))), s, col, slot, glow)
        if both: self.add(G, F[:, ::-1], T[F[:, ::-1]] * (1 if uv is None else span(sheet(s))), s, col, slot, glow)
        return self
    def grid(self, G, s, col=WHITE, slot=OWN, loop=False, close=False, glow=0, flip=None, turn=False, crease=60, both=False, colour=None):
        """A skin over rows of points, its front where along-the-row x from-row-to-row points; loop: rows are rings, their outside is out."""
        G = np.asarray(G, float); R, C = G.shape[:2]; ring = np.concatenate([G, G[:, :1]], 1) if loop else G; du = np.concatenate([np.zeros((R, 1)), np.cumsum(np.linalg.norm(np.diff(ring, axis=1), axis=2), 1)], 1); dv = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1))]); n = C if loop else C - 1; F, U, K = [], [], []; du = np.broadcast_to(du.mean(0), du.shape)
        for r in range(R - 1):
            for k in range(n): F.append([r * C + k, r * C + (k + 1) % C, (r + 1) * C + (k + 1) % C, (r + 1) * C + k]); U.append([(du[r, k], dv[r]), (du[r, k + 1], dv[r]), (du[r + 1, k + 1], dv[r + 1]), (du[r + 1, k], dv[r + 1])]); K.append(colour((r + .5) / (R - 1), (k + .5) / n) if colour else col)
        P, F, U = G.reshape(-1, 3), np.array(F), np.array(U)
        if flip is None and loop: m = G.mean(1); q = P[F]; nn = np.cross(q[:, 1] - q[:, 0], q[:, 3] - q[:, 0]); nn = np.where(np.linalg.norm(nn, axis=1, keepdims=True) < 1e-12, np.cross(q[:, 2] - q[:, 1], q[:, 3] - q[:, 1]), nn); d = q.mean(1) - np.repeat((m[:-1] + m[1:]) / 2, n, 0); flip = (nn * d).sum() < 0
        if flip: F, U = F[:, ::-1], U[:, ::-1]
        if turn: U = U[..., ::-1]
        self.add(P, F, U, s, np.array(K), slot, glow, crease)
        if both: self.add(P, F[:, ::-1], U[:, ::-1], s, np.array(K), slot, glow, crease)
        if close and loop:
            for r, e in ((0, 1), (R - 1, -1)):
                q = G[r]; m = q.mean(0); nxt = G[min(1, R - 1) if r == 0 else R - 2].mean(0); f = [[C, k, (k + 1) % C] for k in range(C)]; p = np.concatenate([q, m[None]]); nrm = np.cross(q[0] - m, q[1] - m); f = [x[::-1] for x in f] if nrm @ (m - nxt) < 0 else f; ax = np.argmax(np.abs(nrm)); w = [(2, 1), (0, 2), (0, 1)][ax]; self.add(p, f, np.array([[p[i][list(w)] for i in x] for x in f]), s, colour(0 if r == 0 else 1, .5) if colour else col, slot, glow)
        return self
    def turn(self, prof, at=(0, 0, 0), s='plain', col=WHITE, slot=OWN, seg=20, glow=0, axis=None, arc=(0, math.tau), colour=None, crease=38, squash=(1, 1)):
        """A turned thing: rows of (radius, height) from the bottom."""
        whole = abs(arc[1] - arc[0] - math.tau) < 1e-6; t = arc[0] + (arc[1] - arc[0]) * np.arange(seg) / (seg if whole else seg - 1); G = np.array([[(max(r, 1e-5) * math.cos(a) * squash[0], h, max(r, 1e-5) * math.sin(a) * squash[1]) for a in t] for r, h in prof])
        if axis is not None: a = unit(axis); b = unit(np.cross(a, [0, 0, 1] if abs(a[2]) < .9 else [1, 0, 0])); c = np.cross(b, a); G = G @ np.stack([b, a, c])
        G = G + np.asarray(at, float); return self.grid(G, s, col, slot, whole, False, glow, None if whole else False, crease=crease, colour=colour)
    def tube(self, pts, r, s='plain', col=WHITE, slot=OWN, seg=8, smooth=0, glow=0, cap=True, flat=1.0, up=(0, 1, 0)):
        """A bar bent along points (x, y, z[, size])."""
        Q = np.array([[*p[:3], p[3] if len(p) > 3 else 1.0] for p in pts], float); Q = bend(Q, smooth) if smooth else Q; G = []; a = None
        for i, q in enumerate(Q):
            d = unit(Q[min(i + 1, len(Q) - 1), :3] - Q[max(i - 1, 0), :3])
            if a is None: a = np.cross(d, up); a = np.cross(d, [1, 0, 0]) if np.linalg.norm(a) < 1e-3 else a
            a = unit(a - d * (a @ d)); b = np.cross(a, d); t = math.tau * np.arange(seg) / seg; G.append(q[:3] + (np.outer(np.cos(t), a) + np.outer(np.sin(t) * flat, b)) * r * q[3])
        return self.grid(G, s, col, slot, True, cap, glow, crease=50)
    def cut(self, outline, y0, y1, s, col=WHITE, slot=OWN, at=(0, 0, 0), plane='xz', glow=0, bevel=0.0, turn=False, crease=30, top=True, bottom=True):
        """An outline drawn up: 'xz' lies on the floor and grows in y, 'xy' stands and grows in z, 'zy' grows in x."""
        O = np.asarray(outline, float); O = O if area(O) > 0 else O[::-1]; n = len(O); tri = [list(t) for t in tessellate_polygon([[(x, y, 0) for x, y in O]])]; put = {'xz': lambda p, h: np.stack([p[:, 0], np.full(len(p), h), -p[:, 1]], 1), 'xy': lambda p, h: np.stack([p[:, 0], p[:, 1], np.full(len(p), h)], 1), 'zy': lambda p, h: np.stack([np.full(len(p), h), p[:, 1], -p[:, 0]], 1)}[plane]
        if plane in ('xz', 'zy'): O = O * [1, 1]
        T = np.array(tri); q = O[T]; w = (q[:, 1, 0] - q[:, 0, 0]) * (q[:, 2, 1] - q[:, 0, 1]) - (q[:, 1, 1] - q[:, 0, 1]) * (q[:, 2, 0] - q[:, 0, 0]); T[w < 0] = T[w < 0][:, ::-1]; I = inset(O, bevel) if bevel else O; uv = (lambda a: a[..., ::-1]) if turn else (lambda a: a); d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(O, -1, 0) - O, axis=1))]); at = np.asarray(at, float)
        if top: self.add(put(I, y1) + at, T, uv(I[T]), s, col, slot, glow)
        if bottom: self.add(put(O, y0) + at, T[:, ::-1], uv(O[T[:, ::-1]]), s, col, slot, glow)
        rows = [put(O, y0), put(O, y1 - bevel)] + ([put(I, y1)] if bevel else []); hh = [y0, y1 - bevel, y1]; P = np.concatenate(rows) + at; F, U = [], []
        for r in range(len(rows) - 1):
            for k in range(n): j = (k + 1) % n; F.append([r * n + k, r * n + j, (r + 1) * n + j, (r + 1) * n + k]); U.append([(d[k], hh[r]), (d[k + 1], hh[r]), (d[k + 1], hh[r + 1]), (d[k], hh[r + 1])])
        return self.add(P, F, uv(np.array(U)), s, col, slot, glow, crease)
    def ball(self, c, r, s='plain', col=WHITE, slot=OWN, seg=16, rings=10, glow=0, k=(1, 1, 1)): return self.turn([(math.sin(math.pi * i / rings) * r, -math.cos(math.pi * i / rings) * r * k[1]) for i in range(rings + 1)], c, s, col, slot, seg, glow, squash=(k[0], k[2]), crease=80)

def area(O): x, y = O[:, 0], O[:, 1]; return float((x * np.roll(y, -1) - np.roll(x, -1) * y).sum() / 2)
def inset(O, d):
    n = len(O); out = []
    for i in range(n): a, b, c = O[i - 1], O[i], O[(i + 1) % n]; u, v = unit(b - a), unit(c - b); m = np.array([-u[1], u[0]]) + np.array([-v[1], v[0]]); m = m / max(np.linalg.norm(m), 1e-6); k = d / max(m @ np.array([-u[1], u[0]]), .35); out.append(b + m * k)
    return np.array(out)
def bend(Q, n):
    """A smooth curve through the points, n steps between two."""
    out = []; m = len(Q)
    for i in range(m - 1):
        a, b, c, d = Q[max(i - 1, 0)], Q[i], Q[i + 1], Q[min(i + 2, m - 1)]
        for k in range(n): t = k / n; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return np.array(out + [Q[-1]])
def pill(w, d, r, n=5):
    """A rectangle w by d with round corners."""
    out = []
    for i, (sx, sz) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for k in range(n): a = math.pi / 2 * (i + k / (n - 1)); out.append((sx * (w / 2 - r) + r * math.cos(a), sz * (d / 2 - r) + r * math.sin(a)))
    return np.array(out)

def finish(m):
    """All corners of a mesh with their normals; corners that say the same become one."""
    out = []
    for c in m.q:
        P = c['P']; k = len(P)
        if not k: continue
        e = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); n = e / np.maximum(np.linalg.norm(e, axis=1, keepdims=True), 1e-12); X = P.reshape(-1, 3); _, w = np.unique(np.round(X * 5000).astype(np.int64), axis=0, return_inverse=True); w = w.reshape(-1); face = np.repeat(np.arange(k), 3); order = np.argsort(w, kind='stable'); start = np.concatenate([[0], np.nonzero(np.diff(w[order]))[0] + 1, [len(order)]]); N = np.zeros((k * 3, 3)); lim = math.cos(math.radians(c['crease']))
        ang = np.stack([np.arccos(np.clip(np.einsum('ij,ij->i', *(lambda a, b: (a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-12), b / np.maximum(np.linalg.norm(b, axis=1, keepdims=True), 1e-12)))(P[:, (i + 1) % 3] - P[:, i], P[:, (i + 2) % 3] - P[:, i])), -1, 1)) for i in range(3)], 1).reshape(-1)
        for a, b in zip(start[:-1], start[1:]):
            i = order[a:b]; q = n[face[i]]; near = (q @ q.T) > lim; s = near @ (q * ang[i][:, None]); N[i] = s
        N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); out.append((X, N, c['uv'].reshape(-1, 2), c['col'].reshape(-1, 3), np.full(k * 3, c['slot']), np.full(k * 3, c['s']), np.repeat(c['glow'], 3)))
    X, N, U, C, S, L, G = (np.concatenate(z) for z in zip(*out)); key = np.concatenate([np.round(X * 4000), np.round(N * 60), np.round(U * 256), np.round(C * 255), S[:, None], L[:, None], G[:, None]], 1).astype(np.int64); _, first, back = np.unique(key, axis=0, return_index=True, return_inverse=True); back = back.reshape(-1); rank = np.argsort(np.argsort(first)); keep = np.sort(first); return dict(p=X[keep], n=N[keep], uv=U[keep], c=C[keep], slot=S[keep], s=L[keep], glow=G[keep], i=rank[back].reshape(-1, 3))
