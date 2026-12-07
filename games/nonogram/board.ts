// The puzzle as the player sees it: the room, the clue panels and their numbers, the cells, the
// grid lines (gold every five), the crosses, the row and column bands, the keyboard cursor and the
// picture's reveal. The Play scene and the menu's live backdrop (main.ts) draw through the same
// class, so the menu shows the real game; the rules (what a cell holds, the clock, the score) stay
// in the Play scene.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the clues and the grid under the HUD,
// the mistakes chip and the FILL / MARK buttons under them; landscape 1280 x 720 has the clues and
// the grid on the left and a side column with the mistakes chip, the two mode buttons and the
// picture's name on the right.
import Phaser from 'phaser';
import { burst, isLandscape, txt, COLORS } from '@core';
import { PALETTE, type Puzzle } from './puzzles';

export const EMPTY = 0, FILLED = 1, MARKED = 2, MISTAKE = 3;
export const FILL_COLOR = 0x3ee6ff;
const CELL_BG = 0x2a2440;

export interface Layout {
  land: boolean;
  /** The box the clues and the grid are fitted into, centred. */
  ax: number;
  ay: number;
  aw: number;
  ah: number;
  /** Centre x of the side column (landscape) or the screen (portrait). */
  col: number;
  /** The mistakes chip. */
  infoY: number;
  /** The FILL and MARK buttons' centres and radius. */
  fill: { x: number; y: number };
  mark: { x: number; y: number };
  modeR: number;
  /** The solved picture's name (landscape: in the side column; portrait: under the grid). */
  nameY: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    const col = 1050;
    return {
      land: true, ax: 40, ay: 92, aw: 780, ah: 612, col, infoY: 170,
      fill: { x: col - 90, y: 310 }, mark: { x: col + 90, y: 310 }, modeR: 70, nameY: 450,
    };
  }
  return {
    land: false, ax: 15, ay: 160, aw: 690, ah: 820, col: 360, infoY: 1010,
    fill: { x: 250, y: 1140 }, mark: { x: 470, y: 1140 }, modeR: 70, nameY: 0,
  };
}

/** Run lengths of filled cells in a line ([0] for an empty line). */
export function clueOf(line: boolean[]): number[] {
  const out: number[] = [];
  let run = 0;
  for (const v of line) {
    if (v) run++;
    else if (run) { out.push(run); run = 0; }
  }
  if (run) out.push(run);
  return out.length ? out : [0];
}

/** The room behind the puzzle, painted once per orientation: a plum gradient ruled like the grid, a cyan haze. */
function room(scene: Phaser.Scene, L: Layout): string {
  const key = `ng-room-${L.land ? 'l' : 'p'}`;
  if (scene.textures.exists(key)) return key;
  const W = L.land ? 1280 : 720, H = L.land ? 720 : 1280;
  const tex = scene.textures.createCanvas(key, W, H)!;
  const c = tex.getContext();
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#221c34'); bg.addColorStop(1, '#120e1c');
  c.fillStyle = bg; c.fillRect(0, 0, W, H);
  const s = 32;
  for (let x = 0, k = 0; x < W; x += s, k++) { c.fillStyle = k % 5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,210,63,0.05)'; c.fillRect(x, 0, k % 5 ? 1 : 2, H); }
  for (let y = 0, k = 0; y < H; y += s, k++) { c.fillStyle = k % 5 ? 'rgba(0,0,0,0.18)' : 'rgba(255,210,63,0.05)'; c.fillRect(0, y, W, k % 5 ? 1 : 2); }
  const cx = L.ax + L.aw / 2, cy = L.ay + L.ah / 2;
  const haze = c.createRadialGradient(cx, cy, 20, cx, cy, Math.max(L.aw, L.ah) * 0.75);
  haze.addColorStop(0, 'rgba(62,230,255,0.1)'); haze.addColorStop(1, 'rgba(62,230,255,0)');
  c.fillStyle = haze; c.fillRect(0, 0, W, H);
  tex.refresh();
  return key;
}

export class NonogramView {
  readonly L: Layout;
  n = 5;
  cs = 80;
  x0 = 0;
  y0 = 0;
  rects: Phaser.GameObjects.Rectangle[][] = [];
  rowClues: Phaser.GameObjects.Text[] = [];
  colClues: Phaser.GameObjects.Text[] = [];
  readonly marksG: Phaser.GameObjects.Graphics;
  readonly linesG: Phaser.GameObjects.Graphics;
  readonly bandR: Phaser.GameObjects.Rectangle;
  readonly bandC: Phaser.GameObjects.Rectangle;
  readonly cursorBox: Phaser.GameObjects.Rectangle;
  /** The pieces of the current puzzle (panel, cells, clues, the name), destroyed by the next build. */
  objs: Phaser.GameObjects.GameObject[] = [];

  /** `base` lifts every depth (the menu draws the puzzle under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0) {
    this.L = L;
    scene.add.image(0, 0, room(scene, L)).setOrigin(0).setDepth(base - 3);
    this.bandR = scene.add.rectangle(0, 0, 10, 10, 0xffffff, 0.07).setOrigin(0).setDepth(base + 2).setVisible(false);
    this.bandC = scene.add.rectangle(0, 0, 10, 10, 0xffffff, 0.07).setOrigin(0).setDepth(base + 2).setVisible(false);
    this.linesG = scene.add.graphics().setDepth(base + 3);
    this.marksG = scene.add.graphics().setDepth(base + 4);
    this.cursorBox = scene.add.rectangle(0, 0, 10, 10).setStrokeStyle(5, COLORS.magenta).setDepth(base + 6).setVisible(false);
    scene.tweens.add({ targets: this.cursorBox, alpha: 0.45, duration: 360, yoyo: true, repeat: -1 });
  }

  /** Builds a puzzle's clues and empty grid, fitted into the layout's box; the cells pop in. */
  build(P: Puzzle, sol: boolean[][]): void {
    this.objs.forEach((o) => o.destroy());
    this.objs = [];
    this.rects = []; this.rowClues = []; this.colClues = [];
    this.marksG.clear().setAlpha(1);
    this.linesG.clear().setAlpha(1);
    const { scene, base, L } = this;
    const n = (this.n = P.rows.length);
    const rc = sol.map(clueOf);
    const cc = sol[0].map((_, x) => clueOf(sol.map((r) => r[x])));
    const font = n <= 5 ? 34 : n <= 8 ? 26 : 22;
    const step = n <= 5 ? 46 : n <= 8 ? 36 : 30;
    // the clue column is as wide as the widest row clue (each character about a font size)
    const maxChars = Math.max(3, ...rc.map((c) => c.join(' ').length));
    const maxC = Math.max(2, ...cc.map((c) => c.length));
    const clueW = maxChars * font + 30, clueH = maxC * step + 16;
    this.cs = Math.min(100, Math.floor((L.aw - clueW) / n), Math.floor((L.ah - clueH) / n));
    const gw = n * this.cs;
    this.x0 = Math.round(L.ax + (L.aw - (clueW + gw)) / 2 + clueW);
    this.y0 = L.land ? Math.round(L.ay + (L.ah - (clueH + gw)) / 2 + clueH) : L.ay + clueH;

    // clue panels and the grid's dark bed, with a cyan edge
    const panel = scene.add.graphics().setDepth(base);
    panel.fillStyle(0x000000, 0.4).fillRoundedRect(this.x0 - clueW - 6, this.y0 - 6, clueW, gw + 12, 12);
    panel.fillStyle(0x000000, 0.4).fillRoundedRect(this.x0 - 6, this.y0 - clueH - 6, gw + 12, clueH, 12);
    panel.lineStyle(2, 0x3ee6ff, 0.25).strokeRoundedRect(this.x0 - clueW - 6, this.y0 - 6, clueW, gw + 12, 12);
    panel.lineStyle(2, 0x3ee6ff, 0.25).strokeRoundedRect(this.x0 - 6, this.y0 - clueH - 6, gw + 12, clueH, 12);
    panel.fillStyle(0x000000, 0.65).fillRect(this.x0 - 4, this.y0 - 4, gw + 8, gw + 8);
    panel.lineStyle(3, 0x3ee6ff, 0.5).strokeRect(this.x0 - 7, this.y0 - 7, gw + 14, gw + 14);
    this.objs.push(panel);

    for (let r = 0; r < n; r++) {
      this.rects.push([]);
      for (let c = 0; c < n; c++) {
        const rect = scene.add.rectangle(this.x0 + c * this.cs + this.cs / 2, this.y0 + r * this.cs + this.cs / 2, this.cs - 2, this.cs - 2, CELL_BG).setDepth(base + 1);
        rect.setScale(0);
        scene.tweens.add({ targets: rect, scale: 1, duration: 220, delay: (r + c) * 18, ease: 'Back.easeOut' });
        this.rects[r].push(rect);
        this.objs.push(rect);
      }
    }
    // grid lines: thin, gold every 5
    const g = this.linesG;
    for (let i = 0; i <= n; i++) {
      const thick = i % 5 === 0;
      g.lineStyle(thick ? 4 : 1, thick ? 0xffd23f : 0x000000, thick ? 0.9 : 0.8);
      g.lineBetween(this.x0 + i * this.cs, this.y0, this.x0 + i * this.cs, this.y0 + gw);
      g.lineBetween(this.x0, this.y0 + i * this.cs, this.x0 + gw, this.y0 + i * this.cs);
    }
    rc.forEach((clue, r) => {
      const tx = txt(scene, this.x0 - 14, this.y0 + r * this.cs + this.cs / 2, clue.join(' '), { title: true, size: font, strokeThickness: 4, shadow: false }).setOrigin(1, 0.5).setDepth(base + 1);
      this.rowClues.push(tx);
      this.objs.push(tx);
    });
    cc.forEach((clue, c) => {
      const tx = txt(scene, this.x0 + c * this.cs + this.cs / 2, this.y0 - 12, clue.join('\n'), { title: true, size: font, strokeThickness: 4, shadow: false }).setOrigin(0.5, 1).setDepth(base + 1);
      tx.setLineSpacing(step - font);
      this.colClues.push(tx);
      this.objs.push(tx);
    });
    this.bandR.setSize(gw, this.cs);
    this.bandC.setSize(this.cs, gw);
  }

  /** The cell under a point, or null off the grid. */
  cellAt(x: number, y: number): [number, number] | null {
    const c = Math.floor((x - this.x0) / this.cs), r = Math.floor((y - this.y0) / this.cs);
    if (r < 0 || c < 0 || r >= this.n || c >= this.n) return null;
    return [r, c];
  }

  /** A correct square painted cyan, with a pop. */
  fill(r: number, c: number): void {
    const rect = this.rects[r][c];
    rect.setFillStyle(FILL_COLOR).setScale(0.6);
    this.scene.tweens.add({ targets: rect, scale: 1, duration: 160, ease: 'Back.easeOut' });
  }

  /** The crosses: grey for a mark, red for a mistake. */
  drawMarks(state: number[][]): void {
    const g = this.marksG.clear();
    const pad = this.cs * 0.28;
    for (let r = 0; r < this.n; r++) {
      for (let c = 0; c < this.n; c++) {
        const s = state[r][c];
        if (s !== MARKED && s !== MISTAKE) continue;
        const x = this.x0 + c * this.cs, y = this.y0 + r * this.cs;
        g.lineStyle(s === MISTAKE ? 6 : 4, s === MISTAKE ? 0xff4040 : 0x8a84a0, 1);
        g.lineBetween(x + pad, y + pad, x + this.cs - pad, y + this.cs - pad);
        g.lineBetween(x + pad, y + this.cs - pad, x + this.cs - pad, y + pad);
      }
    }
  }

  /** A finished line: its clue greys; unless `quiet`, its squares bounce and it sparks. */
  lineDone(axis: 'r' | 'c', i: number, sol: boolean[][], quiet: boolean): void {
    (axis === 'r' ? this.rowClues[i] : this.colClues[i]).setColor('#5c5870');
    if (quiet) return;
    for (let j = 0; j < this.n; j++) {
      const [r, c] = axis === 'r' ? [i, j] : [j, i];
      if (sol[r][c]) this.scene.tweens.add({ targets: this.rects[r][c], scale: { from: 1, to: 1.15 }, duration: 90, delay: j * 25, yoyo: true });
    }
    const rect = axis === 'r' ? this.rects[i][this.n - 1] : this.rects[this.n - 1][i];
    burst(this.scene, rect.x, rect.y, [0xffd23f, FILL_COLOR], 10, 200);
  }

  /** The row and column bands (and their clues) through a cell, and the keyboard cursor. */
  cursor(r: number, c: number, show: boolean, box: boolean): void {
    this.bandR.setPosition(this.x0, this.y0 + r * this.cs).setVisible(show);
    this.bandC.setPosition(this.x0 + c * this.cs, this.y0).setVisible(show);
    this.rowClues.forEach((tx, i) => tx.setScale(i === r && show ? 1.12 : 1));
    this.colClues.forEach((tx, i) => tx.setScale(i === c && show ? 1.12 : 1));
    this.cursorBox.setPosition(this.x0 + c * this.cs + this.cs / 2, this.y0 + r * this.cs + this.cs / 2)
      .setSize(this.cs + 4, this.cs + 4).setVisible(box && show);
  }

  /** The solved picture bursts into its palette colours, its name pops up; returns the grid's centre. */
  reveal(P: Puzzle, name: string): { x: number; y: number } {
    const { scene, n, L } = this;
    this.cursor(0, 0, false, false);
    scene.tweens.add({ targets: [this.marksG, this.linesG], alpha: 0, duration: 300 });
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const rect = this.rects[r][c];
        const ch = P.rows[r][c];
        if (ch === '.') {
          scene.tweens.add({ targets: rect, alpha: 0.15, duration: 300, delay: 100 });
          continue;
        }
        scene.time.delayedCall(120 + (r * n + c) * 10, () => {
          rect.setFillStyle(PALETTE[ch] ?? FILL_COLOR);
          rect.setScale(1.25);
          scene.tweens.add({ targets: rect, scale: 1, duration: 200, ease: 'Back.easeOut' });
        });
      }
    }
    const cx = this.x0 + (n * this.cs) / 2, cy = this.y0 + (n * this.cs) / 2;
    scene.time.delayedCall(400, () => burst(scene, cx, cy, Object.values(PALETTE), 40, 460));
    const ny = L.land ? L.nameY : this.y0 + n * this.cs + 70;
    const nameEl = txt(scene, L.land ? L.col : scene.scale.width / 2, ny, name, { title: true, size: 40, color: '#5dff7a', wrap: L.land ? 380 : 660 }).setDepth(this.base + 30).setScale(0);
    this.objs.push(nameEl);
    scene.tweens.add({ targets: nameEl, scale: 1, duration: 420, delay: 300, ease: 'Back.easeOut' });
    return { x: cx, y: cy };
  }
}

/** The two mode buttons' art: a cyan painted square (FILL) and a cross (MARK), white on the touch face. */
export function modeIcons(scene: Phaser.Scene): void {
  if (scene.textures.exists('ng-fill')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.fillStyle(0xffffff, 1).fillRoundedRect(14, 14, 68, 68, 10);
  g.fillStyle(FILL_COLOR, 1).fillRoundedRect(22, 22, 52, 52, 6);
  g.generateTexture('ng-fill', 96, 96);
  g.clear();
  g.lineStyle(14, 0xffffff, 1).lineBetween(20, 20, 76, 76).lineBetween(76, 20, 20, 76);
  g.generateTexture('ng-mark', 96, 96);
  g.destroy();
}
