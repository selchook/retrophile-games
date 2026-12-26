// Purple Sector: the crews of the pit stops on screen. crew.ts says where everybody and everything is, here it is drawn: the figures of
// crew.glb bent by a texture of bones (a row for each person, with their colours and how far their hands are closed), their tools, the
// fuel hose, the wheels in their hands and the bare hubs. At most two cars are served in sight at a time.
import type Phaser from 'phaser';
import { asset } from '@core';
import { THREE, loadModel, model, type World3D } from '@core/three';
import { Crew, COME, LEAVE, WING_AT, type Thing } from './crew';
import { repair } from './damage';
import { TEAMS, suitOf } from './defs';
import type { Car, Session } from './race';
import { MIRRORED } from './rain';
import { BONE_COUNT, Rig, type Pose, type V3 } from './rig';
import { DOWN, FITTED, FUEL_ON, GO, stopTime } from './stop';
import { halves, type CarViews } from './cars';
import type { Track } from './track';

export function loadCrew(l: Phaser.Loader.LoaderPlugin): void { const d = 'ayvago/purple-sector/crew'; loadModel(l, 'ps-crew', asset(d + '.glb')); l.image('ps-crew', asset(d + '.webp')); l.image('ps-crew-n', asset(d + '-n.webp')); }

const CAP = 46, WIDE = BONE_COUNT * 3 + 8, M = new THREE.Matrix4(), N = new THREE.Matrix4(), P = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), C = new THREE.Color();
const BEND = /* glsl */ `attribute vec4 skinIndex, skinWeight; attribute float aKind, aRow; attribute vec3 aFist; uniform highp sampler2D uBones;
vec4 bone(int x){ return texelFetch(uBones, ivec2(x, int(aRow + .5)), 0); }
void body(inout vec3 p, inout vec3 n){ vec4 h = bone(${BONE_COUNT * 3 + 7}); p += aFist * (p.x > 0. ? h.x : h.y); vec4 a = vec4(0.), b = vec4(0.), c = vec4(0.); for (int i = 0; i < 4; i++) { float w = skinWeight[i]; if (w < .004) continue; int j = int(skinIndex[i] + .5) * 3; a += bone(j) * w; b += bone(j + 1) * w; c += bone(j + 2) * w; } vec4 q = vec4(p, 1.); p = vec3(dot(a, q), dot(b, q), dot(c, q)); n = normalize(vec3(dot(a.xyz, n), dot(b.xyz, n), dot(c.xyz, n))); }`;

/** A figure's mesh as the shaders want it: real positions, what each corner belongs to, how far it moves when the hand closes. */
function limbs(o: THREE.Mesh): THREE.BufferGeometry {
  const src = (o.isMesh ? o : (o.children[0] as THREE.Mesh)).geometry, g = src.clone(), p = src.attributes.position, c = src.attributes.color, f = src.attributes._fist, n = p.count, u = o.scale.x, a = new Float32Array(n * 3), q = new Float32Array(n * 3), kind = new Uint8Array(n);
  for (let i = 0; i < n; i++) { a[i * 3] = p.getX(i) * u; a[i * 3 + 1] = p.getY(i) * u; a[i * 3 + 2] = p.getZ(i) * u; kind[i] = Math.round((c.getX(i) * 255) / 32); if (f) { q[i * 3] = f.getX(i) * u; q[i * 3 + 1] = f.getY(i) * u; q[i * 3 + 2] = f.getZ(i) * u; } }
  g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1)); g.setAttribute('aFist', new THREE.BufferAttribute(q, 3)); g.deleteAttribute('color'); g.deleteAttribute('_fist'); return g;
}

// ------------------------------------------------------------------ the tools

/** Coloured solids in one geometry. */
class Tool {
  private p: number[] = []; private n: number[] = []; private c: number[] = [];
  add(g: THREE.BufferGeometry, color: number, at: V3 = [0, 0, 0], turn: V3 = [0, 0, 0]): this { const q = (g.index ? g.toNonIndexed() : g).applyMatrix4(M.makeRotationFromEuler(new THREE.Euler(...turn)).setPosition(...at)); C.set(color); const v = q.attributes.position, w = q.attributes.normal; for (let i = 0; i < v.count; i++) { this.p.push(v.getX(i), v.getY(i), v.getZ(i)); this.n.push(w.getX(i), w.getY(i), w.getZ(i)); this.c.push(C.r, C.g, C.b); } return this; }
  /** A rod along z from z0 to z1. */ rod(r: number, z0: number, z1: number, color: number, x = 0, y = 0, r2 = r, sides = 14): this { return this.add(new THREE.CylinderGeometry(r2, r, z1 - z0, sides), color, [x, y, (z0 + z1) / 2], [H, 0, 0]); }
  /** A bar between two points. */ bar(a: V3, b: V3, r: number, color: number, sides = 10): this { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(r, r, l, sides); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3((b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l))); return this.add(g, color, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]); }
  done(): THREE.BufferGeometry { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}
const H = Math.PI / 2, STEEL = 0xb9bec6, DARK = 0x1a1c21, RUBBER = 0x0f1013;
/** z: from the socket back; y: up. */
const gun = (): THREE.BufferGeometry => new Tool().rod(0.040, -0.035, 0.055, STEEL, 0, 0, 0.040, 6).rod(0.030, 0.055, 0.085, 0x8b9099).rod(0.050, 0.085, 0.125, 0x3a3d44, 0, 0, 0.056).rod(0.056, 0.125, 0.285, 0xc9281e).rod(0.050, 0.285, 0.325, 0x3a3d44, 0, 0, 0.036).add(new THREE.CapsuleGeometry(0.021, 0.095, 4, 10), DARK, [0, -0.095, 0.255]).add(new THREE.BoxGeometry(0.030, 0.022, 0.058), 0x3a3d44, [0, -0.052, 0.225]).rod(0.014, -0.012, 0.012, STEEL, 0, -0.165, 0.014).add(new THREE.TorusGeometry(0.056, 0.007, 6, 18), 0xf2c230, [0, 0, 0.140]).done();
/** The jack: its wheels in the origin, the tongue ahead. */
const jackBase = (): THREE.BufferGeometry => { const o = new Tool(); for (const s of [-1, 1]) o.add(new THREE.CylinderGeometry(0.09, 0.09, 0.045, 18), RUBBER, [s * 0.24, 0, 0], [0, 0, H]).add(new THREE.CylinderGeometry(0.045, 0.045, 0.052, 14), STEEL, [s * 0.24, 0, 0], [0, 0, H]).bar([s * 0.21, 0.01, 0], [s * 0.10, 0.02, 0.42], 0.018, 0xd9dde2); return o.bar([-0.24, 0, 0], [0.24, 0, 0], 0.020, 0xd9dde2).bar([-0.10, 0.02, 0.42], [0.10, 0.02, 0.42], 0.018, 0xd9dde2).add(new THREE.BoxGeometry(0.24, 0.03, 0.10), RUBBER, [0, 0.055, 0.44]).done(); };
/** Its arm: from the wheels back and up along -z. */
const jackArm = (): THREE.BufferGeometry => new Tool().bar([-0.16, 0, 0], [-0.05, 0, -0.34], 0.017, 0xd9dde2).bar([0.16, 0, 0], [0.05, 0, -0.34], 0.017, 0xd9dde2).bar([-0.05, 0, -0.34], [-0.05, 0, -0.92], 0.017, 0xd9dde2).bar([0.05, 0, -0.34], [0.05, 0, -0.92], 0.017, 0xd9dde2).bar([-0.27, 0, -0.92], [0.27, 0, -0.92], 0.018, 0xd9dde2).bar([-0.27, 0, -0.92], [-0.09, 0, -0.92], 0.023, RUBBER).bar([0.09, 0, -0.92], [0.27, 0, -0.92], 0.023, RUBBER).done();
/** The nozzle: the car's end in the origin, the hose along z. */
const nozzle = (): THREE.BufferGeometry => new Tool().rod(0.040, -0.075, 0.02, STEEL).rod(0.078, 0.02, 0.055, 0x2c2f36).rod(0.058, 0.055, 0.40, 0x3f444d).rod(0.066, 0.12, 0.15, 0xf2c230).rod(0.066, 0.30, 0.33, 0xf2c230).rod(0.058, 0.40, 0.60, 0x22252b, 0, 0, 0.040).bar([0, 0.05, 0.37], [0, 0.105, 0.37], 0.011, DARK).bar([0, 0.05, 0.51], [0, 0.105, 0.51], 0.011, DARK).bar([0, 0.105, 0.365], [0, 0.105, 0.515], 0.019, RUBBER).bar([-0.045, -0.055, 0.20], [-0.115, -0.055, 0.20], 0.011, DARK).bar([-0.045, 0.095, 0.20], [-0.115, 0.095, 0.20], 0.011, DARK).bar([-0.115, -0.06, 0.20], [-0.115, 0.10, 0.20], 0.018, RUBBER).done();
/** The bottle hangs from its handle. */
const bottle = (): THREE.BufferGeometry => new Tool().add(new THREE.CylinderGeometry(0.072, 0.072, 0.36, 18), 0xc3221b, [0, -0.33, 0]).add(new THREE.SphereGeometry(0.072, 18, 8, 0, 7, 0, H), 0xc3221b, [0, -0.15, 0]).add(new THREE.CylinderGeometry(0.0725, 0.0725, 0.09, 18, 1, true), 0xf1efe8, [0, -0.32, 0]).add(new THREE.CylinderGeometry(0.022, 0.022, 0.06, 12), STEEL, [0, -0.055, 0]).add(new THREE.BoxGeometry(0.022, 0.014, 0.15), DARK, [0, 0, 0.01]).add(new THREE.BoxGeometry(0.018, 0.010, 0.13), STEEL, [0, -0.028, 0.02], [0.14, 0, 0]).bar([0, -0.05, 0.02], [0.06, -0.12, 0.05], 0.010, RUBBER).bar([0.06, -0.12, 0.05], [0.075, -0.34, 0.05], 0.010, RUBBER).done();
/** What is under a wheel: the brake's drum with its slots, the disc, the axle's end; z outwards. */
const hub = (): THREE.BufferGeometry => { const o = new Tool().rod(0.165, -0.16, 0.03, 0x15161a, 0, 0, 0.165, 28).rod(0.150, 0.03, 0.042, 0x34373d, 0, 0, 0.150, 28).rod(0.062, 0.042, 0.080, 0x8b9099, 0, 0, 0.056).rod(0.030, 0.080, 0.150, STEEL); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; o.rod(0.010, 0.042, 0.058, 0x9aa0a8, Math.cos(a) * 0.098, Math.sin(a) * 0.098, 0.010, 8); } return o.done(); };
/** The sign's pole along z, the disc's middle in the origin, its face towards y. */
const pole = (): THREE.BufferGeometry => new Tool().rod(0.016, -1.80, -0.23, 0x2a2d34).rod(0.021, -1.36, -1.08, RUBBER).rod(0.021, -1.78, -1.52, RUBBER).add(new THREE.CylinderGeometry(0.252, 0.252, 0.016, 32), 0x24262c).done();

/** Many of one thing. */
interface Lot { m: THREE.InstancedMesh; n: number }
/** The disc: red with a bar (stand still), green with an arrow (go). */
function face(go: boolean): THREE.CanvasTexture { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; g.fillStyle = go ? '#17a34a' : '#d61f26'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#ffffff'; g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 57, 0, 7); g.stroke(); g.fillStyle = '#ffffff'; if (go) { g.beginPath(); g.moveTo(64, 22); g.lineTo(98, 62); g.lineTo(76, 62); g.lineTo(76, 104); g.lineTo(52, 104); g.lineTo(52, 62); g.lineTo(30, 62); g.fill(); } else g.fillRect(51, 26, 26, 76); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/** A car that is served: its crew, the box's frame, the clock of the stop. */
interface Bay { crew: Crew; car: Car; t: number; out: boolean; frame: THREE.Matrix4; tint: Float32Array; tyre: Car['tyre']; lost: number; fix: number; z: number; far: number }
/** Somebody who is not in a crew: the driver beside the car. */
export interface Extra { rig: Rig; pose: Pose; at: THREE.Matrix4; tint: Float32Array; grip: [number, number] }

const tint = (o: Partial<Record<'top' | 'trim' | 'lid' | 'glove' | 'boot', string | number>>): Float32Array => { const a = new Float32Array(28).fill(1), put = (k: number, c: string | number | undefined): void => { if (c === undefined) return; C.set(c); a.set([C.r, C.g, C.b, 1], k * 4); }; put(2, o.top); put(0, o.trim); put(1, o.lid); put(6, o.glove); put(5, o.boot); put(3, o.top); return a; };
export const wearOf = (team: number): Float32Array => { const m = TEAMS[team]; return tint({ top: m.main, trim: m.second, lid: m.main === '#23252b' ? m.second : m.second, glove: 0x1c1d22, boot: 0x1a1b1f }); };
export const driverWear = (team: number): Float32Array => { const m = TEAMS[team]; const [top, trim] = suitOf(m); return tint({ top, trim, lid: m.main, glove: 0x1b1c21, boot: 0xf3f3f1 }); };

export type Cue = 'jack' | 'gun' | 'fuel' | 'drop';
/** What is heard of the player's own stop, and when. */
const CUES: [number, Cue][] = [[0.17, 'jack'], [FUEL_ON, 'fuel'], [0.36, 'gun'], [FITTED + 0.12, 'gun'], [DOWN, 'drop']];

export class CrewView {
  /** Sounds due since the scene last looked. */ readonly cues: Cue[] = [];
  readonly bays: Bay[] = []; /** People besides the crews. */ extras: Extra[] = []; private rows = new Float32Array(CAP * WIDE * 4); private bones: THREE.DataTexture; private steps: Record<'mech' | 'pilot', { mesh: THREE.InstancedMesh; row: THREE.InstancedBufferAttribute; n: number }[]>; private lots: Record<'gun' | 'base' | 'arm' | 'nozzle' | 'bottle' | 'hub' | 'pole' | 'stop' | 'go', Lot>; private hoses: { m: THREE.Mesh; p: THREE.BufferAttribute; n: THREE.BufferAttribute }[] = []; private all: THREE.InstancedMesh[] = []; private now = 0;
  constructor(private w: World3D, game: Phaser.Game, private low: boolean) {
    const pic = (k: string): THREE.Texture => { const t = new THREE.Texture(game.textures.get(k).getSourceImage() as HTMLImageElement); t.flipY = false; t.anisotropy = low ? 2 : 4; t.needsUpdate = true; return t; }, sc = w.scene;
    this.bones = new THREE.DataTexture(this.rows, WIDE, CAP, THREE.RGBAFormat, THREE.FloatType); this.bones.needsUpdate = true; const uniforms = { uBones: { value: this.bones } };
    const mat = new THREE.MeshStandardMaterial({ map: pic('ps-crew'), normalMap: pic('ps-crew-n'), roughness: 1 }); mat.onBeforeCompile = (s) => { Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${BEND}\nvarying vec3 vC; varying float vLid;`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal, bent = position; body(bent, objectNormal);').replace('#include <begin_vertex>', `vec3 transformed = bent; { int k = int(aKind + .5); vC = k == 4 ? vec3(1.) : bone(${BONE_COUNT * 3} + k).rgb; vLid = k == 1 ? 1. : 0.; }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC; varying float vLid;').replace('#include <map_fragment>', 'vec3 dye = texture2D(map, vMapUv).rgb; diffuseColor.rgb = min(dye * dye * 2. * vC, vec3(.92));').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = texture2D(normalMap, vNormalMapUv).b * mix(1., .62, vLid);').replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3(texture2D(normalMap, vNormalMapUv).xy * 2. - 1., 0.); mapN.z = sqrt(max(.04, 1. - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN);'); }; mat.customProgramCacheKey = () => 'ps-crew'; mat.addEventListener('dispose', () => { this.bones.dispose(); shade.dispose(); });
    const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); shade.onBeforeCompile = (s) => { Object.assign(s.uniforms, uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${BEND}`).replace('#include <begin_vertex>', 'vec3 transformed = position, nn_ = vec3(0., 1., 0.); body(transformed, nn_);'); }; shade.customProgramCacheKey = () => 'ps-crew-shade';
    const kit = model('ps-crew', { shadows: false }), make = (name: 'mech' | 'pilot', cap: number): CrewView['steps']['mech'] => ['', '-mid', '-far'].map((step, k) => { const g = limbs(kit.getObjectByName(name + step) as THREE.Mesh), row = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); row.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aRow', row); const mesh = new THREE.InstancedMesh(g, mat, cap); mesh.customDepthMaterial = shade; mesh.castShadow = k < 2; this.keep(mesh); return { mesh, row, n: 0 }; });
    this.steps = { mech: make('mech', CAP), pilot: make('pilot', 4) };
    const metal = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.45 }), lot = (g: THREE.BufferGeometry, n: number, m: THREE.Material = metal): Lot => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = !low; this.keep(o); return { m: o, n: 0 }; }, disc = (go: boolean): THREE.Material => new THREE.MeshStandardMaterial({ map: face(go), roughness: 0.5, emissive: go ? 0x0a3a1a : 0x3a0608 }), round = (): THREE.BufferGeometry => { const g = new THREE.CircleGeometry(0.24, 32), u = g.clone().rotateX(-H).rotateY(Math.PI).translate(0, 0.0095, 0), d = g.rotateX(H).translate(0, -0.0095, 0), o = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) { const a = u.toNonIndexed().attributes[k], b = d.toNonIndexed().attributes[k], v = new Float32Array(a.array.length * 2); v.set(a.array as Float32Array); v.set(b.array as Float32Array, a.array.length); o.setAttribute(k, new THREE.BufferAttribute(v, a.itemSize)); } return o; };
    this.lots = { gun: lot(gun(), 8), base: lot(jackBase(), 4), arm: lot(jackArm(), 4), nozzle: lot(nozzle(), 2), bottle: lot(bottle(), 2), hub: lot(hub(), 8), pole: lot(pole(), 2), stop: lot(round(), 2, disc(false)), go: lot(round(), 2, disc(true)) };
    const skin = new THREE.MeshStandardMaterial({ color: 0x17191e, roughness: 0.62 }); for (let i = 0; i < 2; i++) { const g = new THREE.BufferGeometry(), n = (SEG + 1) * RING, p = new THREE.BufferAttribute(new Float32Array(n * 3), 3), q = new THREE.BufferAttribute(new Float32Array(n * 3), 3), ix: number[] = []; p.setUsage(THREE.DynamicDrawUsage); q.setUsage(THREE.DynamicDrawUsage); for (let a = 0; a < SEG; a++) for (let b = 0; b < RING; b++) { const c = (b + 1) % RING, u = a * RING; ix.push(u + b, u + c, u + RING + b, u + c, u + RING + c, u + RING + b); } g.setIndex(ix); g.setAttribute('position', p); g.setAttribute('normal', q); const m = new THREE.Mesh(g, skin); m.frustumCulled = false; m.castShadow = !low; m.receiveShadow = true; m.visible = false; m.layers.enable(MIRRORED); sc.add(m); this.hoses.push({ m, p, n: q }); }
  }
  private keep(m: THREE.InstancedMesh): void { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.visible = false; m.layers.enable(MIRRORED); this.w.scene.add(m); this.all.push(m); }

  /** A driver for a scene of their own (pilot.ts: the footwell): the last row of the bones is theirs. */
  solo(): { mesh: THREE.InstancedMesh; set(bones: Float32Array, dye: Float32Array): void; dispose(): void } {
    const src = this.steps.pilot[0].mesh, g = new THREE.BufferGeometry(); for (const k of Object.keys(src.geometry.attributes)) if (k !== 'aRow') g.setAttribute(k, src.geometry.attributes[k]); g.setIndex(src.geometry.index); g.setAttribute('aRow', new THREE.InstancedBufferAttribute(new Float32Array([CAP - 1]), 1)); const mesh = new THREE.InstancedMesh(g, src.material, 1); mesh.setMatrixAt(0, new THREE.Matrix4()); mesh.frustumCulled = false;
    return { mesh, set: (bones, dye) => { const at = (CAP - 1) * WIDE * 4; this.rows.set(bones, at); this.rows.set(dye, at + BONE_COUNT * 12); this.rows[at + BONE_COUNT * 12 + 28] = this.rows[at + BONE_COUNT * 12 + 29] = 0.9; this.bones.needsUpdate = true; }, dispose: () => { mesh.dispose(); g.dispose(); } };
  }

  /** The bay where a car is served, if its crew is out. */
  of(c: Car): Bay | undefined { return this.bays.find((b) => b.car === c); }
  private open(c: Car, tr: Track, t: number): Bay { const crew = new Crew(tr.def.pit > 0 ? 1 : -1, c.team * 3 + 2), s = tr.box(c.team); return { crew, car: c, t, out: false, frame: this.stand(tr, s, new THREE.Matrix4()), tint: wearOf(c.team), tyre: c.tyre, lost: -1, fix: 0, z: -99, far: 0 }; }
  private stand(tr: Track, s: number, out: THREE.Matrix4): THREE.Matrix4 { const p = tr.point(s, tr.pitD + 3.1 * Math.sign(tr.pitD)); return out.makeRotationFromEuler(new THREE.Euler(-Math.atan(tr.slope(s)), tr.heading(s), 0, 'YXZ')).setPosition(p.x, p.y, p.z); }

  /** Who comes in, who stands, who is gone. */
  private roster(dt: number, s: Session, eye: THREE.Vector3): void {
    const tr = s.track; for (const c of s.cars) { if (c.mode !== 'pit' || c.gone || this.of(c)) continue; const ds = tr.diff(0, c.s), to = tr.box(c.team) - ds; if (c.pitT > 90 || to < -1) continue; const t = c.pitT > 0 ? c.pitT : -arrival(to, c.v); if (t < COME) continue; if (this.bays.length >= 2) { const p = tr.point(tr.box(c.team), tr.pitD), far = Math.hypot(p.x - eye.x, p.z - eye.z), i = this.bays.findIndex((b) => !b.car.human && (c.human || b.far > far + 25)); if (i < 0) continue; this.shut(i); } this.bays.push(this.open(c, tr, t)); }
    for (let i = this.bays.length - 1; i >= 0; i--) {
      const b = this.bays[i], c = b.car, e = b.frame.elements, in_ = c.mode === 'pit' && !b.out; b.far = Math.hypot(e[12] - eye.x, e[14] - eye.z); const dx = c.x - e[12], dz = c.z - e[14]; b.z = dx * e[8] + dz * e[10];
      if (in_ && c.pitT === 0) { const t = -arrival(Math.max(0, -b.z), c.v); b.t = Math.max(b.t, Math.min(-0.001, b.t + dt * 1.6, Math.max(t, b.t + dt * 0.6))); b.tyre = c.tyre; b.lost = c.parts.lost; b.crew.gone = halves(c.parts); b.fix = c.damage > 0 ? repair(c.parts) : 0; }
      else if (in_ && c.pitT < 90) { b.t = c.pitT; b.fix = c.pitFix; if (b.t < 0.05 && Math.abs(b.z) < 1.5) b.frame.setPosition(c.x, c.y, c.z); }
      else { if (!b.out) { b.out = true; b.t = Math.max(b.t, stopTime(b.fix)); } b.t += dt; if (b.t > stopTime(b.fix) - GO + LEAVE) this.shut(i); }
    }
  }
  private shut(i: number): void { this.bays.splice(i, 1); }

  update(dt: number, s: Session, cars: CarViews, eye: THREE.Vector3, zoom: number): void {
    this.now += dt; this.roster(dt, s, eye); for (const k of Object.values(this.steps)) for (const q of k) q.n = 0; for (const l of Object.values(this.lots)) l.n = 0; let row = 0; cars.work.clear(); cars.carried.length = 0; cars.spare.length = 0;
    this.bays.forEach((b, i) => {
      const c = b.crew, rest = b.t, was = c.t; c.update(rest, b.z, b.fix, this.now); if (b.car.human && rest > 0) for (const [at, q] of CUES) if (was < at && c.t >= at) this.cues.push(q); const near = b.far * zoom < 170, st = c.car; if (rest >= 0 && !b.out) cars.work.set(b.car.id, { ...st, sound: c.t >= FITTED });
      if (near) {
        for (const p of c.people) { if (!p.shown || row >= CAP - 4) continue; this.figure('mech', row++, p.rig, b.frame, b.tint, p.grip, eye, zoom); }
        const put = (l: Lot, t: Thing, turn?: THREE.Matrix4): void => { if (!t.on || l.n >= l.m.instanceMatrix.count) return; this.basis(t, M); if (turn) M.multiply(turn); M.premultiply(b.frame).toArray(l.m.instanceMatrix.array, l.n++ * 16); }, L = this.lots;
        for (const t of c.guns) put(L.gun, t); for (const j of c.jacks) { put(L.base, j); put(L.arm, j, N.makeRotationX(j.arm)); } put(L.nozzle, c.nozzle); put(L.bottle, c.bottle); put(L.pole, c.sign); put(c.sign.go > 0.5 ? L.go : L.stop, c.sign); if (rest >= 0) for (const h of c.hubs) put(L.hub, h);
      }
      this.pipe(this.hoses[i], near && b.far < 90 ? c.hose : [], b.frame);
      c.wings.forEach((w, i) => { if (w.on) cars.spare.push({ car: b.car.id, side: i ? -1 : 1, m: this.basis(w, new THREE.Matrix4()).multiply(N.makeTranslation(i ? WING_AT[0] : -WING_AT[0], -WING_AT[1], -WING_AT[2])).premultiply(b.frame) }); });
      for (const w of [...c.old, ...c.fresh]) { if (!w.on || (!w.fresh && w.corner === b.lost)) continue; const left = w.corner % 2 === 0; P.set(w.ahead[0], w.ahead[1], w.ahead[2]); X.copy(P).multiplyScalar(left ? 1 : -1); Y.set(0, 1, 0).addScaledVector(X, -X.y).normalize(); Z.crossVectors(X, Y); const m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(...w.at).premultiply(b.frame); if (!left) m.multiply(N.makeRotationY(Math.PI)); m.multiply(N.makeRotationX(w.spin)); cars.carried.push({ m, rear: w.corner > 1, tyre: w.fresh ? b.car.pitTyre : b.tyre, near: b.far * zoom < 14 }); }
    });
    for (let i = this.bays.length; i < 2; i++) this.hoses[i].m.visible = false;
    for (const x of this.extras) if (row < CAP - 1) this.figure('pilot', row++, x.rig, x.at, x.tint, x.grip, eye, zoom);
    for (const k of Object.values(this.steps)) for (const q of k) { q.mesh.count = q.n; q.mesh.visible = q.n > 0; if (q.n) { q.mesh.instanceMatrix.needsUpdate = true; q.row.needsUpdate = true; } } for (const l of Object.values(this.lots)) { l.m.count = l.n; l.m.visible = l.n > 0; if (l.n) l.m.instanceMatrix.needsUpdate = true; } if (row) this.bones.needsUpdate = true;
  }
  private basis(t: Thing, out: THREE.Matrix4): THREE.Matrix4 { Z.set(...t.ahead); Y.set(...t.up); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X); return out.makeBasis(X, Y, Z).setPosition(...t.at); }
  private figure(name: 'mech' | 'pilot', row: number, rig: Rig, frame: THREE.Matrix4, dye: Float32Array, grip: [number, number], eye: THREE.Vector3, zoom: number): void {
    const at = row * WIDE * 4, R = this.rows; R.set(rig.bones, at); R.set(dye, at + BONE_COUNT * 12); R[at + BONE_COUNT * 12 + 28] = grip[0]; R[at + BONE_COUNT * 12 + 29] = grip[1]; P.set(...rig.P[2]).applyMatrix4(frame); const d = P.distanceTo(eye) * zoom, s = this.steps[name][d < (this.low ? 2.4 : 8) ? 0 : d < (this.low ? 16 : 34) ? 1 : 2]; if (s.n >= s.mesh.instanceMatrix.count) return; frame.toArray(s.mesh.instanceMatrix.array, s.n * 16); s.row.setX(s.n++, row);
  }
  /** A tube through some points. */
  private pipe(h: CrewView['hoses'][number], pts: V3[], frame: THREE.Matrix4): void {
    h.m.visible = pts.length > 3; if (!h.m.visible) return; h.m.matrixAutoUpdate = false; h.m.matrix.copy(frame); h.m.matrixWorldNeedsUpdate = true; const v = pts.map((p) => new THREE.Vector3(...p)), c = new THREE.CatmullRomCurve3(v, false, 'centripetal'), p = h.p.array as Float32Array, n = h.n.array as Float32Array; Y.set(0, 1, 0);
    for (let i = 0; i <= SEG; i++) { const u = i / SEG, q = c.getPoint(u, P); c.getTangent(u, Z); X.crossVectors(Y, Z); if (X.lengthSq() < 1e-4) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X); for (let j = 0; j < RING; j++) { const a = (j / RING) * Math.PI * 2, co = Math.cos(a), si = Math.sin(a), k = (i * RING + j) * 3; for (const [o, x, y] of [[0, X.x, Y.x], [1, X.y, Y.y], [2, X.z, Y.z]] as const) { const m = x * co + y * si; n[k + o] = m; p[k + o] = (o === 0 ? q.x : o === 1 ? q.y : q.z) + m * 0.033; } } } h.p.needsUpdate = true; h.n.needsUpdate = true;
  }
  /** Who does not throw shadows in the plainer picture. */
  economy(shadows: boolean): void { for (const m of this.all) m.castShadow = shadows && !this.low; for (const k of Object.values(this.steps)) { k[0].mesh.castShadow = k[1].mesh.castShadow = shadows; k[2].mesh.castShadow = false; } }
}
const SEG = 44, RING = 8;
/** Seconds until a car stands `to` metres ahead, braking late at 9 m/s². */
function arrival(to: number, v: number): number { const b = (v * v) / 18; return to > b ? (to - b) / Math.max(4, v) + v / 9 : Math.sqrt(Math.max(0, (2 * to) / 9)); }
