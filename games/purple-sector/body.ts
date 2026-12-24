// Purple Sector: a car as a free body (Adaptive and online): its four corners against the barriers, with
// the speed, the angle and the corner that touches deciding how it bounces and turns, and the slide after
// a hard hit until the tyres grip again. Track frame: u along the road, d to the left; a growing heading
// turns left.
import { G, clamp, wrapPi } from './defs';
import type { Car } from './race';
import type { Track } from './track';

/** Corners from the middle of the car, and its inertia per unit of mass (m²). */
export const NOSE = 2.72, TAIL = -2.6, SIDE = 0.95, INERTIA = 2.6;
/** Hits below this speed are a scrape along the barrier. */
const SCRAPE = 4.5;

export interface Touch { corner: number; /** Speed into the barrier at that corner. */ hit: number; /** Head on (else the car's side takes it). */ nose: boolean; hard: boolean }

/** Keeps a car inside the barriers; what it touched, if it moved into it. */
export function barrier(c: Car, tr: Track): Touch | null {
  const th = tr.heading(c.s), e = wrapPi(c.h - th), ce = Math.cos(e), se = Math.sin(e); let pen = 0, at = -1, side = 1;
  for (let i = 0; i < 4; i++) { const l = i < 2 ? NOSE : TAIL, w = i % 2 ? -SIDE : SIDE, d = c.d + l * se + w * ce, q = Math.abs(d) - tr.read(d > 0 ? tr.wallL : tr.wallR, c.s + l * ce - w * se) + 0.12; if (q > pen) { pen = q; at = i; side = d > 0 ? 1 : -1; } }
  if (at < 0) return null;
  const nx = Math.cos(th) * side, nz = -Math.sin(th) * side; c.x -= nx * pen; c.z -= nz * pen; c.d -= side * pen;
  const rel = wrapPi(c.dir - th); let u = c.v * Math.cos(rel), d = c.v * Math.sin(rel), w = c.loose > 0 || c.out ? c.spinV : 0;
  const l = at < 2 ? NOSE : TAIL, b = at % 2 ? -SIDE : SIDE, A = l * ce - b * se, B = l * se + b * ce, hit = side * (d + w * A); if (hit <= 0) return null;
  const hard = hit > SCRAPE || c.loose > 0 || c.out;
  if (!hard) { d = -side * hit * 0.12; u *= 1 - clamp(hit * 0.014, 0.004, 0.3); }
  else {
    const J = (1.2 * hit) / (1 + (A * A) / INERTIA); d -= side * J; w -= (side * J * A) / INERTIA;
    const uc = u - w * B, f = Math.sign(uc) * Math.min(0.34 * J, Math.abs(uc) * 0.5); u -= f; w += (B * f) / INERTIA;
    c.spinV = clamp(w, -7, 7); if (!c.out) c.loose = Math.max(c.loose, clamp(0.2 + hit * 0.05, 0.3, 1.2));
  }
  const back = !hard && c.v < 0, sp = Math.hypot(u, d); c.dir = wrapPi(th + Math.atan2(d, u) + (back ? Math.PI : 0)); c.v = back ? -sp : sp;
  if (!hard) c.h = c.dir + clamp(wrapPi(c.h - c.dir), -0.25, 0.25) * 0.5;
  return { corner: at, hit, nose: at < 2 && Math.abs(se) > 0.75, hard };
}

/** Sends a car into a slide. */
export function spill(c: Car, spin: number, sec: number): void { if (c.v < 0) { c.v = -c.v; c.dir = wrapPi(c.dir + Math.PI); } c.spinV = clamp((c.loose > 0 ? c.spinV : 0) + spin, -7, 7); c.loose = Math.max(c.loose, sec); }

/** One step of the slide. True when the car is back in the driver's hands. */
export function slide(c: Car, dt: number, brake: number, grip: number, soft: number): boolean {
  const off = wrapPi(c.h - c.dir), sl = Math.sin(off), sp = clamp(c.v / 30, 0, 1);
  // the tail wants to follow the nose, less so the further it is round
  c.spinV += -sl * 8 * sp * dt; c.spinV *= Math.exp(-(1.7 + (1 - sp) * 5) * dt); c.h = wrapPi(c.h + c.spinV * dt);
  const dec = G * grip * (0.22 + 0.95 * Math.abs(sl) + brake * 0.7 * (1 - Math.abs(sl))) + soft + (c.out ? 5 : 0); c.v = Math.max(0, c.v - dec * dt);
  c.x += Math.sin(c.dir) * c.v * dt; c.z += Math.cos(c.dir) * c.v * dt; c.loose -= dt; c.ax = -dec; c.ay = 0; c.slip = clamp(Math.abs(sl) + 0.25, 0, 1) * clamp(c.v / 8, 0, 1); c.spin = 0;
  if (c.out) return false; const slow = c.v < 3.5; if (c.loose > 0 || !(slow || (Math.abs(sl) < 0.32 && Math.cos(off) > 0 && Math.abs(c.spinV) < 1.6))) { if (c.loose <= 0) c.loose = 0.02; return false; }
  c.loose = 0; c.spinV = 0; if (slow) { c.v *= Math.cos(off); c.dir = c.h; } return true;
}
