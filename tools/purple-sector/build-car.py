#!/usr/bin/env python3
"""Builds Purple Sector's open-wheel race car: an original design made for Ayvago (no real car,
team or brand was used as a source). Run it with Blender 4.0 or newer:

    blender -b -noaudio --python tools/purple-sector/build-car.py -- public/assets/ayvago/purple-sector

It writes car.glb with the nodes
    body0 / body1 / body2   the car without wheels, near, middle and far (livery + dark material)
    flap0                   the rear wing's flap of body0, pivoted on its leading edge
    wheel                   the cockpit's steering wheel, pivoted on its hub
    front0, rear0, front1, rear1   the wheels, axle along x (tyre white ring = tinted by the game)
All nodes: +z forward, +y up, metres, the origin on the ground between the axles. Vertex colours
carry baked ambient occlusion (and the plain colours of dark parts). The livery's UVs are a
projection in metres (LIVERY below), so the game paints the liveries on a canvas in metres.
"""
import math, sys, os
import bpy, bmesh
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/car'
os.makedirs(OUT, exist_ok=True)

# the livery sheet, in metres: u = length (-2.8 rear .. 2.8 nose), three bands in v
L0, L1 = -2.8, 2.8
TOP_H, SIDE_H = 2.0, 1.05       # the top view (width), then the left and the right side (height)
SHEET_H = TOP_H + 2 * SIDE_H + 0.1  # the last 0.1 m: swatches (dark, helmet, visor)
FRONT, REAR = 1.72, -1.62       # axles
RF, RR = 0.345, 0.355           # tyre radii
WF, WR = 0.30, 0.385            # tyre widths
TF, TR = 0.80, 0.765            # half tracks (to the tyres' middle)

bpy.ops.wm.read_factory_settings(use_empty=True)

def P(l, w, h):                 # length, left, up -> Blender (exported as x = left, y = up, z = forward)
    return (w, -l, h)

MATS = {}
def mat(name):
    if name not in MATS:
        m = bpy.data.materials.new(name); m.use_nodes = True; m.use_backface_culling = False
        MATS[name] = m
    return MATS[name]
mat('livery'); mat('dark')

class Part:
    """A mesh in the making: vertices, faces, and per face (material, colour, projection)."""
    def __init__(self): self.v, self.f, self.tag = [], [], []
    def add(self, verts, faces, m='livery', col=(1, 1, 1), proj='auto'):
        o = len(self.v); self.v += verts
        for f in faces: self.f.append([i + o for i in f]); self.tag.append((m, col, proj))
    def mirror(self):
        o = len(self.v); n = len(self.f)
        self.v += [(-x, y, z) for x, y, z in self.v]
        for i in range(n): self.f.append([j + o for j in reversed(self.f[i])]); self.tag.append(self.tag[i])
        return self

CARBON = (0.030, 0.030, 0.034)
DARKER = (0.012, 0.012, 0.014)
METAL = (0.32, 0.33, 0.36)

def smooth(stations, n):
    """Catmull-Rom through the stations' rows, n rows out, spaced by the first column."""
    s = np.array(stations, float); t = np.linspace(0, len(s) - 1, n); out = []
    for x in t:
        i = min(int(x), len(s) - 2); u = x - i
        p0, p1, p2, p3 = s[max(i - 1, 0)], s[i], s[i + 1], s[min(i + 2, len(s) - 1)]
        out.append(0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u ** 3))
    return np.array(out)

def loft(part, stations, rows=26, seg=28, m='livery', col=(1, 1, 1), caps=True, w0=0.0, proj='auto', shape=None):
    """Rounded cross-sections along the car. Station: l, centre w, half width, bottom, top, roundness top, roundness bottom."""
    st = smooth(stations, rows); verts = []; faces = []
    for l, cw, hw, b, t, et, eb in st:
        mid = b + (t - b) * 0.45
        for k in range(seg):
            a = 2 * math.pi * k / seg
            c, s = math.cos(a), math.sin(a)
            e = et if s >= 0 else eb
            x = math.copysign(abs(c) ** (2 / e), c) * hw
            y = math.copysign(abs(s) ** (2 / e), s) * ((t - mid) if s >= 0 else (mid - b))
            if shape: x, y = shape(l, x, y, hw, t - b)
            verts.append(P(l, w0 + cw + x, mid + y))
    for r in range(len(st) - 1):
        for k in range(seg):
            a, b = r * seg + k, r * seg + (k + 1) % seg
            faces.append([a, b, b + seg, a + seg])
    if caps:
        faces.append(list(range(seg - 1, -1, -1))); o = (len(st) - 1) * seg; faces.append([o + k for k in range(seg)])
    part.add(verts, faces, m, col, proj)

def foil(part, span, chord, le, angle, thick=0.018, camber=0.05, m='livery', col=(1, 1, 1), n=8, proj='top', skew=None):
    """A wing element: `span` = list of (w, dl, dh, chord scale), le = (l, h) of the leading edge."""
    prof = []
    for k in range(n + 1):
        x = k / n; prof.append((x, camber * 4 * x * (1 - x) * -1 + thick * math.sqrt(max(0, 1 - x)) * (x ** 0.4) * 2.2))
    for k in range(n, -1, -1):
        x = k / n; prof.append((x, camber * 4 * x * (1 - x) * -1 - thick * 0.35 * (1 - x)))
    ca, sa = math.cos(angle), math.sin(angle); verts = []; faces = []; N = len(prof)
    for w, dl, dh, sc in span:
        for x, y in prof:
            X, Y = x * chord * sc, y * chord * sc * 3 if False else y * sc
            verts.append(P(le[0] + dl - (X * ca - Y * sa * 0), w, le[1] + dh + X * sa + Y))
    for r in range(len(span) - 1):
        for k in range(N):
            a, b = r * N + k, r * N + (k + 1) % N
            faces.append([a, a + N, b + N, b])
    faces.append(list(range(N))); o = (len(span) - 1) * N; faces.append([o + k for k in range(N - 1, -1, -1)])
    part.add(verts, faces, m, col, proj)

def plate(part, outline, w, t, m='livery', col=(1, 1, 1), proj='side', bow=None):
    """A thin upright plate: outline in (l, h), at width w."""
    n = len(outline); f = bow or (lambda l, h: 0)
    verts = [P(l, w + t / 2 + f(l, h), h) for l, h in outline] + [P(l, w - t / 2 + f(l, h), h) for l, h in outline]
    faces = [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[k, k + n, (k + 1) % n + n, (k + 1) % n] for k in range(n)]
    part.add(verts, faces, m, col, proj)

def slab(part, outline, h, t, m='dark', col=CARBON, proj='top', lift=None):
    """A flat plate: outline in (l, w), both sides of the car."""
    n = len(outline); f = lift or (lambda l, w: 0)
    verts = [P(l, w, h + t / 2 + f(l, w)) for l, w in outline] + [P(l, w, h - t / 2 + f(l, w)) for l, w in outline]
    faces = [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[k, k + n, (k + 1) % n + n, (k + 1) % n] for k in range(n)]
    part.add(verts, faces, m, col, proj)

def tube(part, pts, r, seg=10, m='dark', col=CARBON, flat=1.0, proj='auto', closed=False):
    """A round (or flattened) tube along points given as (l, w, h, radius scale)."""
    pts = [Vector(P(*p[:3])) for p in pts], [p[3] if len(p) > 3 else 1 for p in pts]
    V, S = pts; n = len(V); verts = []; faces = []
    up = Vector((0, 0, 1))
    for i in range(n):
        d = (V[min(i + 1, n - 1)] - V[max(i - 1, 0)]).normalized()
        a = d.cross(up); a = a.normalized() if a.length > 1e-4 else Vector((1, 0, 0)); b = a.cross(d).normalized()
        for k in range(seg):
            t = 2 * math.pi * k / seg
            verts.append(tuple(V[i] + (a * math.cos(t) + b * math.sin(t) * flat) * r * S[i]))
    for i in range(n - 1):
        for k in range(seg):
            q = i * seg + k; q2 = i * seg + (k + 1) % seg
            faces.append([q, q2, q2 + seg, q + seg])
    faces.append(list(range(seg - 1, -1, -1))); o = (n - 1) * seg; faces.append([o + k for k in range(seg)])
    part.add(verts, faces, m, col, proj)

def ball(part, c, r, sx=1, sy=1, sz=1, seg=20, rings=14, m='dark', col=CARBON, proj='auto', top=0.0, colour=None):
    verts = []; faces = []
    for i in range(rings + 1):
        th = math.pi * (top + (1 - top) * i / rings)
        for k in range(seg):
            a = 2 * math.pi * k / seg
            verts.append(P(c[0] + r * sx * math.sin(th) * math.cos(a), c[1] + r * sy * math.sin(th) * math.sin(a), c[2] + r * sz * math.cos(th)))
    fcs = []
    for i in range(rings):
        for k in range(seg):
            q = i * seg + k; q2 = i * seg + (k + 1) % seg
            fcs.append([q, q + seg, q2 + seg, q2])
    if colour is None: part.add(verts, fcs, m, col, proj)
    else:
        o = len(part.v); part.v += verts
        for i, f in enumerate(fcs):
            part.f.append([j + o for j in f]); part.tag.append(colour(i // seg, i % seg))

# ---------------------------------------------------------------- the bodywork

def body():
    """The livery parts that a boolean opens up for the cockpit."""
    p = Part()
    #          l     cw  hw     bottom top   et   eb
    loft(p, [(2.63, 0, 0.095, 0.185, 0.232, 2.8, 2.8),
             (2.52, 0, 0.140, 0.165, 0.278, 3.0, 3.0),
             (2.10, 0, 0.165, 0.170, 0.365, 3.2, 3.2),
             (1.65, 0, 0.185, 0.185, 0.455, 3.2, 3.0),
             (1.20, 0, 0.235, 0.175, 0.545, 3.2, 3.0),
             (0.80, 0, 0.290, 0.150, 0.615, 3.4, 3.0),
             (0.40, 0, 0.345, 0.115, 0.655, 3.8, 3.0),
             (0.00, 0, 0.365, 0.090, 0.668, 4.2, 3.0),
             (-0.40, 0, 0.365, 0.080, 0.690, 4.0, 3.0),
             (-0.70, 0, 0.330, 0.080, 0.700, 3.2, 3.0),
             (-1.10, 0, 0.250, 0.085, 0.640, 2.6, 3.0),
             (-1.60, 0, 0.150, 0.110, 0.500, 2.4, 2.6),
             (-2.05, 0, 0.085, 0.180, 0.385, 2.4, 2.4)], rows=54, seg=40)
    return p

def cover():
    p = Part()
    # the airbox and the engine cover, running down into a tail
    loft(p, [(-0.500, 0, 0.115, 0.690, 0.945, 2.5, 2.6),
             (-0.62, 0, 0.150, 0.560, 0.960, 2.5, 2.4),
             (-0.90, 0, 0.170, 0.420, 0.925, 2.2, 2.4),
             (-1.25, 0, 0.150, 0.360, 0.820, 2.0, 2.4),
             (-1.60, 0, 0.115, 0.330, 0.680, 2.0, 2.4),
             (-1.95, 0, 0.080, 0.300, 0.530, 2.0, 2.4),
             (-2.14, 0, 0.055, 0.300, 0.440, 2.0, 2.4)], rows=30, seg=26)
    # the mouth of the airbox
    loft(p, [(-0.494, 0, 0.086, 0.735, 0.925, 2.5, 2.6), (-0.50, 0, 0.09, 0.73, 0.93, 2.5, 2.6)], rows=2, seg=22, m='dark', col=DARKER)
    # the shark fin
    plate(p, [(-1.05, 0.86), (-1.30, 0.915), (-1.72, 0.90), (-1.98, 0.80), (-2.02, 0.50), (-1.60, 0.62), (-1.2, 0.80)], 0, 0.012)
    # the tail pipe
    tube(p, [(-2.05, 0, 0.37), (-2.24, 0, 0.385)], 0.052, 14, col=METAL)
    tube(p, [(-2.235, 0, 0.385), (-2.246, 0, 0.386)], 0.043, 14, col=DARKER)
    return p

def pods():
    p = Part()
    def undercut(l, x, y, hw, hh):
        if y < 0: x -= hw * 0.55 * min(1, (-y / (hh * 0.5)) ** 1.3) * (1 if x > -hw else 1)
        return x, y
    loft(p, [(0.320, 0.540, 0.215, 0.345, 0.590, 5.0, 3.2),
             (0.20, 0.550, 0.235, 0.275, 0.622, 5.0, 3.0),
             (-0.20, 0.545, 0.250, 0.175, 0.612, 4.6, 2.6),
             (-0.60, 0.505, 0.245, 0.120, 0.545, 4.0, 2.6),
             (-1.00, 0.410, 0.230, 0.095, 0.440, 3.4, 2.6),
             (-1.40, 0.280, 0.180, 0.085, 0.370, 2.5, 2.6),
             (-1.75, 0.160, 0.120, 0.090, 0.290, 2.4, 2.4)], rows=30, seg=28, shape=undercut)
    # the inlet
    loft(p, [(0.327, 0.550, 0.170, 0.400, 0.562, 5, 5), (0.316, 0.550, 0.180, 0.395, 0.568, 5, 5)], rows=2, seg=22, m='dark', col=DARKER)
    # louvres along the shoulder
    for i in range(5):
        l = -0.30 - i * 0.12
        slab(p, [(l, 0.36), (l - 0.018, 0.36), (l - 0.055, 0.56 - i * 0.016), (l - 0.037, 0.56 - i * 0.016)], 0.600 - i * 0.022 - (0.004 * i * i * 0.6), 0.012, col=DARKER)
    # the mirror: a painted shell on two thin arms
    loft(p, [(0.42, 0.600, 0.090, 0.690, 0.765, 3.4, 3.4), (0.36, 0.600, 0.098, 0.682, 0.772, 3.4, 3.4), (0.33, 0.600, 0.095, 0.685, 0.770, 3.4, 3.4)], rows=5, seg=18, proj='side')
    loft(p, [(0.329, 0.600, 0.083, 0.695, 0.760, 3.4, 3.4), (0.326, 0.600, 0.083, 0.695, 0.760, 3.4, 3.4)], rows=2, seg=16, m='dark', col=(0.35, 0.42, 0.5))
    tube(p, [(0.38, 0.35, 0.64), (0.38, 0.52, 0.705)], 0.011, 6, flat=0.5)
    tube(p, [(0.37, 0.56, 0.60), (0.37, 0.58, 0.69)], 0.010, 6, flat=0.5)
    return p.mirror()

def floor():
    p = Part()
    edge = [(0.98, 0.30), (0.90, 0.50), (0.62, 0.70), (0.10, 0.775), (-0.70, 0.775), (-1.05, 0.72), (-1.20, 0.56), (-1.50, 0.52), (-1.62, 0.50)]
    full = edge + [(l, -w) for l, w in reversed(edge)]
    slab(p, full, 0.062, 0.022, lift=lambda l, w: 0.018 * max(0, (l - 0.4) / 0.6))
    # the diffuser: a ramp with strakes
    verts = [P(-1.40, 0.50, 0.05), P(-1.40, -0.50, 0.05), P(-2.12, -0.50, 0.245), P(-2.12, 0.50, 0.245), P(-1.40, 0.50, 0.075), P(-1.40, -0.50, 0.075), P(-2.12, -0.50, 0.262), P(-2.12, 0.50, 0.262)]
    p.add(verts, [[0, 1, 2, 3], [7, 6, 5, 4], [3, 2, 6, 7]], 'dark', CARBON, 'top')
    for w in (-0.50, -0.30, -0.10, 0.10, 0.30, 0.50): plate(p, [(-1.45, 0.05), (-2.14, 0.055), (-2.14, 0.25), (-1.45, 0.07)], w, 0.010, 'dark', CARBON)
    # floor edge wings and the front fences
    for s in (1, -1):
        plate(p, [(0.10, 0.075), (-0.85, 0.075), (-0.80, 0.125), (0.02, 0.135)], s * 0.765, 0.010, 'dark', CARBON)
        for k in range(3): plate(p, [(0.98 - k * 0.03, 0.08), (0.62 - k * 0.05, 0.07), (0.66 - k * 0.05, 0.235 - k * 0.02), (0.90 - k * 0.03, 0.225 - k * 0.02)], s * (0.36 + k * 0.105), 0.008, 'dark', CARBON)
        # the splash shield under the nose
        plate(p, [(1.20, 0.20), (0.62, 0.11), (0.62, 0.30), (1.15, 0.33)], s * 0.285, 0.010, 'livery')
    # the rain light and its post
    loft(p, [(-2.20, 0, 0.045, 0.275, 0.365, 5, 5), (-2.15, 0, 0.05, 0.27, 0.37, 5, 5)], rows=2, seg=12, m='dark', col=(0.55, 0.02, 0.03))
    return p

def front_wing():
    p = Part()
    W = [0, 0.10, 0.17, 0.30, 0.45, 0.60, 0.75, 0.86, 0.915]
    def span(drop, back, tip): return [(w, -back * (w / 0.915) ** 1.6, drop * math.sin(min(1, w / 0.8) * math.pi / 2) + tip * (w / 0.915) ** 6, 1 - 0.12 * (w / 0.915) ** 2) for w in W]
    foil(p, span(-0.055, 0.16, 0.012), 0.30, (2.68, 0.150), 0.10, 0.013, 0.012, 'dark', CARBON)
    foil(p, span(-0.050, 0.18, 0.012)[1:], 0.185, (2.46, 0.190), 0.26, 0.011, 0.012)
    foil(p, span(-0.050, 0.19, 0.012)[1:], 0.165, (2.32, 0.238), 0.44, 0.010, 0.012)
    foil(p, span(-0.050, 0.20, 0.012)[2:], 0.140, (2.21, 0.292), 0.62, 0.009, 0.010)
    # the end plate, its foot and the dive plane
    plate(p, [(2.56, 0.055), (2.50, 0.20), (2.30, 0.285), (2.00, 0.335), (1.92, 0.300), (1.93, 0.055)], 0.918, 0.012, 'livery', bow=lambda l, h: 0.05 * max(0, (2.3 - l)) ** 1.2)
    slab(p, [(2.56, 0.86), (2.56, 0.93), (1.92, 0.985), (1.92, 0.90)], 0.055, 0.010)
    foil(p, [(0.925, 0, 0, 1), (0.985, -0.03, 0.01, 0.8)], 0.22, (2.28, 0.17), 0.40, 0.008, 0.006)
    # slot gap brackets, and the nose's two pylons
    for w in (0.34, 0.62): plate(p, [(2.50, 0.10), (2.42, 0.155), (2.02, 0.35), (2.02, 0.32), (2.34, 0.115)], w, 0.006, 'dark', CARBON)
    plate(p, [(2.58, 0.135), (2.56, 0.20), (2.36, 0.24), (2.36, 0.16)], 0.085, 0.012, 'livery')
    return p.mirror()

def rear_wing(flap=False):
    p = Part()
    W = [-0.485, -0.44, -0.36, -0.18, 0, 0.18, 0.36, 0.44, 0.485]
    if flap:
        sp = [(w, 0, 0.0, 1) for w in W]
        foil(p, sp, 0.175, (0, 0), 0.62, 0.012, 0.010)
        plate(p, [(0.0, -0.005), (-0.02, 0.10), (-0.16, 0.16), (-0.16, 0.10)], 0, 0.014, 'dark', CARBON)
        return p
    sp = [(w, -0.02 * abs(w / 0.485) ** 3, 0.055 * abs(w / 0.485) ** 2.4 - 0.02, 1) for w in W]
    foil(p, sp, 0.31, (-1.955, 0.735), 0.16, 0.020, 0.030, 'livery')
    # end plates: swept, with a cut-out foot
    for s in (1, -1):
        plate(p, [(-1.90, 0.90), (-1.94, 0.70), (-2.02, 0.52), (-2.10, 0.32), (-2.30, 0.30), (-2.36, 0.50), (-2.40, 0.72), (-2.42, 0.925), (-2.10, 0.945)], s * 0.492, 0.014, 'livery', bow=lambda l, h, s=s: -s * 0.05 * max(0, (0.6 - h) / 0.3) ** 1.5)
        plate(p, [(-1.98, 0.40), (-2.0, 0.74), (-2.10, 0.74), (-2.12, 0.38)], s * 0.075, 0.012, 'dark', CARBON)
    # the lower element
    foil(p, [(w * 0.93, 0, 0.0, 1) for w in W], 0.16, (-2.06, 0.365), 0.26, 0.012, 0.014, 'dark', CARBON)
    # the actuator
    loft(p, [(-2.02, 0, 0.020, 0.80, 0.85, 3, 3), (-2.16, 0, 0.024, 0.80, 0.87, 3, 3), (-2.24, 0, 0.018, 0.83, 0.88, 3, 3)], rows=6, seg=10, m='dark', col=CARBON)
    return p

def halo():
    p = Part(); pts = []
    for k in range(25):
        a = math.pi * k / 24
        w = 0.300 * math.cos(a) * (1 - 0.10 * math.sin(a) ** 4); l = -0.42 + 0.86 * math.sin(a) ** 0.85
        pts.append((l, w, 0.800 + 0.050 * math.sin(a) ** 2 - 0.070 * max(0, 1 - math.sin(a) * 1.8), 1.0))
    pts = [(-0.60, 0.285, 0.69, 1)] + pts + [(-0.60, -0.285, 0.69, 1)]
    tube(p, pts, 0.0275, 12, 'livery', (1, 1, 1), 0.9, proj='halo')
    tube(p, [(0.435, 0, 0.840, 1), (0.52, 0, 0.77, 0.9), (0.60, 0, 0.69, 0.9), (0.66, 0, 0.62, 1.1)], 0.024, 10, 'livery', (1, 1, 1), 1.0, proj='halo')
    # the camera pod on the airbox and the aerial
    loft(p, [(-0.56, 0, 0.040, 0.985, 1.022, 3, 3), (-0.62, 0, 0.105, 0.985, 1.025, 3, 3), (-0.70, 0, 0.095, 0.99, 1.02, 3, 3)], rows=6, seg=14, m='dark', col=(0.9, 0.75, 0.05))
    tube(p, [(-0.64, 0, 0.95), (-0.64, 0, 0.99)], 0.022, 8)
    tube(p, [(0.95, 0, 0.58), (0.93, 0, 0.72)], 0.006, 5)
    return p

def cockpit():
    p = Part()
    # the headrest's horseshoe and the seat's dark tub
    pts = []
    for k in range(17):
        a = math.pi * k / 16; pts.append((-0.20 - 0.30 * math.sin(a), 0.235 * math.cos(a), 0.655, 1))
    tube(p, [(0.10, 0.235, 0.645, 0.8)] + pts + [(0.10, -0.235, 0.645, 0.8)], 0.045, 10, col=(0.05, 0.05, 0.055))
    slab(p, [(0.50, 0.24), (-0.50, 0.24), (-0.50, -0.24), (0.50, -0.24)], 0.34, 0.02, col=DARKER)
    # the dash hood
    loft(p, [(0.46, 0, 0.225, 0.52, 0.672, 3, 3), (0.34, 0, 0.215, 0.56, 0.665, 3, 3)], rows=4, seg=16, m='dark', col=DARKER)
    return p

def driver():
    p = Part()
    # shoulders and chest, arms to the wheel, gloves
    loft(p, [(-0.02, 0, 0.150, 0.40, 0.555, 2.6, 2.6), (-0.16, 0, 0.205, 0.38, 0.595, 2.6, 2.6), (-0.30, 0, 0.190, 0.38, 0.590, 2.6, 2.6)], rows=8, seg=18, m='livery', proj='suit')
    for s in (1, -1):
        tube(p, [(-0.15, s * 0.19, 0.53, 1.25), (0.05, s * 0.215, 0.475, 1.1), (0.20, s * 0.185, 0.510, 0.95), (0.285, s * 0.135, 0.545, 0.85)], 0.046, 10, 'livery', (1, 1, 1), proj='suit')
        ball(p, (0.305, s * 0.125, 0.552), 0.042, seg=10, rings=7, m='livery', proj='glove')
    # the helmet: shell, visor band
    def paint(i, k):
        a = (k + 0.5) / 26 * 2 * math.pi; up = i / 16
        front = abs(math.atan2(math.sin(a), math.cos(a)))
        if 0.40 < up < 0.585 and front < 1.45: return ('livery', (1, 1, 1), 'visor')
        return ('livery', (1, 1, 1), 'helmet')
    ball(p, (-0.115, 0, 0.735), 0.142, sx=1.14, sy=0.93, sz=1.0, seg=26, rings=16, colour=paint)
    return p

def suspension():
    p = Part()
    for s in (1,):
        F, R = FRONT, REAR
        for (a, b, r) in [((F + 0.10, 0.18, 0.40), (F + 0.02, 0.66, 0.46), 0.022), ((F - 0.34, 0.22, 0.43), (F - 0.02, 0.66, 0.46), 0.022),
                          ((F + 0.16, 0.16, 0.21), (F + 0.02, 0.67, 0.20), 0.022), ((F - 0.36, 0.21, 0.20), (F - 0.02, 0.67, 0.20), 0.022),
                          ((F - 0.06, 0.21, 0.44), (F, 0.65, 0.24), 0.018), ((F + 0.20, 0.16, 0.30), (F + 0.11, 0.66, 0.31), 0.015),
                          ((R + 0.42, 0.20, 0.42), (R + 0.02, 0.60, 0.47), 0.022), ((R - 0.20, 0.09, 0.40), (R - 0.02, 0.60, 0.47), 0.022),
                          ((R + 0.40, 0.24, 0.20), (R + 0.02, 0.61, 0.20), 0.022), ((R - 0.28, 0.10, 0.22), (R - 0.02, 0.61, 0.20), 0.022),
                          ((R, 0.08, 0.33), (R, 0.60, 0.345), 0.032)]:
            tube(p, [(*a, 1), (*b, 1)], r, 8, flat=0.42)
        # brake ducts / uprights
        for l, w, r in ((F, 0.655, 0.150), (R, 0.585, 0.160)):
            loft(p, [(l + r, w, 0.035, 0.345 - r, 0.345 + r, 3, 3), (l, w, 0.045, 0.345 - r * 1.05, 0.345 + r * 1.05, 3, 3), (l - r, w, 0.035, 0.345 - r, 0.345 + r, 3, 3)], rows=7, seg=14, m='dark', col=DARKER)
        # the little winglet inside the front wheel
        plate(p, [(F + 0.30, 0.52), (F + 0.05, 0.70), (F - 0.18, 0.72), (F - 0.10, 0.60)], 0.665, 0.010, 'livery')
    return p.mirror()

def steering():
    p = Part()
    o = [(-0.140, 0.045), (-0.145, -0.02), (-0.125, -0.075), (-0.07, -0.085), (0.07, -0.085), (0.125, -0.075), (0.145, -0.02), (0.140, 0.045), (0.115, 0.075), (0.06, 0.07), (-0.06, 0.07), (-0.115, 0.075)]
    n = len(o); t = 0.016
    verts = [P(-t, -w, h) for w, h in o] + [P(t, -w, h) for w, h in o]
    p.add(verts, [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[k, k + n, (k + 1) % n + n, (k + 1) % n] for k in range(n)], 'dark', (0.035, 0.035, 0.04))
    for s in (1, -1): tube(p, [(-0.004, s * 0.128, 0.065, 1), (-0.006, s * 0.146, 0.01, 1.1), (-0.004, s * 0.128, -0.068, 1)], 0.021, 9, col=(0.02, 0.02, 0.022))
    # the screen (its own UV square on the swatch strip) and the buttons
    v = [P(-t - 0.002, 0.062, 0.052), P(-t - 0.002, -0.062, 0.052), P(-t - 0.002, -0.062, -0.018), P(-t - 0.002, 0.062, -0.018)]
    p.add(v, [[0, 1, 2, 3]], 'dark', (0.03, 0.05, 0.09))
    for (w, h, c) in [(0.088, 0.035, (0.8, 0.05, 0.05)), (-0.088, 0.035, (0.05, 0.55, 0.15)), (0.09, 0.0, (0.9, 0.7, 0.05)), (-0.09, 0.0, (0.1, 0.3, 0.9)), (0.088, -0.035, (0.8, 0.8, 0.8)), (-0.088, -0.035, (0.75, 0.15, 0.7)), (0.04, -0.050, (0.8, 0.35, 0.05)), (0, -0.050, (0.1, 0.6, 0.6)), (-0.04, -0.050, (0.8, 0.8, 0.1))]:
        ball(p, (-t - 0.001, w, h), 0.0095, sx=0.7, seg=8, rings=5, col=c)
    tube(p, [(0.0, 0, 0), (0.10, 0, -0.01)], 0.026, 10, col=DARKER)
    return p

def tyre(r, width, seg, detail):
    """A wheel, axle along x (outside at +x): slick with rounded shoulders, a white band, a dished cover."""
    p = Part(); h = width / 2
    prof = [(-h * 0.80, 0.215), (-h * 0.96, r * 0.76), (-h, r * 0.88), (-h * 0.93, r * 0.965), (-h * 0.78, r * 0.995), (0, r), (h * 0.78, r * 0.995), (h * 0.93, r * 0.965), (h, r * 0.88), (h * 0.985, r * 0.835), (h * 0.965, r * 0.775), (h * 0.95, r * 0.735), (h * 0.86, 0.236)]
    cols = [(0.020,) * 3] * 8 + [(0.024,) * 3, (0.85,) * 3, (0.024,) * 3, (0.02,) * 3]
    rim = [(h * 0.86, 0.236), (h * 0.84, 0.226), (h * 0.62, 0.205), (h * 0.55, 0.12), (h * 0.62, 0.055), (h * 0.74, 0.048), (h * 0.74, 0.0005)]
    rcol = [METAL, (0.09, 0.09, 0.10), (0.075, 0.075, 0.085), (0.06, 0.06, 0.07), METAL, (0.5, 0.06, 0.06)]
    if not detail:
        prof = [prof[i] for i in (0, 2, 4, 6, 8, 9, 10, 12)]; cols = [(0.02,) * 3] * 4 + [(0.024,) * 3, (0.85,) * 3, (0.02,) * 3]
        rim = [rim[i] for i in (0, 2, 4, 6)]; rcol = [METAL, (0.07,) * 3, (0.12,) * 3]
    def lathe(pr, cl):
        n = len(pr); verts = []
        for k in range(seg):
            a = 2 * math.pi * k / seg
            for x, rr in pr: verts.append((x, -rr * math.cos(a), rr * math.sin(a)))
        for i in range(n - 1):
            faces = [[k * n + i, ((k + 1) % seg) * n + i, ((k + 1) % seg) * n + i + 1, k * n + i + 1] for k in range(seg)]
            o = len(p.v)
            p.add(verts if i == 0 else [], faces if i == 0 else [[j - (o - base) for j in f] for f in faces], 'dark', cl[i]) if i == 0 else [p.f.append([j + base for j in f]) or p.tag.append(('dark', cl[i], 'auto')) for f in faces]
            if i == 0: base = o
    lathe(prof, cols); lathe(rim, rcol)
    # spokes: they show the wheel turning
    if detail:
        for k in range(7):
            a = 2 * math.pi * k / 7; ca, sa = math.cos(a), math.sin(a)
            def Q(x, rr, off): return (x, -(rr * ca - off * sa), rr * sa + off * ca)
            v = [Q(h * 0.60, 0.06, -0.016), Q(h * 0.60, 0.06, 0.016), Q(h * 0.68, 0.212, 0.030), Q(h * 0.68, 0.212, -0.014)]
            p.add(v, [[0, 1, 2, 3], [3, 2, 1, 0]], 'dark', (0.20, 0.20, 0.22))
    return p

# ---------------------------------------------------------------- to Blender

def uv(co, nrm, proj):
    """Livery sheet coordinates (0..1, v down in the painter's metres) of a point."""
    w, l, h = co.x, -co.y, co.z
    u = (l - L0) / (L1 - L0)
    if proj == 'auto': proj = 'top' if nrm.z > 0.62 or nrm.z < -0.75 else 'side'
    if proj == 'top': m = 1.0 - w                       # 0 = left edge of the car .. 2 = right edge
    elif proj == 'side': m = TOP_H + (SIDE_H - h if nrm.x >= 0 else 2 * SIDE_H - h)
    else:                                               # the swatch strip
        slot = {'halo': 0, 'helmet': 1, 'visor': 2, 'suit': 3, 'glove': 4}[proj]
        if proj == 'helmet':                            # a strip of its own: u round the head, seen from above
            a = math.atan2(w, l + 0.115); u = (slot + 0.5 + 0.45 * abs(a) / math.pi) / 8; m = TOP_H + 2 * SIDE_H + 0.01 + 0.08 * min(1, max(0, (0.88 - h) / 0.29))
        else: u, m = (slot + 0.5) / 8, TOP_H + 2 * SIDE_H + 0.05
    return (u, 1 - m / SHEET_H)

def make(name, parts, sharp=38):
    v, f, tag = [], [], []
    for p in parts:
        o = len(v); v += p.v; f += [[i + o for i in q] for q in p.f]; tag += p.tag
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.validate(clean_customdata=False)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    me.materials.append(mat('livery')); me.materials.append(mat('dark'))
    for poly, (m, _c, _p) in zip(me.polygons, tag): poly.material_index = 0 if m == 'livery' else 1; poly.use_smooth = True
    finish(ob, tag, sharp)
    return ob

def finish(ob, tag, sharp):
    me = ob.data
    me.uv_layers.new(name='UVMap'); me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='CORNER')
    ua, ca = me.uv_layers['UVMap'], me.color_attributes['Col']   # looked up last: adding a layer moves the others
    for poly, (_m, col, proj) in zip(me.polygons, tag):
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            ua.data[li].uv = uv(co, poly.normal, proj); ca.data[li].color = (*col, 1)
    me.use_auto_smooth = True; me.auto_smooth_angle = math.radians(sharp)

def cut_cockpit(ob):
    """Opens the cockpit: a rounded cutter through the top of the tub, dark inside."""
    c = Part()
    n = 36; rows = [(0.44, 0.94), (0.62, 0.98), (0.80, 1.05)]; verts = []; faces = []
    for h, s in rows:
        for k in range(n):
            a = 2 * math.pi * k / n; cs, sn = math.cos(a), math.sin(a)
            l = 0.02 + math.copysign(abs(cs) ** 0.75, cs) * 0.50 * s; w = math.copysign(abs(sn) ** 0.75, sn) * 0.245 * s
            verts.append(P(l, w, h))
    for r in range(len(rows) - 1):
        for k in range(n): faces.append([r * n + k, r * n + (k + 1) % n, (r + 1) * n + (k + 1) % n, (r + 1) * n + k])
    faces += [list(range(n - 1, -1, -1)), [2 * n + k for k in range(n)]]
    me = bpy.data.meshes.new('cut'); me.from_pydata(verts, [], faces)
    cu = bpy.data.objects.new('cut', me); bpy.context.scene.collection.objects.link(cu)
    me.materials.append(mat('livery')); me.materials.append(mat('dark'))
    for poly in me.polygons: poly.material_index = 1
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new(name='Col', type='FLOAT_COLOR', domain='CORNER')
    for d in ca.data: d.color = (*DARKER, 1)
    me.uv_layers.new(name='UVMap')
    mod = ob.modifiers.new('cut', 'BOOLEAN'); mod.object = cu; mod.operation = 'DIFFERENCE'; mod.solver = 'EXACT'
    apply(ob); bpy.data.objects.remove(cu)

def apply(ob):
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    for m in list(ob.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
    ob.select_set(False)

def fix_normals(ob):
    bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free()

def join(name, obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.join()
    r = bpy.context.view_layer.objects.active; r.name = name; r.data.name = name; r.select_set(False); r.data.use_auto_smooth = True; r.data.auto_smooth_angle = math.radians(38)
    return r

def copy(ob, name):
    o = ob.copy(); o.data = ob.data.copy(); o.name = name; o.data.name = name; bpy.context.scene.collection.objects.link(o); return o

def decimate(ob, ratio):
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; m.use_collapse_triangulate = True; apply(ob)

def occlude(ob, others, reach, strength=0.85, rays=72, ground=True):
    """Bakes ambient occlusion into the vertex colours."""
    dg = bpy.context.evaluated_depsgraph_get(); vs = []; fs = []
    for o in [ob] + others:
        k = len(vs); vs += [o.matrix_world @ v.co for v in o.data.vertices]; fs += [[i + k for i in p.vertices] for p in o.data.polygons]
    if ground:
        k = len(vs); vs += [Vector((-9, -9, 0)), Vector((9, -9, 0)), Vector((9, 9, 0)), Vector((-9, 9, 0))]; fs.append([k, k + 1, k + 2, k + 3])
    tree = BVHTree.FromPolygons(vs, fs, epsilon=0.0)
    rnd = np.random.default_rng(3); g = (1 + 5 ** 0.5) / 2
    dirs = [Vector((math.cos(2 * math.pi * i / g) * math.sqrt(1 - ((i + .5) / rays)), math.sin(2 * math.pi * i / g) * math.sqrt(1 - ((i + .5) / rays)), math.sqrt((i + .5) / rays))) for i in range(rays)]
    me = ob.data; me.calc_normals_split(); ca = me.color_attributes['Col']; cache = {}
    for lp in me.loops:
        n = lp.normal; key = (lp.vertex_index, round(n.x, 1), round(n.y, 1), round(n.z, 1))
        if key not in cache:
            o = ob.matrix_world @ me.vertices[lp.vertex_index].co + n * 0.006; q = Vector((0, 0, 1)).rotation_difference(n); s = 0.0
            for d in dirs:
                hit = tree.ray_cast(o, q @ d, reach)
                if hit[0] is not None: s += 1 - (hit[3] / reach) ** 0.7 * 0.8
            cache[key] = 1 - strength * s / rays
        k = max(0.12, cache[key]) ; c = ca.data[lp.index].color
        ca.data[lp.index].color = (c[0] * k, c[1] * k, c[2] * k, 1)
    ca = me.color_attributes['Col']; me.color_attributes.active_color = ca; me.color_attributes.render_color_index = 0

tub = make('tub', [body()]); fix_normals(tub); cut_cockpit(tub)
rest = make('rest', [cover(), pods(), floor(), front_wing(), rear_wing(), halo(), cockpit(), driver(), suspension()]); fix_normals(rest)
b0 = join('body0', [tub, rest])
flap = make('flap0', [rear_wing(True)]); fix_normals(flap); flap.location = P(-2.225, 0, 0.812)
wheel = make('wheel', [steering()]); fix_normals(wheel); wheel.location = P(0.33, 0, 0.565); wheel.rotation_euler = (0.30, 0, 0)
f0 = make('front0', [tyre(RF, WF, 48, True)], 30); r0 = make('rear0', [tyre(RR, WR, 48, True)], 30)
f1 = make('front1', [tyre(RF, WF, 18, False)], 30); r1 = make('rear1', [tyre(RR, WR, 18, False)], 30)
bpy.context.view_layer.update()

def with_flap(src, name):
    a, f = copy(src, name + 'a'), copy(flap, name + 'f'); w = copy(wheel, name + 'w')
    for o in (f, w):
        o.data.transform(o.matrix_world); o.matrix_world.identity()
    bpy.context.view_layer.update()
    return join(name, [a, f, w])
b1 = with_flap(b0, 'body1'); decimate(b1, 0.27)
b2 = with_flap(b0, 'body2'); decimate(b2, 0.055)
bpy.context.view_layer.update()

def wheels_at():
    out = []
    for s in (1, -1):
        for src, l, w, r in ((f1, FRONT, TF, RF), (r1, REAR, TR, RR)):
            o = copy(src, 'tmp'); o.location = P(l, s * w, r); o.scale = (s, 1, 1); out.append(o)
    bpy.context.view_layer.update(); return out
tmp = wheels_at()
occlude(b0, [flap, wheel] + tmp, 0.9); occlude(b1, tmp, 0.9, rays=48); occlude(b2, tmp, 0.9, rays=32)
occlude(flap, [b0], 0.6, ground=False); occlude(wheel, [], 0.1, ground=False)
for o in (f0, r0, f1, r1): occlude(o, [], 0.12, 0.6, 32, False)
for o in tmp: bpy.data.objects.remove(o)

for o in bpy.data.objects:
    if o.type == 'MESH': print('NODE', o.name, 'tris', sum(len(p.vertices) - 2 for p in o.data.polygons), 'verts', len(o.data.vertices))
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'car.glb'), export_format='GLB', export_yup=True, export_apply=True, export_colors=True, export_normals=True, export_texcoords=True, export_materials='EXPORT', export_animations=False, export_cameras=False, export_lights=False)
print('WROTE', os.path.getsize(os.path.join(OUT, 'car.glb')) // 1024, 'KB')
