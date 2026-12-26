"""People for the pavements: a body from the MakeHuman base mesh (CC0), its age, weight and height mixed from the project's own
targets, bones and weights brought down to the few the game bends, arms hanging and fingers at rest. Metres; x to the figure's left, y up, z ahead."""
import gzip, json, math, os
import numpy as np

BONES = ['pelvis', 'waist', 'chest', 'neck', 'head', 'claL', 'claR', 'uarL', 'uarR', 'farL', 'farR', 'hanL', 'hanR', 'thiL', 'thiR', 'calL', 'calR', 'fooL', 'fooR', 'balL', 'balR', 'sktF', 'sktB'] # the last two carry the front and the back of skirts and coats
PARENT = [-1, 0, 1, 2, 3, 2, 2, 5, 6, 7, 8, 9, 10, 0, 0, 13, 14, 15, 16, 17, 18, 0, 0]
FROM = {'pelvis': 'pelvis', 'spine_01': 'waist', 'spine_02': 'waist', 'spine_03': 'chest', 'neck_01': 'neck', 'head': 'head', 'clavicle': 'cla', 'upperarm': 'uar', 'lowerarm': 'far', 'hand': 'han', 'thigh': 'thi', 'calf': 'cal', 'foot': 'foo', 'ball': 'bal'}
B = {b: i for i, b in enumerate(BONES)}
JOINT = {'pelvis': 'joint-pelvis', 'waist': 'joint-spine-3', 'chest': 'joint-spine-2', 'neck': 'joint-neck', 'head': 'joint-head', 'claL': 'joint-l-clavicle', 'uarL': 'joint-l-shoulder', 'farL': 'joint-l-elbow', 'hanL': 'joint-l-hand', 'thiL': 'joint-l-upper-leg', 'calL': 'joint-l-knee', 'fooL': 'joint-l-ankle', 'balL': 'joint-l-foot-1'}

def rot(axis, a):
    x, y, z = np.asarray(axis, float) / np.linalg.norm(axis); c, s = math.cos(a), math.sin(a); C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])
def quat(R):
    w = math.sqrt(max(0, 1 + R[0, 0] + R[1, 1] + R[2, 2])) / 2
    if w > 1e-4: return np.array([w, (R[2, 1] - R[1, 2]) / (4 * w), (R[0, 2] - R[2, 0]) / (4 * w), (R[1, 0] - R[0, 1]) / (4 * w)])
    v, V = np.linalg.eigh((R + R.T) / 2); return np.array([0, *V[:, 2]])
def qmul(a, b): w, x, y, z = a.T; W, X, Y, Z = b.T; return np.stack([w * W - x * X - y * Y - z * Z, w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W], -1)

class Base:
    """The files of a clone of github.com/makehumancommunity/mpfb2 (their data is CC0)."""
    def __init__(s, repo):
        s.d = os.path.join(repo, 'src', 'mpfb', 'data'); V, T, s.quads, s.tuv, g = [], [], {}, {}, None
        for l in open(os.path.join(s.d, '3dobjs', 'base.obj')):
            if l.startswith('v '): V.append([float(q) for q in l.split()[1:4]])
            elif l.startswith('vt '): T.append([float(q) for q in l.split()[1:3]])
            elif l.startswith('g '): g = l.split()[1]
            elif l.startswith('f '):
                q = [p.split('/') for p in l.split()[1:]]; s.quads.setdefault(g, []).append([int(p[0]) - 1 for p in q]); s.tuv.setdefault(g, []).append([int(p[1]) - 1 for p in q] if len(q[0]) > 1 and q[0][1] else [0] * len(q))
        s.v, s.t = np.array(V), np.array(T); s.names = None; w = json.load(open(os.path.join(s.d, 'rigs', 'standard', 'weights.game_engine.json')))['weights']; s.full = [k for k in w if k != 'Root']; s.w = np.zeros((len(s.v), len(s.full)))
        for i, k in enumerate(s.full):
            for v, a in w[k]: s.w[v, i] = a
        s.w /= np.maximum(s.w.sum(1, keepdims=True), 1e-9); r = json.load(open(os.path.join(s.d, 'rigs', 'standard', 'rig.game_engine.json'))); s.up = {k: r[k]['parent'] for k in r}; s.cube = {k: r[k]['head']['cube_name'] for k in r}
    def target(s, name):
        d = np.zeros_like(s.v)
        for l in gzip.open(os.path.join(s.d, 'targets', name + '.target.gz'), 'rt'):
            if l[0] == '#' or not l.strip(): continue
            i, *q = l.split(); d[int(i)] = [float(k) for k in q]
        return d

REST = dict(index=(17, 26, 16), middl=(23, 30, 18), ring_=(28, 32, 20), pinky=(31, 32, 20), thumb=(4, 8, 8), close=20) # how far the fingers bend, degrees a joint
FIST = dict(index=(40, 62, 40), middl=(46, 64, 40), ring_=(50, 64, 40), pinky=(52, 62, 40), thumb=(14, 34, 40), close=44) # round something three centimetres thick
FINGERS = [f'{f}_0{k}_{q}' for q in 'lr' for f in ('thumb', 'index', 'middle', 'ring', 'pinky') for k in (1, 2, 3)] # the joints of a hero's fingers, after BONES
def body(base, sex, old=0., weight=0., muscle=0., tall=1.75, race=(('caucasian', 1.),), extra=(), arms=9, legs=1.6, fist=False, fingers=False, closet=()):
    """weight and muscle from -1 to 1; extra: more targets with their share; fist: also how the hands close (tools/purple-sector/build-crew.py);
    fingers: also the joints of every finger, for hands that can take hold of things; closet: garments (closet.py) that are put on before the arms go down."""
    v = base.v.copy()
    for age, ka in (('young', 1 - old), ('old', old)):
        if ka <= 0: continue
        for r, kr in race: v += base.target(f'macrodetails/{r}-{sex}-{age}') * ka * kr
        lw, lm = ('maxweight' if weight > 0 else 'minweight'), ('maxmuscle' if muscle > 0 else 'minmuscle'); aw, am = abs(weight), abs(muscle)
        for w, kw in ((lw, aw), ('averageweight', 1 - aw)):
            for m, km in ((lm, am), ('averagemuscle', 1 - am)):
                if kw * km > 0: v += base.target(f'macrodetails/universal-{sex}-{age}-{m}-{w}') * ka * kw * km
        v += base.target(f'macrodetails/proportions/{sex}-{age}-averagemuscle-averageweight-idealproportions') * ka * .35
    for n, k in extra: v += base.target(n) * k
    nb = 13380; k = tall / (v[:nb, 1].max() - v[:nb, 1].min()); v = v * k; J = lambda name: v[np.unique(np.array(base.quads[name]))].mean(0)
    # arms to the sides, fingers bent a little, feet closer together
    head = {b: J(base.cube[b]) for b in base.full}; order, todo = [], list(base.full)
    while todo:
        for b in list(todo):
            if base.up[b] in order or base.up[b] == 'Root': order.append(b); todo.remove(b)
    turn = {}
    for e, q in ((1, 'l'), (-1, 'r')):
        d = head[f'lowerarm_{q}'] - head[f'upperarm_{q}']; a = math.atan2(d[0] * e, -d[1]) - math.radians(arms); turn[f'clavicle_{q}'] = rot((0, 0, 1), -e * math.radians(3)); turn[f'upperarm_{q}'] = rot((0, 0, 1), -e * (a - math.radians(3))) ; f = rot((0, 0, 1), -e * a) @ (head[f'hand_{q}'] - head[f'lowerarm_{q}']); f /= np.linalg.norm(f)
        want = np.array([e * math.sin(math.radians(arms * .35)), -1, .20]); want /= np.linalg.norm(want); ax = np.cross(f, want); turn[f'lowerarm_{q}'] = rot(ax, math.asin(min(1, np.linalg.norm(ax)))) if np.linalg.norm(ax) > 1e-6 else np.eye(3)
        d = head[f'foot_{q}'] - head[f'thigh_{q}']; turn[f'thigh_{q}'] = rot((0, 0, 1), -e * (math.atan2(d[0] * e, -d[1]) - math.radians(legs))) ; turn[f'foot_{q}'] = turn[f'thigh_{q}'].T @ rot((0, 1, 0), e * math.radians(-1))
    worn = [(c.fit(v), c.bones(base.w)) for c in closet]
    limb = [i for i, b in enumerate(base.full) if b.startswith(('upperarm', 'lowerarm', 'hand')) or b[:5] in ('index', 'middl', 'ring_', 'pinky', 'thumb')]
    def pose(bend, more=()):
        A, P = {}, {}
        for b in order:
            up = base.up[b]; RA, PA = (A[up], P[up] + A[up] @ (head[b] - head[up])) if up in A else (np.eye(3), head[b]); R = turn.get(b, np.eye(3))
            if b[:5] in ('index', 'middl', 'ring_', 'pinky') or b.startswith('thumb'): # curl about the line across the palm
                q = b[-1]; ac = head[f'index_01_{q}'] - head[f'pinky_01_{q}']; k3 = int(b.split('_')[1]); R = rot(ac, (-1 if q == 'l' else 1) * math.radians(bend[b[:5]][k3 - 1]))
                if b == 'thumb_01_' + q: t, i = head['thumb_03_' + q] - head[b], head['index_02_' + q] - head['index_01_' + q]; R = rot(np.cross(t, i), math.radians(bend['close'])) @ R # the thumb lies closer to the hand
                A[b] = RA @ R
            elif b in turn: A[b] = (R if b.startswith('clav') else R @ np.eye(3)) @ (RA if not b.startswith('foot') else RA)
            else: A[b] = RA
            P[b] = PA
        R3 = np.array([A[b] for b in base.full]); qr = np.array([quat(A[b]) for b in base.full]); T = np.array([P[b] - A[b] @ head[b] for b in base.full]); qd = .5 * qmul(np.concatenate([np.zeros((len(T), 1)), T], 1), qr) # dual quaternions keep the shoulders full
        def bent(v, w):
            piv = w.argmax(1); sg = np.sign((qr[piv] @ qr.T)); sg[sg == 0] = 1; W = w * sg; r, d = W @ qr, W @ qd; n = np.maximum(np.linalg.norm(r, axis=1, keepdims=True), 1e-9); r, d = r / n, d / n
            c = r * np.array([1, -1, -1, -1]); p = qmul(qmul(r, np.concatenate([np.zeros((len(v), 1)), v], 1)), c)[:, 1:] + 2 * qmul(d, c)[:, 1:]; free = w.sum(1) < .5; p[free] = v[free]
            u = w[:, limb].sum(1); m = np.clip(4 * u * (1 - u), 0, 1)[:, None] * .6; return p * (1 - m) + (np.einsum('vb,bij,vj->vi', w, R3, v) + w @ T + (free * 1.)[:, None] * v) * m # but not round like balls
        for x, w in more: x[:] = bent(x, w)
        return bent(v, base.w), P, A
    p, P, A = pose(REST, worn)
    J2 = lambda b: P[b]; j = np.zeros((len(BONES), 3)); names = {'pelvis': 'pelvis', 'waist': 'spine_02', 'chest': 'spine_03', 'neck': 'neck_01', 'head': 'head'}
    for b in BONES:
        if b in names: j[B[b]] = J2(names[b])
        elif b[-1] in 'LR' and b[:3] != 'skt': j[B[b]] = J2({'cla': 'clavicle', 'uar': 'upperarm', 'far': 'lowerarm', 'han': 'hand', 'thi': 'thigh', 'cal': 'calf', 'foo': 'foot', 'bal': 'ball'}[b[:3]] + '_' + b[-1].lower())
    j[B['sktF']] = j[B['sktB']] = (j[B['thiL']] + j[B['thiR']]) / 2
    few = np.zeros((len(base.full), len(BONES)))
    for i, b in enumerate(base.full): k2 = b.rsplit('_', 1); q = FROM.get(b) or (FROM[k2[0]] + k2[1].upper() if k2[0] in FROM else 'han' + b[-1].upper()); few[i, B[q]] = 1
    W = base.w @ few; y0 = p[:nb, 1].min(); p[:, 1] -= y0; j[:, 1] -= y0; return dict(v=p, j=j, w=W, base=base, sex=sex, tall=tall, worn=[(x - (0, y0, 0), w @ few) for x, w in worn], **({} if not fist else dict(fist=pose(FIST)[0] - (0, y0, 0) - p, knuckles={b: P[b] - (0, y0, 0) for b in P if b[:5] in REST})), **({} if not fingers else dict(fingers=knuckles(base, p, P, A, head, J, y0))))

def knuckles(base, p, P, A, head, J, y0):
    """The fingers of the left hand as they rest (the right hand is its mirror image): three joints and the tip of each, the line each bends
    about, how thick each part is from its middle to its pad; the palm where a bar would lie in it. And what share of a corner each joint has."""
    n = lambda a: a / np.linalg.norm(a); out = dict(w=base.w[:, [base.full.index(b) for b in FINGERS]], joints=[], bend=[], pad=[], rest=[]); at = lambda b: P[b] - (0, y0, 0); names = ('thumb', 'index', 'middle', 'ring', 'pinky')
    across = n(at('index_01_l') - at('pinky_01_l')); along = n(at('middle_01_l') - P['hand_l'] + (0, y0, 0)); palm = n(np.cross(along, across))
    if palm[0] > 0: palm = -palm # the left palm looks to the right
    for k, f in enumerate(names):
        b3 = f + '_03_l'; tip = at(b3) + A[b3] @ (J(f'joint-l-finger-{k + 1}-4') - head[b3]); q = [at(f'{f}_0{i}_l') for i in (1, 2, 3)] + [tip]; d = n(q[3] - q[0])
        if k: ax = n(across - (across @ d) * d); ax = ax * np.sign(np.cross(ax, d) @ palm)
        else: # the thumb bends towards its pad: the flat side of its last part
            m = base.w[:, base.full.index(b3)] > .6; v = p[m] - p[m].mean(0); e = n(q[3] - q[2]); v = v - (v @ e)[:, None] * e; flat = np.linalg.eigh(v.T @ v)[1]; pad = flat[:, 1]; pad = pad * np.sign(pad @ (at('middle_01_l') + palm * .03 - tip)); ax = n(np.cross(e, pad))
        out['joints'].append(q); out['bend'].append(ax); out['rest'].append(REST[f[:5] if f != 'ring' else 'ring_']); pads = []
        for i in (1, 2, 3):
            m = base.w[:, base.full.index(f'{f}_0{i}_l')] > .6; e = n(q[i] - q[i - 1]); side = n(np.cross(ax, e)); v = p[m] - q[i - 1]; t = v @ e / np.linalg.norm(q[i] - q[i - 1]); mid = (t > .25) & (t < .85); pads.append(float((v[mid] @ side).max()) if mid.any() else .008)
        out['pad'].append(pads)
    mid = P['hand_l'] - (0, y0, 0); c = mid + (sum(at(f + '_01_l') for f in names[1:]) / 4 - mid) * .84; m = base.w[:, base.full.index('hand_l')] + sum(base.w[:, base.full.index(f + '_01_l')] for f in names[1:]) > .8; v = p[m] - c; near = np.linalg.norm(v - (v @ palm)[:, None] * palm, axis=1) < .011
    out['palm'] = c + palm * (v[near] @ palm).max(); out['normal'], out['across'], out['along'], out['wrist'] = palm, across, along, mid; return out
