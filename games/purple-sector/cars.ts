// Purple Sector: the cars as they look: the studio's own open-wheel model in six liveries, wheels that
// steer and roll, three levels of detail, blob shadows, the rear light and the driver's cockpit.
import Phaser from 'phaser';
import { THREE, model, type World3D } from '@core/three';
import { TEAMS, TYRE, clamp, type TeamDef } from './defs';
import { paint } from './kit';
import type { Car } from './race';

const FRONT = { l: 1.72, r: 0.345, w: 0.80 }, REAR = { l: -1.62, r: 0.355, w: 0.765 };
type C2 = CanvasRenderingContext2D;

/** The livery sheet, in metres (build-car.py): top view 2 m, left and right side 1.05 m each, a strip of swatches. */
export function paintLivery(c: C2, W: number, H: number, team: TeamDef, no: number, logo: CanvasImageSource | null): void {
  const k = W / 5.6, X = (l: number): number => (l + 2.8) * k, T = (w: number): number => (1 - w) * k, V = (b: number, h: number): number => (2 + b * 1.05 + (1.05 - h)) * k;
  c.save(); c.fillStyle = team.main; c.fillRect(0, 0, W, H);
  const poly = (p: number[][], col: string): void => { c.fillStyle = col; c.beginPath(); p.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); c.fill(); };
  const both = (f: (s: 1 | -1) => void): void => { f(1); f(-1); };
  const A = team.main, B = team.second, D = team.third;
  // top view
  if (team.id === 'quince') { poly([[X(2.8), T(0.10)], [X(0.4), T(0.13)], [X(0.4), T(-0.13)], [X(2.8), T(-0.10)]], B); poly([[X(2.8), T(0.03)], [X(0.4), T(0.045)], [X(0.4), T(-0.045)], [X(2.8), T(-0.03)]], D); both((s) => { poly([[X(0.5), T(s * 0.42)], [X(-0.5), T(s * 1)], [X(-1.5), T(s * 1)], [X(-0.4), T(s * 0.3)]], B); poly([[X(-0.62), T(s * 1)], [X(-0.74), T(s * 1)], [X(0.25), T(s * 0.36)], [X(0.36), T(s * 0.38)]], D); }); }
  if (team.id === 'violet') { poly([[X(2.8), T(1)], [X(2.25), T(1)], [X(1.6), T(0)], [X(2.25), T(-1)], [X(2.8), T(-1)]], B); both((s) => { for (let i = 0; i < 4; i++) { const l = 0.55 - i * 0.42; poly([[X(l), T(s * 0.28)], [X(l - 0.13), T(s * 0.28)], [X(l - 0.6), T(s * 1)], [X(l - 0.47), T(s * 1)]], i % 2 ? D : B); } }); poly([[X(-1.7), T(1)], [X(-2.8), T(1)], [X(-2.8), T(-1)], [X(-1.7), T(-1)]], D); }
  if (team.id === 'coral') { both((s) => { poly([[X(2.8), T(s * 0.16)], [X(1.0), T(s * 0.20)], [X(1.0), T(s * 0.10)], [X(2.8), T(s * 0.07)]], B); poly([[X(0.6), T(s * 0.62)], [X(-1.6), T(s * 0.5)], [X(-1.6), T(s * 0.36)], [X(0.6), T(s * 0.46)]], B); poly([[X(0.6), T(s * 1)], [X(-1.6), T(s * 1)], [X(-1.6), T(s * 0.72)], [X(0.6), T(s * 0.80)]], D); }); poly([[X(-1.75), T(1)], [X(-2.8), T(1)], [X(-2.8), T(-1)], [X(-1.75), T(-1)]], B); }
  if (team.id === 'glacier') { poly([[X(0.2), T(1)], [X(-2.8), T(1)], [X(-2.8), T(-1)], [X(0.2), T(-1)], [X(-0.7), T(0)]], B); poly([[X(0.42), T(1)], [X(0.28), T(1)], [X(-0.62), T(0)], [X(0.28), T(-1)], [X(0.42), T(-1)], [X(-0.46), T(0)]], D); poly([[X(2.8), T(1)], [X(2.45), T(1)], [X(2.2), T(0)], [X(2.45), T(-1)], [X(2.8), T(-1)]], B); }
  if (team.id === 'ember') { both((s) => { const z = [0.9, 0.55, 0.2, -0.15, -0.5, -0.85, -1.2, -1.55]; const p: number[][] = []; z.forEach((l, i) => p.push([X(l), T(s * (i % 2 ? 0.42 : 0.72))])); [...z].reverse().forEach((l, i) => p.push([X(l), T(s * ((z.length - 1 - i) % 2 ? 0.52 : 0.82))])); poly(p, B); }); poly([[X(2.8), T(0.20)], [X(1.9), T(0.02)], [X(1.9), T(-0.02)], [X(2.8), T(-0.20)]], B); poly([[X(-1.9), T(1)], [X(-2.8), T(1)], [X(-2.8), T(-1)], [X(-1.9), T(-1)]], B); }
  if (team.id === 'forest') { poly([[X(2.8), T(0.24)], [X(-1.7), T(0.24)], [X(-1.7), T(0.10)], [X(2.8), T(0.08)]], B); poly([[X(2.8), T(-0.08)], [X(-1.7), T(-0.10)], [X(-1.7), T(-0.24)], [X(2.8), T(-0.24)]], B); both((s) => poly([[X(0.6), T(s * 0.95)], [X(-1.5), T(s * 0.62)], [X(-1.5), T(s * 0.55)], [X(0.6), T(s * 0.86)]], B)); poly([[X(-1.75), T(1)], [X(-2.8), T(1)], [X(-2.8), T(-1)], [X(-1.75), T(-1)]], D); }
  // both sides
  for (const b of [0, 1]) {
    c.save(); c.beginPath(); c.rect(0, V(b, 1.05), W, 1.05 * k); c.clip(); const S = (l: number, h: number): number[] => [X(l), V(b, h)];
    if (team.id === 'quince') { poly([S(0.9, 0), S(-0.3, 1.05), S(-1.1, 1.05), S(0.1, 0)], B); poly([S(1.12, 0), S(-0.08, 1.05), S(-0.2, 1.05), S(1.0, 0)], D); }
    if (team.id === 'violet') { for (let i = 0; i < 4; i++) { const l = 0.6 - i * 0.42; poly([S(l, 0), S(l - 0.45, 1.05), S(l - 0.62, 1.05), S(l - 0.17, 0)], i % 2 ? D : B); } poly([S(-1.7, 0), S(-2.8, 0), S(-2.8, 1.05), S(-1.9, 1.05)], D); }
    if (team.id === 'coral') { poly([S(2.8, 0.38), S(-2.8, 0.52), S(-2.8, 0.42), S(2.8, 0.30)], B); poly([S(2.8, 0.26), S(-2.8, 0.36), S(-2.8, 0), S(2.8, 0)], D); poly([S(-1.8, 0), S(-2.8, 0), S(-2.8, 1.05), S(-1.8, 1.05)], B); }
    if (team.id === 'glacier') { poly([S(0.5, 0), S(-0.4, 1.05), S(-2.8, 1.05), S(-2.8, 0)], B); poly([S(0.68, 0), S(-0.22, 1.05), S(-0.36, 1.05), S(0.54, 0)], D); }
    if (team.id === 'ember') { const p: number[][] = []; for (let i = 0; i < 9; i++) p.push(S(1.0 - i * 0.36, i % 2 ? 0.52 : 0.30)); for (let i = 8; i >= 0; i--) p.push(S(1.0 - i * 0.36, i % 2 ? 0.40 : 0.18)); poly(p, B); poly([S(-1.95, 0), S(-2.8, 0), S(-2.8, 1.05), S(-1.95, 1.05)], B); }
    if (team.id === 'forest') { poly([S(2.8, 0.42), S(-1.9, 0.60), S(-1.9, 0.47), S(2.8, 0.33)], B); poly([S(-1.8, 0), S(-2.8, 0), S(-2.8, 1.05), S(-1.8, 1.05)], D); }
    c.restore();
  }
  // numbers and names, turned the right way round on both sides
  const word = (txt: string, x: number, y: number, size: number, col: string, rot: number, flipX: boolean, stroke?: string, maxW = 9): void => { c.save(); c.translate(x, y); c.rotate(rot); if (flipX) c.scale(-1, 1); c.font = `italic 900 ${size * k}px "Exo 2", "Nunito", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; const m = c.measureText(txt).width; if (m > maxW * k) c.scale((maxW * k) / m, 1); if (stroke) { c.strokeStyle = stroke; c.lineWidth = size * k * 0.16; c.lineJoin = 'round'; c.strokeText(txt, 0, 0); } c.fillStyle = col; c.fillText(txt, 0, 0); c.restore(); };
  const num = String(no), light = '#ffffff', dark = '#14161c';
  word(num, X(1.62), T(0), 0.24, light, -Math.PI / 2, false, dark, 0.3);
  for (const b of [0, 1]) { word(team.name.toUpperCase(), X(-0.42), V(b, 0.30), 0.155, light, 0, b === 1, dark, 1.35); word(num, X(-1.18), V(b, 0.78), 0.27, light, 0, b === 1, dark, 0.5); }
  if (logo) { const w = logo as HTMLImageElement, r = (w.height || 1) / (w.width || 1); void r; }
  // swatches: halo, helmet, visor, suit, glove
  const y = 4.1 * k, sw = W / 8, cols = [team.id === 'ember' ? '#1b1d22' : D, B, '#20242c', A, D, A, B, D]; cols.forEach((q, i) => { c.fillStyle = q; c.fillRect(i * sw, y, sw + 1, H - y); });
  c.restore();
}

interface Look { root: THREE.Object3D; bodies: THREE.Object3D[]; flap: THREE.Object3D; wheel: THREE.Object3D; light: THREE.Mesh; spin: number; roll: number; pitch: number; heave: number }
const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class CarViews {
  readonly looks: Look[] = [];
  private wheels: THREE.InstancedMesh[] = []; private blobs: THREE.InstancedMesh; private col = new THREE.Color();
  private screen: THREE.CanvasTexture | null = null; private shown = '';
  /** What the display on the steering wheel says (drawn only in the cockpit view). */
  display(gear: string, speed: number, rev: number, delta: string, tone: string): void {
    const key = `${gear}|${speed}|${Math.round(rev * 12)}|${delta}|${tone}`, t = this.screen; if (!t || !this.cockpit || key === this.shown) return; this.shown = key; const c = (t.image as HTMLCanvasElement).getContext('2d')!; c.fillStyle = '#0b0d14'; c.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 12; i++) { c.fillStyle = i < Math.round(rev * 12) ? (i < 5 ? '#2bd46a' : i < 9 ? '#ff3b3b' : '#a85bff') : '#232735'; c.fillRect(8 + i * 20.2, 6, 16, 14); }
    c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.font = '900 84px "Exo 2", "Nunito", sans-serif'; c.fillText(gear, 128, 78); c.font = '800 34px "Exo 2", "Nunito", sans-serif'; c.fillText(String(speed), 44, 62); c.fillStyle = tone; c.font = '800 25px "Exo 2", "Nunito", sans-serif'; c.fillText(delta, 207, 62); c.fillStyle = '#8f96a8'; c.font = '700 16px "Exo 2", "Nunito", sans-serif'; c.fillText('km/h', 44, 90); t.needsUpdate = true;
  }
  private skins: THREE.CanvasTexture[] = [];
  /** Another livery on a car (the garage). */
  repaint(i: number, team: number): void { const t = this.skins[i], cv = t.image as HTMLCanvasElement; this.cars[i].team = team; paintLivery(cv.getContext('2d')!, cv.width, cv.height, TEAMS[team], this.cars[i].who.no, null); t.needsUpdate = true; }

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

  /** The player's car, seen from its cockpit: only what the driver sees. */
  cockpit = false;

  constructor(private w: World3D, game: Phaser.Game, private cars: Car[], private low: boolean) {
    const src = model('ps-car', { shadows: false }), part = (n: string): THREE.Object3D => src.getObjectByName(n)!, sc = w.scene;
    src.updateMatrixWorld(true);
    const dark = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15 });
    const meshes = (o: THREE.Object3D): THREE.Mesh[] => { const r: THREE.Mesh[] = []; o.traverse((q) => { if ((q as THREE.Mesh).isMesh) r.push(q as THREE.Mesh); }); return r; };
    cars.forEach((c) => {
      const big = c.human, W = big ? (low ? 1024 : 2048) : low ? 512 : 1024, H = Math.round((W * 4.2) / 5.6), t = paint(W, H, (q) => paintLivery(q, W, H, TEAMS[c.team], c.who.no, null), { flip: false, aniso: big ? 8 : 4 }); this.skins.push(t);
      const paintM = new THREE.MeshPhysicalMaterial({ map: t, vertexColors: true, roughness: 0.34, metalness: 0.05, clearcoat: big ? 1 : 0.8, clearcoatRoughness: 0.08 });
      const glossy = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 0.26, metalness: 0.05 });
      const plain = new THREE.MeshLambertMaterial({ map: t, vertexColors: true });
      const root = new THREE.Object3D(), get = (n: string): THREE.Object3D => { const o = part(n).clone(true); meshes(o).forEach((m) => { m.material = (m.material as THREE.Material).name.startsWith('livery') ? (n === 'body2' ? plain : n === 'body1' ? glossy : paintM) : dark; m.castShadow = big || !low; m.receiveShadow = n !== 'body2'; }); return o; };
      const bodies = ['body0', 'body1', 'body2'].map(get), flap = get('flap0'), wheel = get('wheel'); bodies.forEach((b, i) => { b.visible = i === 1; root.add(b); }); root.add(flap, wheel);
      if (c.human) { const d = this.screen = paint(256, 128, () => undefined, { aniso: 4 }), q = new THREE.Mesh(new THREE.PlaneGeometry(0.115, 0.0575), new THREE.MeshBasicMaterial({ map: d })); q.rotation.set(0, Math.PI, 0); q.position.set(0, 0.012, -0.026); wheel.add(q); }
      const light = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.11, 0.03), new THREE.MeshBasicMaterial({ color: 0xff2030 })); light.position.set(0, 0.33, -2.56); light.visible = false; root.add(light);
      sc.add(root); this.looks.push({ root, bodies, flap, wheel, light, spin: 0, roll: 0, pitch: 0, heave: 0 });
    });
    // wheels: front and rear, near and far, all cars in four draw calls; the band on the tyre takes the compound's colour
    const wm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.05 });
    wm.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <color_vertex>', 'vColor=vec4(1.); vColor*=color; vColor.rgb*=mix(vec3(1.),instanceColor.rgb,smoothstep(.55,.75,color.g));'); };
    for (const n of ['front0', 'rear0', 'front1', 'rear1']) { const m = meshes(part(n))[0], g = m.geometry.clone(); part(n).updateWorldMatrix(true, false); const i = new THREE.InstancedMesh(g, wm, cars.length * 2); i.castShadow = !low || n.endsWith('0'); i.receiveShadow = true; i.frustumCulled = false; for (let q = 0; q < cars.length * 2; q++) i.setColorAt(q, this.col.set(0xffffff)); this.wheels.push(i); sc.add(i); }
    const blob = paint(128, 256, (c) => { const g = c.createRadialGradient(64, 128, 10, 64, 128, 64); g.addColorStop(0, 'rgba(0,0,0,.95)'); g.addColorStop(0.62, 'rgba(0,0,0,.72)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.translate(0, -128); c.scale(1, 2); c.fillStyle = g; c.fillRect(0, 0, 128, 256); c.restore(); });
    this.blobs = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.7, 6.4).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false, opacity: 0.62, color: 0x000000, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), cars.length); this.blobs.frustumCulled = false; this.blobs.renderOrder = 8; sc.add(this.blobs);
  }

  /** `zoom`: 1 for a 60° lens, smaller when the camera looks closer (the far models come in later). */
  update(dt: number, eye: THREE.Vector3, zoom: number, slope: (s: number) => number, wet: number, night: boolean): void {
    const near0 = this.low ? 11 : 18, used = [0, 0, 0, 0];
    this.cars.forEach((c, i) => {
      const k = this.looks[i], far = Math.hypot(c.x - eye.x, c.z - eye.z), shown = far < 900;
      k.spin += (c.v / 0.35) * dt; k.roll += (clamp(-c.ay * 0.0011, -0.05, 0.05) - k.roll) * Math.min(1, dt * 8); k.pitch += (clamp(-c.ax * 0.0007, -0.03, 0.035) - k.pitch) * Math.min(1, dt * 8);
      const bump = c.ground > 0 && c.v > 6 ? Math.sin(c.s * 2.4 + i) * 0.012 * (c.ground === 2 ? 2.4 : 1) : Math.sin(c.s * 0.7) * 0.002, sl = Math.atan(slope(c.s)) * Math.cos(0); k.heave += (bump - k.heave) * Math.min(1, dt * 30);
      const lod = c.human && far < 60 ? 0 : far * zoom < near0 ? 0 : far * zoom < (this.low ? 55 : 80) ? 1 : 2; k.root.visible = shown; if (!shown) { this.blobs.setMatrixAt(i, ZERO); return; }
      k.bodies.forEach((b, j) => { b.visible = j === lod; }); k.flap.visible = lod < 2; k.flap.rotation.x += ((c.wing ? -0.62 : 0) - k.flap.rotation.x) * Math.min(1, dt * 14); k.wheel.visible = lod === 0; k.wheel.rotation.order = 'YXZ'; k.wheel.rotation.z = -c.steer * 1.2;
      // the body leans and dips; the wheels stay on the road
      E.set(-sl + k.pitch, c.h, k.roll, 'YXZ'); k.root.quaternion.setFromEuler(E); k.root.position.set(c.x, c.y + 0.012 + k.heave, c.z);
      k.light.visible = (wet > 0.3 || night) ? (c.v < 25 || Math.sin(performance.now() * 0.02 + i) > -0.2) : c.brake > 0.2 && Math.sin(performance.now() * 0.03) > 0;
      E.set(-sl, c.h, 0, 'YXZ'); Q.setFromEuler(E); M.compose(P.set(c.x, c.y, c.z), Q, ONE); const near = lod === 0 ? 0 : 2; this.col.set(TYRE[c.tyre].color);
      for (let a = 0; a < 2; a++) for (const left of [1, 0]) {
        const g = a === 0 ? FRONT : REAR, yaw = a === 0 ? clamp(c.steer, -1, 1) * clamp(0.32 - c.v * 0.0032, 0.05, 0.3) : 0, slide = a === 1 && c.spin > 0.3 ? c.spin * 12 * dt : 0; k.spin += slide * 0;
        E.set(k.spin * (0.35 / g.r) * (left ? 1 : -1), yaw + (left ? 0 : Math.PI), 0, 'YXZ'); Q.setFromEuler(E); M2.compose(P.set(left ? g.w : -g.w, g.r + (c.ground > 0 ? k.heave * 0.8 : 0), g.l), Q, ONE).premultiply(M);
        const m = this.wheels[a + near], q = used[a + near]++; m.setMatrixAt(q, M2); m.setColorAt(q, this.col);
      }
      E.set(-sl, c.h, 0, 'YXZ'); Q.setFromEuler(E); M.compose(P.set(c.x, c.y + 0.035, c.z), Q, ONE); this.blobs.setMatrixAt(i, M);
    });
    this.wheels.forEach((m, i) => { m.count = used[i]; m.visible = used[i] > 0; });
    for (const m of this.wheels) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } this.blobs.instanceMatrix.needsUpdate = true;
  }
}
