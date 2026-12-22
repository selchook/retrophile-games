// Corner Market: the 3D view of a day (sim.ts) through @core/three.
//   - The shop: a concrete floor with a wooden till corner, walls with windows at the back and the
//     sides, a low fence with a swinging gate along the open front (the camera looks in over it),
//     the pavement and the street outside. The still parts merge into one mesh.
//   - The seven displays are whole copies; their goods (separate meshes) hide from the top down as
//     the stock runs out and come back as you fill them. Carts along the back wall hold a box of
//     their good under a round sign; coloured floor tags mark where to stand.
//   - People are rigged Mini Characters with their own clips: the player's own character, the
//     shoppers (a basket in hand) and the helper (the kit's employee). Arms holding boxes or a
//     basket come from the holding clips layered over the walk.
//   - Camera: the whole shop in landscape; in portrait it follows the player over the shop.
import Phaser from 'phaser';
import { THREE, World3D, model, modelClips, playerCharacter3d } from '@core/three';
import { isLandscape } from '@core';
import { kitMap, kitGroup, placeModel, Merger, bounds, shopperKeys, kitKey, parts, type KitName } from './kit';
import {
  type Product, PRODUCTS, STATION, DISPLAY, DISPLAY_MODEL, DISPLAY_SHIFT, DECOR, REGISTER, CASHIER, SELF, DOOR, TOYS, GRID_W, GRID_D, PRODUCT_COLOR,
  stationSpot, displaySpot, cx, cz, OUTSIDE,
} from './defs';
import type { Sim, SimEvent, Shopper } from './sim';
import { PRODUCT_ICON, boxIcon, coinIcon, css, INK, SUN, star } from './paint';
import { till as tillIcon } from './art';

// ------------------------------------------------------------------ textures

function canvasTex(draw: (c: CanvasRenderingContext2D, s: number) => void, size = 128): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const c = cv.getContext('2d')!;
  draw(c, size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A round sign: a white badge with the good's icon in a ring of its colour. */
function badge(p: Product, dim: boolean): (c: CanvasRenderingContext2D, s: number) => void {
  return (c, s) => {
    c.globalAlpha = dim ? 0.45 : 1;
    c.fillStyle = css(PRODUCT_COLOR[p]); c.beginPath(); c.arc(s / 2, s / 2, s * 0.46, 0, Math.PI * 2); c.fill();
    c.lineWidth = s * 0.04; c.strokeStyle = INK; c.stroke();
    c.fillStyle = '#fffaf0'; c.beginPath(); c.arc(s / 2, s / 2, s * 0.36, 0, Math.PI * 2); c.fill();
    c.save(); c.translate(s * 0.18, s * 0.18); PRODUCT_ICON[p](c, s * 0.64); c.restore();
  };
}

/** A floor tag: a rounded square outline in a colour with a faint fill and what it is for in the
 *  middle (a box at a cart: take boxes; the good at its display: fill it; a till behind the counter). */
function floorTag(color: number, dashed: boolean, icon: ((c: CanvasRenderingContext2D, s: number) => void) | null): (c: CanvasRenderingContext2D, s: number) => void {
  return (c, s) => {
    c.fillStyle = css(color, 0.22); c.beginPath(); c.roundRect(s * 0.08, s * 0.08, s * 0.84, s * 0.84, s * 0.16); c.fill();
    c.lineWidth = s * 0.07; c.strokeStyle = css(color, 0.95);
    if (dashed) c.setLineDash([s * 0.12, s * 0.08]);
    c.stroke();
    c.setLineDash([]);
    if (icon) { c.save(); c.globalAlpha = 0.78; c.translate(s * 0.27, s * 0.27); icon(c, s * 0.46); c.restore(); }
  };
}

function puddle(c: CanvasRenderingContext2D, s: number): void {
  const g = c.createRadialGradient(s * 0.45, s * 0.45, s * 0.05, s / 2, s / 2, s * 0.46);
  g.addColorStop(0, 'rgba(200,236,255,0.95)'); g.addColorStop(0.6, 'rgba(110,190,240,0.9)'); g.addColorStop(1, 'rgba(70,150,220,0.85)');
  c.fillStyle = g;
  c.beginPath();
  const n = 9;
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2, r = s * (0.32 + 0.12 * Math.sin(i * 2.3) + 0.05 * Math.cos(i * 5.1));
    const x = s / 2 + Math.cos(a) * r, y = s / 2 + Math.sin(a) * r;
    if (i === 0) c.moveTo(x, y); else c.quadraticCurveTo(s / 2 + Math.cos(a - 0.35) * r * 1.15, s / 2 + Math.sin(a - 0.35) * r * 1.15, x, y);
  }
  c.closePath(); c.fill();
  c.lineWidth = s * 0.025; c.strokeStyle = 'rgba(40,100,170,0.7)'; c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.ellipse(s * 0.4, s * 0.38, s * 0.1, s * 0.04, -0.5, 0, Math.PI * 2); c.fill();
}

function pavement(c: CanvasRenderingContext2D, s: number): void {
  c.fillStyle = '#cfc6bc'; c.fillRect(0, 0, s, s);
  const n = 4, k = s / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = 200 + ((x * 7 + y * 13) % 5) * 5;
    c.fillStyle = `rgb(${v},${v - 6},${v - 14})`; c.fillRect(x * k + 2, y * k + 2, k - 4, k - 4);
  }
}

function street(c: CanvasRenderingContext2D, s: number): void {
  c.fillStyle = '#5a5a66'; c.fillRect(0, 0, s, s);
  c.fillStyle = 'rgba(255,255,255,0.05)';
  for (let i = 0; i < 300; i++) c.fillRect((i * 37) % s, (i * 91) % s, 2, 2);
  c.fillStyle = '#f0e6c8'; c.fillRect(0, s * 0.47, s * 0.5, s * 0.06);
}

function sparkle(c: CanvasRenderingContext2D, s: number): void {
  const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,240,170,0.8)'); g.addColorStop(1, 'rgba(255,220,120,0)');
  c.fillStyle = g; c.fillRect(0, 0, s, s);
  star(c, s / 2, s / 2, s * 0.32, '#ffffff', null);
}

function arrowTex(c: CanvasRenderingContext2D, s: number): void {
  c.beginPath();
  c.moveTo(s * 0.5, s * 0.92); c.lineTo(s * 0.12, s * 0.48); c.lineTo(s * 0.34, s * 0.48); c.lineTo(s * 0.34, s * 0.08);
  c.lineTo(s * 0.66, s * 0.08); c.lineTo(s * 0.66, s * 0.48); c.lineTo(s * 0.88, s * 0.48); c.closePath();
  const g = c.createLinearGradient(0, 0, 0, s);
  g.addColorStop(0, '#fff6c8'); g.addColorStop(1, css(SUN));
  c.fillStyle = g; c.fill();
  c.lineWidth = s * 0.06; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke();
}

// ------------------------------------------------------------------ rigged figures

type Clip = 'idle' | 'walk' | 'sprint' | 'pick-up' | 'emote-yes' | 'emote-no' | 'interact-right' | 'interact-left' | 'fall'
  | 'walk-carry' | 'idle-carry' | 'walk-basket' | 'idle-basket' | 'crouch';
const ONCE = new Set<string>(['pick-up', 'emote-yes', 'emote-no']);

/** A clip with the arms of another (holding a box or a basket while the legs walk). */
function layered(legs: THREE.AnimationClip, arms: THREE.AnimationClip, name: string): THREE.AnimationClip {
  const isArm = (t: THREE.KeyframeTrack) => /arm-(left|right)/.test(t.name);
  return new THREE.AnimationClip(name, legs.duration, [
    ...legs.tracks.filter((t) => !isArm(t)).map((t) => t.clone()),
    ...arms.tracks.filter(isArm).map((t) => t.clone()),
  ]);
}

class Figure {
  readonly root = new THREE.Group();
  readonly body: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  clip = '';
  private onceT = 0;
  readonly hand: THREE.Object3D | null;

  constructor(parent: THREE.Object3D, key: string, mats: Map<THREE.Texture | null, THREE.Material>, hold: 'both' | 'right') {
    const obj = model(key, { shadows: true });
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.frustumCulled = false;
      const src = m.material as THREE.MeshStandardMaterial;
      if (src.map) src.map.colorSpace = THREE.SRGBColorSpace;
      let mat = mats.get(src.map ?? null);
      if (!mat) { mat = new THREE.MeshLambertMaterial({ map: src.map ?? null }); mats.set(src.map ?? null, mat); }
      m.material = mat;
      m.castShadow = true;
    });
    this.body = obj;
    this.root.add(obj);
    parent.add(this.root);
    let hand: THREE.Object3D | null = null;
    obj.traverse((o) => { if (o.name === 'arm-right') hand = o; });
    this.hand = hand;
    this.mixer = new THREE.AnimationMixer(obj);
    const clips = new Map(modelClips(key).map((c) => [c.name, c]));
    const add = (c: THREE.AnimationClip | undefined) => {
      if (!c) return;
      const a = this.mixer.clipAction(c);
      if (ONCE.has(c.name)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(c.name, a);
    };
    for (const c of clips.values()) add(c);
    const holdClip = clips.get(hold === 'both' ? 'holding-both' : 'holding-right');
    const walk = clips.get('walk'), idle = clips.get('idle');
    if (holdClip && walk && idle) {
      const tag = hold === 'both' ? 'carry' : 'basket';
      add(layered(walk, holdClip, 'walk-' + tag));
      add(layered(idle, holdClip, 'idle-' + tag));
    }
    this.play('idle', 0);
  }

  play(clip: Clip, fade = 0.15, speed = 1): void {
    const next = this.actions.get(clip);
    if (!next) return;
    next.timeScale = speed;
    if (this.current === next && !ONCE.has(clip)) return;
    next.reset().play();
    if (this.current && this.current !== next) this.current.crossFadeTo(next, fade, false);
    this.current = next;
    this.clip = clip;
    if (ONCE.has(clip)) this.onceT = (next.getClip().duration / speed) * 0.9;
  }

  get busy(): boolean { return this.onceT > 0; }

  update(dt: number): void {
    if (this.onceT > 0) this.onceT -= dt;
    this.mixer.update(dt);
  }

  setSpeed(k: number): void { if (this.current) this.current.timeScale = k; }
}

// ------------------------------------------------------------------ little particles (coins, sparkles, splashes)

interface Particle { s: THREE.Sprite; v: THREE.Vector3; life: number; t: number; spin: number; size: number }

class Fx {
  private pool: Particle[] = [];
  private live: Particle[] = [];
  constructor(private parent: THREE.Object3D, private mats: Record<'coin' | 'spark' | 'drop', THREE.SpriteMaterial>) {}

  emit(kind: 'coin' | 'spark' | 'drop', p: THREE.Vector3, n: number, o: { up?: number; spread?: number; life?: number; size?: number } = {}): void {
    for (let i = 0; i < n; i++) {
      let q = this.pool.pop();
      if (!q) { q = { s: new THREE.Sprite(this.mats[kind]), v: new THREE.Vector3(), life: 1, t: 0, spin: 0, size: 0.2 }; q.s.renderOrder = 12; this.parent.add(q.s); }
      q.s.material = this.mats[kind];
      q.s.visible = true;
      q.s.position.copy(p);
      const sp = o.spread ?? 1.2, a = Math.random() * Math.PI * 2;
      q.v.set(Math.cos(a) * sp * Math.random(), (o.up ?? 2.2) * (0.7 + Math.random() * 0.6), Math.sin(a) * sp * Math.random());
      q.life = (o.life ?? 0.8) * (0.8 + Math.random() * 0.4);
      q.t = 0;
      q.size = (o.size ?? 0.2) * (0.8 + Math.random() * 0.4);
      q.s.scale.setScalar(q.size);
      this.live.push(q);
    }
  }

  update(dt: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const q = this.live[i];
      q.t += dt;
      q.v.y -= 5.5 * dt;
      q.s.position.addScaledVector(q.v, dt);
      const k = q.t / q.life;
      q.s.scale.setScalar(q.size * (k < 0.15 ? k / 0.15 : 1 - Math.max(0, k - 0.6) / 0.4));
      if (q.t >= q.life || q.s.position.y < 0) { q.s.visible = false; this.live.splice(i, 1); this.pool.push(q); }
    }
  }
}

// ------------------------------------------------------------------ the view

interface ShopperView { fig: Figure; basket: THREE.Object3D; state: string; lastMoving: boolean; wobble: number; x: number; z: number }
interface DisplayView { goods: THREE.Object3D[]; shown: number; group: THREE.Group; bump: number }

const CAM = { fov: 36 };

export class View {
  readonly world: World3D;
  private mat: THREE.MeshLambertMaterial;
  private glassMat: THREE.MeshLambertMaterial;
  private figMats = new Map<THREE.Texture | null, THREE.Material>();
  private shop: THREE.Group | null = null;
  private player: Figure | null = null;
  private helper: Figure | null = null;
  private carry: THREE.Group;
  private helperCarry: THREE.Group;
  private carryIcon: THREE.Sprite;
  private shoppers = new Map<number, ShopperView>();
  private displays = new Map<Product, DisplayView>();
  private spillMeshes = new Map<number, THREE.Mesh>();
  private gate: { mixer: THREE.AnimationMixer; open: THREE.AnimationAction; close: THREE.AnimationAction; isOpen: boolean } | null = null;
  private badgeMats = new Map<string, THREE.SpriteMaterial>();
  private puddleMat: THREE.MeshBasicMaterial;
  private puddleGeo: THREE.PlaneGeometry;
  private boxGeo: THREE.BufferGeometry | null = null;
  private fx: Fx;
  private arrow: THREE.Sprite;
  private focus = new THREE.Vector3(5, 0, 5);
  private shopperKeys: string[] = [];
  private sim: Sim | null = null;
  private px = 0;
  private pz = 0;
  private t = 0;
  private fit: { dist: number; pitch: number; target: THREE.Vector3 } | null = null;
  /** Geometry a shop built for itself (freed when the next day's shop replaces it). */
  private own: THREE.BufferGeometry[] = [];
  /** The menu's backdrop: the camera sways slowly and shows the shop from a little off-centre. */
  decor = false;
  /** Where the tutorial's arrow points (null hides it). */
  pointAt: { x: number; z: number } | null = null;
  /** The calendar is open: the shop stands beside the board (landscape) or above it (portrait). */
  mapMode = false;
  /** Moves the play camera's look point this far to the left (the store art's card, clear of its logo). */
  shiftX = 0;

  constructor(private scene: Phaser.Scene, o: { quality?: number; decor?: boolean } = {}) {
    this.decor = !!o.decor;
    this.world = new World3D(scene, { fov: CAM.fov, background: 0x9ed8f0, quality: o.quality ?? 1, far: 200, fog: { color: 0xbfe6f4, near: 26, far: 60 } });
    this.world.addLights({ sky: 0xfff6ea, ground: 0x8a7a6a, ambient: 1.75, sun: 0xfff0d8, intensity: 2.2, dir: [-0.45, 1, 0.55], extent: 9 });
    if (this.world.sun) this.world.sun.shadow.mapSize.set(o.decor ? 1024 : 2048, o.decor ? 1024 : 2048);
    const map = kitMap();
    this.mat = new THREE.MeshLambertMaterial({ map });
    this.glassMat = new THREE.MeshLambertMaterial({ color: 0xbfe8ff, emissive: 0x3a7090, transparent: true, opacity: 0.45, depthWrite: false });
    this.puddleMat = new THREE.MeshBasicMaterial({ map: canvasTex(puddle), transparent: true, depthWrite: false });
    this.puddleGeo = new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2);
    this.fx = new Fx(this.world.scene, {
      coin: new THREE.SpriteMaterial({ map: canvasTex(coinIcon, 64), transparent: true, depthWrite: false }),
      spark: new THREE.SpriteMaterial({ map: canvasTex(sparkle, 64), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      drop: new THREE.SpriteMaterial({ map: canvasTex(puddle, 64), transparent: true, depthWrite: false }),
    });
    this.carry = new THREE.Group();
    this.helperCarry = new THREE.Group();
    this.carryIcon = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
    this.carryIcon.scale.setScalar(0.34);
    this.carryIcon.renderOrder = 10;
    this.arrow = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(arrowTex, 128), transparent: true, depthTest: false }));
    this.arrow.scale.setScalar(0.85);
    this.arrow.renderOrder = 11;
    this.arrow.visible = false;
    this.world.scene.add(this.arrow);
    // the carried box: the hand truck's box
    const bp = parts('hand-truck').find((p) => p.name === 'box');
    if (bp) this.boxGeo = bp.geo;
    this.makeOutside();
  }

  // ---------------------------------------------------------------- outside: the pavement and the street

  private makeOutside(): void {
    const pt = canvasTex(pavement, 256);
    pt.wrapS = pt.wrapT = THREE.RepeatWrapping;
    pt.repeat.set(24, 10);
    const pave = new THREE.Mesh(new THREE.PlaneGeometry(48, 20).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: pt }));
    pave.position.set(5, -0.02, 4);
    pave.receiveShadow = true;
    this.world.scene.add(pave);
    const st = canvasTex(street, 256);
    st.wrapS = st.wrapT = THREE.RepeatWrapping;
    st.repeat.set(12, 1);
    const road = new THREE.Mesh(new THREE.PlaneGeometry(48, 5).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: st }));
    road.position.set(5, -0.01, 14.5);
    this.world.scene.add(road);
    // a kerb
    const kerb = new THREE.Mesh(new THREE.BoxGeometry(48, 0.12, 0.25), new THREE.MeshLambertMaterial({ color: 0xe8e2d8 }));
    kerb.position.set(5, 0.04, 11.95);
    kerb.receiveShadow = true;
    this.world.scene.add(kerb);
  }

  // ---------------------------------------------------------------- building a day's shop

  build(sim: Sim): void {
    this.sim = sim;
    if (this.shop) { this.world.scene.remove(this.shop); for (const g of this.own) g.dispose(); this.own = []; }
    for (const s of this.shoppers.values()) this.world.scene.remove(s.fig.root);
    this.shoppers.clear();
    for (const m of this.spillMeshes.values()) this.world.scene.remove(m);
    this.spillMeshes.clear();
    this.displays.clear();
    const shop = new THREE.Group();
    this.shop = shop;
    this.world.scene.add(shop);
    this.shopperKeys = shopperKeys();

    const m = new Merger();
    // the floor: concrete, with wood round the till
    for (let z = 0; z < GRID_D; z++) for (let x = 0; x < GRID_W; x++) {
      const wood = z >= 6 && x <= 2;
      m.model(wood ? 'floor-wood' : 'floor', placeModel(wood ? 'floor-wood' : 'floor', x + 0.5, 0, z + 0.5));
    }
    m.model('floor', placeModel('floor', DOOR.x + 0.5, 0, GRID_D + 0.5));
    // the back wall (windows between the carts) and the side walls
    for (let x = 0; x < GRID_W; x++) {
      const n: KitName = x === 2 || x === 7 ? 'wall-window' : 'wall';
      const tm = placeModel(n, x + 0.5, 0, -0.3, 0);
      m.model(n, tm);
      if (n === 'wall-window') shop.add(this.glass(n, tm));
    }
    for (let z = 0; z < GRID_D; z++) {
      const n: KitName = z === 3 || z === 6 ? 'wall-window' : 'wall';
      for (const [x, r] of [[-0.3, Math.PI / 2], [GRID_W + 0.3, -Math.PI / 2]] as const) {
        const tm = placeModel(n, x, 0, z + 0.5, r);
        m.model(n, tm);
        if (n === 'wall-window') shop.add(this.glass(n, tm));
      }
    }
    m.model('wall-corner', placeModel('wall-corner', -0.3, 0, -0.3, 0, [0.75, 1, 0.75]));
    m.model('wall-corner', placeModel('wall-corner', GRID_W + 0.3, 0, -0.3, 0, [0.75, 1, 0.75]));
    // the low front: a fence with the gate at the door
    for (let x = 0; x < GRID_W; x++) {
      if (x === DOOR.x) continue;
      m.model('fence', placeModel('fence', x + 0.5, 0, GRID_D + 0.08, 0, [1.7, 1, 1]));
    }
    m.model('column', placeModel('column', -0.3, 0, GRID_D + 0.08, 0, [0.7, 0.62, 0.7]));
    m.model('column', placeModel('column', GRID_W + 0.3, 0, GRID_D + 0.08, 0, [0.7, 0.62, 0.7]));
    // the carts along the back wall (the box only for goods on sale)
    for (const p of PRODUCTS) {
      const c = STATION[p];
      const on = sim.products.includes(p);
      m.model('hand-truck', placeModel('hand-truck', cx(c), 0, cz(c) + 0.05, 0, 1.25), (n) => on || n !== 'box');
      const sign = new THREE.Sprite(this.badge(p, !on));
      sign.position.set(cx(c), 1.02, cz(c) - 0.05);
      sign.scale.setScalar(0.44);
      shop.add(sign);
    }
    // decor
    for (const d of DECOR) {
      const tm = placeModel(d.model as KitName, cx(d.cell), 0, cz(d.cell), d.rot ?? 0);
      m.model(d.model as KitName, tm);
      if (parts(d.model as KitName).some((q) => q.glass)) shop.add(this.glass(d.model as KitName, tm));
    }
    // the till
    m.model('cash-register', placeModel('cash-register', cx(REGISTER), 0, cz(REGISTER), -Math.PI / 2));
    if (sim.hasSelf) m.model('cash-register-self', placeModel('cash-register-self', cx(SELF), 0, cz(SELF), Math.PI / 2));
    if (sim.hasToys) {
      const tm = placeModel('gacha-machine', cx(TOYS), 0, cz(TOYS), -Math.PI / 2);
      m.model('gacha-machine', tm);
      shop.add(this.glass('gacha-machine', tm));
    }
    m.model('shopping-cart', placeModel('shopping-cart', DOOR.x - 0.15, 0, GRID_D + 0.75, 0.3));
    m.model('shopping-basket', placeModel('shopping-basket', DOOR.x + 1.25, 0, GRID_D - 0.6, 0));
    m.model('shopping-basket', placeModel('shopping-basket', DOOR.x + 1.25, 0.2, GRID_D - 0.6, 0.2));
    const stillGeo = m.build();
    this.own.push(stillGeo);
    const still = new THREE.Mesh(stillGeo, this.mat);
    still.castShadow = true;
    still.receiveShadow = true;
    shop.add(still);

    // the floor tags: where to stand
    const tagGeo = new THREE.PlaneGeometry(0.86, 0.86).rotateX(-Math.PI / 2);
    this.own.push(tagGeo);
    this.tags.clear();
    for (const p of sim.products) {
      for (const [c, kind] of [[stationSpot(p), 'cart'], [displaySpot(p), 'shelf']] as const) {
        const tag = new THREE.Mesh(tagGeo, this.tagMat(p, kind));
        tag.position.set(cx(c), 0.012, cz(c));
        tag.renderOrder = 1;
        shop.add(tag);
        this.tags.set(kind + ':' + p, tag);
      }
    }
    const till = new THREE.Mesh(tagGeo, this.tagMat(null, 'till'));
    till.position.set(cx(CASHIER), 0.012, cz(CASHIER));
    shop.add(till);
    this.tags.set('till', till);

    // the displays: only the goods on sale today stand on the floor (the others' places are free to walk)
    for (const p of sim.products) {
      const n = DISPLAY_MODEL[p] as KitName;
      const c = DISPLAY[p];
      const g = kitGroup(n, this.mat, this.glassMat, placeModel(n, 0, 0, 0, 0, 1.12));
      // the goods are every part but the display itself (the loader may name it 'display-bread_1')
      const goods = g.children.filter((o) => o.name && o.name.replace(/_\d+$/, '') !== n);
      goods.sort((a, b) => b.matrix.elements[13] - a.matrix.elements[13] || a.matrix.elements[12] - b.matrix.elements[12]);
      const outer = new THREE.Group();
      outer.position.set(cx(c), 0, cz(c) + DISPLAY_SHIFT);
      outer.add(g);
      shop.add(outer);
      this.displays.set(p, { goods, shown: goods.length, group: outer, bump: 0 });
    }

    // the gate
    const gateObj = model(kitKey('fence-door-rotate'), { shadows: true });
    gateObj.traverse((o) => { const mm = o as THREE.Mesh; if (mm.isMesh) { mm.material = this.mat; mm.castShadow = true; } });
    const gb = bounds('fence-door-rotate');
    gateObj.position.set(DOOR.x + 0.5 - (gb.min.x + gb.max.x) / 2, 0, GRID_D + 0.08 - (gb.min.z + gb.max.z) / 2);
    shop.add(gateObj);
    const mixer = new THREE.AnimationMixer(gateObj);
    const clip = (name: string) => { const c = modelClips(kitKey('fence-door-rotate')).find((k) => k.name === name); const a = mixer.clipAction(c!); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; return a; };
    this.gate = { mixer, open: clip('open'), close: clip('close'), isOpen: false };

    // people
    if (this.player) this.player.root.removeFromParent();
    this.player = new Figure(shop, playerCharacter3d(), this.figMats, 'both');
    this.player.root.add(this.carry);
    this.carry.position.set(0, 0.3, 0.2);
    this.player.root.add(this.carryIcon);
    this.carryIcon.position.set(0, 1.05, 0);
    this.helper = null;
    if (sim.helper) {
      this.helper = new Figure(shop, kitKey('character-employee'), this.figMats, 'both');
      this.helper.root.add(this.helperCarry);
      this.helperCarry.position.set(0, 0.3, 0.2);
    }
    this.px = sim.player.x;
    this.pz = sim.player.z;
    this.syncStock(true);
    this.fit = null;
  }

  private glass(n: KitName, tm: THREE.Matrix4): THREE.Group {
    const g = new THREE.Group();
    g.matrixAutoUpdate = false;
    g.matrix.copy(tm);
    for (const p of parts(n)) {
      if (!p.glass) continue;
      const mesh = new THREE.Mesh(p.geo, this.glassMat);
      mesh.matrixAutoUpdate = false;
      mesh.matrix.copy(p.m);
      mesh.renderOrder = 3;
      g.add(mesh);
    }
    return g;
  }

  private tagMats = new Map<string, THREE.MeshBasicMaterial>();
  /** The floor tags by what they are for ('cart:bread', 'shelf:bread', 'till'), to light the one the player stands on. */
  private tags = new Map<string, THREE.Mesh>();
  private tagMat(p: Product | null, kind: 'cart' | 'shelf' | 'till'): THREE.MeshBasicMaterial {
    const k = kind + ':' + p;
    let m = this.tagMats.get(k);
    if (!m) {
      const draw = kind === 'till' ? floorTag(SUN, false, tillIcon) : floorTag(PRODUCT_COLOR[p!], kind === 'cart', kind === 'cart' ? boxIcon : PRODUCT_ICON[p!]);
      m = new THREE.MeshBasicMaterial({ map: canvasTex(draw, 128), transparent: true, depthWrite: false });
      this.tagMats.set(k, m);
    }
    return m;
  }

  private badge(p: Product, dim: boolean): THREE.SpriteMaterial {
    const k = p + dim;
    let m = this.badgeMats.get(k);
    if (!m) { m = new THREE.SpriteMaterial({ map: canvasTex(badge(p, dim), 128), transparent: true, depthWrite: false }); this.badgeMats.set(k, m); }
    return m;
  }


  // ---------------------------------------------------------------- each frame

  /** Shows the goods on each display by its stock (the top ones go first). */
  private syncStock(instant = false): void {
    if (!this.sim) return;
    for (const [p, d] of this.displays) {
      const st = this.sim.stock.get(p)!;
      const want = st <= 0 ? 0 : Math.max(1, Math.ceil((st / this.sim.cap) * d.goods.length));
      if (want !== d.shown || instant) {
        d.goods.forEach((g, i) => { g.visible = i >= d.goods.length - want; });
        if (!instant && want > d.shown) d.bump = 1;
        d.shown = want;
      }
      d.bump = Math.max(0, d.bump - 0.07);
      const s = Math.sin((1 - d.bump) * Math.PI) * d.bump;
      d.group.scale.set(1 + s * 0.05, 1 - s * 0.04, 1 + s * 0.05);
    }
  }

  apply(events: SimEvent[]): void {
    const sim = this.sim;
    if (!sim) return;
    for (const e of events) {
      if (e.k === 'pay') {
        const s = sim.shoppers.find((o) => o.id === e.id);
        const at = e.self ? new THREE.Vector3(cx(SELF), 0.8, cz(SELF)) : new THREE.Vector3(cx(REGISTER), 0.8, cz(REGISTER));
        this.fx.emit('coin', at, Math.min(10, 3 + Math.round((e.amount + e.tip) / 8)), { up: 3, spread: 0.8, life: 0.9, size: 0.24 });
        if (s) this.shoppers.get(s.id)?.fig.play('emote-yes', 0.1);
      } else if (e.k === 'stock') {
        const c = DISPLAY[e.p];
        this.fx.emit('spark', new THREE.Vector3(cx(c), 0.7, cz(c) + 0.2), 3, { up: 1.4, spread: 0.6, life: 0.55, size: 0.2 });
      } else if (e.k === 'take') {
        this.shoppers.get(e.id)?.fig.play('pick-up', 0.1, 1.6);
      } else if (e.k === 'sad' || e.k === 'impatient') {
        this.shoppers.get(e.id)?.fig.play('emote-no', 0.1);
      } else if (e.k === 'slip') {
        const v = this.shoppers.get(e.id);
        if (v) v.wobble = 1;
        const s = sim.shoppers.find((o) => o.id === e.id);
        if (s) this.fx.emit('drop', new THREE.Vector3(s.x, 0.15, s.z), 6, { up: 2, spread: 1, life: 0.5, size: 0.16 });
      } else if (e.k === 'clean') {
        const m = this.spillMeshes.get(e.id);
        if (m) this.fx.emit('spark', m.position.clone().setY(0.2), 7, { up: 1.6, spread: 1, life: 0.6, size: 0.22 });
      } else if (e.k === 'spill') {
        const sp = sim.spills.find((s) => s.id === e.id);
        if (sp) this.fx.emit('drop', new THREE.Vector3(sp.x, 0.3, sp.z), 8, { up: 2.4, spread: 1.2, life: 0.5, size: 0.14 });
      }
    }
  }

  sync(dt: number): void {
    const sim = this.sim;
    if (!sim) return;
    this.t += dt;
    this.syncStock();
    // the player
    const p = sim.player, fig = this.player!;
    const k = 1 - Math.exp(-dt * 22);
    const ox = this.px, oz = this.pz;
    this.px += (p.x - this.px) * k;
    this.pz += (p.z - this.pz) * k;
    const sp = Math.hypot(this.px - ox, this.pz - oz) / Math.max(1e-3, dt);
    fig.root.position.set(this.px, 0, this.pz);
    fig.root.rotation.y = turn(fig.root.rotation.y, p.face, dt * 14);
    this.animateWorker(fig, p.act, p.moving, sp, p.n > 0, p.dashT > 0);
    this.stack(this.carry, p.carry, p.n);
    this.carryIcon.visible = p.n > 0;
    if (p.carry && p.n > 0) this.carryIcon.material = this.badge(p.carry, false);
    this.carryIcon.position.y = 0.95 + p.n * 0.07;
    fig.update(dt);
    // the floor tag under the player swells while its job is being done
    const z = sim.zoneOf(p.x, p.z);
    const on = z.kind === 'till' ? 'till' : z.kind === 'cart' || z.kind === 'shelf' ? z.kind + ':' + z.p : '';
    for (const [k, tag] of this.tags) {
      const want = k === on ? 1.14 + Math.sin(this.t * 9) * 0.05 : 1;
      const sc = tag.scale.x + (want - tag.scale.x) * Math.min(1, dt * 14);
      tag.scale.set(sc, 1, sc);
    }
    // the helper
    if (this.helper && sim.helper) {
      const h = sim.helper;
      this.helper.root.position.set(h.x, 0, h.z);
      this.helper.root.rotation.y = turn(this.helper.root.rotation.y, h.face, dt * 12);
      this.animateWorker(this.helper, h.act, h.moving, h.speed, h.n > 0, false);
      this.stack(this.helperCarry, h.carry, h.n);
      this.helper.update(dt);
    }
    // shoppers
    const seen = new Set<number>();
    for (const s of sim.shoppers) {
      seen.add(s.id);
      let v = this.shoppers.get(s.id);
      if (!v) v = this.addShopper(s);
      this.animateShopper(v, s, dt);
    }
    for (const [id, v] of this.shoppers) if (!seen.has(id)) { v.fig.root.removeFromParent(); this.shoppers.delete(id); }
    // spills
    for (const s of sim.spills) {
      let m = this.spillMeshes.get(s.id);
      if (!m) {
        m = new THREE.Mesh(this.puddleGeo, this.puddleMat);
        m.position.set(s.x, 0.02, s.z);
        m.rotation.y = s.id * 1.7;
        m.renderOrder = 2;
        this.world.scene.add(m);
        this.spillMeshes.set(s.id, m);
      }
      m.scale.setScalar(Math.max(0.15, 1 - s.clean * 0.85));
    }
    for (const [id, m] of this.spillMeshes) if (!sim.spills.some((s) => s.id === id)) { this.world.scene.remove(m); this.spillMeshes.delete(id); }
    // the gate opens for anyone near it
    if (this.gate) {
      const near = sim.shoppers.some((s) => Math.hypot(s.x - (DOOR.x + 0.5), s.z - (GRID_D + 0.1)) < 1.3);
      if (near !== this.gate.isOpen) {
        this.gate.isOpen = near;
        const a = near ? this.gate.open : this.gate.close, b = near ? this.gate.close : this.gate.open;
        b.stop(); a.reset().play();
      }
      this.gate.mixer.update(dt);
    }
    // the tutorial arrow bobs over its target
    if (this.pointAt) {
      this.arrow.visible = true;
      this.arrow.position.set(this.pointAt.x, 0.95 + Math.sin(this.t * 5) * 0.12, this.pointAt.z);
    } else this.arrow.visible = false;
    this.fx.update(dt);
    this.camera(dt);
  }

  private animateWorker(fig: Figure, act: string, moving: boolean, speed: number, carrying: boolean, dash: boolean): void {
    if (fig.busy) return;
    if (moving) {
      if (dash && !carrying) fig.play('sprint', 0.1, 1.2);
      else fig.play(carrying ? 'walk-carry' : 'walk', 0.12);
      if (!dash || carrying) fig.setSpeed(Math.max(0.6, Math.min(2, speed / 1.9)));
    } else if (act === 'pick' || act === 'stock' || act === 'clean') fig.play('interact-right', 0.12, 1.6);
    else if (act === 'scan') fig.play('interact-left', 0.12, 1.5);
    else fig.play(carrying ? 'idle-carry' : 'idle', 0.2);
  }

  /** The boxes carried in front of a worker's chest. */
  private stack(g: THREE.Group, p: Product | null, n: number): void {
    if (!this.boxGeo) return;
    while (g.children.length < n) {
      const b = new THREE.Mesh(this.boxGeo, this.mat);
      b.castShadow = true;
      g.add(b);
    }
    g.children.forEach((b, i) => {
      b.visible = i < n;
      b.position.set(((i % 2) - 0.5) * 0.02, i * 0.11, 0);
      b.scale.setScalar(0.62);
      b.rotation.y = (i % 2) * 0.12;
    });
    void p;
  }

  private addShopper(s: Shopper): ShopperView {
    const keys = this.shopperKeys.length ? this.shopperKeys : [playerCharacter3d()];
    // the basket is held in front with both hands (the model's own holding-both arms over its walk)
    const fig = new Figure(this.shop!, keys[s.look % keys.length], this.figMats, 'both');
    const basket = new THREE.Group();
    const bm = kitGroup('shopping-basket', this.mat, this.glassMat, placeModel('shopping-basket', 0, 0, 0, 0, 0.5), true);
    basket.add(bm);
    fig.root.add(basket);
    basket.position.set(0, 0.2, 0.19);
    fig.root.position.set(s.x, 0, s.z);
    fig.root.rotation.y = s.face;
    fig.root.scale.setScalar(s.vip ? 1.06 : 1);
    const v: ShopperView = { fig, basket, state: s.state, lastMoving: false, wobble: 0, x: s.x, z: s.z };
    this.shoppers.set(s.id, v);
    return v;
  }

  private animateShopper(v: ShopperView, s: Shopper, dt: number): void {
    const k = 1 - Math.exp(-dt * 20);
    v.x += (s.x + 0 - v.x) * k;
    v.z += (s.z - v.z) * k;
    v.fig.root.position.set(v.x, 0, v.z);
    v.fig.root.rotation.y = turn(v.fig.root.rotation.y, s.face, dt * 10);
    // a slip: a little hop and a wobble
    if (v.wobble > 0) {
      v.wobble = Math.max(0, v.wobble - dt);
      v.fig.root.position.y = Math.sin((1 - v.wobble) * Math.PI) * 0.18;
      v.fig.root.rotation.z = Math.sin(v.wobble * 18) * 0.25 * v.wobble;
    } else v.fig.root.rotation.z = 0;
    if (!v.fig.busy) {
      if (s.moving) v.fig.play('walk-carry', 0.12, 1.05);
      else if (s.state === 'slip') v.fig.play('fall', 0.1);
      else v.fig.play('idle-carry', 0.2);
    }
    v.state = s.state;
    v.fig.update(dt);
  }

  // ---------------------------------------------------------------- the camera

  private camera(dt: number): void {
    const cam = this.world.camera;
    const land = isLandscape();
    if (!this.fit) this.fit = this.fitCamera(land);
    const f = this.fit;
    let tx = f.target.x, tz = f.target.z;
    let dist = f.dist;
    tx -= this.shiftX;
    if (this.mapMode) {
      if (land) { tx -= 4.6; dist += 1.5; } else { tz += 6.2; dist = 25; }
    } else if (!land && !this.decor && this.sim) {
      // portrait: follow the player, clamped over the shop
      tx = Math.max(3.7, Math.min(GRID_W - 3.7, this.px));
      tz = Math.max(3.3, Math.min(5.7, this.pz + 0.2));
    }
    const k = 1 - Math.exp(-dt * (this.decor ? 2 : 5));
    this.focus.x += (tx - this.focus.x) * k;
    this.focus.z += (tz - this.focus.z) * k;
    let yaw = 0;
    if (this.decor || this.mapMode) yaw = Math.sin(this.t * 0.12) * 0.12 + (land && this.decor ? 0.18 : 0);
    cam.position.set(this.focus.x + Math.sin(yaw) * Math.cos(f.pitch) * dist, Math.sin(f.pitch) * dist, this.focus.z + Math.cos(yaw) * Math.cos(f.pitch) * dist);
    cam.lookAt(this.focus.x, 0, this.focus.z);
    this.world.followSun(new THREE.Vector3(5, 0, 5));
  }

  /** The camera distance that shows the whole shop (landscape) or a good slice of it (portrait). */
  private fitCamera(land: boolean): { dist: number; pitch: number; target: THREE.Vector3 } {
    // a copy of the camera with the game's real shape (the world's may not be sized yet)
    const cam = this.world.camera.clone();
    cam.aspect = this.scene.scale.width / this.scene.scale.height;
    cam.updateProjectionMatrix();
    const pitch = land ? 0.95 : 1.08;
    const target = new THREE.Vector3(GRID_W / 2, 0, land ? 5.4 : 5.2);
    if (!land) return { dist: this.decor ? 21 : 20, pitch, target };
    const pts = [[-0.6, -0.6], [GRID_W + 0.6, -0.6], [-0.6, GRID_D + 1.2], [GRID_W + 0.6, GRID_D + 1.2]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    pts.push(new THREE.Vector3(-0.6, 1.1, -0.6), new THREE.Vector3(GRID_W + 0.6, 1.1, -0.6));
    // the nearest camera that shows the whole shop under the HUD, its look point slid along the floor
    // so the shop sits centred in the band between the HUD and the bottom edge
    let best: { dist: number; pitch: number; target: THREE.Vector3 } | null = null;
    for (let tz = 3.5; tz <= 7.5; tz += 0.25) {
      const tg = new THREE.Vector3(target.x, 0, tz);
      for (let d = 8; d < 40; d += 0.2) {
        if (best && d >= best.dist) break;
        cam.position.set(tg.x, Math.sin(pitch) * d, tg.z + Math.cos(pitch) * d);
        cam.lookAt(tg);
        cam.updateMatrixWorld();
        const ok = pts.every((p) => {
          const v = p.clone().project(cam);
          return v.x > -0.92 && v.x < 0.92 && v.y > -0.96 && v.y < 0.74;
        });
        if (ok) { best = { dist: d, pitch, target: tg }; break; }
      }
    }
    if (best) return { ...best, dist: best.dist + (this.decor ? 1.5 : 0) };
    return { dist: 20, pitch, target };
  }

  /** The day is done: the shopkeeper cheers and coins fly over the till. */
  cheer(): void {
    this.player?.play('emote-yes', 0.1);
    this.helper?.play('emote-yes', 0.1);
    this.fx.emit('coin', new THREE.Vector3(cx(REGISTER), 1, cz(REGISTER)), 14, { up: 3.4, spread: 1.4, life: 1.1, size: 0.26 });
    this.fx.emit('spark', new THREE.Vector3(this.px, 1.2, this.pz), 10, { up: 2, spread: 1.2, life: 0.8, size: 0.26 });
  }

  // ---------------------------------------------------------------- for the HUD

  /** A shopper's head on screen (the bubbles). */
  headOf(id: number): { x: number; y: number; visible: boolean } | null {
    const v = this.shoppers.get(id);
    if (!v) return null;
    return this.world.toScreen(new THREE.Vector3(v.x, 1.05, v.z));
  }

  /** A point of the shop on screen. */
  screenOf(x: number, z: number, y = 0.8): { x: number; y: number; visible: boolean } { return this.world.toScreen(new THREE.Vector3(x, y, z)); }

  playerScreen(): { x: number; y: number; visible: boolean } { return this.world.toScreen(new THREE.Vector3(this.px, 1.1, this.pz)); }

  /** Where shoppers come in (for an arrow when they are off screen). */
  static readonly outside = OUTSIDE;
}

/** Turns an angle towards another by at most `step`. */
function turn(a: number, b: number, step: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + Math.max(-step, Math.min(step, d));
}
