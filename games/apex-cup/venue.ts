// Apex Cup: a circuit in 3D. The placed Racing Kit pieces, merged into a few vertex-coloured meshes
// (track.ts says where each piece goes), the barriers along the walls the cars really hit, a river
// under the water jumps, the grandstands, pits, tents, flags and trees round the circuit, and the
// pickups. Everything here is built per race and freed when the next race replaces it.
import { THREE } from '@core/three';
import { TILE, locate, type BuiltTrack, type Node, type Path } from './track';
import { Merger, mat4, rk, nk, boxOf } from './kit';
import { seeded } from './sim';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Ground and scenery per look. */
const LOOKS = {
  park: { ground: 0x6fbf5a, ground2: 0x5aa94b, sky: 0x9fd6ff, fog: 0xcfeaff, trees: ['tree_default', 'tree_oak', 'tree_pineroundb', 'plant_bushlarge'], rocks: ['plant_bush'] },
  desert: { ground: 0xe2c286, ground2: 0xd2ad6c, sky: 0xa8d8f5, fog: 0xf3e2c0, trees: ['cactus_tall', 'cactus_short', 'tree_palmtall', 'stone_tallc'], rocks: ['rock_largea', 'rock_larged'] },
  autumn: { ground: 0x9fb85a, ground2: 0x8aa24c, sky: 0xb4d4ee, fog: 0xe6ddc8, trees: ['tree_default_fall', 'tree_oak_fall', 'tree_fat_fall', 'tree_pineroundb'], rocks: ['plant_bush'] },
} as const;
export type Look = keyof typeof LOOKS;
export const lookOf = (k: Look) => LOOKS[k];

// Every Racing Kit building (grandstands, pits, tents, billboards, the radar, the light posts) has
// its front (the seats, the garage doors, the logo, the lamps) on its local +z side, and mat4 turns
// local +z to (sin face, cos face): a prop faces the road when `face` points at it (faceTrack).

export interface Venue {
  group: THREE.Group;
  /** The bridge decks a road passes under (faded while the player drives beneath). */
  decks: THREE.Mesh | null;
  deckMat: THREE.MeshLambertMaterial | null;
  /** The rivers under the water jumps (one mesh, null on a dry circuit). */
  water: THREE.Mesh | null;
  flags: THREE.Object3D[];
  /** Pickup meshes, in the order of the race's pickups. */
  pickups: THREE.Object3D[];
  /** Where the start line is (for the grid lights and the flyover). */
  line: { x: number; z: number; tx: number; tz: number };
  /** Moves the water's ripples and foam (seconds since the race scene started). */
  tick(time: number): void;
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

  // ---------------- the ramps: a solid kicker under each jump's plate, chevrons up it, a striped lip
  for (const p of tr.placed) {
    if (p.model === 'roadramp') dressRamp(props, pieceMatrix(p), 1, 0.25, true, true);
    else if (p.model === 'roadramplongwall') dressRamp(props, pieceMatrix(p), 2, 0.5, !p.down, false);
  }

  // ---------------- the kit grid: which cells the road holds, which the rivers and props take
  const cellKey = (i: number, j: number) => `${i},${j}`;
  const cellOf = (x: number, z: number): [number, number] => [Math.floor(x / TILE + 0.35), Math.floor(z / TILE + 0.65)];
  const isOcc = (i: number, j: number) => tr.cells.has(cellKey(i, j));
  const cellCentre = (i: number, j: number) => ({ x: (i + 0.15) * TILE, z: (j - 0.15) * TILE });
  const used = new Set<string>();
  /** Trackside cells that only take low props (beside a river, round a kicker's landing). */
  const lowOnly = new Set<string>();

  // ---------------- rivers under the water gaps: a ribbon of water across the road, rounded at
  // both ends, that stops short of any other road; a sandy bank round it. The water lies below the
  // bank's lip and runs a little under it, so no face is coplanar with another (no flicker).
  const time = { value: 0 };
  let river: { mesh: THREE.Mesh; time: { value: number } } | null = null;
  const waterParts: THREE.BufferGeometry[] = [];
  const sand = new THREE.Color(0xe6d3a0), wetSand = new THREE.Color(0xb39462), field = new THREE.Color(look.ground2);
  const shallow = new THREE.Color(0x5ec8ee), deep = new THREE.Color(0x1d6fc4);
  for (const p of tr.placed) {
    if (p.model !== '#water') continue;
    const m = pieceMatrix(p);
    const o = new THREE.Vector3(0.15, 0, -1.15).applyMatrix4(m);
    const ax = new THREE.Vector3(1, 0, 0).transformDirection(m);
    const az = new THREE.Vector3(0, 0, 1).transformDirection(m);
    const [ci, cj] = cellOf(o.x, o.z);
    const di = Math.round(ax.x), dj = Math.round(ax.z), vi = Math.round(az.x), vj = Math.round(az.z);
    used.add(cellKey(ci, cj));
    // how many free tiles the river runs out on one side (a road beside it stops it a tile early)
    const reach = (s: number): number => {
      const most = 3 + Math.floor(rnd() * 3);
      let n = 0;
      while (n < most) {
        const i = ci + di * s * (n + 1), j = cj + dj * s * (n + 1);
        if (isOcc(i, j) || isOcc(i + vi, j + vj) || isOcc(i - vi, j - vj) || used.has(cellKey(i, j))) break;
        n++;
      }
      for (let k = 1; k <= n; k++) {
        const i = ci + di * s * k, j = cj + dj * s * k;
        used.add(cellKey(i, j));
        lowOnly.add(cellKey(i + vi, j + vj)); lowOnly.add(cellKey(i - vi, j - vj));
      }
      return n;
    };
    const nNeg = reach(-1), nPos = reach(1);
    const halfW = TILE * 0.485, capR = halfW;
    const uMin = -(0.5 + nNeg) * TILE + (nNeg ? 0.15 * TILE : 0), uMax = (0.5 + nPos) * TILE - (nPos ? 0.15 * TILE : 0);
    const phase = rnd() * 6;
    // the half width along the river: straight under the road, a gentle wave further out, round ends
    const width = (u: number): number => {
      const far = Math.min(1, Math.max(0, Math.abs(u) - TILE * 0.6) / TILE);
      let w = halfW * (1 - 0.12 * far * (0.5 + 0.5 * Math.sin(u * 0.55 + phase)));
      if (nPos && u > uMax - capR) w *= Math.sqrt(Math.max(0, 1 - ((u - (uMax - capR)) / capR) ** 2));
      if (nNeg && u < uMin + capR) w *= Math.sqrt(Math.max(0, 1 - ((uMin + capR - u) / capR) ** 2));
      // a river that stops at the road's edge: only its corners rounded
      const rc = TILE * 0.15;
      if (!nPos && u > uMax - rc) w -= rc - Math.sqrt(Math.max(0, rc * rc - (u - (uMax - rc)) ** 2));
      if (!nNeg && u < uMin + rc) w -= rc - Math.sqrt(Math.max(0, rc * rc - (uMin + rc - u) ** 2));
      return w;
    };
    const us: number[] = [];
    const lo = nNeg ? uMin + capR : uMin + TILE * 0.15, hi = nPos ? uMax - capR : uMax - TILE * 0.15;
    if (nNeg) for (let k = 0; k < 8; k++) us.push(uMin + capR - capR * Math.cos((k / 8) * Math.PI / 2));
    else for (let k = 0; k < 4; k++) us.push(uMin + TILE * 0.15 * (1 - Math.cos((k / 4) * Math.PI / 2)));
    const steps = Math.max(2, Math.ceil((hi - lo) / 0.4));
    for (let k = 0; k <= steps; k++) us.push(lo + ((hi - lo) * k) / steps);
    if (nPos) for (let k = 1; k <= 8; k++) us.push(uMax - capR + capR * Math.sin((k / 8) * Math.PI / 2));
    else for (let k = 1; k <= 4; k++) us.push(uMax - TILE * 0.15 + TILE * 0.15 * Math.sin((k / 4) * Math.PI / 2));
    us.sort((a, b) => a - b);
    for (let k = us.length - 1; k > 0; k--) if (us[k] - us[k - 1] < 0.02) us.splice(k, 1);
    const at = (u: number, v: number, y: number) => new THREE.Vector3(o.x + ax.x * u + az.x * v, y, o.z + ax.z * u + az.z * v);

    // the water: rows across the river (the outer two run under the bank), shallow at the shore
    const ROWS = [-1.06, -1, -0.8, -0.5, -0.15, 0.15, 0.5, 0.8, 1, 1.06];
    const wpos: number[] = [], wcol: number[] = [], wedge: number[] = [], wnorm: number[] = [], widx: number[] = [];
    const col = new THREE.Color();
    for (const u of us) {
      const w = width(u);
      for (const f of ROWS) {
        const v = Math.abs(f) > 1 ? Math.sign(f) * (w + 0.1) : f * w;
        at(u, v, -0.015).toArray(wpos, wpos.length);
        const e = Math.max(0, 1 - Math.abs(f));
        col.copy(shallow).lerp(deep, Math.min(1, e * 1.6)).toArray(wcol, wcol.length);
        wedge.push(e);
        wnorm.push(0, 1, 0);
      }
    }
    const R = ROWS.length;
    for (let k = 0; k < us.length - 1; k++) {
      for (let r = 0; r < R - 1; r++) {
        const a = k * R + r, b = a + 1, c = a + R, d = c + 1;
        widx.push(a, c, b, b, c, d);
      }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3));
    wg.setAttribute('normal', new THREE.Float32BufferAttribute(wnorm, 3));
    wg.setAttribute('color', new THREE.Float32BufferAttribute(wcol, 3));
    wg.setAttribute('edge', new THREE.Float32BufferAttribute(wedge, 1));
    wg.setIndex(widx);
    // the winding must face up whichever way the piece turned the axes
    const n0 = new THREE.Vector3().crossVectors(at(us[1], 0, 0).sub(at(us[0], 0, 0)), at(us[0], 1, 0).sub(at(us[0], 0, 0)));
    if (n0.y < 0) { const ix = wg.getIndex()!; for (let q = 0; q < ix.count; q += 3) { const t0 = ix.getX(q + 1); ix.setX(q + 1, ix.getX(q + 2)); ix.setX(q + 2, t0); } }
    waterParts.push(wg);

    // the bank: a ring round the shoreline, wet sand under the water's edge, a light lip, then out
    // into the field
    const loop: Array<[number, number]> = [];
    for (const u of us) loop.push([u, width(u)]);
    for (let k = us.length - 1; k >= 0; k--) loop.push([us[k], -width(us[k])]);
    const pts = loop.filter((q, k) => { const r = loop[(k + 1) % loop.length]; return Math.hypot(q[0] - r[0], q[1] - r[1]) > 1e-3; });
    let area = 0;
    for (let k = 0; k < pts.length; k++) { const a = pts[k], b = pts[(k + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1]; }
    const out = area > 0 ? 1 : -1;
    const ring = pts.map((q, k) => {
      const a = pts[(k - 1 + pts.length) % pts.length], b = pts[(k + 1) % pts.length];
      const tu = b[0] - a[0], tv = b[1] - a[1], l = Math.hypot(tu, tv) || 1;
      const nu = (tv / l) * out, nv = (-tu / l) * out;
      return [
        { p: at(q[0] - nu * 0.06, q[1] - nv * 0.06, -0.04), c: wetSand },
        { p: at(q[0] + nu * 0.14, q[1] + nv * 0.14, 0.035), c: sand },
        { p: at(q[0] + nu * 0.75, q[1] + nv * 0.75, -0.035), c: sand.clone().lerp(field, 0.55) },
      ];
    });
    const bpos: number[] = [], bcol: number[] = [];
    const push = (v: { p: THREE.Vector3; c: THREE.Color }) => { v.p.toArray(bpos, bpos.length); v.c.toArray(bcol, bcol.length); };
    for (let k = 0; k < ring.length; k++) {
      const A = ring[k], B = ring[(k + 1) % ring.length];
      for (let r = 0; r < 2; r++) {
        // two triangles per band, wound to face up
        const tri = (x: typeof A[0], y: typeof A[0], z: typeof A[0]) => {
          const up = new THREE.Vector3().crossVectors(y.p.clone().sub(x.p), z.p.clone().sub(x.p)).y >= 0;
          if (up) { push(x); push(y); push(z); } else { push(x); push(z); push(y); }
        };
        tri(A[r], B[r], A[r + 1]);
        tri(A[r + 1], B[r], B[r + 1]);
      }
    }
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bpos, 3));
    bg.setAttribute('color', new THREE.Float32BufferAttribute(bcol, 3));
    road.addGeo(bg, null);
    bg.dispose();
  }
  if (waterParts.length) {
    const geo = waterParts.length === 1 ? waterParts[0] : mergeGeometries(waterParts, false)!;
    if (waterParts.length > 1) waterParts.forEach((g) => g.dispose());
    const mat = waterMaterial(time);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    group.add(mesh);
    owned.push(geo, mat);
    river = { mesh, time };
  }

  // ---------------- kickers: nothing tall where a car comes down (the cells round the landing)
  for (const p of tr.placed) {
    if (p.model !== 'roadramp') continue;
    const m = pieceMatrix(p);
    const o = new THREE.Vector3(0.15, 0, -1.15).applyMatrix4(m);
    const fw = new THREE.Vector3(0, 0, -1).transformDirection(m);
    for (let k = 0; k <= 3; k++) {
      const [i, j] = cellOf(o.x + fw.x * k * TILE, o.z + fw.z * k * TILE);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) lowOnly.add(cellKey(i + a, j + b));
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
  let i0 = Infinity, i1 = -Infinity, j0 = Infinity, j1 = -Infinity;
  for (const k of tr.cells) { const [i, j] = k.split(',').map(Number); i0 = Math.min(i0, i); i1 = Math.max(i1, i); j0 = Math.min(j0, j); j1 = Math.max(j1, j); }
  const ring = (i: number, j: number): number => {
    let best = 9;
    for (let di = -3; di <= 3; di++) for (let dj = -3; dj <= 3; dj++) if (isOcc(i + di, j + dj)) best = Math.min(best, Math.max(Math.abs(di), Math.abs(dj)));
    return best;
  };
  // the heading that turns a prop's front (local +z) to the nearest road, a fork's included
  const faceTrack = (x: number, z: number): number => {
    let best: { x: number; z: number } | null = null, bd = Infinity;
    for (const path of paths) {
      const w = nearestOn(path, x, z);
      if (!w) continue;
      const d = (w.x - x) ** 2 + (w.z - z) ** 2;
      if (d < bd) { bd = d; best = w; }
    }
    return best ? Math.atan2(best.x - x, best.z - z) : 0;
  };
  // ---------------- buildings keep off the road. A cell centre is not enough: the start's covered
  // stands hung their roofs over the asphalt and trackside stands stood on the barrier or a
  // corner's sand. Every point of a building's footprint is measured against every road's
  // barriers, and a building backs away from the road until it is clear (or is left out).
  const BARRIER = 0.36;   // the barrier blocks' outer face past the wall offset
  /** How far (x, z) is past the nearest road's barrier (negative: on the road side of it). */
  const roadGap = (x: number, z: number): number => {
    let g = Infinity;
    for (const path of paths) {
      const w = nearestOn(path, x, z);
      if (!w) continue;
      const n = path.nodes[w.i];
      // the true distance to the road's middle (past the open end of a fork the sideways offset
      // alone reads near zero far from any road)
      g = Math.min(g, Math.max(Math.abs(w.d), Math.hypot(w.x - x, w.z - z)) - (w.d > 0 ? n.wl : n.wr) - BARRIER);
    }
    return g;
  };
  interface Foot { x: number; z: number; fx: number; fz: number; rx: number; rz: number; hx: number; hz: number }
  /** A building's footprint: its kit box at scale `s`, turned to `face` (local +z = front). */
  const footOf = (key: string, x: number, z: number, face: number, s: number): Foot => {
    const b = boxOf(key);
    return { x, z, fx: Math.sin(face), fz: Math.cos(face), rx: Math.cos(face), rz: -Math.sin(face), hx: ((b.max.x - b.min.x) / 2) * s, hz: ((b.max.z - b.min.z) / 2) * s };
  };
  const footPoints = (f: Foot): Array<[number, number]> => {
    const pts: Array<[number, number]> = [];
    for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, -0.5, 0, 0.5, 1]) pts.push([f.x + f.rx * f.hx * u + f.fx * f.hz * v, f.z + f.rz * f.hx * u + f.fz * f.hz * v]);
    return pts;
  };
  const footGap = (f: Foot): number => Math.min(...footPoints(f).map(([x, z]) => roadGap(x, z)));
  /** Moves a building straight back from the road it faces until its whole footprint is `want`
   *  past every barrier, at most `reach` world units; null when it cannot get clear. */
  const settle = (key: string, x: number, z: number, face: number, s: number, want: number, reach: number): Foot | null => {
    let f = footOf(key, x, z, face, s), back = 0;
    for (let it = 0; it < 6; it++) {
      const g = footGap(f);
      if (g >= want - 0.02) return f;
      back += want - g + 0.05;
      if (back > reach) return null;
      f = footOf(key, x - f.fx * back, z - f.fz * back, face, s);
    }
    return null;
  };
  /** Every building placed so far (trees keep out of them). */
  const buildings: Foot[] = [];
  const underBuilding = (x: number, z: number, pad: number): boolean => buildings.some((b) => {
    const dx = x - b.x, dz = z - b.z;
    return Math.abs(dx * b.rx + dz * b.rz) < b.hx + pad && Math.abs(dx * b.fx + dz * b.fz) < b.hz + pad;
  });
  /** A grandstand leaves a strip of grass before the barrier (about a car length); other
   *  buildings only stay off the road. */
  const STAND_GAP = 1.6, PROP_GAP = 0.25;

  // the start's sides: grandstands on one side, the pits on the other, a row along the straight at
  // the same distance from it (not snapped to cells), each backed off where the road bends
  const wet = new Set(used);   // the cells the rivers took (nothing else is placed yet)
  for (let k = -2; k <= 3; k++) {
    for (const s of [1, -1]) {
      const x = sl.x + sl.tx * k * TILE + nx * s * TILE * 1.05, z = sl.z + sl.tz * k * TILE + nz * s * TILE * 1.05;
      const [i, j] = cellOf(x, z);
      if (isOcc(i, j) || used.has(cellKey(i, j)) || lowOnly.has(cellKey(i, j))) continue;
      // the whole row faces the start straight (not a fork or a corner that happens to be nearer)
      const face = Math.atan2(-nx * s, -nz * s);
      const key = s > 0 ? (rnd() < 0.5 ? 'grandstandcovered' : 'grandstandawning') : (rnd() < 0.75 ? 'pitsgarage' : 'pitsofficeroof');
      const f = settle(rk(key), x, z, face, TILE * 0.98, s > 0 ? STAND_GAP : PROP_GAP, TILE * 0.8);
      // clear of the road, of a river's cells and of the buildings already in the row
      if (!f || footPoints(f).some(([px, pz]) => { const c = cellKey(...cellOf(px, pz)); return wet.has(c) || lowOnly.has(c); }) || underBuilding(f.x, f.z, -0.6)) continue;
      props.add(rk(key), propMatrix(rk(key), f.x, f.z, face, TILE * 0.98));
      buildings.push(f);
      used.add(cellKey(i, j));
      for (const [px, pz] of footPoints(f)) used.add(cellKey(...cellOf(px, pz)));
    }
  }
  const trees: Array<{ x: number; z: number; add: () => void }> = [];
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
        let key: string;
        if (lowOnly.has(cellKey(i, j))) {
          // beside a river or a kicker's landing: low things only, clear of a car in the air
          if (roll < 0.6) continue;
          key = roll < 0.8 ? 'billboardlow' : 'radarequipment';
        } else if (roll < 0.46) key = 'grandstand';
        else if (roll < 0.56) key = 'tentlong';
        else if (roll < 0.64) key = 'tent';
        else if (roll < 0.72) key = rnd() < 0.5 ? 'bannertowerred' : 'bannertowergreen';
        else if (roll < 0.8) key = 'billboardlow';
        else if (roll < 0.88) key = 'lightpostlarge';
        else if (roll < 0.94) key = 'radarequipment';
        else key = 'tentroofdouble';
        // a long tent (two tiles along its local x) only where its second cell is free too, and
        // centred between the two
        let x = p.x + (key.startsWith('grand') ? 0 : jx), z = p.z + (key.startsWith('grand') ? 0 : jz);
        if (key === 'tentlong') {
          const side = { x: Math.cos(face), z: -Math.sin(face) };
          const [i2, j2] = cellOf(p.x + side.x * TILE, p.z + side.z * TILE);
          if (isOcc(i2, j2) || used.has(cellKey(i2, j2)) || lowOnly.has(cellKey(i2, j2))) key = 'tent';
          else { used.add(cellKey(i2, j2)); x = p.x + side.x * TILE * 0.5; z = p.z + side.z * TILE * 0.5; }
        }
        const s = key === 'grandstand' ? TILE * 0.95 : key.startsWith('banner') || key === 'lightpostlarge' ? TILE * 0.9 : TILE * 0.8;
        // off the road: a grandstand backs away to leave its strip of grass, the rest only clear
        // the barrier; where there is no room (between two roads) the cell stays empty
        used.add(cellKey(i, j));
        const stand = key === 'grandstand';
        const f = settle(rk(key), x, z, face, s, stand ? STAND_GAP : PROP_GAP, TILE * (stand ? 0.9 : 0.5));
        if (!f || underBuilding(f.x, f.z, -0.6)) continue;
        props.add(rk(key), propMatrix(rk(key), f.x, f.z, face, s));
        buildings.push(f);
        for (const [px, pz] of footPoints(f)) used.add(cellKey(...cellOf(px, pz)));
        if (key === 'tent' || key === 'tentlong') {
          // a few pylons in front of a tent
          for (let q = 0; q < 2; q++) props.add(rk('pylon'), propMatrix(rk('pylon'), f.x + Math.sin(face) * TILE * 0.55 + (rnd() - 0.5) * 2, f.z + Math.cos(face) * TILE * 0.55 + (rnd() - 0.5) * 2, rnd() * 6, TILE * 0.9));
        }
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
          // beside a river a tree keeps to the middle of its cell, off the bank
          const spread = lowOnly.has(cellKey(i, j)) ? 0.4 : 0.8;
          const tx = p.x + (rnd() - 0.5) * TILE * spread, tz = p.z + (rnd() - 0.5) * TILE * spread, turn = rnd() * Math.PI * 2;
          trees.push({ x: tx, z: tz, add: () => props.add(nk(key), propMatrix(nk(key), tx, tz, turn, s), tint) });
        }
      }
    }
  }
  // the trees and rocks, out of every building (a stand that backed away from the road reaches
  // into the cells behind it)
  for (const t of trees) if (!underBuilding(t.x, t.z, 0.8)) t.add();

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
    group, decks: deckMesh, deckMat, water: river?.mesh ?? null, flags, pickups: [],
    line: sl,
    tick: (t: number) => { if (river) river.time.value = t; },
    dispose: () => {
      for (const o of owned) o.dispose();
      for (const f of flags) f.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    },
  };
}

/**
 * The water's material: vertex colours (shallow at the shore, deep in the middle) with ripples of
 * light that drift and a line of foam that laps at the bank, worked out in the shader from the
 * world position, the `edge` attribute (0 at the shore, 1 in the middle) and one time uniform. No
 * texture, no extra pass.
 */
function waterMaterial(time: { value: number }): THREE.MeshLambertMaterial {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time;
    sh.vertexShader = 'attribute float edge;\nvarying float vEdge;\nvarying vec2 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  vEdge = edge;
  vWp = (modelMatrix * vec4(transformed, 1.0)).xz;`);
    sh.fragmentShader = 'uniform float uTime;\nvarying float vEdge;\nvarying vec2 vWp;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  float wv = sin(vWp.x * 0.8 + uTime * 1.2) * sin(vWp.y * 0.7 - uTime * 0.9) + 0.5 * sin((vWp.x - vWp.y) * 1.6 + uTime * 1.9);
  diffuseColor.rgb *= 0.94 + 0.08 * wv;
  diffuseColor.rgb += vec3(0.10, 0.12, 0.13) * smoothstep(1.0, 1.4, wv);
  float lap = 0.17 + 0.05 * sin(uTime * 1.7 + vWp.x * 1.3 + vWp.y * 1.1);
  float foam = 1.0 - smoothstep(lap - 0.07, lap, vEdge);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.92, 0.97, 1.0), foam * 0.85);`);
  };
  mat.customProgramCacheKey = () => 'apex-water';
  return mat;
}

/**
 * Dresses a ramp piece (kit units, the piece rising from z = -0.65 towards -0.65 - len): for a
 * kicker, the wedge under its plate (the kit piece is a bare sloping plate, open at the sides and
 * the end) with a yellow edge; on the road, yellow chevrons up the slope when `arrows`, and a red
 * and white band along the high end (the lip a car takes off from or lands on).
 */
function dressRamp(into: Merger, m: THREE.Matrix4, len: number, rise: number, arrows: boolean, wedge: boolean): void {
  const z0 = -0.65, z1 = -0.65 - len;
  const top = (z: number) => (rise * (z0 - z)) / len;
  const pos: number[] = [], col: number[] = [];
  const c = new THREE.Color();
  type V = [number, number, number];
  // a convex polygon as a fan, wound so its normal points along `out`
  const poly = (ps: V[], hex: number, out: V) => {
    const a = new THREE.Vector3(...ps[0]), b = new THREE.Vector3(...ps[1]), d = new THREE.Vector3(...ps[2]);
    const n = new THREE.Vector3().crossVectors(b.sub(a), d.sub(a));
    const list = n.x * out[0] + n.y * out[1] + n.z * out[2] >= 0 ? ps : [...ps].reverse();
    c.set(hex);
    for (let k = 1; k < list.length - 1; k++) for (const q of [list[0], list[k], list[k + 1]]) { pos.push(...q); col.push(c.r, c.g, c.b); }
  };
  if (wedge) {
    const yt = (z: number) => -0.01 + top(z) * (0.25 / rise);
    for (const x of [-0.35, 0.65]) {
      const out: V = [x < 0 ? -1 : 1, 0, 0];
      const zb = z0 - (0.05 * len) / 0.25;
      poly([[x, -0.01, z0], [x, yt(z1), z1], [x, yt(z1) - 0.05, z1], [x, -0.01, zb]], 0xffc21a, out);
      poly([[x, -0.01, zb], [x, yt(z1) - 0.05, z1], [x, -0.01, z1]], 0xb8bdc6, out);
    }
    // the drop at the end, following the plate's edge (grass 0.24, kerbs 0.26, road 0.25)
    const edge: Array<[number, number]> = [[-0.35, 0.24], [-0.268, 0.26], [-0.195, 0.25], [0.495, 0.25], [0.568, 0.26], [0.65, 0.24]];
    for (let k = 0; k < edge.length - 1; k++) {
      const [xa, ya] = edge[k], [xb, yb] = edge[k + 1];
      poly([[xa, -0.01, z1], [xb, -0.01, z1], [xb, yb, z1], [xa, ya, z1]], 0x9aa0a9, [0, 0, -1]);
    }
  }
  const lift = 0.008, X0 = -0.195, X1 = 0.495, MID = 0.15;
  const on = (x: number, z: number): V => [x, top(z) + lift, z];
  if (arrows) {
    const n = Math.round(len * 3 - (len > 1 ? 1 : 0));
    const gap = len > 1 ? 0.34 : 0.3;
    for (let k = 0; k < n; k++) {
      const zt = z1 + 0.15 + k * gap;
      for (const s of [-1, 1]) {
        poly([on(MID, zt), on(MID + s * 0.26, zt + 0.16), on(MID + s * 0.26, zt + 0.23), on(MID, zt + 0.07)], 0xffcc22, [0, 1, 0]);
      }
    }
  }
  // the lip: six red and white blocks across the road
  for (let k = 0; k < 6; k++) {
    const xa = X0 + ((X1 - X0) * k) / 6, xb = X0 + ((X1 - X0) * (k + 1)) / 6;
    poly([on(xa, z1 + 0.005), on(xb, z1 + 0.005), on(xb, z1 + 0.09), on(xa, z1 + 0.09)], k % 2 ? 0xf4f5f7 : 0xe8352e, [0, 1, 0]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  into.addGeo(g, null, m);
  g.dispose();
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
