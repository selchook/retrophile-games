// Apex Cup: effects in the 3D world. Soft particles (dust, smoke, spray, sparks, nitro flame) as one
// THREE.Points per blend mode with recycled slots, and tyre marks as one instanced mesh with a
// ring buffer that fades by age in its shader. Nothing here allocates per frame.
import { THREE } from '@core/three';

const P_VERT = `
attribute float psize;
attribute float palpha;
attribute vec3 pcolor;
uniform float uScale;
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = min(psize * uScale / -mv.z, 220.0);
  gl_Position = projectionMatrix * mv;
  vAlpha = palpha;
  vColor = pcolor;
}`;
const P_FRAG = `
varying float vAlpha;
varying vec3 vColor;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5 || vAlpha <= 0.0) discard;
  gl_FragColor = vec4(vColor * (1.0 - d * 0.3), vAlpha * smoothstep(0.5, 0.12, d));
}`;

export interface Emit {
  x: number; y: number; z: number;
  vx?: number; vy?: number; vz?: number;
  life: number;
  size: number;
  grow?: number;
  alpha?: number;
  color: number;
  gravity?: number;
  drag?: number;
}

export class Particles {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private size: Float32Array;
  private alpha: Float32Array;
  private color: Float32Array;
  private vel: Float32Array;
  private life: Float32Array;
  private max: Float32Array;
  private s0: Float32Array;
  private s1: Float32Array;
  private a0: Float32Array;
  private grav: Float32Array;
  private drag: Float32Array;
  private next = 0;
  private c = new THREE.Color();
  private mat: THREE.ShaderMaterial;

  constructor(private count: number, additive: boolean, private viewH: number) {
    const f = () => new Float32Array(count);
    this.pos = new Float32Array(count * 3);
    this.color = new Float32Array(count * 3);
    this.vel = new Float32Array(count * 3);
    this.size = f(); this.alpha = f(); this.life = f(); this.max = f(); this.s0 = f(); this.s1 = f(); this.a0 = f(); this.grav = f(); this.drag = f();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('psize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('palpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('pcolor', new THREE.BufferAttribute(this.color, 3).setUsage(THREE.DynamicDrawUsage));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: P_VERT, fragmentShader: P_FRAG,
      uniforms: { uScale: { value: 1 } },
      transparent: true, depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.setFov(50);
    this.points = new THREE.Points(geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 4 : 3;
  }

  setFov(fov: number): void {
    this.mat.uniforms.uScale.value = this.viewH / (2 * Math.tan((fov * Math.PI) / 360));
  }

  emit(e: Emit): void {
    const i = this.next;
    this.next = (this.next + 1) % this.count;
    this.pos[i * 3] = e.x; this.pos[i * 3 + 1] = e.y; this.pos[i * 3 + 2] = e.z;
    this.vel[i * 3] = e.vx ?? 0; this.vel[i * 3 + 1] = e.vy ?? 0; this.vel[i * 3 + 2] = e.vz ?? 0;
    this.life[i] = this.max[i] = e.life;
    this.s0[i] = e.size; this.s1[i] = e.grow ?? e.size;
    this.a0[i] = e.alpha ?? 1;
    this.grav[i] = e.gravity ?? 0;
    this.drag[i] = e.drag ?? 0;
    this.c.setHex(e.color).toArray(this.color, i * 3);
    this.size[i] = e.size;
    this.alpha[i] = 0;
  }

  update(dt: number): void {
    for (let i = 0; i < this.count; i++) {
      if (this.life[i] <= 0) { this.alpha[i] = 0; continue; }
      this.life[i] -= dt;
      const k = Math.max(0, this.life[i] / this.max[i]);
      const dr = Math.max(0, 1 - this.drag[i] * dt);
      const j = i * 3;
      this.vel[j] *= dr; this.vel[j + 2] *= dr;
      this.vel[j + 1] = this.vel[j + 1] * dr - this.grav[i] * dt;
      this.pos[j] += this.vel[j] * dt; this.pos[j + 1] += this.vel[j + 1] * dt; this.pos[j + 2] += this.vel[j + 2] * dt;
      this.size[i] = this.s1[i] + (this.s0[i] - this.s1[i]) * k;
      this.alpha[i] = this.a0[i] * Math.min(1, (1 - k) * 10) * Math.min(1, k * 1.8);
    }
    const g = this.points.geometry;
    for (const n of ['position', 'psize', 'palpha', 'pcolor']) (g.getAttribute(n) as THREE.BufferAttribute).needsUpdate = true;
  }

  clear(): void {
    this.life.fill(0);
    this.alpha.fill(0);
  }
}

const M_VERT = `
attribute float aBorn;
attribute float aShade;
uniform float uNow;
uniform float uLife;
varying float vAlpha;
varying vec2 vUv;
void main() {
  float age = (uNow - aBorn) / uLife;
  vAlpha = (age < 0.0 || age > 1.0) ? 0.0 : (1.0 - age * age) * aShade;
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
}`;
const M_FRAG = `
uniform vec3 uColor;
varying float vAlpha;
varying vec2 vUv;
void main() {
  float a = vAlpha * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
  if (a <= 0.01) discard;
  gl_FragColor = vec4(uColor, a);
}`;

/** Tyre marks: dark quads laid under the rear wheels while a car slides or brakes hard. */
export class SkidMarks {
  readonly mesh: THREE.InstancedMesh;
  private born: THREE.InstancedBufferAttribute;
  private shade: THREE.InstancedBufferAttribute;
  private mat: THREE.ShaderMaterial;
  private next = 0;
  private now = 0;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private p = new THREE.Vector3();
  private s = new THREE.Vector3();
  private up = new THREE.Vector3(0, 1, 0);
  private last = new Map<string, { x: number; y: number; z: number; t: number }>();

  constructor(private readonly max = 1000, life = 9) {
    const geo = new THREE.PlaneGeometry(1, 1);
    geo.rotateX(-Math.PI / 2);
    this.born = new THREE.InstancedBufferAttribute(new Float32Array(max).fill(-999), 1);
    this.shade = new THREE.InstancedBufferAttribute(new Float32Array(max), 1);
    geo.setAttribute('aBorn', this.born);
    geo.setAttribute('aShade', this.shade);
    this.mat = new THREE.ShaderMaterial({
      vertexShader: M_VERT, fragmentShader: M_FRAG,
      uniforms: { uNow: { value: 0 }, uLife: { value: life }, uColor: { value: new THREE.Color(0x1d1d22) } },
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    });
    this.mesh = new THREE.InstancedMesh(geo, this.mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
    this.m.makeScale(0, 0, 0);
    for (let i = 0; i < max; i++) this.mesh.setMatrixAt(i, this.m);
  }

  mark(id: string, x: number, y: number, z: number, strength: number, width = 0.16): void {
    const prev = this.last.get(id);
    this.last.set(id, { x, y, z, t: this.now });
    if (!prev || this.now - prev.t > 0.1) return;
    const dx = x - prev.x, dz = z - prev.z, len = Math.hypot(dx, dz);
    if (len < 0.04 || len > 1.5) return;
    const i = this.next;
    this.next = (this.next + 1) % this.max;
    this.p.set((x + prev.x) / 2, (y + prev.y) / 2 + 0.02, (z + prev.z) / 2);
    this.q.setFromAxisAngle(this.up, Math.atan2(-dz, dx));
    this.s.set(len + 0.03, 1, width);
    this.m.compose(this.p, this.q, this.s);
    this.mesh.setMatrixAt(i, this.m);
    this.mesh.instanceMatrix.needsUpdate = true;
    this.born.setX(i, this.now);
    this.born.needsUpdate = true;
    this.shade.setX(i, Math.max(0, Math.min(1, strength)) * 0.6);
    this.shade.needsUpdate = true;
  }

  lift(id: string): void {
    this.last.delete(id);
  }

  update(dt: number): void {
    this.now += dt;
    this.mat.uniforms.uNow.value = this.now;
  }

  clear(): void {
    this.born.array.fill(-999);
    this.born.needsUpdate = true;
    this.last.clear();
  }
}
