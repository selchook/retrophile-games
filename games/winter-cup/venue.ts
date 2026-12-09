// The Ayvago Winter Cup's world, built from simple shapes, canvas textures and Kenney kit props:
// the ice rink (the 400 m oval, its ice a real mirror, the medal podium), two ski-jump hills (the
// K 90 in a pine valley in the morning, the K 120 over a frozen lake in the golden afternoon), two
// bobsleigh chutes (630 m through the pines, 754 m down the lake side under a cold sky), two
// giant-slalom courses (the Pine Face, the Lake Run) and the biathlon stadium with its laser range
// on a crisp morning (venue-range.ts). Each venue
// is a group at the origin, built the first time its event needs it; only the one in use is
// visible, and it brings its own light (`Mood`: the sky's colours, fog, the sun). Villages of log
// cabins, benches, lanterns, rocks and snowy pines from the Holiday Kit and the Mini Forest dress
// every venue, merged into one mesh each (scenery.ts); racing-kit grandstands, flags, banner
// towers, fences and light posts frame the courses; a ring of snowy mountains stands round each.
import { THREE, type World3D } from '@core/three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { box, batchBoxes, lambert, mesh, prop, instanced, canvasTex, type Placement } from './look';
import { Bake, cabin, benchRow, rockPile, pine } from './scenery';
import { GridGround, Placer, rectPts, ringPts, footOfObject, type GroundFn } from './ground';
import { buildRange, type Range } from './venue-range';
import {
  OVAL_R, OVAL_HALF, ovalAt, FINISH_X, START_LINE_X,
  HILLS, type Hill, TRACKS, type Track, CHUTE_HALF, PUSH_ZONE, COURSES, type Course, COURSE_HALF, GATE_HALF,
} from './physics';

export const TEAM_COLORS = [0xe8453c, 0x2f9fe0, 0xffc233, 0x9d6bff];
const COATS = [0xe8453c, 0x2f62c8, 0xffc233, 0x2f9a6a, 0xffffff, 0x9d6bff, 0xf08a24, 0x2b2f4a, 0xd6457f, 0x3fb6e8];
const HATS = [0xe8453c, 0xffffff, 0x2f62c8, 0xffc233, 0x2f9a6a, 0xd6457f];
const SKINS = [0xf2c9a0, 0xe0a982, 0xc48862, 0x8d5a3b, 0xf6d7b8];
const SIGN_FONT = '"Racing Sans One", "Fredoka", "Nunito", sans-serif';

/** A seeded random source (the venues look the same every cup). */
export function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

// ------------------------------------------------------------------ crowd

/** Spectators on a stand: instanced coats, heads and woolly hats that bounce when they cheer. */
export class Crowd {
  private bodies: THREE.InstancedMesh;
  private heads: THREE.InstancedMesh;
  private hats: THREE.InstancedMesh;
  private seats: { x: number; y: number; z: number; ph: number; f: number }[] = [];
  private excite = 0.15;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3(1, 1, 1);
  private p = new THREE.Vector3();

  constructor(parent: THREE.Object3D, seats: { x: number; y: number; z: number }[], faceRotY: number) {
    const n = seats.length;
    this.bodies = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.58, 0.34), lambert(0xffffff), n);
    this.heads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.27, 0.27, 0.25), lambert(0xffffff), n);
    this.hats = new THREE.InstancedMesh(new THREE.ConeGeometry(0.17, 0.26, 6), lambert(0xffffff), n);
    for (const im of [this.bodies, this.heads, this.hats]) {
      im.userData.ownMaterial = true;
      im.castShadow = false;
      im.receiveShadow = true;
      parent.add(im);
    }
    const c = new THREE.Color();
    seats.forEach((st, i) => {
      this.seats.push({ ...st, ph: Math.random() * Math.PI * 2, f: 7 + Math.random() * 5 });
      this.bodies.setColorAt(i, c.setHex(COATS[(Math.random() * COATS.length) | 0]));
      this.heads.setColorAt(i, c.setHex(SKINS[(Math.random() * SKINS.length) | 0]));
      this.hats.setColorAt(i, c.setHex(HATS[(Math.random() * HATS.length) | 0]));
    });
    this.q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), faceRotY);
    this.update(0, 0);
  }

  /** A roar: everyone jumps for a while. */
  cheer(level = 1): void {
    this.excite = Math.max(this.excite, level);
  }

  update(dt: number, time: number): void {
    this.excite = Math.max(0.12, this.excite - dt * 0.35);
    const e = this.excite;
    this.seats.forEach((st, i) => {
      const hop = Math.max(0, Math.sin(time * st.f * (0.5 + e * 0.5) + st.ph)) * 0.32 * e;
      this.p.set(st.x, st.y + 0.3 + hop, st.z);
      this.m.compose(this.p, this.q, this.s);
      this.bodies.setMatrixAt(i, this.m);
      this.p.set(st.x, st.y + 0.73 + hop, st.z);
      this.m.compose(this.p, this.q, this.s);
      this.heads.setMatrixAt(i, this.m);
      this.p.set(st.x, st.y + 0.98 + hop, st.z);
      this.m.compose(this.p, this.q, this.s);
      this.hats.setMatrixAt(i, this.m);
    });
    this.bodies.instanceMatrix.needsUpdate = true;
    this.heads.instanceMatrix.needsUpdate = true;
    this.hats.instanceMatrix.needsUpdate = true;
  }
}

/**
 * A stepped stand along x (x0 to x1) whose front edge is at z = zFront and which rises away
 * from the action towards `dir` (+1: +z, −1: −z), with a roof on posts. Returns the seats.
 */
export function stand(g: THREE.Group, x0: number, x1: number, zFront: number, rows: number, dir: 1 | -1, y0 = 0, fill = 0.74, placer?: Placer): { x: number; y: number; z: number }[] {
  const seats: { x: number; y: number; z: number }[] = [];
  const len = x1 - x0, cx = (x0 + x1) / 2;
  const STEP_H = 0.55, STEP_D = 1.0;
  // the record for the ground check (a stand in a group of its own records itself where it is put)
  placer?.rec('stand', y0, 1.2 + rows * STEP_H + 4.2, rectPts(cx, zFront + dir * (rows * STEP_D) / 2, len, rows * STEP_D + 0.6, 0), 0.4);
  g.add(box(len, 1.2, 0.3, 0x2b3a5c, cx, y0 + 0.6, zFront + dir * 0.15));
  for (let r = 0; r < rows; r++) {
    const y = 1.2 + r * STEP_H, z = zFront + dir * (0.5 + r * STEP_D);
    g.add(box(len, y, STEP_D, r % 2 ? 0xd6dde8 : 0xc2cbd9, cx, y0 + y / 2, z, 'receive'));
    for (let sx = x0 + 0.5; sx < x1 - 0.3; sx += 0.62) if (Math.random() < fill) seats.push({ x: sx + (Math.random() - 0.5) * 0.1, y: y0 + y + 0.12, z: z - dir * 0.05 });
  }
  const backZ = zFront + dir * (0.5 + rows * STEP_D);
  const topY = 1.2 + rows * STEP_H;
  g.add(box(len, topY + 2.6, 0.4, 0x2b3a5c, cx, y0 + (topY + 2.6) / 2, backZ));
  const roofD = rows * STEP_D * 0.75;
  const roof = box(len + 1, 0.3, roofD, 0xf3f6fa, cx, y0 + topY + 4.2, backZ - dir * (roofD / 2 - 0.3), 'cast');
  roof.rotation.x = dir * 0.08;
  g.add(roof);
  g.add(box(len + 1, 0.5, 0.35, 0x2f62c8, cx, y0 + topY + 4.1, backZ - dir * (roofD - 0.3), 'none'));
  for (let x = x0; x <= x1 + 0.01; x += 12) g.add(box(0.3, topY + 4.2, 0.3, 0xdfe3ea, x, y0 + (topY + 4.2) / 2, backZ - dir * 0.2));
  return seats;
}

/** Centred text, shrunk to fit a width. */
export function fitText(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, maxW: number): void {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `${size}px ${SIGN_FONT}`;
  const w = c.measureText(s).width;
  if (w > maxW) c.font = `${Math.floor((size * maxW) / w)}px ${SIGN_FONT}`;
  c.fillText(s, x, y);
}

/**
 * Advertising boards along x (x0 to x1) at z: the cup's name and snowflakes, red, blue and white,
 * a strip that follows the ground under it (its foot a little in the snow all along), its face
 * towards +z (`face` 1) or −z (−1).
 */
export function boards(g: THREE.Group, x0: number, x1: number, z: number, cup: string, ground: GroundFn, face: 1 | -1, placer?: Placer): void {
  const tex = canvasTex('boardstrip:' + cup, 1024, 64, (c) => {
    const cols = ['#e8453c', '#2f62c8', '#ffffff', '#16325c'];
    for (let i = 0; i < 4; i++) {
      c.fillStyle = cols[i];
      c.fillRect(i * 256, 0, 256, 64);
      c.fillStyle = i === 2 ? '#2f62c8' : '#ffffff';
      fitText(c, i % 2 ? '❄ ❄ ❄' : cup, i * 256 + 128, 34, 38, 232);
    }
  }, [1, 1]);
  const n = Math.max(1, Math.ceil((x1 - x0) / 2));
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const H = 0.9, SINK = 0.12;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n;
    // the lowest snow round this point, so the strip between two points never lifts off it
    const y = Math.min(ground(x - 1.1, z), ground(x, z), ground(x + 1.1, z)) - SINK;
    // the top follows the snow at this point, so a steep slope never swallows the boards
    const top = Math.max(y + H + SINK, ground(x, z) + H);
    pos.push(x, y, z, x, top, z);
    const u = (face > 0 ? x - x0 : x1 - x) / 24;
    uv.push(u, 0, u, 1);
    placer?.rec('boards', y, top - y, [[x, z]], ground(x, z) - y + 0.05);
    if (i < n) {
      const b0 = i * 2, t0 = b0 + 1, b1 = b0 + 2, t1 = b0 + 3;
      if (face > 0) idx.push(b0, b1, t0, t0, b1, t1);
      else idx.push(b0, t0, b1, t0, t1, b1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  g.add(mesh(geo, new THREE.MeshLambertMaterial({ map: tex }), 'receive'));
}

/**
 * A kit prop stood on the ground: its feet (the bottom slice of the model as placed) on the
 * lowest snow under them, sunk `sink`; recorded for the ground check. Returns the foot's height.
 */
export function standProp(g: THREE.Group, placer: Placer, obj: THREE.Object3D, kind: string, sink = 0.05): number {
  obj.position.y = 0;
  obj.updateMatrixWorld(true);
  const f = footOfObject(obj);
  const pts = rectPts((f.x0 + f.x1) / 2, (f.z0 + f.z1) / 2, Math.max(0.05, f.x1 - f.x0), Math.max(0.05, f.z1 - f.z0), 0);
  const lo = placer.low(pts), hi = placer.high(pts);
  obj.position.y = lo - sink - f.y0;
  placer.rec(kind, lo - sink, f.h, pts, sink + hi - lo + 0.02);
  g.add(obj);
  return lo - sink;
}

/** A flat area in a terrain: inside the w × d rectangle (turned rot) the ground is at y, blended out over `edge` metres. */
export interface Pad { x: number; z: number; w: number; d: number; rot?: number; y: number; edge?: number }

/** A height function with flat pads cut into it (under stands, huts, a tent camp's terraces). */
export function padded(base: GroundFn, pads: Pad[]): GroundFn {
  return (x, z) => {
    let h = base(x, z);
    for (const p of pads) {
      const c = Math.cos(p.rot ?? 0), sn = Math.sin(p.rot ?? 0);
      const dx = x - p.x, dz = z - p.z;
      const lx = dx * c - dz * sn, lz = dx * sn + dz * c;
      const o = Math.hypot(Math.max(0, Math.abs(lx) - p.w / 2), Math.max(0, Math.abs(lz) - p.d / 2));
      const e = p.edge ?? 6;
      if (o >= e) continue;
      const k = 1 - o / e;
      h += (p.y - h) * k * k * (3 - 2 * k);
    }
    return h;
  };
}

/** Marks a mesh as the ground the dressing stands on (the ground check casts its rays at these). */
export function asGround<T extends THREE.Object3D>(m: T): T {
  m.userData.ground = true;
  return m;
}

// ------------------------------------------------------------------ light and sky

/** A venue's light: the sky's three bands, the fog, the sky and ground light, the sun. */
export interface Mood {
  top: number;
  mid: number;
  low: number;
  fog: number;
  near: number;
  far: number;
  hemiSky: number;
  hemiGround: number;
  hemi: number;
  sun: number;
  sunI: number;
  /** The sun's direction (towards it) and the pale disc's tint. */
  dir: [number, number, number];
  disc: number;
}

export const MOODS: Record<'day' | 'cold' | 'golden' | 'afternoon' | 'crisp', Mood> = {
  day: { top: 0x4a7fc4, mid: 0xa9cdee, low: 0xeaf3fb, fog: 0xd6e7f6, near: 70, far: 420, hemiSky: 0xeaf4ff, hemiGround: 0xaebfd6, hemi: 1.75, sun: 0xffffff, sunI: 2.3, dir: [-0.5, 1, 0.45], disc: 0xfff6d6 },
  cold: { top: 0x5f7ea8, mid: 0xb5c6da, low: 0xe3eaf2, fog: 0xd3dde8, near: 60, far: 360, hemiSky: 0xe2ecf8, hemiGround: 0x9fb0c6, hemi: 1.9, sun: 0xe8f0ff, sunI: 1.7, dir: [-0.3, 1, 0.6], disc: 0xf2f6ff },
  golden: { top: 0x5576b6, mid: 0xe9c2a4, low: 0xffe3c4, fog: 0xf2dcc6, near: 80, far: 470, hemiSky: 0xffeedc, hemiGround: 0xa898ae, hemi: 1.55, sun: 0xffd6a8, sunI: 2.4, dir: [0.55, 0.55, -0.6], disc: 0xffd9a0 },
  afternoon: { top: 0x3f78c6, mid: 0xb4d3f0, low: 0xf6efe6, fog: 0xe4e8ee, near: 70, far: 430, hemiSky: 0xf2f4ff, hemiGround: 0xb2b4c8, hemi: 1.7, sun: 0xfff2dc, sunI: 2.35, dir: [0.5, 0.9, 0.3], disc: 0xfff0d0 },
  // the biathlon's clear, crisp morning: a deep blue sky, a low sun from the east, long shadows
  crisp: { top: 0x2a64c4, mid: 0x9ccaf2, low: 0xfbe9de, fog: 0xe6eef8, near: 80, far: 470, hemiSky: 0xeef6ff, hemiGround: 0xa3b4cf, hemi: 1.65, sun: 0xfff0dc, sunI: 2.55, dir: [0.8, 0.55, 0.3], disc: 0xfff2d6 },
};

/** The sky dome (it follows the camera, so it is never near); `setSky` repaints it per mood. */
export function skyDome(scene: THREE.Scene): THREE.Mesh {
  const geo = new THREE.SphereGeometry(900, 28, 14);
  geo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(geo.getAttribute('position').count * 3), 3));
  const m = mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }), 'none');
  m.renderOrder = -10;
  // a pale low sun
  const sunTex = canvasTex('sun', 128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.18, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.45, 'rgba(255,255,255,0.25)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false, depthWrite: false, transparent: true }));
  sun.userData.ownMaterial = true;
  sun.scale.setScalar(260);
  sun.name = 'disc';
  m.add(sun);
  scene.add(m);
  return m;
}

/** Paints the sky dome and its sun for a mood. */
export function setSky(sky: THREE.Mesh, mood: Mood): void {
  const pos = sky.geometry.getAttribute('position') as THREE.BufferAttribute;
  const col = sky.geometry.getAttribute('color') as THREE.BufferAttribute;
  const top = new THREE.Color(mood.top), mid = new THREE.Color(mood.mid), low = new THREE.Color(mood.low), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i) / 900;
    if (h > 0.18) c.copy(mid).lerp(top, Math.min(1, (h - 0.18) / 0.6));
    else c.copy(low).lerp(mid, Math.max(0, h / 0.18));
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true;
  const disc = sky.getObjectByName('disc') as THREE.Sprite;
  const d = new THREE.Vector3(...mood.dir).normalize();
  // the disc sits low over the horizon in the sun's direction
  disc.position.set(d.x, Math.min(0.45, d.y * 0.55), d.z).normalize().multiplyScalar(820);
  (disc.material as THREE.SpriteMaterial).color.setHex(mood.disc);
}

export function snowTex(): THREE.Texture {
  return canvasTex('snow', 256, 256, (c) => {
    c.fillStyle = '#f2f6fb';
    c.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const r = Math.random();
      c.fillStyle = r < 0.45 ? 'rgba(170,190,220,0.13)' : r < 0.9 ? 'rgba(255,255,255,0.5)' : 'rgba(140,170,215,0.2)';
      c.fillRect(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 3, 1.5);
    }
  }, [1, 1]);
}

/** A snow material with its texture repeated every `tile` metres over w x d. */
export function snowMat(w: number, d: number, tile = 10, color = 0xffffff): THREE.MeshLambertMaterial {
  const t = snowTex().clone();
  t.needsUpdate = true;
  t.repeat.set(w / tile, d / tile);
  return new THREE.MeshLambertMaterial({ map: t, color });
}

/** The groomed corduroy of a piste or a ski trail: lines along the texture's u. */
export function corduroy(): THREE.Texture {
  return canvasTex('corduroy', 128, 128, (c) => {
    c.fillStyle = '#f4f8fd'; c.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 4) { c.fillStyle = 'rgba(150,178,218,0.2)'; c.fillRect(0, y, 128, 1.5); }
    for (let i = 0; i < 500; i++) { c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(Math.random() * 128, Math.random() * 128, 2, 1); }
  }, [1, 1]);
}

/** A ring of snowy peaks round a venue: one merged mesh, unfogged, hazy towards the mood's sky. */
export function mountains(g: THREE.Group, cx: number, cz: number, y: number, seed: number, mood: Mood, r0 = 520): void {
  const rnd = seeded(seed);
  const parts: THREE.BufferGeometry[] = [];
  const rock = new THREE.Color(0x8ea6c4), snow = new THREE.Color(0xf4f8ff), haze = new THREE.Color(mood.mid);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rnd() * 0.2;
    const r = r0 + rnd() * 160, h = 110 + rnd() * 150, w = 120 + rnd() * 110;
    const geo = new THREE.ConeGeometry(w, h, 7, 3);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const cols: number[] = [];
    const c = new THREE.Color();
    for (let k = 0; k < pos.count; k++) {
      const yy = pos.getY(k) / h + 0.5;
      if (yy < 0.98 && yy > 0.02) {
        pos.setX(k, pos.getX(k) * (0.85 + rnd() * 0.3));
        pos.setZ(k, pos.getZ(k) * (0.85 + rnd() * 0.3));
      }
      c.copy(yy > 0.55 ? snow : rock).lerp(haze, 0.35);
      c.toArray(cols, k * 3);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    geo.translate(cx + Math.cos(a) * r, y + h / 2 - 10, cz + Math.sin(a) * r);
    parts.push(geo.toNonIndexed());
    geo.dispose();
  }
  const merged = mergeAll(parts);
  g.add(mesh(merged, new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, flatShading: true }), 'none'));
}

function mergeAll(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let n = 0;
  for (const p of parts) n += p.getAttribute('position').count;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    pos.set(p.getAttribute('position').array as Float32Array, o * 3);
    col.set(p.getAttribute('color').array as Float32Array, o * 3);
    o += p.getAttribute('position').count;
    p.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  return geo;
}

/** Snowy trees (holiday kit) as instanced forests, each trunk a little into the ground under it. */
export function forest(g: THREE.Group, placer: Placer, at: Placement[]): void {
  for (const a of at) {
    const pts = ringPts(a.x, a.z, 0.11 * a.s);
    const lo = placer.low(pts);
    a.y = lo - 0.3;
    placer.rec('tree', a.y, 1.9 * a.s, pts, 0.32 + placer.high(pts) - lo);
  }
  const keys = ['treeA', 'treeB', 'treeC'];
  keys.forEach((k, i) => g.add(instanced(k, at.filter((_, j) => j % keys.length === i))));
}

/** A row of flags on their poles, each standing on the ground. */
export function flagRow(g: THREE.Group, placer: Placer, xs: number[], z: number, scale = 3.2, rot = Math.PI / 2): void {
  xs.forEach((x, i) => standProp(g, placer, prop(i % 2 ? 'flagGreen' : 'flagRed', scale, x, z, rot), 'flag', 0.1));
}

/** A frozen lake: a flat disc of blue-grey ice with a snowy bank, at height y. */
export function lake(g: THREE.Group, x: number, z: number, y: number, rx: number, rz: number): void {
  const ice = mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: 0xb9d5ea, roughness: 0.12, metalness: 0, map: canvasTex('lakeice', 256, 256, (c) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(120,160,205,0.35)';
    for (let i = 0; i < 40; i++) { c.lineWidth = 0.8 + Math.random() * 1.5; c.beginPath(); const x0 = Math.random() * 256, y0 = Math.random() * 256; c.moveTo(x0, y0); c.lineTo(x0 + (Math.random() - 0.5) * 140, y0 + (Math.random() - 0.5) * 140); c.stroke(); }
    for (let i = 0; i < 300; i++) { c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(Math.random() * 256, Math.random() * 256, 3, 2); }
  }) }), 'receive');
  ice.rotation.x = -Math.PI / 2;
  ice.scale.set(rx, rz, 1);
  ice.position.set(x, y + 0.05, z);
  g.add(asGround(ice));
  const bank = mesh(new THREE.RingGeometry(0.96, 1.08, 48), lambert(0xeef4fb), 'receive');
  bank.rotation.x = -Math.PI / 2;
  bank.scale.set(rx, rz, 1);
  bank.position.set(x, y + 0.08, z);
  g.add(bank);
}

/** A cup banner on a plane (start houses, finish arches): navy with the cup's name. */
export function bannerTex(key: string, cup: string, w: number, h: number, bg = '#16325c'): THREE.Texture {
  return canvasTex(key + ':' + cup, w, h, (c) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffd23f'; c.fillRect(0, h - 5, w, 5); c.fillRect(0, 0, w, 3);
    c.fillStyle = '#ffffff'; fitText(c, cup, w / 2, h / 2 + 2, Math.round(h * 0.6), w - 20);
  });
}

// ------------------------------------------------------------------ the rink

/** An oval outline offset `off` from the middle line, as points (counter-clockwise from above). */
function ovalShapePts(off: number, n = 48): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  const R = OVAL_R + off;
  // shapes live in x/y; y = -z so the shape lies flat after a −90° turn about x
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (i / n) * Math.PI;
    pts.push(new THREE.Vector2(OVAL_HALF + Math.cos(a) * R, -Math.sin(a) * R));
  }
  for (let i = 0; i <= n; i++) {
    const a = Math.PI / 2 + (i / n) * Math.PI;
    pts.push(new THREE.Vector2(-OVAL_HALF + Math.cos(a) * R, -Math.sin(a) * R));
  }
  return pts;
}

function flatShape(shape: THREE.Shape, mat: THREE.Material, y: number, shadows: 'receive' | 'none' = 'receive'): THREE.Mesh {
  const geo = new THREE.ShapeGeometry(shape, 12);
  geo.rotateX(-Math.PI / 2);
  const m = mesh(geo, mat, shadows);
  m.position.y = y;
  return m;
}

/** A ring strip between two offsets of the oval (lane lines, the ice track itself). */
function ovalRing(inner: number, outer: number, mat: THREE.Material, y: number): THREE.Mesh {
  const shape = new THREE.Shape(ovalShapePts(outer));
  shape.holes.push(new THREE.Path(ovalShapePts(inner).reverse()));
  return flatShape(shape, mat, y);
}

/** Ice: glossy, a little see-through over the mirror below it. */
export function iceMat(opacity = 0.5, color = 0xeaf5ff): THREE.MeshStandardMaterial {
  const scratch = canvasTex('ice', 256, 256, (c) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(150,180,215,0.22)';
    for (let i = 0; i < 90; i++) {
      c.lineWidth = 0.6 + Math.random();
      c.beginPath();
      const x = Math.random() * 256, y = Math.random() * 256, a = (Math.random() - 0.5) * 0.5;
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(a) * 80, y + Math.sin(a) * 80);
      c.stroke();
    }
  }, [1, 1]);
  const t = scratch.clone();
  t.needsUpdate = true;
  t.repeat.set(12, 12);
  return new THREE.MeshStandardMaterial({ color, map: t, roughness: 0.18, metalness: 0, transparent: true, opacity, depthWrite: false });
}

export interface Rink extends VenueBase {
  mirror: Reflector;
  /** The medal podium in the infield (its centre step's foot), facing the main stand. */
  podium: THREE.Group;
}

/** The podium: three steps of packed snow with ice-blue fronts and their numbers, 1 in the middle. */
function buildPodium(): THREE.Group {
  const p = new THREE.Group();
  const steps: [number, number, string][] = [[0, 1.0, '1'], [-2.1, 0.7, '2'], [2.1, 0.45, '3']];
  for (const [x, h, n] of steps) {
    p.add(box(2.1, h, 2.0, 0xf4f9ff, x, h / 2, 0));
    p.add(box(2.14, 0.08, 2.04, 0x2f62c8, x, h - 0.04, 0));
    const tex = canvasTex('podium-' + n, 128, 128, (c) => {
      c.fillStyle = '#2f62c8'; c.beginPath(); c.arc(64, 64, 58, 0, Math.PI * 2); c.fill();
      c.lineWidth = 8; c.strokeStyle = n === '1' ? '#ffc233' : '#ffffff'; c.stroke();
      c.fillStyle = '#ffffff'; c.font = 'bold 84px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, 64, 70);
    });
    const plate = mesh(new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true }), 'none');
    plate.position.set(x, h / 2, 1.01);
    p.add(plate);
  }
  // a dais of snow under it and an arch of ice blocks behind
  p.add(box(7.4, 0.12, 3.4, 0xe3eef9, 0, 0.06, 0));
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (i / 8);
    p.add(box(0.7, 0.7, 0.5, i % 2 ? 0xbfe6ff : 0x8fd0f6, -Math.cos(a) * 3.6, 0.35 + Math.sin(a) * 3.4, -1.4));
  }
  batchBoxes(p);
  return p;
}

function buildRink(cup: string): Rink {
  const g = new THREE.Group();
  const crowds: Crowd[] = [];
  const rnd = seeded(5);
  // the mirror under everything icy (the rink's bounding box)
  const mirror = new Reflector(new THREE.PlaneGeometry(2 * (OVAL_HALF + OVAL_R + 6), 2 * (OVAL_R + 6)), {
    textureWidth: 768, textureHeight: 384, color: 0x9fb4cc, multisample: 0, clipBias: 0.003,
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = -0.02;
  g.add(mirror);
  const ice = iceMat(0.58);
  g.add(ovalRing(-4.8, 4.8, ice, 0.004));
  // the lane lines and the edges
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false });
  for (const off of [-4.3, 0, 4.3]) g.add(ovalRing(off - 0.06, off + 0.06, white, 0.012));
  const blue = new THREE.MeshBasicMaterial({ color: 0x2f62c8, transparent: true, opacity: 0.75, depthWrite: false });
  for (const off of [-4.75, 4.65]) g.add(ovalRing(off, off + 0.1, blue, 0.011));
  // the start and finish lines across the home straight
  const startTex = canvasTex('startline', 32, 256, (c) => { c.fillStyle = '#e8453c'; c.fillRect(0, 0, 32, 256); });
  const finishTex = canvasTex('finishline', 64, 256, (c) => {
    for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? '#16325c' : '#ffffff'; c.fillRect(j * 16, i * 16, 16, 16); }
  });
  for (const [x, tex, w] of [[START_LINE_X, startTex, 0.25], [FINISH_X, finishTex, 0.5]] as const) {
    const m = mesh(new THREE.PlaneGeometry(w, 8.6), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95, depthWrite: false }), 'none');
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.014, OVAL_R);
    g.add(m);
  }
  // lane blocks round the bends (inner edge)
  const blocks: Placement[] = [];
  for (let s = 100; s < 400; s += 6) {
    if (!((s > 100 && s < 191) || (s > 301 && s < 392))) continue;
    const p = ovalAt(s, -4.55);
    blocks.push({ x: p.x, z: p.z, s: 1, r: -p.a });
  }
  const blockMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 0.18, 0.18), lambert(0xf08a24), blocks.length);
  blockMesh.userData.ownMaterial = true;
  const mm = new THREE.Matrix4();
  blocks.forEach((b, i) => blockMesh.setMatrixAt(i, mm.makeRotationY(b.r ?? 0).setPosition(b.x, 0.09, b.z)));
  g.add(blockMesh);
  // the infield: snow inside the oval; outside the rink: snow with the oval cut out (the ground
  // every prop stands on: flat, just over the ice)
  const SNOW_Y = 0.006;
  g.add(asGround(flatShape(new THREE.Shape(ovalShapePts(-4.8)), snowMat(200, 60, 8, 0xf6f9fd), SNOW_Y)));
  const outside = new THREE.Shape([new THREE.Vector2(-260, 200), new THREE.Vector2(-260, -200), new THREE.Vector2(260, -200), new THREE.Vector2(260, 200)]);
  outside.holes.push(new THREE.Path(ovalShapePts(4.8).reverse()));
  g.add(asGround(flatShape(outside, snowMat(520, 400, 10), SNOW_Y)));
  const placer = new Placer(() => SNOW_Y);
  // padded barriers round the outside of the bends, boards along the straights
  const pads: Placement[] = [];
  for (let s = 100; s < 400; s += 2.2) {
    if (!((s > 98 && s < 193) || (s > 300 && s < 395))) continue;
    const p = ovalAt(s, 5.6);
    pads.push({ x: p.x, z: p.z, s: 1, r: -p.a });
  }
  const padMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(2.3, 0.9, 0.6), lambert(0x3fb6e8), pads.length);
  padMesh.userData.ownMaterial = true;
  const pc = new THREE.Color();
  pads.forEach((b, i) => {
    padMesh.setMatrixAt(i, mm.makeRotationY(b.r ?? 0).setPosition(b.x, 0.45, b.z));
    padMesh.setColorAt(i, pc.setHex(i % 2 ? 0x3fb6e8 : 0xffffff));
  });
  padMesh.castShadow = true;
  g.add(padMesh);
  for (const z of [OVAL_R + 5.4, -OVAL_R - 5.4]) boards(g, -OVAL_HALF, OVAL_HALF, z, cup, placer.ground, z > 0 ? -1 : 1, placer);
  // the stands: behind the home straight (seen from the infield) and the back straight
  const near = stand(g, -50, 50, OVAL_R + 9, 8, 1, 0, 0.74, placer);
  crowds.push(new Crowd(g, near, Math.PI));
  const far = stand(g, -40, 40, -OVAL_R - 9, 7, -1, 0, 0.74, placer);
  crowds.push(new Crowd(g, far, 0));
  // light posts, flags and banner towers
  for (const x of [-OVAL_HALF - 20, OVAL_HALF + 20]) for (const z of [-38, 38]) standProp(g, placer, prop('light', 14, x, z, z > 0 ? Math.PI : 0), 'light', 0.1);
  // the flags on their poles along the front of the main stand (between the boards and its wall)
  flagRow(g, placer, [-45, -30, -15, 0, 15, 30, 45], OVAL_R + 7.6, 3.2, Math.PI / 2);
  for (const x of [FINISH_X - 1.2, FINISH_X + 1.2]) standProp(g, placer, prop(x < FINISH_X ? 'towerRed' : 'towerGreen', 4, x, OVAL_R + 6.6, 0), 'tower', 0.05);
  // the dressing (one mesh): a standing crowd's benches and lanterns round the bends, two small
  // villages of log cabins beyond the bends, rocks, snow piles, a sled, a snowman and reindeer
  const b = new Bake(placer);
  for (const side of [-1, 1]) {
    for (let s = 0; s < 9; s++) {
      const a = -Math.PI / 2 + (s / 8) * Math.PI;
      const r = OVAL_R + 9.5;
      const x = side * (OVAL_HALF + Math.cos(a) * r), z = Math.sin(a) * r * side;
      b.put('bench', x, z, Math.atan2(x - side * OVAL_HALF, z) + Math.PI, 1.7);
      if (s % 2 === 0) b.put('lamp', x + Math.cos(a) * 1.8 * side, z + Math.sin(a) * 1.8 * side, 0, 2.2);
    }
    // a village beyond each bend
    for (let k = 0; k < 4; k++) {
      const cx = side * (122 + (k % 2) * 16 + rnd() * 4), cz = -36 + k * 24 + rnd() * 5;
      cabin(b, cx, cz, side > 0 ? -Math.PI / 2 : Math.PI / 2, 3.1, k % 2 ? 2 : 3, 1, 11 + k * 7 + side);
      b.put('pileS', cx + side * 6, cz + 5, rnd() * 6, 4);
      b.put('cfence', cx - side * 8, cz - 4, Math.PI / 2, 3);
      b.put('cfence', cx - side * 8, cz - 0.7, Math.PI / 2, 3);
    }
    rockPile(b, side * 104, -48, 2.4, 31 + side);
    rockPile(b, side * 108, 50, 2.8, 47 + side, true);
    b.put('sledL', side * 112, 14, side, 2.4);
    b.put('deer', side * 132, 56, side * 0.6, 2.6);
  }
  b.put('snowmanH', -OVAL_HALF - 40, 14, 1.2, 2.4);
  b.put('snowmanH', OVAL_HALF + 38, -16, -1.6, 2.2);
  // snowy pines of the Mini Forest among the holiday trees behind the villages
  for (let i = 0; i < 46; i++) {
    const a = rnd() * Math.PI * 2, r = 150 + rnd() * 70;
    pine(b, Math.cos(a) * r * 1.25, Math.sin(a) * r * 0.85, 6 + rnd() * 4, i);
  }
  b.build(g);
  // trees round the venue (clear of the stands)
  const trees: Placement[] = [];
  for (let i = 0; i < 90; i++) {
    const a = rnd() * Math.PI * 2, r = 135 + rnd() * 90;
    const x = Math.cos(a) * r * 1.3, z = Math.sin(a) * r * 0.9;
    trees.push({ x, z, s: 7 + rnd() * 5, r: rnd() * 6 });
  }
  for (let i = 0; i < 24; i++) {
    const side = i % 2 ? 1 : -1;
    trees.push({ x: side * (OVAL_HALF + OVAL_R + 48 + rnd() * 30), z: (rnd() - 0.5) * 90, s: 6 + rnd() * 4, r: rnd() * 6 });
  }
  forest(g, placer, trees);
  mountains(g, 0, 0, 0, 7, MOODS.day);
  const podium = buildPodium();
  podium.position.set(34, 0, 9);
  placer.rec('podium', 0, 1.2, rectPts(34, 9, 7.4, 3.4, 0), 0.02);
  g.add(podium);
  batchBoxes(g);
  return { group: g, crowds, mirror, podium, mood: MOODS.day, placer, name: 'rink' };
}

// ------------------------------------------------------------------ the ski jumps

/** What every venue has: its group, its crowds, its light and the record of its dressing. */
export interface VenueBase {
  group: THREE.Group;
  crowds: Crowd[];
  mood: Mood;
  /** The ground the dressing stands on and every placement on it (the ground check reads these). */
  placer: Placer;
  name: string;
}

export interface Jump extends VenueBase {
  hill: Hill;
  /** Height of the lip above the outrun (venue y of physics y = 0). */
  lipY: number;
  /** The judges' tower's window (where the style marks come from). */
  judges: THREE.Vector3;
  /** The wind flag on the knoll (it turns and streams with the gusts). */
  windsock: THREE.Group;
}

/** Venue coordinates of a ski jump physics point (x forward, y up from the lip; z across). */
export function jumpPoint(j: Jump, x: number, y: number, z = 0): THREE.Vector3 {
  return new THREE.Vector3(x, y + j.lipY, z);
}

/**
 * A ski-jump hill. Hill 0 (K 90) sits in a pine valley in the morning with a small village beside
 * the outrun; hill 1 (K 120) towers over a frozen lake in the golden afternoon, a forest village
 * of cabins on the shore and a tent camp of fans on terraces cut into the slope beside the hill.
 * The stands at the outrun and the tents stand on flat pads cut into the terrain; everything else
 * stands on the terrain mesh as drawn (`GridGround`).
 */
function buildJump(cup: string, i: number): Jump {
  const hill = HILLS[i];
  const big = i === 1;
  const mood = big ? MOODS.golden : MOODS.day;
  const rnd = seeded(41 + i * 13);
  const g = new THREE.Group();
  const crowds: Crowd[] = [];
  const END = hill.end;
  const lipY = -hill.y(END);
  const W = big ? 38 : 34;
  const top = hill.inrunAt(0);
  const inrunY = (x: number): number => {
    let d = 0;
    while (d < hill.lip && hill.inrunAt(d).x < x) d += 0.5;
    return hill.inrunAt(d).y;
  };
  const terrainY = (x: number, z: number): number => {
    const az = Math.abs(z);
    const bowl = az < W / 2 ? Math.pow(az / (W / 2), 3) * 1.6 : 1.6 + (az - W / 2) * (big ? 0.2 : 0.16);
    if (x <= 0) return Math.min(inrunY(Math.max(x, top.x)) - 3.2, hill.y(0)) + lipY + bowl * 0.6 + Math.max(0, top.x - x) * 0.4;
    return hill.y(Math.min(x, END)) + lipY + bowl;
  };
  // the outrun's ground beyond the hill: flat, then (hill 1) down to the lake's shore
  const LAKE_X = END + 150;
  const flatY = (x: number, z: number): number => {
    const az = Math.abs(z);
    const side = az > W / 2 + 30 ? (az - W / 2 - 30) * 0.12 : 0;
    if (!big) return side;
    return side - Math.max(0, Math.min(1, (x - END - 70) / 50)) * 4;
  };
  const natural = (x: number, z: number): number => (x <= END ? terrainY(x, z) : flatY(x, z) + (terrainY(END, z) - flatY(END, z)) * Math.max(0, 1 - (x - END) / 30));
  // flat pads: under the two outrun stands, and (hill 1) a terrace for every tent of the fans' camp
  const pads: Pad[] = [];
  for (const sd of [-1, 1]) pads.push({ x: END + 32, z: sd * (W / 2 + 7.2), w: 52, d: 10, y: 0, edge: 7 });
  const tents: { x: number; z: number; flag: boolean }[] = [];
  if (big) {
    for (let k = 0; k < 7; k++) {
      const tx = 30 + k * 12 + rnd() * 4, tz = W / 2 + 14 + rnd() * 10;
      tents.push({ x: tx, z: tz, flag: k % 2 === 1 });
      pads.push({ x: tx + 1.2, z: tz + 0.8, w: 7, d: 6, y: natural(tx + 1.2, tz + 0.8), edge: 3.5 });
    }
  }
  const yAt = padded(natural, pads);
  const xs: number[] = [];
  for (let x = top.x - 50; x <= END + 360; x += x < -2 ? 4 : x < 30 ? 1 : x < END + 70 ? 2.5 : 8) xs.push(x);
  const zs: number[] = [];
  for (let z = -150; z <= 150.01; z += Math.abs(z) >= 50 ? 10 : 2) zs.push(z);
  const geo = new THREE.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let k = 0; k < pos.count; k++) {
    const col = k % xs.length, row = Math.floor(k / xs.length);
    const x = xs[col], z = zs[row];
    pos.setXYZ(k, x, yAt(x, z), z);
    uv.setXY(k, (x < 0 ? x : hill.s(Math.min(x, END)) + Math.max(0, x - END)) / 10, z / 10);
  }
  geo.computeVertexNormals();
  const hillTex = snowTex().clone();
  hillTex.needsUpdate = true;
  hillTex.wrapS = hillTex.wrapT = THREE.RepeatWrapping;
  g.add(asGround(mesh(geo, new THREE.MeshLambertMaterial({ map: hillTex, side: THREE.DoubleSide }), 'receive')));
  // every prop stands on this mesh as it is drawn
  const ground = GridGround.fromGeometry(geo, xs.length, zs.length);
  const placer = new Placer(ground.y);
  // distance lines across the hill every 10 m, the K-point red, the hill size green
  const lo = Math.round(hill.K * 0.55 / 10) * 10;
  const postMat = lambert(0xdfe7f2);
  for (let d = lo; d <= hill.HS + 6; d += 1) {
    const k = d === hill.K, hs = d === hill.HS;
    if (d % 10 && !k && !hs) continue;
    const x = hill.xAt(d);
    const a = Math.atan2(hill.y(x + 0.5) - hill.y(x - 0.5), 1);
    const ln = mesh(new THREE.PlaneGeometry(k || hs ? 0.4 : 0.16, W - 4), new THREE.MeshBasicMaterial({ color: k ? 0xe8453c : hs ? 0x2f9a6a : 0x6f8fc0, transparent: true, opacity: 0.85, depthWrite: false }), 'none');
    ln.rotation.x = -Math.PI / 2;
    const holder = new THREE.Group();
    holder.add(ln);
    holder.rotation.z = a;
    holder.position.set(x, hill.y(x) + lipY + 0.06, 0);
    g.add(holder);
    const tex = canvasTex('dist' + d, 128, 64, (c) => {
      c.fillStyle = k ? '#e8453c' : hs ? '#2f9a6a' : '#16325c';
      c.fillRect(0, 0, 128, 64);
      c.fillStyle = '#ffffff';
      fitText(c, k ? `K ${d}` : hs ? `HS ${d}` : String(d), 64, 34, 40, 118);
    });
    for (const sd of [-1, 1]) {
      // the distance board on two posts just outside the fence
      const z = sd * (W / 2 + 0.4);
      const foot = Math.min(placer.post('signPost', x - 0.95, z, 0.06, 2.4, 0.08), placer.post('signPost', x + 0.95, z, 0.06, 2.4, 0.08));
      const bottom = Math.max(ground.y(x - 0.95, z), ground.y(x + 0.95, z)) + 1.45;
      const b = mesh(new THREE.PlaneGeometry(2.4, 1.2), new THREE.MeshLambertMaterial({ map: tex }), 'none');
      b.position.set(x, bottom + 0.6, z);
      b.rotation.y = sd > 0 ? Math.PI : 0;
      g.add(b);
      for (const px of [x - 0.95, x + 0.95]) {
        const ph = bottom + 0.3 - foot;
        const post = mesh(new THREE.BoxGeometry(0.1, ph, 0.1), postMat, 'cast');
        post.position.set(px, foot + ph / 2, z + sd * 0.06);
        g.add(post);
      }
    }
  }
  // fences along both sides of the hill: each 2 m piece leans with the slope under it
  const fence: Placement[] = [];
  for (let x = 2; x < END + 60; x += 2) {
    for (const sd of [-1, 1]) {
      const z = sd * (W / 2 + 0.2);
      const y0 = ground.y(x - 1, z), y1 = ground.y(x + 1, z), yc = ground.y(x, z);
      const tilt = Math.atan2(y1 - y0, 2);
      const y = Math.min(yc, (y0 + y1) / 2) - 0.06;
      fence.push({ x, y, z, s: 2, r: 0, tilt });
      // the bottom edge: at the piece's middle and near both ends
      for (const lx of [-0.95, 0, 0.95]) placer.rec('fence', y + lx * Math.sin(tilt), 1, [[x + lx * Math.cos(tilt), z]], 0.3);
    }
  }
  g.add(instanced('fence', fence, false));
  // ---- the in-run on its tower, the table and the start gate
  const deckMat = lambert(big ? 0xd9dfe8 : 0xdfe7f2);
  const railMat = lambert(big ? 0xe8453c : 0x2f62c8);
  const trackMat = lambert(0x8fbbe6);
  const ramp = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const len = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
    const mid = (k: number) => [(a.x + b.x) / 2, (a.y + b.y) / 2 + lipY + k] as const;
    const deck = mesh(new THREE.BoxGeometry(len + 0.3, 0.5, 3.4), deckMat, 'both');
    deck.position.set(...mid(-0.25), 0);
    deck.rotation.z = ang;
    g.add(deck);
    // the icy tracks (the skis run in them, a darker blue so the skis show) and the side rails
    for (const z of [-0.18, 0.18]) {
      const tr = mesh(new THREE.BoxGeometry(len, 0.02, 0.16), trackMat, 'receive');
      tr.position.set(...mid(0.005), z);
      tr.rotation.z = ang;
      g.add(tr);
    }
    // low side walls, so the camera beside the in-run sees the skis over them
    for (const z of [-1.75, 1.75]) {
      const rail = mesh(new THREE.BoxGeometry(len, 0.3, 0.14), railMat, 'cast');
      rail.position.set(...mid(0.12), z);
      rail.rotation.z = ang;
      g.add(rail);
    }
  };
  // the in-run in short pieces so the curve into the table is smooth
  let prev = hill.inrunAt(0);
  for (const d of [hill.spec.inrunLen - 14, hill.spec.inrunLen - 8, hill.spec.inrunLen - 4, hill.spec.inrunLen, hill.lip]) {
    const p = hill.inrunAt(d);
    ramp(prev, p);
    prev = p;
  }
  // the in-run's pillars (and two under the deck by the start house), each from the snow up
  const pillarAt = (px: number, topY: number) => {
    for (const z of [-1.4, 1.4]) {
      const foot = placer.post('pillar', px, z, 0.32, 1, 0.15);
      const h = topY - foot;
      if (h > 0.35) g.add(box(0.45, h, 0.45, 0x8ea6c4, px, foot + h / 2, z, 'cast'));
    }
  };
  for (let d = 4; d < hill.lip - 2; d += 8) {
    const p = hill.inrunAt(d);
    pillarAt(p.x, p.y + lipY - 0.5);
  }
  for (const dx of [-1, -5, -8.5]) pillarAt(top.x + dx, top.y + lipY - 0.5);
  // the start house at the top, the cup's banner over the gate
  const houseFoot = placer.block('startHouse', top.x - 11, 0, 5, 5, 0, 4, 0.2);
  const houseH = top.y + lipY + 3.5 - houseFoot;
  g.add(box(5, houseH, 5, big ? 0xe8453c : 0x2f62c8, top.x - 11, houseFoot + houseH / 2, 0, 'cast'));
  g.add(box(5.6, 0.6, 5.6, 0xf3f6fa, top.x - 11, top.y + lipY + 3.8, 0, 'cast'));
  g.add(box(9, 0.5, 3.4, 0xdfe7f2, top.x - 4.5, top.y + lipY - 0.25, 0, 'both'));
  const gateBanner = mesh(new THREE.PlaneGeometry(4.6, 0.8), new THREE.MeshLambertMaterial({ map: bannerTex('jumpgate', cup, 384, 64), side: THREE.DoubleSide }), 'none');
  gateBanner.position.set(top.x + 2, top.y + lipY + 3.1, 0);
  gateBanner.rotation.y = Math.PI / 2;
  g.add(gateBanner);
  for (const z of [-1.9, 1.9]) g.add(box(0.2, 3.4, 0.2, 0xf3f6fa, top.x + 2, top.y + lipY + 1.5, z, 'cast'));
  // the judges' tower beside the landing hill, its windows facing the hill; its walls reach the
  // snow all round
  const jx = hill.xAt(hill.K) - 6, jz = -W / 2 - 9;
  const jy = yAt(jx, jz);
  const jFoot = placer.block('judgesTower', jx, jz, 4, 6, 0, 10, 0.2);
  g.add(box(4, jy + 10 - jFoot, 6, 0xdfe7f2, jx, (jFoot + jy + 10) / 2, jz, 'cast'));
  g.add(box(4.4, 2.2, 6.4, 0x16325c, jx, jy + 9.5, jz, 'cast'));
  g.add(box(0.1, 1.2, 5.4, 0x8fd0f6, jx + 2.25, jy + 9.6, jz, 'none'));
  const judges = new THREE.Vector3(jx, jy + 9.6, jz);
  // the wind flag on a mast at the knoll (the event turns it)
  const windsock = new THREE.Group();
  const wx = hill.xAt(hill.K * 0.45), wz = W / 2 + 3;
  windsock.position.set(wx, placer.post('mast', wx, wz, 0.06, 6, 0.1), wz);
  const mast = mesh(new THREE.CylinderGeometry(0.06, 0.06, 6, 6), lambert(0xf3f6fa), 'cast');
  mast.position.y = 3;
  windsock.add(mast);
  const sockGeo = new THREE.ConeGeometry(0.4, 2.2, 10, 1, true);
  sockGeo.rotateZ(Math.PI / 2);
  sockGeo.translate(1.1, 0, 0);
  const sock = mesh(sockGeo, new THREE.MeshLambertMaterial({ map: canvasTex('windsock', 64, 16, (c) => { for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#ffffff' : '#f08a24'; c.fillRect(k * 16, 0, 16, 16); } }), side: THREE.DoubleSide }), 'cast');
  sock.name = 'sock';
  sock.position.y = 5.8;
  windsock.add(sock);
  g.add(windsock);
  // ---- the outrun: stands either side (on their pads), boards, flags, towers
  const left = stand(g, END + 8, END + 56, -W / 2 - 3, 7, -1, 0, 0.74, placer);
  crowds.push(new Crowd(g, left, 0));
  const right = stand(g, END + 8, END + 56, W / 2 + 3, 7, 1, 0, 0.74, placer);
  crowds.push(new Crowd(g, right, Math.PI));
  boards(g, END - 20, END + 60, -W / 2 + 0.2, cup, ground.y, 1, placer);
  boards(g, END - 20, END + 60, W / 2 - 0.2, cup, ground.y, -1, placer);
  // flags in front of both stands, between the fence and the front wall
  for (const sd of [-1, 1]) flagRow(g, placer, [END + 14, END + 26, END + 38, END + 50], sd * (W / 2 + 1.6), 3.2, 0);
  standProp(g, placer, prop('towerRed', 5, END + 4, -W / 2 + 2, 0), 'tower');
  standProp(g, placer, prop('towerGreen', 5, END + 4, W / 2 - 2, 0), 'tower');
  // ---- the dressing: one merged mesh
  const b = new Bake(placer);
  // spectators' benches and lanterns along the outrun's fence, a fans' area at the hill's foot
  benchRow(b, END - 26, W / 2 + 4, 0, 6, 4.5);
  benchRow(b, END - 26, -W / 2 - 4, 0, 6, 4.5);
  if (!big) {
    // the pine valley's village beyond the outrun, on the right
    for (let k = 0; k < 6; k++) {
      const cx = END + 80 + (k % 3) * 22 + rnd() * 5, cz = 44 + Math.floor(k / 3) * 26 + rnd() * 6;
      cabin(b, cx, cz, Math.PI + (rnd() - 0.5) * 0.3, 3.1, k % 2 ? 2 : 3, 1, 101 + k);
      b.put('lamp', cx - 6, cz - 5, 0, 2.4);
    }
    b.put('snowmanH', END + 66, -10, -1.6, 2.6);
    b.put('deer', END + 92, -60, 0.8, 2.8);
    b.put('sledL', END + 70, 16, 0.6, 2.4);
  } else {
    // the lake shore village, the fans' tent camp on its terraces beside the hill, a jetty
    for (let k = 0; k < 9; k++) {
      const cx = END + 75 + (k % 3) * 20 + rnd() * 6, side = k < 5 ? 1 : -1;
      const cz = side * (68 + Math.floor((k % 5) / 3) * 24 + rnd() * 8);
      cabin(b, cx, cz, side > 0 ? Math.PI : 0, 3.2, 2 + (k % 2), 1 + (k % 3 === 0 ? 1 : 0), 201 + k);
      b.put('lampHang', cx + 5, cz - side * 4, 0, 2.6);
    }
    for (const tn of tents) {
      b.put('fTent', tn.x, tn.z, rnd() * 6, 3.2, { snow: 0.55, cool: 0.3 });
      if (tn.flag) b.put('fFlag', tn.x + 3, tn.z + 2, rnd() * 6, 3, { cool: 0.2 });
    }
    b.put('fBridge', LAKE_X - 28, 30, Math.PI / 2, 4, { snow: 0.6, cool: 0.4 });
    b.put('snowmanH', END + 60, -14, -1.4, 2.6);
    b.put('deer', LAKE_X - 50, -40, 2.2, 3);
  }
  // rocks on the hillside and snowy pines on both sides of the hill
  for (let k = 0; k < 10; k++) {
    const x = -20 + rnd() * (END + 40), sd = rnd() < 0.5 ? -1 : 1, z = sd * (W / 2 + 8 + rnd() * 20);
    rockPile(b, x, z, 1.6 + rnd() * 1.2, 300 + k * 7 + i, k % 2 === 0);
  }
  for (let k = 0; k < 70; k++) {
    const x = top.x - 30 + rnd() * (END + 140 - top.x), sd = rnd() < 0.5 ? -1 : 1;
    const z = sd * (W / 2 + 10 + rnd() * 80);
    if (x > END && Math.abs(z) < W / 2 + 70) continue;
    pine(b, x, z, 5 + rnd() * 3, k);
  }
  b.build(g);
  // holiday-kit forests beside the hill
  const trees: Placement[] = [];
  for (let k = 0; k < 190; k++) {
    const x = top.x - 30 + rnd() * (END + 150 - top.x), sd = rnd() < 0.5 ? -1 : 1;
    const z = sd * (W / 2 + 6 + rnd() * 90);
    if (x > END + 4 && Math.abs(z) < W / 2 + (big ? 80 : 30)) continue;
    if (big && x > LAKE_X - 40 && Math.abs(z) < 70) continue;
    if (big && tents.some((tn) => Math.abs(tn.x - x) < 7 && Math.abs(tn.z - z) < 7)) continue;
    trees.push({ x, z, s: 7 + rnd() * 5, r: rnd() * 6 });
  }
  forest(g, placer, trees);
  if (big) lake(g, LAKE_X + 60, 0, flatY(LAKE_X, 0), 92, 62);
  mountains(g, 60, 0, big ? -10 : 0, 11 + i * 17, mood);
  batchBoxes(g);
  return { group: g, crowds, mood, hill, lipY, judges, windsock, placer, name: big ? 'jumpK120' : 'jumpK90' };
}

// ------------------------------------------------------------------ the bobsleigh chutes

export interface Chute extends VenueBase {
  track: Track;
  /** The glowing guide line along the chute. */
  line: THREE.Mesh;
}

/** The chute's cross-section height at u (−1..1 across, + left): a U, the lip at |u| = limit. */
export const chuteProfile = (u: number): number => 0.62 * u * u;

/** Left (+ u) direction of the chute at heading a. */
const leftOf = (a: number): THREE.Vector3 => new THREE.Vector3(Math.sin(a), 0, -Math.cos(a));

/** A point on a chute's ice at s and u, lifted `h` off it. */
export function chutePoint(tr: Track, s: number, u: number, h = 0): THREE.Vector3 {
  const p = tr.at(s);
  const l = leftOf(p.a);
  return new THREE.Vector3(p.x + l.x * u * CHUTE_HALF, p.y + chuteProfile(u) + h, p.z + l.z * u * CHUTE_HALF);
}

/**
 * A chute: the ice channel (shaded across its U), its shell, a coping blue on the left and red on
 * the right, the guide line, the terrain under it, the start house, the finish line and its towers,
 * the run-out's stands. Chute 0 runs through the pines in the afternoon; chute 1 runs down the side
 * of a frozen lake under a cold sky, past a village on the shore.
 */
function buildChute(cup: string, i: number): Chute {
  const tr = TRACKS[i];
  const mood = i ? MOODS.cold : MOODS.afternoon;
  const rnd = seeded(61 + i * 29);
  const g = new THREE.Group();
  const crowds: Crowd[] = [];
  const P = tr.pts, N = P.length;
  const U = 11;
  const inner: number[] = [], outer: number[] = [], uvs: number[] = [], cols: number[] = [];
  const floorC = new THREE.Color(0xffffff), wallC = new THREE.Color(i ? 0x7fa6d6 : 0x8fb6e0), tmpC = new THREE.Color();
  for (let k = 0; k < N; k++) {
    const p = P[k];
    const lim = tr.wallLimit(k);
    const l = leftOf(p.a);
    for (let j = 0; j <= U; j++) {
      const t = j / U * 2 - 1;
      const u = t < 0 ? t * lim.right : t * lim.left;
      const y = p.y + chuteProfile(u);
      inner.push(p.x + l.x * u * CHUTE_HALF, y, p.z + l.z * u * CHUTE_HALF);
      uvs.push(j / U, k / 6);
      tmpC.copy(floorC).lerp(wallC, Math.min(1, Math.pow(Math.abs(u), 1.5) * 0.62));
      cols.push(tmpC.r, tmpC.g, tmpC.b);
      const ou = u * 1.12;
      outer.push(p.x + l.x * ou * CHUTE_HALF, y + 0.18 * Math.abs(t) - (Math.abs(t) < 0.999 ? 0.35 : 0), p.z + l.z * ou * CHUTE_HALF);
    }
  }
  const idx: number[] = [];
  for (let k = 0; k < N - 1; k++) {
    for (let j = 0; j < U; j++) {
      const a = k * (U + 1) + j, b = a + 1, c = a + U + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const mk = (verts: number[]) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  };
  const iceTex = canvasTex('chuteice', 64, 256, (c) => {
    const gr = c.createLinearGradient(0, 0, 64, 0);
    gr.addColorStop(0, '#d7e9fb'); gr.addColorStop(0.5, '#f4f9ff'); gr.addColorStop(1, '#d7e9fb');
    c.fillStyle = gr;
    c.fillRect(0, 0, 64, 256);
    c.strokeStyle = 'rgba(120,160,210,0.25)';
    for (let k = 0; k < 20; k++) { c.beginPath(); const x = Math.random() * 64; c.moveTo(x, 0); c.lineTo(x + (Math.random() - 0.5) * 6, 256); c.stroke(); }
    // speed marks: a faint band every tile, so the ice visibly rushes past
    c.fillStyle = 'rgba(90,140,205,0.22)';
    c.fillRect(0, 120, 64, 10);
  }, [1, 1]);
  const iceGeo = mk(inner);
  iceGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.add(mesh(iceGeo, new THREE.MeshStandardMaterial({ map: iceTex, vertexColors: true, roughness: 0.15, metalness: 0, side: THREE.DoubleSide }), 'receive'));
  g.add(mesh(mk(outer), new THREE.MeshLambertMaterial({ color: 0xdbe6f2, side: THREE.DoubleSide }), 'both'));
  // the coping along both wall tops
  const COPE: [number, number][] = [[0, 0], [0.01, 0.3], [0.1, 0.32], [0.12, 0.18]];
  for (const side of [1, -1]) {
    const pts: number[] = [];
    for (let k = 0; k < N; k++) {
      const p = P[k], lim = tr.wallLimit(k), l = leftOf(p.a);
      const u = side > 0 ? lim.left : -lim.right;
      const y = p.y + chuteProfile(u);
      for (const [du, dy] of COPE) {
        const w = u * (1 + du);
        pts.push(p.x + l.x * w * CHUTE_HALF, y + dy, p.z + l.z * w * CHUTE_HALF);
      }
    }
    const K = COPE.length, lidx: number[] = [];
    for (let k = 0; k < N - 1; k++) {
      for (let q = 0; q < K - 1; q++) {
        const a = k * K + q, b = a + 1, c = a + K, d = c + 1;
        lidx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    geo.setIndex(lidx);
    geo.computeVertexNormals();
    g.add(mesh(geo, new THREE.MeshLambertMaterial({ color: side > 0 ? 0x2f62c8 : 0xe8453c, side: THREE.DoubleSide }), 'cast'));
  }
  // the guide line along the best line (none in the run-out)
  const lp: number[] = [], luv: number[] = [];
  for (let s = PUSH_ZONE; s <= tr.len; s++) {
    const u = tr.line(s);
    for (const du of [-0.09, 0.09]) {
      const q = chutePoint(tr, s, u + du, 0.03);
      lp.push(q.x, q.y, q.z);
      luv.push(du < 0 ? 0 : 1, s / 4);
    }
  }
  const lidx: number[] = [];
  for (let k = 0; k < lp.length / 6 - 1; k++) { const a = k * 2; lidx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const lgeo = new THREE.BufferGeometry();
  lgeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  lgeo.setAttribute('uv', new THREE.Float32BufferAttribute(luv, 2));
  lgeo.setIndex(lidx);
  const dash = canvasTex('dash', 16, 64, (c) => { c.fillStyle = 'rgba(80,220,255,0.95)'; c.fillRect(0, 0, 16, 40); c.fillStyle = 'rgba(80,220,255,0.25)'; c.fillRect(0, 40, 16, 24); }, [1, 1]);
  const line = mesh(lgeo, new THREE.MeshBasicMaterial({ map: dash, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }), 'none');
  line.renderOrder = 3;
  g.add(line);
  // the finish line across the ice: a chequered strip
  const fpts: number[] = [], fuv: number[] = [], fidx: number[] = [];
  for (let j = 0; j <= 16; j++) {
    const u = -1 + j / 8;
    for (const ds of [-0.35, 0.35]) {
      const q = chutePoint(tr, tr.len + ds, u, 0.025);
      fpts.push(q.x, q.y, q.z);
      fuv.push(j / 16 * 8, ds < 0 ? 0 : 1);
    }
    if (j < 16) { const a = j * 2; fidx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  const fgeo = new THREE.BufferGeometry();
  fgeo.setAttribute('position', new THREE.Float32BufferAttribute(fpts, 3));
  fgeo.setAttribute('uv', new THREE.Float32BufferAttribute(fuv, 2));
  fgeo.setIndex(fidx);
  const chk = canvasTex('chequer', 32, 32, (c) => { for (let a = 0; a < 2; a++) for (let b2 = 0; b2 < 2; b2++) { c.fillStyle = (a + b2) % 2 ? '#16325c' : '#ffffff'; c.fillRect(a * 16, b2 * 16, 16, 16); } }, [1, 1]);
  const fl = mesh(fgeo, new THREE.MeshBasicMaterial({ map: chk, side: THREE.DoubleSide, depthWrite: false, transparent: true }), 'none');
  fl.renderOrder = 2;
  g.add(fl);
  // ---- terrain under the chute: a smooth blend of the chute's height nearby (a little below its
  // shell everywhere), falling away gently with the distance from it; flat pads under the start
  // house and the two stands; chute 1's lake shore levelled to the lake
  const minX = Math.min(...P.map((p) => p.x)) - 160, maxX = Math.max(...P.map((p) => p.x)) + 160;
  const minZ = Math.min(...P.map((p) => p.z)) - 160, maxZ = Math.max(...P.map((p) => p.z)) + 160;
  const near: number[] = [];
  for (let k = 0; k < N; k += 2) near.push(k);
  const baseHeight = (x: number, z: number): number => {
    let best = Infinity;
    const d2: number[] = new Array(near.length);
    near.forEach((k, n) => { const v = (P[k].x - x) ** 2 + (P[k].z - z) ** 2; d2[n] = v; if (v < best) best = v; });
    const dmin = Math.sqrt(best);
    let sw = 0, sy = 0;
    near.forEach((k, n) => {
      const dd = Math.sqrt(d2[n]) - dmin;
      if (dd > 30) return;
      const w = Math.exp(-(dd * dd) / 120);
      sw += w;
      sy += w * P[k].y;
    });
    return sy / sw - 1.25 - dmin * 0.05;
  };
  const nearChute = (x: number, z: number, r: number): boolean => {
    for (let k = 0; k < N; k += 3) if ((P[k].x - x) ** 2 + (P[k].z - z) ** 2 < r * r) return true;
    return false;
  };
  const end = tr.at(tr.total);
  // chute 1: the lake lies beside its lower half, on the side away from the ice; the ground
  // round it is levelled to the lake's height
  let lakeAt: THREE.Vector3 | null = null;
  if (i === 1) {
    const mid = tr.at(tr.len * 0.62), l = leftOf(mid.a);
    for (const side of [1, -1]) {
      const c = new THREE.Vector3(mid.x, 0, mid.z).addScaledVector(l, side * 150);
      if (!nearChute(c.x, c.z, 125)) { lakeAt = c; break; }
    }
    if (!lakeAt) lakeAt = new THREE.Vector3(end.x + 170, 0, end.z);
    lakeAt.y = baseHeight(lakeAt.x, lakeAt.z);
  }
  const shore = (x: number, z: number): number => {
    const h = baseHeight(x, z);
    if (!lakeAt) return h;
    const e = Math.sqrt((x - lakeAt.x) ** 2 / 110 ** 2 + (z - lakeAt.z) ** 2 / 90 ** 2);
    const k = Math.max(0, Math.min(1, (e - 0.72) / 0.24));
    return lakeAt.y + (h - lakeAt.y) * k * k * (3 - 2 * k);
  };
  // the start house's pad (just under the chute's shell) and the stands' pads
  const st = P[0];
  const pads: Pad[] = [{ x: st.x - 6.5, z: st.z, w: 10, d: 11, y: st.y - 0.45, edge: 5 }];
  const standSpots = ([[tr.len - 40, 1, 6], [tr.len + 30, -1, 5]] as const).map(([at, side, rows]) => {
    const sp = tr.at(at);
    const rot = -sp.a + (side < 0 ? Math.PI : 0);
    // the stand's middle (local z 5 + rows / 2 from the centreline, towards its back)
    const lz = 5 + rows / 2 + 0.3;
    const cx = sp.x + Math.sin(rot) * lz, cz = sp.z + Math.cos(rot) * lz;
    // level, and below the chute's shell all along the stand (the pad's edge reaches the chute)
    let low = Infinity;
    for (let ds = -24; ds <= 24; ds += 3) low = Math.min(low, tr.at(at + ds).y);
    const y = Math.min(baseHeight(cx, cz), low - 1.3);
    pads.push({ x: cx, z: cz, w: 42, d: rows + 2, rot, y, edge: 5 });
    return { sp, rot, rows, y };
  });
  const heightAt = padded(shore, pads);
  const TN = 120;
  const tgeo = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, TN, TN);
  tgeo.rotateX(-Math.PI / 2);
  const tpos = tgeo.getAttribute('position') as THREE.BufferAttribute;
  for (let k = 0; k < tpos.count; k++) {
    const x = tpos.getX(k) + (minX + maxX) / 2, z = tpos.getZ(k) + (minZ + maxZ) / 2;
    tpos.setXYZ(k, x, heightAt(x, z), z);
  }
  tgeo.computeVertexNormals();
  g.add(asGround(mesh(tgeo, snowMat(maxX - minX, maxZ - minZ, 12), 'receive')));
  const ground = GridGround.fromGeometry(tgeo, TN + 1, TN + 1);
  const placer = new Placer(ground.y);
  // the chute's embankment: from the outer lip of its shell straight down into the snow on both
  // sides, so the chute sits on the ground instead of over it
  const skirtPos: number[] = [], skirtIdx: number[] = [];
  for (const side of [1, -1]) {
    const o = skirtPos.length / 3;
    for (let k = 0; k < N; k++) {
      const p = P[k], lim = tr.wallLimit(k), l = leftOf(p.a);
      const u = (side > 0 ? lim.left : -lim.right) * 1.12;
      const tx = p.x + l.x * u * CHUTE_HALF, tz = p.z + l.z * u * CHUTE_HALF;
      const ty = p.y + chuteProfile(u / 1.12) + 0.17;
      const bx = p.x + l.x * (u * CHUTE_HALF + side * 0.5), bz = p.z + l.z * (u * CHUTE_HALF + side * 0.5);
      const by = Math.min(ground.y(bx, bz), ground.y(tx, tz)) - 0.35;
      skirtPos.push(tx, ty, tz, bx, by, bz);
      if (k % 6 === 0) placer.rec('chuteSkirt', by, ty - by, [[bx, bz]], 0.4 + Math.max(0, ground.y(bx, bz) - by));
    }
    for (let k = 0; k < N - 1; k++) {
      const a0 = o + k * 2, b0 = a0 + 1, a1 = a0 + 2, b1 = a0 + 3;
      if (side > 0) skirtIdx.push(a0, b0, a1, a1, b0, b1);
      else skirtIdx.push(a0, a1, b0, a1, b1, b0);
    }
  }
  const sgeo = new THREE.BufferGeometry();
  sgeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPos, 3));
  sgeo.setIndex(skirtIdx);
  sgeo.computeVertexNormals();
  g.add(mesh(sgeo, new THREE.MeshLambertMaterial({ color: 0xd3dfec, side: THREE.DoubleSide }), 'both'));
  // ---- the start house on its pad
  const sFoot = placer.block('startHouse', st.x - 6, st.z, 7, 8, 0, 4, 0.1);
  g.add(box(7, st.y + 3.6 - sFoot, 8, 0xe6edf6, st.x - 6, (sFoot + st.y + 3.6) / 2, st.z, 'cast'));
  g.add(box(7.6, 0.6, 8.6, i ? 0xe8453c : 0x2f62c8, st.x - 6, st.y + 3.9, st.z, 'cast'));
  g.add(box(0.08, 2.3, 3.4, 0x0b1830, st.x - 2.48, st.y + 0.75, st.z, 'none'));
  const startBanner = mesh(new THREE.PlaneGeometry(5.6, 1.05), new THREE.MeshLambertMaterial({ map: bannerTex('bobstart', cup, 256, 48) }), 'none');
  startBanner.position.set(st.x - 2.45, st.y + 2.75, st.z);
  startBanner.rotation.y = Math.PI / 2;
  g.add(startBanner);
  // ---- the finish: towers either side on the snow, the cup's banner between their tops
  const fin = tr.at(tr.len);
  const fL = leftOf(fin.a);
  let towerTop = Infinity;
  for (const side of [-1, 1]) {
    const c = new THREE.Vector3(fin.x, fin.y, fin.z).addScaledVector(fL, side * 3.8);
    const foot = standProp(g, placer, prop(side > 0 ? 'towerRed' : 'towerGreen', 5, c.x, c.z, -fin.a), 'tower');
    towerTop = Math.min(towerTop, foot + 1.25 * 5);
  }
  const banner = mesh(new THREE.PlaneGeometry(7.5, 1.4), new THREE.MeshLambertMaterial({ map: bannerTex('bobfinish', cup, 256, 64), side: THREE.DoubleSide }), 'cast');
  banner.position.set(fin.x, Math.max(fin.y + 3.4, towerTop - 0.85), fin.z);
  banner.rotation.y = -fin.a + Math.PI / 2;
  g.add(banner);
  // stands along the finish straight's outer side and the run-out, on their pads
  for (const sp of standSpots) {
    const sg = new THREE.Group();
    const seats = stand(sg, -20, 20, 5, sp.rows, 1, 0);
    const lz = 5 + sp.rows / 2 + 0.3;
    const foot = rectPts(sp.sp.x + Math.sin(sp.rot) * lz, sp.sp.z + Math.cos(sp.rot) * lz, 40, sp.rows + 0.6, sp.rot);
    // the snow mesh dips a little below the level pad at its slanted edges: down onto the lowest
    const y = Math.min(sp.y, placer.low(foot) - 0.03);
    sg.position.set(sp.sp.x, y, sp.sp.z);
    sg.rotation.y = sp.rot;
    placer.rec('stand', y, 1.2 + sp.rows * 0.55 + 4.2, foot, 0.4 + sp.y - y);
    crowds.push(new Crowd(sg, seats, Math.PI));
    batchBoxes(sg);
    g.add(sg);
  }
  // ---- the dressing
  const b = new Bake(placer);
  // benches and lanterns along the chute's outside every so often
  for (let s = 60; s < tr.len - 50; s += 42) {
    const p = tr.at(s), l = leftOf(p.a), side = (Math.floor(s / 42) % 2) ? 1 : -1;
    const lim = tr.wallLimit(s), wall = side > 0 ? lim.left : lim.right;
    const off = wall * CHUTE_HALF * 1.12 + 3.5;
    const x = p.x + l.x * off * side, z = p.z + l.z * off * side;
    const face = Math.atan2(-l.x * side, -l.z * side);
    b.put('bench', x, z, face + Math.PI, 1.7);
    b.put('lamp', x + Math.cos(p.a) * 2.4, z + Math.sin(p.a) * 2.4, 0, 2.2);
  }
  // villages: by the start (both), near the finish (0), on the lake shore (1)
  const cabinAt = (x: number, z: number, rot: number, w: number, d: number, seed: number) => {
    if (nearChute(x, z, 16)) return;
    cabin(b, x, z, rot, 3.1, w, d, seed);
  };
  for (let k = 0; k < 4; k++) cabinAt(st.x - 26 - (k % 2) * 16, st.z + (k < 2 ? -18 : 18) + rnd() * 4, k < 2 ? 0 : Math.PI, 2 + (k % 2), 1, 400 + k);
  if (i === 0) {
    for (let k = 0; k < 6; k++) {
      const a = rnd() * Math.PI * 2, r = 40 + rnd() * 30;
      cabinAt(end.x + Math.cos(a) * r, end.z + Math.sin(a) * r, rnd() * 6, 2 + (k % 2), 1, 410 + k);
    }
  } else if (lakeAt) {
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, r = 92;
      const x = lakeAt.x + Math.cos(a) * r, z = lakeAt.z + Math.sin(a) * r * 0.75;
      cabinAt(x, z, Math.atan2(lakeAt.x - x, lakeAt.z - z) + Math.PI, 2 + (k % 2), 1 + (k % 3 === 0 ? 1 : 0), 420 + k);
    }
    b.put('fBridge', lakeAt.x - 74, lakeAt.z, 0, 4, { snow: 0.6, cool: 0.4 });
  }
  for (let k = 0; k < 14; k++) {
    const p = P[(rnd() * (N - 1)) | 0], l = leftOf(p.a), side = rnd() < 0.5 ? -1 : 1, off = 10 + rnd() * 30;
    const x = p.x + l.x * off * side, z = p.z + l.z * off * side;
    if (!nearChute(x, z, 8)) rockPile(b, x, z, 1.4 + rnd(), 500 + k + i * 31, k % 2 === 0);
  }
  for (let k = 0; k < 90; k++) {
    const p = P[(rnd() * (N - 1)) | 0], l = leftOf(p.a), side = rnd() < 0.5 ? -1 : 1, off = 12 + rnd() * 70;
    const x = p.x + l.x * off * side, z = p.z + l.z * off * side;
    if (nearChute(x, z, 9)) continue;
    if (lakeAt && (x - lakeAt.x) ** 2 / 90 ** 2 + (z - lakeAt.z) ** 2 / 70 ** 2 < 1) continue;
    pine(b, x, z, 5 + rnd() * 3, k);
  }
  b.build(g);
  // holiday-kit forests
  const trees: Placement[] = [];
  for (let k = 0; k < 220; k++) {
    const p = P[(rnd() * (N - 1)) | 0], l = leftOf(p.a), side = rnd() < 0.5 ? -1 : 1;
    const off = 7 + rnd() * 60;
    const x = p.x + l.x * off * side, z = p.z + l.z * off * side;
    if (nearChute(x, z, 6)) continue;
    if (lakeAt && (x - lakeAt.x) ** 2 / 95 ** 2 + (z - lakeAt.z) ** 2 / 75 ** 2 < 1) continue;
    trees.push({ x, z, s: 7 + rnd() * 5, r: rnd() * 6 });
  }
  forest(g, placer, trees);
  if (lakeAt) lake(g, lakeAt.x, lakeAt.z, lakeAt.y, 78, 62);
  mountains(g, (minX + maxX) / 2, (minZ + maxZ) / 2, Math.min(...P.map((p) => p.y)) - 10, 23 + i * 7, mood);
  batchBoxes(g);
  return { group: g, crowds, mood, track: tr, line, placer, name: i ? 'bobLake' : 'bobPines' };
}

// ------------------------------------------------------------------ the giant-slalom courses

/**
 * The gates' poles and panels (instanced by colour). A skier who brushes a gate slaps it: its
 * poles and panel lean away round their foot and spring back (only the moving ones are updated).
 */
export class GateFlags {
  private sets: { poles: THREE.InstancedMesh; panels: THREE.InstancedMesh }[] = [];
  private sides: { set: number; k: number; x: number; y: number; z: number; dz: number }[] = [];
  private tilt: Float32Array;
  private vel: Float32Array;
  private live = new Set<number>();
  private m = new THREE.Matrix4();
  private r = new THREE.Matrix4();
  private t = new THREE.Matrix4();

  constructor(g: THREE.Group, course: Course) {
    const n = course.gates.length;
    const poleGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.9, 6);
    const panelGeo = new THREE.BoxGeometry(0.04, 0.75, 1.1);
    [0xe8453c, 0x2f62c8].forEach((colour, odd) => {
      const ids = Array.from({ length: n }, (_, i) => i).filter((i) => i % 2 === odd);
      const poles = new THREE.InstancedMesh(poleGeo, lambert(colour), ids.length * 4);
      const panels = new THREE.InstancedMesh(panelGeo, lambert(colour, { side: THREE.DoubleSide }), ids.length * 2);
      poles.userData.ownMaterial = panels.userData.ownMaterial = true;
      poles.castShadow = panels.castShadow = true;
      poles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      panels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.sets.push({ poles, panels });
      ids.forEach((gi, k) => {
        const gt = course.gates[gi];
        for (const [s, dz] of [[0, -GATE_HALF], [1, GATE_HALF]] as const) {
          this.sides[gi * 2 + s] = { set: odd, k: k * 2 + s, x: gt.x, y: course.y(gt.x), z: gt.z, dz };
        }
      });
      g.add(poles, panels);
    });
    this.tilt = new Float32Array(n * 2);
    this.vel = new Float32Array(n * 2);
    for (let i = 0; i < n * 2; i++) this.place(i);
    for (const s of this.sets) {
      s.poles.computeBoundingSphere();
      s.panels.computeBoundingSphere();
    }
  }

  private place(i: number): void {
    const sd = this.sides[i];
    if (!sd) return;
    const set = this.sets[sd.set], out = Math.sign(sd.dz);
    // lean down the hill (about z) and a little outward (about x)
    const a = this.tilt[i];
    this.r.makeRotationFromEuler(new THREE.Euler(out * a * 0.35, 0, -a));
    const base = this.t.makeTranslation(sd.x, sd.y, sd.z + sd.dz);
    for (const [j, off] of [[0, -0.5], [1, 0.5]] as const) {
      this.m.makeTranslation(0, 0.95, off * out).premultiply(this.r).premultiply(base);
      set.poles.setMatrixAt(sd.k * 2 + j, this.m);
    }
    this.m.makeTranslation(0, 1.3, 0).premultiply(this.r).premultiply(base);
    set.panels.setMatrixAt(sd.k, this.m);
    set.poles.instanceMatrix.needsUpdate = true;
    set.panels.instanceMatrix.needsUpdate = true;
  }

  /** Slaps a gate's side (0: the −z side, 1: the +z side) with a push (rad/s). */
  slap(gate: number, side: 0 | 1, push = 4): void {
    const i = gate * 2 + side;
    if (!this.sides[i]) return;
    this.vel[i] += push;
    this.live.add(i);
  }

  /** Brings every gate upright at once (a new run). */
  reset(): void {
    for (const i of this.live) { this.tilt[i] = 0; this.vel[i] = 0; this.place(i); }
    this.live.clear();
  }

  update(dt: number): void {
    for (const i of this.live) {
      const a = this.tilt[i];
      this.vel[i] += (-60 * a - 5 * this.vel[i]) * dt;
      this.tilt[i] = Math.max(-0.9, Math.min(0.9, a + this.vel[i] * dt));
      this.place(i);
      if (Math.abs(this.tilt[i]) < 0.002 && Math.abs(this.vel[i]) < 0.02) {
        this.tilt[i] = 0;
        this.place(i);
        this.live.delete(i);
      }
    }
  }
}

export interface Slope extends VenueBase {
  course: Course;
  flags: GateFlags;
}

/**
 * A giant-slalom course: the hill (a valley along the fall line that follows the piste's middle),
 * the groomed piste, the safety nets, the gates, the start hut and the finish arena. Course 0, the
 * Pine Face, is a pine valley with a village by the start in the morning light; course 1, the
 * Lake Run, is the other side of the valley in the afternoon: a steep rocky bank on its left, an
 * open slope on its right and a frozen lake with a village below the finish.
 */
function buildSlope(cup: string, i: number): Slope {
  const course = COURSES[i];
  const mood = i ? MOODS.afternoon : MOODS.day;
  const rnd = seeded(71 + i * 37);
  const g = new THREE.Group();
  const crowds: Crowd[] = [];
  const L = course.len, H = COURSE_HALF;
  const X0 = -60, X1 = L + 300;
  const finishY = course.y(L + 40);
  const sideRise = (x: number, d: number): number => {
    // d: signed distance from the piste's middle; flatter in the finish arena
    const fa = Math.max(0, Math.min(1, (x - L - 6) / 30));
    const ad = Math.abs(d) - (H + 3);
    if (ad <= 0) return 0;
    const k = i ? (d > 0 ? 0.42 : 0.1) : 0.3;
    return ad * (k * (1 - fa) + 0.05 * fa);
  };
  const lakeX = L + 200;
  const natural = (x: number, z: number): number => {
    const r = sideRise(x, z - course.center(x));
    if (!i) return course.y(x) + r;
    // course 1: the ground round the lake is level with it
    const e = Math.sqrt(((x - lakeX) / 120) ** 2 + (z / 135) ** 2);
    const k = Math.max(0, Math.min(1, (e - 0.8) / 0.3));
    return course.y(x) + r * k * k * (3 - 2 * k);
  };
  // the finish arena's stands on level pads
  const ac = course.center(L + 40);
  const yAt = padded(natural, [-1, 1].map((sd) => ({ x: L + 53, z: ac + sd * (H + 10.2), w: 50, d: 10, y: finishY, edge: 6 })));
  // the terrain
  const xs: number[] = [];
  for (let x = X0; x <= X1; x += x < L + 40 ? 3 : 8) xs.push(x);
  const zs: number[] = [];
  for (let z = -170; z <= 170.01; z += Math.abs(z) < 40 ? 2.5 : 10) zs.push(z);
  const geo = new THREE.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let k = 0; k < pos.count; k++) {
    const x = xs[k % xs.length], z = zs[Math.floor(k / xs.length)];
    pos.setXYZ(k, x, yAt(x, z), z);
    uv.setXY(k, x / 10, z / 10);
  }
  geo.computeVertexNormals();
  const st = snowTex().clone();
  st.needsUpdate = true;
  st.wrapS = st.wrapT = THREE.RepeatWrapping;
  g.add(asGround(mesh(geo, new THREE.MeshLambertMaterial({ map: st, side: THREE.DoubleSide }), 'receive')));
  const ground = GridGround.fromGeometry(geo, xs.length, zs.length);
  const placer = new Placer(ground.y);
  // the groomed piste on top of it, winding with the gates
  const ppos: number[] = [], puv: number[] = [], pidx: number[] = [];
  const PW = 6;
  let rows = 0;
  for (let x = -20; x <= L + 40; x += 2, rows++) {
    const c = course.center(x);
    for (let j = 0; j <= PW; j++) {
      const z = c + (j / PW * 2 - 1) * (H + 2.5);
      ppos.push(x, course.y(x) + 0.03, z);
      puv.push(x / 8, z / 8);
    }
  }
  for (let r = 0; r < rows - 1; r++) for (let j = 0; j < PW; j++) {
    const a = r * (PW + 1) + j, b = a + 1, c = a + PW + 1, d = c + 1;
    pidx.push(a, b, c, b, d, c);
  }
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.Float32BufferAttribute(ppos, 3));
  pgeo.setAttribute('uv', new THREE.Float32BufferAttribute(puv, 2));
  pgeo.setIndex(pidx);
  pgeo.computeVertexNormals();
  g.add(mesh(pgeo, new THREE.MeshLambertMaterial({ map: corduroy(), side: THREE.DoubleSide }), 'receive'));
  const flags = new GateFlags(g, course);
  // the safety nets along both sides, following the piste: each 2 m panel leans with the slope
  // under it, its foot in the snow
  const nets: { x: number; y: number; z: number; r: number; tilt: number }[] = [];
  for (let x = -12; x < L + 8; x += 2) {
    const c = course.center(x), dz = (course.center(x + 1) - course.center(x - 1)) / 2, r = Math.atan2(dz, 1);
    for (const s of [-1, 1]) {
      const z = c + s * (H + 0.8);
      const ex = Math.cos(r), ez = Math.sin(r);
      const y0 = ground.y(x - ex, z - ez), y1 = ground.y(x + ex, z + ez), yc = ground.y(x, z);
      const tilt = Math.atan2(y1 - y0, 2);
      const y = Math.min(yc, (y0 + y1) / 2) - 0.08;
      nets.push({ x, y, z, r, tilt });
      for (const lx of [-0.98, 0, 0.98]) placer.rec('net', y + lx * Math.sin(tilt), 1.4, [[x + lx * Math.cos(tilt) * ex, z + lx * Math.cos(tilt) * ez]], 0.3);
    }
  }
  const netMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(2.05, 1.4, 0.05), new THREE.MeshLambertMaterial({ color: 0xf08a24, transparent: true, opacity: 0.75 }), nets.length);
  netMesh.userData.ownMaterial = true;
  const m4 = new THREE.Matrix4(), mt = new THREE.Matrix4(), mu = new THREE.Matrix4();
  nets.forEach((n, k) => netMesh.setMatrixAt(k, m4.makeTranslation(n.x, n.y, n.z).multiply(mt.makeRotationY(-n.r)).multiply(mu.makeRotationZ(n.tilt)).multiply(mt.makeTranslation(0, 0.7, 0))));
  g.add(netMesh);
  // the start hut with the cup's banner, its walls down to the snow
  const c0 = course.center(-13);
  const hutFoot = placer.block('startHut', -13, c0, 5, 6, 0, 3.4, 0.15);
  g.add(box(5, course.y(-13) + 3.2 - hutFoot, 6, i ? 0xe8453c : 0x2f62c8, -13, (hutFoot + course.y(-13) + 3.2) / 2, c0, 'cast'));
  g.add(box(5.6, 0.5, 6.6, 0xf3f6fa, -13, course.y(-13) + 3.4, c0, 'cast'));
  const sb = mesh(new THREE.PlaneGeometry(5.2, 0.9), new THREE.MeshLambertMaterial({ map: bannerTex('slalomstart', cup, 384, 64), side: THREE.DoubleSide }), 'none');
  sb.position.set(-10.4, course.y(-13) + 2.7, c0);
  sb.rotation.y = Math.PI / 2;
  g.add(sb);
  // the finish: towers, the arch, stands, boards
  const fx = L, fc = course.center(fx);
  let towerTop = Infinity;
  for (const s of [-1, 1]) towerTop = Math.min(towerTop, standProp(g, placer, prop(s > 0 ? 'towerRed' : 'towerGreen', 6, fx, fc + s * 8, 0), 'tower') + 1.25 * 6);
  const red = lambert(0xe8453c), fin = new THREE.MeshLambertMaterial({ map: bannerTex('slalomfinish', cup, 512, 64, '#e8453c') });
  const arch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.4, 16), [fin, fin, red, red, red, red]);
  arch.castShadow = true;
  arch.position.set(fx, towerTop - 0.75, fc);
  g.add(arch);
  const sgL = stand(g, fx + 30, fx + 76, ac - H - 6, 7, -1, finishY, 0.74, placer);
  crowds.push(new Crowd(g, sgL, 0));
  const sgR = stand(g, fx + 30, fx + 76, ac + H + 6, 7, 1, finishY, 0.74, placer);
  crowds.push(new Crowd(g, sgR, Math.PI));
  boards(g, fx + 14, fx + 80, ac - H - 1.6, cup, ground.y, 1, placer);
  boards(g, fx + 14, fx + 80, ac + H + 1.6, cup, ground.y, -1, placer);
  // ---- the dressing
  const b = new Bake(placer);
  // spectators along the course: benches and lanterns outside the nets at the turns
  for (let k = 2; k < course.gates.length; k += 3) {
    const gt = course.gates[k], c = course.center(gt.x), s = gt.z > c ? 1 : -1;
    const z = c + s * (H + 4.5);
    b.put('bench', gt.x - 2, z, s > 0 ? Math.PI : 0, 1.7);
    b.put('lamp', gt.x + 2, z, 0, 2.3);
  }
  // villages
  if (!i) {
    for (let k = 0; k < 6; k++) {
      const x = -40 + (k % 3) * 18 + rnd() * 4, s = k < 3 ? 1 : -1, z = s * (40 + rnd() * 10);
      cabin(b, x, z, s > 0 ? Math.PI : 0, 3.1, 2 + (k % 2), 1, 600 + k);
    }
    for (let k = 0; k < 5; k++) {
      const x = L + 110 + k * 20 + rnd() * 6, z = (k % 2 ? 1 : -1) * (36 + rnd() * 20);
      cabin(b, x, z, k % 2 ? Math.PI : 0, 3.1, 2, 1 + (k % 2), 610 + k);
    }
    b.put('snowmanH', L + 30, ac, -Math.PI / 2, 2.6);
  } else {
    // the lake's shore village and a jetty; rocky outcrops on the steep bank
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * 0.25 + (k / 8) * Math.PI * 1.5, r = 118;
      const x = lakeX + Math.cos(a) * r * 0.9, z = Math.sin(a) * r;
      if (x < L + 90) continue;
      cabin(b, x, z, Math.atan2(lakeX - x, -z) + Math.PI, 3.2, 2 + (k % 2), 1 + (k % 3 === 0 ? 1 : 0), 620 + k);
    }
    for (let k = 0; k < 10; k++) {
      const x = rnd() * L, z = course.center(x) + H + 10 + rnd() * 20;
      const sc = 4 + rnd() * 3;
      b.put('fRockH', x, z, rnd() * 6, sc, { snow: 0.45, cool: 0.6 }, { sink: 0.6, kind: 'rock' });
    }
    b.put('fBridge', lakeX - 96, 0, 0, 4, { snow: 0.6, cool: 0.4 });
    b.put('deer', L + 70, -50, 0.5, 2.8);
  }
  for (let k = 0; k < 12; k++) {
    const x = rnd() * (L + 60), s = rnd() < 0.5 ? -1 : 1, z = course.center(x) + s * (H + 8 + rnd() * 24);
    rockPile(b, x, z, 1.3 + rnd(), 700 + k + i * 13, k % 2 === 0);
  }
  for (let k = 0; k < 80; k++) {
    const x = -50 + rnd() * (L + 160), s = rnd() < 0.5 ? -1 : 1, z = course.center(Math.min(x, L)) + s * (H + 7 + rnd() * 60);
    if (x > L + 8 && Math.abs(z - ac) < H + 26) continue;
    if (i && (x - lakeX) ** 2 / 110 ** 2 + z * z / 130 ** 2 < 1) continue;
    pine(b, x, z, 5 + rnd() * 3, k);
  }
  b.build(g);
  const trees: Placement[] = [];
  for (let k = 0; k < 240; k++) {
    const x = -50 + rnd() * (L + 170), s = rnd() < 0.5 ? -1 : 1;
    const z = course.center(Math.min(x, L)) + s * (H + 5 + rnd() * 50);
    if (x > L + 8 && Math.abs(z - ac) < H + 26) continue;
    if (i && (x - lakeX) ** 2 / 110 ** 2 + z * z / 130 ** 2 < 1) continue;
    trees.push({ x, z, s: 7 + rnd() * 5, r: rnd() * 6 });
  }
  forest(g, placer, trees);
  if (i) lake(g, lakeX, 0, course.y(lakeX), 92, 110);
  mountains(g, L / 2, 0, course.y(L) - 20, 31 + i * 11, mood);
  batchBoxes(g);
  return { group: g, crowds, mood, course, flags, placer, name: i ? 'slalomLake' : 'slalomPine' };
}

// ------------------------------------------------------------------ all of them

/**
 * The cup's venues, built the first time they are asked for, all at the origin; `use` shows one
 * and brings in its light.
 */
export class Venues {
  readonly sky: THREE.Mesh;
  /** Every crowd with the venue it sits in (only the visible ones move). */
  readonly crowds: { venue: THREE.Group; crowd: Crowd }[] = [];
  current: VenueBase | null = null;
  private built: VenueBase[] = [];
  private _rink: Rink | null = null;
  private jumps: Jump[] = [];
  private chutes: Chute[] = [];
  private slopes: Slope[] = [];
  private _range: Range | null = null;

  constructor(private world: World3D, private cup: string) {
    this.sky = skyDome(world.scene);
  }

  private add<T extends VenueBase>(v: T): T {
    v.group.visible = false;
    this.world.scene.add(v.group);
    for (const c of v.crowds) this.crowds.push({ venue: v.group, crowd: c });
    this.built.push(v);
    return v;
  }

  get rink(): Rink { return this._rink ??= this.add(buildRink(this.cup)); }
  jump(i: number): Jump { return this.jumps[i] ??= this.add(buildJump(this.cup, i)); }
  chute(i: number): Chute { return this.chutes[i] ??= this.add(buildChute(this.cup, i)); }
  slope(i: number): Slope { return this.slopes[i] ??= this.add(buildSlope(this.cup, i)); }
  get range(): Range { return this._range ??= this.add(buildRange(this.cup)); }

  /** Every venue of the cup, each built on first use (the ground check walks them all). */
  all(): VenueBase[] {
    return [this.rink, this.jump(0), this.jump(1), this.chute(0), this.chute(1), this.slope(0), this.slope(1), this.range];
  }

  /** Shows one venue (hides the rest) and lights the world for it. */
  use(v: VenueBase): void {
    for (const b of this.built) b.group.visible = b === v;
    if (this.current === v) return;
    this.current = v;
    const m = v.mood, sc = this.world.scene;
    setSky(this.sky, m);
    if (sc.fog instanceof THREE.Fog) {
      sc.fog.color.setHex(m.fog);
      sc.fog.near = m.near;
      sc.fog.far = m.far;
    }
    if (sc.background instanceof THREE.Color) sc.background.setHex(m.low);
    for (const o of sc.children) {
      const h = o as THREE.HemisphereLight;
      if (h.isHemisphereLight) {
        h.color.setHex(m.hemiSky);
        h.groundColor.setHex(m.hemiGround);
        h.intensity = m.hemi;
      }
    }
    const sun = this.world.sun;
    if (sun) {
      sun.color.setHex(m.sun);
      sun.intensity = m.sunI;
      const d = new THREE.Vector3(...m.dir).normalize().multiplyScalar(40);
      sun.position.copy(sun.target.position).add(d);
    }
  }
}
