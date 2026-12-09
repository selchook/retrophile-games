// Giant slalom: down the slope through 18 gates, red and blue in turn. LEFT / RIGHT carve the turns
// (a hard carve scrubs speed), the tuck makes the skier faster but stiffer in the turns. Every gate
// missed adds seconds; riding into the side nets costs speed. A ghost skis the same course (solo:
// the first rival's run; online: the opponent).
import Phaser from 'phaser';
import { t, hudChip, type HudChip } from '@core';
import { THREE } from '@core/three';
import { SportEvent, Countdown } from './base';
import { SLALOM_TUNE, SLALOM_LEN, GATES, GATE_HALF, GATE_Z, gateX, skiStep, type Skier } from '../physics';
import { slopeY } from '../venue';
import { roundMark, type EventId } from '../scoring';
import { secs, num } from '../strings';
import type { PadButton } from '../pad';
import { L } from '../layout';
import { celebrate, type Athlete } from '../athlete';
import type { Shot } from '../portraits';

type Stage = 'wait' | 'run' | 'after';
const STAGES: Stage[] = ['wait', 'run', 'after'];

interface Trace { dt: number; x: number[]; z: number[]; h: number[]; time: number }

/** The bot's steering towards the next gate (shared by the autopilot and the solo ghost). */
function botSteer(k: Skier, gate: number): { steer: number; tuck: boolean } {
  const tx = gate < GATES ? gateX(gate) : SLALOM_LEN, tz = gate < GATES ? GATE_Z[gate] : 0;
  const want = Math.atan2(tz - k.z, Math.max(4, tx - k.x));
  const steer = Phaser.Math.Clamp((want - k.h) * 3, -1, 1);
  return { steer, tuck: Math.abs(want - k.h) < 0.12 };
}

export class Slalom extends SportEvent {
  readonly id: EventId = 'slalom';
  private stage: Stage = 'wait';
  private count!: Countdown;
  private k: Skier = { x: 0, z: 0, h: 0, hv: 0, v: 0 };
  private raceT = 0;
  private stageT = 0;
  private gate = 0;
  private missed = 0;
  private mark: number | undefined = undefined;
  private tuck = false;
  private netT = 0;
  private trace: Trace | null = null;
  private ghost: Athlete | null = null;
  private gateChip!: HudChip;
  private speedChip!: HudChip;
  private rival: number[] = [];

  private get tune() {
    return this.easy ? SLALOM_TUNE.easy : SLALOM_TUNE.normal;
  }

  buttons(): PadButton[] {
    return [
      { id: 'L', icon: 'left', x: L().padL, y: L().padY, keys: ['ArrowLeft', 'KeyA'] },
      { id: 'R', icon: 'right', x: L().padL2, y: L().padY, keys: ['ArrowRight', 'KeyD'] },
      { id: 'A', icon: 'drop', x: L().padR, y: L().padY, keys: ['Space', 'ArrowDown', 'KeyS'] },
    ];
  }

  picture(): Shot {
    return { clip: 'static', at: 0, yaw: 0.6, pose: 'tuck', pitch: 0.8, roll: 0.25, skis: true };
  }

  private at(x: number, z: number, lift = 0): THREE.Vector3 {
    return new THREE.Vector3(x, slopeY(x) + lift, z);
  }

  setup(): void {
    const s = this.s;
    s.useVenue(s.venues.slope.group);
    s.entrants.forEach((e, i) => {
      const a = e.athlete;
      a.root.visible = i === 0;
      a.wearSkis(true, e.color);
      a.skiV(0, 0);
    });
    this.ghost = s.entrants[1].athlete;
    this.ghost.setGhost(true);
    this.ghost.showMarks(false);
    const me = s.player.athlete;
    me.root.position.copy(this.at(0, 0));
    me.face(0);
    me.setPose('none', 'idle');
    me.pitch = 0.2;
    s.cut(new THREE.Vector3(-6.5, slopeY(-6.5) + 3, 4.5), this.at(8, 0, 0.6));
    s.fov(52, true);
  }

  idle(): void {
    this.s.camTo(new THREE.Vector3(-6.2, slopeY(-6.2) + 2.8, 5), this.at(8, 0, 0.6), 0.4);
  }

  begin(): void {
    const s = this.s;
    this.rival = this.rivalMarks();
    this.count = new Countdown(s);
    this.count.begin();
    this.gateChip = hudChip(s, L().land ? L().cx - 120 : L().cx - 130, L().meterY, { align: 'center', text: t('gate', { n: 0, m: GATES }), minWidth: 170 });
    this.speedChip = hudChip(s, L().land ? L().cx + 120 : L().cx + 130, L().meterY, { align: 'center', label: t('speed'), text: t('kmh', { v: '0' }), minWidth: 150 });
    s.ui.add([this.gateChip, this.speedChip]);
    s.showBoard(t('toBeat'), [1, 2, 3]);
    if (!s.online) this.trace = this.recordRun();
    s.eventHud(secs(0));
  }

  myMark(): number | undefined {
    return this.mark;
  }

  update(dt: number, rdt: number): void {
    const s = this.s, k = this.k, me = s.player.athlete;
    this.stageT += dt;
    this.netT -= dt;
    if (this.stage === 'wait') {
      if (this.count.update(rdt)) {
        this.stage = 'run';
        this.stageT = 0;
        this.raceT = 0;
        k.v = 3;
        s.pad.reset();
        s.sfx('swish', { volume: 0.5 });
        if (this.ghost) this.ghost.root.visible = true;
      }
      if (this.ghost) this.placeGhost(0, 0, 0, false);
      return;
    }
    this.raceT += dt;
    if (this.stage === 'run') {
      let steer = 0;
      if (s.pad.isDown('L')) steer -= 1;
      if (s.pad.isDown('R')) steer += 1;
      while (s.pad.pressed('A')) { /* the tuck is held */ }
      this.tuck = s.pad.isDown('A');
      const steps = Math.ceil(dt / (1 / 60));
      for (let n = 0; n < steps; n++) {
        if (skiStep(k, this.tune, steer, this.tuck, dt / steps)) this.netHit();
        // the gates
        while (this.gate < GATES && k.x >= gateX(this.gate)) this.passGate(this.gate++);
      }
      if (k.x >= SLALOM_LEN) {
        const over = (k.x - SLALOM_LEN) / Math.max(0.1, k.v);
        this.mark = roundMark('slalom', this.raceT - over + this.missed * this.tune.penalty);
        this.finished();
      } else if (this.raceT > 100) {
        this.mark = NaN;
        this.stage = 'after';
        this.stageT = 0;
      }
      // the pose: the tuck or standing, leaning into the turn
      me.setPose(this.tuck ? 'tuck' : 'none', this.tuck ? 'static' : 'idle', 0.12);
      me.pitch = this.tuck ? 0.85 : 0.3;
      me.roll += (Phaser.Math.Clamp(-k.hv * 0.45, -0.6, 0.6) - me.roll) * Math.min(1, dt * 8);
      me.skiV(0, 0);
      if (Math.abs(k.hv) > 0.6 && k.v > 8 && Math.random() < 0.6) {
        s.emit(this.at(k.x, k.z, 0.05), 2, [0xffffff, 0xe3f3ff], { speed: 2.2, up: 1.1, life: 0.45, size: 0.1 });
      }
      s.eventHud(secs(this.raceT + this.missed * this.tune.penalty));
    } else {
      // through the finish: a hockey stop on the flat
      k.v = Math.max(0, k.v - 9 * dt);
      k.x += Math.cos(k.h) * k.v * dt;
      k.z += Math.sin(k.h) * k.v * dt;
      k.h *= 1 - Math.min(1, dt * 2);
      me.roll *= 0.9;
      if (k.v > 1) {
        me.setPose('none', 'idle', 0.2);
        me.pitch = 0.25;
        if (Math.random() < 0.5) s.emit(this.at(k.x, k.z, 0.05), 2, [0xffffff, 0xe3f3ff], { speed: 2.5, up: 1.3, life: 0.5, size: 0.11 });
      } else {
        me.pitch = 0;
        if (this.myPlace() === 0 && !Number.isNaN(this.mark!)) celebrate(me, this.stageT, false);
        else me.play('idle', { fade: 0.3 });
      }
      if (this.stageT > 2.6 && (!s.online || s.peerMark('slalom') !== undefined || this.stageT > 25)) s.finishEvent();
    }
    me.root.position.copy(this.at(k.x, k.z));
    me.face(k.h);
    this.speedChip.setText(t('kmh', { v: num(k.v * 3.6, 0) }));
    if (!s.online) this.soloGhost();
    this.camera();
  }

  private passGate(i: number): void {
    const s = this.s, k = this.k;
    const ok = Math.abs(k.z - GATE_Z[i]) <= GATE_HALF;
    this.gateChip.setText(t('gate', { n: i + 1, m: GATES }));
    if (ok) {
      s.sfx('clear', { volume: 0.35, rate: 1 + i * 0.015 });
      s.emit(this.at(gateX(i), GATE_Z[i] + (k.z > GATE_Z[i] ? GATE_HALF : -GATE_HALF), 1.2), 6, [i % 2 ? 0x2f62c8 : 0xe8453c, 0xffffff], { speed: 1.6, up: 1, life: 0.5, size: 0.1 });
    } else {
      this.missed++;
      s.popAt(this.at(k.x + 4, k.z, 2.2), t('missedGate', { s: this.tune.penalty }), '#ff6b4a', 26);
      s.sfx('missbeat', { volume: 0.5 });
      s.shake(0.004, 140);
    }
  }

  private netHit(): void {
    const s = this.s;
    s.shake(0.008, 200);
    s.sfx('wall', { volume: 0.5 });
    s.emit(this.at(this.k.x, this.k.z, 0.4), 12, [0xffffff, 0xf08a24], { speed: 2.6, up: 1.4, life: 0.6, size: 0.12 });
    if (this.netT <= 0) { this.netT = 1.2; s.popAt(this.at(this.k.x + 3, this.k.z, 2), t('net'), '#ff9a7a', 26); }
  }

  private finished(): void {
    const s = this.s;
    this.stage = 'after';
    this.stageT = 0;
    s.eventHud(secs(this.mark!));
    s.slowMo(0.35, 900);
    const first = this.myPlace() === 0;
    s.cheer(first ? 1 : 0.7);
    s.call(t('finish'), '#ffd23f', { size: 64, hold: 900 });
    s.popAt(this.at(this.k.x + 2, this.k.z, 2.8), secs(this.mark!), '#ffffff', 34);
    s.sfx('finish', { volume: 0.6 });
    s.flash(0xffffff, 0.2);
  }

  private myPlace(): number {
    const m = this.mark ?? Infinity;
    const others = this.s.online ? [this.s.peerMark('slalom') ?? NaN, this.rival[2], this.rival[3]] : this.rival.slice(1);
    return others.filter((o) => !Number.isNaN(o) && o < m).length;
  }

  /** A clean bot run recorded at 10 Hz, stretched later to the rival's time. */
  private recordRun(): Trace {
    const tn = SLALOM_TUNE.normal, k: Skier = { x: 0, z: 0, h: 0, hv: 0, v: 3 };
    const dt = 1 / 60, out: Trace = { dt: 0.1, x: [], z: [], h: [], time: 0 };
    let tt = 0, next = 0, gate = 0;
    while (k.x < SLALOM_LEN && tt < 90) {
      if (tt >= next) { out.x.push(k.x); out.z.push(k.z); out.h.push(k.h); next += out.dt; }
      const b = botSteer(k, gate);
      skiStep(k, tn, b.steer, b.tuck, dt);
      while (gate < GATES && k.x >= gateX(gate)) gate++;
      tt += dt;
    }
    out.x.push(k.x); out.z.push(k.z); out.h.push(k.h);
    out.time = tt;
    return out;
  }

  private soloGhost(): void {
    const tr = this.trace;
    if (!tr) return;
    const tt = (this.raceT * tr.time) / this.rival[1];
    const f = tt / tr.dt, i = Math.min(tr.x.length - 1, Math.floor(f)), j = Math.min(tr.x.length - 1, i + 1), w = Math.min(1, f - i);
    let x = tr.x[i] + (tr.x[j] - tr.x[i]) * w;
    const z = tr.z[i] + (tr.z[j] - tr.z[i]) * w, h = tr.h[i] + (tr.h[j] - tr.h[i]) * w;
    if (tt >= tr.time) x = SLALOM_LEN + Math.min(18, (this.raceT - this.rival[1]) * 8);
    this.placeGhost(x, z, h, tt < tr.time && Math.abs(h) < 0.15);
  }

  private placeGhost(x: number, z: number, h: number, tuck: boolean): void {
    const a = this.ghost;
    if (!a) return;
    a.root.position.copy(this.at(x, z));
    a.face(h);
    a.setPose(tuck ? 'tuck' : 'none', tuck ? 'static' : 'idle', 0.15);
    a.pitch = tuck ? 0.85 : 0.3;
    a.roll = Phaser.Math.Clamp(-h * 0.3, -0.4, 0.4);
  }

  private camera(): void {
    const s = this.s, k = this.k, back = L().land ? 1 : 1.3;
    if (this.stage === 'wait') return;
    const cx = k.x - 7 * back, ax = k.x + 8;
    const nextZ = this.gate < GATES ? GATE_Z[this.gate] : 0;
    s.camTo(new THREE.Vector3(cx, slopeY(cx) + 3.7 * back, k.z * 0.75), this.at(ax, k.z * 0.6 + nextZ * 0.25, 0.4), this.stage === 'run' ? 5 : 2);
  }

  netState(): number[] {
    return [Math.round(this.k.x * 100) / 100, Math.round(this.k.z * 100) / 100, Math.round(this.k.h * 100) / 100, this.tuck ? 1 : 0, STAGES.indexOf(this.stage)];
  }

  showPeer(p: number[] | null): void {
    if (!this.s.online || !p) return;
    const [x, z, h, tuck] = p;
    if (this.ghost) this.ghost.root.visible = true;
    this.placeGhost(x, z, h, tuck > 0.5);
  }

  /** Autopilot: the bot's line through every gate, tucked on the straighter bits. */
  bot(): void {
    const pad = this.s.pad;
    if (this.stage !== 'run') { pad.botHold('L', false); pad.botHold('R', false); pad.botHold('A', false); return; }
    const b = botSteer(this.k, this.gate);
    pad.botHold('L', b.steer < -0.2);
    pad.botHold('R', b.steer > 0.2);
    pad.botHold('A', b.tuck);
  }

  cleanup(): void {
    for (const e of this.s.entrants) {
      e.athlete.wearSkis(false);
      e.athlete.setGhost(false);
      e.athlete.roll = 0;
    }
    this.s.eventHud('');
  }
}
