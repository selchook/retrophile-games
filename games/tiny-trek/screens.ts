// Tiny Trek: the inner screens, in the menu theme (menu.ts): pegboard boards of lilac plastic,
// glossy toy buttons, cream sticker cards.
//   - The island map (after PLAY): the sixteen levels as pins in two worlds (Meadow, Snowy Peaks)
//     with the stars won; the chosen level's name, the idea it brings, its trekkers, the number
//     needed, the clock and its best; START. The chosen island turns live beside the board
//     (landscape) or above it (portrait).
//   - The level-clear card: the three stars popping in with what each was for, the trekkers home,
//     the coins, the time left, the level score counting up and the run total; CONTINUE (COMPLETE
//     after the last level). In landscape a wide card, the stars and the score left, the lines right.
//   - The tutorial (first level, first time): three short sticker cards, skippable.
// The game is adaptive: every screen reads its geometry from LAYOUT, chosen once at boot.
// Touch: tap. Keyboard and pad: arrows move, Enter presses, Esc goes back. Everything is painted under
// the Ayvago boot screen (prebakeScreens): opening a screen only places images and glyph numbers.
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, skinTexture, SKIN_PAD, bakeButton, bakeFmt, bakePara, glyphAtlas, themeCard,
  labelAt, fitWidth, GlyphText, FmtLine, Para, KitButton, pushModal, type LabelStyle,
} from '@core';
import { LEVELS } from './levels';
import { PIECES, type Tune } from './defs';
import { totalStars, LEVEL_COUNT, type Meta } from './meta';
import { thumbKey, makeArt } from './art';
import { INK, LILAC, TEAL, MINT, PINK } from './paint';

export const OVERLAY_DEPTH = 9400;

/** Each screen's board and card, per orientation (game units: 720 × 1280 or 1280 × 720). */
interface Layout {
  map: { w: number; h: number; x: number; y: number };
  sum: { w: number; h: number };
  coach: { w: number; h: number; x: number; y: number };
}
const PORTRAIT: Layout = {
  map: { w: 692, h: 700, x: 360, y: 900 },
  sum: { w: 640, h: 760 },
  coach: { w: 660, h: 300, x: 360, y: 330 },
};
// landscape: the map's board on the left (the island turns on the right); the clear card wide and
// low; the tutorial card along the bottom middle, left of the tray
const LANDSCAPE: Layout = {
  map: { w: 680, h: 690, x: 356, y: 362 },
  sum: { w: 920, h: 520 },
  coach: { w: 640, h: 230, x: 540, y: 572 },
};
let layoutNow: Layout | null = null;
/** The screens' geometry for the orientation this run was given. */
export const LAYOUT = (): Layout => (layoutNow ??= isLandscape() ? LANDSCAPE : PORTRAIT);
/** The themed cards the core paints ahead (the clear card and the tutorial card in this orientation). */
export const screenCards = (): { w: number; h: number }[] => [LAYOUT().sum, { w: LAYOUT().coach.w, h: LAYOUT().coach.h }];

const CREAMT = '#fff6e6';
export const S_TITLE: LabelStyle = { size: 44, fill: ['#ffffff', '#ffe9a8', '#ffb84a'], stroke: INK, strokeWidth: 8 };
const S_BTN: LabelStyle = { size: 27 };
const S_BTN_S: LabelStyle = { size: 22 };
const S_WORLD: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_INK: LabelStyle = { size: 20, color: CREAMT, stroke: INK, strokeWidth: 3, body: true };
const S_NOTE: LabelStyle = { size: 16, color: '#f4ecff', stroke: INK, strokeWidth: 3, body: true };
const S_NAME: LabelStyle = { size: 32, color: '#ffffff', stroke: INK, strokeWidth: 6 };
const S_FRESH: LabelStyle = { size: 17, color: '#ffffff', stroke: INK, strokeWidth: 3, body: true };
const S_PIN: LabelStyle = { size: 26, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_NUM: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 4 };
const S_SCORE: LabelStyle = { size: 56, fill: ['#ffffff', '#ffe9a8', '#ffb84a'], stroke: INK, strokeWidth: 8 };
const S_TOAST: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 6 };
const S_RIB: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_NEW: LabelStyle = { size: 17, color: '#2a1a4a', stroke: null, shadow: false };
// on the sticker cards: ink
const S_LINE: LabelStyle = { size: 24, color: '#2a1a4a', stroke: null, shadow: false };
const S_CAP: LabelStyle = { size: 15, color: '#5a3a98', stroke: null, shadow: false, body: true };
const S_CNAME: LabelStyle = { size: 28, color: '#6a3ab8', stroke: null, shadow: false };
const S_CINK: LabelStyle = { size: 19, color: '#2a1a4a', stroke: null, shadow: false, body: true };
const S_COACH: LabelStyle = { size: 21, color: '#2a1a4a', stroke: null, shadow: false, body: true };
const GLYPHS = '0123456789:/.,+-−×★ ';
const BTN_SIZES: [number, number, number][] = [[230, 66, MINT], [170, 58, TEAL], [240, 66, LILAC], [200, 60, TEAL], [220, 66, LILAC]];

/** The coach's text width in this orientation. */
const coachW = (): number => LAYOUT().coach.w - 150;

export function prebakeScreens(scene: Phaser.Scene): void {
  makeArt(scene);
  const L = LAYOUT();
  skinTexture(scene, 'board', L.map.w, L.map.h);
  for (const c of screenCards()) themeCard(scene, 0, 0, c.w, c.h).destroy();
  for (const k of ['mapTitle', 'clearTitle']) labelTexture(scene, t(k), S_TITLE);
  for (const [w, h, c] of BTN_SIZES) bakeButton(scene, 'button', w, h, c, true, true);
  bakeButton(scene, 'round', 66, 66, TEAL, true, true);
  bakeButton(scene, 'round', 66, 66, PINK, true, true);
  for (const k of ['start', 'cont', 'finish', 'next', 'skip', 'go']) { labelTexture(scene, t(k), S_BTN); labelTexture(scene, t(k), S_BTN_S); }
  labelTexture(scene, t('locked'), S_TOAST);
  for (const k of ['w_meadow', 'w_snow']) labelTexture(scene, t(k), S_WORLD);
  for (let n = 1; n <= LEVEL_COUNT; n++) { labelTexture(scene, t('l' + n), S_NAME); labelTexture(scene, t('levelN', { n }), S_WORLD); labelTexture(scene, String(n), S_PIN); labelTexture(scene, t('l' + n), S_CNAME); }
  for (const f of new Set(LEVELS.map((l) => l.fresh).filter(Boolean))) bakePara(scene, t('f_' + f), S_FRESH, L.map.w - 230);
  for (const k of ['mWalkers', 'mNeed', 'mTime', 'mBest']) bakeFmt(scene, k, ['n'], S_INK, GLYPHS);
  labelTexture(scene, t('mNew'), S_NEW);
  for (const k of ['mFrom', 'mWin']) labelTexture(scene, t(k), S_NOTE);
  for (const k of ['st1', 'st2', 'st3']) labelTexture(scene, t(k), S_CAP);
  for (const k of ['cHome', 'cCoins', 'cTime']) bakeFmt(scene, k, ['n'], S_LINE, GLYPHS);
  bakeFmt(scene, 'cRun', ['n'], S_CINK, GLYPHS);
  labelTexture(scene, t('cScore'), S_CINK);
  labelTexture(scene, t('cNew'), S_RIB);
  for (const k of ['cWinNote', 'cBankNote', 'cHint']) labelTexture(scene, t(k), S_CINK);
  for (const k of [1, 2, 3]) { labelTexture(scene, t(`tut${k}T`), S_CNAME); bakePara(scene, t(`tut${k}`), S_COACH, coachW()); }
  for (const o of [S_SCORE, S_NUM, S_INK, S_LINE]) glyphAtlas(scene, o, GLYPHS);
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
      const dim = scene.add.rectangle(0, 0, width, height, 0x140a28, o.dim ?? 0.45).setOrigin(0).setInteractive();
      dim.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev?.stopPropagation?.());
      this.root.add(dim);
    }
    if (o.board) this.root.add(scene.add.image(o.board[2], o.board[3] + SKIN_PAD / 2, skinTexture(scene, 'board', o.board[0], o.board[1])));
    if (o.title) this.root.add(fitWidth(labelAt(scene, o.titleX ?? width / 2, o.titleY ?? 64, o.title, S_TITLE), 560));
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

  say(text: string, y = this.scene.scale.height - 40, x = this.scene.scale.width / 2): void {
    this.toastImg?.destroy();
    this.toastImg = labelAt(this.scene, x, y, text, S_TOAST);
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
    return tw.targets.some((o) => inside(o) || this.counters.includes(o));
  }

  protected sparkle(x: number, y: number, tint: number[], n = 30): void {
    if (this.closed) return;
    const em = this.scene.add.particles(x, y, 'tt-spark', {
      speed: { min: 120, max: 380 }, angle: { min: 0, max: 360 }, scale: { start: 0.9, end: 0 }, alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD, lifespan: { min: 300, max: 800 }, tint, emitting: false,
    });
    this.root.add(em);
    em.explode(n);
    this.scene.time.delayedCall(900, () => em.destroy());
  }

  protected button(x: number, y: number, w: number, h: number, color: number, label: string, onTap: () => void, o: { size?: 'L' | 'S'; sfx?: string | null; tapWhenOff?: boolean; kind?: 'button' | 'round' } = {}): KitButton {
    const b = new KitButton(this.scene, x, y, { w, h, kind: o.kind, color, label, style: o.size === 'S' ? S_BTN_S : S_BTN, sfx: o.sfx === undefined ? 'ui-click' : o.sfx, tapWhenOff: o.tapWhenOff }, onTap);
    this.content.add(b);
    this.addFocus(b, x, y);
    return b;
  }
}

const icon = (s: Phaser.Scene, x: number, y: number, key: string, size: number) => s.add.image(x, y, key).setDisplaySize(size, size);

// ------------------------------------------------------------------ the island map

export interface MapActions {
  select(n: number): void;
  play(n: number): void;
}

export class MapScreen extends Panel {
  private sel: number;
  private pins: KitButton[] = [];
  private info: Phaser.GameObjects.Container;
  private playBtn: KitButton;

  constructor(scene: Phaser.Scene, host: ScreenHost, private meta: Meta, sel: number, private tune: Tune, private act: MapActions) {
    const { w: MW, h: MH, x: MX, y: MY } = LAYOUT().map;
    super(scene, host, { board: [MW, MH, MX, MY], title: t('mapTitle'), titleX: MX, titleY: MY - MH / 2 + 62, dim: 0 });
    const s = scene;
    this.sel = sel;
    const top = MY - MH / 2;
    this.content.add(new GlyphText(s, MX + MW / 2 - 40, top + 62, '★ ' + totalStars(meta) + '/' + LEVEL_COUNT * 3, S_NUM, 1, GLYPHS));
    // two worlds of eight pins, a dotted trail between them
    const per = 8, step = Math.min(78, (MW - 90) / per);
    const pos = (n: number) => { const w = n <= per ? 0 : 1, k = (n - 1) % per; return { x: MX - ((per - 1) / 2) * step + k * step, y: top + (w ? 290 : 160) + (k % 2 ? 6 : -6) }; };
    ['w_meadow', 'w_snow'].forEach((wk, w) => this.content.add(labelAt(s, MX - MW / 2 + 40, top + (w ? 236 : 104), t(wk), S_WORLD, 0)));
    for (let n = 1; n < LEVEL_COUNT; n++) {
      const a = pos(n), b = pos(n + 1);
      if (n === per) continue;
      for (let k = 1; k < 4; k++) { const f = k / 4; this.content.add(s.add.image(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, 'tt-dot').setAlpha(0.8).setScale(0.7)); }
    }
    for (let n = 1; n <= LEVEL_COUNT; n++) {
      const p = pos(n), open = n <= meta.unlocked;
      const b = new KitButton(s, p.x, p.y, { w: 66, h: 66, kind: 'round', color: TEAL, label: open ? String(n) : '', style: S_PIN, sfx: null, tapWhenOff: true }, () => {
        if (!open) { this.deny(b, t('locked'), MX, MY + MH / 2 - 26); return; }
        if (n === this.sel) this.act.play(n); else this.pick(n);
      });
      b.setEnabled(open);
      if (!open) b.addContent(s.add.image(0, -2, 'tt-lock').setDisplaySize(32, 32));
      this.content.add(b);
      this.pins.push(b);
      const got = meta.best[n - 1].stars;
      for (let k = 0; k < 3; k++) this.content.add(icon(s, p.x + (k - 1) * 18, p.y + 42, k < got ? 'tt-star' : 'tt-star-dim', 19));
    }
    this.info = s.add.container(0, 0);
    this.content.add(this.info);
    const by = MY + MH / 2 - 60;
    this.playBtn = this.button(MX, by, 230, 66, MINT, t('start'), () => this.act.play(this.sel), { sfx: 'start' });
    this.fi = 0;
    this.showFocus();
    this.pick(sel, true);
  }

  private pick(n: number, first = false): void {
    n = Math.max(1, Math.min(LEVEL_COUNT, Math.min(this.meta.unlocked, n)));
    this.sel = n;
    this.pins.forEach((p, i) => p.setLook(i + 1 === n ? PINK : TEAL, i + 1 === n));
    this.drawInfo();
    if (!first) this.host.sfx('move', 0.3);
    this.act.select(n);
  }

  private drawInfo(): void {
    const { w: MW, h: MH, x: MX, y: MY } = LAYOUT().map;
    const s = this.scene, I = this.info, n = this.sel, def = LEVELS[n - 1];
    I.removeAll(true);
    const top = MY - MH / 2, lx = MX - MW / 2 + 46;
    const y = top + 392;
    I.add(labelAt(s, lx, y - 30, t('levelN', { n }), S_WORLD, 0));
    I.add(fitWidth(labelAt(s, lx, y + 8, t('l' + n), S_NAME, 0), MW - 290));
    const secs = Math.round(def.time * this.tune.timeMul);
    I.add(new FmtLine(s, lx, y + 52, S_INK, 0, GLYPHS).set('mWalkers', { n: def.walkers }));
    I.add(new FmtLine(s, lx + 170, y + 52, S_INK, 0, GLYPHS).set('mNeed', { n: def.need }));
    I.add(new FmtLine(s, lx + 330, y + 52, S_INK, 0, GLYPHS).set('mTime', { n: secs }));
    // the helpers it gives
    let hx = lx;
    for (const k of PIECES) {
      const c = def.pieces[k];
      if (!c) continue;
      if (s.textures.exists(thumbKey(k))) I.add(icon(s, hx + 22, y + 92, thumbKey(k), 48));
      I.add(new GlyphText(s, hx + 52, y + 102, '×' + (c + this.tune.extra), S_NUM, 0, GLYPHS));
      hx += 96;
    }
    if (def.fresh) {
      I.add(s.add.image(lx + 38, y + 138, 'tt-pill'));
      I.add(labelAt(s, lx + 38, y + 138, t('mNew'), S_NEW));
      I.add(new Para(s, lx + 88, y + 126, t('f_' + def.fresh), S_FRESH, MW - 230, 0, 20));
    }
    I.add(fitWidth(labelAt(s, MX, y + 182, t(n === 1 ? 'mWin' : 'mFrom'), S_NOTE), MW - 80));
    const b = this.meta.best[n - 1];
    for (let k = 0; k < 3; k++) I.add(icon(s, MX + MW / 2 - 140 + k * 38, y - 22, k < b.stars ? 'tt-star' : 'tt-star-dim', 36));
    if (b.score > 0) I.add(new FmtLine(s, MX + MW / 2 - 44, y + 16, S_INK, 1, GLYPHS).set('mBest', { n: b.score }));
  }

  key(code: string): boolean {
    if (this.closed) return false;
    const row = (n: number) => (n <= 8 ? 0 : 1);
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.pick(this.sel - 1); return true;
      case 'ArrowRight': case 'KeyD': this.pick(this.sel + 1); return true;
      case 'ArrowUp': case 'KeyW': if (row(this.sel)) this.pick(this.sel - 8); return true;
      case 'ArrowDown': case 'KeyS': if (!row(this.sel)) this.pick(this.sel + 8); return true;
      case 'Enter': case 'Space': case 'NumpadEnter': this.playBtn.emit('pointerup', { wasTouch: false }); return true;
    }
    return false;
  }
}

// ------------------------------------------------------------------ the level-clear card

export interface ClearData {
  n: number;
  stars: number;
  newStars: boolean[];
  home: number;
  total: number;
  coins: number;
  coinsMax: number;
  left: number;
  score: number;
  run: number;
  newBest: boolean;
  hinted: boolean;
  /** After the last level: why it is (or is not) the grand trek's win. */
  note?: string;
}

export class ClearScreen extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, d: ClearData, onNext: () => void) {
    super(scene, host, { dim: 0.35 });
    const s = scene, W = s.scale.width, H = s.scale.height;
    const { w: SW, h: SH } = LAYOUT().sum;
    const land = SW > SH;
    const cy = land ? H / 2 - 12 : H / 2 + 10;
    this.content.add(themeCard(s, W / 2, cy, SW, SH));
    const top = cy - SH / 2;
    const lx = land ? W / 2 - 215 : W / 2, rx = land ? W / 2 + 215 : W / 2;
    this.content.add(fitWidth(labelAt(s, W / 2, top + (land ? 64 : 74), t('clearTitle'), S_TITLE), 560));
    this.content.add(fitWidth(labelAt(s, W / 2, top + (land ? 114 : 126), t('l' + d.n), S_CNAME), 480));
    for (let i = 0; i < 3; i++) {
      const on = i < d.stars;
      const x = lx + (i - 1) * (land ? 130 : 160), y = top + (land ? 206 : 222);
      const img = icon(s, x, y, on ? 'tt-star' : 'tt-star-dim', 86);
      this.content.add(img);
      this.content.add(fitWidth(labelAt(s, x, y + 58, t('st' + (i + 1)), S_CAP), 138));
      if (on) {
        img.setScale(0);
        const sc = 86 / 96;
        s.tweens.add({ targets: img, scale: sc, delay: 250 + i * 260, duration: 260, ease: 'Back.easeOut', onStart: () => { if (this.closed) return; host.sfx('star', 0.55); if (d.newStars[i]) this.sparkle(x, y, [0xffd25a, 0xffffff, 0xff8ac8], 18); } });
      }
    }
    const lines: [string, string][] = [['cHome', `${d.home}/${d.total}`], ['cCoins', `${d.coins}/${d.coinsMax}`], ['cTime', String(d.left)]];
    lines.forEach(([k, v], i) => this.content.add(new FmtLine(s, rx, top + (land ? 186 : 336) + i * (land ? 46 : 42), S_LINE, 0.5, GLYPHS).set(k, { n: v })));
    if (d.hinted) this.content.add(fitWidth(labelAt(s, rx, top + (land ? 324 : 466), t('cHint'), S_CINK), land ? 400 : 560));
    if (d.newBest) {
      const rib = labelAt(s, land ? lx + 170 : W / 2 + 214, land ? top + 340 : top + 500, t('cNew'), S_RIB).setAngle(-8);
      this.content.add(rib);
      s.tweens.add({ targets: rib, scale: 1.1, duration: 380, yoyo: true, repeat: -1 });
    }
    this.content.add(labelAt(s, lx, top + (land ? 326 : 504), t('cScore'), S_CINK));
    const sc = new GlyphText(s, lx, top + (land ? 384 : 562), '0', S_SCORE, 0.5, GLYPHS);
    this.content.add(sc);
    const tw = { v: 0 };
    this.counters.push(tw);
    s.tweens.add({ targets: tw, v: d.score, duration: 900, delay: 900, ease: 'Cubic.easeOut', onUpdate: () => { if (!this.closed) sc.setText(String(Math.round(tw.v))); }, onComplete: () => { if (!this.closed) host.sfx('tick', 0.4); } });
    this.content.add(fitWidth(new FmtLine(s, land ? rx : lx, top + (land ? 372 : 622), S_CINK, 0.5, GLYPHS).set('cRun', { n: d.run }), land ? 400 : 560));
    if (d.note) this.content.add(fitWidth(labelAt(s, land ? rx : lx, top + (land ? 420 : 664), d.note, S_CINK), land ? 400 : 560));
    const by = cy + SH / 2 + 4;
    this.button(W / 2, by, 240, 66, LILAC, t(d.n === LEVEL_COUNT ? 'finish' : 'cont'), () => { this.close(); onNext(); });
    this.fi = 0;
    this.showFocus();
  }
}

// ------------------------------------------------------------------ the tutorial

/** Three short cards on the first level: the trekkers, placing a helper and its footprints, GO. */
export class Coach extends Panel {
  private step = 1;
  private body: Phaser.GameObjects.Container;
  private nextBtn: KitButton;

  constructor(scene: Phaser.Scene, host: ScreenHost, private onDone: () => void, private onStep?: (k: number) => void) {
    super(scene, host, { dim: 0.08 });
    const s = scene, C = LAYOUT().coach;
    this.content.add(themeCard(s, C.x, C.y, C.w, C.h));
    this.body = s.add.container(0, 0);
    this.content.add(this.body);
    const by = C.y + C.h / 2 + 2;
    this.button(C.x - 120, by, 170, 58, TEAL, t('skip'), () => this.finish(), { size: 'S' });
    this.nextBtn = this.button(C.x + 110, by, 220, 66, LILAC, t('next'), () => this.advance());
    this.fi = 1;
    this.showFocus();
    this.draw();
  }

  private draw(): void {
    const s = this.scene, C = LAYOUT().coach, top = C.y - C.h / 2;
    this.body.removeAll(true);
    const dots = [1, 2, 3].map((k) => s.add.image(C.x + C.w / 2 - 86 + k * 18, top + 34, 'tt-dot').setAlpha(k === this.step ? 1 : 0.35).setScale(k === this.step ? 1.2 : 1));
    this.body.add(dots);
    const pic = this.step === 1 ? 'tt-alien' : this.step === 2 ? 'tt-feet' : 'tt-star';
    this.body.add(icon(s, C.x - C.w / 2 + 70, top + 104, pic, 84));
    this.body.add(fitWidth(labelAt(s, C.x - C.w / 2 + 130, top + 40, t(`tut${this.step}T`), S_CNAME, 0), C.w - 240));
    this.body.add(new Para(s, C.x - C.w / 2 + 130, top + 78, t(`tut${this.step}`), S_COACH, coachW(), 0, 27));
    this.body.setAlpha(0);
    s.tweens.add({ targets: this.body, alpha: 1, duration: 160 });
    this.nextBtn.setLabel(t(this.step === 3 ? 'go' : 'next'));
    this.onStep?.(this.step);
  }

  private advance(): void {
    if (this.step >= 3) { this.finish(); return; }
    this.step++;
    this.host.sfx('move', 0.35);
    this.draw();
  }

  private finish(): void { if (this.closed) return; this.close(); this.onDone(); }

  protected escape(): void { this.finish(); }
}
