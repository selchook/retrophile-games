// Bobsleigh (a one-person sled), two runs on two chutes, the times added up: run 1 on the 630 m
// chute through the pines, run 2 on the longer, steeper 754 m chute down the lake side (an
// S-combination, a long banked hairpin, a steep drop, a double S). Each run: push with LEFT and
// RIGHT in turn (an even rhythm at the useful rate is the fastest), jump in with JUMP before the
// end of the push zone, then steer: the glowing line is the fast line through every banked curve,
// riding off it drags and riding into a wall knocks speed off (sparks and spray). Splits against
// the ghost (solo: the first rival's run; online: the opponent on the same run) at a quarter, half
// and three quarters. Past the finish the brakes bring the sled to rest in the run-out; the athlete
// climbs out and cheers.
import Phaser from 'phaser';
import { t, hudChip, type HudChip } from '@core';
import { THREE } from '@core/three';
import { SportEvent, Countdown, Cadence, effort } from './base';
import { Meter } from '../panels';
import { BOB_TUNE, TRACKS, PUSH_ZONE, CHUTE_HALF, G, bobStep, bobBrake, type Sled, type Track } from '../physics';
import { chutePoint, type Chute } from '../venue';
import { roundMark, splitRuns, type EventId } from '../scoring';
import { secs, num, ordinal } from '../strings';
import type { PadButton } from '../pad';
import { L, cy } from '../layout';
import { celebrate, type Athlete } from '../athlete';
import { lambert, mesh } from '../look';
import type { Shot } from '../portraits';

/** Splits at a quarter, half and three quarters of the run. */
const SPLIT_AT = [0.25, 0.5, 0.75];
/** The ghost's offset across the chute while it pushes on foot (u, −1..1). */
const GHOST_STEP = 0.6;
/** Seconds of push start before the athlete jumps in anyway (late). */
const PUSH_LIMIT = 20;
/** A run slower than this is no time (stuck). */
const RUN_LIMIT = 90;
type Stage = 'wait' | 'push' | 'ride' | 'brake' | 'out' | 'between' | 'done';
const STAGES: Stage[] = ['wait', 'push', 'ride', 'brake', 'out', 'between', 'done'];

/** A one-person bobsleigh: a rounded shell in the team colour, a cowl, runners and a push bar. */
function makeSled(color: number): THREE.Group {
  const g = new THREE.Group();
  g.rotation.order = 'YZX';
  const body = mesh(new THREE.CapsuleGeometry(0.42, 1.7, 6, 14), lambert(color), 'cast');
  body.rotation.z = Math.PI / 2;
  body.scale.set(1, 1, 1.05);
  body.position.set(0, 0.42, 0);
  const cowl = mesh(new THREE.SphereGeometry(0.44, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), lambert(0xf4f8ff), 'cast');
  cowl.scale.set(1.5, 0.7, 1.02);
  cowl.position.set(0.85, 0.55, 0);
  const stripe = mesh(new THREE.BoxGeometry(2.3, 0.08, 0.9), lambert(0x16325c), 'none');
  stripe.position.set(0, 0.6, 0);
  const pit = mesh(new THREE.BoxGeometry(1.2, 0.06, 0.5), lambert(0x0b1830), 'none');
  pit.position.set(-0.25, 0.84, 0);
  g.add(body, cowl, stripe, pit);
  for (const z of [-0.33, 0.33]) {
    const run = mesh(new THREE.BoxGeometry(2.4, 0.06, 0.06), lambert(0x9aa8bb), 'cast');
    run.position.set(0, 0.03, z);
    g.add(run);
    const bar = mesh(new THREE.BoxGeometry(0.06, 0.5, 0.06), lambert(0x9aa8bb), 'cast');
    bar.position.set(-1.25, 0.7, z * 1.2);
    g.add(bar);
  }
  const handle = mesh(new THREE.BoxGeometry(0.06, 0.06, 0.9), lambert(0x9aa8bb), 'cast');
  handle.position.set(-1.25, 0.95, 0);
  g.add(handle);
  return g;
}

function setSledGhost(g: THREE.Group, on: boolean): void {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshLambertMaterial;
    mat.transparent = on;
    mat.opacity = on ? 0.4 : 1;
    mat.depthWrite = !on;
    m.castShadow = !on;
  });
}

function disposeSled(g: THREE.Group): void {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  });
  g.removeFromParent();
}

/** Places a sled on the ice of track `tr` at s, u: along the heading, tilted with the slope and the wall. */
function placeSled(g: THREE.Group, tr: Track, s: number, u: number): void {
  const c = tr.at(s);
  g.position.copy(chutePoint(tr, s, u, 0.02));
  g.rotation.set(Math.atan((1.24 * u) / CHUTE_HALF) * 0.9, -c.a, -c.slope);
}

/** A recorded run (time → s, u), for the solo ghost. */
interface Trace { dt: number; s: number[]; u: number[]; time: number }

export class Bob extends SportEvent {
  readonly id: EventId = 'bob';
  resultDelay = 1400;
  private stage: Stage = 'wait';
  private count!: Countdown;
  private run = 0;
  private times: number[] = [];
  private sled: Sled = { s: 0, v: 0, u: 0, uv: 0 };
  private raceT = 0;
  private stageT = 0;
  private cad = new Cadence();
  private lastSide: 'L' | 'R' | null = null;
  private mark: number | undefined = undefined;
  private hitT = 0;
  private split = 0;
  private curveWas = false;
  private mySled!: THREE.Group;
  private ghostSled!: THREE.Group;
  private ghost: Athlete | null = null;
  private trace: Trace | null = null;
  private ghostTimes: number[] = [];
  private meter!: Meter;
  private speedChip!: HudChip;
  private runChip!: HudChip;
  private rival: number[] = [];
  private ghostRun = 0;

  private get tune() {
    return this.easy ? BOB_TUNE.easy : BOB_TUNE.normal;
  }

  private get track(): Track {
    return TRACKS[this.run];
  }

  private get venue(): Chute {
    return this.s.venues.chute(this.run);
  }

  private get splits(): number[] {
    return SPLIT_AT.map((k) => Math.round(this.track.len * k / 10) * 10);
  }

  buttons(): PadButton[] {
    return [
      { id: 'L', icon: 'left', x: L().padL, y: L().padY, keys: ['ArrowLeft', 'KeyA'] },
      { id: 'R', icon: 'right', x: L().padR, y: L().padY, keys: ['ArrowRight', 'KeyD'] },
      { id: 'B', icon: 'jump', x: L().padR, y: L().padR2Y, r: 76, keys: ['Space', 'ArrowUp', 'KeyW'] },
    ];
  }

  picture(): Shot {
    return { clip: 'sprint', at: 0.3, yaw: 0.4, pose: 'push', pitch: 0.55 };
  }

  setup(): void {
    const s = this.s;
    this.mySled = makeSled(s.player.color);
    this.ghostSled = makeSled(s.entrants[1].color);
    setSledGhost(this.ghostSled, true);
    this.toRun(0);
    const [c, l] = this.startShot(0);
    s.cut(c, l);
    s.fov(52, true);
  }

  /** Into run n's chute: the sled at the start, the athlete behind it, the ghost hidden. */
  private toRun(n: number): void {
    const s = this.s;
    this.run = n;
    s.useVenue(this.venue);
    this.venue.group.add(this.mySled, this.ghostSled);
    const b = this.sled;
    b.s = 0; b.v = 0; b.u = 0; b.uv = 0;
    this.raceT = 0;
    this.split = 0;
    this.lastSide = null;
    this.cad.reset();
    this.ghostTimes = [];
    this.stage = 'wait';
    this.stageT = 0;
    placeSled(this.mySled, this.track, 0, 0);
    placeSled(this.ghostSled, this.track, 0, 0);
    this.ghostSled.visible = false;
    s.entrants.forEach((e, i) => {
      e.athlete.root.visible = i === 0;
      e.athlete.showMarks(false);
    });
    this.ghost = s.entrants[1].athlete;
    this.ghost.setGhost(true);
    this.ghost.root.visible = false;
    const me = s.player.athlete;
    this.standBehind(me, 0);
    me.setPose('push', 'idle');
    me.pitch = 0.4;
    if (!s.online && this.rival.length) this.trace = this.recordRun();
  }

  /** The start from in front and to the side: the athlete at the sled, the start house behind. */
  private startShot(drift: number): [THREE.Vector3, THREE.Vector3] {
    const p = chutePoint(this.track, 0, 0), back = L().land ? 1 : 1.35;
    return [
      new THREE.Vector3(p.x + (6.5 - drift) * back, p.y + 2.3, p.z + (4.6 + drift * 0.4) * back),
      new THREE.Vector3(p.x - 1.6, p.y + 0.9, p.z - 0.3),
    ];
  }

  idle(): void {
    const [c, l] = this.startShot(0.8);
    this.s.camTo(c, l, 0.4);
  }

  /** The athlete on foot behind a sled at s, hands on its bar. */
  private standBehind(a: Athlete, s: number, u = 0): void {
    const tr = this.track, c = tr.at(Math.max(0, s - 1.75));
    a.root.position.copy(chutePoint(tr, Math.max(0, s - 1.75), u, 0));
    a.face(c.a);
  }

  /** The athlete sitting in a sled. */
  private seat(a: Athlete, sled: THREE.Group): void {
    sled.add(a.root);
    a.root.position.set(-0.35, 0.18, 0);
    a.face(0);
    a.pitch = 0.15;
    a.setPose('none', 'sit', 0.15);
  }

  begin(): void {
    const s = this.s, land = L().land;
    this.rival = this.rivalMarks();
    this.count = new Countdown(s);
    this.count.begin();
    this.meter = new Meter(s, L().cx - (land ? 230 : 0), land ? L().meterY : L().meterY - 70, land ? 300 : L().meterW, t('push'));
    this.speedChip = hudChip(s, land ? L().cx + 190 : L().cx + 110, L().meterY, { align: 'center', label: t('speed'), text: t('kmh', { v: '0' }), minWidth: 150 });
    this.runChip = hudChip(s, land ? L().cx + 370 : L().cx - 110, L().meterY, { align: 'center', label: t('run'), text: '1/2', minWidth: 110 });
    s.ui.add([this.meter.root, this.speedChip, this.runChip]);
    s.showBoard(`${t('toBeat')} · ${t('runN', { n: 1 })}`, [1, 2, 3]);
    if (!s.online) this.trace = this.recordRun();
    s.eventHud(secs(0));
    this.callRun();
  }

  private callRun(): void {
    this.s.call(`${t('runN', { n: this.run + 1 })} / 2 · ${Math.round(this.track.len)} m`, '#ffffff', { y: cy(170), size: 38, hold: 1500 });
  }

  myMark(): number | undefined {
    return this.mark;
  }

  /** The board: run 1 shows everyone's first run, run 2 the totals. */
  boardMark(i: number, total: number | undefined): number | undefined {
    if (this.run > 0 || this.stage === 'done') return total;
    const ent = this.s.entrants[i];
    if (ent.peer) return this.s.peerRunMark('bob');
    return total === undefined ? undefined : splitRuns('bob', total, i)[0];
  }

  update(dt: number, rdt: number): void {
    const s = this.s, tn = this.tune, me = s.player.athlete, b = this.sled, tr = this.track;
    this.stageT += dt;
    this.hitT -= dt;
    if (this.stage === 'wait') {
      if (this.count.update(rdt)) { this.stage = 'push'; this.stageT = 0; this.raceT = 0; s.pad.reset(); }
      this.idle();
      return;
    }
    if (this.stage === 'between') {
      if (this.stageT > 3.2) {
        this.toRun(1);
        this.count.begin();
        const [c, l] = this.startShot(0);
        s.cut(c, l);
        this.runChip.setText('2/2');
        this.meter.root.setVisible(true);
        this.meter.set(0);
        s.showBoard(`${t('toBeat')} · ${t('total')}`, [1, 2, 3]);
        s.eventHud(secs(0));
        this.callRun();
      }
      return;
    }
    if (this.stage === 'push' || this.stage === 'ride') this.raceT += dt;
    if (this.stage === 'push') {
      for (const side of ['L', 'R'] as const) {
        while (s.pad.pressed(side)) {
          if (this.lastSide === side) { this.cad.tap(this.raceT - 0.15); continue; }
          this.cad.tap(this.raceT);
          this.lastSide = side;
          s.sfx('step', { volume: 0.3 });
          s.emit(chutePoint(tr, Math.max(0, b.s - 1.9), side === 'L' ? 0.15 : -0.15, 0.05), 3, [0xffffff, 0xe6f6ff], { speed: 1.2, up: 0.9, life: 0.4, size: 0.08 });
        }
      }
      const eff = effort(this.cad.rate(this.raceT), tn.useful, this.cad.evenness());
      const target = tn.pushTop * eff;
      const slope = tr.at(b.s).slope;
      b.v += (Math.max(0, target - b.v) * 1.7 + G * Math.sin(slope) - 0.3 - (eff < 0.1 ? 0.6 : 0)) * dt;
      b.v = Math.max(0, b.v);
      b.s += b.v * dt;
      this.meter.set(eff);
      me.run(Math.max(2.7, b.v));
      me.setPose('push');
      me.pitch = 0.55;
      this.standBehind(me, b.s);
      const board = s.pad.pressed('B');
      if (board && b.s > 6) this.board(false);
      else if (b.s >= PUSH_ZONE || this.raceT > PUSH_LIMIT) this.board(true);
    } else if (this.stage === 'ride') {
      let steer = 0;
      if (s.pad.isDown('L')) steer += 1;
      if (s.pad.isDown('R')) steer -= 1;
      while (s.pad.pressed('B')) { /* already in */ }
      const steps = Math.ceil(dt / (1 / 60));
      let hit: 'left' | 'right' | null = null;
      for (let k = 0; k < steps; k++) {
        if (s.auto) {
          // the autopilot follows the line on every step
          const st = (tr.line(b.s + b.v * 0.25) - b.u) * 2.2 - b.uv * 0.6;
          steer = Math.abs(st) > 0.25 ? Math.sign(st) : 0;
        }
        hit = bobStep(b, tr, tn, steer, dt / steps, (s.rand() - 0.5) * 2.5) ?? hit;
      }
      if (hit) this.wallHit(hit);
      const sp = this.splits;
      if (this.split < sp.length && b.s >= sp[this.split]) this.showSplit(sp[this.split]);
      // into a curve at speed: the whoosh of the banking
      const curve = Math.abs(tr.at(b.s + 6).k) > 0.012;
      if (curve && !this.curveWas && b.v > 18) s.sfx('swish', { volume: 0.25, rate: 0.7 + b.v / 80 });
      this.curveWas = curve;
      if (b.s >= tr.len) {
        const over = (b.s - tr.len) / Math.max(0.1, b.v);
        this.finished(roundMark('bob', this.raceT - over));
      } else if (this.raceT > RUN_LIMIT) this.finished(NaN);
      this.meter.set(Math.min(1, b.v / 32));
    } else if (this.stage === 'brake') {
      // the run-out: braking evenly to rest well inside the chute, the sled settling to the middle
      const steps = Math.ceil(dt / (1 / 60));
      for (let k = 0; k < steps; k++) bobBrake(b, tr, dt / steps);
      if (b.v > 3 && Math.random() < 0.6) s.emit(chutePoint(tr, b.s - 1.1, b.u + (Math.random() - 0.5) * 0.3, 0.05), 2, [0xffffff, 0xd8efff], { speed: 2.4, up: 1.0, life: 0.5, size: 0.1 });
      if (b.v <= 0 && this.stageT > 0.8) { this.stage = 'out'; this.stageT = 0; }
    } else if (this.stage === 'out') {
      // out of the sled onto the ice beside it, to wave or cheer
      if (this.stageT > 0.7 && me.root.parent === this.mySled) {
        this.venue.group.add(me.root);
        me.root.position.copy(chutePoint(tr, b.s + 0.2, 0.62, 0));
        me.face(tr.at(b.s).a + Math.PI / 2);
        me.pitch = 0;
        s.sfx('step', { volume: 0.4 });
      }
      if (me.root.parent !== this.mySled) {
        const lead = this.myPlace() === 0 && Number.isFinite(this.times[this.run]);
        if (lead) { me.setPose('none'); celebrate(me, this.stageT, this.run === 1); }
        else me.setPose('wave', 'idle', 0.3);
      }
      if (this.run === 0 && this.stageT > 2.6) {
        this.stage = 'between';
        this.stageT = 0;
        me.lift = 0;
      } else if (this.run === 1 && this.stageT > 1.2) {
        this.stage = 'done';
        this.stageT = 0;
        s.refreshBoard();
      }
    } else if (this.stage === 'done') {
      const lead = this.myPlace() === 0 && Number.isFinite(this.mark ?? NaN);
      if (lead) celebrate(me, this.stageT + 1.2, true);
      if (this.stageT > 1.4 && (!s.online || s.peerMark('bob') !== undefined || this.stageT > 25)) s.finishEvent();
    }
    if (me.root.parent === this.mySled || this.stage === 'push') placeSled(this.mySled, tr, b.s, b.u);
    this.speedChip.setText(t('kmh', { v: num(b.v * 3.6, 0) }));
    if (this.stage === 'push' || this.stage === 'ride') s.eventHud(secs(this.raceT));
    // ice spray off the runners at speed, more on the walls
    if (this.stage === 'ride' && b.v > 12 && Math.random() < 0.3 + Math.abs(b.u) * 0.4) {
      s.emit(chutePoint(tr, b.s - 1.2, b.u, 0.05), 1 + (Math.abs(b.u) > 0.8 ? 2 : 0), [0xffffff, 0xd8efff], { speed: 1 + b.v * 0.04, up: 0.6, life: 0.35, size: 0.07 });
    }
    if (!s.online) this.soloGhost();
    this.camera(dt);
  }

  private board(late: boolean): void {
    const s = this.s, me = s.player.athlete;
    this.stage = 'ride';
    this.stageT = 0;
    if (late) {
      this.sled.v *= 0.92;
      s.popAt(chutePoint(this.track, this.sled.s, 0, 2.4), t('late'), '#ff9a7a', 26);
      s.sfx('missbeat', { volume: 0.4 });
    } else {
      this.sled.v += 0.3;
      s.popAt(chutePoint(this.track, this.sled.s, 0, 2.4), t('board'), '#7dff9a', 30);
      s.sfx('jump', { volume: 0.5 });
    }
    this.seat(me, this.mySled);
    s.cheer(0.5, false);
    this.meter.root.setVisible(false);
    s.pad.reset();
  }

  private wallHit(side: 'left' | 'right'): void {
    const s = this.s, b = this.sled, tr = this.track;
    s.shake(0.006 + Math.min(0.006, b.v * 0.0002), 180);
    s.sfx('wall', { volume: 0.55 });
    const at = chutePoint(tr, b.s, side === 'left' ? 1 : -1, 0.3);
    // sparks off the steel and a burst of ice from the wall
    s.emit(at, 10, [0xffd23f, 0xffa24a, 0xffffff], { speed: 4.5, up: 1.2, life: 0.35, size: 0.06 });
    s.emit(at, 14, [0xffffff, 0xcfe9ff, 0x9fd0ff], { speed: 3.2, up: 1.6, life: 0.6, size: 0.12 });
    if (this.hitT <= 0) {
      this.hitT = 1.2;
      s.popAt(chutePoint(tr, b.s + 3, 0, 1.8), t('wall'), '#ff9a7a', 28);
    }
  }

  /** The ghost's time at s (solo: the recorded run; online: the opponent's when they passed it). */
  private ghostTimeAt(sAt: number): number | null {
    if (this.s.online) {
      const i = this.splits.indexOf(sAt);
      return this.ghostTimes[i] ?? null;
    }
    const tr = this.trace;
    if (!tr) return null;
    const k = tr.s.findIndex((v) => v >= sAt);
    if (k < 0) return null;
    return (k * tr.dt * this.ghostTime()) / tr.time;
  }

  /** The first rival's time on this run (solo ghost). */
  private ghostTime(): number {
    return splitRuns('bob', this.rival[1], 1)[this.run];
  }

  private showSplit(sAt: number): void {
    const s = this.s;
    this.split++;
    const g = this.ghostTimeAt(sAt);
    const d = g === null ? null : this.raceT - g;
    const txt = `${t('split')} ${num(this.raceT, 2)}${d === null ? '' : `  (${d < 0 ? '−' : '+'}${num(Math.abs(d), 2)})`}`;
    s.call(txt, d === null ? '#ffffff' : d < 0 ? '#7dff9a' : '#ff9a7a', { y: cy(200), size: 32, hold: 1200 });
    s.sfx('tick', { volume: 0.5 });
  }

  private finished(time: number): void {
    const s = this.s;
    this.times[this.run] = time;
    this.stage = 'brake';
    this.stageT = 0;
    const total = this.times.length === 2 ? roundMark('bob', this.times[0] + this.times[1]) : NaN;
    if (this.run === 1) this.mark = total;
    else s.sendRunMark(time);
    s.eventHud(secs(time));
    s.slowMo(0.4, 800);
    const first = this.myPlace() === 0;
    s.cheer(first ? 1 : 0.7);
    s.call(t('finish'), '#ffd23f', { size: 64, hold: 900 });
    s.popAt(chutePoint(this.track, this.sled.s, 0, 2.8), Number.isNaN(time) ? t('dnf') : secs(time), '#ffffff', 34);
    if (this.run === 1 && Number.isFinite(total)) {
      s.time.delayedCall(1100, () => this.s.call(`${t('total')} ${secs(total)}`, '#ffd23f', { y: cy(330), size: 40, hold: 1700 }));
    } else if (this.run === 0 && Number.isFinite(time)) {
      s.time.delayedCall(1100, () => this.s.call(`${t('runN', { n: 1 })} · ${ordinal(this.myPlace() + 1)}`, '#ffffff', { y: cy(330), size: 34, hold: 1500 }));
    }
    s.sfx('finish', { volume: 0.6 });
    s.flash(0xffffff, 0.2);
    s.refreshBoard();
  }

  /** The place now: run 1 against everyone's first runs, run 2 against the totals. */
  private myPlace(): number {
    const s = this.s;
    const mine = this.run === 0 ? this.times[0] : this.mark ?? Infinity;
    const m = Number.isFinite(mine) ? mine : Infinity;
    const others = (s.online ? [1, 2, 3] : [1, 2, 3]).map((i) => {
      const ent = s.entrants[i];
      if (!ent) return NaN;
      if (ent.peer) return this.run === 0 ? s.peerRunMark('bob') ?? NaN : s.peerMark('bob') ?? NaN;
      return this.run === 0 ? splitRuns('bob', this.rival[i], i)[0] : this.rival[i];
    });
    return others.filter((o) => !Number.isNaN(o) && o < m).length;
  }

  /** A good bot run on this run's chute recorded at 10 Hz, scaled later to the rival's time. */
  private recordRun(): Trace {
    const tn = BOB_TUNE.normal, b: Sled = { s: 0, v: 0, u: 0, uv: 0 }, tr = this.track;
    const dt = 1 / 60, out: Trace = { dt: 0.1, s: [], u: [], time: 0 };
    let tt = 0, next = 0, seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    while (b.s < tr.len && tt < 80) {
      if (tt >= next) { out.s.push(b.s); out.u.push(b.u); next += out.dt; }
      if (b.s < PUSH_ZONE - 6) {
        b.v += (Math.max(0, tn.pushTop - b.v) * 1.7 + G * Math.sin(tr.at(b.s).slope) - 0.3) * dt;
        b.s += b.v * dt;
      } else {
        const line = tr.line(b.s + b.v * 0.25);
        const steer = Phaser.Math.Clamp((line - b.u) * 2.2 - b.uv * 0.6, -1, 1);
        bobStep(b, tr, tn, steer, dt, (rand() - 0.5) * 2.5);
      }
      tt += dt;
    }
    out.s.push(b.s);
    out.u.push(b.u);
    out.time = tt;
    return out;
  }

  /** Solo: the first rival's ghost sled, its run stretched to their time on this run. */
  private soloGhost(): void {
    const tr = this.trace;
    if (!tr || this.stage === 'wait' || this.stage === 'between' || this.stage === 'done') {
      if (this.stage === 'between') { this.ghostSled.visible = false; if (this.ghost) this.ghost.root.visible = false; }
      return;
    }
    this.ghostSled.visible = true;
    this.ghost!.root.visible = true;
    const gt = this.ghostTime();
    const tt = (this.raceT * tr.time) / gt;
    const f = tt / tr.dt, i = Math.min(tr.s.length - 1, Math.floor(f)), k = Math.min(1, f - i);
    const j = Math.min(tr.s.length - 1, i + 1);
    let gs = tr.s[i] + (tr.s[j] - tr.s[i]) * k;
    let gu = tr.u[i] + (tr.u[j] - tr.u[i]) * k;
    if (tt >= tr.time) {
      // past the line: the ghost brakes into the run-out too
      const d = this.raceT - gt, v0 = 30, stop = this.track.stopAt - 6 - this.track.len;
      const dec = (v0 * v0) / (2 * stop);
      const dd = Math.min(d, v0 / dec);
      gs = this.track.len + v0 * dd - 0.5 * dec * dd * dd;
      gu *= Math.max(0, 1 - d);
    }
    this.drawGhost(gs, gu, gs >= PUSH_ZONE - 6);
  }

  private drawGhost(gs: number, gu: number, inSled: boolean): void {
    const a = this.ghost!, tr = this.track;
    placeSled(this.ghostSled, tr, gs, gu);
    if (inSled) {
      if (a.root.parent !== this.ghostSled) this.seat(a, this.ghostSled);
    } else {
      if (a.root.parent !== this.venue.group) this.venue.group.add(a.root);
      a.run(6);
      a.setPose('push');
      a.pitch = 0.55;
      // on foot the ghost runs a sled's width to the right, so it never hides the player's push
      placeSled(this.ghostSled, tr, gs, gu - GHOST_STEP);
      this.standBehind(a, gs, -GHOST_STEP);
    }
    // a ghost sled just behind ours would sit between the camera and it: hidden there
    if (this.stage === 'ride' && gs < this.sled.s - 2) {
      this.ghostSled.visible = false;
      a.root.visible = false;
    }
  }

  private camera(dt: number): void {
    const s = this.s, b = this.sled, back = L().land ? 1 : 1.3, tr = this.track;
    if (this.stage === 'wait' || this.stage === 'between') return;
    if (this.stage === 'push') {
      // beside the run, a little ahead, framing the athlete and the sled together (the narrow
      // portrait view stands further off)
      const land = L().land, mid = b.s + 1.2;
      const at = chutePoint(tr, mid, 0, land ? 2.3 : 2.7), edge = chutePoint(tr, mid, 1, 0).sub(chutePoint(tr, mid, 0, 0));
      edge.y = 0;
      at.addScaledVector(edge.normalize(), land ? 6.2 : 7.6);
      s.camTo(at, chutePoint(tr, b.s - 0.5, 0, 0.8), 4);
      s.fov(52);
      return;
    }
    if (this.stage === 'out' || this.stage === 'done') {
      // the sled at rest from the side and in front: the athlete out on the ice beside it
      const at = chutePoint(tr, b.s + 5.5, -0.2, 2.2), l = chutePoint(tr, b.s + 0.2, 0.4, 0.9);
      const side = chutePoint(tr, b.s + 5.5, -1, 0).sub(chutePoint(tr, b.s + 5.5, 0, 0));
      side.y = 0;
      at.addScaledVector(side.normalize(), 1.5 * back);
      s.camTo(at, l, 2.2);
      s.fov(50);
      return;
    }
    // riding: low behind the sled, the curves ahead; the field widens with speed
    const sb = Math.max(0, b.s - 7 * back);
    const p = chutePoint(tr, sb, b.u * 0.4 + tr.line(sb) * 0.2, 2.2 + (back - 1) * 2);
    const ahead = Math.min(tr.total - 1, b.s + 10);
    const l = chutePoint(tr, ahead, tr.line(ahead) * 0.5, 0.6);
    s.camTo(p, l, this.stage === 'ride' ? 6 : 2.5);
    s.fov(50 + Math.min(14, Math.max(0, b.v - 12) * 0.6));
    void dt;
  }

  netState(): number[] {
    return [Math.round(this.sled.s * 100) / 100, Math.round(this.sled.u * 100) / 100, Math.round(this.sled.v * 10) / 10, STAGES.indexOf(this.stage), this.run];
  }

  showPeer(p: number[] | null): void {
    const s = this.s;
    if (!s.online) return;
    const run = p ? Math.round(p[4] ?? 0) : -1;
    const stage = p ? STAGES[Math.round(p[3])] ?? 'wait' : 'wait';
    // the ghost only on the same run, and not while either side is between runs
    if (!p || run !== this.run || stage === 'between' || this.stage === 'between' || this.stage === 'wait') {
      if (this.ghostSled) this.ghostSled.visible = false;
      if (this.ghost) this.ghost.root.visible = false;
      return;
    }
    if (this.ghostRun !== run) { this.ghostRun = run; this.ghostTimes = []; }
    const [ps, pu] = p;
    this.splits.forEach((sp, i) => { if (this.ghostTimes[i] === undefined && ps >= sp) this.ghostTimes[i] = this.raceT; });
    this.ghostSled.visible = true;
    this.ghost!.root.visible = stage !== 'out' && stage !== 'done';
    this.drawGhost(ps, pu, stage !== 'push');
  }

  /** Autopilot: an even push, in at 34 m, then the glowing line. */
  bot(): void {
    const s = this.s, pad = s.pad, b = this.sled;
    if (this.stage === 'push') {
      const per = 1 / this.tune.useful;
      if (this.raceT - this.cad.last >= per - 0.004) pad.botPress(this.lastSide === 'L' ? 'R' : 'L');
      if (b.s > 34) pad.botPress('B');
    } else if (this.stage === 'ride') {
      const line = this.track.line(b.s + b.v * 0.25);
      const steer = (line - b.u) * 2.2 - b.uv * 0.6;
      pad.botHold('L', steer > 0.25);
      pad.botHold('R', steer < -0.25);
    } else {
      pad.botHold('L', false);
      pad.botHold('R', false);
    }
  }

  cleanup(): void {
    const s = this.s;
    for (const e of s.entrants) {
      const a = e.athlete;
      if (a.root.parent === this.mySled || a.root.parent === this.ghostSled) this.venue.group.add(a.root);
      a.setGhost(false);
      a.pitch = 0;
      a.lift = 0;
    }
    disposeSled(this.mySled);
    disposeSled(this.ghostSled);
    s.eventHud('');
  }
}
