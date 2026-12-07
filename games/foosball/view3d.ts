// The table in 3D: a warm wooden cabinet on a rug, green felt with white lines, chrome rods with
// rubber grips, toy figures in the two team colours, the ball, goal lights, confetti and the
// highlight under the rods a player steers. Everything is built from primitives and canvas
// textures here (no model files); World3D frees it all when the scene shuts down.
import { THREE, type World3D } from '@core/three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Sim, type Rod, type Team, HW, HL, GOAL_HW, GOAL_DEPTH, BALL_R, ROD_Y, ROLE_TRAVEL } from './sim';

export const TEAM_COLORS: [number, number] = [0xe8483c, 0x2f86e0];
export const TEAM_CSS: [string, string] = ['#ff6a5c', '#5aa8ff'];
const TEAM_DARK: [number, number] = [0xa82a22, 0x1d5aa8];

const WALL_T = 0.34;       // side wall thickness
const END_T = 0.3;         // end wall thickness
const WALL_H = 1.25;       // walls rise this far over the felt
const MOUTH_H = 0.55;      // height of the goal mouths
const BODY_H = 1.5;        // cabinet under the felt
const LEG_H = 3.6;
export const FLOOR_Y = -BODY_H - LEG_H;

const SKIN = 0xf2c49b;
const HAIR = [0x3b2416, 0x6b3d1f, 0xe0b04a, 0x222222, 0xb5532a];
const BOOT = 0x2b2b30;

// ---------------------------------------------------------------- textures
function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, repeat = false): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function rand(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

/** The felt: mown stripes between the rods and the white lines of a pitch. */
function feltTexture(): THREE.CanvasTexture {
  const PX = 80;   // pixels per table unit
  const w = Math.round(HW * 2 * PX), h = Math.round(HL * 2 * PX);
  return canvasTex(w, h, (c) => {
    c.fillStyle = '#2f9a4c';
    c.fillRect(0, 0, w, h);
    // stripes, one per rod gap
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? 'rgba(255,255,255,0.055)' : 'rgba(0,30,0,0.06)';
      c.fillRect(0, i * h / 8, w, h / 8);
    }
    const r = rand(7);
    for (let i = 0; i < 9000; i++) {
      c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r() * 0.05})` : `rgba(0,0,0,${r() * 0.07})`;
      c.fillRect(r() * w, r() * h, 1.5, 2.5);
    }
    const X = (x: number) => (x + HW) * PX, Z = (z: number) => (z + HL) * PX;
    c.strokeStyle = 'rgba(255,255,255,0.88)';
    c.lineWidth = 5;
    c.lineJoin = 'round';
    const m = 0.18;
    c.strokeRect(X(-HW + m), Z(-HL + m), (HW - m) * 2 * PX, (HL - m) * 2 * PX);
    c.beginPath(); c.moveTo(X(-HW + m), Z(0)); c.lineTo(X(HW - m), Z(0)); c.stroke();
    c.beginPath(); c.arc(X(0), Z(0), 1.05 * PX, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.9)';
    c.beginPath(); c.arc(X(0), Z(0), 7, 0, Math.PI * 2); c.fill();
    for (const s of [-1, 1]) {
      const zg = s * (HL - m);
      // penalty box, goal box and the arc
      c.strokeRect(X(-2.3), Math.min(Z(zg), Z(zg - s * 1.9)), 4.6 * PX, 1.9 * PX);
      c.strokeRect(X(-1.35), Math.min(Z(zg), Z(zg - s * 0.8)), 2.7 * PX, 0.8 * PX);
      c.beginPath();
      if (s > 0) c.arc(X(0), Z(zg - 1.35), 0.85 * PX, Math.PI * 1.22, Math.PI * 1.78, false);
      else c.arc(X(0), Z(zg + 1.35), 0.85 * PX, Math.PI * 0.22, Math.PI * 0.78, false);
      c.stroke();
      c.beginPath(); c.arc(X(0), Z(zg - s * 1.35), 5, 0, Math.PI * 2); c.fill();
    }
    // corner arcs
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      c.beginPath();
      c.arc(X(sx * (HW - m)), Z(sz * (HL - m)), 0.3 * PX, 0, Math.PI * 2);
      c.save(); c.clip(new Path2D(`M${X(-HW + m)} ${Z(-HL + m)}h${(HW - m) * 2 * PX}v${(HL - m) * 2 * PX}h${-(HW - m) * 2 * PX}z`)); c.stroke(); c.restore();
    }
    // a soft darkening toward the walls
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(0,0,0,0.16)'); g.addColorStop(0.08, 'rgba(0,0,0,0)');
    g.addColorStop(0.92, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.16)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
}

/** Honey-coloured wood grain (tiles). */
function woodTexture(): THREE.CanvasTexture {
  return canvasTex(256, 256, (c) => {
    c.fillStyle = '#c98b4e';
    c.fillRect(0, 0, 256, 256);
    const r = rand(3);
    for (let i = 0; i < 70; i++) {
      const y0 = r() * 256, amp = 1 + r() * 4, a = 0.05 + r() * 0.12;
      c.strokeStyle = r() < 0.7 ? `rgba(110,55,15,${a})` : `rgba(255,220,160,${a})`;
      c.lineWidth = 0.8 + r() * 2.2;
      c.beginPath();
      for (let x = -8; x <= 264; x += 8) {
        const y = y0 + Math.sin(x * 0.03 + i) * amp;
        if (x < 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.stroke();
    }
  }, true);
}

/** The ball: white with orange spots, so its roll shows. */
function ballTexture(): THREE.CanvasTexture {
  return canvasTex(256, 128, (c) => {
    c.fillStyle = '#fffaf0';
    c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#ff8a1f';
    for (const [x, y, rr] of [[32, 30, 14], [96, 64, 16], [160, 30, 14], [224, 64, 16], [64, 100, 13], [192, 100, 13], [128, 112, 9], [0, 64, 16], [256, 64, 16]]) {
      c.beginPath(); c.ellipse(x, y, rr, rr * 0.9, 0, 0, Math.PI * 2); c.fill();
    }
    c.fillRect(0, 0, 256, 6);
    c.fillRect(0, 122, 256, 6);
  });
}

/** A net for the back of the goals. */
function netTexture(): THREE.CanvasTexture {
  return canvasTex(64, 64, (c) => {
    c.fillStyle = '#1c1712';
    c.fillRect(0, 0, 64, 64);
    c.strokeStyle = 'rgba(255,255,255,0.55)';
    c.lineWidth = 2;
    for (let i = 0; i <= 64; i += 16) {
      c.beginPath(); c.moveTo(i, 0); c.lineTo(i, 64); c.stroke();
      c.beginPath(); c.moveTo(0, i); c.lineTo(64, i); c.stroke();
    }
  }, true);
}

/** A soft round glow (for lamps, highlights). */
function glowTexture(): THREE.CanvasTexture {
  return canvasTex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
}

/** A strip that fades out along its short side (the highlight under a steered rod). */
function stripTexture(): THREE.CanvasTexture {
  return canvasTex(8, 64, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 8, 64);
  });
}

/** The rug under the table: warm rings. */
function rugTexture(): THREE.CanvasTexture {
  return canvasTex(512, 512, (c) => {
    const cols = ['#e8604a', '#f3b54a', '#f7e0b5', '#5bb38a', '#f3b54a', '#e8604a', '#f7e0b5'];
    for (let i = 0; i < cols.length; i++) {
      c.fillStyle = cols[i];
      c.beginPath(); c.arc(256, 256, 256 - i * 34, 0, Math.PI * 2); c.fill();
    }
    const r = rand(11);
    for (let i = 0; i < 5000; i++) {
      c.fillStyle = `rgba(0,0,0,${r() * 0.06})`;
      c.fillRect(r() * 512, r() * 512, 2, 2);
    }
  });
}

// ---------------------------------------------------------------- the figure
type Part = THREE.BufferGeometry;
function tint(g: Part, color: number): Part {
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  if (g.index) return g.toNonIndexed();
  return g;
}

/**
 * One toy figure as a single mesh (vertex colours): the rod runs through its chest at y = 0, the
 * foot hangs at y = -0.81, the face looks along -z (team 1's figures are turned round).
 */
function figureGeometry(team: Team, hair: number): THREE.BufferGeometry {
  const shirt = TEAM_COLORS[team], dark = TEAM_DARK[team];
  const parts: Part[] = [];
  const add = (g: Part, color: number, x = 0, y = 0, z = 0) => { g.translate(x, y, z); parts.push(tint(g, color)); };
  add(new THREE.SphereGeometry(0.2, 14, 10), SKIN, 0, 0.45, 0);
  const cap = new THREE.SphereGeometry(0.214, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.52);
  cap.rotateX(0.32);
  add(cap, hair, 0, 0.47, 0.02);
  for (const s of [-1, 1]) {
    add(new THREE.SphereGeometry(0.034, 6, 5), 0x1a1a22, s * 0.075, 0.47, -0.18);
    add(new THREE.SphereGeometry(0.03, 6, 5), 0xff9a8a, s * 0.12, 0.4, -0.155);
  }
  add(new THREE.CylinderGeometry(0.19, 0.16, 0.5, 14), shirt, 0, 0, 0);
  add(new THREE.CylinderGeometry(0.196, 0.19, 0.07, 14), 0xffffff, 0, 0.13, 0);
  add(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 8), dark, 0, 0.25, 0);
  for (const s of [-1, 1]) {
    const arm = new THREE.CapsuleGeometry(0.06, 0.24, 3, 8);
    arm.rotateZ(s * 0.18);
    add(arm, shirt, s * 0.235, 0.0, 0);
    add(new THREE.SphereGeometry(0.06, 8, 6), SKIN, s * 0.27, -0.19, 0);
  }
  add(new THREE.CylinderGeometry(0.165, 0.175, 0.18, 14), 0xffffff, 0, -0.33, 0);
  add(new THREE.BoxGeometry(0.26, 0.12, 0.12), SKIN, 0, -0.48, 0);
  add(new THREE.BoxGeometry(0.27, 0.18, 0.13), dark, 0, -0.63, 0);
  add(new THREE.BoxGeometry(0.3, 0.16, 0.27), BOOT, 0, -0.81, -0.04);
  const g = mergeGeometries(parts, false)!;
  for (const p of parts) p.dispose();
  if (team === 1) g.rotateY(Math.PI);
  g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------- confetti
interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; ry: number; sx: number; sy: number; life: number }

class Confetti {
  readonly mesh: THREE.InstancedMesh;
  private bits: Bit[] = [];
  private dummy = new THREE.Object3D();
  private max = 220;

  constructor(parent: THREE.Object3D) {
    const geo = new THREE.PlaneGeometry(0.16, 0.09);
    const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(geo, mat, this.max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.setColorAt(0, new THREE.Color(0xffffff));
    parent.add(this.mesh);
  }

  burst(x: number, y: number, z: number, colors: number[], n: number, dirZ: number): void {
    const col = new THREE.Color();
    for (let i = 0; i < n && this.bits.length < this.max; i++) {
      const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 4;
      this.bits.push({
        x: x + (Math.random() - 0.5) * 1.6, y, z, vx: Math.cos(a) * s, vy: 4 + Math.random() * 6, vz: Math.sin(a) * s * 0.6 + dirZ * (2 + Math.random() * 4),
        rx: Math.random() * 6, ry: Math.random() * 6, sx: Math.random() * 14 - 7, sy: Math.random() * 14 - 7, life: 2.2 + Math.random() * 1.4,
      });
      col.setHex(colors[i % colors.length]);
      this.mesh.setColorAt(this.bits.length - 1, col);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    if (!this.bits.length) { this.mesh.count = 0; return; }
    const col = new THREE.Color();
    let n = 0;
    for (let i = 0; i < this.bits.length; i++) {
      const b = this.bits[i];
      b.life -= dt;
      if (b.life <= 0) continue;
      b.vy -= 7 * dt;
      const k = Math.exp(-1.6 * dt);
      b.vx *= k; b.vz *= k; b.vy = Math.max(b.vy * k, -2.2);
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.y < 0.02) { b.y = 0.02; b.vx = b.vz = 0; b.sx *= 0.8; b.sy *= 0.8; }
      b.rx += b.sx * dt; b.ry += b.sy * dt;
      if (n !== i) {
        this.bits[n] = b;
        this.mesh.getColorAt(i, col);
        this.mesh.setColorAt(n, col);
      }
      this.dummy.position.set(b.x, b.y, b.z);
      this.dummy.rotation.set(b.rx, b.ry, 0);
      const s = Math.min(1, b.life * 2);
      this.dummy.scale.set(s, s, s);
      this.dummy.updateMatrix();
      this.mesh.setMatrixAt(n, this.dummy.matrix);
      n++;
    }
    this.bits.length = n;
    this.mesh.count = n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the table
interface RodView {
  rod: Rod;
  group: THREE.Group;
  spin: THREE.Group;
  figs: THREE.Mesh[];
  grip: THREE.MeshStandardMaterial;
  figMat: THREE.MeshStandardMaterial;
  marks: THREE.Mesh[];
  markMat: THREE.MeshBasicMaterial;
  strip: THREE.Mesh;
  stripMat: THREE.MeshBasicMaterial;
  glow: number;
}

interface Ring { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; t: number }

export class TableView {
  readonly root = new THREE.Group();
  readonly ball: THREE.Mesh;
  private rods: RodView[] = [];
  private confetti: Confetti;
  private lamps: Array<{ mat: THREE.MeshStandardMaterial; glow: THREE.Sprite; t: number; color: number; end: number }> = [];
  private rings: Ring[] = [];
  private trail: THREE.Mesh[] = [];
  private trailPos: THREE.Vector3[] = [];
  private hop = 0;
  private hopV = 0;
  /** The ball's height over its resting height (a serve drops it in). */
  drop = 0;
  /** Seconds the ball has been visible after a goal (it sinks into the goal box). */
  private lastBall = new THREE.Vector3();

  constructor(private world: World3D, sim: Sim) {
    const scene = world.scene;
    scene.add(this.root);
    const wood = woodTexture();
    const woodMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.62, metalness: 0.02 });
    const darkWood = new THREE.MeshStandardMaterial({ map: wood, color: 0x9a6a44, roughness: 0.7 });
    const trim = new THREE.MeshStandardMaterial({ color: 0xf2cf96, roughness: 0.45 });
    const chrome = new THREE.MeshStandardMaterial({ color: 0xe8edf2, metalness: 0.9, roughness: 0.22 });
    const inside = new THREE.MeshStandardMaterial({ color: 0x241c16, roughness: 0.9 });
    const net = new THREE.MeshStandardMaterial({ map: netTexture(), roughness: 0.9 });
    net.map!.repeat.set(3, 1);
    // The cabinet never moves: its boxes are gathered per material and shadow setting and
    // merged into a handful of meshes (about 40 draw calls fewer in each pass).
    const buckets = new Map<string, { mat: THREE.Material; cast: boolean; receive: boolean; parts: THREE.BufferGeometry[] }>();
    const addStatic = (geo: THREE.BufferGeometry, mat: THREE.Material, cast: boolean, receive = true): void => {
      const key = `${mat.uuid}:${cast}:${receive}`;
      let b = buckets.get(key);
      if (!b) { b = { mat, cast, receive, parts: [] }; buckets.set(key, b); }
      b.parts.push(geo);
    };
    const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, shadow = true, receive = true): void => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, y, z);
      addStatic(g, mat, shadow, receive);
    };

    // felt
    const felt = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, HL * 2), new THREE.MeshStandardMaterial({ map: feltTexture(), roughness: 0.95 }));
    felt.rotation.x = -Math.PI / 2;
    felt.receiveShadow = true;
    this.root.add(felt);
    // cabinet body and legs
    const outW = HW * 2 + WALL_T * 2, outL = HL * 2 + END_T * 2;
    box(outW, BODY_H, outL, woodMat, 0, -BODY_H / 2 - 0.005, 0);
    box(outW + 0.12, 0.16, outL + 0.12, darkWood, 0, -BODY_H + 0.05, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.55, LEG_H, 0.55, darkWood, sx * (HW + WALL_T - 0.35), -BODY_H - LEG_H / 2, sz * (HL + END_T - 0.4));
    // side walls with a cream top rail
    for (const s of [-1, 1]) {
      box(WALL_T, WALL_H, outL, woodMat, s * (HW + WALL_T / 2), WALL_H / 2 - 0.01, 0);
      box(WALL_T + 0.08, 0.08, outL + 0.08, trim, s * (HW + WALL_T / 2), WALL_H + 0.03, 0, false);
    }
    // end walls with the goal mouths, the goal boxes behind them and the goal lamps
    const glowTex = glowTexture();
    for (const s of [-1, 1]) {
      const zw = s * (HL + END_T / 2);
      const side = HW - GOAL_HW;
      for (const sx of [-1, 1]) box(side, WALL_H, END_T, woodMat, sx * (GOAL_HW + side / 2), WALL_H / 2 - 0.01, zw);
      box(GOAL_HW * 2, WALL_H - MOUTH_H, END_T, woodMat, 0, MOUTH_H + (WALL_H - MOUTH_H) / 2 - 0.01, zw);
      box(outW + 0.08, 0.08, END_T + 0.08, trim, 0, WALL_H + 0.03, zw, false);
      // the box: floor, sides, top and the net at the back
      const zb = s * (HL + GOAL_DEPTH / 2 + 0.02);
      box(GOAL_HW * 2 + 0.2, 0.06, GOAL_DEPTH, inside, 0, -0.03, zb, false);
      for (const sx of [-1, 1]) box(0.1, MOUTH_H + 0.1, GOAL_DEPTH, inside, sx * (GOAL_HW + 0.05), MOUTH_H / 2, zb, false);
      box(GOAL_HW * 2 + 0.2, 0.1, GOAL_DEPTH, woodMat, 0, MOUTH_H + 0.05, zb);
      box(GOAL_HW * 2 + 0.2, MOUTH_H + 0.12, 0.06, net, 0, MOUTH_H / 2, s * (HL + GOAL_DEPTH + 0.03), false, false);
      // posts: a cream frame round the mouth
      for (const sx of [-1, 1]) box(0.08, MOUTH_H, 0.08, trim, sx * GOAL_HW, MOUTH_H / 2, s * (HL + 0.02), false);
      box(GOAL_HW * 2 + 0.08, 0.08, 0.08, trim, 0, MOUTH_H, s * (HL + 0.02), false);
      // a goal lamp on each corner post of this end
      for (const sx of [-1, 1]) {
        const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff3d0, emissive: 0xffd27a, emissiveIntensity: 0.2, roughness: 0.3 });
        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), lampMat);
        const lx = sx * (HW + WALL_T / 2), lz = s * (HL + END_T / 2);
        lamp.position.set(lx, WALL_H + 0.07, lz);
        this.root.add(lamp);
        const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
        glow.position.set(lx, WALL_H + 0.3, lz);
        glow.scale.set(2.4, 2.4, 1);
        glow.visible = false;
        this.root.add(glow);
        this.lamps.push({ mat: lampMat, glow, t: 0, color: 0xffd27a, end: s });
      }
    }
    // corner ramps: a wedge across each corner, the rest hidden in the walls
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const ramp = new THREE.BoxGeometry(1.1, 0.14, 1.1);
      ramp.rotateY(Math.PI / 4);
      ramp.translate(sx * HW, 0.05, sz * HL);
      addStatic(ramp, darkWood, false);
    }
    for (const b of buckets.values()) {
      const merged = mergeGeometries(b.parts, false)!;
      for (const p of b.parts) p.dispose();
      const m = new THREE.Mesh(merged, b.mat);
      m.castShadow = b.cast; m.receiveShadow = b.receive;
      this.root.add(m);
    }
    // the rug and floor
    const rug = new THREE.Mesh(new THREE.CircleGeometry(13, 48), new THREE.MeshStandardMaterial({ map: rugTexture(), roughness: 1 }));
    rug.rotation.x = -Math.PI / 2;
    rug.position.y = FLOOR_Y + 0.01;
    rug.receiveShadow = true;
    scene.add(rug);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: 0xd9a066, roughness: 0.9 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = FLOOR_Y;
    floor.receiveShadow = true;
    scene.add(floor);

    // the rods and their figures
    const figGeo = new Map<string, THREE.BufferGeometry>();
    const rodGeo = new THREE.CylinderGeometry(0.065, 0.065, 1, 10);
    rodGeo.rotateZ(Math.PI / 2);
    const gripGeo = new THREE.CylinderGeometry(0.17, 0.15, 1.05, 14);
    gripGeo.rotateZ(Math.PI / 2);
    const capGeo = new THREE.SphereGeometry(0.17, 12, 8);
    const endGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.14, 12);
    endGeo.rotateZ(Math.PI / 2);
    const stripGeo = new THREE.PlaneGeometry(HW * 2 - 0.1, 1.5);
    stripGeo.rotateX(-Math.PI / 2);
    const stripTex = stripTexture();
    // an arrow head lying flat, pointing inward (built along -z, turned per wall)
    const markGeo = new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(0, -0.4), new THREE.Vector2(0.36, 0.24), new THREE.Vector2(-0.36, 0.24)]));
    markGeo.rotateX(-Math.PI / 2);
    let seed = 1;
    for (const rod of sim.rods) {
      const group = new THREE.Group();
      group.position.set(0, ROD_Y, rod.z);
      const spin = new THREE.Group();
      group.add(spin);
      const hs = rod.team === 0 ? 1 : -1;   // the handle's side
      const inner = HW + WALL_T + ROLE_TRAVEL[rod.role] + 0.1;
      const len = inner * 2;
      const bar = new THREE.Mesh(rodGeo, chrome);
      bar.scale.x = len;
      bar.castShadow = true;
      group.add(bar);
      const gripMat = new THREE.MeshStandardMaterial({ color: TEAM_DARK[rod.team], roughness: 0.55, emissive: TEAM_COLORS[rod.team], emissiveIntensity: 0 });
      const grip = new THREE.Mesh(gripGeo, gripMat);
      grip.position.x = hs * (inner + 0.52);
      grip.castShadow = true;
      const cap = new THREE.Mesh(capGeo, gripMat);
      cap.position.x = hs * (inner + 1.05);
      cap.scale.set(0.6, 1, 1);
      const end = new THREE.Mesh(endGeo, inside);
      end.position.x = -hs * inner;
      group.add(grip, cap, end);
      const figMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.02, emissive: 0xfff0b0, emissiveIntensity: 0 });
      const figs: THREE.Mesh[] = [];
      for (let k = 0; k < rod.n; k++) {
        const hair = HAIR[(seed++ * 7) % HAIR.length];
        const key = `${rod.team}:${hair}`;
        let geo = figGeo.get(key);
        if (!geo) { geo = figureGeometry(rod.team, hair); figGeo.set(key, geo); }
        const fig = new THREE.Mesh(geo, figMat);
        fig.position.x = (k - (rod.n - 1) / 2) * rod.gap;
        fig.castShadow = true;
        spin.add(fig);
        figs.push(fig);
      }
      this.root.add(group);
      const stripMat = new THREE.MeshBasicMaterial({ map: stripTex, color: 0xfff27a, transparent: true, opacity: 0, depthWrite: false });
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(0, 0.03, rod.z);
      strip.renderOrder = 1;
      this.root.add(strip);
      // glowing arrows on both wall rails, pointing at the rod
      const markMat = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
      const marks: THREE.Mesh[] = [];
      for (const sx of [-1, 1]) {
        const m = new THREE.Mesh(markGeo, markMat);
        m.position.set(sx * (HW + WALL_T / 2), WALL_H + 0.09, rod.z);
        m.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
        this.root.add(m);
        marks.push(m);
      }
      this.rods.push({ rod, group, spin, figs, grip: gripMat, figMat, strip, stripMat, marks, markMat, glow: 0 });
    }

    // the ball, with a faint trail when it flies
    const ballMat = new THREE.MeshStandardMaterial({ map: ballTexture(), roughness: 0.32 });
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL_R, 24, 16), ballMat);
    this.ball.castShadow = true;
    this.root.add(this.ball);
    const trailGeo = new THREE.SphereGeometry(BALL_R * 0.9, 10, 8);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(trailGeo, new THREE.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0, depthWrite: false }));
      m.visible = false;
      this.root.add(m);
      this.trail.push(m);
      this.trailPos.push(new THREE.Vector3());
    }
    // kick rings
    const ringGeo = new THREE.RingGeometry(0.7, 0.85, 28);
    ringGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.visible = false;
      this.root.add(mesh);
      this.rings.push({ mesh, mat, t: 9 });
    }
    this.confetti = new Confetti(this.root);
  }

  /** A ring on the felt where the ball was struck. */
  ring(x: number, z: number, color: number, size: number): void {
    const r = this.rings.find((q) => q.t >= 0.45) ?? this.rings[0];
    r.t = 0;
    r.mesh.position.set(x, 0.02, z);
    r.mesh.scale.setScalar(size * 0.3);
    r.mat.color.setHex(color);
    r.mesh.visible = true;
  }

  /** The ball jumps a little off a hard kick. */
  bounce(power: number): void {
    this.hopV = Math.max(this.hopV, 1.2 + power * 2.2);
  }

  /** A goal: the lamp over the goal flashes in the scorer's colour, confetti flies out of it. */
  goal(defending: Team, scorer: Team): void {
    for (const lamp of this.lamps) {
      if (lamp.end !== (defending === 0 ? 1 : -1)) continue;
      lamp.t = 2.6;
      lamp.color = TEAM_COLORS[scorer];
      lamp.mat.emissive.setHex(TEAM_COLORS[scorer]);
      (lamp.glow.material as THREE.SpriteMaterial).color.setHex(TEAM_COLORS[scorer]);
    }
    const s = defending === 0 ? 1 : -1;
    const cols = [TEAM_COLORS[scorer], 0xffd23f, 0xffffff, 0x7dff9a, 0xff9ad6];
    this.confetti.burst(0, 1.4, s * (HL + 0.2), cols, 90, -s);
    this.confetti.burst(-HW, 1.4, s * (HL - 2), cols, 35, -s);
    this.confetti.burst(HW, 1.4, s * (HL - 2), cols, 35, -s);
  }

  /** Confetti all over the table (the match is won). */
  celebrate(team: Team): void {
    const cols = [TEAM_COLORS[team], 0xffd23f, 0xffffff, 0x7dff9a];
    for (const z of [-3, 0, 3]) this.confetti.burst(0, 2.2, z, cols, 50, 0);
  }

  /** Puts everything where the simulation says. */
  update(sim: Sim, dt: number, opts: { steer: [boolean, boolean]; hideBall?: boolean } = { steer: [true, true] }): void {
    const t = performance.now() / 1000;
    for (const v of this.rods) {
      const r = v.rod;
      v.group.position.x = r.off;
      v.spin.rotation.x = r.team === 0 ? r.ang : -r.ang;
      // squash the figure that touched the ball
      for (let k = 0; k < v.figs.length; k++) {
        const fig = v.figs[k];
        if (k === r.hitFig && r.hitAge < 0.35) {
          const p = Math.exp(-r.hitAge * 9) * (0.35 + r.hitPow * 0.65);
          const wob = Math.cos(r.hitAge * 34) * p;
          fig.scale.set(1 + wob * 0.16, 1 - wob * 0.14, 1 + wob * 0.16);
        } else if (fig.scale.x !== 1) fig.scale.set(1, 1, 1);
      }
      // the highlight under the rods a player steers, brighter while winding up
      const act = opts.steer[r.team] && sim.isActive(r);
      const want = act ? (r.state === 'charge' ? 0.7 + r.charge * 0.3 : 0.5 + Math.sin(t * 5) * 0.08) : 0;
      v.glow += (want - v.glow) * Math.min(1, dt * 12);
      v.stripMat.opacity = Math.min(0.75, v.glow * 0.8);
      v.figMat.emissiveIntensity = v.glow * 0.14;
      v.markMat.opacity = Math.min(1, v.glow * 1.6);
      for (const m of v.marks) { m.visible = v.glow > 0.01; m.position.z = r.z; m.scale.setScalar(0.9 + v.glow * 0.4); }
      v.strip.visible = v.glow > 0.01;
      v.strip.position.z = sim.footZ(r);
      v.grip.emissiveIntensity = v.glow * 0.9;
    }
    // the ball rolls
    const b = sim.ball;
    this.hopV -= 14 * dt;
    this.hop = Math.max(0, this.hop + this.hopV * dt);
    if (this.hop === 0) this.hopV = 0;
    const pos = this.ball.position;
    const dx = b.x - pos.x, dz = b.z - pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 1e-5 && dist < 2) {
      const axis = new THREE.Vector3(dz, 0, -dx).normalize();
      const q = new THREE.Quaternion().setFromAxisAngle(axis, dist / BALL_R);
      this.ball.quaternion.premultiply(q);
    }
    // in a goal box the ball drops a little (the box floor sits lower)
    const sink = Math.abs(b.z) > HL ? Math.min(0.05, (Math.abs(b.z) - HL) * 0.2) : 0;
    pos.set(b.x, BALL_R + this.hop + this.drop - sink, b.z);
    this.ball.visible = !opts.hideBall;
    // trail
    const speed = Math.hypot(b.vx, b.vz);
    this.trailPos.unshift(this.trailPos.pop()!.copy(pos));
    for (let i = 0; i < this.trail.length; i++) {
      const m = this.trail[i];
      const a = speed > 7 && !opts.hideBall ? (0.32 - i * 0.05) * Math.min(1, (speed - 7) / 6) : 0;
      m.visible = a > 0.01;
      if (m.visible) {
        m.position.copy(this.trailPos[i]);
        m.scale.setScalar(1 - i * 0.12);
        (m.material as THREE.MeshBasicMaterial).opacity = a;
      }
    }
    this.lastBall.copy(pos);
    // rings, lamps, confetti
    for (const r of this.rings) {
      if (r.t > 0.45) { r.mesh.visible = false; continue; }
      r.t += dt;
      const k = r.t / 0.45;
      r.mesh.scale.setScalar(r.mesh.scale.x + dt * 3.2);
      r.mat.opacity = (1 - k) * 0.7;
    }
    for (const l of this.lamps) {
      if (l.t > 0) {
        l.t -= dt;
        const blink = 0.5 + 0.5 * Math.sin(l.t * 16);
        l.mat.emissiveIntensity = 0.6 + blink * 1.6;
        const sm = l.glow.material as THREE.SpriteMaterial;
        sm.opacity = Math.min(1, l.t) * (0.55 + blink * 0.45);
        l.glow.visible = true;
        l.glow.scale.setScalar(2.6 + blink * 1.2);
        if (l.t <= 0) { l.mat.emissive.setHex(0xffd27a); l.mat.emissiveIntensity = 0.2; sm.opacity = 0; l.glow.visible = false; }
      }
    }
    this.confetti.update(dt);
  }
}

/** The warm room around the table: sky light, a sun with soft shadows over the whole table. */
export function lightRoom(world: World3D): void {
  world.addLights({ sky: 0xfff4e0, ground: 0x9a6a4a, ambient: 1.5, intensity: 2.1, dir: [-0.45, 1, 0.3], extent: 10 });
  if (world.sun) {
    world.sun.shadow.mapSize.set(1024, 1024);
    world.sun.shadow.camera.far = 140;
  }
}

/** Gives the chrome something to reflect: a warm room with a bright window and lamps. */
export function roomEnvironment(world: World3D): void {
  const room = new THREE.Scene();
  const walls = new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20), new THREE.MeshBasicMaterial({ color: 0xc9a27a, side: THREE.BackSide }));
  room.add(walls);
  const panel = (color: number, x: number, y: number, z: number, w: number, h: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    room.add(m);
  };
  panel(0xffffff, 0, 4.9, 0, 8, 8);
  panel(0xfff0d0, -9.9, 2, 0, 6, 4);
  panel(0xffe2b0, 9.9, 2, 3, 5, 3);
  world.setEnvironment(room, 0.05);
}
