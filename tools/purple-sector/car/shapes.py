"""Purple Sector's car, the drawing board: surfaces made of grids, with their own places on the paint sheet.

Coordinates of the car: l = length (+ forward), w = to the driver's left, h = up; metres, the origin on
the ground between the axles. There is no paint sheet: a painted corner carries its place on the car, and the
game's paint shader works out the livery from it (cars.ts), so every version of the car wears the same one.
"""
import math
import bpy, bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

CARBON = (0.55, 0.55, 0.58)      # times the weave's own grey in the game
DARKER = (0.16, 0.16, 0.18)
BLACK = (0.035, 0.035, 0.04)
METAL = (1.9, 1.9, 2.0)

def P(l, w, h): return (w, -l, h)                           # to Blender; the export turns it into x = w, y = h, z = l

# ---------------------------------------------------------------- curves

def spline(t, Y, q):
    """A smooth curve (natural cubic) through Y at t, read at q."""
    t, Y, q = np.asarray(t, float), np.asarray(Y, float), np.asarray(q, float); n = len(t)
    if Y.ndim == 1: Y = Y[:, None]
    if n == 2: return Y[0] + (Y[1] - Y[0]) * ((q - t[0]) / (t[1] - t[0]))[:, None]
    h = np.diff(t); A = np.zeros((n, n)); B = np.zeros((n, Y.shape[1])); A[0, 0] = A[-1, -1] = 1
    for i in range(1, n - 1): A[i, i - 1], A[i, i], A[i, i + 1] = h[i - 1], 2 * (h[i - 1] + h[i]), h[i]; B[i] = 6 * ((Y[i + 1] - Y[i]) / h[i] - (Y[i] - Y[i - 1]) / h[i - 1])
    M = np.linalg.solve(A, B); i = np.clip(np.searchsorted(t, q, 'right') - 1, 0, n - 2); a = ((t[i + 1] - q) / h[i])[:, None]; b = ((q - t[i]) / h[i])[:, None]; k = (h[i] ** 2 / 6)[:, None]
    return a * Y[i] + b * Y[i + 1] + ((a ** 3 - a) * M[i] + (b ** 3 - b) * M[i + 1]) * k

def curve(rows, n, pos=3, even=0.0):
    """Rows of numbers -> n rows on the smooth curve through them, spaced by the first `pos` columns' length."""
    R = np.asarray(rows, float); d = np.linalg.norm(np.diff(R[:, :pos], axis=0), axis=1); t = np.concatenate([[0], np.cumsum(np.maximum(d, 1e-5) ** 0.75)])
    q = np.linspace(0, t[-1], n)
    if even < 1:                                            # keep a row near every given one: that is where the shape turns
        g = np.interp(np.linspace(0, len(t) - 1, n), np.arange(len(t)), t); q = q * even + g * (1 - even)
    return spline(t, R, q)

# ---------------------------------------------------------------- meshes

class Part:
    """A mesh in the making. mat: 'paint' (uv on the sheet) or 'carbon' (uv in metres, the weave follows)."""
    def __init__(self): self.v = []; self.f = []; self.uv = []; self.mat = []; self.col = []
    def add(self, verts, faces, uvs, mat, col):
        o = len(self.v); self.v += [tuple(map(float, p)) for p in verts]
        for i, f in enumerate(faces): self.f.append([j + o for j in f]); self.uv.append(uvs[i]); self.mat.append(mat); self.col.append(col[i] if isinstance(col, list) else col)
    def join(self, p):
        o = len(self.v); self.v += p.v; self.f += [[j + o for j in f] for f in p.f]; self.uv += p.uv; self.mat += p.mat; self.col += p.col; return self
    def mirrored(self):
        """The other side of the car."""
        q = Part(); q.v = [(-x, y, z) for x, y, z in self.v]; q.f = [list(reversed(f)) for f in self.f]; q.mat = list(self.mat); q.col = list(self.col)
        q.uv = [list(reversed(c)) for c in self.uv]; return q
    def both(self): return self.join(self.mirrored())

def volume(v, f):
    V = np.asarray(v, float); s = 0.0; c = V.mean(0)
    for q in f:
        a = V[q[0]] - c
        for i in range(1, len(q) - 1): s += np.dot(a, np.cross(V[q[i]] - c, V[q[i + 1]] - c))
    return s / 6

def grid(part, G, mat='paint', col=(1, 1, 1), loop=True, caps=(False, False), face_to=None, colour=None, away=None, weave=1.0):
    """A surface from an array of points G[row][column] in (l, w, h). loop: the columns close into a ring.
    The outside is where the ring's volume says; an open sheet faces `face_to` (a point) or away from `away`."""
    G = np.asarray(G, float); R, S = G.shape[:2]; X = np.stack([G[..., 1], -G[..., 0], G[..., 2]], -1)
    du = np.linalg.norm(np.diff(G, axis=0), axis=2).mean(1); us = np.concatenate([[0], np.cumsum(du)])
    ring = np.concatenate([G, G[:, :1]], 1) if loop else G; dv = np.linalg.norm(np.diff(ring, axis=1), axis=2); vs = np.concatenate([np.zeros((R, 1)), np.cumsum(dv, 1)], 1)
    F = []; UV = []; C = []
    for r in range(R - 1):
        for k in range(S if loop else S - 1):
            k2 = (k + 1) % S; F.append([r * S + k, r * S + k2, (r + 1) * S + k2, (r + 1) * S + k])
            UV.append([(us[r], vs[r, k]), (us[r], vs[r, k + 1]), (us[r + 1], vs[r + 1, k + 1]), (us[r + 1], vs[r + 1, k])])
            if colour: C.append(colour((r + .5) / (R - 1), (k + .5) / S))
    for end, on in ((0, caps[0]), (R - 1, caps[1])):
        if on and loop:
            q = [end * S + k for k in range(S)]; F.append(q[::-1] if end == 0 else q); u = us[0] if end == 0 else us[-1]; UV.append([(u, 0.5)] * S)
            if colour: C.append(colour(0.0 if end == 0 else 1.0, 0.5))
    V = X.reshape(-1, 3); flip = False
    if face_to is not None or away is not None:
        p = Vector(P(*(face_to if face_to is not None else away))); s = 0.0
        for q in F[:: max(1, len(F) // 60)]:
            a, b, c = (Vector(V[i]) for i in q[:3]); n = (b - a).cross(c - a); s += n.dot(p - a)
        flip = s < 0 if face_to is not None else s > 0
    elif loop:
        W = V if all(caps) else np.concatenate([V, X[0].mean(0)[None], X[-1].mean(0)[None]]); T = list(F)
        if not caps[0]: T += [[k, len(V), (k + 1) % S] for k in range(S)]
        if not caps[1]: T += [[(R - 1) * S + (k + 1) % S, len(V) + 1, (R - 1) * S + k] for k in range(S)]
        # caps built above follow the same sense as the wall
        flip = volume(W, T) < 0
    if flip: F = [f[::-1] for f in F]; UV = [u[::-1] for u in UV]
    if weave != 1.0: UV = [[(a * weave, b * weave) for a, b in u] for u in UV]
    part.add(V.tolist(), F, UV, mat, C if colour else col)

def section(hw, b, t, mid, et, eb, seg, cw=0.0, shape=None, turn=0.0):
    """A rounded cross-section in (w, h): et / eb = squareness of the upper and the lower half."""
    a = 2 * np.pi * (np.arange(seg) + 0.5) / seg - np.pi / 2; c, s = np.cos(a), np.sin(a); e = np.where(s >= 0, et, eb); m = b + (t - b) * mid
    x = np.sign(c) * np.abs(c) ** (2 / e) * hw; y = np.sign(s) * np.abs(s) ** (2 / e); y = np.where(s >= 0, y * (t - m), y * (m - b))
    if shape: x, y = shape(x, y)
    return np.stack([cw + x, m + y], -1)

def loft(part, stations, rows, seg, mat='paint', col=(1, 1, 1), caps=(True, True), shape=None, colour=None, even=0.35):
    """Cross-sections along the car: l, cw, hw, bottom, top, mid, squareness of the top, of the bottom."""
    S = curve(stations, rows, 5, even); G = []
    for q in S:
        l, cw, hw, b, t, mid, et, eb = q; hw = max(hw, 0.002); t = max(t, b + 0.003)
        s = section(hw, b, t, mid, max(et, 1.3), max(eb, 1.3), seg, cw, (lambda x, y, q=q: shape(q, x, y)) if shape else None); G.append(np.concatenate([np.full((seg, 1), l), s], 1))
    grid(part, G, mat, col, True, caps, colour=colour)
    return S

def airfoil(n, thick, camber):
    """A wing's profile, chord 0..1 from nose to tail and back, up = the upper side."""
    b = np.linspace(0, np.pi, n + 1); x = (1 - np.cos(b)) / 2; yt = 5 * thick * (0.2969 * np.sqrt(x) - 0.126 * x - 0.3516 * x ** 2 + 0.2843 * x ** 3 - 0.1036 * x ** 4) + 0.0016 * x; yc = -camber * 4 * x * (1 - x)
    up = np.stack([x, yc + yt], -1); lo = np.stack([x, yc - yt], -1)[::-1]; return np.concatenate([up, lo[1:-1]])

def wing(part, path, n=9, mat='paint', col=(1, 1, 1), thick=0.09, camber=0.05, rows=None, caps=(True, True), colour=None):
    """A wing swept along a path of (l of the nose, w, h, chord, angle, thickness scale); the section stands across the path."""
    Q = curve(path, rows, 3, 0.3) if rows else np.asarray(path, float); G = []; pr = airfoil(n, thick, camber)
    for i, q in enumerate(Q):
        l, w, h, c, ang, k = q; d = Q[min(i + 1, len(Q) - 1), 1:3] - Q[max(i - 1, 0), 1:3]; d = d / max(np.linalg.norm(d), 1e-9); up = np.array([-d[1], d[0]]);  # across the path, in (w, h)
        if up[1] < 0 and abs(up[1]) > 1e-6 and abs(d[0]) > 0.3 and d[0] < 0: up = -up
        ca, sa = math.cos(ang), math.sin(ang); x = pr[:, 0] * c; y = pr[:, 1] * c * k
        G.append(np.stack([l - (x * ca + y * sa), w + (x * sa * 1 + y * ca) * up[0], h + (x * sa + y * ca) * up[1]], -1))
    grid(part, G, mat, col, True, caps, colour=colour)

def tube(part, pts, r, seg=10, mat='carbon', col=CARBON, flat=1.0, rows=None, up=(0, 0, 1), caps=(True, True), point=False, colour=None):
    """A round or flattened bar along points (l, w, h, size). flat: height over width. point: drop-shaped (a faired arm)."""
    Q = np.asarray([[*p[:3], (p[3] if len(p) > 3 else 1.0)] for p in pts], float); Q = curve(Q, rows, 3, 0.5) if rows else Q; G = []; U = np.asarray(up, float)
    for i, q in enumerate(Q):
        d = Q[min(i + 1, len(Q) - 1), :3] - Q[max(i - 1, 0), :3]; d /= max(np.linalg.norm(d), 1e-9); a = np.cross(d, U); a = a / np.linalg.norm(a) if np.linalg.norm(a) > 1e-4 else np.array([0, 1.0, 0]); b = np.cross(a, d)
        t = 2 * np.pi * np.arange(seg) / seg; c, s = np.cos(t), np.sin(t)
        if point: c = np.where(c < 0, c * 1.5, c); s = s * (1 - 0.35 * (c < 0) * np.abs(c) / 1.5)
        G.append(q[:3] + (np.outer(c, a) + np.outer(s * flat, b)) * r * q[3])
    grid(part, G, mat, col, True, caps, colour=colour)

def plate(part, outline, at, t, mat='carbon', col=CARBON, bow=None, plane='side', round_=0):
    """A thin plate from an outline: plane 'side' = (l, h) standing at width `at`, 'top' = (l, w) lying at height `at`."""
    O = np.asarray(outline, float)
    if round_: O = rounded(O, round_)
    n = len(O); f = bow or (lambda a, b: 0.0); off = np.array([f(a, b) for a, b in O])
    def at3(s): return [P(a, at + o + s, b) if plane == 'side' else P(a, b, at + o + s) for (a, b), o in zip(O, off)]
    V = at3(t / 2) + at3(-t / 2); uv = [tuple(o) for o in O]
    F = [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[k, k + n, (k + 1) % n + n, (k + 1) % n] for k in range(n)]
    UV = [uv, uv[::-1]] + [[uv[k], uv[k], uv[(k + 1) % n], uv[(k + 1) % n]] for k in range(n)]
    if volume(V, F) < 0: F = [q[::-1] for q in F]; UV = [q[::-1] for q in UV]
    part.add(V, F, UV, mat, col)

def rounded(O, k, r=0.03):
    """Corner cutting: a polygon with soft corners."""
    for _ in range(k):
        Q = np.roll(O, -1, 0); d = np.linalg.norm(Q - O, axis=1, keepdims=True); m = np.minimum(0.25, r / np.maximum(d, 1e-6)); O = np.stack([O + (Q - O) * m, Q - (Q - O) * m], 1).reshape(-1, O.shape[1])
    return O

def lathe(part, prof, at, axis, seg=20, mat='carbon', col=CARBON, colour=None, up=None, a0=0.0, a1=2 * math.pi):
    """A turned part: prof = (along the axis, radius) from `at` (l, w, h) along `axis`."""
    A = np.asarray(axis, float); A /= np.linalg.norm(A); U = np.asarray(up if up is not None else ((0, 0, 1) if abs(A[2]) < 0.9 else (1, 0, 0)), float); B = np.cross(A, U); B /= np.linalg.norm(B); C = np.cross(B, A); whole = abs(a1 - a0 - 2 * math.pi) < 1e-6
    t = a0 + (a1 - a0) * np.arange(seg) / (seg if whole else seg - 1); G = [np.asarray(at) + A * x + (np.outer(np.cos(t), B) + np.outer(np.sin(t), C)) * max(r, 1e-5) for x, r in prof]
    grid(part, G, mat, col, whole, (prof[0][1] > 1e-4, prof[-1][1] > 1e-4), colour=(lambda u, v: colour[min(int(u * (len(prof) - 1)), len(prof) - 2)]) if colour else None)

def ball(part, c, r, s=(1, 1, 1), seg=14, rings=9, mat='carbon', col=CARBON):
    G = []
    for i in range(rings + 1):
        th = math.pi * (0.02 + 0.96 * i / rings); a = 2 * np.pi * np.arange(seg) / seg; G.append(np.stack([c[0] + r * s[0] * math.sin(th) * np.cos(a), c[1] + r * s[1] * math.sin(th) * np.sin(a), np.full(seg, c[2] + r * s[2] * math.cos(th))], -1))
    grid(part, G, mat, col, True, (True, True))

# ---------------------------------------------------------------- to Blender

MATS = {}
def material(name):
    if name not in MATS: m = bpy.data.materials.new(name); m.use_nodes = True; m.use_backface_culling = True; MATS[name] = m
    return MATS[name]

PLACED = ('paint', 'helmet')
def make(name, parts, sharp=40, mats=('paint', 'carbon'), rest=(0, 0, 0)):
    """Painted parts carry their place on the car as uv = (length, height); rest = where the object's own origin sits."""
    A = Part()
    for p in parts: A.join(p)
    me = bpy.data.meshes.new(name); me.from_pydata(A.v, [], A.f); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    for m in mats: me.materials.append(material(m))
    me.uv_layers.new(name='UVMap'); me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='CORNER'); ua, ca = me.uv_layers['UVMap'], me.color_attributes['Col']
    for poly, uv, m, c in zip(me.polygons, A.uv, A.mat, A.col):
        poly.material_index = mats.index(m); poly.use_smooth = True
        for li, q in zip(poly.loop_indices, uv):
            if m in PLACED: v = me.vertices[me.loops[li].vertex_index].co; ua.data[li].uv = (rest[0] - v.y, 1 - rest[2] - v.z)
            else: ua.data[li].uv = q
            ca.data[li].color = (*c, 1)
    me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(sharp); return ob

def apply(ob):
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    for m in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    ob.select_set(False)

def join(name, obs, sharp=40):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1: bpy.ops.object.join()
    r = bpy.context.view_layer.objects.active; r.name = name; r.data.name = name; r.select_set(False); r.data.use_auto_smooth = True; r.data.auto_smooth_angle = math.radians(sharp); return r

def copy(ob, name):
    o = ob.copy(); o.data = ob.data.copy(); o.name = name; o.data.name = name; bpy.context.scene.collection.objects.link(o); return o

def tris(ob): return sum(len(p.vertices) - 2 for p in ob.data.polygons)

def occlude(ob, others, reach, strength=0.85, rays=64, ground=True, only=None, floor=0.14):
    """Bakes soft shadow (ambient occlusion) into the vertex colours; only: material index."""
    vs = []; fs = []
    for o in [ob] + others:
        k = len(vs); vs += [o.matrix_world @ v.co for v in o.data.vertices]; fs += [[i + k for i in p.vertices] for p in o.data.polygons]
    if ground: k = len(vs); vs += [Vector((-9, -9, 0)), Vector((9, -9, 0)), Vector((9, 9, 0)), Vector((-9, 9, 0))]; fs.append([k, k + 1, k + 2, k + 3])
    tree = BVHTree.FromPolygons(vs, fs, epsilon=0.0); g = (1 + 5 ** 0.5) / 2; dirs = [Vector((math.cos(2 * math.pi * i / g) * math.sqrt(1 - (i + .5) / rays), math.sin(2 * math.pi * i / g) * math.sqrt(1 - (i + .5) / rays), math.sqrt((i + .5) / rays))) for i in range(rays)]
    me = ob.data; me.calc_normals_split(); ca = me.color_attributes['Col']; cache = {}; rot = ob.matrix_world.to_3x3()
    for poly in me.polygons:
        if only is not None and poly.material_index != only: continue
        for li in poly.loop_indices:
            lp = me.loops[li]; n = rot @ lp.normal; key = (lp.vertex_index, round(n.x, 1), round(n.y, 1), round(n.z, 1))
            if key not in cache:
                o = ob.matrix_world @ me.vertices[lp.vertex_index].co + n * 0.004; q = Vector((0, 0, 1)).rotation_difference(n); s = 0.0
                for d in dirs:
                    hit = tree.ray_cast(o, q @ d, reach)
                    if hit[0] is not None: s += 1 - (hit[3] / reach) ** 0.7 * 0.8
                cache[key] = max(floor, 1 - strength * s / rays)
            k = cache[key]; c = ca.data[li].color; ca.data[li].color = (c[0] * k, c[1] * k, c[2] * k, 1)
    me.color_attributes.active_color = me.color_attributes['Col']; me.color_attributes.render_color_index = 0
