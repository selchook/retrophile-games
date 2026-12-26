// Purple Sector online: the room before a race and the messages round it (the race itself: online.ts).
// The host picks the circuit, the laps and the weather, each player their own car and tyres; two players
// never wear the same colours. The host starts; both screens build the circuit, and the lights wait until
// the guest's is ready. The last choices stay for the rematch.
import type Phaser from 'phaser';
import { net } from '@core';
import { CIRCUITS } from './circuits';
import { TEAMS, TYRES, clamp, type TeamId, type TyreId } from './defs';
import { LAPS, WEATHERS, type Meta } from './meta';
import { Link, codeOf, readTable, type CarsMsg, type EndRow } from './online';
import type { Session, Weather } from './race';
import type { SetupId } from './setup';

/** A race as the host starts it: circuit, laps, weather, seed, both teams and tyres, who stands in front. */
export interface Go { id: (typeof CIRCUITS)[number]['id']; laps: number; weather: Weather; seed: number; teams: [TeamId, TeamId]; tyres: [TyreId, TyreId]; first: 0 | 1 }
interface Side { team: TeamId; tyre: TyreId }
interface On { changed(): void; go(g: Go): void; end(rows: EndRow[]): void; /** The other player left the result. */ done(): void }

let kept: { sheet: Pick<Meta, 'circuit' | 'laps' | 'weather' | 'tyre'>; team: TeamId; set: SetupId } | null = null;
const team = (i: unknown): TeamId => TEAMS[clamp(Math.floor(Number(i) || 0), 0, TEAMS.length - 1)].id, tyre = (i: unknown): TyreId => TYRES[clamp(Math.floor(Number(i) || 0), 0, 3)];

export class Room {
  readonly host = net.isHost; readonly seat = net.seat;
  /** What the setup screen shows and changes. */
  readonly sheet: Meta;
  mine: Side; theirs: Side | null = null;
  /** This player's set-up: a matter of the own car, the other screen never needs to know. */
  set: SetupId = kept?.set ?? 'hybrid';
  link: Link | null = null;
  private one = 0.05; private rtt: number[] = []; private here = false; private waited = 0; private gridT = 0; private live = 0; private tick: number;

  constructor(scene: Phaser.Scene, meta: Meta, private on: On) {
    this.sheet = { ...meta, ...(kept?.sheet ?? {}) }; this.mine = { team: kept?.team ?? meta.team, tyre: this.sheet.tyre };
    const hear = (type: string, f: (d: Record<string, unknown>) => void): void => net.onScene(scene, type, (d) => { if (d && typeof d === 'object') f(d as Record<string, unknown>); });
    hear('hi', (d) => {
      this.theirs = { team: team(d.m), tyre: tyre(d.y) };
      if (!this.host && this.theirs.team === this.mine.team) { this.mine.team = this.next(this.mine.team); this.hello(); } else if (this.host) this.tell(); this.on.changed();
    });
    hear('pick', (d) => { if (this.host) return; this.read(d); this.on.changed(); });
    hear('ping', (d) => net.send('pong', { a: d.a }));
    hear('pong', (d) => { const q = performance.now() - Number(d.a); if (q >= 0 && q < 5000) { this.rtt.push(q); if (this.rtt.length > 12) this.rtt.shift(); this.one = Math.min(...this.rtt) / 2000; if (this.link) this.link.one = this.one; } });
    hear('go', (d) => { if (this.host) return; const q = d as { m?: unknown[]; y?: unknown[]; s?: unknown; f?: unknown }; this.read(d); this.start({ id: this.sheet.circuit, laps: this.sheet.laps, weather: this.sheet.weather, seed: Math.floor(Number(q.s) || 1), teams: [team(q.m?.[0]), team(q.m?.[1])], tyres: [tyre(q.y?.[0]), tyre(q.y?.[1])], first: q.f === 1 ? 1 : 0 }); });
    hear('set', () => { this.here = true; });
    hear('grid', (d) => { const s = this.link?.ss; if (this.host || !s || s.phase !== 'grid') return; this.one = this.link!.one = clamp(Number(d.r) || 0, 0, 1); const to = Math.max(0.02, (Number(d.g) || 0) - this.one); if (Math.abs(s.toGo - to) > 0.03) s.syncStart(to); });
    hear('s', (d) => this.link?.take(d as unknown as CarsMsg));
    hear('end', (d) => { const rows = readTable(d, this.link?.ss.cars.length ?? 0); if (rows) this.on.end(rows); });
    hear('bye', () => { if (!this.host) this.on.done(); });
    this.hello(); this.tick = window.setInterval(() => { if (!this.theirs) this.hello(); net.send('ping', { a: Math.round(performance.now()) }); }, 500); scene.events.once('shutdown', () => window.clearInterval(this.tick));
  }
  private read(d: Record<string, unknown>): void { const i = (v: unknown, n: number): number => clamp(Math.floor(Number(v) || 0), 0, n - 1), q = this.sheet; q.circuit = CIRCUITS[i(d.c, CIRCUITS.length)].id; q.laps = LAPS[i(d.l, LAPS.length)]; q.weather = WEATHERS[i(d.w, WEATHERS.length)]; }
  private sheetMsg(): Record<string, unknown> { const q = this.sheet; return { c: CIRCUITS.findIndex((c) => c.id === q.circuit), l: LAPS.indexOf(q.laps as never), w: WEATHERS.indexOf(q.weather as never) }; }
  private hello(): void { net.send('hi', { m: TEAMS.findIndex((q) => q.id === this.mine.team), y: TYRES.indexOf(this.mine.tyre) }); }
  private tell(): void { net.send('pick', this.sheetMsg()); }
  private next(id: TeamId): TeamId { let i = TEAMS.findIndex((q) => q.id === id); do i = (i + 1) % TEAMS.length; while (TEAMS[i].id === this.theirs?.team); return TEAMS[i].id; }

  /** The friend's game is here and has said which car it brings. */
  get ready(): boolean { return this.theirs !== null; }
  /** The setup screen changed something. */
  picked(): void { if (this.host) this.tell(); if (this.sheet.tyre !== this.mine.tyre) { this.mine.tyre = this.sheet.tyre; this.hello(); } }
  /** The next free colours. */
  cycle(): void { this.mine.team = this.next(this.mine.team); this.hello(); }

  /** The host presses the button. */
  begin(): void {
    if (!this.host || !this.theirs || this.live) return; const q = this.sheet, g: Go = { id: q.circuit, laps: q.laps, weather: q.weather, seed: net.seed % 1e6 || 1, teams: [this.mine.team, this.theirs.team], tyres: [this.mine.tyre, this.theirs.tyre], first: net.starter };
    net.send('go', { ...this.sheetMsg(), s: g.seed, m: g.teams.map((k) => TEAMS.findIndex((d) => d.id === k)), y: g.tyres.map((k) => TYRES.indexOf(k)), f: g.first }); this.start(g);
  }
  private start(g: Go): void { if (this.live) return; this.live = 1; const { circuit, laps, weather, tyre: y } = this.sheet; kept = { sheet: { circuit, laps, weather, tyre: y }, team: this.mine.team, set: this.set }; this.on.go(g); }

  /** The circuit stands: the lights wait for both. */
  built(ss: Session, since: () => number): void { ss.cars[1 - this.seat].who.code = codeOf(net.peerName) || 'P2'; this.link = new Link(this.seat, ss, (k, d) => net.send(k, d), since); this.link.one = this.one; ss.syncStart(600); if (!this.host) net.send('set', {}); }
  /** Every frame from the grid on. The host lets the lights begin once both circuits stand (or after 25 s) and passes on the countdown. */
  update(dt: number): void {
    const l = this.link; if (!l) return; l.update(dt); const s = l.ss; if (s.phase !== 'grid') return; this.waited += dt; if (!this.host) return;
    if (s.toGo > 100 && (this.here || this.waited > 25)) s.syncStart(8.4); if (s.toGo < 100 && (this.gridT -= dt) <= 0) { this.gridT = 0.25; net.send('grid', { g: Math.round(s.toGo * 1000) / 1000, r: Math.round(this.one * 1000) / 1000 }); }
  }
  /** The table that closes the race, for the other screen too. */
  close(): EndRow[] { const o = this.link!.table(); net.send('end', { o }); return o; }
  /** The host goes on from the result: the guest's screen follows. */
  bye(): void { if (this.host) net.send('bye', {}); }
  /** Seconds the grid has waited for the other screen. */
  get waiting(): number { return this.link && this.link.ss.toGo > 100 ? this.waited : 0; }
}
