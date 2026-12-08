import Phaser from 'phaser';
import { txt, t } from '@core';
import { RACING_SANS_ONE } from '@core/fonts/racing-sans-one';
import { type FieldFrame } from './frame';
import { ICE, STAR } from './art';

// Landscape only: the fruit bar's counter beside the framed chopping board (frame.ts) and the side
// panels. The counter is dark wood laid crosswise, with juice stains and a citrus slice, and a
// polished steel blade edge with the cyan gleam of the menu theme runs down each side of the board.
// Left: the score chip (the core's) and the WAVE card (the wave number and the waves to the next
// fruit frenzy). Right: the misses chip and pause (the core's), the SLICED card (fruit sliced, best
// combo) and a card naming the star, the ice fruit and the bomb. They only show what the run
// already tracks; nothing here changes the play.

const D = -40;
export const FRENZY_EVERY = 6;            // PlayScene.launchWave: every sixth wave is a frenzy
const WOOD = 0x2e1a0c, WOOD_2 = 0x26150a, WOOD_DK = 0x170c05, MAPLE = 0xe8c48e, MAPLE_DK = 0xb88a52, BLADE = 0x3ee6ff;
const INK = '#1e0f06', INK_SOFT = '#5a3a1e';
const ui = <T extends Phaser.GameObjects.GameObject>(o: T): T => (o as T & { setScrollFactor(n: number): T }).setScrollFactor(0).setData('ui', true);
const racing = (o: Phaser.GameObjects.Text): Phaser.GameObjects.Text => o.setFontFamily(`"${RACING_SANS_ONE}", sans-serif`);

/** A citrus slice seen face-on: rind, pith and eight segments. */
function citrus(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, skin: number, flesh: number): void {
  g.fillStyle(0x000000, 0.35).fillCircle(x + 4, y + 8, r);
  g.fillStyle(skin, 1).fillCircle(x, y, r);
  g.fillStyle(0xfff6dc, 1).fillCircle(x, y, r * 0.86);
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2 + 0.07, a1 = ((i + 1) / 8) * Math.PI * 2 - 0.07;
    g.fillStyle(flesh, 1).slice(x, y, r * 0.76, a0, a1, false).fillPath();
  }
  g.fillStyle(0xffffff, 0.35).fillCircle(x - r * 0.3, y - r * 0.35, r * 0.16);
}

/**
 * The counter on both sides of the board: only the two side strips, since the screen camera draws
 * over the field camera. `slices`: the citrus slices at the foot (play; the menu theme has its own).
 */
export function counterSides(scene: Phaser.Scene, f: FieldFrame, depth: number, slices = true): void {
  const { width: W, height: H } = scene.scale;
  const strips: [number, number][] = [[0, f.x], [f.x + f.w, W]];
  const g = ui(scene.add.graphics().setDepth(depth));
  const plank = 80;
  for (const [a, b] of strips) {
    for (let i = 0; i * plank < H; i++) {
      const y = i * plank;
      g.fillStyle(i % 2 ? WOOD : WOOD_2, 1).fillRect(a, y, b - a, plank);
      g.fillStyle(WOOD_DK, 1).fillRect(a, y, b - a, 4);
      g.fillStyle(0x4a2c17, 0.45).fillRect(a, y + 4, b - a, 2);
      for (let k = 0; k < 5; k++) {
        const x = a + ((i * 173 + k * 97 + a) % Math.max(1, b - a - 80));
        g.fillStyle(0x140a04, 0.4).fillRect(x, y + 14 + ((k * 29) % 50), 50 + ((k * 31) % 70), 3);
      }
    }
    // a darker edge towards the board, the light falling on the field
    for (let i = 0; i < 8; i++) {
      g.fillStyle(0x000000, 0.06 * (8 - i));
      if (a === 0) g.fillRect(b - 14 - (i + 1) * 12, 0, 12, H);
      else g.fillRect(a + 14 + i * 12, 0, 12, H);
    }
  }
  // juice stains on the counter
  const stains: [number, number, number, number][] = [
    [0.12, 0.9, 0xff4d5e, 0.9], [0.8, 0.95, 0xffb000, 0.7], [0.35, 0.68, 0x5dff7a, 0.6], [0.7, 0.62, 0xff4d5e, 0.55],
  ];
  for (const [ax, ay, tint, s] of stains) {
    const [a, b] = strips[ax < 0.5 ? 0 : 1];
    const x = a + (b - a) * (ax < 0.5 ? ax * 2 : (ax - 0.5) * 2);
    ui(scene.add.image(x, H * ay, 'splat').setTint(tint).setAlpha(0.22).setScale(s).setAngle(ax * 400).setDepth(depth + 1));
  }
  // citrus slices on the counter (clear of the store card's logo at the foot of the left side)
  if (slices) {
    const fruit = ui(scene.add.graphics().setDepth(depth + 2));
    citrus(fruit, W - 70, H - 26, 58, 0xffa21f, 0xffc24a);
    citrus(fruit, W - 186, H - 8, 38, 0x9bdc2b, 0xc8f06a);
    citrus(fruit, f.x - 64, H - 78, 40, 0xffd23f, 0xfff07a);
  }
  // the steel blade edges down the board
  const e = ui(scene.add.graphics().setDepth(depth + 3));
  for (const x of [f.x - 14, f.x + f.w]) {
    e.fillStyle(0x0b0703, 0.6).fillRect(x - 3, 0, 20, H);
    e.fillGradientStyle(0x6b7884, 0xe8f0f6, 0x6b7884, 0xe8f0f6, 1).fillRect(x, 0, 7, H);
    e.fillGradientStyle(0xe8f0f6, 0x6b7884, 0xe8f0f6, 0x6b7884, 1).fillRect(x + 7, 0, 7, H);
    e.fillStyle(BLADE, 0.75).fillRect(x + 6, 0, 2, H);
  }
}

/** A light maple cutting board with grain, a handle hole and a dark rim. */
function card(scene: Phaser.Scene, cx: number, y: number, w: number, h: number): void {
  const g = ui(scene.add.graphics({ x: cx - w / 2, y }).setDepth(D + 5));
  g.fillStyle(0x000000, 0.4).fillRoundedRect(4, 10, w, h, 26);
  g.fillStyle(MAPLE_DK, 1).fillRoundedRect(0, 0, w, h, 26);
  g.fillStyle(MAPLE, 1).fillRoundedRect(5, 5, w - 10, h - 10, 22);
  for (let i = 0; i < 9; i++) {
    const yy = 24 + ((i * 37) % (h - 40));
    g.fillStyle(MAPLE_DK, 0.25).fillRect(22 + ((i * 53) % 60), yy, w - 90 - ((i * 41) % 60), 2);
  }
  g.fillStyle(MAPLE_DK, 1).fillRoundedRect(w / 2 - 34, 14, 68, 14, 7);
  g.fillStyle(0x4a2c17, 1).fillRoundedRect(w / 2 - 31, 17, 62, 9, 5);
}

const title = (scene: Phaser.Scene, x: number, y: number, s: string, color: string, size = 36): Phaser.GameObjects.Text =>
  ui(racing(txt(scene, x, y, s, { size, color, stroke: '#1e0f06', strokeThickness: 6 })).setDepth(D + 6));
const body = (scene: Phaser.Scene, x: number, y: number, s: string, wrap: number, size = 20): Phaser.GameObjects.Text =>
  ui(txt(scene, x, y, s, { size, color: INK, strokeThickness: 0, wrap, shadow: false }).setDepth(D + 6));

export interface SidePanels {
  wave: Phaser.GameObjects.Text;
  pips: Phaser.GameObjects.Graphics;
  sliced: Phaser.GameObjects.Text;
  combo: Phaser.GameObjects.Text;
}

export function buildPanels(scene: Phaser.Scene, f: FieldFrame): SidePanels {
  const { width: W } = scene.scale;
  counterSides(scene, f, D - 10);
  const lx = Math.round((f.x - 14) / 2), rx = Math.round((f.x + f.w + 14 + W) / 2);
  const cw = Math.min(330, f.x - 70);

  // left: the wave and the frenzy countdown
  card(scene, lx, 112, cw, 304);
  title(scene, lx, 164, t('waveTitle'), '#ffd23f');
  const wave = ui(racing(txt(scene, lx, 226, '0', { size: 54, color: INK, strokeThickness: 0, shadow: false })).setDepth(D + 6));
  const pips = ui(scene.add.graphics({ x: lx, y: 290 }).setDepth(D + 6));
  body(scene, lx, 360, t('frenzyHint'), cw - 40);

  // right: the slicing so far, then the special items
  card(scene, rx, 112, cw, 230);
  title(scene, rx, 164, t('slicedTitle'), '#ff4d5e');
  const sliced = ui(racing(txt(scene, rx, 224, '0', { size: 50, color: INK, strokeThickness: 0, shadow: false })).setDepth(D + 6));
  const combo = body(scene, rx, 290, '', cw - 40, 22).setColor(INK_SOFT);

  card(scene, rx, 360, cw, 256);
  title(scene, rx, 410, t('specialsTitle'), '#3ee6ff', 31);
  const rows: [string, string, number | null][] = [[`fruit-${STAR.key}`, t('starInfo'), null], [`fruit-${ICE.key}`, t('iceInfo'), null], ['bomb', t('bombInfo'), 0x3a3a46]];
  rows.forEach(([key, s, tint], i) => {
    const y = 464 + i * 54;
    const icon = ui(scene.add.image(rx - cw / 2 + 56, y, key).setDisplaySize(48, 48).setDepth(D + 6));
    if (tint !== null) icon.setTint(tint);
    ui(txt(scene, rx - cw / 2 + 94, y, s, { size: 21, color: INK, strokeThickness: 0, wrap: cw - 120, shadow: false }).setOrigin(0, 0.5).setDepth(D + 6));
  });
  return { wave, pips, sliced, combo };
}

/** The wave number and the waves of this cycle towards the next frenzy (the last pip). */
export function panelWave(p: SidePanels, wave: number): void {
  p.wave.setText(String(wave));
  const done = wave % FRENZY_EVERY;
  const g = p.pips.clear();
  for (let i = 0; i < FRENZY_EVERY; i++) {
    const x = (i - (FRENZY_EVERY - 1) / 2) * 40;
    const frenzy = i === FRENZY_EVERY - 1;
    const on = wave > 0 && (done === 0 ? true : i < done);
    const col = frenzy ? 0xff4fa3 : 0x2f9e44;
    if (on) g.fillStyle(col, 1).fillCircle(x, 0, frenzy ? 15 : 12);
    else g.lineStyle(3, frenzy ? 0xff4fa3 : 0x4a2c17, 0.55).strokeCircle(x, 0, frenzy ? 14 : 11);
  }
}

/** Fruit sliced and the run's best combo so far. */
export function panelSliced(p: SidePanels, sliced: number, bestCombo: number): void {
  p.sliced.setText(String(sliced));
  p.combo.setText(bestCombo >= 3 ? `${t('bestCombo')} x${bestCombo}` : t('comboHint'));
}
