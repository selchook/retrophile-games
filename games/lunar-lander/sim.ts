import * as rng from '@core/rng';

// The rules of a descent, shared by the Play scene and the menu's attract mode (demo.ts): the
// terrain and its pads, the module's physics, the contact probes and the landing verdict. No
// Phaser here; the drawing is view.ts.

export interface Pad { x0: number; x1: number; y: number; mult: number }
/** The module: position of its centre, velocity (px/s), tilt (degrees, 0 = upright) and fuel. */
export interface Craft { x: number; y: number; vx: number; vy: number; ang: number; fuel: number }

export const W = 720;
export const STEP = 24;                 // terrain heights every STEP px
export const TOP_TERRAIN = 720, BOTTOM_TERRAIN = 1000;
export const LS = 1.3;                  // lander display scale
export const FOOT_X = 27 * LS, FOOT_Y = 29 * LS; // feet offset from the lander centre
export const SAFE_VY = 60, SAFE_VX = 40, SAFE_ANGLE = 12;
export const FUEL_MAX = 1000;
export const SPAWN_Y = 196;
const TURN = 140, THRUST = 150, BURN = 65; // deg/s, px/s², fuel/s
// The widest (x2) pad's floor in 24 px cells: 96 px, so the module's centre may land within ±21 px of
// the pad's centre (feet ±35 px, 8 px of grace a side). The x4 / x6 pads still go down to 3 cells.
const MIN_SAFE_PAD = 4;
// Fuel back from a clean landing, scaled with the level's gravity so it pays for a competent descent at
// any level: 300 on levels 1–2 (gravity 57–62), 360 at level 5 (77), 450 from level 9 (95, where an
// autopilot's landing costs about 400 on average). A PERFECT adds PERFECT_FUEL on top.
export const refuelFor = (gravity: number): number => Math.max(300, Math.round(gravity * 0.47) * 10);
export const PERFECT_FUEL = 150;
// After a crash the tank is topped up to at least this much: 400 on levels 1–3, 570 from level 9.
export const crashFuelFor = (gravity: number): number => Math.max(400, Math.round(gravity * 0.6) * 10);

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export const gravityFor = (level: number): number => Math.min(95, 52 + level * 5);
export const windFor = (level: number): number => (level >= 3 ? rng.pick([-1, 1]) * Math.min(32, (level - 2) * 7) : 0);

/** A level's moon surface: heights every STEP px and its flat, scored pads. */
export function makeTerrain(level: number): { pts: number[]; pads: Pad[] } {
  const n = Math.ceil(W / STEP) + 1;
  // pads: narrower = higher multiplier; later levels shrink every pad. The x2 pad never goes under
  // MIN_SAFE_PAD cells, so every level keeps a pad with real room for the 70 px feet.
  const shrink = Math.max(0.55, 1 - (level - 1) * 0.06);
  const defs = level <= 2 ? [{ w: 7, m: 2 }, { w: 5, m: 3 }, { w: 4, m: 5 }] : [{ w: 6, m: 2 }, { w: 4, m: 4 }, { w: 3, m: 6 }].slice(0, level >= 6 ? 2 : 3);
  const slots: Array<{ i: number; w: number; m: number }> = [];
  for (const d of rng.shuffle([...defs])) {
    const w = Math.max(d.m === 2 ? MIN_SAFE_PAD : 3, Math.round(d.w * shrink));
    for (let tries = 0; tries < 40; tries++) {
      const i = rng.int(1, n - w - 2);
      if (slots.every((s) => i + w + 2 < s.i || i > s.i + s.w + 2)) { slots.push({ i, w, m: d.m }); break; }
    }
  }
  const pts: number[] = [];
  let y = rng.int(TOP_TERRAIN + 60, BOTTOM_TERRAIN - 60);
  const rough = 30 + Math.min(50, level * 6);
  for (let i = 0; i < n; i++) {
    const pad = slots.find((s) => i > s.i && i <= s.i + s.w);
    if (!pad) y = clamp(y + rng.int(-rough, rough), TOP_TERRAIN, BOTTOM_TERRAIN);
    pts.push(y);
  }
  const pads = slots.map((s) => ({ x0: s.i * STEP, x1: (s.i + s.w) * STEP, y: pts[s.i + 1], mult: s.m }));
  for (const p of pads) for (let i = Math.round(p.x0 / STEP); i <= Math.round(p.x1 / STEP); i++) pts[i] = p.y;
  return { pts, pads };
}

export function groundAt(pts: number[], x: number): number {
  const fx = clamp(x, 0, W - 0.01) / STEP;
  const i = Math.floor(fx), f = fx - i;
  return pts[i] * (1 - f) + pts[Math.min(i + 1, pts.length - 1)] * f;
}

/** A fresh module at the top: a random x and a random sideways drift; the fuel is the caller's. */
export function spawnCraft(c: Craft): void {
  c.x = rng.int(120, W - 120); c.y = SPAWN_Y;
  c.vx = rng.int(-50, 50); c.vy = 10; c.ang = 0;
}

/**
 * One physics step: turn (`rot` -1..1 at 140°/s), burn while `wantThrust` and the tank is not dry
 * (150 px/s² along the module's axis, 65 fuel a second), then gravity and wind; the module bounces
 * off the side walls and cannot rise above y = 90. `emptied` is true on the step the tank runs dry.
 */
export function stepCraft(c: Craft, rot: number, wantThrust: boolean, gravity: number, wind: number, dt: number): { thrust: boolean; emptied: boolean } {
  c.ang = clamp(c.ang + rot * TURN * dt, -90, 90);
  const thrust = wantThrust && c.fuel > 0;
  let emptied = false;
  const rad = (c.ang * Math.PI) / 180;
  if (thrust) {
    c.vx += Math.sin(rad) * THRUST * dt;
    c.vy -= Math.cos(rad) * THRUST * dt;
    c.fuel = Math.max(0, c.fuel - BURN * dt);
    emptied = c.fuel === 0;
  }
  c.vy += gravity * dt;
  c.vx += wind * dt;
  c.x += c.vx * dt; c.y += c.vy * dt;
  if (c.x < 30 || c.x > W - 30) { c.x = clamp(c.x, 30, W - 30); c.vx *= -0.4; }
  if (c.y < 90) { c.y = 90; c.vy = Math.max(0, c.vy); }
  return { thrust, emptied };
}

/** Both feet and the body against the terrain polyline: the body first (a crash), then the feet. */
export function contact(c: Craft, pts: number[]): 'body' | 'feet' | null {
  const rad = (c.ang * Math.PI) / 180, cos = Math.cos(rad), sin = Math.sin(rad);
  const probe = (ox: number, oy: number): boolean => {
    const px = c.x + ox * cos - oy * sin, py = c.y + ox * sin + oy * cos;
    return py >= groundAt(pts, px);
  };
  if (probe(-20 * LS, 0) || probe(20 * LS, 0) || probe(0, -30 * LS) || probe(0, 14 * LS)) return 'body';
  if (probe(-FOOT_X, FOOT_Y) || probe(FOOT_X, FOOT_Y)) return 'feet';
  return null;
}

/** Whether the module is slow and upright enough to land (the HUD's green and the red glow). */
export const safeNow = (c: Craft): { h: boolean; v: boolean; a: boolean } =>
  ({ h: Math.abs(c.vx) < SAFE_VX, v: c.vy < SAFE_VY, a: Math.abs(c.ang) < SAFE_ANGLE });

/**
 * The verdict when the feet touch: the pad both feet are on (8 px of grace a side), or the string
 * key of the reason it is a crash ('' when it lands); a PERFECT is slow, level and still.
 */
export function judge(c: Craft, pads: Pad[]): { pad?: Pad; reason: '' | 'noPad' | 'tooFast' | 'tilted'; perfect: boolean } {
  const lx = c.x - FOOT_X, rx = c.x + FOOT_X;
  const pad = pads.find((p) => lx >= p.x0 - 8 && rx <= p.x1 + 8);
  let reason: '' | 'noPad' | 'tooFast' | 'tilted' = '';
  if (!pad) reason = 'noPad';
  else if (c.vy >= SAFE_VY || Math.abs(c.vx) >= SAFE_VX) reason = 'tooFast';
  else if (Math.abs(c.ang) >= SAFE_ANGLE) reason = 'tilted';
  const perfect = c.vy < 25 && Math.abs(c.ang) < 4 && Math.abs(c.vx) < 12;
  return { pad, reason, perfect };
}

/** A landing's points: 50 × the pad's multiplier, doubled for a PERFECT, plus 25 × level. */
export const landingPoints = (mult: number, perfect: boolean, level: number): number => 50 * mult * (perfect ? 2 : 1) + level * 25;
