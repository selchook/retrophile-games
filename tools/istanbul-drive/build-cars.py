"""Istanbul Drive's five cars, modelled from code: painted shells cut into panels, glass, lamps, wheels and an interior each.
Original designs made for Ayvago; no maker's car, badge or trade dress.

    blender -b -noaudio --python tools/istanbul-drive/build-cars.py -- public/assets/ayvago/istanbul-drive [car ...]

Writes car-<name>.glb: nodes body, cabin, fine (the cabin's small things, drawn from the driver's seat only), door, doorin, doorfine (the same of the
driver's door), pas, pasin, pasfine (of the passenger's beside them), steer, wheel, dial (where the clocks are drawn), plate0 plate1, far (the whole car in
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
from body.cabin import furnish, CLOTH
from body import garage
from body.door import hang, pillars

args = sys.argv[sys.argv.index('--') + 1:]; OUT = args[0]; bpy.ops.wm.read_factory_settings(use_empty=True)
class Set(dict):
    def __missing__(s, k): s[k] = Mesh(); return s[k]
Mesh.set = staticmethod(Set); Mesh.bit = lambda m, b, both=False: part_mesh(b, m, both=both) if b.f else None
def keep(b, ok):
    q = Bit(); q.v = b.v; I = [i for i in range(len(b.f)) if ok(i)]; q.f = [b.f[i] for i in I]; q.uv = [b.uv[i] for i in I]; q.mat = [b.mat[i] for i in I]; q.col = [b.col[i] for i in I]; q.g = [b.g[i] for i in I]; return q
Bit.keep = keep
def chains(E):
    """Open edges, in order: lists of corners, and whether each closes."""
    nxt = {int(a): int(b) for a, b in E}; heads = set(nxt) - set(nxt.values()); out = []
    while nxt:
        a = heads.pop() if heads else next(iter(nxt)); c = [a]
        while c[-1] in nxt: c.append(nxt.pop(c[-1]))
        out.append((c[:-1], True) if c[0] == c[-1] and len(c) > 3 else (c, False))
    return out
def seals(s, glasses, m, col, sill, belt):
    """Rubber round every window on the inside: it covers where the lining and the sheet metal end."""
    for q in glasses:
        E = rim(q.T); flat = (np.abs(q.V[E[:, 0], 0]) < 6e-4) & (np.abs(q.V[E[:, 1], 0]) < 6e-4)
        for c, closed in chains(E[~flat]):
            P = q.V[c].copy()
            if len(P) < 6: continue
            half = not closed and max(abs(P[0, 0]), abs(P[-1, 0])) < .03
            if half: P[[0, -1], 0] = 0; P = np.concatenate([P, P[-2:0:-1] * (-1, 1, 1)]) # both halves as one ring, so that it runs smoothly over the middle
            ring = closed or half; L = np.concatenate([P, P[:1]]) if ring else P; d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]); u = np.linspace(0, d[-1], max(24, int(d[-1] / .012))); P = np.stack([np.interp(u, d, L[:, k]) for k in range(3)], 1); P = P[:-1] if ring else P
            for _ in range(16): W = P.copy(); W[1:-1] = (P[:-2] + 2 * P[1:-1] + P[2:]) / 4; W[0] = (P[-1] + 2 * P[0] + P[1]) / 4 if ring else P[0]; W[-1] = (P[-2] + 2 * P[-1] + P[0]) / 4 if ring else P[-1]; P = W
            L = np.concatenate([P, P[:1]]) if ring else P; d = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(L, axis=0), axis=1))]); n = max(8, int(d[-1] / .024)); u = np.linspace(0, d[-1], n + 1); P = np.stack([np.interp(u, d, L[:, k]) for k in range(3)], 1); N = grad(s, P, 5e-3); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
            t = np.gradient(P, axis=0)
            if ring: t[0] = t[-1] = P[1] - P[-2]
            o = np.cross(t, N); o /= np.maximum(np.linalg.norm(o, axis=1, keepdims=True), 1e-9)
            if not ring: # the halves meet on the middle line
                for k in (0, -1):
                    if abs(P[k, 0]) < .02: o[k, 0] = 0; N[k, 0] = 0; P[k, 0] = 0
            for prof, look, c2, g2 in ((((-.012, .002), (-.012, .013)), ((-1, 0), (-1, 0)), (.012, .012, .013), (0, .45)), (((-.012, .013), (-.0105, .030), (-.004, .042), (.008, .0475), (.022, .046), (.036, .038), (.042, .033)), ((-1, .05), (-.95, .3), (-.7, .75), (-.1, 1), (.3, .95), (.6, .8), (.7, .7)), col, (CLOTH, .85))): # a dark edge on the glass, then the trim in the colour of the roof
                G = np.stack([P + o * a - N * e for a, e in prof], 1); H = np.stack([o * a - N * b for a, b in look], 1); H /= np.linalg.norm(H, axis=2, keepdims=True); k = len(prof); T = []
                for i in range(n):
                    for j in range(k - 1): a = i * k + j; T += [(a, a + 1, a + k), (a + 1, a + k + 1, a + k)]
                T = np.array(T); V, H = G.reshape(-1, 3), H.reshape(-1, 3); f = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); T = T if (f * H[T[:, 0]]).sum() > 0 else T[:, ::-1]; q = np.clip((V[:, 1:2] - belt - .035) / .05, 0, 1); m.add(V, H, c2 if len(prof) == 2 else sill * (1 - q) + np.asarray(col) * q, g2, T, not half)
def tilt(a): return (math.sin(a / 2), 0, 0, math.cos(a / 2))
def flip(S): # the other way round, left for right
    for m in S.values(): F = np.array([-1, 1, 1]); m.p = [v * F for v in m.p]; m.n = [v * F for v in m.n]; m.i = [t[:, ::-1] for t in m.i]
def right(m): # the right-hand lamps are the mirrored left ones: their indicators get their own number
    for k in range(len(m.p)): u = np.array(m.u[k], float); hit = (np.abs(u[:, 0] - 10) < .1) & (m.p[k][:, 0] < 0); u[hit, 0] = 11; m.u[k] = u

for name in args[1:] or list(garage.ALL):
    t0 = time.time(); d = garage.ALL[name](); d['name'] = name; sh, m = d['shell'], d['meshes']; new = 'pin' in d; pillars(name, sh); finish(sh, m, 24000 if new else {'leylak': 6200, 'kackar': 5600}.get(name, 7200), grooves=new)
    # the dark inside of the shell, seen through the gaps, and the lining of the cabin with holes for the windows
    s = d['shape']; V, T = sh.whole; ra = s.ra; z1, z0 = d['blocks']; hole = lambda V: np.minimum(np.hypot(V[:, 2] - s.base / 2, V[:, 1] - s.yw), np.hypot(V[:, 2] + s.base / 2, V[:, 1] - s.yw)) - ra - .01
    gl = [q for q in sh.out if q.mat == 'glass']
    gv, gf, k = [], [], 0
    for q in gl: gv.append(q.V); gf.append(q.T + k); k += len(q.V)
    tree = BVHTree.FromPolygons(np.concatenate(gv).tolist(), np.concatenate(gf).tolist()); near = np.array([tree.find_nearest(Vector(p))[3] for p in V]); a, _ = cut(V, T, .004 - near); shellV, shellT = clean(*a); cutaway = np.minimum(np.maximum(hole(shellV), .42 - shellV[:, 0]), shellV[:, 1] - sh.low - .012); _, keepit = cut(shellV, shellT, cutaway); uv, ut = clean(*keepit); uv, ut = thin(uv, ut, 900); N = grad(s, uv, 4e-3); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); m['trim'].add(uv - N * .028, N, BLACK, (0, .95), ut, True)
    cab = Set(); kv, kt = clean(*keepit); _, up = cut(kv, kt, kv[:, 1] - d['floor'] - .02); cv, ct = clean(*up); a, _ = cut(cv, ct, cv[:, 2] - z1); cv, ct = clean(*a); _, a = cut(cv, ct, cv[:, 2] - z0); cv, ct = clean(*a); cv, ct = thin(cv, ct, 1500); N = grad(s, cv, 4e-3); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9); lo, hi = map(np.array, d['inside']); belt = s.k['belt']; mix = np.clip((cv[:, 1] - belt + .02) / .04, 0, 1)[:, None]; cab['trim'].add(cv - N * .036, -N, lo * (1 - mix) + hi * mix, (CLOTH, .85), ct[:, ::-1], True)
    b = Bit(); f = d['floor']; wd = float(s.plan(np.array([0.]))[0]) - .06; b.sheet(np.array([[(z1, -wd, f), (z1, wd, f)], [(z0, -wd, f), (z0, wd, f)]]), (.02, .02, .022), 0, .95, to=(0, 0, 5)); b.sheet(np.array([[(z1 - .05, -wd, f), (z1 - .05, wd, f)], [(z1 - .02, -wd, belt - .05), (z1 - .02, wd, belt - .05)]]), (.02, .02, .022), 0, .95, to=(-5, 0, f + .3)); b.sheet(np.array([[(z0 + .04, -wd, f), (z0 + .04, wd, f)], [(z0 + .02, -wd, belt - .03), (z0 + .02, wd, belt - .03)]]), (.02, .02, .022), 0, .95, to=(5, 0, f + .3)); cab['trim'].bit(b); cab['trim'].bit(d['cabin']); furnish(d, cab); right(m['trim']); seals(s, gl, cab['trim'], hi * .92, np.array(d['room']['door'][0][0]), belt)
    if 'spare' in d: # the spare wheel on the back door
        l, w, h = d['spare']; W = d['wheel'](); Q = Bit(); Q.f, Q.uv, Q.mat, Q.col, Q.g = W.f, W.uv, W.mat, W.col, W.g; Q.v = [(w + (-v[1]) * -1 * 1.0, -(l - v[0] * 1.0), h + v[2]) for v in W.v]; part_mesh(Q, m['trim'])
    steer = Set(); w, (l, wx, h), a = d['steer']; steer['trim'].bit(w); wheel = Set(); W = d['wheel'](); W.v = [(x - d.get('tuck', 0), y, z) for x, y, z in W.v]; wheel['trim'].bit(W); print(name, 'meshed', round(time.time() - t0, 1))
    shade(m, ['paint', 'trim'], .25, .5, 28); shade(cab, [n for n in ('trim', 'paint', 'fine') if n in cab], .35, .5, 20); fine = Set(); fine['trim'] = cab.pop('fine'); shade(wheel, ['trim'], .4, .12, 20); door, hinge = hang(name, d, sh, m, cab, fine, Set); print(name, 'hinge', hinge)
    for q in (m, cab, fine): flip(q)
    pas, _ = hang(name, d, sh, m, cab, fine, Set) # the passenger's door: the same cut on the car seen in a mirror
    for q in (m, cab, fine, *pas.values()): flip(q)
    def quad(at, wd, hg, back, lean=0.0): # a plate or the clocks: uv 0..1
        q = Set(); l, x, y = at; c, sn = math.cos(lean), math.sin(lean); e = -1 if back else 1; P = [(x + sx * wd / 2, y + sy * hg / 2 * c, l + sy * hg / 2 * sn) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; uvs = [(1, 1), (0, 1), (0, 0), (1, 0)] if back else [(0, 1), (1, 1), (1, 0), (0, 0)]; q['card'].add(P, [(0, 0, e)] * 4, (1, 1, 1), uvs, [(0, 2, 1), (0, 3, 2)] if back else [(0, 1, 2), (0, 2, 3)]); return q
    if 'ph' in d: d['plate'] = ((sh.cast('rear', 0, d['ph'][0])[0][2] - .010 + d.get('pin', (0, 0))[0], d['ph'][0]), (sh.cast('front', 0, d['ph'][1])[0][2] + .012 - d.get('pin', (0, 0))[1] * 0, d['ph'][1]))
    (rl, rh), (fl, fh) = d['plate']; dl, dw, dh, dW, dH, dt = d['dial']
    # the car from afar: every piece again, much coarser, in one mesh a material
    far = Set(); sv = [(q.V, q.T) for q in sh.out]; keepo = [(q.dens, q.skirt) for q in sh.out]
    sh2 = type('S', (), {})(); sh2.f = s; sh2.V, sh2.T = sh.V, sh.T; sh2.out = [q for q in sh.out if q.mat != 'trim' or q.glow or len(q.T) > 700]
    for q in sh2.out: q.skirt = 0; q.dens = .5 if not q.glow else 1.2
    finish(sh2, far, 850, gaps=False, edges=9); b = Bit()
    for zz in (s.base / 2, -s.base / 2):
        for e in (1, -1): b.turn([(-.12, d['r']), (.12, d['r']), (.121, d['r'] * .64), (.10, d['r'] * .6), (.10, 0)], (zz, e * d['track'] / 2, d['r']), (0, e, 0), BLACK, 12, 0, .6, [(.02, .02, .021)] * 2 + [(.2, .2, .21)] * 2)
    b.box((0, 0, .32), (s.base * .7, 1.2, .2), BLACK, 0, .9); far['trim'].bit(b); right(far['trim']); shade(far, ['paint', 'trim'], .3, .5, 16)
    nodes = {'body': (m, (0, 0, 0), None), 'cabin': (cab, (0, 0, 0), None), 'fine': (fine, (0, 0, 0), None), 'door': (door['door'], (0, 0, 0), None), 'doorin': (door['doorin'], (0, 0, 0), None), 'doorfine': (door['doorfine'], (0, 0, 0), None), 'pas': (pas['door'], (0, 0, 0), None), 'pasin': (pas['doorin'], (0, 0, 0), None), 'pasfine': (pas['doorfine'], (0, 0, 0), None), 'steer': (steer, (wx, h, l), tilt(a)), 'wheel': (wheel, (0, 0, 0), None), 'dial': (quad((dl, dw, dh), dW, dH, True, dt), (0, 0, 0), None), 'plate0': (quad((rl, d.get('platew', 0), rh), .50, .11, True), (0, 0, 0), None), 'plate1': (quad((fl, 0, fh), .50, .11, False), (0, 0, 0), None), 'far': (far, (0, 0, 0), None)}
    path = os.path.join(OUT, f'car-{name}.glb'); print(name, write(path, nodes), os.path.getsize(path) // 1024, 'KB', round(time.time() - t0, 1), 's')
