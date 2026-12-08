import { FOOT_Y, STEP, type Craft, type Pad } from './sim';

// The attract mode's autopilot (demo.ts): it picks a pad, flies over it while staying clear of the
// ridges on the way, kills its drift against the wind and settles down slow and upright. It only
// turns the module and fires the engine, as a player does; the rules are sim.ts. A little aiming
// error of its own (`err`) means it misses now and then.

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** The pad the bot goes for: mostly the wide x2, now and then a richer one; only pads `seen` passes when any does. */
export function choosePad(pads: Pad[], seen: (p: Pad) => boolean = () => true): Pad {
  const shown = pads.filter(seen);
  const byWidth = [...(shown.length ? shown : pads)].sort((a, b) => b.x1 - b.x0 - (a.x1 - a.x0));
  return Math.random() < 0.6 ? byWidth[0] : byWidth[1 + Math.floor(Math.random() * (byWidth.length - 1))] ?? byWidth[0];
}

/** The bot's memory between decisions: the engine's duty-cycle accumulator. */
export interface PilotState { acc: number }

/**
 * One decision: how to turn (-1..1) and whether to fire, to reach `pad` (its centre + `err` px). It
 * works out the push it wants (sideways against its drift and the wind, upward against gravity and
 * its sink rate), leans the module that way and fires in pulses whose share of the time gives that
 * push on average, since the engine is only ever on or off.
 */
export function fly(c: Craft, pts: number[], pad: Pad, gravity: number, wind: number, err: number, st: PilotState, dt: number): { rot: number; thrust: boolean } {
  const tx = (pad.x0 + pad.x1) / 2 + err;
  const dx = tx - c.x;
  const half = (pad.x1 - pad.x0) / 2;
  const feet = c.y + FOOT_Y;
  const alt = pad.y - feet;
  // the highest ground between the module and the pad (and a little beyond it)
  const a = Math.max(0, Math.floor((Math.min(c.x, tx) - 60) / STEP)), b = Math.min(pts.length - 1, Math.ceil((Math.max(c.x, tx) + 60) / STEP));
  let top = Infinity;
  for (let i = a; i <= b; i++) top = Math.min(top, pts[i]);
  const clear = top - feet;
  const over = Math.abs(dx) < half;

  const vxDes = clamp(dx * 0.8, -140, 140);
  // descend fast when high and over the pad, slow at the end; far off, hold clear of the ridges
  const vyDes = over || clear > 160 ? clamp(14 + Math.sqrt(Math.max(0, alt) * 60), 14, 150) : clamp((clear - 90) * 0.5, -30, 70);
  const ax = clamp((vxDes - c.vx) * 1.6 - wind, -110, 110);
  const ay = clamp(gravity + (c.vy - vyDes) * 2.4, 0, 150);
  // it leans into the wind until the last few px, then stands up (140°/s) just before the feet touch
  const lim = alt < 10 ? 5 : 55;
  const angDes = clamp((Math.atan2(ax, Math.max(1, ay)) * 180) / Math.PI, -lim, lim);
  const rot = clamp((angDes - c.ang) / 10, -1, 1);
  const want = Math.min(1, Math.hypot(ax, ay) / 150) * (Math.abs(angDes - c.ang) < 20 ? 1 : 0.4);
  st.acc += want * dt;
  const thrust = st.acc >= dt * 0.5 || c.vy > vyDes + 25;
  if (thrust) st.acc -= dt;
  st.acc = clamp(st.acc, -dt, dt * 2);
  return { rot, thrust };
}
