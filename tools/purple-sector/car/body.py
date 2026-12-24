"""Purple Sector's car: bodywork, wings, floor, suspension and wheels, for one level of detail at a time.
D: 0 = near, 1 = middle, 2 = far."""
import math
import numpy as np
from .shapes import *

FRONT, REAR = 1.72, -1.62        # axles
RF, RR = 0.358, 0.360            # tyre radii
WF, WR = 0.305, 0.395            # tyre widths
TF, TR = 0.812, 0.772            # half tracks (to the tyres' middle)
n3 = lambda D, a, b, c: (a, b, c)[D]

# The proportions follow the published rules for such cars, not any one of them: a deck about 0.59 m up over the
# front axle and 0.65 m at the dashboard, a nose at least 0.30 m wide where it meets the chassis and 0.20 m at its
# blunt tip, which stands 1.2 m ahead of the axle.
CHASSIS = [  # l     cw hw     bottom top    mid   et   eb
    (2.9580, 0, 0.018, 0.196, 0.206, 0.50, 2.0, 2.0), (2.9535, 0, 0.056, 0.183, 0.220, 0.50, 2.2, 2.2), (2.9400, 0, 0.093, 0.166, 0.238, 0.50, 2.6, 2.5), (2.9130, 0, 0.117, 0.153, 0.255, 0.50, 3.2, 2.9), (2.850, 0, 0.133, 0.146, 0.284, 0.50, 3.9, 3.4), (2.700, 0, 0.144, 0.152, 0.343, 0.50, 4.5, 3.8),
    (2.450, 0, 0.154, 0.176, 0.430, 0.52, 5.6, 4.0), (2.200, 0, 0.163, 0.204, 0.504, 0.54, 6.2, 4.0), (1.950, 0, 0.172, 0.227, 0.556, 0.56, 6.6, 3.8), (1.720, 0, 0.182, 0.238, 0.586, 0.58, 6.8, 3.6), (1.350, 0, 0.204, 0.236, 0.616, 0.60, 6.6, 3.4), (1.000, 0, 0.234, 0.206, 0.638, 0.62, 6.2, 3.2),
    (0.700, 0, 0.268, 0.165, 0.654, 0.62, 5.6, 3.0), (0.400, 0, 0.304, 0.125, 0.668, 0.62, 4.8, 3.0), (0.100, 0, 0.328, 0.100, 0.688, 0.62, 4.4, 3.0), (-0.200, 0, 0.334, 0.085, 0.714, 0.62, 4.0, 3.0),
    (-0.450, 0, 0.318, 0.080, 0.730, 0.60, 3.2, 3.0), (-0.700, 0, 0.280, 0.080, 0.726, 0.55, 2.6, 3.0), (-1.000, 0, 0.225, 0.085, 0.660, 0.50, 2.4, 2.8), (-1.400, 0, 0.158, 0.100, 0.520, 0.50, 2.3, 2.6), (-1.800, 0, 0.105, 0.150, 0.430, 0.50, 2.2, 2.4)]
def deck(l): return float(np.interp(l, [r[0] for r in CHASSIS[::-1]], [r[4] for r in CHASSIS[::-1]]))      # how high the top is there

def chassis(D):
    p = Part(); loft(p, CHASSIS, n3(D, 80, 38, 17), n3(D, 52, 28, 12)); return p

def opening(n=72, grow=0.0):
    """The cockpit's outline seen from above: narrow at the dashboard, wide at the shoulders."""
    a = 2 * np.pi * np.arange(n) / n; c, s = np.cos(a), np.sin(a); l = 0.050 + np.sign(c) * np.abs(c) ** 0.78 * (0.500 + grow); k = (l + 0.45) / 1.0; w = np.sign(s) * np.abs(s) ** 0.72 * (0.238 + grow) * (1 - 0.14 * np.clip(k, 0, 1) ** 2.4)
    return np.stack([l, w], -1)

def cut_cockpit(ob, D):
    n = n3(D, 72, 40, 16); O = opening(n); V = [P(l, w, 0.30) for l, w in O] + [P(l, w, 1.1) for l, w in O]
    F = [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[k, k + n, (k + 1) % n + n, (k + 1) % n] for k in range(n)]
    if volume(V, F) < 0: F = [f[::-1] for f in F]
    me = bpy.data.meshes.new('cut'); me.from_pydata(V, [], F); cu = bpy.data.objects.new('cut', me); bpy.context.scene.collection.objects.link(cu)
    for m in ('paint', 'carbon'): me.materials.append(material(m))
    for poly in me.polygons: poly.material_index = 1
    ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='CORNER'); me.uv_layers.new(name='UVMap')
    for d in ca.data: d.color = (*BLACK, 1)
    whole = copy(ob, 'whole'); m = ob.modifiers.new('cut', 'BOOLEAN'); m.object = cu; m.operation = 'DIFFERENCE'; m.solver = 'EXACT'
    # the shading of the uncut body, so that the edge does not dent the paint
    t = ob.modifiers.new('n', 'DATA_TRANSFER'); t.object = whole; t.use_loop_data = True; t.data_types_loops = {'CUSTOM_NORMAL'}; t.loop_mapping = 'POLYINTERP_NEAREST'; t.max_distance = 0.004; t.use_max_distance = True
    apply(ob); bpy.data.objects.remove(cu); bpy.data.objects.remove(whole); me = ob.data
    for q in me.polygons:                                   # the inner walls: dull black, seen from the driver's seat
        if q.material_index != 1: continue
        q.material_index = list(me.materials).index(material('soft'))
        for li in q.loop_indices: v = me.vertices[me.loops[li].vertex_index].co; me.uv_layers['UVMap'].data[li].uv = (-v.y, v.x if abs(q.normal.z) > 0.7 else v.z); me.color_attributes['Col'].data[li].color = (0.034, 0.034, 0.038, 1)

COVER = [(-0.640, 0, 0.034, 0.838, 0.882, 0.45, 2.4, 2.6), (-0.470, 0, 0.078, 0.800, 0.938, 0.42, 2.4, 2.8), (-0.442, 0, 0.090, 0.788, 0.953, 0.42, 2.4, 2.8), (-0.436, 0, 0.097, 0.781, 0.960, 0.42, 2.4, 2.8), (-0.446, 0, 0.104, 0.772, 0.967, 0.41, 2.4, 2.8),
         (-0.540, 0, 0.127, 0.690, 0.976, 0.36, 2.2, 2.6), (-0.750, 0, 0.158, 0.540, 0.962, 0.32, 2.0, 2.4), (-1.050, 0, 0.170, 0.420, 0.900, 0.32, 1.9, 2.4), (-1.400, 0, 0.146, 0.350, 0.790, 0.34, 1.9, 2.4), (-1.750, 0, 0.106, 0.330, 0.655, 0.38, 1.9, 2.3), (-2.050, 0, 0.068, 0.355, 0.530, 0.45, 2.0, 2.2), (-2.170, 0, 0.056, 0.375, 0.487, 0.50, 2.0, 2.0)]

def cover(D):
    p = Part(); dark = lambda u, v: (0.05, 0.05, 0.055) if u < 0.088 else (1, 1, 1)
    loft(p, COVER if D < 2 else COVER[3:], n3(D, 50, 24, 9), n3(D, 34, 18, 8), caps=(True, True), colour=dark if D < 2 else None)
    plate(p, [(-1.02, 0.880), (-1.30, 0.905), (-1.72, 0.880), (-1.94, 0.835), (-2.03, 0.760), (-2.06, 0.500), (-1.70, 0.640), (-1.30, 0.780)], 0, 0.009, 'paint', (1, 1, 1), round_=n3(D, 2, 1, 0))
    if D < 2:
        plate(p, [(-0.45, 0.785), (-0.455, 0.955), (-0.60, 0.955), (-0.60, 0.785)], 0, 0.010, 'carbon', DARKER)
        # the camera on the roll hoop, on its stem
        loft(p, [(-0.555, 0, 0.018, 1.004, 1.020, .5, 2.4, 2.4), (-0.580, 0, 0.100, 0.998, 1.026, .5, 3, 3), (-0.625, 0, 0.112, 0.996, 1.027, .5, 3, 3), (-0.690, 0, 0.104, 1.002, 1.022, .5, 3, 3)], n3(D, 9, 5, 3), n3(D, 18, 10, 6)); tube(p, [(-0.63, 0, 0.955, 1.5), (-0.63, 0, 0.985, 1), (-0.63, 0, 1.005, 1)], 0.018, 8, col=DARKER)
    # the exhaust, and the two small pipes beside it
    s = n3(D, 26, 12, 6); lathe(p, [(0, 0.045), (0, 0.055), (0.17, 0.052), (0.172, 0.049), (0.16, 0.046), (0.03, 0.044), (0.03, 0.0)] if D < 2 else [(0, 0.05), (0.17, 0.05)], (-2.12, 0, 0.432), (-1, 0, 0.10), s, colour=[METAL, METAL, METAL, (0.7, 0.62, 0.55), DARKER, BLACK] if D < 2 else [METAL])
    if D == 0:
        for sd in (1, -1): lathe(p, [(0, 0.017), (0.15, 0.017), (0.151, 0.013), (0.05, 0.013), (0.05, 0)], (-2.08, sd * 0.052, 0.388), (-1, 0, 0.06), 12, colour=[METAL, METAL, DARKER, BLACK])
    return p

POD = [(0.120, 0.530, 0.140, 0.450, 0.555, 0.5, 4.0, 4.0), (0.300, 0.536, 0.180, 0.424, 0.585, 0.5, 4.2, 4.0), (0.332, 0.538, 0.192, 0.414, 0.596, 0.5, 4.2, 4.0), (0.339, 0.539, 0.200, 0.406, 0.603, 0.5, 4.2, 4.0), (0.330, 0.540, 0.208, 0.398, 0.610, 0.5, 4.2, 3.8),
       (0.240, 0.545, 0.229, 0.362, 0.624, 0.55, 4.0, 3.4), (0.050, 0.548, 0.245, 0.302, 0.630, 0.58, 3.8, 3.0), (-0.250, 0.540, 0.252, 0.236, 0.610, 0.58, 3.6, 2.8), (-0.550, 0.512, 0.256, 0.186, 0.560, 0.56, 3.4, 2.8), (-0.850, 0.462, 0.252, 0.146, 0.480, 0.52, 3.2, 2.8), (-1.150, 0.395, 0.228, 0.115, 0.375, 0.50, 3.0, 2.8), (-1.420, 0.328, 0.192, 0.096, 0.262, 0.50, 2.8, 2.8), (-1.640, 0.275, 0.150, 0.080, 0.160, 0.50, 2.6, 2.6)]

def pod(D):
    p = Part(); dark = lambda u, v: (0.05, 0.05, 0.055) if u < 0.225 else (1, 1, 1)
    loft(p, POD if D < 2 else POD[3:], n3(D, 48, 24, 9), n3(D, 36, 20, 9), colour=dark if D < 2 else None); return p

def pods(D):
    return pod(D).both()

def mirror(D):
    """A wide, thin housing on a faired arm; the glass is a part of its own."""
    p = Part(); e = 3.6
    loft(p, [(0.735, 0.612, 0.030, 0.694, 0.712, .5, 2.2, 2.2), (0.720, 0.612, 0.078, 0.680, 0.726, .5, 2.6, 2.6), (0.690, 0.612, 0.104, 0.669, 0.738, .5, e, e), (0.645, 0.612, 0.114, 0.664, 0.744, .5, e, e), (0.624, 0.612, 0.115, 0.6635, 0.7445, .5, e, e), (0.620, 0.612, 0.1125, 0.666, 0.742, .5, e, e), (0.625, 0.612, 0.109, 0.669, 0.739, .5, e, e), (0.640, 0.612, 0.108, 0.670, 0.738, .5, e, e)], n3(D, 26, 10, 5), n3(D, 36, 16, 8), caps=(True, True))
    tube(p, [(0.690, 0.225, 0.622, 1.6), (0.690, 0.285, 0.640, 1.25), (0.690, 0.360, 0.664, 1.0), (0.688, 0.440, 0.684, 0.9), (0.685, 0.515, 0.697, 0.9)], 0.017, n3(D, 12, 6, 4), flat=0.42, rows=n3(D, 14, 5, 3), point=True, up=(0, 0, 1))
    if D < 2: tube(p, [(0.665, 0.622, 0.670, 0.9), (0.600, 0.628, 0.640, 1.0), (0.500, 0.628, 0.600, 1.3), (0.330, 0.620, 0.590, 1.3)], 0.013, n3(D, 10, 5, 4), flat=0.5, rows=n3(D, 12, 4, 3), up=(0, 1, 0))
    return p.both()

def glass():
    """The mirrors' faces: a flat patch each, u across (0 = outer edge), v up."""
    p = Part(); O = section(0.1075, 0.6705, 0.7375, .5, 3.6, 3.6, 32, 0.612)
    for s in (1, -1):
        V = [P(0.636, s * w, h) for w, h in O]; uv = [((0.7195 - w) / 0.215, (h - 0.6705) / 0.067) for w, h in O]; f = list(range(32))
        a = Vector(V[0]); nrm = (Vector(V[8]) - a).cross(Vector(V[16]) - a)
        if nrm.y < 0: f = f[::-1]; uv = uv[::-1]             # it looks back at the driver (+y in Blender)
        p.add(V, [f], [uv], 'carbon', (1, 1, 1) if s > 0 else (0, 0, 0))
    return p

def halo(D):
    """One smooth piece: the ring, its feet and the pillar melted together (near only), else bars."""
    ring = []
    for i in range(33):
        a = math.pi * i / 32; s = math.sin(a); ring.append((-0.300 + 0.760 * s ** 0.80, 0.292 * math.cos(a) * (1 - 0.06 * s ** 4), 0.808 + 0.082 * s ** 0.9, 1.0 + 0.16 * s ** 6))
    foot = lambda s: [(-0.560, s * 0.262, 0.690, 1.5), (-0.470, s * 0.276, 0.735, 1.25), (-0.380, s * 0.287, 0.778, 1.05)]
    path = foot(1) + ring + foot(-1)[::-1]; pil = [(0.445, 0, 0.882, 1.30), (0.500, 0, 0.846, 0.85), (0.575, 0, 0.782, 0.62), (0.645, 0, 0.716, 0.60), (0.705, 0, 0.672, 0.78), (0.750, 0, 0.645, 1.30)]
    p = Part(); k = n3(D, 18, 9, 5)
    tube(p, path, 0.0285, k, flat=0.86, rows=n3(D, 90, 30, 12), up=(0, 0, 1)); tube(p, pil, 0.026, k, flat=1.0, rows=n3(D, 24, 8, 4), up=(0, 1, 0)); return p

def melt(ob, size, smooth, keep):
    """Turns touching solids into one skin, irons it and thins it out again."""
    m = ob.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = size; m.use_smooth_shade = True
    s = ob.modifiers.new('s', 'SMOOTH'); s.factor = 0.5; s.iterations = smooth
    if keep < 1: d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = keep; d.use_collapse_triangulate = True
    apply(ob)

def floor(D):
    p = Part(); E = [(0.980, 0.300), (0.930, 0.420), (0.820, 0.560), (0.640, 0.690), (0.380, 0.768), (0.000, 0.792), (-0.500, 0.794), (-0.900, 0.782), (-1.150, 0.735), (-1.300, 0.660), (-1.420, 0.585), (-1.500, 0.560)]; Q = curve(E, n3(D, 40, 18, 7), 2, 0.4)
    G = []
    for l, w in Q:
        f = 0.060 * max(0, (l - 0.45) / 0.53) ** 1.6; lip = 0.022 * min(1, max(0, (0.75 - l) / 0.3)) * min(1, max(0.2, (l + 1.5) / 0.35))
        G.append([(l, a, b + f) for a, b in ((0.060, 0.066), (w - 0.110, 0.064), (w - 0.040, 0.066), (w - 0.012, 0.072 + lip * 0.45), (w, 0.074 + lip), (w + 0.004, 0.071 + lip), (w - 0.006, 0.056), (w - 0.050, 0.046), (0.060, 0.044))])
    grid(p, G, 'carbon', CARBON, True, (True, True))
    # the diffuser: a ramp with rounded shoulders, its side walls and strakes
    G = []
    for i in range(n3(D, 14, 7, 4)):
        t = i / (n3(D, 14, 7, 4) - 1); l = -1.36 - 0.77 * t; h = 0.056 + 0.215 * t ** 1.35; w = 0.545 - 0.035 * t; G.append([(l, 0.0, h), (l, w - 0.10, h), (l, w - 0.03, h - 0.012 * t), (l, w, h - 0.055 * t - 0.004), (l, w + 0.006, h - 0.055 * t + 0.002), (l, w - 0.018, h + 0.008), (l, w - 0.10, h + 0.016), (l, 0.0, h + 0.016)])
    grid(p, G, 'carbon', CARBON, True, (True, True))
    plate(p, [(-1.40, 0.050), (-2.13, 0.060), (-2.135, 0.215), (-1.80, 0.135), (-1.40, 0.075)], 0.512, 0.008, round_=1 if D < 1 else 0)
    if D < 2:
        for w in (0.13, 0.33): plate(p, [(-1.48, 0.050), (-2.12, 0.058), (-2.13, 0.262), (-1.80, 0.150), (-1.48, 0.078)], w, 0.007)
        for k in range(3): plate(p, [(0.985 - k * 0.05, 0.105), (0.60 - k * 0.07, 0.062), (0.58 - k * 0.07, 0.150), (0.70 - k * 0.07, 0.235 - k * 0.025), (0.93 - k * 0.05, 0.225 - k * 0.025)], 0.335 + k * 0.095, 0.007, bow=lambda l, h, k=k: 0.10 * max(0, 0.95 - l) ** 1.6, round_=2 if D < 1 else 0)
        # the blade along the floor's edge
        wing(p, [(0.02, 0.812, 0.098, 0.06, 0.1, 1), (-0.45, 0.822, 0.104, 0.10, 0.1, 1), (-0.95, 0.815, 0.110, 0.08, 0.1, 1)], 5, 'carbon', col=CARBON, rows=n3(D, 8, 4, 2)) if False else plate(p, [(0.05, 0.808), (-0.10, 0.832), (-0.92, 0.834), (-0.98, 0.806)], 0.112, 0.007, plane='top', round_=1)
        for l in (-0.10, -0.38, -0.66, -0.90): plate(p, [(l, 0.060), (l - 0.05, 0.060), (l - 0.05, 0.112), (l, 0.112)], 0.812, 0.005)
    p.both()
    # gearbox, crash structure and the rain light's housing
    loft(p, [(-1.25, 0, 0.170, 0.10, 0.44, .5, 3, 3), (-1.60, 0, 0.130, 0.16, 0.43, .5, 3, 3), (-1.95, 0, 0.082, 0.235, 0.405, .5, 3.4, 3.4), (-2.22, 0, 0.056, 0.272, 0.386, .5, 4, 4), (-2.285, 0, 0.050, 0.280, 0.380, .5, 4, 4)], n3(D, 16, 8, 4), n3(D, 24, 12, 6), 'carbon', col=CARBON)
    return p

def lamp():
    """The rain light: fifteen small lamps (they shine in the game)."""
    p = Part()
    for r in range(5):
        for c in range(3): G = [[(-2.283 - d, (c - 1) * 0.027 + a, 0.330 + (r - 2) * 0.0185 + b) for a, b in ((-k * 0.0108, -k * 0.0068), (k * 0.0108, -k * 0.0068), (k * 0.0108, k * 0.0068), (-k * 0.0108, k * 0.0068))] for d, k in ((0, 1.0), (0.006, 0.82))]; grid(p, G, 'carbon', (1, 1, 1), True, (False, True))
    return p

def panel(part, rows, t, D, n=10, mat='paint', col=(1, 1, 1)):
    """An upright, gently folded plate: rows of (h, w, l front, l back) from the bottom up."""
    Q = curve(rows, n3(D, 18, 9, 5), 2, 0.4); n = n3(D, n, 6, 3); G = []
    for i, (h, w, a, b) in enumerate(Q):
        d = Q[min(i + 1, len(Q) - 1), :2] - Q[max(i - 1, 0), :2]; d /= np.linalg.norm(d); o = np.array([-d[1], d[0]]) * t / 2; L = a + (b - a) * np.linspace(0, 1, n); k = np.minimum(1, np.minimum(np.linspace(0, 1, n), np.linspace(1, 0, n)) * 8 + 0.25)
        G.append([(l, w + o[1] * q, h + o[0] * q) for l, q in zip(L, k)] + [(l, w - o[1] * q, h - o[0] * q) for l, q in zip(L[::-1], k[::-1])])
    grid(part, G, mat, col, True, (True, True))

def front_wing(D):
    p = Part(); r = n3(D, 26, 11, 5); n = n3(D, 9, 5, 3)
    E = [[(2.880, 0.0, 0.158, 0.260, 0.03, 1), (2.892, 0.12, 0.150, 0.275, 0.04, 1), (2.872, 0.30, 0.122, 0.290, 0.06, 1), (2.798, 0.55, 0.102, 0.275, 0.07, 1), (2.724, 0.78, 0.106, 0.250, 0.07, 1), (2.690, 0.90, 0.122, 0.225, 0.07, 1), (2.678, 0.962, 0.150, 0.200, 0.06, 1)],
         [(2.700, 0.100, 0.214, 0.165, 0.22, 1), (2.660, 0.28, 0.178, 0.172, 0.27, 1), (2.588, 0.55, 0.156, 0.172, 0.30, 1), (2.508, 0.80, 0.152, 0.160, 0.26, 1), (2.478, 0.92, 0.172, 0.140, 0.18, 1), (2.470, 0.962, 0.194, 0.125, 0.14, 1)],
         [(2.575, 0.110, 0.268, 0.150, 0.36, 1), (2.530, 0.28, 0.232, 0.160, 0.44, 1), (2.454, 0.55, 0.208, 0.160, 0.47, 1), (2.374, 0.80, 0.196, 0.148, 0.40, 1), (2.350, 0.92, 0.212, 0.128, 0.30, 1), (2.344, 0.960, 0.230, 0.115, 0.22, 1)],
         [(2.468, 0.120, 0.326, 0.130, 0.42, 1), (2.420, 0.28, 0.294, 0.145, 0.56, 1), (2.340, 0.55, 0.264, 0.145, 0.60, 1), (2.258, 0.80, 0.242, 0.132, 0.50, 1), (2.238, 0.92, 0.252, 0.110, 0.36, 1), (2.234, 0.956, 0.264, 0.096, 0.28, 1)]]
    wing(p, E[0], n, 'carbon', CARBON, 0.10, 0.05, r)
    for i in (1, 2, 3)[: 3 if D < 2 else 2]: wing(p, E[i] if D < 2 else E[i + 1], n, 'paint', (1, 1, 1), 0.075, 0.06, r)
    panel(p, [(0.050, 0.944, 2.672, 2.215), (0.080, 0.966, 2.690, 2.200), (0.160, 0.984, 2.668, 2.190), (0.250, 0.986, 2.606, 2.190), (0.340, 0.976, 2.532, 2.198), (0.400, 0.958, 2.468, 2.216), (0.424, 0.930, 2.410, 2.250)], 0.010, D, 12)
    if D < 2:
        plate(p, [(2.68, 0.875), (2.68, 0.958), (2.23, 0.995), (2.21, 0.925)], 0.048, 0.007, plane='top', round_=1)
        wing(p, [(2.560, 0.972, 0.176, 0.200, -0.16, 1), (2.552, 0.990, 0.180, 0.190, -0.16, 1), (2.520, 1.000, 0.200, 0.150, -0.16, 1)], max(3, n - 3), 'carbon', CARBON, 0.05, 0.03, n3(D, 6, 3, 2))
    return p.both()

def rear_wing(D):
    p = Part(); n = n3(D, 10, 6, 3)
    M = [(-1.925, 0.0, 0.800, 0.300, 0.17, 1), (-1.925, 0.14, 0.803, 0.300, 0.17, 1), (-1.930, 0.30, 0.822, 0.300, 0.16, 1), (-1.938, 0.42, 0.845, 0.298, 0.13, 1), (-1.945, 0.492, 0.862, 0.295, 0.11, 1)]
    full = [(l, -w, h, c, a, k) for l, w, h, c, a, k in M[:0:-1]] + M
    wing(p, full, n, 'paint', (1, 1, 1), 0.085, 0.075, n3(D, 34, 13, 6))
    q = Part()
    panel(q, [(0.292, 0.350, -2.125, -2.215), (0.340, 0.405, -2.090, -2.235), (0.440, 0.462, -2.020, -2.285), (0.560, 0.488, -1.965, -2.345), (0.700, 0.496, -1.935, -2.392), (0.840, 0.497, -1.945, -2.418), (0.905, 0.494, -1.985, -2.418), (0.938, 0.478, -2.040, -2.400), (0.950, 0.450, -2.110, -2.370)], 0.010, D, 12)
    if D < 2: tube(q, [(-1.930, 0.070, 0.395, 1.3), (-1.930, 0.070, 0.560, 1.0), (-1.950, 0.070, 0.760, 0.95), (-1.985, 0.070, 0.868, 0.95), (-2.050, 0.070, 0.880, 0.95), (-2.100, 0.070, 0.840, 1.0)], 0.030, n3(D, 12, 6, 4), flat=0.26, rows=n3(D, 22, 9, 4), up=(0, 1, 0))
    for k in range(2 if D < 2 else 1): wing(q, [(-2.030 - k * 0.095, 0.0, 0.392 + k * 0.040, 0.150 - k * 0.02, 0.25 + k * 0.22, 1), (-2.030 - k * 0.095, 0.20, 0.392 + k * 0.040, 0.150 - k * 0.02, 0.25 + k * 0.22, 1), (-2.055 - k * 0.095, 0.452, 0.425 + k * 0.042, 0.130 - k * 0.02, 0.22 + k * 0.22, 1)], max(3, n - 4), 'carbon', CARBON, 0.09, 0.06, n3(D, 10, 5, 3))
    q.both(); p.join(q)
    if D < 2: loft(p, [(-2.060, 0, 0.012, 0.842, 0.862, .5, 3, 3), (-2.110, 0, 0.019, 0.840, 0.882, .5, 3, 3), (-2.215, 0, 0.018, 0.850, 0.900, .5, 3, 3), (-2.260, 0, 0.010, 0.872, 0.896, .5, 3, 3)], n3(D, 12, 5, 3), n3(D, 14, 8, 4), 'carbon', col=CARBON)
    return p

FLAP = (-2.212, 0.0, 0.878)
def rear_flap(D):
    """The moving flap, about its leading edge."""
    p = Part(); wing(p, [(0, w, 0.004 * abs(w / 0.45) ** 3, 0.185, 0.52, 1) for w in (-0.462, -0.30, -0.10, 0.10, 0.30, 0.462)], n3(D, 10, 6, 3), 'paint', (1, 1, 1), 0.075, 0.08, n3(D, 18, 7, 3))
    if D < 2: plate(p, [(0.000, -0.012), (-0.010, 0.030), (-0.090, 0.075), (-0.095, 0.040)], 0, 0.012, 'carbon', CARBON, round_=1)
    return p

def suspension(D):
    p = Part(); F, R = FRONT, REAR; k = n3(D, 12, 6, 4)
    arms = [((F + 0.15, 0.158, 0.520), (F + 0.020, 0.665, 0.492), 0.023), ((F - 0.38, 0.190, 0.548), (F - 0.030, 0.665, 0.492), 0.023), ((F + 0.22, 0.146, 0.288), (F + 0.020, 0.680, 0.222), 0.023), ((F - 0.42, 0.194, 0.292), (F - 0.030, 0.680, 0.222), 0.023), ((F - 0.10, 0.172, 0.500), (F - 0.005, 0.650, 0.250), 0.019), ((F + 0.24, 0.150, 0.470), (F + 0.130, 0.665, 0.430), 0.016),
            ((R + 0.46, 0.150, 0.415), (R + 0.030, 0.585, 0.500), 0.021), ((R - 0.16, 0.085, 0.400), (R - 0.020, 0.585, 0.500), 0.021), ((R + 0.44, 0.200, 0.215), (R + 0.030, 0.600, 0.212), 0.022), ((R - 0.24, 0.085, 0.262), (R - 0.020, 0.600, 0.212), 0.022), ((R + 0.12, 0.110, 0.300), (R + 0.02, 0.590, 0.420), 0.017), ((R, 0.080, 0.330), (R, 0.600, 0.360), 0.024), ((R - 0.18, 0.085, 0.330), (R - 0.130, 0.590, 0.350), 0.015)]
    for i, (a, b, r) in enumerate(arms):
        if D == 2 and i in (4, 5, 10, 12): continue
        shaft = i == 11; tube(p, [(*a, 1.25), (*[(x * 3 + y) / 4 for x, y in zip(a, b)], 1), (*[(x + y * 3) / 4 for x, y in zip(a, b)], 1), (*b, 1.15)], r, k, flat=1 if shaft else 0.34, rows=n3(D, 9, 3, 2), point=not shaft, col=(0.5, 0.5, 0.54) if shaft else CARBON)
    # the uprights with their cooling scoops, inside the wheels
    for l, w, r, s in ((F, 0.690, 0.150, 1), (R, 0.612, 0.158, 1)):
        loft(p, [(l + r, w, 0.018, 0.358 - r * .5, 0.358 + r * .5, .5, 3, 3), (l + r * .6, w, 0.045, 0.358 - r, 0.358 + r, .5, 3, 3), (l - r * .6, w, 0.045, 0.358 - r, 0.358 + r, .5, 3, 3), (l - r, w, 0.018, 0.358 - r * .5, 0.358 + r * .5, .5, 3, 3)], n3(D, 12, 5, 3), n3(D, 20, 10, 6), 'carbon', col=DARKER)
        if D == 0: loft(p, [(l + 0.20, w - 0.050, 0.030, 0.400, 0.500, .5, 4, 4), (l + 0.215, w - 0.050, 0.036, 0.394, 0.506, .5, 4, 4), (l + 0.200, w - 0.050, 0.040, 0.388, 0.510, .5, 4, 4), (l + 0.02, w - 0.030, 0.034, 0.36, 0.480, .5, 4, 4)], 14, 18, 'carbon', col=CARBON, colour=lambda u, v: BLACK if u < 0.08 else CARBON)
    return p.both()

def small(D):
    """Aerials, the nose's sensor, the splitter's stay, bib and tow eye."""
    p = Part()
    if D == 0:
        t = deck(1.50); tube(p, [(1.500, 0, t - 0.006, 1), (1.494, 0, t + 0.060, .7), (1.490, 0, t + 0.076, .5)], 0.005, 6); lathe(p, [(0, 0.0035), (0.055, 0.0035), (0.056, 0)], (1.490, 0, t + 0.074), (1, 0, 0), 8, col=METAL)
        t = deck(1.16)
        for w in (0.085, -0.085): tube(p, [(1.16, w, t - 0.006, 1), (1.14, w, t + 0.085, .5)], 0.0035, 5, col=DARKER)
        for s in (1, -1): plate(p, [(1.30, 0.235), (0.78, 0.165), (0.70, 0.290), (1.22, 0.330)], s * 0.262, 0.007, 'carbon', CARBON, bow=lambda l, h, s=s: -s * 0.05 * max(0, l - 0.7), round_=2)
    if D < 2:
        slab = [(1.10, 0.0), (1.04, 0.11), (0.80, 0.20), (0.55, 0.24), (0.55, -0.24), (0.80, -0.20), (1.04, -0.11)]; plate(p, slab, 0.072, 0.012, plane='top', round_=1)
    return p

# ---------------------------------------------------------------- wheels

def tyre(D, r, width, r_rim=0.232):
    """A wheel, axle along w, the outside at +w. UV: four columns of the wheel sheet: the outer face, the same
    face spinning, the slick's tread, the rain tyre's tread (the tread repeats round the tyre)."""
    h = width / 2; side = [(0.0, r), (0.45 * h, r - 0.0004), (0.70 * h, r - 0.0016), (0.82 * h, r - 0.0045), (0.905 * h, r - 0.0115), (0.965 * h, r - 0.024), (0.995 * h, r - 0.042), (1.012 * h, r - 0.068), (1.008 * h, r - 0.096), (0.985 * h, r_rim + 0.008)]
    if D: side = [side[i] for i in (0, 3, 5, 7, 9)]
    outer = [(0.975 * h, r_rim + 0.002), (0.965 * h, r_rim - 0.004), (0.925 * h, r_rim - 0.010), (0.885 * h, 0.205), (0.860 * h, 0.150), (0.850 * h, 0.085), (0.850 * h, 0.060), (0.915 * h, 0.052), (0.935 * h, 0.036), (0.910 * h, 0.030), (0.900 * h, 0.0)]
    if D: outer = [outer[i] for i in (1, 3, 5, 7, 10)]
    inner = [(-0.960 * h, r_rim), (-0.90 * h, r_rim - 0.012), (-0.96 * h, 0.198), (-1.02 * h, 0.185), (-1.03 * h, 0.090), (-0.95 * h, 0.0)]
    if D: inner = [inner[i] for i in (0, 3, 5)]
    return h, side, inner, outer

def guard(s):
    """The dark fin that hugs a front tyre's inner shoulder and curls over its top: it steers with the wheel but does
    not roll. Origin at the hub; s = 1 for the left wheel, -1 for the right."""
    p = Part(); G = []; R = RF; N = 22
    for i in range(N):
        u = i / (N - 1); a = math.radians(40 - 86 * u); e = min(1.0, 5.5 * min(u, 1 - u) + 0.12); low = 0.165 * e * (1 - 0.55 * u); lip = 0.150 * (min(1.0, 6 * u + 0.35) - 0.72 * u ** 1.3); up = 0.036 + 0.016 * u
        mid = curve([(-0.183, R - low), (-0.190, R - low * 0.45), (-0.191, R - 0.004), (-0.186, R + up * 0.62), (-0.172, R + up * 0.96), (-0.172 + lip * 0.5, R + up), (-0.172 + lip, R + up - 0.004)], 13, 2, 0.4)
        d = np.gradient(mid, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True); o = np.stack([-d[:, 1], d[:, 0]], 1) * 0.0032 * (0.35 + 0.65 * e); ring = np.concatenate([mid + o, (mid - o)[::-1]])
        G.append([(q * math.sin(a), s * w, q * math.cos(a)) for w, q in ring])
    grid(p, G, 'carbon', (0.26, 0.26, 0.28), True, (True, True)); return p

def build_wheel(name, D, r, width):
    h, side, inner, outer = tyre(D, r, width); seg = (64, 30)[D]; tread = [(-x, q) for x, q in side[::-1]] + side[1:]; me_v = []; me_f = []; me_uv = []
    A = [2 * math.pi * k / seg for k in range(seg + 1)]; R = 0.372
    def strip(prof, uv):
        o = len(me_v)
        for a in A:
            for x, q in prof: me_v.append(P(q * math.cos(a), x, q * math.sin(a)))
        n = len(prof)
        for k in range(seg):
            for i in range(n - 1):
                f = [o + k * n + i, o + k * n + i + 1, o + (k + 1) * n + i + 1, o + (k + 1) * n + i]; me_f.append(f); me_uv.append([uv(prof[i], A[k]), uv(prof[i + 1], A[k]), uv(prof[i + 1], A[k + 1]), uv(prof[i], A[k + 1])])
    disc = lambda p, a: ((0.5 + 0.485 * p[1] / R * math.cos(a)) / 4, 0.5 + 0.485 * p[1] / R * math.sin(a))
    cut = 0.80 * h
    crown = [p for p in tread if abs(p[0]) <= cut * 1.13]; L = len(crown)
    strip(crown, lambda p, a: ((2.03 + 0.94 * (p[0] / (cut * 1.06) + 1) / 2) / 4, a / (2 * math.pi) * 5))
    # the shoulders and side walls belong to the face's picture, outside and inside alike
    ri = [p for p in tread if p[0] >= crown[-1][0] - 1e-9]; le = [p for p in tread if p[0] <= crown[0][0] + 1e-9]
    strip(ri + outer, disc); strip(inner[::-1] + le, lambda p, a: ((0.5 + 0.485 * (min(p[1], 0.24) * 0.55 if p[1] < 0.235 else 0.240 + (p[1] - 0.235) * 0.1) / R * math.cos(a)) / 4, 0.5 + 0.485 * (min(p[1], 0.24) * 0.55 if p[1] < 0.235 else 0.240 + (p[1] - 0.235) * 0.1) / R * math.sin(a)))
    me = bpy.data.meshes.new(name); me.from_pydata(me_v, [], me_f); ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(material('tyre')); me.uv_layers.new(name='UVMap'); ua = me.uv_layers['UVMap']
    for poly, uv in zip(me.polygons, me_uv):
        poly.use_smooth = True
        for li, q in zip(poly.loop_indices, uv): ua.data[li].uv = (q[0], q[1])
    # weld the seams so that the light runs round, then turn everything outward
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if volume([v.co for v in me.vertices], [list(q.vertices) for q in me.polygons]) < 0: me.flip_normals()
    me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(42)
    ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='CORNER')
    for poly in me.polygons:
        for li in poly.loop_indices:
            v = me.vertices[me.loops[li].vertex_index].co; q = math.hypot(v.y, v.z); inside = v.x < 0; k = 1.0
            if q < r_in(r): k = 0.42 if inside else 0.86
            ca.data[li].color = (k, k, k, 1)
    return ob

def r_in(r): return 0.226
