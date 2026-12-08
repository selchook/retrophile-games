import Phaser from 'phaser';
import { hudChip, HudChip, txt, t, getBest, currentGame, HUD_MARGIN, HUD_ROW2_Y, HUD_GAP } from '@core';
import { RIGHTEOUS } from '@core/fonts/righteous';
import { type FieldFrame } from './frame';
import { PALETTE, LEVEL_EVERY } from './gates';

// Landscape only: the night beside the framed field (frame.ts) and the side panels. Left: the
// score, stars and level chips and the NEXT LEVEL card (a pip per gate of the level, lit as they
// are cleared). Right: the lives and pause button (the core's), the best and the YOUR COLOUR card
// (the ball in its colour over the four gate colours, the current one ringed). They only show what
// the run already tracks; nothing here changes the play.

const D = -40;            // under the HUD chips, over nothing: the screen camera draws only these
const ui = <T extends Phaser.GameObjects.GameObject>(o: T): T => (o as T & { setScrollFactor(n: number): T }).setScrollFactor(0).setData('ui', true);
const righteous = (o: Phaser.GameObjects.Text): Phaser.GameObjects.Text => o.setFontFamily(`"${RIGHTEOUS}", sans-serif`);

/**
 * The night sky beside the field (the screen camera draws over the field camera, so only the two
 * side strips), dimmed, with the two star layers drifting.
 */
export interface NightSides { far: Phaser.GameObjects.TileSprite[]; near: Phaser.GameObjects.TileSprite[] }

export function nightSides(scene: Phaser.Scene, f: FieldFrame, depth: number): NightSides {
  const { width: W, height: H } = scene.scale;
  const far: Phaser.GameObjects.TileSprite[] = [], near: Phaser.GameObjects.TileSprite[] = [];
  for (const [x, w] of [[0, f.x], [f.x + f.w, W - f.x - f.w]]) {
    ui(scene.add.image(W / 2, H / 2, 'cg-sky').setScale(W / 720).setCrop((x - W / 2) / (W / 720) + 360, 0, w / (W / 720), 1280).setDepth(depth));
    far.push(ui(scene.add.tileSprite(x, 0, w, H, 'cg-stars-far').setOrigin(0).setDepth(depth + 1).setAlpha(0.7)));
    near.push(ui(scene.add.tileSprite(x, 0, w, H, 'cg-stars-near').setOrigin(0).setDepth(depth + 1).setAlpha(0.6)));
  }
  for (const s of [...far, ...near]) s.tilePositionX = s.x;
  const g = ui(scene.add.graphics().setDepth(depth + 2));
  // a dark veil so the sides read as outside the field, a soft shade towards it
  g.fillStyle(0x07051a, 0.38).fillRect(0, 0, f.x, H).fillRect(f.x + f.w, 0, W - f.x - f.w, H);
  for (let i = 0; i < 6; i++) {
    g.fillStyle(0x000000, 0.06 * (6 - i));
    g.fillRect(f.x - 14 - i * 10, 0, 10, H);
    g.fillRect(f.x + f.w + 4 + i * 10, 0, 10, H);
  }
  // the frame: a neon tube in the four gate colours down each side of the field, broken like a ring
  const seg = H / 4;
  for (const [x, dir] of [[f.x - 6, 1], [f.x + f.w + 6, -1]] as const) {
    for (let i = 0; i < 4; i++) {
      const col = PALETTE[(dir > 0 ? i : 3 - i) % 4];
      const y0 = i * seg + 10, y1 = (i + 1) * seg - 10;
      g.lineStyle(18, col, 0.12).lineBetween(x, y0, x, y1);
      g.lineStyle(9, col, 0.3).lineBetween(x, y0, x, y1);
      g.lineStyle(5, col, 1).lineBetween(x, y0, x, y1);
      g.lineStyle(1.5, 0xffffff, 0.6).lineBetween(x, y0 + 2, x, y1 - 2);
    }
  }
  return { far, near };
}

/** A night-glass card with a neon top edge. */
function card(scene: Phaser.Scene, cx: number, y: number, w: number, h: number, col: number): void {
  const g = ui(scene.add.graphics({ x: cx - w / 2, y }).setDepth(D + 5));
  g.fillStyle(0x000000, 0.35).fillRoundedRect(0, 6, w, h, 26);
  g.fillStyle(0x120c2a, 0.86).fillRoundedRect(0, 0, w, h, 26);
  g.lineStyle(2, 0xffffff, 0.2).strokeRoundedRect(0, 0, w, h, 26);
  g.lineStyle(12, col, 0.18).lineBetween(34, 0, w - 34, 0);
  g.lineStyle(5, col, 1).lineBetween(34, 0, w - 34, 0);
  g.lineStyle(1.5, 0xffffff, 0.7).lineBetween(38, 0, w - 38, 0);
}

export interface SidePanels {
  sky: NightSides;
  level: HudChip;
  pips: Phaser.GameObjects.Graphics;
  ball: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Graphics;
  orbs: { x: number; y: number }[];
}

export function buildPanels(scene: Phaser.Scene, f: FieldFrame, starChip: HudChip, flagKey: string | undefined): SidePanels {
  const { width: W } = scene.scale;
  const sky = nightSides(scene, f, D - 10);
  const lx = Math.round((f.x - 14) / 2), rx = Math.round((f.x + f.w + 14 + W) / 2);
  const cw = Math.min(340, f.x - 60);

  // left: the level beside the stars (the core's centre slot would sit over the field)
  const level = hudChip(scene, starChip.right + HUD_GAP, HUD_ROW2_Y, { icon: flagKey, iconSize: 26, text: '1' });
  card(scene, lx, 170, cw, 230, PALETTE[2]);
  ui(righteous(txt(scene, lx, 216, t('nextLevel'), { size: 30, color: '#ffd23f', strokeThickness: 0 })).setDepth(D + 6));
  ui(txt(scene, lx, 352, t('gatesPerLevel', { n: LEVEL_EVERY }), { size: 20, color: '#c9c2e8', strokeThickness: 0, wrap: cw - 40 }).setDepth(D + 6));
  const pips = ui(scene.add.graphics({ x: lx, y: 285 }).setDepth(D + 6));

  // right: the best under the lives, the ball's colour
  hudChip(scene, W - HUD_MARGIN, HUD_ROW2_Y, { align: 'right', label: t('best'), text: String(getBest(currentGame().meta.id)) });
  card(scene, rx, 180, cw, 450, PALETTE[0]);
  ui(righteous(txt(scene, rx, 226, t('yourColour'), { size: 30, color: '#3ee6ff', strokeThickness: 0 })).setDepth(D + 6));
  const glow = ui(scene.add.image(rx, 320, 'cg-glow').setScale(1.3).setAlpha(0.55).setBlendMode(Phaser.BlendModes.ADD).setDepth(D + 6));
  const ball = ui(scene.add.image(rx, 320, 'cg-ball').setDisplaySize(84, 84).setDepth(D + 7));
  const orbs = PALETTE.map((_, i) => ({ x: rx + (i - 1.5) * 62, y: 432 }));
  const dots = ui(scene.add.graphics().setDepth(D + 6));
  PALETTE.forEach((col, i) => {
    dots.fillStyle(col, 0.2).fillCircle(orbs[i].x, orbs[i].y, 22);
    dots.fillStyle(col, 1).fillCircle(orbs[i].x, orbs[i].y, 15);
    dots.fillStyle(0xffffff, 0.55).fillCircle(orbs[i].x - 5, orbs[i].y - 5, 4);
  });
  const ring = ui(scene.add.graphics().setDepth(D + 7));
  ui(txt(scene, rx, 560, t('matchHint'), { size: 20, color: '#c9c2e8', strokeThickness: 0, wrap: cw - 20 }).setDepth(D + 6));
  return { sky, level, pips, ball, glow, ring, orbs };
}

/** The level chip and the gates cleared towards the next level. */
export function panelLevel(p: SidePanels, level: number, passed: number): void {
  p.level.setText(level);
  const done = passed % LEVEL_EVERY;
  const g = p.pips.clear();
  for (let i = 0; i < LEVEL_EVERY; i++) {
    const x = (i - (LEVEL_EVERY - 1) / 2) * 52, col = PALETTE[i % 4];
    if (i < done) {
      g.fillStyle(col, 0.25).fillCircle(x, 0, 21);
      g.fillStyle(col, 1).fillCircle(x, 0, 14);
      g.fillStyle(0xffffff, 0.6).fillCircle(x - 4, -4, 4);
    } else {
      g.lineStyle(3, col, 0.55).strokeCircle(x, 0, 13);
    }
  }
}

/** The ball's colour, ringed in the palette row. */
export function panelColour(p: SidePanels, idx: number): void {
  const col = PALETTE[idx];
  p.ball.setTint(col);
  p.glow.setTint(col);
  const o = p.orbs[idx];
  p.ring.clear().lineStyle(4, 0xffffff, 0.95).strokeCircle(o.x, o.y, 25);
}

/** Parallax of the side stars with the field camera's climb. */
export function scrollSides(p: SidePanels, scrollY: number): void {
  scrollNight(p.sky, scrollY);
}

export function scrollNight(n: NightSides, scrollY: number): void {
  for (const s of n.far) s.tilePositionY = scrollY * 0.18;
  for (const s of n.near) s.tilePositionY = scrollY * 0.4;
}
