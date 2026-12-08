import Phaser from 'phaser';
import { hudChip, txt, t, themeText, getBest, currentGame, HUD_MARGIN, HUD_ROW2_Y } from '@core';
import { type FieldFrame, frameEdge, sideRects } from './frame';
import { orbitSpeed } from './space';
import { nightPane } from './theme';

// Landscape only: the side panels beside the framed sky (frame.ts). Their backdrop is deep space
// with the field's two star layers drifting as the view climbs (in play and in the menu's attract
// run). In play the left panel holds the score chip and the level card (the level, six pips for the
// planets to the next one, the orbit speed, whether comets fly yet); the right one the planets chip
// (the core's right slot), the best score and the flight log (stars picked up, perfect catches, the
// longest hop). They only show what the run already does; nothing here changes the play.

const GOLD = '#ffd23f', BODY = '#e9e6ff', MUTED = '#a9a3e0';
const D = 20;

const ui = <T extends Phaser.GameObjects.GameObject>(o: T): T => (o as T & { setScrollFactor(n: number): T }).setScrollFactor(0).setData('ui', true);

/** The theme's night pane as a texture of `w` x `h`. */
function card(scene: Phaser.Scene, w: number, h: number): string {
  const key = `oh-card-${w}x${h}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, w + 40, h + 50)!;
    const c = tex.getContext();
    c.translate(20, 14);
    nightPane(c, w, h, 21, false);
    tex.refresh();
  }
  return key;
}

export interface SpaceSides { far: Phaser.GameObjects.TileSprite[]; near: Phaser.GameObjects.TileSprite[] }

/** The side panels' deep space with the two star layers (screen camera), at `depth`. */
export function spaceSides(scene: Phaser.Scene, f: FieldFrame, depth: number): SpaceSides {
  const H = scene.scale.height;
  const s: SpaceSides = { far: [], near: [] };
  for (const [x, w] of sideRects(scene, f)) {
    ui(scene.add.rectangle(x, 0, w, H, 0x0b0a24).setOrigin(0).setDepth(depth));
    // the field's star layers at the field's scale, so the sky reads as one
    for (const [key, list] of [['oh-stars-far', s.far], ['oh-stars-near', s.near]] as const) {
      const t = ui(scene.add.tileSprite(x, 0, w, H, key).setOrigin(0).setDepth(depth + 1));
      t.tileScaleX = t.tileScaleY = f.zoom;
      t.tilePositionX = x / f.zoom;
      list.push(t);
    }
  }
  frameEdge(scene, f, depth + 3, 0x0b0a24, 0xa9a3e0, 0x000000);
  return s;
}

/** The side stars for the view's top at `viewY` (world px; the field's layers move 0.15 and 0.4). */
export function scrollSides(s: SpaceSides, viewY: number): void {
  for (const t of s.far) t.tilePositionY = viewY * 0.15;
  for (const t of s.near) t.tilePositionY = viewY * 0.4;
}

export interface SidePanels {
  scene: Phaser.Scene;
  sides: SpaceSides;
  levelText: Phaser.GameObjects.Text;
  pips: Phaser.GameObjects.Graphics;
  pipX: number;
  pipY: number;
  speedBar: Phaser.GameObjects.Graphics;
  speedX: number;
  speedY: number;
  cometText: Phaser.GameObjects.Text;
  starsText: Phaser.GameObjects.Text;
  perfectText: Phaser.GameObjects.Text;
  hopText: Phaser.GameObjects.Text;
  level: number;
  perfect: number;
  hop: number;
}

export function buildPanels(scene: Phaser.Scene, f: FieldFrame): SidePanels {
  const { width: W } = scene.scale;
  const sides = spaceSides(scene, f, D);
  const lx = Math.round((f.x - 10) / 2), rx = Math.round((f.x + f.w + 10 + W) / 2);
  const cw = 320;
  const plain = { strokeThickness: 0, shadow: false };

  // left: the level card under the score
  const lh = 420, ly = 150;
  ui(scene.add.image(lx, ly - 14, card(scene, cw, lh)).setOrigin(0.5, 0).setDepth(D + 5));
  ui(themeText(scene, lx, ly + 44, t('level'), { size: 30, color: GOLD, strokeWidth: 0 }).setDepth(D + 6));
  const levelText = ui(themeText(scene, lx, ly + 112, '1', { size: 64, color: '#ffffff', strokeWidth: 0 }).setDepth(D + 6));
  const pips = ui(scene.add.graphics().setDepth(D + 6));
  ui(txt(scene, lx - 125, ly + 236, t('orbitSpeed'), { size: 22, color: BODY, ...plain }).setOrigin(0, 0.5).setDepth(D + 6));
  const speedBar = ui(scene.add.graphics().setDepth(D + 6));
  ui(txt(scene, lx - 125, ly + 320, t('comets'), { size: 22, color: BODY, ...plain }).setOrigin(0, 0.5).setDepth(D + 6));
  const cometText = ui(themeText(scene, lx - 125, ly + 360, '', { size: 28, color: MUTED, strokeWidth: 0 }).setOrigin(0, 0.5).setDepth(D + 6));

  // right: the best under the planets chip, then the flight log
  hudChip(scene, W - HUD_MARGIN, HUD_ROW2_Y, { align: 'right', label: t('best'), text: String(getBest(currentGame().meta.id)) });
  const rh = 340, ry = 190;
  ui(scene.add.image(rx, ry - 14, card(scene, cw, rh)).setOrigin(0.5, 0).setDepth(D + 5));
  ui(themeText(scene, rx, ry + 44, t('log'), { size: 30, color: GOLD, strokeWidth: 0 }).setDepth(D + 6));
  const row = (i: number, label: string, dx = 0): Phaser.GameObjects.Text => {
    const y = ry + 118 + i * 70;
    ui(txt(scene, rx - 125 + dx, y, label, { size: 24, color: BODY, ...plain }).setOrigin(0, 0.5).setDepth(D + 6));
    return ui(themeText(scene, rx + 125, y, '0', { size: 34, color: '#ffffff', strokeWidth: 0 }).setOrigin(1, 0.5).setDepth(D + 6));
  };
  ui(scene.add.image(rx - 110, ry + 118, 'oh-star').setScale(0.6).setDepth(D + 6));
  const starsText = row(0, t('starsLog'), 38);
  const perfectText = row(1, t('perfectLog'));
  const hopText = row(2, t('hopLog'));

  const p: SidePanels = {
    scene, sides, levelText, pips, pipX: lx, pipY: ly + 176, speedBar, speedX: lx - 125, speedY: ly + 272,
    cometText, starsText, perfectText, hopText, level: 0, perfect: 0, hop: 0,
  };
  panelUpdate(p, 1, 0, 0);
  return p;
}

const bump = (p: SidePanels, o: Phaser.GameObjects.Text): void => {
  p.scene.tweens.add({ targets: o, scale: { from: 1.4, to: 1 }, duration: 300, ease: 'Back.easeOut' });
};

/** The level card and the stars: level, planets reached, stars picked up. */
export function panelUpdate(p: SidePanels, level: number, reached: number, stars: number): void {
  if (level !== p.level) {
    if (p.level) bump(p, p.levelText);
    p.level = level;
    p.levelText.setText(String(level));
    // the orbit speed on its way to the top (250 → 400 px/s)
    const k = (orbitSpeed(level) - 250) / 150;
    p.speedBar.clear();
    p.speedBar.fillStyle(0x0b0a24, 1).fillRoundedRect(p.speedX, p.speedY - 9, 250, 18, 9);
    p.speedBar.fillStyle(0xff8a1f, 1).fillRoundedRect(p.speedX, p.speedY - 9, Math.max(18, 250 * k), 18, 9);
    p.cometText.setText(level >= 2 ? t('cometsOn') : t('cometsOff', { n: 2 })).setColor(level >= 2 ? '#ff8a1f' : MUTED);
  }
  // six pips: the planets reached on this level
  const done = reached % 6;
  p.pips.clear();
  for (let i = 0; i < 6; i++) {
    const x = p.pipX - 100 + i * 40;
    p.pips.lineStyle(2, 0xa9a3e0, 0.8).strokeCircle(x, p.pipY, 12);
    if (i < done) p.pips.fillStyle(0x45dcf2, 1).fillCircle(x, p.pipY, 9);
  }
  if (p.starsText.text !== String(stars)) { p.starsText.setText(String(stars)); if (stars) bump(p, p.starsText); }
}

/** A catch on a new planet: a perfect one, and how many planets the hop jumped. */
export function panelCatch(p: SidePanels, perfect: boolean, jumped: number): void {
  if (perfect) { p.perfect++; p.perfectText.setText(String(p.perfect)); bump(p, p.perfectText); }
  if (jumped > p.hop) { p.hop = jumped; p.hopText.setText(`×${jumped}`); bump(p, p.hopText); }
}
