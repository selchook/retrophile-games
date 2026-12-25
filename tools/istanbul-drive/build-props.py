"""What stands along Istanbul Drive's streets and shore, modelled from code: lamps, traffic lights, signs, bus shelters,
benches, bins, bollards, cones, cafe tables, roof tanks, boats and a ferry. Original work made for Ayvago.

    blender -b -noaudio --python tools/istanbul-drive/build-props.py -- public/assets/ayvago/istanbul-drive

Writes props.glb: one node a thing, metres, y up, facing +z, foot at the origin. One material for all: the colour is
in the corners, uv.x says what glows (0 nothing, 1 a lamp at night, 2 a lit panel, 3 4 5 the red, amber and green
lens, 6 7 the walker's red and green) and uv.y how rough it is (below 0.3 also: metal).
"""
import math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'purple-sector'))
import bpy
import numpy as np
from car.shapes import Part, grid, tube, plate, lathe, ball, loft, P, make, occlude, tris, curve
from car.pack import pack

OUT = sys.argv[sys.argv.index('--') + 1]; bpy.ops.wm.read_factory_settings(use_empty=True)
STEEL, DARK, WHITE, WOOD, RED, YELLOW, GREY = (.50, .52, .54), (.045, .05, .055), (.80, .80, .78), (.36, .20, .095), (.60, .025, .02), (.85, .52, .02), (.30, .31, .32)
obs = {}

class Prop(Part):
    """A Part whose uv holds (glow, roughness)."""
    def __init__(self): super().__init__(); self.g = []
    def set(self, glow=0, rough=.6):
        while len(self.g) < len(self.f): self.g.append((glow, rough))
        return self
    def box(self, c, s, col, glow=0, rough=.6, tilt=0.0):
        """Middle (l, w, h) and size; tilt about the width axis."""
        l, w, h = c; a, b, d = (q / 2 for q in s); ct, st = math.cos(tilt), math.sin(tilt); V = [P(l + x * a * ct - z * d * st, w + y * b, h + x * a * st + z * d * ct) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
        F = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]; self.add(V, F, [[(0, 0)] * 4] * 6, 'soft', col); return self.set(glow, rough)
    def pole(self, pts, r, col, seg=8, rough=.35, glow=0, rows=None, caps=(False, True)): tube(self, pts, r, seg, 'soft', col, rows=rows, caps=caps); return self.set(glow, rough)
    def turn(self, prof, at, axis, col, seg=12, rough=.5, glow=0, colour=None): lathe(self, prof, at, axis, seg, 'soft', col, colour); return self.set(glow, rough)
    def flat(self, outline, at, t, col, plane='side', rough=.6, glow=0): plate(self, outline, at, t, 'soft', col, plane=plane); return self.set(glow, rough)
    def done(self, name, sharp=35, dark=.75, reach=.6, ground=True):
        self.set(); self.uv = [[g] * len(f) for g, f in zip(self.g, self.f)]; ob = make(name, [self], sharp, ('soft',))
        # corners face outwards already; soft shadow where parts meet
        occlude(ob, [], reach, dark, 24, ground); obs[name] = ob; print(name, tris(ob), flush=True)

def ring(r, n=20, a0=0.0): return [(r * math.cos(a0 + 2 * math.pi * i / n), r * math.sin(a0 + 2 * math.pi * i / n)) for i in range(n)]

# ---------------------------------------------------------------- lamps: the arm reaches towards +l (forward)
p = Prop(); p.turn([(0, .14), (.5, .13), (.55, .09)], (0, 0, 0), (0, 0, 1), STEEL, 8); p.pole([(0, 0, .5, 1.0), (0, 0, 7.6, .62), (.25, 0, 8.5, .55), (1.0, 0, 8.95, .5), (1.9, 0, 9.0, .45)], .085, STEEL, 7, rows=12); p.box((2.15, 0, 8.99), (.75, .26, .07), GREY); p.box((2.17, 0, 8.945), (.52, .19, .02), (1, .95, .85), 1); p.done('lamp0')
p = Prop(); p.turn([(0, .16), (.35, .15), (.42, .10), (1.1, .085)], (0, 0, 0), (0, 0, 1), DARK, 10); p.pole([(0, 0, 1.0, 1), (0, 0, 8.4, .62)], .08, DARK, 8, rows=3); p.pole([(0, 0, 7.6, 1), (.9, 0, 8.1, .9), (1.7, 0, 8.2, .8)], .035, DARK, 6, rows=6); p.pole([(0, 0, 4.6, 1), (-.6, 0, 4.9, .9), (-1.0, 0, 4.92, .8)], .03, DARK, 6, rows=5)
p.box((1.9, 0, 8.2), (.7, .24, .07), DARK); p.box((1.9, 0, 8.16), (.5, .17, .015), (1, .93, .8), 1); p.box((-1.1, 0, 4.92), (.46, .2, .06), DARK); p.box((-1.1, 0, 4.885), (.32, .14, .015), (1, .86, .66), 1); p.box((0, .42, 6.2), (.015, .62, 1.25), (.55, .06, .05), 0, .8); p.pole([(0, 0, 6.8, 1), (0, .75, 6.8, 1)], .014, DARK, 5); p.pole([(0, 0, 5.6, 1), (0, .75, 5.6, 1)], .014, DARK, 5); p.done('lamp1')
p = Prop(); p.turn([(0, .15), (.4, .14), (.46, .09)], (0, 0, 0), (0, 0, 1), WHITE, 8); p.pole([(0, 0, .4, 1), (0, 0, 9.0, .6)], .085, WHITE, 8, rows=3)
for s in (1, -1): p.pole([(0, 0, 8.7, 1), (s * .7, 0, 9.15, .9), (s * 1.5, 0, 9.2, .8)], .035, WHITE, 6, rows=6); p.box((s * 1.75, 0, 9.2), (.66, .24, .07), GREY); p.box((s * 1.75, 0, 9.16), (.46, .17, .015), (1, .95, .85), 1)
p.done('lamp2')

# ---------------------------------------------------------------- traffic lights: lenses face +l
def head(p, l, w, h, r=.10, walk=False):
    n = 2 if walk else 3; p.box((l - .07, w, h), (.14, .30, .30 * n + .04), DARK, 0, .5); p.box((l - .145, w, h), (.01, .44, .30 * n + .18), DARK, 0, .6)
    for i in range(n):
        z = h + (n - 1) * .15 - i * .30; g = (6, 7)[i] if walk else (3, 4, 5)[i]; c = [(.9, .03, .02), (.95, .50, .02), (.02, .75, .25)][(0, 2)[i] if walk else i]
        p.turn([(0, r), (.012, r * .82), (.02, .001)], (l + .001, w, z), (1, 0, 0), c, 12, .4, g)
        t = np.linspace(.25, math.pi - .25, 8); G = [[(l + d, w + math.cos(a) * r * 1.16, z + math.sin(a) * r * 1.16) for a in t] for d in (0, .15)]; grid(p, G, 'soft', DARK, False, away=(l, w, z)); grid(p, [[(q[0], w + (q[1] - w) * .96, z + (q[2] - z) * .96) for q in r_] for r_ in G], 'soft', DARK, False, face_to=(l, w, z)); p.set(0, .6)
p = Prop(); p.turn([(0, .12), (.25, .11), (.3, .07)], (0, 0, 0), (0, 0, 1), STEEL, 8); p.pole([(0, 0, .2, 1), (0, 0, 3.5, 1)], .06, STEEL, 8); head(p, .16, 0, 2.95); p.pole([(0, 0, 2.95, 1), (.05, 0, 2.95, 1)], .03, DARK, 5); p.done('signal0')
p = Prop(); p.turn([(0, .2), (.3, .19), (.36, .13)], (0, 0, 0), (0, 0, 1), STEEL, 10); p.pole([(0, 0, .3, 1), (0, 0, 5.4, .8), (0, .35, 5.95, .7), (0, 1.3, 6.1, .6), (0, 4.6, 6.15, .45)], .12, STEEL, 8, rows=14); head(p, .16, 0, 2.95); head(p, .14, 4.2, 5.75); p.done('signal1')      # the arm reaches to the driver's left
p = Prop(); p.pole([(0, 0, 0, 1), (0, 0, 2.6, 1)], .05, STEEL, 8); head(p, .13, 0, 2.2, .11, True); p.done('walker')

# ---------------------------------------------------------------- signs: faces +l
FONT = None
def word(p, s, l, w, h, size, col):
    c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.resolution_u = 2; o = bpy.data.objects.new('t', c); bpy.context.scene.collection.objects.link(o); me = bpy.data.meshes.new_from_object(o)
    p.add([P(l, w + v.co.x, h + v.co.y) for v in me.vertices], [list(f.vertices) for f in me.polygons], [[(0, 0)] * len(f.vertices) for f in me.polygons], 'soft', col); bpy.data.objects.remove(o); p.set(0, .5)
def disc(p, r, l, h, col, n=24, a0=0.0, rough=.4): p.add([P(l, x, h + y) for x, y in ring(r, n, a0)], [list(range(n))], [[(0, 0)] * n], 'soft', col); p.set(0, rough)
def board(name, face):
    p = Prop(); p.pole([(-.03, 0, 0, 1), (-.03, 0, 2.75, 1)], .03, STEEL, 6); back = {'stop': (8, math.pi / 8), 'cross': (4, math.pi / 4), 'way': (4, math.pi / 4)}.get(name, (24, 0)); p.turn([(0, .3), (.012, .3)], (0, 0, 2.4), (1, 0, 0), GREY, back[0]) if back[0] > 8 else p.add([P(0, x, 2.4 + y) for x, y in ring(.32, *back)][::-1], [list(range(back[0]))], [[(0, 0)] * back[0]], 'soft', GREY); p.set(0, .4); face(p); p.done('sign_' + name, ground=False)
def limit(n):
    def f(p): disc(p, .3, .014, 2.4, (.72, .02, .02)); disc(p, .235, .017, 2.4, (.88, .88, .86)); word(p, str(n), .020, 0, 2.4, .30, (.02, .02, .02))
    return f
board('50', limit(50)); board('70', limit(70)); board('30', limit(30))
board('noentry', lambda p: (disc(p, .3, .014, 2.4, (.72, .02, .02)), p.box((.017, 0, 2.4), (.004, .42, .10), (.88, .88, .86), 0, .4)))
board('stop', lambda p: (disc(p, .32, .014, 2.4, (.72, .02, .02), 8, math.pi / 8), word(p, 'DUR', .018, 0, 2.4, .22, (.88, .88, .86))))
def cross(p):
    disc(p, .32 * 1.0, .010, 2.4, (.03, .12, .55), 4, math.pi / 4); p.add([P(.014, -.17, 2.24), P(.014, .17, 2.24), P(.014, 0, 2.56)], [[0, 1, 2]], [[(0, 0)] * 3], 'soft', (.88, .88, .86)); p.set(0, .4)
    for i in range(3): p.box((.018, -.09 + i * .09, 2.265), (.003, .035, .03), (.02, .02, .02), 0, .5)
    p.pole([(.018, .0, 2.30, 1), (.018, .01, 2.40, 1)], .014, (.02, .02, .02), 5); ball(p, (.018, .01, 2.44), .018, (.3, 1, 1), 8, 5, 'soft', (.02, .02, .02)); p.set(0, .5)
board('cross', cross)
board('way', lambda p: (disc(p, .32, .010, 2.4, (.03, .12, .55), 4, math.pi / 4), p.add([P(.014, w, 2.4 + h) for w, h in [(-.035, -.16), (.035, -.16), (.035, .04), (.10, .04), (0, .17), (-.10, .04), (-.035, .04)]], [list(range(7))], [[(0, 0)] * 7], 'soft', (.88, .88, .86)), p.set(0, .4)))
p = Prop();   # a street's name on a post: the game writes the plate
p.pole([(0, 0, 0, 1), (0, 0, 2.95, 1)], .03, STEEL, 6); p.done('post', ground=False)

# ---------------------------------------------------------------- the pavement
p = Prop()
for i in range(5): p.box((.02 + i * .095, 0, .45), (.075, 1.7, .035), WOOD, 0, .7)
for i in range(3): p.box((-.05 - i * .03, 0, .60 + i * .115), (.03, 1.7, .085), WOOD, 0, .7)
for w in (-.7, .7): p.pole([(.42, w, 0, 1), (.40, w, .42, 1), (-.02, w, .42, 1), (-.13, w, .90, 1)], .022, DARK, 5); p.pole([(-.06, w, 0, 1), (0, w, .42, 1)], .022, DARK, 5)
p.done('bench')
p = Prop(); p.turn([(0, .20), (.04, .22), (.78, .24), (.80, .20), (.70, .18)], (0, 0, .06), (0, 0, 1), (.10, .16, .12), 12); p.pole([(0, 0, 0, 1), (0, 0, .1, 1)], .06, DARK, 6); p.turn([(0, .25), (.05, .23), (.09, .05)], (0, 0, 1.0), (0, 0, 1), (.10, .16, .12), 12)
for a in range(3): p.pole([(.2 * math.cos(a * 2.1), .2 * math.sin(a * 2.1), .82, 1), (.2 * math.cos(a * 2.1), .2 * math.sin(a * 2.1), 1.02, 1)], .012, DARK, 4)
p.done('bin')
p = Prop(); p.turn([(0, .075), (.06, .075), (.08, .055), (.72, .055), (.74, .068), (.80, .068), (.86, .03), (.865, .001)], (0, 0, 0), (0, 0, 1), DARK, 10, .4); p.turn([(0, .058), (.09, .058)], (0, 0, .58), (0, 0, 1), WHITE, 10, .4); p.done('bollard')
p = Prop(); p.box((0, 0, .02), (.36, .36, .04), DARK, 0, .8); p.turn([(0, .14), (.62, .035), (.64, .001)], (0, 0, .04), (0, 0, 1), (.85, .16, .02), 14, .6, colour=[(.85, .16, .02)] * 2); p.turn([(0, .108), (.12, .087)], (0, 0, .21), (0, 0, 1), WHITE, 14, .4); p.turn([(0, .077), (.08, .063)], (0, 0, .40), (0, 0, 1), WHITE, 14, .4); p.done('cone')
p = Prop()                                              # a bus shelter: open towards +l
for w in (-2.0, 0, 2.0): p.pole([(-.75, w, 0, 1), (-.75, w, 2.45, 1)], .04, GREY, 6)
for w in (-2.0, 2.0): p.pole([(.6, w, 0, 1), (.6, w, 2.42, 1)], .035, GREY, 6)
p.box((-.02, 0, 2.52), (1.75, 4.4, .09), (.12, .25, .42), 0, .4); p.box((-.02, 0, 2.465), (1.3, 3.6, .015), (1, 1, 1), 2); p.box((-.75, 0, 1.35), (.02, 3.9, 1.75), (.16, .22, .24), 0, .08); p.box((-.05, -2.0, 1.35), (1.2, .10, 1.8), (.12, .13, .14), 0, .4)
p.box((-.05, -1.945, 1.35), (1.05, .012, 1.6), (.75, .80, .85), 2); p.box((-.05, -2.055, 1.35), (1.05, .012, 1.6), (.80, .72, .60), 2); p.box((-.45, .3, .47), (.36, 2.6, .05), WOOD, 0, .6); p.pole([(-.45, -.8, 0, 1), (-.45, -.8, .45, 1)], .03, GREY, 5); p.pole([(-.45, 1.4, 0, 1), (-.45, 1.4, .45, 1)], .03, GREY, 5); p.done('shelter')
p = Prop(); p.turn([(0, .30), (.02, .30), (.03, .03), (.72, .03)], (0, 0, 0), (0, 0, 1), DARK, 10); p.turn([(0, .36), (.03, .36), (.031, .001)], (0, 0, .72), (0, 0, 1), (.42, .27, .14), 14)      # a cafe table, two chairs, a parasol
for s in (1, -1):
    a = s * .72; p.box((a, 0, .45), (.40, .40, .03), (.40, .26, .13), 0, .7); p.box((a + s * .20, 0, .72), (.03, .38, .30), (.40, .26, .13), 0, .7)
    for x in (-.17, .17):
        for y in (-.17, .17): p.pole([(a + x, y, 0, 1), (a + x, y, .45, 1)], .012, DARK, 4)
    for y in (-.17, .17): p.pole([(a + s * .19, y, .45, 1), (a + s * .21, y, .86, 1)], .012, DARK, 4)
p.done('table')
p = Prop(); p.turn([(0, .28), (.06, .28), (.07, .035)], (0, 0, 0), (0, 0, 1), GREY, 10); p.pole([(0, 0, .05, 1), (0, 0, 2.6, 1)], .025, (.42, .27, .14), 6); C = (.78, .72, .60)
for k in range(8):
    a, b = k * math.pi / 4, (k + 1) * math.pi / 4; q = [(0, 0, 2.62), (1.45 * math.cos(a), 1.45 * math.sin(a), 2.12), (1.45 * math.cos(b), 1.45 * math.sin(b), 2.12)]; v = [(1.45 * math.cos(a), 1.45 * math.sin(a), 1.96), (1.45 * math.cos(b), 1.45 * math.sin(b), 1.96)]
    grid(p, [[q[1], q[2]], [q[0], q[0]]], 'soft', C, False, away=(0, 0, 0)); grid(p, [[q[1], q[2]], [q[0], q[0]]], 'soft', tuple(c * .7 for c in C), False, face_to=(0, 0, 0)); grid(p, [[q[1], q[2]], [v[0], v[1]]], 'soft', C, False, away=(0, 0, 2)); grid(p, [[q[1], q[2]], [v[0], v[1]]], 'soft', tuple(c * .7 for c in C), False, face_to=(0, 0, 2))
p.done('parasol', reach=.4)
p = Prop(); p.box((0, 0, .25), (.5, 1.4, .5), (.30, .29, .27), 0, .8); p.box((0, 0, .49), (.40, 1.3, .03), (.10, .07, .045), 0, .9); p.done('planter')

# ---------------------------------------------------------------- roofs
p = Prop(); p.box((.35, 0, .75), (1.9, 1.9, .06), (.02, .03, .07), 0, .12, -.72); p.turn([(0, .001), (.01, .27), (1.9, .27), (1.91, .001)], (-.55, -.95, 1.62), (0, 1, 0), (.62, .64, .66), 12, .25)
for w in (-.8, .8): p.pole([(1.05, w, 0, 1), (-.55, w, 1.35, 1)], .025, STEEL, 4); p.pole([(-.55, w, 0, 1), (-.55, w, 1.4, 1)], .025, STEEL, 4)
p.done('tank')
p = Prop(); p.pole([(0, 0, 0, 1), (0, 0, .9, 1)], .025, STEEL, 5); p.turn([(0, .001), (.03, .20), (.10, .42)], (.05, 0, .95), (.8, 0, .6), (.62, .62, .60), 14, .6); p.turn([(.10, .42), (.028, .20), (-.002, .001)], (.05, 0, .95), (.8, 0, .6), (.62, .62, .60), 14, .6); p.done('dish', ground=False)
p = Prop(); p.box((0, 0, .42), (.42, .9, .75), (.72, .72, .70), 0, .6); p.turn([(0, .27), (.01, .26), (.011, .001)], (.212, 0, .42), (1, 0, 0), (.12, .12, .13), 14, .6); p.done('cooler', ground=False)

# ---------------------------------------------------------------- boats, bow towards +l, origin on the water line
def hull(p, L, B, D, F, col, deck, sheer=.25, stern=.75):
    """L length, B beam, D draught, F freeboard."""
    n = 14; T = np.linspace(-1, 1, n); G = []; top = []
    for t in T:
        w = B / 2 * (stern + (1 - stern) * min(1, (t + 1) * 1.1) if t < 0 else max(0.012, (1 - max(0, t) ** 2.4))); f = F * (1 + sheer * max(0, t) ** 2); d = D * (1 - max(0, t) ** 3 * .9); q = [(1.0, f), (.985, f * .55), (.95, 0.02), (.80, -d * .45), (.42, -d * .85), (0, -d)]; ll = [L / 2 * t + (L * .05 * (h / F) if t > .5 else 0) for _, h in q]
        G.append([(l, w * k, h) for (k, h), l in zip(q, ll)] + [(l, -w * k, h) for (k, h), l in list(zip(q, ll))[::-1][1:]]); top.append((G[-1][0], G[-1][-1]))
    grid(p, G, 'soft', col, False, away=(0, 0, F)); p.set(0, .25); grid(p, [[a, b] for a, b in top], 'soft', deck, False, face_to=(0, 0, 50)); p.set(0, .6); q = G[0]; p.add([P(*v) for v in q], [list(range(len(q)))], [[(0, 0)] * len(q)], 'soft', col); p.add([P(*v) for v in q], [list(range(len(q)))[::-1]], [[(0, 0)] * len(q)], 'soft', col); p.set(0, .3)
p = Prop(); hull(p, 10.5, 3.3, .6, 1.0, (.86, .87, .88), (.52, .36, .20)); loft(p, [(-1.6, 0, 1.0, .95, 1.35, .5, 4, 6), (.2, 0, 1.05, .95, 1.62, .5, 4, 6), (2.0, 0, .75, .95, 1.45, .5, 3, 6), (3.0, 0, .4, .95, 1.2, .5, 2.5, 6)], 9, 14, 'soft', (.86, .87, .88)); p.set(0, .3); p.pole([(.9, 0, 1.2, 1), (.9, 0, 14.2, .7)], .07, STEEL, 6); p.pole([(.9, 0, 2.5, 1), (-3.7, 0, 2.55, .8)], .055, STEEL, 6); p.pole([(.8, 0, 2.68, 1.0), (-1.5, 0, 2.75, 1.2), (-3.5, 0, 2.70, .8)], .13, (.05, .12, .30), 6, .8)
for a, b in (((5.2, 0, 1.25), (.9, 0, 13.4)), ((-5.1, 0, 1.05), (.9, 0, 14.1)), ((.7, 1.55, 1.05), (.9, 0, 9.5)), ((.7, -1.55, 1.05), (.9, 0, 9.5))): p.pole([(*a, 1), (*b, 1)], .012, STEEL, 3)
p.done('yacht', reach=1.0, ground=False)
p = Prop(); hull(p, 8.2, 2.7, .5, 1.05, (.85, .86, .87), (.80, .80, .78), .35, .9); loft(p, [(-2.0, 0, .95, 1.0, 1.5, .5, 5, 6), (-.5, 0, 1.0, 1.0, 2.35, .5, 4, 6), (.8, 0, .95, 1.0, 2.2, .5, 4, 6), (2.2, 0, .7, 1.0, 1.35, .5, 3, 6)], 9, 14, 'soft', (.05, .06, .08)); p.set(0, .1); p.box((-.2, 0, 2.45), (2.6, 1.9, .08), (.85, .86, .87), 0, .3); p.done('cruiser', reach=1.0, ground=False)
p = Prop(); hull(p, 6.0, 2.1, .4, .7, (.10, .30, .52), (.45, .28, .14), .5, .7); p.box((-1.2, 0, 1.25), (1.3, 1.2, 1.2), (.82, .80, .74), 0, .6); p.box((-1.2, 0, 1.9), (1.6, 1.45, .07), (.62, .10, .06), 0, .6); p.box((-1.2, 0, 1.45), (1.32, 1.0, .45), (.03, .05, .07), 0, .1); p.pole([(1.4, 0, .7, 1), (1.4, 0, 2.6, .7)], .04, WOOD, 5); p.done('fisher', reach=1.0, ground=False)
p = Prop(); hull(p, 58, 11, 2.2, 2.4, (.80, .80, .77), (.40, .28, .18), .18, .7); W = (.84, .84, .81); GL = (.03, .05, .07)      # a city ferry
for l0, l1, w, h0, h1 in ((-23, 20, 9.6, 2.4, 5.0), (-20, 13, 8.8, 5.0, 7.5)): p.box(((l0 + l1) / 2, 0, (h0 + h1) / 2), (l1 - l0, w, h1 - h0), W); p.box(((l0 + l1) / 2, 0, (h0 + h1) / 2 + .25), (l1 - l0 - 1.6, w + .06, 1.0), GL, 2, .1); p.box(((l0 + l1) / 2, 0, h1 + .06), (l1 - l0 + 2.4, w + 1.0, .14), (.62, .63, .62))
p.box((9, 0, 8.9), (4.2, 6.4, 2.4), W); p.box((9.2, 0, 9.2), (4.0, 6.5, .9), GL, 0, .1); p.turn([(0, 1.55), (4.4, 1.35), (4.41, .9)], (-5, 0, 7.5), (0, 0, 1), (.85, .50, .02), 14); p.turn([(0, 1.42), (.8, 1.38)], (-5, 0, 11.1), (0, 0, 1), (.03, .03, .03), 14); p.box((-1, 0, 2.35), (56, 11.2, .16), (.10, .16, .30)); p.pole([(6, 0, 10, 1), (6, 0, 16, .6)], .12, W, 6); p.done('ferry', reach=3, ground=False)

for o in obs.values(): o.data.color_attributes.active_color = o.data.color_attributes['Col']
path = os.path.join(OUT, 'props.glb'); bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_normals=True, export_colors=True, export_yup=True, export_animations=False); pack(path, ()); print('props.glb', os.path.getsize(path))
