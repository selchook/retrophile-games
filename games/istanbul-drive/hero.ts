// Istanbul Drive: the player's own figure on screen, at the wheel and on foot: Deniz or Ada, finer than the people in the street,
// with hands that close round what they hold. One mesh a step of detail, bent by its bones in the vertex shader.
import type Phaser from 'phaser';
import { asset } from '@core';
import { THREE, hasModel, loadModel, model } from '@core/three';
import { bending, cloth, CLOTH, limbs, ROOMS } from './folkview';
import { BONE_COUNT, type Walker } from './gait';
import type { HeroId } from './heroes';
import { tame } from './stuff';

const DIR = 'ayvago/istanbul-drive/', WIDE = BONE_COUNT * 3 + 7;
export const HERO_IDS: HeroId[] = ['deniz', 'ada'];
export const heroKey = (id: HeroId): string => 'ist-hero-' + id;
/** Everything of a hero is there to be shown. */
export const hasHero = (game: Phaser.Game, id: HeroId): boolean => hasModel(heroKey(id)) && game.textures.exists(heroKey(id) + '-c') && game.textures.exists(heroKey(id) + '-n');
export function loadHero(load: Phaser.Loader.LoaderPlugin, id: HeroId): void { if (hasModel(heroKey(id))) return; loadModel(load, heroKey(id), asset(`${DIR}hero-${id}.glb`)); load.image(heroKey(id) + '-c', asset(`${DIR}hero-${id}.webp`)); load.image(heroKey(id) + '-n', asset(`${DIR}hero-${id}-n.webp`)); }
/** Skin, hair, top, legs, as it is, shoes, bag. */
const WEAR: Record<HeroId, number[]> = { deniz: [0xdfb190, 0x17100b, 0x2c4438, 0x2b3a54, 0xffffff, 0xe4e2dc, 0x3a2516], ada: [0xe6ba9a, 0x2c1a10, 0xb08d5c, 0x1f2430, 0xffffff, 0x35200f, 0x5a2320] };

export class HeroView {
  readonly root = new THREE.Group(); private steps: THREE.Mesh[]; private row: Float32Array<ArrayBuffer>; private bones: THREE.DataTexture; private u; private maps: THREE.Texture[];
  constructor(readonly id: HeroId, game: Phaser.Game) {
    this.row = new Float32Array(WIDE * 4); this.bones = new THREE.DataTexture(this.row, WIDE, 1, THREE.RGBAFormat, THREE.FloatType); const c = new THREE.Color(); WEAR[id].forEach((hex, k) => { c.set(hex); this.row.set([c.r, c.g, c.b, 1], (BONE_COUNT * 3 + k) * 4); }); const u = (this.u = { uBones: { value: this.bones }, uFists: { value: new THREE.Vector2() }, uHide: { value: 0 }, uRoom: { value: 0 } }), PARS = `${bending('0')}\nattribute vec3 aFist; uniform vec2 uFists; uniform float uHide;`, FIST = 'position + aFist * (position.x > 0. ? uFists.x : uFists.y)';
    this.maps = [cloth(game, heroKey(id) + '-c'), cloth(game, heroKey(id) + '-n')]; for (const m of this.maps) m.anisotropy = 8;
    const mat = tame(new THREE.MeshStandardMaterial({ map: this.maps[0], normalMap: this.maps[1], roughness: 1 }), { key: 'hero', uniforms: u, vertex: (s) => s.replace('#include <common>', `#include <common>\n${PARS}\nvarying vec3 vC; varying float vHead;`).replace('#include <beginnormal_vertex>', `vec3 objectNormal = normal, bent = ${FIST}; body(bent, objectNormal); float head_ = 0.; for (int i = 0; i < 4; i++) { float j = skinIndex[i]; if (j > 2.5 && j < 4.5) head_ += skinWeight[i]; }`).replace('#include <begin_vertex>', `vec3 transformed = bent; { int k = int(aKind + .5); vC = k == 4 ? vec3(1.) : bone(${BONE_COUNT * 3} + k).rgb; }`).replace('#include <project_vertex>', '#include <project_vertex>\nvHead = uHide * head_;'),
      fragment: (s) => CLOTH(s).replace('varying vec3 vC;', 'varying vec3 vC; varying float vHead; uniform float uRoom;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vHead > .35) discard;').replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${ROOMS('uRoom')} reflectedLight.indirectDiffuse *= 1. + min(uRoom, 0.); reflectedLight.indirectSpecular *= 1. + min(uRoom, 0.);`) });
    const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); shade.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PARS}`).replace('#include <begin_vertex>', `vec3 transformed = ${FIST}, nn_ = vec3(0., 1., 0.); body(transformed, nn_);`); }; shade.customProgramCacheKey = () => 'ist-hero-shade';
    const kit = model(heroKey(id), { shadows: false }); this.steps = ['', '-mid', '-far'].map((step) => { const m = new THREE.Mesh(limbs(kit.getObjectByName(id + step) as THREE.Mesh), mat); m.customDepthMaterial = shade; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.visible = false; this.root.add(m); return m; });
  }
  /** Shows the figure as its bones stand. far: metres to the camera; head: false from its own eyes; room: 0 out of doors, 1 in a lamplit room, less than 0 under a car's roof. */
  show(w: Walker, far: number, head: boolean, room: number): void { this.row.set(w.bones); this.bones.needsUpdate = true; this.u.uFists.value.set(w.fists[0], w.fists[1]); this.u.uHide.value = head ? 0 : 1; this.u.uRoom.value = room; const k = far < 4.5 ? 0 : far < 14 ? 1 : 2; this.steps.forEach((m, i) => (m.visible = i === k)); }
  free(): void { this.root.removeFromParent(); this.bones.dispose(); for (const m of this.maps) m.dispose(); for (const m of this.steps) m.geometry.dispose(); (this.steps[0].material as THREE.Material).dispose(); this.steps[0].customDepthMaterial?.dispose(); }
}
