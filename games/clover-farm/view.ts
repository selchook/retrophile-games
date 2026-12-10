// Clover Farm: the moving parts of the farm in 3D, drawn from the simulation's state every frame:
// the plots' soil and crops (instanced: one draw call per crop model), the animals, the visitors
// (a small pool, never freed mid-round), the dog, the donkey at the stall, the farmer, the ring under
// what USE would work on, the sprinklers and the effects.
import { THREE } from '@core/three';
import { CROPS, type CropId } from './defs';
import { Rig, Farmer, CROP_MODELS, CROP_SCALE, partGeometry, matte, type AnimalClip } from './kit';
import { Fx, Instances } from './fx3d';
import { DONKEY, PLOTS, type P2 } from './layout';
import type { Sim, Target } from './sim';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

/** The four plants of a plot, offset from its centre. */
const SPOTS: [number, number][] = [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]];
const WILT = new THREE.Color(0.55, 0.4, 0.22);
const SOIL_DRY = new THREE.Color(0xa07a50), SOIL_WET = new THREE.Color(0x5a3a22);

/** Which model a crop shows at its growth (the last is ripe). */
export function cropModel(crop: CropId, grow: number, ripe: boolean): string {
  const list = CROP_MODELS[crop];
  if (ripe) return list[list.length - 1];
  return list[Math.min(CROPS[crop].stages - 1, Math.floor(grow * CROPS[crop].stages))];
}

export class FarmView {
  readonly fx: Fx;
  readonly farmer: Farmer;
  private soil: Instances;
  private crops = new Map<string, Instances>();
  private animals = new Map<number, { rig: Rig; x: number; z: number }>();
  private visitors = new Map<number, Rig>();
  private pool: Record<'fox' | 'deer', Rig[]> = { fox: [], deer: [] };
  readonly dog: Rig;
  private donkey: Rig;
  private ring: THREE.Mesh;
  private sprinklers: THREE.Group[] = [];
  private time = 0;
  private donkeyT = 0;
  /** The farmer's last position (for the walk speed and dust). */
  private last = { x: 0, z: 0 };

  constructor(private parent: THREE.Object3D) {
    this.fx = new Fx(parent);
    const soilGeo = new THREE.BoxGeometry(1.86, 0.14, 1.86);
    this.soil = new Instances(parent, soilGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), PLOTS.length, { colors: true });
    this.soil.mesh.receiveShadow = true;
    const names = new Set(Object.values(CROP_MODELS).flat());
    const cropMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (const n of names) {
      const flatOne = n.startsWith('nt:');
      const inst = new Instances(parent, partGeometry(n), flatOne ? new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }) : cropMat, PLOTS.length * SPOTS.length, { colors: true, shadows: true });
      this.crops.set(n, inst);
    }
    this.farmer = new Farmer(parent);
    this.dog = new Rig(parent, 'dog');
    this.donkey = new Rig(parent, 'donkey');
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
  }

  /** Where a plot's plants stand (world), for effects. */
  plotPoint(i: number): THREE.Vector3 { return new THREE.Vector3(PLOTS[i].x, 0.4, PLOTS[i].z); }

  update(dt: number, sim: Sim, target: Target | null): void {
    this.time += dt;
    const t = this.time;
    // --- plots
    this.soil.begin();
    for (const inst of this.crops.values()) inst.begin();
    for (const pl of sim.plots) {
      if (pl.state === 'locked') continue;
      _c.copy(SOIL_DRY).lerp(SOIL_WET, pl.state === 'empty' ? 0 : Math.min(1, pl.water * 1.4));
      this.soil.put(_m.compose(_v.set(pl.x, 0.05, pl.z), _q.identity(), _s.set(1, 1, 1)), _c);
      if (!pl.crop) continue;
      const ripe = pl.state === 'ripe';
      const name = cropModel(pl.crop, pl.grow, ripe || (pl.state === 'wilted' && pl.grow >= 1));
      const inst = this.crops.get(name)!;
      const stages = CROPS[pl.crop].stages;
      const within = ripe ? 1 : (pl.grow * stages) % 1;
      const base = CROP_SCALE[name] * (ripe ? 1 : 0.72 + within * 0.28) * (1 - pl.nibble * 0.55);
      const wilt = pl.state === 'wilted';
      SPOTS.forEach(([dx, dz], k) => {
        // ripe crops sway a little in the breeze; wilted ones droop
        const sway = ripe ? Math.sin(t * 2.2 + pl.i + k) * 0.06 : 0;
        _q.setFromEuler(_e.set(wilt ? 0.35 : sway, (pl.i * 1.7 + k * 2.1) % 6.28, wilt ? 0.2 : sway * 0.6));
        const sy = wilt ? base * 0.7 : base;
        inst.put(_m.compose(_v.set(pl.x + dx, 0.11, pl.z + dz), _q, _s.set(base, sy, base)), wilt ? WILT : undefined);
      });
    }
    this.soil.end();
    for (const inst of this.crops.values()) inst.end();

    // --- animals (added as they arrive; never removed)
    for (const a of sim.animals) {
      let v = this.animals.get(a.id);
      if (!v) { v = { rig: new Rig(this.parent, a.kind), x: a.x, z: a.z }; this.animals.set(a.id, v); }
      const sp = Math.hypot(a.x - v.x, a.z - v.z) / Math.max(dt, 1e-3);
      v.x = a.x; v.z = a.z;
      const busy: AnimalClip | undefined = a.state === 'eat' ? 'Eating' : a.state === 'held' ? 'Idle' : a.mood === 0 && a.state === 'idle' ? 'Idle_HeadLow' : undefined;
      v.rig.update(dt, a.x, a.z, a.yaw, a.state === 'walk' ? Math.max(0.5, sp) : 0, busy);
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

    // --- the dog, the donkey and the farmer
    const d = sim.dog;
    this.dog.update(dt, d.x, d.z, d.yaw, d.speed, undefined);
    this.donkeyT -= dt;
    if (this.donkeyT <= 0) { this.donkeyT = 4 + Math.random() * 4; this.donkey.play(Math.random() < 0.45 ? 'Eating' : Math.random() < 0.5 ? 'Idle_HeadLow' : 'Idle', 0.5); }
    this.donkey.update(dt, DONKEY.x, DONKEY.z, -2.2, 0, this.donkey.clip as AnimalClip);
    const p = sim.player;
    const speed = p.speed;
    if (speed > 0.2 && Math.random() < dt * 6) this.fx.puff(p.x, 0.05, p.z, 0xc9a978, 1, { speed: 0.3, size: 0.09, up: 0.4, life: 0.5 });
    this.farmer.can.visible = !sim.hay;
    this.farmer.bale.visible = sim.hay;
    this.farmer.update(dt, p.x, p.z, p.yaw, speed, sim.hay);
    this.last = { x: p.x, z: p.z };

    // --- the ring under what USE works on
    if (target) {
      this.ring.visible = true;
      const r = target.kind === 'plot' ? 1.05 : target.kind === 'animal' ? 0.9 : target.kind === 'market' ? 1.6 : 1.2;
      const pulse = 1 + Math.sin(t * 6) * 0.05;
      this.ring.position.set(target.x, 0.1, target.z);
      this.ring.scale.setScalar(r * pulse);
      (this.ring.material as THREE.MeshBasicMaterial).color.setHex(target.ok ? 0x9cff6a : 0xffe1a0);
      (this.ring.material as THREE.MeshBasicMaterial).opacity = target.ok ? 0.85 : 0.45;
    } else this.ring.visible = false;

    // --- sprinklers: one per six plots bought
    while (this.sprinklers.length < sim.levels.sprinkler) this.addSprinkler(this.sprinklers.length);
    for (const s of this.sprinklers) s.children[1].rotation.y += dt * 3;

    this.fx.update(dt);
  }

  /** A sprinkler post in the middle of its block of six plots. */
  private addSprinkler(k: number): void {
    const block = PLOTS.slice(k * 6, k * 6 + 6);
    const c = block.reduce((a, p) => ({ x: a.x + p.x / block.length, z: a.z + p.z / block.length }), { x: 0, z: 0 });
    // between the two rows of the block
    const g = new THREE.Group();
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.9, 6), matte(0x8a8f98));
    post.position.y = 0.45;
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.12, 8), matte(0x3a7ad0));
    head.position.y = 0.95;
    post.castShadow = head.castShadow = true;
    g.add(post, head);
    g.position.set(c.x + 1.25, 0, c.z);
    this.parent.add(g);
    this.sprinklers.push(g);
    this.fx.puff(g.position.x, 1, g.position.z, 0x9fdcff, 8, { speed: 1.2, size: 0.06, up: 1.2 });
  }

  /** A spray of water over the sprinklers' plots. */
  sprinkle(plots: number[]): void {
    for (const i of plots) this.water(PLOTS[i]);
  }

  /** Droplets over a plot. */
  water(p: P2): void {
    this.fx.spark(p.x, 1.0, p.z, 0x7fd0ff, 14, 1.4, 1.2);
    this.fx.ring(p.x, 0.14, p.z, 0x7fd0ff, 1.1, 0.5);
  }

  /** A visitor's rig by sim id (for its bolt). */
  visitorRig(id: number): Rig | undefined { return this.visitors.get(id); }
  animalRig(id: number): Rig | undefined { return this.animals.get(id)?.rig; }
}
