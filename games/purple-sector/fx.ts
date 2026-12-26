// Purple Sector: what the cars throw up: water, tyre smoke, dust and sparks (one draw call), and rubber
// on the road. The rain itself is in rain.ts.
import { THREE, type World3D } from '@core/three';
import { adrift } from './body';
import { sideOf, wingGone } from './damage';
import type { Car } from './race';
import { clamp } from './defs';

const N = 2000;
type Kind = 0 | 1 | 2; // soft puff, spark, drop
export class Fx {
  private a = new Float32Array(N * 4); private b = new Float32Array(N * 4); private v = new Float32Array(N * 3); private life = new Float32Array(N); private age = new Float32Array(N); private grow = new Float32Array(N); private size = new Float32Array(N); private drag = new Float32Array(N); private fall = new Float32Array(N); private alpha = new Float32Array(N); private i = 0;
  private g = new THREE.InstancedBufferGeometry(); private acc: number[] = [];
  private skid: THREE.Mesh; private sPos: Float32Array; private sAl: Float32Array; private sk = 0; private last = new Map<number, { x: number; y: number; z: number; h: number }[]>(); private skN: number; private skDirty = false;

  constructor(w: World3D, private low: boolean) {
    const quad = new THREE.PlaneGeometry(1, 1); this.g.index = quad.index; this.g.setAttribute('position', quad.getAttribute('position')); this.g.setAttribute('aP', new THREE.InstancedBufferAttribute(this.a, 4).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('aC', new THREE.InstancedBufferAttribute(this.b, 4).setUsage(THREE.DynamicDrawUsage)); this.g.instanceCount = N;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.NormalBlending, vertexShader: 'attribute vec4 aP; attribute vec4 aC; varying vec4 vC; varying vec2 vU; varying float vR; void main(){ vU=position.xy*2.; vC=aC; vR=float(gl_InstanceID); vec4 p=viewMatrix*vec4(aP.xyz,1.); p.xy+=position.xy*aP.w; gl_Position=aC.a<=0.?vec4(2.,2.,2.,1.):projectionMatrix*p; }', fragmentShader: 'varying vec4 vC; varying vec2 vU; varying float vR; float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec4 h=fract(sin(vec4(dot(i,vec2(12.9,78.2)),dot(i+vec2(1.,0.),vec2(12.9,78.2)),dot(i+vec2(0.,1.),vec2(12.9,78.2)),dot(i+1.,vec2(12.9,78.2))))*43758.5); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); } void main(){ float d=dot(vU,vU); if(d>1.) discard; float hot=step(1.5,vC.a); float a=1.-d; if(hot<.5){ vec2 q=vU*1.9+vR*3.17; float w=n2(q)*.62+n2(q*2.3)*.38; a=pow(1.-d,1.3)*smoothstep(.12,.78,w+(1.-d)*.22)*1.35*vC.a; } gl_FragColor=vec4(vC.rgb,a);\n#include <colorspace_fragment>\n}' });
    const o = new THREE.Mesh(this.g, m); o.frustumCulled = false; o.renderOrder = 40; w.scene.add(o);
    // rubber: a ring of short strips
    this.skN = low ? 240 : 520; this.sPos = new Float32Array(this.skN * 12); this.sAl = new Float32Array(this.skN * 4); const sg = new THREE.BufferGeometry(), idx: number[] = []; for (let i = 0; i < this.skN; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); sg.setIndex(idx); sg.setAttribute('position', new THREE.BufferAttribute(this.sPos, 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('aA', new THREE.BufferAttribute(this.sAl, 1).setUsage(THREE.DynamicDrawUsage));
    this.skid = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute float aA; varying float v; void main(){ v=aA; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor=vec4(.02,.02,.025,v); }' })); this.skid.frustumCulled = false; this.skid.renderOrder = 6; w.scene.add(this.skid);
  }

  private put(k: Kind, x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, g: number, b: number, al: number, size: number, grow: number, life: number): void {
    const i = this.i = (this.i + 1) % N; this.a.set([x, y, z, size], i * 4); this.b.set([r, g, b, al], i * 4); this.v.set([vx, vy, vz], i * 3); this.life[i] = life; this.age[i] = 0; this.grow[i] = grow; this.size[i] = size; this.alpha[i] = al; this.drag[i] = k === 1 ? 0.6 : 2.4; this.fall[i] = k === 1 ? 9 : k === 2 ? 5 : -0.4;
  }
  sparks(x: number, y: number, z: number, vx: number, vz: number, n: number): void { for (let i = 0; i < n; i++) this.put(1, x + (Math.random() - 0.5) * 0.6, y + 0.06, z + (Math.random() - 0.5) * 0.6, vx * (0.55 + Math.random() * 0.4) + (Math.random() - 0.5) * 5, 1 + Math.random() * 4, vz * (0.55 + Math.random() * 0.4) + (Math.random() - 0.5) * 5, 1, 0.62 + Math.random() * 0.3, 0.2, 2, 0.05 + Math.random() * 0.05, 0, 0.25 + Math.random() * 0.45); }

  /** `air`: the colour of the haze, which spray takes on. */
  cars(cars: Car[], dt: number, eye: THREE.Vector3, wet: number, dust: [number, number, number], air: THREE.Color): void {
    const rnd = Math.random;
    for (const c of cars) {
      if (c.gone || (c.x - eye.x) ** 2 + (c.z - eye.z) ** 2 > 130 * 130) continue; const sn = Math.sin(c.h), cs = Math.cos(c.h), at = (l: number, w: number): [number, number] => [c.x + sn * l + cs * w, c.z + cs * l - sn * w], vx = Math.sin(c.dir) * c.v, vz = Math.cos(c.dir) * c.v;
      const lost = adrift(c) && c.v > 4, near = (c.x - eye.x) ** 2 + (c.z - eye.z) ** 2 < 45 * 45, thin = near && !this.low ? 0.5 : 1, spray = wet > 0.12 && c.v > 10 && c.mode !== 'pit' ? clamp((wet - 0.12) / 0.5, 0, 1) * clamp((c.v - 10) / 55, 0, 1) : 0; let q = (this.acc[c.id] ?? 0) + dt * (this.low ? 26 + 14 * spray : spray > 0 ? (near ? 60 + 170 * spray : 30 + 50 * spray) : 46) * (lost ? 1.8 : 1); const n = Math.floor(q); q -= n; this.acc[c.id] = q;
      for (let i = 0; i < n; i++) {
        const side = rnd() < 0.5 ? 1 : -1, [x, z] = at(lost && rnd() < 0.5 ? 1.72 : -1.9, side * 0.75);
        // the tyres pump water off the road: a white fan low behind each of them, and what the wing lifts into a plume that hangs in the air
        if (spray > 0) {
          const f = rnd(), grey = 0.9 + rnd() * 0.16, r = air.r * 1.28 * grey, g = air.g * 1.28 * grey, b = air.b * 1.26 * grey;
          if (f < 0.42) { const front = rnd() < 0.3, [wx, wz] = at((front ? 1.45 : -1.85) - rnd() * 0.3, side * (0.82 + rnd() * 0.12)); this.put(2, wx, c.y + 0.12 + rnd() * 0.12, wz, vx * 0.72 + cs * side * (1 + rnd() * 2.6), 1.2 + rnd() * 3.4 * spray, vz * 0.72 - sn * side * (1 + rnd() * 2.6), r, g, b, 0.5 * spray * thin, 0.24, 1.9 * spray, 0.26 + rnd() * 0.24); }
          else { const [wx, wz] = at(-2.2 - rnd() * 0.5, (rnd() - 0.5) * 1.5); this.put(0, wx, c.y + 0.35 + rnd() * 0.5, wz, vx * 0.42 + (rnd() - 0.5) * 3, 1.3 + rnd() * 3 * spray, vz * 0.42 + (rnd() - 0.5) * 3, r, g, b, 0.3 * spray * thin, 0.7 + rnd() * 0.5, 4.4 * spray, 0.7 + rnd() * 0.8); }
        }
        // a car that slides through gravel or grass throws it up in a sheet
        else if (c.ground === 2 && lost && rnd() < 0.45) this.put(2, x, c.y + 0.1, z, vx * 0.7 + (rnd() - 0.5) * 5, 2 + rnd() * 4.5, vz * 0.7 + (rnd() - 0.5) * 5, dust[0] * 0.7, dust[1] * 0.7, dust[2] * 0.7, 0.85, 0.07 + rnd() * 0.09, 0, 0.5 + rnd() * 0.5);
        else if (c.ground === 2 && c.v > 6) this.put(0, x, c.y + 0.2, z, vx * 0.3 + (rnd() - 0.5) * 3, 1 + rnd() * 1.6, vz * 0.3 + (rnd() - 0.5) * 3, dust[0], dust[1], dust[2], 0.36, 0.7, 2.6, 0.7 + rnd() * 0.6);
        else if ((c.slip > 0.45 || (c.spin > 0.45 && c.v < 30)) && c.v > 2) this.put(0, x, c.y + 0.18, z, vx * 0.25 + (rnd() - 0.5) * 2, 0.7 + rnd(), vz * 0.25 + (rnd() - 0.5) * 2, 0.86, 0.86, 0.88, (lost ? 0.36 : 0.22) * clamp(Math.max(c.slip, c.spin), 0, 1), 0.6, 2.4, 0.6 + rnd() * 0.7);
      }
      // what is broken: a bare corner and a hanging wing throw sparks, a tyre without air smokes, a stopped wreck steams
      if (c.damage > 0) {
        const p = c.parts; if (p.lost >= 0 && c.v > 2.5 && rnd() < dt * 40) { const [x, z] = at(p.lost < 2 ? 1.72 : -1.62, sideOf(p.lost) * 0.7); this.sparks(x, c.y, z, vx, vz, 6); }
        if (wingGone(p) === 1 && c.v > 16 && rnd() < dt * 7) { const [x, z] = at(2.5, -p.side * 0.5); this.sparks(x, c.y, z, vx, vz, 4); }
        for (let i = 0; i < 4; i++) if (p.air[i] > 0.4 && c.v > 9 && rnd() < dt * 16) { const [x, z] = at(i < 2 ? 1.6 : -1.75, sideOf(i) * 0.8); this.put(0, x, c.y + 0.2, z, vx * 0.35 + (rnd() - 0.5), 0.7 + rnd(), vz * 0.35 + (rnd() - 0.5), 0.55, 0.55, 0.58, 0.24, 0.45, 2, 0.6 + rnd() * 0.5); }
        if (c.out && c.outT > 0 && c.outT < 9 && rnd() < dt * 9) { const [x, z] = at(-0.4 + rnd() * 0.4, rnd() < 0.5 ? 0.55 : -0.55); this.put(0, x, c.y + 0.65, z, (rnd() - 0.5) * 0.6, 0.9 + rnd() * 0.7, (rnd() - 0.5) * 0.6, 0.86, 0.88, 0.92, 0.2, 0.4, 2.2, 1.4 + rnd()); }
      }
      if (c.v > 68 && wet < 0.3 && rnd() < dt * (c.boosting ? 5 : 1.6)) { const [x, z] = at(-1.2, (rnd() - 0.5) * 0.6); this.sparks(x, c.y, z, vx, vz, 7); }
      // rubber on the road
      const slide = wet < 0.4 && c.ground === 0 && (c.slip > 0.5 || (c.spin > 0.5 && c.v < 24)) ? clamp(Math.max(c.slip, c.spin) * 0.55, 0, 0.5) : 0, prev = this.last.get(c.id); const now = (lost ? [2, -2, 1, -1] : [1, -1]).map((w) => { const [x, z] = at(Math.abs(w) > 1 ? 1.72 : -1.62, Math.sign(w) * 0.765); return { x, y: c.y + 0.02, z, h: lost ? c.dir : c.h }; });
      if (slide > 0 && prev && prev.length === now.length) { if (Math.hypot(now[0].x - prev[0].x, now[0].z - prev[0].z) > 0.55) { for (let w = 0; w < now.length; w++) { const p = prev[w], r = now[w], k = this.sk = (this.sk + 1) % this.skN, W = 0.17, ca = Math.cos(p.h) * W, sa = -Math.sin(p.h) * W, cb = Math.cos(r.h) * W, sb = -Math.sin(r.h) * W; if (Math.hypot(p.x - r.x, p.z - r.z) < 5) { this.sPos.set([p.x + ca, p.y, p.z + sa, p.x - ca, p.y, p.z - sa, r.x + cb, r.y, r.z + sb, r.x - cb, r.y, r.z - sb], k * 12); this.sAl.fill(slide, k * 4, k * 4 + 4); this.skDirty = true; } } this.last.set(c.id, now); } } else if (slide > 0) this.last.set(c.id, now); else this.last.delete(c.id);
    }
  }

  update(dt: number): void {
    for (let i = 0; i < N; i++) { if (this.life[i] <= 0) continue; const k = (this.age[i] += dt) / this.life[i]; if (k >= 1) { this.life[i] = 0; this.b[i * 4 + 3] = 0; continue; } const d = Math.exp(-this.drag[i] * dt); this.v[i * 3] *= d; this.v[i * 3 + 2] *= d; this.v[i * 3 + 1] -= this.fall[i] * dt; for (let j = 0; j < 3; j++) this.a[i * 4 + j] += this.v[i * 3 + j] * dt; this.a[i * 4 + 3] = this.size[i] + this.grow[i] * k; if (this.alpha[i] < 1.5) this.b[i * 4 + 3] = this.alpha[i] * (1 - k) * Math.min(1, k * 8); }
    (this.g.getAttribute('aP') as THREE.BufferAttribute).needsUpdate = true; (this.g.getAttribute('aC') as THREE.BufferAttribute).needsUpdate = true;
    if (this.skDirty) { this.skDirty = false; const g = this.skid.geometry; (g.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true; (g.getAttribute('aA') as THREE.BufferAttribute).needsUpdate = true; }
  }
}
