// Purple Sector: the cars as they look: the studio's own open-wheel model in six liveries (carskin.ts),
// wheels that steer and roll, three levels of detail, blob shadows, the rear light, a driver whose gloved
// hands turn the steering wheel (driver.ts) and the display on it.
import Phaser from 'phaser';
import { t } from '@core';
import { THREE, model, type World3D } from '@core/three';
import { carbon, lacquer, rubber, wheelFace, type Skin } from './carskin';
import { TEAMS, TYRE, clamp } from './defs';
import { Arms, TILT, WHEEL } from './driver';
import { paint, tex } from './kit';
import { Mirrors } from './mirrors';
import { TAIL_GONE, sideOf, wingGone, type Parts } from './damage';
import type { Car } from './race';
import { MIRRORED } from './rain';
import { LOCK as TURN, adrift } from './body';
import { Springs } from './springs';
import type { Track } from './track';
import { REAR_WING, Wreck, rearWing, wingHalf, wingless } from './wreck';

/** Axles, tyre radii and half tracks (tools/purple-sector/car/body.py). */
const FRONT = { l: 1.72, r: 0.358, w: 0.812 }, REAR = { l: -1.62, r: 0.360, w: 0.772 };
/** How far the steering wheel turns at full lock, in radians. */
const LOCK = 0.98;
/** How far a wheel on a bent suspension leans in at the top. */
const LEAN = 0.2;
/** Wheels of one kind that crews may carry at once. */
const HANDS = 8;

/** How crooked it sits on a bent suspension. */
const CROOK = 0.36;

/** What the display on the steering wheel says; `clock` in the colour `tone`. */
export interface Dash { gear: string; speed: number; /** 0..1 */ rev: number; clock: string; tone: string; lap: string; place: string; tyre: string; tyreColor: string; wear: number; charge: number; wing: boolean }

interface Look { root: THREE.Object3D; bodies: THREE.Object3D[]; flap: THREE.Object3D; near: THREE.Object3D; head: THREE.Object3D; wheel: THREE.Object3D; arms: Arms | null; crew: THREE.Object3D; chest: THREE.Object3D; lamp: THREE.Object3D; skin: Skin; spin: number; /** Where the front wheels point. */ aim: number; turn: number; roll: number; pitch: number; ride: Springs; /** On the jacks: how far up, and how far the nose is higher. */ up: number; tip: number; /** The wings gone (front: 1 left half, 2 right half; rear: 4), the wheel gone, and how the body hangs on what is broken. */ wing: number; lost: number; dip: number; list: number }
/** How far a corner sinks: on a tyre without air, on the ground without a wheel. */
const sunk = (p: Parts, i: number): number => (p.lost === i ? 0.17 : p.air[i] * 0.045 + p.bent[i] * 0.02);
/** What is gone of the wings: halves of the front one (1 left, 2 right), the rear one (4). */
export const halves = (p: Parts): number => { const n = wingGone(p); return (n === 2 ? 3 : n === 1 ? (p.side > 0 ? 1 : 2) : 0) + (p.tail >= TAIL_GONE ? 4 : 0); };
const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), M3 = new THREE.Matrix4(), S3 = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
/** Paint goes by the place on the car: corners get uv = (length, height), from their positions. */
function place(src: THREE.Object3D): void {
  for (const m of meshes(src)) { const g = m.geometry; if (g.getAttribute('uv') || !/^(paint|helmet)/.test((m.material as THREE.Material).name)) continue; let o: THREE.Object3D | null = m; let y = 0, z = 0; for (; o && o !== src; o = o.parent) { y += o.position.y; z += o.position.z; } const p = g.getAttribute('position'), uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getZ(i) + z; uv[i * 2 + 1] = p.getY(i) + y; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
}
const meshes = (o: THREE.Object3D): THREE.Mesh[] => { const r: THREE.Mesh[] = []; o.traverse((q) => { if ((q as THREE.Mesh).isMesh) r.push(q as THREE.Mesh); }); return r; };

export class CarViews {
  readonly looks: Look[] = [];
  private wheels: THREE.InstancedMesh[] = []; /** The fins over the front tyres, left and right: they steer but do not roll. */ private guards: THREE.InstancedMesh[] = []; private spins: THREE.InstancedBufferAttribute[] = []; private blobs: THREE.InstancedMesh; /** Where each tyre touches the road: the darkest place under a car, whatever the sun does. */ private feet: THREE.InstancedMesh; private col = new THREE.Color();
  private screen: THREE.CanvasTexture | null = null; private shown = '';
  /** The player's car, seen from its cockpit: only what the driver sees. */
  cockpit = false;
  /** Nobody in the player's car: its driver stands beside it. */ empty = false;

  /** Cars with their crew at work: which wheels are off, how far each end is on its jack, the new wheels on. */ readonly work = new Map<number, { bare: readonly boolean[]; front: number; rear: number; sound: boolean }>(); /** Wheels in somebody's hands. */ readonly carried: { m: THREE.Matrix4; rear: boolean; tyre: Car['tyre']; near: boolean }[] = []; /** New halves of a front wing in somebody's hands (side: 1 left). */ readonly spare: { car: number; side: 1 | -1; m: THREE.Matrix4 }[] = []; private spares = new Map<string, THREE.Group>();
  /** What came off the cars. */
  readonly wreck: Wreck; private weave!: THREE.Material; private src!: THREE.Object3D; private shapes = new Map<string, THREE.BufferGeometry>(); private store = new THREE.Object3D();
  /** Half a front wing on its own. */
  private half(side: 1 | -1, coat: THREE.Material): THREE.Group {
    const g = new THREE.Group(); meshes(this.src.getObjectByName('body1')!).forEach((m, i) => { const name = (m.material as THREE.Material).name; if (!/^(paint|carbon)/.test(name)) return; const q = this.shape(`half|${i}|${side > 0 ? 1 : 2}`, () => wingHalf(m.geometry, side) ?? new THREE.BufferGeometry()); if (!q.index) return; const o = new THREE.Mesh(q, name.startsWith('paint') ? coat : this.weave); o.castShadow = !this.low; g.add(o); }); return g;
  }
  /** The rear wing on its own, its flap with it. */
  private tail(k: Look): THREE.Mesh[] {
    const r: THREE.Mesh[] = []; meshes(this.src.getObjectByName('body1')!).forEach((m, i) => { const name = (m.material as THREE.Material).name; if (!/^(paint|carbon)/.test(name)) return; const q = this.shape(`tail|${i}`, () => rearWing(m.geometry) ?? new THREE.BufferGeometry()); if (q.index) r.push(new THREE.Mesh(q, name.startsWith('paint') ? k.skin.mid : this.weave)); }); return r;
  }
  /** Cuts one piece ahead of time, so the first crash does not wait for it. Once a frame, while the cars stand on the grid. */
  ready(): void {
    if (!this.cuts) {
      const c: (() => void)[] = this.cuts = []; const solid = (m: THREE.Mesh): boolean => /^(paint|carbon)/.test((m.material as THREE.Material).name);
      meshes(this.src.getObjectByName('body1')!).forEach((m, i) => { if (!solid(m)) return; c.push(() => { this.shape(`tail|${i}`, () => rearWing(m.geometry) ?? new THREE.BufferGeometry()); }); for (const n of [1, 2]) c.push(() => { this.shape(`half|${i}|${n}`, () => wingHalf(m.geometry, n === 1 ? 1 : -1) ?? new THREE.BufferGeometry()); }); });
      for (const gone of [4, 1, 2, 3]) this.looks[0].bodies.forEach((_, lod) => meshes(this.src.getObjectByName('body' + lod)!).forEach((m, i) => { if (solid(m)) c.push(() => { this.shape(`${lod}|${i}|${gone}`, () => wingless(m.geometry, gone)); }); }));
      c.reverse();
    }
    this.cuts.pop()?.();
  }
  private cuts: (() => void)[] | null = null;
  private shape(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry { let g = this.shapes.get(key); if (!g) { this.shapes.set(key, g = make()); this.store.add(new THREE.Mesh(g, this.weave)); } return g; }
  /** Takes the wing's halves off a car (or puts a new wing on) and lets what broke off fly. */
  private dress(c: Car, k: Look, gone: number, seen: boolean): void {
    const fell = gone & ~k.wing; k.wing = gone;
    k.bodies.forEach((b, lod) => { const whole = meshes(this.src.getObjectByName('body' + lod)!); meshes(b).forEach((m, i) => { const name = (whole[i].material as THREE.Material).name; m.geometry = gone && /^(paint|carbon)/.test(name) ? this.shape(`${lod}|${i}|${gone}`, () => wingless(whole[i].geometry, gone)) : whole[i].geometry; }); });
    if (!seen) return; const vx = Math.sin(c.dir) * c.v, vz = Math.cos(c.dir) * c.v;
    if (fell & 4) { this.wreck.half(this.tail(k), 0, c.x, c.y, c.z, c.h, vx, vz, c.s, REAR_WING); this.wreck.burst(c.x - Math.sin(c.h) * 2.2, c.y + 0.4, c.z - Math.cos(c.h) * 2.2, vx, vz, c.s, this.low ? 7 : 14, TEAMS[c.team].main); }
    for (const bit of [1, 2]) {
      if (!(fell & bit)) continue; const side = bit === 1 ? 1 : -1, parts = this.half(side, k.skin.mid).children.slice() as THREE.Mesh[];
      this.wreck.half(parts, side, c.x, c.y, c.z, c.h, vx, vz, c.s); const sn = Math.sin(c.h), cs = Math.cos(c.h); this.wreck.burst(c.x + sn * 2.4 + cs * side * 0.5, c.y, c.z + cs * 2.4 - sn * side * 0.5, vx, vz, c.s, this.low ? 7 : 14, TEAMS[c.team].main);
    }
  }

  /** The player's mirrors: a live picture of the road behind, or (null) glass that reflects the surroundings. */
  mirrors: Mirrors | null = null; private glasses: THREE.Mesh[] = []; private chrome!: THREE.Material; private plain!: THREE.BufferGeometry;
  live(on: boolean): Mirrors | null {
    if (on === !!this.mirrors) return this.mirrors; const g = this.glasses[0]; if (!g) return null;
    if (on) { this.plain = g.geometry; this.mirrors = new Mirrors(this.low); g.geometry = Mirrors.fit(this.plain); g.material = this.mirrors.material; } else { g.geometry.dispose(); this.mirrors!.material.dispose(); this.mirrors = null; g.geometry = this.plain; g.material = this.chrome; }
    return this.mirrors;
  }

  /** Draws the display (only while the cockpit view shows it, only when it says something new). */
  display(d: Dash): void {
    const n = Math.round(d.rev * 15), full = n >= 15 && performance.now() % 160 < 80, key = [d.gear, d.speed, full ? -1 : n, d.clock, d.tone, d.lap, d.place, d.tyre, Math.round(d.wear * 20), Math.round(d.charge * 20), d.wing].join('|'), tx = this.screen; if (!tx || !this.cockpit || key === this.shown) return; this.shown = key;
    const c = (tx.image as HTMLCanvasElement).getContext('2d')!, W = 640, H = 384, top = Math.round(H * 0.14), h = H - top;
    const say = (s: string, x: number, y: number, size: number, col: string, room = 190, w = 900): void => { c.font = `${w} ${size}px "Exo 2", "Nunito", sans-serif`; const m = c.measureText(s).width; c.save(); c.translate(x, y); if (m > room) c.scale(room / m, 1); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, 0, 0); c.restore(); };
    // shift lights: green, red, purple; all of them flash at the limiter
    c.fillStyle = '#050608'; c.fillRect(0, 0, W, top);
    for (let i = 0; i < 15; i++) { const x = 34 + i * 40.9, lit = !full && i < n; c.beginPath(); c.arc(x, top / 2, 15, 0, 7); c.fillStyle = lit ? (i < 5 ? '#29ff7a' : i < 10 ? '#ff3344' : '#b45cff') : '#15171d'; c.fill(); if (lit) { c.beginPath(); c.arc(x, top / 2, 7, 0, 7); c.fillStyle = '#ffffffcc'; c.fill(); } }
    c.save(); c.translate(0, top); c.fillStyle = '#07090f'; c.fillRect(0, 0, W, h);
    c.fillStyle = '#2b3145'; for (const x of [208, 429]) c.fillRect(x, 10, 3, h - 74); c.fillRect(10, 124, 198, 3); c.fillRect(432, 124, 198, 3); c.fillRect(10, h - 60, W - 20, 3);
    say(d.gear, 320, 138, 260, n >= 14 ? '#d9b3ff' : '#ffffff', 200);
    say(String(d.speed), 108, 52, 96, '#ffffff'); say(t('hKmh'), 108, 104, 26, '#9aa3c2', 190, 700); say(d.place, 532, 54, 98, '#ffd95a'); say(t('hPos'), 532, 104, 25, '#9aa3c2', 190, 700);
    c.fillStyle = d.tone; c.globalAlpha = 0.22; c.fillRect(14, 134, 188, 126); c.globalAlpha = 1; say(d.clock, 108, 200, 66, d.tone, 176); say(d.lap, 532, 176, 76, '#ffffff'); say(t('hLap'), 532, 236, 25, '#9aa3c2', 190, 700);
    // the foot: the battery, the wing's lamp, the tyre with what is left of it
    const bar = (x: number, v: number, col: string): void => { c.fillStyle = '#1c2130'; c.fillRect(x, h - 44, 176, 32); c.fillStyle = col; c.fillRect(x, h - 44, 176 * clamp(v, 0, 1), 32); };
    say('E', 32, h - 27, 38, '#4fdcff'); bar(56, d.charge, d.charge > 0.2 ? '#3fd8ff' : '#ff7a3a'); say(d.tyre, 424, h - 27, 40, d.tyreColor); bar(450, 1 - d.wear, d.wear > 0.75 ? '#ff5a4a' : d.wear > 0.5 ? '#ffd34d' : '#3fe07f');
    c.fillStyle = d.wing ? '#1fbf62' : '#1c2130'; c.fillRect(250, h - 46, 140, 36); say(t('hWing'), 320, h - 26, 27, d.wing ? '#ffffff' : '#79809a', 124); c.restore(); tx.needsUpdate = true;
  }

  /** Another livery on a car (the garage). */
  repaint(i: number, team: number): void { this.cars[i].team = team; this.looks[i].skin.dress(TEAMS[team], this.cars[i].who.no); }

  private spook: { root: THREE.Object3D; wheels: THREE.Object3D[] } | null = null;
  /** The ghost of the best lap: the car as purple glass. */
  ghost(p: { x: number; y: number; z: number; h: number; pitch: number; spin: number } | null): void {
    if (!p) { if (this.spook) this.spook.root.visible = false; return; }
    if (!this.spook) {
      const src = model('ps-car', { shadows: false }), m = new THREE.MeshBasicMaterial({ color: 0xb884ff, vertexColors: true, transparent: true, opacity: 0.4 }), root = new THREE.Object3D(), wheels: THREE.Object3D[] = [];
      const add = (n: string): THREE.Object3D => { const o = src.getObjectByName(n)!.clone(true); o.traverse((q) => { if ((q as THREE.Mesh).isMesh) { (q as THREE.Mesh).material = m; q.castShadow = q.receiveShadow = false; q.renderOrder = 4; } }); return o; };
      root.add(add('body1')); for (const [n, g] of [['front1', FRONT], ['rear1', REAR]] as const) for (const left of [1, 0]) { const o = add(n); o.position.set(left ? g.w : -g.w, g.r, g.l); o.rotation.set(0, left ? 0 : Math.PI, 0, 'YXZ'); o.userData.side = left ? 1 : -1; wheels.push(o); root.add(o); }
      this.w.scene.add(root); this.spook = { root, wheels };
    }
    const g = this.spook; g.root.visible = true; g.root.position.set(p.x, p.y + 0.015, p.z); g.root.rotation.set(p.pitch, p.h, 0, 'YXZ'); for (const w of g.wheels) w.rotation.x = p.spin * (w.userData.side as number);
  }

  /** Less to draw: the plainer models start nearer; without the sun's shadows the patches under the cars get darker. */
  economy(low: boolean, dark: boolean): void { this.low = low; (this.blobs.material as THREE.MeshBasicMaterial).opacity = dark ? 0.85 : 0.62; }

  constructor(private w: World3D, game: Phaser.Game, private cars: Car[], private low: boolean, private track: Track) {
    this.wreck = new Wreck(w, track); this.store.visible = false; w.scene.add(this.store);
    const src = model('ps-car', { shadows: false }), part = (n: string): THREE.Object3D => src.getObjectByName(n)!, sc = w.scene; place(src); this.src = src;
    // materials all cars share
    const weave = carbon(low ? 4 : 8), soft = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05 }), glass = new THREE.MeshStandardMaterial({ color: 0xdfe6f0, roughness: 0.04, metalness: 1 }), red = new THREE.MeshBasicMaterial({ color: 0xff2030 }), face = new THREE.MeshStandardMaterial({ map: wheelFace(), roughness: 0.5, metalness: 0.1 }), off = new THREE.MeshStandardMaterial({ color: 0x07080c, roughness: 0.15 }), suitPic = tex(game, 'ps-suit', { linear: true, aniso: low ? 2 : 8 }); suitPic.flipY = false;
    this.chrome = glass; this.weave = weave; this.screen = paint(640, 384, () => undefined, { aniso: 8, flip: false }); const lit = new THREE.MeshBasicMaterial({ map: this.screen, toneMapped: false });
    cars.forEach((c) => {
      const big = c.human, skin = lacquer(TEAMS[c.team], c.who.no, big, low, suitPic), root = new THREE.Object3D();
      const by = (o: THREE.Object3D, lod: number): Record<string, THREE.Material> => ({ paint: lod === 2 ? skin.far : lod === 1 ? skin.mid : skin.body, helmet: skin.helmet, suit: skin.suit, carbon: weave, soft, glass, lamp: red, face, screen: big ? lit : off });
      const get = (n: string, lod = 0): THREE.Object3D => { const o = part(n).clone(true), k = by(o, lod); meshes(o).forEach((m) => { m.material = k[(m.material as THREE.Material).name.replace(/\.\d+$/, '')] ?? weave; m.castShadow = (big || !low) && n !== 'glass' && n !== 'lamp'; m.receiveShadow = lod < 2; }); return o; };
      const bodies = [0, 1, 2].map((i) => get('body' + i, i)), flap = get('flap0'), head = get('head'), wheel = get('wheel'), near = new THREE.Object3D(), lamp = get('lamp');
      bodies.forEach((b, i) => { b.visible = i === 1; root.add(b); }); wheel.position.copy(WHEEL); wheel.rotation.set(TILT, 0, 0); const arms = big ? new Arms(meshes(part('arms'))[0].geometry, skin.suit) : null; if (arms) { arms.mesh.castShadow = true; arms.mesh.receiveShadow = true; near.add(arms.mesh); }
      const crew = get('crew'); near.add(crew);
      const panes = get('glass'); if (big) this.glasses = meshes(panes); const chest = get('chest'); near.add(wheel, chest, panes); lamp.visible = false; root.add(flap, head, near, lamp); sc.add(root); this.looks.push({ root, bodies, flap, near, head, wheel, arms, crew, chest, lamp, skin, spin: 0, aim: 0, turn: 0, roll: 0, pitch: 0, ride: new Springs(), up: 0, tip: 0, wing: 0, lost: -1, dip: 0, list: 0 });
    });
    // wheels: front and rear, near and far, all cars in four draw calls
    const wm = rubber();
    for (const n of ['front0', 'rear0', 'front1', 'rear1']) { const g = meshes(part(n))[0].geometry.clone(), spin = new THREE.InstancedBufferAttribute(new Float32Array((cars.length * 2 + HANDS) * 2), 2); g.setAttribute('spin', spin); const i = new THREE.InstancedMesh(g, wm, cars.length * 2 + HANDS); i.castShadow = !low || n.endsWith('0'); i.receiveShadow = true; i.frustumCulled = false; for (let q = 0; q < cars.length * 2 + HANDS; q++) i.setColorAt(q, this.col.set(0xffffff)); this.wheels.push(i); this.spins.push(spin); sc.add(i); }
    for (const n of ['guard0', 'guard1']) { const i = new THREE.InstancedMesh(meshes(part(n))[0].geometry, weave, cars.length); i.castShadow = !low; i.receiveShadow = true; i.frustumCulled = false; this.guards.push(i); sc.add(i); }
    const blob = paint(128, 256, (c) => { const g = c.createRadialGradient(64, 128, 10, 64, 128, 64); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(0.62, 'rgba(0,0,0,.72)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.translate(0, -128); c.scale(1, 2); c.fillStyle = g; c.fillRect(0, 0, 128, 256); c.restore(); });
    this.blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.7, 6.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0.62, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), cars.length); this.blobs.frustumCulled = false; this.blobs.renderOrder = 8; sc.add(this.blobs);
    // under each tyre: black over the width of the tread where rubber and road meet, then the shade of the round tyre that ends a hand's breadth outside it
    const foot = paint(64, 64, (c) => { const px = c.createImageData(64, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const u = Math.abs((x + 0.5) / 32 - 1), v = Math.abs((y + 0.5) / 32 - 1), a = clamp((1 - u) / 0.44, 0, 1) ** 1.3 * (0.42 * Math.exp(-((v / 0.13) ** 4)) + 0.58 * Math.exp(-((v / 0.46) ** 2))) * clamp((1 - v) / 0.3, 0, 1); px.data[(y * 64 + x) * 4 + 3] = a * 252; } c.putImageData(px, 0, 0); });
    this.feet = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: foot, transparent: true, depthWrite: false, color: 0x000000, opacity: 0.92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), cars.length * 4); this.feet.frustumCulled = false; this.feet.renderOrder = 9; sc.add(this.feet);
    for (const o of [...this.looks.map((k) => k.root), ...this.wheels, ...this.guards]) o.traverse((q) => q.layers.enable(MIRRORED));
  }

  /** A wheel comes off. */
  private shed(c: Car, corner: number, seen: boolean): void { if (!seen) return; const rear = corner > 1, g = rear ? REAR : FRONT, sd = sideOf(corner), sn = Math.sin(c.h), cs = Math.cos(c.h), x = c.x + sn * g.l + cs * sd * g.w, z = c.z + cs * g.l - sn * sd * g.w, v = Math.max(c.v, 6), vx = Math.sin(c.dir) * v, vz = Math.cos(c.dir) * v; this.wreck.wheel(c.id, rear, g.r, sd, x, c.y, z, c.h, vx, vz, c.s); this.wreck.burst(x, c.y, z, vx, vz, c.s, this.low ? 8 : 16, TEAMS[c.team].main); }

  /** A wheel's place: at (x, y, z), steered and leaning, squashed when it has no air, rolled by `spin`. */
  private hub(x: number, y: number, z: number, yaw: number, lean: number, air: number, spin: number): THREE.Matrix4 { return M2.compose(P.set(x, y, z), Q.setFromEuler(E.set(0, yaw, lean, 'YZX')), S3.set(1 + air * 0.09, 1 - air * 0.13, 1 + air * 0.05)).multiply(M3.makeRotationX(spin)); }

  /** The car's body as it stands now (its tilt from the last update, its place from the present one): what is bolted to it moves with this. */
  frame(i: number, slope: number, out: THREE.Matrix4): THREE.Matrix4 { const c = this.cars[i], k = this.looks[i]; return out.compose(P.set(c.x, c.y + 0.012 + k.ride.heave + k.up, c.z), Q.setFromEuler(E.set(-Math.atan(slope) + k.pitch - k.ride.nose + k.dip - k.tip, c.h, k.roll + k.ride.side + k.list, 'YXZ')), ONE); }

  /** `zoom`: 1 for a 60° lens, smaller when the camera looks closer (the far models come in later). */
  update(dt: number, eye: THREE.Vector3, zoom: number, slope: (s: number) => number, wet: number, night: boolean): void {
    const near0 = this.low ? 5.5 : 15, used = [0, 0, 0, 0]; let finL = 0, finR = 0, feet = 0; this.wreck.update(dt);
    this.cars.forEach((c, i) => {
      const k = this.looks[i], far = Math.hypot(c.x - eye.x, c.z - eye.z), shown = far < 900 && !c.gone, p = c.parts, gone = halves(p);
      if (gone !== k.wing) this.dress(c, k, gone, far < 160);
      if (p.lost !== k.lost) { if (p.lost >= 0) this.shed(c, p.lost, far < 260); else this.wreck.sweep(c.id); k.lost = p.lost; }
      const lost = adrift(c), over = lost ? (c.brake > 0.97 ? 0 : c.v * Math.cos(c.h - c.dir)) : c.v; k.spin += (over / 0.36) * dt; k.roll += (clamp(c.ay * 0.0009, -0.04, 0.04) - k.roll) * Math.min(1, dt * 8); k.pitch += (clamp(-c.ax * 0.0007, -0.03, 0.035) - k.pitch) * Math.min(1, dt * 8);
      const sl = Math.atan(slope(c.s)), ride = k.ride; ride.step(c, this.track, dt, shown && far * zoom < 130);
      const lod = c.human && far < 60 ? 0 : far * zoom < near0 ? 0 : far * zoom < (this.low ? 40 : 80) ? 1 : 2; k.root.visible = shown; if (!shown) { this.blobs.setMatrixAt(i, ZERO); return; }
      // what is broken: the body hangs lower there, a tyre without air thumps
      const job = this.work.get(c.id), whole = !!job?.sound; k.up = job ? job.rear + (job.front - job.rear) * (1.62 / 3.34) : 0; k.tip = job ? (job.front - job.rear) / 3.34 : 0;
      const a = [0, 1, 2, 3].map((q) => (whole ? 0 : sunk(p, q))), hurt = c.damage > 0, soft = Math.min(1, dt * 9); k.dip += ((a[0] + a[1] - a[2] - a[3]) / 6.7 - k.dip) * soft; k.list += ((a[1] + a[3] - a[0] - a[2]) / 3.2 - k.list) * soft; const drop = (a[0] + a[1] + a[2] + a[3]) / 4 - (hurt ? Math.max(...p.air) * 0.012 * Math.sin(k.spin) * Math.min(1, Math.abs(c.v) / 8) : 0);
      k.aim += (clamp(c.steer, -1, 1) * (lost ? TURN : clamp(0.32 - c.v * 0.0032, 0.05, 0.3)) - k.aim) * Math.min(1, dt * 26); const yaw = k.aim, mine = c.human && this.cockpit;
      k.bodies.forEach((b, j) => { b.visible = j === lod; }); k.flap.visible = lod < 2 && !(gone & 4); k.flap.rotation.x += ((c.wing ? -0.62 : 0) - k.flap.rotation.x) * Math.min(1, dt * 14); k.near.visible = lod === 0; const away = c.human && this.empty; k.head.visible = lod === 0 && !mine && !away; k.chest.visible = !away;
      // the posed arms only for an eye in the car; from outside a still pair does
      const inside = !!k.arms && far < 2; k.crew.visible = !inside && !away; if (k.arms) k.arms.mesh.visible = inside;
      if (k.arms) { k.turn += (-c.steer * LOCK + (p.bent[0] - p.bent[1]) * CROOK - k.turn) * Math.min(1, dt * 22); k.wheel.rotation.z = inside ? k.turn : 0; if (inside) k.arms.pose(k.turn); }
      // the body leans and dips; the wheels stay on the road
      E.set(-sl + k.pitch - ride.nose + k.dip - k.tip, c.h, k.roll + ride.side + k.list, 'YXZ'); k.root.quaternion.setFromEuler(E); k.root.position.set(c.x, c.y + 0.012 + ride.heave - drop + k.up, c.z);
      k.lamp.visible = (wet > 0.3 || night) ? (c.v < 25 || Math.sin(performance.now() * 0.02 + i) > -0.2) : c.brake > 0.2 && Math.sin(performance.now() * 0.03) > 0;
      E.set(-sl - k.tip, c.h, 0, 'YXZ'); Q.setFromEuler(E); M.compose(P.set(c.x, c.y + k.up, c.z), Q, ONE); const near = lod === 0 ? 0 : 2; this.col.set(TYRE[c.tyre].color); const blur = clamp((Math.abs(over) - 5) / 9, 0, 1), rain = c.tyre === 'rain' ? 1 : 0;
      for (const q0 of [0, 1]) for (const left of [1, 0]) {
        const g = q0 === 0 ? FRONT : REAR, corner = q0 * 2 + (left ? 0 : 1); if ((p.lost === corner && !whole) || job?.bare[corner]) continue;
        const air = whole ? 0 : p.air[corner], bent = p.bent[corner], sd = sideOf(corner), turn = (q0 === 0 ? yaw : 0) + sd * bent * 0.1, high = g.r * (1 - air * 0.13) - 0.009 + ride.wheel[corner];
        this.hub(sd * (g.w - bent * 0.04), high, g.l - bent * 0.05, turn + (left ? 0 : Math.PI), bent * LEAN, air, k.spin * (0.36 / g.r) * (left ? 1 : -1)).premultiply(M);
        const n = q0 + near, q = used[n]++; this.wheels[n].setMatrixAt(q, M2); this.wheels[n].setColorAt(q, this.col); this.spins[n].setXY(q, blur, rain);
        if (lod < 2 && k.up < 0.02 && c.bob.up < 0.06) { const long = 1 + blur * 0.12; M2.compose(P.set(sd * (g.w - bent * 0.04), 0.024, g.l), Q.setFromEuler(E.set(0, turn, 0)), S3.set(q0 ? 0.74 : 0.62, 1, (q0 ? 1.5 : 1.35) * long)).premultiply(M); this.feet.setMatrixAt(feet++, M2); }
        // the fin over a front tyre is bolted to the wheel's upright: it goes where the wheel goes, only it does not turn round
        if (q0 === 0 && lod < 2) { P.set(sd * (g.w - bent * 0.04), high, g.l - bent * 0.05); M2.compose(P, Q.setFromEuler(E.set(0, turn, sd * bent * LEAN, 'YZX')), ONE).premultiply(M); this.guards[1 - left].setMatrixAt(left ? finL++ : finR++, M2); }
      }
      E.set(-sl, c.h, 0, 'YXZ'); Q.setFromEuler(E); M.compose(P.set(c.x, c.y + 0.035, c.z), Q, ONE); this.blobs.setMatrixAt(i, M);
    });
    // the wheels that came off
    for (const q of this.wreck.strays) { const n = q.rear ? 1 : 0, i = used[n]++; if (i >= this.cars.length * 2 + HANDS) { used[n]--; continue; } M2.compose(P.set(q.x, q.y, q.z), Q.setFromEuler(E.set(q.spin, q.yaw, q.tilt, 'YZX')), ONE); this.wheels[n].setMatrixAt(i, M2); this.wheels[n].setColorAt(i, this.col.set(TYRE[this.cars[q.car].tyre].color)); this.spins[n].setXY(i, clamp((Math.hypot(q.vx, q.vz) - 5) / 9, 0, 1), this.cars[q.car].tyre === 'rain' ? 1 : 0); }
    // and those the crews carry
    for (const g of this.spares.values()) g.visible = false;
    for (const q of this.spare) { const key = `${q.car}|${q.side}`; let g = this.spares.get(key); if (!g) { g = this.half(q.side, this.looks[this.cars.findIndex((c) => c.id === q.car)].skin.mid); g.matrixAutoUpdate = false; this.spares.set(key, g); this.w.scene.add(g); } g.visible = true; g.matrix.copy(q.m); g.matrixWorldNeedsUpdate = true; }
    for (const q of this.carried) { const n = (q.rear ? 1 : 0) + (q.near ? 0 : 2), i = used[n]++; if (i >= this.cars.length * 2 + HANDS) { used[n]--; continue; } this.wheels[n].setMatrixAt(i, q.m); this.wheels[n].setColorAt(i, this.col.set(TYRE[q.tyre].color)); this.spins[n].setXY(i, 0, q.tyre === 'rain' ? 1 : 0); }
    this.wheels.forEach((m, i) => { m.count = used[i]; m.visible = used[i] > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; this.spins[i].needsUpdate = true; }); this.guards.forEach((m, i) => { const n = i === 0 ? finL : finR; m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }); this.blobs.instanceMatrix.needsUpdate = true; this.feet.count = feet; this.feet.visible = feet > 0; this.feet.instanceMatrix.needsUpdate = true;
  }
}
