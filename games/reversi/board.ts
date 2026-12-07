// The board as the player sees it: the club room behind it, the walnut-framed felt board with its
// grid and star points, the discs (placed, flipped in a wave), the legal-move hints and the key
// cursor, and the disc-count card. The Play scene and the menu's live backdrop (main.ts) draw
// through the same classes, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the board under the HUD and the count
// card under the board; landscape 1280 x 720 has the board on the left and a side column with the
// turn chip, the count card and the rival chips on the right.
import Phaser from 'phaser';
import { isLandscape, txt, burst } from '@core';
import { N } from './ai';

export interface Layout {
  land: boolean;
  cell: number;
  disc: number;
  /** The board's top-left corner. */
  bx: number;
  by: number;
  /** Centre x of the column with the turn chip, the count card and the hint. */
  col: number;
  statusY: number;
  /** The count card's centre, width and height. */
  countY: number;
  countW: number;
  countH: number;
  /** The rival and streak chips (landscape: in the side column; portrait: on the HUD's second row). */
  chipsY: number;
  hintY: number;
  hintW: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    const cell = 70;
    return {
      land: true, cell, disc: 60, bx: 100, by: 112,
      col: 990, statusY: 176, countY: 352, countW: 380, countH: 196, chipsY: 500, hintY: 620, hintW: 400,
    };
  }
  const cell = 82, by = 290;
  return {
    land: false, cell, disc: 70, bx: (720 - N * cell) / 2, by,
    col: 360, statusY: 196, countY: by + N * cell + 100, countW: N * cell, countH: 110, chipsY: 0, hintY: by + N * cell + 205, hintW: 660,
  };
}

/** Deterministic noise for the felt's fibres and the wood's grain. */
function rng(seed: number): () => number {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/**
 * The room and the board, painted once per orientation: a dark green club room under a warm lamp,
 * the board's shadow, a walnut frame with brass corner caps, green felt with fibres and the grid
 * with its four star points.
 */
function room(scene: Phaser.Scene, L: Layout): string {
  const key = `rv-room-${L.land ? 'l' : 'p'}`;
  if (scene.textures.exists(key)) return key;
  const SW = L.land ? 1280 : 720, SH = L.land ? 720 : 1280;
  const tex = scene.textures.createCanvas(key, SW, SH)!;
  const c = tex.getContext();
  const S = N * L.cell, cx = L.bx + S / 2, cy = L.by + S / 2;
  const bg = c.createLinearGradient(0, 0, 0, SH);
  bg.addColorStop(0, '#12301f'); bg.addColorStop(1, '#081a10');
  c.fillStyle = bg; c.fillRect(0, 0, SW, SH);
  // a damask-like wallpaper of faint diamonds
  c.strokeStyle = 'rgba(217,164,65,0.05)'; c.lineWidth = 2;
  for (let y = 0; y < SH + 60; y += 60) for (let x = (y / 60) % 2 ? 30 : 0; x < SW + 60; x += 60) {
    c.beginPath(); c.moveTo(x, y - 18); c.lineTo(x + 14, y); c.lineTo(x, y + 18); c.lineTo(x - 14, y); c.closePath(); c.stroke();
  }
  // the lamp's warm pool over the board
  const lamp = c.createRadialGradient(cx, cy - S * 0.1, 30, cx, cy, S * 1.05);
  lamp.addColorStop(0, 'rgba(255,220,150,0.20)'); lamp.addColorStop(1, 'rgba(255,220,150,0)');
  c.fillStyle = lamp; c.fillRect(0, 0, SW, SH);
  const f = Math.round(L.cell * 0.27), fx = L.bx - f, fy = L.by - f, fs = S + f * 2;
  // the shadow under the board
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 30; c.shadowOffsetY = 14;
  c.fillStyle = '#000'; c.beginPath(); c.roundRect(fx, fy, fs, fs, 18); c.fill();
  c.restore();
  // the walnut frame
  const wood = c.createLinearGradient(fx, fy, fx + fs, fy + fs);
  wood.addColorStop(0, '#8a5428'); wood.addColorStop(0.5, '#6e3f1b'); wood.addColorStop(1, '#5a3114');
  c.fillStyle = wood; c.beginPath(); c.roundRect(fx, fy, fs, fs, 18); c.fill();
  const r = rng(91);
  c.save();
  c.beginPath(); c.roundRect(fx, fy, fs, fs, 18); c.clip();
  for (let i = 0; i < 90; i++) {
    const y0 = fy + r() * fs;
    c.strokeStyle = r() < 0.7 ? `rgba(40,18,4,${0.1 + r() * 0.15})` : `rgba(255,210,150,${0.05 + r() * 0.08})`;
    c.lineWidth = 0.8 + r() * 1.6;
    c.beginPath();
    for (let x = fx; x <= fx + fs; x += 10) { const y = y0 + Math.sin(x * 0.02 + i) * 2.5; if (x === fx) c.moveTo(x, y); else c.lineTo(x, y); }
    c.stroke();
  }
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,220,160,0.35)';
  c.beginPath(); c.roundRect(fx + 2, fy + 2, fs - 4, fs - 4, 16); c.stroke();
  c.lineWidth = 4; c.strokeStyle = '#3a1e08';
  c.beginPath(); c.roundRect(fx, fy, fs, fs, 18); c.stroke();
  // the felt with its fibres
  c.fillStyle = '#1f8a4c'; c.fillRect(L.bx, L.by, S, S);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) if ((i + j) % 2) { c.fillStyle = '#1c8046'; c.fillRect(L.bx + i * L.cell, L.by + j * L.cell, L.cell, L.cell); }
  for (let i = 0; i < S * S / 40; i++) {
    c.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r() * 0.07})` : `rgba(0,0,0,${r() * 0.1})`;
    c.fillRect(L.bx + r() * S, L.by + r() * S, 1, 1 + r() * 1.5);
  }
  const shade = c.createRadialGradient(cx, cy, S * 0.2, cx, cy, S * 0.75);
  shade.addColorStop(0, 'rgba(255,255,220,0.06)'); shade.addColorStop(1, 'rgba(0,0,0,0.22)');
  c.fillStyle = shade; c.fillRect(L.bx, L.by, S, S);
  // the grid and the star points
  c.strokeStyle = '#0f5a2e'; c.lineWidth = 3;
  for (let i = 0; i <= N; i++) {
    c.beginPath(); c.moveTo(L.bx + i * L.cell, L.by); c.lineTo(L.bx + i * L.cell, L.by + S); c.stroke();
    c.beginPath(); c.moveTo(L.bx, L.by + i * L.cell); c.lineTo(L.bx + S, L.by + i * L.cell); c.stroke();
  }
  c.fillStyle = '#0f5a2e';
  for (const [x, y] of [[2, 2], [6, 2], [2, 6], [6, 6]]) { c.beginPath(); c.arc(L.bx + x * L.cell, L.by + y * L.cell, 6, 0, Math.PI * 2); c.fill(); }
  // brass caps on the frame's corners
  for (const [x, y] of [[fx, fy], [fx + fs, fy], [fx, fy + fs], [fx + fs, fy + fs]]) {
    const g = c.createRadialGradient(x - 3, y - 3, 1, x, y, f * 0.62);
    g.addColorStop(0, '#fff1c0'); g.addColorStop(0.5, '#d9a441'); g.addColorStop(1, '#7a5418');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, f * 0.6, 0, Math.PI * 2); c.fill();
    c.lineWidth = 1.5; c.strokeStyle = '#5a3a0c'; c.stroke();
  }
  tex.refresh();
  return key;
}

export class BoardView {
  readonly L: Layout;
  /** Each square's disc. */
  readonly discs: Array<Phaser.GameObjects.Image | null> = new Array(N * N).fill(null);
  readonly cursor: Phaser.GameObjects.Rectangle;
  private hints: Phaser.GameObjects.Arc[] = [];

  /** `base` lifts every depth (the menu draws the board under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0) {
    this.L = L;
    scene.add.image(0, 0, room(scene, L)).setOrigin(0).setDepth(base - 1);
    this.cursor = scene.add.rectangle(0, 0, L.cell - 6, L.cell - 6).setStrokeStyle(5, 0xffd23f).setDepth(base + 15).setVisible(false);
    scene.tweens.add({ targets: this.cursor, alpha: 0.4, duration: 450, yoyo: true, repeat: -1 });
  }

  cx(i: number): number { return this.L.bx + (i % N) * this.L.cell + this.L.cell / 2; }
  cy(i: number): number { return this.L.by + Math.floor(i / N) * this.L.cell + this.L.cell / 2; }

  /** The square under a screen point, or -1. */
  squareAt(x: number, y: number): number {
    const c = Math.floor((x - this.L.bx) / this.L.cell), r = Math.floor((y - this.L.by) / this.L.cell);
    return c < 0 || c >= N || r < 0 || r >= N ? -1 : r * N + c;
  }

  setCursor(i: number): void {
    this.cursor.setPosition(this.cx(i), this.cy(i));
  }

  /** Puts a disc of side p (1 black, 2 white) on a square; `animate` drops it in. */
  put(i: number, p: number, animate: boolean): Phaser.GameObjects.Image {
    this.discs[i]?.destroy();
    const d = this.scene.add.image(this.cx(i), this.cy(i), p === 1 ? 'disc-b' : 'disc-w').setDisplaySize(this.L.disc, this.L.disc).setDepth(this.base + 10);
    this.discs[i] = d;
    if (animate) {
      const s = d.scale;
      d.setScale(s * 1.6).setAlpha(0);
      this.scene.tweens.add({ targets: d, scale: s, alpha: 1, duration: 200, ease: 'Quad.easeIn' });
    }
    return d;
  }

  /** Turns a disc over to side p after `delay` ms: it narrows, shows its other face and widens. */
  flip(j: number, p: number, delay: number, flipped?: (d: Phaser.GameObjects.Image) => void, dust = true): void {
    const d = this.discs[j];
    if (!d) return;
    const sx = this.L.disc / d.width;
    this.scene.tweens.add({
      targets: d, scaleX: 0, duration: 110, delay, ease: 'Quad.easeIn',
      onComplete: () => {
        d.setTexture(p === 1 ? 'disc-b' : 'disc-w');
        this.scene.tweens.add({ targets: d, scaleX: sx, duration: 110, ease: 'Quad.easeOut' });
        if (dust) burst(this.scene, d.x, d.y, p === 1 ? [0x333333, 0xffffff] : [0xffffff, 0xcccccc], 5, 120);
        flipped?.(d);
      },
    });
  }

  /** Pulsing dots on the squares the side to move may play (none for an empty list). */
  showHints(moves: number[]): void {
    this.hints.forEach((h) => h.destroy());
    this.hints = [];
    for (const m of moves) {
      const h = this.scene.add.circle(this.cx(m), this.cy(m), 11 * this.L.cell / 82, 0x000000, 0.35).setDepth(this.base + 5);
      this.scene.tweens.add({ targets: h, scale: 1.3, duration: 500, yoyo: true, repeat: -1 });
      this.hints.push(h);
    }
  }

  /** Clears every disc; `spin` spins them away first. */
  clear(spin = true): void {
    this.discs.forEach((d) => {
      if (!d) return;
      if (!spin) { d.destroy(); return; }
      this.scene.tweens.add({ targets: d, scale: 0, angle: 180, duration: 300, delay: Phaser.Math.Between(0, 250), onComplete: () => d.destroy() });
    });
    this.discs.fill(null);
  }
}

/** The disc-count card: black's disc, name and count on one side (row), white's on the other. */
export class CountPanel {
  readonly nameB: Phaser.GameObjects.Text;
  readonly nameW: Phaser.GameObjects.Text;
  readonly countB: Phaser.GameObjects.Text;
  readonly countW: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, L: Layout, base = 0) {
    const { col, countY: y, countW: w, countH: h } = L;
    const from = scene.children.list.length;
    // a felt card in a thin walnut frame with a brass line, as the board
    scene.add.graphics()
      .fillStyle(0x000000, 0.35).fillRoundedRect(col - w / 2 + 4, y - h / 2 + 6, w, h, 16)
      .fillStyle(0x5a3114).fillRoundedRect(col - w / 2, y - h / 2, w, h, 16)
      .fillStyle(0x0f3a22).fillRoundedRect(col - w / 2 + 7, y - h / 2 + 7, w - 14, h - 14, 11)
      .lineStyle(2, 0xd9a441, 0.8).strokeRoundedRect(col - w / 2 + 7, y - h / 2 + 7, w - 14, h - 14, 11);
    if (L.land) {
      const x0 = col - w / 2 + 56;
      const row = (yy: number, key: string): [Phaser.GameObjects.Text, Phaser.GameObjects.Text] => {
        scene.add.image(x0, yy, key).setDisplaySize(60, 60);
        const name = txt(scene, x0 + 48, yy, '', { title: true, size: 22, color: '#cfe8d6' }).setOrigin(0, 0.5);
        const n = txt(scene, col + w / 2 - 34, yy, '2', { title: true, size: 40 }).setOrigin(1, 0.5);
        return [name, n];
      };
      [this.nameB, this.countB] = row(y - 44, 'disc-b');
      [this.nameW, this.countW] = row(y + 44, 'disc-w');
      scene.add.rectangle(col, y, w - 60, 2, 0xd9a441, 0.5);
    } else {
      const x0 = col - w / 2, x1 = col + w / 2;
      scene.add.image(x0 + 60, y, 'disc-b').setDisplaySize(64, 64);
      this.nameB = txt(scene, x0 + 110, y - 20, '', { title: true, size: 16, color: '#cfe8d6' }).setOrigin(0, 0.5);
      this.countB = txt(scene, x0 + 110, y + 18, '2', { title: true, size: 30 }).setOrigin(0, 0.5);
      scene.add.image(x1 - 60, y, 'disc-w').setDisplaySize(64, 64);
      this.nameW = txt(scene, x1 - 110, y - 20, '', { title: true, size: 16, color: '#cfe8d6' }).setOrigin(1, 0.5);
      this.countW = txt(scene, x1 - 110, y + 18, '2', { title: true, size: 30 }).setOrigin(1, 0.5);
    }
    if (base) for (const o of scene.children.list.slice(from)) (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(base);
  }

  setNames(black: string, white: string): void {
    this.nameB.setText(black);
    this.nameW.setText(white);
  }

  set(black: number, white: number): void {
    this.countB.setText(String(black));
    this.countW.setText(String(white));
  }
}
