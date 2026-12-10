// Clover Farm: how the farm's Quaternius models were made. Kept as a record and for a re-import; not
// part of the build. Nothing from the source folders is run: OBJ/MTL files are read as text, glTF and
// FBX files are parsed as data.
//
//   node games/clover-farm/import-farm.mjs <farm dir> <node_modules>
//     <farm dir>      with buildings/ (Quaternius "Farm Buildings", Sept 2018: OBJ + MTL + License.txt),
//                     animated/ (Quaternius "Ultimate Animated Animals", July 2021: .gltf + License.txt)
//                     and farm-animals-fbx/ + farm-animals-obj/License.txt (Quaternius "Farm Animals",
//                     2018: binary FBX with their clips; the licence sits with the OBJ copies)
//     <node_modules>  with @gltf-transform/core + /extensions + /functions and meshoptimizer (1.x)
//
// Writes, each folder with the pack's License.txt as license.txt:
//   public/assets/quaternius/farm-buildings/farm-buildings.glb: every building as a root node of its
//     own (source) name, centred on its footprint and standing on y = 0; the windmills' sails are a
//     child node `blades` whose origin is the hub, so the game can turn them; the flat MTL colours
//     baked into vertex colours, no normals (drawn flat-shaded), welded, simplified with the colour
//     borders kept, quantized;
//   public/assets/quaternius/animated-animals/<animal>.glb: the animals the game loads, with only the
//     calm clips it plays (Idle, Idle_HeadLow, Eating, Walk, Gallop; never the attack, hit
//     or death clips), the material colours baked into vertex colours (one material), the primitives
//     joined, no normals (drawn flat-shaded), welded, simplified, still bone channels dropped, quantized;
//   public/assets/quaternius/farm-animals/<animal>.glb: the sheep and the llama, read from their FBX with
//     three.js's FBXLoader (Node), written by GLTFExporter with their two clips (Idle, Jump), then
//     treated like the animated animals;
//   docs/assets/quaternius-farm-buildings.txt, quaternius-animated-animals.txt, quaternius-farm-animals.txt.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { copyFileSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';

const [dir, nm] = process.argv.slice(2);
if (!dir || !nm) throw new Error('usage: node import-farm.mjs <farm dir> <node_modules>');
const req = createRequire(join(nm, 'x.js'));
const { Document, NodeIO } = req('@gltf-transform/core');
const { KHRMeshQuantization } = req('@gltf-transform/extensions');
const { quantize, prune, dedup, weld, resample, joinPrimitives, simplify, compactPrimitive } = req('@gltf-transform/functions');
const { MeshoptSimplifier } = req('meshoptimizer');
await MeshoptSimplifier.ready;

const ROOT = join(import.meta.dirname, '../..');
const ASSETS = join(ROOT, 'public/assets/quaternius');
const io = new NodeIO().registerExtensions([KHRMeshQuantization]);
const kb = (f) => Math.round(statSync(f).size / 1024);

// ------------------------------------------------------------------ the buildings (OBJ + MTL)

/** name → triangle ratio kept (the farm is seen from a follow camera a few metres up). */
const BUILDINGS = {
  Barn: 0.55, BigBarn: 0.5, SmallBarn: 0.55, OpenBarn: 0.6, ChickenCoop: 0.7, Silo: 0.5, Silo_House: 0.5,
  TowerWindmill: 0.3, Windmill: 0.7, WaterTower: 0.45, Well: 0.4, Fence: 1, Fence2: 1,
};
/** Objects that turn: the sails, a node of their own with the hub as origin. */
const BLADES = /Blades/;
/** The MTL colours (Kd, linear) × BRIGHT, a touch more saturated. */
const BRIGHT = 1.35, SAT = 1.1;

function parseMtl(text) {
  const out = {};
  let cur = null;
  for (const line of text.split('\n')) {
    const t = line.trim().split(/\s+/);
    if (t[0] === 'newmtl') cur = t[1];
    else if (t[0] === 'Kd' && cur) {
      const c = t.slice(1, 4).map((v) => Number(v) * BRIGHT);
      const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
      out[cur] = c.map((v) => Math.max(0, Math.min(1, l + (v - l) * SAT)));
    }
  }
  return out;
}

/** Welds corners that match in position and colour; drops triangles that welded flat. */
function weldTris(pos, col) {
  const map = new Map(), P = [], C = [], X = [];
  for (let v = 0; v < pos.length / 3; v++) {
    const key = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]].map((x) => x.toFixed(4)).join() + '|' + [col[v * 3], col[v * 3 + 1], col[v * 3 + 2]].map((x) => x.toFixed(3)).join();
    let k = map.get(key);
    if (k === undefined) { k = P.length / 3; map.set(key, k); P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); C.push(col[v * 3], col[v * 3 + 1], col[v * 3 + 2]); }
    X.push(k);
  }
  const keep = [];
  for (let i = 0; i < X.length; i += 3) if (X[i] !== X[i + 1] && X[i + 1] !== X[i + 2] && X[i] !== X[i + 2]) keep.push(X[i], X[i + 1], X[i + 2]);
  return { P, C, X: keep };
}

/** Simplified with the colours as attributes, so colour borders stay where they are. */
function simplifyPart(m, ratio) {
  if (ratio >= 1 || m.X.length < 300) return m;
  const target = Math.max(36, Math.floor((m.X.length * ratio) / 3) * 3);
  const [out] = MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(m.X), new Float32Array(m.P), 3, new Float32Array(m.C), 3, [1, 1, 1], null, target, 0.012);
  const map = new Map(), P = [], C = [], X = [];
  for (const i of out) {
    let o = map.get(i);
    if (o === undefined) { o = P.length / 3; map.set(i, o); P.push(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2]); C.push(m.C[i * 3], m.C[i * 3 + 1], m.C[i * 3 + 2]); }
    X.push(o);
  }
  return { P, C, X };
}

const bbox = (P) => {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], P[i + k]); max[k] = Math.max(max[k], P[i + k]); }
  return { min, max };
};

{
  const src = join(dir, 'buildings');
  const OUT = join(ASSETS, 'farm-buildings');
  mkdirSync(OUT, { recursive: true });
  const doc = new Document();
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  const buf = doc.createBuffer();
  const mat = doc.createMaterial('farm').setMetallicFactor(0).setRoughnessFactor(1);
  const scene = doc.createScene('farm-buildings');
  const listing = [];
  let total = 0;
  const prim = (m) => doc.createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(new Float32Array(m.P)).setBuffer(buf))
    .setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(new Float32Array(m.C)).setBuffer(buf))
    .setIndices(doc.createAccessor().setType('SCALAR').setArray(m.P.length / 3 > 65535 ? new Uint32Array(m.X) : new Uint16Array(m.X)).setBuffer(buf))
    .setMaterial(mat);
  for (const [name, ratio] of Object.entries(BUILDINGS)) {
    const kd = parseMtl(readFileSync(join(src, name + '.mtl'), 'utf8'));
    const V = [];
    const parts = { body: { pos: [], col: [] }, blades: { pos: [], col: [] } };
    let part = parts.body, cur = null, srcTris = 0;
    for (const line of readFileSync(join(src, name + '.obj'), 'utf8').split('\n')) {
      const t = line.trim().split(/\s+/);
      if (t[0] === 'v') V.push(+t[1], +t[2], +t[3]);
      else if (t[0] === 'o' || t[0] === 'g') part = BLADES.test(t[1]) ? parts.blades : parts.body;
      else if (t[0] === 'usemtl') cur = t[1];
      else if (t[0] === 'f') {
        const ids = t.slice(1).map((s) => { const k = parseInt(s.split('/')[0], 10); return k < 0 ? V.length / 3 + k : k - 1; });
        if (!kd[cur]) throw new Error(name + ': no colour for ' + cur);
        for (let i = 1; i + 1 < ids.length; i++) for (const v of [ids[0], ids[i], ids[i + 1]]) { part.pos.push(V[v * 3], V[v * 3 + 1], V[v * 3 + 2]); part.col.push(...kd[cur]); }
        srcTris += ids.length - 2;
      }
    }
    const body = simplifyPart(weldTris(parts.body.pos, parts.body.col), ratio);
    // centred on the body's footprint, its lowest point on y = 0
    const b = bbox(body.P);
    const cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2, y0 = b.min[1];
    const shift = (P, ox, oy, oz) => { for (let i = 0; i < P.length; i += 3) { P[i] -= ox; P[i + 1] -= oy; P[i + 2] -= oz; } };
    shift(body.P, cx, y0, cz);
    const node = doc.createNode(name);
    node.addChild(doc.createNode('body').setMesh(doc.createMesh(name).addPrimitive(prim(body))));
    let tris = body.X.length / 3, note = '';
    if (parts.blades.pos.length) {
      const blades = simplifyPart(weldTris(parts.blades.pos, parts.blades.col), Math.min(1, ratio * 1.5));
      const bb = bbox(blades.P);
      // the hub: the middle of the sails' box (they turn round the axis that is thinnest)
      const hub = [0, 1, 2].map((k) => (bb.min[k] + bb.max[k]) / 2);
      const ext = [0, 1, 2].map((k) => bb.max[k] - bb.min[k]);
      const axis = ['x', 'y', 'z'][ext.indexOf(Math.min(...ext))];
      shift(blades.P, hub[0], hub[1], hub[2]);
      node.addChild(doc.createNode('blades').setTranslation([hub[0] - cx, hub[1] - y0, hub[2] - cz]).setMesh(doc.createMesh(name + '_blades').addPrimitive(prim(blades))).setExtras({ axis }));
      tris += blades.X.length / 3;
      note = `, blades hub (${(hub[0] - cx).toFixed(2)}, ${(hub[1] - y0).toFixed(2)}, ${(hub[2] - cz).toFixed(2)}) turning round ${axis}`;
    }
    scene.addChild(node);
    total += tris;
    const size = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]].map((v) => v.toFixed(2)).join('x');
    listing.push(`  ${name} ${size} ${tris} tris (source ${srcTris}), colours: ${Object.keys(kd).join(' ')}${note}`);
    console.log(`${name.padEnd(14)} ${size} ${srcTris} → ${tris} tris${note}`);
  }
  await doc.transform(dedup(), prune(), quantize({ pattern: /^(POSITION|COLOR_0)$/, quantizePosition: 14, quantizeColor: 8 }));
  const file = join(OUT, 'farm-buildings.glb');
  await io.write(file, doc);
  copyFileSync(join(src, 'License.txt'), join(OUT, 'license.txt'));
  writeFileSync(join(ROOT, 'docs/assets/quaternius-farm-buildings.txt'), [
    `quaternius/farm-buildings/farm-buildings.glb ${kb(file)}KB (${Object.keys(BUILDINGS).length} models as root nodes with a 'body' child, ${total} tris in all, vertex colours, no normals: flat-shaded, quantized; games/clover-farm/import-farm.mjs)`,
    'quaternius/farm-buildings/license.txt (the pack\'s License.txt: CC0 1.0)',
    '  model size (x × y × z, pack units ≈ metres; centred on its footprint, standing on y = 0), triangles, source triangles, MTL colours:',
    ...listing, '',
  ].join('\n'));
  console.log('farm-buildings.glb', kb(file), 'KB');
}

// ------------------------------------------------------------------ the animals

/** The clips the game plays, by their names in the packs (the dogs and the fox say Idle_2_HeadLow). */
const CLIPS = { Idle: 'Idle', Idle_Headlow: 'Idle_HeadLow', Idle_2_HeadLow: 'Idle_HeadLow', Eating: 'Eating', Walk: 'Walk', Gallop: 'Gallop', Jump: 'Jump' };

function dropClip(a) {
  for (const c of a.listChannels()) c.dispose();
  for (const s of a.listSamplers()) s.dispose();
  a.dispose();
}

/** Material colours (base colour factors) into COLOR_0, one shared material, every primitive joined. */
function bakeAndJoin(doc) {
  const root = doc.getRoot();
  const lit = doc.createMaterial('animal').setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(1).setMetallicFactor(0);
  for (const mesh of root.listMeshes()) {
    const prims = mesh.listPrimitives();
    for (const p of prims) {
      const f = p.getMaterial()?.getBaseColorFactor() ?? [1, 1, 1, 1];
      const pos = p.getAttribute('POSITION');
      const n = pos.getCount(), col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) col.set([f[0], f[1], f[2]], i * 3);
      p.setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(col).setBuffer(pos.getBuffer()));
      for (const sem of p.listSemantics()) if (sem.startsWith('TEXCOORD_')) p.setAttribute(sem, null);
      p.setMaterial(lit);
      // no normals: drawn flat-shaded, so the split corners of the low-poly faces weld
      p.setAttribute('NORMAL', null);
      // the skin attributes in one layout, so the primitives can be joined
      const jt = p.getAttribute('JOINTS_0');
      if (jt && !(jt.getArray() instanceof Uint16Array)) jt.setArray(new Uint16Array(jt.getArray()));
      const wt = p.getAttribute('WEIGHTS_0');
      if (wt && !(wt.getArray() instanceof Float32Array)) {
        const a = wt.getArray(), s = a instanceof Uint8Array ? 255 : a instanceof Uint16Array ? 65535 : 1;
        wt.setArray(Float32Array.from(a, (v) => v / s)).setNormalized(false);
      }
      const ix = p.getIndices();
      if (ix && !(ix.getArray() instanceof Uint32Array)) ix.setArray(new Uint32Array(ix.getArray()));
    }
    if (prims.length > 1) {
      const joined = joinPrimitives(prims);
      for (const p of prims) { mesh.removePrimitive(p); p.dispose(); }
      mesh.addPrimitive(joined);
    }
  }
  for (const m of root.listMaterials()) if (m !== lit) m.dispose();
  for (const t of root.listTextures()) t.dispose();
}

/** Drops the channels that hold a bone still all clip long (three.js blends a missing track with the rest pose). */
async function dropRestChannels(d, tolerance) {
  await d.transform(resample({ tolerance }));
  for (const a of d.getRoot().listAnimations()) for (const ch of a.listChannels()) {
    const node = ch.getTargetNode(), path = ch.getTargetPath();
    const rest = path === 'rotation' ? node.getRotation() : path === 'translation' ? node.getTranslation() : path === 'scale' ? node.getScale() : null;
    if (!rest) continue;
    const o = ch.getSampler().getOutput(), n = o.getCount(), v = [0, 0, 0, 0];
    let same = true;
    for (let i = 0; i < n && same; i++) {
      o.getElement(i, v);
      const sign = path === 'rotation' && v[0] * rest[0] + v[1] * rest[1] + v[2] * rest[2] + v[3] * rest[3] < 0 ? -1 : 1;
      for (let k = 0; k < rest.length; k++) if (Math.abs(v[k] * sign - rest[k]) > 2e-3) { same = false; break; }
    }
    if (same) ch.dispose();
  }
  await d.transform(prune());
}

/** Keeps the clips the game plays under their plain names, simplifies, quantizes and writes. */
async function finishAnimal(doc, file, ratio) {
  const root = doc.getRoot();
  for (const a of root.listAnimations()) {
    const plain = a.getName().replace(/^.*\|/, '');
    if (CLIPS[plain]) a.setName(CLIPS[plain]); else dropClip(a);
  }
  bakeAndJoin(doc);
  await doc.transform(weld(), dedup());
  if (ratio < 1) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.004, lockBorder: false }));
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) compactPrimitive(p);
  await dropRestChannels(doc, 2e-3);
  await doc.transform(prune(), dedup());
  doc.createExtension(KHRMeshQuantization).setRequired(true);
  await doc.transform(quantize({ quantizePosition: 14, quantizeColor: 8, quantizeWeight: 8 }));
  for (const b of root.listBuffers().slice(1)) b.dispose();
  // rotation keys as normalized shorts (half the size of floats)
  for (const a of root.listAnimations()) for (const ch of a.listChannels()) {
    if (ch.getTargetPath() !== 'rotation') continue;
    const o = ch.getSampler().getOutput(), fa = o.getArray();
    if (fa instanceof Float32Array) o.setArray(Int16Array.from(fa, (x) => Math.round(Math.max(-1, Math.min(1, x)) * 32767))).setNormalized(true);
  }
  // the clips' key times are shared by most channels: one accessor each
  await doc.transform(dedup({ propertyTypes: ['Accessor'] }), prune());
  await io.write(file, doc);
  const tris = root.listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((t, p) => t + p.getIndices().getCount() / 3, 0), 0);
  const clips = root.listAnimations().map((a) => { let end = 0; for (const s of a.listSamplers()) { const t = s.getInput().getArray(); end = Math.max(end, t[t.length - 1]); } return `${a.getName()}:${end.toFixed(2)}`; });
  return { tris, clips };
}

/** The Ultimate Animated Animals the game loads → file name, and the triangle ratio kept. */
const ANIMATED = {
  Cow: ['cow', 0.6], Alpaca: ['alpaca', 0.6], ShibaInu: ['shiba', 0.6], Fox: ['fox', 0.6], Deer: ['deer', 0.6], Donkey: ['donkey', 0.6],
  // 2.0: the horses (two coats) and the bull
  Horse: ['horse', 0.6], Horse_White: ['horse-white', 0.6], Bull: ['bull', 0.6],
};
{
  const OUT = join(ASSETS, 'animated-animals');
  mkdirSync(OUT, { recursive: true });
  const listing = [];
  for (const [src, [name, ratio]] of Object.entries(ANIMATED)) {
    const doc = await io.read(join(dir, 'animated', src + '.gltf'));
    const file = join(OUT, name + '.glb');
    const { tris, clips } = await finishAnimal(doc, file, ratio);
    listing.push(`quaternius/animated-animals/${name}.glb ${kb(file)}KB ${tris} tris (from ${src}.gltf), clips ${clips.join(' ')}`);
    console.log(listing.at(-1));
  }
  copyFileSync(join(dir, 'animated', 'License.txt'), join(OUT, 'license.txt'));
  writeFileSync(join(ROOT, 'docs/assets/quaternius-animated-animals.txt'), [
    '# Quaternius Ultimate Animated Animals (CC0 1.0): the animals Clover Farm loads (games/clover-farm/import-farm.mjs).',
    '# Pack units (a cow is about 4.5 units tall; the game scales each to metres), facing +z, feet on y = 0; one',
    '# vertex-coloured material; only the calm clips (the attack, hit-react and death clips are dropped). Clip:length (s).',
    ...listing,
    'quaternius/animated-animals/license.txt (the pack\'s License.txt: CC0 1.0)', '',
  ].join('\n'));
}

// ------------------------------------------------------------------ the farm animals (FBX)

globalThis.self ??= globalThis;
globalThis.window ??= globalThis;
const THREE = await import(join(ROOT, 'node_modules/three/build/three.module.js'));
const { FBXLoader } = await import(join(ROOT, 'node_modules/three/examples/jsm/loaders/FBXLoader.js'));
const { GLTFExporter } = await import(join(ROOT, 'node_modules/three/examples/jsm/exporters/GLTFExporter.js'));
// GLTFExporter reads its blobs with FileReader, which Node lacks
globalThis.FileReader ??= class {
  readAsArrayBuffer(b) { b.arrayBuffer().then((r) => { this.result = r; this.onloadend?.(); this.onload?.({ target: this }); }); }
  readAsDataURL(b) { b.arrayBuffer().then((r) => { this.result = `data:${b.type || 'application/octet-stream'};base64,` + Buffer.from(r).toString('base64'); this.onloadend?.(); this.onload?.({ target: this }); }); }
};

const FBX = { Sheep: ['sheep', 0.7], Llama: ['llama', 0.7] };
{
  const OUT = join(ASSETS, 'farm-animals');
  mkdirSync(OUT, { recursive: true });
  const listing = [];
  for (const [src, [name, ratio]] of Object.entries(FBX)) {
    const buf = readFileSync(join(dir, 'farm-animals-fbx', src + '.fbx'));
    const warn = console.warn;
    console.warn = () => {};
    const fig = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), '');
    console.warn = warn;
    // the FBX colours are linear already and FBXLoader takes them as sRGB: undone, then set as plain
    // material colours, which bakeAndJoin turns into vertex colours
    fig.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      o.material = mats.map((m) => {
        const s = new THREE.MeshStandardMaterial({ color: m.color.clone().convertLinearToSRGB(), roughness: 1, metalness: 0 });
        s.name = m.name;
        return s;
      });
      if (o.material.length === 1) o.material = o.material[0];
    });
    const glb = await new Promise((res, rej) => new GLTFExporter().parse(fig, res, rej, { binary: true, animations: fig.animations }));
    const doc = await io.readBinary(new Uint8Array(glb));
    const file = join(OUT, name + '.glb');
    const { tris, clips } = await finishAnimal(doc, file, ratio);
    listing.push(`quaternius/farm-animals/${name}.glb ${kb(file)}KB ${tris} tris (from ${src}.fbx), clips ${clips.join(' ')}`);
    console.log(listing.at(-1));
  }
  copyFileSync(join(dir, 'farm-animals-obj', 'License.txt'), join(OUT, 'license.txt'));
  writeFileSync(join(ROOT, 'docs/assets/quaternius-farm-animals.txt'), [
    '# Quaternius Farm Animals (2018, CC0 1.0): the sheep and the llama Clover Farm loads (games/clover-farm/import-farm.mjs),',
    '# read from the binary FBX with three.js\'s FBXLoader and written by GLTFExporter. The pack\'s FBX files carry two clips',
    '# each (Idle, Jump); the game adds a procedural waddle when they walk. Centimetre units as exported (the game scales',
    '# each to metres), one vertex-coloured material. Clip:length (s).',
    ...listing,
    'quaternius/farm-animals/license.txt (the pack\'s License.txt: CC0 1.0)', '',
  ].join('\n'));
}
