// Purple Sector: how the player's car is set up for a circuit (Adaptive and online; Easy drives the
// neutral car). Three set-ups, tuned for each circuit on its own: Cornering has more wing (more grip the
// faster the bend, kinder to its tyres, the car for the rain, slower on the straights), Straight less of
// it (a higher top speed to pass with, more sliding), Hybrid is the car between them. `down` and `drag`
// are shares of the neutral car's; they were solved by driving each circuit, so that the best choice is
// another one from place to place: a street wants wing, a flat plain wants none. check.ts drives them
// again and compares.
import type { CircuitId } from './circuits';
import type { Weather } from './race';

export type SetupId = 'cornering' | 'hybrid' | 'straight';
export const SETUPS: SetupId[] = ['cornering', 'hybrid', 'straight'];
/** Shares of the neutral car's downforce, drag and tyre wear; `rain`: of its grip on a soaked road (wing presses the tyres through the water). */
export interface Trim { down: number; drag: number; wear: number; rain: number }
export const NEUTRAL: Trim = { down: 1, drag: 1, wear: 1, rain: 1 };

/** Per circuit, for Cornering and Straight: downforce and drag, top speed (km/h) and seconds a lap against Hybrid, as three good pilots drive them; Hybrid's top speed; how much wing the place wants (0..1). */
type Side = [down: number, drag: number, top: number, lap: number];
const SHEET: Record<CircuitId, { c: Side; s: Side; top: number; need: number }> = {
  pinewood: { c: [1.07, 1.318, 305, 0.12], s: [0.95, 0.822, 344, 0.1], top: 328, need: 0.5 },
  saltwind: { c: [1.055, 1.296, 308, 0.22], s: [0.95, 0.735, 357, -0.14], top: 331, need: 0.4 },
  copper: { c: [1.055, 1.257, 309, 0.24], s: [0.95, 0.767, 350, -0.12], top: 328, need: 0.35 },
  lantern: { c: [1.07, 1.218, 305, -0.2], s: [0.93, 0.839, 331, 0.34], top: 320, need: 1 },
  highmoor: { c: [1.07, 1.211, 311, -0.18], s: [0.93, 0.796, 346, 0.3], top: 328, need: 0.8 },
  tulip: { c: [1.07, 1.162, 320, 0.34], s: [0.93, 0.851, 350, -0.24], top: 334, need: 0.1 },
  harbor: { c: [1.07, 1.253, 311, 0.1], s: [0.95, 0.85, 345, 0.1], top: 331, need: 0.55 },
  crown: { c: [1.07, 1.22, 311, -0.17], s: [0.93, 0.783, 349, 0.28], top: 329, need: 0.75 },
};
const WEAR = { cornering: 0.93, straight: 1.1 }, RAIN = { cornering: 1.014, straight: 0.99 };

export function trimFor(id: CircuitId, set: SetupId): Trim { const r = SHEET[id]; if (set === 'hybrid') return NEUTRAL; const [down, drag] = set === 'cornering' ? r.c : r.s; return { down, drag, wear: WEAR[set], rain: RAIN[set] }; }

/** What the engineer's sheet shows. `corner`, `straight`, `tyres`: 0..1 for the bars. */
export interface Facts { front: number; rear: number; ride: number; top: number; lap: number; corner: number; straight: number; tyres: number }
export function setupFacts(id: CircuitId, set: SetupId): Facts {
  const r = SHEET[id], k = set === 'cornering' ? 1 : set === 'straight' ? -1 : 0, [, , top, lap] = k > 0 ? r.c : k < 0 ? r.s : [1, 1, r.top, 0];
  return { front: Math.round(19 + r.need * 13 + k * 5), rear: Math.round(11 + r.need * 11 + k * 5), ride: Math.round(33 - k * 2 + (id === 'copper' || id === 'highmoor' ? 3 : 0) - (id === 'tulip' ? 2 : 0)), top, lap, corner: 0.62 + k * 0.28, straight: 0.24 + 0.72 * ((top - 304) / 54), tyres: 0.62 + k * 0.2 };
}
/** What the engineer would take: wing in the rain, the car in the middle when the weather may turn, else what the circuit asks for. */
export function setupAdvice(id: CircuitId, sky: Weather): SetupId {
  if (sky === 'wet' || sky === 'dryLater') return 'cornering'; const r = SHEET[id], best = Math.min(r.c[3], r.s[3]);
  return best > -0.05 || (sky === 'rainLater' && r.s[3] === best) ? 'hybrid' : r.c[3] === best ? 'cornering' : 'straight';
}
