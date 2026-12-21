// Skate Street: the street around the skate pieces, recycled as the rider rolls on. Ground tiles
// (the road painted per district, raised sidewalks with curbs, what lies beyond: paving, grass, the
// sea of the boardwalk), the buildings of each district along both sides with their fronts to the
// street, lamps, trees and planters on the sidewalks, the people watching (Mini Characters who
// cheer a big trick) and the finish arch. The district's sky, fog and light blend in as the street
// moves from one district to the next (endless) or are set once (a course).
import Phaser from 'phaser';
import { THREE, model, modelClips } from '@core/three';
import { DISTRICTS, K, type DistrictId } from './defs';
import { PEOPLE, type Pieces } from './kit';
import { freeSkeletons } from './rider';

/** Scale of the city kits next to the skaters (a building several storeys high). */
const CITY_S = 7;
const ROAD_W = 7.4;
const WALK_W = 3.2;
const CURB_H = 0.16;
const TILE_L = 24;
const AHEAD = 150;
const BEHIND = 24;

interface Item { obj: THREE.Object3D; z0: number; z1: number }
interface Person { obj: THREE.Object3D; mixer: THREE.AnimationMixer; idle: THREE.AnimationAction | null; cheer: THREE.AnimationAction | null; d: number; side: number; cheerT: number }

/** Buildings and sidewalk things per district (city kit keys). */
const DRESS: Record<DistrictId, { left: string[]; right: string[]; walk: string[]; sea?: boolean }> = {
  plaza: { left: ['com-a', 'com-c', 'com-e', 'com-g', 'com-h', 'com-k', 'com-sky'], right: ['com-a', 'com-e', 'com-g', 'com-h', 'com-k', 'com-c'], walk: ['lamp', 'tree', 'planter', 'parasol', 'tree'] },
  boardwalk: { left: ['com-a', 'com-c', 'sub-b', 'com-e', 'sub-f'], right: [], walk: ['lamp', 'palm', 'palm', 'parasol'], sea: true },
  schoolyard: { left: ['sub-a', 'sub-b', 'sub-d', 'sub-f'], right: ['sub-a', 'sub-d', 'sub-b', 'sub-f'], walk: ['sub-tree', 'tree-cone', 'lamp', 'bush', 'sub-tree'] },
  yard: { left: ['ind-a', 'ind-g', 'ind-h', 'ind-s'], right: ['ind-a', 'ind-s', 'ind-g', 'ind-h'], walk: ['lamp', 'tank', 'cone', 'chimney'] },
  night: { left: ['com-g', 'com-k', 'com-sky', 'com-h', 'com-a'], right: ['com-sky', 'com-h', 'com-k', 'com-g'], walk: ['lamp', 'lamp', 'tree', 'planter'] },
};

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat = true): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function speckle(g: CanvasRenderingContext2D, w: number, h: number, n: number, a: number, seed: number, light = false): void {
  let r = seed;
  const rnd = () => { r = (r * 16807) % 2147483647; return r / 2147483647; };
  for (let i = 0; i < n; i++) {
    g.fillStyle = light ? `rgba(255,255,255,${a * rnd()})` : `rgba(0,0,0,${a * rnd()})`;
    const s = 1 + rnd() * 2.5;
    g.fillRect(rnd() * w, rnd() * h, s, s);
  }
}

/** The road, 7.4 m wide (u 0..1 across), one repeat per 8 m along. */
function roadTexture(kind: string): THREE.CanvasTexture {
  return canvas(256, 256, (g) => {
    const W = 256, H = 256;
    const lane = (k: number) => (W * (0.4 + 2.2 * k)) / ROAD_W;
    switch (kind) {
      case 'paving': {
        g.fillStyle = '#b9b2a8'; g.fillRect(0, 0, W, H);
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
          g.fillStyle = ['#c4bdb2', '#b3aca1', '#bfb7ab', '#aea79c'][(x * 3 + y * 5) % 4];
          g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
        }
        speckle(g, W, H, 900, 0.1, 5);
        break;
      }
      case 'planks': {
        for (let i = 0; i < 16; i++) {
          g.fillStyle = ['#c98d58', '#bf8350', '#d49863', '#b97c4b'][i % 4];
          g.fillRect(0, i * 16, W, 16);
          g.fillStyle = 'rgba(70,35,15,0.45)'; g.fillRect(0, i * 16, W, 2);
          g.fillStyle = 'rgba(70,35,15,0.3)'; g.fillRect((i * 83) % W, i * 16, 2, 16); g.fillRect((i * 83 + 128) % W, i * 16, 2, 16);
        }
        speckle(g, W, H, 700, 0.08, 9);
        break;
      }
      case 'court': {
        g.fillStyle = '#4f9a6a'; g.fillRect(0, 0, W, H);
        speckle(g, W, H, 1500, 0.09, 4);
        g.fillStyle = '#d9693f'; g.fillRect(lane(1) - 30, 0, 60, H);
        g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4;
        g.beginPath(); g.arc(W / 2, H / 2, 46, 0, Math.PI * 2); g.stroke();
        g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.stroke();
        break;
      }
      case 'concrete': {
        g.fillStyle = '#a7a8ab'; g.fillRect(0, 0, W, H);
        speckle(g, W, H, 2200, 0.13, 3); speckle(g, W, H, 800, 0.12, 8, true);
        g.strokeStyle = 'rgba(60,60,70,0.4)'; g.lineWidth = 2; g.strokeRect(0, 0, W, H / 2); g.strokeRect(0, H / 2, W, H / 2);
        // oil stains
        g.fillStyle = 'rgba(40,40,50,0.18)'; g.beginPath(); g.ellipse(70, 180, 30, 18, 0.4, 0, Math.PI * 2); g.fill();
        break;
      }
      default: {
        g.fillStyle = '#34323e'; g.fillRect(0, 0, W, H);
        speckle(g, W, H, 2600, 0.2, 2); speckle(g, W, H, 900, 0.08, 6, true);
        break;
      }
    }
    // lane lines between the three lanes (dashed), edge lines
    const line = kind === 'court' ? '#ffffff' : kind === 'asphalt' ? '#f4e9b8' : kind === 'planks' ? '#fff3d8' : '#f2f0ea';
    g.fillStyle = line;
    for (const k of [1, 2]) {
      const x = (lane(k - 1) + lane(k)) / 2;
      g.globalAlpha = kind === 'planks' ? 0.55 : 0.8;
      g.fillRect(x - 3, 20, 6, 88); g.fillRect(x - 3, 148, 6, 88);
    }
    g.globalAlpha = 1;
    if (kind === 'concrete') {
      // hazard stripes along both edges
      for (const x0 of [0, W - 10]) for (let y = 0; y < H; y += 32) { g.fillStyle = '#f2c230'; g.fillRect(x0, y, 10, 16); g.fillStyle = '#2b2b30'; g.fillRect(x0, y + 16, 10, 16); }
    } else { g.fillStyle = line; g.globalAlpha = 0.7; g.fillRect(3, 0, 5, H); g.fillRect(W - 8, 0, 5, H); g.globalAlpha = 1; }
  });
}

function walkTexture(kind: string): THREE.CanvasTexture {
  return canvas(128, 128, (g) => {
    g.fillStyle = kind === 'night' ? '#5c5872' : kind === 'boardwalk' ? '#d6b48a' : '#cfcac2';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(60,55,70,0.35)'; g.lineWidth = 2;
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * 32); g.lineTo(128, i * 32); g.stroke(); }
    g.beginPath(); g.moveTo(64, 0); g.lineTo(64, 128); g.stroke();
    speckle(g, 128, 128, 500, 0.12, 11);
  });
}

function outerTexture(kind: string): THREE.CanvasTexture {
  return canvas(128, 128, (g) => {
    const base: Record<string, string> = { plaza: '#c7c0b4', boardwalk: '#e8cf9e', schoolyard: '#6fbf5c', yard: '#8f8a80', night: '#3a3650' };
    g.fillStyle = base[kind] ?? '#999'; g.fillRect(0, 0, 128, 128);
    speckle(g, 128, 128, 1600, kind === 'schoolyard' ? 0.18 : 0.12, 13);
    if (kind === 'schoolyard') speckle(g, 128, 128, 700, 0.1, 17, true);
  });
}

function seaTexture(): THREE.CanvasTexture {
  return canvas(128, 128, (g) => {
    const gr = g.createLinearGradient(0, 0, 128, 0);
    gr.addColorStop(0, '#3f9fd8'); gr.addColorStop(1, '#2a6fb8');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 2;
    for (let i = 0; i < 9; i++) { const y = (i * 37) % 128, x = (i * 53) % 128; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 8, y - 4, x + 16, y); g.stroke(); }
  });
}

/** The checkered banner of the finish arch. */
function finishTexture(): THREE.CanvasTexture {
  return canvas(256, 64, (g) => {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? '#1c1a24' : '#ffffff'; g.fillRect(x * 16, y * 16, 16, 16); }
  }, false);
}

interface Mats { road: THREE.MeshLambertMaterial; walk: THREE.MeshLambertMaterial; outer: THREE.MeshLambertMaterial; sea: THREE.MeshLambertMaterial | null }

export class Street {
  readonly group = new THREE.Group();
  private mats = new Map<DistrictId, Mats>();
  private curb: THREE.MeshLambertMaterial;
  private tiles: { g: THREE.Group; i: number; road: THREE.Mesh; walks: THREE.Mesh[]; outer: THREE.Mesh[] }[] = [];
  private sides: Item[][] = [[], []];
  private walks: Item[][] = [[], []];
  private people: Person[] = [];
  private finish: THREE.Group | null = null;
  private glowMat: THREE.SpriteMaterial;
  private seed = 7;
  private district: DistrictId;
  private hemi: THREE.HemisphereLight | null = null;
  private blend = 1;
  private from = { sky: new THREE.Color(), fog: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color(), sun: new THREE.Color(), amb: 1, sunI: 1, near: 40, far: 120 };

  constructor(
    private scene: Phaser.Scene,
    private world: { scene: THREE.Scene; sun: THREE.DirectionalLight | null },
    private pieces: Pieces,
    private districtAt: (d: number) => DistrictId,
    private finishAt: number,
  ) {
    this.world.scene.add(this.group);
    this.curb = new THREE.MeshLambertMaterial({ color: 0xd8d4cc });
    const glow = (() => {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const g = cv.getContext('2d')!;
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(255,240,200,1)'); r.addColorStop(0.35, 'rgba(255,220,150,0.55)'); r.addColorStop(1, 'rgba(255,200,120,0)');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    this.glowMat = new THREE.SpriteMaterial({ map: glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
    this.hemi = (this.world.scene.children.find((o) => (o as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight) ?? null;
    this.district = districtAt(0);
    this.applyDistrict(this.district, true);
    for (let i = 0; i < Math.ceil((AHEAD + BEHIND) / TILE_L) + 1; i++) this.makeTile(i - 1);
    if (Number.isFinite(finishAt)) this.makeFinish(finishAt);
  }

  private rnd(): number { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  private pick<T>(a: T[]): T { return a[Math.floor(this.rnd() * a.length)]; }

  private matsOf(id: DistrictId): Mats {
    let m = this.mats.get(id);
    if (m) return m;
    const D = DISTRICTS[id];
    const road = new THREE.MeshLambertMaterial({ map: roadTexture(D.ground) });
    const walk = new THREE.MeshLambertMaterial({ map: walkTexture(id) });
    const outer = new THREE.MeshLambertMaterial({ map: outerTexture(id) });
    const sea = DRESS[id].sea ? new THREE.MeshLambertMaterial({ map: seaTexture() }) : null;
    m = { road, walk, outer, sea };
    this.mats.set(id, m);
    return m;
  }

  // ---------------------------------------------------------------- the ground

  private makeTile(i: number): void {
    const g = new THREE.Group();
    const roadGeo = new THREE.PlaneGeometry(ROAD_W, TILE_L);
    const uv = roadGeo.attributes.uv as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setY(k, uv.getY(k) * (TILE_L / 8));
    const road = new THREE.Mesh(roadGeo, this.matsOf(this.district).road);
    road.rotation.x = -Math.PI / 2;
    road.receiveShadow = true;
    g.add(road);
    const walks: THREE.Mesh[] = [], outer: THREE.Mesh[] = [];
    for (const side of [-1, 1]) {
      const wg = new THREE.BoxGeometry(WALK_W, CURB_H, TILE_L);
      const wu = wg.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < wu.count; k++) { wu.setX(k, wu.getX(k) * (WALK_W / 3)); wu.setY(k, wu.getY(k) * (TILE_L / 3)); }
      const w = new THREE.Mesh(wg, [this.curb, this.curb, this.matsOf(this.district).walk, this.curb, this.curb, this.curb]);
      w.position.set(side * (ROAD_W / 2 + WALK_W / 2), CURB_H / 2, 0);
      w.receiveShadow = true;
      g.add(w);
      walks.push(w);
      const og = new THREE.PlaneGeometry(60, TILE_L);
      const ou = og.attributes.uv as THREE.BufferAttribute;
      for (let k = 0; k < ou.count; k++) { ou.setX(k, ou.getX(k) * 12); ou.setY(k, ou.getY(k) * (TILE_L / 5)); }
      const o = new THREE.Mesh(og, this.matsOf(this.district).outer);
      o.rotation.x = -Math.PI / 2;
      o.position.set(side * (ROAD_W / 2 + WALK_W + 30), -0.02, 0);
      o.receiveShadow = true;
      g.add(o);
      outer.push(o);
    }
    this.group.add(g);
    const t = { g, i: -1, road, walks, outer };
    this.tiles.push(t);
    this.placeTile(t, i);
  }

  private placeTile(t: { g: THREE.Group; i: number; road: THREE.Mesh; walks: THREE.Mesh[]; outer: THREE.Mesh[] }, i: number): void {
    t.i = i;
    const d = i * TILE_L + TILE_L / 2;
    t.g.position.set(0, 0, -d);
    const id = this.districtAt(d);
    const m = this.matsOf(id);
    t.road.material = m.road;
    for (const w of t.walks) (w.material as THREE.Material[])[2] = m.walk;
    t.outer[0].material = m.outer;
    t.outer[1].material = m.sea ?? m.outer;
    t.outer[1].position.y = m.sea ? -0.35 : -0.02;
  }

  // ---------------------------------------------------------------- per frame

  update(dt: number, riderD: number): void {
    // ground tiles
    const first = Math.floor((riderD - BEHIND) / TILE_L);
    for (const t of this.tiles) if (t.i < first) this.placeTile(t, t.i + this.tiles.length);
    // the sides
    for (const side of [0, 1]) {
      this.fill(this.sides[side], side, riderD, 'building');
      this.fill(this.walks[side], side, riderD, 'walk');
    }
    this.updatePeople(dt, riderD);
    // district lighting
    const id = this.districtAt(riderD + 30);
    if (id !== this.district) { this.district = id; this.applyDistrict(id, false); }
    if (this.blend < 1) { this.blend = Math.min(1, this.blend + dt / 2.5); this.lerpLight(); }
  }

  private fill(list: Item[], side: number, riderD: number, kind: 'building' | 'walk'): void {
    while (list.length && list[0].z1 < riderD - BEHIND) { const it = list.shift()!; this.group.remove(it.obj); }
    let at = list.length ? list[list.length - 1].z1 : riderD - BEHIND;
    let guard = 0;
    while (at < riderD + AHEAD && guard++ < 20) {
      const it = kind === 'building' ? this.building(side, at) : this.walkThing(side, at);
      list.push(it);
      at = it.z1;
    }
  }

  private building(side: number, at: number): Item {
    const id = this.districtAt(at + 10);
    const D = DRESS[id];
    const sgn = side === 0 ? -1 : 1;
    const keys = sgn < 0 ? D.left : D.right;
    if (!keys.length) {
      // the boardwalk's sea side: a railing along the sidewalk's edge
      const g = new THREE.Group();
      for (let k = 0; k < 4; k++) {
        const f = this.pieces.get('fence', { shadows: false });
        f.position.set(0, CURB_H, -(k + 0.5) * K);
        f.rotation.y = Math.PI / 2;
        g.add(f);
      }
      g.position.set(sgn * (ROAD_W / 2 + WALK_W - 0.2), 0, -at);
      this.group.add(g);
      return { obj: g, z0: at, z1: at + 4 * K };
    }
    const key = 'city:' + this.pick(keys);
    const g = this.pieces.get(key, { scale: CITY_S / K, shadows: false });
    const size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
    const wide = size.x, deep = size.z;
    g.rotation.y = sgn < 0 ? Math.PI / 2 : -Math.PI / 2;
    const gap = 1 + this.rnd() * 3;
    g.position.set(sgn * (ROAD_W / 2 + WALK_W + 1.2 + deep / 2), 0, -(at + gap + wide / 2));
    const w = new THREE.Group();
    w.add(g);
    if (id === 'night') this.addWindowsGlow(w, g, sgn, wide, size.y);
    this.group.add(w);
    return { obj: w, z0: at, z1: at + gap + wide };
  }

  /** Night: a few warm lit windows on a building's street side (additive sprites). */
  private addWindowsGlow(w: THREE.Group, b: THREE.Object3D, sgn: number, wide: number, high: number): void {
    const n = 2 + Math.floor(this.rnd() * 3);
    for (let k = 0; k < n; k++) {
      const s = new THREE.Sprite(this.glowMat);
      s.scale.set(2.2, 2.2, 1);
      s.position.set(b.position.x - sgn * 3.2, high * (0.3 + this.rnd() * 0.5), b.position.z + (this.rnd() - 0.5) * wide * 0.7);
      w.add(s);
    }
  }

  private walkThing(side: number, at: number): Item {
    const id = this.districtAt(at + 5);
    const D = DRESS[id];
    const sgn = side === 0 ? -1 : 1;
    const key = this.pick(D.walk);
    const scale = key === 'palm' || key === 'tree' || key === 'tree-cone' || key === 'bush' ? 2.6 : CITY_S;
    const g = this.pieces.get('city:' + key, { scale: scale / K, shadows: key !== 'cone' });
    const x = sgn * (ROAD_W / 2 + (key === 'lamp' ? 0.45 : 1.6 + this.rnd() * 0.8));
    const z = at + 6 + this.rnd() * 6;
    g.position.set(x, CURB_H, -z);
    if (key === 'lamp') {
      g.rotation.y = sgn < 0 ? -Math.PI / 2 : Math.PI / 2;
      if (id === 'night' || id === 'boardwalk') {
        const s = new THREE.Sprite(this.glowMat);
        s.scale.set(3.4, 3.4, 1);
        s.position.set(-sgn * 1.2, 4.6, 0);
        g.add(s);
        s.scale.divideScalar(g.scale.x);
        s.position.divideScalar(g.scale.x);
      }
    } else g.rotation.y = this.rnd() * Math.PI * 2;
    this.group.add(g);
    // a person watching next to it, now and then
    if (this.people.length < 7 && this.rnd() < 0.55) this.addPerson(sgn, z + 2.5);
    return { obj: g, z0: at, z1: z + 2 };
  }

  // ---------------------------------------------------------------- people

  private addPerson(sgn: number, d: number): void {
    const key = this.pick(PEOPLE);
    const obj = model(key, { shadows: false });
    obj.scale.setScalar(K);
    obj.position.set(sgn * (ROAD_W / 2 + 1.0 + this.rnd() * 1.4), CURB_H, -d);
    obj.rotation.y = sgn < 0 ? Math.PI / 2 - 0.3 : -Math.PI / 2 + 0.3;
    const mixer = new THREE.AnimationMixer(obj);
    const all = modelClips(key);
    const idleClip = all.find((c) => c.name === 'idle');
    const cheerClip = all.find((c) => c.name === 'emote-yes');
    const idle = idleClip ? mixer.clipAction(idleClip) : null;
    const cheer = cheerClip ? mixer.clipAction(cheerClip) : null;
    idle?.play();
    mixer.update(this.rnd() * 3);
    this.group.add(obj);
    this.people.push({ obj, mixer, idle, cheer, d, side: sgn, cheerT: 0 });
  }

  private updatePeople(dt: number, riderD: number): void {
    for (let i = this.people.length - 1; i >= 0; i--) {
      const p = this.people[i];
      if (p.d < riderD - BEHIND) { this.group.remove(p.obj); p.mixer.stopAllAction(); freeSkeletons(p.obj); this.people.splice(i, 1); continue; }
      if (p.cheerT > 0) {
        p.cheerT -= dt;
        if (p.cheerT <= 0 && p.cheer && p.idle) { p.idle.reset().play(); p.idle.crossFadeFrom(p.cheer, 0.3, false); }
      }
      if (Math.abs(p.d - riderD) < 90) p.mixer.update(dt);
    }
  }

  /** The people near the rider cheer (a big trick, a finish). */
  cheer(riderD: number, range = 40): number {
    let n = 0;
    for (const p of this.people) {
      if (p.d < riderD - 8 || p.d > riderD + range || !p.cheer || !p.idle) continue;
      if (p.cheerT > 0) continue;
      p.cheer.reset().setLoop(THREE.LoopRepeat, 2).play();
      p.cheer.crossFadeFrom(p.idle, 0.15, false);
      p.cheerT = 1.6;
      n++;
    }
    return n;
  }

  /** A new course on the same street: the sides, the people and the finish arch start over. */
  reset(districtAt: (d: number) => DistrictId, finishAt: number): void {
    this.districtAt = districtAt;
    this.finishAt = finishAt;
    for (const list of [...this.sides, ...this.walks]) { for (const it of list) this.group.remove(it.obj); list.length = 0; }
    for (const p of this.people) { this.group.remove(p.obj); p.mixer.stopAllAction(); freeSkeletons(p.obj); }
    this.people = [];
    if (this.finish) {
      this.group.remove(this.finish);
      this.finish.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        m.geometry.dispose();
        const mat = m.material as THREE.MeshBasicMaterial;
        mat.map?.dispose();
        mat.dispose();
      });
      this.finish = null;
    }
    this.seed = 7;
    this.district = districtAt(0);
    this.applyDistrict(this.district, true);
    this.tiles.forEach((t, k) => this.placeTile(t, k - 1));
    if (Number.isFinite(finishAt)) this.makeFinish(finishAt);
  }

  // ---------------------------------------------------------------- the finish arch

  private makeFinish(d: number): void {
    const g = new THREE.Group();
    const postMat = new THREE.MeshLambertMaterial({ color: 0xffd21f });
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 4.2, 0.35), postMat);
      post.position.set(s * (ROAD_W / 2 + 0.3), 2.1, 0);
      post.castShadow = true;
      g.add(post);
    }
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W + 1, 1.2), new THREE.MeshBasicMaterial({ map: finishTexture(), side: THREE.DoubleSide, fog: true }));
    banner.position.set(0, 3.8, 0);
    g.add(banner);
    // the line on the street
    const line = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 0.8), new THREE.MeshBasicMaterial({ map: finishTexture(), fog: true }));
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.02;
    g.add(line);
    g.position.z = -d;
    this.group.add(g);
    this.finish = g;
  }

  // ---------------------------------------------------------------- sky and light

  private applyDistrict(id: DistrictId, now: boolean): void {
    const D = DISTRICTS[id];
    const sc = this.world.scene;
    const fog = sc.fog as THREE.Fog | null;
    if (now || !fog) {
      (sc.background as THREE.Color | null)?.setHex(D.sky);
      if (fog) { fog.color.setHex(D.fog); fog.near = D.fogNear; fog.far = D.fogFar; }
      if (this.hemi) { this.hemi.color.setHex(D.hemiSky); this.hemi.groundColor.setHex(D.hemiGround); this.hemi.intensity = D.ambient; }
      if (this.world.sun) { this.world.sun.color.setHex(D.sun); this.world.sun.intensity = D.sunI; }
      this.blend = 1;
      return;
    }
    this.from.sky.copy(sc.background as THREE.Color);
    this.from.fog.copy(fog.color);
    this.from.near = fog.near; this.from.far = fog.far;
    if (this.hemi) { this.from.hs.copy(this.hemi.color); this.from.hg.copy(this.hemi.groundColor); this.from.amb = this.hemi.intensity; }
    if (this.world.sun) { this.from.sun.copy(this.world.sun.color); this.from.sunI = this.world.sun.intensity; }
    this.blend = 0;
  }

  private lerpLight(): void {
    const D = DISTRICTS[this.district], k = this.blend, sc = this.world.scene;
    const c = new THREE.Color();
    (sc.background as THREE.Color).copy(this.from.sky).lerp(c.setHex(D.sky), k);
    const fog = sc.fog as THREE.Fog;
    fog.color.copy(this.from.fog).lerp(c.setHex(D.fog), k);
    fog.near = this.from.near + (D.fogNear - this.from.near) * k;
    fog.far = this.from.far + (D.fogFar - this.from.far) * k;
    if (this.hemi) {
      this.hemi.color.copy(this.from.hs).lerp(c.setHex(D.hemiSky), k);
      this.hemi.groundColor.copy(this.from.hg).lerp(c.setHex(D.hemiGround), k);
      this.hemi.intensity = this.from.amb + (D.ambient - this.from.amb) * k;
    }
    if (this.world.sun) {
      this.world.sun.color.copy(this.from.sun).lerp(c.setHex(D.sun), k);
      this.world.sun.intensity = this.from.sunI + (D.sunI - this.from.sunI) * k;
    }
  }

  get current(): DistrictId { return this.district; }

  /** Frees the street's own materials and textures (also the ones not in the scene right now). */
  dispose(): void {
    for (const m of this.mats.values()) for (const x of [m.road, m.walk, m.outer, m.sea]) { if (!x) continue; x.map?.dispose(); x.dispose(); }
    this.mats.clear();
    this.curb.dispose();
    this.glowMat.map?.dispose();
    this.glowMat.dispose();
    for (const p of this.people) p.mixer.stopAllAction();
    void this.scene;
  }
}
