// Istanbul Drive: who is in the houses of taste. Guests sit in twos and threes, talk by turns, eat, sip and read their telephones;
// somebody stands behind the counter, a waiter carries a tray between the tables, people look through the rails. How full a place is
// goes by the hour and the weather. A room fills while nobody sees it and empties the same way. Pure simulation (manners.ts: the hands).
import type { Chair } from './gait';
import type { Soul } from './folk';
import { rnd } from './map';
import { toMap, toVenue, type Kind, type Plan, type Venue } from './venues';

export type Mood = 'rest' | 'sip' | 'eat' | 'chat' | 'text' | 'clasp' | 'work' | 'tray' | 'serve' | 'look' | 'bag' | 'bags' | 'box' | 'greet' | 'none';
/** What the picture has to know of somebody indoors: the floor, the chair, the height of the table (0 none), what the hands do, since when and how long. */
export interface Inn { venue: Venue | null; floor: number; /** Where the floor is not the same everywhere: how high it is at a point. */ ground?: (x: number, z: number) => number; chair: Chair | null; top: number; mood: Mood; t: number; len: number; /** Top and legs of a uniform. */ wear: [number, number] | null; /** Under the roof. */ room: boolean; staff: boolean }
type Guest = Soul & { inn: Inn };
interface Table { x: number; z: number; r: number; out: boolean; seats: number[] }
/** One who walks about: where next, and what for. */
interface Rover { q: Guest; way: [number, number][]; next: number; wait: number; stage: number; held: number }
interface Room { v: Venue; all: Guest[]; tables: { l: Guest[]; t: number; who: number }[]; rovers: Rover[]; staff: Guest[] }

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v));
const CELL = 0.2, BODY = 0.235, WHITE = 0xe9e8e4, BLACK = 0x26282f;
const UNIFORM: Record<Kind, [number, number]> = { kafe: [0x2d3a35, BLACK], lokanta: [WHITE, BLACK], butik: [0x33343c, BLACK], terzi: [0x3a4660, 0x2c3140], canta: [0x4a3f38, 0x2b2725], mucevher: [0x2b2d38, 0x26272f] };

// ---------------------------------------------------------------- the floor plan

/** Where one can walk in a kind of house, worked out once: from the door, between the furniture, out to the terrace. */
export class Nav {
  readonly n: number; readonly m: number; readonly x0: number; readonly z0: number; readonly open: Uint8Array; readonly tables: Table[] = []; /** Places before the rails and shelves: x, z, turn. */ readonly stands: [number, number, number][] = [];
  constructor(readonly p: Plan) {
    this.x0 = -p.w / 2; this.z0 = -p.d; this.n = Math.ceil(p.w / CELL); this.m = Math.ceil((p.d + Math.max(p.t, 0.4)) / CELL); this.open = new Uint8Array(this.n * this.m); const w = p.w / 2, [d0, d1, dz] = p.door, back = Math.min(-0.22, dz - 0.12), B: number[][] = [[-w, back, d0, 0.05], [d1, back, w, 0.05]]; for (const s of p.solid) if (s[5] > 0.36) B.push([s[1], s[2], s[3], s[4]]);
    if (p.t && p.gap) B.push([-w, p.t - 0.2, p.gap[0], p.t + 0.1], [p.gap[1], p.t - 0.2, w, p.t + 0.1], [-w, 0, -w + 0.14, p.t], [w - 0.14, 0, w, p.t]);
    const free = (x: number, z: number): boolean => Math.abs(x) < w - 0.25 && z > -p.d + 0.25 && z < (p.t || 0.3) && B.every(([a, b, c, d]) => Math.hypot(x - clamp(x, a, c), z - clamp(z, b, d)) > BODY);
    // only what the door leads to
    const ok = new Uint8Array(this.n * this.m); for (let j = 0; j < this.m; j++) for (let i = 0; i < this.n; i++) if (free(...this.mid(i, j))) ok[j * this.n + i] = 1; const mid = (d0 + d1) / 2, q = [this.cell(mid, back - 0.35), this.cell(mid, 0.25)].filter((c) => ok[c]); for (const c of q) this.open[c] = 1; for (let k = 0; k < q.length; k++) for (const c of this.round(q[k])) if (ok[c] && !this.open[c]) { this.open[c] = 1; q.push(c); }
    p.seats.forEach((s, i) => { if (!s[6]) return; const bar = s[4] > 0.6, x = s[0] + Math.sin(s[3]) * 0.7, z = s[2] + Math.cos(s[3]) * 0.7, t = bar ? undefined : this.tables.find((o) => Math.hypot(o.x / o.seats.length - x, o.z / o.seats.length - z) < 0.42 && o.out === !!s[5]); if (t) { t.x += x; t.z += z; t.seats.push(i); } else this.tables.push({ x, z, r: 0, out: !!s[5], seats: [i] }); }); for (const t of this.tables) { t.x /= t.seats.length; t.z /= t.seats.length; }
    for (const [out, a, b, c, d, h] of p.solid) { if (out || h < 0.74 || h > 2.75 || c - a > 2.6 && h < 1.2) continue; const mx = (a + c) / 2, mz = (b + d) / 2, wide = c - a > d - b; for (const e of [-0.28, 0.28]) for (const s of [1, -1]) { const x = wide ? mx + e * (c - a) : s > 0 ? c + 0.36 : a - 0.36, z = wide ? (s > 0 ? d + 0.36 : b - 0.36) : mz + e * (d - b); if (this.at(x, z)) this.stands.push([x, z, wide ? (s > 0 ? Math.PI : 0) : s > 0 ? -Math.PI / 2 : Math.PI / 2]); } }
  }
  private mid(i: number, j: number): [number, number] { return [this.x0 + (i + 0.5) * CELL, this.z0 + (j + 0.5) * CELL]; }
  private cell(x: number, z: number): number { const i = Math.floor((x - this.x0) / CELL), j = Math.floor((z - this.z0) / CELL); return i < 0 || j < 0 || i >= this.n || j >= this.m ? -1 : j * this.n + i; }
  private round(c: number): number[] { const i = c % this.n, j = (c / this.n) | 0, o: number[] = []; if (i) o.push(c - 1); if (i < this.n - 1) o.push(c + 1); if (j) o.push(c - this.n); if (j < this.m - 1) o.push(c + this.n); return o; }
  at(x: number, z: number): boolean { const c = this.cell(x, z); return c >= 0 && !!this.open[c]; }
  /** The nearest place one can stand. */
  near(x: number, z: number, least = 0): [number, number] | null { let b: [number, number] | null = null, d0 = 1e9; for (let j = 0; j < this.m; j++) for (let i = 0; i < this.n; i++) { if (!this.open[j * this.n + i]) continue; const [a, c] = this.mid(i, j), d = Math.hypot(a - x, c - z); if (d >= least && d < d0) { d0 = d; b = [a, c]; } } return b; }
  private sees(a: [number, number], b: [number, number]): boolean { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.08); for (let i = 1; i < n; i++) if (!this.at(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false; return true; }
  /** A way between two places, straightened. */
  way(ax: number, az: number, bx: number, bz: number): [number, number][] | null {
    const s = this.at(ax, az) ? ([ax, az] as [number, number]) : this.near(ax, az), e = this.at(bx, bz) ? ([bx, bz] as [number, number]) : this.near(bx, bz); if (!s || !e) return null; const a = this.cell(...s), b = this.cell(...e), from = new Int32Array(this.n * this.m).fill(-1), q = [b]; from[b] = b; for (let k = 0; k < q.length && from[a] < 0; k++) for (const c of this.round(q[k])) if (this.open[c] && from[c] < 0) { from[c] = q[k]; q.push(c); } if (from[a] < 0) return null;
    const P: [number, number][] = [s]; for (let c = a; c !== b; ) { c = from[c]; P.push(this.mid(c % this.n, (c / this.n) | 0)); } P[P.length - 1] = e; const o: [number, number][] = []; for (let i = 0; i < P.length - 1; ) { let j = P.length - 1; while (j > i + 1 && !this.sees(P[i], P[j])) j--; o.push(P[j]); i = j; } return o;
  }
}
const navs = new WeakMap<Plan, Nav>();
export const navOf = (p: Plan): Nav => { let n = navs.get(p); if (!n) navs.set(p, (n = new Nav(p))); return n; };

/** How many of the tables are taken: by the hour, less on the terrace when it rains. */
export function busy(k: Kind, h: number, rain: number, out: boolean): number {
  h %= 24; const bump = (a: number, b: number): number => clamp(Math.min(h - a, b - h) / 0.8 + 0.5, 0, 1), lunch = bump(12, 14.7), eve = bump(18.8, 22.8), v = k === 'kafe' ? 0.24 + 0.34 * bump(8.5, 22) + 0.1 * bump(15, 18.5) : k === 'lokanta' ? 0.10 + 0.6 * lunch + 0.72 * eve + 0.2 * bump(14.5, 18.8) : 0; return Math.min(0.9, v) * (out ? 1 - 0.8 * clamp(rain * 1.6, 0, 1) : 1);
}

// ---------------------------------------------------------------- the rooms

export class Company {
  /** Everybody who is anywhere near. */ readonly list: Soul[] = []; /** How far rooms are filled, how many sit in one at most. */ reach = 40; most = 24; private rooms = new Map<number, Room>(); private tick = 0; private day: number;
  constructor(readonly venues: readonly Venue[], private stand: (x: number, z: number, yaw: number, seed: number, kind: number) => Soul, seed = 1) { this.day = seed; }
  /** The people of one house, let in if need be. */
  private open(v: Venue, hour: number, rain: number): Room { let r = this.rooms.get(v.id); if (!r) { this.rooms.set(v.id, (r = this.fill(v, hour, rain))); this.gather(); } return r; }
  private gather(): void { this.list.length = 0; for (const r of this.rooms.values()) this.list.push(...r.all); }
  /** Who serves behind the counter there. */
  clerk(v: Venue): Soul | null { return this.rooms.get(v.id)?.staff[0] ?? null; }
  staff(v: Venue): readonly Soul[] { return this.rooms.get(v.id)?.staff ?? []; }
  /** Everybody out: another place, another day. */
  clear(): void { this.rooms.clear(); this.list.length = 0; this.day++; }

  private fill(v: Venue, hour: number, rain: number): Room {
    const p = v.plan, nav = navOf(p), all: Guest[] = [], room: Room = { v, all, tables: [], rovers: [], staff: [] }; let n = 0; const R = (): number => rnd(v.id * 977 + n++, this.day, 31), who = [1, 4, 2, 4, 1, 4, 3, 0, 4, 2];
    const put = (x: number, z: number, yaw: number, kind: number, inn: Partial<Inn>): Guest => { const [X, Z] = toMap(v, x, z), q = this.stand(X, Z, wrap(yaw + v.yaw), R(), kind) as Guest; q.inn = { venue: v, floor: v.y, chair: null, top: 0, mood: 'none', t: R() * 3, len: 3 + R() * 3, wear: null, room: z < 0, staff: false, ...inn }; all.push(q); return q; };
    p.staff.forEach(([x, z, yaw, role], i) => { const q = put(x, z, yaw, i % 2 ? 4 : v.kind === 'lokanta' || v.kind === 'kafe' ? 1 : 2, { wear: UNIFORM[v.kind], staff: true, mood: role === 'counter' || role === 'barista' ? 'work' : 'clasp', top: role === 'counter' || role === 'barista' ? 1.0 : 0 }); room.staff.push(q); });
    // twos at most tables, one alone here and there, a full table now and then
    const T = [...nav.tables]; for (let i = T.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [T[i], T[j]] = [T[j], T[i]]; } let sat = 0;
    for (const t of T) { if (R() > busy(v.kind, hour, rain, t.out)) continue; const u = R(), want = t.seats.length < 2 || u < 0.22 ? 1 : u < 0.8 ? 2 : t.seats.length, l: Guest[] = [], S = [...t.seats]; if (want === 2 && S.length > 2) { const a = Math.floor(R() * S.length), sa = p.seats[S[a]]; S.sort((q, r) => Math.hypot(p.seats[r][0] - sa[0], p.seats[r][2] - sa[2]) - Math.hypot(p.seats[q][0] - sa[0], p.seats[q][2] - sa[2])); S.splice(1, S.length - 2); }
      for (const i of S.slice(0, want)) { if (sat >= this.most) break; sat++; const [x, , z, yaw, h, out] = p.seats[i], bar = h > 0.6; l.push(put(x - Math.sin(yaw) * 0.03, z - Math.cos(yaw) * 0.03, yaw, who[Math.floor(R() * who.length)], { chair: { h: h + 0.075, ahead: bar ? 0.16 : 0.42, lean: bar ? -4 : 1 + R() * 6 }, top: bar ? 1.08 : 0.755, mood: 'rest', room: !out })); } if (l.length) room.tables.push({ l, t: R() * 3, who: -1 }); }
    // on their feet: a waiter, or people who look about
    if (v.kind === 'kafe' || v.kind === 'lokanta') { const c = p.staff[0], b = nav.near(c[0], c[1] + 1.95); if (b && room.tables.length) { const q = put(b[0], b[1], 0, 1 + 3 * Math.round(R()), { wear: UNIFORM[v.kind], staff: true, mood: 'clasp' }); room.rovers.push({ q, way: [], next: 0, wait: 1 + R() * 4, stage: 0, held: 0 }); } }
    else if (nav.stands.length && hour > 9.5 && hour < 22) { const m = Math.min(nav.stands.length, v.kind === 'butik' ? 1 + Math.floor(R() * 3) : Math.floor(R() * 2.4)); for (let i = 0; i < m; i++) { const s = nav.stands[Math.floor(R() * nav.stands.length)]; if (all.some((o) => { const [a, b] = toVenue(v, o.x, o.z); return Math.hypot(a - s[0], b - s[1]) < 0.7; })) continue; const q = put(s[0], s[1], s[2], [5, 6, 4, 2, 1, 5][Math.floor(R() * 6)], { mood: 'look', len: 5 + R() * 9 }); q.lat = q.yaw; room.rovers.push({ q, way: [], next: 0, wait: 4 + R() * 8, stage: 0, held: 0 }); } }
    return room;
  }

  /** eye: where the picture is taken; hero: the player on foot. */
  run(dt: number, eye: { x: number; z: number }, hour: number, rain: number, hero: { x: number; z: number } | null, crowd = 1): void {
    this.tick -= dt; if (this.tick <= 0) { this.tick = 0.4; let change = false; for (const [id, r] of this.rooms) if (Math.hypot(r.v.x - eye.x, r.v.z - eye.z) > this.reach + 14) { this.rooms.delete(id); change = true; } const l = this.venues.filter((v) => !this.rooms.has(v.id) && Math.hypot(v.x - eye.x, v.z - eye.z) < this.reach); for (const v of l) { const m = this.most; this.most = Math.round(m * crowd); this.rooms.set(v.id, this.fill(v, hour, rain)); this.most = m; change = true; } if (change) this.gather(); }
    for (const r of this.rooms.values()) {
      const far = Math.hypot(r.v.x - eye.x, r.v.z - eye.z), home = !!hero && Math.hypot(r.v.x - hero.x, r.v.z - hero.z) < 11; for (const q of r.all) { q.inn.t += dt; }
      for (const t of r.tables) { t.t -= dt; if (t.t <= 0) this.turn(r, t); }
      for (const q of r.staff) { const i = q.inn; if (home && hero) { const dx = hero.x - q.x, dz = hero.z - q.z, d = Math.hypot(dx, dz), off = wrap(Math.atan2(dx, dz) - q.yaw); q.look = d < 5.5 && Math.abs(off) < 2 ? clamp(off, -1.15, 1.15) : 0; if (d < 2.6 && i.mood === 'work') { i.mood = 'none'; i.t = 0; } } else q.look = 0; if (i.mood === 'none' && i.t > 4) i.mood = i.top ? 'work' : 'clasp'; }
      if (far < 34) for (const o of r.rovers) this.rove(dt, r, o, hero);
    }
  }
  /** At a table: whose turn it is to speak, and what the others do meanwhile. */
  private turn(r: Room, t: Room['tables'][number]): void {
    const l = t.l, n = l.length, eats = r.v.kind === 'lokanta'; t.t = 2.2 + Math.random() * 4.2; const set = (q: Guest, m: Mood, len: number): void => { q.inn.mood = m; q.inn.t = 0; q.inn.len = len; };
    if (n < 2) { const q = l[0]; q.look = 0; if (q.inn.t < q.inn.len) return; const u = Math.random(); if (u < 0.42) set(q, 'text', 7 + Math.random() * 14); else if (u < 0.72) set(q, eats ? 'eat' : 'sip', eats ? 8 : 4.4); else set(q, 'rest', 3 + Math.random() * 5); return; }
    t.who = Math.random() < 0.86 ? (t.who + 1 + Math.floor(Math.random() * (n - 1))) % n : -1; const sp = l[Math.max(0, t.who)];
    l.forEach((q, i) => { const to = i === t.who ? l[(i + 1) % n] : sp === q ? l[(i + 1) % n] : sp, off = wrap(Math.atan2(to.x - q.x, to.z - q.z) - q.yaw); q.look = clamp(off, -1.1, 1.1) * (t.who < 0 ? 0.4 : 0.9); if (i === t.who) { set(q, 'chat', t.t); return; } if (q.inn.mood !== 'chat' && q.inn.t < q.inn.len) return; const u = Math.random(); if (u < (eats ? 0.5 : 0.36)) set(q, eats && u < 0.38 ? 'eat' : 'sip', eats && u < 0.38 ? 7 + Math.random() * 4 : 4.4); else set(q, 'rest', 2 + Math.random() * 4); });
  }
  private rove(dt: number, r: Room, o: Rover, hero: { x: number; z: number } | null): void {
    const q = o.q, v = r.v, nav = navOf(v.plan), serves = q.inn.staff, [x, z] = toVenue(v, q.x, q.z);
    if (o.next < o.way.length) { // on the way
      const g = o.way[o.next], dx = g[0] - x, dz = g[1] - z, d = Math.hypot(dx, dz), last = o.next === o.way.length - 1, to = wrap(Math.atan2(dx, dz) + v.yaw), off = wrap(to - q.yaw); q.yaw = wrap(q.yaw + clamp(off, -dt * 4.6, dt * 4.6)); let want = (serves ? 1.18 : 0.92) * Math.max(0, Math.cos(Math.min(1.5, Math.abs(off)))) * (last ? clamp(d * 1.8, 0.3, 1) : 1);
      const ahead = (p: { x: number; z: number }, most: number): boolean => { const a = p.x - q.x, b = p.z - q.z, l = Math.hypot(a, b); return l < most && (a * Math.sin(q.yaw) + b * Math.cos(q.yaw)) / (l || 1) > 0.35; }; if (o.held < 2.5 && ((hero && ahead(hero, 0.85)) || r.rovers.some((p) => p !== o && ahead(p.q, 0.7)))) { want = 0; o.held += dt; } else if (o.held > 0) o.held = Math.max(o.held > 2.4 ? 2.6 : 0, o.held - dt * 0.7) % 2.6;
      q.v += clamp(want - q.v, -dt * 4, dt * 2.6); q.x += Math.sin(q.yaw) * q.v * dt; q.z += Math.cos(q.yaw) * q.v * dt; if (d < (last ? 0.12 : 0.22)) o.next++; q.inn.mood = serves && o.stage < 2 ? 'tray' : 'none'; q.inn.room = z < 0; q.look = 0; if (o.next >= o.way.length) { o.wait = serves ? (o.stage === 1 ? 2.6 : 2 + Math.random() * 7) : 5 + Math.random() * 9; q.inn.t = 0; q.inn.len = o.wait; } return;
    }
    q.v = Math.max(0, q.v - dt * 4); if (q.v > 0) { q.x += Math.sin(q.yaw) * q.v * dt; q.z += Math.cos(q.yaw) * q.v * dt; } const face = (a: number): void => { q.yaw = wrap(q.yaw + clamp(wrap(a - q.yaw), -dt * 4, dt * 4)); }; o.wait -= dt;
    if (serves) {
      if (o.stage === 1) { q.inn.mood = 'serve'; face(q.lat); } else { q.inn.mood = 'clasp'; face(v.yaw); } if (o.wait > 0) return; const c = v.plan.staff[0], bar: [number, number] = [c[0], c[1] + 1.95];
      if (o.stage === 1) { o.way = nav.way(x, z, ...bar) ?? []; o.next = 0; o.stage = 2; return; } const t = r.tables[Math.floor(Math.random() * r.tables.length)], s = t.l[Math.floor(Math.random() * t.l.length)], [a, b] = toVenue(v, s.x + Math.sin(s.yaw) * 0.7, s.z + Math.cos(s.yaw) * 0.7), e = nav.near(a, b, 0.55); if (!e) { o.wait = 5; return; } const way = nav.way(x, z, ...e); if (!way || Math.hypot(e[0] - a, e[1] - b) > 1.35) { o.wait = 1; return; } o.way = way; o.next = 0; o.stage = 1; q.lat = wrap(Math.atan2(a - e[0], b - e[1]) + v.yaw); q.inn.top = s.inn.top;
    } else { q.inn.mood = 'look'; face(q.lat); if (o.wait > 0) return; const s = nav.stands[Math.floor(Math.random() * nav.stands.length)]; if (r.all.some((g) => { if (g === q) return false; const [a, b] = toVenue(v, g.x, g.z); return Math.hypot(a - s[0], b - s[1]) < 0.75; })) { o.wait = 0.6; return; } o.way = nav.way(x, z, s[0], s[1]) ?? []; o.next = 0; q.lat = wrap(s[2] + v.yaw); }
  }
}
