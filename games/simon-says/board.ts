// The Simon board as the player sees it: the round case, the four arc pads (dim and lit), the
// centre disc with the round number and the answer-timer ring. The Play scene and the menu's live
// backdrop (main.ts) both draw through this class, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the status line above the board and
// the progress chip under it; landscape 1280 x 720 has the board on the left, a little smaller, and
// a side column on the right with the status line, the progress chip and the banners.
import Phaser from 'phaser';
import { isLandscape, txt, t } from '@core';

// pad order: 0 top (green), 1 right (red), 2 bottom (blue), 3 left (yellow)
export const DIM = [0x1f8a2c, 0x9a1818, 0x1846a8, 0xa88a00];
export const LIT = [0x7dff8a, 0xff6a5a, 0x6ab0ff, 0xffee55];
/** The board's size at scale 1: the pads' outer and inner radius. */
export const R_OUT = 310, R_IN = 120;

export interface Layout {
  land: boolean;
  /** Board centre and scale. */
  cx: number;
  cy: number;
  k: number;
  /** Centre x of the status line, the progress chip and the banners. */
  col: number;
  statusY: number;
  progressY: number;
  /** Where the SPEED UP! / PERFECT! banners and the round bonus pop up. */
  bannerY: number;
  bonusY: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    return { land: true, cx: 470, cy: 392, k: 0.82, col: 1010, statusY: 250, progressY: 360, bannerY: 470, bonusY: 300 };
  }
  return { land: false, cx: 360, cy: 660, k: 1, col: 360, statusY: 200, progressY: 1090, bannerY: 300, bonusY: 520 };
}

export class SimonBoard {
  readonly L: Layout;
  readonly lit: Phaser.GameObjects.Graphics[] = [];
  readonly ring: Phaser.GameObjects.Graphics;
  readonly roundTxt: Phaser.GameObjects.Text;
  readonly centerTxt: Phaser.GameObjects.Text;

  /** `base` lifts every depth (the menu draws the board under its vignette). */
  constructor(private scene: Phaser.Scene, L = layout(), base = 0) {
    this.L = L;
    const { cx, cy, k } = L;
    scene.add.circle(cx, cy + 10 * k, (R_OUT + 26) * k, 0x000000, 0.5).setDepth(base);
    scene.add.circle(cx, cy, (R_OUT + 26) * k, 0x222026).setStrokeStyle(6 * k, 0x3a3640).setDepth(base);
    for (let i = 0; i < 4; i++) {
      const pad = scene.add.graphics({ x: cx, y: cy }).setScale(k).setDepth(base);
      drawPad(pad, i, DIM[i]);
      const l = scene.add.graphics({ x: cx, y: cy }).setScale(k).setAlpha(0).setDepth(base + 2);
      drawPad(l, i, LIT[i]);
      this.lit.push(l);
    }
    scene.add.circle(cx, cy, (R_IN - 8) * k, 0x0e0c12).setStrokeStyle(8 * k, 0x3a3640).setDepth(base + 3);
    this.ring = scene.add.graphics({ x: cx, y: cy }).setScale(k).setDepth(base + 4);
    this.roundTxt = txt(scene, cx, cy - 46 * k, t('round'), { title: true, size: Math.round(18 * k), color: '#9a94a8' }).setDepth(base + 5);
    this.centerTxt = txt(scene, cx, cy + 12 * k, '0', { title: true, size: Math.round(52 * k), color: '#ffd23f' }).setDepth(base + 5);
  }

  /** The pad under a screen point (taps on the centre disc or outside the ring miss), or -1. */
  padAt(x: number, y: number): number {
    const { cx, cy, k } = this.L;
    const dx = (x - cx) / k, dy = (y - cy) / k, r = Math.hypot(dx, dy);
    if (r < R_IN || r > R_OUT + 20) return -1;
    const a = Phaser.Math.RadToDeg(Math.atan2(dy, dx));     // -180..180, 0 = right
    return a >= -135 && a < -45 ? 0 : a >= -45 && a < 45 ? 1 : a >= 45 && a < 135 ? 2 : 3;
  }

  /** The middle of a pad on screen (bursts and score popups). */
  padCentre(pad: number): [number, number] {
    const { cx, cy, k } = this.L;
    const a = Phaser.Math.DegToRad(-90 + pad * 90);
    return [cx + Math.cos(a) * ((R_IN + R_OUT) / 2) * k, cy + Math.sin(a) * ((R_IN + R_OUT) / 2) * k];
  }

  /** Lights a pad and lets it fade (the tone is the scene's). */
  flash(pad: number, ms: number): void {
    const l = this.lit[pad];
    this.scene.tweens.killTweensOf(l);
    l.setAlpha(1).setScale(1.03 * this.L.k);
    this.scene.tweens.add({ targets: l, alpha: 0, scaleX: this.L.k, scaleY: this.L.k, duration: ms, delay: ms * 0.6, ease: 'Quad.easeIn' });
  }

  /** All four pads blink red-dim after a mistake. */
  mistake(): void {
    this.lit.forEach((l) => { l.setAlpha(0.6); this.scene.tweens.add({ targets: l, alpha: 0, duration: 500 }); });
  }

  setRound(n: number): void {
    this.centerTxt.setText(String(n));
  }

  /** The answer-timer ring round the centre: `f` of it left, red under 35%. */
  drawRing(f: number): void {
    this.ring.clear();
    this.ring.lineStyle(10, f > 0.35 ? 0x5dff7a : 0xec3013, 0.9);
    this.ring.beginPath();
    this.ring.arc(0, 0, R_IN - 22, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2, false);
    this.ring.strokePath();
  }
}

function drawPad(g: Phaser.GameObjects.Graphics, i: number, color: number): void {
  const gap = 0.07;
  const a1 = Phaser.Math.DegToRad(-135 + i * 90) + gap, a2 = Phaser.Math.DegToRad(-45 + i * 90) - gap;
  g.fillStyle(color);
  g.beginPath();
  g.arc(0, 0, R_OUT, a1, a2, false);
  g.arc(0, 0, R_IN + 14, a2 - 0.06, a1 + 0.06, true);
  g.closePath();
  g.fillPath();
  g.lineStyle(4, 0x000000, 0.35);
  g.strokePath();
}
