// Apex Cup: a race car in 3D. The Racing Kit car (body and four wheels from kit.ts), posed every
// frame from the simulation: heading, height, a lean into the bends and a nose that dips under
// braking, the wheels spinning and the front ones steering, a soft blob shadow on the road (the
// sun's shadow does the rest), and the nitro flame.
import { THREE } from '@core/three';
import { carParts, rk } from './kit';
import type { Car } from './sim';

export const CAR_MODELS = ['racecarred', 'racecarwhite', 'racecargreen', 'racecarorange'] as const;
export type CarModel = (typeof CAR_MODELS)[number];

let flameGeo: THREE.ConeGeometry | null = null;

export class CarView {
  readonly root = new THREE.Group();
  private body: THREE.Mesh;
  private wheels: THREE.Mesh[] = [];
  private flame: THREE.Mesh;
  private flameMat: THREE.MeshBasicMaterial;
  private blob: THREE.Mesh;
  private blobMat: THREE.MeshBasicMaterial;
  private roll = 0;
  private pitch = 0;
  private spin = 0;
  private lastV = 0;
  /** The chassis (body and wheels), leaned and pitched inside the root. */
  private chassis = new THREE.Group();

  constructor(readonly modelName: CarModel, mat: THREE.Material, blobGeo: THREE.BufferGeometry) {
    const cp = carParts(rk(modelName));
    this.body = new THREE.Mesh(cp.body, mat);
    this.body.castShadow = true;
    this.body.receiveShadow = true;
    this.chassis.add(this.body);
    for (const w of cp.wheels) {
      const pivot = new THREE.Group();
      pivot.position.copy(w.pos);
      const wm = new THREE.Mesh(w.geo, mat);
      wm.castShadow = true;
      pivot.add(wm);
      this.chassis.add(pivot);
      this.wheels.push(wm);
    }
    this.root.add(this.chassis);
    if (!flameGeo) {
      flameGeo = new THREE.ConeGeometry(0.13, 0.7, 10);
      flameGeo.rotateX(-Math.PI / 2);
      flameGeo.translate(0, 0, -0.35);
    }
    this.flameMat = new THREE.MeshBasicMaterial({ color: 0x66d9ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    this.flame = new THREE.Mesh(flameGeo, this.flameMat);
    this.flame.position.set(0, 0.2, -0.7);
    this.flame.visible = false;
    this.chassis.add(this.flame);
    this.blobMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.32, depthWrite: false });
    this.blob = new THREE.Mesh(blobGeo, this.blobMat);
    this.blob.renderOrder = 1;
  }

  /** The blob shadow lives in the world (it stays on the road while the car flies). */
  get shadow(): THREE.Mesh { return this.blob; }

  /** Front wheels are the ones with z > 0 (the car faces +z). */
  pose(c: Car, dt: number, roadY: number, t: number): void {
    this.root.position.set(c.x, c.y, c.z);
    this.root.rotation.y = c.h;
    const vf = c.vx * Math.sin(c.h) + c.vz * Math.cos(c.h);
    const acc = dt > 0 ? (vf - this.lastV) / dt : 0;
    this.lastV = vf;
    // lean out of the bend, nose down when braking, up in the air
    const wantRoll = c.onGround ? Math.max(-0.12, Math.min(0.12, c.steerVis * Math.min(1, Math.abs(vf) / 12) * 0.1 + c.slip * 0.015)) : 0;
    const wantPitch = c.onGround ? Math.max(-0.08, Math.min(0.08, -acc * 0.004)) : Math.max(-0.35, Math.min(0.3, -c.vy * 0.035));
    this.roll += (wantRoll - this.roll) * Math.min(1, dt * 8);
    this.pitch += (wantPitch - this.pitch) * Math.min(1, dt * 6);
    this.chassis.rotation.set(this.pitch, 0, this.roll);
    if (c.wobble > 0) this.chassis.rotation.z += Math.sin(t * 30) * 0.06 * c.wobble;
    this.spin += (vf * dt) / 0.12;
    this.wheels.forEach((w) => {
      const piv = w.parent!;
      w.rotation.x = this.spin;
      if (piv.position.z > 0) piv.rotation.y = c.steerVis * 0.45;
    });
    const boost = c.nitroT > 0;
    this.flame.visible = boost;
    if (boost) {
      const f = 0.8 + Math.sin(t * 60) * 0.2;
      this.flame.scale.set(f, f, 0.8 + Math.random() * 0.6);
    }
    // ghost blink after being put back on the track
    this.root.visible = c.out <= 0 && (c.ghost <= 0 || Math.floor(c.ghost * 10) % 2 === 0);
    this.blob.visible = this.root.visible;
    this.blob.position.set(c.x, roadY + 0.03, c.z);
    this.blob.rotation.y = c.h;
    const hgt = Math.max(0, c.y - roadY);
    this.blobMat.opacity = 0.32 / (1 + hgt * 0.8);
    const k = 1 + hgt * 0.15;
    this.blob.scale.set(k, 1, k);
  }

  dispose(): void {
    this.flameMat.dispose();
    this.blobMat.dispose();
  }
}

/** A soft oval for the blob shadows (one geometry for every car). */
export function blobGeometry(): THREE.BufferGeometry {
  const g = new THREE.CircleGeometry(0.5, 20);
  g.rotateX(-Math.PI / 2);
  g.scale(0.85, 1, 1.45);
  return g;
}
