// Firefly Isle: the models. Kenney's Nature Kit 2.1 (CC0) for nearly everything on the island: cliffs,
// trees, plants, rocks, tents, bridges, canoes, crops, statues. The kit has flat colours and no
// textures, so its pieces are unpacked once into plain arrays and written straight into one geometry
// per chunk of land (terrain.ts), recoloured by region on the way.
import Phaser from 'phaser';
import { THREE, model, loadModel, hasModel, loadCharacter3d, loadMiniCharacter, miniKey, modelClips, playerCharacter3d } from '@core/three';
import { asset, kenney } from '@core';
import { REGIONS } from './defs';

/** Kit pieces the island is built of (what grows is listed in places.ts). */
const PIECES = [
  'cliff_rock', 'cliff_top_rock', 'cliff_half_rock', 'cliff_corner_rock', 'cliff_cornertop_rock', 'cliff_halfcorner_rock',
  'cliff_stone', 'cliff_top_stone', 'cliff_half_stone', 'cliff_corner_stone', 'cliff_cornertop_stone', 'cliff_halfcorner_stone',
  'tree_default', 'tree_oak', 'tree_fat', 'tree_detailed', 'tree_simple', 'tree_plateau', 'tree_palm', 'tree_palmbend', 'tree_palmtall', 'tree_palmshort',
  'tree_default_fall', 'tree_oak_fall', 'tree_fat_fall', 'tree_cone_fall', 'tree_tall_fall', 'tree_simple_fall', 'tree_plateau_fall', 'tree_thin_fall',
  'tree_pinetalla', 'tree_pinetalla_detailed', 'tree_pinetallb_detailed', 'tree_pinetallc', 'tree_pinetalld', 'tree_pinesmallb', 'tree_pinesmallc', 'tree_pinerounde', 'tree_pineroundd',
  'tree_default_dark', 'tree_oak_dark', 'tree_fat_darkh', 'tree_simple_dark', 'tree_tall_dark', 'tree_plateau_dark',
  'cactus_tall', 'cactus_short', 'flower_reda', 'flower_yellowa', 'flower_purplea', 'plant_bush', 'plant_bushsmall', 'plant_bushtriangle', 'plant_flatshort', 'plant_flattall', 'grass_leafs',
  'mushroom_red', 'mushroom_tan', 'mushroom_redtall', 'mushroom_tantall', 'lily_large', 'lily_small',
  'rock_largea', 'rock_largeb', 'rock_larged', 'rock_smalla', 'rock_smallb', 'rock_smallc', 'rock_smalld', 'rock_talla', 'rock_tallb', 'rock_tallc', 'rock_tallh', 'rock_talli',
  'stone_largea', 'stone_largeb', 'stone_larged', 'stone_largef', 'stone_smallb', 'stone_smalld', 'stone_talla', 'stone_tallc', 'stone_tallf', 'stone_tallh',
  'stump_round', 'stump_old', 'stump_oldtall', 'stump_square', 'log', 'log_large', 'log_stack',
  'tent_detailedopen', 'tent_smallopen', 'campfire_stones', 'campfire_logs', 'bed_floor', 'sign', 'pot_large', 'pot_small', 'bridge_center_wood', 'bridge_side_wood',
  'statue_ring', 'statue_obelisk', 'statue_columndamaged', 'path_stonecircle', 'fence_simple', 'fence_gate', 'crops_cornstaged', 'crops_wheatstageb', 'crops_leafsstageb', 'crop_pumpkin', 'crop_carrot', 'crop_melon', 'crops_dirtrow',
  'canoe', 'canoe_paddle',
];
/** The animals and how tall each stands (metres). */
export const ANIMALS: Record<string, { file: string; tall: number }> = {
  cow: { file: 'animated-animals/cow', tall: 1.75 }, donkey: { file: 'animated-animals/donkey', tall: 1.7 }, fox: { file: 'animated-animals/fox', tall: 0.95 }, deer: { file: 'animated-animals/deer', tall: 1.85 },
  alpaca: { file: 'animated-animals/alpaca', tall: 1.8 }, dog: { file: 'animated-animals/shiba', tall: 0.9 }, horse: { file: 'animated-animals/horse', tall: 2.15 }, 'horse-white': { file: 'animated-animals/horse-white', tall: 2.15 },
  sheep: { file: 'farm-animals/sheep', tall: 1.25 },
};
const CAMPERS = ['male-f', 'female-c', 'male-a', 'female-b', 'female-e', 'male-b', 'female-f'];
/** Who stands in for a camper with the player's own face. */
const STAND_INS: Record<string, string> = { 'male-f': 'male-e', 'female-f': 'female-d' };
/** Model key of a camper. */
export function camper(name: string): string {
  const k = miniKey('character-' + name);
  return k === playerCharacter3d() ? miniKey('character-' + STAND_INS[name]) : k;
}
const key = (n: string): string => 'fi:' + n;
export const animalKey = (n: string): string => 'fi:animal-' + n;
export const CHEST = 'fi:chest';

export function loadKit(load: Phaser.Loader.LoaderPlugin): void {
  for (const n of PIECES) loadModel(load, key(n), kenney(`nature-kit/models/gltf_format/${n}.glb`));
  loadModel(load, CHEST, kenney('pirate-kit/models/gltf_format/chest.glb'));
  for (const [n, a] of Object.entries(ANIMALS)) loadModel(load, animalKey(n), asset(`quaternius/${a.file}.glb`));
  loadCharacter3d(load);
  for (const c of CAMPERS) loadMiniCharacter(load, camper(c).replace(miniKey(''), ''));
}
export const kitReady = (): boolean => PIECES.every((n) => hasModel(key(n)));
export const clipsOf = (k: string): string[] => modelClips(k).map((c) => c.name);

// ------------------------------------------------------------------ the pieces as plain arrays

/** One material's triangles of a piece: positions and normals, three corners each. */
export interface Part { mat: string; pos: Float32Array; nor: Float32Array }
export interface Flat { parts: Part[]; min: [number, number, number]; max: [number, number, number]; verts: number }
const flats = new Map<string, Flat>();

/** A kit piece unpacked; its middle over x = z = 0 and its foot on y = 0, unless `raw` keeps the kit's own place. */
/** The kit's bridges are paved; the island's are planks. */
const rename = (n: string, mat: string): string => (n.startsWith('bridge') && mat === 'stone' ? 'woodInner' : mat);
export function flat(n: string, raw = false): Flat {
  const id = raw ? n + '!' : n;
  let f = flats.get(id);
  if (f) return f;
  f = { parts: [], min: [9, 9, 9], max: [-9, -9, -9], verts: 0 };
  if (hasModel(key(n))) {
    const root = model(key(n), { shadows: false }), v = new THREE.Vector3();
    root.updateMatrixWorld(true);
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = g.attributes.position, q = g.attributes.normal, nm = new THREE.Matrix3().getNormalMatrix(m.matrixWorld);
      const part: Part = { mat: rename(n, (Array.isArray(m.material) ? m.material[0] : m.material).name), pos: new Float32Array(p.count * 3), nor: new Float32Array(p.count * 3) };
      for (let i = 0; i < p.count; i++) {
        v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(part.pos, i * 3);
        for (let a = 0; a < 3; a++) { f!.min[a] = Math.min(f!.min[a], part.pos[i * 3 + a]); f!.max[a] = Math.max(f!.max[a], part.pos[i * 3 + a]); }
        v.fromBufferAttribute(q, i).applyMatrix3(nm).normalize().toArray(part.nor, i * 3);
      }
      if (g !== m.geometry) g.dispose();
      f!.parts.push(part); f!.verts += p.count;
    });
    if (!raw) {
      const d = [(f.min[0] + f.max[0]) / 2, f.min[1], (f.min[2] + f.max[2]) / 2];
      for (const p of f.parts) for (let i = 0; i < p.pos.length; i++) p.pos[i] -= d[i % 3];
      for (let a = 0; a < 3; a++) { f.min[a] -= d[a]; f.max[a] -= d[a]; }
    }
  }
  flats.set(id, f);
  return f;
}

// ------------------------------------------------------------------ colours

type RGB = [number, number, number];
const lin = (hex: number): RGB => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };

/** What stays the same colour everywhere (sRGB). */
const COMMON: Record<string, number> = {
  wood: 0xc98f5b, woodDark: 0xa86f42, woodBark: 0x9c6b45, woodBarkDark: 0x7b5139, woodInner: 0xeac48e, woodBirch: 0xefe6da, corn: 0xffd35a,
  colorRed: 0xf0564a, colorRedDark: 0xc93f3b, colorYellow: 0xffd04a, colorPurple: 0xb27be6, colorTan: 0xe9c79a, colorWhite: 0xfff8ec, _defaultMat: 0xf4efe4,
  stone: 0xb7c0c6, stoneDark: 0x949fa8, water: 0x6fd0e8, dirt: 0xcf9258, dirtDark: 0xb0733f, grass: 0x86cf5a, leafsGreen: 0x5dbb4c, leafsDark: 0x3f9b57, leafsFall: 0xf0913c,
};
/** What each region recolours. `ground`: its grass, `path`: the trodden earth, `rock` / `rockDark`: its cliffs. */
export interface Hue { ground: number; ground2: number; path: number; pathDark: number; rock: number; rockDark: number; over?: Record<string, number> }
export const HUES: Record<(typeof REGIONS)[number], Hue> = {
  meadow: { ground: 0x8fd45c, ground2: 0xa3dd62, path: 0xe2bd83, pathDark: 0xc99a60, rock: 0xc8915f, rockDark: 0xa9744a, over: { leafsGreen: 0x5fc04c } },
  palms: { ground: 0xa9dc66, ground2: 0xc0e272, path: 0xf0d59c, pathDark: 0xd9b476, rock: 0xdcb07a, rockDark: 0xbd8f5c, over: { leafsGreen: 0x4fbf5b } },
  amber: { ground: 0xe0b752, ground2: 0xeec65f, path: 0xd8a56b, pathDark: 0xb98049, rock: 0xb67d56, rockDark: 0x945f40, over: { grass: 0xe0b752, leafsGreen: 0xd99a3a, leafsFall: 0xf08437 } },
  pines: { ground: 0x6bb872, ground2: 0x7dc47b, path: 0xcdb08a, pathDark: 0xa98a66, rock: 0xa4b0b8, rockDark: 0x828f9a, over: { leafsGreen: 0x3f9a68, leafsDark: 0x2f8260 } },
  canyon: { ground: 0xeaa766, ground2: 0xf2b877, path: 0xf6cf96, pathDark: 0xd99c5e, rock: 0xd0683f, rockDark: 0xa94c30, over: { grass: 0xeaa766, leafsGreen: 0x8fae4e, stone: 0xd98a5c, stoneDark: 0xb56a42, dirt: 0xd0683f, dirtDark: 0xa94c30 } },
  marsh: { ground: 0x6bb491, ground2: 0x7cc39c, path: 0xb99a7c, pathDark: 0x94775c, rock: 0x8d8478, rockDark: 0x6e665e, over: { leafsGreen: 0x3fa07c, leafsDark: 0x2f8a78, colorRed: 0xe8517a, colorRedDark: 0xc13a62, colorTan: 0xf2b46a } },
  peak: { ground: 0xa7d3a4, ground2: 0xbbdfb2, path: 0xddd2bd, pathDark: 0xb7a98f, rock: 0xb6c1ca, rockDark: 0x919eab, over: { leafsGreen: 0x4c9f7d, leafsDark: 0x3a8a74 } },
};
export const SAND = lin(0xf6dfa8), SAND_WET = lin(0xdcbd86), BED = lin(0xcdb98a);
interface Lin { ground: RGB; ground2: RGB; path: RGB; pathDark: RGB; rock: RGB; rockDark: RGB }
export const LIN: Lin[] = REGIONS.map((r) => { const h = HUES[r]; return { ground: lin(h.ground), ground2: lin(h.ground2), path: lin(h.path), pathDark: lin(h.pathDark), rock: lin(h.rock), rockDark: lin(h.rockDark) }; });
const palettes = REGIONS.map((r) => { const o: Record<string, RGB> = {}; for (const [k, v] of Object.entries({ ...COMMON, ...HUES[r].over })) o[k] = lin(v); const h = LIN[REGIONS.indexOf(r)]; o.grass = h.ground.map((v, a) => (v + h.ground2[a]) / 2) as RGB; return o; });
/** A kit material's colour in a region (linear). */
export const matColor = (mat: string, region: number): RGB => palettes[region]?.[mat] ?? palettes[0][mat] ?? [1, 0, 1];

/** A piece as a mesh of its own (canoes, the gliding leaf, things that move), in a region's colours. */
export function piece(n: string, region = 0, s: number | [number, number, number] = 1, recolor?: Record<string, number>): THREE.BufferGeometry {
  const f = flat(n), pos = new Float32Array(f.verts * 3), nor = new Float32Array(f.verts * 3), col = new Float32Array(f.verts * 3), k = typeof s === 'number' ? [s, s, s] : s;
  let o = 0;
  for (const p of f.parts) {
    const c = recolor?.[p.mat] !== undefined ? lin(recolor[p.mat]) : matColor(p.mat, region);
    for (let i = 0; i < p.pos.length; i += 3) for (let a = 0; a < 3; a++) { pos[o + i + a] = p.pos[i + a] * k[a]; nor[o + i + a] = p.nor[i + a]; col[o + i + a] = c[a]; }
    o += p.pos.length;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (typeof s !== 'number') g.computeVertexNormals();
  return g;
}
