// Apex Cup: a circuit in 3D. The placed Racing Kit pieces, merged into a few vertex-coloured meshes
// (track.ts says where each piece goes), the barriers along the walls the cars really hit, a river
// under the water jumps, the grandstands, pits, tents, flags and trees round the circuit, and the
// pickups. Everything here is built per race and freed when the next race replaces it.
import { THREE } from '@core/three';
import { TILE, locate, type BuiltTrack, type Node, type Path } from './track';
import { Merger, mat4, rk, nk, boxOf } from './kit';
import { seeded } from './sim';

/** Ground and scenery per look. */
const LOOKS = {
  park: { ground: 0x6fbf5a, ground2: 0x5aa94b, sky: 0x9fd6ff, fog: 0xcfeaff, trees: ['tree_default', 'tree_oak', 'tree_pineroundb', 'plant_bushlarge'], rocks: ['plant_bush'] },
  desert: { ground: 0xe2c286, ground2: 0xd2ad6c, sky: 0xa8d8f5, fog: 0xf3e2c0, trees: ['cactus_tall', 'cactus_short', 'tree_palmtall', 'stone_tallc'], rocks: ['rock_largea', 'rock_larged'] },
  autumn: { ground: 0x9fb85a, ground2: 0x8aa24c, sky: 0xb4d4ee, fog: 0xe6ddc8, trees: ['tree_default_fall', 'tree_oak_fall', 'tree_fat_fall', 'tree_pineroundb'], rocks: ['plant_bush'] },
} as const;
export type Look = keyof typeof LOOKS;
export const lookOf = (k: Look) => LOOKS[k];

/** Kit models: which way their "front" faces (the side that should look at the track), radians. */
const FRONT: Record<string, number> = {
  grandstand: Math.PI, grandstandcovered: Math.PI, grandstandawning: Math.PI, pitsgarage: Math.PI, pitsgarageclosed: Math.PI,
  pitsoffice: Math.PI, pitsofficeroof: Math.PI, tent: Math.PI, tentlong: Math.PI, billboard: Math.PI, billboardlow: Math.PI,
};

export interface Venue {
  group: THREE.Group;
  /** The bridge decks a road passes under (faded while the player drives beneath). */
  decks: THREE.Mesh | null;
  deckMat: THREE.MeshLambertMaterial | null;
  water: THREE.Mesh[];
  flags: THREE.Object3D[];
  /** Pickup meshes, in the order of the race's pickups. */
  pickups: THREE.Object3D[];
  /** Where the start line is (for the grid lights and the flyover). */
  line: { x: number; z: number; tx: number; tz: number };
  dispose(): void;
}

const wrap = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

/** The world matrix of a placed kit piece (world units). */
function pieceMatrix(p: { x: number; y: number; z: number; rot: number; mirror: boolean }): THREE.Matrix4 {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(p.x * TILE, p.y * TILE, p.z * TILE), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rot), new THREE.Vector3(TILE, TILE, TILE));
  if (p.mirror) m.multiply(new THREE.Matrix4().makeTranslation(0.3, 0, 0)).multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
  return m;
}

/** A model stood on the ground at (x, z), facing `face` (radians), `s` world units per kit unit. */
function propMatrix(key: string, x: number, z: number, face: number, s: number, y = 0): THREE.Matrix4 {
  const b = boxOf(key);
  const cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
  return mat4(x, y, z, face, s).multiply(new THREE.Matrix4().makeTranslation(-cx, -b.min.y, -cz));
}

export function buildVenue(tr: BuiltTrack, flat: THREE.Material): Venue {
  const group = new THREE.Group();
  const look = LOOKS[tr.def.theme];
  const rnd = seeded(tr.def.seed * 7 + 3);
  const leaf = new THREE.Color(0x4a9e3c), leafDark = new THREE.Color(0x2f7a45);
  const owned: Array<{ dispose(): void }> = [];

  // ---------------- ground: a big field with soft patches of a second green (or sand)
  const cx = (tr.min.x + tr.max.x) / 2, cz = (tr.min.z + tr.max.z) / 2;
  const size = Math.max(tr.max.x - tr.min.x, tr.max.z - tr.min.z) + 220;
  const gg = new THREE.PlaneGeometry(size, size, 48, 48);
  gg.rotateX(-Math.PI / 2);
  const cols: number[] = [];
  const c1 = new THREE.Color(look.ground), c2 = new THREE.Color(look.ground2), c = new THREE.Color();
  const pos = gg.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const n = Math.sin(x * 0.11 + tr.def.seed) * Math.cos(z * 0.09 - tr.def.seed * 0.5) * 0.5 + 0.5;
    c.copy(c1).lerp(c2, n * n).toArray(cols, i * 3);
  }
  gg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const ground = new THREE.Mesh(gg, flat);
  ground.position.set(cx, -0.06, cz);
  ground.receiveShadow = true;
  group.add(ground);
  owned.push(gg);

  // ---------------- the road pieces (one mesh), the bridges (one), the decks over roads (one)
  const road = new Merger(), bridges = new Merger(), decks = new Merger(), props = new Merger();
  for (const p of tr.placed) {
    if (p.model === '#water') continue;
    const m = pieceMatrix(p);
    if (p.model === 'roadstraightbridgemid') decks.add(rk(p.model), m);
    else if (p.model === 'roadstraightbridge' || p.model === 'roadramplongwall') bridges.add(rk(p.model), m);
    else road.add(rk(p.model), m);
  }

  // ---------------- barriers along every wall a car can hit (red and white blocks)
  const paths: Path[] = [tr.main, ...tr.forks.map((f) => f.path)];
  const block = new THREE.BoxGeometry(1, 1, 1);
  owned.push(block);
  const red = 0xe8554f, white = 0xf2f3f6, tyre = 0x2b2d33;
  const insideOther = (x: number, z: number, y: number, self: Path, sSelf: number): boolean => {
    for (const o of paths) {
      // the same path: only a stretch far along it counts (a crossing driven twice)
      const w = o === self ? nearestOn(o, x, z, sSelf, 7) : nearestOn(o, x, z);
      if (!w) continue;
      const n = o.nodes[w.i];
      if (Math.abs(n.y - y) > 1.2) continue;
      const lim = (w.d > 0 ? n.wl : n.wr) - 0.05;
      if (Math.abs(w.d) < lim) return true;
    }
    return false;
  };
  for (const path of paths) {
    const ns = path.nodes;
    for (const side of [1, -1]) {
      let acc = 0, k = 0;
      for (let i = 0; i < ns.length; i++) {
        const a = ns[i], b = ns[(i + 1) % ns.length];
        if (!path.closed && i === ns.length - 1) break;
        acc += Math.hypot(b.x - a.x, b.z - a.z);
        if (acc < 1) continue;
        acc = 0;
        k++;
        if (walled(a) || walled(b)) continue;
        const off = (side > 0 ? a.wl : a.wr) + 0.12;
        const lx = a.tz * side, lz = -a.tx * side;
        const x = a.x + lx * off, z = a.z + lz * off;
        // the other routes of a fork, the crossing's other road, the start of the next lap: open
        if (insideOther(x, z, a.y, path, a.s)) continue;
        const ang = Math.atan2(a.tx, a.tz);
        const tall = 0.34;
        const m = new THREE.Matrix4().compose(new THREE.Vector3(x, a.y + tall / 2, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ang), new THREE.Vector3(0.24, tall, 1.04));
        props.addGeo(block, (a.sandL < 99 && side > 0) || (a.sandR < 99 && side < 0) ? (k % 2 ? tyre : 0x3a3c44) : k % 2 ? red : white, m);
      }
    }
  }

  // ---------------- water under the gaps: a river across the track with sandy banks
  const water: THREE.Mesh[] = [];
  const waterMat = new THREE.MeshLambertMaterial({ color: 0x3b9be0, emissive: 0x0b3a66, transparent: true, opacity: 0.92 });
  owned.push(waterMat);
  for (const p of tr.placed) {
    if (p.model !== '#water') continue;
    const m = pieceMatrix(p);
    // the river runs across the track (local x), over several tiles either side
    const g = new THREE.PlaneGeometry(1, 1, 1, 1);
    g.rotateX(-Math.PI / 2);
    const river = new THREE.Mesh(g, waterMat);
    const centre = new THREE.Vector3(0.15, 0, -1.15).applyMatrix4(m);
    const along = new THREE.Vector3(1, 0, 0).transformDirection(m);
    river.position.set(centre.x, 0.03, centre.z);
    river.rotation.y = Math.atan2(along.x, along.z) - Math.PI / 2;
    river.scale.set(TILE * 9, 1, TILE * 0.98);
    river.receiveShadow = true;
    group.add(river);
    water.push(river);
    owned.push(g);
    const bank = new THREE.BoxGeometry(1, 1, 1);
    owned.push(bank);
    for (const s of [-1, 1]) {
      const bm = new THREE.Matrix4().compose(
        new THREE.Vector3(centre.x + Math.sin(river.rotation.y + Math.PI / 2) * s * TILE * 0.52, -0.02, centre.z + Math.cos(river.rotation.y + Math.PI / 2) * s * TILE * 0.52),
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), river.rotation.y), new THREE.Vector3(TILE * 9, 0.1, 0.5));
      props.addGeo(bank, 0xd9c08a, bm);
    }
  }

  // ---------------- the start: chequered flags, light posts, grandstands and the pits
  const sl = startLine(tr);
  const flags: THREE.Object3D[] = [];
  const nx = sl.tz, nz = -sl.tx;   // left of the start line
  for (const s of [1, -1]) {
    const f = makeProp('flagcheckers', sl.x + nx * s * (TILE * 0.62), sl.z + nz * s * (TILE * 0.62), Math.atan2(nx * -s, nz * -s), TILE * 0.85);
    group.add(f);
    flags.push(f);
  }

  // ---------------- scenery round the circuit
  const cellKey = (i: number, j: number) => `${i},${j}`;
  const isOcc = (i: number, j: number) => tr.cells.has(cellKey(i, j));
  const cellCentre = (i: number, j: number) => ({ x: (i + 0.15) * TILE, z: (j - 0.15) * TILE });
  let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity;
  for (const k of tr.cells) { const [i, j] = k.split(',').map(Number); i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
  const ring = (i: number, j: number): number => {
    let best = 9;
    for (let di = -3; di <= 3; di++) for (let dj = -3; dj <= 3; dj++) if (isOcc(i + di, j + dj)) best = Math.min(best, Math.max(Math.abs(di), Math.abs(dj)));
    return best;
  };
  const faceTrack = (x: number, z: number): number => {
    const w = nearestOn(tr.main, x, z)!;
    return Math.atan2(w.x - x, w.z - z);
  };
  const used = new Set<string>();
  // the start's sides: grandstands on one side, the pits on the other
  const startCells: Array<{ i: number; j: number; side: number }> = [];
  for (let k = -2; k <= 3; k++) {
    for (const s of [1, -1]) {
      const x = sl.x + sl.tx * k * TILE + nx * s * TILE * 1.05, z = sl.z + sl.tz * k * TILE + nz * s * TILE * 1.05;
      const i = Math.floor(x / TILE + 0.35), j = Math.floor(z / TILE + 0.65);
      if (!isOcc(i, j) && !used.has(cellKey(i, j))) { startCells.push({ i, j, side: s }); used.add(cellKey(i, j)); }
    }
  }
  for (const sc of startCells) {
    const p = cellCentre(sc.i, sc.j);
    const face = faceTrack(p.x, p.z);
    const key = sc.side > 0 ? (rnd() < 0.5 ? 'grandstandcovered' : 'grandstandawning') : (rnd() < 0.75 ? 'pitsgarage' : 'pitsofficeroof');
    props.add(rk(key), propMatrix(rk(key), p.x, p.z, face + (FRONT[key] ?? 0), TILE * 0.98));
  }
  // trackside: tents, stands, towers, billboards, lights; further out: trees and rocks
  for (let i = i0 - 4; i <= i1 + 4; i++) {
    for (let j = j0 - 4; j <= j1 + 4; j++) {
      if (isOcc(i, j) || used.has(cellKey(i, j))) continue;
      const r = ring(i, j);
      const p = cellCentre(i, j);
      const jx = (rnd() - 0.5) * TILE * 0.3, jz = (rnd() - 0.5) * TILE * 0.3;
      if (r === 1) {
        const roll = rnd();
        if (roll < 0.34) continue;
        const face = faceTrack(p.x, p.z);
        // keep tall things off the edge the camera looks across: every other trackside cell holds a low prop
        let key: string;
        if (roll < 0.46) key = 'grandstand';
        else if (roll < 0.56) key = 'tentlong';
        else if (roll < 0.64) key = 'tent';
        else if (roll < 0.72) key = rnd() < 0.5 ? 'bannertowerred' : 'bannertowergreen';
        else if (roll < 0.8) key = 'billboardlow';
        else if (roll < 0.88) key = 'lightpostlarge';
        else if (roll < 0.94) key = 'radarequipment';
        else key = 'tentroofdouble';
        // a long tent only where its second cell is free too
        if (key === 'tentlong') {
          const side = { x: Math.cos(face), z: -Math.sin(face) };
          const i2 = Math.floor((p.x + side.x * TILE) / TILE + 0.35), j2 = Math.floor((p.z + side.z * TILE) / TILE + 0.65);
          if (isOcc(i2, j2) || used.has(cellKey(i2, j2))) key = 'tent';
          else used.add(cellKey(i2, j2));
        }
        const s = key === 'grandstand' ? TILE * 0.95 : key.startsWith('banner') || key === 'lightpostlarge' ? TILE * 0.9 : TILE * 0.8;
        props.add(rk(key), propMatrix(rk(key), p.x + (key.startsWith('grand') ? 0 : jx), p.z + (key.startsWith('grand') ? 0 : jz), face + (FRONT[key] ?? 0), s));
        if (key === 'tent' || key === 'tentlong') {
          // a few pylons in front of a tent
          for (let q = 0; q < 2; q++) props.add(rk('pylon'), propMatrix(rk('pylon'), p.x + Math.sin(face) * TILE * 0.55 + (rnd() - 0.5) * 2, p.z + Math.cos(face) * TILE * 0.55 + (rnd() - 0.5) * 2, rnd() * 6, TILE * 0.9));
        }
        used.add(cellKey(i, j));
      } else {
        const density = r === 2 ? 0.45 : r === 3 ? 0.6 : 0.4;
        if (rnd() > density) continue;
        const n = 1 + Math.floor(rnd() * 2);
        for (let q = 0; q < n; q++) {
          const isRock = rnd() < 0.2;
          const list = isRock ? look.rocks : look.trees;
          const key = list[Math.floor(rnd() * list.length)];
          const s = (isRock ? 2.2 : 2.6) * (0.8 + rnd() * 0.5);
          // the kit's mint leaves turn a meadow green (a shade per tree)
          const shade = 0.85 + rnd() * 0.3;
          const tint = (name: string, col: THREE.Color) => (name === 'leafsGreen' || name === 'grass' ? leaf.clone().multiplyScalar(shade) : name === 'leafsDark' ? leafDark.clone().multiplyScalar(shade) : col);
          props.add(nk(key), propMatrix(nk(key), p.x + (rnd() - 0.5) * TILE * 0.8, p.z + (rnd() - 0.5) * TILE * 0.8, rnd() * Math.PI * 2, s), tint);
        }
      }
    }
  }

  // ---------------- the meshes
  const roadMesh = road.build(flat);
  if (roadMesh) { roadMesh.receiveShadow = true; roadMesh.castShadow = false; group.add(roadMesh); owned.push(roadMesh.geometry); }
  const bridgeMesh = bridges.build(flat);
  if (bridgeMesh) { bridgeMesh.receiveShadow = true; bridgeMesh.castShadow = true; group.add(bridgeMesh); owned.push(bridgeMesh.geometry); }
  const propMesh = props.build(flat);
  if (propMesh) { propMesh.receiveShadow = true; propMesh.castShadow = true; group.add(propMesh); owned.push(propMesh.geometry); }
  let deckMesh: THREE.Mesh | null = null, deckMat: THREE.MeshLambertMaterial | null = null;
  if (!decks.empty) {
    deckMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 1 });
    deckMesh = decks.build(deckMat);
    if (deckMesh) { deckMesh.castShadow = true; deckMesh.receiveShadow = true; deckMesh.renderOrder = 5; group.add(deckMesh); owned.push(deckMesh.geometry, deckMat); }
  }

  return {
    group, decks: deckMesh, deckMat, water, flags, pickups: [],
    line: sl,
    dispose: () => {
      for (const o of owned) o.dispose();
      for (const f of flags) f.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    },
  };
}

/** Kinds whose kit pieces carry their own side walls. */
const walled = (n: Node) => n.kind === 'bridge' || n.kind === 'bridgeMid' || n.kind === 'rampUp' || n.kind === 'rampDown' || (n.kind === 'water');

/** Nearest point on a path (full search; used while building only). */
function nearestOn(path: Path, x: number, z: number, avoidS = NaN, avoid = 0): { i: number; s: number; d: number; x: number; z: number } | null {
  let best: { i: number; s: number; d: number; x: number; z: number } | null = null, bd = Infinity;
  const L = path.length;
  for (let h = 0; h < path.nodes.length; h += 6) {
    if (avoid > 0) {
      let ds = Math.abs(path.nodes[h].s - avoidS);
      if (path.closed) ds = Math.min(ds, L - ds);
      if (ds < avoid) continue;
    }
    const w = locate(path, x, z, h, 0, 6);
    if (!w) continue;
    if (avoid > 0) {
      let ds = Math.abs(w.s - avoidS);
      if (path.closed) ds = Math.min(ds, L - ds);
      if (ds < avoid) continue;
    }
    const dd = (w.x - x) ** 2 + (w.z - z) ** 2;
    if (dd < bd) { bd = dd; best = w; }
  }
  return best;
}

/** The start line: the main path's point at startS and the direction of travel. */
export function startLine(tr: BuiltTrack): { x: number; z: number; tx: number; tz: number } {
  let best = tr.main.nodes[0];
  for (const n of tr.main.nodes) if (Math.abs(n.s - tr.startS) < Math.abs(best.s - tr.startS)) best = n;
  return { x: best.x, z: best.z, tx: best.tx, tz: best.tz };
}

/** A single kit model as its own mesh (flags that wave), standing at (x, z), facing `face`. */
export function makeProp(name: string, x: number, z: number, face: number, s: number): THREE.Object3D {
  const m = new Merger();
  m.add(rk(name), propMatrix(rk(name), 0, 0, 0, s));
  const mesh = m.build(new THREE.MeshLambertMaterial({ vertexColors: true }))!;
  mesh.castShadow = true;
  const g = new THREE.Group();
  g.add(mesh);
  g.position.set(x, 0, z);
  g.rotation.y = face;
  return g;
}

export { wrap };
