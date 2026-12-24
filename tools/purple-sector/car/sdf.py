"""Purple Sector's car: soft shapes (gloves, sleeves, helmet, grips) as distance fields, turned into meshes.
A field is a function of points (n, 3) in (x = left, y = up, z = forward) that returns metres outside (+) or inside (-)."""
import math
import bpy
import numpy as np
from .shapes import material

V3 = lambda *a: np.array(a, float)
def smin(a, b, k): h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1); return b * (1 - h) + a * h - k * h * (1 - h)
def smax(a, b, k): return -smin(-a, -b, k)
def ramp(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def cap(p, a, b, ra, rb=None):
    """A tapered bar with round ends."""
    a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; t = np.clip(((p - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(p - a - t[:, None] * d, axis=1) - (ra + ((ra if rb is None else rb) - ra) * t)
def along(p, a, b): a, b = np.asarray(a, float), np.asarray(b, float); d = b - a; return ((p - a) @ d) / (d @ d)
def egg(p, c, r):
    """An ellipsoid (a good distance near its skin)."""
    q = p - np.asarray(c, float); r = np.asarray(r, float); k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1); return k0 * (k0 - 1) / np.maximum(k1, 1e-9)
def box(p, c, h, r):
    q = np.abs(p - np.asarray(c, float)) - (np.asarray(h, float) - r); return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r
def turned(p, c, ax, ang):
    """The points as a shape at c sees them that is turned by ang about axis ax (0, 1, 2)."""
    q = p - np.asarray(c, float); i, j = [(1, 2), (2, 0), (0, 1)][ax]; ca, sa = math.cos(ang), math.sin(ang); o = q.copy(); o[:, i] = q[:, i] * ca + q[:, j] * sa; o[:, j] = -q[:, i] * sa + q[:, j] * ca; return o

def grad(f, p, e=2e-4):
    g = np.stack([f(p + e * np.eye(3)[i]) - f(p - e * np.eye(3)[i]) for i in range(3)], 1) / (2 * e); return g

def skin(f, lo, hi, vox):
    """Surface nets: the zero level of f as quads, their corners pulled onto the surface."""
    lo, hi = np.asarray(lo, float), np.asarray(hi, float); n = np.ceil((hi - lo) / vox).astype(int) + 1; ax = [lo[i] + vox * np.arange(n[i]) for i in range(3)]
    P = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3); D = np.concatenate([f(q) for q in np.array_split(P, max(1, len(P) // 200000))]).reshape(n); S = D < 0
    acc = np.zeros((*(n - 1), 3)); cnt = np.zeros(n - 1)
    for a in range(3):
        o = [i for i in range(3) if i != a]
        for u in (0, 1):
            for v in (0, 1):
                s0 = [None] * 3; s1 = [None] * 3; s0[a], s1[a] = slice(0, n[a] - 1), slice(1, n[a])
                for i, k in zip(o, (u, v)): s0[i] = s1[i] = slice(k, n[i] - 1 + k)
                d0, d1 = D[tuple(s0)], D[tuple(s1)]; x = (d0 < 0) != (d1 < 0); t = np.where(x, d0 / np.where(x, d0 - d1, 1), 0); acc[..., a] += t * x; cnt += x
                for i, k in zip(o, (u, v)): acc[..., i] += k * x
    on = cnt > 0; idx = -np.ones(n - 1, int); idx[on] = np.arange(on.sum()); C = np.argwhere(on); V = lo + (C + acc[on] / cnt[on][:, None]) * vox; F = []
    for a in range(3):
        o = [(a + 1) % 3, (a + 2) % 3]; s0 = [slice(1, n[i] - 1) for i in range(3)]; s1 = list(s0); s0[a], s1[a] = slice(0, n[a] - 1), slice(1, n[a]); A, B = S[tuple(s0)], S[tuple(s1)]; e = np.argwhere(A != B)
        if not len(e): continue
        inside = A[tuple(e.T)]; g = e + np.array([0 if i == a else 1 for i in range(3)]); q = []
        for u, v in ((-1, -1), (0, -1), (0, 0), (-1, 0)): c = g.copy(); c[:, o[0]] += u; c[:, o[1]] += v; q.append(idx[tuple(c.T)])
        Q = np.stack(q, 1); F.append(np.where(inside[:, None], Q, Q[:, ::-1]))
    F = np.concatenate(F); return pull(f, V, 3), F

def pull(f, V, times=2):
    for _ in range(times): g = grad(f, V); V = V - (f(V) / np.maximum((g * g).sum(1), 0.05))[:, None] * g
    return V

def solid(name, f, lo, hi, vox, keep, mat, colour=None, sharp=None):
    """A field as a Blender object (x, y, z) -> (x, -z, y), thinned to `keep` triangles, shaded by the field itself.
    colour(p, n) -> (n, 3) vertex colours."""
    V, F = skin(f, lo, hi, vox); me = bpy.data.meshes.new(name); me.from_pydata(np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).tolist(), [], F.tolist()); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(material(mat))
    bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    if keep and keep < len(F) * 2: d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = keep / (len(F) * 2); d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d')
    ob.select_set(False); shade(ob, f, colour); return ob

def points(me): v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)

def shade(ob, f, colour=None):
    me = ob.data; V = pull(f, points(me), 1); me.vertices.foreach_set('co', np.stack([V[:, 0], -V[:, 2], V[:, 1]], 1).ravel()); g = grad(f, V, 6e-4); g /= np.maximum(np.linalg.norm(g, axis=1, keepdims=True), 1e-9)
    if 'UVMap' not in me.uv_layers: me.uv_layers.new(name='UVMap')
    if 'Col' not in me.color_attributes: me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='CORNER')
    c = np.ones((len(V), 3)) if colour is None else colour(V, g); li = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', li); me.color_attributes['Col'].data.foreach_set('color', np.concatenate([c, np.ones((len(V), 1))], 1)[li].ravel())
    for q in me.polygons: q.use_smooth = True
    me.use_auto_smooth = True; me.normals_split_custom_set_from_vertices([(n[0], -n[2], n[1]) for n in g]); me.update()

# ---------------------------------------------------------------- pictures for the soft parts

def unwrap(obs, margin=0.006, angle=66):
    """One sheet for several objects."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(angle), island_margin=margin, area_weight=0.6); bpy.ops.object.mode_set(mode='OBJECT')
    for o in obs: o.select_set(False)

def raster(ob, size):
    """For every pixel of the sheet that the object covers: where it is on the surface."""
    me = ob.data; me.calc_loop_triangles(); uv = np.empty(len(me.loops) * 2); me.uv_layers['UVMap'].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2) * size - 0.5; V = points(me); pos = np.zeros((size, size, 3), np.float32); hit = np.zeros((size, size), bool); cov = np.zeros((size, size), bool)
    for t in me.loop_triangles:
        a, b, c = uv[list(t.loops)]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c) - 1).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c) + 1).astype(int); x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, size - 1), min(y1, size - 1); d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-9 or x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); v = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / d; w = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / d; u = 1 - v - w; pad = 1.2 / math.sqrt(abs(d)) * 1.5
        m = (u > -pad) & (v > -pad) & (w > -pad); inside = (u >= -1e-6) & (v >= -1e-6) & (w >= -1e-6); m &= ~hit[Y, X] | inside; p = u[..., None] * V[t.vertices[0]] + v[..., None] * V[t.vertices[1]] + w[..., None] * V[t.vertices[2]]; pos[Y[m], X[m]] = p[m]; hit[Y[inside], X[inside]] = True; cov[Y[m], X[m]] = True
    return pos, cov

def picture(obs, fs, size, look):
    """look(k, points, normals) -> (n, 3): height, shade, team colour (0..1 each) for the object obs[k]."""
    img = np.zeros((size, size, 3), np.float32); img[..., 0] = 0.5; img[..., 1] = 0.5; seen = np.zeros((size, size), bool)
    for k, (o, f) in enumerate(zip(obs, fs)):
        pos, cov = raster(o, size); P = pos[cov].astype(float); n = grad(f, P, 6e-4); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); new = cov & ~seen; img[new] = look(k, P, n)[new[cov]]; seen |= cov
    for _ in range(6):                                      # the colours run on past the edges, for the smaller mip levels
        for s, a in ((1, 0), (-1, 0), (1, 1), (-1, 1)): r = np.roll(img, s, a); m = np.roll(seen, s, a) & ~seen; img[m] = r[m]; seen |= m
    return img

def save(img, path, quality=88):
    """Row 0 of img is v = 0 (the bottom)."""
    h, w = img.shape[:2]; im = bpy.data.images.new('out', w, h, float_buffer=False); im.colorspace_settings.name = 'Non-Color'; im.pixels.foreach_set(np.concatenate([img, np.ones((h, w, 1), np.float32)], 2).astype(np.float32).ravel()); im.filepath_raw = path; im.file_format = 'PNG'; im.save(); bpy.data.images.remove(im)
