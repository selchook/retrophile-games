// The board as the player sees it, and the rules of the hex grid: the wooden frame with its level
// background, the launcher deck and the danger line, the cannon with its loaded and next bubbles
// and the dotted aim guide, and the grid itself (cell positions, neighbours, where a shot sticks,
// which bubbles a pop takes and which then fall). The Play scene and the menu's live backdrop
// (demo.ts) both play through this file, so the menu shows the real game.
import Phaser from 'phaser';

/** The whole field in world units: the portrait screen; landscape frames it (frame.ts). */
export const FIELD_W = 720, FIELD_H = 1280;
/** The framed region in landscape: the whole field (its top band keeps the level badge). */
export const FIELD_REGION = { x: 0, y: 0, w: FIELD_W, h: FIELD_H };

export const BUBBLE_COLORS = ['red', 'blue', 'green', 'yellow', 'pink', 'orange'] as const;
export const TINTS = [0xff4f4f, 0x3ea8ff, 0x5dd65d, 0xffd23f, 0xff79c6, 0xff9a3c];

export const R = 32;                 // bubble radius
export const D = R * 2;
export const COLS = 10;              // 10 cells on normal rows, 9 on shifted rows
export const LEFT = 40;              // left wall x
export const RIGHT = LEFT + COLS * D; // right wall x
export const TOP = 144;              // ceiling y (the frame stays clear of the pause button)
export const ROW_H = R * Math.sqrt(3);
export const MAXR = 15;              // a bubble stuck on row >= MAXR ends the game
export const SHOOT_X = 360;
export const SHOOT_Y = 1150;
export const SPEED = 1500;
export const BOTTOM = SHOOT_Y + 86;  // board floor
export const DECK_Y = 1086;          // top of the launcher deck
export const HOLD_X = SHOOT_X - 165; // next-bubble holder
export const HOLD_Y = 1166;
export const BARREL_LEN = 58 * 2.75; // tanks barrel, scaled
export const BARREL_BASE = 24;       // barrel base sits this far behind the pivot, under the hub
export const MUZZLE = BARREL_LEN - BARREL_BASE;
export const AMMO_X = SHOOT_X + 118;
/** The cannon turns between these angles (0.12 rad above horizontal on each side). */
export const AIM_MIN = -Math.PI + 0.12, AIM_MAX = -0.12;
/** Board backgrounds, one per level (cycled). */
export const BOARD_BGS = ['colored_grass', 'colored_desert', 'colored_shroom', 'colored_land', 'blue_grass', 'blue_shroom'] as const;
/** Accent per background: deck rim, holder ring and the danger line glow. */
const BG_ACCENT = [0x8fd14f, 0xe8c170, 0xd08a4e, 0x6fcf6a, 0x7fd8ff, 0x9fd6ff];

export interface Cell { color: number; img: Phaser.GameObjects.Image }

/** The hex grid of bubbles: positions, neighbours and the pop and fall rules. */
export class Field {
  grid: (Cell | null)[][] = [];
  parity = 0;

  /** `base` lifts every depth (the menu draws the board under its vignette). */
  constructor(private scene: Phaser.Scene, private base = 0) {}

  shifted(r: number): boolean { return (r + this.parity) % 2 === 1; }
  rowLen(r: number): number { return this.shifted(r) ? COLS - 1 : COLS; }
  cx(r: number, c: number): number { return LEFT + R + c * D + (this.shifted(r) ? R : 0); }
  cy(r: number): number { return TOP + R + r * ROW_H; }
  neighbors(r: number, c: number): [number, number][] {
    const s = this.shifted(r) ? 1 : 0;
    const out: [number, number][] = [[r, c - 1], [r, c + 1], [r - 1, c - 1 + s], [r - 1, c + s], [r + 1, c - 1 + s], [r + 1, c + s]];
    return out.filter(([rr, cc]) => rr >= 0 && rr < this.grid.length && cc >= 0 && cc < this.rowLen(rr));
  }
  emptyRow(): (Cell | null)[] { return new Array(COLS).fill(null); }

  /** Removes every bubble and makes `rows` empty rows. */
  reset(rows = MAXR + 2): void {
    for (const row of this.grid) for (const cell of row) cell?.img.destroy();
    this.grid = [];
    this.parity = 0;
    for (let r = 0; r < rows; r++) this.grid.push(this.emptyRow());
  }

  place(r: number, c: number, color: number, fromY?: number): Cell {
    const img = this.scene.add.image(this.cx(r, c), fromY ?? this.cy(r), `b${color}`).setDisplaySize(D, D).setDepth(this.base + 2);
    const cell = { color, img };
    this.grid[r][c] = cell;
    return cell;
  }

  /** The colour a new starting bubble gets: a neighbour's 45% of the time, else any of `colors`. */
  startColor(r: number, c: number, colors: number, rnd: () => number): number {
    const nb = this.neighbors(r, c).map(([a, b]) => this.grid[a][b]).filter(Boolean) as Cell[];
    return nb.length && rnd() < 0.45 ? nb[Math.floor(rnd() * nb.length)].color : Math.floor(rnd() * colors);
  }

  presentColors(): number[] {
    const set = new Set<number>();
    for (const row of this.grid) for (const cell of row) if (cell) set.add(cell.color);
    return [...set];
  }

  /** Whether a shot at (x, y) touches a bubble (within 54 px of its centre). */
  hits(x: number, y: number): boolean {
    const r0 = Math.round((y - TOP - R) / ROW_H);
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      if (r < 0 || r >= this.grid.length) continue;
      for (let c = 0; c < this.rowLen(r); c++) {
        if (this.grid[r][c] && Phaser.Math.Distance.Between(x, y, this.cx(r, c), this.cy(r)) < D - 10) return true;
      }
    }
    return false;
  }

  /** The nearest empty attached cell (row 0 or touching a bubble) to where a shot stopped. */
  snapCell(x: number, y: number): [number, number] | null {
    let best: [number, number] | null = null, bestD = Infinity;
    const r0 = Phaser.Math.Clamp(Math.round((y - TOP - R) / ROW_H), 0, this.grid.length - 1);
    for (let r = Math.max(0, r0 - 1); r <= Math.min(this.grid.length - 1, r0 + 1); r++) {
      for (let c = 0; c < this.rowLen(r); c++) {
        if (this.grid[r][c]) continue;
        if (r > 0 && !this.neighbors(r, c).some(([a, cc]) => this.grid[a][cc])) continue;
        const d = Phaser.Math.Distance.Between(x, y, this.cx(r, c), this.cy(r));
        if (d < bestD) { bestD = d; best = [r, c]; }
      }
    }
    return best;
  }

  flood(r: number, c: number, ok: (n: Cell) => boolean): [number, number][] {
    const seen = new Set<string>([`${r},${c}`]);
    const out: [number, number][] = [];
    const stack: [number, number][] = [[r, c]];
    while (stack.length) {
      const [a, b] = stack.pop()!;
      out.push([a, b]);
      for (const [na, nb] of this.neighbors(a, b)) {
        const n = this.grid[na][nb];
        const k = `${na},${nb}`;
        if (n && !seen.has(k) && ok(n)) { seen.add(k); stack.push([na, nb]); }
      }
    }
    return out;
  }

  /** Takes every bubble no longer connected to the ceiling off the grid and returns them. */
  takeFloating(): Cell[] {
    const attached = new Set<string>();
    for (let c = 0; c < this.rowLen(0); c++) {
      if (this.grid[0][c] && !attached.has(`0,${c}`)) {
        for (const [a, b] of this.flood(0, c, () => true)) attached.add(`${a},${b}`);
      }
    }
    const out: Cell[] = [];
    for (let r = 0; r < this.grid.length; r++) {
      for (let c = 0; c < this.rowLen(r); c++) {
        const cell = this.grid[r][c];
        if (!cell || attached.has(`${r},${c}`)) continue;
        this.grid[r][c] = null;
        out.push(cell);
      }
    }
    return out;
  }

  /** The path of a shot from the cannon at `aim`: its dots (with their distance) and where it stops. */
  trace(aim: number, step = 6): { dots: Array<[number, number, number]>; x: number; y: number; end: boolean } {
    let x = SHOOT_X, y = SHOOT_Y, vx = Math.cos(aim), vy = Math.sin(aim);
    let dist = 0, end = false;
    const dots: Array<[number, number, number]> = [];
    for (let i = 0; i < 300; i++) {
      x += vx * step; y += vy * step; dist += step;
      if (x < LEFT + R) { x = LEFT + R; vx = -vx; }
      if (x > RIGHT - R) { x = RIGHT - R; vx = -vx; }
      if (y < TOP + R || this.hits(x, y)) { end = true; break; }
      if (dist % 30 === 0 && dist > MUZZLE + 20) dots.push([x, y, dist]);
    }
    return { dots, x, y, end };
  }
}

/** Dark top-to-bottom gradient plus a vignette that keeps bubbles readable on bright art. */
function makeDim(scene: Phaser.Scene): void {
  if (scene.textures.exists('bp-dim')) return;
  const W = 320, H = 546;
  const tex = scene.textures.createCanvas('bp-dim', W, H);
  if (!tex) return;
  const ctx = tex.getContext();
  const lin = ctx.createLinearGradient(0, 0, 0, H);
  lin.addColorStop(0, 'rgba(14,10,38,0.34)');
  lin.addColorStop(0.55, 'rgba(14,10,38,0.16)');
  lin.addColorStop(1, 'rgba(14,10,38,0.12)');
  ctx.fillStyle = lin;
  ctx.fillRect(0, 0, W, H);
  const rad = ctx.createRadialGradient(W / 2, H * 0.45, W * 0.35, W / 2, H * 0.45, H * 0.62);
  rad.addColorStop(0, 'rgba(8,6,24,0)');
  rad.addColorStop(1, 'rgba(8,6,24,0.42)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, W, H);
  tex.refresh();
}

/**
 * The board's frame: shooting-gallery wood round the board, the level background behind it, a dim
 * over the art, the launcher deck and the dashed red danger line at row 15.
 */
export class BoardFrame {
  private rim: Phaser.GameObjects.Graphics;
  private bg: Phaser.GameObjects.Image | null = null;
  private stage = -1;

  constructor(private scene: Phaser.Scene, private base = 0) {
    const d = (z: number): number => base + z;
    const w = RIGHT - LEFT, h = BOTTOM - TOP, F = 20;
    // wooden frame (shooting-gallery wood): four strips around the board, bevelled edges
    for (const [x, y, fw, fh] of [[LEFT - F, TOP - F, w + F * 2, F], [LEFT - F, BOTTOM, w + F * 2, F], [LEFT - F, TOP, F, h], [RIGHT, TOP, F, h]]) {
      scene.add.tileSprite(x, y, fw, fh, 'wood').setOrigin(0).setTileScale(0.5).setTilePosition(x * 2, y * 2).setDepth(d(1.7));
    }
    const g = scene.add.graphics().setDepth(d(1.75));
    g.lineStyle(4, 0x2a1608, 1).strokeRect(LEFT - F, TOP - F, w + F * 2, h + F * 2);
    g.lineStyle(2, 0xffd9a0, 0.45).strokeRect(LEFT - F + 4, TOP - F + 4, w + F * 2 - 8, h + F * 2 - 8);
    g.lineStyle(5, 0x2a1608, 0.9).strokeRect(LEFT - 2, TOP - 2, w + 4, h + 4);
    g.lineStyle(2, 0x000000, 0.35).strokeRect(LEFT + 3, TOP + 3, w - 6, h - 6);
    for (const [x, y] of [[LEFT - F / 2, TOP - F / 2], [RIGHT + F / 2, TOP - F / 2], [LEFT - F / 2, BOTTOM + F / 2], [RIGHT + F / 2, BOTTOM + F / 2]]) {
      scene.add.image(x, y, 'bolt').setDisplaySize(15, 15).setDepth(d(1.8));
    }
    // readability: dark gradient + vignette over the background
    makeDim(scene);
    scene.add.image(LEFT, TOP, 'bp-dim').setOrigin(0).setDisplaySize(w, h).setDepth(d(1));
    // launcher deck
    const deck = scene.add.graphics().setDepth(d(1.5));
    deck.fillStyle(0x120e24, 0.78).fillRect(LEFT, DECK_Y, w, BOTTOM - DECK_Y);
    deck.fillStyle(0x000000, 0.25).fillRect(LEFT, DECK_Y, w, 6);
    this.rim = scene.add.graphics().setDepth(d(1.55));
    const dangerY = TOP + R + MAXR * ROW_H - R + 4;
    const dl = scene.add.graphics().setDepth(d(1.6));
    dl.lineStyle(7, 0x000000, 0.3);
    for (let x = LEFT; x < RIGHT; x += 28) dl.lineBetween(x, dangerY, x + 14, dangerY);
    dl.lineStyle(3, 0xff4f4f, 0.9);
    for (let x = LEFT; x < RIGHT; x += 28) dl.lineBetween(x, dangerY, x + 14, dangerY);
  }

  /** Cross-fades the board background for this level and recolours the accents. */
  setStage(level: number): void {
    const i = (level - 1) % BOARD_BGS.length;
    if (i === this.stage) return;
    this.stage = i;
    const h = BOTTOM - TOP, sc = h / 1024, cw = (RIGHT - LEFT) / sc;
    const img = this.scene.add.image((LEFT + RIGHT) / 2, (TOP + BOTTOM) / 2, `bg-${i}`).setScale(sc).setDepth(this.base + 0.5)
      .setCrop((1024 - cw) / 2, 0, cw, 1024);
    const old = this.bg;
    this.bg = img;
    if (old) {
      img.setAlpha(0);
      this.scene.tweens.add({ targets: img, alpha: 1, duration: 700, ease: 'Sine.easeInOut', onComplete: () => old.destroy() });
    }
    const a = BG_ACCENT[i];
    this.rim.clear();
    this.rim.lineStyle(4, a, 0.9).lineBetween(LEFT, DECK_Y, RIGHT, DECK_Y);
    this.rim.lineStyle(4, a, 0.85).strokeCircle(HOLD_X, HOLD_Y, 45);
  }
}

/** Kenney turret: steel mount, rotating tank barrel, round hub with the loaded bubble, the next bubble in its holder, the aim guide. */
export class Launcher {
  readonly turret: Phaser.GameObjects.Container;
  readonly barrel: Phaser.GameObjects.Image;
  readonly band: Phaser.GameObjects.Image;
  readonly hub: Phaser.GameObjects.Image;
  readonly holder: Phaser.GameObjects.Image;
  readonly guide: Phaser.GameObjects.Graphics;
  readonly curImg: Phaser.GameObjects.Image;
  readonly nextImg: Phaser.GameObjects.Image;

  constructor(private scene: Phaser.Scene, private base = 0) {
    const d = (z: number): number => base + z;
    scene.add.image(SHOOT_X, SHOOT_Y + 12, 'mount').setDisplaySize(140, 140).setDepth(d(4)).setTint(0xc4cfe0);
    this.barrel = scene.add.image(0, BARREL_BASE, 'barrel').setOrigin(0.5, 1).setScale(2.7, 2.75);
    this.band = scene.add.image(0, BARREL_BASE - BARREL_LEN + 10, 'barrel').setOrigin(0.5, 0.5).setScale(3.3, 0.42);
    this.turret = scene.add.container(SHOOT_X, SHOOT_Y, [this.barrel, this.band]).setDepth(d(5));
    this.hub = scene.add.image(SHOOT_X, SHOOT_Y, 'hub').setDisplaySize(92, 92).setDepth(d(6));
    this.holder = scene.add.image(HOLD_X, HOLD_Y, 'holder').setDisplaySize(86, 86).setDepth(d(4)).setTint(0xc4cfe0);
    this.guide = scene.add.graphics().setDepth(d(4.5));
    this.curImg = scene.add.image(SHOOT_X, SHOOT_Y, 'b0').setDisplaySize(D, D).setDepth(d(7));
    this.nextImg = scene.add.image(HOLD_X, HOLD_Y, 'b0').setDisplaySize(52, 52).setDepth(d(6));
  }

  aimAt(aim: number): void {
    this.turret.setRotation(aim + Math.PI / 2);
  }

  show(cur: number, next: number): void {
    this.curImg.setTexture(`b${cur}`).setDisplaySize(D, D);
    this.nextImg.setTexture(`b${next}`).setDisplaySize(52, 52);
  }

  /** Barrel kick-back and the hub's bounce; returns the muzzle point for the game's own smoke and sparks. */
  kick(aim: number): [number, number] {
    const s = this.scene;
    s.tweens.killTweensOf([this.barrel, this.band, this.hub]);
    this.barrel.y = BARREL_BASE; this.band.y = BARREL_BASE - BARREL_LEN + 10;
    s.tweens.add({ targets: [this.barrel, this.band], y: '+=24', duration: 55, ease: 'Quad.easeOut', yoyo: true, hold: 25 });
    this.hub.setDisplaySize(104, 104);
    s.tweens.add({ targets: this.hub, displayWidth: 92, displayHeight: 92, duration: 260, ease: 'Back.easeOut' });
    return [SHOOT_X + Math.cos(aim) * (MUZZLE + 8), SHOOT_Y + Math.sin(aim) * (MUZZLE + 8)];
  }

  /** The feed after a shot: the held bubble rolls into the hub and a new one pops into the holder. */
  feed(): void {
    const s = this.scene;
    s.tweens.killTweensOf([this.curImg, this.nextImg]);
    this.curImg.setPosition(HOLD_X, HOLD_Y).setDisplaySize(52, 52);
    s.tweens.add({ targets: this.curImg, x: SHOOT_X, y: SHOOT_Y, scale: D / 149, duration: 220, delay: 60, ease: 'Cubic.easeOut' });
    this.nextImg.setPosition(HOLD_X, HOLD_Y).setScale(0);
    s.tweens.add({ targets: this.nextImg, scale: 52 / 149, duration: 220, delay: 220, ease: 'Back.easeOut' });
  }

  /** The dotted aim guide with its bounces and a ring where the shot will stop. */
  drawGuide(field: Field, aim: number, color: number): void {
    const g = this.guide;
    g.clear();
    const tint = TINTS[color];
    const { dots, x, y, end } = field.trace(aim);
    for (const [dx, dy, dist] of dots) {
      const a = Math.max(0.25, 1 - dist / 2600);
      g.fillStyle(0x0b0920, 0.55 * a).fillCircle(dx, dy, 7.5);
      g.fillStyle(tint, a).fillCircle(dx, dy, 5);
      g.fillStyle(0xffffff, 0.7 * a).fillCircle(dx - 1.5, dy - 1.5, 1.6);
    }
    if (end) {
      g.lineStyle(5, 0x0b0920, 0.45).strokeCircle(x, y, R - 6);
      g.lineStyle(3, tint, 0.9).strokeCircle(x, y, R - 6);
    }
  }
}

/**
 * Landscape only: the booth round the framed board, painted once on a screen-sized canvas (frame.ts
 * `backdrop`). A deep violet night like the launcher deck's glass, a warm glow behind the board and
 * soft glossy bubbles drifting in the side panels, clear of the board itself.
 */
export function paintBooth(c: CanvasRenderingContext2D, w: number, h: number, field: { x: number; y: number; w: number; h: number }): void {
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#221a4a'); bg.addColorStop(0.6, '#171034'); bg.addColorStop(1, '#0d0920');
  c.fillStyle = bg; c.fillRect(0, 0, w, h);
  const cx = field.x + field.w / 2;
  const glow = c.createRadialGradient(cx, h * 0.55, field.w * 0.3, cx, h * 0.55, w * 0.55);
  glow.addColorStop(0, 'rgba(255,170,90,0.16)'); glow.addColorStop(1, 'rgba(255,170,90,0)');
  c.fillStyle = glow; c.fillRect(0, 0, w, h);
  let s = 7;
  const rnd = (): number => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
  for (let k = 0; k < 46; k++) {
    const r = 10 + rnd() * 34;
    const left = k % 2 === 0;
    const x = left ? r + rnd() * (field.x - 2 * r - 24) : field.x + field.w + 24 + r + rnd() * (w - field.x - field.w - 2 * r - 24);
    const y = r + rnd() * (h - 2 * r);
    const col = TINTS[k % TINTS.length];
    const a = 0.08 + rnd() * 0.18;
    const rgb = `${(col >> 16) & 255},${(col >> 8) & 255},${col & 255}`;
    const body = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    body.addColorStop(0, `rgba(255,255,255,${a * 1.2})`);
    body.addColorStop(0.45, `rgba(${rgb},${a})`);
    body.addColorStop(1, `rgba(${rgb},${a * 0.35})`);
    c.fillStyle = body;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.lineWidth = Math.max(1.2, r * 0.1); c.strokeStyle = `rgba(255,255,255,${a * 0.9})`; c.lineCap = 'round';
    c.beginPath(); c.arc(x, y, r * 0.66, Math.PI * 1.08, Math.PI * 1.42); c.stroke();
  }
  // a soft shadow round the board's wooden frame
  c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 28;
  c.fillStyle = '#141026';
  c.fillRect(field.x + 8, field.y + 64, field.w - 16, field.h - 80);
  c.shadowBlur = 0;
}
