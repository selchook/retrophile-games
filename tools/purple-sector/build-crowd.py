"""Purple Sector's spectators: eight of the studio's own figures (Istanbul Drive's people.glb, tools/istanbul-drive/build-people.py)
in 21 moments of a day at the races, each seen from three sides, lit in Cycles and laid out on one sheet.

    blender -b -noaudio --python tools/purple-sector/build-crowd.py -- <public/assets/ayvago> [--quick]

Writes purple-sector/
  crowd.webp       r  what the sky gives a dot, g  a sun from the left, b  a sun from the right (roots), a  the outline
  crowd-kind.webp  r  shirt, g  skin, b  hair or cap; none of them: trousers, shoes (half the size): the game dyes them
A cell is 64 x 128. Rows: a figure (0 ... 7) takes two rows of 32: three sides times 21 moments (crowd.ts holds the same list).
"""
import json, math, os, re, shutil, struct, sys, tempfile
import bpy
import numpy as np
from PIL import Image
sys.dont_write_bytecode = True
ARGS = sys.argv[sys.argv.index('--') + 1:]; ROOT = ARGS[0]; QUICK = '--quick' in ARGS; SRC = os.path.join(ROOT, 'istanbul-drive'); OUT = os.path.join(ROOT, 'purple-sector'); HERE = os.path.dirname(os.path.abspath(__file__))
FIG = open(os.path.join(HERE, '../../games/istanbul-drive/figures.ts')).read()
BONES = re.findall(r"'(\w+)'", re.search(r'BONES = \[(.*?)\]', FIG).group(1)); at = {n: i for i, n in enumerate(BONES)}
UP = dict(waist='pelvis', chest='waist', neck='chest', head='neck', claL='chest', claR='chest', uarL='claL', uarR='claR', farL='uarL', farR='uarR', hanL='farL', hanR='farR', thiL='pelvis', thiR='pelvis', calL='thiL', calR='thiR', fooL='calL', fooR='calR', balL='fooL', balR='fooR', sktF='pelvis', sktB='pelvis')
JOINTS = {n: np.array(json.loads(j)).reshape(-1, 3) for n, j in re.findall(r"(\w+): \{ tall: [\d.]+, joints: (\[.*?\]) \}", FIG)}

# ---------------------------------------------------------------- the figures
raw = open(os.path.join(SRC, 'people.glb'), 'rb').read(); n = struct.unpack('<I', raw[12:16])[0]; G = json.loads(raw[20:20 + n]); BIN = raw[20 + n + 8:]
def acc(i):
    a = G['accessors'][i]; v = G['bufferViews'][a['bufferView']]; t = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); w = np.dtype(t).itemsize * k; s = v.get('byteStride', w); m = a['count']; b = np.frombuffer(BIN, np.uint8, s * (m - 1) + w, o)
    x = np.lib.stride_tricks.as_strided(b, (m, w), (s, 1)).copy().view(t).reshape(m, k).astype(float); return x / {np.int8: 127, np.uint8: 255, np.int16: 32767, np.uint16: 65535}[t] if a.get('normalized') else x
class Figure:
    def __init__(self, name):
        o = next(q for q in G['nodes'] if q.get('name') == name); p = G['meshes'][o['mesh']]['primitives'][0]; A = p['attributes']
        self.v = acc(A['POSITION']) * o['scale'][0]; self.uv = acc(A['TEXCOORD_0']); self.t = acc(p['indices']).astype(int).reshape(-1, 3); self.kind = np.round(acc(A['COLOR_0'])[:, 0] * 255 / 32).astype(int); self.w = np.zeros((len(self.v), len(BONES)))
        for q in range(4): np.add.at(self.w, (np.arange(len(self.v)), acc(A['JOINTS_0'])[:, q].astype(int)), acc(A['WEIGHTS_0'])[:, q])
        self.w /= self.w.sum(1, keepdims=True); self.J = JOINTS[name]; self.n = acc(A['NORMAL'])
        head = (self.w[:, at['head']] > .8); h = self.v[head]; self.crown = h[:, 1].max(); up = h[h[:, 1] > self.J[at['head'], 1] + .06]; self.head = (up[:, 0].min(), up[:, 0].max(), up[:, 2].min(), up[:, 2].max())
    def add(self, v, t, kind, bone):
        """A thing worn or held: moves with one bone; bright and dark by its own colour."""
        k = len(self.v); self.v = np.concatenate([self.v, v]); self.t = np.concatenate([self.t, t + k]); self.kind = np.concatenate([self.kind, np.full(len(v), kind)]); w = np.zeros((len(v), len(BONES))); w[:, at[bone]] = 1; self.w = np.concatenate([self.w, w]); self.uv = np.concatenate([self.uv, np.full((len(v), 2), -1.)]); self.n = np.concatenate([self.n, np.zeros((len(v), 3))])

def ring(n): a = np.arange(n) / n * 2 * np.pi; return np.stack([np.sin(a), np.cos(a)], 1)
def cap(f):
    """A cap with a peak, fitted over the hair."""
    x0, x1, z0, z1 = f.head; cx, cz, rx, rz = (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + .008, (z1 - z0) / 2 + .008; top, low = f.crown + .012, f.crown - .098; V, T = [], []; R = ring(24); m = 7
    for i in range(m): a = i / (m - 1) * np.pi / 2; r, y = np.cos(a) ** .8, low + (top - low) * np.sin(a); V += [[cx + q[0] * rx * r, y + (.016 * q[1] if i == 0 else 0), cz + q[1] * rz * r] for q in R]
    for i in range(m - 1): T += [[i * 24 + j, i * 24 + (j + 1) % 24, (i + 1) * 24 + (j + 1) % 24] for j in range(24)] + [[i * 24 + j, (i + 1) * 24 + (j + 1) % 24, (i + 1) * 24 + j] for j in range(24)]
    k = len(V)
    for d, dy in ((0, .006), (.085, -.012)):
        for y in (0, .006): V += [[cx + np.sin(a) * rx * (1 if d == 0 else .86), low + .012 + dy + y - .018 * np.sin(a) ** 2, cz + (np.cos(a) * rz + d * max(.0, np.cos(a) ** .6))] for a in np.linspace(-1.15, 1.15, 11)]
    for a, b in ((0, 22), (11, 33)): T += [[k + a + j, k + a + j + 1, k + b + j + 1] for j in range(10)] + [[k + a + j, k + b + j + 1, k + b + j] for j in range(10)]
    T += [[k + 22 + j, k + 23 + j, k + 34 + j] for j in range(10)] + [[k + 22 + j, k + 34 + j, k + 33 + j] for j in range(10)]; f.add(np.array(V), np.array(T), 9, 'head')
def muffs(f):
    """Ear defenders: a band over the head and two shells."""
    x0, x1, z0, z1 = f.head; cx, cz, rx = (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + .016; ear = f.J[at['head'], 1] + .062; V, T = [], []; h = f.crown + .016 - ear
    for a in np.linspace(-np.pi / 2, np.pi / 2, 15): V += [[cx + np.sin(a) * rx, ear + np.cos(a) * h, cz + d] for d in (-.014, .014)]
    for i in range(14): T += [[i * 2, i * 2 + 1, i * 2 + 3], [i * 2, i * 2 + 3, i * 2 + 2]]
    for s in (1, -1):
        k = len(V); R = ring(12)
        for d, r in ((-.012, .036), (.022, .036), (.032, .022), (.033, .001)): V += [[cx + s * (rx + d), ear + q[1] * r * 1.2, cz + q[0] * r] for q in R]
        for i in range(3): T += [[k + i * 12 + j, k + i * 12 + (j + 1) % 12, k + (i + 1) * 12 + (j + 1) % 12] for j in range(12)] + [[k + i * 12 + j, k + (i + 1) * 12 + (j + 1) % 12, k + (i + 1) * 12 + j] for j in range(12)]
    f.add(np.array(V), np.array(T), 10, 'head')

# ---------------------------------------------------------------- how a body is posed (as games/istanbul-drive/gait.ts: +z ahead, +x to the left)
def rot(x=0, y=0, z=0): # degrees; Ry Rx Rz
    x, y, z = np.radians([x, y, z]); cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z); return np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
def frame(d, p): d = d / np.linalg.norm(d); a = p - d * (p @ d); a /= max(np.linalg.norm(a), 1e-9); return np.stack([d, a, np.cross(d, a)], 1)
def carry(d, p, e, q): return frame(e, q) @ frame(d, p).T
def pose(f, m):
    """m: trunk (lean, turn, tilt), head (nod, turn, tilt), hands: a wrist's place from the middle of the shoulders, as shares of an arm (out, up, ahead), and where the palm looks; sit; hop (heels up)."""
    J = f.J; R = {}; P = {}; k = J[at['thiL'], 1] / .93; lean, turn, tilt = m.get('trunk', (2, 0, 0)); sit = m.get('sit', 0); R['pelvis'] = rot(-8 if sit else lean * .3, turn * .4, 0); R['waist'] = rot(lean * .7 - (4 if sit else 0), turn * .7, tilt * .6); R['chest'] = rot(lean, turn, tilt)
    n, ht, hs = m.get('head', (0, 0, 0)); R['neck'] = rot(lean * .5 + n * .4, turn + ht * .45, hs * .4); R['head'] = rot(n, turn + ht, hs); y = .47 if sit else J[at['pelvis'], 1] - (0 if m.get('hop') else .006) + m.get('hop', 0) * .05; P['pelvis'] = np.array([m.get('shift', 0) * .02, y, J[at['pelvis'], 2]])
    def hang(b): u = UP[b]; P[b] = P[u] + R[u] @ (J[at[b]] - J[at[u]])
    for b in ('waist', 'chest', 'neck', 'head', 'claL', 'claR', 'thiL', 'thiR', 'sktF', 'sktB'): hang(b)
    for i, e in enumerate('LR'):
        s = 1 - 2 * i; T, C, F, B = 'thi' + e, 'cal' + e, 'foo' + e, 'bal' + e; h = P[T]; ankle = J[at[F]]; apart = m.get('feet', 1.15)
        a = np.array([ankle[0] * apart * (1.25 if sit else 1), ankle[1] + m.get('hop', 0) * .07, (J[at[T], 2] + .40 * k + .05 * s * m.get('step', 0)) if sit else ankle[2] + .035 * s * m.get('step', 1)]); L1, L2 = np.linalg.norm(J[at[C]] - J[at[T]]), np.linalg.norm(ankle - J[at[C]]); d = a - h; l = min(np.linalg.norm(d), (L1 + L2) * .999); a = h + d / np.linalg.norm(d) * l; d = (a - h) / l
        pole = np.array([.16 * s, 0, 1.]); q = pole - d * (pole @ d); q /= np.linalg.norm(q); al = (L1 * L1 - L2 * L2 + l * l) / (2 * l); K = h + d * al + q * math.sqrt(max(0, L1 * L1 - al * al)); z = np.array([0, 0, 1.])
        R[T] = carry(J[at[C]] - J[at[T]], z, K - h, pole); R[C] = carry(ankle - J[at[C]], z, a - K, pole); P[C], P[F] = K, a; R[F] = rot(m.get('hop', 0) * 24, 8 * s, 0); hang(B); R[B] = rot(0, 8 * s, 0)
    lift = 84 if sit else 0; R['sktF'] = rot(-lift, 0, 0); R['sktB'] = rot(-50 if sit else 0, 0, 0)
    for i, e in enumerate('LR'):
        s = 1 - 2 * i; w = m['hands'][i]; C, U, F, H = 'cla' + e, 'uar' + e, 'far' + e, 'han' + e; LA = np.linalg.norm(J[at[F]] - J[at[U]]); LB = np.linalg.norm(J[at[H]] - J[at[F]]); arm = LA + LB
        mid = P['chest'] + R['chest'] @ ((J[at['uarL']] + J[at['uarR']]) / 2 - J[at['chest']]); raise_ = np.clip(w[1] + .15, 0, 1.1); R[C] = R['chest'] @ rot(0, 0, s * 26 * raise_); hang(U); S = P[U]
        W = mid + R['chest'] @ (np.array([w[0] * s, w[1], w[2]]) * arm); d = W - S; l = np.clip(np.linalg.norm(d), .3 * arm, .992 * arm); d /= np.linalg.norm(d); W = S + d * l; o = R['chest'] @ np.array(w[4] if len(w) > 4 else (s * (.75 if w[1] > .2 else .55), -1. if w[1] < .55 else -.25, -.25 if w[1] < .55 else .35)); q = o - d * (o @ d); q /= np.linalg.norm(q)
        al = (LA * LA - LB * LB + l * l) / (2 * l); K = S + d * al + q * math.sqrt(max(0, LA * LA - al * al)); R[U] = carry(J[at[F]] - J[at[U]], np.array([0, 0, 1.]), K - S, (W - K) + d * .01 - q * .3); palm = R['chest'] @ np.array([w[3][0] * s, w[3][1], w[3][2]]); R[F] = carry(J[at[H]] - J[at[F]], np.array([-s * 1., 0, 0]), W - K, palm); P[F], P[H] = K, W
        reach = J[at[H]] + np.array([0, -.08, .02]) - J[at[H]]; R[H] = carry(reach, np.array([-s * 1., 0, 0]), (W - K) / LB + R['chest'] @ np.array(w[5] if len(w) > 5 else (0, 0, 0)), palm)
    v = np.zeros_like(f.v)
    for b, i in at.items():
        g = f.w[:, i] > 0
        if g.any(): v[g] += f.w[g, i, None] * ((f.v[g] - J[i]) @ R[b].T + P[b])
    return v, P, R

IN, FW, DN = (-1, 0, 0), (0, 0, 1), (0, -1, 0) # where a palm looks: to the middle, ahead, down
M = []
def h(*a): return tuple(a)
CROSS = [h(-.18, -.42, .40, IN, (1., -.6, .1)), h(-.22, -.36, .46, IN, (-1., -.6, .1))]
# seated: hands on the knees, elbows on the knees, clapping (apart, together)
M += [dict(sit=1, trunk=(4, 0, 0), head=(2, 0, 0), hands=[h(.24, -.74, .56, DN), h(.20, -.70, .60, DN)], step=1), dict(sit=1, trunk=(24, 4, 0), head=(-2, 0, 3), hands=[h(.02, -.66, .52, IN), h(.06, -.70, .50, IN)]),
      dict(sit=1, trunk=(7, 0, 0), head=(0, 0, 0), hands=[h(.24, -.28, .52, IN), h(.24, -.28, .52, IN)]), dict(sit=1, trunk=(8, 0, 0), head=(1, 0, 0), hands=[h(.04, -.24, .58, IN), h(.04, -.24, .58, IN)])]
# standing: arms crossed, a hand over the eyes, filming, clapping (apart, together)
M += [dict(trunk=(1, 0, 0), head=(2, 0, 0), hands=CROSS), dict(trunk=(3, 6, 0), head=(-2, 4, 0), hands=[h(.36, -.93, .10, IN), h(.10, .26, .36, DN, (-1., -.5, .2), (.5, 0, .2))], shift=1), dict(trunk=(0, 0, 0), head=(-3, 0, 0), hands=[h(.12, .20, .60, IN), h(.12, .20, .60, IN)], phone=1),
      dict(trunk=(4, 0, 0), head=(0, 0, 0), hands=[h(.30, .02, .54, IN), h(.30, .02, .54, IN)]), dict(trunk=(5, 0, 0), head=(1, 0, 0), hands=[h(.04, .06, .60, IN), h(.04, .06, .60, IN)])]
# cheering: both arms from the shoulders to over the head and back
M += [dict(trunk=(5, 0, 0), head=(-6, 0, 0), hands=[h(.56, .16, .34, FW), h(.56, .12, .36, FW)]), dict(trunk=(0, 3, 1), head=(-10, 0, 0), hands=[h(.84, .58, .24, FW), h(.76, .52, .26, FW)], hop=.4), dict(trunk=(-4, 4, 2), head=(-13, 0, 2), hands=[h(.90, .92, .10, FW), h(.80, .88, .14, FW)], hop=1),
      dict(trunk=(-5, 0, -1), head=(-13, 0, -2), hands=[h(.62, 1.08, .06, FW), h(.86, .96, .08, FW)], hop=1), dict(trunk=(-1, -3, -2), head=(-9, 0, 0), hands=[h(.80, .66, .20, FW), h(.90, .66, .18, FW)], hop=.4)]
# one arm waves, the other hangs or is on the hip
HIP = h(.44, -.74, .06, IN, (1., -.1, -.5))
M += [dict(trunk=(0, -4, a), head=(-6, 0, -a), hands=[HIP, h(o, .90 - abs(o - .45) * .3, .16, FW)], shift=1) for o, a in ((.10, -4), (.46, 0), (.82, 5))]
# a flag held in both hands, from the right to the left: the left hand low on the pole, the right one higher (crowd.ts: POLE)
M += [dict(trunk=(1, 6 * t, 0), head=(-6, 0, 0), hands=[h(.10 * t, -.25, .58, IN), h(-.42 * t, .16, .58, IN)]) for t in (-1, -.34, .34, 1)]
SIZE = [1.70] * 4 + [1.92] * 5 + [2.44] * 12; SIDES = (0, 38, 76); CW, CH = 64, 128
assert len(M) == 21

def box(c, s, R): # eight corners and their faces
    q = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]) * np.array(s) / 2; F = [[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]]; return q @ R.T + c, np.array(F)

# ---------------------------------------------------------------- the picture
S = bpy.context.scene; bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; W, H = 32 * CW, 16 * CH; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.render.resolution_x, S.render.resolution_y = W, H; S.render.film_transparent = True; S.cycles.use_denoising = False; S.view_settings.view_transform = 'Raw'; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_depth = '32'; S.render.image_settings.color_mode = 'RGBA'; S.cycles.max_bounces = 3; S.cycles.filter_width = 1.1; S.render.threads_mode = 'AUTO'
pic = bpy.data.images.load(os.path.join(SRC, 'people.webp')); pic.colorspace_settings.name = 'Non-Color'
def material():
    m = bpy.data.materials.new('m'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = t.nodes.new; L = t.links.new; out = N('ShaderNodeOutputMaterial'); uv = N('ShaderNodeUVMap'); uv.uv_map = 'uv'; im = N('ShaderNodeTexImage'); im.image = pic; L(uv.outputs[0], im.inputs[0]); bw = N('ShaderNodeRGBToBW'); L(im.outputs[0], bw.inputs[0])
    sq = N('ShaderNodeMath'); sq.operation = 'MULTIPLY'; L(bw.outputs[0], sq.inputs[0]); L(bw.outputs[0], sq.inputs[1]); tw = N('ShaderNodeAttribute'); tw.attribute_name = 'tone'; sp = N('ShaderNodeSeparateColor'); L(tw.outputs[0], sp.inputs[0]) # r: 1 the picture counts, g: a colour of its own
    a = N('ShaderNodeMath'); a.operation = 'MULTIPLY_ADD'; a.inputs[1].default_value = 1.0; mul = N('ShaderNodeMath'); mul.operation = 'MULTIPLY'; L(sq.outputs[0], mul.inputs[0]); L(sp.outputs[0], mul.inputs[1]); L(mul.outputs[0], a.inputs[0]); L(sp.outputs[1], a.inputs[2]); d = N('ShaderNodeBsdfDiffuse'); L(a.outputs[0], d.inputs[0]); kind = N('ShaderNodeAttribute'); kind.attribute_name = 'kind'; em = N('ShaderNodeEmission'); L(kind.outputs[0], em.inputs[0]); L(d.outputs[0], out.inputs[0]); return m, t, d, em, out
MAT, TREE, DIFF, EMIT, OUTN = material()
def put(v, t, uv, tone, kind, at3, size):
    me = bpy.data.meshes.new('p'); v = v * (2 / size); q = np.stack([v[:, 0] + at3[0], -v[:, 2] + at3[2], v[:, 1] + at3[1]], 1); me.vertices.add(len(q)); me.vertices.foreach_set('co', q.reshape(-1)); me.loops.add(len(t) * 3); me.loops.foreach_set('vertex_index', t.reshape(-1)); me.polygons.add(len(t)); me.polygons.foreach_set('loop_start', np.arange(len(t)) * 3); me.polygons.foreach_set('loop_total', np.full(len(t), 3)); me.polygons.foreach_set('use_smooth', np.ones(len(t), bool)); me.update()
    u = me.uv_layers.new(name='uv'); w = uv[t.reshape(-1)].copy(); w[:, 1] = 1 - w[:, 1]; u.data.foreach_set('uv', w.reshape(-1))
    for name, c in (('tone', tone), ('kind', kind)): l = me.attributes.new(name, 'FLOAT_COLOR', 'POINT'); l.data.foreach_set('color', np.concatenate([c, np.ones((len(c), 1))], 1).reshape(-1))
    me.materials.append(MAT); o = bpy.data.objects.new('p', me); S.collection.objects.link(o)
CAST = ['hoodie', 'shirt', 'jeans', 'runner', 'dress', 'elder', 'jogger', 'coat']; CAPS = ('shirt', 'jeans', 'runner', 'elder')
for i, name in enumerate(CAST):
    f = Figure(name)
    if name in CAPS: cap(f)
    if name in ('jogger', 'hoodie'): muffs(f)
    k = f.kind; tone = np.zeros((len(k), 3)); tone[:, 0] = np.where(k < 8, 2.0, 0); tone[k == 9, 1] = .8; tone[k == 10, 1] = .8; hair = k == 1; tone[hair, 0] = 2.4
    kind = np.zeros((len(k), 3)); kind[k == 2, 0] = 1; kind[k == 0, 1] = 1; kind[(k == 1) | (k == 9), 2] = 1; kind[k == 10, 0] = 1; kind[(k == 4) & (f.w[:, at['chest']] + f.w[:, at['uarL']] + f.w[:, at['uarR']] + f.w[:, at['farL']] + f.w[:, at['farR']] > .5), 0] = 1; kind[(k == 4) & (f.w[:, at['head']] > .5), 1] = 1
    if name in CAPS: # under a cap no hair stands out over it
        x0, x1, z0, z1 = f.head; up = hair & (f.v[:, 1] > f.crown - .10); f.v[up, 0] = (x0 + x1) / 2 + (f.v[up, 0] - (x0 + x1) / 2) * .93; f.v[up, 2] = (z0 + z1) / 2 + (f.v[up, 2] - (z0 + z1) / 2) * .93; f.v[up, 1] -= .012
    for j, m in enumerate(M):
        v, P, R = pose(f, m)
        if m.get('phone'): c = (P['hanL'] + P['hanR']) / 2 + R['chest'] @ np.array([0, .10, .03]); b, bt = box(c, (.155, .078, .012), R['head']); t2 = np.concatenate([f.t, bt + len(v)]); v = np.concatenate([v, b]); uv = np.concatenate([f.uv, np.full((8, 2), -1.)]); to = np.concatenate([tone, np.tile([0, .02, 0], (8, 1))]); ki = np.concatenate([kind, np.zeros((8, 3))])
        else: t2, uv, to, ki = f.t, f.uv, tone, kind
        for a, side in enumerate(SIDES):
            cell = i * 64 + a * 21 + j; cx, cy = cell % 32, cell // 32; q = (v - [0, 0, .15 if m.get('sit') else 0]) @ rot(0, side, 0).T; put(q, t2, uv, to, ki, (cx - 16 + .5, (15 - cy) * 2 - 16 + .035, ((cx % 4) + 4 * (cy % 2)) * 44), SIZE[j])
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 32; cam.clip_end = 2000; co = bpy.data.objects.new('c', cam); co.location = (0, -100, 0); co.rotation_euler = (math.pi / 2, 0, 0); S.collection.objects.link(co); S.camera = co
world = bpy.data.worlds.new('w'); S.world = world; world.use_nodes = True; bg = world.node_tree.nodes['Background']; NT = world.node_tree
# the sky: full from above, half from below (steps, shirts and grass throw some back)
geo = NT.nodes.new('ShaderNodeTexCoord'); sx = NT.nodes.new('ShaderNodeSeparateXYZ'); mr = NT.nodes.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1; mr.inputs[2].default_value = 1; mr.inputs[3].default_value = .30; mr.inputs[4].default_value = 1.25; NT.links.new(geo.outputs['Generated'], sx.inputs[0]); NT.links.new(sx.outputs[2], mr.inputs[0]); NT.links.new(mr.outputs[0], bg.inputs[1]); bg.inputs[0].default_value = (1, 1, 1, 1)
sun = bpy.data.lights.new('s', 'SUN'); sun.angle = .05; so = bpy.data.objects.new('s', sun); S.collection.objects.link(so); tmp = tempfile.mkdtemp()
def shoot(name, spp):
    S.cycles.samples = 4 if QUICK else spp; S.render.filepath = os.path.join(tmp, name + '.exr'); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(S.render.filepath); a = np.empty(W * H * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(H, W, 4)[::-1].astype(float)
sun.energy = 0; sky = shoot('sky', 160); link = [l for l in NT.links if l.to_socket == bg.inputs[1]][0]; NT.links.remove(link); bg.inputs[1].default_value = 0; sun.energy = math.pi
def aim(az, el): d = np.array([math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)]); from mathutils import Vector; so.rotation_euler = Vector(d).to_track_quat('Z', 'Y').to_euler()
aim(math.radians(-52), math.radians(40)); left = shoot('left', 72); aim(math.radians(52), math.radians(40)); right = shoot('right', 72); sun.energy = 0; TREE.links.new(EMIT.outputs[0], OUTN.inputs[0]); kinds = shoot('kinds', 16)

# ---------------------------------------------------------------- the sheets
al = np.clip(sky[..., 3], 0, 1); un = lambda x: x[..., :3] / np.maximum(x[..., 3:], 1e-4); L = np.stack([un(sky)[..., 0], un(left)[..., 0], un(right)[..., 0]], -1); K = np.clip(un(kinds), 0, 1)
print('LEVELS', [np.percentile(L[al > .9][:, i], [5, 50, 95]).round(3).tolist() for i in range(3)])
def bleed(rgb, a):
    """The colours run on under the clear dots, so that the small copies keep no dark rim."""
    acc, wt = rgb * a[..., None], a.copy(); fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.fftfreq(a.shape[1])[None]
    for rad in (1.2, 3, 7): bl = lambda z: np.maximum(0, np.fft.ifft2(np.fft.fft2(z) * np.exp(-2 * (np.pi * rad) ** 2 * (fx ** 2 + fy ** 2))).real); k0 = .02 / rad; acc = acc + np.stack([bl(rgb[..., k] * a) for k in range(3)], -1) * k0; wt = wt + bl(a) * k0
    return np.where(a[..., None] > .6, rgb, acc / np.maximum(wt, 1e-6)[..., None])
full = bleed(np.sqrt(np.clip(L, 0, 1)), np.where(al > .35, al, 0)); im = Image.fromarray(np.round(np.dstack([full, al]) * 255).clip(0, 255).astype(np.uint8), 'RGBA'); im.save(os.path.join(OUT, 'crowd.webp'), quality=62, alpha_quality=80, method=6, exact=True)
k2 = bleed(K, np.where(al > .35, al, 0)); Image.fromarray(np.round(k2 * 255).clip(0, 255).astype(np.uint8)).resize((W // 2, H // 2), Image.BOX).save(os.path.join(OUT, 'crowd-kind.webp'), quality=88, method=6); shutil.rmtree(tmp); print('SHEETS', os.path.getsize(os.path.join(OUT, 'crowd.webp')), os.path.getsize(os.path.join(OUT, 'crowd-kind.webp')))
