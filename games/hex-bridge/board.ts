// The board as the player sees it: the night room, the 11 x 11 rhombus of glass cells with its red
// and blue edges, the stones, the last-move mark, the winning chain and the legend card. The Play
// scene and the menu's live backdrop (main.ts) draw through the same class, so the menu shows the
// real game.
//
// Two layouts (game.json "adaptive"), the same rhombus turned: portrait 720 x 1280 stands it upright
// (flat-top hexes, r to the right, c down the slope) with the legend under it; landscape 1280 x 720
// lays it down (pointy-top hexes, the classic Hex board, 30 degrees turned) on the left with a side
// column for the turn chip, the swap button, the legend and the chips. Either way red joins the top
// edge to the bottom one and blue the left edge to the right one.
import Phaser from 'phaser';
import { isLandscape, txt, t } from '@core';
import { N, CELLS, RED, DIRS } from './hex';

export const RED_COL = 0xff4f5e, BLUE_COL = 0x3e9bff;
const SQ3 = Math.sqrt(3);

export interface Layout {
  land: boolean;
  W: number;
  H: number;
  /** Hex radius. */
  S: number;
  /** Screen step of one r and of one c, and the centre of cell (0, 0). */
  er: [number, number];
  ec: [number, number];
  x0: number;
  y0: number;
  /** Angle of the hexes' first corner (0: flat-top; -30 degrees: pointy-top). */
  rot: number;
  stone: number;
  /** Centre x of the column with the turn chip, the legend and the chips (portrait: the screen's). */
  col: number;
  statusY: number;
  /** The swap button and its radius. */
  swapX: number;
  swapY: number;
  swapR: number;
  /** The legend card: centre, size. */
  legend: [number, number, number, number];
  /** The rival and streak chips in landscape (portrait: the HUD's second row). */
  chipsY: number;
  hintY: number;
  hintW: number;
  bannerX: number;
  bannerY: number;
  /** Where the round's points pop up. */
  popX: number;
  popY: number;
}

/** The layout for the orientation this run was given. */
export function layout(): Layout {
  if (isLandscape()) {
    const S = 28, col = 1045;
    return {
      land: true, W: 1280, H: 720, S, er: [SQ3 * S, 0], ec: [SQ3 * S / 2, 1.5 * S], x0: 58, y0: 152, rot: -Math.PI / 6,
      stone: 40, col, statusY: 150, swapX: col, swapY: 246, swapR: 48,
      legend: [col, 398, 400, 176], chipsY: 540, hintY: 640, hintW: 400, bannerX: col, bannerY: 150, popX: 430, popY: 240,
    };
  }
  const S = 32;
  return {
    land: false, W: 720, H: 1280, S, er: [1.5 * S, SQ3 * S / 2], ec: [0, SQ3 * S], x0: 120, y0: 250, rot: 0,
    stone: 46, col: 360, statusY: 174, swapX: 560, swapY: 316, swapR: 56,
    legend: [360, 1168, 680, 92], chipsY: 0, hintY: 1242, hintW: 680, bannerX: 360, bannerY: 174, popX: 360, popY: 260,
  };
}

/** Corners of a hex of radius r at (x, y), turned by `rot`. */
export function hexCorners(x: number, y: number, r: number, rot: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let k = 0; k < 6; k++) { const a = rot + (k * Math.PI) / 3; out.push([x + r * Math.cos(a), y + r * Math.sin(a)]); }
  return out;
}

function hexPath(c: CanvasRenderingContext2D, x: number, y: number, r: number, rot: number): void {
  const p = hexCorners(x, y, r, rot);
  c.beginPath();
  c.moveTo(p[0][0], p[0][1]);
  for (let k = 1; k < 6; k++) c.lineTo(p[k][0], p[k][1]);
  c.closePath();
}

const rgba = (c: number, a = 1): string => `rgba(${(c >> 16) & 255},${(c >> 8) & 255},${c & 255},${a})`;

/** A glossy glass stone (1 red, 2 blue) of radius r at (x, y), with its shadow. */
export function paintStone(c: CanvasRenderingContext2D, x: number, y: number, r: number, side: number): void {
  const red = side === RED;
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.45)';
  c.beginPath(); c.arc(x + r * 0.08, y + r * 0.18, r, 0, Math.PI * 2); c.fill();
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  if (red) { g.addColorStop(0, '#ffd0d4'); g.addColorStop(0.35, '#ff4f5e'); g.addColorStop(1, '#7a0c1a'); }
  else { g.addColorStop(0, '#d2eaff'); g.addColorStop(0.35, '#3e9bff'); g.addColorStop(1, '#0a3570'); }
  c.fillStyle = g;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  // the light passing through the glass, at the bottom
  const b = c.createRadialGradient(x + r * 0.2, y + r * 0.55, 0, x + r * 0.2, y + r * 0.55, r * 0.6);
  b.addColorStop(0, red ? 'rgba(255,170,150,0.55)' : 'rgba(150,220,255,0.55)'); b.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = b;
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
  // the highlight
  c.fillStyle = 'rgba(255,255,255,0.75)';
  c.beginPath(); c.ellipse(x - r * 0.32, y - r * 0.42, r * 0.32, r * 0.18, -0.6, 0, Math.PI * 2); c.fill();
  c.lineWidth = Math.max(1, r * 0.06); c.strokeStyle = 'rgba(255,255,255,0.35)';
  c.beginPath(); c.arc(x, y, r * 0.94, 0, Math.PI * 2); c.stroke();
  c.restore();
}

/** A faint honeycomb over a w x h area (a background pattern): flat-top hexes, or pointy-top when turned. */
export function honeycomb(c: CanvasRenderingContext2D, w: number, h: number, r: number, color: string, rot = 0): void {
  c.save();
  c.strokeStyle = color; c.lineWidth = 1.5;
  const flat = rot === 0, along = 1.5 * r, across = SQ3 * r;
  for (let a = -r, k = 0; a < (flat ? w : h) + r * 2; a += along, k++) {
    for (let b = (k % 2) * across / 2 - across; b < (flat ? h : w) + across; b += across) {
      hexPath(c, flat ? a : b, flat ? b : a, r * 0.92, rot); c.stroke();
    }
  }
  c.restore();
}

/** Paints the board (glass cells, the coloured edges with their glow) for the layout L. */
export function paintBoard(c: CanvasRenderingContext2D, L: Layout, px: (i: number) => number, py: (i: number) => number): void {
  const S = L.S;
  // a soft shadow under the whole board
  c.save();
  c.fillStyle = 'rgba(0,0,0,0.4)';
  for (let i = 0; i < CELLS; i++) { hexPath(c, px(i) + 4, py(i) + 7, S + 1, L.rot); c.fill(); }
  c.restore();
  for (let i = 0; i < CELLS; i++) {
    const x = px(i), y = py(i), alt = ((Math.floor(i / N) + (i % N)) % 2) === 1;
    const g = c.createLinearGradient(x, y - S, x, y + S);
    g.addColorStop(0, alt ? '#34436e' : '#3a4a78'); g.addColorStop(1, alt ? '#212c4c' : '#253154');
    c.fillStyle = g;
    hexPath(c, x, y, S - 1.5, L.rot); c.fill();
    c.lineWidth = 2; c.strokeStyle = 'rgba(122,140,200,0.85)'; c.stroke();
    // a glint on the cell's upper edge
    c.save();
    c.clip();
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 3;
    hexPath(c, x, y + 2, S - 4, L.rot); c.stroke();
    c.restore();
  }
  // the coloured edges: red on the c edges (top, bottom), blue on the r edges (left, right)
  const edge = (i: number, dir: number, col: number): void => {
    const x = px(i), y = py(i);
    // the cell side facing DIRS[dir]: halfway to that neighbour, square to it
    const [dr, dc] = DIRS[dir];
    const vx = dr * L.er[0] + dc * L.ec[0], vy = dr * L.er[1] + dc * L.ec[1];
    const len = Math.hypot(vx, vy), ux = vx / len, uy = vy / len;
    const m = (S * SQ3) / 2 + 3, half = S / 2 + 1.5;
    const mx = x + ux * m, my = y + uy * m;
    c.beginPath(); c.moveTo(mx - uy * half, my + ux * half); c.lineTo(mx + uy * half, my - ux * half);
    c.save();
    c.strokeStyle = rgba(col, 0.35); c.lineWidth = 16; c.stroke();
    c.restore();
    c.strokeStyle = rgba(col); c.lineWidth = 8; c.stroke();
  };
  c.lineCap = 'round';
  for (let k = 0; k < N; k++) {
    edge(k * N + 0, 0, RED_COL); if (k < N - 1) edge(k * N + 0, 1, RED_COL);
    edge(k * N + N - 1, 3, RED_COL); if (k > 0) edge(k * N + N - 1, 4, RED_COL);
    edge(0 * N + k, 5, BLUE_COL); if (k < N - 1) edge(0 * N + k, 4, BLUE_COL);
    edge((N - 1) * N + k, 2, BLUE_COL); if (k > 0) edge((N - 1) * N + k, 1, BLUE_COL);
  }
  c.lineCap = 'butt';
}

/** The legend card's glass, its sides in the colours of the edges they stand for. */
function paintLegend(c: CanvasRenderingContext2D, L: Layout): void {
  const [x, y, w, h] = L.legend, x0 = x - w / 2, y0 = y - h / 2;
  const p = new Path2D(); p.roundRect(x0, y0, w, h, 18);
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 16;
  c.fillStyle = 'rgba(8,12,28,0.82)'; c.fill(p);
  c.restore();
  c.lineWidth = 3; c.strokeStyle = 'rgba(122,140,200,0.55)'; c.stroke(p);
  c.lineCap = 'round';
  c.lineWidth = 5;
  c.strokeStyle = rgba(RED_COL); c.beginPath(); c.moveTo(x0 + w * 0.25, y0 + 1.5); c.lineTo(x0 + w * 0.75, y0 + 1.5); c.stroke();
  c.beginPath(); c.moveTo(x0 + w * 0.25, y0 + h - 1.5); c.lineTo(x0 + w * 0.75, y0 + h - 1.5); c.stroke();
  c.strokeStyle = rgba(BLUE_COL); c.beginPath(); c.moveTo(x0 + 1.5, y0 + h * 0.25); c.lineTo(x0 + 1.5, y0 + h * 0.75); c.stroke();
  c.beginPath(); c.moveTo(x0 + w - 1.5, y0 + h * 0.25); c.lineTo(x0 + w - 1.5, y0 + h * 0.75); c.stroke();
}

/**
 * The room, painted once per orientation: a deep navy night with a faint honeycomb, red and blue
 * light from the board's edges, the board itself and the legend's card.
 */
function room(scene: Phaser.Scene, view: BoardView): string {
  const L = view.L, key = `hx-room-${L.land ? 'l' : 'p'}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, L.W, L.H)!;
  const c = tex.getContext();
  const bg = c.createLinearGradient(0, 0, 0, L.H);
  bg.addColorStop(0, '#141b33'); bg.addColorStop(1, '#090d1c');
  c.fillStyle = bg; c.fillRect(0, 0, L.W, L.H);
  honeycomb(c, L.W, L.H, 34, 'rgba(122,140,200,0.06)', L.rot);
  // red light from the top and bottom edges, blue from the left and right ones
  const mid = (i: number): [number, number] => [view.px(i), view.py(i)];
  const glow = (i: number, col: number): void => {
    const [x, y] = mid(i), R = 260;
    const g = c.createRadialGradient(x, y, 10, x, y, R);
    g.addColorStop(0, rgba(col, 0.16)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.fillRect(x - R, y - R, R * 2, R * 2);
  };
  glow(5 * N + 0, RED_COL); glow(5 * N + N - 1, RED_COL); glow(0 * N + 5, BLUE_COL); glow((N - 1) * N + 5, BLUE_COL);
  paintBoard(c, L, (i) => view.px(i), (i) => view.py(i));
  paintLegend(c, L);
  tex.refresh();
  return key;
}

/** The stone textures (hx-red, hx-blue). */
export function makeHexTextures(scene: Phaser.Scene): void {
  for (const [key, side] of [['hx-red', 1], ['hx-blue', 2]] as const) {
    if (scene.textures.exists(key)) continue;
    const s = 96, tex = scene.textures.createCanvas(key, s, s)!;
    paintStone(tex.getContext(), 46, 45, 40, side);
    tex.refresh();
  }
}

export const texOf = (p: number): string => (p === RED ? 'hx-red' : 'hx-blue');

export class BoardView {
  readonly L: Layout;
  /** The stone on each cell. */
  stones: Array<Phaser.GameObjects.Image | null> = new Array(CELLS).fill(null);
  /** The dot on the last stone played. */
  readonly lastMark: Phaser.GameObjects.Arc;
  /** The winning chain's glow (cleared with the board). */
  private extras: Phaser.GameObjects.GameObject[] = [];
  private inv: [number, number, number, number];

  /** `base` lifts every depth (the menu draws the board under its vignette, at -100). */
  constructor(private scene: Phaser.Scene, L = layout(), private base = 0) {
    this.L = L;
    const [a, b] = L.er, [c, d] = L.ec, det = a * d - b * c;
    this.inv = [d / det, -c / det, -b / det, a / det];
    makeHexTextures(scene);
    scene.add.image(0, 0, room(scene, this)).setOrigin(0).setDepth(base);
    this.lastMark = scene.add.circle(0, 0, 6 * (L.S / 32), 0xffffff).setDepth(base + 12).setVisible(false);
  }

  px(i: number): number { const r = Math.floor(i / N), c = i % N; return this.L.x0 + r * this.L.er[0] + c * this.L.ec[0]; }
  py(i: number): number { const r = Math.floor(i / N), c = i % N; return this.L.y0 + r * this.L.er[1] + c * this.L.ec[1]; }

  /** Corners of a hex of radius r at (x, y), in this layout's turn. */
  corners(x: number, y: number, r: number): Phaser.Math.Vector2[] {
    return hexCorners(x, y, r, this.L.rot).map(([px, py]) => new Phaser.Math.Vector2(px, py));
  }

  /** The cell under (x, y), or -1. */
  cellAt(x: number, y: number): number {
    const dx = x - this.L.x0, dy = y - this.L.y0, [a, b, c, d] = this.inv;
    const rf = a * dx + b * dy, cf = c * dx + d * dy;
    let best = -1, bd = this.L.S * 1.05;
    for (let r = Math.floor(rf) - 1; r <= Math.ceil(rf) + 1; r++) {
      for (let cc = Math.floor(cf) - 1; cc <= Math.ceil(cf) + 1; cc++) {
        if (r < 0 || cc < 0 || r >= N || cc >= N) continue;
        const i = r * N + cc, dd = Math.hypot(this.px(i) - x, this.py(i) - y);
        if (dd < bd) { bd = dd; best = i; }
      }
    }
    return best;
  }

  /** Drops a stone of `who` on cell i; `onLand` runs when it lands. Returns the stone. */
  drop(i: number, who: number, onLand?: () => void, animate = true): Phaser.GameObjects.Image {
    const x = this.px(i), y = this.py(i), s = this.L.stone;
    const st = this.scene.add.image(x, y, texOf(who)).setDisplaySize(s, s).setDepth(this.base + 10);
    this.stones[i] = st;
    if (!animate) { onLand?.(); return st; }
    st.setY(y - 30).setDisplaySize(s * 1.4, s * 1.4).setAlpha(0);
    this.scene.tweens.add({
      targets: st, y, displayWidth: s, displayHeight: s, alpha: 1, duration: 160, ease: 'Quad.easeIn',
      onComplete: () => { this.lastMark.setPosition(x, y).setVisible(true); onLand?.(); },
    });
    return st;
  }

  /** The swap: the stone on `from` moves to `to` and turns blue; `onDone` runs when it lands. */
  swap(from: number, to: number, onDone?: () => void): Phaser.GameObjects.Image {
    const st = this.stones[from]!;
    this.stones[from] = null; this.stones[to] = st;
    this.lastMark.setVisible(false);
    this.scene.tweens.add({
      targets: st, x: this.px(to), y: this.py(to), scale: st.scale * 1.4, duration: 300, ease: 'Sine.easeInOut',
      onComplete: () => {
        st.setTexture('hx-blue').setDisplaySize(this.L.stone, this.L.stone);
        this.lastMark.setPosition(st.x, st.y).setVisible(true);
        onDone?.();
      },
    });
    return st;
  }

  /** The winning chain: a glowing line through it, its stones popping one after another. */
  chain(path: number[], color: number, each?: (s: Phaser.GameObjects.Image, n: number) => void): void {
    const g = this.scene.add.graphics().setDepth(this.base + 11);
    g.lineStyle(14 * (this.L.S / 32), color, 0.6);
    for (let k = 1; k < path.length; k++) g.lineBetween(this.px(path[k - 1]), this.py(path[k - 1]), this.px(path[k]), this.py(path[k]));
    this.extras.push(g);
    path.forEach((k, n) => this.scene.time.delayedCall(n * 60, () => {
      const s = this.stones[k];
      if (!s) return;
      s.setDepth(this.base + 13);
      this.scene.tweens.add({ targets: s, scale: s.scale * 1.25, duration: 140, yoyo: true });
      each?.(s, n);
    }));
  }

  /** Clears the stones and the chain; `fade` shrinks the stones away first. */
  clear(fade = true): void {
    this.lastMark.setVisible(false);
    for (const o of this.extras) o.destroy();
    this.extras = [];
    this.stones.forEach((s) => {
      if (!s) return;
      if (!fade) { s.destroy(); return; }
      this.scene.tweens.add({ targets: s, scale: 0, alpha: 0, duration: 260, delay: Phaser.Math.Between(0, 300), onComplete: () => s.destroy() });
    });
    this.stones = new Array(CELLS).fill(null);
  }
}

/** The legend on its card: each colour's stone, who plays it and the edges it joins. */
export class Legend {
  private red: Phaser.GameObjects.Text;
  private blue: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, L: Layout, base = 0) {
    const [x, y, w, h] = L.legend;
    const from = scene.children.list.length;
    if (L.land) {
      // two rows: red over blue, the stone, the name and the goal
      const row = (yy: number, key: string, goal: string, color: string): Phaser.GameObjects.Text => {
        const x0 = x - w / 2 + 50;
        scene.add.image(x0, yy, key).setDisplaySize(52, 52);
        txt(scene, x0 + 44, yy + 18, goal, { size: 22, color }).setOrigin(0, 0.5);
        return txt(scene, x0 + 44, yy - 16, '', { title: true, size: 20 }).setOrigin(0, 0.5);
      };
      this.red = row(y - h / 4 - 2, 'hx-red', t('redGoal'), '#ff9aa3');
      this.blue = row(y + h / 4 + 2, 'hx-blue', t('blueGoal'), '#9cc8ff');
      scene.add.rectangle(x, y, w - 60, 2, 0x4a5a8a);
    } else {
      scene.add.image(60, y, 'hx-red').setDisplaySize(50, 50);
      this.red = txt(scene, 96, y - 16, '', { title: true, size: 17 }).setOrigin(0, 0.5);
      txt(scene, 96, y + 20, t('redGoal'), { size: 22, color: '#ff9aa3' }).setOrigin(0, 0.5);
      scene.add.image(L.W - 60, y, 'hx-blue').setDisplaySize(50, 50);
      this.blue = txt(scene, L.W - 96, y - 16, '', { title: true, size: 17 }).setOrigin(1, 0.5);
      txt(scene, L.W - 96, y + 20, t('blueGoal'), { size: 22, color: '#9cc8ff' }).setOrigin(1, 0.5);
    }
    if (base) for (const o of scene.children.list.slice(from)) (o as unknown as Phaser.GameObjects.Components.Depth).setDepth(base + 2);
  }

  setNames(red: string, blue: string): void {
    this.red.setText(red);
    this.blue.setText(blue);
  }
}
