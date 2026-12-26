"""The driver's door as a part of its own. The car is modelled in one piece; when it is done, its left front door is parted
from it along the gaps in the sheet metal and through the pillars: skin, window, mirror, lining and card. The door gets edges
and a latch, the hole a jamb with a rubber seal."""
import math
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from .fields import cut, path
from .shell import Mesh, side, CHROME, BLACK
from .bits import Bit

# how the line goes on over the window, from the front gap to the rear one; where it hangs, how high its latch is
TOPS = {
    'leylak': ([(.690, .972), (.575, 1.150), (.500, 1.255), (.440, 1.312), (.340, 1.342), (-.168, 1.345)], .74),
    'poyraz': ([(.975, .972), (.800, 1.070), (.550, 1.210), (.300, 1.298), (-.132, 1.340)], .72),
    'mehtap': ([(.930, 1.130), (.700, 1.300), (.470, 1.430), (.250, 1.485), (-.243, 1.515)], .84),
    'lodos': ([(.900, 1.145), (.660, 1.370), (.420, 1.555), (.220, 1.625), (-.155, 1.645)], .88),
    'kackar': ([(.770, 1.175), (.600, 1.520), (.500, 1.735), (.420, 1.765), (-.195, 1.765)], .92),
}
RUBBER = (.012, .012, .013)
def outline(name, sh):
    """The line round the door in the side view: front gap upwards, over the window, rear gap downwards."""
    front, rear = (np.asarray(sh.lines[i][1], float) for i in (0, 1)); return np.concatenate([front, np.array(TOPS[name][0]), rear[::-1]])
def pillars(name, sh):
    """The gap goes on through the pillars, on both sides of the car."""
    a, b = sh.lines[0][1][-1], sh.lines[1][1][-1]; sh.gap(side(path([tuple(a), *TOPS[name][0], tuple(b)]), .40), sh.lines[0][2])
def inside(P, z, y):
    c = np.zeros(len(z), bool)
    for (a, b), (u, v) in zip(P, np.roll(P, 1, 0)): c ^= ((b > y) != (v > y)) & (z < (u - a) * (y - b) / ((v - b) or 1e-12) + a)
    return c
def off(P, z, y):
    """Metres from the line, below 0 inside."""
    q = np.stack([z, y], 1); d = np.full(len(q), 1e9)
    for a, b in zip(P, np.roll(P, -1, 0)): e = b - a; t = np.clip(((q - a) @ e) / max(e @ e, 1e-12), 0, 1); d = np.minimum(d, np.linalg.norm(q - a - t[:, None] * e, axis=1))
    return np.where(inside(P, z, y), -d, d)
def lots(V, T):
    """Which corners hang together: a number for each."""
    K = np.round(V / 2e-4).astype(np.int64); _, inv = np.unique(K, axis=0, return_inverse=True); inv = inv.reshape(-1); l = np.arange(inv.max() + 1); E = inv[np.concatenate([T[:, :2], T[:, 1:]])]
    while True:
        m = np.minimum(l[E[:, 0]], l[E[:, 1]]); n = l.copy(); np.minimum.at(n, E[:, 0], m); np.minimum.at(n, E[:, 1], m); n = np.minimum(n, n[n]); n = n[n]
        if (n == l).all(): return l[inv]
        l = n
def split(mesh, P, f, belt, cabin):
    """A mesh in two: what stays and what goes with the door."""
    p, n, c, u, t = mesh.arrays(); t = t.astype(int); L = lots(p, t); Q = np.concatenate([p, n, c, u, L[:, None].astype(float)], 1); d = -f(p * (1, 1, 1)) if len(p) else p; far = off(P, p[:, 2], p[:, 1]); z1, top = P[:, 0].max(), P[:, 1].max(); kind = np.zeros(L.max() + 1, int) # 0 stays, 1 goes whole, 2 cut
    order = np.argsort(L, kind='stable'); at = np.searchsorted(L[order], np.arange(L.max() + 2))
    for k in np.unique(L):
        i = order[at[k]:at[k + 1]]; q = p[i]
        if q[:, 0].max() < .4: continue
        w = i[q[:, 0] > .3]; lo, hi = q.min(0), q.max(0)
        if not cabin and lo[0] > .5 and d[i].min() < -.012 and lo[2] > z1 - .50 and hi[2] < z1 + .22 and lo[1] > belt - .14 and hi[1] < belt + .42: kind[k] = 1; continue # the mirror
        if lo[0] > .4 and d[i].max() < .135 and (far[i] < .05).mean() >= .75 and hi[1] < top + .03 and lo[2] > P[:, 0].min() - .03: kind[k] = 1; continue
        if np.percentile(d[w], 95) < .062 or lo[0] > .4 and d[i].max() < .135: kind[k] = 2
    K = kind[L]; T1 = [t[K[t[:, 0]] == 1]]; T0 = [t[K[t[:, 0]] == 0]]; T = t[K[t[:, 0]] == 2]
    for a, b in zip(P, np.roll(P, -1, 0)):
        lo, hi = np.minimum(a, b) - 1e-4, np.maximum(a, b) + 1e-4; X = Q[T]; near = (X[:, :, 2].max(1) > lo[0]) & (X[:, :, 2].min(1) < hi[0]) & (X[:, :, 1].max(1) > lo[1]) & (X[:, :, 1].min(1) < hi[1]) & (X[:, :, 0].max(1) > .4); e = (b - a) / max(np.linalg.norm(b - a), 1e-9); g = (Q[:, 2] - a[0]) * e[1] - (Q[:, 1] - a[1]) * e[0]
        if near.any(): (W, A), (_, B) = cut(Q, T[near], g); T = np.concatenate([T[~near], A, B]); Q = W
    if len(T): m = Q[T][:, :, :3].mean(1); go = inside(P, m[:, 2], m[:, 1]) & (m[:, 0] > .4) & (-f(m) < .135); T0.append(T[~go]); T1.append(T[go])
    def back(T):
        o = Mesh(); T = np.concatenate(T)
        if len(T): i, T = np.unique(T, return_inverse=True); q = Q[i]; o.add(q[:, :3], q[:, 3:6] / np.maximum(np.linalg.norm(q[:, 3:6], axis=1, keepdims=True), 1e-9), q[:, 6:9], q[:, 9:11], T.reshape(-1, 3))
        return o
    return back(T0), back(T1)
def ribbon(m, rows, normals, cols, look):
    """A closed band through rows of points."""
    n, k = len(rows[0]), len(rows); V = np.concatenate(rows); N = np.concatenate(normals); C = np.concatenate([np.broadcast_to(np.asarray(c, float), (n, 3)) for c in cols]); i = np.arange(n); j = (i + 1) % n; T = np.concatenate([np.concatenate([np.stack([a * n + i, a * n + j, a * n + n + i], 1), np.stack([a * n + j, a * n + n + j, a * n + n + i], 1)]) for a in range(k - 1)]); g = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T if (g * N[T[:, 0]]).sum() > 0 else T[:, ::-1]; m.add(V, N, C, look, T)

def hang(name, d, sh, body, cab, fine, new):
    """Takes the door out of the finished meshes: the nodes for the file, and its hinge (across, up, ahead)."""
    s = d['shape']; P = outline(name, sh); belt = s.k['belt']; f = lambda V: s(np.asarray(V, float) * (1, 1, 1)); out = {}
    for key, set_, cabin in (('door', body, False), ('doorin', cab, True), ('doorfine', fine, True)):
        out[key] = new()
        for mat in list(set_):
            if set_[mat].p: set_[mat], out[key][mat] = split(set_[mat], P, f, belt, cabin)
    H, N = max(sh.trace('side', [tuple(q) for q in P], .014, None, True), key=lambda r: len(r[0])); H, N = (H[:-1], N[:-1]) if np.linalg.norm(H[0] - H[-1]) < 1e-3 else (H, N)
    for _ in range(3): N = (np.roll(N, 1, 0) + 2 * N + np.roll(N, -1, 0)) / 4; N /= np.linalg.norm(N, axis=1, keepdims=True)
    t = np.roll(H, -1, 0) - np.roll(H, 1, 0); X = np.cross(N, t); X /= np.linalg.norm(X, axis=1, keepdims=True); X = X if ((H - H.mean(0)) * X).sum() > 0 else -X
    def deep(tree, o, least): # how far in the card lies there
        r = np.full(len(H), least)
        if tree is None: return r
        for i, q in enumerate(H + X * o):
            h = tree.ray_cast(Vector((q[0] - .25, q[1], q[2])), Vector((1, 0, 0)))
            if h[0] is not None and h[0][0] < q[0] - least: r[i] = min(.14, float((q - np.array(h[0])) @ N[i]))
        return r
    tree = lambda m: BVHTree.FromPolygons(m.arrays()[0].tolist(), m.arrays()[4].astype(int).tolist()) if m.p else None; at = lambda o, a: H + X * o - N * np.reshape(a, (-1, 1)); G = .0036; grey = lambda *v: [(q,) * 3 for q in v]
    # the door's edge, and how thick its lining is there
    ribbon(out['door']['paint'], [at(-G, .012), at(-G, .024), at(-G, .038)], [X] * 3, grey(.72, .55, .42), (0, .3)); low = np.asarray(d['room']['door'][2][0], float); low_ = H[:, 1] < belt + .01; a = np.where(low_, deep(tree(out['doorin']['trim']), -.012, .037), .037); ribbon(out['doorin']['trim'], [at(-G, .036), at(-G - .002, np.maximum(a - .006, .037)), at(-G - .008, a)], [X, X * .8 - N * .6, X * .4 - N * .9], [low * .8, low * .9, low], (14, .75))
    # the hole: sheet metal, a flange, a rubber seal
    ribbon(body['paint'], [at(G, .012), at(G, .026), at(G, .040)], [-X] * 3, grey(.60, .42, .30), (0, .3)); ribbon(cab['trim'], [at(G, .040), at(-.010, .040)], [N] * 2, [(.02, .02, .021)] * 2, (0, .8)); R = .0075; w = np.linspace(0, 2 * math.pi, 9)[:-1]; w = np.append(w, 2 * math.pi); ribbon(cab['trim'], [at(-.009 + R * math.cos(q), .038 - R * math.sin(q)) for q in w], [X * math.cos(q) + N * math.sin(q) for q in w], [RUBBER] * 9, (0, .85))
    a = np.where(low_, deep(tree(cab['trim']), .014, .041), .041); a = np.where((H[:, 2] > P[:, 0].max() - .22) & (H[:, 1] > P[:, 1].min() + .02) & (H[:, 1] < belt + .03), np.maximum(a, .12), a); ribbon(cab['trim'], [at(G, .040), at(G + .002, np.maximum(a - .006, .040)), at(G + .008, a)], [-X, -X * .8 - N * .6, -X * .4 - N * .9], [low * .8, low * .9, low], (14, .75))
    # the latch in the door's rear edge and the hoop it closes on
    y = TOPS[name][1]; r = np.asarray(sh.lines[1][1], float); z = float(np.interp(y, r[:, 1], r[:, 0])); q = sh.cast('side', z, y)[0]; b = Bit(); b.box((z + .0050, q[0] - .026, y), (.004, .022, .070), CHROME, 0, .2, 0, .002); b.box((z + .0032, q[0] - .026, y - .004), (.003, .010, .030), BLACK, 0, .8); out['door']['trim'].bit(b); b = Bit(); b.bar([(z - .0045, q[0] - .020, y + .012), (z + .004, q[0] - .020, y + .012), (z + .004, q[0] - .034, y + .012)], .0035, CHROME, 7, 0, .15); body['trim'].bit(b)
    z = P[:, 0].max() - .02; y = belt - .30; q = sh.cast('side', z, y)[0]; return out, (round(float(q[0]) - .030, 3), round(y, 3), round(z, 3))
