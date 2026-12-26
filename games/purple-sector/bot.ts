// Purple Sector: a driver for the player's own car (its pedals and its wheel, not the lap rails): the
// headless checks and the browser tests drive with it.
import { CAR, clamp, latLimit, lerp, tyreGrip, wrapPi } from './defs';
import { gripLeft, pull } from './damage';
import type { Car, Input, Session } from './race';

/** skill 1 drives close to the car's limit, 0.8 is a careful player. */
export function botInput(s: Session, skill = 0.95, boost = true): Input {
  const c = s.me, t = s.track, v = Math.max(4, c.v), grip = tyreGrip(c.tyre, c.wear, s.wet) * lerp(1, s.trim.rain, s.wet) * (c.damage > 0 ? gripLeft(c.parts, v) : 1);
  // the lanes that are free: cars alongside close them, a slower one ahead is passed where there is room, or followed
  const room = t.hw - 1.2, line = t.read(t.line, c.s + v * 0.09); let lo = -room, hi = room, block: Car | null = null, gap = Infinity;
  for (const o of s.cars) { if (o === c || o.mode === 'pit' || o.gone) continue; const ds = t.diff(c.s, o.s); if (ds > -6.5 && ds < 6.6 + Math.max(0, v - o.v) * 0.3) { if (o.d > c.d) hi = Math.min(hi, o.d - 2.5); else lo = Math.max(lo, o.d + 2.5); } else if (ds > 0 && ds < 12 + Math.max(4, (v - o.v) * 2.2) && ds < gap && Math.abs(o.d - c.d) < 2.7) { gap = ds; block = o; } }
  let want = clamp(line, Math.min(lo, hi), Math.max(lo, hi)), side = want === line ? 0 : 1, follow = Infinity;
  if (block) { const l = block.d + 2.9, r = block.d - 2.9, fl = l <= hi && l >= lo, fr = r <= hi && r >= lo; if (fl || fr) { want = fl && (!fr || Math.abs(l - c.d) < Math.abs(r - c.d)) ? l : r; side = 1; } if ((!fl && !fr) || (gap < 9 && Math.abs(block.d - c.d) < 2)) follow = Math.max(2, Math.max(0, block.v) + (gap - 7.5) * 1.4); }
  // follow the line (or a lane beside it): its curvature, plus a pull back to it
  const at = c.s + v * 0.09, d = side ? want : line, e1 = clamp(d - c.d, -2, 2), slope = side ? 0 : ((t.read(t.line, at + 4) - t.read(t.line, at - 4)) / 8) * v, dd = Math.sin(wrapPi(c.dir - t.heading(c.s))) * v;
  const k = (side ? t.read(t.k, at) : t.read(t.lk, at)) + (e1 * 5 + (slope - dd) * 4.2) / (v * v), full = Math.min(CAR.lock * 1.15, (latLimit(v, grip, s.trim.down) * 1.1) / (v * v));
  const lim = Math.min(s.paceAt(c.s + v * 0.12, grip * skill * skill), s.paceAt(c.s, grip * skill * skill), follow), e = v - lim;
  return { steer: clamp(-k / full + (c.damage > 0 ? pull(c.parts) : 0), -1, 1), gas: e < -0.4 ? 1 : e < 0.3 ? 0.5 : 0, brake: e > 0.3 ? clamp(e / 1.8, 0.2, 1) : 0, boost: boost && c.battery > 0.3 && Math.abs(t.read(t.lk, c.s + v)) < 0.003 };
}
