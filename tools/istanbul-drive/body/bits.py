"""What is fixed to a body or sits in it: wheels, lamps, mirrors, seats, dashboards, plates. Parts of shapes.py with a (glow,
roughness) pair per face. l = ahead, w = to the driver's left, h = up."""
import math
import numpy as np
from car.shapes import Part, grid, tube, plate, ball, loft, P, curve, rounded
from .shell import BLACK, RUBBER, DARK, CHROME, STEEL

def lathe(b, prof, at, axis, seg=20, mat='soft', col=BLACK, colour=None, up=None):
    """A turned sheet, open at both ends (shapes.lathe closes them)."""
    A = np.asarray(axis, float); A /= np.linalg.norm(A); U = np.asarray(up if up is not None else ((0, 0, 1) if abs(A[2]) < .9 else (1, 0, 0)), float); B = np.cross(A, U); B /= np.linalg.norm(B); C = np.cross(B, A); t = 2 * math.pi * np.arange(seg) / seg
    grid(b, [np.asarray(at) + A * x + (np.outer(np.cos(t), B) + np.outer(np.sin(t), C)) * max(r, 1e-5) for x, r in prof], mat, col, True, colour=(lambda u, v: colour[min(int(u * (len(prof) - 1)), len(prof) - 2)]) if colour else None)

class Bit(Part):
    def __init__(s): super().__init__(); s.g = []
    def set(s, glow=0, rough=.6):
        while len(s.g) < len(s.f): s.g.append((glow, rough))
        return s
    def join(s, p): g = list(s.g); super().join(p); s.g = g + list(getattr(p, 'g', [])); return s
    def mirrored(s): q = super().mirrored(); b = Bit(); b.__dict__.update(q.__dict__); b.g = list(s.g); return b
    def box(s, c, size, col, glow=0, rough=.6, tilt=0.0, soft=0.0, yaw=0.0):
        """Middle (l, w, h) and size; tilt about the width, yaw about the height; soft: chamfered edges."""
        a, b, d = (q / 2 for q in size); ct, st, cy, sy = math.cos(tilt), math.sin(tilt), math.cos(yaw), math.sin(yaw); r = min(soft, a * .9, b * .9, d * .9); rows = []
        for h, k in ([(-d, r), (-d + r, 0), (d - r, 0), (d, r)] if r else [(-d, 0), (d, 0)]):
            o = rounded(np.array([(a - k, b - k), (-a + k, b - k), (-a + k, -b + k), (a - k, -b + k)]), 1, r) if r else np.array([(a, b), (-a, b), (-a, -b), (a, -b)]); L = o[:, 0] * ct - h * st; H = o[:, 0] * st + h * ct; rows.append(np.stack([c[0] + L * cy - o[:, 1] * sy, c[1] + L * sy + o[:, 1] * cy, c[2] + H], 1))
        grid(s, np.array(rows), 'soft', col, True, (True, True)); return s.set(glow, rough)
    def turn(s, prof, at, axis, col, n=24, glow=0, rough=.5, colour=None, up=None): lathe(s, prof, at, axis, n, 'soft', col, colour, up); return s.set(glow, rough)
    def bar(s, pts, r, col, n=8, glow=0, rough=.5, flat=1.0, rows=None, up=(0, 0, 1)): tube(s, pts, r, n, 'soft', col, flat, rows, up); return s.set(glow, rough)
    def orb(s, c, r, col, sc=(1, 1, 1), n=14, m=9, glow=0, rough=.5): ball(s, c, r, sc, n, m, 'soft', col); return s.set(glow, rough)
    def sheet(s, G, col, glow=0, rough=.6, loop=False, caps=(False, False), away=None, to=None): grid(s, G, 'soft', col, loop, caps, to, None, away); return s.set(glow, rough)

# ---------------------------------------------------------------- wheels: the axle along w, the outside at +w, middle at the origin

def tyre(b, r, wd, rim, n=40, wall=None, block=.004):
    h = wd / 2; pr = [(-h * .80, rim), (-h * .97, rim + .012), (-h * 1.02, (r + rim) / 2), (-h * .93, r - .018), (-h * .72, r - .004), (-h * .2, r), (h * .2, r), (h * .72, r - .004), (h * .93, r - .018), (h * 1.02, (r + rim) / 2), (h * .97, rim + .012), (h * .80, rim)]; lathe(b, pr, (0, 0, 0), (0, 1, 0), n, 'soft', RUBBER); b.set(0, .85)
    for w in (-.45, 0, .45): lathe(b, [(w * h - .006, r + .0006), (w * h + .006, r + .0006)], (0, 0, 0), (0, 1, 0), n, 'soft', BLACK); b.set(0, .95)
    if wall: lathe(b, [(h * 1.015 + .001, wall[0]), (h * 1.0 + .003, wall[1])], (0, 0, 0), (0, 1, 0), n, 'soft', (.7, .69, .65)); b.set(0, .6)

def rim_ring(b, r, wd, rim, col, rough, n=40, lip=.012): h = wd / 2; lathe(b, [(-h * .8, rim - .004), (-h * .8, rim - .02), (h * .45, rim - .03), (h * .74, rim - .024), (h * .82, rim - .012), (h * .86, rim + .004), (h * .80, rim + .008)], (0, 0, 0), (0, 1, 0), n, 'soft', col); b.set(0, rough)

def disc_brake(b, r, wd, cal, col=STEEL): lathe(b, [(-.02, .05), (-.02, r), (.006, r), (.006, .07)], (0, -.03, 0), (0, 1, 0), 28, 'soft', col); b.set(0, .25); a = np.linspace(-.5, .5, 7) + math.pi * .5; G = [[(math.cos(t) * q * -1, w, math.sin(t - math.pi / 2) * q) for w, q in ((.035, r * .62), (.035, r * 1.06), (-.06, r * 1.06), (-.06, r * .62))] for t in a]; b.sheet(np.array(G), cal, 0, .4, True, (True, True))

def spokes(b, n, r, wd, col, rough, w0=.05, w1=.035, twin=0.0, dish=.02, hub=.06, face=.30, thick=.03, back=.1, twist=0.0):
    """n spokes from the hub to the rim, single or in pairs, with bevelled faces."""
    h = wd / 2 * face * 2
    for k in range(n):
        for e in ((-1, 1) if twin else (0,)):
            G = []
            for i in range(6):
                t = i / 5; q = hub * .7 + (r - hub * .7 - .008) * t; a = 2 * math.pi * k / n + e * twin * (.35 + .65 * t) + twist * t; w = w0 + (w1 - w0) * t; out = h - dish * math.sin(math.pi * min(1, t * 1.1)) + dish * .5 * t; c, s = math.cos(a), math.sin(a); G.append([(q * c - x * s, y, q * s + x * c) for x, y in ((-w / 2, out - .010), (-w * .30, out), (w * .30, out), (w / 2, out - .010), (w * .42, out - thick), (-w * .42, out - thick))])
            b.sheet(np.array(G), col, 0, rough, True, (False, False))
    b.turn([(-back, hub), (h - .012, hub), (h - .002, hub * .86), (h + .002, hub * .5), (h + .002, 0)], (0, 0, 0), (0, 1, 0), col, 20, 0, rough)
    for k in range(5): a = 2 * math.pi * (k + .5) / 5; b.turn([(0, .009), (.012, .009), (.014, 0)], (math.cos(a) * hub * .72, h - .006, math.sin(a) * hub * .72), (0, 1, 0), CHROME, 6, 0, .2)

# ---------------------------------------------------------------- inside

def seat(b, l, w, h, col, seam, lux=0, wide=.50, back=.62, tilt=.38, head=True):
    """A seat, its cushion's middle at (l, w), the top of the cushion at h."""
    def pad(c, size, ax, col2, n=10): # a soft cushion: a rounded box bent a little
        G = []
        for i in range(n + 1):
            t = i / n * 2 - 1; k = (1 - abs(t) ** 6) ** .5 * .16 + .84 if abs(t) < 1 else .84; ring = []
            for j in range(16): a = 2 * math.pi * j / 16; x, y = math.cos(a), math.sin(a); x = np.sign(x) * abs(x) ** .5; y = np.sign(y) * abs(y) ** .55; bol = 1 + (.35 if y > 0 else 0) * max(0, abs(x) - .62) * 2; ring.append((t, x * k, y * k * bol))
            G.append(ring)
        G = np.array(G); L, W, H = G[..., 0] * size[0] / 2, G[..., 1] * size[1] / 2, G[..., 2] * size[2] / 2; ca, sa = math.cos(ax), math.sin(ax); b.sheet(np.stack([c[0] + L * ca - H * sa, c[1] + W, c[2] + L * sa + H * ca], -1), col2, 0, .62, True, (True, True))
    pad((l, w, h - .07), (.52, wide, .16), .10, col); a = math.pi / 2 + tilt; m = (l - .23 - math.sin(tilt) * back / 2, w, h + .04 + math.cos(tilt) * back / 2); pad(m, (back, wide * .96, .15), a, col)
    if head: q = (l - .24 - math.sin(tilt) * (back + .13), w, h + .05 + math.cos(tilt) * (back + .13)); pad(q, (.17, .27, .10), a, col, 6); b.bar([(q[0] + .02, w - .06, q[2] - .15), (q[0], w - .06, q[2])], .006, CHROME, 5, 0, .2); b.bar([(q[0] + .02, w + .06, q[2] - .15), (q[0], w + .06, q[2])], .006, CHROME, 5, 0, .2)

def wheel_rim(r, col, spoke, style, rough=.6):
    """A steering wheel round the origin, its axis along l (the driver behind, at -l)."""
    b = Bit(); t = np.linspace(0, 2 * math.pi, 41)[:-1]; G = []
    thick = {'old': .0095, 'truck': .013}.get(style, .0155); flat = style == 'modern'
    for a in t:
        c, s = math.cos(a), math.sin(a); R = r * (1 if not flat or s > -.86 else .86 / abs(s) * 1.0); G.append([(math.sin(u) * thick, c * (R + math.cos(u) * thick), s * (R + math.cos(u) * thick)) for u in np.linspace(0, 2 * math.pi, 11)[:-1]])
    G.append(G[0]); b.sheet(np.array(G), col, 0, rough, True)
    if style == 'old':
        for a in (math.radians(-12), math.radians(192), -math.pi / 2): b.bar([(.035, 0, 0), (.02, math.cos(a) * r * .5, math.sin(a) * r * .5), (0, math.cos(a) * r, math.sin(a) * r)], .013, spoke, 8, 0, .3, .35, 7, (1, 0, 0))
        b.turn([(.05, .045), (0, .05), (-.012, .042), (-.018, .02), (-.018, 0)], (.01, 0, 0), (1, 0, 0), DARK, 24, 0, .5); b.turn([(-.02, .0), (-.018, .018), (-.013, .02)], (.008, 0, 0), (1, 0, 0), CHROME, 16, 0, .2)
    else:
        for a in ((0, math.pi, -math.pi / 2) if style != 'truck' else (.35, math.pi - .35, -math.pi / 2)):
            e = np.array([math.cos(a), math.sin(a)]); q = np.array([-e[1], e[0]]); wd = [.042, .03, .026, .034]; G = [[(.012 - x * .012, *(e * k * r + q * y * w)) for y, x in ((-1, 0), (-.5, 1), (.5, 1), (1, 0), (.6, -1), (-.6, -1))] for k, w in zip((.25, .5, .75, .97), wd)]; b.sheet(np.array(G), spoke, 0, .45, True, (True, True))
        hub = [(.05, .05), (.03, .072), (.0, .078), (-.018, .068), (-.028, .045), (-.031, 0)]; b.turn(hub, (.012, 0, 0), (1, 0, 0), DARK if style != 'lux' else col, 28, 0, .55); b.turn([(0, .024), (-.004, .022), (-.005, 0)], (-.018, 0, 0), (1, 0, 0), CHROME, 20, 0, .15)
    return b

def dash(b, style, l, wide, top, low, col, trim, seat_w=.36, lcol=None):
    """The dashboard: its rear edge at l, from door to door, with the instrument hood at the driver's side."""
    depth = .62; lcol = lcol or DARK; prof = {'old': [(.55, -.02), (.12, .0), (.02, -.01), (0, -.03), (.0, -.12), (.03, -.17), (.05, -.27)], 'modern': [(depth, -.03), (.25, .0), (.10, -.005), (.03, -.03), (.02, -.07), (.09, -.10), (.10, -.14), (.03, -.18), (.04, -.24), (.13, -.36)], 'lux': [(depth, -.02), (.25, .01), (.08, .0), (.01, -.025), (.0, -.06), (.05, -.085), (.05, -.16), (.0, -.19), (.02, -.27), (.12, -.40)], 'truck': [(.5, -.01), (.06, .0), (.0, -.02), (-.01, -.12), (.01, -.2), (.06, -.23), (.08, -.36)]}[style if style != 'suv' else 'modern']
    G = [[(l + a + .05 * (abs(w) / (wide / 2)) ** 3 * -1, w, top + h) for a, h in prof] for w in np.linspace(-wide / 2, wide / 2, 15)]; b.sheet(np.array(G), col, 0, .7, False, to=(l - 1, 0, top + .4))
    # the hood over the clocks
    if style == 'truck': b.box((l + .02, seat_w, top + .035), (.12, .44, .08), col, 0, .7, 0, .02)
    elif style != 'old': G = [[(l + .22 - .16 * k, seat_w + math.cos(a) * .21, top - .03 + math.sin(a) * (.095 if style != 'lux' else .06)) for a in np.linspace(math.pi, 0, 13)] for k in (0, .5, 1, 1.12)]; b.sheet(np.array(G), col, 0, .7, False, away=(l, seat_w, top - .2)); G2 = [[(q[0] + .006 * 0, q[1] * 1 + (seat_w - q[1]) * .06, q[2] - .008) for q in r] for r in G]; b.sheet(np.array(G2), BLACK, 0, .8, False, to=(l, seat_w, top - .2))
    if style == 'old': b.box((l + .012, seat_w - .02, top - .065), (.05, .46, .085), DARK, 0, .6, 0, .015); b.box((l - .006, -.12, top - .10), (.015, wide * .60, .012), CHROME, 0, .15, 0, .004); b.box((l + .0, 0, top - .075), (.02, .19, .055), BLACK, 0, .4, 0, .006); [b.turn([(0, .013), (-.018, .012), (-.02, 0)], (l - .008, w, top - .075), (1, 0, 0), CHROME, 12, 0, .2) for w in (-.115, .115)]
    if style in ('modern', 'suv'): b.box((l + .05, 0, top + .02), (.018, .34 if style == 'modern' else .30, .16), BLACK, 0, .15, .12, .008); b.box((l + .04, 0, top + .022), (.004, .325 if style == 'modern' else .285, .145), (.05, .12, .2), 2, .2, .12)
    if style == 'lux': b.box((l + .012, -.18, top - .045), (.012, .86, .05), trim, 0, .22, 0, .004); b.box((l + .045, -.02, top + .035), (.016, .40, .13), BLACK, 0, .12, .1, .012); b.box((l + .036, -.02, top + .036), (.004, .385, .118), (.05, .1, .16), 2, .2, .1); b.turn([(0, .036), (-.012, .036), (-.014, .03), (-.014, 0)], (l + .0, -.31, top - .045), (1, 0, 0), CHROME, 28, 0, .12); b.turn([(-.015, .028), (-.0155, 0)], (l + .0, -.31, top - .045), (1, 0, 0), (.85, .85, .82), 28, 0, .4)
    if style in ('modern', 'suv', 'lux'):
        for w in (-wide / 2 + .12, -.13, .13, wide / 2 - .12): b.box((l + .055, w, top - .10 if style != 'lux' else top - .12), (.02, .15, .045), BLACK, 0, .4, 0, .006); [b.box((l + .044, w, (top - .10 if style != 'lux' else top - .12) + h), (.004, .14, .004), CHROME, 0, .25) for h in (-.011, 0, .011)]
    if style == 'truck': b.box((l - .014, -.52, top - .085), (.02, .34, .025), STEEL, 0, .4, 0, .008); b.box((l - .005, 0, top - .10), (.02, .20, .13), BLACK, 0, .5, 0, .01); [b.turn([(0, .017), (-.016, .015), (-.018, 0)], (l - .012, w, top - .13), (1, 0, 0), STEEL, 12, 0, .4) for w in (-.06, 0, .06)]
    # the tunnel with the lever
    if style in ('old', 'truck'): b.box((l - .30, 0, low + .10), (.95, .20, .20), lcol, 0, .85, 0, .06); b.bar([(l - .32, .0, low + .18), (l - .36, .0, low + .36), (l - .40, .02, low + .46)], .008, STEEL, 7, 0, .3, 1, 9); b.orb((l - .40, .02, low + .47), .024, BLACK, (1, 1, 1), 12, 8, 0, .35)
    else: b.box((l - .36, 0, low + .17), (1.05, .27, .32), lcol, 0, .6, .04, .05); b.box((l - .18, 0, low + .345), (.42, .20, .012), trim, 0, .2, .04, .006); b.box((l - .17, .0, low + .375), (.09, .05, .05), BLACK, 0, .3, .1, .018); b.box((l - .62, 0, low + .37), (.40, .24, .07), col, 0, .6, .04, .03)

def mirror_out(b, at, col, size=(.09, .20, .13), stalk=.10, chrome=False, glow=False):
    """An outside mirror on the left: at = where its foot stands on the door."""
    l, w, h = at; c = (l - .01, w + stalk + size[1] / 2 - .01, h + size[2] * .42); b.bar([(l, w - .02, h), (l, w + stalk * .7, h + .01), (c[0], c[1] - size[1] * .3, c[2] - size[2] * .3)], .013, col if not chrome else CHROME, 7, 0, .3, .7, 6)
    G = [[(c[0] + size[0] * q, c[1] + size[1] / 2 * k * np.sign(math.cos(a)) * abs(math.cos(a)) ** .6, c[2] + size[2] / 2 * k * np.sign(math.sin(a)) * abs(math.sin(a)) ** .6) for a in np.linspace(0, 2 * math.pi, 17)[:-1]] for q, k in ((-.52, .94), (-.45, 1), (-.1, 1), (.28, .84), (.45, .55), (.52, .2))]; b.sheet(np.array(G), CHROME if chrome else col, 0, .12 if chrome else .32, True, (False, True)); g = [[(c[0] - size[0] * .47, c[1] + size[1] / 2 * k * np.sign(math.cos(a)) * abs(math.cos(a)) ** .6, c[2] + size[2] / 2 * k * np.sign(math.sin(a)) * abs(math.sin(a)) ** .6) for a in np.linspace(0, 2 * math.pi, 17)[:-1]] for k in (.9, .02)]; b.sheet(np.array(g), (.62, .66, .70), 0, .06, True, to=(l - 3, w, h))
