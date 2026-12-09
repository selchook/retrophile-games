// 500 m speed skating: two skaters, one lap and a bit of the oval. After the gun, LEFT and RIGHT
// push in turn, each on the beat: a ring closes on the target and a press as it meets it is a
// perfect push (early presses waste the stroke and brake a little, the same side twice stumbles).
// In the two bends the skater crosses over: hold LEFT to lean in and push with RIGHT on the
// quicker bend beat; letting go of the lean drifts wide and costs speed. The partner in the
// next lane is the first rival (solo) or the online opponent.
import Phaser from 'phaser';
import { t, hudChip, type HudChip } from '@core';
import { THREE } from '@core/three';
import { SportEvent, StartCalls, racePlan, planSpeed } from './base';
import { Meter, RaceStrip } from '../panels';
import {
  SKATE_TUNE, SKATE_LEN, START_STEPS, STROKE_Q, ovalAt, inBend, strokeGain, glideLoss, judge, BENDS, type Judge,
} from '../physics';
import { roundMark, type EventId } from '../scoring';
import { secs, num } from '../strings';
import type { PadButton } from '../pad';
import { L } from '../layout';
import { celebrate, type Athlete } from '../athlete';
import type { Shot } from '../portraits';
import { JUDGE_COLOR } from '../callouts';

const LANES = [-2, 2];
/** Late pushes still give a little. */
const LATE_Q = 0.3;
const EASE_OFF = 2.2;

/** The beat widget: a ring closing on the target, the side due shown by the arrows. */
class BeatRing {
  readonly root: HudChip;
  private g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    const slot = scene.add.container(0, 0).setData('chipWidth', 190);
    this.g = scene.add.graphics();
    slot.add(this.g).setScrollFactor(0, 0, true);
    this.root = hudChip(scene, x, y, { align: 'center', label: t('beat'), items: [slot], height: 64 });
  }

  /** `k` 1 → 0 as the beat comes (0 = on it, < 0 late); `side` the press due; `lean` held in a bend. */
  draw(k: number, side: 'L' | 'R' | null, bend: boolean, lean: boolean, flash: number): void {
    const g = this.g;
    g.clear();
    const R0 = 15;
    g.lineStyle(4, 0xffffff, 0.85).strokeCircle(0, 0, R0);
    if (flash > 0) g.fillStyle(0x7dff9a, flash * 0.8).fillCircle(0, 0, R0 - 3);
    if (side) {
      const r = R0 + Math.max(0, k) * 26;
      const near = Math.abs(k) < 0.12;
      g.lineStyle(near ? 6 : 4, near ? 0x7dff9a : 0x3ee6ff, k < -0.2 ? 0.3 : 1).strokeCircle(0, 0, r);
    }
    // the arrows: the side due lit; in a bend the left one shows the lean (held = gold)
    for (const s of ['L', 'R'] as const) {
      const dx = s === 'L' ? -64 : 64, dir = s === 'L' ? -1 : 1;
      let col = 0xffffff, a = 0.25;
      if (side === s) { col = 0x3ee6ff; a = 1; }
      if (bend && s === 'L') { col = lean ? 0xffd23f : 0xff6b4a; a = 1; }
      g.fillStyle(col, a).fillTriangle(dx + dir * 16, 0, dx - dir * 8, -14, dx - dir * 8, 14);
      if (bend && s === 'L') g.lineStyle(3, col, 1).strokeRoundedRect(dx - 22, -20, 44, 40, 10);
    }
  }
}

export class Skate extends SportEvent {
  readonly id: EventId = 'skate';
  private calls!: StartCalls;
  private state: 'start' | 'race' | 'after' = 'start';
  private raceT = 0;
  private s0 = 0;
  private v = 0;
  private mark: number | undefined = undefined;
  private dq = false;
  private strokes = 0;
  private due = 0;
  private lastSide: 'L' | 'R' | null = null;
  private judged = false;
  private legSide = 1;
  private legT = 0;
  private stumbleT = 0;
  private wideT = 0;
  private flashT = 0;
  private afterT = 0;
  private rival: number[] = [];
  private plan: ((t: number) => number) | null = null;
  private peerS = 0;
  private peerDone = false;
  private strip!: RaceStrip;
  private meter!: Meter;
  private ring!: BeatRing;
  private bendWas = false;

  private get tune() {
    return this.easy ? SKATE_TUNE.easy : SKATE_TUNE.normal;
  }

  buttons(): PadButton[] {
    return [
      { id: 'L', icon: 'left', x: L().padL, y: L().padY, keys: ['ArrowLeft', 'KeyA'] },
      { id: 'R', icon: 'right', x: L().padR, y: L().padY, keys: ['ArrowRight', 'KeyD'] },
    ];
  }

  picture(): Shot {
    return { clip: 'static', at: 0, yaw: 0.5, pose: 'skate', phase: Math.PI / 2, pitch: 0.62 };
  }

  private place(a: Athlete, s: number, lane: number): void {
    const p = ovalAt(s, LANES[lane]);
    a.root.position.set(p.x, 0, p.z);
    a.face(p.a);
  }

  setup(): void {
    const s = this.s;
    s.useVenue(s.venues.rink.group);
    s.entrants.forEach((e, i) => {
      const a = e.athlete;
      a.root.visible = i < 2;
      if (i < 2) {
        this.place(a, 0, i);
        a.play('idle', { fade: 0 });
      }
    });
    const p = ovalAt(0, 0);
    s.cut(new THREE.Vector3(p.x + 9, 2.4, p.z - 8), new THREE.Vector3(p.x, 1, p.z));
    s.fov(48, true);
  }

  idle(): void {
    const p = ovalAt(0, 0);
    this.s.camTo(new THREE.Vector3(p.x + 8, 2.2, p.z - 9), new THREE.Vector3(p.x, 1, p.z), 0.4);
  }

  begin(wait: number): void {
    const s = this.s;
    this.rival = this.rivalMarks();
    if (!s.online) {
      const reaction = 0.16 + s.rand() * 0.1;
      this.plan = racePlan(this.rival[1], SKATE_LEN, reaction, 3.1);
    }
    this.strip = new RaceStrip(s, s.entrants.slice(0, 2));
    this.meter = new Meter(s, L().cx - (L().land ? 230 : 0), L().land ? L().meterY : L().meterY - 70, L().land ? 300 : L().meterW, t('speed'));
    this.ring = new BeatRing(s, L().land ? L().cx + 190 : L().cx, L().meterY);
    s.ui.add([this.strip.root, this.meter.root, this.ring.root]);
    s.showBoard(t('lastPair'), [2, 3]);
    this.calls = new StartCalls(s, (st) => {
      for (const [i, e] of s.entrants.slice(0, 2).entries()) {
        const a = e.athlete;
        if (st === 'marks') { a.setPose('none', 'idle'); a.pitch = 0; this.place(a, 0, i); }
        else { a.setPose('skate', 'static'); a.pitch = 0.75; a.amount = 0.2; a.phase = Math.PI / 2; }
      }
      if (st === 'marks') {
        this.reset();
        const p = ovalAt(0, 0);
        s.camTo(new THREE.Vector3(p.x + 7, 1.9, p.z - 5), new THREE.Vector3(p.x - 1, 0.8, p.z + 0.6), 1.5);
      }
    });
    this.calls.begin(wait);
    s.eventHud(secs(0));
  }

  private reset(): void {
    this.state = 'start';
    this.raceT = 0;
    this.s0 = 0;
    this.v = 0;
    this.strokes = 0;
    this.lastSide = null;
    this.legT = 0;
    this.s.pad.reset();
  }

  myMark(): number | undefined {
    return this.dq ? NaN : this.mark;
  }

  /** The presses this frame: [side, …]. */
  private presses(): ('L' | 'R')[] {
    const out: ('L' | 'R')[] = [];
    while (this.s.pad.pressed('L')) out.push('L');
    while (this.s.pad.pressed('R')) out.push('R');
    return out;
  }

  private stroke(side: 'L' | 'R', now: number): void {
    const s = this.s, tn = this.tune;
    const bend = inBend(this.s0);
    // in a bend the left hand holds the lean: only RIGHT pushes
    if (bend && side === 'L') return;
    const startPhase = this.strokes < START_STEPS;
    if (!bend && !startPhase && this.lastSide === side) {
      this.v *= 0.9;
      this.stumbleT = 0.5;
      s.popAt(this.pos().add(new THREE.Vector3(0, 2.5, 0)), t('stumble'), '#ff9a7a', 24);
      s.sfx('stumble', { volume: 0.5 });
      s.shake(0.003, 120);
      this.lastSide = side;
      return;
    }
    let j: Judge;
    if (this.strokes === 0) j = now < 0.3 ? 'perfect' : now < 0.6 ? 'good' : 'ok';
    else j = judge(tn, now - this.due);
    if (j === 'early') {
      this.v *= 0.985;
      s.popAt(this.pos().add(new THREE.Vector3(0, 2.4, 0)), t('early'), JUDGE_COLOR.early, 22);
      s.sfx('missbeat', { volume: 0.3 });
      return;
    }
    const q = j === 'miss' ? LATE_Q : STROKE_Q[j];
    const k = startPhase ? 0.85 : bend ? 0.78 : 1;
    this.v += strokeGain(tn, this.v, q, k) + (this.strokes === 0 ? 1.2 * q : 0);
    if (this.strokes === 0) s.popAt(this.pos().add(new THREE.Vector3(0, 2.6, 0)), t('reaction', { s: num(now, 2) }), now < 0.3 ? '#7dff9a' : '#ffffff', 22);
    else if (!this.judged || j !== 'miss') s.popAt(this.pos().add(new THREE.Vector3(0, 2.3, 0)), t(j), JUDGE_COLOR[j], j === 'perfect' ? 26 : 22);
    if (j === 'perfect') { this.flashT = 1; s.emit(this.pos().add(new THREE.Vector3(0, 0.1, 0)), 8, [0xffffff, 0xcfefff], { speed: 2.5, up: 1.2, life: 0.5, size: 0.12 }); }
    this.strokes++;
    this.lastSide = side;
    this.legSide = bend ? -1 : side === 'L' ? 1 : -1;
    this.legT = 1;
    this.judged = false;
    const beat = this.strokes < START_STEPS ? tn.beatStart : inBend(this.s0 + this.v * 0.3) ? tn.beatBend : tn.beatStraight;
    this.due = now + beat;
    s.sfx('swish', { volume: 0.22 + q * 0.2, rate: 0.9 + q * 0.25 });
  }

  private pos(): THREE.Vector3 {
    const p = ovalAt(this.s0, LANES[0]);
    return new THREE.Vector3(p.x, 0, p.z);
  }

  update(dt: number): void {
    const s = this.s;
    this.stumbleT -= dt;
    this.flashT = Math.max(0, this.flashT - dt * 4);
    if (this.state === 'start') {
      const early = this.presses().length > 0;
      const r = this.calls.update(dt, early);
      if (r === 'gun') {
        this.state = 'race';
        this.raceT = 0;
        s.pad.reset();
      } else if (r === 'dq') {
        this.dq = true;
        this.state = 'after';
        this.raceT = 0;
        s.entrants[0].athlete.setPose('none', 'emote-no');
        s.entrants[0].athlete.pitch = 0;
      }
      this.ring.draw(1, null, false, false, 0);
      this.animatePartner(0, dt);
      return;
    }
    this.raceT += dt;
    const now = this.raceT, tn = this.tune;
    const me = s.entrants[0].athlete;
    if (this.state === 'race') {
      for (const side of this.presses()) this.stroke(side, now);
      if (this.strokes > 0 && !this.judged && now > this.due + tn.windows[2]) {
        this.judged = true;
        s.popAt(this.pos().add(new THREE.Vector3(0, 2.3, 0)), t('miss'), JUDGE_COLOR.miss, 20);
      }
      const bend = inBend(this.s0);
      const lean = s.pad.isDown('L');
      const wide = bend && !lean && this.v > 4;
      if (bend !== this.bendWas) {
        this.bendWas = bend;
        if (bend) s.popAt(this.pos().add(new THREE.Vector3(0, 2.8, 0)), t('lean'), '#ffd23f', 24);
      }
      if (wide) {
        this.wideT += dt;
        if (this.wideT > 0.35) {
          this.wideT = -1.2;
          s.popAt(this.pos().add(new THREE.Vector3(0, 2.5, 0)), t('wide'), '#ff9a7a', 24);
          s.sfx('missbeat', { volume: 0.3 });
        }
      } else this.wideT = Math.min(this.wideT, 0);
      this.v = Math.max(0, this.v - glideLoss(tn, this.v, dt, wide));
      this.s0 += this.v * dt;
      if (this.s0 >= SKATE_LEN) {
        const over = (this.s0 - SKATE_LEN) / Math.max(0.1, this.v);
        this.mark = roundMark('skate', now - over);
        this.finished();
      } else if (now > 80) {
        this.dq = true;
        this.state = 'after';
      }
      // the pose: a push swings a leg, the body leans into a bend
      this.legT = Math.max(0, this.legT - dt * 2.4);
      me.amount = 0.25 + this.legT * 0.75;
      me.phase = this.legSide * Math.PI / 2;
      me.roll += ((bend ? (lean ? 0.4 : 0.12) : 0) - me.roll) * Math.min(1, dt * 6);
      me.pitch = this.stumbleT > 0.2 ? 0.25 : 0.72;
      this.meter.set(this.v / 15.5);
      s.eventHud(secs(now));
      // the ring: how far the next beat is
      const k = this.strokes ? (this.due - now) / (this.strokes < START_STEPS ? tn.beatStart : bend ? tn.beatBend : tn.beatStraight) : 0;
      const sideDue: 'L' | 'R' = bend ? 'R' : this.lastSide === 'L' ? 'R' : 'L';
      this.ring.draw(this.strokes ? k : 0, sideDue, bend, lean, this.flashT);
      // a little snow spray off the blade
      if (this.legT > 0.85 && this.v > 5) s.emit(this.pos().add(new THREE.Vector3(0, 0.05, 0)), 2, [0xffffff, 0xdff4ff], { speed: 1.4, up: 0.8, life: 0.4, size: 0.08 });
    } else {
      // past the line (or out): gliding to a stop
      this.v = Math.max(0, this.v - EASE_OFF * dt);
      this.s0 += this.v * dt;
      me.roll *= 0.95;
      if (this.dq) {
        me.setPose('none');
        me.play(this.raceT < 1.6 ? 'emote-no' : 'idle', { fade: 0.3 });
      } else if (this.v < 2.5) {
        me.setPose('none');
        me.pitch = 0;
        if (this.place1()) celebrate(me, this.afterT, false);
        else me.play('idle', { fade: 0.4 });
      } else {
        me.amount = 0.15;
        me.pitch = 0.5;
      }
      this.afterT += dt;
      // solo the partner's time is known: a disqualified skater goes to the board at once instead of
      // watching the empty start for the length of a race
      const partnerIn = s.online ? this.peerDone || this.afterT > 20 : this.dq || now > this.rival[1] + 0.5;
      if (this.afterT > 2.2 && partnerIn) s.finishEvent();
    }
    this.place(me, this.s0, 0);
    this.strip.set(0, this.s0 / SKATE_LEN);
    if (!s.online) this.animatePartner(now, dt);
    this.camera();
  }

  private place1(): boolean {
    const r = this.s.online ? this.peerMarkOr(Infinity) : this.rival[1];
    return this.mark !== undefined && !(r < this.mark);
  }

  private peerMarkOr(d: number): number {
    const m = this.s.peerMark('skate');
    return m === undefined || Number.isNaN(m) ? d : m;
  }

  /** Solo: the first rival on their race plan in the outer lane. */
  private animatePartner(now: number, dt: number): void {
    if (this.s.online || !this.plan) return;
    const a = this.s.entrants[1].athlete;
    const T = this.rival[1];
    let x: number, v: number;
    if (this.state === 'start') { x = 0; v = 0; }
    else if (now <= T) { x = this.plan(now); v = planSpeed(this.plan, now); }
    else {
      const v0 = planSpeed(this.plan, T - 0.02);
      const d = Math.min(now - T, v0 / EASE_OFF);
      x = SKATE_LEN + v0 * d - (EASE_OFF / 2) * d * d;
      v = Math.max(0, v0 - EASE_OFF * d);
    }
    if (this.state !== 'start') this.partnerPose(a, x, v, now, dt, now > T);
    this.place(a, x, 1);
    this.strip.set(1, x / SKATE_LEN);
  }

  private partnerPose(a: Athlete, x: number, v: number, now: number, dt: number, done: boolean): void {
    if (done && v < 2.5) {
      a.setPose('none');
      a.pitch = 0;
      a.play('idle', { fade: 0.4 });
      return;
    }
    a.setPose('skate', 'static');
    a.pitch = 0.72;
    const bend = inBend(x);
    a.phase = bend ? -Math.PI / 2 : Math.sin(now * Math.PI / 0.6) > 0 ? Math.PI / 2 : -Math.PI / 2;
    a.amount = 0.3 + 0.7 * Math.abs(Math.sin(now * Math.PI / (bend ? 0.45 : 0.6)));
    a.roll += ((bend ? 0.38 : 0) - a.roll) * Math.min(1, dt * 6);
  }

  netState(): number[] {
    return [Math.round(this.s0 * 100) / 100, Math.round(this.v * 10) / 10, this.legSide * Math.round(this.legT * 10) / 10, this.mark !== undefined || this.dq ? 1 : 0];
  }

  showPeer(p: number[] | null, dt: number): void {
    if (!this.strip) return;
    const a = this.s.entrants[1].athlete;
    if (!p) return;
    const [x, v, leg, done] = p;
    this.peerS = x;
    this.peerDone = done > 0.5 && this.s.peerMark('skate') !== undefined;
    if (x <= 0.01 && v < 0.1) {
      if (this.state !== 'start') { a.setPose('skate', 'static'); a.pitch = 0.75; a.amount = 0.2; }
    } else if (done > 0.5 && v < 2.5) {
      a.setPose('none');
      a.pitch = 0;
      a.play('idle', { fade: 0.4 });
    } else {
      a.setPose('skate', 'static');
      a.pitch = 0.72;
      a.phase = Math.sign(leg || 1) * Math.PI / 2;
      a.amount = 0.25 + Math.abs(leg) * 0.75;
      a.roll += ((inBend(x) ? 0.38 : 0) - a.roll) * Math.min(1, dt * 6);
    }
    this.place(a, x, 1);
    this.strip.set(1, x / SKATE_LEN);
  }

  /** Autopilot: every push on the beat, the lean held through the bends. */
  bot(): void {
    const s = this.s;
    if (this.state !== 'race') return;
    const bend = inBend(this.s0 + 0.5);
    s.pad.botHold('L', bend);
    if (this.strokes === 0) { if (this.raceT > 0.18) s.pad.botPress(bend ? 'R' : 'L'); return; }
    if (this.raceT >= this.due - 0.012) s.pad.botPress(bend || this.lastSide === 'L' ? 'R' : 'L');
  }

  private finished(): void {
    const s = this.s;
    this.state = 'after';
    this.afterT = 0;
    s.pad.botHold('L', false);
    s.eventHud(secs(this.mark!));
    s.slowMo(0.3, 900);
    const first = this.place1();
    s.cheer(first ? 1 : 0.7);
    s.call(t('finish'), '#ffd23f', { size: 64, hold: 900 });
    s.popAt(this.pos().add(new THREE.Vector3(0, 2.8, 0)), secs(this.mark!), '#ffffff', 34);
    s.sfx('finish', { volume: 0.6 });
    s.flash(0xffffff, 0.25);
    this.meter.set(0);
  }

  private camera(): void {
    const s = this.s;
    if (this.state === 'start') return;
    const lead = Math.max(this.s0, this.state === 'after' && this.dq ? (s.online ? this.peerS : 0) : 0);
    const at = Math.min(lead, SKATE_LEN + 12);
    const land = L().land;
    // a chase from behind and inside the lane: the skater from three-quarters, the bend ahead
    const c = ovalAt(at - (land ? 4.6 : 5.2), land ? -4.6 : -3.6), look = ovalAt(at + (land ? 3 : 4.5), land ? -0.8 : -1.4);
    s.camTo(new THREE.Vector3(c.x, land ? 2.3 : 3, c.z), new THREE.Vector3(look.x, land ? 0.8 : 0.5, look.z), this.raceT < 0.8 ? 2.5 : 4.5);
  }

  cleanup(): void {
    const me = this.s.entrants[0].athlete;
    me.roll = 0;
    this.s.eventHud('');
  }
}

