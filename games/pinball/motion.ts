// How the ball moves through a table's special parts: the vortex's pull, the holes that catch it,
// hold it and send it on, and the ramps it rides. Plain maths on the ball and the table's
// definition, no Phaser and no scoring: the Play scene scores and lights what happens here, and
// the menu's attract mode (demo.ts) runs the same moves on the real table without a score.
import type { Ball, Pt } from './table';
import { CATCH_SPEED, type HoleDef, type TableDef } from './tables';

/** Seconds a hole holds the ball. */
export const HOLD: Record<HoleDef['kind'], number> = { saucer: 1, cannon: 0.8, vortex: 0.9, wormhole: 0.45 };

/** A ball riding a ramp: ramp index, distance along its path and speed. */
export interface Ride { r: number; s: number; v: number }

const between = (min: number, max: number): number => Math.floor(Math.random() * (max - min + 1)) + min;
const clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));

/** Vortex holes pull the ball in and swirl it around. */
export function pullBall(def: TableDef, b: Ball, dt: number): void {
  for (const h of def.holes) {
    if (h.kind !== 'vortex' || !h.pull) continue;
    const dx = h.x - b.x, dy = h.y - b.y, d = Math.hypot(dx, dy);
    if (d >= h.pull || d < 1) continue;
    const k = 2400 * (1 - d / h.pull);
    b.vx += ((dx / d) * k + (-dy / d) * k * 0.5) * dt;
    b.vy += ((dy / d) * k + (dx / d) * k * 0.5) * dt;
  }
}

/** The hole that catches the ball now (close and slow enough, not cooling down), or -1. */
export function holeToCatch(def: TableDef, b: Ball, cooldown: number[]): number {
  return def.holes.findIndex((h, i) => cooldown[i] <= 0
    && Math.hypot(b.x - h.x, b.y - h.y) < (h.kind === 'vortex' ? 16 : 17) && Math.hypot(b.vx, b.vy) < CATCH_SPEED[h.kind]);
}

/** Keeps a caught ball in its hole (`life` 0 → 1 over the hold; a vortex swirls it). */
export function holdBall(h: HoleDef, b: Ball, life: number, clock: number): void {
  if (h.kind === 'vortex') { const a = clock * 14; b.x = h.x + Math.cos(a) * 10 * (1 - life); b.y = h.y + Math.sin(a) * 10 * (1 - life); }
  else { b.x = h.x; b.y = h.y; }
  b.vx = 0; b.vy = 0;
}

/** Sends a held ball on: a wormhole moves it to its exit, a vortex flings it, the others kick it out. */
export function releaseBall(h: HoleDef, b: Ball): void {
  if (h.kind === 'wormhole' && h.to) {
    b.x = h.to[0]; b.y = h.to[1]; b.vx = between(-80, 80); b.vy = 150;
    return;
  }
  if (h.kind === 'vortex') {
    const a = -Math.PI * (0.15 + Math.random() * 0.7);
    b.vx = Math.cos(a) * 950; b.vy = Math.sin(a) * 950;
  } else {
    const [ex, ey] = h.eject ?? [0, -600];
    b.vx = ex + between(-40, 40); b.vy = ey;
  }
}

/** The ramp a fast ball reaching the top of its lane starts to ride, or null. */
export function rampToRide(def: TableDef, b: Ball): Ride | null {
  const i = def.ramps.findIndex(({ lane: l }) => b.x > l.x0 + 4 && b.x < l.x1 - 4 && b.y < l.top + 50 && b.y > l.top - 10 && b.vy < -380);
  return i < 0 ? null : { r: i, s: 0, v: clamp(-b.vy, 900, 1500) };
}

/** Cumulative lengths along each ramp's path. */
export function pathLengths(paths: Pt[][]): number[][] {
  return paths.map((p) => {
    const len = [0];
    for (let k = 1; k < p.length; k++) len.push(len[k - 1] + Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]));
    return len;
  });
}

/** Moves a riding ball along its ramp; returns true when it has reached the end. */
export function rideAdvance(r: Ride, pts: Pt[], len: number[], b: Ball, dt: number): boolean {
  r.v = Math.max(650, r.v - 250 * dt);
  r.s += r.v * dt;
  let i = 1;
  while (i < len.length - 1 && len[i] < r.s) i++;
  const f = clamp((r.s - len[i - 1]) / Math.max(1e-6, len[i] - len[i - 1]), 0, 1);
  b.x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f;
  b.y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f;
  return r.s >= len[len.length - 1];
}

/** Drops the ball off the end of its ramp with the ramp's exit velocity. */
export function rideExit(def: TableDef, r: Ride, pts: Pt[], b: Ball): void {
  const [x, y] = pts[pts.length - 1], [ex, ey] = def.ramps[r.r].exit;
  b.x = x; b.y = y + 4; b.vx = ex; b.vy = ey;
}
