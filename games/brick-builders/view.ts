// Brick Builders: the race in 3D. A floating studded island (one InstancedMesh of low-detail 4×4
// plates, each shifted to its colour in the shader; the soil under it one baked mesh) over a soft
// sky (the beach over the sea), the brick hopper in the middle (bricks baked into one mesh that
// bounces when it fires), the plots with their blueprints (per shape: placed bricks solid, the active
// layer's ghosts translucent and pulsing, the layers above faint), the loose bricks (flying, lying
// with a soft ring in their colour, carried between a builder's hands, flying into their slot),
// studs, power-up bubbles, the world's hazards, and the builders: Blocky Characters with their own
// clips (pick-up, holding-both while walking with a brick, sit for a tea break, a cheer).
// The camera follows the hero from the front, a little from above; it can also look from anywhere
// (the race intro, the menu's slow orbit) or show one finished build turning on a plate (the map).
import Phaser from 'phaser';
import { isLandscape } from '@core';
import { THREE, World3D } from '@core/three';
import {
  STUD, BRICK_H, COLS, PLOT_COLS, BUILDER_COLORS, SHAPES, SHAPE_IDS, type Shape, type Col,
} from './defs';
import { LEVELS, footprint, type World } from './levels';
import { brickMats, BrickInstances, BrickBatch, brickMatrix, Figure, type BrickMats } from './kit';
import { islandCell, PLOT_HALF, HOPPER_MOUTH, type Sim, type SimEvent, type Builder } from './sim';
import { paintPower } from './paint';

const UP = new THREE.Vector3(0, 1, 0);
const M = new THREE.Matrix4();

/** Each world's look: the sky, the ground, the soil, decorations. */
export const WORLD_LOOK: Record<World, { top: string; bottom: string; ground: Col; soil: Col; trim: Col; deco: Col[]; sea?: number }> = {
  garden: { top: '#7ec8f2', bottom: '#d8f0ff', ground: 'green', soil: 'brown', trim: 'tan', deco: ['red', 'yellow', 'purple', 'white'] },
  beach: { top: '#5ec4e8', bottom: '#c8f4ff', ground: 'cream', soil: 'tan', trim: 'white', deco: ['blue', 'red', 'yellow', 'white'], sea: 0x3aa8d8 },
  toy: { top: '#a98ee8', bottom: '#ffd8f0', ground: 'lilac', soil: 'slate', trim: 'yellow', deco: ['red', 'blue', 'yellow', 'green'] },
};

function skyTexture(top: string, bottom: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d')!;
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, top); gr.addColorStop(1, bottom);
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ------------------------------------------------------------------ puffs

interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; color: THREE.Color; grow: number; g: number }

/** A small pool of instanced bits (dust, sparkles, studs, droplets, confetti). */
class Puffs {
  readonly mesh: THREE.InstancedMesh;
  private list: Puff[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private sc = new THREE.Vector3();
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, private max: number) {
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    parent.add(this.mesh);
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, color: number, grow = 0, g = 0): void {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({ x, y, z, vx, vy, vz, life, max: life, size, color: new THREE.Color(color), grow, g });
  }
  update(dt: number): void {
    let n = 0;
    this.list = this.list.filter((p) => (p.life -= dt) > 0);
    for (const p of this.list) {
      p.vy -= p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < 0.02 && p.g > 0) { p.y = 0.02; p.vy *= -0.3; p.vx *= 0.7; p.vz *= 0.7; }
      const k = p.life / p.max;
      const s = p.size * (1 + (1 - k) * p.grow) * Math.min(1, k * 4);
      this.q.setFromAxisAngle(UP, p.x * 3 + p.z * 2 + p.life * 4);
      this.m.compose(this.v.set(p.x, p.y, p.z), this.q, this.sc.set(s, s, s));
      this.mesh.setMatrixAt(n, this.m);
      this.mesh.setColorAt(n, p.color);
      n++;
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
  clear(): void { this.list = []; this.mesh.count = 0; }
}

// ------------------------------------------------------------------ the view

interface ShapeSet { solid: BrickInstances; ghost: BrickInstances; ghostMine: BrickInstances; faint: BrickInstances; loose: BrickInstances }

export interface ViewOptions { quality?: number; background?: number | null }

export class View {
  readonly world: World3D;
  private mats: BrickMats;
  private ghostMine: THREE.MeshBasicMaterial;
  private arena = new THREE.Group();
  private show = new THREE.Group();
  private own: { dispose(): void }[] = [];
  private sets = new Map<Shape, ShapeSet>();
  /** Per plot, per slot: its instance index in its shape's set. */
  private slotIdx: number[][] = [];
  private hopper: THREE.Group | null = null;
  private figs: Figure[] = [];
  private rings: THREE.InstancedMesh | null = null;
  private feet: THREE.Mesh[] = [];
  private studs: { silver: THREE.InstancedMesh; gold: THREE.InstancedMesh } | null = null;
  private powers = new Map<number, THREE.Group>();
  private powerTex = new Map<string, THREE.Texture>();
  private haz: { obj: THREE.Object3D; extra?: THREE.Object3D; tex?: THREE.Texture; jet?: THREE.InstancedMesh }[] = [];
  private dust: Puffs;
  private sparks: Puffs;
  private bits: Puffs;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private t = 0;
  private land = isLandscape();
  camMode: 'follow' | 'free' = 'follow';
  freePos = new THREE.Vector3();
  freeLook = new THREE.Vector3();
  private shakeK = 0;
  private flashMine = 0;
  private sim: Sim | null = null;
  private seaMesh: THREE.Mesh | null = null;
  private keep: Set<object>;

  constructor(private scene: Phaser.Scene, o: ViewOptions = {}) {
    this.world = new World3D(scene, { fov: this.land ? 42 : 50, background: o.background === undefined ? 0x9ad6f4 : o.background, quality: o.quality ?? 1, near: 0.3, far: 140 });
    this.world.addLights({ sky: 0xf4fbff, ground: 0x8a9a70, ambient: 1.7, intensity: 1.9, dir: [-0.5, 1, 0.7], extent: 10 });
    this.mats = brickMats();
    this.ghostMine = this.mats.ghost.clone();
    // (a clone loses onBeforeCompile: copy it)
    this.ghostMine.onBeforeCompile = this.mats.ghost.onBeforeCompile;
    this.ghostMine.customProgramCacheKey = this.mats.ghost.customProgramCacheKey;
    this.ghostMine.color.setHex(0xffffff);
    const map = this.mats.solid.map;
    this.keep = new Set<object>([this.mats.solid, this.mats.ghost, this.mats.faint, this.ghostMine, ...(map ? [map] : [])]);
    this.world.scene.add(this.arena, this.show);
    const fx = new THREE.Group();
    this.world.scene.add(fx);
    this.dust = new Puffs(fx, new THREE.IcosahedronGeometry(0.5, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false }), 80);
    this.sparks = new Puffs(fx, new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }), 90);
    // little studs (a short cylinder) for the clack of a placed brick and confetti
    this.bits = new Puffs(fx, new THREE.CylinderGeometry(0.5, 0.5, 0.45, 10), new THREE.MeshLambertMaterial({ color: 0xffffff }), 110);
  }

  // ---------------------------------------------------------------- building a race

  build(sim: Sim, o: { figures?: boolean } = {}): void {
    this.clear();
    this.sim = sim;
    this.show.visible = false;
    this.arena.visible = true;
    const L = sim.level, look = WORLD_LOOK[L.world];
    const sky = skyTexture(look.top, look.bottom);
    if (this.world.scene.background && (this.world.scene.background as THREE.Texture).isTexture) (this.world.scene.background as THREE.Texture).dispose();
    if (this.world.scene.background !== null) this.world.scene.background = sky; else this.own.push(sky);
    this.world.scene.fog = new THREE.Fog(new THREE.Color(look.bottom).getHex(), 24, 60);
    this.island(sim, look);
    this.buildHopper(look);
    this.buildPlots(sim);
    this.buildLooseSets();
    this.buildPickups();
    this.buildHazards(sim);
    if (o.figures !== false) this.buildFigures(sim);
    this.snap(sim);
  }

  private island(sim: Sim, look: (typeof WORLD_LOOK)[World]): void {
    // the plates: 4-stud cells from -26; plots in their builder's pale colour
    const cells: [number, number, Col][] = [];
    const plotOf = (sx: number, sz: number): number => sim.plots.findIndex((p) => Math.abs(sx * STUD - p.cx) < PLOT_HALF && Math.abs(sz * STUD - p.cz) < PLOT_HALF);
    for (let gx = -26; gx < 26; gx += 4) for (let gz = -26; gz < 26; gz += 4) {
      const sx = gx + 2, sz = gz + 2;
      if (!islandCell(sx, sz) || !islandCell(gx + 0.01, gz + 0.01) || !islandCell(gx + 3.99, gz + 3.99) || !islandCell(gx + 0.01, gz + 3.99) || !islandCell(gx + 3.99, gz + 0.01)) continue;
      const pi = plotOf(sx, sz);
      cells.push([sx, sz, pi >= 0 ? PLOT_COLS[pi] : look.ground]);
    }
    const ground = new BrickInstances('brick:ground', this.mats.solid, cells.length);
    cells.forEach(([sx, sz, c], i) => ground.set(i, brickMatrix(sx * STUD, -0.032 * 3.75, sz * STUD, 0, M), c));
    ground.mesh.receiveShadow = true;
    this.arena.add(ground.mesh);
    // the soil under it and a trim of bricks round the plots' edges
    const soil = new BrickBatch();
    for (const [sx, sz] of cells) soil.box(4 * STUD, 1.4, 4 * STUD, sx * STUD, -0.12 - 0.7, sz * STUD, look.soil);
    for (const [sx, sz] of cells) soil.box(4 * STUD * 0.8, 0.8, 4 * STUD * 0.8, sx * STUD * 0.93, -1.6 - 0.4, sz * STUD * 0.93, look.soil);
    const sm = soil.build(this.mats.solid);
    this.arena.add(sm);
    this.own.push(sm.geometry);
    // decorations in the free corners: little flowers, parasols or toy blocks
    const deco = new BrickBatch();
    const spots: [number, number][] = [[-16, -16], [16, -16], [-16, 16], [16, 16], [-12, -22], [22, 12], [-22, 12], [12, -22], [-22, -12], [22, -12]];
    spots.forEach(([sx, sz], i) => {
      if (!islandCell(sx, sz)) return;
      const c = look.deco[i % look.deco.length];
      const x = sx * STUD, z = sz * STUD;
      if (sim.level.world === 'garden') {
        deco.add('brick:1x1', 'green', brickMatrix(x, 0, z, 0, M));
        deco.add('brick:r1', c, brickMatrix(x, BRICK_H, z, 0, M));
        deco.add('brick:2x2', 'green', brickMatrix(x + 0.45, 0, z + 0.3, 0, M));
      } else if (sim.level.world === 'beach') {
        for (let l = 0; l < 4; l++) deco.add('brick:1x1', 'white', brickMatrix(x, l * BRICK_H, z, 0, M));
        deco.add('brick:sco', c, brickMatrix(x - 0.15, 4 * BRICK_H, z - 0.15, 3, M));
        deco.add('brick:sco', c, brickMatrix(x + 0.15, 4 * BRICK_H, z - 0.15, 2, M));
        deco.add('brick:sco', c, brickMatrix(x - 0.15, 4 * BRICK_H, z + 0.15, 0, M));
        deco.add('brick:sco', c, brickMatrix(x + 0.15, 4 * BRICK_H, z + 0.15, 1, M));
      } else {
        deco.add('brick:2x2', c, brickMatrix(x, 0, z, i % 2, M));
        deco.add('brick:2x2', look.deco[(i + 1) % 4], brickMatrix(x, BRICK_H, z, 0, M, 1, 0.4));
        deco.add('brick:r1', look.deco[(i + 2) % 4], brickMatrix(x + 0.15, BRICK_H * 2, z + 0.15, 0, M));
      }
    });
    if (!deco.empty) { const dm = deco.build(this.mats.solid); dm.castShadow = true; this.arena.add(dm); this.own.push(dm.geometry); }
    // the sea under the beach
    if (look.sea) {
      const sg = new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2).translate(0, -3.2, 0);
      const smat = new THREE.MeshLambertMaterial({ color: look.sea });
      this.seaMesh = new THREE.Mesh(sg, smat);
      this.arena.add(this.seaMesh);
    }
    // puffy clouds round and under the island
    const cg = new THREE.IcosahedronGeometry(1, 1);
    const cmat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x405060 });
    const clouds = new THREE.InstancedMesh(cg, cmat, 14);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + (i % 3) * 0.3, r = 10 + (i % 4) * 2.5;
      const s = 1.2 + (i % 3) * 0.6;
      M.compose(new THREE.Vector3(Math.cos(a) * r, -3.5 - (i % 3) * 1.4 + (look.sea ? 1.5 : 0), Math.sin(a) * r), new THREE.Quaternion(), new THREE.Vector3(s * 1.8, s, s * 1.4));
      clouds.setMatrixAt(i, M);
    }
    if (look.sea) clouds.count = 0;
    this.arena.add(clouds);
  }

  private buildHopper(look: (typeof WORLD_LOOK)[World]): void {
    // a brick machine: a striped drum, a funnel of slopes on top, a chute, a dial
    const b = new BrickBatch();
    const cols: Col[] = ['red', 'yellow', 'blue', 'red'];
    const ringAt = (l: number, c: Col, half: number) => {
      const n = half * 2;
      for (let i = 0; i < n; i += 2) {
        b.add('brick:1x2', c, brickMatrix((-half + i + 1) * STUD, l * BRICK_H, (-half + 0.5) * STUD, 0, M));
        b.add('brick:1x2', c, brickMatrix((-half + i + 1) * STUD, l * BRICK_H, (half - 0.5) * STUD, 0, M));
      }
      for (let i = 1; i < n - 1; i += 2) {
        const len = Math.min(2, n - 1 - i);
        const key = len === 2 ? 'brick:1x2' : 'brick:1x1';
        b.add(key, c, brickMatrix((-half + 0.5) * STUD, l * BRICK_H, (-half + i + len / 2) * STUD, 1, M));
        b.add(key, c, brickMatrix((half - 0.5) * STUD, l * BRICK_H, (-half + i + len / 2) * STUD, 1, M));
      }
    };
    for (let l = 0; l < 4; l++) ringAt(l, cols[l], 3);
    // the funnel: slopes leaning out round the top
    for (const [x, z, r] of [[-2, -2, 2], [0, -2, 1], [2, -2, 1], [-2, 0, 2], [2, 0, 0], [-2, 2, 2], [0, 2, 3], [2, 2, 0]] as [number, number, number][]) {
      b.add('brick:s22', 'white', brickMatrix(x * STUD, 4 * BRICK_H, z * STUD, r + 2, M));
    }
    b.add('brick:2x2', look.trim, brickMatrix(0, 4 * BRICK_H, 0, 0, M));
    // a dial and two round lights on the front
    b.add('brick:r1', 'yellow', brickMatrix(-1.5 * STUD, 2 * BRICK_H, 3.2 * STUD, 0, M));
    b.add('brick:r1', 'green', brickMatrix(1.5 * STUD, 2 * BRICK_H, 3.2 * STUD, 0, M));
    const mesh = b.build(this.mats.solid);
    mesh.castShadow = true; mesh.receiveShadow = true;
    const g = new THREE.Group();
    g.add(mesh);
    this.arena.add(g);
    this.own.push(mesh.geometry);
    this.hopper = g;
  }

  private buildPlots(sim: Sim): void {
    const counts = new Map<Shape, number>();
    this.slotIdx = sim.plots.map((p) => p.slots.map((s) => { const n = counts.get(s.s) ?? 0; counts.set(s.s, n + 1); return n; }));
    for (const [s, n] of counts) this.set(s, n);
    for (const p of sim.plots) this.refreshPlot(p.i);
  }

  private set(s: Shape, cap = 0): ShapeSet {
    let set = this.sets.get(s);
    if (set) return set;
    const key = 'brick:' + s;
    const c = Math.max(1, cap);
    set = {
      solid: new BrickInstances(key, this.mats.solid, c),
      ghost: new BrickInstances(key, this.mats.ghost, c),
      ghostMine: new BrickInstances(key, this.ghostMine, c),
      faint: new BrickInstances(key, this.mats.faint, c),
      loose: new BrickInstances(key, this.mats.solid, 14),
    };
    set.solid.mesh.castShadow = true; set.solid.mesh.receiveShadow = true;
    set.loose.mesh.castShadow = true;
    set.ghost.mesh.renderOrder = 3; set.ghostMine.mesh.renderOrder = 3; set.faint.mesh.renderOrder = 2;
    for (const o of [set.solid, set.ghost, set.ghostMine, set.faint, set.loose]) { this.arena.add(o.mesh); this.own.push(o.mesh.geometry); }
    this.sets.set(s, set);
    return set;
  }

  /** Shows plot p's slots as they stand: placed solid, the active layer ghosted, the rest faint. */
  refreshPlot(pi: number): void {
    const sim = this.sim!;
    const p = sim.plots[pi];
    p.slots.forEach((s, k) => {
      const set = this.set(s.s), i = this.slotIdx[pi][k];
      const m = brickMatrix(s.x, s.y, s.z, s.r, M);
      const placed = p.placed[k], active = !placed && s.l === p.layer;
      set.solid.set(i, placed ? m : null, s.c);
      const mine = pi === 0;
      set.ghost.set(i, active && !mine ? m : null, s.c);
      set.ghostMine.set(i, active && mine ? m : null, s.c);
      // the layers above: faint on your plot, the next one only on the rivals'
      const faint = !placed && s.l > p.layer && (mine || s.l === p.layer + 1);
      set.faint.set(i, faint ? m : null, s.c);
    });
  }

  private buildLooseSets(): void {
    for (const s of SHAPE_IDS) if (this.sim!.plots[0].slots.some((q) => q.s === s)) this.set(s);
    const rg = new THREE.RingGeometry(0.32, 0.5, 28).rotateX(-Math.PI / 2);
    const rm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false });
    this.rings = new THREE.InstancedMesh(rg, rm, 40);
    this.rings.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(40 * 3).fill(1), 3);
    this.rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.rings.frustumCulled = false;
    this.rings.renderOrder = 1;
    this.arena.add(this.rings);
    this.own.push(rg);
  }

  private buildPickups(): void {
    const cg = new THREE.CylinderGeometry(0.17, 0.17, 0.08, 18).rotateX(Math.PI / 2);
    const silver = new THREE.InstancedMesh(cg, new THREE.MeshLambertMaterial({ color: 0xdfe6f2, emissive: 0x3a4250 }), 12);
    const gold = new THREE.InstancedMesh(cg, new THREE.MeshLambertMaterial({ color: 0xffd23a, emissive: 0x6a4a00 }), 12);
    for (const m of [silver, gold]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = true; m.count = 0; this.arena.add(m); }
    this.own.push(cg);
    this.studs = { silver, gold };
  }

  private buildHazards(sim: Sim): void {
    for (const hz of sim.hazards) {
      const h = hz.h;
      if (h.k === 'puddle') {
        const g = new THREE.CircleGeometry(h.r, 28).rotateX(-Math.PI / 2);
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x4aa8e8, transparent: true, opacity: 0.72, emissive: 0x0a2a48 }));
        m.position.set(h.x, 0.075, h.z);
        m.renderOrder = 1;
        this.arena.add(m);
        this.haz.push({ obj: m });
      } else if (h.k === 'sprinkler') {
        const b = new BrickBatch();
        b.add('brick:2x2', 'grey', brickMatrix(0, 0, 0, 0, M)).add('brick:r1', 'blue', brickMatrix(0, BRICK_H, 0, 0, M));
        const base = b.build(this.mats.solid);
        base.castShadow = true;
        const g = new THREE.Group();
        g.add(base);
        g.position.set(h.x, 0, h.z);
        this.arena.add(g);
        this.own.push(base.geometry);
        const dg = new THREE.SphereGeometry(0.08, 6, 5);
        const jet = new THREE.InstancedMesh(dg, new THREE.MeshBasicMaterial({ color: 0x9ad8ff, transparent: true, opacity: 0.85 }), 16);
        jet.frustumCulled = false;
        this.arena.add(jet);
        this.own.push(dg);
        this.haz.push({ obj: g, jet });
      } else if (h.k === 'ball') {
        const tex = canvasTex(128, 64, (c) => {
          const cols = ['#ff5a4a', '#ffffff', '#ffd23a', '#ffffff', '#3a8af0', '#ffffff'];
          cols.forEach((col, i) => { c.fillStyle = col; c.fillRect((i * 128) / 6, 0, 128 / 6 + 1, 64); });
          c.fillStyle = '#ffffff'; c.fillRect(0, 0, 128, 6); c.fillRect(0, 58, 128, 6);
        });
        const g = new THREE.SphereGeometry(0.42, 20, 14);
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex }));
        m.castShadow = true;
        this.arena.add(m);
        const sh = this.blobShadow(0.42);
        this.arena.add(sh);
        this.haz.push({ obj: m, extra: sh, tex });
      } else if (h.k === 'car') {
        const b = new BrickBatch();
        const col: Col = this.haz.filter((q) => q.obj.userData.car).length % 2 ? 'blue' : 'red';
        b.add('brick:2x4', col, brickMatrix(0, 0.12, 0, 1, M));
        b.add('brick:2x2', 'white', brickMatrix(0, 0.12 + BRICK_H, -0.12, 0, M));
        b.add('brick:s22', col, brickMatrix(0, 0.12 + BRICK_H, 0.42, 3, M));
        for (const [x, z] of [[-0.33, -0.36], [0.33, -0.36], [-0.33, 0.36], [0.33, 0.36]] as [number, number][]) {
          b.add('brick:r1', 'black', new THREE.Matrix4().compose(new THREE.Vector3(x, 0.17, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2), new THREE.Vector3(3.75 * 1.4, 3.75 * 0.5, 3.75 * 1.4)));
        }
        const body = b.build(this.mats.solid);
        body.castShadow = true;
        const key = new BrickBatch().add('brick:1x2', 'yellow', brickMatrix(0, 0, 0, 1, M)).build(this.mats.solid);
        key.position.set(0, 0.12 + BRICK_H * 2, -0.12);
        key.rotation.x = Math.PI / 2;
        const g = new THREE.Group();
        g.add(body, key);
        g.userData.car = true;
        this.arena.add(g);
        this.own.push(body.geometry, key.geometry);
        this.haz.push({ obj: g, extra: key });
      } else if (h.k === 'belt') {
        const tex = canvasTex(64, 64, (c) => {
          c.fillStyle = '#3a3a48'; c.fillRect(0, 0, 64, 64);
          c.fillStyle = '#ffd23a';
          c.beginPath(); c.moveTo(14, 14); c.lineTo(40, 32); c.lineTo(14, 50); c.lineTo(24, 32); c.closePath(); c.fill();
          c.fillStyle = '#2a2a34'; c.fillRect(0, 0, 64, 4); c.fillRect(0, 60, 64, 4);
        });
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        const along = Math.abs(h.dx) > 0 ? h.w : h.d, across = Math.abs(h.dx) > 0 ? h.d : h.w;
        tex.repeat.set(along / across, 1);
        const g = new THREE.PlaneGeometry(along, across).rotateX(-Math.PI / 2);
        const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex }));
        m.position.set(h.x, 0.08, h.z);
        m.rotation.y = Math.atan2(-h.dz, h.dx);
        m.receiveShadow = true;
        this.arena.add(m);
        // a yellow frame
        const fb = new BrickBatch();
        const n = Math.round(along / STUD);
        for (let i = 0; i < n; i += 2) {
          for (const side of [-1, 1]) fb.add('brick:1x2', 'yellow', brickMatrix((-n / 2 + i + 1) * STUD, -0.25, side * (across / 2 + STUD / 2), 0, M, 1));
        }
        const fm = fb.build(this.mats.solid);
        fm.position.copy(m.position); fm.rotation.y = m.rotation.y;
        this.arena.add(fm);
        this.own.push(fm.geometry);
        this.haz.push({ obj: m, tex });
      }
    }
  }

  private blobShadow(r: number): THREE.Mesh {
    const tex = canvasTex(64, 64, (g) => {
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      gr.addColorStop(0, 'rgba(20,20,40,0.5)'); gr.addColorStop(1, 'rgba(20,20,40,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2.4, r * 2.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    m.renderOrder = 1;
    return m;
  }

  private buildFigures(sim: Sim): void {
    const fg = new THREE.RingGeometry(0.42, 0.56, 32).rotateX(-Math.PI / 2);
    this.own.push(fg);
    sim.builders.forEach((b, i) => {
      const f = new Figure(b.letter);
      f.play('idle');
      f.mixer.update(i * 0.37);
      this.arena.add(f.root);
      this.figs.push(f);
      const ring = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: BUILDER_COLORS[i], transparent: true, opacity: b.player ? 0.85 : 0.6, depthWrite: false }));
      ring.renderOrder = 1;
      this.arena.add(ring);
      this.feet.push(ring);
    });
  }

  private clear(): void {
    for (const f of this.figs) f.dispose();
    this.figs = [];
    this.feet = [];
    for (const r of this.own) r.dispose();
    this.own = [];
    if (this.world.scene.fog) this.world.scene.fog = null;
    for (const m of this.arena.children) disposeTree(m, this.keep);
    this.arena.clear();
    this.sets.clear();
    this.powers.clear();
    this.haz = [];
    this.hopper = null;
    this.rings = null;
    this.studs = null;
    this.seaMesh = null;
    this.dust.clear(); this.sparks.clear(); this.bits.clear();
  }

  // ---------------------------------------------------------------- the map's showcase

  /** One finished build on a little plate, turning (the map's preview). */
  showcase(n: number): void {
    this.clear();
    this.sim = null;
    this.arena.visible = false;
    this.show.visible = true;
    for (const c of this.show.children) disposeTree(c, this.keep);
    this.show.clear();
    const L = LEVELS[n - 1], look = WORLD_LOOK[L.world];
    const sky = skyTexture(look.top, look.bottom);
    if (this.world.scene.background && (this.world.scene.background as THREE.Texture).isTexture) (this.world.scene.background as THREE.Texture).dispose();
    this.world.scene.background = sky;
    this.world.scene.fog = null;
    const b = new BrickBatch();
    for (let gx = -8; gx < 8; gx += 4) for (let gz = -8; gz < 8; gz += 4) b.add('brick:ground', Math.abs(gx + 2) < 6 && Math.abs(gz + 2) < 6 ? 'sky' : look.ground, brickMatrix((gx + 2) * STUD, -0.12, (gz + 2) * STUD, 0, M));
    b.box(16 * STUD, 0.6, 16 * STUD, 0, -0.42, 0, look.soil);
    for (const br of L.bp.bricks) {
      const [fx, fz] = footprint(br.s, br.r);
      b.add('brick:' + br.s, br.c, brickMatrix((br.x + fx / 2 - 6) * STUD, br.l * BRICK_H, (br.z + fz / 2 - 6) * STUD, br.r, M));
    }
    const mesh = b.build(this.mats.solid);
    mesh.castShadow = true; mesh.receiveShadow = true;
    this.show.add(mesh);
    this.show.userData.h = L.bp.layers * BRICK_H;
  }

  /** The showcase seen in a screen region (centre x, y and width), turning slowly. */
  showcaseCam(t: number, r: { cx: number; cy: number; w: number }, snap = false): void {
    const cam = this.world.camera, W = this.scene.scale.width;
    this.aim(r.cx, r.cy);
    this.show.rotation.y = t * 0.35 - 0.5;
    const h = (this.show.userData.h as number) ?? 2;
    const halfK = Math.tan((cam.fov * Math.PI) / 360) * cam.aspect;
    const frac = r.w / W;
    const span = Math.max(7.6, h * 1.7);
    const d = Math.min(span / (2 * halfK * frac), 30);
    const look = new THREE.Vector3(0, h * 0.42, 0);
    const pos = look.clone().add(new THREE.Vector3(0, 0.55, 1).normalize().multiplyScalar(d));
    this.freeCam(pos, look, snap);
    this.cameraStep(snap ? 0 : 0.016);
  }

  /** Renders one blueprint finished, for the blueprint checks (no turning, a fixed three-quarter view). */
  blueprintShot(n: number): void {
    this.showcase(n);
    this.show.rotation.y = -0.45;
    const h = (this.show.userData.h as number) ?? 2;
    this.world.camera.clearViewOffset();
    const look = new THREE.Vector3(0, h * 0.4, 0);
    this.freeCam(look.clone().add(new THREE.Vector3(0, 0.6, 1).normalize().multiplyScalar(Math.max(8.5, h * 2.6))), look, true);
    this.cameraStep(0);
  }

  // ---------------------------------------------------------------- every frame

  snap(sim: Sim): void {
    this.camMode = 'follow';
    const [p, l] = this.followTarget(sim);
    this.camPos.copy(p); this.camLook.copy(l);
    this.sync(sim, 0);
  }

  private followTarget(sim: Sim): [THREE.Vector3, THREE.Vector3] {
    const h = sim.hero;
    // between the hero and your plot, so the plot stays in sight
    const p = sim.playerPlot;
    const lx = THREE.MathUtils.clamp((h.x + h.vx * 0.15) * 0.7 + p.cx * 0.3, -3.2, 3.2);
    const lz = THREE.MathUtils.clamp((h.z + h.vz * 0.1) * 0.7 + p.cz * 0.3, -3.6, 4.6);
    const look = new THREE.Vector3(lx, 0.7, lz - 0.4);
    const off = this.land ? new THREE.Vector3(0, 8.2, 7.2) : new THREE.Vector3(0, 11.4, 8.4);
    return [look.clone().add(off), look];
  }

  /** Draws the race: builders, loose bricks, pickups, hazards, puffs, the camera. */
  sync(sim: Sim, dt: number, events: SimEvent[] = []): void {
    this.t += dt;
    for (const e of events) this.onEvent(sim, e);
    // ghosts pulse; yours flash when a carried brick fits nowhere
    this.flashMine = Math.max(0, this.flashMine - dt);
    const pulse = 0.36 + Math.sin(this.t * 4) * 0.12;
    this.mats.ghost.opacity = pulse * 0.8;
    this.ghostMine.opacity = this.flashMine > 0 ? 0.35 + Math.abs(Math.sin(this.flashMine * 18)) * 0.55 : pulse;
    this.ghostMine.color.setHex(this.flashMine > 0 ? 0xfff0a0 : 0xffffff);
    // the hopper bounces when it fires
    if (this.hopper) {
      const k = sim.hopKick;
      this.hopper.scale.set(1 + k * 0.05, 1 - k * 0.08 + Math.sin(this.t * 3) * 0.01, 1 + k * 0.05);
    }
    this.drawFigures(sim, dt);
    this.drawLoose(sim);
    this.drawPickups(sim, dt);
    this.drawHazards(sim);
    this.dust.update(dt);
    this.sparks.update(dt);
    this.bits.update(dt);
    if (this.seaMesh) this.seaMesh.position.y = Math.sin(this.t * 0.8) * 0.06;
    this.cameraStep(dt);
  }

  private drawFigures(sim: Sim, dt: number): void {
    sim.builders.forEach((b, i) => {
      const f = this.figs[i];
      if (!f) return;
      f.root.position.set(b.x, 0, b.z);
      let d = b.face - f.root.rotation.y;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      f.root.rotation.y += d * Math.min(1, dt * 14 || 1);
      const sp = Math.hypot(b.vx, b.vz);
      const carry = b.carry >= 0;
      if (b.state === 'pick') f.play('pick-up', 0.08);
      else if (b.state === 'fumble' || b.state === 'sad') f.play('emote-no', 0.1);
      else if (b.state === 'sit') f.play('sit', 0.2);
      else if (b.state === 'cheer') f.play('emote-yes', 0.15);
      else if (b.dash > 0 || sp > 4.2) { f.play(carry ? 'sprint-carry' : 'sprint', 0.1); f.setRate(Math.max(0.8, sp / 5.5)); }
      else if (sp > 0.35) { f.play(carry ? 'walk-carry' : 'walk', 0.15); f.setRate(Math.max(0.6, sp / 2.6)); }
      else { f.play(carry ? 'idle-carry' : 'idle', 0.2); f.setRate(1); }
      // blink while shaken up
      f.root.visible = !(b.invuln > 0 && b.state !== 'fumble' && Math.floor(b.invuln * 12) % 2 === 0);
      f.update(dt);
      // a sitting rival sinks onto an imaginary stool
      f.root.position.y = b.state === 'sit' ? -0.05 : 0;
      const ring = this.feet[i];
      ring.position.set(b.x, 0.08, b.z);
      const mag = b.player && b.magnet > 0;
      ring.scale.setScalar(mag ? 1.2 + Math.sin(this.t * 10) * 0.15 : 1);
      // sneakers kick up dust, the magnet sparkles, a tea break steams
      if (dt > 0) {
        if (b.player && b.sneakers > 0 && sp > 1 && Math.random() < 0.5) this.dust.add(b.x, 0.12, b.z, (Math.random() - 0.5) * 0.5, 0.4, (Math.random() - 0.5) * 0.5, 0.4, 0.1, 0xffe08a, 1.2);
        if (b.dash > 0 && Math.random() < 0.8) this.dust.add(b.x, 0.12, b.z, -b.vx * 0.1, 0.5, -b.vz * 0.1, 0.45, 0.13, 0xffffff, 1.5);
        if (mag && Math.random() < 0.35) this.sparkle(b.x, 1.2, b.z, 1, 0xff8ad0);
        if (b.state === 'sit' && Math.random() < 0.12) this.dust.add(b.x + 0.3, 1.4, b.z + 0.2, 0, 0.8, 0, 0.9, 0.09, 0xffffff, 2);
      }
    });
  }

  private drawLoose(sim: Sim): void {
    const used = new Map<Shape, number>();
    let ri = 0;
    const need = sim.needOf(sim.hero);
    for (const L of sim.loose) {
      const set = this.sets.get(L.s) ?? this.set(L.s);
      const n = used.get(L.s) ?? 0;
      if (n >= set.loose.cap) continue;
      used.set(L.s, n + 1);
      if (L.state === 'held') {
        const f = this.figs[L.holder];
        if (!f) { set.loose.hide(n); continue; }
        f.root.updateMatrixWorld(true);
        set.loose.set(n, f.holdMatrix(M, 0), L.c);
      } else if (L.state === 'place') {
        const s = sim.plots[L.plot].slots[L.slot];
        const k = Math.min(1, L.t);
        const spin = (1 - k) * (L.f0 - s.r * Math.PI / 2);
        set.loose.set(n, brickMatrix(L.x, L.y, L.z, s.r, M, 1, spin), L.c);
      } else {
        set.loose.set(n, brickMatrix(L.x, L.y, L.z, L.r, M, 1, L.state === 'fly' ? 0 : 0), L.c);
        if (L.state === 'rest' && this.rings && ri < 40) {
          const mine = need.has(L.type);
          const s = mine ? 1.05 + Math.sin(this.t * 6 + L.id) * 0.12 : 0.85;
          const [w, d] = [SHAPES[L.s].x * STUD, SHAPES[L.s].z * STUD];
          const k = Math.max(w, d) * 0.9 + 0.2;
          this.rings.setMatrixAt(ri, M.compose(new THREE.Vector3(L.x, 0.09, L.z), new THREE.Quaternion(), new THREE.Vector3(k * s, 1, k * s)));
          const col = new THREE.Color(COLS[L.c].hex);
          if (mine) col.lerp(new THREE.Color(0xffffff), 0.25);
          this.rings.setColorAt(ri, col);
          ri++;
        }
      }
    }
    for (const [s, set] of this.sets) for (let i = used.get(s) ?? 0; i < set.loose.cap; i++) set.loose.hide(i);
    if (this.rings) {
      this.rings.count = ri;
      this.rings.instanceMatrix.needsUpdate = true;
      if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
    }
  }

  private drawPickups(sim: Sim, dt: number): void {
    if (!this.studs) return;
    let ns = 0, ng = 0;
    const q = new THREE.Quaternion();
    const live = new Set<number>();
    for (const p of sim.pickups) {
      const bob = p.state === 'rest' ? 0.32 + Math.sin(this.t * 3 + p.id) * 0.08 : p.y + 0.2;
      if (p.kind === 'silver' || p.kind === 'gold') {
        q.setFromAxisAngle(UP, this.t * 3 + p.id);
        M.compose(new THREE.Vector3(p.x, bob, p.z), q, new THREE.Vector3(1, 1, 1));
        if (p.kind === 'silver' && ns < 12) this.studs.silver.setMatrixAt(ns++, M);
        else if (p.kind === 'gold' && ng < 12) this.studs.gold.setMatrixAt(ng++, M);
        continue;
      }
      live.add(p.id);
      let g = this.powers.get(p.id);
      if (!g) { g = this.powerBubble(p.kind); this.powers.set(p.id, g); this.arena.add(g); }
      g.position.set(p.x, bob + 0.35, p.z);
      g.rotation.y += dt * 1.5;
      // blinking before it pops
      g.visible = !(p.state === 'rest' && p.life - p.t < 2.5 && Math.floor(this.t * 8) % 2 === 0);
    }
    for (const [id, g] of this.powers) if (!live.has(id)) { g.removeFromParent(); disposeTree(g, this.keep); this.powers.delete(id); }
    for (const [m, n] of [[this.studs.silver, ns], [this.studs.gold, ng]] as [THREE.InstancedMesh, number][]) {
      m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true;
    }
  }

  private powerBubble(kind: string): THREE.Group {
    let tex = this.powerTex.get(kind);
    if (!tex) {
      tex = canvasTex(128, 128, (c) => paintPower(c, kind, 128));
      this.powerTex.set(kind, tex);
      this.keep.add(tex);
    }
    const g = new THREE.Group();
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false }));
    sp.scale.set(0.8, 0.8, 1);
    const bub = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 12), new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, emissive: 0x6080a0, depthWrite: false }));
    g.add(bub, sp);
    return g;
  }

  private drawHazards(sim: Sim): void {
    sim.hazards.forEach((hz, i) => {
      const v = this.haz[i];
      if (!v) return;
      const h = hz.h;
      if (h.k === 'puddle') {
        v.obj.scale.setScalar(1 + Math.sin(this.t * 2 + i) * 0.03);
      } else if (h.k === 'sprinkler' && v.jet) {
        const n = 16;
        for (let k = 0; k < n; k++) {
          const f = ((k / n) + this.t * 1.6) % 1;
          const d = f * h.len;
          const y = 0.55 + Math.sin(f * Math.PI) * 0.7;
          M.compose(new THREE.Vector3(hz.x + Math.cos(hz.a) * d, y, hz.z + Math.sin(hz.a) * d), new THREE.Quaternion(), new THREE.Vector3(1, 1, 1).multiplyScalar(1 - f * 0.4));
          v.jet.setMatrixAt(k, M);
        }
        v.jet.instanceMatrix.needsUpdate = true;
        v.obj.rotation.y = -hz.a;
      } else if (h.k === 'ball') {
        v.obj.position.set(hz.x, 0.42 + hz.y, hz.z);
        v.obj.rotation.x += hz.vz * 0.03; v.obj.rotation.z -= hz.vx * 0.03;
        if (v.extra) { v.extra.position.set(hz.x, 0.1, hz.z); v.extra.scale.setScalar(1 - hz.y * 0.35); }
      } else if (h.k === 'car') {
        v.obj.position.set(hz.x, 0, hz.z);
        // facing along the loop
        const dir = Math.sign(h.speed) || 1;
        v.obj.rotation.y = Math.atan2(-Math.sin(hz.a) * h.rx * dir, Math.cos(hz.a) * h.rz * dir);
        if (v.extra) v.extra.rotation.y = this.t * 6;
      } else if (h.k === 'belt' && v.tex) {
        v.tex.offset.x = -(this.t * Math.hypot(h.dx, h.dz)) / Math.max(h.w, h.d) * (Math.abs(h.dx) > 0 ? h.w / h.d : h.d / h.w) * 0.5;
      }
    });
  }

  // ---------------------------------------------------------------- what happened

  private onEvent(sim: Sim, e: SimEvent): void {
    switch (e.e) {
      case 'hop': for (let i = 0; i < 4; i++) this.dust.add((Math.random() - 0.5) * 0.4, HOPPER_MOUTH, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5), 1.2, (Math.random() - 0.5), 0.5, 0.14, 0xffffff, 1.6); break;
      case 'land': {
        const L = sim.byId(e.id);
        if (L) this.dustRing(L.x, 0.05, L.z, 6, 0.9);
        break;
      }
      case 'grab': { const b = sim.builders[e.b]; this.dustRing(b.x, 0.05, b.z, 4, 0.6); break; }
      case 'snap': {
        const s = sim.plots[e.plot].slots[e.slot];
        this.refreshPlot(e.plot);
        const col = COLS[s.c].hex;
        for (let i = 0; i < 9; i++) {
          const a = Math.random() * Math.PI * 2;
          this.bits.add(s.x, s.y + BRICK_H, s.z, Math.cos(a) * 1.8, 2 + Math.random() * 2, Math.sin(a) * 1.8, 0.7, 0.07, col, 0, 9);
        }
        this.dustRing(s.x, s.y + 0.05, s.z, 5, 0.7);
        if (e.plot === 0) this.shake(0.07);
        break;
      }
      case 'layer': {
        const p = sim.plots[sim.builders[e.b].plot];
        this.refreshPlot(p.i);
        const y = (e.layer + 1) * BRICK_H;
        for (let i = 0; i < (e.b === 0 ? 26 : 10); i++) {
          const a = (i / 26) * Math.PI * 2;
          this.sparks.add(p.cx + Math.cos(a) * PLOT_HALF, y + 0.2, p.cz + Math.sin(a) * PLOT_HALF, Math.cos(a) * 0.5, 1.6 + Math.random(), Math.sin(a) * 0.5, 0.8, 0.12, e.b === 0 ? 0xfff07a : BUILDER_COLORS[e.b], 0, 1);
        }
        break;
      }
      case 'finish': {
        const p = sim.plots[sim.builders[e.b].plot];
        this.refreshPlot(p.i);
        this.confetti(p.cx, p.layers * BRICK_H + 0.4, p.cz, e.b === 0 ? 60 : 24);
        break;
      }
      case 'fumble': {
        const b = sim.builders[e.b];
        if (e.by === 'water') for (let i = 0; i < 12; i++) this.sparks.add(b.x, 1.1, b.z, (Math.random() - 0.5) * 2.4, 1 + Math.random() * 2, (Math.random() - 0.5) * 2.4, 0.6, 0.1, 0x8ad0ff, 0, 6);
        else this.sparkle(b.x, 1.9, b.z, 10, 0xfff07a);
        this.dustRing(b.x, 0.05, b.z, 8, 1.2);
        if (e.b === 0) this.shake(0.18);
        break;
      }
      case 'bump': { const b = sim.builders[e.b]; this.dustRing(b.x, 0.05, b.z, 5, 0.9); break; }
      case 'drop': { const b = sim.builders[e.b]; this.dustRing(b.x, 0.05, b.z, 4, 0.5); break; }
      case 'dash': { const b = sim.builders[e.b]; this.dustRing(b.x, 0.05, b.z, 7, 1.4); break; }
      case 'pick': {
        const col = e.kind === 'gold' ? 0xffd23a : e.kind === 'silver' ? 0xe8f0ff : e.kind === 'tea' ? 0xffb070 : e.kind === 'magnet' ? 0xff6ad0 : 0x7affa0;
        this.sparkle(e.x, 0.5, e.z, e.kind === 'silver' ? 6 : 16, col);
        break;
      }
      case 'splash': { const b = sim.builders[e.b]; for (let i = 0; i < 8; i++) this.sparks.add(b.x, 0.15, b.z, (Math.random() - 0.5) * 2, 1.5 + Math.random(), (Math.random() - 0.5) * 2, 0.5, 0.08, 0x9ad8ff, 0, 7); break; }
      case 'tea': for (const b of sim.builders) if (!b.player) this.sparkle(b.x, 1.8, b.z, 8, 0xffc890); break;
    }
  }

  /** Throws confetti over a point (a finished build, the menu). */
  confetti(x: number, y: number, z: number, n: number): void {
    const cols = [0xe2583f, 0xffbe3c, 0x5a7fd2, 0x46b47e, 0x8e62d8, 0xffffff];
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 2.5;
      this.bits.add(x, y, z, Math.cos(a) * s, 3 + Math.random() * 3, Math.sin(a) * s, 1.4 + Math.random() * 0.6, 0.07 + Math.random() * 0.04, cols[i % cols.length], 0, 5);
    }
  }

  dustRing(x: number, y: number, z: number, n: number, speed: number, color = 0xf4f0e8): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      this.dust.add(x + Math.cos(a) * 0.2, y + 0.06, z + Math.sin(a) * 0.2, Math.cos(a) * speed, 0.25 + Math.random() * 0.3, Math.sin(a) * speed, 0.45 + Math.random() * 0.2, 0.1 + Math.random() * 0.05, color, 1.4);
    }
  }

  sparkle(x: number, y: number, z: number, n: number, color: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1, sp = 1.4 + Math.random() * 2;
      this.sparks.add(x, y, z, Math.cos(a) * Math.sqrt(1 - u * u) * sp, Math.abs(u) * sp + 0.8, Math.sin(a) * Math.sqrt(1 - u * u) * sp, 0.5 + Math.random() * 0.3, 0.08 + Math.random() * 0.05, color, 0, 2);
    }
  }

  /** The hero's plot flashes its ghosts (the carried brick fits nowhere). */
  flashGhosts(): void { this.flashMine = 0.9; }

  // ---------------------------------------------------------------- the camera

  private cameraStep(dt: number): void {
    const cam = this.world.camera;
    let pos: THREE.Vector3, look: THREE.Vector3;
    if (this.camMode === 'follow' && this.sim) [pos, look] = this.followTarget(this.sim);
    else { pos = this.freePos; look = this.freeLook; }
    const k = dt <= 0 ? 1 : 1 - Math.exp(-dt * (this.camMode === 'follow' ? 4 : 2.6));
    this.camPos.lerp(pos, k);
    this.camLook.lerp(look, k);
    cam.position.copy(this.camPos);
    cam.lookAt(this.camLook);
    if (this.shakeK > 0) {
      this.shakeK = Math.max(0, this.shakeK - dt * 1.4);
      const a = this.shakeK * 0.5;
      cam.position.x += (Math.random() - 0.5) * a; cam.position.y += (Math.random() - 0.5) * a;
    }
    this.world.followSun(new THREE.Vector3(this.camLook.x, 0, this.camLook.z));
  }

  freeCam(pos: THREE.Vector3, look: THREE.Vector3, snap = false): void {
    this.camMode = 'free';
    this.freePos.copy(pos);
    this.freeLook.copy(look);
    if (snap) { this.camPos.copy(pos); this.camLook.copy(look); }
  }

  follow(): void { this.camMode = 'follow'; }
  shake(k: number): void { this.shakeK = Math.max(this.shakeK, k); }

  aim(x: number, y: number): void {
    const W = this.scene.scale.width, H = this.scene.scale.height;
    this.world.camera.setViewOffset(W, H, W / 2 - x, H / 2 - y, W, H);
  }
  centre(): void { this.world.camera.clearViewOffset(); }

  toScreen(x: number, y: number, z: number): { x: number; y: number } {
    const p = this.world.toScreen(new THREE.Vector3(x, y, z));
    return { x: p.x, y: p.y };
  }

  builderScreen(b: Builder, up = 2.1): { x: number; y: number } { return this.toScreen(b.x, up, b.z); }

  /** Builders' cheers and sulks at the end of a race. */
  figure(i: number): Figure | undefined { return this.figs[i]; }

  warm(): void { this.world.renderer.compile(this.world.scene, this.world.camera); }

  dispose(): void {
    this.clear();
    for (const c of this.show.children) disposeTree(c, this.keep);
    this.show.clear();
    for (const t of this.powerTex.values()) t.dispose();
    this.powerTex.clear();
    for (const m of [this.mats.solid, this.mats.ghost, this.mats.faint, this.ghostMine]) m.dispose();
  }
}

/** Frees what a tree made for itself (geometries, materials, their textures), except what is kept. */
function disposeTree(o: THREE.Object3D, keep: Set<object>): void {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry && !keep.has(m.geometry)) m.geometry.dispose();
    if ((c as THREE.InstancedMesh).isInstancedMesh) (c as THREE.InstancedMesh).dispose();
    const mats = Array.isArray(m.material) ? m.material : m.material ? [m.material] : [];
    for (const mat of mats) {
      if (keep.has(mat)) continue;
      const map = (mat as THREE.MeshBasicMaterial).map;
      if (map && !keep.has(map)) map.dispose();
      mat.dispose();
    }
  });
}
