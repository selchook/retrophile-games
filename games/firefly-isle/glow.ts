// Firefly Isle: everything that glows or flies about in specks: the fireflies, the ones the walker
// carries, bees, sparks, splashes and dust. One points mesh, one shader.
import { THREE, type World3D } from '@core/three';

const VERT = `attribute vec4 aC; attribute vec4 aK; uniform float uTime, uScale; varying vec4 vC; varying float vHard;
  void main() {
    vec3 p = position; float t = uTime * aK.y + aK.z; float w = aK.x;
    p += w * vec3(sin(t * 1.3) + .5 * sin(t * 2.9 + aK.z), .7 * sin(t * 1.7 + 1.), cos(t * 1.1 + aK.z * 2.) + .5 * cos(t * 2.3));
    vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m;
    vHard = aK.w; float tw = aK.w < .5 ? .82 + .18 * sin(uTime * 3.1 + aK.z * 9.) : 1.;
    gl_PointSize = min(aC.a * tw * uScale / max(-m.z, .1), 300.); vC = vec4(aC.rgb, 1.); if (aC.a <= 0.) gl_Position = vec4(2., 2., 2., 1.);
  }`;
const FRAG = `varying vec4 vC; varying float vHard; uniform float uDark;
  void main() {
    float d = length(gl_PointCoord - .5) * 2., fade = 1.; if (d > 1.) discard;
    if (vHard > .9) { gl_FragColor = vec4(vC.rgb, 1.); if (d > .86) discard; }
    else if (vHard > .5) { fade = (vHard - .5) * 1.1 * (1. - smoothstep(.1, 1., d)); gl_FragColor = vec4(vC.rgb * (1. - .75 * uDark), 1.); }
    else {
      float core = 1. - smoothstep(.17, .24, d), rim = 1. - smoothstep(.24, .34, d), halo = pow(1. - d, 2.2);
      vec3 c = mix(vC.rgb * vec3(.95, .55, .12), vec3(1., .98, .78), core) * rim + vC.rgb * halo * (.55 + .5 * uDark);
      gl_FragColor = vec4(c, max(rim * .95, halo * (.34 - .3 * uDark)));
    }
    #include <colorspace_fragment>
    gl_FragColor *= fade;
  }`;

/** A pool of specks. Slots are plain numbers; a size of 0 hides one. */
export class Glow {
  readonly points: THREE.Points;
  private pos: Float32Array; private col: Float32Array; private kin: Float32Array;
  readonly uni = { uTime: { value: 0 }, uScale: { value: 700 }, uDark: { value: 0 } };
  constructor(world: World3D, readonly max: number) {
    this.pos = new Float32Array(max * 3); this.col = new Float32Array(max * 4); this.kin = new Float32Array(max * 4);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(this.col, 4)); g.setAttribute('aK', new THREE.BufferAttribute(this.kin, 4));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.uni, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.points.frustumCulled = false; this.points.renderOrder = 6;
    world.scene.add(this.points);
    this.uni.uScale.value = world.renderer.domElement.height / (2 * Math.tan((world.camera.fov * Math.PI) / 360));
  }
  /** Sets one speck: place, colour, size in metres, how far and fast it wanders, soft (a light, 0), dust (0.5, gone, to 0.9, thick) or hard (a drop, a bee, 1). */
  set(n: number, x: number, y: number, z: number, c: THREE.Color, size: number, wander = 0, speed = 1, phase = n * 1.7, hard = 0): void {
    this.pos[n * 3] = x; this.pos[n * 3 + 1] = y; this.pos[n * 3 + 2] = z;
    this.col[n * 4] = c.r; this.col[n * 4 + 1] = c.g; this.col[n * 4 + 2] = c.b; this.col[n * 4 + 3] = size;
    this.kin[n * 4] = wander; this.kin[n * 4 + 1] = speed; this.kin[n * 4 + 2] = phase; this.kin[n * 4 + 3] = hard;
    this.dirty = true;
  }
  move(n: number, x: number, y: number, z: number): void { this.pos[n * 3] = x; this.pos[n * 3 + 1] = y; this.pos[n * 3 + 2] = z; this.dirty = true; }
  size(n: number, s: number): void { if (this.col[n * 4 + 3] !== s) { this.col[n * 4 + 3] = s; this.dirty = true; } }
  hard(n: number, k: number): void { this.kin[n * 4 + 3] = k; this.dirty = true; }
  private dirty = true;
  update(dt: number, dark: number): void {
    this.uni.uTime.value += dt; this.uni.uDark.value = dark;
    if (this.dirty) { this.dirty = false; const a = this.points.geometry.attributes; a.position.needsUpdate = a.aC.needsUpdate = a.aK.needsUpdate = true; }
  }
}

interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number; s: number; g: number; drag: number; dust: boolean }
/** Short-lived bits: dust, drops, sparks, leaves. */
export class Bits {
  private list: (Bit | null)[] = []; private glow: Glow; private next = 0;
  constructor(world: World3D, readonly max = 340) { this.glow = new Glow(world, max); this.list = new Array(max).fill(null); }
  add(x: number, y: number, z: number, vx: number, vy: number, vz: number, c: THREE.Color, s: number, life: number, g = 9, look: boolean | 'dust' = true, drag = 0.4): void {
    const n = this.next; this.next = (n + 1) % this.max;
    this.list[n] = { x, y, z, vx, vy, vz, t: 0, life, s, g, drag, dust: look === 'dust' };
    this.glow.set(n, x, y, z, c, s, 0, 1, n, look === 'dust' ? 0.6 : Number(look));
  }
  burst(x: number, y: number, z: number, color: number, n: number, speed: number, o: { up?: number; s?: number; life?: number; g?: number; hard?: boolean; spread?: number } = {}): void {
    const c = new THREE.Color(color), sp = o.spread ?? 0.2;
    for (let q = 0; q < n; q++) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * speed; this.add(x + (Math.random() - 0.5) * sp, y + (Math.random() - 0.5) * sp, z + (Math.random() - 0.5) * sp, Math.sin(a) * r, (o.up ?? 2) * (0.5 + Math.random() * 0.8), Math.cos(a) * r, c, (o.s ?? 0.14) * (0.6 + Math.random() * 0.8), (o.life ?? 0.7) * (0.7 + Math.random() * 0.6), o.g ?? 9, o.hard ?? true); }
  }
  update(dt: number, dark: number): void {
    for (let n = 0; n < this.max; n++) {
      const b = this.list[n];
      if (!b) continue;
      if ((b.t += dt) >= b.life) { this.list[n] = null; this.glow.size(n, 0); continue; }
      b.vy -= b.g * dt; const k = Math.exp(-b.drag * dt); b.vx *= k; b.vz *= k;
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      this.glow.move(n, b.x, b.y, b.z);
      // dust spreads out and thins; anything else shrinks away
      const u = b.t / b.life;
      if (b.dust) { this.glow.size(n, b.s * (0.55 + 1.05 * Math.sqrt(u))); this.glow.hard(n, 0.5 + 0.4 * Math.min(1, u * 9) * (1 - u)); } else this.glow.size(n, b.s * Math.min(1, (1 - u) * 2.4));
    }
    this.glow.update(dt, dark);
  }
}
