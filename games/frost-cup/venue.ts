// The Frost Cup's winter world, built from simple shapes, canvas textures and Kenney kit props
// (holiday kit trees, snow piles, lanterns, the snowman and the sled; racing kit grandstands,
// flags, banner towers, fences and light posts): the ice rink (the 500 m oval with the curling
// sheets in its infield, the ice a real mirror), the ski jump, the bobsleigh chute and the giant
// slalom slope. Each venue is a group far from the others; only the one in use is visible. A
// sky dome with a pale winter sun and a ring of snowy mountains frame every venue.
import { THREE } from '@core/three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { box, batchBoxes, lambert, mesh, prop, instanced, canvasTex, type Placement } from './look';
import {
  OVAL_R, OVAL_HALF, LANE_OFF, ovalAt, FINISH_X, START_LINE_X,
  INRUN_LEN, TABLE_LEN, inrunAt, hillY, hillS, K_POINT, HILL_SIZE, HILL_END,
  CHUTE_PTS, CHUTE_HALF, CHUTE_LEN, wallLimit, bobLine, PUSH_ZONE,
  SLOPE_ANGLE, GATES, GATE_Z, gateX, GATE_HALF, SLALOM_LEN, COURSE_HALF,
  TEE_X, BACK_X, FAR_HOG, HOUSE_R, SHEET_HALF, HACK_X,
} from './physics';

export const TEAM_COLORS = [0xe8453c, 0x2f9fe0, 0xffc233, 0x9d6bff];
const COATS = [0xe8453c, 0x2f62c8, 0xffc233, 0x2f9a6a, 0xffffff, 0x9d6bff, 0xf08a24, 0x2b2f4a, 0xd6457f, 0x3fb6e8];
const HATS = [0xe8453c, 0xffffff, 0x2f62c8, 0xffc233, 0x2f9a6a, 0xd6457f];
const SKINS = [0xf2c9a0, 0xe0a982, 0xc48862, 0x8d5a3b, 0xf6d7b8];
const SIGN_FONT = '"Racing Sans One", "Fredoka", "Nunito", sans-serif';

/** Where each venue sits in the world (they never share a shot). */
export const VENUE_AT = {
  rink: new THREE.Vector3(0, 0, 0),
  jump: new THREE.Vector3(2400, 0, 0),
  bob: new THREE.Vector3(4800, 0, 0),
  slalom: new THREE.Vector3(7200, 0, 0),
};

/** The curling sheets in the rink's infield: the middle one is the player's. */
export const SHEET_Z = [0, -5.6, 5.6];
/** The sheets' hack end (x) in the rink: the house is TEE_X metres further on. */
export const SHEET_X0 = -24;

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
function stand(g: THREE.Group, x0: number, x1: number, zFront: number, rows: number, dir: 1 | -1, y0 = 0, fill = 0.74): { x: number; y: number; z: number }[] {
  const seats: { x: number; y: number; z: number }[] = [];
  const len = x1 - x0, cx = (x0 + x1) / 2;
  const STEP_H = 0.55, STEP_D = 1.0;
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
function fitText(c: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, maxW: number): void {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `${size}px ${SIGN_FONT}`;
  const w = c.measureText(s).width;
  if (w > maxW) c.font = `${Math.floor((size * maxW) / w)}px ${SIGN_FONT}`;
  c.fillText(s, x, y);
}

/** Advertising boards: the cup's name and snowflakes, red, blue and white. */
function boards(g: THREE.Group, x0: number, x1: number, z: number, cup: string, y = 0, rotY = 0): void {
  const tex = canvasTex('boards:' + cup, 1024, 64, (c) => {
    const cols = ['#e8453c', '#2f62c8', '#ffffff', '#16325c'];
    for (let i = 0; i < 4; i++) {
      c.fillStyle = cols[i];
      c.fillRect(i * 256, 0, 256, 64);
      c.fillStyle = i === 2 ? '#2f62c8' : '#ffffff';
      fitText(c, i % 2 ? '❄ ❄ ❄' : cup, i * 256 + 128, 34, 38, 232);
    }
  }, [Math.max(1, Math.round((x1 - x0) / 24)), 1]);
  const m = mesh(new THREE.PlaneGeometry(x1 - x0, 0.9), new THREE.MeshLambertMaterial({ map: tex }), 'receive');
  m.position.set((x0 + x1) / 2, y + 0.45, z);
  m.rotation.y = rotY;
  g.add(m);
}

// ------------------------------------------------------------------ sky, snow, mountains

/** The sky dome (it follows the camera, so it is never near). */
export function skyDome(scene: THREE.Scene): THREE.Mesh {
  const geo = new THREE.SphereGeometry(900, 28, 14);
  const top = new THREE.Color(0x4a7fc4), mid = new THREE.Color(0xa9cdee), low = new THREE.Color(0xeaf3fb);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const cols: number[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const h = pos.getY(i) / 900;
    if (h > 0.18) c.copy(mid).lerp(top, Math.min(1, (h - 0.18) / 0.6));
    else c.copy(low).lerp(mid, Math.max(0, h / 0.18));
    c.toArray(cols, i * 3);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const m = mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }), 'none');
  m.renderOrder = -10;
  // a pale low sun
  const sunTex = canvasTex('sun', 128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(255,252,236,1)');
    gr.addColorStop(0.18, 'rgba(255,246,214,0.95)');
    gr.addColorStop(0.45, 'rgba(255,240,200,0.25)');
    gr.addColorStop(1, 'rgba(255,240,200,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });
  const sun = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, fog: false, depthWrite: false, transparent: true }));
  sun.userData.ownMaterial = true;
  sun.scale.setScalar(260);
  sun.position.set(-520, 300, -560);
  m.add(sun);
  scene.add(m);
  return m;
}

function snowTex(): THREE.Texture {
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
function snowMat(w: number, d: number, tile = 10, color = 0xffffff): THREE.MeshLambertMaterial {
  const t = snowTex().clone();
  t.needsUpdate = true;
  t.repeat.set(w / tile, d / tile);
  return new THREE.MeshLambertMaterial({ map: t, color });
}

function ground(g: THREE.Group, w: number, d: number, cx = 0, cz = 0, y = 0): THREE.Mesh {
  const m = mesh(new THREE.PlaneGeometry(w, d), snowMat(w, d), 'receive');
  m.rotation.x = -Math.PI / 2;
  m.position.set(cx, y, cz);
  g.add(m);
  return m;
}

/** A ring of snowy peaks round a venue: one merged mesh, unfogged, hazy blue to white. */
function mountains(g: THREE.Group, cx: number, cz: number, y: number, seed: number): void {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const parts: THREE.BufferGeometry[] = [];
  const rock = new THREE.Color(0x8ea6c4), snow = new THREE.Color(0xf4f8ff), haze = new THREE.Color(0xc3d6ec);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rnd() * 0.2;
    const r = 520 + rnd() * 160, h = 110 + rnd() * 150, w = 120 + rnd() * 110;
    const geo = new THREE.ConeGeometry(w, h, 7, 3);
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    const cols: number[] = [];
    const c = new THREE.Color();
    for (let k = 0; k < pos.count; k++) {
      const yy = pos.getY(k) / h + 0.5;
      // jagged ridges: push the vertices a little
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
  const m = mesh(merged, new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, flatShading: true }), 'none');
  g.add(m);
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

/** Snowy trees (holiday kit) as instanced forests. */
function forest(g: THREE.Group, at: Placement[]): void {
  const keys = ['treeA', 'treeB', 'treeC'];
  keys.forEach((k, i) => g.add(instanced(k, at.filter((_, j) => j % keys.length === i))));
}

function flagRow(g: THREE.Group, xs: number[], z: number, y: number, scale = 3.2, rot = Math.PI / 2): void {
  xs.forEach((x, i) => {
    const f = prop(i % 2 ? 'flagGreen' : 'flagRed', scale, x, z, rot);
    f.position.y = y;
    g.add(f);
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

/** The house (rings) painted on a sheet's ice. */
function houseTex(): THREE.Texture {
  return canvasTex('house', 256, 256, (c) => {
    c.clearRect(0, 0, 256, 256);
    const rings: [number, string][] = [[1, '#2f62c8'], [0.6667, '#ffffff'], [0.3333, '#e8453c'], [0.082, '#ffffff']];
    for (const [r, col] of rings) {
      c.beginPath();
      c.arc(128, 128, 126 * r, 0, Math.PI * 2);
      c.fillStyle = col;
      c.fill();
    }
    c.fillStyle = 'rgba(30,40,70,0.8)';
    c.fillRect(0, 127, 256, 2);
    c.fillRect(127, 0, 2, 256);
  });
}

export interface Rink {
  group: THREE.Group;
  crowds: Crowd[];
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
  g.position.copy(VENUE_AT.rink);
  const crowds: Crowd[] = [];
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
  // the infield: snow with three curling sheets cut out of it
  const infield = new THREE.Shape(ovalShapePts(-4.8));
  const sheetW = SHEET_HALF * 2, sheetL = BACK_X - HACK_X + 4;
  for (const z of SHEET_Z) {
    const x0 = SHEET_X0 - 2, x1 = SHEET_X0 - 2 + sheetL, y0 = -(z - SHEET_HALF), y1 = -(z + SHEET_HALF);
    infield.holes.push(new THREE.Path([new THREE.Vector2(x0, y1), new THREE.Vector2(x0, y0), new THREE.Vector2(x1, y0), new THREE.Vector2(x1, y1)]));
  }
  g.add(flatShape(infield, snowMat(200, 60, 8, 0xf6f9fd), 0.006));
  // outside the rink: snow with the oval cut out
  const outside = new THREE.Shape([new THREE.Vector2(-260, 200), new THREE.Vector2(-260, -200), new THREE.Vector2(260, -200), new THREE.Vector2(260, 200)]);
  outside.holes.push(new THREE.Path(ovalShapePts(4.8).reverse()));
  g.add(flatShape(outside, snowMat(520, 400, 10), 0.006));
  // the curling sheets: ice, the house, the lines, the hacks
  for (const z of SHEET_Z) {
    const sh = mesh(new THREE.PlaneGeometry(sheetL, sheetW), iceMat(0.5, 0xf4f9ff), 'receive');
    sh.rotation.x = -Math.PI / 2;
    sh.position.set(SHEET_X0 - 2 + sheetL / 2, 0.004, z);
    g.add(sh);
    const house = mesh(new THREE.PlaneGeometry(HOUSE_R * 2, HOUSE_R * 2), new THREE.MeshBasicMaterial({ map: houseTex(), transparent: true, opacity: 0.88, depthWrite: false }), 'none');
    house.rotation.x = -Math.PI / 2;
    house.position.set(SHEET_X0 + TEE_X, 0.012, z);
    g.add(house);
    for (const [x, col, w] of [[FAR_HOG, 0xe8453c, 0.12], [BACK_X, 0x16325c, 0.06], [HACK_X + 6.4, 0xe8453c, 0.12]] as const) {
      const ln = mesh(new THREE.PlaneGeometry(w, sheetW), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, depthWrite: false }), 'none');
      ln.rotation.x = -Math.PI / 2;
      ln.position.set(SHEET_X0 + x, 0.013, z);
      g.add(ln);
    }
    // the centre line and the sheet's side boards
    const cl = mesh(new THREE.PlaneGeometry(sheetL - 2, 0.03), new THREE.MeshBasicMaterial({ color: 0x16325c, transparent: true, opacity: 0.45, depthWrite: false }), 'none');
    cl.rotation.x = -Math.PI / 2;
    cl.position.set(SHEET_X0 - 2 + sheetL / 2, 0.013, z);
    g.add(cl);
    for (const s of [-1, 1]) g.add(box(sheetL, 0.12, 0.1, 0x2f62c8, SHEET_X0 - 2 + sheetL / 2, 0.06, z + s * (SHEET_HALF + 0.05), 'receive'));
    g.add(box(0.25, 0.08, 0.5, 0x16325c, SHEET_X0 + HACK_X - 0.2, 0.04, z, 'receive'));
  }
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
  for (const z of [OVAL_R + 5.4, -OVAL_R - 5.4]) boards(g, -OVAL_HALF, OVAL_HALF, z, cup, 0, z > 0 ? Math.PI : 0);
  // the stands: behind the home straight (seen from the infield) and the back straight
  const near = stand(g, -50, 50, OVAL_R + 9, 8, 1);
  crowds.push(new Crowd(g, near, Math.PI));
  const far = stand(g, -40, 40, -OVAL_R - 9, 7, -1);
  crowds.push(new Crowd(g, far, 0));
  // light posts, flags and banner towers
  for (const x of [-OVAL_HALF - 20, OVAL_HALF + 20]) for (const z of [-38, 38]) g.add(prop('light', 14, x, z, z > 0 ? Math.PI : 0));
  flagRow(g, [-45, -30, -15, 0, 15, 30, 45], OVAL_R + 21, 7.6, 3.2, Math.PI / 2);
  for (const x of [FINISH_X - 1.2, FINISH_X + 1.2]) g.add(prop(x < FINISH_X ? 'towerRed' : 'towerGreen', 4, x, OVAL_R + 6.6, 0));
  // winter dressing round the rink: snowmen, lanterns, snow piles, a sled
  g.add(prop('snowman', 2.6, -OVAL_HALF - 40, 14, 1.2), prop('snowman', 2.4, OVAL_HALF + 38, -16, -1.6));
  for (const x of [-70, -40, 40, 70]) g.add(prop('lantern', 2.4, x, OVAL_R + 7.2, 0));
  g.add(prop('sledKit', 2.2, -OVAL_HALF - 34, 20, 0.6), prop('pile', 6, OVAL_HALF + 44, 10, 0.4), prop('pile', 5, -OVAL_HALF - 46, -8, 1.8));
  // trees round the venue (clear of the stands)
  const trees: Placement[] = [];
  for (let i = 0; i < 90; i++) {
    const a = Math.random() * Math.PI * 2, r = 135 + Math.random() * 90;
    const x = Math.cos(a) * r * 1.3, z = Math.sin(a) * r * 0.9;
    trees.push({ x, z, s: 7 + Math.random() * 5, r: Math.random() * 6 });
  }
  for (let i = 0; i < 24; i++) {
    const side = i % 2 ? 1 : -1;
    trees.push({ x: side * (OVAL_HALF + OVAL_R + 18 + Math.random() * 30), z: (Math.random() - 0.5) * 90, s: 6 + Math.random() * 4, r: Math.random() * 6 });
  }
  forest(g, trees);
  mountains(g, 0, 0, 0, 7);
  const podium = buildPodium();
  podium.position.set(34, 0, 9);
  g.add(podium);
  batchBoxes(g);
  return { group: g, crowds, mirror, podium };
}

// ------------------------------------------------------------------ the ski jump

export interface Jump {
  group: THREE.Group;
  crowds: Crowd[];
  /** Height of the lip above the outrun (venue y of physics y = 0). */
  lipY: number;
}

/** Venue coordinates of a ski jump physics point (x forward, y up from the lip; z across). */
export function jumpPoint(j: Jump, x: number, y: number, z = 0): THREE.Vector3 {
  return new THREE.Vector3(x, y + j.lipY, z);
}

function buildJump(cup: string): Jump {
  const g = new THREE.Group();
  g.position.copy(VENUE_AT.jump);
  const crowds: Crowd[] = [];
  const outrunY = hillY(HILL_END);
  const lipY = -outrunY;
  // ---- the hill: one terrain strip from behind the in-run to the outrun, 180 m across, the
  // landing hill 34 m wide in its middle (a shallow bowl), the ground beside it rising gently
  const W = 34, top = inrunAt(0), mid = inrunAt(INRUN_LEN), lip = inrunAt(INRUN_LEN + TABLE_LEN);
  const inrunY = (x: number): number => {
    let d = 0;
    while (d < INRUN_LEN + TABLE_LEN && inrunAt(d).x < x) d += 0.5;
    return inrunAt(d).y;
  };
  const terrainY = (x: number, z: number): number => {
    const az = Math.abs(z);
    const bowl = az < W / 2 ? Math.pow(az / (W / 2), 3) * 1.6 : 1.6 + (az - W / 2) * 0.16;
    if (x <= 0) return Math.min(inrunY(Math.max(x, top.x)) - 3.2, hillY(0)) + lipY + bowl * 0.6 + Math.max(0, top.x - x) * 0.4;
    return hillY(Math.min(x, HILL_END)) + lipY + bowl;
  };
  const xs: number[] = [];
  for (let x = top.x - 40; x <= HILL_END + 90; x += x < -2 ? 4 : x < 30 ? 1 : 2.5) xs.push(x);
  const zs: number[] = [];
  for (let z = -90; z <= 90.01; z += z < -24 || z >= 24 ? 11 : 2) zs.push(z);
  const geo = new THREE.PlaneGeometry(1, 1, xs.length - 1, zs.length - 1);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const col = i % xs.length, row = Math.floor(i / xs.length);
    const x = xs[col], z = zs[row];
    pos.setXYZ(i, x, terrainY(x, z), z);
    uv.setXY(i, (x < 0 ? x : hillS(Math.min(x, HILL_END)) + Math.max(0, x - HILL_END)) / 10, z / 10);
  }
  geo.computeVertexNormals();
  const hillTex = snowTex().clone();
  hillTex.needsUpdate = true;
  hillTex.wrapS = hillTex.wrapT = THREE.RepeatWrapping;
  const hill = mesh(geo, new THREE.MeshLambertMaterial({ map: hillTex, side: THREE.DoubleSide }), 'receive');
  g.add(hill);
  // distance lines across the hill every 10 m, the K-point red, the hill size green
  for (let d = 50; d <= 120; d += 5) {
    let x = 0;
    while (hillS(x) < d && x < HILL_END) x += 0.25;
    const k = d === K_POINT, hs = d === HILL_SIZE;
    if (d % 10 && !k && !hs) continue;
    const a = Math.atan2(hillY(x + 0.5) - hillY(x - 0.5), 1);
    const ln = mesh(new THREE.PlaneGeometry(k || hs ? 0.35 : 0.14, W - 4), new THREE.MeshBasicMaterial({ color: k ? 0xe8453c : hs ? 0x2f9a6a : 0x6f8fc0, transparent: true, opacity: 0.85, depthWrite: false }), 'none');
    ln.rotation.x = -Math.PI / 2;
    const holder = new THREE.Group();
    holder.add(ln);
    holder.rotation.z = a;
    holder.position.set(x, hillY(x) + lipY + 0.06, 0);
    g.add(holder);
    // the distance on a board at the hill's side
    const tex = canvasTex('dist' + d, 128, 64, (c) => {
      c.fillStyle = k ? '#e8453c' : hs ? '#2f9a6a' : '#16325c';
      c.fillRect(0, 0, 128, 64);
      c.fillStyle = '#ffffff';
      fitText(c, k ? `K ${d}` : hs ? `HS ${d}` : String(d), 64, 34, 40, 118);
    });
    for (const s of [-1, 1]) {
      const b = mesh(new THREE.PlaneGeometry(2.2, 1.1), new THREE.MeshLambertMaterial({ map: tex }), 'none');
      b.position.set(x, terrainY(x, s * (W / 2 + 0.4)) + 2.2, s * (W / 2 + 0.4));
      b.rotation.y = s > 0 ? Math.PI : 0;
      g.add(b);
    }
  }
  // fences along both sides of the hill
  const fence: Placement[] = [];
  for (let x = 2; x < HILL_END + 60; x += 2) for (const s of [-1, 1]) fence.push({ x, y: terrainY(x, s * (W / 2 + 0.2)), z: s * (W / 2 + 0.2), s: 2, r: 0 });
  g.add(instanced('fence', fence, false));
  // ---- the in-run on its tower, the table and the start gate
  const deckMat = lambert(0xdfe7f2);
  const ramp = (a: { x: number; y: number }, b: { x: number; y: number }) => {
    const len = Math.hypot(b.x - a.x, b.y - a.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
    const deck = mesh(new THREE.BoxGeometry(len + 0.3, 0.5, 3.4), deckMat, 'both');
    deck.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + lipY - 0.25, 0);
    deck.rotation.z = ang;
    g.add(deck);
    // the icy tracks and the side rails
    for (const z of [-0.45, 0.45]) {
      const tr = mesh(new THREE.BoxGeometry(len, 0.04, 0.32), lambert(0xa9cdee), 'receive');
      tr.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + lipY + 0.02, z);
      tr.rotation.z = ang;
      g.add(tr);
    }
    for (const z of [-1.75, 1.75]) {
      const rail = mesh(new THREE.BoxGeometry(len, 0.8, 0.14), lambert(0x2f62c8), 'cast');
      rail.position.set((a.x + b.x) / 2, (a.y + b.y) / 2 + lipY + 0.3, z);
      rail.rotation.z = ang;
      g.add(rail);
    }
  };
  ramp(top, mid);
  ramp(mid, lip);
  // posts under the ramp down to the hillside
  for (let d = 4; d < INRUN_LEN + TABLE_LEN - 2; d += 8) {
    const p = inrunAt(d);
    const y0 = terrainY(p.x, 1.4);
    const h = p.y + lipY - 0.5 - y0;
    if (h > 0.2) for (const z of [-1.4, 1.4]) g.add(box(0.45, h, 0.45, 0x8ea6c4, p.x, y0 + h / 2, z, 'cast'));
  }
  // the start house at the top
  g.add(box(5, 4, 5, 0x2f62c8, top.x - 11, top.y + lipY + 1.5, 0, 'cast'));
  g.add(box(5.6, 0.6, 5.6, 0xf3f6fa, top.x - 11, top.y + lipY + 3.8, 0, 'cast'));
  g.add(box(9, 0.5, 3.4, 0xdfe7f2, top.x - 4.5, top.y + lipY - 0.25, 0, 'both'));
  // the judges' tower beside the landing hill
  const jy = terrainY(92, -W / 2 - 9);
  g.add(box(4, 10, 6, 0xdfe7f2, 92, jy + 5, -W / 2 - 9, 'cast'));
  g.add(box(4.4, 2.2, 6.4, 0x16325c, 92, jy + 9.5, -W / 2 - 9, 'cast'));
  // ---- the outrun: stands either side, boards, flags, a banner over it
  const oy = 0;
  const left = stand(g, HILL_END + 8, HILL_END + 56, -W / 2 - 3, 7, -1, oy);
  crowds.push(new Crowd(g, left, 0));
  const right = stand(g, HILL_END + 8, HILL_END + 56, W / 2 + 3, 7, 1, oy);
  crowds.push(new Crowd(g, right, Math.PI));
  boards(g, HILL_END - 20, HILL_END + 60, -W / 2 + 0.2, cup, 0);
  boards(g, HILL_END - 20, HILL_END + 60, W / 2 - 0.2, cup, 0, Math.PI);
  flagRow(g, [HILL_END + 12, HILL_END + 24, HILL_END + 36, HILL_END + 48], -W / 2 - 14, 6, 3.4, 0);
  g.add(prop('towerRed', 5, HILL_END + 4, -W / 2 + 2, 0), prop('towerGreen', 5, HILL_END + 4, W / 2 - 2, 0));
  g.add(prop('snowman', 2.6, HILL_END + 62, -6, -1.8), prop('lantern', 2.6, HILL_END + 6, -W / 2 + 1, 0), prop('lantern', 2.6, HILL_END + 6, W / 2 - 1, 0));
  // ---- ground beyond the outrun and trees on both sides of the hill
  ground(g, 700, 500, 200, 0, -0.05);
  const trees: Placement[] = [];
  for (let i = 0; i < 170; i++) {
    const x = top.x - 30 + Math.random() * (HILL_END + 120 - top.x), s = Math.random() < 0.5 ? -1 : 1;
    const z = s * (W / 2 + 6 + Math.random() * 62);
    if (x > HILL_END + 4 && Math.abs(z) < W / 2 + 18) continue;
    trees.push({ x, y: terrainY(x, z) - 0.4, z, s: 7 + Math.random() * 5, r: Math.random() * 6 });
  }
  forest(g, trees);
  mountains(g, 60, 0, 0, 11);
  batchBoxes(g);
  g.visible = false;
  return { group: g, crowds, lipY };
}

// ------------------------------------------------------------------ the bobsleigh chute

export interface Chute {
  group: THREE.Group;
  crowds: Crowd[];
  /** The glowing guide line along the chute. */
  line: THREE.Mesh;
}

/** The chute's cross-section height at u (−1..1 across, + left): a U, the lip at |u| = limit. */
export const chuteProfile = (u: number): number => 0.62 * u * u;

/** Left (+ u) direction of the chute at heading a. */
const leftOf = (a: number): THREE.Vector3 => new THREE.Vector3(Math.sin(a), 0, -Math.cos(a));

/** A point on the chute's ice at s and u, lifted `h` off it, in venue coordinates. */
export function chutePoint(s: number, u: number, h = 0): THREE.Vector3 {
  const i = Math.max(0, Math.min(CHUTE_PTS.length - 1.001, s));
  const i0 = Math.floor(i), k = i - i0;
  const a = CHUTE_PTS[i0], b = CHUTE_PTS[Math.min(CHUTE_PTS.length - 1, i0 + 1)];
  const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k, hd = a.a + (b.a - a.a) * k;
  const l = leftOf(hd);
  return new THREE.Vector3(x + l.x * u * CHUTE_HALF, y + chuteProfile(u) + h, z + l.z * u * CHUTE_HALF);
}

function buildChute(cup: string): Chute {
  const g = new THREE.Group();
  g.position.copy(VENUE_AT.bob);
  const crowds: Crowd[] = [];
  const N = CHUTE_PTS.length;
  const U = 9; // cross-section points from −1 to +1 (scaled to each side's wall)
  const inner: number[] = [], outer: number[] = [], uvs: number[] = [], ouvs: number[] = [], cols: number[] = [];
  // the ice is shaded across the U: a pale floor, cooler blue up the walls, so the run reads as a
  // channel and not a flat road
  const floorC = new THREE.Color(0xffffff), wallC = new THREE.Color(0x8fb6e0), tmpC = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const p = CHUTE_PTS[i];
    const lim = wallLimit(i);
    const l = leftOf(p.a);
    for (let j = 0; j <= U; j++) {
      const t = j / U * 2 - 1;
      const u = t < 0 ? t * lim.right : t * lim.left;
      const y = p.y + chuteProfile(u);
      inner.push(p.x + l.x * u * CHUTE_HALF, y, p.z + l.z * u * CHUTE_HALF);
      uvs.push(j / U, i / 6);
      tmpC.copy(floorC).lerp(wallC, Math.min(1, Math.pow(Math.abs(u), 1.5) * 0.62));
      cols.push(tmpC.r, tmpC.g, tmpC.b);
      // the outer shell: wider and a little higher (the wall's thickness), down to the ground
      const ou = u * 1.12;
      outer.push(p.x + l.x * ou * CHUTE_HALF, y + 0.18 * Math.abs(t) - (Math.abs(t) < 0.999 ? 0.35 : 0) , p.z + l.z * ou * CHUTE_HALF);
      ouvs.push(j / U, i / 6);
    }
  }
  const idx: number[] = [];
  for (let i = 0; i < N - 1; i++) {
    for (let j = 0; j < U; j++) {
      const a = i * (U + 1) + j, b = a + 1, c = a + U + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const mk = (verts: number[], uv: number[]) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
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
    for (let i = 0; i < 20; i++) { c.beginPath(); const x = Math.random() * 64; c.moveTo(x, 0); c.lineTo(x + (Math.random() - 0.5) * 6, 256); c.stroke(); }
  }, [1, 1]);
  const iceGeo = mk(inner, uvs);
  iceGeo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const ice = mesh(iceGeo, new THREE.MeshStandardMaterial({ map: iceTex, vertexColors: true, roughness: 0.15, metalness: 0, side: THREE.DoubleSide }), 'receive');
  g.add(ice);
  const shell = mesh(mk(outer, ouvs), new THREE.MeshLambertMaterial({ color: 0xdbe6f2, side: THREE.DoubleSide }), 'both');
  g.add(shell);
  // a raised coping along both wall tops, blue on the left and red on the right: it rises from
  // the lip of the ice, runs flat over the wall and drops to the outer shell, so the walls have a
  // lit top and a shaded face
  const COPE: [number, number][] = [[0, 0], [0.01, 0.3], [0.1, 0.32], [0.12, 0.18]];
  for (const side of [1, -1]) {
    const pts: number[] = [];
    for (let i = 0; i < N; i++) {
      const p = CHUTE_PTS[i], lim = wallLimit(i), l = leftOf(p.a);
      const u = side > 0 ? lim.left : -lim.right;
      const y = p.y + chuteProfile(u);
      for (const [du, dy] of COPE) {
        const w = u * (1 + du);
        pts.push(p.x + l.x * w * CHUTE_HALF, y + dy, p.z + l.z * w * CHUTE_HALF);
      }
    }
    const K = COPE.length, lidx: number[] = [];
    for (let i = 0; i < N - 1; i++) {
      for (let k = 0; k < K - 1; k++) {
        const a = i * K + k, b = a + 1, c = a + K, d = c + 1;
        lidx.push(a, c, b, b, c, d);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    geo.setIndex(lidx);
    geo.computeVertexNormals();
    g.add(mesh(geo, new THREE.MeshLambertMaterial({ color: side > 0 ? 0x2f62c8 : 0xe8453c, side: THREE.DoubleSide }), 'cast'));
  }
  // the guide line: a soft glowing strip along the best line (the reference run's bank line)
  const lp: number[] = [], luv: number[] = [];
  for (let i = PUSH_ZONE; i < Math.min(N, CHUTE_LEN + 1); i++) {
    const u = bobLine(i);
    for (const du of [-0.09, 0.09]) {
      const q = chutePoint(i, u + du, 0.03);
      lp.push(q.x, q.y, q.z);
      luv.push(du < 0 ? 0 : 1, i / 4);
    }
  }
  const lidx: number[] = [];
  for (let i = 0; i < lp.length / 6 - 1; i++) { const a = i * 2; lidx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const lgeo = new THREE.BufferGeometry();
  lgeo.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  lgeo.setAttribute('uv', new THREE.Float32BufferAttribute(luv, 2));
  lgeo.setIndex(lidx);
  const dash = canvasTex('dash', 16, 64, (c) => { c.fillStyle = 'rgba(80,220,255,0.95)'; c.fillRect(0, 0, 16, 40); c.fillStyle = 'rgba(80,220,255,0.25)'; c.fillRect(0, 40, 16, 24); }, [1, 1]);
  const line = mesh(lgeo, new THREE.MeshBasicMaterial({ map: dash, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }), 'none');
  line.renderOrder = 3;
  g.add(line);
  // ---- terrain under the chute: a height field that follows its descent
  const minX = Math.min(...CHUTE_PTS.map((p) => p.x)) - 120, maxX = Math.max(...CHUTE_PTS.map((p) => p.x)) + 120;
  const minZ = Math.min(...CHUTE_PTS.map((p) => p.z)) - 120, maxZ = Math.max(...CHUTE_PTS.map((p) => p.z)) + 120;
  const GW = 70, GD = 70;
  const tgeo = new THREE.PlaneGeometry(maxX - minX, maxZ - minZ, GW, GD);
  tgeo.rotateX(-Math.PI / 2);
  const tpos = tgeo.getAttribute('position') as THREE.BufferAttribute;
  const heightAt = (x: number, z: number): number => {
    let best = Infinity, by = 0;
    for (let i = 0; i < N; i += 3) {
      const p = CHUTE_PTS[i], d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) { best = d; by = p.y; }
    }
    return by - 1.2 - Math.sqrt(best) * 0.05;
  };
  for (let i = 0; i < tpos.count; i++) {
    const x = tpos.getX(i) + (minX + maxX) / 2, z = tpos.getZ(i) + (minZ + maxZ) / 2;
    tpos.setXYZ(i, x, heightAt(x, z), z);
  }
  tgeo.computeVertexNormals();
  g.add(mesh(tgeo, snowMat(maxX - minX, maxZ - minZ, 12), 'receive'));
  // trees beside the chute (on the terrain), clear of it
  const trees: Placement[] = [];
  for (let i = 0; i < 220; i++) {
    const p = CHUTE_PTS[(Math.random() * (N - 1)) | 0], l = leftOf(p.a), side = Math.random() < 0.5 ? -1 : 1;
    const off = 7 + Math.random() * 60;
    const x = p.x + l.x * off * side, z = p.z + l.z * off * side;
    let near = false;
    for (let k = 0; k < N; k += 4) if ((CHUTE_PTS[k].x - x) ** 2 + (CHUTE_PTS[k].z - z) ** 2 < 36) { near = true; break; }
    if (near) continue;
    trees.push({ x, y: heightAt(x, z) - 0.3, z, s: 7 + Math.random() * 5, r: Math.random() * 6 });
  }
  forest(g, trees);
  // ---- the start house and the finish: stands, a banner, flags
  const st = CHUTE_PTS[0];
  // the start house: light walls, a blue roof, the doorway the chute leaves by and the cup's banner
  g.add(box(7, 4, 8, 0xe6edf6, st.x - 6, st.y + 1.6, st.z, 'cast'));
  g.add(box(7.6, 0.6, 8.6, 0x2f62c8, st.x - 6, st.y + 3.9, st.z, 'cast'));
  g.add(box(0.08, 2.3, 3.4, 0x0b1830, st.x - 2.48, st.y + 0.75, st.z, 'none'));
  const startTex = canvasTex('bobstart:' + cup, 256, 48, (c) => {
    c.fillStyle = '#16325c'; c.fillRect(0, 0, 256, 48);
    c.fillStyle = '#ffffff'; fitText(c, cup, 128, 26, 30, 236);
  });
  const startBanner = mesh(new THREE.PlaneGeometry(5.6, 1.05), new THREE.MeshLambertMaterial({ map: startTex }), 'none');
  startBanner.position.set(st.x - 2.45, st.y + 2.75, st.z);
  startBanner.rotation.y = Math.PI / 2;
  g.add(startBanner);
  const fin = CHUTE_PTS[Math.floor(CHUTE_LEN)];
  const fl = leftOf(fin.a);
  const fdir = new THREE.Vector3(Math.cos(fin.a), 0, Math.sin(fin.a));
  for (const side of [-1, 1]) {
    const c = new THREE.Vector3(fin.x, fin.y, fin.z).addScaledVector(fl, side * 3.6);
    g.add(prop(side > 0 ? 'towerRed' : 'towerGreen', 5, c.x, c.z, -fin.a));
    g.children[g.children.length - 1].position.y = fin.y;
  }
  const finishTex = canvasTex('bobfinish:' + cup, 256, 64, (c) => {
    c.fillStyle = '#16325c'; c.fillRect(0, 0, 256, 64);
    c.fillStyle = '#ffffff'; fitText(c, cup, 128, 34, 40, 240);
  });
  const banner = mesh(new THREE.PlaneGeometry(7.5, 1.4), new THREE.MeshLambertMaterial({ map: finishTex, side: THREE.DoubleSide }), 'cast');
  banner.position.set(fin.x, fin.y + 5.4, fin.z);
  banner.rotation.y = -fin.a + Math.PI / 2;
  g.add(banner);
  // stands along the finish straight's outer side
  const sAt = CHUTE_PTS[Math.floor(CHUTE_LEN - 40)];
  const sg = new THREE.Group();
  const seats = stand(sg, -22, 22, 5, 6, 1, 0);
  sg.position.set(sAt.x, sAt.y - 1, sAt.z);
  sg.rotation.y = -sAt.a;
  crowds.push(new Crowd(sg, seats, Math.PI));
  batchBoxes(sg);
  g.add(sg);
  void fdir;
  mountains(g, (minX + maxX) / 2, (minZ + maxZ) / 2, Math.min(...CHUTE_PTS.map((p) => p.y)) - 10, 23);
  batchBoxes(g);
  g.visible = false;
  return { group: g, crowds, line };
}

// ------------------------------------------------------------------ the giant slalom

export interface Slope {
  group: THREE.Group;
  crowds: Crowd[];
}

/** Height of the slalom slope at x (it falls along +x, flat past the finish). */
export function slopeY(x: number): number {
  const fx = Math.min(x, SLALOM_LEN + 4);
  return -Math.tan(SLOPE_ANGLE) * fx + (x > SLALOM_LEN + 4 ? 0 : 0);
}

function buildSlope(cup: string): Slope {
  const g = new THREE.Group();
  g.position.copy(VENUE_AT.slalom);
  const crowds: Crowd[] = [];
  const x0 = -40, x1 = SLALOM_LEN + 90, W = 90;
  const geo = new THREE.PlaneGeometry(x1 - x0, W, 60, 8);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + (x0 + x1) / 2, z = pos.getZ(i);
    const edge = Math.max(0, Math.abs(z) - 20) * 0.35;
    pos.setXYZ(i, x, slopeY(x) + edge, z);
  }
  geo.computeVertexNormals();
  // groomed corduroy lines down the piste
  const cord = canvasTex('corduroy', 128, 128, (c) => {
    c.fillStyle = '#f4f8fd'; c.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 4) { c.fillStyle = 'rgba(160,185,220,0.18)'; c.fillRect(0, y, 128, 1.5); }
    for (let i = 0; i < 500; i++) { c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(Math.random() * 128, Math.random() * 128, 2, 1); }
  }, [1, 1]);
  const ct = cord.clone();
  ct.needsUpdate = true;
  ct.repeat.set((x1 - x0) / 8, W / 8);
  ct.rotation = Math.PI / 2;
  g.add(mesh(geo, new THREE.MeshLambertMaterial({ map: ct }), 'receive'));
  // the gates: two poles and a panel each, red and blue in turn (instanced by colour)
  const poleGeo = new THREE.CylinderGeometry(0.035, 0.035, 1.9, 6);
  const panelGeo = new THREE.BoxGeometry(0.05, 0.75, 1.1);
  for (const [colour, odd] of [[0xe8453c, 0], [0x2f62c8, 1]] as const) {
    const ids = Array.from({ length: GATES }, (_, i) => i).filter((i) => i % 2 === odd);
    const poles = new THREE.InstancedMesh(poleGeo, lambert(colour), ids.length * 4);
    const panels = new THREE.InstancedMesh(panelGeo, lambert(colour), ids.length * 2);
    poles.userData.ownMaterial = panels.userData.ownMaterial = true;
    poles.castShadow = panels.castShadow = true;
    const m4 = new THREE.Matrix4();
    ids.forEach((i, k) => {
      const x = gateX(i), z = GATE_Z[i], y = slopeY(x);
      [-GATE_HALF, GATE_HALF].forEach((dz, s) => {
        // each side of the gate: two poles with a panel between them
        poles.setMatrixAt(k * 4 + s * 2, m4.makeTranslation(x, y + 0.95, z + dz - 0.5 * Math.sign(dz)));
        poles.setMatrixAt(k * 4 + s * 2 + 1, m4.makeTranslation(x, y + 0.95, z + dz + 0.5 * Math.sign(dz)));
        panels.setMatrixAt(k * 2 + s, m4.makeTranslation(x, y + 1.3, z + dz));
      });
    });
    g.add(poles, panels);
  }
  // safety nets along both sides
  const nets: Placement[] = [];
  for (let x = -10; x < SLALOM_LEN + 10; x += 2) for (const s of [-1, 1]) nets.push({ x, y: slopeY(x), z: s * (COURSE_HALF + 0.8), s: 2, r: 0 });
  const netMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 1.4, 0.05), new THREE.MeshLambertMaterial({ color: 0xf08a24, transparent: true, opacity: 0.75 }), nets.length);
  netMesh.userData.ownMaterial = true;
  const m4 = new THREE.Matrix4();
  nets.forEach((n, i) => netMesh.setMatrixAt(i, m4.makeTranslation(n.x, (n.y ?? 0) + 0.7, n.z)));
  g.add(netMesh);
  // the start hut and the finish arch, stands and boards in the finish area
  g.add(box(5, 3.4, 6, 0x2f62c8, -13, slopeY(-13) + 1.5, 0, 'cast'));
  g.add(box(5.6, 0.5, 6.6, 0xf3f6fa, -13, slopeY(-13) + 3.4, 0, 'cast'));
  const fx = SLALOM_LEN, fy = slopeY(fx);
  for (const s of [-1, 1]) {
    const t = prop(s > 0 ? 'towerRed' : 'towerGreen', 6, fx, s * 8, 0);
    t.position.y = fy;
    g.add(t);
  }
  const finTex = canvasTex('slalomfinish:' + cup, 512, 64, (c) => {
    c.fillStyle = '#e8453c'; c.fillRect(0, 0, 512, 64);
    c.fillStyle = '#ffffff'; fitText(c, cup, 256, 34, 40, 490);
  });
  const red = lambert(0xe8453c), fin = new THREE.MeshLambertMaterial({ map: finTex });
  const arch = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.4, 16), [fin, fin, red, red, red, red]);
  arch.castShadow = true;
  arch.position.set(fx, fy + 6.6, 0);
  g.add(arch);
  const sgL = stand(g, fx + 14, fx + 64, -COURSE_HALF - 6, 7, -1, fy);
  crowds.push(new Crowd(g, sgL, 0));
  const sgR = stand(g, fx + 14, fx + 64, COURSE_HALF + 6, 7, 1, fy);
  crowds.push(new Crowd(g, sgR, Math.PI));
  boards(g, fx - 30, fx + 70, -COURSE_HALF - 1.6, cup, fy);
  boards(g, fx - 30, fx + 70, COURSE_HALF + 1.6, cup, fy, Math.PI);
  g.add(prop('snowman', 2.6, fx + 30, 0, -Math.PI / 2));
  g.children[g.children.length - 1].position.y = fy;
  // trees on the slope's sides, falling with it
  const trees: Placement[] = [];
  for (let i = 0; i < 260; i++) {
    const x = -40 + Math.random() * (SLALOM_LEN + 120), s = Math.random() < 0.5 ? -1 : 1;
    const z = s * (COURSE_HALF + 5 + Math.random() * 40);
    if (x > SLALOM_LEN + 8 && Math.abs(z) < COURSE_HALF + 20) continue;
    trees.push({ x, y: slopeY(x) + Math.max(0, Math.abs(z) - 20) * 0.35 - 0.3, z, s: 7 + Math.random() * 5, r: Math.random() * 6 });
  }
  forest(g, trees);
  mountains(g, SLALOM_LEN / 2, 0, slopeY(SLALOM_LEN) - 20, 31);
  batchBoxes(g);
  g.visible = false;
  return { group: g, crowds };
}

// ------------------------------------------------------------------ all of it

export interface Venues {
  rink: Rink;
  jump: Jump;
  chute: Chute;
  slope: Slope;
  sky: THREE.Mesh;
  /** Every crowd with the venue it sits in (only the visible ones move). */
  crowds: { venue: THREE.Group; crowd: Crowd }[];
}

export function buildVenues(scene: THREE.Scene, cup: string, which: 'all' | 'rink' = 'all'): Venues {
  const sky = skyDome(scene);
  const rink = buildRink(cup);
  scene.add(rink.group);
  const crowds = rink.crowds.map((c) => ({ venue: rink.group, crowd: c }));
  let jump: Jump, chute: Chute, slope: Slope;
  if (which === 'all') {
    jump = buildJump(cup);
    chute = buildChute(cup);
    slope = buildSlope(cup);
    scene.add(jump.group, chute.group, slope.group);
    for (const v of [jump, chute, slope]) for (const c of v.crowds) crowds.push({ venue: v.group, crowd: c });
  } else {
    const empty = new THREE.Group();
    jump = { group: empty, crowds: [], lipY: 0 };
    chute = { group: empty, crowds: [], line: new THREE.Mesh() };
    slope = { group: empty, crowds: [] };
  }
  return { rink, jump, chute, slope, sky, crowds };
}
