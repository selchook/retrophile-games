// Apex Cup's between-race screens: the race result, the garage and the cup standings. Phaser UI
// over the frozen 3D circuit, playable by touch (big buttons) and keys (arrows to choose, Enter /
// Space to press). They wear the menu theme (theme.ts): the white pit board as the card, the
// livery buttons and boards, labels in Racing Sans One. Every face, card and fixed line is painted
// in Boot under the Ayvago intro (`prebakePanels`, the theme's `prebake`), and the changing numbers
// (times, prices, cash, stock) are set from painted glyphs, so opening a screen only places images.
// The garage is one window (1.3): a strip of the five vehicles on top (owned ones picked, locked
// ones bought), the four upgrade boards under it, and between races the supplies beside GO RACE.
// The same panel opens from the menu's GARAGE button (garage-menu.ts) with a DONE button instead:
// the wallet, the levels and the vehicles are the player's for good (progress.ts, vehicles.ts).
// Landscape (every device since 1.1.1) lays it out on a wide card; the portrait layout is kept for
// an adaptive build (a tall column).
import { Phaser, t, loc, getLang, isLandscape, playSfx, themeCard, labelTexture, skinTexture, type LabelStyle, labelAt, fitWidth, GlyphText, Para, KitButton, bakeButton, bakePara, glyphAtlas, labelWidth } from '@core';
import { money, ordinal, clock } from './strings';
import { TRACKS, CUPS } from './tracks';
import { UPGRADES, SUPPLIES, MAX_LEVEL, TUNING, upgradePrice, supplyPrice, type Upgrade, type Supply, type Tuning } from './campaign';
import { VEHICLES, iconKey, chosenVehicle, setChosenVehicle, ownsVehicle, type VehicleId } from './vehicles';
import { cash, levels, buyUpgrade, buyVehicle, type Purchase } from './progress';
import { popStyle } from './callouts';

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
  landscape: { results: { w: 880, h: 580 }, garage: { w: 1200, h: 636 }, standings: { w: 820, h: 600 } },
  portrait: { results: { w: 690, h: 660 }, garage: { w: 700, h: 1230 }, standings: { w: 660, h: 720 } },
};
const cardsNow = () => CARDS[isLandscape() ? 'landscape' : 'portrait'];
/** The cards of this run's orientation (the theme's `cards` getter). */
export const panelCards = (): Array<{ w: number; h: number }> => [cardsNow().results, cardsNow().garage, cardsNow().standings];

/** The upgrade boards; the supply boards (one row with GO RACE in landscape); their buttons. */
const UP_W = 266, UP_H = 206;
const SUP_H = 84;
const SUP = { landscape: { w: 380, h: SUP_H }, portrait: { w: 340, h: SUP_H } };
const supNow = () => SUP[isLandscape() ? 'landscape' : 'portrait'];
const BUY_W = 190, BUY_H = 56, SBUY_W = 150, SBUY_H = 58, CONT_W = 340, CONT_H = 84;
/** The vehicle tiles and their buttons (SELECT, CHOSEN, or a padlock and the price). */
const TILE_W = 210, TILE_H = 160, TB_W = 176, TB_H = 40;
export const BLUE = 0x2f6fd6;
const CHOSEN = 0x1f6b3c, ORANGE = 0xe8891c;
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
  vsub: { size: 19, color: '#4a525c', stroke: null, shadow: false, body: true } as LabelStyle,
  vname: { size: 22 } as LabelStyle,
  tbtn: { size: 22 } as LabelStyle,
  btn: { size: 32 } as LabelStyle,
  price: { size: 26 } as LabelStyle,
  trophy: { size: 40, fill: ['#fff6d0', '#ffd23f', '#d9901a'], stroke: INK } as LabelStyle,
  bonus: { size: 28, color: '#1f7a3a', stroke: null, shadow: false } as LabelStyle,
};

const INFO_W = 244;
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
  bakeButton(scene, 'button', CONT_W, CONT_H, RED, false, true);
  labelTexture(scene, t('garage'), S.title);
  labelTexture(scene, `${t('bank')}:`, S.bank);
  labelTexture(scene, t('vehSub'), S.vsub);
  for (const u of UPGRADES) for (let l = 0; l < MAX_LEVEL; l++) labelTexture(scene, money(upgradePrice(u, l)), S.price);
  for (const tu of [TUNING.normal, TUNING.easy]) for (const s of SUPPLIES) labelTexture(scene, money(supplyPrice(s, tu)), S.price);
  for (const u of UPGRADES) {
    labelTexture(scene, t(u), S.upName);
    bakePara(scene, t(UP_INFO[u]), S.info, INFO_W);
  }
  for (const s of SUPPLIES) labelTexture(scene, t(SUP_NAME[s]), S.supName);
  glyphAtlas(scene, S.stock, '0123456789/%');
  labelTexture(scene, t('maxed'), S.price);
  for (const tr of TRACKS) {
    const next = t('nextTrack', { name: loc(tr.name) });
    labelTexture(scene, next, S.hint);
    labelTexture(scene, t('garageHint') + '  ·  ' + next, S.hint);
  }
  labelTexture(scene, t('garageHintMenu'), S.hint);
  labelTexture(scene, t('done'), S.btn);
  labelTexture(scene, t('noMoney'), popStyle('noMoney'));
  // the vehicle strip
  for (const c of [GREEN, BLUE, ORANGE]) bakeButton(scene, 'button', TB_W, TB_H, c, true, true);
  for (const k of ['pick', 'picked']) labelTexture(scene, t(k), S.tbtn);
  for (const v of VEHICLES) {
    labelTexture(scene, t(v.name), S.vname);
    if (v.price) labelTexture(scene, money(v.price), S.tbtn);
  }
  // standings
  for (const c of CUPS) labelTexture(scene, t('standings', { cup: loc(c.name).toUpperCase() }), { ...S.title, size: 40 });
  for (let i = 1; i <= 4; i++) labelTexture(scene, t('trophy' + i), S.trophy);
  labelTexture(scene, t('cupBonus'), S.line);
  for (const c of CUPS) labelTexture(scene, t('nextCup', { cup: loc(c.name) }), S.hint);
}

/** The garage's boards and vehicle tiles: dark carbon (the chosen vehicle's green), plain and focused (a yellow rim). */
export const PANEL_PIECES = [
  { kind: 'board' as const, w: UP_W, h: UP_H, color: DARK, states: ['up', 'on'] as Array<'up' | 'on'> },
  { kind: 'board' as const, w: SUP.landscape.w, h: SUP_H, color: DARK, states: ['up', 'on'] as Array<'up' | 'on'> },
  { kind: 'board' as const, w: SUP.portrait.w, h: SUP_H, color: DARK, states: ['up', 'on'] as Array<'up' | 'on'> },
  { kind: 'board' as const, w: TILE_W, h: TILE_H, color: DARK, states: ['up', 'on'] as Array<'up' | 'on'> },
  { kind: 'board' as const, w: TILE_W, h: TILE_H, color: CHOSEN, states: ['up', 'on'] as Array<'up' | 'on'> },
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

/**
 * What the garage works on. The wallet, the upgrade levels and the vehicles are the player's for
 * good (progress.ts, vehicles.ts) and the panel reads and buys them itself; a run adds its
 * supplies and GO RACE (`run`), the menu's garage only a DONE button.
 */
export interface GarageModel {
  touch: boolean;
  /** Between races: the run's supplies, their prices and the next circuit. Null on the menu. */
  run: null | {
    tune: Tuning;
    nextTrack: string;
    supplies: () => { nitro: number; cap: number; wear: number };
    buySupply: (s: Supply) => Purchase;
  };
  /** After an upgrade was bought (the run: fresh tyres, the HUD's cash). */
  onUpgrade?: (u: Upgrade) => void;
  /** The player's vehicle changed (picked or bought). */
  onVehicle?: (id: VehicleId) => void;
  /** GO RACE (a run) or DONE (the menu). */
  onClose: () => void;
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

/** A padlock round (0, 0), `s` px per unit (about 20 × 26 units). */
function drawLock(g: Phaser.GameObjects.Graphics, s: number, color = 0xffd23f): Phaser.GameObjects.Graphics {
  const u = (v: number) => v * s;
  g.clear();
  g.lineStyle(u(4), 0x16181d, 1).beginPath(); g.arc(0, u(-4), u(7), Math.PI, 0); g.strokePath();
  g.lineStyle(u(2.2), 0xdfe3e8, 1).beginPath(); g.arc(0, u(-4), u(7), Math.PI, 0); g.strokePath();
  g.fillStyle(0x16181d, 1).fillRoundedRect(u(-11), u(-5), u(22), u(18), u(4));
  g.fillStyle(color, 1).fillRoundedRect(u(-9.5), u(-3.5), u(19), u(15), u(3));
  g.fillStyle(0x16181d, 1).fillCircle(0, u(2.5), u(2.6)).fillRect(u(-1.2), u(2.5), u(2.4), u(5.5));
  return g;
}

/** The garage's layout for this run's orientation. */
function garageLayout(land: boolean, scene: Phaser.Scene) {
  const { w: W, h: H } = cardsNow().garage;
  const cx = scene.scale.width / 2, cy = land ? 394 : scene.scale.height / 2 + 18;
  const top = cy - H / 2;
  if (land) {
    const row = cx - 570;
    return {
      W, H, cx, cy, top,
      title: { x: cx - W / 2 + 48, y: top + 44, ax: 0 as const },
      cash: { x: cx + W / 2 - 150, y: top + 44, ax: 1 as const },
      sub: { x: cx, y: top + 82 },
      tile: (i: number) => ({ x: cx + (i - 2) * (TILE_W + 14), y: top + 178 }),
      up: (i: number) => ({ x: cx + (i - 1.5) * (UP_W + 16), y: top + 372 }),
      sup: (i: number) => ({ x: row + SUP.landscape.w / 2 + i * (SUP.landscape.w + 20), y: top + 530 }),
      go: { x: row + 2 * (SUP.landscape.w + 20) + CONT_W / 2, y: top + 530 },
      done: { x: cx, y: top + 530 },
      hint: { x: cx, y: top + 604 },
    };
  }
  return {
    W, H, cx, cy, top,
    title: { x: cx, y: top + 48, ax: 0.5 as const },
    cash: { x: cx, y: top + 96, ax: 0.5 as const },
    sub: { x: cx, y: top + 136 },
    tile: (i: number) => (i < 3 ? { x: cx + (i - 1) * (TILE_W + 12), y: top + 232 } : { x: cx + (i - 3.5) * (TILE_W + 12), y: top + 400 }),
    up: (i: number) => ({ x: cx + ((i % 2) - 0.5) * (UP_W + 16), y: top + 600 + Math.floor(i / 2) * 218 }),
    sup: (i: number) => ({ x: cx + (i - 0.5) * (SUP.portrait.w + 8), y: top + 986 }),
    go: { x: cx, y: top + 1146 },
    done: { x: cx, y: top + 1146 },
    hint: { x: cx, y: top + 1074 },
  };
}

/** A button's label and whether it can be pressed (a disabled button's label is faded, also a new one). */
function relabel(btn: KitButton, s: string, enabled: boolean): void {
  btn.setLabel(s).setEnabled(enabled);
  btn.label?.setAlpha(enabled ? 1 : 0.6);
}

/** A thing the arrows can reach: where it is (for up / down / left / right) and what Enter does. */
interface Stop { x: number; y: number; act: () => void }

/**
 * The garage: the vehicle strip on top (owned ones picked with a tap, locked ones bought), the
 * four upgrade boards under it, and during a run the two supplies beside GO RACE; on the menu a
 * DONE button. Arrows move the focus between the rows, Enter / Space presses.
 */
export class GaragePanel extends Panel {
  /** The stop the keys are on (read by the tests). */
  focus = 0;
  private stops: Stop[] = [];
  private tiles: { frame: Phaser.GameObjects.Image; pic: Phaser.GameObjects.Image; lock: Phaser.GameObjects.Graphics; btn: KitButton; tag: Phaser.GameObjects.Graphics; x: number; stop: number }[] = [];
  private ups: { frame: Phaser.GameObjects.Image; pips: Phaser.GameObjects.Graphics; buy: KitButton; x: number; stop: number }[] = [];
  private sups: { frame: Phaser.GameObjects.Image; stock: GlyphText; buy: KitButton; x: number; stop: number }[] = [];
  private close_!: KitButton;
  private closeStop = 0;
  private bankLabel!: Phaser.GameObjects.Image;
  private bankText!: GlyphText;
  private lay: ReturnType<typeof garageLayout>;
  private supW: number;

  constructor(scene: Phaser.Scene, private model: GarageModel) {
    super(scene, (code) => this.key(code));
    const land = isLandscape();
    const L = (this.lay = garageLayout(land, scene));
    this.supW = supNow().w;
    const r = this.root;
    r.add(themeCard(scene, L.cx, L.cy, L.W, L.H));
    r.add(fitWidth(labelAt(scene, L.title.x, L.title.y, t('garage'), S.title, L.title.ax), 360));
    this.bankLabel = labelAt(scene, L.cash.x, L.cash.y, `${t('bank')}:`, S.bank, 0);
    this.bankText = glyphs(scene, L.cash.x, L.cash.y, '', S.bank, 0);
    r.add([this.bankLabel, this.bankText]);
    r.add(fitWidth(labelAt(scene, L.sub.x, L.sub.y, t('vehSub'), S.vsub), L.W - 90));

    // the vehicles
    VEHICLES.forEach((v, i) => {
      const { x, y } = L.tile(i);
      const frame = scene.add.image(x, y + 7, '__DEFAULT');
      const pic = scene.add.image(x, y - 34, iconKey(v.model)).setScale(0.44);
      const lock = drawLock(scene.add.graphics({ x: x + TILE_W / 2 - 30, y: y - TILE_H / 2 + 30 }), 1.25);
      const name = fitWidth(labelAt(scene, x, y + 18, t(v.name), S.vname), TILE_W - 20);
      const btn = new KitButton(scene, x, y + 52, { w: TB_W, h: TB_H, color: GREEN, style: S.tbtn, tapWhenOff: true, sfx: null }, () => this.vehicleTap(i, true));
      const tag = drawLock(scene.add.graphics({ x: -TB_W / 2 + 26, y: 0 }), 0.85, 0xffffff);
      btn.addContent(tag);
      r.add([frame, pic, lock, name, btn]);
      const stop = this.addStop(x, y, () => this.vehicleTap(i, true));
      const zone = scene.add.zone(x, y, TILE_W, TILE_H).setInteractive({ useHandCursor: true });
      zone.on('pointerover', () => this.setFocus(stop));
      zone.on('pointerup', () => this.vehicleTap(i, false));
      r.addAt(zone, 1);
      this.tiles.push({ frame, pic, lock, btn, tag, x, stop });
      frame.setScale(0.9);
      scene.tweens.add({ targets: frame, scale: 1, duration: 260, delay: 40 * i, ease: 'Back.easeOut' });
    });

    // the upgrades
    UPGRADES.forEach((u, i) => {
      const { x, y } = L.up(i);
      const frame = scene.add.image(x, y + 7, '__DEFAULT');
      const icon = scene.add.graphics({ x: x - 86, y: y - 66 });
      drawIcon(icon, u, 0.62);
      const name = fitWidth(labelAt(scene, x - 48, y - 66, t(u), S.upName, 0), UP_W - 80);
      const info = new Para(scene, x, y - 44, t(UP_INFO[u]), S.info, INFO_W, 0.5, 19);
      const pips = scene.add.graphics({ x, y: y + 12 });
      const stop = this.addStop(x, y, () => this.buyUp(i));
      const buy = new KitButton(scene, x, y + 56, { w: BUY_W, h: BUY_H, color: GREEN, style: S.price, tapWhenOff: true, sfx: null }, () => this.buyUp(i));
      r.add([frame, icon, name, info, pips, buy]);
      const zone = scene.add.zone(x, y, UP_W, UP_H).setInteractive();
      zone.on('pointerover', () => this.setFocus(stop));
      r.addAt(zone, 1);
      this.ups.push({ frame, pips, buy, x, stop });
      frame.setScale(0.9);
      scene.tweens.add({ targets: frame, scale: 1, duration: 260, delay: 200 + 60 * i, ease: 'Back.easeOut' });
    });

    // the run's supplies (new tyres, nitro cans)
    const run = model.run;
    if (run) {
      const sw = this.supW;
      SUPPLIES.forEach((s, i) => {
        const { x, y } = L.sup(i);
        const frame = scene.add.image(x, y + 4, '__DEFAULT');
        const pad = land ? 82 : 70;
        const icon = scene.add.graphics({ x: x - sw / 2 + pad / 2, y });
        drawIcon(icon, s, land ? 0.8 : 0.66);
        const nx = x - sw / 2 + pad;
        const name = labelAt(scene, nx, y - 15, t(SUP_NAME[s]), S.supName, 0);
        const room = sw - pad - SBUY_W - 22;
        if (name.displayWidth > room) name.setScale(room / name.width);
        const stock = glyphs(scene, nx, y + 19, '', S.stock, 0, '0123456789/%');
        const bx = x + sw / 2 - SBUY_W / 2 - 14;
        const stop = this.addStop(x, y, () => this.buySup(i));
        const buy = new KitButton(scene, bx, y, { w: SBUY_W, h: SBUY_H, color: GREEN, style: S.price, tapWhenOff: true, sfx: null }, () => this.buySup(i));
        r.add([frame, icon, name, stock, buy]);
        const zone = scene.add.zone(x, y, sw, SUP_H).setInteractive();
        zone.on('pointerover', () => this.setFocus(stop));
        r.addAt(zone, 1);
        this.sups.push({ frame, stock, buy, x: bx, stop });
      });
    }

    // the hint line and GO RACE / DONE
    const hint = run
      ? (model.touch ? run.nextTrack : t('garageHint') + '  ·  ' + run.nextTrack)
      : (model.touch ? '' : t('garageHintMenu'));
    if (hint) r.add(fitWidth(labelAt(scene, L.hint.x, L.hint.y, hint, S.hint), L.W - 80));
    const at = run ? L.go : L.done;
    this.closeStop = this.addStop(at.x, at.y, () => this.finish());
    this.close_ = run
      ? new KitButton(scene, at.x, at.y, { w: CONT_W, h: CONT_H, color: RED, label: t('nextRace'), style: S.btn, sfx: null }, () => this.finish())
      : new KitButton(scene, at.x, at.y, { w: CONT_W, h: CONT_H, color: GREEN, label: t('done'), style: S.btn, sfx: null }, () => this.finish());
    this.close_.on('pointerover', () => this.setFocus(this.closeStop));
    r.add(this.close_);
    // a run starts on GO RACE, the menu's garage on the player's vehicle
    this.focus = run ? this.closeStop : this.tiles[Math.max(0, VEHICLES.findIndex((v) => v.id === chosenVehicle().id))].stop;
    this.refresh();
  }

  private addStop(x: number, y: number, act: () => void): number {
    this.stops.push({ x, y, act });
    return this.stops.length - 1;
  }

  private finish(): void {
    if (this.closed) return;
    playSfx(this.scene, 'ui-click');
    if (this.model.run) this.close();
    else this.close(true);
    this.model.onClose();
  }

  /** "Not enough cash" over a button, and a shake. */
  private deny(target: KitButton, x0: number, cashShort: boolean): void {
    playSfx(this.scene, 'nope', { volume: 0.6 });
    this.scene.tweens.killTweensOf(target);
    target.x = x0;
    this.scene.tweens.add({ targets: target, x: x0 + 10, duration: 50, yoyo: true, repeat: 3, onComplete: () => { target.x = x0; } });
    if (!cashShort) return;
    const img = fitWidth(labelAt(this.scene, x0, target.y - 40, t('noMoney'), popStyle('noMoney')), 360);
    this.root.add(img);
    this.scene.tweens.add({ targets: img, y: img.y - 54, alpha: 0, duration: 800, ease: 'Cubic.easeOut', onComplete: () => img.destroy() });
  }

  /** A vehicle tile or its button: pick an owned one; buy a locked one (its button, or Enter). */
  private vehicleTap(i: number, buy: boolean): void {
    if (this.closed) return;
    const v = VEHICLES[i], c = this.tiles[i];
    this.setFocus(c.stop);
    if (!ownsVehicle(v.id)) {
      if (!buy) return;
      const res = buyVehicle(v.id);
      if (res !== 'ok') { this.deny(c.btn, c.x, res === 'cash'); this.refresh(); return; }
      playSfx(this.scene, 'buy', { volume: 0.7 });
      this.scene.tweens.add({ targets: c.frame, scale: { from: 1.1, to: 1 }, duration: 320, ease: 'Back.easeOut' });
      this.scene.tweens.add({ targets: c.pic, y: c.pic.y - 22, duration: 170, yoyo: true, ease: 'Quad.easeOut' });
      this.scene.cameras.main.flash(160, 255, 236, 160, false);
      this.model.onVehicle?.(v.id);
      this.refresh();
      return;
    }
    if (chosenVehicle().id === v.id) return;
    setChosenVehicle(v.id);
    playSfx(this.scene, 'pick', { volume: 0.6 });
    this.scene.tweens.add({ targets: c.frame, scale: { from: 1.07, to: 1 }, duration: 280, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: c.pic, y: c.pic.y - 16, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
    this.model.onVehicle?.(v.id);
    this.refresh();
  }

  private buyUp(i: number): void {
    if (this.closed) return;
    const c = this.ups[i];
    this.setFocus(c.stop);
    const res = buyUpgrade(UPGRADES[i]);
    if (res !== 'ok') { this.deny(c.buy, c.x, res === 'cash'); this.refresh(); return; }
    playSfx(this.scene, 'buy', { volume: 0.7 });
    this.scene.tweens.add({ targets: c.frame, scale: { from: 1.06, to: 1 }, duration: 260, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: c.pips, scale: { from: 1.25, to: 1 }, duration: 300, ease: 'Back.easeOut' });
    this.model.onUpgrade?.(UPGRADES[i]);
    this.refresh();
  }

  private buySup(i: number): void {
    const run = this.model.run;
    if (this.closed || !run) return;
    const c = this.sups[i];
    this.setFocus(c.stop);
    const res = run.buySupply(SUPPLIES[i]);
    if (res !== 'ok') { this.deny(c.buy, c.x, res === 'cash'); this.refresh(); return; }
    playSfx(this.scene, 'buy', { volume: 0.7 });
    this.scene.tweens.add({ targets: c.frame, scale: { from: 1.05, to: 1 }, duration: 240, ease: 'Back.easeOut' });
    this.refresh();
  }

  /** Arrows: along a row, or to the nearest stop in the row above / below. */
  private key(code: string): void {
    const left = code === 'ArrowLeft' || code === 'KeyA', right = code === 'ArrowRight' || code === 'KeyD';
    const up = code === 'ArrowUp' || code === 'KeyW', down = code === 'ArrowDown' || code === 'KeyS';
    if (left || right || up || down) {
      const here = this.stops[this.focus];
      let best = -1, bestD = Infinity;
      this.stops.forEach((s, i) => {
        if (i === this.focus) return;
        const dx = s.x - here.x, dy = s.y - here.y;
        const row = Math.abs(dy) < 30;
        let d = Infinity;
        if ((left && row && dx < 0) || (right && row && dx > 0)) d = Math.abs(dx);
        else if ((up && dy < -30) || (down && dy > 30)) d = Math.abs(dy) * 4 + Math.abs(dx);
        if (d < bestD) { bestD = d; best = i; }
      });
      if (best >= 0) this.setFocus(best, true);
      return;
    }
    if (code === 'Enter' || code === 'Space' || code === 'KeyZ') this.stops[this.focus]?.act();
    else if (code === 'Escape' && !this.model.run) this.finish();
  }

  private setFocus(i: number, sound = false): void {
    if (i === this.focus) return;
    this.focus = i;
    if (sound) playSfx(this.scene, 'move', { volume: 0.5 });
    this.refresh();
  }

  refresh(): void {
    const sc = this.scene, L = this.lay;
    const purse = cash();
    // the wallet: right-aligned left of the pause corner (landscape), centred (portrait)
    this.bankText.setText(money(purse));
    const lw = labelWidth(`${t('bank')}:`, S.bank) + 10;
    const x0 = L.cash.ax === 1 ? L.cash.x - lw - this.bankText.textWidth : L.cash.x - (lw + this.bankText.textWidth) / 2;
    this.bankLabel.x = x0;
    this.bankText.x = x0 + lw;
    const mine = chosenVehicle().id;
    VEHICLES.forEach((v, i) => {
      const c = this.tiles[i];
      const own = ownsVehicle(v.id), chosen = v.id === mine, focused = this.focus === c.stop;
      c.frame.setTexture(skinTexture(sc, 'board', TILE_W, TILE_H, focused ? 'on' : 'up', chosen ? CHOSEN : DARK));
      c.pic.setAlpha(own ? 1 : 0.55);
      c.lock.setVisible(!own);
      c.tag.setVisible(!own);
      // the chosen one: a green CHOSEN; another owned one: a blue SELECT; a locked one: a padlock and its price
      if (own) relabel(c.btn.setLook(chosen ? GREEN : BLUE, chosen || focused), t(chosen ? 'picked' : 'pick'), true);
      else {
        relabel(c.btn.setLook(ORANGE, focused), money(v.price), purse >= v.price);
        if (c.btn.label) { c.btn.label.x = 14; fitWidth(c.btn.label, TB_W - 66); }
      }
    });
    const lv = levels();
    UPGRADES.forEach((u, i) => {
      const c = this.ups[i];
      const l = lv[u];
      const focused = this.focus === c.stop;
      c.frame.setTexture(skinTexture(sc, 'board', UP_W, UP_H, focused ? 'on' : 'up', DARK));
      c.pips.clear();
      const pw = 30, gap = 5, x0p = -(MAX_LEVEL * (pw + gap) - gap) / 2;
      for (let k = 0; k < MAX_LEVEL; k++) {
        c.pips.fillStyle(k < l ? 0x7dff9a : 0x1b1e24, 1).fillRoundedRect(x0p + k * (pw + gap), -7, pw, 14, 4);
        c.pips.lineStyle(1.5, 0x000000, 0.6).strokeRoundedRect(x0p + k * (pw + gap), -7, pw, 14, 4);
      }
      const max = l >= MAX_LEVEL;
      const p = upgradePrice(u, l);
      relabel(c.buy, max ? t('maxed') : money(p), !max && purse >= p);
      c.buy.setSelected(focused);
    });
    const run = this.model.run;
    if (run) {
      const st = run.supplies();
      SUPPLIES.forEach((k, i) => {
        const c = this.sups[i];
        const focused = this.focus === c.stop;
        c.frame.setTexture(skinTexture(sc, 'board', this.supW, SUP_H, focused ? 'on' : 'up', DARK));
        const p = supplyPrice(k, run.tune);
        let full = false;
        if (k === 'tyresNew') { const n = Math.round(st.wear * 100); c.stock.setText(getLang() === 'tr' ? `%${n}` : `${n}%`); full = st.wear < 0.02; }
        else { c.stock.setText(`${st.nitro}/${st.cap}`); full = st.nitro >= st.cap; }
        relabel(c.buy, full ? t('maxed') : money(p), !full && purse >= p);
        c.buy.setSelected(focused);
      });
    }
    this.close_.setSelected(this.focus === this.closeStop);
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
