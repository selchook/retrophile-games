// Belt Works: the 3D view. A factory floor of square cells (cell (x, z) spans x..x+1, z..z+1; its
// centre is (x + 0.5, z + 0.5)), drawn with Kenney's Factory Kit:
//   - the floor: steel tiles with a grid, hazard-striped low walls round the edge, crates inside;
//   - hoppers over the sources (a sign with the part and how many), loading doors over the docks (a
//     sign with the order and its count, green when it will be met), painters (a lamp in the paint's
//     colour and an arrow out), the packer, scanners (a lamp in the colour they let straight through,
//     a coloured arrow straight on and a white one to the side), crossings and fixed belts;
//   - the player's belts: a conveyor per cell with chevrons scrolling the way it runs;
//   - edit mode: a dotted path from every hopper showing where its parts will go, in their colour as
//     the machines change them, ending in a tick at the right door or a cross where it goes wrong;
//     the cursor square under the pointer or the keyboard's pen;
//   - a run: every part on its way (cogs in their colour, boxes with a colour tag), paint splashes,
//     sparks at the doors, a red cross where the run fails;
//   - round the floor: the hall's back wall, a crane, robot arms, pipes and the foreman (the player's
//     own character), who cheers or shakes their head.
import Phaser from 'phaser';
import { isLandscape } from '@core';
import { THREE, World3D, model, modelClips, playerCharacter3d, hasModel } from '@core/three';
import { kitMap, placeModel, Merger, kitGroup, wholeGeometry, bounds, type KitName } from './kit';
import { DX, DZ, MIX_COLOR, SPEED, STAGGER, GAP, opposite, type Dir, type Part, type Cell } from './defs';
import type { Board, Trip, Outcome, DockState } from './board';
import { INK, css, shade, cog, partIcon, hazard, STEEL, STEEL_DARK, ORANGE, SUN, GO, STOP } from './paint';

// ------------------------------------------------------------------ textures

function canvasTex(draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, w = 128, h = w): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!;
  draw(c, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A floor tile: brushed steel with a darker seam round it and four little bolts. */
function tile(c: CanvasRenderingContext2D, s: number): void {
  const g = c.createLinearGradient(0, 0, s, s);
  g.addColorStop(0, '#5f63ac'); g.addColorStop(1, '#53579e');
  c.fillStyle = g; c.fillRect(0, 0, s, s);
  c.globalAlpha = 0.06;
  for (let i = 0; i < 60; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#000020'; c.fillRect(0, (i * 37) % s, s, 1); }
  c.globalAlpha = 1;
  c.lineWidth = s * 0.05; c.strokeStyle = '#34376e'; c.strokeRect(s * 0.025, s * 0.025, s * 0.95, s * 0.95);
  c.lineWidth = s * 0.012; c.strokeStyle = 'rgba(190,196,255,0.35)'; c.strokeRect(s * 0.06, s * 0.06, s * 0.88, s * 0.88);
  c.fillStyle = '#3a3d78';
  for (const [x, y] of [[0.12, 0.12], [0.88, 0.12], [0.12, 0.88], [0.88, 0.88]]) { c.beginPath(); c.arc(s * x, s * y, s * 0.025, 0, Math.PI * 2); c.fill(); }
}

function concrete(c: CanvasRenderingContext2D, s: number): void {
  c.fillStyle = '#2f3060'; c.fillRect(0, 0, s, s);
  c.globalAlpha = 0.12;
  for (let i = 0; i < 400; i++) { c.fillStyle = i % 3 ? '#8088d0' : '#101030'; c.fillRect((i * 97) % s, (i * 61) % s, 2, 2); }
  c.globalAlpha = 1;
  c.lineWidth = 2; c.strokeStyle = 'rgba(20,20,50,0.5)'; c.strokeRect(1, 1, s - 2, s - 2);
}

/** Chevrons pointing north (the canvas's top), repeating along the belt. */
function chevrons(c: CanvasRenderingContext2D, w: number, h: number, color: string): void {
  c.clearRect(0, 0, w, h);
  c.fillStyle = color;
  const n = 2, step = h / n;
  for (let i = 0; i < n; i++) {
    const y = i * step + step * 0.2;
    c.beginPath();
    c.moveTo(w * 0.5, y); c.lineTo(w * 0.86, y + step * 0.42); c.lineTo(w * 0.72, y + step * 0.56);
    c.lineTo(w * 0.5, y + step * 0.34); c.lineTo(w * 0.28, y + step * 0.56); c.lineTo(w * 0.14, y + step * 0.42); c.closePath(); c.fill();
  }
}

function ring(c: CanvasRenderingContext2D, s: number, color: string): void {
  c.lineWidth = s * 0.08; c.strokeStyle = color; c.lineJoin = 'round';
  c.beginPath(); c.roundRect(s * 0.06, s * 0.06, s * 0.88, s * 0.88, s * 0.14); c.stroke();
  c.fillStyle = color.replace(/[\d.]+\)$/, '0.16)'); c.fill();
}

function dot(c: CanvasRenderingContext2D, s: number): void {
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(s / 2, s / 2, s * 0.36, 0, Math.PI * 2); c.fill();
  c.lineWidth = s * 0.1; c.strokeStyle = 'rgba(20,20,50,0.9)'; c.stroke();
}

function sparkTex(c: CanvasRenderingContext2D, s: number): void {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,230,160,0.8)'); g.addColorStop(1, 'rgba(255,190,90,0)');
  c.fillStyle = g; c.fillRect(0, 0, s, s);
}

function blob(c: CanvasRenderingContext2D, s: number): void {
  c.fillStyle = '#ffffff';
  c.beginPath();
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, r = s * (0.3 + 0.1 * Math.sin(i * 2.7));
    c.lineTo(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r);
  }
  c.fill();
}

function puff(c: CanvasRenderingContext2D, s: number): void {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(230,232,255,0.9)'); g.addColorStop(1, 'rgba(160,164,220,0)');
  c.fillStyle = g; c.fillRect(0, 0, s, s);
}

function markTex(ok: boolean): (c: CanvasRenderingContext2D, s: number) => void {
  return (c, s) => {
    c.fillStyle = css(ok ? GO : STOP); c.beginPath(); c.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2); c.fill();
    c.lineWidth = s * 0.07; c.strokeStyle = INK; c.stroke();
    c.lineWidth = s * 0.12; c.strokeStyle = '#ffffff'; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
    if (ok) { c.moveTo(s * 0.28, s * 0.52); c.lineTo(s * 0.44, s * 0.68); c.lineTo(s * 0.73, s * 0.34); }
    else { c.moveTo(s * 0.33, s * 0.33); c.lineTo(s * 0.67, s * 0.67); c.moveTo(s * 0.67, s * 0.33); c.lineTo(s * 0.33, s * 0.67); }
    c.stroke();
  };
}

// ------------------------------------------------------------------ particles

interface Particle { s: THREE.Sprite; v: THREE.Vector3; life: number; t: number; size: number; grav: number }

class Fx {
  private pool: Particle[] = [];
  private live: Particle[] = [];
  constructor(private parent: THREE.Object3D) {}

  emit(mat: THREE.SpriteMaterial, p: THREE.Vector3, n: number, o: { up?: number; spread?: number; life?: number; size?: number; grav?: number } = {}): void {
    for (let i = 0; i < n; i++) {
      let q = this.pool.pop();
      if (!q) { q = { s: new THREE.Sprite(mat), v: new THREE.Vector3(), life: 1, t: 0, size: 0.2, grav: 5 }; q.s.renderOrder = 12; this.parent.add(q.s); }
      q.s.material = mat;
      q.s.visible = true;
      q.s.position.copy(p);
      const sp = o.spread ?? 1.2, a = Math.random() * Math.PI * 2;
      q.v.set(Math.cos(a) * sp * Math.random(), (o.up ?? 2.2) * (0.7 + Math.random() * 0.6), Math.sin(a) * sp * Math.random());
      q.life = (o.life ?? 0.8) * (0.8 + Math.random() * 0.4);
      q.t = 0;
      q.grav = o.grav ?? 5.5;
      q.size = (o.size ?? 0.2) * (0.8 + Math.random() * 0.4);
      q.s.scale.setScalar(q.size);
      this.live.push(q);
    }
  }

  update(dt: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const q = this.live[i];
      q.t += dt;
      q.v.y -= q.grav * dt;
      q.s.position.addScaledVector(q.v, dt);
      const k = q.t / q.life;
      q.s.scale.setScalar(q.size * (k < 0.15 ? k / 0.15 : 1 - Math.max(0, k - 0.6) / 0.4));
      if (q.t >= q.life || q.s.position.y < 0) { q.s.visible = false; this.live.splice(i, 1); this.pool.push(q); }
    }
  }

  clear(): void { for (const q of this.live) { q.s.visible = false; this.pool.push(q); } this.live = []; }
}

// ------------------------------------------------------------------ signs

/** A sign drawn on a canvas sprite: redrawn only when what it says changes. */
class Sign {
  readonly sprite: THREE.Sprite;
  private tex: THREE.CanvasTexture;
  private c: CanvasRenderingContext2D;
  private said = '';

  constructor(parent: THREE.Object3D, x: number, y: number, z: number, scale: number) {
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 128;
    this.c = cv.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(cv);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthTest: false }));
    this.sprite.renderOrder = 20;
    this.sprite.position.set(x, y, z);
    this.sprite.scale.set(scale, scale / 2, 1);
    parent.add(this.sprite);
  }

  /** The part, then a line of text, on a panel whose rim says the state. */
  set(p: Part, text: string, rim: number, glow = false): void {
    const key = `${p.mix}${p.boxed}|${text}|${rim}|${glow}`;
    if (key === this.said) return;
    this.said = key;
    const c = this.c, w = 256, h = 128;
    c.clearRect(0, 0, w, h);
    if (glow) { c.save(); c.shadowColor = css(rim); c.shadowBlur = 18; c.fillStyle = css(rim); c.beginPath(); c.roundRect(12, 14, w - 24, h - 28, 24); c.fill(); c.restore(); }
    c.fillStyle = 'rgba(20,20,48,0.92)'; c.beginPath(); c.roundRect(12, 14, w - 24, h - 28, 24); c.fill();
    c.lineWidth = 7; c.strokeStyle = css(rim); c.stroke();
    c.save(); c.translate(22, 20); partIcon(c, 88, p); c.restore();
    c.font = 'bold 54px "Saira Stencil One", "Nunito", sans-serif';
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 8; c.strokeStyle = INK; c.strokeText(text, 172, 66);
    c.fillStyle = '#ffffff'; c.fillText(text, 172, 66);
    this.tex.needsUpdate = true;
  }

  set visible(v: boolean) { this.sprite.visible = v; }
}

// ------------------------------------------------------------------ the view

/** Model scale for a machine so it sits on one cell (it pokes a little into the cells it joins). */
const MACHINE_S = 0.8;
/** The belts' top, where parts ride. */
const TOP = 0.42;
/** Where a loose cog and a box sit on a belt. */
const COG_Y = TOP + 0.06;

/** The rect of the screen the floor must fit (game pixels). */
export interface Rect { x: number; y: number; w: number; h: number }

export type RunEvent =
  | { k: 'emit'; src: number }
  | { k: 'change'; kind: 'paint' | 'pack'; x: number; z: number; mix: number }
  | { k: 'scan'; x: number; z: number; match: boolean }
  | { k: 'arrive'; dock: number; ok: boolean; got: number; n: number }
  | { k: 'fail'; kind: string; x: number; z: number }
  | { k: 'done' };

interface Item {
  trip: Trip;
  t0: number;
  root: THREE.Group;
  cog: THREE.Mesh;
  box: THREE.Group;
  tag: THREE.Mesh;
  /** The step whose part it shows. */
  shown: number;
  out: boolean;
  /** The cycle a looping part goes round (its first step), or -1. */
  loopAt: number;
  fall: number;
  emitted: boolean;
}

interface RunState { board: Board; outcome: Outcome; t: number; items: Item[]; got: number[]; failed: boolean; done: boolean }

const CAM = { fov: 34 };

export class View {
  readonly world: World3D;
  private mat: THREE.MeshLambertMaterial;
  private glassMat: THREE.MeshLambertMaterial;
  private floorRoot: THREE.Group | null = null;
  private beltRoot = new THREE.Group();
  private own: THREE.BufferGeometry[] = [];
  private ownMats: THREE.Material[] = [];
  private beltGeo: THREE.BufferGeometry;
  private fixedGeo: THREE.BufferGeometry;
  private decalGeo: THREE.BufferGeometry;
  private chevTex: THREE.CanvasTexture;
  private chevFixedTex: THREE.CanvasTexture;
  private chevMat: THREE.MeshBasicMaterial;
  private chevFixedMat: THREE.MeshBasicMaterial;
  private cogGeo: THREE.BufferGeometry;
  private boxGeo: THREE.BufferGeometry;
  private tagGeo: THREE.BufferGeometry;
  private cogMats: THREE.MeshLambertMaterial[];
  private tagMats: THREE.MeshBasicMaterial[];
  private paintMats: THREE.SpriteMaterial[];
  private sparkMat: THREE.SpriteMaterial;
  private puffMat: THREE.SpriteMaterial;
  private dots: THREE.InstancedMesh;
  private dotPaths: { pts: THREE.Vector3[]; cols: THREE.Color[]; len: number }[] = [];
  private marks: THREE.Sprite[] = [];
  private markOk: THREE.SpriteMaterial;
  private markBad: THREE.SpriteMaterial;
  private cursor: THREE.Mesh;
  private cursorMats: { idle: THREE.MeshBasicMaterial; pen: THREE.MeshBasicMaterial; bad: THREE.MeshBasicMaterial };
  private failMark: THREE.Sprite;
  private failCell: THREE.Mesh;
  private dockSigns: Sign[] = [];
  private srcSigns: Sign[] = [];
  private lamps: THREE.Mesh[] = [];
  private machines: { obj: THREE.Object3D; base: number; x: number; z: number; bump: number }[] = [];
  private doors: THREE.Object3D[] = [];
  private arms: { obj: THREE.Object3D; parts: THREE.Object3D[]; phase: number }[] = [];
  private foreman: { root: THREE.Object3D; mixer: THREE.AnimationMixer; actions: Map<string, THREE.AnimationAction>; current: THREE.AnimationAction | null; once: number } | null = null;
  private fx: Fx;
  private itemPool: Item[] = [];
  private run: RunState | null = null;
  private board: Board | null = null;
  private beltVersion = -1;
  private t = 0;
  private flow = 0;
  private fitted: { rect: Rect; dist: number; pitch: number; target: THREE.Vector3; offX: number; offY: number } | null = null;
  private rect: Rect;
  private shake = 0;
  private ray = new THREE.Raycaster();
  /** The menu's backdrop: the camera sways slowly. */
  decor = false;
  /** The preview path shows (edit mode). */
  previewOn = true;
  /** Speed of a run (fast forward). */
  speed = 1;
  /** Phones in portrait see a wide floor from its east side, its long side running down the screen
   *  (bigger cells for fingers); the hall round it turns with it so nothing stands before the camera. */
  turned = false;

  constructor(private scene: Phaser.Scene, o: { quality?: number; decor?: boolean } = {}) {
    this.decor = !!o.decor;
    this.world = new World3D(scene, { fov: CAM.fov, background: 0x1c1d3c, quality: o.quality ?? 1, far: 200, fog: { color: 0x1c1d3c, near: 30, far: 70 } });
    this.world.addLights({ sky: 0xe8ecff, ground: 0x4a3a5a, ambient: 1.9, sun: 0xfff2e0, intensity: 2.0, dir: [-0.4, 1, 0.65], extent: 10 });
    if (this.world.sun) this.world.sun.shadow.mapSize.set(o.decor ? 1024 : 2048, o.decor ? 1024 : 2048);
    const map = kitMap();
    this.mat = new THREE.MeshLambertMaterial({ map });
    this.glassMat = new THREE.MeshLambertMaterial({ color: 0xbfe8ff, emissive: 0x3a5a90, transparent: true, opacity: 0.45, depthWrite: false });
    this.rect = { x: 0, y: 0, w: scene.scale.width, h: scene.scale.height };
    // belts
    this.beltGeo = wholeGeometry('conveyor');
    this.fixedGeo = wholeGeometry('conveyor-stripe');
    this.decalGeo = new THREE.PlaneGeometry(0.78, 0.86).rotateX(-Math.PI / 2);
    this.chevTex = canvasTex((c, w, h) => chevrons(c, w, h, 'rgba(255,214,90,0.95)'), 64, 128);
    this.chevTex.wrapT = THREE.RepeatWrapping;
    this.chevFixedTex = canvasTex((c, w, h) => chevrons(c, w, h, 'rgba(255,150,60,0.95)'), 64, 128);
    this.chevFixedTex.wrapT = THREE.RepeatWrapping;
    this.chevMat = new THREE.MeshBasicMaterial({ map: this.chevTex, transparent: true, depthWrite: false });
    this.chevFixedMat = new THREE.MeshBasicMaterial({ map: this.chevFixedTex, transparent: true, depthWrite: false });
    this.world.scene.add(this.beltRoot);
    // parts
    this.cogGeo = wholeGeometry('cog-a');
    this.boxGeo = wholeGeometry('box-small');
    this.tagGeo = new THREE.CircleGeometry(0.13, 20).rotateX(-Math.PI / 2);
    this.cogMats = MIX_COLOR.map((c) => new THREE.MeshLambertMaterial({ color: c, emissive: shade(c, -0.6), emissiveIntensity: 0.6 }));
    this.tagMats = MIX_COLOR.map((c) => new THREE.MeshBasicMaterial({ color: c }));
    const blobTex = canvasTex(blob, 64);
    this.paintMats = MIX_COLOR.map((c) => new THREE.SpriteMaterial({ map: blobTex, color: c, transparent: true, depthWrite: false }));
    this.sparkMat = new THREE.SpriteMaterial({ map: canvasTex(sparkTex, 64), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.puffMat = new THREE.SpriteMaterial({ map: canvasTex(puff, 64), transparent: true, depthWrite: false });
    this.fx = new Fx(this.world.scene);
    // the preview's dots
    const dotGeo = new THREE.CircleGeometry(0.075, 12).rotateX(-Math.PI / 2);
    const dotMat = new THREE.MeshBasicMaterial({ map: canvasTex(dot, 64), transparent: true, depthWrite: false });
    this.dots = new THREE.InstancedMesh(dotGeo, dotMat, 600);
    this.dots.count = 0;
    this.dots.renderOrder = 6;
    this.dots.frustumCulled = false;
    this.world.scene.add(this.dots);
    this.markOk = new THREE.SpriteMaterial({ map: canvasTex(markTex(true), 96), transparent: true, depthTest: false });
    this.markBad = new THREE.SpriteMaterial({ map: canvasTex(markTex(false), 96), transparent: true, depthTest: false });
    // the cursor
    const cg = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.cursorMats = {
      idle: new THREE.MeshBasicMaterial({ map: canvasTex((c, s) => ring(c, s, 'rgba(255,214,90,0.95)')), transparent: true, depthWrite: false }),
      pen: new THREE.MeshBasicMaterial({ map: canvasTex((c, s) => ring(c, s, 'rgba(90,230,130,0.95)')), transparent: true, depthWrite: false }),
      bad: new THREE.MeshBasicMaterial({ map: canvasTex((c, s) => ring(c, s, 'rgba(255,90,74,0.95)')), transparent: true, depthWrite: false }),
    };
    this.cursor = new THREE.Mesh(cg, this.cursorMats.idle);
    this.cursor.renderOrder = 7;
    this.cursor.visible = false;
    this.world.scene.add(this.cursor);
    this.failCell = new THREE.Mesh(cg, this.cursorMats.bad);
    this.failCell.renderOrder = 7;
    this.failCell.visible = false;
    this.world.scene.add(this.failCell);
    this.failMark = new THREE.Sprite(this.markBad);
    this.failMark.renderOrder = 22;
    this.failMark.visible = false;
    this.world.scene.add(this.failMark);
    this.makeHall();
  }

  // ---------------------------------------------------------------- the hall round the floor

  private makeHall(): void {
    const ct = canvasTex(concrete, 128);
    ct.wrapS = ct.wrapT = THREE.RepeatWrapping;
    ct.repeat.set(30, 30);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: ct }));
    ground.position.set(5, -0.02, 4);
    ground.receiveShadow = true;
    this.world.scene.add(ground);
  }

  // ---------------------------------------------------------------- a level's floor

  /** Builds a level's floor (frees the last one's own geometry). */
  /** `turn`: a wide floor may be turned on a phone in portrait (play); the map's preview keeps it flat. */
  build(board: Board, turn = true): void {
    this.endRun();
    this.board = board;
    if (this.floorRoot) { this.world.scene.remove(this.floorRoot); this.floorRoot = null; }
    for (const g of this.own) g.dispose();
    for (const m of this.ownMats) m.dispose();
    this.own = [];
    this.ownMats = [];
    this.dockSigns = [];
    this.srcSigns = [];
    this.lamps = [];
    this.machines = [];
    this.doors = [];
    this.arms = [];
    this.fitted = null;
    this.beltVersion = -1;
    const root = new THREE.Group();
    this.floorRoot = root;
    this.world.scene.add(root);
    const W = board.W, H = board.H;
    this.turned = turn && !this.decor && !isLandscape() && W > H;
    const still = new Merger();
    // floor tiles: one quad per cell that is not nothing
    const quads: number[] = [], uvs: number[] = [], norms: number[] = [];
    const wallTops: number[] = [], wallUvs: number[] = [];
    const walls = new Merger();
    const quad = (arr: number[], uv: number[], x: number, y: number, z: number, s = 1) => {
      arr.push(x, y, z, x, y, z + s, x + s, y, z + s, x, y, z, x + s, y, z + s, x + s, y, z);
      uv.push(0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1, 1);
    };
    const wallBox = new THREE.BoxGeometry(1, 0.55, 1).translate(0.5, 0.275, 0.5);
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      const c = board.cell(x, z);
      if (c.k === 'void') continue;
      const edge = x === 0 || z === 0 || x === W - 1 || z === H - 1;
      if (c.k === 'wall' && edge) {
        walls.add(wallBox, new THREE.Matrix4().makeTranslation(x, 0, z));
        quad(wallTops, wallUvs, x, 0.551, z);
        continue;
      }
      quad(quads, uvs, x, 0, z);
      for (let i = 0; i < 6; i++) norms.push(0, 1, 0);
      if (c.k === 'wall') this.crates(still, x, z);
    }
    const floorGeo = new THREE.BufferGeometry();
    floorGeo.setAttribute('position', new THREE.Float32BufferAttribute(quads, 3));
    floorGeo.setAttribute('normal', new THREE.Float32BufferAttribute(norms, 3));
    floorGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    const floorMat = new THREE.MeshLambertMaterial({ map: canvasTex(tile, 128) });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    root.add(floor);
    const wallGeo = walls.build();
    const wallMat = new THREE.MeshLambertMaterial({ color: STEEL_DARK });
    const wallMesh = new THREE.Mesh(wallGeo, wallMat);
    wallMesh.castShadow = wallMesh.receiveShadow = true;
    root.add(wallMesh);
    const topGeo = new THREE.BufferGeometry();
    topGeo.setAttribute('position', new THREE.Float32BufferAttribute(wallTops, 3));
    topGeo.setAttribute('uv', new THREE.Float32BufferAttribute(wallUvs, 2));
    topGeo.computeVertexNormals();
    const hazTex = canvasTex((c, s) => { hazard(c, 0, 0, s, s, s / 4); c.lineWidth = 6; c.strokeStyle = 'rgba(20,20,50,0.6)'; c.strokeRect(0, 0, s, s); }, 64);
    const topMat = new THREE.MeshLambertMaterial({ map: hazTex });
    root.add(new THREE.Mesh(topGeo, topMat));
    this.own.push(floorGeo, wallGeo, topGeo);
    this.ownMats.push(floorMat, wallMat, topMat);
    wallBox.dispose();
    // the cells' things
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) this.thing(root, still, board.cell(x, z), x, z);
    if (this.turned) this.surroundings(still, H, W); else this.surroundings(still, W, H);
    const sg = still.build();
    this.own.push(sg);
    const stillMesh = new THREE.Mesh(sg, this.mat);
    stillMesh.castShadow = stillMesh.receiveShadow = true;
    root.add(stillMesh);
    if (this.turned) this.makeForeman(root, H, W); else this.makeForeman(root, W, H);
    this.refreshBelts(board, true);
    this.world.followSun(new THREE.Vector3(W / 2, 0, H / 2));
    if (this.world.sun) {
      const e = Math.max(W, H) * 0.85 + 2;
      Object.assign(this.world.sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e });
      this.world.sun.shadow.camera.updateProjectionMatrix();
    }
  }

  /** A stack of crates on an inside wall cell. */
  private crates(m: Merger, x: number, z: number): void {
    const r = ((x * 7 + z * 13) % 4) * (Math.PI / 2);
    m.model('box-large', placeModel('box-large', x + 0.5, 0, z + 0.5, r, 0.82));
    if ((x + z) % 2 === 0) m.model('box-small', placeModel('box-small', x + 0.45, 0.45, z + 0.5, r + 0.4, 0.9));
  }

  /** What stands on a cell: a hopper, a door, a machine, a crossing, a fixed belt. */
  private thing(root: THREE.Group, still: Merger, c: Cell, x: number, z: number): void {
    const cx = x + 0.5, cz = z + 0.5;
    switch (c.k) {
      case 'src': {
        still.model('hopper-high-square', placeModel('hopper-high-square', cx, 0, cz, 0, 0.78));
        // a short chute towards the floor: a belt stub
        still.add(this.fixedGeo, placeModel('conveyor-stripe', cx + DX[c.d] * 0.3, 0, cz + DZ[c.d] * 0.3, yawAlong(c.d), [0.7, 0.9, 0.5]));
        this.lamp(root, cx, 1.24, cz, MIX_COLOR[c.part.mix], 0.16);
        this.arrow(root, cx + DX[c.d] * 0.55, 0.47, cz + DZ[c.d] * 0.55, c.d, MIX_COLOR[c.part.mix], 0.55);
        const s = new Sign(root, cx, 2.05, cz, 1.05);
        s.set(c.part, '×' + c.n, ORANGE);
        this.srcSigns[c.id] = s;
        break;
      }
      case 'dock': {
        const f = c.face;
        // the doorway in the wall, opening towards the floor
        const back = opposite(f);
        const dx = cx + DX[back] * 0.18, dz = cz + DZ[back] * 0.18;
        still.model('structure-doorway-wide', placeModel('structure-doorway-wide', dx, 0, dz, yawAlong(f) + Math.PI / 2, [0.5, 0.42, 0.25]));
        const door = kitGroup('door-wide-open', this.mat, this.glassMat, placeModel('door-wide-open', dx, 0.42, dz, yawAlong(f) + Math.PI / 2, [0.48, 0.5, 0.5]));
        root.add(door);
        this.doors.push(door);
        // a floor plate in front of the door, and the order on a hanging sign
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: canvasTex((cc, s) => { hazard(cc, 0, 0, s, s, s / 5); cc.fillStyle = 'rgba(30,30,70,0.85)'; cc.fillRect(s * 0.14, s * 0.14, s * 0.72, s * 0.72); }, 64) }));
        this.own.push(plate.geometry);
        this.ownMats.push(plate.material as THREE.Material);
        plate.position.set(cx, 0.01, cz);
        root.add(plate);
        const s = new Sign(root, cx + DX[f] * 0.15, 2.0, cz + DZ[f] * 0.15, 1.15);
        s.set(c.want, '0/' + c.n, 0x8a8ec8);
        this.dockSigns[c.id] = s;
        break;
      }
      case 'paint': case 'pack': case 'scan': {
        const n: KitName = c.k === 'paint' ? 'machine' : c.k === 'pack' ? 'machine-window' : 'scanner-low';
        const scale = c.k === 'scan' ? 0.85 : MACHINE_S;
        const g = kitGroup(n, this.mat, this.glassMat, placeModel(n, 0, 0, 0, yawAlong(c.d) + (c.k === 'scan' ? Math.PI / 2 : 0), scale));
        const holder = new THREE.Group();
        holder.position.set(cx, 0, cz);
        holder.add(g);
        root.add(holder);
        this.machines.push({ obj: holder, base: 0, x, z, bump: 0 });
        // the belt through it
        still.add(this.beltGeo, placeModel('conveyor', cx, 0, cz, yawAlong(c.d), [0.95, 1, 1]));
        const top = c.k === 'scan' ? 1.1 : 1.08;
        if (c.k === 'paint') {
          this.lamp(root, cx, top + 0.08, cz, MIX_COLOR[c.c], 0.2);
          this.arrow(root, cx + DX[c.d] * 0.5, 0.47, cz + DZ[c.d] * 0.5, c.d, MIX_COLOR[c.c], 0.5);
        } else if (c.k === 'pack') {
          this.arrow(root, cx + DX[c.d] * 0.5, 0.47, cz + DZ[c.d] * 0.5, c.d, ORANGE, 0.5);
          const box = new THREE.Mesh(this.boxGeo, this.mat);
          box.scale.setScalar(0.5);
          box.position.set(cx, top, cz);
          box.castShadow = true;
          root.add(box);
        } else {
          this.lamp(root, cx, top + 0.06, cz, MIX_COLOR[c.c], 0.17);
          this.arrow(root, cx + DX[c.d] * 0.5, 0.47, cz + DZ[c.d] * 0.5, c.d, MIX_COLOR[c.c], 0.5);
          this.arrow(root, cx + DX[c.alt] * 0.5, 0.47, cz + DZ[c.alt] * 0.5, c.alt, 0xf4f4ff, 0.42);
        }
        break;
      }
      case 'cross': {
        still.model('conveyor-cross', placeModel('conveyor-cross', cx, 0, cz));
        for (const d of [0, 1] as Dir[]) this.decal(root, cx, cz, d, this.chevFixedMat, 0.5);
        for (const d of [2, 3] as Dir[]) this.decal(root, cx, cz, d, this.chevFixedMat, 0.5);
        break;
      }
      case 'fixed': {
        still.add(this.fixedGeo, placeModel('conveyor-stripe', cx, 0, cz, yawAlong(c.d)));
        this.decal(root, cx, cz, c.d, this.chevFixedMat);
        break;
      }
      default: break;
    }
  }

  /** A glowing lamp in a colour (a painter's paint, a scanner's colour, a hopper's part). */
  private lamp(root: THREE.Group, x: number, y: number, z: number, color: number, r: number): void {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 10), new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.55 }));
    this.own.push(m.geometry);
    this.ownMats.push(m.material as THREE.Material);
    m.position.set(x, y, z);
    m.castShadow = true;
    root.add(m);
    this.lamps.push(m);
  }

  /** A flat arrow on the floor pointing d (a machine's way out). */
  private arrow(root: THREE.Group, x: number, y: number, z: number, d: Dir, color: number, s: number): void {
    const mat = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.35 });
    this.ownMats.push(mat);
    const m = new THREE.Mesh(wholeGeometry('arrow-basic'), mat);
    const b = bounds('arrow-basic');
    m.geometry.computeBoundingBox();
    m.scale.setScalar(s);
    m.rotation.y = yawAlong(d) + ARROW_YAW;
    m.position.set(x, y - b.min.y * s, z);
    root.add(m);
  }

  /** The chevrons on a belt, pointing d. */
  private decal(root: THREE.Object3D, x: number, z: number, d: Dir, mat: THREE.Material, len = 1): THREE.Mesh {
    const m = new THREE.Mesh(this.decalGeo, mat);
    m.position.set(x, TOP + 0.006, z);
    m.rotation.y = yawNorth(d);
    m.scale.set(1, 1, len);
    m.renderOrder = 3;
    root.add(m);
    return m;
  }

  /** The hall round the floor: the back wall with windows, a crane, robot arms by the doors, pipes, cones. */
  /** W and H as the camera sees them (the floor's, swapped when turned). */
  private surroundings(m: Merger, W: number, H: number): void {
    const put = (n: KitName, x: number, y: number, z: number, rot: number, sc: number | [number, number, number]) => {
      const [rx, rz, ry] = this.unturn(x, z, rot);
      m.model(n, placeModel(n, rx, y, rz, ry, sc));
    };
    for (let x = -3; x < W + 3; x += 2) put('structure-window-wide', x + 1, 0, -1.6, 0, [1, 1.1, 0.6]);
    put('crane', -2.4, 0, H * 0.35, Math.PI / 2, 0.9);
    put('pipe-large-long', W + 1.6, 0, 1.2, Math.PI / 2, 0.8);
    put('pipe-large', W + 1.6, 0, 2.9, 0, 0.8);
    put('hopper-round', W + 1.8, 0, H - 1.2, 0, 0.9);
    put('machine-connection-pipe', -1.8, 0, H - 1.5, Math.PI / 2, 0.85);
    put('box-large', W + 1.3, 0, H + 0.4, 0.3, 0.9);
    put('box-small', W + 1.2, 0.5, H + 0.4, 0.8, 0.9);
    put('box-wide', -1.4, 0, -0.3, 0.2, 0.9);
    for (const [x, z] of [[-0.7, H + 0.5], [W + 0.7, -0.5]]) put('cone', x, 0, z, 0, 1);
    put('screen-wide', W / 2, 0, -1.0, 0, 0.9);
    for (const [x, z] of [[-0.55, -0.55], [W + 0.55, -0.55]]) put('warning-traffic', x, 0, z, 0, 1);
  }

  /** A spot laid out as the camera sees the hall (its back wall at the top) to the floor's own
   *  coordinates: the same when the view is not turned; turned, the camera's left-right runs along
   *  -z and its depth along +x. Returns x, z and the yaw. */
  private unturn(x: number, z: number, rot: number): [number, number, number] {
    if (!this.turned || !this.board) return [x, z, rot];
    return [z, this.board.H - x, rot + Math.PI / 2];
  }

  /** The floor direction a screen direction (0 up, 1 right, 2 down, 3 left) points along. */
  screenDir(k: number): Dir { return (this.turned ? [3, 0, 1, 2][k] : k) as Dir; }

  private makeForeman(root: THREE.Group, W: number, H: number): void {
    this.foreman = null;
    const key = playerCharacter3d();
    if (!hasModel(key)) return;
    const obj = model(key, { shadows: true });
    obj.scale.setScalar(0.95);
    const [fx, fz, fr] = this.unturn(W + 0.9, H - 0.6, -Math.PI / 2 - 0.5);
    obj.position.set(fx, 0, fz);
    obj.rotation.y = fr;
    root.add(obj);
    const mixer = new THREE.AnimationMixer(obj);
    const actions = new Map<string, THREE.AnimationAction>();
    for (const c of modelClips(key)) actions.set(c.name, mixer.clipAction(c));
    this.foreman = { root: obj, mixer, actions, current: null, once: 0 };
    this.pose('idle');
  }

  /** The foreman's clip ('idle', or a one-off: 'emote-yes', 'emote-no', 'interact-right'). */
  pose(name: string): void {
    const f = this.foreman;
    if (!f) return;
    const a = f.actions.get(name) ?? f.actions.get('idle');
    if (!a || a === f.current) return;
    a.reset();
    a.setLoop(name === 'idle' ? THREE.LoopRepeat : THREE.LoopOnce, name === 'idle' ? Infinity : 1);
    a.clampWhenFinished = true;
    a.play();
    if (f.current) a.crossFadeFrom(f.current, 0.15, false);
    f.current = a;
    f.once = name === 'idle' ? 0 : a.getClip().duration;
  }

  // ---------------------------------------------------------------- the belts

  /** Redraws the player's belts when they changed. */
  refreshBelts(board: Board, force = false): void {
    if (!force && board.version === this.beltVersion) return;
    this.beltVersion = board.version;
    this.beltRoot.clear();
    for (const [k, d] of board.belts) {
      const [x, z] = board.xz(k);
      const cx = x + 0.5, cz = z + 0.5;
      const m = new THREE.Mesh(this.beltGeo, this.mat);
      m.matrixAutoUpdate = false;
      m.matrix.copy(placeModel('conveyor', cx, 0, cz, yawAlong(d)));
      m.castShadow = m.receiveShadow = true;
      this.beltRoot.add(m);
      this.decal(this.beltRoot, cx, cz, d, this.chevMat);
    }
  }

  // ---------------------------------------------------------------- edit mode

  /** The preview: every hopper's path as dots in the part's colour, a tick or a cross where it ends. */
  setPreview(board: Board, trips: Trip[], states: DockState[]): void {
    this.dotPaths = [];
    for (const m of this.marks) m.visible = false;
    let mi = 0;
    const mark = (ok: boolean, x: number, y: number, z: number) => {
      let s = this.marks[mi];
      if (!s) { s = new THREE.Sprite(this.markOk); s.renderOrder = 21; s.scale.setScalar(0.5); this.world.scene.add(s); this.marks.push(s); }
      s.material = ok ? this.markOk : this.markBad;
      s.position.set(x, y, z);
      s.visible = this.previewOn;
      mi++;
    };
    for (const tr of trips) {
      const pts: THREE.Vector3[] = [], cols: THREE.Color[] = [];
      tr.steps.forEach((st, i) => {
        pts.push(new THREE.Vector3(st.x + 0.5, i === 0 ? 0.5 : TOP + 0.03, st.z + 0.5));
        cols.push(new THREE.Color(MIX_COLOR[st.part.mix]));
      });
      const last = tr.steps[tr.steps.length - 1];
      if (tr.end.k === 'spill' || tr.end.k === 'jam') {
        pts.push(new THREE.Vector3(last.x + 0.5 + DX[tr.dir] * 0.42, TOP + 0.03, last.z + 0.5 + DZ[tr.dir] * 0.42));
        cols.push(cols[cols.length - 1]);
        mark(false, last.x + 0.5 + DX[tr.dir] * 0.5, 0.9, last.z + 0.5 + DZ[tr.dir] * 0.5);
      } else if (tr.end.k === 'dock') {
        pts[pts.length - 1].y = TOP;
        mark(tr.end.ok, last.x + 0.5, 1.15, last.z + 0.5);
      } else {
        mark(false, last.x + 0.5, 0.9, last.z + 0.5);
      }
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += pts[i].distanceTo(pts[i - 1]);
      this.dotPaths.push({ pts, cols, len });
    }
    // the doors' signs: what they would get
    board.docks.forEach((d, i) => {
      const st = states[i];
      const rim = st.state === 'ok' ? GO : st.state === 'short' ? 0x8a8ec8 : STOP;
      this.dockSigns[i]?.set(d.want, `${Math.min(st.got, 99)}/${d.n}`, rim, st.state === 'ok');
    });
    board.sources.forEach((s, i) => this.srcSigns[i]?.set(s.part, '×' + s.n, ORANGE));
  }

  /** Lays the dots along the paths, flowing (every frame in edit mode). */
  private layDots(): void {
    if (!this.previewOn || this.run) { this.dots.count = 0; return; }
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
    let n = 0;
    const gap = 0.34;
    for (const path of this.dotPaths) {
      const { pts, cols } = path;
      let seg = 1, segStart = 0;
      for (let d = (this.flow % gap); d < path.len && n < 600; d += gap) {
        while (seg < pts.length && segStart + pts[seg].distanceTo(pts[seg - 1]) < d) { segStart += pts[seg].distanceTo(pts[seg - 1]); seg++; }
        if (seg >= pts.length) break;
        const a = pts[seg - 1], b = pts[seg];
        const L = a.distanceTo(b) || 1;
        p.copy(a).lerp(b, (d - segStart) / L);
        const sc = 1 + 0.25 * Math.sin(d * 4 - this.t * 6);
        s.set(sc, 1, sc);
        m.compose(p, q, s);
        this.dots.setMatrixAt(n, m);
        // the colour of the part at that point: the colour where it leaves the cell it is in
        this.dots.setColorAt(n, (d - segStart) / L > 0.5 ? cols[seg] : cols[seg - 1]);
        n++;
      }
    }
    this.dots.count = n;
    this.dots.instanceMatrix.needsUpdate = true;
    if (this.dots.instanceColor) this.dots.instanceColor.needsUpdate = true;
    for (const mk of this.marks) if (mk.visible) mk.scale.setScalar(0.5 + 0.04 * Math.sin(this.t * 5));
  }

  /** The cursor square on a cell (null hides it); pen: green while drawing. */
  setCursor(x: number | null, z = 0, pen = false): void {
    if (x === null) { this.cursor.visible = false; return; }
    this.cursor.visible = true;
    this.cursor.material = pen ? this.cursorMats.pen : this.cursorMats.idle;
    this.cursor.position.set(x + 0.5, 0.47, z + 0.5);
  }

  /** Where a screen point (game pixels) falls on the floor: a cell, inside the floor or not. */
  pick(px: number, py: number): { x: number; z: number } | null {
    const { width, height } = this.scene.scale;
    this.ray.setFromCamera(new THREE.Vector2(px / width * 2 - 1, -(py / height * 2 - 1)), this.world.camera);
    const o = this.ray.ray.origin, d = this.ray.ray.direction;
    if (Math.abs(d.y) < 1e-4) return null;
    const k = (0.3 - o.y) / d.y;
    if (k < 0) return null;
    return { x: Math.floor(o.x + d.x * k), z: Math.floor(o.z + d.z * k) };
  }

  // ---------------------------------------------------------------- a run

  startRun(board: Board, outcome: Outcome): void {
    this.endRun();
    this.failCell.visible = false;
    this.failMark.visible = false;
    const items: Item[] = [];
    board.trips().forEach((trip, si) => {
      const src = board.sources[trip.src];
      let loopAt = -1;
      if (trip.end.k === 'loop') {
        const last = trip.steps[trip.steps.length - 1];
        loopAt = trip.steps.findIndex((s) => s.x === last.x && s.z === last.z);
      }
      for (let n = 0; n < src.n; n++) items.push(this.item(trip, si * STAGGER + n * GAP, loopAt));
    });
    this.run = { board, outcome, t: -0.25, items, got: board.docks.map(() => 0), failed: false, done: false };
    for (const m of this.marks) m.visible = false;
    board.sources.forEach((s, i) => this.srcSigns[i]?.set(s.part, '×' + s.n, ORANGE));
    board.docks.forEach((d, i) => this.dockSigns[i]?.set(d.want, `0/${d.n}`, 0x8a8ec8));
  }

  private item(trip: Trip, t0: number, loopAt: number): Item {
    let it = this.itemPool.pop();
    if (!it) {
      const root = new THREE.Group();
      const cogM = new THREE.Mesh(this.cogGeo, this.cogMats[0]);
      cogM.scale.setScalar(0.42);
      cogM.position.y = COG_Y + 0.05;
      cogM.castShadow = true;
      const box = new THREE.Group();
      const bm = new THREE.Mesh(this.boxGeo, this.mat);
      bm.scale.setScalar(0.62);
      bm.position.y = TOP;
      bm.castShadow = true;
      const tag = new THREE.Mesh(this.tagGeo, this.tagMats[0]);
      tag.position.y = TOP + 0.55 * 0.62 + 0.005;
      box.add(bm, tag);
      root.add(cogM, box);
      this.world.scene.add(root);
      it = { trip, t0, root, cog: cogM, box, tag, shown: -1, out: false, loopAt, fall: 0, emitted: false };
    }
    Object.assign(it, { trip, t0, shown: -1, out: false, loopAt, fall: 0, emitted: false });
    it.root.visible = false;
    it.root.rotation.set(0, 0, 0);
    return it;
  }

  private showPart(it: Item, p: Part): void {
    it.cog.visible = !p.boxed;
    it.box.visible = p.boxed;
    it.cog.material = this.cogMats[p.mix];
    it.tag.material = this.tagMats[p.mix];
  }

  get running(): boolean { return !!this.run && !this.run.done; }
  get runTime(): number { return this.run?.t ?? 0; }

  /** Moves the run on by dt (times the speed); returns what happened. */
  stepRun(dt: number): RunEvent[] {
    const r = this.run;
    const ev: RunEvent[] = [];
    if (!r || r.done) return ev;
    const prev = r.t;
    r.t += dt * this.speed;
    const end = r.outcome.time;
    const tEnd = r.failed ? end : Math.min(r.t, end + (r.outcome.ok ? 0.05 : 0));
    for (const it of r.items) {
      if (it.out) continue;
      const tt = Math.min(r.t, r.outcome.ok ? Infinity : end) - it.t0;
      if (tt < 0) continue;
      if (!it.emitted) { it.emitted = true; it.root.visible = true; if (prev - it.t0 < 0.02) ev.push({ k: 'emit', src: it.trip.src }); }
      const steps = it.trip.steps;
      let p = tt * SPEED;
      const e = it.trip.end;
      if (e.k === 'loop' && it.loopAt >= 0 && p > steps.length - 1) {
        const cyc = steps.length - 1 - it.loopAt;
        p = it.loopAt + ((p - it.loopAt) % Math.max(1, cyc));
      }
      const lastI = steps.length - 1;
      let k = Math.min(lastI, Math.floor(p));
      const f = p - k;
      // the part as it leaves step k (machines change it inside)
      const showI = f > 0.5 || k === lastI ? k : Math.max(0, k - 1);
      if (showI !== it.shown) {
        const st = steps[showI];
        if (it.shown >= 0 && st.changed && showI > it.shown) {
          const c = r.board.cell(st.x, st.z);
          ev.push({ k: 'change', kind: c.k === 'pack' ? 'pack' : 'paint', x: st.x, z: st.z, mix: st.part.mix });
          this.bumpMachine(st.x, st.z);
          if (c.k === 'paint') this.fx.emit(this.paintMats[c.c], new THREE.Vector3(st.x + 0.5, 1.0, st.z + 0.5), 10, { up: 2.4, spread: 1.3, life: 0.7, size: 0.2 });
          else this.fx.emit(this.puffMat, new THREE.Vector3(st.x + 0.5, 0.8, st.z + 0.5), 6, { up: 1.2, spread: 0.8, life: 0.6, size: 0.35, grav: 0 });
        }
        if (showI > it.shown && it.shown >= 0) {
          const c = r.board.cell(steps[showI].x, steps[showI].z);
          if (c.k === 'scan') { ev.push({ k: 'scan', x: steps[showI].x, z: steps[showI].z, match: steps[showI].part.mix === c.c }); this.bumpMachine(steps[showI].x, steps[showI].z); }
        }
        it.shown = showI;
        this.showPart(it, st.part);
      }
      // where it is
      const a = steps[k];
      let x = a.x + 0.5, z = a.z + 0.5, y = 0;
      if (k < lastI) {
        const b = steps[k + 1];
        x += (b.x - a.x) * f; z += (b.z - a.z) * f;
      } else if (e.k === 'spill' || e.k === 'jam') {
        const over = Math.min(p - lastI, 0.5);
        x += DX[it.trip.dir] * over; z += DZ[it.trip.dir] * over;
        if (e.k === 'spill' && p - lastI >= 0.5) {
          // over the edge: it tumbles down
          it.fall += dt * this.speed;
          x += DX[it.trip.dir] * it.fall * 1.2; z += DZ[it.trip.dir] * it.fall * 1.2;
          y = -it.fall * it.fall * 6;
          it.root.rotation.x += dt * 8;
        }
      }
      if (k === 0 && f < 0.5) y += 0.25 * (1 - f * 2); // dropping out of the hopper
      it.root.position.set(x, y, z);
      if (it.cog.visible) it.cog.rotation.y += dt * this.speed * 3;
      // into a door
      if (e.k === 'dock' && p >= lastI - 0.25) {
        it.out = true;
        it.root.visible = false;
        r.got[e.dock]++;
        const d = r.board.docks[e.dock];
        ev.push({ k: 'arrive', dock: e.dock, ok: e.ok, got: r.got[e.dock], n: d.n });
        const pos = new THREE.Vector3(d.x + 0.5, 0.9, d.z + 0.5);
        this.fx.emit(e.ok ? this.sparkMat : this.puffMat, pos, e.ok ? 8 : 5, { up: 2.2, spread: 1, life: 0.6, size: 0.24 });
        const over = r.got[e.dock] > d.n;
        const rim = !e.ok || over ? STOP : r.got[e.dock] === d.n ? GO : SUN;
        this.dockSigns[e.dock]?.set(d.want, `${r.got[e.dock]}/${d.n}`, rim, r.got[e.dock] === d.n && e.ok);
      }
    }
    // the hoppers count down
    r.board.sources.forEach((s, i) => {
      const left = r.items.filter((it) => it.trip.src === i && !it.emitted).length;
      this.srcSigns[i]?.set(s.part, '×' + left, ORANGE);
    });
    if (!r.failed && !r.outcome.ok && r.t >= end) {
      r.failed = true;
      const fl = r.outcome.fail!;
      ev.push({ k: 'fail', kind: fl.kind, x: fl.x, z: fl.z });
      this.showFail(fl.x, fl.z);
    }
    if (r.outcome.ok && r.t >= end + 0.35 && !r.done) { r.done = true; ev.push({ k: 'done' }); }
    void tEnd;
    return ev;
  }

  /** A burst of sparks over a cell (a hint laid a belt there). */
  sparkAt(x: number, z: number): void {
    this.fx.emit(this.sparkMat, new THREE.Vector3(x + 0.5, 0.7, z + 0.5), 7, { up: 1.8, spread: 0.7, life: 0.6, size: 0.22 });
  }

  private showFail(x: number, z: number): void {
    const b = this.board;
    const inside = b?.inside(x, z) ?? false;
    this.failCell.visible = inside;
    this.failCell.position.set(x + 0.5, 0.48, z + 0.5);
    this.failMark.visible = true;
    this.failMark.position.set(x + 0.5, 1.3, z + 0.5);
    this.failMark.scale.setScalar(0.1);
    this.fx.emit(this.puffMat, new THREE.Vector3(x + 0.5, 0.6, z + 0.5), 10, { up: 1.6, spread: 1.2, life: 0.9, size: 0.45, grav: 0 });
    this.shake = 0.35;
  }

  /** Clears the run's parts (back to edit mode). */
  endRun(): void {
    if (this.run) for (const it of this.run.items) { it.root.visible = false; this.itemPool.push(it); }
    this.run = null;
    this.failCell.visible = false;
    this.failMark.visible = false;
  }

  private bumpMachine(x: number, z: number): void {
    const m = this.machines.find((q) => q.x === x && q.z === z);
    if (m) m.bump = 1;
  }

  /** The order is shipped: sparks over every door, the foreman cheers. */
  cheer(): void {
    this.pose('emote-yes');
    for (const d of this.board?.docks ?? []) this.fx.emit(this.sparkMat, new THREE.Vector3(d.x + 0.5, 1.4, d.z + 0.5), 16, { up: 3.2, spread: 1.6, life: 1.1, size: 0.3 });
  }

  // ---------------------------------------------------------------- the camera

  /** The part of the screen the floor must fit (the rest is HUD, buttons or a panel). */
  setRect(r: Rect): void {
    if (this.rect.x === r.x && this.rect.y === r.y && this.rect.w === r.w && this.rect.h === r.h) return;
    this.rect = r;
    this.fitted = null;
  }

  private fit(): void {
    const b = this.board;
    if (!b) return;
    const { width, height } = this.scene.scale;
    const land = isLandscape();
    const r = this.rect;
    const offX = width / 2 - (r.x + r.w / 2), offY = height / 2 - (r.y + r.h / 2);
    const cam = this.world.camera;
    cam.setViewOffset(width, height, offX, offY, width, height);
    const probe = cam.clone();
    probe.aspect = width / height;
    probe.setViewOffset(width, height, offX, offY, width, height);
    probe.updateProjectionMatrix();
    const pitch = this.decor ? 0.92 : land ? 0.98 : 1.1;
    const W = b.W, H = b.H;
    // the camera's side of the floor: south, or east when turned; the far side's wall stands taller
    const yaw = this.turned ? Math.PI / 2 : 0, ax = Math.sin(yaw), az = Math.cos(yaw);
    const corners = [[0, 0], [W, 0], [0, H], [W, H]];
    const far = (x: number, z: number) => (this.turned ? x === 0 : z === 0);
    const pts = [...corners.map(([x, z]) => new THREE.Vector3(x, 0, z)), ...corners.map(([x, z]) => new THREE.Vector3(x, far(x, z) ? 2.4 : 0.7, z))];
    const inside = (v: THREE.Vector3) => {
      const q = v.clone().project(probe);
      const px = (q.x + 1) / 2 * width, py = (1 - q.y) / 2 * height;
      return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    };
    let best: { dist: number; tz: number; err: number } | null = null;
    // tz: how far the look point slides from the floor's centre towards the camera
    for (let tz = -2; tz <= 2; tz += 0.1) {
      const lx = W / 2 + ax * tz, lz = H / 2 + az * tz;
      for (let d = 6; d < 90; d += 0.25) {
        if (best && d > best.dist + 0.01) break;
        probe.position.set(lx + ax * Math.cos(pitch) * d, Math.sin(pitch) * d, lz + az * Math.cos(pitch) * d);
        probe.lookAt(lx, 0, lz);
        probe.updateMatrixWorld();
        if (!pts.every(inside)) continue;
        // how centred the floor sits vertically in the rect
        let top = Infinity, bot = -Infinity;
        for (const p of pts) { const q = p.clone().project(probe); const py = (1 - q.y) / 2 * height; top = Math.min(top, py); bot = Math.max(bot, py); }
        const err = Math.abs((top + bot) / 2 - (r.y + r.h / 2));
        if (!best || d < best.dist - 0.01 || err < best.err) best = { dist: d, tz, err };
        break;
      }
    }
    const dist = (best?.dist ?? 20) * (this.decor ? 1.08 : 1.03);
    const tz = best?.tz ?? 0;
    this.fitted = { rect: r, dist, pitch, target: new THREE.Vector3(W / 2 + ax * tz, 0, H / 2 + az * tz), offX, offY };
  }

  private camera(dt: number): void {
    if (!this.fitted) this.fit();
    const f = this.fitted;
    if (!f) return;
    const cam = this.world.camera;
    let yaw = this.turned ? Math.PI / 2 : 0;
    if (this.decor) yaw += Math.sin(this.t * 0.15) * 0.14;
    const d = f.dist;
    let sx = 0, sz = 0;
    if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt); sx = (Math.random() - 0.5) * this.shake * 0.25; sz = (Math.random() - 0.5) * this.shake * 0.25; }
    cam.position.set(f.target.x + Math.sin(yaw) * Math.cos(f.pitch) * d + sx, Math.sin(f.pitch) * d, f.target.z + Math.cos(yaw) * Math.cos(f.pitch) * d + sz);
    cam.lookAt(f.target.x + sx, 0, f.target.z + sz);
  }

  /** A screen point over a cell (signs, popups). */
  screenOf(x: number, z: number, y = 0.8): { x: number; y: number; visible: boolean } { return this.world.toScreen(new THREE.Vector3(x + 0.5, y, z + 0.5)); }

  // ---------------------------------------------------------------- per frame

  sync(dt: number): void {
    this.t += dt;
    this.flow += dt * 0.9;
    const scroll = dt * (this.run ? SPEED * this.speed : 0.9) * 0.5;
    this.chevTex.offset.y -= scroll;
    this.chevFixedTex.offset.y -= scroll;
    this.layDots();
    for (const m of this.machines) {
      m.bump = Math.max(0, m.bump - dt * 4);
      const s = 1 + 0.08 * m.bump;
      m.obj.scale.set(s, 1 - 0.05 * m.bump, s);
    }
    for (const l of this.lamps) (l.material as THREE.MeshLambertMaterial).emissiveIntensity = 0.45 + 0.2 * Math.sin(this.t * 3 + l.position.x);
    if (this.failMark.visible) this.failMark.scale.setScalar(Math.min(0.9, this.failMark.scale.x + dt * 4) * (1 + 0.05 * Math.sin(this.t * 10)));
    const f = this.foreman;
    if (f) {
      f.mixer.update(dt);
      if (f.once > 0) { f.once -= dt; if (f.once <= 0) this.pose('idle'); }
    }
    this.fx.update(dt);
    this.camera(dt);
  }
}

/** The yaw that turns a model running along +z (south) to run along d. */
function yawAlong(d: Dir): number { return [Math.PI, Math.PI / 2, 0, -Math.PI / 2][d]; }
/** The yaw that turns a flat decal pointing north to point d. */
function yawNorth(d: Dir): number { return [0, -Math.PI / 2, Math.PI, Math.PI / 2][d]; }
/** The kit's arrow points along +z: its yaw offset from a model running along d. */
const ARROW_YAW = 0;
