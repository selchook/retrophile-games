// Clover Farm 2.0: an endless 3D farm tycoon. The Play scene loads the saved farm (save.ts), lets
// the time it was closed catch up (at most two hours), and runs it (rules in sim.ts) on a map drawn
// by three.js (world.ts, view.ts) under a Phaser HUD: the farmer walks the land and works it, the
// panels (panel.ts) run the shop, the buildings, the market and the land, the map view shows the
// whole farm and the parcels for sale under their clouds. The farm saves itself every 20 seconds,
// on pause and when the tab hides. END THE DAY (the house button, H) shows the day's summary and
// then ends the session on the result screen with the farm's value as the score; the next session
// carries on with the same farm. Nothing is ever lost and there is no game over. The game is
// landscape on every device (owner's choice): one 1280×720 layout.
import Phaser from 'phaser';
import {
  ArcadeScene, t, hudChip, KitButton, HudChip, HUD_MARGIN, HUD_ROW_Y, HUD_ROW2_Y, HUD_GAP, shake, storage, burst, txt,
  showKeyHelp, Controls, TouchFace, touchIconTexture, labelAt, fitWidth, isModalOpen, registerStrings,
  type KeyHelpHint, type TouchIcon,
} from '@core';
import { World3D, THREE } from '@core/three';
import { ANIMALS, BUILDINGS, CROPS, TREES, CROP_IDS, DECOR, PATH_PRICE, unlocksAt, xpNeed, type CropId, type ItemId } from './defs';
import { Sim, type SimEvent, type SimInput, type Target, type Why } from './sim';
import { SPAWN, MARKET, PLOTS, TREE_SLOTS, LOTS, DECOR_SLOTS, PENS, PARCELS, COOP_DOOR, COOP_TROUGH, POND, CELL, MAP, HOME, parcelAt, lotFront } from './layout';
import { buildFarm, setFill, setDayLight, setFogFor, type FarmWorld, type DayLight } from './world';
import { FarmView } from './view';
import { BEASTS, STEP_SOUNDS } from './kit';
import { decorHeight } from './props';
import { makeThumbs, itemThumb, animalThumb, buildingThumb, decorThumb, DUCK_THUMB, LAND_THUMB, ICON } from './thumbs';
import * as SCR from './screens';
import { OrderBoard, CARD, Prompt, Bubbles, UI_DEPTH, pop, banner, glass } from './ui';
import { Panel, shopPanel, buildingPanel, marketPanel, landPanel, summaryPanel, confirmPanel, seedPanel, taskPanel, PANEL_DEPTH, type PanelHost } from './panel';
import { loadFarm, saveFarm, clearFarm } from './save';
import { Bot } from './bot';
import { brushCells, brushCentre, pathBlocked, pathLand } from './paths';
import { MEADOW, BARN, WOOD } from './theme';

type Mode = 'play' | 'map' | 'paths' | 'ending';

const HINTS_KEY = 'clover-farm:hints2';
/** The camera's turn and distance, kept between sessions. */
const CAM_KEY = 'clover-farm:camera';
/**
 * The camera: over the farmer's shoulder at a fixed tilt, from the south and looking north until
 * the player turns it (`off` turns round the farmer with the camera's yaw).
 */
export const CAM = { fov: 42, off: new THREE.Vector3(0, 12.5, 13), look: -1.2 };
/** How far the play camera may come in and draw back (times its first distance). */
const ZOOM_MIN = 0.6, ZOOM_MAX = 1.5;
/** A turn of the C and V keys, and of the camera button. */
const TURN_KEY = Math.PI / 4, TURN_BUTTON = Math.PI / 2;
/** Two fingers that land within this many ms of each other pinch (one finger alone walks). */
const PINCH_GAP = 250;
/** The map view: high over the middle of the map. */
const MAP_CAM = { off: new THREE.Vector3(0, 92, 64), look: 1.5 };
const SKY0 = 0xa9d8f0;
/** The farm works in a long, bright late morning. */
const DAY_T = 0.4;
const AUTOSAVE = 20;
/** Coins the last session earned (the result screen's rewarded double adds them once more). */
let lastSessionEarned = 0;

/** The result screen's rewarded ad: the coins this session earned, once more (to spend, not to the score). */
export function grantDouble(): void {
  const farm = loadFarm()?.farm;
  if (!farm || lastSessionEarned <= 0) return;
  farm.coins += lastSessionEarned;
  saveFarm(farm);
  lastSessionEarned = 0;
}
export const doubleOffered = (): boolean => lastSessionEarned > 0;

export class PlayScene extends ArcadeScene {
  /** P opens the paths' editor here (Esc and the button pause). */
  protected pauseOnP = false;
  world!: World3D;
  sim!: Sim;
  view!: FarmView;
  mode: Mode = 'play';
  /** Test hook: an autopilot plays (screenshots, the finale, balance in the browser). */
  autopilot: Bot | null = null;
  panel: Panel | null = null;
  private farm!: FarmWorld;
  private light!: DayLight;
  private controls!: Controls;
  private keyE: Phaser.Input.Keyboard.Key | null = null;
  private keyQueue = { swap: false, dog: false };
  private dogFace: TouchFace | null = null;
  private faces: { face: TouchFace; act: () => void }[] = [];
  /** A test stage was set up (no welcome for a new farm then). */
  private staged = false;
  private touchUi: Phaser.GameObjects.Components.Visible[] = [];
  private touchShown = 'play';
  private touch = false;
  keyboardUsed = false;
  private inputLock = 0;

  // HUD
  private coinChip!: HudChip;
  private xpChip!: HudChip;
  private xpBar!: Phaser.GameObjects.Graphics;
  private seedChip!: HudChip;
  private hudAt = { coins: -1, xp: -1, seedW: -1 };
  private shownCoins = 0;
  private shownValue = -1;
  private orders!: OrderBoard;
  private prompt!: Prompt;
  private bubbles!: Bubbles;
  private hint!: Phaser.GameObjects.Text;
  private hintIcon!: Phaser.GameObjects.Image;
  private hintQueue: string[] = [];
  private hintT = 0;
  private seen = new Set<string>();
  private keyHint: KeyHelpHint | null = null;
  private keyHintT = 0;
  private mapUi: Phaser.GameObjects.GameObject[] = [];
  private mapSel = 0;
  private mapK = 0;
  // the play camera: its turn (radians; 0 looks north, more turns the view left) and distance,
  // each easing to its goal
  private camYaw = 0;
  private yawGoal = 0;
  private zoom = 1;
  private zoomGoal = 1;
  /** The pointer turning the camera with the middle mouse button, and where it was. */
  private camDrag: { id: number; x: number } | null = null;
  /** Fingers down off the buttons (id → when and where), and the two that pinch. */
  private fingers = new Map<number, { t: number }>();
  private pinch: { a: number; b: number; d0: number; z0: number } | null = null;
  private camSaveT = 0;
  private selBox: THREE.Mesh | null = null;
  // the paths' editor
  private pathTool: 'lay' | 'dig' = 'lay';
  private pathUi: Phaser.GameObjects.GameObject[] = [];
  private pathBtns: { lay: KitButton; dig: KitButton } | null = null;
  private pathLabel: Phaser.GameObjects.Image | null = null;
  private brush: THREE.Mesh | null = null;
  /** USE held in the editor (it lays or digs up the path underfoot). */
  private pathHeld = false;
  private pathCell = -1;
  private pathDenyT = 0;
  /** Coins the brush spent since the last coin pop, and seconds until the next one. */
  private pathSpent = 0;
  private pathPopT = 0;

  // state
  private focusPt = new THREE.Vector3();
  private camKick = new THREE.Vector3();
  private time3 = 0;
  private saveT = AUTOSAVE;
  private hintCheckT = 1;
  private denyT = 0;
  /** The footstep sound played last (step0 … step4). */
  private stepSound = 0;
  private lightT = DAY_T;
  private flying = 0;
  private fresh = false;
  private resetting = false;
  private panelLot: number | null = null;
  private panelSlot: number | null = null;
  /** The badge on the task board's button: how many goals wait to be claimed. */
  private taskBadge!: Phaser.GameObjects.Container;
  private taskFace!: TouchFace;
  private shownReady = -1;

  createGame(): void {
    // the pause menu's button restarts the farm as it is: the core's own label
    registerStrings({ tr: { retry: 'TEKRAR' }, en: { retry: 'RETRY' } });
    this.mode = 'play';
    this.autopilot = null;
    this.panel = null;
    this.keyE = null;
    this.keyQueue = { swap: false, dog: false };
    this.dogFace = null;
    this.faces = [];
    this.keyboardUsed = false;
    this.inputLock = 0;
    this.hudAt = { coins: -1, xp: -1, seedW: -1 };
    this.hintQueue = [];
    this.hintT = 0;
    this.keyHint = null;
    this.keyHintT = 0;
    this.mapUi = [];
    this.mapK = 0;
    const camSaved = storage.get<{ yaw?: number; zoom?: number }>(CAM_KEY, {});
    this.camYaw = this.yawGoal = Number.isFinite(camSaved.yaw) ? camSaved.yaw! : 0;
    this.zoom = this.zoomGoal = Phaser.Math.Clamp(Number.isFinite(camSaved.zoom) ? camSaved.zoom! : 1, ZOOM_MIN, ZOOM_MAX);
    this.camDrag = null;
    this.fingers = new Map();
    this.pinch = null;
    this.camSaveT = 0;
    this.selBox = null;
    this.pathTool = 'lay';
    this.pathUi = [];
    this.pathBtns = null;
    this.pathLabel = null;
    this.brush = null;
    this.pathHeld = false;
    this.pathCell = -1;
    this.pathDenyT = 0;
    this.pathSpent = 0;
    this.pathPopT = 0;
    this.camKick = new THREE.Vector3();
    this.time3 = 0;
    this.saveT = AUTOSAVE;
    this.hintCheckT = 1;
    this.denyT = 0;
    this.lightT = DAY_T;
    this.flying = 0;
    this.resetting = false;
    this.staged = false;
    this.panelLot = this.panelSlot = null;
    this.seen = new Set(storage.get<string[]>(HINTS_KEY, []));

    // the saved farm, and what happened while it was closed
    const saved = loadFarm();
    const farm = saved?.farm ?? null;
    const away = saved?.away ?? 0;
    this.fresh = !farm;
    this.sim = new Sim(farm, Math.floor(Math.random() * 1e9));
    const caught = farm && away > 30 ? this.sim.catchUp(away) : null;
    this.sim.events.length = 0;
    this.sim.session.value0 = this.sim.value;
    lastSessionEarned = 0;

    this.world = new World3D(this, { fov: CAM.fov, near: 0.5, far: 260, background: SKY0, fog: { color: SKY0, near: 48, far: 120 } });
    const sun = this.world.addLights({ extent: 26, dir: [-0.5, 1, 0.5], intensity: 2.2, ambient: 1.6, sky: 0xeaf6ff, ground: 0x6a7a4a });
    const hemi = this.world.scene.children.find((o) => (o as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight;
    this.light = { hemi, sun };
    this.farm = buildFarm(this.world.scene, t('market'), this.sim.paths);
    this.farm.clouds.set(this.sim.s.owned);
    this.view = new FarmView(this.world.scene);
    this.view.farmer.onStep = (run) => {
      if ((this.mode !== 'play' && this.mode !== 'paths') || this.panel) return;
      // a different one of the five each time; a run lands a little harder
      this.stepSound = (this.stepSound + 1 + Math.floor(Math.random() * (STEP_SOUNDS - 1))) % STEP_SOUNDS;
      this.sfx('step' + this.stepSound, { volume: run ? 0.16 : 0.11, rate: (run ? 1.06 : 0.97) + Math.random() * 0.06 });
    };
    makeThumbs(this, this.world.renderer);
    this.view.settle(this.sim);
    this.focusPt.set(SPAWN.x, 0, SPAWN.z);
    this.placeCamera(0, true);

    this.buildHud();
    this.setupInput();
    if (this.touch) this.orders.max = 3;
    this.updateHud(0);
    this.setScore(this.sim.value);

    if (this.fresh) {
      this.time.delayedCall(600, () => {
        if (!this.scene.isActive() || this.staged) return;
        banner(this, t('welcomeNew'), SCR.BANNER.gold, 220, 2200);
        this.keyHint = showKeyHelp(this, { bottom: 18 });
        if (this.keyHint) this.keyHintT = 11;
        this.showHint('h_plant');
      });
    } else {
      this.time.delayedCall(500, () => {
        if (!this.scene.isActive()) return;
        banner(this, t('welcomeBack', { n: this.sim.s.day }), SCR.BANNER.gold, 220, 1800);
        if (caught && (caught.made || caught.ripe || caught.eggs)) this.time.delayedCall(900, () => this.scene.isActive() && this.awayCard(caught));
      });
    }
    this.sfx('dayStart', { volume: 0.55, exact: true });
    // save when the page goes away
    const onHide = () => this.save();
    window.addEventListener('pagehide', onHide);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { window.removeEventListener('pagehide', onHide); if (!this.resetting) this.save(); });
  }

  /** The farm's state to the browser's storage. */
  save(): void {
    if (this.resetting || !this.sim) return;
    saveFarm(this.sim.s);
    this.saveCamera();
    this.saveT = AUTOSAVE;
  }

  /** The pause (button, Esc, tab hidden, the platform) saves first. */
  pauseGame(): void {
    if (!this.isOver) this.save();
    super.pauseGame();
  }

  // ------------------------------------------------------------------ HUD

  private buildHud(): void {
    const { width, height } = this.scale;
    const h = this.hud;
    // row one: the farm's value (the score), the coins; the level and its XP bar; the barn
    h.scoreChip.setCaption(t('farmValue'));
    h.scoreChip.setIcon(ICON.value, undefined, 30);
    this.coinChip = hudChip(this, 0, HUD_ROW_Y, { icon: ICON.coin, iconSize: 30, text: '0', color: '#ffe27a', minWidth: 96 });
    h.setLevel(t('lvN', { n: this.sim.level }));
    this.xpBar = this.add.graphics().setData('chipWidth', 92);
    this.xpChip = hudChip(this, 0, HUD_ROW_Y, { icon: ICON.star, iconSize: 28, items: [this.xpBar] });
    h.setRight(`${this.sim.stored}/${this.sim.storeCap}`, ICON.barn);
    // row two: the seed (a tap changes it)
    this.seedChip = hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { icon: itemThumb(this.sim.s.seed), iconSize: 40, text: t('i_' + this.sim.s.seed) });
    this.seedChip.setSize(200, 44).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      if (this.mode === 'play' && !this.panel) this.openSeeds();
    });
    // the round buttons under the pause: the shop, the tasks, the map, end the day
    const by = HUD_ROW2_Y + 26, r = 38;
    const btn = (x: number, icon: TouchIcon, act: () => void) => {
      const face = new TouchFace(this, x, by, { icon, radius: r, depth: 9000 });
      this.faces.push({ face, act });
      return face;
    };
    btn(width - 52, 'home', () => this.askEndDay());
    btn(width - 52 - 92, 'map', () => this.toggleMap());
    btn(width - 52 - 184, 'shop', () => this.openShop());
    this.taskFace = btn(width - 52 - 276, 'tasks', () => this.openTasks());
    btn(width - 52 - 368, 'camera', () => this.turnCamera(TURN_BUTTON, true));
    // a red badge on the tasks with the goals ready to claim
    const bx = width - 52 - 276 + r * 0.72, bY = by - r * 0.72;
    this.taskBadge = this.add.container(bx, bY).setDepth(9002).setVisible(false);
    const dot = this.add.graphics();
    dot.fillStyle(0xe5483a, 1).fillCircle(0, 0, 15).lineStyle(3, 0xffffff, 1).strokeCircle(0, 0, 15);
    this.taskBadge.add([dot, txt(this, 0, 0, '1', { size: 20, color: '#ffffff' })]);
    this.shownReady = -1;
    this.orders = new OrderBoard(this, width - HUD_MARGIN - CARD.w / 2, by + r + 18 + CARD.h / 2);
    this.prompt = new Prompt(this);
    this.bubbles = new Bubbles(this);
    this.hint = txt(this, width / 2, height - 64, '', { size: 28, color: '#fff8ec', stroke: '#2a1a08', strokeThickness: 7, wrap: 660 }).setDepth(UI_DEPTH + 10).setAlpha(0);
    this.hintIcon = this.add.image(0, 0, touchIconTexture(this, 'use', 44)).setDepth(UI_DEPTH + 10).setAlpha(0);
  }

  private bumpChip(c: HudChip): void {
    this.tweens.killTweensOf(c);
    c.setScale(1.2);
    this.tweens.add({ targets: c, scale: 1, duration: 220, ease: 'Back.easeOut' });
  }

  private updateHud(dt: number): void {
    const sim = this.sim, h = this.hud, a = this.hudAt;
    if (this.shownValue !== sim.value) { this.shownValue = sim.value; this.setScore(sim.value); }
    const cx = h.scoreChip.right + HUD_GAP;
    if (cx !== a.coins) { a.coins = cx; this.coinChip.setAnchor(cx, HUD_ROW_Y, 'left'); }
    if (this.flying === 0 && this.shownCoins !== sim.coins) { this.shownCoins = sim.coins; this.coinChip.setText(String(sim.coins)); }
    h.setLevel(t('lvN', { n: sim.level }));
    const xx = h.levelChip.right + HUD_GAP;
    if (xx !== a.xp) { a.xp = xx; this.xpChip.setAnchor(xx, HUD_ROW_Y, 'left'); }
    const k = Math.min(1, sim.s.xp / xpNeed(sim.level));
    const g = this.xpBar;
    g.clear();
    // the chip places its items by their centres: the bar is drawn round x = 0
    g.fillStyle(0x000000, 0.35).fillRoundedRect(-44, -6, 88, 12, 6);
    g.fillStyle(0x7ad8ff, 1).fillRoundedRect(-44, -6, Math.max(12, 88 * k), 12, 6);
    g.lineStyle(1.5, 0xffffff, 0.35).strokeRoundedRect(-44, -6, 88, 12, 6);
    h.setRight(`${sim.stored}/${sim.storeCap}`, ICON.barn);
    h.rightChip.setTextColor(sim.storeRoom <= 0 ? '#ffb070' : '#ffffff');
    if (this.seedChip.icon?.texture.key !== itemThumb(sim.s.seed)) { this.seedChip.setIcon(itemThumb(sim.s.seed), undefined, 40); this.seedChip.setText(t('i_' + sim.s.seed)); }
    if (this.seedChip.chipWidth !== a.seedW) {
      a.seedW = this.seedChip.chipWidth;
      this.seedChip.setAnchor(HUD_MARGIN, HUD_ROW2_Y, 'left');
      (this.seedChip.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setTo(0, -22, this.seedChip.chipWidth, 44);
    }
    const playing = this.mode === 'play';
    this.seedChip.setVisible(playing);
    const ready = sim.goalsReady;
    if (ready !== this.shownReady) {
      if (ready > this.shownReady && this.shownReady >= 0) { this.tweens.killTweensOf(this.taskBadge); this.taskBadge.setScale(1.6); this.tweens.add({ targets: this.taskBadge, scale: 1, duration: 360, ease: 'Back.easeOut' }); }
      this.shownReady = ready;
      (this.taskBadge.list[1] as Phaser.GameObjects.Text).setText(String(ready));
    }
    this.taskBadge.setVisible(ready > 0 && this.taskFace.root.visible);
    this.orders.visible = playing;
    this.orders.sync(sim.s.orders, dt, (it) => sim.has(it));
    this.dogFace?.setAvailable(sim.dogReady());
    for (const f of this.faces) f.face.root.setVisible(this.mode === 'play' || this.mode === 'map');
  }

  // ------------------------------------------------------------------ input

  private setupInput(): void {
    const { width, height } = this.scale;
    this.controls = new Controls(this, {
      joystick: true, buttons: ['A', 'B'], buttonIcons: { A: 'use', B: 'swap' },
      buttonPos: { A: [width - 118, height - 118], B: [width - 286, height - 74] }, buttonScale: 0.95,
    });
    this.touch = this.controls.touchUi;
    // the stick and the buttons hide while a panel or the map is up
    this.touchUi = this.children.list.filter((o) => (o as unknown as { depth: number }).depth === 9500) as unknown as Phaser.GameObjects.Components.Visible[];
    if (this.touch) {
      this.dogFace = new TouchFace(this, width - 236, height - 236, { icon: 'ally', radius: 54, depth: 9500 });
      this.touchUi.push(this.dogFace.root);
    }
    this.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (this.mode === 'ending') return;
      if (!this.panel) for (const f of this.faces) if (f.face.root.visible && f.face.contains(p.x, p.y)) { f.face.setHeld(true); return; }
      if (this.camFree()) {
        // the middle mouse button turns the camera; two fingers that land together off the
        // buttons pinch it nearer or further
        if (!p.wasTouch && p.button === 1) this.camDrag = { id: p.id, x: p.x };
        else if (p.wasTouch && !over.length && !this.dogFace?.contains(p.x, p.y)) {
          const now = p.downTime;
          for (const [id, f] of this.fingers) {
            const q = this.input.manager.pointers.find((o) => o.id === id);
            if (!this.pinch && q?.isDown && Math.abs(now - f.t) < PINCH_GAP) {
              this.pinch = { a: id, b: p.id, d0: Math.max(40, Phaser.Math.Distance.Between(q.x, q.y, p.x, p.y)), z0: this.zoomGoal };
            }
          }
          this.fingers.set(p.id, { t: now });
        }
      }
      if (this.panel || this.mode !== 'play') return;
      if (this.dogFace?.contains(p.x, p.y)) { this.keyQueue.dog = true; this.dogFace.setHeld(true); }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.camDrag && p.id === this.camDrag.id) {
        if (!p.isDown || !this.camFree()) { this.camDrag = null; return; }
        this.yawGoal -= (p.x - this.camDrag.x) * 0.008;
        this.camDrag.x = p.x;
      }
      const pi = this.pinch;
      if (pi && (p.id === pi.a || p.id === pi.b)) {
        const ps = this.input.manager.pointers, a = ps.find((o) => o.id === pi.a), b = ps.find((o) => o.id === pi.b);
        if (!a?.isDown || !b?.isDown || !this.camFree()) { this.pinch = null; return; }
        // fingers apart: nearer
        this.setZoom(pi.z0 * pi.d0 / Math.max(20, Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y)));
      }
    });
    this.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      if (this.camFree()) this.setZoom(this.zoomGoal * Math.exp(Phaser.Math.Clamp(dy, -200, 200) * 0.0012));
    });
    const lift = (p: Phaser.Input.Pointer) => {
      this.fingers.delete(p.id);
      if (this.pinch && (p.id === this.pinch.a || p.id === this.pinch.b)) this.pinch = null;
      if (this.camDrag?.id === p.id) this.camDrag = null;
    };
    this.input.on('pointerupoutside', lift);
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      lift(p);
      this.dogFace?.setHeld(false);
      for (const f of this.faces) {
        const was = f.face.root.getData('held');
        f.face.setHeld(false);
        if (!this.panel && f.face.root.visible && f.face.contains(p.x, p.y) && p.getDistance() < 40) { f.act(); return; }
        void was;
      }
      if (this.mode === 'map' && !this.panel && p.getDistance() < 24) this.mapTap(p.x, p.y);
    });
    const kb = this.input.keyboard;
    if (!kb) return;
    this.keyE = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E, true, false);
    kb.on('keydown', (e: KeyboardEvent) => {
      this.keyboardUsed = true;
      if (this.mode === 'ending' || this.isOver) return;
      const k = e.key.toLowerCase();
      if (this.panel) { this.panel.key(k); return; }
      if (isModalOpen(this)) return;
      if (this.mode === 'map') { this.mapKey(k); return; }
      if (k === 'c' || k === 'v') { this.turnCamera(k === 'c' ? TURN_KEY : -TURN_KEY); return; }
      if (k === '+' || k === '=' || k === '-' || k === '_') { this.setZoom(this.zoomGoal * (k === '-' || k === '_' ? 1.15 : 1 / 1.15)); return; }
      if (this.mode === 'paths') { this.pathKey(k, e); return; }
      if (k === 'q' || k === 'x') this.keyQueue.swap = true;
      else if (k === 'f' || k === 'j') this.keyQueue.dog = true;
      else if (k === 't') this.openTasks();
      else if (k === 'b' || k === 'k' || k === 'tab') { e.preventDefault?.(); this.openShop(); }
      else if (k === 'm') this.toggleMap();
      else if (k === 'p') this.editPaths(true);
      else if (k === 'h') this.askEndDay();
      else if (k >= '1' && k <= '7') {
        const crop = CROP_IDS[+k - 1];
        if (this.sim.setSeed(crop)) { this.sfx('move', { volume: 0.5 }); this.bumpChip(this.seedChip); }
        else this.sfx('error', { volume: 0.35 });
      }
    });
  }

  private readInput(): SimInput {
    const c = this.controls;
    const use = c.a || !!this.keyE?.isDown;
    const usePressed = c.justA() || (!!this.keyE && Phaser.Input.Keyboard.JustDown(this.keyE));
    const swap = c.justB() || this.keyQueue.swap;
    // the stick and the keys push the way they point on the screen, however the camera is turned;
    // two fingers pinching do not walk
    const sn = Math.sin(this.camYaw), cs = Math.cos(this.camYaw);
    const ix = this.pinch ? 0 : c.axisX, iy = this.pinch ? 0 : c.axisY;
    const inp: SimInput = { mx: ix * cs + iy * sn, mz: -ix * sn + iy * cs, use, usePressed, swap, dog: this.keyQueue.dog };
    this.keyQueue = { swap: false, dog: false };
    const none: SimInput = { mx: 0, mz: 0, use: false, usePressed: false, swap: false, dog: false };
    // the paths' editor: the farmer walks, USE lays or digs, the swap button changes the tool
    this.pathHeld = false;
    if (this.mode === 'paths' && !this.panel && this.inputLock <= 0) {
      this.pathHeld = use;
      if (swap) this.setPathTool(this.pathTool === 'lay' ? 'dig' : 'lay');
      return { ...none, mx: inp.mx, mz: inp.mz };
    }
    if (this.inputLock > 0 || this.panel || this.mode !== 'play') return none;
    // the swap button opens the seed window (the number keys pick a seed at once)
    if (swap) { this.openSeeds(); return none; }
    return inp;
  }

  // ------------------------------------------------------------------ camera

  /** Where the camera's focus may go: inside the owned land, kept off its edges. */
  private focusBounds(): { x0: number; x1: number; z0: number; z1: number } {
    let x0 = HOME.x0, x1 = HOME.x1, z0 = HOME.z0, z1 = HOME.z1;
    PARCELS.forEach((p, i) => { if (this.sim.s.owned[i]) { x0 = Math.min(x0, p.rect.x0); x1 = Math.max(x1, p.rect.x1); z0 = Math.min(z0, p.rect.z0); z1 = Math.max(z1, p.rect.z1); } });
    return { x0: x0 + 6, x1: x1 - 6, z0: z0 + 5, z1: z1 - 3 };
  }

  /** The play camera may be turned and drawn in or out (in play and the paths' editor). */
  private camFree(): boolean {
    return (this.mode === 'play' || this.mode === 'paths') && !this.panel && !isModalOpen(this);
  }

  /** Turns the play camera by `by` radians; `snap` lands on the next multiple of it. */
  private turnCamera(by: number, snap = false): void {
    if (!this.camFree()) return;
    this.yawGoal = snap ? (Math.floor(this.yawGoal / by + 1e-3) + 1) * by : Math.round((this.yawGoal + by) / TURN_KEY) * TURN_KEY;
    this.sfx('move', { volume: 0.35, rate: 1.15 });
  }

  private setZoom(z: number): void {
    this.zoomGoal = Phaser.Math.Clamp(z, ZOOM_MIN, ZOOM_MAX);
  }

  /** The way the play camera looks over the ground (x, z), as a unit vector. */
  private camForward(): { x: number; z: number } {
    return { x: -Math.sin(this.camYaw), z: -Math.cos(this.camYaw) };
  }

  /** Where the sun's shadows centre: a little ahead of the focus, as far as the camera sees. */
  private shadowFocus(): THREE.Vector3 {
    if (this.mode === 'map') return new THREE.Vector3();
    const f = this.camForward(), d = 4 * this.zoom;
    return new THREE.Vector3(this.focusPt.x + f.x * d, 0, this.focusPt.z + f.z * d);
  }

  private placeCamera(dt: number, snap = false): void {
    const p = this.sim.player, b = this.focusBounds();
    const fx = Phaser.Math.Clamp(p.x, b.x0, b.x1), fz = Phaser.Math.Clamp(p.z, b.z0, b.z1);
    const k = snap ? 1 : Math.min(1, dt * 4);
    this.focusPt.x += (fx - this.focusPt.x) * k;
    this.focusPt.z += (fz - this.focusPt.z) * k;
    this.camKick.multiplyScalar(Math.max(0, 1 - dt * 7));
    // the map view: the camera rises over the whole map
    const want = this.mode === 'map' ? 1 : 0;
    this.mapK = snap ? want : this.mapK + (want - this.mapK) * Math.min(1, dt * 3.2);
    const e = this.mapK * this.mapK * (3 - 2 * this.mapK);
    // the turn and the distance ease to their goals (a turn takes the short way round)
    const ek = snap ? 1 : Math.min(1, dt * 7);
    this.camYaw += Phaser.Math.Angle.Wrap(this.yawGoal - this.camYaw) * ek;
    if (Math.abs(this.camYaw) > Math.PI * 4) { const w = Phaser.Math.Angle.Wrap(this.camYaw) - this.camYaw; this.camYaw += w; this.yawGoal += w; }
    this.zoom += (this.zoomGoal - this.zoom) * ek;
    if (!snap) {
      this.camSaveT -= dt;
      if (this.camSaveT <= 0) { this.camSaveT = 2; this.saveCamera(); }
    }
    const cam = this.world.camera;
    const sn = Math.sin(this.camYaw), cs = Math.cos(this.camYaw), fw = this.camForward();
    const follow = new THREE.Vector3(CAM.off.z * sn, CAM.off.y, CAM.off.z * cs).multiplyScalar(this.zoom).add(this.focusPt).add(this.camKick);
    const top = new THREE.Vector3(0, 0, 0).add(MAP_CAM.off);
    cam.position.copy(follow).lerp(top, e);
    const lk = -CAM.look;
    const look = new THREE.Vector3(this.focusPt.x + fw.x * lk + this.camKick.x * 0.5, 0, this.focusPt.z + fw.z * lk).lerp(new THREE.Vector3(0, 0, MAP_CAM.look), e);
    cam.lookAt(look);
    // the sun's shadow box grows with the view, so a camera drawn back sees no edge to the shadows
    const sc = this.light.sun.shadow.camera as THREE.OrthographicCamera, ext = 26 * Math.max(1, this.zoom * (1 - e) + e);
    if (Math.abs(sc.right - ext) > 0.05) { sc.left = sc.bottom = -ext; sc.right = sc.top = ext; sc.updateProjectionMatrix(); }
    // the clouds over the parcels for sale keep low on the far side of the view
    this.farm.clouds.setView(fw.x * (1 - e), fw.z * (1 - e) - e);
    setFogFor(this.world.scene, cam.position.distanceTo(look));
  }

  private saveCamera(): void {
    const yaw = Math.round(Phaser.Math.Angle.Wrap(this.yawGoal) * 1000) / 1000, zoom = Math.round(this.zoomGoal * 1000) / 1000;
    const was = storage.get<{ yaw?: number; zoom?: number }>(CAM_KEY, {});
    if (was.yaw !== yaw || was.zoom !== zoom) storage.set(CAM_KEY, { yaw, zoom });
  }

  private screen(x: number, y: number, z: number): { x: number; y: number; visible: boolean } {
    return this.world.toScreen(new THREE.Vector3(x, y, z));
  }

  // ------------------------------------------------------------------ the loop

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.time3 += dt;
    this.inputLock = Math.max(0, this.inputLock - dt);
    const sim = this.sim;
    let target: Target | null = null;
    if (this.mode !== 'ending') {
      if (this.keyHintT > 0) this.keyHintT -= dt;
      const inp = this.autopilot && !this.panel && this.mode === 'play' ? this.autopilot.update(dt) : this.readInput();
      sim.update(dt, inp);
      if (this.mode === 'paths') this.updatePaths(dt);
      this.handleEvents(sim.events);
      sim.events.length = 0;
      if (this.mode === 'play' && !this.panel) target = sim.player.busy > 0 ? null : sim.target();
      this.saveT -= dt;
      if (this.saveT <= 0) this.save();
      this.hintCheckT -= dt;
      if (this.hintCheckT <= 0) { this.hintCheckT = 1; this.checkHints(); }
    } else this.readInput();
    this.panel?.update(dt);
    // the stick and the buttons: in play and in the paths' editor (without the dog's button there)
    const showTouch = (this.mode === 'play' || this.mode === 'paths') && !this.panel;
    const touchKey = showTouch ? this.mode : '';
    if (touchKey !== this.touchShown) {
      this.touchShown = touchKey;
      for (const o of this.touchUi) {
        if (o instanceof Phaser.GameObjects.Arc) { if (!showTouch) o.setVisible(false); continue; }
        const show = showTouch && !(o === this.dogFace?.root && this.mode === 'paths');
        o.setVisible(show);
        if (o instanceof Phaser.GameObjects.Container) for (const c of o.list) { const inp = (c as Phaser.GameObjects.Arc).input; if (inp) inp.enabled = show; }
      }
    }
    if (this.selBox) {
      const p = PARCELS[this.mapSel];
      this.selBox.position.set(p.c.x, 0.3, p.c.z);
      (this.selBox.material as THREE.MeshBasicMaterial).opacity = 0.25 + Math.sin(this.time3 * 5) * 0.12;
    }
    this.placeCamera(dt);
    this.world.followSun(this.shadowFocus());
    this.view.update(dt, sim, target);
    this.animateFarm(dt);
    this.drawWorldUi(dt, target);
    this.updateHud(dt);
    this.stepHint(dt);
    this.denyT = Math.max(0, this.denyT - dt);
  }

  /** The windmill, the troughs, the clouds, the stall's awning and the light. */
  private animateFarm(dt: number): void {
    const f = this.farm, s = this.sim.s;
    f.blades.rotation[f.bladesAxis] += dt * 0.9;
    PENS.forEach((_, i) => setFill(f.fills[i], s.penFood[i] / 12));
    setFill(f.fills[PENS.length], s.coopFood / 12);
    f.clouds.update(dt);
    // the farmer behind the stall (seen from the camera) would vanish under its awning: fade it
    const pl = this.sim.player;
    const fw = this.camForward();
    const near = (this.mode === 'play' || this.mode === 'paths') && Math.hypot(pl.x - MARKET.x, pl.z - MARKET.z) < MARKET.r + 1.6
      && (pl.x - MARKET.x) * fw.x + (pl.z - MARKET.z) * fw.z > -1.4;
    const op = f.stallTop[0].material as THREE.MeshLambertMaterial;
    const o = op.opacity + ((near ? 0.28 : 1) - op.opacity) * Math.min(1, dt * 8);
    for (const m of f.stallTop) { const mt = m.material as THREE.MeshLambertMaterial; mt.opacity = o; mt.depthWrite = o > 0.98; }
    const want = this.mode === 'ending' ? 0.96 : DAY_T;
    this.lightT += (want - this.lightT) * Math.min(1, dt * (this.mode === 'ending' ? 1.6 : 4));
    setDayLight(this.world.scene, this.light, this.lightT, this.shadowFocus());
  }

  private promptText(tg: Target): { s: string; icon: string | null } {
    const sim = this.sim;
    switch (tg.act) {
      case 'plant': return { s: t('p_plant', { seed: t('i_' + sim.s.seed) }), icon: itemThumb(sim.s.seed) };
      case 'plantTree': return { s: t('p_plantTree', { tree: t('i_' + sim.s.tree), n: TREES[sim.s.tree].sapling }), icon: itemThumb(sim.s.tree) };
      case 'collect': return { s: t('p_collect_' + sim.s.animals[tg.i].kind), icon: itemThumb(ANIMALS[sim.s.animals[tg.i].kind].product) };
      case 'work': { const b = sim.s.buildings[tg.i]!; return { s: t('b_' + b.kind), icon: buildingThumb(b.kind) }; }
      case 'buyLand': return { s: t('p_buyLand', { name: t('land_' + PARCELS[tg.i].theme) }), icon: ICON.coin };
      case 'feed': return { s: t('p_feed'), icon: itemThumb(sim.has('feed') ? 'feed' : 'wheat') };
      case 'build': return { s: t('p_build'), icon: ICON.hammer };
      case 'decorate': return { s: t('p_decorate'), icon: decorThumb('flowerBed') };
      case 'ducks': return { s: t('p_ducks'), icon: DUCK_THUMB };
      case 'growing': return { s: tg.kind === 'tree' && !sim.s.trees[tg.i].kind ? t('p_treeLater', { n: 10 }) : t('p_growing'), icon: null };
      default: return { s: t('p_' + tg.act), icon: null };
    }
  }

  /** The prompt over the target; bubbles over ready animals, eggs, hungry pens, working buildings and visitors. */
  private drawWorldUi(dt: number, target: Target | null): void {
    const sim = this.sim, s = sim.s;
    if (target && !this.autopilot) {
      const top = target.kind === 'plot' ? 1.3 : target.kind === 'animal' ? BEASTS[s.animals[target.i].kind].h + 0.7 : target.kind === 'market' ? 3.4
        : target.kind === 'lot' ? (s.buildings[target.i] ? 1.6 : 1.4) : target.kind === 'tree' ? 3.6 : target.kind === 'land' ? 2.4 : 2.2;
      const at = target.kind === 'lot' ? lotFront(LOTS[target.i]) : target;
      const p = this.screen(at.x, top, at.z);
      const { s: txt0, icon } = this.promptText(target);
      this.prompt.show(p.x, p.y - 26, txt0, target.ok, icon, dt);
    } else this.prompt.hide();
    const b = this.bubbles;
    b.begin();
    if (this.mode === 'play') {
      const bob = Math.sin(this.time3 * 4) * 4;
      const blink = 0.85 + Math.sin(this.time3 * 8) * 0.12;
      const put = (x: number, y: number, z: number, icon: string, color = 0xffffff, scale = 0.9, progress = -1, count = 0) => {
        const p = this.screen(x, y, z);
        if (p.visible && p.x > -40 && p.x < this.scale.width + 40 && p.y > -40 && p.y < this.scale.height + 40) b.put(p.x, p.y + bob, icon, color, scale, progress, count);
      };
      for (const a of s.animals) {
        if (!a.ready || a.kind === 'chicken') continue;
        const w = sim.walkers.get(a.id);
        if (!w || w.state === 'held' || (target?.kind === 'animal' && s.animals[target.i] === a)) continue;
        put(w.x, BEASTS[a.kind].h + 0.75, w.z, itemThumb(ANIMALS[a.kind].product));
      }
      const eggs = s.animals.filter((a) => a.kind === 'chicken' && a.ready).length;
      if (eggs && target?.kind !== 'coop') put(COOP_DOOR.x, 3.4, COOP_DOOR.z - 2.4, itemThumb('egg'), 0xffffff, 0.9, -1, eggs);
      PENS.forEach((pen, i) => {
        if (!sim.owns(pen.parcel) || !sim.penCount(i) || s.penFood[i] > 0.5) return;
        put(pen.trough.x, 1.6, pen.trough.z, itemThumb('feed'), 0xffe0c0, blink);
      });
      if (sim.hens() && s.coopFood <= 0.5) put(COOP_TROUGH.x, 1.4, COOP_TROUGH.z, itemThumb('wheat'), 0xffe0c0, blink);
      s.buildings.forEach((bd, i) => {
        if (!bd) return;
        const l = LOTS[i], h = this.view.buildingTop(i);
        if (bd.done.length) put(l.x, h, l.z, itemThumb(bd.done[0]), 0xd8ffc8, 1, -1, bd.done.length);
        else if (bd.queue.length) {
          const r = BUILDINGS[bd.kind].recipes.find((q) => q.id === bd.queue[0].r)!;
          const total = r.time / (1 + 0.2 * (bd.lv - 1));
          put(l.x, h, l.z, itemThumb(r.out), 0xffffff, 0.85, 1 - Math.max(0, bd.queue[0].t) / total);
        }
      });
      TREE_SLOTS.forEach((ts, i) => { const tr = s.trees[i]; if (tr.kind && tr.grow >= 1 && tr.fruit >= 1 && !(target?.kind === 'tree' && target.i === i)) put(ts.x, 4.2, ts.z, itemThumb(tr.kind), 0xffffff, 0.75); });
      for (const v of sim.visitors) {
        if (v.state !== 'nibble' && v.state !== 'in') continue;
        put(v.x, (v.kind === 'fox' ? 0.9 : 2.0) + 0.5, v.z, ICON.alert, 0xffe0d8, v.state === 'nibble' ? blink : 0.75);
      }
    }
    b.end();
  }

  // ------------------------------------------------------------------ panels

  private host(): PanelHost {
    return {
      scene: this, sim: this.sim, keys: () => this.keyboardUsed,
      sfx: (k, c) => this.sfx(k, c),
      bought: (x, y) => { this.sfx('buy', { volume: 0.7 }); burst(this, x, y, [0xffcf3f, 0x9dff7a, 0xffffff], 22, 300); pop(this, x, y - 30, t('bought'), '#7dffa0', 30); },
      refuse: (why, x, y) => this.refuse(why, x, y),
      openLand: (i) => this.openPanel(landPanel(this.host(), i)),
      openMap: () => this.toggleMap(true),
      editPaths: () => this.editPaths(true),
      seedPicked: () => this.bumpChip(this.seedChip),
      goalClaimed: (x, y, coins) => this.flyCoins(x, y, Math.min(10, 3 + Math.round(coins / 25))),
      newFarm: () => this.askNewFarm(),
      lot: this.panelLot, slot: this.panelSlot,
      closed: () => this.panelClosed(),
    };
  }

  private refuse(why: Why | 'goal', x: number, y: number): void {
    this.sfx('error', { volume: 0.5 });
    const key = why === 'goal' ? 'r_goal' : why === 'poor' ? 'poor' : why === 'level' ? 'r_level' : why === 'room' ? 'r_room' : why === 'lot' ? 'r_lot' : why === 'far' ? 'needNext' : why === 'max' ? 'maxed' : 'poor';
    pop(this, x, y, t(key), '#ff8a7a', 26, key !== 'poor');
  }

  private openPanel(p: Panel): void {
    if (this.panel && this.panel !== p) { const old = this.panel; this.panel = null; old.close(); }
    this.panel = p;
    this.prompt.hide();
    this.hideHint();
    this.keyHint?.close();
    this.keyHint = null;
    this.sfx('order', { volume: 0.35 });
  }

  private panelClosed(): void {
    this.panel = null;
    this.panelLot = this.panelSlot = null;
    this.inputLock = 0.25;
    this.save();
  }

  openShop(tab = 0): void {
    if (this.mode === 'ending' || this.isOver) return;
    if (this.mode === 'map') this.toggleMap(false);
    if (this.mode === 'paths') this.editPaths(false);
    this.openPanel(shopPanel(this.host(), tab));
    this.showHint('h_shopTabs');
  }

  /** The seed window: every crop and sapling, with what each brings. */
  openSeeds(): void {
    if (this.mode !== 'play' || this.isOver) return;
    this.openPanel(seedPanel(this.host()));
  }

  /** The task board: the goals and the orders. It opens on the orders while no goal is ready but one fits. */
  openTasks(tab = 0): void {
    if (this.mode === 'ending' || this.isOver) return;
    if (this.mode === 'map') this.toggleMap(false);
    if (this.mode === 'paths') this.editPaths(false);
    this.openPanel(taskPanel(this.host(), tab));
  }

  /** The day's summary; END THE DAY there ends the session. */
  askEndDay(): void {
    if (this.mode === 'ending' || this.isOver) return;
    if (this.mode === 'map') this.toggleMap(false);
    if (this.mode === 'paths') this.editPaths(false);
    const s = this.sim.session;
    this.save();
    this.openPanel(summaryPanel(this, {
      day: this.sim.s.day, earned: s.earned, orders: s.orders, levels: s.levels, value: this.sim.value, keys: () => this.keyboardUsed,
      keep: () => this.panelClosed(), end: () => { this.panelClosed(); this.endDay(); },
    }));
    this.sfx('bell', { volume: 0.5 });
  }

  /** The day ends: the evening falls, the farm is saved, the result screen shows the farm's value. */
  private endDay(): void {
    if (this.mode === 'ending' || this.isOver) return;
    this.mode = 'ending';
    this.prompt.hide();
    this.hideHint();
    this.keyHint?.close();
    lastSessionEarned = this.sim.session.earned;
    this.sim.s.day++;
    this.save();
    this.view.farmer.act('emote-yes', 1);
    this.sfx('fanfare', { volume: 0.6, exact: true });
    this.setScore(this.sim.value);
    // the result screen's button starts the next day on the same farm
    registerStrings({ tr: { retry: 'YENİ GÜN' }, en: { retry: 'NEW DAY' } });
    this.endGame({ banked: true, title: t('dayEnded'), delay: 1600 });
  }

  private askNewFarm(): void {
    this.openPanel(confirmPanel(this, {
      title: t('newFarmQ'), body: t('newFarmBody'), yes: t('newFarmYes'), no: t('no'), keys: () => this.keyboardUsed,
      onYes: () => { this.panel = null; this.resetting = true; clearFarm(); this.scene.restart(); },
      onNo: () => this.panelClosed(),
    }));
  }

  /** What happened while the farm was closed. */
  private awayCard(c: { made: number; ripe: number; eggs: number }): void {
    const { width } = this.scale;
    const lines = [t('awayTitle')];
    if (c.ripe) lines.push(t('awayRipe', { n: c.ripe }));
    if (c.made) lines.push(t('awayMade', { n: c.made }));
    if (c.eggs) lines.push(t('awayReady', { n: c.eggs }));
    const w = 520, h = 44 + lines.length * 36;
    const box = this.add.container(width / 2, 300).setDepth(UI_DEPTH + 30);
    box.add(glass(this.add.graphics(), -w / 2, -h / 2, w, h, 20));
    lines.forEach((l, i) => box.add(txt(this, 0, -h / 2 + 34 + i * 36, l, { size: i ? 22 : 26, color: i ? '#ffffff' : '#ffe27a' })));
    box.setScale(0.6).setAlpha(0);
    this.tweens.add({ targets: box, scale: 1, alpha: 1, duration: 300, ease: 'Back.easeOut' });
    this.tweens.add({ targets: box, alpha: 0, y: 270, delay: 4200, duration: 400, onComplete: () => box.destroy() });
    this.sfx('collect', { volume: 0.5 });
  }

  // ------------------------------------------------------------------ the map view

  toggleMap(on = this.mode !== 'map'): void {
    if (this.mode === 'ending' || this.isOver) return;
    if (this.panel && on) return;
    if (this.mode === 'paths') this.editPaths(false);
    for (const o of this.mapUi) o.destroy();
    this.mapUi = [];
    if (this.selBox) { this.selBox.removeFromParent(); this.selBox.geometry.dispose(); this.selBox = null; }
    if (!on) { this.mode = 'play'; this.sfx('whoosh', { volume: 0.35, rate: 1.2 }); return; }
    this.mode = 'map';
    this.prompt.hide();
    this.hideHint();
    this.sfx('whoosh', { volume: 0.45 });
    this.mapSel = Math.max(0, PARCELS.findIndex((_, i) => this.sim.parcelWhy(i) === null || this.sim.parcelWhy(i) === 'poor'));
    const g = new THREE.BoxGeometry(CELL - 0.6, 0.4, CELL - 0.6);
    const edges = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffcf3f, transparent: true, opacity: 0.35, depthWrite: false }));
    edges.renderOrder = 5;
    this.world.scene.add(edges);
    this.selBox = edges;
    const { width, height } = this.scale;
    const title = fitWidth(labelAt(this, width / 2, height - 54, t('mapHint'), SCR.popStyle('#ffffff', 26, true)), width - 300).setDepth(UI_DEPTH + 5);
    this.mapUi.push(title);
    this.time.delayedCall(450, () => this.mode === 'map' && this.mapLabels());
    this.showHint('h_map');
  }

  /** The parcels' names and prices over the map (placed once the camera has risen). */
  private mapLabels(): void {
    if (this.mode !== 'map') return;
    this.placeCamera(0, true);
    PARCELS.forEach((p, i) => {
      const why = this.sim.parcelWhy(i);
      if (why === 'owned') return;
      const sp = this.screen(p.c.x, 6, p.c.z);
      const box = this.add.container(sp.x, sp.y).setDepth(UI_DEPTH + 4);
      const name = labelAt(this, 0, -18, t('land_' + p.theme), SCR.popStyle('#ffffff', 22, false));
      const w = Math.max(name.width + 24, 130);
      box.add(glass(this.add.graphics(), -w / 2, -40, w, 76, 16, why === 'far' ? 0x2a2a2a : 0x14200e, 0.75));
      box.add(name);
      if (why === 'far') box.add(this.add.image(0, 16, ICON.lock).setDisplaySize(28, 28));
      else {
        const n = txt(this, 14, 16, String(this.sim.parcelPrice()), { size: 22, color: why === 'poor' ? '#ffb0a0' : '#ffe27a' });
        box.add([this.add.image(-n.width / 2 - 4, 16, ICON.coin).setDisplaySize(26, 26), n]);
      }
      this.mapUi.push(box);
    });
  }

  private mapTap(x: number, y: number): void {
    // the ground under the tap
    const ndc = new THREE.Vector2((x / this.scale.width) * 2 - 1, -(y / this.scale.height) * 2 + 1);
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.world.camera);
    const hit = new THREE.Vector3();
    if (!ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)) return;
    const i = parcelAt(hit.x, hit.z);
    if (i < 0) return;
    this.mapSel = i;
    if (!this.sim.s.owned[i]) this.openPanel(landPanel(this.host(), i));
  }

  private mapKey(k: string): void {
    if (k === 'escape' || k === 'm') { this.toggleMap(false); return; }
    const p = PARCELS[this.mapSel];
    const d: Record<string, [number, number]> = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };
    if (d[k]) {
      // the next parcel that way (skipping over the home farm)
      for (let step = 1; step <= 4; step++) {
        const x = (p.cx + d[k][0] * step) * CELL + CELL / 2, z = (p.cz + d[k][1] * step) * CELL + CELL / 2;
        if (Math.abs(x) > MAP || Math.abs(z) > MAP) break;
        const i = parcelAt(x, z);
        if (i >= 0) { this.mapSel = i; this.sfx('move', { volume: 0.4 }); break; }
      }
      return;
    }
    if ((k === 'enter' || k === ' ' || k === 'e') && !this.sim.s.owned[this.mapSel]) this.openPanel(landPanel(this.host(), this.mapSel));
  }

  // ------------------------------------------------------------------ the paths' editor

  /**
   * Opens (or closes) the paths' editor: the farmer walks as ever, and while USE is held the path
   * goes down (LAY) or comes up (DIG UP) under the brush at their feet. The tools and DONE sit at
   * the bottom; the shop, the map and the day's end wait until it closes.
   */
  editPaths(on = this.mode !== 'paths'): void {
    if (this.mode === 'ending' || this.isOver) return;
    if (on && (this.panel || this.mode === 'paths')) return;
    if (!on && this.mode !== 'paths') return;
    for (const o of this.pathUi) o.destroy();
    this.pathUi = [];
    this.pathBtns = null;
    this.pathLabel = null;
    if (this.brush) {
      const m = this.brush.material as THREE.MeshBasicMaterial;
      this.brush.removeFromParent(); this.brush.geometry.dispose(); m.map?.dispose(); m.dispose();
      this.brush = null;
    }
    this.pathHeld = false;
    this.pathCell = -1;
    if (!on) { this.mode = 'play'; this.inputLock = 0.25; this.save(); this.sfx('whoosh', { volume: 0.35, rate: 1.2 }); return; }
    if (this.mode === 'map') this.toggleMap(false);
    this.mode = 'paths';
    this.inputLock = 0.25;
    this.prompt.hide();
    this.hideHint();
    this.keyHint?.close();
    this.keyHint = null;
    this.sfx('whoosh', { volume: 0.45 });
    // the brush: a square of four cells round the farmer's feet
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    g.strokeStyle = '#ffffff'; g.lineWidth = 6;
    g.beginPath(); g.roundRect(6, 6, 52, 52, 12); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.fill();
    const tex = new THREE.CanvasTexture(c);
    const plane = new THREE.PlaneGeometry(1.25, 1.25);
    plane.rotateX(-Math.PI / 2);
    this.brush = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    this.brush.renderOrder = 6;
    this.world.scene.add(this.brush);
    // the tools and DONE along the bottom, what to do over them
    const { width, height } = this.scale;
    // (on a touch screen a little left, clear of the USE and swap buttons)
    const y = height - 62, d = UI_DEPTH + 6, cx = width / 2 - (this.touch ? 70 : 0);
    const lay = new KitButton(this, cx - 200, y, { w: 180, h: 64, color: MEADOW, label: t('pathLay'), style: { size: 24 }, on: true }, () => this.setPathTool('lay')).setDepth(d);
    const dig = new KitButton(this, cx, y, { w: 180, h: 64, color: BARN, label: t('pathDig'), style: { size: 24 } }, () => this.setPathTool('dig')).setDepth(d);
    const done = new KitButton(this, cx + 200, y, { w: 180, h: 64, color: WOOD, label: t('pathDone'), style: { size: 24 } }, () => this.editPaths(false)).setDepth(d);
    this.pathBtns = { lay, dig };
    this.pathUi.push(lay, dig, done);
    this.setPathTool(this.pathTool, true);
  }

  private setPathTool(tool: 'lay' | 'dig', quiet = false): void {
    this.pathTool = tool;
    this.pathCell = -1;
    if (!quiet) this.sfx('move', { volume: 0.5 });
    if (!this.pathBtns) return;
    this.pathBtns.lay.setSelected(tool === 'lay');
    this.pathBtns.dig.setSelected(tool === 'dig');
    // what to do, over the tools, after the USE button's icon
    this.pathUi = this.pathUi.filter((o) => { if (o === this.pathLabel || o.getData('pathIcon')) { o.destroy(); return false; } return true; });
    const { width, height } = this.scale, y = height - 128, d = UI_DEPTH + 6, cx = width / 2 - (this.touch ? 70 : 0);
    const label = fitWidth(labelAt(this, cx + 24, y, t(tool === 'lay' ? 'pathLayHint' : 'pathDigHint', { n: PATH_PRICE }), SCR.popStyle('#ffffff', 24, true)), width - 440).setDepth(d);
    const icon = this.add.image(label.x - label.displayWidth / 2 - 28, y, touchIconTexture(this, 'use', 40)).setDepth(d).setData('pathIcon', true);
    this.pathLabel = label;
    this.pathUi.push(label, icon);
  }

  private pathKey(k: string, e: KeyboardEvent): void {
    // DONE: P or Enter (on a pad, X); Esc pauses as everywhere
    if (k === 'p' || k === 'enter' || k === 'f' || k === 'j') { this.editPaths(false); return; }
    if (k === 'q' || k === 'x' || k === 'tab') { e.preventDefault?.(); this.setPathTool(this.pathTool === 'lay' ? 'dig' : 'lay'); }
    else if (k === '1') this.setPathTool('lay');
    else if (k === '2') this.setPathTool('dig');
    else if (k === 'm') this.toggleMap(true);
    else if (k === 'b' || k === 'k') this.openShop();
    else if (k === 'h') this.askEndDay();
  }

  /** The brush follows the farmer; USE held lays or digs the cells under it. */
  private updatePaths(dt: number): void {
    const sim = this.sim, p = sim.player, lay = this.pathTool === 'lay';
    this.pathDenyT = Math.max(0, this.pathDenyT - dt);
    const c = brushCentre(p.x, p.z);
    const cells = brushCells(p.x, p.z);
    const fresh = lay ? cells.filter((i) => !sim.paths[i]) : [];
    const bad = fresh.some((i) => !pathLand(i, sim.s.owned) || pathBlocked(i)) || (fresh.length > 0 && sim.coins < PATH_PRICE);
    if (this.brush) {
      this.brush.position.set(c.x, 0.07, c.z);
      const m = this.brush.material as THREE.MeshBasicMaterial;
      m.color.setHex(bad ? 0xff5a4a : lay ? 0xfff2c8 : 0xffa060);
      m.opacity = (this.pathHeld ? 0.95 : 0.7) + Math.sin(this.time3 * 6) * 0.15;
    }
    // what the brush spent pops over the farmer now and then (not one pop a cell)
    this.pathPopT = Math.max(0, this.pathPopT - dt);
    if (this.pathSpent > 0 && (this.pathPopT <= 0 || !this.pathHeld)) {
      const s = this.screen(p.x, 2.4, p.z);
      pop(this, s.x, s.y, '−' + this.pathSpent, 'gold', 22);
      this.pathSpent = 0;
      this.pathPopT = 0.7;
    }
    if (!this.pathHeld) { this.pathCell = -1; return; }
    const res = sim.paintPath(p.x, p.z, lay);
    this.pathSpent += res.cost;
    if (res.changed.length) {
      this.farm.repaintPaths(res.changed, this.world.renderer);
      // a soft thud of earth each time the brush moves on to new ground
      const key = cells[0] ?? -1;
      if (key !== this.pathCell) { this.pathCell = key; this.sfx(lay ? 'plant' : 'hay', { volume: 0.22, rate: 0.9 + Math.random() * 0.2 }); }
    } else if ((res.blocked || res.poor) && this.pathDenyT <= 0) {
      this.pathDenyT = 1.4;
      this.sfx('error', { volume: 0.3 });
      const s = this.screen(p.x, 2.6, p.z);
      pop(this, s.x, s.y, t(res.poor ? 'poor' : 'pathNo'), '#ff8a7a', 24);
    }
  }

  // ------------------------------------------------------------------ hints

  private checkHints(): void {
    const sim = this.sim, s = sim.s;
    if (this.mode !== 'play' || this.panel) return;
    if (s.level >= 2) this.showHint('h_shop');
    if (s.level >= 3 && PARCELS.some((_, i) => sim.parcelWhy(i) !== 'owned')) this.showHint('h_land');
    if (s.level >= 3 && !s.buildings.some(Boolean)) this.showHint('h_build');
    if (PENS.some((p, i) => sim.owns(p.parcel) && sim.penCount(i) && s.penFood[i] <= 0)) this.showHint('h_feed');
    if (sim.storeRoom <= 0) this.showHint('h_barn');
    if (s.played > 600 && this.time3 > 300) this.showHint('h_endDay');
    if (s.animals.some((a) => a.kind === 'chicken' && a.ready)) this.showHint('h_eggs');
  }

  showHint(key: string): void {
    if (this.seen.has(key) || this.hintQueue.includes(key)) return;
    if (this.hintT > 0 || this.panel || this.mode !== 'play') { this.hintQueue.push(key); return; }
    this.displayHint(key);
  }

  private displayHint(key: string): void {
    this.seen.add(key);
    storage.set(HINTS_KEY, [...this.seen]);
    const { width, height } = this.scale;
    // the button a hint means: its key on a keyboard, its icon on a touch screen
    const slot = /\{(use|swap|dog|shop|map|home)\}/.exec(t(key))?.[1] as 'use' | 'swap' | 'dog' | 'shop' | 'map' | 'home' | undefined;
    const touchIcon: Record<string, TouchIcon> = { use: 'use', swap: 'swap', dog: 'ally', shop: 'shop', map: 'map', home: 'home' };
    const keys = !this.touch || this.keyboardUsed;
    const v = (k: string) => (keys ? t('k_' + k) : '');
    let s = t(key, { use: v('use'), swap: v('swap'), dog: v('dog'), shop: v('shop'), map: v('map'), home: v('home') });
    if (!keys && slot) s = s.replace(/\s*\(\s*\)/g, '').replace(/:\s*$/, '');
    const y = this.keyHintT > 0 ? 196 : height - 64;
    const hx = this.touch ? width / 2 - 70 : width / 2;
    this.hint.setWordWrapWidth(this.touch ? 560 : 700);
    this.hint.setText(s).setY(y).setAlpha(0).setScale(0.9);
    const icon = !keys && slot ? touchIcon[slot] : null;
    this.tweens.killTweensOf([this.hint, this.hintIcon]);
    if (icon) {
      this.hintIcon.setTexture(touchIconTexture(this, icon, 44)).setDisplaySize(44, 44);
      const w = Math.min(this.hint.width, 660);
      this.hint.setX(hx - 28);
      this.hintIcon.setPosition(hx - 28 + w / 2 + 32, y).setAlpha(0);
      this.tweens.add({ targets: this.hintIcon, alpha: 1, duration: 260 });
    } else { this.hint.setX(hx); this.hintIcon.setAlpha(0); }
    this.tweens.add({ targets: this.hint, alpha: 1, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.hintT = 6;
  }

  hideHint(): void {
    this.hintT = 0;
    this.tweens.killTweensOf([this.hint, this.hintIcon]);
    this.hint.setAlpha(0);
    this.hintIcon.setAlpha(0);
  }

  private stepHint(dt: number): void {
    if (this.hintT > 0) {
      this.hintT -= dt;
      if (this.hintT <= 0) this.tweens.add({ targets: [this.hint, this.hintIcon], alpha: 0, duration: 260 });
      return;
    }
    if (this.hintQueue.length && this.mode === 'play' && !this.panel) this.displayHint(this.hintQueue.shift()!);
  }

  // ------------------------------------------------------------------ events → juice

  private plotScreen(i: number): { x: number; y: number } { return this.screen(PLOTS[i].x, 0.8, PLOTS[i].z); }

  private handleEvents(events: SimEvent[]): void {
    const sim = this.sim, view = this.view, fx = view.fx, farmer = view.farmer;
    for (const ev of events) {
      switch (ev.type) {
        case 'plant': {
          const p = PLOTS[ev.plot];
          fx.puff(p.x, 0.15, p.z, 0x8a6a40, 8, { speed: 0.7, size: 0.1, up: 0.8 });
          farmer.act('interact-right', 1.8);
          this.sfx('plant', { volume: 0.5, rate: 0.9 + Math.random() * 0.2 });
          if (ev.fert) { const s = this.plotScreen(ev.plot); pop(this, s.x, s.y - 20, t('fertPop'), '#c8ff9a', 26, true); fx.spark(p.x, 0.5, p.z, 0xb8ff6a, 10, 1, 1.5); }
          this.showHint('h_grow');
          if (sim.s.totals.harvested === 0) this.showHint('h_seed');
          break;
        }
        case 'harvest': case 'pick': {
          const p = ev.type === 'harvest' ? PLOTS[ev.plot] : TREE_SLOTS[ev.tree];
          fx.spark(p.x, 0.6, p.z, 0xffe27a, 12, 1.4, 2);
          fx.puff(p.x, 0.2, p.z, 0x9ad04a, 6, { speed: 0.8, size: 0.08 });
          farmer.act('pick-up', 1.8);
          const s = this.screen(p.x, ev.type === 'pick' ? 2.6 : 0.8, p.z);
          for (let k = 0; k < Math.min(3, ev.n); k++) this.time.delayedCall(k * 110, () => this.flyItem(ev.item, s));
          this.sfx('harvest', { volume: 0.55, rate: 0.95 + Math.random() * 0.15 });
          if (ev.n === 0) pop(this, s.x, s.y - 30, t('barnFullPop'), '#ffb070', 26, true);
          this.showHint('h_market');
          break;
        }
        case 'ripe': {
          const p = PLOTS[ev.plot];
          fx.spark(p.x, 0.7, p.z, 0xb8ff6a, 8, 0.8, 1.6);
          fx.ring(p.x, 0.12, p.z, 0xb8ff6a, 1.1, 0.5);
          this.sfx('ripe', { volume: 0.15, rate: 1 + Math.random() * 0.2 });
          this.showHint('h_harvest');
          break;
        }
        case 'plantTree': {
          const p = TREE_SLOTS[ev.tree];
          fx.puff(p.x, 0.3, p.z, 0x8a6a40, 14, { speed: 1, size: 0.12, up: 1 });
          farmer.act('interact-right', 1.6);
          this.sfx('plant', { volume: 0.6, rate: 0.8 });
          break;
        }
        case 'collect': {
          const a = sim.s.animals.find((q) => q.id === ev.animal);
          const w = a && sim.walkers.get(a.id);
          if (!a || !w) break;
          const col = ev.item === 'milk' ? 0xffffff : ev.item === 'wool' ? 0xf6f0e2 : 0x6a4a2a;
          fx.puff(w.x, 0.8, w.z, col, 12, { speed: 1.1, size: 0.11, up: 1.2 });
          fx.spark(w.x, 1.2, w.z, 0xffe27a, 8, 1, 1.6);
          view.animalRig(a.id)?.hop();
          farmer.act('interact-right', 1.6);
          const s = this.screen(w.x, BEASTS[a.kind].h, w.z);
          for (let k = 0; k < Math.max(1, ev.n); k++) this.time.delayedCall(k * 120, () => this.flyItem(ev.item, s));
          this.sfx('collect', { volume: 0.55 });
          break;
        }
        case 'eggs': {
          const s = this.screen(COOP_DOOR.x, 1.4, COOP_DOOR.z);
          fx.spark(COOP_DOOR.x, 1.2, COOP_DOOR.z, 0xfff4d0, 14, 1.2, 2);
          farmer.act('pick-up', 1.8);
          for (let k = 0; k < Math.min(5, ev.n); k++) this.time.delayedCall(k * 90, () => this.flyItem('egg', s));
          this.sfx('collect', { volume: 0.5, rate: 1.2 });
          for (const a of sim.s.animals) if (a.kind === 'chicken' && Math.random() < 0.6) view.animalRig(a.id)?.hop();
          break;
        }
        case 'ready': {
          this.sfx('ripe', { volume: 0.18, rate: 0.8 });
          const a = sim.s.animals.find((q) => q.id === ev.animal);
          if (a && a.kind !== 'chicken') this.showHint('h_collect');
          break;
        }
        case 'feed': {
          const at = ev.pen < 0 ? COOP_TROUGH : PENS[ev.pen].trough;
          fx.puff(at.x, 0.7, at.z, 0xe6c35a, 14, { speed: 1, size: 0.09 });
          farmer.act('interact-right', 1.6);
          this.sfx('hay', { volume: 0.5, rate: 1.2 });
          for (const a of sim.s.animals) if (a.pen === ev.pen && Math.random() < 0.7) view.animalRig(a.id)?.hop();
          break;
        }
        case 'made': {
          const l = LOTS[ev.lot];
          fx.spark(l.x, this.view.buildingTop(ev.lot) - 1, l.z, 0xffe27a, 12, 1.4, 2);
          if (Math.hypot(sim.player.x - l.x, sim.player.z - l.z) < 26) this.sfx('ripe', { volume: 0.25, rate: 1.3 });
          this.showHint('h_made');
          break;
        }
        case 'collected': {
          const l = LOTS[ev.lot], b = sim.s.buildings[ev.lot];
          const s = this.screen(l.x, this.view.buildingTop(ev.lot) - 1, l.z);
          if (b) for (let k = 0; k < Math.min(4, ev.n); k++) this.time.delayedCall(k * 100, () => this.flyItem(BUILDINGS[b.kind].recipes[0].out, s));
          this.sfx('collect', { volume: 0.5 });
          break;
        }
        case 'open':
          if (this.autopilot) break;
          if (ev.what === 'market') { this.openPanel(marketPanel(this.host())); this.showHint('h_deliver'); }
          else if (ev.what === 'lot') {
            if (sim.s.buildings[ev.i]) this.openPanel(buildingPanel(this.host(), ev.i));
            else { this.panelLot = ev.i; this.openPanel(shopPanel(this.host(), 1)); }
          } else if (ev.what === 'decor') { this.panelSlot = ev.i; this.openPanel(shopPanel(this.host(), 2)); }
          else if (ev.what === 'pond') this.openPanel(shopPanel(this.host(), 2));
          else if (ev.what === 'land') this.openPanel(landPanel(this.host(), ev.i));
          break;
        case 'orderDone': {
          const at = this.orders.pos(ev.id) ?? { x: this.scale.width - 140, y: 240 };
          this.orders.remove(ev.id, true);
          const ms = this.screen(MARKET.x, 2.4, MARKET.z);
          const from = this.panel ? { x: this.scale.width / 2, y: this.scale.height / 2 } : ms;
          pop(this, from.x, from.y, '+' + ev.reward, 'gold', 38, false, PANEL_DEPTH + 30);
          this.flyCoins(from.x, from.y, Math.min(10, 3 + Math.round(ev.reward / 25)));
          void at;
          fx.ring(MARKET.x, 0.1, MARKET.z, 0xffe27a, 2.2, 0.6);
          fx.spark(MARKET.x, 2, MARKET.z, 0xffe27a, 20, 2, 2.4);
          this.sfx(ev.reward >= 80 ? 'coins' : 'coin', { volume: 0.6 });
          if (ev.cart) { banner(this, t('cartDone'), SCR.BANNER.gold, 200); this.sfx('fanfare', { volume: 0.4 }); }
          this.camKick.add(new THREE.Vector3(0, -0.15, -0.2));
          farmer.act('emote-yes', 1.4);
          this.showHint('h_shop');
          break;
        }
        case 'orderNew':
          this.sfx('order', { volume: 0.35 });
          if (ev.cart) { banner(this, t('cartCame'), SCR.BANNER.blue, 200); this.sfx('bell', { volume: 0.45 }); }
          break;
        case 'orderGone':
          this.orders.remove(ev.id, false);
          break;
        case 'sold':
          this.shownCoins = sim.coins;
          this.coinChip.setText(String(sim.coins));
          this.bumpChip(this.coinChip);
          break;
        case 'visitor':
          this.sfx('alert', { volume: 0.4 });
          this.showHint(ev.kind === 'fox' ? 'h_fox' : 'h_deer');
          break;
        case 'shoo': {
          const s = this.screen(ev.x, 1.2, ev.z);
          pop(this, s.x, s.y - 20, t('shooPop', { n: 4 }), 'gold', 28);
          fx.puff(ev.x, 0.3, ev.z, 0xc9a978, 12, { speed: 1.4, size: 0.12 });
          this.sfx('whoosh', { volume: 0.55 });
          if (ev.by === 'dog') this.view.dog.hop();
          else this.showHint('h_dog');
          break;
        }
        case 'eaten': {
          const s = this.plotScreen(ev.plot);
          pop(this, s.x, s.y - 30, t('eatenPop'), '#ff8a7a', 26, true);
          fx.puff(PLOTS[ev.plot].x, 0.3, PLOTS[ev.plot].z, 0x8a6a40, 10, { speed: 1, size: 0.1 });
          this.sfx('miss', { volume: 0.35, rate: 1.3 });
          break;
        }
        case 'dog': {
          const s = this.screen(sim.dog.x, 1.2, sim.dog.z);
          if (ev.go) { pop(this, s.x, s.y - 20, t('dogGo'), '#ffe27a', 28); this.sfx('whoosh', { volume: 0.4, rate: 1.2 }); }
          else { pop(this, s.x, s.y - 20, t('dogNo'), '#ffd0c0', 24, true); this.sfx('error', { volume: 0.3 }); }
          break;
        }
        case 'deny':
          if (this.denyT <= 0) {
            this.denyT = 0.4;
            this.sfx('error', { volume: 0.35 });
            this.prompt.deny();
            if (ev.act === 'barnFull') this.showHint('h_barn');
            if (ev.act === 'needFeed') this.showHint('h_needFeed');
          }
          break;
        case 'bought': this.onBought(ev); break;
        case 'levelUp': this.levelUp(ev.level); break;
        case 'goalReady':
          if (this.autopilot) break;
          if (!this.panel) { banner(this, t('goalReady'), SCR.BANNER.green, 200, 1600); this.sfx('bell', { volume: 0.45 }); }
          break;
        case 'goalClaim': break;
        case 'xp': break;
      }
    }
  }

  private onBought(ev: Extract<SimEvent, { type: 'bought' }>): void {
    const sim = this.sim, fx = this.view.fx;
    this.shownCoins = sim.coins;
    this.coinChip.setText(String(sim.coins));
    if (ev.what === 'parcel') {
      this.farm.clouds.reveal(ev.i);
      const p = PARCELS[ev.i];
      for (let k = 0; k < 6; k++) this.time.delayedCall(k * 140, () => fx.spark(p.c.x + (Math.random() - 0.5) * 14, 3, p.c.z + (Math.random() - 0.5) * 14, 0xfff4b0, 14, 2, 2.5));
      banner(this, t('landNew', { name: t('land_' + p.theme) }), SCR.BANNER.green, 200, 2200);
      this.sfx('fanfare', { volume: 0.55 });
      shake(this, 0.004, 300);
      if (this.mode === 'map') this.time.delayedCall(1900, () => { if (this.mode === 'map') this.toggleMap(true); });
    } else if (ev.what === 'building') {
      const l = LOTS[ev.i];
      fx.ring(l.x, 0.1, l.z, 0xffe27a, 4, 0.7);
      this.camKick.add(new THREE.Vector3(0, -0.25, 0));
      banner(this, t('builtNew', { name: t('b_' + ev.id) }), SCR.BANNER.green, 200);
      this.sfx('hay', { volume: 0.6, rate: 0.8 });
      this.showHint('h_building');
    } else if (ev.what === 'animal') {
      const a = sim.s.animals.find((q) => q.id === ev.i);
      if (a) this.time.delayedCall(200, () => { const w = sim.walkers.get(a.id); if (w) fx.spark(w.x, 1.2, w.z, 0xfff4b0, 16, 1.6, 2); });
      this.showHint(ev.id === 'chicken' ? 'h_hens' : 'h_animal');
    } else if (ev.what === 'decor') {
      const d = DECOR_SLOTS[ev.i];
      fx.spark(d.x, 1, d.z, 0xffb0e0, 18, 1.6, 2.2);
      this.showHint('h_charm');
    } else if (ev.what === 'duck') {
      // a splash where the new duck lands on the pond
      fx.ring(POND.x, 0.06, POND.z, 0xe6f6ff, 2.2, 0.9);
      fx.spark(POND.x, 0.15, POND.z, 0xdff4ff, 22, 1.8, 2.6);
      this.sfx('splash', { volume: 0.5 });
      this.showHint('h_charm');
    } else if (ev.what === 'buildingUp') {
      const l = LOTS[ev.i];
      fx.spark(l.x, this.view.buildingTop(ev.i) - 1, l.z, 0x9dff7a, 20, 2, 2.4);
    }
  }

  private levelUp(level: number): void {
    const { width } = this.scale;
    banner(this, t('levelUp', { n: level }), SCR.BANNER.gold, 190, 2200);
    this.sfx('fanfare', { volume: 0.55 });
    this.view.farmer.act('emote-yes', 1.2);
    burst(this, width / 2, 190, [0xffcf3f, 0x9dff7a, 0xffffff, 0x7ad8ff], 30, 360);
    const list = unlocksAt(level);
    if (!list.length) return;
    // a card of what the new level brings, under the banner
    const pic = (u: { kind: string; id: string }) => u.kind === 'animal' ? animalThumb(u.id as never) : u.kind === 'building' ? buildingThumb(u.id as never) : u.kind === 'decor' ? decorThumb(u.id as never) : itemThumb(u.id as ItemId);
    const name = (u: { kind: string; id: string }) => t((u.kind === 'animal' ? 'a_' : u.kind === 'building' ? 'b_' : u.kind === 'decor' ? 'd_' : 'i_') + u.id);
    const shown = list.slice(0, 4), w = 150 * shown.length + 40, h = 160;
    const box = this.add.container(width / 2, 330).setDepth(UI_DEPTH + 12);
    box.add(glass(this.add.graphics(), -w / 2, -h / 2, w, h, 20));
    box.add(txt(this, 0, -h / 2 + 22, t('unlocked'), { size: 22, color: '#ffe27a' }));
    shown.forEach((u, i) => {
      const x = -w / 2 + 20 + 75 + i * 150;
      box.add(this.add.image(x, -4, pic(u)).setDisplaySize(84, 84));
      box.add(txt(this, x, 52, name(u), { size: 18, color: '#ffffff' }).setWordWrapWidth(140));
    });
    box.setScale(0.5).setAlpha(0);
    this.tweens.add({ targets: box, scale: 1, alpha: 1, delay: 500, duration: 320, ease: 'Back.easeOut' });
    this.tweens.add({ targets: box, alpha: 0, delay: 4600, duration: 400, onComplete: () => box.destroy() });
    void LAND_THUMB;
  }

  /** Coins fly from (x, y) to the coin chip, which counts up as they land. */
  private flyCoins(x: number, y: number, n: number): void {
    const to = { x: this.coinChip.left + 24, y: HUD_ROW_Y };
    this.flying++;
    for (let i = 0; i < n; i++) {
      const coin = this.add.image(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 30, ICON.coin).setDisplaySize(30, 30).setDepth(PANEL_DEPTH + 40);
      this.tweens.add({
        targets: coin, x: to.x, y: to.y, duration: 520 + i * 60, delay: i * 50, ease: 'Cubic.easeIn',
        onComplete: () => {
          coin.destroy();
          if (i === n - 1) {
            this.flying = Math.max(0, this.flying - 1);
            this.shownCoins = this.sim.coins;
            this.coinChip.setText(String(this.sim.coins));
            this.bumpChip(this.coinChip);
          }
        },
      });
    }
  }

  /** A harvested or collected item flies into the barn chip. */
  private flyItem(item: ItemId, from: { x: number; y: number }): void {
    const chip = this.hud.rightChip;
    const img = this.add.image(from.x, from.y, itemThumb(item)).setDisplaySize(56, 56).setDepth(UI_DEPTH + 5);
    const sc = img.scale;
    this.tweens.add({ targets: img, scale: sc * 1.3, duration: 140, yoyo: true });
    this.tweens.add({
      targets: img, x: chip.left + 24, y: HUD_ROW_Y, scale: sc * 0.5, duration: 560, delay: 120, ease: 'Cubic.easeIn',
      onComplete: () => { img.destroy(); this.bumpChip(chip); },
    });
  }

  // ------------------------------------------------------------------ test hooks

  /**
   * Seeds a farm at a stage of its growth (screenshots, the store art, the finale):
   * 'early' a few minutes in, 'mid' about level 9 with four parcels and the first chains,
   * 'late' about level 15 with most of the land, every building and a full yard.
   */
  testFarm(stage: 'early' | 'mid' | 'late' = 'mid'): void {
    const sim = this.sim, s = sim.s;
    this.staged = true;
    const lv = stage === 'early' ? 2 : stage === 'mid' ? 9 : 15;
    s.level = lv;
    s.xp = Math.round(xpNeed(lv) * 0.45);
    s.coins = stage === 'early' ? 120 : stage === 'mid' ? 900 : 3200;
    s.earned = stage === 'early' ? 260 : stage === 'mid' ? 5200 : 26000;
    const bot = new Bot(sim);
    const parcels = stage === 'early' ? 0 : stage === 'mid' ? 4 : 9;
    for (let k = 0; k < parcels; k++) { const i = PARCELS.findIndex((_, j) => sim.parcelWhy(j) !== 'owned' && sim.parcelWhy(j) !== 'far'); if (i >= 0) { s.coins += sim.parcelPrice(); sim.buyParcel(i); } }
    for (let k = 0; k < (stage === 'early' ? 2 : 40); k++) { s.coins += 2000; bot.manage(); }
    if (stage !== 'early') {
      s.up.plots = 3; s.plotsOpen = 12; s.up.barn = stage === 'mid' ? 3 : 6;
      // the fields in every stage of growth, the troughs fed, goods in the barn and in the queues
      s.plots.forEach((p, i) => { if (!sim.plotOpen(i)) return; const crops = sim.seeds(); p.crop = crops[i % crops.length]; p.grow = ((i * 37) % 100) / 100 + (i % 3 === 0 ? 1 : 0); p.grow = Math.min(1, p.grow); });
      s.penFood = s.penFood.map(() => 10); s.coopFood = 10;
      for (const it of ['wheat', 'corn', 'egg', 'milk', 'flour', 'wool', 'carrot', 'pumpkin'] as ItemId[]) sim.store(it, 4);
      s.buildings.forEach((b, i) => { if (b) { bot.work(i); if (b.queue[0]) b.queue[0].t *= 0.4; } });
      s.trees.forEach((tr, i) => { if (sim.owns(TREE_SLOTS[i].parcel) && sim.treeKinds().length) { tr.kind = sim.treeKinds()[i % sim.treeKinds().length]; tr.grow = 1; tr.fruit = i % 2 ? 1 : 0.6; } });
      s.animals.forEach((a, i) => { if (i % 3 === 0) { a.ready = true; a.prod = 1; } });
    }
    s.coins = stage === 'early' ? 120 : stage === 'mid' ? 1400 : 4800;
    while (s.orders.length < 4) sim.newOrder(stage !== 'early' && s.orders.length === 0);
    for (let k = 0; k < 120; k++) sim.update(1 / 30);
    sim.events.length = 0;
    this.farm.clouds.set(s.owned);
    this.view.settle(sim);
    this.setScore(sim.value);
    this.updateHud(0.016);
    this.settle();
  }

  /** Lets the autopilot play (or stop). */
  auto(on = true, reaction = 0.3): void { this.autopilot = on ? new Bot(this.sim, reaction) : null; }

  /** Runs the farm forward with the autopilot (headless screenshots of a busy farm). */
  fastForward(seconds: number): void {
    this.autopilot ??= new Bot(this.sim, 0.3);
    const step = 1 / 30;
    for (let s = 0; s < seconds; s += step) {
      this.sim.update(step, this.autopilot.update(step));
      this.handleEvents(this.sim.events.filter((e) => e.type !== 'open'));
      this.sim.events.length = 0;
      this.view.update(step, this.sim, null);
    }
  }

  /** Ends camera moves at once (screenshots). */
  settle(): void { this.placeCamera(0, true); this.camKick.set(0, 0, 0); this.farm.clouds.update(0); }

  /** Draw calls of the last rendered frame. */
  drawCalls(): number { return this.world.renderer.info.render.calls; }

  /** Puts the farmer somewhere (screenshots). */
  goTo(x: number, z: number): void { this.sim.player.x = x; this.sim.player.z = z; this.sim.dog.x = x - 1.2; this.sim.dog.z = z + 1.2; this.settle(); }

  /** Opens a panel by name (screenshots): 'shop', 'market', 'building', 'land', 'summary'. */
  openTest(what: string, arg = 0): void {
    if (what === 'shop') this.openShop(arg);
    else if (what === 'market') this.openPanel(marketPanel(this.host(), arg));
    else if (what === 'building') { const i = this.sim.s.buildings.findIndex(Boolean); if (i >= 0) this.openPanel(buildingPanel(this.host(), i)); }
    else if (what === 'land') this.openPanel(landPanel(this.host(), arg));
    else if (what === 'summary') this.askEndDay();
    else if (what === 'map') this.toggleMap(true);
    else if (what === 'paths') this.editPaths(true);
    else if (what === 'seeds') this.openSeeds();
    else if (what === 'tasks') this.openTasks(arg);
  }

  closePanel(): void { this.panel?.close(); }
}

