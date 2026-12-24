#!/usr/bin/env python3
"""Renders Purple Sector's trees: grown here branch by branch and leaf by leaf, lit by a sun and a
sky, and saved with a transparent background as one sheet for the game's billboards.

    blender -b -noaudio --python tools/purple-sector/build-trees.py -- <work dir>

writes tree-<n>.png (512 x 768); tools/purple-sector/build-sheets.py packs them (and paints the
skies) into public/assets/ayvago/purple-sector. Original work made for Ayvago.
"""
import bpy, math, sys, os, random
import numpy as np
from mathutils import Vector, Matrix

OUT = sys.argv[sys.argv.index('--') + 1]; os.makedirs(OUT, exist_ok=True)
ONLY = sys.argv[sys.argv.index('--') + 2:] if '--' in sys.argv else []
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.preferences.addon_enable(module='cycles')
sc = bpy.context.scene
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 4; sc.cycles.transparent_max_bounces = 4
sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = 512, 768
sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
w.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.76, 1.0, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 0.85
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 4.2; sun.data.angle = 0.03; sun.data.color = (1, 0.93, 0.80); sun.rotation_euler = (math.radians(48), 0, math.radians(38)); sc.collection.objects.link(sun)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); cam.data.type = 'ORTHO'; cam.rotation_euler = (math.radians(90), 0, 0); sc.collection.objects.link(cam); sc.camera = cam

def material(name, col, rough=0.8, trans=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Col'
    mix = nt.nodes.new('ShaderNodeMixRGB'); mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1; mix.inputs[1].default_value = (*col, 1); nt.links.new(at.outputs[0], mix.inputs[2])
    d = nt.nodes.new('ShaderNodeBsdfDiffuse'); nt.links.new(mix.outputs[0], d.inputs[0])
    if trans:
        t = nt.nodes.new('ShaderNodeBsdfTranslucent'); nt.links.new(mix.outputs[0], t.inputs[0]); ms = nt.nodes.new('ShaderNodeMixShader'); ms.inputs[0].default_value = trans
        nt.links.new(d.outputs[0], ms.inputs[1]); nt.links.new(t.outputs[0], ms.inputs[2]); nt.links.new(ms.outputs[0], out.inputs[0])
    else: nt.links.new(d.outputs[0], out.inputs[0])
    return m

class Mesh:
    def __init__(self): self.v, self.f, self.c = [], [], []
    def quad(self, a, b, c, d, col):
        o = len(self.v); self.v += [a, b, c, d]; self.f.append((o, o + 1, o + 2, o + 3)); self.c.append(col)
    def build(self, name, m):
        me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in self.v], [], self.f); ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='CORNER')
        for p, col in zip(me.polygons, self.c):
            p.use_smooth = True
            for li in p.loop_indices: ca.data[li].color = (*col, 1)
        ob = bpy.data.objects.new(name, me); me.materials.append(m); sc.collection.objects.link(ob); return ob

def limb(M, a, b, r0, r1, col, seg=7):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); u = d.orthogonal().normalized(); v = d.cross(u); o = len(M.v)
    for p, r in ((a, r0), (b, r1)):
        for k in range(seg): t = 2 * math.pi * k / seg; M.v.append(p + u * math.cos(t) * r + v * math.sin(t) * r)
    for k in range(seg): M.f.append((o + k, o + (k + 1) % seg, o + seg + (k + 1) % seg, o + seg + k)); M.c.append(col)

def leaf(M, p, n, size, asp, col, R):
    """A leaf (a kite) at p, facing roughly n."""
    n = (n + Vector((R.gauss(0, .55), R.gauss(0, .55), R.gauss(0, .45)))).normalized(); u = n.orthogonal().normalized(); a = R.random() * 6.28; u = Matrix.Rotation(a, 3, n) @ u; v = n.cross(u)
    M.quad(p - u * size, p + v * size * asp, p + u * size, p - v * size * asp, col)

def vary(R, c, k=0.22):
    s = 1 + R.uniform(-k, k); return tuple(max(0, x * s * (1 + R.uniform(-0.07, 0.07))) for x in c)

def broad(seed, height, spread, col, bark=(0.16, 0.115, 0.08), density=1.0, blobs=46, trunk=0.22, size=1.0):
    """A round-headed tree: a branching trunk, leaves on the shells of many small overlapping clusters."""
    R = random.Random(seed); T, L = Mesh(), Mesh(); base = height * trunk; mid = base + (height - base) * .52; hh = (height - base) * .5
    lean = Vector((R.uniform(-.03, .03) * height, 0, base)); limb(T, (0, 0, 0), lean, height * .030, height * .023, bark); cl = []
    lumps = [(R.uniform(0, 6.283), R.uniform(-.6, .9), R.uniform(.10, .26)) for _ in range(7)]
    for i in range(blobs):
        z = 1 - 2 * (i + .5) / blobs; a = i * 2.39996 + R.uniform(-.25, .25); rr = math.sqrt(max(0, 1 - z * z)); bump = 1 + sum(h * math.exp(-((math.cos(a - la) - 1) ** 2 * 3 + (z - lz) ** 2 * 5)) for la, lz, h in lumps) - .14
        q = R.uniform(.52, .84) * bump; c = Vector((math.cos(a) * rr * spread * q, math.sin(a) * rr * spread * q, mid + z * hh * min(1.0, q + .16) - (.05 * hh if z < 0 else 0)))
        r = spread * R.uniform(.20, .34) * (1.0 if z < .6 else .82); cl.append((c, r))
        if i % 2 == 0: limb(T, lean * R.uniform(.82, 1.0), c, height * .010, height * .0025, bark, 5)
    for c, r in cl:
        shade = R.uniform(.72, 1.18)
        for _ in range(int(2600 * density * (r / spread) * 1.6)):
            d = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized(); d.z = d.z * .74 + .08; q = R.uniform(.35, 1.12) ** .7
            leaf(L, c + d * r * q, d + Vector((0, 0, .4)), max(height, 7) * R.uniform(.0050, .0086) * size, .60, tuple(x * shade for x in vary(R, col)), R)
    return T, L

def conifer(seed, height, spread, col, bark=(0.13, 0.095, 0.07), droop=.28, rows=44, thick=1.0):
    """A fir: whorls of drooping boughs, each a fan of hanging sprays."""
    R = random.Random(seed); T, L = Mesh(), Mesh(); limb(T, (0, 0, 0), (0, 0, height * .98), height * .019, height * .002, bark)
    for i in range(rows):
        u = i / (rows - 1); n = int(8 + 6 * (1 - u))
        for k in range(n):
            z = height * (.085 + .89 * u + R.uniform(-.016, .016)); ln = (spread * (1 - u) ** .80 + .05 * spread) * R.uniform(.66, 1.14); a = 6.283 * k / n + R.uniform(-.35, .35) + i * .7; steps = max(4, int(ln / spread * 22)); d = Vector((math.cos(a), math.sin(a), 0)); sd = d.cross(Vector((0, 0, 1))); dr = droop * R.uniform(.7, 1.4); tone = R.uniform(.75, 1.2)
            for s in range(1, steps + 1):
                q = s / steps; p = Vector((0, 0, z)) + d * ln * q + Vector((0, 0, -dr * ln * q * q + .12 * ln * q)); wide = ln * .24 * math.sin(math.pi * min(1, .18 + .78 * q)) + height * .008
                for _ in range(6):
                    o = R.uniform(-1, 1); b = p + sd * o * wide + Vector((0, 0, -abs(o) * wide * .35)); t = (d * .9 + sd * o * .9 + Vector((0, 0, -.55))).normalized(); sz = height * .0135 * R.uniform(.7, 1.3) * thick; c = tuple(x * tone * (.50 + .75 * q) for x in vary(R, col)); f = t.cross(Vector((R.uniform(-.6, .6), R.uniform(-.6, .6), 1))).normalized()
                    L.quad(b - t * sz * .6, b + f * sz * .42, b + t * sz * 1.25, b - f * sz * .42, c)
    return T, L

def column(seed, height, spread, col, bark=(0.17, 0.13, 0.10)):
    """A cypress or poplar: a tall flame of leaves."""
    R = random.Random(seed); T, L = Mesh(), Mesh(); limb(T, (0, 0, 0), (0, 0, height * .8), height * .016, height * .004, bark)
    for _ in range(34000):
        u = R.random() ** .9; a = R.random() * 6.283; r = spread * math.sin(math.pi * (.10 + .88 * u) ** .72) * (1 + .20 * math.sin(a * 5 + u * 19) + .1 * math.sin(a * 9 - u * 31)); q = R.uniform(.78, 1.03); d = Vector((math.cos(a), math.sin(a), .5))
        leaf(L, Vector((math.cos(a) * r * q, math.sin(a) * r * q, height * (.045 + .95 * u))), d, height * R.uniform(.0038, .0068), .55, vary(R, col, .3), R)
    return T, L

def palm(seed, height, spread, col, bark=(0.30, 0.235, 0.17)):
    R = random.Random(seed); T, L = Mesh(), Mesh(); bend = R.uniform(-.09, .09) * height; pts = [Vector((bend * (k / 14) ** 2, 0, height * .80 * k / 14)) for k in range(15)]
    for k in range(14): limb(T, pts[k], pts[k + 1], height * (.021 - .0006 * k) * (1.12 if k % 2 else 1), height * (.0205 - .0006 * k), tuple(x * (.85 + .3 * (k % 2)) for x in bark), 9)
    top = pts[-1]
    for i in range(34):
        a = i * 2.399 + R.uniform(-.3, .3); el = 1.25 - 2.0 * (i / 33) + R.uniform(-.18, .18); ln = spread * R.uniform(.88, 1.08); d = Vector((math.cos(a), math.sin(a), 0)); prev = top
        for s in range(1, 25):
            q = s / 24; p = top + d * ln * q * math.cos(el * (1 - .35 * q)) + Vector((0, 0, ln * (math.sin(el) * q - .62 * q * q))); t = (p - prev).normalized(); side = t.cross(Vector((0, 0, 1))).normalized(); prev = p; fl = ln * .27 * math.sin(math.pi * min(1, .12 + .86 * q)) ** .7
            for sg in (1, -1):
                for j in (0, .5):
                    b = p - t * ln / 24 * j; e = b + side * sg * fl + t * fl * .55 - Vector((0, 0, fl * .42)); L.quad(b - t * ln * .009, b + t * ln * .009, e + t * .01, e - t * .01, vary(R, tuple(x * (.7 + .4 * (1 - i / 33)) for x in col), .16))
    return T, L

def bush(seed, height, spread, col): return broad(seed, height, spread, col, density=1.5, blobs=30, trunk=.04, size=.8)

GREEN, OLIVE, SPRUCE, PINE = (.115, .205, .040), (.165, .215, .062), (.040, .105, .050), (.075, .145, .055)
KINDS = [
    ('spruce', lambda: conifer(4, 18, 3.9, SPRUCE)), ('pine', lambda: conifer(11, 17, 4.9, PINE, droop=.02, rows=34, thick=1.25)),
    ('oak', lambda: broad(5, 12, 4.4, GREEN)), ('lime', lambda: broad(23, 13, 3.9, OLIVE, blobs=54, trunk=.17)),
    ('cypress', lambda: column(3, 15, 1.35, (.060, .125, .045))), ('palm', lambda: palm(8, 11, 3.6, (.13, .22, .055))),
    ('maple', lambda: broad(31, 12, 4.3, (.52, .175, .030))), ('beech', lambda: broad(47, 13, 4.1, (.58, .36, .055), blobs=50)),
    ('bush', lambda: bush(9, 3.0, 2.0, GREEN)), ('scrub', lambda: bush(14, 2.4, 1.7, (.27, .25, .13))),
    ('blossom', lambda: broad(61, 9, 3.7, (.80, .47, .55), blobs=40)), ('poplar', lambda: column(17, 18, 1.9, (.17, .245, .060))),
]
for i, (name, make) in enumerate(KINDS):
    if ONLY and name not in ONLY: continue
    T, L = make(); obs = [T.build('trunk', material('bark', (1, 1, 1)))] if T.v else []
    obs.append(L.build('leaves', material('leaf', (1, 1, 1), trans=.28)))
    lo = [min(v[k] for v in [tuple(p) for p in L.v]) for k in range(3)]; hi = [max(v[k] for v in [tuple(p) for p in L.v]) for k in range(3)]
    W, H = max(hi[0], -lo[0]) * 2.04, hi[2] * 1.02
    s = max(H, W * 1.5); cam.data.ortho_scale = s; cam.location = (0, -60, s / 2)   # the trunk's foot at the bottom middle
    sc.render.filepath = os.path.join(OUT, f'tree-{i:02d}-{name}.png'); bpy.ops.render.render(write_still=True)
    print('TREE', i, name, 'height', round(hi[2], 2), 'cell', round(s, 2))
    for o in obs: bpy.data.objects.remove(o)
