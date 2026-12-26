// Purple Sector: what a crash breaks, on every car alike (in Easy the player's own car takes no harm).
// Five kinds of damage, always to the car: the front wing, the rear wing, a tyre that loses its air, a
// bent suspension and, after a very hard hit, a wheel that comes off and ends the race. Pure numbers: race.ts asks what
// a hit did and how the car drives now, the view and the HUD read the parts.
// Corners: 0 front left, 1 front right, 2 rear left, 3 rear right.
import { clamp, smooth } from './defs';

export interface Parts {
  /** 0 whole .. 1 gone; half of it hangs off from HALF_GONE. */
  wing: number;
  /** The side that touched first: 1 left, -1 right. */
  side: number;
  /** The rear wing: 0 whole .. 1 gone; it comes off at TAIL_GONE. */
  tail: number;
  /** Air lost per tyre, 0..1. */
  air: number[];
  /** How far each suspension is bent, 0..1. */
  bent: number[];
  /** The wheel that came off, -1 none. */
  lost: number;
}
export const newParts = (): Parts => ({ wing: 0, side: 1, tail: 0, air: [0, 0, 0, 0], bent: [0, 0, 0, 0], lost: -1 });
export const mend = (p: Parts): void => { p.wing = p.tail = 0; p.air.fill(0); p.bent.fill(0); p.lost = -1; };
export const HALF_GONE = 0.4, ALL_GONE = 0.85, TAIL_GONE = 0.6;
/** How far the wing is gone: 0 whole, 1 one half, 2 all of it. */
export const wingGone = (p: Parts): number => (p.wing >= ALL_GONE ? 2 : p.wing >= HALF_GONE ? 1 : 0);
/** left +1, right -1. */
export const sideOf = (corner: number): number => (corner % 2 ? -1 : 1);

export type Broke = 'wing' | 'tail' | 'flat' | 'bent' | 'wheel';
/** What a hit may do: everything, everything but a lost wheel (laps alone on the road), only the wing (two players online). */
export type Cap = 'all' | 'keep' | 'wing';
export interface Blow { corner: number; /** Speed of the hit at that corner, m/s. */ hit: number; /** `nose`: the front of the car; `wheel`: a wheel takes it; `tail`: from behind. */ on: 'nose' | 'wheel' | 'tail'; cap: Cap }

/** One hit: returns what broke just now (for the radio, the sounds and the bits that fly). */
export function strike(p: Parts, b: Blow, rnd: () => number): Broke[] {
  const out: Broke[] = [], front = b.corner < 2, was = wingGone(p), hit = b.hit;
  if (front && b.on !== 'tail') { if (p.wing < 0.05) p.side = sideOf(b.corner); p.wing = clamp(p.wing + Math.max(0, hit - 4) * (b.on === 'nose' ? 0.09 : 0.06), 0, 1); if (wingGone(p) > was) out.push('wing'); }
  if (b.cap === 'wing') return out;
  if (b.on === 'tail') { const had = p.tail; p.tail = clamp(had + Math.max(0, hit - 5) * 0.05, 0, 1); if (had < TAIL_GONE && p.tail >= TAIL_GONE) out.push('tail'); }
  const soft = b.on === 'wheel' ? 1 : b.on === 'nose' ? 0.5 : 0.35, chance = clamp((hit - 4.5) * 0.045, 0, 0.5) * soft;
  if (p.air[b.corner] === 0 && rnd() < chance) { p.air[b.corner] = 0.15; out.push('flat'); }
  const before = p.bent[b.corner], bend = Math.max(0, hit - 7) * 0.08 * soft; p.bent[b.corner] = clamp(before + bend, 0, 1);
  if (before < 0.2 && p.bent[b.corner] >= 0.2) out.push('bent');
  if (b.cap === 'keep') p.bent[b.corner] = Math.min(p.bent[b.corner], 0.85);
  else if (p.lost < 0 && p.bent[b.corner] >= 1 && hit > 9) { p.lost = b.corner; out.push('wheel'); }
  return out;
}
/** A punctured tyre goes on losing its air. */
export function leak(p: Parts, dt: number): void { for (let i = 0; i < 4; i++) if (p.air[i] > 0 && p.air[i] < 1) p.air[i] = Math.min(1, p.air[i] + dt / 7); }

const sum = (a: number[]): number => a[0] + a[1] + a[2] + a[3];
export const flat = (p: Parts): number => Math.max(p.air[0], p.air[1], p.air[2], p.air[3]);
export const bentMost = (p: Parts): number => Math.max(p.bent[0], p.bent[1], p.bent[2], p.bent[3]);
/** The share of the grip that is left: the wing matters at speed, a flat tyre everywhere. */
export const gripLeft = (p: Parts, v: number): number => (1 - p.wing * (0.04 + 0.16 * smooth(12, 70, v))) * (1 - p.tail * (0.03 + 0.2 * smooth(12, 70, v))) * (1 - Math.min(0.34, sum(p.air) * 0.24)) * (1 - Math.min(0.3, sum(p.bent) * 0.14));
/** The way the car pulls, in steering (1 = full lock, left positive). */
export function pull(p: Parts): number { let q = 0; for (let i = 0; i < 4; i++) q += sideOf(i) * (p.air[i] * 0.1 + p.bent[i] * 0.09) * (i < 2 ? 1 : 0.55); return q; }
/** Extra drag, m/s²: a flat tyre cannot be driven fast. */
export const extraDrag = (p: Parts, v: number): number => { const f = flat(p); return f * (0.8 + Math.max(0, v - 32)) + bentMost(p) * 0.5 + p.wing * v * 0.012; };
/** All of it in one number for the dash, 0..1. */
export const harm = (p: Parts): number => clamp(p.wing * 0.4 + p.tail * 0.4 + sum(p.air) * 0.3 + sum(p.bent) * 0.45 + (p.lost >= 0 ? 1 : 0), 0, 1);
/** Seconds the crew needs on top of the tyres: a new wing, a straight suspension. */
export const repair = (p: Parts): number => (p.wing > 0.1 ? 1.4 + p.wing * 1.6 : 0) + (p.tail > 0.1 ? 1 + p.tail * 2 : 0) + Math.min(4.5, sum(p.bent) * 4);
/** Worth a stop? */
export const needsPit = (p: Parts): boolean => p.wing >= HALF_GONE || p.tail >= TAIL_GONE || flat(p) > 0 || bentMost(p) > 0.35;

// ------------------------------------------------------------------ on the wire (online)

/** The parts as eight small numbers. */
export const packParts = (p: Parts): number[] => [Math.round(p.wing * 9) * (p.side < 0 ? -1 : 1), ...p.air.map((q, i) => Math.round(q * 9) * 10 + Math.round(p.bent[i] * 9)), p.lost, Math.round(p.tail * 9)];
export function unpackParts(a: number[], p: Parts): void {
  const n = (v: unknown, lo: number, hi: number): number => clamp(Math.round(Number(v) || 0), lo, hi), w = n(a[0], -9, 9);
  p.wing = Math.abs(w) / 9; p.side = w < 0 ? -1 : 1; for (let i = 0; i < 4; i++) { const q = n(a[1 + i], 0, 99); p.air[i] = Math.min(1, Math.floor(q / 10) / 9); p.bent[i] = Math.min(1, (q % 10) / 9); } p.lost = n(a[5], -1, 3); p.tail = n(a[6], 0, 9) / 9;
}
