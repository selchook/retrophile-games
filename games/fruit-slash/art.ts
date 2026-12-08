import Phaser from 'phaser';

/** Fruit kinds drawn procedurally (no fitting Kenney fruit sprites exist). */
export interface FruitKind {
  key: string;
  r: number;          // radius in px
  skin: number;
  skinDark: number;
  flesh: number;
  rind: number;
  seed: number;
  juice: number;
  pts: number;
}

export const FRUITS: FruitKind[] = [
  { key: 'melon', r: 66, skin: 0x2f9e44, skinDark: 0x1b6b2c, flesh: 0xff4d5e, rind: 0xd8f5c0, seed: 0x1a1a1a, juice: 0xff4d5e, pts: 10 },
  { key: 'orange', r: 50, skin: 0xff9f1c, skinDark: 0xe07b00, flesh: 0xffc04d, rind: 0xfff1d0, seed: 0xffe8a8, juice: 0xffa62b, pts: 10 },
  { key: 'apple', r: 48, skin: 0xe02a2a, skinDark: 0x9e1515, flesh: 0xfff3c4, rind: 0xffffff, seed: 0x5a3010, juice: 0xfff0a8, pts: 10 },
  { key: 'lemon', r: 46, skin: 0xffe03d, skinDark: 0xd9b400, flesh: 0xfff38a, rind: 0xffffe0, seed: 0xfffbd0, juice: 0xfff35c, pts: 10 },
  { key: 'kiwi', r: 44, skin: 0x8a5a2b, skinDark: 0x5e3a18, flesh: 0x8fd14f, rind: 0xd9f2b0, seed: 0x111111, juice: 0x9be35a, pts: 10 },
  { key: 'plum', r: 42, skin: 0x8e3fd1, skinDark: 0x5c1f96, flesh: 0xf2d16b, rind: 0xffe9a8, seed: 0x7a4b1d, juice: 0xc77dff, pts: 10 },
];

export const ICE: FruitKind = { key: 'ice', r: 46, skin: 0x5ee8ff, skinDark: 0x1f9fd1, flesh: 0xd8faff, rind: 0xffffff, seed: 0x9fe8ff, juice: 0xbff4ff, pts: 20 };
export const STAR: FruitKind = { key: 'star', r: 48, skin: 0xffd23f, skinDark: 0xe0a800, flesh: 0xfff6c0, rind: 0xffffff, seed: 0xffb000, juice: 0xffe066, pts: 50 };

function fruitWhole(g: Phaser.GameObjects.Graphics, f: FruitKind): void {
  const r = f.r, c = r + 4;
  g.clear();
  // drop shadow
  g.fillStyle(0x000000, 0.25).fillCircle(c + 4, c + 6, r);
  if (f.key === 'lemon') {
    g.fillStyle(f.skinDark).fillEllipse(c, c, r * 2.1, r * 1.7);
    g.fillStyle(f.skin).fillEllipse(c - 2, c - 3, r * 1.95, r * 1.55);
    g.fillStyle(f.skinDark).fillCircle(c + r - 2, c, 6);
    g.fillStyle(f.skinDark).fillCircle(c - r + 2, c, 6);
  } else {
    g.fillStyle(f.skinDark).fillCircle(c, c, r);
    g.fillStyle(f.skin).fillCircle(c - 3, c - 4, r - 4);
  }
  if (f.key === 'melon') {
    for (let k = -2; k <= 2; k++) {
      const x = c + k * 24;
      const h = Math.sqrt(Math.max(0, r * r - (k * 24) ** 2)) - 6;
      g.lineStyle(8, f.skinDark, 0.9).lineBetween(x, c - h, x + (k % 2 ? 6 : -6), c + h);
    }
  }
  if (f.key === 'orange') {
    g.fillStyle(f.skinDark, 0.5);
    for (let k = 0; k < 26; k++) {
      const a = k * 2.4, d = (k * 7) % (r - 12);
      g.fillCircle(c + Math.cos(a) * d, c + Math.sin(a) * d, 2);
    }
    g.fillStyle(0x3a7d1e).fillEllipse(c + 4, c - r + 6, 18, 9);
  }
  if (f.key === 'apple') {
    g.lineStyle(6, 0x5a3010, 1).lineBetween(c, c - r + 8, c + 6, c - r - 2);
    g.fillStyle(0x3fa34d).fillEllipse(c + 18, c - r + 4, 26, 12);
  }
  if (f.key === 'kiwi') {
    g.fillStyle(0x5e3a18, 0.6);
    for (let k = 0; k < 40; k++) {
      const a = k * 2.1, d = (k * 11) % (r - 6);
      g.fillRect(c + Math.cos(a) * d, c + Math.sin(a) * d, 2, 3);
    }
  }
  if (f.key === 'plum') {
    g.lineStyle(3, f.skinDark, 0.8).beginPath();
    g.arc(c + 10, c, r - 10, -1.9, 1.9);
    g.strokePath();
    g.lineStyle(5, 0x5a3010, 1).lineBetween(c, c - r + 6, c - 4, c - r - 4);
  }
  if (f.key === 'ice') {
    g.lineStyle(5, 0xffffff, 0.95);
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI) / 3;
      g.lineBetween(c - Math.cos(a) * (r - 12), c - Math.sin(a) * (r - 12), c + Math.cos(a) * (r - 12), c + Math.sin(a) * (r - 12));
    }
    g.fillStyle(0xffffff).fillCircle(c, c, 7);
  }
  if (f.key === 'star') {
    const pts: Phaser.Math.Vector2[] = [];
    for (let k = 0; k < 10; k++) {
      const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.35 : r * 0.72;
      pts.push(new Phaser.Math.Vector2(c + Math.cos(a) * rr, c + Math.sin(a) * rr));
    }
    g.fillStyle(0xffffff, 0.9).fillPoints(pts, true);
  }
  // highlight
  g.fillStyle(0xffffff, 0.35).fillEllipse(c - r * 0.38, c - r * 0.42, r * 0.55, r * 0.32);
  g.fillStyle(0xffffff, 0.6).fillCircle(c - r * 0.5, c - r * 0.5, 4);
}

/** Half fruit: dome of skin on top, the cut face (rind + flesh + seeds) along the flat bottom edge. */
function fruitHalf(g: Phaser.GameObjects.Graphics, f: FruitKind): void {
  const r = f.r, c = r + 4, base = r + 4;
  g.clear();
  g.fillStyle(f.skinDark).slice(c, base, r, Math.PI, 0, false).fillPath();
  g.fillStyle(f.rind).slice(c, base, r - 6, Math.PI, 0, false).fillPath();
  g.fillStyle(f.flesh).slice(c, base, r - 12, Math.PI, 0, false).fillPath();
  g.fillStyle(f.seed);
  if (f.key === 'melon') for (let k = 0; k < 9; k++) {
    const a = Math.PI + 0.3 + k * 0.33, d = r * 0.55 + (k % 2) * 8;
    g.fillEllipse(c + Math.cos(a) * d, base + Math.sin(a) * d, 6, 10);
  }
  else if (f.key === 'kiwi') {
    g.fillStyle(0xf4ffe0).slice(c, base, r * 0.28, Math.PI, 0, false).fillPath();
    g.fillStyle(f.seed);
    for (let k = 0; k < 10; k++) {
      const a = Math.PI + 0.15 + k * 0.31;
      g.fillCircle(c + Math.cos(a) * r * 0.42, base + Math.sin(a) * r * 0.42, 2.5);
    }
  } else if (f.key === 'orange' || f.key === 'lemon') {
    g.lineStyle(3, f.rind, 0.9);
    for (let k = 1; k < 6; k++) {
      const a = Math.PI + (k * Math.PI) / 6;
      g.lineBetween(c, base, c + Math.cos(a) * (r - 12), base + Math.sin(a) * (r - 12));
    }
  } else if (f.key === 'apple' || f.key === 'plum') {
    g.fillEllipse(c - 9, base - 12, 7, 12);
    g.fillEllipse(c + 9, base - 12, 7, 12);
  } else {
    g.fillStyle(f.seed).fillCircle(c, base - r * 0.3, 6);
  }
  // juicy edge line
  g.fillStyle(0xffffff, 0.35).fillRect(c - r + 8, base - 4, (r - 8) * 2, 3);
}

export function makeFruitTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('fruit-melon')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  for (const f of [...FRUITS, ICE, STAR]) {
    const size = (f.r + 4) * 2 + 8;
    fruitWhole(g, f);
    g.generateTexture(`fruit-${f.key}`, size, size);
    fruitHalf(g, f);
    g.generateTexture(`half-${f.key}`, (f.r + 4) * 2, f.r + 6);
  }
  // blade tip for the keyboard cursor
  g.clear();
  g.fillStyle(0x3ee6ff, 0.35).fillCircle(24, 24, 22);
  g.fillStyle(0xffffff, 1).fillCircle(24, 24, 8);
  g.lineStyle(3, 0xffffff, 0.9).strokeCircle(24, 24, 16);
  g.generateTexture('blade', 48, 48);
  // fuse spark
  g.clear();
  g.fillStyle(0xffffff, 1).fillCircle(5, 5, 5);
  g.generateTexture('spark', 10, 10);
  // miss marks
  g.clear();
  g.lineStyle(10, 0x000000, 0.6).lineBetween(8, 8, 44, 44).lineBetween(44, 8, 8, 44);
  g.lineStyle(6, 0xffffff, 1).lineBetween(8, 8, 44, 44).lineBetween(44, 8, 8, 44);
  g.generateTexture('xmark', 52, 52);
  g.destroy();
}

// ---------------------------------------------------------------- the board's view
// Shared by the Play scene and the menu's attract mode (demo.ts): the chopping board, a tossed
// item's sprite and arc, a sliced fruit's halves, streak and juice splat, and the blade's trail.
// The rules (waves, bombs, misses, scoring) stay in PlayScene.ts.

export const BOARD_W = 720;
export const BOARD_H = 1280;
/** Gravity, px/s². */
export const G = 1500;
/** How long trail points live, ms. */
export const TRAIL_MS = 140;

export interface Pt { x: number; y: number; t: number }
export interface Piece { img: Phaser.GameObjects.Image; vx: number; vy: number; spin: number }

/** The chopping board behind the round: dark wooden planks with grain and knots, darker top and bottom. */
export function drawBoard(scene: Phaser.Scene, depth: number): void {
  const W = BOARD_W, H = BOARD_H;
  const g = scene.add.graphics().setDepth(depth);
  const plank = 120;
  for (let i = 0; i * plank < W; i++) {
    g.fillStyle(i % 2 ? 0x4a2c17 : 0x412612).fillRect(i * plank, 0, plank, H);
    g.fillStyle(0x2a170b).fillRect(i * plank, 0, 5, H);
    g.fillStyle(0x5a3820, 0.5).fillRect(i * plank + 5, 0, 3, H);
    // grain and knots
    for (let k = 0; k < 7; k++) {
      const y = ((i * 397 + k * 211) % H);
      g.fillStyle(0x2f1a0c, 0.45).fillRect(i * plank + 20 + ((k * 37) % 70), y, 4, 60 + (k * 23) % 90);
    }
    g.fillStyle(0x2a170b, 0.7).fillEllipse(i * plank + 60, (i * 523) % H + 80, 22, 34);
  }
  // vignette
  g.fillStyle(0x000000, 0.35).fillRect(0, 0, W, 90);
  g.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0.55, 0.55, 0, 0).fillRect(0, 0, W, 260);
  g.fillGradientStyle(0x000000, 0x000000, 0x000000, 0x000000, 0, 0, 0.6, 0.6).fillRect(0, H - 300, W, 300);
}

/**
 * A toss from below the board at x0 up to the given apex, landing near `target` (x) when it falls
 * back to the start height: the start y and the velocity.
 */
export function toss(r: number, x0: number, apex: number, target: number): { y0: number; vx: number; vy: number } {
  const y0 = BOARD_H + r + 10;
  const vy = -Math.sqrt(2 * G * (y0 - apex));
  const T = (2 * -vy) / G;
  return { y0, vx: (target - x0) / T, vy };
}

/** A tossed item's sprite: a fruit, or a dark bomb with a pulsing red glow and a sparking fuse. */
export function itemSprite(scene: Phaser.Scene, kind: FruitKind | null, x0: number, y0: number, depth: number): {
  img: Phaser.GameObjects.Image; glow?: Phaser.GameObjects.Image; fuse?: Phaser.GameObjects.Particles.ParticleEmitter;
} {
  const img = scene.add.image(x0, y0, kind ? `fruit-${kind.key}` : 'bomb').setDepth(depth);
  if (!kind) {
    img.setDisplaySize(104, 104).setTint(0x3a3a46);
    const glow = scene.add.image(x0, y0, 'glow').setDepth(depth - 1).setTint(0xff2a2a).setScale(0.32).setAlpha(0.9).setBlendMode('ADD');
    scene.tweens.add({ targets: glow, scale: 0.42, alpha: 0.35, duration: 220, yoyo: true, repeat: -1 });
    const fuse = scene.add.particles(0, 0, 'spark', {
      speed: { min: 40, max: 140 }, angle: { min: 200, max: 340 }, scale: { start: 1.1, end: 0 },
      lifespan: 260, frequency: 30, tint: [0xffd23f, 0xff7a1a, 0xffffff], blendMode: 'ADD',
    }).setDepth(depth + 1);
    return { img, glow, fuse };
  }
  if (kind === STAR || kind === ICE) {
    return { img, glow: scene.add.image(x0, y0, 'glow').setDepth(depth - 1).setTint(kind.skin).setScale(0.35).setAlpha(0.6).setBlendMode('ADD') };
  }
  return { img };
}

/** Where a spinning bomb's fuse sparks: at its top, turned with it. */
export function fusePoint(img: Phaser.GameObjects.Image): { x: number; y: number } {
  const a = img.rotation - 0.75;
  return { x: img.x + Math.cos(a - Math.PI / 2) * 46, y: img.y + Math.sin(a - Math.PI / 2) * 46 };
}

/**
 * A fruit cut at (x, y) along the angle `ang`: two halves fly apart across the cut line (returned
 * for the caller to move), a white streak flashes along the cut and a juice splat fades on the
 * board. `depth` is the halves' depth; the streak sits 40 above, the splat 20 below.
 */
export function splitFruit(scene: Phaser.Scene, k: FruitKind, x: number, y: number, ang: number, vx: number, vy: number, depth: number, spin: () => number): Piece[] {
  const pieces: Piece[] = [];
  const nx = Math.sin(ang), ny = -Math.cos(ang);
  for (const s of [1, -1]) {
    const img = scene.add.image(x, y, `half-${k.key}`).setOrigin(0.5, 1).setDepth(depth).setRotation(ang + (s < 0 ? Math.PI : 0));
    pieces.push({ img, vx: vx * 0.6 + nx * s * 170, vy: Math.min(vy, 0) * 0.4 + ny * s * 170 - 120, spin: s * spin() });
  }
  const streak = scene.add.rectangle(x, y, k.r * 3, 7, 0xffffff).setRotation(ang).setDepth(depth + 40).setScale(0.2, 1);
  scene.tweens.add({ targets: streak, scaleX: 1, alpha: 0, duration: 220, onComplete: () => streak.destroy() });
  const splat = scene.add.image(x, y, 'splat').setTint(k.juice).setScale(0.22 + k.r / 400).setAlpha(0.75).setRotation(Math.floor(Math.random() * 7)).setDepth(depth - 20);
  scene.tweens.add({ targets: splat, alpha: 0, delay: 2200, duration: 1600, onComplete: () => splat.destroy() });
  return pieces;
}

/** Ages out the trail's old points and paints the blade's glowing trail (cyan glow, white core). */
export function paintTrail(g: Phaser.GameObjects.Graphics, trail: Pt[], now: number): void {
  while (trail.length && now - trail[0].t > TRAIL_MS) trail.shift();
  g.clear();
  const n = trail.length;
  if (n < 2) return;
  for (let i = 1; i < n; i++) {
    const a = trail[i - 1], b = trail[i];
    const f = i / (n - 1);
    g.lineStyle(10 + 22 * f, 0x3ee6ff, 0.22 * f).lineBetween(a.x, a.y, b.x, b.y);
    g.lineStyle(4 + 10 * f, 0xbff8ff, 0.55 * f).lineBetween(a.x, a.y, b.x, b.y);
    g.lineStyle(2 + 4 * f, 0xffffff, f).lineBetween(a.x, a.y, b.x, b.y);
  }
  const tip = trail[n - 1];
  g.fillStyle(0xffffff, 0.9).fillCircle(tip.x, tip.y, 6);
}

/** Distance from a point to a segment. */
export function distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
  const dx = x2 - x1, dy = y2 - y1;
  const l2 = dx * dx + dy * dy;
  let k = l2 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0;
  k = Math.max(0, Math.min(1, k));
  return Math.hypot(px - (x1 + k * dx), py - (y1 + k * dy));
}
