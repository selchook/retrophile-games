// The sea: a sheet of water that follows the camera, moved by the shared swells (waves.ts) and shaded
// in soft bands: deep blue far out, turquoise over the shallows round every island, white foam at the
// shore and on the crests, sparks of sun. Also the sky, the clouds, the boats' wakes and the spray.
import { THREE } from '@core/three';
import { WAVE_GLSL, waveY } from './waves';

export interface SeaLook {
  deep: number; mid: number; shallow: number; foam: number;
  /** Sky at the horizon (also the fog) and overhead, and the sun's colour. */
  low: number; high: number; glow: number;
  sun: [number, number, number];
  /** 0..1 strength of the sparkles. */
  glint: number;
}

export const MAP_R = 320;
const MAP_N = 200;

const NOISE = `
float h21(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }`;

export class Sea {
  readonly mesh: THREE.Mesh;
  private u: Record<string, THREE.IUniform>;
  private cell: number;

  /** `shore(x, z)`: metres to the nearest land (negative inside); `lane(x, z)`: 0..1 marked water. */
  constructor(readonly amp: number, look: SeaLook, shore: (x: number, z: number) => number, lane: (x: number, z: number) => number, fog: { near: number; far: number }, size = 620, seg = 150) {
    const data = new Uint8Array(MAP_N * MAP_N * 4);
    for (let j = 0; j < MAP_N; j++) for (let i = 0; i < MAP_N; i++) {
      const x = ((i + 0.5) / MAP_N * 2 - 1) * MAP_R, z = ((j + 0.5) / MAP_N * 2 - 1) * MAP_R, o = (j * MAP_N + i) * 4;
      const s = shore(x, z);
      data[o] = Math.max(0, Math.min(255, (s / 40) * 255));
      data[o + 1] = Math.max(0, Math.min(255, lane(x, z) * 255));
      data[o + 3] = 255;
    }
    const map = new THREE.DataTexture(data, MAP_N, MAP_N);
    map.minFilter = map.magFilter = THREE.LinearFilter;
    map.needsUpdate = true;
    this.cell = size / seg;
    // finer near the camera: the grid is squeezed towards its middle
    const g = new THREE.PlaneGeometry(2, 2, seg, seg);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const a = p.getX(i), b = p.getZ(i), r = Math.max(Math.abs(a), Math.abs(b)), k = r > 0 ? (0.34 * r + 0.66 * r * r * r) / r : 0;
      p.setXYZ(i, a * k * size * 0.5, 0, b * k * size * 0.5);
    }
    this.u = {
      uT: { value: 0 }, uAmp: { value: amp }, uMap: { value: map },
      uDeep: { value: new THREE.Color(look.deep) }, uMid: { value: new THREE.Color(look.mid) }, uShallow: { value: new THREE.Color(look.shallow) },
      uFoam: { value: new THREE.Color(look.foam) }, uLow: { value: new THREE.Color(look.low) }, uHigh: { value: new THREE.Color(look.high) }, uGlow: { value: new THREE.Color(look.glow) },
      uSun: { value: new THREE.Vector3(...look.sun).normalize() }, uGlint: { value: look.glint },
      uNear: { value: fog.near }, uFar: { value: fog.far },
    };
    const m = new THREE.ShaderMaterial({
      uniforms: this.u,
      vertexShader: `uniform float uT, uAmp; varying vec3 vP; varying vec3 vW;
${WAVE_GLSL}
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vec3 k = waveAt(w.xz, uT, uAmp); w.y += k.x; vP = w.xyz; vW = k; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `precision highp float;
uniform float uT, uGlint, uNear, uFar, uAmp; uniform sampler2D uMap; uniform vec3 uDeep, uMid, uShallow, uFoam, uLow, uHigh, uGlow, uSun; varying vec3 vP; varying vec3 vW;
${NOISE}
void main() {
  vec2 p = vP.xz; vec4 m = texture2D(uMap, p / ${(MAP_R * 2).toFixed(1)} + 0.5);
  float far = distance(cameraPosition, vP);
  float inMap = step(abs(p.x), ${MAP_R.toFixed(1)}) * step(abs(p.y), ${MAP_R.toFixed(1)});
  float shore = mix(40.0, m.r * 40.0, inMap), lane = m.g * inMap;
  float soft = 1.0 / (1.0 + far * 0.022);
  float r1 = vn(p * 0.55 + vec2(uT * 0.5, uT * 0.33)), r2 = vn(p * 1.25 - vec2(uT * 0.62, -uT * 0.4));
  vec3 n = normalize(vec3(-vW.y * 1.7 - (r1 - 0.5) * 0.7 * soft - (r2 - 0.5) * 0.5 * soft, 1.0, -vW.z * 1.7 - (r2 - 0.5) * 0.7 * soft + (r1 - 0.5) * 0.4 * soft));
  vec3 v = normalize(cameraPosition - vP);
  vec3 c = mix(uDeep, uMid, clamp(0.5 + vW.x * 0.7 + lane * 0.34, 0.0, 1.0));
  float sh = smoothstep(26.0, 2.0, shore);
  c = mix(c, uShallow, sh * 0.92);
  float light = clamp(dot(n, uSun), 0.0, 1.0);
  c *= 0.72 + 0.42 * light;
  // light through the tops of the waves
  c += uShallow * smoothstep(0.1, 0.9, vW.x / max(uAmp, 0.05)) * 0.13;
  float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
  c = mix(c, mix(uLow, uHigh, 0.35), clamp(fr * 0.72, 0.0, 0.62));
  vec3 hv = normalize(uSun + v);
  float sp = pow(max(dot(n, hv), 0.0), 170.0);
  c += uGlow * (smoothstep(0.25, 0.6, sp) * 0.9 + sp * 0.25) * uGlint;
  // fine cells of light, like a drawn sea
  float cell = abs(r1 - r2); 
  c += uFoam * smoothstep(0.035, 0.0, cell) * 0.17 * soft * (0.45 + 0.55 * light);
  // foam: rolling lines at the shore, torn caps on the crests
  float line = sin(shore * 1.5 - uT * 1.35 + r1 * 3.0);
  float f = smoothstep(7.5, 0.3, shore) * smoothstep(0.35, 0.8, line) * 0.75 + smoothstep(2.4, 0.6, shore + r2 * 1.2);
  f += smoothstep(0.74, 0.98, vW.x / max(uAmp, 0.05) + (r2 - 0.5) * 0.5) * smoothstep(0.42, 0.7, r1) * 0.55 * soft;
  c = mix(c, uFoam, clamp(f, 0.0, 0.92) * step(0.01, inMap + 0.0));
  c = mix(c, uLow, smoothstep(uNear, uFar, far));
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -1;
  }

  update(t: number, x: number, z: number): void {
    this.u.uT.value = t;
    // steps of a cell, so the vertices do not swim through the swell
    const s = this.cell;
    this.mesh.position.set(Math.round(x / s) * s, 0, Math.round(z / s) * s);
  }
}

/** The sky: a dome from the horizon's colour to the zenith's with a glowing sun. */
export function skyDome(look: SeaLook, moon = false): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uLow: { value: new THREE.Color(look.low) }, uHigh: { value: new THREE.Color(look.high) }, uGlow: { value: new THREE.Color(look.glow) }, uSun: { value: new THREE.Vector3(...look.sun).normalize() }, uMoon: { value: moon ? 1 : 0 } },
    vertexShader: 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uLow, uHigh, uGlow, uSun; uniform float uMoon; varying vec3 vD;
${NOISE}
void main() { vec3 d = normalize(vD); float k = smoothstep(0.0, 0.62, d.y); vec3 c = mix(uLow, uHigh, k);
  float s = max(dot(d, uSun), 0.0);
  c += uGlow * (pow(s, 9.0) * 0.26 + pow(s, 60.0) * 0.3);
  c = mix(c, uGlow, smoothstep(0.9988, 0.9993, s));
  if (uMoon > 0.5) { vec2 g = d.xz / (0.35 + abs(d.y)) * 34.0; float q = h21(floor(g)); vec2 f = fract(g) - 0.5; c += vec3(0.9, 0.92, 1.0) * step(0.965, q) * smoothstep(0.2, 0.0, length(f)) * smoothstep(0.12, 0.5, d.y); }
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -3;
  return mesh;
}

/** Puffy flat-bottomed clouds round the horizon, one mesh. */
export function clouds(color: number, shade: number, rnd: () => number, n = 16): THREE.Mesh {
  const pos: number[] = [], col: number[] = [];
  const a = new THREE.Color(color), b = new THREE.Color(shade), c = new THREE.Color(), base = new THREE.IcosahedronGeometry(1, 1).toNonIndexed();
  const bp = base.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < n; i++) {
    const ang = (i / n) * Math.PI * 2 + rnd() * 0.3, R = 300 + rnd() * 80, y = 52 + rnd() * 46, s = 9 + rnd() * 9;
    const puffs = 4 + Math.floor(rnd() * 3);
    for (let k = 0; k < puffs; k++) {
      const off = (k - (puffs - 1) / 2) * s * 1.05, r = s * (0.65 + rnd() * 0.5) * (1 - Math.abs(k - (puffs - 1) / 2) * 0.13);
      const cx = Math.sin(ang) * R + Math.cos(ang) * off, cz = Math.cos(ang) * R - Math.sin(ang) * off;
      for (let j = 0; j < bp.count; j++) {
        const vy = Math.max(bp.getY(j), -0.22);
        pos.push(cx + bp.getX(j) * r, y + vy * r * 0.72, cz + bp.getZ(j) * r);
        c.copy(b).lerp(a, Math.min(1, Math.max(0, vy * 0.7 + 0.45))).toArray(col, col.length);
      }
    }
  }
  base.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  m.frustumCulled = false;
  m.renderOrder = -2;
  return m;
}

// ------------------------------------------------------------------ wakes

const PTS = 44;
interface Trail { x: Float32Array; z: Float32Array; h: Float32Array; k: Float32Array; age: Float32Array; head: number; n: number; lx: number; lz: number }

/** White water behind every boat: a widening ribbon each, all in one mesh. */
export class Wakes {
  readonly mesh: THREE.Mesh;
  private trails: Trail[] = [];
  private pos: Float32Array; private uv: Float32Array;
  private u = { uFoam: { value: new THREE.Color(0xffffff) }, uT: { value: 0 } };

  constructor(readonly boats: number, foam: number, readonly amp: number, readonly spread = 1) {
    this.u.uFoam.value.set(foam);
    const verts = boats * PTS * 2;
    this.pos = new Float32Array(verts * 3); this.uv = new Float32Array(verts * 3);
    const idx: number[] = [];
    for (let b = 0; b < boats; b++) {
      this.trails.push({ x: new Float32Array(PTS), z: new Float32Array(PTS), h: new Float32Array(PTS), k: new Float32Array(PTS), age: new Float32Array(PTS).fill(99), head: 0, n: 0, lx: 1e9, lz: 0 });
      for (let i = 0; i < PTS - 1; i++) { const o = (b * PTS + i) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('trail', new THREE.BufferAttribute(this.uv, 3).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: 'attribute vec3 trail; varying vec3 vT; varying vec2 vP; void main() { vT = trail; vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uFoam; uniform float uT; varying vec3 vT; varying vec2 vP;
${NOISE}
void main() { float a = abs(vT.x), age = vT.y; float n = vn(vP * 2.1) * 0.6 + vn(vP * 4.7) * 0.4;
  float arms = smoothstep(0.62, 0.86, a) * smoothstep(1.0, 0.9, a);
  float body = smoothstep(0.62, 0.0, a) * (1.0 - age);
  float al = (arms * 0.95 + body * 0.95) * smoothstep(age * 0.95, age * 0.95 + 0.25, n + 0.18) * pow(1.0 - age, 0.8) * vT.z;
  gl_FragColor = vec4(uFoam, al * 0.9);
  #include <colorspace_fragment>
}`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  clear(): void { for (const t of this.trails) { t.age.fill(99); t.n = 0; t.lx = 1e9; } }

  /** Feeds a boat's stern; strength 0 while it flies. */
  feed(b: number, x: number, z: number, h: number, strength: number): void {
    const t = this.trails[b];
    if (Math.hypot(x - t.lx, z - t.lz) > 40) { t.age.fill(99); t.n = 0; }
    if (Math.hypot(x - t.lx, z - t.lz) < 0.85) { const i = t.head; if (t.n) { t.x[i] = x; t.z[i] = z; t.h[i] = h; } return; }
    t.head = (t.head + 1) % PTS; t.n = Math.min(PTS, t.n + 1);
    const i = t.head;
    t.x[i] = x; t.z[i] = z; t.h[i] = h; t.k[i] = strength; t.age[i] = 0; t.lx = x; t.lz = z;
  }

  update(dt: number, time: number): void {
    const life = 2.1;
    this.u.uT.value = time;
    for (let b = 0; b < this.boats; b++) {
      const t = this.trails[b];
      for (let j = 0; j < PTS; j++) {
        const i = (t.head - j + PTS * 2) % PTS, o = (b * PTS + j) * 2;
        t.age[i] += dt;
        const k = Math.min(1, t.age[i] / life), dead = j >= t.n || k >= 1;
        const w = (0.75 + t.age[i] * 2.1 * this.spread) , cs = Math.cos(t.h[i]) * w, sn = Math.sin(t.h[i]) * w;
        for (let s = 0; s < 2; s++) {
          const q = s ? 1 : -1, x = t.x[i] - cs * q, z = t.z[i] + sn * q, p = (o + s) * 3;
          this.pos[p] = x; this.pos[p + 2] = z;
          this.pos[p + 1] = dead ? -5 : waveY(x, z, time, this.amp) + 0.07;
          this.uv[p] = q; this.uv[p + 1] = k; this.uv[p + 2] = dead ? 0 : t.k[i];
        }
      }
    }
    const g = this.mesh.geometry;
    g.attributes.position.needsUpdate = true;
    g.attributes.trail.needsUpdate = true;
  }
}

// ------------------------------------------------------------------ spray, sparks

export interface Drop { x: number; y: number; z: number; vx?: number; vy?: number; vz?: number; life: number; size: number; grow?: number; alpha?: number; color?: number; gravity?: number; drag?: number }

/** Recycled soft points: spray, splashes, pick-up sparks, confetti. */
export class Spray {
  readonly points: THREE.Points;
  private n = 0;
  private d: { pos: Float32Array; col: Float32Array; siz: Float32Array; vel: Float32Array; life: Float32Array; max: Float32Array; s0: Float32Array; s1: Float32Array; al: Float32Array; g: Float32Array; dr: Float32Array };
  private c = new THREE.Color();

  constructor(readonly count: number, scale: number) {
    const f = (k: number): Float32Array => new Float32Array(count * k);
    this.d = { pos: f(3), col: f(3), siz: f(2), vel: f(3), life: f(1), max: f(1).fill(1), s0: f(1), s1: f(1), al: f(1), g: f(1), dr: f(1) };
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.d.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('pcol', new THREE.BufferAttribute(this.d.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('psiz', new THREE.BufferAttribute(this.d.siz, 2).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uS: { value: scale } },
      vertexShader: 'attribute vec3 pcol; attribute vec2 psiz; uniform float uS; varying vec3 vC; varying float vA; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vC = pcol; vA = psiz.y * smoothstep(0.6, 2.4, -p.z); gl_PointSize = min(psiz.x * uS / max(-p.z, 0.1), 220.0); gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying vec3 vC; varying float vA; void main() { float r = length(gl_PointCoord - 0.5); if (r > 0.5 || vA <= 0.003) discard; gl_FragColor = vec4(vC, vA * smoothstep(0.5, 0.26, r));
  #include <colorspace_fragment>
}`,
    }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
  }

  emit(e: Drop): void {
    const i = this.n; this.n = (i + 1) % this.count;
    const d = this.d;
    d.pos.set([e.x, e.y, e.z], i * 3); d.vel.set([e.vx ?? 0, e.vy ?? 0, e.vz ?? 0], i * 3);
    d.life[i] = d.max[i] = e.life; d.s0[i] = e.size; d.s1[i] = e.grow ?? e.size; d.al[i] = e.alpha ?? 1; d.g[i] = e.gravity ?? 0; d.dr[i] = e.drag ?? 0;
    this.c.set(e.color ?? 0xffffff).toArray(d.col, i * 3);
  }

  update(dt: number): void {
    const d = this.d;
    for (let i = 0; i < this.count; i++) {
      if (d.life[i] <= 0) { d.siz[i * 2 + 1] = 0; continue; }
      d.life[i] -= dt;
      const k = 1 - Math.max(0, d.life[i]) / d.max[i], dr = Math.exp(-d.dr[i] * dt), o = i * 3;
      d.vel[o] *= dr; d.vel[o + 2] *= dr; d.vel[o + 1] = d.vel[o + 1] * dr - d.g[i] * dt;
      d.pos[o] += d.vel[o] * dt; d.pos[o + 1] += d.vel[o + 1] * dt; d.pos[o + 2] += d.vel[o + 2] * dt;
      d.siz[i * 2] = d.s0[i] + (d.s1[i] - d.s0[i]) * k;
      d.siz[i * 2 + 1] = d.life[i] > 0 ? d.al[i] * Math.min(1, (1 - k) * 2.2) : 0;
    }
    const g = this.points.geometry;
    g.attributes.position.needsUpdate = g.attributes.pcol.needsUpdate = g.attributes.psiz.needsUpdate = true;
  }
}
