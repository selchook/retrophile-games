// Castlewright: the inner screens, in the menu theme (menu.ts): castle-wall boards round a blue
// tapestry, enamel and sandstone buttons, parchment cards.
//   - The island chart (after PLAY): the ten islands as pins along a sea route, with the stars won;
//     the chosen island's name, target, pieces, plot, the piece it brings, its best; GUIDE and SET
//     SAIL. The chosen island turns live beside the board (landscape) or above it (portrait).
//   - The piece guide: every piece with its rule, locked ones with the island that brings them;
//     opened from the chart and in play.
//   - The island-clear card: the three stars popping in, the castle score, the pieces left, the
//     courtyards, the island score counting up and the run total; CONTINUE (COMPLETE after the last
//     island). In landscape a wide card, the stars and the score on the left, the lines on the right.
//   - The tutorial (first island, first time): three short parchment cards, skippable.
// The game is adaptive: every screen reads its geometry from LAYOUT, chosen once at boot.
// Touch: tap. Keyboard and pad: arrows move, Enter presses, Esc goes back. Everything is painted under
// the Ayvago boot screen (prebakeScreens): opening a screen only places images and glyph numbers.
import Phaser from 'phaser';
import {
  t, isLandscape, bake, labelTexture, skinTexture, SKIN_PAD, bakeButton, bakeFmt, bakePara, glyphAtlas, themeCard,
  labelAt, fitWidth, GlyphText, FmtLine, Para, KitButton, pushModal, type LabelStyle,
} from '@core';
import { ISLANDS, ISLAND_COUNT, PIECE_IDS, deckSize, firstIslandOf, targetOf, type PieceId, type Tune } from './defs';
import { totalStars, type Meta } from './meta';
import { thumbKey, makeArt } from './art';
import { INK, ROYAL, SAND_DARK, GOLD } from './paint';

export const OVERLAY_DEPTH = 9400;

/** Each screen's board and card, per orientation (game units: 720 × 1280 or 1280 × 720). */
interface Layout {
  chart: { w: number; h: number; x: number; y: number };
  guide: { w: number; h: number; x: number; y: number; cols: number; tileW: number; tileH: number; descW: number; top: number; isz: number };
  sum: { w: number; h: number };
  coach: { w: number; h: number; x: number; y: number };
}
const PORTRAIT: Layout = {
  chart: { w: 690, h: 740, x: 360, y: 880 },
  guide: { w: 690, h: 1150, x: 360, y: 690, cols: 1, tileW: 630, tileH: 110, descW: 480, top: 212, isz: 90 },
  sum: { w: 640, h: 780 },
  coach: { w: 660, h: 310, x: 360, y: 360 },
};
// landscape: the chart's board on the left (the island turns on the right, under the pause button),
// the guide's board left of the pause button, the clear card wide and low, the tutorial card under
// the board's middle, left of the tray
const LANDSCAPE: Layout = {
  chart: { w: 640, h: 690, x: 340, y: 362 },
  guide: { w: 1120, h: 690, x: 590, y: 362, cols: 3, tileW: 344, tileH: 142, descW: 240, top: 206, isz: 80 },
  sum: { w: 920, h: 520 },
  coach: { w: 620, h: 236, x: 520, y: 580 },
};
let layoutNow: Layout | null = null;
/** The screens' geometry for the orientation this run was given. */
export const LAYOUT = (): Layout => (layoutNow ??= isLandscape() ? LANDSCAPE : PORTRAIT);
/** The themed cards the core paints ahead (the island-clear card and the tutorial card in this orientation). */
export const screenCards = (): { w: number; h: number }[] => [LAYOUT().sum, { w: LAYOUT().coach.w, h: LAYOUT().coach.h }];

const CREAM = '#fff4dc';
export const S_TITLE: LabelStyle = { size: 42, fill: ['#fffaf0', '#ffe8b8', '#f6b868'], stroke: INK, strokeWidth: 8 };
const S_SUB: LabelStyle = { size: 17, color: '#f3e4c8', stroke: null, shadow: false, body: true };
const S_BTN: LabelStyle = { size: 26 };
const S_BTN_S: LabelStyle = { size: 21 };
const S_REGION: LabelStyle = { size: 20, color: '#ffd36a', stroke: null, shadow: false };
const S_INK: LabelStyle = { size: 20, color: CREAM, stroke: null, shadow: false, body: true };
const S_NOTE: LabelStyle = { size: 16, color: '#e8d8bc', stroke: null, shadow: false, body: true };
const S_NAME: LabelStyle = { size: 30, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_TILE: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 4 };
const S_DESC: LabelStyle = { size: 15, color: '#efe2cc', stroke: null, shadow: false, body: true };
const S_PIN: LabelStyle = { size: 28, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_NUM: LabelStyle = { size: 22, color: CREAM, stroke: null, shadow: false };
const S_SCORE: LabelStyle = { size: 56, fill: ['#ffffff', '#ffe8b8', '#f6a83a'], stroke: INK, strokeWidth: 8 };
const S_TOAST: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 6 };
const S_RIB: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_NEW: LabelStyle = { size: 18, color: '#3a1e10', stroke: null, shadow: false };
// on the parchment cards: dark ink
const S_LINE: LabelStyle = { size: 24, color: '#3a1e10', stroke: null, shadow: false };
const S_CAP: LabelStyle = { size: 15, color: '#6a3a1a', stroke: null, shadow: false, body: true };
const S_CNAME: LabelStyle = { size: 28, color: '#6a2a12', stroke: null, shadow: false };
const S_CINK: LabelStyle = { size: 19, color: '#3a1e10', stroke: null, shadow: false, body: true };
const S_COACH: LabelStyle = { size: 21, color: '#3a1e10', stroke: null, shadow: false, body: true };
const GLYPHS = '0123456789:/.,+-−×★ ';
const BTN_SIZES: [number, number, number][] = [[220, 66, ROYAL], [170, 58, SAND_DARK], [240, 66, ROYAL], [200, 60, SAND_DARK], [180, 60, ROYAL]];

export const islandLabel = (n: number): string => t('islandN', { n });

/** The coach's text width in this orientation. */
const coachW = (): number => LAYOUT().coach.w - 70;

export function prebakeScreens(scene: Phaser.Scene): void {
  makeArt(scene);
  const L = LAYOUT();
  for (const b of [L.chart, L.guide]) skinTexture(scene, 'board', b.w, b.h);
  for (const c of screenCards()) themeCard(scene, 0, 0, c.w, c.h).destroy();
  for (const k of ['chartTitle', 'guideTitle', 'clearTitle']) labelTexture(scene, t(k), S_TITLE);
  bakePara(scene, t('guideSub'), S_SUB, L.guide.w - 90);
  for (const [w, h, c] of BTN_SIZES) bakeButton(scene, 'button', w, h, c, true, true);
  bakeButton(scene, 'round', 80, 80, SAND_DARK, true, true);
  bakeButton(scene, 'round', 80, 80, ROYAL, true, true);
  for (const k of ['sail', 'guide', 'back', 'cont', 'finish', 'next', 'skip', 'go']) { labelTexture(scene, t(k), S_BTN); labelTexture(scene, t(k), S_BTN_S); }
  labelTexture(scene, t('locked'), S_TOAST);
  for (let n = 1; n <= ISLAND_COUNT; n++) { labelTexture(scene, t('i' + n), S_NAME); labelTexture(scene, islandLabel(n), S_REGION); labelTexture(scene, String(n), S_PIN); labelTexture(scene, t('i' + n), S_CNAME); }
  for (const k of ['mTarget', 'mDeck', 'mGrid', 'mBest']) bakeFmt(scene, k, ['n'], S_INK, GLYPHS);
  labelTexture(scene, t('mNew'), S_NEW);
  for (const k of ['mFrom', 'mWin']) labelTexture(scene, t(k), S_NOTE);
  for (const p of PIECE_IDS) {
    labelTexture(scene, t('p_' + p), S_TILE);
    labelTexture(scene, t('p_' + p), S_INK);
    bakePara(scene, t('r_' + p), S_DESC, L.guide.descW);
  }
  bakeFmt(scene, 'lockedFrom', ['n'], S_DESC, GLYPHS);
  labelTexture(scene, t('star1'), S_CAP);
  bakeFmt(scene, 'starLeft', ['n'], S_CAP, GLYPHS);
  for (const k of ['cPoints', 'cLeft', 'cCourts']) bakeFmt(scene, k, ['n'], S_LINE, GLYPHS);
  bakeFmt(scene, 'cRun', ['n'], S_CINK, GLYPHS);
  labelTexture(scene, t('cScore'), S_CINK);
  labelTexture(scene, t('cNew'), S_RIB);
  for (const k of ['cWinNote', 'cBankNote']) labelTexture(scene, t(k), S_CINK);
  for (const k of [1, 2, 3]) { labelTexture(scene, t(`tut${k}T`), S_CNAME); bakePara(scene, t(`tut${k}`), S_COACH, coachW()); }
  for (const o of [S_SCORE, S_NUM, S_INK, S_LINE]) glyphAtlas(scene, o, GLYPHS);
  bakeTile(scene, L.guide.tileW, L.guide.tileH);
}

/** A guide tile's panel at its own size (no stretched corners). */
const tileKey = (w: number, h: number): string => `cw-gtile-${w}x${h}`;
function bakeTile(scene: Phaser.Scene, w: number, h: number): void {
  bake(scene, tileKey(w, h), w, h, (c) => {
    c.fillStyle = 'rgba(10,14,44,0.5)'; c.beginPath(); c.roundRect(1, 1, w - 2, h - 2, 14); c.fill();
    c.lineWidth = 2; c.strokeStyle = 'rgba(255,214,120,0.55)'; c.stroke();
    c.fillStyle = 'rgba(255,240,200,0.06)'; c.beginPath(); c.roundRect(4, 4, w - 8, h * 0.38, 10); c.fill();
  });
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
      const dim = scene.add.rectangle(0, 0, width, height, 0x1a0c04, o.dim ?? 0.45).setOrigin(0).setInteractive();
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
    const em = this.scene.add.particles(x, y, 'cw-spark', {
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
const thumb = (s: Phaser.Scene, x: number, y: number, p: PieceId, size: number) => (s.textures.exists(thumbKey(p)) ? icon(s, x, y, thumbKey(p), size) : s.add.image(x, y, '__DEFAULT').setVisible(false));

// ------------------------------------------------------------------ the island chart

export interface ChartActions {
  select(n: number): void;
  play(n: number): void;
  guide(): void;
}

export class ChartScreen extends Panel {
  private sel: number;
  private pins: KitButton[] = [];
  private info: Phaser.GameObjects.Container;
  private playBtn: KitButton;

  constructor(scene: Phaser.Scene, host: ScreenHost, private meta: Meta, sel: number, private tune: Tune, private act: ChartActions) {
    const { w: MAP_W, h: MAP_H, x: MAP_X, y: MAP_Y } = LAYOUT().chart;
    super(scene, host, { board: [MAP_W, MAP_H, MAP_X, MAP_Y], title: t('chartTitle'), titleX: MAP_X, titleY: MAP_Y - MAP_H / 2 + 80, dim: 0 });
    const s = scene;
    this.sel = sel;
    const top = MAP_Y - MAP_H / 2;
    this.content.add(new GlyphText(s, MAP_X + MAP_W / 2 - 46, top + 80, '★ ' + totalStars(meta) + '/' + ISLAND_COUNT * 3, S_NUM, 1, GLYPHS));
    const pos = (n: number) => { const row = n <= 5 ? 0 : 1, k = row ? 10 - n : n - 1; return { x: MAP_X + (k - 2) * 112, y: top + (row ? 316 : 196) }; };
    // the sea route between the pins
    for (let n = 1; n < ISLAND_COUNT; n++) {
      const a = pos(n), b = pos(n + 1), turn = n === 5, steps = turn ? 5 : 5;
      for (let k = 1; k < steps; k++) {
        const f = k / steps;
        const bend = turn ? 56 * Math.sin(f * Math.PI) : 0;
        this.content.add(s.add.image(a.x + (b.x - a.x) * f + bend, a.y + (b.y - a.y) * f, 'cw-dot').setAlpha(0.75));
      }
    }
    for (let n = 1; n <= ISLAND_COUNT; n++) {
      const p = pos(n), open = n <= meta.unlocked;
      const b = new KitButton(s, p.x, p.y, { w: 80, h: 80, kind: 'round', color: SAND_DARK, label: open ? String(n) : '', style: S_PIN, sfx: null, tapWhenOff: true }, () => {
        if (!open) { this.deny(b, t('locked'), MAP_X, MAP_Y + MAP_H / 2 - 24); return; }
        if (n === this.sel) this.act.play(n); else this.pick(n);
      });
      b.setEnabled(open);
      if (!open) b.addContent(s.add.image(0, -2, 'cw-lock').setDisplaySize(36, 36));
      this.content.add(b);
      this.pins.push(b);
      const got = meta.best[n - 1].stars;
      for (let k = 0; k < 3; k++) this.content.add(icon(s, p.x + (k - 1) * 22, p.y + 50, k < got ? 'cw-star' : 'cw-star-dim', 22));
    }
    this.info = s.add.container(0, 0);
    this.content.add(this.info);
    const by = MAP_Y + MAP_H / 2 - 66;
    this.button(MAP_X - 125, by, 170, 58, SAND_DARK, t('guide'), () => this.act.guide(), { size: 'S' });
    this.playBtn = this.button(MAP_X + 100, by - 3, 240, 66, ROYAL, t('sail'), () => this.act.play(this.sel), { sfx: 'start' });
    this.fi = 1;
    this.showFocus();
    this.pick(sel, true);
  }

  private pick(n: number, first = false): void {
    n = Math.max(1, Math.min(ISLAND_COUNT, Math.min(this.meta.unlocked, n)));
    this.sel = n;
    this.pins.forEach((p, i) => p.setLook(i + 1 === n ? ROYAL : SAND_DARK, i + 1 === n));
    this.drawInfo();
    if (!first) this.host.sfx('move', 0.3);
    this.act.select(n);
  }

  private drawInfo(): void {
    const { w: MAP_W, h: MAP_H, x: MAP_X, y: MAP_Y } = LAYOUT().chart;
    const s = this.scene, I = this.info, n = this.sel, def = ISLANDS[n - 1];
    I.removeAll(true);
    const top = MAP_Y - MAP_H / 2, lx = MAP_X - MAP_W / 2 + 48;
    const y = top + 420;
    I.add(labelAt(s, lx, y - 26, islandLabel(n), S_REGION, 0));
    I.add(fitWidth(labelAt(s, lx, y + 10, t('i' + n), S_NAME, 0), MAP_W - 300));
    const size = def.map.length;
    I.add(new FmtLine(s, lx, y + 56, S_INK, 0, GLYPHS).set('mTarget', { n: targetOf(n, this.tune) }));
    I.add(new FmtLine(s, lx + 180, y + 56, S_INK, 0, GLYPHS).set('mDeck', { n: deckSize(n) + this.tune.extraPieces }));
    I.add(new FmtLine(s, lx + 380, y + 56, S_INK, 0, GLYPHS).set('mGrid', { n: `${size}×${size}` }));
    if (def.fresh) {
      I.add(s.add.image(lx + 36, y + 100, 'cw-pill'));
      I.add(labelAt(s, lx + 36, y + 100, t('mNew'), S_NEW));
      I.add(thumb(s, lx + 104, y + 96, def.fresh, 54));
      I.add(labelAt(s, lx + 138, y + 100, t('p_' + def.fresh), S_INK, 0));
    }
    I.add(fitWidth(labelAt(s, MAP_X, y + 140, t(n === 1 ? 'mFrom' : 'mWin'), S_NOTE), MAP_W - 80));
    const b = this.meta.best[n - 1];
    for (let k = 0; k < 3; k++) I.add(icon(s, MAP_X + MAP_W / 2 - 150 + k * 38, y - 16, k < b.stars ? 'cw-star' : 'cw-star-dim', 36));
    if (b.score > 0) I.add(new FmtLine(s, MAP_X + MAP_W / 2 - 44, y + 22, S_INK, 1, GLYPHS).set('mBest', { n: b.score }));
  }

  key(code: string): boolean {
    if (this.closed) return false;
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.pick(this.sel <= 5 ? this.sel - 1 : this.sel + 1); return true;
      case 'ArrowRight': case 'KeyD': this.pick(this.sel <= 5 ? this.sel + 1 : this.sel - 1); return true;
      case 'ArrowUp': case 'KeyW': if (this.sel > 5) this.pick(11 - this.sel); return true;
      case 'ArrowDown': case 'KeyS': if (this.sel <= 5) this.pick(11 - this.sel); return true;
      case 'KeyC': case 'KeyK': this.act.guide(); return true;
      case 'Enter': case 'Space': case 'NumpadEnter': this.playBtn.emit('pointerup', { wasTouch: false }); return true;
    }
    return false;
  }
}

// ------------------------------------------------------------------ the piece guide

export class GuideScreen extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, reached: number, private onBack: () => void) {
    const C = LAYOUT().guide;
    super(scene, host, { board: [C.w, C.h, C.x, C.y], title: t('guideTitle'), titleX: C.x, titleY: C.y - C.h / 2 + 78, dim: 0.6 });
    const s = scene;
    const top = C.y - C.h / 2;
    this.content.add(new Para(s, C.x, top + 124, t('guideSub'), S_SUB, C.w - 90, 0.5, 21));
    const rows = Math.ceil(PIECE_IDS.length / C.cols);
    PIECE_IDS.forEach((id, i) => {
      const col = Math.floor(i / rows), row = i % rows;
      const x = C.x + (col - (C.cols - 1) / 2) * (C.tileW + 14), y = top + C.top + row * (C.tileH + 8) + C.tileH / 2;
      this.tile(id, x, y, firstIslandOf(id) <= reached);
    });
    // BACK: under the tiles in one column; in the empty last slot of the last column otherwise
    const bx = C.cols > 1 ? C.x + ((C.cols - 1) / 2) * (C.tileW + 14) : C.x;
    const by = C.cols > 1 ? top + C.top + (rows - 1) * (C.tileH + 8) + C.tileH / 2 : C.y + C.h / 2 - 50;
    this.button(bx, by, 200, 60, SAND_DARK, t('back'), () => this.escape(), { size: 'S' });
    this.fi = 0;
    this.showFocus();
  }

  private tile(id: PieceId, x: number, y: number, open: boolean): void {
    const s = this.scene, C = LAYOUT().guide, W = C.tileW, H = C.tileH, isz = C.isz;
    const tx = -W / 2 + isz + 14;
    const c = s.add.container(x, y);
    c.add(s.add.image(0, 0, tileKey(W, H)));
    c.add(thumb(s, -W / 2 + 8 + isz / 2, 0, id, isz).setAlpha(open ? 1 : 0.35));
    c.add(fitWidth(labelAt(s, tx, -H / 2 + 22, t('p_' + id), S_TILE, 0), W - (tx + W / 2) - 12));
    if (open) c.add(new Para(s, tx, -H / 2 + 44, t('r_' + id), S_DESC, C.descW, 0, 18));
    else {
      c.add(s.add.image(-W / 2 + 8 + isz / 2, 0, 'cw-lock').setDisplaySize(38, 38));
      c.add(new FmtLine(s, tx, 6, S_DESC, 0, GLYPHS).set('lockedFrom', { n: firstIslandOf(id) }));
    }
    this.content.add(c);
  }

  protected escape(): void { this.close(); this.onBack(); }
}

// ------------------------------------------------------------------ the island-clear card

export interface ClearData {
  n: number;
  stars: number;
  newStars: boolean[];
  points: number;
  left: number;
  courts: number;
  score: number;
  run: number;
  newBest: boolean;
  /** After the last island: why it is (or is not) the kingdom's win. */
  note?: string;
}

export class ClearScreen extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, d: ClearData, onNext: () => void) {
    super(scene, host, { dim: 0.35 });
    const s = scene, W = s.scale.width, H = s.scale.height;
    const { w: SUM_W, h: SUM_H } = LAYOUT().sum;
    const land = SUM_W > SUM_H;
    const cy = land ? H / 2 - 12 : H / 2 + 10;
    this.content.add(themeCard(s, W / 2, cy, SUM_W, SUM_H));
    const top = cy - SUM_H / 2;
    const lx = land ? W / 2 - 215 : W / 2, rx = land ? W / 2 + 215 : W / 2;
    this.content.add(fitWidth(labelAt(s, W / 2, top + (land ? 66 : 76), t('clearTitle'), S_TITLE), 560));
    this.content.add(fitWidth(labelAt(s, W / 2, top + (land ? 116 : 128), t('i' + d.n), S_CNAME), 480));
    const [s2, s3] = ISLANDS[d.n - 1].stars;
    for (let i = 0; i < 3; i++) {
      const on = i < d.stars;
      const x = lx + (i - 1) * (land ? 130 : 150), y = top + (land ? 208 : 220);
      const img = icon(s, x, y, on ? 'cw-star' : 'cw-star-dim', 88);
      this.content.add(img);
      this.content.add(fitWidth(i === 0 ? labelAt(s, x, y + 60, t('star1'), S_CAP) : new FmtLine(s, x, y + 60, S_CAP, 0.5, GLYPHS).set('starLeft', { n: i === 1 ? s2 : s3 }), 140));
      if (on) {
        img.setScale(0);
        const sc = 88 / 96;
        s.tweens.add({ targets: img, scale: sc, delay: 250 + i * 260, duration: 260, ease: 'Back.easeOut', onStart: () => { if (this.closed) return; host.sfx('star', 0.55); if (d.newStars[i]) this.sparkle(x, y, [0xffd25a, 0xffffff], 18); } });
      }
    }
    const lines: [string, string][] = [['cPoints', String(d.points)], ['cLeft', String(d.left)], ['cCourts', String(d.courts)]];
    lines.forEach(([k, v], i) => this.content.add(new FmtLine(s, rx, top + (land ? 190 : 338) + i * (land ? 48 : 44), S_LINE, 0.5, GLYPHS).set(k, { n: v })));
    if (d.newBest) {
      const rib = labelAt(s, land ? rx + 150 : W / 2 + 210, land ? top + 366 : top + 430, t('cNew'), S_RIB).setAngle(-8);
      this.content.add(rib);
      s.tweens.add({ targets: rib, scale: 1.1, duration: 380, yoyo: true, repeat: -1 });
    }
    this.content.add(labelAt(s, lx, top + (land ? 338 : 498), t('cScore'), S_CINK));
    const sc = new GlyphText(s, lx, top + (land ? 394 : 556), '0', S_SCORE, 0.5, GLYPHS);
    this.content.add(sc);
    const tw = { v: 0 };
    this.counters.push(tw);
    s.tweens.add({ targets: tw, v: d.score, duration: 900, delay: 900, ease: 'Cubic.easeOut', onUpdate: () => { if (!this.closed) sc.setText(String(Math.round(tw.v))); }, onComplete: () => { if (!this.closed) host.sfx('tick', 0.4); } });
    this.content.add(fitWidth(new FmtLine(s, land ? rx : lx, top + (land ? 340 : 612), S_CINK, 0.5, GLYPHS).set('cRun', { n: d.run }), land ? 400 : 560));
    if (d.note) this.content.add(fitWidth(labelAt(s, land ? rx : lx, top + (land ? 400 : 652), d.note, S_CINK), land ? 400 : 560));
    const by = cy + SUM_H / 2 + 4;
    this.button(W / 2, by, 240, 66, ROYAL, t(d.n === ISLAND_COUNT ? 'finish' : 'cont'), () => { this.close(); onNext(); });
    this.fi = 0;
    this.showFocus();
    void GOLD;
  }
}

// ------------------------------------------------------------------ the tutorial

/** Three short cards on the first island: pick a piece, read the preview, close a courtyard. */
export class Coach extends Panel {
  private step = 1;
  private body: Phaser.GameObjects.Container;
  private nextBtn: KitButton;

  constructor(scene: Phaser.Scene, host: ScreenHost, private onDone: () => void) {
    super(scene, host, { dim: 0.12 });
    const s = scene, C = LAYOUT().coach;
    this.content.add(themeCard(s, C.x, C.y, C.w, C.h));
    this.body = s.add.container(0, 0);
    this.content.add(this.body);
    const by = C.y + C.h / 2 + 2;
    this.button(C.x - 120, by, 170, 58, SAND_DARK, t('skip'), () => this.finish(), { size: 'S' });
    this.nextBtn = this.button(C.x + 110, by, 220, 66, ROYAL, t('next'), () => this.advance());
    this.fi = 1;
    this.showFocus();
    this.draw();
  }

  private draw(): void {
    const s = this.scene, C = LAYOUT().coach, top = C.y - C.h / 2;
    this.body.removeAll(true);
    const dots = [1, 2, 3].map((k) => s.add.image(C.x + C.w / 2 - 82 + k * 18, top + 34, 'cw-dot').setAlpha(k === this.step ? 1 : 0.35).setScale(k === this.step ? 1.2 : 1));
    this.body.add(dots);
    this.body.add(fitWidth(labelAt(s, C.x - C.w / 2 + 34, top + 38, t(`tut${this.step}T`), S_CNAME, 0), C.w - 140));
    this.body.add(new Para(s, C.x - C.w / 2 + 34, top + 76, t(`tut${this.step}`), S_COACH, coachW(), 0, 27));
    this.body.setAlpha(0);
    s.tweens.add({ targets: this.body, alpha: 1, duration: 160 });
    this.nextBtn.setLabel(t(this.step === 3 ? 'go' : 'next'));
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
