// The menu's live backdrop: an attract-mode round of the real game, drawn by the Play scene's own
// well view (board.ts) and played by a simple bot. Every piece is scored over every rotation and
// column (stack height, holes, bumpiness, lines), then turned, slid and dropped like a player's:
// it falls a row at a time with its landing sparkles and lane of light, or is hard-dropped; full
// rows pop and collapse as in play. It opens mid-game on a half-built stack, plays a little
// loosely while the stack is low and carefully when it is high, and if it ever tops out the stack
// greys, the well empties and a new round starts in the next colour theme. No HUD, no score, no
// sound, no platform calls; every depth sits under the menu's vignette (-50).
import Phaser from 'phaser';
import {
  W, H, HIDDEN, CELL, SHAPES, SPAWN_X, ADD, FIELD_W, WellView, emptyGrid, fits, rotatePiece, landingY, fullRows, wellRegion, type Active, type Grid,
} from './board';
import { menuFieldCamera } from './frame';

const BASE = -160;
const TICK = 60;

interface Move { rot: number; x: number; score: number }

function stackHeight(g: Grid): number {
  const top = g.findIndex((row) => row.some((c) => c >= 0));
  return top < 0 ? 0 : H - top;
}

function place(g: Grid, a: Active): void {
  for (const [cx, cy] of SHAPES[a.p][a.rot]) if (a.y + cy >= 0) g[a.y + cy][a.x + cx] = a.p;
}

function clearFull(g: Grid): number {
  const full = new Set(fullRows(g));
  if (!full.size) return 0;
  const kept = g.filter((_, y) => !full.has(y));
  while (kept.length < H) kept.unshift(new Array(W).fill(-1));
  g.splice(0, H, ...kept);
  return full.size;
}

/** The classic placement score: low and flat, no holes, lines welcome. */
function evaluate(g: Grid, p: number, rot: number, x: number): number {
  // reachable from the spawn column at the top of the well, sliding along row 1
  for (let k = Math.min(SPAWN_X, x); k <= Math.max(SPAWN_X, x); k++) if (!fits(g, p, rot, k, 1)) return -Infinity;
  const a: Active = { p, rot, x, y: 1 };
  a.y = landingY(g, a);
  const c = g.map((row) => row.slice());
  place(c, a);
  const lines = clearFull(c);
  let agg = 0, holes = 0, bump = 0, prev = -1;
  for (let col = 0; col < W; col++) {
    let h = 0, seen = false;
    for (let y = 0; y < H; y++) {
      if (c[y][col] >= 0) { if (!seen) { h = H - y; seen = true; } } else if (seen) holes++;
    }
    agg += h;
    if (prev >= 0) bump += Math.abs(h - prev);
    prev = h;
  }
  return -0.51 * agg + 0.76 * lines - 0.36 * holes - 0.18 * bump;
}

/** The best placement, or now and then one of the next few (`loose` is that chance). */
function choose(g: Grid, p: number, loose: number): Move | null {
  const moves: Move[] = [];
  const rots = p === 3 ? 1 : 4;   // the O piece (index 3) never turns
  for (let rot = 0; rot < rots; rot++) for (let x = -2; x < W; x++) {
    const score = evaluate(g, p, rot, x);
    if (score > -Infinity) moves.push({ rot, x, score });
  }
  if (!moves.length) return null;
  moves.sort((m, n) => n.score - m.score);
  return Math.random() < loose ? moves[Math.min(moves.length - 1, Phaser.Math.Between(1, 4))] : moves[0];
}

export function blockDropDemo(scene: Phaser.Scene): void {
  // the well centred on the portrait screen (play puts it left of its side panel, which the menu does not show);
  // landscape frames it as the Play scene does, by a camera of its own, the night filling the screen
  const bx = (FIELD_W - W * CELL) / 2, region = wellRegion(bx);
  const frame = menuFieldCamera(scene, region, -50);
  const view = new WellView(scene, bx, BASE);
  if (frame.land) view.frameBackdrop(frame.zoom, region.x + region.w / 2, region.y + region.h / 2);
  const grid = emptyGrid();
  let bag: number[] = [];
  let a: Active | null = null;
  let plan: Move | null = null;
  let state: 'move' | 'fall' | 'clear' | 'over' = 'move';
  let wait = 0, ground = 0, fell = 0, hard = false, theme = 0;
  let clearing: number[] = [];

  const next = (): number => {
    if (!bag.length) bag = Phaser.Utils.Array.Shuffle([0, 1, 2, 3, 4, 5, 6]);
    return bag.pop()!;
  };
  /** Loose while the stack is low, careful when it climbs (it hovers about ten rows high, above the how-to card). */
  const looseness = (): number => {
    const h = stackHeight(grid);
    return h < 9 ? 0.4 : h < 13 ? 0.12 : 0;
  };

  /** A new round, already under way: pieces placed at once until the stack is a few rows high. */
  const reset = (): void => {
    for (const row of grid) row.fill(-1);
    bag = [];
    const target = Phaser.Math.Between(9, 11);
    for (let k = 0; k < 80 && stackHeight(grid) < target; k++) {
      const p = next(), m = choose(grid, p, 0.55);
      if (!m) break;
      const b: Active = { p, rot: m.rot, x: m.x, y: 1 };
      b.y = landingY(grid, b);
      place(grid, b);
      clearFull(grid);
    }
    for (const row of view.cells) for (const im of row) { scene.tweens.killTweensOf(im); im.setDisplaySize(CELL - 2, CELL - 2); }
    view.renderBoard(grid);
    spawn();
  };

  const spawn = (): void => {
    const p = next();
    const b: Active = { p, rot: 0, x: SPAWN_X, y: 0 };
    if (!fits(grid, b.p, b.rot, b.x, b.y) || stackHeight(grid) >= H - HIDDEN - 2) { topOut(); return; }
    if (fits(grid, b.p, b.rot, b.x, b.y + 1)) b.y++;
    a = b;
    plan = choose(grid, p, looseness());
    state = 'move'; ground = 0; fell = 0; hard = Math.random() < 0.45;
    wait = 2;
    view.render(grid, a);
  };

  const topOut = (): void => {
    a = null;
    view.render(grid, null);
    state = 'over';
    for (let y = H - 1; y >= 0; y--) {
      scene.time.delayedCall((H - y) * 25, () => { for (const im of view.cells[y]) if (im.visible) im.setTint(0x555566); });
    }
    wait = 26;
  };

  const lock = (): void => {
    const b = a!;
    place(grid, b);
    a = null;
    view.render(grid, null);
    view.renderBoard(grid);
    for (const [cx, cy] of SHAPES[b.p][b.rot]) {
      const gy = b.y + cy;
      if (gy < HIDDEN) continue;
      const im = view.cells[gy][b.x + cx];
      im.setTintFill(0xffffff);
      scene.time.delayedCall(70, () => { const p = grid[gy]?.[b.x + cx]; if (p !== undefined && p >= 0 && !clearing.includes(gy)) view.styleCell(im, p); });
    }
    const full = fullRows(grid);
    if (full.length) {
      clearing = full;
      for (const y of full) view.clearRowFx(y, grid, full.length === 4);
      state = 'clear';
      wait = 5;
    } else {
      wait = 2;
      state = 'move';
      a = null;
    }
  };

  const hardDrop = (): void => {
    const b = a!;
    const y0 = b.y;
    b.y = landingY(grid, b);
    const n = b.y - y0;
    for (const [cx, cy] of SHAPES[b.p][b.rot]) {
      const tr = scene.add.rectangle(view.px(b.x + cx), (view.py(y0 + cy) + view.py(b.y + cy)) / 2, CELL - 10, Math.max(CELL, n * CELL), view.color(b.p), 0.25)
        .setDepth(view.d(1));
      scene.tweens.add({ targets: tr, alpha: 0, scaleX: 0.2, duration: 220, onComplete: () => tr.destroy() });
    }
    if (n > 1) {
      const cells = SHAPES[b.p][b.rot];
      const xs = cells.map(([cx]) => b.x + cx), bottom = Math.max(...cells.map(([, cy]) => b.y + cy));
      const beam = scene.add.image((view.px(Math.min(...xs)) + view.px(Math.max(...xs))) / 2, view.py(bottom) + CELL / 2, 'bd-beam')
        .setBlendMode(ADD).setTint(view.color(b.p)).setDisplaySize((Math.max(...xs) - Math.min(...xs) + 1) * CELL + 40, 40).setDepth(view.d(5));
      scene.tweens.add({ targets: beam, alpha: 0, scaleY: 0.1, duration: 240, onComplete: () => beam.destroy() });
    }
    lock();
  };

  const tick = (): void => {
    if (wait > 0) { wait--; return; }
    if (state === 'over') { theme++; view.applyTheme(theme); reset(); return; }
    if (state === 'clear') {
      const cleared = clearing;
      clearFull(grid);
      clearing = [];
      view.collapseFx(grid, cleared);
      state = 'move';
      wait = 3;
      return;
    }
    if (!a) { spawn(); return; }
    const b = a;
    if (state === 'move') {
      if (plan && b.rot !== plan.rot) { if (!rotatePiece(grid, b, 1)) plan.rot = b.rot; }
      else if (plan && b.x !== plan.x) {
        const dir = Math.sign(plan.x - b.x);
        if (fits(grid, b.p, b.rot, b.x + dir, b.y)) b.x += dir; else plan.x = b.x;
      } else state = 'fall';
      view.render(grid, b);
      return;
    }
    // falling: a row a tick, or a hard drop once it is on its way
    if (hard && fell >= 2) { hardDrop(); return; }
    if (fits(grid, b.p, b.rot, b.x, b.y + 1)) { b.y++; fell++; view.render(grid, b); return; }
    if (++ground >= 3) lock();
  };

  reset();
  // a few ticks in, so the first frame already shows a piece on its way
  for (let i = 0; i < 6; i++) tick();
  scene.time.addEvent({ delay: TICK, loop: true, callback: tick });
}
