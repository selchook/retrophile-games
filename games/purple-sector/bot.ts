// Purple Sector: a driver for the player's own car (its pedals and its wheel, not the lap rails): the
// headless checks and the browser tests drive with it.
import { CAR, clamp, latLimit, lerp, tyreGrip, wrapPi } from './defs';
import { gripLeft, pull } from './damage';
import type { Input, Session } from './race';

/** skill 1 drives close to the car's limit, 0.8 is a careful player. */
export function botInput(s: Session, skill = 0.95, boost = true): Input {
  const c = s.me, t = s.track, v = Math.max(4, c.v), grip = tyreGrip(c.tyre, c.wear, s.wet) * lerp(1, s.trim.rain, s.wet) * (c.damage > 0 ? gripLeft(c.parts, v) : 1);
  let side = 0; for (const o of s.cars) { if (o === c || o.mode === 'pit' || o.gone) continue; const ds = t.diff(c.s, o.s); if (ds > -5 && ds < 8 + Math.max(4, (v - o.v) * 2.2) && Math.abs(o.d - c.d - side) < 2.6) side = o.d > 0 ? o.d - 2.9 - c.d : o.d + 2.9 - c.d; }
  // follow the line (or a lane beside it): its curvature, plus a pull back to it
  const at = c.s + v * 0.09, d = side ? clamp(c.d + side, -t.hw + 1.2, t.hw - 1.2) : t.read(t.line, at), e1 = d - c.d, slope = side ? 0 : ((t.read(t.line, at + 4) - t.read(t.line, at - 4)) / 8) * v, dd = Math.sin(wrapPi(c.dir - t.heading(c.s))) * v;
  const k = (side ? t.read(t.k, at) : t.read(t.lk, at)) + (e1 * 5 + (slope - dd) * 4.2) / (v * v), full = Math.min(CAR.lock * 1.15, (latLimit(v, grip, s.trim.down) * 1.1) / (v * v));
  const lim = Math.min(s.paceAt(c.s + v * 0.12, grip * skill * skill), s.paceAt(c.s, grip * skill * skill)), e = v - lim;
  return { steer: clamp(-k / full + (c.damage > 0 ? pull(c.parts) : 0), -1, 1), gas: e < -0.4 ? 1 : e < 0.3 ? 0.5 : 0, brake: e > 0.3 ? clamp(e / 1.8, 0.2, 1) : 0, boost: boost && c.battery > 0.3 && Math.abs(t.read(t.lk, c.s + v)) < 0.003 };
}
