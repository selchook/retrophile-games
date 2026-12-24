"""Purple Sector's car: the steering wheel and the cockpit round it.
The wheel is built in its own frame (x = left, y = up, z = forward) with its face towards the driver (-z)."""
import math
import numpy as np
from .shapes import *
from .body import CHASSIS, opening, n3
from .sdf import V3, box, cap, egg, ramp, smax, smin, solid
from .crew import GRIP, TILT, WHEEL, grip_field, noise, to_car

RUBBER = (0.030, 0.030, 0.033)
FOAM = (0.026, 0.026, 0.030)
ALLOY = (0.42, 0.42, 0.46)
RED, GREEN, BLUE, YELLOW, WHITE, ORANGE, VIOLET = (0.62, 0.02, 0.03), (0.02, 0.42, 0.10), (0.02, 0.14, 0.62), (0.72, 0.46, 0.01), (0.74, 0.74, 0.74), (0.80, 0.18, 0.01), (0.30, 0.05, 0.68)

def L(x, y, z): return (z, x, y)                             # wheel frame -> the parts' (l, w, h)

FACE = -0.0125                                               # where the wheel's front is
def wheel_body(p):
    q = p.copy(); q[:, 0] = np.abs(q[:, 0]); d = box(p, (0, 0.002, 0), (0.0885, 0.0600, 0.0125), 0.0085); d = smax(d, (q[:, 0] * 0.80 - q[:, 1] * 0.60 - 0.0860), 0.010)
    d = smin(d, cap(q * V3(1, 1, 1.25), V3(0.070, 0.0470, 0.0), V3(GRIP - 0.004, 0.0570, 0.0), 0.0125, 0.0120), 0.014); d = smin(d, cap(q * V3(1, 1, 1.25), V3(0.066, -0.0400, 0.0), V3(GRIP - 0.004, -0.0640, 0.0), 0.0120, 0.0120), 0.014)
    d = smin(d, box(p, (0, 0.0635, -0.0030), (0.0630, 0.0085, 0.0110), 0.006), 0.008); return d

BUTTONS = [(0.0735, 0.0430, 0.0056, RED), (0.0775, 0.0245, 0.0052, YELLOW), (0.0775, 0.0070, 0.0052, WHITE), (0.0720, -0.0115, 0.0052, BLUE), (-0.0735, 0.0430, 0.0056, GREEN), (-0.0775, 0.0245, 0.0052, VIOLET), (-0.0775, 0.0070, 0.0052, ORANGE), (-0.0720, -0.0115, 0.0052, WHITE), (0.0250, -0.0125, 0.0044, GREEN), (-0.0250, -0.0125, 0.0044, RED)]
KNOBS = [(0.0510, -0.0360, 0.0125, YELLOW), (0.0, -0.0370, 0.0145, RED), (-0.0510, -0.0360, 0.0125, BLUE)]

def wheel_trim(D):
    """Buttons, knobs, screen frame, paddles, hub."""
    p = Part(); s = n3(D, 18, 8, 6)
    for x, y, r, c in BUTTONS:
        lathe(p, [(0.002, r + 0.0030), (-0.0016, r + 0.0030), (-0.0026, r + 0.0022), (-0.0026, r + 0.0006), (-0.0010, r + 0.0004)], L(x, y, FACE), (1, 0, 0), s, 'soft', colour=[RUBBER, RUBBER, RUBBER, BLACK]); lathe(p, [(0.0, r), (-0.0042, r), (-0.0052, r * 0.86), (-0.0056, r * 0.55), (-0.0056, 0.0)], L(x, y, FACE), (1, 0, 0), s, 'soft', c)
    for x, y, r, c in KNOBS:
        lathe(p, [(0.002, r + 0.0032), (-0.0012, r + 0.0032), (-0.0020, r + 0.0022), (-0.0020, r)], L(x, y, FACE), (1, 0, 0), s, 'soft', colour=[c, c, BLACK]); G = []
        for z, k in ((0.0, 0.96), (-0.0105, 0.90), (-0.0125, 0.80), (-0.0128, 0.0)): m = s * 2; G.append([L(x + r * k * (1 + (0.07 if i % 2 and k > 0.85 else 0)) * math.cos(2 * math.pi * i / m), y + r * k * (1 + (0.07 if i % 2 and k > 0.85 else 0)) * math.sin(2 * math.pi * i / m), FACE + z) for i in range(m)])
        grid(p, G, 'soft', (0.05, 0.05, 0.055), True, (True, True)); tube(p, [L(x, y + r * 0.10, FACE - 0.0128), L(x, y + r * 0.80, FACE - 0.0126)], 0.0011, 5, 'soft', WHITE)
    if D == 0:
        # screen frame and the light strip's hood
        O = rounded(np.array([(0.0590, 0.0540), (-0.0590, 0.0540), (-0.0590, -0.0040), (0.0590, -0.0040)]), 2, 0.004); c = np.array([0, 0.025]); G = [[L(x, y, FACE + 0.001) for x, y in c + (O - c) * 1.020], [L(x, y, FACE - 0.0030) for x, y in c + (O - c) * 1.012], [L(x, y, FACE - 0.0034) for x, y in c + (O - c) * 0.985], [L(x, y, FACE - 0.0012) for x, y in c + (O - c) * 0.955]]; grid(p, G, 'soft', (0.02, 0.02, 0.022), True)
        # thumb wheels let into the upper corners
        for sd in (1, -1):
            m = 28; G = [[L(sd * (0.0945 + z), 0.0545 + (0.0082 + (0.0007 if i % 2 else 0)) * math.sin(2 * math.pi * i / m), FACE + 0.0040 - (0.0082 + (0.0007 if i % 2 else 0)) * math.cos(2 * math.pi * i / m)) for i in range(m)] for z in (-0.0036, 0.0036)]; grid(p, G, 'soft', (ORANGE if sd > 0 else VIOLET), True, (True, True))
        # screws
        for x, y in ((0.0820, 0.0560), (-0.0820, 0.0560), (0.0600, -0.0520), (-0.0600, -0.0520)): lathe(p, [(0.0, 0.0030), (-0.0010, 0.0030), (-0.0014, 0.0022), (-0.0014, 0.0)], L(x, y, FACE), (1, 0, 0), 10, 'soft', ALLOY)
        # paddles behind: gears above, clutch below
        for sd in (1, -1):
            def pad(O, z, t, bend, col):
                O = rounded(np.array(O), 2, 0.008); V = [P(*L(sd * x, y, z + bend * max(0, x - 0.05) + s_)) for s_ in (t / 2, -t / 2) for x, y in O]; n = len(O); F = [list(range(n)), list(range(2 * n - 1, n - 1, -1))] + [[k, k + n, (k + 1) % n + n, (k + 1) % n] for k in range(n)]
                if volume(V, F) < 0: F = [f[::-1] for f in F]
                uv = [(x, y) for x, y in O] * 2; p.add(V, F, [[uv[i] for i in f] for f in F], 'carbon', col)
            pad([(0.030, 0.004), (0.088, 0.000), (0.112, 0.010), (0.113, 0.046), (0.100, 0.052), (0.050, 0.038), (0.030, 0.030)], 0.027, 0.0030, 0.10, CARBON); pad([(0.030, -0.030), (0.090, -0.050), (0.108, -0.048), (0.108, -0.022), (0.090, -0.014), (0.030, -0.012)], 0.030, 0.0030, 0.06, CARBON)
        lathe(p, [(0.008, 0.034), (0.020, 0.034), (0.024, 0.030), (0.040, 0.030), (0.042, 0.027), (0.060, 0.026), (0.060, 0.0)], L(0, 0, 0), (1, 0, 0), 28, 'soft', colour=[ALLOY, ALLOY, VIOLET, ALLOY, (0.10, 0.10, 0.11), (0.10, 0.10, 0.11)])
    return p

def wheel_face():
    """The flat front between the buttons: labels are painted on it in the game. uv: 0.30 m by 0.16 m round the middle."""
    p = Part(); n = 40; O = rounded(np.array([(0.0800, 0.0530), (-0.0800, 0.0530), (-0.0800, -0.0220), (-0.0580, -0.0520), (0.0580, -0.0520), (0.0800, -0.0220)]), 2, 0.006); V = [P(*L(x, y, FACE - 0.0004)) for x, y in O]; f = list(range(len(O))); uv = [(0.5 - x / 0.30, 0.5 + y / 0.16) for x, y in O]; a = [Vector(V[i]) for i in (0, len(O) // 3, 2 * len(O) // 3)]
    if (a[1] - a[0]).cross(a[2] - a[0]).y < 0: f = f[::-1]; uv = uv[::-1]
    p.add(V, [f], [uv], 'face', (1, 1, 1)); return p

def screen():
    """The display (uv 0..1; v 0.86..1 is the strip of shift lights above it)."""
    p = Part()
    def quad(x, y0, y1, z, v0, v1): V = [P(*L(a, b, z)) for a, b in ((x, y0), (-x, y0), (-x, y1), (x, y1))]; uv = [(0, v0), (1, v0), (1, v1), (0, v1)]; f = [0, 1, 2, 3]; q = [Vector(v) for v in V]; ok = (q[1] - q[0]).cross(q[2] - q[0]).y > 0; f = f if ok else f[::-1]; p.add(V, [f], [[uv[i] for i in f]], 'screen', (1, 1, 1))
    quad(0.0565, -0.0015, 0.0515, FACE - 0.0016, 0.0, 0.86); quad(0.0565, 0.0585, 0.0680, FACE - 0.0020, 0.86, 1.0); return p

def grips():
    def colour(p, n): k = 0.85 + 0.15 * noise(p, 0.004, 3); return np.outer(k, RUBBER)
    f = lambda p: grip_field(np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1)) - 0.0006 * np.sin(p[:, 1] * 900); return solid('grips', f, (-0.155, -0.092, -0.026), (0.155, 0.086, 0.026), 0.0045, 2600, 'soft', colour)

# ---------------------------------------------------------------- the cockpit

def top_at(l, w):
    """How high the bodywork is over a point beside the opening."""
    S = curve(CHASSIS, 160, 5, 0.35); S = S[S[:, 0].argsort()]; q = [np.interp(l, S[:, 0], S[:, i]) for i in range(8)]; hw, b, t, mid, et = q[2], q[3], q[4], q[5], q[6]; m = b + (t - b) * mid; return m + (t - m) * max(0.0, 1 - min(1, abs(w) / hw) ** et) ** (1 / et)

def rim(D):
    """The soft edge round the opening, the head surround, the hood over the dials, padded sides."""
    p = Part(); O = opening(n3(D, 72, 32, 16)); pts = [(l, w, top_at(l, w) - 0.001) for l, w in O]; G = []
    for i, q in enumerate(pts):
        a, b = np.array(pts[i - 1]), np.array(pts[(i + 1) % len(pts)]); d = b - a; d /= np.linalg.norm(d); o = np.array([d[1], -d[0], 0]); o = o if np.dot(o[:2], np.array(q[:2]) - (0.05, 0)) > 0 else -o; k = n3(D, 8, 6, 4); G.append([np.array(q) + o * 0.0050 * math.cos(2 * math.pi * j / k) + V3(0, 0, 1) * 0.0040 * math.sin(2 * math.pi * j / k) for j in range(k)])
    G.append(G[0]); grid(p, G, 'soft', RUBBER, True); return p

def pads(D):
    """The lacquered head-rest wings lying along both edges of the opening, from beside the helmet to the hands."""
    p = Part(); loft(p, [(0.392, 0.193, 0.010, 0.660, 0.672, .5, 2.4, 2.4), (0.380, 0.196, 0.020, 0.652, 0.682, .5, 3, 3), (0.330, 0.207, 0.027, 0.650, 0.690, .55, 3.4, 3), (0.200, 0.226, 0.031, 0.652, 0.704, .55, 3.6, 3), (0.020, 0.238, 0.034, 0.660, 0.726, .55, 3.6, 3), (-0.180, 0.241, 0.037, 0.668, 0.752, .55, 3.6, 3), (-0.330, 0.236, 0.040, 0.676, 0.772, .55, 3.4, 3), (-0.430, 0.226, 0.034, 0.690, 0.768, .5, 3, 3), (-0.450, 0.224, 0.020, 0.705, 0.752, .5, 2.4, 2.4)], n3(D, 30, 12, 5), n3(D, 24, 12, 8))
    # the black knee and elbow padding below them
    if D < 2: tube(p, [(0.430, 0.166, 0.628, 0.35), (0.400, 0.176, 0.628, 0.9), (0.300, 0.194, 0.626, 1), (0.120, 0.211, 0.628, 1), (-0.100, 0.217, 0.634, 1), (-0.300, 0.205, 0.644, 1)], 0.030, n3(D, 14, 6, 4), 'soft', FOAM, flat=0.62, rows=n3(D, 24, 8, 3), up=(0, 1, 0))
    return p.both()

def surround(D):
    """The padded collar behind and beside the helmet."""
    def f(p):
        q = p.copy(); q[:, 0] = np.abs(q[:, 0]); y = 0.722 + 0.05 * ramp(-0.05, -0.40, p[:, 2]); s = q * V3(1, 1, 1); s[:, 1] -= y
        bar = box(s, (0.200, -0.004, -0.235), (0.028, 0.028, 0.150), 0.022); back = box(s, (0, 0.012, -0.405), (0.200, 0.046, 0.055), 0.030); d = smin(bar, back, 0.05); return smax(d, -(np.linalg.norm((p - V3(0, 0.80, -0.155)) * V3(1, 0.4, 0.86), axis=1) - 0.150), 0.02)
    return solid('surround', f, (-0.245, 0.665, -0.475), (0.245, 0.845, 0.085), n3(D, 0.011, 0.018, 0.03), n3(D, 2600, 500, 120), 'soft', lambda p, n: np.outer(0.75 + 0.5 * ramp(-0.4, 0.9, n[:, 1]), FOAM))

def dash(D):
    """In front of the wheel: the hood, the bulkhead under it with its few switches, the column."""
    p = Part(); m = n3(D, 25, 11, 5); G = []
    for l, dh, k in ((0.560, -0.004, 1.0), (0.535, 0.006, 1.0), (0.505, 0.004, 0.98), (0.480, -0.010, 0.96), (0.478, -0.018, 0.955), (0.500, -0.016, 0.95), (0.515, -0.030, 0.95), (0.515, -0.200, 0.95)):
        w = (0.196 - max(0, l - 0.50) * 0.75) * k; G.append([(l - 0.040 * abs(a) ** 2.4 * (l < 0.55), a * w, top_at(0.560, 0) - 0.004 + 0.010 * (1 - abs(a) ** 2.2) * (l < 0.55) + dh - 0.010 * abs(a) ** 3) for a in np.linspace(-1, 1, m)])
    grid(p, G, 'carbon', (0.42, 0.42, 0.45), False, face_to=(-0.2, 0, 1.2))
    if D == 0:
        a, b = to_car(V3(0, 0, 0.058))[0], to_car(V3(0, 0, 0.175))[0]; tube(p, [(a[2], a[0], a[1]), (b[2], b[0], b[1])], 0.021, 14, 'soft', (0.09, 0.09, 0.10)); lathe(p, [(0.0, 0.040), (0.012, 0.040), (0.016, 0.034), (0.030, 0.026)], (a[2] + 0.015, a[0], a[1] - 0.005), (math.cos(TILT), 0, -math.sin(TILT)), 20, 'soft', (0.16, 0.16, 0.18))
        for i, (w, c) in enumerate(((0.128, RED), (0.150, ORANGE), (-0.128, BLUE), (-0.150, GREEN))): lathe(p, [(0, 0.0075), (-0.004, 0.0075), (-0.005, 0.0055), (-0.016, 0.0045), (-0.017, 0.0)], (0.505, w, 0.585), (1, 0, 0), 12, 'soft', colour=[ALLOY, ALLOY, c, c])
    return p
