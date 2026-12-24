// Firefly Isle: the rockfalls on screen, drawn from rocks.ts: lumpy boulders that turn as far as they
// roll, the pebbles that trickle over the edge first, dust under them and chunks when they burst.
import { THREE, type World3D } from '@core/three';
import { clamp, lerp, rand } from './defs';
import type { Isle } from './places';
import type { Bits } from './glow';
import type { Rock, Rocks } from './rocks';

/** Colours of a region's rock: its light and dark faces, its dust. */
const TONES: Record<number, [number, number, number]> = { 4: [0xd06a42, 0x9c452c, 0xe2aa78], 6: [0xb4bec6, 0x808c98, 0xcfcfc6] };
const CHUNKS = 96;

/** A boulder about 1 m in radius: a ball with a dozen flat faces struck off it, a little longer one way. */
function lump(seed: number, light: number, dark: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, c = new Float32Array(p.count * 3), a = new THREE.Color(light), b = new THREE.Color(dark), q = new THREE.Color(), v = new THREE.Vector3();
  const rnd = rand(seed * 101 + 7), cuts = Array.from({ length: 13 }, (_u, n) => {
    // evenly round the ball, then pushed about
    const y = 1 - (2 * (n + 0.5)) / 13, r = Math.sqrt(1 - y * y), t = n * 2.39996 + rnd() * 0.7;
    return { n: new THREE.Vector3(Math.cos(t) * r, y + (rnd() - 0.5) * 0.35, Math.sin(t) * r).normalize(), d: 0.72 + rnd() * 0.24, k: rnd() };
  }), long = 1.02 + rnd() * 0.16, flat = 0.84 + rnd() * 0.1;
  const face = (x: number, y: number, z: number): { r: number; k: number } => { v.set(x, y, z).normalize(); let r = 1.12, k = 0.2; for (const u of cuts) { const m = v.dot(u.n); if (m > 0.05 && u.d / m < r) { r = u.d / m; k = u.k; } } return { r, k }; };
  for (let f = 0; f < p.count; f += 3) {
    // one tone per struck face
    const m = face(p.getX(f) + p.getX(f + 1) + p.getX(f + 2), p.getY(f) + p.getY(f + 1) + p.getY(f + 2), p.getZ(f) + p.getZ(f + 1) + p.getZ(f + 2));
    q.copy(a).lerp(b, m.k); for (let i = f; i < f + 3; i++) q.toArray(c, i * 3);
  }
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), { r } = face(x, y, z); p.setXYZ(i, x * r * long, y * r * flat, z * r); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.deleteAttribute('uv'); g.computeVertexNormals();
  return g;
}

interface Chunk { x: number; y: number; z: number; vx: number; vy: number; vz: number; s: number; t: number; life: number; ax: number; az: number; spin: number }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), QT = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), AX = new THREE.Vector3(), COL = new THREE.Color();

export class Rubble {
  private meshes: THREE.Mesh[] = []; private was: { x: number; z: number }[] = []; private puff: number[] = [];
  private chunks: (Chunk | null)[] = new Array(CHUNKS).fill(null); private inst: THREE.InstancedMesh; private next = 0; private t = 0;

  constructor(private world: World3D, private isle: Isle, private bits: Bits) {
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), shapes = new Map<string, THREE.BufferGeometry>();
    isle.slides.forEach((s) => { for (let n = 0; n < 3; n++) {
      const key = s.region + ':' + n; if (!shapes.has(key)) { const [a, b] = this.tone(s.region); shapes.set(key, lump(n * 3 + s.region, a, b)); }
      const m = new THREE.Mesh(shapes.get(key)!, mat); m.castShadow = true; m.visible = false; world.scene.add(m); this.meshes.push(m); this.was.push({ x: 0, z: 0 }); this.puff.push(0);
    } });
    this.inst = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), CHUNKS);
    this.inst.castShadow = true; this.inst.frustumCulled = false; M.makeScale(0, 0, 0);
    for (let n = 0; n < CHUNKS; n++) { this.inst.setMatrixAt(n, M); this.inst.setColorAt(n, COL.set(0xffffff)); }
    world.scene.add(this.inst);
  }
  private tone(region: number): [number, number, number] { return TONES[region] ?? TONES[6]; }
  private near(x: number, z: number, r: number): boolean { const c = this.world.camera.position; return Math.hypot(x - c.x, z - c.z) < r; }

  private chunk(x: number, y: number, z: number, vx: number, vy: number, vz: number, s: number, life: number, region: number): void {
    const n = this.next, [a, b] = this.tone(region); this.next = (n + 1) % CHUNKS;
    this.chunks[n] = { x, y, z, vx, vy, vz, s, t: 0, life, ax: Math.random() - 0.5, az: Math.random() - 0.5, spin: 4 + Math.random() * 9 };
    this.inst.setColorAt(n, COL.set(a).lerp(new THREE.Color(b), Math.random())); this.inst.instanceColor!.needsUpdate = true;
  }
  private dust(x: number, y: number, z: number, n: number, size: number, spread: number, region: number, vx = 0, vz = 0): void {
    COL.set(this.tone(region)[2]);
    for (let q = 0; q < n; q++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()); this.bits.add(x + Math.sin(a) * r * spread, y + Math.random() * 0.4 * spread, z + Math.cos(a) * r * spread, vx + Math.sin(a) * r * spread * 1.5, 0.5 + Math.random() * 1.1, vz + Math.cos(a) * r * spread * 1.5, COL, size * (0.6 + Math.random() * 0.7), 0.9 + Math.random() * 1, -0.3, 'dust', 1.6); }
  }

  /** It strikes the ground: `k` how hard, 0..1. */
  thud(o: Rock, k: number): void {
    const { region } = this.isle.slides[o.lane], y = o.y - o.r;
    if (!this.near(o.x, o.z, 70)) return;
    this.dust(o.x, y + 0.15, o.z, Math.round(2 + k * 9), 0.7 + k * 0.8, o.r * (0.7 + k * 0.6), region, o.vx * 0.2, o.vz * 0.2);
    for (let q = Math.round(k * 5); q > 0; q--) this.chunk(o.x, y + 0.2, o.z, o.vx * 0.5 + (Math.random() - 0.5) * 6, 2 + Math.random() * 4 * k, o.vz * 0.5 + (Math.random() - 0.5) * 6, 0.07 + Math.random() * 0.12, 1.2 + Math.random(), region);
  }
  /** It goes to pieces; `v`: how fast it was. */
  burst(o: Rock, v: number): void {
    const { region } = this.isle.slides[o.lane];
    if (!this.near(o.x, o.z, 90)) return;
    this.dust(o.x, o.y, o.z, Math.round(14 + v), 1.9 + o.r * 0.9, o.r * 1.5, region, o.vx * 0.2, o.vz * 0.2);
    this.dust(o.x, o.y + o.r * 0.7, o.z, 8, 1.3 + o.r * 0.6, o.r * 0.9, region);
    const l = v || 1;
    for (let q = Math.round(7 + o.r * 6); q > 0; q--) { const a = Math.random() * 6.283, r = Math.random() * o.r * 0.7, w = 0.8 + Math.random() * (1.4 + v * 0.35); this.chunk(o.x + Math.sin(a) * r, o.y + (Math.random() - 0.5) * o.r, o.z + Math.cos(a) * r, Math.sin(a) * w - (o.vx / l) * v * 0.12, (0.6 + Math.random()) * (1 + v * 0.45), Math.cos(a) * w - (o.vz / l) * v * 0.12, o.r * (0.16 + Math.random() * 0.24), 1.8 + Math.random() * 1.8, region); }
  }

  /** Pebbles and dust over the edge while a rock works itself loose. */
  private trickle(o: Rock, dt: number, n: number): void {
    if ((this.puff[n] -= dt) > 0) return;
    this.puff[n] = 0.05 + Math.random() * 0.09;
    const s = this.isle.slides[o.lane], b = (Math.random() - 0.5) * 2, x = s.lip.x + s.dx * 0.75 + s.dz * b, z = s.lip.z + s.dz * 0.75 - s.dx * b, v = 0.6 + Math.random() * 1.5;
    this.chunk(x, s.lip.y + 0.15, z, s.dx * v, 0.4 + Math.random(), s.dz * v, 0.06 + Math.random() * 0.11, 2.2, s.region);
    if (Math.random() < 0.6) this.dust(x, s.lip.y - 0.1, z, 1, 0.8, 0.5, s.region, s.dx * 0.8, s.dz * 0.8);
  }

  update(dt: number, rocks: Rocks): void {
    this.t += dt;
    const w = this.isle.world;
    rocks.list.forEach((o, n) => {
      const m = this.meshes[n], p = this.was[n], on = o.st !== 'off' && !(o.st === 'loose' && o.dud);
      m.visible = on && this.near(o.x, o.z, 130);
      if (o.st === 'loose' && this.near(o.x, o.z, 90)) this.trickle(o, dt, n);
      if (!on) return;
      if (o.st === 'loose') {
        // it works its way up out of the loose rock, and trembles harder and harder
        const up = clamp(o.t / 0.5, 0, 1), k = o.t / o.span, j = 0.02 + 0.05 * k * k;
        m.scale.setScalar(o.r * lerp(0.5, 1, up)); m.position.set(o.x + Math.sin(this.t * 61 + n) * j, o.y - (1 - up) * o.r * 1.5 + Math.abs(Math.sin(this.t * 47)) * j, o.z + Math.cos(this.t * 53 + n) * j);
        if (o.t < 0.1) m.quaternion.setFromEuler(new THREE.Euler(o.phase, o.phase * 2, o.phase * 3)); else m.rotateX(Math.sin(this.t * 38) * 0.02 * k);
        p.x = o.x; p.z = o.z; return;
      }
      const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz);
      if (d > 1e-4 && d < 3) m.quaternion.premultiply(QT.setFromAxisAngle(AX.set(dz / d, 0, -dx / d), d / o.r));
      p.x = o.x; p.z = o.z;
      // a rounded lump touches the ground with its flat sides too: sunk in a finger's breadth
      m.scale.setScalar(o.r); m.position.set(o.x, o.y - 0.06 * o.r, o.z);
      const v = Math.hypot(o.vx, o.vz);
      if (o.st === 'roll' && !o.air && v > 1.5 && (this.puff[n] -= dt * v) <= 0) {
        this.puff[n] = 0.5;
        if (this.near(o.x, o.z, 60)) { const { region } = this.isle.slides[o.lane]; this.dust(o.x - (o.vx / v) * o.r * 0.5, o.y - o.r + 0.1, o.z - (o.vz / v) * o.r * 0.5, 1, 0.55 + v * 0.05, o.r * 0.5, region, o.vx * 0.1, o.vz * 0.1); if (Math.random() < 0.18) this.chunk(o.x, o.y - o.r + 0.1, o.z, o.vx * 0.6 + (Math.random() - 0.5) * 3, 1.5 + Math.random() * 1.8, o.vz * 0.6 + (Math.random() - 0.5) * 3, 0.06 + Math.random() * 0.08, 1.1, region); }
      }
    });
    let any = false;
    for (let n = 0; n < CHUNKS; n++) {
      const c = this.chunks[n];
      if (!c) continue;
      any = true;
      if ((c.t += dt) >= c.life) { this.chunks[n] = null; this.inst.setMatrixAt(n, M.makeScale(0, 0, 0)); continue; }
      c.vy -= 19 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt;
      const g = w.ground(c.x, c.z) + c.s * 0.6;
      if (c.y < g) { if (g - c.y > 0.9) { c.vx *= -0.4; c.vz *= -0.4; c.x += c.vx * dt * 2; c.z += c.vz * dt * 2; } else { c.y = g; c.vy = c.vy < -2 ? -c.vy * 0.34 : 0; const k = Math.exp(-dt * 6); c.vx *= k; c.vz *= k; c.spin *= k; } }
      AX.set(c.ax, 0.3, c.az).normalize();
      M.compose(P.set(c.x, c.y, c.z), Q.setFromAxisAngle(AX, c.spin * c.t), S.setScalar(c.s * Math.min(1, (c.life - c.t) * 2.5)));
      this.inst.setMatrixAt(n, M);
    }
    if (any) this.inst.instanceMatrix.needsUpdate = true;
  }
}
