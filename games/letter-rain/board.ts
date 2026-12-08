// Letter Rain's board view, shared by the Play scene and the menu's attract-mode demo (demo.ts):
// the layout of both orientations, the night-sky backdrop, the glass board with its slots and
// column glows, the letter tiles and the next tile waiting above its column. The Play scene adds
// the rules, input, preview bubble and buttons on top; the demo adds a bot. Every depth is `d` plus
// the Play scene's own depth, so the demo can draw the same board below the menu (d = -300).
import Phaser from 'phaser';
import { isLandscape, t, txt } from '@core';
import { tileKey, INK, type Kind } from './art';
import { valueOf, type Lang } from './letters';

export const COLS = 7;
export const ROWS = 9;

/** Where everything goes, for the orientation this run was given. */
export interface Geo {
  land: boolean;
  W: number;
  H: number;
  /** Cell pitch and the tile's scale against the portrait tile (86 px in a 92 px cell). */
  CELL: number;
  K: number;
  TILE: number;
  BX: number;
  BY: number;
  BOARD_H: number;
  /** Where the next tile waits, above the board. */
  LANE_Y: number;
  /** The word being spelled: its bubble's centre, the hint text's wrap. */
  PREVIEW_X: number;
  PREVIEW_Y: number;
  PREVIEW_W: number;
  /** SEND, shuffle and hint. */
  SEND: { x: number; y: number; w: number };
  SHUFFLE: { x: number; y: number };
  HINT: { x: number; y: number };
}

/**
 * Portrait (720 x 1280): the board under the HUD, the word bubble and the three buttons below it,
 * as the game always was. Landscape (1280 x 720): the board in the middle at two thirds the size,
 * the word bubble in the left-hand space, SEND, shuffle and hint in the right-hand space.
 */
export function geo(scene: Phaser.Scene): Geo {
  const { width: W, height: H } = scene.scale;
  const land = isLandscape() && W > H;
  if (!land) {
    const CELL = 92, BX = (W - COLS * CELL) / 2, BY = 186, BOARD_H = ROWS * CELL;
    return {
      land, W, H, CELL, K: 1, TILE: 86, BX, BY, BOARD_H, LANE_Y: BY - 46,
      PREVIEW_X: W / 2, PREVIEW_Y: BY + BOARD_H + 62, PREVIEW_W: W - 80,
      SEND: { x: W / 2, y: 1186, w: 300 }, SHUFFLE: { x: 96, y: 1186 }, HINT: { x: W - 96, y: 1186 },
    };
  }
  const CELL = 62, K = CELL / 92, BX = (W - COLS * CELL) / 2, BY = 136, BOARD_H = ROWS * CELL;
  const side = BX / 2;
  return {
    land, W, H, CELL, K, TILE: 86 * K, BX, BY, BOARD_H, LANE_Y: BY - 46 * K,
    PREVIEW_X: side, PREVIEW_Y: 330, PREVIEW_W: BX - 50,
    SEND: { x: W - side, y: 330, w: 280 }, SHUFFLE: { x: W - side - 78, y: 470 }, HINT: { x: W - side + 78, y: 470 },
  };
}

export const cellX = (g: Geo, c: number): number => g.BX + c * g.CELL + g.CELL / 2;
export const cellY = (g: Geo, r: number): number => g.BY + r * g.CELL + g.CELL / 2;

/** The night sky: a blue-to-violet gradient, slow floating lights and faint letters drifting down. */
export function drawBackdrop(scene: Phaser.Scene, lang: Lang, d = 0): void {
  const { width: W, height: H } = scene.scale;
  const g = scene.add.graphics().setDepth(d - 10);
  g.fillGradientStyle(0x173a5e, 0x173a5e, 0x40235f, 0x40235f, 1).fillRect(0, 0, W, H);
  // slow floating lights
  for (let i = 0; i < 12; i++) {
    const dot = scene.add.image(Math.random() * W, Math.random() * H, 'lr-dot').setDepth(d - 9)
      .setScale(1 + Math.random() * 2.5).setAlpha(0.12 + Math.random() * 0.2)
      .setTint(Phaser.Utils.Array.GetRandom([0xffffff, 0xffd6a5, 0xa0c4ff, 0xc3a6ff]));
    scene.tweens.add({ targets: dot, y: dot.y - 60 - Math.random() * 80, x: dot.x + (Math.random() - 0.5) * 60, duration: 7000 + Math.random() * 6000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
  // faint letters drifting down like distant rain
  const abc = lang === 'tr' ? 'ABCÇDEFGĞHIİKLMNOÖPRSŞTUÜVYZ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  for (let i = 0; i < 10; i++) {
    const size = 50 + Math.random() * 70;
    const glyph = txt(scene, 30 + Math.random() * (W - 60), -100, abc[Math.floor(Math.random() * abc.length)], {
      title: true, size: Math.round(size), color: '#ffffff', strokeThickness: 0, shadow: false,
    }).setDepth(d - 9).setAlpha(0.05 + Math.random() * 0.04);
    const duration = 22000 + Math.random() * 16000;
    const tw = scene.tweens.add({ targets: glyph, y: H + 100, angle: (Math.random() - 0.5) * 40, duration, repeat: -1 });
    tw.seek(Math.random() * duration);
  }
}

/** The glass board with an empty slot for every cell, and a red danger glow behind each column. */
export function drawBoard(scene: Phaser.Scene, g: Geo, d = 0): Phaser.GameObjects.Image[] {
  // baked once per size: a live Graphics redraws every frame
  const pad = 14 * g.K;
  const PW = COLS * g.CELL + pad * 2, PH = g.BOARD_H + pad * 2 + 4;
  const key = g.K === 1 ? 'lr-board' : `lr-board-${g.CELL}`;
  if (!scene.textures.exists(key)) {
    const gr = scene.make.graphics({ x: 0, y: 0 }, false);
    const r = 30 * g.K;
    gr.fillStyle(0x000000, 0.18).fillRoundedRect(0, 4, PW, PH - 4, r);
    gr.fillStyle(0x0b1020, 0.34).fillRoundedRect(0, 0, PW, PH - 4, r);
    gr.lineStyle(2, 0xffffff, 0.12).strokeRoundedRect(1, 1, PW - 2, PH - 6, r);
    for (let c = 0; c < COLS; c++) {
      for (let rr = 0; rr < ROWS; rr++) {
        gr.fillStyle(0xffffff, 0.05).fillRoundedRect(pad + c * g.CELL + (g.CELL - g.TILE) / 2 + 2, pad + rr * g.CELL + (g.CELL - g.TILE) / 2 + 2, g.TILE - 4, g.TILE - 8, 18 * g.K);
      }
    }
    gr.generateTexture(key, PW, PH);
    gr.destroy();
  }
  scene.add.image(g.BX - pad, g.BY - pad, key).setOrigin(0).setDepth(d);
  const glows: Phaser.GameObjects.Image[] = [];
  for (let c = 0; c < COLS; c++) {
    glows.push(scene.add.image(cellX(g, c), g.BY - 8 * g.K, 'lr-colglow').setOrigin(0.5, 0).setDisplaySize(g.CELL - 2, g.BOARD_H * 0.75)
      .setTint(0xff4d6d).setAlpha(0).setDepth(d + 1).setBlendMode(Phaser.BlendModes.ADD));
  }
  return glows;
}

/** One tile's view: `box` moves and pops (scale 1 = normal), its parts sit in `inner` at the layout's scale. */
export interface TileView {
  box: Phaser.GameObjects.Container;
  bg: Phaser.GameObjects.Image;
  ring: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  val: Phaser.GameObjects.Text;
  timer: Phaser.GameObjects.Graphics;
}

export function tileView(scene: Phaser.Scene, g: Geo, ch: string, kind: Kind, x: number, y: number, d = 0): TileView {
  const TILE = 86;
  const shadow = scene.add.image(0, 7, 'lr-shadow').setDisplaySize(TILE * 1.24, TILE * 1.24).setAlpha(0.6);
  const ring = scene.add.image(0, -2, 'lr-ring').setDisplaySize(TILE * 1.24, TILE * 1.24).setVisible(false);
  const bg = scene.add.image(0, 0, tileKey(kind)).setDisplaySize(TILE, TILE);
  const label = txt(scene, 0, -5, ch, { title: true, size: 48, color: INK[kind], strokeThickness: 0, shadow: false });
  const val = txt(scene, TILE / 2 - 15, TILE / 2 - 20, '', { size: 18, color: INK[kind], strokeThickness: 0, shadow: false });
  val.setFontStyle('bold');
  const timer = scene.add.graphics();
  const parts = [shadow, ring, bg, label, val, timer];
  const box = g.K === 1
    ? scene.add.container(x, y, parts)
    : scene.add.container(x, y, [scene.add.container(0, 0, parts).setScale(g.K)]);
  box.setDepth(d + 5);
  return { box, bg, ring, label, val, timer };
}

/** A tile's face for its kind and state: the texture, the letter and its value (stone shows neither). */
export function paintTile(v: TileView, lang: Lang, ch: string, kind: Kind, sel: boolean, hinted: boolean): void {
  const stone = kind === 'stone';
  v.bg.setTexture(tileKey(kind, sel));
  const ink = sel && (kind === 'normal' || kind === 'cracked') ? INK.sel : INK[kind];
  v.label.setText(stone ? '' : ch).setColor(ink);
  v.val.setText(stone ? '' : String(valueOf(lang, ch))).setColor(ink).setAlpha(0.75);
  v.ring.setVisible(sel || hinted).setTint(sel ? 0xffd08a : 0x7df9ff);
  if (!sel && !hinted) v.ring.setAlpha(1);
  if (kind !== 'cracked') v.timer.clear();
}

/** The next tile waiting above its column: a fill ring, a bobbing chevron, the tile and the LOOK OUT! alert. */
export interface NextView {
  box: Phaser.GameObjects.Container;
  ring: Phaser.GameObjects.Graphics;
  bg: Phaser.GameObjects.Image;
  label: Phaser.GameObjects.Text;
  alert: Phaser.GameObjects.Text;
}

export function nextView(scene: Phaser.Scene, g: Geo, d = 0): NextView {
  const ring = scene.add.graphics();
  const chev = scene.add.image(0, 38, 'lr-chevron').setDisplaySize(24, 14).setAlpha(0.8);
  const bg = scene.add.image(0, 0, 'lr-t-normal').setDisplaySize(56, 56);
  const label = txt(scene, 0, -2, '', { title: true, size: 32, color: INK.normal, strokeThickness: 0, shadow: false });
  const alert = txt(scene, 0, 0, t('lookOut'), { title: true, size: 26, color: '#ff8fa3' }).setVisible(false);
  const parts = [ring, chev, bg, label, alert];
  const box = g.K === 1
    ? scene.add.container(cellX(g, 3), g.LANE_Y, parts)
    : scene.add.container(cellX(g, 3), g.LANE_Y, [scene.add.container(0, 0, parts).setScale(g.K)]);
  box.setDepth(d + 8);
  scene.tweens.add({ targets: chev, y: 42, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return { box, ring, bg, label, alert };
}

/** The ring round the next tile: how far the drop timer has run (`f`), red over a full column. */
export function drawNextRing(ring: Phaser.GameObjects.Graphics, f: number, full: boolean): void {
  const gr = ring.clear();
  gr.lineStyle(5, 0x000000, 0.3).strokeCircle(0, 0, 38);
  if (f > 0) {
    gr.lineStyle(5, full ? 0xff4d6d : 0xffffff, full ? 1 : 0.8);
    gr.beginPath();
    gr.arc(0, 0, 38, -Math.PI / 2, -Math.PI / 2 + f * Math.PI * 2, false);
    gr.strokePath();
  }
}
