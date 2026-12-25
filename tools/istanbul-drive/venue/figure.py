"""Istanbul Drive's venues: a figure of people.glb held in a still pose, for a shop's window."""
import json, math, os, re, struct
import numpy as np
from PIL import Image
from .kit import rx, ry, rz
HOME = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'); KIT = {}
KIND = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; WIDE = dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4)
PARENT = [-1, 0, 1, 2, 3, 2, 2, 5, 6, 7, 8, 9, 10, 0, 0, 13, 14, 15, 16, 17, 18, 0, 0]
def load():
    raw = open(f'{HOME}/public/assets/ayvago/istanbul-drive/people.glb', 'rb').read(); n = struct.unpack_from('<I', raw, 12)[0]; g = json.loads(raw[20:20 + n]); data = raw[28 + n:]; src = open(f'{HOME}/games/istanbul-drive/figures.ts').read(); names = re.findall(r"'(\w+)'", src.split('BONES = [')[1].split(']')[0]); KIT['bones'] = names
    KIT['joints'] = {k: np.array([float(x) for x in v.split(',')]).reshape(-1, 3) for k, v in re.findall(r'(\w+): \{ tall: [\d.]+, joints: \[([^\]]+)\]', src)}; KIT['pic'] = np.asarray(Image.open(f'{HOME}/public/assets/ayvago/istanbul-drive/people.webp').convert('RGB')) / 255.0
    def read(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; w = WIDE[a['type']]; t = KIND[a['componentType']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride') or w * np.dtype(t).itemsize; x = np.stack([np.frombuffer(data, t, w, o + k * st) for k in range(a['count'])]).astype(float); return x / np.iinfo(t).max if a.get('normalized') else x
    for node in g['nodes']:
        if 'mesh' not in node: continue
        p = g['meshes'][node['mesh']]['primitives'][0]; A = p['attributes']; KIT[node['name']] = lambda A=A, p=p, s=node.get('scale', [1])[0]: dict(p=read(A['POSITION']) * s, uv=read(A['TEXCOORD_0']), j=read(A['JOINTS_0']).astype(int), w=read(A['WEIGHTS_0']), kind=np.round(read(A['COLOR_0'])[:, 0] * 255 / 32).astype(int), i=read(p['indices']).astype(int).reshape(-1, 3))
# what each pose turns: bone -> rotation
POSES = [dict(uarL=rz(.10) @ rx(.10), uarR=rz(-.10) @ rx(-.06), farL=rx(-.18), farR=rx(-.10), head=ry(.30), thiL=rx(-.10), calL=rx(.10)), dict(uarR=rz(-.62) @ rx(.25), farR=rz(1.45) @ rx(-.30), uarL=rz(.10), farL=rx(-.20), head=ry(-.35), waist=rz(.03)), dict(uarL=rz(.14) @ rx(-.30), farL=rx(-1.20), uarR=rz(-.12) @ rx(.12), farR=rx(-.15), head=ry(.15) @ rx(.05)), dict(uarL=rz(.62) @ rx(.20), farL=rz(-1.40) @ rx(-.35), uarR=rz(-.62) @ rx(.20), farR=rz(1.40) @ rx(-.35), head=ry(-.12))]
def still(who, step, pose):
    if not KIT: load()
    q = KIT[who + step]; q = q() if callable(q) else q; J = KIT['joints'][who]; names = KIT['bones']; R, T = [], []; P = POSES[pose]
    for b, n in enumerate(names):
        r = P.get(n, np.eye(3)); a = PARENT[b]
        if a < 0: R.append(r); T.append(J[b] - r @ J[b])
        else: W = R[a] @ r; at = R[a] @ J[b] + T[a]; R.append(W); T.append(at - W @ J[b])
    R, T = np.array(R), np.array(T); p = np.zeros_like(q['p']); w = q['w'] / np.maximum(q['w'].sum(1, keepdims=True), 1e-9)
    for k in range(4): b = q['j'][:, k]; p += w[:, k:k + 1] * (np.einsum('nij,nj->ni', R[b], q['p']) + T[b])
    h, wd = KIT['pic'].shape[:2]; u = np.clip((q['uv'][:, 0] * wd).astype(int), 0, wd - 1); v = np.clip((q['uv'][:, 1] * h).astype(int), 0, h - 1); p[:, 1] += .012; d = KIT['pic'][v, u]; return dict(p=p, i=q['i'], kind=q['kind'], shade=2 * d * d)
