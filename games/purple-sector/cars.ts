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
import type { Car } from './race';

/** Axles, tyre radii and half tracks (tools/purple-sector/car/body.py). */
const FRONT = { l: 1.72, r: 0.358, w: 0.812 }, REAR = { l: -1.62, r: 0.360, w: 0.772 };
/** How far the steering wheel turns at full lock, in radians. */
const LOCK = 0.98;

/** What the display on the steering wheel says; `clock` in the colour `tone`. */
export interface Dash { gear: string; speed: number; /** 0..1 */ rev: number; clock: string; tone: string; lap: string; place: string; tyre: string; tyreColor: string; wear: number; charge: number; wing: boolean }

interface Look { root: THREE.Object3D; bodies: THREE.Object3D[]; flap: THREE.Object3D; near: THREE.Object3D; head: THREE.Object3D; wheel: THREE.Object3D; arms: Arms | null; crew: THREE.Object3D; lamp: THREE.Object3D; skin: Skin; spin: number; turn: number; roll: number; pitch: number; heave: number }
const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
/** Paint goes by the place on the car: corners get uv = (length, height), from their positions. */
function place(src: THREE.Object3D): void {
  for (const m of meshes(src)) { const g = m.geometry; if (g.getAttribute('uv') || !/^(paint|helmet)/.test((m.material as THREE.Material).name)) continue; let o: THREE.Object3D | null = m; let y = 0, z = 0; for (; o && o !== src; o = o.parent) { y += o.position.y; z += o.position.z; } const p = g.getAttribute('position'), uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getZ(i) + z; uv[i * 2 + 1] = p.getY(i) + y; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
}
const meshes = (o: THREE.Object3D): THREE.Mesh[] => { const r: THREE.Mesh[] = []; o.traverse((q) => { if ((q as THREE.Mesh).isMesh) r.push(q as THREE.Mesh); }); return r; };

export class CarViews {
  readonly looks: Look[] = [];
  private wheels: THREE.InstancedMesh[] = []; /** The fins over the front tyres, left and right: they steer but do not roll. */ private guards: THREE.InstancedMesh[] = []; private spins: THREE.InstancedBufferAttribute[] = []; private blobs: THREE.InstancedMesh; private col = new THREE.Color();
  private screen: THREE.CanvasTexture | null = null; private shown = '';
  /** The player's car, seen from its cockpit: only what the driver sees. */
  cockpit = false;

  /** The player's mirrors: a live picture of the road behind, or (null) glass that reflects the surroundings. */
  mirrors: Mirrors | null = null; private glasses: THREE.Mesh[] = []; private chrome!: THREE.Material; private plain!: THREE.BufferGeometry;
  live(on: boolean): Mirrors | null {
    if (on === !!this.mirrors) return this.mirrors; const g = this.glasses[0]; if (!g) return null;
    if (on) { this.plain = g.geometry; this.mirrors = new Mirrors(); g.geometry = Mirrors.fit(this.plain); g.material = this.mirrors.material; } else { g.geometry.dispose(); this.mirrors!.material.dispose(); this.mirrors = null; g.geometry = this.plain; g.material = this.chrome; }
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

  constructor(private w: World3D, game: Phaser.Game, private cars: Car[], private low: boolean) {
    const src = model('ps-car', { shadows: false }), part = (n: string): THREE.Object3D => src.getObjectByName(n)!, sc = w.scene; place(src);
    // materials all cars share
    const weave = carbon(low ? 4 : 8), soft = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.05 }), glass = new THREE.MeshStandardMaterial({ color: 0xdfe6f0, roughness: 0.04, metalness: 1 }), red = new THREE.MeshBasicMaterial({ color: 0xff2030 }), face = new THREE.MeshStandardMaterial({ map: wheelFace(), roughness: 0.5, metalness: 0.1 }), off = new THREE.MeshStandardMaterial({ color: 0x07080c, roughness: 0.15 }), suitPic = tex(game, 'ps-suit', { linear: true, aniso: low ? 2 : 8 }); suitPic.flipY = false;
    this.chrome = glass; this.screen = paint(640, 384, () => undefined, { aniso: 8, flip: false }); const lit = new THREE.MeshBasicMaterial({ map: this.screen, toneMapped: false });
    cars.forEach((c) => {
      const big = c.human, skin = lacquer(TEAMS[c.team], c.who.no, big, low, suitPic), root = new THREE.Object3D();
      const by = (o: THREE.Object3D, lod: number): Record<string, THREE.Material> => ({ paint: lod === 2 ? skin.far : lod === 1 ? skin.mid : skin.body, helmet: skin.helmet, suit: skin.suit, carbon: weave, soft, glass, lamp: red, face, screen: big ? lit : off });
      const get = (n: string, lod = 0): THREE.Object3D => { const o = part(n).clone(true), k = by(o, lod); meshes(o).forEach((m) => { m.material = k[(m.material as THREE.Material).name.replace(/\.\d+$/, '')] ?? weave; m.castShadow = (big || !low) && n !== 'glass' && n !== 'lamp'; m.receiveShadow = lod < 2; }); return o; };
      const bodies = [0, 1, 2].map((i) => get('body' + i, i)), flap = get('flap0'), head = get('head'), wheel = get('wheel'), near = new THREE.Object3D(), lamp = get('lamp');
      bodies.forEach((b, i) => { b.visible = i === 1; root.add(b); }); wheel.position.copy(WHEEL); wheel.rotation.set(TILT, 0, 0); const arms = big ? new Arms(meshes(part('arms'))[0].geometry, skin.suit) : null; if (arms) { arms.mesh.castShadow = true; arms.mesh.receiveShadow = true; near.add(arms.mesh); }
      const crew = get('crew'); near.add(crew);
      const panes = get('glass'); if (big) this.glasses = meshes(panes); near.add(wheel, get('chest'), panes); lamp.visible = false; root.add(flap, head, near, lamp); sc.add(root); this.looks.push({ root, bodies, flap, near, head, wheel, arms, crew, lamp, skin, spin: 0, turn: 0, roll: 0, pitch: 0, heave: 0 });
    });
    // wheels: front and rear, near and far, all cars in four draw calls
    const wm = rubber();
    for (const n of ['front0', 'rear0', 'front1', 'rear1']) { const g = meshes(part(n))[0].geometry.clone(), spin = new THREE.InstancedBufferAttribute(new Float32Array(cars.length * 4), 2); g.setAttribute('spin', spin); const i = new THREE.InstancedMesh(g, wm, cars.length * 2); i.castShadow = !low || n.endsWith('0'); i.receiveShadow = true; i.frustumCulled = false; for (let q = 0; q < cars.length * 2; q++) i.setColorAt(q, this.col.set(0xffffff)); this.wheels.push(i); this.spins.push(spin); sc.add(i); }
    for (const n of ['guard0', 'guard1']) { const i = new THREE.InstancedMesh(meshes(part(n))[0].geometry, weave, cars.length); i.castShadow = !low; i.receiveShadow = true; i.frustumCulled = false; this.guards.push(i); sc.add(i); }
    const blob = paint(128, 256, (c) => { const g = c.createRadialGradient(64, 128, 10, 64, 128, 64); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(0.62, 'rgba(0,0,0,.72)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.translate(0, -128); c.scale(1, 2); c.fillStyle = g; c.fillRect(0, 0, 128, 256); c.restore(); });
    this.blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.7, 6.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0.62, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), cars.length); this.blobs.frustumCulled = false; this.blobs.renderOrder = 8; sc.add(this.blobs);
  }

  /** `zoom`: 1 for a 60° lens, smaller when the camera looks closer (the far models come in later). */
  update(dt: number, eye: THREE.Vector3, zoom: number, slope: (s: number) => number, wet: number, night: boolean): void {
    const near0 = this.low ? 5.5 : 15, used = [0, 0, 0, 0]; let fins = 0;
    this.cars.forEach((c, i) => {
      const k = this.looks[i], far = Math.hypot(c.x - eye.x, c.z - eye.z), shown = far < 900;
      k.spin += (c.v / 0.36) * dt; k.roll += (clamp(-c.ay * 0.0011, -0.05, 0.05) - k.roll) * Math.min(1, dt * 8); k.pitch += (clamp(-c.ax * 0.0007, -0.03, 0.035) - k.pitch) * Math.min(1, dt * 8);
      const bump = c.ground > 0 && c.v > 6 ? Math.sin(c.s * 2.4 + i) * 0.012 * (c.ground === 2 ? 2.4 : 1) : Math.sin(c.s * 0.7) * 0.002, sl = Math.atan(slope(c.s)); k.heave += (bump - k.heave) * Math.min(1, dt * 30);
      const lod = c.human && far < 60 ? 0 : far * zoom < near0 ? 0 : far * zoom < (this.low ? 40 : 80) ? 1 : 2; k.root.visible = shown; if (!shown) { this.blobs.setMatrixAt(i, ZERO); return; }
      const yaw = clamp(c.steer, -1, 1) * clamp(0.32 - c.v * 0.0032, 0.05, 0.3), mine = c.human && this.cockpit;
      k.bodies.forEach((b, j) => { b.visible = j === lod; }); k.flap.visible = lod < 2; k.flap.rotation.x += ((c.wing ? -0.62 : 0) - k.flap.rotation.x) * Math.min(1, dt * 14); k.near.visible = lod === 0; k.head.visible = lod === 0 && !mine;
      // the posed arms only for an eye in the car; from outside a still pair does
      const inside = !!k.arms && far < 2; k.crew.visible = !inside; if (k.arms) k.arms.mesh.visible = inside;
      if (k.arms) { k.turn += (-c.steer * LOCK - k.turn) * Math.min(1, dt * 22); k.wheel.rotation.z = inside ? k.turn : 0; if (inside) k.arms.pose(k.turn); }
      // the body leans and dips; the wheels stay on the road
      E.set(-sl + k.pitch, c.h, k.roll, 'YXZ'); k.root.quaternion.setFromEuler(E); k.root.position.set(c.x, c.y + 0.012 + k.heave, c.z);
      k.lamp.visible = (wet > 0.3 || night) ? (c.v < 25 || Math.sin(performance.now() * 0.02 + i) > -0.2) : c.brake > 0.2 && Math.sin(performance.now() * 0.03) > 0;
      E.set(-sl, c.h, 0, 'YXZ'); Q.setFromEuler(E); M.compose(P.set(c.x, c.y, c.z), Q, ONE); const near = lod === 0 ? 0 : 2; this.col.set(TYRE[c.tyre].color); const blur = clamp((Math.abs(c.v) - 5) / 9, 0, 1), rain = c.tyre === 'rain' ? 1 : 0;
      for (let a = 0; a < 2; a++) for (const left of [1, 0]) {
        const g = a === 0 ? FRONT : REAR;
        E.set(k.spin * (0.36 / g.r) * (left ? 1 : -1), (a === 0 ? yaw : 0) + (left ? 0 : Math.PI), 0, 'YXZ'); Q.setFromEuler(E); M2.compose(P.set(left ? g.w : -g.w, g.r + (c.ground > 0 ? k.heave * 0.8 : 0), g.l), Q, ONE).premultiply(M);
        const n = a + near, q = used[n]++; this.wheels[n].setMatrixAt(q, M2); this.wheels[n].setColorAt(q, this.col); this.spins[n].setXY(q, blur, rain);
        if (a === 0 && lod < 2) { E.set(0, yaw, 0); M2.compose(P, Q.setFromEuler(E), ONE).premultiply(M); this.guards[1 - left].setMatrixAt(left ? fins : fins++, M2); }
      }
      E.set(-sl, c.h, 0, 'YXZ'); Q.setFromEuler(E); M.compose(P.set(c.x, c.y + 0.035, c.z), Q, ONE); this.blobs.setMatrixAt(i, M);
    });
    this.wheels.forEach((m, i) => { m.count = used[i]; m.visible = used[i] > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; this.spins[i].needsUpdate = true; }); for (const m of this.guards) { m.count = fins; m.visible = fins > 0; m.instanceMatrix.needsUpdate = true; } this.blobs.instanceMatrix.needsUpdate = true;
  }
}
