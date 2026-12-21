// Skate Street: the 3D kit. Loads the Kenney Mini Skate 2.0 pieces (the street's obstacles, the
// boards, the scooter, the parked car and the skater clips), the city kits for the street sides,
// trees, lamps and the Mini Characters for the player and the people on the street. `Pieces` hands
// out copies standing on the ground, centred and at street scale (K); a district that wants the
// kit's other palette gets copies whose materials read variation-a.png (per world, freed with it).
import Phaser from 'phaser';
import { THREE, model, loadKenney3d, loadMiniCharacter, loadCharacter3d, miniKey } from '@core/three';
import { kenney } from '@core';
import { K } from './defs';

const SKATE = [
  'rail-low', 'rail-low-end', 'rail-high', 'obstacle-box-grind', 'obstacle-box', 'bench', 'benches', 'pallet', 'fence', 'steps', 'ramp',
  'half-pipe-low', 'structure-wood-platform', 'structure-wood', 'vehicle', 'skateboard', 'scooter', 'plank',
] as const;
export type SkatePiece = typeof SKATE[number];

const CITY: Record<string, [string, string]> = {
  'com-a': ['city-kit-commercial', 'building-a'], 'com-c': ['city-kit-commercial', 'building-c'], 'com-e': ['city-kit-commercial', 'building-e'],
  'com-g': ['city-kit-commercial', 'building-g'], 'com-h': ['city-kit-commercial', 'building-h'], 'com-k': ['city-kit-commercial', 'building-k'],
  'com-sky': ['city-kit-commercial', 'building-skyscraper-a'], 'parasol': ['city-kit-commercial', 'detail-parasol-a'],
  'sub-a': ['city-kit-suburban', 'building-type-a'], 'sub-b': ['city-kit-suburban', 'building-type-b'], 'sub-d': ['city-kit-suburban', 'building-type-d'],
  'sub-f': ['city-kit-suburban', 'building-type-f'], 'sub-tree': ['city-kit-suburban', 'tree-large'], 'planter': ['city-kit-suburban', 'planter'],
  'ind-a': ['city-kit-industrial', 'building-a'], 'ind-g': ['city-kit-industrial', 'building-g'], 'ind-h': ['city-kit-industrial', 'building-h'],
  'ind-s': ['city-kit-industrial', 'building-s'], 'chimney': ['city-kit-industrial', 'chimney-medium'], 'tank': ['city-kit-industrial', 'detail-tank'],
  'lamp': ['city-kit-roads', 'light-curved'], 'cone': ['city-kit-roads', 'construction-cone'],
  'tree': ['nature-kit', 'tree_default'], 'tree-cone': ['nature-kit', 'tree_cone'], 'bush': ['nature-kit', 'plant_bushlarge'], 'palm': ['nature-kit', 'tree_fat'],
};
export type CityPiece = keyof typeof CITY;

/** The skater clips (skate, skate-stand, skate-air, skate-grab): their skeleton is every Mini Character's. */
export const SKATE_CLIPS = 'ss:character-skate-boy';
/** People on the street and the other riders. */
export const PEOPLE = [
  miniKey('character-male-a'), miniKey('character-female-a'), miniKey('character-male-c'), miniKey('character-female-c'),
  miniKey('character-male-e'), miniKey('character-female-d'), 'ss:character-skate-girl', 'ss:character-skate-boy',
];

export function loadKit(load: Phaser.Loader.LoaderPlugin): void {
  for (const n of SKATE) loadKenney3d(load, 'ss:' + n, 'mini-skate-2', n);
  loadKenney3d(load, 'ss:character-skate-boy', 'mini-skate-2', 'character-skate-boy');
  loadKenney3d(load, 'ss:character-skate-girl', 'mini-skate-2', 'character-skate-girl');
  for (const [k, [kit, name]] of Object.entries(CITY)) loadKenney3d(load, 'city:' + k, kit, name);
  loadCharacter3d(load);
  for (const m of ['character-male-a', 'character-female-a', 'character-male-c', 'character-female-c', 'character-male-e', 'character-female-d']) loadMiniCharacter(load, m);
  load.image('ss-variation', kenney('mini-skate-2/models/Textures/variation-a.png'));
}

/** A model's offset that centres it on x/z and stands it on y = 0 (per key, measured once). */
const offsets = new Map<string, THREE.Vector3>();
function offsetOf(key: string, obj: THREE.Object3D): THREE.Vector3 {
  let o = offsets.get(key);
  if (!o) {
    const box = new THREE.Box3().setFromObject(obj);
    const c = box.getCenter(new THREE.Vector3());
    o = new THREE.Vector3(-c.x, -box.min.y, -c.z);
    offsets.set(key, o);
  }
  return o;
}

/** Copies of the kit's models for one world (the alternative palette's materials are this world's). */
export class Pieces {
  private alt = new Map<THREE.Material, THREE.Material>();
  private altTex: THREE.Texture | null = null;

  constructor(private scene: Phaser.Scene) {}

  /** A skate piece (or a city piece: `city:` keys), standing on y = 0, centred, at street scale. */
  get(key: string, o: { alt?: boolean; scale?: number; shadows?: boolean; center?: boolean } = {}): THREE.Group {
    const full = key.includes(':') ? key : 'ss:' + key;
    const obj = model(full, { shadows: o.shadows ?? true });
    const g = new THREE.Group();
    if (o.center !== false) obj.position.copy(offsetOf(full, obj));
    g.add(obj);
    g.scale.setScalar((o.scale ?? 1) * K);
    if (o.alt) this.recolour(obj);
    return g;
  }

  /** The kit's other palette on a copy (variation-a.png on the same UVs). */
  recolour(obj: THREE.Object3D): void {
    const tex = this.variation();
    if (!tex) return;
    obj.traverse((n) => {
      const m = n as THREE.Mesh;
      if (!m.isMesh) return;
      const src = m.material as THREE.MeshStandardMaterial;
      let a = this.alt.get(src);
      if (!a) {
        const c = src.clone();
        c.map = tex;
        this.alt.set(src, c);
        a = c;
      }
      m.material = a;
    });
  }

  private variation(): THREE.Texture | null {
    if (this.altTex) return this.altTex;
    if (!this.scene.textures.exists('ss-variation')) return null;
    const img = this.scene.textures.get('ss-variation').getSourceImage() as HTMLImageElement;
    const t = new THREE.Texture(img);
    t.flipY = false;
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.NearestFilter;
    t.needsUpdate = true;
    this.altTex = t;
    return t;
  }

  /** Frees the recoloured materials and their texture (the kits' own stay). */
  dispose(): void {
    for (const m of this.alt.values()) m.dispose();
    this.alt.clear();
    this.altTex?.dispose();
    this.altTex = null;
  }
}
