// Belt Works: the inner screens, in the menu theme (theme.ts): riveted steel boards with hazard tape,
// enamelled steel buttons, work orders on a clipboard.
//   - The factory map (after PLAY): the three halls with their six levels each and the stars won;
//     the chosen level's name, its par, the idea it brings and its best; START. The chosen level's
//     floor stands live beside the board (landscape) or above it (portrait).
//   - The order-shipped card: the three stars popping in with what each was for, the belts used
//     against the par, the first-run bonus and the hints, the level's score counting up and the run
//     total; NEXT (FINISH after the last level).
//   - The tutorial (level 1, first time): a goal card (draw belts so every part reaches its door,
//     then RUN), then three guided tasks on a work-order strip while the player draws (TaskBar).
// The game is adaptive: every screen reads its geometry from LAYOUT, chosen once at boot.
// Touch: tap. Keyboard and pad: arrows move, Enter presses, Esc goes back. Everything is painted under
// the boot screen (prebakeScreens): opening a screen only places images and glyph numbers.
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, skinTexture, SKIN_PAD, bakeButton, bakeFmt, bakePara, glyphAtlas, themeCard,
  labelAt, fitWidth, GlyphText, FmtLine, Para, KitButton, pushModal, wrapLines, type LabelStyle,
} from '@core';
import { LEVELS, LEVEL_COUNT, HALLS, PER_HALL } from './levels';
import { totalStars, type Meta } from './meta';
import { makeArt, FRESH_ICON } from './art';
import { INK, ORANGE, STEEL, STEEL_LIGHT, SUN, GO } from './paint';
import { Board } from './board';

export const OVERLAY_DEPTH = 9400;

interface Layout {
  map: { w: number; h: number; x: number; y: number };
  /** Where the chosen level's floor shows while the map is open. */
  preview: { x: number; y: number; w: number; h: number };
  sum: { w: number; h: number };
  coach: { w: number; h: number; x: number; y: number };
  task: { w: number; h: number; x: number; y: number };
}
const PORTRAIT: Layout = {
  map: { w: 692, h: 770, x: 360, y: 880 },
  preview: { x: 20, y: 108, w: 680, h: 370 },
  sum: { w: 640, h: 780 },
  coach: { w: 660, h: 380, x: 360, y: 860 },
  task: { w: 660, h: 144, x: 360, y: 1000 },
};
const LANDSCAPE: Layout = {
  map: { w: 640, h: 700, x: 336, y: 362 },
  preview: { x: 670, y: 96, w: 590, h: 600 },
  sum: { w: 920, h: 520 },
  coach: { w: 680, h: 360, x: 640, y: 380 },
  task: { w: 760, h: 128, x: 560, y: 650 },
};
let layoutNow: Layout | null = null;
export const LAYOUT = (): Layout => (layoutNow ??= isLandscape() ? LANDSCAPE : PORTRAIT);
/** The themed cards the core paints ahead (the order-shipped card and the tutorial cards in this orientation). */
export const screenCards = (): { w: number; h: number }[] => [LAYOUT().sum, { w: LAYOUT().coach.w, h: LAYOUT().coach.h }, { w: LAYOUT().task.w, h: LAYOUT().task.h }];

const LIGHT = '#f4f4ff';
export const S_TITLE: LabelStyle = { size: 48, fill: ['#ffffff', '#fff2c8', '#ffc24a'], stroke: INK, strokeWidth: 9 };
const S_BTN: LabelStyle = { size: 30 };
const S_BTN_S: LabelStyle = { size: 25 };
const S_SMALL: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_HALL: LabelStyle = { size: 22, color: '#ffd27a', stroke: INK, strokeWidth: 5 };
const S_INK: LabelStyle = { size: 21, color: LIGHT, stroke: INK, strokeWidth: 4, body: true };
const S_NOTE: LabelStyle = { size: 17, color: '#e4e6ff', stroke: INK, strokeWidth: 3, body: true };
const S_NAME: LabelStyle = { size: 36, color: '#ffffff', stroke: INK, strokeWidth: 7 };
const S_FRESH: LabelStyle = { size: 18, color: '#ffffff', stroke: INK, strokeWidth: 4, body: true };
const S_PIN: LabelStyle = { size: 32, color: '#ffffff', stroke: INK, strokeWidth: 6 };
const S_NUM: LabelStyle = { size: 26, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_SCORE: LabelStyle = { size: 60, fill: ['#ffffff', '#fff2c8', '#ffc24a'], stroke: INK, strokeWidth: 9 };
const S_TOAST: LabelStyle = { size: 24, color: '#ffffff', stroke: INK, strokeWidth: 6 };
const S_RIB: LabelStyle = { size: 24, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_NEW: LabelStyle = { size: 17, color: INK, stroke: null, shadow: false };
// on the work-order cards: ink
const S_LINE: LabelStyle = { size: 25, color: '#1a1a36', stroke: null, shadow: false };
const S_CAP: LabelStyle = { size: 15, color: '#a04a10', stroke: null, shadow: false, body: true };
const S_CNAME: LabelStyle = { size: 32, color: '#c25a10', stroke: null, shadow: false };
const S_CINK: LabelStyle = { size: 19, color: '#1a1a36', stroke: null, shadow: false, body: true };
const S_COACH: LabelStyle = { size: 21, color: '#1a1a36', stroke: null, shadow: false, body: true };
const S_LOOP: LabelStyle = { size: 18, color: '#a04a10', stroke: null, shadow: false, body: true };
const S_TASK: LabelStyle = { size: 20, color: '#1a1a36', stroke: null, shadow: false, body: true };
const S_STEP: LabelStyle = { size: 26, color: '#c25a10', stroke: null, shadow: false };
const GLYPHS = '0123456789:/.,+-−×★% ';
const BTN_SIZES: [number, number, number][] = [[280, 70, ORANGE], [230, 66, ORANGE], [200, 60, STEEL], [230, 66, STEEL]];
const PIN = { w: 84, h: 62 };
/** One hall's row on the map: its name and six pins with their stars. */
const BLOCK = 94;

const coachW = (): number => LAYOUT().coach.w - 84;
const taskW = (): number => LAYOUT().task.w - 196;
/** The task strip's paper middle, from the card's centre (the clip makes the paper sit a little low). */
const TASK_PAPER_Y = 3;
/** The guided tasks of the first level: the picture beside each. */
export const TASK_ICONS = ['bw-belt', 'bw-tick', 'bw-cog'];

export function prebakeScreens(scene: Phaser.Scene): void {
  makeArt(scene);
  const L = LAYOUT();
  skinTexture(scene, 'board', L.map.w, L.map.h);
  for (const c of screenCards()) themeCard(scene, 0, 0, c.w, c.h).destroy();
  for (const k of ['mapTitle', 'clearTitle']) labelTexture(scene, t(k), S_TITLE);
  for (const [w, h, c] of BTN_SIZES) bakeButton(scene, 'button', w, h, c, true, true);
  for (const c of [STEEL, SUN, STEEL_LIGHT]) bakeButton(scene, 'button', PIN.w, PIN.h, c, true, true);
  for (const k of ['start', 'cont', 'finish', 'skip', 'go']) { labelTexture(scene, t(k), S_BTN); labelTexture(scene, t(k), S_BTN_S); }
  labelTexture(scene, t('locked'), S_TOAST);
  for (let h = 1; h <= HALLS; h++) labelTexture(scene, t('h' + h), S_HALL);
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    labelTexture(scene, t('l' + n), S_NAME); labelTexture(scene, t('levelN', { n }), S_SMALL); labelTexture(scene, String(n), S_PIN); labelTexture(scene, t('l' + n), S_CNAME);
  }
  for (const f of new Set(LEVELS.map((d) => d.fresh).filter(Boolean))) bakePara(scene, t('f_' + f), S_FRESH, freshW());
  for (const k of ['mPar', 'mBest']) bakeFmt(scene, k, ['n'], S_INK, GLYPHS);
  labelTexture(scene, t('mNew'), S_NEW);
  for (const k of ['mFrom', 'mWin']) labelTexture(scene, t(k), S_NOTE);
  for (const k of ['st1', 'st2', 'st3']) labelTexture(scene, t(k), S_CAP);
  for (const k of ['cBelts', 'cPar', 'cFirst', 'cHints']) labelTexture(scene, t(k), S_LINE);
  bakeFmt(scene, 'cRun', ['n'], S_CINK, GLYPHS);
  labelTexture(scene, t('cScore'), S_CINK);
  labelTexture(scene, t('cNew'), S_RIB);
  for (const k of ['cWinNote', 'cBankNote', 'heartBack']) labelTexture(scene, t(k), S_CINK);
  labelTexture(scene, t('tutGoalT'), S_CNAME);
  bakePara(scene, t('tutGoal'), S_COACH, coachW());
  for (const k of [1, 2, 3]) { labelTexture(scene, t(`tutLoop${k}`), S_LOOP); bakePara(scene, t(`task${k}`), S_TASK, taskW()); labelTexture(scene, `${k}/3`, S_STEP); }
  bakePara(scene, t('task1k'), S_TASK, taskW());
  for (const o of [S_SCORE, S_NUM, S_INK, S_LINE]) glyphAtlas(scene, o, GLYPHS);
}

const freshW = (): number => LAYOUT().map.w - 150;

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
      const dim = scene.add.rectangle(0, 0, width, height, 0x0c0c24, o.dim ?? 0.45).setOrigin(0).setInteractive();
      dim.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev?.stopPropagation?.());
      this.root.add(dim);
    }
    if (o.board) this.root.add(scene.add.image(o.board[2], o.board[3] + SKIN_PAD / 2, skinTexture(scene, 'board', o.board[0], o.board[1])));
    if (o.title) this.root.add(fitWidth(labelAt(scene, o.titleX ?? width / 2, o.titleY ?? 64, o.title, S_TITLE), 440));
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
    const em = this.scene.add.particles(x, y, 'bw-spark', {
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
}

const icon = (s: Phaser.Scene, x: number, y: number, key: string, size: number) => s.add.image(x, y, key).setDisplaySize(size, size);

// ------------------------------------------------------------------ the factory map

export interface MapActions {
  select(n: number): void;
  play(n: number): void;
}

export class MapScreen extends Panel {
  private sel: number;
  private pins: KitButton[] = [];
  private info: Phaser.GameObjects.Container;
  private playBtn: KitButton;

  constructor(scene: Phaser.Scene, host: ScreenHost, private meta: Meta, sel: number, private act: MapActions) {
    const { w: MW, h: MH, x: MX, y: MY } = LAYOUT().map;
    super(scene, host, { board: [MW, MH, MX, MY], title: t('mapTitle'), titleX: MX, titleY: MY - MH / 2 + 54, dim: 0 });
    const s = scene;
    this.sel = sel;
    const top = MY - MH / 2, left = MX - MW / 2;
    this.content.add(icon(s, MX + MW / 2 - 112, top + 54, 'bw-star', 40));
    this.content.add(new GlyphText(s, MX + MW / 2 - 88, top + 56, totalStars(meta) + '/' + LEVEL_COUNT * 3, S_NUM, 0, GLYPHS));
    // three halls of six levels
    const step = Math.min(96, (MW - 80) / PER_HALL);
    const block = BLOCK, y0 = top + 100;
    for (let h = 0; h < HALLS; h++) {
      const by = y0 + h * block;
      this.content.add(labelAt(s, left + 40, by - 6, t('h' + (h + 1)), S_HALL, 0));
      for (let i = 0; i < PER_HALL; i++) {
        const n = h * PER_HALL + i + 1, open = n <= meta.unlocked;
        const x = MX + (i - (PER_HALL - 1) / 2) * step, y = by + 42;
        const b = new KitButton(s, x, y, { w: PIN.w, h: PIN.h, color: STEEL, label: open ? String(n) : '', style: S_PIN, sfx: null, tapWhenOff: true }, () => {
          if (!open) { this.deny(b, t('locked'), MX, MY + MH / 2 - 120); return; }
          if (n === this.sel) this.act.play(n); else this.pick(n);
        });
        b.setEnabled(open);
        if (!open) b.addContent(s.add.image(0, -2, 'bw-lock').setDisplaySize(38, 38));
        this.content.add(b);
        this.pins.push(b);
        this.addFocus(b, x, y);
        const got = meta.best[n - 1].stars;
        for (let k = 0; k < 3; k++) this.content.add(icon(s, x + (k - 1) * 20, y + 38, k < got ? 'bw-star' : 'bw-star-dim', 20));
      }
    }
    this.info = s.add.container(0, 0);
    this.content.add(this.info);
    const by = MY + MH / 2 - 52;
    this.playBtn = this.button(MX, by, 280, 70, ORANGE, t('start'), () => this.act.play(this.sel), { sfx: 'start' });
    this.fi = this.focus.length - 1;
    this.showFocus();
    this.pick(sel, true);
  }

  private pick(n: number, first = false): void {
    n = Math.max(1, Math.min(LEVEL_COUNT, Math.min(this.meta.unlocked, n)));
    this.sel = n;
    this.pins.forEach((p, i) => p.setLook(i + 1 === n ? SUN : STEEL, i + 1 === n));
    this.drawInfo();
    if (!first) this.host.sfx('move', 0.3);
    this.act.select(n);
  }

  private drawInfo(): void {
    const { w: MW, h: MH, x: MX, y: MY } = LAYOUT().map;
    const s = this.scene, I = this.info, n = this.sel, def = LEVELS[n - 1];
    I.removeAll(true);
    const top = MY - MH / 2, lx = MX - MW / 2 + 44;
    const y = top + 100 + HALLS * BLOCK + 14;
    I.add(labelAt(s, lx, y, t('levelN', { n }), S_SMALL, 0));
    I.add(fitWidth(labelAt(s, lx, y + 38, t('l' + n), S_NAME, 0), MW - 260));
    const board = new Board(def);
    I.add(new FmtLine(s, lx, y + 80, S_INK, 0, GLYPHS).set('mPar', { n: board.par }));
    if (def.fresh) {
      const fy = y + 116;
      I.add(icon(s, lx + 20, fy + 14, FRESH_ICON[def.fresh] ?? 'bw-belt', 42));
      I.add(s.add.image(lx + 92, fy - 8, 'bw-pill'));
      I.add(labelAt(s, lx + 92, fy - 8, t('mNew'), S_NEW));
      I.add(new Para(s, lx + 52, fy + 14, t('f_' + def.fresh), S_FRESH, freshW(), 0, 22));
    }
    const b = this.meta.best[n - 1];
    for (let k = 0; k < 3; k++) I.add(icon(s, MX + MW / 2 - 150 + k * 40, y + 6, k < b.stars ? 'bw-star' : 'bw-star-dim', 36));
    if (b.score > 0) I.add(new FmtLine(s, MX + MW / 2 - 44, y + 46, S_INK, 1, GLYPHS).set('mBest', { n: b.score }));
    I.add(fitWidth(labelAt(s, MX, MY + MH / 2 - 106, t(n === 1 ? 'mWin' : 'mFrom'), S_NOTE), MW - 80));
  }

  key(code: string): boolean {
    if (this.closed) return false;
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.pick(this.sel - 1); return true;
      case 'ArrowRight': case 'KeyD': this.pick(this.sel + 1); return true;
      case 'ArrowUp': case 'KeyW': if (this.sel > PER_HALL) this.pick(this.sel - PER_HALL); return true;
      case 'ArrowDown': case 'KeyS': if (this.sel + PER_HALL <= LEVEL_COUNT) this.pick(this.sel + PER_HALL); return true;
      case 'Enter': case 'Space': case 'NumpadEnter': this.playBtn.emit('pointerup', { wasTouch: false }); return true;
    }
    return false;
  }
}

// ------------------------------------------------------------------ the order-shipped card

export interface ClearData {
  n: number;
  stars: number;
  newStars: boolean[];
  belts: number;
  par: number;
  first: boolean;
  hints: number;
  hintCost: number;
  firstBonus: number;
  score: number;
  run: number;
  newBest: boolean;
  heart: boolean;
  /** After the last level: why it is (or is not) the factory's win. */
  note?: string;
}

export class ClearScreen extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, d: ClearData, onNext: () => void) {
    super(scene, host, { dim: 0.35 });
    const s = scene, W = s.scale.width, H = s.scale.height;
    const { w: SW, h: SH } = LAYOUT().sum;
    const land = SW > SH;
    const cy = land ? H / 2 - 10 : H / 2 + 6;
    this.content.add(themeCard(s, W / 2, cy, SW, SH));
    const top = cy - SH / 2;
    const lx = land ? W / 2 - 225 : W / 2, rx = land ? W / 2 + 225 : W / 2;
    this.content.add(fitWidth(labelAt(s, W / 2, top + (land ? 76 : 84), t('clearTitle'), S_TITLE), 560));
    this.content.add(fitWidth(labelAt(s, W / 2, top + (land ? 128 : 138), t('l' + d.n), S_CNAME), 480));
    const caps = [t('st1'), t('st2'), t('st3')];
    for (let i = 0; i < 3; i++) {
      const on = i < d.stars;
      const x = lx + (i - 1) * (land ? 136 : 168), y = top + (land ? 226 : 236);
      const img = icon(s, x, y, on ? 'bw-star' : 'bw-star-dim', 90);
      this.content.add(img);
      this.content.add(fitWidth(labelAt(s, x, y + 60, caps[i], S_CAP), land ? 126 : 150));
      if (on) {
        img.setScale(0);
        const sc = 90 / 96;
        s.tweens.add({ targets: img, scale: sc, delay: 250 + i * 260, duration: 260, ease: 'Back.easeOut', onStart: () => { if (this.closed) return; host.sfx('star', 0.55); if (d.newStars[i]) this.sparkle(x, y, [0xffd25a, 0xffffff, 0xff8a3a], 18); } });
      }
    }
    // the work order's lines: a label left, the value right
    const lines: [string, string][] = [
      ['cBelts', String(d.belts)], ['cPar', String(d.par)],
      ['cFirst', d.first ? '+' + d.firstBonus : '0'], ['cHints', d.hints ? '−' + d.hints * d.hintCost : '0'],
    ];
    const lw = land ? 380 : 470, ly0 = top + (land ? 190 : 350), lstep = land ? 44 : 42;
    lines.forEach(([k, v], i) => {
      const yy = ly0 + i * lstep;
      this.content.add(labelAt(s, rx - lw / 2, yy, t(k), S_LINE, 0));
      this.content.add(new GlyphText(s, rx + lw / 2, yy + 1, v, S_LINE, 1, GLYPHS));
      const dots = s.add.graphics();
      dots.fillStyle(0x1a1a36, 0.25);
      for (let x = rx - lw / 2 + 4; x < rx + lw / 2; x += 8) dots.fillRect(x, yy + 18, 3, 1.6);
      this.content.add(dots);
    });
    if (d.heart) this.content.add(fitWidth(labelAt(s, rx, ly0 + lines.length * lstep + 8, t('heartBack'), S_CINK), land ? 420 : 560));
    if (d.newBest) {
      const rib = labelAt(s, land ? lx + 176 : W / 2 + 214, land ? top + 340 : top + 560, t('cNew'), S_RIB).setAngle(-8);
      this.content.add(rib);
      s.tweens.add({ targets: rib, scale: 1.1, duration: 380, yoyo: true, repeat: -1 });
    }
    this.content.add(labelAt(s, lx, top + (land ? 340 : 556), t('cScore'), S_CINK));
    const sc = new GlyphText(s, lx, top + (land ? 396 : 612), '0', S_SCORE, 0.5, GLYPHS);
    this.content.add(sc);
    const tw = { v: 0 };
    this.counters.push(tw);
    s.tweens.add({ targets: tw, v: d.score, duration: 900, delay: 900, ease: 'Cubic.easeOut', onUpdate: () => { if (!this.closed) sc.setText(String(Math.round(tw.v))); }, onComplete: () => { if (!this.closed) host.sfx('tick', 0.4); } });
    this.content.add(fitWidth(new FmtLine(s, land ? rx : lx, top + (land ? 412 : 672), S_CINK, 0.5, GLYPHS).set('cRun', { n: d.run }), land ? 400 : 560));
    if (d.note) this.content.add(fitWidth(labelAt(s, land ? rx : lx, top + (land ? 444 : 706), d.note, S_CINK), land ? 420 : 560));
    const by = cy + SH / 2 + 4;
    const last = d.n === LEVEL_COUNT;
    this.button(W / 2, by, 230, 66, ORANGE, t(last ? 'finish' : 'cont'), () => { this.close(); onNext(); });
    this.fi = 0;
    this.showFocus();
  }
}

// ------------------------------------------------------------------ the tutorial

/** The goal card on the first level: draw belts so every part reaches its door, then RUN. */
export class Coach extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, private onGo: () => void, private onSkip: () => void) {
    super(scene, host, { dim: 0.25 });
    const s = scene, C = LAYOUT().coach, top = C.y - C.h / 2, left = C.x - C.w / 2;
    this.content.add(themeCard(s, C.x, C.y, C.w, C.h));
    this.content.add(fitWidth(labelAt(s, left + 48, top + 62, t('tutGoalT'), S_CNAME, 0), C.w - 140));
    this.content.add(icon(s, C.x + C.w / 2 - 70, top + 64, 'bw-cog', 54));
    this.content.add(new Para(s, left + 48, top + 100, t('tutGoal'), S_COACH, coachW(), 0, 27));
    // the loop a level is made of: draw belts, check the path, run
    const ly = top + C.h - 100, gap = Math.min(200, (C.w - 120) / 3);
    TASK_ICONS.forEach((k, i) => {
      const x = C.x + (i - 1) * gap;
      this.content.add(icon(s, x, ly, k, 54));
      this.content.add(fitWidth(labelAt(s, x, ly + 44, t(`tutLoop${i + 1}`), S_LOOP), gap - 12));
      if (i < 2) this.content.add(labelAt(s, x + gap / 2, ly, '→', S_STEP));
    });
    const by = C.y + C.h / 2 + 2;
    this.button(C.x - 120, by, 200, 60, STEEL, t('skip'), () => this.finish(false), { size: 'S' });
    this.button(C.x + 110, by, 230, 66, ORANGE, t('go'), () => this.finish(true));
    this.fi = 1;
    this.showFocus();
  }

  private finish(go: boolean): void { if (this.closed) return; this.close(); if (go) this.onGo(); else this.onSkip(); }

  protected escape(): void { this.finish(false); }
}

/** The first level's guided task on a work-order strip: the step, a picture and what to do. Not a
 *  modal: drawing goes on under it. */
export class TaskBar {
  readonly root: Phaser.GameObjects.Container;
  private body: Phaser.GameObjects.Container;

  constructor(private scene: Phaser.Scene, private keys: boolean) {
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
    // the middle of the card's paper (paintCard: the paper runs from 28 below the top to 22 above the bottom)
    const cy = TASK_PAPER_Y;
    this.body.add(labelAt(s, left + 44, cy, `${k}/3`, S_STEP));
    this.body.add(icon(s, left + 106, cy, TASK_ICONS[k - 1], 52));
    const text = t(k === 1 && this.keys ? 'task1k' : `task${k}`), lines = wrapLines(text, S_TASK, taskW()).length;
    const lh = lines > 2 ? 22 : 25;
    // a Para's y is the top of its first line, so the block's middle sits on the paper's middle
    this.body.add(new Para(s, left + 146, cy - (lines * lh) / 2, text, S_TASK, taskW(), 0, lh));
    // only a slide: the strip's words never wait on a fade
    s.tweens.killTweensOf(this.body);
    this.body.setAlpha(1).setX(18);
    s.tweens.add({ targets: this.body, x: 0, duration: 220, ease: 'Cubic.easeOut' });
  }

  /** The last task is done: a tick, then the strip folds away. */
  finish(): void {
    const s = this.scene;
    const tick = icon(s, LAYOUT().task.w / 2 - 50, TASK_PAPER_Y, 'bw-tick', 50).setScale(0);
    this.root.add(tick);
    s.tweens.add({ targets: tick, scale: 50 / 64, duration: 260, ease: 'Back.easeOut' });
    s.tweens.add({ targets: this.root, alpha: 0, y: this.root.y + 30, delay: 1400, duration: 320, onComplete: () => this.root.destroy() });
  }

  destroy(): void { this.scene.tweens.killTweensOf(this.root); this.root.destroy(); }
}

export { GO };
