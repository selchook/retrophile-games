"""The inside of a car as its driver sees it: dashboard, clocks under a hood, screen, vents, switches, door cards, visors, the
mirror, steering column and wheel. (l, w, h) = ahead, to the driver's left, up. The second number of a face's (glow, rough)
pair is how rough it is; the first one names what the game's shader adds: 2 the middle screen, 13 small lights that come on at
night, 14 leather grain, 15 wood, 16 carbon weave, 17 woven cloth."""
import math
import numpy as np
from .bits import Bit
from .shell import BLACK, DARK, CHROME, STEEL
SOFT, WOOD, WEAVE, CLOTH, LIT = 14, 15, 16, 17, 13

class Room:
    """Where the lining is, seen from inside."""
    def __init__(s, shape, gap=.040): s.f, s.gap = shape, gap
    def hit(s, P, D, far, n=48):
        P, D = np.broadcast_arrays(np.atleast_2d(np.asarray(P, float)), np.atleast_2d(np.asarray(D, float))); t = np.linspace(0, far, n); F = np.stack([s.f(P + D * k) + s.gap for k in t]); up = F > 0; i = np.where(up.any(0), up.argmax(0), n - 1); a, b = t[np.maximum(i - 1, 0)], t[i]
        for _ in range(12): m = (a + b) / 2; o = s.f(P + D * m[:, None]) + s.gap > 0; b = np.where(o, m, b); a = np.where(o, a, m)
        return a
    def side(s, l, h): l, h = np.broadcast_arrays(np.asarray(l, float), np.asarray(h, float)); return s.hit(np.stack([np.zeros(l.size), h.ravel(), l.ravel()], 1), (1, 0, 0), 1.2).reshape(l.shape)
    def front(s, w, h, l0=.1): w, h = np.broadcast_arrays(np.asarray(w, float), np.asarray(h, float)); return l0 + s.hit(np.stack([w.ravel(), h.ravel(), np.full(w.size, l0)], 1), (0, 0, 1), 1.6, 64).reshape(w.shape)
    def roof(s, l, w, h0=.95): return h0 + float(s.hit((w, h0, l), (0, 1, 0), 1.2)[0])

class Spot:
    """A place to fix things to: x along the car's width (to the left), y up along the surface, z out of it."""
    def __init__(s, o, y=(0, 0, 1), z=(-1, 0, 0), x=None):
        s.o = np.asarray(o, float); s.z = np.asarray(z, float); s.z = s.z / np.linalg.norm(s.z); x = np.cross(np.asarray(y, float), s.z) if x is None else np.asarray(x, float); s.x = x / np.linalg.norm(x); s.x = s.x if s.x[1] > 0 or abs(s.x[1]) < .3 else -s.x; s.y = np.cross(s.z, s.x); s.y = s.y / np.linalg.norm(s.y); s.y = s.y if s.y @ np.asarray(y, float) > 0 else -s.y
    def at(s, x, y, z=0.0): return s.o + np.multiply.outer(np.asarray(x, float), s.x) + np.multiply.outer(np.asarray(y, float), s.y) + np.multiply.outer(np.asarray(z, float), s.z)
    def on(s, x, y, z=0.0): q = Spot.__new__(Spot); q.o, q.x, q.y, q.z = s.at(x, y, z), s.x, s.y, s.z; return q

def rr(w, h, r, k=5):
    """A rounded rectangle."""
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4); o = []
    for cx, cy, a in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)): o += [(cx + r * math.cos(math.radians(a + 90 * i / k)), cy + r * math.sin(math.radians(a + 90 * i / k))) for i in range(k + 1)]
    return np.array(o)
def slab(b, S, w, h, z0, z1, col, glow=0, rough=.5, r=.006, bevel=.0015, dome=0.0, k=4):
    """A plate with rounded corners and a soft edge, from z0 to z1 over the surface; dome: how much its middle stands up."""
    R = [S.at(*rr(w, h, r, k).T, z0), S.at(*rr(w, h, r, k).T, z1 - bevel), S.at(*rr(w - bevel * .6, h - bevel * .6, r, k).T, z1 - bevel * .3), S.at(*rr(w - bevel * 2, h - bevel * 2, max(r - bevel, .0005), k).T, z1)]
    if dome: R += [S.at(*rr(w * q, h * q, max(r * q, .0005), k).T, z1 + dome * (1 - q * q)) for q in (.86, .66, .4, .12)]
    b.sheet(np.array(R), col, glow, rough, True, (True, True))
def frame(b, S, w, h, t, z0, z1, col, rough=.12, r=.008, glow=0, k=4):
    """A rim round an opening, t wide."""
    a, i = rr(w, h, r, k), rr(w - 2 * t, h - 2 * t, max(r - t, .0008), k); b.sheet(np.array([S.at(*a.T, z0), S.at(*a.T, z1 - t * .3), S.at(*(a * .75 + i * .25).T, z1), S.at(*(a * .25 + i * .75).T, z1), S.at(*i.T, z1 - t * .3), S.at(*i.T, z0)]), col, glow, rough, True, away=tuple(S.at(0, 0, z0)))
def disc(b, S, prof, col, rough=.3, n=24, glow=0): b.turn([(z, r) for z, r in prof], tuple(S.o), tuple(S.z), col, n, glow, rough, up=tuple(S.y))
def knob(b, S, r, deep, col=DARK, rim=CHROME, n=24):
    disc(b, S, [(0, r * 1.18), (.002, r * 1.18), (.0025, r * 1.02)], rim, .15, n); disc(b, S, [(.001, r), (deep * .8, r * .94), (deep, r * .82), (deep * .97, 0)], col, .45, n); slab(b, S.on(0, r * .55, deep * .99), .0022, r * .5, 0, .0008, (.85, .85, .82), LIT, .5, .0004, .0003, k=1)
def vent(b, S, w, h, trim=CHROME, slats=4, r=.008, rough=.14):
    """An air vent: a rim, a dark mouth, turned blades, the little wheel in the middle."""
    slab(b, S, w - .002, h - .002, -.004, .0008, (.006, .006, .007), 0, .9, r, .0004); frame(b, S, w, h, .0035, -.002, .0055, trim, rough, r)
    for i in range(slats): y = (i + .5) / slats * (h - .010) - (h - .010) / 2; q = Spot(S.at(0, y, .0022), S.y * .82 + S.z * .57, S.z * .82 - S.y * .57, S.x); slab(b, q, w - .009, h / slats * .62, -.0008, .0008, (.030, .031, .034), 0, .5, .0008, .0006, k=1)
    slab(b, S.on(0, 0, .004), .012, h * .30, 0, .0035, (.05, .05, .055), 0, .4, .002, .001, k=2); slab(b, S.on(0, 0, .0075), .009, .0016, 0, .0006, trim, 0, .2, .0005, .0003, k=1)
def jet(b, S, r, trim=CHROME, rough=.14):
    """A round vent, its blades like a turbine's."""
    disc(b, S, [(-.002, r * .92), (-.012, r * .80), (-.014, 0)], (.006, .006, .007), .9, 32); disc(b, S, [(-.002, r * 1.06), (.004, r * 1.05), (.0065, r), (.005, r * .92), (-.002, r * .89)], trim, rough, 40)
    for i in range(9):
        a = 2 * math.pi * i / 9; e = np.array([math.cos(a), math.sin(a)]); q = np.array([-e[1], e[0]]); b.sheet(np.array([S.at(*(e * r * k + q * r * f * g), z) for k, f in ((.24, .10), (.90, .20)) for g, z in ((-1, -.006), (1, .002))]).reshape(2, 2, 3), (.035, .036, .04), 0, .45, False, to=tuple(S.at(0, 0, 1)))
    disc(b, S, [(-.004, r * .30), (.004, r * .29), (.0065, r * .22), (.0065, 0)], DARK, .4, 20); disc(b, S, [(.0062, r * .16), (.0072, r * .14), (.0072, 0)], trim, .15, 16)
def keys(b, S, n, w, h, gap, col=(.028, .029, .032), lit=(.8, .8, .78), rough=.35):
    """A row of switches, a small light on each."""
    for i in range(n): x = (i - (n - 1) / 2) * (w + gap); slab(b, S.on(x, 0), w, h, 0, .0032, col, 0, rough, .0022, .0012, k=2); slab(b, S.on(x, h * .10, .0032), w * .34, h * .16, 0, .0005, lit, LIT, .5, .0006, .0002, k=1); slab(b, S.on(x, -h * .26, .0032), w * .22, h * .05, 0, .0004, (.9, .5, .15), LIT, .5, .0003, .0002, k=1)
def smooth(P, n=5):
    """A curve through the points."""
    P = np.asarray(P, float)
    if len(P) < 3: return P
    Q = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]); o = []
    for i in range(1, len(Q) - 2):
        a, c, d, e = Q[i - 1:i + 3]
        for t in np.arange(n) / n: o.append(.5 * (2 * c + (d - a) * t + (2 * a - 5 * c + 4 * d - e) * t * t + (3 * c - a - 3 * d + e) * t ** 3))
    return np.array(o + [P[-1]])

class Dash:
    """The dashboard from door to door: its section as bands of (behind the edge, above the top), each a material."""
    def __init__(s, b, R, l, top, bands, eye, wrap=.05, n=41, bow=.03):
        s.G = []; u = np.linspace(-1, 1, n); u = np.sign(u) * np.abs(u) ** .85
        for pts, (col, glow, rough), m, into in bands:
            pr = smooth(pts, m); L = l + pr[None, :, 0] - wrap * np.abs(u[:, None]) ** 4 + bow * (1 - u[:, None] ** 2) * 0; H = np.broadcast_to(top + pr[None, :, 1], L.shape); W = u[:, None] * np.maximum(R.side(L, np.minimum(H, top - .01)) - .024, .3)
            if pr[0, 0] > .2: far = R.front(W, H) - .004; L = np.minimum(L, far)
            G = np.stack([L, W, H], -1); into.sheet(G, col, glow, rough, False, to=eye); s.G.append(G)
        E = np.concatenate([G[-1] for G in s.G]); c = np.broadcast_to(E.mean(0), E.shape); b.sheet(np.stack([E, c]), (.03, .03, .032), 0, .8, to=(l, 4, top)) # its side, seen when the door is open
        s.eye = np.array(eye)
    def spot(s, band, w, v):
        """The place at w across and v (0 top .. 1 bottom) down a band."""
        G = s.G[band]; j = v * (G.shape[1] - 1); j0 = min(int(j), G.shape[1] - 2); g = G[:, j0] * (1 - j + j0) + G[:, j0 + 1] * (j - j0); i = int(np.clip(np.searchsorted(g[:, 1], w) - 1, 0, len(g) - 2)); t = (w - g[i, 1]) / (g[i + 1, 1] - g[i, 1]); o = g[i] * (1 - t) + g[i + 1] * t; y = G[i, j0] - G[i, j0 + 1]; x = g[i + 1] - g[i]; z = np.cross(x, y); z = z if z @ (s.eye - o) > 0 else -z; return Spot(o, y, z, x)
    def seam(s, b, band, v, col, r=.0011, lift=.0012, skip=None):
        """A line of stitches."""
        G = s.G[band]; j = min(int(v * (G.shape[1] - 1)), G.shape[1] - 2); P = [s.spot(band, w, v).at(0, 0, lift) for w in G[1:-1, j, 1] if not (skip and skip[0] < w < skip[1])]; b.bar(P, r, col, 4, 0, .8)

def hood(b, dial, top, col, power=.46, side=.022, over=.018, reach=.022, deep=.20, seam=None, rough=.75):
    """The clocks' hood: an arch over them that runs out into the dashboard, dark inside."""
    l, w, h, W, H, lean = dial; base = top - .014; hw = W / 2 + side; hh = h + H / 2 + over - base; a = np.linspace(0, math.pi, 25); c, s = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** power, np.abs(np.sin(a)) ** power; row = lambda dl, k, sh=1.0, dn=0.0: np.stack([np.full(25, l + dl) - .012 * (1 - s), w + hw * sh * c, base + (hh * k - dn) * s], 1)
    b.sheet(np.array([row(-reach + .004, 1, .985, .006), row(-reach, 1, .997, .001), row(-reach + .003, 1), row(-reach + .03, 1.01), row(0, 1.0), row(.05, .93), row(.10, .74), row(.15, .46), row(deep, .02, 1.02)]), col, SOFT, rough, False, away=(l, w, base)); b.sheet(np.array([row(-reach + .004, 1, .985, .006), row(-reach + .015, 1, .965, .012), row(.016, 1, .955, .015)]), (.010, .010, .011), 0, .9, False, to=(l, w, base)); b.sheet(np.array([row(.012, 1, .955, .015), row(.012, .0, .955)]), (.008, .008, .009), 0, .8, False, to=(l - 1, w, h))
    if seam: b.bar([tuple(p) for p in row(-reach + .012, 1.0, 1.0, -.0016)[1:-1]], .0011, seam, 4, 0, .8)

def clocks_at(dial): l, w, h, W, H, a = dial; return Spot((l, w, h), (math.sin(a), 0, math.cos(a)), (-math.cos(a), 0, math.sin(a)), (0, 1, 0))
def screen(b, S, w, h, rim=(.30, .31, .33), thick=.014):
    """A screen in the middle: black glass with a thin metal edge; the picture's own patch carries the number 2."""
    slab(b, S, w + .016, h + .016, -thick, 0, (.006, .006, .007), 0, .10, .010, .002, k=6); frame(b, S, w + .020, h + .020, .0022, -thick * .8, .0008, rim, .2, .012, k=6); q = np.array([[S.at(x * w / 2, y * h / 2, .0008) for x in (-1, 1)] for y in (-1, 1)]); b.sheet(q, (.05, .12, .2), 2, .12, False, to=tuple(S.at(0, 0, 1)))

def column(b, C, a, style, col=DARK):
    """What the wheel turns on: the cowl and the stalks behind the wheel."""
    l, w, h = C; S = Spot(C, (math.sin(a), 0, math.cos(a)), (-math.cos(a), 0, math.sin(a)), (0, 1, 0)); old = style == 'old'; rows = [(-.045, .052, .044), (-.055, .060, .052), (-.12, .070, .060), (-.24, .074, .066)] if not old else [(-.03, .024, .024), (-.10, .026, .026), (-.24, .030, .030)]; b.sheet(np.array([S.at(*(rr(x * 2, y * 2, min(x, y) * .7, 5).T + np.array([[0], [-.012 if not old else 0]])), z) for z, x, y in rows]), col if not old else (.07, .065, .06), 0, .6, True, (True, True))
    for e in (1, -1):
        if old and e < 0: continue
        r = .0045 if old else .0068; p = [S.at(e * x, y, z) for x, y, z in ((.05, .006, -.075), (.095, .014, -.070), (.150, .026, -.058))]; b.bar([tuple(q) for q in p], r, CHROME if old else (.022, .022, .024), 8, 0, .2 if old else .45, 1.0 if old else .62); b.bar([tuple(S.at(e * x, y, z)) for x, y, z in ((.146, .025, -.059), (.176, .031, -.053))], r * (1.9 if old else 1.32), (.05, .045, .04) if old else (.05, .05, .055), 10, 0, .4, 1.0 if old else .7)
        if not old: b.bar([tuple(S.at(e * x, y, z)) for x, y, z in ((.138, .0236, -.0605), (.143, .0244, -.0598))], r * 1.42, CHROME, 10, 0, .2, .7)

def ring(b, r, A, B, col, glow, rough, n=72, m=14, grip=0.0, flat=None, part=None, hole=0.0):
    """A steering wheel's rim about the origin: A thick towards the driver, B outwards; grip: thumb rests; part(a): colour by angle."""
    t = np.linspace(0, 2 * math.pi, n + 1)[:-1]; G = []
    for a in t:
        c, s = math.cos(a), math.sin(a); R = r if flat is None or s > -flat else r * flat / abs(s); R = R if flat is None else min(R, r); k = 1 + grip * sum(math.exp(-((math.atan2(math.sin(a - q), math.cos(a - q))) / .20) ** 2) for q in (math.radians(28), math.radians(152))); G.append([(math.sin(u) * A * k, c * (R + math.cos(u) * B * k), s * (R + math.cos(u) * B * k)) for u in np.linspace(0, 2 * math.pi, m + 1)[:-1]])
    G.append(G[0]); G = np.array(G)
    if part is None: b.sheet(G, col, glow, rough, True); return G
    i = 0
    while i < n: # runs of one material
        q = part(t[i] + 1e-3); j = i
        while j < n and part(t[j] + 1e-3) == q: j += 1
        b.sheet(G[i:j + 1], *q, True, away=None); i = j
    return G

def helm(r, style, col=(.02, .02, .022), spoke=(.05, .05, .055), trim=CHROME, seam=None, wood=None, paint=None):
    """The steering wheel about the origin, its axis along l, the driver behind it at -l."""
    b = Bit(); S = Spot((0, 0, 0), (0, 0, 1), (-1, 0, 0), (0, 1, 0))
    if style == 'old': # a thin rim, three slotted spokes, a half ring for the horn
        ring(b, r, .0098, .0098, col, 0, .32, 72, 12)
        for u in np.linspace(0, 2 * math.pi, 49)[:-1]: # the finger grooves underneath
            c, s = math.cos(u), math.sin(u); b.orb((.0068, c * r, s * r), .0052, col, (1, 1, 1), 6, 4, 0, .32)
        for a in (math.radians(-14), math.radians(194), -math.pi / 2):
            e = np.array([math.cos(a), math.sin(a)]); q = np.array([-e[1], e[0]])
            for o in (-.0085, .0085): b.bar([(.020, *(e * .04 + q * o * 1.1)), (.012, *(e * r * .5 + q * o)), (.0, *(e * (r - .004) + q * o * .7))], .0042, STEEL, 8, 0, .18, 1, 10)
            b.bar([(.021, *(e * .04)), (.013, *(e * r * .5)), (.001, *(e * (r - .006)))], .0030, (.10, .10, .11), 6, 0, .3, 1, 10)
        b.bar([(-.004 + .010 * abs(math.sin(a)) * 0, math.cos(a) * r * .60, math.sin(a) * r * .60) for a in np.linspace(math.radians(-14), math.radians(-166), 25)], .0032, CHROME, 8, 0, .12); [b.bar([(.010, e * .03, -.010), (-.004, e * r * .582, -r * .145)], .0032, CHROME, 8, 0, .12) for e in (1, -1)]
        b.turn([(.05, .036), (.012, .040), (-.004, .038), (-.012, .031), (-.016, .018), (-.017, 0)], (.012, 0, 0), (1, 0, 0), col, 36, 0, .35); b.turn([(-.0035, .0385), (-.0062, .0375), (-.0072, .0345)], (.012, 0, 0), (1, 0, 0), CHROME, 36, 0, .12); b.turn([(-.0165, .0145), (-.0185, .013), (-.0188, 0)], (.012, 0, 0), (1, 0, 0), paint or (.35, .03, .03), 24, 0, .3); b.turn([(-.015, .0165), (-.018, .0155), (-.0185, .0142)], (.012, 0, 0), (1, 0, 0), CHROME, 24, 0, .12); return b
    truck = style == 'truck'; flat = .90 if style == 'modern' else None; A, B = (.0150, .0140) if truck else (.0168, .0148); lea = (col, SOFT if not truck else 0, .62 if not truck else .7)
    part = None
    if wood: w0 = (wood, WOOD, .30); part = lambda a: w0 if abs(math.sin(a)) > .62 else lea
    ring(b, r, A, B, *lea, 80, 14, .0 if truck else .16, flat, part)
    if seam: ring(b, r - B - .0004, .0012, .0012, seam, 0, .8, 80, 5, 0, None if flat is None else flat)
    if wood: # metal where wood meets leather
        for a in (math.asin(.62), math.pi - math.asin(.62), -math.asin(.62), math.pi + math.asin(.62)): e = np.array([0, math.cos(a), math.sin(a)]); q = np.array([0, -e[2], e[1]]); b.bar([tuple(e * r - q * .0022), tuple(e * r + q * .0022)], .0178, trim, 16, 0, .15, .9)
    if truck:
        for a in (math.radians(22), math.radians(158), math.radians(-50), math.radians(-130)): e = np.array([math.cos(a), math.sin(a)]); q = np.array([-e[1], e[0]]); b.sheet(np.array([[(.026 * (1 - k) + y * .006 * z, *(e * k * r + q * x * wd)) for x, z, y in ((-1, 0, 0), (-.8, 1, 1), (.8, 1, 1), (1, 0, 0), (.8, 1, -1), (-.8, 1, -1))] for k, wd in ((.2, .020), (.5, .015), (.8, .013), (.98, .016))]), spoke, 0, .5, True, (True, True))
        slab(b, S.on(0, -.002, -.045), .150, .118, 0, .055, col, 0, .7, .022, .010, .004, 5); slab(b, S.on(0, 0, .0135), .060, .018, 0, .0012, (.42, .43, .44), 0, .28, .004, .0006); return b
    # the spokes: a plate that carries the switches, metal round it, the lower one split
    for e in (1, -1):
        G = []
        for k, y0, y1, z in ((.24, -.036, .030, -.004), (.42, -.034, .027, -.002), (.62, -.031, .021, .003), (.80, -.030, .018, .006), (.93, -.034, .020, .004), (.985, -.038, .024, .0)): x = e * k * r; G.append([(q, x, y) for y, q in ((y0, z), (y0 + .005, z - .0055), (y1 - .005, z - .0055), (y1, z), (y1 - .004, z + .010), (y0 + .004, z + .010))])
        b.sheet(np.array(G), spoke, 0, .4, True, (True, True)); P = Spot((-.0035, e * r * .615, -.005), (0, 0, 1), (-1, e * .035, 0), (0, 1, 0)); slab(b, P, .072, .042, -.002, .0032, (.010, .010, .011), 0, .16, .011, .0012, k=5); frame(b, P, .078, .048, .0026, -.003, .0030, trim, .16, .013, k=5)
        for x, y in ((-.021, .009), (-.021, -.009), (.021, .009), (.021, -.009)): slab(b, P.on(x, y, .0032), .0105, .0026, 0, .0005, (.80, .80, .78), LIT, .5, .0006, .0002, k=1)
        disc(b, P.on(0, 0, .0028), [(0, .0105), (.0030, .0098), (.0036, .0082), (.0030, 0)], (.07, .07, .075), .35, 20); b.bar([(.020, e * .055, .055), (.022, e * .105, .050), (.024, e * .120, .010), (.022, e * .105, -.028)], .0042, (.10, .10, .11), 6, 0, .3, .5) # the paddle behind
    for e in (1, -1): q = Spot((0, 0, 0), (0, 0, 1), (-1, 0, 0), (0, 1, 0)); y1 = (flat or .97) * r * .985; b.sheet(np.array([[(z + dz, e * x + dx, -y) for dx, dz in ((-wd, .004), (-wd * .8, -.002), (wd * .8, -.002), (wd, .004), (wd * .7, .010), (-wd * .7, .010))] for y, x, z, wd in ((.040, .030, .002, .012), (.075, .025, .004, .0095), (.110, .022, .005, .0085), (y1, .024, .002, .011))]), trim if style != 'suv' else (.20, .205, .215), 0, .24, True, (True, True))
    # the pad: wider at the top, its middle domed
    def lid(k, z):
        o = []
        for a in np.linspace(0, 2 * math.pi, 41)[:-1]: c, s = math.cos(a), math.sin(a); x = np.sign(c) * abs(c) ** .62; y = np.sign(s) * abs(s) ** .66; o.append((-z, x * (.066 + .012 * y) * k, (y * .053 - .004) * k))
        return o
    b.sheet(np.array([lid(1.0, -.040), lid(1.0, .000), lid(.985, .0065), lid(.94, .0105), lid(.80, .0145), lid(.55, .0180), lid(.28, .0195), lid(.05, .0198)]), col if not wood else (.10, .05, .028), SOFT, .62, True, (True, True)); E = S.on(0, .002, .0180); disc(b, E, [(0, .0165), (.0022, .0160), (.0028, .0142), (.0018, .0132)], trim, .13, 32); disc(b, E, [(.0014, .0134), (.0018, 0)], paint or (.03, .05, .10), .3, 28); slab(b, E.on(0, 0, .0018), .0030, .016, 0, .0008, trim, 0, .13, .0012, .0004, k=2); slab(b, E.on(.0042, -.002, .0018), .0022, .010, 0, .0008, trim, 0, .13, .0010, .0004, k=2); slab(b, E.on(-.0042, -.002, .0018), .0022, .010, 0, .0008, trim, 0, .13, .0010, .0004, k=2); return b

def door(b, x, R, floor, belt, l0, l1, cols, trim=None, seam=None, style='modern'):
    """The left door's card, l0 (front) to l1: a soft rail along the window, a panel, the armrest with its switches, a pocket and the speaker."""
    rail, panel, low = cols; L = np.linspace(l0, l1, 29); T = (L - l1) / (l0 - l1); ends = np.clip(np.minimum(T, 1 - T) / .14, 0, 1); ends = ends * ends * (3 - 2 * ends); arm = belt - (.275 if style != 'old' else .24)
    def push(l, h): e = np.interp(l, L[::-1], ends[::-1]); a = np.exp(-(np.abs(h - arm) / .038) ** 3) * (.058 if style != 'old' else .035); return e * a + .010 * np.exp(-((h - belt + .045) / .035) ** 4) + .012 * np.clip((arm - .06 - h) / .1, 0, 1)
    def band(hs, mat, n): H = smooth(np.array([(q, 0.) for q in hs]), n)[:, 0]; LL, HH = np.meshgrid(L, H, indexing='ij'); W = R.side(LL, HH) - .003 - push(LL, HH); G = np.stack([LL, W, HH], -1); b.sheet(G, *mat, False, to=(0, 0, arm)); return G
    top = band((belt + .004, belt - .010, belt - .035, belt - .066), rail, 3); mid = band((belt - .070, belt - .12, belt - .17, arm + .055), panel, 3); band((arm + .055, arm + .036, arm + .018, arm, arm - .020, arm - .040, arm - .06), rail, 2); band((arm - .06, arm - .12, floor + .10, floor + .02), low, 3)
    def spot(l, h, lay=False): w = float(R.side(l, h)) - .003 - float(push(l, h)); e = 1e-3; dl = np.array([2 * e, float(R.side(l + e, h)) - float(push(l + e, h)) - float(R.side(l - e, h)) + float(push(l - e, h)), 0]); dh = np.array([0, float(R.side(l, h + e)) - float(push(l, h + e)) - float(R.side(l, h - e)) + float(push(l, h - e)), 2 * e]); z = np.cross(dl, dh); z = z if z[1] < 0 else -z; q = Spot.__new__(Spot); q.o = np.array([l, w, h]); q.z = z / np.linalg.norm(z); q.x = dl / np.linalg.norm(dl); q.y = np.cross(q.z, q.x); q.y = q.y if q.y[2] > 0 else -q.y; return q
    strip = [tuple(spot(l, belt - .068).at(0, 0, .0015)) for l in L[1:-1]]; b.bar(strip, .0042 if trim else .003, trim or (.02, .02, .022), 6, 0, .16 if trim else .5, .8)
    if seam: x.bar([tuple(spot(l, belt - .050).at(0, 0, .0010)) for l in L[2:-2]], .0011, seam, 4, 0, .8)
    lh = l0 - .31; H = spot(lh, belt - .125); frame(x, H, .125, .046, .003, -.004, .004, (.05, .05, .055), .3, .020); slab(x, H, .118, .040, -.004, .0006, (.012, .012, .013), 0, .7, .018, .0006); slab(x, H.on(.012, .001, .004), .082, .016, 0, .006, CHROME, 0, .14, .007, .003, k=5) # the handle in its bowl
    if style == 'old' or style == 'truck': W = spot(l0 - .47, arm - .10); disc(x, W, [(0, .024), (.006, .022), (.010, .014), (.012, 0)], CHROME, .15, 24); p = [W.at(0, 0, .010), W.at(-.03, .02, .020), W.at(-.075, .055, .022)]; x.bar([tuple(q) for q in p], .0055, CHROME, 8, 0, .15, .8); disc(x, W.on(-.075, .055, .022), [(0, .008), (.016, .012), (.024, .010), (.026, 0)], (.02, .02, .022), .4, 16)
    else:
        a = spot(l0 - .35, arm + .022); a = Spot(a.o + np.array([0, .002, .0012]), (0, 1, 0), (0, -.12, 1), (1, 0, 0)); slab(x, a, .125, .046, -.004, .0015, (.010, .010, .011), 0, .2, .010, .001); [slab(x, a.on(o, y, .0015), .019, .013, 0, .0035, (.035, .036, .04), 0, .35, .003, .0015, k=2) for o in (-.022, .004) for y in (-.0095, .0095)]; disc(x, a.on(.040, 0, .0015), [(0, .011), (.004, .0105), (.005, 0)], (.03, .03, .033), .4, 18)
    P = spot(l0 - .15, floor + .20); disc(x, P, [(0, .078), (.004, .077), (.006, .073), (.003, .069)], trim or (.05, .05, .055), .25 if trim else .5, 36); disc(x, P, [(.003, .070), (.006, .045), (.0075, 0)], (.018, .018, .02), .85, 36); [disc(x, P, [(.0035 + (1 - r / .07) * .0045, r), (.0050 + (1 - r / .07) * .0045, r - .0012), (.0035 + (1 - r / .07) * .0045, r - .0024)], (.045, .045, .05), .7, 36) for r in (.062, .053, .044, .035, .026, .017)]

def above(b, x, R, eye, col, seatw, style='modern'):
    """Visors, the mirror on the windscreen, the lamp in the roof, a handle over the window."""
    h0 = R.roof(.05, 0.0); hg = h0 - .072; lg = float(R.front(0.0, hg)[()]) if np.ndim(R.front(0.0, hg)) == 0 else float(R.front(0.0, hg)); M = np.array([lg - .075, 0, hg - .012]); d = np.array(eye) - M; d = d / np.linalg.norm(d); z = np.array([-1., 0, -.03]) * .55 + d * .45; S = Spot(M, (0, 0, 1), z); slab(b, S, .235, .066, -.022, -.0105, (.016, .016, .018), 0, .4, .026, .008, k=7); frame(b, S, .238, .068, .0045, -.012, .0012, (.016, .016, .018), .35, .027, k=7); slab(b, S, .226, .058, -.004, -.0060, (.80, .82, .84), 0, .03, .023, .0004, .0050, k=7); b.bar([tuple(M + np.array([.016, 0, .008])), tuple(M + np.array([.045, 0, .024])), (lg + .004, 0, hg + .018)], .0085, (.016, .016, .018), 8, 0, .4); slab(b, Spot((lg - .010, 0, hg + .012), (0, 0, 1), (-1, 0, -.3)), .060, .046, -.03, .010, (.016, .016, .018), 0, .45, .014, .006, k=4)
    for e in (1, -1): # a visor lies against the lining behind the top of the windscreen
        w = e * seatw; lf = float(np.ravel(R.front(w, h0 - .050))[0]) - .040; f, r = (np.array([q, w, R.roof(q, w) - .004]) for q in (lf, lf - .150)); s = [np.array([lf - .07, w + o, R.roof(lf - .07, w + o)]) for o in (-.13, .13)]; y = f - r; u = s[1] - s[0]; z = np.cross(y, u); z = z if z[2] < 0 else -z; V = Spot((f + r) / 2, y, z, u); slab(b, V, .335, .150, 0, .016, tuple(c * .95 for c in col), CLOTH, .85, .030, .007, k=6); x.bar([tuple(V.at(o, .068, .004)) for o in (-.19, -.12, .12, .19)], .0045, tuple(c * .8 for c in col), 8, 0, .5)
    lr = .0; hr = R.roof(lr, 0.0) - .002; C = Spot((lr, 0, hr), (1, 0, 0), (0, 0, -1), (0, 1, 0)); slab(x, C, .105, .125, -.01, .012, tuple(c * .9 for c in col), 0, .6, .022, .006, k=5); [slab(x, C.on(o, .012, .012), .034, .052, 0, .0025, (.75, .74, .70), 0, .35, .008, .001) for o in (-.023, .023)]; keys(x, C.on(0, -.038, .011), 3, .018, .014, .008)

# where the balls of the driver's feet are: height, how far ahead (games/istanbul-drive/driver.ts), and the knob of the gear lever: across, up, ahead
PEDALS = {'leylak': (.388, .736), 'poyraz': (.328, .676), 'mehtap': (.368, .711), 'lodos': (.438, .645), 'kackar': (.637, .604)}
LEVERS = {'leylak': (.02, .63, .13), 'kackar': (.02, .98, .10)}
def feet(b, w, h, l, floor, lever):
    """Pedals on their arms, and the gear lever of the old ones."""
    n, y = (-.6, 0, .8), (.8, 0, .6); old = lever is not None
    for o, up, wd, hg in ((-.150, 0, .052, .150), (-.045, .012, .095, .052), (.135, .012, .062, .052) if old else (.150, -.01, .070, .190)):
        S = Spot((l + .034 + up * .4, w + o, h - .040 + up), y, n); slab(b, S, wd, hg, -.010, 0, STEEL, 0, .3, .008, .003); slab(b, S, wd - .008, hg - .008, 0, .005, (.012, .012, .013), 0, .85, .006, .002); [b.bar([tuple(S.at(-wd * .36, v, .005)), tuple(S.at(wd * .36, v, .005))], .0018, (.02, .02, .021), 5, 0, .8) for v in np.arange(-hg / 2 + .014, hg / 2 - .008, .013)]
        if hg < .1 or old: b.bar([tuple(S.at(0, .01, -.008)), tuple(S.at(0, .06, -.05)), (l + .10, w + o, h + .20), (l + .08, w + o, h + .34)], .0065, (.03, .03, .032), 7, 0, .4)
    if old: x, k, z = lever; b.turn([(0, .075), (.012, .072), (.030, .050), (.042, .052), (.060, .032), (.072, .033), (.095, .014), (.10, 0)], (z + .06, x, floor), (0, 0, 1), (.012, .012, .013), 20, 0, .85); b.bar([(z + .06, x, floor + .08), (z + .045, x, floor + .20), (z + .012, x, k - .06), (z, x, k - .01)], .0062, CHROME, 9, 0, .12); b.turn([(-.030, .009), (-.024, .017), (-.004, .0235), (.012, .0205), (.022, .011), (.025, 0)], (z, x, k), (0, 0, 1), (.012, .012, .013), 22, 0, .18)

def furnish(d, cab):
    """Everything above for one car; d['room'] says how. cab: trim, paint, and fine for what only the driver can make out."""
    k = d['room']; st = k['style']; R = Room(d['shape']); b = Bit(); x = Bit(); paint = Bit(); l, top, low = k['l'], k['top'], k['low']; eye = d['eye']; seat = eye[1]; C, D, seam, trim = k['top_col'], k['mid_col'], k.get('seam'), k.get('trim', CHROME); belt = d['shape'].k['belt']; dial = d['dial']; dk = (.022, .022, .024)
    if st in ('modern', 'suv', 'lux'):
        lux = st == 'lux'; wood = k.get('wood'); band = (wood, WOOD, .30) if wood else k['band']; bz = .062 if lux else .030
        bands = [(((.70, .012), (.40, .010), (.22, .012), (.10, .008), (.035, -.004), (.009, -.020), (.0, -.040)), (C, SOFT, .78), 4, b), (((.0, -.040), (.012, -.0445), (.017, -.052), (.016, -.052 - bz), (.010, -.060 - bz), (.0, -.064 - bz)), band, 3, b),
                 (((.0, -.064 - bz), (-.014, -.076 - bz), (-.022, -.100 - bz), (-.018, -.130 - bz), (.004, -.160 - bz), (.030, -.176 - bz)), (D, SOFT, .70), 4, b), (((.030, -.176 - bz), (.050, -.21 - bz), (.085, -.29 - bz), (.15, -.38 - bz), (.17, low - top + .1)), (dk, SOFT, .8), 3, b)]
        q = Dash(b, R, l, top, bands, (eye[0], 0, eye[2] + .1)); e = q.G[1][-1, 3, 1]
        if seam: q.seam(x, 0, .62, seam, skip=(dial[1] - dial[3] / 2 - .03, dial[1] + dial[3] / 2 + .03)); q.seam(x, 2, .16, seam)
        S = clocks_at(dial); sw, sh = k['screen']; sc = k.get('mid', -.02)
        if lux: # one sheet of glass over the clocks and the screen
            x0, x1 = sc - sw / 2 - .016, dial[1] + dial[3] / 2 + .022; P = S.on((x0 + x1) / 2 - dial[1], 0); H = max(sh, dial[4]) + .022; slab(b, P, x1 - x0, H, -.020, -.0024, (.006, .006, .007), 0, .10, .022, .002, k=7); frame(b, P, x1 - x0 + .005, H + .005, .0030, -.018, -.0010, trim, .15, .024, k=7); T = S.on(sc - dial[1], 0); g = np.array([[T.at(x * sw / 2, y * sh / 2, -.0016) for x in (-1, 1)] for y in (-1, 1)]); b.sheet(g, (.05, .12, .2), 2, .12, False, to=eye)
            for o in (sc, dial[1]): slab(b, S.on(o - dial[1], -H / 2 - .010, -.030), .12, .05, -.02, .012, dk, 0, .6, .01, .004)
        else: hood(b, dial, top, C, seam=seam); T = clocks_at((dial[0] - .012, sc, dial[2] + (sh - dial[4]) / 2 - .012, 0, 0, dial[5])); screen(b, T, sw, sh); slab(b, T.on(0, -sh / 2 - .004, -.026), sw * .6, .05, -.02, .012, dk, 0, .6, .01, .004)
        side = e - .135; c = -.02 if not lux else -.02; v = .42
        if k.get('jets'): [jet(x, q.spot(2, w, v).on(0, 0, .003), .033, trim) for w in (side + .03, -side - .03)]; [jet(x, q.spot(2, sc + o, v).on(0, 0, .003), .033, trim) for o in (-.085, 0, .085)]
        else: [vent(x, q.spot(2, w, v).on(0, 0, .004), .150, .044, trim) for w in (side, -side)]; [vent(x, q.spot(2, sc + o, v).on(0, 0, .004), .148, .044, trim) for o in (-.079, .079)]
        p = q.spot(3, sc, .30).on(0, 0, .004); slab(b, p, .30, .058, -.012, .002, (.010, .010, .011), 0, .16, .010, .0015, k=5); [knob(x, p.on(o, 0, .002), .0195, .017, (.05, .05, .055), trim) for o in (-.118, .118)]; keys(x, p.on(0, .013, .002), 6, .026, .015, .004); keys(x, p.on(0, -.011, .002), 6, .026, .015, .004)
        s2 = q.spot(1, -(e * .62), .5); slab(x, s2.on(0, 0, .0004), .055, .0045, 0, .0008, trim, 0, .14, .001, .0004); p = q.spot(3, seat + .19, .22); keys(x, p.on(0, 0, .002), 3, .022, .018, .004)
        if lux: disc(x, q.spot(1, -(e * .36), .5).on(0, 0, .001), [(0, .034), (.006, .033), (.009, .029), (.006, .0275)], trim, .12, 40); f = q.spot(1, -(e * .36), .5).on(0, 0, .003); disc(x, f, [(0, .028), (.0006, 0)], (.86, .85, .80), .4, 36); [slab(x, Spot(f.at(0, 0, .001), f.y * math.cos(a) + f.x * math.sin(a), f.z).on(0, .022), .0012, .005, 0, .0005, (.03, .03, .035), 0, .4, .0003, .0002, k=1) for a in np.arange(12) * math.pi / 6]; [slab(x, Spot(f.at(0, 0, .0016), f.y * math.cos(a) + f.x * math.sin(a), f.z).on(0, h / 2), .0016, h, 0, .0005, (.03, .03, .035), 0, .3, .0005, .0002, k=1) for a, h in ((-1.0, .013), (1.05, .019))]
    elif st == 'old':
        bands = [(((.60, .006), (.22, .008), (.08, .010), (.010, .004), (-.012, -.010), (-.014, -.022), (-.002, -.031)), (C, SOFT, .72), 4, b), (((-.002, -.031), (.008, -.034), (.010, -.050), (.012, -.090), (.014, -.128), (.008, -.136)), ((1, 1, 1), 0, .3), 3, paint), (((.008, -.136), (-.006, -.146), (-.008, -.160), (.010, -.178), (.045, -.190), (.09, -.21), (.10, -.30)), (dk, SOFT, .8), 3, b)]
        q = Dash(b, R, l, top, bands, (eye[0], 0, eye[2] + .1), .02); e = q.G[1][-1, 3, 1]; S = clocks_at(dial); slab(b, S, dial[3] + .012, dial[4] + .012, -.022, -.0015, (.02, .02, .022), 0, .5, .008, .002); frame(b, S, dial[3] + .016, dial[4] + .016, .0050, -.020, .0040, CHROME, .13, .010)
        x0, x1 = dial[1] - dial[3] / 2 - .02, -e + .02; b.bar([tuple(q.spot(1, w, .80).at(0, 0, .002)) for w in np.linspace(x0, x1, 16)], .0036, CHROME, 8, 0, .13, .7); b.bar([tuple(q.spot(1, w, .20).at(0, 0, .002)) for w in np.linspace(x0, x1, 16)], .0022, CHROME, 8, 0, .13, .7)
        r = q.spot(1, -.06, .5).on(0, 0, .001); slab(x, r, .178, .050, -.004, .003, (.02, .02, .022), 0, .35, .005, .001); frame(x, r, .182, .054, .0030, -.004, .0046, CHROME, .13, .006); slab(x, r.on(0, .008, .003), .098, .020, 0, .0006, (.62, .52, .30), LIT, .3, .002, .0003); [slab(x, r.on(-.036 + i * .012, .011, .0036), .0008, .006, 0, .0003, (.05, .04, .03), 0, .5, .0002, .0001, k=1) for i in range(7)]; slab(x, r.on(.012, .008, .0036), .0014, .017, 0, .0004, (.75, .06, .04), LIT, .4, .0004, .0002, k=1); [slab(x, r.on((i - 2) * .020, -.013, .003), .017, .010, 0, .0065, (.80, .78, .70), 0, .4, .0015, .0012, k=2) for i in range(5)]
        for o in (-.071, .071): disc(x, r.on(o, 0, .003), [(0, .0125), (.012, .0118), (.014, .0095), (.0135, 0)], CHROME, .16, 24); disc(x, r.on(o, 0, .017), [(0, .0070), (.0012, .0062), (.0012, 0)], (.03, .03, .032), .5, 18)
        g = q.spot(1, -(e + .19) / 2 - .02, .5).on(0, 0, .001); frame(x, g, .30, .052, .0016, -.002, .0012, (.012, .012, .013), .6, .006); disc(x, g.on(0, .012, .0), [(0, .0095), (.006, .0088), (.0075, .006), (.0070, 0)], CHROME, .14, 20)
        [knob(x, q.spot(2, w, .30).on(0, 0, .001), .0085, .017, (.03, .03, .032), CHROME, 16) for w in (dial[1] - .20, dial[1] - .235, dial[1] + .16, dial[1] + .19)]; vent(x, q.spot(0, 0.0, .30).on(0, 0, .002), .26, .030, CHROME, 3); w = q.spot(0, 0.0, .30)
    else:
        bands = [(((.60, .010), (.16, .010), (.045, .012), (.006, .002), (-.012, -.014), (-.010, -.030)), (C, 0, .8), 4, b), (((-.010, -.030), (.004, -.034), (.005, -.070), (.006, -.120), (.004, -.152)), (D, 0, .75), 3, b), (((.004, -.152), (-.020, -.158), (-.034, -.168), (-.032, -.180), (-.010, -.196), (.040, -.215), (.080, -.26), (.10, -.36), (.12, low - top + .05)), (dk, 0, .8), 3, b)]
        q = Dash(b, R, l, top, bands, (eye[0], 0, eye[2] + .1), .015); e = q.G[1][-1, 3, 1]; S = clocks_at(dial); slab(b, S, dial[3] + .020, dial[4] + .014, -.035, -.0015, (.015, .015, .016), 0, .6, .010, .003); frame(b, S, dial[3] + .024, dial[4] + .018, .0065, -.030, .0050, (.05, .05, .054), .45, .012)
        [disc(x, S.on(o, y, .0050), [(0, .0040), (.0018, .0036), (.0020, 0)], STEEL, .25, 10) for o in (-dial[3] / 2 - .006, dial[3] / 2 + .006) for y in (-dial[4] / 2 - .003, dial[4] / 2 + .003)]
        p = q.spot(1, -.10, .48).on(0, 0, .001); slab(b, p, .195, .100, -.004, .004, (.018, .018, .02), 0, .5, .008, .002); frame(b, p, .199, .104, .003, -.004, .0055, (.30, .305, .31), .27, .009); [jet(x, p.on(o, .018, .0075), .025, (.12, .12, .125), .35) for o in (-.062, 0, .062)]; [knob(x, p.on(o, -.031, .004), .0115, .015, (.04, .04, .043), STEEL, 18) for o in (-.062, 0, .062)]
        for i in range(5): t = p.on(.0, 0).on(.128 + i * 0, 0); u = q.spot(1, -.225 - i * .021, .32); disc(x, u, [(0, .0068), (.003, .0066), (.0034, .0045)], STEEL, .25, 12); x.bar([tuple(u.at(0, 0, .002)), tuple(u.at(0, .005 if i % 2 else -.005, .016))], .0024, CHROME, 8, 0, .15); slab(x, u.on(0, .017), .012, .0035, 0, .0006, (.8, .8, .76), LIT, .5, .0006, .0002, k=1)
        g = [q.spot(1, w, .52) for w in np.linspace(-.30, -e + .10, 9)]; b.bar([tuple(g[0].at(0, 0, .002)), tuple(g[0].at(-.006, 0, .030))] + [tuple(o.at(0, 0, .040)) for o in g[1:-1]] + [tuple(g[-1].at(.006, 0, .030)), tuple(g[-1].at(0, 0, .002))], .0115, (.020, .020, .021), 12, 0, .7); [disc(x, o.on(0, 0, .001), [(0, .021), (.004, .020), (.006, .013)], (.10, .10, .105), .4, 20) for o in (g[0], g[-1])]
        [disc(x, q.spot(1, w, vv).on(0, 0, .0005), [(0, .0045), (.0018, .0040), (.0020, 0)], STEEL, .25, 8) for w in np.linspace(-e + .04, e - .04, 12) for vv in (.10, .93) if abs(w - dial[1]) > dial[3] / 2 + .03]; [jet(x, q.spot(1, o, .50).on(0, 0, .008), .028, (.12, .12, .125), .35) for o in (e - .055, -e + .055)]
    if k.get('door'): dr, fi = Bit(), Bit(); door(dr, fi, R, d['floor'], belt + k.get('sill', 0), l + .03, k.get('door_end', -.62), k['door'], k.get('door_trim'), seam, st); b.join(dr); b.join(dr.mirrored()); x.join(fi); x.join(fi.mirrored())
    feet(b, d['steer'][1][1], *PEDALS[d['name']], d['floor'], LEVERS.get(d['name']))
    above(b, x, R, eye, d['inside'][1], seat, st); w, (cl, cw, ch), a = d['steer']; column(x, (cl, cw, ch), a, st); cab['trim'].bit(b); cab['fine'].bit(x)
    if paint.f: cab['paint'].bit(paint)
