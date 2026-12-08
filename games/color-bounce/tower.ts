import Phaser from 'phaser';
import { rng } from '@core';
import { PALETTE } from './symbols';

// The tower of bars, shared by the Play scene and the menu's attract mode (demo.ts): how bars are
// generated, which colour lies under a point, and how bars, the ball and the night sky are drawn.
// The rules live here once, so the demo climbs exactly the tower a round builds.

export const GAP = 235;            // vertical distance between bars
export const BAR_H = 34;
export const BALL_R = 26;
export const SEG_W = 112;          // segment width of a moving strip
export const START_Y = 1060;
export const LAND_GRACE = BALL_R * 0.7;   // px either side of the ball centre that still count on landing
export const ARC = 165;            // height of the ball's hop

export type Kind = 'pad' | 'solid' | 'split' | 'strip' | 'fade';

export interface Bar {
  idx: number;
  kind: Kind;
  x: number;                // centre
  y: number;                // top surface
  w: number;
  cols: number[];
  lx: number;               // where the ball lands on it (world x)
  phase: number;            // strip offset
  speed: number;            // strip px/s
  split: number;            // split boundary offset from the centre
  amp: number;              // split boundary swing
  cap: number;              // fade: cap width now
  capRate: number;          // fade: px per second while the ball flies to this bar
  g: Phaser.GameObjects.Graphics;
  syms: Phaser.GameObjects.Image[];
  done: boolean;
}

/** Colours in the cycle once the ball stands on floor `idx`. */
export const coloursFor = (idx: number): number => (idx >= 45 ? 5 : idx >= 18 ? 4 : 3);
/** Seconds of the hop that leaves floor `cur`. */
/** The sky's top and bottom colours at a scroll: it darkens and shifts hue as the tower grows. */
export function skyColours(scroll: number): [number, number] {
  const hue = (0.72 + -scroll / 40000) % 1;
  return [Phaser.Display.Color.HSVToRGB(hue, 0.55, 0.16).color, Phaser.Display.Color.HSVToRGB((hue + 0.08) % 1, 0.5, 0.3).color];
}

export const flightFor = (cur: number): number => Math.max(0.58, 0.95 - cur * 0.0085);

/**
 * The bars of one tower. `depth` is the bars' depth (their symbols one above); `oy` shifts the
 * drawing up by that many px (the menu cannot scroll its camera, so the demo scrolls the tower).
 */
export class Tower {
  bars: Bar[] = [];
  /** The bar the ball is leaving / standing on (the next one carries the landing marker). */
  cur = 0;
  clock = 0;
  oy = 0;

  constructor(private scene: Phaser.Scene, private depth = 10) {}

  addBar(force?: Kind, fadeIn = true): Bar {
    const idx = this.bars.length;
    const prev = this.bars[idx - 1];
    const y = START_Y - idx * GAP;
    const w = force === 'pad' ? 220 : Math.max(210, 330 - idx * 2.2);
    let x = 360;
    if (prev) {
      for (let tries = 0; tries < 20; tries++) {
        x = rng.int(Math.ceil(w / 2) + 20, Math.floor(720 - w / 2 - 20));
        if (Math.abs(x - prev.x) > 110) break;
      }
    }
    const k = coloursFor(idx);
    const pool = rng.shuffle([...Array(k).keys()]);
    let kind: Kind = force ?? 'solid';
    if (!force && idx > 2) {
      const kinds: Kind[] = ['solid'];
      if (idx >= 7) kinds.push('split', 'split');
      if (idx >= 13) kinds.push('strip', 'strip');
      if (idx >= 22) kinds.push('fade', 'fade');
      if (idx >= 32) kinds.push('strip', 'split');
      kind = idx >= 7 && prev.kind === 'solid' && rng.chance(0.5) ? rng.pick(kinds.filter((q) => q !== 'solid')) : rng.pick(kinds);
    }
    const g = this.scene.add.graphics().setDepth(this.depth);
    const bar: Bar = {
      idx, kind, x, y, w, cols: [], lx: x, phase: rng.int(0, 999), speed: 0, split: 0, amp: 0, cap: 0, capRate: 0,
      g, syms: [], done: false,
    };
    switch (kind) {
      case 'pad': bar.cols = [-1]; break;
      case 'solid': bar.cols = [pool[0]]; bar.lx = x + rng.int(-50, 50); break;
      case 'split': {
        bar.cols = [pool[0], pool[1]];
        bar.split = rng.int(-30, 30);
        bar.amp = idx >= 30 && rng.chance(0.6) ? rng.int(40, 70) : 0;
        bar.lx = x + bar.split + (rng.chance(0.5) ? -1 : 1) * rng.int(28, 60);
        break;
      }
      case 'strip': {
        bar.cols = pool.slice(0, Math.min(k, 4));
        bar.speed = (rng.chance(0.5) ? 1 : -1) * Math.min(260, 110 + idx * 3);
        bar.lx = x + rng.int(-40, 40);
        break;
      }
      case 'fade': {
        bar.cols = [pool[0], pool[1]];
        bar.cap = w;
        bar.lx = x;
        break;
      }
    }
    const nSyms = kind === 'strip' ? Math.ceil(w / SEG_W) + 2 : kind === 'pad' ? 0 : 3;
    for (let i = 0; i < nSyms; i++) bar.syms.push(this.scene.add.image(x, y + BAR_H / 2, 'sym-0').setScale(0.42).setDepth(this.depth + 1));
    if (fadeIn) {
      g.setAlpha(0);
      this.scene.tweens.add({ targets: g, alpha: 1, duration: 300 });
    }
    this.bars.push(bar);
    this.drawBar(bar);
    return bar;
  }

  splitAt(b: Bar, clock = this.clock): number {
    return b.split + b.amp * Math.sin(clock * 2.2 + b.idx);
  }

  /**
   * Colour index at world x on this bar (-1 = pad, -2 = nothing). `ahead` seconds from now looks
   * into the future (strips slide on, a swinging split swings on, a fading cap goes on shrinking).
   */
  colourAt(b: Bar, x: number, ahead = 0): number {
    const dx = x - b.x;
    if (Math.abs(dx) > b.w / 2 + BALL_R * 0.6) return -2;
    switch (b.kind) {
      case 'pad': return -1;
      case 'solid': return b.cols[0];
      case 'split': return dx < this.splitAt(b, this.clock + ahead) ? b.cols[0] : b.cols[1];
      case 'strip': {
        const n = b.cols.length;
        const i = Math.floor((dx + b.w / 2 + b.phase + b.speed * ahead) / SEG_W);
        return b.cols[((i % n) + n) % n];
      }
      case 'fade': return Math.abs(dx) < Math.max(0, b.cap - b.capRate * ahead) / 2 ? b.cols[0] : b.cols[1];
    }
    return -2;
  }

  /** The colour a landing at x counts as for a ball of `colour` (the forgiving footprint). */
  landColour(b: Bar, x: number, colour: number, ahead = 0): number {
    return [x, x - LAND_GRACE, x + LAND_GRACE].map((px) => this.colourAt(b, px, ahead)).includes(colour) ? colour : this.colourAt(b, x, ahead);
  }

  /** Slides strips, shrinks the fading cap the ball flies to and redraws the bars in view. */
  step(dt: number, flying: boolean, scrollY: number): void {
    this.clock += dt;
    for (const b of this.bars) {
      if (b.kind === 'strip' && !b.done) b.phase += b.speed * dt;
      if (b.kind === 'fade' && flying && b.idx === this.cur + 1) b.cap = Math.max(0, b.cap - b.capRate * dt);
      if (b.y > scrollY - 60 && b.y < scrollY + 1340) this.drawBar(b);
    }
  }

  /** Frees the bars that have dropped below the view. */
  recycle(scrollY: number): void {
    for (const b of this.bars) {
      if (!b.g.active || b.y < scrollY + 1400) continue;
      this.scene.tweens.killTweensOf([b.g, ...b.syms]);
      b.g.destroy();
      b.syms.forEach((s) => s.destroy());
    }
  }

  destroy(): void {
    for (const b of this.bars) {
      // a landing dip or a wrong-landing blink may still be running on it
      this.scene.tweens.killTweensOf([b, b.g, ...b.syms]);
      if (b.g.active) b.g.destroy();
      b.syms.forEach((s) => s.destroy());
    }
    this.bars = [];
  }

  drawBar(b: Bar): void {
    const g = b.g;
    if (!g.active) return;      // recycled below the view (its landing tween may still be running)
    g.clear();
    const x0 = b.x - b.w / 2, y = b.y - this.oy, w = b.w;
    g.fillStyle(0x000000, 0.45).fillRoundedRect(x0 + 4, y + 8, w, BAR_H, 10);
    const syms = b.syms;
    const place = (i: number, sx: number, col: number, on = true) => {
      const s = syms[i];
      if (!s) return;
      s.setVisible(on && col >= 0);
      if (col >= 0) s.setTexture(`sym-${col}`).setPosition(sx, y + BAR_H / 2).setAlpha(b.done ? 0.5 : 1);
    };
    switch (b.kind) {
      case 'pad':
        g.fillStyle(0xd8d4f0, 1).fillRoundedRect(x0, y, w, BAR_H, 10);
        break;
      case 'solid':
        g.fillStyle(PALETTE[b.cols[0]], 1).fillRoundedRect(x0, y, w, BAR_H, 10);
        [-0.32, 0, 0.32].forEach((f, i) => place(i, b.x + f * w, b.cols[0]));
        break;
      case 'split': {
        const s = b.x + this.splitAt(b);
        g.fillStyle(PALETTE[b.cols[0]], 1).fillRoundedRect(x0, y, s - x0, BAR_H, { tl: 10, bl: 10, tr: 0, br: 0 });
        g.fillStyle(PALETTE[b.cols[1]], 1).fillRoundedRect(s, y, x0 + w - s, BAR_H, { tl: 0, bl: 0, tr: 10, br: 10 });
        g.fillStyle(0x000000, 0.7).fillRect(s - 2, y, 4, BAR_H);
        place(0, (x0 + s) / 2, b.cols[0], s - x0 > 44);
        place(1, (s + x0 + w) / 2, b.cols[1], x0 + w - s > 44);
        place(2, 0, -1, false);
        break;
      }
      case 'strip': {
        const n = b.cols.length;
        const off = ((b.phase % SEG_W) + SEG_W) % SEG_W;
        const first = Math.floor(b.phase / SEG_W);
        let si = 0;
        for (let sx = x0 - off, i = first; sx < x0 + w; sx += SEG_W, i++) {
          const a = Math.max(x0, sx), e = Math.min(x0 + w, sx + SEG_W);
          const col = b.cols[((i % n) + n) % n];
          g.fillStyle(PALETTE[col], 1).fillRect(a, y, e - a, BAR_H);
          g.fillStyle(0x000000, 0.6).fillRect(e - 2, y, 2, BAR_H);
          const cx = sx + SEG_W / 2;
          place(si++, cx, col, cx > x0 + 16 && cx < x0 + w - 16);
        }
        for (; si < syms.length; si++) syms[si].setVisible(false);
        g.lineStyle(3, 0xffffff, 0.6).strokeRoundedRect(x0, y, w, BAR_H, 6);
        break;
      }
      case 'fade': {
        g.fillStyle(PALETTE[b.cols[1]], 1).fillRoundedRect(x0, y, w, BAR_H, 10);
        if (b.cap > 2) {
          g.fillStyle(0x000000, 0.6).fillRect(b.x - b.cap / 2 - 3, y - 4, b.cap + 6, BAR_H + 8);
          g.fillStyle(PALETTE[b.cols[0]], 1).fillRect(b.x - b.cap / 2, y - 4, b.cap, BAR_H + 8);
        }
        place(0, b.x, b.cap > 50 ? b.cols[0] : b.cols[1]);
        place(1, x0 + 26, b.cols[1], b.cap < w - 70);
        place(2, x0 + w - 26, b.cols[1], b.cap < w - 70);
        break;
      }
    }
    g.fillStyle(0xffffff, 0.25).fillRect(x0 + 10, y + 4, w - 20, 4);
    // landing marker for the bar the ball is heading to
    if (!b.done && b.idx === this.cur + 1 && b.kind !== 'pad') {
      const bob = Math.sin(this.clock * 8) * 4;
      g.fillStyle(0xffffff, 0.95).fillTriangle(b.lx - 12, y - 30 + bob, b.lx + 12, y - 30 + bob, b.lx, y - 12 + bob);
      g.lineStyle(3, 0x000000, 0.8).strokeTriangle(b.lx - 12, y - 30 + bob, b.lx + 12, y - 30 + bob, b.lx, y - 12 + bob);
    }
  }
}

/** The ball: its colour, a white rim and a highlight (the symbol is an image on top). */
export function drawBall(g: Phaser.GameObjects.Graphics, sym: Phaser.GameObjects.Image, colour: number): void {
  g.clear();
  g.fillStyle(PALETTE[colour], 1).fillCircle(0, 0, BALL_R);
  g.lineStyle(5, 0xffffff, 0.95).strokeCircle(0, 0, BALL_R);
  g.fillStyle(0xffffff, 0.35).fillCircle(-9, -10, 8);
  sym.setTexture(`sym-${colour}`);
}

/** The night sky: a gradient whose hue drifts as the tower grows, and a slow starfield. */
export class Sky {
  private bg: Phaser.GameObjects.Graphics;
  private stars: Phaser.GameObjects.TileSprite;

  constructor(scene: Phaser.Scene, depth = -20) {
    if (!scene.textures.exists('cb-stars')) {
      const g = scene.make.graphics({ x: 0, y: 0 }, false);
      for (let i = 0; i < 70; i++) {
        g.fillStyle(0xffffff, rng.int(10, 40) / 100);
        const s = rng.chance(0.2) ? 4 : 2;
        g.fillRect(rng.int(0, 254), rng.int(0, 254), s, s);
      }
      g.generateTexture('cb-stars', 256, 256);
      g.destroy();
    }
    // fixed to the field's view (the framed field in landscape: frame.ts)
    this.bg = scene.add.graphics().setScrollFactor(0).setDepth(depth).setData('field', true);
    this.stars = scene.add.tileSprite(0, 0, 720, 1280, 'cb-stars').setOrigin(0).setScrollFactor(0).setDepth(depth + 1).setData('field', true);
  }

  draw(scroll: number): void {
    this.stars.tilePositionY = scroll * 0.3;
    const [top, bot] = skyColours(scroll);
    this.bg.clear();
    this.bg.fillGradientStyle(top, top, bot, bot, 1).fillRect(0, 0, 720, 1280);
  }
}
