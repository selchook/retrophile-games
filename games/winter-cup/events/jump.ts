// Ski jump: two jumps, the first on the K 90 normal hill in the pine valley, the second on the
// K 120 large hill over the frozen lake. Hold the crouch down the in-run (standing up costs speed),
// let go at the lip for the take-off (slow motion shows how close it was), keep the balance in the
// air against the cross-wind gusts with LEFT / RIGHT (the wind chip and the windsock show them),
// and press the crouch again just before touching down for a telemark landing. Distance points
// (60 at the hill's own K-point, 2 a metre either side on the K 90, 1.8 on the K 120) plus the five
// judges' style points (the highest and lowest dropped); the mark is the two jumps together.
import Phaser from 'phaser';
import { t, hudChip, type HudChip } from '@core';
import { THREE } from '@core/three';
import { SportEvent, chipRow, Countdown, judgeCards } from './base';
import { JUMP_TUNE, HILLS, G, takeOff, flyStep, stylePoints, styleSum, type Flight, type Hill } from '../physics';
import { jumpPoint, type Jump } from '../venue';
import { roundMark, type EventId } from '../scoring';
import { metres, num } from '../strings';
import type { PadButton } from '../pad';
import { L, cy } from '../layout';
import { celebrate, type Athlete } from '../athlete';
import type { Shot } from '../portraits';
import { JUDGE_COLOR } from '../callouts';

/** Jumping skis: long, so they read in the crouch on the in-run. */
const SKI_LEN = 2.45;
/** The ghost's lane beside the player (online). */
const GHOST_Z = 2.6;

type Stage = 'gate' | 'inrun' | 'flight' | 'landed' | 'between' | 'done';
const STAGES: Stage[] = ['gate', 'inrun', 'flight', 'landed', 'between', 'done'];

/** The balance needle. */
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

/** The cross-wind: an arrow the way it blows (its length the strength) and the speed in m/s. */
class WindChip {
  readonly root: HudChip;
  private g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    const slot = scene.add.container(0, 0).setData('chipWidth', 54);
    this.g = scene.add.graphics();
    slot.add(this.g).setScrollFactor(0, 0, true);
    this.root = hudChip(scene, x, y, { align: 'center', label: t('wind'), text: '0.0', items: [slot], minWidth: 170 });
  }

  /** `w` −1..1: + blows to the right (pushes the balance right). */
  draw(w: number): void {
    const g = this.g, k = Math.min(1, Math.abs(w)), dir = w >= 0 ? 1 : -1;
    g.clear();
    const col = k > 0.7 ? 0xff9a7a : k > 0.35 ? 0xffd23f : 0x7dff9a;
    const len = 10 + 14 * k;
    g.lineStyle(5, col, 1).lineBetween(-dir * len, 0, dir * len, 0);
    g.fillStyle(col, 1).fillTriangle(dir * (len + 9), 0, dir * (len - 3), -9, dir * (len - 3), 9);
    this.root.setText(t('ms', { v: num(k * 4.2, 1) }));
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
  private wind = 0;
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
  private windChip!: WindChip;
  private speedChip!: HudChip;
  private judgeRow: Phaser.GameObjects.Container | null = null;
  private ghostPitch = 0;

  private get tune() {
    return this.easy ? JUMP_TUNE.easy : JUMP_TUNE.normal;
  }

  private get hill(): Hill {
    return HILLS[Math.min(1, this.n)];
  }

  private get venue(): Jump {
    return this.s.venues.jump(Math.min(1, this.n));
  }

  buttons(): PadButton[] {
    return [
      { id: 'L', icon: 'left', x: L().padL, y: L().padY, keys: ['ArrowLeft', 'KeyA'] },
      { id: 'R', icon: 'right', x: L().padL2, y: L().padY, keys: ['ArrowRight', 'KeyD'] },
      { id: 'A', icon: 'drop', x: L().padR, y: L().padY, keys: ['Space', 'ArrowDown', 'KeyS'] },
    ];
  }

  picture(): Shot {
    return { clip: 'static', at: 0, yaw: 0.25, pose: 'fly', pitch: 1.05, skis: true, skiLen: SKI_LEN };
  }

  setup(): void {
    this.toHill(0);
    const s = this.s, j = this.venue, h = this.hill, g = h.inrunAt(0);
    const b = behindTop(h, -7 * (L().land ? 1 : 1.3));
    s.cut(jumpPoint(j, b.x, b.y + 3.4, 1.4), jumpPoint(j, g.x + 9, g.y - 4, 0.3));
    s.fov(50, true);
  }

  /** Into hill n's venue: the jumper (and the online ghost) on skis at the gate. */
  private toHill(n: number): void {
    const s = this.s;
    this.n = n;
    s.useVenue(this.venue);
    s.entrants.forEach((e, i) => {
      const a = e.athlete;
      a.root.visible = i === 0 || (s.online && i === 1);
      a.wearSkis(true, e.color, SKI_LEN);
      a.skiV(0, 0);
      if (s.online && i === 1) a.setGhost(true);
    });
    this.toGate();
  }

  private toGate(): void {
    const me = this.s.entrants[0].athlete, h = this.hill;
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
    me.showMarks(false);
    this.placeOnRun(me, 0, 0);
    me.skiGround = h.inrunAngle;
    // this jump's wind: how gusty the cross-wind is (the first gust comes at once)
    this.wind = 0.75 + this.s.rand() * 0.5;
    this.gustT = 0;
  }

  idle(): void {
    const j = this.venue, h = this.hill, g = h.inrunAt(0);
    const b = behindTop(h, -7 * (L().land ? 1 : 1.3));
    this.s.camTo(jumpPoint(j, b.x, b.y + 3.4, 1.4), jumpPoint(j, g.x + 9, g.y - 4, 0.3), 0.6);
  }

  begin(): void {
    const s = this.s, land = L().land;
    this.count = new Countdown(s);
    this.count.begin();
    this.gauge = new AirGauge(s, L().cx, L().meterY);
    this.speedChip = hudChip(s, L().cx - (land ? 100 : 105), L().meterY - 70, { align: 'center', label: t('speed'), text: t('kmh', { v: '0' }), minWidth: 150 });
    this.windChip = new WindChip(s, L().cx + (land ? 110 : 115), L().meterY - 70);
    s.ui.add([this.gauge.root, this.speedChip, this.windChip.root]);
    this.gauge.draw(null, false);
    this.windChip.draw(0);
    s.showBoard(t('toBeat'), [1, 2, 3]);
    this.callJump();
  }

  private callJump(): void {
    this.s.call(`${t('jumpN', { n: this.n + 1 })} · K ${this.hill.K}`, '#ffffff', { y: cy(170), size: 40, hold: 1400 });
  }

  myMark(): number | undefined {
    return this.mark;
  }

  /** Venue position on the in-run, d metres from the gate (z across). */
  private placeOnRun(a: Athlete, d: number, z: number): void {
    const p = this.hill.inrunAt(Math.min(d, this.hill.lip));
    a.root.position.copy(jumpPoint(this.venue, p.x, p.y, z));
    a.face(0);
  }

  /** The in-run's slope under d (radians, falling ahead). */
  private runSlope(d: number): number {
    const h = this.hill;
    if (d >= h.spec.inrunLen) return -h.tableAngle;
    // the curve into the table: the last 14 m blend from the in-run's slope to the table's
    const k = Phaser.Math.Clamp((d - (h.spec.inrunLen - 14)) / 14, 0, 1);
    return h.inrunAngle + (-h.tableAngle - h.inrunAngle) * k * k * (3 - 2 * k);
  }

  private updateWind(dt: number): void {
    const s = this.s, tn = this.tune;
    this.gustT -= dt;
    if (this.gustT <= 0) { this.gustT = 0.4 + s.rand() * 0.5; this.gust = (s.rand() * 2 - 1) * tn.gust * this.wind; }
    this.windChip.draw(this.gust / (tn.gust * 1.25));
    const sock = this.venue.windsock.getObjectByName('sock');
    if (sock) {
      // the sock streams across the hill the way the wind blows, drooping when it drops
      const k = Math.min(1, Math.abs(this.gust) / tn.gust);
      sock.rotation.y += ((this.gust >= 0 ? Math.PI / 2 : -Math.PI / 2) - sock.rotation.y) * Math.min(1, dt * 3);
      sock.rotation.z += ((-0.9 + 0.85 * k) - sock.rotation.z) * Math.min(1, dt * 3);
    }
  }

  update(dt: number, rdt: number): void {
    const s = this.s, tn = this.tune, me = s.entrants[0].athlete, j = this.venue, h = this.hill;
    this.stageT += dt;
    chipRow([this.speedChip, this.windChip.root], L().cx);
    if (this.stage !== 'done' && this.stage !== 'between') this.updateWind(dt);
    if (this.stage === 'gate') {
      if (this.count.update(rdt)) { this.stage = 'inrun'; this.stageT = 0; s.pad.reset(); s.sfx('swish', { volume: 0.4 }); }
      this.camInrun();
      return;
    }
    if (this.stage === 'inrun') {
      // letting go of the crouch near the lip is the take-off (earlier it only stands up); the
      // release happened before this frame's step, so it is judged from where the jumper was then
      if (s.auto) {
        // the autopilot lets go on the exact step before the lip (a slow frame must not spoil it)
        const steps = Math.max(1, Math.ceil(dt / (1 / 120))), hh = dt / steps;
        for (let k = 0; k < steps; k++) {
          const lim = tn.vCrouch * h.speedK, slope = this.d < h.spec.inrunLen ? h.inrunAngle : -h.tableAngle;
          this.v += (G * Math.sin(slope) * (1 - Math.pow(this.v / lim, 3)) - 0.05) * hh;
          this.d += this.v * hh;
          const toLip = (h.lip - this.d) / Math.max(1, this.v);
          if (toLip <= 0.012) { this.takeOff(toLip); this.camInrun(); return; }
        }
        me.setPose('tuck', 'static', 0.12);
        const rs = this.runSlope(this.d);
        me.pitch = rs * 0.85 + 0.75;
        me.skiGround = rs;
        this.placeOnRun(me, this.d, 0);
        this.speedChip.setText(t('kmh', { v: num(this.v * 3.6, 1) }));
        if (!this.slowed && this.d > h.lip - 9) { this.slowed = true; s.slowMo(0.3, 1400); }
        this.camInrun();
        return;
      }
      const rel = s.pad.released('A');
      if (rel && this.d > h.lip - 25) {
        this.takeOff((h.lip - this.d) / Math.max(1, this.v));
        this.camInrun();
        return;
      }
      this.crouched = s.pad.isDown('A');
      s.pad.pressed('A');
      const slope = this.d < h.spec.inrunLen ? h.inrunAngle : -h.tableAngle;
      const lim = (this.crouched ? tn.vCrouch : tn.vStand) * h.speedK;
      this.v += (G * Math.sin(slope) * (1 - Math.pow(this.v / lim, 3)) - 0.05) * dt;
      this.d += this.v * dt;
      const rs = this.runSlope(this.d);
      me.setPose(this.crouched ? 'tuck' : 'none', this.crouched ? 'static' : 'idle', 0.12);
      me.pitch = rs * 0.85 + (this.crouched ? 0.75 : 0.25);
      me.skiGround = rs;
      this.placeOnRun(me, this.d, 0);
      this.speedChip.setText(t('kmh', { v: num(this.v * 3.6, 1) }));
      // the skis hiss on the tracks
      if (this.v > 8 && Math.random() < dt * 8) s.emit(jumpPoint(j, this.hill.inrunAt(this.d).x - 0.6, this.hill.inrunAt(this.d).y + 0.05, 0), 1, [0xffffff, 0xdff4ff], { speed: 0.8, up: 0.4, life: 0.3, size: 0.06 });
      if (!this.slowed && this.d > h.lip - 9) { this.slowed = true; s.slowMo(0.3, 1400); }
      if (this.d >= h.lip) this.takeOff(-((this.d - h.lip) / Math.max(1, this.v)) - 0.3);
      this.camInrun();
      return;
    }
    if (this.stage === 'flight' && this.f) {
      const f = this.f;
      this.flyT += dt;
      let input = 0;
      if (s.pad.isDown('L')) input -= 1;
      if (s.pad.isDown('R')) input += 1;
      // + leans right (LEFT brings it back), − leans left
      const steps = Math.ceil(dt / (1 / 120));
      for (let k = 0; k < steps && f.y > h.y(f.x); k++) {
        const hh = dt / steps;
        const inp = s.auto ? (this.bal > 0.04 ? -1 : this.bal < -0.04 ? 1 : 0) : input;
        this.bal = Phaser.Math.Clamp(this.bal + (this.gust + tn.drift * this.bal + inp * tn.correct) * hh, -1.2, 1.2);
        this.wobble += Math.abs(this.bal) * hh;
        flyStep(f, Math.min(1, Math.abs(this.bal)), hh);
      }
      if (s.auto && this.teleT < 0) {
        // the autopilot's telemark, timed to the step: as if pressed 0.2 s before the touch-down
        const tl = this.timeToLand();
        if (tl < dt + 0.3) this.teleT = this.flyT + Math.max(0, tl - 0.2);
      }
      if (this.teleT >= 0 && this.flyT >= this.teleT && me.pose !== 'telemark') {
        me.setPose('telemark', 'static', 0.08);
        me.amount = 0.6;
      }
      if (s.pad.pressed('A') && this.teleT < 0) {
        this.teleT = this.flyT;
        me.setPose('telemark', 'static', 0.08);
        me.amount = 0.6;
      }
      me.roll = -this.bal * 0.5;
      if (this.teleT < 0 || this.flyT < this.teleT) {
        me.pitch = Phaser.Math.Linear(me.pitch, 1.05 + Math.min(0.3, this.flyT * 0.15), Math.min(1, dt * 4));
        me.skiV(0.3, 0.18 + Math.min(0.25, this.flyT * 0.1));
      } else {
        // getting ready to land: upright, skis together and level
        me.pitch = Phaser.Math.Linear(me.pitch, 0.35, Math.min(1, dt * 8));
        me.skiV(0, 0.05);
      }
      this.gauge.draw(this.bal, Math.abs(this.bal) > 0.64);
      this.x = f.x;
      this.y = f.y;
      me.root.position.copy(jumpPoint(j, f.x, f.y, 0));
      this.speedChip.setText(t('kmh', { v: num(Math.hypot(f.vx, f.vy) * 3.6, 1) }));
      if (f.y <= h.y(f.x)) this.land();
      this.camFlight(f.vx);
      return;
    }
    if (this.stage === 'landed') {
      // the outrun: slide on, brake to a stop on the flat, a spray of snow from the skis
      const brake = this.x > h.end - 10 ? 7 : 1.2;
      this.v = Math.max(0, this.v - brake * dt + (this.x < h.end ? G * Math.sin(h.alpha(this.x)) * 0.6 * dt : 0));
      this.x = Math.min(this.x + this.v * dt, h.end + 70);
      this.y = h.y(this.x);
      me.root.position.copy(jumpPoint(j, this.x, this.y, 0));
      const slope = h.alpha(this.x);
      me.skiGround = this.landing === 'fall' ? null : slope;
      me.pitch = this.landing === 'fall' ? 0 : slope * 0.6 + (this.v > 3 ? 0.2 : 0);
      if (this.landing !== 'fall' && this.stageT > 1.1) me.setPose('none', this.v < 3 ? 'idle' : 'crouch', 0.3);
      if (this.landing !== 'fall' && this.v > 4 && this.x > h.end - 12) {
        // the braking turn sprays snow sideways
        s.emit(jumpPoint(j, this.x + 0.6, this.y + 0.1, -0.4), 2, [0xffffff, 0xe6f6ff], { speed: 3, up: 1.4, life: 0.5, size: 0.12 });
        me.face(-0.45 * Math.min(1, (this.x - h.end + 12) / 8));
      }
      if (this.landing !== 'fall' && this.v < 1) {
        if (this.n === 1) celebrate(me, this.stageT, false);
        else me.setPose('wave', 'idle', 0.3);
      }
      this.camOutrun();
      if (this.v <= 0.2 && this.stageT > 3.2) this.afterJump();
      return;
    }
    if (this.stage === 'between') {
      this.camOutrun();
      if (this.stageT > 1.4) {
        // over to the large hill
        this.judgeRow?.destroy();
        this.judgeRow = null;
        this.toHill(1);
        this.stageT = 0;
        this.count.begin();
        const b = behindTop(this.hill, -7 * (L().land ? 1 : 1.3)), g = this.hill.inrunAt(0);
        s.cut(jumpPoint(this.venue, b.x - 3, b.y + 5, 3), jumpPoint(this.venue, g.x + 9, g.y - 4, 0.3));
        this.callJump();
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
    this.f = takeOff(this.hill, this.v, q);
    this.stage = 'flight';
    this.stageT = 0;
    this.flyT = 0;
    this.bal = (s.rand() - 0.5) * 0.2;
    me.setPose('fly', 'static', 0.1);
    me.skiV(0.1, 0.1);
    me.showMarks(false);
    s.popAt(new THREE.Vector3(0, this.venue.lipY + 2.6, 0), t(j), JUDGE_COLOR[j], 26);
    s.sfx('jump', { volume: 0.6 });
    s.sfx('wind', { volume: 0.35 });
    s.cheer(0.4, false);
    s.emit(jumpPoint(this.venue, 0, 0.1, 0), 18, [0xffffff, 0xdff4ff], { speed: 3, up: 1.5, life: 0.7, size: 0.14 });
    if (j === 'perfect') s.flash(0xffffff, 0.2);
  }

  /** Seconds of flight left at the current balance (for the autopilot's telemark). */
  private timeToLand(): number {
    if (!this.f) return 0;
    const f = { ...this.f }, h = this.hill;
    let tt = 0;
    while (f.y > h.y(f.x) && tt < 6) { flyStep(f, Math.min(1, Math.abs(this.bal)), 1 / 60); tt += 1 / 60; }
    return tt;
  }

  private land(): void {
    const s = this.s, tn = this.tune, me = s.entrants[0].athlete, f = this.f!, h = this.hill;
    const before = this.teleT < 0 ? -1 : this.flyT - this.teleT;
    const [tp, tg, tl] = tn.telemark;
    this.landing = Math.abs(this.bal) > 0.82 ? 'fall'
      : before >= tp && before <= tg ? 'telemark'
        : before > tg && before <= tl ? 'good' : 'flat';
    this.dist = Math.round(h.s(f.x) * 2) / 2;
    const judges = stylePoints(Math.min(2, this.wobble / Math.max(0.5, this.flyT)) * 1.6, this.landing, s.rand);
    const style = styleSum(judges);
    const dp = h.distancePoints(this.dist);
    const pts = Math.round((dp + style) * 10) / 10;
    this.points.push(pts);
    this.total = Math.round(this.points.reduce((a, b) => a + b, 0) * 10) / 10;
    this.stage = 'landed';
    this.stageT = 0;
    this.v = Math.hypot(f.vx, f.vy) * 0.8;
    this.x = f.x;
    me.roll = 0;
    me.skiV(0, 0);
    me.skiGround = h.alpha(f.x);
    if (this.landing === 'fall') {
      me.setPose('none', 'die');
      me.skiGround = null;
      s.sfx('thud', { volume: 0.7 });
      s.shake(0.012, 350);
      this.v *= 0.4;
    } else {
      // the telemark: one ski ahead of the other, knees bent, arms out (a flat landing: barely)
      me.setPose('telemark', 'static');
      me.amount = this.landing === 'telemark' ? 1 : this.landing === 'good' ? 0.6 : 0.2;
      me.pitch = 0.3;
      s.sfx('land', { volume: 0.7 });
      s.shake(this.landing === 'telemark' ? 0.004 : 0.008, 160);
    }
    s.slowMo(0.35, 900);
    const at = jumpPoint(this.venue, f.x, f.y + 0.1, 0);
    s.emit(at, 34, [0xffffff, 0xe6f6ff, 0xcfe6ff], { speed: 4.5, up: 2.6, life: 1.0, size: 0.17 });
    s.emit(at.clone().add(new THREE.Vector3(1.2, 0, 0)), 14, [0xffffff], { speed: 2.2, up: 3.2, life: 1.2, size: 0.22 });
    const big = this.dist >= h.K;
    s.cheer(big ? 1 : 0.5, big);
    const kDiff = this.dist - h.K;
    const call = this.landing === 'telemark' ? t('telemark') : this.landing === 'fall' ? t('fell') : this.landing === 'good' ? t('good') : t('flat');
    s.call(metres(this.dist), big ? '#ffd23f' : '#ffffff', { size: 66, hold: 1300 });
    s.time.delayedCall(450, () => this.s.call(`${call}  ·  K ${kDiff >= 0 ? '+' : '−'}${num(Math.abs(kDiff), 1)}`, this.landing === 'telemark' ? '#7dff9a' : this.landing === 'fall' ? '#ff6b4a' : '#ffffff', { y: cy(330), size: 34, hold: 1100 }));
    s.time.delayedCall(1700, () => this.showJudges(judges, dp, style, pts));
    this.gauge.draw(null, false);
    s.eventHud(t('pts', { n: num(this.total, 1) }));
  }

  /**
   * The five judges' marks in a row of cards under the distance (the highest and the lowest
   * dimmed: they do not count), then distance + style = the jump's points.
   */
  private showJudges(judges: number[], dp: number, style: number, pts: number): void {
    const s = this.s;
    if (s.phase !== 'event') return;
    const sorted = judges.map((v, i) => ({ v, i })).sort((a, b) => a.v - b.v);
    const drop = new Set([sorted[0].i, sorted[4].i]);
    this.judgeRow?.destroy();
    this.judgeRow = judgeCards(s, cy(175), judges, drop, (v) => num(v, 1),
      `${metres(this.dist)}: ${num(dp, 1)} + ${t('style')} ${num(style, 1)} = ${t('pts', { n: num(pts, 1) })}`);
  }

  private afterJump(): void {
    this.stageT = 0;
    if (this.n >= 1) {
      this.stage = 'done';
      this.mark = roundMark('jump', this.total);
    } else this.stage = 'between';
  }

  // ---------------------------------------------------------------- cameras

  private camInrun(): void {
    const j = this.venue, h = this.hill, back = L().land ? 1 : 1.3;
    const p = h.inrunAt(Math.min(this.d, h.lip));
    if (this.d > h.lip - 12) {
      // the lip from the side: the take-off in slow motion
      this.s.camTo(jumpPoint(j, p.x + 2, p.y + 2.2, 8.5 * back), jumpPoint(j, p.x + 3, p.y + 0.4, 0), 6);
      return;
    }
    if (this.stage === 'gate') {
      // at the gate: behind and above, down the in-run to the hill
      const a = h.inrunAt(10), b = behindTop(h, -7 * back);
      this.s.camTo(jumpPoint(j, b.x, b.y + 2.8 * back, 1.6), jumpPoint(j, a.x, a.y - 1.2, 0), 1.5);
      return;
    }
    // down the in-run: from the side and a little behind, low, so the crouch and the long skis
    // show in profile against the track, the hill opening up ahead
    const a = h.inrunAt(Math.min(h.lip, this.d + 8)), bd = this.d - 3 * back;
    const b = bd >= 0 ? h.inrunAt(bd) : behindTop(h, bd);
    this.s.camTo(jumpPoint(j, b.x, b.y + 2.3 * back, 3.3 * back), jumpPoint(j, a.x, a.y - 0.2, 0.2), 7);
  }

  private camFlight(vx = 25): void {
    // from the side and above, led by the speed; the landing hill comes up under the jumper
    const j = this.venue, back = L().land ? 1 : 1.1, lead = vx / 9;
    const k = Math.min(1, this.flyT / 0.8);
    const x = this.x + lead, y = this.y - lead * 0.45;
    const side = (10 + 5 * k) * back;
    this.s.camTo(jumpPoint(j, x - 4 + k, y + 3 - 0.5 * k, side), jumpPoint(j, x + 3, y - 1.6, 0), 9);
  }

  private camOutrun(): void {
    const j = this.venue, h = this.hill, back = L().land ? 1 : 1.3;
    // from the side and a little ahead, down the outrun with the jumper
    const lead = this.v / 8, cx = this.x + lead + 2, lx = this.x + lead;
    this.s.camTo(jumpPoint(j, cx, h.y(cx) + 2.4, 10 * back), jumpPoint(j, lx, h.y(lx) + 0.9, 0), this.stage === 'landed' && this.stageT < 0.6 ? 12 : 6);
  }

  // ---------------------------------------------------------------- online, autopilot

  netState(): number[] {
    const me = this.s.entrants[0].athlete, h = this.hill;
    const p = this.stage === 'inrun' || this.stage === 'gate' ? h.inrunAt(Math.min(this.d, h.lip)) : { x: this.x, y: this.y };
    const r = (v: number) => Math.round(v * 100) / 100;
    return [r(p.x), r(p.y), r(me.pitch), r(this.bal), STAGES.indexOf(this.stage), this.landing === 'fall' ? 1 : 0, this.stage === 'between' ? -1 : this.n];
  }

  showPeer(p: number[] | null, dt: number): void {
    const s = this.s;
    if (!s.online) return;
    const a = s.entrants[1].athlete, j = this.venue;
    // the ghost is drawn only while both are on the same hill
    if (!p || (p[6] ?? 0) !== this.n || this.stage === 'between') {
      a.root.visible = false;
      return;
    }
    if (a.root.parent !== j.group) j.group.add(a.root);
    a.root.visible = true;
    const [x, y, pitch, bal, st, fell] = p;
    const stage = STAGES[Math.round(st)] ?? 'gate';
    a.root.position.copy(jumpPoint(j, x, y, GHOST_Z));
    a.face(0);
    this.ghostPitch += (pitch - this.ghostPitch) * Math.min(1, dt * 8);
    a.pitch = this.ghostPitch;
    a.roll = -bal * 0.5;
    if (stage === 'flight') { a.setPose('fly', 'static'); a.skiV(0.3, 0.25); }
    else if (stage === 'landed' && fell) { a.setPose('none', 'die'); a.skiGround = null; }
    else if (stage === 'landed' || stage === 'done') { a.setPose('none', 'idle'); a.skiGround = this.hill.alpha(x); a.roll = 0; }
    else { a.setPose('tuck', 'static'); a.skiGround = x < -2 ? this.hill.inrunAngle : -this.hill.tableAngle; }
  }

  /** Autopilot: crouched down the in-run, a clean take-off, balance held, a telemark. */
  bot(): void {
    const s = this.s, pad = s.pad, h = this.hill;
    if (this.stage === 'inrun') {
      const toLip = (h.lip - this.d) / Math.max(1, this.v);
      pad.botHold('A', toLip > 0.02);
    } else if (this.stage === 'flight') {
      // the balance and the telemark are steered step by step in update (s.auto)
      pad.botHold('L', this.bal > 0.05);
      pad.botHold('R', this.bal < -0.05);
    } else {
      pad.botHold('L', false);
      pad.botHold('R', false);
      if (this.stage === 'gate') pad.botHold('A', true);
    }
  }

  cleanup(): void {
    this.judgeRow?.destroy();
    this.judgeRow = null;
    for (const e of this.s.entrants) {
      e.athlete.wearSkis(false);
      e.athlete.skiGround = null;
      e.athlete.setGhost(false);
      e.athlete.roll = 0;
    }
    this.s.eventHud('');
  }
}

/** A point d metres (d < 0) back up the line of the in-run from its top: camera room behind it. */
function behindTop(h: Hill, d: number): { x: number; y: number } {
  const a = h.inrunAt(0), b = h.inrunAt(1);
  return { x: a.x + (b.x - a.x) * d, y: a.y + (b.y - a.y) * d };
}
