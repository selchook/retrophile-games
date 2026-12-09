// Ski jump: two jumps from the gate. Hold the crouch down the in-run (standing up costs speed),
// let go at the lip for the take-off (slow motion shows how close it was), keep the balance in
// the air against the gusts with LEFT / RIGHT, and press the crouch again just before touching
// down for a telemark landing. Distance points (60 at the K-point, 2 a metre) plus the judges'
// style points; the mark is the two jumps together.
import Phaser from 'phaser';
import { t, hudChip, type HudChip } from '@core';
import { THREE } from '@core/three';
import { SportEvent, Countdown } from './base';
import {
  JUMP_TUNE, INRUN_LEN, TABLE_LEN, INRUN_ANGLE, TABLE_ANGLE, K_POINT, HILL_END, G, inrunAt, hillY, hillS, hillSlope,
  takeOff, flyStep, distancePoints, stylePoints, styleSum, type Flight,
} from '../physics';
import { jumpPoint } from '../venue';
import { roundMark, type EventId } from '../scoring';
import { metres, num } from '../strings';
import type { PadButton } from '../pad';
import { L, ly, cy } from '../layout';
import { celebrate, type Athlete } from '../athlete';
import type { Shot } from '../portraits';
import { JUDGE_COLOR } from '../callouts';

const LIP = INRUN_LEN + TABLE_LEN;
/** The ghost's lane beside the player (online). */
const GHOST_Z = 2.6;

type Stage = 'gate' | 'inrun' | 'flight' | 'landed' | 'between' | 'done';
const STAGES: Stage[] = ['gate', 'inrun', 'flight', 'landed', 'between', 'done'];

/** The balance needle and the height over the hill. */
class AirGauge {
  readonly root: HudChip;
  private g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    const slot = scene.add.container(0, 0).setData('chipWidth', 260);
    this.g = scene.add.graphics();
    slot.add(this.g).setScrollFactor(0, 0, true);
    this.root = hudChip(scene, x, y, { align: 'center', label: t('balance'), items: [slot], height: 56 });
  }

  draw(bal: number | null, warn: boolean): void {
    const g = this.g, w = 240, h = 18;
    g.clear();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    g.fillStyle(0xff6b4a, 0.55).fillRoundedRect(-w / 2, -h / 2, w * 0.18, h, h / 2).fillRoundedRect(w / 2 - w * 0.18, -h / 2, w * 0.18, h, h / 2);
    g.fillStyle(0x7dff9a, 0.45).fillRect(-w * 0.12, -h / 2, w * 0.24, h);
    if (bal === null) return;
    const x = Phaser.Math.Clamp(bal, -1, 1) * (w / 2 - 6);
    g.fillStyle(warn ? 0xff6b4a : 0xffffff, 1).fillRoundedRect(x - 5, -h / 2 - 7, 10, h + 14, 4);
  }
}

export class SkiJump extends SportEvent {
  readonly id: EventId = 'jump';
  resultDelay = 1800;
  private stage: Stage = 'gate';
  private count!: Countdown;
  private n = 0;
  private d = 0;
  private v = 0;
  private f: Flight | null = null;
  private bal = 0;
  private gust = 0;
  private gustT = 0;
  private wobble = 0;
  private flyT = 0;
  private teleT = -1;
  private landing: 'telemark' | 'good' | 'flat' | 'fall' = 'flat';
  private dist = 0;
  private stageT = 0;
  private x = 0;
  private y = 0;
  private points: number[] = [];
  private total = 0;
  private mark: number | undefined = undefined;
  private crouched = false;
  private slowed = false;
  private gauge!: AirGauge;
  private speedChip!: HudChip;
  private rival: number[] = [];
  private ghostPitch = 0;
  private peerDoneT = 0;

  private get tune() {
    return this.easy ? JUMP_TUNE.easy : JUMP_TUNE.normal;
  }

  buttons(): PadButton[] {
    return [
      { id: 'L', icon: 'left', x: L().padL, y: L().padY, keys: ['ArrowLeft', 'KeyA'] },
      { id: 'R', icon: 'right', x: L().padL2, y: L().padY, keys: ['ArrowRight', 'KeyD'] },
      { id: 'A', icon: 'drop', x: L().padR, y: L().padY, keys: ['Space', 'ArrowDown', 'KeyS'] },
    ];
  }

  picture(): Shot {
    return { clip: 'static', at: 0, yaw: 0.25, pose: 'fly', pitch: 1.05, skis: true };
  }

  setup(): void {
    const s = this.s, j = s.venues.jump;
    s.useVenue(j.group);
    s.entrants.forEach((e, i) => {
      const a = e.athlete;
      a.root.visible = i === 0 || (s.online && i === 1);
      a.wearSkis(true, e.color);
      a.skiV(0, 0);
      if (s.online && i === 1) a.setGhost(true);
    });
    this.toGate();
    const g = inrunAt(0);
    const b = behindTop(-7 * (L().land ? 1 : 1.3));
    s.cut(jumpPoint(j, b.x, b.y + 3.4, 1.4), jumpPoint(j, g.x + 9, g.y - 4, 0.3));
    s.fov(50, true);
  }

  private toGate(): void {
    const me = this.s.entrants[0].athlete;
    this.stage = 'gate';
    this.d = 0;
    this.v = 0;
    this.f = null;
    this.bal = 0;
    this.gust = 0;
    this.wobble = 0;
    this.flyT = 0;
    this.teleT = -1;
    this.slowed = false;
    this.crouched = false;
    me.setPose('tuck', 'static');
    me.pitch = 0.95;
    me.roll = 0;
    me.lift = 0;
    me.skiV(0, 0);
    me.showMarks(false);
    this.placeOnRun(me, 0, 0);
  }

  idle(): void {
    const j = this.s.venues.jump, g = inrunAt(0);
    // behind and over the start bar, down the in-run to the hill
    const b = behindTop(-7 * (L().land ? 1 : 1.3));
    this.s.camTo(jumpPoint(j, b.x, b.y + 3.4, 1.4), jumpPoint(j, g.x + 9, g.y - 4, 0.3), 0.6);
  }

  begin(): void {
    const s = this.s;
    this.rival = this.rivalMarks();
    this.count = new Countdown(s);
    this.count.begin();
    this.gauge = new AirGauge(s, L().cx, L().meterY);
    this.speedChip = hudChip(s, L().cx, L().meterY - 70, { align: 'center', label: t('speed'), text: t('kmh', { v: '0' }), minWidth: 150 });
    s.ui.add([this.gauge.root, this.speedChip]);
    this.gauge.draw(null, false);
    s.showBoard(t('toBeat'), s.online ? [1, 2, 3] : [1, 2, 3]);
    s.call(t('jumpN', { n: 1 }), '#ffffff', { y: cy(170), size: 40, hold: 1200 });
  }

  myMark(): number | undefined {
    return this.mark;
  }

  /** Venue position on the in-run, d metres from the gate (z across). */
  private placeOnRun(a: Athlete, d: number, z: number): void {
    const p = inrunAt(Math.min(d, LIP));
    a.root.position.copy(jumpPoint(this.s.venues.jump, p.x, p.y, z));
    a.face(0);
  }

  update(dt: number, rdt: number): void {
    const s = this.s, tn = this.tune, me = s.entrants[0].athlete, j = s.venues.jump;
    this.stageT += dt;
    if (this.stage === 'gate') {
      if (this.count.update(rdt)) { this.stage = 'inrun'; this.stageT = 0; s.pad.reset(); s.sfx('swish', { volume: 0.4 }); }
      this.camInrun();
      return;
    }
    if (this.stage === 'inrun') {
      // letting go of the crouch near the lip is the take-off (earlier it only stands up); the
      // release happened before this frame's step, so it is judged from where the jumper was then
      // (a long frame must not carry a good release over the lip into a late one)
      const rel = s.pad.released('A');
      if (rel && this.d > LIP - 25) {
        this.takeOff((LIP - this.d) / Math.max(1, this.v));
        this.camInrun();
        return;
      }
      this.crouched = s.pad.isDown('A');
      s.pad.pressed('A');
      const slope = this.d < INRUN_LEN ? INRUN_ANGLE : -TABLE_ANGLE;
      const lim = this.crouched ? tn.vCrouch : tn.vStand;
      this.v += (G * Math.sin(slope) * (1 - Math.pow(this.v / lim, 3)) - 0.05) * dt;
      this.d += this.v * dt;
      me.setPose(this.crouched ? 'tuck' : 'none', this.crouched ? 'static' : 'idle', 0.12);
      me.pitch = (this.d < INRUN_LEN ? INRUN_ANGLE * 0.85 : 0.15) + (this.crouched ? 0.75 : 0.25);
      this.placeOnRun(me, this.d, 0);
      this.speedChip.setText(t('kmh', { v: num(this.v * 3.6, 1) }));
      // slow motion over the last metres before the lip
      if (!this.slowed && this.d > LIP - 9) { this.slowed = true; s.slowMo(0.3, 1400); }
      // past the lip still crouched: a late, weak take-off
      if (this.d >= LIP) this.takeOff(-((this.d - LIP) / Math.max(1, this.v)) - 0.3);
      this.camInrun();
      return;
    }
    if (this.stage === 'flight' && this.f) {
      const f = this.f;
      this.flyT += dt;
      // gusts: a slowly wandering push, the balance falls away on its own, the arrows correct it
      this.gustT -= dt;
      if (this.gustT <= 0) { this.gustT = 0.4 + s.rand() * 0.5; this.gust = (s.rand() * 2 - 1) * tn.gust; }
      let input = 0;
      if (s.pad.isDown('L')) input -= 1;
      if (s.pad.isDown('R')) input += 1;
      // + leans right (LEFT brings it back), − leans left
      const steps = Math.ceil(dt / (1 / 120));
      for (let k = 0; k < steps && f.y > hillY(f.x); k++) {
        const h = dt / steps;
        this.bal = Phaser.Math.Clamp(this.bal + (this.gust + tn.drift * this.bal + input * tn.correct) * h, -1.2, 1.2);
        this.wobble += Math.abs(this.bal) * h;
        flyStep(f, Math.min(1, Math.abs(this.bal)), h);
      }
      // the telemark press
      if (s.pad.pressed('A') && this.teleT < 0) this.teleT = this.flyT;
      me.roll = -this.bal * 0.5;
      me.pitch = Phaser.Math.Linear(me.pitch, 1.05 + Math.min(0.3, this.flyT * 0.15), Math.min(1, dt * 4));
      me.skiV(0.3, 0.18 + Math.min(0.25, this.flyT * 0.1));
      this.gauge.draw(this.bal, Math.abs(this.bal) > 0.64);
      this.x = f.x;
      this.y = f.y;
      me.root.position.copy(jumpPoint(j, f.x, f.y, 0));
      this.speedChip.setText(t('kmh', { v: num(Math.hypot(f.vx, f.vy) * 3.6, 1) }));
      if (Math.abs(this.bal) >= 1.2) this.bal = Math.sign(this.bal) * 1.2;
      if (f.y <= hillY(f.x)) this.land();
      this.camFlight(f.vx);
      return;
    }
    if (this.stage === 'landed') {
      // the outrun: slide on, brake to a stop on the flat
      const brake = this.x > HILL_END - 10 ? 7 : 1.2;
      this.v = Math.max(0, this.v - brake * dt + (this.x < HILL_END ? G * Math.sin(hillSlope(this.x)) * 0.6 * dt : 0));
      this.x = Math.min(this.x + this.v * dt, HILL_END + 70);
      this.y = hillY(this.x);
      me.root.position.copy(jumpPoint(j, this.x, this.y, 0));
      me.pitch = this.landing === 'fall' ? 0 : Math.max(0, hillSlope(this.x) * 0.6);
      if (this.landing !== 'fall' && this.stageT > 0.7) { me.setPose('none', this.v < 3 ? 'idle' : 'crouch', 0.3); }
      if (this.landing !== 'fall' && this.v < 1 && this.n === 1) celebrate(me, this.stageT, false);
      this.camOutrun();
      if (this.v <= 0.2 && this.stageT > 2.6) this.afterJump();
      return;
    }
    if (this.stage === 'between') {
      this.camOutrun();
      if (this.stageT > 1.6) {
        this.toGate();
        this.stageT = 0;
        this.count.begin();
        s.call(t('jumpN', { n: 2 }), '#ffffff', { y: cy(170), size: 40, hold: 1200 });
      }
      return;
    }
    // done: waiting for the board (online: the opponent's last jump)
    this.camOutrun();
    if (this.stageT > 2.2 && (!s.online || s.peerMark('jump') !== undefined || this.stageT > 25)) s.finishEvent();
  }

  private takeOff(toLip: number): void {
    const s = this.s, tn = this.tune, me = s.entrants[0].athlete;
    const a = Math.abs(toLip), [p, g, o] = tn.takeoff;
    const j = a <= p ? 'perfect' : a <= g ? 'good' : a <= o ? 'ok' : toLip > 0 ? 'early' : 'miss';
    const q = j === 'perfect' ? 1 : j === 'good' ? 0.8 : j === 'ok' ? 0.55 : 0.2;
    this.f = takeOff(this.v, q);
    this.stage = 'flight';
    this.stageT = 0;
    this.flyT = 0;
    this.bal = (s.rand() - 0.5) * 0.2;
    me.setPose('fly', 'static', 0.1);
    me.showMarks(false);
    s.popAt(new THREE.Vector3(0, s.venues.jump.lipY + 2.6, 0), j === 'early' || j === 'miss' ? t(j) : t(j), JUDGE_COLOR[j], 26);
    s.sfx('jump', { volume: 0.6 });
    s.sfx('wind', { volume: 0.35 });
    s.cheer(0.4, false);
    s.emit(jumpPoint(s.venues.jump, 0, 0.1, 0), 18, [0xffffff, 0xdff4ff], { speed: 3, up: 1.5, life: 0.7, size: 0.14 });
    if (j === 'perfect') s.flash(0xffffff, 0.2);
  }

  /** Seconds of flight left at the current balance (for the telemark judgement). */
  private timeToLand(): number {
    if (!this.f) return 0;
    const f = { ...this.f };
    let tt = 0;
    while (f.y > hillY(f.x) && tt < 6) { flyStep(f, Math.min(1, Math.abs(this.bal)), 1 / 60); tt += 1 / 60; }
    return tt;
  }

  private land(): void {
    const s = this.s, tn = this.tune, me = s.entrants[0].athlete, f = this.f!;
    // the telemark: pressed this long before the touch-down
    const before = this.teleT < 0 ? -1 : this.flyT - this.teleT;
    const [tp, tg, tl] = tn.telemark;
    this.landing = Math.abs(this.bal) > 0.82 ? 'fall'
      : before >= tp && before <= tg ? 'telemark'
        : before > tg && before <= tl ? 'good' : 'flat';
    this.dist = Math.round(hillS(f.x) * 2) / 2;
    const judges = stylePoints(Math.min(2, this.wobble / Math.max(0.5, this.flyT)) * 1.6, this.landing, s.rand);
    const style = styleSum(judges);
    const pts = Math.round((distancePoints(this.dist) + style) * 10) / 10;
    this.points.push(pts);
    this.total = Math.round(this.points.reduce((a, b) => a + b, 0) * 10) / 10;
    this.stage = 'landed';
    this.stageT = 0;
    this.v = Math.hypot(f.vx, f.vy) * 0.8;
    this.x = f.x;
    me.roll = 0;
    me.skiV(0, 0);
    if (this.landing === 'fall') {
      me.setPose('none', 'die');
      s.sfx('thud', { volume: 0.7 });
      s.shake(0.012, 350);
      this.v *= 0.4;
    } else {
      me.setPose('telemark', 'static');
      me.amount = this.landing === 'telemark' ? 1 : 0.35;
      s.sfx('land', { volume: 0.7 });
      s.shake(this.landing === 'telemark' ? 0.004 : 0.008, 160);
    }
    s.slowMo(0.4, 700);
    s.emit(jumpPoint(s.venues.jump, f.x, f.y + 0.1, 0), 26, [0xffffff, 0xe6f6ff], { speed: 4, up: 2.2, life: 0.9, size: 0.16 });
    const big = this.dist >= K_POINT;
    s.cheer(big ? 1 : 0.5, big);
    const call = this.landing === 'telemark' ? t('telemark') : this.landing === 'fall' ? t('fell') : t('flat');
    s.call(metres(this.dist), big ? '#ffd23f' : '#ffffff', { size: 66, hold: 1300 });
    s.time.delayedCall(500, () => this.s.call(call, this.landing === 'telemark' ? '#7dff9a' : this.landing === 'fall' ? '#ff6b4a' : '#ffffff', { y: cy(330), size: 36, hold: 1000 }));
    s.time.delayedCall(1300, () => this.s.call(`${t('style')} ${num(style, 1)}  ·  ${t('pts', { n: num(pts, 1) })}`, '#ffffff', { y: cy(505), size: 28, hold: 1500 }));
    this.gauge.draw(null, false);
    s.eventHud(t('pts', { n: num(this.total, 1) }));
  }

  private afterJump(): void {
    this.n++;
    this.stageT = 0;
    if (this.n >= 2) {
      this.stage = 'done';
      this.mark = roundMark('jump', this.total);
    } else this.stage = 'between';
  }

  // ---------------------------------------------------------------- cameras

  private camInrun(): void {
    const j = this.s.venues.jump, p = inrunAt(Math.min(this.d, LIP)), back = L().land ? 1 : 1.3;
    if (this.d > LIP - 12) {
      // the lip from the side: the take-off in slow motion
      this.s.camTo(jumpPoint(j, p.x + 2, p.y + 2.6, 9 * back), jumpPoint(j, p.x + 3, p.y + 0.4, 0), 6);
      return;
    }
    // behind and above the jumper, down the in-run
    const a = inrunAt(Math.min(LIP, this.d + 10)), bd = this.d - 7 * back;
    // behind the top of the in-run the camera carries on up its line
    const b = bd >= 0 ? inrunAt(bd) : behindTop(bd);
    this.s.camTo(jumpPoint(j, b.x, b.y + 2.8 * back, 1.6), jumpPoint(j, a.x, a.y - 1.2, 0), this.d < 1 ? 1.5 : 6);
  }

  private camFlight(vx = 25): void {
    // from the side, led by the speed so the smoothing does not leave the jumper behind
    const j = this.s.venues.jump, back = L().land ? 1 : 1.1, lead = vx / 9;
    const x = this.x + lead, y = this.y - lead * 0.45;
    this.s.camTo(jumpPoint(j, x - 3, y + 2.5, 15 * back), jumpPoint(j, x + 3, y - 1.2, 0), 9);
  }

  private camOutrun(): void {
    const j = this.s.venues.jump, back = L().land ? 1 : 1.3;
    // from the side and a little ahead, down the outrun with the jumper
    const lead = this.v / 8, cx = this.x + lead + 2, lx = this.x + lead;
    this.s.camTo(jumpPoint(j, cx, hillY(cx) + 2.6, 11 * back), jumpPoint(j, lx, hillY(lx) + 0.8, 0), 8);
  }

  // ---------------------------------------------------------------- online, autopilot

  netState(): number[] {
    const me = this.s.entrants[0].athlete;
    const p = this.stage === 'inrun' || this.stage === 'gate' ? inrunAt(Math.min(this.d, LIP)) : { x: this.x, y: this.y };
    return [Math.round(p.x * 100) / 100, Math.round(p.y * 100) / 100, Math.round(me.pitch * 100) / 100, Math.round(this.bal * 100) / 100, STAGES.indexOf(this.stage), this.landing === 'fall' ? 1 : 0];
  }

  showPeer(p: number[] | null, dt: number): void {
    const s = this.s;
    if (!s.online) return;
    const a = s.entrants[1].athlete, j = s.venues.jump;
    if (!p) { this.placeOnRun(a, 0, GHOST_Z); a.setPose('tuck', 'static'); a.pitch = 0.95; return; }
    const [x, y, pitch, bal, st, fell] = p;
    const stage = STAGES[Math.round(st)] ?? 'gate';
    a.root.position.copy(jumpPoint(j, x, y, GHOST_Z));
    a.face(0);
    this.ghostPitch += (pitch - this.ghostPitch) * Math.min(1, dt * 8);
    a.pitch = this.ghostPitch;
    a.roll = -bal * 0.5;
    if (stage === 'flight') { a.setPose('fly', 'static'); a.skiV(0.3, 0.25); }
    else if (stage === 'landed' && fell) a.setPose('none', 'die');
    else if (stage === 'landed' || stage === 'done' || stage === 'between') { a.setPose('none', 'idle'); a.skiV(0, 0); a.roll = 0; }
    else { a.setPose('tuck', 'static'); a.skiV(0, 0); }
    this.peerDoneT += dt;
  }

  /** Autopilot: crouched down the in-run, a clean take-off, balance held, a telemark. */
  bot(): void {
    const s = this.s, pad = s.pad;
    if (this.stage === 'inrun') {
      const toLip = (LIP - this.d) / Math.max(1, this.v);
      pad.botHold('A', toLip > 0.02);
    } else if (this.stage === 'flight') {
      pad.botHold('L', this.bal > 0.05);
      pad.botHold('R', this.bal < -0.05);
      if (this.teleT < 0 && this.timeToLand() < 0.22) pad.botPress('A');
    } else {
      pad.botHold('L', false);
      pad.botHold('R', false);
      if (this.stage === 'gate') pad.botHold('A', true);
    }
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

/** A point d metres (d < 0) back up the line of the in-run from its top: camera room behind it. */
function behindTop(d: number): { x: number; y: number } {
  const a = inrunAt(0), b = inrunAt(1);
  return { x: a.x + (b.x - a.x) * d, y: a.y + (b.y - a.y) * d };
}
