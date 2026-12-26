// Purple Sector: the shared numbers. Teams, drivers, tyres, points and the tuning (Normal and Easy
// side by side). Everything here is fictional: no real team, driver, brand, series or circuit.
// Units: metres, seconds, radians. The ground plane is x/z with y up; a heading h looks along
// (sin h, cos h), so a growing heading turns left and the left-hand side is (cos h, -sin h).

export const G = 9.81;
export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
export const damp = (v: number, to: number, rate: number, dt: number): number => to + (v - to) * Math.exp(-rate * dt);
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const wrapPi = (a: number): number => { a = (a + Math.PI) % TAU; return a < 0 ? a + Math.PI : a - Math.PI; };
export const KMH = 3.6;

/** A small seeded generator (mulberry32). */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
}

// ------------------------------------------------------------------ the field

export type TeamId = 'quince' | 'violet' | 'coral' | 'glacier' | 'ember' | 'forest';
export interface TeamDef { id: TeamId; name: string; main: string; second: string; third: string; ink: string }
/** Two cars each. The names are proper names: the same in both languages. */
export const TEAMS: TeamDef[] = [
  { id: 'quince', name: 'Ayvago Works', main: '#f4b81c', second: '#1d6b38', third: '#fff6dc', ink: '#143d22' },
  { id: 'violet', name: 'Nova Volt', main: '#6a35d8', second: '#7ff0c0', third: '#1a1038', ink: '#ffffff' },
  { id: 'coral', name: 'Kestrel Motorsport', main: '#f2f0ea', second: '#ff5f4a', third: '#22304e', ink: '#22304e' },
  { id: 'glacier', name: 'Boreal Racing', main: '#5fb6ec', second: '#0f2f5c', third: '#ffffff', ink: '#0f2f5c' },
  { id: 'ember', name: 'Atelier Ember', main: '#23252b', second: '#ff4f9a', third: '#ffd9e8', ink: '#ff4f9a' },
  { id: 'forest', name: 'Meridian Engineering', main: '#8c2435', second: '#f3dfb6', third: '#3a0d16', ink: '#f3dfb6' },
];
/** The driver's overall: its cloth and its trim. */
export const suitOf = (t: TeamDef): [string, string] => [t.id === 'coral' ? t.third : t.id === 'quince' ? t.second : t.main, t.id === 'quince' || t.id === 'coral' ? t.main : t.second];
export const team = (id: string): TeamDef => TEAMS.find((x) => x.id === id) ?? TEAMS[0];

export interface DriverDef { name: string; code: string; team: TeamId; no: number; /** 0..1: how close to the car's limit. */ skill: number; /** 0..1: how willing to pull out and pass. */ nerve: number }
/** The eleven rivals and one more: the player takes a seat in a team, and that team's second driver stays home. */
export const DRIVERS: DriverDef[] = [
  { name: 'Ines Valcourt', code: 'VAL', team: 'violet', no: 8, skill: 1.0, nerve: 0.8 },
  { name: 'Tomasz Wilk', code: 'WLK', team: 'coral', no: 27, skill: 0.95, nerve: 0.9 },
  { name: 'Aiko Mori', code: 'MOR', team: 'glacier', no: 5, skill: 0.91, nerve: 0.6 },
  { name: 'Defne Korkut', code: 'KOR', team: 'quince', no: 34, skill: 0.87, nerve: 0.75 },
  { name: 'Mateo Rojas', code: 'ROJ', team: 'ember', no: 19, skill: 0.82, nerve: 1.0 },
  { name: 'Henrik Dahl', code: 'DAH', team: 'violet', no: 42, skill: 0.76, nerve: 0.5 },
  { name: 'Priya Nair', code: 'NAI', team: 'forest', no: 13, skill: 0.7, nerve: 0.7 },
  { name: 'Callum Reid', code: 'REI', team: 'coral', no: 61, skill: 0.62, nerve: 0.8 },
  { name: 'Luca Ferrante', code: 'FER', team: 'glacier', no: 50, skill: 0.53, nerve: 0.45 },
  { name: 'Zoe Lindqvist', code: 'LIN', team: 'ember', no: 73, skill: 0.44, nerve: 0.65 },
  { name: 'Emre Tunalı', code: 'TUN', team: 'forest', no: 39, skill: 0.34, nerve: 0.55 },
  { name: 'Oscar Bell', code: 'BEL', team: 'quince', no: 88, skill: 0.24, nerve: 0.4 },
];
export const PLAYER_NO = 1;
export const FIELD = 12;

/** The eleven rivals when the player sits in `id`. */
export function rivals(id: TeamId): DriverDef[] {
  const mates = DRIVERS.filter((d) => d.team === id), out = mates[mates.length - 1];
  return DRIVERS.filter((d) => d !== out);
}
/** The ten rivals of an online race: each player takes a seat (both seats when they pick the same team). */
export function duelRivals([a, b]: [TeamId, TeamId]): DriverDef[] {
  const left = rivals(a), mates = left.filter((d) => d.team === b), out = mates[mates.length - 1];
  return left.filter((d) => d !== out);
}

/** Season points by finishing place. */
export const POINTS = [30, 24, 20, 17, 14, 12, 10, 8, 6, 4, 2, 1];

// ------------------------------------------------------------------ tyres

export type TyreId = 'soft' | 'medium' | 'hard' | 'rain';
export const TYRES: TyreId[] = ['soft', 'medium', 'hard', 'rain'];
export interface TyreDef { id: TyreId; letter: string; color: string; /** Grip when new on a dry road, on a soaked one. */ dry: number; wet: number; /** Wear per kilometre at racing pace (1 = gone). */ wear: number }
export const TYRE: Record<TyreId, TyreDef> = {
  soft: { id: 'soft', letter: 'S', color: '#ff4a5e', dry: 1.035, wet: 0.6, wear: 0.058 },
  medium: { id: 'medium', letter: 'M', color: '#ffd23d', dry: 1.0, wet: 0.6, wear: 0.034 },
  hard: { id: 'hard', letter: 'H', color: '#f4f4f6', dry: 0.972, wet: 0.58, wear: 0.02 },
  rain: { id: 'rain', letter: 'W', color: '#3f9dff', dry: 0.85, wet: 0.84, wear: 0.022 },
};
/** Grip of a tyre: compound, wear 0..1 and how wet the road is 0..1. */
export function tyreGrip(id: TyreId, wear: number, wet: number): number {
  const d = TYRE[id], k = smooth(0.08, 0.75, wet), w = clamp(wear, 0, 1);
  return lerp(d.dry, d.wet, k) * (1 - 0.055 * w - 0.17 * smooth(0.72, 1, w));
}

// ------------------------------------------------------------------ the car's limits (player and rivals share them)

export const CAR = {
  length: 5.2, width: 1.9, half: 0.95, front: 2.6, rear: 2.45,
  /** Cornering: g = mu + aero · v². */
  mu: 1.78, aero: 3.7e-4,
  /** Braking the same way. */
  brakeMu: 1.6, brakeAero: 3.8e-4,
  /** Traction off the line and with speed. */
  tractMu: 1.08, tractAero: 2.2e-4,
  /** Power and drag, per unit of mass. */
  power: 800, drag: 0.00112, roll: 0.12,
  /** The battery: extra power while it is spent, seconds of it when full. */
  boostPower: 165, boostTime: 6.5,
  /** Share of drag that the open wing and the best tow take away. */
  wing: 0.15, tow: 0.24,
  /** The tightest turn at walking pace (1/m). */
  lock: 0.125,
} as const;
/** `down`: the share of the downforce the car is set up with (setup.ts). */
export const latLimit = (v: number, grip: number, down = 1): number => G * (CAR.mu + CAR.aero * down * v * v) * grip;
export const brakeLimit = (v: number, grip: number, down = 1): number => G * (CAR.brakeMu + CAR.brakeAero * down * v * v) * grip;
export const tractLimit = (v: number, grip: number, down = 1): number => G * (CAR.tractMu + CAR.tractAero * down * v * v) * grip;
/** The fastest speed round a bend of curvature k. */
export function cornerSpeed(k: number, grip: number, down = 1): number {
  const q = Math.abs(k) - G * CAR.aero * down * grip;
  return q <= 1.2e-3 ? 120 : Math.min(120, Math.sqrt((G * CAR.mu * grip) / q));
}

export const GEARS = [24, 35, 46, 57, 67, 76, 85, 96]; // top speed of each gear, m/s
/** The gear for a speed, coming from another: up just before the limiter, down well below where it went up, so it never hunts between two. */
export const gearOf = (v: number, now = 0): number => { let g = clamp(now, 0, 7); while (g < 7 && v > GEARS[g] * 0.955) g++; while (g > 0 && v < GEARS[g - 1] * 0.84) g--; return g; };

// ------------------------------------------------------------------ tuning

export interface Tune {
  /** Share of the full grip the best and the slowest rival use. */
  best: number; tail: number;
  /** How often a rival makes a mistake, per minute. */
  slips: number;
  /** The player's grip and engine, on top of the car's. */
  grip: number; power: number;
  /** The simulation: hits are worked out corner by corner and break the car (body.ts, damage.ts). Without it: an arcade race, cars bounce and drive on. */
  sim: boolean;
}
/** `normal` is Adaptive's middle; adapt.ts moves only the rivals' pace round it. */
export const TUNING: { normal: Tune; easy: Tune; online: Tune } = {
  normal: { best: 0.895, tail: 0.75, slips: 0.22, grip: 1.0, power: 1.0, sim: true },
  easy: { best: 0.73, tail: 0.6, slips: 0.5, grip: 1.05, power: 1.03, sim: false },
  // two players among ten rivals: a pace both a newcomer and a regular meet cars at
  online: { best: 0.85, tail: 0.68, slips: 0.26, grip: 1.0, power: 1.0, sim: true },
};
/** Seconds added after the third track limits warning (and every third after it). */
export const LIMIT_PENALTY = 3;

/** Clock text: 1:23.456. */
export function lapText(sec: number, digits = 3): string {
  if (!(sec > 0) || !isFinite(sec)) return '-:--.---'.slice(0, 5 + digits);
  const ms = Math.round(sec * 1000), m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000), f = ms % 1000;
  return `${m}:${String(s).padStart(2, '0')}.${String(f).padStart(3, '0').slice(0, digits)}`;
}
export const gapText = (sec: number): string => `${sec < 0 ? '−' : '+'}${Math.abs(sec).toFixed(Math.abs(sec) >= 100 ? 1 : 3)}`;
