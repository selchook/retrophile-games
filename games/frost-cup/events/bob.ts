// Bobsleigh (a one-person sled): the push start, then the ride down the chute. Push with LEFT and
// RIGHT in turn (an even rhythm at the useful rate is the fastest), jump in with JUMP before the
// end of the push zone, then steer: the glowing line is the fast line through every banked curve,
// riding off it drags and riding into a wall knocks speed off. Splits against the ghost (solo:
// the first rival's run; online: the opponent) along the way.
import Phaser from 'phaser';
import { t, hudChip, type HudChip } from '@core';
import { THREE } from '@core/three';
import { SportEvent, Countdown, Cadence, effort } from './base';
import { Meter } from '../panels';
import {
  BOB_TUNE, CHUTE_LEN, CHUTE_TOTAL, PUSH_ZONE, CHUTE_HALF, G, chuteAt, bobStep, bobLine, type Sled,
} from '../physics';
import { chutePoint } from '../venue';
import { roundMark, type EventId } from '../scoring';
import { secs, num } from '../strings';
import type { PadButton } from '../pad';
import { L, ly, cy } from '../layout';
import { celebrate, type Athlete } from '../athlete';
import { lambert, mesh } from '../look';
import type { Shot } from '../portraits';

const SPLITS = [150, 300, 450];
/** The ghost's offset across the chute while it pushes on foot (u, −1..1). */
const GHOST_STEP = 0.6;
/** Seconds of push start before the athlete jumps in anyway (late). */
const PUSH_LIMIT = 20;
type Stage = 'wait' | 'push' | 'ride' | 'brake' | 'done';
const STAGES: Stage[] = ['wait', 'push', 'ride', 'brake', 'done'];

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
  // the open cockpit: a dark slot on top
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

/** Places a sled on the ice at s, u: along the heading, tilted with the slope and the wall. */
function placeSled(g: THREE.Group, s: number, u: number): void {
  const c = chuteAt(s);
  g.position.copy(chutePoint(s, u, 0.02));
  g.rotation.set(Math.atan((1.24 * u) / CHUTE_HALF) * 0.9, -c.a, -c.slope);
}

/** A recorded run (time → s, u), for the solo ghost. */
interface Trace { dt: number; s: number[]; u: number[]; time: number }

export class Bob extends SportEvent {
  readonly id: EventId = 'bob';
  private stage: Stage = 'wait';
  private count!: Countdown;
  private sled: Sled = { s: 0, v: 0, u: 0, uv: 0 };
  private raceT = 0;
  private stageT = 0;
  private cad = new Cadence();
  private lastSide: 'L' | 'R' | null = null;
  private mark: number | undefined = undefined;
  private hits = 0;
  private hitT = 0;
  private split = 0;
  private mySled!: THREE.Group;
  private ghostSled!: THREE.Group;
  private ghost: Athlete | null = null;
  private trace: Trace | null = null;
  private ghostS = 0;
  private ghostTimes: number[] = [];
  private meter!: Meter;
  private speedChip!: HudChip;
  private rival: number[] = [];
  private late = false;

  private get tune() {
    return this.easy ? BOB_TUNE.easy : BOB_TUNE.normal;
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
    const s = this.s, v = s.venues.chute.group;
    s.useVenue(v);
    this.mySled = makeSled(s.player.color);
    this.ghostSled = makeSled(s.entrants[1].color);
    setSledGhost(this.ghostSled, true);
    v.add(this.mySled, this.ghostSled);
    placeSled(this.mySled, 0, 0);
    placeSled(this.ghostSled, 0, 0);
    this.ghostSled.visible = false;
    s.entrants.forEach((e, i) => {
      e.athlete.root.visible = i === 0;
      e.athlete.showMarks(false);
    });
    this.ghost = s.entrants[1].athlete;
    this.ghost.setGhost(true);
    this.ghost.root.visible = false;
    this.standBehind(s.player.athlete, this.mySled, 0);
    s.player.athlete.setPose('push', 'idle');
    s.player.athlete.pitch = 0.4;
    const [c, l] = this.startShot(0);
    s.cut(c, l);
    s.fov(52, true);
  }

  /**
   * The start from in front and to the side: the athlete at the sled with the start house behind
   * them (from behind the sled the house filled half the frame); `drift` eases the camera round.
   */
  private startShot(drift: number): [THREE.Vector3, THREE.Vector3] {
    const p = chutePoint(0, 0), back = L().land ? 1 : 1.35;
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
  private standBehind(a: Athlete, sled: THREE.Group, s: number): void {
    const c = chuteAt(Math.max(0, s - 1.75));
    a.root.position.copy(chutePoint(Math.max(0, s - 1.75), 0, 0));
    a.face(c.a);
    void sled;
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
    const s = this.s;
    this.rival = this.rivalMarks();
    this.count = new Countdown(s);
    this.count.begin();
    this.meter = new Meter(s, L().cx - (L().land ? 230 : 0), L().land ? L().meterY : L().meterY - 70, L().land ? 300 : L().meterW, t('push'));
    this.speedChip = hudChip(s, L().land ? L().cx + 190 : L().cx, L().meterY, { align: 'center', label: t('speed'), text: t('kmh', { v: '0' }), minWidth: 150 });
    s.ui.add([this.meter.root, this.speedChip]);
    s.showBoard(t('toBeat'), [1, 2, 3]);
    if (!s.online) this.trace = this.recordRun(this.rival[1]);
    s.eventHud(secs(0));
  }

  myMark(): number | undefined {
    return this.mark;
  }

  update(dt: number, rdt: number): void {
    const s = this.s, tn = this.tune, me = s.player.athlete, b = this.sled;
    this.stageT += dt;
    this.hitT -= dt;
    if (this.stage === 'wait') {
      if (this.count.update(rdt)) { this.stage = 'push'; this.stageT = 0; this.raceT = 0; s.pad.reset(); this.ghostSled.visible = true; this.ghost!.root.visible = true; }
      return;
    }
    this.raceT += dt;
    if (this.stage === 'push') {
      for (const side of ['L', 'R'] as const) {
        while (s.pad.pressed(side)) {
          if (this.lastSide === side) { this.cad.tap(this.raceT - 0.15); continue; }
          this.cad.tap(this.raceT);
          this.lastSide = side;
          s.sfx('step', { volume: 0.3 });
        }
      }
      const eff = effort(this.cad.rate(this.raceT), tn.useful, this.cad.evenness());
      const target = tn.pushTop * eff;
      const slope = chuteAt(b.s).slope;
      b.v += (Math.max(0, target - b.v) * 1.7 + G * Math.sin(slope) - 0.3 - (eff < 0.1 ? 0.6 : 0)) * dt;
      b.v = Math.max(0, b.v);
      b.s += b.v * dt;
      this.meter.set(eff);
      me.run(Math.max(2.7, b.v));
      me.setPose('push');
      me.pitch = 0.55;
      this.standBehind(me, this.mySled, b.s);
      const board = s.pad.pressed('B');
      if (board && b.s > 6) this.board(false);
      // the end of the push zone, or a sled never pushed off (it would stand at the start for ever)
      else if (b.s >= PUSH_ZONE || this.raceT > PUSH_LIMIT) this.board(true);
    } else if (this.stage === 'ride' || this.stage === 'brake') {
      let steer = 0;
      if (s.pad.isDown('L')) steer += 1;
      if (s.pad.isDown('R')) steer -= 1;
      while (s.pad.pressed('B')) { /* already in */ }
      const prevS = b.s;
      const steps = Math.ceil(dt / (1 / 60));
      let hit: 'left' | 'right' | null = null;
      for (let k = 0; k < steps; k++) hit = bobStep(b, tn, this.stage === 'brake' ? 0 : steer, dt / steps, (s.rand() - 0.5) * 2.5) ?? hit;
      if (this.stage === 'brake') b.v = Math.max(0, b.v - 6 * dt);
      if (hit && this.stage === 'ride') this.wallHit(hit);
      // splits against the ghost
      if (this.split < SPLITS.length && b.s >= SPLITS[this.split]) this.showSplit(SPLITS[this.split]);
      if (this.stage === 'ride' && b.s >= CHUTE_LEN) {
        const over = (b.s - CHUTE_LEN) / Math.max(0.1, b.v);
        this.mark = roundMark('bob', this.raceT - over);
        this.finished();
      } else if (this.stage === 'ride' && this.raceT > 90) {
        this.mark = NaN;
        this.stage = 'brake';
      }
      if (b.s >= CHUTE_TOTAL - 2 || (this.stage === 'brake' && b.v < 0.3)) { b.v = 0; b.s = Math.min(b.s, CHUTE_TOTAL - 2); }
      void prevS;
      this.meter.set(Math.min(1, b.v / 32));
      if (this.stage === 'brake' && b.v < 0.5 && this.stageT > 1.2) this.toDone();
    } else if (this.stage === 'done') {
      if (this.stageT > 1 && me.root.parent === this.mySled) {
        // out of the sled to cheer
        s.venues.chute.group.add(me.root);
        me.root.position.copy(chutePoint(b.s, 1.1, 0.1));
        me.face(chuteAt(b.s).a + Math.PI / 2);
        me.pitch = 0;
      }
      if (me.root.parent !== this.mySled) {
        if (this.myPlace() === 0 && !Number.isNaN(this.mark!)) celebrate(me, this.stageT, false);
        else me.play('idle', { fade: 0.3 });
      }
      if (this.stageT > 2.4 && (!s.online || s.peerMark('bob') !== undefined || this.stageT > 25)) s.finishEvent();
    }
    placeSled(this.mySled, b.s, b.u);
    this.speedChip.setText(t('kmh', { v: num(b.v * 3.6, 0) }));
    if (this.stage === 'push' || this.stage === 'ride') s.eventHud(secs(this.raceT));
    // ice spray off the runners at speed
    if ((this.stage === 'ride' || this.stage === 'brake') && b.v > 12 && Math.random() < 0.35) {
      s.emit(chutePoint(b.s - 1.2, b.u, 0.05), 1, [0xffffff, 0xd8efff], { speed: 1, up: 0.6, life: 0.35, size: 0.07 });
    }
    if (!s.online) this.soloGhost();
    this.camera();
  }

  private board(late: boolean): void {
    const s = this.s, me = s.player.athlete;
    this.stage = 'ride';
    this.stageT = 0;
    this.late = late;
    if (late) {
      this.sled.v *= 0.92;
      s.popAt(chutePoint(this.sled.s, 0, 2.4), t('late'), '#ff9a7a', 26);
      s.sfx('missbeat', { volume: 0.4 });
    } else {
      this.sled.v += 0.3;
      s.popAt(chutePoint(this.sled.s, 0, 2.4), t('board'), '#7dff9a', 30);
      s.sfx('jump', { volume: 0.5 });
    }
    this.seat(me, this.mySled);
    s.cheer(0.5, false);
    this.meter.root.setVisible(false);
    s.pad.reset();
  }

  private wallHit(side: 'left' | 'right'): void {
    const s = this.s, b = this.sled;
    this.hits++;
    s.shake(0.006 + Math.min(0.006, b.v * 0.0002), 180);
    s.sfx('wall', { volume: 0.55 });
    s.emit(chutePoint(b.s, side === 'left' ? 1 : -1, 0.3), 14, [0xffffff, 0xcfe9ff, 0x9fd0ff], { speed: 3.2, up: 1.6, life: 0.6, size: 0.12 });
    if (this.hitT <= 0) {
      this.hitT = 1.2;
      s.popAt(chutePoint(b.s + 3, 0, 1.8), t('wall'), '#ff9a7a', 28);
    }
  }

  /** The ghost's time at s (solo: the recorded run; online: the opponent's when they passed it). */
  private ghostTimeAt(sAt: number): number | null {
    if (this.s.online) {
      const i = SPLITS.indexOf(sAt);
      return this.ghostTimes[i] ?? null;
    }
    const tr = this.trace;
    if (!tr) return null;
    const k = tr.s.findIndex((v) => v >= sAt);
    if (k < 0) return null;
    return (k * tr.dt * this.rival[1]) / tr.time;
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

  private finished(): void {
    const s = this.s;
    this.stage = 'brake';
    this.stageT = 0;
    s.eventHud(secs(this.mark!));
    s.slowMo(0.35, 900);
    const first = this.myPlace() === 0;
    s.cheer(first ? 1 : 0.7);
    s.call(t('finish'), '#ffd23f', { size: 64, hold: 900 });
    s.popAt(chutePoint(this.sled.s, 0, 2.8), secs(this.mark!), '#ffffff', 34);
    s.sfx('finish', { volume: 0.6 });
    s.flash(0xffffff, 0.2);
  }

  private toDone(): void {
    this.stage = 'done';
    this.stageT = 0;
  }

  private myPlace(): number {
    const m = this.mark ?? Infinity;
    const others = this.s.online ? [this.s.peerMark('bob') ?? NaN, this.rival[2], this.rival[3]] : this.rival.slice(1);
    return others.filter((o) => !Number.isNaN(o) && o < m).length;
  }

  /** A good bot run recorded at 10 Hz, scaled later to the rival's time. */
  private recordRun(_mark: number): Trace {
    const tn = BOB_TUNE.normal, b: Sled = { s: 0, v: 0, u: 0, uv: 0 };
    const dt = 1 / 60, out: Trace = { dt: 0.1, s: [], u: [], time: 0 };
    let tt = 0, next = 0, seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    while (b.s < CHUTE_LEN && tt < 80) {
      if (tt >= next) { out.s.push(b.s); out.u.push(b.u); next += out.dt; }
      if (b.s < PUSH_ZONE - 6) {
        b.v += (Math.max(0, tn.pushTop - b.v) * 1.7 + G * Math.sin(chuteAt(b.s).slope) - 0.3) * dt;
        b.s += b.v * dt;
      } else {
        const line = bobLine(b.s + b.v * 0.25);
        const steer = Phaser.Math.Clamp((line - b.u) * 2.2 - b.uv * 0.6, -1, 1);
        bobStep(b, tn, steer, dt, (rand() - 0.5) * 2.5);
      }
      tt += dt;
    }
    out.s.push(b.s);
    out.u.push(b.u);
    out.time = tt;
    return out;
  }

  /** Solo: the first rival's ghost sled, its run stretched to their time. */
  private soloGhost(): void {
    const tr = this.trace;
    if (!tr || this.stage === 'wait') return;
    const tt = (this.raceT * tr.time) / this.rival[1];
    const f = tt / tr.dt, i = Math.min(tr.s.length - 1, Math.floor(f)), k = Math.min(1, f - i);
    const j = Math.min(tr.s.length - 1, i + 1);
    let gs = tr.s[i] + (tr.s[j] - tr.s[i]) * k;
    const gu = tr.u[i] + (tr.u[j] - tr.u[i]) * k;
    if (tt >= tr.time) gs = Math.min(CHUTE_TOTAL - 4, CHUTE_LEN + (this.raceT - this.rival[1]) * 8);
    this.ghostS = gs;
    this.drawGhost(gs, gu, gs >= PUSH_ZONE - 6);
  }

  private drawGhost(gs: number, gu: number, inSled: boolean): void {
    const a = this.ghost!;
    placeSled(this.ghostSled, gs, gu);
    if (inSled) {
      if (a.root.parent !== this.ghostSled) this.seat(a, this.ghostSled);
    } else {
      if (a.root.parent !== this.s.venues.chute.group) this.s.venues.chute.group.add(a.root);
      a.run(6);
      a.setPose('push');
      a.pitch = 0.55;
      this.standBehind(a, this.ghostSled, gs);
      // on foot the ghost runs a sled's width to the right, so it never hides the player's push
      placeSled(this.ghostSled, gs, gu - GHOST_STEP);
      a.root.position.copy(chutePoint(Math.max(0, gs - 1.75), -GHOST_STEP, 0));
    }
  }

  private camera(): void {
    const s = this.s, b = this.sled, back = L().land ? 1 : 1.3;
    if (this.stage === 'wait') return;
    if (this.stage === 'push') {
      // beside the run, level with the athlete (the chute has no ice behind the start, so a camera
      // behind the sled sat right on top of it there)
      const at = chutePoint(b.s + 0.5, 0, 2.1), edge = chutePoint(b.s + 0.5, 1, 0).sub(chutePoint(b.s + 0.5, 0, 0));
      edge.y = 0;
      at.addScaledVector(edge.normalize(), 4.8 * back);
      s.camTo(at, chutePoint(b.s + 2.5, 0, 0.7), 4);
      return;
    }
    const sb = Math.max(0, b.s - 7.5 * back);
    const p = chutePoint(sb, b.u * 0.4 + bobLine(sb) * 0.2, 2.5 + (back - 1) * 2);
    const ahead = Math.min(CHUTE_TOTAL - 1, b.s + 10);
    const l = chutePoint(ahead, bobLine(ahead) * 0.5, 0.6);
    s.camTo(p, l, this.stage === 'ride' ? 6 : 2);
  }

  netState(): number[] {
    return [Math.round(this.sled.s * 100) / 100, Math.round(this.sled.u * 100) / 100, Math.round(this.sled.v * 10) / 10, STAGES.indexOf(this.stage)];
  }

  showPeer(p: number[] | null): void {
    const s = this.s;
    if (!s.online || !p) return;
    const [ps, pu, , st] = p;
    const stage = STAGES[Math.round(st)] ?? 'wait';
    // the opponent's split times, taken as they pass each split on their own clock
    SPLITS.forEach((sp, i) => { if (this.ghostTimes[i] === undefined && ps >= sp && this.stage !== 'wait') this.ghostTimes[i] = this.raceT; });
    this.ghostSled.visible = true;
    this.ghost!.root.visible = true;
    this.drawGhost(ps, pu, stage !== 'wait' && stage !== 'push');
  }

  /** Autopilot: an even push, in at 34 m, then the glowing line. */
  bot(): void {
    const s = this.s, pad = s.pad, b = this.sled;
    if (this.stage === 'push') {
      const per = 1 / this.tune.useful;
      if (this.raceT - this.cad.last >= per - 0.004) pad.botPress(this.lastSide === 'L' ? 'R' : 'L');
      if (b.s > 34) pad.botPress('B');
    } else if (this.stage === 'ride') {
      const line = bobLine(b.s + b.v * 0.25);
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
      if (a.root.parent === this.mySled || a.root.parent === this.ghostSled) s.venues.chute.group.add(a.root);
      a.setGhost(false);
      a.pitch = 0;
    }
    disposeSled(this.mySled);
    disposeSled(this.ghostSled);
    s.eventHud('');
  }
}
