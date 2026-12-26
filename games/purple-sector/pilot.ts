// Purple Sector: the driver as a whole person. In the garage they stand beside the car in their overall, gloves and racing boots,
// shift their weight, pull a glove tight and look about; on the road, seen from the cockpit, a small camera down in the footwell
// shows the boots at work: the left one brakes, the right one is on the throttle.
import { THREE, type World3D } from '@core/three';
import { carbon } from './carskin';
import { driverWear, type CrewView } from './crewview';
import { clamp, damp, smooth } from './defs';
import type { Car } from './race';
import { Rig, pose, type Hand, type Pose, type V3 } from './rig';

const hold = (h: Hand, k: number, at: V3, thumb: V3, fingers: V3, elbow: V3, close: number): void => { h.k = k; h.at = at; h.thumb = thumb; h.fingers = fingers; h.elbow = elbow; h.close = close; };

/** Standing beside the car: feet still, everything else alive. */
export class Pilot {
  readonly rig = new Rig('pilot', 0.985); readonly pose: Pose = pose(); readonly at = new THREE.Matrix4(); readonly grip: [number, number] = [0.3, 0.3]; tint = driverWear(0);
  /** now: seconds; eye: whoever looks on, in the driver's own frame. */
  update(now: number, eye: V3): void {
    const q = this.pose, s = Math.sin(now * 0.43), k = Math.sign(s) * smooth(0.05, 0.75, Math.abs(s)), breath = Math.sin(now * 1.7), p = now % 13, a = smooth(5.2, 6.1, p) * (1 - smooth(9.2, 10.2, p)), tug = a * Math.max(0, Math.sin(now * 5.2)) * 0.016;
    q.hip = [0.036 * k, this.rig.stand * 0.982 - 0.006 * Math.abs(k), 0.004 * breath]; q.yaw = 0.05 * Math.sin(now * 0.31); q.lean = 0.015; q.tilt = -0.035 * k; q.bend = 0.03 + 0.012 * breath + 0.10 * a; q.twist = 0.06 * Math.sin(now * 0.37); q.side = 0.03 * k;
    q.feet = [{ x: 0.125, y: 0, z: 0.13, yaw: 0.20, pitch: 0, knee: [0, 0, 1], kneel: 0 }, { x: -0.135, y: 0, z: 0.07, yaw: -0.30, pitch: 0, knee: [0, 0, 1], kneel: 0 }];
    // looks at whoever looks, then away down the lane, then at the glove
    const far: V3 = [Math.sin(now * 0.23) * 9, 1.5, 7 + Math.cos(now * 0.23) * 2], w = smooth(-0.2, 0.5, Math.sin(now * 0.29)), l: V3 = [far[0] + (eye[0] - far[0]) * w, far[1] + (eye[1] - far[1]) * w, far[2] + (eye[2] - far[2]) * w]; q.look = a > 0.5 ? [0.05, 1.0, 0.42] : l[2] > 0.5 ? l : [l[0], l[1], 0.5];
    const [L, R] = q.hands; hold(L, a, [0.045 - tug, 1.13, 0.315], [-0.15, 0.1, -1], [-1, 0.16, 0.18], [1, -0.7, -0.15], 0.35); hold(R, a, [0.145 + tug, 1.125, 0.30], [0.1, 0.25, -0.95], [0.95, -0.1, 0.05], [-1, -0.75, -0.1], 0.85);
    L.rest = [0.04 + 0.02 * breath, 0.13, 0.30]; R.rest = [0.02 - 0.02 * breath, 0.12, 0.26]; this.grip[0] = 0.35; this.grip[1] = 0.35 + 0.5 * a; this.rig.solve(q);
  }
}

const HUD = 3, W = 440, H = 316, HEEL = 0.80;
/** Where the picture is on screen, in the game's pixels. */
export interface Rect { x: number; y: number; w: number; h: number }

/** The camera in the footwell. */
export class PedalCam {
  private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(34, W / H, 0.05, 6); private rt: THREE.WebGLRenderTarget; private glass: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; private rig = new Rig('pilot', 1); private pose = pose(); private body: ReturnType<CrewView['solo']>; private plates: THREE.Object3D[] = []; private gas = 0; private stop = 0; private n = 0; private tint = driverWear(0); private team = -1; private lamp: THREE.PointLight;
  constructor(private w: World3D, crew: CrewView) {
    const sc = this.scene, weave = carbon(2), dark = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.7 }), alloy = new THREE.MeshStandardMaterial({ color: 0xc4c9d1, roughness: 0.35, metalness: 0.75 }), grip = new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.9 }), own: { dispose(): void }[] = [weave, dark, alloy, grip]; own.push(weave.map!); weave.vertexColors = false; weave.map!.repeat.set(9, 9); sc.environment = w.scene.environment; sc.environmentIntensity = 0.55;
    const box = (x: number, y: number, z: number, a: number, b: number, c: number, m: THREE.Material, to: THREE.Object3D = sc): THREE.Mesh => { const g = new THREE.BoxGeometry(a, b, c), o = new THREE.Mesh(g, m); own.push(g); o.position.set(x, y, z); to.add(o); return o; };
    // the tub: floor, sides, bulkhead, the bar the heels rest against
    box(0, -0.012, 0.6, 0.62, 0.02, 1.5, weave); for (const s of [-1, 1]) { box(s * 0.30, 0.16, 0.6, 0.02, 0.36, 1.5, weave); box(s * 0.285, 0.30, 0.6, 0.012, 0.012, 1.5, new THREE.MeshBasicMaterial({ color: 0x8a45ff })); } box(0, 0.2, 1.22, 0.62, 0.44, 0.03, dark); box(0, 0.012, HEEL - 0.072, 0.52, 0.03, 0.022, alloy);
    // a pedal: its plate with studs and guards, the arm behind it
    for (const s of [1, -1]) { const o = new THREE.Object3D(); box(0, 0, 0.004, 0.105, 0.150, 0.010, alloy, o); box(0, 0, -0.002, 0.092, 0.136, 0.006, grip, o); for (const e of [-1, 1]) box(e * 0.056, 0, -0.016, 0.006, 0.150, 0.042, alloy, o); for (let i = 0; i < 9; i++) { const g = new THREE.CylinderGeometry(0.0055, 0.0055, 0.006, 8), d = new THREE.Mesh(g, alloy); own.push(g); d.rotation.x = Math.PI / 2; d.position.set(((i % 3) - 1) * 0.030, (Math.floor(i / 3) - 1) * 0.045, -0.006); o.add(d); } for (const e of [-1, 1]) box(e * 0.03, -0.09, 0.035, 0.012, 0.24, 0.016, alloy, o).rotation.x = -0.16; o.userData.s = s; this.plates.push(o); sc.add(o); }
    this.body = crew.solo(); sc.add(this.body.mesh); sc.add(new THREE.HemisphereLight(0xdfe6ff, 0x4a4258, 2.3)); const key = new THREE.DirectionalLight(0xffffff, 2.6); key.position.set(0.5, 1.4, 0.1); key.target.position.set(0, 0, 0.9); sc.add(key, key.target); this.lamp = new THREE.PointLight(0x9a5cff, 0.35, 1.4); this.lamp.position.set(-0.2, 0.36, 1.05); sc.add(this.lamp);
    this.cam.position.set(0.30, 0.74, 0.40); this.cam.lookAt(0.035, 0.115, 0.915); this.cam.updateMatrixWorld();
    this.rt = new THREE.WebGLRenderTarget(W, H, { samples: 4, colorSpace: THREE.SRGBColorSpace }); (this.rt as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true; this.rt.texture.internalFormat = 'RGBA8';
    const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, uniforms: { uT: { value: this.rt.texture }, uR: { value: new THREE.Vector4() }, uP: { value: new THREE.Vector2() }, uA: { value: 0 }, uS: { value: new THREE.Vector2(220, 158) } }, vertexShader: 'uniform vec4 uR; varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(mix(uR.xy, uR.zw, uv), 0., 1.); }',
      fragmentShader: `uniform sampler2D uT; uniform vec2 uP, uS; uniform float uA; varying vec2 vU; float bar(vec2 p, float x, float v, vec3 c, inout vec3 o){ vec2 q = vec2(abs(p.x - x), p.y); float in_ = step(q.x, 3.5) * step(10., q.y) * step(q.y, uS.y - 10.); o = mix(o, mix(vec3(.05,.04,.08), c, step((q.y - 10.) / (uS.y - 20.), v)), in_ * .92); return in_; }
        void main(){ vec2 p = vU * uS; vec2 e = min(p, uS - p); if (e.x + e.y < 11. && (vU.x - .5) * (vU.y - .5) < 0.) discard; vec3 c = texture2D(uT, vU).rgb; vec2 d = vU - .5; c *= 1. - .55 * dot(d, d) * 1.6; bar(p, uS.x - 22., uP.x, vec3(.95,.23,.22), c); bar(p, uS.x - 11., uP.y, vec3(.18,.82,.42), c); gl_FragColor = vec4(c, uA); }` });
    this.glass = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); this.glass.frustumCulled = false; this.glass.renderOrder = 1e5; this.glass.layers.set(HUD); this.glass.visible = false; w.scene.add(this.glass); w.camera.layers.enable(HUD);
    m.addEventListener('dispose', () => { this.rt.dispose(); this.body.dispose(); for (const o of own) o.dispose(); sc.traverse((o) => { const q = (o as THREE.Mesh).material as THREE.Material | undefined; if (q instanceof THREE.MeshBasicMaterial) q.dispose(); }); });
  }
  get on(): boolean { return this.glass.visible; }
  hide(): void { this.glass.visible = false; }

  update(dt: number, c: Car, r: Rect, sw: number, sh: number): void {
    const u = this.glass.material.uniforms; if (!this.glass.visible) { this.glass.visible = true; u.uA.value = 0; } u.uA.value = Math.min(1, u.uA.value + dt * 3); (u.uR.value as THREE.Vector4).set((r.x / sw) * 2 - 1, 1 - ((r.y + r.h) / sh) * 2, ((r.x + r.w) / sw) * 2 - 1, 1 - (r.y / sh) * 2); (u.uS.value as THREE.Vector2).set(r.w, r.h);
    this.gas = damp(this.gas, clamp(c.gas, 0, 1), 16, dt); this.stop = damp(this.stop, clamp(c.brake, 0, 1), 18, dt); (u.uP.value as THREE.Vector2).set(this.stop, this.gas); if (c.team !== this.team) { this.team = c.team; this.tint = driverWear(c.team); } if (this.n++ % 2) return;
    const q = this.pose, t = performance.now() / 1000, shake = Math.min(1, c.v / 60) * 0.0016; q.hip = [0, 0.20 + Math.sin(t * 53) * shake, 0]; q.lean = -0.62; q.bend = 0.25; q.look = [0, 0.7, 3];
    // each foot stands on its heel and turns about it; the pedal goes with the sole
    for (const e of [0, 1]) { const s = e ? -1 : 1, k = e ? this.gas : this.stop, a = (e ? 1.22 : 1.25) - (e ? 0.40 : 0.24) * k, x = s * 0.118, f = q.feet[e], g = HEEL + (e ? 0 : 0.012 * k); f.x = x; f.y = 0.060 * Math.sin(a) + Math.sin(t * 47 + e) * shake; f.z = g + 0.19 * Math.cos(a); f.yaw = s * -0.03; f.pitch = -a; f.kneel = 0; const p = this.plates[e], n = 0.030; p.position.set(x, 0.006 + 0.205 * Math.sin(a) - Math.cos(a) * n + 0.012, g + 0.205 * Math.cos(a) + Math.sin(a) * n + 0.012); p.rotation.set(Math.PI / 2 - a, 0, 0); }
    for (const e of [0, 1]) { const s = e ? -1 : 1; hold(q.hands[e], 1, [s * 0.15, 0.62, 0.42], [0, 1, 0], [0, 0, 1], [s, -0.6, -0.2], 0.9); }
    this.body.set(this.rig.solve(q), this.tint); const o = this.w.renderer, old = o.shadowMap.autoUpdate; o.shadowMap.autoUpdate = false; o.setRenderTarget(this.rt); o.render(this.scene, this.cam); o.setRenderTarget(null); o.shadowMap.autoUpdate = old;
  }
}
