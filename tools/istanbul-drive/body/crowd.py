"""What people wear and carry that no pack has: caps, belts, straps and bags, made to measure on a body (human.py), and where a neckline runs."""
import math
import numpy as np
from .human import B, BONES
from .wear import BAG, Field, bump, noise, smooth

def marks(d):
    b, v = d.h['base'], d.v; J = lambda n: v[np.unique(np.array(b.quads[n]))].mean(0); e = J('joint-l-eye'); m = (J('helper-upper-teeth') + J('helper-lower-teeth')) / 2; H = v[:13380][d.w[:13380, B['head']] > .5]; c = H[(np.abs(H[:, 0]) < .02) & (np.abs(H[:, 1] - m[1]) < .03)]; m = np.array([0, m[1], c[:, 2].max()]); top = H[:, 1].max(); back = H[(np.abs(H[:, 1] - e[1]) < .03) & (np.abs(H[:, 0]) < .03)][:, 2].min(); front = H[(np.abs(H[:, 1] - e[1] - .04) < .012) & (np.abs(H[:, 0]) < .02)][:, 2].max()
    return dict(eye=e, mouth=m, top=top, c=np.array([0, e[1] + .022, (front + back) / 2 + .004]), back=back, front=front, H=H)
def skull(d, k):
    """The head without its ears as a function of direction, from the middle of the skull."""
    q = k['H'] - k['c']; ear = (np.abs(q[:, 0]) > .060) & (q[:, 1] > -.105) & (q[:, 1] < .022) & (q[:, 2] < .034) & (q[:, 2] > -.062); q = q[~ear]; r = np.linalg.norm(q, axis=1); n = q / r[:, None]
    def R(dirs):
        out = np.zeros(len(dirs))
        for i in range(0, len(dirs), 400): w = np.exp((dirs[i:i + 400] @ n.T - 1) * 420) + 1e-60; out[i:i + 400] = (w * r).sum(1) / w.sum(1)
        return out
    return R
def hands(d, arms=False):
    w = d.w[:, [B['hanL'], B['hanR']]].sum(1); fa = d.w[:, [B['farL'], B['farR']]].sum(1); wr = np.minimum(np.linalg.norm(d.v - d.j[B['hanL']], axis=1), np.linalg.norm(d.v - d.j[B['hanR']], axis=1)); ok = (w > .3) | (fa > .3) & (wr < .07)
    if arms: ok |= (fa > .2) | (d.w[:, [B['uarL'], B['uarR']]].sum(1) > .5)
    p = d.skin('hands', ok, share=.9 if arms else 1.1); k = noise(p.v, .012, seed=3); p.shade(.96 + .05 * k); return p

def ball(c, r, n=14, m=10): return np.array([[(c[0] + r[0] * math.sin(a) * math.cos(t), c[1] + r[1] * math.cos(a), c[2] + r[2] * math.sin(a) * math.sin(t)) for t in np.linspace(0, 2 * np.pi, n, False)] for a in np.linspace(.12, math.pi - .12, m)])

def throat(d, T, y):
    """How far the neck reaches round its own middle at a height, by the way round; and that middle."""
    P = d.v[:13380]; P = P[(np.abs(P[:, 1] - y) < .016) & (np.abs(P[:, 0]) < .085)]; cz = (P[:, 2].min() + P[:, 2].max()) / 2; th, r = np.arctan2(P[:, 0], P[:, 2] - cz), np.hypot(P[:, 0], P[:, 2] - cz); w = np.exp((np.cos(np.asarray(T)[:, None] - th[None]) - 1) * 60) + 1e-30; return (w * r).sum(1) / w.sum(1), cz
def strap(d, pts, wide, kind, col, rough=.5, thick=.004, bone=None, name='strap'):
    """A flat band along points that already lie on the body, turned outwards."""
    P = np.array([q[0] for q in pts], float); N = np.array([q[1] for q in pts], float); N /= np.linalg.norm(N, axis=1, keepdims=True); T = np.gradient(P, axis=0); S = np.cross(T, N); S /= np.maximum(np.linalg.norm(S, axis=1, keepdims=True), 1e-9); g = [[P[i] + S[i] * wide / 2 - N[i] * .001, P[i] + S[i] * wide / 2 + N[i] * thick, P[i] - S[i] * wide / 2 + N[i] * thick, P[i] - S[i] * wide / 2 - N[i] * .001] for i in range(len(P))]; return d.solid(name, g, bone or (lambda v: d.nearest(v)), kind, col, rough)
def box(c, s, r=.3, n=16, rows=((-1, .8), (-.94, .97), (-.5, 1), (.5, 1), (.94, .97), (1, .8)), axis=1):
    """A soft box: rounded outline, a few rows up."""
    t = np.linspace(0, 2 * np.pi, n, False) + math.pi / n; e = lambda q: np.sign(q) * np.abs(q) ** r; return np.array([[(c[0] + e(math.cos(a)) * s[0] / 2 * k, c[1] + y * s[1] / 2, c[2] + e(math.sin(a)) * s[2] / 2 * k) for a in t] for y, k in rows])
def neckline(y=.05, v=0., wide=.7, side=.082, back=.070, rise=.05):
    """An opening round the neck: y metres (and a V of v more) below the joint in front, side and back from the middle of the neck elsewhere; rise = how far it climbs the neck."""
    def cut(th, dn, rn): f = np.abs(np.angle(np.exp(1j * th))); w = smooth(1.35, .55, f); return w * (dn - y - .035 - v * np.clip(1 - f / wide, 0, 1)) + (1 - w) * np.minimum(rn - np.interp(f, [1.2, 1.7, 3.15], [side, side, back]), dn + rise - np.interp(f, [1.2, 1.7, 3.15], [.000, .002, .022]))
    return cut

def carry(d, k, bz):
    """A strap of the pack: over the shoulder, down beside the chest, back under the arm."""
    c = d.j[B['uarL']]; F = Field(d.spine, d.torso, 0, d.y(d.j[B['waist']][1]) + .1, .9, .1); P, N = [], []
    for y, x, z in ((-.10, .085, -1), (-.03, .088, -1), (.030, .092, -.7), (.058, .096, 0), (.030, .100, .8), (-.03, .106, 1), (-.10, .116, 1), (-.17, .130, 1)):
        u = d.y(c[1] + y); cz = d.spine.frame(np.array([u]))[0][0, 2]; ths = np.linspace(0, 1.5, 61) if z >= 0 else np.linspace(math.pi, math.pi - 1.5, 61); r = F(np.full(61, u), ths); i = np.argmin(np.abs(r * np.sin(ths) - x)); q = np.array([x, c[1] + y, cz + r[i] * math.cos(ths[i])]); n = np.array([.2, .6 * (1 - abs(z)) + .15, z]); P.append(q); N.append(n)
    for y, a in ((-.225, 1.05), (-.255, 1.45), (-.275, 1.9)): u = np.array([d.y(c[1] + y)]); t = np.array([a]); P.append(d.spine.put(u, t, F(u, t))[0]); N.append(np.array([math.sin(a), 0, math.cos(a)]))
    P, N = np.array(P), np.array(N); N /= np.linalg.norm(N, axis=1, keepdims=True); P = (P + N * .024) * (k, 1, 1); N = N * (k, 1, 1); t = np.linspace(0, len(P) - 1, 30); I = lambda A: np.stack([np.interp(t, range(len(A)), A[:, i]) for i in range(3)], 1); q = strap(d, list(zip(I(P), I(N))), .042, BAG, (.9, .9, .9), .8, .009, name='strap' + 'LR'[k < 0]); d.add(q)
def cap(d):
    k = d.k; R = skull(d, k); c = k['c']; rows = []; T = np.linspace(0, 2 * np.pi, 36, False)
    for a, o, yy in ((1.42, .006, 0), (1.36, .010, 0), (1.10, .020, 0), (.80, .018, 0), (.45, .010, 0), (.05, .008, 0)): q = np.stack([np.sin(a) * np.sin(T), np.full(36, np.cos(a)), np.sin(a) * np.cos(T)], 1); g = c + (0, .012, 0) + q * (R(q) + o)[:, None]; g[:, 1] -= .012 * np.cos(T) * (a > .6); g[:, 2] += .012 * smooth(1.2, .4, a) if False else 0; rows.append(g)
    p = d.solid('cap', rows, 'head', BAG, (1, 1, 1), .9, caps=(False, True)); p.shade(.93 + .10 * noise(p.v, .006, seed=8)); n = 14; A = np.linspace(-1.05, 1.05, n); q = np.stack([np.sin(1.42) * np.sin(A), np.full(n, np.cos(1.42)), np.sin(1.42) * np.cos(A)], 1); r0 = c + (0, .012, 0) + q * (R(q) + .008)[:, None]; r0[:, 1] -= .012 * np.cos(A); out = np.cos(A * 1.42)[:, None] * np.array([[0, -.012, .050]]); d.add(d.solid('peak', [r0 + (0, .003, -.004), r0 + out * .6 + (0, .0045, 0), r0 + out, r0 + out + (0, -.004, 0), r0 + out * .5 - (0, .005, 0), r0 - (0, .006, .004)], 'head', BAG, (.85, .85, .85), .9, loop=False, caps=(False, False))); return d.add(p)
def bag(d, k, kind):
    """On the shoulder, or in the crook of the arm."""
    a = d.j[B['uarL' if k > 0 else 'uarR']]; h = d.j[B['thiL']]; hip = np.abs(d.tv[np.abs(d.tv[:, 1] - h[1]) < .04][:, 0]).max(); at = d.arms['L' if k > 0 else 'R']; x = k * (hip + (.048 if kind == 'tote' else .066)); y = h[1] + (.03 if kind == 'tote' else -.05); s = (.09, .26, .30) if kind == 'tote' else (.08, .17, .25); c = np.array([x, y, -.075]); g = box(c, s, .5, 16, ((-1, .85), (-.95, 1), (0, .95), (.92, .72), (1, .66))); W = lambda v: np.eye(len(BONES))[B['pelvis']][None].repeat(len(v), 0); p = d.solid('bag', g, W, BAG, rough=.45); p.shade(1 - .3 * bump(p.v[:, 1], y + s[1] * .22, .003)); d.add(p); sh = a + np.array([-k * .045, .052, -.005]); pts = []
    for t in np.linspace(0, 1, 26): # over the shoulder, down in front and behind
        f = math.cos(t * math.pi); q = c * (1, 0, 1) + np.array([0, y + s[1] / 2 - .01, f * s[2] * .36]); w = math.sin(t * math.pi) ** .55; q = q + (sh + np.array([0, .008, f * .06]) - q) * w; q[2] += f * (.085 if f > 0 else .02) * math.sin(min(1, w * 1.0) * math.pi) ; q[0] += k * (.018 if kind == 'tote' else .040) * math.sin(w * math.pi); pts.append((q, np.array([k * .75, .6 * w, f * .8 * (1 - w) + f * .3])))
    q = strap(d, pts, .022, BAG, (.9, .9, .9), .45, .004, lambda v: (lambda m: np.eye(len(BONES))[B['pelvis']][None] * (1 - m[:, None]) + np.eye(len(BONES))[B['chest']][None] * m[:, None])(smooth(y + .10, a[1], v[:, 1]))); d.add(q); return p
def belt(d, y, wide, kind, out, col=(1, 1, 1), tilt=0.):
    F = Field(d.spine, d.torso, 0, d.y(d.crotch), .85, .2); T = np.linspace(0, 2 * np.pi, 36, False); yy = y + tilt * np.cos(T); g = [d.spine.put(np.array([d.y(k + dy) for k in yy]), T, F(np.array([d.y(k + dy) for k in yy]), T) + out + o) for dy, o in ((wide / 2, -.004), (wide / 2, .002), (-wide / 2, .002), (-wide / 2, -.004))]; p = d.solid('belt', g, lambda v: d.nearest(v), kind, col, .4, caps=(False, False)); b = np.abs(p.v[:, 0]) < .022; p.paint(b * (p.v[:, 2] > 0) * (np.abs(p.v[:, 0]) > .012), (2.2, 1.8, 1.0), .25); return d.add(p)
