// Purple Sector: what lasts between runs, in the core storage: the garage's choices, the records and
// purple laps per circuit, one running season per difficulty and the best lap's ghost per circuit.
import { isEasy, storage } from '@core';
import { CIRCUITS, circuit, type CircuitId } from './circuits';
import { FIELD, POINTS, TEAMS, TYRES, clamp, seeded, type TeamId, type TyreId } from './defs';
import type { Weather } from './race';
import { SETUPS, type SetupId } from './setup';
import { WORTH_MAX } from './score';
import type { CamId } from './view';

export type Mode = 'season' | 'race' | 'trial';
export const MODES: Mode[] = ['season', 'race', 'trial'];
export const LAPS = [3, 5, 8] as const;
export const WEATHERS: Weather[] = ['dry', 'wet', 'rainLater'];
export const SEASON_LAPS = 3;
const KEY = 'purplesector:meta', GHOST = 'purplesector:ghost:';

export interface Season {
  team: TeamId; seed: number;
  /** Rounds driven so far (0..8). */
  round: number;
  /** Points per car id (0 the player, 1..11 the rivals of `rivals(team)`). */
  points: number[];
  /** The player's place in each round driven (0: out of the race). */
  places: number[];
  /** The run's score so far: 100 a championship point, times what the rivals of that round were worth. */
  score: number;
  /** Qualifying already driven (or skipped) for the round in hand: the grid. */
  grid: number[] | null;
  /** The car's set-up for the round in hand: chosen before qualifying, fixed from then on. */
  set: SetupId | null;
}
export interface Meta {
  mode: Mode; team: TeamId; line: 0 | 1 | 2; help: boolean; manual: boolean; cam: CamId;
  circuit: CircuitId; laps: 3 | 5 | 8; weather: Weather; tyre: TyreId;
  /** The set-up last driven in the dry on each circuit. */
  sets: Partial<Record<CircuitId, SetupId>>;
  /** Per circuit: best hot lap (s, 0 none), best place in a race (0 none). */
  lap: Partial<Record<CircuitId, number>>; place: Partial<Record<CircuitId, number>>;
  titles: number;
  season: Season | null; seasonEasy: Season | null;
  hints: string[];
}

const pick = <T,>(v: unknown, all: readonly T[], d: T): T => (all.includes(v as T) ? (v as T) : d);
const num = (v: unknown, a: number, b: number): number => clamp(Number(v) || 0, a, b);

function cleanSeason(s: Partial<Season> | null | undefined): Season | null {
  if (!s || !Array.isArray(s.points) || s.points.length !== FIELD) return null;
  const round = Math.floor(num(s.round, 0, CIRCUITS.length)), grid = Array.isArray(s.grid) && s.grid.length === FIELD && new Set(s.grid).size === FIELD && s.grid.every((i) => Number.isInteger(i) && i >= 0 && i < FIELD) ? s.grid.slice() : null;
  if (round >= CIRCUITS.length) return null;
  const top = (POINTS[0] + 2) * round;
  return { team: pick(s.team, TEAMS.map((t) => t.id), 'quince'), seed: Math.floor(num(s.seed, 1, 1e9)) || 1, round, points: s.points.map((p) => Math.floor(num(p, 0, top))), places: Array.from({ length: round }, (_q, i) => Math.floor(num(s.places?.[i], 0, FIELD))), score: Math.round(num(s.score ?? num(s.points[0], 0, top) * 100, 0, top * 100 * WORTH_MAX)), grid, set: pick<SetupId | null>(s.set, SETUPS, null) };
}
export function cleanMeta(m: Partial<Meta>): Meta {
  const lap: Meta['lap'] = {}, place: Meta['place'] = {}, sets: Meta['sets'] = {};
  for (const c of CIRCUITS) { const l = num(m.lap?.[c.id], 0, 600), p = Math.floor(num(m.place?.[c.id], 0, FIELD)); if (l > 20) lap[c.id] = l; if (p) place[c.id] = p; const q = m.sets?.[c.id]; if (q && SETUPS.includes(q)) sets[c.id] = q; }
  return {
    mode: pick(m.mode, MODES, 'race'), team: pick(m.team, TEAMS.map((t) => t.id), 'quince'), line: pick(m.line, [0, 1, 2] as const, 2), help: m.help !== false, manual: !!m.manual, cam: pick(m.cam, ['chase', 'far', 'hoop', 'cockpit'] as const, 'chase'),
    circuit: circuit(String(m.circuit)).id, laps: pick(m.laps, LAPS, 3), weather: pick(m.weather, WEATHERS, 'dry'), tyre: pick(m.tyre, TYRES, 'medium'),
    lap, place, sets, titles: Math.floor(num(m.titles, 0, 9999)), season: cleanSeason(m.season), seasonEasy: cleanSeason(m.seasonEasy),
    hints: Array.isArray(m.hints) ? m.hints.filter((h) => typeof h === 'string').slice(0, 40) : [],
  };
}
export const loadMeta = (): Meta => cleanMeta(storage.get<Partial<Meta>>(KEY, {}));
export const saveMeta = (m: Meta): void => { storage.set(KEY, m); };

/** The season of the difficulty now chosen on the menu. */
export const seasonOf = (m: Meta): Season | null => (isEasy() ? m.seasonEasy : m.season);
export function setSeason(m: Meta, s: Season | null): void { if (isEasy()) m.seasonEasy = s; else m.season = s; }
export const newSeason = (team: TeamId): Season => ({ team, seed: 1 + Math.floor(Math.random() * 1e6), round: 0, points: Array<number>(FIELD).fill(0), places: [], score: 0, grid: null, set: null });
/** The most a season is worth: every round won from the front with the fastest lap against the fastest rivals. */
export const SEASON_MAX = CIRCUITS.length * (POINTS[0] + 2) * 100 * WORTH_MAX;
/** The weather of a round: fixed by the season's seed, wetter where it often rains. */
export function skyOf(s: Season, round = s.round): Weather {
  const c = CIRCUITS[Math.min(round, CIRCUITS.length - 1)], r = seeded(s.seed + round * 7919), a = r(), b = r();
  return a >= c.rain ? 'dry' : b < 0.4 ? 'wet' : b < 0.78 ? 'rainLater' : 'dryLater';
}
/** Books a round: the points of every place (none for a car that went out), one more for the fastest lap and for the front of the grid. `worth`: what these rivals count for in the score. */
export function bookRound(s: Season, order: number[], fastest: number, out: number[], worth: number): { place: number; points: number; fastest: boolean; pole: boolean } {
  const gone = out.includes(0), place = gone ? 0 : order.indexOf(0) + 1, pole = s.grid?.[0] ?? -1, was = s.points[0], fast = out.includes(fastest) ? -1 : fastest;
  order.forEach((id, i) => { if (!out.includes(id)) s.points[id] += POINTS[i]; }); if (fast >= 0) s.points[fast]++; if (pole >= 0) s.points[pole]++;
  const points = s.points[0] - was; s.places.push(place); s.score += Math.round(points * 10 * worth) * 10; s.round++; s.grid = s.set = null;
  return { place, points, fastest: fast === 0, pole: pole === 0 };
}
/** The table, best first (the player ahead on equal points). */
export const standings = (s: Season): { id: number; points: number }[] => s.points.map((points, id) => ({ id, points })).sort((a, b) => b.points - a.points || a.id - b.id);

/** The best lap's ghost: time and trace (see Session.trace), kept as short text. */
export interface Ghost { time: number; trace: number[] }
export function saveGhost(id: CircuitId, g: Ghost): void {
  // differences in base 36: about 6 KB a lap
  let a = 0, b = 0, c = 0; const out: string[] = [];
  for (let i = 0; i + 2 < g.trace.length; i += 3) { const [x, y, z] = [g.trace[i], g.trace[i + 1], g.trace[i + 2]]; out.push((x - a).toString(36), (y - b).toString(36), (z - c).toString(36)); a = x; b = y; c = z; }
  storage.set(GHOST + id, { time: g.time, t: out.join(' ') });
}
export function loadGhost(id: CircuitId, len: number): Ghost | null {
  const g = storage.get<{ time?: number; t?: string } | null>(GHOST + id, null); if (!g || !(Number(g.time) > 20) || typeof g.t !== 'string') return null;
  const n = g.t.split(' ').map((q) => parseInt(q, 36)), trace: number[] = []; if (n.length < 300 || n.length > 9000 || n.some((q) => !Number.isFinite(q))) return null;
  let a = 0, b = 0, c = 0; for (let i = 0; i + 2 < n.length; i += 3) { a += n[i]; b += n[i + 1]; c += n[i + 2]; if (a < -10 || a > len * 10 + 10) return null; trace.push(a, clamp(b, -800, 800), c); }
  return { time: Number(g.time), trace };
}
