"""Who they are: Deniz and Ada, whom one plays, and ten people of the pavements. Each a body (human.py) with a face of its own, dressed out of
MakeHuman's closet (closet.py) and, for what the closet lacks, by hand (wear.py, crowd.py)."""
import math, os
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from .closet import Cloth, Picture, hem, mean, part
from .crowd import bag, ball, box, cap, carry, marks, neckline, throat
from .human import B, BONES, body
from .wear import ASIS, BAG, HAIR, LEGS, SHOE, SKIN, TOP, Dress, Part, bump, noise, normals, smooth

class Closet:
    """The unpacked asset packs: every garment by its folder's name."""
    def __init__(s, root): s.at = {os.path.basename(d): d for d, _, f in os.walk(root) if any(q.endswith(('.mhclo', '.mhmat')) for q in f)}; s.cloth, s.pics = {}, {}
    def __getitem__(s, k):
        if k not in s.cloth: s.cloth[k] = Cloth(s.at[k])
        return s.cloth[k]
    def skin(s, k): return s.pics.setdefault(k, Picture(next(os.path.join(s.at[k], f) for f in sorted(os.listdir(s.at[k])) if 'diffuse' in f and f.endswith('.png'))))

def both(*q): return tuple((n.replace('?', e), k) for n, k in q for e in (('l', 'r') if '?' in n else ('',)))
MILD = (('expression/units/caucasian/mouth-corner-puller', .30), ('expression/units/caucasian/eyebrows-left-inner-up', .25), ('expression/units/caucasian/eyebrows-right-inner-up', .25), ('expression/units/caucasian/eye-left-slit', .12), ('expression/units/caucasian/eye-right-slit', .12)) # nobody walks the avenue with a stony face
def person(base, sex, old, weight, muscle, tall, wear, extra=(), bare=(), **more):
    """wear: what comes out of the closet. extra: targets that make the face their own ('?' = left and right). bare: garments one sees the skin beside."""
    keys = list(wear); h = body(base, sex, old, weight, muscle, tall, extra=both(*extra) + MILD, closet=[base.closet[k] for k in keys], **more); d = Dress(h); d.worn = {k: (base.closet[k], v, w) for k, (v, w) in zip(keys, h['worn'])}; d.hide = set().union(*[base.closet[k].hide for k in keys if base.closet[k].hide and not (bare and k in bare)]) if keys else set(); d.lift = 0.; return d
def wear(d, key, name, kind, ok=None, dye=True, skirt=0., coat=0., hems=True, tint=None, **more):
    """Puts a garment (or some pieces of it) on. dye: the game gives it its colour; skirt, coat: what hangs below the hips goes with both legs, wholly or in two halves."""
    c, v, w = d.worn[key]; p = part(c, v, w, name, kind, ok, **more)
    if dye: p.tint = mean(p) if tint is None else tint
    if skirt or coat: k = smooth(d.crotch + .13, d.crotch + .03, p.v[:, 1]) * (p.w[:, [B[a + e] for a in ('uar', 'far', 'han') for e in 'LR']].sum(1) < .2); p.w = p.w * (1 - k[:, None]) + d.drape(p.v, bool(skirt), skirt or coat) * k[:, None]
    if hems: hem(p, all=hems == 'all')
    return d.add(p)

def surface(q): return BVHTree.FromPolygons(q.v.tolist(), [list(dict.fromkeys(f)) for f in q.f])
def under(q, *parts, gap=.006, reach=.045, deep=.035):
    """What is worn under q stays under it, wherever q covers it."""
    T = surface(q); lo, hi = q.v.min(0) - reach, q.v.max(0) + reach
    for p in parts:
        if p is None: continue
        N = normals(p.v, p.f) # (an arm beside the body is not under the shirt)
        for i in np.nonzero(((p.v > lo) & (p.v < hi)).all(1))[0]:
            c, n, _, far = T.find_nearest(Vector(p.v[i]), reach)
            if c is None or n.dot(Vector(N[i])) < .25: continue
            x = Vector(p.v[i]) - c; s = x.dot(n)
            if -gap < s < deep and (x - n * s).length < .003 + .15 * abs(s): p.v[i] -= np.array(n) * (s + gap)
def clear(p, *under, gap=.003, reach=.12):
    """A strap lies on what is worn, not in it: whole rows of four corners move out together."""
    for q in under:
        T = surface(q); k = len(p.v) // 4 * 4; m = np.zeros((len(p.v), 3))
        for i in range(len(p.v)):
            c, n, _, far = T.find_nearest(Vector(p.v[i]), reach)
            if c is not None: s = (Vector(p.v[i]) - c).dot(n); m[i] = np.array(n) * max(0., gap - s)
        r = m[:k].reshape(-1, 4, 3); a = np.linalg.norm(r, axis=2).argmax(1); r = r[np.arange(len(r)), a]
        for _ in range(2): r = r * .5 + (np.concatenate([r[:1], r[:-1]]) + np.concatenate([r[1:], r[-1:]])) * .25
        p.v[:k] += np.repeat(r, 4, 0) * 1.15
def dots(d, size, step, paint, much=1.):
    """A print of our own: dots in shifted rows round the body, more of them where it is wider."""
    c = d.j[B['waist']]
    def over(p, n):
        y = p[:, 1] / step; k = np.floor(y); r = np.hypot(p[:, 0], p[:, 2] - c[2]); far = np.zeros(len(p))
        for q in np.unique(k): far[k == q] = np.median(r[k == q])
        m = np.maximum(1, np.round(2 * np.pi * far / step)); x = np.arctan2(p[:, 0], p[:, 2] - c[2]) / (2 * np.pi) * m + (k % 2) * .5; return np.broadcast_to(np.array(paint, float), (len(p), 3)), much * smooth(size, size * .7, np.hypot((x - np.floor(x) - .5) * np.maximum(r / np.maximum(far, .01), .8), y - k - .5) * step)
    return over
def checks(d, step, paint, much=.5, about=.2):
    c = d.j[B['waist']]
    def over(p, n): f = lambda q: smooth(.13, .07, np.abs(q - np.floor(q) - .5)); return np.broadcast_to(np.array(paint, float), (len(p), 3)), much * np.clip(f(p[:, 1] / step) + f(np.arctan2(p[:, 0], p[:, 2] - c[2]) * about / step), 0, 1.4)
    return over
def plain(p, *over): p.pic = p.bumps = None; p.over = list(over); return p

# ------------------------------------------------------------------ the head
def near(p, v, f, reach):
    """Where on a mesh the nearest place is, for the points that have one within reach: which, its triangle, the place in it, how far."""
    t = np.array([t for q in f for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3])) if len(set(t)) == 3]); own = np.array([(i, a) for i, q in enumerate(f) for a, t in enumerate(((q[0], q[1], q[2]), (q[0], q[2], q[3]))) if len(set(t)) == 3]); tree = BVHTree.FromPolygons(v.tolist(), t.tolist()); lo, hi = v.min(0) - reach, v.max(0) + reach; todo = np.nonzero(((p > lo) & (p < hi)).all(1))[0]; I, K, W, D = [], [], [], []
    for i in todo:
        c, _, k, far = tree.find_nearest(Vector(p[i]), reach)
        if k is None: continue
        a, b, e = v[t[k]]; M = np.stack([b - a, e - a], 1); s = np.linalg.lstsq(M, np.array(c) - a, rcond=None)[0]; I.append(i); K.append(own[k]); W.append((1 - s.sum(), *s)); D.append(far)
    return np.array(I, int), np.array(K, int).reshape(-1, 2), np.array(W).reshape(-1, 3), np.array(D)
def stamp(q, reach, dark, thick=1.):
    """A thin mesh with a picture (brows) becomes paint on what lies under it."""
    def over(p, n):
        i, k, w, far = near(p, q.v, q.f, reach); c, a = np.zeros((len(p), 3)), np.zeros(len(p))
        if len(i): u = np.array([q.uv[f] for f, _ in k]); u = np.where(k[:, 1][:, None, None] == 0, u[:, [0, 1, 2]], u[:, [0, 2, 3]]); s = q.pic((u * w[..., None]).sum(1), 0); a[i] = np.clip(s[:, 3] * thick, 0, 1) * smooth(reach, reach * .5, far); c[i] = dark
        return c, a
    return over
def face(d, skin, brows='eyebrow001', eyes='brown', lash=True, stub=0., beard=0., lips=None, dark=(.13, .095, .08), low=.19, share=2.4, scalp=(.16, .115, .10), wide=False):
    """The head and as much of the chest as a neckline may show."""
    b = d.h['base']; k = d.k = marks(d); e, m = k['eye'], k['mouth']; h = d.w[:, B['head']] + d.w[:, B['neck']]; ok = (h > .05) | (d.w[:, B['chest']] + d.w[:, [B['claL'], B['claR']] + [B['uarL'], B['uarR']] * wide].sum(1) > .3) & (d.v[:, 1] > d.j[B['neck']][1] - low) & (np.abs(d.v[:, 0]) < .19); p = bare(d, 'face', ok, skin, share, .52); p.over = []; H = d.j[B['head']][1]; c = k['c']
    if stub or beard:
        def jaw(q, n): # where a beard grows
            ax, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2] - c[2]; g = smooth(m[1] + .034, m[1] + .012, y - .34 * np.maximum(0, .072 - np.maximum(0, z))) * smooth(H - .045, H - .012, y + .40 * z) * smooth(-.03, -.012, z); mouth = smooth(1.25, .95, np.hypot(ax / .026, (y - m[1]) / .0095)); soul = smooth(.007, .004, ax) * 0; g = g * (1 - mouth) * (1 - .85 * bump(ax, .037, .013) * bump(y, m[1] + .020, .013)); f = .80 + .30 * noise(q, .0035, seed=2) + .12 * noise(q, .0014, seed=4); return np.broadcast_to(np.array(dark) * (1.5 if stub and not beard else 1.05), (len(q), 3)), np.clip(g * (stub * .42 + beard * .86) * f, 0, 1)
        p.over.append(jaw)
    if lips: p.over.append(lambda q, n: (np.broadcast_to(np.array(lips), (len(q), 3)), .62 * smooth(1.12, .90, np.hypot(q[:, 0] / .0255, (q[:, 1] - m[1]) / np.interp(np.abs(q[:, 0]), [0, .008, .026], [.0098, .0100, .0025]))) * (q[:, 2] > m[2] - .024)))
    if brows: g = part(*d.worn[brows][:3], 'brows', HAIR); p.over.append(stamp(g, .008, dark, 1.35))
    if lash: # the rim of the lids
        ring = lambda q, n, s: np.linalg.norm(q - e * (s, 1, 1), axis=1); R = np.linalg.norm(d.v[np.unique(np.array(b.quads['helper-l-eye']))] - e, axis=1).max(); p.over.append(lambda q, n: (np.broadcast_to(np.array((.10, .07, .06)), (len(q), 3)), np.clip(sum(smooth(R + .0016, R + .0002, ring(q, n, s)) for s in (1, -1)), 0, 1) * (q[:, 2] > c[2]) * .55))
    if scalp: p.scalp = scalp
    x = part(*d.worn['low-poly' if 'low-poly' in d.worn else 'high-poly'][:3], 'eyes', ASIS, share=5.); x.pic = eyepic(b.closet, eyes); x.r[:] = .10; x.bumps = None; x.c[:] = 1.6; W = np.zeros_like(x.w); W[:, B['head']] = 1; x.w = W; d.add(x); return p
def eyepic(closet, k):
    """The closet's brown is a deep red; people's eyes are lighter and warmer."""
    if 'eye-' + k not in closet.pics:
        p = closet.pics['eye-' + k] = Picture(os.path.join(os.path.dirname(closet.at['high-poly']), 'materials', k + '_eye.png'))
        for a in p.steps:
            c = a[..., :3]; iris = smooth(.35, .75, (c.max(-1) - c.min(-1)) / np.maximum(c.max(-1), 1e-4))[..., None]; g = c.max(-1, keepdims=True); a[..., :3] = c * (1 - iris) + iris * (g * (1.75, 1.05, .52) + (.02, .012, .006))
    return closet.pics['eye-' + k]
def bare(d, name, ok, skin, share=1., rough=.55, keep=False):
    """Skin where it shows, with its own picture."""
    b = d.h['base']; q, t = b.quads['body'], b.tuv['body']; hid = np.zeros(len(d.v), bool)
    if d.hide and not keep: hid[list(d.hide)] = True
    seen = d.__dict__.setdefault('shown', set()); f = [(x, y) for x, y in zip(q, t) if ok[x].all() and not hid[x].all() and tuple(x) not in seen]; seen.update(tuple(x) for x, _ in f) # no skin twice
    if not f: return None
    u, i = np.unique(np.array([x for x, _ in f]), return_inverse=True); p = Part(name, d.v[u].copy(), i.reshape(-1, 4).tolist(), d.w[u], SKIN, rough=rough, share=share); p.uv = [b.t[y] for _, y in f]; p.pk = [b.t[y].copy() for _, y in f]; p.pic, p.bumps, p.bk, p.grey = b.closet.skin(skin), None, 0, 0.; p.tint = tone(d, p.pic); return d.add(p)
def tone(d, pic):
    """The colour of the cheeks: what the game's own tone of skin stands for."""
    b = d.h['base']; k = marks(d); q = np.array(b.quads['body']); c = d.v[q].mean(1); m = (np.abs(np.abs(c[:, 0]) - .042) < .012) & (np.abs(c[:, 1] - (k['eye'][1] + k['mouth'][1]) / 2) < .014) & (c[:, 2] > k['c'][2] + .03); t = b.t[np.array(b.tuv['body'])[m]].mean(1); return np.median(pic(t, 3)[:, :3], 0)
def hands(d, skin, arms=0.):
    """arms: how much of them shows: 0 the wrists, 1 the forearms, 2 all."""
    w = d.w[:, [B['hanL'], B['hanR']]].sum(1); fa = d.w[:, [B['farL'], B['farR']]].sum(1); wr = np.minimum(np.linalg.norm(d.v - d.j[B['hanL']], axis=1), np.linalg.norm(d.v - d.j[B['hanR']], axis=1)); ok = (w > .3) | (fa > .3) & (wr < .08)
    if arms: ok |= (fa > .2) | (arms > .5) * (d.w[:, [B['uarL'], B['uarR']]].sum(1) > .3)
    return bare(d, 'hands', ok, skin, .9 if arms else 1.15, .58)
def socks(d, top, col=(.80, .79, .76)):
    """From the shoe up to top, metres over the ground."""
    b = d.h['base']; w = d.w[:, [B[a + e] for a in ('cal', 'foo', 'bal') for e in 'LR']].sum(1); ok = (w > .5) & (d.v[:, 1] < top + .03); f = [q for q in b.quads['body'] if ok[q].all() and d.v[q, 1].min() < top]; u, i = np.unique(np.array(f), return_inverse=True); f = i.reshape(-1, 4).tolist(); v = d.v[u]; n = normals(v, f); v = v + n * .0032; v[:, 1] = np.minimum(v[:, 1], top); p = Part('socks', v, f, d.w[u], ASIS, rough=.95, share=.6); p.c[:] = col; return d.add(p)
def legs(d, skin, top=9., low=-1.): w = d.w[:, [B[a + e] for a in ('thi', 'cal', 'foo', 'bal') for e in 'LR']].sum(1); return bare(d, 'legs', (w > .5) & (d.v[:, 1] < min(top, d.crotch - .01)) & (d.v[:, 1] > low), skin, .75, .55)
def hair(d, key, share=1.5, out=0., low=None, rough=.55, cut=None):
    """A head of hair with the picture of its strands; it looks see-through where they end."""
    c, v, w = d.worn[key]; p = part(c, v, w, 'hair', HAIR, cut, share=share, rough=rough, out=out, bumps=.8); p.tint = mean(p); p.grey = .55; p.veil = True; y = d.j[B['head']][1]; k = smooth(y - .015, y - .13, p.v[:, 1]); W = np.zeros_like(p.w); W[:, B['head']] = 1 - k; W[:, B['chest']] = k; p.w = W; d.add(p); f = d.parts[0]
    if getattr(f, 'scalp', None): # the skin under it is dark, or one would see it between the strands
        q = f.v; T = BVHTree.FromPolygons(p.v.tolist(), [x if len(set(x)) == 4 else list(dict.fromkeys(x)) for x in p.f]); n = normals(f.v, f.f); a = np.zeros(len(q)); c0 = d.k['c']; up = np.nonzero((q[:, 1] > d.k['mouth'][1] - .06) & ((q[:, 2] < c0[2] + .035) | (q[:, 1] > d.k['eye'][1] + .035)))[0]
        for i in up: hit = T.ray_cast(Vector(q[i] - n[i] * .012), Vector(n[i]), .045)[0]; a[i] = hit is not None
        e = np.array([(x[i], x[(i + 1) % 4]) for x in f.f for i in range(4)])
        for _ in range(2): s, m = np.zeros(len(a)), np.zeros(len(a)); np.add.at(s, e[:, 0], a[e[:, 1]]); np.add.at(m, e[:, 0], 1); a = a * .5 + s / np.maximum(m, 1) * .5
        f.paint(np.clip(a * 1.5 - .55, 0, 1), f.scalp); f.v = f.v - n * (np.clip(a * 1.6 - .8, 0, 1) * .006)[:, None]
    return p
def shoes(d, key, dye=True, socks=False, **more):
    p = wear(d, key, 'shoes', SHOE if dye else ASIS, ok=more.pop('ok', None), dye=dye, hems=False, share=more.pop('share', 1.1), rough=more.pop('rough', .5), **more); p.even = .55; d.lift = max(0., -p.v[:, 1].min()) + .001; return p # it stands on its soles

def sneakers(d, key='shoes05', kind=SHOE, sole=(.80, .79, .76)):
    """The closet's trainers in plain leather of our own, no maker's marks: a cup sole with its groove, a cap over the toes, laces, a patch at the heel."""
    p = shoes(d, key, kind == SHOE, ok=lambda k, m, t: k < 2); p.pic = p.bumps = None; v = p.v; y0 = v[:, 1].min(); p.r[:] = .5; ends = [(v[v[:, 0] * k > 0][:, 2].min(), v[v[:, 0] * k > 0][:, 2].max(), np.median(v[v[:, 0] * k > 0][:, 0])) for k in (1, -1)]
    def over(q, n):
        c = np.ones((len(q), 3)); y = q[:, 1] - y0; e = np.where((q[:, 0] > 0)[:, None], ends[0], ends[1]); L = e[:, 1] - e[:, 0]; t = (q[:, 2] - e[:, 0]) / L; x = np.abs(q[:, 0] - e[:, 2] - .012 * np.sign(q[:, 0]) * (t > .6)); line = lambda f, w: smooth(w, w * .4, np.abs(f)); up = smooth(.35, .7, n[:, 1])
        def lay(a, k): nonlocal c; c = c * (1 - np.clip(a, 0, 1)[:, None]) + np.asarray(k, float) * np.clip(a, 0, 1)[:, None]
        lay(line(t - .80 + 3. * x * x / .01 * .04, .012) * (y > .03), (.55,) * 3); lay(line(x - .023, .0028) * up * (t > .42) * (t < .76), (.55,) * 3); lay(smooth(.021, .018, x) * up * (t > .44) * (t < .74), (.62,) * 3); lay(smooth(.026, .022, x) * up * (t > .45) * (t < .74) * (np.sin(q[:, 2] * 2 * np.pi / .0125) > -.1), (1.12,) * 3) # laces over the tongue
        lay(smooth(.13, .11, t) * (y > .040), (.68,) * 3); lay(line(t - .30 - (y - .03) * 2.2, .010) * (y > .03) * (x > .012), (.70,) * 3); lay(smooth(.030, .027, y), sole); lay(line(y - .0285, .0022), (.34, .33, .31)); lay(line(y - .012, .0016), (.55, .54, .52)); return c, np.ones(len(q))
    p.over = [over]; return p

# ------------------------------------------------------------------ the two one plays
def deniz(base):
    lapel = lambda t: (np.abs(t[:, 0] - .36) < .05) & (t[:, 1] > .72) | (np.abs(t[:, 0] - .755) < .05) & (t[:, 1] > .69)
    d = person(base, 'male', .06, -.12, .30, 1.80, ['male_casualsuit05', 'shoes05', 'short01', 'high-poly', 'eyebrow009'], [('head/head-oval', .4), ('chin/chin-jaw-drop-decr', .15)], fingers=True); s = 'young_caucasian_male'; f = face(d, s, 'eyebrow009', 'brown', stub=.7); hands(d, s)
    j = wear(d, 'male_casualsuit05', 'jacket', TOP, lambda k, m, t: (k == 0) | lapel(t), coat=.5, hems='all'); j.low = .5; j.shade(1 + 1.3 * smooth(.15, .55, -normals(j.v, j.f)[:, 1])); # (the thick edge of the collar)
    w = wear(d, 'male_casualsuit05', 'shirt', ASIS, lambda k, m, t: (k > 1) & ~lapel(t), dye=False, share=.7); w.pic = None; w.c[:] = (.62, .59, .53); t = wear(d, 'male_casualsuit05', 'trousers', LEGS, lambda k, m, t: k == 1); under(j, w, t); under(w, t, f); sneakers(d); hair(d, 'short01'); return d
def ada(base):
    d = person(base, 'female', .06, -.25, .15, 1.70, ['toigo_female_suit_2', 'female_casualsuit01', 'toigo_ankle_boots_female', 'ponytail01', 'high-poly', 'eyebrow002'], [('head/head-oval', .5)], fingers=True); s = 'young_caucasian_female'; f = face(d, s, 'eyebrow002', 'brown', lips=(.86, .42, .40)); hands(d, s)
    j = wear(d, 'toigo_female_suit_2', 'jacket', TOP, lambda k, m, t: k == 0, coat=.5, out=.004, grey=1., hems=False); w = wear(d, 'toigo_female_suit_2', 'shirt', ASIS, lambda k, m, t: (k == 2) | (k == 4) | (k == 5), dye=False, share=.7); w.c[:] = .72; t = wear(d, 'female_casualsuit01', 'trousers', LEGS, lambda k, m, t: k == 1); under(j, w, t); under(w, f); shoes(d, 'toigo_ankle_boots_female'); hair(d, 'ponytail01'); return d
HEROES = dict(deniz=deniz, ada=ada)

# ------------------------------------------------------------------ the ten of the pavements
def hoodie(base):
    d = person(base, 'male', 0, -.2, .15, 1.79, ['toigo_fisherman_sweater', 'male_casualsuit04', 'shoes05', 'short04', 'low-poly', 'eyebrow008'], [('head/head-rectangular', .4), ('nose/nose-scale-vert-incr', .3)], bare=['toigo_fisherman_sweater']); s = 'young_caucasian_male2'; f = face(d, s, 'eyebrow008', stub=.5, low=.09); hands(d, s); p = wear(d, 'toigo_fisherman_sweater', 'sweater', TOP, grey=.8, coat=.5); t = wear(d, 'male_casualsuit04', 'trousers', LEGS, lambda k, m, t: k == 0); under(p, t, f); sneakers(d); hair(d, 'short04'); pack(d, p); return d
def pack(d, *worn):
    """What a student carries on both shoulders."""
    c = d.j[B['chest']]; z = d.torso[(np.abs(d.torso[:, 1] - c[1]) < .1)][:, 2].min() - .03
    pk = d.solid('pack', box((0, c[1] + .09, z - .075), (.30, .42, .17), .45, 20), 'chest', BAG, (1, 1, 1), .75); pk.shade(1 - .3 * bump(pk.v[:, 1], c[1] + .05, .004) - .2 * bump(np.abs(pk.v[:, 0]), .11, .004)); d.add(pk); d.add(d.solid('pocket', box((0, c[1] - .0, z - .165), (.23, .19, .05), .5, 14), 'chest', BAG, (.92, .92, .92), .75))
    for k in (1, -1): carry(d, k, z); clear(d.parts[-1], *worn)
def shirt(base):
    d = person(base, 'male', .25, .25, .05, 1.76, ['male_casualsuit03', 'toigo_wool_pants', 'shoes01', 'short02', 'low-poly', 'eyebrow009'], [('head/head-round', .4), ('nose/nose-hump-incr', .4)]); s = 'middleage_caucasian_male'; f = face(d, s, 'eyebrow009', beard=.9); hands(d, s); p = wear(d, 'male_casualsuit03', 'shirt', TOP, lambda k, m, t: k == 0, grey=1., coat=.5); t = wear(d, 'toigo_wool_pants', 'trousers', LEGS); under(p, t, f); under(t, shoes(d, 'shoes01', grey=.8), gap=.004); hair(d, 'short02'); return d
def suit(base):
    d = person(base, 'male', .4, .05, .1, 1.81, ['toigo_male_suit_3', 'shoes04', 'short04', 'low-poly', 'eyebrow007'], [('head/head-square', .3), ('nose/nose-scale-depth-incr', .3)]); s = 'middleage_caucasian_male'; f = face(d, s, 'eyebrow007', stub=.25, low=.07); hands(d, s); j = wear(d, 'toigo_male_suit_3', 'jacket', LEGS, lambda k, m, t: k == 0, coat=.5, grey=.7, hems=False); t = wear(d, 'toigo_male_suit_3', 'trousers', LEGS, lambda k, m, t: k == 1, grey=.7); w = wear(d, 'toigo_male_suit_3', 'shirt', ASIS, lambda k, m, t: k == 2, dye=False, hems=False); w.c[:] = .8; wear(d, 'toigo_male_suit_3', 'tie', TOP, lambda k, m, t: k == 3, grey=.6, hems=False); under(j, w, t); under(w, f); under(t, shoes(d, 'shoes04', grey=1.), gap=.004); hair(d, 'short04'); return d
def elder(base):
    d = person(base, 'male', .95, .45, -.25, 1.69, ['toigo_male_suit_3', 'toigo_wool_pants', 'shoes04', 'short02', 'low-poly', 'eyebrow005'], [('nose/nose-hump-incr', .5), ('ears/?-ear-scale-incr', .3)]); s = 'old_caucasian_male'; f = face(d, s, 'eyebrow005', stub=.35, dark=(.75, .72, .70), low=.07); hands(d, s); j = wear(d, 'toigo_male_suit_3', 'jacket', TOP, lambda k, m, t: k == 0, coat=.5, grey=1., hems=False); j.over = [checks(d, .045, (.62, .60, .58), .45)]; w = wear(d, 'toigo_male_suit_3', 'shirt', ASIS, lambda k, m, t: k == 2, dye=False, hems=False); w.pic = None; w.c[:] = (.50, .53, .56); t = wear(d, 'toigo_wool_pants', 'trousers', LEGS); under(j, w, t); under(w, f); under(t, shoes(d, 'shoes04', grey=1.), gap=.004); hair(d, 'short02', cut=lambda k, m, t: (m[:, 1] < d.k['c'][1] + .016) & (m[:, 2] < d.k['c'][2] + .045)); cap(d); tash(d); return d
def tash(d): e, m = d.k['eye'], d.k['mouth']; g = [[(x, m[1] + .0115 - .004 * abs(x) / .03 + .0085 * math.sin(a) * (1.1 - abs(x) / .034), m[2] - .008 - 8. * x * x + .0075 * math.cos(a) * (1.1 - abs(x) / .034)) for a in np.linspace(0, 6.283, 8, False)] for x in np.linspace(-.03, .03, 13)]; return d.add(d.solid('tash', g, 'head', HAIR, (.95, .95, .95), .8))
def jeans(base):
    d = person(base, 'female', 0, -.2, .05, 1.67, ['female_casualsuit01', 'shoes05', 'long01', 'low-poly', 'eyebrow001'], [('head/head-oval', .4), ('nose/nose-scale-vert-decr', .2)]); s = 'young_caucasian_female2'; f = face(d, s, 'eyebrow001', lips=(.88, .44, .42)); h = hands(d, s, 2); p = wear(d, 'female_casualsuit01', 'shirt', TOP, lambda k, m, t: k == 0, grey=1., coat=.5); p.pic, p.bumps = Picture(os.path.join(d.worn['female_casualsuit01'][0].d, 'female_casualsuit01_ao.png')), None; p.tint = mean(p); t = wear(d, 'female_casualsuit01', 'trousers', LEGS, lambda k, m, t: k == 1); under(p, t, f, h); sneakers(d); hair(d, 'long01'); bag(d, -1, 'tote'); clear(d.parts[-1], p); return d
def dress(base):
    d = person(base, 'female', .12, 0, 0, 1.66, ['toigo_camisole_dress_with_full_skirt', 'toigo_ballet_flats', 'toigo_inverted_bob', 'low-poly', 'eyebrow003'], [('head/head-diamond', .3)], bare=['toigo_ballet_flats']); s = 'young_caucasian_female'; f = face(d, s, 'eyebrow003', lips=(.86, .26, .28), low=.24, wide=True); h = hands(d, s, 2); l = legs(d, s); p = plain(wear(d, 'toigo_camisole_dress_with_full_skirt', 'dress', TOP, skirt=.12, hems=False), dots(d, .011, .046, (1.9, 1.85, 1.7), .85)); under(p, f, h, l, gap=.004); q = shoes(d, 'toigo_ballet_flats'); under(q, l, gap=.003); hair(d, 'toigo_inverted_bob'); return d
def coat(base):
    d = person(base, 'female', .35, 0, 0, 1.70, ['toigo_female_double-breasted_suit', 'toigo_ankle_boots_female', 'toigo_curled_under_bob_with_bangs', 'low-poly', 'eyebrow004'], [('head/head-rectangular', .2), ('nose/nose-hump-incr', .2)], bare=['toigo_female_double-breasted_suit']); s = 'middleage_caucasian_female'; f = face(d, s, 'eyebrow004', lips=(.82, .40, .38)); hands(d, s); j = wear(d, 'toigo_female_double-breasted_suit', 'jacket', TOP, lambda k, m, t: k == 1, coat=.5, grey=.8, hems=False); t = wear(d, 'toigo_female_double-breasted_suit', 'trousers', LEGS, lambda k, m, t: k == 0, grey=.8); w = wear(d, 'toigo_female_double-breasted_suit', 'shirt', ASIS, lambda k, m, t: (k == 2) | (k == 4), dye=False, hems=False); w.pic = None; w.c[:] = .74; under(j, w, t); under(w, f); under(t, shoes(d, 'toigo_ankle_boots_female'), gap=.004); hair(d, 'toigo_curled_under_bob_with_bangs'); bag(d, -1, 'hand'); clear(d.parts[-1], j); return d
def granny(base):
    d = person(base, 'female', .95, .45, -.2, 1.58, ['toigo_fisherman_sweater', 'toigo_long_full_skirt', 'shoes04', 'toigo_curled_under_bob', 'low-poly', 'eyebrow006'], [('head/head-round', .4)], bare=['shoes04', 'toigo_fisherman_sweater']); s = 'old_caucasian_female'; f = face(d, s, 'eyebrow006', lips=(.78, .34, .34), dark=(.50, .44, .40), low=.09); hands(d, s); l = legs(d, s, .3); k = plain(wear(d, 'toigo_long_full_skirt', 'skirt', LEGS, skirt=.12, hems=False, out=.004), checks(d, .07, (.55, .55, .55), .5)); p = wear(d, 'toigo_fisherman_sweater', 'sweater', TOP, grey=.8, coat=.5); under(k, p, f, deep=.06); under(p, f); q = shoes(d, 'shoes04', grey=1.); under(q, l, gap=.003); hair(d, 'toigo_curled_under_bob'); bag(d, 1, 'hand'); clear(d.parts[-1], p); return d
def runner(base):
    d = person(base, 'male', .1, -.35, .4, 1.80, ['elvs_crude_t-shirt_male', 'shoes05', 'short01', 'low-poly', 'eyebrow010'], [('head/head-diamond', .3)], bare=['shoes05', 'elvs_crude_t-shirt_male']); s = 'young_caucasian_male'; f = face(d, s, 'eyebrow010', stub=.6, low=.24, wide=True); h = hands(d, s, 2); l = legs(d, s, low=.10); t = d.trousers('shorts', end=.36, ease=.012, width=lambda k: .098 + 0 * k, seed=14, taper=.02, stack=0); u = d.spine.coords(t.v)[1]; t.paint(bump(np.abs(np.abs(u) - 1.57), 0, .10), (2., 2., 2.)); d.hemmed(t); p = wear(d, 'elvs_crude_t-shirt_male', 'shirt', TOP, grey=1., coat=.5); under(p, t, f, h); under(t, l, gap=.004); c = socks(d, .15); under(c, l, gap=.005); q = sneakers(d, sole=(.9, .9, .88)); under(q, c, gap=.003); hair(d, 'short01'); return d
def jogger(base):
    d = person(base, 'female', .05, -.3, .3, 1.69, ['joepal_crude_t-shirt_female', 'female_sportsuit01', 'shoes05', 'ponytail01', 'low-poly', 'eyebrow011'], [('head/head-oval', .3), ('nose/nose-scale-horiz-decr', .2)], bare=['shoes05', 'joepal_crude_t-shirt_female', 'female_sportsuit01']); s = 'young_caucasian_female'; f = face(d, s, 'eyebrow011', low=.24, wide=True); h = hands(d, s, 2); l = legs(d, s, .3, .08); t = wear(d, 'female_sportsuit01', 'trousers', LEGS, lambda k, m, t: k == 1, grey=1.); p = wear(d, 'joepal_crude_t-shirt_female', 'shirt', TOP, grey=1., coat=.5); under(p, t, f, h); under(t, l, gap=.003); c = socks(d, .13); under(c, l, gap=.005); q = sneakers(d, sole=(.9, .9, .88)); under(q, c, gap=.003); hair(d, 'ponytail01'); return d
ALL = dict(hoodie=hoodie, shirt=shirt, suit=suit, elder=elder, jeans=jeans, dress=dress, coat=coat, granny=granny, runner=runner, jogger=jogger)
