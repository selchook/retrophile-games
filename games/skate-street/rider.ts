// Skate Street: a rider on screen, the player's own Mini Character (or a rider on the street). It
// plays the Mini Skate kit's own skate clips (skate-stand rolling, skate pushing, skate-air, skate-
// grab: their skeleton is every Mini Character's) through one AnimationMixer and adds its own bone
// pose on top (a crouch, arms out on rails, a lean back in manuals, legs tucked in flips). The board
// turns under the feet: kickflips roll it, shove-its spin it, a boardslide turns it across the rail,
// a manual tips it onto its back wheels. A bail throws board and rider apart: the rider tumbles and
// sits down (no harm done), the board skids away; both are back on the respawn.
import { THREE, model, modelClips } from '@core/three';
import { K, LANES, clamp, lerp } from './defs';
import { SKATE_CLIPS, type Pieces } from './kit';
import type { Sim } from './sim';

type Bone = 'root' | 'torso' | 'head' | 'arm-left' | 'arm-right' | 'leg-left' | 'leg-right';
const BONES: Bone[] = ['root', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'];
type Clip = 'skate' | 'skate-stand' | 'skate-air' | 'skate-grab' | 'idle' | 'fall' | 'sit' | 'emote-yes' | 'holding-both';

/** The board's deck top above the ground (m) and its middle's height (the flip pivot). */
export const DECK_TOP = 0.137 * K;
const PIVOT_Y = 0.09 * K;

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();

function blobTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 128;
  const g = cv.getContext('2d')!;
  const r = g.createRadialGradient(32, 64, 4, 32, 64, 30);
  r.addColorStop(0, 'rgba(0,0,0,0.6)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.save(); g.scale(1, 2); g.fillStyle = r; g.fillRect(0, 0, 64, 64); g.restore();
  return new THREE.CanvasTexture(cv);
}

export interface RiderPose {
  state: string;
  stateT: number;
  flip: { roll: number; yaw: number; k: number } | null;
  grab: boolean;
  grind: string | null;
  manual: boolean;
  lean: number;
  pushing: boolean;
  cheer: boolean;
}

export class Rider {
  /** At the rider's place on the street; turned so its local +z is the way the street runs (−z). */
  readonly root = new THREE.Group();
  private lean = new THREE.Group();
  readonly boardPivot = new THREE.Group();
  private board: THREE.Group;
  private fig = new THREE.Group();
  private body = new THREE.Group();
  private obj: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private cur: THREE.AnimationAction | null = null;
  private curName = '';
  private bones = new Map<Bone, THREE.Object3D>();
  private rest = new Map<Bone, THREE.Quaternion>();
  readonly shadow: THREE.Mesh;
  private stance = -Math.PI / 2;
  private crouchK = 0;
  private armsK = 0;
  private leanK = 0;
  private pitchK = 0;
  private t = 0;
  private loose: { x: number; y: number; z: number; vx: number; vy: number; vz: number; rx: number; rz: number; w: number } | null = null;
  private lastState = '';
  /** World position of the board's middle (sparks, dust) and of the chest (popups). */
  readonly boardWorld = new THREE.Vector3();
  readonly chest = new THREE.Vector3();

  constructor(pieces: Pieces, key: string, private o: { scooter?: boolean; npc?: boolean } = {}) {
    this.obj = model(key, { shadows: true });
    this.obj.traverse((n) => {
      const m = n as THREE.Mesh;
      if (m.isMesh) { m.frustumCulled = false; m.castShadow = !o.npc; m.receiveShadow = false; }
      else if (BONES.includes(n.name as Bone)) { this.bones.set(n.name as Bone, n); this.rest.set(n.name as Bone, n.quaternion.clone()); }
    });
    this.obj.scale.setScalar(K);
    this.body.add(this.obj);
    this.fig.add(this.body);
    this.board = pieces.get(o.scooter ? 'scooter' : 'skateboard', { shadows: !o.npc });
    if (o.scooter) this.board.rotation.y = Math.PI;
    this.board.position.y = -PIVOT_Y;
    this.boardPivot.add(this.board);
    this.boardPivot.position.y = PIVOT_Y;
    this.fig.position.y = o.scooter ? 0.07 * K : DECK_TOP;
    this.lean.add(this.boardPivot, this.fig);
    this.root.add(this.lean);
    this.root.rotation.y = Math.PI;
    const mat = new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.55 });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.0), mat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.renderOrder = 2;
    this.mixer = new THREE.AnimationMixer(this.obj);
    const add = (c: THREE.AnimationClip) => {
      const a = this.mixer.clipAction(c);
      if (c.name === 'fall' || c.name === 'sit') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
      this.actions.set(c.name, a);
    };
    for (const c of modelClips(SKATE_CLIPS)) if (c.name.startsWith('skate')) add(c);
    for (const c of modelClips(key)) if (['idle', 'fall', 'sit', 'emote-yes', 'holding-both'].includes(c.name)) add(c);
    this.play(o.scooter ? 'holding-both' : o.npc ? 'skate' : 'skate-stand', 0);
    if (o.npc) { this.stance = 0; this.mixer.update(Math.random() * 2); }
  }

  private play(name: Clip, fade = 0.18, speed = 1): void {
    const a = this.actions.get(name);
    if (!a) return;
    a.timeScale = speed;
    if (this.curName === name) return;
    a.reset().setEffectiveWeight(1).play();
    if (this.cur && fade > 0) a.crossFadeFrom(this.cur, fade, false);
    else if (this.cur) this.cur.stop();
    this.cur = a;
    this.curName = name;
  }

  /** The other riders: rolling along, pushing now and then. */
  updateNpc(dt: number, x: number, y: number, z: number): void {
    this.t += dt;
    this.root.position.set(x, y, z);
    this.resetBones();
    this.mixer.update(dt);
    if (this.o.scooter) { this.rot('arm-left', -1.1, 0, 0); this.rot('arm-right', -1.1, 0, 0); }
    this.fig.rotation.y = this.o.scooter ? 0 : 0;
    this.shadow.position.set(x, y + 0.03, z);
  }

  private resetBones(): void {
    for (const b of BONES) { const r = this.rest.get(b), bone = this.bones.get(b); if (r && bone) bone.quaternion.copy(r); }
  }

  private rot(b: Bone, x: number, y: number, z: number): void {
    const bone = this.bones.get(b);
    if (!bone) return;
    bone.quaternion.multiply(_q.setFromEuler(_e.set(x, y, z, 'XYZ')));
  }

  /** The player's rider from the simulation; `ground` is the height under it (for the shadow). */
  update(dt: number, sim: Sim, p: RiderPose, ground: number): void {
    this.t += dt;
    const st = p.state;
    if (st !== this.lastState) {
      if (this.lastState === 'bail') { this.loose = null; this.boardPivot.visible = true; this.body.rotation.set(0, 0, 0); this.body.position.set(0, 0, 0); }
      if (st === 'bail') this.throwBoard(sim);
      this.lastState = st;
    }
    this.root.position.set(sim.x, sim.y, -sim.d);
    this.resetBones();
    let crouch = 0, arms = 0, lean = 0, pitch = 0, stance = -Math.PI / 2, tuck = 0;
    switch (st) {
      case 'ground': case 'finish':
        if (p.cheer) { this.play('emote-yes', 0.2); stance = -0.6; }
        else if (p.pushing) { this.play('skate', 0.15); stance = 0; }
        else this.play('skate-stand', 0.2);
        crouch = sim.speed > 13 ? 0.25 : 0.1;
        break;
      case 'manual':
        this.play('skate-stand', 0.15);
        pitch = 0.3; arms = 0.75; crouch = 0.15; lean = Math.sin(this.t * 5) * 0.12;
        break;
      case 'grind':
        this.play('skate-stand', 0.1);
        crouch = 0.4; arms = 0.9; lean = Math.sin(this.t * 7) * 0.1;
        break;
      case 'air':
        if (p.grab) { this.play('skate-grab', 0.08); tuck = 0.6; }
        else { this.play('skate-air', 0.1); tuck = p.flip ? 0.9 : 0.35; }
        break;
      case 'bail':
        if (p.stateT < 0.65) this.play('fall', 0.05); else this.play('sit', 0.3);
        break;
    }
    this.stance += (stance - this.stance) * Math.min(1, dt * 10);
    this.crouchK = lerp(this.crouchK, crouch, Math.min(1, dt * 12));
    this.armsK = lerp(this.armsK, arms, Math.min(1, dt * 10));
    this.leanK = lerp(this.leanK, lean + p.lean * 0.25, Math.min(1, dt * 12));
    this.pitchK = lerp(this.pitchK, pitch, Math.min(1, dt * 14));
    this.mixer.update(dt);
    // our pose on top of the clip
    const c = this.crouchK;
    const torso = this.bones.get('torso');
    if (torso) torso.position.y -= 0.0;
    this.rot('torso', 0.4 * c, 0, 0);
    this.rot('head', -0.25 * c, 0, 0);
    if (this.armsK > 0.01) {
      const w = Math.sin(this.t * 7) * 0.12 * this.armsK;
      this.rot('arm-left', 0, 0, -1.0 * this.armsK + w);
      this.rot('arm-right', 0, 0, 1.0 * this.armsK + w);
    }
    if (tuck > 0) { this.rot('leg-left', -0.45 * tuck, 0, 0); this.rot('leg-right', -0.45 * tuck, 0, 0); }
    if (st === 'manual') { this.rot('torso', -0.3, 0, 0); this.rot('head', 0.2, 0, 0); }
    // across the board, the head turned to look down the street
    this.fig.rotation.y = this.stance;
    if (st !== 'bail' && !p.cheer) this.rot('head', 0, 0.6 * clamp(-this.stance / (Math.PI / 2), 0, 1), 0);
    // leaning into a lane change
    this.lean.rotation.set(0, 0, -this.leanK);
    // the board
    const bp = this.boardPivot;
    let roll = 0, yaw = 0, lift = 0;
    if (st === 'air' && p.flip) {
      const k = p.flip.k, e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      roll = p.flip.roll * Math.PI * 2 * e;
      yaw = p.flip.yaw * Math.PI * 2 * e;
      lift = Math.sin(Math.PI * k) * 0.3;
    } else if (st === 'air' && p.grab) lift = 0.22;
    if (st === 'grind' && (p.grind === 'boardslide' || p.grind === 'benchgrind')) yaw = Math.PI / 2;
    if (st === 'grind' && p.grind === 'smith') roll = 0.3;
    if (st !== 'bail') {
      bp.position.set(0, PIVOT_Y + lift + Math.abs(Math.sin(this.pitchK)) * 0.55, 0);
      bp.rotation.set(-this.pitchK, yaw, roll, 'YXZ');
      this.fig.position.y = DECK_TOP + lift * 0.85 + this.pitchK * 0.35;
      this.body.rotation.set(0, 0, 0);
      this.body.position.set(0, 0, 0);
    } else {
      // the tumble: over the front, then sitting on the street
      const k = clamp(p.stateT / 0.6, 0, 1);
      this.body.rotation.x = k * Math.PI * 0.45 + Math.sin(k * Math.PI) * 0.6;
      this.body.position.y = -DECK_TOP + Math.sin(k * Math.PI) * 0.5;
      this.body.position.z = k * 0.8;
      if (p.stateT > 0.65) { this.body.rotation.x = Math.max(0, this.body.rotation.x - (p.stateT - 0.65) * 3); }
      this.flyBoard(dt, sim);
    }
    // the shadow stays on the ground under the board
    const h = Math.max(0, sim.y - ground);
    const s = clamp(1 - h / 6, 0.3, 1);
    this.shadow.position.set(sim.x, ground + 0.03, -sim.d);
    this.shadow.scale.set(s, s, 1);
    (this.shadow.material as THREE.MeshBasicMaterial).opacity = 0.5 * s;
    this.root.updateMatrixWorld(true);
    bp.getWorldPosition(this.boardWorld);
    this.bones.get('torso')?.getWorldPosition(this.chest);
  }

  private throwBoard(sim: Sim): void {
    this.loose = { x: 0, y: PIVOT_Y + 0.2, z: 0, vx: (Math.random() - 0.5) * 3, vy: 4 + Math.random() * 2, vz: 3 + sim.speed * 0.25, rx: 0, rz: 0, w: 9 + Math.random() * 6 };
  }

  private flyBoard(dt: number, _sim: Sim): void {
    const L = this.loose;
    if (!L) return;
    L.vy -= 22 * dt;
    L.x += L.vx * dt; L.y += L.vy * dt; L.z += L.vz * dt;
    if (L.y < PIVOT_Y) { L.y = PIVOT_Y; L.vy = Math.abs(L.vy) * 0.3; L.vx *= 0.7; L.vz *= 0.6; L.w *= 0.5; }
    L.rx += L.w * dt; L.rz += L.w * 0.6 * dt;
    this.boardPivot.position.set(L.x, L.y, L.z);
    this.boardPivot.rotation.set(L.rx, 0, L.rz);
  }

  /** Frees what this rider made for itself (its shadow, its skeleton's bone texture) when it leaves mid-ride. */
  dispose(): void {
    const m = this.shadow.material as THREE.MeshBasicMaterial;
    m.map?.dispose(); m.dispose(); this.shadow.geometry.dispose();
    this.mixer.stopAllAction();
    freeSkeletons(this.root);
  }

  /** Blinks while invulnerable after a respawn. */
  setBlink(on: boolean): void { this.fig.visible = on; }
}

/** Frees the bone textures of the skinned meshes under `o` (copies made by model() have their own skeletons). */
export function freeSkeletons(o: THREE.Object3D): void {
  o.traverse((n) => { const sm = n as THREE.SkinnedMesh; if (sm.isSkinnedMesh) sm.skeleton.dispose(); });
}

/** The rider's pose from the ride (the play scene and the menu's backdrop). */
export function poseOf(sim: Sim, o: { pushing?: boolean; cheer?: boolean } = {}): RiderPose {
  const a = sim.air;
  const fl = a?.flip;
  return {
    state: sim.state === 'over' ? 'bail' : sim.state, stateT: sim.state === 'over' ? sim.stateT + 1.3 : sim.stateT,
    flip: fl ? { roll: fl.def.roll ?? 0, yaw: fl.def.yaw ?? 0, k: clamp(fl.t / (fl.def.dur ?? 0.4), 0, 1) } : null,
    grab: !!a?.grab, grind: sim.grind?.id ?? null, manual: sim.state === 'manual',
    lean: sim.x - LANES[sim.lane], pushing: !!o.pushing, cheer: !!o.cheer,
  };
}
