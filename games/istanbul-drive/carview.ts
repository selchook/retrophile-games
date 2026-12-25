// Istanbul Drive: a car on screen. Lacquer, glass, lamps, wheels that turn and lean on their springs, clocks that move,
// and sheet metal that keeps the shape of what it ran into.
import type Phaser from 'phaser';
import { asset } from '@core';
import { THREE, hasModel, loadModel, model } from '@core/three';
import { CARS, type CarId } from './cars';
import type { Car } from './drive';
import { tame } from './stuff';

const DIR = 'ayvago/istanbul-drive/';
export const carKey = (id: CarId): string => 'ist-car-' + id;
export function loadCar(load: Phaser.Loader.LoaderPlugin, id: CarId): void { if (!hasModel(carKey(id))) loadModel(load, carKey(id), asset(`${DIR}car-${id}.glb`)); }

/** What a car's skin mirrors besides the sky: the houses of a street that slide past, their lit windows, the road below. */
const STREET = /* glsl */ `
vec3 street(vec3 r, vec3 sky, float rough){
  float f = max(length(r.xz), .02), up = r.y / f; vec2 o = vWp.xz + r.xz / f * 14.; float y = vWp.y - uLampY + .5 + up * 14., e = .5 + rough * 14.; vec2 c = floor(o / 9.); float tall = 5. + 12. * hash2(c), L = dot(uHor, vec3(.3, .5, .2));
  vec3 day = vec3(L) * vec3(1.06, 1., .90) * (.34 + .30 * hash2(c + 5.) + .55 * step(.5, hash2(c + 9.)) * smoothstep(0., .25, uSun.y) * (1. - uWet)); float win = smoothstep(.35, .5, fract((o.x + o.y) * .42)) * smoothstep(.35, .5, fract(y * .34)) * (1. - smoothstep(.05, .3, rough)); day *= 1. - .45 * win; day += vec3(.55, .34, .15) * uNight * (win * step(.55, hash2(floor(vec2((o.x + o.y) * .42, y * .34)) + c)) + smoothstep(3.6, 2.6, y) * .5);
  vec3 col = mix(sky, day, (1. - smoothstep(tall - e, tall + e, y)) * .92); vec3 road = vec3(L) * (.36 - .12 * uWet); return mix(road * smoothstep(-.02, .5, -1. / min(up, -.05) * .06 + .10), col, smoothstep(-.07 - rough * .4, .02 + rough * .4, up)); }
`, IBL = ((c: string): string => { const o = c.replace(/(vec3 getIBLRadiance[\s\S]*?return )envMapColor\.rgb/, '$1street( reflectVec, envMapColor.rgb, roughness )'); if (o === c) throw new Error('reflection shader changed'); return STREET + o; })((THREE.ShaderChunk as Record<string, string>).envmap_physical_pars_fragment);
export const mirrors = (s: string): string => s.replace('#include <envmap_physical_pars_fragment>', IBL);

export interface Paint { color: number; /** 0 solid, 1 metallic. */ flake: number; second?: number }
/** What the lamps of a car do: dipped beams, brakes, indicators left and right, reverse. */
export interface Lamps { beam: number; brake: number; left: number; right: number; back: number }

/** The lacquer: a coloured coat, flakes that glitter close by, clear varnish over it. */
export function lacquer(p: Paint): THREE.MeshPhysicalMaterial {
  const c = new THREE.Color(p.color), m = new THREE.MeshPhysicalMaterial({ color: c, metalness: p.flake ? 0.55 : 0, roughness: p.flake ? 0.42 : 0.5, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 1, side: THREE.FrontSide });
  const flake = { value: p.flake }, dirt = { value: 0 }; m.userData = { flake, dirt }; return tame(m, { key: 'lacquer', uniforms: { uFlake: flake, uDirt: dirt }, vertex: (s) => s.replace('#include <common>', '#include <common>\nattribute vec3 aHurt; varying vec3 vL; varying float vAo, vHurt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position; vHurt = aHurt.x;').replace('#include <color_vertex>', 'vAo = 1.;\n#ifdef USE_COLOR\nvAo = pow(color.r, 2.2);\n#endif\n#ifdef USE_COLOR_ALPHA\nvAo = pow(color.r, 2.2);\n#endif'),
    fragment: (s) => mirrors(s).replace('#include <common>', '#include <common>\nvarying vec3 vL; varying float vAo, vHurt; uniform float uFlake, uDirt;').replace('#include <color_fragment>', `float mud = uDirt * smoothstep(.75, .1, vL.y) * (.6 + .6 * blob(vL.zy * 7.)); float scuff = vHurt * smoothstep(.35, .75, blob(vL.zy * vec2(9., 34.)) + vHurt * .45); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .16, .12), clamp(mud, 0., .8)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.30, .30, .31), scuff * .75);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .85, max(clamp(mud, 0., .9), scuff * .6));').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif (uFlake > .01) { vec3 fp = vL * 900.; float near = 1. - smoothstep(1.5, 7., length(vViewPosition)); vec3 fl = vec3(hash2(floor(fp.xy) + floor(fp.z)), hash2(floor(fp.yz) + 7. + floor(fp.x)), hash2(floor(fp.zx) + 3. + floor(fp.y))) - .5; normal = normalize(normal + fl * .10 * uFlake * near); }')
      .replace('#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal = nonPerturbedNormal;').replace('#include <lights_fragment_end>', '#include <lights_fragment_end>').replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= vAo; reflectedLight.indirectSpecular *= vAo; clearcoatSpecularIndirect *= smoothstep(.1, .8, vAo) * 1.7;').replace('#include <clearcoat_normal_fragment_maps>', '') });
}
/** Everything that is neither paint nor glass; its lamps glow by what the car does. */
export function fittings(lamps: { value: THREE.Vector4 }, back: { value: number }): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: THREE.DoubleSide }); return tame(m, { key: 'fittings', uniforms: { uLit: lamps, uBack: back }, vertex: (s) => s.replace('#include <common>', '#include <common>\nattribute vec2 uv; varying vec2 vK; varying vec3 vL;').replace('attribute vec2 uv;', '').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = vec2(uv.x, uv.y / 250.); vL = position;').replace('#include <color_vertex>', 'vColor = color;'),
    fragment: (s) => mirrors(s).replace('#include <common>', '#include <common>\nvarying vec2 vK; varying vec3 vL; uniform vec4 uLit; uniform float uBack;').replace('#include <color_fragment>', 'diffuseColor.rgb = pow(vColor.rgb, vec3(2.2));').replace('#include <roughnessmap_fragment>', 'float roughnessFactor = max(vK.y, .04);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vK.y < .3 && vK.x < 1.5 && max(diffuseColor.r, diffuseColor.g) > .07 ? .92 : 0.;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float k = floor(vK.x + .5), on = 0.; if (k > 7.5 && k < 8.5) on = .10 + uLit.x * 9.; else if (k < 9.5 && k > 8.5) on = .10 + min(uLit.x, 1.) * .9 + uLit.y * 7.; else if (k < 10.5 && k > 9.5) on = uLit.z * 7.; else if (k < 11.5 && k > 10.5) on = uLit.w * 7.; else if (k < 12.5 && k > 11.5) on = uBack * 5.; else if (k > 1.5 && k < 2.5) on = .5 + uNight * .5; totalEmissiveRadiance += diffuseColor.rgb * on; }')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.indirectSpecular *= smoothstep(0., .02, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) + (1. - vK.y) * .02);') });
}
export function pane(dark = 0.5): THREE.MeshPhysicalMaterial { const m = new THREE.MeshPhysicalMaterial({ color: 0x0c1210, roughness: 0.03, metalness: 0, transparent: true, opacity: dark, envMapIntensity: 1.25, depthWrite: false }); return tame(m, { key: 'pane', lamps: 0, fragment: (s) => mirrors(s).replace('#include <opaque_fragment>', 'float fres = pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 4.); diffuseColor.a = clamp(diffuseColor.a + fres * .7 + max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)) * .35, 0., 1.);\n#include <opaque_fragment>') }); }

export class CarView {
  readonly root = new THREE.Group(); readonly body: THREE.Group; readonly wheels: THREE.Object3D[] = []; readonly paint: THREE.MeshPhysicalMaterial; readonly lamps = { value: new THREE.Vector4() }; readonly back = { value: 0 }; private steer: THREE.Object3D; private steerQ: THREE.Quaternion; readonly cabin: THREE.Object3D; private rest: { g: THREE.BufferGeometry; p: Float32Array; hurt: THREE.BufferAttribute | null }[] = []; readonly dial: THREE.Mesh; readonly plates: THREE.Mesh[] = []; private turnWheel = 0; private glass: THREE.Mesh | null = null;
  constructor(readonly id: CarId, paint: Paint, readonly plate: THREE.Texture | null, clocks: THREE.Texture | null) {
    const s = CARS[id], m = model(carKey(id)), fit = fittings(this.lamps, this.back), glass = pane(id === 'leylak' ? 0.28 : 0.52); this.paint = lacquer(paint); const node = (n: string): THREE.Object3D => m.getObjectByName(n)!; this.body = new THREE.Group(); const skin = (o: THREE.Object3D, own: boolean): THREE.Object3D => { const k = o.scale.x; if (own) o.scale.setScalar(1); o.traverse((c) => { const q = c as THREE.Mesh; if (!q.isMesh) return; const n = (q.material as THREE.Material).name; if (own) { q.geometry = q.geometry.clone(); let hurt: THREE.BufferAttribute | null = null; const p = q.geometry.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { a[i * 3] = p.getX(i) * k; a[i * 3 + 1] = p.getY(i) * k; a[i * 3 + 2] = p.getZ(i) * k; } q.geometry.setAttribute('position', new THREE.BufferAttribute(a, 3)); if (n === 'paint') { hurt = new THREE.BufferAttribute(new Float32Array(p.count * 3), 3); q.geometry.setAttribute('aHurt', hurt); } this.rest.push({ g: q.geometry, p: a.slice(), hurt }); } q.material = n === 'paint' ? this.paint : n === 'glass' ? glass : fit; q.castShadow = n !== 'glass'; q.receiveShadow = true; if (n === 'glass') { q.renderOrder = 5; this.glass = q; } }); return o; };
    this.body.add(skin(node('body'), true)); this.cabin = skin(node('cabin'), false); this.body.add(this.cabin); this.steer = skin(node('steer'), false); this.steerQ = this.steer.quaternion.clone(); this.body.add(this.steer); this.cabin.traverse((o) => (o.castShadow = false)); this.steer.traverse((o) => (o.castShadow = false));
    const card = (n: string, t: THREE.Texture | null, glow: number): THREE.Mesh => { const o = node(n) as THREE.Mesh; o.material = glow ? new THREE.MeshBasicMaterial({ map: t, toneMapped: false }) : tame(new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 }), { key: 'card' }); o.castShadow = false; this.body.add(o); return o; }; this.dial = card('dial', clocks, 1); this.plates.push(card('plate0', plate, 0), card('plate1', plate, 0));
    this.body.position.y = -s.cg; this.root.add(this.body); const w = skin(node('wheel'), false); for (let i = 0; i < 4; i++) { const g = new THREE.Group(), t = w.clone(); if (i % 2) t.rotation.y = Math.PI; g.add(t); this.wheels.push(g); this.root.add(g); }
  }
  /** Puts the car where the simulation has it. */
  pose(c: Car, dt: number): void {
    const s = c.spec, off = s.base * (0.5 - s.front); this.root.position.set(c.p[0], c.p[1], c.p[2]); this.root.quaternion.set(c.q[0], c.q[1], c.q[2], c.q[3]); this.body.position.z = off; for (let i = 0; i < 4; i++) { const w = c.wheels[i], g = this.wheels[i]; g.position.set(w.x, s.r - s.cg + (w.c - c.sag(i)), w.z); g.rotation.set(0, w.angle, 0, 'YXZ'); (g.children[0] as THREE.Object3D).rotation.x = (i % 2 ? -1 : 1) * w.turn; }
    this.turnWheel += (c.steer * (s.tone === 'old' || s.tone === 'truck' ? 16 : 13) - this.turnWheel) * Math.min(1, dt * 20); this.steer.quaternion.copy(this.steerQ).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -this.turnWheel));
  }
  light(l: Lamps): void { this.lamps.value.set(l.beam, l.brake, l.left, l.right); this.back.value = l.back; }
  /** Seen from the driver's seat the glass in front stays clear. */
  inside(on: boolean): void { if (this.glass) this.glass.visible = !on; }
  /** Pushes the metal in where the car was hit: a place on the body (from the centre of mass), how deep, how wide. */
  dent(x: number, y: number, z: number, deep: number, wide: number): void {
    const s = CARS[this.id], oz = s.base * (0.5 - s.front), bx = x, by = y + s.cg, bz = z - oz; for (const r of this.rest) { const p = r.g.attributes.position as THREE.BufferAttribute, a = p.array as Float32Array; for (let i = 0; i < p.count; i++) { const dx = r.p[i * 3] - bx, dy = r.p[i * 3 + 1] - by, dz = r.p[i * 3 + 2] - bz, d = Math.hypot(dx, dy * 0.8, dz) / wide; if (d >= 1) continue; const k = (1 - d * d) ** 2, n = Math.sin(r.p[i * 3] * 31 + r.p[i * 3 + 1] * 17) * Math.cos(r.p[i * 3 + 2] * 27 + r.p[i * 3 + 1] * 9), q = deep * k * (0.8 + 0.45 * n), l = Math.hypot(bx, bz) || 1, move = Math.max(0, Math.min(q, 0.42 - Math.hypot(a[i * 3] - r.p[i * 3], a[i * 3 + 2] - r.p[i * 3 + 2]))); a[i * 3] -= (bx / l) * move; a[i * 3 + 1] += move * 0.18 * n; a[i * 3 + 2] -= (bz / l) * move; if (r.hurt) r.hurt.setX(i, Math.min(1, r.hurt.getX(i) + k * Math.min(1, deep * 5))); } p.needsUpdate = true; if (r.hurt) r.hurt.needsUpdate = true; r.g.computeBoundingSphere(); this.creases(r.g, bx, by, bz, wide); }
  }
  /** New normals where the metal moved, corner by corner. */
  private creases(g: THREE.BufferGeometry, x: number, y: number, z: number, wide: number): void {
    const p = g.attributes.position, n = g.attributes.normal as THREE.BufferAttribute, ix = g.index!, sum = new Map<number, [number, number, number]>(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (Math.hypot(p.getX(a) - x, p.getY(a) - y, p.getZ(a) - z) > wide * 1.2) continue; A.fromBufferAttribute(p, a); B.fromBufferAttribute(p, b).sub(A); C.fromBufferAttribute(p, c).sub(A); B.cross(C); for (const v of [a, b, c]) { const s = sum.get(v); if (s) { s[0] += B.x; s[1] += B.y; s[2] += B.z; } else sum.set(v, [B.x, B.y, B.z]); } }
    for (const [v, s] of sum) { A.set(s[0], s[1], s[2]).normalize(); if (A.lengthSq() > 0.5) n.setXYZ(v, A.x, A.y, A.z); } n.needsUpdate = true;
  }
  /** Takes the car out of the world. */
  free(): void { this.root.removeFromParent(); for (const r of this.rest) r.g.dispose(); const done = new Set<THREE.Material>(); this.root.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | undefined; if (m && !done.has(m)) { done.add(m); m.dispose(); } }); this.plate?.dispose(); }
  mend(): void { for (const r of this.rest) { (r.g.attributes.position.array as Float32Array).set(r.p); r.g.attributes.position.needsUpdate = true; if (r.hurt) { (r.hurt.array as Float32Array).fill(0); r.hurt.needsUpdate = true; } } }
}
