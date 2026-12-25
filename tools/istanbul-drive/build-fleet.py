"""Istanbul Drive's traffic: six vehicles, each in three grades of detail, and a wheel; all original.

    blender -b -noaudio --python tools/istanbul-drive/build-fleet.py -- public/assets/ayvago/istanbul-drive [name ...]
    ... -- <folder> --part <dir> name ...   only builds these and keeps them in <dir> (several can run side by side)
    ... -- <folder> --join <dir>            writes fleet.glb from what <dir> holds

Writes fleet.glb: nodes <name> (the body with its cabin), <name>-glass (what one sees through: uv.x 0 windows, 1 clear and 3 red lamp covers),
<name>-far, <name>-mini (for the end of the street), <name>-wheel and taxi (the sign on a taxi's roof). One material but for the
glass: corner colours as gamma 2.2; uv.x what glows, 20 = the paint, coloured per car; uv.y how rough, 0 ... 250.
"""
import math, os, pickle, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'purple-sector')]
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
from body.fields import cut, clean, grad, rim, thin
from body.shell import Mesh, finish, shade, write, part_mesh, BLACK
from body.bits import Bit
from body import fleet

args = sys.argv[sys.argv.index('--') + 1:]; OUT = args[0]; bpy.ops.wm.read_factory_settings(use_empty=True)
class Set(dict):
    def __missing__(s, k): s[k] = Mesh(); return s[k]
Mesh.set = staticmethod(Set); Mesh.bit = lambda m, b, both=False, sharp=38: part_mesh(b, m, sharp, both=both) if b.f else None
def keep(b, ok): q = Bit(); q.v = b.v; I = [i for i in range(len(b.f)) if ok(i)]; q.f, q.uv, q.mat, q.col, q.g = ([getattr(b, k)[i] for i in I] for k in ('f', 'uv', 'mat', 'col', 'g')); return q
Bit.keep = keep
def right(m):
    for k in range(len(m.p)): u = np.array(m.u[k], float); hit = (np.abs(u[:, 0] - 10) < .1) & (m.p[k][:, 0] < 0); u[hit, 0] = 11; m.u[k] = u
def one(m): # the paint joins the rest as kind 20
    if m['paint'].p: p, n, c, u, t = m['paint'].arrays(); m['trim'].add(p, n, c, (20, .24), t)
    right(m['trim']); return {'trim': m['trim']}
def soften(m, least): # large plain sheets: a dark corner would show as a long wedge
    p, n, c, u, t = m.arrays(); hit = u[:, 0] == 20; c = c.copy(); c[hit] = np.where((c[hit] > .93) | (np.abs(n[hit, 1:2]) > .9), c[hit], np.maximum(c[hit], least)); m.c = [c]; m.p, m.n, m.u, m.i = [p], [n], [u], [t]
def lamplit(m): # kind 14: what the lights on the ceiling shine on after dark
    for k in range(len(m.u)): u = np.array(m.u[k], float); u[u[:, 0] == 0, 0] = 14; m.u[k] = u
def inside(d, belt):
    """The cabin: its lining with holes for the windows, a floor, seats and dashboard."""
    sh, s = d['shell'], d['shape']; z1, z0, floor, _ = d['room']; V, T = sh.whole; cab = Set(); gl = [q for q in sh.out if q.mat == 'glass' and q.glow == 0]; k = np.cumsum([0] + [len(q.V) for q in gl]); tree = BVHTree.FromPolygons(np.concatenate([q.V for q in gl]).tolist(), np.concatenate([q.T + a for q, a in zip(gl, k)]).tolist()); E = np.concatenate([q.V[rim(q.T)] for q in gl]); E = E[np.abs(E[:, :, 0]).max(1) > 1e-3]; E = np.concatenate([E[:, 0] * (1 - t) + E[:, 1] * t for t in (0, .33, .67)]); edge = KDTree(len(E)); [edge.insert(Vector(p), i) for i, p in enumerate(E)]; edge.balance() # how far from the rim of a window, less than nothing within
    _, up = cut(V, T, V[:, 1] - floor - .02); V, T = clean(*up); a, _ = cut(V, T, V[:, 2] - z1 - .3); V, T = clean(*a); _, a = cut(V, T, V[:, 2] - z0); V, T = clean(*a); _, a = cut(V, T, np.minimum(np.hypot(V[:, 2] - s.base / 2, V[:, 1] - s.yw), np.hypot(V[:, 2] + s.base / 2, V[:, 1] - s.yw)) - s.ra - .02); V, T = clean(*a); near = np.array([tree.find_nearest(Vector(p))[3] for p in V]); near = np.where(near < .003, -1, 1) * np.array([edge.find(Vector(p))[2] for p in V]); a, _ = cut(V, T, .004 - near); V, T = thin(*clean(*a), 760); N = grad(s, V, 4e-3); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); mix = np.clip((V[:, 1] - belt + .02) / .04, 0, 1)[:, None]; cab['trim'].add(V - N * .030, -N, np.array((.045, .046, .05)) * (1 - mix) + np.array((.26, .26, .26)) * mix, (0, .85), T[:, ::-1], True)
    b = Bit(); w = float(s.plan(np.array([0.]))[0]) - .05; n = d['track'] / 2 - d['wid'] / 2 - .05; h = s.base / 2; q = s.ra + .01; [b.sheet(np.array([[(a, -v, floor), (a, v, floor)], [(c, -v, floor), (c, v, floor)]]), (.03, .03, .032), 0, .95, to=(0, 0, 5)) for a, c, v in ((z1, h + q, w), (min(z1, h + q), h - q, n), (h - q, q - h, w), (q - h, max(z0, -h - q), n), (-h - q, z0, w)) if a > c + .02]; # narrow between the wheels
    b.sheet(np.array([[(z0 + .03, -w, floor), (z0 + .03, w, floor)], [(z0 + .02, -w * .97, belt - .02), (z0 + .02, w * .97, belt - .02)]]), (.03, .03, .032), 0, .95, to=(5, 0, 1)); cab['trim'].bit(b); cab['trim'].bit(d['cabin']); return cab

def mini(d, name):
    """A few cross sections and the windows as dark bands: what is left of a car sixty metres away."""
    sh, s, b, big = d['shell'], d['shape'], Bit(), name in ('van', 'minibus', 'bus'); l1, l0 = (sh.cast(k, .25, .55 if name != 'cross' else .7)[0][2] for k in ('front', 'rear')); T = [.0, .035, .16, .27, .36, .5, .64, .76, .86, .97, 1.0]; L = [l0 + (l1 - l0) * t for t in T]; rows = []
    for l in L:
        q = min(max(l, l0 + .06), l1 - .06); y = sh.cast('top', .02, q)[0]; y = float(y[1]) if y is not None else 1.0; base = 1.12 if big else (1.06 if name == 'cross' else .98); y0 = min(y - .02, base)
        def w(h): c = sh.cast('side', q, h)[0]; return float(c[0]) if c is not None else .6
        a, m = w(.42), w(y0 - .06); r = w(max(y0, y - .10)) if y > y0 + .16 else m * .97; rows.append([(l, a * .97, .22), (l, m, y0), (l, r, y - .07 if y > y0 + .16 else y0 + .004), (l, r * .82, y), (l, 0, y + .012)])
    for e in (1, -1):
        G = np.array([[(p[0], e * p[1], p[2]) for p in r] for r in rows]); b.sheet(G[:, 0:2], (1, 1, 1), 20, .24, away=(0, 0, .5)); high = [r[2][2] - r[1][2] > .1 for r in rows]
        for i in range(len(L) - 1): b.sheet(G[i:i + 2, 1:3], (.02, .025, .028) if high[i] or high[i + 1] else (1, 1, 1), 0 if high[i] or high[i + 1] else 20, .1 if high[i] or high[i + 1] else .24, away=(0, 0, .5))
        for i in range(len(L) - 1): slope = abs(G[i][3][2] - G[i + 1][3][2]) / (L[i + 1] - L[i]) > .33 and (high[i] != high[i + 1]); b.sheet(G[i:i + 2, 2:5], (.02, .025, .028) if slope else (1, 1, 1), 0 if slope else 20, .1 if slope else .24, away=(0, 0, .3))
        for z in (s.base / 2, -s.base / 2): b.box((z, e * (d['track'] / 2 - .01), d['r']), (d['r'] * 1.75, d['wid'] + .04, d['r'] * 1.9), (.022, .022, .024), 0, .85)
        h = .66 if name in ('sedan', 'hatch') else .84; b.box((l1 - .02, e * .62, h), (.05, .26, .09), (.86, .90, .96), 8, .2); b.box((l0 + .02, e * .68, h + .2), (.05, .20, .12), (.42, .012, .012), 9, .2); b.box((l1 - .06, e * .78, h), (.05, .08, .08), (.52, .19, .015), 10, .2); b.box((l0 + .05, e * .80, h + .2), (.05, .07, .10), (.52, .19, .015), 10, .2)
    for r in (rows[0], rows[-1]): b.sheet(np.array([[(q[0], q[1], q[2]) for q in r[:4]], [(q[0], -q[1], q[2]) for q in r[:4]]]), (1, 1, 1), 20, .24, away=(0, 0, .5))
    return b
def make(name):
    t0 = time.time(); nodes = {}; at0 = ((0, 0, 0), None); build, near, far = fleet.ALL[name]; d = build(); sh, m, s = d['shell'], d['meshes'], d['shape']; whole = [(q.V, q.T) for q in sh.out]; big = name in ('van', 'minibus', 'bus')
    finish(sh, m, near, grooves=True, edges=8, plain=True); late, clear = m.pop('late'), m.pop('glass')
    for q, (V, T) in zip(sh.out, whole): q.V, q.T = V, T
    m0 = {k: Mesh() for k in m}; [setattr(m0[k], 'i', list(v.i)) for k, v in m.items()]; cab = inside(d, d['room'][3]); m = one(m); shade(m, ['trim'], .3, .5, 22); big and soften(m['trim'], .84); shade(cab, ['trim'], .35, .5, 12); name in ('bus', 'minibus') and lamplit(cab['trim']); [m['trim'].add(*q.arrays()) for q in (late, cab['trim'])]; nodes[name] = (m, *at0); nodes[name + '-glass'] = ({'glass': clear}, *at0)
    # from afar: the shell, the windows as dark sheets, wheels in one piece with it
    g = Set(); sh.out = [q for q in sh.out if q.mat == 'glass' or len(q.T) > 24]
    for q in sh.out:
        q.skirt = 0; q.dens = .6; q.lift = max(q.lift, -.004)
        if q.mat == 'glass': q.mat, q.col, q.rough, q.dens = 'trim', {0: (.020, .024, .026), 1: (.10, .105, .11), 3: (.16, .008, .010)}[q.glow], .07, .5; q.glow = 0
    finish(sh, g, far, gaps=False, edges=10); b = Bit()
    for z in (s.base / 2, -s.base / 2):
        for e in (1, -1): r, x = d['r'], d['track'] / 2; b.turn([(-d['wid'] / 2, r), (d['wid'] / 2, r), (d['wid'] / 2 + .001, r * .69), (d['wid'] * .47, r * .58), (d['wid'] * .35, 0)], (z, e * x, r), (0, e, 0), BLACK, 12, 0, .7, [(.022, .022, .024), (.022, .022, .024), (.30, .31, .32), (.20, .205, .21) if big else (.085, .086, .09)])
    b.box((0, 0, s.yw + .05), (s.base * .75, float(s.plan(np.array([0.]))[0]) * 1.7, .3), BLACK, 0, .9); g['trim'].bit(b); (fx, fy), (rx, ry) = d['lamps']; S = lambda kind, a, c, w, col, k: sh.stripe(kind, [a, c], w, g['trim'], col, k, .2, .006, step=.12)
    S('front', (fx - .10, fy), (fx + .08, fy), .055 if not big else .08, fleet.ICE, 8); S('front', (fx + .10, fy + .01), (fx + .16, fy + .02), .05, fleet.AMB, 10)
    if big: S('rear', (rx, ry), (rx, ry + .15), .09, fleet.RED, 9); S('rear', (rx, ry - .18), (rx, ry - .08), .09, fleet.AMB, 10)
    else: S('rear', (rx - .10, ry + .02), (rx + .07, ry + .02), .045, fleet.RED, 9); S('rear', (rx - .02, ry - .045), (rx + .07, ry - .04), .03, fleet.AMB, 10)
    g = one(g); shade(g, ['trim'], .3, .5, 14); nodes[name + '-far'] = (g, *at0); q = Set(); q['trim'].bit(mini(d, name)); right(q['trim']); shade(q, ['trim'], .3, .5, 6); nodes[name + '-mini'] = (q, *at0); w = Set(); w['trim'].bit(fleet.wheel(d['r'], d['wid'], name)); shade(w, ['trim'], .5, .1, 10); nodes[name + '-wheel'] = (w, *at0); print('PARTS', name, {k: sum(len(i) for i in v.i) for k, v in m0.items()}, 'cabin', sum(len(i) for i in cab['trim'].i)); print('BUILT', name, round(time.time() - t0, 1), {k: sum(len(i) for q in v[0].values() for i in q.i) for k, v in nodes.items()}); return nodes
part = args[args.index('--part') + 1] if '--part' in args else None; join = args[args.index('--join') + 1] if '--join' in args else None; names = [a for a in args[1:] if a in fleet.ALL] or list(fleet.ALL)
if part: [pickle.dump(make(n), open(os.path.join(part, n + '.pkl'), 'wb')) for n in names]; sys.exit(0)
nodes = {}
for n in names: nodes.update(pickle.load(open(os.path.join(join, n + '.pkl'), 'rb')) if join else make(n))
t = Set(); b = Bit(); b.box((0, 0, 1.530), (.13, .42, .115), (.84, .60, .05), 2, .35, 0, .03); b.box((0, 0, 1.465), (.15, .46, .022), BLACK, 0, .6, 0, .008); b.box((0, 0, 1.450), (.10, .28, .03), BLACK, 0, .6); t['trim'].bit(b)
for e in (1, -1): # the word on both faces of the sign
    U, T = fleet.glyphs('TAKSİ', .078); V = np.stack([U[:, 0] * e, 1.500 + U[:, 1], np.full(len(U), .0665 * e)], 1); g = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])[:, 2].sum(); t['trim'].add(V, np.tile((0, 0, float(e)), (len(V), 1)), (.02, .02, .022), (0, .5), T if g * e > 0 else T[:, ::-1])
nodes['taxi'] = (t, (0, 0, 0), None); path = os.path.join(OUT, 'fleet.glb'); tot = write(path, nodes); print({k.replace('.trim', ''): v for k, v in tot.items()}, os.path.getsize(path) // 1024, 'KB')
