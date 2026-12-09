// Snowboard halfpipe: two runs down the pipe at dusk, the better run counts. Drop in from the
// right deck, then pump: hold the side of the wall you are riding up (RIGHT on the right wall,
// LEFT on the left one) and let go on the way down, so every hit goes higher. On the lip the
// trick is chosen: keep holding the same side for a grab, switch to the other side to spin
// (180° more for every half turn held). Let go before touching down: a spin finishes its half turn
// on its own, a grab must be released; landing still turning or still holding is sketchy, landing
// well short of the half turn is a fall. Five judges score the run (amplitude, difficulty, variety,
// landings) from 0 to 100; their average is the run's score.
import Phaser from 'phaser';
import { t, hudChip, type HudChip } from '@core';
import { THREE } from '@core/three';
import { SportEvent, chipRow, Countdown, judgeCards } from './base';
import {
  PIPE_TUNE, PIPE_LEN, PIPE_P, PIPE_FLAT, PIPE_LIP_Z, PIPE_R, pipeAt, rideStep, airHeight, timeToLand, hitScore, judgeRun,
  type Rider, type Hit,
} from '../physics';
import { pipePoint, pipeSurf, PIPE_OUT } from '../venue';
import { roundMark, type EventId } from '../scoring';
import { num, ordinal } from '../strings';
import type { PadButton } from '../pad';
import { L, cy } from '../layout';
import { celebrate, type Athlete } from '../athlete';
import type { Shot } from '../portraits';

type Stage = 'wait' | 'ride' | 'out' | 'between' | 'done';
const STAGES: Stage[] = ['wait', 'ride', 'out', 'between', 'done'];
/** The autopilot's trick plan (degrees per hit). */
const PLAN = [540, 720, 360, 900, 720, 540, 1080];
/** Where a run's ride-out stops (past the pipe's end, in the finish area). */
const STOP_X = PIPE_OUT + 16;

export class Pipe extends SportEvent {
  readonly id: EventId = 'pipe';
  resultDelay = 1500;
  private stage: Stage = 'wait';
  private count!: Countdown;
  private run = 0;
  private scores: number[] = [];
  private r: Rider = { x: 0, vx: 4, p: PIPE_P, w: 0, air: false, h: 0, vy: 0 };
  private stageT = 0;
  private raceT = 0;
  /** In the air: the spin so far (degrees), spinning (the other side held), the grab's time, the top height. */
  private spin = 0;
  private spinning = false;
  private grab = 0;
  private grabbing = false;
  private top = 0;
  private airSide = 1;
  private hits: Hit[] = [];
  private seen = new Set<string>();
  private fell = false;
  private fallT = 0;
  private yaw = 0;
  private outV = 0;
  private outP = 0;
  private mark: number | undefined = undefined;
  private airChip!: HudChip;
  private trickChip!: HudChip;
  private runChip!: HudChip;
  private judgeRow: Phaser.GameObjects.Container | null = null;
  private pumpFlash = 0;
  private botTarget = 0;
  private botN = 0;
  private ghostYaw = 0;

  private get tune() {
    return this.easy ? PIPE_TUNE.easy : PIPE_TUNE.normal;
  }

  buttons(): PadButton[] {
    return [
      { id: 'L', icon: 'left', x: L().padL, y: L().padY, keys: ['ArrowLeft', 'KeyA'] },
      { id: 'R', icon: 'right', x: L().padR, y: L().padY, keys: ['ArrowRight', 'KeyD'] },
    ];
  }

  picture(): Shot {
    return { clip: 'static', at: 0, yaw: 0.9, pose: 'grab', pitch: 0, board: true };
  }

  setup(): void {
    const s = this.s;
    s.useVenue(s.venues.pipe);
    s.entrants.forEach((e, i) => {
      const a = e.athlete;
      a.root.visible = i === 0;
      a.wearBoard(true, e.color);
      a.showMarks(false);
      a.root.rotation.order = 'XZY';
    });
    if (s.online) {
      const g = s.entrants[1].athlete;
      g.setGhost(true);
    }
    this.toTop();
    this.cutStart();
    s.fov(52, true);
  }

  /** The rider at the drop-in on the right deck, the board across the lip. */
  private toTop(): void {
    const me = this.s.player.athlete;
    this.r = { x: 0, vx: 3, p: PIPE_P, w: 0, air: false, h: 0, vy: 0 };
    this.stage = 'wait';
    this.stageT = 0;
    this.raceT = 0;
    this.hits = [];
    this.seen = new Set();
    this.fell = false;
    this.fallT = 0;
    this.spin = 0;
    this.spinning = false;
    this.grab = 0;
    this.grabbing = false;
    this.botN = 0;
    this.yaw = 0;
    me.lift = 0;
    me.setPose('ride', 'static');
    me.root.position.copy(pipePoint(0, PIPE_P, 0)).add(new THREE.Vector3(0, 0, 0.6));
    me.root.rotation.set(0, 0, 0);
    // on the deck facing down the pipe's length, the board across it
    me.face(0);
  }

  private cutStart(): void {
    const back = L().land ? 1 : 1.3;
    const p = pipePoint(0, PIPE_P, 0);
    this.s.cut(new THREE.Vector3(p.x - 6 * back, p.y + 2.4, p.z - 3.5 * back), new THREE.Vector3(p.x + 6, p.y - 1.5, 0));
  }

  idle(): void {
    const back = L().land ? 1 : 1.3, p = pipePoint(0, PIPE_P, 0);
    this.s.camTo(new THREE.Vector3(p.x - 5.5 * back, p.y + 2.2, p.z - 4 * back), new THREE.Vector3(p.x + 6, p.y - 1.5, 0), 0.4);
  }

  begin(): void {
    const s = this.s, land = L().land;
    this.count = new Countdown(s);
    this.count.begin();
    this.airChip = hudChip(s, land ? L().cx - 130 : L().cx - 125, L().meterY, { align: 'center', label: t('air'), text: '—', minWidth: 150 });
    this.trickChip = hudChip(s, land ? L().cx + 60 : L().cx + 75, L().meterY, { align: 'center', label: t('trick'), text: '—', minWidth: 170 });
    this.runChip = hudChip(s, land ? L().cx + 250 : L().cx, land ? L().meterY : L().meterY - 70, { align: 'center', label: t('run'), text: '1/2', minWidth: 110 });
    s.ui.add([this.airChip, this.trickChip, this.runChip]);
    s.showBoard(t('toBeat'), [1, 2, 3]);
    s.eventHud(t('pts', { n: '0' }));
    this.callRun();
  }

  private callRun(): void {
    this.s.call(`${t('runN', { n: this.run + 1 })} / 2`, '#ffffff', { y: cy(170), size: 40, hold: 1400 });
  }

  myMark(): number | undefined {
    return this.mark;
  }

  boardMark(i: number, best: number | undefined): number | undefined {
    if (!this.s.entrants[i].peer) return best;
    // the opponent: their best run so far
    const fin = this.s.peerMark('pipe');
    return fin !== undefined ? fin : this.s.peerRunMark('pipe');
  }

  /** The side held: +1 RIGHT (the +z wall), −1 LEFT, 0 none (both held: none). */
  private held(): number {
    const l = this.s.pad.isDown('L'), r = this.s.pad.isDown('R');
    return l === r ? 0 : r ? 1 : -1;
  }

  update(dt: number, rdt: number): void {
    const s = this.s, me = s.player.athlete, r = this.r, tn = this.tune;
    this.stageT += dt;
    chipRow(L().land ? [this.airChip, this.trickChip, this.runChip] : [this.airChip, this.trickChip], L().cx);
    this.pumpFlash = Math.max(0, this.pumpFlash - dt * 3);
    if (this.stage === 'wait') {
      if (this.count.update(rdt)) {
        this.stage = 'ride';
        this.stageT = 0;
        this.r.w = -6.4;
        s.pad.reset();
        s.sfx('swish', { volume: 0.5 });
        s.cheer(0.5, false);
      }
      this.idle();
      return;
    }
    if (this.stage === 'between') {
      if (this.stageT > 3) {
        this.judgeRow?.destroy();
        this.judgeRow = null;
        this.run = 1;
        this.toTop();
        this.count.begin();
        this.cutStart();
        this.runChip.setText('2/2');
        this.airChip.setText('—');
        this.trickChip.setText('—');
        this.callRun();
      }
      return;
    }
    if (this.stage === 'ride') {
      this.raceT += dt;
      // taps are not used here (the held side is): drop any queued ones
      while (s.pad.pressed('L') || s.pad.pressed('R')) continue;
      // the ride in small steps (a slow frame never skips a lip or a landing); the autopilot
      // decides on every step
      const steps = Math.max(1, Math.ceil(dt / (1 / 90)));
      const h = dt / steps;
      for (let k = 0; k < steps && this.stage === 'ride'; k++) {
        this.rideTick(s.auto ? this.botSide() : this.held(), h);
        if (r.x >= PIPE_LEN && !r.air && this.fallT <= 0) break;
      }
      if (r.air) {
        me.setPose(this.grabbing ? 'grab' : 'ride', 'static', 0.08);
        this.trickChip.setText(this.trickText(this.spin, this.grab));
      } else if (this.fallT <= 0) {
        me.setPose('ride', 'static');
        me.phase = this.pumpFlash > 0.9 ? 1 : 0;
      }
      if (r.x >= PIPE_LEN && !r.air && this.fallT <= 0) this.endRun();
      this.placeRider(me, r, dt);
      s.eventHud(t('pts', { n: num(this.runSoFar(), 1) }));
      this.camera(dt);
      return;
    }
    // the ride-out: into the middle, slowing to a stop in the finish area
    if (this.stage === 'out' || this.stage === 'done') {
      this.outV = Math.max(0, this.outV - 2.2 * dt);
      r.x = Math.min(STOP_X, r.x + this.outV * dt);
      this.outP += (0 - this.outP) * Math.min(1, dt * 1.5);
      r.p = this.outP;
      const me2 = me;
      me2.root.position.copy(pipePoint(r.x, r.p, 0));
      me2.root.rotation.set(0, 0, 0);
      if (this.outV > 0.3) {
        this.yaw = turnTo(this.yaw, Math.PI / 2, dt * 3);
        me2.face(this.yaw);
        me2.setPose('ride', 'static', 0.2);
        if (Math.random() < 0.5 && this.outV > 2) s.emit(pipePoint(r.x + 0.3, r.p, 0.05), 2, [0xffffff, 0xe6f6ff], { speed: 2.2, up: 1.1, life: 0.45, size: 0.1 });
      } else {
        // stopped: turned half to the finish stands, half to the camera; a cheer for a leading
        // run, a wave otherwise
        this.yaw = turnTo(this.yaw, Math.PI / 3, dt * 3);
        me2.face(this.yaw);
        if (this.leading()) { me2.setPose('none'); celebrate(me2, this.stageT, false); }
        else me2.setPose('wave', 'idle', 0.3);
      }
      this.camOut();
      if (this.stage === 'out' && this.stageT > 4.2) {
        if (this.run === 0) { this.stage = 'between'; this.stageT = 0; }
        else {
          this.stage = 'done';
          this.stageT = 0;
          this.mark = roundMark('pipe', Math.max(...this.scores.map((v) => (Number.isFinite(v) ? v : 0))));
          s.refreshBoard();
        }
      }
      if (this.stage === 'done' && this.stageT > 1 && (!s.online || s.peerMark('pipe') !== undefined || this.stageT > 25)) s.finishEvent();
    }
  }

  /** One step of the ride with `side` held (+1 RIGHT, −1 LEFT, 0 none). */
  private rideTick(side: number, dt: number): void {
    const r = this.r, tn = this.tune, me = this.s.player.athlete;
    const wall = Math.sign(r.p) || 1;
    if (this.fallT > 0) {
      // down after a fall: sliding to the flat, then up again
      this.fallT -= dt;
      rideStep(r, tn, 0, dt);
      if (Math.abs(r.p) > PIPE_FLAT) r.w -= Math.sign(r.p) * 6 * dt;
      r.w *= 1 - Math.min(1, dt * 1.5);
      if (this.fallT <= 0) {
        me.setPose('ride', 'static', 0.3);
        r.w = (Math.sign(r.p) || 1) * -3.5;
      }
      return;
    }
    if (!r.air) {
      const up = Math.abs(r.p) > PIPE_FLAT && Math.sign(r.w) === wall;
      if (up && side === wall) this.pumpFlash = 1;
      if (rideStep(r, tn, side, dt) === 'lip') this.takeOff(side);
      return;
    }
    // in the air: the trick
    this.top = Math.max(this.top, r.h);
    if (side === -this.airSide) this.spinning = true;
    else if (this.spinning) this.spinning = false;
    this.grabbing = side === this.airSide && !this.spinning && this.spin % 180 < 1;
    if (this.spinning || this.spin % 180 > 1) {
      const next = this.spinning ? Infinity : Math.ceil((this.spin + 0.001) / 180) * 180;
      this.spin = Math.min(next, this.spin + 360 * tn.spin * dt);
    }
    if (this.grabbing) this.grab += dt;
    if (rideStep(r, tn, 0, dt) === 'land') this.land();
  }

  /** The running score of the run (the hits so far, as the judges would see them). */
  private runSoFar(): number {
    return Math.min(99, this.hits.reduce((a, h) => a + h.score, 0) * 0.98);
  }

  private trickText(spin: number, grab: number): string {
    const parts: string[] = [];
    if (spin >= 180) parts.push(String(Math.floor(spin / 180) * 180));
    if (grab > 0.15) parts.push(t('grab'));
    return parts.length ? parts.join(' + ') : '—';
  }

  private takeOff(side: number): void {
    const s = this.s, r = this.r;
    this.airSide = Math.sign(r.p) || 1;
    this.spin = 0;
    this.grab = 0;
    this.top = 0;
    this.spinning = false;
    this.grabbing = false;
    // the trick starts with what is held: the other side spins at once
    if (side === -this.airSide) this.spinning = true;
    s.sfx('jump', { volume: 0.45, rate: 1.1 });
    s.emit(pipePoint(r.x, r.p, 0.1), 10, [0xffffff, 0xdff4ff], { speed: 2.4, up: 2.2, life: 0.6, size: 0.12 });
    const h = Math.max(0, airHeight(r));
    if (h > 3.5) s.cheer(0.4, false);
    this.botTarget = Math.round(PLAN[this.botN++ % PLAN.length] / 180) * 180;
  }

  private land(): void {
    const s = this.s, r = this.r, tn = this.tune, me = s.player.athlete;
    // how far the spin is from a whole half turn, and a grab still held
    const rest = this.spin % 180 < 0.5 ? 0 : 180 - (this.spin % 180);
    let landing: 'clean' | 'sketchy' | 'fall' = rest > 45 ? 'fall' : rest > tn.slack || this.grabbing ? 'sketchy' : 'clean';
    // still holding the spin at the touch-down: at best sketchy
    if (this.spinning && landing === 'clean') landing = 'sketchy';
    const done = Math.floor((this.spin + tn.slack) / 180) * 180;
    const hit = hitScore({ height: this.top, spin: done, grab: Math.min(this.grab, 0.9), landing }, this.seen);
    this.seen.add(hit.key);
    this.hits.push(hit);
    this.spin = done;
    this.spinning = false;
    this.grabbing = false;
    const at = pipePoint(r.x, r.p, 0.1);
    this.airChip.setText(`${num(this.top, 1)} m`);
    if (landing === 'fall') {
      this.fell = true;
      this.fallT = 1.6;
      me.setPose('none', 'die', 0.1);
      r.w *= 0.3;
      s.sfx('thud', { volume: 0.7 });
      s.shake(0.01, 300);
      s.emit(at, 26, [0xffffff, 0xe6f6ff], { speed: 3.5, up: 2, life: 0.8, size: 0.16 });
      s.call(t('fell'), '#ff6b4a', { y: cy(200), size: 44, hold: 900 });
      return;
    }
    s.sfx('land', { volume: 0.6 });
    s.emit(at, landing === 'clean' ? 12 : 20, [0xffffff, 0xe6f6ff], { speed: 2.8, up: 1.5, life: 0.6, size: 0.13 });
    if (landing === 'sketchy') s.shake(0.006, 150);
    const name = this.trickText(done, hit.grab);
    const good = hit.score >= 9;
    s.call(name === '—' ? t('straightAir') : name, good ? '#ffd23f' : '#ffffff', { y: cy(190), size: 40, hold: 800 });
    s.time.delayedCall(350, () => this.s.popAt(pipePoint(this.r.x, this.r.p, 2.4), `${landing === 'clean' ? t('clean') : t('sketchy')}  +${num(hit.score, 1)}`, landing === 'clean' ? '#7dff9a' : '#ffb35a', 26));
    if (good) s.cheer(0.8);
  }

  private endRun(): void {
    const s = this.s, me = s.player.athlete;
    const j = judgeRun(this.hits, this.fell, s.rand);
    this.scores[this.run] = j.score;
    if (this.run === 0) s.sendRunMark(j.score);
    this.stage = 'out';
    this.stageT = 0;
    this.outV = Math.max(4, this.r.vx);
    this.outP = this.r.p;
    me.lift = 0;
    s.pad.releaseAll();
    s.sfx('finish', { volume: 0.6 });
    s.eventHud(t('pts', { n: num(j.score, 2) }));
    s.time.delayedCall(700, () => {
      if (this.s.phase !== 'event') return;
      const best = Math.max(...this.scores.map((v) => (Number.isFinite(v) ? v : 0)));
      const sum = this.run === 1 ? `${t('runN', { n: 2 })} ${num(j.score, 2)}  ·  ${t('best')} ${num(best, 2)}` : `${t('runN', { n: 1 })} ${num(j.score, 2)}`;
      this.judgeRow?.destroy();
      this.judgeRow = judgeCards(this.s, cy(175), j.judges, new Set(), (v) => num(v, 2), sum, 3200);
      const lead = this.leading();
      this.s.cheer(lead ? 1 : 0.6);
      if (lead) this.s.time.delayedCall(900, () => this.s.call(ordinal(1), '#ffd23f', { y: cy(330), size: 48, hold: 1000 }));
    });
    s.refreshBoard();
  }

  /** True when this player's best run beats every other entrant's mark known now. */
  private leading(): boolean {
    const s = this.s;
    const best = Math.max(-1, ...this.scores.map((v) => (Number.isFinite(v) ? v : -1)));
    if (best < 0) return false;
    const rivals = s.rivalMarks('pipe');
    const others = [1, 2, 3].map((i) => {
      const e = s.entrants[i];
      if (!e) return NaN;
      return e.peer ? s.peerMark('pipe') ?? s.peerRunMark('pipe') ?? NaN : rivals[i];
    });
    return others.every((o) => Number.isNaN(o) || o < best);
  }

  // ---------------------------------------------------------------- drawing

  /** The rider on the wall (stood out from it), in the air (upright above the lip), turned with the run. */
  private placeRider(a: Athlete, r: Rider, dt: number): void {
    const wall = Math.sign(r.p) || 1;
    if (r.air) {
      const z = wall * (PIPE_LIP_Z - 0.25);
      a.root.position.set(r.x, pipeSurf(r.x) + PIPE_R + r.h, z);
      a.root.rotation.x += (0 - a.root.rotation.x) * Math.min(1, dt * 8);
      a.root.rotation.z = 0;
      // the spin turns the body; a grab tucks it
      a.face(this.yaw + (this.spin * Math.PI / 180) * -wall);
      a.lift = 0;
      return;
    }
    const at = pipeAt(r.p);
    a.root.position.copy(pipePoint(r.x, r.p, 0));
    const lean = Math.max(-1.2, Math.min(1.2, at.ang));
    a.root.rotation.x = -lean;
    a.root.rotation.z = 0;
    // the board along the way it slides (down the pipe and across it), smoothly turned
    const dz = r.w * Math.cos(at.ang), dx = r.vx;
    const travel = Math.atan2(dz, dx);
    if (this.fallT > 0) { a.face(this.yaw); return; }
    // after a spin, the turn lands where the spin left it: carry on from there
    if (this.spin > 0) { this.yaw += (this.spin * Math.PI / 180) * -wall; this.spin = 0; }
    this.yaw = turnTo(this.yaw, travel + Math.PI / 2, dt * 7);
    a.face(this.yaw);
    // spray off the edge on the walls at speed
    if (Math.abs(r.w) > 5 && Math.abs(r.p) > PIPE_FLAT && Math.random() < 0.35) {
      this.s.emit(pipePoint(r.x, r.p, 0.05), 2, [0xffffff, 0xe6f6ff], { speed: 1.6, up: 0.9, life: 0.4, size: 0.09 });
    }
  }

  private camera(_dt: number): void {
    const s = this.s, r = this.r, back = L().land ? 1 : 1.35;
    // behind and above, looking down the pipe: both walls in view, shifted to the rider's side
    // (the narrow portrait view follows the rider further across, so a hit over the lip stays in
    // frame and clear of the TO BEAT chips; both look up with a big air)
    const land = L().land, z = pipeAt(r.p).z, up = r.air ? Math.max(0, r.h) : 0;
    const cx = r.x - 8.5 * back;
    const camY = pipeSurf(cx) + PIPE_R + 3 * back + up * 0.35;
    const lookX = r.x + 5;
    const lookY = pipeSurf(lookX) + Math.min(PIPE_R + 3.5, (r.air ? PIPE_R + up * 0.75 : pipeAt(r.p).y) + 0.8);
    s.camTo(new THREE.Vector3(cx, camY, z * (land ? 0.4 : 0.55)), new THREE.Vector3(lookX, lookY, z * (land ? 0.62 : 0.85)), 4);
    s.fov(56);
  }

  private camOut(): void {
    const s = this.s, r = this.r, back = L().land ? 1 : 1.3;
    const ax = Math.min(r.x, STOP_X);
    // high on the right deck, ahead of the rider: the camera swings over the pipe, never through them
    s.camTo(new THREE.Vector3(ax + 5 * back, pipeSurf(ax) + 5.2, 8.5), new THREE.Vector3(ax - 0.5, pipeSurf(ax) + 1.7, r.p * 0.4), 1.8);
    s.fov(50);
  }

  // ---------------------------------------------------------------- online, autopilot

  netState(): number[] {
    const r = this.r, q = (v: number) => Math.round(v * 100) / 100;
    const me = this.s.player.athlete;
    return [q(r.x), q(r.p), q(r.air ? r.h : 0), q(me.yaw), STAGES.indexOf(this.stage), this.run, r.air ? 1 : 0, this.grabbing ? 1 : 0];
  }

  showPeer(p: number[] | null, dt: number): void {
    const s = this.s;
    if (!s.online) return;
    const a = s.entrants[1].athlete;
    const stage = p ? STAGES[Math.round(p[4])] ?? 'wait' : 'wait';
    if (!p || Math.round(p[5] ?? 0) !== this.run || stage === 'between' || this.stage === 'between') {
      a.root.visible = false;
      return;
    }
    const [x, pp, h, yaw, , , air, grab] = p;
    // a rider just behind ours would sit between the camera and them: hidden there
    a.root.visible = this.stage !== 'ride' || x > this.r.x - 1.5;
    const wall = Math.sign(pp) || 1;
    if (air > 0.5) {
      a.root.position.set(x, pipeSurf(x) + PIPE_R + h, wall * (PIPE_LIP_Z - 0.25));
      a.root.rotation.set(0, 0, 0);
    } else {
      a.root.position.copy(pipePoint(x, pp, 0));
      a.root.rotation.set(-Math.max(-1.2, Math.min(1.2, pipeAt(pp).ang)), 0, 0);
    }
    this.ghostYaw = turnTo(this.ghostYaw, yaw, dt * 12);
    a.face(this.ghostYaw);
    a.setPose(grab > 0.5 ? 'grab' : 'ride', 'static', 0.1);
  }

  /** Autopilot: pumps every wall, a planned spin on each hit, released in time. */
  private botSide(): number {
    const r = this.r;
    const wall = Math.sign(r.p) || 1;
    if (!r.air) return Math.abs(r.p) > PIPE_FLAT && Math.sign(r.w) === wall ? wall : 0;
    const left = timeToLand(r);
    const need = (this.botTarget - this.spin) / (360 * this.tune.spin);
    if (this.spin < this.botTarget - 90 && left > need + 0.12) return -this.airSide;
    // the spin done: a grab, let go in time for a clean landing
    if (this.spin % 180 < 1 && !this.spinning && left > 0.3) return this.airSide;
    return 0;
  }

  bot(): void {
    // the decisions are taken step by step in update (botSide); the buttons only show them
    const pad = this.s.pad, side = this.stage === 'ride' ? this.botSide() : 0;
    pad.botHold('L', side === -1);
    pad.botHold('R', side === 1);
  }

  cleanup(): void {
    this.judgeRow?.destroy();
    this.judgeRow = null;
    for (const e of this.s.entrants) {
      const a = e.athlete;
      a.wearBoard(false);
      a.setGhost(false);
      a.root.rotation.set(0, 0, 0);
      a.lift = 0;
    }
    this.s.eventHud('');
  }
}

/** Turns an angle towards a target by at most `step`, the short way round. */
function turnTo(a: number, b: number, step: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + Math.max(-step, Math.min(step, d));
}
