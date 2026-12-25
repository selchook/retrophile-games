"""Istanbul Drive's venues (venue/rooms.py): the light in each is worked out here, corner by corner, and all of it packed.

    blender -b -noaudio --python tools/istanbul-drive/build-venues.py -- <a folder to work in> [kafe lokanta ...]      once for each, side by side
    python tools/istanbul-drive/venue/names.py <the same folder> <folder of @fontsource packages>      the names over the doors (fontTools)
    blender -b -noaudio --python tools/istanbul-drive/build-venues.py -- <the same folder> pack public/assets/ayvago/istanbul-drive

venues.bin (deflated; every column of numbers as steps from one to the next, low bytes before high ones): the length of a line of JSON, that line, then the corners of every piece (each piece stored once, however often
it stands somewhere), then two bytes of light for each corner of each part as it stands: how much of the day comes in, how much of
the lamps. games/istanbul-drive/venuekit.ts reads it.
"""
import json, math, os, sys, time, zlib
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE]; sys.dont_write_bytecode = True
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from venue import rooms
from venue.kit import finish, ry
ARGS = sys.argv[sys.argv.index('--') + 1:]; WORK = ARGS[0]; PARTS = ('front', 'core', 'mid', 'fine', 'terrace', 'tfine'); RAYS = 44

def dirs(n): i = np.arange(n) + .5; r, t = np.sqrt(i / n), math.pi * (1 + 5 ** .5) * i; return np.stack([r * np.cos(t), r * np.sin(t), np.sqrt(1 - i / n)], 1) # as many as the surface weighs them
def light(P, N, T, rho, lamps, w):
    """Day and lamps at every corner, three times thrown back."""
    tri = P[T]; mid = tri.mean(1); sm = np.zeros_like(P); cn = np.zeros(len(P)); [np.add.at(sm, T[:, k], mid) for k in range(3)]; np.add.at(cn, T.reshape(-1), 1); d = sm / np.maximum(cn, 1)[:, None] - P; d -= N * np.minimum(np.einsum('ij,ij->i', d, N), 0)[:, None]; l = np.linalg.norm(d, axis=1, keepdims=True); S = P + d * np.minimum(.12, .025 / np.maximum(l, 1e-6)) + N * .004
    more = np.array([[-w - 6, 4.5, 0], [w + 6, 4.5, 0], [w + 6, 16, 0], [-w - 6, 16, 0], [-14, -.45, .3], [14, -.45, .3], [14, -.45, 16], [-14, -.45, 16]]); V = np.concatenate([P, more]); n = len(P); F = np.concatenate([T, [[n, n + 1, n + 2], [n, n + 2, n + 3], [n + 4, n + 5, n + 6], [n + 4, n + 6, n + 7]]]); tree = BVHTree.FromPolygons(V.tolist(), F.tolist())
    a = np.where(np.abs(N[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]]); X = np.cross(a, N); X /= np.maximum(np.linalg.norm(X, axis=1, keepdims=True), 1e-9); Y = np.cross(N, X); D = dirs(RAYS); hit = np.full((n, RAYS), -1); day = np.zeros(n); cast = tree.ray_cast
    for i in range(n):
        W = D[:, :1] * X[i] + D[:, 1:2] * Y[i] + D[:, 2:] * N[i]; o = Vector(S[i]); e = 0.0
        for k in range(RAYS):
            j = cast(o, Vector(W[k]), 30.0)[2]
            if j is None: e += 1.0 if W[k][1] > 0 else .45
            else: hit[i, k] = j
        day[i] = e / RAYS
    lamp = np.zeros(n)
    for x, y, z, p, r, _ in lamps:
        L = np.array([x, y, z]); v = L - S; q = (v * v).sum(1); d = np.sqrt(q); u = v / np.maximum(d, 1e-6)[:, None]; c = np.einsum('ij,ij->i', u, N); g = p * c / (q + .12)
        if abs(r - .03) < 1e-6: g *= .18 + 1.5 * np.maximum(u[:, 1], 0) ** 1.6                 # a spot shines down
        for i in np.nonzero((c > 0) & (g > .004))[0]:
            if cast(Vector(S[i]), Vector(u[i]), max(d[i] - r - .05, .001))[0] is None: lamp[i] += g[i]
    big = np.concatenate([T, np.zeros((4, 3), int)]); out = []; ground = hit >= len(T)
    for e in (day, lamp):
        t = e.copy()
        for _ in range(4): face = (t[big] * rho[big]).mean(1); back = np.where(hit >= 0, face[np.maximum(hit, 0)], 0); back[ground] = .25 if e is day else 0; t = e + back.mean(1)
        out.append(t)
    return out
def make(name):
    t0 = time.time(); p = rooms.ALL[name](); done, pieces, index = {}, [], {}; parts = {}; V = []
    for part in PARTS:
        L = []
        for m, x, y, z, yaw, k, leaf in p.parts[part]:
            if id(m) not in index: q = finish(m); index[id(m)] = len(pieces); pieces.append(q)
            L.append((index[id(m)], round(x, 4), round(y, 4), round(z, 4), round(yaw, 5), round(k, 3), leaf)); q = pieces[index[id(m)]]; R = ry(yaw); V.append((part, q['p'] * k @ R.T + [x, y, z], q['n'] @ R.T, q['i'], q['c'], q['s']))
        parts[part] = L
    P, N = np.concatenate([v[1] for v in V]), np.concatenate([v[2] for v in V]); at = np.cumsum([0] + [len(v[1]) for v in V]); T = np.concatenate([v[3] + a for v, a in zip(V, at)]); col = np.concatenate([v[4] for v in V]).mean(1); rho = np.clip(col * .75, .05, .72)
    day, lamp = light(P, N, T, rho, p.lamps, p.w / 2); bake = {}; count = {}
    for part in PARTS: i = np.concatenate([np.arange(a, a + len(v[1])) for v, a in zip(V, at) if v[0] == part] or [np.zeros(0, int)]); bake[part] = np.stack([np.sqrt(np.clip(day[i], 0, 1)) * 255, np.sqrt(np.clip(lamp[i] / 4, 0, 1)) * 255], 1).round().astype(np.uint8); count[part] = (len(i), sum(len(v[3]) for v in V if v[0] == part))
    info = dict(name=name, w=p.w, d=p.d, t=p.t, gap=p.gap, step=p.step, door=p.door, sign=p.sign, blade=p.blade, parts=parts, panes=p.panes, seats=p.seats, staff=p.staff, solid=[[int(q[0]), *[round(float(v), 3) for v in q[1:]]] for q in p.solid], out=[[round(float(v), 2) for v in l[:4]] for l in p.lamps if l[5]])
    np.savez(f'{WORK}/{name}.npz', info=json.dumps(info, default=float), n=len(pieces), **{f'{k}{i}': q[k] for i, q in enumerate(pieces) for k in ('p', 'n', 'uv', 'c', 'slot', 's', 'glow', 'i')}, **{f'bake_{k}': v for k, v in bake.items()})
    print('venue', name, {k: v for k, v in count.items()}, 'pieces', len(pieces), 'corners', sum(len(q['p']) for q in pieces), 'lamps', len(p.lamps), 'day', np.percentile(day, [10, 50, 90]).round(2), 'lamp', np.percentile(lamp, [10, 50, 90, 99]).round(2), f'{time.time() - t0:.0f} s', flush=True)
def pack(out):
    seen, order, houses, bakes = {}, [], [], []
    for name in rooms.ALL:
        z = np.load(f'{WORK}/{name}.npz', allow_pickle=False); info = json.loads(str(z['info'])); mine = []
        for i in range(int(z['n'])):
            q = {k: z[f'{k}{i}'] for k in ('p', 'n', 'uv', 'c', 'slot', 's', 'glow', 'i')}; key = (len(q['p']), len(q['i']), np.round(q['p'], 4).tobytes(), np.round(q['c'], 3).tobytes())
            if key not in seen: seen[key] = len(order); order.append(q)
            mine.append(seen[key])
        info['parts'] = {k: [[mine[a[0]], *a[1:]] for a in L] for k, L in info['parts'].items()}; houses.append(info); bakes += [z[f'bake_{k}'] for k in info['parts']]
    from venue import names; glyphs, letters, marks = names.build(f'{WORK}/letters.json'); nv = [len(q['p']) for q in order]; ni = [len(q['i']) * 3 for q in order]; P, N, U, C, E, I = [], [], [], [], [], []
    for q in order: # a piece's places on the sheets start near nought
        u = q['uv'] - np.floor(q['uv'].min(0)); P.append(np.round(q['p'] * 1000)); N.append(np.round(q['n'] * 127)); U.append(np.round(u * 256)); C.append(np.round(np.clip(q['c'], 0, 1) ** (1 / 2.2) * 255)); E.append(np.stack([q['slot'], q['s'], q['glow']], 1)); I.append(q['i'].reshape(-1))
    P, U, I = np.concatenate(P), np.concatenate(U), np.concatenate(I); assert abs(P).max() < 32768 and U.max() < 32768 and I.max() < 65536, (abs(P).max(), U.max(), I.max())
    def wide(a, k): a = np.asarray(a).astype(np.int64).reshape(-1, k).T.reshape(-1); d = np.diff(a, prepend=0) & 65535; return np.concatenate([d & 255, d >> 8]).astype('u1') # columns, each number less the one before, low bytes then high ones
    def slim(a, k): a = np.asarray(a).astype(np.int64).reshape(-1, k).T.reshape(-1); return (np.diff(a, prepend=0) & 255).astype('u1')
    body = [wide(P, 3), wide(U, 2), wide(I, 1), slim(np.concatenate(N), 3), slim(np.concatenate(C), 3), slim(np.concatenate(E), 3), slim(np.concatenate(bakes), 2), wide(glyphs[0], 3), wide(glyphs[1], 1), slim(glyphs[2], 3)]; head = json.dumps(dict(nv=nv, ni=ni, houses=houses, letters=letters, marks=marks), separators=(',', ':'), default=float).encode(); raw = len(head).to_bytes(4, 'little') + head + b''.join(b.tobytes() for b in body)
    z = zlib.compress(raw, 9); open(f'{out}/venues.bin', 'wb').write(z); print(f'pieces {len(order)}, corners {sum(nv)}, triangles {sum(ni) // 3}, {len(raw) / 1e6:.2f} MB, deflated {len(z) / 1e6:.2f} MB')
if len(ARGS) > 2 and ARGS[1] == 'pack': pack(ARGS[2])
else: [make(n) for n in ARGS[1:] or rooms.ALL]
