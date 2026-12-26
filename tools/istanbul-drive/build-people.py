"""Istanbul Drive's people: the two one plays and ten of the pavements, dressed over the CC0 body of MakeHuman (body/human.py) with clothes,
hair, eyes and skins of MakeHuman's CC0 asset packs (body/closet.py) and a few things of our own (body/people.py, crowd.py, wear.py).

    blender -b -noaudio --python tools/istanbul-drive/build-people.py -- [--heroes] <clone of makehumancommunity/mpfb2> <folder with the
        unpacked asset packs: system, shirts01, suits01, pants01, dress01, skirts01, shoes01, hair01> <out: public/assets/ayvago/istanbul-drive>

Each figure is dressed at some 40 000 faces, then thinned to three steps (NAME, NAME-mid, NAME-far); what the thin mesh loses, and what the
clothes' own pictures show, is painted into a tile of two pictures. Writes
  people.glb      POSITION, NORMAL, TEXCOORD_0 (tile), JOINTS_0 / WEIGHTS_0 (the bones of human.py), COLOR_0.r = what tints a part (wear.py) * 32
  people.webp     colour as a multiplier of the tint, times the shade in the folds: the root of a half of it; alpha: where hair ends
  people-n.webp   normal x and y, how rough
  games/istanbul-drive/figures.ts   where the joints are, for gait.ts

--heroes: the player's two figures instead: finer, each in files of its own (hero-NAME.glb, .webp, -n.webp), with thirty more
bones for the joints of the fingers; games/istanbul-drive/heroes.ts gets their joints. Their gloves: build-gloves.py.
"""
import json, math, os, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE, os.path.join(HERE, '..', 'purple-sector')]; sys.dont_write_bytecode = True
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from body.human import Base, BONES
from body.people import ALL, HEROES, Closet
from body.wear import normals, smooth

ARGS = sys.argv[sys.argv.index('--') + 1:]; TILE, COLS = 512, 5; STEPS = (('', 5000), ('-mid', 1300), ('-far', 340))
# how much of the triangles a part gets for its size, and at least how many
FINE = dict(face=(5, 560), eyes=(3, 52), shoes=(1.5, 230), bun=(1.5, 90), core=(.3, 60), eyeL=(3, 26), eyeR=(3, 26), hands=(4.5, 380), hair=(1.9, 200), shoeL=(1.6, 150), soleL=(.7, 60), collar=(5, 250), jcollar=(4, 210), lapelL=(1.4, 30), lapelR=(1.4, 30), tash=(2, 24), button=(1, 6), scarf=(1.3, 110), knot=(2, 16), bag=(.9, 60), pack=(.5, 70), pocket=(.5, 40), belt=(1, 48))

def tris(f): return np.array([t for q in f for t in ([q] if len(q) == 3 else [[q[0], q[1], q[2]], [q[0], q[2], q[3]]])], int)
def tree(v, t): return BVHTree.FromPolygons(v.tolist(), t.tolist())
def dirs(n): i = np.arange(n) + .5; p, t = np.arccos(1 - i / n * .97), np.pi * (1 + 5 ** .5) * i; return np.stack([np.sin(p) * np.cos(t), np.sin(p) * np.sin(t), np.cos(p)], 1) # over a half ball
def basis(n): a = np.where(np.abs(n[:, 1:2]) < .9, [[0, 1., 0]], [[1., 0, 0]]); x = np.cross(a, n); x /= np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-9); return x, np.cross(n, x)
def seen(bvh, p, n, rays, reach):
    """How much of the sky a point sees within reach: 0 ... 1."""
    x, y = basis(n); D = dirs(rays); out = np.zeros(len(p))
    for i in range(len(p)):
        o = Vector(p[i] + n[i] * .0015); W = D[:, :1] * x[i] + D[:, 1:2] * y[i] + D[:, 2:] * n[i]; out[i] = sum(bvh.ray_cast(o, Vector(w), reach)[0] is None for w in W) / rays
    return out
def mesh(v, t, uv=None):
    m = bpy.data.meshes.new('m'); m.from_pydata(v.tolist(), [], t.tolist())
    if uv is not None: [m.uv_layers.new(name=f'uv{i}').data.foreach_set('uv', uv[..., i:i + 2].reshape(-1)) for i in range(0, uv.shape[-1], 2)]
    m.update(); return m
def thin(v, t, want, w, uv=None, edge=None):
    """Quadric collapse down to so many triangles; the bones' weights slide along the edges with it."""
    m = mesh(v, t, uv); o = bpy.data.objects.new('o', m); bpy.context.scene.collection.objects.link(o); used = np.nonzero(w.max(0) > .003)[0]
    for k in used:
        g = o.vertex_groups.new(name=str(k)); i = np.nonzero(w[:, k] > .003)[0]; q = np.round(w[i, k] * 100).astype(int)
        for x in np.unique(q): g.add(i[q == x].tolist(), x / 100, 'REPLACE')
    if len(t) > want: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = want / len(t); d.use_collapse_triangulate = True
    if len(t) > want and edge is not None and edge.any(): g = o.vertex_groups.new(name='free'); g.add(np.nonzero(~edge)[0].tolist(), 1., 'REPLACE'); g.add(np.nonzero(edge)[0].tolist(), .5, 'REPLACE'); d.vertex_group = 'free'; d.vertex_group_factor = .01 # hems stay even
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); V = np.zeros(len(m.vertices) * 3); m.vertices.foreach_get('co', V); m.calc_loop_triangles(); T = np.zeros(len(m.loop_triangles) * 3, int); m.loop_triangles.foreach_get('vertices', T); L = np.zeros(len(m.loop_triangles) * 3, int); m.loop_triangles.foreach_get('loops', L); U = None; W = np.zeros((len(m.vertices), w.shape[1]))
    for x in m.vertices:
        for g in x.groups:
            if g.group < len(used): W[x.index, used[g.group]] = g.weight
    if uv is not None:
        U = []
        for y in m.uv_layers: a = np.zeros(len(m.loops) * 2); y.data.foreach_get('uv', a); U.append(a.reshape(-1, 2)[L].reshape(-1, 3, 2))
        U = np.concatenate(U, -1)
    e.to_mesh_clear(); bpy.data.objects.remove(o); return V.reshape(-1, 3), T.reshape(-1, 3), U, W / np.maximum(W.sum(1, keepdims=True), 1e-9)
def carry(src, v, n, t, *what):
    """Values of a dense mesh at the nearest places of another that face the same way: a cuff that hangs at the hip is not the hip."""
    out = [np.zeros((len(v), w.shape[1])) for w in what]
    for i, p in enumerate(v):
        p, q = Vector(p), Vector(n[i]); c, m, k, _ = src.find_nearest(p)
        if m.dot(q) < .35:
            near = [h for h in src.find_nearest_range(p, .014) if h[1].dot(q) > .35]
            if near: c, m, k, _ = min(near, key=lambda h: h[3])
        a, b, d = t[1][t[0][k]]; c = np.array(c); e0, e1, e2 = b - a, d - a, c - a; d00, d01, d11, d20, d21 = e0 @ e0, e0 @ e1, e1 @ e1, e2 @ e0, e2 @ e1; q = d00 * d11 - d01 * d01
        if q < 1e-16: B = np.array([1, 0, 0])
        else: y, z = (d11 * d20 - d01 * d21) / q, (d00 * d21 - d01 * d20) / q; B = np.clip([1 - y - z, y, z], 0, 1); B = B / B.sum()
        for o, w in zip(out, what): o[i] = B @ w[t[0][k]]
    return out
def unwrap(v, t, part, share, own=None, cut=None):
    """Charts for the whole figure, each part as large as its share says, packed into one tile. own: charts that some triangles (cut) bring with them."""
    m = mesh(v, t); o = bpy.data.objects.new('u', m); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True); m.uv_layers.new(name='uv'); cut = np.zeros(len(t), bool) if cut is None else cut
    if cut.any(): # a sliver of a chart on a triangle that is none would blow up beyond the tile
        shape = lambda p: (lambda a, b: np.abs(a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]) if p.shape[-1] == 2 else np.linalg.norm(np.cross(a, b), axis=-1))(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]) / np.maximum(sum(((p[:, i] - p[:, i - 1]) ** 2).sum(-1) for i in range(3)), 1e-14); flat = shape(own); cut = cut & ~((flat < .02) & (flat < shape(v[t]) * .2))
    if not cut.all(): m.polygons.foreach_set('select', ~cut); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.uv.smart_project(angle_limit=math.radians(72), island_margin=0, area_weight=.4, correct_aspect=True, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
    if cut.any(): U = np.zeros(len(m.loops) * 2); m.uv_layers[0].data.foreach_get('uv', U); U = U.reshape(-1, 3, 2); U[cut] = own[cut] + part[cut][:, None, None] * (3., 0.); m.uv_layers[0].data.foreach_set('uv', U.reshape(-1)) # (parts never share a chart)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    U = np.zeros(len(m.loops) * 2); m.uv_layers[0].data.foreach_get('uv', U); U = (U.reshape(-1, 3, 2) * np.sqrt(share[part])[:, None, None]).reshape(-1); m.uv_layers[0].data.foreach_set('uv', U); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True, margin_method='FRACTION', margin=.0055); bpy.ops.object.mode_set(mode='OBJECT'); U = np.zeros(len(m.loops) * 2); m.uv_layers[0].data.foreach_get('uv', U); bpy.data.objects.remove(o); return np.clip(U.reshape(-1, 3, 2), .002, .998)
def raster(U, size):
    """Which triangle covers a dot of the tile, and where in it."""
    who, bar = np.full((size, size), -1), np.zeros((size, size, 3)); P = U * size - .5
    for k, (a, b, c) in enumerate(P):
        x0, y0 = np.maximum(np.floor(np.min((a, b, c), 0)).astype(int), 0); x1, y1 = np.minimum(np.ceil(np.max((a, b, c), 0)).astype(int) + 1, size); q = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(q) < 1e-9 or x1 <= x0 or y1 <= y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1), np.arange(y0, y1)); v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / q; w = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / q; B = np.stack([1 - v - w, v, w], -1); m = (B > -.03).all(-1); who[Y[m], X[m]] = k; bar[Y[m], X[m]] = np.clip(B[m], 0, 1)
    return who, bar / np.maximum(bar.sum(-1, keepdims=True), 1e-9)

def apart(p, J):
    """The arms held away from the body: an arm that swings must not leave its shade behind."""
    v = p.v.copy()
    for e, k in (('L', 1), ('R', -1)): w = np.clip(p.w[:, [BONES.index(b + e) for b in ('uar', 'far', 'han')]].sum(1), 0, 1); a = w * k * .75; c = J[BONES.index('uar' + e)]; x, y = v[:, 0] - c[0], v[:, 1] - c[1]; v[:, 0], v[:, 1] = c[0] + x * np.cos(a) - y * np.sin(a), c[1] + x * np.sin(a) + y * np.cos(a)
    return v
def tell(F):
    """The fingers in numbers for the game: from the wrist, metres."""
    r = lambda a, k=4: [round(float(q), k) for q in np.asarray(a).reshape(-1)]; return dict(joints=r([[p - F['wrist'] for p in q] for q in F['joints']]), bend=r(F['bend']), pad=r(F['pad']), palm=r(F['palm'] - F['wrist']), normal=r(F['normal']), along=r(F['along']))
def knuckled(d, v, n, w):
    """What share of each corner of the hands the thirty joints of the fingers have."""
    q = np.array(d.h['base'].quads['body']); F = d.h['fingers']['w']; near = d.w[:, [BONES.index('hanL'), BONES.index('hanR')]].sum(1) > .2; q = q[near[q].all(1)]; p = d.v + [0, d.lift, 0]; t = tris(q); x, = carry(tree(p, t), v, n, (t, p), F); return x * np.minimum(1, w[:, [BONES.index('hanL'), BONES.index('hanR')]].sum(1) / np.maximum(x.sum(1), 1e-6))[:, None]
def figure(name, base, tmp):
    d = (ALL.get(name) or HEROES[name])(base); parts = []; kinds = []
    for p in d.parts: # (triangles written as quads)
        if getattr(p, 'uv', None) is None: continue
        assert len(p.f) == len(p.uv) == len(p.pk) and all(len(q) == 4 for q in p.f), p.name
    for p in d.parts: p.v = p.v + [0, d.lift, 0]
    J = d.j + [0, d.lift, 0]; Vs = [apart(p, J) for p in d.parts]; Ts = [tris(p.f) for p in d.parts]; at = np.cumsum([0] + [len(v) for v in Vs]); whole = tree(np.concatenate(Vs), np.concatenate([t + a for t, a in zip(Ts, at)])); veil = [getattr(p, 'veil', False) for p in d.parts]; solid = tree(np.concatenate(Vs), np.concatenate([t + a for t, a, x in zip(Ts, at, veil) if not x])) if any(veil) else whole # one looks through the ends of hair
    for p, t, q in zip(d.parts, Ts, Vs): # what nobody can see goes, with some to spare
        n, far = normals(p.v, p.f), normals(q, p.f); N = np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]]); N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-12); ok = (seen(solid, q[t].mean(1), N, 14, .35) > .07) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2]); lip = np.zeros(len(p.f), bool); [lip.__setitem__(slice(a, b), True) for a, b in p.lips]; lip = np.repeat(lip, [len(q) - 2 for q in p.f]); edge = np.zeros(len(p.v), bool); edge[t[lip]] = True
        if p.name == 'core': ok[:] = True
        own = np.zeros((len(t), 3, 4)) if getattr(p, 'uv', None) is None else np.concatenate([np.array([[a[0], a[1], a[2], a[0], a[2], a[3]] for a in x]).reshape(-1, 3, 2) for x in (p.uv, p.pk)], -1)
        if p.under: ok &= (np.abs(p.v[t].mean(1)[:, 0]) < .080) & (p.v[t].mean(1)[:, 2] > 0) | (p.v[t].mean(1)[:, 1] > J[BONES.index('neck'), 1] - .07) # what a jacket hides
        for _ in range(1 if p.under else 2): hit = np.zeros(len(p.v), bool); hit[t[ok]] = True; ok = (hit[t].any(1) | lip) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])
        if ok.sum() < 8: continue
        u, k = np.unique(t[ok], return_inverse=True); t2 = k.reshape(-1, 3); v = p.v[u]; sky = seen(whole, q[u], far[u], 40, .32); sky = np.where(edge[u], np.maximum(sky, .55), sky); known = sky > .06
        for _ in range(12): # what lies inside another fold takes its light from beside it: the thinner mesh may let it show
            got, cnt = np.zeros(len(v)), np.zeros(len(v)); [(np.add.at(got, t2[:, a], sky[t2[:, b]] * known[t2[:, b]]), np.add.at(cnt, t2[:, a], known[t2[:, b]])) for a in range(3) for b in range(3) if a != b]; new = ~known & (cnt > 0)
            if not new.any(): break
            sky[new] = np.maximum((got / np.maximum(cnt, 1))[new], .30); known |= new
        if getattr(p, 'veil', False): sky = np.maximum(sky, .72) # strands do not shade each other in patches
        nb = np.zeros(len(v)); cnt = np.zeros(len(v))
        for a, b in ((0, 1), (1, 2), (2, 0)): np.add.at(nb, t2[:, a], sky[t2[:, b]]); np.add.at(cnt, t2[:, a], 1); np.add.at(nb, t2[:, b], sky[t2[:, a]]); np.add.at(cnt, t2[:, b], 1)
        sky = sky * .5 + nb / np.maximum(cnt, 1) * .5; c = np.clip(p.c[u], 0, 2) * (.44 + .56 * smooth(0, .85, sky))[:, None]; area = np.linalg.norm(np.cross(v[t2[:, 1]] - v[t2[:, 0]], v[t2[:, 2]] - v[t2[:, 0]]), axis=1).sum() / 2; parts.append(dict(name=p.name, v=v, t=t2, n=n[u], c=c, r=p.r[u][:, None], w=p.w[u], kind=p.kind, share=p.share, area=area, edge=edge[u], own=own[ok], part=p))
    if 'fingers' in d.h: # every joint of the hands moves by itself
        for q in parts: q['w'] = np.concatenate([q['w'], knuckled(d, q['v'], q['n'], q['w']) if q['name'] == 'hands' else np.zeros((len(q['v']), 30))], 1)
        for q in parts: [q['w'].__setitem__((slice(None), BONES.index('han' + e)), q['w'][:, BONES.index('han' + e)] - q['w'][:, 23 + 15 * i:38 + 15 * i].sum(1)) for i, e in enumerate('LR')]
    most, some, F = STEPS[0][1], .13, FINE
    if 'fingers' in d.h: most, some, F = most + 1400, .21, {**FINE, 'hands': (5, 3400)} # hands that bend at every joint want more
    fine = np.array([q['area'] * F.get(q['name'], (1, 0))[0] for q in parts]); least = np.array([F.get(q['name'], (1, 24))[1] for q in parts]); want = np.maximum(fine / fine.sum() * most, np.minimum(least, most * some)); want *= most / want.sum(); V, T, P, Wt, L, at = [], [], [], [], [], 0
    for i, q in enumerate(parts): a, b, l, w = thin(q['v'], q['t'], max(8, want[i]), q['w'], q['own'], edge=q['edge']); L.append(l); V.append(a); Wt.append(w); T.append(b + at); P += [i] * len(b); at += len(a)
    V, T, P, L = np.concatenate(V), np.concatenate(T), np.array(P), np.concatenate(L); own = np.array([getattr(q['part'], 'uv', None) is not None for q in parts]); U = unwrap(V, T, P, np.array([q['share'] for q in parts]), L[..., 2:], own[P]); src = [(tree(q['v'], q['t']), (q['t'], q['v'])) for q in parts]
    def dress(V, T, P): # which way the corners face: as the dense mesh does there
        g = np.zeros_like(V); k = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); [np.add.at(g, T[:, i], k) for i in range(3)]; long = sum(np.bincount(T[:, i], np.linalg.norm(k, axis=1), len(V)) for i in range(3)); fold = np.linalg.norm(g, axis=1) < .25 * long; g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-12); n = np.zeros_like(V)
        for i, q in enumerate(parts):
            m = np.unique(T[P == i])
            if len(m): n[m], = carry(src[i][0], V[m], g[m], src[i][1], q['n'])
        own_n = n; n = np.where(((n * g).sum(1) < .2)[:, None], g, n * .5 + g * .5); n[fold] = own_n[fold]; n[np.linalg.norm(n, axis=1) < 1e-3] = (0, 0, 1) # (where cloth folds back on itself the faces round a corner cancel out)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); return n
    w = np.concatenate(Wt); n = dress(V, T, P); steps = [(V, T, U, P, n, w)]
    who, bar = raster(U, TILE); m = who >= 0; k, B = who[m], bar[m]; pos = (V[T[k]] * B[..., None]).sum(1); nn = (n[T[k]] * B[..., None]).sum(1); nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-9); col, rough, nd = np.zeros((len(k), 3)), np.zeros((len(k), 1)), np.zeros((len(k), 3))
    for i, q in enumerate(parts):
        s = P[k] == i
        if s.any(): col[s], rough[s], nd[s] = carry(src[i][0], pos[s], nn[s], src[i][1], q['c'], q['r'], q['n'])
    e1, e2 = V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]; d1, d2 = U[:, 1] - U[:, 0], U[:, 2] - U[:, 0]; det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]; tu = ((e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det)[k]; tv = ((e2 * d1[:, :1] - e1 * d2[:, :1]) / det)[k]; nd /= np.maximum(np.linalg.norm(nd, axis=1, keepdims=True), 1e-9); nd = np.where((nd * nn).sum(1, keepdims=True) < .1, nn, nd); there = np.ones(len(k))
    for i, q in enumerate(parts): # what its own pictures say
        s, p = P[k] == i, q['part']
        if not own[i] or not s.any(): continue
        l = L[..., :2]; uv = (l[k[s]] * B[s][..., None]).sum(1); f = P == i; big = lambda x: np.abs((x[f, 1, 0] - x[f, 0, 0]) * (x[f, 2, 1] - x[f, 0, 1]) - (x[f, 2, 0] - x[f, 0, 0]) * (x[f, 1, 1] - x[f, 0, 1])).sum(); scale = math.sqrt(max(big(l), 1e-9) / max(big(U), 1e-9)); fine = lambda x: math.log2(max(1, scale * x.steps[0].shape[0] / TILE)) + .15
        if p.pic: c = p.pic(uv, fine(p.pic)); there[s] = c[:, 3]; c = c[:, :3]; c = c * (1 - p.grey) + (c @ (.3, .5, .2))[:, None] * p.grey; c = c / (1 if p.tint is None else np.asarray(p.tint) * (1 - p.grey) + np.dot(p.tint, (.3, .5, .2)) * p.grey); c = np.clip(c, getattr(p, 'low', .02), 4) ** (1 - getattr(p, 'even', 0.))
        else: c = np.ones((s.sum(), 3))
        for f in getattr(p, 'over', ()): paint, a = f(pos[s] - [0, d.lift, 0], nn[s]); c = c * (1 - a[:, None]) + paint * a[:, None]
        col[s] *= c
        if p.bumps:
            h = p.bumps(uv, fine(p.bumps.p)) * p.bk; g = T[k[s]]; a1, a2 = V[g[:, 1]] - V[g[:, 0]], V[g[:, 2]] - V[g[:, 0]]; b = l[k[s]]; b1, b2 = b[:, 1] - b[:, 0], b[:, 2] - b[:, 0]; e = b1[:, 0] * b2[:, 1] - b2[:, 0] * b1[:, 1]; e = np.where(np.abs(e) < 1e-12, 1e-12, e)[:, None]; x, y = (a1 * b2[:, 1:] - a2 * b1[:, 1:]) / e, (a2 * b1[:, :1] - a1 * b2[:, :1]) / e; un = lambda q: q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-9); nd[s] = un(nd[s] + un(x) * h[:, :1] + un(y) * h[:, 1:])
    tu -= nn * (tu * nn).sum(1, keepdims=True); tu /= np.maximum(np.linalg.norm(tu, axis=1, keepdims=True), 1e-9); tv -= nn * (tv * nn).sum(1, keepdims=True); tv /= np.maximum(np.linalg.norm(tv, axis=1, keepdims=True), 1e-9); pic = np.zeros((TILE, TILE, 6)); pic[m] = np.concatenate([np.sqrt(np.clip(col / 2, 0, 1)), np.stack([(nd * tu).sum(1) * .5 + .5, (nd * tv).sum(1) * .5 + .5], 1), rough], 1)
    veil = np.ones((TILE, TILE, 1)); veil[m] = np.clip(there, 0, 1)[:, None]; pic = np.concatenate([pic, veil], 2); full = m.copy(); pic[~m] = (.5, .5, .5, .5, .5, .8, 1)
    for _ in range(8): # beyond the edges of the charts, for the mip maps
        acc, cnt = np.zeros_like(pic), np.zeros((TILE, TILE, 1))
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): f = np.roll(full, (dy, dx), (0, 1)); acc += np.roll(pic, (dy, dx), (0, 1)) * f[..., None]; cnt += f[..., None]
        new = ~full & (cnt[..., 0] > 0); pic[new] = (acc / np.maximum(cnt, 1))[new]; full |= new
    for _, size in STEPS[1:]: # the thinner ones out of the fine one, each part for itself
        A, C, E, G, H, at = [], [], [], [], [], 0; cnt = np.array([(P == i).sum() for i in range(len(parts))]); area = np.array([q['area'] for q in parts]); big = np.where((area > (.010 if size < 600 else .0022)) & (np.array([q['name'] for q in parts]) != 'core'), 1, 0); tgt = np.where(cnt > 0, np.maximum((np.sqrt(cnt * area / area.sum() * cnt.sum()) * big) / max(1, (np.sqrt(cnt * area / area.sum() * cnt.sum()) * big).sum()) * size, 0), 0)
        for i in range(len(parts)):
            if tgt[i] < 5: continue
            u, q = np.unique(T[P == i], return_inverse=True); a, b, uv, x = thin(V[u], q.reshape(-1, 3), tgt[i], w[u], U[P == i]); A.append(a); H.append(x); C.append(b + at); E.append(uv); G += [i] * len(b); at += len(a)
        A, C, E, G = np.concatenate(A), np.concatenate(C), np.concatenate(E), np.array(G); steps.append((A, C, E, G, dress(A, C, G), np.concatenate(H)))
    fists = []
    if 'fist' in d.h: # how the corners of the hands move when they close
        q = next(q for q in parts if q['name'] == 'hands'); F = d.h['fist']; H = np.nonzero(np.linalg.norm(F, axis=1) > 1e-6)[0]; D = np.linalg.norm(q['v'][:, None].astype(np.float32) - (d.v[H] + [0, d.lift, 0]).astype(np.float32)[None], axis=2); k = np.argsort(D, axis=1)[:, :3]; x = 1 / (np.take_along_axis(D, k, 1) + 1e-5); x /= x.sum(1, keepdims=True); g = (F[H][k] * x[..., None]).sum(1) * (q['w'][:, [BONES.index('hanL'), BONES.index('hanR')]].sum(1) > .3)[:, None]; i = parts.index(q)
        for V, T, _, P, n, _ in steps:
            G = np.zeros_like(V); m = np.unique(T[P == i])
            if len(m): G[m], = carry(src[i][0], V[m], n[m], src[i][1], g)
            fists.append(G)
    np.savez(os.path.join(tmp, name + '.npz'), **{f'g{i}': g for i, g in enumerate(fists)}, **({'fingers': json.dumps(tell(d.h['fingers']))} if 'fingers' in d.h else {}), pic=pic[..., :6], veil=pic[..., 6:], see=[getattr(q['part'], 'veil', False) for q in parts], J=J, tall=d.h['tall'], kind=[q['kind'] for q in parts], **{f'{x}{i}': a for i, s in enumerate(steps) for x, a in zip('VTUPnw', s)}); print('FIGURE', name, [len(s[1]) for s in steps], round(m.mean(), 2), {q['name']: int((P == i).sum()) for i, q in enumerate(parts)}, flush=True)

def corners(z, k, cell=(0, 0, 1, 1)):
    x, y, cols, rows = cell; V, T, U, P, N, W = (z[f'{q}{k}'] for q in 'VTUPnw'); back = np.nonzero(z['see'][P])[0] if 'see' in z else []; c = T.reshape(-1); side = np.ones((len(c), 1))
    if len(back): U = np.concatenate([U, U[back][:, ::-1]]); P = np.concatenate([P, P[back]]); c = np.concatenate([c, T[back][:, ::-1].reshape(-1)]); side = np.concatenate([side, -np.ones((3 * len(back), 1))]) # hair is seen from within too
    uv = (U.reshape(-1, 2) + (x, y)) / (cols, rows); w = W[c]; o = np.argsort(-w, axis=1)[:, :4]; w4 = np.take_along_axis(w, o, 1); w4 = w4 / np.maximum(w4.sum(1, keepdims=True), 1e-9); q = np.round(w4 * 255).astype(int); q[:, 0] += 255 - q.sum(1)
    return dict(POSITION=V[c], NORMAL=N[c] * side, TEXCOORD_0=uv, JOINTS_0=np.where(q > 0, o, 0), WEIGHTS_0=q, COLOR_0=np.repeat(z['kind'][P], 3) * 32, **({'_FIST': z[f'g{k}'][c]} if f'g{k}' in z else {}))
def pictures(S, out, name):
    from PIL import Image
    a = lambda x: Image.fromarray(np.round(np.clip(x, 0, 1) * 255).astype(np.uint8)); a(S[..., [0, 1, 2, 6]] if S.shape[2] > 6 else S[..., :3]).save(os.path.join(out, name + '.webp'), quality=84, method=6, exact=True, alpha_quality=70); a(S[..., 3:6]).save(os.path.join(out, name + '-n.webp'), quality=82, method=6); return sum(os.path.getsize(os.path.join(out, name + f)) for f in ('.webp', '-n.webp')) // 1024
def alone(tmp, out):
    from body.shell import glb
    L = []
    for n in HEROES: z = np.load(os.path.join(tmp, n + '.npz')); size = glb(os.path.join(out, f'hero-{n}.glb'), {n + sfx: corners(z, k) for k, (sfx, _) in enumerate(STEPS)}); print(n, size // 1024, 'KB', pictures(np.concatenate([z['pic'], z['veil']], 2), out, 'hero-' + n), 'KB', flush=True); L.append(f"  {n}: {{ tall: {float(z['tall']):.3f}, joints: {json.dumps([round(float(a), 4) for a in z['J'].reshape(-1)])},\n    fingers: {str(z['fingers'])} }},\n")
    open(os.path.join(HERE, '..', '..', 'games', 'istanbul-drive', 'heroes.ts'), 'w').write('// Written by tools/istanbul-drive/build-people.py --heroes: the joints of the two figures one can be (as in figures.ts), and\n// their left hand from the wrist (the right one is its mirror image): joints: of thumb, index, middle, ring and little finger three joints and\n// the tip, as they rest; bend: the line each bends about; pad: how thick each part is from its middle to its pad; palm, normal, along: where\n// a bar would touch the palm, the way the palm looks, the way to the middle finger.\nexport const HEROES = {\n' + ''.join(L).replace('(', '[').replace(')', ']') + '};\nexport type HeroId = keyof typeof HEROES;\n')
def join(tmp, out):
    from body.shell import glb
    names = list(ALL); rows = -(-len(names) // COLS); S = np.zeros((rows * TILE, COLS * TILE, 7)); S[:] = (.5, .5, .5, .5, .5, .8, 1); nodes, fig = {}, {}
    for i, n in enumerate(names):
        z = np.load(os.path.join(tmp, n + '.npz')); x, y = i % COLS, i // COLS; S[y * TILE:(y + 1) * TILE, x * TILE:(x + 1) * TILE] = np.concatenate([z['pic'], z['veil']], 2); fig[n] = dict(tall=round(float(z['tall']), 3), joints=[round(float(a), 4) for a in z['J'].reshape(-1)])
        for k, (sfx, _) in enumerate(STEPS):
            nodes[n + sfx] = corners(z, k, (x, y, COLS, rows))
    size = glb(os.path.join(out, 'people.glb'), nodes); pictures(S, out, 'people')
    open(os.path.join(HERE, '..', '..', 'games', 'istanbul-drive', 'figures.ts'), 'w').write('// Written by tools/istanbul-drive/build-people.py: the bones and where each figure of people.glb has its joints (metres, facing +z, feet on y = 0).\nexport const BONES = ' + json.dumps(list(BONES)).replace('"', "'") + ' as const;\nexport const FIGURES: Record<string, { tall: number; joints: number[] }> = {\n' + ''.join(f"  {n}: {{ tall: {f['tall']}, joints: {json.dumps(f['joints'])} }},\n" for n, f in fig.items()) + '};\n')
    print('people.glb', size // 1024, 'KB', *(os.path.getsize(os.path.join(out, f)) // 1024 for f in ('people.webp', 'people-n.webp')), 'KB', flush=True)

if __name__ == '__main__': # (tools/purple-sector/build-crew.py dresses its people with the same functions)
    if ARGS[0] == '--fine': TILE, STEPS = 1024, (('', 15000), ('-mid', 4200), ('-far', 1000)); FINE.update(eyes=(3, 160), shoes=(1.5, 640), hands=(5, 2300), face=(5, 1500), hair=(2, 700), shoeL=(1.6, 420), eyeL=(3, 60), eyeR=(3, 60), zipL=(1, 160), zipR=(1, 160)); ARGS = ARGS[1:]
    if ARGS[0] == '--part':
        bpy.ops.wm.read_factory_settings(use_empty=True); b = Base(ARGS[1]); b.closet = Closet(ARGS[2])
        for n in ARGS[4:]: figure(n, b, ARGS[3])
    elif ARGS[0] == '--join': join(ARGS[1], ARGS[2])
    elif ARGS[0] == '--alone': alone(ARGS[1], ARGS[2])
    else:
        fine = ARGS[0] == '--heroes'; ARGS = ARGS[fine:]; names, how = list(HEROES if fine else ALL), ['--fine'] * fine
        with tempfile.TemporaryDirectory() as tmp:
            run = lambda *a: subprocess.Popen([bpy.app.binary_path, '-b', '-noaudio', '--python-exit-code', '1', '--python', os.path.abspath(__file__), '--', *how, *a]); jobs = [run('--part', os.path.abspath(ARGS[0]), os.path.abspath(ARGS[1]), tmp, *names[i::4]) for i in range(4) if names[i::4]]
            if any([j.wait() for j in jobs]) or run('--alone' if fine else '--join', tmp, os.path.abspath(ARGS[2])).wait(): sys.exit(1)
