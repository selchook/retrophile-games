// Purple Sector: how each circuit looks: sky, light, haze, colours of the ground and the kerbs, trees
// and what stands about. Read by the builders (ground.ts, scenery.ts, sky.ts).
import type { CircuitId, SkyId } from './circuits';

/** Cells of trees.webp: height of the picture's 1.5-high cell in metres (build-trees.py prints them). */
export const TREES = {
  spruce: { cell: 0, h: 18.3 }, pine: { cell: 1, h: 17.6 }, oak: { cell: 2, h: 14.8 }, lime: { cell: 3, h: 14.9 }, cypress: { cell: 4, h: 15.3 }, palm: { cell: 5, h: 12.7 },
  maple: { cell: 6, h: 16 }, beech: { cell: 7, h: 15.7 }, bush: { cell: 8, h: 10 }, scrub: { cell: 9, h: 4.9 }, blossom: { cell: 10, h: 13.8 }, poplar: { cell: 11, h: 18.4 },
} as const;
export type TreeId = keyof typeof TREES;

export interface Look {
  /** Sun: direction from the ground (azimuth, elevation in degrees as in the sky picture), colour, strength; sky light. */
  sun: { az: number; el: number; color: number; power: number }; sky: number; bounce: number; ambient: number; exposure: number;
  haze: number; hazeNear: number; hazeFar: number;
  grass: [number, number, number]; dirt: [number, number, number]; asphalt: [number, number, number];
  kerb: [number, number]; run: number;
  trees: [TreeId, number][]; /** Trees per hectare in the woods and how much of the land is wood. */ wood: number; cover: number;
  ridge: 'forest' | 'mountains' | 'mesas' | 'city' | 'low' | 'islands' | 'cranes'; ridgeColor: [number, number];
  night?: boolean;
}
export const LOOKS: Record<CircuitId, Look> = {
  pinewood: { sun: { az: 40, el: 42, color: 0xfff1d6, power: 3.2 }, sky: 0xbfd8f2, bounce: 0x5d6b45, ambient: 1.15, exposure: 0.92, haze: 0xc6dbeb, hazeNear: 160, hazeFar: 1500, grass: [0.62, 0.74, 0.54], dirt: [0.55, 0.42, 0.30], asphalt: [0.49, 0.47, 0.46], kerb: [0xd8352f, 0xf3f1ec], run: 0x8a8d92, trees: [['spruce', 6], ['pine', 5], ['oak', 1], ['bush', 1]], wood: 120, cover: 0.72, ridge: 'forest', ridgeColor: [0x4f6f78, 0x9dbccb] },
  saltwind: { sun: { az: 60, el: 48, color: 0xfff4dd, power: 3.4 }, sky: 0xc4e2f6, bounce: 0x8a8060, ambient: 1.2, exposure: 0.9, haze: 0xd2e8f2, hazeNear: 220, hazeFar: 1900, grass: [0.76, 0.76, 0.54], dirt: [0.93, 0.83, 0.62], asphalt: [0.52, 0.50, 0.49], kerb: [0x1f8fc4, 0xf5f3ee], run: 0x3e8fb8, trees: [['palm', 6], ['cypress', 1], ['bush', 2]], wood: 26, cover: 0.45, ridge: 'islands', ridgeColor: [0x6f93a8, 0xb5d2e2] },
  copper: { sun: { az: 70, el: 13, color: 0xffb468, power: 3.3 }, sky: 0xd9a8a0, bounce: 0x9a5a38, ambient: 0.95, exposure: 0.95, haze: 0xf0b483, hazeNear: 160, hazeFar: 1500, grass: [0.95, 0.70, 0.55], dirt: [0.93, 0.64, 0.47], asphalt: [0.48, 0.44, 0.42], kerb: [0xc9491f, 0xf6e7cf], run: 0xb5744d, trees: [['scrub', 8], ['bush', 1]], wood: 26, cover: 0.55, ridge: 'mesas', ridgeColor: [0x8f4f4a, 0xdf9a78] },
  lantern: { sun: { az: 200, el: 62, color: 0xffeedd, power: 2.3 }, sky: 0x8f8cc4, bounce: 0x5a4a60, ambient: 1.35, exposure: 1.1, haze: 0x3a2850, hazeNear: 90, hazeFar: 1100, grass: [0.36, 0.44, 0.38], dirt: [0.4, 0.38, 0.42], asphalt: [0.40, 0.40, 0.46], kerb: [0xff4f8a, 0xf4f0ff], run: 0x4a4860, trees: [['lime', 3], ['cypress', 1]], wood: 10, cover: 0.3, ridge: 'city', ridgeColor: [0x1c1733, 0x3c2b52], night: true },
  highmoor: { sun: { az: -50, el: 46, color: 0xfff7e6, power: 3.4 }, sky: 0xb7d4f4, bounce: 0x5f7050, ambient: 1.1, exposure: 0.9, haze: 0xcfe0ef, hazeNear: 220, hazeFar: 2100, grass: [0.62, 0.74, 0.50], dirt: [0.62, 0.60, 0.56], asphalt: [0.50, 0.49, 0.48], kerb: [0x2a5fb8, 0xf5f5f2], run: 0x8f959c, trees: [['spruce', 8], ['bush', 1]], wood: 70, cover: 0.42, ridge: 'mountains', ridgeColor: [0x7288a5, 0xb9cbe0] },
  tulip: { sun: { az: 100, el: 28, color: 0xffe9bf, power: 3.2 }, sky: 0xc9def0, bounce: 0x758050, ambient: 1.15, exposure: 0.92, haze: 0xe9e5d2, hazeNear: 200, hazeFar: 1700, grass: [0.70, 0.80, 0.54], dirt: [0.55, 0.45, 0.34], asphalt: [0.52, 0.50, 0.49], kerb: [0xf07d1e, 0xf7f4ea], run: 0x9a9a98, trees: [['poplar', 5], ['blossom', 3], ['lime', 1], ['bush', 1]], wood: 40, cover: 0.12, ridge: 'low', ridgeColor: [0x7c9a78, 0xc3d0bb] },
  harbor: { sun: { az: 30, el: 50, color: 0xe9eef2, power: 1.7 }, sky: 0xbac6d0, bounce: 0x70726f, ambient: 1.6, exposure: 0.98, haze: 0xb9c3ca, hazeNear: 110, hazeFar: 1300, grass: [0.60, 0.66, 0.52], dirt: [0.58, 0.58, 0.58], asphalt: [0.48, 0.48, 0.48], kerb: [0xf2b20f, 0x26282d], run: 0x7b8187, trees: [['lime', 2], ['bush', 2]], wood: 16, cover: 0.16, ridge: 'cranes', ridgeColor: [0x6a7782, 0xa3afb8] },
  crown: { sun: { az: -70, el: 21, color: 0xffd79c, power: 3.3 }, sky: 0xc3cfde, bounce: 0x7d6a45, ambient: 1.1, exposure: 0.93, haze: 0xecd7b4, hazeNear: 160, hazeFar: 1500, grass: [0.80, 0.80, 0.50], dirt: [0.55, 0.42, 0.30], asphalt: [0.49, 0.47, 0.46], kerb: [0x7a2f8f, 0xf6efe0], run: 0x8c8880, trees: [['maple', 5], ['beech', 5], ['oak', 2], ['lime', 1], ['bush', 1]], wood: 74, cover: 0.55, ridge: 'forest', ridgeColor: [0x8a6a58, 0xd8b896] },
};
export const skyKey = (s: SkyId | 'storm'): string => 'ps-sky-' + s;
