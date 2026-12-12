// Clover Farm: the moving and changing parts of the farm in 3D, drawn from the simulation's state
// every frame: the plots' soil and crops and the fruit trees (instanced: one draw call per model),
// the empty lots, tree spots and decor spots on owned land, the "for sale" signs, the production
// buildings and the decor bought, the animals and hens, the visitors (a small pool, never freed
// mid-round), the dog, the donkey at the stall, the farmer, the cart for a big order, the ring
// under what USE would work on, and the effects.
import { THREE } from '@core/three';
import { CROPS, type CropId, type TreeId, type BuildingKind } from './defs';
import { Rig, Farmer, CROP_MODELS, CROP_SCALE, partGeometry, flat, bladesPivot, StaticBatch, type AnimalClip } from './kit';
import { buildingGeometry, buildingScale, hasSails, decorGeometry, duckGeometry, saleSignGeometry, lotPegsGeometry, treeSpotGeometry, decorSpotGeometry, TREE_MODEL, TREE_SCALE, FRUIT_COLOR, fruitSpots } from './props';
import { Fx, Instances } from './fx3d';
import { DONKEY, PLOTS, TREE_SLOTS, LOTS, DECOR_SLOTS, LAND_GATES, LOT_HALF, MARKET, MAP, POND } from './layout';
import { BUILDINGS } from './defs';
import type { Sim, Target } from './sim';

interface Duck { mesh: THREE.Mesh; i: number; a: number; pop: number; dip: number; dipT: number; wakeT: number }
/** The ducks' lanes on the pond (radius, angular speed): never two in one, alternately round each way. */
/** Drawn larger than life, like the farm's other animals, so they read from the camera. */
const DUCK_SCALE = 1.6;
const DUCK_LANES = [{ r: 1.05, w: 0.22 }, { r: 2.35, w: -0.14 }, { r: 1.7, w: -0.18 }, { r: 2.75, w: 0.12 }];

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/** The four plants of a plot, offset from its centre. */
const SPOTS: [number, number][] = [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]];
const SOIL = new THREE.Color(0x6e4a2c), SOIL_RICH = new THREE.Color(0x4a3020);
/** A plot's two ridges: across the plot at the plants' rows, their half-width and the height above the field. */
const RIDGES = [-0.45, 0.45], RIDGE_R = 0.42, RIDGE_H = 0.12;
/** Where the cart for a big order parks, and where it drives in from. */
export const CART_SPOT = { x: 5.4, z: 16.6, rot: -Math.PI / 2 };
const CART_FROM = { x: 5.4, z: MAP + 12 };

/** Which model a crop shows at its growth (the last is ripe). */
export function cropModel(crop: CropId, grow: number): string {
  const list = CROP_MODELS[crop];
  if (grow >= 1) return list[list.length - 1];
  return list[Math.min(CROPS[crop].stages - 1, Math.floor(grow * CROPS[crop].stages))];
}

interface BuildingView { kind: BuildingKind; lv: number; root: THREE.Group; body: THREE.Mesh; sails: THREE.Object3D | null; axis: 'x' | 'y' | 'z'; pop: number }

export class FarmView {
  readonly fx: Fx;
  readonly farmer: Farmer;
  private soil: Instances;
  private crops = new Map<string, Instances>();
  private trees = new Map<TreeId, Instances>();
  private fruit: Instances;
  private treeSpots: Instances;
  private pegs: Instances;
  private decorSpots: Instances;
  private signs: Instances;
  private buildings = new Map<number, BuildingView>();
  private decor = new Map<number, { mesh: THREE.Mesh; pop: number }>();
  private ducks: Duck[] = [];
  private animals = new Map<number, { rig: Rig; x: number; z: number }>();
  private visitors = new Map<number, Rig>();
  private pool: Record<'fox' | 'deer', Rig[]> = { fox: [], deer: [] };
  readonly dog: Rig;
  private donkey: Rig;
  private cart: THREE.Group;
  private cartT = 0;
  private ring: THREE.Mesh;
  private time = 0;
  private donkeyT = 0;
  private smokeT = 0;
  private fruitSpots: Record<TreeId, THREE.Vector3[]>;

  constructor(private parent: THREE.Object3D) {
    this.fx = new Fx(parent);
    // a plot is two tilled ridges sunk into the field (no slab on top of it): a low, rounded
    // mound of soil along each row of plants, half under the ground
    const ridge = new THREE.CylinderGeometry(RIDGE_R, RIDGE_R, 1.84, 10, 1).rotateZ(Math.PI / 2).scale(1, RIDGE_H / RIDGE_R, 1);
    this.soil = new Instances(parent, ridge, new THREE.MeshLambertMaterial({ color: 0xffffff }), PLOTS.length * 2, { colors: true });
    this.soil.mesh.receiveShadow = true;
    const names = new Set(Object.values(CROP_MODELS).flat());
    const cropMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const n of names) {
      const flatOne = n.startsWith('nt:');
      this.crops.set(n, new Instances(parent, partGeometry(n), flatOne ? flat() : cropMat, PLOTS.length * SPOTS.length, { colors: true, shadows: true }));
    }
    for (const k of Object.keys(TREE_MODEL) as TreeId[]) this.trees.set(k, new Instances(parent, partGeometry(TREE_MODEL[k]), flat(), TREE_SLOTS.length, { shadows: true }));
    this.fruitSpots = { apple: fruitSpots('apple'), orange: fruitSpots('orange') };
    this.fruit = new Instances(parent, new THREE.IcosahedronGeometry(0.17, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), TREE_SLOTS.length * 7, { colors: true });
    this.treeSpots = new Instances(parent, treeSpotGeometry(), flat(), TREE_SLOTS.length);
    this.pegs = new Instances(parent, lotPegsGeometry(LOT_HALF - 0.3), flat(), LOTS.length, { shadows: true });
    this.decorSpots = new Instances(parent, decorSpotGeometry(), flat(), DECOR_SLOTS.length);
    this.signs = new Instances(parent, saleSignGeometry(), flat(), LAND_GATES.length, { shadows: true });
    this.farmer = new Farmer(parent);
    this.dog = new Rig(parent, 'dog');
    this.donkey = new Rig(parent, 'donkeyStall');
    this.donkey.root.position.set(DONKEY.x, 0, DONKEY.z);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.85, 1.05, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
    this.ring.position.y = 0.09;
    this.ring.renderOrder = 2;
    parent.add(this.ring);
    for (const kind of ['fox', 'fox', 'deer'] as const) {
      const r = new Rig(parent, kind);
      r.root.visible = false;
      this.pool[kind].push(r);
    }
    // the big order's cart: a flatbed truck with crates
    this.cart = new THREE.Group();
    const cb = new StaticBatch().add('ck:truckflat', 0, 0, 0, 0, 2.3);
    const cm = cb.build(this.cart);
    if (cm) cm.castShadow = true;
    this.cart.visible = false;
    parent.add(this.cart);
  }

  /**
   * A duck's paddle round the pond: its own lane (radius and direction), a slow sway across it, a
   * bob on the water, now and then a dip of its head under, and a faint wake behind it.
   */
  private swim(d: Duck, dt: number): void {
    const lane = DUCK_LANES[d.i % DUCK_LANES.length], t = this.time;
    d.dipT -= dt;
    if (d.dipT <= 0 && d.dip <= 0) { d.dip = 1.6; d.dipT = 7 + Math.random() * 9; }
    const dipping = d.dip > 0;
    if (dipping) d.dip = Math.max(0, d.dip - dt);
    d.a += lane.w * (dipping ? 0.15 : 1) * dt;
    const rad = lane.r + Math.sin(t * 0.31 + d.i * 2.4) * 0.16;
    const x = POND.x + Math.cos(d.a) * rad, z = POND.z + Math.sin(d.a) * rad;
    // heading: along the lane (its tangent), whichever way the duck goes round
    const vx = -Math.sin(d.a) * Math.sign(lane.w), vz = Math.cos(d.a) * Math.sign(lane.w);
    const m = d.mesh;
    m.position.set(x, 0.05 + Math.sin(t * 2.2 + d.i) * 0.02, z);
    m.rotation.y = Math.atan2(vx, vz);
    m.rotation.x = dipping ? Math.sin((1 - d.dip / 1.6) * Math.PI) * 0.95 : 0;
    m.rotation.z = Math.sin(t * 1.7 + d.i) * 0.05;
    if (d.pop < 1) {
      d.pop = Math.min(1, d.pop + dt * 2.2);
      const k = d.pop, el = 1 + Math.sin(k * Math.PI * 2.5) * (1 - k) * 0.35;
      m.scale.setScalar(Math.min(1, k * 1.5) * el * DUCK_SCALE);
    }
    d.wakeT -= dt;
    if (d.wakeT <= 0) { d.wakeT = dipping ? 0.5 : 1.3; this.fx.ring(x - vx * 0.4, 0.06, z - vz * 0.4, 0xe6f6ff, dipping ? 0.7 : 0.55, 1.1); }
  }

  update(dt: number, sim: Sim, target: Target | null): void {
    this.time += dt;
    const t = this.time, s = sim.s;
    // --- plots
    this.soil.begin();
    for (const inst of this.crops.values()) inst.begin();
    for (let i = 0; i < PLOTS.length; i++) {
      if (!sim.plotOpen(i)) continue;
      const pl = s.plots[i], P = PLOTS[i];
      _c.copy(SOIL).lerp(SOIL_RICH, pl.fert ? 1 : 0);
      for (const dz of RIDGES) this.soil.put(_m.compose(_v.set(P.x, 0, P.z + dz), _q.identity(), _s.set(1, 1, 1)), _c);
      if (!pl.crop) continue;
      const ripe = pl.grow >= 1;
      const name = cropModel(pl.crop, pl.grow);
      const inst = this.crops.get(name)!;
      const stages = CROPS[pl.crop].stages;
      const within = ripe ? 1 : (pl.grow * stages) % 1;
      const base = CROP_SCALE[name] * (ripe ? 1 : 0.72 + within * 0.28) * (1 - pl.nibble * 0.55);
      SPOTS.forEach(([dx, dz], k) => {
        const sway = ripe ? Math.sin(t * 2.2 + i + k) * 0.06 : 0;
        _q.setFromEuler(_e.set(sway, (i * 1.7 + k * 2.1) % 6.28, sway * 0.6));
        inst.put(_m.compose(_v.set(P.x + dx, RIDGE_H - 0.02, P.z + dz), _q, _s.set(base, base, base)));
      });
    }
    this.soil.end();
    for (const inst of this.crops.values()) inst.end();

    // --- fruit trees and their empty spots
    for (const inst of this.trees.values()) inst.begin();
    this.fruit.begin();
    this.treeSpots.begin();
    TREE_SLOTS.forEach((ts, i) => {
      if (!sim.owns(ts.parcel)) return;
      const tr = s.trees[i];
      if (!tr.kind) { this.treeSpots.put(_m.compose(_v.set(ts.x, 0, ts.z), _q.identity(), _s.set(1, 1, 1))); return; }
      const sc = TREE_SCALE * (0.3 + 0.7 * Math.min(1, tr.grow));
      const yaw = (i * 2.3) % 6.28;
      _q.setFromEuler(_e.set(0, yaw, 0));
      this.trees.get(tr.kind)!.put(_m.compose(_v.set(ts.x, 0, ts.z), _q, _s.set(sc, sc, sc)));
      if (tr.grow >= 1 && tr.fruit > 0.05) {
        const fs = 0.4 + 0.6 * tr.fruit;
        _c.setHex(FRUIT_COLOR[tr.kind]);
        if (tr.fruit < 1) _c.lerp(new THREE.Color(0x8ac83a), 1 - tr.fruit);
        for (const p of this.fruitSpots[tr.kind]) {
          _v.copy(p).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw).multiplyScalar(TREE_SCALE).add(new THREE.Vector3(ts.x, 0, ts.z));
          if (tr.fruit >= 1) _v.y += Math.sin(t * 3 + p.x * 5) * 0.03;
          this.fruit.put(_m.compose(_v, _q.identity(), _s.set(fs, fs, fs)), _c);
        }
      }
    });
    for (const inst of this.trees.values()) inst.end();
    this.fruit.end();
    this.treeSpots.end();

    // --- empty lots, decor spots and the "for sale" signs
    this.pegs.begin();
    LOTS.forEach((l, i) => { if (sim.owns(l.parcel) && !s.buildings[i]) this.pegs.put(_m.compose(_v.set(l.x, 0, l.z), _q.identity(), _s.set(1, 1, 1))); });
    this.pegs.end();
    this.decorSpots.begin();
    DECOR_SLOTS.forEach((d, i) => { if (sim.owns(d.parcel) && !s.decor[i]) this.decorSpots.put(_m.compose(_v.set(d.x, 0, d.z), _q.identity(), _s.set(1, 1, 1))); });
    this.decorSpots.end();
    this.signs.begin();
    for (const g of LAND_GATES) if (sim.landOpen(g.parcel, g.from)) {
      const bob = 1 + Math.sin(t * 2.5 + g.x) * 0.02;
      this.signs.put(_m.compose(_v.set(g.x, 0, g.z), _q.identity(), _s.set(bob, bob, bob)));
    }
    this.signs.end();

    // --- buildings: added when bought (a pop), sails turn and chimneys puff while they work
    s.buildings.forEach((b, lot) => {
      if (!b) return;
      let v = this.buildings.get(lot);
      if (!v || v.kind !== b.kind) { if (v) v.root.removeFromParent(); v = this.addBuilding(lot, b.kind, b.lv); }
      if (b.lv !== v.lv) { v.lv = b.lv; v.pop = 0; }
      v.pop = Math.min(1, v.pop + dt * 2.2);
      const k = v.pop;
      const el = k >= 1 ? 1 : 1 + Math.sin(k * Math.PI * 2.5) * (1 - k) * 0.25;
      v.root.scale.set(el, k < 1 ? Math.min(1, k * 1.6) * el : 1, el);
      const busy = b.queue.length > 0;
      if (v.sails) v.sails.rotation[v.axis] += dt * (busy ? 2.2 : 0.25);
    });
    this.smokeT -= dt;
    if (this.smokeT <= 0) {
      this.smokeT = 0.35;
      s.buildings.forEach((b, lot) => {
        if (!b || !b.queue.length) return;
        const l = LOTS[lot], top = buildingGeometry(b.kind).boundingBox!.max.y;
        this.fx.puff(l.x + 1.2, top * 0.75, l.z - 0.6, 0xf4f4ee, 1, { speed: 0.2, size: 0.35, up: 1.4, life: 2.2, grow: 2.4 });
      });
    }

    // --- decor
    s.decor.forEach((d, i) => {
      if (!d) return;
      let v = this.decor.get(i);
      if (!v) {
        const mesh = new THREE.Mesh(decorGeometry(d), flat());
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.position.set(DECOR_SLOTS[i].x, 0, DECOR_SLOTS[i].z);
        this.parent.add(mesh);
        v = { mesh, pop: 0 };
        this.decor.set(i, v);
      }
      if (v.pop < 1) {
        v.pop = Math.min(1, v.pop + dt * 2.5);
        const k = v.pop, el = 1 + Math.sin(k * Math.PI * 2.5) * (1 - k) * 0.3;
        v.mesh.scale.set(el, Math.min(1, k * 1.5) * el, el);
      }
    });

    // --- the pond's ducks (added as they are bought)
    while (this.ducks.length < s.ducks) {
      const i = this.ducks.length;
      const mesh = new THREE.Mesh(duckGeometry(i % 2 === 1), flat());
      mesh.castShadow = true;
      mesh.rotation.order = 'YXZ';
      this.parent.add(mesh);
      this.ducks.push({ mesh, i, a: i * 2.1, pop: 0, dip: 0, dipT: 4 + i * 3, wakeT: i * 0.4 });
    }
    for (const dk of this.ducks) this.swim(dk, dt);

    // --- animals and hens (added as they arrive; never removed)
    for (const a of s.animals) {
      const w = sim.walkers.get(a.id);
      if (!w) continue;
      let v = this.animals.get(a.id);
      if (!v) { v = { rig: new Rig(this.parent, a.kind === 'horse' && a.coat ? 'horseWhite' : a.kind), x: w.x, z: w.z }; this.animals.set(a.id, v); }
      const sp = Math.hypot(w.x - v.x, w.z - v.z) / Math.max(dt, 1e-3);
      v.x = w.x; v.z = w.z;
      const food = a.pen < 0 ? s.coopFood : s.penFood[a.pen];
      const busy: AnimalClip | undefined = w.state === 'eat' ? 'Eating' : w.state === 'held' ? 'Idle' : food <= 0 && w.state === 'idle' && v.rig.has('Idle_HeadLow') ? 'Idle_HeadLow' : undefined;
      v.rig.update(dt, w.x, w.z, w.yaw, w.state === 'walk' ? Math.max(0.4, sp) : 0, busy);
    }

    // --- visitors (from the pool)
    const seen = new Set<number>();
    for (const vis of sim.visitors) {
      seen.add(vis.id);
      let rig = this.visitors.get(vis.id);
      if (!rig) {
        rig = this.pool[vis.kind].find((r) => !r.root.visible);
        if (!rig) continue;
        rig.root.visible = true;
        this.visitors.set(vis.id, rig);
      }
      const sp = vis.state === 'flee' ? 7.5 : vis.state === 'nibble' ? 0 : vis.speed;
      rig.update(dt, vis.x, vis.z, vis.yaw, sp, vis.state === 'nibble' ? 'Eating' : undefined);
    }
    for (const [id, rig] of this.visitors) if (!seen.has(id)) { rig.root.visible = false; this.visitors.delete(id); }

    // --- the dog, the donkey at the stall and the farmer
    const d = sim.dog;
    this.dog.update(dt, d.x, d.z, d.yaw, d.speed, undefined);
    this.donkeyT -= dt;
    if (this.donkeyT <= 0) { this.donkeyT = 4 + Math.random() * 4; this.donkey.play(Math.random() < 0.45 ? 'Eating' : Math.random() < 0.5 ? 'Idle_HeadLow' : 'Idle', 0.5); }
    this.donkey.update(dt, DONKEY.x, DONKEY.z, -2.2, 0, this.donkey.clip as AnimalClip);
    const p = sim.player;
    if (p.speed > 0.2 && Math.random() < dt * 6) this.fx.puff(p.x, 0.05, p.z, 0xc9a978, 1, { speed: 0.3, size: 0.09, up: 0.4, life: 0.5 });
    this.farmer.update(dt, p.x, p.z, p.yaw, p.speed);

    // --- the cart: drives in for a big order, waits by the stall, drives off when it is gone
    const want = s.orders.some((o) => o.cart);
    this.cartT = Math.max(0, Math.min(1, this.cartT + (want ? dt : -dt) / 3));
    this.cart.visible = this.cartT > 0;
    if (this.cart.visible) {
      const k = 1 - Math.pow(1 - this.cartT, 3);
      this.cart.position.set(CART_SPOT.x, 0, CART_FROM.z + (CART_SPOT.z - CART_FROM.z) * k);
      this.cart.rotation.y = Math.PI;
      if (this.cartT < 1 && Math.random() < dt * 12) this.fx.puff(this.cart.position.x + 0.4, 0.4, this.cart.position.z + 2.2, 0xd8d0c0, 1, { speed: 0.4, size: 0.12, up: 0.5 });
    }

    // --- the ring under what USE works on
    if (target) {
      this.ring.visible = true;
      const r = target.kind === 'plot' ? 1.05 : target.kind === 'animal' ? 0.9 : target.kind === 'market' ? 1.6 : target.kind === 'lot' ? 2.6 : target.kind === 'land' ? 1.4 : 1.2;
      const pulse = 1 + Math.sin(t * 6) * 0.05;
      const at = target.kind === 'lot' ? { x: target.x, z: target.z + LOT_HALF + 0.9 } : target;
      this.ring.position.set(at.x, 0.1, at.z);
      this.ring.scale.setScalar(r * pulse);
      (this.ring.material as THREE.MeshBasicMaterial).color.setHex(target.ok ? 0x9cff6a : 0xffe1a0);
      (this.ring.material as THREE.MeshBasicMaterial).opacity = target.ok ? 0.85 : 0.45;
    } else this.ring.visible = false;

    this.fx.update(dt);
  }

  private addBuilding(lot: number, kind: BuildingKind, lv: number): BuildingView {
    const l = LOTS[lot];
    const root = new THREE.Group();
    root.position.set(l.x, 0, l.z);
    const body = new THREE.Mesh(buildingGeometry(kind), flat());
    body.castShadow = body.receiveShadow = true;
    root.add(body);
    let sails: THREE.Object3D | null = null, axis: 'x' | 'y' | 'z' = 'z';
    if (hasSails(kind)) {
      const name = BUILDINGS[kind].model;
      const pv = bladesPivot(name);
      const sc = buildingScale(kind);
      const holder = new THREE.Group();
      holder.scale.setScalar(sc);
      const bl = new THREE.Mesh(partGeometry(`fb:${name}/blades`), flat());
      bl.castShadow = true;
      bl.position.copy(pv.pos);
      holder.add(bl);
      root.add(holder);
      sails = bl;
      axis = pv.axis;
    }
    this.parent.add(root);
    const v: BuildingView = { kind, lv, root, body, sails, axis, pop: 0 };
    this.buildings.set(lot, v);
    this.fx.puff(l.x, 0.4, l.z, 0xd8c8a0, 26, { speed: 3, size: 0.3, up: 1.2, life: 1.2 });
    return v;
  }

  /** Shows the farm as saved at once (no pop-ins): after a load. */
  settle(sim: Sim): void {
    this.update(0.001, sim, null);
    for (const v of this.buildings.values()) { v.pop = 1; v.root.scale.set(1, 1, 1); }
    for (const v of this.decor.values()) { v.pop = 1; v.mesh.scale.set(1, 1, 1); }
    this.cartT = sim.s.orders.some((o) => o.cart) ? 1 : 0;
    this.fx.update(10);
  }

  /** Where a building's bubble floats. */
  buildingTop(lot: number): number {
    const b = this.buildings.get(lot);
    return b ? buildingGeometry(b.kind).boundingBox!.max.y + 1.2 : 3;
  }

  animalRig(id: number): Rig | undefined { return this.animals.get(id)?.rig; }
  visitorRig(id: number): Rig | undefined { return this.visitors.get(id); }

  /** The market's spot, for effects. */
  get market(): { x: number; z: number } { return MARKET; }
}

