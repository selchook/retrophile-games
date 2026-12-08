// The grid as the player sees it: the workshop wall, the grid's panel, the tank and the drain, and
// the pipes in their grey / green / water-filled art. The Play scene and the menu's live backdrop
// (main.ts) draw through the same functions, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the countdown chip above the grid and
// the FLOW NOW button with its bonus chip under it; landscape 1280 x 720 has the grid on the left
// and a side column on the right with the countdown, the FLOW NOW button and its bonus.
import Phaser from 'phaser';
import { isLandscape, HUD_ROW2_Y } from '@core';
import type { Kind } from './logic';

/** Sprite offset inside a 220-unit cell so every opening sits on the cell edge centre. */
export const OFF: Record<Kind, [number, number]> = { elbow: [30, 30], straight: [0, 0], tee: [0, 30], cross: [0, 0] };
export const UNIT = 220;

export interface Layout {
  land: boolean;
  sw: number;
  sh: number;
  /** The grid's centre and the room it (with the tank and the drain) may take. */
  cx: number;
  cy: number;
  maxW: number;
  maxH: number;
  maxCell: number;
  /** Centre x of the side column (landscape) or the screen (portrait). */
  col: number;
  /** The countdown chip and its bar's width. */
  timerY: number;
  barW: number;
  /** FLOW NOW: the round face, and the chip with the early bonus beside or under it. */
  faceX: number;
  faceY: number;
  faceR: number;
  chipX: number;
  chipY: number;
  chipAlign: 'left' | 'center';
  /** The promise of the early bonus when the water opens. */
  popY: number;
  /** The LEVEL CLEAR / WATER BLOCKED band: centre x and width. */
  bandX: number;
  bandW: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    const col = 1020;
    return {
      land: true, sw: 1280, sh: 720, cx: 470, cy: 398, maxW: 560, maxH: 628, maxCell: 100, col,
      timerY: 170, barW: 220, faceX: col, faceY: 292, faceR: 60, chipX: col, chipY: 396, chipAlign: 'center',
      popY: 470, bandX: 470, bandW: 760,
    };
  }
  return {
    land: false, sw: 720, sh: 1280, cx: 360, cy: 650, maxW: 640, maxH: 1000, maxCell: 110, col: 360,
    timerY: HUD_ROW2_Y, barW: 260, faceX: 262, faceY: 1198, faceR: 54, chipX: 332, chipY: 1198, chipAlign: 'left',
    popY: 200, bandX: 360, bandW: 720,
  };
}

export interface Geom { cell: number; x0: number; y0: number; cols: number; rows: number }

/** Cell size and top-left of a grid of cols x rows (the tank and the drain take 1.7 cells more). */
export function geom(L: Layout, cols: number, rows: number): Geom {
  const cell = Math.floor(Math.min(L.maxW / cols, L.maxH / (rows + 1.7), L.maxCell));
  return { cell, cols, rows, x0: L.cx - (cols * cell) / 2, y0: Math.round(L.cy - (rows * cell) / 2) };
}

export function cellXY(g: Geom, i: number): { x: number; y: number } {
  return { x: g.x0 + (i % g.cols) * g.cell + g.cell / 2, y: g.y0 + Math.floor(i / g.cols) * g.cell + g.cell / 2 };
}

/**
 * The workshop wall, painted once per orientation: slate-blue tiles with dark grout, a few big
 * pipes running behind with rivets, and a darker rim.
 */
export function drawRoom(scene: Phaser.Scene, L: Layout, depth: number): Phaser.GameObjects.Image {
  const key = `pf-room-${L.land ? 'l' : 'p'}`;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, L.sw, L.sh)!;
    const c = tex.getContext();
    const bg = c.createLinearGradient(0, 0, 0, L.sh);
    bg.addColorStop(0, '#1d2b3a'); bg.addColorStop(1, '#101820');
    c.fillStyle = bg; c.fillRect(0, 0, L.sw, L.sh);
    // the wall's tiles
    const t = 64;
    for (let y = 0; y < L.sh; y += t) for (let x = 0; x < L.sw; x += t) {
      c.fillStyle = (x / t + y / t) % 2 ? 'rgba(255,255,255,0.025)' : 'rgba(255,255,255,0.045)';
      c.fillRect(x + 2, y + 2, t - 4, t - 4);
    }
    // big pipes behind: two across, one down, with flanges and rivets
    const pipe = (x1: number, y1: number, x2: number, y2: number, w: number): void => {
      const horiz = y1 === y2;
      const g = horiz ? c.createLinearGradient(0, y1 - w / 2, 0, y1 + w / 2) : c.createLinearGradient(x1 - w / 2, 0, x1 + w / 2, 0);
      g.addColorStop(0, 'rgba(90,120,150,0.22)'); g.addColorStop(0.4, 'rgba(150,180,210,0.26)'); g.addColorStop(1, 'rgba(30,45,60,0.3)');
      c.fillStyle = g;
      if (horiz) c.fillRect(x1, y1 - w / 2, x2 - x1, w); else c.fillRect(x1 - w / 2, y1, w, y2 - y1);
      for (let s = 0; s < 1; s += 0.22) {
        const fx = x1 + (x2 - x1) * (s + 0.1), fy = y1 + (y2 - y1) * (s + 0.1);
        c.fillStyle = 'rgba(120,150,180,0.25)';
        if (horiz) c.fillRect(fx - 7, fy - w / 2 - 6, 14, w + 12); else c.fillRect(fx - w / 2 - 6, fy - 7, w + 12, 14);
        c.fillStyle = 'rgba(200,220,240,0.25)';
        for (const k of [-1, 1]) { c.beginPath(); c.arc(horiz ? fx : fx + k * (w / 2 + 2), horiz ? fy + k * (w / 2 + 2) : fy, 2.5, 0, Math.PI * 2); c.fill(); }
      }
    };
    pipe(0, L.sh * 0.18, L.sw, L.sh * 0.18, 34);
    pipe(0, L.sh * 0.86, L.sw, L.sh * 0.86, 26);
    pipe(L.sw * (L.land ? 0.83 : 0.9), 0, L.sw * (L.land ? 0.83 : 0.9), L.sh, 30);
    const R = Math.max(L.sw, L.sh);
    const vg = c.createRadialGradient(L.cx, L.cy, R * 0.25, L.cx, L.cy, R * 0.8);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    c.fillStyle = vg; c.fillRect(0, 0, L.sw, L.sh);
    tex.refresh();
  }
  return scene.add.image(0, 0, key).setOrigin(0).setDepth(depth);
}

/** The grid's dark panel with its checkered cells and a steel-blue rim. */
export function drawPanel(scene: Phaser.Scene, g: Geom): Phaser.GameObjects.Graphics {
  const gr = scene.add.graphics();
  const { x0, y0, cell, cols, rows } = g;
  gr.fillStyle(0x000000, 0.45).fillRoundedRect(x0 - 12, y0 - 12, cols * cell + 24, rows * cell + 24, 14);
  gr.lineStyle(5, 0x3a5a78, 1).strokeRoundedRect(x0 - 12, y0 - 12, cols * cell + 24, rows * cell + 24, 14);
  for (let i = 0; i < cols * rows; i++) {
    const x = x0 + (i % cols) * cell, y = y0 + Math.floor(i / cols) * cell;
    gr.fillStyle((i + Math.floor(i / cols)) % 2 ? 0x22303f : 0x1c2834, 1).fillRect(x + 2, y + 2, cell - 4, cell - 4);
  }
  return gr;
}

/**
 * The tank over the source column and the drain grate under the drain column, each with a pipe
 * stub; a drop bobs on the tank. Returns the stubs (their art changes as the water comes) and every
 * object made, for the caller's layer.
 */
export function drawEnds(scene: Phaser.Scene, g: Geom, cs: number, cd: number): {
  srcStub: Phaser.GameObjects.Image; drnStub: Phaser.GameObjects.Image; objs: Phaser.GameObjects.GameObject[];
} {
  const cl = g.cell;
  const sx = g.x0 + cs * cl + cl / 2, dx = g.x0 + cd * cl + cl / 2;
  const yb = g.y0 + g.rows * cl;
  const pw = (cl * 102) / UNIT;
  const srcStub = scene.add.image(sx, g.y0 - cl * 0.18, 'pf-green-straight').setDisplaySize(pw, cl * 0.42);
  const drnStub = scene.add.image(dx, yb + cl * 0.18, 'pf-grey-straight').setDisplaySize(pw, cl * 0.42);
  const gr = scene.add.graphics();
  // source tank
  gr.fillStyle(0x000000, 0.6).fillRoundedRect(sx - cl * 0.5, g.y0 - cl * 0.86, cl, cl * 0.56, 10);
  gr.fillStyle(0x1f6fd1).fillRoundedRect(sx - cl * 0.46, g.y0 - cl * 0.84, cl * 0.92, cl * 0.5, 8);
  gr.fillStyle(0x3ee6ff).fillRoundedRect(sx - cl * 0.4, g.y0 - cl * 0.8, cl * 0.8, cl * 0.14, 6);
  // drain grate
  gr.fillStyle(0x000000, 0.6).fillRoundedRect(dx - cl * 0.5, yb + cl * 0.3, cl, cl * 0.56, 10);
  gr.fillStyle(0x5d6b78).fillRoundedRect(dx - cl * 0.46, yb + cl * 0.32, cl * 0.92, cl * 0.5, 8);
  gr.fillStyle(0x1a222b);
  for (let k = 0; k < 4; k++) gr.fillRect(dx - cl * 0.36 + k * cl * 0.2, yb + cl * 0.38, cl * 0.1, cl * 0.38);
  const drop = scene.add.circle(sx, g.y0 - cl * 0.58, cl * 0.1, 0xffffff, 0.8);
  scene.tweens.add({ targets: drop, y: drop.y - 8, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  return { srcStub, drnStub, objs: [srcStub, drnStub, gr, drop] };
}

export interface PipeView {
  c: Phaser.GameObjects.Container;
  grey: Phaser.GameObjects.Image;
  green: Phaser.GameObjects.Image;
  water: Phaser.GameObjects.Image;
}

/** A pipe of a kind turned r quarter turns, in its three looks (grey, green, water fading in). */
export function makePipe(scene: Phaser.Scene, x: number, y: number, kind: Kind, r: number): PipeView {
  const [ox, oy] = OFF[kind];
  const c = scene.add.container(x, y).setAngle(r * 90);
  const grey = scene.add.image(ox, oy, `pf-grey-${kind}`);
  const green = scene.add.image(ox, oy, `pf-green-${kind}`).setVisible(false);
  const water = scene.add.image(ox, oy, `pf-water-${kind}`).setAlpha(0);
  c.add([grey, green, water]);
  return { c, grey, green, water };
}

/** A faucet with a drop, white, for the FLOW NOW face (the game's own glyph). */
export function tapArt(scene: Phaser.Scene): string {
  const key = 'pf-tap';
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, 128, 128)!;
  const c = tex.getContext();
  c.fillStyle = '#ffffff'; c.strokeStyle = '#ffffff'; c.lineCap = 'round'; c.lineJoin = 'round';
  // the handle on top
  c.lineWidth = 9; c.beginPath(); c.moveTo(34, 22); c.lineTo(74, 22); c.stroke();
  c.fillRect(50, 22, 8, 16);
  // the body and the spout bending down
  c.beginPath(); c.roundRect(18, 38, 60, 26, 10); c.fill();
  c.beginPath(); c.moveTo(66, 38); c.lineTo(92, 38); c.quadraticCurveTo(108, 38, 108, 56); c.lineTo(108, 66); c.lineTo(90, 66); c.lineTo(90, 60); c.quadraticCurveTo(90, 56, 86, 56); c.lineTo(66, 56); c.closePath(); c.fill();
  // the wall it comes out of
  c.fillRect(6, 30, 12, 42);
  // a drop falling from the spout
  c.beginPath(); c.moveTo(99, 78); c.quadraticCurveTo(112, 98, 99, 110); c.quadraticCurveTo(86, 98, 99, 78); c.fill();
  tex.refresh();
  return key;
}
