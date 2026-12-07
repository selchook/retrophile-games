// Wall Race's garden board in three.js (through @core/three): a warm wooden board on a lawn with
// sandstone squares, mossy grooves, a coloured goal strip along each player's far edge, the
// players' unplaced walls (little hedges in planters) on their own edge, and each pawn a rigged
// Kenney Mini Character standing on a disc in its colour. Everything here is drawing and
// animation; the rules live in rules.ts and the scene decides what happens.
//
// Board space: square (x, y) sits at local (x - 4, 0, y - 4); row 8 (the bottom player's start) is
// nearest the camera. `root` turns half round for the online guest, so each player sees their own
// pawn at the bottom.
import Phaser from 'phaser';
import { THREE, World3D, model, modelClips } from '@core/three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { N, G, SIDES, sqX, sqY, wallOf, onGoal, type Move } from './rules';

/** Player colours by seat round the board: coral (bottom), mint (left), sky blue (top), sunflower (right). */
export const SEAT_COLORS = [0xf2694c, 0x3fb98a, 0x4a90e8, 0xf2b630];
export const SEAT_CSS = ['#ff8a70', '#5fd8a6', '#78b2ff', '#ffd05a'];

const TILE = 0.84;
const TILE_H = 0.1;
const TOP = TILE_H;                 // the squares' top face
const BASE_HALF = 5.35;             // half the wooden board's width
const WALL_LEN = 1.82;
const HEDGE_H = 0.44;
const PLANTER_H = 0.12;
const STOCK_SCALE = 0.42;
const PAWN_SCALE = 1.4;
const DISC_H = 0.07;

type Clip = 'idle' | 'walk' | 'jump' | 'sit' | 'emote-yes' | 'emote-no' | 'interact-right' | 'pick-up';
const ONCE = new Set<Clip>(['jump', 'emote-yes', 'emote-no', 'interact-right', 'pick-up']);

// ---------------------------------------------------------------- textures (canvases are cached)

const canvases = new Map<string, HTMLCanvasElement>();
function canvasOf(key: string, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  let cv = canvases.get(key);
  if (!cv) {
    cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d')!);
    canvases.set(key, cv);
  }
  return cv;
}
function rnd(seed: number): () => number {
  let s = seed || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}
function texture(cv: HTMLCanvasElement, repeat = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat !== 1) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); }
  return t;
}

const woodCanvas = () => canvasOf('wood', 256, 256, (c) => {
  const r = rnd(7);
  c.fillStyle = '#b8814a'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    const y = r() * 256, a = 0.05 + r() * 0.12;
    c.strokeStyle = r() < 0.7 ? `rgba(90,48,18,${a})` : `rgba(255,220,170,${a})`;
    c.lineWidth = 1 + r() * 2.5;
    c.beginPath();
    for (let x = -8; x <= 264; x += 16) { const yy = y + Math.sin(x * 0.02 + i) * 3; if (x < 0) c.moveTo(x, yy); else c.lineTo(x, yy); }
    c.stroke();
  }
});
const stoneCanvas = () => canvasOf('stone', 128, 128, (c) => {
  const r = rnd(11);
  const g = c.createLinearGradient(0, 0, 128, 128);
  g.addColorStop(0, '#f3e4c4'); g.addColorStop(1, '#e2cda2');
  c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 520; i++) {
    c.fillStyle = r() < 0.5 ? `rgba(150,110,60,${r() * 0.18})` : `rgba(255,255,255,${r() * 0.25})`;
    c.fillRect(r() * 128, r() * 128, 1 + r() * 2.5, 1 + r() * 2.5);
  }
  c.strokeStyle = 'rgba(120,85,40,0.25)'; c.lineWidth = 6; c.strokeRect(3, 3, 122, 122);
});
const leafCanvas = () => canvasOf('leaf', 128, 64, (c) => {
  const r = rnd(5);
  c.fillStyle = '#3f8f3a'; c.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 260; i++) {
    const tone = r();
    c.fillStyle = tone < 0.35 ? '#2f7a32' : tone < 0.7 ? '#4fa548' : tone < 0.93 ? '#6cbf55' : '#9ad66a';
    c.beginPath(); c.ellipse(r() * 128, r() * 64, 2 + r() * 4, 1.5 + r() * 2.5, r() * Math.PI, 0, Math.PI * 2); c.fill();
  }
});
const grassCanvas = () => canvasOf('grass', 256, 256, (c) => {
  const r = rnd(3);
  c.fillStyle = '#7cc25a'; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) {
    const tone = r();
    c.fillStyle = tone < 0.4 ? 'rgba(80,150,60,0.5)' : tone < 0.8 ? 'rgba(150,210,100,0.45)' : 'rgba(60,120,50,0.5)';
    c.fillRect(r() * 256, r() * 256, 1.5, 3 + r() * 4);
  }
});
const mossCanvas = () => canvasOf('moss', 128, 128, (c) => {
  const r = rnd(9);
  c.fillStyle = '#4e6b33'; c.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 700; i++) {
    c.fillStyle = r() < 0.5 ? 'rgba(40,60,25,0.5)' : 'rgba(110,140,60,0.4)';
    c.fillRect(r() * 128, r() * 128, 2, 2);
  }
});
/** A soft rounded-square glow (legal targets) drawn white, tinted by the material. */
const glowCanvas = () => canvasOf('glow', 128, 128, (c) => {
  const p = new Path2D(); p.roundRect(10, 10, 108, 108, 22);
  c.fillStyle = 'rgba(255,255,255,0.6)'; c.fill(p);
  c.lineWidth = 11; c.strokeStyle = 'rgba(255,255,255,0.95)'; c.stroke(p);
});
/** The keyboard / hover cursor: a bright frame with corner ticks. */
const cursorCanvas = () => canvasOf('cursor', 128, 128, (c) => {
  c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.lineCap = 'round';
  for (const [x, y, dx, dy] of [[8, 8, 1, 1], [120, 8, -1, 1], [8, 120, 1, -1], [120, 120, -1, -1]]) {
    c.beginPath(); c.moveTo(x, y + dy * 34); c.lineTo(x, y); c.lineTo(x + dx * 34, y); c.stroke();
  }
});
const blobCanvas = () => canvasOf('blob', 64, 64, (c) => {
  const g = c.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, 'rgba(0,0,0,0.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g; c.fillRect(0, 0, 64, 64);
});

// ---------------------------------------------------------------- pieces

/** The materials and geometries one board shares (freed with its world). */
class Kit {
  wood = new THREE.MeshLambertMaterial({ map: texture(woodCanvas()) });
  darkWood = new THREE.MeshLambertMaterial({ color: 0x7a4c26, map: texture(woodCanvas()) });
  stone = new THREE.MeshLambertMaterial({ map: texture(stoneCanvas()) });
  moss = new THREE.MeshLambertMaterial({ map: texture(mossCanvas(), 4) });
  leaf = new THREE.MeshLambertMaterial({ map: texture(leafCanvas()) });
  grass = new THREE.MeshLambertMaterial({ map: texture(grassCanvas(), 14) });
  glowTex = texture(glowCanvas());
  cursorMat = new THREE.MeshBasicMaterial({ map: texture(cursorCanvas()), transparent: true, depthWrite: false, color: 0xfff6c8 });
  blob = new THREE.MeshBasicMaterial({ map: texture(blobCanvas()), transparent: true, depthWrite: false });
  ghostOk = new THREE.MeshLambertMaterial({ color: 0xb6ffb0, transparent: true, opacity: 0.78, depthWrite: false, emissive: 0x2f6f2a });
  ghostBad = new THREE.MeshLambertMaterial({ color: 0xff6a5a, transparent: true, opacity: 0.62, depthWrite: false, emissive: 0x7a1a12 });
  seat = SEAT_COLORS.map((c) => new THREE.MeshLambertMaterial({ color: c }));
  seatGlow = SEAT_COLORS.map((c) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false }));
  hedgeGeo = new RoundedBoxGeometry(WALL_LEN - 0.08, HEDGE_H, 0.17, 2, 0.06);
  planterGeo = new THREE.BoxGeometry(WALL_LEN, PLANTER_H, 0.2);
  bandGeo = new THREE.BoxGeometry(WALL_LEN + 0.01, 0.035, 0.205);
  plane = new THREE.PlaneGeometry(1, 1);
  dot = new THREE.CircleGeometry(0.1, 20);
  ring = new THREE.RingGeometry(0.36, 0.45, 40);
  disc = new THREE.CylinderGeometry(0.33, 0.35, DISC_H, 28);
  skin: THREE.MeshLambertMaterial | null = null;

  /** One shared material for every Mini Character (their colormap), so pawns cost one shader. */
  skinOf(src: THREE.Material): THREE.MeshLambertMaterial {
    if (!this.skin) {
      const map = (src as THREE.MeshStandardMaterial).map ?? null;
      if (map) map.colorSpace = THREE.SRGBColorSpace;
      this.skin = new THREE.MeshLambertMaterial({ map });
    }
    return this.skin;
  }
}

/** A wall: a hedge in a wooden planter with a band in the colour of the player who placed it. */
function makeWall(kit: Kit, seat: number): THREE.Group {
  const g = new THREE.Group();
  const planter = new THREE.Mesh(kit.planterGeo, kit.darkWood);
  planter.position.y = PLANTER_H / 2;
  const band = new THREE.Mesh(kit.bandGeo, kit.seat[seat]);
  band.position.y = PLANTER_H * 0.62;
  const hedge = new THREE.Mesh(kit.hedgeGeo, kit.leaf);
  hedge.position.y = PLANTER_H + HEDGE_H / 2 - 0.02;
  for (const m of [planter, band, hedge]) { m.castShadow = true; m.receiveShadow = true; }
  g.add(planter, band, hedge);
  return g;
}

/** A pawn: the character on a disc in the player's colour, with a turn ring and a soft shadow. */
export class Pawn {
  readonly root = new THREE.Group();
  readonly body = new THREE.Group();
  readonly ring: THREE.Mesh;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  private clip = '';
  private pulse = Math.random() * 6;
  private walkScale = 1;
  /** Facing (radians round y) and where it is turning to. */
  yaw = 0;
  yawTarget = 0;
  /** Extra height for jumps (the shadow stays on the board). */
  lift = 0;
  active = false;

  constructor(kit: Kit, key: string, readonly seat: number) {
    const obj = model(key, { shadows: true });
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.material = kit.skinOf(m.material as THREE.Material); m.frustumCulled = false; }
    });
    obj.scale.setScalar(PAWN_SCALE);
    obj.position.y = DISC_H;
    this.body.add(obj);
    const disc = new THREE.Mesh(kit.disc, kit.seat[seat]);
    disc.position.y = DISC_H / 2;
    disc.castShadow = true; disc.receiveShadow = true;
    this.body.add(disc);
    this.mixer = new THREE.AnimationMixer(obj);
    for (const c of modelClips(key)) {
      const a = this.mixer.clipAction(c);
      if (ONCE.has(c.name as Clip)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(c.name, a);
    }
    const walk = this.actions.get('walk');
    if (walk) this.walkScale = walk.getClip().duration / 0.7;
    const shadow = new THREE.Mesh(kit.plane, kit.blob);
    shadow.rotation.x = -Math.PI / 2;
    shadow.scale.setScalar(0.95);
    shadow.position.y = TOP + 0.004;
    this.ring = new THREE.Mesh(kit.ring, kit.seatGlow[seat]);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = TOP + 0.008;
    this.ring.visible = false;
    this.root.add(shadow, this.ring, this.body);
    this.body.position.y = TOP;
    this.play('idle', 0);
  }

  play(clip: Clip, fade = 0.15, speed = 1): void {
    const a = this.actions.get(clip);
    if (!a) return;
    a.timeScale = speed;
    if (this.clip === clip && !ONCE.has(clip)) return;
    a.reset().play();
    if (this.current && this.current !== a) {
      if (fade > 0) this.current.crossFadeTo(a, fade, false);
      else this.current.stop();
    }
    this.current = a;
    this.clip = clip;
  }

  walk(): void { this.play('walk', 0.08, this.walkScale); }

  face(yaw: number, now = false): void {
    // the shortest way round
    let d = yaw - this.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.yawTarget = this.yaw + d;
    if (now) this.yaw = this.yawTarget;
  }

  update(dt: number): void {
    this.mixer.update(dt);
    this.yaw += (this.yawTarget - this.yaw) * Math.min(1, dt * 12);
    this.body.rotation.y = this.yaw;
    this.body.position.y = TOP + this.lift;
    if (this.ring.visible) {
      this.pulse += dt * 4;
      const s = 1 + Math.sin(this.pulse) * 0.08;
      this.ring.scale.set(s, s, s);
    }
    // a once-clip that finished goes back to idling
    if (this.current && ONCE.has(this.clip as Clip) && !this.current.isRunning() && this.clip !== 'sit') this.play('idle', 0.25);
  }
}

// ---------------------------------------------------------------- the board

export interface BoardOptions {
  /** The seats in play (players in turn order). */
  seats: number[];
  /** Model key of each player's character. */
  characters: string[];
  /** Walls each player starts with. */
  walls: number;
  /** The online guest sees the board from the far side. */
  flip?: boolean;
  /** Decor models around the board (keys loaded in preload); none on the menu. */
  decor?: Array<{ key: string; x: number; z: number; s: number; r: number }>;
  /** A cheaper board (no ground decor), for the menu. */
  light?: boolean;
}

export class BoardView {
  readonly root = new THREE.Group();
  readonly kit = new Kit();
  readonly pawns: Pawn[] = [];
  /** Placed walls by move code. */
  readonly walls = new Map<Move, THREE.Group>();
  /** Each player's unplaced walls on their own edge. */
  readonly stock: THREE.Group[][] = [];
  private targets: THREE.Mesh[] = [];
  private pathDots: THREE.Mesh[] = [];
  private cursor: THREE.Mesh;
  private ghost: THREE.Group;
  private ghostMeshes: THREE.Mesh[] = [];
  private goalStrips: THREE.Mesh[] = [];
  private time = 0;
  private ray = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -TOP);
  readonly flip: boolean;

  constructor(readonly world: World3D, private o: BoardOptions) {
    this.flip = !!o.flip;
    this.root.rotation.y = this.flip ? Math.PI : 0;
    world.scene.add(this.root);
    const kit = this.kit;

    // the lawn and the board
    const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), kit.grass);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.46;
    ground.receiveShadow = true;
    world.scene.add(ground);
    const base = new THREE.Mesh(new RoundedBoxGeometry(BASE_HALF * 2, 0.46, BASE_HALF * 2, 2, 0.12), kit.wood);
    base.position.y = -0.23;
    base.receiveShadow = true; base.castShadow = true;
    const groove = new THREE.Mesh(kit.plane, kit.moss);
    groove.rotation.x = -Math.PI / 2;
    groove.scale.set(N + 0.12, N + 0.12, 1);
    groove.position.y = 0.003;
    groove.receiveShadow = true;
    this.root.add(base, groove);

    // the 81 squares, one draw call
    const tiles = new THREE.InstancedMesh(new RoundedBoxGeometry(TILE, TILE_H, TILE, 2, 0.035), kit.stone, N * N);
    const m4 = new THREE.Matrix4();
    const col = new THREE.Color();
    const r = rnd(21);
    for (let s = 0; s < N * N; s++) {
      m4.makeTranslation(sqX(s) - 4, TILE_H / 2, sqY(s) - 4);
      tiles.setMatrixAt(s, m4);
      col.setHSL(0.1 + r() * 0.02, 0.35 + r() * 0.1, 0.86 + r() * 0.06);
      tiles.setColorAt(s, col);
    }
    tiles.receiveShadow = true;
    this.root.add(tiles);

    // each player's goal: a coloured strip along the far edge, and their walls on their own edge
    o.seats.forEach((seat, p) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(N - 0.1, 0.05, 0.2), kit.seat[seat]);
      const gpos = this.edgePoint(SIDES[seat].goal, 4.76);
      strip.position.set(gpos.x, 0.02, gpos.z);
      strip.rotation.y = SIDES[seat].goal.axis === 'y' ? 0 : Math.PI / 2;
      strip.receiveShadow = true;
      this.goalStrips.push(strip);
      this.root.add(strip);
      const row: THREE.Group[] = [];
      for (let i = 0; i < o.walls; i++) {
        const w = makeWall(kit, seat);
        w.scale.setScalar(STOCK_SCALE);
        this.placeStock(w, seat, i, o.walls);
        this.root.add(w);
        row.push(w);
      }
      this.stock.push(row);
    });

    // pawns
    o.seats.forEach((seat, p) => {
      const pawn = new Pawn(kit, o.characters[p], seat);
      const s = SIDES[seat].start;
      pawn.root.position.copy(this.squarePos(s));
      pawn.face(this.restYaw(seat), true);
      this.root.add(pawn.root);
      this.pawns.push(pawn);
    });

    // highlights, cursor, the wall ghost, path dots
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(kit.plane, new THREE.MeshBasicMaterial({ map: kit.glowTex, transparent: true, depthWrite: false, color: 0xffffff }));
      m.rotation.x = -Math.PI / 2;
      m.scale.set(TILE * 1.02, TILE * 1.02, 1);
      m.position.y = TOP + 0.006;
      m.visible = false;
      m.renderOrder = 2;
      this.targets.push(m);
      this.root.add(m);
    }
    this.cursor = new THREE.Mesh(kit.plane, kit.cursorMat);
    this.cursor.rotation.x = -Math.PI / 2;
    this.cursor.scale.set(TILE * 1.16, TILE * 1.16, 1);
    this.cursor.position.y = TOP + 0.012;
    this.cursor.visible = false;
    this.cursor.renderOrder = 3;
    this.root.add(this.cursor);
    this.ghost = makeWall(kit, o.seats[0]);
    this.ghost.traverse((m) => { if ((m as THREE.Mesh).isMesh) { (m as THREE.Mesh).castShadow = false; this.ghostMeshes.push(m as THREE.Mesh); } });
    this.ghost.visible = false;
    this.root.add(this.ghost);
    for (let i = 0; i < 18; i++) {
      const d = new THREE.Mesh(kit.dot, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
      d.rotation.x = -Math.PI / 2;
      d.position.y = TOP + 0.01;
      d.visible = false;
      this.pathDots.push(d);
      this.root.add(d);
    }

    // decor round the board
    for (const d of o.decor ?? []) {
      const obj = model(d.key, { shadows: !o.light });
      obj.scale.setScalar(d.s);
      obj.position.set(d.x, -0.46, d.z);
      obj.rotation.y = d.r;
      world.scene.add(obj);
    }
  }

  // ------------------------------------------------------------ geometry

  squarePos(s: number): THREE.Vector3 {
    return new THREE.Vector3(sqX(s) - 4, 0, sqY(s) - 4);
  }

  /** The middle of a wall and its turn round y. */
  wallPos(m: Move): { pos: THREE.Vector3; rot: number } {
    const w = wallOf(m);
    return { pos: new THREE.Vector3(w.x - 3.5, 0, w.y - 3.5), rot: w.o === 0 ? 0 : Math.PI / 2 };
  }

  /** A point outside the squares on the edge a goal (or a start) lies on, `out` from the centre. */
  private edgePoint(goal: { axis: 'x' | 'y'; line: number }, out: number): THREE.Vector3 {
    const sgn = goal.line === 0 ? -1 : 1;
    return goal.axis === 'y' ? new THREE.Vector3(0, 0, sgn * out) : new THREE.Vector3(sgn * out, 0, 0);
  }

  /** Where a player's i-th unplaced wall stands: in a row along their own (start) edge of the frame. */
  private placeStock(w: THREE.Object3D, seat: number, i: number, count: number): void {
    const goal = SIDES[seat].goal;
    const c = this.edgePoint({ axis: goal.axis, line: goal.line === 0 ? G + 1 : 0 }, 5.06);
    const span = count > 5 ? 0.86 : 1.5;
    const t = (i - (count - 1) / 2) * span;
    if (goal.axis === 'y') w.position.set(t, 0, c.z);
    else w.position.set(c.x, 0, t);
    w.rotation.set(0, goal.axis === 'y' ? 0 : Math.PI / 2, 0);
  }

  /** The yaw that faces a seat's goal (the models face +z). */
  goalYaw(seat: number): number {
    const g = SIDES[seat].goal;
    if (g.axis === 'y') return g.line === 0 ? Math.PI : 0;
    return g.line === 0 ? -Math.PI / 2 : Math.PI / 2;
  }

  /**
   * The yaw a pawn rests at between moves: towards the viewer like a figurine on a shelf, turned
   * a little towards its own goal (the models face +z; the guest's board is turned round).
   */
  restYaw(seat: number): number {
    const view = this.flip ? Math.PI : 0;
    let d = this.goalYaw(seat) - view;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return view + Math.max(-0.5, Math.min(0.5, d));
  }

  /** The yaw from square a towards square b. */
  yawTo(a: number, b: number): number {
    return Math.atan2(sqX(b) - sqX(a), sqY(b) - sqY(a));
  }

  /** Board coordinates (square centres at whole numbers) under a screen point, or null off the board. */
  pick(px: number, py: number, width: number, height: number): { bx: number; by: number } | null {
    this.ray.setFromCamera(new THREE.Vector2((px / width) * 2 - 1, -(py / height) * 2 + 1), this.world.camera);
    const hit = new THREE.Vector3();
    if (!this.ray.ray.intersectPlane(this.plane, hit)) return null;
    this.root.worldToLocal(hit);
    const bx = hit.x + 4, by = hit.z + 4;
    if (bx < -0.6 || by < -0.6 || bx > G + 0.6 || by > G + 0.6) return null;
    return { bx, by };
  }

  /** A screen point of a board-space position (popups, the reason bubble). */
  screenOf(v: THREE.Vector3): { x: number; y: number } {
    const w = this.root.localToWorld(v.clone());
    return this.world.toScreen(w);
  }

  // ------------------------------------------------------------ highlights

  setTargets(squares: number[], seat: number): void {
    this.targets.forEach((m, i) => {
      const s = squares[i];
      m.visible = s !== undefined;
      if (s === undefined) return;
      const p = this.squarePos(s);
      m.position.x = p.x; m.position.z = p.z;
      (m.material as THREE.MeshBasicMaterial).color.setHex(SEAT_COLORS[seat]).lerp(new THREE.Color(0xffffff), 0.1);
    });
  }

  setCursor(s: number | null): void {
    this.cursor.visible = s !== null;
    if (s === null) return;
    const p = this.squarePos(s);
    this.cursor.position.x = p.x; this.cursor.position.z = p.z;
  }

  /** The wall ghost: null hides it; `ok` paints it green, else red. */
  setGhost(m: Move | null, ok = true): void {
    this.ghost.visible = m !== null;
    if (m === null) return;
    const { pos, rot } = this.wallPos(m);
    this.ghost.position.set(pos.x, 0.02, pos.z);
    this.ghost.rotation.y = rot;
    for (const mesh of this.ghostMeshes) mesh.material = ok ? this.kit.ghostOk : this.kit.ghostBad;
  }

  setPath(squares: number[] | null, seat: number): void {
    this.pathDots.forEach((d, i) => {
      const s = squares?.[i];
      d.visible = s !== undefined;
      if (s === undefined) return;
      const p = this.squarePos(s);
      d.position.x = p.x; d.position.z = p.z;
      (d.material as THREE.MeshBasicMaterial).color.setHex(SEAT_COLORS[seat]);
    });
  }

  setTurn(p: number): void {
    this.pawns.forEach((pw, i) => { pw.ring.visible = i === p; pw.active = i === p; });
  }

  // ------------------------------------------------------------ animation (Phaser tweens on three objects)

  /** The pawn walks (one square) or jumps (over a pawn, or diagonally past it) to square `to`. */
  movePawn(scene: Phaser.Scene, p: number, from: number, to: number, done: () => void): 'step' | 'jump' {
    const pawn = this.pawns[p];
    const a = this.squarePos(from), b = this.squarePos(to);
    const far = Math.abs(sqX(to) - sqX(from)) + Math.abs(sqY(to) - sqY(from)) > 1;
    pawn.face(this.yawTo(from, to));
    const pos = pawn.root.position;
    const k = { t: 0 };
    if (far) {
      pawn.play('jump', 0.06, 1.25);
      scene.tweens.add({
        targets: k, t: 1, duration: 560, ease: 'Sine.easeInOut',
        onUpdate: () => {
          pos.lerpVectors(a, b, k.t);
          pawn.lift = Math.sin(k.t * Math.PI) * 0.62;
        },
        onComplete: () => { pawn.lift = 0; pawn.face(this.restYaw(pawn.seat)); pawn.play('idle', 0.2); done(); },
      });
      return 'jump';
    }
    pawn.walk();
    scene.tweens.add({
      targets: k, t: 1, duration: 420, ease: 'Sine.easeInOut',
      onUpdate: () => { pos.lerpVectors(a, b, k.t); pawn.lift = Math.abs(Math.sin(k.t * Math.PI * 2)) * 0.04; },
      onComplete: () => { pawn.lift = 0; pawn.face(this.restYaw(pawn.seat)); pawn.play('idle', 0.2); done(); },
    });
    return 'step';
  }

  /**
   * A wall flies from the player's row of unplaced walls, turns into the groove and drops in.
   * `land` runs on touchdown (sound, leaves), `done` when it has settled.
   */
  placeWall(scene: Phaser.Scene, p: number, m: Move, land: () => void, done: () => void): void {
    const w = this.stock[p].pop() ?? makeWall(this.kit, this.o.seats[p]);
    if (!w.parent) this.root.add(w);
    this.walls.set(m, w);
    const { pos, rot } = this.wallPos(m);
    const from = w.position.clone();
    const rot0 = w.rotation.y;
    // turn the short way round to the groove's direction
    let rot1 = rot;
    while (rot1 - rot0 > Math.PI / 2) rot1 -= Math.PI;
    while (rot1 - rot0 < -Math.PI / 2) rot1 += Math.PI;
    const k = { t: 0 };
    const pawn = this.pawns[p];
    pawn.play('interact-right', 0.1, 1.3);
    scene.tweens.add({
      targets: k, t: 1, duration: 520, ease: 'Sine.easeInOut',
      onUpdate: () => {
        w.position.set(from.x + (pos.x - from.x) * k.t, Math.sin(k.t * Math.PI * 0.5) * 1.5, from.z + (pos.z - from.z) * k.t);
        w.rotation.y = rot0 + (rot1 - rot0) * k.t;
        w.scale.setScalar(STOCK_SCALE + (1 - STOCK_SCALE) * k.t);
      },
      onComplete: () => {
        scene.tweens.add({
          targets: w.position, y: 0, duration: 170, ease: 'Quad.easeIn',
          onComplete: () => {
            land();
            w.scale.set(1.04, 0.78, 1.04);
            scene.tweens.add({ targets: w.scale, x: 1, y: 1, z: 1, duration: 320, ease: 'Back.easeOut', onComplete: done });
          },
        });
      },
    });
  }

  /** Undo: the wall lifts out of its groove and goes back to the player's row. */
  liftWall(scene: Phaser.Scene, p: number, m: Move): void {
    const w = this.walls.get(m);
    if (!w) return;
    this.walls.delete(m);
    const row = this.stock[p];
    row.push(w);
    const target = new THREE.Group();
    this.placeStock(target, this.o.seats[p], row.length - 1, this.o.walls);
    const from = w.position.clone();
    const rot0 = w.rotation.y;
    const k = { t: 0 };
    scene.tweens.add({
      targets: k, t: 1, duration: 420, ease: 'Sine.easeInOut',
      onUpdate: () => {
        w.position.set(from.x + (target.position.x - from.x) * k.t, Math.sin(k.t * Math.PI) * 1.1, from.z + (target.position.z - from.z) * k.t);
        w.rotation.y = rot0 + (target.rotation.y - rot0) * k.t;
        w.scale.setScalar(1 + (STOCK_SCALE - 1) * k.t);
      },
    });
  }

  /** Slides a pawn back to a square (undo). */
  slidePawn(scene: Phaser.Scene, p: number, to: number): void {
    const pawn = this.pawns[p];
    const b = this.squarePos(to);
    scene.tweens.killTweensOf(pawn.root.position);
    scene.tweens.add({ targets: pawn.root.position, x: b.x, z: b.z, duration: 300, ease: 'Sine.easeInOut' });
    pawn.face(this.restYaw(pawn.seat));
  }

  /** Puts everything where a position says, at once (a resync, a staged test position). */
  syncTo(pos: number[], placed: Move[], placedBy: number[], wallsLeft: number[]): void {
    pos.forEach((s, p) => { this.pawns[p].root.position.copy(this.squarePos(s)); this.pawns[p].lift = 0; });
    // every wall back into the rows, then the placed ones onto the board
    for (const [, w] of this.walls) w.removeFromParent();
    this.walls.clear();
    this.stock.forEach((row) => row.forEach((w) => w.removeFromParent()));
    this.o.seats.forEach((seat, p) => {
      const row: THREE.Group[] = [];
      for (let i = 0; i < wallsLeft[p]; i++) {
        const w = makeWall(this.kit, seat);
        w.scale.setScalar(STOCK_SCALE);
        this.placeStock(w, seat, i, this.o.walls);
        this.root.add(w);
        row.push(w);
      }
      this.stock[p] = row;
    });
    placed.forEach((m, i) => {
      const w = makeWall(this.kit, this.o.seats[placedBy[i] ?? 0]);
      const { pos: wp, rot } = this.wallPos(m);
      w.position.copy(wp);
      w.rotation.y = rot;
      this.root.add(w);
      this.walls.set(m, w);
    });
  }

  /** A goal strip glows while its player is near. */
  update(dt: number, near: boolean[] = []): void {
    this.time += dt;
    for (const p of this.pawns) p.update(dt);
    const a = 0.55 + Math.sin(this.time * 4) * 0.25;
    for (const m of this.targets) if (m.visible) (m.material as THREE.MeshBasicMaterial).opacity = a + 0.25;
    if (this.cursor.visible) this.cursor.position.y = TOP + 0.012 + Math.sin(this.time * 5) * 0.01;
    this.goalStrips.forEach((s, i) => { s.position.y = 0.02 + (near[i] ? Math.abs(Math.sin(this.time * 3)) * 0.05 : 0); });
  }

  /** Squares on a player's goal line (for the end celebration). */
  goalSquares(seat: number): number[] {
    const out: number[] = [];
    for (let s = 0; s < N * N; s++) if (onGoal(SIDES[seat].goal, s)) out.push(s);
    return out;
  }
}
