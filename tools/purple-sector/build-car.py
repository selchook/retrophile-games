"""Purple Sector: the studio's own open-wheel car, built from code in Blender. An original design: no real
team's car, no maker's parts, no borrowed models.

  blender -b -noaudio --python tools/purple-sector/build-car.py -- public/assets/ayvago/purple-sector

Writes car.glb (x = the driver's left, y = up, z = forwards; metres; origin on the ground between the axles) and
suit.webp (height, shade and cloth of gloves, sleeves and torso). The parts are in car/: shapes (surfaces),
sdf (soft shapes), body, cabin, crew.

Nodes: body0..2 (near, middle, far), flap0 (the wing's moving flap), head (helmet), chest, crew (a still pair of
arms for the rivals), arms (the player's, for a skeleton: the colours are the weights of hand, forearm, upper
arm), wheel (with its face and screen), glass, lamp, front0 rear0 front1 rear1, guard0 guard1 (the fins over the front tyres, left and right).
Materials: paint and helmet (no uv: the game paints them by their place on the car), carbon (uv in metres), soft, suit
(suit.webp), face, screen, glass, lamp, tyre.
"""
import math, os, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import bpy
import numpy as np
from car.shapes import *
from car import body as B, cabin as C, crew as K
from car.pack import pack
from car.sdf import V3, cap, ramp, along, picture, save, solid, shade, unwrap

OUT = sys.argv[sys.argv.index('--') + 1]; QUICK = '--quick' in sys.argv; T0 = time.time()
say = lambda *a: print('%5.1f' % (time.time() - T0), *a, flush=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
ALL = ('paint', 'carbon', 'soft')

def bodywork(D):
    tub = make('tub%d' % D, [B.chassis(D)], 40, ALL); B.cut_cockpit(tub, D)
    parts = [B.cover(D), B.pods(D), B.mirror(D), B.floor(D), B.front_wing(D), B.rear_wing(D), B.suspension(D), B.small(D), C.dash(D), C.rim(D), C.pads(D)]
    obs = [tub, make('rest%d' % D, parts, 40, ALL), halo_of(D), C.surround(D)]
    return join('body%d' % D, obs)

def halo_of(D):
    if D: return make('halo%d' % D, [B.halo(D)], 60, ALL)
    ring = B.halo(0); ob = make('halo0', [ring], 60, ALL); B.melt(ob, 0.0075, 10, 0.24); me = ob.data
    if 'UVMap' not in me.uv_layers: me.uv_layers.new(name='UVMap')
    if 'Col' not in me.color_attributes: me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='CORNER')
    for m in ALL:
        if m not in me.materials: me.materials.append(material(m))
    k = list(me.materials).index(material('soft'))
    for q in me.polygons:
        q.material_index = k; q.use_smooth = True
        for li in q.loop_indices: v = me.vertices[me.loops[li].vertex_index].co; me.uv_layers['UVMap'].data[li].uv = (-v.y + v.z * 0.7, v.x); me.color_attributes['Col'].data[li].color = (0.040, 0.041, 0.046, 1)
    me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(70); return ob

b0, b1, b2 = bodywork(0), bodywork(1), bodywork(2); say('bodies', tris(b0), tris(b1), tris(b2))

# ---------------------------------------------------------------- wheels, flap, small things

flap = make('flap0', [B.rear_flap(0)], 40, ('paint', 'carbon'), B.FLAP); flap.location = P(*B.FLAP)
f0, r0 = B.build_wheel('front0', 0, B.RF, B.WF), B.build_wheel('rear0', 0, B.RR, B.WR); f1, r1 = B.build_wheel('front1', 1, B.RF, B.WF), B.build_wheel('rear1', 1, B.RR, B.WR)
g0, g1 = (make('guard%d' % i, [B.guard(s)], 45, ('carbon',)) for i, s in enumerate((1, -1)))
glass = make('glass', [B.glass()], 40, ('carbon',)); glass.data.materials[0] = material('glass'); lamp = make('lamp', [B.lamp()], 40, ('carbon',)); lamp.data.materials[0] = material('lamp')

# ---------------------------------------------------------------- the steering wheel

wb = solid('wb', C.wheel_body, (-0.145, -0.090, -0.026), (0.145, 0.092, 0.024), 0.0032, 5200, 'carbon', lambda p, n: np.tile(CARBON, (len(p), 1)))
for q in wb.data.polygons:
    for li in q.loop_indices: v = wb.data.vertices[wb.data.loops[li].vertex_index].co; wb.data.uv_layers['UVMap'].data[li].uv = (v.x, v.z)
trim = make('trim', [C.wheel_trim(0)], 40, ('carbon', 'soft')); face = make('face', [C.wheel_face(), C.screen()], 40, ('face', 'screen'))
wheel = join('wheel', [wb, trim, C.grips(), face]); wheel.location = P(K.WHEEL[2], K.WHEEL[0], K.WHEEL[1]); wheel.rotation_euler = (K.TILT, 0, 0); say('wheel', tris(wheel))

# ---------------------------------------------------------------- the driver

def weights(p, n):
    """Hand, forearm, upper arm: how much each carries a corner along."""
    q = K.to_wheel(p); h = 1 - ramp(0.05, 0.95, along(q, K.WRIST, K.CUFF)); a = along(p, K.ELBOW, K.W_CAR) * np.linalg.norm(K.W_CAR - K.ELBOW); b = along(p, K.ELBOW, K.SHOULDER) * np.linalg.norm(K.SHOULDER - K.ELBOW); u = ramp(-0.05, 0.05, b - a) * (h <= 0); return np.stack([h, (1 - h) * (1 - u), (1 - h) * u], 1)
lo, hi = K.to_car(np.array([[x, y, z] for x in (K.GRIP - 0.045, K.GRIP + 0.075) for y in (-0.085, 0.095) for z in (-0.165, 0.060)])).min(0), K.to_car(np.array([[x, y, z] for x in (K.GRIP - 0.045, K.GRIP + 0.075) for y in (-0.085, 0.095) for z in (-0.165, 0.060)])).max(0)
fine = 0.0040 if QUICK else 0.0024
glove = solid('glove', K.glove, lo, hi, fine, 6400, 'suit', weights); sleeve = solid('sleeve', K.sleeve, (0.09, 0.37, -0.37), (0.27, 0.66, 0.33), 0.0060, 2600, 'suit', weights); chest = solid('chest', K.torso, (-0.29, 0.27, -0.40), (0.29, 0.76, 0.60), 0.0120, 2200, 'suit')
say('glove', tris(glove), 'sleeve', tris(sleeve)); unwrap([glove, sleeve, chest]); size = 512 if QUICK else 1024
# drawn at twice the size and shrunk: soft edges between the cloths
img = picture([glove, sleeve, chest], [K.glove, K.sleeve, K.torso], size * 2, lambda k, p, n: (K.glove_look, K.sleeve_look, K.torso_look)[k](p, n)); img = img.reshape(size, 2, size, 2, 3).mean((1, 3)); png = os.path.join(bpy.app.tempdir, 'suit.png'); save(img, png)
subprocess.run(['python3', '-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2], quality=86, method=6)', png, os.path.join(OUT, 'suit.webp')], check=True); say('suit.webp')

def thin(ob, ratio): d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = ratio; d.use_collapse_triangulate = True; apply(ob)
def field_both(f): return lambda p: f(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1))
def two(name, obs, fields, ratio):
    done = []
    for o, f in zip(obs, fields):
        c = copy(o, 'c'); 
        if ratio < 1: thin(c, ratio)
        shade(c, f, weights); m = copy(c, 'm'); bm = bmesh.new(); bm.from_mesh(m.data)
        for v in bm.verts: v.co.x = -v.co.x
        bmesh.ops.reverse_faces(bm, faces=bm.faces); bm.to_mesh(m.data); bm.free(); shade(m, field_both(f), lambda p, n: weights(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1), n)); done += [c, m]
    return join(name, done)
arms = two('arms', [glove, sleeve], [K.glove, K.sleeve], 1.0); crew = two('crew', [glove, sleeve], [K.glove, K.sleeve], 0.17)
for o in (glove, sleeve): bpy.data.objects.remove(o)
shell = solid('shell', K.helmet, (-0.140, 0.665, -0.325), (0.140, 0.945, 0.005), 0.0048, 5200, 'helmet')
for q in shell.data.polygons:
    for li in q.loop_indices: v = shell.data.vertices[shell.data.loops[li].vertex_index].co; shell.data.uv_layers['UVMap'].data[li].uv = (-v.y, 1 - v.z)
yoke = solid('yoke', K.brace, (-0.12, 0.58, -0.38), (0.12, 0.77, -0.15), 0.0080, 900, 'soft', lambda p, n: np.tile((0.05, 0.05, 0.055), (len(p), 1))); head = join('head', [shell, yoke]); say('driver', tris(arms), tris(crew), tris(head), tris(chest))

# far versions wear a plain head and arms of their own
for b, r in ((b1, 0.16), (b2, 0.05)):
    h, c, w = copy(head, 'h'), copy(crew, 'c'), copy(wheel, 'w'); w.data.transform(w.matrix_basis); w.matrix_basis.identity(); f = copy(flap, 'f'); f.data.transform(f.matrix_basis); f.matrix_basis.identity()
    thin(h, r); thin(c, r * 2); thin(w, r * 0.5); keep = b.name; bpy.data.objects.remove(w)
    for q in c.data.polygons: q.use_smooth = True
    join(keep, [b, h, c] + ([f] if keep == 'body2' else [])); 
    if keep == 'body1': bpy.data.objects.remove(f)
bpy.context.view_layer.update()

# ---------------------------------------------------------------- light and shadow baked in, and out

def wheels_at():
    out = []
    for s in (1, -1):
        for src, l, w, r in ((f1, B.FRONT, B.TF, B.RF), (r1, B.REAR, B.TR, B.RR)): o = copy(src, 'tmp'); o.location = P(l, s * w, r); o.scale = (s, 1, 1); out.append(o)
    bpy.context.view_layer.update(); return out
if not QUICK or '--ao' in sys.argv:
    tmp = wheels_at(); occlude(b0, [flap, wheel, head] + tmp, 0.75, 0.80, 48); occlude(b1, tmp, 0.75, 0.80, 32); occlude(b2, tmp, 0.75, 0.80, 24); occlude(flap, [b0], 0.5, 0.7, 40, ground=False); occlude(wheel, [], 0.05, 0.6, 40, ground=False); occlude(head, [b0], 0.4, 0.7, 32, ground=False)
    for o in tmp: bpy.data.objects.remove(o)
    say('light')
keep = [b0, b1, b2, flap, wheel, glass, lamp, f0, r0, f1, r1, g0, g1, head, chest, crew, arms]
for o in list(bpy.data.objects):
    if o not in keep: bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='SELECT')
for o in keep:
    if len(o.data.color_attributes): o.data.color_attributes.active_color = o.data.color_attributes['Col']; o.data.color_attributes.render_color_index = 0
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'car.glb'), export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_normals=True, export_texcoords=True, export_colors=True, export_materials='EXPORT', export_image_format='NONE')
say('corners', pack(os.path.join(OUT, 'car.glb'))); say('car.glb', os.path.getsize(os.path.join(OUT, 'car.glb')) // 1024, 'KB', {o.name: tris(o) for o in keep})
