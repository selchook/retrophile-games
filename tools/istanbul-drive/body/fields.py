"""Istanbul Drive's car bodies, the drawing board. A body is a field: a function of points (x to the driver's left, y up,
z ahead; metres, the origin on the ground between the axles) that is negative inside. The field is turned into a fine mesh of
its left half, cut along lines drawn in side, front or top view (windows, lamps, gaps between panels), and every piece is
thinned by itself, so the lines stay sharp and the highlights run smooth over them."""
import math
import bpy, bmesh
import numpy as np

def smin(a, b, k): h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ramp(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

class Line:
    """A smooth curve through points (t, value) that never overshoots (monotone cubic); flat beyond its ends."""
    def __init__(s, pts):
        P = np.asarray(sorted(pts), float); s.t, s.y = P[:, 0], P[:, 1]; h = np.diff(s.t); d = np.diff(s.y) / h; m = np.zeros(len(s.t))
        if len(d) > 1:
            w1 = 2 * h[1:] + h[:-1]; w2 = h[1:] + 2 * h[:-1]; ok = d[:-1] * d[1:] > 0; q = np.where(ok, (w1 + w2) / (w1 / np.where(ok, d[:-1], 1) + w2 / np.where(ok, d[1:], 1)), 0); m[1:-1] = q
        m[0], m[-1] = d[0], d[-1]; s.h, s.m = h, m
    def __call__(s, t):
        t = np.clip(t, s.t[0], s.t[-1]); i = np.clip(np.searchsorted(s.t, t, 'right') - 1, 0, len(s.h) - 1); h = s.h[i]; u = (t - s.t[i]) / h
        return (1 + 2 * u) * (1 - u) ** 2 * s.y[i] + u * (1 - u) ** 2 * h * s.m[i] + u * u * (3 - 2 * u) * s.y[i + 1] + u * u * (u - 1) * h * s.m[i + 1]

def poly(pts, r=0.0):
    """Distance to a closed outline in the plane, negative inside; r rounds its corners."""
    P = np.asarray(pts, float)
    if r: P = inset(P, r)
    def f(a, b):
        q = np.stack([a, b], -1); d = np.full(len(q), 1e9); odd = np.zeros(len(q), bool)
        for i in range(len(P)):
            u, v = P[i - 1], P[i]; e = v - u; w = q - u; t = np.clip((w @ e) / max(e @ e, 1e-12), 0, 1); d = np.minimum(d, np.linalg.norm(w - t[:, None] * e, axis=1)); c = (u[1] > q[:, 1]) != (v[1] > q[:, 1]); x = u[0] + (q[:, 1] - u[1]) / (v[1] - u[1] if v[1] != u[1] else 1) * (v[0] - u[0]); odd ^= c & (q[:, 0] < x)
        return np.where(odd, -d, d) - r
    return f
def inset(P, r):
    a = 0.5 * sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(len(P))); s = 1 if a > 0 else -1; out = []
    for i in range(len(P)):
        a, b, c = P[i - 1], P[i], P[(i + 1) % len(P)]; u = (b - a) / np.linalg.norm(b - a); v = (c - b) / np.linalg.norm(c - b); n = np.array([-u[1], u[0]]) * s; m = np.array([-v[1], v[0]]) * s; k = 1 + n @ m; out.append(b + (n + m) / max(k, 0.3) * r)
    return np.array(out)
def roundline(pts, r=0.0, step=.35):
    """The outline that poly(pts, r) draws, as a closed line (the first point is not repeated)."""
    P = np.asarray(pts, float)
    if not r: return P
    Q = inset(P, r); a = 0.5 * sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(len(P))); s = 1 if a > 0 else -1; out = []
    for i in range(len(P)):
        u, v = P[i] - P[i - 1], P[(i + 1) % len(P)] - P[i]; t0 = math.atan2(-u[0] * s, u[1] * s); t1 = math.atan2(-v[0] * s, v[1] * s); d = (t1 - t0 + math.pi) % (2 * math.pi) - math.pi
        if d * s <= 0: out.append(P[i]); continue
        n = max(1, int(math.ceil(abs(d) / step))); out += [Q[i] + r * np.array([math.cos(t0 + d * k / n), math.sin(t0 + d * k / n)]) for k in range(n + 1)]
    return np.array(out)
def reach(H, V):
    """Distance of points to an open line in space, exact close by (far points: at least .1)."""
    d = np.full(len(V), .1); lo, hi = H.min(0) - .1, H.max(0) + .1; I = np.nonzero(((V > lo) & (V < hi)).all(1))[0]
    if not len(I): return d
    q = V[I]; m = np.full(len(I), .1)
    for u, v in zip(H[:-1], H[1:]): e = v - u; w = q - u; t = np.clip((w @ e) / max(e @ e, 1e-12), 0, 1); m = np.minimum(m, np.linalg.norm(w - t[:, None] * e, axis=1))
    d[I] = m; return d
def sided(H, V, u):
    """reach with a sign: which side of the line a point lies on in the view with the axes u."""
    d = np.full(len(V), .1); lo, hi = H.min(0) - .1, H.max(0) + .1; I = np.nonzero(((V > lo) & (V < hi)).all(1))[0]
    if not len(I): return d
    q = V[I]; m = np.full(len(I), .1); s = np.ones(len(I)); a, b = u
    for p, v in zip(H[:-1], H[1:]): e = v - p; w = q - p; t = np.clip((w @ e) / max(e @ e, 1e-12), 0, 1); r = np.linalg.norm(w - t[:, None] * e, axis=1); n = r < m; m = np.where(n, r, m); s = np.where(n, np.where(e[a] * w[:, b] - e[b] * w[:, a] < 0, -1, 1), s)
    d[I] = m * s; return d
def path(pts):
    """Distance to an open line in the plane."""
    P = np.asarray(pts, float)
    def f(a, b):
        q = np.stack([a, b], -1); d = np.full(len(q), 1e9)
        for u, v in zip(P[:-1], P[1:]): e = v - u; w = q - u; t = np.clip((w @ e) / max(e @ e, 1e-12), 0, 1); d = np.minimum(d, np.linalg.norm(w - t[:, None] * e, axis=1))
        return d
    f.pts = P; return f
def bend(pts, n=8):
    """A line through points as a finer smooth one."""
    P = np.asarray(pts, float); out = []
    for i in range(len(P) - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, len(P) - 1)]
        for k in range(n): t = k / n; out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-1]); return np.array(out)

def grad(f, p, e=1.5e-3):
    E = np.eye(3) * e; return np.stack([f(p + E[i]) - f(p - E[i]) for i in range(3)], 1) / (2 * e)
def pull(f, V, times=2, most=0.03):
    for _ in range(times): g = grad(f, V); s = (f(V) / np.maximum((g * g).sum(1), 0.05))[:, None] * g; l = np.linalg.norm(s, axis=1, keepdims=True); V = V - s * np.minimum(1, most / np.maximum(l, 1e-9))
    return V

def skin(f, lo, hi, vox):
    """Surface nets of a field over x >= 0, as triangles on the surface; the seam lies on x = 0."""
    lo = np.array([-vox * 1.5, lo[1], lo[2]]); hi = np.asarray(hi, float); n = np.ceil((hi - lo) / vox).astype(int) + 1; ax = [lo[i] + vox * np.arange(n[i]) for i in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); Q = P.copy(); Q[:, 0] = np.abs(Q[:, 0]); D = np.concatenate([f(q) for q in np.array_split(Q, max(1, len(Q) // 150000))]).reshape(n)
    acc = np.zeros((*(n - 1), 3)); cnt = np.zeros(n - 1); S = D < 0
    for a in range(3):
        o = [i for i in range(3) if i != a]
        for u in (0, 1):
            for v in (0, 1):
                s0 = [None] * 3; s1 = [None] * 3; s0[a], s1[a] = slice(0, n[a] - 1), slice(1, n[a])
                for i, k in zip(o, (u, v)): s0[i] = s1[i] = slice(k, n[i] - 1 + k)
                d0, d1 = D[tuple(s0)], D[tuple(s1)]; x = (d0 < 0) != (d1 < 0); t = np.where(x, d0 / np.where(x, d0 - d1, 1), 0); acc[..., a] += t * x; cnt += x
                for i, k in zip(o, (u, v)): acc[..., i] += k * x
    on = cnt > 0; idx = -np.ones(n - 1, int); idx[on] = np.arange(on.sum()); V = lo + (np.argwhere(on) + acc[on] / cnt[on][:, None]) * vox; F = []
    for a in range(3):
        o = [(a + 1) % 3, (a + 2) % 3]; s0 = [slice(1, n[i] - 1) for i in range(3)]; s1 = list(s0); s0[a], s1[a] = slice(0, n[a] - 1), slice(1, n[a]); A, B = S[tuple(s0)], S[tuple(s1)]; e = np.argwhere(A != B)
        if not len(e): continue
        ins = A[tuple(e.T)]; g = e + np.array([0 if i == a else 1 for i in range(3)]); q = []
        for u, v in ((-1, -1), (0, -1), (0, 0), (-1, 0)): c = g.copy(); c[:, o[0]] += u; c[:, o[1]] += v; q.append(idx[tuple(c.T)])
        K = np.stack(q, 1); F.append(np.where(ins[:, None], K, K[:, ::-1]))
    F = np.concatenate(F); V = pull(lambda p: f(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)), V, 4); T = np.concatenate([F[:, [0, 1, 2]], F[:, [0, 2, 3]]]); return clean(*cut(V, T, V[:, 0])[1])

def cut(V, T, g):
    """Splits triangles along g = 0: returns (the part where g < 0, the part where g > 0), each as (V, T)."""
    g = np.where(np.abs(g) < 1e-7, 1e-7, g); s = g > 0; k = s[T].sum(1); lo, hi = [T[k == 0]], [T[k == 3]]; M = T[(k == 1) | (k == 2)]; W = V
    if len(M):
        one = (s[M].sum(1) == 1); sm = s[M]; odd = np.where(one, np.argmax(sm, 1), np.argmin(sm, 1)); r = np.arange(len(M)); a, b, c = M[r, odd], M[r, (odd + 1) % 3], M[r, (odd + 2) % 3]
        E = np.concatenate([np.stack([a, b], 1), np.stack([a, c], 1)]); Es = np.sort(E, 1); u, inv = np.unique(Es, axis=0, return_inverse=True); inv = inv.reshape(-1); t = (g[u[:, 0]] / (g[u[:, 0]] - g[u[:, 1]]))[:, None]; N = V[u[:, 0]] * (1 - t) + V[u[:, 1]] * t; W = np.concatenate([V, N]); ab, ac = len(V) + inv[:len(M)], len(V) + inv[len(M):]
        tip = np.stack([a, ab, ac], 1); q1 = np.stack([ab, b, c], 1); q2 = np.stack([ab, c, ac], 1); hi += [tip[one], q1[~one], q2[~one]]; lo += [tip[~one], q1[one], q2[one]]
    return (W, np.concatenate(lo)), (W, np.concatenate(hi))

def clean(V, T):
    """Welds what lies together, drops slivers and unused corners."""
    if not len(T): return V[:0], T
    K = np.round(V / 2e-4).astype(np.int64); _, first, inv = np.unique(K, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); V = V[first]; T = inv[T]; T = T[(T[:, 0] != T[:, 1]) & (T[:, 1] != T[:, 2]) & (T[:, 0] != T[:, 2])]; A = np.linalg.norm(np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]), axis=1); T = T[A > 1e-9]; u, i = np.unique(T, return_inverse=True); return V[u], i.reshape(-1, 3)

def rim(T):
    """The open edges of a piece, in the sense of their triangles."""
    E = np.concatenate([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]]); s = np.sort(E, 1); _, inv, c = np.unique(s, axis=0, return_inverse=True, return_counts=True); return E[c[inv.reshape(-1)] == 1]

def thin(V, T, keep, still=None):
    """Fewer triangles, the open edges kept (Blender's edge collapse)."""
    if keep >= len(T): return V, T
    me = bpy.data.meshes.new('t'); me.from_pydata(V.tolist(), [], T.tolist()); ob = bpy.data.objects.new('t', me); bpy.context.scene.collection.objects.link(ob); d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = keep / len(T); d.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); m = ob.evaluated_get(dg).to_mesh(); W = np.empty(len(m.vertices) * 3); m.vertices.foreach_get('co', W); m.calc_loop_triangles(); F = np.empty(len(m.loop_triangles) * 3, int); m.loop_triangles.foreach_get('vertices', F); ob.to_mesh_clear(); bpy.data.objects.remove(ob); bpy.data.meshes.remove(me); return W.reshape(-1, 3), F.reshape(-1, 3)
