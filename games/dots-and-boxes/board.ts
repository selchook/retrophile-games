// The board as the player sees it: its frame, the empty line slots, the dots, the drawn lines and
// the claimed boxes, and the score panel beside or under it. The Play scene and the menu's live
// backdrop (main.ts) draw through the same class, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the board under the HUD and the score
// panel under the board; landscape 1280 x 720 has the board on the left and a side column with the
// turn chip, the score card and the rival chips on the right.
import Phaser from 'phaser';
import { isLandscape, txt, t } from '@core';
import { B, LINES, isH } from './ai';

export const ME = 0x3ee6ff, THEM = 0xff4fa3;
export const ME_S = '#3ee6ff', THEM_S = '#ff4fa3';

export interface Layout {
  land: boolean;
  /** Distance between neighbouring dots. */
  cell: number;
  /** The first (top-left) dot. */
  bx: number;
  by: number;
  /** Board side, dot to dot. */
  size: number;
  /** Centre x of the column with the turn chip, the score card and the hint. */
  col: number;
  /** The turn chip. */
  statusY: number;
  /** The score card's centre, width and height. */
  scoreY: number;
  scoreW: number;
  scoreH: number;
  /** The rival and streak chips (landscape: in the side column; portrait: on the HUD's second row). */
  chipsY: number;
  /** The touch hint under the score card. */
  hintY: number;
  hintW: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    const cell = 104, size = B * cell;
    return {
      land: true, cell, size, bx: 250 - cell / 2 + 20, by: 150,
      col: 1000, statusY: 196, scoreY: 372, scoreW: 380, scoreH: 196, chipsY: 512, hintY: 660, hintW: 400,
    };
  }
  const cell = 120, size = B * cell;
  return {
    land: false, cell, size, bx: (720 - size) / 2, by: 330,
    col: 360, statusY: 206, scoreY: 330 + size + 120, scoreW: size + 40, scoreH: 120, chipsY: 0, hintY: 330 + size + 230, hintW: 660,
  };
}

/**
 * The room behind the board, painted once per orientation: a deep navy gradient dotted like graph
 * paper, a soft cyan and pink glow behind the board, and the board's dark glass frame with a neon
 * cyan rim.
 */
function backdrop(scene: Phaser.Scene, L: Layout): string {
  const key = `dots-room-${L.land ? 'l' : 'p'}`;
  if (scene.textures.exists(key)) return key;
  const W = L.land ? 1280 : 720, H = L.land ? 720 : 1280;
  const tex = scene.textures.createCanvas(key, W, H)!;
  const c = tex.getContext();
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#15173f'); bg.addColorStop(1, '#0a0b22');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(154,164,255,0.07)';
  for (let y = 20; y < H; y += 40) for (let x = 20; x < W; x += 40) { c.beginPath(); c.arc(x, y, 1.8, 0, Math.PI * 2); c.fill(); }
  const cx = L.bx + L.size / 2, cy = L.by + L.size / 2, R = L.size * 0.95;
  for (const [dx, col] of [[-0.22, '62,230,255'], [0.22, '255,79,163']] as const) {
    const gl = c.createRadialGradient(cx + dx * L.size, cy, 10, cx + dx * L.size, cy, R);
    gl.addColorStop(0, `rgba(${col},0.13)`); gl.addColorStop(1, `rgba(${col},0)`);
    c.fillStyle = gl; c.fillRect(0, 0, W, H);
  }
  const fx = L.bx - 40, fy = L.by - 40, fs = L.size + 80;
  const frame = new Path2D();
  frame.roundRect(fx, fy, fs, fs, 24);
  c.save();
  c.shadowColor = 'rgba(62,230,255,0.45)'; c.shadowBlur = 26;
  c.fillStyle = 'rgba(6,7,24,0.82)'; c.fill(frame);
  c.restore();
  const inner = c.createLinearGradient(0, fy, 0, fy + fs);
  inner.addColorStop(0, 'rgba(58,63,158,0.22)'); inner.addColorStop(1, 'rgba(10,10,30,0)');
  c.fillStyle = inner; c.fill(frame);
  c.lineWidth = 3; c.strokeStyle = 'rgba(62,230,255,0.55)'; c.stroke(frame);
  tex.refresh();
  return key;
}

/** Owner marks: a ring for you, a cross for the other side (generated once). */
function makeMarks(scene: Phaser.Scene): void {
  if (scene.textures.exists('mark-me')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.lineStyle(12, 0xffffff).strokeCircle(32, 32, 24);
  g.generateTexture('mark-me', 64, 64);
  g.clear();
  g.lineStyle(12, 0xffffff).lineBetween(10, 10, 54, 54).lineBetween(54, 10, 10, 54);
  g.generateTexture('mark-them', 64, 64);
  g.destroy();
}

export class BoardView {
  readonly L: Layout;
  readonly dots: Phaser.GameObjects.Arc[] = [];
  /** A drawn line's bar and glow, by line index. */
  readonly lineGfx: Array<[Phaser.GameObjects.Rectangle, Phaser.GameObjects.Rectangle] | null> = new Array(LINES).fill(null);
  /** The claimed boxes' fills and marks. */
  boxGfx: Phaser.GameObjects.GameObject[] = [];
  readonly hoverBar: Phaser.GameObjects.Rectangle;

  /** `base` lifts every depth (the menu draws the board under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0) {
    this.L = L;
    const { cell, bx, by, size } = L;
    makeMarks(scene);
    // the room, the board's frame and its glow: one canvas texture per orientation
    scene.add.image(0, 0, backdrop(scene, L)).setOrigin(0).setDepth(base - 1);
    // the empty line slots
    const g = scene.add.graphics().setDepth(base);
    g.lineStyle(4 * this.k, 0x23264f, 1);
    for (let l = 0; l < LINES; l++) {
      const [x1, y1, x2, y2] = this.ends(l);
      for (let k = 0; k < 5; k++) {
        const a = 0.18 + k * 0.15, b2 = a + 0.08;
        g.lineBetween(x1 + (x2 - x1) * a, y1 + (y2 - y1) * a, x1 + (x2 - x1) * b2, y1 + (y2 - y1) * b2);
      }
    }
    this.hoverBar = scene.add.rectangle(0, 0, 1, 1, 0xffffff, 0.35).setDepth(this.base + 8).setVisible(false);
    scene.tweens.add({ targets: this.hoverBar, alpha: 0.15, duration: 420, yoyo: true, repeat: -1 });
    for (let r = 0; r <= B; r++) for (let c = 0; c <= B; c++) {
      scene.add.image(bx + c * cell, by + r * cell, 'glow').setDisplaySize(52 * this.k, 52 * this.k).setTint(0x8f9bff).setAlpha(0.35).setBlendMode('ADD').setDepth(this.base + 9);
      this.dots.push(scene.add.circle(bx + c * cell, by + r * cell, 10 * this.k, 0xf3f2f2).setStrokeStyle(3, 0x9aa4ff).setDepth(this.base + 12));
    }
  }

  /** Scale of the pieces against the portrait board (cell 120). */
  get k(): number {
    return this.L.cell / 120;
  }

  /** Line end points in world coordinates. */
  ends(l: number): [number, number, number, number] {
    const { cell, bx, by } = this.L;
    if (isH(l)) {
      const r = Math.floor(l / B), c = l % B;
      return [bx + c * cell, by + r * cell, bx + (c + 1) * cell, by + r * cell];
    }
    const k = l - 30, r = Math.floor(k / (B + 1)), c = k % (B + 1);
    return [bx + c * cell, by + r * cell, bx + c * cell, by + (r + 1) * cell];
  }

  /** The centre of a box. */
  boxCentre(b: number): [number, number] {
    const { cell, bx, by } = this.L;
    return [bx + (b % B) * cell + cell / 2, by + Math.floor(b / B) * cell + cell / 2];
  }

  /** The free-or-not line nearest to a point, or -1 when none is close enough. */
  lineAt(x: number, y: number): number {
    const { cell } = this.L;
    let best = -1, bd = cell * 0.48;
    for (let l = 0; l < LINES; l++) {
      const [x1, y1, x2, y2] = this.ends(l);
      // distance to the segment, with the dots themselves a little less attractive
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const along = isH(l) ? Math.abs(x - mx) : Math.abs(y - my);
      const across = isH(l) ? Math.abs(y - my) : Math.abs(x - mx);
      if (along > cell / 2) continue;
      const d = across + along * 0.3;
      if (d < bd) { bd = d; best = l; }
    }
    return best;
  }

  /** Shows the pulsing bar over a free line (or hides it with -1). */
  hover(l: number): void {
    if (l < 0) { this.hoverBar.setVisible(false); return; }
    const [x1, y1, x2, y2] = this.ends(l);
    const { cell } = this.L, th = 14 * this.k;
    this.hoverBar.setPosition((x1 + x2) / 2, (y1 + y2) / 2).setScale(isH(l) ? cell - 20 : th, isH(l) ? th : cell - 20).setVisible(true);
  }

  /** Draws a line in a side's colour; `grow` animates it out from its middle. Returns its bar. */
  line(l: number, who: number, grow = true): Phaser.GameObjects.Rectangle {
    const [x1, y1, x2, y2] = this.ends(l);
    const { cell } = this.L, k = this.k;
    const color = who === 1 ? ME : THEM;
    const h = isH(l);
    const bar = this.scene.add.rectangle((x1 + x2) / 2, (y1 + y2) / 2, h ? cell : 12 * k, h ? 12 * k : cell, color).setDepth(this.base + 10);
    const glow = this.scene.add.rectangle(bar.x, bar.y, h ? cell : 30 * k, h ? 30 * k : cell, color, 0.25).setDepth(this.base + 9).setBlendMode('ADD');
    this.lineGfx[l] = [bar, glow];
    if (grow) {
      if (h) { bar.scaleX = 0; glow.scaleX = 0; } else { bar.scaleY = 0; glow.scaleY = 0; }
      this.scene.tweens.add({ targets: [bar, glow], scaleX: 1, scaleY: 1, duration: 140, ease: 'Quad.easeOut' });
      // light the two dots
      for (const [dx, dy] of [[x1, y1], [x2, y2]]) {
        const d = this.dots.find((o) => o.x === dx && o.y === dy);
        if (d) this.scene.tweens.add({ targets: d, scale: 1.5, duration: 90, yoyo: true });
      }
    }
    return bar;
  }

  /** Fills a claimed box with its owner's colour and mark; `k` staggers a chain. */
  claim(b: number, who: number, k = 0, animate = true): [number, number] {
    const [x, y] = this.boxCentre(b);
    const { cell } = this.L, s = this.k;
    const color = who === 1 ? ME : THEM;
    const fill = this.scene.add.rectangle(x, y, cell - 22 * s, cell - 22 * s, color, 0.45).setStrokeStyle(4 * s, color).setDepth(this.base + 5);
    const mark = this.scene.add.image(x, y, who === 1 ? 'mark-me' : 'mark-them').setDepth(this.base + 6).setAlpha(0.9);
    const ms = (54 * s) / mark.width;
    this.boxGfx.push(fill, mark);
    if (!animate) { mark.setScale(ms); return [x, y]; }
    fill.setScale(0); mark.setScale(0);
    this.scene.tweens.add({ targets: fill, scale: 1, duration: 260, ease: 'Back.easeOut', delay: k * 80 });
    this.scene.tweens.add({ targets: mark, scale: ms, angle: 360, duration: 380, ease: 'Back.easeOut', delay: k * 80 + 60 });
    return [x, y];
  }

  /** Clears every line and box; `fade` shrinks them away first. */
  clear(fade = true): void {
    const objs: Phaser.GameObjects.GameObject[] = [...this.boxGfx];
    for (const pair of this.lineGfx) if (pair) objs.push(...pair);
    this.lineGfx.fill(null);
    this.boxGfx = [];
    for (const o of objs) {
      if (!fade) { o.destroy(); continue; }
      this.scene.tweens.add({ targets: o, alpha: 0, scale: 0.2, duration: 300, delay: Math.random() * 250, onComplete: () => o.destroy() });
    }
  }
}

/** The score card: each side's colour, name and box count. */
export class ScorePanel {
  readonly mine: Phaser.GameObjects.Text;
  readonly theirs: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, L: Layout, rivalName: string, base = 0) {
    const { col, scoreY: y, scoreW: w, scoreH: h } = L;
    const from = scene.children.list.length;
    // a dark glass card with a rim in the board's indigo, as the frame
    scene.add.graphics()
      .fillStyle(0x060718, 0.78).fillRoundedRect(col - w / 2, y - h / 2, w, h, 18)
      .lineStyle(3, 0x3a3f9e, 0.9).strokeRoundedRect(col - w / 2, y - h / 2, w, h, 18);
    if (L.land) {
      // two rows, you over the rival, the total between them on the right
      const x0 = col - w / 2 + 44;
      const row = (yy: number, color: number, css: string, name: string): Phaser.GameObjects.Text => {
        scene.add.rectangle(x0, yy, 44, 44, color, 0.6).setStrokeStyle(4, color);
        txt(scene, x0 + 40, yy, name, { title: true, size: 20, color: css }).setOrigin(0, 0.5);
        return txt(scene, col + w / 2 - 34, yy, '0', { title: true, size: 40 }).setOrigin(1, 0.5);
      };
      this.mine = row(y - 46, ME, ME_S, t('you'));
      this.theirs = row(y + 46, THEM, THEM_S, rivalName);
      scene.add.rectangle(col, y, w - 60, 2, 0x3a3f9e);
      lift(scene, from, base);
      return;
    }
    const x0 = col - w / 2 + 50, x1 = col + w / 2 - 50;
    scene.add.rectangle(x0, y, 44, 44, ME, 0.6).setStrokeStyle(4, ME);
    txt(scene, x0 + 40, y - 22, t('you'), { title: true, size: 16, color: ME_S }).setOrigin(0, 0.5);
    this.mine = txt(scene, x0 + 40, y + 18, '0', { title: true, size: 32 }).setOrigin(0, 0.5);
    scene.add.rectangle(x1, y, 44, 44, THEM, 0.6).setStrokeStyle(4, THEM);
    txt(scene, x1 - 40, y - 22, rivalName, { title: true, size: 16, color: THEM_S }).setOrigin(1, 0.5);
    this.theirs = txt(scene, x1 - 40, y + 18, '0', { title: true, size: 32 }).setOrigin(1, 0.5);
    txt(scene, col, y, '/ 25', { title: true, size: 18, color: '#5a5f9a' });
    lift(scene, from, base);
  }

  set(mine: number, theirs: number): void {
    this.mine.setText(String(mine));
    this.theirs.setText(String(theirs));
  }
}

/** Sets the depth of everything a scene made since `from` (the panel's pieces) to `base`. */
function lift(scene: Phaser.Scene, from: number, base: number): void {
  if (!base) return;
  for (const o of scene.children.list.slice(from)) (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(base);
}
