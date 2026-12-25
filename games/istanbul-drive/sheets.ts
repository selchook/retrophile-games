// Istanbul Drive: which picture of the texture sheets is which.

/** Order of the ground sheets (tools/istanbul-drive/build-ground.py) and how many metres one of each covers. */
export const S = { asphalt: 0, slabs: 1, grass: 2, sand: 3, concrete: 4, earth: 5, rocks: 6, cobble: 7, kerb: 8, paint: 9, tiles: 10, bitumen: 11, tartan: 12, cycle: 13, granite: 14, render: 15, hedge: 16, tactile: 17 } as const;
export const SPAN = [5, 2.4, 4, 4, 4, 5, 6.4, 3.2, 1, 2, 3.2, 5, 3.2, 3.2, 3.2, 4, 1.6, 1.6];
/** What traffic leaves on a road (build-decals.py), in rows of `ROW`. */
export const D = { track: 0, dust: 1, sealA: 2, sealB: 3, crackA: 4, crackB: 5, net: 6, patch: 7, patchOld: 8, cover: 9, coverSq: 10, drain: 11, oil: 12, leavesA: 13, leavesB: 14, join: 15 } as const;
/** Order of the facade tiles (build-facades.py), in rows of `ROW` on the sheet. */
export const F = { plain: 0, two: 1, three: 2, door: 3, small: 4, mosaic: 5, mosaicW: 6, stone: 7, stoneW: 8, wood: 9, curtain: 10, ribbon: 11, twoAc: 12, glazed: 13, bath: 14, travert: 15, travertW: 16, travertD: 17, brick: 18, brickW: 19, boards: 20, boardsW: 21, ashlar: 22, arch: 23, base: 24, baseW: 25, entrance: 26, shutter: 27, shopDark: 28, shopWhite: 29, shopWood: 30, shopSteel: 31, shopGreen: 32, shopOpen: 33, railBars: 34, railGlass: 35, railWall: 36, railWhite: 37 } as const;
export const ROW = 4;
/** Ground sheets side by side (build-ground.py). */
export const GROUND_ROW = 6;
