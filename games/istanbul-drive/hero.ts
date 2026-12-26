// Istanbul Drive: the player's own figure on screen, at the wheel and on foot: Deniz or Ada, finer than the people in the street,
// with hands that close round what they hold. One mesh a step of detail, bent by its bones in the vertex shader.
import type Phaser from 'phaser';
import { asset } from '@core';
import { THREE, hasModel, loadModel, model } from '@core/three';
import { bending, cloth, CLOTH, limbs, ROOMS } from './folkview';
import { JOINTS } from './fingers';
import { BONE_COUNT, type Walker } from './gait';
import type { HeroId } from './heroes';
import { tame } from './stuff';

const DIR = 'ayvago/istanbul-drive/', ALL = BONE_COUNT + 2 * JOINTS, WIDE = ALL * 3 + 9;
export const HERO_IDS: HeroId[] = ['deniz', 'ada'];
export const heroKey = (id: HeroId): string => 'ist-hero-' + id;
/** Everything of a hero is there to be shown. */
export const hasHero = (game: Phaser.Game, id: HeroId): boolean => hasModel(heroKey(id)) && game.textures.exists(heroKey(id) + '-c') && game.textures.exists(heroKey(id) + '-n');
export function loadHero(load: Phaser.Loader.LoaderPlugin, id: HeroId): void { if (hasModel(heroKey(id))) return; loadModel(load, heroKey(id), asset(`${DIR}hero-${id}.glb`)); load.image(heroKey(id) + '-c', asset(`${DIR}hero-${id}.webp`)); load.image(heroKey(id) + '-n', asset(`${DIR}hero-${id}-n.webp`)); }
/** Skin, hair, top, legs, as it is, shoes, bag. */
const WEAR: Record<HeroId, number[]> = { deniz: [0xdfb190, 0x3b281b, 0x2c4438, 0x2b3a54, 0xffffff, 0xe4e2dc, 0x3a2516], ada: [0xe6ba9a, 0x4c2f1d, 0xb08d5c, 0x1f2430, 0xffffff, 0x35200f, 0x5a2320] };

/** Leather gloves: what they are called, the dye, the thread. The game's picture of them is grey (tools/istanbul-drive/body/gloves.py). */
export const GLOVES = [{ id: 'bare', dye: 0, thread: 0 }, { id: 'black', dye: 0x1d1b1a, thread: 0x5c5751 }, { id: 'tan', dye: 0x7c4a28, thread: 0xd8bd92 }, { id: 'wine', dye: 0x541a1f, thread: 0xb88a78 }] as const;
const GLOVE = 'ist-gloves';
export const hasGloves = (game: Phaser.Game): boolean => hasModel(GLOVE) && game.textures.exists(GLOVE + '-c') && game.textures.exists(GLOVE + '-n');
export function loadGloves(load: Phaser.Loader.LoaderPlugin): void { if (hasModel(GLOVE)) return; loadModel(load, GLOVE, asset(`${DIR}gloves.glb`)); load.image(GLOVE + '-c', asset(`${DIR}gloves.webp`)); load.image(GLOVE + '-n', asset(`${DIR}gloves-n.webp`)); }
/** The left glove and its mirror image. */
function pair(o: THREE.Mesh): THREE.BufferGeometry {
  const g = limbs(o), n = g.attributes.position.count, r = new THREE.BufferGeometry(), at = g.index!, I = new Uint32Array(at.count * 2); for (const k of ['position', 'normal', 'uv', 'skinIndex', 'skinWeight'] as const) { const a = g.attributes[k], s = a.itemSize, out = new Float32Array(n * 2 * s), get = [(i: number) => a.getX(i), (i: number) => a.getY(i), (i: number) => a.getZ(i), (i: number) => a.getW(i)]; for (let i = 0; i < n; i++) for (let q = 0; q < s; q++) { let v = get[q](i); out[i * s + q] = v; if (k === 'skinIndex') { v = Math.round(v); out[i * s + q] = v; v = v >= BONE_COUNT ? v + JOINTS : v === 11 || v === 9 || v === 7 || v === 5 ? v + 1 : v; } else if (!q && (k === 'position' || k === 'normal')) v = -v; out[(n + i) * s + q] = v; } r.setAttribute(k, new THREE.BufferAttribute(out, s)); }
  for (let i = 0; i < at.count; i += 3) { I.set([at.getX(i), at.getX(i + 1), at.getX(i + 2)], i); I.set([n + at.getX(i), n + at.getX(i + 2), n + at.getX(i + 1)], at.count + i); } r.setIndex(new THREE.BufferAttribute(I, 1)); r.setAttribute('aKind', new THREE.BufferAttribute(new Uint8Array(n * 2), 1)); g.dispose(); return r;
}

export class HeroView {
  readonly root = new THREE.Group(); private steps: THREE.Mesh[]; private row: Float32Array<ArrayBuffer>; private bones: THREE.DataTexture; private u; private maps: THREE.Texture[]; private shade: THREE.MeshDepthMaterial; private pair: THREE.Mesh | null = null; /** Which gloves it wears. */ gloves = 0;
  constructor(readonly id: HeroId, game: Phaser.Game) {
    this.row = new Float32Array(WIDE * 4); this.bones = new THREE.DataTexture(this.row, WIDE, 1, THREE.RGBAFormat, THREE.FloatType); const c = new THREE.Color(); WEAR[id].forEach((hex, k) => { c.set(hex); this.row.set([c.r, c.g, c.b, 1], (ALL * 3 + k) * 4); }); const u = (this.u = { uBones: { value: this.bones }, uHide: { value: 0 }, uRoom: { value: 0 }, uGlove: { value: 0 } }), PARS = `${bending('0')}\nuniform float uHide, uGlove;`, HAND = 'float hand_ = 0.; if (uGlove > 0.) { for (int i = 0; i < 4; i++) { float j = skinIndex[i]; if (j > 22.5 || (j > 10.5 && j < 12.5)) hand_ += skinWeight[i]; } hand_ = aKind < .5 ? smoothstep(.55, .9, hand_) : 0.; }';
    this.maps = [cloth(game, heroKey(id) + '-c'), cloth(game, heroKey(id) + '-n')]; for (const m of this.maps) m.anisotropy = 8;
    const mat = tame(new THREE.MeshStandardMaterial({ map: this.maps[0], normalMap: this.maps[1], roughness: 1 }), { key: 'hero', uniforms: u, vertex: (s) => s.replace('#include <common>', `#include <common>\n${PARS}\nvarying vec3 vC; varying float vHead;`).replace('#include <beginnormal_vertex>', `vec3 objectNormal = normal, bent = position; ${HAND} if (uGlove < 1.5) bent -= normal * .0029 * hand_; body(bent, objectNormal); float head_ = 0.; for (int i = 0; i < 4; i++) { float j = skinIndex[i]; if (j > 2.5 && j < 4.5) head_ += skinWeight[i]; }`).replace('#include <begin_vertex>', `vec3 transformed = bent; { int k = int(aKind + .5); vC = k == 4 ? vec3(1.) : bone(${ALL * 3} + k).rgb; if (uGlove > 1.5) vC = mix(vC, bone(${ALL * 3 + 7}).rgb * 1.1, step(.5, hand_)); }`).replace('#include <project_vertex>', '#include <project_vertex>\nvHead = uHide * head_;'),
      fragment: (s) => CLOTH(s).replace('varying vec3 vC;', 'varying vec3 vC; varying float vHead; uniform float uRoom;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vHead > .35) discard;').replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${ROOMS('uRoom')} reflectedLight.indirectDiffuse *= 1. + min(uRoom, 0.); reflectedLight.indirectSpecular *= 1. + min(uRoom, 0.);`) });
    const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); shade.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PARS}`).replace('#include <begin_vertex>', `vec3 transformed = position, nn_ = vec3(0., 1., 0.); body(transformed, nn_);`); }; shade.customProgramCacheKey = () => 'ist-hero-shade'; this.shade = shade;
    const kit = model(heroKey(id), { shadows: false }); this.steps = ['', '-mid', '-far'].map((step) => { const m = new THREE.Mesh(limbs(kit.getObjectByName(id + step) as THREE.Mesh), mat); m.customDepthMaterial = shade; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.visible = false; this.root.add(m); return m; });
  }
  /** Puts gloves on it, or takes them off. */
  glove(game: Phaser.Game, k: number): void {
    if (k && !hasGloves(game)) return; this.gloves = k; if (!k) { if (this.pair) this.pair.visible = false; return; } const c = new THREE.Color(); [GLOVES[k].dye, GLOVES[k].thread].forEach((hex, i) => { c.set(hex); this.row.set([c.r, c.g, c.b, 1], (ALL * 3 + 7 + i) * 4); }); this.bones.needsUpdate = true; if (this.pair) return;
    const maps = [cloth(game, GLOVE + '-c'), cloth(game, GLOVE + '-n')]; for (const m of maps) m.anisotropy = 8; this.maps.push(...maps); const PARS = bending('0');
    const mat = tame(new THREE.MeshStandardMaterial({ map: maps[0], normalMap: maps[1], roughness: 1, side: THREE.DoubleSide }), { key: 'gloves', uniforms: this.u, vertex: (s) => s.replace('#include <common>', `#include <common>\n${PARS}\nvarying vec3 vC, vThread;`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal, bent = position; body(bent, objectNormal);').replace('#include <begin_vertex>', `vec3 transformed = bent; vC = bone(${ALL * 3 + 7}).rgb; vThread = bone(${ALL * 3 + 8}).rgb;`),
      fragment: (s) => CLOTH(s).replace('varying vec3 vC;', 'varying vec3 vC, vThread; uniform float uRoom;').replace('vec4 dyed = texture2D(map, vMapUv); if (dyed.a < .42) discard; vec3 dye = dyed.rgb; diffuseColor.rgb = min(dye * dye * 2. * vC, vec3(.92));', 'float dye = texture2D(map, vMapUv).g; if (dye < .06) discard; diffuseColor.rgb = mix(min(dye * dye * 8. * vC, vec3(.92)), vThread, smoothstep(.64, .74, dye));').replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${ROOMS('uRoom')} reflectedLight.indirectDiffuse *= 1. + min(uRoom, 0.); reflectedLight.indirectSpecular *= 1. + min(uRoom, 0.);`) });
    this.pair = new THREE.Mesh(pair(model(GLOVE, { shadows: false }).getObjectByName(this.id) as THREE.Mesh), mat); this.pair.customDepthMaterial = this.shade; this.pair.frustumCulled = false; this.pair.castShadow = false; this.pair.receiveShadow = true; this.pair.visible = false; this.root.add(this.pair);
  }
  /** Shows the figure as its bones stand. far: metres to the camera; head: false from its own eyes; room: 0 out of doors, 1 in a lamplit room, less than 0 under a car's roof. */
  show(w: Walker, far: number, head: boolean, room: number): void { this.row.set(w.bones); if (w.digits) this.row.set(w.digits, BONE_COUNT * 12); this.bones.needsUpdate = true; this.u.uHide.value = head ? 0 : 1; this.u.uRoom.value = room; const k = far < 4.5 ? 0 : far < 14 ? 1 : 2; this.steps.forEach((m, i) => (m.visible = i === k)); this.u.uGlove.value = !this.gloves ? 0 : k ? 2 : 1; if (this.pair) this.pair.visible = !!this.gloves && !k; }
  free(): void { this.root.removeFromParent(); this.bones.dispose(); for (const m of this.maps) m.dispose(); for (const m of this.steps) m.geometry.dispose(); (this.steps[0].material as THREE.Material).dispose(); this.shade.dispose(); if (this.pair) { this.pair.geometry.dispose(); (this.pair.material as THREE.Material).dispose(); } }
}
