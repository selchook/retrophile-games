"""Leather driving gloves for the player's two figures: the skin of the left hand a little further out (the game mirrors it for the right
one), the same triangles and the same picture for both hands. What makes them gloves is worked out in millimetres from the bones of the
fingers: a seam down each side of every finger and over its tip, holes over the knuckles, an opening on the back with a strap and a
popper under it, pricked holes, folds at the joints, the grain.

  gloves.glb      nodes deniz, ada: POSITION, NORMAL, TEXCOORD_0, JOINTS_0 / WEIGHTS_0 (bones as in the heroes' files)
  gloves.webp     one grey picture: under .06 nothing is there, up to .62 leather (root of an eighth of the multiplier of its dye), above .70 thread and popper
  gloves-n.webp   normal x and y, how rough
"""
import math, os
import numpy as np
import bpy
from mathutils.bvhtree import BVHTree
from .human import B, BONES
from .wear import noise, normals, smooth

SIZE, TRIS, OFF = 1024, 3400, .0021
unit = lambda a: a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-12)

def finer(v, q, w):
    """Once divided and rounded, the weights with it."""
    m = bpy.data.meshes.new('g'); m.from_pydata(v.tolist(), [], q.tolist()); o = bpy.data.objects.new('g', m); bpy.context.scene.collection.objects.link(o); used = np.nonzero(w.max(0) > .003)[0]
    for k in used:
        g = o.vertex_groups.new(name=str(k)); [g.add([int(i)], float(w[i, k]), 'REPLACE') for i in np.nonzero(w[:, k] > .003)[0]]
    s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); V = np.zeros(len(m.vertices) * 3); m.vertices.foreach_get('co', V); Q = np.array([list(p.vertices) for p in m.polygons]); W = np.zeros((len(m.vertices), w.shape[1]))
    for x in m.vertices:
        for g in x.groups: W[x.index, used[g.group]] = g.weight
    e.to_mesh_clear(); bpy.data.objects.remove(o); return V.reshape(-1, 3), Q, W / np.maximum(W.sum(1, keepdims=True), 1e-9)

def relaxed(v, q, times, k=.5):
    """Leather lies over nails and wrinkles, it does not follow them."""
    rim = {}; [rim.__setitem__(tuple(sorted((a, b))), rim.get(tuple(sorted((a, b))), 0) + 1) for f in q for a, b in zip(f, np.roll(f, -1))]; E = np.array(list(rim)); fixed = np.zeros(len(v), bool); fixed[[i for e, c in rim.items() if c == 1 for i in e]] = True
    for _ in range(times):
        s, c = np.zeros_like(v), np.zeros((len(v), 1))
        for a, b in ((0, 1), (1, 0)): np.add.at(s, E[:, a], v[E[:, b]]); np.add.at(c, E[:, a], 1)
        v = np.where(fixed[:, None], v, v * (1 - k) + s / np.maximum(c, 1) * k)
    return v

def left(d, take=None):
    """The left hand and a little of the arm above it, from its wrist; weights: 23 bones, 15 finger joints. take: the faces another figure's hand was cut to, so that both have the same."""
    F = d.h['fingers']; at = F['wrist']; along = F['along']; base = np.array(d.h['base'].quads['body']); v = d.v - at; own = d.w[:, [B['hanL'], B['farL']]].sum(1) > .5; ok = own & (v @ along > -.030) & (np.linalg.norm(v, axis=1) < .26); q = base[ok[base].all(1)] if take is None else take; u, k = np.unique(q, return_inverse=True)
    W = np.concatenate([d.w[u], F['w'][u][:, :15]], 1); W[:, B['hanL']] = np.maximum(0, W[:, B['hanL']] - W[:, 23:].sum(1)); return v[u], k.reshape(-1, 4), W, F, at, q

def cells(p, size, seed=7):
    """How far the nearest and the next of loosely strewn points are, in cells."""
    q = p / size; c = np.floor(q).astype(np.int64); f1, f2 = np.full(len(p), 9.), np.full(len(p), 9.)
    for x in (-1, 0, 1):
        for y in (-1, 0, 1):
            for z in (-1, 0, 1):
                g = c + (x, y, z); h = (g[:, 0] * 73856093 ^ g[:, 1] * 19349663 ^ g[:, 2] * 83492791 ^ seed) & 0x7fffffff; r = np.stack([(h * m % 1000003) / 1000003 for m in (7919, 104729, 15485863 % 1000003)], 1); s = np.linalg.norm(g + r - q, axis=1); f2 = np.where(s < f1, f1, np.minimum(f2, s)); f1 = np.minimum(f1, s)
    return f1, f2

def leather(P, N, W, F, at, step):
    """Where the leather is (mm above the plain hand), what thread is, what is cut away, how dark and how rough: for points of the glove.
    P: from the wrist; step(field): how fast a value changes on the surface, per mm."""
    mm = P * 1000; j = [(np.array(q) - at) * 1000 for q in F['joints']]; back = -F['normal']; along = F['along']; across = unit(np.cross(along, back)); across = across * np.sign(across @ F['across']); x, y, up = mm @ across, mm @ along, N @ back
    h, thread, cut, dark, rough = np.zeros(len(mm)), np.zeros(len(mm)), np.zeros(len(mm)), np.ones(len(mm)), np.full(len(mm), .50); wf = np.stack([W[:, 23 + 3 * f:26 + 3 * f].sum(1) for f in range(5)], 1); who = wf.argmax(1); of = wf.max(1); g3 = lambda r, w: np.exp(-(r / w) ** 2)
    f1, f2 = cells(mm, 1.05); h += .085 * np.clip((f2 - f1) * 2.2, 0, 1); dark *= .90 + .12 * np.clip((f2 - f1) * 3, 0, 1); h += .32 * noise(mm, 11, seed=2) + .10 * noise(mm, 3.6, seed=5); dark *= 1 + .10 * noise(mm, 26, seed=9); rough += .05 * noise(mm, 14, seed=4)
    def stitched(s, q, side=2.1, on=1., lip=.55):
        """A seam: s mm from it, q mm along it."""
        nonlocal h, thread, dark
        g = step(s); on = on * smooth(.30, .55, g); s = s / np.clip(g, .4, 1.3) # wherever the leather slants
        h += on * (lip * g3(s, 1.15) - .60 * g3(s, .30)); dark *= 1 - on * (.55 * g3(s, .35) + .22 * g3(np.abs(s) - side, .9)); a = np.abs(((q / 3.1) % 1) - .5) * 3.1; t = on * smooth(.42, .22, np.abs(np.abs(s) - side)) * smooth(1.08, .84, a); h += .34 * t - .18 * on * g3(np.abs(s) - side, .7); thread = np.maximum(thread, t)
    for f in range(5):
        p = j[f]; ax = F['bend'][f]; seg = [(p[k], p[k + 1]) for k in range(3)]; L0 = np.cumsum([0] + [np.linalg.norm(b - a) for a, b in seg]); ds, Ls, bs, la = [], [], [], []
        for k, (a, b) in enumerate(seg):
            e = unit(b - a); t = (mm - a) @ e; lim = np.linalg.norm(b - a); c = a + np.clip(t, -200 if k == 0 else 0, 200 if k == 2 else lim)[:, None] * e; o = mm - c; bk = unit(np.cross(e, ax)); ds.append(np.linalg.norm(mm - (a + np.clip(t, 0, lim)[:, None] * e), axis=1)); Ls.append(L0[k] + t); bs.append(o @ bk); la.append(o @ ax)
        ds = np.array(ds); k = 1 / (ds ** 2 + 2) ** 3; k /= k.sum(0); L, b, s = (k * Ls).sum(0), (k * bs).sum(0), (k * la).sum(0); m = (who == f) & (of > .30); on = np.where(m, smooth(.30, .62, of), 0) * smooth(-14, -2, L) if f else np.where(m, smooth(.55, .85, of), 0) * smooth(L0[1] - 6, L0[1] + 6, L)
        stitched(b, L - np.abs(s), on=on, lip=.50); phi = np.arctan2(np.abs(s), b); r = np.hypot(s, b)
        for k in (1, 2): # folds where it bends
            q = L - L0[k] + .9 * noise(mm, 7, seed=f + 3 * k); top = on * smooth(1.35, .5, phi); under = on * smooth(1.9, 2.6, phi); h += top * .26 * np.cos(q * 2 * np.pi / 2.7) * g3(q, 4.6) - under * .55 * g3(q, .75); dark *= 1 - top * .16 * (np.cos(q * 2 * np.pi / 2.7) < -.3) * g3(q, 5) - under * .30 * g3(q, 1.0)
        for a, c in ((.40 * L0[1], .84 * L0[1]), (L0[1] + .26 * (L0[2] - L0[1]), L0[1] + .76 * (L0[2] - L0[1]))) if f else ((L0[1] + .26 * (L0[2] - L0[1]), L0[1] + .76 * (L0[2] - L0[1])),): # pricked
            row = np.round((L - a) / 2.75); u = s / 3.1 - .5 * (row % 2); e = np.hypot((u - np.round(u)) * 3.1, L - a - row * 2.75); q = on * (phi < .62) * (L > a - 1.2) * (L < c + 1.2) * (b > 0); h -= .55 * q * smooth(.85, .45, e); dark *= 1 - .88 * q * smooth(.80, .48, e)
    # the thumb is let in; the outer side of the hand
    s = (wf[:, 0] - .55) / np.maximum(step(wf[:, 0]), .012); stitched(np.clip(s, -9, 9), np.where(np.abs(x) > 0, y - .6 * x, 0), on=(np.abs(s) < 8) * smooth(.2, .45, wf[:, 0]) * smooth(12, 18, y), lip=.42)
    a, b = np.array([(j[4][0] @ across) * .82, 4.]), np.array([j[4][0] @ across, j[4][0] @ along]); edge = (1 - smooth(.25, .6, of)) * (x < a[0] + 14) * smooth(-2, 6, y); stitched(up * 9.5, y, on=edge * (np.abs(up) < .75) * (y < b[1] + 8), lip=.45)
    # what is cut away on the back, bound all round
    q = up > .12; gaps = []
    for f in range(1, 5): c = j[f][0] + along * 1.0; r0 = (6.2, 6.6, 6.2, 5.2)[f - 1]; gaps.append(np.hypot((mm - c) @ across, ((mm - c) @ along) * .94) - r0)
    a, b, y0 = 14.5, 20., 40.; e = ((np.abs(x) / a) ** 2.3 + (np.abs(y - y0) / b) ** 2.3) ** (1 / 2.3); hole = (e - 1) * (a * b) / np.maximum(np.hypot(b * x, a * (y - y0)) / np.maximum(np.hypot(x, y - y0), 1e-6), 1); hole = np.minimum(hole, np.maximum(np.abs(x) - 6.5, np.maximum(y - 32, 6 - y))); gaps.append(hole); gaps.append(np.maximum(np.abs(x) - (3.2 + np.clip(-y, 0, 40) * .30), y - 2))
    r = np.where(q, np.min(gaps, 0), 99.); w = np.where(q, 1., 0.); cut = np.maximum(cut, w * smooth(.12, -.12, r)); bind = w * smooth(-.1, .15, r) * smooth(2.35, 2.1, r); clear = 1 - w * smooth(4.6, 3.4, r); h = h * (clear * .75 + .25) + w * (.62 * np.exp(-((r - 1.1) / .95) ** 4) - .42 * g3(r - 2.45, .32)); thread *= clear; dark *= 1 - w * .45 * g3(r - 2.5, .45); rough -= .06 * bind
    ang = np.zeros(len(mm)); near = np.argmin(gaps, 0)
    for i in range(6): c = j[i + 1][0] + along if i < 4 else along * y0; o = mm - c; k = near == i; ang[k] = (np.arctan2(o @ across, o @ along) * ((6.6, 7, 6.6, 5.6)[i] + 2.9 if i < 4 else 21.))[k]
    t = w * smooth(.40, .20, np.abs(r - 3.5)) * smooth(1.05, .82, np.abs(((ang / 2.95) % 1) - .5) * 2.95); h += .30 * t - .15 * w * g3(r - 3.5, .7); thread = np.maximum(thread, t)
    # the strap over the wrist and its popper
    e = np.maximum(np.abs(y - 5.2) - 7.6, np.abs(x) - 27); on = np.where(up > -.1, smooth(.15, -.15, e), 0); f = .95 * smooth(.2, -.6, e); h = h * (1 - on) + on * (f + .05 * np.clip((f2 - f1) * 2.2, 0, 1) + .08 * noise(mm, 8, seed=6)); cut *= 1 - on; thread *= 1 - on; dark = np.where(on > .5, .96 + .08 * np.clip((f2 - f1) * 3, 0, 1), dark) * (1 - .5 * np.where(up > -.1, g3(e - .5, .55), 0)); rough = rough * (1 - on) + .42 * on
    t = on * smooth(.40, .20, np.abs(e + 1.7)) * smooth(1.05, .82, np.abs(((np.where(np.abs(y - 5.2) > 5, x, y) / 2.95) % 1) - .5) * 2.95); h += .28 * t - .14 * on * g3(e + 1.7, .7); thread = np.maximum(thread, t)
    r = np.where(up > .1, np.hypot(x - 7.5, y - 5.2), 99); cap = smooth(4.9, 4.6, r); h = h * (1 - cap) + cap * (1.0 + 1.25 * np.sqrt(np.clip(1 - (r / 4.9) ** 2, 0, 1)) - .35 * g3(r - 3.5, .3)); dark *= 1 - .6 * g3(r - 5.2, .5); thread = np.where(cap > .5, 1., thread); rough = np.where(cap > .5, .20, np.where(thread > .5, .82, rough))
    # the hem of the cuff, a little worn where it holds things
    e = y + 15; cut = np.maximum(cut, smooth(.2, -.2, e)); h += .45 * smooth(-.2, .8, e) * smooth(4.2, 3.6, e); h -= .3 * g3(e - 4.3, .35); palm = smooth(-.35, -.8, up); rough -= .10 * palm; dark *= 1 + .12 * palm * smooth(20, 60, y); dark *= 1 + .10 * np.clip(h, 0, 1); return h, thread, cut, np.clip(dark, .10, 2.4), np.clip(rough, .18, .95)

def build(both, out, H):
    """both: the dressed figures by name (deniz first: the picture is made on that hand); H: the helpers of build-people.py."""
    from .shell import glb
    from PIL import Image
    dense, take = {}, None
    for n, d in both.items(): v, q, w, F, at, take = left(d, take); v, q, w = finer(relaxed(v, q, 2, .35), q, w); m = normals(v, q); dense[n] = (v + m * OFF, q, w, m, F, at)
    n0 = next(iter(both)); v, q, w, m, F, at = dense[n0]; t = H['tris'](q); full = v; V, T, _, Wt = H['thin'](v, t, TRIS, w); U = H['unwrap'](V, T, np.zeros(len(T), int), np.array([1.])); bvh = H['tree'](v, t)
    def facing(V, T): g = np.zeros_like(V); k = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]); [np.add.at(g, T[:, i], k) for i in range(3)]; return unit(g)
    gn = facing(V, T); sky = H['seen'](bvh, full + m * .0004, m, 40, .06)[:, None]; N = unit(H['carry'](bvh, V, gn, (t, full), m)[0]); nodes = {}
    for n in both: # the same triangles on the other hand
        v2, _, w2, m2, _, a2 = dense[n]; X, M = H['carry'](bvh, V, gn, (t, full), v2, m2); c = T.reshape(-1); o = np.argsort(-Wt[c], axis=1)[:, :4]; w4 = np.take_along_axis(Wt[c], o, 1); w4 /= np.maximum(w4.sum(1, keepdims=True), 1e-9); k = np.round(w4 * 255).astype(int); k[:, 0] += 255 - k.sum(1); nodes[n] = dict(POSITION=(V if n == n0 else X)[c] + a2 + (0, both[n].lift, 0), NORMAL=unit(M)[c], TEXCOORD_0=U.reshape(-1, 2), JOINTS_0=np.where(k > 0, o, 0), WEIGHTS_0=k, COLOR_0=np.full(len(c), 255))
    who, bar = H['raster'](U, SIZE); on = who >= 0; k, b = who[on], bar[on]; P = (V[T[k]] * b[..., None]).sum(1); nn = unit((N[T[k]] * b[..., None]).sum(1)); Wp, lit, near = H['carry'](bvh, P, nn, (t, full), w, sky, full); P = near - nn * OFF
    e1, e2 = V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]]; d1, d2 = (U[:, 1] - U[:, 0]) * SIZE, (U[:, 2] - U[:, 0]) * SIZE; det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det = np.where(np.abs(det) < 1e-12, 1e-12, det)[:, None]; su = np.linalg.norm((e1 * d2[:, 1:] - e2 * d1[:, 1:]) / det, axis=1)[k] * 1000; sv = np.linalg.norm((e2 * d1[:, :1] - e1 * d2[:, :1]) / det, axis=1)[k] * 1000 # mm a dot
    def slope(f):
        """How a value changes from dot to dot, within its chart."""
        I = np.full((SIZE, SIZE), np.nan); I[on] = f; r = []
        for a in (1, 0): p, q = np.roll(I, -1, a) - I, I - np.roll(I, 1, a); r.append(np.nan_to_num(np.where(np.isnan(p), q, np.where(np.isnan(q), p, (p + q) / 2)))[on])
        return r[0] / su, r[1] / sv
    h, thread, cut, dark, rough = leather(P, nn, Wp, F, at, lambda f: np.hypot(*slope(f))); a, b = slope(h); l = np.sqrt(1 + a * a + b * b); grey = np.sqrt(np.clip(dark * (.42 + .58 * smooth(.05, .9, lit[:, 0])), .115, 3) / 8); grey = np.where(cut > .5, 0, grey * (1 - thread) + thread * .88); pic = np.zeros((SIZE, SIZE, 4)); pic[on] = np.stack([grey, .5 - .5 * a / l, .5 - .5 * b / l, rough], 1); full_ = on.copy(); pic[~on] = (.35, .5, .5, .5)
    for _ in range(8): # beyond the edges of the charts
        acc, cnt = np.zeros_like(pic), np.zeros((SIZE, SIZE, 1))
        for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): f = np.roll(full_, (dy, dx), (0, 1)); acc += np.roll(pic, (dy, dx), (0, 1)) * f[..., None]; cnt += f[..., None]
        new = ~full_ & (cnt[..., 0] > 0); pic[new] = (acc / np.maximum(cnt, 1))[new]; full_ |= new
    im = lambda x: Image.fromarray(np.round(np.clip(x, 0, 1) * 255).astype(np.uint8)); im(np.repeat(pic[..., :1], 3, 2)).save(os.path.join(out, 'gloves.webp'), quality=78, method=6); im(pic[..., 1:]).save(os.path.join(out, 'gloves-n.webp'), quality=72, method=6); s = glb(os.path.join(out, 'gloves.glb'), nodes); print('gloves', len(T), 'triangles', s // 1024, 'KB', [os.path.getsize(os.path.join(out, f)) // 1024 for f in ('gloves.webp', 'gloves-n.webp')], 'KB; a dot', round(float(np.median(su)), 2), 'mm; filled', round(float(on.mean()), 2), flush=True)
