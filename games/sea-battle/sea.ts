// The seas as the player sees them: the chart-room backdrop, the two 10 x 10 seas, the warships,
// the splashes, hit pegs and fires, the shells and the enemy fleet list. The Play scene and the
// menu's live backdrop (main.ts) draw through the same class, so the menu shows a real battle;
// sounds, shake and score stay in the scene. A quiet view (the menu) skips the particle fires.
//
// Two layouts (game.json "adaptive"): portrait 720 x 1280 keeps the big sea on top and the small
// sea with the fleet list under it, the placement buttons below the big sea; landscape 1280 x 720
// has the big sea on the left and a side column with the turn chip, the chips, the placement
// buttons, then the small sea beside the enemy fleet list.
import Phaser from 'phaser';
import { isLandscape, txt, t, rng, HUD_ROW2_Y } from '@core';
import { N, FLEET, cellsOf } from './fleet';

export interface Grid { x: number; y: number; cell: number }
export const ROWS = 'ABCDEFGHIJ';

export interface Layout {
  land: boolean;
  W: number;
  H: number;
  /** The placement sea, then the target sea. */
  big: Grid;
  /** Your own fleet during the battle. */
  small: Grid;
  /** Centre x of the column with the chips, buttons and fleet list (portrait: the screen's). */
  col: number;
  statusY: number;
  chipsY: number;
  /** The placement buttons: centre y, width, gap. */
  btnY: number;
  btnW: number;
  btnGap: number;
  hintY: number;
  hintW: number;
  /** The enemy fleet list: left x, title y, ship square, row step, name size. */
  listX: number;
  listY: number;
  listCell: number;
  listStep: number;
  listSize: number;
  /** Online: the shot clock. */
  clockY: number;
  /** Where the rival's shells come from. */
  inX: number;
  inY: number;
}

export function layout(): Layout {
  if (isLandscape()) {
    const big = { x: 92, y: 130, cell: 56 }, small = { x: 702, y: 330, cell: 25 };
    return {
      land: true, W: 1280, H: 720, big, small, col: 972,
      statusY: 160, chipsY: 230, btnY: 322, btnW: 170, btnGap: 14, hintY: 430, hintW: 520,
      listX: 978, listY: small.y - 26, listCell: 26, listStep: 44, listSize: 18,
      clockY: 628, inX: small.x + small.cell * 5, inY: 40,
    };
  }
  const big = { x: 100, y: 250, cell: 58 }, small = { x: 52, y: 950, cell: 26 };
  return {
    land: false, W: 720, H: 1280, big, small, col: 360,
    statusY: 178, chipsY: HUD_ROW2_Y, btnY: big.y + big.cell * N + 100, btnW: 210, btnGap: 15, hintY: big.y + big.cell * N + 210, hintW: 660,
    listX: 360, listY: small.y - 26, listCell: 36, listStep: 48, listSize: 20,
    clockY: HUD_ROW2_Y, inX: 360, inY: 60,
  };
}

const css = (n: number, a = 1): string => `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;

/**
 * A grey warship seen from above, `len` squares long, filling w x h (64 px a square at full
 * size): a pointed hull with a deck stripe, a bridge and gun turrets; the carrier (5) a flat deck
 * with a dashed runway and an island.
 */
export function paintShip(c: CanvasRenderingContext2D, len: number, w = len * 64, h = 64): void {
  c.save();
  c.scale(w / (len * 64), h / 64);
  const W = len * 64;
  const hull = (): void => {
    c.beginPath();
    c.moveTo(10, 14); c.lineTo(W - 30, 12);
    c.quadraticCurveTo(W - 4, 22, W - 2, 32);
    c.quadraticCurveTo(W - 4, 42, W - 30, 52);
    c.lineTo(10, 50); c.quadraticCurveTo(2, 32, 10, 14);
    c.closePath();
  };
  c.fillStyle = 'rgba(0,0,0,0.35)'; c.save(); c.translate(3, 4); hull(); c.fill(); c.restore();
  const gr = c.createLinearGradient(0, 12, 0, 52);
  gr.addColorStop(0, '#c4ccd8'); gr.addColorStop(0.5, '#8d98a8'); gr.addColorStop(1, '#5a6474');
  c.fillStyle = gr; hull(); c.fill();
  c.strokeStyle = '#2c3440'; c.lineWidth = 3; hull(); c.stroke();
  c.fillStyle = '#6a7484'; c.fillRect(16, 26, W - 56, 12);
  if (len === 5) {
    c.fillStyle = '#4c5563'; c.fillRect(14, 18, W - 50, 28);
    c.strokeStyle = '#f3f2f2'; c.setLineDash([10, 8]); c.lineWidth = 2;
    c.beginPath(); c.moveTo(20, 32); c.lineTo(W - 44, 32); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#9aa4b4'; c.fillRect(W * 0.55, 12, 26, 10);
  } else {
    c.fillStyle = '#a8b2c0'; c.fillRect(W * 0.42, 20, 34, 24);
    c.fillStyle = '#3a4250'; c.fillRect(W * 0.42 + 6, 25, 22, 6);
    for (let k = 0; k < len - 1; k++) {
      const tx = 26 + k * ((W - 70) / Math.max(1, len - 1));
      if (Math.abs(tx - (W * 0.42 + 17)) < 30) continue;
      c.fillStyle = '#4a5260'; c.beginPath(); c.arc(tx, 32, 8, 0, Math.PI * 2); c.fill();
      c.fillRect(tx, 30, 16, 4);
    }
  }
  c.restore();
}

/** Ten-by-ten water: alternating squares with a soft swell, grid lines and a bright rim. */
export function paintWater(c: CanvasRenderingContext2D, x: number, y: number, cell: number, tint = 0x0d3a6e, seed = 1): void {
  const S = cell * N;
  c.save();
  c.shadowColor = 'rgba(0,0,0,0.55)'; c.shadowBlur = cell * 0.4; c.shadowOffsetY = cell * 0.08;
  c.fillStyle = css(tint);
  c.beginPath(); c.roundRect(x - 6, y - 6, S + 12, S + 12, 10); c.fill();
  c.restore();
  for (let r = 0; r < N; r++) for (let q = 0; q < N; q++) {
    c.fillStyle = (r + q) % 2 ? '#0f4a8a' : '#11528f';
    c.fillRect(x + q * cell, y + r * cell, cell, cell);
  }
  // a swell of light and dark bands across the water
  c.save();
  c.beginPath(); c.rect(x, y, S, S); c.clip();
  const rnd = mulberry(seed);
  for (let k = 0; k < 14; k++) {
    const wy = y + rnd() * S, wx = x + rnd() * S, len = cell * (1 + rnd() * 2);
    c.strokeStyle = `rgba(191,227,255,${0.05 + rnd() * 0.07})`; c.lineWidth = Math.max(1.5, cell * 0.05);
    c.beginPath();
    for (let a = 0; a <= len; a += 4) c.lineTo(wx + a, wy + Math.sin(a / (cell * 0.3)) * cell * 0.06);
    c.stroke();
  }
  const sh = c.createLinearGradient(0, y, 0, y + S);
  sh.addColorStop(0, 'rgba(120,190,255,0.10)'); sh.addColorStop(1, 'rgba(0,10,30,0.22)');
  c.fillStyle = sh; c.fillRect(x, y, S, S);
  c.restore();
  c.strokeStyle = 'rgba(95,168,255,0.35)'; c.lineWidth = 1;
  c.beginPath();
  for (let k = 0; k <= N; k++) {
    c.moveTo(x + k * cell + 0.5, y); c.lineTo(x + k * cell + 0.5, y + S);
    c.moveTo(x, y + k * cell + 0.5); c.lineTo(x + S, y + k * cell + 0.5);
  }
  c.stroke();
  c.strokeStyle = 'rgba(95,168,255,0.8)'; c.lineWidth = 3; c.strokeRect(x, y, S, S);
}

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t2 = a;
    t2 = Math.imul(t2 ^ (t2 >>> 15), t2 | 1);
    t2 ^= t2 + Math.imul(t2 ^ (t2 >>> 7), t2 | 61);
    return ((t2 ^ (t2 >>> 14)) >>> 0) / 4294967296;
  };
}

/** A compass rose (the chart's), drawn faintly. */
export function compass(c: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  c.save();
  c.translate(x, y);
  c.strokeStyle = color; c.fillStyle = color; c.lineWidth = Math.max(1, r * 0.02);
  c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke();
  c.beginPath(); c.arc(0, 0, r * 0.86, 0, Math.PI * 2); c.stroke();
  for (let k = 0; k < 32; k++) {
    const a = (k * Math.PI) / 16, l = k % 4 ? 0.06 : 0.12;
    c.beginPath(); c.moveTo(Math.cos(a) * r, Math.sin(a) * r); c.lineTo(Math.cos(a) * r * (1 - l), Math.sin(a) * r * (1 - l)); c.stroke();
  }
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4 - Math.PI / 2, len = k % 2 ? r * 0.5 : r * 0.82, wd = k % 2 ? r * 0.08 : r * 0.12;
    c.save(); c.rotate(a);
    c.beginPath(); c.moveTo(len, 0); c.lineTo(0, wd); c.lineTo(0, -wd); c.closePath();
    c.globalAlpha = k % 2 ? 0.6 : 1; c.fill();
    c.restore();
  }
  c.restore();
}

/** The chart room behind the seas: deep navy, a faint plotting grid and a compass rose. */
function room(scene: Phaser.Scene, L: Layout): string {
  const key = `sb-room-${L.land ? 'l' : 'p'}`;
  if (scene.textures.exists(key)) return key;
  const tex = scene.textures.createCanvas(key, L.W, L.H)!;
  const c = tex.getContext();
  const bg = c.createLinearGradient(0, 0, 0, L.H);
  bg.addColorStop(0, '#0a2140'); bg.addColorStop(1, '#040d1d');
  c.fillStyle = bg; c.fillRect(0, 0, L.W, L.H);
  c.strokeStyle = 'rgba(95,168,255,0.06)'; c.lineWidth = 1;
  c.beginPath();
  for (let x = 0; x <= L.W; x += 40) { c.moveTo(x + 0.5, 0); c.lineTo(x + 0.5, L.H); }
  for (let y = 0; y <= L.H; y += 40) { c.moveTo(0, y + 0.5); c.lineTo(L.W, y + 0.5); }
  c.stroke();
  if (L.land) compass(c, L.col + 150, L.H - 150, 120, 'rgba(143,200,255,0.06)');
  else compass(c, L.W - 130, L.H - 120, 110, 'rgba(143,200,255,0.06)');
  const glow = c.createRadialGradient(L.big.x + L.big.cell * 5, L.big.y + L.big.cell * 5, 40, L.big.x + L.big.cell * 5, L.big.y + L.big.cell * 5, Math.max(L.W, L.H) * 0.75);
  glow.addColorStop(0, 'rgba(60,140,230,0.14)'); glow.addColorStop(1, 'rgba(0,0,0,0.45)');
  c.fillStyle = glow; c.fillRect(0, 0, L.W, L.H);
  tex.refresh();
  return key;
}

/** One sea's water as a texture (keyed by its grid and tint). */
function water(scene: Phaser.Scene, g: Grid, tint: number): string {
  const key = `sb-sea-${g.cell}-${tint.toString(16)}`;
  if (scene.textures.exists(key)) return key;
  const S = g.cell * N, pad = 16;
  const tex = scene.textures.createCanvas(key, S + pad * 2, S + pad * 2)!;
  paintWater(tex.getContext(), pad, pad, g.cell, tint, g.cell * 7 + (tint & 255));
  tex.refresh();
  return key;
}

/** The ship, mark and sight textures (shared by the Play scene and the menu). */
export function makeSeaTextures(scene: Phaser.Scene): void {
  for (const len of [2, 3, 4, 5]) {
    const key = `ship${len}`;
    if (scene.textures.exists(key)) continue;
    const tex = scene.textures.createCanvas(key, len * 64, 64)!;
    paintShip(tex.getContext(), len);
    tex.refresh();
  }
  if (!scene.textures.exists('xmark')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.lineStyle(9, 0x000000, 0.6).lineBetween(8, 8, 40, 40).lineBetween(40, 8, 8, 40);
    g.lineStyle(5, 0xff4a2a).lineBetween(8, 8, 40, 40).lineBetween(40, 8, 8, 40);
    g.generateTexture('xmark', 48, 48);
    g.destroy();
  }
  if (!scene.textures.exists('cross')) {
    const g = scene.make.graphics({ x: 0, y: 0 }, false);
    g.lineStyle(5, 0xff4a2a).strokeCircle(32, 32, 22);
    g.lineBetween(32, 2, 32, 18).lineBetween(32, 46, 32, 62).lineBetween(2, 32, 18, 32).lineBetween(46, 32, 62, 32);
    g.fillStyle(0xff4a2a).fillCircle(32, 32, 3);
    g.generateTexture('cross', 64, 64);
    g.destroy();
  }
}

type ShipSpot = { len: number; x: number; y: number; h: boolean };

export class SeaView {
  readonly L: Layout;
  /** What the current phase drew (cleared between placement and battle). */
  objs: Phaser.GameObjects.GameObject[] = [];
  fires: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  fleetList: Phaser.GameObjects.Container[] = [];

  constructor(readonly scene: Phaser.Scene, L: Layout = layout(), readonly base = 0, readonly live = true) {
    this.L = L;
    makeSeaTextures(scene);
    scene.add.image(0, 0, room(scene, L)).setOrigin(0).setDepth(base);
  }

  cx(g: Grid, i: number): number { return g.x + (i % N) * g.cell + g.cell / 2; }
  cy(g: Grid, i: number): number { return g.y + Math.floor(i / N) * g.cell + g.cell / 2; }
  cellAt(g: Grid, x: number, y: number): number {
    const c = Math.floor((x - g.x) / g.cell), r = Math.floor((y - g.y) / g.cell);
    return c >= 0 && r >= 0 && c < N && r < N ? r * N + c : -1;
  }
  /** The centre of the big sea (banners and popups). */
  get midX(): number { return this.L.big.x + this.L.big.cell * 5; }
  get midY(): number { return this.L.big.y + this.L.big.cell * 5; }

  private keep<T extends Phaser.GameObjects.GameObject>(o: T): T { this.objs.push(o); return o; }

  drawSea(g: Grid, labels: boolean, tint = 0x0d3a6e): void {
    const S = g.cell * N, d = this.base;
    this.keep(this.scene.add.image(g.x - 16, g.y - 16, water(this.scene, g, tint)).setOrigin(0).setDepth(d + 1));
    if (labels) {
      const size = Math.round(g.cell * 0.38);
      for (let k = 0; k < N; k++) {
        this.keep(txt(this.scene, g.x + k * g.cell + g.cell / 2, g.y - 20, String(k + 1), { size, color: '#8fc8ff' }).setDepth(d + 2));
        this.keep(txt(this.scene, g.x - 22, g.y + k * g.cell + g.cell / 2, ROWS[k], { size, color: '#8fc8ff' }).setDepth(d + 2));
      }
    }
    if (!this.live) return;
    // a few glints drifting over the water
    for (let k = 0; k < 5; k++) {
      const gl = this.scene.add.rectangle(g.x + rng.int(10, S - 40), g.y + rng.int(10, S - 10), rng.int(14, 30), 3, 0xbfe3ff, 0.25).setDepth(d + 2);
      this.scene.tweens.add({ targets: gl, x: gl.x + 30, alpha: 0, duration: rng.int(1800, 2600), yoyo: true, repeat: -1, delay: rng.int(0, 1500) });
      this.keep(gl);
    }
  }

  shipImage(g: Grid, s: ShipSpot, depth = 5): Phaser.GameObjects.Image {
    const img = this.scene.add.image(0, 0, `ship${s.len}`).setDepth(this.base + depth);
    this.placeShipImage(img, g, s);
    return img;
  }

  placeShipImage(img: Phaser.GameObjects.Image, g: Grid, s: ShipSpot): void {
    const w = s.len * g.cell, h = g.cell;
    img.setDisplaySize(w - 4, h - 6);
    img.setAngle(s.h ? 0 : 90);
    img.setPosition(g.x + s.x * g.cell + (s.h ? w : h) / 2, g.y + s.y * g.cell + (s.h ? h : w) / 2);
  }

  /** The battle's furniture: the target sea, your small sea with its title, the enemy fleet list. */
  battleBoards(): void {
    const L = this.L, S = L.small, d = this.base;
    this.drawSea(L.big, true, 0x0a2f5c);
    this.drawSea(S, false);
    this.keep(txt(this.scene, S.x + S.cell * 5, S.y - 26, t('yourFleet'), { title: true, size: 16, color: '#8fc8ff' }).setDepth(d + 3));
    const ls = L.listCell, row = Math.round(ls * 0.9);
    this.keep(txt(this.scene, L.listX + ls * 4.4, L.listY, t('enemyFleet'), { title: true, size: 16, color: '#ff9a8a' }).setDepth(d + 3));
    FLEET.forEach((len, k) => {
      const c = this.scene.add.container(L.listX + 6, L.listY + L.listStep + 2 + k * L.listStep).setDepth(d + 3);
      const img = this.scene.add.image(0, 0, `ship${len}`).setOrigin(0, 0.5).setDisplaySize(len * ls, row);
      const name = txt(this.scene, len * ls + 12, 0, t('ship' + k), { size: L.listSize, color: '#c8d8ec' }).setOrigin(0, 0.5);
      c.add([img, name]);
      c.setData('len', len);
      this.fleetList.push(c);
    });
  }

  /** Cross a sunk ship off the enemy fleet list. */
  markFleetList(len: number): void {
    const c = this.fleetList.find((o) => o.getData('len') === len && !o.getData('sunk'));
    if (!c) return;
    c.setData('sunk', true);
    c.setAlpha(0.45);
    const s = this.L.listCell * 1.1;
    c.add(this.scene.add.image((len * this.L.listCell) / 2, 0, 'xmark').setDisplaySize(s, s));
    this.scene.tweens.add({ targets: c, scale: { from: 1.2, to: 1 }, duration: 300 });
  }

  /** A shell arcing from (x1, y1) to (x2, y2). */
  shell(x1: number, y1: number, x2: number, y2: number, ms: number): void {
    const d = this.base + 12;
    const b = this.scene.add.circle(x1, y1, 8, 0xffe08a).setDepth(d + 1);
    const glow = this.scene.add.image(x1, y1, 'glow').setDisplaySize(40, 40).setTint(0xffa040).setBlendMode('ADD').setDepth(d);
    const peak = Math.min(y1, y2) - 140;
    this.scene.tweens.addCounter({
      from: 0, to: 1, duration: ms,
      onUpdate: (tw) => {
        const k = tw.getValue() ?? 0;
        const x = x1 + (x2 - x1) * k, y = (1 - k) * (1 - k) * y1 + 2 * (1 - k) * k * peak + k * k * y2;
        b.setPosition(x, y).setScale(1 + Math.sin(k * Math.PI) * 0.8);
        glow.setPosition(x, y);
      },
      onComplete: () => { b.destroy(); glow.destroy(); },
    });
  }

  /** A miss: a white peg and rings (`anim` false: just the peg, for a game set up mid-way). */
  splash(g: Grid, i: number, anim = true): void {
    const x = this.cx(g, i), y = this.cy(g, i), big = g.cell > 40, d = this.base;
    const r = big ? 9 : Math.max(4, g.cell * 0.16);
    const dot = this.keep(this.scene.add.circle(x, y, r, 0xe8f4ff).setDepth(d + 7));
    if (!anim) return;
    dot.setScale(0);
    this.scene.tweens.add({ targets: dot, scale: 1, duration: 200, ease: 'Back.easeOut' });
    for (let k = 0; k < 2; k++) {
      const ring = this.scene.add.circle(x, y, r + 1).setStrokeStyle(3, 0xbfe3ff, 0.9).setDepth(d + 7);
      this.scene.tweens.add({ targets: ring, scale: big ? 3 : 2.4, alpha: 0, duration: 600, delay: k * 160, onComplete: () => ring.destroy() });
    }
  }

  /** A hit: a red peg, a flash of fire, and (a loud view) a fire burning on the square. */
  explode(g: Grid, i: number, fire: boolean, anim = true): void {
    const x = this.cx(g, i), y = this.cy(g, i), big = g.cell > 40, d = this.base;
    const peg = this.keep(this.scene.add.circle(x, y, big ? 13 : Math.max(6, g.cell * 0.27), 0xec3013).setStrokeStyle(3, 0x5a0a00).setDepth(d + 8));
    if (anim) {
      peg.setScale(0);
      this.scene.tweens.add({ targets: peg, scale: 1, duration: 200, ease: 'Back.easeOut' });
      const s = big ? 120 : 60;
      const boom = this.scene.add.image(x, y, 'glow').setDisplaySize(s, s).setTint(0xffa040).setBlendMode('ADD').setDepth(d + 9);
      this.scene.tweens.add({ targets: boom, alpha: 0, scale: boom.scale * 1.6, duration: 380, onComplete: () => boom.destroy() });
    }
    if (fire && this.live) {
      const em = this.scene.add.particles(x, y, 'fire', {
        lifespan: 520, speedY: { min: -60, max: -20 }, speedX: { min: -10, max: 10 }, scale: { start: big ? 0.07 : 0.035, end: 0 },
        alpha: { start: 0.85, end: 0 }, tint: [0xff7a2a, 0xffd23f], frequency: 110, blendMode: 'ADD',
      }).setDepth(d + 9);
      this.fires.push(em);
    }
  }

  smoke(g: Grid, i: number): void {
    if (!this.live) return;
    const em = this.scene.add.particles(this.cx(g, i), this.cy(g, i), 'smoke', {
      lifespan: 1300, speedY: { min: -40, max: -18 }, speedX: { min: -8, max: 8 }, scale: { start: 0.05, end: 0.12 },
      alpha: { start: 0.35, end: 0 }, tint: 0x333333, frequency: 380,
    }).setDepth(this.base + 9);
    this.fires.push(em);
  }

  /** A sunk enemy ship comes up, charred, over its squares. */
  sinkShip(cells: number[], anim = true): Phaser.GameObjects.Image {
    const xs = cells.map((c) => c % N), ys = cells.map((c) => Math.floor(c / N));
    const s = { len: cells.length, x: Math.min(...xs), y: Math.min(...ys), h: new Set(ys).size === 1 };
    const img = this.keep(this.shipImage(this.L.big, s, 6).setTint(0x8a4a40));
    if (anim) {
      img.setAlpha(0);
      this.scene.tweens.add({ targets: img, alpha: 0.9, duration: 400 });
    } else img.setAlpha(0.9);
    return img;
  }

  /** The squares of a ship, for callers that only have its spot. */
  cells(s: ShipSpot): number[] { return cellsOf(s); }

  clear(extra: Phaser.GameObjects.GameObject[] = []): void {
    this.objs.forEach((o) => o.destroy());
    this.fires.forEach((f) => f.destroy());
    this.fleetList.forEach((c) => c.destroy());
    extra.forEach((o) => o.destroy());
    this.objs = []; this.fires = []; this.fleetList = [];
  }
}
