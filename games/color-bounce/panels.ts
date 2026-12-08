import Phaser from 'phaser';
import { txt, t } from '@core';
import { SHRIKHAND } from '@core/fonts/shrikhand';
import { type FieldFrame } from './frame';
import { skyColours } from './tower';

// Landscape only: the dusk sky beside the framed tower (frame.ts) and the side panels. Left: the
// score chip (the core's) and the CLIMB card (the height in metres and a pip per floor towards the
// next 100 m bonus). Right: the floor chip and pause (the core's) and the BALL COLOUR card, where
// the colour strip that sits at the foot of a phone's screen lives in landscape (PlayScene builds
// it there). They only show what the run already tracks; nothing here changes the play.

const D = -40;
const MILESTONE = 10;                      // PlayScene.land: +50 and a banner every 10 floors
const ui = <T extends Phaser.GameObjects.GameObject>(o: T): T => (o as T & { setScrollFactor(n: number): T }).setScrollFactor(0).setData('ui', true);
const shrikhand = (o: Phaser.GameObjects.Text): Phaser.GameObjects.Text => o.setFontFamily(`"${SHRIKHAND}", sans-serif`);

/**
 * The tower's sky on both sides of the field, the same gradient that darkens and shifts hue as the
 * tower grows, its stars drifting with the climb, and a soft rim down each edge of the field. Only
 * the two side strips: the screen camera draws over the field camera. `draw(scroll)` follows the
 * field's sky.
 */
export interface Sides { draw(scroll: number): void }

export function duskSides(scene: Phaser.Scene, f: FieldFrame, depth: number): Sides {
  const { width: W, height: H } = scene.scale;
  const strips: [number, number][] = [[0, f.x], [f.x + f.w, W]];
  const bg = ui(scene.add.graphics().setDepth(depth));
  const stars = strips.map(([a, b]) => {
    const s = ui(scene.add.tileSprite(a, 0, b - a, H, 'cb-stars').setOrigin(0).setDepth(depth + 1).setAlpha(0.8));
    s.tilePositionX = a;
    return s;
  });
  const rim = ui(scene.add.graphics().setDepth(depth + 2));
  for (let i = 0; i < 6; i++) {
    rim.fillStyle(0x000000, 0.07 * (6 - i));
    rim.fillRect(f.x - 12 - i * 10, 0, 10, H);
    rim.fillRect(f.x + f.w + 2 + i * 10, 0, 10, H);
  }
  rim.fillStyle(0x1a1230, 1).fillRect(f.x - 5, 0, 5, H).fillRect(f.x + f.w, 0, 5, H);
  rim.fillStyle(0xd8d4f0, 0.35).fillRect(f.x - 7, 0, 2, H).fillRect(f.x + f.w + 5, 0, 2, H);
  return {
    draw(scroll: number): void {
      const [top, bot] = skyColours(scroll);
      bg.clear();
      for (const [a, b] of strips) bg.fillGradientStyle(top, top, bot, bot, 1).fillRect(a, 0, b - a, H);
      for (const s of stars) s.tilePositionY = scroll * 0.3;
    },
  };
}

/** A dusk-glass card with a light rim. */
function card(scene: Phaser.Scene, cx: number, y: number, w: number, h: number): void {
  const g = ui(scene.add.graphics({ x: cx - w / 2, y }).setDepth(D + 5));
  g.fillStyle(0x000000, 0.3).fillRoundedRect(0, 6, w, h, 24);
  g.fillStyle(0x1a1230, 0.88).fillRoundedRect(0, 0, w, h, 24);
  g.lineStyle(3, 0xd8d4f0, 0.3).strokeRoundedRect(0, 0, w, h, 24);
}

export interface SidePanels {
  sides: Sides;
  metres: Phaser.GameObjects.Text;
  pips: Phaser.GameObjects.Graphics;
  /** Where PlayScene lays out the colour strip (screen px). */
  strip: { x: number; y: number; arrowsY: number };
}

export function buildPanels(scene: Phaser.Scene, f: FieldFrame): SidePanels {
  const { width: W } = scene.scale;
  const sides = duskSides(scene, f, D - 10);
  const lx = Math.round((f.x - 12) / 2), rx = Math.round((f.x + f.w + 12 + W) / 2);
  const cw = Math.min(330, f.x - 70);

  // left: the climb
  card(scene, lx, 120, cw, 300);
  ui(shrikhand(txt(scene, lx, 164, t('climb'), { size: 34, color: '#ffd23f', strokeThickness: 0 })).setDepth(D + 6));
  const metres = ui(shrikhand(txt(scene, lx, 232, '0 m', { size: 48, color: '#f3f2f2', strokeThickness: 0 })).setDepth(D + 6));
  const pips = ui(scene.add.graphics({ x: lx, y: 300 }).setDepth(D + 6));
  ui(txt(scene, lx, 362, t('climbHint'), { size: 20, color: '#d8d4f0', strokeThickness: 0, wrap: cw - 36 }).setDepth(D + 6));

  // right: the ball's colour (the strip is built by PlayScene at `strip`)
  card(scene, rx, 120, cw, 300);
  ui(shrikhand(txt(scene, rx, 164, t('ballColour'), { size: 34, color: '#7fe9f7', strokeThickness: 0 })).setDepth(D + 6));
  ui(txt(scene, rx, 372, t('stripHint'), { size: 20, color: '#d8d4f0', strokeThickness: 0, wrap: cw - 36 }).setDepth(D + 6));
  return { sides, metres, pips, strip: { x: rx, y: 244, arrowsY: 306 } };
}

/** The height in metres and the floors towards the next 100 m. */
export function panelClimb(p: SidePanels, floor: number): void {
  p.metres.setText(`${floor * 10} m`);
  const done = floor % MILESTONE;
  const g = p.pips.clear();
  for (let i = 0; i < MILESTONE; i++) {
    const x = (i - (MILESTONE - 1) / 2) * 28;
    if (i < done) g.fillStyle(0x5dff7a, 1).fillRoundedRect(x - 10, -10, 20, 20, 5);
    else g.lineStyle(3, 0xffffff, 0.3).strokeRoundedRect(x - 9, -9, 18, 18, 5);
  }
}
