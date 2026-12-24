"""Makes the exported car.glb smaller: normals as 16 bit and colours as 8 bit numbers (KHR_mesh_quantization, which
three.js reads as it is), short indices where they fit, and no uv on paint and helmet: theirs is the place on the
car, which the game works out from the positions (cars.ts)."""
import json, struct
import numpy as np

KIND = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def pack(path, bare=('paint', 'helmet')):
    raw = open(path, 'rb').read(); n = struct.unpack_from('<I', raw, 12)[0]; g = json.loads(raw[20:20 + n]); data = raw[28 + n:]; out = bytearray(); views = []; accs = []
    def read(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; w = WIDE[a['type']]; t = KIND[a['componentType']]
        return np.frombuffer(data, t, a['count'] * w, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, w), a
    def write(x, comp, kind, norm=False, bounds=False, target=34962):
        while len(out) % 4: out.append(0)
        stride = x.shape[1] * x.dtype.itemsize; views.append({'buffer': 0, 'byteOffset': len(out), 'byteLength': x.size * x.dtype.itemsize, 'target': target}); out.extend(x.tobytes()); assert target != 34962 or stride % 4 == 0
        a = {'bufferView': len(views) - 1, 'componentType': comp, 'count': len(x), 'type': kind}
        if norm: a['normalized'] = True
        if bounds: a['min'] = x.min(0).tolist(); a['max'] = x.max(0).tolist()
        accs.append(a); return len(accs) - 1
    def strided(x, comp, kind, norm):
        """Three shorts are padded to four, so the view needs a stride."""
        i = write(np.concatenate([x, np.zeros((len(x), 1), x.dtype)], 1), comp, 'VEC4', norm); accs[i]['type'] = kind; views[-1]['byteStride'] = 4 * x.dtype.itemsize; return i
    total = 0
    for m in g['meshes']:
        for p in m['primitives']:
            A = p['attributes']; name = g['materials'][p['material']]['name'].split('.')[0]; idx = read(p['indices'])[0].reshape(-1); cols = {k: read(v)[0] for k, v in A.items()}
            if name in bare: cols.pop('TEXCOORD_0', None)
            N = np.round(np.clip(cols['NORMAL'], -1, 1) * 32767).astype(np.int16); col = cols.get('COLOR_0')
            if col is not None: _, a = read(A['COLOR_0']); col = np.round((col / np.iinfo(col.dtype).max if a.get('normalized') else np.clip(col, 0, 1)) * 255).astype(np.uint8); col = col if col.shape[1] == 4 else np.concatenate([col, np.full((len(col), 1), 255, np.uint8)], 1)
            # corners that now say the same become one
            rows = [cols['POSITION'].view(np.uint32), N.astype(np.int32).view(np.uint32)] + ([col.astype(np.uint32)] if col is not None else []) + ([cols['TEXCOORD_0'].view(np.uint32)] if 'TEXCOORD_0' in cols else [])
            _, first, back = np.unique(np.concatenate(rows, 1), axis=0, return_index=True, return_inverse=True); back = back.reshape(-1)
            order = np.full(len(first), -1); seen = back[idx]; u, at = np.unique(seen, return_index=True); order[u[np.argsort(at)]] = np.arange(len(u)); pick = np.zeros(len(u), int); pick[order[u]] = first[u]; idx = order[seen]; total += len(u)
            q = {'POSITION': write(cols['POSITION'][pick], 5126, 'VEC3', bounds=True), 'NORMAL': strided(N[pick], 5122, 'VEC3', True)}
            if col is not None: q['COLOR_0'] = write(col[pick], 5121, 'VEC4', True)
            if 'TEXCOORD_0' in cols: q['TEXCOORD_0'] = write(cols['TEXCOORD_0'][pick], 5126, 'VEC2')
            short = len(u) < 65535; p['attributes'] = q; p['indices'] = write(idx.astype(np.uint16 if short else np.uint32)[:, None], 5123 if short else 5125, 'SCALAR', target=34963)
    while len(out) % 4: out.append(0)
    g['accessors'] = accs; g['bufferViews'] = views; g['buffers'] = [{'byteLength': len(out)}]; g['extensionsUsed'] = sorted(set(g.get('extensionsUsed', [])) | {'KHR_mesh_quantization'}); g['extensionsRequired'] = sorted(set(g.get('extensionsRequired', [])) | {'KHR_mesh_quantization'})
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(out)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out)); return total
