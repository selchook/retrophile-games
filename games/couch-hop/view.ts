// Couch Hop: the room in 3D. One merged mesh for the walls, the landing and every still piece of
// furniture (one material, colours in the vertices); the moving pieces, boxes and teddies as their own
// meshes on the same shared geometry; the cookies as one InstancedMesh; the glowing floor as one
// shader quad (orange swirls and slow bubbles, cheerful rather than scary). The hero is the player's
// protagonist with its own clips; two of the others wait at the door. Dust, sizzle and sparkle
// puffs come from two small instanced pools. The camera looks in from the room's open side, the
// stick's up is into the room.
import Phaser from 'phaser';
import { isLandscape, playerCharacter } from '@core';
import { THREE, World3D } from '@core/three';
import { K, HERO_H, BOX, footprint } from './defs';
import { StaticBatch, furnGeo, furnMat, pieceMatrix, Figure, HERO_LOOK, familyLooks } from './kit';
import { cookie } from './paint';
import { goalZone, type Sim, type Level, type SimEvent } from './sim';
import { HOME_LOOK, homeOf, type RoomDef } from './rooms';

const UP = new THREE.Vector3(0, 1, 0);
/** The teddy in warm brown fur with a light muzzle (the kit's colours wash out in the bright room). */
const BEAR_PAINT = { fur: 0x9a5a2c, wood: 0xf0bc84, metalDark: 0x2a1a1a };

function cookieTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#c8823a'; g.fillRect(0, 0, 64, 64);
  cookie(g, 32, 32, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const PREVIEW_DIR = new THREE.Vector3(0, 0.66, 0.75).normalize();

// ------------------------------------------------------------------ the glowing floor

const LAVA_VERT = /* glsl */ `
varying vec2 vP;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vP = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const LAVA_FRAG = /* glsl */ `
uniform float uTime;
uniform vec3 uDeep;
uniform vec3 uMid;
uniform vec3 uHot;
varying vec2 vP;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), u.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), u.x), u.y);
}
void main() {
  vec2 p = vP * 0.55;
  float t = uTime * 0.35;
  float n = noise(p + vec2(t, t * 0.6)) * 0.55 + noise(p * 2.1 - vec2(t * 0.8, -t)) * 0.3 + noise(p * 4.3 + t) * 0.15;
  float swirl = smoothstep(0.25, 0.85, n);
  vec3 col = mix(uDeep, uMid, swirl);
  col = mix(col, uHot, smoothstep(0.66, 0.95, n) * 0.8);
  // slow bubbles: a few per area, swelling and popping
  vec2 q = vP * 0.7;
  vec2 c = floor(q);
  float r1 = h21(c);
  float ph = fract(uTime * (0.22 + r1 * 0.25) + r1 * 7.0);
  vec2 ctr = c + 0.5 + (vec2(h21(c + 3.1), h21(c + 7.7)) - 0.5) * 0.5;
  float rad = 0.05 + ph * 0.16;
  float d = length(q - ctr);
  float dome = smoothstep(rad, rad * 0.4, d) * step(0.72, r1) * (1.0 - ph * ph);
  col = mix(col, uHot * 1.08, dome * 0.75);
  col += vec3(0.08, 0.05, 0.0) * smoothstep(rad * 0.5, 0.0, d - rad * 0.2) * step(0.72, r1) * (1.0 - ph);
  gl_FragColor = vec4(col, 1.0);
}`;

function lavaMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    vertexShader: LAVA_VERT,
    fragmentShader: LAVA_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uDeep: { value: new THREE.Color(0xf0602e) },
      uMid: { value: new THREE.Color(0xff9a3c) },
      uHot: { value: new THREE.Color(0xffd56a) },
    },
  });
}

// ------------------------------------------------------------------ puffs

interface Puff { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; color: THREE.Color; grow: number }

class Puffs {
  readonly mesh: THREE.InstancedMesh;
  private list: Puff[] = [];
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private v = new THREE.Vector3();
  private sc = new THREE.Vector3();
  constructor(parent: THREE.Object3D, geo: THREE.BufferGeometry, private max: number, additive = false) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: additive ? 0.95 : 0.8, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending });
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    parent.add(this.mesh);
  }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, color: number, grow = 1.6): void {
    if (this.list.length >= this.max) this.list.shift();
    this.list.push({ x, y, z, vx, vy, vz, life, max: life, size, color: new THREE.Color(color), grow });
  }
  update(dt: number, gravity = 0): void {
    let n = 0;
    this.list = this.list.filter((p) => (p.life -= dt) > 0);
    for (const p of this.list) {
      p.vy -= gravity * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.vx *= 0.96; p.vz *= 0.96;
      const k = p.life / p.max;
      const s = p.size * (1 + (1 - k) * p.grow) * Math.min(1, k * 3);
      this.q.setFromAxisAngle(UP, p.x * 3 + p.z);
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

export class View {
  readonly world: World3D;
  private room = new THREE.Group();
  private dyn: { i: number; mesh: THREE.Object3D; base: THREE.Vector3; r: number; s: number }[] = [];
  private teddies: THREE.Object3D[] = [];
  private cookies: THREE.InstancedMesh | null = null;
  private lava: THREE.ShaderMaterial | null = null;
  private own: { dispose(): void }[] = [];
  private cookieTex: THREE.CanvasTexture | null = null;
  hero: Figure | null = null;
  private family: Figure[] = [];
  private blob: THREE.Mesh;
  private dust: Puffs;
  private sparks: Puffs;
  level: Level | null = null;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private t = 0;
  private land = isLandscape();
  /** Camera mode: follow the hero, look at a point (intro sweep, map preview), or orbit (menu). */
  camMode: 'follow' | 'free' = 'follow';
  freePos = new THREE.Vector3();
  freeLook = new THREE.Vector3();
  private crouchT = 0;
  private hopSpin = 0;
  private shakeK = 0;

  constructor(private scene: Phaser.Scene, o: { quality?: number; background?: number | null } = {}) {
    this.world = new World3D(scene, { fov: this.land ? 46 : 52, background: o.background === undefined ? 0x2a2346 : o.background, quality: o.quality ?? 1, near: 0.2, far: 120 });
    this.world.addLights({ sky: 0xfff3e0, ground: 0xff9a5a, ambient: 1.75, intensity: 2.0, dir: [-0.45, 1, 0.65], extent: 14 });
    this.world.scene.add(this.room);
    const blobTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 64;
      const g = c.getContext('2d')!;
      const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
      gr.addColorStop(0, 'rgba(20,8,30,0.62)'); gr.addColorStop(0.65, 'rgba(20,8,30,0.32)'); gr.addColorStop(1, 'rgba(20,8,30,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx;
    })();
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false }));
    this.blob.renderOrder = 2;
    this.world.scene.add(this.blob);
    this.dust = new Puffs(this.world.scene, new THREE.IcosahedronGeometry(0.5, 0), 60);
    this.sparks = new Puffs(this.world.scene, new THREE.OctahedronGeometry(0.5, 0), 60, true);
  }

  // ---------------------------------------------------------------- building a room

  /** Clears the last room and builds this one (furniture, walls, floor, teddies, cookies, family). */
  build(sim: Sim, withHero = true): void {
    this.clearRoom();
    const L = sim.level, room = L.room, look = HOME_LOOK[homeOf(roomNumber(room))];
    this.level = L;
    this.world.scene.background = new THREE.Color(look.sky);
    const paintWall = { _defaultMat: look.wall };
    const paintSoft = { carpet: look.cushion };
    const paintRug = { carpet: look.rug, carpetDarker: shade(look.rug, -0.25) };
    const batch = new StaticBatch();
    const m = new THREE.Matrix4();
    const W = L.W, D = L.D;
    // walls: the back wall (windows, maybe the door) and the two sides (the door on the right)
    const backCount = room.w, sideCount = room.d;
    for (let i = 0; i < backCount; i++) {
      const door = room.exit.side === 'back' && Math.abs(room.exit.at - (1 + i * 2)) < 0.01;
      const nm = door ? 'wallDoorway' : room.windows.includes(i) ? 'wallWindow' : 'wall';
      batch.add(nm, pieceMatrix(1 + i * 2, 0, -0.07, 0, 1, m), paintWall);
    }
    for (let i = 0; i < sideCount; i++) {
      const z = 1 + i * 2;
      batch.add('wall', pieceMatrix(-0.07, 0, z, 1, 1, m), paintWall);
      const door = room.exit.side === 'right' && Math.abs(room.exit.at - z) < 0.01;
      batch.add(door ? 'wallDoorway' : 'wall', pieceMatrix(W + 0.07, 0, z, 3, 1, m), paintWall);
    }
    // the walls go on up past the frame (two more plain rows), so no empty sky shows over the back
    // wall in a tall portrait frame; a picture rail in the trim colour marks the room's height
    const WALL_H = 1.29 * K;
    const upper = new StaticBatch();
    for (let row = 1; row <= 2; row++) {
      const y = row * WALL_H;
      for (let i = 0; i < backCount; i++) upper.add('wall', pieceMatrix(1 + i * 2, y, -0.07, 0, 1, m), paintWall);
      for (let i = 0; i < sideCount; i++) {
        upper.add('wall', pieceMatrix(-0.07, y, 1 + i * 2, 1, 1, m), paintWall);
        upper.add('wall', pieceMatrix(W + 0.07, y, 1 + i * 2, 3, 1, m), paintWall);
      }
    }
    upper.painted(new THREE.BoxGeometry(W, 0.12, 0.12).translate(W / 2, WALL_H, 0.02), look.trim);
    upper.painted(new THREE.BoxGeometry(0.12, 0.12, D).translate(0.02, WALL_H, D / 2), look.trim);
    upper.painted(new THREE.BoxGeometry(0.12, 0.12, D).translate(W - 0.02, WALL_H, D / 2), look.trim);
    // (no shadows from the upper walls: the low sun would lay their shade over the back wall)
    this.own.push(upper.build(this.room, false).geometry);
    // the front edge of the floor (the room seen like a doll's house) and a dark base around it
    const edge = new THREE.BoxGeometry(W + 0.3, 0.7, 0.3).translate(W / 2, -0.35, D + 0.15);
    batch.painted(edge, 0x8a5a36);
    // its sides, and the floor of the house around the room (no empty backdrop at the frame's corners)
    batch.painted(new THREE.BoxGeometry(0.3, 0.7, D + 0.3).translate(-0.15, -0.35, D / 2), 0x8a5a36);
    batch.painted(new THREE.BoxGeometry(0.3, 0.7, D + 0.3).translate(W + 0.15, -0.35, D / 2), 0x8a5a36);
    batch.painted(new THREE.PlaneGeometry(W + 60, D + 40).rotateX(-Math.PI / 2).translate(W / 2, -0.7, D / 2 + 14), 0x5e3a26);
    const skirt = new THREE.BoxGeometry(W + 0.3, 0.06, 0.32).translate(W / 2, 0.0, D + 0.15);
    batch.painted(skirt, 0xc8945a);
    // the door's frame in the exit's opening, and the doormat
    const g = goalZone(room);
    if (room.exit.side === 'right') {
      batch.add('doorwayFront', pieceMatrix(W - 0.02, 0, room.exit.at, 3, 1, m));
      batch.add('rugDoormat', pieceMatrix(W - 0.7, 0.1, room.exit.at, 1, 1.2, m));
    } else {
      batch.add('doorwayFront', pieceMatrix(room.exit.at, 0, 0.02, 0, 1, m));
      batch.add('rugDoormat', pieceMatrix(room.exit.at, 0.1, 0.7, 0, 1.2, m));
    }
    void g;
    // furniture: still pieces into the batch, movers and boxes as their own meshes
    L.pieces.forEach((p, i) => {
      const def = p.def;
      const paint = p.kind === 'soft' ? paintSoft : p.kind === 'rug' ? paintRug : undefined;
      const y = def.y ?? 0;
      if (p.mover || p.kind === 'crumble') {
        const mesh = new THREE.Mesh(furnGeo(def.m, paint), furnMat());
        mesh.castShadow = true; mesh.receiveShadow = true;
        const g2 = new THREE.Group();
        g2.add(mesh);
        mesh.rotation.y = (def.r ?? 0) * Math.PI / 2;
        mesh.scale.setScalar(K * p.scale);
        g2.position.set(p.x, y, p.z);
        this.room.add(g2);
        this.dyn.push({ i, mesh: g2, base: new THREE.Vector3(p.x, y, p.z), r: def.r ?? 0, s: p.scale });
        return;
      }
      batch.add(def.m, pieceMatrix(p.x, y, p.z, def.r ?? 0, p.scale, m), paint);
    });
    this.own.push(batch.build(this.room).geometry);
    // the glowing floor
    this.lava = lavaMaterial();
    const lg = new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2).translate(W / 2, 0, D / 2);
    const lava = new THREE.Mesh(lg, this.lava);
    this.room.add(lava);
    this.own.push(lg, this.lava);
    // teddies
    const bearGeo = furnGeo('bear', BEAR_PAINT);
    L.teddies.forEach((tp) => {
      const b = new THREE.Mesh(bearGeo, furnMat());
      b.castShadow = true;
      b.scale.setScalar(K * 0.75);
      b.position.set(tp.x, tp.y, tp.z);
      this.room.add(b);
      this.teddies.push(b);
    });
    // cookies
    if (L.cookies.length) {
      const cg = new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16).rotateX(Math.PI / 2);
      this.cookieTex ??= cookieTexture();
      const face = new THREE.MeshLambertMaterial({ map: this.cookieTex, emissive: 0x3a1a06 });
      const rim = new THREE.MeshLambertMaterial({ color: 0xc8823a, emissive: 0x3a1a06 });
      const cm = [rim, face, face];
      this.own.push(face, rim);
      this.cookies = new THREE.InstancedMesh(cg, cm, L.cookies.length);
      this.cookies.castShadow = true;
      this.cookies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.room.add(this.cookies);
      this.own.push(cg, this.cookies);
    }
    // the hero and the family at the door
    if (withHero) {
      this.hero = new Figure(this.scene, HERO_LOOK[playerCharacter()]);
      this.hero.play('idle');
      this.room.add(this.hero.root);
    }
    const looks = familyLooks();
    const doorX = room.exit.side === 'right' ? W - 0.9 : room.exit.at, doorZ = room.exit.side === 'right' ? room.exit.at : 0.9;
    looks.forEach((lk, k) => {
      const f = new Figure(this.scene, { ...lk, h: lk.h * (k === 1 ? 0.92 : 1.02) });
      const side = k === 0 ? -0.62 : 0.62;
      if (room.exit.side === 'right') { f.root.position.set(doorX - 0.1, 0.1, doorZ + side); f.root.rotation.y = -Math.PI / 2 + side * 0.4; }
      else { f.root.position.set(doorX + side, 0.1, doorZ + 0.1); f.root.rotation.y = side * -0.4; }
      f.play('idle');
      f.mixer.update(k * 0.4);
      this.room.add(f.root);
      this.family.push(f);
    });
    this.world.sun && (this.world.sun.shadow.camera.updateProjectionMatrix());
    this.snap(sim);
  }

  private clearRoom(): void {
    this.hero?.dispose();
    for (const f of this.family) f.dispose();
    this.hero = null;
    this.family = [];
    // what this room made for itself (merged geometry, the floor, the cookies) is freed now; the
    // shared furniture geometry and material stay for the next room
    for (const r of this.own) r.dispose();
    this.own = [];
    this.room.clear();
    this.dyn = [];
    this.teddies = [];
    this.cookies = null;
    this.lava = null;
    this.dust.clear();
    this.sparks.clear();
  }

  // ---------------------------------------------------------------- every frame

  /** Puts the camera on the hero at once. */
  snap(sim: Sim): void {
    this.camMode = 'follow';
    const [p, l] = this.followTarget(sim);
    this.camPos.copy(p); this.camLook.copy(l);
    this.sync(sim, 0);
  }

  private followTarget(sim: Sim): [THREE.Vector3, THREE.Vector3] {
    const L = sim.level, h = sim.hero;
    const land = this.land;
    const W = L.W, D = L.D;
    // the look point: the hero, a little ahead where it runs, kept inside the room
    const ax = Phaser.Math.Clamp(h.x + h.vx * 0.25, land ? 3 : 1.5, W - (land ? 3 : 1.5));
    // (never too close to the back wall: the sky over it would fill the top of the frame, most of
    // all in a tall portrait frame)
    const zMin = Math.min(D / 2, land ? 2.4 : 3.4);
    const az = Phaser.Math.Clamp(h.z + h.vz * 0.15, zMin, Math.max(zMin, D - (land ? 1 : 2)));
    const ay = Math.max(0, h.y) * 0.75 + 0.5;
    const look = new THREE.Vector3(Math.min(Math.max(ax, W / 2 - Math.max(0, W / 2 - (land ? 5 : 1.5))), W / 2 + Math.max(0, W / 2 - (land ? 5 : 1.5))), ay, az - 0.4);
    const off = land ? new THREE.Vector3(0, 6.2, 7.4) : new THREE.Vector3(0, 8.4, 5.8);
    return [look.clone().add(off), look];
  }

  /** Draws the sim: furniture, pickups, the hero with its clip, the camera. */
  sync(sim: Sim, dt: number, events: SimEvent[] = []): void {
    this.t += dt;
    const L = sim.level;
    if (this.lava) this.lava.uniforms.uTime.value = this.t;
    // moving pieces and boxes
    for (const d of this.dyn) {
      const ps = sim.s.pieces[d.i];
      d.mesh.position.set(d.base.x + ps.ox, d.base.y, d.base.z + ps.oz);
      if (L.pieces[d.i].kind === 'crumble') {
        const shake = ps.cr === 1 ? Math.sin(this.t * 60) * 0.04 : 0;
        d.mesh.position.x += shake;
        const goneK = ps.cr === 2 || ps.cr === 3 ? 0 : 1;
        const cur = d.mesh.scale.y;
        const target = goneK;
        d.mesh.scale.y = cur + (target - cur) * Math.min(1, dt * (target > cur ? 8 : 14));
        d.mesh.scale.x = d.mesh.scale.z = 0.6 + 0.4 * d.mesh.scale.y;
        d.mesh.visible = d.mesh.scale.y > 0.03;
      } else if (L.pieces[d.i].mover && (L.pieces[d.i].def.m === 'chairDesk')) {
        // a rolling chair turns a little as it rolls
        (d.mesh.children[0] as THREE.Object3D).rotation.y = (d.r * Math.PI) / 2 + Math.sin(this.t * 1.3 + d.i) * 0.25;
      }
    }
    // teddies spin and bob; picked ones shrink away
    this.teddies.forEach((b, i) => {
      const got = sim.s.teddies[i];
      const tp = L.teddies[i];
      b.rotation.y = Math.sin(this.t * 1.6 + i) * 0.6;
      b.position.y = tp.y + 0.05 + Math.abs(Math.sin(this.t * 2.4 + i)) * 0.08;
      if (got) {
        const s = b.scale.x - dt * 6;
        b.scale.setScalar(Math.max(0, s));
        b.position.y += (1 - s / (K * 0.75)) * 0.8;
        b.visible = s > 0.02;
      }
    });
    if (this.cookies) {
      const mm = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3();
      L.cookies.forEach((c, i) => {
        const got = sim.s.cookies[i];
        q.setFromAxisAngle(UP, this.t * 2.2 + i * 0.7);
        const s = got ? 0 : 1;
        mm.compose(v.set(c.x, c.y + Math.sin(this.t * 3 + i) * 0.06, c.z), q, sc.set(s, s, s));
        this.cookies!.setMatrixAt(i, mm);
      });
      this.cookies.instanceMatrix.needsUpdate = true;
    }
    for (const e of events) this.onEvent(sim, e);
    this.drawHero(sim, dt);
    for (const f of this.family) f.update(dt);
    this.dust.update(dt, 0);
    this.sparks.update(dt, 4);
    this.camera(sim, dt);
  }

  private drawHero(sim: Sim, dt: number): void {
    const f = this.hero;
    const h = sim.hero;
    if (!f) { this.blob.visible = false; return; }
    f.root.position.set(h.x, h.y, h.z);
    const speed = Math.hypot(h.vx, h.vz);
    let turnTo = h.face;
    if (h.state === 'clear') turnTo = Math.atan2(0, 1);
    let diff = turnTo - f.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    f.root.rotation.y += diff * Math.min(1, dt * 12);
    // clips: crouch after a hard landing, jump in the air, run or walk by speed (rate by speed)
    if (this.crouchT > 0) this.crouchT -= dt;
    if (h.state === 'hot') {
      f.play('jump', 0.05);
      f.root.position.y = h.y + Math.abs(Math.sin(h.st * 22)) * 0.25;
      f.root.position.x += Math.sin(h.st * 40) * 0.03;
    } else if (h.state === 'hop') {
      f.play('jump', 0.1);
      this.hopSpin += dt * 10;
    } else if (h.state === 'clear') {
      f.play(Math.floor(h.st / 0.55) % 2 === 0 ? 'jump' : 'idle', 0.1);
      f.root.position.y = h.y + Math.max(0, Math.sin(h.st * 5.7)) * 0.35;
    } else if (!h.grounded) {
      f.play('jump', 0.12);
    } else if (this.crouchT > 0) {
      f.play('crouch', 0.06);
    } else if (speed > 3.2) {
      f.play('run', 0.15); f.setRate(speed / 4.6);
    } else if (speed > 0.35) {
      f.play('walk', 0.15); f.setRate(Math.max(0.6, speed / 1.9));
    } else {
      f.play('idle', 0.2); f.setRate(1);
    }
    // blinking while safe after hot feet
    f.root.visible = !(h.invuln > 0 && Math.floor(h.invuln * 12) % 2 === 0);
    f.update(dt);
    // the shadow on whatever is under the feet
    const sup = sim.supportAt(h.x, h.z, -1, h.y + 0.02);
    const gy = sup ? sup.top : 0;
    const height = Math.max(0, h.y - gy);
    const s = Math.max(0.35, 0.95 - height * 0.18);
    this.blob.visible = h.state !== 'hot';
    this.blob.position.set(h.x, gy + 0.015, h.z);
    this.blob.scale.set(s, 1, s);
    (this.blob.material as THREE.MeshBasicMaterial).opacity = Math.max(0.35, 1 - height * 0.15);
  }

  private onEvent(sim: Sim, e: SimEvent): void {
    const h = sim.hero;
    switch (e.e) {
      case 'jump': this.dustRing(h.x, h.y, h.z, 6, 0.9); break;
      case 'land':
        if (e.v > 7.5) this.crouchT = 0.28;
        if (e.v > 4) this.dustRing(h.x, h.y, h.z, e.v > 7 ? 10 : 6, e.v > 7 ? 1.6 : 1.1);
        break;
      case 'bed': this.dustRing(h.x, h.y, h.z, 12, 2.2, 0xfff2e0); this.crouchT = 0; break;
      case 'soft': this.dustRing(h.x, h.y, h.z, 7, 1.2, 0xffe8f0); break;
      case 'hot':
        for (let i = 0; i < 16; i++) {
          const a = Math.random() * Math.PI * 2, r = Math.random() * 0.4;
          this.dust.add(h.x + Math.cos(a) * r, 0.1, h.z + Math.sin(a) * r, Math.cos(a) * 0.6, 1.2 + Math.random() * 1.6, Math.sin(a) * 0.6, 0.9 + Math.random() * 0.5, 0.22 + Math.random() * 0.12, i % 3 === 0 ? 0xffd070 : 0xdcd6e0, 2.2);
        }
        for (let i = 0; i < 10; i++) this.sparks.add(h.x, 0.2, h.z, (Math.random() - 0.5) * 3, 2 + Math.random() * 3, (Math.random() - 0.5) * 3, 0.6, 0.12, 0xff8a2a, 0.2);
        break;
      case 'safe': this.sparkle(h.x, h.y + 0.6, h.z, 10, 0x9fe8ff); break;
      case 'cookie': { const c = sim.level.cookies[e.i]; this.sparkle(c.x, c.y, c.z, 8, 0xffd070); break; }
      case 'teddy': { const c = sim.level.teddies[e.i]; this.sparkle(c.x, c.y + 0.5, c.z, 22, 0xffe070); this.sparkle(c.x, c.y + 0.5, c.z, 10, 0xff8ad0); break; }
      case 'crumble': {
        const p = sim.level.pieces[e.p], ps = sim.s.pieces[e.p];
        for (let i = 0; i < 12; i++) this.dust.add(p.x + ps.ox + (Math.random() - 0.5) * p.w, 0.2 + Math.random() * p.h * 0.6, p.z + ps.oz + (Math.random() - 0.5) * p.d, (Math.random() - 0.5) * 2, 0.6 + Math.random(), (Math.random() - 0.5) * 2, 0.7, 0.18, 0xc89a62, 1.2);
        break;
      }
      case 'back': { const p = sim.level.pieces[e.p]; this.sparkle(p.x, p.h * 0.6, p.z, 8, 0xffffff); break; }
      case 'clear':
        for (const f of this.family) f.play('jump', 0.1);
        this.sparkle(h.x, h.y + 1, h.z, 30, 0xffe070);
        break;
    }
  }

  /** Family cheering on the clear: hop in turns. */
  cheer(t: number): void {
    this.family.forEach((f, k) => {
      const ph = (t * 1.8 + k * 0.5) % 1;
      if (ph < 0.05) f.play('jump', 0.05, true);
      f.root.position.y = 0.1 + Math.max(0, Math.sin(ph * Math.PI * 2)) * 0.25;
    });
  }

  dustRing(x: number, y: number, z: number, n: number, speed: number, color = 0xf4ead8): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      this.dust.add(x + Math.cos(a) * 0.2, y + 0.06, z + Math.sin(a) * 0.2, Math.cos(a) * speed, 0.25 + Math.random() * 0.3, Math.sin(a) * speed, 0.45 + Math.random() * 0.2, 0.11 + Math.random() * 0.05, color, 1.4);
    }
  }

  sparkle(x: number, y: number, z: number, n: number, color: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, u = Math.random() * 2 - 1;
      const sp = 1.6 + Math.random() * 2.4;
      this.sparks.add(x, y, z, Math.cos(a) * Math.sqrt(1 - u * u) * sp, Math.abs(u) * sp + 1, Math.sin(a) * Math.sqrt(1 - u * u) * sp, 0.5 + Math.random() * 0.3, 0.09 + Math.random() * 0.05, color, 0.2);
    }
  }

  private camera(sim: Sim, dt: number): void {
    const cam = this.world.camera;
    let pos: THREE.Vector3, look: THREE.Vector3;
    if (this.camMode === 'follow') [pos, look] = this.followTarget(sim);
    else { pos = this.freePos; look = this.freeLook; }
    const k = dt <= 0 ? 1 : 1 - Math.exp(-dt * (this.camMode === 'follow' ? 4.5 : 3));
    this.camPos.lerp(pos, k);
    this.camLook.lerp(look, k);
    cam.position.copy(this.camPos);
    cam.lookAt(this.camLook);
    if (this.shakeK > 0) {
      this.shakeK = Math.max(0, this.shakeK - dt * 1.6);
      const a = this.shakeK * 0.6;
      cam.position.x += (Math.random() - 0.5) * a; cam.position.y += (Math.random() - 0.5) * a;
    }
    this.world.followSun(new THREE.Vector3(this.camLook.x, 0, this.camLook.z));
  }

  /** Looks from `pos` at `look`; `snap` puts the camera there at once (else it glides there). */
  freeCam(pos: THREE.Vector3, look: THREE.Vector3, snap = false): void {
    this.camMode = 'free';
    this.freePos.copy(pos);
    this.freeLook.copy(look);
    if (snap) { this.camPos.copy(pos); this.camLook.copy(look); }
  }

  /** A short camera shake (0..1). */
  shake(k: number): void { this.shakeK = Math.max(this.shakeK, k); }

  /** Back to the hero (the camera glides over). */
  follow(): void { this.camMode = 'follow'; }

  /**
   * The home map's preview: the whole room seen in one region of the screen (the projection shifted
   * there), panning slowly along it when the room is wider than the region.
   */
  preview(sim: Sim, t: number, r: { cx: number; cy: number; w: number }, snap = false): void {
    const cam = this.world.camera, W = this.scene.scale.width;
    this.aim(r.cx, r.cy);
    const halfK = Math.tan((cam.fov * Math.PI) / 360) * cam.aspect;
    const frac = r.w / W;
    const L = sim.level;
    const dist = Math.min((L.W + 4) / (2 * halfK * frac), this.land ? 25 : 21);
    const seen = 2 * halfK * frac * dist;
    const pan = Math.max(0, (L.W + 1 - seen) / 2);
    const look = new THREE.Vector3(L.W / 2 + Math.sin(t * 0.3) * pan, 0.4, L.D * 0.52);
    const pos = look.clone().addScaledVector(PREVIEW_DIR, dist);
    this.freeCam(pos, look, snap);
  }

  /** Shifts the projection so the look point lands at (x, y) on the screen. */
  aim(x: number, y: number): void {
    const W = this.scene.scale.width, H = this.scene.scale.height;
    this.world.camera.setViewOffset(W, H, W / 2 - x, H / 2 - y, W, H);
  }

  /** The projection back in the middle of the screen (leaving the map). */
  centre(): void { this.world.camera.clearViewOffset(); }

  /** Screen position of a point (popups over the hero, teddies). */
  toScreen(x: number, y: number, z: number): { x: number; y: number } {
    const p = this.world.toScreen(new THREE.Vector3(x, y, z));
    return { x: p.x, y: p.y };
  }

  heroScreen(sim: Sim): { x: number; y: number } { const h = sim.hero; return this.toScreen(h.x, h.y + HERO_H + 0.2, h.z); }

  /** Compiles the room's shaders now, so the first frame of play does not stall. */
  warm(): void { this.world.renderer.compile(this.world.scene, this.world.camera); }

  dispose(): void { this.clearRoom(); this.cookieTex?.dispose(); this.cookieTex = null; }
}

export const roomNumber = (room: RoomDef): number => room.n ?? 1;

function shade(c: number, k: number): number {
  const col = new THREE.Color(c);
  col.offsetHSL(0, 0, k * 0.5);
  return col.getHex();
}

void BOX; void footprint;
