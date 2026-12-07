// The board as the player sees it: the dark wood room behind it, the kaya board with its grid and
// star points, the stones (dropped in), the last-move mark, the aiming ghost stone and ring, the
// winning line's glow and the legend card. The Play scene and the menu's live backdrop (main.ts)
// draw through the same classes, so the menu shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the board under the HUD and the legend
// under the board; landscape 1280 x 720 has the board on the left and a side column with the turn
// chip, the legend card and the rival chips on the right.
import Phaser from 'phaser';
import { isLandscape, txt } from '@core';
import { N } from './ai';

const STAR = [[3, 3], [11, 3], [7, 7], [3, 11], [11, 11]];

export interface Layout {
  land: boolean;
  /** Distance between intersections. */
  gap: number;
  stone: number;
  /** The first (top-left) intersection. */
  bx: number;
  by: number;
  /** Centre x of the column with the turn chip, the legend and the hint. */
  col: number;
  statusY: number;
  /** The round banner's height (portrait: the status slot over the board; landscape: the side column's). */
  bannerY: number;
  /** The legend card's centre, width and height. */
  legendY: number;
  legendW: number;
  legendH: number;
  /** The rival and streak chips (landscape: in the side column; portrait: on the HUD's second row). */
  chipsY: number;
  hintY: number;
  hintW: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    const gap = 38;
    return {
      land: true, gap, stone: 34, bx: 380 - (N - 1) * gap / 2, by: 110,
      col: 990, statusY: 176, bannerY: 176, legendY: 352, legendW: 380, legendH: 196, chipsY: 500, hintY: 620, hintW: 400,
    };
  }
  const gap = 44, by = 320, S = (N - 1) * gap;
  return {
    land: false, gap, stone: 40, bx: (720 - S) / 2, by,
    col: 360, statusY: 200, bannerY: 140, legendY: by + S + 95, legendW: S + 40, legendH: 96, chipsY: 0, hintY: by + S + 187, hintW: 640,
  };
}

function rng(seed: number): () => number {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

/** The stone textures: black slate and white shell, glossy, with a soft shadow (made once). */
function makeStones(scene: Phaser.Scene): void {
  const stone = (key: string, black: boolean) => {
    if (scene.textures.exists(key)) return;
    const s = 64, tex = scene.textures.createCanvas(key, s, s)!, ctx = tex.getContext();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.arc(34, 36, 27, 0, Math.PI * 2); ctx.fill();
    const gr = ctx.createRadialGradient(23, 21, 3, 32, 32, 30);
    if (black) { gr.addColorStop(0, '#77777f'); gr.addColorStop(0.35, '#2b2b31'); gr.addColorStop(1, '#060608'); }
    else { gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#ebe8e0'); gr.addColorStop(1, '#a8a498'); }
    ctx.fillStyle = gr;
    ctx.beginPath(); ctx.arc(32, 32, 28, 0, Math.PI * 2); ctx.fill();
    tex.refresh();
  };
  stone('gm-b', true);
  stone('gm-w', false);
}

/**
 * The room and the board, painted once per orientation: dark stained wood planks, a soft paper
 * lantern glow over the board, the board's shadow, the kaya block with its grain and lighter edge,
 * the ink grid, the border line and the five star points.
 */
function room(scene: Phaser.Scene, L: Layout): string {
  const key = `gm-room-${L.land ? 'l' : 'p'}`;
  if (scene.textures.exists(key)) return key;
  const SW = L.land ? 1280 : 720, SH = L.land ? 720 : 1280;
  const tex = scene.textures.createCanvas(key, SW, SH)!;
  const c = tex.getContext();
  const r = rng(43);
  // the floor: dark planks
  c.fillStyle = '#1c140c'; c.fillRect(0, 0, SW, SH);
  const pw = 96;
  for (let x = 0; x < SW; x += pw) {
    c.fillStyle = (x / pw) % 2 ? '#21170e' : '#1a120a';
    c.fillRect(x, 0, pw - 3, SH);
    for (let i = 0; i < 10; i++) {
      c.strokeStyle = `rgba(0,0,0,${0.15 + r() * 0.2})`; c.lineWidth = 1 + r();
      const x0 = x + 6 + r() * (pw - 12);
      c.beginPath(); c.moveTo(x0, 0);
      for (let y = 0; y <= SH; y += 40) c.lineTo(x0 + Math.sin(y * 0.01 + i) * 3, y);
      c.stroke();
    }
  }
  const S = (N - 1) * L.gap, cx = L.bx + S / 2, cy = L.by + S / 2;
  const glow = c.createRadialGradient(cx, cy - S * 0.15, 30, cx, cy, S * 1.05);
  glow.addColorStop(0, 'rgba(255,200,120,0.22)'); glow.addColorStop(1, 'rgba(255,200,120,0)');
  c.fillStyle = glow; c.fillRect(0, 0, SW, SH);
  const pad = Math.round(L.gap * 0.68), fx = L.bx - pad, fy = L.by - pad, fs = S + pad * 2;
  // the board's thickness and shadow
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.65)'; c.shadowBlur = 26; c.shadowOffsetY = 14;
  c.fillStyle = '#8a5a26'; c.beginPath(); c.roundRect(fx, fy + 8, fs, fs, 10); c.fill();
  c.restore();
  c.fillStyle = '#9c6a30'; c.beginPath(); c.roundRect(fx, fy + 8, fs, fs, 10); c.fill();
  // the kaya top with its grain
  const top = new Path2D(); top.roundRect(fx, fy, fs, fs, 10);
  const wood = c.createLinearGradient(fx, fy, fx + fs, fy + fs);
  wood.addColorStop(0, '#e6b468'); wood.addColorStop(0.5, '#d9a55a'); wood.addColorStop(1, '#c9944a');
  c.fillStyle = wood; c.fill(top);
  c.save(); c.clip(top);
  for (let i = 0; i < 70; i++) {
    const y0 = fy + r() * fs;
    c.strokeStyle = r() < 0.75 ? `rgba(140,90,30,${0.1 + r() * 0.14})` : `rgba(255,235,190,${0.1 + r() * 0.12})`;
    c.lineWidth = 0.8 + r() * 2;
    c.beginPath();
    for (let x = fx; x <= fx + fs; x += 12) { const y = y0 + Math.sin(x * 0.012 + i * 0.7) * 5; if (x === fx) c.moveTo(x, y); else c.lineTo(x, y); }
    c.stroke();
  }
  const lamp = c.createRadialGradient(cx, cy, S * 0.1, cx, cy, S * 0.8);
  lamp.addColorStop(0, 'rgba(255,240,200,0.12)'); lamp.addColorStop(1, 'rgba(80,40,10,0.18)');
  c.fillStyle = lamp; c.fillRect(fx, fy, fs, fs);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(255,235,190,0.45)';
  c.beginPath(); c.roundRect(fx + 1.5, fy + 1.5, fs - 3, fs - 3, 9); c.stroke();
  c.lineWidth = 3; c.strokeStyle = '#8a5a26'; c.stroke(top);
  // the ink grid
  c.strokeStyle = 'rgba(58,36,14,0.9)'; c.lineWidth = 2;
  for (let k = 0; k < N; k++) {
    c.beginPath(); c.moveTo(L.bx + k * L.gap, L.by); c.lineTo(L.bx + k * L.gap, L.by + S); c.stroke();
    c.beginPath(); c.moveTo(L.bx, L.by + k * L.gap); c.lineTo(L.bx + S, L.by + k * L.gap); c.stroke();
  }
  c.lineWidth = 3; c.strokeRect(L.bx, L.by, S, S);
  c.fillStyle = '#3a240e';
  for (const [x, y] of STAR) { c.beginPath(); c.arc(L.bx + x * L.gap, L.by + y * L.gap, 6 * L.gap / 44, 0, Math.PI * 2); c.fill(); }
  tex.refresh();
  return key;
}

export class BoardView {
  readonly L: Layout;
  /** Each intersection's stone. */
  readonly stones: Array<Phaser.GameObjects.Image | null> = new Array(N * N).fill(null);
  /** The ghost stone and the pulsing ring where the player aims. */
  readonly cursor: Phaser.GameObjects.Image;
  readonly cursorRing: Phaser.GameObjects.Arc;
  /** The red dot on the last stone placed. */
  readonly lastMark: Phaser.GameObjects.Arc;
  private glow: Phaser.GameObjects.Graphics | null = null;

  /** `base` lifts every depth (the menu draws the board under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0) {
    this.L = L;
    makeStones(scene);
    scene.add.image(0, 0, room(scene, L)).setOrigin(0).setDepth(base - 1);
    this.cursorRing = scene.add.circle(0, 0, L.stone / 2 + 6).setStrokeStyle(4, 0xff4fa3).setDepth(base + 15).setVisible(false);
    this.cursor = scene.add.image(0, 0, 'gm-b').setDisplaySize(L.stone, L.stone).setAlpha(0.45).setDepth(base + 14).setVisible(false);
    scene.tweens.add({ targets: this.cursorRing, scale: 1.15, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.lastMark = scene.add.circle(0, 0, 6 * L.gap / 44, 0xec3013).setDepth(base + 12).setVisible(false);
  }

  px(i: number): number { return this.L.bx + (i % N) * this.L.gap; }
  py(i: number): number { return this.L.by + Math.floor(i / N) * this.L.gap; }

  /** The intersection near a screen point, or -1. */
  cellAt(px: number, py: number): number {
    const { gap, bx, by } = this.L;
    const x = Math.round((px - bx) / gap), y = Math.round((py - by) / gap);
    if (x < 0 || y < 0 || x >= N || y >= N) return -1;
    if (Math.abs(px - (bx + x * gap)) > gap * 0.75 || Math.abs(py - (by + y * gap)) > gap * 0.75) return -1;
    return y * N + x;
  }

  /** Moves the ghost stone and its ring to an intersection. */
  aim(i: number): void {
    this.cursor.setPosition(this.px(i), this.py(i));
    this.cursorRing.setPosition(this.cursor.x, this.cursor.y);
  }

  /** Puts a stone straight on an intersection (no drop). */
  put(i: number, who: number): Phaser.GameObjects.Image {
    const st = this.scene.add.image(this.px(i), this.py(i), who === 1 ? 'gm-b' : 'gm-w').setDisplaySize(this.L.stone, this.L.stone).setDepth(this.base + 10);
    this.stones[i] = st;
    return st;
  }

  /** Drops a stone onto an intersection; `land` runs when it touches the wood. */
  place(i: number, who: number, land: (st: Phaser.GameObjects.Image) => void): Phaser.GameObjects.Image {
    const S = this.L.stone;
    const st = this.scene.add.image(this.px(i), this.py(i) - 30 * S / 40, who === 1 ? 'gm-b' : 'gm-w').setDisplaySize(S * 1.4, S * 1.4).setAlpha(0).setDepth(this.base + 10);
    this.stones[i] = st;
    this.scene.tweens.add({
      targets: st, y: this.py(i), displayWidth: S, displayHeight: S, alpha: 1, duration: 160, ease: 'Quad.easeIn',
      onComplete: () => {
        this.lastMark.setPosition(st.x, st.y).setVisible(true).setFillStyle(who === 1 ? 0xff5a4a : 0xec3013);
        land(st);
      },
    });
    return st;
  }

  /** A glow along the winning five and the stones pulsing one after another; `each` runs per stone. */
  celebrate(line: number[], color: number, each?: (st: Phaser.GameObjects.Image, n: number) => void): void {
    line.sort((a, b) => a - b);
    this.glow?.destroy();
    this.glow = this.scene.add.graphics().setDepth(this.base + 11);
    this.glow.lineStyle(14 * this.L.gap / 44, color, 0.55)
      .lineBetween(this.px(line[0]), this.py(line[0]), this.px(line[line.length - 1]), this.py(line[line.length - 1]));
    line.forEach((k, n) => {
      const s = this.stones[k];
      if (!s) return;
      s.setDepth(this.base + 13);
      this.scene.time.delayedCall(n * 90, () => {
        this.scene.tweens.add({ targets: s, scale: s.scale * 1.25, duration: 160, yoyo: true, repeat: 2 });
        each?.(s, n);
      });
    });
  }

  /** Clears every stone, the mark and the glow; `fade` spins the stones away first. */
  clear(fade = true): void {
    this.lastMark.setVisible(false);
    this.glow?.destroy();
    this.glow = null;
    this.stones.forEach((s) => {
      if (!s) return;
      if (!fade) { s.destroy(); return; }
      this.scene.tweens.add({ targets: s, scale: 0, angle: 120, alpha: 0, duration: 280, delay: Phaser.Math.Between(0, 300), onComplete: () => s.destroy() });
    });
    this.stones.fill(null);
  }
}

/** The legend: who plays which colour, on a dark wood card (landscape: two rows; portrait: one). */
export class Legend {
  readonly nameB: Phaser.GameObjects.Text;
  readonly nameW: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, L: Layout, base = 0) {
    const { col, legendY: y, legendW: w, legendH: h } = L;
    const from = scene.children.list.length;
    scene.add.graphics()
      .fillStyle(0x000000, 0.35).fillRoundedRect(col - w / 2 + 4, y - h / 2 + 6, w, h, 14)
      .fillStyle(0x2a1c10, 0.92).fillRoundedRect(col - w / 2, y - h / 2, w, h, 14)
      .lineStyle(3, 0x8a5a26).strokeRoundedRect(col - w / 2, y - h / 2, w, h, 14)
      .lineStyle(1.5, 0xd9a55a, 0.5).strokeRoundedRect(col - w / 2 + 6, y - h / 2 + 6, w - 12, h - 12, 10);
    if (L.land) {
      const x0 = col - w / 2 + 56;
      scene.add.image(x0, y - 44, 'gm-b').setDisplaySize(58, 58);
      this.nameB = txt(scene, x0 + 48, y - 44, '', { title: true, size: 24 }).setOrigin(0, 0.5);
      scene.add.image(x0, y + 44, 'gm-w').setDisplaySize(58, 58);
      this.nameW = txt(scene, x0 + 48, y + 44, '', { title: true, size: 24 }).setOrigin(0, 0.5);
      scene.add.rectangle(col, y, w - 60, 2, 0x8a5a26);
    } else {
      const x0 = col - w / 2 + 20, x1 = col + w / 2 - 20;
      scene.add.image(x0 + 40, y, 'gm-b').setDisplaySize(52, 52);
      this.nameB = txt(scene, x0 + 80, y, '', { title: true, size: 18 }).setOrigin(0, 0.5);
      scene.add.image(x1 - 40, y, 'gm-w').setDisplaySize(52, 52);
      this.nameW = txt(scene, x1 - 80, y, '', { title: true, size: 18 }).setOrigin(1, 0.5);
    }
    if (base) for (const o of scene.children.list.slice(from)) (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(base);
  }

  set(black: string, white: string): void {
    this.nameB.setText(black);
    this.nameW.setText(white);
  }
}
