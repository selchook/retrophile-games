"""Istanbul Drive's venues, the furniture: every piece stands on y = 0 round its own middle and faces +z (towards the street)."""
import math
import numpy as np
from .kit import ACC, CLAD, FAC, FLOOR, JOI, M, MET, OWN, V, WAL, WHITE, bend, pill, rx, ry, rz, unit

def hx(h): return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5))
g = lambda v: (v, v, v)
BLACK, DARK, BRASS, STEEL, BONE, GLASS, CREAM = g(.018), g(.05), (.78, .53, .22), g(.62), hx('#e9e2d3'), (.20, .24, .23), hx('#f3ecdd')
rng = lambda s: np.random.default_rng(s)
BUILT = {}
def piece(f):
    """Built once, wherever it is used."""
    def get(*a, **k):
        key = f.__name__ + ''.join('-' + str(x) for x in a) + ''.join(f'-{x}{y}' for x, y in k.items())
        if key not in BUILT: BUILT[key] = f(*a, **k); BUILT[key].name = key
        return BUILT[key]
    return get

# ---------------------------------------------------------------- tables and chairs
def leg(m, x, z, h, r0=.018, r1=.011, dx=0., dz=0., s='walnut', col=WHITE, slot=OWN): m.tube([(x, h, z, r0), (x + dx, 0, z + dz, r1)], 1, s, col, slot, 8)
@piece
def rattan():
    """A Paris bistro chair: bent canes, a woven seat and back."""
    m = M(); C = (1.0, .82, .60); s = 'cane'
    for x in (-1, 1):
        m.tube([(x * .19, 0, .20), (x * .175, .45, .185)], .0125, s, C, seg=6, cap=False); m.tube([(x * .175, 0, -.22), (x * .17, .46, -.19), (x * .185, .68, -.225), (x * .16, .84, -.265), (0, .915, -.288)], .0125, s, C, seg=6, smooth=2, cap=False)
        m.tube([(x * .187, .14, .19), (x * .176, .16, -.21)], .008, s, C, seg=4, cap=False); m.tube([(x * .178, .43, .16), (x * .20, .55, .02), (x * .185, .66, -.21)], .010, s, C, seg=5, smooth=2, cap=False)
    m.tube([(-.185, .15, .19), (0, .20, .19), (.185, .15, .19)], .008, s, C, seg=4, smooth=2, cap=False); m.cut(pill(.41, .41, .08, 4), .445, .475, 'cane', slot=ACC, bevel=.008)
    G = [[(x * (.165 - .02 * t * t), .52 + .34 * t, -.20 - .075 * t - .045 * (1 - (x) ** 2)) for x in np.linspace(-1, 1, 6)] for t in np.linspace(0, 1, 4)]; m.grid(G, 'cane', slot=ACC, both=True); return m.foot(-.22, -.28, .22, .22, .9)
@piece
def velvet():
    """A dining chair with a rounded, upholstered back that runs into short arms."""
    m = M()
    for x, z in ((-1, 1), (1, 1), (-1, -1), (1, -1)): leg(m, x * .19, z * .18, .40, dx=x * .035, dz=z * .04)
    m.cut(pill(.50, .48, .14), .39, .435, 'walnut'); m.grid([[(.245 * k * math.cos(a) * (1 + .05 * (abs(math.sin(2 * a)))), y, .235 * k * math.sin(a) * (1 + .05 * abs(math.sin(2 * a)))) for a in np.arange(24) * math.tau / 24] for k, y in ((.98, .435), (1.02, .46), (1.0, .492), (.90, .510), (.5, .518), (.002, .518))], 'velvet', slot=ACC, loop=True)
    G = []; A = np.linspace(-.18, math.pi + .18, 19)
    for y, o, w in ((.44, .25, .0), (.46, .272, .0), (.60, .280, .0), (.74, .288, .0), (.80, .284, .0), (.815, .268, .0), (.80, .248, .0), (.62, .232, .0), (.50, .200, .0)):
        G.append([(o * math.cos(a), .50 + (y - .50) * (.42 + .58 * max(0, math.sin(a)) ** .7) if y > .5 else y, -o * 1.02 * math.sin(a)) for a in A])
    m.grid(G, 'velvet', slot=ACC)
    for e in (0, -1): p = np.array(G)[:, e]; m.add(np.concatenate([p, p.mean(0)[None]]), [[i, i + 1, len(p)] if e else [i + 1, i, len(p)] for i in range(len(p) - 1)], np.zeros((len(p) - 1, 3, 2)), 'velvet', slot=ACC)
    return m.foot(-.27, -.29, .27, .24, .8)
@piece
def tub():
    """A low, deep armchair."""
    m = M(); A = np.linspace(-.35, math.pi + .35, 21); G = []
    for x, z in ((-1, 1), (1, 1), (-1, -1), (1, -1)): m.turn([(.012, 0), (.018, .12)], (x * .25, 0, z * .22), 'brushed', slot=MET, seg=8)
    m.grid([[(k * .33 * math.cos(a) * (1 + .10 * abs(math.sin(2 * a))), y, k * .33 * math.sin(a) * (1 + .10 * abs(math.sin(2 * a))) + .02) for a in np.arange(28) * math.tau / 28] for k, y in ((.94, .11), (1, .14), (1.02, .33), (1, .40), (.93, .43), (.6, .445), (.002, .448))], 'linen', slot=ACC, loop=True)
    for y, o in ((.12, .33), (.16, .375), (.45, .395), (.66, .392), (.71, .375), (.72, .345), (.69, .315), (.46, .300), (.42, .295)): G.append([(o * math.cos(a), y if y < .45 else .45 + (y - .45) * (.55 + .45 * max(0, math.sin(a)) ** .5), .02 - o * math.sin(a)) for a in A])
    m.grid(G, 'linen', slot=ACC)
    for e in (0, -1): p = np.array(G)[:, e]; m.add(np.concatenate([p, p.mean(0)[None]]), [[i, i + 1, len(p)] if e else [i + 1, i, len(p)] for i in range(len(p) - 1)], np.zeros((len(p) - 1, 3, 2)), 'linen', slot=ACC)
    return m.foot(-.4, -.4, .4, .38, .7)
@piece
def stool():
    m = M(); m.turn([(.20, 0), (.20, .012), (.19, .02), (.025, .03), (.022, .62), (.05, .64)], s='brushed', slot=MET, seg=18); m.turn([(.155, .25), (.165, .25), (.165, .262), (.155, .262), (.155, .25)], s='brushed', slot=MET, seg=18); m.tube([(-.16, .256, 0), (.16, .256, 0)], .006, 'brushed', slot=MET, seg=6); m.turn([(.05, .64), (.17, .645), (.185, .67), (.182, .705), (.15, .722), (.001, .725)], s='velvet', slot=ACC, seg=20); return m.foot(-.2, -.2, .2, .2, .7)
@piece
def round_table(top='calacatta', r=.35):
    m = M(); m.turn([(.23, 0), (.235, .012), (.21, .022), (.05, .045), (.03, .07), (.026, .40), (.03, .66), (.075, .70), (.08, .715)], s='plain', col=BLACK, slot=OWN, seg=18); m.turn([(r - .02, .715), (r, .717), (r + .003, .722), (r + .003, .736), (r, .742)], s='brushed', slot=MET, seg=28); m.turn([(r, .7415), (.001, .7420)], s=top, seg=28, crease=10); q = m.q[-1]; q['uv'] = q['P'][:, :, [0, 2]] / 2.4 + .37; return m.foot(-r, -r, r, r, .74)
def cup(m, x, y, z, r=.040, col=CREAM, full=(.045, .018, .007), turn=0.):
    m.turn([(r * 1.3, .001), (r * 1.95, .014), (r * 1.1, .007), (.001, .007)], (x, y, z), 'plain', col, seg=12); m.turn([(r * .5, .006), (r * .85, .020), (r, .056), (r * .90, .047)], (x, y, z), 'plain', col, seg=10); m.turn([(r * .90, .046), (.001, .0462)], (x, y, z), 'plain', full, seg=10); c, s = math.cos(turn), math.sin(turn); m.tube([(x + c * r * .9, y + .046, z + s * r * .9), (x + c * r * 1.5, y + .040, z + s * r * 1.5), (x + c * r * .75, y + .020, z + s * r * .75)], .0045, 'plain', col, seg=4, smooth=2)
def glass(m, x, y, z, h=.12, r=.030, fill=None):
    m.turn([(r * .85, 0), (r, h), (r * .80, .012), (.001, .010)], (x, y, z), 'plain', (.62, .68, .68), seg=9)
    if fill: m.turn([(r * .95, h * .72), (.001, h * .725)], (x, y, z), 'plain', fill, seg=9)
def wine(m, x, y, z, fill=None):
    m.turn([(.034, 0), (.004, .006), (.0035, .09), (.030, .118), (.040, .155), (.033, .205), (.036, .150), (.010, .104)], (x, y, z), 'plain', (.60, .66, .66), seg=9)
    if fill: m.turn([(.036, .143), (.001, .144)], (x, y, z), 'plain', fill, seg=9)
def bottle(m, x, y, z, col=(.010, .028, .012), label=CREAM, k=1.0, cap=None, axis=None, seg=8):
    m.turn([(.036 * k, 0), (.037 * k, .05 * k), (.037 * k, .15 * k), (.036 * k, .19 * k), (.013 * k, .245 * k), (.0125 * k, .30 * k), (.001, .302 * k)], (x, y, z), 'plain', seg=seg, axis=axis, colour=lambda u, v: label if .17 < u < .33 else (cap or col) if u > .67 else col)
def cake(m, x, y, z, r, h, col, top, dots=None, seg=20):
    m.turn([(r, 0), (r, h * .86), (r * .96, h), (.001, h)], (x, y, z), 'cement', seg=seg, colour=lambda u, v: top if u > .45 else col)
    if dots:
        if r < .06: m.ball((x, y + h + .010, z), .013, col=dots, seg=6, rings=4)
        else: [m.ball((x + math.cos(i * math.tau / 8) * r * .74, y + h + .008, z + math.sin(i * math.tau / 8) * r * .74), .013, col=dots, seg=6, rings=4) for i in range(8)]
def croissant(m, x, y, z, a, k=1.0): t = np.linspace(-1, 1, 8); m.tube([(x + math.cos(a) * .055 * q * k + math.sin(a) * .022 * q * q, y + .020 * k, z - math.sin(a) * .055 * q * k + math.cos(a) * .022 * q * q, k * (.30 + .70 * (1 - q * q) ** .6) * (1 + .10 * (i % 2))) for i, q in enumerate(t)], .021, 'cement', (.62, .32, .10), seg=6)
@piece
def coffee(n=2, seed=1):
    """What stands on a café's table: cups, water, something sweet, a small vase."""
    r = rng(seed); m = M(); y = 0
    for i in range(n): a = math.pi / 2 + i * math.tau / n + .3; cup(m, math.cos(a) * .19, y, math.sin(a) * .19, turn=a + 1, full=(.045, .018, .007) if i % 2 else (.36, .20, .09)); glass(m, math.cos(a + .55) * .21, y, math.sin(a + .55) * .21, .095, .026)
    m.turn([(.001, 0), (.075, .004), (.085, .012), (.080, .013), (.001, .008)], (.03, 0, -.02), 'plain', CREAM, seg=16)
    if seed % 2: croissant(m, .02, .010, -.03, .6)
    else: cake(m, .03, .010, -.02, .038, .045, (.78, .55, .28), (.88, .80, .66), (.55, .02, .03), 14)
    m.turn([(.020, 0), (.026, .03), (.012, .085), (.015, .095)], (-.10, 0, -.06), 'plain', slot=ACC, seg=10)
    for i in range(4): a = i * 1.7 + seed; m.tube([(-.10, .08, -.06), (-.10 + math.cos(a) * .03, .17 + .02 * (i % 2), -.06 + math.sin(a) * .03)], .0016, 'plain', (.05, .12, .03), seg=4); m.ball((-.10 + math.cos(a) * .032, .178 + .02 * (i % 2), -.06 + math.sin(a) * .032), .014, col=[(.80, .50, .48), (.85, .78, .62), (.62, .16, .20)][i % 3], seg=7, rings=5)
    return m
@piece
def cloth_table(w=.86, d=.86, places=2, seed=3):
    """A table under a white cloth that falls in folds, laid for dinner."""
    m = M(); r = rng(seed); h = .75; O = pill(w, d, .03, 4); n = 56; peri = np.concatenate([[0], np.cumsum(np.linalg.norm(np.roll(O, -1, 0) - O, axis=1))]); t = np.linspace(0, peri[-1], n, endpoint=False); C = np.concatenate([O, O[:1]]); ring = np.stack([np.interp(t, peri, C[:, k]) for k in range(2)], 1); nx = ring / np.linalg.norm(ring, axis=1, keepdims=True); corner = np.minimum(1, (np.abs(ring[:, 0]) / (w / 2)) * (np.abs(ring[:, 1]) / (d / 2))) ** 5; G = []
    for y, o, f in ((h, -.01, 0), (h - .004, 0, 0), (h - .02, .006, .1), (h - .19, .018, .65), (h - .42, .030, 1.25)): wave = f * (.010 * np.sin(t * 34 + 1) + .014 * np.sin(t * 19)) + corner * f * .075; G.append(np.concatenate([(ring[:, :1] + nx[:, :1] * (o + wave)[:, None]), np.full((n, 1), y) - (corner * f * .05)[:, None], (ring[:, 1:] + nx[:, 1:] * (o + wave)[:, None])], 1))
    m.grid(G, 'linen', (.93, .91, .87), loop=True, crease=75); m.cut(ring, h - .002, h, 'linen', (.93, .91, .87), bottom=False)
    for x, z in ((-1, 1), (1, 1), (-1, -1), (1, -1)): leg(m, x * (w / 2 - .09), z * (d / 2 - .09), h - .05, .024, .017)
    seats = [(0, d / 2 - .19, 0), (0, -(d / 2 - .19), math.pi)] if places == 2 else [(0, d / 2 - .19, 0), (0, -(d / 2 - .19), math.pi), (w / 2 - .19, 0, math.pi / 2), (-(w / 2 - .19), 0, -math.pi / 2)]
    for x, z, a in seats:
        c, s = math.cos(a), math.sin(a); P = lambda p, q: (x + p * c + q * s, h, z - p * s + q * c); m.turn([(.001, .002), (.09, .003), (.135, .016), (.130, .018), (.085, .007), (.001, .006)], (x, h, z), 'plain', CREAM, seg=16); m.cut(np.array([(-.030, -.075), (.030, -.075), (.030, .075), (-.030, .075)]), 0, .012, 'linen', slot=ACC, at=(x, h + .008, z))
        for o in (-.165, -.185, .165): p, q = P(o, .085), P(o, -.085); m.tube([(p[0], h + .004, p[2], 1), (q[0], h + .004, q[2], 1.7)], .0042, 'brushed', STEEL, seg=5, flat=.4)
        p = P(.13, -.15); wine(m, p[0], h, p[2], (.16, .006, .018) if r.random() < .6 else (.80, .62, .26)); p = P(.04, -.17); glass(m, p[0], h, p[2], .10, .030)
    m.turn([(.034, 0), (.036, .07), (.033, .07), (.030, .012), (.001, .012)], (.02, h, .02), 'plain', (.70, .45, .22), glow=60, seg=12); m.turn([(.012, .015), (.012, .04), (.001, .042)], (.02, h, .02), 'plain', CREAM, glow=150, seg=8); return m.lamp(.02, h + .10, .02, .10, .02).foot(-w / 2, -d / 2, w / 2, d / 2, h)
# ---------------------------------------------------------------- the café
@piece
def pastry(w=3.0):
    """The counter: fluted front, marble, a case of glass with three shelves of cakes, the till beside it."""
    m = M(); d, h = .72, 1.32; r = rng(5); m.slab(-w / 2, w / 2, 0, .10, -d / 2 + .04, d / 2 - .05, 'plain', col=BLACK); m.sheet((-w / 2, .10, d / 2), (w, 0, 0), (0, .40, 0), 'fluted', max(2, int(w / .4)), 2, slot=JOI); m.slab(-w / 2, w / 2, .10, .50, -d / 2, d / 2 - .001, 'plain', slot=JOI, faces='xXzy'); m.slab(-w / 2 - .02, w / 2 + .02, .50, .545, -d / 2 - .01, d / 2 + .03, 'calacatta', bevel=.006)
    case = w * .70; x0, x1 = -w / 2 + .02, -w / 2 + case
    for y in (.565, .82, 1.06): m.slab(x0 + .02, x1 - .02, y, y + .012, -d / 2 + .10, d / 2 - .06, 'plain', col=(.72, .78, .77)); m.slab(x0 + .02, x1 - .02, y + .235, y + .243, d / 2 - .075, d / 2 - .06, 'plain', col=(1, .86, .62), glow=170)
    for x in np.linspace(x0 + .35, x1 - .35, max(2, int(case / .7))): m.lamp(x, 1.24, .10, .20, .02)
    for x in (x0, x1): m.slab(x - .012, x + .012, .545, h, -d / 2 + .06, d / 2 - .02, 'brushed', slot=MET)
    m.slab(x0, x1, h - .02, h + .012, -d / 2 + .05, d / 2 - .02, 'brushed', slot=MET, bevel=.004); m.slab(x0, x1, .545, .565, d / 2 - .04, d / 2 - .02, 'brushed', slot=MET)
    KIND = [lambda x, y, z: croissant(m, x, y, z, .3 + r.random() * .6, 1.05), lambda x, y, z: cake(m, x, y, z, .045, .040, (.72, .42, .16), (.80, .10, .10), (.62, .02, .04), 9), lambda x, y, z: cake(m, x, y, z, .042, .055, (.24, .10, .045), (.12, .045, .02), (.82, .62, .26), 9), lambda x, y, z: m.tube([(x - .055, y + .022, z), (x + .055, y + .022, z)], .024, 'cement', (.60, .30, .11), seg=7) and m.box((x, y + .046, z), (.10, .008, .030), 'plain', (.13, .045, .02)), lambda x, y, z: cake(m, x, y, z, .040, .035, (.70, .46, .20), (.86, .70, .22), None, 9), lambda x, y, z: cake(m, x, y, z, .038, .050, (.86, .80, .70), (.40, .55, .28), (.25, .40, .14), 9), lambda x, y, z: m.ball((x, y + .026, z), .034, 'cement', (.68, .38, .15), seg=8, rings=5, k=(1, .8, 1))]
    for j, y in enumerate((.577, .832, 1.072)):
        n = int(case / .30)
        for i in range(n):
            cx = x0 + .06 + (i + .5) * (case - .12) / n; k = (i * 3 + j * 2 + 1) % len(KIND); m.slab(cx - .125, cx + .125, y, y + .008, -.24, .27, 'brushed' if (i + j) % 2 else 'nero', slot=MET if (i + j) % 2 else OWN)
            if (i + j) % 4 == 2 and j == 2: cake(m, cx, y + .008, .02, .11, .085, [(.84, .76, .64), (.20, .08, .035), (.80, .44, .42)][(i + j) % 3], [(.90, .84, .74), (.10, .035, .015), (.86, .60, .56)][(i + j) % 3], (.60, .02, .03), 26); continue
            for a in range(2):
                for b in range(3): KIND[k](cx - .058 + a * .116, y + .008, -.12 + b * .155)
            m.box((cx, y + .035, .285), (.07, .045, .002), 'plain', CREAM, tilt=rx(-.3))
    x = x1 + (w - case) / 2; m.box((x, .75, -.05), (.30, .20, .012), 'plain', BLACK, tilt=rx(-.35), bevel=.004); m.box((x, .755, -.043), (.28, .18, .006), 'plain', (.35, .55, .75), tilt=rx(-.35), glow=70); m.tube([(x, .55, -.08), (x, .70, -.07)], .018, 'plain', DARK); m.box((x + .22, .575, .12), (.09, .03, .16), 'plain', DARK, bevel=.006)
    m.turn([(.05, 0), (.055, .16), (.05, .17)], (x - .24, .545, .10), 'plain', (.75, .80, .79), seg=14); [m.ball((x - .24 + .02 * math.cos(i * 2.4), .575 + i * .016, .10 + .02 * math.sin(i * 2.4)), .022, 'cement', (.50, .25, .09), seg=7, rings=5) for i in range(7)]
    return m.foot(-w / 2, -d / 2, w / 2, d / 2 + .03, h)
def pane_pastry(w=3.0): return dict(w=w * .70 - .03, x=-w / 2 + w * .35 + .01, y0=.565, y1=1.31, z=.335)
@piece
def machine():
    """An espresso machine with two groups, a grinder on each side."""
    m = M(); m.slab(-.40, .40, .06, .40, -.26, .16, 'brushed', slot=MET, bevel=.03); m.slab(-.42, .42, .40, .43, -.28, .20, 'brushed', STEEL, bevel=.008); m.slab(-.40, .40, .035, .075, -.24, .30, 'brushed', STEEL, bevel=.008); m.slab(-.38, .38, .14, .34, .155, .17, 'plain', col=DARK)
    for x in (-.30, .30): m.tube([(x, 0, .1), (x, .04, .1)], .022, 'plain', BLACK); m.tube([(x, .33, .20), (x * 1.08, .30, .26), (x * 1.10, .15, .27)], .007, 'brushed', STEEL, seg=6, smooth=4)
    for x in (-.16, .16): m.turn([(.045, 0), (.045, .06)], (x, .24, .22), 'brushed', STEEL, seg=14); m.tube([(x, .245, .25), (x, .235, .40)], .014, 'walnut'); cup(m, x, .075, .22, .032)
    for i in range(10): m.turn([(.022, 0), (.032, .045), (.029, .045), (.018, .006)], (-.32 + (i % 5) * .078, .43, -.18 + (i // 5) * .085), 'plain', CREAM, seg=10)
    for x in (-.60, .60): m.slab(x - .09, x + .09, 0, .30, -.16, .10, 'plain', col=DARK, bevel=.02); m.turn([(.05, .30), (.085, .42), (.085, .47), (.02, .48)], (x, 0, -.04), 'plain', (.30, .16, .08), seg=14); m.tube([(x, .18, .10), (x, .16, .19)], .012, 'brushed', STEEL)
    return m
@piece
def backbar(w=3.6):
    """The wall behind a bar: tiles, a worktop, shelves with cups, jars and bottles, light under each."""
    m = M(); r = rng(7); m.slab(-w / 2, w / 2, 0, .88, -.28, .28, 'plain', slot=JOI, faces='xXZ'); [m.slab(x - .003, x + .003, .06, .86, .279, .284, 'plain', col=DARK) for x in np.linspace(-w / 2, w / 2, int(w / .5) + 1)]; [m.tube([(x - .06, .80, .30), (x + .06, .80, .30)], .006, 'brushed', slot=MET, seg=6) for x in np.linspace(-w / 2, w / 2, int(w / .5) + 1)[:-1] + .25]
    m.slab(-w / 2, w / 2, .88, .92, -.30, .32, 'calacatta', bevel=.005); m.sheet((-w / 2, .92, -.295), (w, 0, 0), (0, 2.0, 0), 'zellige', max(2, int(w / .4)), 5, slot=ACC)
    for k, y in enumerate((1.50, 1.86, 2.22)):
        m.slab(-w / 2 + .08, w / 2 - .08, y, y + .035, -.29, -.05, 'walnut', turn=True, bevel=.003); m.slab(-w / 2 + .1, w / 2 - .1, y - .010, y, -.10, -.08, 'plain', col=(1, .82, .56), glow=190); x = -w / 2 + .20
        while x < w / 2 - .18:
            q = r.random(); z = -.17
            if q < .30: bottle(m, x, y + .035, z, [(.010, .030, .012), (.20, .08, .02), (.55, .60, .58), (.03, .015, .01)][int(r.random() * 4)], [CREAM, (.10, .05, .03), (.65, .45, .15)][int(r.random() * 3)], .85, slot_cap(r)); x += .095
            elif q < .55: m.turn([(.052, 0), (.055, .12), (.048, .135), (.05, .15), (.001, .160)], (x, y + .035, z), 'plain', seg=9, colour=lambda u, v, c=[(.30, .15, .07), (.62, .42, .20), (.16, .20, .09)][int(r.random() * 3)]: c if u < .5 else (.62, .44, .20)); x += .135
            else:
                for j in range(1 + int(r.random() * 3)): m.turn([(.026, 0), (.040, .05), (.022, .006)], (x, y + .035 + j * .032, z), 'plain', CREAM, seg=8)
                x += .11
    for x in np.linspace(-w / 2 + .4, w / 2 - .4, max(2, int(w / .9))): m.lamp(x, 1.46, -.12, .30, .03)
    return m.foot(-w / 2, -.3, w / 2, .32, 1)
def slot_cap(r): return [None, (.65, .45, .15), (.45, .02, .03)][int(r.random() * 3)]
@piece
def board(w=1.0): return M().box((0, 0, 0), (w + .06, w + .06, .03), 'walnut', bevel=.006).sheet((-w / 2, -w / 2, .017), (w, 0, 0), (0, w, 0), 'menu', uv=(0, 0, 1, 1), glow=26)
@piece
def banquette(w=2.4):
    m = M(); m.slab(-w / 2, w / 2, .08, .36, -.28, .26, 'walnut', turn=True); m.slab(-w / 2 + .02, w / 2 - .02, 0, .08, -.26, .20, 'plain', col=BLACK); n = max(2, round(w / .8))
    for i in range(n): x0 = -w / 2 + w * i / n; m.pad((x0 + w / n / 2, .425, .0), (w / n - .008, .14, .54), .05, 'velvet', slot=ACC, puff=.012)
    k = max(4, round(w / .22))
    for i in range(k): x = -w / 2 + w * (i + .5) / k; m.box((x, .76, -.225), (w / k - .002, .56, .11), 'velvet', slot=ACC, bevel=.045)
    m.slab(-w / 2, w / 2, 1.04, 1.075, -.30, -.15, 'walnut', turn=True, bevel=.006); return m.foot(-w / 2, -.3, w / 2, .28, 1.05)
# ---------------------------------------------------------------- light
@piece
def globe(drop=1.1, r=.13):
    """Hangs from y = 0."""
    m = M(); m.turn([(.045, -.02), (.045, 0)], s='brushed', slot=MET, seg=12); m.tube([(0, -.02, 0), (0, -drop + r + .03, 0)], .005, 'brushed', slot=MET, seg=5); m.turn([(.035, -drop + r - .01), (.032, -drop + r + .04), (.006, -drop + r + .05)], s='brushed', slot=MET, seg=12); m.ball((0, -drop, 0), r, col=(1, .84, .62), glow=175, seg=16, rings=9); return m.lamp(0, -drop, 0, 1.0, r)
@piece
def spot(): return M().turn([(.05, -.012), (.06, -.004), (.06, 0)], s='plain', col=(.85, .84, .80), seg=12).turn([(.001, -.011), (.046, -.010)], s='plain', col=(1, .92, .78), glow=235, seg=12).lamp(0, -.05, 0, .62, .03)
@piece
def ring_light(r=.8, drop=.9):
    m = M(); m.turn([(r - .03, -drop), (r + .03, -drop), (r + .03, -drop + .05), (r - .03, -drop + .05), (r - .03, -drop)], s='brushed', slot=MET, seg=44); m.turn([(r - .024, -drop - .003), (r + .024, -drop - .002)], s='plain', col=(1, .90, .74), glow=235, seg=44); [m.tube([(math.cos(a) * r, -drop + .05, math.sin(a) * r), (0, 0, 0)], .003, 'brushed', slot=MET, seg=4) for a in (0, 2.09, 4.19)]
    for i in range(6): a = i * math.tau / 6; m.lamp(math.cos(a) * r, -drop - .04, math.sin(a) * r, .42, .05)
    return m
@piece
def chandelier(r=.62, drop=1.05, arms=8):
    """Brass arms with opal glasses round a stem."""
    m = M(); m.turn([(.07, -.03), (.07, 0)], s='brushed', slot=MET, seg=14); m.tube([(0, -.03, 0), (0, -drop, 0)], .012, 'brushed', slot=MET); m.turn([(.001, -drop - .07), (.03, -drop - .05), (.055, -drop), (.03, -drop + .05), (.012, -drop + .09)], s='brushed', slot=MET, seg=14)
    for i in range(arms):
        a = i * math.tau / arms; c, s = math.cos(a), math.sin(a); up = .10 * (i % 2); m.tube([(c * .04, -drop, s * .04), (c * r * .5, -drop - .10 + up * .4, s * r * .5), (c * r, -drop + .04 + up, s * r)], .008, 'brushed', slot=MET, seg=5, smooth=3); m.turn([(.04, 0), (.045, .008), (.012, .02)], (c * r, -drop + .04 + up, s * r), 'brushed', slot=MET, seg=10); m.ball((c * r, -drop + .115 + up, s * r), .062, col=(1, .86, .64), glow=190, seg=10, rings=6, k=(1, 1.15, 1)); m.lamp(c * r, -drop + .115 + up, s * r, .34, .06)
    return m
@piece
def sconce(): m = M(); m.slab(-.03, .03, -.16, .16, 0, .02, 'brushed', slot=MET, bevel=.006); m.tube([(0, 0, .02), (0, 0, .09)], .008, 'brushed', slot=MET); m.turn([(.055, -.11), (.055, .11)], (0, 0, .11), 'linen', (1, .84, .60), seg=16, glow=130); return m.lamp(0, .02, .13, .45, .05)
# ---------------------------------------------------------------- green
def bush(m, w, h, d, y, seed=1, s='leaves'):
    """Clipped box: soft edges, an uneven face."""
    r = rng(seed); n, k = max(3, int(w / .16)), 18; G = []; O = pill(1, 1, .28, 5)[:, ::-1]; O = np.stack([np.interp(np.linspace(0, len(O), k, endpoint=False), np.arange(len(O) + 1), np.append(O[:, j], O[0, j])) for j in range(2)], 1)
    for i in range(n + 1): t = i / n; e = .80 if i in (0, n) else .94 if i in (1, n - 1) else 1; G.append([(-w / 2 + w * t, y + h / 2 + a * h * e * (1 + .05 * r.standard_normal()), b * d * e * (1 + .06 * r.standard_normal())) for a, b in O])
    return m.grid(G, s, loop=True, close=True, crease=80)
@piece
def planter(w=1.4, h=.45, green=.50, s='plain', seed=1): m = M(); m.slab(-w / 2, w / 2, 0, h, -.19, .19, s, slot=JOI if s == 'plain' else OWN, bevel=.010); m.slab(-w / 2 + .03, w / 2 - .03, h - .02, h + .003, -.16, .16, 'plain', col=(.03, .02, .012)); bush(m, w - .06, green, .34, h - .02, seed); return m.foot(-w / 2, -.19, w / 2, .19, h + green)
@piece
def topiary(seed=1):
    """A ball of box on a stem in a square pot."""
    m = M(); m.cut(pill(.42, .42, .02, 3), 0, .42, 'plain', slot=JOI, bevel=.012); m.slab(-.18, .18, .40, .425, -.18, .18, 'plain', col=(.03, .02, .012)); m.tube([(0, .4, 0), (.01, .75, 0), (0, 1.05, 0)], .018, 'walnut', smooth=4); r = rng(seed)
    G = [[((.27 * math.sin(a) * math.cos(b)) * (1 + .05 * r.standard_normal()), 1.28 - .27 * math.cos(a) * (1 + .02 * r.standard_normal()), (.27 * math.sin(a) * math.sin(b)) * (1 + .05 * r.standard_normal())) for b in np.arange(18) * math.tau / 18] for a in np.linspace(.05, math.pi - .05, 13)]; m.grid(G, 'leaves', loop=True, crease=90); return m.foot(-.21, -.21, .21, .21, 1.5)
@piece
def palm(seed=2):
    """A tall plant for a corner."""
    m = M(); r = rng(seed); m.turn([(.13, 0), (.19, .06), (.21, .30), (.19, .36), (.17, .36), (.165, .33), (.001, .33)], s='cement', slot=OWN, col=(.85, .80, .72), seg=18)
    for i in range(13):
        a = i * 2.4 + r.random() * .4; L = .75 + r.random() * .75; up = .75 + r.random() * .7; c, s = math.cos(a), math.sin(a); T = np.linspace(0, 1, 8); P = np.array([(c * L * t * .75, .33 + up * math.sin(t * 1.9) , s * L * t * .75) for t in T]); m.tube([(*p, 1 - .6 * t) for p, t in zip(P, T)], .006, 'plain', (.09, .16, .04), seg=4); W = [.02, .07, .105, .115, .10, .075, .04, .004]; n = np.array([-s, 0, c]); G = [[p - n * w + [0, -.018 * (w > .05), 0], p + [0, .012, 0], p + n * w + [0, -.018 * (w > .05), 0]] for p, w in zip(P, W)]; m.grid(G, 'plain', (.045 + .03 * r.random(), .13 + .05 * r.random(), .025), both=True)
    return m.foot(-.2, -.2, .2, .2, 1.4)
@piece
def flowers(h=.42, seed=4, col=0):
    """A vase with branches in flower."""
    m = M(); r = rng(seed); m.turn([(.05, 0), (.085, .05), (.095, .12), (.06, .20), (.038, .24), (.048, .26), (.042, .26)], s='plain', slot=ACC, seg=18); C = [[(.86, .62, .60), (.90, .80, .74)], [(.86, .84, .78), (.80, .76, .60)], [(.60, .06, .08), (.75, .22, .16)]][col]
    for i in range(13):
        a = r.random() * math.tau; q = .05 + r.random() * .20; y = .26 + h * (.45 + .55 * r.random()); p = (math.cos(a) * q, y, math.sin(a) * q); m.tube([(0, .22, 0), (p[0] * .5, y * .75, p[2] * .5), p], .0028, 'plain', (.07, .11, .04), seg=3, smooth=2)
        for j in range(3): m.ball((p[0] + r.normal() * .022, p[1] + r.normal() * .02, p[2] + r.normal() * .022), .020 + .014 * r.random(), col=C[(i + j) % 2], seg=6, rings=4)
        if i % 2: b = a + 1; m.add([p, (p[0] + math.cos(b) * .07, p[1] - .05, p[2] + math.sin(b) * .07), (p[0] + math.cos(b + .5) * .05, p[1] - .08, p[2] + math.sin(b + .5) * .05)], [[0, 1, 2], [0, 2, 1]], np.zeros((2, 3, 2)), 'plain', (.06, .13, .035))
    return m
# ---------------------------------------------------------------- the terrace
@piece
def parasol(w=2.9):
    """A square market parasol: ribs, a taut cloth with a hem, a weight below."""
    m = M(); m.cut(pill(.62, .62, .04, 3), 0, .07, 'cement', (.55, .53, .50), bevel=.012); m.tube([(0, .05, 0), (0, 2.75, 0)], .027, 'oak', seg=10); m.turn([(.05, 0), (.05, .05)], (0, 2.05, 0), 'brushed', slot=MET, seg=12); H, E = 2.86, 2.28; n = 6; h = w / 2
    for q in range(4):
        R = ry(q * math.pi / 2); A = np.array([-h, E, h]); B = np.array([h, E, h]); T = np.array([0, H, 0]); G = [[T + (A + (B - A) * (i / n) - T) * t + [0, -.045 * math.sin(math.pi * i / n) * t * t - .03 * math.sin(math.pi * t), 0] for i in range(n + 1)] for t in np.linspace(.02, 1, 6)]; G = np.array(G) @ R.T; m.grid(G, 'twill', slot=ACC, flip=True, crease=70); m.grid(G - [0, .006, 0], 'twill', g(.72), slot=ACC, crease=70)
        V0 = G[-1]; m.grid([V0, V0 + [0, -.10, 0], V0 + [0, -.20, 0]], 'twill', slot=ACC, both=True, flip=True); m.tube([(0, H - .06, 0), tuple(R @ [h * .5, (H + E) / 2 - .075, h * .5]), tuple(R @ [h * .985, E - .05, h * .985])], .011, 'oak', seg=6); m.tube([(0, 2.08, 0), tuple(R @ [h * .5, E + .20, h * .5])], .009, 'oak', seg=6)
    m.turn([(.03, 0), (.045, .03), (.012, .08), (.001, .10)], (0, H - .02, 0), 'oak', seg=10); return m.foot(-.31, -.31, .31, .31, .1)
@piece
def rail(w=1.5):
    """A panel of glass between two brass posts; the pane is drawn with the windows."""
    m = M(); [m.turn([(.05, 0), (.05, .012), (.016, .02), (.016, 1.0), (.022, 1.01), (.022, 1.03), (.001, 1.035)], (x, 0, 0), 'brushed', slot=MET, seg=10) for x in (-w / 2, w / 2)]; m.tube([(-w / 2, .985, 0), (w / 2, .985, 0)], .014, 'brushed', slot=MET, seg=8); m.slab(-w / 2 + .03, w / 2 - .03, .06, .075, -.012, .012, 'brushed', slot=MET); return m.foot(-w / 2, -.03, w / 2, .03, 1)
@piece
def heater(): m = M(); m.turn([(.22, 0), (.22, .05), (.13, .08), (.13, .60), (.03, .64), (.028, 1.95), (.10, 1.98), (.10, 2.10), (.07, 2.12)], s='brushed', slot=MET, seg=16); m.turn([(.07, 2.11), (.08, 2.20), (.001, 2.21)], s='plain', col=(1, .42, .12), glow=60, seg=14); m.turn([(.40, 2.24), (.42, 2.25), (.06, 2.34), (.001, 2.345)], s='brushed', slot=MET, seg=20); m.turn([(.001, 2.33), (.40, 2.24)], s='brushed', slot=MET, seg=20); return m.foot(-.22, -.22, .22, .22, 2)
@piece
def host():
    """The desk at a restaurant's door: a lamp, the book of reservations."""
    m = M(); m.slab(-.30, .30, 0, 1.02, -.20, .20, 'walnut', bevel=.006); m.sheet((-.26, .08, .203), (.52, 0, 0), (0, .86, 0), 'fluted', 2, 3, slot=JOI); m.box((0, 1.06, 0), (.68, .035, .50), 'nero', bevel=.006, tilt=rx(.12)); m.box((-.06, 1.09, .02), (.36, .02, .26), 'plain', CREAM, tilt=rx(.12), bevel=.004); m.box((-.06, 1.102, .02), (.006, .003, .25), 'plain', (.45, .02, .03), tilt=rx(.12)); m.tube([(.24, 1.08, -.12), (.24, 1.30, -.12), (.18, 1.38, -.04)], .008, 'brushed', slot=MET, smooth=4); m.turn([(.055, 0), (.03, .07)], (.17, 1.33, -.02), 'brushed', slot=MET, seg=12); return m.lamp(.16, 1.32, -.01, .22, .02).foot(-.34, -.25, .34, .25, 1.1)
@piece
def winewall(w=2.2, h=2.9):
    """Bottles lying in a lit case, necks out."""
    m = M(); r = rng(9); m.slab(-w / 2 - .06, w / 2 + .06, 0, h + .08, -.36, -.30, 'walnut'); [m.slab(x - .03, x + .03, 0, h, -.359, .06, 'walnut') for x in (-w / 2 - .03, w / 2 + .03)]; m.slab(-w / 2 - .06, w / 2 + .06, h, h + .08, -.36, .06, 'walnut', turn=True); m.slab(-w / 2, w / 2, 0, .30, -.30, .04, 'walnut', turn=True); m.slab(-w / 2, w / 2, .30, .315, -.29, -.27, 'plain', col=(1, .80, .50), glow=120); n = int(w / .145); k = int((h - .38) / .165)
    for j in range(k):
        y = .40 + j * (h - .42) / k; m.slab(-w / 2, w / 2, y - .055, y - .047, -.28, .02, 'brushed', slot=MET)
        for i in range(n):
            if r.random() < .06: continue
            x = -w / 2 + (i + .5) * w / n; m.turn([(.038, .10), (.036, .19), (.015, .235), (.0145, .295), (.001, .297)], (x, y - .008, -.27), 'plain', seg=6, axis=(0, 0, 1), colour=lambda u, v, c=[(.012, .030, .012), (.05, .025, .008), (.20, .19, .09)][int(r.random() * 3)], d=[(.42, .02, .03), (.55, .40, .12), (.02, .02, .02)][int(r.random() * 3)]: d if u > .48 else c)
    for x in np.linspace(-w / 2 + .3, w / 2 - .3, 3): m.lamp(x, h - .06, -.02, .30, .03); m.lamp(x, .36, -.05, .16, .03)
    return m.foot(-w / 2 - .06, -.36, w / 2 + .06, .06, h)
@piece
def picture(k=0, w=.9): m = M(); u, v = (k % 2) * .5, .5 - (k // 2) * .5; m.box((0, 0, 0), (w + .05, w + .05, .03), 'brushed' if k % 2 else 'walnut', slot=MET if k % 2 else OWN, bevel=.006); return m.sheet((-w / 2, -w / 2, .016), (w, 0, 0), (0, w, 0), 'art', uv=(u + .004, v + .004, u + .496, v + .496))
@piece
def carpet(w=2.4, d=3.0, c=1): m = M(); m.slab(-w / 2, w / 2, 0, .010, -d / 2, d / 2, 'linen', slot=ACC if not c else OWN, col=WHITE if not c else (.35, .08, .07)); return m.sheet((-w / 2, .0112, d / 2), (w, 0, 0), (0, 0, -d), 'rug', 6, 7, uv=(0, 0, 1, 1)) if c else m
# ---------------------------------------------------------------- the clothes
def garment(m, z, w, L, col, s, kind, r, slot=OWN):
    """A piece of clothing on its hanger, seen from the side: the rail runs along z, shoulders along x."""
    y1 = 1.52; n = 8; d = .020 + .012 * r.random(); fl = {'dress': 1.12, 'coat': 1.05, 'shirt': 1.0, 'suit': 1.02, 'skirt': 1.2}[kind]; a = r.normal() * .05; R = ry(a); G = []
    prof = [(0, .06, .5), (.02, .10, .8), (.045, w * .42, 1), (.09, w * .50, 1.15), (.30, w * .43, 1.25), (.62 * L, w * .45 * fl, 1.2), (L, w * .50 * fl, 1.3)]; k = 14; ph = r.random() * 6
    for i, (y, h, t) in enumerate(prof):
        q = []
        for j in range(k): b = j / k * math.tau; f = 1 + .20 * (i / 6) * math.sin(b * 5 + ph) + .10 * math.sin(b * 9 + ph * 2) * (i / 6); q.append((math.copysign(abs(math.cos(b)) ** .6, math.cos(b)) * h, y1 - y, math.sin(b) * d * t * f))
        G.append(np.array(q) @ R.T + [0, 0, z])
    m.grid(G, s, col, slot, loop=True, crease=70)
    if kind in ('coat', 'shirt', 'suit'):                 # sleeves
        for x in (-1, 1): m.tube([tuple(R @ [x * w * .46, y1 - .075, 0] + [0, 0, z]), tuple(R @ [x * (w * .50 + .01), y1 - .28, .010] + [0, 0, z]), tuple(R @ [x * (w * .49), y1 - .54, .018] + [0, 0, z])], .040 if kind != 'shirt' else .032, s, col, slot, 6, 2, flat=.62)
    m.tube([(0, y1 - .01, z), (0, y1 + .05, z), (.022, y1 + .075, z), (0, y1 + .10, z), (-.02, y1 + .085, z)], .0025, 'brushed', STEEL, seg=3, smooth=2)
FASHION = [('dress', .40, 1.05, hx('#7d1f2c'), 'folds'), ('dress', .40, 1.10, hx('#1d2a44'), 'folds'), ('coat', .46, 1.05, hx('#b7946a'), 'twill'), ('shirt', .44, .66, hx('#efe9dd'), 'twill'), ('dress', .38, .95, hx('#c9a08b'), 'folds'), ('coat', .46, 1.12, hx('#22242a'), 'twill'), ('shirt', .44, .64, hx('#d8b9b4'), 'folds'), ('dress', .40, 1.12, hx('#36513f'), 'folds'), ('coat', .47, .80, hx('#e3dccd'), 'linen'), ('shirt', .44, .62, hx('#93a7b8'), 'twill'), ('dress', .39, 1.0, hx('#17181c'), 'velvet'), ('coat', .46, 1.0, hx('#7c6a58'), 'linen')]
SUITS = [('suit', .47, .76, hx('#1c2233'), 'twill'), ('suit', .47, .76, hx('#2b2d31'), 'twill'), ('suit', .47, .76, hx('#5b5148'), 'linen'), ('suit', .47, .76, hx('#11131a'), 'twill'), ('shirt', .45, .72, hx('#eceff2'), 'twill'), ('suit', .47, .77, hx('#3c4a5e'), 'twill'), ('coat', .48, 1.05, hx('#a88455'), 'twill'), ('shirt', .45, .72, hx('#b9cadd'), 'twill'), ('suit', .47, .76, hx('#6d6a64'), 'linen'), ('coat', .48, 1.05, hx('#23262d'), 'twill')]
@piece
def rack(kind='f', w=1.6, n=13, seed=1):
    """A brass rail on two hoops with a dozen things on it, sorted by colour; the rail runs along x."""
    m, q = M(), M(); r = rng(seed); L = FASHION if kind == 'f' else SUITS
    for i in range(n): k, a, b, c, s = L[(i * 5 + seed * 3 + int(r.random() * 2)) % len(L)]; t = 1 - .1 * r.random(); garment(q, -w / 2 + .12 + (w - .24) * (i + .1 * r.normal()) / (n - 1), a, b, tuple(v * t for v in c), s, k, r)
    m.join(q, yaw=math.pi / 2)
    for x in (-w / 2, w / 2): m.tube([(x, .012, .24), (x, .012, -.24)], .012, 'brushed', slot=MET); m.tube([(x, .012, 0), (x, 1.62, 0)], .012, 'brushed', slot=MET)
    m.tube([(-w / 2, 1.62, 0), (w / 2, 1.62, 0)], .012, 'brushed', slot=MET); m.slab(-w / 2, w / 2, .16, .185, -.17, .17, 'oak', turn=True, bevel=.004)
    for i in range(int(w / .28)): x = -w / 2 + .2 + i * .28; [shoe(m, x + e * .05, .185, .02, L[(i + seed) % len(L)][3], 0 if kind == 'f' else 1, .0) for e in (-1, 1)]
    return m.foot(-w / 2, -.26, w / 2, .26, 1.6)
def shoe(m, x, y, z, col, kind=0, yaw=0.0):
    """kind 0 a pump, 1 a lace-up, 2 a trainer, 3 an ankle boot; toe towards +z."""
    q = M(); up = .062 if kind in (0, 3) else 0.0; T = np.linspace(0, 1, 9); G = []; top = {0: [.052, .050, .044, .034, .026, .030, .036, .030, .012], 1: [.070, .072, .074, .076, .070, .056, .046, .036, .012], 2: [.080, .080, .082, .086, .080, .062, .050, .040, .014], 3: [.170, .172, .176, .150, .090, .058, .044, .034, .012]}[kind]; wd = [.018, .028, .031, .031, .034, .040, .040, .030, .010]
    for t, h, w in zip(T, top, wd):
        zz = -.125 + .25 * t; base = up * max(0, 1 - t * 1.9) ** 1.1 + .006; G.append([(w * math.copysign(abs(math.cos(a)) ** .7, math.cos(a)), base + max(h - .002, .004) * (.5 + .5 * math.copysign(abs(math.sin(a)) ** .75, math.sin(a))), zz) for a in np.arange(8) * math.tau / 8])
    q.grid(G, 'plain' if kind < 2 else 'twill', col, loop=True, close=True, crease=70)
    if up: q.tube([(0, up + .004, -.112), (0, .0, -.118 if kind == 0 else -.10)], .008 if kind == 0 else .020, 'plain', BLACK, seg=8)
    if kind: q.cut(np.array([(w * 1.06, -(-.125 + .25 * t)) for t, w in zip(T, wd)] + [(-w * 1.06, -(-.125 + .25 * t)) for t, w in list(zip(T, wd))[::-1]]), 0, .012 if kind == 1 else .024, 'plain', BLACK if kind != 2 else CREAM)
    return m.join(q, (x, y, z), yaw)
def handbag(m, x, y, z, col, kind=0, k=1.0, yaw=0.0, met=BRASS):
    """kind 0 a satchel, 1 a bucket, 2 a tote, 3 a clutch with a chain."""
    q = M(); leather = 'plain'
    if kind == 0: G = [[(a * .135 * (1 - .10 * t), .20 * t + .004, b * (.052 - .022 * t)) for a, b in pill(2, 2, .35, 4)] for t in (0, .03, .5, .92, 1)]; q.grid(G, leather, col, loop=True, close=True, crease=50); q.box((0, .125, .040), (.262, .115, .010), leather, tuple(c * .92 for c in col), bevel=.004, tilt=rx(-.10)); q.box((0, .078, .050), (.030, .026, .008), 'brushed', met, bevel=.003); q.tube([(-.075, .20, 0), (-.070, .29, 0), (0, .325, 0), (.070, .29, 0), (.075, .20, 0)], .0065, leather, col, seg=7, smooth=4)
    elif kind == 1: q.turn([(.085, 0), (.092, .01), (.098, .10), (.090, .19), (.084, .20), (.078, .185)], s=leather, col=col, seg=18); q.tube([(-.088, .18, 0), (-.06, .30, 0), (0, .345, 0), (.06, .30, 0), (.088, .18, 0)], .006, leather, col, seg=6, smooth=4); q.turn([(.099, .125), (.101, .128), (.101, .140), (.099, .143)], s='brushed', col=met, seg=18)
    elif kind == 2: G = [[(a * (.150 + .020 * t), .25 * t + .004, b * (.060 - .010 * t)) for a, b in pill(2, 2, .25, 4)] for t in (0, .03, .5, 1)]; q.grid(G, leather, col, loop=True, crease=50); q.slab(-.16, .16, .235, .240, -.045, .045, 'plain', col=tuple(c * .3 for c in col)); [q.tube([(-.07, .24, e), (-.06, .36, e), (0, .40, e), (.06, .36, e), (.07, .24, e)], .0055, leather, col, seg=6, smooth=4) for e in (-.045, .045)]
    else: G = [[(a * .105, .125 * t + .004, b * (.030 - .010 * t)) for a, b in pill(2, 2, .4, 4)] for t in (0, .04, .5, .95, 1)]; q.grid(G, 'velvet', col, loop=True, close=True, crease=50); q.box((0, .11, .020), (.05, .014, .012), 'brushed', met, bevel=.004); q.tube([(-.10, .12, 0), (-.13, .05, .05), (-.05, .006, .10), (.08, .006, .09), (.13, .05, .04), (.10, .12, 0)], .0035, 'brushed', met, seg=4, smooth=5)
    return m.join(q, (x, y, z), yaw, k)
BAGC = [hx(c) for c in ('#7a2430', '#1b1c20', '#a8764a', '#e5dccb', '#2f4a3e', '#c98f7a', '#24344e', '#d8b25a')]
def fold(m, x, y, z, col, n, s='knit', w=.27, d=.32):
    for i in range(n): c = col[i % len(col)]; m.box((x, y + .020 + i * .040, z), (w, .038, d), s, c, bevel=.014)
@piece
def niches(kind='bag', w=2.4, h=2.7, seed=1):
    """A wall of lit shelves: bags, shoes, or folded knitwear."""
    m = M(); r = rng(seed); m.slab(-w / 2, w / 2, 0, h, -.40, -.36, 'plain', slot=WAL, faces='Z'); [m.slab(x - .02, x + .02, 0, h, -.40, .0, 'oak' if kind != 'bag' else 'plain', slot=OWN if kind != 'bag' else WAL, bevel=.002) for x in (-w / 2, w / 2)]; m.slab(-w / 2, w / 2, h, h + .06, -.40, .0, 'oak' if kind != 'bag' else 'plain', slot=OWN if kind != 'bag' else WAL, turn=True); cols = max(2, round(w / .8)); cw = w / cols; m.slab(-w / 2 + .02, w / 2 - .02, 0, .42, -.36, -.008, 'oak' if kind != 'bag' else 'plain', slot=OWN if kind != 'bag' else WAL, turn=True); rows = 4; pal = [hx(c) for c in ('#e8dfcd', '#b08a5e', '#7d3a35', '#2f3c4c', '#5d6a55', '#c9b7a5', '#1d1e22', '#8fa1ad')]
    for c in range(1, cols): m.slab(-w / 2 + c * cw - .012, -w / 2 + c * cw + .012, .42, h, -.36, -.01, 'oak' if kind != 'bag' else 'plain', slot=OWN if kind != 'bag' else WAL)
    for j in range(rows):
        y = .42 + j * (h - .42) / rows; m.slab(-w / 2, w / 2, y, y + .028, -.36, -.004, 'oak' if kind != 'bag' else 'plain', slot=OWN if kind != 'bag' else WAL, turn=True, bevel=.002); top = .42 + (j + 1) * (h - .42) / rows; m.slab(-w / 2 + .02, w / 2 - .02, top - .010, top - .001, -.05, -.03, 'plain', col=(1, .88, .68), glow=215)
        for c in range(cols):
            x = -w / 2 + (c + .5) * cw; m.lamp(x, top - .03, -.06, .20, .03)
            if kind == 'bag': handbag(m, x + r.normal() * .02, y + .028, -.19, BAGC[(c * 3 + j * 5 + seed) % 8], (c + j + seed) % 4, 1.0 + .12 * r.random(), r.normal() * .12)
            elif kind == 'shoe': [shoe(m, x + q * .19 + e * .055, y + .028, -.20, BAGC[(c * 3 + j + seed + (q > 0)) % 8], (j + seed) % 4, .12 * e) for q in (-1, 1) for e in (-1, 1)] if cw > .7 else [shoe(m, x + e * .055, y + .028, -.20, BAGC[(c * 3 + j + seed) % 8], (j + seed) % 4, .12 * e) for e in (-1, 1)]
            else: [fold(m, x + q * .17, y + .028, -.19, [pal[(c + j * 2 + (q > 0) + seed) % 8]], 3 + int(r.random() * 5)) for q in (-1, 1)]
    return m.foot(-w / 2, -.4, w / 2, .02, h)
@piece
def display(kind='f', w=1.5, d=.75, seed=1):
    """A low table in the middle of a shop."""
    m = M(); r = rng(seed); h = .78; m.slab(-w / 2, w / 2, h - .05, h, -d / 2, d / 2, 'calacatta' if kind == 'f' else 'walnut', bevel=.006); [m.slab(x - .02, x + .02, 0, h - .05, z - .02, z + .02, 'brushed', slot=MET) for x in (-w / 2 + .05, w / 2 - .05) for z in (-d / 2 + .05, d / 2 - .05)]; m.slab(-w / 2 + .05, w / 2 - .05, .18, .21, -d / 2 + .05, d / 2 - .05, 'calacatta' if kind == 'f' else 'walnut'); pal = [hx(c) for c in ('#e8dfcd', '#7d3a35', '#2f3c4c', '#c9a08b', '#5d6a55', '#1d1e22')]
    for i in range(int(w / .36)): x = -w / 2 + .24 + i * .36; fold(m, x, .21, 0, [pal[(i + seed + 2) % 6]], 4)
    if kind == 'f': handbag(m, -.52, h, .02, BAGC[seed % 8], 0, 1.05, .25); fold(m, -.12, h, .05, [pal[seed % 6]], 4); fold(m, .22, h, .05, [pal[(seed + 3) % 6]], 3); handbag(m, .55, h, -.02, BAGC[(seed + 4) % 8], 1, 1.0, -.2); m.join(flowers(.40, 6, 1), (.05, h, -.24), 0, .8)
    else:
        fold(m, -.52, h, .05, [pal[2]], 4); fold(m, -.18, h, .05, [hx('#e6e8ea'), hx('#b8c7d8')], 5, 'twill', .24, .32)
        for i in range(7): c = [hx(q) for q in ('#6d1f2a', '#1f2c4a', '#2f4a3a', '#7a5a2a', '#3a3a40', '#5a2a4a', '#24505a')][i]; m.turn([(.001, 0), (.034, .002), (.036, .025), (.030, .048), (.001, .050)], (.14 + (i % 4) * .10, h, -.10 + (i // 4) * .12), 'twill', c, seg=12)
        [shoe(m, .56 + e * .06, h, .02, (.16, .06, .025), 1, .1 * e) for e in (-1, 1)]; m.box((.30, h + .03, .22), (.30, .06, .09), 'walnut', bevel=.006); m.box((.30, h + .062, .22), (.27, .01, .07), 'velvet', (.12, .02, .03))
    return m.foot(-w / 2, -d / 2, w / 2, d / 2, h)
@piece
def sofa(w=1.7):
    m = M(); [m.turn([(.014, 0), (.02, .13)], (x, 0, z), 'brushed', slot=MET, seg=8) for x in (-w / 2 + .12, w / 2 - .12) for z in (-.28, .28)]; m.pad((0, .21, 0), (w, .18, .78), .05, 'linen', slot=ACC); [m.pad((x, .375, .06), (w / 2 - .165, .17, .64), .065, 'linen', slot=ACC, puff=.02) for x in (-w / 4 + .08, w / 4 - .08)]; m.pad((0, .50, -.30), (w - .02, .52, .19), .08, 'linen', slot=ACC); [m.pad((x, .41, 0), (.17, .38, .78), .075, 'linen', slot=ACC) for x in (-w / 2 + .085, w / 2 - .085)]
    m.pad((-w / 4, .60, -.10), (.42, .12, .40), .055, 'velvet', (.62, .42, .20), tilt=rx(1.25), puff=.02); m.pad((w / 4 + .1, .58, -.11), (.36, .11, .36), .05, 'knit', CREAM, tilt=rx(1.2), puff=.02); return m.foot(-w / 2, -.4, w / 2, .4, .8)
@piece
def pouf(): return M().turn([(.27, 0), (.29, .03), (.30, .20), (.29, .38), (.25, .42), (.001, .43)], s='velvet', slot=ACC, seg=24).turn([(.302, .05), (.304, .06), (.304, .075), (.302, .085)], s='brushed', slot=MET, seg=24).foot(-.3, -.3, .3, .3, .43)
@piece
def low_table(): return M().turn([(.36, .34), (.37, .345), (.37, .365), (.36, .37)], s='brushed', slot=MET, seg=28).turn([(.36, .3695), (.001, .37)], s='verde', seg=28).turn([(.17, 0), (.17, .012), (.03, .03), (.026, .34)], s='brushed', slot=MET, seg=16).join(flowers(.30, 8, 0), (0, .37, 0), 0, .7).foot(-.37, -.37, .37, .37, .37)
@piece
def mirror(w=.95, h=2.3): m = M(); m.box((0, h / 2, 0), (w, h, .05), 'brushed', slot=MET, bevel=.008); return m.sheet((-w / 2 + .03, .03, .027), (w - .06, 0, 0), (0, h - .06, 0), 'plain', col=(.55, .58, .58), glow=1).foot(-w / 2, -.03, w / 2, .03, h)
@piece
def curtain(w=1.3, h=2.5):
    """A fitting room's curtain on a brass rail."""
    m = M(); m.tube([(-w / 2, h, 0), (w / 2, h, 0)], .013, 'brushed', slot=MET); n = 60; G = [[(-w / 2 + w * i / n, y, .045 * math.sin(i / n * w * 38) * (.7 + .3 * (1 - y / h)) + .008 * math.sin(i * 1.7)) for i in range(n + 1)] for y in (.02, .6, 1.3, 2.0, h - .02)]; return m.grid(G, 'velvet', slot=ACC, both=True).foot(-w / 2, -.06, w / 2, .06, h)
@piece
def till(w=1.4, s='walnut'): m = M(); m.slab(-w / 2, w / 2, 0, .92, -.28, .28, s, slot=OWN if s != 'plain' else JOI, bevel=.006); m.sheet((-w / 2 + .05, .06, .283), (w - .10, 0, 0), (0, .80, 0), 'fluted', 4, 3, slot=JOI); m.slab(-w / 2 - .02, w / 2 + .02, .92, .96, -.31, .31, 'calacatta', bevel=.006); m.box((.30, 1.13, -.08), (.34, .23, .014), 'plain', BLACK, tilt=rx(.25), bevel=.004); m.tube([(.30, .96, -.10), (.30, 1.05, -.09)], .02, 'plain', DARK); m.join(flowers(.34, 3, 1), (-.48, .96, -.05), 0, .85); m.box((-.10, 1.05, -.05), (.20, .24, .10), 'plain', slot=ACC, bevel=.003); m.tube([(-.15, 1.17, 0), (-.14, 1.24, 0), (-.06, 1.24, 0), (-.05, 1.17, 0)], .003, 'plain', CREAM, seg=4, smooth=3); return m.foot(-w / 2, -.31, w / 2, .31, 1)
# ---------------------------------------------------------------- jewels
def bust(m, x, y, z, k=1.0, gold=BRASS, stones=(.65, .02, .06)):
    q = M(); q.turn([(.055, 0), (.060, .01), (.030, .03), (.030, .05)], s='brushed', col=gold, seg=16); G = [[(a * w * math.copysign(abs(math.cos(b)) ** .8, math.cos(b)) + 0, h, .03 + d * math.sin(b) * (1 if math.sin(b) > 0 else .5) - .10 * t) for b in np.arange(20) * math.tau / 20 for a in (1,)] for t, h, w, d in ((0, .05, .030, .02), (.02, .06, .085, .05), (.15, .13, .092, .055), (.45, .20, .080, .045), (.75, .245, .042, .034), (1, .30, .034, .030))]; q.grid(G, 'velvet', (.045, .045, .055), loop=True, close=True, crease=70)
    P = [(math.sin(a) * .055, .235 - .075 * math.cos(a) * (1 if math.cos(a) > 0 else .2) , .02 + .055 * math.cos(a) * (1 if math.cos(a) > 0 else .6)) for a in np.linspace(-1.9, 1.9, 17)]; q.tube(P, .0030, 'brushed', gold, seg=5)
    for i in (5, 6, 7, 8, 9, 10, 11): q.ball((P[i][0], P[i][1] - .005, P[i][2] + .003), .0055 if i != 8 else .010, col=stones if i % 2 == 0 else (.80, .84, .86), seg=6, rings=4, glow=14)
    return m.join(q, (x, y, z), 0, k)
def rings(m, x, y, z, r, n=6, gold=BRASS):
    m.box((x, y + .012, z), (.17, .024, .12), 'velvet', (.05, .05, .06), bevel=.008)
    for i in range(n): a, b = x - .055 + (i % 3) * .055, z - .025 + (i // 3) * .05; m.turn([(.0085, -.0015), (.0105, 0), (.0085, .0015)], (a, y + .034, b), 'brushed', gold if i % 2 else (.80, .80, .82), seg=10, axis=(1, 0, 0)); m.ball((a, y + .047, b), .0042, col=[(.80, .86, .90), (.55, .02, .06), (.03, .30, .18), (.04, .10, .45)][int(r.random() * 4)], seg=5, rings=4, glow=22)
def watch(m, x, y, z, col, gold): m.turn([(.022, 0), (.024, .008), (.021, .014)], (x, y, z), 'brushed', gold, seg=16); m.turn([(.021, .0135), (.001, .0137)], (x, y, z), 'plain', col, seg=16); [m.box((x, y + .005, z + s * .042), (.022, .006, .045), 'plain', (.07, .035, .02), bevel=.002) for s in (1, -1)]
@piece
def vitrine(w=1.5, seed=1):
    """A counter with a case of glass on top: rings, busts, watches on velvet."""
    m = M(); r = rng(seed); m.slab(-w / 2, w / 2, 0, .74, -.27, .27, 'walnut', turn=True, bevel=.005); m.slab(-w / 2 + .03, w / 2 - .03, .05, .70, .27, .276, 'velvet', slot=ACC); m.slab(-w / 2 - .01, w / 2 + .01, .74, .765, -.28, .28, 'brushed', slot=MET, bevel=.004); m.slab(-w / 2 + .02, w / 2 - .02, .765, .772, -.25, .25, 'velvet', (.80, .76, .68)); [m.slab(x - .006, x + .006, .765, 1.0, z - .006, z + .006, 'brushed', slot=MET) for x in (-w / 2 + .008, w / 2 - .008) for z in (-.26, .26)]; [m.tube([(-w / 2, 1.0, z), (w / 2, 1.0, z)], .007, 'brushed', slot=MET, seg=6) for z in (-.26, .26)]; [m.tube([(x, 1.0, -.26), (x, 1.0, .26)], .007, 'brushed', slot=MET, seg=6) for x in (-w / 2, w / 2)]; m.slab(-w / 2 + .02, w / 2 - .02, .984, .990, .235, .250, 'plain', col=(1, .92, .76), glow=235); n = int(w / .26)
    for i in range(n):
        x = -w / 2 + (i + .5) * w / n
        if (i + seed) % 3 == 0: bust(m, x, .772, -.06, .62, [BRASS, (.80, .80, .82)][i % 2], [(.55, .02, .06), (.03, .30, .18), (.04, .10, .45)][(i + seed) % 3])
        elif (i + seed) % 3 == 1: rings(m, x, .772, .02, r, gold=[BRASS, (.80, .80, .82)][i % 2])
        else: [watch(m, x - .05 + q * .10, .776, .02, [(.02, .03, .07), (.85, .84, .80), (.02, .10, .06)][(i + q) % 3], [BRASS, (.80, .80, .82)][q]) for q in (0, 1)]
    for x in np.linspace(-w / 2 + .25, w / 2 - .25, max(2, int(w / .5))): m.lamp(x, .97, .20, .16, .02)
    return m.foot(-w / 2, -.28, w / 2, .28, 1)
@piece
def showcase(seed=1, w=1.0):
    """A window's own small stage: steps of marble with busts and boxes."""
    m = M(); r = rng(seed); m.slab(-w / 2, w / 2, 0, .82, -.30, .30, 'plain', slot=JOI, bevel=.006); m.slab(-w / 2 + .02, w / 2 - .02, .82, .826, -.28, .28, 'velvet', slot=ACC)
    for x, h, z in ((-w * .28, .14, -.08), (w * .02, .26, -.12), (w * .30, .08, .02)): m.turn([(.095, 0), (.095, h), (.001, h + .001)], (x, .826, z), 'calacatta', seg=24); bust(m, x, .826 + h, z, .95, [BRASS, (.82, .82, .84)][int(r.random() * 2)], [(.55, .02, .06), (.03, .30, .18), (.04, .10, .45)][int(r.random() * 3)])
    rings(m, -w * .06, .826, .17, r); [watch(m, w * (.16 + .10 * q), .832, .18, [(.02, .03, .07), (.85, .84, .80)][q], [BRASS, (.80, .80, .82)][q]) for q in (0, 1)]; return m.foot(-w / 2, -.3, w / 2, .3, 1.2)
# ---------------------------------------------------------------- figures in the window
PEOPLE = {}
@piece
def mannequin(who='dress', step='', top='#7d1f2c', legs='#1a1b20', shoe_='#2a1a14', pose=0, hair=0):
    """A figure of people.glb in a still pose: matt white limbs, no hair, the clothes in the colours given."""
    from .figure import still
    m = M(); q = still(who, step, pose); C = np.array([hx('#d9d4ca'), hx('#d9d4ca'), hx(top), hx(legs), (.8, .8, .8), hx(shoe_), hx(shoe_), hx(shoe_)]); k = np.minimum(q['kind'], 7); c = np.minimum(C[k] * np.where(k[:, None] < 2, 1, .30 + .70 * np.minimum(q['shade'].mean(1, keepdims=True), 1.2)), .92); f = q['i']
    m.add(q['p'], f, q['p'][f][:, :, [0, 1]], 'plain', c[f], crease=70); m.turn([(.24, 0), (.24, .008), (.22, .012), (.001, .013)], s='brushed', slot=MET, seg=24); return m.foot(-.26, -.24, .26, .24, 1.8)
