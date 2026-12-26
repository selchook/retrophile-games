// Purple Sector: a car as a free body. Whenever a hit has taken it out of its driver's hands (and until
// they have it back) it is a mass on four tyres: each tyre has its own load, its own piece of road, grass
// or gravel under it and its own slip, and what the four of them push is all that moves the car. Two cars
// meet as two solid boxes: where they touch, how fast and at what angle decides what each of them does.
// The same for the player and the rivals. Track frame: u along the road, d to the left; a growing heading
// turns left. A push F at the arm r from the middle turns a car by F.x·r.z − F.z·r.x.
import { CAR, G, clamp, smooth, tyreGrip, wrapPi } from './defs';
import type { Car } from './race';
import type { Track } from './track';

/** Corners from the middle of the car, and its inertia per unit of mass (m²). */
export const NOSE = 2.72, TAIL = -2.6, SIDE = 0.95, INERTIA = 2.1;
/** The axles, half the track, how high the weight sits. */
const FRONT = 1.72, REAR = -1.62, HALF = 0.79, HIGH = 0.3, BASE = FRONT - REAR;
/** How far the front wheels turn, in radians. */
export const LOCK = 0.36;
/** Hits below this speed are a scrape along the barrier. */
const SCRAPE = 4.5;
const FALL = 9.81;

/** Is the car a free body at present? */
export const adrift = (c: Car): boolean => c.loose > 0 || c.out;

// ------------------------------------------------------------------ motion, whoever moves the car

/** Speed over the ground and turn rate. */
export interface Kin { vx: number; vz: number; w: number }
/** A car's motion, whichever way it is driven just now (on the lap, by hand, sliding, from the other screen). */
export function kin(c: Car, tr: Track, out: Kin): Kin {
  if (!adrift(c) && (c.net || c.mode === 'ai')) { const h = tr.heading(c.s), s = Math.sin(h), k = Math.cos(h), side = c.net ? c.net.dv : c.dv; out.vx = s * c.v + k * side; out.vz = k * c.v - s * side; out.w = tr.read(tr.k, c.s) * c.v + (c.net ? c.net.w : 0); return out; }
  out.vx = Math.sin(c.dir) * c.v; out.vz = Math.cos(c.dir) * c.v; out.w = adrift(c) ? c.spinV : Math.abs(c.v) > 3 ? c.ay / c.v : 0; return out;
}
/** Hands a motion to a car as a free body. */
function set(c: Car, vx: number, vz: number, w: number): void { const v = Math.hypot(vx, vz); if (v > 1e-4) c.dir = Math.atan2(vx, vz); c.v = v; c.spinV = clamp(w, -9, 9); }
/** Out of the driver's hands: `c` goes on as a free body for at least `sec`. */
export function free(c: Car, k: Kin, sec: number): void { set(c, k.vx, k.vz, k.w); c.loose = Math.max(c.loose, sec); c.yaw = 0; if (c.mode === 'ai' && c.save !== 1) { c.save = 1; c.saveT = 0; } }

/** A shock through the springs: how the body is thrown up, rolled (left side up) and pitched (nose up). */
export function jolt(c: Car, up: number, roll: number, pitch: number): void { const b = c.bob; b.upV = Math.min(3.2, Math.max(b.upV, up)); b.rollV = clamp(b.rollV + roll, -3, 3); b.pitchV = clamp(b.pitchV + pitch, -2.4, 2.4); }
/** The springs after a shock: the car comes down on its wheels and settles. */
export function settle(c: Car, dt: number): void {
  const b = c.bob; if (b.up || b.upV) { b.upV -= FALL * dt; b.up += b.upV * dt; if (b.up <= 0) { const hit = -b.upV; b.up = 0; b.upV = hit > 1.1 ? hit * 0.22 : 0; b.pitchV -= hit * 0.12; } }
  if (!b.roll && !b.rollV && !b.pitch && !b.pitchV) return;
  const loose = b.up > 0.02 ? 0.25 : 1; b.rollV += (-b.roll * 260 - b.rollV * 11) * loose * dt; b.pitchV += (-b.pitch * 230 - b.pitchV * 10) * loose * dt; b.roll = clamp(b.roll + b.rollV * dt, -0.3, 0.3); b.pitch = clamp(b.pitch + b.pitchV * dt, -0.22, 0.22);
  if (Math.abs(b.roll) + Math.abs(b.pitch) < 2e-4 && Math.abs(b.rollV) + Math.abs(b.pitchV) < 3e-3) b.roll = b.rollV = b.pitch = b.pitchV = 0;
}

// ------------------------------------------------------------------ two cars

/** Where two cars touch: a point, the way from the first to the second, how deep. */
export interface Meet { x: number; z: number; nx: number; nz: number; deep: number }
const MID = (NOSE + TAIL) / 2, LONG = (NOSE - TAIL) / 2;
const poly: number[][] = [[], []];
/** Do two cars overlap? As solid boxes, whatever way they point. */
export function meet(a: Car, b: Car, out: Meet): boolean {
  const as = Math.sin(a.h), ac = Math.cos(a.h), bs = Math.sin(b.h), bc = Math.cos(b.h), ax = a.x + as * MID, az = a.z + ac * MID, bx = b.x + bs * MID, bz = b.z + bc * MID, dx = bx - ax, dz = bz - az;
  if (dx * dx + dz * dz > 32) return false; out.deep = Infinity;
  const c = Math.abs(as * bs + ac * bc), s = Math.abs(as * bc - ac * bs);
  for (let i = 0; i < 4; i++) {
    const nx = i === 0 ? as : i === 1 ? ac : i === 2 ? bs : bc, nz = i === 0 ? ac : i === 1 ? -as : i === 2 ? bc : -bs, own = i % 2 ? SIDE : LONG, other = i % 2 ? LONG * s + SIDE * c : LONG * c + SIDE * s;
    const gap = dx * nx + dz * nz, deep = own + other - Math.abs(gap); if (deep <= 0) return false; if (deep < out.deep) { out.deep = deep; const q = gap < 0 ? -1 : 1; out.nx = nx * q; out.nz = nz * q; }
  }
  // the middle of what they share: the second box cut by the four sides of the first
  let p = poly[0], q = poly[1]; p.length = 0; for (const [l, w] of [[LONG, SIDE], [LONG, -SIDE], [-LONG, -SIDE], [-LONG, SIDE]]) p.push(bx + bs * l + bc * w, bz + bc * l - bs * w);
  for (let i = 0; i < 4 && p.length; i++) {
    const g = i < 2 ? 1 : -1, nx = (i % 2 ? ac : as) * g, nz = (i % 2 ? -as : ac) * g, lim = i % 2 ? SIDE : LONG, n = p.length; q.length = 0;
    for (let j = 0; j < n; j += 2) { const x0 = p[j], z0 = p[j + 1], x1 = p[(j + 2) % n], z1 = p[(j + 3) % n], d0 = (x0 - ax) * nx + (z0 - az) * nz - lim, d1 = (x1 - ax) * nx + (z1 - az) * nz - lim; if (d0 <= 0) q.push(x0, z0); if (d0 < 0 !== d1 < 0) { const k = d0 / (d0 - d1); q.push(x0 + (x1 - x0) * k, z0 + (z1 - z0) * k); } }
    const t = p; p = q; q = t;
  }
  if (!p.length) return false; out.x = out.z = 0; for (let j = 0; j < p.length; j += 2) { out.x += p[j]; out.z += p[j + 1]; } out.x /= p.length / 2; out.z /= p.length / 2; return true;
}

/** What a hit does: the speed they closed at, the push between them (per unit of mass), and how fast they slid along each other. */
export interface Knock { hit: number; push: number; rub: number }
/** Two moving boxes part: the push at the point of touch, with the friction of bodywork (or of two tyres) along it. Changes both motions. */
export function part(a: Car, b: Car, m: Meet, ka: Kin, kb: Kin, out: Knock): boolean {
  const rx = m.x - a.x, rz = m.z - a.z, sx = m.x - b.x, sz = m.z - b.z, tx = m.nz, tz = -m.nx;
  const ux = kb.vx + kb.w * sz - ka.vx - ka.w * rz, uz = kb.vz - kb.w * sx - ka.vz + ka.w * rx, vn = ux * m.nx + uz * m.nz, vt = ux * tx + uz * tz; if (vn >= 0) return false;
  const an = m.nx * rz - m.nz * rx, bn = m.nx * sz - m.nz * sx, at = tx * rz - tz * rx, bt = tx * sz - tz * sx, hit = -vn;
  // carbon crushes: a tap springs back a little, a hard hit hardly at all; wheels that meet grip each other
  const spring = 0.32 - 0.22 * smooth(1, 12, hit), wheels = Math.abs(m.nx * Math.cos(a.h) - m.nz * Math.sin(a.h)) > 0.8 ? 0.42 : 0.3;
  const J = ((1 + spring) * hit) / (2 + (an * an + bn * bn) / INERTIA), T = clamp(-vt / (2 + (at * at + bt * bt) / INERTIA), -wheels * J, wheels * J), px = m.nx * J + tx * T, pz = m.nz * J + tz * T;
  ka.vx -= px; ka.vz -= pz; ka.w -= (px * rz - pz * rx) / INERTIA; kb.vx += px; kb.vz += pz; kb.w += (px * sz - pz * sx) / INERTIA; out.hit = hit; out.push = J; out.rub = Math.abs(vt); return true;
}

// ------------------------------------------------------------------ the barrier

export interface Touch { corner: number; /** Speed into the barrier at that corner. */ hit: number; /** Head on (else the car's side takes it). */ nose: boolean; /** Tail first. */ tail: boolean; hard: boolean }

/** Keeps a car inside the barriers; what it touched, if it moved into it. */
export function barrier(c: Car, tr: Track): Touch | null {
  const th = tr.heading(c.s), e = wrapPi(c.h - th), ce = Math.cos(e), se = Math.sin(e); let pen = 0, at = -1, side = 1;
  for (let i = 0; i < 4; i++) { const l = i < 2 ? NOSE : TAIL, w = i % 2 ? -SIDE : SIDE, d = c.d + l * se + w * ce, q = Math.abs(d) - tr.read(d > 0 ? tr.wallL : tr.wallR, c.s + l * ce - w * se) + 0.12; if (q > pen) { pen = q; at = i; side = d > 0 ? 1 : -1; } }
  if (at < 0) return null;
  const nx = Math.cos(th) * side, nz = -Math.sin(th) * side; c.x -= nx * pen; c.z -= nz * pen; c.d -= side * pen;
  const rel = wrapPi(c.dir - th), was = adrift(c); let u = c.v * Math.cos(rel), d = c.v * Math.sin(rel), w = was ? c.spinV : 0;
  const l = at < 2 ? NOSE : TAIL, b = at % 2 ? -SIDE : SIDE, A = l * ce - b * se, B = l * se + b * ce, hit = side * (d + w * A); if (hit <= 0) return null;
  const hard = hit > SCRAPE || was;
  if (!hard) { d = -side * hit * 0.12; u *= 1 - clamp(hit * 0.014, 0.004, 0.3); }
  else {
    const J = (1.2 * hit) / (1 + (A * A) / INERTIA); d -= side * J; w -= (side * J * A) / INERTIA;
    const uc = u - w * B, f = Math.sign(uc) * Math.min(0.34 * J, Math.abs(uc) * 0.5); u -= f; w += (B * f) / INERTIA;
    if (!c.out && hit > 2) c.loose = Math.max(c.loose, clamp(0.2 + hit * 0.04, 0.25, 0.9)); if (hit > 3) jolt(c, hit > 9 ? hit * 0.05 : 0, (b > 0 ? 1 : -1) * hit * 0.05, (at < 2 ? 1 : -1) * hit * 0.035);
  }
  const back = !hard && c.v < 0, sp = Math.hypot(u, d); c.dir = wrapPi(th + Math.atan2(d, u) + (back ? Math.PI : 0)); c.v = back ? -sp : sp; if (hard) c.spinV = clamp(w, -9, 9);
  if (!hard) c.h = c.dir + clamp(wrapPi(c.h - c.dir), -0.25, 0.25) * 0.5;
  return { corner: at, hit, nose: at < 2 && Math.abs(se) > 0.75, tail: at > 1 && Math.abs(se) > 0.75, hard };
}

/** Sends a car into a slide of its own making: `spin` (rad/s) on top of its motion. */
export function spill(c: Car, tr: Track, spin: number, sec: number): void { const k = kin(c, tr, { vx: 0, vz: 0, w: 0 }); k.w += spin; free(c, k, sec); }

// ------------------------------------------------------------------ four tyres

/** What the driver does with a car that slides: the front wheels' angle (left positive), the throttle (negative: reverse), the brake. */
export interface Hands { turn: number; gas: number; brake: number }
export interface Road { wet: number; /** Grip on top of the tyres'. */ grip: number; power: number; /** Share of the downforce the car is set up with. */ down: number }

/** The direction the front axle really moves in, seen from the car: front wheels turned there roll without a push. */
export function roll(c: Car): number { const off = wrapPi(c.dir - c.h), u = c.v * Math.cos(off), d = c.v * Math.sin(off) + c.spinV * FRONT; return Math.atan2(d, Math.max(1.5, Math.abs(u))) * (u < 0 ? -1 : 1); }

const sat = (a: number): number => { const q = Math.sin(1.5 * Math.atan(11 * Math.abs(a))); return a < 0 ? -q : q; };
/** One step of a free body. The caller puts it back on the lap (its s and d) afterwards. */
export function coast(c: Car, tr: Track, h: Hands, r: Road, dt: number): void {
  const p = c.parts, th = tr.heading(c.s), e = wrapPi(c.h - th), ce = Math.cos(e), se = Math.sin(e), off = wrapPi(c.dir - c.h), co = Math.cos(off), so = Math.sin(off), v = c.v, u = v * co, d = v * so, w = c.spinV, trap = tr.def.trap;
  // the wings press a car down only when the air comes from in front
  const wind = Math.max(0, co) * u, load = CAR.mu + CAR.aero * r.down * wind * wind, air = c.bob.up > 0.03 ? 0 : 1, rubber = tyreGrip(c.tyre, c.wear, r.wet) * r.grip * air;
  let fl = 0, fs = 0, turn = 0, slid = 0, off_ = 0;
  for (let i = 0; i < 4; i++) {
    const front = i < 2, l = front ? FRONT : REAR, b = i % 2 ? -HALF : HALF, D = c.d + l * se + b * ce, over = Math.abs(D) - tr.hw, out = smooth(-0.1, 0.5, over); if (over > 0) off_++;
    const share = clamp(1 + (front ? -1 : 1) * ((c.ax * HIGH) / (G * BASE)) * 1.6 + (i % 2 ? 1 : -1) * ((c.ay * HIGH) / (G * 2 * HALF)) * 0.5, 0.25, 1.75), ground = 1 - out * (trap === 'tarmac' ? 0.12 : trap === 'grass' ? (r.wet > 0.3 ? 0.68 : 0.55) : 0.42), bare = p.lost === i;
    let cap = (G * load * share * rubber * ground * (1 - p.air[i] * 0.4)) / 4; if (bare) cap = G * 0.1 * air;
    const steer = front ? h.turn + (i % 2 ? -1 : 1) * p.bent[i] * 0.12 : (i % 2 ? -1 : 1) * p.bent[i] * 0.07, cs = Math.cos(steer), sn = Math.sin(steer);
    // this tyre's own way over the ground, along it and across it
    const wu = u - w * b, wd = d + w * l, a = wu * cs + wd * sn, x = wd * cs - wu * sn, sp = Math.hypot(a, x);
    let ka = 0, kx = 0; const stop = bare ? 1 : Math.min(1, h.brake * (front ? 1.12 : 0.94) + p.air[i] * 0.06);
    if (bare || stop > 0.97) { const q = (cap * (bare ? 1 : 0.86)) / Math.max(sp, 0.9); ka = -a * q; kx = -x * q; }
    else {
      let push = -Math.sign(a) * stop * cap * 0.92 * Math.min(1, Math.abs(a) / 0.8); if (!front && h.gas) push += h.gas > 0 ? Math.min((CAR.power * r.power * h.gas) / Math.max(9, Math.abs(u)), G * 1.9) / 2 : h.gas * 3.2; else if (!h.gas && h.brake < 0.05) push -= Math.sign(a) * 0.3;
      const spin = Math.abs(push) > cap * 0.97, side = Math.sqrt(Math.max(0, 1 - (Math.min(Math.abs(push), cap * 0.97) / Math.max(0.01, cap)) ** 2)); ka = clamp(push, -cap * (spin ? 0.8 : 1), cap * (spin ? 0.8 : 1)); kx = -cap * (spin ? 0.42 : Math.max(0.3, side)) * sat(Math.atan2(x, Math.max(3.6, Math.abs(a)))); if (spin && !front) c.spin = Math.max(c.spin, 0.6);
    }
    // grass drags, gravel digs in: the more the wider the tyre is dragged across it
    if (over > 0 && sp > 0.02) { const cross = Math.abs(x) / Math.max(1, sp), drag = (air * out * (trap === 'tarmac' ? 0.4 + sp * 0.012 : trap === 'grass' ? 1.3 + sp * 0.045 + cross * 1.6 : 3.2 + sp * 0.12 + cross * 5.5) * Math.min(1, sp / 0.7)) / 4 / sp; ka -= a * drag; kx -= x * drag; }
    if (p.air[i] > 0) ka -= Math.sign(a) * p.air[i] * Math.min(1, Math.abs(a)) * 0.6;
    slid += (cap > 0.5 && sp > 1.5 ? clamp(Math.abs(x) / Math.max(2, sp) * 1.6 + (stop > 0.97 ? 1 : 0), 0, 1) : 0) / 4; const F = ka * cs - kx * sn, S = ka * sn + kx * cs; fl += F; fs += S; turn += S * l - F * b;
  }
  // the air: a car side on is a wall in it, and its tail wants to stay behind
  const drag = CAR.drag * v * v * (1 + 1.6 * so * so); fl -= drag * co; fs -= drag * so; turn += 0.0011 * v * v * Math.sin(2 * off) * r.down;
  c.spinV = clamp(w + (turn / INERTIA) * dt, -9, 9) * Math.exp(-0.25 * dt); c.h = wrapPi(c.h + c.spinV * dt);
  const sh = Math.sin(c.h), ch = Math.cos(c.h), hill = G * tr.slope(c.s), vx = Math.sin(c.dir) * v + (sh * fl + ch * fs - Math.sin(th) * hill) * dt, vz = Math.cos(c.dir) * v + (ch * fl - sh * fs - Math.cos(th) * hill) * dt; set(c, vx, vz, c.spinV);
  if (c.v < 0.12 && Math.abs(c.spinV) < 0.12 && !h.gas) { c.v = 0; c.spinV = 0; }
  c.x += Math.sin(c.dir) * c.v * dt; c.z += Math.cos(c.dir) * c.v * dt; c.loose = Math.max(0.001, c.loose - dt);
  const k = 1 - Math.exp(-14 * dt); c.ax += (fl - c.ax) * k; c.ay += (fs - c.ay) * k; c.slip += (slid * clamp(c.v / 6, 0, 1) - c.slip) * k; c.ground = off_ > 1 ? 2 : off_ ? 1 : 0; c.steer += (clamp(h.turn / LOCK, -1, 1) - c.steer) * Math.min(1, dt * 16);
}

/** Is a sliding car back in hand? Its tyres hold, its nose points where it goes and it turns only as much as the bend. */
export function held(c: Car, tr: Track, tight = 1): boolean { const off = wrapPi(c.h - c.dir); return c.loose <= 0.002 && !c.out && c.bob.up < 0.02 && Math.abs(off) < 0.12 * tight && Math.abs(c.spinV - tr.read(tr.k, c.s) * c.v) < 0.4 * tight; }
