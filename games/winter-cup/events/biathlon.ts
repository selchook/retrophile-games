// Laser biathlon, a mass start: everyone skis a lap of the stadium course, shoots five shots
// prone, skis a lap, shoots five standing, and races the home stretch to the finish; every
// missed disc is a penalty loop beside the range. The lowest time wins.
// - Skiing: LEFT and RIGHT in turn, each push timed to the end of the last glide (the glide meter;
//   a quicker rhythm on the climbs), the tuck on the descents. Quick pushes and climbs raise the
//   heart rate; past the red line the pushes lose power.
// - Shooting: the sight of the laser rifle in a scope view. Arrows (or a drag) move the ring
//   onto a black disc; the sight sways (more standing, more with a high heart rate, a kick on
//   every heartbeat); holding the breath steadies it for a few seconds; FIRE shoots. A hit
//   flips the disc white with a metallic clink.
// The rivals ski and shoot the same course (their times and misses decided at the start of the
// cup); online the opponent's athlete and plate are drawn from their state.
import Phaser from 'phaser';
import { t, hudChip, net, type HudChip } from '@core';
import { THREE } from '@core/three';
import { SportEvent, Countdown, chipRow } from './base';
import {
  XC_TUNE, newXc, xcPush, xcStep, hrRest, glideFor, sway, discHit, legPath, laneX, MAT_Z, TARGET_Z, PLATE_Y, DISC_X, DISC_R,
  PLAYER_LANE, START, Path, type Xc, type Leg, type LegKind,
} from '../biathlon';
import type { Range } from '../venue-range';
import { roundMark, type EventId } from '../scoring';
import { secs, ordinal } from '../strings';
import type { PadButton } from '../pad';
import { L, cy } from '../layout';
import { celebrate, HIP, type Athlete } from '../athlete';
import type { Shot } from '../portraits';
import { Meter } from '../panels';

type Stage = 'wait' | 'ski' | 'settle' | 'aim' | 'rise' | 'after' | 'done';
/** What the online opponent's screen draws: skiing, tucked, prone, standing at the range, finished. */
const MODES = ['ski', 'tuck', 'prone', 'aim', 'end'] as const;
type Mode = (typeof MODES)[number];
/** Cross-country skating skis. */
const SKI_LEN = 1.75;
/** The prone body's lift (its chest on the mat) and lean. */
const PRONE_PITCH = 1.45;
const PRONE_LIFT = -HIP + 0.2;
/** How far behind the mat's front the hips lie (the head towards the targets). */
const PRONE_HIP = 0.75;
/** The scope's field (landscape degrees; the portrait view widens it to match). */
const SCOPE_FOV = 4.6;
const LEGS: LegKind[] = ['start', 'middle', 'finish'];

/** A rival's race: its legs, when it reaches each, its bouts and the shots it misses. */
interface Plan {
  i: number;
  a: Athlete;
  lane: number;
  off: number;
  total: number;
  legs: Leg[];
  /** Per leg: the effort to each sample (time = effort × k), the leg's start and length in time. */
  eff: Float64Array[];
  k: number;
  t0: number[];
  dur: number[];
  bout: [number, number][];
  shotAt: number[][];
  miss: Set<number>[];
  fired: number[];
  phase: number;
  yaw: number;
}

/** A climb is harder going, a descent quicker: the rivals' effort per metre. */
const effort = (slope: number): number => Phaser.Math.Clamp(1 + 4.2 * Math.max(0, slope) - 2.2 * Math.max(0, -slope), 0.5, 2.1);

export class Biathlon extends SportEvent {
  readonly id: EventId = 'biathlon';
  resultDelay = 1500;
  private stage: Stage = 'wait';
  private count!: Countdown;
  private raceT = 0;
  private stageT = 0;
  private legN = 0;
  private leg!: Leg;
  private k: Xc = newXc();
  private lane = PLAYER_LANE;
  private off = -0.9;
  private yaw = 0;
  private tuck = false;
  private mark: number | undefined = undefined;
  /** Per bout: 1 a hit, 0 a miss, in order. */
  private shots: number[][] = [[], []];
  private aim = { x: 0, y: 0 };
  private aimHold = 0;
  private aimDt = 1 / 60;
  private breath = 0;
  private held = 0;
  private strain = 0;
  private fireCd = 0;
  private swayT = 0;
  private swaySeed = 0;
  private beatT = 0;
  private streak = 0;
  private redWarned = false;
  private penShown = -1;
  private arrivePlace = '';
  private plans: Plan[] = [];
  private peerLane = PLAYER_LANE + 1;
  private dragId = -1;
  private aimHinted = false;
  private pos = new THREE.Vector3();
  // the HUD
  private meter!: Meter;
  private hrChip!: HudChip;
  private shotChip!: HudChip;
  private lapChip!: HudChip;
  private dots: Phaser.GameObjects.Arc[] = [];
  private scope: Phaser.GameObjects.Graphics | null = null;
  private scopeDyn: Phaser.GameObjects.Graphics | null = null;
  private spot: THREE.Mesh | null = null;
  private spotT = 0;
  private onDown = (p: Phaser.Input.Pointer) => this.pointerDown(p);
  private onMove = (p: Phaser.Input.Pointer) => this.pointerMove(p);
  private onUp = (p: Phaser.Input.Pointer) => { if (p.id === this.dragId) this.dragId = -1; };

  private get tune() {
    return this.easy ? XC_TUNE.easy : XC_TUNE.normal;
  }

  private get venue(): Range {
    return this.s.venues.range;
  }

  private get standing(): boolean {
    return this.legN >= 1;
  }

  /** The bout being shot (0 prone, 1 standing). */
  private get bout(): number {
    return this.legN === 0 ? 0 : 1;
  }

  buttons(): PadButton[] {
    return this.skiButtons();
  }

  private skiButtons(): PadButton[] {
    const land = L().land;
    return [
      { id: 'L', icon: 'left', x: L().padL, y: L().padY, keys: ['ArrowLeft', 'KeyA'] },
      { id: 'R', icon: 'right', x: L().padR, y: L().padY, keys: ['ArrowRight', 'KeyD'] },
      { id: 'T', icon: 'drop', x: land ? L().padR : L().cx, y: land ? L().padR2Y : L().padY, r: 76, keys: ['ArrowDown', 'KeyS', 'Space'] },
    ];
  }

  private aimButtons(): PadButton[] {
    return [
      { id: 'B', icon: 'breathe', x: L().padL, y: L().padY, keys: ['ShiftLeft', 'ShiftRight', 'KeyX'] },
      { id: 'F', icon: 'fire', x: L().padR, y: L().padY, keys: ['Space', 'Enter'] },
      { id: 'AL', x: 0, y: 0, hidden: true, keys: ['ArrowLeft', 'KeyA'] },
      { id: 'AR', x: 0, y: 0, hidden: true, keys: ['ArrowRight', 'KeyD'] },
      { id: 'AU', x: 0, y: 0, hidden: true, keys: ['ArrowUp', 'KeyW'] },
      { id: 'AD', x: 0, y: 0, hidden: true, keys: ['ArrowDown', 'KeyS'] },
    ];
  }

  picture(): Shot {
    return { clip: 'static', at: 0, yaw: -1.15, pose: 'xc', phase: 1.2, pitch: 0.32, skis: true, skiLen: SKI_LEN, poles: true, rifle: true, splay: 0.12, ground: 0 };
  }

  // ---------------------------------------------------------------- set-up

  setup(): void {
    const s = this.s, v = this.venue;
    s.useVenue(v);
    v.plates.resetAll(false);
    const seat = s.online ? net.seat : 0;
    this.lane = PLAYER_LANE + seat;
    this.peerLane = PLAYER_LANE + 1 - seat;
    this.off = s.online ? (seat ? 0.9 : -0.9) : -0.9;
    this.legN = 0;
    this.leg = legPath('start', this.lane, 0, v.ground);
    this.k = newXc(88);
    this.yaw = this.leg.path.at(0).a;
    s.entrants.forEach((e, i) => this.dress(e.athlete, e.color, i === 0 || e.peer));
    this.placeSkier(s.player.athlete, this.leg, 0, this.off, 0, false);
    // the laser's spot on the plate
    const spot = new THREE.Mesh(new THREE.CircleGeometry(0.014, 16), new THREE.MeshBasicMaterial({ color: 0xff2a3a, transparent: true, opacity: 0, depthWrite: false }));
    spot.userData.ownMaterial = true;
    v.group.add(spot);
    this.spot = spot;
    this.idle();
    s.cut(this.startCam().pos, this.startCam().look);
    s.fov(48, true);
  }

  /** Skis, poles and the rifle on the back, in the team colour. */
  private dress(a: Athlete, color: number, show: boolean): void {
    a.root.visible = show;
    a.wearSkis(true, color, SKI_LEN);
    a.wearPoles(true, color);
    a.wearRifle(true, color);
    a.setRifle('back');
    a.splay = 0;
    a.skiGround = 0;
    a.setPose('xc', 'static', 0);
    a.phase = 0;
    a.amount = 0.2;
    a.pitch = 0.12;
  }

  private startCam(): { pos: THREE.Vector3; look: THREE.Vector3 } {
    const back = L().land ? 1 : 1.25;
    return {
      pos: new THREE.Vector3(START[0] + 8.5 * back, 2.6, START[1] + 6.5 * back),
      look: new THREE.Vector3(START[0] - 1.5, 0.9, START[1] - 0.6),
    };
  }

  idle(): void {
    const c = this.startCam();
    this.s.camTo(c.pos, c.look, 0.5);
  }

  begin(): void {
    const s = this.s, land = L().land;
    this.count = new Countdown(s);
    this.count.begin();
    this.makePlans();
    // the HUD: the glide meter, the heart rate, the shots, the lap
    this.meter = new Meter(s, 0, 0, land ? 200 : 240, t('glide'), [0x3ee6ff, 0xffd23f, 0xff6b4a], 18);
    this.hrChip = hudChip(s, 0, 0, { align: 'center', label: t('pulse'), text: '88', minWidth: 120 });
    const slot = s.add.container(0, 0).setData('chipWidth', 5 * 24);
    this.dots = DISC_X.map((_, k) => s.add.circle(-48 + k * 24, 1, 8, 0x0c111c, 0.55).setStrokeStyle(2, 0xffffff, 0.9));
    slot.add(this.dots).setScrollFactor(0, 0, true);
    this.shotChip = hudChip(s, 0, 0, { align: 'center', label: t('shots'), items: [slot], minWidth: 150 });
    this.lapChip = hudChip(s, 0, 0, { align: 'center', text: t('lapN', { n: 1, m: 2 }), minWidth: 130 });
    s.ui.add([this.meter.root, this.hrChip, this.shotChip, this.lapChip]);
    this.layoutHud();
    s.showBoard(t('toBeat'), [1, 2, 3]);
    s.eventHud(secs(0));
  }

  /** The chips in a row between the thumb buttons (landscape) or two rows above them (portrait). */
  private layoutHud(): void {
    const land = L().land, aiming = this.stage === 'aim' || this.stage === 'settle';
    this.meter.root.setVisible(!aiming);
    if (land) {
      chipRow([this.meter.root, this.hrChip, this.shotChip, this.lapChip].filter((c) => c.visible), L().cx, 12);
      for (const c of [this.meter.root, this.hrChip, this.shotChip, this.lapChip]) c.y = L().meterY;
    } else {
      chipRow([this.hrChip, this.shotChip, this.lapChip], L().cx, 12);
      for (const c of [this.hrChip, this.shotChip, this.lapChip]) c.y = L().meterY;
      this.meter.root.setPosition(L().cx, L().meterY - 68);
    }
  }

  // ---------------------------------------------------------------- the rivals' races

  private makePlans(): void {
    const s = this.s, v = this.venue, marks = this.rivalMarks(), extra = s.rivalExtra(this.id);
    const lanes = s.online ? [0, 0, 3, 6] : [0, 5, 3, 6];
    const offs = s.online ? [0, 0, -2.3, 2.3] : [0, 0.9, -2.3, 2.3];
    this.plans = [];
    s.entrants.forEach((e, i) => {
      if (e.player || e.peer || !Number.isFinite(marks[i])) return;
      let seed = (i * 7919 + Math.round(marks[i] * 100)) >>> 0 || 1;
      const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      const m = (extra[i] ?? [0, 0]) as number[];
      const lane = lanes[i];
      const legs = [legPath('start', lane, 0, v.ground), legPath('middle', lane, m[0], v.ground), legPath('finish', lane, m[1], v.ground)];
      const eff = legs.map((lg) => {
        const p = lg.path, n = p.x.length, out = new Float64Array(n);
        for (let k = 1; k < n; k++) out[k] = out[k - 1] + effort(p.slope(k * Path.STEP)) * Path.STEP;
        return out;
      });
      const endE = legs.map((lg, l) => this.effAt(eff[l], lg.kind === 'finish' ? lg.finish : lg.path.len));
      const react = 0.4 + rnd() * 0.4;
      const boutLen = [2.4 + 5 * (1.25 + rnd() * 0.3) + 0.8, 2.2 + 5 * (1.2 + rnd() * 0.35) + 0.7];
      const ski = Math.max(30, marks[i] - react - boutLen[0] - boutLen[1]);
      const k = ski / (endE[0] + endE[1] + endE[2]);
      const t0: number[] = [], dur: number[] = [], bout: [number, number][] = [];
      let tt = react;
      for (let l = 0; l < 3; l++) {
        t0.push(tt);
        dur.push(k * endE[l]);
        tt += k * endE[l];
        if (l < 2) { bout.push([tt, boutLen[l]]); tt += boutLen[l]; }
      }
      const shotAt = boutLen.map((len, b) => DISC_X.map((_, q) => 2.2 + q * ((len - 3.1 - (b ? 0 : 0.2)) / 4.6)));
      const miss = m.map((n) => {
        const set = new Set<number>();
        while (set.size < Math.min(5, n)) set.add(Math.floor(rnd() * 5));
        return set;
      });
      this.plans.push({ i, a: e.athlete, lane, off: offs[i], total: marks[i], legs, eff, k, t0, dur, bout, shotAt, miss, fired: [0, 0], phase: rnd() * 6, yaw: legs[0].path.at(0).a });
      this.placeSkier(e.athlete, legs[0], 0, offs[i], 0, false);
    });
  }

  /** The effort to s metres along a leg (interpolated). */
  private effAt(eff: Float64Array, s: number): number {
    const v = Math.max(0, Math.min(eff.length - 1.0001, s / Path.STEP)), i = Math.floor(v);
    return eff[i] + (eff[Math.min(eff.length - 1, i + 1)] - eff[i]) * (v - i);
  }

  /** The metres along a leg for an effort (binary search). */
  private sAt(eff: Float64Array, e: number): number {
    let lo = 0, hi = eff.length - 1;
    if (e <= 0) return 0;
    if (e >= eff[hi]) return hi * Path.STEP;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (eff[mid] <= e) lo = mid; else hi = mid;
    }
    const f = (e - eff[lo]) / Math.max(1e-6, eff[hi] - eff[lo]);
    return (lo + f) * Path.STEP;
  }

  private updatePlan(p: Plan, T: number, dt: number): void {
    const a = p.a, v = this.venue;
    if (T < p.t0[0]) {
      this.placeSkier(a, p.legs[0], 0, p.off, 0, false);
      return;
    }
    for (let l = 0; l < 3; l++) {
      const lg = p.legs[l];
      const end = p.t0[l] + p.dur[l];
      if (T < end || l === 2) {
        // skiing this leg (the last one on past the line, slowing down on the run-out)
        let s: number, speed: number;
        if (l === 2 && T >= end) {
          const tau = 1.8, over = T - end;
          const v0 = 1 / (p.k * effort(lg.path.slope(lg.finish)));
          s = Math.min(lg.path.len - 0.5, lg.finish + v0 * tau * (1 - Math.exp(-over / tau)));
          speed = v0 * Math.exp(-over / tau);
        } else {
          s = this.sAt(p.eff[l], (T - p.t0[l]) / p.k);
          speed = 1 / (p.k * effort(lg.path.slope(s)));
          // into the lane: easing onto the mat
          if (l < 2) speed = Math.min(speed, Math.sqrt(2 * 4 * Math.max(0, lg.path.len - s)) + 0.3);
        }
        const slope = lg.path.slope(s);
        const tuck = slope < -0.05 && speed > 7.5;
        p.phase += dt * Math.PI / glideFor(this.tune, slope) * Math.min(1, speed / 3);
        this.placeSkier(a, lg, s, p.off, speed, tuck, p.phase, p);
        if (l === 2 && T >= end + 1.5 && speed < 1.5) {
          a.setPose('wave', 'idle', 0.3);
          a.pitch = 0;
          a.splay = 0;
        }
        return;
      }
      if (l < 2 && T < p.bout[l][0] + p.bout[l][1]) {
        // shooting
        const bt = T - p.bout[l][0], len = p.bout[l][1];
        if (p.fired[l] === 0 && bt >= 0) v.plates.reset(p.lane, l === 1);
        while (p.fired[l] < 5 && bt >= p.shotAt[l][p.fired[l]]) {
          const q = p.fired[l]++;
          if (!p.miss[l].has(q)) v.plates.hit(p.lane, q);
          a.rifleFlash();
        }
        this.shooter(a, p.lane, l === 1, Math.min(1, bt / 0.9), Math.min(1, (len - bt) / 0.7));
        return;
      }
    }
  }

  /**
   * An athlete at the range: lying down (or standing up) towards the mat over `inK` (0..1), and
   * getting up again over `outK` (1..0).
   */
  private shooter(a: Athlete, lane: number, standing: boolean, inK: number, outK: number): void {
    const x = laneX(lane), z = MAT_Z + 0.3, k = Math.min(inK, outK);
    a.root.visible = true;
    a.setRifle(k > 0.35 ? (standing ? 'aim' : 'prone') : 'back');
    a.wearPoles(k < 0.35);
    a.splay = 0;
    a.skiGround = 0;
    a.amount = 1;
    if (standing) {
      a.setPose(k > 0.35 ? 'aim' : 'xc', 'static', 0.2);
      a.root.position.set(x, this.venue.ground(x, z) + 0.05, z);
      a.pitch = 0.05;
      a.lift = 0;
    } else {
      a.setPose(k > 0.35 ? 'prone' : 'xc', 'static', 0.2);
      const e = k * k * (3 - 2 * k);
      const hz = z + (PRONE_HIP - 0.3) * e;
      a.root.position.set(x, this.venue.ground(x, hz) + 0.05, hz);
      a.pitch = 0.12 + (PRONE_PITCH - 0.12) * e;
      a.lift = PRONE_LIFT * e;
    }
    a.face(-Math.PI / 2);
  }

  /** An athlete on a leg's path: offset sideways, turned with the trail, in the stride or the tuck. */
  private placeSkier(a: Athlete, lg: Leg, s: number, off: number, speed: number, tuck: boolean, phase = 0, plan?: Plan): void {
    const p = lg.path.at(s);
    let o = off;
    if (lg.kind !== 'start') o *= Phaser.Math.Clamp(s / 12, 0, 1);
    if (lg.kind !== 'finish') o *= Phaser.Math.Clamp((lg.path.len - s) / 16, 0, 1);
    for (const [a0, a1] of lg.pens) if (s > a0 - 4 && s < a1 + 4) o *= 0.3;
    const x = p.x - Math.sin(p.a) * o, z = p.z + Math.cos(p.a) * o;
    a.root.visible = true;
    a.root.position.set(x, this.venue.ground(x, z), z);
    // the turn, smoothed and unwrapped
    const prev = plan ? plan.yaw : this.yaw;
    let d = p.a - prev;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    const yaw = prev + d * 0.25;
    if (plan) plan.yaw = yaw; else this.yaw = yaw;
    a.face(yaw);
    a.lift = 0;
    a.setRifle('back');
    a.wearPoles(true);
    a.skiGround = -Math.atan(p.slope);
    if (tuck) {
      a.setPose('tuck', 'static', 0.2);
      a.pitch = 0.8;
      a.splay = 0;
    } else {
      a.setPose('xc', 'static', 0.2);
      a.phase = phase;
      a.amount = speed > 0.3 ? 1 : 0.15;
      a.pitch = 0.22 + Phaser.Math.Clamp(p.slope, 0, 0.2) * 1.5;
      a.splay = speed > 0.3 ? 0.24 : 0.05;
    }
    a.roll = 0;
  }

  // ---------------------------------------------------------------- the race

  myMark(): number | undefined {
    return this.mark;
  }

  /** The misses of each bout (the results board's note, the online mark). */
  myExtra(): number[] | undefined {
    if (this.mark === undefined) return undefined;
    return this.shots.map((b) => b.filter((v) => v === 0).length + Math.max(0, 5 - b.length));
  }

  boardText(i: number, final: number | undefined): string | undefined {
    const s = this.s, ent = s.entrants[i];
    if (!ent?.peer || final !== undefined) return undefined;
    const run = s.peerRunMark(this.id), x = s.peerRunExtra(this.id);
    if (run === undefined) return undefined;
    return `${5 - (x?.[0] ?? 0)}/5 · ${secs(run)}`;
  }

  update(dt: number, rdt: number): void {
    const s = this.s, v = this.venue;
    this.stageT += dt;
    v.plates.update(dt);
    if (this.spot && this.spotT > 0) {
      this.spotT -= rdt;
      (this.spot.material as THREE.MeshBasicMaterial).opacity = Math.max(0, Math.min(1, this.spotT / 0.25));
    }
    if (this.stage === 'wait') {
      if (this.count.update(rdt)) {
        this.stage = 'ski';
        this.stageT = 0;
        this.raceT = 0;
        s.pad.reset();
        s.sfx('swish', { volume: 0.5 });
      }
      this.idle();
      return;
    }
    if (this.stage !== 'after' && this.stage !== 'done') {
      this.raceT += dt;
      s.eventHud(secs(this.raceT));
      if (this.raceT > 240) this.finished(NaN);
    }
    for (const p of this.plans) this.updatePlan(p, this.raceT, dt);
    switch (this.stage) {
      case 'ski': this.ski(dt); break;
      case 'settle': this.settle(dt); break;
      case 'aim': this.aiming(dt, rdt); break;
      case 'rise': this.rise(dt); break;
      default: this.after(dt); break;
    }
    this.hud(dt);
  }

  private ski(dt: number): void {
    const s = this.s, k = this.k, tn = this.tune, me = s.player.athlete, lg = this.leg, path = lg.path;
    const end = lg.kind === 'finish' ? path.len : path.len;
    const steps = Math.ceil(dt / (1 / 60));
    let slope = path.slope(k.s);
    // the pushes (and the autopilot's)
    for (const side of ['L', 'R'] as const) {
      while (s.pad.pressed(side)) this.push(side === 'L' ? -1 : 1, slope);
    }
    while (s.pad.pressed('T')) { /* the tuck is held */ }
    this.tuck = s.pad.isDown('T') && !s.pad.isDown('L') && !s.pad.isDown('R');
    for (let n = 0; n < steps; n++) {
      slope = path.slope(k.s);
      // into the lane the skier brakes onto the mat
      const left = path.len - k.s;
      const cap = lg.kind === 'finish' ? Infinity : Math.sqrt(2 * 4.5 * Math.max(0, left)) + 0.4;
      xcStep(k, tn, slope, this.tuck, dt / steps, cap);
    }
    // the penalty loops
    const inPen = lg.pens.findIndex(([a0, a1]) => k.s >= a0 && k.s < a1);
    if (inPen >= 0 && inPen !== this.penShown) {
      this.penShown = inPen;
      s.call(t('penN', { n: inPen + 1, m: lg.pens.length }), '#ff9a7a', { y: cy(200), size: 40, hold: 1100 });
      s.sfx('missbeat', { volume: 0.35 });
    }
    // the red line
    if (k.hr > tn.hrRed && !this.redWarned) {
      this.redWarned = true;
      s.call(t('hrHigh'), '#ff6b4a', { y: cy(330), size: 30, hold: 1300 });
    }
    if (k.hr < tn.hrRed - 12) this.redWarned = false;
    // the stride's look and the snow off the pushing ski
    const tuckLook = this.tuck && k.v > 1;
    if (!tuckLook) me.phase += dt * Math.PI / glideFor(tn, slope) * Math.min(1, k.v / 3 + (k.since < 0.25 ? 1 : 0));
    this.placeSkier(me, lg, k.s, this.off, k.v, tuckLook, me.phase);
    if (lg.kind === 'finish' && k.s >= lg.finish && this.mark === undefined) {
      const over = (k.s - lg.finish) / Math.max(0.5, k.v);
      this.finished(roundMark('biathlon', this.raceT - over));
      return;
    }
    if (lg.kind !== 'finish' && k.s >= end - 0.08) this.arrive();
    this.camera();
  }

  /** One push: its quality, the snow, the sound; a push with the same ski twice is weak. */
  private push(side: number, slope: number): void {
    const s = this.s, k = this.k, me = s.player.athlete;
    if (this.stage !== 'ski') return;
    const same = side === k.side;
    const q = xcPush(k, this.tune, side, slope);
    me.phase = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    s.sfx('brush', { volume: 0.12 + q * 0.2, rate: 0.9 + q * 0.25 });
    const p = me.root.position.clone();
    const a = this.yaw, sx = -Math.sin(a) * side * 0.35, sz = Math.cos(a) * side * 0.35;
    s.emit(p.add(new THREE.Vector3(sx, 0.05, sz)), 2 + Math.round(q * 4), [0xffffff, 0xe3f3ff], { speed: 1.2 + q * 1.6, up: 0.9, life: 0.45, size: 0.09 });
    if (same) {
      this.streak = 0;
      s.popAt(me.root.position.clone().add(new THREE.Vector3(0, 2.4, 0)), t('alternate'), '#ff9a7a', 24);
      s.sfx('missbeat', { volume: 0.25 });
    } else if (q >= 0.9) {
      if (++this.streak % 8 === 0) s.popAt(me.root.position.clone().add(new THREE.Vector3(0, 2.4, 0)), t('perfect'), '#7dff9a', 26);
    } else this.streak = 0;
  }

  /** On the mat: lie down (or stand still) and get the rifle into the shoulder. */
  private arrive(): void {
    const s = this.s, k = this.k;
    this.stage = 'settle';
    this.stageT = 0;
    k.v = 0;
    this.tuck = false;
    s.pad.releaseAll();
    s.pad.set([]);
    // the split: the place at the range against the rivals who are already in
    const before = this.plans.filter((p) => p.bout[this.bout][0] < this.raceT).length;
    this.arrivePlace = ordinal(before + 1);
    s.call(`${t(this.standing ? 'standing' : 'prone')}`, '#ffffff', { y: cy(170), size: 44, hold: 1000 });
    s.time.delayedCall(650, () => { if (this.stage === 'settle' || this.stage === 'aim') s.call(`${t('split')} ${secs(this.raceT)} · ${this.arrivePlace}`, '#ffd23f', { y: cy(330), size: 30, hold: 1400 }); });
    this.venue.plates.reset(this.lane, this.standing);
    this.shots[this.bout] = [];
    this.layoutHud();
    this.paintDots();
    s.cheer(0.4, false);
  }

  private settle(dt: number): void {
    const s = this.s, me = s.player.athlete, len = this.standing ? 0.8 : 1.1;
    hrRest(this.k, this.tune, dt);
    this.shooter(me, this.lane, this.standing, Math.min(1, this.stageT / len), 1);
    this.rangeCam(3);
    if (this.stageT > len + 0.25) this.enterScope();
  }

  /** Over the shooter's shoulder from behind and above, the targets ahead. */
  private rangeCam(k: number): void {
    const x = laneX(this.lane), back = L().land ? 1 : 1.25;
    this.s.camTo(new THREE.Vector3(x + 1.6, 4.2 + (this.standing ? 0.4 : 0), MAT_Z + 5.4 * back), new THREE.Vector3(x - 0.2, 0.3 + (this.standing ? 0.3 : 0), MAT_Z - 3.6), k);
  }

  // ---------------------------------------------------------------- the scope

  private eye(): THREE.Vector3 {
    const x = laneX(this.lane);
    return this.standing ? new THREE.Vector3(x, 1.3, MAT_Z + 0.25) : new THREE.Vector3(x, 0.48, MAT_Z - 0.3);
  }

  /** Screen pixels per metre on the plate at the scope's field. */
  private pxPerM(): number {
    const cam = this.s.world.camera;
    const d = this.eye().distanceTo(this.venue.plates.center(this.lane));
    return this.s.scale.height / 2 / (d * Math.tan((cam.fov * Math.PI) / 360));
  }

  private scopeGeom(): { x: number; y: number; r: number } {
    return L().land ? { x: L().cx, y: 336, r: 262 } : { x: L().cx, y: 596, r: 292 };
  }

  private enterScope(): void {
    const s = this.s, tn = this.tune;
    this.stage = 'aim';
    this.stageT = 0;
    this.swayT = 0;
    this.swaySeed = s.rand() * 20;
    this.held = 0;
    this.strain = 0;
    this.breath = tn.breath;
    this.fireCd = 0.3;
    this.aimHold = 0;
    this.dragId = -1;
    // the ring comes up off the plate's left side, a little out
    this.aim = { x: -0.62 + (s.rand() - 0.5) * 0.2, y: (s.rand() - 0.5) * 0.3 };
    s.pad.releaseAll();
    s.pad.set(this.aimButtons());
    s.player.athlete.root.visible = false;
    s.fov(SCOPE_FOV, true);
    s.setBoardVisible(false);
    this.drawScope();
    s.input.on('pointerdown', this.onDown);
    s.input.on('pointermove', this.onMove);
    s.input.on('pointerup', this.onUp);
    s.input.on('pointerupoutside', this.onUp);
    s.sfx('swish', { volume: 0.3, rate: 1.4 });
    if (!this.aimHinted) {
      this.aimHinted = true;
      s.eventHint(t(s.pad.touch ? 'h_aim_t' : 'h_aim_k'));
    }
    this.aimCam();
  }

  private leaveScope(): void {
    const s = this.s;
    s.input.off('pointerdown', this.onDown);
    s.input.off('pointermove', this.onMove);
    s.input.off('pointerup', this.onUp);
    s.input.off('pointerupoutside', this.onUp);
    this.scope?.destroy();
    this.scopeDyn?.destroy();
    this.scope = this.scopeDyn = null;
    s.player.athlete.root.visible = true;
    s.fov(48, true);
    this.rangeCam(4);
    s.cut(s.camTarget().pos, s.camTarget().look);
    s.setBoardVisible(true);
    s.endHint();
    s.pad.releaseAll();
    s.pad.set([]);
  }

  private pointerDown(p: Phaser.Input.Pointer): void {
    if (this.stage !== 'aim' || this.s.pad.owns(p.id)) return;
    this.dragId = p.id;
  }

  private pointerMove(p: Phaser.Input.Pointer): void {
    if (this.stage !== 'aim' || p.id !== this.dragId || !p.isDown) return;
    const k = 1 / this.pxPerM();
    this.aim.x += (p.x - p.prevPosition.x) * k * 0.85;
    this.aim.y -= (p.y - p.prevPosition.y) * k * 0.85;
    this.clampAim();
  }

  private clampAim(): void {
    this.aim.x = Phaser.Math.Clamp(this.aim.x, -0.75, 0.75);
    this.aim.y = Phaser.Math.Clamp(this.aim.y, -0.4, 0.4);
  }

  /** The sight's offset now (m on the plate). */
  private sight(): { x: number; y: number } {
    const w = sway(this.tune, this.standing, this.k.hr, this.swayT, this.held, this.strain, this.swaySeed);
    return { x: this.aim.x + w.x, y: this.aim.y + w.y };
  }

  private aimCam(): void {
    const c = this.venue.plates.center(this.lane), w = this.sight();
    // The scope is drawn above the screen's middle (scopeGeom), and a shot lands where its ring
    // is: look that far below the sight, so the sight sits under the ring and crosshair instead
    // of the screen's middle (otherwise every shot landed about 7 cm under the ring, wider than
    // a prone disc).
    const lift = (this.s.scale.height / 2 - this.scopeGeom().y) / this.pxPerM();
    this.s.cut(this.eye(), new THREE.Vector3(c.x + w.x, c.y + w.y - lift, c.z));
  }

  private aiming(dt: number, rdt: number): void {
    const s = this.s, tn = this.tune, k = this.k, pad = s.pad;
    hrRest(k, tn, dt);
    this.swayT += dt;
    this.fireCd -= dt;
    // aim with the keys (slow at first for a fine touch, then quicker)
    const dx = (pad.isDown('AR') ? 1 : 0) - (pad.isDown('AL') ? 1 : 0), dy = (pad.isDown('AU') ? 1 : 0) - (pad.isDown('AD') ? 1 : 0);
    if (dx || dy) this.aimHold += rdt; else this.aimHold = 0;
    this.aimDt = rdt;
    const sp = 0.07 + 0.3 * Math.min(1, this.aimHold / 0.6);
    this.aim.x += dx * sp * rdt;
    this.aim.y += dy * sp * rdt;
    this.clampAim();
    // the breath: held it steadies the sight until it runs out, then the strain shakes it
    const hold = pad.isDown('B') && this.shots[this.bout].length < 5;
    if (hold && this.held === 0 && this.breath > 0.3) s.sfx('swish', { volume: 0.12, rate: 0.6 });
    if (hold && this.breath > 0) {
      this.held = Math.min(1, this.held + rdt * 2.5);
      this.breath = Math.max(0, this.breath - rdt);
    } else {
      this.held = Math.max(0, this.held - rdt * 3);
      if (!hold) this.breath = Math.min(tn.breath, this.breath + rdt * tn.breath / 2.6);
    }
    if (hold && this.breath <= 0) this.strain = Math.min(1, this.strain + rdt * 0.8);
    else this.strain = Math.max(0, this.strain - rdt * 1.5);
    // the heartbeat, heard in the scope
    this.beatT -= rdt;
    if (this.beatT <= 0) {
      this.beatT = 60 / Math.max(50, k.hr);
      s.sfx('thud', { volume: 0.06 + Math.max(0, k.hr - 110) / 700, rate: 0.7 });
      this.hrChip.text.setScale(1.2);
    }
    while (pad.pressed('F')) this.fire();
    this.aimCam();
    this.drawScopeDyn();
    if (this.shots[this.bout].length >= 5 && this.fireCd < -0.55) this.boutDone();
  }

  private fire(): void {
    const s = this.s, me = s.player.athlete, v = this.venue, tn = this.tune;
    if (this.fireCd > 0 || this.shots[this.bout].length >= 5) return;
    this.fireCd = 0.32;
    const w = this.sight();
    const r = tn.hit[this.standing ? 1 : 0];
    const q = discHit(w.x, w.y, r);
    const hit = q >= 0 && v.plates.hit(this.lane, q);
    this.shots[this.bout].push(hit ? 1 : 0);
    me.rifleFlash();
    s.sfx('pew', { volume: 0.45 });
    // the laser's spot where it struck
    const c = v.plates.center(this.lane);
    if (this.spot) {
      this.spot.position.set(c.x + w.x, c.y + w.y, TARGET_Z + 0.03);
      this.spotT = 0.45;
    }
    const g = this.scopeGeom();
    if (hit) {
      s.time.delayedCall(70, () => s.sfx('clink', { volume: 0.55, rate: 1 + this.shots[this.bout].length * 0.04 }));
      s.emit(new THREE.Vector3(c.x + DISC_X[q], c.y, TARGET_Z + 0.1), 10, [0xffffff, 0xffd23f, 0xe3f3ff], { speed: 0.5, up: 0.4, life: 0.4, size: 0.012 });
      s.call(t('hit'), '#7dff9a', { y: g.y - g.r * 0.62, size: 40, hold: 380 });
      this.ringPulse(0x7dff9a);
    } else {
      s.time.delayedCall(60, () => s.sfx('dud', { volume: 0.5 }));
      s.call(t('missShot'), '#ff6b4a', { y: g.y - g.r * 0.62, size: 40, hold: 380 });
      this.ringPulse(0xff6b4a);
    }
    s.shake(0.0015, 60);
    this.paintDots();
  }

  /** A ring that grows from the sight and fades (a shot's flash in the scope). */
  private ringPulse(color: number): void {
    const s = this.s, g = this.scopeGeom();
    const ring = s.add.circle(g.x, g.y, 14).setStrokeStyle(4, color, 1).setFillStyle(color, 0.25).setDepth(8650);
    s.tweens.add({ targets: ring, scale: 3.2, alpha: 0, duration: 320, ease: 'Cubic.easeOut', onComplete: () => ring.destroy() });
  }

  private paintDots(): void {
    const b = this.shots[this.bout] ?? [];
    this.dots.forEach((d, k) => {
      const v = b[k];
      if (v === 1) d.setFillStyle(0xffffff, 1).setStrokeStyle(2, 0x7dff9a, 1);
      else if (v === 0) d.setFillStyle(0xff5a4a, 1).setStrokeStyle(2, 0xffffff, 0.9);
      else d.setFillStyle(0x0c111c, 0.55).setStrokeStyle(2, 0xffffff, 0.9);
    });
  }

  /** Five shots in: out of the scope, up off the mat, the penalty loops called. */
  private boutDone(): void {
    const s = this.s;
    const b = this.shots[this.bout], hits = b.filter((v) => v === 1).length, miss = 5 - hits;
    this.leaveScope();
    this.stage = 'rise';
    this.stageT = 0;
    if (!miss) {
      s.call(t('cleanShoot'), '#ffd23f', { y: cy(190), size: 50, hold: 1200 });
      s.sfx('record', { volume: 0.45 });
      s.cheer(0.9);
      this.s.burstAt(this.venue.plates.center(this.lane), [0xffd23f, 0xffffff, 0x3ee6ff], 18);
    } else {
      s.call(`${hits}/5`, hits >= 3 ? '#ffffff' : '#ff9a7a', { y: cy(190), size: 54, hold: 1000 });
      s.time.delayedCall(700, () => s.call(t(miss === 1 ? 'penalties1' : 'penaltiesN', { n: miss }), '#ff9a7a', { y: cy(320), size: 34, hold: 1300 }));
      s.cheer(0.4, false);
    }
    // online: the first bout's result, so the opponent's board shows it
    if (this.bout === 0) s.sendRunMark(roundMark('biathlon', this.raceT), [miss]);
  }

  private rise(dt: number): void {
    const s = this.s, me = s.player.athlete, len = this.standing ? 0.6 : 0.9;
    hrRest(this.k, this.tune, dt);
    this.shooter(me, this.lane, this.standing, 1, Math.max(0, 1 - this.stageT / len));
    this.rangeCam(4);
    if (this.stageT < len + 0.1) return;
    // the next leg: out of the lane, the penalty loops, on round the lap (or to the finish)
    const miss = this.shots[this.bout].filter((v) => v === 0).length;
    this.legN++;
    this.leg = legPath(LEGS[this.legN], this.lane, miss, this.venue.ground);
    this.k.s = 0;
    this.k.v = 0.6;
    this.k.side = 0;
    this.k.since = 9;
    this.penShown = -1;
    this.yaw = this.leg.path.at(0).a;
    this.stage = 'ski';
    this.stageT = 0;
    s.pad.set(this.skiButtons());
    s.pad.reset();
    this.layoutHud();
    s.sfx('swish', { volume: 0.4 });
  }

  // ---------------------------------------------------------------- the finish

  private finished(time: number): void {
    const s = this.s;
    if (this.mark !== undefined) return;
    if (this.stage === 'aim') this.leaveScope();
    this.mark = time;
    this.stage = 'after';
    this.stageT = 0;
    s.pad.releaseAll();
    s.eventHud(Number.isNaN(time) ? t('dnf') : secs(time));
    if (Number.isNaN(time)) {
      s.call(t('dnf'), '#ff6b4a', { size: 50, hold: 1200 });
      s.refreshBoard();
      return;
    }
    s.slowMo(0.35, 900);
    const place = this.myPlace();
    s.cheer(place === 0 ? 1 : 0.7);
    s.call(t('finish'), '#ffd23f', { size: 64, hold: 900 });
    s.popAt(s.player.athlete.root.position.clone().add(new THREE.Vector3(0, 2.6, 0)), secs(time), '#ffffff', 34);
    const hits = this.shots.flat().filter((v) => v === 1).length;
    s.time.delayedCall(1100, () => this.s.call(`${t('hitsN', { n: hits })} · ${ordinal(place + 1)}`, '#ffffff', { y: cy(330), size: 34, hold: 1700 }));
    s.sfx('finish', { volume: 0.6 });
    s.flash(0xffffff, 0.2);
    s.refreshBoard();
  }

  private myPlace(): number {
    const s = this.s, mine = this.mark ?? Infinity, marks = this.rivalMarks();
    const m = Number.isFinite(mine) ? mine : Infinity;
    return [1, 2, 3].map((i) => {
      const e = s.entrants[i];
      if (!e) return NaN;
      return e.peer ? s.peerMark(this.id) ?? NaN : marks[i];
    }).filter((o) => !Number.isNaN(o) && o < m).length;
  }

  private after(dt: number): void {
    const s = this.s, k = this.k, me = s.player.athlete, lg = this.leg;
    if (lg.kind === 'finish' && !Number.isNaN(this.mark ?? NaN)) {
      // gliding out along the run-out, then a wave or a cheer
      k.v = Math.max(0, k.v - 3.2 * dt);
      k.s = Math.min(lg.path.len - 0.4, k.s + k.v * dt);
      if (k.v > 0.8) {
        this.placeSkier(me, lg, k.s, this.off, k.v * 0.3, false, me.phase);
        me.amount = 0.15;
      } else {
        me.splay = 0;
        me.pitch = 0;
        if (this.myPlace() === 0) { me.setPose('none'); celebrate(me, this.stageT, false); }
        else me.setPose('wave', 'idle', 0.3);
      }
      const p = me.root.position, back = L().land ? 1 : 1.3;
      s.camTo(new THREE.Vector3(p.x - 4 * back, p.y + 1.9, p.z - 6.5 * back), new THREE.Vector3(p.x + 1.5, p.y + 1.1, p.z), 2);
    }
    if (this.stage === 'after' && this.stageT > 2.4) {
      this.stage = 'done';
      this.stageT = 0;
      s.refreshBoard();
    }
    if (this.stage === 'done' && this.stageT > 1.2 && (!s.online || s.peerMark(this.id) !== undefined || this.stageT > 25)) s.finishEvent();
  }

  // ---------------------------------------------------------------- camera, HUD

  private camera(): void {
    const s = this.s, me = s.player.athlete, p = me.root.position, a = this.yaw, back = L().land ? 1 : 1.3;
    const lg = this.leg, left = lg.path.len - this.k.s;
    // into the lane: the camera comes round behind the shooter towards the targets
    if (lg.kind !== 'finish' && left < 14) {
      const x = laneX(this.lane), f = 1 - left / 14;
      const cx = p.x - Math.cos(a) * 6 * back, cz = p.z - Math.sin(a) * 6 * back;
      const tx = x + 1.5, tz = MAT_Z + 4.2 * back;
      s.camTo(new THREE.Vector3(cx + (tx - cx) * f, p.y + 2.8 - 0.5 * f, cz + (tz - cz) * f), new THREE.Vector3(p.x + (x - p.x) * f, 0.9, p.z + (TARGET_Z + 6 - p.z) * f), 3);
      return;
    }
    const cx = p.x - Math.cos(a) * 6.5 * back, cz = p.z - Math.sin(a) * 6.5 * back;
    const cyy = Math.max(s.venues.range.ground(cx, cz) + 1.6, p.y + 2.8 * back);
    s.camTo(new THREE.Vector3(cx, cyy, cz), new THREE.Vector3(p.x + Math.cos(a) * 5, p.y + 1.0, p.z + Math.sin(a) * 5), 3.5);
  }

  private hud(dt: number): void {
    const k = this.k, tn = this.tune;
    this.hrChip.setText(String(Math.round(k.hr)));
    this.hrChip.setTextColor(k.hr > tn.hrRed ? '#ff6b4a' : k.hr > 160 ? '#ffd23f' : '#ffffff');
    const sc = this.hrChip.text.scale;
    if (sc > 1) this.hrChip.text.setScale(Math.max(1, sc - dt * 1.2));
    if (this.stage === 'ski') {
      // pulse the chip on every beat while skiing too
      this.beatT -= dt;
      if (this.beatT <= 0) { this.beatT = 60 / Math.max(50, k.hr); this.hrChip.text.setScale(1.15); }
      const T = glideFor(tn, this.leg.path.slope(k.s));
      this.meter.set(Math.min(1, k.since / T / 1.5), 1 / 1.5);
      const pen = this.leg.pens.findIndex(([a0, a1]) => k.s >= a0 && k.s < a1);
      this.lapChip.setText(pen >= 0 ? t('penN', { n: pen + 1, m: this.leg.pens.length })
        : this.legN < 2 ? t('lapN', { n: this.legN + 1, m: 2 }) : t('stretch'));
      this.lapChip.setTextColor(pen >= 0 ? '#ff9a7a' : '#ffffff');
      if (L().land) this.layoutHud();
    }
  }

  /** The scope: a dark field round a round window, its rim, the cross hairs and the ring. */
  private drawScope(): void {
    const s = this.s, g = this.scopeGeom();
    this.scope?.destroy();
    const o = s.add.graphics().setDepth(8600).setScrollFactor(0);
    o.lineStyle(2400, 0x050a14, 0.95).strokeCircle(g.x, g.y, g.r + 1200);
    o.lineStyle(14, 0x0b1220, 1).strokeCircle(g.x, g.y, g.r + 3);
    o.lineStyle(3, 0x9fb4cc, 0.5).strokeCircle(g.x, g.y, g.r - 6);
    // the cross hairs, broken round the middle
    const gap = 46;
    o.lineStyle(3, 0x0b1220, 0.85);
    o.lineBetween(g.x - g.r, g.y, g.x - gap, g.y).lineBetween(g.x + gap, g.y, g.x + g.r, g.y);
    o.lineBetween(g.x, g.y - g.r, g.x, g.y - gap).lineBetween(g.x, g.y + gap, g.x, g.y + g.r);
    o.lineStyle(7, 0x0b1220, 0.9);
    o.lineBetween(g.x - g.r, g.y, g.x - g.r * 0.62, g.y).lineBetween(g.x + g.r * 0.62, g.y, g.x + g.r, g.y);
    o.lineBetween(g.x, g.y + g.r * 0.62, g.x, g.y + g.r);
    this.scope = o;
    this.scopeDyn = s.add.graphics().setDepth(8610).setScrollFactor(0);
    o.setAlpha(0);
    s.tweens.add({ targets: o, alpha: 1, duration: 160 });
  }

  /** The ring (as wide as a disc), the centre dot and the breath gauge round the bottom. */
  private drawScopeDyn(): void {
    const d = this.scopeDyn;
    if (!d) return;
    const g = this.scopeGeom(), tn = this.tune;
    d.clear();
    const ringR = DISC_R[this.standing ? 1 : 0] * this.pxPerM() * 1.32;
    d.lineStyle(4, 0x0b1220, 0.95).strokeCircle(g.x, g.y, ringR);
    d.lineStyle(1.5, 0xffffff, 0.45).strokeCircle(g.x, g.y, ringR + 3);
    d.fillStyle(0xff3040, 0.95).fillCircle(g.x, g.y, 3);
    // the breath: a gauge round the bottom of the rim, cyan, red while straining
    const a0 = Math.PI * 0.62, a1 = Math.PI * 0.38;
    const f = this.breath / tn.breath, rr = g.r - 18;
    d.lineStyle(10, 0x000000, 0.45);
    d.beginPath().arc(g.x, g.y, rr, a0, a1, true).strokePath();
    const col = this.strain > 0.05 ? 0xff6b4a : this.held > 0.5 ? 0x7dff9a : 0x3ee6ff;
    if (f > 0.01) {
      d.lineStyle(10, col, 0.95);
      d.beginPath().arc(g.x, g.y, rr, a0, a0 - (a0 - a1) * f, true).strokePath();
    }
  }

  // ---------------------------------------------------------------- online, autopilot

  netState(): number[] {
    const me = this.s.player.athlete, p = me.root.position, r = (v: number) => Math.round(v * 100) / 100;
    const mode: Mode = this.stage === 'after' || this.stage === 'done' ? 'end'
      : this.stage === 'settle' || this.stage === 'aim' || this.stage === 'rise' ? (this.standing ? 'aim' : 'prone')
        : this.tuck && this.k.v > 1 ? 'tuck' : 'ski';
    const k = this.stage === 'settle' ? Math.min(1, this.stageT / 1.1) : this.stage === 'rise' ? Math.max(0, 1 - this.stageT / 0.9) : 1;
    return [r(p.x), r(p.y), r(p.z), r(this.yaw), MODES.indexOf(mode), r(me.phase % 100), this.venue.plates.mask(this.lane), this.bout, r(k), r(this.k.v)];
  }

  showPeer(p: number[] | null): void {
    if (!this.s.online) return;
    const ent = this.s.entrants.find((e) => e.peer);
    if (!ent) return;
    const a = ent.athlete;
    if (!p) return;
    const [x, y, z, yaw, mi, phase, mask, bout, k, v] = p;
    const mode = MODES[Math.round(mi)] ?? 'ski';
    a.root.visible = true;
    this.venue.plates.setMask(this.peerLane, Math.round(mask), Math.round(bout) === 1);
    if (mode === 'prone' || mode === 'aim') {
      this.shooter(a, this.peerLane, mode === 'aim', k, 1);
      return;
    }
    a.root.position.set(x, y, z);
    a.face(yaw);
    a.lift = 0;
    a.setRifle('back');
    a.wearPoles(true);
    a.skiGround = 0;
    if (mode === 'tuck') { a.setPose('tuck', 'static', 0.2); a.pitch = 0.8; a.splay = 0; }
    else if (mode === 'end' && v < 0.8) { a.setPose('wave', 'idle', 0.3); a.pitch = 0; a.splay = 0; }
    else { a.setPose('xc', 'static', 0.2); a.phase = phase; a.amount = v > 0.3 ? 1 : 0.15; a.pitch = 0.25; a.splay = v > 0.3 ? 0.24 : 0.05; }
  }

  /** Autopilot: pushes on the rhythm, the tuck downhill; at the range the ring to the next disc, breath held, fire. */
  bot(): void {
    const s = this.s, pad = s.pad, k = this.k, tn = this.tune;
    if (this.stage === 'ski') {
      const slope = this.leg.path.slope(k.s);
      const down = slope < -0.045 && k.v > 6.5 && this.leg.path.len - k.s > 20;
      pad.botHold('T', down);
      if (!down && k.since >= glideFor(tn, slope) * 0.98) pad.botPress(k.side < 0 ? 'R' : 'L');
      return;
    }
    if (this.stage !== 'aim') { for (const id of ['AL', 'AR', 'AU', 'AD', 'B']) pad.botHold(id, false); return; }
    const b = this.shots[this.bout].length;
    if (b >= 5) { for (const id of ['AL', 'AR', 'AU', 'AD', 'B']) pad.botHold(id, false); return; }
    // the next open disc
    let q = 0;
    while (q < 4 && this.venue.plates.isHit(this.lane, q)) q++;
    const ex = DISC_X[q] - this.aim.x, ey = -this.aim.y;
    // a dead zone as wide as one frame's move, so slow frames (or ?speed) do not overshoot for ever
    const dz = 0.008 + (0.07 + 0.3 * Math.min(1, this.aimHold / 0.6)) * this.aimDt;
    pad.botHold('AR', ex > dz);
    pad.botHold('AL', ex < -dz);
    pad.botHold('AU', ey > dz);
    pad.botHold('AD', ey < -dz);
    const close = Math.hypot(ex, ey) < 0.03;
    pad.botHold('B', close && (this.breath > 0.4 || this.held > 0));
    const w = this.sight(), err = Math.hypot(w.x - DISC_X[q], w.y);
    const r = tn.hit[this.standing ? 1 : 0];
    if (close && this.held > 0.8 && this.fireCd <= 0 && (err < r * 0.55 || (this.breath < 0.6 && err < r * 0.85))) pad.botPress('F');
  }

  frame(_dt: number, time: number): void {
    this.venue.wave(time);
  }

  cleanup(): void {
    const s = this.s;
    if (this.scope || this.scopeDyn) this.leaveScope();
    s.input.off('pointerdown', this.onDown);
    s.input.off('pointermove', this.onMove);
    s.input.off('pointerup', this.onUp);
    s.input.off('pointerupoutside', this.onUp);
    s.setBoardVisible(true);
    if (this.spot) {
      this.spot.removeFromParent();
      this.spot.geometry.dispose();
      (this.spot.material as THREE.Material).dispose();
      this.spot = null;
    }
    for (const e of s.entrants) {
      const a = e.athlete;
      a.wearSkis(false);
      a.wearPoles(false);
      a.wearRifle(false);
      a.skiGround = null;
      a.splay = 0;
      a.lift = 0;
      a.pitch = 0;
      a.setGhost(false);
    }
    s.fov(50, true);
    s.eventHud('');
  }
}
