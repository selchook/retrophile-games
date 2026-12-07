// The board as the player sees it: the coffeehouse table, the carved wooden board with its twelve
// pits and two stores, the glass stones, the counts, and the sowing and capture animations. The
// Play scene and the menu's live backdrop (main.ts) draw through the same class, so the menu shows
// the real game; sounds, points and particles reach the scene through hooks.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the rival's plate over the board and
// the player's under it, the hints below; landscape 1280 x 720 has the board on the left (10% larger)
// and a side column with both plates, the turn chip, the chips, the rules line and the hint.
//
// View cells: 0..5 my pits (bottom, left to right), 6 my store (right), 7..12 rival pits (top, right
// to left), 13 rival store (left). Online, the guest's board is turned around (`off`) so each player
// sees their own pits at the bottom.
import Phaser from 'phaser';
import { isLandscape, txt, rng } from '@core';
import { isStore, type Board, type Result, type Side } from './rules';

/** Glass-marble stones in six colours: 'mg-stone0' … 'mg-stone5'. */
export const STONE_COLORS: Array<[number, number]> = [
  [0x3ee6ff, 0x0b6f8a], [0xff4f5e, 0x8f1020], [0x5dff7a, 0x1d7a32],
  [0xffd23f, 0x9a6a00], [0xb58cff, 0x4b2a9a], [0xffffff, 0x8a8a9a],
];

// the portrait board (its own coordinates); landscape scales it by k
const P = { BX: 14, BY: 400, BW: 692, BH: 460, PIT_W: 78, PIT_H: 184, STORE_W: 86, STORE_H: 410 };

export interface Layout {
  land: boolean;
  W: number;
  H: number;
  /** Scale against the portrait board. */
  k: number;
  bx: number;
  by: number;
  bw: number;
  bh: number;
  mid: number;
  /** Centre x of the column with the plates and chips (portrait: the screen's). */
  col: number;
  statusY: number;
  plateThemY: number;
  plateMeY: number;
  plateW: number;
  /** The rival and streak chips in landscape (portrait: the HUD's second row). */
  chipsY: number;
  hintY: number;
  rulesY: number;
  textW: number;
  /** Where the round's points pop up. */
  popY: number;
}

export function layout(): Layout {
  if (isLandscape()) {
    const k = 1.1, bx = 24, by = 160, bw = P.BW * k, bh = P.BH * k, col = 1040;
    return {
      land: true, W: 1280, H: 720, k, bx, by, bw, bh, mid: by + bh / 2, col,
      plateThemY: 196, statusY: 284, plateMeY: 372, chipsY: 462, rulesY: 556, hintY: 640, textW: 420, plateW: 400, popY: by + bh / 2 - 150,
    };
  }
  return {
    land: false, W: 720, H: 1280, k: 1, bx: P.BX, by: P.BY, bw: P.BW, bh: P.BH, mid: P.BY + P.BH / 2, col: 360,
    plateThemY: 210, statusY: 290, plateMeY: 1000, chipsY: 0, rulesY: 1196, hintY: 1104, textW: 640, plateW: 420, popY: P.BY - 80,
  };
}

/** A cell of the board in view index v (0..13): centre and size. */
export function cellRect(L: Layout, v: number): { x: number; y: number; w: number; h: number } {
  const k = L.k, X = (px: number): number => L.bx + (px - P.BX) * k, row = 102 * k;
  if (v === 6) return { x: X(658), y: L.mid, w: P.STORE_W * k, h: P.STORE_H * k };
  if (v === 13) return { x: X(62), y: L.mid, w: P.STORE_W * k, h: P.STORE_H * k };
  if (v < 6) return { x: X(150 + 84 * v), y: L.mid + row, w: P.PIT_W * k, h: P.PIT_H * k };
  return { x: X(150 + 84 * (12 - v)), y: L.mid - row, w: P.PIT_W * k, h: P.PIT_H * k };
}

/** Stone positions inside a cell, filled from the middle out. */
function makeSlots(w: number, h: number, k: number): Array<[number, number]> {
  const step = 22 * k, pts: Array<[number, number]> = [];
  for (let r = -12; r <= 12; r++) for (let c = -4; c <= 4; c++) {
    const x = c * step + (r & 1 ? step / 2 : 0), y = r * step * 0.86;
    if (Math.abs(x) <= w / 2 - 16 * k && Math.abs(y) <= h / 2 - 18 * k) pts.push([x, y]);
  }
  return pts.sort((a, b) => a[0] * a[0] + a[1] * a[1] * 0.35 - (b[0] * b[0] + b[1] * b[1] * 0.35));
}

// ---------------------------------------------------------------- canvas painters (also the menu theme's)

function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Wood grain over an area: fine wavy streaks, lighter and darker. */
export function grain(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, strength = 1, step = 6): void {
  const r = seeded(seed);
  c.save();
  for (let yy = y + 2; yy < y + h; yy += step * (0.6 + r() * 0.8)) {
    const dark = r() < 0.6;
    c.strokeStyle = dark ? `rgba(40,16,4,${(0.06 + r() * 0.12) * strength})` : `rgba(255,210,160,${(0.03 + r() * 0.07) * strength})`;
    c.lineWidth = 0.8 + r() * 1.8;
    const a = 1 + r() * 3, f = 0.004 + r() * 0.01, ph = r() * 6;
    c.beginPath();
    for (let xx = x; xx <= x + w; xx += 12) {
      const yv = yy + Math.sin(xx * f + ph) * a + Math.sin(xx * f * 3.1 + ph * 2) * a * 0.3;
      if (xx === x) c.moveTo(xx, yv); else c.lineTo(xx, yv);
    }
    c.stroke();
  }
  c.restore();
}

/** A glass marble of radius r at (x, y) in one of the six colours. */
export function paintMarble(c: CanvasRenderingContext2D, x: number, y: number, r: number, k: number): void {
  const [hi, lo] = STONE_COLORS[k % STONE_COLORS.length];
  const css = (n: number, a = 1): string => `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.4)';
  c.beginPath(); c.arc(x + r * 0.1, y + r * 0.18, r, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, css(hi)); g.addColorStop(1, css(lo));
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  // the swirl inside the glass
  c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = r * 0.14;
  c.beginPath(); c.arc(x + r * 0.1, y + r * 0.05, r * 0.5, Math.PI * 0.1, Math.PI * 1.1); c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.beginPath(); c.ellipse(x - r * 0.35, y - r * 0.4, r * 0.28, r * 0.17, -0.6, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** A carved pit or store: a deep oval with a lit lower lip and a dark inner wall. */
export function paintPit(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const r = Math.min(w, h) / 2;
  const rr = (dx: number, dy: number, ww: number, hh: number, rad: number): Path2D => {
    const p = new Path2D(); p.roundRect(x - ww / 2 + dx, y - hh / 2 + dy, ww, hh, rad); return p;
  };
  c.fillStyle = 'rgba(255,200,140,0.22)'; c.fill(rr(0, 4, w + 6, h + 4, r + 3));
  c.fillStyle = '#231106'; c.fill(rr(0, 0, w, h, r));
  const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  g.addColorStop(0, '#1a0c04'); g.addColorStop(0.35, '#3a1d0b'); g.addColorStop(1, '#4a2710');
  c.fillStyle = g; c.fill(rr(0, 5, w - 8, h - 12, r - 4));
}

/** The carved board, grained, with its pits (cells in screen coordinates). */
export function paintBoard(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, cells: Array<{ x: number; y: number; w: number; h: number }>, k = 1): void {
  const shape = new Path2D(); shape.roundRect(x, y, w, h, 40 * k);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 30 * k; c.shadowOffsetY = 12 * k;
  c.fillStyle = '#6a3a18'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const base = c.createLinearGradient(x, y, x, y + h);
  base.addColorStop(0, '#94582c'); base.addColorStop(0.5, '#7a4520'); base.addColorStop(1, '#5e3315');
  c.fillStyle = base; c.fillRect(x, y, w, h);
  grain(c, x, y, w, h, 17, 1.3, 7 * k);
  const lamp = c.createRadialGradient(x + w * 0.4, y + h * 0.25, 10, x + w * 0.4, y + h * 0.25, w * 0.8);
  lamp.addColorStop(0, 'rgba(255,220,170,0.16)'); lamp.addColorStop(1, 'rgba(30,10,0,0.2)');
  c.fillStyle = lamp; c.fillRect(x, y, w, h);
  c.restore();
  c.lineWidth = 6 * k; c.strokeStyle = '#3e220c'; c.stroke(shape);
  const inner = new Path2D(); inner.roundRect(x + 9 * k, y + 9 * k, w - 18 * k, h - 18 * k, 32 * k);
  c.lineWidth = 2; c.strokeStyle = 'rgba(217,154,90,0.4)'; c.stroke(inner);
  // a carved groove between the two rows
  c.strokeStyle = 'rgba(40,18,4,0.55)'; c.lineWidth = 3 * k;
  c.beginPath(); c.moveTo(x + w * 0.16, y + h / 2); c.lineTo(x + w * 0.84, y + h / 2); c.stroke();
  for (const cell of cells) paintPit(c, cell.x, cell.y, cell.w, cell.h);
}

/** An eight-pointed Seljuk star of radius r at (x, y). */
export function star(c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, line?: string): void {
  c.beginPath();
  for (let k = 0; k < 16; k++) {
    const a = (k * Math.PI) / 8 - Math.PI / 2, rr = k % 2 ? r * 0.62 : r;
    const px = x + rr * Math.cos(a), py = y + rr * Math.sin(a);
    if (k) c.lineTo(px, py); else c.moveTo(px, py);
  }
  c.closePath();
  c.fillStyle = fill; c.fill();
  if (line) { c.strokeStyle = line; c.lineWidth = Math.max(1, r * 0.1); c.stroke(); }
}

/**
 * The room, painted once per orientation: a dark coffeehouse table with a faint lattice of eight-
 * pointed stars, a warm lamp over the board, the board, its pits and the sowing arrows.
 */
function room(scene: Phaser.Scene, L: Layout): string {
  const key = `mg-room-${L.land ? 'l' : 'p'}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, L.W, L.H)!;
  const c = tex.getContext();
  const bg = c.createLinearGradient(0, 0, 0, L.H);
  bg.addColorStop(0, '#2a1a0f'); bg.addColorStop(1, '#140a05');
  c.fillStyle = bg; c.fillRect(0, 0, L.W, L.H);
  grain(c, 0, 0, L.W, L.H, 41, 1.2, 10);
  for (let y = 40, row = 0; y < L.H; y += 80, row++) for (let x = (row % 2) * 40 + 20; x < L.W; x += 80) star(c, x, y, 12, 'rgba(31,166,160,0.06)');
  const lamp = c.createRadialGradient(L.bx + L.bw / 2, L.mid - 60, 30, L.bx + L.bw / 2, L.mid, Math.max(L.W, L.H) * 0.7);
  lamp.addColorStop(0, 'rgba(255,190,110,0.2)'); lamp.addColorStop(0.5, 'rgba(255,150,70,0.05)'); lamp.addColorStop(1, 'rgba(0,0,0,0.45)');
  c.fillStyle = lamp; c.fillRect(0, 0, L.W, L.H);
  paintBoard(c, L.bx, L.by, L.bw, L.bh, Array.from({ length: 14 }, (_, v) => cellRect(L, v)), L.k);
  // sowing direction: along the bottom to the right, along the top to the left (portrait: above
  // and below the board; landscape: between the counts)
  c.fillStyle = 'rgba(255,207,138,0.5)';
  const tri = (x: number, y: number, dir: number): void => {
    c.beginPath(); c.moveTo(x + 12 * dir, y); c.lineTo(x - 6 * dir, y - 10); c.lineTo(x - 6 * dir, y + 10); c.closePath(); c.fill();
  };
  if (L.land) {
    for (const v of [0, 2, 4]) {
      const a = cellRect(L, v), b = cellRect(L, v + 1);
      tri((a.x + b.x) / 2, L.by + L.bh + 26, 1);
      tri((a.x + b.x) / 2, L.by - 26, -1);
    }
  } else {
    for (const x of [230, 360, 490]) { tri(x, L.by + L.bh + 64, 1); tri(x, L.by - 64, -1); }
  }
  tex.refresh();
  return key;
}

/** The stone textures (mg-stone0 … mg-stone5, 32 px). */
export function makeStoneTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('mg-stone0')) return;
  STONE_COLORS.forEach((_, k) => {
    const tex = scene.textures.createCanvas(`mg-stone${k}`, 32, 32)!;
    paintMarble(tex.getContext(), 15, 15, 12.5, k);
    tex.refresh();
  });
}

/**
 * A side's name plate: a dark rounded plate with a rim in the side's colour (the rival cyan, the
 * player orange); the side to move is lit (`setAlpha(1)`), the other dimmed.
 */
export function namePlate(scene: Phaser.Scene, x: number, y: number, w: number, name: string, color: number, depth = 20): Phaser.GameObjects.Container {
  const c = scene.add.container(x, y).setDepth(depth);
  const h = 64, bg = scene.add.graphics();
  bg.fillStyle(0x140a04, 0.78).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  bg.lineStyle(4, color, 0.9).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  bg.lineStyle(1.5, 0xffd8a0, 0.25).strokeRoundedRect(-w / 2 + 7, -h / 2 + 7, w - 14, h - 14, h / 2 - 7);
  const label = txt(scene, 0, 0, name, { title: true, size: 24, color: '#ffffff' });
  // A marble at each end in the side's colour (cyan for the rival, the red-orange one for the player).
  const k = color === 0x3ee6ff ? 0 : 1, dx = Math.min(w / 2 - 34, label.width / 2 + 46);
  const marbles = [-dx, dx].map((x, i) => scene.add.image(x, 0, `mg-stone${k}`).setScale(1.15).setAngle(i * 140));
  c.add([bg, label, ...marbles]);
  c.setAlpha(0.55);
  return c;
}

/** What a sowing tells the scene, for its sounds, points and particles. */
export interface SowHooks {
  /** Whether the round still runs (the sowing's later steps stop once it is over). */
  alive?(): boolean;
  /** The glow over the cells a capture empties, by the side that captures. */
  glow?(side: Side): number;
  pick?(x: number, y: number): void;
  drop?(cell: number, k: number, s: Phaser.GameObjects.Image): void;
  collect?(to: number, side: Side, label: string, total: number, x: number, y: number): void;
  land?(to: number, side: Side, k: number, total: number, x: number, y: number): void;
}

export class BoardView {
  readonly L: Layout;
  /** The stones in each (absolute) cell. */
  sprites: Phaser.GameObjects.Image[][] = Array.from({ length: 14 }, () => []);
  /** The count over or under each view cell. */
  readonly labels: Phaser.GameObjects.Text[] = [];
  /** View offset: 0, or 7 for the online guest (their own pits at the bottom). */
  off = 0;
  readonly stoneScale: number;
  private pitSlots: Array<[number, number]>;
  private storeSlots: Array<[number, number]>;

  /** `base` lifts every depth (the menu draws the board under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0, public hooks: SowHooks = {}) {
    this.L = L;
    this.stoneScale = 1.15 * L.k;
    this.pitSlots = makeSlots(P.PIT_W * L.k, P.PIT_H * L.k, L.k);
    this.storeSlots = makeSlots(P.STORE_W * L.k, P.STORE_H * L.k, L.k);
    makeStoneTextures(scene);
    scene.add.image(0, 0, room(scene, L)).setOrigin(0).setDepth(base);
    for (let v = 0; v < 14; v++) {
      const c = cellRect(L, v);
      const top = v >= 7 || v === 13;
      const y = top ? L.by - 26 : L.by + L.bh + 26;
      this.labels[v] = txt(scene, c.x, y, '0', { title: true, size: isStore(v) ? 26 : 20, color: isStore(v) ? '#ffd23f' : '#f0c890' }).setDepth(base + 5);
    }
  }

  view(i: number): number { return (i + this.off) % 14; }
  abs(v: number): number { return (v + 14 - this.off) % 14; }
  cell(v: number): { x: number; y: number; w: number; h: number } { return cellRect(this.L, v); }

  slotPos(i: number, k: number): { x: number; y: number } {
    const c = this.cell(this.view(i));
    const slots = isStore(i) ? this.storeSlots : this.pitSlots;
    const s = slots[k % slots.length], layer = Math.floor(k / slots.length);
    const jx = ((k * 37) % 7) - 3, jy = ((k * 53) % 7) - 3;
    return { x: c.x + s[0] + jx + layer * 5, y: c.y + s[1] + jy - layer * 6 };
  }

  updateLabels(): void {
    for (let i = 0; i < 14; i++) this.labels[this.view(i)].setText(String(this.sprites[i].length));
  }

  bumpLabel(i: number): void {
    const l = this.labels[this.view(i)];
    l.setText(String(this.sprites[i].length));
    this.scene.tweens.killTweensOf(l);
    l.setScale(1.35);
    this.scene.tweens.add({ targets: l, scale: 1, duration: 200, ease: 'Back.easeOut' });
  }

  private stone(x: number, y: number, k: number): Phaser.GameObjects.Image {
    return this.scene.add.image(x, y, `mg-stone${rng.int(0, 5)}`).setDepth(this.base + 10 + k * 0.01).setAngle(rng.int(0, 359));
  }

  /** New stones for a board; `animate` pops them in pit by pit. */
  resetStones(board: Board, animate = true): void {
    this.sprites.forEach((list) => list.forEach((s) => s.destroy()));
    this.sprites = Array.from({ length: 14 }, () => []);
    for (let i = 0; i < 14; i++) for (let k = 0; k < board[i]; k++) {
      const p = this.slotPos(i, k);
      const s = this.stone(p.x, p.y, k).setScale(animate ? 0 : this.stoneScale);
      if (animate) this.scene.tweens.add({ targets: s, scale: this.stoneScale, duration: 260, delay: this.view(i) * 40 + k * 30, ease: 'Back.easeOut' });
      this.sprites[i].push(s);
    }
    this.updateLabels();
  }

  /** Safety net: the stones always match the board after a move. */
  syncSprites(board: Board): void {
    let same = true;
    for (let i = 0; i < 14; i++) if (this.sprites[i].length !== board[i]) same = false;
    if (same) return;
    const pool = this.sprites.flat();
    this.sprites = Array.from({ length: 14 }, () => []);
    for (let i = 0; i < 14; i++) for (let k = 0; k < board[i]; k++) {
      const s = pool.pop() ?? this.stone(0, 0, k);
      const p = this.slotPos(i, k);
      s.setPosition(p.x, p.y).setScale(this.stoneScale).setDepth(this.base + 10 + k * 0.01);
      this.sprites[i].push(s);
    }
    pool.forEach((s) => s.destroy());
    this.updateLabels();
  }

  /** Every stone spins away (the end of a round). */
  sweepAway(): void {
    this.sprites.forEach((list) => list.forEach((s) => this.scene.tweens.add({ targets: s, scale: 0, angle: 180, duration: 300, delay: rng.int(0, 250) })));
  }

  /**
   * Sows pit `pit` of `side` as `r` says: the stones rise, travel as a hand over the cells and
   * drop one by one; then the capture and the end-of-game sweep fly to their stores. `done` runs
   * when everything has landed.
   */
  sow(side: Side, pit: number, r: Result, labels: { capture: (kind: 'even' | 'empty') => string; sweep: string }, done: () => void): void {
    const S = this.scene, base = this.base, sc = this.stoneScale;
    const taken = this.sprites[pit].splice(0);
    this.bumpLabel(pit);
    const total = r.path.length;
    const step = Phaser.Math.Clamp(200 - total * 8, 95, 180);
    const lift = 150, k = this.L.k;
    const hover = (cell: number, j: number): { x: number; y: number } => {
      // the hand floats just over the cell, the stones bunched up in it
      const c = this.cell(this.view(cell));
      return { x: c.x + ((j * 13) % 25) - 12, y: c.y - 34 * k + ((j * 7) % 15) - 7 };
    };
    const c0 = this.cell(this.view(pit));
    this.hooks.pick?.(c0.x, c0.y);
    taken.forEach((s, j) => {
      s.setDepth(base + 50 + j * 0.01);
      const h = hover(pit, j);
      S.tweens.add({ targets: s, x: h.x, y: h.y, scale: sc * 1.15, duration: lift, ease: 'Quad.easeOut' });
    });
    S.tweens.add({ targets: this.labels[this.view(pit)], alpha: 0.4, duration: 100, yoyo: true });

    r.path.forEach((cell, n) => {
      S.time.delayedCall(lift + n * step, () => {
        const s = taken[n];
        const p = this.slotPos(cell, this.sprites[cell].length);
        this.sprites[cell].push(s);
        S.tweens.killTweensOf(s);
        S.tweens.add({
          targets: s, x: p.x, y: p.y, scale: sc, duration: step * 0.85, ease: 'Quad.easeIn',
          onComplete: () => {
            s.setDepth(base + 10 + this.sprites[cell].indexOf(s) * 0.01);
            this.bumpLabel(cell);
            this.hooks.drop?.(cell, n, s);
          },
        });
        // the rest of the hand travels on with it
        for (let j = n + 1; j < taken.length; j++) {
          const h = hover(cell, j);
          S.tweens.add({ targets: taken[j], x: h.x, y: h.y, duration: step * 0.8, ease: 'Sine.easeInOut' });
        }
      });
    });

    const afterSow = lift + total * step + 160;
    S.time.delayedCall(afterSow, () => {
      if (this.hooks.alive && !this.hooks.alive()) return;
      let wait = 0;
      if (r.capture) wait = this.collect(r.capture.from, side === 0 ? 6 : 13, side, labels.capture(r.capture.kind));
      S.time.delayedCall(wait, () => {
        if (this.hooks.alive && !this.hooks.alive()) return;
        if (r.sweep) {
          const w = this.collect(r.sweep.from, r.sweep.to === 0 ? 6 : 13, r.sweep.to, labels.sweep);
          S.time.delayedCall(w + 200, done);
        } else done();
      });
    });
  }

  /** Moves the stones of `from` cells into store `to`; returns the time it takes. */
  collect(from: Array<{ i: number; n: number }>, to: number, side: Side, label: string): number {
    const S = this.scene, stones: Phaser.GameObjects.Image[] = [], glow = this.hooks.glow?.(side) ?? 0x5dff7a;
    for (const f of from) {
      const c = this.cell(this.view(f.i));
      const g = S.add.graphics().setDepth(this.base + 45);
      g.fillStyle(glow, 0.35).fillRoundedRect(c.x - c.w / 2, c.y - c.h / 2, c.w, c.h, c.w / 2);
      S.tweens.add({ targets: g, alpha: 0, duration: 700, delay: 200, onComplete: () => g.destroy() });
      stones.push(...this.sprites[f.i].splice(0));
      this.bumpLabel(f.i);
    }
    const sc = this.cell(this.view(to));
    const total = stones.length;
    this.hooks.collect?.(to, side, label, total, sc.x, sc.y);
    stones.forEach((s, n) => {
      const p = this.slotPos(to, this.sprites[to].length);
      this.sprites[to].push(s);
      s.setDepth(this.base + 50);
      S.tweens.add({
        targets: s, x: p.x, y: p.y, duration: 380, delay: 120 + n * 35, ease: 'Cubic.easeInOut',
        onComplete: () => {
          s.setDepth(this.base + 10 + this.sprites[to].indexOf(s) * 0.01);
          this.bumpLabel(to);
          this.hooks.land?.(to, side, n, total, sc.x, sc.y);
        },
      });
    });
    return 120 + total * 35 + 420;
  }
}
