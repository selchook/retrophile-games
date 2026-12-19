// Apex Cup: a vehicle in 3D. A Car Kit 3.1 model (body and four wheels from kit.ts, fitted to the
// race car's footprint), posed every
// frame from the simulation: heading, height, a lean into the bends and a nose that dips under
// braking, the nose up a ramp's slope and in the air with the flight, a squash on landing, the
// wheels spinning and the front ones steering (counter-steered in a drift), a soft blob shadow on
// the road (the sun's shadow does the rest), and the flame of the nitro or a drift boost.
import { THREE } from '@core/three';
import { carParts } from './kit';
import type { Car } from './sim';
import type { CarModel } from './vehicles';

let flameGeo: THREE.ConeGeometry | null = null;

export class CarView {
  readonly root = new THREE.Group();
  private body: THREE.Mesh;
  private wheels: Array<{ mesh: THREE.Mesh; radius: number; front: boolean }> = [];
  private flame: THREE.Mesh;
  private flameMat: THREE.MeshBasicMaterial;
  private blob: THREE.Mesh;
  private blobMat: THREE.MeshBasicMaterial;
  private roll = 0;
  private pitch = 0;
  /** Distance rolled (the wheels turn by it over their own radius). */
  private rolled = 0;
  /** Where the rear wheels touch the road (car space): half the track and the axle's z. */
  readonly rearX: number;
  readonly rearZ: number;
  /** The tail (z of the rear bumper) and a height for the nitro's flame. */
  readonly tailZ: number;
  private lastV = 0;
  private lastY: number | null = null;
  /** Landing squash (0..1), springing back. */
  private squash = 0;
  /** The chassis (body and wheels), leaned and pitched inside the root. */
  private chassis = new THREE.Group();

  constructor(readonly modelName: CarModel, mat: THREE.Material, blobGeo: THREE.BufferGeometry) {
    const cp = carParts(modelName);
    this.body = new THREE.Mesh(cp.body, mat);
    this.body.castShadow = true;
    // no self-shadowing: the shadow map's texels darken the small roof of a car seen from above
    this.body.receiveShadow = false;
    this.chassis.add(this.body);
    for (const w of cp.wheels) {
      const pivot = new THREE.Group();
      pivot.position.copy(w.pos);
      const wm = new THREE.Mesh(w.geo, mat);
      wm.castShadow = true;
      pivot.add(wm);
      this.chassis.add(pivot);
      this.wheels.push({ mesh: wm, radius: Math.max(0.05, w.radius), front: w.front });
    }
    const rear = cp.wheels.filter((w) => !w.front);
    this.rearX = rear.length ? Math.max(...rear.map((w) => Math.abs(w.pos.x))) : 0.3;
    this.rearZ = rear.length ? rear.reduce((a, w) => a + w.pos.z, 0) / rear.length : -0.42;
    this.tailZ = -cp.size.z / 2;
    this.root.add(this.chassis);
    if (!flameGeo) {
      flameGeo = new THREE.ConeGeometry(0.13, 0.7, 10);
      flameGeo.rotateX(-Math.PI / 2);
      flameGeo.translate(0, 0, -0.35);
    }
    this.flameMat = new THREE.MeshBasicMaterial({ color: 0x66d9ff, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
    this.flame = new THREE.Mesh(flameGeo, this.flameMat);
    this.flame.position.set(0, Math.min(0.24, cp.size.y * 0.32), this.tailZ + 0.02);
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
    // lean out of the bend, nose down when braking, along a ramp's slope, with the flight in the air
    const wantRoll = c.onGround ? Math.max(-0.12, Math.min(0.12, c.steerVis * Math.min(1, Math.abs(vf) / 12) * 0.1 + c.slip * 0.015)) : 0;
    // the road's slope under the car (a ramp): from how fast it rises against how fast it goes
    const rise = dt > 0 && this.lastY !== null ? (c.y - this.lastY) / dt : 0;
    this.lastY = c.y;
    const slope = c.onGround && Math.abs(vf) > 1 ? Math.atan(Math.max(-0.6, Math.min(0.6, rise / Math.abs(vf)))) : 0;
    const air = Math.atan2(c.vy, Math.max(4, Math.abs(vf)));
    const wantPitch = c.onGround ? Math.max(-0.08, Math.min(0.08, -acc * 0.004)) - slope : Math.max(-0.4, Math.min(0.35, -air * 0.85));
    this.roll += (wantRoll - this.roll) * Math.min(1, dt * 8);
    this.pitch += (wantPitch - this.pitch) * Math.min(1, dt * (c.onGround ? 12 : 6));
    this.chassis.rotation.set(this.pitch, 0, this.roll);
    // landing: squashed flat and wide for a moment, then a little bounce
    this.squash = Math.max(0, this.squash - dt * 4.5);
    const sq = Math.sin(this.squash * Math.PI) * this.squash;
    this.chassis.scale.set(1 + sq * 0.12, 1 - sq * 0.22, 1 + sq * 0.06);
    if (c.wobble > 0) this.chassis.rotation.z += Math.sin(t * 30) * 0.06 * c.wobble;
    this.rolled += vf * dt;
    this.wheels.forEach((w) => {
      const piv = w.mesh.parent!;
      w.mesh.rotation.x = this.rolled / w.radius;
      // the front wheels turn with the steering: steering right (steerVis > 0) turns the heading
      // to the car's right, which is -x in the car's frame, so the wheel yaw is negative.
      // In a drift they point down the travel direction (counter-steer)
      if (w.front) piv.rotation.y = c.drift !== 0 ? Math.max(-0.6, Math.min(0.6, c.slipNow)) : -c.steerVis * 0.45;
    });
    const nitro = c.nitroT > 0, dboost = c.boostT > 0;
    this.flame.visible = nitro || dboost;
    if (nitro || dboost) {
      const f = (0.8 + Math.sin(t * 60) * 0.2) * (nitro ? 1 : 0.75);
      this.flame.scale.set(f, f, 0.8 + Math.random() * 0.6);
      this.flameMat.color.setHex(nitro ? 0x66d9ff : c.boostTier >= 2 ? 0xff9a2e : 0x5fd4ff);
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

  /** A landing of strength k (the vertical speed it came down with). */
  land(k: number): void {
    this.squash = Math.max(this.squash, Math.min(1, 0.35 + k * 0.06));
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
