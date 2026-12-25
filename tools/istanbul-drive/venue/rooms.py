"""Istanbul Drive's venues, the six houses: a patisserie, a restaurant, a fashion house, a tailor, bags and shoes, a jeweller.

Each is a Plan: pieces put into parts. The front stands at z = 0 with its floor at y = 0; the room lies behind it (z < 0), the
terrace before it. Parts: front (always drawn), core (the empty room), mid (its furniture, from across the street), fine (what one sees from the pavement),
terrace and its fine things. Panes of glass, lamps, seats for guests, places for staff and what one cannot walk through go along.
"""
import math
import numpy as np
from . import pieces as P
from .kit import ACC, CLAD, FAC, JOI, M, MET, OWN, WAL, WHITE, V, pill, rx, ry
from .pieces import BLACK, BONE, CREAM, DARK, g, hx

H, C = 4.5, 3.72; DOWN = -1.3
class Plan:
    def __init__(self, name, w, d): self.name, self.w, self.d = name, w, d; self.parts = {k: [] for k in ('front', 'core', 'mid', 'fine', 'terrace', 'tfine')}; self.panes = []; self.seats = []; self.staff = []; self.lamps = []; self.solid = []; self.door = None; self.sign = None; self.blade = None; self.t = 0.0; self.gap = self.step = None
    def put(self, part, m, x=0, y=0, z=0, yaw=0.0, k=1.0, leaf=0, block=True):
        self.parts[part].append((m, x, y, z, yaw, k, leaf)); q = M().join(m, (x, y, z), yaw, k); self.lamps += [(*l, part in ('terrace', 'tfine') or l[2] > -.1) for l in q.lamps]
        if block and y < .4: self.solid += [(part in ('terrace', 'tfine'), *f) for f in q.feet if f[4] > .25]
        return self
    def pane(self, x0, x1, y0, y1, z=-.04, leaf=0, part='front', x=None): self.panes.append((part, x0, x1, y0, y1, z, leaf, 0.0)); return self
    def side(self, x, z0, z1, y0, y1, part='terrace'): self.panes.append((part, z0, z1, y0, y1, x, 0, 1.0)); return self
    def seat(self, x, z, yaw, h=.47, out=False, table=True): self.seats.append((x, 0.0, z, yaw, h, int(out), int(table))); return self
    def chair(self, part, m, x, z, yaw, h=.475, sit=True, table=True): self.put(part, m, x, 0, z, yaw); return self.seat(x, z, yaw, h, part[0] == 't', table) if sit else self
    def table(self, part, top, x, z, chairs, r=.60, seed=1, dress=None, turn=0.0):
        """A table with chairs round it: (piece, angle) pairs; a chair faces the table."""
        self.put(part, top, x, 0, z, turn)
        if dress: self.put('tfine' if part[0] == 't' else 'fine', dress, x, .742, z, turn + seed * .7, block=False)
        for c, a, h in chairs: self.chair(part, c, x + math.sin(a) * r, z + math.cos(a) * r, a + math.pi, h)
        return self

def sheet(m, x0, x1, z0, z1, y, s, up=True, **k): # a floor or a ceiling, cut fine enough for the light
    nu, nv = max(1, round((x1 - x0) / .45)), max(1, round((z1 - z0) / .45)); return m.sheet((x0, y, z1), (x1 - x0, 0, 0), (0, 0, z0 - z1), s, nu, nv, **k) if up else m.sheet((x0, y, z0), (x1 - x0, 0, 0), (0, 0, z1 - z0), s, nu, nv, **k)
def wall(m, a, b, y0, y1, s, **k): # seen from the side its left hand points to when walking from a to b
    L = math.hypot(b[0] - a[0], b[1] - a[1]); return m.sheet((a[0], y0, a[1]), (b[0] - a[0], 0, b[1] - a[1]), (0, y1 - y0, 0), s, max(1, round(L / .5)), max(1, round((y1 - y0) / .5)), **k)
def shell(p, floor, wainscot=1.05, back='cement', top=.0, sides='cement', panel=None, coffers=True, floor_col=WHITE, cs=(.90, .88, .84)):
    """Floor, walls with a panelled lower part, a ceiling with a cove and beams."""
    m = M(); w, d = p.w / 2 - .22, p.d; sheet(m, -w, w, -d, -.02, 0, floor, col=floor_col); pn = panel or 'plain'
    for a, b, s in (((-w, -.02), (-w, -d), sides), ((w, -d), (w, -.02), sides), ((-w, -d), (w, -d), back)):
        if wainscot: wall(m, a, b, 0, wainscot, pn, slot=JOI if panel is None else OWN)
        wall(m, a, b, wainscot, C, s, slot=WAL if s in ('cement', 'plain', 'linen', 'folds') else OWN)
    for x in (-1, 1): # skirting, rail and the panels between
        X = x * w; m.slab(X - .015, X + .015, 0, .12, -d, -.02, 'plain', slot=JOI)
        if wainscot > .3: m.slab(X - .03, X + .03, wainscot - .03, wainscot + .02, -d, -.02, 'plain', slot=JOI, bevel=.008); n = max(2, round(d / 1.1)); [m.slab(X - .012, X + .012, .24, wainscot - .14, -d + d * (i + .10) / n, -d + d * (i + .90) / n, pn, slot=JOI if panel is None else OWN, bevel=.006) for i in range(n)]
        m.slab(X - .07 if x > 0 else X, X if x > 0 else X + .07, C - .09, C, -d, -.02, 'plain', slot=WAL, bevel=.02)
    m.slab(-w, w, 0, .12, -d - .015, -d + .015, 'plain', slot=JOI); m.slab(-w, w, C - .09, C, -d, -d + .07, 'plain', slot=WAL, bevel=.02)
    if wainscot > .3: m.slab(-w, w, wainscot - .03, wainscot + .02, -d - .03, -d + .03, 'plain', slot=JOI, bevel=.008)
    sheet(m, -w, w, -d, -.02, C, 'plain', False, col=cs)
    if coffers:
        for i in range(1, round(p.w / 2.2)): X = -w + 2 * w * i / round(p.w / 2.2); m.slab(X - .06, X + .06, C - .10, C, -d + .07, -.10, 'plain', col=cs, bevel=.01)
        for z in (-d * .36, -d * .70): m.slab(-w + .07, w - .07, C - .10, C - .001, z - .06, z + .06, 'plain', col=cs, bevel=.01)
    p.put('core', m); p.solid += [(False, -w - .3, -d, -w, 0, 3), (False, w, -d, w + .3, 0, 3), (False, -w, -d - .3, w, -d, 3)]; return p
def frame(m, x0, x1, y0, y1, z, t=.045, d=.07, s='brushed', slot=MET, col=WHITE, bars=(), rows=()): # a window's frame with bars
    for x in (x0 + t / 2, x1 - t / 2, *bars): m.slab(x - t / 2, x + t / 2, y0, y1, z - d / 2, z + d / 2, s, col=col, slot=slot, bevel=.006)
    for y in (y0 + t / 2, y1 - t / 2, *rows): m.slab(x0, x1, y - t / 2, y + t / 2, z - d / 2 + .002, z + d / 2 - .002, s, col=col, slot=slot, bevel=.006)
def doors(p, x0, x1, top, z=-.05, two=True, s='brushed', slot=MET, col=WHITE, kick=.22, t=.065, pull='bar'):
    """A leaf or two that swing inwards, each a frame round a pane."""
    p.door = (x0, x1, z, top, 2 if two else 1); mid = (x0 + x1) / 2
    for a, b, leaf in ([(x0, mid - .004, 1), (mid + .004, x1, 2)] if two else [(x0, x1, 1)]):
        m = M(); frame(m, a, b, .012, top, z, t, .05, s, slot, col); m.slab(a + t, b - t, t, kick, z - .018, z + .018, s, col=col, slot=slot); h = b - .09 if leaf == 1 else a + .09
        for q in (1, -1): m.tube([(h, .82, z + q * .075), (h, 1.62, z + q * .075)], .014, 'brushed', slot=MET, seg=8); [m.tube([(h, y, z), (h, y, z + q * .075)], .010, 'brushed', slot=MET, seg=6) for y in (.90, 1.54)]
        p.put('front', m, leaf=leaf, block=False); p.pane(a + t, b - t, kick, top - t, z, leaf)
def pier(m, x0, x1, s, y0=DOWN, y1=H, z=.0, d=.22, plinth=None, **k): # a pier with a foot
    m.slab(x0, x1, y0, y1, z - d, z, s, bevel=.004, **k)
    if plinth: m.slab(x0 - .012, x1 + .012, y0, .34, z - d + .02, z + .025, plinth, bevel=.006)
def awning(p, x0, x1, y, out=1.45, drop=.48, val=.24, scallop=True, stripes=None, part='front', n=None):
    """Cloth over bent arms with a valance that hangs in scallops."""
    m = M(); n = n or max(4, round((x1 - x0) / .30)); X = np.linspace(x0, x1, n * 4 + 1); z = np.linspace(.04, out, 5); G = [[(x, y - drop * (q / out) - .045 * math.sin(math.pi * q / out) - .010 * math.sin((x - x0) / (x1 - x0) * n * math.pi) ** 2 * (q / out), q) for x in X] for q in z]; col = (lambda r, c: (1, 1, 1) if int(c * n) % 2 else stripes) if stripes else None
    kw = dict(colour=col) if col else {}; m.grid(G, 'twill', slot=ACC, flip=True, crease=70, **kw); m.grid(np.array(G) - [0, .008, 0], 'twill', g(.74), slot=ACC, crease=70, flip=False); E = np.array(G[-1]); f = np.abs(np.sin((X - x0) / (x1 - x0) * n * math.pi)) if scallop else np.ones(len(X)); lo = E - np.stack([0 * X, val * (.62 + .38 * f), 0 * X], 1); m.grid([E, lo], 'twill', slot=ACC, both=True, flip=True, **kw)
    for x in np.linspace(x0 + .06, x1 - .06, max(2, round((x1 - x0) / 2.2) + 1)): m.tube([(x, y - drop - .55, .03), (x, y - drop - .10, out * .55), (x, y - drop - .012, out - .02)], .011, 'brushed', slot=MET, seg=5, smooth=3)
    m.slab(x0, x1, y - .03, y + .07, 0, .12, 'plain', slot=JOI, bevel=.02); m.tube([(x0, y - drop, out), (x1, y - drop, out)], .014, 'brushed', slot=MET, seg=6); return p.put(part, m, block=False)
def terrace(p, deep, floor='deck', rails=True, hedge=True, gap=(-1.0, 1.0), corner=True, posts=None):
    """A raised floor before the front with steps, hedges in boxes and glass between posts."""
    w = p.w / 2; m = M(); sheet(m, -w, w, .02, deep, -.015, floor); m.slab(-w, w, DOWN, -.018, deep - .14, deep, 'travertine'); [m.slab(x - .07, x + .07, DOWN, -.018, .02, deep, 'travertine') for x in (-w + .07, w - .07)]; m.slab(-w, w, -.06, -.002, deep - .16, deep + .03, 'travertine', bevel=.008); [m.slab(x - .10, x + .10, -.06, -.002, .02, deep, 'travertine', bevel=.008) for x in (-w + .08, w - .08)]
    for i in range(8): m.slab(gap[0] - .1, gap[1] + .1, DOWN, -.015 - .155 * (i + 1), deep, deep + .33 * (i + 1), 'travertine', bevel=.006)
    p.put('terrace', m); p.t = deep; p.gap = gap
    for a, b in ((-w + .15, gap[0] - .05), (gap[1] + .05, w - .15)):
        L = b - a
        if L < .7: continue
        k = max(1, round(L / 1.55)); q = L / k
        for i in range(k):
            x = a + q * (i + .5)
            if hedge and (i % 2 == 0 or not rails): p.put('terrace', P.planter(round(q - .08, 2), .42, .46, seed=i + 1), x, -.01, deep - .24)
            elif rails: p.put('terrace', P.rail(round(q - .04, 2)), x, -.01, deep - .12); p.pane(x - q / 2 + .05, x + q / 2 - .05, .08, .97, deep - .12, 0, 'terrace')
    for x in (-w + .10, w - .10):
        n = 2; q = (deep - .5) / n
        for i in range(n): z = .1 + q * (i + .5); p.put('terrace', P.rail(round(q - .04, 2)), x, -.01, z, math.pi / 2); p.side(x, z - q / 2 + .05, z + q / 2 - .05, .08, .97)
    if corner: [p.put('terrace', P.topiary(3 if x < 0 else 5), x, -.01, deep - .24) for x in (gap[0] - .28, gap[1] + .28)]
    return p
def letters(p, x, y, h, z=.03, wide=None): p.sign = (x, y, h, z, wide or p.w * .55); return p
def blade(p, x, y=3.05, part='front'): m = M(); m.tube([(x, y + .34, 0), (x, y + .34, .62)], .012, 'brushed', slot=MET, seg=8); m.turn([(.001, -.02), (.235, -.02), (.25, -.012), (.25, .012), (.235, .02), (.001, .02)], (x, y, .36), 'plain', slot=JOI, seg=32, axis=(1, 0, 0)); m.turn([(.236, -.024), (.254, -.024), (.254, .024), (.236, .024)], (x, y, .36), 'brushed', slot=MET, seg=32, axis=(1, 0, 0)); [m.tube([(x, y + .25, z), (x, y + .34, z)], .006, 'brushed', slot=MET, seg=4) for z in (.24, .48)]; p.blade = (x, y, .36, .20); return p.put(part, m, block=False)
def spots(p, xs, zs, y=C): [p.put('core', P.spot(), x, y, z, block=False) for x in xs for z in zs]
VEL, TUB, RAT = (lambda: P.velvet(), .50), (lambda: P.tub(), .45), (lambda: P.rattan(), .475)
S = lambda q, a: (q[0](), a, q[1])

# ---------------------------------------------------------------- 1 the patisserie
def kafe():
    p = Plan('kafe', 9.0, 7.2); shell(p, 'chevron', 1.05); m = M(); w = 4.5
    for a, b in ((-w, -w + .42), (w - .42, w)): pier(m, a, b, 'plain', slot=JOI, z=.05, d=.28, plinth='verde'); [m.slab(a + .07, b - .07, y0, y1, .04, .062, 'plain', slot=JOI, bevel=.008) for y0, y1 in ((.50, 1.55), (1.68, 3.0))]
    for x in (-1.08, 1.08): pier(m, x - .10, x + .10, 'plain', slot=JOI, z=.05, d=.22, plinth='verde', y1=3.2); m.slab(x - .13, x + .13, 2.95, 3.12, -.05, .08, 'plain', slot=JOI, bevel=.012)
    for a, b in ((-w + .42, -1.18), (1.18, w - .42)):
        m.slab(a, b, DOWN, .52, -.18, .02, 'verde', bevel=.004); m.slab(a, b, .52, .585, -.20, .055, 'calacatta', bevel=.010); m.slab(a + .12, b - .12, .10, .44, .01, .032, 'verde', bevel=.006); mid = (a + b) / 2; frame(m, a, b, .585, 3.12, -.04, .055, .08, 'plain', JOI, bars=(mid,), rows=(2.52,))
        for q0, q1 in ((a + .055, mid - .028), (mid + .028, b - .055)): p.pane(q0, q1, .64, 2.49); p.pane(q0, q1, 2.55, 3.065); m.tube([(q0 + .02, .70, -.075), (q1 - .02, .70, -.075)], .008, 'brushed', slot=MET, seg=5)
    frame(m, -.98, .98, 2.46, 3.12, -.04, .055, .08, 'plain', JOI); p.pane(-.925, .925, 2.515, 3.065); m.slab(-.98, .98, DOWN, .0, -.25, .10, 'verde', bevel=.006); m.slab(-.98, .98, -.10, .012, -.12, .12, 'brushed', slot=MET)
    m.slab(-w, w, 3.12, 3.24, -.25, .10, 'plain', slot=JOI, bevel=.015); m.slab(-w, w, 3.24, 4.02, -.25, .05, 'plain', slot=JOI); m.slab(-w + .25, w - .25, 3.34, 3.92, .045, .068, 'plain', slot=JOI, bevel=.012)
    for y, o in ((4.02, .10), (4.09, .17), (4.16, .23)): m.slab(-w, w, y, y + .072, -.25, o, 'plain', slot=JOI, bevel=.018)
    m.slab(-w, w, 4.23, H, -.25, .0, CLAD, slot=FAC); [m.slab(x - .05, x + .05, 3.80, 4.02, .05, .16, 'plain', slot=JOI, bevel=.015) for x in np.linspace(-w + .10, w - .10, 9)]
    p.put('front', m, block=False); doors(p, -.98, .98, 2.46, -.04, s='plain', slot=JOI); [awning(p, a, b, 3.18, 1.35, .46) for a, b in ((-w + .10, -1.02), (1.02, w - .10))]; letters(p, 0, 3.63, .34, .075, 6.2); blade(p, -w + .21, 2.9)
    for x in (-w + .21, w - .21): p.put('front', P.sconce(), x, 2.32, .062, block=False)
    # the room
    p.put('mid', P.backbar(4.4), .55, 0, -p.d + .31); p.put('fine', P.machine(), -.55, .92, -p.d + .34, block=False); p.put('mid', P.pastry(4.2), .55, 0, -5.15); v = P.pane_pastry(4.2); [p.panes.append(('fine', .55 + v['x'] - v['w'] / 2, .55 + v['x'] + v['w'] / 2, v['y0'], v['y1'], -5.15 + v['z'], 0, 0.0))]
    for i in range(4): p.put('fine', P.globe(1.25), -.95 + i * 1.0, C, -5.1, block=False)
    p.put('fine', P.board(1.05), 3.55, 2.15, -p.d + .03, block=False); p.put('mid', P.banquette(3.6), -4.0, 0, -2.6, math.pi / 2); p.staff += [(.0, -6.05, 0.0, 'barista'), (1.9, -6.05, 0.0, 'counter')]
    for i, z in enumerate((-1.45, -2.65, -3.85)): p.table('fine', P.round_table('calacatta', .33), -3.12, z, [S(VEL, math.pi / 2)], .62, i + 1, P.coffee(2, i + 1)); p.seat(-3.86, z, math.pi / 2, .49)
    for i, (x, z) in enumerate(((3.2, -1.35), (3.2, -3.2), (-1.55, -1.75))): p.table('fine', P.round_table('calacatta', .35), x, z, [S(VEL, .4 + i), S(VEL, .4 + i + math.pi)], .66, i + 4, P.coffee(2, i + 2)); p.put('fine', P.globe(1.45, .11), x, C, z, block=False)
    p.put('fine', P.picture(0, .8), 4.27, 2.0, -2.3, -math.pi / 2, block=False); p.put('fine', P.picture(1, .8), 4.27, 2.0, -3.4, -math.pi / 2, block=False); p.put('fine', P.picture(2, .8), -4.27, 2.05, -1.7, math.pi / 2, block=False); p.put('fine', P.picture(3, .8), -4.27, 2.05, -3.5, math.pi / 2, block=False); [p.put('fine', P.sconce(), -4.27, 1.95, z, math.pi / 2, block=False) for z in (-.9, -2.6, -4.3)]
    p.put('mid', P.palm(2), 3.95, 0, -4.4, k=1.05); p.put('mid', P.palm(7), -3.9, 0, -.55, k=.95); spots(p, (-3, -1, 1, 3), (-1.2, -2.9, -4.3))
    terrace(p, 3.8, 'deck'); [p.put('terrace', P.parasol(2.9), x, 0, 2.15) for x in (-2.85, 2.85)]
    for i, (x, z, a) in enumerate(((-3.55, 1.05, 1.57), (-2.05, 1.15, .4), (-3.45, 2.85, .2), (-1.95, 2.8, 1.3), (3.55, 1.05, 1.57), (2.05, 1.15, -.4), (3.45, 2.85, -.2), (1.95, 2.8, 1.9))): p.table('tfine', P.round_table('calacatta', .33), x, z, [S(RAT, a), S(RAT, a + math.pi)], .60, i + 1, P.coffee(2, i % 5 + 1))
    return p
# ---------------------------------------------------------------- 2 the restaurant
def lokanta():
    p = Plan('lokanta', 11.4, 7.6); shell(p, 'walnut', 1.10, floor_col=(1.1, 1.05, 1.0), panel='walnut'); m = M(); w = 5.7
    for a, b in ((-w, -w + .55), (w - .55, w)): pier(m, a, b, CLAD, slot=FAC, z=.06, d=.32)
    x = -w + .55; step = (2 * w - 1.10) / 5
    for i in range(5):
        a, b = x + step * i, x + step * (i + 1)
        if i: m.slab(a - .055, a + .055, DOWN, 3.18, -.14, .03, 'plain', col=BLACK, bevel=.006)
        if i == 1: frame(m, a + .055, b - .055, 2.52, 3.18, -.05, .045, .07, 'plain', OWN, BLACK); p.pane(a + .10, b - .10, 2.565, 3.135, -.05); doors(p, a + .055, b - .055, 2.52, -.05, s='plain', slot=OWN, col=BLACK, t=.05); m.slab(a, b, DOWN, .012, -.20, .10, 'travertine', bevel=.004); continue
        mid = (a + b) / 2; frame(m, a + .055, b - .055, .10, 3.18, -.05, .045, .07, 'plain', OWN, BLACK, bars=(mid,), rows=(.62, 2.52)); m.slab(a, b, DOWN, .10, -.20, .04, 'travertine', bevel=.004)
        for q0, q1 in ((a + .10, mid - .022), (mid + .022, b - .10)): p.pane(q0, q1, .645, 2.50, -.05); p.pane(q0, q1, 2.54, 3.135, -.05); m.slab(q0, q1, .145, .60, -.065, -.035, 'plain', col=BLACK); m.sheet((q0, .16, -.030), (q1 - q0, 0, 0), (0, .43, 0), 'fluted', 2, 1, col=g(.06))
    m.slab(-w + .02, w - .02, 3.18, 3.38, -.20, 1.25, 'plain', col=g(.03), bevel=.010); m.slab(-w + .12, w - .12, 3.172, 3.182, .08, 1.15, 'oak', turn=True); m.slab(-w + .2, w - .2, 3.164, 3.174, 1.08, 1.11, 'plain', col=(1, .82, .56), glow=190); [m.lamp(q, 3.10, .9, .55, .1) for q in np.linspace(-w + .8, w - .8, 7)]
    m.slab(-w, w, 3.38, H, -.25, .04, CLAD, slot=FAC); m.slab(-w, w, 4.40, H, -.25, .10, CLAD, slot=FAC, bevel=.01); p.put('front', m, block=False); letters(p, 0, 3.86, .40, .055, 7.0); blade(p, w - .27, 2.75)
    for q in (-w + .27, w - .27): p.put('front', P.sconce(), q, 2.05, .062, block=False)
    dx = x + step * 1.5
    # the room
    p.put('mid', P.winewall(2.4), -3.9, 0, -p.d + .37); p.put('mid', P.backbar(4.2), 2.9, 0, -p.d + .31); m = M(); m.slab(-2.1, 2.1, 0, 1.06, -.26, .26, 'walnut', turn=True, bevel=.006); m.sheet((-2.1, .10, .263), (4.2, 0, 0), (0, .92, 0), 'fluted', 10, 2, slot=JOI); m.slab(-2.18, 2.18, 1.06, 1.11, -.34, .36, 'nero', bevel=.008); m.tube([(-2.1, .20, .40), (2.1, .20, .40)], .022, 'brushed', slot=MET); [m.tube([(q, .20, .26), (q, .20, .40)], .012, 'brushed', slot=MET, seg=6) for q in (-2.0, 0, 2.0)]; m.foot(-2.18, -.34, 2.18, .45, 1.1); m.name = 'bar'; p.put('mid', m, 2.9, 0, -6.05)
    for i in range(4): p.put('fine', P.stool(), 1.5 + i * .92, 0, -5.38); p.seat(1.5 + i * .92, -5.38, math.pi, .73)
    for i in range(3): p.put('fine', P.globe(1.3, .10), 1.6 + i * 1.3, C, -6.0, block=False)
    p.staff += [(2.4, -6.75, 0.0, 'counter'), (dx + 1.05, -1.35, -.5, 'host')]; p.put('mid', P.host(), dx + 1.25, 0, -.95, -.35)
    p.put('mid', P.banquette(4.4), 5.15, 0, -2.9, -math.pi / 2); T = P.cloth_table(.86, .80, 2); B = P.cloth_table(1.05, 1.05, 4)
    for i, z in enumerate((-1.35, -2.9, -4.45)): p.put('mid', T, 4.15, 0, z, math.pi / 2); p.chair('fine', P.velvet(), 3.45, z, math.pi / 2, .50); p.seat(5.02, z, -math.pi / 2, .49)
    for i, (q, z) in enumerate(((.95, -1.7), (1.15, -3.75), (-1.45, -3.0), (-3.55, -4.9))):
        p.put('mid', B, q, 0, z, .0); [p.chair('fine', P.velvet(), q + math.sin(a) * .80, z + math.cos(a) * .80, a + math.pi, .50) for a in (0, math.pi / 2, math.pi, -math.pi / 2)]
    for q, z in ((-4.55, -1.5), (-4.55, -3.1)): p.put('mid', T, q, 0, z, 0.0); [p.chair('fine', P.velvet(), q, z + k * .72, 0 if k < 0 else math.pi, .50) for k in (1, -1)]
    p.put('mid', P.chandelier(.75, 1.15), 1.05, C, -2.75, block=False); p.put('mid', P.chandelier(.62, 1.05, 6), -2.9, C, -3.4, block=False); [p.put('fine', P.sconce(), 5.47, 1.95, z, -math.pi / 2, block=False) for z in (-1.35, -2.9, -4.45)]; [p.put('fine', P.picture(k, .75), -5.47, 2.05, z, math.pi / 2, block=False) for k, z in ((1, -1.5), (2, -3.1))]
    p.put('mid', P.palm(3), -5.0, 0, -6.3, k=1.15); p.put('mid', P.palm(5), .15, 0, -6.6, k=1.1); p.put('fine', P.flowers(.55, 9, 1), dx + 1.45, 1.09, -.88, block=False); spots(p, (-4.4, -1.5, 1.2, 4.2), (-1.3, -3.0, -4.7))
    for q in (-w + .72, w - .72): p.put('fine', P.curtain(.62, 3.1), q, 0, -.28, block=False)
    terrace(p, 4.3, 'travertine', gap=(dx - 1.0, dx + 1.0)); T = P.cloth_table(.80, .80, 2)
    for i, (q, z) in enumerate(((-4.75, 1.25), (-4.75, 3.0), (-.35, 1.2), (1.75, 1.2), (3.95, 1.2), (-.35, 2.95), (1.75, 2.95), (3.95, 2.95))): p.put('terrace', T, q, 0, z, .0 if i % 2 else math.pi / 2); [p.chair('tfine', P.rattan(), q + (0 if i % 2 else k * .68), z + (k * .68 if i % 2 else 0), (math.pi if k > 0 else 0) if i % 2 else (-math.pi / 2 if k > 0 else math.pi / 2), .475) for k in (1, -1)]
    [p.put('terrace', P.heater(), q, 0, 2.1) for q in (.70, 5.2)]; return p
# ---------------------------------------------------------------- 3 the fashion house
def stage(m, x0, x1, z0, z1, h, s='travertine'): m.slab(x0, x1, 0, h, z0, z1, s, bevel=.006); m.foot(x0, z0, x1, z1, h + .3)
def window(m, a, b, y): # lamps behind the pane that light what stands in it from the street's side
    for x in np.linspace(a + .35, b - .35, max(2, round((b - a) / .9))): m.tube([(x, y, -.16), (x, y - .07, -.17), (x, y - .13, -.22)], .022, 'plain', BLACK, seg=8); m.lamp(x, y - .16, -.20, 1.5, .04)
def butik():
    p = Plan('butik', 9.0, 7.4); shell(p, 'terrazzo', 0, back='cement', coffers=False); m = M(); w = 4.5; top = 3.35
    for a, b in ((-w, -w + .60), (w - .60, w)): pier(m, a, b, CLAD, slot=FAC, z=.06, d=.40)
    m.slab(-w, w, top, H, -.34, .06, CLAD, slot=FAC); m.slab(-w + .45, w - .45, top - .03, top + .03, -.10, .10, 'brushed', slot=MET, bevel=.006); m.slab(-w, w, H - .12, H, -.3, .14, CLAD, slot=FAC, bevel=.012); m.slab(-w, w, DOWN, .10, -.34, .06, CLAD, slot=FAC, bevel=.004)
    for a, b in ((-w + .60, -.92), (.92, w - .60)): mid = (a + b) / 2; frame(m, a, b, .10, top, -.03, .035, .10); p.pane(a + .035, b - .035, .135, top - .035, -.03); stage(m, a, b, -1.25, -.10, .26); window(m, a, b, top - .03)
    for x in (-.92, .92): m.slab(x - .02, x + .02, .0, top, -.95, -.03, 'brushed', slot=MET, bevel=.004); p.side(x, -.93, -.05, .28, top - .04, 'front')
    frame(m, -.92, .92, 2.62, top, -.95, .035, .08); p.pane(-.885, .885, 2.655, top - .035, -.95); sheet(m, -.92, .92, -.95, .05, .012, 'nero'); m.slab(-.92, .92, DOWN, .008, -.95, .10, 'nero'); m.slab(-.92, .92, top - .02, top, -.95, 0, 'plain', slot=WAL); p.put('front', m, block=False); doors(p, -.90, .90, 2.62, -.95, t=.045, kick=.05)
    p.put('front', P.spot(), 0, top - .02, -.45, block=False); letters(p, 0, 3.93, .40, .075, 6.4); blade(p, w - .28, 2.7)
    for i, (x, q, a, t, l, k) in enumerate(((-3.10, 'dress', .15, '#7d1f2c', '#1a1b20', 0), (-1.95, 'coat', -.30, '#c2a27a', '#22242a', 1), (2.05, 'coat', .25, '#2b3a55', '#1a1b20', 2), (3.15, 'dress', -.12, '#d9cbb2', '#1a1b20', 3))): p.put('fine', P.mannequin(q, '', t, l, '#2a1a14', k), x, .26, -.62, a, block=False)
    m = M(); [m.box((x, .26 + h / 2, z), (.34, h, .34), 'calacatta', bevel=.004) for x, z, h in ((-2.5, -.95, .55), (2.6, -.95, .75))]; P.handbag(m, -2.5, .81, -.95, P.BAGC[0], 0, 1.1, .3); P.handbag(m, 2.6, 1.01, -.95, P.BAGC[6], 1, 1.1, -.2); p.put('fine', m, block=False)
    # the room
    W = p.w / 2 - .22; [p.put('mid', P.rack('f', 1.9, 15, k), -W + .42, 0, z, math.pi / 2) for k, z in ((1, -2.6), (2, -4.8))]; [p.put('mid', P.rack('f', 1.9, 15, k), W - .42, 0, z, -math.pi / 2) for k, z in ((3, -2.6), (4, -4.8))]
    p.put('mid', P.niches('knit', 2.4, 2.7, 2), 0, 0, -p.d + .41); p.put('mid', P.niches('bag', 1.6, 2.7, 3), 2.10, 0, -p.d + .41); p.put('mid', P.curtain(1.3, 2.6), -2.1, 0, -p.d + .85); p.put('mid', P.curtain(1.3, 2.6), -3.5, 0, -p.d + .85); m = M(); m.slab(-2.82, -2.76, 0, 2.7, -p.d, -p.d + .9, 'plain', slot=WAL); m.slab(-1.42, -1.36, 0, 2.7, -p.d, -p.d + .9, 'plain', slot=WAL); m.slab(-4.28, -1.36, 2.66, 2.74, -p.d + .82, -p.d + .9, 'oak', turn=True); p.put('core', m)
    p.put('mid', P.carpet(3.2, 2.6, 0), 0, 0, -3.2, block=False); p.put('mid', P.display('f', 1.5, .8, 1), 0, 0, -2.6); p.put('mid', P.sofa(1.7), 0, 0, -4.4, math.pi); p.put('fine', P.pouf(), 1.25, 0, -3.55); p.put('mid', P.till(1.4, 'plain'), 3.35, 0, -6.35, -.0); p.put('fine', P.mirror(.95, 2.3), -W + .06, 0, -1.02, math.pi / 2)
    p.seat(-.4, -4.42, math.pi, .46, table=False); p.staff += [(3.35, -6.85, 0.0, 'counter'), (-1.2, -2.2, .6, 'shop')]; p.put('mid', P.palm(4), 4.0 - .1, 0, -1.55, k=1.1); p.put('mid', P.ring_light(.95, .75), 0, C, -3.3, block=False); spots(p, (-3.5, -1.8, 1.8, 3.5), (-.6, -2.2, -3.7, -5.2))
    steps(p, 1.1); return p
def steps(p, half, deep=.55, s='travertine'):
    """No terrace: a landing before the door and steps down."""
    m = M(); x = (p.door[0] + p.door[1]) / 2; w = p.w / 2; m.slab(x - half - .1, x + half + .1, DOWN, -.012, .02, deep, s, bevel=.006); [m.slab(x - half - .1, x + half + .1, DOWN, -.012 - .155 * (i + 1), deep, deep + .33 * (i + 1), s, bevel=.006) for i in range(6)]; p.step = (half + .1, deep); p.put('front', m, block=False); return p
# ---------------------------------------------------------------- 4 the tailor
def terzi():
    p = Plan('terzi', 7.4, 6.6); shell(p, 'oak', 1.0, panel='walnut', floor_col=(.72, .60, .50)); m = M(); w = 3.7
    for a, b in ((-w, -w + .40), (w - .40, w)): pier(m, a, b, 'walnut', z=.05, d=.30, plinth='nero'); [m.slab(a + .07, b - .07, y0, y1, .04, .064, 'walnut', bevel=.008) for y0, y1 in ((.50, 1.55), (1.68, 3.0))]
    a, b = -.80, .80; m.slab(-w, w, 3.10, 3.24, -.26, .11, 'walnut', turn=True, bevel=.014); m.slab(-w, w, 3.24, 3.98, -.26, .05, 'plain', slot=JOI); [m.slab(-w, w, y, y + .07, -.26, o, 'walnut', turn=True, bevel=.016) for y, o in ((3.98, .12), (4.05, .19), (4.12, .24))]; m.slab(-w, w, 4.19, H, -.26, 0, CLAD, slot=FAC); m.slab(-w + .2, w - .2, 3.30, 3.32, .045, .058, 'brushed', slot=MET); m.slab(-w + .2, w - .2, 3.90, 3.92, .045, .058, 'brushed', slot=MET)
    for x0, x1 in ((-w + .40, a - .16), (b + .16, w - .40)):
        m.slab(x0, x1, DOWN, .60, -.2, .03, 'walnut', turn=True, bevel=.004); m.slab(x0 + .10, x1 - .10, .10, .50, .02, .045, 'walnut', turn=True, bevel=.008); m.slab(x0, x1, .60, .655, -.22, .06, 'nero', bevel=.008); frame(m, x0, x1, .655, 3.10, -.04, .05, .08, 'walnut', OWN, rows=(2.55,)); n = 4; [m.slab(x0 + (x1 - x0) * i / n - .014, x0 + (x1 - x0) * i / n + .014, 2.57, 3.06, -.06, -.02, 'walnut') for i in range(1, n)]; p.pane(x0 + .05, x1 - .05, .70, 2.525); p.pane(x0 + .05, x1 - .05, 2.575, 3.05); stage(m, x0, x1, -1.1, -.10, .60, 'walnut'); window(m, x0, x1, 3.05)
    for x in (a - .08, b + .08): pier(m, x - .08, x + .08, 'walnut', z=.05, d=.22, plinth='nero', y1=3.10)
    frame(m, a, b, 2.46, 3.10, -.04, .05, .08, 'walnut', OWN); p.pane(a + .05, b - .05, 2.51, 3.05); m.slab(a, b, DOWN, .010, -.25, .10, 'nero', bevel=.004); p.put('front', m, block=False); doors(p, a, b, 2.46, -.04, s='walnut', slot=OWN); awning(p, -w + .42, a - .02, 3.16, .85, .40, .20, False); awning(p, b + .02, w - .42, 3.16, .85, .40, .20, False); letters(p, 0, 3.61, .34, .06, 5.0); blade(p, w - .20, 2.72); [p.put('front', P.sconce(), x, 2.2, .066, block=False) for x in (-w + .2, w - .2)]
    p.put('fine', P.mannequin('suit', '', '#1c2233', '#1c2233', '#2a1207', 2), -2.35, .60, -.58, .15, block=False); p.put('fine', P.mannequin('suit', '', '#6d6458', '#6d6458', '#3a1c0c', 0), 1.75, .60, -.62, -.20, block=False); p.put('fine', P.mannequin('coat', '', '#a88455', '#2b2d31', '#2a1207', 1), 2.75, .60, -.55, -.05, block=False); m = M(); m.box((-1.35, .90, -.62), (.40, .60, .34), 'walnut', bevel=.006); [P.shoe(m, -1.35 + e * .07, 1.20, -.60, (.16, .06, .025), 1, .15) for e in (-1, 1)]; p.put('fine', m, block=False)
    W = p.w / 2 - .22; p.put('mid', P.niches('knit', 3.2, 2.7, 5), -W + .41, 0, -3.6, math.pi / 2); p.put('mid', P.niches('shoe', 2.4, 2.7, 4), 0, 0, -p.d + .41); p.put('mid', P.rack('m', 1.7, 14, 1), W - .40, 0, -2.3, -math.pi / 2); p.put('mid', P.rack('m', 1.7, 14, 2), W - .40, 0, -4.4, -math.pi / 2); p.put('mid', P.display('m', 1.5, .75, 1), -.3, 0, -2.5); p.put('mid', P.carpet(2.2, 2.9, 1), .3, 0, -4.5, block=False); p.put('fine', P.tub(), -.65, 0, -4.7, .7); p.put('fine', P.tub(), .95, 0, -5.1, -.6); p.put('fine', P.low_table(), .15, 0, -4.35); p.put('mid', P.till(1.2), 2.35, 0, -5.75, .0); p.put('fine', P.mirror(.9, 2.3), -2.2, 0, -p.d + .06)
    p.seat(-.65, -4.7, .7, .45, table=False); p.staff += [(2.35, -6.2, 0.0, 'counter'), (.9, -1.9, -.8, 'shop')]; [p.put('fine', P.globe(1.2, .12), x, C, z, block=False) for x, z in ((-.3, -2.5), (.15, -4.4))]; spots(p, (-2.6, -.9, .9, 2.6), (-.55, -1.9, -3.4, -5.0)); p.put('fine', P.picture(3, .8), W - .03, 2.6, -3.35, -math.pi / 2, block=False); steps(p, .95, s='nero'); return p
# ---------------------------------------------------------------- 5 bags and shoes
def canta():
    p = Plan('canta', 7.4, 6.4); shell(p, 'travertine', 0, coffers=False); m = M(); w = 3.7; top = 3.2
    for a, b in ((-w, -w + .55), (w - .55, w)): pier(m, a, b, CLAD, slot=FAC, z=.10, d=.45)
    m.slab(-w, w, top, H, -.35, .10, CLAD, slot=FAC); m.slab(-w, w, H - .14, H, -.35, .18, CLAD, slot=FAC, bevel=.012); m.slab(-w + .55, w - .55, DOWN, .45, -.30, .02, CLAD, slot=FAC, bevel=.004)
    for a, b in ((-w + .55, -.78), (.78, w - .55)):
        m.slab(a, b, .45, .49, -.30, .05, 'brushed', slot=MET, bevel=.006); frame(m, a, b, .49, top, -.03, .06, .14); p.pane(a + .06, b - .06, .55, top - .06, -.03); stage(m, a, b, -.95, -.10, .46, 'calacatta')
        for i, h in enumerate((.35, .62, .22)): x = a + (b - a) * (i + .5) / 3; m.box((x, .46 + h / 2, -.52 - .08 * (i % 2)), (.40, h, .34), 'calacatta', bevel=.005); q = M(); P.handbag(q, 0, 0, 0, P.BAGC[(i * 3 + (a > 0) * 2) % 8], (i + (a > 0)) % 4, 1.25, .25 * (i - 1)); q.name = f'windowbag{i}{a > 0}'; p.put('fine', q, x, .46 + h, -.52 - .08 * (i % 2), block=False)
        m.slab(a + .1, b - .1, top - .012, top - .002, -.16, -.12, 'plain', col=(1, .90, .72), glow=235); [m.lamp(x, top - .1, -.3, .5, .05) for x in (a + .45, b - .45)]
    m.slab(-.78, .78, DOWN, .010, -.30, .10, 'nero', bevel=.004); m.slab(-.78, -.70, 0, top, -.10, .03, 'brushed', slot=MET, bevel=.006); m.slab(.70, .78, 0, top, -.10, .03, 'brushed', slot=MET, bevel=.006); frame(m, -.70, .70, 2.60, top, -.04, .05, .08); p.pane(-.65, .65, 2.65, top - .05, -.04); p.put('front', m, block=False); doors(p, -.70, .70, 2.60, -.04, t=.05, kick=.06); letters(p, 0, 3.80, .40, .115, 5.0); blade(p, -w + .27, 2.75)
    W = p.w / 2 - .22; p.put('mid', P.niches('bag', 3.2, 2.7, 1), -W + .41, 0, -3.2, math.pi / 2); p.put('mid', P.niches('shoe', 3.2, 2.7, 2), W - .41, 0, -3.2, -math.pi / 2); p.put('mid', P.niches('bag', 2.4, 2.7, 6), .0, 0, -p.d + .41); p.put('mid', P.carpet(2.6, 2.4, 0), 0, 0, -3.2, block=False); p.put('mid', P.sofa(1.6), 0, 0, -3.9, 0); [p.put('fine', P.pouf(), x, 0, -2.55, k=.9) for x in (-.55, .65)]; p.put('mid', P.till(1.3, 'plain'), 2.3, 0, -5.55); p.put('fine', P.mirror(.7, 1.9), -2.3, 0, -p.d + .06); p.put('mid', P.ring_light(.75, .8), 0, C, -3.0, block=False); spots(p, (-2.5, -.9, .9, 2.5), (-.5, -1.8, -3.2, -4.8)); p.seat(.35, -3.85, 0.0, .46, table=False); p.staff += [(2.3, -6.0, 0.0, 'counter'), (-1.2, -1.7, .5, 'shop')]; p.put('fine', P.flowers(.6, 12, 0), 2.75, .96, -5.6, block=False); steps(p, .9, s='nero'); return p
# ---------------------------------------------------------------- 6 the jeweller
def mucevher():
    p = Plan('mucevher', 6.2, 5.8); shell(p, 'nero', 1.0, back='verde', panel='walnut'); m = M(); w = 3.1; top = 2.75
    for a, b in ((-w, -w + .5), (-.72 - .30, -.72), (.72, .72 + .30), (w - .5, w)): m.slab(a, b, DOWN, 3.2, -.30, .06, CLAD, slot=FAC, bevel=.004)
    for a, b in ((-w + .5, -1.02), (1.02, w - .5)):
        m.slab(a, b, DOWN, .95, -.30, .06, CLAD, slot=FAC); m.slab(a, b, 2.45, 3.2, -.30, .06, CLAD, slot=FAC); [m.slab(a + (0 if q else -.09), b + (0 if q else .09), y0, y1, -.12, .10, 'brushed', slot=MET, bevel=.010) for q, y0, y1 in ((0, .86, .95), (0, 2.45, 2.54))]; [m.slab(x - .045, x + .045, .95, 2.45, -.12, .10, 'brushed', slot=MET, bevel=.010) for x in (a - .045, b + .045)]; p.pane(a, b, .95, 2.45, -.02); q = P.showcase(1 if a < 0 else 2, round(b - a - .02, 2)); p.put('fine', q, (a + b) / 2, .12, -.42, block=False); m.slab(a, b, .0, .94, -.75, -.30, 'walnut'); m.slab(a, b, 2.46, 2.52, -.75, -.10, 'plain', slot=WAL); m.slab(a + .1, b - .1, 2.452, 2.46, -.20, -.16, 'plain', col=(1, .92, .76), glow=235); [m.lamp(x, 2.34, -.16, 1.0, .05) for x in (a + .35, (a + b) / 2, b - .35)]; m.foot(a, -.78, b, -.3, 1.2)
        m.slab(a, b, .95, 2.45, -.78, -.755, 'velvet', slot=ACC)
    m.slab(-w, w, 3.2, H, -.30, .06, CLAD, slot=FAC); m.slab(-w, w, 3.16, 3.22, -.2, .12, 'brushed', slot=MET, bevel=.01); m.slab(-w, w, H - .16, H, -.3, .16, CLAD, slot=FAC, bevel=.014); m.slab(-.72, .72, top + .15, 3.2, -.28, .04, CLAD, slot=FAC); m.slab(-.72, .72, DOWN, .010, -.30, .10, 'verde', bevel=.004); [m.slab(x - .03, x + .03, 0, top + .15, -.12, .09, 'brushed', slot=MET, bevel=.008) for x in (-.69, .69)]; m.slab(-.72, .72, top + .09, top + .15, -.12, .09, 'brushed', slot=MET, bevel=.008); p.put('front', m, block=False); doors(p, -.66, .66, top + .09, -.04, t=.075, kick=.30); letters(p, 0, 3.78, .36, .075, 4.4); blade(p, w - .25, 2.7); [p.put('front', P.sconce(), x, 1.9, .07, block=False) for x in (-.87, .87)]
    W = p.w / 2 - .22; [p.put('mid', P.vitrine(1.7, k), x, 0, z, a) for k, x, z, a in ((1, -W + .60, -2.1, math.pi / 2), (2, -W + .60, -4.0, math.pi / 2), (3, W - .60, -2.1, -math.pi / 2), (4, W - .60, -4.0, -math.pi / 2))]; p.put('mid', P.vitrine(1.8, 5), 0, 0, -4.9); [p.put('fine', P.showcase(k, .8), x, .0, -p.d + .34, block=True) for k, x in ((3, -1.9), (4, 1.9))]; p.put('mid', P.chandelier(.62, 1.0), 0, C, -2.7, block=False); p.put('mid', P.carpet(1.9, 2.4, 1), 0, 0, -2.6, block=False); [p.put('fine', P.tub(), x, 0, -3.95, a) for x, a in ((-.5, math.pi - .2), (.5, math.pi + .2))]; [p.put('fine', P.sconce(), x, 1.95, -p.d + .02, block=False) for x in (-1.0, 1.0)]; p.put('fine', P.picture(1, .8), 0, 2.3, -p.d + .03, block=False); spots(p, (-1.9, 0, 1.9), (-1.6, -3.0, -4.4)); p.seat(-.5, -3.95, math.pi - .2, .45, table=False); p.staff += [(0, -5.4, 0.0, 'counter'), (-W + .22, -3.0, math.pi / 2, 'counter')]; steps(p, .85, s='verde'); return p
ALL = dict(kafe=kafe, lokanta=lokanta, butik=butik, terzi=terzi, canta=canta, mucevher=mucevher)
