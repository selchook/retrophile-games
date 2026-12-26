// Istanbul Drive: the play scene. PLAY opens the garage at the kerb in Caddebostan; from there one of two ways to drive:
//   a day       eight in the morning to midnight (fourteen minutes): passengers, parcels, regularity runs, photographs;
//               what is earned goes into the purse at once, fines and repairs come out of it; at midnight the day is
//               counted: the goal reached is a win and a better rank (DayEnd, then the result)
//   free drive  an hour and a sky of the player's choice, no jobs, no fines; the map leads anywhere; left by the pause
// Nothing ends a run on purpose. The rules live in day.ts and law.ts (no drawing), the car in drive.ts, the picture in
// town.ts and what it holds, the HUD in hud.ts, the screens in screens.ts, the signs in the street in marks.ts.
import Phaser from 'phaser';
import { ArcadeScene, CarSteering, Controls, TOUCH_COLORS, flash, isModalOpen, padAxes, padRumble, playMusic, showKeyHelp, stopMusic, t, type CarPadButton, type KeyHelpHint } from '@core';
import { THREE, hasModel, type World3D } from '@core/three';
import { Atlas, type Mark } from './atlas';
import { HORN, Loops } from './audio';
import { hasGloves, hasHero, loadGloves, loadHero } from './hero';
import { CARS, type CarId } from './cars';
import { carKey, loadCar } from './carview';
import { wayIn } from './build';
import { Day, RANKS, WALKS, fixPrice, type Ev, type Me } from './day';
import { Errands } from './errand';
import type { Soul } from './folk';
import { FootPad } from './footpad';
import { PIN_OF, PlayHud, clock, named, wordsOf, type Look } from './hud';
import { Law, type Breach } from './law';
import { G } from './map';
import { Marks, type Mark3 } from './marks';
import { HOURS, loadMeta, paintOf, saveMeta, type Meta } from './meta';
import { STEPS, Pace, hold as holdPace, start as startPace, step } from './pace';
import { grain } from './sparse';
import { KIND_COLOR, PETROL, RED, SLATE } from './paint';
import { Pilot } from './pilot';
import { Places, spotAt, type Spot } from './places';
import type { Ride } from './ride';
import { DayEnd, FreePanel, GARAGE_SHIFT, Garage, MapScreen, type Panel, type ScreenHost } from './screens';
import { POST } from './surface';
import { Town } from './town';
import { U } from './stuff';

const LOOK = new THREE.Vector3(), EYE = new THREE.Vector3();
type Phase = 'garage' | 'free' | 'fly' | 'drive' | 'end';
/** Where the garage is: the shops of Caddebostan. */
export const HOME = { x: -169, z: -247, hour: 8.6 };
const A = new THREE.Vector3(), B = new THREE.Vector3(), C1 = new THREE.Vector3(), Q0 = new THREE.Quaternion(), ease = (k: number): number => k * k * (3 - 2 * k), clamp = (v: number, a = 0, b = 1): number => Math.max(a, Math.min(b, v));
/** The city's plan is painted once for the visit. */
let plan: Atlas | null = null;

export class PlayScene extends ArcadeScene {
  protected useHud = false;
  phase: Phase = 'garage'; world!: World3D; town!: Town; meta!: Meta; day!: Day; places!: Places; errands!: Errands; law!: Law; panel: Panel | null = null; bar: PlayHud | null = null; /** Tests and store art: drives by itself. */ pilot: Pilot | null = null;
  private controls!: Controls; private pad: CarSteering | null = null; private feet: FootPad | null = null; private host!: ScreenHost; private loops!: Loops; private marks!: Marks; private pace!: Pace; private keys!: { hand: Phaser.Input.Keyboard.Key; look: Phaser.Input.Keyboard.Key }; private keyHint: KeyHelpHint | null = null; private veil!: Phaser.GameObjects.Rectangle;
  private t = 0; private wantCar: CarId | null = null; private free = false; private flyT = 0; private laws: Breach[] = []; private marks2: Mark[] = []; private marks3: Mark3[] = []; private guests = new Map<Spot, Soul>(); private moving = false; private out = 0; private wet = 0; private seenIn = true; private hintT = 0; private braked = 0; private shotT = 0; private snap: Phaser.GameObjects.Container | null = null; private odo0 = 0; private gullT = 4; private gear = 1; private tick = false;  private blow = 0; private hornT = 0; private shopNear: { cost: number } | null = null;

  get ride(): Ride { return this.town.ride; }

  createGame(): void {
    this.phase = 'garage'; this.panel = null; this.bar = null; this.pilot = null; this.pad = null; this.feet = null; this.keyHint = null; this.t = 0; this.wantCar = null; this.free = false; this.flyT = 0; this.laws = []; this.guests.clear(); this.moving = false; this.out = this.wet = 0; this.seenIn = true; this.hintT = 0; this.braked = 0; this.shotT = 0; this.handsT = this.near = 0; this.snap = null; this.gullT = 4; this.gear = 1; this.shopNear = null;
    this.meta = loadMeta(); if (!hasModel(carKey(this.meta.car))) this.meta.car = 'leylak'; this.controls = new Controls(this, {}); const touch = this.controls.touchUi; startPace(touch); const st = STEPS[step()];
    this.town = new Town(this, st.reach, { cars: Math.round((touch ? 26 : 38) * st.crowd), folk: Math.round((touch ? 26 : 40) * st.crowd), who: this.meta.who, gloves: this.meta.gloves }); this.world = this.town.world; const city = this.town.city; this.places = new Places(this.town.net, { venues: city.venues.list, solids: city.solids, door: (h) => wayIn(city.map, city.surf, h) }); this.errands = new Errands(this.town, this.places); this.law = new Law(this.town.net, this.town.traffic, this.places); this.day = this.newDay(false); this.marks = new Marks(this.town.city); plan ??= new Atlas(this.town.city.map); this.pace = new Pace(); this.loops = new Loops(this); this.applyPace();
    this.host = { sfx: (k, v) => this.sfx(k, { volume: v ?? 0.5 }), touch }; const { width: W, height: H } = this.scale; this.veil = this.add.rectangle(0, 0, W, H, 0x0a0503, 1).setOrigin(0).setDepth(9350).setScrollFactor(0).setAlpha(0);
    const kb = this.input.keyboard!; kb.on('keydown', (e: KeyboardEvent) => this.keyDown(e)); this.keys = { hand: kb.addKey('SPACE', false), look: kb.addKey('B', false) }; this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.keep(); this.marks.free(); this.ride.free(); this.town.free(); });
    this.town.hour = HOME.hour; this.town.rain = 0; this.town.take(this.meta.car, paintOf(this.meta)); this.goHome(); this.openGarage(); (window as unknown as { __play: PlayScene }).__play = this;
  }
  private newDay(free: boolean): Day { const d = new Day(this.town.net, this.places, { seed: 1 + Math.floor(Math.random() * 1e6), rank: this.meta.rank, car: this.meta.car, free }); if (free) { d.hour = HOURS[this.meta.hour]; const r = this.meta.rain ? 0.8 : 0; d.rainAt = () => r; } return d; }
  private applyPace(): void { const st = STEPS[step()], touch = this.controls.touchUi, c = this.town.city; this.world.setQuality(st.scale); c.care(st); this.town.fleet.reach = st.cars; this.town.people.near = [st.cars[0] * 0.58, st.cars[1] * 0.61]; grain.value = st.grain; U.uDeep.value = step() ? 0 : 1; this.town.traffic.want = Math.round((touch ? 26 : 38) * st.crowd); this.town.folk.want = Math.round((touch ? 26 : 40) * st.crowd); }
  private keep(): void { const c = this.town.ride.car; this.meta.km += Math.max(0, c.odo - this.odo0) / 1000; this.odo0 = c.odo; this.meta.cam = this.ride.cam; saveMeta(this.meta); }

  // ---------------------------------------------------------------- the garage

  private goHome(): void { const s = spotAt(this.town.net, HOME.x, HOME.z, undefined, 200)!; this.town.enter(s.x, s.z, s.yaw, 5); this.odo0 = this.ride.car.odo; this.ride.car.pedals.hand = 1; this.pace.rest(); }
  private setPanel(p: Panel | null): void { const o = this.panel; this.panel = p; if (o && !o.closed) o.close(); }
  private openGarage(): void {
    this.phase = 'garage'; this.t = 0; this.shift(1); playMusic(this, 'select', 0.15); this.town.hour = HOME.hour; this.town.rain = 0; this.town.relight(); this.town.outing.wait();
    this.setPanel(new Garage(this, this.host, this.meta, {
      car: (id) => { this.wantCar = id; if (!hasModel(carKey(id))) { loadCar(this.load, id); this.load.start(); } this.sfx('ist-door', { volume: 0.5 }); },
      paint: () => { this.ride.view.paint.color.set(paintOf(this.meta, this.ride.id).color); (this.ride.view.paint.userData.flake as { value: number }).value = paintOf(this.meta, this.ride.id).flake; if (this.meta.owned.includes(this.ride.id)) saveMeta(this.meta); },
      buy: (id) => { const c = CARS[id]; if (this.meta.owned.includes(id) || this.meta.wallet < c.price) return false; this.meta.wallet -= c.price; this.meta.owned.push(id); this.meta.car = id; saveMeta(this.meta); this.sfx('ist-coin', { volume: 0.6 }); return true; },
      who: (id) => { this.meta.who = id; saveMeta(this.meta); if (!hasHero(this.game, id)) { loadHero(this.load, id); this.load.start(); } this.sfx('ui-click', { volume: 0.5 }); },
      gloves: (k) => { this.meta.gloves = k; saveMeta(this.meta); if (k && !hasGloves(this.game)) { loadGloves(this.load); this.load.start(); } this.sfx('ui-click', { volume: 0.5 }); this.handsT = 3.6; },
      day: () => this.begin(false), free: () => this.openFree(),
    }));
  }
  private openFree(): void { this.meta.car = this.ride.id; this.phase = 'free'; this.setPanel(new FreePanel(this, this.host, this.meta, { sky: (h, r) => { this.town.hour = h; this.town.rain = r ? 0.8 : 0; this.town.relight(); }, go: () => this.begin(true), back: () => this.openGarage() })); }
  /** The picture moves into the part of the screen the board leaves free. */
  private shift(k: number): void { const { width: W, height: H } = this.scale, c = this.world.camera; if (k <= 0) { if (c.view?.enabled) c.clearViewOffset(); } else c.setViewOffset(W, H, -GARAGE_SHIFT.x * W * k, -GARAGE_SHIFT.y * H * k, W, H); }

  /** Off the kerb: a day's work, or a drive. */
  private begin(free: boolean): void {
    if (this.wantCar && this.wantCar !== this.ride.id) return; const m = this.meta; m.car = this.ride.id; saveMeta(m); this.free = free; this.day = this.newDay(free); this.errands.clear(); this.riding = false; this.walking = false; this.setPanel(null); this.phase = 'fly'; this.flyT = 0; this.t = 0; stopMusic(); this.sfx('start', { volume: 0.45 }); this.town.hour = this.day.hour; this.town.rain = this.day.rainAt(this.day.hour); this.town.relight(); this.town.outing.start(m.cam); this.fresh = true; this.ride.jump(); this.ride.car.manual = m.manual && !this.host.touch; this.laws = [];
    this.bar = new PlayHud(this, plan!, CARS[this.ride.id], this.day, this.host.touch, free); this.bar.show(false); this.bar.tap.on('pointerup', () => this.openMap()); this.makePad(); this.setScore(0);
  }
  private makePad(): void {
    const B: CarPadButton[] = this.host.touch ? [
      { id: 'gas', shape: 'pedal', x: 1192, y: 582, w: 136, h: 206, color: TOUCH_COLORS.gas, icon: 'gas', hit: { l: 14, r: Infinity, t: 26, b: Infinity } },
      { id: 'brake', shape: 'pedal', x: 1030, y: 614, w: 144, h: 142, color: TOUCH_COLORS.brake, icon: 'brake', hit: { l: 22, r: 12, t: 26, b: Infinity } },
      { id: 'cam', shape: 'round', x: 1226, y: 164, r: 41, color: TOUCH_COLORS.camera, icon: 'camera' }, { id: 'horn', shape: 'round', x: 1226, y: 264, r: 41, color: TOUCH_COLORS.horn, icon: 'horn' }, { id: 'fix', shape: 'round', x: 1226, y: 364, r: 41, color: TOUCH_COLORS.recover, icon: 'recover' },
    ] as CarPadButton[] : []; this.pad = new CarSteering(this, { touch: this.host.touch, buttons: B, ramp: 0.28, keyRamp: 0.24, tiltLock: 32 }); this.pad.pad?.setVisible(false); this.feet = new FootPad(this, this.host.touch);
  }

  // ---------------------------------------------------------------- keys

  /** Out of the car, or back in. */
  private doorway(): void {
    const O = this.town.outing, bar = this.bar!; if (this.moving || this.shotT > 0) return; if (O.stage === 'seat') { const no = O.leave(); if (no) { bar.toast('info', t(no === 'fast' ? 'outFast' : 'outRoom')); this.sfx('deny', { volume: 0.35 }); } else { this.ride.ind = 0; this.keyHint?.close(); } } else if (O.stage === 'foot') { if (O.seated || this.nearBench()) { O.rest(); return; } const no = O.back(); if (no) { bar.toast('info', no === 'far' ? t('inFar', { n: Math.round(O.off) }) : t('outRoom')); this.sfx('deny', { volume: 0.35 }); } }
  }
  /** The bench before them is nearer than the car's door. */
  private nearBench(): boolean { const O = this.town.outing; return O.bench >= 0 && O.off > 1.9; }
  private keyDown(e: KeyboardEvent): void {
    const p = this.panel; if (p && !p.closed) { if (p.key(e.code)) e.preventDefault(); return; } if (this.phase !== 'drive' || e.repeat || isModalOpen(this)) return; const c = this.ride.car, m = this.meta; if (this.town.outing.stage !== 'seat' && !['KeyM', 'KeyF', 'KeyJ', 'KeyR'].includes(e.code)) return;
    switch (e.code) {
      case 'KeyC': this.swapCam(); break; case 'KeyM': this.openMap(); break; case 'KeyF': case 'KeyJ': this.doorway(); break; case 'KeyR': this.recover(); break; case 'KeyH': this.horn(); break;
      case 'KeyQ': case 'KeyE': c.manual = true; m.manual = true; c.shift(e.code === 'KeyE' ? 1 : -1); break; case 'KeyG': c.manual = false; m.manual = false; break;
    }
  }
  private swapCam(): void { this.meta.cam = this.ride.swap(); this.sfx('move', { volume: 0.4 }); }
  private horn(): void { if (this.hornT > 0) return; this.hornT = 0.55; this.sfx(HORN[this.ride.id], { volume: 0.5 }); }
  private openMap(): void {
    if (this.phase !== 'drive' || this.panel) return; const O = this.town.outing, me = { x: O.x, z: O.z, yaw: O.yaw }; this.keyHint?.close(); this.pad?.pad?.setVisible(false); this.bar?.show(false); this.loops.quiet(); this.sfx('ui-click', { volume: 0.5 });
    this.setPanel(new MapScreen(this, this.host, plan!, this.places, this.day, me, !!this.day.job, { to: (sp) => { this.day.guide.set(sp, me.x, me.z, me.yaw); if (sp) this.sfx('ist-gate', { volume: 0.5 }); this.closeMap(); }, close: () => this.closeMap() }));
  }
  private closeMap(): void { this.setPanel(null); this.pad?.pad?.setVisible(!this.walking); this.feet?.walk(this.walking); this.bar?.show(true); this.pace.rest(); }

  // ---------------------------------------------------------------- moved by hand

  /** The picture goes dark, `f` puts the car elsewhere, the picture comes back. */
  private carry(f: () => void): void { if (this.moving) return; this.moving = true; this.tweens.add({ targets: this.veil, alpha: 1, duration: 220, onComplete: () => { f(); this.ride.jump(); this.pace.rest(); this.time.delayedCall(90, () => this.tweens.add({ targets: this.veil, alpha: 0, duration: 320, onComplete: () => { this.moving = false; } })); } }); }
  private setDown(sp: Spot): void { this.errands.settle(); this.town.outing.sit(); const t0 = this.town, near = Math.hypot(sp.x - this.ride.car.p[0], sp.z - this.ride.car.p[2]) < 60; if (near) { this.ride.place(sp.x, sp.z, sp.yaw); t0.traffic.room(sp.x, sp.z); } else t0.enter(sp.x, sp.z, sp.yaw, 4); if (this.day.guide.to) this.day.guide.set(this.day.guide.to, sp.x, sp.z, sp.yaw); }
  /** Back on the nearest street, on its wheels. */
  recover(): void { if (this.moving || this.phase !== 'drive') return; const O = this.town.outing; if (O.stage === 'foot') { this.carry(() => O.rescue()); return; } if (O.stage !== 'seat') return; this.carry(() => { const c = this.ride.car, sp = this.nearSpot(c.p[0], c.p[2]); if (sp) this.setDown(sp); if (!this.free) this.day.hour = Math.min(23.99, this.day.hour + 0.12); this.out = this.wet = 0; this.bar?.toast('info', t('turned')); }); }
  private nearSpot(x: number, z: number): Spot | null { const map = this.town.city.map; if (map.inside(x, z)) { const s = spotAt(this.town.net, x, z, undefined, 300); if (s && map.inside(s.x, s.z)) return s; } for (let k = 0.06; k < 1; k += 0.06) { const qx = x + (HOME.x - x) * k, qz = z + (HOME.z - z) * k; if (!map.inside(qx, qz)) continue; const s = spotAt(this.town.net, qx, qz, undefined, 160); if (s && map.inside(s.x, s.z)) return s; } return spotAt(this.town.net, HOME.x, HOME.z, undefined, 300); }

  // ---------------------------------------------------------------- every frame

  updateGame(_time: number, ms: number): void {
    const dt = Math.min(0.05, ms / 1000); this.t += dt; if (this.pace.frame()) this.applyPace(); if (!plan!.ready) plan!.work(2); this.hornT -= dt; this.ride.horn = this.hornT > 0.1;
    if (this.phase === 'garage' || this.phase === 'free') { this.idle(dt); this.panel?.update(dt); }
    else if (this.phase === 'fly') this.fly(dt);
    else if (this.panel) { this.panel.update(dt); this.town.world.camera.updateMatrixWorld(); }
    else if (this.phase === 'drive') this.drive(dt);
    else { const c = this.ride.car, P = c.pedals, go = Math.abs(c.speed) > 0.4; P.gas = 0; P.brake = go ? 1 : 0; P.hand = go ? 0 : 1; this.town.step(dt); this.town.draw(dt); }
    this.loops.update(dt);
  }

  /** The camera walks to and fro before the parked car. */
  private stroll(c: THREE.PerspectiveCamera): void {
    const r = this.ride, k = this.t * 0.16, s = CARS[r.id], a = r.car.yaw + 0.62 + 0.3 * Math.sin(k), d = 4.5 + s.len * 0.46 + 0.5 * Math.sin(k * 0.7 + 1); c.position.set(r.car.p[0] + Math.sin(a) * d, r.car.p[1] - s.cg + 1.18 + 0.28 * Math.sin(k * 0.53), r.car.p[2] + Math.cos(a) * d); c.up.set(0, 1, 0); const L = LOOK.set(r.car.p[0], r.car.p[1] - s.cg + s.high * 0.47, r.car.p[2]), f = this.town.outing.foot; if (f && this.near > 0.002) { const e = this.near * this.near * (3 - 2 * this.near), fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), y = f.y + f.w.b.J[1 * 3 + 1] + 0.14; c.position.lerp(EYE.set(f.x + fx * 1.18 + fz * 0.10, y + 0.26, f.z + fz * 1.18 - fx * 0.10), e); L.lerp(EYE.set(f.x + fx * 0.3, y, f.z + fz * 0.3), e); } c.lookAt(L); c.fov = 38; c.updateProjectionMatrix();
  }
  private idle(dt: number): void {
    const w = this.wantCar; if (w && hasModel(carKey(w))) { this.wantCar = null; if (w !== this.ride.id) { this.town.take(w, paintOf(this.meta, w)); this.odo0 = this.ride.car.odo; this.town.outing.wait(); } } const who = this.meta.who; if (who !== this.town.hero.id && hasHero(this.game, who)) { this.town.cast(this, who); this.town.outing.wait(); this.waveT = 0.35; } const gl = this.meta.gloves; if (gl !== this.town.hero.gloves && (!gl || hasGloves(this.game))) { this.town.hero.glove(this.game, gl); this.handsT = Math.max(this.handsT, 3); } this.handsT = Math.max(0, this.handsT - dt); this.near += ((this.handsT > 0.5 && this.town.outing.foot ? 1 : 0) - this.near) * Math.min(1, dt * 4.5); this.nod(dt); const p = this.ride.car.pedals; p.gas = 0; p.brake = 0; p.hand = 1; p.steer = -0.55; this.town.step(dt); this.town.draw(dt, 5, (c) => this.stroll(c)); this.loops.quiet(); this.ambience(0.6);
  }
  /** The driver shows their hands: seconds left; how far the camera has come to them. */ private handsT = 0; private near = 0;
  private waveT = 1.2; /** The day has only just begun: the driver is still getting in. */ private fresh = false;
  /** The driver beside the car: a look at the camera, a wave now and then. */
  private nod(dt: number): void { const f = this.town.outing.foot; if (!f) return; if (this.handsT > 0.35) { f.act = 'show'; f.look = 0; this.waveT = 9; return; } const c = this.world.camera.position, off = Math.atan2(c.x - f.x, c.z - f.z) - f.yaw, a = Math.atan2(Math.sin(off), Math.cos(off)); this.waveT -= dt; if (this.waveT < -1.9) this.waveT = 9 + Math.random() * 8; f.act = this.waveT < 0 ? 'hello' : 'none'; f.look = this.waveT < 2 || (this.t * 0.21) % 1 < 0.55 ? Math.max(-0.95, Math.min(0.95, a)) : 0.5 * Math.sin(this.t * 0.5); }
  /** From the kerb into the driver's view. */
  private fly(dt: number): void {
    this.flyT = Math.min(1, this.flyT + dt / 1.7); const k = ease(this.flyT), p = this.ride.car.pedals; p.gas = p.brake = 0; p.hand = 1; p.steer *= Math.exp(-dt * 4); this.shift(1 - k); this.town.step(dt); this.town.draw(dt, 5, (c) => { A.copy(c.position); Q0.copy(c.quaternion); const f = c.fov; this.stroll(c); B.copy(c.position); C1.copy(this.ride.view.root.position); const q = c.quaternion.clone(); c.position.lerpVectors(B, A, k); const far = c.position.distanceTo(C1), want = 3.2 + (B.distanceTo(C1) - 3.2) * (1 - k * 0.4); if (this.ride.cam === 'chase' && far < want) c.position.sub(C1).setLength(want).add(C1); c.position.y = Math.max(c.position.y, B.y); if (k > 0.98) c.position.copy(A); c.quaternion.copy(q).slerp(Q0, k); c.fov = 38 + (f - 38) * k; c.updateProjectionMatrix(); });
    this.loops.engine(this.ride.car.spec.tone); this.sounds(dt); if (this.flyT < 1) return;
    this.phase = 'drive'; this.shift(0); p.hand = 0; this.bar!.show(true); this.pad!.begin(); this.pad!.centre(); this.pace.rest(); this.keyHint = showKeyHelp(this, { bottom: 128, maxW: 620, x: 640 }); this.hintT = 2.5;
  }

  private steerCar(dt: number): void {
    const c = this.ride.car, P = c.pedals, k = this.controls, pad = padAxes(), s = this.pad!; s.update(dt); if (this.errands.holds) { P.steer = 0; P.gas = 0; P.brake = Math.abs(c.speed) > 0.4 ? 1 : 0; P.hand = 1; this.held = true; return; } if (this.held) { this.held = false; P.hand = 0; } if (this.pilot && !this.pilot.done) { this.pilot.drive(c, dt); return; }
    if (this.moving || this.shotT > 0) { P.steer = 0; P.gas = 0; const go = Math.abs(c.speed) > 0.4; P.brake = go ? 1 : 0; P.hand = go ? 0 : 1; this.held = true; return; } P.steer = s.steer(dt, k.axisX); const down = k.down || s.isDown('brake'), up = k.up || s.isDown('gas'); this.braked = down ? this.braked + dt : 0;
    // a key is a foot that presses first gently, then hard
    P.gas = Math.max(up ? Math.min(1, P.gas + dt * 3.6) : 0, pad.rt); P.brake = Math.max(down ? Math.min(1, 0.4 + this.braked * 0.95) : 0, pad.lt); P.hand = this.keys.hand.isDown ? 1 : 0; this.ride.back = this.keys.look.isDown; if (s.take('cam')) this.swapCam(); if (s.take('horn')) this.horn(); if (s.take('fix')) this.recover();
  }

  private held = false;

  private drive(dt: number): void {
    const T = this.town, r = this.ride, c = r.car, d = this.day, map = T.city.map, bar = this.bar!, O = T.outing, foot = O.stage !== 'seat'; if (this.feet!.take()) this.doorway(); if (!foot) this.steerCar(dt); T.hour = d.hour; T.rain = d.rainAt(d.hour); T.step(dt, O.stage === 'foot' && !this.moving ? this.feet!.read(dt, O.cam.yaw, this.controls, (x, y) => O.cam.turn(x, y)) : null); if (foot && this.feet!.hop() && O.stage === 'foot' && !O.busy && !this.moving) O.foot?.jump(); if (!foot) this.fresh = false; this.onFoot(foot && !this.fresh); this.errands.run(dt, d); this.along();
    // what the driver has done, and what it costs
    const me = this.me(), fx = c.p[0] + c.F[0] * c.ahead, fz = c.p[2] + c.F[2] * c.ahead; this.laws.length = 0; this.law.run(dt, fx, fz, c.yaw, Math.abs(c.kmh), this.laws); for (const e of d.run(dt, me, this.free ? [] : this.laws)) this.event(e); if (this.phase !== 'drive') return; this.setScore(Math.round(d.earned)); r.ind = d.guide.signal(Math.abs(c.speed)); if (r.car.gear < 0) r.ind = 0;
    this.border(dt, map.inside(O.x, O.z), foot); this.signs(dt, foot); this.knocks(); T.draw(dt, 3, this.shotT > 0 ? (q) => this.pose(q) : undefined); this.marks.update(dt, this.shotT > 0 ? [] : this.marks3, this.shotT > 0 || foot ? null : d.guide); this.photo(dt);
    const blink = (this.time.now % 667) < 333, near = d.job || foot ? null : d.near(c.p[0], c.p[2]), show = near && near.d < 45 ? near.o : null; bar.offer(show, d.hold, !show && this.shopNear ? this.shopNear : undefined); const go = this.goal(foot), here = !!d.step && !d.guide.to && !foot && O.stage === 'seat' && Math.abs(c.kmh) < 4;
    if (this.errands.holds) bar.tell('', t(this.errands.escort?.leg === 'out' ? 's_alight' : 's_board')); else if (here) bar.tell('F', t('getOut')); else if (O.seated) bar.tell('F', t('riseUp')); else if (O.stage === 'foot' && !(go.near && d.step) && this.nearBench()) bar.tell('F', t('sitDown')); else if (O.stage === 'foot' && !O.foot?.goal && O.off < 3 && !(go.near && d.step)) bar.tell('F', t('getIn')); else bar.tell('', ''); bar.update(dt, { foot: foot && !this.fresh, go: go.go, task: go.task, x: O.x, z: O.z, yaw: O.yaw, kmh: Math.abs(c.kmh), rpm: c.rpm, gear: c.gear < 0 ? 'R' : Math.abs(c.kmh) < 1 && c.pedals.gas < 0.05 ? 'N' : c.manual ? String(c.gear) : 'D' + c.gear, harm: c.harm, ind: r.ind, on: blink, helped: c.escOn, street: foot ? (O.floors.inside(O.x, O.z, true)?.name ?? this.law.name) : this.law.name, limit: this.law.limit, wrong: this.law.wrong, marks: this.marks2 }, c.health); bar.seat(r.cam === 'seat', !!r.view.screen); if (r.cam === 'seat' && r.view.screen) bar.onScreen(r.view.screen, clock(d.hour), this.town.city.light.night); this.sounds(dt); this.hints(dt);
  }
  /** At the wheel or on foot: which controls and clocks are there, what one hears. */
  private onFoot(foot: boolean): void {
    const O = this.town.outing, bar = this.bar!; if (foot !== this.walking) { this.walking = foot; this.pad?.pad?.setVisible(!foot); this.feet!.walk(foot); bar.walk(foot); if (foot) this.loops.quiet(); }
    this.feet!.offer(O.stage === 'seat' ? (Math.abs(this.ride.car.kmh) < 3 && this.shotT <= 0 && !this.moving ? 'out' : null) : O.stage !== 'foot' ? null : O.seated || this.nearBench() ? 'sit' : !O.foot?.goal && O.off < 6 ? 'in' : null); this.body(); for (const s of O.heard.splice(0)) if (s === 'step') this.sfx((O.floors.inside(O.x, O.z, true) ? 'ist-floor' : 'ist-step') + Math.floor(Math.random() * 4), { volume: 0.16 + 0.05 * Math.min(4, O.foot?.v ?? 0) }); else this.sfx('ist-door', { volume: s === 'door' ? 0.75 : 0.4, rate: s === 'door' ? 1 : 1.35 });
  }
  /** What the body of the walker goes through, to the ear. */
  private body(): void {
    const O = this.town.outing, wood = !!O.floors.inside(O.x, O.z, true), step = (volume: number, rate: number): void => this.sfx((wood ? 'ist-floor' : 'ist-step') + Math.floor(Math.random() * 4), { volume, rate });
    for (const [k, v] of O.felt.splice(0)) { if (k === 'jump') step(0.3, 1.25); else if (k === 'land') { step(0.28 + 0.07 * v, 0.8); this.sfx('ist-thud', { volume: 0.05 * v, rate: 0.9 }); } else if (k === 'thud') this.sfx('ist-thud', { volume: Math.min(0.6, 0.1 * v), rate: 1.05 }); else if (k === 'brush') { this.sfx('ist-brush', { volume: Math.min(0.4, 0.08 * v) }); if (v > 2 && this.time.now > this.sorry) { this.sorry = this.time.now + 5000; this.say('w_sorry'); } } else this.sfx('ist-brush', { volume: 0.2, rate: 0.8 }); }
  }
  private sorry = 0;
  private walking = false; private riding = false;
  /** What people say, the passenger's door, somebody who has taken their seat. */
  private along(): void {
    const E = this.errands, e = E.escort, j = this.day.job; for (const k of E.said.splice(0)) this.say(k); if (e?.sound) { this.sfx('ist-door', { volume: e.sound === 1 ? 0.7 : 0.4, rate: e.sound === 1 ? 1 : 1.35 }); e.sound = 0; } const on = !!e?.aboard; if (on && !this.riding && j) { this.sfx('up', { volume: 0.35 }); if (j.kind === 'guest') this.say('w_go', { to: named(j.stops[j.stops.length - 1].name) }); } this.riding = on;
  }
  /** What to do now when it is not driving, and where to on foot. */
  private goal(foot: boolean): { go: Look['go']; task: string; near: boolean } {
    const d = this.day, j = d.job, st = d.step, O = this.town.outing, e = this.errands.escort, home = { far: O.off, text: t('s_car'), icon: 'car' as const }; if (this.errands.holds) return { go: null, task: t(e?.leg === 'out' ? 's_alight' : 's_board'), near: false }; if (!j) return { go: foot && O.off > 12 ? home : null, task: '', near: false };
    if (st) { const far = Math.hypot(st.x - O.x, st.z - O.z), near = far < 90 && (foot || !d.guide.to); if (near) return { go: foot ? { far, text: named(j.stops[j.i].name), icon: PIN_OF[j.kind] } : null, task: t(!foot ? (st.what === 'door' ? 's_out_door' : 's_out') : st.what === 'door' ? 's_door' : st.what === 'guest' ? 's_guest' : j.i === j.stops.length - 1 ? 's_give' : 's_fetch'), near }; }
    return foot ? { go: home, task: t(e && !e.aboard ? 's_walk' : 's_back'), near: false } : { go: null, task: '', near: false };
  }
  private me(): Me { const O = this.town.outing, r = this.ride, c = r.car; let knock = 0, felled = 0; for (const k of r.bumps) { if (k.what !== 'ground') knock = Math.max(knock, k.dv); if (k.post?.down && k.post.kind !== POST.cone) felled++; } const scared = this.town.folk.scared; this.town.folk.scared = 0; const leg = this.law.leg; return { x: c.p[0], z: c.p[2], yaw: c.yaw, kmh: c.kmh, ax: c.ax, az: c.az, health: c.health, knock, felled, scared, onRoof: c.U[1] < 0.2 && Math.hypot(c.v[0], c.v[2]) < 1.5, red: leg >= 0 && this.town.traffic.light(leg) === 0 && Math.abs(c.kmh) < 4, foot: O.stage === 'seat' ? null : { x: O.x, z: O.z, v: O.foot?.v ?? 9 }, aboard: !!this.errands.escort?.aboard }; }
  /** The edge of the map, and the sea: a word first, then back to the street. */
  private border(dt: number, inside: boolean, foot: boolean): void {
    const c = this.ride.car; if (!inside) { if (this.seenIn) this.bar!.toast('info', t('edge')); this.out += dt * (foot || Math.abs(c.speed) > 2 ? 1 : 0.4); if (this.out > 4.5) { this.out = 0; this.recover(); } } else this.out = Math.max(0, this.out - dt * 2); this.seenIn = inside;
    const sea = !foot && c.p[1] < -0.35 && this.town.city.surf.at(c.p[0], c.p[2]) === G.none; if (sea) { if (this.wet === 0) { this.sfx('ist-splash', { volume: 0.8 }); this.ride.fx.bits(c.p[0], 0.1, c.p[2], c.v[0] * 0.3, c.v[2] * 0.3, 26, [[0.7, 0.8, 0.85], [0.9, 0.95, 1]], 0.09, 5); } this.wet += dt; if (this.wet > 0.9) { this.wet = 0.001; this.recover(); } } else this.wet = 0;
  }

  // ---------------------------------------------------------------- what happens

  private pay(n: number): void { this.meta.wallet = Math.max(0, this.meta.wallet + n); }
  private event(e: Ev): void {
    const bar = this.bar!, m = this.meta;
    switch (e.k) {
      case 'take': { const j = e.job; for (const [sp, q] of this.guests) if (sp === j.at) { this.town.folk.part(q, false); this.guests.delete(sp); if (j.kind === 'ride') this.errands.board(q); } if (j.kind === 'photo') { this.shotT = 2.8; this.shotA = this.angle(); this.say(`w_take_photo`); break; } if (j.kind === 'ride' && !this.errands.escort) this.errands.board(this.town.folk.guest(j.at, j.who, this.errands.riders)); if (j.kind === 'parcel') this.sfx('ist-door', { volume: 0.7 }); if (WALKS.includes(j.kind)) this.hintT = Math.min(this.hintT, 1.2); this.time.delayedCall(180, () => this.sfx('up', { volume: 0.4 })); const to = j.stops[j.stops.length - 1]; this.say('w_take_' + j.kind, { to: named(to.name) }); break; }
      case 'foot': this.errands.reached(e.job, e.step, e.last); this.sfx('ist-gate', { volume: 0.5 }); break;
      case 'stop': if (e.job.kind === 'ride' || e.job.kind === 'guest') this.errands.alight(); else this.sfx('ist-door', { volume: 0.7 }); if (!e.last) { bar.toast('good', t('stopOk'), `${e.job.i}/${e.job.stops.length}`); this.sfx('ist-gate', { volume: 0.5 }); } break;
      case 'gate': { const a = Math.abs(e.off); bar.toast(a < 2 ? 'good' : a < 5 ? 'gold' : 'bad', t(a < 1.2 ? 'onTime' : e.off > 0 ? 'late' : 'early'), `${e.off >= 0 ? '+' : '−'}${a.toFixed(1)}`); this.sfx('ist-gate', { volume: 0.6, rate: a < 2 ? 1.12 : 0.9 }); break; }
      case 'word': if (e.job.kind === 'parcel' && e.say === 'knock') bar.say(t('w_pk_knock')); else this.say('w_' + e.say); break;
      case 'done': this.pay(e.pay + e.tip); m.jobs++; bar.toast(e.stars > 3 ? 'good' : e.stars > 2 ? 'gold' : 'bad', t('done' + e.stars), '+₺' + (e.pay + e.tip)); if (e.streak >= 2) this.time.delayedCall(700, () => this.bar?.toast('gold', t('streak', { n: e.streak }))); this.sfx('ist-coin', { volume: 0.65 }); if (e.stars === 5) this.time.delayedCall(120, () => this.sfx('record', { volume: 0.4 })); this.keep(); break;
      case 'fine': if (!e.sum) break; this.pay(-e.sum); bar.toast('bad', t('fine_' + e.why, { kmh: e.kmh ?? 0, limit: e.limit ?? 0 }), '−₺' + e.sum); this.sfx('deny', { volume: 0.45 }); if (e.why === 'fast') { flash(this, 0xffffff, 130); this.sfx('ist-shutter', { volume: 0.7 }); } break;
      case 'fixed': this.pay(-e.sum); this.ride.mend(); bar.toast('good', t('fixed'), e.sum ? '−₺' + e.sum : ''); this.sfx('ist-clank', { volume: 0.5 }); this.time.delayedCall(260, () => this.sfx('ist-clank', { volume: 0.4, rate: 1.2 })); break;
      case 'whole': bar.toast('info', t('whole')); this.sfx('ist-gate', { volume: 0.4 }); break;
      case 'tow': this.pay(-e.sum); this.carry(() => { this.setDown(e.to); this.ride.mend(); this.bar?.toast('bad', t('tow'), e.sum ? '−₺' + e.sum : ''); }); break;
      case 'goal': bar.shout('goalHit'); this.sfx('fanfare', { volume: 0.5 }); this.time.delayedCall(1500, () => this.bar?.toast('gold', t('goalMore'))); break;
      case 'hour': if (e.h === 23) this.sfx('ist-gate', { volume: 0.4 }); break;
      case 'end': this.finish(e.win); break;
    }
  }
  private say(k: string, v?: Record<string, string>): void { const l = wordsOf(k), key = l.length ? l[Math.floor(Math.random() * l.length)] : k; this.bar?.say(t(key, v)); this.sfx('move', { volume: 0.25, rate: 0.8 }); }
  private finish(win: boolean): void {
    const m = this.meta, up = win && m.rank < RANKS.length - 1; m.days++; if (win) m.won++; if (up) m.rank++; m.best = Math.max(m.best, Math.round(this.day.earned)); this.keep(); this.phase = 'end'; this.pad?.end(); this.feet?.walk(false); this.feet?.offer(null); this.keyHint?.close(); this.bar!.shout('dayOver'); this.loops.quiet(); this.marks.clear(); this.setScore(Math.round(this.day.earned)); this.sfx(win ? 'fanfare' : 'ist-gate', { volume: 0.5 });
    this.time.delayedCall(1700, () => { this.bar?.show(false); this.setPanel(new DayEnd(this, this.host, this.day, m, up, () => { this.panel = null; this.endGame({ win, title: t(up ? 'endRank' : win ? 'endWin' : 'endLose'), delay: 200 }); })); });
  }
  /** The result screen's second helping: the day's earnings once more. */
  again(): void { this.meta.wallet += Math.round(this.day.earned); saveMeta(this.meta); }

  // ---------------------------------------------------------------- signs in the street, people at the kerb

  private signs(dt: number, foot: boolean): void {
    const d = this.day, c = this.ride.car, x = c.p[0], z = c.p[2], M3 = this.marks3, M2 = this.marks2; M3.length = M2.length = 0; const j = d.job, tg = d.target, folk = this.town.folk, st = d.step, O = this.town.outing, F = this.ride.frame.o, home = this.homeAt; home.x = F[0]; home.z = F[2];
    if (foot || (st && !d.guide.to)) { // where to on foot
      const near = !!st && Math.hypot(st.x - O.x, st.z - O.z) < 90; if (near && st && j) { M3.push({ at: st, y: st.y, icon: PIN_OF[j.kind], color: KIND_COLOR[j.kind], kind: 'spot', fill: d.hold, big: false }); M2.push({ x: st.x, z: st.z, kind: PIN_OF[j.kind], color: KIND_COLOR[j.kind], far: true, big: true }); } else if (foot && O.stage === 'foot' && O.off > 5) M3.push({ at: home, icon: 'car', color: SLATE, kind: 'spot', fill: 0, big: false });
    }
    else if (j && tg) { M3.push({ at: tg, icon: j.kind === 'rally' ? 'rally' : 'pin', color: j.kind === 'rally' ? RED : KIND_COLOR[j.kind], kind: j.kind === 'rally' ? 'gate' : 'column', fill: d.hold, big: true }); M2.push({ x: tg.x, z: tg.z, kind: 'pin', color: RED, far: true, big: true }); }
    else { for (const o of d.offers) { M3.push({ at: o.at, icon: PIN_OF[o.kind], color: KIND_COLOR[o.kind], kind: 'column', fill: Math.hypot(o.at.x - x, o.at.z - z) < 16 ? d.hold : 0, big: false }); M2.push({ x: o.at.x, z: o.at.z, kind: PIN_OF[o.kind], color: KIND_COLOR[o.kind], far: true, big: false }); } const g = d.guide.to; if (g && !d.offers.some((o) => o.at === g)) { M3.push({ at: g, icon: 'pin', color: RED, kind: 'column', fill: 0, big: true }); M2.push({ x: g.x, z: g.z, kind: 'pin', color: RED, far: true, big: true }); if (Math.hypot(g.x - x, g.z - z) < 11 && Math.abs(c.kmh) < 12) { d.guide.set(null); this.sfx('up', { volume: 0.45 }); } } }
    this.shopNear = null; const hurt = c.health < 0.6; let best: Spot | null = null, bd = 1e9; for (const s of this.places.shops) { const q = Math.hypot(s.x - x, s.z - z); if (q < bd) { bd = q; best = s; } } for (const s of this.places.shops) { if (j || foot) break; const far = hurt && s === best; M3.push({ at: s, icon: 'shop', color: PETROL, kind: 'column', fill: Math.hypot(s.x - x, s.z - z) < 16 ? d.hold : 0, big: false }); M2.push({ x: s.x, z: s.z, kind: 'shop', color: PETROL, far, big: false }); } if (best && bd < 24 && !j && !foot) this.shopNear = { cost: this.free ? 0 : fixPrice(c.health) };
    if (this.town.outing.foot) M2.push({ x: c.p[0], z: c.p[2], kind: 'car', color: SLATE, far: true, big: false });
    for (const q of this.places.cams) if (Math.hypot(q.x - x, q.z - z) < 260) M2.push({ x: q.x, z: q.z, kind: 'cam', color: SLATE, far: false, big: false });
    // whoever called stands there; while the car waits they come to the door
    const want = new Map<Spot, number>(); for (const o of d.offers) if ((o.kind === 'ride' || o.kind === 'parcel') && Math.hypot(o.at.x - x, o.at.z - z) < 110) want.set(o.at, o.who); if (j?.kind === 'parcel' && tg && Math.hypot(tg.x - x, tg.z - z) < 110) want.set(tg, j.who + j.i * 71 + 9);
    for (const [s, q] of [...this.guests]) if (!want.has(s)) { this.guests.delete(s); folk.part(q, true); } for (const [s, w] of want) if (!this.guests.has(s)) this.guests.set(s, folk.guest(s, w, this.errands.riders));
    for (const [s, q] of this.guests) { const here = Math.hypot(s.x - x, s.z - z) < 14, k = here ? ease(d.hold) * 0.72 : 0, gx = q.tx + (x - q.tx) * k, gz = q.tz + (z - q.tz) * k, mv = Math.hypot(gx - q.x, gz - q.z); q.x = gx; q.z = gz; q.v = mv / dt; q.mode = here ? 'corner' : 'stare'; q.yaw = Math.atan2(x - q.x, z - q.z); }
  }
  /** Where the car stands, for the sign over it. */
  private homeAt = { x: 0, z: 0 };

  // ---------------------------------------------------------------- the photograph

  /** For a picture the camera stands before the car. */
  private pose(c: THREE.PerspectiveCamera): void { const r = this.ride, s = CARS[r.id], a = r.car.yaw + this.shotA, d = 4.2 + s.len * 0.5; c.position.set(r.car.p[0] + Math.sin(a) * d, r.car.p[1] - s.cg + 1.25, r.car.p[2] + Math.cos(a) * d); c.position.y = Math.max(c.position.y, this.town.city.surf.height(c.position.x, c.position.z) + 0.7); c.up.set(0, 1, 0); c.lookAt(r.car.p[0], r.car.p[1] - s.cg + s.high * 0.55, r.car.p[2]); c.fov = 42; c.updateProjectionMatrix(); }
  private shotA = 0.72;
  /** From where the sea is behind the car (or at least grass and trees), its face to the camera if it can be. */
  private angle(): number {
    const c = this.ride.car, s = this.town.city.surf, d0 = 4.2 + CARS[this.ride.id].len * 0.5; let best = 0.72, q = -1e9; for (const a of [0.72, -0.72, 2.4, -2.4]) { const y = c.yaw + a, sx = Math.sin(y), sz = Math.cos(y); let v = Math.abs(a) < 1 ? 0.7 : 0; if (s.at(c.p[0] + sx * d0, c.p[2] + sz * d0) === G.plot) v -= 2; for (const d of [30, 60, 110, 180, 280]) { const x = c.p[0] - sx * d, z = c.p[2] - sz * d, g = s.at(x, z); v += g === G.none ? (z > c.p[2] ? 1 : 0) : g === G.sand || g === G.pier || g === G.rock ? 0.6 : g === G.grass ? 0.3 : 0; } if (v > q) { q = v; best = a; } } return best;
  }
  private photo(dt: number): void {
    if (this.shotT <= 0) return; const was = this.shotT; this.shotT -= dt; this.bar!.root.setVisible(this.shotT <= 0); if (this.shotT <= 0) this.ride.jump(); if (!(was > 1.7 && this.shotT <= 1.7)) return; flash(this, 0xffffff, 190); this.sfx('ist-shutter', { volume: 0.8 });
    // the very picture on the screen, in a white frame
    const W = 332, H = 256, key = 'ist-snap'; if (this.textures.exists(key)) this.textures.remove(key); const tex = this.textures.createCanvas(key, W, H)!, x = tex.getContext(), src = this.world.renderer.domElement; this.world.render(); x.fillStyle = '#fbf7ec'; x.fillRect(0, 0, W, H); const ch = src.height * 0.9, cw = Math.min(src.width, (ch * 304) / 192); x.drawImage(src, (src.width - cw) / 2, src.height * 0.05, cw, ch, 14, 14, 304, 192); x.fillStyle = '#4a3420'; x.font = 'italic 800 22px Nunito, sans-serif'; x.textAlign = 'center'; x.fillText(named(this.nearView()), W / 2, 238, 300); tex.refresh();
    this.snap?.destroy(); const c = (this.snap = this.add.container(640, 380, [this.add.image(0, 0, key)]).setDepth(9200).setAngle(-14).setScale(0.6).setAlpha(0)); this.tweens.add({ targets: c, alpha: 1, scale: 1.12, angle: -5, y: 330, duration: 340, ease: 'Back.easeOut' }); this.tweens.add({ targets: c, x: 1420, angle: 16, delay: 1900, duration: 420, ease: 'Cubic.easeIn', onComplete: () => c.destroy() });
  }
  private nearView(): { tr: string; en: string } { const c = this.ride.car; return [...this.places.views].sort((a, b) => Math.hypot(a.x - c.p[0], a.z - c.p[2]) - Math.hypot(b.x - c.p[0], b.z - c.p[2]))[0]?.name ?? { tr: '', en: '' }; }

  // ---------------------------------------------------------------- sounds and hints

  private knocks(): void {
    for (const k of this.ride.bumps) { if (k.what === 'ground') { if (k.dv > 1.6) this.sfx('ist-knock', { volume: Math.min(0.6, k.dv * 0.12) }); continue; } const v = clamp(k.dv / 9); if (k.dv > 5) { this.sfx('ist-crash', { volume: 0.45 + v * 0.5 }); if (k.dv > 6.5) this.sfx('ist-glass', { volume: 0.4 }); } else if (k.dv > 0.6) this.sfx('ist-knock', { volume: 0.25 + v * 0.7 }); else if (k.scrape > 3) this.sfx('ist-scrape', { volume: 0.25 }); const q = k.post; if (q) { if (q.kind === POST.tree && k.dv > 1.5) this.sfx('ist-leaves', { volume: 0.5 }); else if (q.down) this.sfx('ist-clank', { volume: 0.55, rate: q.kind === POST.cone || q.kind === POST.bin ? 1.5 : 0.85 }); } if (k.dv > 1.2) padRumble(60 + v * 200, 0.3 + v * 0.7); }
    for (const h of this.town.traffic.honks) { const c = this.ride.car, dx = h.x - c.p[0], dz = h.z - c.p[2], d = Math.hypot(dx, dz); if (d < 45) this.sfx('ist-honk', { volume: 0.4 * (1 - d / 50), pan: clamp((-dx * Math.cos(this.ride.facing) + dz * Math.sin(this.ride.facing)) / (d + 4), -1, 1) }); }
  }
  /** The streets, the sea, the night. */
  private ambience(k: number): void {
    const T = this.town, L = this.loops, x = T.outing.x, z = T.outing.z, night = T.city.light.night, shore = T.city.map.toShore(x, z), inside = T.outing.foot?.room ? 0.28 : this.ride.cam === 'seat' ? 0.5 : 1; L.set('city', (0.16 + 0.1 * (1 - night)) * k * inside); L.set('sea', clamp(1 - shore / 170) * 0.4 * k * inside); L.set('cricket', night * clamp(1 - T.rain * 2) * 0.09 * k * inside); L.set('rain', T.rain * 0.3 * (inside + 0.2) * k);
    let near = 0, pan = 0; for (const q of T.traffic.cars) { const dx = q.px - x, dz = q.pz - z, d = Math.hypot(dx, dz); if (d > 40) continue; const v = (1 - d / 40) ** 2 * Math.min(1, q.v / 9); if (v > near) { near = v; pan = (-dx * Math.cos(this.ride.facing) + dz * Math.sin(this.ride.facing)) / (d + 6); } } L.set('near', near * 0.34 * k * inside, 0.95, pan * 0.7);
    if (shore < 160 && night < 0.4 && T.rain < 0.3) { this.gullT -= this.game.loop.delta / 1000; if (this.gullT <= 0) { this.gullT = 9 + Math.random() * 16; this.sfx('ist-gull', { volume: 0.12 + 0.1 * Math.random(), pan: Math.random() * 1.6 - 0.8 }); } }
  }
  private sounds(dt: number): void {
    const r = this.ride, c = r.car, s = c.spec, L = this.loops, sp = Math.hypot(c.v[0], c.v[2]), seat = r.cam === 'seat'; if (this.walking) { L.quiet(); this.ambience(1); return; } L.engine(s.tone); this.ambience(1); const load = clamp(c.throttle), loud = (s.tone === 'smooth' ? 0.24 : s.tone === 'turbo' ? 0.34 : 0.38) * (0.62 + 0.38 * clamp(c.rpm / s.red)) * (seat ? 0.8 : 1); L.revs(c.rpm, 0.12 + load * 0.88, loud); L.set('whine', s.tone === 'turbo' || s.tone === 'diesel' ? c.boost * clamp(c.rpm / 3500) * 0.05 : c.gear < 0 ? 0.05 * clamp(sp / 5) : 0, s.tone === 'turbo' || s.tone === 'diesel' ? 0.7 + c.boost * 0.9 : 0.3 + sp * 0.12);
    if (this.blow > 0.55 && load < 0.1 && s.tone === 'turbo') { this.blow = 0; this.sfx('ist-blow', { volume: 0.22 }); } this.blow = load > 0.6 ? c.boost : this.blow * Math.exp(-dt * 3); if (c.gear !== this.gear) { if (this.phase === 'drive') this.sfx('ist-shift', { volume: s.shift > 0.25 ? 0.3 : 0.14 }); this.gear = c.gear; }
    let slip = 0, soft = 0; for (const w of c.wheels) { slip = Math.max(slip, w.slip * clamp(w.load / 1800)); if (w.cls === G.sand || w.cls === G.grass || w.cls === G.yard) soft += 0.25; } const wet = this.town.city.light.wet; L.set('squeal', c.airborne > 0.2 ? 0 : clamp((slip - 1.2) * 1.1) * (1 - soft) * (1 - wet * 0.85) * clamp(sp / 5) * 0.32, 0.9 + clamp(sp / 40) * 0.25); L.set('road', clamp(sp / 38) * 0.5 * (seat ? 0.8 : 1), 0.7 + sp * 0.014); L.set('spray', wet * clamp(sp / 24) * 0.24, 0.9 + sp * 0.008); L.set('wind', clamp((sp - 12) / 45) ** 1.4 * 0.5, 0.8 + sp * 0.008); L.set('gravel', soft * clamp(sp / 8) * 0.36, 0.8 + sp * 0.02);
    const on = r.ind !== 0 && this.time.now % 667 < 333; if (on !== this.tick) { this.tick = on; if (r.ind || !on) this.sfx(on ? 'ist-tick' : 'ist-tock', { volume: seat ? 0.32 : 0.16 }); }
  }
  /** Each thing is said once in the life of a driver. */
  private hints(dt: number): void {
    this.hintT -= dt; if (this.hintT > 0 || this.moving || this.shotT > 0 || this.bar!.busy) return; const m = this.meta, d = this.day, once = (k: string): boolean => { if (m.hints.includes(k)) return false; m.hints.push(k); saveMeta(m); this.bar!.hint(k); this.hintT = 11; return true; };
    const tch = this.host.touch ? '_t' : '', foot = this.walking; if (foot) { if (this.town.outing.stage === 'foot' && !d.step) once('h_feet' + tch); return; } if (this.free) { if (once('h_map')) return; if (this.town.city.venues.list.some((v) => Math.hypot(v.x - this.ride.car.p[0], v.z - this.ride.car.p[2]) < 30)) once('h_free' + tch); return; } if (d.job) { if (d.step && once('h_walk' + tch)) return; if (once('h_nav')) return; if (d.job.t > 25) once('h_rules'); return; } if (once('h_seek')) return; if (this.ride.car.health < 0.6) once('h_shop'); if (d.done > 1) once('h_map');
  }

  // ---------------------------------------------------------------- tests and store art

  /** Straight to the wheel: a car, a place, an hour, a sky. */
  go(id: CarId, color: number, flake: number, x: number, z: number, hour: number, rain: number, warm = 6): void { const sp = spotAt(this.town.net, x, z, undefined, 300)!; this.town.hour = hour; this.town.rain = rain; this.town.take(id, { color, flake }); this.meta.car = id; if (this.phase === 'garage' || this.phase === 'free') { this.begin(true); this.flyT = 0.999; } this.free = true; this.day.hour = this.town.hour = hour; this.town.rain = rain; this.day.rainAt = () => rain; this.town.relight(); this.town.enter(sp.x, sp.z, sp.yaw, warm); this.pace.rest(); }
  /** Fetches a car's model. */
  need(id: CarId): Promise<void> { if (!hasModel(carKey(id))) { loadCar(this.load, id); this.load.start(); } return new Promise((ok) => { const look = (): void => { if (hasModel(carKey(id))) ok(); else setTimeout(look, 80); }; look(); }); }
  /** The test driver takes over for a drive to a place. */
  auto(x: number, z: number): boolean { const T = this.town, m = T.city.map, c = this.ride.car, h = m.nearest(c.p[0], c.p[2], 60, (e) => e.net)!, g = m.nearest(x, z, 160, (e) => e.net)!, d = h.e.lf ? 1 : -1, w = T.net.way(h.e, h.s, d, g.e, g.s); this.pilot = w ? new Pilot(T.net, w, 0) : null; return !!w; }
  hold(l: number): void { holdPace(l); this.applyPace(); }
}
