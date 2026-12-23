// Making Waves: the play scene. A run is one regatta day in one harbour: four water sports, one after
// the other, against the same five rivals.
//   harbour (pick the harbour and the race boat) → for each event: its card → 3, 2, 1 → the event →
//   the results → … → the ceremony → the result screen.
// Every place and time earns points; the highest total after four events takes the cup (a win).
// Any other place ends the run as a loss with its own title. A place on the podium opens the next
// harbour. There is no button that ends a run on purpose.
// The rules live in fleet.ts and wake.ts (craft.ts moves the boats); the 3D view in view.ts and
// podium.ts; the HUD in hud.ts; the inner screens in screens.ts.
import Phaser from 'phaser';
import { ArcadeScene, Controls, CarSteering, TOUCH_COLORS, t, isEasy, isLandscape, showKeyHelp, padRumble, type CarPadButton, type KeyHelpHint } from '@core';
import { World3D } from '@core/three';
import { SANSITA_SWASHED } from '@core/fonts/sansita-swashed';
import { BOATS, EVENTS, HARBOURS, RIVALS, clamp, tuning, wrapPi, type BoatId, type EventKind, type HarbourId, type Tune } from './defs';
import { SPIN_FROM } from './course';
import { Fleet } from './fleet';
import { CREST, WakeBot, WakeRun, type Trick } from './wake';
import { EventView } from './view';
import { PodiumView } from './podium';
import { Pilot } from './pilots';
import { isOpen, loadMeta, saveMeta, type Meta } from './meta';
import { ACTIONS, EventCard, HarbourScreen, LAYOUT, ResultsBoard, type Panel, type ScreenHost } from './screens';
import { Callouts, PlayHud, S_BAD, S_COUNT, S_GOOD, S_SHOUT, type Dot } from './hud';
import { Loops } from './audio';

type Phase = 'harbour' | 'card' | 'count' | 'run' | 'finish' | 'board' | 'podium' | 'end';
const COUNT = 3.3;

export class PlayScene extends ArcadeScene {
  /** The score shows from the first start on (the harbour screen has no HUD). */
  protected useHud = false;
  phase: Phase = 'harbour';
  /** The 3D world (also found by the GPU memory check). */
  world!: World3D;
  meta!: Meta;
  tune!: Tune;
  harbour: HarbourId = 'sunny';
  /** The event of the day, 0..3. */
  n = 0;
  fleet: Fleet | null = null;
  run: WakeRun | null = null;
  view: EventView | null = null;
  podium: PodiumView | null = null;
  /** Points so far, per entrant (-1 the player). */
  totals = new Map<number, number>();
  panel: Panel | null = null;
  finalPlace = 0;
  private host!: ScreenHost;
  private controls!: Controls;
  private steers = new Map<EventKind, CarSteering>();
  private steering: CarSteering | null = null;
  private bar: PlayHud | null = null;
  private call!: Callouts;
  private loops!: Loops;
  private keyHint: KeyHelpHint | null = null;
  private phaseT = 0;
  private counted = 0;
  private seed = 1;
  private lap = 1;
  private wasA = false;
  private gasOn = false;
  private wipeImg!: Phaser.GameObjects.Image;
  private pending: (() => void) | null = null;
  private wiping = false;
  private after: (() => void)[] = [];
  private orbit = 1;
  private cond: Record<string, number> = {};
  private falls: Record<string, number> = {};
  private opened: HarbourId | null = null;
  private lastEdge = 0;
  /** Tests and store art: a pilot plays. */
  bot: Pilot | WakeBot | null = null;

  get kind(): EventKind { return EVENTS[this.n]; }

  createGame(): void {
    this.meta = loadMeta();
    this.tune = tuning();
    this.phase = 'harbour';
    this.harbour = this.meta.last;
    this.n = 0;
    this.fleet = null; this.run = null; this.view = null; this.podium = null; this.panel = null; this.bar = null;
    this.totals = new Map([[-1, 0], ...RIVALS.map((_r, i) => [i, 0] as [number, number])]);
    this.finalPlace = 0;
    this.steers = new Map(); this.steering = null;
    this.keyHint = null;
    this.phaseT = 0; this.counted = 0; this.lap = 1; this.wasA = false;
    this.pending = null; this.wiping = false; this.after = [];
    this.orbit = 1;
    this.cond = {}; this.falls = {};
    this.opened = null;
    this.lastEdge = 0;
    this.bot = null;
    this.seed = 1 + Math.floor(Math.random() * 1e6);
    this.controls = new Controls(this, {});
    this.host = { sfx: (k, v) => this.sfx(k, { volume: v ?? 0.5 }), touch: this.controls.touchUi };
    this.world = new World3D(this, { fov: 60, far: 700, background: 0x9fdcff });
    this.call = new Callouts(this);
    this.loops = new Loops(this);
    const { width, height } = this.scale;
    this.wipeImg = this.add.image(width * 2, height / 2, 'mw-wipe').setDepth(9350).setScrollFactor(0).setVisible(false);
    this.wipeImg.setDisplaySize(width + 240, height);
    this.input.keyboard!.on('keydown', (e: KeyboardEvent) => this.keyDown(e));
    this.input.on('pointerup', () => { if (this.phase === 'podium') this.leavePodium(); });
    this.hooks();
    this.build();
    this.openHarbour();
  }

  // ---------------------------------------------------------------- building an event

  /** Puts event `n` of the chosen harbour on the water. */
  private build(): void {
    const old = this.view;
    if (old || this.podium) this.world.clear();
    this.podium = null;
    const k = this.kind, t0 = Math.random() * 60, seed = this.seed + this.n * 101, h = this.harbour;
    this.fleet = k === 'wake' ? null : new Fleet(h, k, this.meta.boat, this.tune, seed, t0);
    this.run = k === 'wake' ? new WakeRun(h, this.tune, seed, t0) : null;
    this.view = new EventView(this.world, h, k, { boat: this.meta.boat, portrait: !isLandscape(), font: SANSITA_SWASHED, height: this.scale.height }, this.fleet, this.run, t0);
    this.orbit = 1;
    this.view.intro(1);
    this.view.update(1 / 60);
  }

  /** A wave rolls over the screen, `build` runs behind it, the wave rolls on. */
  private wipe(build: () => void): void {
    this.pending = build;
    if (this.wiping) return;
    this.wiping = true;
    const { width } = this.scale, w = this.wipeImg;
    this.sfx('wave', { volume: 0.5 });
    w.setVisible(true).setX(-width * 0.75);
    this.tweens.add({
      targets: w, x: width / 2, duration: 300, ease: 'Sine.easeOut',
      onComplete: () => {
        const b = this.pending; this.pending = null; b?.();
        // two frames to draw the new water, then on
        this.time.delayedCall(60, () => this.tweens.add({
          targets: w, x: width * 1.75, duration: 340, ease: 'Sine.easeIn',
          onComplete: () => {
            w.setVisible(false);
            this.wiping = false;
            if (this.pending) { this.wipe(this.pending); return; }
            const a = this.after; this.after = []; a.forEach((f) => f());
          },
        }));
      },
    });
  }

  private idle(f: () => void): void { if (this.wiping) this.after.push(f); else f(); }

  // ---------------------------------------------------------------- the harbour and the cards

  private openHarbour(): void {
    this.phase = 'harbour';
    this.shiftView(1);
    this.panel = new HarbourScreen(this, this.host, this.meta, {
      harbour: (id) => { this.harbour = id; this.wipe(() => { this.build(); this.shiftView(1); }); },
      boat: (id) => this.takeBoat(id),
      start: () => { this.harbour = this.meta.last; saveMeta(this.meta); this.openCard(); },
    });
  }

  /** The live boat beside the harbour board (locked ones can be looked at too). */
  private takeBoat(id: BoatId): void {
    this.fleet?.setBoat(id);
    this.view?.setBoat(id);
  }

  /** Moves the picture into the part of the screen the harbour board leaves free. */
  private shiftView(k: number): void {
    const { width: W, height: H } = this.scale, s = LAYOUT().shift, c = this.world.camera;
    if (k <= 0) { if (c.view?.enabled) { c.clearViewOffset(); } return; }
    c.setViewOffset(W, H, -s.x * k, -s.y * k, W, H);
  }

  private openCard(): void {
    this.phase = 'card';
    this.hud.setVisible(false);
    this.idle(() => {
      this.panel = new EventCard(this, this.host, this.kind, this.n + 1, this.tune.miss, () => this.startCount());
    });
  }

  private startCount(): void {
    this.panel = null;
    this.phase = 'count';
    this.hud.setVisible(true);
    this.phaseT = 0; this.counted = 0; this.lap = 1;
    this.cond = {};
    this.wasA = true;
    const v = this.view!, k = this.kind;
    this.bar?.destroy();
    this.bar = new PlayHud(this, k, v.course);
    for (const s of this.steers.values()) s.end();
    this.pad(k).begin();
    this.showHud();
    if (this.n === 0) { this.keyHint?.close(); this.keyHint = showKeyHelp(this) ?? null; }
  }

  /** The event's own controls: the shared car steering and one or two buttons under the right thumb. */
  private pad(k: EventKind): CarSteering {
    let s = this.steers.get(k);
    if (!s) {
      const { width: W, height: H } = this.scale, land = isLandscape(), A = ACTIONS[k];
      // the big spot in the corner: the throttle, or JUMP behind the tow boat; the others round it
      const big = land ? { x: W - 98, y: H - 118, r: 78 } : { x: W - 92, y: H - 122, r: 74 };
      const near = land ? { x: W - 258, y: H - 86, r: 62 } : { x: W - 222, y: H - 86, r: 58 };
      const over = land ? { x: W - 244, y: H - 226, r: 58 } : { x: W - 212, y: H - 216, r: 54 };
      const buttons: CarPadButton[] = [];
      if (A.gas) buttons.push({ id: 'gas', shape: 'pedal', ...(land ? { x: W - 96, y: H - 134, w: 148, h: 214 } : { x: W - 82, y: H - 132, w: 132, h: 204 }), color: TOUCH_COLORS.gas, icon: A.gas[1], hit: 18 });
      if (A.a) buttons.push({ id: 'a', shape: 'round', ...(!A.gas ? big : A.b ? over : near), color: TOUCH_COLORS[A.a[1]], icon: A.a[1], hit: A.gas ? 12 : 26, holds: k === 'race' ? 'gas' : undefined });
      if (A.b) buttons.push({ id: 'b', shape: 'round', ...near, color: TOUCH_COLORS[A.b[1]], icon: A.b[1], hit: 14 });
      s = new CarSteering(this, { touch: this.controls.touchUi, buttons, ramp: k === 'sail' ? 0.3 : 0.16, keyRamp: k === 'sail' ? 0.25 : 0.12, tiltLock: 28 });
      s.pad?.setVisible(false);
      this.steers.set(k, s);
    }
    this.steering = s;
    return s;
  }

  // ---------------------------------------------------------------- the frame

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.phaseT += dt;
    this.steering?.update(dt);
    this.call.update(dt);
    this.step(dt);
    this.loops.update(dt);
  }

  private step(dt: number): void {
    const v = this.view;
    switch (this.phase) {
      case 'harbour': case 'card': case 'board': {
        this.orbit = 1;
        if (this.phase !== 'board') v?.intro(1 + Math.sin(this.phaseT * 0.25) * 0.12);
        else v?.intro(Math.min(0.8, this.phaseT * 0.3));
        this.sim(dt, 0, false, false, false);
        this.ambient(0.10);
        break;
      }
      case 'count': this.count(dt); break;
      case 'run': case 'finish': this.play(dt); break;
      case 'podium':
        this.podium?.update(dt);
        this.ambient(0.3);
        if (this.phaseT > 5.4) this.leavePodium();
        break;
      default: this.podium?.update(dt); this.ambient(0.2);
    }
  }

  private sim(dt: number, steer: number, gas: boolean, a: boolean, b: boolean): void {
    if (this.fleet) this.fleet.update(dt, { steer, gas, boost: a, slide: b });
    else if (this.run) this.run.update(dt, { steer, jump: a, grab: b });
    this.view?.update(dt);
  }

  private count(dt: number): void {
    const T = this.phaseT, k = clamp(1 - T / 1.5, 0, 1), e = k * k * (3 - 2 * k);
    this.view!.intro(e);
    if (this.n === 0) this.shiftView(e);
    const at = Math.floor((T - 0.4) / 0.95);
    if (T > 0.4 && at < 3 && at >= this.counted) {
      this.counted = at + 1;
      this.call.shout(t(['three', 'two', 'one'][at]), S_COUNT, { hold: 380 });
      this.sfx('count', { volume: 0.6, exact: true });
    }
    this.sim(dt, 0, false, false, false);
    this.showHud();
    this.ambient(0.35);
    if (T >= COUNT) {
      this.phase = 'run'; this.phaseT = 0;
      if (this.fleet) this.fleet.started = true;
      if (this.run) this.run.started = true;
      this.view!.intro(0); this.shiftView(0);
      this.steering?.centre();
      this.call.shout(t('startNow'), S_COUNT, { hold: 420 });
      this.sfx('go', { volume: 0.7, exact: true });
      this.sfx('roar', { volume: 0.35 });
      if (this.kind === 'wake') this.hintOnce('t_wakeHold', 5);
      if (this.kind === 'slalom') this.hintOnce('t_gate', 4.5);
    }
  }

  private play(dt: number): void {
    const c = this.controls, st = this.steering, k = this.kind, v = this.view!;
    let steer = st ? st.steer(dt, c.axisX) : 0;
    const go = this.phase === 'run';
    // up is the throttle; behind the tow boat, where there is none, it jumps
    let gas = go && (c.up || !!st?.isDown('gas')), a = go && (c.a || (k === 'wake' && c.up) || !!st?.isDown('a')), b = go && (c.b || c.down || !!st?.isDown('b'));
    if (this.bot) {
      const i = this.bot instanceof WakeBot ? this.bot.think(dt) : null, j = this.bot instanceof Pilot ? this.bot.think(dt, this.fleet!.entries.map((e) => e.craft)) : null;
      steer = i?.steer ?? j!.steer; gas = true; a = i?.jump ?? j!.boost; b = i?.grab ?? j!.slide;
    }
    if (!go) steer = 0;
    if (k === 'sail' && !this.bot) {
      const me = this.fleet!.me;
      if (a && !this.wasA && go) { me.spin = !me.spin; this.sfx('sail', { volume: 0.6 }); this.know('t_chuteUp'); }
      if (!go) me.spin = false;
    }
    this.wasA = a; this.gasOn = gas || a;
    this.sim(dt, steer, gas, k === 'sail' ? false : a, b);
    if (this.fleet) this.boatEvents(dt); else this.wakeEvents(dt);
    this.showHud();
    this.sounds();
    if (go) {
      if (this.fleet?.done || this.run?.done) this.finishEvent();
    } else {
      if (this.phaseT > 0.3 && this.phaseT < 1.4 && this.placeNow <= 3 && Math.random() < dt * 14) v.confetti(v.focus(v.tmp), 5);
      if (this.phaseT > 2.6) this.showResults();
    }
  }

  private placeNow = 6;

  private showHud(): void {
    const f = this.fleet, r = this.run;
    if (f) {
      const me = f.me, co = f.course;
      const dots: Dot[] = f.entries.slice(1).map((e) => ({ x: e.craft.x, z: e.craft.z, color: RIVALS[e.who].color }));
      const q = f.kind === 'slalom' ? co.gates[f.gate] : null;
      if (q) { const p = co.point(q.s, q.d); dots.push({ x: p.x, z: p.z, color: 0xff6a4a }); }
      dots.push({ x: me.x, z: me.z, color: 0, me: true });
      if (!f.done || this.phase === 'run') this.placeNow = f.place();
      this.bar!.update({
        place: this.placeNow, of: 6, time: f.done ? f.entries[0].time : f.time + f.penalty, lap: me.lap, laps: co.laps, gate: f.gate, gates: co.gates.length,
        gap: f.started ? f.ghostGap() : 0, gauge: me.gauge, boosting: me.boosting, heading: me.h, drive: me.drive, spin: me.spin,
      }, dots, this.elapsed);
    } else if (r) {
      this.placeNow = r.place();
      // the score to beat: the rival right ahead, or the best one behind
      const live = r.posted.map((p) => ({ name: RIVALS[p.who].name, score: r.live(p.score, p.who) })).sort((x, y) => x.score - y.score);
      const target = live.find((p) => p.score > r.score) ?? live[live.length - 1];
      this.bar!.update({ place: this.placeNow, of: 6, time: r.time, score: r.score, mult: r.mult, left: Math.max(0, (r.course.total - r.boat) / Math.max(12, r.v)), target: target.score > 0 ? target : null }, [], this.elapsed);
    }
  }

  // ---------------------------------------------------------------- what happens on the water

  private boatEvents(dt: number): void {
    const f = this.fleet!, me = f.me, ev = me.ev, k = this.kind, v = this.view!;
    if (ev.launched) this.sfx('launch', { volume: 0.5 });
    if (ev.landed && ev.landed > 2) {
      this.sfx('splash', { volume: clamp(ev.landed / 9, 0.3, 0.8) });
      v.shake(clamp(ev.landed / 9, 0.2, 0.9)); padRumble(90, 0.5);
      if (me.airTime > 0.95 && !me.finished) this.call.shout(t('bigAir'), S_GOOD, { hold: 450 });
    }
    if (ev.pad) { this.sfx('pad', { volume: 0.55 }); }
    if (ev.boostOn) { this.sfx('boost', { volume: 0.5 }); this.know('t_boost'); }
    if (ev.hit !== undefined) {
      const q = f.course.solids[ev.hit], hard = clamp(ev.hitV! / 16, 0.15, 1);
      if (q.k === 'float') { this.sfx('rope', { volume: 0.3 + hard * 0.3 }); v.shake(0.1 + hard * 0.2); }
      else { this.sfx(q.k === 'leg' ? 'balloon' : 'bump', { volume: 0.35 + hard * 0.45 }); v.shake(0.2 + hard * 0.7); v.splash(q.x, q.z, 8 + Math.round(hard * 16)); padRumble(60 + hard * 120, 0.3 + hard * 0.5); }
    }
    if (f.bumped > 1.5) { this.sfx('bump', { volume: clamp(f.bumped / 8, 0.25, 0.7) }); v.shake(clamp(f.bumped / 10, 0.15, 0.6)); }
    this.lastEdge = Math.max(0, this.lastEdge - dt);
    if ((ev.edge || ev.bump) && this.lastEdge <= 0) { this.lastEdge = 0.9; this.sfx('rope', { volume: 0.35 }); v.shake(0.15); }
    if (f.gateHit) {
      const ok = f.gateHit === 'clean';
      v.gateFlash(f.gate - 1, ok);
      if (ok) this.sfx('gate', { volume: 0.5, rate: 1 + (f.gate % 5) * 0.06 });
      else { this.sfx('miss', { volume: 0.55 }); this.call.shout(t('missed'), S_BAD, { hold: 600 }).add(this.call.points(0, 46, `+${this.tune.miss}.0`)); }
    }
    if (this.phase !== 'run') return;
    if (me.lap > this.lap) {
      this.lap = me.lap;
      const last = this.lap === f.course.laps;
      this.call.shout(last ? t('lastLap') : t('lapN', { n: this.lap }), S_SHOUT, { hold: 800 });
      this.sfx('lap', { volume: 0.55, exact: true });
    }
    // the coach
    const bend = Math.abs(f.course.at(me.spot.s + 14).k), deg = (Math.abs(wrapPi(me.h - f.course.wind)) * 180) / Math.PI;
    if (this.held('back', me.lost > 0.7, dt) > 0) this.call.tip('t_back', 1.6);
    // no throttle: say where it is (at once in the first seconds, later only to whoever stands still)
    if (this.held('gas', !this.gasOn && !this.bot && me.u < 5, dt) > (f.time < 4 ? 0.5 : 2)) this.call.tip((k === 'sail' ? 't_sheet' : 't_gas') + (this.controls.touchUi ? '' : 'Key'), 1.5);
    if (k === 'race') {
      if (me.gauge > 0.55 && bend < 0.012 && f.time > 5) this.hintOnce('t_boost', 3.4);
      if (bend > 0.03 && me.u > 18 && f.time > 9) this.hintOnce('t_slide', 3);
      if (me.sliding) this.know('t_slide');
    }
    if (k === 'sail') {
      if (this.held('wind', deg < 38 && me.u < 7, dt) > 0.9) this.call.tip('t_wind', 1.4);
      if (this.held('up', deg > SPIN_FROM + 8 && !me.spin, dt) > 1.3) this.call.tip('t_chuteUp', 1.4);
      if (this.held('down', deg < SPIN_FROM - 12 && me.spin, dt) > 1.1) this.call.tip('t_chuteDown', 1.4);
    }
  }

  private wakeEvents(dt: number): void {
    const r = this.run!, ev = r.ev, v = this.view!;
    if (ev.pop) { this.sfx(ev.pop === 'ollie' ? 'hop' : 'launch', { volume: 0.5 }); v.splash(r.pose.x, r.pose.z, ev.pop === 'ollie' ? 8 : 20); if (ev.pop === 'pop') this.know('t_wakeGo'); this.know('t_wakeHold'); }
    if (ev.flip) this.sfx('flip', { volume: 0.5 });
    if (ev.ring) { this.sfx('ring', { volume: 0.5, rate: 1 + (ev.ring - 1) * 0.09 }); v.splash(r.pose.x, r.pose.z, 6, 0xffd23a); }
    if (ev.land) {
      const q = ev.land;
      this.sfx('splash', { volume: 0.45 }); v.splash(r.pose.x, r.pose.z, 22);
      if (q.points) {
        this.call.trick(trickParts(q), Math.round(q.points / q.mult / 10) * 10, q.mult);
        this.sfx(q.points > 500 ? 'trick2' : 'trick', { volume: 0.55 });
        if (q.points > 700) this.sfx('roar', { volume: 0.4 });
        if (q.half) this.know('t_wakeSpin');
        padRumble(80, 0.4);
      }
    }
    if (ev.fall) {
      this.sfx('splash', { volume: 0.9 }); this.sfx('fall', { volume: 0.5 });
      v.splash(r.pose.x, r.pose.z, 60); v.shake(0.8); padRumble(200, 0.8);
      this.call.shout(t('splash'), S_BAD, { hold: 700 });
      const w = ev.fall === 'ramp' ? 'buoy' : ev.fall;
      this.falls[w] = (this.falls[w] ?? 0) + 1;
      if (this.falls[w] <= 3) this.call.tip({ spin: 't_fallSpin', flip: 't_fallFlip', buoy: 't_fallBuoy' }[w], 3.6);
    }
    if (this.phase !== 'run' || r.down > 0) return;
    if (r.air && r.airTime > 0.1 && r.airTime < 0.4 && r.vy > 1.5) this.hintOnce('t_wakeSpin', 2.6);
    if (!r.air && r.charge > 0.5 && Math.abs(Math.abs(r.d) - CREST) < 0.9) this.hintOnce('t_wakeGo', 1.4);
    void dt;
  }

  /** Seconds a condition has held. */
  private held(k: string, on: boolean, dt: number): number { return (this.cond[k] = on ? (this.cond[k] ?? 0) + dt : 0); }

  /** A lesson shown until the player has done the thing once (and once per event at most). */
  private hintOnce(k: string, sec: number): void {
    if (this.bot || this.cond['h:' + k] || this.meta.hints.includes(k)) return;
    this.cond['h:' + k] = 1;
    this.call.tip(k, sec);
  }
  private know(k: string): void { if (!this.bot && !this.meta.hints.includes(k)) this.meta.hints.push(k); }

  private ambient(crowd: number): void {
    const L = this.loops;
    L.quiet(); L.set('water', 0.1); L.set('crowd', crowd * 0.5);
  }

  private sounds(): void {
    const L = this.loops, k = this.kind, f = this.fleet, r = this.run, go = this.phase === 'run';
    L.quiet();
    let near = 0;
    if (f) {
      const me = f.me, q = clamp(me.u / 26, 0, 1.4), len = f.course.len, d = Math.min(f.course.wrap(me.prog), len - f.course.wrap(me.prog));
      near = clamp(1 - d / 45, 0, 1);
      L.set('water', me.air ? 0.02 : 0.06 + q * 0.26, 0.8 + q * 0.4);
      if (k === 'race') L.set('motor', go ? 0.2 : 0.09, 0.65 + q * 0.75 + (me.air ? 0.22 : 0) + (me.boosting ? 0.12 : 0));
      if (k === 'slalom') L.set('fan', go ? 0.24 : 0.08, 0.7 + q * 0.6);
      if (k === 'sail') L.set('wind', 0.16 + me.gust * 0.22 + clamp(me.drive, 0, 1.3) * 0.1, 0.9 + me.gust * 0.3);
    } else if (r) {
      near = clamp(1 - Math.min(r.boat, r.course.total - r.boat) / 45, 0, 1);
      L.set('water', r.air ? 0.03 : 0.12 + Math.abs(r.steer) * 0.2 + (r.v / 18) * 0.08, 0.9 + Math.abs(r.steer) * 0.3);
      L.set('motor', go ? 0.1 : 0.05, 0.8);
      if (r.air) L.set('wind', 0.2);
    }
    L.set('crowd', near * 0.22);
  }

  // ---------------------------------------------------------------- results

  private finishEvent(): void {
    this.phase = 'finish'; this.phaseT = 0;
    this.steering?.end();
    this.call.clearTip();
    this.keyHint?.close(); this.keyHint = null;
    this.call.shout(t(this.fleet?.timedOut ? 'timeUp' : 'finish'), S_SHOUT, { hold: 1300 });
    this.sfx('finish', { volume: 0.6, exact: true });
    this.sfx('roar', { volume: this.placeNow <= 3 ? 0.8 : 0.45 });
  }

  private showResults(): void {
    const k = this.kind, rows = this.fleet ? this.fleet.results() : this.run!.results(), me = rows.find((r) => r.who < 0)!;
    this.phase = 'board'; this.phaseT = 0;
    this.call.clear();
    this.bar?.destroy(); this.bar = null;
    this.hud.setVisible(false);
    for (const r of rows) this.totals.set(r.who, this.totals.get(r.who)! + r.points);
    this.setScore(this.totals.get(-1)!);
    // medals, a new boat, the harbour's record (records are kept in Normal only)
    const m = this.meta, before = m.medals;
    if (me.place <= 3) m.medals++;
    const newBoat = BOATS.find((b) => b.medals > before && b.medals <= m.medals)?.id ?? null;
    const old = m.rec[this.harbour][k], better = k === 'wake' ? me.value > old : !old || me.value < old;
    const record = !isEasy() && !this.fleet?.timedOut && better && me.value > 0;
    if (record) m.rec[this.harbour][k] = me.value;
    saveMeta(m);
    if (record && old) this.sfx('record', { volume: 0.6, exact: true });
    this.panel = new ResultsBoard(this, this.host, { kind: k, rows, totals: this.table(), record: record && !!old, newBoat, last: this.n === EVENTS.length - 1 }, () => this.next());
  }

  /** The regatta's table, best first (the player ahead on equal points). */
  private table(): { who: number; points: number }[] {
    return [...this.totals].map(([who, points]) => ({ who, points })).sort((a, b) => b.points - a.points || a.who - b.who);
  }

  private next(): void {
    this.panel = null;
    if (this.n < EVENTS.length - 1) {
      this.phase = 'card';
      this.wipe(() => { this.n++; this.shiftView(0); this.build(); });
      this.openCard();
    } else this.ceremony();
  }

  private ceremony(): void {
    const order = this.table().map((r) => r.who), place = (this.finalPlace = order.indexOf(-1) + 1), m = this.meta;
    const i = HARBOURS.findIndex((h) => h.id === this.harbour), nextH = HARBOURS[i + 1]?.id, was = !!nextH && isOpen(m, nextH);
    m.place[this.harbour] = m.place[this.harbour] ? Math.min(m.place[this.harbour], place) : place;
    this.opened = nextH && !was && isOpen(m, nextH) ? nextH : null;
    if (this.opened) m.last = this.opened;
    saveMeta(m);
    this.phase = 'card';
    this.wipe(() => {
      this.world.clear();
      this.view = null; this.fleet = null; this.run = null;
      this.shiftView(0);
      this.podium = new PodiumView(this.world, this.harbour, order, { portrait: !isLandscape(), height: this.scale.height, font: SANSITA_SWASHED, youName: t('rYou') }, 10);
      this.phase = 'podium'; this.phaseT = 0;
      this.sfx('roar', { volume: 0.8 });
      this.time.delayedCall(500, () => {
        const sub = this.opened ? t('cOpen_' + this.opened) : place > 3 ? t('cRestSub') : undefined;
        this.call.shout(t(this.titleKey()), S_SHOUT, { hold: 3600, y: this.scale.height * (isLandscape() ? 0.17 : 0.2), sub });
        this.sfx(place <= 3 ? 'fanfare' : 'finish', { volume: 0.6, exact: true });
      });
    });
  }

  private titleKey(): string { return this.finalPlace === 1 ? 'cChampion' : this.finalPlace === 2 ? 'cSecond' : this.finalPlace === 3 ? 'cThird' : 'cRest'; }

  private leavePodium(): void {
    if (this.phase !== 'podium' || this.phaseT < 1.6) return;
    this.phase = 'end';
    this.call.clear();
    this.endGame({ win: this.finalPlace === 1, title: t(this.titleKey()), board: this.harbour, delay: 150 });
  }

  // ---------------------------------------------------------------- keys and test hooks

  private keyDown(e: KeyboardEvent): void {
    if (this.isOver) return;
    if (this.panel && !this.panel.closed) {
      if (e.code === 'Escape') { this.pauseGame(); return; }
      if (!e.repeat || e.code.startsWith('Arrow')) this.panel.key(e.code);
      return;
    }
    if (this.phase === 'podium' && !e.repeat && (e.code === 'Enter' || e.code === 'Space')) this.leavePodium();
  }

  private hooks(): void {
    (window as unknown as Record<string, unknown>).__mw = {
      state: () => ({
        phase: this.phase, n: this.n, kind: this.kind, harbour: this.harbour, score: this.score, over: this.isOver, place: this.placeNow, finalPlace: this.finalPlace,
        panel: this.panel && !this.panel.closed ? this.panel.constructor.name : null, wiping: this.wiping, time: this.fleet?.time ?? this.run?.time ?? 0,
        prog: this.fleet ? this.fleet.me.prog / this.fleet.course.total : this.run?.k ?? 0, medals: this.meta.medals, textures: this.textures.getTextureKeys().length,
        totals: this.table(), missed: this.fleet?.missed ?? 0, steer: this.steering?.current ?? 0, tricks: this.run?.score ?? 0,
      }),
      /** Straight to event n (0..3) of a harbour, on the water, `go` seconds in with a pilot. */
      event: (h: HarbourId, n: number, go = 0, pilot = true) => {
        this.panel?.close(); this.panel = null; this.call.clear();
        this.harbour = h; this.n = n;
        this.shiftView(0);
        this.build(); this.startCount();
        this.phaseT = COUNT;
        if (pilot) this.pilot();
        this.run0(go);
        this.call.clear();
      },
      card: (h: HarbourId, n: number) => { this.panel?.close(); this.harbour = h; this.n = n; this.shiftView(0); this.build(); this.openCard(); },
      pilot: () => this.pilot(),
      manual: () => { this.bot = null; },
      adv: (sec: number) => this.run0(sec),
      /** Points before the day's end (finale recipes): the player's and what the best rival has. */
      points: (me: number, best: number) => { this.totals = new Map([[-1, me], ...RIVALS.map((_r, i) => [i, best - i * 60] as [number, number])]); this.setScore(me); },
      /** To the last metres of the event. */
      near: (left = 25) => { const f = this.fleet, r = this.run; if (f) { const c = f.me; c.place(f.course.total - left, 0); c.prog = f.course.total - left; c.u = 20; f.gate = f.course.gates.length; if (f.time < 60) f.time = 60; for (const e of f.entries) if (e.who >= 0 && !e.time) e.craft.prog = Math.min(e.craft.prog, f.course.total - left - 20 - e.who * 8); } else if (r) r.boat = r.course.total - left; },
      scene: this,
    };
  }
  private pilot(): void { this.bot = this.fleet ? new Pilot(this.fleet.me, 5, 0.95) : new WakeBot(this.run!, 0.6, 4); }
  /** Runs `sec` seconds of play at once. */
  private run0(sec: number): void { for (let i = 0; i < sec * 60 && !this.isOver; i++) { this.phaseT += 1 / 60; this.step(1 / 60); } }
}

/** The pieces of a trick's name, in the order they are called. */
function trickParts(q: Trick): { n?: string; k: string }[] {
  const out: { n?: string; k: string }[] = [];
  if (q.half) out.push({ n: String(q.half * 180), k: 'spin' });
  if (q.flips) out.push({ k: q.flips > 1 ? 'flip2' : 'flip' });
  if (q.grab) out.push({ k: 'grab' });
  if (!out.length) out.push({ k: q.pop ? 'pop' : 'air' });
  return out;
}
