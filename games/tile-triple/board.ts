// The board as the player sees it: the felt table, the stacked animal tiles, the wooden tray and
// where everything sits. The Play scene and the menu's live backdrop (main.ts) draw through the
// same functions, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 stacks the progress bar, the board, the
// tray and the UNDO / SHUFFLE buttons; landscape 1280 x 720 has the board in the middle with the
// tray under it, the tiles-left readout on the left and the buttons on the right.
import Phaser from 'phaser';
import { isLandscape } from '@core';
import { ANIMALS, TRAY_SLOTS, type Pos } from './logic';

/** A tile's footprint at full size (portrait); landscape draws everything at `k` of it. */
export const TW = 88;
export const TH = 96;
const LIFT = 6;              // visual lift per layer

export const TINTS: Record<string, number> = {
  chick: 0xffd23f, frog: 0x5dff7a, pig: 0xff8fd8, panda: 0xffffff, parrot: 0xec3013, hippo: 0x3e8ef0, monkey: 0xb07040,
  penguin: 0x3a6a78, cow: 0xff8fd8, elephant: 0xc0c0c8, crocodile: 0x2ecc71, giraffe: 0xffc020, chicken: 0xff4040, zebra: 0xdddddd,
};

export interface Layout {
  land: boolean;
  sw: number;
  sh: number;
  /** Scale of the tiles and the tray against the portrait size. */
  k: number;
  /** The band the board is centred in, and its centre. */
  boardTop: number;
  boardBottom: number;
  cx: number;
  cy: number;
  /** The tray: centre line, slot pitch, size. */
  trayY: number;
  slotW: number;
  trayW: number;
  trayH: number;
  /** The tiles-left bar: left edge, width, centre line; the tiles-left chip (landscape). */
  barX: number;
  barW: number;
  barY: number;
  leftX: number;
  leftChipY: number;
  /** UNDO and SHUFFLE: their round faces and the chips with their counts. */
  undoX: number;
  undoY: number;
  shuffleX: number;
  shuffleY: number;
  faceR: number;
  chipDY: number;
  /** The level banner, the LEVEL CLEAR banner and its bonus. */
  bannerY: number;
  clearY: number;
  bonusY: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    const k = 0.72, slotW = 92 * k;
    return {
      land: true, sw: 1280, sh: 720, k, boardTop: 96, boardBottom: 572, cx: 640, cy: 334,
      trayY: 650, slotW, trayW: TRAY_SLOTS * slotW + 24 * k, trayH: 124 * k,
      barX: 50, barW: 220, barY: 252, leftX: 160, leftChipY: 204,
      undoX: 1120, undoY: 220, shuffleX: 1120, shuffleY: 420, faceR: 56, chipDY: 86,
      bannerY: 334, clearY: 300, bonusY: 400,
    };
  }
  return {
    land: false, sw: 720, sh: 1280, k: 1, boardTop: 150, boardBottom: 880, cx: 360, cy: 515,
    trayY: 975, slotW: 92, trayW: TRAY_SLOTS * 92 + 24, trayH: 124,
    barX: 26, barW: 668, barY: 92, leftX: 0, leftChipY: 0,
    undoX: 200, undoY: 1128, shuffleX: 520, shuffleY: 1128, faceR: 54, chipDY: 86,
    bannerY: 520, clearY: 460, bonusY: 560,
  };
}

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** The cream tile face with its wooden lip, painted once. */
export function makeTileTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('tt-face')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0x000000, 0.35).fillRoundedRect(2, 10, TW - 4, TH - 4, 16);
  g.fillStyle(0xb8925a, 1).fillRoundedRect(2, 6, TW - 4, TH - 6, 16);
  g.fillStyle(0xfff4dc, 1).fillRoundedRect(2, 0, TW - 4, TH - 10, 16);
  g.fillStyle(0xffffff, 0.7).fillRoundedRect(10, 4, TW - 20, 8, 4);
  g.lineStyle(3, 0x6b4a22, 1).strokeRoundedRect(2, 0, TW - 4, TH - 4, 16);
  g.generateTexture('tt-face', TW, TH + 6);
  g.destroy();
}

/**
 * The table, painted once per orientation: deep green felt with a soft light over the board, a
 * faint trail of paw prints and a darker rim.
 */
export function drawRoom(scene: Phaser.Scene, L: Layout, depth: number): Phaser.GameObjects.Image {
  const key = `tt-room-${L.land ? 'l' : 'p'}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, L.sw, L.sh)!;
    const c = tex.getContext();
    const bg = c.createLinearGradient(0, 0, 0, L.sh);
    bg.addColorStop(0, '#24503a'); bg.addColorStop(0.6, '#1d3b2a'); bg.addColorStop(1, '#10261a');
    c.fillStyle = bg; c.fillRect(0, 0, L.sw, L.sh);
    // the felt's weave
    c.fillStyle = 'rgba(255,255,255,0.025)';
    for (let y = 0; y < L.sh; y += 4) c.fillRect(0, y, L.sw, 1);
    // a pool of light over the board
    const R = Math.max(L.sw, L.sh) * 0.55;
    const pool = c.createRadialGradient(L.cx, L.cy, 20, L.cx, L.cy, R);
    pool.addColorStop(0, 'rgba(255,240,190,0.16)'); pool.addColorStop(1, 'rgba(255,240,190,0)');
    c.fillStyle = pool; c.fillRect(0, 0, L.sw, L.sh);
    // a trail of paw prints wandering across the felt
    const paw = (x: number, y: number, s: number, a: number): void => {
      c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = 'rgba(255,255,255,0.05)';
      c.beginPath(); c.ellipse(0, 4 * s, 7 * s, 6 * s, 0, 0, Math.PI * 2); c.fill();
      for (const [tx, ty] of [[-7, -5], [-2.5, -9], [2.5, -9], [7, -5]]) { c.beginPath(); c.ellipse(tx * s, ty * s, 2.4 * s, 3 * s, 0, 0, Math.PI * 2); c.fill(); }
      c.restore();
    };
    for (let i = 0; i < 18; i++) {
      const t = i / 17;
      const x = L.sw * (0.04 + t * 0.92), y = L.sh * (0.9 - t * 0.8) + Math.sin(i * 1.3) * 30 + (i % 2 ? 16 : -16);
      paw(x, y, 1.6, -0.6 + Math.sin(i) * 0.2);
    }
    const vg = c.createRadialGradient(L.sw / 2, L.sh / 2, R * 0.5, L.sw / 2, L.sh / 2, R * 1.2);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)');
    c.fillStyle = vg; c.fillRect(0, 0, L.sw, L.sh);
    tex.refresh();
  }
  return scene.add.image(0, 0, key).setOrigin(0).setDepth(depth);
}

/** The wooden tray with its seven slots, centred on (L.cx, L.trayY). */
export function drawTray(scene: Phaser.Scene, L: Layout, depth: number): Phaser.GameObjects.Image {
  const key = `tt-tray-${L.land ? 'l' : 'p'}`;
  const pad = 12, w = Math.round(L.trayW), h = Math.round(L.trayH);
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, w + pad * 2, h + pad * 2)!;
    const c = tex.getContext();
    const k = L.k;
    c.save(); c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 14; c.shadowOffsetY = 5;
    c.fillStyle = 'rgba(43,26,16,0.97)'; c.beginPath(); c.roundRect(pad, pad, w, h, 20 * k); c.fill(); c.restore();
    const g = c.createLinearGradient(0, pad, 0, pad + h);
    g.addColorStop(0, 'rgba(255,255,255,0.08)'); g.addColorStop(1, 'rgba(0,0,0,0.15)');
    c.fillStyle = g; c.beginPath(); c.roundRect(pad, pad, w, h, 20 * k); c.fill();
    c.strokeStyle = '#b8925a'; c.lineWidth = 6 * k; c.beginPath(); c.roundRect(pad, pad, w, h, 20 * k); c.stroke();
    for (let i = 0; i < TRAY_SLOTS; i++) {
      const x = pad + w / 2 + (i - (TRAY_SLOTS - 1) / 2) * L.slotW;
      c.fillStyle = rgba(0x000000, 0.35); c.beginPath(); c.roundRect(x - L.slotW / 2 + 4 * k, pad + h / 2 - 50 * k, L.slotW - 8 * k, 100 * k, 12 * k); c.fill();
    }
    tex.refresh();
  }
  return scene.add.image(L.cx, L.trayY, key).setDepth(depth);
}

/** The centre x of tray slot i. */
export function slotX(L: Layout, i: number): number {
  return L.cx + (i - (TRAY_SLOTS - 1) / 2) * L.slotW;
}

/** Top-left of a board so its tiles sit centred in the board band. */
export function boardOrigin(L: Layout, pos: Pos[]): { x: number; y: number } {
  const maxGx = Math.max(...pos.map((p) => p.gx)) + 2, maxGy = Math.max(...pos.map((p) => p.gy)) + 2;
  return { x: L.cx - (maxGx * TW * L.k / 2) / 2, y: (L.boardTop + L.boardBottom) / 2 - (maxGy * TH * L.k / 2) / 2 };
}

/** Where a tile stands on the board. */
export function boardPos(L: Layout, o: { x: number; y: number }, p: Pos): [number, number] {
  const k = L.k;
  return [o.x + (p.gx * TW / 2 + TW / 2 - p.layer * 2) * k, o.y + (p.gy * TH / 2 + TH / 2 - p.layer * LIFT) * k];
}

/** A tile's draw order on the board: higher layers on top, lower rows in front. */
export function depthOf(p: Pos): number {
  return 10 + p.layer * 100 + p.gy * 2 + p.gx * 0.01;
}

/** A tile: the cream face with the animal on it, drawn at the layout's scale. */
export function makeTile(scene: Phaser.Scene, L: Layout, type: number): { view: Phaser.GameObjects.Container; face: Phaser.GameObjects.Image; pic: Phaser.GameObjects.Image } {
  makeTileTexture(scene);
  const view = scene.add.container(0, 0).setScale(L.k);
  const face = scene.add.image(0, 0, 'tt-face');
  const pic = scene.add.image(0, -4, 'an-' + ANIMALS[type]);
  const sc = 62 / Math.max(pic.width, pic.height);
  pic.setScale(sc).setData('base', sc);
  view.add([face, pic]);
  return { view, face, pic };
}

/** The darker tint of a covered tile (deeper layers sit darker); white when free. */
export function coverTint(layer: number, free: boolean): number {
  const g = Math.min(200, 105 + layer * 24);
  return free ? 0xffffff : Phaser.Display.Color.GetColor(g, g - 6, g + 10);
}
