"""What makes a shell a car: seals and mouldings, lamps behind clear covers, grilles, lips round the arches, wipers, handles,
letters. Everything lies on the body: it is drawn in a view (side, front, rear, top) and laid on the field."""
import math
import bpy
import numpy as np
from .fields import poly, roundline, bend, rim, grad
from .shell import Piece, side, front, rear, top, mir, BLACK, RUBBER, DARK, CHROME, STEEL
from .bits import Bit, eye

RED, AMBER, WARM, ICE = (.42, .012, .012), (.72, .22, .02), (.80, .78, .70), (.86, .90, .96)
VIEW = dict(side=side, front=front, rear=rear, top=top)
SEAL = [(-.007, -.006), (-.0065, .001), (-.003, .0032), (.003, .0032), (.0065, .001), (.007, -.006)]
def strip(w, h, base=-.004): return [(-w / 2, base), (-w / 2, h * .55), (-w * .34, h), (w * .34, h), (w / 2, h * .55), (w / 2, base)]
def shut(kind, pts): return kind == 'side'

def window(sh, m, kind, pts, r, z0, frit=.022, seal=RUBBER, w=.012, h=.003, rough=.55, sink=-.004, col=(1, 1, 1), tint=0):
    """Glass with its black printed border and the moulding that holds it."""
    f = VIEW[kind](poly(pts, r), z0); g = sh.framed(f, frit, dict(mat='trim', col=(.010, .010, .011), rough=.08, lift=sink, skirt=0, dens=.8), mat='glass', col=col, glow=tint, rough=.05, lift=sink - .0008, skirt=0, dens=.8)
    if seal is not None: sh.sweep(kind, roundline(pts, r + frit) if r else pts, strip(w, h), m['trim'], seal, 0, rough, closed=True, both=kind == 'side', step=.03)
    return g

def bowl(sh, m, kind, pts, r, z0, deep=.05, col=(.016, .016, .018), rough=.3, cover=True, tint=1, ccol=(1, 1, 1), bezel=(.02, .02, .022), both=True, sink=-.0015, w=.007):
    """An opening with a dark bowl behind it and, for a lamp, a clear cover flush with the body."""
    q = sh.take(VIEW[kind](poly(pts, r), z0), mat='glass' if cover else 'trim', col=ccol, glow=tint, rough=.03, lift=sink, skirt=0, dens=1.6); b = Piece(q.V.copy(), q.T.copy(), 'trim', col, 0, rough, -deep, -(deep - .001), 1.2); sh.out.append(b)
    if not cover: sh.out.remove(q)
    if bezel is not None: sh.sweep(kind, roundline(pts, r), [(-w * .6, -.010), (-w * .5, .0006), (0, .0014), (w * .5, .0006), (w * .6, -.010)], m['trim'], bezel, 0, .35, closed=True, both=both, step=.02)
    return b

def net(sh, m, kind, pts, r, pitch=.034, w=.0055, lift=-.02, col=(.05, .05, .054), rough=.3, slant=.55, bow=.004, half=True):
    """Crossed wires behind an opening: a sports grille."""
    f = poly(pts, r); P = np.asarray(pts, float); lo, hi = P.min(0), P.max(0); T = m['trim']; ca = math.cos(slant), math.sin(slant)
    for e in (1, -1):
        d = np.array([ca[0], ca[1] * e]); n = np.array([-d[1], d[0]]); c = [np.dot(n, q) for q in (lo, hi, (lo[0], hi[1]), (hi[0], lo[1]))]; L = np.linalg.norm(hi - lo)
        for k in range(int(math.floor(min(c) / pitch)), int(math.ceil(max(c) / pitch)) + 1):
            o = n * (k + .5) * pitch + d * np.dot(d, (lo + hi) / 2); t = np.linspace(-L, L, 400); q = o + t[:, None] * d; ok = f(q[:, 0], q[:, 1]) < 0
            if half: ok &= q[:, 0] >= 0
            i = np.nonzero(ok)[0]
            if len(i) > 3: sh.stripe(kind, [q[i[0]], q[i[-1]]], w, T, col, 0, rough, lift, bow, step=.07, both=half)

def slats(sh, m, kind, ys, x0, x1, prof, col, rough, half=True, step=.04, ends=True):
    """Lying bars across an opening; x0 and x1 by height."""
    for y in ys: a, b = (q(y) if callable(q) else q for q in (x0, x1)); sh.sweep(kind, [(a, y), (b, y)], prof, m['trim'], col, 0, rough, both=half, step=step, ends=ends)

def lips(s, sh, m, lean=.25, w=.020, h=.0045, mat='paint', col=(1, 1, 1), rough=.3, deep=.034, y0=None):
    """The folded edge of the sheet metal round the wheels."""
    y0 = (y0 if y0 is not None else max(sh.low, .15)) + .004; g = lambda e: (lambda a, b: np.where(b > s.yw, np.hypot(a - e * s.base / 2, b - s.yw), np.abs(a - e * s.base / 2) - lean * (s.yw - b)))
    for e in (1, -1):
        z = e * s.base / 2; r = s.ra + .001; d = lean * (s.yw - y0); pts = [(z + r + d, y0), (z + r + d * .5, (y0 + s.yw) / 2)] + [(z + math.cos(t) * r, s.yw + math.sin(t) * r) for t in np.linspace(0, math.pi, 36)] + [(z - r - d * .5, (y0 + s.yw) / 2), (z - r - d, y0)]
        sh.sweep('side', pts, [(w, -.0004), (w * .8, h * .55), (w * .5, h), (w * .15, h), (.0, h * .5), (-.002, -h), (-.002, -deep)], m[mat], col, 0, rough, away=g(e), step=.03, sharp=50)

def wiper(sh, m, foot, tip, blade=.52, turn=.18, kind='front', col=(.014, .014, .015)):
    """A wiper at rest: an arm from its foot in the scuttle and the blade it holds, both lying on the glass."""
    f, t = np.array(foot), np.array(tip); T = m['trim']; d = (t - f) / np.linalg.norm(t - f); c, q = math.cos(turn), math.sin(turn); v = np.array([d[0] * c - d[1] * q, d[0] * q + d[1] * c]); n = 9
    sh.sweep(kind, bend([f, (f + t) / 2, t], 4), [(-.008, .004), (-.006, .014), (.006, .014), (.008, .004)], T, col, 0, .5, both=False, taper=[1, .7, .5], step=.05, ends=True); sh.sweep(kind, [t - v * blade * .5, t + v * blade * .5], [(-.006, .0005), (-.004, .010), (0, .013), (.004, .010), (.006, .0005)], T, col, 0, .55, both=False, taper=[.4, 1, 1, .4], step=.05, ends=True)

def handle(p, t, z, y, sh, L=.21, col=(1, 1, 1), h=.024, out=.008, chrome=False, cap=True):
    """A door handle in the car's colour before its hollow; p, t: Bits for the paint and the trim."""
    x = float(sh.cast('side', z, y)[0][0]); b = t if chrome else p; b.box((z, x + out, y), (L, .014, h), CHROME if chrome else col, 0, .12 if chrome else .3, 0, .006)
    if cap: t.box((z + L * .5 + .018, x - .001, y), (.026, .010, h * .92), CHROME if chrome else (.03, .03, .032), 0, .2, 0, .004)

def letters(sh, m, kind, text, at, size, col=CHROME, rough=.12, thick=.0035, both=False, bold=0.0, space=1.0, tree=None):
    """Raised letters; at = the middle of their foot in the view."""
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = text; cu.size = size; cu.align_x = 'CENTER'; cu.resolution_u = 3; cu.offset = bold; cu.space_character = space; ob = bpy.data.objects.new('t', cu); bpy.context.scene.collection.objects.link(ob); dg = bpy.context.evaluated_depsgraph_get(); me = ob.evaluated_get(dg).to_mesh(); me.calc_loop_triangles(); U = np.array([v.co[:2] for v in me.vertices]); T = np.array([t.vertices for t in me.loop_triangles]); ob.to_mesh_clear(); bpy.data.objects.remove(ob); e = -1 if kind == 'rear' else 1; H = []
    if kind == 'side': e = -1 # read from the driver's side: ahead is to the left
    for u, v in U: h, _ = sh.cast(kind, at[0] + e * u, at[1] + v, tree); H.append(h if h is not None else (0, 0, 0))
    H = np.array(H, float); K = np.round(U / 1e-6).astype(int); _, f, inv = np.unique(K, axis=0, return_index=True, return_inverse=True); inv = inv.reshape(-1); H = H[f]; T = inv[T]; E = np.where(H[:, :1] < 0, -1, 1) ** np.array([1, 0, 0]); N = grad(sh.f, H * E, 6e-3) * E; N /= np.linalg.norm(N, axis=1, keepdims=True); g = np.cross(H[T[:, 1]] - H[T[:, 0]], H[T[:, 2]] - H[T[:, 0]]); T = T if (g * N[T[:, 0]]).sum() > 0 else T[:, ::-1]; m['trim'].add(H + N * thick, N, col, (0, rough), T, both); E = rim(T); a, b = H[E[:, 0]], H[E[:, 1]]; na, nb = N[E[:, 0]], N[E[:, 1]]; o = np.cross(b - a, na); o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9); k = len(E); i = np.arange(k); m['trim'].add(np.concatenate([a + na * thick, b + nb * thick, b, a]), np.concatenate([o] * 4), col, (0, rough), np.concatenate([np.stack([i, i + k * 3, i + k * 2], 1), np.stack([i, i + k * 2, i + k], 1)]), both)

def emblem(sh, m, kind, a, b, r, field=(.02, .05, .12)):
    """The mark of the game's own maker: three gusts of wind on a dark disc in a bright ring."""
    T = m['trim']; sh.dot(kind, a, b, r, T, CHROME, 0, .08, .001, .004, 28, a > 1e-6); sh.dot(kind, a, b, r * .80, T, field, 0, .12, .0052, .0008, 28, a > 1e-6)
    for i, (y, w) in enumerate(((.30, .85), (0, 1.12), (-.30, .72))): sh.stripe(kind, bend([(a - r * w * .5, b + r * (y - .06)), (a - r * .1, b + r * (y + .07)), (a + r * w * .5, b + r * (y + .02))], 4), [r * .05, r * .16, r * .06], T, CHROME, 0, .1, .0066, .0012, both=False)

def place(sh, kind, a, b, back=0.0):
    """(l, w, h) of a point on the body seen in a view, `back` metres behind the surface along the view."""
    h = sh.cast(kind, a, b)[0]; d = {'front': (0, 0, -1), 'rear': (0, 0, 1), 'side': (-1, 0, 0), 'top': (0, -1, 0)}[kind]; h = np.array(h) + np.array(d) * back; return (float(h[2]), float(h[0]), float(h[1]))

def recess(sh, kind, pts, r, z0, deep=.012): # a painted hollow, for a number plate
    return sh.take(VIEW[kind](poly(pts, r), z0), mat='paint', rough=.3, lift=-deep, skirt=-deep, dens=1.0, gaps=True)

def fin(p, sh, z, L=.17, H=.062, W=.052):
    """The aerial on the roof."""
    G = []; y = float(sh.cast('top', 0, z)[0][1]); n = 9
    for i in range(n + 1):
        t = i / n; h = H * min(1, t * 1.25) ** 1.35 * (1 if t < .86 else 1 - ((t - .86) / .14) ** 2 * .45); w = W * .5 * math.sin(math.pi * min(1, .12 + t * .80)) ** .7; l = z + L * (.5 - t); G.append([(l, w * math.cos(a) ** 1 if a <= math.pi else 0, y - .006 + h * math.sin(a) ** .55) for a in np.linspace(0, math.pi, 12)])
    p.sheet(np.array(G), (1, 1, 1), 0, .3, True, (True, True))

def tailpipe(b, sh, w, h, r=.045, out=.018, kind='rear', col=CHROME, flat=1.0):
    z = place(sh, kind, w, h)[0]; b.turn([(.09, r * .98), (.0, r), (-out, r * 1.02), (-out - .004, r * .98), (-out - .002, r * .90), (.02, r * .86), (.09, r * .84)], (z, w, h), (1, 0, 0), col, 28, 0, .12, [col, col, col, col, (.10, .10, .105), BLACK]); b.turn([(.085, r * .86), (.085, 0)], (z, w, h), (1, 0, 0), (.004, .004, .004), 28, 0, .95)
