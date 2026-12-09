// Curling: three stones at the house. Aim with LEFT / RIGHT (or drag) at a point in the house —
// the stone curls to the right as it slows, so aim left of the button — and press THROW as the
// weight bar passes the blue band (the weights that stop in the house). Then sweep: tapping in an
// even rhythm keeps the stone running and straighter. Each stone scores by its distance to the
// button (10 on it, nothing outside the house); the closest counts three times, the next twice,
// the last once (60 at most). Stones knock each other about.
import Phaser from 'phaser';
import { t, hudChip, HUD_MARGIN, HUD_GAP, HUD_ROW2_Y, type HudChip } from '@core';
import { THREE } from '@core/three';
import { SportEvent, Countdown, Cadence, effort } from './base';
import {
  CURL_TUNE, RELEASE_X, TEE_X, HOUSE_R, STONE_R, STONES, SHEET_HALF, weightSpeed, curlStep, stonePoints, curlScore, type Stone,
} from '../physics';
import { SHEET_Z, SHEET_X0 } from '../venue';
import { roundMark, type EventId } from '../scoring';
import { num } from '../strings';
import type { PadButton } from '../pad';
import { L, ly, cy } from '../layout';
import { celebrate } from '../athlete';
import { lambert, mesh } from '../look';
import type { Shot } from '../portraits';

type Stage = 'wait' | 'aim' | 'slide' | 'run' | 'settle' | 'done';
const STAGES: Stage[] = ['wait', 'aim', 'slide', 'run', 'settle', 'done'];
const AIM_MAX = 1.6;
const AUTO_THROW = 15;

/** A curling stone: grey granite, a band in the team colour, a handle. */
function makeStone(color: number): THREE.Group {
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(STONE_R * 0.92, STONE_R, 0.115, 20), lambert(0x8d939c), 'cast');
  body.position.y = 0.06;
  const band = mesh(new THREE.CylinderGeometry(STONE_R * 0.93, STONE_R * 0.93, 0.03, 20), lambert(color), 'none');
  band.position.y = 0.122;
  const handle = mesh(new THREE.BoxGeometry(0.2, 0.04, 0.05), lambert(color), 'cast');
  handle.position.set(-0.02, 0.15, 0);
  g.add(body, band, handle);
  return g;
}

function disposeGroup(g: THREE.Object3D): void {
  g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  });
  g.removeFromParent();
}

/** The weight bar with the band that stops in the house. */
class WeightBar {
  readonly root: HudChip;
  private g: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, x: number, y: number, private w: number, private band: [number, number]) {
    const slot = scene.add.container(0, 0).setData('chipWidth', w);
    this.g = scene.add.graphics();
    slot.add(this.g).setScrollFactor(0, 0, true);
    this.root = hudChip(scene, x, y, { align: 'center', label: t('weight'), items: [slot], height: 56 });
  }

  draw(v: number | null): void {
    const g = this.g, w = this.w, h = 20;
    g.clear();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
    g.fillStyle(0x3ee6ff, 0.5).fillRect(-w / 2 + w * this.band[0], -h / 2, w * (this.band[1] - this.band[0]), h);
    if (v === null) return;
    const x = -w / 2 + w * Phaser.Math.Clamp(v, 0, 1);
    g.fillStyle(0xffd23f, 1).fillRoundedRect(-w / 2, -h / 2 + 4, Math.max(8, x + w / 2), h - 8, 6);
    g.fillStyle(0xffffff, 1).fillRoundedRect(x - 4, -h / 2 - 6, 8, h + 12, 3);
  }
}

export class Curling extends SportEvent {
  readonly id: EventId = 'curling';
  resultDelay = 1400;
  private stage: Stage = 'wait';
  private count!: Countdown;
  private stones: Stone[] = [];
  private meshes: THREE.Group[] = [];
  private peerMeshes: THREE.Group[] = [];
  private n = 0;
  private aim = -0.8;
  private barT = 0;
  /** The autopilot's chosen weight for the next throw (tests only). */
  private botWeight: number | undefined;
  private weight = 0;
  private stageT = 0;
  private cad = new Cadence();
  private sweep = 0;
  private sweepPh = 0;
  private mark: number | undefined = undefined;
  private bar!: WeightBar;
  private stoneChip!: HudChip;
  private scoreChip!: HudChip;
  private aimRing!: THREE.Mesh;
  private aimLine!: THREE.Mesh;
  private band: [number, number] = [0.55, 0.75];
  private rival: number[] = [];
  private slideFrom = new THREE.Vector3();

  private get tune() {
    return this.easy ? CURL_TUNE.easy : CURL_TUNE.normal;
  }

  buttons(): PadButton[] {
    return [
      { id: 'L', icon: 'left', x: L().padL, y: L().padY, keys: ['ArrowLeft', 'KeyA'] },
      { id: 'R', icon: 'right', x: L().padL2, y: L().padY, keys: ['ArrowRight', 'KeyD'] },
      { id: 'A', icon: 'launch', x: L().padR, y: L().padY, keys: ['Space', 'ArrowUp', 'KeyW'] },
    ];
  }

  picture(): Shot {
    return { clip: 'pick-up', at: 0.55, yaw: 0.5, pose: 'sweep', phase: 0.6, pitch: 0.3, broom: true };
  }

  /** Venue position of a sheet point on sheet `sheet`. */
  private at(x: number, z: number, sheet = 0, y = 0): THREE.Vector3 {
    return new THREE.Vector3(SHEET_X0 + x, y, SHEET_Z[sheet] + z);
  }

  setup(): void {
    const s = this.s, rink = s.venues.rink.group;
    s.useVenue(rink);
    s.entrants.forEach((e, i) => { e.athlete.root.visible = i === 0 || (s.online && i === 1); });
    this.stones = [];
    this.meshes = [];
    for (let i = 0; i < STONES; i++) {
      const m = makeStone(s.player.color);
      m.position.copy(this.at(-1.2, -0.5 + i * 0.4 - 0.4, 0));
      rink.add(m);
      this.meshes.push(m);
      if (s.online) {
        const p = makeStone(s.entrants[1].color);
        p.position.copy(this.at(-1.2, -0.5 + i * 0.4 - 0.4, 1));
        rink.add(p);
        this.peerMeshes.push(p);
      }
    }
    // the aim: a ring in the house and a faint line to it
    this.aimRing = mesh(new THREE.RingGeometry(0.16, 0.24, 24), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.95, depthWrite: false }), 'none');
    this.aimRing.rotation.x = -Math.PI / 2;
    this.aimLine = mesh(new THREE.PlaneGeometry(1, 0.04), new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.45, depthWrite: false }), 'none');
    this.aimLine.rotation.order = 'YXZ';
    rink.add(this.aimRing, this.aimLine);
    this.aimRing.visible = this.aimLine.visible = false;
    const me = s.player.athlete;
    me.holdBroom(true);
    me.root.position.copy(this.at(-0.6, 0.6));
    me.face(0);
    me.setPose('none', 'idle');
    if (s.online) {
      const a = s.entrants[1].athlete;
      a.holdBroom(true);
      a.root.position.copy(this.at(-0.6, 0.6, 1));
      a.face(0);
      a.setPose('none', 'idle');
    }
    this.band = this.houseBand();
    s.cut(new THREE.Vector3(SHEET_X0 - 7, 2.6, 3.5), this.at(TEE_X * 0.5, 0, 0, 0.3));
    s.fov(40, true);
  }

  idle(): void {
    this.s.camTo(new THREE.Vector3(SHEET_X0 - 6.5, 2.4, 3.8), this.at(TEE_X * 0.5, 0, 0, 0.3), 0.4);
  }

  /** The weights (0..1) that stop the stone in the house without sweeping, aimed at the button. */
  private houseBand(): [number, number] {
    const tn = this.tune;
    let lo = 1, hi = 0;
    for (let w = 0.3; w <= 1; w += 0.01) {
      const st: Stone = { x: RELEASE_X, z: 0, vx: weightSpeed(tn, w), vz: 0, spin: 1, moving: true, out: false, hog: false };
      let tt = 0;
      while (st.moving && tt < 40) { curlStep([st], tn, 0, 0, 1 / 60); tt += 1 / 60; }
      if (!st.out && Math.abs(st.x - TEE_X) <= HOUSE_R) { lo = Math.min(lo, w); hi = Math.max(hi, w); }
    }
    return lo < hi ? [lo, hi] : [0.55, 0.75];
  }

  begin(): void {
    const s = this.s;
    this.rival = this.rivalMarks();
    this.count = new Countdown(s);
    this.count.begin();
    this.bar = new WeightBar(s, L().cx, L().meterY, L().land ? 340 : 300, this.band);
    // landscape: the stone and the points on the second HUD row at the left, so the crouched
    // thrower shows above the weight bar; portrait: above the bar (the frame is tall)
    if (L().land) {
      this.stoneChip = hudChip(s, HUD_MARGIN, HUD_ROW2_Y, { align: 'left', text: t('stoneN', { n: 1 }), minWidth: 150 });
      this.scoreChip = hudChip(s, this.stoneChip.right + HUD_GAP, HUD_ROW2_Y, { align: 'left', label: t('points'), text: '0', minWidth: 110 });
    } else {
      this.stoneChip = hudChip(s, L().cx - 135, L().meterY - 70, { align: 'center', text: t('stoneN', { n: 1 }), minWidth: 150 });
      this.scoreChip = hudChip(s, L().cx + 145, L().meterY - 70, { align: 'center', label: t('points'), text: '0', minWidth: 110 });
    }
    s.ui.add([this.bar.root, this.stoneChip, this.scoreChip]);
    this.bar.draw(null);
    s.showBoard(t('toBeat'), [1, 2, 3]);
  }

  myMark(): number | undefined {
    return this.mark;
  }

  private toAim(): void {
    const s = this.s, me = s.player.athlete;
    this.stage = 'aim';
    this.stageT = 0;
    this.barT = 0;
    this.botWeight = undefined;
    this.sweep = 0;
    this.cad.reset();
    s.pad.reset();
    s.pad.dragArea = true;
    s.pad.setIcon('A', 'launch');
    this.stoneChip.setText(t('stoneN', { n: this.n + 1 }));
    // the stone in the hack, the athlete crouched behind it
    const st: Stone = { x: 0.15, z: 0, vx: 0, vz: 0, spin: 1, moving: false, out: false, hog: false };
    this.stones[this.n] = st;
    this.meshes[this.n].position.copy(this.at(st.x, 0));
    me.root.position.copy(this.at(-0.45, 0));
    me.face(0);
    me.setPose('deliver', 'static');
    me.pitch = 0.5;
    this.aimRing.visible = this.aimLine.visible = true;
    if (this.n === 0) s.call(t('stoneN', { n: 1 }), '#ffffff', { y: cy(170), size: 40, hold: 1000 });
  }

  update(dt: number, rdt: number): void {
    const s = this.s, tn = this.tune, me = s.player.athlete;
    this.stageT += dt;
    if (this.stage === 'wait') {
      if (this.count.update(rdt)) this.toAim();
      return;
    }
    if (this.stage === 'aim') {
      let d = 0;
      if (s.pad.isDown('L')) d -= 1;
      if (s.pad.isDown('R')) d += 1;
      const drag = s.pad.takeDrag();
      this.aim = Phaser.Math.Clamp(this.aim + d * 0.9 * dt + drag.x * 0.006, -AIM_MAX, AIM_MAX);
      this.barT += dt;
      // the bar sweeps up and down
      const ph = (this.barT / tn.barPeriod) % 2;
      this.weight = this.botWeight ?? (ph < 1 ? ph : 2 - ph);
      this.bar.draw(this.weight);
      if (s.pad.pressed('A') || this.stageT > AUTO_THROW) this.throwStone();
      this.drawAim();
    } else if (this.stage === 'slide') {
      // the delivery: athlete and stone slide out of the hack to the release
      const k = Math.min(1, this.stageT / 0.9);
      const x = 0.15 + (RELEASE_X - 0.15) * k;
      const z = this.relZ(x);
      this.meshes[this.n].position.copy(this.at(x, z));
      me.root.position.copy(this.at(x - 0.6, z));
      me.pitch = 0.5 + k * 0.2;
      if (k >= 1) this.release();
    } else if (this.stage === 'run') {
      // sweeping: taps of the button (or the arrows on a keyboard) in an even rhythm
      for (const id of ['A', 'L', 'R']) while (s.pad.pressed(id)) { this.cad.tap(this.stageT); this.sweepPh += Math.PI; s.sfx('brush', { volume: 0.25 }); }
      s.pad.takeDrag();
      const target = effort(this.cad.rate(this.stageT), tn.useful, this.cad.evenness());
      this.sweep += (target - this.sweep) * Math.min(1, dt * 6);
      this.bar.draw(this.sweep);
      const steps = Math.ceil(dt / (1 / 120));
      for (let k = 0; k < steps; k++) {
        const hits = curlStep(this.stones, tn, this.n, this.sweep, dt / steps);
        if (hits.length) this.knock(Math.max(...hits));
      }
      // the sweeper runs beside the stone, broom down in front of it, and stops short of the
      // house, behind the camera that looks down on it (else their head fills the house view)
      const st = this.stones[this.n];
      const stopX = TEE_X - 4.8 * (L().land ? 1 : 1.35) - 0.9;
      me.root.position.copy(this.at(Math.min(stopX, Math.max(RELEASE_X - 0.6, st.x + 0.55)), st.z + 0.55));
      me.face(-0.25);
      me.setPose('sweep', 'pick-up');
      me.phase += ((this.sweepPh % (Math.PI * 2)) - me.phase) * Math.min(1, dt * 10);
      me.amount = 0.3 + this.sweep * 0.7;
      me.pitch = 0.25;
      if (this.sweep > 0.2 && Math.random() < this.sweep * 0.5) s.emit(this.at(st.x + 0.4, st.z, 0.03), 1, [0xffffff, 0xe6f4ff], { speed: 0.8, up: 0.4, life: 0.3, size: 0.05 });
      if (!this.stones.some((o) => o.moving)) this.settle();
    } else if (this.stage === 'settle') {
      me.setPose('none', 'idle', 0.3);
      me.pitch = 0;
      if (this.stageT > 1.6) {
        this.n++;
        if (this.n < STONES) this.toAim();
        else this.finish();
      }
    } else if (this.stage === 'done') {
      if (this.myPlace() === 0) celebrate(me, this.stageT, false);
      if (this.stageT > 2.4 && (!s.online || s.peerMark('curling') !== undefined || this.stageT > 25)) s.finishEvent();
    }
    this.stones.forEach((st, i) => {
      if (!st || (this.stage === 'slide' && i === this.n)) return;
      if (this.stage === 'aim' && i === this.n) return;
      const m = this.meshes[i];
      m.visible = !st.out;
      m.position.copy(this.at(st.x, st.z));
      if (st.moving) m.rotation.y -= st.spin * dt * 1.4;
    });
    this.camera();
  }

  /** z along the delivery line at x (towards the aim point). */
  private relZ(x: number): number {
    return (this.aim * (x - 0.15)) / (TEE_X - 0.15);
  }

  private drawAim(): void {
    const from = this.at(0.15, 0, 0, 0.02), to = this.at(TEE_X, this.aim, 0, 0.02);
    this.aimRing.position.copy(to).setY(0.03);
    const mid = from.clone().add(to).multiplyScalar(0.5);
    this.aimLine.position.copy(mid).setY(0.02);
    this.aimLine.scale.set(from.distanceTo(to), 1, 1);
    this.aimLine.rotation.set(-Math.PI / 2, 0, 0);
    this.aimLine.rotation.y = -Math.atan2(to.z - from.z, to.x - from.x);
  }

  private throwStone(): void {
    const s = this.s;
    this.stage = 'slide';
    this.stageT = 0;
    s.pad.dragArea = false;
    s.pad.takeDrag();
    s.sfx('slide', { volume: 0.45 });
    s.player.athlete.setPose('deliver', 'static');
    this.slideFrom.copy(this.meshes[this.n].position);
    const w = this.weight;
    const inBand = w >= this.band[0] && w <= this.band[1];
    s.popAt(this.at(2, 0, 0, 1.6), `${t('weight')} ${Math.round(w * 100)}`, inBand ? '#7dff9a' : '#ffffff', 24);
  }

  private release(): void {
    const s = this.s, tn = this.tune;
    const st = this.stones[this.n];
    const v = weightSpeed(tn, this.weight);
    const ang = Math.atan2(this.aim - this.relZ(RELEASE_X), TEE_X - RELEASE_X);
    st.x = RELEASE_X;
    st.z = this.relZ(RELEASE_X);
    st.vx = Math.cos(ang) * v;
    st.vz = Math.sin(ang) * v;
    st.spin = 1;
    st.moving = true;
    this.stage = 'run';
    this.stageT = 0;
    this.aimRing.visible = this.aimLine.visible = false;
    s.pad.reset();
    s.pad.setIcon('A', 'stroke');
    s.popAt(this.at(RELEASE_X + 2, 0, 0, 1.6), t('sweep'), '#3ee6ff', 30);
    s.sfx('slide', { volume: 0.5 });
  }

  private knock(speed: number): void {
    const s = this.s, st = this.stones[this.n];
    s.sfx('knock', { volume: Math.min(0.9, 0.3 + speed * 0.3) });
    s.shake(0.003, 100);
    s.emit(this.at(st.x, st.z, 0, 0.1), 8, [0xffffff, 0xcfe9ff], { speed: 1.6, up: 0.8, life: 0.4, size: 0.06 });
    s.popAt(this.at(st.x, st.z, 0, 1.2), t('hit'), '#ffd23f', 24);
  }

  private settle(): void {
    const s = this.s, st = this.stones[this.n];
    this.stage = 'settle';
    this.stageT = 0;
    this.sweep = 0;
    this.bar.draw(null);
    s.pad.setIcon('A', 'launch');
    const pts = stonePoints(st);
    const score = curlScore(this.stones.filter(Boolean));
    this.scoreChip.setText(num(score, 1));
    let word: string, color: string;
    if (st.out) { word = t('out'); color = '#ff9a7a'; }
    else if (!st.hog) { word = t('hog'); color = '#ff9a7a'; }
    else if (pts >= 8.5) { word = t('button'); color = '#ffd23f'; }
    else if (pts > 0) { word = t('inHouse'); color = '#7dff9a'; }
    else { word = t('miss'); color = '#ffffff'; }
    s.call(word, color, { y: cy(200), size: 44, hold: 1100 });
    if (pts >= 8.5) { s.cheer(1); s.flash(0xffffff, 0.2); s.sfx('record', { volume: 0.5 }); }
    else if (pts > 0) { s.cheer(0.5, false); s.sfx('clear', { volume: 0.5 }); }
    else s.sfx('lose', { volume: 0.35 });
    if (!st.out && st.hog) s.emit(this.at(st.x, st.z, 0, 0.2), pts >= 8.5 ? 24 : 10, [0xffd23f, 0xffffff, 0x3ee6ff], { speed: 2.2, up: 1.6, life: 0.7, size: 0.1 });
  }

  private finish(): void {
    const s = this.s;
    this.mark = roundMark('curling', curlScore(this.stones));
    this.stage = 'done';
    this.stageT = 0;
    this.bar.draw(null);
    s.eventHud(t('pts', { n: num(this.mark, 1) }));
    s.call(t('pts', { n: num(this.mark, 1) }), '#ffd23f', { size: 60, hold: 1300 });
    s.slowMo(0.6, 500);
    s.sfx('finish', { volume: 0.6 });
    s.cheer(this.myPlace() === 0 ? 1 : 0.6);
  }

  private myPlace(): number {
    const m = this.mark ?? -Infinity;
    const others = this.s.online ? [this.s.peerMark('curling') ?? NaN, this.rival[2], this.rival[3]] : this.rival.slice(1);
    return others.filter((o) => !Number.isNaN(o) && o > m).length;
  }

  private camera(): void {
    const s = this.s, back = L().land ? 1 : 1.35;
    if (this.stage === 'wait') return;
    const st = this.stones[this.n];
    if (this.stage === 'aim' || this.stage === 'slide') {
      // from well behind the hack, on a long lens: the house large at the end of the sheet and the
      // crouched thrower small above the weight bar (a camera close behind put their head in front
      // of the sheet)
      const land = L().land;
      s.camTo(this.at(land ? -10 : -14, 0, 0, land ? 3.2 : 8.4), this.at(TEE_X - (land ? 4 : 34), this.aim * 0.3, 0, 0), 3);
      s.fov(land ? 32 : 30);
      return;
    }
    if (this.stage === 'run' && st && st.x < TEE_X - 9) {
      s.camTo(this.at(st.x - 5.5 * back, -1.6 * back, 0, 2.1), this.at(st.x + 6, st.z * 0.5, 0, 0.1), 4);
      s.fov(46);
      return;
    }
    // over the house: where the stones lie
    s.camTo(this.at(TEE_X - 4.8 * back, 0, 0, 5.2 * back), this.at(TEE_X, 0, 0, 0), 2.2);
    s.fov(46);
  }

  // ---------------------------------------------------------------- online, autopilot

  netState(): number[] {
    const out = [STAGES.indexOf(this.stage), this.n, Math.round(this.sweep * 10) / 10];
    for (let i = 0; i < STONES; i++) {
      const st = this.stones[i];
      const p = st && (this.stage !== 'aim' || i !== this.n) ? st : null;
      out.push(p && !p.out ? Math.round(p.x * 100) / 100 : -9, p && !p.out ? Math.round(p.z * 100) / 100 : 0);
    }
    return out;
  }

  showPeer(p: number[] | null): void {
    const s = this.s;
    if (!s.online || !p) return;
    const stage = STAGES[Math.round(p[0])] ?? 'wait', n = Math.round(p[1]), sweep = p[2];
    let runX = -9, runZ = 0;
    for (let i = 0; i < STONES; i++) {
      const x = p[3 + i * 2], z = p[4 + i * 2], m = this.peerMeshes[i];
      if (!m) continue;
      if (x <= -8) { m.visible = i > n || (i === n && stage === 'aim'); if (m.visible) m.position.copy(this.at(i === n ? 0.15 : -1.2, i === n ? 0 : -0.9 + i * 0.4, 1)); continue; }
      m.visible = true;
      m.position.copy(this.at(x, z, 1));
      if (i === n) { runX = x; runZ = z; }
    }
    const a = s.entrants[1].athlete;
    if (stage === 'run' && runX > -8) {
      a.root.position.copy(this.at(Math.min(TEE_X - 4.8 * (L().land ? 1 : 1.35) - 0.9, Math.max(RELEASE_X - 0.6, runX + 0.55)), runZ + 0.55, 1));
      a.face(-0.25);
      a.setPose('sweep', 'pick-up');
      a.phase += 0.3 * sweep;
      a.amount = 0.3 + sweep * 0.7;
    } else if (stage === 'aim' || stage === 'slide') {
      a.root.position.copy(this.at(stage === 'slide' && runX > -8 ? runX - 0.6 : -0.45, 0, 1));
      a.face(0);
      a.setPose('deliver', 'static');
      a.pitch = 0.5;
    } else {
      a.setPose('none', 'idle', 0.3);
      a.pitch = 0;
    }
  }

  /** Autopilot: aim left of the button for the curl, throw in the band, sweep evenly when short. */
  bot(): void {
    const s = this.s, pad = s.pad;
    if (this.stage === 'aim') {
      const want = -0.8 + (this.n === 1 ? -0.35 : this.n === 2 ? 0.35 : 0);
      pad.botHold('L', this.aim > want + 0.08);
      pad.botHold('R', this.aim < want - 0.08);
      const mid = (this.band[0] + this.band[1]) / 2;
      // the autopilot throws exactly in the band (on a slow test machine the bar jumps past it)
      if (this.stageT > 0.8 && Math.abs(this.aim - want) < 0.16) { pad.botHold('L', false); pad.botHold('R', false); this.botWeight = mid; pad.botPress('A'); }
    } else if (this.stage === 'run') {
      const st = this.stones[this.n];
      // sweep while the stone would stop short of the button
      const stopAt = st.x + (st.vx * st.vx) / (2 * this.tune.mu);
      if (stopAt < TEE_X - 0.2 && this.stageT - this.cad.last >= 1 / this.tune.useful) pad.botPress('A');
    }
  }

  cleanup(): void {
    const s = this.s;
    s.pad.dragArea = false;
    for (const m of [...this.meshes, ...this.peerMeshes]) disposeGroup(m);
    for (const m of [this.aimRing, this.aimLine]) { m.removeFromParent(); m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
    for (const e of s.entrants) { e.athlete.holdBroom(false); e.athlete.pitch = 0; }
    s.eventHud('');
    void SHEET_HALF;
  }
}
