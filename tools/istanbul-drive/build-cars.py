"""Istanbul Drive's five cars, modelled from code: painted shells cut into panels, glass, lamps, wheels and an interior each.
Original designs made for Ayvago; no maker's car, badge or trade dress.

    blender -b -noaudio --python tools/istanbul-drive/build-cars.py -- public/assets/ayvago/istanbul-drive [car ...]

Writes car-<name>.glb: nodes body, cabin, steer, wheel, dial (where the clocks are drawn), plate0 plate1, far (the whole car in
one piece for a distance); y up, z ahead, x to the driver's left, the origin on the ground between the axles. Materials:
paint (its colour comes from the game), trim (colours in the corners as gamma 2.2; uv.x what glows, uv.y how rough), glass.
"""
import math, os, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'purple-sector')]
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from body.fields import cut, clean, grad, thin, rim, pull
from body.shell import Mesh, finish, shade, write, part_mesh, BLACK
from body.bits import Bit
from body import designs

args = sys.argv[sys.argv.index('--') + 1:]; OUT = args[0]; bpy.ops.wm.read_factory_settings(use_empty=True)
class Set(dict):
    def __missing__(s, k): s[k] = Mesh(); return s[k]
Mesh.set = staticmethod(Set); Mesh.bit = lambda m, b, both=False: part_mesh(b, m, both=both) if b.f else None
def keep(b, ok):
    q = Bit(); q.v = b.v; I = [i for i in range(len(b.f)) if ok(i)]; q.f = [b.f[i] for i in I]; q.uv = [b.uv[i] for i in I]; q.mat = [b.mat[i] for i in I]; q.col = [b.col[i] for i in I]; q.g = [b.g[i] for i in I]; return q
Bit.keep = keep
def tilt(a): return (math.sin(a / 2), 0, 0, math.cos(a / 2))
def right(m): # the right-hand lamps are the mirrored left ones: their indicators get their own number
    for k in range(len(m.p)): u = np.array(m.u[k], float); hit = (np.abs(u[:, 0] - 10) < .1) & (m.p[k][:, 0] < 0); u[hit, 0] = 11; m.u[k] = u

for name in args[1:] or list(designs.ALL):
    t0 = time.time(); d = designs.ALL[name](); sh, m = d['shell'], d['meshes']; half = {'leylak': 6200, 'kackar': 5600}.get(name, 7200); finish(sh, m, half)
    # the dark inside of the shell, seen through the gaps, and the lining of the cabin with holes for the windows
    s = d['shape']; V, T = sh.whole; ra = s.ra; z1, z0 = d['blocks']; hole = lambda V: np.minimum(np.hypot(V[:, 2] - s.base / 2, V[:, 1] - s.yw), np.hypot(V[:, 2] + s.base / 2, V[:, 1] - s.yw)) - ra - .01
    gl = [q for q in sh.out if q.mat == 'glass']
    gv, gf, k = [], [], 0
    for q in gl: gv.append(q.V); gf.append(q.T + k); k += len(q.V)
    tree = BVHTree.FromPolygons(np.concatenate(gv).tolist(), np.concatenate(gf).tolist()); near = np.array([tree.find_nearest(Vector(p))[3] for p in V]); a, _ = cut(V, T, .004 - near); shellV, shellT = clean(*a); cutaway = np.minimum(np.maximum(hole(shellV), .42 - shellV[:, 0]), shellV[:, 1] - sh.low - .012); _, keepit = cut(shellV, shellT, cutaway); uv, ut = clean(*keepit); uv, ut = thin(uv, ut, 900); N = grad(s, uv, 4e-3); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); m['trim'].add(uv - N * .028, N, BLACK, (0, .95), ut, True)
    cab = Set(); kv, kt = clean(*keepit); _, up = cut(kv, kt, kv[:, 1] - d['floor'] - .02); cv, ct = clean(*up); a, _ = cut(cv, ct, cv[:, 2] - z1); cv, ct = clean(*a); _, a = cut(cv, ct, cv[:, 2] - z0); cv, ct = clean(*a); cv, ct = thin(cv, ct, 1500); N = grad(s, cv, 4e-3); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); lo, hi = map(np.array, d['inside']); belt = s.k['belt']; mix = np.clip((cv[:, 1] - belt + .02) / .04, 0, 1)[:, None]; cab['trim'].add(cv - N * .036, -N, lo * (1 - mix) + hi * mix, (0, .85), ct[:, ::-1], True)
    b = Bit(); f = d['floor']; wd = float(s.plan(np.array([0.]))[0]) - .06; b.sheet(np.array([[(z1, -wd, f), (z1, wd, f)], [(z0, -wd, f), (z0, wd, f)]]), (.02, .02, .022), 0, .95, to=(0, 0, 5)); b.sheet(np.array([[(z1 - .05, -wd, f), (z1 - .05, wd, f)], [(z1 - .02, -wd, belt - .05), (z1 - .02, wd, belt - .05)]]), (.02, .02, .022), 0, .95, to=(-5, 0, f + .3)); b.sheet(np.array([[(z0 + .04, -wd, f), (z0 + .04, wd, f)], [(z0 + .02, -wd, belt - .03), (z0 + .02, wd, belt - .03)]]), (.02, .02, .022), 0, .95, to=(5, 0, f + .3)); cab['trim'].bit(b); cab['trim'].bit(d['cabin']); right(m['trim'])
    if 'spare' in d: # the spare wheel on the back door
        l, w, h = d['spare']; W = d['wheel'](); Q = Bit(); Q.f, Q.uv, Q.mat, Q.col, Q.g = W.f, W.uv, W.mat, W.col, W.g; Q.v = [(w + (-v[1]) * -1 * 1.0, -(l - v[0] * 1.0), h + v[2]) for v in W.v]; part_mesh(Q, m['trim'])
    steer = Set(); w, (l, wx, h), a = d['steer']; steer['trim'].bit(w); wheel = Set(); wheel['trim'].bit(d['wheel']()); print(name, 'meshed', round(time.time() - t0, 1))
    shade(m, ['paint', 'trim'], .25, .5, 28); shade(cab, ['trim'], .35, .5, 20); shade(wheel, ['trim'], .4, .12, 20)
    def quad(at, wd, hg, back, lean=0.0): # a plate or the clocks: uv 0..1
        q = Set(); l, x, y = at; c, sn = math.cos(lean), math.sin(lean); e = -1 if back else 1; P = [(x + sx * wd / 2, y + sy * hg / 2 * c, l + sy * hg / 2 * sn) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; uvs = [(1, 1), (0, 1), (0, 0), (1, 0)] if back else [(0, 1), (1, 1), (1, 0), (0, 0)]; q['card'].add(P, [(0, 0, e)] * 4, (1, 1, 1), uvs, [(0, 2, 1), (0, 3, 2)] if back else [(0, 1, 2), (0, 2, 3)]); return q
    if 'ph' in d: d['plate'] = ((sh.cast('rear', 0, d['ph'][0])[0][2] - .010, d['ph'][0]), (sh.cast('front', 0, d['ph'][1])[0][2] + .012, d['ph'][1]))
    (rl, rh), (fl, fh) = d['plate']; dl, dw, dh, dW, dH, dt = d['dial']
    # the car from afar: every piece again, much coarser, in one mesh a material
    far = Set(); sv = [(q.V, q.T) for q in sh.out]; keepo = [(q.dens, q.skirt) for q in sh.out]
    sh2 = type('S', (), {})(); sh2.f = s; sh2.V, sh2.T = sh.V, sh.T; sh2.out = [q for q in sh.out if q.mat != 'trim' or q.glow or len(q.T) > 700]
    for q in sh2.out: q.skirt = 0; q.dens = .5 if not q.glow else 1.2
    finish(sh2, far, 850, gaps=False); b = Bit()
    for zz in (s.base / 2, -s.base / 2):
        for e in (1, -1): b.turn([(-.12, d['r']), (.12, d['r']), (.121, d['r'] * .64), (.10, d['r'] * .6), (.10, 0)], (zz, e * d['track'] / 2, d['r']), (0, e, 0), BLACK, 12, 0, .6, [(.02, .02, .021)] * 2 + [(.2, .2, .21)] * 2)
    b.box((0, 0, .32), (s.base * .7, 1.2, .2), BLACK, 0, .9); far['trim'].bit(b); right(far['trim']); shade(far, ['paint', 'trim'], .3, .5, 16)
    nodes = {'body': (m, (0, 0, 0), None), 'cabin': (cab, (0, 0, 0), None), 'steer': (steer, (wx, h, l), tilt(a)), 'wheel': (wheel, (0, 0, 0), None), 'dial': (quad((dl, dw, dh), dW, dH, True, dt), (0, 0, 0), None), 'plate0': (quad((rl, 0, rh), .50, .11, True), (0, 0, 0), None), 'plate1': (quad((fl, 0, fh), .50, .11, False), (0, 0, 0), None), 'far': (far, (0, 0, 0), None)}
    path = os.path.join(OUT, f'car-{name}.glb'); print(name, write(path, nodes), os.path.getsize(path) // 1024, 'KB', round(time.time() - t0, 1), 's')
