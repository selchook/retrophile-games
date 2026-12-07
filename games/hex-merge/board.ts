// The honeycomb as the player sees it: the painted room, the 37 hex slots, the pieces (numbered
// hexes, the bomb, the stone) and the tray. The Play scene and the menu's live backdrop (main.ts)
// draw through the same code, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the board in the middle and the tray
// under it; landscape 1280 x 720 has the board on the left and a side panel on the right with the
// round's messages, the MAX chip, the tray and the swap button.
import Phaser from 'phaser';
import { isLandscape } from '@core';

export const SQ3 = Math.sqrt(3);
/** Board radius in hexes (37 cells). */
export const RADIUS = 3;
export const MAXV = 7;
export const BOMB = 99;
export const STONE = -1;
export const HEX_COLORS: Record<number, number> = {
  1: 0x3ee6ff, 2: 0x5dff7a, 3: 0xffd23f, 4: 0xffa53a, 5: 0xec3013, 6: 0xff4fa3, 7: 0x8b5cff, [BOMB]: 0x2a2a3a,
};
const AXIAL_DIRS: Array<[number, number]> = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];

export interface Layout {
  land: boolean;
  sw: number;
  sh: number;
  /** Hex circumradius. */
  size: number;
  /** The board's centre. */
  cx: number;
  cy: number;
  /** Centre x of the side panel (landscape) or the screen (portrait). */
  col: number;
  /** The tray's box (centre, width, height), the current piece, the next piece and its label. */
  trayX: number;
  trayY: number;
  trayW: number;
  trayH: number;
  curX: number;
  curY: number;
  nextX: number;
  nextY: number;
  nextLabelY: number;
  /** The swap button and the bomb's hint line. */
  swapX: number;
  swapY: number;
  hintY: number;
  /** The MAX chip (portrait: the HUD's second row). */
  maxY: number;
  /** The round's messages (chain, supernova, level, stone). */
  msgY: number;
  msg2Y: number;
  /** The side panel (landscape). */
  panelTop: number;
  panelBottom: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    return {
      land: true, sw: 1280, sh: 720, size: 46, cx: 420, cy: 396, col: 1000,
      trayX: 1000, trayY: 372, trayW: 330, trayH: 160, curX: 925, curY: 380, nextX: 1085, nextY: 390, nextLabelY: 314,
      swapX: 1000, swapY: 502, hintY: 584, maxY: 226, msgY: 132, msg2Y: 172, panelTop: 96, panelBottom: 688,
    };
  }
  return {
    land: false, sw: 720, sh: 1280, size: 60, cx: 360, cy: 590, col: 360,
    trayX: 360, trayY: 1100, trayW: 420, trayH: 160, curX: 290, curY: 1100, nextX: 500, nextY: 1110, nextLabelY: 1042,
    swapX: 638, swapY: 1100, hintY: 1218, maxY: 0, msgY: 210, msg2Y: 260, panelTop: 0, panelBottom: 0,
  };
}

export interface HexCell { q: number; r: number; x: number; y: number; v: number; piece: Phaser.GameObjects.Container | null; nb: number[] }

/** The board's 37 cells at their screen positions, with their neighbours. */
export function makeCells(L: Layout): HexCell[] {
  const cells: HexCell[] = [];
  for (let q = -RADIUS; q <= RADIUS; q++) for (let r = -RADIUS; r <= RADIUS; r++) {
    if (Math.abs(q + r) > RADIUS) continue;
    cells.push({ q, r, x: L.cx + 1.5 * L.size * q, y: L.cy + SQ3 * L.size * (r + q / 2), v: 0, piece: null, nb: [] });
  }
  for (const c of cells) {
    c.nb = AXIAL_DIRS.map(([dq, dr]) => cells.findIndex((o) => o.q === c.q + dq && o.r === c.r + dr)).filter((i) => i >= 0);
  }
  return cells;
}

/** The cells joined to cell i by the same number (flood fill over neighbours). */
export function groupOf(cells: Array<{ v: number; nb: number[] }>, i: number): number[] {
  const v = cells[i].v;
  const seen = new Set([i]);
  const q = [i];
  while (q.length) {
    const c = q.pop()!;
    for (const n of cells[c].nb) if (!seen.has(n) && cells[n].v === v) { seen.add(n); q.push(n); }
  }
  return [...seen];
}

function hexPoints(r: number, cx: number, cy: number): Phaser.Math.Vector2[] {
  const pts: Phaser.Math.Vector2[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k;
    pts.push(new Phaser.Math.Vector2(cx + r * Math.cos(a), cy + r * Math.sin(a)));
  }
  return pts;
}

/** Flat-top hex textures at the layout's size: tintable tile, empty slot and stone. */
export function makeHexTextures(scene: Phaser.Scene, L: Layout): void {
  if (scene.textures.exists('hx-tile')) return;
  const S = L.size, k = S / 60;
  const W = S * 2, H = Math.ceil(SQ3 * S) + 6;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0x000000, 0.5).fillPoints(hexPoints(S - 3, S, H / 2 + 4), true);
  g.fillStyle(0x6e6e6e).fillPoints(hexPoints(S - 3, S, H / 2), true);
  g.fillStyle(0xffffff).fillPoints(hexPoints(S - 9 * k, S, H / 2 - 1), true);
  g.fillStyle(0xcfcfcf).fillPoints(hexPoints(S - 22 * k, S, H / 2 + 2), true);
  g.fillStyle(0xffffff, 0.8).fillRect(S - 22 * k, H / 2 - S * 0.68, 44 * k, 5 * k);
  g.generateTexture('hx-tile', W, H);
  g.clear();
  g.fillStyle(0x000000, 0.45).fillPoints(hexPoints(S - 4, S, H / 2), true);
  g.lineStyle(3, 0x4a3f7a, 1).strokePoints(hexPoints(S - 6, S, H / 2), true);
  g.generateTexture('hx-slot', W, H);
  g.clear();
  g.fillStyle(0x000000, 0.5).fillPoints(hexPoints(S - 3, S, H / 2 + 4), true);
  g.fillStyle(0x4f4a58).fillPoints(hexPoints(S - 3, S, H / 2), true);
  g.fillStyle(0x6d6878).fillPoints(hexPoints(S - 12 * k, S, H / 2 - 2), true);
  g.fillStyle(0x3a3642);
  g.fillCircle(S - 18 * k, H / 2 - 10 * k, 7 * k).fillCircle(S + 16 * k, H / 2 + 8 * k, 9 * k).fillCircle(S + 4 * k, H / 2 - 22 * k, 4 * k).fillCircle(S - 10 * k, H / 2 + 20 * k, 5 * k);
  g.generateTexture('hx-stone', W, H);
  g.destroy();
}

/** Draws a piece into a container: a numbered hex, the bomb (a onebit tile) or a stone. */
export function drawPiece(scene: Phaser.Scene, c: Phaser.GameObjects.Container, v: number, L: Layout): void {
  c.removeAll(true);
  if (v === STONE) { c.add(scene.add.image(0, 0, 'hx-stone')); return; }
  c.add(scene.add.image(0, 0, 'hx-tile').setTint(HEX_COLORS[v]));
  const k = L.size / 60;
  if (v === BOMB) c.add(scene.add.image(0, 0, 'ob', 477).setScale(3.6 * k));
  else c.add(scene.add.text(0, 2 * k, String(v), { fontFamily: '"Press Start 2P", monospace', fontSize: `${Math.round(34 * k)}px`, color: '#ffffff', stroke: '#000000', strokeThickness: 7 * k }).setOrigin(0.5));
}

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

function hexPath(c: CanvasRenderingContext2D, x: number, y: number, r: number, flat = true): void {
  c.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = (Math.PI / 3) * k + (flat ? 0 : Math.PI / 6);
    const px = x + r * Math.cos(a), py = y + r * Math.sin(a);
    if (k) c.lineTo(px, py); else c.moveTo(px, py);
  }
  c.closePath();
}

/**
 * The room behind the board, painted once per orientation: a deep violet night with nebula blooms
 * in the piece colours, a faint honeycomb and a few stars, a big dark hex plate with a glowing
 * violet rim under the slots, the tray's glass box, and in landscape the side panel. `panel` false
 * leaves out the tray and the side panel (the menu's backdrop shows the board only).
 */
export function room(scene: Phaser.Scene, L: Layout, panel = true): string {
  const key = `hx-room-${L.land ? 'l' : 'p'}${panel ? '' : '-bare'}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, L.sw, L.sh)!;
  const c = tex.getContext();
  const bg = c.createLinearGradient(0, 0, 0, L.sh);
  bg.addColorStop(0, '#22163a'); bg.addColorStop(0.5, '#160f26'); bg.addColorStop(1, '#0b0716');
  c.fillStyle = bg; c.fillRect(0, 0, L.sw, L.sh);
  const blooms: Array<[number, number, number]> = L.land
    ? [[0.12, 0.2, 0x3ee6ff], [0.5, 0.9, 0xff4fa3], [0.82, 0.25, 0x8b5cff], [0.3, 0.6, 0xffd23f]]
    : [[0.2, 0.12, 0x3ee6ff], [0.85, 0.35, 0xff4fa3], [0.15, 0.75, 0x8b5cff], [0.8, 0.92, 0xffd23f]];
  for (const [fx, fy, col] of blooms) {
    const x = fx * L.sw, y = fy * L.sh, r = Math.max(L.sw, L.sh) * 0.3;
    const b = c.createRadialGradient(x, y, 0, x, y, r);
    b.addColorStop(0, rgba(col, 0.14)); b.addColorStop(1, rgba(col, 0));
    c.fillStyle = b; c.fillRect(0, 0, L.sw, L.sh);
  }
  // a faint honeycomb over the whole room
  c.strokeStyle = 'rgba(139,92,255,0.07)'; c.lineWidth = 1.5;
  const hr = 26;
  for (let col = 0, x = 0; x < L.sw + hr * 2; col++, x += hr * 1.5) {
    for (let y = (col % 2) * hr * SQ3 / 2; y < L.sh + hr * 2; y += hr * SQ3) { hexPath(c, x, y, hr); c.stroke(); }
  }
  // stars
  let seed = 7;
  const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 70; i++) {
    c.fillStyle = `rgba(255,255,255,${0.15 + rnd() * 0.45})`;
    c.beginPath(); c.arc(rnd() * L.sw, rnd() * L.sh, 0.6 + rnd() * 1.4, 0, Math.PI * 2); c.fill();
  }
  // the board's plate: one big pointy-top hex round the honeycomb, a dark face with a violet glow
  // in the middle, a glowing violet rim and a dashed cyan inner line
  const pr = L.size * 6.8;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 30; c.shadowOffsetY = 12;
  hexPath(c, L.cx, L.cy, pr, false); c.fillStyle = '#120c22'; c.fill();
  c.restore();
  const face = c.createRadialGradient(L.cx, L.cy, pr * 0.15, L.cx, L.cy, pr);
  face.addColorStop(0, 'rgba(70,46,125,0.6)'); face.addColorStop(1, 'rgba(25,16,48,0.92)');
  hexPath(c, L.cx, L.cy, pr, false); c.fillStyle = face; c.fill();
  c.save();
  c.lineJoin = 'round';
  c.shadowColor = 'rgba(139,92,255,0.8)'; c.shadowBlur = 18;
  hexPath(c, L.cx, L.cy, pr - 2, false); c.strokeStyle = 'rgba(170,140,255,0.85)'; c.lineWidth = 3; c.stroke();
  c.restore();
  c.setLineDash([4, 10]);
  hexPath(c, L.cx, L.cy, pr - 12, false); c.strokeStyle = 'rgba(62,230,255,0.3)'; c.lineWidth = 2; c.stroke();
  c.setLineDash([]);
  if (L.land && panel) {
    const x = L.col - 180, y = L.panelTop, w = 360, h = L.panelBottom - L.panelTop;
    c.save();
    c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 20; c.shadowOffsetY = 8;
    c.fillStyle = 'rgba(22,15,40,0.9)'; c.beginPath(); c.roundRect(x, y, w, h, 26); c.fill();
    c.restore();
    c.strokeStyle = 'rgba(170,140,255,0.45)'; c.lineWidth = 2; c.beginPath(); c.roundRect(x + 1, y + 1, w - 2, h - 2, 25); c.stroke();
    // a row of the seven piece colours as little hexes along its top
    for (let v = 1; v <= 7; v++) {
      hexPath(c, L.col + (v - 4) * 30, y + 22, 10); c.fillStyle = rgba(HEX_COLORS[v]); c.fill();
    }
  }
  // the tray: a dark glass box with a violet rim
  if (!panel) { tex.refresh(); return key; }
  const tx = L.trayX - L.trayW / 2, ty = L.trayY - L.trayH / 2;
  c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.roundRect(tx, ty, L.trayW, L.trayH, 20); c.fill();
  c.strokeStyle = '#4a3f7a'; c.lineWidth = 4; c.beginPath(); c.roundRect(tx, ty, L.trayW, L.trayH, 20); c.stroke();
  tex.refresh();
  return key;
}
