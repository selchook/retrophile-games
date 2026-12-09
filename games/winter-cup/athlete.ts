// Athletes are rigged 3D models from Kenney Mini Characters 2.0: one AnimationMixer each, with
// crossfades between the model's own clips (idle, crouch, sit, drive, sprint, jump, fall,
// pick-up, emote-yes, emote-no). The winter moves are the same bones posed on top of a clip,
// never added limbs: a skater's stroke swings the model's own legs out to the side, a jumper in
// flight lies forward with the arms back along the body, a telemark puts one leg ahead, a
// winner raises an arm and waves, a snowboarder rides sideways with the arms out and reaches down
// for a grab. Gear the athlete stands on hangs on the model's own leg bones (speed skates: a boot
// and a long blade under each foot; skis, held flat on the snow while the legs move), or under
// the feet (the snowboard). A soft blob shadow and a ring in the team colour sit under the feet.
// An online opponent can be drawn as a see-through ghost.
import { THREE, model, modelClips, miniKey } from '@core/three';
import { canvasTex, mesh, lambert } from './look';

/** Height of a standing athlete in metres. */
export const ATHLETE_H = 1.8;
/** Height of the Mini Characters' reference model (character-male-a) in model units. */
const MODEL_H = 0.671;
/** Metres per model unit: every athlete shares the scale, so bodies match (hats stick out). */
export const UNIT = ATHLETE_H / MODEL_H;
/** Hip height (leg joints) in metres: the pivot for leaning and lying in the air. */
export const HIP = 0.176 * UNIT;
/** Leg length below the hip joint in model units (the skis hang there). */
const LEG = 0.17;

/** Metres covered by one loop of the sprint and walk clips (two steps), so feet do not skate. */
const SPRINT_LOOP_M = 2.7;
const WALK_LOOP_M = 1.7;

export type Clip =
  | 'static' | 'idle' | 'walk' | 'sprint' | 'jump' | 'fall' | 'crouch' | 'sit' | 'drive' | 'die' | 'pick-up'
  | 'emote-yes' | 'emote-no' | 'holding-both' | 'holding-right' | 'interact-right';

/** Clips that play once and hold their last frame. */
const ONCE = new Set<Clip>(['die', 'pick-up']);

/**
 * A pose made from the model's own bones on top of the clip:
 * - skate: the speed skater's crouch; `phase` swings the pushing leg out (sin > 0 the left)
 * - fly: lying forward in flight with the arms back and the skis in a V
 * - tuck: the downhill or in-run tuck, arms forward
 * - telemark: the landing, one leg ahead and the arms out
 * - push: running behind the bob with both hands on its bar
 * - wave: standing, one arm raised high and waving (a finish, a podium)
 * - ride: on a snowboard, sideways, the legs a stance apart and the arms out for balance
 * - grab: on a snowboard in the air, crouched, a hand down on the board's edge
 */
export type Pose = 'none' | 'skate' | 'fly' | 'tuck' | 'telemark' | 'push' | 'wave' | 'ride' | 'grab';

/** A soft round shadow. */
export function blobTexture(): THREE.Texture {
  return canvasTex('blob', 128, 128, (g) => {
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    gr.addColorStop(0, 'rgba(10,30,60,0.5)');
    gr.addColorStop(0.6, 'rgba(10,30,60,0.24)');
    gr.addColorStop(1, 'rgba(10,30,60,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  });
}

// ------------------------------------------------------------------ shared look

let skin: THREE.MeshLambertMaterial | null = null;
const ringGeo = new THREE.RingGeometry(0.34, 0.42, 32);
const blobGeo = new THREE.PlaneGeometry(1.1, 0.55);
let blobMat: THREE.MeshBasicMaterial | null = null;

/**
 * One matte material for every character (they all use the kit's colormap): the kit's PBR
 * material renders flat and dark under this light, and one material keeps state changes down.
 */
function skinOf(src: THREE.Material): THREE.MeshLambertMaterial {
  if (!skin) {
    const map = (src as THREE.MeshStandardMaterial).map ?? null;
    if (map) {
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
    }
    skin = new THREE.MeshLambertMaterial({ map, color: 0xffffff });
    skin.name = 'mini-characters';
  }
  return skin;
}

const GQ1 = new THREE.Quaternion(), GQ2 = new THREE.Quaternion(), GQ3 = new THREE.Quaternion(), GQ4 = new THREE.Quaternion();
const GV1 = new THREE.Vector3(), GV2 = new THREE.Vector3(), GV3 = new THREE.Vector3();
const Q = new THREE.Quaternion();
const Q2 = new THREE.Quaternion();
const AX = new THREE.Vector3(1, 0, 0);
const AY = new THREE.Vector3(0, 1, 0);
const AZ = new THREE.Vector3(0, 0, 1);

type Bone = 'root' | 'torso' | 'head' | 'arm-left' | 'arm-right' | 'leg-left' | 'leg-right';

/** Sets a bone: first `z` about its own z (out to the side), then `x` about x (fore and aft), then `y`. */
function setBone(b: THREE.Object3D | undefined, x: number, z = 0, y = 0): void {
  if (!b) return;
  Q2.setFromAxisAngle(AZ, z);
  Q.setFromAxisAngle(AX, x);
  b.quaternion.copy(Q).multiply(Q2);
  if (y) b.quaternion.premultiply(Q2.setFromAxisAngle(AY, y));
}

export class Athlete {
  /** On the ground at the athlete's place (shadow and ring live here). */
  readonly root = new THREE.Group();
  /** Turned to face the way and lifted for jumps. */
  readonly body = new THREE.Group();
  /** Pivot at the hips: leans the body forward (pitch) and into a turn (roll). */
  private tilt = new THREE.Group();
  private obj: THREE.Object3D;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<Clip, THREE.AnimationAction>();
  private current: THREE.AnimationAction | null = null;
  private bones = new Map<Bone, THREE.Object3D>();
  private shadow: THREE.Mesh;
  private ring: THREE.Mesh;
  private skis: THREE.Object3D[] = [];
  private skates: THREE.Object3D[] = [];
  private board: THREE.Object3D | null = null;
  /** Skis held flat on a slope of this pitch (radians, + falling ahead); null lets them hang free (flight). */
  skiGround: number | null = null;
  /** Height of the gear under the feet (a skate's blade, the board), so it stands on the surface. */
  private heel = 0;
  private clock = 0;
  private ghostMat: THREE.MeshLambertMaterial | null = null;
  clip: Clip = 'idle';
  /** Extra height of the body above the root (jumps); the shadow stays on the ground. */
  lift = 0;
  /** Body lean forward in radians (0 upright). */
  pitch = 0;
  /** Body lean to the side in radians (+ to the athlete's left), into a turn. */
  roll = 0;
  /** The bone pose over the clip, its phase (a stroke, a leg's swing) and its strength 0..1. */
  pose: Pose = 'none';
  phase = 0;
  amount = 1;

  constructor(readonly key: string, readonly color: number, readonly scale = 1) {
    this.obj = model(key, { shadows: true });
    this.obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.material = skinOf(m.material as THREE.Material);
        // the skinned bounds come from the bind pose; leaning and flying move far from it
        m.frustumCulled = false;
      }
      if (['root', 'torso', 'head', 'arm-left', 'arm-right', 'leg-left', 'leg-right'].includes(o.name) && !(o as THREE.Mesh).isMesh) {
        this.bones.set(o.name as Bone, o);
      }
    });
    this.obj.scale.setScalar(UNIT * scale);
    this.obj.position.y = -HIP * scale;
    this.tilt.position.y = HIP * scale;
    this.tilt.rotation.order = 'YXZ';
    this.tilt.add(this.obj);
    this.body.add(this.tilt);
    this.face(0);
    this.mixer = new THREE.AnimationMixer(this.obj);
    for (const c of modelClips(key)) {
      const a = this.mixer.clipAction(c);
      if (ONCE.has(c.name as Clip)) {
        a.setLoop(THREE.LoopOnce, 1);
        a.clampWhenFinished = true;
      }
      this.actions.set(c.name as Clip, a);
    }
    blobMat ??= new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false });
    this.shadow = new THREE.Mesh(blobGeo, blobMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.position.y = 0.02;
    this.shadow.scale.setScalar(scale);
    this.ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.scale.set(1.4 * scale, 0.8 * scale, 1);
    this.ring.position.y = 0.025;
    this.ring.userData.ownMaterial = true;
    this.root.add(this.shadow, this.ring, this.body);
    this.play('idle', { fade: 0 });
  }

  /** Turns the athlete: 0 faces +x (down the course), π/2 faces the camera side (+z). */
  face(yaw: number): this {
    // the models face +z; +π/2 turns them to +x
    this.body.rotation.y = Math.PI / 2 - yaw;
    return this;
  }

  /** The direction the athlete faces (radians, as face()). */
  get yaw(): number {
    return Math.PI / 2 - this.body.rotation.y;
  }

  /**
   * Crossfades to a clip. `speed` is the clip's time scale; `restart` plays it again from the
   * start when it is already on; `at` starts it part way (0..1) and `hold` freezes it there.
   */
  play(clip: Clip, o: { fade?: number; speed?: number; restart?: boolean; at?: number } = {}): this {
    const next = this.actions.get(clip);
    if (!next) return this;
    if (o.speed !== undefined) next.timeScale = o.speed;
    if (this.current === next && !o.restart) return this;
    const fade = o.fade ?? 0.18;
    next.reset();
    if (o.speed === undefined) next.timeScale = 1;
    if (o.at !== undefined) next.time = o.at * next.getClip().duration;
    next.play();
    if (this.current && this.current !== next && fade > 0) this.current.crossFadeTo(next, fade, false);
    else if (this.current && this.current !== next) this.current.stop();
    this.current = next;
    this.clip = clip;
    return this;
  }

  /** A bone pose over a clip (`none` gives the clip back its bones). */
  setPose(pose: Pose, clip?: Clip, fade = 0.15): this {
    if (clip) this.play(clip, { fade, ...(clip === 'pick-up' ? { at: 0.55, speed: 0 } : {}) });
    if (pose === this.pose) return this;
    this.pose = pose;
    if (pose === 'none') this.restoreBones();
    return this;
  }

  /**
   * Running at `v` m/s: the sprint clip (a walk when slow) with its speed set from v, so one
   * loop covers the distance the clip's two steps would.
   */
  run(v: number): this {
    if (v < 2.6) {
      const ts = Math.max(0.35, v / WALK_LOOP_M) * this.dur('walk');
      return this.play('walk', { speed: ts, fade: 0.2 });
    }
    const ts = (v / SPRINT_LOOP_M) * this.dur('sprint');
    return this.play('sprint', { speed: ts, fade: this.clip === 'walk' ? 0.25 : 0.12 });
  }

  private dur(c: Clip): number {
    return this.actions.get(c)?.getClip().duration ?? 0.5;
  }

  /** Shows or hides the shadow and the team ring. */
  showMarks(shadow: boolean, ring = shadow): void {
    this.shadow.visible = shadow;
    this.ring.visible = ring;
  }

  /**
   * Skis on both feet (on the model's own leg bones), or off: a dark base with a deck in the team
   * colour and a white stripe, the tips turned up, `len` metres long (jumping skis are longer than
   * slalom ones), so they read against white snow.
   */
  wearSkis(on: boolean, color = 0xe8453c, len = 1.85): void {
    if (on && this.skis.length && this.skis[0].userData.len !== len) {
      for (const s of this.skis) {
        s.removeFromParent();
        s.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
      }
      this.skis = [];
    }
    if (on && !this.skis.length) {
      for (const side of ['leg-left', 'leg-right'] as Bone[]) {
        const leg = this.bones.get(side);
        if (!leg) continue;
        const g = new THREE.Group();
        const u = (m: number) => m / UNIT;
        const L = u(len), w = u(0.11), off = L * 0.12;
        const base = mesh(new THREE.BoxGeometry(w, u(0.03), L), lambert(0x16213a), 'cast');
        base.position.set(0, u(0.015), off);
        const deck = mesh(new THREE.BoxGeometry(w * 0.86, u(0.014), L * 0.92), lambert(color), 'none');
        deck.position.set(0, u(0.036), off - L * 0.03);
        const stripe = mesh(new THREE.BoxGeometry(w * 0.22, u(0.016), L * 0.8), lambert(0xffffff), 'none');
        stripe.position.set(0, u(0.038), off - L * 0.05);
        const tip = mesh(new THREE.BoxGeometry(w, u(0.03), u(0.24)), lambert(color), 'cast');
        tip.position.set(0, u(0.06), off + L / 2 + u(0.08));
        tip.rotation.x = -0.45;
        g.add(base, deck, stripe, tip);
        g.position.set(0, -LEG, 0.02);
        g.userData.len = len;
        leg.add(g);
        this.skis.push(g);
      }
    }
    this.skis.forEach((s) => (s.visible = on));
  }

  /** Splays the skis into a V (radians each way) and tips them up (radians), hanging free (flight). */
  skiV(spread: number, up = 0): void {
    this.skiGround = null;
    this.skis.forEach((s, i) => s.rotation.set(-up, (i ? -1 : 1) * spread, 0));
  }

  /**
   * Speed skates (on the model's own leg bones): a boot in the team colour hugging each foot and a
   * long thin steel blade under it on two posts, so the skater stands a blade's height up.
   */
  wearSkates(on: boolean, color = this.color): void {
    if (on && !this.skates.length) {
      const boot = lambert(0x1c2333), trim = lambert(color), steel = lambert(0xe3ebf5, { emissive: 0x3a4a60, emissiveIntensity: 0.35 }), post = lambert(0x9aa6b8);
      for (const side of ['leg-left', 'leg-right'] as Bone[]) {
        const leg = this.bones.get(side);
        if (!leg) continue;
        const g = new THREE.Group();
        const u = (m: number) => m / UNIT;
        // the boot: a little bigger than the model's own foot, so it wraps it, in the team colour
        // on a black sole, with a white stripe round its cuff
        const sole = mesh(new THREE.BoxGeometry(u(0.35), u(0.035), u(0.48)), boot, 'cast');
        sole.position.set(0, u(-0.02), u(0.03));
        const b = mesh(new THREE.BoxGeometry(u(0.34), u(0.21), u(0.47)), trim, 'cast');
        b.position.set(0, u(0.09), u(0.03));
        const cuff = mesh(new THREE.BoxGeometry(u(0.35), u(0.035), u(0.36)), lambert(0xffffff), 'none');
        cuff.position.set(0, u(0.2), u(0.0));
        // the blade: 62 cm of bright steel standing on edge under the sole on two posts
        const blade = mesh(new THREE.BoxGeometry(u(0.026), u(0.04), u(0.62)), steel, 'cast');
        blade.position.set(0, u(-0.09), u(0.08));
        for (const z of [-0.08, 0.17]) {
          const p = mesh(new THREE.BoxGeometry(u(0.035), u(0.04), u(0.035)), post, 'none');
          p.position.set(0, u(-0.055), u(z));
          g.add(p);
        }
        g.add(sole, b, cuff, blade);
        // at the foot: the bottom of the leg bone
        g.position.set(0, -LEG, 0.004);
        leg.add(g);
        this.skates.push(g);
      }
    }
    this.skates.forEach((s) => (s.visible = on));
    this.heel = on ? 0.11 : this.board?.visible ? 0.05 : 0;
  }

  /**
   * A snowboard under the feet: a 1.55 m board in the team colour across the body's sideways axis
   * (the rider stands sideways on it), with two bindings. It follows the body's turn and spins.
   */
  wearBoard(on: boolean, color = this.color): void {
    if (on && !this.board) {
      const g = new THREE.Group();
      const deck = lambert(color), base = lambert(0x14213d), bind = lambert(0x1c2333);
      const L = 1.55, W = 0.27, T = 0.03;
      const top = mesh(new THREE.BoxGeometry(L - W, T, W), deck, 'cast');
      g.add(top);
      for (const sx of [-1, 1]) {
        const tip = mesh(new THREE.CylinderGeometry(W / 2, W / 2, T, 14, 1, false, 0, Math.PI), deck, 'cast');
        tip.position.set((sx * (L - W)) / 2, 0, 0);
        tip.rotation.y = sx > 0 ? 0 : Math.PI;
        g.add(tip);
        // the tips turn up a little: a thin dark edge under them
        const b = mesh(new THREE.BoxGeometry(0.22, 0.05, 0.2), bind, 'cast');
        b.position.set(sx * 0.25, 0.04, 0);
        g.add(b);
      }
      const sole = mesh(new THREE.BoxGeometry(L - W * 0.6, 0.012, W * 0.86), base, 'none');
      sole.position.y = -T / 2 - 0.004;
      g.add(sole);
      g.position.y = -0.016;
      this.body.add(g);
      this.board = g;
    }
    if (this.board) this.board.visible = on;
    this.heel = on ? 0.06 : this.skates[0]?.visible ? 0.11 : 0;
  }

  /** The board's group (it turns with the body; the rider spins with it). */
  get boardObj(): THREE.Object3D | null {
    return this.board;
  }

  /** Draws the athlete see-through (the online opponent's ghost on the same course), gear included. */
  setGhost(on: boolean, opacity = 0.42): void {
    if (on && !this.ghostMat) {
      const base = skin!;
      this.ghostMat = new THREE.MeshLambertMaterial({ map: base.map, color: 0xd8ecff, transparent: true, opacity, depthWrite: false, emissive: 0x3a6aa0, emissiveIntensity: 0.35 });
    }
    this.body.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      if ((m as THREE.SkinnedMesh).isSkinnedMesh) m.material = on && this.ghostMat ? this.ghostMat : skin!;
      else {
        // the gear (skis, skates, the board) keeps its own colours, faded
        const mat = m.material as THREE.MeshLambertMaterial;
        mat.transparent = on;
        mat.opacity = on ? 0.45 : 1;
        mat.depthWrite = !on;
        m.castShadow = !on;
      }
    });
    this.shadow.visible = !on;
  }

  /** True while a play-once clip is still running. */
  get busy(): boolean {
    const a = this.current;
    return !!a && ONCE.has(this.clip) && a.isRunning();
  }

  private restoreBones(): void {
    for (const b of this.bones.values()) b.quaternion.identity();
  }

  /** Frees what this copy owns (its skeletons, ring and ghost material); the geometry stays shared. */
  dispose(): void {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.obj);
    this.obj.traverse((o) => (o as THREE.SkinnedMesh).skeleton?.dispose());
    (this.ring.material as THREE.Material).dispose();
    this.ghostMat?.dispose();
    // the gear is the athlete's own (World3D frees it with a venue, but not on the portrait stage)
    for (const g of [...this.skis, ...this.skates, ...(this.board ? [this.board] : [])]) {
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.geometry.dispose();
          (m.material as THREE.Material).dispose();
        }
      });
    }
  }

  /** Advances the animation by `dt` seconds of game time; call every frame. */
  update(dt: number): void {
    const vis = this.root.visible && (this.root.parent?.visible ?? false);
    if (vis) {
      this.mixer.update(dt);
      if (this.pose !== 'none') this.posed();
    }
    this.clock += dt;
    this.body.position.y = this.lift + this.heel;
    this.tilt.rotation.x = this.pitch;
    this.tilt.rotation.z = -this.roll;
    if (vis && this.skis.length && this.skis[0].visible && this.skiGround !== null) this.groundSkis(this.skiGround);
    const s = Math.max(0.45, Math.min(1, 1 - this.lift * 0.12));
    this.shadow.scale.set(s * this.scale, s * this.scale, 1);
  }

  /**
   * Holds the skis flat on a slope of pitch `slope` (along the way the athlete faces), whatever the
   * legs do, and lifts or lowers the body so the lower ski rests on the snow: the skis show in
   * front of a crouched jumper and never sink into the in-run.
   */
  private groundSkis(slope: number): void {
    this.root.updateMatrixWorld(true);
    const bq = this.body.getWorldQuaternion(GQ1);
    const want = GQ2.copy(bq).multiply(GQ3.setFromAxisAngle(AX, slope));
    const rootW = this.root.getWorldPosition(GV1);
    const fwd = GV2.set(0, 0, 1).applyQuaternion(bq);
    fwd.y = 0;
    fwd.normalize();
    let need = -Infinity;
    for (const s of this.skis) {
      const leg = s.parent!;
      const lq = leg.getWorldQuaternion(GQ4);
      s.quaternion.copy(lq.invert().multiply(want));
      s.updateMatrixWorld(true);
      const p = s.getWorldPosition(GV3);
      const ahead = (p.x - rootW.x) * fwd.x + (p.z - rootW.z) * fwd.z;
      const ground = rootW.y - Math.tan(slope) * ahead + 0.03;
      need = Math.max(need, ground - p.y);
    }
    if (Number.isFinite(need)) this.body.position.y += need;
  }

  /** Lays the pose's bones over what the clip set this frame. */
  private posed(): void {
    const b = (n: Bone) => this.bones.get(n);
    const k = this.amount, ph = this.phase, p = this.pitch;
    const down = Math.PI / 2 - 0.15;
    switch (this.pose) {
      case 'skate': {
        // legs back under the leaning body, the pushing leg out to the side and back
        const push = Math.sin(ph);
        const l = Math.max(0, push) * k, r = Math.max(0, -push) * k;
        setBone(b('leg-left'), -p * 0.85 + l * 0.35, l * 0.55);
        setBone(b('leg-right'), -p * 0.85 + r * 0.35, -r * 0.55);
        // the arms: down and back along the body, the outer one swinging with the stroke
        setBone(b('arm-left'), -0.9 + push * 0.5 * k, -down);
        setBone(b('arm-right'), -0.9 - push * 0.5 * k, down);
        setBone(b('head'), -p * 0.8);
        setBone(b('torso'), 0, 0, push * 0.12 * k);
        break;
      }
      case 'fly': {
        setBone(b('leg-left'), -0.12, 0.05);
        setBone(b('leg-right'), -0.12, -0.05);
        setBone(b('arm-left'), -0.25, -down);
        setBone(b('arm-right'), -0.25, down);
        setBone(b('head'), -p * 0.75);
        setBone(b('torso'), 0);
        break;
      }
      case 'tuck': {
        setBone(b('leg-left'), -p * 0.9 - 0.25, 0.04);
        setBone(b('leg-right'), -p * 0.9 - 0.25, -0.04);
        // forearms forward, fists together in front of the knees
        setBone(b('arm-left'), -1.2 * k, -down + 0.3, 0.5);
        setBone(b('arm-right'), -1.2 * k, down - 0.3, -0.5);
        setBone(b('head'), -p * 0.85);
        break;
      }
      case 'telemark': {
        setBone(b('leg-left'), -0.55 * k);
        setBone(b('leg-right'), 0.45 * k);
        setBone(b('arm-left'), 0.1, -0.35);
        setBone(b('arm-right'), 0.1, 0.35);
        setBone(b('head'), -p * 0.6);
        break;
      }
      case 'wave': {
        // the left arm down, the right one raised high and waving
        const w = Math.sin(this.clock * 7) * 0.28 * k;
        setBone(b('arm-left'), 0.05, -down);
        setBone(b('arm-right'), -0.25, -(Math.PI / 2 - 0.35) * k + w);
        setBone(b('head'), -0.15);
        break;
      }
      case 'ride': {
        // sideways on the board: feet a stance apart, arms out low, the head turned down the board
        setBone(b('leg-left'), 0, 0.2);
        setBone(b('leg-right'), 0, -0.2);
        setBone(b('arm-left'), -0.2 + ph * 0.3, -down + 0.75);
        setBone(b('arm-right'), -0.2 - ph * 0.3, down - 0.75);
        setBone(b('head'), -0.1, 0, 1.1);
        setBone(b('torso'), 0, 0, 0.35);
        break;
      }
      case 'grab': {
        // tucked up over the board, the leading hand down on its edge, the other arm out
        setBone(b('leg-left'), -0.5, 0.25);
        setBone(b('leg-right'), -0.5, -0.25);
        setBone(b('arm-left'), -0.4, -down + 1.0);
        setBone(b('arm-right'), -1.2, down - 0.2, -0.3);
        setBone(b('head'), 0.1, 0, 0.9);
        setBone(b('torso'), 0.35, 0, 0.3);
        break;
      }
      case 'push': {
        setBone(b('arm-left'), -1.45, -down + 0.15);
        setBone(b('arm-right'), -1.45, down - 0.15);
        setBone(b('head'), -p * 0.7);
        break;
      }
      default:
        break;
    }
  }
}

/** Joy at the finish and on the podium: bursts of emote-yes and a few hops. */
export function celebrate(a: Athlete, t: number, hops = true): void {
  const cyc = t % 2.6;
  if (hops && cyc > 1.34) {
    const k = ((cyc - 1.34) / 0.42) % 1;
    a.lift = Math.sin(k * Math.PI) * 0.42;
    a.play('jump', { fade: 0.08 });
  } else {
    a.lift = 0;
    a.play('emote-yes', { fade: 0.15 });
  }
}

/** The model key of an athlete's model name. */
export const athleteKey = miniKey;
