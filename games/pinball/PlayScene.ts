import Phaser from 'phaser';
import { ArcadeScene, burst, shake, flash, popup, t, txt, rng, loc, getLang, COLORS, hudChip, TouchFace, getBest, showKeyHelp, isLandscape } from '@core';
import {
  World, Hit, Seg, Pt, W, TH, LANE_X, PLUNGER_Y, DRAIN_Y, LANES, LANE_Y, PIVOT_Y,
  ORBIT_L, ORBIT_R, ORBIT_BOT, step,
} from './table';
import { TABLES, TableDef, HoleDef, Mission, buildTable, bankTargets, targetOf, tuning } from './tables';
import { makeTextures, paintCard, paintCabinet, css } from './art';
import { buildTableView, drawSlingsAndGuard, drawPlunger, hexColor, type BumperView, type InsertView } from './view';
import { HOLD, pullBall, holeToCatch, holdBall, releaseBall, rampToRide, pathLengths, rideAdvance, rideExit, type Ride } from './motion';

const BALLS = 3;
const MAX_MULT = 5;
const TILT_AT = 2.4;          // three quick nudges (the meter drains slowly)
const BTN_Y = 1232, BTN_H = 84, BTN_W = 164, BTN_R = 46;
const NUDGE_X = 92, LAUNCH_X = 628;
const DMD_X = 298, DMD_Y = 58;
const BAR_TOP = 1180;
const SCROLL_MIN = -110, SCROLL_MAX = TH - BAR_TOP;
const STORE_KEY = 'ayvago.pinball.tables';
/**
 * Landscape: the part of the table a portrait screen shows between the dot-matrix display and the
 * control bar (camY + VIEW_TOP to camY + BAR_TOP), framed full height in the middle of the screen,
 * so the player sees exactly as much of the table, and the same part of it, as on a phone.
 */
const VIEW_TOP = 110, VIEW_H = BAR_TOP - VIEW_TOP;
const VALUE: Record<HoleDef['kind'], number> = { saucer: 1500, cannon: 1000, vortex: 2500, wormhole: 3000 };

type Zone = 'L' | 'R' | 'P' | 'N' | null;

const darken = (c: number, k: number): number =>
  (Math.round(((c >> 16) & 255) * k) << 16) | (Math.round(((c >> 8) & 255) * k) << 8) | Math.round((c & 255) * k);
const short = (n: number): string => (n >= 1000 ? `${Math.floor(n / 100) / 10}K`.replace('.0K', 'K') : `${n}`);
const fmt = (n: number): string => n.toLocaleString(getLang() === 'tr' ? 'tr-TR' : 'en-US');

/** Tables opened on this browser by clearing them in a game. */
function storedUnlocked(): number {
  try { return Phaser.Math.Clamp(Number(localStorage.getItem(STORE_KEY)) || 1, 1, TABLES.length); } catch { return 1; }
}
/** Tables the best score opens: table k + 1 once the best reaches the first k tables' targets
 *  together (every point counts towards the table it is scored on). The best follows the player
 *  from ayvago.com (GHA_START `best`), so the tables are open on every device they play on. */
function bestUnlocked(best: number): number {
  let n = 1, sum = 0;
  for (let k = 0; k < TABLES.length - 1; k++) {
    sum += targetOf(TABLES[k], 1);
    if (best >= sum) n = k + 2; else break;
  }
  return n;
}
function loadUnlocked(): number {
  return Math.max(storedUnlocked(), bestUnlocked(getBest('pinball')));
}
function saveUnlocked(n: number): void {
  try { if (n > storedUnlocked()) localStorage.setItem(STORE_KEY, String(n)); } catch { /* storage may be blocked */ }
}

interface Row { label: Phaser.GameObjects.Text; value: Phaser.GameObjects.Text; y: number }
interface BallCount { ramps: number; orbits: number; holes: number; bumpers: number; spins: number }

export class PlayScene extends ArcadeScene {
  private world!: World;
  private def: TableDef = TABLES[0];
  private tableIdx = 0;
  private round = 1;
  private stage = 0;
  private target = 0;
  private tableScore = 0;
  private table!: Phaser.GameObjects.Container;
  private ballImg!: Phaser.GameObjects.Image;
  private ballGlow!: Phaser.GameObjects.Image;
  private riderImg!: Phaser.GameObjects.Image;
  private riderGlow!: Phaser.GameObjects.Image;
  private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private flipImgs: Phaser.GameObjects.Image[] = [];
  private bumpers: BumperView[] = [];
  private targetImgs: Phaser.GameObjects.Image[] = [];
  private targetGlows: Phaser.GameObjects.Image[] = [];
  private lamps: Phaser.GameObjects.Image[] = [];
  private lampGlows: Phaser.GameObjects.Image[] = [];
  private laneTexts: Phaser.GameObjects.Text[] = [];
  private inserts: InsertView[] = [];
  private arrows: Phaser.GameObjects.Image[] = [];
  private spinnerImgs: Phaser.GameObjects.Image[] = [];
  private holeGlows: Phaser.GameObjects.Image[] = [];
  private holeSpins: (Phaser.GameObjects.Image | null)[] = [];
  private fxGfx!: Phaser.GameObjects.Graphics;
  private plungerGfx!: Phaser.GameObjects.Graphics;
  private saveText!: Phaser.GameObjects.Text;
  private saveGlow!: Phaser.GameObjects.Image;
  private launchHint!: Phaser.GameObjects.Text;
  private barGfx!: Phaser.GameObjects.Graphics;
  private rows: Row[] = [];
  private btnFaces: TouchFace[] = [];
  private btnGfx!: Phaser.GameObjects.Graphics;
  private dmdScore!: Phaser.GameObjects.Text;
  private dmdInfo!: Phaser.GameObjects.Text;
  private dmdMsg!: Phaser.GameObjects.Text;
  private picker: Phaser.GameObjects.Container | null = null;
  private pickIdx = 0;
  private pickCards: Phaser.GameObjects.Image[] = [];
  private keys: Record<string, Phaser.Input.Keyboard.Key> = {};

  private balls = BALLS;
  private ballNo = 1;
  private extra = 0;
  private mult = 1;
  private missions: [Mission, number][] = [];
  private prog: Partial<Record<Mission, number>> = {};
  private jackpots = 0;
  private clearing = false;
  private lit = [false, false, false, false];
  private inLane = -1;
  private charge = 0;
  private charging = false;
  private plungerLock = false;
  private ballSave = 0;
  private saveArmed = false;
  private nudgeCd = 0;
  private tiltWarn = 0;
  private tilted = false;
  private stall = 0;
  private waiting = 0;
  private inPlay = false;
  private slingFlash = [0, 0];
  private bankOf: number[] = [];
  private bankTimers: number[] = [];
  private prevHeld = [false, false];
  private hitCd: Record<string, number> = {};
  private pulse = [0, 0];
  private guard: Seg | null = null;
  private guardT = 0;
  private hold: { i: number; t: number } | null = null;
  private holeCd: number[] = [];
  private combo = 0;
  private lastHit = -9;
  private ride: Ride | null = null;
  private rampPaths: Pt[][] = [];
  private rampLens: number[][] = [];
  private lastRamp = -99;
  private rampCombo = 0;
  private orbitFrom: { side: 'L' | 'R'; t: number } | null = null;
  private prevY = 0;
  private spinPending: number[] = [];
  private spinPhase: number[] = [];
  private bc: BallCount = { ramps: 0, orbits: 0, holes: 0, bumpers: 0, spins: 0 };
  private msgQ: string[] = [];
  private msgT = 0;
  private camY = SCROLL_MAX;
  /** Landscape: the table camera's screen rectangle (portrait: null, the table is the screen). */
  private view: { x: number; w: number; zoom: number } | null = null;
  /** Landscape: where the readout chip's rows move to (portrait: 0, 0). */
  private barDx = 0;
  private barDy = 0;
  /** The NUDGE and LAUNCH buttons' centres on the screen. */
  private btnPos: Array<[number, number]> = [[NUDGE_X, BTN_Y], [LAUNCH_X, BTN_Y]];

  createGame(): void {
    makeTextures(this);
    this.keys = {}; this.rows = []; this.btnFaces = []; this.picker = null; this.pickCards = [];
    this.balls = BALLS; this.ballNo = 1; this.extra = 0; this.mult = 1; this.round = 1; this.stage = 0; this.tableScore = 0;
    this.clearing = false; this.charge = 0; this.charging = false; this.plungerLock = false;
    this.nudgeCd = 0; this.tiltWarn = 0; this.tilted = false; this.waiting = 0; this.inPlay = false;
    this.prevHeld = [false, false]; this.pulse = [0, 0]; this.combo = 0; this.lastHit = -9; this.lastRamp = -99; this.rampCombo = 0;
    this.msgQ = []; this.msgT = 0; this.camY = SCROLL_MAX;
    this.useHud = false;   // the score lives on the dot-matrix display

    // two thumbs plus the launch button; the pointers live on the game, so add them only once
    const pointers = this.input.manager.pointersTotal;
    if (pointers < 6) this.input.addPointer(6 - pointers);
    this.frameTable();
    this.applyCamera();
    this.table = this.add.container(0, 0);
    this.buildOverlay();
    this.bindInput();
    const unlocked = loadUnlocked();
    if (unlocked > 1) {
      this.loadTable(unlocked - 1);
      this.showPicker(unlocked);
    } else {
      this.startTable(0, true);
      this.showKeys();
    }
  }

  /** The keyboard controls along the bottom, above the control bar, the first time play starts (desktop). */
  private showKeys(): void {
    // landscape: in the left panel, above the NUDGE button
    const v = this.view;
    showKeyHelp(this, v ? { x: v.x / 2, maxW: v.x - 40, bottom: this.scale.height - this.btnPos[0][1] + BTN_R + 24 } : { bottom: 1280 - BAR_TOP + 24 });
  }

  /**
   * Adaptive: portrait shows the table as before (the main camera is the screen). Landscape: the
   * main camera becomes the table's own viewport in the middle of the screen, zoomed so the
   * portrait window (VIEW_H of table) fills the height, and a second, unzoomed camera draws every
   * screen-fixed object (scroll factor 0: the display, the readouts, the buttons, the picker) on
   * top; the cabinet is painted round the table on that camera.
   */
  private frameTable(): void {
    const { width, height } = this.scale;
    this.view = null; this.barDx = 0; this.barDy = 0;
    this.btnPos = [[NUDGE_X, BTN_Y], [LAUNCH_X, BTN_Y]];
    if (!isLandscape() || width <= height) return;
    const w = Math.round((W * height) / VIEW_H), x = Math.round((width - w) / 2);
    this.view = { x, w, zoom: w / W };
    this.cameras.main.setViewport(x, 0, w, height).setZoom(w / W);
    const ui = this.cameras.add(0, 0, width, height).setName('screen');
    const main = this.cameras.main, routed = new WeakSet<object>();
    const route = (): void => {
      for (const o of this.children.list) {
        if (routed.has(o)) continue;
        routed.add(o);
        if (((o as unknown as { scrollFactorX?: number }).scrollFactorX ?? 1) === 0) main.ignore(o); else ui.ignore(o);
      }
    };
    this.events.on(Phaser.Scenes.Events.PRE_RENDER, route);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.events.off(Phaser.Scenes.Events.PRE_RENDER, route));
    if (!this.textures.exists('pb-cabinet')) {
      const tex = this.textures.createCanvas('pb-cabinet', width, height);
      if (tex) { paintCabinet(tex.getContext(), width, height, { x, y: 0, w, h: height }); tex.refresh(); }
    }
    this.add.image(0, 0, 'pb-cabinet').setOrigin(0).setScrollFactor(0).setDepth(-1000);
    // the readout chip at the top of the right panel, the buttons at the foot of the side panels
    const rx = width - x / 2;
    this.barDx = rx - 360; this.barDy = 210 - (BAR_TOP + 54);
    this.btnPos = [[x / 2, height - 110], [rx, height - 110]];
  }

  /** The camera follows camY: portrait scrolls to it; landscape centres the portrait window. */
  private applyCamera(): void {
    const y = Math.round(this.camY);
    if (this.view) this.cameras.main.centerOn(W / 2, y + VIEW_TOP + VIEW_H / 2);
    else this.cameras.main.setScroll(0, y);
  }

  /** The core's flash; landscape: over the table only (the core's would cover the screen's corner). */
  private flashTable(color: number, duration: number, alpha: number): void {
    const v = this.view;
    if (!v) { flash(this, color, duration, alpha); return; }
    const r = this.add.rectangle(v.x, 0, v.w, this.scale.height, color, alpha).setOrigin(0).setScrollFactor(0).setDepth(9000);
    this.tweens.add({ targets: r, alpha: 0, duration: Math.max(duration, 80), onComplete: () => r.destroy() });
  }

  /** The core's popup on the table; landscape: kept at its portrait screen size against the zoom. */
  private popTable(x: number, y: number, s: string, color: string, size: number): void {
    const mark = this.children.list.length;
    popup(this, x, y, s, color, size);
    if (!this.view) return;
    const k = 1 / this.view.zoom;
    for (const o of this.children.list.slice(mark)) (o as Phaser.GameObjects.Text).setScale?.(k);
  }

  // ================================================================ tables

  /** Builds table i (its physics, art and parts) without serving a ball. */
  private loadTable(i: number): void {
    this.tableIdx = i;
    this.def = TABLES[i];
    const tu = tuning(this.stage);
    const bt = buildTable(this.def, tu.gravity, tu.kick);
    this.world = bt.world;
    this.world.ball.x = LANE_X; this.world.ball.y = PLUNGER_Y;
    this.bankOf = bt.bankOf;
    this.bankTimers = this.def.banks.map(() => 0);
    this.guard = bt.guard; this.guardT = 0;
    this.rampPaths = bt.rampPaths;
    this.rampLens = pathLengths(bt.rampPaths);
    this.holeCd = this.def.holes.map(() => 0);
    this.spinPending = this.def.spinners.map(() => 0);
    this.spinPhase = this.def.spinners.map(() => 0);
    this.hold = null; this.ride = null; this.orbitFrom = null;
    this.target = targetOf(this.def, this.round);
    this.tableScore = 0;
    this.jackpots = 0;
    this.missions = this.def.missions;
    this.prog = {};
    this.lit = [false, false, false, false]; this.inLane = -1;
    this.slingFlash = [0, 0]; this.hitCd = {};
    this.buildView();
    this.layoutRows();
    this.updateRows();
  }

  /** Starts play on table i: builds it, shows its name and serves a ball. */
  private startTable(i: number, first: boolean): void {
    this.loadTable(i);
    this.updateDmd();
    this.serveBall(first);
    this.dmd(`${t('tableN', { n: i + 1 })}\n${loc(this.def.title)}`);
    if (this.round > 1) this.dmd(t('round', { n: this.round }));
    this.dmd(`${t('target')}\n${fmt(this.target)}`);
  }

  private buildView(): void {
    // the table and its parts (view.ts, shared with the menu's attract mode)
    const v = buildTableView(this, this.table, this.def, this.world, this.rampPaths, getLang() === 'tr' ? 'tr' : 'en');
    ({
      flipImgs: this.flipImgs, bumpers: this.bumpers, targetImgs: this.targetImgs, targetGlows: this.targetGlows, lamps: this.lamps,
      lampGlows: this.lampGlows, laneTexts: this.laneTexts, inserts: this.inserts, arrows: this.arrows, spinnerImgs: this.spinnerImgs,
      holeGlows: this.holeGlows, holeSpins: this.holeSpins, fxGfx: this.fxGfx, plungerGfx: this.plungerGfx, trail: this.trail,
      ballGlow: this.ballGlow, ballImg: this.ballImg, riderGlow: this.riderGlow, riderImg: this.riderImg, saveGlow: this.saveGlow,
      saveText: this.saveText, launchHint: this.launchHint,
    } = v);
    this.refreshLanes();
  }

  /** Fixed to the screen: the dot-matrix display at the top, the control bar at the bottom. */
  private buildOverlay(): void {
    const fix = <T extends Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T, d: number): T => { o.setScrollFactor(0); o.setDepth(d); return o; };
    // landscape: the display at the top of the left panel, scaled to its width (the text a little
    // less, so it stays readable)
    const v = this.view;
    const ds = v ? Math.min(1, (v.x - 28) / 588) : 1, ts = v ? Math.min(1, ds * 1.2) : 1;
    const dx = v ? v.x / 2 : DMD_X, dy = v ? 24 + (112 * ds) / 2 : DMD_Y;
    const at = (y: number): number => dy + (y - DMD_Y) * ds;
    fix(this.add.image(dx, dy, 'pb-dmd').setScale(ds), 50);
    const dmdText = (y: number, size: number) => {
      const tx = txt(this, dx, at(y), '', { title: true, size, color: '#ffb54d', strokeThickness: 0, shadow: false, align: 'center' });
      tx.setShadow(0, 0, '#ff6a00', 12, false, true);
      return fix(tx, 51).setScale(ts);
    };
    this.dmdScore = dmdText(DMD_Y - 13, 34);
    this.dmdInfo = dmdText(DMD_Y + 27, 15);
    this.dmdMsg = dmdText(DMD_Y, 22).setLineSpacing(12).setVisible(false);
    fix(this.add.image(dx, at(DMD_Y - 1), 'pb-dmdgrid').setScale(ds), 52);

    // landscape: no bar; the readouts sit at the top of the right panel (barDx, barDy)
    if (!v) fix(this.add.image(360, BAR_TOP + 56, 'pb-bar'), 50);
    // the target and mission readouts between the buttons sit in a HUD chip
    hudChip(this, 360 + this.barDx, BAR_TOP + 54 + this.barDy, { align: 'center', height: 88, minWidth: 344, depth: 50.5 });
    this.barGfx = fix(this.add.graphics(), 51);
    for (let i = 0; i < 4; i++) {
      const label = fix(txt(this, 202 + this.barDx, 0, '', { title: true, size: 12, color: '#ffffff', strokeThickness: 3 }).setOrigin(0, 0.5), 52);
      const value = fix(txt(this, 518 + this.barDx, 0, '', { title: true, size: 12, color: '#ffffff', strokeThickness: 3 }).setOrigin(1, 0.5), 52);
      this.rows.push({ label, value, y: 0 });
    }
    // the house touch faces (icons, not words); their touch areas stay the wider BTN_W x BTN_H zones
    // (landscape: at the foot of the side panels)
    (['nudge', 'launch'] as const).forEach((icon, i) => {
      this.btnFaces.push(new TouchFace(this, this.btnPos[i][0], this.btnPos[i][1], { icon, radius: BTN_R, depth: 51 }));
    });
    this.btnGfx = fix(this.add.graphics(), 52);
  }

  private bindInput(): void {
    const kb = this.input.keyboard;
    if (kb) {
      for (const k of ['LEFT', 'RIGHT', 'Z', 'FORWARD_SLASH', 'A', 'D', 'SPACE', 'DOWN', 'S', 'UP', 'X', 'N']) {
        this.keys[k] = kb.addKey(k, true);
      }
      for (const k of ['LEFT', 'Z', 'A']) kb.on(`keydown-${k}`, () => { this.pulse[0] = 0.1; });
      for (const k of ['RIGHT', 'FORWARD_SLASH', 'D']) kb.on(`keydown-${k}`, () => { this.pulse[1] = 0.1; });
      kb.on('keydown-UP', () => (this.picker ? this.movePick(-1) : this.nudge()));
      kb.on('keydown-DOWN', () => { if (this.picker) this.movePick(1); });
      kb.on('keydown-X', () => this.nudge());
      kb.on('keydown-N', () => this.nudge());
      kb.on('keydown-ENTER', () => { if (this.picker) this.choosePick(this.pickIdx); });
      kb.on('keydown-SPACE', () => { if (this.picker) this.choosePick(this.pickIdx); });
    }
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.picker) return;
      const z = this.zoneAt(p.x, p.y);
      if (z === 'N') this.nudge();
      else if (z === 'L') this.pulse[0] = 0.1;
      else if (z === 'R') this.pulse[1] = 0.1;
    });
  }

  // ================================================================ table picker

  /**
   * The table picker over the screen. Portrait: one column of cards. Landscape: the same cards in
   * two columns (the fifth centred under them), the whole sheet at 0.8 over the full screen.
   */
  private showPicker(unlocked: number): void {
    const v = this.view, { width, height } = this.scale;
    const k = v ? 0.8 : 1;
    const box = this.add.container(v ? width / 2 - (W / 2) * k : 0, v ? 40 - 80 * k : 0).setScrollFactor(0).setDepth(70).setScale(k);
    box.add(v
      ? this.add.rectangle(-box.x / k, -box.y / k, width / k, height / k, 0x04030c, 0.88).setOrigin(0).setInteractive()
      : this.add.rectangle(0, 0, W, 1280, 0x04030c, 0.88).setOrigin(0).setInteractive());
    box.add(txt(this, W / 2, v ? 115 : 150, t('pickTable'), { title: true, size: 34, color: '#ffd23f' }));
    this.pickCards = [];
    TABLES.forEach((def, i) => {
      // the card's centre (landscape: two columns, the odd one out centred)
      const two = v && !(i === TABLES.length - 1 && i % 2 === 0);
      const x = v ? (two ? W / 2 + (i % 2 ? 330 : -330) : W / 2) : W / 2;
      const y = v ? 255 + Math.floor(i / 2) * 160 : 290 + i * 168, open = i < unlocked;
      const card = this.add.image(x, y, paintCard(this, def, i));
      const name = txt(this, x - 164, y - 22, loc(def.title), { title: true, size: 22, color: def.theme.accent }).setOrigin(0, 0.5);
      const info = txt(this, x - 164, y + 26, open ? `${t('target')} ${fmt(targetOf(def, 1))}` : t('locked'), { size: 22, color: open ? '#ffffff' : '#9a98a8' }).setOrigin(0, 0.5);
      const num = txt(this, x + 270, y, `${i + 1}`, { title: true, size: 40, color: open ? '#ffffff' : '#55536a' });
      box.add([card, name, info, num]);
      if (!open) box.add(this.add.rectangle(x, y, 584, 134, 0x000000, 0.55));
      else card.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.choosePick(i));
      this.pickCards.push(card);
    });
    box.add(txt(this, W / 2, v ? 745 : 1150, t('pickHint'), { size: 22, color: '#b9b6cc' }));
    // fixed to the screen, children included, so taps land on the cards whatever the camera's scroll
    box.each((o: Phaser.GameObjects.GameObject) => (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor(0));
    this.picker = box;
    this.pickIdx = unlocked - 1;
    this.movePick(0);
  }

  private movePick(d: number): void {
    const n = loadUnlocked();
    this.pickIdx = Phaser.Math.Clamp(this.pickIdx + d, 0, n - 1);
    this.pickCards.forEach((c, i) => c.setScale(i === this.pickIdx ? 1.04 : 0.96).setAlpha(i === this.pickIdx ? 1 : 0.8));
    if (d) this.sfx('lane', { volume: 0.35 });
  }

  private choosePick(i: number): void {
    if (!this.picker || i >= loadUnlocked()) return;
    this.picker.destroy();
    this.picker = null;
    this.plungerLock = true;
    this.sfx('newball', { volume: 0.6 });
    this.stage = i;
    this.startTable(i, true);
    this.showKeys();
  }

  // ================================================================ display

  private dmd(s: string): void {
    this.msgQ.push(s);
  }

  private updateDmd(): void {
    this.dmdScore.setText(fmt(this.score));
    this.dmdInfo.setText(`${t('ball')} ${this.ballNo}/${BALLS + this.extra}   ${t('tableN', { n: this.tableIdx + 1 })}   x${this.mult}`);
  }

  private tickDmd(dt: number): void {
    if (this.msgT > 0) {
      this.msgT -= dt;
      this.dmdMsg.setAlpha(this.msgT > 1.15 ? (Math.floor(this.msgT * 12) % 2 ? 1 : 0.25) : 1);
      if (this.msgT > 0) return;
    }
    const next = this.msgQ.shift();
    const on = next !== undefined;
    this.dmdMsg.setVisible(on);
    this.dmdScore.setVisible(!on);
    this.dmdInfo.setVisible(!on);
    if (on) {
      this.dmdMsg.setText(next).setFontSize(Math.max(...next.split('\n').map((l) => l.length)) > 20 ? 18 : 22);
      this.msgT = this.msgQ.length ? 1.2 : 1.5;
    }
  }

  // ================================================================ target, missions, jackpot

  private label(m: Mission): string {
    const own = this.def.labels?.[m];
    return own ? loc(own) : t(`m_${m}`);
  }

  private need(i: number): number {
    return Math.ceil(this.missions[i][1] * (1 + this.jackpots * 0.5));
  }

  private missionFrac(i: number): number {
    return Math.min(1, (this.prog[this.missions[i][0]] ?? 0) / this.need(i));
  }

  private missionOpen(m: Mission): boolean {
    const i = this.missions.findIndex(([g]) => g === m);
    return i >= 0 && this.missionFrac(i) < 1;
  }

  private layoutRows(): void {
    const n = this.missions.length + 1;
    const gap = Math.min(28, 84 / n), y0 = 1232 + this.barDy - ((n - 1) * gap) / 2;
    this.rows.forEach((r, i) => {
      const on = i < n;
      r.label.setVisible(on); r.value.setVisible(on);
      if (!on) return;
      r.y = y0 + i * gap;
      r.label.setY(r.y).setText(i === 0 ? t('target') : this.label(this.missions[i - 1][0]));
      r.value.setY(r.y);
    });
  }

  private updateRows(): void {
    const th = this.def.theme, g = this.barGfx;
    g.clear();
    const bar = (r: Row, f: number, color: number, done: boolean) => {
      g.fillStyle(0xffffff, 0.07).fillRoundedRect(196 + this.barDx, r.y - 10, 328, 20, 6);
      if (f > 0) g.fillStyle(color, done ? 0.6 : 0.34).fillRoundedRect(196 + this.barDx, r.y - 10, Math.max(12, 328 * f), 20, 6);
    };
    const tf = Math.min(1, this.tableScore / this.target);
    bar(this.rows[0], tf, hexColor(th.accent), tf >= 1);
    this.rows[0].value.setText(`${short(Math.min(this.tableScore, this.target))}/${short(this.target)}`).setColor(th.accent);
    this.rows[0].label.setColor(th.accent);
    this.missions.forEach(([m], i) => {
      const r = this.rows[i + 1], f = this.missionFrac(i), done = f >= 1, need = this.need(i);
      bar(r, f, th.lamp, done);
      r.value.setText(done ? t('done') : `${Math.min(need, this.prog[m] ?? 0)}/${need}`).setColor(done ? th.accent : '#ffffff');
      r.label.setColor(done ? th.accent : '#ffffff');
    });
  }

  /** Every point scored goes through here: it counts towards this table's target. */
  private gain(n: number): void {
    if (this.isOver || n <= 0) return;
    this.addScore(n);
    this.tableScore += n;
    this.updateRows();
    if (!this.clearing && this.tableScore >= this.target) this.tableClear();
  }

  private bump(m: Mission, n = 1): void {
    if (this.clearing || this.isOver) return;
    const i = this.missions.findIndex(([g]) => g === m);
    if (i < 0) return;
    const before = this.missionFrac(i);
    this.prog[m] = (this.prog[m] ?? 0) + n;
    if (before < 1 && this.missionFrac(i) >= 1) {
      this.sfx('saved', { volume: 0.45 });
      this.dmd(t('goalDone', { g: this.label(m) }));
      const row = this.rows[i + 1];
      this.tweens.add({ targets: [row.label, row.value], scale: 1.25, duration: 120, yoyo: true });
    }
    this.updateRows();
    if (this.missions.every((_, k) => this.missionFrac(k) >= 1)) this.jackpot();
  }

  private jackpot(): void {
    const value = Math.round((this.target * 0.25) / 1000) * 1000;
    this.jackpots++;
    this.prog = {};
    this.sfx('bank', { volume: 0.75, exact: true });
    this.time.delayedCall(300, () => this.sfx('lanes', { volume: 0.6, exact: true }));
    this.flashTable(hexColor(this.def.theme.glow), 220, 0.3);
    shake(this, 0.01, 220);
    this.dmd(`${t('jackpot')}\n${fmt(value)}`);
    this.popTable(W / 2, this.camY + 600, `+${fmt(value)}`, this.def.theme.accent, 34);
    this.gain(value);
  }

  private tableClear(): void {
    this.clearing = true;
    const next = this.tableIdx + 1;
    saveUnlocked(Math.min(TABLES.length, next + 1));
    const newlyOpen = next < TABLES.length && next + 1 > loadUnlocked() - 1;
    this.sfx('bank', { volume: 0.8, exact: true });
    this.time.delayedCall(350, () => this.sfx('lanes', { volume: 0.7, exact: true }));
    this.flashTable(hexColor(this.def.theme.glow), 300, 0.4);
    shake(this, 0.014, 300);
    this.msgQ = []; this.msgT = 0;
    this.dmd(t('tableClear'));
    if (newlyOpen && next < TABLES.length) this.dmd(t('newTable'));
    this.extra++; this.balls++;
    this.dmd(t('extraBall'));
    for (let i = 0; i < 6; i++) this.time.delayedCall(i * 120, () => burst(this, rng.int(100, 620), this.camY + rng.int(250, 1000), [0xffffff, this.def.theme.lamp, this.def.theme.bumper], 24, 400));
    // the ball is lifted off the table; the next table starts with it on the plunger
    this.inPlay = false; this.ride = null; this.hold = null;
    this.ballImg.setVisible(false); this.ballGlow.setVisible(false); this.riderImg.setVisible(false); this.riderGlow.setVisible(false);
    this.trail.stop();
    this.ring(this.world.ball.x, this.world.ball.y, 0xffffff, 0.2, 1.4, 500);
    this.time.delayedCall(1800, () => {
      if (this.isOver) return;
      this.cameras.main.fadeOut(400, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        if (this.isOver) return;
        if (next >= TABLES.length) this.round++;
        this.stage++;
        this.camY = SCROLL_MAX;
        this.startTable(next % TABLES.length, true);
        this.ballSave = 0; this.saveArmed = true;
        this.clearing = false;
        this.cameras.main.fadeIn(500, 0, 0, 0);
      });
    });
  }

  /** Test hook: clear the current table at once (used by screenshot scripts). */
  clearForTest(): void {
    this.gain(Math.max(0, this.target - this.tableScore));
  }

  // ================================================================ input

  /**
   * What a touch at screen point (x, y) presses: the pause corner, NUDGE, LAUNCH, else the flipper
   * on that half of the screen (landscape: the same zones round the buttons in the side panels).
   */
  private zoneAt(x: number, y: number): Zone {
    const sw = this.scale.width;
    if (x > sw - 130 && y < 130) return null;                      // pause button
    const [[nx, ny], [lx, ly]] = this.btnPos;
    if (Math.abs(y - ny) <= BTN_H / 2 + 8 && Math.abs(x - nx) <= BTN_W / 2 + 8) return 'N';
    if (Math.abs(y - ly) <= BTN_H / 2 + 8 && Math.abs(x - lx) <= BTN_W / 2 + 8) return 'P';
    return x < sw / 2 ? 'L' : 'R';
  }

  private readInput(): { left: boolean; right: boolean; plunger: boolean } {
    const k = this.keys;
    const down = (n: string) => !!k[n]?.isDown;
    let left = down('LEFT') || down('Z') || down('A') || this.pulse[0] > 0;
    let right = down('RIGHT') || down('FORWARD_SLASH') || down('D') || this.pulse[1] > 0;
    let plunger = down('SPACE') || down('DOWN') || down('S');
    for (const p of this.input.manager.pointers) {
      if (!p || !p.isDown) continue;
      const z = this.zoneAt(p.x, p.y);
      if (z === 'L') left = true;
      else if (z === 'R') right = true;
      else if (z === 'P') plunger = true;
    }
    return { left, right, plunger };
  }

  /** A nudge shakes the ball loose; three close together tilt the machine. */
  private nudge(): void {
    if (this.isOver || !this.inPlay || this.tilted || this.picker) return;
    if (this.nudgeCd > 0) return;
    this.nudgeCd = 0.45;
    this.tiltWarn += 1;
    const b = this.world.ball;
    if (b.x < 650 && !this.hold && !this.ride) {
      b.vx += (b.x < 340 ? 1 : -1) * rng.int(90, 170);
      b.vy -= rng.int(260, 360);
    }
    this.sfx('nudge', { volume: 0.7 });
    shake(this, 0.008, 160);
    this.tweens.add({ targets: this.table, x: rng.pick([-10, 10]), y: -6, duration: 50, yoyo: true });
    if (this.tiltWarn >= TILT_AT) this.tilt();
    else if (this.tiltWarn >= TILT_AT - 1) { this.msgQ = []; this.msgT = 0; this.dmd(t('danger')); this.sfx('deny', { volume: 0.5 }); }
  }

  private tilt(): void {
    this.tilted = true;
    this.ballSave = 0;
    this.msgQ = []; this.msgT = 0;
    this.dmd(t('tilt')); this.dmd(t('tilt'));
    this.sfx('drain', { volume: 0.6 });
    this.flashTable(COLORS.red, 300, 0.35);
    for (const f of this.world.flippers) f.held = false;
  }

  // ================================================================ balls

  private serveBall(first = false): void {
    const b = this.world.ball;
    b.x = LANE_X; b.y = PLUNGER_Y; b.vx = 0; b.vy = 0;
    this.prevY = b.y;
    this.hold = null; this.ride = null; this.tilted = false; this.tiltWarn = 0; this.orbitFrom = null;
    this.bc = { ramps: 0, orbits: 0, holes: 0, bumpers: 0, spins: 0 };
    this.ballImg.setVisible(true).setPosition(b.x, b.y).setScale(0.2).setAlpha(1);
    this.ballGlow.setVisible(true);
    this.riderImg.setVisible(false); this.riderGlow.setVisible(false);
    this.tweens.add({ targets: this.ballImg, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.inPlay = true;
    this.waiting = 0;
    this.saveArmed = true;
    this.ballSave = 0;
    this.updateDmd();
    if (!first) this.sfx('newball', { volume: 0.5 });
    if (this.balls === 1 && !first) this.dmd(t('lastBall'));
  }

  private drain(): void {
    const b = this.world.ball;
    this.inPlay = false;
    this.ballImg.setVisible(false);
    this.ballGlow.setVisible(false);
    this.trail.stop();
    this.combo = 0;
    if (this.ballSave > 0 && !this.tilted) {
      this.ballSave = 0;
      this.sfx('saved', { volume: 0.6 });
      this.dmd(t('saved'));
      this.time.delayedCall(700, () => { if (!this.isOver) this.serveBall(true); });
      return;
    }
    this.sfx('drain', { volume: 0.7 });
    shake(this, 0.014, 280);
    this.flashTable(COLORS.red, 180, 0.25);
    burst(this, Phaser.Math.Clamp(b.x, 200, 480), PIVOT_Y + 90, [COLORS.red, 0xffd23f], 24, 300);
    // end-of-ball bonus (lost to a tilt)
    const c = this.bc;
    const bonus = (c.ramps * 2000 + c.orbits * 1500 + c.holes * 1000 + c.bumpers * 50 + c.spins * 10) * this.mult;
    if (!this.tilted && bonus > 0) {
      this.dmd(`${t('ballBonus')}\n${fmt(bonus)}`);
      this.gain(bonus);
    } else if (!this.tilted) this.dmd(t('lost'));
    if (this.clearing) return;   // the bonus finished the table: the next one serves a ball
    this.balls--;
    if (this.balls <= 0) {
      this.endGame({ delay: 1600 });
      return;
    }
    this.waiting = bonus > 0 ? 2 : 1.4;
  }

  // ================================================================ scoring

  private award(base: number, x: number, y: number, color = '#ffd23f'): void {
    const n = base * this.mult;
    this.popTable(x, y - 20, `+${n}`, color, n >= 1000 ? 26 : 18);
    this.gain(n);
  }

  private chain(): void {
    this.combo = this.elapsed - this.lastHit < 1.1 ? this.combo + 1 : 1;
    this.lastHit = this.elapsed;
    if (this.combo >= 5 && this.combo % 5 === 0) {
      this.dmd(t('combo', { n: this.combo }));
      this.sfx('lane', { volume: 0.5 });
      this.award(50 * this.combo, this.world.ball.x, this.world.ball.y - 40, '#ff8cf0');
    }
  }

  private ring(x: number, y: number, tint: number, from: number, to: number, dur: number): void {
    const r = this.add.image(x, y, 'pb-ring').setTint(tint).setScale(from).setBlendMode(Phaser.BlendModes.ADD);
    this.table.add(r);
    this.table.moveBelow(r as Phaser.GameObjects.GameObject, this.trail as Phaser.GameObjects.GameObject);
    this.tweens.add({ targets: r, scale: to, alpha: 0, duration: dur, ease: 'Cubic.easeOut', onComplete: () => r.destroy() });
  }

  private onHit(h: Hit): void {
    const key = `${h.kind}${h.id}`;
    if ((this.hitCd[key] ?? 0) > 0) return;
    const th = this.def.theme;
    switch (h.kind) {
      case 'bumper': {
        this.hitCd[key] = 0.06;
        const v = this.bumpers[h.id], s = v.r / 36;
        this.tweens.killTweensOf([v.body, v.cap, v.halo]);
        v.body.setScale(0.82 * s * 1.18); v.cap.setScale(0.95 * s * 1.25); v.halo.setAlpha(1).setScale(1.6 * s);
        this.tweens.add({ targets: v.body, scale: 0.82 * s, duration: 170, ease: 'Back.easeOut' });
        this.tweens.add({ targets: v.cap, scale: 0.95 * s, duration: 170, ease: 'Back.easeOut' });
        this.tweens.add({ targets: v.halo, alpha: 0.25, scale: 1.1 * s, duration: 380 });
        this.ring(v.body.x, v.body.y, th.bumper, 0.6 * s, 1.3 * s, 300);
        burst(this, h.x, h.y, [th.bumper, 0xffffff, th.lamp], 10, 260);
        this.sfxAt(`bumper${(h.id % 3) + 1}`, h.x, { volume: 0.55 });
        this.bc.bumpers++;
        this.award(100 + this.stage * 20, v.body.x, v.body.y - 30);
        this.bump('bumpers');
        this.chain();
        break;
      }
      case 'sling':
        this.hitCd[key] = 0.12;
        this.slingFlash[h.id] = 0.14;
        burst(this, h.x, h.y, [th.sling, 0xffffff], 8, 200);
        this.sfxAt('sling', h.x, { volume: 0.6 });
        this.award(30, h.x, h.y);
        this.chain();
        break;
      case 'target': {
        const s = this.world.targets[h.id];
        if (!s.active) return;
        s.active = false;
        this.refreshTargets();
        const g = this.targetGlows[h.id];
        g.setAlpha(1);
        this.tweens.add({ targets: g, alpha: 0, duration: 450 });
        const tx = (s.ax + s.bx) / 2, ty = (s.ay + s.by) / 2;
        burst(this, tx, ty, [th.target, 0xffd23f, 0xffffff], 14, 240);
        this.sfxAt('target', tx, { volume: 0.6 });
        this.award(500, tx, ty);
        this.chain();
        const bi = this.bankOf[h.id];
        if (this.world.targets.every((tg, k) => this.bankOf[k] !== bi || !tg.active)) this.bankDown(bi);
        break;
      }
      case 'flipper':
        if (h.speed > 500) this.sfxAt('wall', h.x, { volume: 0.25 });
        break;
      default:
        this.hitCd[key] = 0.08;
        this.sfxAt('wall', h.x, { volume: Math.min(0.45, h.speed / 3000) });
        if (h.speed > 900) this.ring(h.x, h.y, 0xffffff, 0.1, 0.35, 220);
    }
  }

  private refreshTargets(): void {
    this.world.targets.forEach((s, i) => this.targetImgs[i].setTexture(s.active ? 'pb-target' : 'pb-slot'));
  }

  private bankDown(bi: number): void {
    const pts = bankTargets(this.def.banks[bi]);
    const [x, y] = pts[Math.floor(pts.length / 2)];
    this.sfx('bank', { volume: 0.7, exact: true });
    shake(this, 0.01, 220);
    this.flashTable(this.def.theme.target, 150, 0.25);
    this.dmd(t('bank'));
    this.bankTimers[bi] = 2.2;
    this.award(5000, x, y - 40, css(this.def.theme.target));
    this.bump('banks');
  }

  private laneCheck(): void {
    const b = this.world.ball;
    let lane = -1;
    if (Math.abs(b.y - LANE_Y) < 18) LANES.forEach((x, i) => { if (Math.abs(b.x - x) < 26) lane = i; });
    if (lane >= 0 && lane !== this.inLane) {
      if (!this.lit[lane]) {
        this.lit[lane] = true;
        this.sfxAt('lane', b.x, { volume: 0.55 });
        burst(this, LANES[lane], LANE_Y, this.def.theme.lamp, 10, 180);
        this.ring(LANES[lane], LANE_Y + 4, this.def.theme.lamp, 0.2, 0.6, 300);
        this.award(250, LANES[lane], LANE_Y);
        this.chain();
        if (this.lit.every(Boolean)) this.allLanes();
      } else this.award(50, LANES[lane], LANE_Y);
      this.refreshLanes();
    }
    this.inLane = lane;
  }

  private allLanes(): void {
    this.mult = Math.min(MAX_MULT, this.mult + 1);
    this.sfx('lanes', { volume: 0.7, exact: true });
    this.flashTable(this.def.theme.lamp, 150, 0.25);
    this.dmd(t('multUp', { n: this.mult }));
    this.updateDmd();
    this.lamps.forEach((l, i) => {
      this.tweens.add({ targets: l, scale: 1.5, duration: 120, yoyo: true, repeat: 2, delay: i * 60 });
      this.tweens.add({ targets: this.lampGlows[i], scale: 0.85, duration: 120, yoyo: true, repeat: 2, delay: i * 60 });
    });
    this.time.delayedCall(900, () => { this.lit = [false, false, false, false]; this.refreshLanes(); });
    this.award(2500, W / 2, LANE_Y + 90);
    this.bump('lanes');
  }

  private refreshLanes(): void {
    const th = this.def.theme;
    this.lit.forEach((on, i) => {
      this.lamps[i]?.setTint(on ? th.lamp : darken(th.lamp, 0.3));
      this.lampGlows[i]?.setAlpha(on ? 0.9 : 0);
      this.laneTexts[i]?.setColor(on ? css(th.lamp) : '#4a4170');
    });
  }

  // ================================================================ holes, ramps, orbits, spinners

  /** Vortex holes pull the ball in and swirl it around. */
  private pull(dt: number): void {
    pullBall(this.def, this.world.ball, dt);
  }

  private holeCheck(dt: number): void {
    const b = this.world.ball;
    this.holeCd = this.holeCd.map((v) => Math.max(0, v - dt));
    if (this.hold) {
      const h = this.def.holes[this.hold.i];
      this.hold.t -= dt;
      const life = 1 - this.hold.t / HOLD[h.kind];
      holdBall(h, b, life, this.elapsed);
      if (h.kind === 'wormhole') this.ballImg.setScale(Math.max(0.1, 1 - life));
      if (h.kind === 'cannon') this.ballImg.setPosition(h.x + rng.int(-2, 2), h.y + rng.int(-2, 2));
      if (this.hold.t <= 0) this.release(this.hold.i);
      return;
    }
    const i = holeToCatch(this.def, b, this.holeCd);
    if (i >= 0) this.capture(i);
  }

  private capture(i: number): void {
    const h = this.def.holes[i], th = this.def.theme;
    this.hold = { i, t: HOLD[h.kind] };
    this.trail.stop();
    this.sfxAt('target', h.x, { volume: 0.7 });
    this.ring(h.x, h.y, th.lamp, 0.2, 1.1, 500);
    this.holeGlows[i].setAlpha(1);
    const value = VALUE[h.kind] * (1 + Math.floor(this.stage / 2));
    const name = h.kind === 'saucer' ? this.label('saucer') : this.label(h.kind);
    this.dmd(`${name}\n${fmt(value * this.mult)}`);
    this.time.delayedCall(150, () => this.sfx('lanes', { volume: 0.5, exact: true }));
    this.bc.holes++;
    this.award(value, h.x, h.y - 30, th.accent);
    this.bump(h.kind === 'saucer' ? 'saucer' : h.kind);
    this.chain();
  }

  private release(i: number): void {
    const h = this.def.holes[i], b = this.world.ball, th = this.def.theme;
    this.hold = null;
    this.holeCd[i] = 0.8;
    releaseBall(h, b);
    if (h.kind === 'wormhole' && h.to) {
      this.ballImg.setScale(0.2);
      this.tweens.add({ targets: this.ballImg, scale: 1, duration: 300, ease: 'Back.easeOut' });
      this.ring(b.x, b.y, th.lamp, 0.1, 1, 500);
      burst(this, b.x, b.y, [th.lamp, 0xffffff], 16, 260);
      this.sfx('launch', { volume: 0.5 });
      return;
    }
    if (h.kind === 'cannon') { this.flashTable(0xffd23f, 120, 0.25); shake(this, 0.012, 200); this.sfx('nudge', { volume: 0.6 }); }
    this.sfxAt('launch', h.x, { volume: 0.55 });
    burst(this, h.x, h.y, [0xffffff, th.lamp], 12, 240);
  }

  /** A fast ball reaching the top of a ramp's lane rides it. */
  private rampCheck(): void {
    const b = this.world.ball;
    const ride = rampToRide(this.def, b);
    if (!ride) return;
    this.ride = ride;
    this.ballImg.setVisible(false); this.ballGlow.setVisible(false);
    this.riderImg.setVisible(true); this.riderGlow.setVisible(true);
    this.trail.stop();
    this.sfxAt('launch', b.x, { volume: 0.5 });
  }

  private rideStep(dt: number): void {
    const r = this.ride!, b = this.world.ball;
    const done = rideAdvance(r, this.rampPaths[r.r], this.rampLens[r.r], b, dt);
    this.riderImg.setPosition(b.x, b.y);
    this.riderGlow.setPosition(b.x, b.y);
    if (done) this.rideEnd();
  }

  private rideEnd(): void {
    const r = this.ride!, b = this.world.ball, pts = this.rampPaths[r.r];
    const [x, y] = pts[pts.length - 1];
    rideExit(this.def, r, pts, b);
    this.prevY = b.y;
    this.ride = null;
    this.riderImg.setVisible(false); this.riderGlow.setVisible(false);
    this.ballImg.setVisible(true); this.ballGlow.setVisible(true);
    this.rampCombo = this.elapsed - this.lastRamp < 7 ? this.rampCombo + 1 : 0;
    this.lastRamp = this.elapsed;
    const value = 2500 * (1 + this.rampCombo);
    this.sfx('lanes', { volume: 0.55, exact: true });
    this.dmd(this.rampCombo ? `${t('rampCombo')}\nx${this.rampCombo + 1}` : `${t('ramp')}\n${fmt(value * this.mult)}`);
    this.bc.ramps++;
    this.award(value, x - 40, y - 60, this.def.theme.accent);
    this.bump('ramps');
    this.chain();
  }

  /** Orbits (in one side lane and out of the other) and the spinners. */
  private laneSensors(): void {
    const b = this.world.ball, def = this.def;
    if (def.orbitL && def.orbitR) {
      const inL = b.x > 30 && b.x < ORBIT_L && b.y > ORBIT_BOT - 70 && b.y < ORBIT_BOT;
      const inR = b.x > ORBIT_R && b.x < 650 && b.y > ORBIT_BOT - 70 && b.y < ORBIT_BOT;
      if (inL || inR) {
        const side = inL ? 'L' : 'R';
        if (b.vy < -150 && (!this.orbitFrom || this.orbitFrom.side !== side)) this.orbitFrom = { side, t: this.elapsed };
        else if (b.vy > 150 && this.orbitFrom && this.orbitFrom.side !== side) {
          if (this.elapsed - this.orbitFrom.t < 4) this.orbit();
          this.orbitFrom = null;
        } else if (b.vy > 150 && this.orbitFrom?.side === side && this.elapsed - this.orbitFrom.t > 0.3) this.orbitFrom = null;
      }
    }
    def.spinners.forEach((sp, i) => {
      if (b.x > sp.x0 && b.x < sp.x1 && (this.prevY - sp.y) * (b.y - sp.y) < 0) this.spinPending[i] += Phaser.Math.Clamp(Math.round(Math.abs(b.vy) / 140), 2, 22);
    });
  }

  private orbit(): void {
    this.sfx('bank', { volume: 0.5, exact: true });
    this.dmd(`${t('orbit')}\n${fmt(2000 * this.mult)}`);
    this.bc.orbits++;
    this.award(2000, W / 2, this.world.ball.y - 80, this.def.theme.accent);
    this.bump('orbits');
    this.chain();
  }

  private spinStep(dt: number): void {
    this.def.spinners.forEach((sp, i) => {
      const img = this.spinnerImgs[i];
      if (this.spinPending[i] <= 0) { this.spinPhase[i] = 0; img.setScale(img.scaleX, 1); return; }
      this.spinPhase[i] += dt * 22;
      while (this.spinPhase[i] >= Math.PI && this.spinPending[i] > 0) {
        this.spinPhase[i] -= Math.PI;
        this.spinPending[i]--;
        this.bc.spins++;
        this.gain(100 * this.mult);
        this.bump('spinner');
        if (this.spinPending[i] % 2 === 0) this.sfxAt('flipdown', sp.x, { volume: 0.25 });
      }
      img.setScale(img.scaleX, Math.max(0.12, Math.abs(Math.cos(this.spinPhase[i]))));
    });
  }

  // ================================================================ frame

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.tickDmd(dt);
    if (this.picker) { this.drawButtons(); return; }
    const w = this.world, b = w.ball;
    const inp = this.readInput();

    const held = this.tilted || this.clearing ? [false, false] : [inp.left, inp.right];
    for (const f of w.flippers) f.held = held[f.side === 'L' ? 0 : 1];
    for (let i = 0; i < 2; i++) {
      if (held[i] && !this.prevHeld[i]) {
        this.sfxAt('flip', i ? 484 : 196, { volume: 0.45 });
        if (this.inPlay && !this.lit.every(Boolean)) {
          // lane change: rotate the lit lamps
          this.lit = i === 0 ? [...this.lit.slice(1), this.lit[0]] : [this.lit[3], ...this.lit.slice(0, 3)];
          this.refreshLanes();
        }
      } else if (!held[i] && this.prevHeld[i]) this.sfxAt('flipdown', i ? 484 : 196, { volume: 0.2 });
    }
    this.prevHeld = held;
    this.pulse = this.pulse.map((v) => v - dt);

    // plunger
    if (this.plungerLock && !inp.plunger) this.plungerLock = false;
    const inShooter = this.inPlay && !this.ride && b.x > 652 && b.y > PLUNGER_Y - 40;
    if (inp.plunger && this.inPlay && !this.plungerLock) {
      if (!this.charging) { this.charging = true; this.charge = 0; this.sfx('charge', { volume: 0.4 }); }
      this.charge = Math.min(1, this.charge + dt / 1.1);
    } else if (this.charging) {
      this.charging = false;
      if (inShooter) {
        b.vy = -(1000 + 1700 * this.charge);
        this.sfxAt('launch', LANE_X, { volume: 0.4 + this.charge * 0.4 });
        burst(this, LANE_X, PLUNGER_Y + 10, [0xffffff, hexColor(this.def.theme.glow)], 10, 200);
        this.ring(LANE_X, PLUNGER_Y, 0xffffff, 0.15, 0.5, 260);
      }
      this.charge = 0;
    }
    this.launchHint.setVisible(inShooter && Math.floor(this.elapsed * 2) % 2 === 0);

    for (const k of Object.keys(this.hitCd)) this.hitCd[k] -= dt;
    this.slingFlash = this.slingFlash.map((v) => Math.max(0, v - dt));
    this.tiltWarn = Math.max(0, this.tiltWarn - dt * 0.25);

    const tu = tuning(this.stage);
    if (this.guard && this.def.guard) {
      const g = this.def.guard;
      this.guardT += dt * g.speed * tu.guard;
      const cx = g.cx + Math.sin(this.guardT) * g.sweep;
      this.guard.ax = cx - g.half; this.guard.bx = cx + g.half;
    }

    if (this.inPlay) {
      if (inShooter && this.charging) { b.vy = Math.min(b.vy, 0); b.y = Math.min(b.y, PLUNGER_Y + this.charge * 26); }
      const free = !this.ride && !this.hold;
      if (free) this.pull(dt);
      this.prevY = b.y;
      const hits = step(w, dt, free);
      for (const h of hits) this.onHit(h);
      if (this.ride) this.rideStep(dt);
      else {
        this.holeCheck(dt);
        if (!this.hold) {
          this.rampCheck();
          this.laneSensors();
          this.laneCheck();
        }
      }
      if (this.saveArmed && b.x < 640) { this.saveArmed = false; this.ballSave = tu.save; }
      this.ballSave = Math.max(0, this.ballSave - dt);
      // anti-stall: a ball resting anywhere but on a flipper, the plunger or in a hole gets a shove
      const slow = Math.hypot(b.vx, b.vy) < 25;
      if (slow && free && !inShooter && !w.flippers.some((f) => f.held) && b.y < PIVOT_Y - 60) {
        this.stall += dt;
        if (this.stall > 1.5) { this.stall = 0; b.vx += rng.pick([-1, 1]) * 120; b.vy -= 200; this.sfx('nudge', { volume: 0.3 }); }
      } else this.stall = 0;
      if (this.inPlay && !this.ride && b.y > DRAIN_Y) this.drain();
    } else {
      step(w, dt, false);
      if (this.waiting > 0 && !this.clearing) {
        this.waiting -= dt;
        if (this.waiting <= 0 && !this.isOver) {
          this.ballNo++;
          this.serveBall();
        }
      }
    }
    this.spinStep(dt);

    // drop targets pop back up once the ball is clear of their bank
    this.bankTimers.forEach((tmr, bi) => {
      if (tmr <= 0) return;
      this.bankTimers[bi] = tmr - dt;
      if (this.bankTimers[bi] > 0) return;
      const pts = bankTargets(this.def.banks[bi]);
      const near = pts.some(([x, y]) => Math.hypot(b.x - x, b.y - y) < 50);
      if (near) { this.bankTimers[bi] = 0.3; return; }
      w.targets.forEach((s, k) => { if (this.bankOf[k] === bi) s.active = true; });
      this.refreshTargets();
      this.sfx('target', { volume: 0.4 });
    });

    this.nudgeCd = Math.max(0, this.nudgeCd - dt);
    this.render(inShooter, dt);
  }

  private render(inShooter: boolean, dt: number): void {
    const w = this.world, b = w.ball, th = this.def.theme;
    if (!this.hold || this.def.holes[this.hold.i].kind !== 'cannon') this.ballImg.setPosition(b.x, b.y);
    this.ballGlow.setPosition(b.x, b.y);
    const fast = Math.hypot(b.vx, b.vy) > 800;
    if (this.inPlay && fast && !this.ride && !this.hold) { this.trail.setPosition(b.x, b.y); if (!this.trail.emitting) this.trail.start(); }
    else if (this.trail.emitting) this.trail.stop();
    this.flipImgs.forEach((img, i) => img.setRotation(w.flippers[i].angle));

    // the camera follows the ball up and down the table
    const focus = this.inPlay ? b.y : PLUNGER_Y;
    const target = Phaser.Math.Clamp(focus - 640, SCROLL_MIN, SCROLL_MAX);
    this.camY += (target - this.camY) * (1 - Math.exp(-dt * 7));
    this.applyCamera();

    drawSlingsAndGuard(this.fxGfx, th, this.slingFlash, this.guard);
    const blink = (Math.sin(this.elapsed * 7) + 1) / 2;
    this.def.holes.forEach((h, i) => {
      const held = this.hold?.i === i;
      const open = this.missionOpen(h.kind === 'saucer' ? 'saucer' : h.kind);
      this.holeGlows[i].setAlpha(held ? 1 : open ? 0.3 + blink * 0.35 : 0.15);
      const spin = this.holeSpins[i];
      if (spin) spin.rotation += dt * (h.kind === 'vortex' ? (held ? 9 : 2.5) : -1.5);
    });
    for (const ins of this.inserts) {
      const open = ins.missions.some((m) => this.missionOpen(m));
      ins.lamp.setAlpha(open ? 0.4 + blink * 0.6 : 0.2);
      ins.glow.setAlpha(open ? blink * 0.7 : 0);
    }
    const on = Math.floor(Math.min(1, this.tableScore / this.target) * 3 + 1e-6);
    this.arrows.forEach((a, i) => a.setAlpha(i < on ? 1 : i === on ? 0.3 + blink * 0.6 : 0.18));

    drawPlunger(this.plungerGfx, th, inShooter || !this.inPlay ? this.charge * 26 : 0);

    const save = this.ballSave > 0 ? (this.ballSave < 2 ? (Math.floor(this.elapsed * 8) % 2 ? 1 : 0.3) : 1) : 0.15;
    this.saveText.setAlpha(save);
    this.saveGlow.setAlpha(this.ballSave > 0 ? save * 0.5 : 0);

    if (!this.dmdMsg.visible) this.updateDmd();
    this.drawButtons();
  }

  /** The buttons light up while held; the tilt meter and the plunger charge are rings on them. */
  private drawButtons(): void {
    const g = this.btnGfx;
    g.clear();
    const [nudge, launch] = this.btnFaces;
    const touchN = this.input.manager.pointers.some((p) => p?.isDown && this.zoneAt(p.x, p.y) === 'N');
    nudge.setAvailable(!this.tilted).setHeld(touchN || this.nudgeCd > 0.3);
    launch.setHeld(this.charging);
    const ring = (face: TouchFace, f: number, color: number) => {
      const r = face.radius * face.root.scale - 6;
      g.lineStyle(8, color, 0.9).beginPath()
        .arc(face.x, face.y, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * f).strokePath();
    };
    if (this.tiltWarn > 0.05) {
      const f = Math.min(1, this.tiltWarn / TILT_AT);
      ring(nudge, f, f > 0.6 ? COLORS.red : 0xffd23f);
    }
    if (this.charging) ring(launch, Math.max(0.08, this.charge), 0xffd23f);
  }
}
