// Skate Street: effects in the 3D street, all in one draw call per kind: camera-facing quads in an
// instanced mesh. Sparks and glints are additive (they fade by darkening); dust puffs and paper
// confetti are normal-blended (they fade by shrinking). Nothing here allocates per frame.
import { THREE } from '@core/three';

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  draw(cv.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const glowTex = (): THREE.CanvasTexture => canvasTex(64, (g, s) => {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.3, 'rgba(255,255,255,0.75)');
  r.addColorStop(0.7, 'rgba(255,255,255,0.15)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, s, s);
});

export const puffTex = (): THREE.CanvasTexture => canvasTex(64, (g) => {
  for (const [x, y, rr] of [[32, 34, 22], [22, 30, 14], [42, 28, 14], [30, 22, 12], [40, 40, 12]]) {
    const r = g.createRadialGradient(x, y, 0, x, y, rr);
    r.addColorStop(0, 'rgba(255,255,255,0.8)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill();
  }
});

/** A paper square with a fold (confetti at the finish line). */
export const paperTex = (): THREE.CanvasTexture => canvasTex(32, (g, s) => {
  g.fillStyle = '#ffffff'; g.fillRect(4, 4, s - 8, s - 8);
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.moveTo(4, 4); g.lineTo(s - 4, s - 4); g.lineTo(4, s - 4); g.closePath(); g.fill();
});

interface P { on: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; grow: number; g: number; drag: number; c: THREE.Color; spin: number; rot: number }

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const tmpC = new THREE.Color();
const zAxis = new THREE.Vector3(0, 0, 1);
const tmpQ2 = new THREE.Quaternion();

export interface EmitOpts {
  colors: number[];
  speed: number;
  up?: number;
  spread?: number;
  life?: number;
  size?: number;
  grow?: number;
  gravity?: number;
  drag?: number;
  /** Extra velocity of the whole burst (the rider's own speed). */
  vz?: number;
  vx?: number;
}

export class Particles {
  readonly mesh: THREE.InstancedMesh;
  private ps: P[] = [];
  private next = 0;

  constructor(parent: THREE.Object3D, tex: THREE.Texture, readonly cap: number, private additive: boolean) {
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, fog: !additive,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, cap);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 5 : 4;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < cap; i++) {
      this.ps.push({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 1, grow: 0, g: 0, drag: 0, c: new THREE.Color(), spin: 0, rot: 0 });
      this.mesh.setColorAt(i, tmpC.setRGB(0, 0, 0));
      this.mesh.setMatrixAt(i, tmpM.makeScale(0, 0, 0));
    }
    this.mesh.count = cap;
    parent.add(this.mesh);
  }

  emit(x: number, y: number, z: number, n: number, o: EmitOpts): void {
    for (let k = 0; k < n; k++) {
      const p = this.ps[this.next];
      this.next = (this.next + 1) % this.cap;
      const a = Math.random() * Math.PI * 2, sp = o.speed * (0.4 + Math.random() * 0.6), sprd = o.spread ?? 1;
      p.on = true;
      p.x = x; p.y = y; p.z = z;
      p.vx = Math.cos(a) * sp * sprd + (o.vx ?? 0);
      p.vz = Math.sin(a) * sp * sprd + (o.vz ?? 0);
      p.vy = (o.up ?? 0) * (0.5 + Math.random() * 0.8) + (Math.random() - 0.3) * sp * 0.5;
      p.max = p.life = (o.life ?? 0.6) * (0.6 + Math.random() * 0.6);
      p.size = (o.size ?? 0.2) * (0.7 + Math.random() * 0.6);
      p.grow = o.grow ?? 0;
      p.g = o.gravity ?? 0;
      p.drag = o.drag ?? 0;
      p.c.setHex(o.colors[Math.floor(Math.random() * o.colors.length)]);
      p.spin = (Math.random() - 0.5) * 8;
      p.rot = Math.random() * 6;
    }
  }

  update(dt: number, cam: THREE.Camera): void {
    let any = false;
    for (let i = 0; i < this.cap; i++) {
      const p = this.ps[i];
      if (!p.on) continue;
      any = true;
      p.life -= dt;
      if (p.life <= 0) { p.on = false; this.mesh.setMatrixAt(i, tmpM.makeScale(0, 0, 0)); continue; }
      p.vy -= p.g * dt;
      const dr = Math.max(0, 1 - p.drag * dt);
      p.vx *= dr; p.vz *= dr; p.vy *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      p.rot += p.spin * dt;
      const k = p.life / p.max;
      const s = Math.max(0.001, p.size * (this.additive ? 1 : k) * (1 + p.grow * (1 - k)));
      tmpQ.copy(cam.quaternion).multiply(tmpQ2.setFromAxisAngle(zAxis, p.rot));
      this.mesh.setMatrixAt(i, tmpM.compose(tmpP.set(p.x, p.y, p.z), tmpQ, tmpS.set(s, s, s)));
      if (this.additive) this.mesh.setColorAt(i, tmpC.copy(p.c).multiplyScalar(k));
      else this.mesh.setColorAt(i, p.c);
    }
    if (any || this.dirty) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
    this.dirty = any;
  }
  private dirty = true;

  clear(): void { for (let i = 0; i < this.cap; i++) { this.ps[i].on = false; this.mesh.setMatrixAt(i, tmpM.makeScale(0, 0, 0)); } this.dirty = true; }
}
