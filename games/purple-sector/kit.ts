// Purple Sector: the files the game loads (its own art, tools/purple-sector) and their three.js forms.
import { loadCrew } from './crewview';
import type Phaser from 'phaser';
import { asset } from '@core';
import { THREE, loadModel } from '@core/three';
import type { SkyId } from './circuits';
import { skyKey } from './looks';

const DIR = 'ayvago/purple-sector/';
const PICS = ['trees', 'asphalt', 'grass', 'gravel', 'crowd', 'crowd-kind', 'facade', 'windows'] as const;
export type Pic = (typeof PICS)[number];
const SKIES: (SkyId | 'storm')[] = ['fair', 'coast', 'dusk', 'night', 'alpine', 'spring', 'grey', 'autumn', 'storm'];

export function loadKit(l: Phaser.Loader.LoaderPlugin): void {
  for (const p of PICS) l.image('ps-' + p, asset(DIR + p + '.webp'));
  for (const s of SKIES) l.image(skyKey(s), asset(DIR + `sky-${s}.webp`));
  l.image('ps-ayvago', asset('ayvago/menu-logo.png')); l.image('ps-suit', asset(DIR + 'suit.webp'));
  loadModel(l, 'ps-car', asset(DIR + 'car.glb')); loadCrew(l);
}

/** A loaded picture as a three.js texture (a new one: the world that uses it frees it). */
export function tex(game: Phaser.Game, key: string, o: { repeat?: boolean; repeatX?: boolean; aniso?: number; linear?: boolean } = {}): THREE.Texture {
  const t = new THREE.Texture(game.textures.get(key).getSourceImage() as HTMLImageElement);
  t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.wrapS = o.repeat || o.repeatX ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = o.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.anisotropy = o.aniso ?? 1; t.needsUpdate = true; return t;
}
/** Textures a material reads through onBeforeCompile: the world cannot see them there, so they go when the material goes. */
export function owns(m: THREE.Material, ...ts: THREE.Texture[]): void { m.addEventListener('dispose', () => { for (const t of ts) t.dispose(); }); }
/** A canvas painted here and now as a texture. */
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, o: { repeat?: boolean; aniso?: number; flip?: boolean } = {}): THREE.CanvasTexture {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; if (o.repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; } t.anisotropy = o.aniso ?? 4; if (o.flip === false) t.flipY = false; return t;
}
