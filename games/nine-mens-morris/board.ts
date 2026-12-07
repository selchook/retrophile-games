// The board as the player sees it: the walnut table under a lamp, the oak board with its inlaid
// lines and points, the trays and the stones in hand, the stones on the points and their moves.
// The Play scene and the menu's live backdrop (main.ts) draw through the same class, so the menu
// shows the real game.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 has the rival's hand over the board and
// the player's under it, the prompt and the hint below; landscape 1280 x 720 has the board on the
// left and a side column with the turn chip, both hands in their trays, the prompt and the chips.
import Phaser from 'phaser';
import { isLandscape, hudChip, type HudChip } from '@core';
import { POS, MILLS, millsAt } from './rules';

/** One side's hand: its name chip and the row of stones still to place. */
export interface HandRow {
  /** The name chip: its anchor and alignment. */
  nameX: number;
  nameY: number;
  nameAlign: 'left' | 'center';
  /** The first stone and the step to the next one. */
  x0: number;
  dx: number;
  y: number;
  /** The tray under the stones (centre, width, height). */
  tray: [number, number, number, number];
}

export interface Layout {
  land: boolean;
  W: number;
  H: number;
  /** Grid unit (distance between neighbouring grid lines) and the point [0, 0]. */
  u: number;
  bx: number;
  by: number;
  /** Scale of the pieces against the portrait board (u 100). */
  k: number;
  /** Stone on a point, stone in hand. */
  stone: number;
  hand: number;
  /** Centre of the board. */
  cx: number;
  cy: number;
  /** Centre x of the column with the turn chip, the prompt and the hint (portrait: the screen's). */
  col: number;
  statusY: number;
  promptY: number;
  promptW: number;
  /** The touch hint. */
  hintY: number;
  /** The rival and streak chips (landscape: in the side column; portrait: the HUD's second row). */
  chipsY: number;
  /** The round banner. */
  bannerX: number;
  bannerY: number;
  me: HandRow;
  opp: HandRow;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    const u = 86, bx = 106, by = 144, col = 965, tw = 420;
    const row = (nameY: number, y: number): HandRow => ({
      nameX: col, nameY, nameAlign: 'center', x0: col - 160, dx: 40, y, tray: [col, y, tw, 62],
    });
    return {
      land: true, W: 1280, H: 720, u, bx, by, k: u / 100, stone: 58, hand: 34,
      cx: bx + 3 * u, cy: by + 3 * u, col, statusY: 140, promptY: 348, promptW: 500, hintY: 660, chipsY: 568,
      bannerX: col, bannerY: 348,
      opp: row(214, 266), me: row(426, 478),
    };
  }
  const u = 100, bx = 60, by = 340;
  const row = (y: number): HandRow => ({
    nameX: 24, nameY: y, nameAlign: 'left', x0: 680, dx: -44, y, tray: [502, y, 410, 56],
  });
  return {
    land: false, W: 720, H: 1280, u, bx, by, k: 1, stone: 66, hand: 40,
    cx: bx + 3 * u, cy: by + 3 * u, col: 360, statusY: 186, promptY: 1110, promptW: 660, hintY: 1200, chipsY: 0,
    bannerX: 360, bannerY: 186,
    opp: row(250), me: row(1035),
  };
}

// ---------------------------------------------------------------- canvas painters (also the menu theme's)

/** A small seeded random, so the wood grain is the same every time. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Wood grain over the current clip: fine wavy streaks along x, lighter and darker. */
export function grain(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number, strength = 1, step = 5): void {
  const r = seeded(seed);
  c.save();
  c.lineCap = 'round';
  for (let yy = y + 2; yy < y + h; yy += step * (0.6 + r() * 0.8)) {
    const dark = r() < 0.6;
    c.strokeStyle = dark ? `rgba(70,36,10,${(0.05 + r() * 0.12) * strength})` : `rgba(255,230,180,${(0.04 + r() * 0.08) * strength})`;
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

/** A stone (1 ivory, 2 ebony) of radius r centred at (x, y), with its shadow. */
export function paintStone(c: CanvasRenderingContext2D, x: number, y: number, r: number, side: number): void {
  const light = side === 1;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.42)';
  c.beginPath(); c.ellipse(x + r * 0.08, y + r * 0.16, r * 1.0, r * 0.98, 0, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
  if (light) { g.addColorStop(0, '#fffdf6'); g.addColorStop(0.5, '#f1e4c6'); g.addColorStop(1, '#a8916a'); }
  else { g.addColorStop(0, '#8a6a58'); g.addColorStop(0.45, '#3a2620'); g.addColorStop(1, '#0e0604'); }
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  // the turned ring on the face
  c.lineWidth = r * 0.08;
  c.strokeStyle = light ? 'rgba(140,108,60,0.55)' : 'rgba(255,205,150,0.3)';
  c.beginPath(); c.arc(x, y, r * 0.62, 0, Math.PI * 2); c.stroke();
  c.strokeStyle = light ? 'rgba(255,255,255,0.6)' : 'rgba(255,225,190,0.12)';
  c.lineWidth = r * 0.05;
  c.beginPath(); c.arc(x, y + r * 0.05, r * 0.62, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
  // the gloss
  const s = c.createRadialGradient(x - r * 0.38, y - r * 0.45, 0, x - r * 0.38, y - r * 0.45, r * 0.5);
  s.addColorStop(0, light ? 'rgba(255,255,255,0.85)' : 'rgba(255,235,215,0.45)'); s.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = s;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  c.restore();
}

/** The oak board: a w x w plank at (x, y) with bevel, grain, the inlaid lines and the points. */
export function paintBoard(c: CanvasRenderingContext2D, x: number, y: number, w: number, u: number, gx: number, gy: number, seed = 7): void {
  const k = u / 100;
  const shape = new Path2D();
  shape.roundRect(x, y, w, w, 24 * k);
  // the shadow on the table
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 34 * k; c.shadowOffsetY = 14 * k;
  c.fillStyle = '#7a4c1e'; c.fill(shape);
  c.restore();
  c.save(); c.clip(shape);
  const base = c.createLinearGradient(x, y, x + w, y + w);
  base.addColorStop(0, '#dcaa66'); base.addColorStop(0.5, '#c8924e'); base.addColorStop(1, '#b07a3c');
  c.fillStyle = base; c.fillRect(x, y, w, w);
  grain(c, x, y, w, w, seed, 1.1, 6 * k);
  // the lamp's warm light on the top left
  const lamp = c.createRadialGradient(x + w * 0.35, y + w * 0.3, 10, x + w * 0.35, y + w * 0.3, w * 0.9);
  lamp.addColorStop(0, 'rgba(255,240,200,0.22)'); lamp.addColorStop(1, 'rgba(60,20,0,0.18)');
  c.fillStyle = lamp; c.fillRect(x, y, w, w);
  c.restore();
  // the bevel: a light top edge, a dark lower edge, and a carved frame line inside
  c.lineWidth = 6 * k; c.strokeStyle = 'rgba(255,230,180,0.35)';
  const inner = new Path2D(); inner.roundRect(x + 3 * k, y + 3 * k, w - 6 * k, w - 6 * k, 22 * k);
  c.stroke(inner);
  c.lineWidth = 5 * k; c.strokeStyle = '#6a3f16'; c.stroke(shape);
  c.lineWidth = 2.5 * k; c.strokeStyle = 'rgba(74,44,16,0.55)';
  const carve = new Path2D(); carve.roundRect(x + 16 * k, y + 16 * k, w - 32 * k, w - 32 * k, 12 * k);
  c.stroke(carve);
  paintLines(c, gx, gy, u, 7 * k, 13 * k);
}

/** The board's inlaid lines and its 24 points, grid origin (gx, gy), unit u. */
export function paintLines(c: CanvasRenderingContext2D, gx: number, gy: number, u: number, lw: number, pr: number): void {
  const px = (i: number): number => gx + POS[i][0] * u, py = (i: number): number => gy + POS[i][1] * u;
  c.save();
  c.lineCap = 'round';
  // a light groove edge under the dark inlay
  c.strokeStyle = 'rgba(255,225,170,0.45)'; c.lineWidth = lw + 3;
  c.beginPath();
  for (const m of MILLS) { c.moveTo(px(m[0]), py(m[0]) + 1.5); c.lineTo(px(m[2]), py(m[2]) + 1.5); }
  c.stroke();
  c.strokeStyle = '#4a2c10'; c.lineWidth = lw;
  c.beginPath();
  for (const m of MILLS) { c.moveTo(px(m[0]), py(m[0])); c.lineTo(px(m[2]), py(m[2])); }
  c.stroke();
  for (let i = 0; i < 24; i++) {
    c.fillStyle = '#4a2c10';
    c.beginPath(); c.arc(px(i), py(i), pr, 0, Math.PI * 2); c.fill();
    const g = c.createRadialGradient(px(i) - pr * 0.2, py(i) - pr * 0.25, 0, px(i), py(i), pr * 0.55);
    g.addColorStop(0, '#fff1cf'); g.addColorStop(1, '#d9a85e');
    c.fillStyle = g;
    c.beginPath(); c.arc(px(i), py(i), pr * 0.5, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

/** A sunk walnut tray for the stones in hand, centred at (x, y). */
function paintTray(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const p = new Path2D(); p.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  c.save();
  c.fillStyle = 'rgba(10,5,2,0.55)'; c.fill(p);
  c.clip(p);
  const g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.4, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(255,210,150,0.08)');
  c.fillStyle = g; c.fillRect(x - w / 2, y - h / 2, w, h);
  c.restore();
  c.lineWidth = 2; c.strokeStyle = 'rgba(242,193,78,0.28)'; c.stroke(p);
}

/**
 * The room, painted once per orientation: a walnut table with long grain under a warm lamp, the
 * oak board on it and the two trays of the hands.
 */
function room(scene: Phaser.Scene, L: Layout): string {
  const key = `mm-room-${L.land ? 'l' : 'p'}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, L.W, L.H)!;
  const c = tex.getContext();
  const bg = c.createLinearGradient(0, 0, L.W, L.H);
  bg.addColorStop(0, '#3a2414'); bg.addColorStop(1, '#1a0f08');
  c.fillStyle = bg; c.fillRect(0, 0, L.W, L.H);
  grain(c, 0, 0, L.W, L.H, 31, 1.4, 9);
  const lamp = c.createRadialGradient(L.cx, L.cy - 40, 30, L.cx, L.cy, Math.max(L.W, L.H) * 0.75);
  lamp.addColorStop(0, 'rgba(255,200,120,0.22)'); lamp.addColorStop(0.5, 'rgba(255,160,80,0.06)'); lamp.addColorStop(1, 'rgba(0,0,0,0.45)');
  c.fillStyle = lamp; c.fillRect(0, 0, L.W, L.H);
  const pad = 50 * L.k, w = 6 * L.u + pad * 2;
  paintBoard(c, L.bx - pad, L.by - pad, w, L.u, L.bx, L.by);
  for (const r of [L.opp, L.me]) paintTray(c, ...r.tray);
  tex.refresh();
  return key;
}

/** The stone textures (mm-1 ivory, mm-2 ebony) and the room. */
export function makeMorrisTextures(scene: Phaser.Scene): void {
  for (const side of [1, 2]) {
    const key = `mm-${side}`;
    if (scene.textures.exists(key)) continue;
    const s = 128, tex = scene.textures.createCanvas(key, s, s)!;
    paintStone(tex.getContext(), 62, 60, 54, side);
    tex.refresh();
  }
}

export const texOf = (p: number): string => (p === 1 ? 'mm-1' : 'mm-2');

export class BoardView {
  readonly L: Layout;
  /** The stone on each point. */
  stones: Array<Phaser.GameObjects.Image | null> = new Array(24).fill(null);
  /** The stones still in hand, by player (1, 2). */
  hands: Phaser.GameObjects.Image[][] = [[], [], []];
  /** The name chips of the player (bottom / second tray) and the rival. */
  readonly nameMe: HudChip;
  readonly nameOpp: HudChip;
  /** Which player's hand sits in the player's row. */
  mine: 1 | 2 = 1;

  /** `base` lifts every depth (the menu draws the board under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0) {
    this.L = L;
    makeMorrisTextures(scene);
    scene.add.image(0, 0, room(scene, L)).setOrigin(0).setDepth(base - 1);
    const chip = (r: HandRow): HudChip => hudChip(scene, r.nameX, r.nameY, { align: r.nameAlign, size: 22, height: 40, depth: base ? base + 2 : 9000 });
    this.nameOpp = chip(L.opp);
    this.nameMe = chip(L.me);
  }

  px(i: number): number { return this.L.bx + POS[i][0] * this.L.u; }
  py(i: number): number { return this.L.by + POS[i][1] * this.L.u; }

  /** The point nearest to (x, y), or -1 when none is close enough. */
  pointAt(x: number, y: number): number {
    let best = -1, bd = 58 * this.L.k;
    for (let i = 0; i < 24; i++) {
      const d = Math.hypot(this.px(i) - x, this.py(i) - y);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  /** The names: "YOU · 4" in the player's row, the rival's in the other, each with its stone. */
  setNames(me: string, opp: string): void {
    this.nameMe.setText(me).setIcon(texOf(this.mine), undefined, 26);
    this.nameOpp.setText(opp).setIcon(texOf(3 - this.mine), undefined, 26);
  }

  private row(p: number): HandRow {
    return p === this.mine ? this.L.me : this.L.opp;
  }

  /** Brings the hand rows to the counts in `hand`. */
  layoutHands(hand: ArrayLike<number>): void {
    for (const p of [1, 2] as const) {
      const row = this.hands[p], r = this.row(p);
      while (row.length > hand[p]) row.pop()!.destroy();
      while (row.length < hand[p]) row.push(this.scene.add.image(0, r.y, texOf(p)).setDisplaySize(this.L.hand, this.L.hand).setDepth(this.base + 5));
      row.forEach((s, k) => s.setPosition(r.x0 + k * r.dx, r.y));
    }
  }

  /** New hands for a new round: full rows that slide in from beyond their side. */
  dealHands(hand: ArrayLike<number>, animate = true): void {
    this.hands.forEach((row) => row.forEach((s) => s.destroy()));
    this.hands = [[], [], []];
    this.layoutHands(hand);
    if (!animate) return;
    for (const p of [1, 2]) this.hands[p].forEach((s, k) => {
      const y = s.y;
      s.setY(y + (p === this.mine ? 80 : -80)).setAlpha(0);
      this.scene.tweens.add({ targets: s, y, alpha: 1, duration: 300, delay: k * 40, ease: 'Back.easeOut' });
    });
  }

  /** A stone of player `who` on point i, at once. */
  put(i: number, who: number): Phaser.GameObjects.Image {
    const st = this.scene.add.image(this.px(i), this.py(i), texOf(who)).setDisplaySize(this.L.stone, this.L.stone).setDepth(this.base + 10);
    this.stones[i] = st;
    return st;
  }

  /** Sets every stone from a board, without animation. */
  setBoard(board: ArrayLike<number>): void {
    this.stones.forEach((s) => s?.destroy());
    this.stones = new Array(24).fill(null);
    for (let i = 0; i < 24; i++) if (board[i]) this.put(i, board[i]);
  }

  /** A stone from `who`'s hand flies to point `to` (or a stone slides from `f`). */
  step(who: number, f: number, to: number, ms = 260): void {
    const x = this.px(to), y = this.py(to);
    if (f < 0) {
      const src = this.hands[who].pop();
      const st = this.scene.add.image(src?.x ?? x, src?.y ?? y, texOf(who)).setDisplaySize(this.L.hand, this.L.hand).setDepth(this.base + 10);
      src?.destroy();
      this.stones[to] = st;
      this.scene.tweens.add({ targets: st, x, y, displayWidth: this.L.stone, displayHeight: this.L.stone, duration: ms, ease: 'Quad.easeOut' });
    } else {
      const st = this.stones[f]!;
      this.stones[f] = null; this.stones[to] = st;
      st.setDepth(this.base + 11);
      this.scene.tweens.add({ targets: st, x, y, duration: ms, ease: 'Quad.easeOut', onComplete: () => st.setDepth(this.base + 10) });
    }
  }

  /** The gold glow along every mill through `at`; returns the points of those mills. */
  glowMills(at: number, board: Int8Array): number[] {
    const pts: number[] = [];
    for (const m of millsAt(board, at)) {
      const g = this.scene.add.graphics().setDepth(this.base + 9);
      g.lineStyle(16 * this.L.k, 0xffd23f, 0.75).lineBetween(this.px(m[0]), this.py(m[0]), this.px(m[2]), this.py(m[2]));
      this.scene.tweens.add({ targets: g, alpha: 0, delay: 600, duration: 500, onComplete: () => g.destroy() });
      pts.push(...m);
    }
    return pts;
  }

  /** The stone on point i is taken: it spins away. */
  take(i: number): void {
    const st = this.stones[i];
    this.stones[i] = null;
    if (st) this.scene.tweens.add({ targets: st, scale: st.scale * 1.5, alpha: 0, angle: 90, duration: 300, onComplete: () => st.destroy() });
  }

  /** The loser's stones tumble. */
  tumble(board: Int8Array, loser: number): void {
    this.stones.forEach((s, i) => {
      if (s && board[i] === loser) this.scene.tweens.add({ targets: s, angle: Phaser.Math.Between(-40, 40), y: s.y + 12, alpha: 0.5, duration: 400, delay: Phaser.Math.Between(0, 300) });
    });
  }

  /** Clears the stones on the board; `fade` shrinks them away first. */
  clear(fade = true): void {
    this.stones.forEach((s) => {
      if (!s) return;
      if (!fade) { s.destroy(); return; }
      this.scene.tweens.add({ targets: s, scale: 0, alpha: 0, duration: 260, delay: Phaser.Math.Between(0, 300), onComplete: () => s.destroy() });
    });
    this.stones = new Array(24).fill(null);
  }
}
