"""Clothes, shoes and hair for the people of the pavements. Cloth starts as the base mesh's close-fitting layer: it is bridged over the
hollows of the body, hangs from what stands out furthest above it, and folds where limbs bend. All dense; build-people.py thins it and bakes the rest."""
import math
import numpy as np
from .human import B, BONES

SKIN, HAIR, TOP, LEGS, ASIS, SHOE, BAG = range(7) # what tints a part in the game: as is = its own colours
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def bump(x, c, w): return np.exp(-((x - c) / w) ** 2)
_r = np.random.default_rng(5); _K = _r.normal(size=(40, 3)); _K /= np.linalg.norm(_K, axis=1, keepdims=True); _F = _r.uniform(.6, 1.7, 40); _P = _r.uniform(0, 6.283, 40)
def noise(p, size, stretch=(1, 1, 1), seed=0):
    """Smooth waves without a pattern, about -1 to 1."""
    q = np.asarray(p) * np.array(stretch) / size * 2.6; k = np.roll(np.arange(40), seed * 7)[:14]; return sum(np.sin(q @ _K[i] * _F[i] * 2 + _P[i] + seed) for i in k) / 5.2

class Part:
    """Quads (or triangles) with weights, colours and roughness; kind = what tints it."""
    def __init__(s, name, v, f, w, kind, col=(1, 1, 1), rough=.85, share=1.): s.name, s.v, s.f, s.w, s.kind, s.share = name, np.asarray(v, float), [list(q) for q in f], np.asarray(w, float), kind, share; s.c = np.broadcast_to(np.asarray(col, float), (len(s.v), 3)).copy(); s.r = np.full(len(s.v), float(rough)); s.lips = []; s.under = False
    def paint(s, mask, col, rough=None):
        k = np.clip(np.asarray(mask, float), 0, 1)[:, None]; s.c = s.c * (1 - k) + np.asarray(col, float) * k
        if rough is not None: s.r = s.r * (1 - k[:, 0]) + rough * k[:, 0]
        return s
    def shade(s, k): s.c = s.c * np.asarray(k)[:, None]; return s
    def join(s, o): n = len(s.v); s.lips += [(a + len(s.f), b + len(s.f)) for a, b in o.lips]; s.v, s.w, s.c, s.r = np.concatenate([s.v, o.v]), np.concatenate([s.w, o.w]), np.concatenate([s.c, o.c]), np.concatenate([s.r, o.r]); s.f += [[i + n for i in q] for q in o.f]; return s

def compact(v, f, *more):
    u, k = np.unique(np.concatenate([np.asarray(q) for q in f]), return_inverse=True); o, at = [], 0
    for q in f: o.append([int(i) for i in k[at:at + len(q)]]); at += len(q)
    return (v[u], o, *[m[u] for m in more])
def catmull(X, F):
    """One step of subdivision; every column of X (places, weights) is smoothed alike. Quads only."""
    F = np.asarray(F); n = len(X); fp = X[F].mean(1); e = np.sort(np.concatenate([F[:, [i, (i + 1) % 4]] for i in range(4)]), 1); E, inv, cnt = np.unique(e, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel(); fi = np.tile(np.arange(len(F)), 4)
    mid = (X[E[:, 0]] + X[E[:, 1]]) / 2; fs = np.zeros((len(E), X.shape[1])); np.add.at(fs, inv, fp[fi]); ep = np.where(cnt[:, None] == 2, (mid * 2 + fs) / 4, mid)
    val = np.zeros(n); Fs = np.zeros_like(X); Rs = np.zeros_like(X); nf = np.zeros(n); [(np.add.at(Fs, F[:, i], fp), np.add.at(nf, F[:, i], 1)) for i in range(4)]; [(np.add.at(Rs, E[:, i], mid), np.add.at(val, E[:, i], 1)) for i in (0, 1)]
    m = np.maximum(val, 1)[:, None]; vp = (Fs / np.maximum(nf, 1)[:, None] + 2 * Rs / m + (m - 3) * X) / m; be = cnt == 1; bs = np.zeros_like(X); bc = np.zeros(n); [(np.add.at(bs, E[be, i], X[E[be, 1 - i]]), np.add.at(bc, E[be, i], 1)) for i in (0, 1)]; b = bc >= 2; vp[b] = X[b] * .75 + bs[b] / bc[b][:, None] * .25; vp[(bc > 0) & ~b] = X[(bc > 0) & ~b]
    k = len(F); a = n + np.arange(k); ei = [n + k + inv[i * k:(i + 1) * k] for i in range(4)]; return np.concatenate([vp, fp, ep]), np.concatenate([np.stack([F[:, i], ei[i], a, ei[(i + 3) % 4]], 1) for i in range(4)])
def clip(X, F, g):
    """Cuts a mesh along g = 0 and keeps what is above: new corners on the edges, so the cut is a clean line and not the steps of the mesh."""
    keep, new, at, out = g >= 0, [], {}, []
    def mid(a, b):
        k = (a, b) if a < b else (b, a)
        if k not in at: t = g[k[0]] / (g[k[0]] - g[k[1]]); at[k] = len(X) + len(new); new.append(X[k[0]] * (1 - t) + X[k[1]] * t)
        return at[k]
    for q in F:
        n = sum(keep[i] for i in q)
        if n == len(q): out.append(list(q)); continue
        if not n: continue
        for t in ([q] if len(q) == 3 else [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]):
            r = []
            for i in range(3):
                a, b = t[i], t[(i + 1) % 3]
                if keep[a]: r.append(a)
                if keep[a] != keep[b]: r.append(mid(a, b))
            if len(r) >= 3: out.append(r)
    X = np.concatenate([X, np.array(new)]) if new else X; return compact(X, out)
def ease_rims(v, F, times=14):
    """Takes the kinks out of the edges."""
    for l in rims(F):
        a = np.array(l)
        if len(a) > 5:
            for _ in range(times): v[a] = v[a] * .5 + (np.roll(v[a], 1, 0) + np.roll(v[a], -1, 0)) * .25
    return v
def rims(F):
    """The open edges as loops of vertices."""
    nxt, seen = {}, set()
    for q in F:
        for i in range(len(q)): seen.add((q[i], q[(i + 1) % len(q)]))
    for a, b in seen:
        if (b, a) not in seen: nxt[b] = a
    out = []
    while nxt:
        a, _ = next(iter(nxt.items())); l = [a]; b = nxt.pop(a)
        while b in nxt: l.append(b); b = nxt.pop(b)
        out.append(l)
    return out
def normals(v, f):
    n = np.zeros_like(v); f = [q for q in f]; q = np.array([[*x, x[-1]] if len(x) == 3 else x for x in f]); k = np.cross(v[q[:, 2]] - v[q[:, 0]], v[q[:, 3]] - v[q[:, 1]]); [np.add.at(n, q[:, i], k) for i in range(4)]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

def even(q, times):
    """Directions round a loop, smoothed."""
    for _ in range(times): q = q * .5 + (np.roll(q, 1, 0) + np.roll(q, -1, 0)) * .25
    return q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9) if times else q

class Line:
    """A bent axis through a limb: how far along, which way round (0 ahead, + to the figure's left), how far out."""
    def __init__(s, pts, ahead=(0, 0, 1)): s.p = np.asarray(pts, float); s.d = np.diff(s.p, axis=0); s.l = np.linalg.norm(s.d, axis=1); s.t = s.d / s.l[:, None]; s.at0 = np.concatenate([[0], np.cumsum(s.l)]); s.a = np.array(ahead, float); s.len = s.at0[-1]
    def frame(s, u):
        c = np.stack([np.interp(u, s.at0, s.p[:, i]) for i in range(3)], -1); lo, hi = u < 0, u > s.len; c[lo] += u[lo, None] * s.t[0]; c[hi] += (u[hi, None] - s.len) * s.t[-1]; m = (s.at0[:-1] + s.at0[1:]) / 2
        t = np.stack([np.interp(u, m, s.t[:, i]) for i in range(3)], -1) if len(m) > 1 else np.broadcast_to(s.t[0], c.shape); t = t / np.linalg.norm(t, axis=-1, keepdims=True); a = s.a - t * (t @ s.a)[..., None]; a /= np.linalg.norm(a, axis=-1, keepdims=True); return c, a, np.cross(a, t)
    def coords(s, p):
        best, u = np.full(len(p), 9.), np.zeros(len(p)); n = len(s.l)
        for i in range(n): k = (p - s.p[i]) @ s.t[i]; q = np.clip(k, -9 if i == 0 else 0, 9 if i == n - 1 else s.l[i]); d = np.linalg.norm(p - s.p[i] - q[:, None] * s.t[i], axis=1); m = d < best; best[m] = d[m]; u[m] = s.at0[i] + q[m]
        c, a, b = s.frame(u); d = p - c; x, y = (d * a).sum(1), (d * b).sum(1); return u, np.arctan2(y, x), np.hypot(x, y)
    def put(s, u, th, r): c, a, b = s.frame(u); return c + a * (np.cos(th) * r)[:, None] + b * (np.sin(th) * r)[:, None]
class Mast:
    """The axis of the trunk: straight down, its middle moving gently ahead and back; the same questions as a Line answers."""
    def __init__(s, y, z): o = np.argsort(y); s.ys = np.linspace(-.1, max(y) + .3, 400); q = np.interp(s.ys, np.array(y)[o], np.array(z)[o]); k = np.exp(-(np.arange(-45, 46) / 22.) ** 2); s.zs = np.convolve(np.pad(q, 45, 'edge'), k / k.sum(), 'valid'); s.top = max(y); s.len = s.top
    def frame(s, u): u = np.asarray(u, float); y = s.top - u; o, l = np.zeros_like(y), np.ones_like(y); return np.stack([o, y, np.interp(y, s.ys, s.zs)], -1), np.stack([o, o, l], -1), np.stack([l, o, o], -1)
    def coords(s, p): z = p[:, 2] - np.interp(p[:, 1], s.ys, s.zs); return s.top - p[:, 1], np.arctan2(p[:, 0], z), np.hypot(p[:, 0], z)
    put = Line.put
class Field:
    """How far out the cloth lies round a line: over the hull of the points in each slice (hull 1) or on them (0), hanging from above with a taper."""
    NT = 72
    def __init__(s, line, pts, u0, u1, hull=.85, taper=.1, step=.01, soft=2.):
        s.line, s.u0, s.step = line, u0, step; U, th, r = line.coords(pts); n = int(round((u1 - u0) / step)) + 1; T = np.arange(s.NT) * 2 * np.pi / s.NT; R = np.zeros((n, s.NT)); ph = T; C = np.cos(ph[:, None] - T[None]); far = C < .17
        for i in range(n):
            w = .012
            while True:
                m = np.abs(U - u0 - i * step) < w
                if m.sum() > 14 or w > .08: break
                w *= 1.5
            if m.sum() < 5: R[i] = R[i - 1] if i else .05; continue
            x, y = np.cos(th[m]) * r[m], np.sin(th[m]) * r[m]; h = np.max(np.cos(ph)[:, None] * x[None] + np.sin(ph)[:, None] * y[None], 1); k = np.where(far, 9., h[:, None] / np.maximum(C, .17)); H = np.maximum(k.min(0), .004)
            o = np.argsort(th[m]); q = np.interp(T, np.concatenate([th[m][o] - 2 * np.pi, th[m][o], th[m][o] + 2 * np.pi]), np.tile(r[m][o], 3)); R[i] = H * hull + np.minimum(q, H) * (1 - hull)
        for i in range(1, n): R[i] = np.maximum(R[i], R[i - 1] - (taper(u0 + i * step) if callable(taper) else taper) * step)
        k = np.exp(-(np.arange(-4, 5) / soft) ** 2); k /= k.sum(); pad = np.pad(R, ((4, 4), (0, 0)), 'edge'); s.R = sum(k[i] * pad[i:i + n] for i in range(9)); s.R = sum(w * np.roll(s.R, o, 1) for o, w in ((-2, .1), (-1, .22), (0, .36), (1, .22), (2, .1)))
    def __call__(s, u, th): n = len(s.R); a = np.clip((u - s.u0) / s.step, 0, n - 1.001); b = (th % (2 * np.pi)) / (2 * np.pi) * s.NT; i, j = a.astype(int), b.astype(int) % s.NT; x, y = a - i, b - np.floor(b); g = lambda p, q: s.R[p, q % s.NT]; return (g(i, j) * (1 - x) + g(i + 1, j) * x) * (1 - y) + (g(i, j + 1) * (1 - x) + g(i + 1, j + 1) * x) * y

class Dress:
    """All that is worn by one body."""
    def __init__(s, h):
        s.h, s.v, s.j, s.w = h, h['v'], h['j'], h['w']; b = h['base']; J = lambda n: s.j[B[n]]; q = b.quads['helper-tights']; v, f, w = compact(s.v, q, s.w); X, F = catmull(*catmull(np.concatenate([v, w], 1), f)); s.tv, s.tf, s.tw = X[:, :3], F, X[:, 3:]; s.tn = normals(s.tv, [list(k) for k in s.tf]); arm = lambda e: s.tw[:, [B[k + e] for k in ('uar', 'far', 'han')]].sum(1); leg = lambda e: s.tw[:, [B[k + e] for k in ('thi', 'cal', 'foo', 'bal')]].sum(1)
        s.arm, s.leg = {e: arm(e) for e in 'LR'}, {e: leg(e) for e in 'LR'}; A = s.arm['L'] + s.arm['R']; s.crotch = s.tv[np.abs(s.tv[:, 0]) < .004][:, 1].min(); T = s.tv[A < .5][::3]; s.far = np.arange(len(s.tv)) % 3 == 0
        mid = lambda y: T[np.abs(T[:, 1] - y) < .015][:, 2]; ys = [J('neck')[1] + .02, J('claL')[1], J('chest')[1], J('waist')[1], J('thiL')[1], s.crotch]; s.spine = Mast(ys + [J('calL')[1], .05], [(mid(y).min() + mid(y).max()) / 2 for y in ys] + [J('calL')[2] - .005, J('fooL')[2] + .02])
        s.y = lambda y: s.spine.coords(np.array([[0, y, 0.]]))[0][0]; s.arms = {e: Line([J('uar' + e), J('far' + e), J('han' + e)]) for e in 'LR'}; s.legs = {e: Line([J('thi' + e), J('cal' + e), J('foo' + e) + (0, .02, -.012)]) for e in 'LR'}; s.torso = T; s.U = s.spine.coords(s.tv); s.ua = {e: s.arms[e].coords(s.tv) for e in 'LR'}; s.ul = {e: s.legs[e].coords(s.tv) for e in 'LR'}; s.parts = []
    def add(s, p): s.parts.append(p); return p
    def cut(s, ok, X, W):
        f = [q for q in s.tf if ok[q].all()]; return compact(X, f, W)
    # ---- cloth
    def top(s, name, hem, cuff, neck, ease=.008, sleeve=.006, taper=.12, hull=.9, kind=TOP, fold=1., wide=None, open=None, seed=0, share=1., flare=0., round_=.19):
        """hem: how far below the crotch (- above); cuff: share of the arm covered; neck: the opening at the top (crowd.neckline); open(u): half width of an open front."""
        S, J = s.spine, s.j; u, th, r = s.U; uc = s.y(s.crotch); F = Field(S, s.torso, 0, uc, hull, taper); x = S.put(u, th, np.maximum(F(u, th), r * .97) + ease + .007 * smooth(s.y(J[B['waist']][1]) - .02, s.y(J[B['waist']][1]) + .08, u) + (wide(u) if wide else 0)); arms = {}; lie = (np.maximum(smooth(.20, .60, s.tn[:, 1]), smooth(J[B['uarL']][1] - .01, J[B['uarL']][1] + .035, s.tv[:, 1])) * smooth(s.y(J[B['chest']][1]), s.y(J[B['chest']][1]) - .06, u))[:, None]; x = x * (1 - lie) + (s.tv + s.tn * (ease + .002)) * lie # on the shoulders cloth lies on what is under it
        for e, k in (('L', 1), ('R', -1)):
            L, (ua, ta, ra) = s.arms[e], s.ua[e]; G = Field(L, s.tv[(s.arm[e] > .45) & s.far], -.04, L.len, .7, .05); lb = L.at0[1]; y = L.put(ua, ta, np.maximum(G(ua, ta), ra * .96) + sleeve * (1 + .5 * smooth(0, .12, ua))); n = y - L.put(ua, ta, ra * 0); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
            k1, k2 = noise(s.tv, .09, seed=seed + 7), noise(s.tv, .07, seed=seed + 8); y += n * (fold * (.0040 * bump(ua, lb, .065) * (.6 + .6 * k1) * np.sin((ua - lb) * 140 + 1.6 * np.cos(ta + .4) + 2.2 * k2 + seed) + .0024 * smooth(.5, 1, ua / L.len) * (.4 + k2) * np.sin(ua * 110 + 2 * np.sin(ta) + 2.5 * k1 + seed * 2) + .0022 * noise(s.tv, .05, (1, .5, 1), seed)))[:, None]; m = smooth(.12, .8, s.arm[e])[:, None]; x = (x + np.array([[0, 1., 0]]) * (np.clip(s.tn[:, 1:2], 0, 1) ** 1.5 * (u[:, None] < s.y(J[B['chest']][1])) * (ease + .3 * sleeve) * (s.arm['R' if e == 'L' else 'L'][:, None] < .5) * .5)) * (1 - m) + y * m; arms[e] = ua / L.len
        A = np.maximum(s.arm['L'], s.arm['R']); yj = J[B['neck']][1]; top = s.y(yj); cn = S.frame(np.array([s.y(yj - .03)]))[0][0]; q = x - cn; tn = np.arctan2(q[:, 0], q[:, 2]); rn = np.hypot(q[:, 0], q[:, 2]); dn = yj - x[:, 1]; g = neck(tn, dn, rn); low = (np.abs(tn) > 1.3) & (dn > .10); g[low] = np.maximum(g[low], .02); g[rn > round_] = np.maximum(g[rn > round_], .02); g[A > .3] = np.maximum(g[A > .3], .02)
        for e in 'LR': g = np.minimum(g, np.where(s.arm[e] > .3, (cuff - arms[e]) * s.arms[e].len, 1.) if cuff > .06 else np.minimum(np.abs(J[B['uar' + e]][0]) - .006 - np.abs(x[:, 0]), (.5 - s.arm[e]) * .12 + .06 * (x[:, 1] > J[B['uar' + e]][1] - .09)))
        u2, t2, r2 = S.coords(x); body = A < .5; n = x - S.put(u2, t2, r2 * 0); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6); waist = s.y(J[B['waist']][1]); f = fold * body * smooth(top + .05, top + .16, u2); x = x + n * (f * (.0042 * noise(x, .07, (1, .42, 1), seed + 1) + .0035 * bump(u2, waist + .05, .08) * np.sin(u2 * 95 + 2.2 * np.sin(t2 * 2 + seed)) + .0026 * bump(np.abs(t2), 1.35, .5) * bump(u2, waist - .10, .1) * np.sin(u2 * 120 + t2 * 5)))[:, None]
        lim = min(uc - .045, uc + hem); u3 = S.coords(x)[0]; g = np.minimum(g, np.where(A < .5, lim - u3, 1.)); X, q = clip(np.concatenate([x, s.tw], 1), s.tf, g); v, w = X[:, :3], X[:, 3:]; v = ease_rims(v, q)
        p = Part(name, v, q, w, kind, share=share); low = uc + hem
        if low > lim + .004: s.hang(p, lim, low, ease, flare, fold, seed, split=(.5 if open else .12) if low - lim > .3 else 0.)
        if open: s.slit(p, open)
        return s.add(p)
    def drape(s, v, long=True, split=0.):
        """What moves cloth below the hips: its front goes with the leg ahead, its back with the one behind; split: how far each side keeps to its own leg."""
        d = np.clip((s.crotch + .10 - v[:, 1]) / (.16 if long else max(.25, s.crotch - .30)), 0, 1) ** .8; fr = smooth(.15, .85, np.cos(s.spine.coords(v)[1]) * .5 + .5); l = smooth(-.05, .05, v[:, 0]); w = np.zeros((len(v), len(BONES))); w[:, B['pelvis']] = 1 - d; w[:, B['sktF']] = d * fr * (1 - split); w[:, B['sktB']] = d * (1 - fr) * (1 - split); w[:, B['thiL']] = d * split * l; w[:, B['thiR']] = d * split * (1 - l); return w
    def hang(s, p, u0, u1, ease, flare=0., fold=1., seed=0, rows=None, pleat=0, split=0.):
        """Goes on below the hips as one tube round both legs: jackets, coats, skirts."""
        S = s.spine; l = max((l for l in rims(p.f)), key=lambda l: S.coords(p.v[l])[0].mean()); a = np.array(l); _, th, r0 = S.coords(p.v[a]); F = Field(S, s.torso, u0 - .02, max(u1, u0 + .05), 1., .04 - flare); n = rows or max(3, int((u1 - u0) / .022)); add = [p.v]; W = [p.w]; q = list(p.f); prev = list(l); N = len(p.v)
        for i in range(1, n + 1):
            u = np.full(len(a), u0 + (u1 - u0) * i / n); t = i / n; r = np.maximum(F(u, th), 0) + ease; r = r0 + (r - (F(np.full(len(a), u0), th) + ease)) * smooth(0, .25, t) + flare * (u - u0) * .6; r = r + fold * (.004 + .012 * t * min(1, (u1 - u0) / .3)) * (np.cos(th * pleat) if pleat else noise(np.stack([np.cos(th), 0 * th, np.sin(th)], 1) * .16, .07, seed=seed + 3)) * smooth(0, .3, t); v = S.put(u, th, r); add.append(v); w = s.drape(v, u1 - u0 > .3, split); m = smooth(0, .35, t)[None] if np.ndim(t) else smooth(0, .35, np.array(t)); W.append(p.w[a] * (1 - m) + w * m); now = [N + (i - 1) * len(a) + k for k in range(len(a))]; q += [[prev[k], prev[(k + 1) % len(a)], now[(k + 1) % len(a)], now[k]] for k in range(len(a))]; prev = now
        k = len(p.v); p.v, p.w = np.concatenate(add), np.concatenate(W); p.f = q; p.c = np.ones((len(p.v), 3)) * p.c[:1]; p.r = np.full(len(p.v), p.r[0]); return p
    def slit(s, p, open):
        """An open front: faces between the edges go, the edges are drawn straight."""
        u, th, _ = s.spine.coords(p.v); g = np.where(np.abs(th) < 1.5, np.abs(p.v[:, 0]) - open(u), 1.); X, p.f = clip(np.concatenate([p.v, p.w, p.c, p.r[:, None]], 1), p.f, g); n = len(BONES); p.v, p.w, p.c, p.r = X[:, :3], X[:, 3:3 + n], X[:, 3 + n:6 + n], X[:, 6 + n]
        return p
    def tube(s, name, u0, u1, ease, flare=0., fold=1., seed=0, kind=LEGS, pleat=0, n=72, share=1.):
        """A skirt on its own, from the waist to the hem."""
        T = np.linspace(0, 2 * np.pi, n, False); m = 34; F = Field(s.spine, s.torso, u0, u1, .95, .10 - flare); G = [s.spine.put(np.full(n, u), T, F(np.full(n, u), T) + ease * (.3 + .7 * smooth(s.y(s.crotch) - .04, s.y(s.crotch) + .08, u)) + flare * (u - u0) * .7 + fold * .016 * smooth(.1, 1, i / (m - 1)) * (np.cos(T * pleat) if pleat else noise(np.stack([np.cos(T), 0 * T, np.sin(T)], 1) * .16, .07, seed=seed))) for i, u in enumerate(np.linspace(u0, u1, m))]; top = s.crotch + .10
        def W(v): w = s.drape(v, True, .12); k = smooth(top, top + .12, v[:, 1]); w[:, B['waist']] = w[:, B['pelvis']] * k; w[:, B['pelvis']] *= 1 - k; return w
        p = s.solid(name, G, W, kind, caps=(False, False), share=share); return s.add(p)
    def trousers(s, name='trousers', waist=.075, end=1., ease=.007, width=lambda k: .072 - .010 * k, taper=.10, fold=1., kind=LEGS, seed=0, share=1., stack=1., hull=.8):
        """end: share of the leg covered; width(k): least radius down the leg, 0 at the crotch, 1 at the ankle."""
        S = s.spine; u, th, r = s.U; uc = s.y(s.crotch); T = s.torso; F = Field(S, T[T[:, 1] > s.crotch - .02], 0, uc + .02, hull, .25); x = S.put(u, th, np.maximum(F(u, th), r * .98) + ease * .8); K = {}
        for e, k in (('L', 1), ('R', -1)):
            L, (ul, tl, rl) = s.legs[e], s.ul[e]; pts = s.tv[(s.leg[e] > .5) & (s.tv[:, 0] * k > .002) & s.far]; G = Field(L, pts, 0, L.len, .75, taper); hip = L.len * .12; q = np.clip((ul - hip) / (L.len - hip), 0, 1); wide = np.array(width(q)) * np.ones(len(ul)); n1, n2 = noise(s.tv, .09, seed=seed + 7), noise(s.tv, .07, seed=seed + 8); rr = np.maximum(G(ul, tl) + ease, wide * smooth(-.02, .16, ul - hip) + (G(ul, tl) + ease) * (1 - smooth(-.02, .16, ul - hip))); kn = L.at0[1]
            f = fold * (.0042 * bump(ul, kn + .02, .06) * (.6 + .6 * n1) * np.sin((ul - kn) * 115 + 1.8 * np.cos(tl + np.pi) + 2 * n2) * (.6 - .4 * np.cos(tl)) + stack * .0050 * smooth(.82, 1, q) * (.5 + .7 * n1) * np.sin(ul * 135 + 1.6 * np.sin(tl + seed) + 2 * n2) + .0035 * bump(ul, hip, .06) * np.sin(ul * 105 + 2.6 * np.sin(tl)) + .003 * noise(s.tv, .06, (1, .4, 1), seed + 5) * smooth(0, .2, q)); y = L.put(ul, tl, rr + f); y[:, 0] = np.where(y[:, 0] * k < .004, .004 * k, y[:, 0]); m = smooth(.25, .85, s.leg[e]) * (s.tv[:, 0] * k > -.01) * smooth(uc - .06, uc + .015, u); x = x * (1 - m[:, None]) + y * m[:, None]; K[e] = ul / L.len
        A = np.maximum(s.arm['L'], s.arm['R']); uw = s.y(s.j[B['waist']][1]) + waist; g = np.minimum(np.where(s.leg['L'] + s.leg['R'] > .6, 1., S.coords(x)[0] - uw), (.5 - A) * .1)
        for e, k in (('L', 1), ('R', -1)): g = np.minimum(g, np.where((s.leg[e] > .5) & (s.tv[:, 0] * k > 0), (end - K[e]) * s.legs[e].len, 1.))
        X, f = clip(np.concatenate([x, s.tw], 1), s.tf, g); v, w = ease_rims(X[:, :3], f, 3), X[:, 3:]
        return s.add(Part(name, v, f, w, kind, share=share))
    def hemmed(s, p, deep=.02, thick=.005):
        """Turns the edges in, so that cloth has a thickness and nobody looks through a sleeve."""
        n = normals(p.v, p.f); start = len(p.f)
        for l in rims(p.f):
            a = np.array(l)
            if len(a) < 6: continue
            v = p.v[a]; t = np.roll(v, -1, 0) - np.roll(v, 1, 0); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); back = np.cross(n[a], t); inward = -n[a]; side = np.sign(((p.v.mean(0) - v) * back).sum()); B3 = back * side; m0 = B3.mean(0); m0 = m0 / max(np.linalg.norm(m0), 1e-9); _, _, V = np.linalg.svd(v - v.mean(0), full_matrices=False); flat = np.abs((v - v.mean(0)) @ V[2]).max() < .012; c0 = v.mean(0); inward = (lambda q: q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9))((c0 - v) - ((c0 - v) @ V[2])[:, None] * V[2]) if flat else inward; B3 = np.broadcast_to(V[2] * np.sign(V[2] @ m0), v.shape) if flat else (m0 * .5 + B3 * .5); B3, inward = (even(q, 0 if flat else 8) for q in (B3, inward)); q0 = v + inward * thick; q1 = q0 + B3 * deep; k = len(p.v); m = len(a); p.v = np.concatenate([p.v, q0, q1]); p.w = np.concatenate([p.w, p.w[a], p.w[a]]); p.c = np.concatenate([p.c, p.c[a], p.c[a] * .8]); p.r = np.concatenate([p.r, p.r[a], p.r[a]])
            for i in range(m): j = (i + 1) % m; p.f += [[l[j], l[i], k + i, k + j], [k + j, k + i, k + m + i, k + m + j]]
        p.lips.append((start, len(p.f))); return p
    # ---- the body where it shows
    def skin(s, name, ok, share=1., rough=.55):
        b = s.h['base']; q = np.array(b.quads['body']); v, f, w = compact(s.v, [x for x in q if ok[x].all()], s.w); return s.add(Part(name, v, f, w, SKIN, share=share, rough=rough))
    def nearest(s, p, pts=None, W=None):
        pts, W = (s.tv[::5], s.tw[::5]) if pts is None else (pts, W); i = np.array([np.argmin(((pts - q) ** 2).sum(1)) for q in p]); return W[i]
    def solid(s, name, grid, bone, kind, col=(1, 1, 1), rough=.6, loop=True, caps=(True, True), share=1.):
        """Rows of points as a skin that moves with one bone (or with weights)."""
        G = np.asarray(grid, float); n, m = G.shape[:2]; v = G.reshape(-1, 3); f = [[i * m + j, i * m + (j + 1) % m, (i + 1) * m + (j + 1) % m, (i + 1) * m + j] for i in range(n - 1) for j in range(m if loop else m - 1)]
        for c, i in zip(caps, (0, n - 1)):
            if c: v = np.concatenate([v, G[i].mean(0)[None]]); k = len(v) - 1; f += [[i * m + (j + 1) % m, i * m + j, k] if i == 0 else [i * m + j, i * m + (j + 1) % m, k] for j in range(m)]
        cen = v.mean(0); q = np.array([x if len(x) == 4 else [*x, x[2]] for x in f]); vol = (np.cross(v[q[:, 1]] - v[q[:, 0]], v[q[:, 2]] - v[q[:, 0]]) * (v[q[:, 0]] - cen)).sum()
        if vol < 0: f = [x[::-1] for x in f]
        w = np.zeros((len(v), len(BONES)))
        if isinstance(bone, str): w[:, B[bone]] = 1
        else: w = bone(v)
        return Part(name, v, f, w, kind, col, rough, share)
