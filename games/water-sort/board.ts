// The lab bench as the player sees it: the deep-blue room with its rising bubbles, the wooden
// racks the tubes stand on, the tubes (glass, liquid, colour symbols, cork) and the pour itself
// (the glass leans over the target and a stream of liquid runs down). The Play scene and the
// menu's live backdrop (main.ts) draw through the same code, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the tubes in one or two rows in the
// middle and the helps under them; landscape 1280 x 720 has the tubes on the left and a frosted
// glass side panel on the right with the round's readouts and the helps.
import Phaser from 'phaser';
import { isLandscape, rng } from '@core';
import { CAP, isDone } from './logic';
import { LIQUIDS, LAYER_H, TUBE_W, TUBE_H, makeTextures, drawGlass, drawLiquid, surfaceY } from './art';

/** How high a picked tube lifts. */
export const LIFT = 40;

export interface Layout {
  land: boolean;
  sw: number;
  sh: number;
  /** Centre and width of the tubes' area. */
  cx: number;
  areaW: number;
  /** Most tubes in one row before they break into two. */
  oneRow: number;
  /** Mouth heights of one row, and of two rows. */
  rowY1: number;
  rowY2: [number, number];
  /** Side panel (landscape): its centre column and its top and bottom. */
  col: number;
  panelTop: number;
  panelBottom: number;
  /** The helps: the undo and the extra-tube buttons, their radius. */
  undoX: number;
  tubeX: number;
  helpY: number;
  faceR: number;
  /** The chips under the two help buttons. */
  chipY: number;
  /** The readouts: the moves (and par) chip, the multiplier chip (landscape) and the time chip. */
  infoY: number;
  multY: number;
  timeY: number;
  /** Where the "no moves" / "hurry" hint shows, and how wide it wraps. */
  hintX: number;
  hintY: number;
  hintWrap: number;
  hintSize: number;
  /** The level-clear banner's centre and width. */
  bannerX: number;
  bannerY: number;
  bannerW: number;
  /** Width of the time bar. */
  barW: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    return {
      land: true, sw: 1280, sh: 720, cx: 455, areaW: 820, oneRow: 7, rowY1: 236, rowY2: [140, 430],
      col: 1070, panelTop: 100, panelBottom: 690,
      undoX: 1000, tubeX: 1140, helpY: 398, faceR: 50, chipY: 484, infoY: 150, multY: 208, timeY: 266,
      hintX: 1070, hintY: 584, hintWrap: 290, hintSize: 22,
      bannerX: 455, bannerY: 360, bannerW: 660, barW: 190,
    };
  }
  return {
    land: false, sw: 720, sh: 1280, cx: 360, areaW: 690, oneRow: 6, rowY1: 500, rowY2: [290, 680],
    col: 360, panelTop: 0, panelBottom: 0,
    undoX: 180, tubeX: 540, helpY: 1128, faceR: 56, chipY: 1222, infoY: 114, multY: 114, timeY: 178,
    hintX: 360, hintY: 1022, hintWrap: 660, hintSize: 30,
    bannerX: 360, bannerY: 600, bannerW: 680, barW: 560,
  };
}

/** Where `n` tubes stand: one row or two, centred in the tubes' area. */
export function tubeSpots(n: number, L: Layout): { perRow: number; gap: number; spots: Array<{ x: number; y: number }> } {
  const rows = n <= L.oneRow ? 1 : 2;
  const perRow = Math.ceil(n / rows);
  const gap = Math.min(116, L.areaW / perRow);
  const spots: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / perRow);
    const inRow = row === rows - 1 ? n - row * perRow : perRow;
    const col = i - row * perRow;
    spots.push({ x: L.cx + (col - (inRow - 1) / 2) * gap, y: rows === 1 ? L.rowY1 : L.rowY2[row] });
  }
  return { perRow, gap, spots };
}

export interface TubeView {
  c: Phaser.GameObjects.Container;
  liquid: Phaser.GameObjects.Graphics;
  syms: Phaser.GameObjects.Image[];
  cork: Phaser.GameObjects.Rectangle;
  /** Home position of the mouth. */
  hx: number;
  hy: number;
  done: boolean;
}

/** One empty tube at `depth` (glass, liquid, a symbol per layer, the cork). */
export function makeTube(scene: Phaser.Scene, depth: number): TubeView {
  makeTextures(scene);
  const c = scene.add.container(0, 0).setDepth(depth);
  const liquid = scene.add.graphics();
  const glass = scene.add.graphics();
  drawGlass(glass);
  const syms: Phaser.GameObjects.Image[] = [];
  for (let k = 0; k < CAP; k++) syms.push(scene.add.image(0, surfaceY(k) - LAYER_H / 2, 'sym-0').setVisible(false));
  const cork = scene.add.rectangle(0, -10, TUBE_W - 6, 22, 0xc58b4e).setStrokeStyle(4, 0x5b3a1e).setVisible(false);
  c.add([liquid, ...syms, glass, cork]);
  return { c, liquid, syms, cork, hx: 0, hy: 0, done: false };
}

/**
 * Paints a tube holding `layers`; `drain` takes a fraction of layers off the top, `extra` adds a
 * partial layer on top (a pour in progress).
 */
export function drawTube(v: TubeView, layers: number[], drain = 0, extra?: { colour: number; amount: number }): void {
  drawLiquid(v.liquid, layers, drain, extra);
  const shown = Math.round(layers.length - drain);
  for (let k = 0; k < CAP; k++) {
    const s = v.syms[k];
    if (k < shown) s.setTexture(`sym-${layers[k]}`).setVisible(true).setY(surfaceY(k) - LAYER_H / 2);
    else if (extra && k - layers.length < Math.round(extra.amount) && k >= layers.length) {
      s.setTexture(`sym-${extra.colour}`).setVisible(true).setY(surfaceY(k) - LAYER_H / 2);
    } else s.setVisible(false);
  }
  v.cork.setVisible(isDone(layers));
}

/**
 * The room: a deep blue-violet gradient with coloured bubbles rising through it and, in
 * landscape, the frosted glass side panel (`panel`; the menu leaves it out). Everything sits
 * under `depth`.
 */
export function drawRoom(scene: Phaser.Scene, L: Layout, depth: number, panel = true): void {
  makeTextures(scene);
  const bg = scene.add.graphics().setDepth(depth - 20);
  bg.fillGradientStyle(0x1b1640, 0x1b1640, 0x0a0818, 0x0a0818, 1).fillRect(0, 0, L.sw, L.sh);
  // a soft cyan glow behind the tubes, like light through the glass
  scene.add.image(L.cx, L.land ? 380 : 620, glowTexture(scene)).setDisplaySize(L.areaW + 160, L.land ? 620 : 900).setDepth(depth - 19);
  scene.add.particles(0, L.sh + 20, 'ws-dot', {
    x: { min: 0, max: L.sw }, speedY: { min: -60, max: -20 }, speedX: { min: -8, max: 8 },
    scale: { min: 0.2, max: 0.7 }, alpha: { start: 0.18, end: 0 }, lifespan: 16000, frequency: 450,
    tint: [0x3ee6ff, 0xff4fa3, 0xffd23f],
  }).setDepth(depth - 18);
  if (L.land && panel) {
    const w = 330, h = L.panelBottom - L.panelTop, x = L.col - w / 2, y = L.panelTop;
    const p = scene.add.graphics().setDepth(depth - 17);
    p.fillStyle(0x000000, 0.3).fillRoundedRect(x + 4, y + 8, w, h, 26);
    p.fillStyle(0x161236, 0.88).fillRoundedRect(x, y, w, h, 26);
    p.lineStyle(3, 0x8fe9ff, 0.55).strokeRoundedRect(x, y, w, h, 26);
  }
}

/** A soft round cyan glow (light through the glass), painted once. */
function glowTexture(scene: Phaser.Scene): string {
  const key = 'ws-glow';
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, 256, 256)!;
  const c = tex.getContext();
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(62,230,255,0.16)'); g.addColorStop(0.5, 'rgba(62,230,255,0.07)'); g.addColorStop(1, 'rgba(62,230,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  tex.refresh();
  return key;
}

/** The wooden racks under the tube rows, redrawn when the tubes move. */
export class Racks {
  private g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, depth: number) {
    this.g = scene.add.graphics().setDepth(depth);
  }

  /** One rack per row of `views` (tubes sharing a home height). */
  draw(views: TubeView[]): void {
    const g = this.g.clear();
    const rows = new Map<number, number[]>();
    for (const v of views) rows.set(v.hy, [...(rows.get(v.hy) ?? []), v.hx]);
    for (const [hy, xs] of rows) {
      const x0 = Math.min(...xs) - TUBE_W / 2 - 26, x1 = Math.max(...xs) + TUBE_W / 2 + 26;
      const y = hy + TUBE_H - 4;
      // the back rail the glasses lean on, then the shelf they stand on, both oak
      g.fillStyle(0x000000, 0.3).fillRoundedRect(x0 + 6, hy + 96, x1 - x0, 16, 6);
      g.fillStyle(0x6b4424, 1).fillRoundedRect(x0, hy + 90, x1 - x0, 14, 6);
      g.fillStyle(0x8a5a2f, 1).fillRect(x0 + 6, hy + 92, x1 - x0 - 12, 4);
      for (const x of [x0 + 10, x1 - 24]) g.fillStyle(0x5a381c, 1).fillRect(x, hy + 100, 14, TUBE_H - 92);
      g.fillStyle(0x000000, 0.35).fillRoundedRect(x0 + 6, y + 10, x1 - x0, 22, 8);
      g.fillStyle(0x7a4e28, 1).fillRoundedRect(x0, y, x1 - x0, 22, 8);
      g.fillStyle(0xa8743f, 1).fillRoundedRect(x0 + 4, y + 2, x1 - x0 - 8, 7, 4);
      g.fillStyle(0x4a2e15, 0.8).fillRect(x0 + 8, y + 17, x1 - x0 - 16, 3);
    }
  }
}

/**
 * The pour from `src` into `dst`: the source glass swings over the target's mouth and leans in
 * from the bench's middle, `n` layers of `colour` run down a stream into it, then the glass swings
 * home. `before` and `tgtBefore` are both tubes' layers before the pour; `onStream` fires as the
 * liquid starts to run (the pour sound), `onFilled` when the target holds the new layers (the glass
 * is still on its way home), `onHome` once it is back.
 */
export function pourTween(
  scene: Phaser.Scene, L: Layout, src: TubeView, dst: TubeView, stream: Phaser.GameObjects.Graphics,
  before: number[], tgtBefore: number[], colour: number, n: number,
  hooks: { onStream?: () => void; onFilled: () => void; onHome?: () => void },
): void {
  const side = dst.hx > L.cx ? -1 : 1;           // the glass leans in from the bench's middle
  const ang = side < 0 ? 1.2 : -1.2;
  const mouthX = dst.hx + side * 16, mouthY = dst.hy - 64;
  const depth = src.c.depth;
  src.c.setDepth(depth + 10);
  scene.tweens.killTweensOf(src.c);
  scene.tweens.add({
    targets: src.c, x: mouthX, y: mouthY, rotation: ang, duration: 170, ease: 'Sine.easeOut',
    onComplete: () => {
      hooks.onStream?.();
      const p = { v: 0 };
      scene.tweens.add({
        targets: p, v: 1, duration: 140 + n * 110, ease: 'Sine.easeInOut',
        onUpdate: () => {
          const amt = p.v * n;
          drawTube(src, before, amt);
          drawTube(dst, tgtBefore, 0, { colour, amount: amt });
          const surf = dst.hy + surfaceY(tgtBefore.length + amt);
          stream.clear().fillStyle(LIQUIDS[colour], 1).fillRect(dst.hx - 5, mouthY + 4, 10, Math.max(0, surf - mouthY - 4));
        },
        onComplete: () => {
          stream.clear();
          hooks.onFilled();
          scene.tweens.add({
            targets: src.c, x: src.hx, y: src.hy, rotation: 0, duration: 170, ease: 'Sine.easeIn',
            onComplete: () => { src.c.setDepth(depth); hooks.onHome?.(); },
          });
        },
      });
    },
  });
}

/** A little splash where the poured liquid lands (cheap: a few drops, no emitter). */
export function splash(scene: Phaser.Scene, x: number, y: number, colour: number, depth: number): void {
  for (let i = 0; i < 6; i++) {
    const d = scene.add.circle(x + rng.int(-14, 14), y, rng.int(3, 6), LIQUIDS[colour]).setDepth(depth);
    scene.tweens.add({
      targets: d, x: d.x + rng.int(-30, 30), y: y - rng.int(20, 50), alpha: 0, duration: 380, ease: 'Quad.easeOut',
      onComplete: () => d.destroy(),
    });
  }
}
