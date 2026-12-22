// Corner Market: the inner screens, in the menu theme (theme.ts): kraft cardboard boards with
// packing tape, enamel shop-sign buttons, till-roll receipt cards.
//   - The calendar (after PLAY): the ten days as calendar pages with the stars won; the chosen day's
//     name, its shoppers and goods, the idea it brings and its best; UPGRADES and OPEN SHOP. The
//     chosen day's shop stands live beside the board (landscape) or above it (portrait).
//   - The upgrades: seven upgrades with their level, what they do and their price in savings.
//   - The day-done card: the three stars popping in with what each was for, the sales, the tips,
//     the happy and unhappy shoppers, the day's score counting up, the run total and the savings;
//     UPGRADES and NEXT DAY (CELEBRATE after the last day).
//   - The tutorial (first day, first time): a goal card (keep the shoppers happy; the take, fill, ring
//     up loop), then three guided tasks on a strip of till roll while the shop clock waits (TaskBar).
// The game is adaptive: every screen reads its geometry from LAYOUT, chosen once at boot.
// Touch: tap. Keyboard and pad: arrows move, Enter presses, Esc goes back. Everything is painted under
// the Ayvago boot screen (prebakeScreens): opening a screen only places images and glyph numbers.
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, skinTexture, SKIN_PAD, bakeButton, bakeFmt, bakePara, glyphAtlas, themeCard,
  labelAt, fitWidth, GlyphText, FmtLine, Para, KitButton, pushModal, wrapLines, type LabelStyle,
} from '@core';
import { DAYS, PRODUCTS, UPGRADES, UPGRADE_COST, STAR2, type Tune, type UpgradeId } from './defs';
import { totalStars, DAY_COUNT, type Meta } from './meta';
import { makeArt, productKey, upgradeKey } from './art';
import { INK, RED, TEAL, SUN, LEAF, BERRY } from './paint';

export const OVERLAY_DEPTH = 9400;

interface Layout {
  cal: { w: number; h: number; x: number; y: number };
  shop: { w: number; h: number; x: number; y: number };
  sum: { w: number; h: number };
  coach: { w: number; h: number; x: number; y: number };
  task: { w: number; h: number; x: number; y: number };
}
const PORTRAIT: Layout = {
  cal: { w: 692, h: 790, x: 360, y: 872 },
  shop: { w: 700, h: 1150, x: 360, y: 652 },
  sum: { w: 640, h: 800 },
  coach: { w: 660, h: 344, x: 360, y: 900 },
  task: { w: 640, h: 104, x: 360, y: 980 },
};
const LANDSCAPE: Layout = {
  cal: { w: 660, h: 690, x: 346, y: 364 },
  shop: { w: 1200, h: 660, x: 640, y: 370 },
  sum: { w: 940, h: 540 },
  coach: { w: 680, h: 340, x: 900, y: 488 },
  task: { w: 700, h: 92, x: 640, y: 664 },
};
let layoutNow: Layout | null = null;
export const LAYOUT = (): Layout => (layoutNow ??= isLandscape() ? LANDSCAPE : PORTRAIT);
/** The themed cards the core paints ahead (the day-done card and the tutorial card in this orientation). */
export const screenCards = (): { w: number; h: number }[] => [LAYOUT().sum, { w: LAYOUT().coach.w, h: LAYOUT().coach.h }, { w: LAYOUT().task.w, h: LAYOUT().task.h }];

const CREAMT = '#fff6e6';
export const S_TITLE: LabelStyle = { size: 50, fill: ['#ffffff', '#fff0c0', '#ffc84a'], stroke: INK, strokeWidth: 9 };
const S_BTN: LabelStyle = { size: 30 };
const S_BTN_S: LabelStyle = { size: 25 };
const S_SMALL: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_INK: LabelStyle = { size: 20, color: CREAMT, stroke: INK, strokeWidth: 4, body: true };
const S_NOTE: LabelStyle = { size: 17, color: '#fff2dc', stroke: INK, strokeWidth: 3, body: true };
const S_NAME: LabelStyle = { size: 38, color: '#ffffff', stroke: INK, strokeWidth: 7 };
const S_FRESH: LabelStyle = { size: 18, color: '#ffffff', stroke: INK, strokeWidth: 4, body: true };
const S_PIN: LabelStyle = { size: 34, color: '#ffffff', stroke: INK, strokeWidth: 6 };
const S_NUM: LabelStyle = { size: 26, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_PRICE: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 4 };
const S_SCORE: LabelStyle = { size: 60, fill: ['#ffffff', '#fff0c0', '#ffc84a'], stroke: INK, strokeWidth: 9 };
const S_TOAST: LabelStyle = { size: 24, color: '#ffffff', stroke: INK, strokeWidth: 6 };
const S_RIB: LabelStyle = { size: 24, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_NEW: LabelStyle = { size: 17, color: INK, stroke: null, shadow: false };
const S_UNAME: LabelStyle = { size: 28, color: '#ffffff', stroke: INK, strokeWidth: 6 };
const S_UDESC: LabelStyle = { size: 17, color: '#fff2dc', stroke: INK, strokeWidth: 3, body: true };
// on the receipt cards: ink
const S_LINE: LabelStyle = { size: 25, color: '#2a1820', stroke: null, shadow: false };
const S_CAP: LabelStyle = { size: 15, color: '#8a3a30', stroke: null, shadow: false, body: true };
const S_CNAME: LabelStyle = { size: 32, color: '#c2362c', stroke: null, shadow: false };
const S_CINK: LabelStyle = { size: 19, color: '#2a1820', stroke: null, shadow: false, body: true };
const S_COACH: LabelStyle = { size: 21, color: '#2a1820', stroke: null, shadow: false, body: true };
const S_LOOP: LabelStyle = { size: 18, color: '#8a3a30', stroke: null, shadow: false, body: true };
const S_TASK: LabelStyle = { size: 20, color: '#2a1820', stroke: null, shadow: false, body: true };
const S_STEP: LabelStyle = { size: 26, color: '#c2362c', stroke: null, shadow: false };
const GLYPHS = '0123456789:/.,+-−×★% ';
const BTN_SIZES: [number, number, number][] = [[280, 70, RED], [250, 66, TEAL], [200, 60, TEAL], [230, 66, RED], [172, 66, LEAF], [172, 66, TEAL]];

const coachW = (): number => LAYOUT().coach.w - 84;
const taskW = (): number => LAYOUT().task.w - 196;
/** The guided tasks of the first day: the picture beside each. */
export const TASK_ICONS = ['cm-box', 'cm-p-bread', 'cm-till'];
/** The upgrades screen: two columns in landscape (four and three rows), one column of seven in portrait. */
const shopCols = (): number => (isLandscape() ? 2 : 1);
const shopRowW = (): number => (isLandscape() ? 560 : 640);

export function prebakeScreens(scene: Phaser.Scene): void {
  makeArt(scene);
  const L = LAYOUT();
  skinTexture(scene, 'board', L.cal.w, L.cal.h);
  skinTexture(scene, 'board', L.shop.w, L.shop.h);
  skinTexture(scene, 'plate', shopRowW(), 112);
  for (const c of screenCards()) themeCard(scene, 0, 0, c.w, c.h).destroy();
  for (const k of ['mapTitle', 'clearTitle', 'shopTitle']) labelTexture(scene, t(k), S_TITLE);
  for (const [w, h, c] of BTN_SIZES) bakeButton(scene, 'button', w, h, c, true, true);
  for (const h of [92, 84]) { bakeButton(scene, 'button', 104, h, TEAL, true, true); bakeButton(scene, 'button', 104, h, SUN, true, true); }
  for (const k of ['open', 'upgrades', 'cont', 'finish', 'next', 'skip', 'go', 'back']) { labelTexture(scene, t(k), S_BTN); labelTexture(scene, t(k), S_BTN_S); }
  for (const k of ['buy', 'maxed']) labelTexture(scene, t(k), S_SMALL);
  for (const k of ['locked', 'bought']) labelTexture(scene, t(k), S_TOAST);
  for (let n = 1; n <= DAY_COUNT; n++) {
    labelTexture(scene, t('d' + n), S_NAME); labelTexture(scene, t('dayN', { n }), S_SMALL); labelTexture(scene, String(n), S_PIN); labelTexture(scene, t('d' + n), S_CNAME);
  }
  for (const f of new Set(DAYS.map((d) => d.fresh).filter(Boolean))) bakePara(scene, t('f_' + f), S_FRESH, L.cal.w - 200);
  for (const k of ['mShoppers', 'mBest']) bakeFmt(scene, k, ['n'], S_INK, GLYPHS);
  bakeFmt(scene, 'needMore', ['n'], S_TOAST, GLYPHS);
  labelTexture(scene, t('mNew'), S_NEW);
  for (const k of ['mFrom', 'mWin']) labelTexture(scene, t(k), S_NOTE);
  for (const u of UPGRADES) {
    labelTexture(scene, t('u_' + u), S_UNAME);
    labelTexture(scene, t('ud_' + u), S_UDESC);
  }
  labelTexture(scene, t('st1'), S_CAP);
  labelTexture(scene, t('st2', { n: Math.round(STAR2 * 100) }), S_CAP);
  labelTexture(scene, t('st3'), S_CAP);
  for (const k of ['cSales', 'cTips', 'cHappy', 'cSad']) labelTexture(scene, t(k), S_LINE);
  for (const k of ['cRun', 'cSaved']) bakeFmt(scene, k, ['n'], S_CINK, GLYPHS);
  labelTexture(scene, t('cScore'), S_CINK);
  labelTexture(scene, t('cNew'), S_RIB);
  for (const k of ['cWinNote', 'cBankNote', 'cPerfect']) labelTexture(scene, t(k), S_CINK);
  labelTexture(scene, t('tutGoalT'), S_CNAME);
  bakePara(scene, t('tutGoal'), S_COACH, coachW());
  for (const k of [1, 2, 3]) { labelTexture(scene, t(`tutLoop${k}`), S_LOOP); bakePara(scene, t(`task${k}`), S_TASK, taskW()); labelTexture(scene, `${k}/3`, S_STEP); }
  for (const o of [S_SCORE, S_NUM, S_INK, S_LINE, S_PRICE]) glyphAtlas(scene, o, GLYPHS);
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

  constructor(protected scene: Phaser.Scene, protected host: ScreenHost, o: { board?: [number, number, number, number]; title?: string; titleY?: number; titleX?: number; dim?: number; block?: boolean } = {}) {
    const { width, height } = scene.scale;
    this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(OVERLAY_DEPTH);
    if (o.block !== false) {
      const dim = scene.add.rectangle(0, 0, width, height, 0x200a10, o.dim ?? 0.45).setOrigin(0).setInteractive();
      dim.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev?.stopPropagation?.());
      this.root.add(dim);
    }
    if (o.board) this.root.add(scene.add.image(o.board[2], o.board[3] + SKIN_PAD / 2, skinTexture(scene, 'board', o.board[0], o.board[1])));
    if (o.title) this.root.add(fitWidth(labelAt(scene, o.titleX ?? width / 2, o.titleY ?? 64, o.title, S_TITLE), 520));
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

  protected moveFocus(dx: number, dy: number): void {
    if (!this.focus.length) return;
    if (this.fi < 0 || this.fi >= this.focus.length) { this.fi = 0; this.showFocus(); return; }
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
    if (best >= 0) { this.fi = best; this.showFocus(); this.host.sfx('move', 0.3); }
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
      case 'Escape': case 'KeyX': this.escape(); return true;
    }
    return false;
  }

  protected escape(): void { /* screens with a way back override this */ }

  say(text: string, y = this.scene.scale.height - 40, x = this.scene.scale.width / 2, style: LabelStyle = S_TOAST): void {
    this.toastImg?.destroy();
    this.toastImg = labelAt(this.scene, x, y, text, style);
    this.root.add(this.toastImg);
    const img = this.toastImg;
    img.setScale(0.6);
    this.scene.tweens.add({ targets: img, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: img, alpha: 0, delay: 1300, duration: 300, onComplete: () => { if (this.toastImg === img) this.toastImg = null; img.destroy(); } });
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
    // a tween that has already been destroyed has no targets left
    return (tw.targets ?? []).some((o) => inside(o) || this.counters.includes(o));
  }

  protected sparkle(x: number, y: number, tint: number[], n = 30): void {
    if (this.closed) return;
    const em = this.scene.add.particles(x, y, 'cm-spark', {
      speed: { min: 120, max: 380 }, angle: { min: 0, max: 360 }, scale: { start: 1.1, end: 0 }, alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD, lifespan: { min: 300, max: 800 }, tint, emitting: false,
    });
    this.root.add(em);
    em.explode(n);
    this.scene.time.delayedCall(900, () => em.destroy());
  }

  protected button(x: number, y: number, w: number, h: number, color: number, label: string, onTap: () => void, o: { size?: 'L' | 'S'; sfx?: string | null; tapWhenOff?: boolean } = {}): KitButton {
    const b = new KitButton(this.scene, x, y, { w, h, color, label, style: o.size === 'S' ? S_BTN_S : S_BTN, sfx: o.sfx === undefined ? 'ui-click' : o.sfx, tapWhenOff: o.tapWhenOff }, onTap);
    this.content.add(b);
    this.addFocus(b, x, y);
    return b;
  }

  /** The savings on a price tag (top right of a board). */
  protected savingsTag(x: number, y: number, n: number): GlyphText {
    this.content.add(this.scene.add.image(x, y, 'cm-tag').setScale(0.9));
    this.content.add(icon(this.scene, x - 52, y, 'cm-coin', 36));
    const g = new GlyphText(this.scene, x - 28, y + 1, String(n), S_NUM, 0, GLYPHS);
    this.content.add(g);
    return g;
  }
}

const icon = (s: Phaser.Scene, x: number, y: number, key: string, size: number) => s.add.image(x, y, key).setDisplaySize(size, size);

// ------------------------------------------------------------------ the calendar

export interface CalendarActions {
  select(n: number): void;
  play(n: number): void;
  upgrades(): void;
}

export class CalendarScreen extends Panel {
  private sel: number;
  private pins: KitButton[] = [];
  private info: Phaser.GameObjects.Container;
  private playBtn: KitButton;

  constructor(scene: Phaser.Scene, host: ScreenHost, private meta: Meta, sel: number, private tune: Tune, private act: CalendarActions) {
    const { w: MW, h: MH, x: MX, y: MY } = LAYOUT().cal;
    super(scene, host, { board: [MW, MH, MX, MY], title: t('mapTitle'), titleX: MX - 24, titleY: MY - MH / 2 + 60, dim: 0 });
    const s = scene;
    this.sel = sel;
    const top = MY - MH / 2;
    this.content.add(icon(s, MX - MW / 2 + 52, top + 60, 'cm-star', 40));
    this.content.add(new GlyphText(s, MX - MW / 2 + 76, top + 62, totalStars(meta) + '/' + DAY_COUNT * 3, S_NUM, 0, GLYPHS));
    this.savingsTag(MX + MW / 2 - 108, top + 60, meta.savings);
    // ten calendar pages in two rows
    const step = Math.min(124, (MW - 70) / 5);
    const tall = MH > 740;
    const pos = (n: number) => ({ x: MX + (((n - 1) % 5) - 2) * step, y: top + (n <= 5 ? (tall ? 160 : 142) : (tall ? 290 : 252)) });
    for (let n = 1; n <= DAY_COUNT; n++) {
      const p = pos(n), open = n <= meta.unlocked;
      const b = new KitButton(s, p.x, p.y, { w: 104, h: tall ? 92 : 84, color: TEAL, label: open ? String(n) : '', style: S_PIN, sfx: null, tapWhenOff: true }, () => {
        if (!open) { this.deny(b, t('locked'), MX, MY + MH / 2 - 120); return; }
        if (n === this.sel) this.act.play(n); else this.pick(n);
      });
      b.setEnabled(open);
      if (!open) b.addContent(s.add.image(0, -2, 'cm-lock').setDisplaySize(40, 40));
      this.content.add(b);
      this.pins.push(b);
      this.addFocus(b, p.x, p.y);
      const got = meta.best[n - 1].stars;
      for (let k = 0; k < 3; k++) this.content.add(icon(s, p.x + (k - 1) * 22, p.y + (tall ? 58 : 54), k < got ? 'cm-star' : 'cm-star-dim', 24));
    }
    this.info = s.add.container(0, 0);
    this.content.add(this.info);
    const by = MY + MH / 2 - 62;
    this.button(MX - 150, by, 250, 66, TEAL, t('upgrades'), () => this.act.upgrades(), { size: 'S' });
    this.playBtn = this.button(MX + 130, by, 280, 70, RED, t('open'), () => this.act.play(this.sel), { sfx: 'start' });
    this.fi = this.focus.length - 1;
    this.showFocus();
    this.pick(sel, true);
  }

  private pick(n: number, first = false): void {
    n = Math.max(1, Math.min(DAY_COUNT, Math.min(this.meta.unlocked, n)));
    this.sel = n;
    this.pins.forEach((p, i) => p.setLook(i + 1 === n ? SUN : TEAL, i + 1 === n));
    this.drawInfo();
    if (!first) this.host.sfx('move', 0.3);
    this.act.select(n);
  }

  private drawInfo(): void {
    const { w: MW, h: MH, x: MX, y: MY } = LAYOUT().cal;
    const s = this.scene, I = this.info, n = this.sel, def = DAYS[n - 1];
    I.removeAll(true);
    const top = MY - MH / 2, lx = MX - MW / 2 + 44;
    const y = top + (MH > 740 ? 420 : 384);
    I.add(labelAt(s, lx, y - 30, t('dayN', { n }), S_SMALL, 0));
    I.add(fitWidth(labelAt(s, lx, y + 10, t('d' + n), S_NAME, 0), MW - 300));
    I.add(new FmtLine(s, lx, y + 54, S_INK, 0, GLYPHS).set('mShoppers', { n: def.customers }));
    // the goods on sale
    let gx = lx + 190;
    for (const p of PRODUCTS) {
      const on = def.products.includes(p);
      const img = icon(s, gx, y + 54, productKey(p), 40).setAlpha(on ? 1 : 0.22);
      I.add(img);
      gx += 44;
    }
    if (def.fresh) {
      I.add(s.add.image(lx + 34, y + 104, 'cm-pill'));
      I.add(labelAt(s, lx + 34, y + 104, t('mNew'), S_NEW));
      I.add(new Para(s, lx + 84, y + 92, t('f_' + def.fresh), S_FRESH, MW - 200, 0, 22));
    }
    I.add(fitWidth(labelAt(s, MX, y + (MH > 740 ? 196 : 178), t(n === 1 ? 'mWin' : 'mFrom'), S_NOTE), MW - 80));
    const b = this.meta.best[n - 1];
    for (let k = 0; k < 3; k++) I.add(icon(s, MX + MW / 2 - 150 + k * 40, y - 26, k < b.stars ? 'cm-star' : 'cm-star-dim', 38));
    if (b.score > 0) I.add(new FmtLine(s, MX + MW / 2 - 44, y + 14, S_INK, 1, GLYPHS).set('mBest', { n: b.score }));
    void this.tune;
  }

  key(code: string): boolean {
    if (this.closed) return false;
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.pick(this.sel - 1); return true;
      case 'ArrowRight': case 'KeyD': this.pick(this.sel + 1); return true;
      case 'ArrowUp': case 'KeyW': if (this.sel > 5) this.pick(this.sel - 5); return true;
      case 'ArrowDown': case 'KeyS': if (this.sel <= 5) this.pick(this.sel + 5); return true;
      case 'KeyU': case 'Tab': this.act.upgrades(); return true;
      case 'Enter': case 'Space': case 'NumpadEnter': this.playBtn.emit('pointerup', { wasTouch: false }); return true;
    }
    return false;
  }
}

// ------------------------------------------------------------------ the upgrades

export class ShopScreen extends Panel {
  private purse: GlyphText;
  private rows: { id: UpgradeId; btn: KitButton; pips: Phaser.GameObjects.Image[]; price: GlyphText | null; coin: Phaser.GameObjects.Image | null }[] = [];

  constructor(scene: Phaser.Scene, host: ScreenHost, private meta: Meta, private onBuy: (id: UpgradeId) => boolean, private onBack: () => void) {
    const { w: MW, h: MH, x: MX, y: MY } = LAYOUT().shop;
    super(scene, host, { board: [MW, MH, MX, MY], title: t('shopTitle'), titleX: MX, titleY: MY - MH / 2 + 58, dim: 0.55 });
    const s = scene;
    const top = MY - MH / 2;
    const land = isLandscape();
    // the savings: beside the title in landscape, under it on the right in portrait
    this.purse = this.savingsTag(MX + MW / 2 - 118, top + (land ? 58 : 116), meta.savings);
    const cols = shopCols(), RW = shopRowW(), RH = 112;
    const per = Math.ceil(UPGRADES.length / cols);
    const gap = cols === 2 ? 122 : 128;
    UPGRADES.forEach((id, i) => {
      const col = Math.floor(i / per), row = i % per;
      const cx0 = cols === 2 ? MX + (col === 0 ? -1 : 1) * (RW / 2 + 14) : MX;
      const cy0 = top + (land ? 150 : 200) + row * gap;
      this.content.add(s.add.image(cx0, cy0 + SKIN_PAD / 2, skinTexture(s, 'plate', RW, RH)));
      const lx = cx0 - RW / 2;
      this.content.add(icon(s, lx + 58, cy0, upgradeKey(id), 72));
      this.content.add(fitWidth(labelAt(s, lx + 108, cy0 - 20, t('u_' + id), S_UNAME, 0), RW - 330));
      this.content.add(fitWidth(labelAt(s, lx + 108, cy0 + 20, t('ud_' + id), S_UDESC, 0), RW - 300));
      const pips: Phaser.GameObjects.Image[] = [];
      const levels = UPGRADE_COST[id].length;
      for (let k = 0; k < levels; k++) { const p = icon(s, cx0 + RW / 2 - 98 + (k - (levels - 1) / 2) * 26, cy0 - 34, 'cm-star-dim', 22); pips.push(p); this.content.add(p); }
      const bx = cx0 + RW / 2 - 98;
      const btn = new KitButton(s, bx, cy0 + 14, { w: 172, h: 66, color: LEAF, label: '', style: S_SMALL, sfx: null, tapWhenOff: true }, () => this.buy(i));
      this.content.add(btn);
      this.addFocus(btn, bx, cy0 + 14);
      this.rows.push({ id, btn, pips, price: null, coin: null });
    });
    const by = MY + MH / 2 - 56;
    this.button(MX, by, 230, 66, RED, t('back'), () => this.escape(), { size: 'S' });
    this.fi = 0;
    this.refresh();
    this.showFocus();
  }

  private refresh(): void {
    const s = this.scene;
    this.purse.setText(String(this.meta.savings));
    for (const r of this.rows) {
      const lvl = this.meta.up[r.id], costs = UPGRADE_COST[r.id];
      r.pips.forEach((p, k) => p.setTexture(k < lvl ? 'cm-star' : 'cm-star-dim'));
      r.price?.destroy(); r.coin?.destroy(); r.price = null; r.coin = null;
      if (lvl >= costs.length) {
        r.btn.setLabel(t('maxed')).setColor(TEAL).setEnabled(false);
        continue;
      }
      const cost = costs[lvl];
      r.btn.setLabel(t('buy'), -13).setColor(LEAF).setEnabled(this.meta.savings >= cost);
      r.coin = s.add.image(-30, 14, 'cm-coin').setDisplaySize(24, 24);
      r.price = new GlyphText(s, -14, 15, String(cost), S_PRICE, 0, GLYPHS);
      r.btn.addContent(r.coin, r.price);
    }
  }

  private buy(i: number): void {
    const r = this.rows[i];
    const lvl = this.meta.up[r.id], costs = UPGRADE_COST[r.id];
    if (lvl >= costs.length) { this.host.sfx('deny', 0.35); return; }
    if (this.meta.savings < costs[lvl]) {
      this.host.sfx('deny', 0.45);
      const x0 = (r.btn.getData('x0') as number | undefined) ?? r.btn.x;
      r.btn.setData('x0', x0);
      this.scene.tweens.add({ targets: r.btn, x: x0 + 6, duration: 40, yoyo: true, repeat: 2, onComplete: () => { r.btn.x = x0; } });
      this.sayNeed(costs[lvl] - this.meta.savings);
      return;
    }
    if (!this.onBuy(r.id)) return;
    this.host.sfx('buy', 0.6);
    this.sparkle(r.btn.x, r.btn.y, [0xffd84a, 0xffffff, 0x5ad86a], 24);
    this.say(t('bought'), LAYOUT().shop.y + LAYOUT().shop.h / 2 - 120);
    this.refresh();
  }

  private sayNeed(n: number): void {
    const L = LAYOUT().shop;
    const line = new FmtLine(this.scene, L.x, L.y + L.h / 2 - 120, S_TOAST, 0.5, GLYPHS).set('needMore', { n });
    this.root.add(line);
    this.scene.tweens.add({ targets: line, alpha: 0, delay: 1300, duration: 300, onComplete: () => line.destroy() });
  }

  protected escape(): void { if (this.closed) return; this.close(); this.onBack(); }
}

// ------------------------------------------------------------------ the day-done card

export interface ClearData {
  n: number;
  stars: number;
  newStars: boolean[];
  sales: number;
  tips: number;
  happy: number;
  total: number;
  sad: number;
  score: number;
  run: number;
  saved: number;
  newBest: boolean;
  perfect: boolean;
  /** After the last day: why it is (or is not) the grand opening's win. */
  note?: string;
}

export class ClearScreen extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, d: ClearData, onNext: () => void, onUpgrades: () => void) {
    super(scene, host, { dim: 0.35 });
    const s = scene, W = s.scale.width, H = s.scale.height;
    const { w: SW, h: SH } = LAYOUT().sum;
    const land = SW > SH;
    const cy = land ? H / 2 - 14 : H / 2 + 6;
    this.content.add(themeCard(s, W / 2, cy, SW, SH));
    const top = cy - SH / 2;
    const lx = land ? W / 2 - 225 : W / 2, rx = land ? W / 2 + 225 : W / 2;
    this.content.add(fitWidth(labelAt(s, W / 2, top + (land ? 64 : 74), t('clearTitle'), S_TITLE), 560));
    this.content.add(fitWidth(labelAt(s, W / 2, top + (land ? 116 : 128), t('d' + d.n), S_CNAME), 480));
    const caps = [t('st1'), t('st2', { n: Math.round(STAR2 * 100) }), t('st3')];
    for (let i = 0; i < 3; i++) {
      const on = i < d.stars;
      const x = lx + (i - 1) * (land ? 136 : 168), y = top + (land ? 210 : 226);
      const img = icon(s, x, y, on ? 'cm-star' : 'cm-star-dim', 90);
      this.content.add(img);
      this.content.add(fitWidth(labelAt(s, x, y + 60, caps[i], S_CAP), land ? 126 : 150));
      if (on) {
        img.setScale(0);
        const sc = 90 / 96;
        s.tweens.add({ targets: img, scale: sc, delay: 250 + i * 260, duration: 260, ease: 'Back.easeOut', onStart: () => { if (this.closed) return; host.sfx('star', 0.55); if (d.newStars[i]) this.sparkle(x, y, [0xffd25a, 0xffffff, 0xff8a6a], 18); } });
      }
    }
    // the receipt's lines: a label left, the value right
    const lines: [string, string][] = [['cSales', String(d.sales)], ['cTips', String(d.tips)], ['cHappy', `${d.happy}/${d.total}`], ['cSad', String(d.sad)]];
    const lw = land ? 380 : 470, ly0 = top + (land ? 172 : 340), lstep = land ? 44 : 42;
    lines.forEach(([k, v], i) => {
      const yy = ly0 + i * lstep;
      this.content.add(labelAt(s, rx - lw / 2, yy, t(k), S_LINE, 0));
      if (k !== 'cHappy' && k !== 'cSad') this.content.add(icon(s, rx + lw / 2 - 18, yy, 'cm-coin', 26));
      this.content.add(new GlyphText(s, rx + lw / 2 - (k === 'cHappy' || k === 'cSad' ? 0 : 36), yy + 1, v, S_LINE, 1, GLYPHS));
      const dots = s.add.graphics();
      dots.fillStyle(0x2a1820, 0.25);
      for (let x = rx - lw / 2 + 4; x < rx + lw / 2; x += 8) dots.fillRect(x, yy + 18, 3, 1.6);
      this.content.add(dots);
    });
    if (d.perfect) this.content.add(fitWidth(labelAt(s, rx, ly0 + lines.length * lstep + 6, t('cPerfect'), S_CINK), land ? 420 : 560));
    if (d.newBest) {
      const rib = labelAt(s, land ? lx + 176 : W / 2 + 214, land ? top + 336 : top + 560, t('cNew'), S_RIB).setAngle(-8);
      this.content.add(rib);
      s.tweens.add({ targets: rib, scale: 1.1, duration: 380, yoyo: true, repeat: -1 });
    }
    this.content.add(labelAt(s, lx, top + (land ? 326 : 548), t('cScore'), S_CINK));
    const sc = new GlyphText(s, lx, top + (land ? 384 : 604), '0', S_SCORE, 0.5, GLYPHS);
    this.content.add(sc);
    const tw = { v: 0 };
    this.counters.push(tw);
    s.tweens.add({ targets: tw, v: d.score, duration: 900, delay: 900, ease: 'Cubic.easeOut', onUpdate: () => { if (!this.closed) sc.setText(String(Math.round(tw.v))); }, onComplete: () => { if (!this.closed) host.sfx('tick', 0.4); } });
    this.content.add(fitWidth(new FmtLine(s, land ? rx : lx, top + (land ? 396 : 660), S_CINK, 0.5, GLYPHS).set('cRun', { n: d.run }), land ? 400 : 560));
    this.content.add(fitWidth(new FmtLine(s, land ? rx : lx, top + (land ? 428 : 692), S_CINK, 0.5, GLYPHS).set('cSaved', { n: d.saved }), land ? 400 : 560));
    if (d.note) this.content.add(fitWidth(labelAt(s, land ? lx : lx, top + (land ? 440 : 728), d.note, S_CINK), land ? 400 : 560));
    const by = cy + SH / 2 + 4;
    const last = d.n === DAY_COUNT;
    if (!last) this.button(W / 2 - 140, by, 250, 66, TEAL, t('upgrades'), () => onUpgrades(), { size: 'S' });
    this.button(last ? W / 2 : W / 2 + 130, by, 230, 66, RED, t(last ? 'finish' : 'cont'), () => { this.close(); onNext(); });
    this.fi = this.focus.length - 1;
    this.showFocus();
  }

  /** Hides the card while the upgrades are open over it (keyboard focus stays with the upgrades). */
  setShown(on: boolean): void { this.root.setVisible(on); }
}

// ------------------------------------------------------------------ the tutorial

/** Three short cards on the first day: take boxes, fill a display, ring shoppers up. */
export class Coach extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, private onGo: () => void, private onSkip: () => void) {
    super(scene, host, { dim: 0.22 });
    const s = scene, C = LAYOUT().coach, top = C.y - C.h / 2, left = C.x - C.w / 2;
    this.content.add(themeCard(s, C.x, C.y, C.w, C.h));
    this.content.add(fitWidth(labelAt(s, left + 42, top + 46, t('tutGoalT'), S_CNAME, 0), C.w - 120));
    this.content.add(icon(s, C.x + C.w / 2 - 62, top + 50, 'cm-happy', 58));
    this.content.add(new Para(s, left + 42, top + 84, t('tutGoal'), S_COACH, coachW(), 0, 27));
    // the loop the day is made of: take boxes, fill the display, ring the shopper up
    const ly = top + C.h - 96, gap = Math.min(200, (C.w - 120) / 3);
    TASK_ICONS.forEach((k, i) => {
      const x = C.x + (i - 1) * gap;
      this.content.add(icon(s, x, ly, k, 58));
      this.content.add(fitWidth(labelAt(s, x, ly + 46, t(`tutLoop${i + 1}`), S_LOOP), gap - 12));
      if (i < 2) this.content.add(icon(s, x + gap / 2, ly, 'cm-next', 30));
    });
    const by = C.y + C.h / 2 + 2;
    this.button(C.x - 120, by, 200, 60, TEAL, t('skip'), () => this.finish(false), { size: 'S' });
    this.button(C.x + 110, by, 230, 66, RED, t('go'), () => this.finish(true));
    this.fi = 1;
    this.showFocus();
  }

  private finish(go: boolean): void { if (this.closed) return; this.close(); if (go) this.onGo(); else this.onSkip(); }

  protected escape(): void { this.finish(false); }
}

/** The first day's guided task on a strip of till roll: the step, a picture and what to do. Not a
 *  modal: play goes on under it. */
export class TaskBar {
  readonly root: Phaser.GameObjects.Container;
  private body: Phaser.GameObjects.Container;

  constructor(private scene: Phaser.Scene) {
    const T = LAYOUT().task;
    this.root = scene.add.container(T.x, T.y).setScrollFactor(0).setDepth(9050);
    this.root.add(themeCard(scene, 0, 0, T.w, T.h));
    this.body = scene.add.container(0, 0);
    this.root.add(this.body);
    this.root.setScale(0.6).setAlpha(0);
    scene.tweens.add({ targets: this.root, scale: 1, alpha: 1, duration: 260, ease: 'Back.easeOut' });
  }

  /** Shows task k (1..3). */
  set(k: number): void {
    const s = this.scene, T = LAYOUT().task, left = -T.w / 2;
    this.body.removeAll(true);
    this.body.add(labelAt(s, left + 40, 0, `${k}/3`, S_STEP));
    this.body.add(icon(s, left + 104, 0, TASK_ICONS[k - 1], 56));
    const text = t(`task${k}`), lh = 25, lines = wrapLines(text, S_TASK, taskW()).length;
    this.body.add(new Para(s, left + 146, -((lines - 1) * lh) / 2, text, S_TASK, taskW(), 0, lh));
    this.body.setAlpha(0).setX(18);
    s.tweens.add({ targets: this.body, alpha: 1, x: 0, duration: 220 });
  }

  /** The last task is done: a tick, then the strip folds away. */
  finish(): void {
    const s = this.scene;
    const tick = icon(s, LAYOUT().task.w / 2 - 44, 0, 'cm-happy', 52).setScale(0);
    this.root.add(tick);
    s.tweens.add({ targets: tick, scale: 52 / 64, duration: 260, ease: 'Back.easeOut' });
    s.tweens.add({ targets: this.root, alpha: 0, y: this.root.y + 30, delay: 1400, duration: 320, onComplete: () => this.root.destroy() });
  }

  destroy(): void { this.scene.tweens.killTweensOf(this.root); this.root.destroy(); }
}

/** Colours the HUD and the play scene share with the screens. */
export const SCREEN_COLORS = { RED, TEAL, SUN, LEAF, BERRY };
