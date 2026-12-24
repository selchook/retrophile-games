// Purple Sector: what the cars throw up: water, tyre smoke, dust and sparks (one draw call), rubber
// on the road, and the rain itself.
import { THREE, type World3D } from '@core/three';
import { sideOf, wingGone } from './damage';
import type { Car } from './race';
import { clamp } from './defs';

const N = 520;
type Kind = 0 | 1 | 2; // soft puff, spark, drop
export class Fx {
  private a = new Float32Array(N * 4); private b = new Float32Array(N * 4); private v = new Float32Array(N * 3); private life = new Float32Array(N); private age = new Float32Array(N); private grow = new Float32Array(N); private size = new Float32Array(N); private drag = new Float32Array(N); private fall = new Float32Array(N); private alpha = new Float32Array(N); private i = 0;
  private g = new THREE.InstancedBufferGeometry(); private t = 0; private acc: number[] = [];
  private rainM: THREE.LineSegments; private rainU = { uT: { value: 0 }, uA: { value: 0 }, uV: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() } };
  private skid: THREE.Mesh; private sPos: Float32Array; private sAl: Float32Array; private sk = 0; private last = new Map<number, { x: number; y: number; z: number; h: number }[]>(); private skN: number; private skDirty = false;

  constructor(w: World3D, private low: boolean, night: boolean) {
    const quad = new THREE.PlaneGeometry(1, 1); this.g.index = quad.index; this.g.setAttribute('position', quad.getAttribute('position')); this.g.setAttribute('aP', new THREE.InstancedBufferAttribute(this.a, 4).setUsage(THREE.DynamicDrawUsage)); this.g.setAttribute('aC', new THREE.InstancedBufferAttribute(this.b, 4).setUsage(THREE.DynamicDrawUsage)); this.g.instanceCount = N;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.NormalBlending, vertexShader: 'attribute vec4 aP; attribute vec4 aC; varying vec4 vC; varying vec2 vU; void main(){ vU=position.xy*2.; vC=aC; vec4 p=viewMatrix*vec4(aP.xyz,1.); p.xy+=position.xy*aP.w; gl_Position=aC.a<=0.?vec4(2.,2.,2.,1.):projectionMatrix*p; }', fragmentShader: 'varying vec4 vC; varying vec2 vU; void main(){ float d=dot(vU,vU); if(d>1.) discard; float hot=step(1.5,vC.a); float a=hot>.5?(1.-d):pow(1.-d,1.4)*vC.a; gl_FragColor=vec4(vC.rgb,a);\n#include <colorspace_fragment>\n}' });
    const o = new THREE.Mesh(this.g, m); o.frustumCulled = false; o.renderOrder = 40; w.scene.add(o);
    // rain: streaks in a box that travels with the camera
    const R = low ? 700 : 1500, p = new Float32Array(R * 6), e = new Float32Array(R * 2); for (let i = 0; i < R; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y, z], i * 6); e.set([0, 1], i * 2); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(p, 3)); rg.setAttribute('aE', new THREE.BufferAttribute(e, 1));
    this.rainM = new THREE.LineSegments(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: this.rainU, vertexShader: `attribute float aE; uniform float uT; uniform vec3 uV,uC; varying float vA; void main(){ vec3 B=vec3(26.,16.,26.); vec3 p=position*B; p.y-=uT*17.; p=mod(p-uC,B)-B*.5+uC; vec3 vel=vec3(0.,-17.,0.)-uV*.85; p+=vel*aE*.022; vec4 q=viewMatrix*vec4(p,1.); vA=smoothstep(.6,3.,-q.z)*(1.-aE*.7); gl_Position=projectionMatrix*q; }`, fragmentShader: `uniform float uA; varying float vA; void main(){ gl_FragColor=vec4(${night ? '.75,.72,.85' : '.80,.86,.92'},uA*vA); }` }));
    this.rainM.frustumCulled = false; this.rainM.renderOrder = 45; this.rainM.visible = false; w.scene.add(this.rainM);
    // rubber: a ring of short strips
    this.skN = low ? 240 : 520; this.sPos = new Float32Array(this.skN * 12); this.sAl = new Float32Array(this.skN * 4); const sg = new THREE.BufferGeometry(), idx: number[] = []; for (let i = 0; i < this.skN; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); sg.setIndex(idx); sg.setAttribute('position', new THREE.BufferAttribute(this.sPos, 3).setUsage(THREE.DynamicDrawUsage)); sg.setAttribute('aA', new THREE.BufferAttribute(this.sAl, 1).setUsage(THREE.DynamicDrawUsage));
    this.skid = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'attribute float aA; varying float v; void main(){ v=aA; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: 'varying float v; void main(){ gl_FragColor=vec4(.02,.02,.025,v); }' })); this.skid.frustumCulled = false; this.skid.renderOrder = 6; w.scene.add(this.skid);
  }

  private put(k: Kind, x: number, y: number, z: number, vx: number, vy: number, vz: number, r: number, g: number, b: number, al: number, size: number, grow: number, life: number): void {
    const i = this.i = (this.i + 1) % N; this.a.set([x, y, z, size], i * 4); this.b.set([r, g, b, al], i * 4); this.v.set([vx, vy, vz], i * 3); this.life[i] = life; this.age[i] = 0; this.grow[i] = grow; this.size[i] = size; this.alpha[i] = al; this.drag[i] = k === 1 ? 0.6 : 2.4; this.fall[i] = k === 1 ? 9 : k === 2 ? 5 : -0.4;
  }
  sparks(x: number, y: number, z: number, vx: number, vz: number, n: number): void { for (let i = 0; i < n; i++) this.put(1, x + (Math.random() - 0.5) * 0.6, y + 0.06, z + (Math.random() - 0.5) * 0.6, vx * (0.55 + Math.random() * 0.4) + (Math.random() - 0.5) * 5, 1 + Math.random() * 4, vz * (0.55 + Math.random() * 0.4) + (Math.random() - 0.5) * 5, 1, 0.62 + Math.random() * 0.3, 0.2, 2, 0.05 + Math.random() * 0.05, 0, 0.25 + Math.random() * 0.45); }

  cars(cars: Car[], dt: number, eye: THREE.Vector3, wet: number, dust: [number, number, number]): void {
    const rnd = Math.random;
    for (const c of cars) {
      if (c.gone || (c.x - eye.x) ** 2 + (c.z - eye.z) ** 2 > 130 * 130) continue; const sn = Math.sin(c.h), cs = Math.cos(c.h), at = (l: number, w: number): [number, number] => [c.x + sn * l + cs * w, c.z + cs * l - sn * w], vx = Math.sin(c.dir) * c.v, vz = Math.cos(c.dir) * c.v;
      let q = (this.acc[c.id] ?? 0) + dt * (this.low ? 26 : 46); const n = Math.floor(q); q -= n; this.acc[c.id] = q;
      for (let i = 0; i < n; i++) {
        const side = rnd() < 0.5 ? 1 : -1, [x, z] = at(-1.9, side * 0.75);
        if (wet > 0.15 && c.v > 14 && c.mode !== 'pit') { const k = clamp(c.v / 70, 0.2, 1) * wet; this.put(0, x, c.y + 0.35, z, vx * 0.5 + (rnd() - 0.5) * 3, 1.6 + rnd() * 2.6 * k, vz * 0.5 + (rnd() - 0.5) * 3, 0.80, 0.84, 0.88, 0.20 * k, 0.8 + rnd() * 0.5, 4.2 * k, 0.5 + rnd() * 0.6); }
        else if (c.ground === 2 && c.v > 6) this.put(0, x, c.y + 0.2, z, vx * 0.3 + (rnd() - 0.5) * 3, 1 + rnd() * 1.6, vz * 0.3 + (rnd() - 0.5) * 3, dust[0], dust[1], dust[2], 0.36, 0.7, 2.6, 0.7 + rnd() * 0.6);
        else if ((c.slip > 0.45 || (c.spin > 0.45 && c.v < 30)) && c.v > 2) this.put(0, x, c.y + 0.18, z, vx * 0.25 + (rnd() - 0.5) * 2, 0.7 + rnd(), vz * 0.25 + (rnd() - 0.5) * 2, 0.86, 0.86, 0.88, 0.22 * clamp(Math.max(c.slip, c.spin), 0, 1), 0.6, 2.4, 0.6 + rnd() * 0.7);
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
      const slide = wet < 0.4 && c.ground === 0 && (c.slip > 0.5 || (c.spin > 0.5 && c.v < 24)) ? clamp(Math.max(c.slip, c.spin) * 0.55, 0, 0.5) : 0, prev = this.last.get(c.id); const now = [1, -1].map((w) => { const [x, z] = at(-1.62, w * 0.765); return { x, y: c.y + 0.02, z, h: c.h }; });
      if (slide > 0 && prev) { if (Math.hypot(now[0].x - prev[0].x, now[0].z - prev[0].z) > 0.55) { for (const w of [0, 1]) { const p = prev[w], r = now[w], k = this.sk = (this.sk + 1) % this.skN, W = 0.17, ca = Math.cos(p.h) * W, sa = -Math.sin(p.h) * W, cb = Math.cos(r.h) * W, sb = -Math.sin(r.h) * W; if (Math.hypot(p.x - r.x, p.z - r.z) < 5) { this.sPos.set([p.x + ca, p.y, p.z + sa, p.x - ca, p.y, p.z - sa, r.x + cb, r.y, r.z + sb, r.x - cb, r.y, r.z - sb], k * 12); this.sAl.fill(slide, k * 4, k * 4 + 4); this.skDirty = true; } } this.last.set(c.id, now); } } else if (slide > 0) this.last.set(c.id, now); else this.last.delete(c.id);
    }
  }

  update(dt: number, eye: THREE.Vector3, vel: THREE.Vector3, rain: number): void {
    this.t += dt; for (let i = 0; i < N; i++) { if (this.life[i] <= 0) continue; const k = (this.age[i] += dt) / this.life[i]; if (k >= 1) { this.life[i] = 0; this.b[i * 4 + 3] = 0; continue; } const d = Math.exp(-this.drag[i] * dt); this.v[i * 3] *= d; this.v[i * 3 + 2] *= d; this.v[i * 3 + 1] -= this.fall[i] * dt; for (let j = 0; j < 3; j++) this.a[i * 4 + j] += this.v[i * 3 + j] * dt; this.a[i * 4 + 3] = this.size[i] + this.grow[i] * k; if (this.alpha[i] < 1.5) this.b[i * 4 + 3] = this.alpha[i] * (1 - k) * Math.min(1, k * 8); }
    (this.g.getAttribute('aP') as THREE.BufferAttribute).needsUpdate = true; (this.g.getAttribute('aC') as THREE.BufferAttribute).needsUpdate = true;
    this.rainM.visible = rain > 0.03; if (this.rainM.visible) { this.rainU.uT.value = this.t; this.rainU.uA.value = rain * 0.42; this.rainU.uC.value.copy(eye); this.rainU.uV.value.copy(vel).clampLength(0, 60); }
    if (this.skDirty) { this.skDirty = false; const g = this.skid.geometry; (g.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true; (g.getAttribute('aA') as THREE.BufferAttribute).needsUpdate = true; }
  }
}
