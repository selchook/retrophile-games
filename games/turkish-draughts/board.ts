// The board as the player sees it: the coffeehouse table, the lacquered walnut board, the pieces
// and their moves, and the piece-count tray beside or under it. The Play scene and the menu's live
// backdrop (main.ts) draw through the same classes, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the turn chip over the board and the
// tray under it; landscape 1280 x 720 has the board on the left and a side column with the turn
// chip, the tray and the rival chips on the right.
import Phaser from 'phaser';
import { burst, isLandscape, txt, t } from '@core';
import { W, type Move } from './rules';

export interface Layout {
  land: boolean;
  /** Side of a square. */
  cell: number;
  /** The board's top-left corner (square a8 as white sees it). */
  bx: number;
  by: number;
  /** Board side (8 squares). */
  size: number;
  /** A piece's diameter. */
  piece: number;
  /** Centre x of the column with the turn chip, the tray and the hint. */
  col: number;
  /** The turn chip. */
  statusY: number;
  /** The piece-count tray's centre, width and height. */
  trayY: number;
  trayW: number;
  trayH: number;
  /** The rival and streak chips (landscape: in the side column; portrait: on the HUD's second row). */
  chipsY: number;
  /** The touch hint. */
  hintY: number;
  hintW: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    const cell = 70, size = 8 * cell;
    return {
      land: true, cell, size, bx: 440 - size / 2, by: 124, piece: 60,
      col: 1000, statusY: 176, trayY: 346, trayW: 380, trayH: 196, chipsY: 490, hintY: 600, hintW: 380,
    };
  }
  const cell = 82, size = 8 * cell;
  return {
    land: false, cell, size, bx: (720 - size) / 2, by: 290, piece: 70,
    col: 360, statusY: 196, trayY: 290 + size + 100, trayW: size, trayH: 110, chipsY: 0, hintY: 290 + size + 200, hintW: 660,
  };
}

/** A tiny seeded random source, so the painted grain is the same every time. */
function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/** Wood grain: long wavy fibres over a rectangle (clip first). */
function grain(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: () => number, dark: string, light: string, density = 3.5): void {
  const n = Math.round(h / density);
  for (let i = 0; i < n; i++) {
    const y0 = y + r() * h, amp = 0.6 + r() * 2.2, ph = r() * 6, f = 0.006 + r() * 0.02;
    c.strokeStyle = r() < 0.22 ? light : dark;
    c.globalAlpha = 0.08 + r() * 0.16;
    c.lineWidth = 0.6 + r() * 1.4;
    c.beginPath();
    for (let xx = x - 4; xx <= x + w + 4; xx += 8) {
      const yy = y0 + Math.sin(xx * f + ph) * amp;
      xx < x ? c.moveTo(xx, yy) : c.lineTo(xx, yy);
    }
    c.stroke();
  }
  c.globalAlpha = 1;
}

/** A brass stud with a highlight. */
export function stud(c: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.45)';
  c.beginPath(); c.arc(x + r * 0.2, y + r * 0.35, r * 1.1, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, '#fff2c0'); g.addColorStop(0.45, '#e0b050'); g.addColorStop(1, '#6e4a12');
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** The squares of a board, `n` x `n` from (x, y), each `s` wide, with grain (light top-left). */
export function paintSquares(c: CanvasRenderingContext2D, x: number, y: number, s: number, n: number, r: () => number): void {
  for (let row = 0; row < n; row++) for (let col = 0; col < n; col++) {
    const dark = (row + col) % 2 === 1;
    const sx = x + col * s, sy = y + row * s;
    const g = c.createLinearGradient(sx, sy, sx + s, sy + s);
    g.addColorStop(0, dark ? '#c8894c' : '#f0cf9c'); g.addColorStop(1, dark ? '#b07438' : '#e2bb82');
    c.fillStyle = g; c.fillRect(sx, sy, s, s);
    c.save();
    c.beginPath(); c.rect(sx, sy, s, s); c.clip();
    grain(c, sx, sy, s, s, r, dark ? '#6e3f16' : '#a8763e', '#fff3da', 5);
    c.restore();
  }
}

/**
 * The room, painted once per orientation: a dark walnut table in planks, a warm lamp light over the
 * board, and the board itself: a lacquered walnut frame with a brass inlay and brass corner caps,
 * squares of maple and cherry with their grain.
 */
function room(scene: Phaser.Scene, L: Layout): string {
  const key = `dama-room-${L.land ? 'l' : 'p'}`;
  if (scene.textures.exists(key)) return key;
  const SW = L.land ? 1280 : 720, SH = L.land ? 720 : 1280;
  const tex = scene.textures.createCanvas(key, SW, SH)!;
  const c = tex.getContext();
  const r = seeded(L.land ? 1717 : 4242);
  // the table: planks of dark walnut
  const plank = L.land ? 96 : 112;
  for (let y = -20, i = 0; y < SH; y += plank, i++) {
    const g = c.createLinearGradient(0, y, 0, y + plank);
    const base = i % 2 ? ['#3b2313', '#2c190c'] : ['#432817', '#311c0e'];
    g.addColorStop(0, base[0]); g.addColorStop(1, base[1]);
    c.fillStyle = g; c.fillRect(0, y, SW, plank);
    grain(c, 0, y, SW, plank, r, '#160b04', '#8a5a32', 3);
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, y + plank - 2, SW, 2);
    c.fillStyle = 'rgba(255,220,170,0.06)'; c.fillRect(0, y + plank, SW, 1.5);
  }
  // lamp light over the board, dark corners
  const cx = L.bx + L.size / 2, cy = L.by + L.size / 2;
  const lamp = c.createRadialGradient(cx, cy, L.size * 0.2, cx, cy, Math.max(SW, SH) * 0.75);
  lamp.addColorStop(0, 'rgba(255,196,120,0.16)'); lamp.addColorStop(0.5, 'rgba(255,170,90,0.04)'); lamp.addColorStop(1, 'rgba(0,0,0,0.5)');
  c.fillStyle = lamp; c.fillRect(0, 0, SW, SH);
  // the board's frame
  const m = Math.round(L.cell * 0.32), fx = L.bx - m, fy = L.by - m, fs = L.size + m * 2;
  const frame = new Path2D(); frame.roundRect(fx, fy, fs, fs, 16);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.65)'; c.shadowBlur = 30; c.shadowOffsetY = 14;
  c.fillStyle = '#5a3215'; c.fill(frame);
  c.restore();
  c.save(); c.clip(frame);
  const fg = c.createLinearGradient(fx, fy, fx, fy + fs);
  fg.addColorStop(0, '#8a5226'); fg.addColorStop(0.5, '#6a3a18'); fg.addColorStop(1, '#4a260c');
  c.fillStyle = fg; c.fillRect(fx, fy, fs, fs);
  grain(c, fx, fy, fs, fs, r, '#2a1406', '#c48a52', 4);
  // lacquer gloss along the top
  const gl = c.createLinearGradient(0, fy, 0, fy + m);
  gl.addColorStop(0, 'rgba(255,230,190,0.35)'); gl.addColorStop(1, 'rgba(255,230,190,0)');
  c.fillStyle = gl; c.fillRect(fx, fy, fs, m);
  c.restore();
  c.lineWidth = 3; c.strokeStyle = '#2a1406'; c.stroke(frame);
  // the brass inlay round the squares
  c.lineWidth = 2.5; c.strokeStyle = 'rgba(224,176,80,0.85)';
  c.strokeRect(L.bx - m * 0.45, L.by - m * 0.45, L.size + m * 0.9, L.size + m * 0.9);
  // the squares, sunk a little into the frame
  paintSquares(c, L.bx, L.by, L.cell, 8, r);
  c.save();
  c.beginPath(); c.rect(L.bx, L.by, L.size, L.size); c.clip();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 10;
  c.lineWidth = 8; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.strokeRect(L.bx - 4, L.by - 4, L.size + 8, L.size + 8);
  c.restore();
  c.lineWidth = 2.5; c.strokeStyle = '#2a1406'; c.strokeRect(L.bx, L.by, L.size, L.size);
  // brass corner caps
  for (const [x, y, sx, sy] of [[fx, fy, 1, 1], [fx + fs, fy, -1, 1], [fx, fy + fs, 1, -1], [fx + fs, fy + fs, -1, -1]]) {
    c.save(); c.translate(x, y); c.scale(sx, sy);
    const k = m + 6;
    const bg = c.createLinearGradient(0, 0, k, k);
    bg.addColorStop(0, '#f6d77a'); bg.addColorStop(0.5, '#c99a3a'); bg.addColorStop(1, '#7a5214');
    c.fillStyle = bg;
    c.beginPath(); c.moveTo(3, 3 + 12); c.quadraticCurveTo(3, 3, 3 + 12, 3); c.lineTo(k * 1.5, 3); c.lineTo(k * 1.5, 9); c.lineTo(9, 9); c.lineTo(9, k * 1.5); c.lineTo(3, k * 1.5); c.closePath(); c.fill();
    c.strokeStyle = '#5a3a0c'; c.lineWidth = 1.2; c.stroke();
    stud(c, 10, 10, 4);
    c.restore();
  }
  tex.refresh();
  return key;
}

/** The crown on a dama and the cross on a piece about to be taken (generated once). */
function makeMarks(scene: Phaser.Scene): void {
  if (scene.textures.exists('crown')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0x7a4a00).fillPoints([{ x: 4, y: 40 }, { x: 4, y: 12 }, { x: 16, y: 26 }, { x: 28, y: 6 }, { x: 40, y: 26 }, { x: 52, y: 12 }, { x: 52, y: 40 }], true);
  g.fillStyle(0xffd23f).fillPoints([{ x: 8, y: 36 }, { x: 8, y: 20 }, { x: 17, y: 30 }, { x: 28, y: 13 }, { x: 39, y: 30 }, { x: 48, y: 20 }, { x: 48, y: 36 }], true);
  g.fillStyle(0xec3013).fillCircle(28, 30, 4);
  g.generateTexture('crown', 56, 44);
  g.clear();
  g.lineStyle(9, 0x000000, 0.6).lineBetween(8, 8, 40, 40).lineBetween(40, 8, 8, 40);
  g.lineStyle(5, 0xff4a2a).lineBetween(8, 8, 40, 40).lineBetween(40, 8, 8, 40);
  g.generateTexture('xmark', 48, 48);
  g.clear();
  g.fillStyle(0x000000, 0.18).fillCircle(32, 32, 27).fillStyle(0x000000, 0.2).fillCircle(32, 32, 24);
  g.generateTexture('pc-shadow', 64, 64);
  g.destroy();
}

export class BoardView {
  readonly L: Layout;
  /** The piece on each absolute square. */
  readonly sprites: Array<Phaser.GameObjects.Container | null> = new Array(64).fill(null);
  /** The board turned (black at the bottom), so each player sees their own pieces at the bottom. */
  flip = false;
  private last: Phaser.GameObjects.Rectangle[] = [];

  /** `base` lifts every depth (the menu draws the board under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), readonly base = 0) {
    this.L = L;
    makeMarks(scene);
    scene.add.image(0, 0, room(scene, L)).setOrigin(0).setDepth(base - 1);
  }

  /** Board square (absolute) -> on-screen square. */
  view(i: number): number { return this.flip ? 63 - i : i; }
  abs(v: number): number { return this.flip ? 63 - v : v; }
  sx(i: number): number { return this.L.bx + (this.view(i) % 8) * this.L.cell + this.L.cell / 2; }
  sy(i: number): number { return this.L.by + Math.floor(this.view(i) / 8) * this.L.cell + this.L.cell / 2; }

  /** The absolute square under a point, or -1 off the board. */
  squareAt(x: number, y: number): number {
    const c = Math.floor((x - this.L.bx) / this.L.cell), r = Math.floor((y - this.L.by) / this.L.cell);
    if (c < 0 || c > 7 || r < 0 || r > 7) return -1;
    return this.abs(r * 8 + c);
  }

  /** A piece (and its dama crown) on square i, from the board's value there. */
  makePiece(p: number, i: number): Phaser.GameObjects.Container {
    const key = p > 0 ? 'pc-w' : 'pc-b', d = this.L.piece;
    const c = this.scene.add.container(this.sx(i), this.sy(i)).setDepth(this.base + 10);
    c.add(this.scene.add.image(d * 0.03, d * 0.07, 'pc-shadow').setDisplaySize(d, d));
    c.add(this.scene.add.image(0, 0, key).setDisplaySize(d, d));
    if (Math.abs(p) === 2) this.crown(c, key);
    this.sprites[i] = c;
    return c;
  }

  /** A dama: a second piece stacked on top with a crown. */
  crown(c: Phaser.GameObjects.Container, key: string): void {
    if (c.getData('king')) return;
    c.setData('king', true);
    const d = this.L.piece, k = d / 70;
    c.add([this.scene.add.image(0, -7 * k, key).setDisplaySize(d * 0.92, d * 0.92), this.scene.add.image(0, -9 * k, 'crown').setDisplaySize(40 * k, 31 * k)]);
  }

  /** Lays out every piece of `board`; `animate` pops them in one after another. */
  reset(board: Int8Array, animate = true): void {
    this.sprites.forEach((s) => s?.destroy());
    this.sprites.fill(null);
    this.clearLast();
    for (let i = 0; i < 64; i++) if (board[i]) {
      const s = this.makePiece(board[i], i);
      if (!animate) continue;
      s.setScale(0);
      this.scene.tweens.add({ targets: s, scale: 1, duration: 260, delay: this.view(i) * 6, ease: 'Back.easeOut' });
    }
  }

  /** Marks the squares of the last move. */
  showLast(from: number, to: number): void {
    this.clearLast();
    this.last = [from, to].map((x) => this.scene.add.rectangle(this.sx(x), this.sy(x), this.L.cell, this.L.cell, 0xffd23f, 0.24).setDepth(this.base + 1));
  }

  clearLast(): void {
    this.last.forEach((o) => o.destroy());
    this.last = [];
  }

  /**
   * Plays a move on the pieces (the board array is the caller's): the piece lifts, hops along its
   * path, and each piece it jumps leaves at that hop with a burst. `onHop(k, x)` after each landing
   * (sounds), `done(sprite)` once it has settled on its last square.
   */
  animate(m: Move, mover: number, onHop: (k: number, x: number, took: boolean) => void, done: (sprite: Phaser.GameObjects.Container) => void): void {
    const sprite = this.sprites[m.from]!;
    this.sprites[m.from] = null;
    sprite.setDepth(this.base + 20);
    const to = m.path[m.path.length - 1];
    this.showLast(m.from, to);
    const hop = m.caps.length ? 230 : 200;
    const tweens: Phaser.Types.Tweens.TweenBuilderConfig[] = m.path.map((sq, k) => ({
      targets: sprite, x: this.sx(sq), y: this.sy(sq), duration: hop, ease: 'Quad.easeInOut',
      onComplete: () => {
        const victim = m.caps[k];
        const v = victim !== undefined ? this.sprites[victim] : null;
        if (v) {
          this.sprites[victim] = null;
          burst(this.scene, v.x, v.y, mover === W ? [0x333333, 0x777777] : [0xffffff, 0xd8d0c0], 14, 240);
          this.scene.tweens.add({ targets: v, scale: 0, alpha: 0, angle: 180, duration: 220, onComplete: () => v.destroy() });
        }
        onHop(k, sprite.x, !!v);
      },
    }));
    tweens.unshift({ targets: sprite, scale: 1.15, duration: 80 });
    tweens.push({ targets: sprite, scale: 1, duration: 90 });
    this.scene.tweens.chain({
      tweens,
      onComplete: () => {
        this.sprites[to] = sprite;
        sprite.setDepth(this.base + 10);
        done(sprite);
      },
    });
  }
}

/** The piece-count tray: each side's piece, name and pieces left, on a walnut tray with a brass rim. */
export class CountTray {
  readonly mine: Phaser.GameObjects.Text;
  readonly theirs: Phaser.GameObjects.Text;
  private iconMe: Phaser.GameObjects.Image;
  private iconThem: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene, L: Layout, rivalName: string, base = 0) {
    const { col, trayY: y, trayW: w, trayH: h } = L;
    const from = scene.children.list.length;
    scene.add.image(col, y, tray(scene, w, h));
    if (L.land) {
      // two rows, you over the rival, the count on the right
      const x0 = col - w / 2 + 56;
      const row = (yy: number, name: string): [Phaser.GameObjects.Image, Phaser.GameObjects.Text] => {
        const icon = scene.add.image(x0, yy, 'pc-w').setDisplaySize(52, 52);
        txt(scene, x0 + 44, yy, name, { title: true, size: 22, color: '#f6e6c8' }).setOrigin(0, 0.5);
        return [icon, txt(scene, col + w / 2 - 40, yy, '16', { title: true, size: 40, color: '#ffe7a8' }).setOrigin(1, 0.5)];
      };
      [this.iconMe, this.mine] = row(y - 44, t('you'));
      [this.iconThem, this.theirs] = row(y + 44, rivalName);
      scene.add.rectangle(col, y, w - 64, 2, 0xe0b050, 0.6);
    } else {
      const x0 = col - w / 2 + 60, x1 = col + w / 2 - 60;
      this.iconMe = scene.add.image(x0, y, 'pc-w').setDisplaySize(60, 60);
      txt(scene, x0 + 50, y - 20, t('you'), { title: true, size: 16, color: '#f6e6c8' }).setOrigin(0, 0.5);
      this.mine = txt(scene, x0 + 50, y + 18, '16', { title: true, size: 30, color: '#ffe7a8' }).setOrigin(0, 0.5);
      this.iconThem = scene.add.image(x1, y, 'pc-b').setDisplaySize(60, 60);
      txt(scene, x1 - 50, y - 20, rivalName, { title: true, size: 16, color: '#f6e6c8' }).setOrigin(1, 0.5);
      this.theirs = txt(scene, x1 - 50, y + 18, '16', { title: true, size: 30, color: '#ffe7a8' }).setOrigin(1, 0.5);
    }
    if (base) for (const o of scene.children.list.slice(from)) (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(base);
  }

  /** Which colour each side plays this round. */
  sides(mineWhite: boolean): void {
    this.iconMe.setTexture(mineWhite ? 'pc-w' : 'pc-b');
    this.iconThem.setTexture(mineWhite ? 'pc-b' : 'pc-w');
  }

  set(mine: number, theirs: number): void {
    this.mine.setText(String(mine));
    this.theirs.setText(String(theirs));
  }
}

/** The tray's texture: dark walnut, a brass rim, a felt-lined well (painted once per size). */
function tray(scene: Phaser.Scene, w: number, h: number): string {
  const key = `dama-tray-${w}x${h}`;
  if (scene.textures.exists(key)) return key;
  const pad = 16;
  const tex = scene.textures.createCanvas(key, w + pad * 2, h + pad * 2)!;
  const c = tex.getContext();
  c.translate(pad, pad);
  const outer = new Path2D(); outer.roundRect(0, 0, w, h, 16);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 14; c.shadowOffsetY = 6;
  c.fillStyle = '#4a2810'; c.fill(outer);
  c.restore();
  c.save(); c.clip(outer);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#7a4520'); g.addColorStop(1, '#40220c');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
  grain(c, 0, 0, w, h, seeded(w * 7 + h), '#1e0e04', '#b07a48', 4);
  c.restore();
  const inner = new Path2D(); inner.roundRect(9, 9, w - 18, h - 18, 10);
  c.fillStyle = 'rgba(28,14,6,0.82)'; c.fill(inner);
  c.save(); c.clip(inner);
  c.shadowColor = 'rgba(0,0,0,0.8)'; c.shadowBlur = 8;
  c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,0.7)'; c.stroke(inner);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(224,176,80,0.75)'; c.stroke(inner);
  c.lineWidth = 2.5; c.strokeStyle = '#2a1406'; c.stroke(outer);
  tex.refresh();
  return key;
}
