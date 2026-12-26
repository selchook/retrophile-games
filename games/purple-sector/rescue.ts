// Purple Sector: what a rival does with a car that has got away from it. It is a person at the wheel, not
// a rail: a moment to react, then either the slide is caught (the front wheels turned to where the car
// goes, a little brake) or, once it is round too far, both feet on the brake until it stands. After that it
// looks who is coming, turns the car round if it must, crawls back to the edge of the road and drives on.
// Who cannot get going again (stuck in the gravel, too much bent) is out of the race.
import { LOCK, adrift, held, roll, type Hands } from './body';
import { clamp, smooth, wrapPi } from './defs';
import { bentMost } from './damage';
import type { Car } from './race';
import type { Track } from './track';

/** save: 0 driving on the lap, 1 sliding, 2 standing and looking, 3 on the way back, 4 backing out. */
const go = (c: Car, state: number): void => { c.save = state; c.saveT = 0; };
/** The turn of the front wheels that leads to a point of the lap. */
function aim(c: Car, tr: Track, far: number, d: number): { want: number; turn: number } { const p = tr.point(c.s + far, d), dx = p.x - c.x, dz = p.z - c.z, want = wrapPi(Math.atan2(dx, dz) - c.h); return { want, turn: Math.atan((2 * 3.34 * Math.sin(want)) / Math.max(5, Math.hypot(dx, dz))) }; }
/** Is anybody about to come past here at speed? */
function traffic(c: Car, tr: Track, cars: Car[]): boolean { for (const o of cars) { if (o === c || o.mode === 'pit' || o.gone || o.v < 14) continue; const ds = tr.diff(o.s, c.s); if (ds > -4 && ds < 10 + o.v * 2.4) return true; } return false; }

/** Where the car wants to be on the road, kept out of the cars that are beside it. */
function lane(c: Car, tr: Track, cars: Car[], d: number): number { let lo = -99, hi = 99; for (const o of cars) { if (o === c || o.mode === 'pit' || o.gone) continue; const ds = tr.diff(c.s, o.s); if (ds < -7.5 || ds > 8 + Math.max(0, c.v - o.v) * 0.8) continue; if (o.d > c.d) hi = Math.min(hi, o.d - 2.8); else lo = Math.max(lo, o.d + 2.8); } return lo > hi ? (lo + hi) / 2 : clamp(d, lo, hi); }

/** The driver's hands and feet for this step, or null: this race is over for them. `lim`: the speed the road allows here. */
export function gather(c: Car, tr: Track, cars: Car[], lim: number, dt: number, rnd: () => number): Hands | null {
  const skill = c.who.skill, off = wrapPi(c.h - c.dir), v = c.v, w = c.spinV - tr.read(tr.k, c.s) * v, over = Math.abs(c.d) - tr.hw, h: Hands = { turn: c.steer * LOCK, gas: 0, brake: 0 }; c.saveT += dt;
  // the wheels are locked, or the driver is still being thrown about
  if (c.numb > 0) { c.numb -= dt; h.brake = 1; return h; }
  if (c.save <= 1) {
    if (v < 2.4 && Math.abs(c.spinV) < 0.7) { go(c, 2); c.wait = 0.35 + rnd() * 1.1 + (1 - skill) * 0.7; h.brake = 1; return h; }
    if (c.saveT < 0.1 + (1 - skill) * 0.16) { h.brake = 0.2; return h; }
    if (Math.abs(off) > 0.62 + 0.4 * skill || Math.abs(w) > 2.1 + skill * 1.2) { h.brake = 1; return h; }
    // caught: the front wheels follow the slide, and a little of them leads back to the road
    const side = tr.hw - 1.5, a = aim(c, tr, 9 + v * 0.55, lane(c, tr, cars, clamp(tr.read(tr.line, c.s + 9 + v * 0.55), -side, side))), calm = 1 - smooth(0.06, 0.4, Math.abs(off) + Math.abs(w) * 0.2);
    h.turn = clamp(roll(c) + a.turn * (0.35 + 1.25 * calm), -LOCK, LOCK); const fast = v - lim * (over > 0.3 ? 0.55 : 0.97); h.brake = fast > 0 ? clamp(fast / 6, 0.1, 0.25 + 0.5 * calm) : 0; h.gas = fast < -2 ? 0.7 * calm : 0; return h;
  }
  if (c.save === 2) { h.brake = 1; c.wait -= dt; if (c.wait > 0 || (c.saveT < 9 && traffic(c, tr, cars))) return h; if (bentMost(c.parts) > 0.8 || (over > 0.6 && tr.def.trap === 'gravel' && c.tries === 0 && rnd() < 0.16)) return null; go(c, 3); c.slipSide = 0; return h; }
  if (c.save === 4) { h.gas = -1; h.turn = -c.slipSide * LOCK; if (c.saveT > 1.7) { go(c, 3); } return h; }
  // on the way back: along the edge first, the line after that
  const edge = tr.hw - 1.7, out = over > -1.2, far = 11 + v * 0.8, a = aim(c, tr, far, lane(c, tr, cars, out ? Math.sign(c.d) * edge : clamp(c.d * 0.6 + tr.read(tr.line, c.s + far) * 0.4, -edge, edge))), wide = Math.abs(a.want);
  if (wide > 1.1) { if (!c.slipSide) c.slipSide = Math.sign(a.want) || 1; h.turn = c.slipSide * LOCK; h.gas = v < 5.5 ? 0.85 : v < 8 ? 0.45 : 0; h.brake = v > 9.5 ? 0.5 : 0; }
  else { c.slipSide = Math.sign(a.want) || 1; const top = wide > 0.5 ? 8 : out ? 12 : wide < 0.3 ? lim * 0.8 : 15; h.turn = clamp(a.turn * 1.15 + roll(c) * 0.5, -LOCK, LOCK); h.gas = v < top ? 0.8 : 0; h.brake = v > top + 3 ? 0.4 : 0; }
  // cold tyres and a turned wheel: no more throttle than the rear tyres take, and none while the tail steps out
  const most = Math.atan(37 / Math.max(25, v * v)); h.turn = clamp(h.turn, Math.min(0, roll(c)) - most, Math.max(0, roll(c)) + most);
  h.gas *= clamp(1 - (0.5 * Math.abs(h.turn)) / LOCK, 0.4, 1) * (Math.abs(off) > 0.2 && v > 6 ? 0.3 : 0.62);
  if (v > 13 && Math.abs(off) > 0.9) go(c, 1);
  // no way on: back a little and try again; four times, or too long, and that was it
  c.wait = v < 0.7 ? c.wait + dt : 0; if (c.wait > 0.9) { c.tries++; c.wait = 0; go(c, 4); } if (c.tries > 4 || c.saveT > 16) return null; return h;
}
/** On the road, pointing along it, rolling and in hand: the lap can have the car back. */
export function rejoined(c: Car, tr: Track): boolean { return c.save !== 2 && c.save !== 4 && c.numb <= 0 && c.v > 9 && Math.abs(c.d) < tr.hw - 0.4 && Math.abs(wrapPi(c.h - tr.heading(c.s))) < 0.15 && held(c, tr); }
/** Half the width of road a car takes up, however it stands. */
export const breadth = (c: Car, tr: Track): number => { if (!adrift(c)) return 0.98; const e = wrapPi(c.h - tr.heading(c.s)); return 0.95 * Math.abs(Math.cos(e)) + 2.7 * Math.abs(Math.sin(e)); };
