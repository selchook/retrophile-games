// Purple Sector: one session on a circuit, without any drawing. Twelve cars, the player's physics, the
// rivals' driving, traffic, contacts, tyres, weather, the pit lane, track limits and the timing.
// The player's car lives in the world (x, z, heading) and is projected on the lap every step; the
// rivals live on the lap itself (distance s, offset d) for as long as nothing hits them. A car that is hit
// hard, whoever drives it, becomes a free body on four tyres (body.ts) until its driver has it back in
// hand (rescue.ts for the rivals). A session is a race (standing start), one qualifying lap or hot laps
// (both flying starts, alone on the road).
import {
  CAR, FIELD, G, GEARS, LIMIT_PENALTY, PLAYER_NO, TEAMS, TYRES, brakeLimit, clamp, damp, duelRivals, gearOf, latLimit, lerp, rivals, seeded, smooth, tractLimit, tyreGrip, wrapPi, TYRE,
  type DriverDef, type TeamId, type Tune, type TyreId,
} from './defs';
import { PIT_IN, PIT_OUT, PIT_SPEED, STEP, type Track } from './track';
import { NEUTRAL, type Trim } from './setup';
import { FITTED, NOSE_ON, stopTime } from './stop';
import { TAIL_GONE, extraDrag, gripLeft, harm, leak, mend, needsPit, newParts, pull, repair, sideOf, strike, type Blow, type Broke, type Cap, type Parts } from './damage';
import { LOCK, adrift, barrier, coast, free, held, jolt, kin, meet, part, roll, settle, spill, type Hands, type Kin, type Knock, type Meet } from './body';
import { breadth, gather, rejoined } from './rescue';

export type Kind = 'race' | 'quali' | 'trial';
export type Weather = 'dry' | 'wet' | 'rainLater' | 'dryLater';
export interface SessionOpts {
  track: Track; kind: Kind; laps: number; team: TeamId; tyre: TyreId; weather: Weather; tune: Tune; seed: number;
  /** Starting order as car ids (0 is the player); without it the player starts eighth. */
  grid?: number[];
  /** Easy keeps the car on a shorter leash: automatic braking is stronger. */
  brakeHelp: boolean; manual: boolean;
  /** How the player's car is set up for this circuit (setup.ts); the neutral car without it. */
  trim?: Trim;
  playerName: string;
  /** Two players: this screen's seat (0 the host, 1 the guest), both teams and names. Car ids are the seats, then ten rivals. */
  duel?: { seat: 0 | 1; teams: [TeamId, TeamId]; names: [string, string]; first: 0 | 1 };
}
/** A car driven on the other screen: its last message, and how far the picture still is from it. */
export interface Net { t: number; dist: number; d: number; v: number; dv: number; ax: number; yaw: number; /** How fast that angle grows. */ w: number; es: number; ed: number; ey: number }
export interface Input { steer: number; gas: number; brake: number; boost: boolean; up?: boolean; down?: boolean; recover?: boolean }
export const NO_INPUT: Input = { steer: 0, gas: 0, brake: 0, boost: false };

export type Tone = 'purple' | 'green' | 'yellow';
export type Ev =
  | { t: 'light'; n: number } | { t: 'go' } | { t: 'launch'; good: number }
  | { t: 'sector'; i: number; time: number; tone: Tone; gap: number } | { t: 'lap'; time: number; tone: Tone; valid: boolean; gap: number; n: number }
  | { t: 'fastest'; car: number; time: number } | { t: 'place'; from: number; to: number } | { t: 'lastLap' } | { t: 'finish'; place: number } | { t: 'chequer'; car: number }
  | { t: 'wall'; hit: number } | { t: 'bump'; hit: number; car: number; /** The other car; the same one again: a rival and the barrier. */ other: number; x: number; z: number } | { t: 'broke'; car: number; what: Broke; corner: number } | { t: 'out'; car: number } | { t: 'off' } | { t: 'limits'; n: number } | { t: 'penalty'; sec: number } | { t: 'void' }
  | { t: 'pitCall'; on: boolean } | { t: 'pitIn' } | { t: 'pitStop'; tyre: TyreId } | { t: 'pitOut' } | { t: 'cloud' } | { t: 'rain'; on: boolean } | { t: 'soaked' } | { t: 'wing'; on: boolean } | { t: 'recover' } | { t: 'shift'; up: boolean } | { t: 'tyresGone' };

export interface Car {
  id: number; who: DriverDef; human: boolean; team: number;
  /** drive: the player's physics; ai: on the lap; pit: in the lane; hold: on the grid. */
  mode: 'drive' | 'ai' | 'pit' | 'hold';
  x: number; y: number; z: number;
  /** Where the body points, where the car goes and how fast. */
  h: number; dir: number; v: number;
  /** Place on the lap, offset and total distance raced (negative on the grid). */
  s: number; d: number; dist: number;
  /** Sideways speed on the lap (rivals), steering shown (-1..1, left positive), accelerations for the view. */
  dv: number; steer: number; ax: number; ay: number;
  gas: number; brake: number; gear: number; rpm: number;
  tyre: TyreId; wear: number; damage: number;
  battery: number; boosting: boolean; tow: number; wing: boolean; wingOk: number;
  /** 0 road, 1 kerb, 2 run-off. slip: 0..1 how much the tyres slide. spin: wheelspin. */
  ground: number; slip: number; spin: number;
  /** Grip share of a rival (skill), its plan to pass and its timers. */
  pace: number; pass: number | null; passT: number; think: number; slipT: number; slipSide: number; bias: number;
  /** Timing. */
  lapStart: number; sectorStart: number; next: number; laps: number; last: number; best: number; bestS: [number, number, number]; valid: boolean; done: number; penalty: number;
  marks: Float32Array; mark: number;
  /** Pit lane. */
  pitCall: boolean; pitTyre: TyreId; pitT: number; stops: number; pitFrom: number; /** Seconds of repairs in this stop, on top of the tyres. */ pitFix: number;
  hitT: number; stuck: number;
  /** What is broken, the slide after a hit (seconds left, turn rate), and out of the race (a wheel came off): since when, taken off the road. */
  parts: Parts; loose: number; spinV: number; strikeT: number; out: boolean; outT: number; gone: boolean;
  /** The body on its springs after a shock: how high, how far over (left side up) and nose up, and how fast. */
  bob: { up: number; upV: number; roll: number; rollV: number; pitch: number; pitchV: number };
  /** A rival about to brake too late: seconds left for it to happen. */
  locks: number;
  /** A rival's angle to the road just after it has its car back. */
  yaw: number;
  /** A rival and the car that got away from it (rescue.ts): what it is doing about it and since when, the wheels locked for so long, a pause, tries to get going. */
  save: number; saveT: number; numb: number; wait: number; tries: number;
  /** Online: driven elsewhere. */
  net: Net | null;
}

const MARK = 100;
const LAUNCH = 5;
/** The cloud comes over this many seconds before the first drop. */
const CLOUD_LEAD = 22;
/** The share of a rival's mistakes that end in a spin (times 0.5 to 1.3 by skill). */
const SPIN = 0.08;
/** The share of those that come at the end of the next straight instead: the wheels lock at full speed and the barrier stops the car. */
const BIG = 0.4;

export class Session {
  readonly track: Track;
  readonly cars: Car[] = [];
  readonly me: Car;
  time = 0;
  /** Counts down to the lights; the lights go out at 0. */
  toGo = 0; lights = 0;
  phase: 'grid' | 'run' | 'done' = 'grid';
  /** Water on the road and in the air, and the cloud that brings it (it comes first and goes last): each 0..1. */
  wet = 0; rain = 0; cloud = 0;
  events: Ev[] = [];
  order: Car[] = [];
  /** Best sectors and lap of the session (for the purple marks). */
  bestSector: [number, number, number] = [Infinity, Infinity, Infinity]; bestLap = Infinity; bestLapBy = -1;
  warnings = 0;
  place = 1;
  private rnd: () => number;
  private offT = 0; private limitT = 0; private rainAt = Infinity; private dryAt = Infinity; private gasT = -1; private bog = 0; private goT = -1; private sling = 0; private farD = Infinity; private farT = 0;
  private acc = 0;
  /** The set-up of the player's car. */
  readonly trim: Trim;
  /** Hot laps left out of the standings: the ghost being recorded. */
  trace: number[] = [];

  constructor(readonly o: SessionOpts) {
    this.track = o.track; this.trim = o.trim ?? NEUTRAL; this.rnd = seeded(o.seed);
    const tr = this.track;
    const seat = o.duel?.seat ?? 0, you = (name: string, tm: TeamId, no: number): DriverDef => ({ name, code: 'YOU', team: tm, no, skill: 1, nerve: 1 });
    const field = o.duel ? [...o.duel.names.map((n, i) => you(n, o.duel!.teams[i], PLAYER_NO + i)), ...duelRivals(o.duel.teams)] : [you(o.playerName, o.team, PLAYER_NO), ...rivals(o.team)];
    const len = Math.ceil(((o.laps + 2) * tr.len) / MARK) + 4;
    field.forEach((who, id) => {
      if (id > 0 && o.kind !== 'race') return;
      const team = TEAMS.findIndex((t) => t.id === who.team);
      this.cars.push({
        id, who, human: id === seat, team, mode: 'hold', x: 0, y: 0, z: 0, h: 0, dir: 0, v: 0, s: 0, d: 0, dist: 0, dv: 0, steer: 0, ax: 0, ay: 0, gas: 0, brake: 0, gear: 0, rpm: 0,
        tyre: o.tyre, wear: 0, damage: 0, battery: 1, boosting: false, tow: 0, wing: false, wingOk: -1, ground: 0, slip: 0, spin: 0,
        pace: this.paceOf(who), pass: null, passT: 0, think: this.rnd() * 0.3, slipT: 0, slipSide: 1, bias: (this.rnd() - 0.5) * 0.7,
        lapStart: 0, sectorStart: 0, next: 0, laps: -1, last: 0, best: Infinity, bestS: [Infinity, Infinity, Infinity], valid: true, done: 0, penalty: 0, marks: new Float32Array(len).fill(-1), mark: 0,
        pitCall: false, pitTyre: 'medium', pitT: 0, stops: 0, pitFrom: 0, pitFix: 0, hitT: 0, stuck: 0,
        parts: newParts(), loose: 0, spinV: 0, strikeT: 0, out: false, outT: 0, gone: false, locks: 0, yaw: 0, bob: { up: 0, upV: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0 }, save: 0, saveT: 0, numb: 0, wait: 0, tries: 0,
        net: o.duel && id !== seat && (seat === 1 || id < 2) ? { t: -1, dist: 0, d: 0, v: 0, dv: 0, ax: 0, yaw: 0, w: 0, es: 0, ed: 0, ey: 0 } : null,
      });
    });
    this.me = this.cars[seat];
    this.plan();
    if (o.kind === 'race') {
      const grid = o.grid ?? this.defaultGrid();
      grid.forEach((id, i) => { const g = tr.grid(i); this.put(this.cars[id], g.s, g.d, 0); });
      this.cars.forEach((c) => { if (c.id >= (o.duel ? 2 : 1)) c.tyre = this.pickTyre(); });
      this.toGo = 4 + LAUNCH + 0.4 + this.rnd() * 1.4;
    } else {
      this.put(this.me, -Math.min(560, tr.len * 0.14), 0, 0);
      const c = this.me; c.d = tr.read(tr.line, c.s); c.v = tr.limit(c.s, 0.8) * 0.8; if (c.v > 62) c.v = 62; this.toWorld(c); c.mode = 'drive'; this.phase = 'run'; this.toGo = 0;
    }
    this.sort(); this.place = this.placeOf(this.me);
  }

  /** The share of the grip a rival uses: spread between the best and the slowest by skill. */
  private paceOf(who: DriverDef): number { return lerp(this.o.tune.tail, this.o.tune.best, who.skill) + (this.rnd() - 0.5) * 0.012; }
  private defaultGrid(): number[] { const q = this.o.duel; if (q) { const r = this.cars.slice(2).sort((a, b) => b.pace - a.pace).map((c) => c.id); r.splice(6, 0, q.first, 1 - q.first); return r; } const r = this.cars.slice(1).sort((a, b) => b.pace - a.pace).map((c) => c.id); r.splice(7, 0, 0); return r; }

  /** The weather plan of the session. */
  private plan(): void {
    const w = this.o.weather, total = this.o.laps * this.track.ideal * 1.12;
    this.wet = this.rain = this.cloud = w === 'wet' || w === 'dryLater' ? 1 : 0;
    // the first drops fall well before the road is wet (soak)
    if (w === 'rainLater') this.rainAt = Math.max(12, total * (0.3 + this.rnd() * 0.25) - 18);
    if (w === 'dryLater') this.dryAt = total * (0.25 + this.rnd() * 0.2);
  }
  private pickTyre(): TyreId {
    if (this.wet > 0.5) return 'rain';
    const km = (this.o.laps * this.track.len) / 1000, r = this.rnd();
    if (km * TYRE.soft.wear < 0.9) return r < 0.55 ? 'soft' : 'medium';
    if (km * TYRE.medium.wear < 0.95) return r < 0.65 ? 'medium' : r < 0.8 ? 'soft' : 'hard';
    return r < 0.5 ? 'hard' : 'medium';
  }

  /** Lap times of the rivals in qualifying, fastest first (new softs, or rain tyres in the wet). */
  static quali(track: Track, team: TeamId, tune: Tune, wet: number, seed: number): { id: number; who: DriverDef; time: number }[] {
    const rnd = seeded(seed ^ 0x51ab), tg = wet > 0.5 ? tyreGrip('rain', 0, wet) : tyreGrip('soft', 0, 0);
    return rivals(team).map((who, i) => ({ id: i + 1, who, time: track.lapAt((lerp(tune.tail, tune.best, who.skill) + (rnd() - 0.5) * 0.02) * tg) * 1.012 })).sort((a, b) => a.time - b.time);
  }

  private put(c: Car, dist: number, d: number, v: number): void {
    c.dist = dist; c.s = this.track.wrap(dist); c.d = d; c.v = v; c.laps = -1; c.next = 0; c.mark = 0;
    this.toWorld(c);
  }
  private toWorld(c: Car, yaw = 0): void { const p = this.track.point(c.s, c.d), h = this.track.heading(c.s); c.x = p.x; c.y = p.y; c.z = p.z; c.dir = h + yaw; c.h = c.dir; }

  /** Puts the player's car on a grid box and leaves it there (the garage, the menu). */
  park(box = 7): void { const g = this.track.grid(box), c = this.me; this.put(c, g.s, g.d, 0); c.mode = 'hold'; c.gear = 0; this.phase = 'grid'; this.toGo = Infinity; }

  ev(e: Ev): void { this.events.push(e); }
  drain(): Ev[] { const e = this.events; this.events = []; return e; }

  // ---------------------------------------------------------------- a step

  update(dt: number, inp: Input): void {
    this.acc = Math.min(0.26, this.acc + dt);
    while (this.acc >= 1 / 60) { this.acc -= 1 / 60; this.tick(1 / 60, inp); inp.up = inp.down = inp.recover = false; }
  }

  /** The throttle opened just as the lights went out: a push off the line. */
  private nice(): void { this.goT = -1; this.me.battery = Math.min(1, this.me.battery + 0.25); this.sling = 1.1; this.ev({ t: 'launch', good: 1 }); }

  private tick(dt: number, inp: Input): void {
    const tr = this.track;
    if (this.phase === 'grid') {
      this.toGo -= dt;
      const lit = clamp(Math.ceil(LAUNCH - Math.max(0, this.toGo - 1.2)), 0, 5), n = this.toGo > LAUNCH + 1.2 ? 0 : lit;
      if (n > this.lights) { this.lights = n; this.ev({ t: 'light', n }); }
      if (inp.gas > 0.4) { if (this.gasT < 0) this.gasT = this.toGo; } else this.gasT = -1;
      this.me.gas = inp.gas; this.me.steer = damp(this.me.steer, -inp.steer, 14, dt); this.me.rpm = damp(this.me.rpm, 0.25 + inp.gas * 0.62, 8, dt);
      for (const c of this.cars) if (!c.human) c.rpm = damp(c.rpm, 0.75 + 0.1 * Math.sin(this.toGo * 5 + c.id), 5, dt);
      if (this.toGo <= 0) {
        this.phase = 'run'; this.lights = 0; this.ev({ t: 'go' });
        // the throttle was open long before the lights went out: wheelspin (Easy forgives it)
        this.bog = this.gasT > 0.3 && this.o.tune.slips < 0.4 ? 1 : 0; this.goT = 0; if (this.bog) this.ev({ t: 'launch', good: -1 }); else if (this.gasT > 0) this.nice();
        for (const c of this.cars) { c.mode = c.human ? 'drive' : 'ai'; c.slipT = 0; c.think = 0.6 + this.rnd() * 0.8; if (!c.human) c.stuck = -0.08 - this.rnd() * 0.3; }
      }
      return;
    }
    this.time += dt;
    if (this.goT >= 0 && (this.goT += dt) > 0.32) this.goT = -1; else if (this.goT > 0 && inp.gas > 0.4 && !this.bog) this.nice();
    this.weather(dt);
    for (const c of this.cars) {
      if (c.net) this.follow(c, dt);
      else if (adrift(c)) this.tumble(c, inp, dt);
      else if (c.mode === 'drive') { this.drive(c, inp, dt / 2); if (c.loose <= 0) this.drive(c, inp, dt / 2); if (inp.up || inp.down) this.shift(c, inp.up ? 1 : -1); }
      else if (c.mode === 'ai') this.steerAi(c, dt);
      else if (c.mode === 'pit') this.pit(c, dt);
      settle(c, dt); if (c.hitT > 0) c.hitT -= dt; if (c.strikeT > 0) c.strikeT -= dt; if (c.damage > 0) { leak(c.parts, dt); c.damage = harm(c.parts); }
    }
    this.clash();
    for (const c of this.cars) { this.wearTyres(c, dt); this.timing(c); }
    this.sort();
    const p = this.placeOf(this.me);
    if (p !== this.place) { if (this.time > 6 && this.me.done === 0 && !this.me.out && this.o.kind === 'race' && this.phase === 'run') this.ev({ t: 'place', from: this.place, to: p }); this.place = p; }
    if (this.me.mode === 'drive' && !this.me.out) { if (this.me.loose <= 0) this.watch(dt, inp); this.ahead(dt, inp); }
    if (this.o.kind === 'trial' && this.me.laps >= 0 && this.me.done === 0) { const i = Math.floor((this.time - this.me.lapStart) * 10); while (this.trace.length / 3 <= i) this.trace.push(Math.round(this.me.s * 10), Math.round(this.me.d * 20), Math.round(wrapPi(this.me.h - tr.heading(this.me.s)) * 200)); }
  }

  /** A shower builds up the way it does outside: the sky darkens, single drops, steady rain, a downpour some three quarters of a
   *  minute after the first drop; the road takes the water in slowly. It dies away over half a minute, the cloud after it. */
  private weather(dt: number): void {
    const w = this.o.weather, was = this.rain, soaked = this.wet, dark = this.cloud, off = this.time > this.dryAt, on = !off && (w === 'wet' || w === 'dryLater' || this.time > this.rainAt), near = !off && (on || this.time > this.rainAt - CLOUD_LEAD);
    this.cloud = clamp(this.cloud + (near ? dt / CLOUD_LEAD : this.rain > 0.25 ? 0 : -dt / 26), 0, 1);
    this.rain = clamp(this.rain + dt * (on ? (was < 0.12 ? 0.012 : was < 0.45 ? 0.0236 : 0.0275) : -1 / 30), 0, 1);
    this.wet = clamp(this.wet + dt * (this.rain ** 1.1 / 24 - (1 - Math.min(1, this.rain * 4)) / 75), 0, 1);
    if (near && dark < 0.2 && this.cloud >= 0.2 && w === 'rainLater') this.ev({ t: 'cloud' });
    if (on && was < 0.05 && this.rain >= 0.05) this.ev({ t: 'rain', on: true }); if (!on && was >= 0.3 && this.rain < 0.3) this.ev({ t: 'rain', on: false });
    if (soaked < 0.4 && this.wet >= 0.4) this.ev({ t: 'soaked' });
  }

  // ---------------------------------------------------------------- shared forces

  /** Pull of the engine less drag, before the tyres' limit. */
  private engine(c: Car, throttle: number, dt: number, power: number): number {
    const v = c.v, wing = c.wing ? CAR.wing : 0, drag = CAR.drag * (c.human ? this.trim.drag : 1) * v * v * (1 - wing) * (1 - CAR.tow * c.tow);
    const boost = c.boosting && c.battery > 0 && throttle > 0.3 ? CAR.boostPower : 0;
    if (boost > 0) c.battery = Math.max(0, c.battery - dt / CAR.boostTime);
    const p = (CAR.power * power + boost) * throttle;
    return p / Math.max(9, v) - drag - CAR.roll - (throttle < 0.05 ? 2.2 + v * 0.03 : 0) - (c.damage > 0 ? extraDrag(c.parts, v) : 0);
  }
  /** The tow of the cars ahead, 0..1. */
  private towOf(c: Car): number {
    let t = 0; if (c.v < 35) return 0;
    for (const o of this.cars) { if (o === c || o.mode === 'pit' || o.out) continue; const ds = this.track.diff(c.s, o.s); if (ds > 4 && ds < 48 && Math.abs(o.d - c.d) < 2.2) t = Math.max(t, (1 - (ds - 4) / 44) * (1 - Math.abs(o.d - c.d) / 2.6) * 1.25); }
    return Math.min(1, t);
  }
  /** The rear wing (while it is on the car) opens by itself in its zones: alone on the lap always, in a race within a second of the car ahead. */
  private wingOf(c: Car): void {
    const z = this.track.wingZone(c.s), was = c.wing;
    if (z < 0 || c.parts.tail >= TAIL_GONE) { c.wingOk = -1; c.wing = false; } else {
      if (c.wingOk !== z * 2 && c.wingOk !== z * 2 + 1) c.wingOk = z * 2 + (this.wet < 0.4 && (this.o.kind !== 'race' || (c.laps >= 1 && this.gapAhead(c) < 1)) ? 1 : 0);
      c.wing = c.wingOk === z * 2 + 1 && c.brake < 0.1 && c.gas > 0.3 && c.v > 45;
    }
    if (c.human && was !== c.wing) this.ev({ t: 'wing', on: c.wing });
  }
  /** Seconds to the car in front on the road (Infinity: none near). */
  gapAhead(c: Car): number { let g = Infinity; for (const o of this.cars) { if (o === c || o.mode === 'pit' || o.out) continue; const ds = this.track.diff(c.s, o.s); if (ds > 0 && ds < 130) g = Math.min(g, (ds - CAR.length) / Math.max(10, c.v)); } return g; }

  // ---------------------------------------------------------------- the player's car

  private drive(c: Car, inp: Input, dt: number): void {
    const tr = this.track, hw = tr.hw, v = c.v, tune = this.o.tune, over = Math.abs(c.d) - hw, left = c.d > 0, kerb = tr.read(left ? tr.kerbL : tr.kerbR, c.s);
    c.ground = over < -0.55 ? 0 : over < 1.25 && kerb > 0.3 ? 1 : over > -0.1 ? 2 : 0;
    const trap = tr.def.trap, sg = c.ground === 2 ? (trap === 'tarmac' ? 0.86 : trap === 'grass' ? 0.52 : 0.5) : c.ground === 1 ? lerp(0.98, 0.86, this.wet) : 1;
    const drag2 = c.ground === 2 ? (trap === 'tarmac' ? 0.6 + v * 0.02 : trap === 'grass' ? 1.4 + v * 0.05 : 3 + v * 0.13) * smooth(-0.1, 1.2, over) : 0;
    const grip = tyreGrip(c.tyre, c.wear, this.wet) * lerp(1, this.trim.rain, this.wet) * sg * tune.grip * (c.damage > 0 ? gripLeft(c.parts, v) : 1), hand = c.damage > 0 ? clamp(pull(c.parts) - inp.steer, -1.1, 1.1) : -inp.steer;
    // pedals (the braking help comes in where the line's limit is passed)
    let gas = inp.gas, brake = inp.brake;
    if (this.o.brakeHelp && v > 14 && c.ground !== 2) { const lim = Math.min(this.paceAt(c.s + v * 0.12, grip * 0.93), this.paceAt(c.s + v * 0.02, grip * 0.93)) * 1.005; if (v > lim) { const need = clamp((v - lim) / 2.2, 0, 1); brake = Math.max(brake, need); gas = Math.min(gas, 1 - need); } }
    if (brake > 0.05) gas *= 0.2;
    c.gas = gas; c.brake = brake; c.boosting = inp.boost && c.battery > 0.01 && gas > 0.3; c.tow = damp(c.tow, this.towOf(c), 5, dt); this.wingOf(c);
    // lengthwise
    const down = this.trim.down, tract = tractLimit(v, grip, down) * (this.bog > 0 && v < 32 ? lerp(0.72, 1, v / 32) : this.sling > 0 ? 1.12 : 1), cap = brakeLimit(v, grip, down);
    // traction control: the wheel comes first, the engine gets what the tyres have left
    // (the push to the side is towards the lock whichever way the car rolls; in reverse the nose then swings the other way)
    const lat = latLimit(v, grip, down), vv = Math.max(Math.abs(v), 2.5), full = Math.min(CAR.lock * 1.15, (lat * 1.1) / (vv * vv)), ask = hand * full * v * v, bend = clamp(Math.abs(ask) / lat, 0, 1);
    let ax = this.engine(c, gas, dt, tune.power * this.gearPull(c)); const want = ax; ax = Math.min(ax, tract * Math.sqrt(1 - 0.86 * bend * bend));
    c.spin = damp(c.spin, clamp((want - tract) / 9, 0, 1) * gas * (v < 34 ? 1 : 0.2), 9, dt);
    if (brake > 0.02) { if (v > 0.6 && !(v < 3 && c.gear < 0)) ax -= cap * brake * 0.97; else if (inp.brake > 0.3) ax = v > -9 ? -4 : 0; }
    else if (v < 0 && gas > 0.1) ax = 9;
    ax -= Math.sign(v) * Math.min(Math.abs(v) * 4, drag2) + G * tr.slope(c.s) * Math.cos(c.dir - tr.heading(c.s));
    if (c.gas < 0.05 && brake < 0.05 && Math.abs(v) < 1.2 && inp.gas < 0.05) ax = -v * 3;
    // sideways: the tyres share their grip between braking and turning
    const use = brake > 0.05 ? brake * 0.62 : clamp(ax / Math.max(1, tract), 0, 1) * 0.3, avail = lat * Math.sqrt(1 - use * use), ay = clamp(ask, -avail, avail), wide = Math.max(0, Math.abs(ask) - avail) / Math.max(4, lat);
    ax -= wide * 5.5 + (ay / lat) ** 2 * 1.3;
    c.dir = wrapPi(c.dir + (v > 0.4 || v < -0.4 ? (ay / v) * dt : 0));
    // hands off on a straight: the car settles along the road
    if (Math.abs(inp.steer) < 0.04 && v > 15 && over < 1) { const e = wrapPi(tr.heading(c.s) - c.dir), k = Math.abs(tr.read(tr.k, c.s)); if (Math.abs(e) < 0.35) c.dir += e * 1.15 * (1 - smooth(0.0015, 0.006, k)) * dt; }
    const beta = 0.05 * (ay / 40) + Math.sign(ay) * c.spin * 0.16 * clamp(Math.abs(ay) / 9, 0, 1) + Math.sign(ask) * wide * 0.10;
    const off = wrapPi(c.h - c.dir); c.h = c.dir + damp(off, beta, 7, dt);
    c.v = clamp(v + ax * dt, -9, 104); c.ax = damp(c.ax, ax, 12, dt); c.ay = damp(c.ay, ay, 12, dt); c.steer = damp(c.steer, hand, 14, dt);
    c.slip = damp(c.slip, clamp(wide * 2.4 + c.spin * 0.8 + (brake > 0.9 && v > 12 ? 0.22 : 0) + Math.abs(off) * 1.2, 0, 1), 10, dt);
    if (brake > 0.1 && v > 10) c.battery = Math.min(1, c.battery + brake * dt * 0.135); else if (!c.boosting) c.battery = Math.min(1, c.battery + dt * 0.012);
    if (this.bog > 0 && v > 32) this.bog = 0; if (this.sling > 0) this.sling -= dt;
    c.x += Math.sin(c.dir) * c.v * dt; c.z += Math.cos(c.dir) * c.v * dt;
    this.place3(c);
    if (tune.sim) this.hitWall(c); else this.walls(c);
    if (!this.o.manual || c.v < 2) c.gear = c.v < -0.3 ? -1 : gearOf(Math.max(0, c.v), c.gear); else c.gear = clamp(c.gear, 0, 7);
    c.rpm = damp(c.rpm, clamp(Math.abs(c.v) / GEARS[Math.max(0, c.gear)], 0.22, 1.03) + (c.spin > 0.3 ? 0.12 : 0), 40, dt);
  }
  /** The speed the line allows the player's car at s: more wing carries more through a fast bend. */
  paceAt(s: number, grip: number): number { const d = this.trim.down, l = this.track.limit(s, grip); return d === 1 ? l : this.track.limit(s, (grip * latLimit(l, 1, d)) / latLimit(l, 1)); }
  /** Manual gears: the engine pulls less far from its best revs. */
  private gearPull(c: Car): number { if (!this.o.manual || c.gear < 0) return 1; const r = c.v / GEARS[c.gear]; return r > 1 ? 0 : r > 0.7 ? 1 : lerp(0.35, 1, clamp(r / 0.7, 0, 1)); }
  private shift(c: Car, n: number): void { if (!this.o.manual || c.gear < 0) return; const g = clamp(c.gear + n, 0, 7); if (n < 0 && c.v > GEARS[g] * 1.08) return; if (g !== c.gear) { c.gear = g; this.ev({ t: 'shift', up: n > 0 }); } }

  /** World position to the lap: s, d and the distance raced. */
  private place3(c: Car): void {
    const tr = this.track, q = tr.project(c.x, c.z, c.s), ds = tr.diff(c.s, q.s);
    c.dist += ds; c.s = q.s; c.d = q.d; c.y = tr.read(tr.y, c.s);
  }

  /** Easy, the arcade race: a barrier turns the car along itself and it drives on. */
  private walls(c: Car): void {
    const tr = this.track, left = c.d > 0, w = tr.read(left ? tr.wallL : tr.wallR, c.s) - CAR.half - 0.15, pen = Math.abs(c.d) - w;
    if (pen <= 0) return;
    const h = tr.heading(c.s), side = left ? 1 : -1, nx = Math.cos(h) * side, nz = -Math.sin(h) * side;
    c.x -= nx * pen; c.z -= nz * pen; c.d = w * side;
    const vx = Math.sin(c.dir) * c.v, vz = Math.cos(c.dir) * c.v, vn = vx * nx + vz * nz;
    if (vn <= 0) return;
    const tx = vx - vn * nx * 1.22, tz = vz - vn * nz * 1.22, sp = Math.hypot(tx, tz) * (1 - clamp(vn * 0.008, 0.003, 0.22));
    if (c.hitT <= 0 && vn > 1.2) { this.ev({ t: 'wall', hit: vn }); c.hitT = 0.35; }
    const back = c.v < 0; c.dir = Math.atan2(tx, tz) + (back ? Math.PI : 0); c.v = back ? -sp : sp;
    c.h = c.dir + clamp(wrapPi(c.h - c.dir), -0.25, 0.25) * 0.5;
  }
  /** The simulation: the corner that touches, its speed and the angle decide (body.ts), and things break (damage.ts). */
  private hitWall(c: Car): void {
    const q = barrier(c, this.track); if (!q) return;
    if (c.human && c.hitT <= 0 && q.hit > 1.2) { this.ev({ t: 'wall', hit: q.hit }); c.hitT = 0.35; }
    if (!c.human && c.hitT <= 0 && q.hit > 3) { const l = q.corner < 2 ? 2.6 : -2.5, b = q.corner % 2 ? -0.9 : 0.9, sn = Math.sin(c.h), cs = Math.cos(c.h); this.ev({ t: 'bump', hit: q.hit, car: c.id, other: c.id, x: c.x + sn * l + cs * b, z: c.z + cs * l - sn * b }); c.hitT = 0.3; }
    if (c.mode === 'ai' && q.hit > 9) c.numb = Math.max(c.numb, 0.5);
    if (q.hit > 3 && c.strikeT <= 0) { this.blow(c, q.corner, q.hit, q.nose ? 'nose' : q.tail ? 'tail' : 'wheel', this.o.kind === 'race' ? 'all' : 'keep'); c.strikeT = 0.15; }
  }
  private blow(c: Car, corner: number, hit: number, on: Blow['on'], cap: Cap): void {
    // Easy is an arcade race for the player: their car takes any hit
    if (c.net || c.out || c.done || (c.human && !this.o.tune.sim)) return;
    for (const what of strike(c.parts, { corner, hit, on, cap }, this.rnd)) { this.ev({ t: 'broke', car: c.id, what, corner }); if (what === 'wheel') { c.out = true; c.outT = 0; c.pitCall = false; c.boosting = c.wing = false; if (c.loose <= 0) spill(c, this.track, sideOf(corner) * 1.4, 0.5); this.ev({ t: 'out', car: c.id }); } }
    c.damage = harm(c.parts);
  }
  /** A car that got away from its driver: a free body on its four tyres until it is back in hand. */
  private tumble(c: Car, inp: Input, dt: number): void {
    const tr = this.track, mine = c.mode === 'drive' && !c.out, tune = this.o.tune; c.boosting = c.wing = false; c.tow = 0; c.spin *= 1 - 8 * dt; let h: Hands | null;
    if (c.out) h = { turn: clamp(roll(c) * 0.7 + (Math.sign(c.d) || 1) * 0.05, -LOCK, LOCK), gas: 0, brake: c.v < 12 ? 0.7 : 0.35 };
    else if (mine) h = this.fight(c, inp);
    else { h = gather(c, tr, this.cars, tr.limit(c.s + c.v * 0.12, tyreGrip(c.tyre, c.wear, this.wet) * c.pace * 0.9), dt, this.rnd); if (!h) { this.retire(c); h = { turn: 0, gas: 0, brake: 1 }; } }
    c.gas = Math.max(0, h.gas); c.brake = h.brake; const road = { wet: this.wet, grip: c.human ? tune.grip : 1, power: c.human ? tune.power : 1, down: c.human ? this.trim.down : 1 };
    for (let i = 0; i < 2; i++) {
      coast(c, tr, h, road, dt / 2); this.place3(c); this.hitWall(c); if (c.out) continue;
      const slow = c.v < 3.5 && Math.abs(c.spinV) < 1.2; if (mine ? c.loose <= 0.002 && (slow || held(c, tr, 1.5)) : rejoined(c, tr)) { this.regain(c); break; }
    }
    c.gear = gearOf(Math.max(0, c.v * Math.cos(c.h - c.dir)), c.gear); c.rpm = damp(c.rpm, c.out ? 0 : clamp(Math.max(0.24, c.gas * 0.7, c.v / GEARS[c.gear]), 0, 1), 6, dt);
    // a wreck in the way is lifted off the road once everybody is past; one beside it stays
    if (c.out) { c.outT += c.v < 0.6 ? dt : 0; if (!c.human && c.outT > 3.5 && Math.abs(c.d) < tr.hw + 0.9 && (c.outT > 14 || this.cars.every((o) => !o.human || Math.abs(tr.diff(o.s, c.s)) > 170))) c.gone = true; }
  }
  /** The player in a slide: the wheel is theirs, with a little of the catching done for them, and the throttle waits until the tail is back. */
  private fight(c: Car, inp: Input): Hands {
    const off = Math.abs(wrapPi(c.h - c.dir)), v = Math.max(3, c.v), full = Math.min(CAR.lock * 1.15, (latLimit(v, tyreGrip(c.tyre, c.wear, this.wet)) * 1.1) / (v * v)), own = Math.atan(3.34 * full) + 0.07;
    return { turn: clamp(roll(c) * 0.92 - inp.steer * own + (c.damage > 0 ? pull(c.parts) * 0.1 : 0), -LOCK, LOCK), gas: inp.gas * (c.v < 6 ? 1 : 1 - smooth(0.12, 0.45, off)) * (inp.brake > 0.05 ? 0 : 1), brake: Math.max(inp.brake, off > 1.1 && inp.gas < 0.3 ? 0.5 : 0) };
  }
  /** The driver has the car back: the lap (or the player's own physics) goes on from exactly here. */
  private regain(c: Car): void {
    c.loose = 0; const off = wrapPi(c.h - c.dir);
    if (c.mode === 'ai') { const rel = wrapPi(c.dir - this.track.heading(c.s)); c.yaw = off; c.dv = c.v * Math.sin(rel); c.v = Math.max(0, c.v * Math.cos(rel)); c.pass = null; c.slipT = 0; c.think = 0.4; c.save = c.saveT = c.tries = c.numb = 0; }
    else if (c.v < 3.5) { c.v *= Math.cos(off); c.dir = c.h; } c.spinV = 0;
  }
  /** A rival that cannot go on. */
  private retire(c: Car): void { c.out = true; c.outT = 0; c.pitCall = false; this.ev({ t: 'out', car: c.id }); }

  /** Stuck cars, track limits, the wrong way. */
  private watch(dt: number, inp: Input): void {
    const c = this.me, tr = this.track, out = Math.abs(c.d) > tr.hw + 1.15;
    if (out && this.offT === 0 && c.v > 18) this.ev({ t: 'off' });
    this.offT = out ? this.offT + dt : 0;
    if (out && c.v > 20 && c.hitT <= -0 && this.limitT <= 0 && this.offT > 0.28 && c.laps >= 0) {
      this.limitT = 5;
      if (this.o.kind === 'race') { this.warnings++; if (this.warnings % 3 === 0) { c.penalty += LIMIT_PENALTY; this.ev({ t: 'penalty', sec: LIMIT_PENALTY }); } else this.ev({ t: 'limits', n: this.warnings % 3 }); }
      else if (c.valid) { c.valid = false; this.ev({ t: 'void' }); }
    }
    if (!out) this.limitT -= dt;
    const wrong = Math.abs(wrapPi(c.dir - tr.heading(c.s))) > 2.1 && c.v > 3, trying = inp.gas > 0.3 || inp.brake > 0.3;
    c.stuck = (Math.abs(c.v) < 2.5 && trying && this.time > 5) || wrong ? c.stuck + dt : 0;
    if (inp.recover || c.stuck > 2.6) this.recover(c);
  }
  /** Trying and trying and getting no further (dug in, up against a barrier): the marshals put the car back on the road. */
  private ahead(dt: number, inp: Input): void {
    const c = this.me; this.farD = Math.min(this.farD, c.dist + 10); if (c.dist > this.farD + 3) { this.farD = c.dist; this.farT = 0; } else if (inp.gas > 0.3 || inp.brake > 0.3) this.farT += dt;
    if (this.farT > 6 && this.time > 8) this.recover(c);
  }
  /** Back on the road, slowly. */
  recover(c: Car): void { if (c.mode !== 'drive' || c.out) return; c.loose = 0; c.spinV = 0; Object.assign(c.bob, { up: 0, upV: 0, roll: 0, rollV: 0, pitch: 0, pitchV: 0 }); c.d = clamp(this.track.read(this.track.line, c.s), -2, 2); c.v = 14; c.stuck = 0; c.hitT = 1; this.farD = c.dist; this.farT = 0; this.toWorld(c); c.slip = 0; this.ev({ t: 'recover' }); }
  /** The autopilot takes the player's car (after the flag, in the menu show and in tests) or gives it back. */
  autopilot(on: boolean, pace = 0.86): void {
    const c = this.me; if (c.out) return; if (c.mode === 'pit' || c.mode === 'hold') { if (on) c.pace = pace; return; }
    if (on && c.mode !== 'ai') { c.mode = 'ai'; c.pace = pace; c.dv = Math.sin(wrapPi(c.dir - this.track.heading(c.s))) * c.v; c.v = Math.max(6, c.v); }
    if (!on && c.mode === 'ai') { c.mode = 'drive'; }
  }

  // ---------------------------------------------------------------- the rivals

  /** How fast a car crosses the road (to the left). */
  private sideways(o: Car): number { return o.net ? o.net.dv : o.mode === 'ai' && !adrift(o) ? o.dv : o.v * Math.sin(wrapPi(o.dir - this.track.heading(o.s))); }
  private steerAi(c: Car, dt: number): void {
    const tr = this.track, room = tr.hw - 1.12, grip = tyreGrip(c.tyre, c.wear, this.wet) * c.pace * (c.damage > 0 ? gripLeft(c.parts, c.v) : 1), v = c.v;
    if (c.stuck < 0) { c.stuck += dt; if (c.stuck < 0) return; }   // reaction to the lights
    c.think -= dt; c.passT -= dt; c.tow = damp(c.tow, this.towOf(c), 5, dt); this.wingOf(c);
    const start = c.dist < 260 && c.laps < 1;
    let lo = -room, hi = room, ahead: Car | null = null, gap = Infinity, trouble = false, toL = 9, toR = 9;
    for (const o of this.cars) {
      if (o === c || o.mode === 'pit' || o.gone) continue;
      const ds = tr.diff(c.s, o.s);
      // a car in trouble ahead: off the throttle, and round it on the side with room, seen from further away
      if (adrift(o)) {
        if (ds < -7 || ds > 20 + v * 1.7) continue; trouble = true; const wide = breadth(o, tr) + 1.35, at = o.d + clamp(o.v * Math.sin(wrapPi(o.dir - tr.heading(o.s))) * clamp(ds / Math.max(8, v), 0, 0.7), -4, 4), left = at + wide <= room, right = at - wide >= -room;
        if (Math.abs(at) < tr.hw + wide - 0.6 && ds < 9 + v * 1.1) { if (left && (!right || c.d >= at)) lo = Math.max(lo, at + wide); else if (right) hi = Math.min(hi, at - wide); }
        if (ds > 0 && ds < gap && Math.abs(at - c.d) < wide - 0.1) { gap = ds; ahead = o; } continue;
      }
      if (Math.abs(ds) < 6.4 + Math.max(0, (ds > 0 ? v - o.v : o.v - v)) * 0.25) { const near = Math.max(0.25, (Math.abs(o.d - c.d) - 2.2) * 2.4), od = o.d + clamp(this.sideways(o), -4, 4) * 0.3; if (o.d > c.d) { hi = Math.min(hi, od - 2.25); toL = Math.min(toL, near); } else { lo = Math.max(lo, od + 2.25); toR = Math.min(toR, near); } }
      if (ds > 0 && ds < 14 + v * 1.15 && ds < gap && Math.min(Math.abs(o.d - c.d), Math.abs(o.d - c.d + clamp(this.sideways(o), -4, 4) * 0.4)) < 2.7) { gap = ds; ahead = o; }
    }
    const look = c.s + v * 0.34, lineD = tr.read(tr.line, look), bend = Math.abs(tr.read(tr.lk, c.s + v * 0.5));
    let want = start ? lerp(c.d, lineD, smooth(60, 260, c.dist)) : lineD + c.bias * (1 - smooth(0.002, 0.008, bend));
    let vmax = tr.limit(c.s + v * 0.03, grip);
    // off the line a bend is slower
    vmax *= 1 - clamp(Math.abs(c.d - tr.read(tr.line, c.s)) - 0.8, 0, 6) * 0.011 * smooth(0.003, 0.01, bend);
    if (trouble) vmax = Math.min(vmax * 0.9, Math.max(v - 14 * dt, 45));
    // passing: pull out when faster and there is room; the inside of the next bend first
    if (ahead && c.think <= 0) {
      c.think = 0.22 + this.rnd() * 0.2;
      const closing = Math.min(vmax, v + 6) > ahead.v + 0.6 || c.tow > 0.35, dare = bend < 0.0035 || (this.rnd() < c.who.nerve * 0.35 && gap < 12);
      if (closing && dare && gap < 10 + v * 0.5) {
        const nb = tr.nextBend(c.s), inside = nb && tr.wrap(nb.apex - c.s) < 340 ? nb.side : 0;
        const opts = [1, -1].map((side) => { const d = ahead!.d + side * 2.75, fit = d > lo - 0.2 && d < hi + 0.2 && Math.abs(d) < room; let q = fit ? 10 : -99; q += side === inside ? 2.5 : 0; q -= Math.abs(d - c.d) * 0.8; for (const o of this.cars) { if (o === c || o === ahead) continue; const ds = tr.diff(c.s, o.s); if (ds > -8 && ds < gap + 22 && Math.abs(o.d - d) < 2.2) q -= 7; } return { d, q }; }).sort((a, b) => b.q - a.q);
        if (opts[0].q > 1) { c.pass = opts[0].d; c.passT = 1.6 + this.rnd(); }
      }
      // spend the battery where it helps
      c.boosting = c.battery > 0.25 && bend < 0.003 && (gap < 45 || this.rnd() < 0.15) && v > 40;
    } else if (c.think <= 0) { c.think = 0.4; c.boosting = c.battery > 0.8 && bend < 0.003 && v > 45; }
    if (c.pass !== null) { if (c.passT <= 0 || (!ahead && c.passT < 1.2)) c.pass = null; else want = lerp(c.pass, lineD, smooth(0.004, 0.014, bend) * 0.45); }
    // a mistake: too deep into a bend, wide on the way out
    if (c.slipT > 0) { c.slipT -= dt; want = lineD - c.slipSide * 3.4 * Math.min(1, c.slipT); vmax *= 0.9; c.slip = 0.7; }
    else if (!start && !c.human && bend > 0.007 && this.rnd() < (this.o.tune.slips / 60) * dt * 6 * (1.35 - c.who.skill)) { c.slipT = 1.5; c.slipSide = Math.sign(tr.read(tr.lk, c.s + v * 0.5)) || 1; if (this.o.tune.sim && this.rnd() < SPIN * (1.5 - c.who.skill)) { if (this.rnd() < BIG) c.locks = 20; else { spill(c, tr, c.slipSide * (1.6 + this.rnd() * 2.6), 0.4); return; } } }
    if (c.locks > 0) c.locks -= dt;
    want = lo > hi ? (lo + hi) / 2 : clamp(want, lo, hi); want = clamp(want, -room, room);
    // behind a car: keep off its gearbox
    if (ahead && Math.abs(ahead.d - c.d) < (adrift(ahead) ? breadth(ahead, tr) + 1.2 : 2.05)) { const free = gap - 6.1; vmax = Math.min(vmax, Math.max(3, Math.min(ahead.v + (free - 0.5) * 1.25, Math.sqrt(ahead.v ** 2 + 52 * Math.max(0, free - 0.4))) + (c.pass !== null ? 2.4 : 0))); }
    // still beside the road
    if (c.yaw) { c.yaw *= Math.exp(-4 * dt); if (Math.abs(c.yaw) < 0.003) c.yaw = 0; } if (Math.abs(c.d) > tr.hw + 0.6) vmax = Math.min(vmax, 20);
    // pedals
    let gas = 1, brake = 0; const full = this.engine(c, 1, dt, 1), tract = tractLimit(v, tyreGrip(c.tyre, c.wear, this.wet) * lerp(1, c.pace, 0.45)) * (start ? 0.93 : 1);
    const ang = tr.read(tr.lk, c.s) * v * v, use = clamp(Math.abs(ang) / latLimit(v, grip), 0, 1), pull = Math.min(full, tract * Math.sqrt(Math.max(0.12, 1 - use * use * 0.9)));
    let ax: number;
    if (v > vmax + 0.02) { const need = (v - vmax) / dt; ax = -Math.min(need, brakeLimit(v, grip) * 1.08); brake = clamp(-ax / brakeLimit(v, grip), 0, 1); gas = 0; c.battery = Math.min(1, c.battery + brake * dt * 0.135); if (c.locks > 0 && v > 54 && brake > 0.5) { c.locks = 0; spill(c, tr, (this.rnd() - 0.5) * 1.6, 0.4); c.numb = 1.9 + this.rnd() * 0.6; return; } }
    else { ax = Math.min(pull - G * tr.slope(c.s), (vmax - v) / dt); gas = clamp(ax / Math.max(0.5, pull), 0.25, 1); }
    c.v = Math.max(0, v + ax * dt);
    // sideways: smooth, no faster than the tyres would
    const lim = Math.min(5.5, 0.6 + v * 0.075), dv = clamp((want - c.d) * 1.9 + (tr.read(tr.line, c.s + v * 0.1) - tr.read(tr.line, c.s)) * (c.pass === null && c.slipT <= 0 ? 6 : 0), -Math.min(lim, toR), Math.min(lim, toL));
    c.dv = damp(c.dv, dv, c.dv > toL || c.dv < -toR ? 14 : 5.5, dt); { const far = Math.max(room + 1, Math.abs(c.d)); c.d = clamp(c.d + c.dv * dt, -far, far); }
    const k = tr.read(tr.k, c.s), ds = (c.v * dt) / Math.max(0.4, 1 - k * c.d); c.dist += ds; c.s = tr.wrap(c.s + ds);
    const p = tr.point(c.s, c.d); c.x = p.x; c.y = p.y; c.z = p.z;
    c.dir = wrapPi(tr.heading(c.s) + Math.atan2(c.dv, Math.max(8, c.v))); c.h = c.dir + 0.05 * (ang / 40) + (c.slipT > 0 ? c.slipSide * 0.08 * c.slipT : 0) + c.yaw;
    c.gas = gas; c.brake = brake; c.ax = damp(c.ax, ax, 10, dt); c.ay = damp(c.ay, ang, 10, dt); c.steer = damp(c.steer, clamp((k * c.v * c.v) / 32 + c.dv * 0.04, -1, 1), 8, dt);
    c.gear = gearOf(c.v, c.gear); c.rpm = damp(c.rpm, clamp(c.v / GEARS[c.gear], 0.3, 1), 40, dt); if (c.slipT <= 0) c.slip = damp(c.slip, brake > 0.95 ? 0.15 : 0, 8, dt);
    const over = Math.abs(c.d) - tr.hw; c.ground = over > -0.5 ? 1 : 0;
    // tyres that are worn out or wrong for the road: into the pits
    if (!c.human && !c.pitCall && this.o.kind === 'race') {
      const left = this.o.laps - c.laps - 1, wrong = (this.wet > 0.55 && c.tyre !== 'rain') || (this.wet < 0.25 && this.rain < 0.2 && c.tyre === 'rain'), km = ((left + 1 - (c.s / tr.len)) * tr.len) / 1000;
      if (left >= 1 && c.laps >= 0 && (wrong || (c.damage > 0 && needsPit(c.parts)) || (c.wear > 0.72 && c.wear + km * TYRE[c.tyre].wear > 1.08))) { c.pitCall = true; c.pitTyre = this.wet > 0.45 ? 'rain' : km * TYRE.soft.wear < 0.95 ? 'soft' : km * TYRE.medium.wear < 0.95 ? 'medium' : 'hard'; }
    }
  }

  // ---------------------------------------------------------------- the pit lane

  callPit(tyre: TyreId): void {
    const c = this.me; if (c.mode === 'pit' || c.done || c.out) return;
    if (c.pitCall && c.pitTyre === tyre) { c.pitCall = false; this.ev({ t: 'pitCall', on: false }); return; }
    c.pitCall = true; c.pitTyre = tyre; this.ev({ t: 'pitCall', on: true });
  }
  /** Into the lane? Checked when a car passes the entry. */
  private pitEntry(c: Car, was: number): void {
    if (c.mode === 'pit' || c.done || c.out || c.net || c.loose > 0 || this.o.kind !== 'race') return;
    const a = this.track.diff(0, was), b = this.track.diff(0, c.s);
    // a player who steers into the lane wants to stop
    if (c.human && !c.pitCall && b > -PIT_IN + 20 && b < -PIT_IN + 95 && c.d * this.track.def.pit > this.track.hw + 3 && c.dist > 0 && c.laps < this.o.laps - 1) { c.mode = 'pit'; c.pitT = 0; c.pitFrom = c.d; c.pitTyre = this.wet > 0.45 ? 'rain' : c.tyre === 'rain' ? 'medium' : c.tyre; this.ev({ t: 'pitIn' }); return; }
    if (!c.pitCall) return;
    if (a < -PIT_IN && b >= -PIT_IN && b < -PIT_IN + 60 && c.dist > 0 && c.laps < this.o.laps - 1) { c.mode = 'pit'; c.pitT = 0; c.pitFrom = c.d; c.pitCall = false; if (c.human) this.ev({ t: 'pitIn' }); }
  }
  private pit(c: Car, dt: number): void {
    const tr = this.track, ds0 = tr.diff(0, c.s), box = tr.box(c.team) + (this.cars.some((o) => o !== c && o.mode === 'pit' && o.team === c.team && o.pitT > 0 && o.pitT < 90) ? -9 : 0);
    let vt = ds0 < -PIT_IN + 70 ? Math.max(PIT_SPEED, PIT_SPEED + (-PIT_IN + 70 - ds0) * 0.62) : ds0 > PIT_OUT - 75 ? 95 : PIT_SPEED;
    const toBox = box - ds0;
    if (c.pitT === 0 && toBox > 0) vt = Math.min(vt, Math.sqrt(2 * 9 * Math.max(0, toBox)) + 0.25);
    if (c.pitT === 0 && toBox < 0.05 && toBox > -6) { c.v = 0; c.pitT = 0.001; if (c.human) this.ev({ t: 'pitStop', tyre: c.pitTyre }); }
    if (c.pitT > 0 && c.pitT < 90) {
      // the crew at work (stop.ts has the timeline, crew.ts plays it)
      if (c.pitT === 0.001) c.pitFix = c.damage > 0 ? repair(c.parts) : 0; c.v = 0; const was = c.pitT, end = stopTime(c.pitFix); c.pitT += dt;
      if (was < FITTED && c.pitT >= FITTED) { c.tyre = c.pitTyre; c.wear = 0; } if (c.damage > 0 && c.pitT >= NOSE_ON + c.pitFix) { c.damage = 0; mend(c.parts); }
      if (c.pitT >= end) { c.stops++; c.pitT = 99; if (c.human) this.ev({ t: 'pitOut' }); }
    }
    else c.v += clamp(vt - c.v, -26 * dt, (ds0 > PIT_OUT - 75 ? 13 : 10) * dt);
    // hold back behind a car in the lane
    for (const o of this.cars) if (o !== c && o.mode === 'pit') { const q = tr.diff(c.s, o.s); if (q > 0 && q < 9 && o.pitT < 90 && o.pitT > 0 && tr.box(o.team) !== box) continue; else if (q > 0 && q < 8 && o.v < c.v) c.v = Math.max(0, o.v); }
    c.dist += c.v * dt; c.s = tr.wrap(c.s + c.v * dt);
    const ds = tr.diff(0, c.s), boxIn = smooth(16, 2, Math.abs(ds - box)) * 3.1 * Math.sign(tr.pitD), d = tr.pitOffset(ds, c.pitFrom) + boxIn; c.dv = damp(c.dv, (d - c.d) / dt, 20, dt); c.d = d;
    const p = tr.point(c.s, c.d); c.x = p.x; c.y = p.y; c.z = p.z; c.dir = wrapPi(tr.heading(c.s) + clamp(Math.atan2(c.dv, Math.max(6, c.v)), -0.35, 0.35)); c.h = c.dir; c.gas = 0.4; c.brake = 0; c.slip = 0; c.wing = false; c.boosting = false; c.ground = 0;
    c.gear = gearOf(c.v, c.gear); c.rpm = damp(c.rpm, 0.35 + c.v / 60, 8, dt); c.battery = Math.min(1, c.battery + dt * 0.03); c.steer = clamp(c.dv * 0.1, -1, 1);
    if (ds > PIT_OUT && ds < PIT_OUT + 90) { c.mode = c.human && !c.done ? 'drive' : 'ai'; c.dv = 0; c.pitT = 0; c.think = 0.5; }
  }

  // ---------------------------------------------------------------- contacts

  private at: Meet = { x: 0, z: 0, nx: 0, nz: 0, deep: 0 }; private knock: Knock = { hit: 0, push: 0, rub: 0 }; private ka: Kin = { vx: 0, vz: 0, w: 0 }; private kb: Kin = { vx: 0, vz: 0, w: 0 };
  /** Two cars in one place: they part by what they weigh, how they met and where (body.ts); then each of them drives on, is thrown off, or breaks. */
  private clash(): void {
    const cars = this.cars, tr = this.track, m = this.at, q = this.knock, ka = this.ka, kb = this.kb;
    for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) {
      const a = cars[i], b = cars[j]; if (a.mode === 'pit' || b.mode === 'pit' || a.gone || b.gone || this.silent(a) || this.silent(b) || Math.abs(tr.diff(a.s, b.s)) > 7 || !meet(a, b, m)) continue;
      const both = !!a.net && !!b.net; if (!both) { const half = a.net || b.net ? 1 : 0.5, deep = Math.max(0, m.deep - 0.01) * half; this.nudge(a, -m.nx * deep, -m.nz * deep); this.nudge(b, m.nx * deep, m.nz * deep); }
      kin(a, tr, ka); kin(b, tr, kb); const ax = ka.vx, az = ka.vz, aw = ka.w, bx = kb.vx, bz = kb.vz, bw = kb.w; if (!part(a, b, m, ka, kb, q)) continue;
      // cars that drive in a pack on the lap lean on each other more gently than their lanes say; the first corners break less
      const me = a.human || b.human, pack = !me && !adrift(a) && !adrift(b), early = Math.min(a.dist, b.dist) < 600 ? 0.5 : 1, mild = pack ? early * 0.65 : 1, hit = q.hit * mild;
      if (mild < 1) { ka.vx = ax + (ka.vx - ax) * mild; ka.vz = az + (ka.vz - az) * mild; ka.w = aw + (ka.w - aw) * mild; kb.vx = bx + (kb.vx - bx) * mild; kb.vz = bz + (kb.vz - bz) * mild; kb.w = bw + (kb.w - bw) * mild; }
      const duel = a.id < 2 && b.id < 2 && !!this.o.duel, cap: Cap = duel ? 'wing' : a.out || b.out ? 'keep' : 'all';
      const hurt = q.hit * (me ? early : pack ? mild : 0.8); this.take(a, ka, ax, az, aw, m, hit, q.rub, hurt, cap, pack); this.take(b, kb, bx, bz, bw, m, hit, q.rub, hurt, cap, pack); if (me || hit > 2.5) this.bump(a, b, hit + Math.min(4, q.rub * 0.12) + 0.6, m);
    }
  }
  /** One side of a hit: `k` is the car's motion after it, the numbers beside it the one before. */
  private take(c: Car, k: Kin, vx: number, vz: number, w: number, m: Meet, hit: number, rub: number, hurt: number, cap: Cap, pack: boolean): void {
    const sn = Math.sin(c.h), cs = Math.cos(c.h), dx = k.vx - vx, dz = k.vz - vz, ahead = dx * sn + dz * cs, side = dx * cs - dz * sn, turn = k.w - w, x = m.x - c.x, z = m.z - c.z, l = x * sn + z * cs, b = x * cs - z * sn;
    // the springs: thrown over by a push from the side, up when wheels climb each other or a nose goes under a tail
    if (hit > 1) jolt(c, Math.abs(b) > 0.6 && Math.abs(l) > 0.7 && rub > 9 && hit > 2 ? Math.min(2, rub * 0.035 + hit * 0.05) : l < -2 && hit > 8 ? Math.min(1.8, hit * 0.08) : 0, clamp(side * 0.32, -1.8, 1.8), clamp(ahead * 0.1 + (l < -2 ? -hit * 0.06 : 0), -1.5, 1.5));
    if (c.net) return; const soft = c.human && !this.o.tune.sim;
    if (!soft && (adrift(c) || (pack ? hit > 4 : Math.abs(turn) > (c.human ? 0.42 : 0.5) || Math.abs(side) > 1.7))) { free(c, k, hit < 2.5 && adrift(c) ? 0 : clamp(0.12 + Math.abs(turn) * 0.1, 0.15, 0.5)); if (c.mode === 'ai' && hit > 10) c.numb = Math.max(c.numb, Math.min(0.6, hit * 0.03)); }
    else if (c.mode === 'ai') { const h = this.track.heading(c.s), s = Math.sin(h), q = Math.cos(h); c.v = Math.max(0, k.vx * s + k.vz * q); c.dv = clamp(k.vx * q - k.vz * s, -8, 8); c.yaw = clamp(c.yaw + turn * 0.05, -0.12, 0.12); }
    else {   // the player keeps the wheel: a push, a twitch (Easy takes the sting out of it)
      const e = soft ? 0.55 : 1, nx = vx + dx * e, nz = vz + dz * e, back = c.v < 0, v = Math.hypot(nx, nz); if (v > 0.3) c.dir = wrapPi((soft ? Math.atan2(vx, vz) + clamp(wrapPi(Math.atan2(nx, nz) - Math.atan2(vx, vz)), -0.09, 0.09) : Math.atan2(nx, nz)) + (back ? Math.PI : 0)); c.v = back ? -v : v; c.h = wrapPi(c.h + clamp(turn * 0.05, -0.08, 0.08));
    }
    if (hurt > 3 && c.strikeT <= 0) { const on: Blow['on'] = l > 2 ? 'nose' : l < -2.1 ? 'tail' : 'wheel'; this.blow(c, (l < 0 ? 2 : 0) + (b > 0 ? 0 : 1), on === 'wheel' && Math.abs(l) < 0.7 ? hurt * 0.5 : hurt, on, cap); c.strikeT = 0.2; }
  }
  private bump(a: Car, b: Car, hit: number, m: Meet): void { const c = a.human ? a : b; if (c.hitT <= 0) { this.ev({ t: 'bump', hit, car: a.id, other: b.id, x: m.x, z: m.z }); c.hitT = 0.3; } }
  /** Moves a car by so much of the ground (two cars out of each other). */
  private nudge(c: Car, x: number, z: number): void { const h = this.track.heading(c.s), s = Math.sin(h), k = Math.cos(h); this.shove(c, x * s + z * k, x * k - z * s); }
  private shove(c: Car, ds: number, dd: number): void {
    if (c.net) return;
    if (c.mode === 'drive' || adrift(c)) { const h = this.track.heading(c.s); c.x += Math.sin(h) * ds + Math.cos(h) * dd; c.z += Math.cos(h) * ds - Math.sin(h) * dd; this.place3(c); }
    else { c.s = this.track.wrap(c.s + ds); c.dist += ds; c.d = clamp(c.d + dd, -this.track.hw - 1, this.track.hw + 1); }
  }

  // ---------------------------------------------------------------- the other screen's cars (online)

  /** The other player's car, or null in a solo race. */
  get peer(): Car | null { return this.o.duel ? this.cars[1 - this.o.duel.seat] : null; }
  /** Nothing heard for a while: the car is drawn where it should be, but nobody runs into it. */
  silent(c: Car): boolean { return !!c.net && this.time - c.net.t > 1.2 && this.phase === 'run'; }
  /** Where a car is by now, from its last message. */
  private guess(n: Net): { dist: number; d: number; v: number } {
    const tr = this.track, age = clamp(this.time - n.t, 0, 0.7), v = n.v < 0 ? n.v : Math.max(0, n.v + n.ax * age), s = n.dist, d0 = n.d + n.dv * age, side = tr.read(d0 > 0 ? tr.wallL : tr.wallR, s) - 1;
    return { dist: n.dist + (((n.v + v) / 2) * age) / Math.max(0.4, 1 - tr.read(tr.k, s) * n.d), d: Math.abs(n.d) > side ? n.d : clamp(d0, -side, side), v };
  }
  /** A message about a car: what the picture is off by melts away over the next moments. */
  hear(c: Car, m: Pick<Net, 't' | 'dist' | 'd' | 'v' | 'dv' | 'ax' | 'yaw' | 'w'>): void {
    const n = c.net; if (!n || m.t < n.t) return; const first = n.t < 0; Object.assign(n, m); const g = this.guess(n);
    n.es = c.dist - g.dist; n.ed = c.d - g.d; n.ey = wrapPi(wrapPi(c.h - this.track.heading(c.s)) - n.yaw - n.w * clamp(this.time - n.t, 0, 0.35)); if (first || Math.abs(n.es) > 25 || Math.abs(n.ed) > 6) n.es = n.ed = n.ey = 0;
  }
  private follow(c: Car, dt: number): void {
    const n = c.net!, tr = this.track, k = Math.exp(-7 * dt); if (n.t < 0) return; n.es *= k; n.ed *= k; n.ey *= k;
    const g = this.guess(n), th = tr.heading((c.s = tr.wrap(c.dist = g.dist + n.es))), p = tr.point(c.s, (c.d = g.d + n.ed)); c.x = p.x; c.y = p.y; c.z = p.z; c.v = g.v; c.dv = n.dv; c.ax = damp(c.ax, n.ax, 10, dt); c.ay = damp(c.ay, tr.read(tr.k, c.s) * c.v * c.v, 10, dt);
    c.h = wrapPi(th + n.yaw + n.w * clamp(this.time - n.t, 0, 0.35) + n.ey); c.dir = wrapPi(th + Math.atan2(n.dv, Math.max(8, c.v))); if (c.mode !== 'pit') { const over = Math.abs(c.d) - tr.hw; c.ground = over > 0.4 ? 2 : over > -0.5 ? 1 : 0; } c.gear = gearOf(c.v, c.gear); c.rpm = damp(c.rpm, clamp(c.v / GEARS[c.gear], 0.3, 1), 40, dt);
  }
  /** Seconds to the lights on the guest's screen, from the host's. */
  syncStart(toGo: number): void { this.toGo = toGo; }

  // ---------------------------------------------------------------- tyres and timing

  private wearTyres(c: Car, dt: number): void {
    if (c.mode === 'pit' || c.v < 5) return;
    const hard = 0.6 + 0.55 * Math.min(1, Math.abs(c.ay) / 30) + 0.5 * c.slip + 0.15 * c.brake, dry = c.tyre === 'rain' ? lerp(3.2, 1, smooth(0.1, 0.5, this.wet)) : 1, was = c.wear;
    c.wear = clamp(c.wear + ((c.v * dt) / 1000) * TYRE[c.tyre].wear * hard * dry * (c.human ? this.trim.wear : 0.9), 0, 1);
    if (c.human && was < 0.8 && c.wear >= 0.8 && this.o.kind === 'race') this.ev({ t: 'tyresGone' });
  }

  private timing(c: Car): void {
    if (c.out) return;
    const tr = this.track, L = tr.len;
    while (c.dist >= c.mark * MARK && c.mark < c.marks.length) { c.marks[c.mark] = this.time - Math.max(0, c.dist - c.mark * MARK) / Math.max(5, c.v); c.mark++; }
    const before = tr.wrap(c.s - c.v / 60); this.pitEntry(c, before);
    // checkpoints: the line, sector one, sector two, the line ...
    for (let guard = 0; guard < 3; guard++) {
      const lap = Math.floor(c.next / 3), i = c.next % 3, at = lap * L + (i === 0 ? 0 : tr.sectors[i - 1]); if (c.dist < at) break;
      const now = this.time - (c.dist - at) / Math.max(5, c.v); c.next++;
      if (c.next > 1) this.sector(c, (i + 2) % 3, now - c.sectorStart);
      c.sectorStart = now;
      if (i === 0) this.line(c, lap, now);
    }
  }
  private sector(c: Car, i: number, time: number): void {
    if (c.done) return;
    const all = this.bestSector[i], own = c.bestS[i], tone: Tone = time < all - 1e-4 ? 'purple' : time < own - 1e-4 ? 'green' : 'yellow';
    if (c.valid || this.o.kind === 'race') { if (time < all) this.bestSector[i] = time; if (time < own) c.bestS[i] = time; }
    if (c.human) this.ev({ t: 'sector', i, time, tone, gap: own < Infinity ? time - own : all < Infinity ? time - all : 0 });
  }
  private line(c: Car, lap: number, now: number): void {
    const first = c.laps < 0; c.laps = lap;
    if (!first && !c.done) {
      const time = now - c.lapStart, was = c.best, ok = c.valid || this.o.kind === 'race'; c.last = time;
      const tone: Tone = ok && time < this.bestLap ? 'purple' : ok && time < was ? 'green' : 'yellow';
      if (c.human) this.ev({ t: 'lap', time, tone, valid: ok, gap: this.bestLap < Infinity ? time - this.bestLap : 0, n: lap });
      if (ok && time < was) c.best = time;
      if (ok && time < this.bestLap) { this.bestLap = time; this.bestLapBy = c.id; if (this.o.kind === 'race' && lap > 1) this.ev({ t: 'fastest', car: c.id, time }); }
    }
    c.lapStart = now; c.valid = true; if (this.o.kind !== 'race' && c.damage > 0) { mend(c.parts); c.damage = 0; } if (c.human) { this.onLap?.(lap, this.trace); this.trace = []; }
    if (lap >= this.o.laps && !c.done) { c.done = now; if (c.human) { this.ev({ t: 'finish', place: this.placeOf(c) }); this.autopilot(true, 0.7); } else if (this.o.kind === 'race' && this.cars.every((o) => o === c || !o.done)) this.ev({ t: 'chequer', car: c.id }); }
    else if (c.human && lap === this.o.laps - 1 && this.o.laps > 1) this.ev({ t: 'lastLap' });
  }
  /** Called when the player starts a lap, with the trace of the one before (hot laps). */
  onLap: ((lap: number, trace: number[]) => void) | null = null;

  private sort(): void {
    this.order = this.cars.slice().sort((a, b) => (a.done && b.done ? a.done - b.done : a.done ? -1 : b.done ? 1 : a.out !== b.out ? (a.out ? 1 : -1) : b.dist - a.dist));
  }
  placeOf(c: Car): number { return this.order.indexOf(c) + 1; }
  /** Seconds between a car and one in front of it, from the last mark both passed. */
  gap(front: Car, back: Car): number {
    if (front.done && back.done) return back.done - front.done;
    const m = Math.min(front.mark, back.mark) - 1; if (m < 0) return Math.max(0, front.dist - back.dist) / 60;
    return Math.max(0, back.marks[m] - front.marks[m]);
  }

  /** The final result: everybody still running is timed to the flag at their pace; penalties count; cars that are out come last (time Infinity), by the way they made. */
  classify(): { car: Car; time: number; place: number }[] {
    const L = this.track.len * this.o.laps;
    const t = this.cars.map((c) => ({ car: c, time: c.out ? Infinity : (c.done || this.time + (L - c.dist) / Math.max(20, c.dist / Math.max(1, this.time))) + c.penalty, place: 0 }));
    t.sort((a, b) => (a.car.out || b.car.out ? (a.car.out && b.car.out ? b.car.dist - a.car.dist : a.car.out ? 1 : -1) : a.time - b.time)); t.forEach((r, i) => { r.place = i + 1; }); return t;
  }
}
export { FIELD, MARK, STEP, TYRES };
