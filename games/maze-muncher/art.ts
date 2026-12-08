// Maze Muncher's pixel art, drawn in code and shared by the Play scene, the menu's attract mode
// (maze.ts makes textures from it) and the menu theme (theme.ts paints it on its canvases): the
// digger robot, the four cave creatures (bat, spider, beetle, worm), their curled-up stone form
// when a glow crystal flares, the stunned pebble that rolls back to the den, the ore chips, the
// glow crystal and the eight bonus finds of the mine. Each sprite is a 16 x 16 grid of letters;
// `paintGrid` draws one at any size with every pixel snapped to whole canvas pixels, so the art
// stays crisp at the maze's 30 and 36 px tiles.

/** A palette: grid letter to CSS colour ('.' is always transparent). */
export type Pal = Record<string, string>;

export const INK = '#120a06';

export const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** Lightens (k > 0) or darkens (k < 0) a colour. */
export function shade(c: number, k: number): number {
  const f = (v: number) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k));
  return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255);
}

/**
 * Paints a grid with its top-left at (x, y), `size` px wide (rows are as tall as columns are wide);
 * pixel edges are rounded to whole px. With `outline`, an ink rim one grid pixel wide goes under it.
 */
export function paintGrid(c: CanvasRenderingContext2D, rows: string[], x: number, y: number, size: number, pal: Pal, outline: string | null = INK): void {
  const n = rows[0].length, p = size / n;
  const X = (i: number) => Math.round(x + i * p), Y = (j: number) => Math.round(y + j * p);
  if (outline) {
    c.fillStyle = outline;
    rows.forEach((r, j) => [...r].forEach((ch, i) => {
      if (ch === '.' || !pal[ch]) return;
      c.fillRect(X(i - 1), Y(j), X(i + 2) - X(i - 1), Y(j + 1) - Y(j));
      c.fillRect(X(i), Y(j - 1), X(i + 1) - X(i), Y(j + 2) - Y(j - 1));
    }));
  }
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    const col = pal[ch];
    if (ch === '.' || !col) return;
    c.fillStyle = col;
    c.fillRect(X(i), Y(j), X(i + 1) - X(i), Y(j + 1) - Y(j));
  }));
}

// ------------------------------------------------------------------ the digger robot (faces right)

const ROBOT_A = [
  '................',
  '.tTtTtTtTt......',
  '.TtTtTtTtT......',
  '..OOOOOOOy......',
  '..OooooooODs....',
  '..OoogloOODSss..',
  '..OoglggoODsSsS.',
  '..OoggggoODSsSsS',
  '..OoggggoODsSsSs',
  '..OoggggoODSsSs.',
  '..OooggooODsSs..',
  '..OooooooODS....',
  '..OOOOOOOy......',
  '.tTtTtTtTt......',
  '.TtTtTtTtT......',
  '................',
];
const swap = (rows: string[], a: string, b: string): string[] =>
  rows.map((r) => [...r].map((ch) => (ch === a ? b : ch === b ? a : ch)).join(''));
const ROBOT_B = swap(swap(ROBOT_A, 's', 'S'), 't', 'T');
export const ROBOT = [ROBOT_A, ROBOT_B];

export const ROBOT_PAL: Pal = {
  O: '#a8401a', o: '#f2762e', g: '#3fe0c8', l: '#c8fff4', y: '#ffe27a',
  D: '#4a4f5c', s: '#e4e9f0', S: '#8b93a3', t: '#3d3632', T: '#948879',
};

// ------------------------------------------------------------------ the cave creatures (face right)

const BAT = [[
  '................',
  'd..............d',
  'kd............dk',
  'kkd...k..k...dkk',
  'kkkd..kkkk..dkkk',
  'kkkkdkkkkkkdkkkk',
  'kkkkkkweewekkkkk',
  '.kkkkkwewwekkkk.',
  '.kkd.kkkkkk.dkk.',
  '..d..kfkkfk..d..',
  '..d...kkkk...d..',
  '.......kk.......',
  '................',
  '................',
  '................',
  '................',
], [
  '................',
  '................',
  '................',
  '......k..k......',
  '......kkkk......',
  '.....kkkkkk.....',
  '...kkkweewekk...',
  '.kkkkkwewwekkkk.',
  'kkkkkkkkkkkkkkkk',
  'kkkdkkfkkfkkdkkk',
  'kkd.kkkkkkkk.dkk',
  'kd...dkkkkd...dk',
  'd.....dkkd.....d',
  '................',
  '................',
  '................',
]];

const SPIDER = [[
  '................',
  '................',
  '.....dkkkkd.....',
  '....dkllkkkd....',
  'd..dkkkkkkkkd..d',
  '.d.dkwewwewkd.d.',
  '..ddkkkkkkkkdd..',
  'dddkkkkkkkkkkddd',
  '...dkkkkkkkkd...',
  '.ddkdkkkkkkdkdd.',
  'd..d.dkkkkd.d..d',
  '..d...dddd...d..',
  '.d............d.',
  'd..............d',
  '................',
  '................',
], [
  '................',
  '................',
  '.....dkkkkd.....',
  'd...dkllkkkd...d',
  '.d.dkkkkkkkkd.d.',
  '..ddkwewwewkdd..',
  'dddkkkkkkkkkkddd',
  '...dkkkkkkkkd...',
  'dddkkkkkkkkkkddd',
  '...dkkkkkkkkd...',
  '..dd.dkkkkd.dd..',
  '.d..d.dddd.d..d.',
  'd...d......d...d',
  '................',
  '................',
  '................',
]];

const BEETLE = [[
  '................',
  '...d........d...',
  '....d......d....',
  '.....dkkkkd.....',
  '....dkwekwekd...',
  '..d.dkkkkkkd.d..',
  '...dllkkdkkkkd..',
  '.ddlllkkdkkkkkdd',
  '...dllkkdkkkkkd.',
  '.ddkllkkdkkkkkdd',
  '...dkkkkdkkkkd..',
  '.ddkkkkkdkkkkkdd',
  '...ddkkkdkkkdd..',
  '.....dddddddd...',
  '................',
  '................',
], [
  '................',
  '....d......d....',
  '....d......d....',
  '.....dkkkkd.....',
  '....dkwekwekd...',
  '.d..dkkkkkkd..d.',
  '..ddllkkdkkkkdd.',
  '...dlllkdkkkkkd.',
  '.ddkllkkdkkkkkdd',
  '...dllkkdkkkkkd.',
  '.ddkkkkkdkkkkkdd',
  '...dkkkkdkkkkd..',
  '..dddkkkdkkkddd.',
  '.....dddddddd...',
  '................',
  '................',
]];

const WORM = [[
  '................',
  '.......dkkkd....',
  '......dkkkkkd...',
  '......kwekwek...',
  '......kkkkkkk...',
  '......kkfffkk...',
  '.......kkkkk....',
  '......dlkkkd....',
  '.....dlkkkd.....',
  '....dlkkkd......',
  '....dlkkkd......',
  '.....dlkkkd.....',
  '......dlkkkd....',
  '.......dkkkkd...',
  '........dkkd....',
  '................',
], [
  '................',
  '......dkkkd.....',
  '.....dkkkkkd....',
  '.....kwekwek....',
  '.....kkkkkkk....',
  '.....kkfffkk....',
  '......kkkkk.....',
  '......dlkkkd....',
  '.......dlkkkd...',
  '........dlkkkd..',
  '........dlkkkd..',
  '.......dlkkkd...',
  '......dlkkkd....',
  '.....dlkkkd.....',
  '.....dkkd.......',
  '................',
]];

/** The four creatures' frames, in chaser order (bat, spider, beetle, worm). */
export const CREATURES = [BAT, SPIDER, BEETLE, WORM];

/** Body colours: violet bat, acid-lime spider, cobalt beetle, pale cave worm. */
export const CREATURE_COLORS = [0xa070ff, 0xc6ee3a, 0x4f7dff, 0xf0dfc0];

export function creaturePal(color: number): Pal {
  return { k: hex(color), d: hex(shade(color, -0.42)), l: hex(shade(color, 0.45)), w: '#ffffff', e: INK, f: '#ffffff' };
}

// ------------------------------------------------------------------ curled up in panic, stunned

/** Curled into a stone ball: eyes squeezed shut, a sweat drop, its own colour peeking out ('a'). */
const CURL_A = [
  '................',
  '...........c....',
  '.....dddddcc....',
  '...ddkkkkkkdd...',
  '..dkllkkkkkkkd..',
  '..dkllkkkkdkkd..',
  '.dkkkkkkkdkkkkd.',
  '.dkeeekkkeeekkd.',
  '.dkkkkkkkkkkkkd.',
  '.dkkkkkddkkkkkd.',
  '.dkdkkkkkkkkkkd.',
  '..dkdkkkkkkkkd..',
  '..dkkkkkkkkdkd..',
  '...ddkkkkkkdd...',
  '..aa.dddddd.aa..',
  '................',
];
const CURL_B = [
  '................',
  '............c...',
  '.....dddddd.cc..',
  '...ddkkkkkkdd...',
  '..dkllkkkkkkkd..',
  '..dkllkkdkkkkd..',
  '.dkkkkkkdkkkkkd.',
  '.dkeeekkkeeekkd.',
  '.dkkkkkkkkkkkkd.',
  '.dkkdkkkkkkkkkd.',
  '.dkkdkkkkkkdkkd.',
  '..dkkkkkkkdkkd..',
  '..dkkkkkkkkkkd..',
  '...ddkkkkkkdd...',
  '.aa..dddddd..aa.',
  '................',
];
export const CURL = [CURL_A, CURL_B];
export const STONE = 0x8d8f94;

export function curlPal(color: number): Pal {
  return { k: hex(STONE), d: hex(shade(STONE, -0.45)), l: hex(shade(STONE, 0.45)), e: INK, a: hex(color), c: '#9fe8ff' };
}

/** Stunned: a little pebble with dizzy stars, rolling back to the den. */
export const PEBBLE = [
  '................',
  '................',
  '...y.......y....',
  '..yYy.....yYy...',
  '...y.......y....',
  '................',
  '......dddd......',
  '....ddkkkkdd....',
  '...dkllkkkkkd...',
  '...dklkkkdkkd...',
  '...dkkkkdkkkd...',
  '...dkkekkekkd...',
  '....ddkkkkdd....',
  '......dddd......',
  '................',
  '................',
];
export const PEBBLE_PAL: Pal = { ...curlPal(STONE), y: '#ffe27a', Y: '#ffffff' };

// ------------------------------------------------------------------ ore, glow crystals, finds

/** An ore chip (what the robot collects in every tunnel): a small teal crystal. */
export const CHIP = [
  '..k...',
  '.klk..',
  'kllkk.',
  '.kkkd.',
  '..kd..',
  '......',
];
export const CHIP_PAL: Pal = { k: '#3fe0c8', l: '#d4fff6', d: '#16867c' };

/** A glow crystal (the power item): a cluster of three shards, white-hot at the heart. */
export const GLOW = [
  '.......w........',
  '......wcC.......',
  '......cCC.......',
  '..C...cCCd...c..',
  '.cCC..cCCd..cC..',
  '.cCCd.cwCd.cCCd.',
  '.cCCdcwwCCdcCCd.',
  '..cCdcwwCCdCCd..',
  '..cCCcwCCCdCCd..',
  '...cCcCCCCCCd...',
  '...ddCCCCCCdd...',
  '....bbbbbbbb....',
  '...bBBbbbBBbb...',
  '....bbbbbbbb....',
  '................',
  '................',
];
export const GLOW_PAL: Pal = { w: '#ffffff', c: '#b8fff4', C: '#3fe0c8', d: '#178a80', b: '#5a4636', B: '#7a6250' };

const LANTERN = [
  '......dddd......',
  '.....d....d.....',
  '......dddd......',
  '.....dssssd.....',
  '....dyyyyyyd....',
  '....dyYYYYyd....',
  '....dyYwwYyd....',
  '....dyYwwYyd....',
  '....dyYYYYyd....',
  '....dyyyyyyd....',
  '.....dssssd.....',
  '....dddddddd....',
  '................',
  '................',
  '................',
  '................',
];
const PICKAXE = [
  '................',
  '...sssss........',
  '..sSSSSSss......',
  '.sS....SSSs.....',
  '.s.....bSSSs....',
  '......b..SSs....',
  '.....b....Ss....',
  '....b......s....',
  '...b............',
  '..b.............',
  '.b..............',
  'b...............',
  '................',
  '................',
  '................',
  '................',
];
const DYNAMITE = [
  '..........w.....',
  '.........yYy....',
  '..........y.....',
  '.........d......',
  '........d.......',
  '....rrRrrRrrR...',
  '....wrRwrRwrR...',
  '....rrRrrRrrR...',
  '....ddddddddd...',
  '....ddddddddd...',
  '....rrRrrRrrR...',
  '....rrRrrRrrR...',
  '....rrRrrRrrR...',
  '....RRRRRRRRR...',
  '................',
  '................',
];
const RUBY = [
  '................',
  '................',
  '....rrrrrrrr....',
  '...rwRRrrRRrr...',
  '..rwRRRrrRRRrr..',
  '.rrrrrrrrrrrrrr.',
  '..RRrrrrrrrrRR..',
  '...RRrrrrrrRR...',
  '....RRrrrrRR....',
  '.....RRrrRR.....',
  '......RRRR......',
  '.......RR.......',
  '................',
  '................',
  '................',
  '................',
];
const NUGGET = [
  '................',
  '................',
  '................',
  '.....yyyy.......',
  '...yyYYyyyy.....',
  '..yYwYyyyyyo....',
  '..yYYyyyyyyyy...',
  '.yyyyyyyoyyyyo..',
  '.yyyyyyyyyyyyo..',
  '..oyyyyyyyyyoo..',
  '...ooyyyyyooo...',
  '.....ooooo......',
  '................',
  '................',
  '................',
  '................',
];
const CART = [
  '................',
  '................',
  '....c.C..c......',
  '...cCcCccCc.c...',
  '..cCCcCcCCcCc...',
  '.SSSSSSSSSSSSSS.',
  '.SsssssssssssS..',
  '..SsssssssssS...',
  '..SSSSSSSSSSS...',
  '...dd.....dd....',
  '..dDDd...dDDd...',
  '..dDDd...dDDd...',
  '...dd.....dd....',
  '................',
  '................',
  '................',
];
const DIAMOND = [
  '................',
  '................',
  '....cccccccc....',
  '...cwCCccCCcc...',
  '..cwCCCccCCCcc..',
  '.cccccccccccccc.',
  '..CCcccccwccCC..',
  '...CCccccccCC...',
  '....CCccccCC....',
  '.....CCccCC.....',
  '......CCCC......',
  '.......CC.......',
  '................',
  '................',
  '................',
  '................',
];
const IDOL = [
  '......yyyy......',
  '.....yYYyyy.....',
  '.....yrYyry.....',
  '.....yyyyyy.....',
  '......yooy......',
  '....yyyyyyyy....',
  '...yYYyyyyyyo...',
  '...yYyyyyyyyo...',
  '....yyyyyyyo....',
  '.....yyyyyo.....',
  '.....yyoyyo.....',
  '....ssssssss....',
  '...sSSSSSSSSs...',
  '................',
  '................',
  '................',
];
const FIND_PAL: Pal = {
  d: '#3a2a20', s: '#c8ced8', S: '#7c8494', y: '#ffc83a', Y: '#fff3b8', w: '#ffffff', W: '#fff9d8', o: '#b8741a',
  b: '#9a6430', r: '#ff3d5e', R: '#a8173a', c: '#bdf6ff', C: '#5ac8ee', D: '#2a2522',
};

/** The eight finds, one per level (lantern, pickaxe, dynamite, ruby, gold, cart of ore, diamond, idol). */
export const FINDS = [LANTERN, PICKAXE, DYNAMITE, RUBY, NUGGET, CART, DIAMOND, IDOL];
export const FINDS_PAL = FIND_PAL;
