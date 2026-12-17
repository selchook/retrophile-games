// Crater Colony: the 3D view of a sector. It reads the colony (rules.ts) and draws:
//   - the crater floor on its 2 m grid, built from the Space Kit's terrain tiles: flat regolith in the
//     region's dust colour, boulders, craters, violet crystal deposits and pale ice patches, all merged
//     into one chunk (rebuilt when a rover clears a boulder or a meteor leaves a crater); faint grid
//     lines; around it the crater's floor, a ring road with its rover, scattered rocks and the rim;
//   - the base, literally built from the kit's modules: the HQ hangar, habitat domes, glass
//     greenhouses, generators, drill rigs (their shafts bob), labs, comm dishes (they turn), landing
//     pads (a supply rocket lands, waits and lifts off again), monorail stations with their elevated
//     track and a train shuttling along it; corridors join every two modules that share a side
//     (instanced, one draw call);
//   - the crew: astronauts (whole bodies, a gentle bob, no limbs added) hopping between the free cells
//     beside the base; the rover driving its ring road and in to clear a boulder;
//   - the preview: the chosen card's ghost module on the cursor, a ring (green when it can be built,
//     red when not), the cells it may go on glowing, meteor-marked cells pulsing red;
//   - a starfield, the Earth-like planet and a violet one in the sky, soft shadows from the sun;
//   - the camera: a tilted orbit round the crater, turned in quarter steps (Q / E) and eased; the
//     game is adaptive: in landscape the board sits left of the hand of cards, in portrait above it
//     (a view offset, so turning keeps the framing).
import Phaser from 'phaser';
import { THREE, World3D } from '@core/three';
import { geo, Merger, place, isKitGeo, type Recolor } from './kit';
import { Colony, N4, type ColonyEvent } from './rules';
import { SECTORS, type CardId, type ModId } from './defs';

export const CELL = 2;
const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), tv = new THREE.Vector3(), ts = new THREE.Vector3(), te = new THREE.Euler(), tc = new THREE.Color();

export interface Look { dust: number; dark: number; ice: number; crystal: number; sky: number }
export const LOOKS: Look[] = [
  { dust: 0xb2aca2, dark: 0x6c675f, ice: 0xd6f0fa, crystal: 0xb98cff, sky: 0x05070f },
  { dust: 0xa8988a, dark: 0x6a5c50, ice: 0xd2ecf6, crystal: 0xc48aff, sky: 0x07060c },
  { dust: 0xc6cfd8, dark: 0x7f8a98, ice: 0xe8f8ff, crystal: 0x9a8cff, sky: 0x04070f },
];

/** The camera: tilt, field of view and the quarter turns. */
const CAM = { pitch: 0.93, fov: 38, yaw0: 0.2 };

class Inst {
  readonly mesh: THREE.InstancedMesh;
  n = 0;
  constructor(parent: THREE.Object3D, g: THREE.BufferGeometry, mat: THREE.Material, cap: number, colors = false) {
    this.mesh = new THREE.InstancedMesh(g, mat, Math.max(1, cap));
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    if (colors) for (let i = 0; i < Math.max(1, cap); i++) this.mesh.setColorAt(i, tc.set(0xffffff));
    this.mesh.count = 0;
    parent.add(this.mesh);
  }
  begin(): void { this.n = 0; }
  put(x: number, y: number, z: number, ry: number, s: number | THREE.Vector3, rx = 0): number {
    if (this.n >= this.mesh.instanceMatrix.count) return -1;
    tq.setFromEuler(te.set(rx, ry, 0, 'YXZ'));
    if (typeof s === 'number') ts.set(s, s, s); else ts.copy(s);
    tm.compose(tv.set(x, y, z), tq, ts);
    this.mesh.setMatrixAt(this.n, tm);
    return this.n++;
  }
  color(i: number, c: number): void { if (i >= 0) this.mesh.setColorAt(i, tc.setHex(c)); }
  end(): void {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}

/** Dust, sparks and glints: one instanced mesh of small rocks, moved on the CPU. */
class Fx {
  private inst: Inst;
  private ps: { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; s: number; c: number; g: number }[] = [];
  constructor(parent: THREE.Object3D) {
    const g = new THREE.IcosahedronGeometry(1, 0);
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
    this.inst = new Inst(parent, g, m, 260, true);
  }
  burst(x: number, y: number, z: number, n: number, colors: number[], speed = 3, size = 0.16, up = 2, gravity = 6): void {
    for (let i = 0; i < n && this.ps.length < 260; i++) {
      const a = Math.random() * Math.PI * 2, sp = speed * (0.3 + Math.random() * 0.7);
      this.ps.push({ x, y, z, vx: Math.cos(a) * sp, vy: up * (0.4 + Math.random()), vz: Math.sin(a) * sp, life: 0, max: 0.5 + Math.random() * 0.7, s: size * (0.6 + Math.random() * 0.8), c: colors[i % colors.length], g: gravity });
    }
  }
  update(dt: number): void {
    const I = this.inst;
    I.begin();
    this.ps = this.ps.filter((p) => (p.life += dt) < p.max);
    for (const p of this.ps) {
      p.vy -= p.g * dt; p.x += p.vx * dt; p.y = Math.max(0.02, p.y + p.vy * dt); p.z += p.vz * dt;
      p.vx *= 1 - dt * 1.6; p.vz *= 1 - dt * 1.6;
      const k = 1 - p.life / p.max;
      const i = I.put(p.x, p.y, p.z, p.life * 3, p.s * (0.4 + 0.6 * k));
      I.color(i, p.c);
    }
    I.end();
  }
  get count(): number { return this.ps.length; }
}

interface ModView { i: number; mod: ModId | 'hq'; g: THREE.Group; t: number; spin?: THREE.Object3D; shaft?: THREE.Object3D; rocket?: Rocket }
interface Rocket { obj: THREE.Group; flame: THREE.Mesh; phase: 'land' | 'wait' | 'lift' | 'away'; t: number; x: number; z: number }
interface Walker { obj: THREE.Group; at: number; to: number; t: number; wait: number; phase: number }
interface Train { obj: THREE.Group; a: THREE.Vector3; b: THREE.Vector3; t: number; dir: number }

export class View {
  readonly world: World3D;
  readonly fx: Fx;
  colony: Colony | null = null;
  look: Look = LOOKS[0];
  /** Quarter turns of the camera (any integer); `yaw` eases to it. */
  turn = 0;
  private yaw = CAM.yaw0;
  private mat: THREE.MeshLambertMaterial;
  private ghostMat: THREE.MeshLambertMaterial;
  private glowMat: THREE.MeshBasicMaterial;
  private warnMat: THREE.MeshBasicMaterial;
  private flameMat: THREE.MeshBasicMaterial;
  private lineMat: THREE.LineBasicMaterial;
  private board: THREE.Group | null = null;
  private groundMesh: THREE.Mesh | null = null;
  private corridors: Inst | null = null;
  private legal: Inst | null = null;
  private warns: Inst | null = null;
  private cursor: THREE.Mesh;
  private cursorMat: THREE.MeshBasicMaterial;
  private ghost: THREE.Group | null = null;
  private ghostCard: CardId | null = null;
  private mods = new Map<number, ModView>();
  private trains: Train[] = [];
  private walkers: Walker[] = [];
  private roverObj: THREE.Group;
  private roverPath: THREE.Vector3[] = [];
  private roverLoop: THREE.Vector3[] = [];
  private roverT = 0;
  private roverJob: { path: THREE.Vector3[]; t: number; cell: number; done: () => void; back: boolean } | null = null;
  private meteors: { obj: THREE.Group; from: THREE.Vector3; to: THREE.Vector3; t: number; dur: number; cell: number }[] = [];
  private shakeT = 0;
  private shakeK = 0;
  private time = 0;
  private raycaster = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  /** Menu decor: the camera turns slowly round the base. */
  orbit = 0;
  /** The camera's tilt (radians down from the horizon). */
  pitch = CAM.pitch;
  /** Extra zoom (store art, the map's preview). */
  zoom = 1;
  /** Called when a meteor lands or the rover clears its boulder (the scene plays sound and shake). */
  onImpact: ((kind: 'meteor' | 'rover' | 'rocket', x: number, z: number) => void) | null = null;

  constructor(private scene: Phaser.Scene, o: { quality?: number; decor?: boolean } = {}) {
    this.world = new World3D(scene, { fov: CAM.fov, background: 0x05070f, quality: o.quality ?? 1, far: 600 });
    this.world.addLights({ sky: 0xc8dcff, ground: 0x4a4a56, ambient: 1.25, sun: 0xfff4e6, intensity: 2.5, dir: [-0.55, 1, 0.42], extent: 14 });
    if (this.world.sun) { this.world.sun.shadow.mapSize.set(o.decor ? 1024 : 2048, o.decor ? 1024 : 2048); }
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.ghostMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, emissive: 0x1a6a80, emissiveIntensity: 0.6 });
    this.glowMat = new THREE.MeshBasicMaterial({ color: 0x4ae8ff, transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending });
    this.warnMat = new THREE.MeshBasicMaterial({ color: 0xff3a30, transparent: true, opacity: 0.4, depthWrite: false });
    this.flameMat = new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending });
    this.lineMat = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 });
    this.cursorMat = new THREE.MeshBasicMaterial({ color: 0x5aff8a, transparent: true, opacity: 0.95, depthWrite: false });
    this.cursor = new THREE.Mesh(squareRing(CELL * 0.98, 0.14), this.cursorMat);
    this.cursor.rotation.x = -Math.PI / 2;
    this.cursor.visible = false;
    this.cursor.renderOrder = 5;
    this.world.scene.add(this.cursor);
    this.fx = new Fx(this.world.scene);
    this.sky(scene);
    this.roverObj = this.figure('rover', 2.6);
    this.world.scene.add(this.roverObj);
  }

  // ---------------------------------------------------------------- the sky

  private sky(scene: Phaser.Scene): void {
    const n = 900, pos: number[] = [];
    for (let i = 0; i < n; i++) {
      // the whole sphere: beyond the crater's rim the frame's corners look out into space
      const u = Math.random() * 1.7 - 0.7, a = Math.random() * Math.PI * 2, r = Math.sqrt(1 - u * u);
      pos.push(Math.cos(a) * r * 260, u * 260, Math.sin(a) * r * 260);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const stars = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.85 }));
    this.world.scene.add(stars);
    for (const [key, x, y, z, s] of [['cc-planet-earth', -130, 48, -170, 64], ['cc-planet-violet', 175, 30, 95, 30], ['cc-planet-earth', 60, -70, 190, 0]] as [string, number, number, number, number][]) {
      if (!s) continue;
      if (!scene.textures.exists(key)) continue;
      const src = scene.textures.get(key).getSourceImage() as HTMLImageElement;
      const cv = document.createElement('canvas');
      cv.width = cv.height = 256;
      cv.getContext('2d')!.drawImage(src, 0, 0, 256, 256);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, fog: false }));
      sp.position.set(x, y, z);
      sp.scale.set(s, s, 1);
      this.world.scene.add(sp);
    }
  }

  // ---------------------------------------------------------------- the board

  cx(c: number): number { return (c - ((this.colony?.size ?? 7) - 1) / 2) * CELL; }
  cz(r: number): number { return (r - ((this.colony?.size ?? 7) - 1) / 2) * CELL; }
  posOf(i: number): THREE.Vector3 { const s = this.colony!; return new THREE.Vector3(this.cx(s.col(i)), 0, this.cz(s.row(i))); }

  /** Builds the whole sector (a new colony or a fresh start of one). */
  build(colony: Colony): void {
    this.clearBoard();
    this.colony = colony;
    this.look = LOOKS[SECTORS[colony.n - 1].region];
    (this.world.scene.background as THREE.Color).setHex(this.look.sky);
    const b = new THREE.Group();
    this.board = b;
    this.world.scene.add(b);
    const size = colony.size;
    if (this.world.sun) {
      const e = size * CELL * 0.72;
      Object.assign(this.world.sun.shadow.camera, { left: -e, right: e, top: e, bottom: -e });
      this.world.sun.shadow.camera.updateProjectionMatrix();
    }
    b.add(this.outer(size));
    this.rebuildGround();
    // grid lines
    const lp: number[] = [], h = (size * CELL) / 2;
    for (let k = 0; k <= size; k++) {
      const v = -h + k * CELL;
      lp.push(v, 0.03, -h, v, 0.03, h, -h, 0.03, v, h, 0.03, v);
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    b.add(new THREE.LineSegments(lg, this.lineMat));
    // instanced pieces
    this.corridors = new Inst(b, geo('corridor_window', { centre: true }), this.mat, size * size * 2);
    this.corridors.mesh.castShadow = true;
    this.corridors.mesh.receiveShadow = true;
    const quad = new THREE.PlaneGeometry(CELL * 0.86, CELL * 0.86).rotateX(-Math.PI / 2);
    this.legal = new Inst(b, quad, this.glowMat, size * size);
    this.warns = new Inst(b, quad, this.warnMat, size * size);
    // modules already standing (the HQ; or a colony rebuilt mid-sector)
    colony.cells.forEach((k, i) => { if (k.mod) this.addModule(i, k.mod, false); });
    for (const l of colony.links) this.addRail(l.from, l.to, l.cells, false);
    this.refreshCorridors();
    this.refreshWarns();
    // the crew beside the base
    this.walkers = [];
    for (let n = 0; n < (size >= 9 ? 4 : 3); n++) {
      const w = this.figure(n % 2 ? 'astronautb' : 'astronauta', 1.05);
      b.add(w);
      const at = this.freeNear(colony.hq, n);
      this.walkers.push({ obj: w, at, to: at, t: 1, wait: Math.random() * 2, phase: Math.random() * 6 });
      w.position.copy(this.walkerSpot(at, n));
    }
    // the rover's ring road
    this.roverLoop = this.ring(size);
    this.roverT = 0;
    this.roverJob = null;
    this.setPreview(null, -1, []);
  }

  /** Frees what the last sector put on the GPU (the kit's shared geometries stay). */
  private clearBoard(): void {
    if (!this.board) return;
    const geos = new Set<THREE.BufferGeometry>();
    this.board.traverse((o) => {
      const m = o as THREE.Mesh;
      if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      if (m.geometry && !isKitGeo(m.geometry)) geos.add(m.geometry);
    });
    geos.forEach((g) => g.dispose());
    this.world.scene.remove(this.board);
    this.board = null;
    this.groundMesh = null;
    this.mods.clear();
    this.trains = [];
    this.meteors = [];
    if (this.ghost) { this.world.scene.remove(this.ghost); this.ghost = null; this.ghostCard = null; }
  }

  /** The crater floor of the board: one merged chunk, rebuilt when a cell's ground changes. */
  rebuildGround(): void {
    const s = this.colony!, L = this.look, b = this.board!;
    if (this.groundMesh) { b.remove(this.groundMesh); this.groundMesh.geometry.dispose(); }
    const m = new Merger();
    const dust: Recolor = { rock: L.dust, rockDark: L.dark, rockTrack: L.dark };
    const tile = geo('terrain', { recolor: dust, tag: 'd' + L.dust, centre: true });
    s.cells.forEach((k, i) => {
      const x = this.cx(s.col(i)), z = this.cz(s.row(i));
      const rr = hash(i * 7 + s.n);
      const tint = k.g === 'ice' ? L.ice : shadeHex(0xffffff, -0.06 * rr);
      m.add(tile, place(x, 0, z, 0, [CELL, 1, CELL]), tint);
      const rot = Math.floor(rr * 4) * (Math.PI / 2);
      if (k.g === 'rock') {
        m.add(geo(rr < 0.5 ? 'rock_largea' : 'rock_largeb', { recolor: dust, tag: 'd' + L.dust, centre: true }), place(x, 0, z, rot + rr, 1.85));
        m.add(geo('rocks_smallb', { recolor: dust, tag: 'd' + L.dust, centre: true }), place(x + 0.5, 0, z - 0.4, rot, 1.2));
      } else if (k.g === 'crater') {
        m.add(geo('craterlarge', { recolor: { rock: L.dust, rockDark: L.dark }, tag: 'd' + L.dust, centre: true }), place(x, 0.005, z, rot, [2.15, 1.6, 2.15]));
      } else if (k.g === 'crystal') {
        if (!k.mod) m.add(geo('rock_crystalslargea', { recolor: { rock: L.dust, rockTrack: L.dark, crystal: L.crystal }, tag: 'c' + L.dust, centre: true }), place(x - 0.2, 0, z + 0.1, rot, 1.35));
        m.add(geo('rock_crystals', { recolor: { rock: L.dust, rockTrack: L.dark, crystal: L.crystal }, tag: 'c' + L.dust, centre: true }), place(x + (k.mod ? 0.75 : 0.5), 0, z + (k.mod ? 0.7 : -0.45), rot + 1, k.mod ? 0.7 : 0.9));
      } else if (k.g === 'ice') {
        if (!k.mod) {
          const ice: Recolor = { rock: L.ice };
          m.add(geo('rocks_smalla', { recolor: ice, tag: 'i', centre: true }), place(x, 0.01, z, rot, [1.9, 1.4, 1.9]));
          m.add(geo('rock', { recolor: { rock: 0xeefaff, rockTrack: 0xbfe6f4 }, tag: 'i', centre: true }), place(x + 0.45, 0, z + 0.35, rot, 0.75));
        }
      }
    });
    const g = m.build();
    this.groundMesh = new THREE.Mesh(g, this.mat);
    this.groundMesh.receiveShadow = true;
    this.groundMesh.castShadow = true;
    b.add(this.groundMesh);
  }

  /** Around the board: the crater's floor, the ring road, scattered rocks and the rim. */
  private outer(size: number): THREE.Mesh {
    const L = this.look, m = new Merger(), h = (size * CELL) / 2;
    const dust: Recolor = { rock: shadeHex(L.dust, -0.08), rockDark: L.dark, rockTrack: shadeHex(L.dust, -0.3) };
    const tile = geo('terrain', { recolor: dust, tag: 'o' + L.dust, centre: true });
    const road = geo('terrain_roadstraight', { recolor: dust, tag: 'o' + L.dust, centre: true });
    const corner = geo('terrain_roadcorner', { recolor: dust, tag: 'o' + L.dust, centre: true });
    const R = h + CELL * 7;
    for (let r = -8; r < size + 8; r++) for (let c = -8; c < size + 8; c++) {
      if (c >= 0 && r >= 0 && c < size && r < size) continue;
      const x = this.cxs(c, size), z = this.cxs(r, size);
      if (Math.hypot(x, z) > R) continue;
      const ring = c >= -1 && r >= -1 && c <= size && r <= size;
      if (ring) {
        const isCorner = (c === -1 || c === size) && (r === -1 || r === size);
        if (isCorner) {
          const rot = c === -1 && r === -1 ? Math.PI : c === size && r === -1 ? Math.PI / 2 : c === -1 && r === size ? -Math.PI / 2 : 0;
          m.add(corner, place(x, 0, z, rot, [CELL, 1, CELL]));
        } else m.add(road, place(x, 0, z, c === -1 || c === size ? 0 : Math.PI / 2, [CELL, 1, CELL]));
      } else m.add(tile, place(x, 0, z, 0, [CELL, 1, CELL]), shadeHex(0xffffff, -0.08 * hash(c * 31 + r * 17)));
      // scattered rocks and craters beyond the road
      const k = hash(c * 131 + r * 71 + size);
      if (!ring && k < 0.16) m.add(geo(k < 0.06 ? 'craterlarge' : k < 0.11 ? 'rock_largeb' : 'rocks_smalla', { recolor: dust, tag: 'o' + L.dust, centre: true }), place(x, 0, z, k * 20, 1.2 + k * 4));
    }
    // the rim: a ring of slopes rising away from the floor
    // (points listed from the outside in, so the lathe's faces look up at the camera; far out the
    // plain runs on to the horizon, so no view ever shows the void beyond the crater)
    const rim = new THREE.LatheGeometry([new THREE.Vector2(R + 48, 0.2), new THREE.Vector2(R + 26, 0.4), new THREE.Vector2(R + 10, 3.0), new THREE.Vector2(R + 7, 3.4), new THREE.Vector2(R + 3, 1.6), new THREE.Vector2(R - 1, -0.01)], 64);
    const col: number[] = [];
    const pos = rim.getAttribute('position');
    for (let i = 0; i < pos.count; i++) { tc.setHex(pos.getY(i) > 2.5 ? shadeHex(L.dust, 0.05) : shadeHex(L.dust, -0.12 - 0.05 * hash(i))); col.push(tc.r, tc.g, tc.b); }
    rim.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const rimNI = rim.toNonIndexed();
    rim.dispose();
    m.add(rimNI, new THREE.Matrix4());
    rimNI.dispose();
    const mesh = new THREE.Mesh(m.build(), this.mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  private cxs(c: number, size: number): number { return (c - (size - 1) / 2) * CELL; }

  /** The ring road's cells, as a closed loop of points. */
  private ring(size: number): THREE.Vector3[] {
    const p: THREE.Vector3[] = [], a = this.cxs(-1, size), z = this.cxs(size, size);
    p.push(new THREE.Vector3(a, 0, a), new THREE.Vector3(z, 0, a), new THREE.Vector3(z, 0, z), new THREE.Vector3(a, 0, z));
    return p;
  }

  // ---------------------------------------------------------------- the modules

  /** A kit model as one mesh in the shared material, on the ground, scaled. */
  private part(name: string, s: number | [number, number, number], recolor?: Recolor, tag?: string, mat = this.mat): THREE.Mesh {
    const m = new THREE.Mesh(geo(name, { recolor, tag, centre: true }), mat);
    if (typeof s === 'number') m.scale.setScalar(s); else m.scale.set(...s);
    m.castShadow = mat === this.mat;
    m.receiveShadow = mat === this.mat;
    return m;
  }

  private figure(name: string, s: number): THREE.Group {
    const g = new THREE.Group();
    g.add(this.part(name, s));
    return g;
  }

  /** The module's model, built from the kit's pieces (`mat`: the ghost's see-through one). */
  modelOf(mod: ModId | 'hq', mat = this.mat): { g: THREE.Group; spin?: THREE.Object3D; shaft?: THREE.Object3D } {
    const g = new THREE.Group();
    const add = (name: string, s: number | [number, number, number], x = 0, y = 0, z = 0, ry = 0, recolor?: Recolor, tag?: string) => {
      const p = this.part(name, s, recolor, tag, mat);
      p.position.set(x, y, z);
      p.rotation.y = ry;
      g.add(p);
      return p;
    };
    let spin: THREE.Object3D | undefined, shaft: THREE.Object3D | undefined;
    switch (mod) {
      case 'hq':
        add('hangar_largea', 0.6, 0, 0, 0, Math.PI / 2);
        add('satellitedish', 0.9, -0.35, 0.6, -0.25, 0.6);
        add('barrels', 1.1, 0.62, 0, 0.62);
        break;
      case 'hab':
        add('hangar_rounda', 0.52);
        break;
      case 'green':
        add('hangar_roundglass', 0.52, 0, 0, 0, 0, { _defaultMat: 0x6fe0a0, dark: 0x2e8a5a }, 'glass');
        break;
      case 'power':
        add('platform_small', 1.55, 0, 0, 0);
        add('machine_generatorlarge', 1.15, 0, 0.08, 0, Math.PI / 2);
        add('machine_barrellarge', 0.75, 0.55, 0.08, 0.55);
        break;
      case 'drill': {
        add('platform_small', 1.5);
        add('supports_high', [1.5, 1.55, 1.5], 0, 0.08, 0);
        const sh = new THREE.Group();
        const p = this.part('chimney_detailed', [1, 0.85, 1], undefined, undefined, mat);
        sh.add(p);
        sh.position.set(0, 0.1, 0);
        g.add(sh);
        shaft = sh;
        add('barrels', 0.9, 0.62, 0.08, -0.6);
        break;
      }
      case 'lab':
        add('hangar_smallb', 0.78, 0, 0, 0, Math.PI);
        add('satellitedish', 0.75, 0.35, 0.78, 0.3, 2.2);
        break;
      case 'dish': {
        add('platform_small', 1.2);
        const d = new THREE.Group();
        d.add(this.part('satellitedish_large', 1.9, undefined, undefined, mat));
        d.position.y = 0.08;
        g.add(d);
        spin = d;
        break;
      }
      case 'pad':
        add('platform_large', 0.84);
        break;
      case 'rail':
        add('platform_small', 1.5);
        add('monorail_tracksupport', [3, 2.6, 3], 0, 0.08, 0);
        add('barrels', 0.85, 0.55, 0.08, 0.55);
        break;
    }
    return { g, spin, shaft };
  }

  private addModule(i: number, mod: ModId | 'hq', pop: boolean): ModView {
    const { g, spin, shaft } = this.modelOf(mod);
    g.position.copy(this.posOf(i));
    this.board!.add(g);
    const v: ModView = { i, mod, g, t: pop ? 0 : 1, spin, shaft };
    if (mod === 'pad') v.rocket = this.newRocket(g.position.x, g.position.z, pop ? 'land' : 'wait');
    this.mods.set(i, v);
    if (pop) g.scale.setScalar(0.01);
    return v;
  }

  private newRocket(x: number, z: number, phase: Rocket['phase']): Rocket {
    const obj = new THREE.Group();
    const s = 0.42;
    const parts: [string, number][] = [['rocket_basea', 0], ['rocket_fuela', 1.6], ['rocket_sidesa', 2.1], ['rocket_topa', 3.1]];
    for (const [n, y] of parts) { const p = this.part(n, s); p.position.y = y * s; obj.add(p); }
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.4, 10).rotateX(Math.PI), this.flameMat);
    flame.position.y = -0.55;
    obj.add(flame);
    obj.position.set(x, phase === 'land' ? 16 : 0.1, z);
    this.board!.add(obj);
    return { obj, flame, phase, t: 0, x, z };
  }

  /** Corridors between every two modules that share a side (not over a pad's open deck). */
  refreshCorridors(): void {
    const s = this.colony!, I = this.corridors!;
    I.begin();
    s.cells.forEach((k, i) => {
      if (!k.mod) return;
      const c = s.col(i), r = s.row(i);
      for (const [dc, dr] of [[1, 0], [0, 1]] as [number, number][]) {
        const o = s.cell(c + dc, r + dr);
        if (!o?.mod) continue;
        const x = this.cx(c) + (dc * CELL) / 2, z = this.cz(r) + (dr * CELL) / 2;
        I.put(x, 0, z, dc ? Math.PI / 2 : 0, new THREE.Vector3(0.62, 0.58, 1.05));
      }
    });
    I.end();
  }

  refreshWarns(): void {
    const s = this.colony!, I = this.warns!;
    I.begin();
    s.cells.forEach((k, i) => { if (k.warn > 0) I.put(this.cx(s.col(i)), 0.06, this.cz(s.row(i)), 0, 1); });
    I.end();
  }

  /** The elevated monorail from a station to the far module, with its train. */
  private addRail(from: number, to: number, cells: number[], anim: boolean): void {
    const s = this.colony!, b = this.board!;
    const a = this.posOf(from), z = this.posOf(to);
    const H = 1.35;
    const dir = new THREE.Vector3().subVectors(z, a);
    const len = dir.length();
    const ry = Math.atan2(dir.x, dir.z);
    const track = this.part('monorail_trackstraight', [3.2, 2.4, len]);
    track.position.set((a.x + z.x) / 2, H, (a.z + z.z) / 2);
    track.rotation.y = ry;
    b.add(track);
    for (const i of [...cells, to]) {
      const p = this.posOf(i);
      const sup = this.part('monorail_tracksupport', [3, 2.6, 3]);
      sup.position.set(p.x, 0, p.z);
      b.add(sup);
    }
    const obj = new THREE.Group();
    const f = this.part('monorail_trainfront', 1.25); f.position.z = 0.65; obj.add(f);
    const e = this.part('monorail_trainend', 1.25); e.position.z = -0.6; obj.add(e);
    obj.rotation.y = ry;
    obj.position.set(a.x, H + 0.28, a.z);
    b.add(obj);
    this.trains.push({ obj, a: new THREE.Vector3(a.x, H + 0.28, a.z), b: new THREE.Vector3(z.x, H + 0.28, z.z), t: anim ? 0 : 0.5, dir: 1 });
    if (anim) { track.scale.z = 0.01; this.scene.tweens.add({ targets: track.scale, z: len, duration: 600, ease: 'Cubic.easeOut' }); }
    void s;
  }

  // ---------------------------------------------------------------- events from the rules

  /** Reacts to what a play did (the scene plays the sounds). */
  apply(evs: ColonyEvent[]): void {
    const s = this.colony!;
    for (const e of evs) {
      switch (e.e) {
        case 'build': {
          this.addModule(e.i, e.mod, true);
          const p = this.posOf(e.i);
          this.fx.burst(p.x, 0.2, p.z, 26, [this.look.dust, shadeHex(this.look.dust, 0.25), 0xffffff], 4, 0.18, 2.5);
          if (s.cells[e.i].g === 'crystal' || s.cells[e.i].g === 'ice') this.rebuildGround();
          this.moveWalkersOff(e.i);
          this.refreshCorridors();
          this.shake(0.12);
          break;
        }
        case 'rail': this.addRail(e.from, e.to, e.cells, true); break;
        case 'rover': this.sendRover(e.i); break;
        case 'warn': this.refreshWarns(); break;
        case 'strike': for (const i of e.cells) this.dropMeteor(i); this.refreshWarns(); break;
        default: break;
      }
    }
  }

  private dropMeteor(i: number): void {
    const to = this.posOf(i);
    const from = to.clone().add(new THREE.Vector3(-9 + Math.random() * 4, 22, -6 + Math.random() * 4));
    const obj = this.figure('meteor', 1.3);
    obj.position.copy(from);
    this.board!.add(obj);
    this.meteors.push({ obj, from, to, t: 0, dur: 0.9 + Math.random() * 0.3, cell: i });
  }

  /** The rover leaves its road, drives round the base to the boulder and back. */
  private sendRover(i: number): void {
    const path = this.roverRoute(i);
    this.roverJob = { path, t: 0, cell: i, back: false, done: () => {
      const p = this.posOf(i);
      this.fx.burst(p.x, 0.4, p.z, 34, [this.look.dust, this.look.dark, 0xffffff], 4.5, 0.2, 3);
      this.rebuildGround();
      this.onImpact?.('rover', p.x, p.z);
    } };
  }

  /** A path over free ground from the ring road to cell `i` (breadth-first, never through a module). */
  private roverRoute(i: number): THREE.Vector3[] {
    const s = this.colony!, n = s.size;
    const prev = new Map<number, number>();
    const q = [i];
    prev.set(i, -1);
    let edge = -1;
    while (q.length) {
      const j = q.shift()!;
      const c = s.col(j), r = s.row(j);
      if (j !== i && (c === 0 || r === 0 || c === n - 1 || r === n - 1)) { edge = j; break; }
      if (j === i && (c === 0 || r === 0 || c === n - 1 || r === n - 1)) { edge = j; break; }
      for (const [dc, dr] of N4) {
        const k = s.cell(c + dc, r + dr);
        const kk = s.idx(c + dc, r + dr);
        if (!k || prev.has(kk) || k.mod || k.rail) continue;
        prev.set(kk, j);
        q.push(kk);
      }
    }
    const pts: THREE.Vector3[] = [];
    if (edge < 0) { pts.push(this.posOf(i)); return pts; }
    // from the edge cell back to the boulder
    for (let j = edge; j >= 0; j = prev.get(j)!) pts.push(this.posOf(j));
    // the road point outside the edge cell first
    const c = s.col(edge), r = s.row(edge);
    const oc = c === 0 ? -1 : c === n - 1 ? n : c, or = oc !== c ? r : r === 0 ? -1 : r === n - 1 ? n : r;
    pts.unshift(new THREE.Vector3(this.cx(oc), 0, this.cz(or)));
    return pts;
  }

  // ---------------------------------------------------------------- the preview

  /**
   * The cursor and the ghost: `card` on cell `at` (-1: none); `cells`: where the card may go
   * (glowing); `ok`: whether `at` is one of them.
   */
  setPreview(card: CardId | null, at: number, cells: number[], ok = false): void {
    const s = this.colony;
    if (!s || !this.legal) return;
    const I = this.legal;
    I.begin();
    for (const i of cells) I.put(this.cx(s.col(i)), 0.05, this.cz(s.row(i)), 0, 1);
    I.end();
    this.cursor.visible = at >= 0;
    if (at >= 0) {
      this.cursor.position.set(this.cx(s.col(at)), 0.07, this.cz(s.row(at)));
      this.cursorMat.color.setHex(!card ? 0xffffff : ok ? 0x5aff8a : 0xff5a5a);
    }
    // the ghost module (modules only; the rover shows the cursor alone)
    const mod = card && card !== 'rover' ? card : null;
    if (mod !== this.ghostCard) {
      if (this.ghost) { this.world.scene.remove(this.ghost); this.ghost = null; }
      this.ghostCard = mod;
      if (mod) { this.ghost = this.modelOf(mod, this.ghostMat).g; this.world.scene.add(this.ghost); }
    }
    if (this.ghost) {
      this.ghost.visible = at >= 0 && !!mod;
      if (at >= 0) this.ghost.position.set(this.cx(s.col(at)), 0.05, this.cz(s.row(at)));
      this.ghostMat.opacity = ok ? 0.6 : 0.3;
      this.ghostMat.emissive.setHex(ok ? 0x1a6a80 : 0x802020);
    }
  }

  // ---------------------------------------------------------------- the camera

  /** Turns the view a quarter (-1 left, 1 right). */
  rotate(d: number): void { this.turn += d; }

  /** The grid step for a screen direction (arrow keys follow the turned view). */
  gridDir(dx: number, dy: number): [number, number] {
    const yaw = CAM.yaw0 + this.turn * (Math.PI / 2);
    // on the ground: screen up is away from the camera, screen right is the camera's right
    const ux = -Math.sin(yaw), uz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const vx = rx * dx - ux * dy, vz = rz * dx - uz * dy;
    return Math.abs(vx) >= Math.abs(vz) ? [Math.sign(vx), 0] : [0, Math.sign(vz)];
  }

  /** Places the camera for this frame: the board fitted into `rect`, seen from the eased yaw. */
  private camera(dt: number): void {
    const cam = this.world.camera;
    const W = this.scene.scale.width, H = this.scene.scale.height;
    const goal = CAM.yaw0 + this.turn * (Math.PI / 2) + this.orbit * this.time;
    this.yaw += (goal - this.yaw) * Math.min(1, dt * 7);
    if (this.orbit) this.yaw = goal;
    const r = this.rect ?? [0, 0, W, H];
    const ox = W / 2 - (r[0] + r[2]) / 2, oy = H / 2 - (r[1] + r[3]) / 2;
    const key = `${this.yaw.toFixed(4)}|${this.pitch}|${r.join(',')}|${this.colony?.size}|${W}x${H}`;
    if (key !== this.fitKey) { this.fitKey = key; this.fitDist = this.fit(r, ox, oy); }
    const dist = this.fitDist / this.zoom;
    const sx = Math.sin(this.yaw) * Math.cos(this.pitch), sy = Math.sin(this.pitch), sz = Math.cos(this.yaw) * Math.cos(this.pitch);
    let jx = 0, jy = 0;
    if (this.shakeT > 0) { this.shakeT -= dt; const k = this.shakeK * Math.max(0, this.shakeT) * 2.4; jx = (Math.random() - 0.5) * k; jy = (Math.random() - 0.5) * k; }
    cam.position.set(sx * dist + jx, sy * dist + jy, sz * dist);
    cam.lookAt(jx * 0.5, 0, 0);
    cam.setViewOffset(W, H, ox, oy, W, H);
    cam.updateProjectionMatrix();
  }

  /** The camera distance at which the board (and a little above it) just fills `r`. */
  private fit(r: number[], ox: number, oy: number): number {
    const cam = this.world.camera, W = this.scene.scale.width, H = this.scene.scale.height;
    const h = ((this.colony?.size ?? 7) * CELL) / 2 + CELL * 0.15;
    const pts = [[-h, 0, -h], [h, 0, -h], [h, 0, h], [-h, 0, h], [-h, 1.6, -h], [h, 1.6, -h], [h, 1.6, h], [-h, 1.6, h]].map((p) => new THREE.Vector3(p[0], p[1], p[2]));
    const sx = Math.sin(this.yaw) * Math.cos(this.pitch), sy = Math.sin(this.pitch), sz = Math.cos(this.yaw) * Math.cos(this.pitch);
    cam.setViewOffset(W, H, ox, oy, W, H);
    cam.updateProjectionMatrix();
    let lo = 4, hi = 400;
    for (let k = 0; k < 16; k++) {
      const d = (lo + hi) / 2;
      cam.position.set(sx * d, sy * d, sz * d);
      cam.lookAt(0, 0, 0);
      cam.updateMatrixWorld(true);
      const inside = pts.every((p) => {
        const v = tv.copy(p).project(cam);
        const x = ((v.x + 1) / 2) * W, y = ((1 - v.y) / 2) * H;
        return x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
      });
      if (inside) hi = d; else lo = d;
    }
    return hi;
  }

  /** The screen area the board fills (game pixels): left of the hand, above it, beside a panel. */
  rect: [number, number, number, number] | null = null;
  private fitKey = '';
  private fitDist = 30;

  shake(k: number): void { this.shakeK = Math.max(this.shakeT > 0 ? this.shakeK : 0, k); this.shakeT = 0.4; }

  // ---------------------------------------------------------------- picking and projecting

  /** The cell under a point of the screen (game pixels), or -1. */
  pick(px: number, py: number): number {
    const s = this.colony;
    if (!s) return -1;
    const W = this.scene.scale.width, H = this.scene.scale.height;
    this.raycaster.setFromCamera(new THREE.Vector2((px / W) * 2 - 1, -(py / H) * 2 + 1), this.world.camera);
    const hit = this.raycaster.ray.intersectPlane(this.plane, tv);
    if (!hit) return -1;
    const c = Math.round(hit.x / CELL + (s.size - 1) / 2), r = Math.round(hit.z / CELL + (s.size - 1) / 2);
    return s.inside(c, r) ? s.idx(c, r) : -1;
  }

  /** Game pixels of a point above cell `i`. */
  screen(i: number, y = 0): { x: number; y: number } {
    const p = this.posOf(i);
    p.y = y;
    const o = this.world.toScreen(p);
    return { x: o.x, y: o.y };
  }

  // ---------------------------------------------------------------- per frame

  sync(dt: number): void {
    this.time += dt;
    const T = this.time;
    this.camera(dt);
    // modules: pop in, dishes turn, drill shafts bob
    for (const v of this.mods.values()) {
      if (v.t < 1) {
        v.t = Math.min(1, v.t + dt / 0.5);
        const k = easeOutBack(v.t);
        v.g.scale.setScalar(Math.max(0.01, k));
        v.g.position.y = (1 - v.t) * 1.2;
      }
      if (v.spin) v.spin.rotation.y = T * 0.5 + v.i;
      if (v.shaft) v.shaft.position.y = 0.1 + Math.abs(Math.sin(T * 2.2 + v.i)) * 0.35;
      if (v.rocket) this.rocket(v.rocket, dt);
    }
    // the trains shuttle
    for (const tr of this.trains) {
      tr.t += (dt / Math.max(1.6, tr.a.distanceTo(tr.b) / 2.2)) * tr.dir;
      if (tr.t >= 1) { tr.t = 1; tr.dir = -1; } else if (tr.t <= 0) { tr.t = 0; tr.dir = 1; }
      const k = smooth(tr.t);
      tr.obj.position.lerpVectors(tr.a, tr.b, k);
    }
    // the meteors
    this.meteors = this.meteors.filter((m) => {
      m.t += dt / m.dur;
      if (m.t < 1) { m.obj.position.lerpVectors(m.from, m.to, m.t * m.t); m.obj.rotation.x += dt * 6; return true; }
      this.board?.remove(m.obj);
      this.fx.burst(m.to.x, 0.3, m.to.z, 40, [this.look.dust, this.look.dark, 0xffb060, 0xffffff], 6, 0.24, 4);
      this.rebuildGround();
      this.shake(0.5);
      this.onImpact?.('meteor', m.to.x, m.to.z);
      return false;
    });
    this.walk(dt);
    this.drive(dt);
    this.fx.update(dt);
    // glow pulses
    this.glowMat.opacity = 0.16 + 0.1 * Math.sin(T * 4);
    this.warnMat.opacity = 0.3 + 0.25 * Math.sin(T * 8);
    this.cursor.scale.setScalar(1 + 0.03 * Math.sin(T * 6));
    if (this.ghost?.visible) this.ghost.position.y = 0.05 + 0.08 * Math.sin(T * 4);
  }

  private rocket(r: Rocket, dt: number): void {
    r.t += dt;
    const o = r.obj;
    switch (r.phase) {
      case 'land': {
        const k = Math.min(1, r.t / 2.4);
        o.position.y = 0.1 + 16 * Math.pow(1 - k, 2.2);
        o.visible = true;
        r.flame.visible = true;
        r.flame.scale.set(1, 0.8 + Math.random() * 0.5, 1);
        if (k >= 1) { r.phase = 'wait'; r.t = 0; r.flame.visible = false; this.fx.burst(r.x, 0.2, r.z, 30, [this.look.dust, 0xffffff, 0xffb060], 5, 0.2, 2); this.onImpact?.('rocket', r.x, r.z); }
        break;
      }
      case 'wait': r.flame.visible = false; o.position.y = 0.1; if (r.t > 7) { r.phase = 'lift'; r.t = 0; } break;
      case 'lift': {
        const k = Math.min(1, r.t / 2.6);
        o.position.y = 0.1 + 18 * k * k;
        r.flame.visible = true;
        r.flame.scale.set(1, 1 + Math.random() * 0.6, 1);
        if (r.t < 0.3) this.fx.burst(r.x, 0.2, r.z, 3, [this.look.dust, 0xffffff], 3, 0.18, 1.5);
        if (k >= 1) { r.phase = 'away'; r.t = 0; o.visible = false; }
        break;
      }
      case 'away': if (r.t > 9) { r.phase = 'land'; r.t = 0; } break;
    }
  }

  // the crew: hops between the free cells beside the base
  private freeNear(i: number, seed: number): number {
    const s = this.colony!;
    const c = s.col(i), r = s.row(i);
    const opts: number[] = [];
    for (let d = 1; d <= 3 && !opts.length; d++) for (let dr = -d; dr <= d; dr++) for (let dc = -d; dc <= d; dc++) {
      const k = s.cell(c + dc, r + dr);
      if (k && !k.mod && !k.rail && (k.g === 'flat' || k.g === 'ice')) opts.push(s.idx(c + dc, r + dr));
    }
    return opts.length ? opts[seed % opts.length] : i;
  }

  private walkerSpot(i: number, n: number): THREE.Vector3 {
    const p = this.posOf(i);
    const a = n * 2.1;
    return p.add(new THREE.Vector3(Math.cos(a) * 0.45, 0, Math.sin(a) * 0.45));
  }

  private moveWalkersOff(i: number): void {
    this.walkers.forEach((w, n) => {
      if (w.at === i || w.to === i) { const f = this.freeNear(i, n + 1); w.at = w.to = f; w.t = 1; w.obj.position.copy(this.walkerSpot(f, n)); }
    });
  }

  private walk(dt: number): void {
    const s = this.colony;
    if (!s) return;
    this.walkers.forEach((w, n) => {
      w.phase += dt;
      if (w.t < 1) {
        w.t = Math.min(1, w.t + dt / 1.6);
        const a = this.walkerSpot(w.at, n), b = this.walkerSpot(w.to, n);
        w.obj.position.lerpVectors(a, b, w.t);
        w.obj.position.y = Math.abs(Math.sin(w.phase * 7)) * 0.08;
        w.obj.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
        if (w.t >= 1) { w.at = w.to; w.wait = 1 + Math.random() * 3; }
        return;
      }
      w.obj.position.y = Math.abs(Math.sin(w.phase * 2)) * 0.02;
      w.wait -= dt;
      if (w.wait > 0) return;
      // a free neighbour still beside the base
      const c = s.col(w.at), r = s.row(w.at);
      const opts = N4.map(([dc, dr]) => s.cell(c + dc, r + dr) ? s.idx(c + dc, r + dr) : -1)
        .filter((j) => j >= 0 && !s.cells[j].mod && !s.cells[j].rail && s.cells[j].g !== 'rock' && s.cells[j].g !== 'crater' && (s.touchesBase(j) || Math.random() < 0.2));
      if (!opts.length) { w.wait = 2; return; }
      w.to = opts[Math.floor(Math.random() * opts.length)];
      w.t = 0;
    });
  }

  // the rover: its ring road, or a job at a boulder
  private drive(dt: number): void {
    const o = this.roverObj;
    const job = this.roverJob;
    if (job) {
      const path = job.back ? [...job.path].reverse() : job.path;
      job.t += dt * 3.2;
      const seg = Math.floor(job.t / CELL);
      if (seg >= path.length - 1) {
        if (!job.back) { job.done(); job.back = true; job.t = 0; }
        else { this.roverJob = null; o.position.copy(path[path.length - 1]); }
        return;
      }
      const a = path[seg], b = path[seg + 1], k = (job.t - seg * CELL) / CELL;
      o.position.lerpVectors(a, b, k);
      o.position.y = Math.abs(Math.sin(this.time * 18)) * 0.03;
      o.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      if (Math.random() < dt * 10) this.fx.burst(o.position.x, 0.1, o.position.z, 1, [this.look.dust], 0.6, 0.12, 0.6, 2);
      return;
    }
    const loop = this.roverLoop;
    if (loop.length < 2) return;
    const lens = loop.map((p, i) => p.distanceTo(loop[(i + 1) % loop.length]));
    const total = lens.reduce((s, v) => s + v, 0);
    this.roverT = (this.roverT + dt * 2.2) % total;
    let d = this.roverT, i = 0;
    while (d > lens[i]) { d -= lens[i]; i++; }
    const a = loop[i], b = loop[(i + 1) % loop.length];
    o.position.lerpVectors(a, b, d / lens[i]);
    o.position.y = Math.abs(Math.sin(this.time * 18)) * 0.02;
    o.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
  }

  /** The renderer's numbers this frame (test hooks: draw calls stay low). */
  stats(): { calls: number; triangles: number; geometries: number; textures: number } {
    const r = this.world.renderer.info;
    return { calls: r.render.calls, triangles: r.render.triangles, geometries: r.memory.geometries, textures: r.memory.textures };
  }

  /** Busy enough for the store art: anything moving. */
  get busy(): number { return this.fx.count + this.meteors.length + this.trains.length; }
}

function squareRing(size: number, w: number): THREE.BufferGeometry {
  const s = new THREE.Shape();
  const h = size / 2;
  s.moveTo(-h, -h); s.lineTo(h, -h); s.lineTo(h, h); s.lineTo(-h, h); s.lineTo(-h, -h);
  const hole = new THREE.Path();
  const k = h - w;
  hole.moveTo(-k, -k); hole.lineTo(-k, k); hole.lineTo(k, k); hole.lineTo(k, -k); hole.lineTo(-k, -k);
  s.holes.push(hole);
  return new THREE.ShapeGeometry(s);
}

const easeOutBack = (t: number): number => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const smooth = (t: number): number => t * t * (3 - 2 * t);
function hash(n: number): number { const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); }
function shadeHex(c: number, k: number): number {
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}
