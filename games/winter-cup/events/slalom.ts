// Giant slalom: two runs on two courses, the times added up. Run 1 on the Pine Face (21 gates: an
// even rhythm, a tight rhythm, a delayed gate, a traverse, a steep pitch), run 2 on the Lake Run
// across the valley (21 gates: a steep start, a long traverse the other way, a tight triple, a
// gliding flat, a delayed gate, a steep finish). LEFT / RIGHT carve the turns (a hard carve scrubs
// speed and sprays snow), the tuck is faster but stiffer in the turns. Every gate missed adds
// seconds; riding into the side nets costs speed; brushing a gate's panel slaps it over. A ghost
// skis the same course (solo: the first rival's run; online: the opponent on the same run).
import Phaser from 'phaser';
import { t, hudChip, type HudChip } from '@core';
import { THREE } from '@core/three';
import { SportEvent, Countdown } from './base';
import { SLALOM_TUNE, COURSES, GATE_HALF, skiStep, botSteer, type Skier, type Course } from '../physics';
import type { Slope } from '../venue';
import { roundMark, splitRuns, type EventId } from '../scoring';
import { secs, num, ordinal } from '../strings';
import type { PadButton } from '../pad';
import { L, cy } from '../layout';
import { celebrate, type Athlete } from '../athlete';
import type { Shot } from '../portraits';

type Stage = 'wait' | 'run' | 'after' | 'between' | 'done';
const STAGES: Stage[] = ['wait', 'run', 'after', 'between', 'done'];
/** Giant-slalom skis. */
const SKI_LEN = 1.85;

interface Trace { dt: number; x: number[]; z: number[]; h: number[]; time: number }

export class Slalom extends SportEvent {
  readonly id: EventId = 'slalom';
  resultDelay = 1400;
  private stage: Stage = 'wait';
  private count!: Countdown;
  private run = 0;
  private times: number[] = [];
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
  private runChip!: HudChip;
  private rival: number[] = [];

  private get tune() {
    return this.easy ? SLALOM_TUNE.easy : SLALOM_TUNE.normal;
  }

  private get course(): Course {
    return COURSES[this.run];
  }

  private get venue(): Slope {
    return this.s.venues.slope(this.run);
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
    return new THREE.Vector3(x, this.course.y(x) + lift, z);
  }

  setup(): void {
    this.toRun(0);
    const s = this.s;
    s.cut(new THREE.Vector3(-6.5, this.course.y(-6.5) + 3, 4.5), this.at(8, 0, 0.6));
    s.fov(52, true);
  }

  /** Into run n's course: the skier in the start gate, the ghost hidden until GO. */
  private toRun(n: number): void {
    const s = this.s;
    this.run = n;
    s.useVenue(this.venue);
    this.venue.flags.reset();
    s.entrants.forEach((e, i) => {
      const a = e.athlete;
      a.root.visible = i === 0;
      a.wearSkis(true, e.color, SKI_LEN);
      a.skiV(0, 0);
    });
    this.ghost = s.entrants[1].athlete;
    this.ghost.setGhost(true);
    this.ghost.showMarks(false);
    const k = this.k, c0 = this.course.center(0);
    k.x = 0; k.z = c0; k.h = 0; k.hv = 0; k.v = 0;
    this.gate = 0;
    this.missed = 0;
    this.raceT = 0;
    this.stage = 'wait';
    this.stageT = 0;
    const me = s.player.athlete;
    me.root.position.copy(this.at(0, c0));
    me.face(0);
    me.setPose('none', 'idle');
    me.pitch = 0.2;
    me.skiGround = this.course.angle(0);
    if (!s.online && this.rival.length) this.trace = this.recordRun();
  }

  idle(): void {
    const c0 = this.course.center(0);
    this.s.camTo(new THREE.Vector3(-6.2, this.course.y(-6.2) + 2.8, c0 + 5), this.at(8, c0, 0.6), 0.4);
  }

  begin(): void {
    const s = this.s, land = L().land, m = this.course.gates.length;
    this.rival = this.rivalMarks();
    this.count = new Countdown(s);
    this.count.begin();
    this.gateChip = hudChip(s, land ? L().cx - 120 : L().cx - 130, L().meterY, { align: 'center', text: t('gate', { n: 0, m }), minWidth: 170 });
    this.speedChip = hudChip(s, land ? L().cx + 120 : L().cx + 130, L().meterY, { align: 'center', label: t('speed'), text: t('kmh', { v: '0' }), minWidth: 150 });
    this.runChip = hudChip(s, land ? L().cx + 330 : L().cx, land ? L().meterY : L().meterY - 70, { align: 'center', label: t('run'), text: '1/2', minWidth: 110 });
    s.ui.add([this.gateChip, this.speedChip, this.runChip]);
    s.showBoard(`${t('toBeat')} · ${t('runN', { n: 1 })}`, [1, 2, 3]);
    if (!s.online) this.trace = this.recordRun();
    s.eventHud(secs(0));
    this.callRun();
  }

  private callRun(): void {
    this.s.call(`${t('runN', { n: this.run + 1 })} / 2 · ${t(this.run ? 'course2' : 'course1')}`, '#ffffff', { y: cy(170), size: 38, hold: 1500 });
  }

  myMark(): number | undefined {
    return this.mark;
  }

  /** The board: run 1 shows everyone's first run, run 2 the totals. */
  boardMark(i: number, total: number | undefined): number | undefined {
    if (this.run > 0 || this.stage === 'done') return total;
    if (this.s.entrants[i].peer) return this.s.peerRunMark('slalom');
    return total === undefined ? undefined : splitRuns('slalom', total, i)[0];
  }

  update(dt: number, rdt: number): void {
    const s = this.s, k = this.k, me = s.player.athlete, course = this.course, gates = course.gates;
    this.stageT += dt;
    this.netT -= dt;
    this.venue.flags.update(dt);
    if (this.stage === 'wait') {
      if (this.count.update(rdt)) {
        this.stage = 'run';
        this.stageT = 0;
        this.raceT = 0;
        k.v = 3;
        s.pad.reset();
        s.sfx('swish', { volume: 0.5 });
        if (this.ghost && !s.online) this.ghost.root.visible = true;
      }
      if (this.ghost && !s.online) this.placeGhost(0, course.center(0), 0, false);
      this.idle();
      return;
    }
    if (this.stage === 'between') {
      if (this.stageT > 3) {
        this.toRun(1);
        this.count.begin();
        const c0 = this.course.center(0);
        s.cut(new THREE.Vector3(-6.5, this.course.y(-6.5) + 3, c0 + 4.5), this.at(8, c0, 0.6));
        this.runChip.setText('2/2');
        this.gateChip.setText(t('gate', { n: 0, m: this.course.gates.length }));
        s.showBoard(`${t('toBeat')} · ${t('total')}`, [1, 2, 3]);
        s.eventHud(secs(0));
        this.callRun();
      }
      return;
    }
    if (this.stage === 'run') {
      this.raceT += dt;
      let steer = 0;
      if (s.pad.isDown('L')) steer -= 1;
      if (s.pad.isDown('R')) steer += 1;
      while (s.pad.pressed('A')) { /* the tuck is held */ }
      this.tuck = s.pad.isDown('A');
      const steps = Math.ceil(dt / (1 / 60));
      for (let n = 0; n < steps; n++) {
        if (s.auto) {
          // the autopilot steers on every step (a slow frame must not carry it past a gate)
          const b = botSteer(k, course, this.gate);
          steer = Math.abs(b.steer) > 0.2 ? Math.sign(b.steer) : 0;
          this.tuck = b.tuck;
        }
        if (skiStep(k, course, this.tune, steer, this.tuck, dt / steps)) this.netHit();
        while (this.gate < gates.length && k.x >= gates[this.gate].x) this.passGate(this.gate++);
      }
      if (k.x >= course.len) {
        const over = (k.x - course.len) / Math.max(0.1, k.v);
        this.finished(roundMark('slalom', this.raceT - over + this.missed * this.tune.penalty));
      } else if (this.raceT > 100) this.finished(NaN);
      // the pose: the tuck or standing, leaning into the turn
      me.setPose(this.tuck ? 'tuck' : 'none', this.tuck ? 'static' : 'idle', 0.12);
      me.pitch = this.tuck ? 0.85 : 0.3;
      me.roll += (Phaser.Math.Clamp(-k.hv * 0.45, -0.6, 0.6) - me.roll) * Math.min(1, dt * 8);
      me.skiV(0, 0);
      // carving spray: off the outside of the turn, more the harder the carve
      const carve = Math.abs(k.hv);
      if (carve > 0.45 && k.v > 7 && Math.random() < 0.4 + carve * 0.3) {
        const out = -Math.sign(k.hv);
        const side = new THREE.Vector3(-Math.sin(k.h) * out * 0.5, 0, Math.cos(k.h) * out * 0.5);
        s.emit(this.at(k.x, k.z, 0.05).add(side), 2 + Math.round(carve * 2), [0xffffff, 0xe3f3ff], { speed: 1.8 + carve * 1.4, up: 1.1, life: 0.5, size: 0.1 });
      }
      s.eventHud(secs(this.raceT + this.missed * this.tune.penalty));
    } else {
      // through the finish: a hockey stop on the flat, then a wave (or a cheer)
      k.v = Math.max(0, k.v - 8 * dt);
      k.x += Math.cos(k.h) * k.v * dt;
      k.z += Math.sin(k.h) * k.v * dt;
      k.h *= 1 - Math.min(1, dt * 2);
      me.roll *= 0.9;
      if (k.v > 1) {
        me.setPose('none', 'idle', 0.2);
        me.pitch = 0.25;
        me.face(k.h - 0.9 * Math.min(1, this.stageT * 2));
        if (Math.random() < 0.7) s.emit(this.at(k.x, k.z, 0.05), 3, [0xffffff, 0xe3f3ff], { speed: 3, up: 1.5, life: 0.55, size: 0.12 });
      } else {
        me.pitch = 0;
        const lead = this.myPlace() === 0 && Number.isFinite(this.times[this.run]);
        if (lead) { me.setPose('none'); celebrate(me, this.stageT, false); }
        else me.setPose('wave', 'idle', 0.3);
      }
      if (this.stage === 'after' && this.run === 0 && this.stageT > 3.2) {
        this.stage = 'between';
        this.stageT = 0;
        if (this.ghost) this.ghost.root.visible = false;
        return;
      }
      if (this.stage === 'after' && this.run === 1 && this.stageT > 1.5) {
        this.stage = 'done';
        this.stageT = 0;
        s.refreshBoard();
      }
      if (this.stage === 'done' && this.stageT > 1.2 && (!s.online || s.peerMark('slalom') !== undefined || this.stageT > 25)) s.finishEvent();
    }
    me.root.position.copy(this.at(k.x, k.z));
    if (this.stage === 'run') me.face(k.h);
    me.skiGround = course.angle(k.x) * Math.cos(k.h);
    this.speedChip.setText(t('kmh', { v: num(k.v * 3.6, 0) }));
    if (!s.online) this.soloGhost();
    this.camera();
  }

  private passGate(i: number): void {
    const s = this.s, k = this.k, g = this.course.gates[i], m = this.course.gates.length;
    const ok = Math.abs(k.z - g.z) <= GATE_HALF;
    this.gateChip.setText(t('gate', { n: i + 1, m }));
    // close to a panel: it slaps over and springs back
    const side: 0 | 1 = k.z > g.z ? 1 : 0, panelZ = g.z + (side ? GATE_HALF : -GATE_HALF);
    const near = Math.abs(k.z - panelZ);
    if (near < 1.1) {
      this.venue.flags.slap(i, side, (1.4 - near) * (2 + k.v * 0.22));
      s.sfx('knock', { volume: 0.25, rate: 1.4 });
    }
    if (ok) {
      s.sfx('clear', { volume: 0.35, rate: 1 + i * 0.015 });
      s.emit(this.at(g.x, panelZ, 1.2), 6, [i % 2 ? 0x2f62c8 : 0xe8453c, 0xffffff], { speed: 1.6, up: 1, life: 0.5, size: 0.1 });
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

  private finished(time: number): void {
    const s = this.s;
    this.times[this.run] = time;
    this.stage = 'after';
    this.stageT = 0;
    const total = this.times.length === 2 ? roundMark('slalom', this.times[0] + this.times[1]) : NaN;
    if (this.run === 1) this.mark = total;
    else s.sendRunMark(time);
    s.eventHud(Number.isNaN(time) ? t('dnf') : secs(time));
    s.slowMo(0.35, 900);
    const first = this.myPlace() === 0;
    s.cheer(first ? 1 : 0.7);
    s.call(t('finish'), '#ffd23f', { size: 64, hold: 900 });
    s.popAt(this.at(this.k.x + 2, this.k.z, 2.8), Number.isNaN(time) ? t('dnf') : secs(time), '#ffffff', 34);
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
    const others = [1, 2, 3].map((i) => {
      const ent = s.entrants[i];
      if (!ent) return NaN;
      if (ent.peer) return this.run === 0 ? s.peerRunMark('slalom') ?? NaN : s.peerMark('slalom') ?? NaN;
      return this.run === 0 ? splitRuns('slalom', this.rival[i], i)[0] : this.rival[i];
    });
    return others.filter((o) => !Number.isNaN(o) && o < m).length;
  }

  /** A clean bot run on this run's course at 10 Hz, stretched later to the rival's time. */
  private recordRun(): Trace {
    const tn = SLALOM_TUNE.normal, course = this.course, k: Skier = { x: 0, z: course.center(0), h: 0, hv: 0, v: 3 };
    const dt = 1 / 60, out: Trace = { dt: 0.1, x: [], z: [], h: [], time: 0 };
    let tt = 0, next = 0, gate = 0;
    while (k.x < course.len && tt < 100) {
      if (tt >= next) { out.x.push(k.x); out.z.push(k.z); out.h.push(k.h); next += out.dt; }
      const b = botSteer(k, course, gate);
      skiStep(k, course, tn, b.steer, b.tuck, dt);
      while (gate < course.gates.length && k.x >= course.gates[gate].x) gate++;
      tt += dt;
    }
    out.x.push(k.x); out.z.push(k.z); out.h.push(k.h);
    out.time = tt;
    return out;
  }

  private soloGhost(): void {
    const tr = this.trace;
    if (!tr || this.stage === 'between') return;
    const gt = splitRuns('slalom', this.rival[1], 1)[this.run];
    const tt = (this.raceT * tr.time) / gt;
    const f = tt / tr.dt, i = Math.min(tr.x.length - 1, Math.floor(f)), j = Math.min(tr.x.length - 1, i + 1), w = Math.min(1, f - i);
    let x = tr.x[i] + (tr.x[j] - tr.x[i]) * w;
    const z = tr.z[i] + (tr.z[j] - tr.z[i]) * w, h = tr.h[i] + (tr.h[j] - tr.h[i]) * w;
    if (tt >= tr.time) {
      // past the line: the ghost slows to a stop in the finish area
      const d = Math.min(2.2, this.raceT - gt);
      x = this.course.len + 18 * d - 4 * d * d;
    }
    this.placeGhost(x, z, h, tt < tr.time && Math.abs(h) < 0.15);
  }

  private placeGhost(x: number, z: number, h: number, tuck: boolean): void {
    const a = this.ghost;
    if (!a) return;
    a.root.position.copy(this.at(x, z));
    // a ghost just behind the skier would sit between the camera and them: hidden there
    a.root.visible = this.stage !== 'run' || x > this.k.x - 1.5;
    a.face(h);
    a.setPose(tuck ? 'tuck' : 'none', tuck ? 'static' : 'idle', 0.15);
    a.pitch = tuck ? 0.85 : 0.3;
    a.roll = Phaser.Math.Clamp(-h * 0.3, -0.4, 0.4);
    a.skiGround = this.course.angle(x) * Math.cos(h);
  }

  private camera(): void {
    const s = this.s, k = this.k, back = L().land ? 1 : 1.3, course = this.course;
    if (this.stage === 'wait' || this.stage === 'between') return;
    if (this.stage !== 'run') {
      // the finish: from the side and in front, the skier stopping, the arch behind
      const cx = k.x + 7, cz = k.z - 6 * back;
      s.camTo(new THREE.Vector3(cx, course.y(cx) + 2.2, cz), this.at(k.x - 1, k.z, 1), 2);
      return;
    }
    // behind and above, led towards the next gate; the camera keeps to the piste's middle a little
    const cx = k.x - 7 * back, ax = k.x + 8;
    const gs = course.gates, nextZ = this.gate < gs.length ? gs[this.gate].z : course.center(course.len);
    const c = course.center(cx);
    s.camTo(new THREE.Vector3(cx, course.y(cx) + 3.7 * back, k.z * 0.75 + c * 0.25), this.at(ax, k.z * 0.6 + nextZ * 0.4, 0.4), 5);
  }

  netState(): number[] {
    const r = (v: number) => Math.round(v * 100) / 100;
    return [r(this.k.x), r(this.k.z), r(this.k.h), this.tuck ? 1 : 0, STAGES.indexOf(this.stage), this.run];
  }

  showPeer(p: number[] | null): void {
    if (!this.s.online) return;
    const a = this.ghost;
    if (!a) return;
    const stage = p ? STAGES[Math.round(p[4])] ?? 'wait' : 'wait';
    // the ghost only on the same run, while both are racing or stopping
    if (!p || Math.round(p[5] ?? 0) !== this.run || stage === 'between' || stage === 'wait' || this.stage === 'between' || this.stage === 'wait') {
      a.root.visible = false;
      return;
    }
    const [x, z, h, tuck] = p;
    a.root.visible = true;
    this.placeGhost(x, z, h, tuck > 0.5);
  }

  /** Autopilot: the bot's line through every gate, tucked on the straighter bits. */
  bot(): void {
    const pad = this.s.pad;
    if (this.stage !== 'run') { pad.botHold('L', false); pad.botHold('R', false); pad.botHold('A', false); return; }
    const b = botSteer(this.k, this.course, this.gate);
    pad.botHold('L', b.steer < -0.2);
    pad.botHold('R', b.steer > 0.2);
    pad.botHold('A', b.tuck);
  }

  cleanup(): void {
    for (const e of this.s.entrants) {
      e.athlete.wearSkis(false);
      e.athlete.skiGround = null;
      e.athlete.setGhost(false);
      e.athlete.roll = 0;
    }
    this.s.eventHud('');
  }
}
