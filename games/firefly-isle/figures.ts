// Firefly Isle: who moves: people (Kenney Mini Characters) and animals (Quaternius), each with one
// AnimationMixer. A move is the model's own clip; climbing, swimming and hanging from the leaf turn
// the model's own arms and legs over a clip. Nothing is ever drawn on top of a body.
import { THREE, model, modelClips, modelSize } from '@core/three';
import { ANIMALS, animalKey } from './kit';
import { lerp } from './defs';

/** World units per model unit: a grown-up is about 1.65 m tall. */
export const PERSON = 2.4;
type Bone = 'torso' | 'head' | 'arm-left' | 'arm-right' | 'leg-left' | 'leg-right';
const BONES: Bone[] = ['torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'];
const mats = new Map<THREE.Material, THREE.MeshLambertMaterial>();
/** The kit's materials as plain Lambert ones, one for each. */
function plain(src: THREE.Material): THREE.MeshLambertMaterial {
  let m = mats.get(src);
  if (!m) {
    const s = src as THREE.MeshStandardMaterial;
    if (s.map) s.map.colorSpace = THREE.SRGBColorSpace;
    m = new THREE.MeshLambertMaterial({ map: s.map ?? null, color: s.color?.clone() ?? 0xffffff, vertexColors: s.vertexColors, flatShading: s.flatShading });
    mats.set(src, m);
  }
  return m;
}
export function dress(o: THREE.Object3D, shadow = true): void {
  o.traverse((c) => { const m = c as THREE.Mesh; if (!m.isMesh) return; m.material = Array.isArray(m.material) ? m.material.map(plain) : plain(m.material); m.castShadow = shadow; m.receiveShadow = false; if ((m as THREE.SkinnedMesh).isSkinnedMesh) m.frustumCulled = false; });
}

class Acted {
  readonly root = new THREE.Group();
  readonly obj: THREE.Object3D;
  protected mixer: THREE.AnimationMixer;
  protected acts = new Map<string, THREE.AnimationAction>();
  protected now: THREE.AnimationAction | null = null;
  clip = '';
  constructor(key: string, scale: number, shadow = true) {
    this.obj = model(key, { shadows: shadow });
    dress(this.obj, shadow);
    this.obj.scale.multiplyScalar(scale);
    this.root.add(this.obj);
    this.mixer = new THREE.AnimationMixer(this.obj);
    for (const c of modelClips(key)) this.acts.set(c.name, this.mixer.clipAction(c));
  }
  play(c: string, speed = 1, fade = 0.16): this {
    const n = this.acts.get(c);
    if (!n) return this;
    n.timeScale = speed;
    if (n === this.now) return this;
    n.reset(); n.timeScale = speed; n.play();
    if (this.now) { if (fade > 0) this.now.crossFadeTo(n, fade, false); else this.now.stop(); }
    this.now = n; this.clip = c;
    return this;
  }
  update(dt: number): void { this.mixer.update(dt); }
}

export class Person extends Acted {
  private bones = new Map<Bone, THREE.Object3D>();
  private rest = new Map<Bone, THREE.Quaternion>();
  /** Extra turns over the clip, in radians. */
  readonly pose: Partial<Record<Bone, [number, number, number]>> = {};
  private want: Partial<Record<Bone, [number, number, number]>> = {};
  private t = 0;
  /** The body's own lean (swimming flat, hanging from the leaf). */
  private lean = 0; private sink = 0;

  constructor(readonly key: string, scale = 1) {
    super(key, PERSON * scale);
    this.obj.traverse((o) => { if (BONES.includes(o.name as Bone) && !(o as THREE.Mesh).isMesh) this.bones.set(o.name as Bone, o); });
    this.play('idle', 1, 0);
  }

  /** The clip and pose of a way of moving. `v`: speed over the ground, `k`: how much of the move is going on (0 resting). */
  act(mode: string, v: number, vy: number, k: number): void {
    const w = this.want, s = Math.sin(this.t * (mode === 'climb' ? 7.5 : 5.2)), c = Math.cos(this.t * 5.2);
    for (const b of BONES) delete w[b];
    let lean = 0, sink = 0;
    switch (mode) {
      case 'climb':
        this.play('static', 1, 0.12);
        w['arm-left'] = [0, 0, 1.15 + 0.42 * s * k]; w['arm-right'] = [0, 0, -1.15 + 0.42 * s * k]; w['leg-left'] = [-0.75 * Math.max(0, -s) * k - 0.15, 0, 0]; w['leg-right'] = [-0.75 * Math.max(0, s) * k - 0.15, 0, 0]; w.head = [-0.3, 0, 0];
        break;
      case 'swim':
        this.play('static', 1, 0.15);
        lean = k > 0.2 ? 1.12 : 0.25; sink = k > 0.2 ? 0.62 : 0;
        w['arm-left'] = [0, -0.9 - 0.9 * c, 0.3 + 0.5 * s]; w['arm-right'] = [0, 0.9 + 0.9 * c, -0.3 - 0.5 * s]; w['leg-left'] = [0.4 * Math.sin(this.t * 9), 0, 0]; w['leg-right'] = [-0.4 * Math.sin(this.t * 9), 0, 0]; w.head = [-0.75 * (k > 0.2 ? 1 : 0.2), 0, 0];
        break;
      case 'glide':
        this.play('static', 1, 0.12);
        w['arm-left'] = [0, 0, 1.3]; w['arm-right'] = [0, 0, -1.3]; w['leg-left'] = [0.35 + 0.12 * s, 0, 0]; w['leg-right'] = [0.35 - 0.12 * s, 0, 0];
        lean = 0.22;
        break;
      case 'canoe': this.play('sit', 1, 0.15); w['arm-left'] = [0, -1.1 - 0.5 * s * k, -0.2]; w['arm-right'] = [0, 1.1 - 0.5 * s * k, 0.2]; break;
      case 'ride': this.play('sit', 1, 0.15); w['arm-left'] = [0, -1.1, -0.25]; w['arm-right'] = [0, 1.1, 0.25]; w['leg-left'] = [0.55, 0, 0.35]; w['leg-right'] = [0.55, 0, -0.35]; break;
      case 'vault': this.play('jump', 1.4, 0.08); break;
      case 'rest': this.play('sit', 1, 0.25); break;
      case 'cheer': this.play(this.t % 2.6 < 1.3 ? 'emote-yes' : 'jump', 1, 0.15); break;
      case 'air': if (vy > 1) this.play('jump', 1, 0.08); else this.play('fall', 1, 0.2); break;
      default: if (v < 0.5) this.play('idle', 1, 0.18); else if (v < 4.3) this.play('walk', v / 2.3, 0.14); else this.play('sprint', v / 6.4, 0.14);
    }
    const q = 0.24;
    this.lean = lerp(this.lean, lean, q); this.sink = lerp(this.sink, sink, q);
    this.obj.rotation.x = this.lean; this.obj.position.y = this.sink;
    for (const b of BONES) {
      const a = this.pose[b] ??= [0, 0, 0], g = w[b] ?? [0, 0, 0];
      for (let n = 0; n < 3; n++) a[n] = lerp(a[n], g[n], 0.35);
    }
  }

  override update(dt: number): void {
    this.t += dt;
    for (const [b, q] of this.rest) this.bones.get(b)!.quaternion.copy(q);
    this.mixer.update(dt);
    for (const b of BONES) {
      const r = this.pose[b], o = this.bones.get(b);
      if (!o || !r) continue;
      let q = this.rest.get(b);
      if (!q) this.rest.set(b, (q = new THREE.Quaternion()));
      q.copy(o.quaternion);
      if (r[0] || r[1] || r[2]) o.quaternion.multiply(Q1.setFromEuler(E1.set(r[0], r[1], r[2])));
    }
  }
}
const E1 = new THREE.Euler(), Q1 = new THREE.Quaternion();

const sizes = new Map<string, number>();
const tall = (kind: string): number => { let h = sizes.get(kind); if (!h) sizes.set(kind, (h = modelSize(animalKey(kind)).y || 1)); return h; };

export class Animal extends Acted {
  constructor(readonly kind: string) { super(animalKey(kind), ANIMALS[kind].tall / tall(kind)); this.play(kind === 'sheep' ? 'Idle' : 'Idle', 1, 0); this.mixer.update(Math.random() * 3); }
  private hop = 0;
  gait(v: number, dt: number, calm = false): void {
    if (this.kind === 'sheep') { // it has no walk of its own: it hops along
      if (v > 0.4) { this.hop += dt * (1.6 + v * 0.5); this.obj.position.y = Math.abs(Math.sin(this.hop * 3.1)) * 0.22; } else this.obj.position.y *= 0.8;
    } else if (v > 4.4) this.play('Gallop', v / 9); else if (v > 0.3) this.play('Walk', v / 1.7); else this.play(calm ? 'Eating' : 'Idle');
    this.update(dt);
  }
}
