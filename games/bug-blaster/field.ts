import Phaser from 'phaser';

// The playfield of Bug Blaster, shared by the Play scene and the menu's attract-mode demo
// (demo.ts): the grid, the drawn sprites, the six wave palettes and the centipede's grid walk.
// The rules live in PlayScene.ts; nothing here plays a sound or touches the score.

export const W = 720, H = 1280;
export const CELL = 40, COLS = 18;
export const ROW0 = 3;          // first playfield row (y = 120)
export const ZONE = 25;         // first row of the player zone
export const MAXR = 30;         // last row (y = 1200..1240)

export const PALETTES = [
  { mush: 0xec3013, seg: 0x5dff7a },
  { mush: 0x3ee6ff, seg: 0xff4fa3 },
  { mush: 0xffd23f, seg: 0x8b5cff },
  { mush: 0x5dff7a, seg: 0xec3013 },
  { mush: 0xff4fa3, seg: 0x3ee6ff },
  { mush: 0x8b5cff, seg: 0xffd23f },
];

export const cx = (c: number): number => c * CELL + CELL / 2;
export const cy = (r: number): number => r * CELL + CELL / 2;

export interface Seg { c: number; r: number; pc: number; pr: number; img: Phaser.GameObjects.Image; }
export interface Chain { segs: Seg[]; dx: number; dy: number; }
export interface Mush { hp: number; img: Phaser.GameObjects.Image; }
/** The mushroom grid, rows 0..MAXR by COLS columns. */
export type Grid = (Mush | null)[][];

/** All art is drawn: chunky retro sprites generated once per game. */
export function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('seg')) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  // body segment (white, tinted per wave)
  const body = (head: boolean) => {
    g.clear();
    g.lineStyle(4, 0x777777).lineBetween(8, 6, 2, 0).lineBetween(28, 6, 34, 0).lineBetween(8, 30, 2, 36).lineBetween(28, 30, 34, 36);
    g.fillStyle(0x9a9a9a).fillCircle(18, 19, 15);
    g.fillStyle(0xffffff).fillCircle(18, 17, 14);
    g.fillStyle(0xffffff, 1).fillCircle(13, 12, 4);
    if (head) {
      g.lineStyle(3, 0xffffff).lineBetween(30, 10, 36, 2).lineBetween(30, 26, 36, 34);
      g.fillStyle(0x000000).fillCircle(26, 11, 5).fillCircle(26, 25, 5);
      g.fillStyle(0xffffff).fillCircle(27, 10, 2).fillCircle(27, 24, 2);
    }
  };
  body(false); g.generateTexture('seg', 36, 36);
  body(true); g.generateTexture('head', 36, 36);
  // mushrooms in 4 damage states (cap white -> tinted); damage eats the cap from the top
  for (let s = 0; s < 4; s++) {
    g.clear();
    g.fillStyle(0xd8d0c0).fillRect(13, 22, 12, 14);
    g.fillStyle(0x000000, 0.25).fillRect(13, 22, 12, 3);
    if (s === 0) {
      g.fillStyle(0xffffff).fillRoundedRect(3, 4, 32, 20, 9);
      g.fillStyle(0x000000, 0.3).fillCircle(12, 11, 3).fillCircle(25, 9, 3).fillCircle(20, 17, 2);
    } else {
      const top = 4 + s * 5;
      g.fillStyle(0xffffff).fillRect(3, top + 3, 32, 24 - top - 3);
      for (let k = 0; k < 4; k++) g.fillTriangle(3 + k * 8, top + 3, 11 + k * 8, top + 3, 7 + k * 8, top - 2 + (k % 2) * 3);
      g.fillStyle(0x000000, 0.3).fillCircle(20, 19, 2);
    }
    g.fillStyle(0x000000, 0.2).fillRect(3, 20, 32, 4);
    g.generateTexture('mush' + s, 38, 38);
  }
  // spider
  g.clear();
  g.lineStyle(4, 0xffd23f);
  for (const [sx, ex, ey] of [[20, 2, 4], [20, 0, 22], [20, 4, 38], [36, 54, 4], [36, 56, 22], [36, 52, 38]]) {
    g.lineBetween(sx, 22, (sx + ex) / 2, ey < 22 ? 8 : 34).lineBetween((sx + ex) / 2, ey < 22 ? 8 : 34, ex, ey);
  }
  g.fillStyle(0x8b5cff).fillEllipse(28, 22, 34, 24);
  g.fillStyle(0xb894ff).fillEllipse(24, 18, 14, 8);
  g.fillStyle(0xffffff).fillCircle(22, 26, 4).fillCircle(34, 26, 4);
  g.fillStyle(0xec3013).fillCircle(22, 27, 2).fillCircle(34, 27, 2);
  g.generateTexture('spider', 56, 42);
  // flea
  g.clear();
  g.fillStyle(0xff4fa3).fillEllipse(15, 14, 22, 26);
  g.lineStyle(3, 0xffffff).lineBetween(6, 20, 0, 30).lineBetween(24, 20, 30, 30).lineBetween(8, 8, 2, 0).lineBetween(22, 8, 28, 0);
  g.fillStyle(0xffffff).fillCircle(11, 20, 3).fillCircle(19, 20, 3);
  g.generateTexture('flea', 30, 32);
  // shooter (bug wand / garden gnome turret)
  g.clear();
  g.fillStyle(0x3ee6ff).fillTriangle(4, 38, 36, 38, 20, 8);
  g.fillStyle(0xffffff).fillRect(17, 0, 6, 14);
  g.fillStyle(0xf3f2f2).fillCircle(20, 26, 7);
  g.fillStyle(0x0b0a1a).fillCircle(17, 25, 2).fillCircle(23, 25, 2);
  g.fillStyle(0xec3013).fillRect(6, 34, 28, 4);
  g.generateTexture('shooter', 40, 40);
  // bolt
  g.clear();
  g.fillStyle(0xffffff).fillRect(2, 0, 4, 22);
  g.fillStyle(0xffd23f).fillRect(0, 4, 8, 4);
  g.generateTexture('bolt', 8, 22);
  // background grid tile
  g.clear();
  g.fillStyle(0x07060f).fillRect(0, 0, 40, 40);
  g.fillStyle(0x15122a).fillRect(0, 0, 40, 1).fillRect(0, 0, 1, 40);
  g.generateTexture('gridbg', 40, 40);
  g.destroy();
}

/** The dark grid, the lit player zone at the bottom and the line under the HUD; `depth` is the grid's. */
export function drawField(scene: Phaser.Scene, depth: number): void {
  scene.add.tileSprite(0, ROW0 * CELL, W, (MAXR + 1 - ROW0) * CELL, 'gridbg').setOrigin(0).setDepth(depth);
  scene.add.rectangle(0, ZONE * CELL, W, (MAXR + 1 - ZONE) * CELL, 0x3ee6ff, 0.05).setOrigin(0).setDepth(depth);
  scene.add.rectangle(0, ZONE * CELL, W, 2, 0x3ee6ff, 0.25).setOrigin(0).setDepth(depth);
  scene.add.rectangle(0, ROW0 * CELL - 2, W, 2, 0xffffff, 0.15).setOrigin(0).setDepth(depth);
}

/** An empty mushroom grid. */
export function emptyGrid(): Grid {
  const grid: Grid = [];
  for (let r = 0; r <= MAXR; r++) grid.push(new Array(COLS).fill(null));
  return grid;
}

/**
 * One grid tick of every centipede: the head moves sideways until a wall or mushroom blocks it,
 * then drops a row and reverses; at the bottom row it turns and climbs back to the top of the
 * zone, bouncing inside the zone from then on. The body follows the head cell by cell.
 */
export function stepChains(chains: Chain[], grid: Grid): void {
  for (const ch of chains) {
    const head = ch.segs[0];
    const prev = ch.segs.map((s) => ({ c: s.c, r: s.r }));
    const nc = head.c + ch.dx;
    const onGrid = head.c >= 0 && head.c < COLS;
    const blocked = onGrid && (nc < 0 || nc >= COLS || !!grid[head.r][nc]);
    head.pc = head.c; head.pr = head.r;
    if (blocked) {
      let nr = head.r + ch.dy;
      if (nr > MAXR) { ch.dy = -1; nr = head.r - 1; }
      else if (ch.dy < 0 && nr < ZONE) { ch.dy = 1; nr = head.r + 1; }
      head.r = nr;
      ch.dx = -ch.dx;
    } else head.c = nc;
    for (let i = 1; i < ch.segs.length; i++) {
      const s = ch.segs[i];
      s.pc = s.c; s.pr = s.r;
      s.c = prev[i - 1].c; s.r = prev[i - 1].r;
    }
  }
}

/** Draws the centipedes `f` (0..1) of the way between their last two cells, with a wriggle. */
export function renderChains(chains: Chain[], f: number, elapsed: number): void {
  const wob = Math.sin(elapsed * 18);
  for (const ch of chains) {
    ch.segs.forEach((s, i) => {
      s.img.x = Phaser.Math.Linear(cx(s.pc), cx(s.c), f);
      s.img.y = Phaser.Math.Linear(cy(s.pr), cy(s.r), f);
      const ang = Math.atan2(s.r - s.pr, s.c - s.pc);
      s.img.setRotation(ang);
      s.img.setScale(1 + (i % 2 ? wob : -wob) * 0.06);
      s.img.setTexture(i === 0 ? 'head' : 'seg');
    });
  }
}

/** Whether the wand (a 15 px circle) at (x, y) would overlap a mushroom. */
export function blockedAt(grid: Grid, x: number, y: number): boolean {
  const c0 = Math.floor((x - 16) / CELL), c1 = Math.floor((x + 16) / CELL);
  const r0 = Math.floor((y - 16) / CELL), r1 = Math.floor((y + 16) / CELL);
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const m = grid[r]?.[c];
    if (!m) continue;
    const px = Phaser.Math.Clamp(x, c * CELL + 4, c * CELL + CELL - 4), py = Phaser.Math.Clamp(y, r * CELL + 4, r * CELL + CELL - 4);
    if (Math.hypot(px - x, py - y) < 15) return true;
  }
  return false;
}

/** Moves the wand by (dx, dy) inside the player zone, sliding along mushrooms it runs into. */
export function moveWand(grid: Grid, p: Phaser.GameObjects.Image, dx: number, dy: number): void {
  const minY = cy(ZONE), maxY = cy(MAXR);
  const nx = Phaser.Math.Clamp(p.x + dx, 20, W - 20);
  const ny = Phaser.Math.Clamp(p.y + dy, minY, maxY);
  if (!blockedAt(grid, nx, ny)) { p.setPosition(nx, ny); return; }
  if (!blockedAt(grid, nx, p.y)) p.x = nx;
  else if (!blockedAt(grid, p.x, ny)) p.y = ny;
}
