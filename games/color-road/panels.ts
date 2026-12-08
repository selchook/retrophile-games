import Phaser from 'phaser';
import { hudChip, txt, t, getBest, currentGame, hudRightEdge, HUD_ROW_Y } from '@core';
import { RACING_SANS_ONE } from '@core/fonts/racing-sans-one';
import { type FieldFrame } from './frame';
import { PALETTE } from './symbols';
import { drawBall, HORIZON, GROUND, ZMAX } from './road';

// Landscape only: the synthwave night beside the framed road (frame.ts) and the side panels.
// Left: the score, level and multiplier chips and the YOUR COLOUR card (the ball in its colour and
// symbol). Right: the pause button, the best and the COMBO card (the multiplier and a pip per smash
// towards the next one). They only show what the run already tracks; nothing here changes the play.

const D = -40;
const PINK = 0xff4fa3, CYAN = 0x45dcf2;
const COMBO_STEP = 8, MAX_MULT = 5;            // PlayScene.passRow: x(1 + combo / 8), up to x5
const ui = <T extends Phaser.GameObjects.GameObject>(o: T): T => (o as T & { setScrollFactor(n: number): T }).setScrollFactor(0).setData('ui', true);
const racing = (o: Phaser.GameObjects.Text): Phaser.GameObjects.Text => o.setFontFamily(`"${RACING_SANS_ONE}", sans-serif`);

/**
 * The synthwave night on both sides of the road: the dusk sky with stars down to the road's
 * horizon, then the dark plain with a neon grid running towards the road's vanishing point, and a
 * pink and cyan kerb down each edge of the field. The screen camera draws over the field camera,
 * so everything stays in the two side strips. `scroll(dist)` rolls the grid with the road.
 */
export interface Sides { scroll(dist: number): void }

export function synthSides(scene: Phaser.Scene, f: FieldFrame, depth: number): Sides {
  const { width: W, height: H } = scene.scale;
  const hy = f.y + HORIZON * f.zoom, vx = f.x + f.w / 2;
  const strips: [number, number][] = [[0, f.x], [f.x + f.w, W]];
  const g = ui(scene.add.graphics().setDepth(depth));
  for (const [a, b] of strips) {
    g.fillGradientStyle(0x120c2a, 0x120c2a, 0x3a1550, 0x3a1550, 1).fillRect(a, 0, b - a, hy);
    g.fillGradientStyle(0x1a0f33, 0x1a0f33, 0x0b0818, 0x0b0818, 1).fillRect(a, hy, b - a, H - hy);
  }
  // stars, the same every time
  const rnd = new Phaser.Math.RandomDataGenerator(['color-road-sides']);
  for (let i = 0; i < 90; i++) {
    const [a, b] = strips[i % 2];
    g.fillStyle(0xffffff, rnd.realInRange(0.15, 0.6)).fillRect(rnd.between(a, b - 2), rnd.between(4, hy - 30), 2, 2);
  }
  // the horizon glow
  for (const [a, b] of strips) {
    g.fillStyle(PINK, 0.18).fillRect(a, hy - 6, b - a, 12);
    g.fillStyle(PINK, 0.6).fillRect(a, hy - 1.5, b - a, 3);
  }
  // the grid's rays from the vanishing point, only where they run outside the field
  const edge = 18;
  for (let i = 1; i <= 9; i++) {
    for (const s of [-1, 1]) {
      const bx = vx + s * (f.w / 2 + i * i * 34);
      // where the ray leaves the field's frame, down to the bottom of the screen
      const ex = vx + s * (f.w / 2 + edge);
      const k = (ex - vx) / (bx - vx);
      if (k >= 1) continue;
      const y0 = hy + k * (H - hy);
      g.lineStyle(2, i % 2 ? CYAN : PINK, 0.32).lineBetween(ex, y0, bx, H);
    }
  }
  const grid = ui(scene.add.graphics().setDepth(depth + 1));
  // the kerb down each edge of the field, pink and cyan
  const kerb = ui(scene.add.graphics().setDepth(depth + 2));
  for (let i = 0; i < 6; i++) {
    kerb.fillStyle(0x000000, 0.06 * (6 - i));
    kerb.fillRect(f.x - 14 - i * 10, 0, 10, H);
    kerb.fillRect(f.x + f.w + 4 + i * 10, 0, 10, H);
  }
  const seg = 40;
  for (let y = 0, k = 0; y < H; y += seg, k++) {
    const col = k % 2 ? PINK : CYAN;
    kerb.fillStyle(col, 0.9).fillRect(f.x - 10, y, 10, seg).fillRect(f.x + f.w, y, 10, seg);
  }
  kerb.fillStyle(0xffffff, 0.5).fillRect(f.x - 1.5, 0, 1.5, H).fillRect(f.x + f.w, 0, 1.5, H);
  const camH = (GROUND - HORIZON) * f.zoom;
  return {
    scroll(dist: number): void {
      grid.clear();
      const off = dist % 1;
      for (let z = 1 - off; z < ZMAX + 2; z += 1) {
        if (z < 0.35) continue;
        const y = hy + camH / z;
        if (y > H) continue;
        const a = Phaser.Math.Clamp(1.3 - z / ZMAX, 0.1, 1) * 0.5;
        grid.lineStyle(2, PINK, a);
        for (const [l, r] of strips) grid.lineBetween(l, y, r, y);
      }
    },
  };
}

/** A night-glass card with a neon top edge. */
function card(scene: Phaser.Scene, cx: number, y: number, w: number, h: number, col: number): void {
  const g = ui(scene.add.graphics({ x: cx - w / 2, y }).setDepth(D + 5));
  g.fillStyle(0x000000, 0.35).fillRoundedRect(0, 6, w, h, 22);
  g.fillStyle(0x140d2c, 0.9).fillRoundedRect(0, 0, w, h, 22);
  g.lineStyle(2, 0xffffff, 0.18).strokeRoundedRect(0, 0, w, h, 22);
  g.lineStyle(12, col, 0.2).lineBetween(30, 0, w - 30, 0);
  g.lineStyle(5, col, 1).lineBetween(30, 0, w - 30, 0);
  g.lineStyle(1.5, 0xffffff, 0.7).lineBetween(34, 0, w - 34, 0);
}

export interface SidePanels {
  sides: Sides;
  ball: Phaser.GameObjects.Graphics;
  sym: Phaser.GameObjects.Image;
  mult: Phaser.GameObjects.Text;
  pips: Phaser.GameObjects.Graphics;
}

export function buildPanels(scene: Phaser.Scene, f: FieldFrame): SidePanels {
  const { width: W } = scene.scale;
  const sides = synthSides(scene, f, D - 10);
  const lx = Math.round((f.x - 14) / 2), rx = Math.round((f.x + f.w + 14 + W) / 2);
  const cw = Math.min(330, f.x - 70);

  // left: the ball's colour and symbol
  card(scene, lx, 160, cw, 260, PINK);
  ui(racing(txt(scene, lx, 200, t('yourColour'), { size: 34, color: '#ff8ac6', strokeThickness: 0 })).setDepth(D + 6));
  const ball = ui(scene.add.graphics({ x: lx, y: 272 }).setScale(1).setDepth(D + 6));
  const sym = ui(scene.add.image(lx, 272, 'sym-0').setScale(0.78).setDepth(D + 7));
  ui(txt(scene, lx, 370, t('colourHint'), { size: 20, color: '#d6cdf2', strokeThickness: 0, wrap: cw - 36 }).setDepth(D + 6));

  // right: the best left of the pause button, the combo
  hudChip(scene, hudRightEdge(scene), HUD_ROW_Y, { align: 'right', label: t('best'), text: String(getBest(currentGame().meta.id)) });
  card(scene, rx, 170, cw, 330, CYAN);
  ui(racing(txt(scene, rx, 214, t('comboTitle'), { size: 34, color: '#7fe9f7', strokeThickness: 0 })).setDepth(D + 6));
  const mult = ui(racing(txt(scene, rx, 292, 'x1', { size: 64, color: '#5dff7a', strokeThickness: 0 })).setDepth(D + 6));
  const pips = ui(scene.add.graphics({ x: rx, y: 368 }).setDepth(D + 6));
  ui(txt(scene, rx, 438, t('comboHint'), { size: 20, color: '#d6cdf2', strokeThickness: 0, wrap: cw - 36 }).setDepth(D + 6));
  return { sides, ball, sym, mult, pips };
}

/** The ball in the YOUR COLOUR card. */
export function panelColour(p: SidePanels, colour: number, roll: number): void {
  drawBall(p.ball, colour, roll);
  if (p.sym.texture.key !== `sym-${colour}`) p.sym.setTexture(`sym-${colour}`);
}

/** The multiplier and the smashes in a row towards the next one. */
export function panelCombo(p: SidePanels, combo: number, mult: number): void {
  p.mult.setText(`x${mult}`).setColor(mult > 1 ? '#5dff7a' : '#b7aee0');
  const done = mult >= MAX_MULT ? COMBO_STEP : combo % COMBO_STEP;
  const g = p.pips.clear();
  for (let i = 0; i < COMBO_STEP; i++) {
    const x = (i - (COMBO_STEP - 1) / 2) * 34, col = PALETTE[i % 6];
    if (i < done) {
      g.fillStyle(col, 0.3).fillCircle(x, 0, 14);
      g.fillStyle(col, 1).fillCircle(x, 0, 9);
    } else g.lineStyle(3, 0xffffff, 0.3).strokeCircle(x, 0, 9);
  }
}
