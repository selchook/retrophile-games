// Istanbul Drive: which picture of the texture sheets is which.

/** Order of the ground sheets (tools/istanbul-drive/build-ground.py) and how many metres one of each covers. */
export const S = { asphalt: 0, slabs: 1, grass: 2, sand: 3, concrete: 4, earth: 5, rocks: 6, cobble: 7, kerb: 8, paint: 9, tiles: 10, bitumen: 11, tartan: 12, cycle: 13, granite: 14 } as const;
export const SPAN = [5, 2.5, 4, 4, 4, 5, 6.4, 3.2, 1, 2, 3.2, 5, 3.2, 3.2, 3.2];
/** Order of the facade tiles (build-facades.py). */
export const F = { plain: 0, two: 1, three: 2, door: 3, small: 4, mosaic: 5, mosaicW: 6, stone: 7, stoneW: 8, wood: 9, curtain: 10, ribbon: 11, boards: 12, boardsW: 13, ashlar: 14, arch: 15, base: 16, baseW: 17, entrance: 18, shutter: 19, shopDark: 20, shopWhite: 21, shopWood: 22, shopSteel: 23, shopGreen: 24, shopOpen: 25, railBars: 26, railGlass: 27, railWall: 28 } as const;
