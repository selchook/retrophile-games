import Phaser from 'phaser';
import { txt, t } from '@core';
import { BUNGEE } from '@core/fonts/bungee';
import { type FieldFrame } from './frame';
import { PALETTE } from './symbols';
import { CX, CY } from './wheel';

// Landscape only: the night beside the framed field (frame.ts) and the side panels. Left: the
// score chip (the core's) and the STREAK card (the multiplier, a pip per hit towards the next one,
// the run's best streak). Right: the wave chip and pause (the core's) and the COLOURS card (the
// ring's colours with their symbols). Under both cards a turn arrow shows which way a tap on that
// side turns the ring. They only show what the run already tracks; nothing here changes the play.

const D = -40;
const DEEP = 0x15112a;
const STREAK_STEP = 5, MAX_MULT = 8;            // PlayScene.updateMult: x(1 + streak / 5), up to x8
const ui = <T extends Phaser.GameObjects.GameObject>(o: T): T => (o as T & { setScrollFactor(n: number): T }).setScrollFactor(0).setData('ui', true);
const bungee = (o: Phaser.GameObjects.Text): Phaser.GameObjects.Text => o.setFontFamily(`"${BUNGEE}", sans-serif`);

/**
 * The wheel's night on both sides of the field: the deep violet, the slowly turning rays in the
 * ring's colours carried on out from the wheel's centre (masked to the side strips, because the
 * screen camera draws over the field camera) and a dark rim down each edge of the field.
 * `turn(clock, cols)` turns the rays with the field's.
 */
export interface Sides { turn(clock: number, cols: number[]): void }

export function wheelSides(scene: Phaser.Scene, f: FieldFrame, depth: number): Sides {
  const { width: W, height: H } = scene.scale;
  const bg = ui(scene.add.graphics().setDepth(depth));
  bg.fillStyle(DEEP, 1).fillRect(0, 0, f.x, H).fillRect(f.x + f.w, 0, W - f.x - f.w, H);
  const rays = ui(scene.add.graphics().setDepth(depth + 1));
  const shape = scene.make.graphics({ x: 0, y: 0 }, false);
  shape.fillStyle(0xffffff).fillRect(0, 0, f.x, H).fillRect(f.x + f.w, 0, W - f.x - f.w, H);
  rays.setMask(shape.createGeometryMask());
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => shape.destroy());
  const rim = ui(scene.add.graphics().setDepth(depth + 2));
  for (let i = 0; i < 6; i++) {
    rim.fillStyle(0x000000, 0.07 * (6 - i));
    rim.fillRect(f.x - 12 - i * 10, 0, 10, H);
    rim.fillRect(f.x + f.w + 2 + i * 10, 0, 10, H);
  }
  rim.fillStyle(0x0c0a18, 1).fillRect(f.x - 4, 0, 4, H).fillRect(f.x + f.w, 0, 4, H);
  rim.fillStyle(0xffffff, 0.16).fillRect(f.x - 6, 0, 2, H).fillRect(f.x + f.w + 4, 0, 2, H);
  const cx = f.x + CX * f.zoom, cy = f.y + CY * f.zoom;
  return {
    turn(clock: number, cols: number[]): void {
      rays.clear();
      const n = Math.max(1, cols.length);
      for (let i = 0; i < 12; i++) {
        const a = Phaser.Math.DegToRad(i * 30 + clock * 6);
        rays.fillStyle(PALETTE[cols[i % n] ?? 0], 0.07);
        rays.slice(cx, cy, 1100, a, a + Phaser.Math.DegToRad(12)).fillPath();
      }
    },
  };
}

/** A card in the menu theme's colours: deep violet glass with a light rim. */
function card(scene: Phaser.Scene, cx: number, y: number, w: number, h: number): void {
  const g = ui(scene.add.graphics({ x: cx - w / 2, y }).setDepth(D + 5));
  g.fillStyle(0x000000, 0.35).fillRoundedRect(0, 6, w, h, 24);
  g.fillStyle(0x221840, 0.92).fillRoundedRect(0, 0, w, h, 24);
  g.lineStyle(3, 0xffffff, 0.16).strokeRoundedRect(0, 0, w, h, 24);
}

/** The curved arrow showing which way a tap on that side turns the ring. */
function turnArrow(scene: Phaser.Scene, x: number, y: number, s: number): void {
  const g = ui(scene.add.graphics({ x, y }).setDepth(D + 6).setAlpha(0.55).setScale(1.3));
  const a0 = Phaser.Math.DegToRad(200), a1 = Phaser.Math.DegToRad(340);
  g.lineStyle(10, 0xffffff, 1).beginPath().arc(0, 14, 34, a0, a1).strokePath();
  const tip = s > 0 ? a1 : a0;
  const tx = Math.cos(tip) * 34, ty = 14 + Math.sin(tip) * 34;
  g.fillStyle(0xffffff, 1).fillTriangle(tx + s * 16, ty + 6, tx - s * 8, ty - 14, tx - s * 6, ty + 18);
  scene.tweens.add({ targets: g, scale: 1.45, duration: 800, yoyo: true, repeat: -1 });
}

export interface SidePanels {
  sides: Sides;
  mult: Phaser.GameObjects.Text;
  pips: Phaser.GameObjects.Graphics;
  best: Phaser.GameObjects.Text;
  colours: Phaser.GameObjects.Container;
  rx: number;
  shown: string;
}

export function buildPanels(scene: Phaser.Scene, f: FieldFrame): SidePanels {
  const { width: W } = scene.scale;
  const sides = wheelSides(scene, f, D - 10);
  const lx = Math.round((f.x - 12) / 2), rx = Math.round((f.x + f.w + 12 + W) / 2);
  const cw = Math.min(330, f.x - 70);

  // left: the streak and multiplier
  card(scene, lx, 116, cw, 314);
  ui(bungee(txt(scene, lx, 156, t('streak'), { size: 30, color: '#ffd23f', strokeThickness: 0 })).setDepth(D + 6));
  const mult = ui(bungee(txt(scene, lx, 216, 'x1', { size: 54, color: '#ffd23f', strokeThickness: 0 })).setDepth(D + 6));
  const pips = ui(scene.add.graphics({ x: lx, y: 264 }).setDepth(D + 6));
  ui(txt(scene, lx, 338, t('streakHint'), { size: 18, color: '#d4cdf0', strokeThickness: 0, wrap: cw - 36 }).setDepth(D + 6));
  const best = ui(txt(scene, lx, 398, '', { size: 22, color: '#5dff7a', strokeThickness: 0 }).setDepth(D + 6));

  // right: the ring's colours
  card(scene, rx, 116, cw, 314);
  ui(bungee(txt(scene, rx, 156, t('colours'), { size: 30, color: '#7fe9f7', strokeThickness: 0 })).setDepth(D + 6));
  const colours = ui(scene.add.container(rx, 256).setDepth(D + 6));
  ui(txt(scene, rx, 372, t('coloursHint'), { size: 18, color: '#d4cdf0', strokeThickness: 0, wrap: cw - 36 }).setDepth(D + 6));

  // the turn arrows: a tap on the left side turns the ring one way, on the right side the other
  turnArrow(scene, lx, 600, -1);
  turnArrow(scene, rx, 600, 1);
  return { sides, mult, pips, best, colours, rx, shown: '' };
}

/** The multiplier, the hits towards the next one and the best streak. */
export function panelStreak(p: SidePanels, streak: number, mult: number, best: number): void {
  p.mult.setText(`x${mult}`).setColor(mult >= 5 ? '#ff4fa3' : mult >= 3 ? '#5dff7a' : '#ffd23f');
  const done = mult >= MAX_MULT ? STREAK_STEP : streak % STREAK_STEP;
  const g = p.pips.clear();
  for (let i = 0; i < STREAK_STEP; i++) {
    const x = (i - (STREAK_STEP - 1) / 2) * 44;
    if (i < done) {
      g.fillStyle(0xffd23f, 0.3).fillCircle(x, 0, 16);
      g.fillStyle(0xffd23f, 1).fillCircle(x, 0, 11);
    } else g.lineStyle(3, 0xffffff, 0.3).strokeCircle(x, 0, 11);
  }
  p.best.setText(`${t('bestStreak')}: ${best}`);
}

/** The ring's colours as discs with their symbols (rebuilt when the ring gains a colour). */
export function panelColours(p: SidePanels, cols: number[]): void {
  const key = [...cols].sort().join(',');
  if (key === p.shown) return;
  p.shown = key;
  const sc = p.colours.scene;
  p.colours.removeAll(true);
  const sorted = [...cols].sort((a, b) => a - b);
  const per = sorted.length > 4 ? 3 : 2, gap = 74;
  sorted.forEach((c, i) => {
    const row = Math.floor(i / per), inRow = Math.min(per, sorted.length - row * per), col = i % per;
    const x = (col - (inRow - 1) / 2) * gap, y = (row - 0.5) * 66;
    const g = sc.add.graphics({ x, y });
    g.fillStyle(0x000000, 0.4).fillCircle(0, 4, 30);
    g.fillStyle(PALETTE[c], 1).fillCircle(0, 0, 28);
    g.lineStyle(4, 0xffffff, 0.9).strokeCircle(0, 0, 28);
    p.colours.add([g, sc.add.image(x, y, `sym-${c}`).setScale(0.5)]);
  });
  p.colours.setScrollFactor(0, 0, true);
}
