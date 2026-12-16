// Apex Cup's between-race screens: the race result, the garage and the cup standings. Phaser UI
// over the frozen 3D circuit, playable by touch (big buttons) and keys (arrows to choose, Enter /
// Space to press). They wear the menu theme (theme.ts): the white pit board as the card, the
// livery buttons and boards, labels in Racing Sans One. Every face, card and fixed line is painted
// in Boot under the Ayvago intro (`prebakePanels`, the theme's `prebake`), and the changing numbers
// (times, prices, cash, stock) are set from painted glyphs, so opening a screen only places images.
// Adaptive: landscape shows the garage's four boards in a row on a wide card; portrait (phones)
// two by two on a tall one. The garage's VEHICLE button opens the vehicle choice (VehiclePanel):
// five tiles with a picture of each Car Kit vehicle (rendered offline, render-cars.mjs).
import { Phaser, t, loc, getLang, isLandscape, playSfx, themeCard, labelTexture, skinTexture, type LabelStyle, labelAt, fitWidth, GlyphText, Para, KitButton, bakeButton, bakePara, glyphAtlas, labelWidth } from '@core';
import { money, ordinal, clock } from './strings';
import { TRACKS, CUPS } from './tracks';
import { UPGRADES, SUPPLIES, MAX_LEVEL, TUNING, upgradePrice, supplyPrice, type Upgrade, type Supply, type Tuning } from './campaign';
import { VEHICLES, iconKey, type CarModel, type VehicleId } from './vehicles';

// The dim backdrop sits under the HUD (score and hearts stay bright); the panel over the touch
// controls (9500) and under the pause button (9600).
const DIM_DEPTH = 8000;
const DEPTH = 9550;

class Panel {
  readonly root: Phaser.GameObjects.Container;
  private dim: Phaser.GameObjects.Rectangle;
  private keyHandler: (e: KeyboardEvent) => void;
  private armed = false;
  closed = false;

  /** `quick`: one screen of the garage follows another (the dim stays, no zoom in). */
  constructor(protected scene: Phaser.Scene, onKey: (code: string) => void, quick = false) {
    const { width, height } = scene.scale;
    this.root = scene.add.container(0, 0).setDepth(DEPTH).setScrollFactor(0);
    this.dim = scene.add.rectangle(0, 0, width, height, 0x0a0c12, 0.5).setOrigin(0).setDepth(DIM_DEPTH).setScrollFactor(0).setInteractive();
    if (!quick) {
      this.dim.setAlpha(0);
      scene.tweens.add({ targets: this.dim, alpha: 1, duration: 220 });
      this.root.setScale(0.96);
      this.root.setPosition((width / 2) * 0.04, (height / 2) * 0.04);
      scene.tweens.add({ targets: this.root, scale: 1, x: 0, y: 0, duration: 220, ease: 'Back.easeOut' });
    }
    scene.time.delayedCall(quick ? 200 : 350, () => (this.armed = true));
    this.keyHandler = (e: KeyboardEvent) => {
      if (!this.armed || this.closed || e.repeat || !this.scene.scene.isActive()) return;
      onKey(e.code);
    };
    scene.input.keyboard?.on('keydown', this.keyHandler);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.closed = true;
      scene.input.keyboard?.off('keydown', this.keyHandler);
    });
  }

  /** Closes the panel: a short fade, or at once (`instant`) when another panel takes its place. */
  close(instant = false): void {
    if (this.closed) return;
    this.closed = true;
    this.scene.input.keyboard?.off('keydown', this.keyHandler);
    if (instant) {
      this.scene.tweens.killTweensOf([this.root, this.dim, ...this.root.list]);
      this.root.destroy();
      this.dim.destroy();
      return;
    }
    this.scene.tweens.add({
      targets: [this.root, this.dim], alpha: 0, duration: 160,
      onComplete: () => { this.root.destroy(); this.dim.destroy(); },
    });
  }
}

// ------------------------------------------------------------------ sizes and styles

const CARDS = {
  landscape: { results: { w: 880, h: 580 }, garage: { w: 1180, h: 620 }, standings: { w: 820, h: 600 } },
  portrait: { results: { w: 690, h: 660 }, garage: { w: 690, h: 1120 }, standings: { w: 660, h: 720 } },
};
const cardsNow = () => CARDS[isLandscape() ? 'landscape' : 'portrait'];
/** The cards of this run's orientation (the theme's `cards` getter). */
export const panelCards = (): Array<{ w: number; h: number }> => [cardsNow().results, cardsNow().garage, cardsNow().standings];

const UP_W = 262, UP_H = 250;
const SUP = { landscape: { w: 460, h: 84 }, portrait: { w: 610, h: 84 } };
const supNow = () => SUP[isLandscape() ? 'landscape' : 'portrait'];
const BUY_W = 190, BUY_H = 62, SBUY_W = 150, SBUY_H = 58, CONT_W = 340, CONT_H = 84;
/** The garage's VEHICLE button; the vehicle tiles, their PICK buttons and the chosen tile's board. */
const VEH_W = 270, VT_W = 208, VT_H = 300, VB_W = 172, VB_H = 56;
const BLUE = 0x2f6fd6, CHOSEN = 0x1f6b3c;
const MONEY = '$0123456789,';
const GREEN = 0x2f9e55, RED = 0xe23b2e, DARK = 0x2c313b, YELLOW = 0xffd23f, INK = '#16181d';

const S = {
  title: { size: 44, fill: ['#fff6d0', '#ffd23f', '#ff7a1a'], stroke: INK } as LabelStyle,
  head: { size: 18, color: '#5a626e', stroke: null, shadow: false, body: true } as LabelStyle,
  place: { size: 30, color: INK, stroke: null, shadow: false } as LabelStyle,
  first: { size: 30, color: '#c22a1e', stroke: null, shadow: false } as LabelStyle,
  name: { size: 28, color: INK, stroke: null, shadow: false } as LabelStyle,
  you: { size: 28, color: '#c22a1e', stroke: null, shadow: false } as LabelStyle,
  time: { size: 26, color: '#2a2e35', stroke: null, shadow: false, body: true } as LabelStyle,
  prize: { size: 28, color: '#1f7a3a', stroke: null, shadow: false } as LabelStyle,
  zero: { size: 28, color: '#8a929c', stroke: null, shadow: false } as LabelStyle,
  pts: { size: 28, color: '#2f5fb5', stroke: null, shadow: false } as LabelStyle,
  line: { size: 24, color: '#2a2e35', stroke: null, shadow: false, body: true } as LabelStyle,
  cash: { size: 26, color: '#b0700a', stroke: null, shadow: false } as LabelStyle,
  total: { size: 32, color: '#1f7a3a', stroke: null, shadow: false } as LabelStyle,
  note: { size: 24, color: '#c22a1e', stroke: null, shadow: false } as LabelStyle,
  bank: { size: 30, color: '#1f7a3a', stroke: null, shadow: false } as LabelStyle,
  upName: { size: 28 } as LabelStyle,
  info: { size: 17, color: '#dfe3e8', stroke: null, shadow: false, body: true } as LabelStyle,
  supName: { size: 24 } as LabelStyle,
  stock: { size: 20, color: '#dfe3e8', stroke: null, shadow: false, body: true } as LabelStyle,
  hint: { size: 19, color: '#4a525c', stroke: null, shadow: false, body: true } as LabelStyle,
  sub: { size: 22, color: '#2a2e35', stroke: null, shadow: false, body: true } as LabelStyle,
  vehBtn: { size: 30 } as LabelStyle,
  btn: { size: 32 } as LabelStyle,
  price: { size: 26 } as LabelStyle,
  trophy: { size: 40, fill: ['#fff6d0', '#ffd23f', '#d9901a'], stroke: INK } as LabelStyle,
  bonus: { size: 28, color: '#1f7a3a', stroke: null, shadow: false } as LabelStyle,
};

const INFO_W = 228;
const UP_INFO: Record<Upgrade, string> = { engine: 'engineInfo', tyres: 'tyresInfo', turbo: 'turboInfo', body: 'bodyInfo' };
const SUP_NAME: Record<Supply, string> = { tyresNew: 'tyresNew', nitro: 'nitroBuy' };

/** Paints every face, card line and price the three screens show (the theme's prebake). */
export function prebakePanels(scene: Phaser.Scene): void {
  bakeButton(scene, 'button', CONT_W, CONT_H, GREEN, false, true);
  bakeButton(scene, 'button', BUY_W, BUY_H, GREEN, true, true);
  bakeButton(scene, 'button', SBUY_W, SBUY_H, GREEN, true, true);
  for (const k of ['cont', 'nextRace', 'retryRace']) labelTexture(scene, t(k), S.btn);
  // results
  labelTexture(scene, t('results'), S.title);
  for (const k of ['colTime', 'colPrize', 'colPts']) labelTexture(scene, t(k), S.head);
  for (let i = 1; i <= 4; i++) labelTexture(scene, ordinal(i), i === 1 ? S.first : S.place);
  labelTexture(scene, t('you'), S.you);
  for (const n of ['Kaan', 'Mila', 'Viktor']) labelTexture(scene, n, S.name);
  glyphAtlas(scene, S.time, '0123456789:.—');
  for (const s of [S.prize, S.zero, S.cash, S.total, S.bank]) glyphAtlas(scene, s, MONEY);
  glyphAtlas(scene, S.pts, '+0123456789');
  glyphAtlas(scene, S.bonus, '+0123456789');
  labelTexture(scene, t('coinsLine'), S.line); labelTexture(scene, t('earnedLine'), { ...S.line, size: 26 });
  for (const k of ['entryLost', 'lastEntry', 'outNote']) labelTexture(scene, t(k), S.note);
  // garage
  labelTexture(scene, t('garage'), S.title);
  labelTexture(scene, `${t('bank')}:`, S.bank);
  for (const tu of [TUNING.normal, TUNING.easy]) {
    for (const u of UPGRADES) for (let l = 0; l < MAX_LEVEL; l++) labelTexture(scene, money(upgradePrice(u, l, tu)), S.price);
    for (const s of SUPPLIES) labelTexture(scene, money(supplyPrice(s, tu)), S.price);
  }
  for (const u of UPGRADES) {
    labelTexture(scene, t(u), S.upName);
    bakePara(scene, t(UP_INFO[u]), S.info, INFO_W);
  }
  for (const s of SUPPLIES) labelTexture(scene, t(SUP_NAME[s]), S.supName);
  glyphAtlas(scene, S.stock, '0123456789/%');
  for (const k of ['wearLine', 'stockLine']) for (const part of t(k, { n: '\u0001', m: '\u0001' }).split('\u0001')) if (part.trim()) labelTexture(scene, part, S.stock);
  labelTexture(scene, t('maxed'), S.price);
  for (const tr of TRACKS) {
    const next = t('nextTrack', { name: loc(tr.name) });
    labelTexture(scene, next, S.hint);
    labelTexture(scene, t('garageHint') + '  ·  ' + next, S.hint);
  }
  // standings
  for (const c of CUPS) labelTexture(scene, t('standings', { cup: loc(c.name).toUpperCase() }), { ...S.title, size: 40 });
  for (let i = 1; i <= 4; i++) labelTexture(scene, t('trophy' + i), S.trophy);
  labelTexture(scene, t('cupBonus'), S.line);
  for (const c of CUPS) labelTexture(scene, t('nextCup', { cup: loc(c.name) }), S.hint);
  // the vehicle choice
  bakeButton(scene, 'button', VEH_W, CONT_H, BLUE, false, true);
  bakeButton(scene, 'button', VB_W, VB_H, GREEN, true, true);
  labelTexture(scene, t('vehicle'), S.vehBtn);
  labelTexture(scene, t('vehTitle'), S.title);
  labelTexture(scene, t('vehSub'), S.sub);
  labelTexture(scene, t('vehHint'), S.hint);
  for (const k of ['pick', 'picked']) labelTexture(scene, t(k), S.price);
  for (const v of VEHICLES) labelTexture(scene, t(v.name), S.upName);
  labelTexture(scene, t('done'), S.btn);
}

/** The garage's boards: dark carbon, plain and focused (a yellow rim). */
export const PANEL_PIECES = [
  { kind: 'board' as const, w: UP_W, h: UP_H, color: DARK, states: ['up', 'on'] as Array<'up' | 'on'> },
  { kind: 'board' as const, w: SUP.landscape.w, h: SUP.landscape.h, color: DARK, states: ['up', 'on'] as Array<'up' | 'on'> },
  { kind: 'board' as const, w: SUP.portrait.w, h: SUP.portrait.h, color: DARK, states: ['up', 'on'] as Array<'up' | 'on'> },
  { kind: 'board' as const, w: VT_W, h: VT_H, color: DARK, states: ['up', 'on'] as Array<'up' | 'on'> },
  { kind: 'board' as const, w: VT_W, h: VT_H, color: CHOSEN, states: ['up', 'on'] as Array<'up' | 'on'> },
];

function glyphs(scene: Phaser.Scene, x: number, y: number, s: string, o: LabelStyle, align: 0 | 0.5 | 1, chars = MONEY): GlyphText {
  return new GlyphText(scene, x, y, s, o, align, chars);
}

/** Things pop in from the left, one row after another. */
function slideIn(scene: Phaser.Scene, items: Phaser.GameObjects.GameObject[], i: number): void {
  for (const it of items) {
    const o = it as unknown as { x: number; alpha: number };
    const x0 = o.x;
    o.x = x0 - 40;
    o.alpha = 0;
    scene.tweens.add({ targets: it, x: x0, alpha: 1, duration: 260, delay: 160 + i * 110, ease: 'Back.easeOut' });
  }
}

/** A coloured car chip (the car's paint) beside a name. */
function carChip(scene: Phaser.Scene, x: number, y: number, color: number): Phaser.GameObjects.Graphics {
  return scene.add.graphics().fillStyle(color, 1).fillRoundedRect(x - 15, y - 15, 30, 30, 7)
    .lineStyle(2, 0x16181d, 0.85).strokeRoundedRect(x - 15, y - 15, 30, 30, 7);
}

// ------------------------------------------------------------------ results

export interface ResultRow {
  name: string;
  color: number;
  /** Seconds, or a negative number for "did not finish" (shown as a dash). */
  time: number;
  prize: number;
  pts: number;
  player: boolean;
}

export interface ResultInfo {
  rows: ResultRow[];
  coins: number;
  earned: number;
  note: string;
  button: string;
}

export class ResultsPanel extends Panel {
  constructor(scene: Phaser.Scene, info: ResultInfo, onContinue: () => void) {
    const go = () => {
      if (this.closed) return;
      this.close(true);
      onContinue();
    };
    super(scene, (code) => {
      if (code === 'Enter' || code === 'Space' || code === 'KeyZ') { playSfx(scene, 'ui-click'); go(); }
    });
    const land = isLandscape();
    const { w: W, h: H } = cardsNow().results, cx = scene.scale.width / 2, cy = land ? 392 : scene.scale.height / 2;
    const r = this.root;
    r.add(themeCard(scene, cx, cy, W, H));
    r.add(fitWidth(labelAt(scene, cx, cy - H / 2 + 58, t('results'), S.title), W - 80));
    const top = cy - H / 2 + 116;
    const col = land
      ? { place: cx - 390, chip: cx - 310, name: cx - 284, time: cx + 120, prize: cx + 290, pts: cx + 394 }
      : { place: cx - 310, chip: cx - 240, name: cx - 216, time: cx + 76, prize: cx + 222, pts: cx + 310 };
    r.add(labelAt(scene, col.time, top, t('colTime'), S.head, 1));
    r.add(labelAt(scene, col.prize, top, t('colPrize'), S.head, 1));
    r.add(labelAt(scene, col.pts, top, t('colPts'), S.head, 1));
    info.rows.forEach((row, i) => {
      const y = top + 46 + i * 52;
      if (row.player) r.add(scene.add.graphics().fillStyle(YELLOW, 0.32).fillRoundedRect(cx - W / 2 + 30, y - 23, W - 60, 46, 8));
      const place = labelAt(scene, col.place, y, ordinal(i + 1), i === 0 ? S.first : S.place, 0);
      const chip = carChip(scene, col.chip, y, row.color);
      const name = labelAt(scene, col.name, y, row.name, row.player ? S.you : S.name, 0);
      const room = col.time - 110 - col.name;
      if (name.displayWidth > room) name.setScale(room / name.width);
      const time = glyphs(scene, col.time, y, row.time >= 0 ? clock(row.time) : '—', S.time, 1, '0123456789:.—');
      const prize = glyphs(scene, col.prize, y, money(row.prize), row.prize ? S.prize : S.zero, 1);
      const pts = glyphs(scene, col.pts, y, row.pts ? '+' + row.pts : '0', row.pts ? S.pts : S.zero, 1, '+0123456789');
      const items = [place, chip, name, time, prize, pts];
      r.add(items);
      slideIn(scene, items, i);
    });
    const y2 = top + 46 + 4 * 52 + 8;
    r.add(labelAt(scene, col.place + 16, y2, t('coinsLine'), S.line, 0));
    r.add(glyphs(scene, col.prize, y2, money(info.coins), S.cash, 1));
    r.add(labelAt(scene, col.place + 16, y2 + 42, t('earnedLine'), { ...S.line, size: 26 }, 0));
    const total = glyphs(scene, col.prize, y2 + 42, money(info.earned), S.total, 1);
    r.add(total);
    scene.tweens.add({ targets: total, scale: { from: 1.5, to: 1 }, duration: 380, delay: 700, ease: 'Back.easeOut' });
    if (info.note) {
      const note = fitWidth(labelAt(scene, cx, y2 + 88, info.note, S.note), W - 70);
      r.add(note);
      scene.tweens.add({ targets: note, alpha: 0.45, duration: 520, yoyo: true, repeat: -1 });
    }
    const btn = new KitButton(scene, cx, cy + H / 2 - 56, { w: CONT_W, h: CONT_H, color: GREEN, label: info.button, style: S.btn, on: true }, go);
    r.add(btn);
  }
}

// ------------------------------------------------------------------ the garage

export interface GarageState {
  bank: number;
  levels: Record<Upgrade, number>;
  nitro: number;
  nitroCap: number;
  wear: number;
  nextTrack: string;
  tune: Tuning;
  touch: boolean;
}

/** The upgrade and supply icons, drawn with Phaser graphics round (0, 0). */
function drawIcon(g: Phaser.GameObjects.Graphics, k: Upgrade | Supply, s = 1): void {
  g.clear();
  const u = (v: number) => v * s;
  if (k === 'engine') {
    g.fillStyle(0xe23b2e).fillRoundedRect(u(-30), u(-14), u(60), u(36), u(8));
    g.fillStyle(0xff8a6b).fillRect(u(-22), u(-28), u(12), u(16)).fillRect(u(-6), u(-28), u(12), u(16)).fillRect(u(10), u(-28), u(12), u(16));
    g.fillStyle(0x2a2f45).fillCircle(0, u(4), u(9));
    g.lineStyle(3, 0xffffff, 0.8).strokeRoundedRect(u(-30), u(-14), u(60), u(36), u(8));
  } else if (k === 'tyres' || k === 'tyresNew') {
    g.fillStyle(0x23242a).fillCircle(0, 0, u(30));
    g.lineStyle(u(4), 0x55555f).strokeCircle(0, 0, u(23));
    g.fillStyle(k === 'tyres' ? 0xffd23f : 0xc9ced9).fillCircle(0, 0, u(12));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      g.fillStyle(0x4a4a55).fillCircle(Math.cos(a) * u(27), Math.sin(a) * u(27), u(3.5));
    }
  } else if (k === 'turbo') {
    g.fillStyle(0x6c7580).fillCircle(0, 0, u(26));
    g.lineStyle(u(3), 0xdfe3e8);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.beginPath(); g.arc(0, 0, u(18), a, a + 0.9); g.strokePath();
    }
    g.fillStyle(0x66d9ff).fillCircle(0, 0, u(8));
    g.fillStyle(0xffd23f).fillTriangle(u(20), u(-30), u(34), u(-30), u(27), u(-14));
  } else if (k === 'body') {
    g.fillStyle(0x2f6fd6).fillRoundedRect(u(-34), u(-12), u(68), u(24), u(8));
    g.fillStyle(0x9fd8ff).fillRoundedRect(u(-12), u(-22), u(26), u(12), u(4));
    g.fillStyle(0x23242a).fillCircle(u(-20), u(14), u(8)).fillCircle(u(20), u(14), u(8));
    g.lineStyle(u(4), 0xffffff, 0.9).strokeRoundedRect(u(-34), u(-12), u(68), u(24), u(8));
  } else if (k === 'nitro') {
    g.fillStyle(0xe8554f).fillRoundedRect(u(-16), u(-22), u(32), u(46), u(9));
    g.fillStyle(0x9aa3ad).fillRect(u(-7), u(-30), u(14), u(9));
    g.fillStyle(0xffd23f).fillTriangle(u(4), u(-14), u(-9), u(6), u(0), u(4)).fillTriangle(u(-4), u(16), u(9), u(-4), u(0), u(-2));
  }
}

type Focus = { kind: 'up'; i: number } | { kind: 'sup'; i: number } | { kind: 'go' } | { kind: 'veh' };
const LAST_SUP = SUPPLIES.length - 1;
const GO = 4 + SUPPLIES.length;
/** The VEHICLE button, left of GO RACE. */
const VEH = GO + 1;

export class GaragePanel extends Panel {
  /** 0..3 upgrades, 4..5 supplies, 6 GO. */
  private focus = GO;
  private ups: { frame: Phaser.GameObjects.Image; pips: Phaser.GameObjects.Graphics; buy: KitButton; x: number }[] = [];
  private sups: { frame: Phaser.GameObjects.Image; stockA: Phaser.GameObjects.Image | null; stock: GlyphText; stockB: Phaser.GameObjects.Image | null; buy: KitButton; x: number; y: number }[] = [];
  private next!: KitButton;
  private veh!: KitButton;
  private bankLabel!: Phaser.GameObjects.Image;
  private bankText!: GlyphText;
  private grid = !isLandscape();

  constructor(
    scene: Phaser.Scene, private state: GarageState, private onBuyUp: (u: Upgrade) => boolean, private onBuySup: (s: Supply) => boolean,
    private onNext: () => void, private onVehicle: () => void, vehicle: CarModel, quick = false,
  ) {
    super(scene, (code) => this.key(code), quick);
    if (quick) this.focus = VEH;
    const grid = this.grid;
    const { w: W, h: H } = cardsNow().garage;
    const cx = scene.scale.width / 2, cy = grid ? scene.scale.height / 2 + 20 : 392;
    const r = this.root;
    const top = cy - H / 2;
    r.add(themeCard(scene, cx, cy, W, H));
    r.add(labelAt(scene, cx, top + 46, t('garage'), S.title));
    this.bankLabel = labelAt(scene, cx, top + 88, `${t('bank')}:`, S.bank, 0);
    this.bankText = glyphs(scene, cx, top + 88, '', S.bank, 0);
    r.add([this.bankLabel, this.bankText]);
    UPGRADES.forEach((u, i) => {
      const x = grid ? cx + ((i % 2) - 0.5) * 300 : cx + (i - 1.5) * 280;
      const y = grid ? top + 254 + Math.floor(i / 2) * 280 : top + 252;
      const frame = scene.add.image(x, y + 7, '__DEFAULT');
      const icon = scene.add.graphics({ x, y: y - 86 });
      drawIcon(icon, u);
      const name = fitWidth(labelAt(scene, x, y - 44, t(u), S.upName), UP_W - 24);
      const info = new Para(scene, x, y - 26, t(UP_INFO[u]), S.info, INFO_W, 0.5, 20);
      const pips = scene.add.graphics({ x, y: y + 38 });
      const buy = new KitButton(scene, x, y + 84, { w: BUY_W, h: BUY_H, color: GREEN, style: S.price, tapWhenOff: true, sfx: null }, () => this.buyUp(i));
      r.add([frame, icon, name, info, pips, buy]);
      const zone = scene.add.zone(x, y, UP_W, UP_H).setInteractive();
      zone.on('pointerover', () => this.setFocus(i));
      r.addAt(zone, 1);
      this.ups.push({ frame, pips, buy, x });
      frame.setScale(0.9);
      scene.tweens.add({ targets: frame, scale: 1, duration: 260, delay: 60 * i, ease: 'Back.easeOut' });
    });
    const sp = supNow();
    SUPPLIES.forEach((s, i) => {
      const x = grid ? cx : cx + (i - (SUPPLIES.length - 1) / 2) * (sp.w + 24);
      const y = grid ? top + 748 + i * (sp.h + 24) : top + 430;
      const frame = scene.add.image(x, y + 4, '__DEFAULT');
      const icon = scene.add.graphics({ x: x - sp.w / 2 + 44, y });
      drawIcon(icon, s, 0.8);
      const nx = x - sp.w / 2 + 88;
      const name = labelAt(scene, nx, y - 15, t(SUP_NAME[s]), S.supName, 0);
      const room = sp.w - 88 - SBUY_W - 26;
      if (name.displayWidth > room) name.setScale(room / name.width);
      const stock = glyphs(scene, nx, y + 19, '', S.stock, 0, '0123456789/%');
      const bx = x + sp.w / 2 - SBUY_W / 2 - 14;
      const buy = new KitButton(scene, bx, y, { w: SBUY_W, h: SBUY_H, color: GREEN, style: S.price, tapWhenOff: true, sfx: null }, () => this.buySup(i));
      r.add([frame, icon, name, stock, buy]);
      const zone = scene.add.zone(x, y, sp.w, sp.h).setInteractive();
      zone.on('pointerover', () => this.setFocus(4 + i));
      r.addAt(zone, 1);
      this.sups.push({ frame, stockA: null, stock, stockB: null, buy, x: bx, y });
    });
    const hintY = cy + H / 2 - 112;
    r.add(fitWidth(labelAt(scene, cx, hintY, state.touch ? state.nextTrack : t('garageHint') + '  ·  ' + state.nextTrack, S.hint), W - 60));
    // GO RACE in the middle, the VEHICLE button (a picture of the player's car) to its left
    const by = cy + H / 2 - 56;
    const gx = grid ? cx + 130 : cx, vx = grid ? cx - 180 : cx - W / 2 + 40 + VEH_W / 2;
    this.next = new KitButton(scene, gx, by, { w: CONT_W, h: CONT_H, color: RED, label: t('nextRace'), style: S.btn }, () => this.go());
    this.next.on('pointerover', () => this.setFocus(GO));
    this.veh = new KitButton(scene, vx, by, { w: VEH_W, h: CONT_H, color: BLUE, label: t('vehicle'), style: S.vehBtn, sfx: null }, () => this.vehicle());
    const pic = scene.add.image(-VEH_W / 2 + 62, -2, iconKey(vehicle)).setScale(0.34);
    this.veh.addContent(pic);
    if (this.veh.label) { this.veh.label.x = 46; fitWidth(this.veh.label, VEH_W - 136); }
    this.veh.on('pointerover', () => this.setFocus(VEH));
    r.add([this.next, this.veh]);
    this.refresh();
  }

  private vehicle(): void {
    if (this.closed) return;
    playSfx(this.scene, 'ui-click');
    this.close(true);
    this.onVehicle();
  }

  private go(): void {
    if (this.closed) return;
    this.close();
    this.onNext();
  }

  private buyUp(i: number): void {
    if (this.closed) return;
    this.setFocus(i);
    const ok = this.onBuyUp(UPGRADES[i]);
    const c = this.ups[i];
    if (ok) this.scene.tweens.add({ targets: c.frame, scale: { from: 1.06, to: 1 }, duration: 260, ease: 'Back.easeOut' });
    else this.scene.tweens.add({ targets: c.buy, x: c.x + 10, duration: 50, yoyo: true, repeat: 3 });
    this.refresh();
  }

  private buySup(i: number): void {
    if (this.closed) return;
    this.setFocus(4 + i);
    const ok = this.onBuySup(SUPPLIES[i]);
    const c = this.sups[i];
    if (ok) this.scene.tweens.add({ targets: c.frame, scale: { from: 1.05, to: 1 }, duration: 240, ease: 'Back.easeOut' });
    else this.scene.tweens.add({ targets: c.buy, x: c.x + 10, duration: 50, yoyo: true, repeat: 3 });
    this.refresh();
  }

  private where(f: number): Focus {
    return f < 4 ? { kind: 'up', i: f } : f < GO ? { kind: 'sup', i: f - 4 } : f === GO ? { kind: 'go' } : { kind: 'veh' };
  }

  private key(code: string): void {
    const f = this.focus, w = this.where(f), grid = this.grid;
    const left = code === 'ArrowLeft' || code === 'KeyA', right = code === 'ArrowRight' || code === 'KeyD';
    const up = code === 'ArrowUp' || code === 'KeyW', down = code === 'ArrowDown' || code === 'KeyS';
    let n = f;
    if (w.kind === 'up') {
      if (left) n = grid ? (w.i % 2 ? w.i - 1 : w.i) : Math.max(0, w.i - 1);
      else if (right) n = grid ? (w.i % 2 ? w.i : w.i + 1) : Math.min(3, w.i + 1);
      else if (down) n = grid && w.i < 2 ? w.i + 2 : grid ? 4 : 4 + (w.i < 2 ? 0 : 1);
      else if (up && grid && w.i >= 2) n = w.i - 2;
    } else if (w.kind === 'sup') {
      if (grid) {
        if (up) n = w.i === 0 ? 2 : 4 + w.i - 1;
        else if (down) n = w.i === LAST_SUP ? GO : 4 + w.i + 1;
      } else {
        if (left) n = 4 + Math.max(0, w.i - 1);
        else if (right) n = 4 + Math.min(LAST_SUP, w.i + 1);
        else if (up) n = w.i === 0 ? 1 : 2;
        else if (down) n = GO;
      }
    } else if (w.kind === 'go') {
      if (up) n = grid ? 4 + LAST_SUP : 4;
      else if (left) n = VEH;
    } else {
      if (up) n = grid ? 4 + LAST_SUP : 4;
      else if (right) n = GO;
    }
    if (n !== f) { this.setFocus(n, true); return; }
    if (code === 'Enter' || code === 'Space' || code === 'KeyZ') {
      if (w.kind === 'go') { playSfx(this.scene, 'ui-click'); this.go(); }
      else if (w.kind === 'veh') this.vehicle();
      else if (w.kind === 'up') this.buyUp(w.i);
      else this.buySup(w.i);
    }
  }

  private setFocus(i: number, sound = false): void {
    if (i === this.focus) return;
    this.focus = i;
    if (sound) playSfx(this.scene, 'move', { volume: 0.5 });
    this.refresh();
  }

  /** Puts a translated line with one number in it ("Wear {n}%", "{n}/{m}") in the stock slot. */
  private stockLine(c: GaragePanel['sups'][number], s: string): void {
    c.stock.setText(s);
  }

  refresh(): void {
    const s = this.state;
    this.bankText.setText(money(s.bank));
    const lw = labelWidth(`${t('bank')}:`, S.bank) + 10;
    const x0 = this.scene.scale.width / 2 - (lw + this.bankText.textWidth) / 2;
    this.bankLabel.x = x0;
    this.bankText.x = x0 + lw;
    UPGRADES.forEach((u, i) => {
      const c = this.ups[i];
      const lvl = s.levels[u];
      const focused = this.focus === i;
      c.frame.setTexture(skinTexture(this.scene, 'board', UP_W, UP_H, focused ? 'on' : 'up', DARK));
      c.pips.clear();
      for (let k = 0; k < MAX_LEVEL; k++) {
        c.pips.fillStyle(k < lvl ? 0x7dff9a : 0x1b1e24, 1).fillRoundedRect(-78 + k * 40, -8, 34, 16, 4);
        c.pips.lineStyle(1.5, 0x000000, 0.6).strokeRoundedRect(-78 + k * 40, -8, 34, 16, 4);
      }
      const max = lvl >= MAX_LEVEL;
      const p = upgradePrice(u, lvl, s.tune);
      c.buy.setLabel(max ? t('maxed') : money(p));
      c.buy.setEnabled(!max && s.bank >= p);
      c.buy.setSelected(focused);
    });
    const sp = supNow();
    SUPPLIES.forEach((k, i) => {
      const c = this.sups[i];
      const focused = this.focus === 4 + i;
      c.frame.setTexture(skinTexture(this.scene, 'board', sp.w, sp.h, focused ? 'on' : 'up', DARK));
      const p = supplyPrice(k, s.tune);
      let full = false;
      if (k === 'tyresNew') { const n = Math.round(s.wear * 100); this.stockLine(c, getLang() === 'tr' ? `%${n}` : `${n}%`); full = s.wear < 0.02; }
      else { this.stockLine(c, `${s.nitro}/${s.nitroCap}`); full = s.nitro >= s.nitroCap; }
      c.buy.setLabel(full ? t('maxed') : money(p));
      c.buy.setEnabled(!full && s.bank >= p);
      c.buy.setSelected(focused);
    });
    this.next.setSelected(this.focus === GO);
    this.veh.setSelected(this.focus === VEH);
  }
}

// ------------------------------------------------------------------ the vehicle choice

/**
 * The garage's VEHICLE screen: five tiles (picture, name, PICK), the player's vehicle on a green
 * board. A look only: the line under the title says every vehicle drives the same.
 */
export class VehiclePanel extends Panel {
  /** 0..4 the tiles, 5 DONE. */
  private focus: number;
  private tiles: { frame: Phaser.GameObjects.Image; pic: Phaser.GameObjects.Image; btn: KitButton; x: number }[] = [];
  private done: KitButton;
  private grid = !isLandscape();

  constructor(scene: Phaser.Scene, private chosen: VehicleId, private onPick: (id: VehicleId) => void, private onDone: () => void) {
    super(scene, (code) => this.key(code), true);
    const grid = this.grid;
    const { w: W, h: H } = cardsNow().garage;
    const cx = scene.scale.width / 2, cy = grid ? scene.scale.height / 2 + 20 : 392;
    const top = cy - H / 2;
    const r = this.root;
    r.add(themeCard(scene, cx, cy, W, H));
    r.add(fitWidth(labelAt(scene, cx, top + 46, t('vehTitle'), S.title), W - 80));
    r.add(fitWidth(labelAt(scene, cx, top + 92, t('vehSub'), S.sub), W - 70));
    this.focus = Math.max(0, VEHICLES.findIndex((v) => v.id === chosen));
    VEHICLES.forEach((v, i) => {
      const x = grid ? (i < 3 ? cx + (i - 1) * 222 : cx + (i - 3.5) * 222) : cx + (i - 2) * 222;
      const y = grid ? top + 300 + (i < 3 ? 0 : 340) : top + 306;
      const frame = scene.add.image(x, y + 7, '__DEFAULT');
      const pic = scene.add.image(x, y - 62, iconKey(v.model)).setScale(0.6);
      const name = fitWidth(labelAt(scene, x, y + 38, t(v.name), S.upName), VT_W - 20);
      const btn = new KitButton(scene, x, y + 100, { w: VB_W, h: VB_H, color: GREEN, style: S.price, sfx: null }, () => this.pick(i));
      r.add([frame, pic, name, btn]);
      const zone = scene.add.zone(x, y, VT_W, VT_H).setInteractive();
      zone.on('pointerover', () => this.setFocus(i));
      zone.on('pointerup', () => this.pick(i));
      r.addAt(zone, 1);
      this.tiles.push({ frame, pic, btn, x });
      frame.setScale(0.9);
      scene.tweens.add({ targets: frame, scale: 1, duration: 260, delay: 50 * i, ease: 'Back.easeOut' });
    });
    r.add(fitWidth(labelAt(scene, cx, cy + H / 2 - 112, t('vehHint'), S.hint), W - 60));
    this.done = new KitButton(scene, cx, cy + H / 2 - 56, { w: CONT_W, h: CONT_H, color: GREEN, label: t('done'), style: S.btn }, () => this.finish());
    this.done.on('pointerover', () => this.setFocus(VEHICLES.length));
    r.add(this.done);
    this.refresh();
  }

  private pick(i: number): void {
    if (this.closed) return;
    const v = VEHICLES[i];
    this.setFocus(i);
    if (v.id === this.chosen) return;
    this.chosen = v.id;
    this.onPick(v.id);
    playSfx(this.scene, 'pick', { volume: 0.6 });
    const c = this.tiles[i];
    this.scene.tweens.add({ targets: c.frame, scale: { from: 1.07, to: 1 }, duration: 280, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: c.pic, y: c.pic.y - 16, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
    this.refresh();
  }

  private finish(): void {
    if (this.closed) return;
    this.close(true);
    this.onDone();
  }

  private key(code: string): void {
    const n = VEHICLES.length, f = this.focus, grid = this.grid;
    const left = code === 'ArrowLeft' || code === 'KeyA', right = code === 'ArrowRight' || code === 'KeyD';
    const up = code === 'ArrowUp' || code === 'KeyW', down = code === 'ArrowDown' || code === 'KeyS';
    let to = f;
    if (f < n) {
      if (left) to = Math.max(0, f - 1);
      else if (right) to = Math.min(n - 1, f + 1);
      else if (down) to = grid && f < 3 ? Math.min(n - 1, f + 3) : n;
      else if (up && grid && f >= 3) to = f - 3;
    } else if (up) to = VEHICLES.findIndex((v) => v.id === this.chosen);
    if (to !== f) { this.setFocus(to, true); return; }
    if (code === 'Enter' || code === 'Space' || code === 'KeyZ') {
      if (f < n) this.pick(f);
      else { playSfx(this.scene, 'ui-click'); this.finish(); }
    }
  }

  private setFocus(i: number, sound = false): void {
    if (i === this.focus) return;
    this.focus = i;
    if (sound) playSfx(this.scene, 'move', { volume: 0.5 });
    this.refresh();
  }

  private refresh(): void {
    VEHICLES.forEach((v, i) => {
      const c = this.tiles[i];
      const mine = v.id === this.chosen, focused = this.focus === i;
      c.frame.setTexture(skinTexture(this.scene, 'board', VT_W, VT_H, focused ? 'on' : 'up', mine ? CHOSEN : DARK));
      c.btn.setLabel(t(mine ? 'picked' : 'pick'));
      c.btn.setEnabled(!mine);
      c.btn.setSelected(focused && !mine);
    });
    this.done.setSelected(this.focus === VEHICLES.length);
  }
}

// ------------------------------------------------------------------ cup standings

export interface StandRow { name: string; color: number; pts: number; player: boolean }

/** A trophy cup in the cup's colour (gold, silver, bronze), drawn round (0, 0). */
function drawTrophy(g: Phaser.GameObjects.Graphics, color: number): void {
  g.clear();
  g.fillStyle(0x000000, 0.25).fillEllipse(0, 62, 90, 16);
  g.fillStyle(0x3a2a18).fillRoundedRect(-34, 40, 68, 20, 4);
  g.fillStyle(color).fillRect(-8, 14, 16, 28).fillRoundedRect(-22, 34, 44, 10, 3);
  g.fillStyle(color).fillRoundedRect(-36, -44, 72, 24, 6);
  g.fillStyle(color).beginPath();
  g.moveTo(-36, -30); g.lineTo(36, -30); g.lineTo(28, 2); g.lineTo(0, 18); g.lineTo(-28, 2); g.closePath(); g.fillPath();
  g.lineStyle(7, color).beginPath(); g.arc(-38, -18, 14, Math.PI * 0.5, Math.PI * 1.5); g.strokePath();
  g.beginPath(); g.arc(38, -18, 14, -Math.PI * 0.5, Math.PI * 0.5); g.strokePath();
  g.fillStyle(0xffffff, 0.45).fillRoundedRect(-26, -40, 10, 34, 4);
  g.lineStyle(2.5, 0x16181d, 0.8).strokeRoundedRect(-36, -44, 72, 24, 6);
}

export class StandingsPanel extends Panel {
  constructor(scene: Phaser.Scene, cup: number, rows: StandRow[], rank: number, bonus: number, nextLine: string, onContinue: () => void) {
    const go = () => {
      if (this.closed) return;
      this.close(true);
      onContinue();
    };
    super(scene, (code) => {
      if (code === 'Enter' || code === 'Space' || code === 'KeyZ') { playSfx(scene, 'ui-click'); go(); }
    });
    const land = isLandscape();
    const { w: W, h: H } = cardsNow().standings, cx = scene.scale.width / 2, cy = land ? 392 : scene.scale.height / 2;
    const r = this.root;
    const top = cy - H / 2;
    r.add(themeCard(scene, cx, cy, W, H));
    r.add(fitWidth(labelAt(scene, cx, top + 56, t('standings', { cup: loc(CUPS[cup].name).toUpperCase() }), { ...S.title, size: 40 }), W - 70));
    // the trophy and its line
    const tg = scene.add.graphics({ x: land ? cx + W / 2 - 130 : cx, y: land ? top + 210 : top + 170 });
    const tcol = [0xf5c33a, 0xc9d2dc, 0xc8823c][rank - 1];
    if (tcol !== undefined) {
      drawTrophy(tg, tcol);
      tg.setScale(0.2);
      scene.tweens.add({ targets: tg, scale: land ? 1.15 : 0.95, duration: 600, delay: 500, ease: 'Back.easeOut' });
    }
    r.add(tg);
    const ty = land ? top + 118 : top + 270;
    const line = fitWidth(labelAt(scene, land ? cx - 80 : cx, ty, t('trophy' + rank), S.trophy), land ? W - 300 : W - 60);
    r.add(line);
    const rowX = land ? cx - 110 : cx;
    const listTop = land ? top + 186 : top + 336;
    rows.forEach((row, i) => {
      const y = listTop + i * 54;
      if (row.player) r.add(scene.add.graphics().fillStyle(YELLOW, 0.32).fillRoundedRect(rowX - 270, y - 24, 540, 48, 8));
      const place = labelAt(scene, rowX - 250, y, ordinal(i + 1), i === 0 ? S.first : S.place, 0);
      const chip = carChip(scene, rowX - 168, y, row.color);
      const name = labelAt(scene, rowX - 140, y, row.name, row.player ? S.you : S.name, 0);
      if (name.displayWidth > 250) name.setScale(250 / name.width);
      const pts = glyphs(scene, rowX + 250, y, String(row.pts), S.pts, 1, '+0123456789');
      const items = [place, chip, name, pts];
      r.add(items);
      slideIn(scene, items, i);
    });
    const by = listTop + 4 * 54 + 10;
    if (bonus > 0) {
      r.add(labelAt(scene, rowX - 250, by, t('cupBonus'), S.line, 0));
      r.add(glyphs(scene, rowX + 250, by, '+' + bonus, S.bonus, 1, '+0123456789'));
    }
    if (nextLine) r.add(fitWidth(labelAt(scene, cx, cy + H / 2 - 116, nextLine, S.hint), W - 60));
    r.add(new KitButton(scene, cx, cy + H / 2 - 56, { w: CONT_W, h: CONT_H, color: GREEN, label: t('cont'), style: S.btn, on: true }, go));
  }
}
