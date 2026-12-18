// Apex Cup: the play scene. A championship of three cups, four circuits each, three laps against
// three rivals (or, online, one race against a friend with two bots). The simulation is sim.ts; this
// scene builds each circuit in 3D (venue.ts), poses the cars, reads the controls, runs the race's
// phases (fly-in, start lights, race, finish), the results, the garage and the cup standings, and
// adds the juice: dust and smoke, tyre marks, the nitro flame, drift sparks, splashes, shakes and sounds.
import { Phaser, ArcadeScene, Controls, CarSteering, t, loc, storage, labelAt, fitWidth, Para, isEasy, isLandscape, showKeyHelp, keyHelpDue, TOUCH_COLORS, net, quickChat, isModalOpen, HUD_MARGIN, type CarPadButton, type KeyHelpHint, type QuickChat } from '@core';
import { World3D, THREE } from '@core/three';
import { buildTrack, locate, locateAll, pointAt, type BuiltTrack } from './track';
import { TRACKS, CUPS, RACES_PER_CUP } from './tracks';
import { Race, Car, Driver, seeded, LAPS, NO_INPUT, type Input, type RaceEvent, type CarSpec } from './sim';
import {
  TUNING, STOCK, RIVALS, PLAYER_COLOR, CUP_POINTS, COIN_CASH, COIN_SCORE, CHAMPION_SCORE,
  newRun, playerSpec, rivalSpec, rivalDriverPace, raceIndex, prize, coinCash, placeScore, trophyScore, nitroCap, supplyPrice,
  type Tuning, type RunState, type Supply,
} from './campaign';
import { buildVenue, lookOf, type Venue } from './venue';
import { CarView, blobGeometry } from './carview';
import { carMaterial } from './kit';
import { chosenVehicle, vehicleOf, type CarModel, type VehicleId } from './vehicles';
import { cash, addCash, spend, levels, type Purchase } from './progress';
import { Particles, SkidMarks } from './fx3d';
import { RaceHud, paintHudIcons } from './hud';
import { ResultsPanel, GaragePanel, StandingsPanel, type ResultRow, type StandRow } from './panels';
import { S_BANNER, S_BANNER_SUB, S_HINT_HEAD, S_HINT_BODY, S_NAME, S_NAME_ME, shoutStyle, popStyle, pop, placeShout, raceTitle, driftStyle } from './callouts';
import { money } from './strings';
import {
  SEND_MS, INTERP_MS, PHASES, packSnapshot, carState, unpackEvents, applyLerp, copyDiscrete,
  type Snapshot, type InputMsg, type Phase, type CarState,
} from './online';

/**
 * The camera: a high three-quarter view that keeps north up (like the overhead racers it is
 * inspired by), looking a little ahead of the car along its velocity. Portrait (phones) uses a
 * wider lens from further away so the narrow screen still shows the road ahead.
 */
/**
 * How much larger the track and the cars look than in 1.3 (owner request, 1.3.3: a wider road
 * and bigger cars in the same proportion). The camera comes closer by this factor and keeps its
 * angle and lens, which shows exactly what a world scaled by it would: the road, the cars and
 * the scenery all grow together, and the driving, the AI and the tracks stay as they were. Its
 * look-ahead and fog shrink with it, so they cover the same part of the screen. 1 = as in 1.3.
 */
const VIEW_SCALE = 1.15;
const view = (c: { fov: number; dist: number; pitch: number; ahead: number; maxAhead: number }) =>
  ({ ...c, dist: c.dist / VIEW_SCALE, ahead: c.ahead / VIEW_SCALE, maxAhead: c.maxAhead / VIEW_SCALE });
/** The dynamic zoom (`zoomTarget`): its limits, and the turn ahead (radians) that brings it fully in. */
const ZOOM = { straight: 1.12, bend: 0.88, fullBend: 1.1 };
const CAM = {
  landscape: view({ fov: 40, dist: 23, pitch: 1.0, ahead: 0.4, maxAhead: 6 }),
  portrait: view({ fov: 50, dist: 34, pitch: 1.08, ahead: 0.34, maxAhead: 4.5 }),
};
/** Right-thumb buttons on touch screens, from the bottom-right corner (DRIFT over GAS: a thumb on it holds both). */
const PEDALS = {
  landscape: { gas: { dx: 100, dy: 154, w: 150, h: 220 }, brake: { dx: 262, dy: 110, w: 132, h: 132 }, nitro: { dx: 262, dy: 272, r: 58 }, drift: { dx: 100, dy: 342, r: 56 } },
  portrait: { gas: { dx: 90, dy: 150, w: 136, h: 210 }, brake: { dx: 230, dy: 110, w: 120, h: 124 }, nitro: { dx: 230, dy: 258, r: 54 }, drift: { dx: 90, dy: 332, r: 52 } },
};
/** Spark colours under the rear wheels: the drift's charge tier 1 and 2. */
const TIER_COLORS = [0xffffff, 0x5fd4ff, 0xff9a2e];
/** Where the race card, its line and a shout sit (y), per orientation. */
const BANNER_Y = { landscape: [250, 318, 300], portrait: [420, 488, 520] };
const HINT_KEY = 'apex-cup:hint';
const CAR_NAMES = ['you', 'Kaan', 'Mila', 'Viktor'];
/** Online: host (the open-wheel race car), guest (the futuristic racer), two bots (Kaan's and Mila's cars). */
const ONLINE_MODELS: CarModel[] = ['race', 'race-future', RIVALS[0].model, RIVALS[1].model];
const ONLINE_COLORS = [PLAYER_COLOR, 0x4f86e8, RIVALS[0].color, RIVALS[1].color];
/** Seconds before a race with every rival home ends for a player still on track. */
const LATE_WAIT = 3.2;
const MAX_RACE = 300;

const tmpV = new THREE.Vector3();
/** The guest's own car: these events come from its local step, not the host's snapshots. */
const OWN_EVENTS = new Set<RaceEvent['type']>(['wall', 'jump', 'land', 'drift', 'tier', 'boost', 'spoil']);

export class PlayScene extends ArcadeScene {
  // the world
  world!: World3D;
  private flat!: THREE.MeshLambertMaterial;
  /** The vehicles' material (the Car Kit's colour map). */
  private carMat!: THREE.MeshLambertMaterial;
  /** The player's vehicle (solo; the garage's VEHICLE screen changes it). */
  vehicle: VehicleId = 'open';
  private blobGeo!: THREE.BufferGeometry;
  private views: CarView[] = [];
  venue: Venue | null = null;
  private pickupMeshes: THREE.Object3D[] = [];
  private pickupGeo: Record<'coin' | 'nitro', THREE.BufferGeometry[]> | null = null;
  private pickupMat: Record<'coin' | 'nitro', THREE.Material[]> | null = null;
  private dust!: Particles;
  private glow!: Particles;
  private marks!: SkidMarks;
  private marker!: THREE.Mesh;
  private camPos = new THREE.Vector3();
  private camLook = new THREE.Vector3();
  private lookAhead = new THREE.Vector3();
  private camShake = 0;
  /** The dynamic zoom (1 = the base view): out a little on fast straights, in through bends. */
  private camZoom = 1;
  private fovKick = 0;
  private portrait = false;

  // the race
  track!: BuiltTrack;
  race!: Race;
  player!: Car;
  cars: Car[] = [];
  drivers = new Map<Car, Driver>();
  private basePace = new Map<Car, number>();
  private aiDelay = new Map<Car, number>();
  private auto!: Driver;
  colors: number[] = [];
  names: string[] = [];
  phase: Phase = 'intro';
  phaseT = 0;
  private count = 0;
  lateT = -1;
  /** Test hook: the player's car drives itself (store art, checks). */
  autopilot = false;
  private wrongT = 0;
  private wrongShown = -9;
  private recoverCd = 0;
  private landCd = 0;

  // the championship
  tune: Tuning = TUNING.normal;
  run!: RunState;
  /** The wallet at the start of the race (the HUD adds this race's coins to it). */
  purse = 0;
  /** The garage panel while it is open (a test hook). */
  garage: GaragePanel | null = null;

  // ui
  private controls!: Controls;
  private steering!: CarSteering;
  rhud!: RaceHud;
  private plates: Phaser.GameObjects.Image[] = [];
  private startLights!: Phaser.GameObjects.Graphics;
  private bannerObjs: Phaser.GameObjects.Image[] = [];
  private hint: Phaser.GameObjects.Container | null = null;
  private keyHint: KeyHelpHint | null = null;
  private keyR: Phaser.Input.Keyboard.Key | null = null;
  private keyDrift: Phaser.Input.Keyboard.Key | null = null;
  private engine: Phaser.Sound.BaseSound | null = null;
  private skidSnd = 0;

  // online
  online = false;
  private seat = 0;
  private chat: QuickChat | null = null;
  private sendAcc = 0;
  private peerIn: InputMsg = { s: 0, t: 0, n: 0, d: 0 };
  private peerSeen = { n: 0 };
  private peerReady = false;
  private myPress = { n: 0 };
  private evQueue: RaceEvent[] = [];
  private snaps: Array<{ at: number; s: Snapshot }> = [];
  private lastSnap: Snapshot | null = null;
  private ended = false;
  private firstHomeT = -1;

  createGame(): void {
    this.views = [];
    this.venue = null;
    this.pickupMeshes = [];
    this.cars = [];
    this.drivers = new Map();
    this.basePace = new Map();
    this.aiDelay = new Map();
    this.plates = [];
    this.bannerObjs = [];
    this.hint = null;
    this.keyHint = null;
    this.phase = 'intro';
    this.phaseT = 0;
    this.count = 0;
    this.lateT = -1;
    this.wrongT = 0;
    this.wrongShown = -9;
    this.recoverCd = 0;
    this.landCd = 0;
    this.camShake = 0;
    this.camZoom = 1;
    this.fovKick = 0;
    this.autopilot = false;
    this.skidSnd = 0;
    this.online = net.active;
    this.seat = this.online ? net.seat : 0;
    this.chat = null;
    this.sendAcc = 0;
    this.peerIn = { s: 0, t: 0, n: 0, d: 0 };
    this.peerSeen = { n: 0 };
    this.peerReady = false;
    this.myPress = { n: 0 };
    this.evQueue = [];
    this.snaps = [];
    this.lastSnap = null;
    this.ended = false;
    this.firstHomeT = -1;
    this.portrait = !isLandscape();
    this.tune = isEasy() && !this.online ? TUNING.easy : TUNING.normal;
    this.run = newRun(this.tune);
    this.purse = 0;
    this.garage = null;

    const cam = CAM[this.portrait ? 'portrait' : 'landscape'];
    this.world = new World3D(this, { fov: cam.fov, background: 0x9fd6ff, fog: { color: 0xcfeaff, near: cam.dist + 22 / VIEW_SCALE, far: cam.dist + 90 / VIEW_SCALE }, far: 260 });
    const sun = this.world.addLights({ sky: 0xeaf6ff, ground: 0x7a8a5a, ambient: 1.55, intensity: 2.4, dir: [-0.5, 1, 0.35], extent: 34 });
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.far = 160;
    this.flat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.carMat = carMaterial();
    this.blobGeo = blobGeometry();

    // the controls: keys from the core; on touch screens the car pad (steering + four buttons)
    this.controls = new Controls(this, {});
    const { width: W, height: H } = this.scale;
    const P = PEDALS[this.portrait ? 'portrait' : 'landscape'];
    const buttons: CarPadButton[] = [
      { id: 'gas', shape: 'pedal', x: W - P.gas.dx, y: H - P.gas.dy, w: P.gas.w, h: P.gas.h, color: TOUCH_COLORS.gas, icon: 'gas', hit: { left: 8, top: 20, right: Infinity, bottom: Infinity } },
      { id: 'brake', shape: 'pedal', x: W - P.brake.dx, y: H - P.brake.dy, w: P.brake.w, h: P.brake.h, color: TOUCH_COLORS.brake, icon: 'brake', hit: { left: 30, top: 16, right: Infinity, bottom: Infinity } },
      // a thumb on NITRO or DRIFT keeps the gas on; DRIFT is held through the bend
      { id: 'nitro', shape: 'round', x: W - P.nitro.dx, y: H - P.nitro.dy, r: P.nitro.r, color: TOUCH_COLORS.boost, icon: 'boost', count: true, holds: 'gas' },
      { id: 'drift', shape: 'round', x: W - P.drift.dx, y: H - P.drift.dy, r: P.drift.r, color: TOUCH_COLORS.dodge, icon: 'dodge', holds: 'gas' },
    ];
    this.steering = new CarSteering(this, { touch: this.controls.touchUi, buttons });
    this.keyR = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.R) ?? null;
    this.keyDrift = this.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.SHIFT) ?? null;

    // effects
    this.dust = new Particles(1100, false, H);
    this.glow = new Particles(500, true, H);
    this.dust.setFov(cam.fov);
    this.glow.setFov(cam.fov);
    this.marks = new SkidMarks(1600, 10);
    this.world.scene.add(this.marks.mesh, this.dust.points, this.glow.points);
    this.buildPickupKit();

    // a bobbing arrow over the player's car
    const mgeo = new THREE.RingGeometry(0.95, 1.18, 28);
    mgeo.rotateX(-Math.PI / 2);
    this.marker = new THREE.Mesh(mgeo, new THREE.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: 0.85, depthWrite: false }));
    this.marker.renderOrder = 2;
    this.world.scene.add(this.marker);

    // the cars: the player's chosen vehicle and the three rivals (online: host, guest and two bots)
    this.vehicle = chosenVehicle().id;
    const models: CarModel[] = this.online ? ONLINE_MODELS : [chosenVehicle().model, ...RIVALS.map((r) => r.model)];
    this.colors = this.online ? ONLINE_COLORS : [PLAYER_COLOR, ...RIVALS.map((r) => r.color)];
    this.names = this.online
      ? [0, 1, 2, 3].map((i) => (i === this.seat ? t('you') : i < 2 ? (net.peerName || t('opponent')) : RIVALS[i - 2].name))
      : CAR_NAMES.map((n) => (n === 'you' ? t('you') : n));
    for (const m of models) {
      const v = new CarView(m, this.carMat, this.blobGeo);
      this.views.push(v);
      this.world.scene.add(v.root, v.shadow);
    }

    // the HUD
    paintHudIcons(this);
    if (!this.online) this.hud.setLives(this.run.entries, this.tune.entries);
    this.rhud = new RaceHud(this, { touch: !!this.steering.pad, online: this.online, rivalName: '', hud: this.hud });
    this.startLights = this.add.graphics().setDepth(7000).setScrollFactor(0).setVisible(false);
    this.plates = this.names.map((n, i) => {
      const me = i === this.seat;
      const img = labelAt(this, 0, 0, n, me ? S_NAME_ME : S_NAME).setDepth(5000).setScrollFactor(0);
      if (img.width > 220) img.setScale(220 / img.width);
      img.setVisible(false);
      return img;
    });

    if (this.cache.audio.exists('engine')) {
      this.engine = this.sound.add('engine', { loop: true, volume: 0 });
      try { this.engine.play(); } catch { /* audio locked */ }
    }
    const onPause = () => { this.engine?.pause(); this.hint?.setVisible(false); };
    const onResume = () => { this.engine?.resume(); this.hint?.setVisible(true); };
    this.events.on(Phaser.Scenes.Events.PAUSE, onPause);
    this.events.on(Phaser.Scenes.Events.RESUME, onResume);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off(Phaser.Scenes.Events.PAUSE, onPause);
      this.events.off(Phaser.Scenes.Events.RESUME, onResume);
      this.engine?.stop();
      this.engine?.destroy();
      this.engine = null;
      this.venue?.dispose();
      this.venue = null;
      for (const v of this.views) v.dispose();
      this.views = [];
      if (this.keyR) this.input.keyboard?.removeKey(this.keyR);
      if (this.keyDrift) this.input.keyboard?.removeKey(this.keyDrift);
      this.keyR = null;
      this.keyDrift = null;
    });

    if (this.online) this.setupOnline();
    this.startRace();
  }

  // ---------------------------------------------------------------- shared kit

  /** The pickups' meshes: a gold coin and a red nitro can (shared geometry). */
  private buildPickupKit(): void {
    const coin = new THREE.CylinderGeometry(0.34, 0.34, 0.09, 18);
    coin.rotateZ(Math.PI / 2);
    const can = new THREE.CylinderGeometry(0.2, 0.2, 0.56, 12);
    const cap = new THREE.CylinderGeometry(0.09, 0.09, 0.14, 8);
    cap.translate(0, 0.34, 0);
    this.pickupGeo = { coin: [coin], nitro: [can, cap] };
    this.pickupMat = {
      coin: [new THREE.MeshLambertMaterial({ color: 0xffc83a, emissive: 0x6a4a00 })],
      nitro: [new THREE.MeshLambertMaterial({ color: 0xe8554f, emissive: 0x501010 }), new THREE.MeshLambertMaterial({ color: 0xc9ced4 })],
    };
  }

  private pickupMesh(kind: 'coin' | 'nitro'): THREE.Object3D {
    const g = new THREE.Group();
    const geos = this.pickupGeo![kind], mats = this.pickupMat![kind];
    geos.forEach((geo, i) => {
      const m = new THREE.Mesh(geo, mats[i]);
      m.castShadow = true;
      g.add(m);
    });
    return g;
  }

  // ---------------------------------------------------------------- races

  /** The track of the current race (solo: the cup and race; online: picked from the seed). */
  private currentDef() {
    if (this.online) return TRACKS[4 + Math.floor(seeded((net.seed ?? 1) * 31 + 7)() * (TRACKS.length - 4))];
    return TRACKS[raceIndex(this.run.cup, this.run.race)];
  }

  private startRace(): void {
    const def = this.currentDef();
    this.track = builtOf(def.id);
    if (this.venue) {
      this.world.scene.remove(this.venue.group);
      this.venue.dispose();
    }
    this.venue = buildVenue(this.track, this.flat);
    this.world.scene.add(this.venue.group);
    const look = lookOf(def.theme);
    (this.world.scene.background as THREE.Color).set(look.sky);
    (this.world.scene.fog as THREE.Fog).color.set(look.fog);

    this.race = new Race(this.track);
    this.race.splashTime = this.tune.splash;
    this.race.coinValue = COIN_CASH;
    this.race.wearId = this.online ? -1 : 0;
    this.pickupMeshes = this.race.pickups.map((p) => {
      const m = this.pickupMesh(p.kind);
      m.position.set(p.x, p.y + 0.5, p.z);
      this.venue!.group.add(m);
      return m;
    });

    // the cars on the grid
    this.cars = [];
    this.drivers = new Map();
    this.basePace = new Map();
    this.aiDelay = new Map();
    const idx = raceIndex(this.run.cup, this.run.race);
    const rnd = seeded(this.online ? (net.seed ?? 1) : idx * 97 + this.run.entries * 13 + 5);
    if (this.online) {
      for (let i = 0; i < 4; i++) {
        const c = this.race.add(new Car(i, { ...STOCK }));
        c.nitro = 2;
      }
      // bots on the front row, the two players side by side behind them
      this.race.grid(this.race.cars[2], 0);
      this.race.grid(this.race.cars[3], 1);
      this.race.grid(this.race.cars[0], 2);
      this.race.grid(this.race.cars[1], 3);
      for (let i = 2; i < 4; i++) {
        const c = this.race.cars[i];
        const r = RIVALS[i - 2];
        const d = new Driver(this.race, c, r.persona, rnd);
        d.pace = 0.97 * r.skill;
        this.drivers.set(c, d);
        this.basePace.set(c, d.pace);
      }
    } else {
      const pl = this.race.add(new Car(0, playerSpec(levels())));
      pl.nitro = this.run.nitro;
      pl.wear = this.run.wear;
      RIVALS.forEach((r, i) => {
        const c = this.race.add(new Car(i + 1, rivalSpec(this.tune, idx, this.run.cup)));
        c.nitro = this.tune.rivalNitro + this.run.cup;
        const d = new Driver(this.race, c, r.persona, rnd);
        d.pace = rivalDriverPace(this.tune, r.skill);
        this.drivers.set(c, d);
        this.basePace.set(c, d.pace);
      });
      const cs = this.race.cars;
      this.race.grid(cs[1], 0);
      this.race.grid(cs[2], 1);
      this.race.grid(cs[0], 2);
      this.race.grid(cs[3], 3);
    }
    this.cars = this.race.cars;
    this.player = this.cars[this.seat];
    // the places on the grid (a still step: nothing moves before the start)
    this.race.step(0, new Map());
    this.auto = new Driver(this.race, this.player, { lane: 0, corner: 0.95, nitroRate: 0.4, right: false, bully: 0, wobble: 0.02, drift: 0.5 }, rnd);
    this.auto.pace = 0.92;

    this.dust.clear();
    this.glow.clear();
    this.marks.clear();
    this.lateT = -1;
    this.wrongT = 0;
    this.wrongShown = -9;
    this.recoverCd = 0;
    this.firstHomeT = -1;
    this.phase = 'intro';
    this.phaseT = 0;
    this.count = 0;
    this.rhud.setTrack(this.track);
    this.rhud.setVisible(true);
    this.rhud.setLap(1, LAPS);
    this.rhud.setPlace(this.player.place, this.cars.length);
    this.purse = this.online ? 0 : cash();
    this.rhud.setCash(this.purse);
    this.rhud.layout();
    this.steering.begin();
    this.steering.pad?.setVisible(true);
    this.updateStock();
    for (const v of this.views) v.root.visible = true;
    this.poseAll(0);
    this.placeCamera(1, 0);
    this.banner(this.online ? t('onlineRace') : raceTitle(this.run.cup, this.run.race), loc(def.name));
    if (!this.online && this.run.cup === 0 && this.run.race === 0 && !storage.get<boolean>(HINT_KEY, false)) this.showHint();
  }

  // ---------------------------------------------------------------- update

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.steering.update(dt);
    this.landCd = Math.max(0, this.landCd - dt);
    if (this.online && !net.isHost) this.guestFrame(dt);
    else this.hostFrame(dt);
    // the look of the frame, the same on every screen
    this.poseAll(dt);
    this.updatePickups(dt);
    this.updateFx(dt);
    this.updateCamera(dt);
    this.updateHud();
    this.updateEngine();
    this.updateMarker();
    this.updatePlates();
    this.dust.update(dt);
    this.glow.update(dt);
    this.marks.update(dt);
    if (this.venue) {
      for (const [i, f] of this.venue.flags.entries()) f.rotation.z = Math.sin(this.elapsed * 3 + i) * 0.05;
      this.venue.tick(this.elapsed);
    }
  }

  /** Solo and the online host: the phases and the simulation. */
  private hostFrame(dt: number): void {
    this.phaseT += dt;
    if (this.phase === 'intro') {
      // the fly-in; online the host also waits (up to 5 s) for the guest's first message
      const ready = !this.online || this.peerReady || this.phaseT > 5;
      if (this.phaseT >= 2.1 && ready) this.setPhase('count');
    } else if (this.phase === 'count') {
      this.countdown();
    }
    if (this.phase === 'race' || this.phase === 'finish') this.simulate(dt);
    if (this.online) {
      this.sendAcc += dt * 1000;
      if (this.sendAcc >= SEND_MS) {
        this.sendAcc = 0;
        net.send('s', packSnapshot(this.race, this.phase, this.phaseT, this.evQueue));
        this.evQueue = [];
      }
    }
  }

  private setPhase(p: Phase): void {
    this.phase = p;
    this.phaseT = 0;
    if (p === 'count') {
      this.count = 0;
      this.dropBanner();
      this.startLights.setVisible(true);
      this.drawLights(0);
    }
  }

  /** 3, 2, 1, GO: the start lights fill red, then all go green. */
  private countdown(): void {
    const n = Math.floor(this.phaseT / 0.8);
    if (n < this.count || this.count > 3) return;
    if (this.count < 3) {
      this.shout(String(3 - this.count), shoutStyle('count'), 420);
      this.sfx('beep', { exact: true, volume: 0.8 });
      this.drawLights(this.count + 1);
    } else {
      this.shout(t('go'), shoutStyle('go'), 380);
      this.sfx('beep', { exact: true, rate: 1.6, volume: 0.9 });
      this.sfx('go', { volume: 0.6 });
      this.drawLights(4);
      this.tweens.add({ targets: this.startLights, alpha: 0, delay: 900, duration: 300, onComplete: () => this.startLights.setVisible(false).setAlpha(1) });
      this.go();
    }
    this.count++;
  }

  private go(): void {
    this.race.started = true;
    this.phase = 'race';
    this.phaseT = 0;
    for (const c of this.cars) if (this.drivers.has(c)) this.aiDelay.set(c, 0.05 + Math.random() * 0.3);
    this.dropHint();
    this.steering.centre();
    if (!this.keyHint) this.keyHint = showKeyHelp(this);
  }

  private drawLights(on: number): void {
    const g = this.startLights, W = this.scale.width;
    const y = this.portrait ? 340 : 196, r = 22, gap = 60;
    g.clear();
    g.fillStyle(0x000000, 0.35).fillRoundedRect(W / 2 - 110, y - 36 + 6, 220, 72, 18);
    g.fillStyle(0x16181d, 0.92).fillRoundedRect(W / 2 - 110, y - 36, 220, 72, 18);
    g.lineStyle(2, 0xffffff, 0.25).strokeRoundedRect(W / 2 - 110, y - 36, 220, 72, 18);
    for (let i = 0; i < 3; i++) {
      const x = W / 2 + (i - 1) * gap;
      const col = on >= 4 ? 0x3cff6a : i < on ? 0xff3a2a : 0x3a2020;
      if (on >= 4 || i < on) g.fillStyle(col, 0.35).fillCircle(x, y, r + 8);
      g.fillStyle(col, 1).fillCircle(x, y, r);
      g.fillStyle(0xffffff, 0.35).fillCircle(x - 6, y - 7, 6);
    }
  }

  private simulate(dt: number): void {
    const inputs = new Map<Car, Input>();
    const pl = this.player;
    // rubber band: rivals a little quicker behind the leader they chase, a little slower far ahead
    for (const [c, d] of this.drivers) {
      const ref = this.online ? Math.max(this.cars[0].dist, this.cars[1].dist) : pl.dist;
      const gap = ref - c.dist;
      d.pace = (this.basePace.get(c) ?? 1) * Phaser.Math.Clamp(1 + gap * 0.004, this.tune.bandMin, this.tune.bandMax);
      const delay = this.aiDelay.get(c) ?? 0;
      if (delay > 0) { this.aiDelay.set(c, delay - dt); inputs.set(c, NO_INPUT); }
      else inputs.set(c, d.think(dt));
    }
    if (pl.finished || this.autopilot) inputs.set(pl, this.auto.think(dt));
    else inputs.set(pl, this.playerInput(dt));
    if (this.online) {
      const g = this.cars[1];
      const n = this.peerIn.n > this.peerSeen.n;
      this.peerSeen = { n: this.peerIn.n };
      if (g.finished) inputs.set(g, this.autoFor(g).think(dt));
      else inputs.set(g, { steer: this.peerIn.s, throttle: this.peerIn.t, nitro: n, drift: this.peerIn.d > 0 });
    }
    this.race.step(dt, inputs);
    if (this.online) this.evQueue.push(...this.race.events);
    this.onEvents(this.race.events);
    this.checkWrongWay(dt);
    this.checkEnd(dt);
  }

  private autos = new Map<Car, Driver>();
  /** A driver for a car whose player has finished (it rolls on round the lap). */
  private autoFor(c: Car): Driver {
    let d = this.autos.get(c);
    if (!d || (d as unknown as { race: Race }).race !== this.race) {
      d = new Driver(this.race, c, { lane: 0, corner: 0.95, nitroRate: 0, right: false, bully: 0, wobble: 0.02 }, Math.random);
      d.pace = 0.85;
      this.autos.set(c, d);
    }
    return d;
  }

  private playerInput(dt: number): Input {
    const c = this.controls, st = this.steering;
    if (isModalOpen(this)) return { steer: st.steer(dt, 0), throttle: st.isDown('gas') ? 1 : 0, nitro: false, drift: false };
    const nitro = c.justA() || st.take('nitro');
    // the drift is held (Shift, the pad's B / RB, the DRIFT button)
    const drift = !!this.keyDrift?.isDown || st.isDown('drift');
    const steer = st.steer(dt, c.axisX);
    const gas = c.axisY < -0.3 || st.isDown('gas');
    const brake = c.axisY > 0.3 || st.isDown('brake');
    this.recoverCd = Math.max(0, this.recoverCd - dt);
    if (this.keyR && Phaser.Input.Keyboard.JustDown(this.keyR) && this.phase === 'race' && !this.player.finished && this.recoverCd <= 0 && !this.online) {
      this.recoverCd = 2;
      this.race.respawn(this.player, 2);
    }
    return { steer, throttle: brake ? -1 : gas ? 1 : 0, nitro, drift };
  }

  /** Wrong way: driving against the race for a moment shows the shout (again every few seconds). */
  private checkWrongWay(dt: number): void {
    const pl = this.player;
    if (pl.finished || pl.out > 0) { this.wrongT = 0; return; }
    const n = this.race.pathOf(pl).nodes[pl.hint];
    const along = pl.fx * n.tx + pl.fz * n.tz;
    const back = (pl.vx * n.tx + pl.vz * n.tz) < -1.5 && along < -0.3;
    this.wrongT = back ? this.wrongT + dt : Math.max(0, this.wrongT - dt * 2);
    if (this.wrongT > 1 && this.elapsed - this.wrongShown > 2.6) {
      this.wrongShown = this.elapsed;
      this.shout(t('wrongWay'), shoutStyle('wrongWay'), 700);
      this.sfx('nope', { volume: 0.5 });
    }
  }

  /** When the race is over: solo when the player is home (or last), online when both players are. */
  private checkEnd(dt: number): void {
    const r = this.race;
    if (this.online) {
      const humans = [this.cars[0], this.cars[1]];
      const home = humans.filter((c) => c.finished).length;
      if (home > 0 && this.firstHomeT < 0) this.firstHomeT = r.time;
      const done = home === 2 ? r.time - Math.max(humans[0].finishTime, humans[1].finishTime) > 1.6
        : home === 1 ? r.time - this.firstHomeT > 25 : false;
      if (done || r.time > MAX_RACE) this.finishOnline();
      return;
    }
    const pl = this.player;
    if (this.phase === 'race' && pl.finished) this.setPhase('finish');
    if (this.phase === 'finish' && (this.phaseT > 3.2 || this.cars.every((c) => c.finished))) { this.finalize(); return; }
    if (this.phase === 'race') {
      const rivalsHome = this.cars.filter((c) => c !== pl && c.finished).length;
      if (rivalsHome >= 3 && this.lateT < 0) this.lateT = LATE_WAIT;
      if (this.lateT >= 0) {
        this.lateT -= dt;
        if (this.lateT < 0) this.finalize();
      } else if (r.time > MAX_RACE) this.finalize();
    }
  }

  // ---------------------------------------------------------------- events: sounds, shouts, dust

  private onEvents(evs: RaceEvent[]): void {
    const pl = this.player;
    for (const e of evs) {
      const mine = e.car === pl;
      const near = Math.max(0, 1 - Math.hypot(e.x - pl.x, e.z - pl.z) / 26);
      switch (e.type) {
        case 'bump':
          if (near > 0.05) this.sfx('bump', { volume: 0.25 + 0.45 * near, rate: 0.9 + Math.random() * 0.2 });
          this.sparks(e.x, e.y + 0.35, e.z, 8);
          if (near > 0.8) this.camShake = Math.max(this.camShake, Math.min(0.5, e.k * 0.06));
          break;
        case 'wall':
          if (mine) {
            this.sfx('wall', { volume: Math.min(0.7, 0.2 + e.k * 0.05) });
            this.camShake = Math.max(this.camShake, Math.min(0.55, e.k * 0.05));
          }
          this.sparks(e.x, e.y + 0.3, e.z, Math.min(14, 4 + Math.round(e.k)));
          break;
        case 'jump':
          if (mine || near > 0.3) this.sfx('jump', { volume: mine ? 0.55 : 0.25 * near });
          this.puff(e.x, e.y, e.z, 6, 0xcfc6b4);
          break;
        case 'land':
          if (mine && this.landCd <= 0) {
            this.landCd = 0.2;
            this.sfx('land', { volume: Math.min(0.85, 0.3 + e.k * 0.05) });
            this.sfx('bump', { volume: Math.min(0.5, 0.1 + e.k * 0.04), rate: 0.6 });
            if (e.k > 5) this.camShake = Math.max(this.camShake, Math.min(0.7, e.k * 0.05));
          } else if (near > 0.3) this.sfx('land', { volume: 0.25 * near });
          this.views[e.car.id]?.land(e.k);
          this.puff(e.x, e.y, e.z, Math.min(18, 6 + Math.round(e.k)), 0xcfc6b4);
          break;
        case 'drift':
          if (mine) this.sfx('skid', { volume: 0.3 });
          break;
        case 'tier': {
          // the charge reached a tier: a burst of sparks in its colour under the rear wheels
          const col = TIER_COLORS[e.k] ?? 0xffffff;
          const c = e.car;
          for (let i = 0; i < 10; i++) {
            const a = Math.random() * Math.PI * 2;
            this.glow.emit({ x: c.x - c.fx * 0.55, y: c.y + 0.15, z: c.z - c.fz * 0.55, vx: Math.cos(a) * 2.6, vy: 1 + Math.random() * 1.5, vz: Math.sin(a) * 2.6, life: 0.35, size: 0.34, alpha: 1, color: col, gravity: 6 });
          }
          if (mine) this.sfx('beep', { exact: true, rate: e.k === 2 ? 1.9 : 1.45, volume: 0.45 });
          break;
        }
        case 'boost': {
          // released after a good slide: a short burst, a flame in the tier's colour and a small call
          if (mine) {
            const s = this.world.toScreen(tmpV.set(e.car.x, e.car.y + 1.3, e.car.z));
            pop(this, s.x, s.y, t('driftCall'), driftStyle(e.k));
            this.sfx('nitro', { volume: 0.4 + 0.12 * e.k, rate: 1.25 });
            this.fovKick = Math.max(this.fovKick, 0.45 * e.k);
          } else if (near > 0.3) this.sfx('nitro', { volume: 0.2 * near, rate: 1.25 });
          this.sparkle(e.car.x - e.car.fx * 0.6, e.car.y + 0.25, e.car.z - e.car.fz * 0.6, TIER_COLORS[e.k] ?? 0xffffff);
          break;
        }
        case 'spoil':
          // the slide went wrong (a spin, a wall, held far too long): the charge is gone
          if (mine) this.sfx('nope', { volume: 0.3 });
          this.puff(e.x, e.y, e.z, 6, 0xd8d8dc);
          break;
        case 'wobble':
          if (mine) this.shout(t('bigLanding'), shoutStyle('landing'), 520);
          break;
        case 'pick': {
          if (!mine) break;
          const s = this.world.toScreen(tmpV.set(e.x, e.y + 1.2, e.z));
          if (e.kind === 'coin') {
            this.sfx('coin', { volume: 0.5 });
            pop(this, s.x, s.y, '+' + money(coinCash(1, this.tune)), popStyle('cash'));
          } else {
            this.sfx('pick', { volume: 0.6 });
            pop(this, s.x, s.y, t('nitroPick'), popStyle('nitro'));
          }
          this.sparkle(e.x, e.y + 0.6, e.z, e.kind === 'coin' ? 0xffd23f : 0xff9f43);
          break;
        }
        case 'splash':
          this.spray(e.x, e.z);
          if (mine) {
            this.sfx('splash', { volume: 0.7 });
            this.shout(t('splash'), shoutStyle('splash'), 600);
            this.camShake = Math.max(this.camShake, 0.5);
          } else if (near > 0.2) this.sfx('splash', { volume: 0.35 * near });
          break;
        case 'respawn':
          if (mine) {
            const s = this.world.toScreen(tmpV.set(e.car.x, e.car.y + 1.4, e.car.z));
            pop(this, s.x, s.y, t('back'), popStyle('info'));
            this.sfx('move', { volume: 0.5 });
          }
          break;
        case 'lap':
          if (mine) {
            const next = e.car.lap + 1;
            if (next === LAPS) this.shout(t('finalLap'), shoutStyle('finalLap'), 700);
            else this.shout(t('lapOf', { n: next, m: LAPS }), shoutStyle('lap'), 600);
            this.sfx('lap', { exact: true, volume: 0.7 });
          }
          break;
        case 'finish':
          if (mine) {
            const p = e.car.place;
            this.shout(placeShout(p), shoutStyle(p === 1 ? 'first' : p < 4 ? 'podium' : 'back'), 1400);
            this.sfx(p < 4 ? 'finish' : 'lose', { exact: true, volume: 0.8 });
            if (p === 1) this.confetti();
          }
          break;
        case 'nitro':
          if (mine) { this.sfx('nitro', { volume: 0.6 }); this.fovKick = 1; }
          else if (near > 0.3) this.sfx('nitro', { volume: 0.3 * near });
          break;
      }
    }
  }

  // ---------------------------------------------------------------- results, garage, standings

  /** The finishing order: the cars home by time, the rest by distance (their times estimated). */
  private orderAndTimes(): { order: Car[]; times: number[] } {
    const r = this.race, L = r.L;
    const order = [...r.finishOrder];
    const rest = this.cars.filter((c) => !c.finished).sort((a, b) => b.dist - a.dist);
    order.push(...rest);
    const times = order.map((c) => (c.finished ? c.finishTime : r.time + Math.max(0, LAPS * L - c.dist) / (c.spec.top * 0.8)));
    for (let i = 1; i < times.length; i++) if (times[i] <= times[i - 1]) times[i] = times[i - 1] + 0.4 + ((i * 37) % 7) / 10;
    return { order, times };
  }

  /** Solo: the race is over. Prize money, cup points, the score, and an entry lost for 4th. */
  finalize(): void {
    if (this.phase === 'results' || this.phase === 'garage' || this.phase === 'standings') return;
    const { order, times } = this.orderAndTimes();
    const run = this.run, cup = run.cup, pl = this.player;
    const place = order.indexOf(pl) + 1;
    const passed = place <= 3;
    // the earnings go into the player's wallet for good (Easy: 60% of them)
    const prizeMoney = prize(place, cup, this.tune);
    const coinMoney = coinCash(pl.coins, this.tune);
    addCash(prizeMoney + coinMoney);
    this.purse = cash();
    if (passed) {
      this.setScore(this.score + placeScore(place, cup) + pl.coins * COIN_SCORE);
      order.forEach((c, i) => (run.points[c.id] += CUP_POINTS[i]));
    }
    run.nitro = pl.nitro;
    run.wear = pl.wear;
    let note = '';
    if (!passed) {
      run.entries--;
      this.hud.setLives(run.entries, this.tune.entries);
      note = run.entries <= 0 ? t('outNote') : run.entries === 1 ? t('lastEntry') : t('entryLost');
      this.camShake = 0.5;
    }
    const rows: ResultRow[] = order.map((c, i) => ({
      name: this.names[c.id], color: this.colors[c.id], time: times[i],
      prize: c === pl ? prizeMoney : prize(i + 1, cup, this.tune), pts: passed ? CUP_POINTS[i] : 0, player: c === pl,
    }));
    this.toPanels('results');
    new ResultsPanel(this, { rows, coins: coinMoney, earned: prizeMoney + coinMoney, note, button: t('cont') }, () => this.afterResults(passed));
  }

  /** Stops the race's look for the panels: the HUD chips, the pad and the hints go. */
  private toPanels(p: Phase): void {
    this.phase = p;
    this.phaseT = 0;
    this.lateT = -1;
    for (const c of this.cars) { c.vx = c.vz = 0; c.nitroT = 0; }
    this.rhud.setVisible(false);
    this.steering.end();
    this.steering.pad?.setVisible(false);
    this.startLights.setVisible(false);
    this.hint?.destroy(); this.hint = null;
    this.keyHint?.close(); this.keyHint = null;
    for (const pl of this.plates) pl.setVisible(false);
  }

  private afterResults(passed: boolean): void {
    const run = this.run;
    if (run.entries <= 0) {
      this.endGame({ win: false, title: t('outOfEntries'), delay: 200 });
      return;
    }
    if (!passed) { this.openGarage(); return; }
    run.race++;
    if (run.race >= RACES_PER_CUP) this.showStandings();
    else this.openGarage();
  }

  /** The cup is over: the table, a trophy, the bonus; the last cup ends the championship. */
  private showStandings(): void {
    const run = this.run, cup = run.cup;
    const idx = [0, 1, 2, 3].sort((a, b) => run.points[b] - run.points[a] || (a === 0 ? -1 : b === 0 ? 1 : a - b));
    const rank = idx.indexOf(0) + 1;
    const bonus = trophyScore(rank, cup);
    run.trophies.push(rank);
    const last = cup >= CUPS.length - 1;
    const champ = last && rank === 1;
    this.setScore(this.score + bonus + (champ ? CHAMPION_SCORE : 0));
    const rows: StandRow[] = idx.map((i) => ({ name: this.names[i], color: this.colors[i], pts: run.points[i], player: i === 0 }));
    if (rank === 1) this.confetti();
    this.sfx(rank <= 3 ? 'finish' : 'lose', { exact: true, volume: 0.8 });
    this.phase = 'standings';
    this.phaseT = 0;
    const next = last ? '' : t('nextCup', { cup: loc(CUPS[cup + 1].name) });
    new StandingsPanel(this, cup, rows, rank, bonus + (champ ? CHAMPION_SCORE : 0), next, () => {
      if (last) {
        this.endGame({ win: true, title: t(champ ? 'champion' : 'champDone'), delay: 200 });
        return;
      }
      run.cup++;
      run.race = 0;
      run.points = [0, 0, 0, 0];
      this.openGarage();
    });
  }

  /**
   * The garage between races: the lasting upgrades and vehicles (progress.ts, paid from the
   * wallet) and this run's supplies; GO RACE starts the next circuit.
   */
  openGarage(): void {
    this.phase = 'garage';
    this.phaseT = 0;
    const run = this.run, tu = this.tune;
    const next = TRACKS[raceIndex(run.cup, run.race)];
    const syncCash = () => { this.purse = cash(); this.rhud.setCash(this.purse); };
    this.garage = new GaragePanel(this, {
      touch: !!this.steering.pad,
      run: {
        tune: tu,
        nextTrack: t('nextTrack', { name: loc(next.name) }),
        supplies: () => ({ nitro: run.nitro, cap: nitroCap(levels().turbo), wear: run.wear }),
        buySupply: (s: Supply): Purchase => {
          const full = s === 'tyresNew' ? run.wear < 0.02 : run.nitro >= nitroCap(levels().turbo);
          if (full) return 'max';
          if (!spend(supplyPrice(s, tu))) return 'cash';
          if (s === 'tyresNew') run.wear = 0;
          else run.nitro++;
          syncCash();
          return 'ok';
        },
      },
      onUpgrade: (u) => {
        if (u === 'tyres') run.wear = 0;
        syncCash();
      },
      onVehicle: (id) => { this.setVehicle(id); syncCash(); },
      onClose: () => { this.garage = null; this.startRace(); },
    });
  }

  /** Changes the player's vehicle (a look only) and keeps the choice for the next runs. */
  setVehicle(id: VehicleId): void {
    if (this.online || id === this.vehicle) return;
    this.vehicle = id;
    const old = this.views[0];
    if (!old) return;
    const v = new CarView(vehicleOf(id).model, this.carMat, this.blobGeo);
    this.world.scene.remove(old.root, old.shadow);
    old.dispose();
    this.views[0] = v;
    this.world.scene.add(v.root, v.shadow);
    this.poseAll(0);
  }

  // ---------------------------------------------------------------- online

  private setupOnline(): void {
    this.rhud.setRival(net.peerName || t('opponent'));
    if (net.isHost) {
      net.onScene(this, 'in', (d: InputMsg) => {
        if (!d) return;
        this.peerReady = true;
        this.peerIn = { s: Phaser.Math.Clamp(+d.s || 0, -1, 1), t: Phaser.Math.Clamp(+d.t || 0, -1, 1), n: +d.n || 0, d: d.d ? 1 : 0 };
      });
    } else {
      net.onScene(this, 's', (d: Snapshot) => {
        if (!d || !Array.isArray(d.c)) return;
        this.snaps.push({ at: performance.now(), s: d });
        if (this.snaps.length > 30) this.snaps.shift();
        this.onSnapshot(d);
      });
    }
    net.onScene(this, 'end', (d: { o: number[] }) => {
      if (!net.isHost && d && Array.isArray(d.o)) this.applyEnd(d.o);
    });
    // quick chat: the bubbles point at the players' cars
    const { width: W } = this.scale;
    const btn = this.portrait ? { x: W - HUD_MARGIN - 38, y: this.rhud.mapBox.bottom + 54 } : { x: HUD_MARGIN + 38, y: 210 };
    this.chat = quickChat(this, {
      button: { ...btn, size: 68 },
      mySeat: this.seat,
      seatAnchor: (seat) => {
        const c = this.cars[seat] ?? this.player;
        const s = this.world.toScreen(tmpV.set(c.x, c.y + 1.6, c.z));
        return { x: Phaser.Math.Clamp(s.x, 120, W - 120), y: Phaser.Math.Clamp(s.y - 30, 160, this.scale.height - 200), dir: 'down' };
      },
    });
  }

  /** The host: the race is over for both players. The order goes to the guest; both close the round. */
  private finishOnline(): void {
    if (this.ended) return;
    const { order } = this.orderAndTimes();
    const ids = order.map((c) => c.id);
    net.send('s', packSnapshot(this.race, this.phase, this.phaseT, this.evQueue));
    this.evQueue = [];
    net.send('end', { o: ids });
    this.applyEnd(ids);
  }

  private applyEnd(ids: number[]): void {
    if (this.ended) return;
    this.ended = true;
    const me = ids.indexOf(this.seat) + 1, peer = ids.indexOf(1 - this.seat) + 1;
    const win = me > 0 && (peer <= 0 || me < peer);
    this.setScore(placeScore(me, 0) + this.player.coins * COIN_SCORE);
    this.shout(placeShout(me), shoutStyle(me === 1 ? 'first' : me < 4 ? 'podium' : 'back'), 1200);
    this.toPanels('results');
    this.endGame({ win, title: t(win ? 'youWin' : 'youLose'), delay: 1400 });
  }

  /** The guest: steps its own car with its own controls, draws the others from the snapshots. */
  private guestFrame(dt: number): void {
    const s = this.lastSnap;
    if (s) {
      const ph = PHASES[s.ph] ?? 'intro';
      if (ph !== this.phase && !this.ended && this.phase !== 'results') {
        if (ph === 'count' && this.phase === 'intro') this.setPhase('count');
        else if ((ph === 'race' || ph === 'finish') && (this.phase === 'intro' || this.phase === 'count')) {
          if (this.phase === 'intro') this.setPhase('count');
          this.phaseT = 2.4;
          this.countdown();
        }
      }
    }
    this.phaseT += dt;
    if (this.phase === 'count') this.countdown();
    // the input, sent about 20 times a second (the presses as counters, so none is lost)
    const inp = this.phase === 'race' && !this.player.finished ? (this.autopilot ? this.auto.think(dt) : this.playerInput(dt)) : NO_INPUT;
    if (inp.nitro) this.myPress.n++;
    this.sendAcc += dt * 1000;
    if (this.sendAcc >= SEND_MS) {
      this.sendAcc = 0;
      net.send('in', { s: Math.round(inp.steer * 100) / 100, t: inp.throttle, n: this.myPress.n, d: inp.drift ? 1 : 0 } satisfies InputMsg);
    }
    if (this.phase !== 'race' && this.phase !== 'finish') return;
    // own car: predicted locally (the others' inputs are empty; their states are set below)
    const inputs = new Map<Car, Input>([[this.player, this.player.finished ? this.autoFor(this.player).think(dt) : inp]]);
    const others = this.cars.filter((c) => c !== this.player);
    const keep = others.map((c) => ({ c, x: c.x, z: c.z, y: c.y, h: c.h }));
    this.race.step(dt, inputs);
    // only the own car's physical feedback comes from the local step (the rest from the host)
    this.onEvents(this.race.events.filter((e) => e.car === this.player && OWN_EVENTS.has(e.type)));
    for (const k of keep) { k.c.x = k.x; k.c.z = k.z; k.c.y = k.y; k.c.h = k.h; }
    this.interpolateOthers(others);
    this.checkWrongWay(dt);
  }

  /** A snapshot arrived: events, pickups, and a gentle correction of the own car. */
  private onSnapshot(s: Snapshot): void {
    this.lastSnap = s;
    this.race.time = s.tm;
    this.race.pickups.forEach((p, i) => (p.alive = !s.p.includes(i)));
    if (this.phase === 'race' || this.phase === 'finish' || this.phase === 'count') {
      this.onEvents(unpackEvents(s, this.cars).filter((e) => !(e.car === this.player && OWN_EVENTS.has(e.type))));
    }
    if (s.ph >= PHASES.indexOf('race')) this.race.started = true;
    const me = carState(s, this.seat);
    if (!me) return;
    const c = this.player;
    // the host's state is about half a round trip old: aim a little ahead of it
    const lead = 0.06;
    const tx = me.x + me.vx * lead, tz = me.z + me.vz * lead;
    const err = Math.hypot(tx - c.x, tz - c.z);
    if (err > 3.5 || me.out || c.out > 0 || (!me.onGround) !== (!c.onGround) && err > 1.5) {
      c.x = tx; c.z = tz; c.y = me.y; c.h = me.h; c.vx = me.vx; c.vz = me.vz; c.vy = me.vy;
      c.hint = locate(this.race.pathOf(c), c.x, c.z, c.hint, 30, 30).i;
    } else {
      const k = 0.18;
      c.x += (tx - c.x) * k;
      c.z += (tz - c.z) * k;
      c.vx += (me.vx - c.vx) * 0.25;
      c.vz += (me.vz - c.vz) * 0.25;
      let dh = me.h - c.h;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      c.h += dh * 0.12;
    }
    const nitroT = c.nitroT;
    copyDiscrete(c, me, true);
    c.onGround = me.onGround || c.onGround;
    if (me.boost) c.nitroT = Math.max(nitroT, me.nitroT);
    c.out = me.out ? 1 : 0;
  }

  private interpolateOthers(others: Car[]): void {
    const snaps = this.snaps;
    if (!snaps.length) return;
    const at = performance.now() - INTERP_MS;
    let a = snaps[0], b = snaps[snaps.length - 1];
    for (let i = snaps.length - 1; i > 0; i--) {
      if (snaps[i - 1].at <= at) { a = snaps[i - 1]; b = snaps[i]; break; }
    }
    const span = Math.max(1, b.at - a.at);
    const k = Phaser.Math.Clamp((at - a.at) / span, 0, 1);
    for (const c of others) {
      const sa = carState(a.s, c.id), sb = carState(b.s, c.id);
      if (!sa || !sb) continue;
      applyLerp(c, sa as CarState, sb as CarState, k);
      c.hint = locate(this.race.pathOf(c), c.x, c.z, c.hint, 20, 20).i;
    }
  }

  // ---------------------------------------------------------------- the look of a frame

  private roadY(c: Car): number {
    return locate(this.race.pathOf(c), c.x, c.z, c.hint, 2, 3).y;
  }

  private poseAll(dt: number): void {
    const now = this.elapsed;
    this.cars.forEach((c, i) => this.views[i]?.pose(c, dt, c.onGround ? c.y : this.roadY(c), now));
    // a bridge deck over the player fades so the car under it stays in sight
    const v = this.venue;
    if (v?.deckMat && this.player) {
      const n = this.race.pathOf(this.player).nodes[this.player.hint];
      const under = n.over > 0 && this.player.y < n.over - 0.5;
      const want = under ? 0.28 : 1;
      v.deckMat.opacity += (want - v.deckMat.opacity) * Math.min(1, dt * 8);
      v.deckMat.depthWrite = v.deckMat.opacity > 0.95;
    }
  }

  private updatePickups(dt: number): void {
    const t0 = this.elapsed;
    this.race.pickups.forEach((p, i) => {
      const m = this.pickupMeshes[i];
      if (!m) return;
      m.visible = p.alive;
      if (!p.alive) return;
      m.rotation.y += dt * (p.kind === 'coin' ? 3.2 : 1.6);
      m.position.y = p.y + 0.45 + Math.sin(t0 * 3 + i) * 0.12;
    });
  }

  /** Dust off the grass and sand, tyre smoke and marks when sliding, the nitro's glow, water spray. */
  private updateFx(dt: number): void {
    if (this.phase !== 'race' && this.phase !== 'finish') return;
    let skidding = false;
    for (const c of this.cars) {
      if (c.out > 0) { this.marks.lift(c.id + 'l'); this.marks.lift(c.id + 'r'); continue; }
      const fx = c.fx, fz = c.fz, rx = -fz, rz = fx;
      // the rear wheels and the tail of this car's model (every model has its own)
      const view = this.views[c.id];
      const wx0 = view ? view.rearX * 0.92 : 0.3, wz0 = view ? -view.rearZ : 0.42, tail = view ? -view.tailZ + 0.15 : 0.85;
      const sp = c.speed;
      const slide = Math.abs(c.slip);
      const braking = c.throttle < 0 && sp > 6;
      const off = c.surface === 'grass' || c.surface === 'sand';
      for (const side of [-1, 1]) {
        const wx = c.x + rx * side * wx0 - fx * wz0, wz = c.z + rz * side * wx0 - fz * wz0;
        const id = c.id + (side < 0 ? 'l' : 'r');
        const drifting = c.drift !== 0 && c.onGround;
        if (c.onGround && (slide > 2.4 || braking || drifting) && !off) {
          this.marks.mark(id, wx, c.y, wz, Math.min(1, slide / 6 + (braking ? 0.4 : 0) + (drifting ? 0.35 : 0)), drifting ? 0.2 : 0.16);
          if (Math.random() < dt * (drifting ? 34 : 22)) this.dust.emit({ x: wx, y: c.y + 0.15, z: wz, vx: (Math.random() - 0.5) * 0.6, vy: 0.5 + Math.random() * 0.5, vz: (Math.random() - 0.5) * 0.6, life: drifting ? 1 : 0.8, size: 0.7, grow: drifting ? 2 : 1.6, alpha: drifting ? 0.55 : 0.45, color: 0xd8d8dc, drag: 1.5 });
          if (c === this.player) skidding = true;
        } else this.marks.lift(id);
        // the drift's charge: sparks in the tier's colour under the rear wheels
        if (drifting && c.tier > 0 && Math.random() < dt * (c.tier > 1 ? 52 : 40)) {
          this.glow.emit({ x: wx, y: c.y + 0.08, z: wz, vx: -c.vx * 0.12 + (Math.random() - 0.5) * 1.6, vy: 0.8 + Math.random() * 1.4, vz: -c.vz * 0.12 + (Math.random() - 0.5) * 1.6, life: 0.32, size: c.tier > 1 ? 0.44 : 0.36, alpha: 1, color: TIER_COLORS[c.tier], gravity: 8 });
        }
        if (c.onGround && off && sp > 3 && Math.random() < dt * (c.surface === 'sand' ? 30 : 14)) {
          this.dust.emit({ x: wx, y: c.y + 0.1, z: wz, vx: -c.vx * 0.15 + (Math.random() - 0.5), vy: 0.6 + Math.random(), vz: -c.vz * 0.15 + (Math.random() - 0.5), life: 0.9, size: c.surface === 'sand' ? 0.8 : 0.55, grow: 1.4, alpha: 0.6, color: c.surface === 'sand' ? 0xe2c286 : 0x8fae5a, gravity: 2, drag: 1.2 });
        }
      }
      if (c.nitroT > 0 && Math.random() < dt * 40) {
        this.glow.emit({ x: c.x - fx * tail, y: c.y + 0.25, z: c.z - fz * tail, vx: -fx * 2 + (Math.random() - 0.5), vy: 0.3, vz: -fz * 2 + (Math.random() - 0.5), life: 0.35, size: 0.6, grow: -1, alpha: 0.9, color: Math.random() < 0.5 ? 0x66d9ff : 0xffb347 });
      }
    }
    // the screech of the player's tyres (a short sample, now and then while sliding)
    this.skidSnd = Math.max(0, this.skidSnd - dt);
    if (skidding && this.skidSnd <= 0) { this.sfx('skid', { volume: 0.18 }); this.skidSnd = 0.9; }
  }

  private sparks(x: number, y: number, z: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      this.glow.emit({ x, y, z, vx: Math.cos(a) * (2 + Math.random() * 3), vy: 1 + Math.random() * 3, vz: Math.sin(a) * (2 + Math.random() * 3), life: 0.3 + Math.random() * 0.2, size: 0.22, alpha: 1, color: Math.random() < 0.5 ? 0xffd23f : 0xffffff, gravity: 9 });
    }
  }

  private puff(x: number, y: number, z: number, n: number, color: number): void {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.dust.emit({ x, y: y + 0.1, z, vx: Math.cos(a) * 2.2, vy: 0.4 + Math.random() * 0.6, vz: Math.sin(a) * 2.2, life: 0.7, size: 0.7, grow: 1.5, alpha: 0.55, color, drag: 2.5 });
    }
  }

  private spray(x: number, z: number): void {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 3;
      this.dust.emit({ x, y: 0.2, z, vx: Math.cos(a) * s, vy: 3 + Math.random() * 4, vz: Math.sin(a) * s, life: 0.8, size: 0.55, grow: 0.6, alpha: 0.85, color: Math.random() < 0.5 ? 0xffffff : 0x9fd8ff, gravity: 12 });
    }
  }

  private sparkle(x: number, y: number, z: number, color: number): void {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      this.glow.emit({ x, y, z, vx: Math.cos(a) * 2.5, vy: 1.5 + Math.random(), vz: Math.sin(a) * 2.5, life: 0.45, size: 0.32, alpha: 1, color, gravity: 3 });
    }
  }

  /** Confetti in the 2D layer over the finish. */
  private confetti(): void {
    const { width: W } = this.scale;
    const cols = [0xffd23f, 0xe23b2e, 0x3fc46a, 0x2f6fd6, 0xffffff];
    for (let i = 0; i < 46; i++) {
      const r = this.add.rectangle(Math.random() * W, -20 - Math.random() * 200, 10, 16, cols[i % cols.length]).setDepth(6500).setScrollFactor(0).setAngle(Math.random() * 360);
      this.tweens.add({ targets: r, y: this.scale.height + 40, x: r.x + (Math.random() - 0.5) * 220, angle: r.angle + 360 * (Math.random() < 0.5 ? -2 : 2), duration: 1800 + Math.random() * 1200, ease: 'Sine.easeIn', onComplete: () => r.destroy() });
    }
  }

  /**
   * How far the camera wants to be (a factor of its base distance): the sharpest turn of the
   * player's path in the next 9–30 m (further ahead the faster it goes) brings it in, down to
   * ZOOM.bend for a hairpin; a straight at speed takes it out, up to ZOOM.straight.
   */
  private zoomTarget(): number {
    const c = this.player;
    const path = this.race.pathOf(c);
    const ns = path.nodes, n = ns.length;
    if (!n) return 1;
    const i0 = Math.min(c.hint, n - 1);
    const s0 = ns[i0].s;
    const look = Math.min(30, 9 + c.speed * 0.9);
    const h0 = Math.atan2(ns[i0].tx, ns[i0].tz);
    let bend = 0;
    for (let k = 1; k < n; k++) {
      const i = i0 + k;
      if (!path.closed && i >= n) break;
      const nd = ns[i % n];
      let ds = nd.s - s0;
      if (ds < 0) ds += path.length;
      if (ds > look) break;
      let dh = Math.atan2(nd.tx, nd.tz) - h0;
      dh = Math.atan2(Math.sin(dh), Math.cos(dh));
      bend = Math.max(bend, Math.abs(dh));
    }
    const kb = Phaser.Math.Easing.Sine.InOut(Math.min(1, bend / ZOOM.fullBend));
    const fast = Math.min(1, c.speed / (c.spec.top * 0.7));
    return 1 + (ZOOM.straight - 1) * (1 - kb) * fast + (ZOOM.bend - 1) * kb;
  }

  /** The camera: north up, high over the car, looking ahead along its velocity; a fly-in before the start. */
  private placeCamera(dt: number, intro: number): void {
    const cfg = CAM[this.portrait ? 'portrait' : 'landscape'];
    const c = this.player;
    const want = tmpV.set(c.vx * cfg.ahead, 0, c.vz * cfg.ahead);
    if (want.length() > cfg.maxAhead) want.setLength(cfg.maxAhead);
    this.lookAhead.lerp(want, Math.min(1, dt * 2.2));
    const tx = c.x + this.lookAhead.x, tz = c.z + this.lookAhead.z, ty = Math.max(0, c.y * 0.6);
    // the zoom eases (about a second) toward the road ahead: out on a fast straight, in for a bend
    if (intro <= 0) this.camZoom += (this.zoomTarget() - this.camZoom) * Math.min(1, dt * 1.3);
    let dist = cfg.dist * this.camZoom, pitch = cfg.pitch, yaw = 0;
    if (intro > 0) {
      // the fly-in: from high and round to the side, down to the race view
      const k = Phaser.Math.Easing.Cubic.InOut(1 - intro);
      dist = cfg.dist * (1.9 - 0.9 * k);
      pitch = cfg.pitch + (1.3 - cfg.pitch) * (1 - k);
      yaw = (1 - k) * 1.2;
    }
    this.camLook.set(tx, ty, tz);
    this.camPos.set(tx + Math.sin(yaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist, tz + Math.cos(yaw) * Math.cos(pitch) * dist);
  }

  private updateCamera(dt: number): void {
    const intro = this.phase === 'intro' ? Math.max(0, 1 - this.phaseT / 2.1) : 0;
    this.placeCamera(dt, intro);
    const cam = this.world.camera;
    this.camShake *= Math.exp(-dt * 7);
    const a = this.camShake;
    cam.position.set(this.camPos.x + (Math.random() - 0.5) * a, this.camPos.y + (Math.random() - 0.5) * a, this.camPos.z + (Math.random() - 0.5) * a);
    cam.lookAt(this.camLook);
    const cfg = CAM[this.portrait ? 'portrait' : 'landscape'];
    this.fovKick *= Math.exp(-dt * (this.player.nitroT > 0 ? 1.2 : 4));
    const fov = cfg.fov + this.fovKick * 3;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    this.world.followSun(this.camLook);
  }

  private updateHud(): void {
    if (this.phase === 'results' || this.phase === 'garage' || this.phase === 'standings') return;
    const pl = this.player;
    this.rhud.setPlace(pl.place, this.cars.length);
    this.rhud.setLap(Math.min(LAPS, pl.lap + 1), LAPS);
    this.rhud.setCash(this.online ? 0 : this.purse + coinCash(pl.coins, this.tune));
    this.rhud.setStock(pl.nitro);
    this.rhud.update(this.cars, this.colors, pl, this.online ? this.cars[1 - this.seat] : null);
    if (this.online) {
      const peer = this.cars[1 - this.seat];
      const pname = this.names[1 - this.seat];
      const ahead = peer.dist > pl.dist || (peer.finished && !pl.finished);
      this.rhud.setRival(`${pname} ${t('posOf', { p: placeShout(peer.place).replace('!', ''), n: this.cars.length })}${ahead ? ' ▲' : ' ▼'}`);
    }
    this.steering.pad?.setCount('nitro', pl.nitro);
  }

  private updateStock(): void {
    this.steering.pad?.setCount('nitro', this.player.nitro);
    this.rhud.setStock(this.player.nitro);
  }

  private updateEngine(): void {
    const e = this.engine as Phaser.Sound.WebAudioSound | null;
    if (!e) return;
    const pl = this.player;
    const racing = this.phase === 'race' || this.phase === 'finish' || this.phase === 'count' || this.phase === 'intro';
    let k = Phaser.Math.Clamp(pl.speed / pl.spec.top, 0, 1.4);
    if (this.phase === 'count' || this.phase === 'intro') k = this.controls.axisY < -0.3 || this.steering.isDown('gas') ? 0.7 : 0;
    const rate = 0.7 + k * 0.85 + (pl.nitroT > 0 ? 0.25 : 0) + (pl.onGround ? 0 : 0.2);
    try {
      e.setRate(rate);
      e.setVolume(racing ? 0.06 + k * 0.06 : 0.0);
    } catch { /* not started */ }
  }

  private updateMarker(): void {
    const c = this.player;
    // a yellow ring on the road round the player's car, breathing
    this.marker.position.set(c.x, (c.onGround ? c.y : this.roadY(c)) + 0.06, c.z);
    this.marker.scale.setScalar(1 + Math.sin(this.elapsed * 5) * 0.06);
    this.marker.visible = (this.phase === 'intro' || this.phase === 'count' || this.phase === 'race' || this.phase === 'finish') && c.out <= 0;
  }

  /** Names over the cars: the rivals solo; online both players and the bots. */
  private updatePlates(): void {
    // solo: the rivals' names on the grid and for the first seconds of the race; online the
    // two players' names all race long (the bots' only at the start)
    const early = this.phase === 'intro' || this.phase === 'count' || (this.phase === 'race' && this.race.time < 4);
    const live = this.phase === 'race' || this.phase === 'finish';
    this.cars.forEach((c, i) => {
      const img = this.plates[i];
      if (!img) return;
      const mine = i === this.seat;
      const human = this.online && i < 2;
      const show = human ? early || live : early && !mine;
      if (!show || c.out > 0) { img.setVisible(false); return; }
      const s = this.world.toScreen(tmpV.set(c.x, c.y + (mine ? 3.2 : 1.7), c.z));
      img.setVisible(s.visible && s.y > 90);
      img.setPosition(s.x, s.y);
      img.setAlpha(c.finished ? 0.6 : 1);
    });
  }

  // ---------------------------------------------------------------- banners and hints

  private banner(title: string, sub: string): void {
    const { width } = this.scale;
    this.dropBanner();
    const [ya, yb] = BANNER_Y[this.portrait ? 'portrait' : 'landscape'];
    const a = fitWidth(labelAt(this, width / 2, ya, title, S_BANNER), width - 120).setDepth(7000).setScrollFactor(0);
    const b = fitWidth(labelAt(this, width / 2, yb, sub, S_BANNER_SUB), width - 160).setDepth(7000).setScrollFactor(0);
    this.bannerObjs = [a, b];
    for (const [o, d] of [[a, 0], [b, 120]] as const) {
      const sc = o.scale;
      o.setScale(sc * 0.6).setAlpha(0);
      this.tweens.add({ targets: o, scale: sc, alpha: 1, duration: 360, delay: d, ease: 'Back.easeOut' });
      this.tweens.add({ targets: o, alpha: 0, y: o.y - 30, duration: 300, delay: 1600 + d, onComplete: () => o.destroy() });
    }
  }

  private dropBanner(): void {
    for (const o of this.bannerObjs) { this.tweens.killTweensOf(o); o.destroy(); }
    this.bannerObjs = [];
  }

  private shout(s: string, style: Parameters<typeof labelAt>[4], hold = 520): void {
    const { width } = this.scale;
    const o = fitWidth(labelAt(this, width / 2, BANNER_Y[this.portrait ? 'portrait' : 'landscape'][2], s, style), width - 100).setDepth(7000).setScrollFactor(0);
    const sc = o.scale;
    o.setScale(sc * 1.8).setAlpha(0);
    this.tweens.add({ targets: o, scale: sc, alpha: 1, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: o, scale: sc * 0.7, alpha: 0, duration: 260, delay: hold, onComplete: () => o.destroy() });
  }

  /** The first race on a touch screen: how the pad works, over the grid until GO. */
  private showHint(): void {
    const pad = this.steering.pad;
    if (!pad || keyHelpDue(this)) { if (!pad) storage.set(HINT_KEY, true); return; }
    const c = this.add.container(0, 0).setDepth(7100).setScrollFactor(0);
    const pill = (x: number, y: number, w: number, h: number) =>
      this.add.graphics().fillStyle(0x0b1020, 0.72).fillRoundedRect(x - w / 2, y - h / 2, w, h, h / 2)
        .lineStyle(2, 0xffffff, 0.25).strokeRoundedRect(x - w / 2, y - h / 2, w, h, h / 2);
    const a = pad.steerAnchor;
    const steer = labelAt(this, a.x, a.y - 150, t('hintSteer'), S_HINT_HEAD);
    const { width: W, height: H } = this.scale;
    const px = W - 190, py = H - (this.portrait ? 470 : 470);
    const ped = new Para(this, px, 0, t('hintPedals'), S_HINT_BODY, 330, 0.5, 26);
    ped.y = py - ped.textHeight / 2;
    c.add([pill(a.x, a.y - 150, steer.width + 30, 50), steer, pill(px, py, 360, ped.textHeight + 22), ped]);
    pad.pulse();
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 300, delay: 600 });
    this.hint = c;
  }

  private dropHint(): void {
    const c = this.hint;
    if (!c) return;
    this.hint = null;
    storage.set(HINT_KEY, true);
    this.tweens.add({ targets: c, alpha: 0, duration: 400, delay: 900, onComplete: () => c.destroy() });
  }

  // ---------------------------------------------------------------- test hooks

  /**
   * Test hook (finale recipes, checks): puts every car on its last lap just short of the line, in
   * the order given by `gaps` (units before the line per car), so the race's own code finishes it.
   */
  lineUp(gaps: number[]): void {
    const r = this.race, L = r.L;
    this.cars.forEach((c, i) => {
      const back = gaps[i] ?? 20;
      const p = pointAt(this.track.main, this.track.startS - back, ((i % 2) - 0.5) * 1.4);
      c.x = p.x; c.z = p.z; c.y = p.y; c.h = Math.atan2(p.tx, p.tz);
      c.vx = p.tx * 10; c.vz = p.tz * 10; c.vy = 0; c.onGround = true; c.out = 0;
      c.pathNo = 0;
      c.hint = locateAll(this.track.main, p.x, p.z).i;
      c.sMain = ((this.track.startS - back) % L + L) % L;
      c.lap = LAPS - 1;
      c.dist = LAPS * L - back;
    });
  }
}

/** Built tracks, cached (they are pure data). */
const built = new Map<string, BuiltTrack>();
function builtOf(id: string): BuiltTrack {
  let b = built.get(id);
  if (!b) {
    b = buildTrack(TRACKS.find((d) => d.id === id)!);
    built.set(id, b);
  }
  return b;
}

export type { CarSpec };
