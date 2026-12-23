// A boat on screen: its hull, the person aboard, the parts that move (a fan, a sail, the big
// spinnaker), its lean and its nose over the waves. The numbers come from craft.ts.
import { THREE } from '@core/three';
import { parts, waterMap } from './kit';
import { Person, ghostFade } from './people';
import type { Craft } from './craft';
import { clamp, damp, wrapPi } from './defs';
import { waveSlope } from './waves';

let hullMat: THREE.MeshLambertMaterial | null = null, ghostMat: THREE.MeshLambertMaterial | null = null;
function hull(ghost: boolean): THREE.MeshLambertMaterial {
  if (!hullMat) {
    hullMat = new THREE.MeshLambertMaterial({ map: waterMap() });
    ghostMat = new THREE.MeshLambertMaterial({ map: waterMap(), color: 0xbfe6ff, emissive: 0x4fa8dc, transparent: true, opacity: 0.38 });
  }
  return ghost ? ghostMat! : hullMat;
}

/** Where the driver sits in each hull, and what is different about it. */
const SEAT: Record<string, [number, number, number]> = {
  'boat-speed-a': [0, 0.72, -0.5], 'boat-speed-b': [0, 0.72, -0.5], 'boat-speed-c': [0, 0.74, -0.42], 'boat-speed-d': [0, 0.66, -0.62],
  'boat-speed-e': [0, 0.66, -0.6], 'boat-speed-f': [0, 0.66, -0.6], 'boat-speed-g': [0, 0.86, -1.02], 'boat-speed-h': [0, 0.68, -0.62],
  'boat-speed-i': [0, 0.68, -0.66], 'boat-speed-j': [0, 0.68, -0.66], 'boat-fan': [0, 0.72, -0.2], 'boat-sail-a': [0, 0.72, -1.45], 'boat-sail-b': [0, 0.72, -1.45],
  'boat-tow-a': [0, 1.2, 0.6], 'boat-tow-b': [0, 1.2, 0.6],
};

/** Every hull is drawn a little larger than life, so it reads on a phone. */
export const HULL = 1.12;

export class BoatView {
  readonly root = new THREE.Group();
  readonly lean = new THREE.Group();
  readonly person: Person | null;
  private fan: THREE.Object3D | null = null;
  private sail: THREE.Object3D | null = null;
  private chute: THREE.Mesh | null = null;
  private roll = 0; private pitch = 0; private boom = 0;
  private slope = { x: 0, z: 0 };
  /** How deep the hull sits: the airboat skims on its flat bottom, the sailing boats float light. */
  sink = 0.24;

  constructor(readonly name: string, who: string | null, readonly color: number, readonly ghost = false) {
    if (name === 'boat-fan') this.sink = -0.12; else if (name.startsWith('boat-sail')) this.sink = 0.12;
    const g = this.lean, mat = hull(ghost);
    for (const p of parts(name)) {
      const m = new THREE.Mesh(p.geo, mat);
      m.castShadow = !ghost;
      m.receiveShadow = !ghost;
      p.m.decompose(m.position, m.quaternion, m.scale);
      if (p.name === 'fan') this.fan = m;
      if (p.name === 'sail') this.sail = m;
      g.add(m);
    }
    g.scale.setScalar(HULL);
    this.root.add(g);
    this.person = who ? new Person(who, ghost) : null;
    if (this.person) {
      this.person.root.position.set(...(SEAT[name] ?? [0, 0.7, -0.5]));
      this.person.play('drive', 0);
      g.add(this.person.root);
    }
    if (this.sail) { this.chute = spinnaker(color, ghost); g.add(this.chute); }
  }

  /** `dt` seconds; `t` the sea's time; `power` 0..1 drives the fan. */
  update(c: Craft, dt: number, t: number, power = 1): void {
    this.root.position.set(c.x, c.y - this.sink, c.z);
    this.root.rotation.y = c.h;
    const s = waveSlope(c.x, c.z, t, c.waves, this.slope), fx = Math.sin(c.h), fz = Math.cos(c.h);
    const up = c.air ? clamp(c.vy * 0.045, -0.42, 0.42) : c.ramp >= 0 ? 0.28 : (s.x * fx + s.z * fz) * 0.55 + clamp(c.u / 30, 0, 1) * 0.09 + (c.boosting || c.push > 0 ? 0.09 : 0);
    const sail = !!this.sail;
    const off = sail ? wrapPi(c.h - c.course.wind) : 0;
    const heel = sail ? Math.sin(off) * clamp(c.drive, 0, 1.4) * 0.26 * clamp(c.u / 8, 0, 1) : 0;
    const side = (s.x * -fz + s.z * fx) * 0.5;
    this.pitch = damp(this.pitch, -up, c.air ? 5 : 9, dt);
    this.roll = damp(this.roll, c.steer * (sail ? 0.1 : c.sliding ? 0.44 : 0.3) * clamp(c.u / 12, 0, 1) - side + heel, 7, dt);
    this.lean.rotation.set(this.pitch, 0, this.roll, 'YXZ');
    this.lean.position.y = 0;
    if (this.fan) this.fan.rotation.z += dt * (6 + 34 * power);
    if (this.sail) {
      // the sail swings out to the lee side: close in up the wind, square out before it
      const a = Math.abs(off), out = clamp((a - 0.35) * 0.62, 0.06, 1.35) * Math.sign(off || 1);
      this.boom = damp(this.boom, out, 3.4, dt);
      this.sail.rotation.y = -this.boom;
      const k = c.spinK;
      this.chute!.visible = k > 0.03;
      const b = 1 + Math.sin(t * 5 + c.x) * 0.03;
      this.chute!.scale.set(k * b, 0.4 + k * 0.6, k * b);
      this.chute!.rotation.y = -this.boom * 0.35;
    }
    this.steerPose(c.steer);
    this.person?.update(dt);
  }

  /** Taken off the water for good: only what is its own (shapes and skins are shared). */
  free(): void { this.lean.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) (o as THREE.SkinnedMesh).skeleton.dispose(); }); }

  /** How solid a ghost looks. */
  fade(a: number): void { ghostMat!.opacity = a; ghostFade(a); }

  /** The driver looks and leans into the turn. */
  steerPose(steer: number): void {
    const p = this.person;
    if (!p) return;
    p.pose.head = [0, -steer * 0.4, 0];
    p.pose.torso = [0, 0, steer * 0.16];
  }
}

/** The balloon sail that flies ahead of the bow, striped in the boat's colour. */
function spinnaker(color: number, ghost: boolean): THREE.Mesh {
  const g = new THREE.SphereGeometry(1.7, 16, 12, 0, Math.PI, 0.18, Math.PI * 0.62);
  g.scale(1.05, 1.5, 0.75);
  const p = g.attributes.position as THREE.BufferAttribute, col = new Float32Array(p.count * 3), a = new THREE.Color(color), w = new THREE.Color(0xffffff);
  for (let i = 0; i < p.count; i++) (Math.floor((Math.atan2(p.getX(i), p.getZ(i)) / Math.PI + 1) * 9) % 2 ? a : w).toArray(col, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: ghost, opacity: ghost ? 0.4 : 1 }));
  m.position.set(0, 3.1, 1.7);
  m.castShadow = !ghost;
  m.visible = false;
  return m;
}

/** A name in the boat's colour over a rival, the same size however far away it is drawn. */
export function nameTag(name: string, color: number, font: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 84;
  const g = c.getContext('2d')!, hex = '#' + color.toString(16).padStart(6, '0');
  g.font = `900 40px ${font}`;
  const w = Math.min(230, g.measureText(name).width + 44);
  g.fillStyle = 'rgba(8,38,66,0.82)';
  g.beginPath(); g.roundRect(128 - w / 2, 6, w, 54, 27); g.fill();
  g.beginPath(); g.moveTo(116, 58); g.lineTo(140, 58); g.lineTo(128, 76); g.closePath(); g.fill();
  g.strokeStyle = hex; g.lineWidth = 5;
  g.beginPath(); g.roundRect(128 - w / 2, 6, w, 54, 27); g.stroke();
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(name, 128, 35, 200);
  const tx = new THREE.CanvasTexture(c);
  tx.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: true, depthWrite: false, transparent: true, fog: false }));
  s.center.set(0.5, 0);
  s.renderOrder = 6;
  return s;
}
