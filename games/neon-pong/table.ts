import Phaser from 'phaser';

// The neon table, shared by the Play scene and the menu's attract-mode demo (demo.ts): the
// field's measures, the grid with its glowing side walls and dashed centre line, the two paddles
// with their glows, the ball with its glow and spark trail, the ball's flight between the walls
// (spin curves it) and where it will cross a line.

export const L = 24, R = 696, TOP_GOAL = 120, BOT_GOAL = 1210;
export const ME_Y = 1110, AI_Y = 210, PW = 170, PH = 40, BALL_R = 17;

/** The grid, the cyan side walls and the pink centre line and circle at `mid`, from y 90 down. */
export function drawTable(g: Phaser.GameObjects.Graphics, mid: number, height: number): void {
  g.lineStyle(2, 0x2b1660, 0.7);
  for (let x = L; x <= R; x += 48) g.lineBetween(x, 90, x, height);
  for (let y = 90; y <= height; y += 48) g.lineBetween(L, y, R, y);
  const glowLine = (color: number, x1: number, y1: number, x2: number, y2: number) => {
    g.lineStyle(14, color, 0.15).lineBetween(x1, y1, x2, y2);
    g.lineStyle(6, color, 0.5).lineBetween(x1, y1, x2, y2);
    g.lineStyle(2, 0xffffff, 0.9).lineBetween(x1, y1, x2, y2);
  };
  glowLine(0x3ee6ff, L, 90, L, height);
  glowLine(0x3ee6ff, R, 90, R, height);
  g.lineStyle(4, 0xff4fa3, 0.45);
  for (let x = L + 10; x < R; x += 44) g.lineBetween(x, mid, x + 22, mid);
  g.lineStyle(4, 0xff4fa3, 0.25).strokeCircle(360, mid, 90);
}

export interface TableView {
  me: Phaser.GameObjects.Image;
  ai: Phaser.GameObjects.Image;
  meGlow: Phaser.GameObjects.Image;
  aiGlow: Phaser.GameObjects.Image;
  ball: Phaser.GameObjects.Image;
  ballGlow: Phaser.GameObjects.Image;
  trail: Phaser.GameObjects.Particles.ParticleEmitter;
}

/** The paddles (the player's cyan at the bottom, the CPU's pink at the top), the ball and its trail. */
export function makePieces(scene: Phaser.Scene, mid: number, depth = 0): TableView {
  const trail = scene.add.particles(0, 0, 'spark', {
    lifespan: 320, scale: { start: 0.16, end: 0 }, alpha: { start: 0.7, end: 0 }, frequency: -1, blendMode: 'ADD',
  }).setDepth(depth + 4);
  const aiGlow = scene.add.image(360, AI_Y, 'glow').setDisplaySize(PW * 1.5, PH * 3).setTint(0xff2266).setAlpha(0.45).setBlendMode('ADD').setDepth(depth);
  const meGlow = scene.add.image(360, ME_Y, 'glow').setDisplaySize(PW * 1.5, PH * 3).setTint(0x22ccff).setAlpha(0.45).setBlendMode('ADD').setDepth(depth);
  const ai = scene.add.image(360, AI_Y, 'paddle-ai').setDisplaySize(PW, PH).setDepth(depth + 5);
  const me = scene.add.image(360, ME_Y, 'paddle-me').setDisplaySize(PW, PH).setDepth(depth + 5);
  const ballGlow = scene.add.image(360, mid, 'glow').setDisplaySize(90, 90).setTint(0xffd23f).setAlpha(0.5).setBlendMode('ADD').setDepth(depth + 5);
  const ball = scene.add.image(360, mid, 'ball').setDisplaySize(BALL_R * 2, BALL_R * 2).setDepth(depth + 6);
  return { me, ai, meGlow, aiGlow, ball, ballGlow, trail };
}

/** Where a ball at (bx, by) flying (vx, vy) crosses y, with wall bounces (spin ignored). */
export function predictX(bx: number, by: number, vx: number, vy: number, y: number): number {
  if (vy === 0) return 360;
  const tt = (y - by) / vy;
  if (tt < 0) return 360;
  const span = R - L - BALL_R * 2;
  let x = bx - L - BALL_R + vx * tt;
  x = ((x % (2 * span)) + 2 * span) % (2 * span);
  if (x > span) x = 2 * span - x;
  return x + L + BALL_R;
}
