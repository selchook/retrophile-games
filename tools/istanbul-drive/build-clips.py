"""Istanbul Drive: the movements people have been recorded in. Reads the clips of Quaternius' Universal Animation Library (CC0, docs/assets/LICENSES.md),
tells each joint's turn against its parent on the game's own bones and writes games/istanbul-drive/clips.ts.
  python3 -I tools/istanbul-drive/build-clips.py <.../Unreal-Godot folder with UAL1_Standard.glb and UAL1_Standard_RM.glb> games/istanbul-drive/clips.ts
The pack's own figure stands like a wrestler: bent back, arms wide, one foot ahead. Clips of standing, walking and sitting are set upright on the way."""
import base64, json, struct, sys
import numpy as np

FPS = 20
# the game's bones (figures.ts, without the two for cloth): which joint of the pack turns each, and whose turn it is told against
BONES = [('pelvis', 'pelvis', None), ('waist', 'spine_02', 'pelvis'), ('chest', 'spine_03', 'spine_02'), ('neck', 'neck_01', 'spine_03'), ('head', 'Head', 'neck_01')] + [(f'{g}{e}', f'{n}_{s}', u if u == 'spine_03' or u == 'pelvis' else f'{u}_{s}') for g, n, u in (('cla', 'clavicle', 'spine_03'), ('uar', 'upperarm', 'clavicle'), ('far', 'lowerarm', 'upperarm'), ('han', 'hand', 'lowerarm'), ('thi', 'thigh', 'pelvis'), ('cal', 'calf', 'thigh'), ('foo', 'foot', 'calf'), ('bal', 'ball', 'foot')) for e, s in (('L', 'l'), ('R', 'r'))]
HUNCH = 7.0 # degrees a joint of the back is set upright by
LOOSE = dict(idle=(14, .25), walk=(11, .25), formal=(9, .25), jog=(4, .3), sprint=(0, .3), sit=(0, .5), sitdown=(6, .4), standup=(6, .4), bump=(12, .3), start=(12, .3), land=(4, .5), dance=(0, .4)) # fists become hands that hang: the elbow straighter by (degrees), how much of the wrist's bend stays
# name in the game: clip of the pack, loops, how much of the hunch goes, how far the arms come in (degrees), how much of the turned hips stays, from ... to (share)
CLIPS = dict(idle=('Idle_Loop', 1, 1, 9.5, .3), talk=('Idle_Talking_Loop', 1, 1, 6, .3), walk=('Walk_Loop', 1, 1, 8.5, 1), formal=('Walk_Formal_Loop', 1, .9, 10, 1), jog=('Jog_Fwd_Loop', 1, 2.1, 19, 1), sprint=('Sprint_Loop', 1, 2.2, 14, 1),
    sit=('Sitting_Idle_Loop', 1, .9, 2, 1), chat=('Sitting_Talking_Loop', 1, .9, 6, 1), sitdown=('Sitting_Enter', 0, .9, 4, .4), standup=('Sitting_Exit', 0, .9, 4, .4), drive=('Driving_Loop', 1, 1, 3, 1), kneel=('Fixing_Kneeling', 0, .8, 6, .5),
    jump=('Jump_Start', 0, .8, 6, .5), land=('Jump_Land', 0, .8, 7, .5), roll=('Roll', 0, .3, 5, .6), bump=('Hit_Chest', 0, 1, 8, .3), start=('Hit_Head', 0, 1, 8, .3), dance=('Dance_Loop', 1, 1, 6, 1), sitfall=('Death01', 0, .6, 5, .5, 0, .52))

def load(path):
    d = open(path, 'rb').read(); l = struct.unpack('<I', d[12:16])[0]; j = json.loads(d[20:20 + l]); b = d[28 + l:]
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}[a['type']]; assert a['componentType'] == 5126; return np.frombuffer(b, '<f4', a['count'] * n, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, n).astype(float)
    return j, acc
def mat(q):
    x, y, z, w = np.moveaxis(q / np.linalg.norm(q, axis=-1, keepdims=True), -1, 0); return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], -1), np.stack([2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], -1), np.stack([2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1)], -2)
def quat(M):
    """x, y, z, w of many rotations."""
    K = np.empty(M.shape[:-2] + (4, 4)); t = lambda i, j: M[..., i, j]
    K[..., 0, 0] = t(0, 0) - t(1, 1) - t(2, 2); K[..., 1, 1] = t(1, 1) - t(0, 0) - t(2, 2); K[..., 2, 2] = t(2, 2) - t(0, 0) - t(1, 1); K[..., 3, 3] = t(0, 0) + t(1, 1) + t(2, 2)
    for a, b, v in ((0, 1, t(0, 1) + t(1, 0)), (0, 2, t(0, 2) + t(2, 0)), (1, 2, t(1, 2) + t(2, 1)), (0, 3, t(2, 1) - t(1, 2)), (1, 3, t(0, 2) - t(2, 0)), (2, 3, t(1, 0) - t(0, 1))): K[..., a, b] = K[..., b, a] = v
    return np.linalg.eigh(K)[1][..., 3]
def turn(axis, deg): a = np.radians(np.asarray(deg, float)); h = np.zeros(a.shape + (4,)); h[..., axis] = np.sin(a / 2); h[..., 3] = np.cos(a / 2); return mat(h)
T_ = lambda M: np.swapaxes(M, -1, -2)

class Pack:
    def __init__(s, path):
        s.j, s.acc = load(path); N = s.j['nodes']; s.name = [n['name'] for n in N]; s.up = {c: i for i, n in enumerate(N) for c in n.get('children', [])}; s.t0 = np.array([n.get('translation', [0, 0, 0]) for n in N], float); s.r0 = np.array([n.get('rotation', [0, 0, 0, 1]) for n in N], float); s.order = []
        def go(i): s.order.append(i); [go(c) for c in N[i].get('children', [])]
        go(s.name.index('root')); s.clips = {a['name']: a for a in s.j['animations']}
    def secs(s, name): return max(s.j['accessors'][q['input']]['max'][0] for q in s.clips[name]['samplers'])
    def at(s, name, t):
        """Where every joint is and how it is turned, at the given times."""
        a = s.clips[name]; n = len(t); loc = {i: [np.repeat(s.t0[i][None], n, 0), np.repeat(s.r0[i][None], n, 0)] for i in s.order}
        for c in a['channels']:
            q = a['samplers'][c['sampler']]; i, p = c['target']['node'], c['target']['path']
            if i not in loc or p not in ('translation', 'rotation'): continue
            x, y = s.acc(q['input'])[:, 0], s.acc(q['output']).copy()
            if p == 'rotation':
                for k in range(1, len(y)):
                    if y[k] @ y[k - 1] < 0: y[k] *= -1
            loc[i][p == 'rotation'] = np.stack([np.interp(t, x, y[:, k]) for k in range(y.shape[1])], 1)
        P, R = {}, {}
        for i in s.order: r = mat(loc[i][1]); u = s.up.get(i); P[i], R[i] = (loc[i][0], r) if u not in R else (P[u] + np.einsum('nij,nj->ni', R[u], loc[i][0]), R[u] @ r)
        return {s.name[i]: P[i] for i in s.order}, {s.name[i]: R[i] for i in s.order}

def main(folder, out):
    A, M = Pack(folder + '/UAL1_Standard.glb'), Pack(folder + '/UAL1_Standard_RM.glb'); P0, R0 = A.at('A_TPose', np.array([A.secs('A_TPose')])); P0, R0 = {k: v[0] for k, v in P0.items()}, {k: v[0] for k, v in R0.items()}
    leg = np.linalg.norm(P0['calf_l'] - P0['thigh_l']) + np.linalg.norm(P0['foot_l'] - P0['calf_l']); hip = (P0['thigh_l'] + P0['thigh_r']) / 2; ankle = P0['foot_l'][1]; meta, data, first = {}, [], 0
    for name, (src, loop, hunch, arms, yaw, *cut) in CLIPS.items():
        T = A.secs(src); a, b = (cut + [0, 1])[:2] if cut else (0, 1); T0, T1 = a * T, b * T; n = max(2, round((T1 - T0) * FPS)); t = T0 + np.arange(n if loop else n + 1) * (T1 - T0) / n; P, R = A.at(src, t); D = {k: R[k] @ T_(R0[k]) for k in R}; L = {g: D[p] if u is None else T_(D[u]) @ D[p] for g, p, u in BONES}
        # upright: the back gives up its hunch, the neck what it made good of it; the head looks ahead again, not at the ground
        h = HUNCH * hunch; L['waist'] = L['waist'] @ turn(0, -h); L['chest'] = T_(turn(0, -h)) @ L['chest'] @ turn(0, -2 * h); L['neck'] = T_(turn(0, -2 * h)) @ L['neck'] @ turn(0, -h); L['head'] = T_(turn(0, -h)) @ L['head'] @ turn(0, -min(h, 8))
        if yaw < 1: # hips turned to one side, and the head that makes up for it
            y = np.degrees(np.arctan2(L['pelvis'][:, 0, 2], L['pelvis'][:, 2, 2])).mean() * (1 - yaw); L['pelvis'] = turn(1, -y) @ L['pelvis']; c = np.degrees(np.arctan2(L['head'][:, 0, 2], L['head'][:, 2, 2])).mean() * (1 - yaw); L['head'] = turn(1, -c) @ L['head']
        for e, q in ((1, 'L'), (-1, 'R')): L['uar' + q] = turn(2, -e * arms) @ L['uar' + q]
        el, hand = LOOSE.get(name, (0, 1))
        for e, s in ((1, 'L'), (-1, 'R')): L['far' + s] = turn(1, e * el) @ L['far' + s]; h4 = quat(L['han' + s]); h4 *= np.sign(h4[:, 3:]); h4 = h4 * hand + np.array([0, 0, 0, 1 - hand]); L['han' + s] = mat(h4)
        q = np.stack([quat(L[g]) for g, *_ in BONES], 1); k = np.abs(q).argmax(2); sg = np.sign(np.take_along_axis(q, k[..., None], 2)); q = q * sg; rest = np.array([[i for i in range(4) if i != m] for m in range(4)]); three = np.take_along_axis(q, rest[k], 2) # the largest of the four is left out: the others tell it
        v = np.round(three * np.sqrt(2) * 16383).astype(int) * 1; assert abs(v).max() <= 16383; u = (v + 16384).astype(np.uint16); u[..., 0] |= ((k & 1) << 15).astype(np.uint16); u[..., 1] |= ((k >> 1) << 15).astype(np.uint16)
        pel = (P['pelvis'] + np.einsum('nij,j->ni', D['pelvis'], hip - P0['pelvis']) - hip * [0, 0, 1]) / leg # the middle of the hip joints; y from the ground
        if yaw < 1: pel[:, [0, 2]] -= pel[:1, [0, 2]] * 0 # they stay over the feet
        feet = np.concatenate([(P['foot_' + s] - [0, ankle, hip[2]]) / leg for s in 'lr'], 1); f = []
        if name == 'jump': feet[:, [1, 4]] *= .42 # no knees at the chin for a hop
        for s, e in (('l', 1), ('r', -1)):
            for d in ('thumb', 'index', 'middle', 'ring', 'pinky'):
                U = 'hand_' + s
                for i in (1, 2, 3): K = f'{d}_0{i}_{s}'; G = T_(D[U]) @ D[K]; v0 = P0[f'{d}_0{i + 1}_{s}' if f'{d}_0{i + 1}_{s}' in P0 else f'{d}_0{i + 1}_leaf_{s}' if f'{d}_0{i + 1}_leaf_{s}' in P0 else f'{d}_03_{s}'] - P0[f'{d}_0{min(i, 2)}_{s}']; w = G @ v0; ang = np.degrees(np.arctan2(-w[:, 1], np.hypot(w[:, 0], w[:, 2]) * np.sign(w[:, 0] * e)) - np.arctan2(-v0[1], v0[0] * e)) if d != 'thumb' else np.degrees(np.arccos(np.clip((np.trace(G, axis1=1, axis2=2) - 1) / 2, -1, 1))); f.append(np.round((ang + 180) % 360 - 180)); U = K
        fing = np.stack(f, 1); fing = np.clip(fing, -120, 120).astype(np.int16)
        rows = np.concatenate([u.reshape(len(t), -1).view(np.int16), np.round(np.concatenate([pel, feet], 1) * 8192).astype(np.int16), fing], 1); data.append(rows)
        r = M.at(src, np.array([T0, T1]))[0]['root']; meta[name] = dict(at=first, n=len(t), secs=round(T1 - T0, 3), loop=loop, go=round(float(np.hypot(*(r[1] - r[0])[[0, 2]])), 3)); first += len(t)
        if '-v' in sys.argv: print(f"{name:8s} {len(t):3d} frames, hips {pel[:, 1].min():.3f}..{pel[:, 1].max():.3f}, fingers {fing[:, 3:6].mean(0).round()} thumb {fing[:, 0:3].mean(0).round()}")
    # the way the whole body goes while it rolls, or falls on its behind: metres ahead, frame by frame
    ways = {}
    for name in ('roll', 'sitfall'):
        m = meta[name]; src, *_ , = CLIPS[name][:1]; cut = CLIPS[name][5:] or (0, 1); T = A.secs(src); r = M.at(src, cut[0] * T + np.arange(m['n']) * m['secs'] / (m['n'] - 1))[0]['root']; ways[name] = [round(float(v), 3) for v in (r - r[0])[:, 2]]
    # how a foot goes through the air, and rolls on the ground, at each pace: shares of the way, height, pitch (radians, toes down is more), bend of the toes
    def gait(src, off, down):
        """off, down: the left foot leaves the ground and comes down again (share of the clip)"""
        T = A.secs(src); v = float(np.hypot(*(lambda r: (r[1] - r[0])[[0, 2]])(M.at(src, np.array([0, T]))[0]['root']))) / T
        def look(x): t = (x % 1) * T; P, R = A.at(src, t); F = R['foot_l'] @ R0['foot_l'].T; B = R['ball_l'] @ R0['ball_l'].T; d = lambda D: np.unwrap(np.arctan2(-D[:, 1, 2], D[:, 2, 2])); return P['foot_l'], d(F), d(B)
        x = np.linspace(off, down, 17); P, f, b = look(x); z = P[:, 2] + v * x * T; go = (z - z[0]) / (z[-1] - z[0]); y = (P[:, 1] - ankle) / leg; s = np.linspace(down - 1, off, 13); S, f2, b2 = look(s); return dict(off=round(off - (down - 1), 3), go=go.round(4).tolist(), up=y.round(4).tolist(), pitch=f.round(3).tolist(), toe=b.round(3).tolist(), roll=f2.round(3).tolist(), flat=b2.round(3).tolist())
    gaits = dict(walk=gait('Walk_Loop', 23.5 / 40, 1.0), jog=gait('Jog_Fwd_Loop', 5.4 / 28, 1.02), sprint=gait('Sprint_Loop', 4.5 / 20, 1.03)); 
    if '-v' in sys.argv: [print(k, json.dumps(g)) for k, g in gaits.items()]
    raw = np.concatenate(data).astype('<i2').tobytes(); text = base64.b64encode(raw).decode()
    open(out, 'w').write(f"""// Written by tools/istanbul-drive/build-clips.py from Quaternius' Universal Animation Library (CC0): how people move, joint by joint. Read by motion.ts.
export const CLIP_FPS = {FPS}, CLIP_ROW = {rows.shape[1]};
export const CLIP_BONES = {json.dumps([g for g, *_ in BONES])} as const;
/** Each clip: its first row, how many, seconds, whether it loops, how far it goes (metres, for legs of {leg:.3f} m). */
export const CLIPS = {json.dumps(meta)} as const;
/** A foot at a walk, a jog, a run: the share of the time it is down; through the air: how far along it is, how high (legs), its pitch and the toes' (radians); on the ground: its pitch and the toes'. */
export const GAITS = {json.dumps(gaits)};
/** How far ahead a whole body goes in a roll and in a fall on its behind: metres by the frame, for the same legs. */
export const WAYS = {json.dumps(ways)};
export const CLIP_DATA = '{text}';
"""); print(f'{out}: {len(meta)} clips, {first} frames, {len(text) // 1024} KB')
main(*[a for a in sys.argv[1:] if a != '-v'])
