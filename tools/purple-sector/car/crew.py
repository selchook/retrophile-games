"""Purple Sector's car: the driver (gloved hands round the steering wheel's grips, sleeves, shoulders, helmet).
Soft shapes are distance fields in (x = left, y = up, z = forward); the left arm is built, the right one is its mirror."""
import math
import numpy as np
from .sdf import *

WHEEL = V3(0, 0.592, 0.352)      # the steering wheel's middle on the car, and how far its top leans forward
TILT = 0.34
GRIP = 0.128                     # the grips' distance from the middle
CT, ST = math.cos(TILT), math.sin(TILT)
def to_wheel(p): q = p - WHEEL; return np.stack([q[:, 0], q[:, 1] * CT + q[:, 2] * ST, q[:, 2] * CT - q[:, 1] * ST], 1)
def to_car(p): p = np.atleast_2d(p); return np.stack([p[:, 0], p[:, 1] * CT - p[:, 2] * ST, p[:, 1] * ST + p[:, 2] * CT], 1) + WHEEL

# ---------------------------------------------------------------- the left hand, in the wheel's own frame

FINGERS = [(0.0365, 1.00), (0.0140, 1.04), (-0.0090, 1.00), (-0.0305, 0.88)]     # height on the grip, size: index .. little finger
def ring(deg, r, y): a = math.radians(deg); return V3(GRIP + r * math.cos(a), y, r * math.sin(a))
def finger(i):
    y, s = FINGERS[i]; d = (1.5 - i) * 0.0010
    return [ring(-20, 0.0415, y * 1.02 + d), ring(56, 0.0375, y + 0.0015), ring(116, 0.0325, y - 0.0005), ring(168, 0.0285, y - 0.0025)], [0.0122 * s, 0.0113 * s, 0.0102 * s, 0.0092 * s]
WRIST = V3(GRIP + 0.021, -0.021, -0.090)
THUMB = [V3(GRIP + 0.012, 0.000, -0.068), V3(GRIP - 0.004, 0.030, -0.049), V3(GRIP - 0.017, 0.0535, -0.036), V3(GRIP - 0.0255, 0.0725, -0.0285)]
TR_ = [0.0165, 0.0142, 0.0124, 0.0106]
ELBOW, SHOULDER = V3(0.192, 0.452, -0.022), V3(0.192, 0.560, -0.300)             # on the car
_e = to_wheel(ELBOW[None])[0] - WRIST; FORE = _e / np.linalg.norm(_e)            # from the wrist to the elbow, wheel frame
CUFF = WRIST + FORE * 0.062

def grip_field(p): return smin(cap(p, V3(GRIP - 0.001, -0.066, 0.001), V3(GRIP, 0.0, 0.0), 0.0165, 0.0185), cap(p, V3(GRIP, 0.0, 0.0), V3(GRIP + 0.0005, 0.060, 0.001), 0.0185, 0.0165), 0.01)

def digits(p):
    out = []
    for i in range(4):
        J, R = finger(i); d = cap(p, J[0], J[1], R[0], R[1]); d = smin(d, cap(p, J[1], J[2], R[1], R[2]), 0.003); d = smin(d, cap(p, J[2], J[3], R[2], R[3]), 0.003)
        for j, k in ((0, 0.0016), (1, 0.0011)): o = J[j] - V3(GRIP, J[j][1], 0); o /= np.linalg.norm(o); d = smin(d, egg(p, J[j] + o * (R[j] * 0.55), (R[j] * .82, R[j] * .80, R[j] * .82)) - k, 0.005)
        out.append(d)
    return out

def hand(p):
    D = digits(p); f = D[0]
    for d in D[1:]: f = smin(f, d, 0.0028)
    back = None
    for i in range(4):
        J, R = finger(i); b = cap(p, J[0], WRIST + V3(0.001, FINGERS[i][0] * 0.52, 0.010), R[0] * 1.02, 0.0185); back = b if back is None else smin(back, b, 0.010)
    palm = egg(p, (GRIP + 0.013, -0.005, -0.043), (0.0235, 0.041, 0.036)); body = smin(back, palm, 0.014)
    t = cap(p, THUMB[0], THUMB[1], TR_[0], TR_[1]); t = smin(t, cap(p, THUMB[1], THUMB[2], TR_[1], TR_[2]), 0.004); t = smin(t, cap(p, THUMB[2], THUMB[3], TR_[2], TR_[3]), 0.004)
    body = smin(body, smin(t, cap(p, THUMB[0], WRIST + V3(-0.006, 0.010, 0.006), 0.0165, 0.021), 0.010), 0.009)
    f = smin(f, body, 0.0065)
    # the wrist and the gauntlet over the sleeve
    a = along(p, WRIST, CUFF); w = cap(p, WRIST - FORE * 0.012, CUFF + FORE * 0.02, 0.0285, 0.0375); w = smax(w, (a - 1.0) * 0.062, 0.004); f = smin(f, w, 0.012)
    strap = np.exp(-((a - 0.20) / 0.20) ** 4) * 0.0014; lip = np.exp(-((a - 0.93) / 0.055) ** 2) * 0.0012
    return f - (strap + lip) * (f > -0.004)

def glove(p): return hand(to_wheel(p))

def noise(p, s, seed=0):
    """Smooth random numbers -1..1 at points."""
    q = p / s + 100 + seed * 17.3; i = np.floor(q).astype(np.int64); f = q - i; f = f * f * (3 - 2 * f); r = 0.0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): h = ((i[:, 0] + a) * 73856093 ^ (i[:, 1] + b) * 19349663 ^ (i[:, 2] + c) * 83492791 ^ seed * 2654435761) & 0xffffff; h = (h * 1103515245 + 12345) & 0x7fffffff; r = r + (h / 0x3fffffff - 1) * np.where(a, f[:, 0], 1 - f[:, 0]) * np.where(b, f[:, 1], 1 - f[:, 1]) * np.where(c, f[:, 2], 1 - f[:, 2])
    return r

def shadow(f, p, n, reach=(0.004, 0.010, 0.022, 0.045), k=(0.42, 0.34, 0.26, 0.20)):
    """How much light reaches a point of a field, from the field itself."""
    s = 0.0
    for h, w in zip(reach, k): s = s + w * np.clip(1 - f(p + n * h) / h, 0, 1)
    return np.clip(1 - s, 0.12, 1)

def stitches(d, t, w=0.0006, gap=0.0036):
    """A sewn seam: a shallow groove with a thread beside it. d: distance to the seam line, t: way along it."""
    groove = np.exp(-(d / 0.0011) ** 2); thread = np.exp(-((np.abs(d) - 0.0024) / w) ** 2) * ramp(0.15, 0.4, np.abs((t / gap) % 1 - 0.5) * -1 + 0.62); return groove, thread

def glove_look(P, n):
    """Height, shade and which cloth (0 suit, 0.5 team colour, 1 glove)."""
    p = to_wheel(P); e = 1e-3; H = np.full(len(p), 0.5); nw = to_wheel(P + n * e) - p; nw /= np.linalg.norm(nw, axis=1, keepdims=True)
    D = np.stack(digits(p), 1); i = D.argmin(1); df = D[np.arange(len(p)), i]; a = along(p, WRIST, CUFF); wrist = a > -0.12
    th = np.minimum(cap(p, THUMB[0], THUMB[1], TR_[0], TR_[1]), np.minimum(cap(p, THUMB[1], THUMB[2], TR_[1], TR_[2]), cap(p, THUMB[2], THUMB[3], TR_[2], TR_[3]))); on_f = (df < 0.0030) & (df < th) & ~wrist; on_t = (th < 0.0030) & ~on_f & ~wrist
    q = p - V3(GRIP, 0, 0); out = q.copy(); out[:, 1] = 0; out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-6); face = (nw * out).sum(1); ang = np.degrees(np.arctan2(q[:, 2], q[:, 0])); yc = np.array([f[0] for f in FINGERS])[i]
    cloth = np.ones(len(p)); tone = np.ones(len(p))
    # fingers: seams down both sides, ribbed pads over the joints, grippy tips
    g, s = stitches(face * 0.0112, ang * 0.0006); H -= on_f * g * 0.30; H += on_f * s * 0.30; tone += on_f * s * 1.6
    for c, wd in ((-22, 17), (56, 15), (114, 11)): pad = ramp(1, 0.72, np.abs((ang - c) / wd)) * ramp(0.30, 0.55, face) * on_f; H += pad * (0.20 + 0.10 * np.cos((ang - c) * 0.9)); tone -= pad * 0.10
    # the back of the hand: a padded panel in the team's colour with a piped edge
    bz, by = p[:, 2], p[:, 1]; u = (bz + 0.050) / 0.034; v = (by + 0.001 + (bz + 0.03) * 0.14) / 0.031; panel = np.maximum(np.abs(u), np.abs(v)); panel = np.maximum(panel, (np.abs(u) + np.abs(v)) * 0.66); back = (nw[:, 0] > 0.15) & ~on_f & ~on_t & ~wrist
    inner = back * ramp(1.0, 0.90, panel); rim = back * np.exp(-((panel - 1.0) / 0.05) ** 2); H += inner * 0.16 - rim * 0.32; H += inner * 0.10 * np.cos((v * 0.031 + u * 0.012) / 0.0135 * 6.283); cloth = np.where(back & (panel < 0.95), 0.5, cloth)
    # the thumb
    ta = along(p, THUMB[1], THUMB[3]); ax = THUMB[3] - THUMB[1]; ax = ax / np.linalg.norm(ax); tn = nw - (nw @ ax)[:, None] * ax; g, s = stitches((tn[:, 0] * 0.62 + tn[:, 2] * 0.55 + 0.35) * 0.012, ta * 0.05); H += on_t * (s * 0.30 - g * 0.30); tone += on_t * s * 1.6; tp = on_t * ramp(0.34, 0.16, np.abs(ta - 0.52)) * (nw[:, 2] < -0.35); H += tp * (0.18 + 0.12 * np.cos(ta * 95)); cloth = np.where(on_t & (np.abs(ta - 0.95) < 0.035), 0.5, cloth)
    # palm: silicone dots
    palm = (nw[:, 0] < -0.1) & ~wrist & ~on_t; dots = ramp(0.0016, 0.0009, np.hypot((p[:, 1] + 0.003) % 0.006 - 0.003, (p[:, 2] + 0.003) % 0.006 - 0.003)); H += palm * dots * 0.3
    # the wrist strap with its tab, and the gauntlet's edge
    st = np.exp(-((a - 0.20) / 0.19) ** 8) * wrist; H += st * 0.10 - wrist * np.exp(-((np.abs(a - 0.20) - 0.20) / 0.022) ** 2) * 0.35; tab = st * (nw[:, 0] > 0.0) * (nw[:, 2] < 0.55); cloth = np.where((tab > 0.5) & (np.abs(a - 0.20) < 0.15), 0.5, cloth)
    g, s = stitches((a - 0.84) * 0.062, np.arctan2(nw[:, 1], nw[:, 0]) * 0.034); H += wrist * (s * 0.3 - g * 0.3); tone += wrist * s * 1.6; cloth = np.where(wrist & (a > 0.90), 0.5, cloth)
    H += noise(P, 0.0016, 3) * 0.05 + noise(P, 0.010, 4) * 0.05; sh = shadow(lambda q: np.minimum(glove(q), grip_field(to_wheel(q))), P, n); return np.stack([np.clip(H, 0, 1), np.clip(sh * (0.80 + 0.10 * noise(P, 0.012, 5)) * tone, 0, 1), cloth], 1)

# ---------------------------------------------------------------- sleeve and shoulders, on the car

W_CAR = to_car(WRIST)[0]; CUFF_CAR = to_car(CUFF)[0]
def sleeve(p):
    a = along(p, W_CAR, ELBOW); b = along(p, ELBOW, SHOULDER); fore = cap(p, W_CAR + (ELBOW - W_CAR) * 0.05, W_CAR + (ELBOW - W_CAR) * 0.62, 0.0270, 0.0385); fore = smin(fore, cap(p, W_CAR + (ELBOW - W_CAR) * 0.62, ELBOW, 0.0385, 0.0375), 0.03)
    up = cap(p, ELBOW, SHOULDER, 0.0385, 0.0500); d = smin(fore, up, 0.022); q = p - W_CAR; t = a * 0.33
    th = np.arctan2(p[:, 1] - 0.5, p[:, 0] - 0.17); near = np.exp(-((a - 1.0) / 0.22) ** 2) + np.exp(-((b - 0.06) / 0.2) ** 2) * 0.7; low = np.exp(-((a - 0.16) / 0.13) ** 2)
    folds = np.sin(t * 235 + 1.6 * np.sin(th * 2 + t * 30) + noise(p, 0.05, 1) * 1.8); return d - folds * (0.0004 + 0.0022 * near + 0.0014 * low) - noise(p, 0.032, 2) * 0.0013

def sleeve_look(P, n):
    a = along(P, W_CAR, ELBOW); b = along(P, ELBOW, SHOULDER); H = 0.5 + noise(P, 0.0014, 6) * 0.06 + noise(P, 0.012, 7) * 0.10 + np.sin(a * 60 + noise(P, 0.03, 8) * 3) * 0.05; cloth = np.zeros(len(P)); tone = np.ones(len(P))
    # a band of the team's colour down the outside, sewn on: where it runs follows the arm, not the folds
    on_f = b < 0.03; base = np.where(on_f[:, None], W_CAR + a[:, None] * (ELBOW - W_CAR), ELBOW + b[:, None] * (SHOULDER - ELBOW)); r = P - base; r /= np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-6); th = np.arctan2(r[:, 1], r[:, 0]) - 0.95
    band = np.abs(th) - 0.24; cloth = np.where(band < 0, 0.5, cloth)
    for d in (band, np.abs(np.abs(th) - 0.24) - 0.10): g, s = stitches(d * 0.042, a * 0.33); H += s * 0.3 - g * 0.35; tone += s * 0.5
    sh = shadow(sleeve, P, n, (0.006, 0.014, 0.03), (0.36, 0.30, 0.25)); return np.stack([np.clip(H, 0, 1), np.clip(sh * (0.82 + 0.08 * noise(P, 0.02, 9)) * tone, 0, 1), cloth], 1)

def torso(p):
    q = p.copy(); q[:, 0] = np.abs(q[:, 0]); d = box(p, (0, 0.445, -0.265), (0.165, 0.135, 0.105), 0.085); d = smin(d, cap(q, V3(0.06, 0.575, -0.300), SHOULDER, 0.062, 0.060), 0.05); d = smin(d, cap(p, V3(0, 0.56, -0.27), V3(0, 0.68, -0.20), 0.064, 0.058), 0.03)
    legs = smin(cap(q, V3(0.085, 0.365, -0.200), V3(0.100, 0.395, 0.270), 0.076, 0.058), cap(q, V3(0.100, 0.395, 0.270), V3(0.085, 0.330, 0.520), 0.058, 0.050), 0.03); d = smin(d, legs, 0.04); return d - noise(p, 0.05, 11) * 0.004 - np.sin(p[:, 2] * 150 + noise(p, 0.06, 12) * 3) * 0.0012 * (p[:, 2] > -0.15)
def belts(q): return np.abs(q[:, 0] - 0.078 - (q[:, 1] - 0.5) * 0.12) - 0.026
def torso_look(P, n):
    q = P.copy(); q[:, 0] = np.abs(q[:, 0]); b = belts(q); on = (b < 0) & (P[:, 2] > -0.36) & (P[:, 2] < -0.10) & (P[:, 1] < 0.655); H = 0.42 + noise(P, 0.0016, 6) * 0.06 + noise(P, 0.02, 7) * 0.12 + on * 0.3; g, s = stitches(b + 0.004, P[:, 1]); H += on * s * 0.2
    sh = shadow(torso, P, n, (0.01, 0.03, 0.06), (0.3, 0.25, 0.2)) * (1 - 0.86 * ramp(-0.06, 0.30, P[:, 2])) * (1 - 0.35 * ramp(0.47, 0.40, P[:, 1]) * (P[:, 2] > -0.12));   # the footwell is dark
    return np.stack([np.clip(H, 0, 1), np.clip(sh * (0.80 + 0.08 * noise(P, 0.03, 9)), 0, 1), np.where(on, 0.5, 0.0)], 1)

# ---------------------------------------------------------------- the helmet

HEAD = V3(0, 0.800, -0.165)
def helmet(p):
    q = p - HEAD; q = q.copy(); q[:, 0] = np.abs(q[:, 0]); d = egg(q, (0, 0.006, -0.008), (0.1185, 0.1285, 0.1400)); jaw = egg(q, (0, -0.058, 0.040), (0.098, 0.070, 0.106)); d = smin(d, jaw, 0.045); d = smax(d, -(q[:, 1] + 0.112 + 0.10 * np.clip(q[:, 2], -0.1, 0.0)), 0.014)
    d = smin(d, box(q, (0, 0.0850, -0.1130), (0.052, 0.0045, 0.020), 0.004), 0.020)                                          # the lip at the back
    for x, z in ((0.032, 0.066), (0.030, -0.010)): y = 0.006 + 0.1285 * math.sqrt(max(0, 1 - (x / 0.1185) ** 2 - ((z + 0.008) / 0.14) ** 2)); d = smin(d, egg(turned(q, (x, y - 0.0015, z), 0, 0.35 if z > 0 else -0.05), (0, 0, 0), (0.013, 0.0065, 0.021)), 0.006)   # scoops
    d = smin(d, cap(q, V3(0.108, -0.052, -0.030), V3(0.121, -0.056, -0.030), 0.0085, 0.0085), 0.005)                          # where the neck brace clips on
    for y in (-0.074, -0.090): d = smax(d, -box(q, (0, y, 0.146), (0.026, 0.0038, 0.022), 0.003), 0.003)                       # chin vents
    v = visor(q); return d + ramp(-0.004, 0.004, -v) * 0.0022 + np.exp(-(v / 0.0028) ** 2) * 0.0016
def visor(q):
    """Below 0 inside the eye port (q from the head's middle, x already positive)."""
    a = np.arctan2(q[:, 0], q[:, 2] + 0.030); hi = 0.052 - 0.030 * ramp(0.7, 1.45, a); lo = -0.022 + 0.014 * ramp(0.6, 1.45, a); return np.maximum(np.maximum(q[:, 1] - hi, lo - q[:, 1]), (a - 1.38) * 0.11)

def brace(p):
    """The neck brace's yoke over the shoulders."""
    q = p.copy(); q[:, 0] = np.abs(q[:, 0]); d = cap(q, V3(0.0, 0.655, -0.335), V3(0.075, 0.650, -0.300), 0.020, 0.018); d = smin(d, cap(q, V3(0.075, 0.650, -0.300), V3(0.080, 0.612, -0.185), 0.018, 0.013), 0.02); return smin(d, cap(p, V3(0, 0.66, -0.335), V3(0, 0.735, -0.325), 0.030, 0.022), 0.02)
