// Brick Builders: the inner screens, in the menu theme (menu.ts): green studded baseplates in a
// yellow rim, glossy brick buttons, white plates with studs for cards.
//   - The build map (after PLAY and between races): the three worlds as rows of five race pins, the
//     best stars under each, a padlock on races not unlocked yet, a tick on races won in this run;
//     the run's hearts, score and the purse; the chosen race's blueprint, its bricks, layers,
//     rivals and par times; SHOP and BUILD!. The chosen race's finished build turns live beside the
//     board (landscape) or above it (portrait).
//   - The pre-race card: the blueprint's name, you against your rivals (their faces), the bricks
//     and layers, the par times, the hazards; BACK and START (then 3-2-1 GO).
//   - The summary: built (the stars popping in, the lines that make the race's score counting up,
//     NEW STAR, the studs earned; REPLAY and NEXT, CELEBRATE! after the castle) or too slow (who
//     finished first, how far your build got, the hearts left; TRY AGAIN and MAP).
//   - The shop: CREW (the eighteen builders: hire one with studs, pick your hero) and WORKSHOP
//     (four upgrades of three ranks).
// The game is adaptive: every screen reads its geometry from LAYOUT, chosen once at boot. Touch: tap.
// Keyboard and pad: arrows move, Enter presses, Esc goes back (Q / E / Tab switch the shop's tabs).
// Everything is painted under the boot screen (prebakeScreens): opening a screen only places images.
import Phaser from 'phaser';
import {
  t, isLandscape, skinTexture, SKIN_PAD, bakeButton, bakeFmt, glyphAtlas, themeCard, bakePara,
  fitWidth, GlyphText, FmtLine, KitButton, Para, pushModal, type LabelStyle,
} from '@core';
import { INK, RED, BLUE, GREEN, YELLOW, ORANGE, PURPLE } from './paint';
import { LEVELS, LEVEL_COUNT, WORLDS } from './levels';
import { LETTERS, CREW_PRICE, UPGRADE_IDS, UPGRADE_PRICES, UP, HERO, POWER, BUILDER_COLORS, type UpgradeId } from './defs';
import { lbl, lblTex, cap, levelName, levelSub, crewName, makeArt, faceKey } from './hud';
import type { Meta } from './meta';

export const OVERLAY_DEPTH = 9400;

interface Layout {
  map: { w: number; h: number; x: number; y: number };
  card: { w: number; h: number; x: number; y: number };
  sum: { w: number; h: number };
  shop: { w: number; h: number; x: number; y: number };
}
const PORTRAIT: Layout = {
  map: { w: 690, h: 800, x: 360, y: 846 },
  card: { w: 650, h: 560, x: 360, y: 940 },
  sum: { w: 640, h: 720 },
  shop: { w: 690, h: 1116, x: 360, y: 690 },
};
// landscape: the map board on the left (the build turns on the right), the race card on the right
// (your plot's blueprint on the left), the summary wide and low, the shop across the screen
const LANDSCAPE: Layout = {
  map: { w: 640, h: 680, x: 340, y: 362 },
  card: { w: 540, h: 560, x: 900, y: 398 },
  sum: { w: 960, h: 470 },
  shop: { w: 1080, h: 648, x: 594, y: 372 },
};
let layoutNow: Layout | null = null;
export const LAYOUT = (): Layout => (layoutNow ??= isLandscape() ? LANDSCAPE : PORTRAIT);
/** The themed cards the core paints ahead: the race card and the summary in this orientation. */
export const screenCards = (): { w: number; h: number }[] => [LAYOUT().card, LAYOUT().sum];

// ------------------------------------------------------------------ styles

export const S_TITLE: LabelStyle = { size: 44, fill: ['#fffbe0', '#ffe04a', '#ff9a1a'], stroke: INK, strokeWidth: 8 };
const S_BTN: LabelStyle = { size: 26 };
const S_BTN_S: LabelStyle = { size: 20 };
const S_WORLD: LabelStyle = { size: 20, color: '#ffe27a', stroke: INK, strokeWidth: 5 };
const S_INK: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 4, body: true };
const S_NAME: LabelStyle = { size: 30, color: '#ffffff', stroke: INK, strokeWidth: 6 };
const S_PIN: LabelStyle = { size: 26, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_PURSE: LabelStyle = { size: 28, color: '#ffe04a', stroke: INK, strokeWidth: 6 };
const S_SCORE: LabelStyle = { size: 56, fill: ['#ffffff', '#ffe04a', '#ff9a1a'], stroke: INK, strokeWidth: 8 };
const S_TOAST: LabelStyle = { size: 24, color: '#ffffff', stroke: INK, strokeWidth: 6, body: true };
const S_RIB: LabelStyle = { size: 26, color: '#ffffff', stroke: INK, strokeWidth: 6 };
// the white cards: dark ink
const S_LINE: LabelStyle = { size: 25, color: INK, stroke: null, shadow: false, body: true };
const S_CNAME: LabelStyle = { size: 32, color: '#c8301e', stroke: null, shadow: false };
const S_CSUB: LabelStyle = { size: 20, color: '#4a5478', stroke: null, shadow: false, body: true };
const S_CHEAD: LabelStyle = { size: 22, color: '#2f7fd8', stroke: null, shadow: false };
const S_FACE: LabelStyle = { size: 17, color: INK, stroke: null, shadow: false, body: true };
const S_CINK: LabelStyle = { size: 21, color: INK, stroke: null, shadow: false, body: true };
// the shop
const S_TAB: LabelStyle = { size: 26 };
const S_TILE: LabelStyle = { size: 16, color: '#ffffff', stroke: INK, strokeWidth: 4 };
const S_TAG: LabelStyle = { size: 15, color: '#ffe27a', stroke: INK, strokeWidth: 4 };
const S_PRICE: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_UPNAME: LabelStyle = { size: 24, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_UPDESC: LabelStyle = { size: 18, color: '#ffffff', stroke: INK, strokeWidth: 3, body: true };
const S_UPEF: LabelStyle = { size: 19, color: '#ffe27a', stroke: INK, strokeWidth: 4, body: true };
const S_POP: LabelStyle = { size: 34, color: '#7dffa0', stroke: INK, strokeWidth: 8 };
const S_KEYS: LabelStyle = { size: 16, color: '#e8f0ff', stroke: INK, strokeWidth: 3, body: true };
const GLYPHS = '0123456789:/.,+-−×%★ ';

const BTNS: [number, number, number][] = [
  [240, 70, RED], [200, 62, BLUE], [210, 62, BLUE], [230, 66, RED], [230, 66, GREEN], [200, 62, GREEN], [170, 58, BLUE], [130, 50, GREEN], [130, 50, BLUE],
];
const PIN = 74;
const TABW = 260;

export const fmtTime = (sec: number): string => {
  const s = Math.max(0, Math.round(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** What an upgrade gives at a rank, as the workshop shows it. */
export function upgradeEffect(id: UpgradeId, lv: number): string {
  switch (id) {
    case 'speed': return t('ef_speed', { n: Math.round((1 + UP.speed * lv) * 100) });
    case 'dash': return t('ef_dash', { n: (HERO.dashCd - UP.dash * lv).toFixed(1) });
    case 'luck': return t('ef_luck', { n: (1 + (UP.luck * lv) / 1.15).toFixed(2) });
    case 'magnet': return t('ef_magnet', { n: POWER.magnet.time + UP.magnetTime * lv });
  }
}
const effectLine = (id: UpgradeId, lv: number): string => (lv >= 3 ? upgradeEffect(id, lv) : `${upgradeEffect(id, lv)}  →  ${upgradeEffect(id, lv + 1)}`);

export function prebakeScreens(scene: Phaser.Scene): void {
  makeArt(scene);
  const L = LAYOUT();
  skinTexture(scene, 'board', L.map.w, L.map.h);
  skinTexture(scene, 'board', L.shop.w, L.shop.h);
  for (const c of screenCards()) themeCard(scene, 0, 0, c.w, c.h).destroy();
  for (const k of ['mapTitle', 'sumWin', 'sumLose', 'shopTitle']) lblTex(scene, t(k), S_TITLE);
  for (const [w, h, c] of BTNS) bakeButton(scene, 'button', w, h, c, true, true);
  for (const c of [BLUE, RED, YELLOW, GREEN]) bakeButton(scene, 'round', PIN, PIN, c, true, true);
  bakeButton(scene, 'button', TABW, 62, BLUE, false, true);
  bakeButton(scene, 'button', TABW, 62, ORANGE, false, true);
  for (const k of ['buildBtn', 'shopBtn', 'back', 'start', 'replay', 'retry', 'next', 'toMap', 'celebrate']) { lblTex(scene, t(k), S_BTN); lblTex(scene, t(k), S_BTN_S); }
  for (const w of WORLDS) lblTex(scene, t('w_' + w), S_WORLD);
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    lblTex(scene, String(n), S_PIN);
    lblTex(scene, levelName(n), S_NAME);
    lblTex(scene, levelName(n), S_CNAME);
    lblTex(scene, levelSub(n), S_CSUB);
    lblTex(scene, levelSub(n), S_INK);
  }
  for (const k of ['mLocked', 'mWon', 'notEnough']) lblTex(scene, t(k), S_TOAST);
  lblTex(scene, t('mRun'), S_INK);
  bakeFmt(scene, 'mBricks', ['n', 'k'], S_INK, GLYPHS);
  bakeFmt(scene, 'mBricks', ['n', 'k'], S_CINK, GLYPHS);
  bakeFmt(scene, 'mRivals', ['n'], S_INK, GLYPHS);
  lblTex(scene, t('mRival1'), S_INK);
  bakeFmt(scene, 'mPar', ['p', 'g'], S_INK, GLYPHS);
  bakeFmt(scene, 'mPar', ['p', 'g'], S_CINK, GLYPHS);
  // the race card
  lblTex(scene, t('cardVs'), S_CHEAD);
  lblTex(scene, t('cardHint'), S_CSUB);
  for (const k of ['hz_none', 'hz_puddle', 'hz_sprinkler', 'hz_ball', 'hz_car', 'hz_belt']) lblTex(scene, t(k), S_CINK);
  lblTex(scene, t('you'), S_FACE);
  for (const l of LETTERS) { lblTex(scene, crewName(l), S_FACE); lblTex(scene, crewName(l), S_TILE); }
  // the summary
  for (const k of ['sBricks', 'sLayers', 'sWin', 'sSpeed', 'sStuds', 'sCounted', 'sPurse', 'sLost', 'sHearts']) bakeFmt(scene, k, ['n'], S_LINE, GLYPHS);
  bakeFmt(scene, 'sTime', ['n', 'p'], S_LINE, GLYPHS);
  lblTex(scene, t('sScore'), S_CINK);
  lblTex(scene, t('sStars'), S_RIB);
  lblTex(scene, t('rivalWin'), S_CHEAD);
  // the shop
  for (const k of ['tabCrew', 'tabWorkshop']) lblTex(scene, t(k), S_TAB);
  for (const k of ['hired', 'inUse', 'hire', 'use']) lblTex(scene, t(k), S_TAG);
  for (const k of ['buy', 'maxed']) lblTex(scene, t(k), S_BTN_S);
  bakePara(scene, t('crewNote'), S_KEYS, LAYOUT().shop.w - 80);
  lblTex(scene, t('shopKeys'), S_KEYS);
  lblTex(scene, t('welcome'), S_POP);
  for (let n = 1; n <= 3; n++) lblTex(scene, t('rankUp', { n }), S_POP);
  for (const id of UPGRADE_IDS) {
    lblTex(scene, t('up_' + id), S_UPNAME);
    bakePara(scene, t('ud_' + id), S_UPDESC, upDescW());
    for (let lv = 0; lv <= 3; lv++) lblTex(scene, effectLine(id, lv), S_UPEF);
  }
  bakeButton(scene, 'button', CREW_TILE().w, CREW_TILE().h, BLUE, false, true);
  bakeButton(scene, 'button', CREW_TILE().w, CREW_TILE().h, PURPLE, false, true);
  bakeButton(scene, 'plate', UPCARD().w, UPCARD().h, BLUE);
  for (const o of [S_PURSE, S_SCORE, S_INK, S_LINE, S_PRICE]) glyphAtlas(scene, o, GLYPHS);
}

// ------------------------------------------------------------------ the panel frame

export interface ScreenHost {
  sfx(key: string, volume?: number): void;
  touch: boolean;
}

interface Focusable { btn: KitButton; x: number; y: number }

/** An overlay screen: an optional dim layer, an optional board, keyboard focus over its buttons, toasts. */
export class Panel {
  readonly root: Phaser.GameObjects.Container;
  protected content: Phaser.GameObjects.Container;
  focus: Focusable[] = [];
  protected fi = -1;
  private toastImg: Phaser.GameObjects.Image | null = null;
  closed = false;
  protected counters: object[] = [];
  private release: () => void;

  constructor(protected scene: Phaser.Scene, protected host: ScreenHost, o: { board?: [number, number, number, number]; dim?: number } = {}) {
    const { width, height } = scene.scale;
    this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(OVERLAY_DEPTH);
    const dim = scene.add.rectangle(0, 0, width, height, 0x0e1638, o.dim ?? 0.45).setOrigin(0).setInteractive();
    dim.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev?.stopPropagation?.());
    this.root.add(dim);
    if (o.board) this.root.add(scene.add.image(o.board[2], o.board[3] + SKIN_PAD / 2, skinTexture(scene, 'board', o.board[0], o.board[1])));
    this.content = scene.add.container(0, 0);
    this.root.add(this.content);
    this.root.setAlpha(0);
    scene.tweens.add({ targets: this.root, alpha: 1, duration: 140 });
    this.release = pushModal(scene);
  }

  protected addFocus(btn: KitButton, x: number, y: number): KitButton { this.focus.push({ btn, x, y }); return btn; }

  protected showFocus(): void {
    if (this.host.touch) return;
    this.focus.forEach((f, i) => f.btn.emit(i === this.fi ? 'pointerover' : 'pointerout'));
  }

  protected moveFocus(dx: number, dy: number): boolean {
    if (!this.focus.length) return false;
    if (this.fi < 0 || this.fi >= this.focus.length) { this.fi = 0; this.showFocus(); return true; }
    const cur = this.focus[this.fi];
    let best = -1, bd = Infinity;
    this.focus.forEach((f, i) => {
      if (i === this.fi) return;
      const vx = f.x - cur.x, vy = f.y - cur.y, d = Math.hypot(vx, vy);
      if (d < 1) return;
      const along = (vx * dx + vy * dy) / d;
      if (along < 0.45) return;
      const score = d * (2 - along);
      if (score < bd) { bd = score; best = i; }
    });
    if (best >= 0) { this.fi = best; this.showFocus(); this.host.sfx('move', 0.3); return true; }
    return false;
  }

  /** Keyboard: true when the key was used. */
  key(code: string): boolean {
    if (this.closed) return false;
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.moveFocus(-1, 0); return true;
      case 'ArrowRight': case 'KeyD': this.moveFocus(1, 0); return true;
      case 'ArrowUp': case 'KeyW': this.moveFocus(0, -1); return true;
      case 'ArrowDown': case 'KeyS': this.moveFocus(0, 1); return true;
      case 'Enter': case 'Space': case 'NumpadEnter': {
        const f = this.focus[this.fi];
        if (f) f.btn.emit('pointerup', { wasTouch: false });
        return true;
      }
    }
    return false;
  }

  say(text: string, y = this.scene.scale.height - 40, x = this.scene.scale.width / 2): void {
    this.toastImg?.destroy();
    this.toastImg = fitWidth(lbl(this.scene, x, y, text, S_TOAST), this.scene.scale.width - 60);
    this.root.add(this.toastImg);
    const img = this.toastImg;
    const sc = img.scale;
    img.setScale(sc * 0.6);
    this.scene.tweens.add({ targets: img, scale: sc, duration: 180, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: img, alpha: 0, delay: 1400, duration: 300, onComplete: () => { if (this.toastImg === img) this.toastImg = null; img.destroy(); } });
  }

  protected deny(b: Phaser.GameObjects.Container, text: string, x?: number, y?: number): void {
    const x0 = (b.getData('x0') as number | undefined) ?? b.x;
    b.setData('x0', x0);
    this.scene.tweens.killTweensOf(b);
    b.x = x0;
    this.scene.tweens.add({ targets: b, x: x0 + 6, duration: 40, yoyo: true, repeat: 2, onComplete: () => { b.x = x0; } });
    this.host.sfx('deny', 0.45);
    this.say(text, y, x);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.release();
    const off = (o: Phaser.GameObjects.GameObject): void => {
      if (o.input) o.disableInteractive();
      if (o instanceof Phaser.GameObjects.Container) o.list.forEach(off);
    };
    off(this.root);
    this.scene.tweens.getTweens().forEach((tw) => { if (this.ownTween(tw)) tw.stop(); });
    this.scene.tweens.add({ targets: this.root, alpha: 0, duration: 120, onComplete: () => this.root.destroy() });
  }

  private ownTween(tw: Phaser.Tweens.Tween): boolean {
    const inside = (o: unknown): boolean => {
      for (let p = o as Phaser.GameObjects.GameObject | null; p; p = (p as Phaser.GameObjects.GameObject).parentContainer) if (p === this.root) return true;
      return false;
    };
    return tw.targets.some((o) => inside(o) || this.counters.includes(o));
  }

  protected sparkle(x: number, y: number, tint: number[], n = 30): void {
    if (this.closed) return;
    const em = this.scene.add.particles(x, y, 'bb-spark', {
      speed: { min: 120, max: 380 }, angle: { min: 0, max: 360 }, scale: { start: 0.9, end: 0 }, alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD, lifespan: { min: 300, max: 800 }, tint, emitting: false,
    });
    this.root.add(em);
    em.explode(n);
    this.scene.time.delayedCall(900, () => em.destroy());
  }

  protected button(x: number, y: number, w: number, h: number, color: number, label: string, onTap: () => void, o: { size?: 'L' | 'S'; sfx?: string | null; tapWhenOff?: boolean } = {}): KitButton {
    const style = o.size === 'S' ? S_BTN_S : S_BTN;
    const b = new KitButton(this.scene, x, y, { w, h, color, label: cap(label, style), style, sfx: o.sfx === undefined ? 'ui-click' : o.sfx, tapWhenOff: o.tapWhenOff }, onTap);
    this.content.add(b);
    this.addFocus(b, x, y);
    return b;
  }
}

const icon = (s: Phaser.Scene, x: number, y: number, key: string, size: number) => s.add.image(x, y, key).setDisplaySize(size, size);

// ------------------------------------------------------------------ the build map

export interface MapRun {
  hearts: number;
  maxHearts: number;
  score: number;
  /** Won in this run. */
  won: (n: number) => boolean;
  parK: number;
}

export interface MapActions {
  select(n: number): void;
  play(n: number): void;
  shop(): void;
}

export class MapScreen extends Panel {
  private sel: number;
  private pins: KitButton[] = [];
  private info: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, host: ScreenHost, private meta: Meta, private run: MapRun, sel: number, private act: MapActions) {
    const { w: MW, h: MH, x: MX, y: MY } = LAYOUT().map;
    super(scene, host, { board: [MW, MH, MX, MY], dim: 0 });
    const s = scene;
    this.sel = sel;
    const top = MY - MH / 2, left = MX - MW / 2;
    this.content.add(fitWidth(lbl(s, MX, top + 50, t('mapTitle'), S_TITLE), MW - 60));
    // the run: hearts, score, purse
    const ry = top + 112;
    for (let i = 0; i < run.maxHearts; i++) this.content.add(icon(s, left + 52 + i * 34, ry, i < run.hearts ? 'bb-heart' : 'bb-heart-dim', 34));
    const sx = left + 52 + run.maxHearts * 34 + 20;
    this.content.add(lbl(s, sx, ry, t('mRun'), S_INK, 0));
    this.content.add(new GlyphText(s, sx + 56, ry, String(run.score), S_PURSE, 0, GLYPHS));
    this.content.add(icon(s, left + MW - 150, ry, 'bb-stud', 38));
    this.content.add(new GlyphText(s, left + MW - 46, ry, String(meta.purse), S_PURSE, 1, GLYPHS));
    // three worlds, five races each
    const rowY = (w: number) => top + 184 + w * (MH > 700 ? 136 : 108);
    const pinX = (k: number) => left + 220 + k * 88;
    WORLDS.forEach((wd, w) => {
      const y = rowY(w);
      this.content.add(fitWidth(lbl(s, left + 34, y - 4, t('w_' + wd), S_WORLD, 0), 160));
    });
    for (let n = 1; n <= LEVEL_COUNT; n++) {
      const w = Math.floor((n - 1) / 5), k = (n - 1) % 5;
      const x = pinX(k), y = rowY(w);
      const open = n <= meta.unlocked;
      const b = new KitButton(s, x, y, { w: PIN, h: PIN, kind: 'round', color: this.pinColor(n), label: open ? String(n) : '', style: S_PIN, sfx: null, tapWhenOff: true }, () => {
        if (!open) { this.deny(b, t('mLocked'), MX, MY + MH / 2 - 24); return; }
        if (n === this.sel) this.act.play(n); else this.pick(n);
      });
      b.setEnabled(open);
      if (!open) b.addContent(s.add.image(0, -2, 'bb-lock').setDisplaySize(34, 34));
      if (run.won(n)) b.addContent(s.add.image(24, -24, 'bb-check').setDisplaySize(26, 26));
      this.content.add(b);
      this.addFocus(b, x, y);
      this.pins.push(b);
      const st = meta.stars[n - 1];
      for (let q = 0; q < 3; q++) this.content.add(icon(s, x + (q - 1) * 21, y + 44, q < st ? 'bb-star' : 'bb-star-dim', 22));
    }
    this.info = s.add.container(0, 0);
    this.content.add(this.info);
    const by = MY + MH / 2 - 64;
    this.button(left + 140, by, 200, 62, BLUE, t('shopBtn'), () => this.act.shop());
    this.button(left + MW - 150, by, 240, 70, RED, t('buildBtn'), () => this.act.play(this.sel), { sfx: 'start' });
    this.fi = sel - 1;
    this.showFocus();
    this.pick(sel, true);
  }

  private pinColor(n: number): number { return this.run.won(n) ? GREEN : n === this.meta.unlocked ? RED : n < this.meta.unlocked ? BLUE : YELLOW; }

  private pick(n: number, first = false): void {
    n = Math.max(1, Math.min(this.meta.unlocked, n));
    this.sel = n;
    this.pins.forEach((p, i) => p.setLook(this.pinColor(i + 1), i + 1 === n));
    this.drawInfo();
    if (!first) this.host.sfx('move', 0.3);
    this.act.select(n);
  }

  private drawInfo(): void {
    const { w: MW, h: MH, x: MX, y: MY } = LAYOUT().map;
    const s = this.scene, I = this.info, n = this.sel, Lv = LEVELS[n - 1];
    I.removeAll(true);
    const lx = MX - MW / 2 + 40;
    const y = MY + MH / 2 - 202;
    I.add(fitWidth(lbl(s, lx, y, levelName(n), S_NAME, 0), MW - 80));
    I.add(fitWidth(lbl(s, lx, y + 36, levelSub(n), S_INK, 0), MW - 80));
    const line2 = new FmtLine(s, lx, y + 68, S_INK, 0, GLYPHS).set('mBricks', { n: Lv.bp.bricks.length, k: Lv.bp.layers });
    I.add(line2);
    I.add(Lv.rivals === 1 ? lbl(s, lx + 300, y + 68, t('mRival1'), S_INK, 0) : new FmtLine(s, lx + 300, y + 68, S_INK, 0, GLYPHS).set('mRivals', { n: Lv.rivals }));
    I.add(new FmtLine(s, MX + MW / 2 - 40, y + 36, S_INK, 1, GLYPHS).set('mPar', { p: fmtTime(Lv.par * this.run.parK), g: fmtTime(Lv.gold * this.run.parK) }));
    if (this.run.won(n)) I.add(lbl(s, MX + MW / 2 - 40, y + 4, t('mWon'), S_INK, 1));
  }

  key(code: string): boolean {
    if (this.closed) return false;
    const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] };
    const d = dirs[code];
    if (d) {
      const before = this.fi;
      // never onto a locked pin
      for (let tries = 0; tries < 3 && this.moveFocus(d[0], d[1]); tries++) {
        const f = this.focus[this.fi], k = this.pins.indexOf(f.btn);
        if (k < 0 || k + 1 <= this.meta.unlocked) break;
      }
      const f = this.focus[this.fi], k = f ? this.pins.indexOf(f.btn) : -1;
      if (k >= 0 && k + 1 > this.meta.unlocked) { this.fi = before; this.showFocus(); }
      else if (k >= 0 && k + 1 !== this.sel) this.pick(k + 1);
      return true;
    }
    if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') {
      const f = this.focus[this.fi];
      const k = f ? this.pins.indexOf(f.btn) : -1;
      if (k >= 0) this.act.play(this.sel); else if (f) f.btn.emit('pointerup', { wasTouch: false });
      return true;
    }
    return false;
  }
}

// ------------------------------------------------------------------ the pre-race card

export interface CardData { n: number; letters: string[]; parK: number }

export class RaceCard extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, d: CardData, onBack: () => void, onStart: () => void) {
    super(scene, host, { dim: 0.12 });
    const s = scene, C = LAYOUT().card, Lv = LEVELS[d.n - 1];
    this.content.add(themeCard(s, C.x, C.y, C.w, C.h));
    const top = C.y - C.h / 2;
    this.content.add(fitWidth(lbl(s, C.x, top + 60, levelName(d.n), S_CNAME), C.w - 60));
    this.content.add(fitWidth(lbl(s, C.x, top + 100, levelSub(d.n), S_CSUB), C.w - 60));
    // you against them
    this.content.add(lbl(s, C.x, top + 148, t('cardVs'), S_CHEAD));
    const n = d.letters.length, gap = Math.min(132, (C.w - 60) / n);
    d.letters.forEach((l, i) => {
      const x = C.x + (i - (n - 1) / 2) * gap, y = top + 222;
      const face = icon(s, x, y, faceKey(s, l, BUILDER_COLORS[i], 64), i === 0 ? 92 : 80);
      this.content.add(face);
      face.setScale(0);
      s.tweens.add({ targets: face, scaleX: (i === 0 ? 92 : 80) / 64, scaleY: (i === 0 ? 92 : 80) / 64, delay: 120 + i * 110, duration: 260, ease: 'Back.easeOut' });
      this.content.add(fitWidth(lbl(s, x, y + 56, i === 0 ? t('you') : crewName(l), S_FACE), gap - 8));
    });
    const ly = top + 330;
    this.content.add(new FmtLine(s, C.x, ly, S_CINK, 0.5, GLYPHS).set('mBricks', { n: Lv.bp.bricks.length, k: Lv.bp.layers }));
    this.content.add(new FmtLine(s, C.x, ly + 36, S_CINK, 0.5, GLYPHS).set('mPar', { p: fmtTime(Lv.par * d.parK), g: fmtTime(Lv.gold * d.parK) }));
    this.content.add(fitWidth(lbl(s, C.x, ly + 72, t(hazardKey(d.n)), S_CINK), C.w - 60));
    this.content.add(fitWidth(lbl(s, C.x, ly + 108, t('cardHint'), S_CSUB), C.w - 60));
    const by = C.y + C.h / 2 + 2;
    this.button(C.x - 120, by, 200, 62, BLUE, t('back'), () => { this.close(); onBack(); }, { size: 'S' });
    this.button(C.x + 120, by, 230, 66, RED, t('start'), () => { this.close(); onStart(); }, { sfx: 'start' });
    this.fi = 1;
    this.showFocus();
  }

  key(code: string): boolean {
    if (this.closed) return false;
    if (code === 'Escape') { this.focus[0].btn.emit('pointerup', { wasTouch: false }); return true; }
    return super.key(code);
  }
}

export function hazardKey(n: number): string {
  const hz = LEVELS[n - 1].hazards.map((h) => h.k);
  if (hz.includes('belt')) return 'hz_belt';
  if (hz.includes('car')) return 'hz_car';
  if (hz.includes('ball')) return 'hz_ball';
  if (hz.includes('sprinkler')) return 'hz_sprinkler';
  if (hz.includes('puddle')) return 'hz_puddle';
  return 'hz_none';
}

// ------------------------------------------------------------------ the summary

export interface SummaryData {
  n: number;
  win: boolean;
  stars: number;
  /** Stars that are new for this race's best. */
  fresh: number;
  lines: { key: string; n: number | string; p?: string }[];
  score: number;
  counted?: number;
  purse: number;
  last: boolean;
  /** A loss: who won (letter), how far you got (%), hearts left. */
  winner?: string;
  done?: number;
  hearts?: number;
}

export class SummaryScreen extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, d: SummaryData, onReplay: () => void, onNext: () => void) {
    super(scene, host, { dim: 0.3 });
    const s = scene, W = s.scale.width, H = s.scale.height;
    const { w: SW, h: SH } = LAYOUT().sum;
    const land = SW > SH;
    const cy = H / 2 + (land ? 6 : -20);
    this.content.add(themeCard(s, W / 2, cy, SW, SH));
    const top = cy - SH / 2;
    const lx = land ? W / 2 - 250 : W / 2, rx = land ? W / 2 + 200 : W / 2;
    this.content.add(fitWidth(lbl(s, W / 2, top - 36, t(d.win ? 'sumWin' : 'sumLose'), S_TITLE), 560));
    this.content.add(fitWidth(lbl(s, W / 2, top + 56, levelName(d.n), S_CNAME), SW - 80));
    if (d.win) {
      for (let i = 0; i < 3; i++) {
        const on = i < d.stars;
        const x = lx + (i - 1) * (land ? 104 : 120), y = top + (land ? 142 : 150) + (i === 1 ? -14 : 0);
        const img = icon(s, x, y, on ? 'bb-star' : 'bb-star-dim', 96);
        this.content.add(img);
        if (on) {
          img.setScale(0);
          const sc = 96 / 64;
          s.tweens.add({
            targets: img, scale: sc, delay: 300 + i * 260, duration: 280, ease: 'Back.easeOut',
            onStart: () => { if (this.closed) return; host.sfx('star', 0.55); if (i >= d.stars - d.fresh) this.sparkle(x, y, [0xffe04a, 0xffffff], 18); },
          });
        }
      }
      const ly0 = top + (land ? 108 : 236), step = land ? 40 : 38;
      d.lines.forEach((ln, i) => {
        const line = new FmtLine(s, rx, ly0 + i * step, S_LINE, 0.5, GLYPHS).set(ln.key, ln.p !== undefined ? { n: ln.n, p: ln.p } : { n: ln.n });
        this.content.add(fitWidth(line as unknown as Phaser.GameObjects.Image, land ? 420 : 560));
        line.setAlpha(0);
        s.tweens.add({ targets: line, alpha: 1, delay: 800 + i * 110, duration: 160 });
      });
      const scY = land ? top + 258 : top + 236 + d.lines.length * step + 26;
      this.content.add(lbl(s, lx, scY, t('sScore'), S_CINK));
      const sc = new GlyphText(s, lx, scY + 50, '0', S_SCORE, 0.5, GLYPHS);
      this.content.add(sc);
      const tw = { v: 0 };
      this.counters.push(tw);
      s.tweens.add({ targets: tw, v: d.score, duration: 900, delay: 1300, ease: 'Cubic.easeOut', onUpdate: () => { if (!this.closed) sc.setText(String(Math.round(tw.v))); } });
      let yy = scY + 104;
      if (d.counted !== undefined) { this.content.add(fitWidth(new FmtLine(s, lx, yy, S_CINK, 0.5, GLYPHS).set('sCounted', { n: d.counted }) as unknown as Phaser.GameObjects.Image, land ? 420 : 560)); yy += 32; }
      this.content.add(icon(s, lx - 120, yy, 'bb-stud', 30));
      this.content.add(fitWidth(new FmtLine(s, lx + 10, yy, S_CINK, 0.5, GLYPHS).set('sPurse', { n: d.purse }) as unknown as Phaser.GameObjects.Image, land ? 360 : 480));
      if (d.fresh > 0) {
        const rib = lbl(s, land ? lx : W / 2 + 200, land ? top + 64 : top + 112, t('sStars'), S_RIB).setAngle(-7);
        this.content.add(rib);
        s.tweens.add({ targets: rib, scale: 1.1, duration: 380, yoyo: true, repeat: -1 });
      }
    } else {
      // who won, how far you got, the hearts left
      const fy = top + (land ? 170 : 190);
      if (d.winner) this.content.add(icon(s, lx, fy, faceKey(s, d.winner, 0xe8503a, 64), 120));
      this.content.add(fitWidth(lbl(s, lx, fy + 86, t('rivalWin'), S_CHEAD), land ? 400 : 560));
      const ly = land ? top + 150 : top + 380;
      this.content.add(new FmtLine(s, rx, ly, S_LINE, 0.5, GLYPHS).set('sLost', { n: d.done ?? 0 }));
      this.content.add(new FmtLine(s, rx, ly + 46, S_LINE, 0.5, GLYPHS).set('sHearts', { n: d.hearts ?? 0 }));
      for (let i = 0; i < 5 && d.hearts !== undefined; i++) {
        if (i >= Math.max(d.hearts + 1, 3)) break;
        const hi = icon(s, rx + (i - 1) * 46 - (d.hearts + 1 > 3 ? 23 : 0), ly + 106, i < d.hearts ? 'bb-heart' : 'bb-heart-dim', 40);
        this.content.add(hi);
        if (i === d.hearts) s.tweens.add({ targets: hi, scale: hi.scale * 1.35, alpha: 0.4, duration: 260, yoyo: true, repeat: 2, delay: 500 });
      }
      if (d.purse > 0) {
        this.content.add(icon(s, rx - 120, ly + 168, 'bb-stud', 30));
        this.content.add(fitWidth(new FmtLine(s, rx + 10, ly + 168, S_CINK, 0.5, GLYPHS).set('sPurse', { n: d.purse }) as unknown as Phaser.GameObjects.Image, 360));
      }
    }
    const by = cy + SH / 2 + 2;
    if (d.win) {
      this.button(W / 2 - 130, by, 200, 62, BLUE, t('replay'), () => { this.close(); onReplay(); }, { size: 'S' });
      this.button(W / 2 + 130, by, 230, 66, d.last ? GREEN : RED, t(d.last ? 'celebrate' : 'next'), () => { this.close(); onNext(); });
    } else {
      this.button(W / 2 - 130, by, 230, 66, RED, t('retry'), () => { this.close(); onReplay(); }, { size: 'S' });
      this.button(W / 2 + 130, by, 200, 62, BLUE, t('toMap'), () => { this.close(); onNext(); });
    }
    this.fi = d.win ? 1 : 0;
    this.showFocus();
  }
}

// ------------------------------------------------------------------ the shop

const CREW_TILE = (): { w: number; h: number; cols: number; gx: number; gy: number } => (isLandscape() ? { w: 150, h: 126, cols: 6, gx: 14, gy: 10 } : { w: 152, h: 156, cols: 4, gx: 12, gy: 12 });
const UPCARD = (): { w: number; h: number; cols: number } => (isLandscape() ? { w: 500, h: 210, cols: 2 } : { w: 640, h: 196, cols: 1 });
const upDescW = (): number => UPCARD().w - 300;
const UP_ICON: Record<UpgradeId, string> = { speed: 'bb-p-sneakers', dash: 'bb-brick-2x2', luck: 'bb-stud', magnet: 'bb-p-magnet' };

export interface ShopActions {
  /** The meta changed (a hire, a pick, a rank): save it. */
  changed(): void;
  close(): void;
}

export class ShopScreen extends Panel {
  private tab: 'crew' | 'workshop' = 'crew';
  private page: Phaser.GameObjects.Container;
  private tabs: KitButton[] = [];
  private purse: GlyphText;
  private picked = '';
  private pageFocus: Focusable[] = [];

  constructor(scene: Phaser.Scene, host: ScreenHost, private meta: Meta, private act: ShopActions) {
    const B = LAYOUT().shop;
    super(scene, host, { board: [B.w, B.h, B.x, B.y], dim: 0.55 });
    const s = scene, top = B.y - B.h / 2, left = B.x - B.w / 2;
    this.button(left + 104, top + 52, 170, 58, BLUE, t('back'), () => this.leave(), { size: 'S' });
    this.content.add(fitWidth(lbl(s, B.x, top + 52, t('shopTitle'), S_TITLE), 300));
    this.content.add(icon(s, left + B.w - 170, top + 52, 'bb-stud', 40));
    this.purse = new GlyphText(s, left + B.w - 44, top + 52, String(meta.purse), S_PURSE, 1, GLYPHS);
    this.content.add(this.purse);
    const ty = top + 126;
    this.tabs = [
      new KitButton(s, B.x - TABW / 2 - 8, ty, { w: TABW, h: 62, color: BLUE, label: cap(t('tabCrew'), S_TAB), style: S_TAB, sfx: null }, () => this.setTab('crew')),
      new KitButton(s, B.x + TABW / 2 + 8, ty, { w: TABW, h: 62, color: BLUE, label: cap(t('tabWorkshop'), S_TAB), style: S_TAB, sfx: null }, () => this.setTab('workshop')),
    ];
    this.tabs.forEach((b) => this.content.add(b));
    this.page = s.add.container(0, 0);
    this.content.add(this.page);
    if (!host.touch) this.content.add(fitWidth(lbl(s, B.x, top + B.h - 22, t('shopKeys'), S_KEYS), B.w - 60));
    this.setTab('crew', true);
  }

  private setTab(tab: 'crew' | 'workshop', first = false): void {
    this.tab = tab;
    this.tabs.forEach((b, i) => b.setLook(i === (tab === 'crew' ? 0 : 1) ? ORANGE : BLUE, i === (tab === 'crew' ? 0 : 1)));
    if (!first) this.host.sfx('move', 0.35);
    this.page.removeAll(true);
    this.focus = this.focus.filter((f) => !this.pageFocus.includes(f));
    this.pageFocus = [];
    if (tab === 'crew') this.crew(); else this.workshop();
    this.focus.push(...this.pageFocus);
    this.fi = this.focus.indexOf(this.pageFocus[0]);
    this.showFocus();
  }

  private pageButton(b: KitButton, x: number, y: number): void {
    this.page.add(b);
    this.pageFocus.push({ btn: b, x, y });
  }

  // ---------------------------------------------------------------- CREW

  private crew(): void {
    const s = this.scene, B = LAYOUT().shop, T = CREW_TILE();
    const top = B.y - B.h / 2;
    const rows = Math.ceil(LETTERS.length / T.cols);
    const gridW = T.cols * T.w + (T.cols - 1) * T.gx;
    const y0 = top + (isLandscape() ? 172 : 196) + T.h / 2;
    LETTERS.forEach((l, i) => {
      const r = Math.floor(i / T.cols), k = i % T.cols;
      const x = B.x - gridW / 2 + T.w / 2 + k * (T.w + T.gx), y = y0 + r * (T.h + T.gy);
      const owned = this.meta.owned.includes(l), hero = this.meta.hero === l;
      const b = new KitButton(s, x, y, { w: T.w, h: T.h, color: owned ? BLUE : PURPLE, sfx: null, on: hero }, () => this.tapCrew(l));
      const fs = Math.min(T.w * 0.62, T.h - 56);
      b.addContent(s.add.image(0, -T.h / 2 + 8 + fs / 2, faceKey(s, l)).setDisplaySize(fs, fs));
      b.addContent(fitWidth(lbl(s, 0, T.h / 2 - 40, crewName(l), S_TILE), T.w - 14));
      if (hero) b.addContent(lbl(s, 0, T.h / 2 - 20, t('inUse'), S_TAG));
      else if (owned) b.addContent(lbl(s, 0, T.h / 2 - 20, t(this.picked === l ? 'use' : 'hired'), S_TAG));
      else {
        b.addContent(s.add.image(-24, T.h / 2 - 20, 'bb-stud').setDisplaySize(22, 22));
        b.addContent(new GlyphText(s, 8, T.h / 2 - 20, String(CREW_PRICE[l]), S_PRICE, 0.5, GLYPHS));
        if (this.picked === l) b.setLook(PURPLE, true);
      }
      this.pageButton(b, x, y);
    });
    void rows;
    if (isLandscape()) { /* the note sits under the grid */ }
    const ny = y0 + rows * (T.h + T.gy) - T.h / 2 - 4;
    const note = new Para(s, B.x, ny, t('crewNote'), S_KEYS, B.w - 80, 0.5);
    this.page.add(note);
  }

  private tapCrew(l: string): void {
    const m = this.meta;
    if (m.owned.includes(l)) {
      if (m.hero === l) return;
      m.hero = l;
      this.host.sfx('pick', 0.5);
      this.act.changed();
      this.picked = '';
      this.redraw(l);
      return;
    }
    if (this.picked !== l) { this.picked = l; this.host.sfx('move', 0.35); this.redraw(l); return; }
    const price = CREW_PRICE[l];
    const tile = this.pageFocus[LETTERS.indexOf(l)]?.btn;
    if (m.purse < price) { if (tile) this.deny(tile, t('notEnough')); return; }
    m.purse -= price;
    m.owned.push(l);
    m.hero = l;
    this.picked = '';
    this.act.changed();
    this.host.sfx('buy', 0.6);
    this.redraw(l);
    const f = this.pageFocus[LETTERS.indexOf(l)];
    if (f) { this.sparkle(f.x, f.y, [0xffe04a, 0xffffff, 0x8ad0ff], 30); this.pop(t('welcome'), f.x, f.y - 40); }
  }

  private redraw(l: string): void {
    this.purse.setText(String(this.meta.purse));
    const keep = this.fi;
    this.setTab(this.tab, true);
    const k = LETTERS.indexOf(l);
    if (k >= 0 && this.tab === 'crew') { this.fi = this.focus.indexOf(this.pageFocus[k]); this.showFocus(); } else { this.fi = keep; this.showFocus(); }
  }

  private pop(text: string, x: number, y: number): void {
    const img = lbl(this.scene, Phaser.Math.Clamp(x, 200, this.scene.scale.width - 200), y, text, S_POP);
    this.root.add(img);
    img.setScale(0.4);
    this.scene.tweens.add({ targets: img, scale: 1, duration: 220, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: img, y: y - 50, alpha: 0, delay: 900, duration: 400, onComplete: () => img.destroy() });
  }

  // ---------------------------------------------------------------- WORKSHOP

  private workshop(): void {
    const s = this.scene, B = LAYOUT().shop, U = UPCARD();
    const top = B.y - B.h / 2;
    const gx = 18, gy = 16;
    const gridW = U.cols * U.w + (U.cols - 1) * gx;
    UPGRADE_IDS.forEach((id, i) => {
      const r = Math.floor(i / U.cols), k = i % U.cols;
      const x = B.x - gridW / 2 + U.w / 2 + k * (U.w + gx), y = top + 196 + U.h / 2 + r * (U.h + gy);
      const card = s.add.image(x, y + SKIN_PAD / 2, skinTexture(s, 'plate', U.w, U.h, 'up', BLUE));
      this.page.add(card);
      const lv = this.meta.ranks[id];
      const ic = s.add.image(x - U.w / 2 + 66, y - 10, UP_ICON[id]).setDisplaySize(84, 84);
      if (id === 'dash') ic.setTint(0xffc42e);
      this.page.add(ic);
      // rank pips: three studs
      for (let q = 0; q < 3; q++) this.page.add(s.add.image(x - U.w / 2 + 40 + q * 27, y + U.h / 2 - 44, q < lv ? 'bb-stud' : 'bb-stud-s').setDisplaySize(24, 24).setAlpha(q < lv ? 1 : 0.45));
      const tx = x - U.w / 2 + 128;
      this.page.add(fitWidth(lbl(s, tx, y - U.h / 2 + 40, t('up_' + id), S_UPNAME, 0), U.w - 150));
      const para = new Para(s, tx, y - U.h / 2 + 64, t('ud_' + id), S_UPDESC, upDescW(), 0);
      this.page.add(para);
      this.page.add(fitWidth(lbl(s, tx, y + U.h / 2 - 46, effectLine(id, lv), S_UPEF, 0), U.w - 150 - 150));
      const max = lv >= 3;
      const price = max ? 0 : UPGRADE_PRICES[lv];
      const bx = x + U.w / 2 - 86, by = y + U.h / 2 - 44;
      const b = new KitButton(s, bx, by, { w: 130, h: 50, color: max ? BLUE : GREEN, label: max ? cap(t('maxed'), S_BTN_S) : undefined, style: S_BTN_S, sfx: null, tapWhenOff: true }, () => this.buy(id, b));
      if (!max) {
        b.addContent(s.add.image(-36, -2, 'bb-stud').setDisplaySize(26, 26));
        b.addContent(new GlyphText(s, 12, -2, String(price), S_PRICE, 0.5, GLYPHS));
      }
      b.setEnabled(!max);
      this.pageButton(b, bx, by);
    });
  }

  private buy(id: UpgradeId, b: KitButton): void {
    const m = this.meta, lv = m.ranks[id];
    if (lv >= 3) return;
    const price = UPGRADE_PRICES[lv];
    if (m.purse < price) { this.deny(b, t('notEnough')); return; }
    m.purse -= price;
    m.ranks[id] = lv + 1;
    this.act.changed();
    this.host.sfx('buy', 0.6);
    const f = this.pageFocus.find((q) => q.btn === b);
    this.redraw('');
    if (f) { this.sparkle(f.x, f.y, [0x7dffa0, 0xffffff], 26); this.pop(t('rankUp', { n: lv + 1 }), f.x - 120, f.y - 40); }
  }

  private leave(): void { this.close(); this.act.close(); }

  key(code: string): boolean {
    if (this.closed) return false;
    if (code === 'Escape' || code === 'Backspace') { this.leave(); return true; }
    if (code === 'Tab' || code === 'KeyQ' || code === 'KeyE') { this.setTab(this.tab === 'crew' ? 'workshop' : 'crew'); return true; }
    return super.key(code);
  }
}
