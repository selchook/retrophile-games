"""Istanbul Drive's trees, grown from code: sprays of leaves rendered here leaf by leaf (trees.webp) and the trees that
wear them (trees.glb). Plane, stone pine, cypress, palm, lime and a shrub: what stands along the avenue and the shore.
Original work made for Ayvago.

    blender -b -noaudio --python tools/istanbul-drive/build-trees.py -- <work dir> public/assets/ayvago/istanbul-drive

Nodes: <kind>0 (near) and <kind>1 (far) for plane, pine, cypress, palm, lime, shrub; one metre of node height = the
tree's height, foot at the origin. Colours: rgb = tint, how dark it is inside the crown is multiplied in.
"""
import bpy, math, os, random, subprocess, sys
import numpy as np
from mathutils import Matrix, Vector
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..', 'purple-sector'))
from car.pack import pack

WORK, OUT = sys.argv[sys.argv.index('--') + 1:][:2]; os.makedirs(WORK, exist_ok=True); os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene

# ---------------------------------------------------------------- sprays, seen from above, 4 x 2 cells of 256

class Mesh:
    def __init__(self): self.v, self.f, self.c, self.n, self.uv = [], [], [], [], []
    def poly(self, pts, col, n=None, uv=None):
        o = len(self.v); self.v += [tuple(p) for p in pts]; self.f.append(list(range(o, o + len(pts)))); self.c.append(col); self.n.append(n); self.uv.append(uv or [(0, 0)] * len(pts))
    def build(self, name, m):
        me = bpy.data.meshes.new(name); me.from_pydata(self.v, [], self.f); me.materials.append(m); ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='CORNER'); ul = me.uv_layers.new(name='UVMap'); N = []
        for p, col, n, uv in zip(me.polygons, self.c, self.n, self.uv):
            p.use_smooth = True
            for j, li in enumerate(p.loop_indices): ca.data[li].color = (*(col[j] if isinstance(col, list) else col), 1); ul.data[li].uv = uv[j]; N.append((n[j] if isinstance(n, list) else n) if n is not None else (0, 0, 0))
        if any(q != (0, 0, 0) for q in N): me.use_auto_smooth = True; me.normals_split_custom_set([tuple(q) for q in N])
        ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); return ob

def flat(name):
    """The leaves' own colour with only a little light on it: the game does the lighting."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); out = nt.nodes.new('ShaderNodeOutputMaterial'); at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'; d = nt.nodes.new('ShaderNodeBsdfDiffuse'); e = nt.nodes.new('ShaderNodeEmission'); mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = 0.45
    nt.links.new(at.outputs[0], d.inputs[0]); nt.links.new(at.outputs[0], e.inputs[0]); nt.links.new(d.outputs[0], mx.inputs[1]); nt.links.new(e.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0]); return m

OVAL = [(0, 0), (.16, .16), (.21, .40), (.15, .68), (0, 1), (-.15, .68), (-.21, .40), (-.16, .16)]
HEART = [(0, .06), (.22, 0), (.38, .18), (.36, .46), (.18, .78), (0, 1.02), (-.18, .78), (-.36, .46), (-.38, .18), (-.22, 0)]
LOBES = [(0, 0), (.10, .12), (.38, .02), (.30, .22), (.56, .36), (.34, .46), (.40, .66), (.17, .60), (.12, .80), (0, 1.05), (-.12, .80), (-.17, .60), (-.40, .66), (-.34, .46), (-.56, .36), (-.30, .22), (-.38, .02), (-.10, .12)]

def blade(M, shape, p, a, size, tilt, roll, col):
    R = Matrix.Rotation(a, 3, 'Z') @ Matrix.Rotation(tilt, 3, 'X') @ Matrix.Rotation(roll, 3, 'Y'); M.poly([Vector(p) + R @ Vector((x * size, y * size, 0.05 * size * math.sin(y * 3))) for x, y in shape], col)
def vary(R, c, k=.24): s = 1 + R.uniform(-k, k); return tuple(max(0, x * s * (1 + R.uniform(-.08, .08))) for x in c)
def twig(M, a, b, r, col):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); s = d.cross(Vector((0, 0, 1))).normalized() * r; M.poly([a - s, a + s, b + s * .6, b - s * .6], col)

def spray(seed, shape, n, size, col, wood, reach=.94, yellow=0.0):
    """A bough: a stem from the bottom middle, side twigs, leaves along them, thick in the middle and loose at the rim."""
    R = random.Random(seed); M = Mesh(); stem = [Vector((0, -1, 0)) * reach, Vector((R.uniform(-.1, .1), -.2, 0)), Vector((R.uniform(-.15, .15), .72, 0))]; ends = []
    for a, b in zip(stem, stem[1:]): twig(M, a, b, .018, wood)
    for i in range(11):
        t = i / 10; p = stem[0].lerp(stem[1], t * 2) if t < .5 else stem[1].lerp(stem[2], t * 2 - 1); sg = 1 if i % 2 else -1; a = R.uniform(.5, 1.05); ln = (.42 + .50 * math.sin(math.pi * (.18 + .72 * t))) * R.uniform(.85, 1.1); e = p + Vector((math.sin(a) * sg, math.cos(a), 0)) * ln; e = e if e.length < reach else e.normalized() * reach; twig(M, p, e, .010, wood); ends.append((p, e))
    for i in range(n):
        p, e = R.choice(ends + [(stem[1], stem[2])] * 2); q = p.lerp(e, R.uniform(.15, 1)); q = q + Vector((R.gauss(0, .055), R.gauss(0, .055), R.uniform(-.16, .16))); s = size * R.uniform(.7, 1.15); d = (e - p).normalized(); a = math.atan2(-d.x, d.y) + R.gauss(0, .75)
        if q.xy.length + s * .8 > 1: q = Vector((*(q.xy.normalized() * (1 - s * .8)), q.z)) if q.xy.length > 0 else q
        c = col if R.random() > yellow else (col[0] * 2.1, col[1] * 1.35, col[2] * .8); depth = .62 + .38 * (q.z + .16) / .32; blade(M, shape, q, a, s, R.gauss(0, .5), R.gauss(0, .5), tuple(x * depth for x in vary(R, c)))
    return M

def needles(seed, col, wood):
    """A stone pine's tufts: cushions of long needles."""
    R = random.Random(seed); M = Mesh()
    for i in range(34):
        a = i * 2.4; r = .80 * math.sqrt(i / 33); c = Vector((math.cos(a) * r, math.sin(a) * r, R.uniform(-.15, .15))); twig(M, c * .4, c, .012, wood); tone = R.uniform(.72, 1.2)
        for _ in range(110):
            t = R.uniform(0, 6.283); ln = R.uniform(.12, .23); e = c + Vector((math.cos(t) * ln, math.sin(t) * ln, R.uniform(-.05, .16)));
            if e.xy.length > .985: continue
            twig(M, c + Vector((0, 0, .02)), e, .0075, vary(R, tuple(x * tone for x in col)))
    return M

def scales(seed, col):
    """A cypress: upright flames of tiny sprays."""
    R = random.Random(seed); M = Mesh()
    for i in range(1500):
        x = R.uniform(-1, 1) * .8; y = R.uniform(-1, .82); w = .80 * math.sqrt(max(0, 1 - ((y + .1) / 1.02) ** 2)); x *= w / .8
        s = R.uniform(.10, .20); a = -x * .55 + R.gauss(0, .22); z = R.uniform(-.2, .2); t = .55 + .45 * (z + .2) / .4; e = Vector((x - math.sin(a) * s, y + math.cos(a) * s))
        if e.length < .985: blade(M, OVAL, (x, y, z), a, s, R.gauss(0, .3), 0, tuple(q * t for q in vary(R, col, .3)))
    return M

def frond(seed, col):
    """A palm's feather leaf, lying along x over two cells (-2 … 2)."""
    R = random.Random(seed); M = Mesh(); twig(M, (-1.98, 0, 0), (1.7, 0, 0), .03, (col[0] * 1.9, col[1] * 1.4, col[2] * 1.5))
    for i in range(96):
        t = i / 95; x = -1.72 + 3.45 * t; ln = .95 * math.sin(math.pi * min(1, .16 + .80 * t)) ** .7
        for sg in (1, -1):
            a = sg * (1.15 - .55 * t) + R.gauss(0, .05); b = Vector((x, 0, 0)); e = b + Vector((math.cos(a) * ln * .75, math.sin(a) * ln, R.uniform(-.1, .1))); d = (e - b).normalized(); s = d.cross(Vector((0, 0, 1))) * .021; M.poly([b - s * .6, b + s * .6, b.lerp(e, .55) + s, e, b.lerp(e, .55) - s], vary(R, col, .2))
    return M

GREEN, PLANE, OLIVE, PINE, CYP, PALM, BUSH = (.155, .225, .050), (.215, .260, .070), (.150, .215, .055), (.105, .170, .062), (.062, .115, .050), (.155, .225, .075), (.110, .190, .055)
WOOD = (.16, .12, .085)
CELLS = [(spray(3, LOBES, 150, .30, PLANE, WOOD, yellow=.16), 0, 0, 1), (spray(8, HEART, 230, .20, OLIVE, WOOD, yellow=.05), 1, 0, 1), (needles(5, PINE, WOOD), 2, 0, 1), (scales(7, CYP), 3, 0, 1), (frond(2, PALM), 0, 1, 2), (spray(12, OVAL, 420, .19, BUSH, WOOD), 2, 1, 1)]
if '--glb' not in sys.argv:
    bpy.ops.preferences.addon_enable(module='cycles'); sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 3; sc.render.film_transparent = True; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 1.1; sun.data.angle = .3; sun.rotation_euler = (.35, .2, 0); sc.collection.objects.link(sun); cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.location = (0, 0, 9); sc.collection.objects.link(cam); sc.camera = cam; m = flat('leaf')
    for k, (M, x, y, wide) in enumerate(CELLS):
        ob = M.build('s', m); sc.render.resolution_x, sc.render.resolution_y = 256 * wide, 256; cam.data.ortho_scale = 2.0 * wide; sc.render.filepath = os.path.join(WORK, f'spray-{k}.png'); bpy.ops.render.render(write_still=True); bpy.data.objects.remove(ob)
    bpy.data.objects.remove(sun); bpy.data.objects.remove(cam)
    # colours run out under the transparent parts, so the far pictures get no dark rims; bark in the last cell
    code = '''
import sys, numpy as np
from PIL import Image
from scipy import ndimage
W, OUT = sys.argv[1:3]; A = np.zeros((512, 1024, 4), np.float32)
for k, (x, y, w) in enumerate([(0, 0, 1), (1, 0, 1), (2, 0, 1), (3, 0, 1), (0, 1, 2), (2, 1, 1)]):
    p = np.asarray(Image.open(f"{W}/spray-{k}.png").convert("RGBA"), np.float32) / 255; a = p[..., 3]; i = ndimage.distance_transform_edt(a < .5, return_distances=False, return_indices=True); c = p[..., :3][tuple(i)]; m = c.reshape(-1, 3).mean(0); d = np.clip(ndimage.distance_transform_edt(a < .5) / 24, 0, 1)[..., None]
    A[y * 256:y * 256 + 256, x * 256:(x + w) * 256] = np.concatenate([c * (1 - d) + m * d, a[..., None]], -1)
R = np.random.default_rng(4)
def noise(s, o=1):
    f = np.fft.fft2(R.standard_normal((256, 256))); k = np.hypot(*np.meshgrid(np.fft.fftfreq(256) * 256, np.fft.fftfreq(256) * 256 * o)); n = np.fft.ifft2(f * np.exp(-(k / s) ** 2)).real; return (n - n.mean()) / n.std()
a, b, f = noise(11, .6), noise(17, .5), noise(46, .3); c = np.full((256, 256, 3), (.535, .505, .425), np.float32); c[a > .5] = (.475, .465, .385); c[b > .95] = (.60, .575, .50); c[(a < -1.15)] = (.445, .405, .335); c = ndimage.gaussian_filter(c, (1.4, 1.4, 0), mode="wrap") * (1 + .06 * f[..., None]); A[256:, 768:] = np.concatenate([c, np.ones((256, 256, 1))], -1)
Image.fromarray((np.clip(A, 0, 1) * 255).astype(np.uint8), "RGBA").save(OUT + "/trees.webp", quality=84, alpha_quality=80, method=6, exact=True)
'''
    py = os.environ.get('PY', 'python3'); subprocess.run([py, '-c', code, WORK, OUT], check=True)

# ---------------------------------------------------------------- trees

CELL = {0: (0, .5, .25, 1), 1: (.25, .5, .5, 1), 2: (.5, .5, .75, 1), 3: (.75, .5, 1, 1), 4: (0, 0, .5, .5), 5: (.5, 0, .75, .5), 7: (.752, .004, .998, .496)}
def corner(cell, u, v): a, b, c, d = CELL[cell]; return (a + (c - a) * u, b + (d - b) * v)

class Tree(Mesh):
    def limb(self, a, b, r0, r1, col, seg=7, u0=0, u1=1):
        a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.orthogonal().normalized(); v = d.cross(u)
        for k in range(seg):
            q = [(math.cos(2 * math.pi * j / seg), math.sin(2 * math.pi * j / seg)) for j in (k, k + 1)]; n = [tuple(u * c + v * s) for c, s in q]; self.poly([a + Vector(n[0]) * r0, a + Vector(n[1]) * r0, b + Vector(n[1]) * r1, b + Vector(n[0]) * r1], col, [n[0], n[1], n[1], n[0]], [corner(7, k / seg, u0), corner(7, (k + 1) / seg, u0), corner(7, (k + 1) / seg, u1), corner(7, k / seg, u1)])
    def card(self, p, out, size, cell, col, mid, squash, R, up=0.0, asp=1.0):
        """A spray at p growing along `out`; lit as if the crown were one round body."""
        p, out = Vector(p), Vector(out).normalized(); s = out.cross(Vector((R.gauss(0, .5), R.gauss(0, .5), 1))).normalized(); s = Matrix.Rotation(R.uniform(-.9, .9), 3, out) @ s; a = p - out * size * .55; pts = [a - s * size * asp, a + s * size * asp, a + s * size * asp + out * size * 2, a - s * size * asp + out * size * 2]
        n = [tuple(((q - mid) * Vector((1, 1, squash)) + Vector((0, 0, up))).normalized()) for q in pts]; self.poly(pts, col, n, [corner(cell, 0, 0), corner(cell, 1, 0), corner(cell, 1, 1), corner(cell, 0, 1)])

def crown(T, R, n, mid, rad, hh, size, cell, col, squash=1.0, inner=.45, low=-.85, up=.12):
    for i in range(n):
        z = 1 - (1 - low) * (i + .5) / n; a = i * 2.39996 + R.uniform(-.3, .3); rr = math.sqrt(max(0, 1 - z * z)); q = 1 if i % 3 else R.uniform(inner, .75); b = 1 + .16 * math.sin(a * 3 + z * 5) + R.uniform(-.1, .1); d = Vector((math.cos(a) * rr, math.sin(a) * rr, z)); p = mid + Vector((d.x * rad * q * b, d.y * rad * q * b, d.z * hh * q * b)); k = (.42 + .58 * q ** 1.5) * (.80 + .20 * (z + 1) / 2) * R.uniform(.86, 1.12); T.card(p - d * size * .5, d * .8 + Vector((R.gauss(0, .35), R.gauss(0, .35), R.gauss(.1, .3))), size, cell, tuple(k * c for c in col), mid - Vector((0, 0, hh * .3)), squash, R, up)

def branches(T, R, foot, mid, rad, hh, n, r, bark, seg=5):
    for i in range(n): a = i * 2.4 + R.uniform(-.4, .4); z = R.uniform(-.25, .6); e = mid + Vector((math.cos(a) * rad * .72 * math.sqrt(1 - z * z), math.sin(a) * rad * .72 * math.sqrt(1 - z * z), z * hh * .8)); m = foot.lerp(e, .45) + Vector((0, 0, -.03 if z > .2 else .02)); T.limb(foot, m, r, r * .6, bark, seg); T.limb(m, e, r * .6, r * .16, bark, max(3, seg - 1))

def make(kind, far):
    R = random.Random(hash(kind) % 1000 if False else sum(map(ord, kind))); T = Tree(); W = (1, 1, 1); V = Vector
    if kind == 'plane':   # a tall bare trunk, forks, a wide open crown
        bark = (1.05, 1.02, .95); f = V((.01, 0, .30)); mid = V((0, 0, .66)); T.limb((0, 0, -.02), (.004, 0, .05), .034, .023, bark, 4 if far else 9, 0, .2); T.limb((.004, 0, .05), f, .023, .018, bark, 4 if far else 9, .2, 1)
        if not far: branches(T, R, f, mid, .36, .30, 8, .013, bark)
        crown(T, R, 24 if far else 118, mid, .335 if far else .36, .27 if far else .31, .165 if far else .092, 0, W, low=-.72)
    elif kind == 'lime':
        bark = (.62, .52, .44); f = V((0, 0, .26)); mid = V((0, 0, .62)); T.limb((0, 0, -.02), f, .024, .018, bark, 4 if far else 7)
        if not far: branches(T, R, f, mid, .30, .34, 6, .012, bark)
        crown(T, R, 18 if far else 92, mid, .285 if far else .31, .31 if far else .35, .18 if far else .10, 1, W, low=-.9)
    elif kind == 'pine':  # a stone pine: an umbrella on a bare leaning trunk
        bark = (.72, .50, .38); k = V((.05, 0, .42)); f = V((.03, 0, .60)); mid = V((.03, 0, .80)); T.limb((0, 0, -.02), k, .024, .019, bark, 4 if far else 8, 0, .6); T.limb(k, f, .019, .015, bark, 4 if far else 8, .6, 1)
        if not far: branches(T, R, f, mid, .40, .12, 9, .010, bark)
        crown(T, R, 20 if far else 96, mid, .37 if far else .41, .12 if far else .145, .17 if far else .098, 2, W, squash=2.2, low=-.55, up=.1)
    elif kind == 'cypress':
        T.limb((0, 0, -.02), (0, 0, .2), .016, .013, (.62, .52, .44), 4 if far else 6)
        n = 14 if far else 70
        for i in range(n):
            u = (i + .5) / n; a = i * 2.39996; r = .088 * math.sin(math.pi * (.10 + .86 * u) ** .75) * (1.0 if i % 3 else .5); z = .04 + .84 * u; k = R.uniform(.8, 1.1) * (.62 + .38 * r / .09); T.card((math.cos(a) * r, math.sin(a) * r, z + .02), (math.cos(a) * .22, math.sin(a) * .22, 1), .115 if far else .070, 3, (k, k, k), V((0, 0, z)), .3, R, .02, 1.0 if far else .8)
    elif kind == 'palm':
        bark = (.80, .66, .52); p = V((0, 0, -.02)); n = 3 if far else 9
        for i in range(n): q = V((.05 * ((i + 1) / n) ** 2, 0, .72 * (i + 1) / n)); T.limb(p, q, .030 - .006 * i / n, .026 - .006 * i / n, tuple(x * (.8 + .25 * (i % 2)) for x in bark), 4 if far else 8); p = q
        m = 11 if far else 30
        for i in range(m):
            a = i * 2.39996; el = 1.15 - 1.75 * i / (m - 1); d = V((math.cos(a), math.sin(a), 0)); s = V((-math.sin(a), math.cos(a), 0)); L = .36 * R.uniform(.9, 1.1); w = .10 if far else .085; pts = [p + d * L * q * math.cos(el * (1 - .3 * q)) + V((0, 0, L * (math.sin(el) * q - .55 * q * q))) for q in ((0, .55, 1) if far else (0, .3, .55, .8, 1))]; k = .62 + .38 * (1 - i / m)
            for j in range(len(pts) - 1):
                u0, u1 = j / (len(pts) - 1), (j + 1) / (len(pts) - 1); q = [pts[j] - s * w, pts[j] + s * w, pts[j + 1] + s * w, pts[j + 1] - s * w]; nn = [tuple((d * .5 + V((0, 0, .9)) + s * e * .35).normalized()) for e in (-1, 1, 1, -1)]; T.poly(q, (k, k, k), nn, [corner(4, u0, 0), corner(4, u0, 1), corner(4, u1, 1), corner(4, u1, 0)])
    else:
        crown(T, R, 10 if far else 40, V((0, 0, .42)), .48, .46, .36 if far else .25, 5, W, low=-.5)
    return T

mat = bpy.data.materials.new('tree'); mat.use_nodes = True; mat.use_backface_culling = False; obs = []
for kind in ('plane', 'pine', 'cypress', 'palm', 'lime', 'shrub'):
    for far in (0, 1): T = make(kind, far); ob = T.build(f'{kind}{far}', mat); ob.data.color_attributes.active_color = ob.data.color_attributes['Col']; obs.append(ob); print('TREE', ob.name, sum(len(f) - 2 for f in T.f), 'triangles', flush=True)
path = os.path.join(OUT, 'trees.glb'); bpy.ops.object.select_all(action='SELECT'); bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_normals=True, export_colors=True, export_materials='EXPORT', export_yup=True, export_animations=False); pack(path, ()); print('trees.glb', os.path.getsize(path))
