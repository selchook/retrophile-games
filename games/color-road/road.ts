import Phaser from 'phaser';
import { rng } from '@core';
import { PALETTE } from './symbols';

// The road, shared by the Play scene and the menu's attract mode (demo.ts): the pseudo-3D
// projection, how rows of blocks and colour gates are generated and roll towards the ball, the
// level's speed, and how the sky, the road, the blocks, the gates and the ball are drawn. The rules
// live here once, so the demo rolls down the road a round builds.

// ---- pseudo-3D projection: world x in px at depth z = 1 (the ball), z grows into the screen ----
export const CX = 360;
export const HORIZON = 420;
export const GROUND = 1100;                 // screen y of the road at the ball (z = 1)
const CAM_H = GROUND - HORIZON;
export const LW = 290;                      // half the lane width at z = 1
export const ZMAX = 9;
export const BLOCK_H = 92;
const BLOCK_D = 0.16;
const GATE_H = 430;
export const BALL_R = 44;
export const ROWS_PER_LEVEL = 12;
export const GEM = 99;
export const EMPTY = -1;

export const sx = (x: number, z: number) => CX + x / z;
export const sy = (z: number, h = 0) => HORIZON + (CAM_H - h) / z;

export interface Row {
  z: number;
  n: number;
  cells: number[];                   // palette index, EMPTY or GEM
  imgs: (Phaser.GameObjects.Image | null)[];
  done: boolean;
}
export interface Gate {
  z: number;
  cols: number[];                    // one colour, or [left, right] for a split gate
  imgs: Phaser.GameObjects.Image[];
  done: boolean;
}

export function shade(c: number, k: number): number {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(k >= 0 ? v + (255 - v) * k : v * (1 + k))));
  return (f(r) << 16) | (f(g) << 8) | f(b);
}

/** The lane a ball at bx rolls through on a row of n cells. */
export const laneOf = (bx: number, n: number): number => Phaser.Math.Clamp(Math.floor(((bx + LW) / (2 * LW)) * n), 0, n - 1);

/** The gem's texture (cr-gem). */
export function makeGem(scene: Phaser.Scene): void {
  if (scene.textures.exists('cr-gem')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  const pts = [[32, 4], [58, 24], [32, 60], [6, 24]].map(([x, y]) => new Phaser.Math.Vector2(x, y));
  g.fillStyle(0xffffff, 1).fillPoints(pts, true);
  g.fillStyle(0xbdf4ff, 1).fillTriangle(6, 24, 58, 24, 32, 60);
  g.lineStyle(4, 0x000000, 0.7).strokePoints(pts, true).lineBetween(6, 24, 58, 24);
  g.generateTexture('cr-gem', 64, 64);
  g.destroy();
}

/**
 * One run's road. `depth` shifts every layer (the menu's demo draws it under the menu, -130).
 * The Play scene's depths: sky -20, road -10, blocks 5 (symbols 6), gates 8 (symbols 9), blocks
 * passing the ball 30 (symbols 31).
 */
export class Road {
  rows: Row[] = [];
  gates: Gate[] = [];
  genCols: number[] = [];    // colours the next rows are built for
  genZ = 4.5;                // z of the last generated thing
  rowsSinceGate = 0;
  nextGateIn = 6;
  speed = 3.2;
  dist = 0;
  level = 1;
  passedRows = 0;
  roll = 0;
  readonly sky: Phaser.GameObjects.Graphics;
  private road: Phaser.GameObjects.Graphics;
  private back: Phaser.GameObjects.Graphics;
  private gateG: Phaser.GameObjects.Graphics;
  private front: Phaser.GameObjects.Graphics;

  constructor(private scene: Phaser.Scene, private dep = 0) {
    makeGem(scene);
    this.nextGateIn = rng.int(5, 7);
    this.sky = scene.add.graphics().setDepth(-20 + dep);
    this.drawSky();
    this.road = scene.add.graphics().setDepth(-10 + dep);
    this.back = scene.add.graphics().setDepth(5 + dep);
    this.gateG = scene.add.graphics().setDepth(8 + dep);
    this.front = scene.add.graphics().setDepth(30 + dep);
  }

  // ---------- generation ----------
  fill(): void {
    while (this.genZ < ZMAX + 1) this.generate();
  }

  private generate(): void {
    const L = this.levelAt();
    const spacing = Math.min(3.7, 2.5 + (this.speed - 3.2) * 0.3);
    if (this.rowsSinceGate >= this.nextGateIn) {
      // colour gate halfway to the next row
      const z = this.genZ + spacing * 0.55;
      const ncol = this.colourCount(L);
      const options = [...Array(ncol).keys()].filter((c) => !this.genCols.includes(c));
      const a = rng.pick(options.length ? options : [...Array(ncol).keys()]);
      let cols = [a];
      if (L >= 4 && rng.chance(0.4)) {
        const others = [...Array(ncol).keys()].filter((c) => c !== a);
        cols = rng.shuffle([a, rng.pick(others)]);
      }
      const imgs: Phaser.GameObjects.Image[] = [];
      for (let i = 0; i < (cols.length === 1 ? 3 : 4); i++) imgs.push(this.scene.add.image(0, 0, `sym-${cols[cols.length === 1 ? 0 : Math.floor(i / 2)]}`).setDepth(9 + this.dep));
      this.gates.push({ z, cols, imgs, done: false });
      this.genCols = cols;
      this.genZ = z + spacing * 0.45 - spacing;
      this.rowsSinceGate = 0;
      this.nextGateIn = rng.int(Math.max(3, 6 - Math.floor(L / 3)), 8);
      return;
    }
    const z = this.genZ + spacing * (this.rows.length ? 1 : 0);
    const n = L >= 6 ? 5 : L >= 3 ? 4 : 3;
    const ncol = this.colourCount(L);
    const emptyP = Math.max(0.08, 0.5 - 0.07 * L);
    const cells = new Array(n).fill(EMPTY);
    // every colour the ball can have here gets at least one block
    const slots = rng.shuffle([...Array(n).keys()]);
    this.genCols.forEach((c, i) => { cells[slots[i]] = c; });
    for (const s of slots.slice(this.genCols.length)) {
      if (rng.chance(emptyP)) cells[s] = rng.chance(0.25) ? GEM : EMPTY;
      else if (rng.chance(L <= 2 ? 0.25 : 0.12)) cells[s] = rng.pick(this.genCols);
      else {
        const others = [...Array(ncol).keys()].filter((c) => !this.genCols.includes(c));
        cells[s] = others.length ? rng.pick(others) : EMPTY;
      }
    }
    const d = this.dep;
    const imgs = cells.map((c) => (c >= 0 && c !== GEM ? this.scene.add.image(0, 0, `sym-${c}`).setDepth(6 + d) : c === GEM ? this.scene.add.image(0, 0, 'cr-gem').setDepth(6 + d) : null));
    this.rows.push({ z, n, cells, imgs, done: false });
    this.genZ = z;
    this.rowsSinceGate++;
  }

  levelAt(): number {
    // generation runs ahead of the ball: use the level the ball will have when it gets there
    return this.level + (this.passedRows % ROWS_PER_LEVEL > ROWS_PER_LEVEL - 4 ? 1 : 0);
  }

  colourCount(L: number): number {
    return L >= 7 ? 5 : L >= 4 ? 4 : 3;
  }

  /** The next level: the road speeds up. */
  levelUp(): void {
    this.level++;
    this.speed = Math.min(7.2, 3.2 + 0.4 * (this.level - 1));
  }

  /**
   * Rolls the road `dt` seconds towards the ball: rows and gates that reach the ball (z = 1) are
   * handed to `onRow` / `onGate` (onRow returns false when the run ends there), and those behind it
   * are freed.
   */
  advance(dt: number, onRow: (r: Row) => boolean, onGate: (g: Gate) => void): void {
    const dz = this.speed * dt;
    this.dist += dz;
    this.genZ -= dz;
    for (const r of this.rows) {
      const was = r.z;
      r.z -= dz;
      if (!r.done && was > 1 && r.z <= 1 && !onRow(r)) break;
    }
    for (const g of this.gates) {
      const was = g.z;
      g.z -= dz;
      if (!g.done && was > 1 && g.z <= 1) onGate(g);
    }
    this.rows = this.rows.filter((r) => {
      if (r.z > 0.62) return true;
      r.imgs.forEach((i) => i?.destroy());
      return false;
    });
    this.gates = this.gates.filter((g) => {
      if (g.z > 0.75) return true;
      g.imgs.forEach((i) => i.destroy());
      return false;
    });
    this.fill();
    this.roll += dt * this.speed * 2.2;
  }

  /** Clears a smashed block or a taken gem from its lane. */
  take(r: Row, slot: number): void {
    r.cells[slot] = EMPTY;
    r.imgs[slot]?.destroy(); r.imgs[slot] = null;
  }

  destroy(): void {
    for (const r of this.rows) r.imgs.forEach((i) => i?.destroy());
    for (const g of this.gates) g.imgs.forEach((i) => i.destroy());
    this.rows = []; this.gates = [];
    for (const g of [this.sky, this.road, this.back, this.gateG, this.front]) g.destroy();
  }

  // ---------- drawing ----------
  private drawSky(): void {
    const g = this.sky;
    g.fillGradientStyle(0x120c2a, 0x120c2a, 0x3a1550, 0x3a1550, 1).fillRect(0, 0, 720, HORIZON + 2);
    // synthwave sun with cut stripes
    for (let i = 0; i < 18; i++) {
      const y = HORIZON - 10 - i * 9;
      const w = Math.sqrt(Math.max(0, 150 * 150 - (i * 9 - 10) ** 2));
      if (i < 6 && i % 2) continue;
      const col = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(0xff4fa3), Phaser.Display.Color.ValueToColor(0xffd83a), 17, i);
      g.fillStyle(Phaser.Display.Color.GetColor(col.r, col.g, col.b), 0.9).fillRect(CX - w, y - 9, w * 2, 9);
    }
    for (let i = 0; i < 50; i++) {
      g.fillStyle(0xffffff, Phaser.Math.FloatBetween(0.15, 0.6)).fillRect(rng.int(0, 718), rng.int(0, HORIZON - 170), 2, 2);
    }
    // ground beyond the road
    g.fillGradientStyle(0x1a0f33, 0x1a0f33, 0x0b0818, 0x0b0818, 1).fillRect(0, HORIZON, 720, 1280 - HORIZON);
  }

  drawRoad(): void {
    const g = this.road;
    g.clear();
    const zf = ZMAX + 2, zn = 0.5;
    const quad = (xa: number, xb: number, za: number, zb: number) => [
      new Phaser.Math.Vector2(sx(xa, za), sy(za)), new Phaser.Math.Vector2(sx(xb, za), sy(za)),
      new Phaser.Math.Vector2(sx(xb, zb), sy(zb)), new Phaser.Math.Vector2(sx(xa, zb), sy(zb)),
    ];
    g.fillStyle(0x221a3d, 1).fillPoints(quad(-LW, LW, zf, zn), true);
    // cross stripes that scroll with the distance travelled
    const off = this.dist % 1;
    for (let z = Math.ceil(zn) - off; z < zf; z += 1) {
      if (z < zn) continue;
      const a = Phaser.Math.Clamp(1.4 - z / ZMAX, 0, 1);
      g.fillStyle(0x3b2f66, a).fillPoints(quad(-LW, LW, z + 0.08, z), true);
    }
    // kerbs
    for (let k = Math.floor(this.dist); k < this.dist + zf + 1; k++) {
      const za = k - this.dist, zb = za + 0.5;
      if (zb < zn || za > zf) continue;
      const a = Math.max(zn, za), b = Math.min(zf, zb);
      const col = k % 2 ? 0xff4fa3 : 0x45dcf2;
      g.fillStyle(col, 0.9).fillPoints(quad(-LW - 26, -LW, b, a), true).fillPoints(quad(LW, LW + 26, b, a), true);
    }
    // lane dividers for the current row width
    const n = this.rows.find((r) => !r.done)?.n ?? 3;
    for (let i = 1; i < n; i++) {
      const x = -LW + (i * 2 * LW) / n;
      g.lineStyle(3, 0xffffff, 0.08).lineBetween(sx(x, zf), sy(zf), sx(x, zn), sy(zn));
    }
    // horizon glow
    g.fillStyle(0xff4fa3, 0.25).fillRect(0, HORIZON - 2, 720, 4);
  }

  drawThings(): void {
    this.back.clear(); this.front.clear(); this.gateG.clear();
    const d = this.dep;
    const all = [...this.rows].sort((a, b) => b.z - a.z);
    for (const r of all) {
      const g = r.z < 1 ? this.front : this.back;
      const fade = Phaser.Math.Clamp((ZMAX + 0.5 - r.z) / 1.5, 0, 1);
      for (let i = 0; i < r.n; i++) {
        const c = r.cells[i];
        const img = r.imgs[i];
        const xa = -LW + (i * 2 * LW) / r.n + 8, xb = -LW + ((i + 1) * 2 * LW) / r.n - 8;
        if (c === EMPTY) continue;
        if (c === GEM) {
          const z = r.z, s = 1 / z;
          const bob = Math.sin(this.scene.time.now / 180 + i) * 10;
          img?.setPosition(sx((xa + xb) / 2, z), sy(z, 70 + bob)).setScale(0.9 * s).setAlpha(fade).setDepth((r.z < 1 ? 31 : 6) + d);
          g.fillStyle(0x000000, 0.3 * fade).fillEllipse(sx((xa + xb) / 2, z), sy(z), 60 * s, 14 * s);
          continue;
        }
        const z0 = r.z, z1 = r.z + BLOCK_D;
        const col = PALETTE[c];
        // top face
        g.fillStyle(shade(col, 0.35), fade).fillPoints([
          new Phaser.Math.Vector2(sx(xa, z0), sy(z0, BLOCK_H)), new Phaser.Math.Vector2(sx(xb, z0), sy(z0, BLOCK_H)),
          new Phaser.Math.Vector2(sx(xb, z1), sy(z1, BLOCK_H)), new Phaser.Math.Vector2(sx(xa, z1), sy(z1, BLOCK_H)),
        ], true);
        // side faces toward the centre
        if (xb < 0) g.fillStyle(shade(col, -0.35), fade).fillPoints([
          new Phaser.Math.Vector2(sx(xb, z0), sy(z0)), new Phaser.Math.Vector2(sx(xb, z1), sy(z1)),
          new Phaser.Math.Vector2(sx(xb, z1), sy(z1, BLOCK_H)), new Phaser.Math.Vector2(sx(xb, z0), sy(z0, BLOCK_H)),
        ], true);
        if (xa > 0) g.fillStyle(shade(col, -0.35), fade).fillPoints([
          new Phaser.Math.Vector2(sx(xa, z0), sy(z0)), new Phaser.Math.Vector2(sx(xa, z1), sy(z1)),
          new Phaser.Math.Vector2(sx(xa, z1), sy(z1, BLOCK_H)), new Phaser.Math.Vector2(sx(xa, z0), sy(z0, BLOCK_H)),
        ], true);
        // front face
        const fx = sx(xa, z0), fy = sy(z0, BLOCK_H), fw = sx(xb, z0) - fx, fh = sy(z0) - fy;
        g.fillStyle(col, fade).fillRect(fx, fy, fw, fh);
        g.lineStyle(Math.max(1, 3 / z0), 0x000000, 0.5 * fade).strokeRect(fx, fy, fw, fh);
        g.fillStyle(0xffffff, 0.25 * fade).fillRect(fx + 4 / z0, fy + 4 / z0, fw - 8 / z0, 5 / z0);
        img?.setPosition(fx + fw / 2, fy + fh / 2).setScale(Math.min(0.9, 0.85 / z0)).setAlpha(fade).setDepth((r.z < 1 ? 31 : 6) + d);
      }
    }
    for (const gt of this.gates) {
      const z = gt.z;
      if (z < 0.75) continue;
      const fade = Phaser.Math.Clamp((ZMAX + 0.5 - z) / 1.5, 0, 1) * Phaser.Math.Clamp((z - 0.75) / 0.4, 0, 1);
      const g = this.gateG;
      const top = sy(z, GATE_H), ground = sy(z);
      const xl = sx(-LW - 26, z), xr = sx(LW + 26, z), pw = 22 / z;
      const halves = gt.cols.length === 2 ? [[-LW, 0, gt.cols[0]], [0, LW, gt.cols[1]]] : [[-LW, LW, gt.cols[0]]];
      for (const [a, b, c] of halves) {
        g.fillStyle(PALETTE[c], 0.22 * fade).fillRect(sx(a, z), top, sx(b, z) - sx(a, z), ground - top);
        g.fillStyle(PALETTE[c], fade).fillRect(sx(a, z), top, sx(b, z) - sx(a, z), 46 / z);
      }
      if (gt.cols.length === 2) g.fillStyle(0xffffff, fade).fillRect(CX - pw / 2, top, pw, ground - top);
      g.fillStyle(0xffffff, fade).fillRect(xl - pw, top, pw, ground - top).fillRect(xr, top, pw, ground - top);
      g.lineStyle(Math.max(1, 4 / z), 0x000000, 0.6 * fade).strokeRect(xl, top, xr - xl, 46 / z);
      // symbols on the beam
      gt.imgs.forEach((img, i) => {
        const k = gt.imgs.length;
        const x = -LW + ((i + 0.5) * 2 * LW) / k;
        img.setPosition(sx(x, z), top + 23 / z).setScale(Math.min(1, 0.55 / z)).setAlpha(fade);
      });
    }
  }
}

/** The ball in its colour with rolling bands, a white rim and a highlight. */
export function drawBall(g: Phaser.GameObjects.Graphics, colour: number, roll: number): void {
  g.clear();
  const col = PALETTE[colour];
  g.fillStyle(col, 1).fillCircle(0, 0, BALL_R);
  // rolling bands
  for (let i = 0; i < 2; i++) {
    const p = ((roll + i * 0.5) % 1) * 2 - 1;      // -1 .. 1 top to bottom
    const yy = p * BALL_R;
    const w = Math.sqrt(Math.max(0, BALL_R * BALL_R - yy * yy));
    g.fillStyle(shade(col, -0.25), 0.8).fillEllipse(0, yy, w * 2, 10 * (1 - Math.abs(p)) + 2);
  }
  g.lineStyle(5, 0xffffff, 0.95).strokeCircle(0, 0, BALL_R);
  g.fillStyle(0xffffff, 0.35).fillCircle(-14, -16, 10);
}
