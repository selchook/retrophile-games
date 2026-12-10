// Clover Farm: a cosy 3D farming arcade. The Play scene runs a season of short days (rules in
// sim.ts) on a farm drawn by three.js (world.ts, view.ts) under a Phaser HUD: the day's intro, the
// working day (plant, water, harvest, look after the animals, shoo the visitors, fill the market's
// orders), the day's summary, the farm shop, and after the last day the season's stars. The run is
// lost when the market's trust (the hearts) runs out. The game is landscape on every device
// (owner request: landscape on phones too): one 1280×720 layout.
import Phaser from 'phaser';
import {
  ArcadeScene, t, isEasy, hudChip, HudChip, HUD_MARGIN, HUD_ROW_Y, HUD_ROW2_Y, HUD_GAP, shake, storage, burst, txt,
  themeCard, themeLabel, skinImage, SkinButton, KitButton, FmtLine, GlyphText, showKeyHelp, Controls, TouchFace, touchIconTexture,
  type KeyHelpHint, type TouchIcon,
} from '@core';
import { World3D, THREE } from '@core/three';
import { ANIMALS, CROPS, DAYS, UPGRADES, ITEM_VALUE, dayPlan, type CropId, type ItemId, type UpgradeId } from './defs';
import { Sim, type SimEvent, type SimInput, type Target } from './sim';
import { SPAWN, WELL, SILO, FEED_TROUGH, WATER_TROUGH, MARKET, PLOTS, INNER } from './layout';
import { buildFarm, setFill, setDayLight, type FarmWorld, type DayLight } from './world';
import { FarmView } from './view';
import { BEASTS } from './kit';
import { makeThumbs, itemThumb, upgradeThumb, ICON } from './thumbs';
import * as SCR from './screens';
import { INTRO_CARD, SUMMARY, SEASON, SHOP, SHOP_W, shopH, BARN, MEADOW, WOOD } from './theme';
import { OrderBoard, CARD, Prompt, Bubbles, UI_DEPTH, drawStar, pop, banner } from './ui';
import { Bot } from './bot';

type Phase = 'intro' | 'play' | 'summary' | 'shop' | 'season';

const HINTS_KEY = 'clover-farm:hints';
/** The camera: over the farmer's shoulder from the south, looking north, at a fixed tilt. */
export const CAM = { fov: 42, off: new THREE.Vector3(0, 12.5, 13), look: -1.2 };
/** How far the camera's focus may follow the farmer (keeps the map's edge out of view). */
const FOCUS = { x0: -8.5, x1: 10.5, z0: -4.5, z1: 8.5 };
const SKY0 = 0xa9d8f0;

export class PlayScene extends ArcadeScene {
  world!: World3D;
  sim!: Sim;
  view!: FarmView;
  phase: Phase = 'intro';
  tune: 'easy' | 'normal' = 'normal';
  /** Test hook: an autopilot plays the day (screenshots, the finale, balance in the browser). */
  autopilot: Bot | null = null;
  private farm!: FarmWorld;
  private light!: DayLight;
  private controls!: Controls;
  private keyE: Phaser.Input.Keyboard.Key | null = null;
  private keyQueue = { swap: false, dog: false };
  private dogFace: TouchFace | null = null;
  private touchUi: Phaser.GameObjects.Components.Visible[] = [];
  private touchShown = true;
  private touch = false;
  private keyboardUsed = false;

  // HUD
  private walletChip!: HudChip;
  private clockChip!: HudChip;
  private canChip!: HudChip;
  private seedChip!: HudChip;
  private basketChip!: HudChip;
  private hayChip!: HudChip;
  private basketKey = '';
  private basketImgs: Phaser.GameObjects.Image[] = [];
  private hudAt = { wallet: -1, clock: -1, row2: '' };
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

  // screens
  private card: Phaser.GameObjects.GameObject[] = [];
  private cardKeys: (() => void)[] = [];
  private focus = 0;
  private shopRoot: Phaser.GameObjects.Container | null = null;

  // state
  private focusPt = new THREE.Vector3();
  private camKick = new THREE.Vector3();
  private time3 = 0;
  private ended = false;
  private warned = false;
  private shownWallet = 0;
  private denyT = 0;
  private lightT = 0;

  createGame(): void {
    this.tune = isEasy() ? 'easy' : 'normal';
    this.phase = 'intro';
    this.autopilot = null;
    this.keyE = null;
    this.keyQueue = { swap: false, dog: false };
    this.dogFace = null;
    this.keyboardUsed = false;
    this.basketKey = '';
    this.basketImgs = [];
    this.hudAt = { wallet: -1, clock: -1, row2: '' };
    this.hintQueue = [];
    this.hintT = 0;
    this.keyHint = null;
    this.keyHintT = 0;
    this.card = [];
    this.cardKeys = [];
    this.focus = 0;
    this.shopRoot = null;
    this.camKick = new THREE.Vector3();
    this.time3 = 0;
    this.ended = false;
    this.warned = false;
    this.shownWallet = 0;
    this.denyT = 0;
    this.lightT = 0;
    this.seen = new Set(storage.get<string[]>(HINTS_KEY, []));

    this.sim = new Sim(this.tune, Math.floor(Math.random() * 1e9));
    this.world = new World3D(this, { fov: CAM.fov, near: 0.5, far: 170, background: SKY0, fog: { color: SKY0, near: 48, far: 120 } });
    const sun = this.world.addLights({ extent: 24, dir: [-0.5, 1, 0.5], intensity: 2.2, ambient: 1.6, sky: 0xeaf6ff, ground: 0x6a7a4a });
    const hemi = this.world.scene.children.find((o) => (o as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight;
    this.light = { hemi, sun };
    this.farm = buildFarm(this.world.scene, t('market'));
    this.view = new FarmView(this.world.scene);
    this.view.farmer.onStep = () => { if (this.phase === 'play') this.sfx(Math.random() < 0.5 ? 'step1' : 'step2', { volume: 0.12 }); };
    makeThumbs(this, this.world.renderer);
    this.focusPt.set(SPAWN.x, 0, SPAWN.z);
    this.placeCamera(0, true);

    const { width, height } = this.scale;
    // HUD: score (the season's earnings), the hearts and the day badge from the core; the wallet
    // after the score, the clock after the day badge; what the farmer carries on the second row.
    this.walletChip = hudChip(this, 0, HUD_ROW_Y, { icon: ICON.coin, iconSize: 30, text: '0', color: '#ffe27a', minWidth: 96 });
    this.clockChip = hudChip(this, 0, HUD_ROW_Y, { icon: ICON.sun, iconSize: 30, text: '06:00', minWidth: 124 });
    this.canChip = hudChip(this, HUD_MARGIN, HUD_ROW2_Y, { icon: ICON.drop, iconSize: 28, text: '', minWidth: 92 });
    this.seedChip = hudChip(this, 0, HUD_ROW2_Y, { icon: itemThumb('wheat'), iconSize: 40, text: t('i_wheat') });
    this.basketChip = hudChip(this, 0, HUD_ROW2_Y, { icon: ICON.basket, iconSize: 30, text: '', minWidth: 92 });
    this.hayChip = hudChip(this, 0, HUD_ROW2_Y, { icon: ICON.hay, iconSize: 32, text: '' }).setVisible(false);
    // a tap on the seed chip changes the seed (touch); keys 1–4 and Q do it on a keyboard
    this.seedChip.setSize(200, 44).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
      if (this.phase === 'play') { this.sim.nextSeed(); this.sfx('move', { volume: 0.5 }); this.bumpChip(this.seedChip); }
    });
    this.hud.setLives(this.sim.hearts, this.sim.tune.hearts);
    this.hud.setLevel(1);
    this.orders = new OrderBoard(this, width - HUD_MARGIN - CARD.w / 2, 98 + CARD.h / 2);
    this.prompt = new Prompt(this);
    this.bubbles = new Bubbles(this);
    this.hint = txt(this, width / 2, height - 64, '', { size: 28, color: '#fff8ec', stroke: '#2a1a08', strokeThickness: 7, wrap: 660 }).setDepth(UI_DEPTH + 10).setAlpha(0);
    this.hintIcon = this.add.image(0, 0, touchIconTexture(this, 'use', 44)).setDepth(UI_DEPTH + 10).setAlpha(0);

    this.setupInput();
    this.updateHud(0);
    this.startDay();
  }

  // ------------------------------------------------------------------ input

  private setupInput(): void {
    const { width, height } = this.scale;
    // touch: the stick on the left half; USE (big), the seed SWAP and the dog on the right
    this.controls = new Controls(this, {
      joystick: true, buttons: ['A', 'B'], buttonIcons: { A: 'use', B: 'swap' },
      buttonPos: { A: [width - 118, height - 118], B: [width - 286, height - 74] }, buttonScale: 0.95,
    });
    this.touch = this.controls.touchUi;
    // the stick and the buttons hide while a card or the shop is up (they would cover its rows)
    this.touchUi = this.children.list.filter((o) => (o as unknown as { depth: number }).depth === 9500) as unknown as Phaser.GameObjects.Components.Visible[];
    if (this.touch) {
      this.dogFace = new TouchFace(this, width - 236, height - 236, { icon: 'ally', radius: 54, depth: 9500 });
      this.touchUi.push(this.dogFace.root);
      this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
        if (this.dogFace?.contains(p.x, p.y)) { this.keyQueue.dog = true; this.dogFace.setHeld(true); }
      });
      this.input.on('pointerup', () => this.dogFace?.setHeld(false));
    }
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      // a tap skips the day's intro card
      if (this.phase === 'intro' && p.getDuration() < 400) this.cardKeys[0]?.();
    });
    const kb = this.input.keyboard;
    if (!kb) return;
    this.keyE = kb.addKey(Phaser.Input.Keyboard.KeyCodes.E, true, false);
    kb.on('keydown', (e: KeyboardEvent) => {
      this.keyboardUsed = true;
      const k = e.key.toLowerCase();
      if (this.phase === 'play') {
        if (k === 'q') this.keyQueue.swap = true;
        else if (k === 'f' || k === 'j') this.keyQueue.dog = true;
        else if (k >= '1' && k <= '4') {
          const crop = (['wheat', 'carrot', 'corn', 'pumpkin'] as CropId[])[+k - 1];
          if (this.sim.setSeed(crop)) { this.sfx('move', { volume: 0.5 }); this.bumpChip(this.seedChip); }
          else this.sfx('error', { volume: 0.35 });
        }
        return;
      }
      if (this.phase === 'shop') {
        const n = this.cardKeys.length;
        const cols = SHOP.cols;
        if (k === 'arrowright' || k === 'd') this.moveFocus(Math.min(n - 1, this.focus + 1));
        else if (k === 'arrowleft' || k === 'a') this.moveFocus(Math.max(0, this.focus - 1));
        else if (k === 'arrowdown' || k === 's') this.moveFocus(Math.min(n - 1, this.focus + cols));
        else if (k === 'arrowup' || k === 'w') this.moveFocus(this.focus === n - 1 ? Math.max(0, n - 1 - cols) : Math.max(0, this.focus - cols));
        else if (k === 'enter' || k === ' ') this.cardKeys[this.focus]?.();
        else if (/^[0-9]$/.test(k)) { const i = k === '0' ? 9 : +k - 1; if (i < n - 1) this.cardKeys[i]?.(); }
        return;
      }
      if (k === 'enter' || k === ' ') this.cardKeys[0]?.();
    });
  }

  private moveFocus(i: number): void {
    if (i === this.focus) return;
    this.focus = i;
    this.sfx('move', { volume: 0.4 });
    this.renderShop();
  }

  private readInput(): SimInput {
    const c = this.controls;
    const use = c.a || !!this.keyE?.isDown;
    const usePressed = c.justA() || (!!this.keyE && Phaser.Input.Keyboard.JustDown(this.keyE));
    const inp: SimInput = { mx: c.axisX, mz: c.axisY, use, usePressed, swap: c.justB() || this.keyQueue.swap, dog: this.keyQueue.dog };
    this.keyQueue = { swap: false, dog: false };
    return inp;
  }

  // ------------------------------------------------------------------ camera

  private placeCamera(dt: number, snap = false): void {
    const p = this.sim.player;
    const fx = Phaser.Math.Clamp(p.x, FOCUS.x0, FOCUS.x1), fz = Phaser.Math.Clamp(p.z, FOCUS.z0, FOCUS.z1);
    const k = snap ? 1 : Math.min(1, dt * 4);
    this.focusPt.x += (fx - this.focusPt.x) * k;
    this.focusPt.z += (fz - this.focusPt.z) * k;
    this.camKick.multiplyScalar(Math.max(0, 1 - dt * 7));
    const cam = this.world.camera;
    cam.position.copy(this.focusPt).add(CAM.off).add(this.camKick);
    cam.lookAt(this.focusPt.x + this.camKick.x * 0.5, 0, this.focusPt.z + CAM.look);
  }

  private screen(x: number, y: number, z: number): { x: number; y: number } {
    return this.world.toScreen(new THREE.Vector3(x, y, z));
  }

  // ------------------------------------------------------------------ days

  private startDay(): void {
    this.sim.startDay();
    this.sim.events.length = 0;
    this.phase = 'intro';
    this.warned = false;
    this.orders.clear();
    this.hud.setLevel(this.sim.day);
    this.hud.setLives(this.sim.hearts, this.sim.tune.hearts);
    this.showDayIntro();
  }

  private clearCard(): void {
    for (const o of this.card) o.destroy();
    this.card = [];
    this.cardKeys = [];
    this.shopRoot = null;
  }

  /** What is new today: [line, picture or null, style]. */
  private news(): [string, string | null, 'line' | 'news'][] {
    const d = this.sim.day;
    const out: [string, string | null, 'line' | 'news'][] = [];
    if (d === 1) out.push([t('day1goal'), null, 'line']);
    for (const c of ['corn', 'pumpkin'] as CropId[]) if (CROPS[c].day === d) out.push([t('newSeed', { name: t('i_' + c) }), itemThumb(c), 'news']);
    for (const a of ['sheep', 'pig'] as const) if (ANIMALS[a].day === d) out.push([t('newAnimal', { name: t('a_' + a) }), upgradeThumb(a), 'news']);
    const plan = dayPlan(d), prev = dayPlan(d - 1);
    if (plan.fox && !prev.fox) out.push([t('foxNews'), null, 'news']);
    if (plan.deer && !prev.deer) out.push([t('deerNews'), null, 'news']);
    if (d === 5) out.push([t('busyNews'), null, 'news']);
    if (d === DAYS) out.push([t('lastDay'), null, 'line']);
    return out.slice(0, 3);
  }

  private showDayIntro(): void {
    this.clearCard();
    this.hideHint();
    const { width, height } = this.scale;
    const D = UI_DEPTH;
    const lines = this.news();
    const ch = INTRO_CARD.h[lines.length > 1 ? 0 : 1];
    const cy = Math.round(height / 2 + 30);
    const top = cy - ch / 2;
    const g = themeCard(this, width / 2, cy, INTRO_CARD.w, ch).setDepth(D + 1);
    const title = new FmtLine(this, width / 2, top + 74, SCR.DAY_TITLE).set('dayN', { n: this.sim.day }).setDepth(D + 2);
    title.setScale(0.3);
    this.tweens.add({ targets: title, scale: 1, duration: 420, ease: 'Back.easeOut' });
    const objs: Phaser.GameObjects.GameObject[] = [g, title];
    lines.forEach(([s, pic, kind], i) => {
      const y = top + 150 + i * (lines.length > 1 ? 66 : 0) + (lines.length > 1 ? 0 : 10);
      const l = themeLabel(this, width / 2 + (pic ? 30 : 0), y, s, kind === 'line' ? SCR.CARD_LINE : SCR.CARD_NEWS).setDepth(D + 2);
      if (l.width > INTRO_CARD.w - 120) l.setScale((INTRO_CARD.w - 120) / l.width);
      objs.push(l);
      if (pic) {
        const img = this.add.image(l.x - l.displayWidth / 2 - 34, y, pic).setDepth(D + 2).setDisplaySize(60, 60);
        const sc = img.scale;
        img.setScale(0);
        this.tweens.add({ targets: img, scale: sc, duration: 360, delay: 200 + i * 120, ease: 'Back.easeOut' });
        objs.push(img);
      }
    });
    // the farm comes alive: a dawn light; the hearts and the day badge already show
    this.card = objs;
    this.sfx('dayStart', { volume: 0.6, exact: true });
    const go = () => {
      if (this.phase !== 'intro' || !this.scene.isActive()) return;
      this.clearCard();
      this.phase = 'play';
      const day = this.sim.day;
      if (day === 1) {
        // desktop, once: the keys along the bottom; the day's hints go under the HUD meanwhile
        this.keyHint = showKeyHelp(this, { bottom: 18 });
        if (this.keyHint) this.keyHintT = 11;
        this.showHint('h_plant');
      }
      if (day === 3) this.showHint('h_seed');
    };
    this.cardKeys = [go];
    this.time.delayedCall(2600, go);
  }

  private showSummary(): void {
    this.phase = 'summary';
    this.keyHint?.close();
    this.keyHint = null;
    this.clearCard();
    this.hideHint();
    this.prompt.hide();
    this.orders.clear();
    const sim = this.sim, st = sim.stats;
    this.hud.setLives(sim.hearts, sim.tune.hearts);
    this.setScore(sim.score);
    this.view.farmer.act('emote-yes', 1);
    const { width, height } = this.scale;
    const D = UI_DEPTH, cx = width / 2;
    const top = Math.round(height / 2 + 26 - SUMMARY.h / 2);
    const dim = this.add.rectangle(0, 0, width, height, 0x10200a, 0.35).setOrigin(0).setDepth(D).setInteractive();
    const g = themeCard(this, cx, top + SUMMARY.h / 2, SUMMARY.w, SUMMARY.h).setDepth(D + 1);
    const objs: Phaser.GameObjects.GameObject[] = [dim, g];
    objs.push(new FmtLine(this, cx, top + 72, SCR.SUM_TITLE).set('dayDone', { n: sim.day }).setDepth(D + 2));
    const V = SCR.VALUE_COLORS;
    const rows: [string, string, string][] = [
      ['r_filled', String(st.filled), st.filled ? V.good : V.plain],
      ['r_missed', String(st.missed), st.missed ? V.bad : V.plain],
      ['r_shooed', String(st.shooed), V.plain],
      ['r_earned', '+' + st.earned, V.gold],
    ];
    rows.forEach(([k, v, col], i) => {
      const y = top + 150 + i * 56;
      const l = themeLabel(this, cx - 370, y, t(k), SCR.SUM_ROW).setDepth(D + 2);
      l.setOrigin(0, l.originY);
      if (l.width > 300) l.setScale(300 / l.width);
      objs.push(l, new GlyphText(this, cx - 10, y, v, SCR.sumValue(col), 1).setDepth(D + 2));
      const ln = this.add.graphics().setDepth(D + 2);
      ln.lineStyle(1.5, 0x8a6a3a, 0.25).lineBetween(cx - 370, y + 26, cx - 10, y + 26);
      objs.push(ln);
    });
    // the season so far: the score and the three star marks on a bar
    const rx = cx + 200;
    const sl = themeLabel(this, rx, top + 150, t('seasonSoFar'), SCR.SUM_ROW).setDepth(D + 2);
    objs.push(sl, new GlyphText(this, rx, top + 204, String(sim.score), SCR.sumValue(V.gold), 0.5).setDepth(D + 2));
    objs.push(...this.starBar(rx, top + 280, 320, D + 2));
    if (st.perfect) {
      const pl = themeLabel(this, cx, top + 380, t('perfect', { n: st.bonus }), SCR.PERFECT).setDepth(D + 2);
      if (pl.width > SUMMARY.w - 80) pl.setScale((SUMMARY.w - 80) / pl.width);
      objs.push(pl);
      this.time.delayedCall(500, () => { if (pl.active) { burst(this, cx, top + 380, [0xffcf3f, 0xff6a8a, 0xffffff], 22, 300); this.sfx('star'); } });
    }
    const btn = new SkinButton(this, cx, top + SUMMARY.h - 70, t('toShop'), () => this.showShop(),
      { width: SCR.RESULT_BTN.w, height: SCR.RESULT_BTN.h, size: SCR.BTN_SIZE, color: MEADOW, baked: true }).setDepth(D + 3);
    objs.push(btn);
    this.card = objs;
    this.cardKeys = [() => this.showShop()];
    this.sfx('fanfare', { volume: 0.55, exact: true });
    this.walletChip.setText(String(sim.coins));
  }

  /** A bar from 0 to past the three-star mark, filled to the score, a star on each mark. */
  private starBar(x: number, y: number, w: number, depth: number): Phaser.GameObjects.GameObject[] {
    const sim = this.sim, marks = sim.tune.stars, max = marks[2] * 1.08;
    const g = this.add.graphics().setDepth(depth);
    g.fillStyle(0x6a4a2a, 0.25).fillRoundedRect(x - w / 2, y - 9, w, 18, 9);
    const f = Math.min(1, sim.score / max);
    if (f > 0) g.fillStyle(0x5fbf3a, 1).fillRoundedRect(x - w / 2, y - 9, Math.max(18, w * f), 18, 9);
    g.lineStyle(2, 0x4a2c14, 0.6).strokeRoundedRect(x - w / 2, y - 9, w, 18, 9);
    marks.forEach((m) => drawStar(g, x - w / 2 + (w * m) / max, y, 17, sim.score >= m));
    return [g];
  }

  private showShop(): void {
    if (this.phase !== 'summary') return;
    this.phase = 'shop';
    this.clearCard();
    this.focus = this.sim.shopList().length;
    this.renderShop();
  }

  private renderShop(): void {
    for (const o of this.card) o.destroy();
    this.card = [];
    const sim = this.sim;
    const { width, height } = this.scale;
    const D = UI_DEPTH;
    const list = sim.shopList();
    const R = SHOP.row;
    const panelH = shopH(list.length);
    // the board in a container fitted between the HUD row and the bottom, left of nothing: the
    // shop covers the order cards (there are none between days)
    const root = this.add.container(width / 2, (90 + height) / 2).setDepth(D + 1);
    root.setScale(Math.min(1, (height - 90 - 8) / panelH));
    this.shopRoot = root;
    const dim = this.add.rectangle(0, 0, width, height, 0x10200a, 0.45).setOrigin(0).setDepth(D).setInteractive();
    const objs: Phaser.GameObjects.GameObject[] = [dim, root];
    const top = -panelH / 2;
    root.add(skinImage(this, 0, 0, 'board', SHOP_W, panelH, 'up', WOOD));
    root.add(themeLabel(this, 0, top + 38, t('shopTitle'), SCR.SHOP_TITLE));
    // the wallet under the title
    const wl = themeLabel(this, 0, top + 76, t('wallet') + ':', SCR.WALLET);
    const wn = new GlyphText(this, 0, top + 76, String(sim.coins), SCR.WALLET, 0);
    const ww = 30 + 8 + wl.width + 8 + wn.textWidth, wx = -ww / 2;
    root.add(this.add.image(wx + 15, top + 76, ICON.coin).setDisplaySize(30, 30));
    wl.setOrigin(0, wl.originY).setX(wx + 38);
    wn.setX(wx + 38 + wl.width + 8);
    root.add([wl, wn]);
    const actions: (() => void)[] = [];
    const showKeys = !this.touch || this.keyboardUsed;
    list.forEach((id, i) => {
      const col = i % SHOP.cols, row = Math.floor(i / SHOP.cols);
      const x = -SHOP_W / 2 + SHOP.padX + col * (R.w + SHOP.gap), y = top + SHOP.head + row * (R.h + 10);
      const cost = sim.upgradeCost(id);
      const lv = sim.levels[id];
      const max = UPGRADES.find((u) => u.id === id)!.cost.length;
      const can = cost !== null && cost <= sim.coins;
      root.add(skinImage(this, x + R.w / 2, y + R.h / 2, 'plate', R.w, R.h, this.focus === i ? 'on' : 'up', SCR.ROW_COLOR));
      root.add(this.add.image(x + 48, y + R.h / 2, upgradeThumb(id)).setDisplaySize(80, 80));
      const name = themeLabel(this, x + 96, y + 24, t('u_' + id), SCR.ROW_NAME);
      name.setOrigin(0, name.originY);
      if (name.width > R.w - 108) name.setScale((R.w - 108) / name.width);
      const desc = themeLabel(this, x + 96, y + 52, t('d_' + id), SCR.ROW_DESC);
      desc.setOrigin(0, desc.originY);
      if (desc.width > R.w - 108) desc.setScale((R.w - 108) / desc.width);
      root.add([name, desc]);
      const pips = this.add.graphics();
      for (let k = 0; k < max; k++) pips.fillStyle(k < lv ? 0x9dff7a : 0xfff7ee, k < lv ? 1 : 0.45).fillRoundedRect(x + 96 + k * 24, y + 82, 18, 8, 4).lineStyle(1.5, 0x10200a, 0.9).strokeRoundedRect(x + 96 + k * 24, y + 82, 18, 8, 4);
      root.add(pips);
      const pw = SCR.PRICE.w, px = x + R.w - pw / 2 - 12, py = y + R.h - 28;
      const pc = cost === null ? SCR.PRICE_COLOR.max : can ? SCR.PRICE_COLOR.can : SCR.PRICE_COLOR.poor;
      root.add(skinImage(this, px, py, 'plate', pw, SCR.PRICE.h, 'up', pc));
      if (cost !== null) {
        root.add(this.add.image(px - pw / 2 + 22, py - 2, ICON.coin).setDisplaySize(24, 24));
        root.add(new GlyphText(this, px + 12, py - 2, String(cost), SCR.PRICE_STYLE));
      } else root.add(themeLabel(this, px, py - 2, t('maxed'), SCR.PRICE_STYLE));
      if (showKeys && i < 10) root.add(new GlyphText(this, x + 16, y + 14, String((i + 1) % 10), SCR.KEY_TAG));
      const buy = () => this.buy(id, x + R.w / 2, y + R.h / 2);
      const zone = this.add.zone(x + R.w / 2, y + R.h / 2, R.w, R.h).setInteractive({ useHandCursor: true });
      zone.on('pointerup', buy);
      zone.on('pointerover', (p: Phaser.Input.Pointer) => { if (!p.wasTouch && this.focus !== i) { this.focus = i; this.renderShop(); } });
      root.add(zone);
      actions.push(buy);
    });
    const rows = Math.ceil(list.length / SHOP.cols);
    const by = top + SHOP.head + rows * (R.h + 10) + SHOP.foot / 2 - 4;
    const next = () => this.nextDay();
    if (this.focus === list.length) {
      const ring = this.add.graphics();
      ring.lineStyle(5, 0xffcf3f, 1).strokeRoundedRect(-SCR.OPEN_BTN.w / 2 - 10, by - SCR.OPEN_BTN.h / 2 - 8, SCR.OPEN_BTN.w + 20, SCR.OPEN_BTN.h + 20, 24);
      root.add(ring);
    }
    const open = new KitButton(this, 0, by, { w: SCR.OPEN_BTN.w, h: SCR.OPEN_BTN.h, color: BARN }, next);
    open.addContent(new FmtLine(this, 0, 0, SCR.OPEN_LABEL).set('openDay', { n: sim.day + 1 }));
    root.add(open);
    actions.push(next);
    this.card = objs;
    this.cardKeys = actions;
  }

  private buy(id: UpgradeId, x: number, y: number): void {
    if (this.phase !== 'shop') return;
    const r = this.shopRoot;
    if (r?.active) { x = r.x + x * r.scaleX; y = r.y + y * r.scaleY; }
    if (this.sim.upgradeCost(id) === null) return;
    if (!this.sim.buy(id)) {
      this.sfx('error', { volume: 0.5 });
      pop(this, x, y, t('poor'), '#ff8a7a', 26);
      return;
    }
    this.sfx('buy', { volume: 0.7 });
    burst(this, x, y, [0xffcf3f, 0x9dff7a, 0xffffff], 22, 300);
    pop(this, x, y - 30, t('bought'), '#7dffa0', 30);
    this.walletChip.setText(String(this.sim.coins));
    this.renderShop();
  }

  private nextDay(): void {
    if (this.phase !== 'shop') return;
    this.clearCard();
    this.hideHint();
    this.startDay();
  }

  /** The season is over: its stars, then the result screen. */
  private showSeason(): void {
    this.phase = 'season';
    this.keyHint?.close();
    this.clearCard();
    this.hideHint();
    this.prompt.hide();
    const sim = this.sim;
    this.setScore(sim.score);
    const stars = sim.stars();
    const { width, height } = this.scale;
    const D = UI_DEPTH, cx = width / 2;
    const top = Math.round(height / 2 + 26 - SEASON.h / 2);
    const objs: Phaser.GameObjects.GameObject[] = [
      this.add.rectangle(0, 0, width, height, 0x10200a, 0.35).setOrigin(0).setDepth(D),
      themeCard(this, cx, top + SEASON.h / 2, SEASON.w, SEASON.h).setDepth(D + 1),
    ];
    const head = themeLabel(this, cx, top + 74, t('rank' + stars), SCR.SUM_TITLE).setDepth(D + 2);
    if (head.width > SEASON.w - 80) head.setScale((SEASON.w - 80) / head.width);
    objs.push(head);
    const sg = this.add.graphics().setDepth(D + 2);
    objs.push(sg);
    for (let k = 0; k < 3; k++) drawStar(sg, cx + (k - 1) * 130, top + 200, 52, false);
    for (let k = 0; k < stars; k++) {
      this.time.delayedCall(450 + k * 380, () => {
        if (!sg.active) return;
        const s = this.add.graphics().setDepth(D + 3);
        drawStar(s, 0, 0, 52, true);
        s.setPosition(cx + (k - 1) * 130, top + 200).setScale(2.4).setAlpha(0);
        this.tweens.add({ targets: s, scale: 1, alpha: 1, duration: 340, ease: 'Back.easeOut' });
        this.card.push(s);
        burst(this, cx + (k - 1) * 130, top + 200, [0xffcf3f, 0xffffff, 0x9dff7a], 16, 280);
        this.sfx('star', { rate: 1 + k * 0.12 });
      });
    }
    const tl = themeLabel(this, cx, top + 310, t('seasonTotal'), SCR.SUM_ROW).setDepth(D + 2);
    objs.push(tl, new GlyphText(this, cx, top + 360, String(sim.score), SCR.sumValue(SCR.VALUE_COLORS.gold), 0.5).setDepth(D + 2));
    if (stars < 3) {
      const goal = themeLabel(this, cx, top + 420, t('starGoal', { n: stars + 1, c: sim.tune.stars[stars] }), SCR.SUM_ROW).setDepth(D + 2).setAlpha(0.75);
      objs.push(goal);
    }
    this.card = objs;
    this.sfx('fanfare', { volume: 0.7, exact: true });
    this.view.farmer.act('emote-yes', 1);
    this.endGame({ win: true, title: t('seasonWin'), delay: 3400 + stars * 380 });
  }

  // ------------------------------------------------------------------ hints

  private showHint(key: string): void {
    if (this.seen.has(key) || this.hintQueue.includes(key)) return;
    if (this.hintT > 0) { this.hintQueue.push(key); return; }
    this.displayHint(key);
  }

  private displayHint(key: string): void {
    this.seen.add(key);
    storage.set(HINTS_KEY, [...this.seen]);
    const { width, height } = this.scale;
    // the button a hint means: its key on a keyboard, its icon on a touch screen
    const slot = /\{(use|swap|dog)\}/.exec(t(key))?.[1] as 'use' | 'swap' | 'dog' | undefined;
    const touchIcon: Record<string, TouchIcon> = { use: 'use', swap: 'swap', dog: 'ally' };
    const keys = !this.touch || this.keyboardUsed;
    let s = t(key, { use: keys ? t('k_use_key') : '', swap: keys ? t('k_swap_key') : '', dog: keys ? t('k_dog_key') : '' });
    if (!keys && slot) s = s.replace(/:\s*$/, '');
    const y = this.keyHintT > 0 ? 176 : height - 64;
    // touch: left of the right thumb's buttons
    const hx = this.touch ? width / 2 - 70 : width / 2;
    this.hint.setWordWrapWidth(this.touch ? 560 : 660);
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
    this.hintT = 5;
  }

  private hideHint(): void {
    this.hintT = 0;
    this.hintQueue = [];
    this.tweens.killTweensOf([this.hint, this.hintIcon]);
    this.hint.setAlpha(0);
    this.hintIcon.setAlpha(0);
  }

  private stepHint(dt: number): void {
    if (this.hintT <= 0) return;
    this.hintT -= dt;
    if (this.hintT <= 0) {
      this.tweens.add({ targets: [this.hint, this.hintIcon], alpha: 0, duration: 260 });
      const next = this.hintQueue.shift();
      if (next) this.time.delayedCall(320, () => { if (this.scene.isActive() && this.phase !== 'summary' && this.phase !== 'season') this.displayHint(next); });
    }
  }

  // ------------------------------------------------------------------ the loop

  updateGame(_time: number, delta: number): void {
    const dt = delta / 1000;
    this.time3 += dt;
    const sim = this.sim;
    let target: Target | null = null;
    if (this.phase === 'play') {
      if (this.keyHintT > 0) this.keyHintT -= dt;
      const inp = this.autopilot ? this.autopilot.update(dt) : this.readInput();
      sim.update(dt, inp);
      this.handleEvents(sim.events);
      sim.events.length = 0;
      if (this.phase === 'play' && sim.phase === 'day') {
        target = sim.player.busy > 0 ? null : sim.target();
        if (!this.warned && sim.dayLeft < 15) {
          this.warned = true;
          banner(this, t('closing'), SCR.BANNER.gold, 200);
          this.sfx('bell', { volume: 0.5 });
        }
      }
    } else this.readInput();
    const showTouch = this.phase === 'play';
    if (showTouch !== this.touchShown) {
      this.touchShown = showTouch;
      // (the stick's rings stay hidden until a finger is down)
      for (const o of this.touchUi) {
        // the stick's rings only show while a finger is down; the buttons' discs stop taking taps
        if (o instanceof Phaser.GameObjects.Arc) { if (!showTouch) o.setVisible(false); continue; }
        o.setVisible(showTouch);
        if (o instanceof Phaser.GameObjects.Container) for (const c of o.list) { const inp = (c as Phaser.GameObjects.Arc).input; if (inp) inp.enabled = showTouch; }
      }
    }
    this.placeCamera(dt);
    this.world.followSun(this.focusPt);
    this.view.update(dt, sim, target);
    this.animateFarm(dt);
    this.drawWorldUi(dt, target);
    this.updateHud(dt);
    this.stepHint(dt);
    this.denyT = Math.max(0, this.denyT - dt);
  }

  /** The windmill, the troughs and the light of the day. */
  private animateFarm(dt: number): void {
    const f = this.farm;
    f.blades.rotation[f.bladesAxis] += dt * 0.9;
    setFill(f.feedFill, this.sim.feed);
    setFill(f.waterFill, this.sim.trough);
    // the farmer behind the stall (seen from the camera) would vanish under its awning: fade it
    const pl = this.sim.player;
    const near = this.phase === 'play' && Math.hypot(pl.x - MARKET.x, pl.z - MARKET.z) < MARKET.r + 1.6 && pl.z < MARKET.z + 1.4;
    const op = f.stallTop[0].material as THREE.MeshLambertMaterial;
    const o = op.opacity + ((near ? 0.28 : 1) - op.opacity) * Math.min(1, dt * 8);
    for (const m of f.stallTop) { const mt = m.material as THREE.MeshLambertMaterial; mt.opacity = o; mt.depthWrite = o > 0.98; }
    const want = this.phase === 'play' ? this.sim.clock / this.sim.tune.dayLen : this.phase === 'intro' ? 0.02 : 0.97;
    this.lightT += (want - this.lightT) * Math.min(1, dt * (this.phase === 'play' ? 8 : 1.5));
    setDayLight(this.world.scene, this.light, this.lightT, this.focusPt);
  }

  /** The prompt over the target, bubbles over ready animals, thirsty plots, low troughs and visitors. */
  private drawWorldUi(dt: number, target: Target | null): void {
    const sim = this.sim;
    if (target && this.phase === 'play' && !this.autopilot) {
      const h = target.kind === 'plot' ? 1.3 : target.kind === 'animal' ? BEASTS[sim.animals[target.i].kind].h + 0.7 : target.kind === 'market' ? 3.4 : 2.4;
      const p = this.screen(target.x, h, target.z);
      const s = target.act === 'plant' ? t('p_plant', { seed: t('i_' + sim.seed) })
        : target.act === 'collect' ? t('p_collect_' + sim.animals[target.i].kind) : t('p_' + target.act);
      this.prompt.show(p.x, p.y - 26, s, target.ok, target.act === 'plant' ? itemThumb(sim.seed) : null, dt);
      if (target.act === 'sell') this.showHint('h_sell');
    } else this.prompt.hide();
    const b = this.bubbles;
    b.begin();
    if (this.phase === 'play') {
      const bob = Math.sin(this.time3 * 4) * 4;
      for (const a of sim.animals) {
        if (!a.ready || a.state === 'held' || (target?.kind === 'animal' && sim.animals[target.i] === a)) continue;
        const p = this.screen(a.x, BEASTS[a.kind].h + 0.75, a.z);
        b.put(p.x, p.y + bob, itemThumb(ANIMALS[a.kind].product), 0xffffff, 0.9);
      }
      for (const pl of sim.plots) {
        if (pl.state !== 'growing' || pl.water > 0.12 || (target?.kind === 'plot' && target.i === pl.i)) continue;
        const p = this.screen(pl.x, 1.1, pl.z);
        b.put(p.x, p.y + bob, ICON.drop, 0xdff4ff, 0.72);
      }
      const blink = 0.85 + Math.sin(this.time3 * 8) * 0.12;
      if (sim.feed < 0.25) { const p = this.screen(FEED_TROUGH.x, 1.6, FEED_TROUGH.z); b.put(p.x, p.y, ICON.hay, 0xfff2c0, blink); }
      if (sim.trough < 0.25) { const p = this.screen(WATER_TROUGH.x, 1.6, WATER_TROUGH.z); b.put(p.x, p.y, ICON.drop, 0xdff4ff, blink); }
      for (const v of sim.visitors) {
        if (v.state !== 'nibble' && v.state !== 'in') continue;
        const p = this.screen(v.x, (v.kind === 'fox' ? 0.9 : 2.0) + 0.5, v.z);
        b.put(p.x, p.y + bob, ICON.alert, 0xffe0d8, v.state === 'nibble' ? blink : 0.75);
      }
    }
    b.end();
  }

  private bumpChip(c: HudChip): void {
    this.tweens.killTweensOf(c);
    c.setScale(1.2);
    this.tweens.add({ targets: c, scale: 1, duration: 220, ease: 'Back.easeOut' });
  }

  private updateHud(dt: number): void {
    const sim = this.sim, h = this.hud, a = this.hudAt;
    // row one: the wallet after the score, the clock after the day badge
    const wx = h.scoreChip.right + HUD_GAP;
    if (wx !== a.wallet) { a.wallet = wx; this.walletChip.setAnchor(wx, HUD_ROW_Y, 'left'); }
    const cx = (h.levelChip.visible ? h.levelChip : h.centerChip).right + HUD_GAP;
    if (cx !== a.clock) { a.clock = cx; this.clockChip.setAnchor(cx, HUD_ROW_Y, 'left'); }
    if (this.shownWallet !== sim.coins && this.phase !== 'play') { this.shownWallet = sim.coins; this.walletChip.setText(String(sim.coins)); }
    // the clock: 06:00 to 18:00 over the day
    const minutes = Math.min(1, sim.clock / sim.tune.dayLen) * 12 * 60;
    const hh = 6 + Math.floor(minutes / 60), mm = Math.floor((minutes % 60) / 10) * 10;
    this.clockChip.setText(`${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`);
    this.clockChip.setTextColor(this.phase === 'play' && sim.dayLeft < 15 ? '#ffb070' : '#ffffff');
    // row two: the can, the seed, the basket and the hay
    this.canChip.setText(`${sim.water}/${sim.canCap}`);
    const dry = sim.water === 0;
    if ((this.canChip.icon?.texture.key === ICON.drop) === dry) this.canChip.setIcon(dry ? ICON.dropEmpty : ICON.drop, undefined, 28);
    this.canChip.setTextColor(dry ? '#ff9a8a' : '#ffffff');
    if (this.seedChip.icon?.texture.key !== itemThumb(sim.seed)) { this.seedChip.setIcon(itemThumb(sim.seed), undefined, 40); this.seedChip.setText(t('i_' + sim.seed)); }
    const bk = sim.basket.join(',') + '/' + sim.basketCap;
    if (bk !== this.basketKey) {
      this.basketKey = bk;
      const imgs = sim.basket.map((it) => this.add.image(0, 0, itemThumb(it)).setDisplaySize(30, 30).setScrollFactor(0).setData('chipWidth', 22));
      this.basketChip.setText(`${sim.basket.length}/${sim.basketCap}`);
      this.basketChip.setItems(imgs);
      for (const o of this.basketImgs) o.destroy();
      this.basketImgs = imgs;
      this.basketChip.setTextColor(sim.basket.length >= sim.basketCap ? '#ffb070' : '#ffffff');
    }
    // the carried things hide under the shop's board
    const carry = this.phase !== 'shop';
    this.canChip.setVisible(carry);
    this.seedChip.setVisible(carry);
    this.basketChip.setVisible(carry);
    this.hayChip.setVisible(carry && sim.hay);
    const row2 = `${this.canChip.chipWidth}|${this.seedChip.chipWidth}|${this.basketChip.chipWidth}`;
    if (row2 !== a.row2) {
      a.row2 = row2;
      let x = HUD_MARGIN;
      for (const c of [this.canChip, this.seedChip, this.basketChip, this.hayChip]) { c.setAnchor(x, HUD_ROW2_Y, 'left'); x = c.right + HUD_GAP; }
      this.seedChip.setSize(this.seedChip.chipWidth, 44);
      (this.seedChip.input?.hitArea as Phaser.Geom.Rectangle | undefined)?.setTo(0, -22, this.seedChip.chipWidth, 44);
    }
    this.orders.sync(sim.orders, this.time3, dt);
    this.dogFace?.setAvailable(sim.dogReady() || this.phase !== 'play');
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
          this.showHint('h_water');
          if (sim.day === 1) this.showHint('h_seed');
          break;
        }
        case 'water':
          view.water(PLOTS[ev.plot]);
          farmer.act('interact-right', 1.8);
          this.sfx('water', { volume: 0.5 });
          break;
        case 'sprinkle':
          view.sprinkle(ev.plots);
          this.sfx('water', { volume: 0.2, rate: 1.3 });
          break;
        case 'harvest': {
          const p = PLOTS[ev.plot];
          fx.spark(p.x, 0.6, p.z, 0xffe27a, 12, 1.4, 2);
          fx.puff(p.x, 0.2, p.z, 0x9ad04a, 6, { speed: 0.8, size: 0.08 });
          farmer.act('pick-up', 1.8);
          this.flyItem(ev.item, this.plotScreen(ev.plot));
          this.sfx('harvest', { volume: 0.55, rate: 0.95 + Math.random() * 0.15 });
          this.showHint('h_market');
          break;
        }
        case 'clear': {
          const p = PLOTS[ev.plot];
          fx.puff(p.x, 0.2, p.z, 0x8a7a50, 10, { speed: 0.9, size: 0.1 });
          farmer.act('interact-right', 1.8);
          this.sfx('plant', { volume: 0.45, rate: 0.75 });
          break;
        }
        case 'wilt': {
          const p = PLOTS[ev.plot];
          fx.puff(p.x, 0.4, p.z, 0x9a8a6a, 8, { speed: 0.4, size: 0.1, up: 0.5 });
          const s = this.plotScreen(ev.plot);
          pop(this, s.x, s.y - 20, t('wiltPop'), '#e0c090', 26);
          this.sfx('wilt', { volume: 0.4 });
          this.showHint('h_wilt');
          break;
        }
        case 'ripe': {
          const p = PLOTS[ev.plot];
          fx.spark(p.x, 0.7, p.z, 0xb8ff6a, 8, 0.8, 1.6);
          fx.ring(p.x, 0.12, p.z, 0xb8ff6a, 1.1, 0.5);
          this.sfx('ripe', { volume: 0.18, rate: 1 + Math.random() * 0.2 });
          break;
        }
        case 'refill':
          fx.spark(WELL.x, 1.2, WELL.z - 0.6, 0x7fd0ff, 14, 1.2, 1.8);
          farmer.act('interact-right', 1.6);
          this.sfx('water', { volume: 0.55, rate: 0.8 });
          this.bumpChip(this.canChip);
          break;
        case 'hay':
          fx.puff(SILO.x, 0.9, SILO.z, 0xe6c35a, 10, { speed: 0.8, size: 0.08 });
          farmer.act('pick-up', 1.8);
          this.sfx('hay', { volume: 0.5 });
          break;
        case 'feed':
          fx.puff(FEED_TROUGH.x, 0.7, FEED_TROUGH.z, 0xe6c35a, 14, { speed: 1, size: 0.09 });
          farmer.act('interact-right', 1.6);
          this.sfx('hay', { volume: 0.5, rate: 1.2 });
          for (const a of sim.animals) view.animalRig(a.id)?.hop();
          break;
        case 'troughWater':
          fx.spark(WATER_TROUGH.x, 0.8, WATER_TROUGH.z, 0x7fd0ff, 16, 1.2, 1.6);
          farmer.act('interact-right', 1.6);
          this.sfx('water', { volume: 0.5, rate: 0.9 });
          this.bumpChip(this.canChip);
          break;
        case 'collect': {
          const a = sim.animals.find((q) => q.id === ev.animal);
          if (!a) break;
          const col = ev.item === 'milk' ? 0xffffff : ev.item === 'wool' ? 0xf6f0e2 : 0x6a4a2a;
          fx.puff(a.x, 0.8, a.z, col, 12, { speed: 1.1, size: 0.11, up: 1.2 });
          fx.spark(a.x, 1.2, a.z, 0xffe27a, 8, 1, 1.6);
          view.animalRig(a.id)?.hop();
          farmer.act('interact-right', 1.6);
          const s = this.screen(a.x, BEASTS[a.kind].h, a.z);
          for (let k = 0; k < ev.n; k++) this.time.delayedCall(k * 120, () => this.flyItem(ev.item, s));
          if (ev.n > 1) pop(this, s.x, s.y - 30, t('doublePop'), '#7dffa0', 28);
          this.sfx('collect', { volume: 0.55 });
          break;
        }
        case 'ready':
          this.sfx('ripe', { volume: 0.2, rate: 0.8 });
          if (sim.animals.find((a) => a.id === ev.animal)?.kind === 'cow') this.showHint('h_cow');
          break;
        case 'deliver': {
          const s = this.screen(MARKET.x, 2.2, MARKET.z);
          farmer.act('interact-right', 1.6);
          fx.spark(MARKET.x, 1.4, MARKET.z, 0xffe27a, 10, 1.2, 1.6);
          this.flyFrom(this.basketChip, s, ev.n);
          this.sfx('deliver', { volume: 0.5 });
          this.orders.pulse();
          break;
        }
        case 'sell': {
          const s = this.screen(MARKET.x, 2.4, MARKET.z);
          pop(this, s.x, s.y - 30, t('soldPop', { n: ev.coins }), 'gold', 28);
          this.flyCoins(s.x, s.y, Math.min(6, 1 + ev.n));
          farmer.act('interact-right', 1.6);
          this.sfx('coin', { volume: 0.5 });
          break;
        }
        case 'orderDone': {
          const at = this.orders.pos(ev.id) ?? { x: this.scale.width - 140, y: 140 };
          this.orders.remove(ev.id, true);
          pop(this, at.x, at.y, '+' + ev.reward, 'gold', 38);
          if (ev.quick) pop(this, at.x, at.y + 40, t('quick'), '#9fe3ff', 28);
          this.flyCoins(at.x, at.y, Math.min(9, 3 + Math.round(ev.reward / 20)));
          fx.ring(MARKET.x, 0.1, MARKET.z, 0xffe27a, 2.2, 0.6);
          fx.spark(MARKET.x, 2, MARKET.z, 0xffe27a, 20, 2, 2.4);
          this.setScore(sim.score);
          this.sfx(ev.reward >= 60 ? 'coins' : 'coin', { volume: 0.6 });
          this.camKick.add(new THREE.Vector3(0, -0.15, -0.2));
          farmer.act('emote-yes', 1.4);
          break;
        }
        case 'orderNew':
          this.sfx('order', { volume: 0.45 });
          if (sim.day === 1) this.showHint('h_market');
          break;
        case 'orderMissed': {
          const at = this.orders.pos(ev.id) ?? { x: this.scale.width - 140, y: 140 };
          this.orders.remove(ev.id, false);
          pop(this, at.x - 60, at.y, t('missedPop'), '#ff8a7a', 32);
          this.hud.setLives(sim.hearts, sim.tune.hearts);
          shake(this, 0.008, 260);
          this.sfx('miss', { volume: 0.65 });
          farmer.act('emote-no', 1.4);
          break;
        }
        case 'visitor':
          this.sfx('alert', { volume: 0.4 });
          this.showHint(ev.kind === 'fox' ? 'h_fox' : 'h_deer');
          break;
        case 'shoo': {
          const s = this.screen(ev.x, 1.2, ev.z);
          pop(this, s.x, s.y - 20, t('shooPop', { n: 5 }), 'gold', 28);
          fx.puff(ev.x, 0.3, ev.z, 0xc9a978, 12, { speed: 1.4, size: 0.12 });
          this.sfx('whoosh', { volume: 0.55 });
          if (ev.by === 'dog') { this.view.dog.hop(); this.sfx('bark', { volume: 0.4 }); }
          this.setScore(sim.score);
          this.walletChip.setText(String(sim.coins));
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
          if (ev.go) { pop(this, s.x, s.y - 20, t('dogGo'), '#ffe27a', 28); this.sfx('bark', { volume: 0.5 }); }
          else { pop(this, s.x, s.y - 20, t('dogNo'), '#ffd0c0', 24, true); this.sfx('error', { volume: 0.3 }); }
          break;
        }
        case 'deny':
          if (this.denyT <= 0) { this.denyT = 0.4; this.sfx('error', { volume: 0.35 }); this.prompt.deny(); }
          break;
        case 'arrive': {
          const s = this.screen(INNER.x0, 1.6, 2.1);
          if (sim.phase === 'day' || sim.day > 0) pop(this, s.x, s.y - 30, t('arrived', { name: t('a_' + ev.kind) }), '#7dffa0', 26, true);
          this.sfx('buy', { volume: 0.4 });
          break;
        }
        case 'dayEnd':
          this.prompt.hide();
          if (sim.phase === 'over' && sim.won) this.time.delayedCall(700, () => { if (this.scene.isActive()) this.showSeason(); });
          else this.time.delayedCall(700, () => { if (this.scene.isActive() && this.phase === 'play') this.showSummary(); });
          this.sfx('bell', { volume: 0.6 });
          break;
        case 'lost':
          this.lose();
          break;
      }
    }
    if (this.phase === 'play' && (sim.feed < 0.45 || sim.trough < 0.45)) this.showHint('h_trough');
    if (this.phase === 'play' && this.shownWallet !== sim.coins && !this.tweens.isTweening(this.walletChip)) {
      // the wallet counts up as the coins land (flyCoins); this catches anything else
      if (this.flying === 0) { this.shownWallet = sim.coins; this.walletChip.setText(String(sim.coins)); }
    }
  }

  private flying = 0;

  /** Coins fly from (x, y) to the wallet chip, which counts up as they land. */
  private flyCoins(x: number, y: number, n: number): void {
    const to = { x: this.walletChip.left + 24, y: HUD_ROW_Y };
    this.flying++;
    for (let i = 0; i < n; i++) {
      const coin = this.add.image(x + (Math.random() - 0.5) * 40, y + (Math.random() - 0.5) * 30, ICON.coin).setDisplaySize(30, 30).setDepth(UI_DEPTH + 5);
      this.tweens.add({
        targets: coin, x: to.x, y: to.y, duration: 520 + i * 60, delay: i * 50, ease: 'Cubic.easeIn',
        onComplete: () => {
          coin.destroy();
          if (i === n - 1) {
            this.flying = Math.max(0, this.flying - 1);
            this.shownWallet = this.sim.coins;
            this.walletChip.setText(String(this.sim.coins));
            this.bumpChip(this.walletChip);
          }
        },
      });
    }
  }

  /** A harvested or collected item flies into the basket chip. */
  private flyItem(item: ItemId, from: { x: number; y: number }): void {
    const img = this.add.image(from.x, from.y, itemThumb(item)).setDisplaySize(56, 56).setDepth(UI_DEPTH + 5);
    const sc = img.scale;
    this.tweens.add({ targets: img, scale: sc * 1.3, duration: 140, yoyo: true });
    this.tweens.add({
      targets: img, x: this.basketChip.left + 30, y: HUD_ROW2_Y, scale: sc * 0.5, duration: 520, delay: 120, ease: 'Cubic.easeIn',
      onComplete: () => { img.destroy(); this.bumpChip(this.basketChip); },
    });
  }

  /** Items leave the basket for the stall. */
  private flyFrom(chip: HudChip, to: { x: number; y: number }, count: number): void {
    const n = Math.max(1, Math.min(4, count));
    for (let i = 0; i < n; i++) {
      const img = this.add.image(chip.left + 40 + i * 20, HUD_ROW2_Y, ICON.basket).setDisplaySize(30, 30).setDepth(UI_DEPTH + 5);
      this.tweens.add({ targets: img, x: to.x, y: to.y, alpha: 0.2, duration: 460, delay: i * 70, ease: 'Cubic.easeIn', onComplete: () => img.destroy() });
    }
  }

  // ------------------------------------------------------------------ the end

  private lose(): void {
    if (this.ended) return;
    this.ended = true;
    this.hideHint();
    this.prompt.hide();
    this.keyHint?.close();
    banner(this, t('daysFarmed', { n: this.sim.day }), SCR.BANNER.red, 220);
    this.view.farmer.act('emote-no', 1);
    shake(this, 0.014, 400);
    this.sfx('lose', { volume: 0.7, exact: true });
    this.setScore(this.sim.score);
    this.endGame({ title: t('lostTrust'), delay: 1500 });
  }

  /** Rewarded continue (src/core/ads.ts): two hearts back and the day goes on. */
  revive(): void {
    const sim = this.sim;
    sim.hearts = Math.min(sim.tune.hearts, 2);
    sim.phase = 'day';
    sim.won = false;
    this.ended = false;
    this.phase = 'play';
    this.hud.setLives(sim.hearts, sim.tune.hearts);
    banner(this, t('revived'), SCR.BANNER.green, 200);
  }

  // ------------------------------------------------------------------ test hooks

  /**
   * Jumps to the start of day `n` (screenshots, the finale): the days before close at once, each
   * paying `perDay` coins, which the autopilot spends in the shop.
   */
  testDay(n: number, perDay = 160): void {
    const sim = this.sim;
    this.clearCard();
    this.orders.clear();
    const bot = new Bot(sim);
    while (sim.day < n - 1) {
      if (sim.phase !== 'day') sim.startDay();
      sim.orders = [];
      sim.clock = sim.tune.dayLen;
      sim.update(0.001);
      sim.coins += perDay;
      sim.score += perDay;
      bot.shop();
    }
    sim.events.length = 0;
    this.setScore(sim.score);
    this.phase = 'shop';
    this.nextDay();
  }

  /** Starts the day at once (skips the intro card). */
  skipIntro(): void { if (this.phase === 'intro') this.cardKeys[0]?.(); }

  /** Lets the autopilot play (or stop). */
  auto(on = true, reaction = 0.3): void { this.autopilot = on ? new Bot(this.sim, reaction) : null; }

  /** Runs the day forward with the autopilot (headless screenshots of a busy farm). */
  fastForward(seconds: number): void {
    this.autopilot ??= new Bot(this.sim, 0.3);
    this.skipIntro();
    const step = 1 / 30;
    for (let s = 0; s < seconds && this.phase === 'play' && this.sim.phase === 'day'; s += step) {
      this.sim.update(step, this.autopilot.update(step));
      this.handleEvents(this.sim.events);
      this.sim.events.length = 0;
      this.view.update(step, this.sim, null);
    }
  }

  /** Ends camera moves at once (screenshots). */
  settle(): void { this.placeCamera(0, true); this.camKick.set(0, 0, 0); }

  /** Draw calls of the last rendered frame. */
  drawCalls(): number { return this.world.renderer.info.render.calls; }

  /** The market's value of what the basket holds (tests). */
  basketValue(): number { return this.sim.basket.reduce((s, it) => s + ITEM_VALUE[it], 0); }
}

