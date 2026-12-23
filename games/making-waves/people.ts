// The people: Kenney Mini Characters with one AnimationMixer each. They are moved only by the
// model's own clips and bones; what they hold (a wheel, the tow handle) is where their hands are.
import { THREE, model, modelClips } from '@core/three';

/** World units per model unit: a standing person is about 1.4 tall beside a 3.4 long boat. */
export const PERSON = 2.05;
export type Clip = 'static' | 'idle' | 'walk' | 'jump' | 'fall' | 'crouch' | 'sit' | 'drive' | 'emote-yes' | 'emote-no' | 'holding-both' | 'pick-up' | 'interact-right';

let skin: THREE.MeshLambertMaterial | null = null;
let ghostSkin: THREE.MeshLambertMaterial | null = null;
export function ghostFade(a: number): void { if (ghostSkin) ghostSkin.opacity = a; }
function skinOf(src: THREE.Material, ghost: boolean): THREE.MeshLambertMaterial {
  if (!skin) {
    const map = (src as THREE.MeshStandardMaterial).map ?? null;
    if (map) map.colorSpace = THREE.SRGBColorSpace;
    skin = new THREE.MeshLambertMaterial({ map });
    ghostSkin = new THREE.MeshLambertMaterial({ map, color: 0xbfe6ff, emissive: 0x4fa8dc, transparent: true, opacity: 0.45, depthWrite: true });
  }
  return ghost ? ghostSkin! : skin;
}

type Bone = 'torso' | 'head' | 'arm-left' | 'arm-right' | 'leg-left' | 'leg-right';

export class Person {
  readonly root = new THREE.Group();
  readonly obj: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private acts = new Map<string, THREE.AnimationAction>();
  private now: THREE.AnimationAction | null = null;
  private bones = new Map<Bone, THREE.Object3D>();
  clip: Clip = 'idle';
  /** Extra turns laid over the clip, in radians (arms forward to a wheel, a lean ...). */
  readonly pose: Partial<Record<Bone, [number, number, number]>> = {};

  /** The posed bones as the clip left them. */
  private rest = new Map<Bone, THREE.Quaternion>();

  constructor(readonly key: string, ghost = false, scale = 1) {
    this.obj = model(key, { shadows: !ghost });
    this.obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) { m.material = skinOf(m.material as THREE.Material, ghost); m.frustumCulled = false; m.receiveShadow = false; }
      else if (['torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'].includes(o.name)) this.bones.set(o.name as Bone, o);
    });
    this.obj.scale.setScalar(PERSON * scale);
    this.root.add(this.obj);
    this.mixer = new THREE.AnimationMixer(this.obj);
    for (const c of modelClips(key)) this.acts.set(c.name, this.mixer.clipAction(c));
    this.play('idle', 0);
  }

  play(c: Clip, fade = 0.16, speed = 1): this {
    const n = this.acts.get(c);
    if (!n) return this;
    n.timeScale = speed;
    if (n === this.now) return this;
    n.reset(); n.timeScale = speed; n.play();
    if (this.now) { if (fade > 0) this.now.crossFadeTo(n, fade, false); else this.now.stop(); }
    this.now = n; this.clip = c;
    return this;
  }

  bone(b: Bone): THREE.Object3D | undefined { return this.bones.get(b); }

  update(dt: number): void {
    // the mixer only writes what its clip moved: take last frame's extra turns off first, or they add up
    for (const [b, q] of this.rest) this.bones.get(b)!.quaternion.copy(q);
    this.mixer.update(dt);
    for (const [b, r] of Object.entries(this.pose) as [Bone, [number, number, number]][]) {
      const o = this.bones.get(b);
      if (!o) continue;
      let q = this.rest.get(b);
      if (!q) this.rest.set(b, (q = new THREE.Quaternion()));
      q.copy(o.quaternion);
      { E1.set(r[0], r[1], r[2]); o.quaternion.multiply(Q1.setFromEuler(E1)); }
    }
  }

  /** The middle between the two hands, in the parent space of `to`. */
  hands(out: THREE.Vector3): THREE.Vector3 {
    const l = this.bones.get('arm-left'), r = this.bones.get('arm-right');
    if (!l || !r) return this.root.getWorldPosition(out);
    l.updateWorldMatrix(true, false); r.updateWorldMatrix(true, false);
    // the hand is about 0.13 model units out along the arm
    H1.set(0.12, 0, 0).applyMatrix4(l.matrixWorld); H2.set(-0.12, 0, 0).applyMatrix4(r.matrixWorld);
    return out.copy(H1).add(H2).multiplyScalar(0.5);
  }

  hop = 0;
  /** Joy: cheers with little hops in between. */
  cheer(t: number): void {
    const c = t % 2.4;
    if (c > 1.3) { this.hop = Math.sin((((c - 1.3) / 0.55) % 1) * Math.PI) * 0.35; this.play('jump', 0.08); } else { this.hop = 0; this.play('emote-yes', 0.12); }
    this.obj.position.y = this.hop;
  }
}

/** A person frozen in one frame of a clip, as plain geometry: the crowd in the stands. */
export function frozen(key: string, clip: Clip, at: number): { geo: THREE.BufferGeometry; map: THREE.Texture | null }[] {
  const p = new Person(key);
  p.play(clip, 0).update(at);
  p.root.updateMatrixWorld(true);
  const out: { geo: THREE.BufferGeometry; map: THREE.Texture | null }[] = [];
  p.obj.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(), a = g.attributes.position as THREE.BufferAttribute, src = m.geometry;
    const v = new THREE.Vector3(), ix = src.index;
    for (let i = 0; i < a.count; i++) {
      const k = ix ? ix.getX(i) : i;
      v.fromBufferAttribute(src.attributes.position as THREE.BufferAttribute, k);
      if (m.isSkinnedMesh) m.applyBoneTransform(k, v);
      v.applyMatrix4(m.matrixWorld);
      a.setXYZ(i, v.x, v.y, v.z);
    }
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    g.computeVertexNormals();
    out.push({ geo: g, map: (m.material as THREE.MeshLambertMaterial).map });
    if (m.isSkinnedMesh) m.skeleton.dispose();
  });
  return out;
}
const E1 = new THREE.Euler(), Q1 = new THREE.Quaternion(), H1 = new THREE.Vector3(), H2 = new THREE.Vector3();
