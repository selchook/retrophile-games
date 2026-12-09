// Shared pieces of the events: the event interface, the tap-rhythm meter, the start calls of the
// skating race (with false starts), the 3-2-1 countdown of the other events and the rivals' race
// plans. The waits come from the cup (PlayScene): online both screens use the same seeded delay.
import Phaser from 'phaser';
import { t, labelAt, type HudChip } from '@core';
import type { PlayScene } from '../PlayScene';
import { L } from '../layout';
import { calloutStyle } from '../callouts';
import type { PadButton } from '../pad';
import type { EventId } from '../scoring';
import type { Shot } from '../portraits';
import { cy } from '../layout';

export abstract class SportEvent {
  abstract readonly id: EventId;
  /** Milliseconds between the last mark and the results board. */
  resultDelay = 1600;

  constructor(protected s: PlayScene) {}

  /** Places the athletes and the camera (the event card is shown over this). */
  abstract setup(): void;
  /** Starts the event: `wait` = seconds from SET to the gun (or the 3-2-1's length factor). */
  abstract begin(wait: number): void;
  /** Game time `dt` (slow motion applied) and real time `rdt`, in seconds. */
  abstract update(dt: number, rdt: number): void;
  /** The player's own mark once it is in (NaN = no mark), undefined while still competing. */
  abstract myMark(): number | undefined;
  abstract buttons(): PadButton[];
  /** How the event card pictures the player's athlete. */
  abstract picture(): Shot;
  /** The player's compact state for the online opponent's screen. */
  abstract netState(): number[];
  /** Draws the online opponent from their (interpolated) state; null = nothing received yet. */
  abstract showPeer(p: number[] | null, dt: number): void;
  /** The autopilot (tests, store art): presses the event's buttons for a good run. */
  abstract bot(dt: number): void;
  /** While the card is up. */
  idle(_rdt: number): void {}
  /** Every rendered frame (flags, snow spray …). */
  frame(_dt: number, _time: number): void {}
  /** Removes the event's own objects. */
  cleanup(): void {}
  /**
   * The value the standings chips show for entrant i, given their final mark in the event (a
   * two-run event shows the first runs until its second run starts); the final mark by default.
   */
  boardMark(_i: number, final: number | undefined): number | undefined {
    return final;
  }

  /** The standings chips' own text for entrant i (the biathlon: an opponent's first bout), or the mark's. */
  boardText(_i: number, _final: number | undefined): string | undefined {
    return undefined;
  }

  /** More about the player's mark for the results board and the opponent (the biathlon's misses per bout). */
  myExtra(): number[] | undefined {
    return undefined;
  }

  protected get easy(): boolean {
    return this.s.easy;
  }

  /** The rivals' marks, decided when the event starts (index 0, the player, is NaN). */
  protected rivalMarks(): number[] {
    return this.s.rivalMarks(this.id);
  }
}

/**
 * Tap rhythm: the rate of the last few taps. Taps faster than the useful rate earn nothing more,
 * and an even rhythm earns a little extra, so steady taps beat frantic mashing.
 */
export class Cadence {
  private times: number[] = [];

  tap(now: number): void {
    this.times.push(now);
    if (this.times.length > 6) this.times.shift();
  }

  reset(): void {
    this.times = [];
  }

  get last(): number {
    return this.times.length ? this.times[this.times.length - 1] : -Infinity;
  }

  /** Taps per second now (falls away when the taps stop). */
  rate(now: number): number {
    const n = this.times.length;
    if (n < 2) return n ? 1.5 : 0;
    const iv = (this.times[n - 1] - this.times[Math.max(0, n - 5)]) / (Math.min(n, 5) - 1);
    const since = now - this.times[n - 1];
    return 1 / Math.max(iv, since * 0.9, 0.02);
  }

  /** 0 (ragged) … 1 (even) over the last taps. */
  evenness(): number {
    const n = this.times.length;
    if (n < 4) return 0.5;
    const iv: number[] = [];
    for (let i = 1; i < n; i++) iv.push(this.times[i] - this.times[i - 1]);
    const m = iv.reduce((a, b) => a + b, 0) / iv.length;
    if (!(m > 0.005)) return 0.5;
    const sd = Math.sqrt(iv.reduce((a, b) => a + (b - m) * (b - m), 0) / iv.length);
    return Math.max(0, 1 - (sd / m) * 2.5);
  }
}

/** Effort 0..1 from a tap rate: capped at the useful rate, with a small rhythm bonus. */
export function effort(rate: number, useful: number, evenness: number): number {
  const f = Math.min(1, rate / useful);
  return f * (0.94 + 0.06 * evenness);
}

/**
 * A rival's run that ends exactly at `time` over `len` metres: a reaction, then speed rising to a
 * top speed with time constant `tau`. Returns the distance by time since the start.
 */
export function racePlan(time: number, len: number, reaction: number, tau: number): (t: number) => number {
  const run = Math.max(0.5, time - reaction);
  const vmax = len / (run - tau * (1 - Math.exp(-run / tau)));
  return (tt: number) => {
    const r = tt - reaction;
    if (r <= 0) return 0;
    return vmax * (r - tau * (1 - Math.exp(-r / tau)));
  };
}

/** Speed of such a plan at time t. */
export function planSpeed(plan: (t: number) => number, tt: number): number {
  return (plan(tt + 0.02) - plan(tt)) / 0.02;
}

type StartState = 'marks' | 'set' | 'gun';

/**
 * GO TO THE START → READY → the gun after the cup's wait. A press before the gun is a false
 * start: the first is a warning, the second disqualifies (Easy: always just a warning).
 */
export class StartCalls {
  state: StartState = 'marks';
  private t = 0;
  private wait = 1.5;
  falseStarts = 0;

  constructor(private s: PlayScene, private onPose: (state: StartState) => void) {}

  begin(wait: number): void {
    this.state = 'marks';
    this.t = 0;
    this.wait = wait;
    this.s.call(t('marks'), '#ffffff', { size: 50, hold: 900 });
    this.s.crowdLoop.level(0.08, 800);
    this.onPose('marks');
  }

  /**
   * Advances the calls. `early` = the player pressed before the gun. Returns 'gun' on the frame of
   * the shot, 'false' / 'dq' on a false start.
   */
  update(dt: number, early: boolean): 'gun' | 'false' | 'dq' | null {
    if (this.state === 'gun') return null;
    this.t += dt;
    if (early && this.t > 0.25) {
      this.falseStarts++;
      this.s.sfx('whistle', { volume: 0.8 });
      this.s.shake(0.004, 160);
      if (this.falseStarts >= 2 && !this.s.easy) {
        this.s.call(t('dq'), '#ff6b4a', { size: 60, hold: 1400 });
        this.state = 'gun';
        return 'dq';
      }
      this.s.call(t('falseStart'), '#ff6b4a', { size: 56, hold: 1100 });
      if (!this.s.easy) this.s.time.delayedCall(700, () => this.s.call(t('falseWarn'), '#ffffff', { y: cy(330), size: 28, hold: 1400 }));
      const wait = this.wait;
      this.s.time.delayedCall(1500, () => this.begin(wait));
      this.state = 'marks';
      this.t = -99;
      return 'false';
    }
    if (this.state === 'marks' && this.t > 1.5) {
      this.state = 'set';
      this.t = 0;
      this.s.call(t('set'), '#ffffff', { size: 50, hold: 600 });
      this.onPose('set');
    } else if (this.state === 'set' && this.t > this.wait) {
      this.state = 'gun';
      this.s.sfx('gun', { volume: 0.7 });
      this.s.flash(0xffffff);
      this.s.call(t('go'), '#7dff9a', { size: 70, hold: 450 });
      this.s.crowdLoop.level(0.3, 400);
      this.s.cheer(0.5, false);
      this.s.showKeys();
      return 'gun';
    }
    return null;
  }

  get waiting(): boolean {
    return this.t < -1;
  }
}

/** 3 – 2 – 1 – GO before the jump, the bob, the slalom and the biathlon's mass start. */
export class Countdown {
  private t = 0;
  private next = 0;
  done = false;

  constructor(private s: PlayScene, private step = 0.75) {}

  begin(): void {
    this.t = 0;
    this.next = 0;
    this.done = false;
  }

  /** True on the frame of GO. */
  update(dt: number): boolean {
    if (this.done) return false;
    this.t += dt;
    if (this.t < this.next * this.step) return false;
    if (this.next < 3) {
      this.s.call(String(3 - this.next), '#ffffff', { size: 80, hold: this.step * 700 });
      this.s.sfx('warn', { volume: 0.6 });
      this.next++;
      return false;
    }
    this.done = true;
    this.s.call(t('go'), '#7dff9a', { size: 70, hold: 450 });
    this.s.sfx('go', { volume: 0.7 });
    this.s.cheer(0.4, false);
    this.s.showKeys();
    return true;
  }
}

/**
 * The judges' marks as a row of five cards under a heading (the `drop` ones dimmed: they do not
 * count), the sum line under them; it fades by itself after a few seconds.
 */
export function judgeCards(s: PlayScene, y: number, judges: number[], drop: Set<number>, fmt: (v: number) => string, sum: string, hold = 2600): Phaser.GameObjects.Container {
  const row = s.add.container(L().cx, y).setDepth(9040);
  const w = L().land ? 96 : 104, gap = 10;
  row.add(labelAt(s, 0, -58, t('judges'), calloutStyle('#ffffff', 22)));
  judges.forEach((v, i) => {
    const x = (i - 2) * (w + gap);
    const g = s.add.graphics();
    const out = drop.has(i);
    g.fillStyle(0x16325c, 0.92).fillRoundedRect(x - w / 2, -26, w, 52, 12);
    g.lineStyle(2, out ? 0x6f8fc0 : 0xffd23f, 1).strokeRoundedRect(x - w / 2, -26, w, 52, 12);
    const txt = labelAt(s, x, 0, fmt(v), calloutStyle(out ? '#9fb4cc' : '#ffffff', 26));
    if (txt.width > w - 10) txt.setScale((w - 10) / txt.width);
    const card = s.add.container(0, 16, [g, txt]).setAlpha(0);
    row.add(card);
    s.tweens.add({ targets: card, alpha: out ? 0.45 : 1, y: 0, delay: i * 90, duration: 220 });
  });
  const line = labelAt(s, 0, 62, sum, calloutStyle('#ffd23f', 26)).setAlpha(0);
  if (line.width > L().callW) line.setScale(L().callW / line.width);
  row.add(line);
  s.tweens.add({ targets: line, alpha: 1, delay: 600, duration: 250 });
  s.sfx('tick', { volume: 0.5 });
  s.time.delayedCall(hold, () => {
    if (!row.active) return;
    s.tweens.add({ targets: row, alpha: 0, duration: 400, onComplete: () => row.destroy() });
  });
  return row;
}

/**
 * Lays centre-aligned chips side by side in one row centred on `cx`, by their current widths
 * (a readout that grows, or a longer Turkish caption, pushes its neighbours aside instead of
 * running under them).
 */
export function chipRow(chips: HudChip[], cx: number, gap = 14): void {
  const shown = chips.filter((c) => c.visible);
  const total = shown.reduce((a, c) => a + c.chipWidth, 0) + gap * Math.max(0, shown.length - 1);
  let x = cx - total / 2;
  for (const c of shown) {
    c.x = Math.round(x + c.chipWidth / 2);
    x += c.chipWidth + gap;
  }
}
