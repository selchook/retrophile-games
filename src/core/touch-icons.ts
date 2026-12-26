// Touch-button icons: one set for every Ayvago game, Phaser and Unity alike. On a touch screen a
// game's buttons show a symbol, not a word (a pedal for GAS, a headlight for LIGHTS), on a solid
// colour that says what the button does, the whole button about 70% opaque at rest and solid
// while held. Each icon is drawn here on a canvas: the Phaser core makes textures from it
// (`touchIconTexture`, the car pad's `icon`), and tools/build-touch-icons.mjs renders the same
// drawings into the Unity package (Runtime/Resources/AyvagoTouchIcons/<name>.png).
import type Phaser from 'phaser';

export type TouchIcon =
  | 'gas' | 'brake' | 'boost' | 'lights' | 'map' | 'collect'
  | 'recover' | 'camera' | 'jump' | 'fire' | 'horn'
  | 'attack' | 'dodge' | 'dash' | 'slide' | 'special' | 'bomb' | 'swap' | 'use'
  | 'ally' | 'left' | 'right' | 'breathe' | 'stroke' | 'manual' | 'stun' | 'drop'
  | 'launch' | 'nudge' | 'kick' | 'undo' | 'hint' | 'giveup' | 'auto' | 'restart'
  | 'home' | 'shop' | 'tasks' | 'runs' | 'pairs' | 'discard' | 'finish' | 'go' | 'sail' | 'pit'
  | 'walk' | 'drive' | 'gearup' | 'geardown' | 'sit';

export const TOUCH_ICONS: readonly TouchIcon[] = [
  'gas', 'brake', 'boost', 'lights', 'map', 'collect', 'recover', 'camera', 'jump', 'fire', 'horn',
  'attack', 'dodge', 'dash', 'slide', 'special', 'bomb', 'swap', 'use',
  'ally', 'left', 'right', 'breathe', 'stroke', 'manual', 'stun', 'drop',
  'launch', 'nudge', 'kick', 'undo', 'hint', 'giveup', 'auto', 'restart',
  'home', 'shop', 'tasks', 'runs', 'pairs', 'discard', 'finish', 'go', 'sail', 'pit',
  'walk', 'drive', 'gearup', 'geardown', 'sit',
];

/** A touch button's opacity at rest; it is solid (1) while held. */
export const TOUCH_REST_ALPHA = 0.7;

/**
 * Each icon's button colour: green drives, red stops, orange boosts, amber lights, blue shows
 * the way and moves (jump, left, right), violet picks up and drops, teal resets, slate for the
 * camera and the horn; crimson hits, cyan dodges, indigo dashes, gold for a special, lime stuns;
 * orange-red launches (a plunger), purple nudges, tangerine kicks (a shot at goal); in card and
 * puzzle games violet takes a move back, blue gives a hint, brick red gives up, amber finishes
 * by itself and pink starts the level over; a house in purple goes home (ends the day), an
 * orange stall opens the shop and a green clipboard opens the tasks (goals and orders); in tile
 * and card games (rummy, okey) blue sorts the hand into runs or pairs, red throws a tile away and
 * gold finishes the hand (goes out, declares the win); a green play triangle starts what was
 * planned (GO: the walkers set off, the machine runs); a green balloon sail opens or closes a
 * boat's spinnaker; a deep blue wheel under a wrench calls a pit stop; a teal walker gets out of
 * the car and a green steering wheel gets back in; a cog with a plus (green) or a minus (red) is
 * the next gear up or down.
 */
export const TOUCH_COLORS: Record<TouchIcon, number> = {
  gas: 0x2fae5a,
  brake: 0xe5483a,
  boost: 0xff8a2a,
  lights: 0xd99a1e,
  map: 0x2f7fd8,
  collect: 0x8a5cf0,
  recover: 0x2f9aa8,
  camera: 0x4a5a78,
  jump: 0x2f7fd8,
  fire: 0xe0462e,
  horn: 0x4a5a78,
  attack: 0xd63a4a,
  dodge: 0x22a8c4,
  dash: 0x5b6cf0,
  slide: 0x6a58e0,
  special: 0xe0a91e,
  bomb: 0xc8502a,
  swap: 0x4f8a5a,
  use: 0x2fae8a,
  ally: 0xb07a3a,
  left: 0x2f7fd8,
  right: 0x2f7fd8,
  breathe: 0x3fa8e0,
  stroke: 0x2f62c8,
  manual: 0x8a5cf0,
  stun: 0x78b82a,
  drop: 0xa06cd8,
  launch: 0xf0602a,
  nudge: 0x9a4ad8,
  kick: 0xe86a1c,
  undo: 0x7a52d8,
  hint: 0x2a7fd4,
  giveup: 0x9a3b32,
  auto: 0xe08a00,
  restart: 0xd6457f,
  home: 0x7a5ad0,
  shop: 0xe0782a,
  tasks: 0x4a9a2a,
  runs: 0x1f5fb8,
  pairs: 0x1f5fb8,
  discard: 0xd7263d,
  finish: 0xd99a1e,
  go: 0x2fae5a,
  sail: 0x1f9e78,
  pit: 0x2b56c4,
  walk: 0x1f8f8a,
  sit: 0x8a5a3c,
  drive: 0x2fae5a,
  gearup: 0x2fae5a,
  geardown: 0xc4483c,
};

export function isTouchIcon(v: unknown): v is TouchIcon {
  return typeof v === 'string' && (TOUCH_ICONS as readonly string[]).includes(v);
}

type Glyph = (g: CanvasRenderingContext2D, u: number) => void;

function rr(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}

/** Cuts the shapes `draw` fills out of what is already drawn. */
function cut(g: CanvasRenderingContext2D, draw: () => void): void {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  draw();
  g.restore();
}

function poly(g: CanvasRenderingContext2D, u: number, pts: number[][]): void {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x * u, y * u) : g.moveTo(x * u, y * u)));
  g.closePath();
  g.fill();
}

function line(g: CanvasRenderingContext2D, u: number, w: number, pts: number[][]): void {
  g.lineWidth = w * u;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x * u, y * u) : g.moveTo(x * u, y * u)));
  g.stroke();
}

/** A cogwheel with a plus or a minus cut out of it. */
function cog(g: CanvasRenderingContext2D, u: number, up: boolean): void {
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    for (const [d, r] of [[-0.2, 34], [-0.13, 43], [0.13, 43], [0.2, 34]]) g.lineTo((50 + Math.sin(a + d) * r) * u, (50 - Math.cos(a + d) * r) * u);
  }
  g.closePath();
  g.fill();
  cut(g, () => {
    rr(g, 24 * u, 42 * u, 52 * u, 16 * u, 3 * u);
    if (up) rr(g, 42 * u, 24 * u, 16 * u, 52 * u, 3 * u);
  });
}

// Every glyph is drawn white in a 100 x 100 box (u = size / 100), inside 8..92.
const GLYPHS: Record<TouchIcon, Glyph> = {
  // out of the car, on foot: somebody walking, seen from the side
  walk: (g, u) => {
    g.beginPath(); g.arc(55 * u, 17 * u, 9.5 * u, 0, Math.PI * 2); g.fill();
    line(g, u, 14, [[52, 37], [48, 57]]);
    line(g, u, 10, [[49, 58], [62, 71], [66, 88]]);
    line(g, u, 10, [[47, 58], [42, 74], [28, 87]]);
    line(g, u, 7.5, [[53, 35], [66, 48], [78, 52]]);
    line(g, u, 7.5, [[50, 35], [35, 43], [31, 58]]);
  },
  // take a seat: somebody on a bench, seen from the side
  sit: (g, u) => {
    g.beginPath(); g.arc(41 * u, 17 * u, 9.5 * u, 0, Math.PI * 2); g.fill();
    line(g, u, 14, [[40, 36], [41, 55]]);
    line(g, u, 11, [[42, 60], [63, 60], [65, 83]]);
    line(g, u, 7.5, [[42, 37], [50, 49], [62, 50]]);
    line(g, u, 7, [[22, 38], [24, 70], [54, 72]]);
    line(g, u, 7, [[27, 72], [25, 88]]);
    line(g, u, 7, [[50, 73], [50, 88]]);
  },
  // back at the wheel: a steering wheel with three spokes
  drive: (g, u) => {
    g.lineWidth = 11 * u;
    g.beginPath(); g.arc(50 * u, 50 * u, 35 * u, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(50 * u, 53 * u, 12 * u, 0, Math.PI * 2); g.fill();
    line(g, u, 9, [[18, 47], [50, 50], [82, 47]]);
    line(g, u, 10, [[50, 54], [50, 82]]);
  },
  // the next gear up, the next gear down
  gearup: (g, u) => cog(g, u, true),
  geardown: (g, u) => cog(g, u, false),
  // the accelerator: a tall pedal with grooves, on its floor plate
  gas: (g, u) => {
    g.save();
    g.translate(50 * u, 44 * u);
    g.rotate(-0.22);
    rr(g, -18 * u, -36 * u, 36 * u, 70 * u, 11 * u);
    cut(g, () => { for (let i = 0; i < 4; i++) rr(g, -11 * u, (-26 + i * 14) * u, 22 * u, 6 * u, 3 * u); });
    g.restore();
    rr(g, 22 * u, 83 * u, 56 * u, 9 * u, 4.5 * u);
  },
  // the brake: a wide pedal with grooves on a short arm
  brake: (g, u) => {
    g.save();
    g.translate(50 * u, 42 * u);
    g.rotate(-0.22);
    rr(g, -34 * u, -22 * u, 68 * u, 42 * u, 11 * u);
    cut(g, () => { for (let i = 0; i < 3; i++) rr(g, -25 * u, (-13 + i * 10) * u, 50 * u, 5.5 * u, 2.75 * u); });
    rr(g, -6 * u, 18 * u, 12 * u, 22 * u, 4 * u);
    g.restore();
    rr(g, 24 * u, 83 * u, 52 * u, 9 * u, 4.5 * u);
  },
  // nitro, boost: a lightning bolt
  boost: (g, u) => poly(g, u, [[60, 6], [20, 56], [46, 56], [38, 94], [80, 40], [54, 40], [66, 6]]),
  // headlights: the high-beam lamp with its rays
  lights: (g, u) => {
    g.beginPath();
    g.moveTo(50 * u, 20 * u);
    g.lineTo(58 * u, 20 * u);
    g.ellipse(58 * u, 50 * u, 28 * u, 30 * u, 0, -Math.PI / 2, Math.PI / 2);
    g.lineTo(50 * u, 80 * u);
    g.quadraticCurveTo(40 * u, 50 * u, 50 * u, 20 * u);
    g.closePath();
    g.fill();
    for (let i = 0; i < 4; i++) rr(g, 8 * u, (27 + i * 14) * u, 30 * u, 7 * u, 3.5 * u);
  },
  // the map: a folded sheet with a pin
  map: (g, u) => {
    poly(g, u, [[10, 24], [36, 14], [64, 26], [90, 16], [90, 76], [64, 86], [36, 74], [10, 84]]);
    cut(g, () => {
      line(g, u, 4, [[36, 14], [36, 74]]);
      line(g, u, 4, [[64, 26], [64, 86]]);
      g.beginPath(); g.arc(50 * u, 44 * u, 13 * u, 0, Math.PI * 2); g.fill();
    });
    g.beginPath(); g.arc(50 * u, 42 * u, 9 * u, Math.PI * 0.85, Math.PI * 2.15); g.lineTo(50 * u, 60 * u); g.closePath(); g.fill();
    cut(g, () => { g.beginPath(); g.arc(50 * u, 42 * u, 3.6 * u, 0, Math.PI * 2); g.fill(); });
  },
  // collect, pick up: an arrow down into a tray
  collect: (g, u) => {
    rr(g, 42 * u, 8 * u, 16 * u, 30 * u, 4 * u);
    poly(g, u, [[26, 36], [74, 36], [50, 62]]);
    g.strokeStyle = '#ffffff';
    line(g, u, 10, [[16, 58], [16, 86], [84, 86], [84, 58]]);
  },
  // recover, reset: a round arrow
  recover: (g, u) => {
    const cx = 50, cy = 54, r = 28, a0 = -0.33 * Math.PI, a1 = 1.25 * Math.PI;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 10 * u;
    g.lineCap = 'round';
    g.beginPath(); g.arc(cx * u, cy * u, r * u, a0, a1); g.stroke();
    const px = cx + r * Math.cos(a0), py = cy + r * Math.sin(a0);
    const dx = Math.sin(a0), dy = -Math.cos(a0);   // the way the arrow points (against the arc)
    const nx = -dy, ny = dx;
    poly(g, u, [[px + dx * 16, py + dy * 16], [px - dx * 4 + nx * 15, py - dy * 4 + ny * 15], [px - dx * 4 - nx * 15, py - dy * 4 - ny * 15]]);
  },
  // the camera view: a film camera seen from the side, two reels on top and the lens in front
  camera: (g, u) => {
    const disc = (x: number, y: number, r: number): void => { g.beginPath(); g.arc(x * u, y * u, r * u, 0, Math.PI * 2); g.fill(); };
    disc(26, 29, 15.5); disc(56, 26, 18.5);
    cut(g, () => { disc(26, 29, 5.5); disc(56, 26, 7); rr(g, 2 * u, 43 * u, 72 * u, 50 * u, 12 * u); });
    rr(g, 7 * u, 47 * u, 62 * u, 41 * u, 9 * u);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6 * u;
    g.lineJoin = 'round';
    g.beginPath(); g.moveTo(78 * u, 63 * u); g.lineTo(91 * u, 54 * u); g.lineTo(91 * u, 82 * u); g.lineTo(78 * u, 73 * u); g.closePath(); g.fill(); g.stroke();
  },
  // jump: an up arrow
  jump: (g, u) => {
    poly(g, u, [[50, 8], [88, 50], [12, 50]]);
    rr(g, 36 * u, 46 * u, 28 * u, 44 * u, 7 * u);
  },
  // fire, shoot: cross hairs
  fire: (g, u) => {
    g.strokeStyle = '#ffffff';
    g.lineWidth = 8 * u;
    g.beginPath(); g.arc(50 * u, 50 * u, 27 * u, 0, Math.PI * 2); g.stroke();
    for (const [x0, y0, x1, y1] of [[50, 6, 50, 30], [50, 70, 50, 94], [6, 50, 30, 50], [70, 50, 94, 50]]) {
      line(g, u, 8, [[x0, y0], [x1, y1]]);
    }
    g.beginPath(); g.arc(50 * u, 50 * u, 7 * u, 0, Math.PI * 2); g.fill();
  },
  // the horn: an old car's klaxon, a rubber bulb, a coiled tube and a wide bell
  horn: (g, u) => {
    g.save();
    g.translate(49 * u, 50 * u);
    g.rotate(-0.3);
    g.translate(-50 * u, -55 * u);
    g.beginPath(); g.ellipse(18.5 * u, 53 * u, 13.5 * u, 13 * u, 0, 0, Math.PI * 2); g.fill();
    rr(g, 31 * u, 44 * u, 7.5 * u, 18 * u, 2.5 * u);
    g.beginPath();
    g.moveTo(37 * u, 49.5 * u);
    g.lineTo(58 * u, 49.5 * u);
    g.bezierCurveTo(69 * u, 49 * u, 76 * u, 42 * u, 80 * u, 27 * u);
    g.quadraticCurveTo(82.5 * u, 22 * u, 87 * u, 25 * u);
    g.lineTo(87 * u, 81 * u);
    g.quadraticCurveTo(82.5 * u, 84 * u, 80 * u, 79 * u);
    g.bezierCurveTo(76 * u, 64 * u, 69 * u, 57 * u, 58 * u, 56.5 * u);
    g.lineTo(37 * u, 56.5 * u);
    g.closePath();
    g.fill();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 6.5 * u;
    g.beginPath(); g.arc(53 * u, 64.5 * u, 12 * u, 0, Math.PI * 2); g.stroke();
    g.restore();
  },
  // attack, melee: a sword pointing up to the right
  attack: (g, u) => {
    g.save();
    g.translate(50 * u, 50 * u);
    g.rotate(Math.PI / 4);
    g.scale(1.3, 1.3);
    poly(g, u, [[-7, -26], [0, -36], [7, -26], [7, 8], [-7, 8]]);
    rr(g, -19 * u, 8 * u, 38 * u, 9 * u, 4 * u);
    rr(g, -5 * u, 17 * u, 10 * u, 14 * u, 3 * u);
    g.beginPath(); g.arc(0, 35 * u, 6.5 * u, 0, Math.PI * 2); g.fill();
    g.restore();
  },
  // dodge, roll, evade: an arrow that swerves to the side, the afterimage behind it
  dodge: (g, u) => {
    g.strokeStyle = '#ffffff';
    g.lineWidth = 12 * u;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(40 * u, 90 * u); g.lineTo(40 * u, 58 * u); g.quadraticCurveTo(40 * u, 32 * u, 64 * u, 32 * u); g.stroke();
    poly(g, u, [[60, 12], [92, 32], [60, 52]]);
    for (const y of [56, 72, 88]) rr(g, 8 * u, (y - 4) * u, 18 * u, 8 * u, 4 * u);
  },
  // dash, sprint: an arrow forward with speed lines behind it
  dash: (g, u) => {
    poly(g, u, [[46, 18], [92, 50], [46, 82], [56, 50]]);
    rr(g, 8 * u, 30 * u, 30 * u, 9 * u, 4.5 * u);
    rr(g, 16 * u, 46 * u, 26 * u, 9 * u, 4.5 * u);
    rr(g, 8 * u, 62 * u, 30 * u, 9 * u, 4.5 * u);
  },
  // slide, duck: an arrow low under a bar
  slide: (g, u) => {
    rr(g, 12 * u, 12 * u, 76 * u, 12 * u, 6 * u);
    rr(g, 8 * u, 62 * u, 52 * u, 16 * u, 8 * u);
    poly(g, u, [[54, 44], [92, 70], [54, 96]]);
  },
  // special, skill: a sparkle
  special: (g, u) => {
    const star = (cx: number, cy: number, ro: number, ri: number) => {
      const pts: number[][] = [];
      for (let i = 0; i < 8; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 4, r = i % 2 ? ri : ro;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      poly(g, u, pts);
    };
    star(44, 56, 38, 11);
    star(78, 22, 14, 4);
  },
  // bomb, keg, throw: a round bomb with a lit fuse
  bomb: (g, u) => {
    g.beginPath(); g.arc(44 * u, 60 * u, 30 * u, 0, Math.PI * 2); g.fill();
    rr(g, 52 * u, 24 * u, 18 * u, 14 * u, 4 * u);
    g.strokeStyle = '#ffffff';
    line(g, u, 6, [[62, 26], [70, 16], [80, 14]]);
    cut(g, () => { g.beginPath(); g.arc(34 * u, 50 * u, 7 * u, 0, Math.PI * 2); g.fill(); });
    for (const [dx, dy] of [[0, -9], [8, 0], [0, 9], [-8, 0]]) line(g, u, 4, [[86, 12], [86 + dx, 12 + dy]]);
  },
  // swap, reload: two arrows, one each way
  swap: (g, u) => {
    rr(g, 12 * u, 26 * u, 52 * u, 12 * u, 6 * u);
    poly(g, u, [[60, 14], [88, 32], [60, 50]]);
    rr(g, 36 * u, 62 * u, 52 * u, 12 * u, 6 * u);
    poly(g, u, [[40, 50], [12, 68], [40, 86]]);
  },
  // use, interact: a hand with the finger raised to press
  use: (g, u) => {
    rr(g, 34 * u, 8 * u, 14 * u, 50 * u, 7 * u);
    rr(g, 47 * u, 34 * u, 13 * u, 26 * u, 6.5 * u);
    rr(g, 59 * u, 38 * u, 13 * u, 24 * u, 6.5 * u);
    rr(g, 71 * u, 44 * u, 12 * u, 20 * u, 6 * u);
    rr(g, 32 * u, 50 * u, 51 * u, 40 * u, 16 * u);
    g.save();
    g.translate(30 * u, 60 * u);
    g.rotate(-0.6);
    rr(g, -6 * u, -16 * u, 12 * u, 28 * u, 6 * u);
    g.restore();
  },
  // ally, companion, crew: two figures
  ally: (g, u) => {
    g.beginPath(); g.arc(64 * u, 28 * u, 13 * u, 0, Math.PI * 2); g.fill();
    rr(g, 46 * u, 46 * u, 38 * u, 40 * u, 18 * u);
    cut(g, () => { g.beginPath(); g.arc(38 * u, 36 * u, 18 * u, 0, Math.PI * 2); g.fill(); rr(g, 10 * u, 54 * u, 56 * u, 46 * u, 24 * u); });
    g.beginPath(); g.arc(38 * u, 36 * u, 14 * u, 0, Math.PI * 2); g.fill();
    rr(g, 14 * u, 58 * u, 48 * u, 34 * u, 20 * u);
  },
  // left: a broad arrow
  left: (g, u) => poly(g, u, [[8, 50], [48, 12], [48, 34], [90, 34], [90, 66], [48, 66], [48, 88]]),
  // right: a broad arrow
  right: (g, u) => poly(g, u, [[92, 50], [52, 12], [52, 34], [10, 34], [10, 66], [52, 66], [52, 88]]),
  // breathe: air bubbles rising
  breathe: (g, u) => {
    g.strokeStyle = '#ffffff';
    g.lineWidth = 8 * u;
    for (const [x, y, r] of [[40, 64, 22], [70, 34, 13], [44, 18, 8]]) { g.beginPath(); g.arc(x * u, y * u, r * u, 0, Math.PI * 2); g.stroke(); }
  },
  // stroke, swim: an arm's arc over the waves
  stroke: (g, u) => {
    g.strokeStyle = '#ffffff';
    g.lineWidth = 9 * u;
    g.lineCap = 'round';
    g.beginPath(); g.arc(50 * u, 54 * u, 32 * u, Math.PI * 1.05, Math.PI * 1.8); g.stroke();
    poly(g, u, [[86, 46], [62, 22], [86, 18]]);
    for (const y of [70, 86]) {
      g.beginPath();
      for (let x = 10; x <= 90; x += 2) { const yy = y + Math.sin((x / 80) * Math.PI * 3) * 5; if (x === 10) g.moveTo(x * u, yy * u); else g.lineTo(x * u, yy * u); }
      g.stroke();
    }
  },
  // manual: a skateboard tipped up on its back wheels
  manual: (g, u) => {
    g.save();
    g.translate(52 * u, 50 * u);
    g.rotate(-0.38);
    rr(g, -42 * u, -8 * u, 84 * u, 14 * u, 7 * u);
    for (const x of [-24, 24]) { g.beginPath(); g.arc(x * u, 15 * u, 9 * u, 0, Math.PI * 2); g.fill(); }
    g.restore();
    rr(g, 8 * u, 86 * u, 84 * u, 8 * u, 4 * u);
  },
  // stun: a burst
  stun: (g, u) => {
    const pts: number[][] = [];
    for (let i = 0; i < 16; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 8, r = i % 2 ? 22 : 42;
      pts.push([50 + Math.cos(a) * r, 50 + Math.sin(a) * r]);
    }
    poly(g, u, pts);
    cut(g, () => { g.beginPath(); g.arc(50 * u, 50 * u, 12 * u, 0, Math.PI * 2); g.fill(); });
  },
  // drop, release: a ring letting go of an arrow down
  drop: (g, u) => {
    g.strokeStyle = '#ffffff';
    g.lineWidth = 8 * u;
    g.beginPath(); g.arc(50 * u, 18 * u, 10 * u, 0, Math.PI * 2); g.stroke();
    rr(g, 42 * u, 34 * u, 16 * u, 26 * u, 4 * u);
    poly(g, u, [[24, 56], [76, 56], [50, 84]]);
    for (const x of [14, 86]) line(g, u, 7, [[x, 70], [x, 88]]);
  },
  // launch, plunger: a spring that shoots up
  launch: (g, u) => {
    poly(g, u, [[50, 6], [76, 32], [24, 32]]);
    rr(g, 20 * u, 38 * u, 60 * u, 10 * u, 5 * u);
    g.strokeStyle = '#ffffff';
    line(g, u, 6, [[50, 48], [32, 55], [68, 62], [32, 69], [68, 76], [50, 82]]);
    rr(g, 26 * u, 82 * u, 48 * u, 10 * u, 5 * u);
  },
  // nudge, shake the table: the machine knocked aslant, shake marks on both sides
  nudge: (g, u) => {
    g.save();
    g.translate(50 * u, 52 * u);
    g.rotate(-0.2);
    rr(g, -19 * u, -36 * u, 38 * u, 72 * u, 9 * u);
    cut(g, () => {
      g.beginPath(); g.arc(0, -14 * u, 7 * u, 0, Math.PI * 2); g.fill();
      for (const k of [-1, 1]) {
        g.save();
        g.translate(k * 8 * u, 18 * u);
        g.rotate(k * -0.45);
        rr(g, -7 * u, -2.5 * u, 14 * u, 5 * u, 2.5 * u);
        g.restore();
      }
    });
    g.restore();
    g.strokeStyle = '#ffffff';
    line(g, u, 6, [[18, 28], [10, 38], [18, 48], [10, 58], [18, 68]]);
    line(g, u, 6, [[82, 32], [90, 42], [82, 52], [90, 62], [82, 72]]);
  },
  // kick, shoot at goal: a ball flying off with speed lines behind it
  kick: (g, u) => {
    g.beginPath(); g.arc(62 * u, 50 * u, 28 * u, 0, Math.PI * 2); g.fill();
    const pent = (cx: number, cy: number, r: number, rot: number) => {
      g.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = rot + (i * Math.PI * 2) / 5;
        if (i) g.lineTo((cx + Math.cos(a) * r) * u, (cy + Math.sin(a) * r) * u);
        else g.moveTo((cx + Math.cos(a) * r) * u, (cy + Math.sin(a) * r) * u);
      }
      g.closePath();
      g.fill();
    };
    cut(g, () => {
      pent(62, 50, 9.5, -Math.PI / 2);
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        pent(62 + Math.cos(a) * 25, 50 + Math.sin(a) * 25, 8, a + Math.PI / 5);
      }
    });
    rr(g, 10 * u, 30 * u, 20 * u, 7 * u, 3.5 * u);
    rr(g, 8 * u, 46.5 * u, 18 * u, 7 * u, 3.5 * u);
    rr(g, 10 * u, 63 * u, 20 * u, 7 * u, 3.5 * u);
  },
  // undo, take a move back: an arrow curling back to the left
  undo: (g, u) => {
    g.lineWidth = 11 * u;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(54 * u, 56 * u, 26 * u, Math.PI * 1.08, Math.PI * 0.62, false);
    g.stroke();
    poly(g, u, [[8, 44], [36, 22], [40, 54]]);
  },
  // hint: a light bulb with its screw base and a few rays
  hint: (g, u) => {
    g.beginPath(); g.arc(50 * u, 40 * u, 24 * u, Math.PI * 0.78, Math.PI * 2.22); g.lineTo(60 * u, 70 * u); g.lineTo(40 * u, 70 * u); g.closePath(); g.fill();
    rr(g, 38 * u, 74 * u, 24 * u, 6 * u, 3 * u);
    rr(g, 41 * u, 83 * u, 18 * u, 6 * u, 3 * u);
    cut(g, () => { g.lineWidth = 4 * u; g.lineCap = 'round'; g.beginPath(); g.arc(50 * u, 40 * u, 13 * u, Math.PI * 1.1, Math.PI * 1.55); g.stroke(); });
    line(g, u, 5, [[50, 4], [50, 10]]);
    line(g, u, 5, [[16, 18], [20, 22]]);
    line(g, u, 5, [[84, 18], [80, 22]]);
    line(g, u, 5, [[8, 42], [14, 42]]);
    line(g, u, 5, [[92, 42], [86, 42]]);
  },
  // restart, play the level again: an arrow going round a small play triangle
  restart: (g, u) => {
    const cx = 50, cy = 52, r = 34, a0 = -0.3 * Math.PI;
    g.strokeStyle = '#ffffff';
    g.lineWidth = 9 * u;
    g.lineCap = 'round';
    g.beginPath(); g.arc(cx * u, cy * u, r * u, a0 - 1.62 * Math.PI, a0); g.stroke();
    // the arrowhead at the arc's end, pointing on round (clockwise)
    const px = cx + r * Math.cos(a0), py = cy + r * Math.sin(a0);
    const dx = -Math.sin(a0), dy = Math.cos(a0);
    const nx = -dy, ny = dx;
    poly(g, u, [[px + dx * 15, py + dy * 15], [px - dx * 5 + nx * 14, py - dy * 5 + ny * 14], [px - dx * 5 - nx * 14, py - dy * 5 - ny * 14]]);
    poly(g, u, [[43, 40], [63, 52], [43, 64]]);
  },
  // give up: a white flag waving on its pole
  giveup: (g, u) => {
    rr(g, 22 * u, 10 * u, 8 * u, 82 * u, 4 * u);
    g.beginPath();
    g.moveTo(30 * u, 14 * u);
    g.bezierCurveTo(48 * u, 6 * u, 60 * u, 22 * u, 84 * u, 14 * u);
    g.lineTo(84 * u, 52 * u);
    g.bezierCurveTo(60 * u, 60 * u, 48 * u, 44 * u, 30 * u, 52 * u);
    g.closePath();
    g.fill();
  },
  // auto finish, play out by itself: a fast-forward of two arrows and an end bar
  auto: (g, u) => {
    poly(g, u, [[10, 22], [44, 50], [10, 78]]);
    poly(g, u, [[44, 22], [78, 50], [44, 78]]);
    rr(g, 80 * u, 22 * u, 10 * u, 56 * u, 4 * u);
  },
  // home, end the day: a house with a pitched roof, a chimney and a door
  home: (g, u) => {
    poly(g, u, [[50, 10], [92, 48], [80, 48], [80, 90], [20, 90], [20, 48], [8, 48]]);
    rr(g, 66 * u, 16 * u, 11 * u, 22 * u, 2 * u);
    cut(g, () => { rr(g, 41 * u, 60 * u, 18 * u, 30 * u, 4 * u); });
  },
  // shop, buy: a stall with a scalloped awning over its counter
  shop: (g, u) => {
    g.beginPath();
    g.moveTo(10 * u, 30 * u); g.lineTo(18 * u, 10 * u); g.lineTo(82 * u, 10 * u); g.lineTo(90 * u, 30 * u);
    for (let i = 4; i >= 0; i--) g.arc((18 + i * 16) * u, 30 * u, 8 * u, 0, Math.PI);
    g.closePath();
    g.fill();
    rr(g, 16 * u, 44 * u, 8 * u, 46 * u, 2 * u);
    rr(g, 76 * u, 44 * u, 8 * u, 46 * u, 2 * u);
    rr(g, 10 * u, 62 * u, 80 * u, 12 * u, 3 * u);
    g.beginPath(); g.arc(38 * u, 56 * u, 7 * u, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(56 * u, 55 * u, 8 * u, 0, Math.PI * 2); g.fill();
  },
  // tasks, the goals and orders: a clipboard with its clip and three ticked lines
  tasks: (g, u) => {
    rr(g, 16 * u, 12 * u, 68 * u, 82 * u, 9 * u);
    cut(g, () => {
      rr(g, 34 * u, 6 * u, 32 * u, 16 * u, 5 * u);
      for (let i = 0; i < 3; i++) {
        const y = 38 + i * 19;
        g.lineWidth = 5 * u; g.lineCap = 'round'; g.lineJoin = 'round';
        g.beginPath(); g.moveTo(26 * u, y * u); g.lineTo(31 * u, (y + 5) * u); g.lineTo(39 * u, (y - 5) * u); g.stroke();
        rr(g, 46 * u, (y - 3) * u, 28 * u, 6 * u, 3 * u);
      }
    });
    rr(g, 38 * u, 4 * u, 24 * u, 14 * u, 4 * u);
  },
  // sort into runs (1-2-3): three tiles rising like a staircase, with one, two and three pips
  runs: (g, u) => {
    for (let i = 0; i < 3; i++) {
      const x = 8 + i * 30, y = 44 - i * 18;
      rr(g, x * u, y * u, 26 * u, 48 * u, 6 * u);
      cut(g, () => {
        for (let k = 0; k <= i; k++) {
          g.beginPath(); g.arc((x + 13) * u, (y + 24 + (k - i / 2) * 12) * u, 5 * u, 0, Math.PI * 2); g.fill();
        }
      });
    }
  },
  // sort into pairs (sets): two alike tiles side by side, the same pips, a bracket under them
  pairs: (g, u) => {
    for (const x of [16, 52]) {
      rr(g, x * u, 10 * u, 32 * u, 54 * u, 7 * u);
      cut(g, () => {
        for (const y of [27, 47]) { g.beginPath(); g.arc((x + 16) * u, y * u, 6 * u, 0, Math.PI * 2); g.fill(); }
      });
    }
    g.strokeStyle = '#ffffff';
    line(g, u, 7, [[18, 74], [18, 86], [82, 86], [82, 74]]);
  },
  // discard, throw a tile or card away: a tile flying off to the side, speed lines behind it
  discard: (g, u) => {
    g.save();
    g.translate(62 * u, 50 * u);
    g.rotate(0.38);
    rr(g, -21 * u, -30 * u, 42 * u, 60 * u, 8 * u);
    cut(g, () => { g.beginPath(); g.arc(0, 0, 9 * u, 0, Math.PI * 2); g.fill(); });
    g.restore();
    rr(g, 8 * u, 32 * u, 22 * u, 8 * u, 4 * u);
    rr(g, 4 * u, 48 * u, 22 * u, 8 * u, 4 * u);
    rr(g, 8 * u, 64 * u, 22 * u, 8 * u, 4 * u);
  },
  // finish, go out, declare the win: a crown with a gem
  finish: (g, u) => {
    poly(g, u, [[12, 76], [12, 32], [32, 52], [50, 22], [68, 52], [88, 32], [88, 76]]);
    for (const [x, y] of [[12, 28], [50, 18], [88, 28]]) { g.beginPath(); g.arc(x * u, y * u, 7 * u, 0, Math.PI * 2); g.fill(); }
    rr(g, 12 * u, 80 * u, 76 * u, 12 * u, 5 * u);
    cut(g, () => poly(g, u, [[50, 50], [58, 61], [50, 72], [42, 61]]));
  },
  // go, start what was planned: a bold play triangle with rounded corners
  go: (g, u) => {
    g.lineJoin = 'round';
    g.lineWidth = 12 * u;
    g.beginPath(); g.moveTo(30 * u, 18 * u); g.lineTo(80 * u, 50 * u); g.lineTo(30 * u, 82 * u); g.closePath();
    g.fill(); g.stroke();
  },
  // sail, open or close the balloon sail: the big sail bellying out from the mast over the hull
  sail: (g, u) => {
    rr(g, 26 * u, 10 * u, 7 * u, 66 * u, 3 * u);
    g.beginPath(); g.moveTo(38 * u, 12 * u);
    g.bezierCurveTo(74 * u, 12 * u, 94 * u, 36 * u, 86 * u, 66 * u);
    g.bezierCurveTo(72 * u, 56 * u, 54 * u, 58 * u, 38 * u, 68 * u);
    g.closePath(); g.fill();
    cut(g, () => {
      g.lineWidth = 5 * u;
      for (const [x, y, e] of [[56, 40, 52], [74, 44, 70]]) { g.beginPath(); g.moveTo(38 * u, 12 * u); g.quadraticCurveTo(x * 1.06 * u, 22 * u, e * u, (y + 18) * u); g.stroke(); }
    });
    g.beginPath(); g.moveTo(10 * u, 78 * u); g.lineTo(88 * u, 78 * u); g.quadraticCurveTo(80 * u, 93 * u, 66 * u, 93 * u); g.lineTo(28 * u, 93 * u); g.quadraticCurveTo(15 * u, 92 * u, 10 * u, 78 * u); g.closePath(); g.fill();
  },
  // pit, call a pit stop: a wheel on its hub with a wrench laid across it
  pit: (g, u) => {
    g.lineWidth = 15 * u;
    g.beginPath(); g.arc(44 * u, 44 * u, 29 * u, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(44 * u, 44 * u, 9 * u, 0, Math.PI * 2); g.fill();
    const wrench = (w: number): void => {
      g.save(); g.translate(70 * u, 70 * u); g.rotate(-Math.PI / 4);
      g.lineWidth = w * u; g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, -20 * u); g.lineTo(0, 24 * u); g.stroke();
      g.beginPath(); g.arc(0, -27 * u, 9 * u, -Math.PI * 0.22, Math.PI * 1.22); g.stroke();
      g.restore();
    };
    cut(g, () => wrench(22));
    wrench(11);
  },
};

/**
 * Paints `icon` white, centred in a `size` x `size` box at the canvas origin, with a soft dark
 * shadow so it reads on any button colour.
 */
export function paintTouchIcon(c: CanvasRenderingContext2D, icon: TouchIcon, size: number): void {
  const tmp = document.createElement('canvas');
  tmp.width = tmp.height = Math.ceil(size);
  const g = tmp.getContext('2d')!;
  g.fillStyle = '#ffffff';
  g.strokeStyle = '#ffffff';
  GLYPHS[icon](g, size / 100);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.35)';
  c.shadowBlur = size * 0.04;
  c.shadowOffsetY = size * 0.02;
  c.drawImage(tmp, 0, 0);
  c.restore();
}

/** A Phaser texture of `icon` at `size` px (made once per icon and size); returns its key. */
export function touchIconTexture(scene: Phaser.Scene, icon: TouchIcon, size: number): string {
  const s = Math.round(size);
  const key = `touch-icon-${icon}-${s}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, s, s)!;
  paintTouchIcon(tex.getContext(), icon, s);
  tex.refresh();
  return key;
}
