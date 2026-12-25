"""Istanbul Drive's traffic: six plain vehicles, a near and a far shape of each, and a wheel; all original.

    blender -b -noaudio --python tools/istanbul-drive/build-fleet.py -- public/assets/ayvago/istanbul-drive

Writes fleet.glb: nodes <name>, <name>-far, <name>-mini (for the end of the street), <name>-wheel and taxi (the sign on a taxi's roof). One material: corner colours
as gamma 2.2; uv.x what glows, 20 = the paint, coloured per car; uv.y how rough, 0 ... 250.
"""
import math, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'purple-sector')]
import bpy
import numpy as np
from body.shell import Mesh, finish, shade, write, part_mesh, BLACK
from body.bits import Bit
from body import fleet

args = sys.argv[sys.argv.index('--') + 1:]; OUT = args[0]; bpy.ops.wm.read_factory_settings(use_empty=True)
class Set(dict):
    def __missing__(s, k): s[k] = Mesh(); return s[k]
Mesh.set = staticmethod(Set); Mesh.bit = lambda m, b, both=False: part_mesh(b, m, both=both) if b.f else None
def keep(b, ok): q = Bit(); q.v = b.v; I = [i for i in range(len(b.f)) if ok(i)]; q.f, q.uv, q.mat, q.col, q.g = ([getattr(b, k)[i] for i in I] for k in ('f', 'uv', 'mat', 'col', 'g')); return q
Bit.keep = keep
def right(m):
    for k in range(len(m.p)): u = np.array(m.u[k], float); hit = (np.abs(u[:, 0] - 10) < .1) & (m.p[k][:, 0] < 0); u[hit, 0] = 11; m.u[k] = u
def one(m): # the paint joins the rest as kind 20
    if m['paint'].p: p, n, c, u, t = m['paint'].arrays(); m['trim'].add(p, n, c, (20, .24), t)
    right(m['trim']); return {'trim': m['trim']}
def raw(sh, m): return sum(len(t) for t in m['trim'].i)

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
        h = .66 if name in ('sedan', 'hatch') else .84; b.box((l1 - .02, e * .62, h), (.05, .26, .09), (.86, .90, .96), 8, .2); b.box((l0 + .02, e * .68, h + .2), (.05, .20, .12), (.42, .012, .012), 9, .2)
    for r in (rows[0], rows[-1]): b.sheet(np.array([[(q[0], q[1], q[2]) for q in r[:4]], [(q[0], -q[1], q[2]) for q in r[:4]]]), (1, 1, 1), 20, .24, away=(0, 0, .5))
    return b
nodes = {}; at0 = ((0, 0, 0), None)
for name in args[1:] or fleet.ALL:
    t0 = time.time(); make, near, far = fleet.ALL[name]; fleet.K[0] = .62; d = make(); sh, m = d['shell'], d['meshes']; finish(sh, m, near, edges=12); late = m.pop('late'); m = one(m); shade(m, ['trim'], .3, .5, 22); a = late.arrays(); m['trim'].add(*a); nodes[name] = (m, *at0)
    # from afar: the shell and its windows alone, wheels in one piece with it
    fleet.K[0] = 2.6; d = make(); sh = d['shell']; sh.out = [q for q in sh.out if len(q.T) > 14]; g = Set()
    for q in sh.out: q.skirt = 0; q.dens = min(q.dens, .7)
    finish(sh, g, far, gaps=False); s = d['shape']; b = Bit()
    for z in (s.base / 2, -s.base / 2):
        for e in (1, -1): r, x = d['r'], d['track'] / 2; b.turn([(-d['wid'] / 2, r), (d['wid'] / 2, r), (d['wid'] / 2 + .001, r * .66), (d['wid'] * .35, 0)], (z, e * x, r), (0, e, 0), BLACK, 10, 0, .7, [(.022, .022, .024), (.022, .022, .024), (.2, .2, .21)])
    b.box((0, 0, s.yw + .05), (s.base * .75, float(s.plan(np.array([0.]))[0]) * 1.7, .3), BLACK, 0, .9); z1, z0 = (sh.cast(k, .5, .75 if name != 'cross' else .84)[0][2] for k in ('front', 'rear')); h = .66 if name in ('sedan', 'hatch') else .84; hr = {'sedan': .85, 'hatch': .92, 'cross': .97}.get(name, 1.1); x = .72 if name != 'bus' else 1.0
    for e in (1, -1): f = sh.cast('front', x * .88, h)[0]; k = sh.cast('rear', x * .98, hr)[0]; b.box((f[2] + .01, e * x * .88, h), (.03, .22, .07), (.86, .90, .96), 8, .2); b.box((k[2] - .01, e * x * .98, hr), (.03, .16, .10), (.42, .012, .012), 9, .2)
    g['trim'].bit(b); g = one(g); shade(g, ['trim'], .3, .5, 14); nodes[name + '-far'] = (g, *at0); q = Set(); q['trim'].bit(mini(d, name)); shade(q, ['trim'], .3, .5, 6); nodes[name + '-mini'] = (q, *at0); w = Set(); w['trim'].bit(fleet.wheel(d['r'], d['wid'], name)); shade(w, ['trim'], .5, .1, 10); nodes[name + '-wheel'] = (w, *at0); print(name, round(time.time() - t0, 1))
t = Set(); b = Bit(); b.box((0, 0, 1.515), (.15, .44, .13), (.80, .56, .04), 2, .35, 0, .03); b.box((0, 0, 1.45), (.12, .30, .03), BLACK, 0, .6); t['trim'].bit(b); nodes['taxi'] = (t, *at0)
path = os.path.join(OUT, 'fleet.glb'); tot = write(path, nodes); print({k.replace('.trim', ''): v for k, v in tot.items()}, os.path.getsize(path) // 1024, 'KB')
