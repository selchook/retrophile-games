// Online duel: both players run the cup side by side, each device simulating only its own athlete.
// Messages (net, `{ t, d }`):
//   'rd' { e }        this player pressed READY on event e's card
//   'go' { e, d }     host → guest: event e starts now; d = the gun's wait (seeded, the same on both)
//   'st' { e, p }     ~13 times a second: the sender's athlete in event e (a few numbers, per event)
//   'mk' { e, m, r, x } the sender's mark in event e (null = no mark); with r = 1 the first run's
//                     mark of a two-run event (bobsleigh, giant slalom: its time; biathlon: the
//                     time leaving the range after the prone bout), sent when that run ends, so the
//                     boards show it during the second run; x: more about it (the biathlon's misses)
// The other side's athlete is drawn from 'st' about 110 ms behind, interpolated. A side that never
// answers is waited for 25 s at most; then the event starts (or its mark counts as none) anyway.
import Phaser from 'phaser';
import { net, rng } from '@core';
import { EVENTS } from './scoring';

const SEND_EVERY = 0.075;
const BEHIND = 0.11;
export const WAIT_LIMIT = 25;

interface Snap { at: number; p: number[] }

/** The gun's wait for event e (seconds from READY to the gun), the same on both screens. */
export function gunWait(e: number, seed: number): number {
  const r = rng.seeded((seed + 7919 * (e + 1)) >>> 0);
  return 1.1 + r() * 1.3;
}

export class Duel {
  private snaps: Snap[][] = EVENTS.map(() => []);
  /** The opponent's marks by event (NaN = no mark), undefined until they arrive. */
  readonly marks: (number | undefined)[] = EVENTS.map(() => undefined);
  /** The opponent's first-run marks of the two-run events, undefined until they arrive. */
  readonly runMarks: (number | undefined)[] = EVENTS.map(() => undefined);
  /** What came with each mark and first-run mark (the biathlon's misses per bout). */
  readonly extras: (number[] | undefined)[] = EVENTS.map(() => undefined);
  readonly runExtras: (number[] | undefined)[] = EVENTS.map(() => undefined);
  private myReady = new Set<number>();
  private peerReady = new Set<number>();
  private started = new Set<number>();
  /** 'go' messages that came before this side's READY (event → the gun's wait). */
  private goSeen = new Map<number, number>();
  private waitT = -1;
  private waitFor = -1;
  private sendT = 0;
  private clock = 0;
  /** Event e starts with the gun wait d. */
  onGo: ((e: number, d: number) => void) | null = null;
  /** A mark of the opponent came in. */
  onMark: ((e: number) => void) | null = null;

  constructor(private scene: Phaser.Scene) {
    net.onScene(scene, 'st', (d: { e: number; p: number[] }) => {
      if (!d || typeof d.e !== 'number' || !Array.isArray(d.p)) return;
      const list = this.snaps[d.e];
      if (!list) return;
      list.push({ at: this.clock, p: d.p.map(Number) });
      if (list.length > 40) list.shift();
    });
    net.onScene(scene, 'rd', (d: { e: number }) => {
      if (typeof d?.e !== 'number') return;
      this.peerReady.add(d.e);
      if (net.isHost && this.myReady.has(d.e)) this.sendGo(d.e);
    });
    net.onScene(scene, 'go', (d: { e: number; d: number }) => {
      if (typeof d?.e !== 'number') return;
      this.fire(d.e, typeof d.d === 'number' ? d.d : gunWait(d.e, net.seed));
    });
    net.onScene(scene, 'mk', (d: { e: number; m: number | null; r?: number; x?: unknown }) => {
      if (typeof d?.e !== 'number' || d.e < 0 || d.e >= EVENTS.length) return;
      const x = Array.isArray(d.x) ? d.x.map(Number).filter(Number.isFinite).slice(0, 4) : undefined;
      if (d.r === 1) {
        if (this.runMarks[d.e] !== undefined) return;
        this.runMarks[d.e] = typeof d.m === 'number' ? d.m : NaN;
        this.runExtras[d.e] = x;
        this.onMark?.(d.e);
        return;
      }
      if (this.marks[d.e] !== undefined) return;
      this.marks[d.e] = typeof d.m === 'number' ? d.m : NaN;
      this.extras[d.e] = x;
      this.onMark?.(d.e);
    });
  }

  /** This player is ready for event e. */
  ready(e: number): void {
    this.myReady.add(e);
    net.send('rd', { e });
    this.waitFor = e;
    this.waitT = 0;
    if (net.isHost && this.peerReady.has(e)) this.sendGo(e);
    // the host started without this side (it waited WAIT_LIMIT): go at once
    else if (!net.isHost && this.goSeen.has(e)) this.fire(e, this.goSeen.get(e)!);
  }

  /** True while this side waits for the other to press READY. */
  get waiting(): boolean {
    return this.waitFor >= 0 && !this.started.has(this.waitFor);
  }

  /**
   * Host: event e starts. Sent again when the guest's READY comes after the host has already
   * started alone (WAIT_LIMIT), so a late guest starts at once instead of waiting out its own limit.
   */
  private sendGo(e: number): void {
    const d = gunWait(e, net.seed);
    net.send('go', { e, d });
    this.fire(e, d);
  }

  private fire(e: number, d: number): void {
    if (this.started.has(e)) return;
    if (!this.myReady.has(e)) {
      // a 'go' before this side's READY: start as soon as READY is pressed
      this.goSeen.set(e, d);
      return;
    }
    this.started.add(e);
    this.waitFor = -1;
    this.onGo?.(e, d);
  }

  /** Real seconds; fallbacks for a silent opponent. */
  update(rdt: number): void {
    this.clock += rdt;
    this.sendT -= rdt;
    if (this.waitFor >= 0 && !this.started.has(this.waitFor)) {
      this.waitT += rdt;
      const e = this.waitFor;
      if (this.waitT > WAIT_LIMIT) {
        if (net.isHost) this.sendGo(e);
        else this.fire(e, gunWait(e, net.seed));
      }
    }
  }

  /** Sends this player's state in event e, at most every 75 ms. */
  send(e: number, p: number[]): void {
    if (this.sendT > 0) return;
    this.sendT = SEND_EVERY;
    net.send('st', { e, p });
  }

  sendMark(e: number, m: number, x?: number[]): void {
    net.send('mk', { e, m: Number.isFinite(m) ? m : null, ...(x ? { x } : {}) });
  }

  /** The first run's mark of a two-run event. */
  sendRunMark(e: number, m: number, x?: number[]): void {
    net.send('mk', { e, m: Number.isFinite(m) ? m : null, r: 1, ...(x ? { x } : {}) });
  }

  /** The opponent's state in event e, about 110 ms behind and interpolated; null before any. */
  peerAt(e: number): number[] | null {
    const list = this.snaps[e];
    if (!list?.length) return null;
    const at = this.clock - BEHIND;
    let i = list.length - 1;
    while (i > 0 && list[i].at > at) i--;
    const a = list[i], b = list[Math.min(list.length - 1, i + 1)];
    if (a === b || b.at <= a.at) return a.p;
    const k = Phaser.Math.Clamp((at - a.at) / (b.at - a.at), 0, 1);
    return a.p.map((v, j) => v + ((b.p[j] ?? v) - v) * k);
  }

  /** Seconds since the last state of event e came in (a stalled opponent). */
  silentFor(e: number): number {
    const list = this.snaps[e];
    return list?.length ? this.clock - list[list.length - 1].at : Infinity;
  }
}
