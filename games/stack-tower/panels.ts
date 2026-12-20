import Phaser from 'phaser';
import { hudChip, txt, t, themeText, getBest, currentGame, shadeColor, HUD_MARGIN, HUD_ROW2_Y } from '@core';
import { type FieldFrame } from './frame';
import { START_W, skyColor, starAlpha, blockColor } from './view';
import { brick, skyCard, rgba } from './theme';

// Landscape only: the side panels beside the tower's 720 px column (frame.ts). Their backdrop is the
// same sky as the field, a shade darker, which darkens and fills with stars as the tower climbs; a
// little town stands on the ground at the bottom and sinks out of sight with the field's ground as
// the camera climbs, and a column of rainbow bricks (the menu's brick frame) edges the field. In play
// the left panel holds the score chip and the level card (the level, ten pips for the floors to the
// next one, the slider's speed, whether its rhythm is steady or random yet); the right one the
// lives, the best score and the streak card (the perfect streak, three pips to the regrow, the top
// block's width, the run's best streak). They only show what the run already does; nothing here
// changes the play.

const HEAD = '#5b3bc4', INK = '#1b1830', SOFT = '#4a4470';
const D = 20;
/** The fastest the slider gets (PlayScene.spawnNext: 860 + 120, times the level-3 wobble's top). */
const TOP_SPEED = 980 * 1.18;

const ui = <T extends Phaser.GameObjects.GameObject>(o: T): T => (o as T & { setScrollFactor(n: number): T }).setScrollFactor(0).setData('ui', true);

/** The theme's sky card as a texture of `w` x `h` (the little block stack sits above its top edge). */
function card(scene: Phaser.Scene, w: number, h: number): string {
  const key = `st-card-${w}x${h}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, w + 40, h + 60)!;
    const c = tex.getContext();
    c.translate(20, 30);
    skyCard(c, w, h);
    tex.refresh();
  }
  return key;
}

/** A column of the tower's blocks, `w` wide, for the field's edges. */
function brickColumn(scene: Phaser.Scene, w: number, h: number): string {
  const key = `st-bricks-${w}x${h}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, w, h)!;
    const c = tex.getContext();
    c.fillStyle = INK; c.fillRect(0, 0, w, h);
    const bh = 30;
    for (let y = 0, i = 0; y < h; y += bh, i++) brick(c, 1, y + 1, w - 2, bh - 2, blockColor(i * 2), 2);
    tex.refresh();
  }
  return key;
}

/** A little town on the ground: dark houses and towers with lit windows, `w` x `h`. */
function town(scene: Phaser.Scene, w: number, h: number, seed: number): string {
  const key = `st-town-${w}-${seed}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, w, h)!;
    const c = tex.getContext();
    let s = seed;
    const rnd = (): number => { s = (s * 16807) % 2147483647 || 1; return s / 2147483647; };
    for (let x = -10, i = 0; x < w; i++) {
      const bw = 34 + Math.round(rnd() * 40), bh = 40 + Math.round(rnd() * (h - 60));
      const col = shadeColor(blockColor(i * 5 + seed), -0.55);
      c.fillStyle = rgba(col); c.fillRect(x, h - bh, bw, bh);
      c.fillStyle = rgba(shadeColor(col, 0.25)); c.fillRect(x, h - bh, bw, 4);
      // windows: a grid, some of them lit
      for (let wy = h - bh + 12; wy < h - 14; wy += 16) {
        for (let wx = x + 7; wx < x + bw - 10; wx += 12) {
          c.fillStyle = rnd() < 0.45 ? 'rgba(255,214,110,0.9)' : 'rgba(20,14,40,0.55)';
          c.fillRect(wx, wy, 5, 7);
        }
      }
      x += bw + 4 + Math.round(rnd() * 10);
    }
    tex.refresh();
  }
  return key;
}

export interface SidePanels {
  scene: Phaser.Scene;
  skies: Phaser.GameObjects.Rectangle[];
  stars: Phaser.GameObjects.TileSprite[];
  ground: Array<Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle>;
  groundY: number;
  levelText: Phaser.GameObjects.Text;
  pips: Phaser.GameObjects.Graphics;
  pipX: number;
  pipY: number;
  speedBar: Phaser.GameObjects.Graphics;
  speedX: number;
  speedY: number;
  rhythmText: Phaser.GameObjects.Text;
  rhythmNote: Phaser.GameObjects.Text;
  streakText: Phaser.GameObjects.Text;
  growPips: Phaser.GameObjects.Graphics;
  growX: number;
  growY: number;
  widthBar: Phaser.GameObjects.Graphics;
  widthX: number;
  widthY: number;
  bestStreakText: Phaser.GameObjects.Text;
  level: number;
  floors: number;
  streak: number;
  bestStreak: number;
  topW: number;
  sky: number;
}

/** Builds both panels; `groundY` is the field's grass line (world px) at the start of the run. */
export function buildPanels(scene: Phaser.Scene, f: FieldFrame, groundY: number): SidePanels {
  const { width: W, height: H } = scene.scale;
  const sides: Array<[number, number]> = [[0, f.x], [f.x + f.w, W - f.x - f.w]];
  const skies: Phaser.GameObjects.Rectangle[] = [];
  const stars: Phaser.GameObjects.TileSprite[] = [];
  const ground: Array<Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle> = [];
  sides.forEach(([x, w], i) => {
    skies.push(ui(scene.add.rectangle(x, 0, w, H, skyColor(0)).setOrigin(0).setDepth(D)));
    stars.push(ui(scene.add.tileSprite(x, 0, w, H, 'st-stars').setOrigin(0).setDepth(D + 1).setAlpha(0)));
    // each piece keeps its offset from the grass line ('dy') so panelSky can move them together
    ground.push(ui(scene.add.image(x + w / 2, groundY, town(scene, w, 150, 3 + i * 7)).setOrigin(0.5, 1).setDepth(D + 2)).setData('dy', 0));
    ground.push(ui(scene.add.rectangle(x, groundY, w, 140, 0x2f6b3a).setOrigin(0).setDepth(D + 2)).setData('dy', 0));
    ground.push(ui(scene.add.rectangle(x, groundY - 5, w, 10, 0x4caf50).setOrigin(0).setDepth(D + 2)).setData('dy', -5));
  });
  // the field's edges: a soft shade into the panels, then a column of the tower's blocks
  const g = ui(scene.add.graphics().setDepth(D + 3));
  for (let i = 0; i < 6; i++) {
    g.fillStyle(0x0b0820, 0.06 * (6 - i));
    g.fillRect(f.x - 18 - i * 10, 0, 10, H);
    g.fillRect(f.x + f.w + 8 + i * 10, 0, 10, H);
  }
  const col = brickColumn(scene, 18, H);
  ui(scene.add.image(f.x, 0, col).setOrigin(1, 0).setDepth(D + 4));
  ui(scene.add.image(f.x + f.w, 0, col).setOrigin(0, 0).setDepth(D + 4).setFlipY(true));

  const lx = Math.round((f.x - 18) / 2), rx = Math.round((f.x + f.w + 18 + W) / 2);
  const cw = 228, half = cw / 2 - 18;
  const plain = { strokeThickness: 0, shadow: false };
  const label = (x: number, y: number, s: string, size = 18): Phaser.GameObjects.Text =>
    ui(txt(scene, x, y, s, { size, color: SOFT, ...plain }).setOrigin(0, 0.5).setDepth(D + 6));

  // left: the level card under the score
  const ly = 140;
  ui(scene.add.image(lx, ly - 30, card(scene, cw, 440)).setOrigin(0.5, 0).setDepth(D + 5));
  ui(themeText(scene, lx, ly + 38, t('level'), { size: 28, color: HEAD, strokeWidth: 0 }).setDepth(D + 6));
  const levelText = ui(themeText(scene, lx, ly + 96, '1', { size: 58, color: INK, strokeWidth: 0 }).setDepth(D + 6));
  label(lx - half, ly + 146, t('nextLevel'));
  const pips = ui(scene.add.graphics().setDepth(D + 6));
  label(lx - half, ly + 252, t('slideSpeed'));
  const speedBar = ui(scene.add.graphics().setDepth(D + 6));
  label(lx - half, ly + 322, t('rhythm'));
  const rhythmText = ui(themeText(scene, lx - half, ly + 356, '', { size: 24, color: INK, strokeWidth: 0 }).setOrigin(0, 0.5).setDepth(D + 6));
  const rhythmNote = ui(txt(scene, lx - half, ly + 388, '', { size: 15, color: SOFT, ...plain }).setOrigin(0, 0.5).setDepth(D + 6));

  // right: the best under the lives, then the streak card
  hudChip(scene, W - HUD_MARGIN, HUD_ROW2_Y, { align: 'right', label: t('best'), text: String(getBest(currentGame().meta.id)) });
  const ry = 196;
  ui(scene.add.image(rx, ry - 30, card(scene, cw, 410)).setOrigin(0.5, 0).setDepth(D + 5));
  ui(themeText(scene, rx, ry + 38, t('streak'), { size: 28, color: HEAD, strokeWidth: 0 }).setDepth(D + 6));
  const streakText = ui(themeText(scene, rx, ry + 96, '0', { size: 58, color: INK, strokeWidth: 0 }).setDepth(D + 6));
  const growPips = ui(scene.add.graphics().setDepth(D + 6));
  ui(txt(scene, rx, ry + 202, t('regrowHint'), { size: 15, color: SOFT, wrap: cw - 36, ...plain }).setDepth(D + 6));
  label(rx - half, ry + 256, t('blockWidth'));
  const widthBar = ui(scene.add.graphics().setDepth(D + 6));
  label(rx - half, ry + 340, t('bestStreak'));
  const bestStreakText = ui(themeText(scene, rx + half, ry + 340, '0', { size: 28, color: INK, strokeWidth: 0 }).setOrigin(1, 0.5).setDepth(D + 6));

  const p: SidePanels = {
    scene, skies, stars, ground, groundY, levelText, pips, pipX: lx - half, pipY: ly + 178, speedBar, speedX: lx - half, speedY: ly + 282,
    rhythmText, rhythmNote, streakText, growPips, growX: rx, growY: ry + 140, widthBar, widthX: rx - half, widthY: ry + 286,
    bestStreakText, level: 0, floors: -1, streak: -1, bestStreak: 0, topW: -1, sky: -1,
  };
  panelUpdate(p, 1, 0, 0, START_W);
  panelSpeed(p, 300);
  return p;
}

const bump = (p: SidePanels, o: Phaser.GameObjects.Text): void => {
  p.scene.tweens.add({ targets: o, scale: { from: 1.35, to: 1 }, duration: 300, ease: 'Back.easeOut' });
};

/** A bar `k` (0–1) full, `w` wide, in a dark slot. */
function bar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, k: number, color: number): void {
  g.clear();
  g.fillStyle(0x1b1830, 0.85).fillRoundedRect(x, y - 8, w, 16, 8);
  g.fillStyle(color, 1).fillRoundedRect(x + 2, y - 6, Math.max(12, (w - 4) * Math.min(1, k)), 12, 6);
}

/** The cards: level, floors built, the perfect streak and the top block's width. */
export function panelUpdate(p: SidePanels, level: number, floors: number, streak: number, topW: number): void {
  const half = 228 / 2 - 18;
  if (level !== p.level) {
    if (p.level) bump(p, p.levelText);
    p.level = level;
    p.levelText.setText(String(level));
    const random = level >= 3;
    p.rhythmText.setText(random ? t('rhythmRandom') : t('rhythmSteady')).setColor(random ? '#d0342c' : INK);
    p.rhythmNote.setText(random ? '' : t('randomFrom', { n: 3 }));
    // the Turkish note ("3. seviyeden itibaren değişir") is wider than the card: shrink it to fit
    p.rhythmNote.setScale(Math.min(1, (half * 2) / Math.max(1, p.rhythmNote.width)));
  }
  if (floors !== p.floors) {
    p.floors = floors;
    // ten pips: the floors built on this level (two rows of five)
    const done = floors % 10;
    p.pips.clear();
    for (let i = 0; i < 10; i++) {
      const x = p.pipX + (i % 5) * 38, y = p.pipY + Math.floor(i / 5) * 30;
      p.pips.fillStyle(0x1b1830, 0.25).fillRoundedRect(x, y, 32, 22, 5);
      if (i < done) {
        p.pips.fillStyle(blockColor(floors - done + i + 1), 1).fillRoundedRect(x, y, 32, 22, 5);
        p.pips.fillStyle(0xffffff, 0.35).fillRect(x + 3, y + 3, 26, 4);
      }
    }
  }
  if (topW !== p.topW) {
    p.topW = topW;
    bar(p.widthBar, p.widthX, p.widthY, half * 2, topW / START_W, 0x5dd37a);
  }
  if (streak !== p.streak) {
    const up = streak > p.streak && p.streak >= 0;
    p.streak = streak;
    p.streakText.setText(streak ? `×${streak}` : '0');
    if (up) bump(p, p.streakText);
    // three blocks to the regrow: lit one by one, all green once the streak regrows the block
    p.growPips.clear();
    for (let i = 0; i < 3; i++) {
      const x = p.growX - 75 + i * 52, lit = i < streak;
      p.growPips.fillStyle(lit ? (streak >= 3 ? 0x5dff7a : 0xffd23f) : 0x1b1830, lit ? 1 : 0.25).fillRoundedRect(x, p.growY, 46, 22, 5);
      if (lit) p.growPips.fillStyle(0xffffff, 0.4).fillRect(x + 3, p.growY + 3, 40, 4);
    }
    if (streak > p.bestStreak) {
      p.bestStreak = streak;
      p.bestStreakText.setText(String(streak));
      bump(p, p.bestStreakText);
    }
  }
}

/** The slider's speed for the block now sliding (px/s). */
export function panelSpeed(p: SidePanels, speed: number): void {
  bar(p.speedBar, p.speedX, p.speedY, (228 / 2 - 18) * 2, speed / TOP_SPEED, 0xff8a1f);
}

/** Each frame: the side sky follows the field's, the town and ground sink as the camera climbs. */
export function panelSky(p: SidePanels, floors: number, scrollY: number): void {
  if (floors !== p.sky) {
    p.sky = floors;
    const c = shadeColor(skyColor(floors), -0.28);
    for (const s of p.skies) s.fillColor = c;
    for (const s of p.stars) s.setAlpha(Math.min(1, starAlpha(floors) + 0.15 * Math.min(1, floors / 20)));
  }
  for (const s of p.stars) s.tilePositionY = scrollY * 0.2;
  const y = p.groundY - scrollY;
  for (const o of p.ground) {
    o.y = y + (o.getData('dy') as number);
    o.setVisible(o.y - 160 < p.scene.scale.height);
  }
}

