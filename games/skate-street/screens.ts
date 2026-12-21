// Skate Street: the inner screens, in the menu theme (theme.ts): concrete boards with tags and tape,
// sprayed buttons, poster cards. Everything is painted under the Ayvago boot screen
// (prebakeScreens): opening a screen only places images, painted labels and glyph numbers.
//   - The street map (after PLAY, and between the courses of a run): TOUR | ENDLESS tabs (the one
//     place the mode is chosen), the eight courses as spray-painted pins along a street with their
//     stars, the chosen course's name, district, star marks, best and stickers, a note on what a run
//     from there means, and RIDE. Mid-run the tabs are gone and only this run's courses can be
//     ridden (the next one, or a replay of one already cleared in the run).
//   - The course-clear card: stars popping in, the course's numbers, the course score counting up,
//     the run total, NEW BEST; NEXT and MAP (FINISH TOUR after course 8).
//   - The coach: the first run's skate school, one small poster at the top per move, SKIP.
// The game is adaptive: every screen reads its geometry from LAYOUT, chosen once at boot.
import Phaser from 'phaser';
import {
  t, isLandscape, bake, labelTexture, skinTexture, SKIN_PAD, bakeButton, bakeFmt, bakePara, glyphAtlas, themeCard,
  labelAt, fitWidth, GlyphText, FmtLine, Para, KitButton, pushModal, type LabelStyle,
} from '@core';
import { COURSES, COURSE_COUNT, DISTRICTS, DISTRICT_ORDER, type Tune } from './defs';
import { totalStars, type Meta } from './meta';
import { INK, PINK, YELLOW, CYAN, LIME, ASPHALT, css, splat, star } from './paint';

export const OVERLAY_DEPTH = 9400;
const GREY = 0x4a4658;

interface Layout {
  map: { w: number; h: number; x: number; y: number; pinDX: number; pinRow: [number, number]; infoY: number; btnY: number };
  sum: { w: number; h: number };
  coach: { w: number; h: number; x: number; y: number };
}
const PORTRAIT: Layout = {
  map: { w: 690, h: 900, x: 360, y: 760, pinDX: 152, pinRow: [292, 452], infoY: 572, btnY: 830 },
  sum: { w: 640, h: 790 },
  coach: { w: 650, h: 250, x: 360, y: 300 },
};
const LANDSCAPE: Layout = {
  map: { w: 720, h: 660, x: 392, y: 372, pinDX: 156, pinRow: [190, 306], infoY: 440, btnY: 612 },
  sum: { w: 940, h: 520 },
  coach: { w: 760, h: 224, x: 640, y: 250 },
};
let layoutNow: Layout | null = null;
export const LAYOUT = (): Layout => (layoutNow ??= isLandscape() ? LANDSCAPE : PORTRAIT);
/** The themed cards the core paints ahead (the course-clear card and the coach card). */
export const screenCards = (): { w: number; h: number }[] => [LAYOUT().sum, { w: LAYOUT().coach.w, h: LAYOUT().coach.h }];

const WHITE = '#ffffff';
export const S_TITLE: LabelStyle = { size: 50, fill: ['#fffbd0', '#ffe14a', '#ff9a1f'], stroke: INK, strokeWidth: 9 };
const S_TAB: LabelStyle = { size: 26 };
const S_BTN: LabelStyle = { size: 30 };
const S_BTN_S: LabelStyle = { size: 24 };
const S_PIN: LabelStyle = { size: 34, color: WHITE, stroke: INK, strokeWidth: 6 };
const S_REGION: LabelStyle = { size: 22, color: '#26d0ff', stroke: INK, strokeWidth: 4 };
const S_DIST: LabelStyle = { size: 22, color: '#ffe14a', stroke: INK, strokeWidth: 4 };
const S_NAME: LabelStyle = { size: 36, color: WHITE, stroke: INK, strokeWidth: 6 };
const S_INK: LabelStyle = { size: 19, color: '#f2eefa', stroke: null, shadow: false, body: true };
const S_NOTE: LabelStyle = { size: 17, color: '#ffe48a', stroke: null, shadow: false, body: true };
const S_NUM: LabelStyle = { size: 24, color: '#ffd21f', stroke: INK, strokeWidth: 4 };
const S_TOAST: LabelStyle = { size: 24, color: WHITE, stroke: INK, strokeWidth: 6 };
// on the posters: dark ink
const S_CTITLE: LabelStyle = { size: 52, fill: ['#ff5aa0', '#e0206a'], stroke: INK, strokeWidth: 6 };
const S_CNAME: LabelStyle = { size: 30, color: '#2a2236', stroke: null, shadow: false };
const S_LINE: LabelStyle = { size: 26, color: '#2a2236', stroke: null, shadow: false };
const S_CAP: LabelStyle = { size: 16, color: '#5a4e66', stroke: null, shadow: false, body: true };
const S_CINK: LabelStyle = { size: 19, color: '#2a2236', stroke: null, shadow: false, body: true };
const S_SCORE: LabelStyle = { size: 64, fill: ['#ffffff', '#ffe14a', '#ff9a1f'], stroke: INK, strokeWidth: 8 };
const S_RIB: LabelStyle = { size: 24, color: WHITE, stroke: INK, strokeWidth: 5 };
const S_COACHT: LabelStyle = { size: 30, color: '#e0206a', stroke: null, shadow: false };
const S_COACH: LabelStyle = { size: 20, color: '#2a2236', stroke: null, shadow: false, body: true };
const S_COACHCAP: LabelStyle = { size: 16, color: '#7a6e86', stroke: null, shadow: false };
export const GLYPHS = '0123456789:/.,+-−×★ m';
const BTN_SIZES: [number, number, number][] = [[230, 70, PINK], [170, 60, GREY], [200, 64, GREY], [200, 64, YELLOW], [150, 56, GREY], [240, 70, PINK], [210, 64, PINK]];

export const courseLabel = (n: number): string => t('courseN', { n });
export const COACH_STEPS = ['lane', 'ollie', 'grind', 'trick', 'manual'];
const coachTextW = (): number => LAYOUT().coach.w - 64;

export function prebakeScreens(scene: Phaser.Scene): void {
  makeArt(scene);
  const L = LAYOUT();
  skinTexture(scene, 'board', L.map.w, L.map.h);
  for (const c of screenCards()) themeCard(scene, 0, 0, c.w, c.h).destroy();
  for (const k of ['mapTitle', 'clearTitle']) labelTexture(scene, t(k), k === 'clearTitle' ? S_CTITLE : S_TITLE);
  for (const [w, h, c] of BTN_SIZES) bakeButton(scene, 'button', w, h, c, true, true);
  bakeButton(scene, 'round', 88, 88, GREY, true, true);
  bakeButton(scene, 'round', 88, 88, YELLOW, true, true);
  for (const k of ['tabTour', 'tabEndless']) labelTexture(scene, t(k), S_TAB);
  for (const k of ['ride', 'next', 'map', 'finishTour', 'skip']) { labelTexture(scene, t(k), S_BTN); labelTexture(scene, t(k), S_BTN_S); }
  for (const k of ['locked', 'lockedRun']) labelTexture(scene, t(k), S_TOAST);
  for (let n = 1; n <= COURSE_COUNT; n++) { labelTexture(scene, t('c' + n), S_NAME); labelTexture(scene, t('c' + n), S_CNAME); labelTexture(scene, courseLabel(n), S_REGION); labelTexture(scene, String(n), S_PIN); }
  for (const d of DISTRICT_ORDER) labelTexture(scene, t('d_' + d), S_DIST);
  for (const k of ['mBest', 'mStickers', 'mRun']) bakeFmt(scene, k, ['n'], S_INK, GLYPHS);
  for (const k of ['enBest', 'enFar']) bakeFmt(scene, k, ['n'], S_INK, GLYPHS);
  for (const k of ['mWin', 'mFrom', 'mReplay']) labelTexture(scene, t(k), S_NOTE);
  labelTexture(scene, t('enTitle'), S_NAME);
  bakePara(scene, t('enBody'), S_INK, L.map.w - 120);
  labelTexture(scene, t('star1'), S_CAP);
  bakeFmt(scene, 'starAt', ['n'], S_CAP, GLYPHS);
  for (const k of ['cTricks', 'cStickers', 'cCombo', 'cBonus']) bakeFmt(scene, k, ['n'], S_LINE, GLYPHS);
  bakeFmt(scene, 'cRun', ['n'], S_CINK, GLYPHS);
  labelTexture(scene, t('cScore'), S_CINK);
  labelTexture(scene, t('cNew'), S_RIB);
  for (const k of ['cWinNote', 'cBankNote']) labelTexture(scene, t(k), S_CINK);
  labelTexture(scene, t('coachTitle'), S_COACHCAP);
  for (const k of COACH_STEPS) {
    labelTexture(scene, t(`co_${k}_T`), S_COACHT);
    for (const v of ['k', 't']) bakePara(scene, t(`co_${k}_${v}`), S_COACH, coachTextW());
  }
  bakePara(scene, t('coachDone'), S_COACH, coachTextW());
  for (const o of [S_SCORE, S_NUM, S_INK, S_LINE, S_CAP]) glyphAtlas(scene, o, GLYPHS);
}

/** The screens' little pieces of art (stars, a padlock, path dots, sparks, the sticker icon). */
export function makeArt(scene: Phaser.Scene): void {
  bake(scene, 'ss-star', 64, 64, (c) => star(c, 32, 33, 24, css(YELLOW)));
  bake(scene, 'ss-star-dim', 64, 64, (c) => { c.globalAlpha = 0.45; star(c, 32, 33, 24, '#8a8496'); });
  bake(scene, 'ss-lock', 48, 48, (c) => {
    c.lineWidth = 5; c.strokeStyle = INK; c.beginPath(); c.arc(24, 20, 9, Math.PI, 0); c.stroke();
    c.lineWidth = 3; c.strokeStyle = '#e8e4ee'; c.beginPath(); c.arc(24, 20, 9, Math.PI, 0); c.stroke();
    c.fillStyle = css(YELLOW); c.beginPath(); c.roundRect(11, 20, 26, 20, 4); c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
    c.fillStyle = INK; c.beginPath(); c.arc(24, 29, 3, 0, Math.PI * 2); c.fill();
  });
  bake(scene, 'ss-dot', 18, 18, (c) => { c.fillStyle = css(YELLOW, 0.85); c.fillRect(3, 7, 12, 4); });
  bake(scene, 'ss-spark', 32, 32, (c) => {
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 32, 32);
  });
  bake(scene, 'ss-sticker', 48, 48, (c) => { star(c, 24, 25, 17, css(PINK)); });
  bake(scene, 'ss-splat-pink', 120, 120, (c) => splat(c, 60, 56, 38, css(PINK, 0.9), 5));
  bake(scene, 'ss-splat-cyan', 120, 120, (c) => splat(c, 60, 56, 38, css(CYAN, 0.9), 9));
  bake(scene, 'ss-pill', 120, 40, (c) => { c.fillStyle = css(LIME); c.beginPath(); c.roundRect(2, 2, 116, 36, 18); c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); });
  bake(scene, 'ss-tile', 200, 64, (c) => { c.fillStyle = css(ASPHALT, 0.6); c.beginPath(); c.roundRect(1, 1, 198, 62, 12); c.fill(); });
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

  constructor(protected scene: Phaser.Scene, protected host: ScreenHost, o: { board?: [number, number, number, number]; dim?: number; block?: boolean } = {}) {
    const { width, height } = scene.scale;
    this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(OVERLAY_DEPTH);
    if (o.block !== false) {
      const dim = scene.add.rectangle(0, 0, width, height, 0x120e1c, o.dim ?? 0.45).setOrigin(0).setInteractive();
      dim.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev?.stopPropagation?.());
      this.root.add(dim);
    }
    if (o.board) this.root.add(scene.add.image(o.board[2], o.board[3] + SKIN_PAD / 2, skinTexture(scene, 'board', o.board[0], o.board[1])));
    this.content = scene.add.container(0, 0);
    this.root.add(this.content);
    this.root.setAlpha(0);
    scene.tweens.add({ targets: this.root, alpha: 1, duration: 140 });
    this.release = o.block === false ? () => {} : pushModal(scene);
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
    fitWidth(this.toastImg, this.scene.scale.width - 80);
    this.root.add(this.toastImg);
    const img = this.toastImg, sc = img.scale;
    img.setScale(sc * 0.6);
    this.scene.tweens.add({ targets: img, scale: sc, duration: 180, ease: 'Back.easeOut' });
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
    const em = this.scene.add.particles(x, y, 'ss-spark', {
      speed: { min: 120, max: 380 }, angle: { min: 0, max: 360 }, scale: { start: 0.9, end: 0 }, alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD, lifespan: { min: 300, max: 800 }, tint, emitting: false,
    });
    this.root.add(em);
    em.explode(n);
    this.scene.time.delayedCall(900, () => em.destroy());
  }

  protected button(x: number, y: number, w: number, h: number, color: number, label: string, onTap: () => void, o: { size?: 'L' | 'S'; sfx?: string | null; tapWhenOff?: boolean; kind?: 'button' | 'round'; style?: LabelStyle; on?: boolean } = {}): KitButton {
    const b = new KitButton(this.scene, x, y, { w, h, kind: o.kind, color, label, style: o.style ?? (o.size === 'S' ? S_BTN_S : S_BTN), sfx: o.sfx === undefined ? 'ui-click' : o.sfx, tapWhenOff: o.tapWhenOff, on: o.on }, onTap);
    this.content.add(b);
    this.addFocus(b, x, y);
    return b;
  }
}

const icon = (s: Phaser.Scene, x: number, y: number, key: string, size: number) => s.add.image(x, y, key).setDisplaySize(size, size);

// ------------------------------------------------------------------ the street map

export interface MapActions {
  select(n: number): void;
  ride(n: number): void;
  mode(m: 'tour' | 'endless'): void;
}

/** What the map knows about the run under way (null: a new run is being set up). */
export interface RunInfo { start: number; highest: number; score: number; done: number[] }

export class MapScreen extends Panel {
  private sel: number;
  private mode: 'tour' | 'endless';
  private pins: KitButton[] = [];
  private tabs: KitButton[] = [];
  private tour: Phaser.GameObjects.Container;
  private info: Phaser.GameObjects.Container;
  private endless: Phaser.GameObjects.Container;
  private rideBtn: KitButton;

  constructor(scene: Phaser.Scene, host: ScreenHost, private meta: Meta, sel: number, mode: 'tour' | 'endless', private tune: Tune, private run: RunInfo | null, private act: MapActions) {
    const M = LAYOUT().map;
    super(scene, host, { board: [M.w, M.h, M.x, M.y], dim: 0 });
    const s = scene;
    this.sel = sel;
    this.mode = run ? 'tour' : mode;
    const top = M.y - M.h / 2;
    // landscape: the title and the tabs on one row; portrait: the tabs centred under the title
    const tall = M.h > M.w;
    this.content.add(fitWidth(labelAt(s, M.x - (run || tall ? 0 : 110), top + 62, t('mapTitle'), S_TITLE), run || tall ? M.w - 80 : M.w - 330));
    if (!run) {
      const tx = tall ? M.x - 88 : M.x + M.w / 2 - 216, ty = tall ? top + 142 : top + 64;
      this.tabs = [
        this.button(tx, ty, 170, 60, GREY, t('tabTour'), () => this.setMode('tour'), { style: S_TAB, sfx: null }),
        this.button(tx + 176, ty, 170, 60, GREY, t('tabEndless'), () => this.setMode('endless'), { style: S_TAB, sfx: null }),
      ];
    }
    this.tour = s.add.container(0, 0);
    this.endless = s.add.container(0, 0);
    this.info = s.add.container(0, 0);
    this.content.add([this.tour, this.endless]);
    this.tour.add(this.info);
    this.buildTour();
    this.buildEndless();
    this.rideBtn = this.button(M.x, top + M.btnY, 230, 70, PINK, t('ride'), () => this.go(), { sfx: 'start' });
    this.fi = this.focus.length - 1;
    this.showFocus();
    this.setMode(this.mode, true);
  }

  private pinPos(n: number): { x: number; y: number } {
    const M = LAYOUT().map, top = M.y - M.h / 2;
    const row = n <= 4 ? 0 : 1, k = row ? 8 - n : n - 1;
    return { x: M.x + (k - 1.5) * M.pinDX, y: top + M.pinRow[row] };
  }

  /** Whether course n can be ridden now (and why not). */
  private canRide(n: number): '' | 'locked' | 'lockedRun' {
    if (n > this.meta.unlocked) return 'locked';
    if (this.run && (n < this.run.start || n > this.run.highest + 1)) return 'lockedRun';
    return '';
  }

  private buildTour(): void {
    const s = this.scene, M = LAYOUT().map;
    const top = M.y - M.h / 2;
    this.tour.add(new GlyphText(s, M.x + M.w / 2 - 44, top + M.pinRow[0] - 70, '★ ' + totalStars(this.meta) + '/' + COURSE_COUNT * 3, S_NUM, 1, GLYPHS));
    // the street between the pins: road markings
    for (let n = 1; n < COURSE_COUNT; n++) {
      const a = this.pinPos(n), b = this.pinPos(n + 1), turn = n === 4;
      for (let k = 1; k < 5; k++) {
        const f = k / 5;
        const bend = turn ? 60 * Math.sin(f * Math.PI) : 0;
        this.tour.add(s.add.image(a.x + (b.x - a.x) * f + bend, a.y + (b.y - a.y) * f, 'ss-dot').setAngle(turn ? 90 : 0));
      }
    }
    for (let n = 1; n <= COURSE_COUNT; n++) {
      const p = this.pinPos(n), why = this.canRide(n);
      this.tour.add(s.add.image(p.x, p.y, DISTRICTS[COURSES[n - 1].district].alt ? 'ss-splat-cyan' : 'ss-splat-pink').setAlpha(why ? 0.3 : 0.75).setScale(0.95));
      const b = new KitButton(s, p.x, p.y, { w: 88, h: 88, kind: 'round', color: GREY, label: n <= this.meta.unlocked ? String(n) : '', style: S_PIN, sfx: null, tapWhenOff: true }, () => {
        const w = this.canRide(n);
        if (w) { this.deny(b, t(w), M.x, M.y + M.h / 2 - 26); return; }
        if (n === this.sel) this.go(); else this.pick(n);
      });
      b.setEnabled(!why);
      if (n > this.meta.unlocked) b.addContent(s.add.image(0, -2, 'ss-lock').setDisplaySize(40, 40));
      this.tour.add(b);
      this.pins.push(b);
      this.addFocus(b, p.x, p.y);
      const got = this.meta.best[n - 1].stars;
      for (let k = 0; k < 3; k++) this.tour.add(icon(s, p.x + (k - 1) * 24, p.y + 54, k < got ? 'ss-star' : 'ss-star-dim', 24));
      if (this.run?.done.includes(n)) this.tour.add(s.add.image(p.x + 34, p.y - 34, 'ss-sticker').setDisplaySize(30, 30));
    }
  }

  private buildEndless(): void {
    const s = this.scene, M = LAYOUT().map, top = M.y - M.h / 2;
    const E = this.endless;
    const cy = top + (M.pinRow[0] + M.pinRow[1]) / 2 + 10;
    E.add(s.add.image(M.x - M.w / 2 + 150, cy, 'ss-splat-cyan').setScale(1.5).setAlpha(0.85));
    E.add(s.add.image(M.x - M.w / 2 + 150, cy - 4, 'ss-sticker').setDisplaySize(80, 80));
    E.add(fitWidth(labelAt(s, M.x + 60, cy - 60, t('enTitle'), S_NAME), M.w - 260));
    E.add(new Para(s, M.x - M.w / 2 + 250, cy - 24, t('enBody'), S_INK, M.w - 300, 0, 26));
    const y = top + M.infoY + 60;
    E.add(new FmtLine(s, M.x, y, S_INK, 0.5, GLYPHS).set('enBest', { n: this.meta.endlessBest }));
    E.add(new FmtLine(s, M.x, y + 40, S_INK, 0.5, GLYPHS).set('enFar', { n: this.meta.endlessFar }));
  }

  setMode(m: 'tour' | 'endless', first = false): void {
    if (this.run) m = 'tour';
    this.mode = m;
    this.tour.setVisible(m === 'tour');
    this.endless.setVisible(m === 'endless');
    this.tabs.forEach((b, i) => b.setLook((i === 0) === (m === 'tour') ? YELLOW : GREY, (i === 0) === (m === 'tour')));
    for (const p of this.pins) { if (m === 'tour') p.setInteractive(); else p.disableInteractive(); }
    this.focus.forEach((f) => { (f as Focusable & { off?: boolean }).off = this.pins.includes(f.btn) && m !== 'tour'; });
    if (m === 'tour') this.pick(this.sel, true);
    if (!first) this.host.sfx('move', 0.35);
    this.act.mode(m);
  }

  private pick(n: number, quiet = false): void {
    n = Math.max(1, Math.min(COURSE_COUNT, n));
    if (this.canRide(n)) {
      // the nearest course that can be ridden
      for (let k = n; k >= 1; k--) if (!this.canRide(k)) { n = k; break; }
    }
    this.sel = n;
    this.pins.forEach((p, i) => p.setLook(i + 1 === n ? YELLOW : GREY, i + 1 === n));
    this.drawInfo();
    if (!quiet) this.host.sfx('move', 0.3);
    this.act.select(n);
  }

  private drawInfo(): void {
    const s = this.scene, M = LAYOUT().map, I = this.info, n = this.sel, def = COURSES[n - 1];
    I.removeAll(true);
    const top = M.y - M.h / 2, lx = M.x - M.w / 2 + 48, y = top + M.infoY;
    I.add(labelAt(s, lx, y - 30, courseLabel(n), S_REGION, 0));
    I.add(labelAt(s, lx + 150, y - 30, t('d_' + def.district), S_DIST, 0));
    I.add(fitWidth(labelAt(s, lx, y + 10, t('c' + n), S_NAME, 0), M.w - 290));
    const b = this.meta.best[n - 1];
    for (let k = 0; k < 3; k++) I.add(icon(s, M.x + M.w / 2 - 152 + k * 42, y - 22, k < b.stars ? 'ss-star' : 'ss-star-dim', 40));
    I.add(new FmtLine(s, M.x + M.w / 2 - 50, y + 20, S_INK, 1, GLYPHS).set('mBest', { n: b.score }));
    const [s2, s3] = def.stars;
    I.add(new GlyphText(s, lx, y + 58, `★★ ${s2}   ★★★ ${s3}`, S_INK, 0, GLYPHS));
    I.add(new FmtLine(s, M.x + M.w / 2 - 50, y + 58, S_INK, 1, GLYPHS).set('mStickers', { n: stickerCount(n) }));
    const note = this.run ? (this.run.done.includes(n) ? 'mReplay' : 'mFrom') : n === 1 ? 'mWin' : 'mFrom';
    // landscape is short: the note and the run line sit closer, clear of RIDE
    const tall = M.h > M.w, noteY = y + (tall ? 102 : 96), runY = y + (tall ? 134 : 124);
    I.add(fitWidth(labelAt(s, M.x, noteY, t(note), S_NOTE), M.w - 80));
    if (this.run) I.add(new FmtLine(s, M.x, runY, S_INK, 0.5, GLYPHS).set('mRun', { n: this.run.score }));
    void this.tune;
  }

  private go(): void {
    if (this.mode === 'endless') { this.act.ride(0); return; }
    const why = this.canRide(this.sel);
    if (why) { this.deny(this.rideBtn, t(why)); return; }
    this.act.ride(this.sel);
  }

  key(code: string): boolean {
    if (this.closed) return false;
    const tour = this.mode === 'tour';
    switch (code) {
      case 'ArrowLeft': case 'KeyA': if (tour) this.pick(this.sel <= 4 ? this.sel - 1 : this.sel + 1); else this.setMode('tour'); return true;
      case 'ArrowRight': case 'KeyD': if (tour) this.pick(this.sel <= 4 ? this.sel + 1 : this.sel - 1); return true;
      case 'ArrowUp': case 'KeyW': if (tour && this.sel > 4) this.pick(9 - this.sel); return true;
      case 'ArrowDown': case 'KeyS': if (tour && this.sel <= 4) this.pick(9 - this.sel); return true;
      case 'Tab': case 'KeyQ': case 'KeyE': if (!this.run) this.setMode(tour ? 'endless' : 'tour'); return true;
      case 'Enter': case 'Space': case 'NumpadEnter': this.rideBtn.emit('pointerup', { wasTouch: false }); return true;
    }
    return false;
  }
}

/** Stickers on a course (counted once per course, from the layout). */
const stickerCounts = new Map<number, number>();
export function setStickerCount(n: number, c: number): void { stickerCounts.set(n, c); }
const stickerCount = (n: number): number => stickerCounts.get(n) ?? 0;

// ------------------------------------------------------------------ the course-clear card

export interface ClearData {
  n: number;
  stars: number;
  newStars: boolean[];
  tricks: number;
  stickers: number;
  stickerTotal: number;
  combo: number;
  bonus: number;
  score: number;
  run: number;
  newBest: boolean;
  /** After course 8: why it is (or is not) the tour's win. */
  note?: string;
}

export class ClearScreen extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, d: ClearData, onNext: () => void, onMap: (() => void) | null) {
    super(scene, host, { dim: 0.35 });
    const s = scene, W = s.scale.width, H = s.scale.height;
    const { w: SW, h: SH } = LAYOUT().sum;
    const land = SW > SH;
    const cy = land ? H / 2 + 6 : H / 2 + 20;
    this.content.add(themeCard(s, W / 2, cy, SW, SH));
    const top = cy - SH / 2;
    const lx = land ? W / 2 - 230 : W / 2, rx = land ? W / 2 + 220 : W / 2;
    this.content.add(fitWidth(labelAt(s, W / 2, top + (land ? 70 : 82), t('clearTitle'), S_CTITLE), SW - 80));
    this.content.add(fitWidth(labelAt(s, W / 2, top + (land ? 122 : 138), t('c' + d.n), S_CNAME), SW - 120));
    const [s2, s3] = COURSES[d.n - 1].stars;
    for (let i = 0; i < 3; i++) {
      const on = i < d.stars;
      const x = lx + (i - 1) * (land ? 128 : 150), y = top + (land ? 210 : 232);
      const img = icon(s, x, y, on ? 'ss-star' : 'ss-star-dim', 92);
      this.content.add(img);
      this.content.add(fitWidth(i === 0 ? labelAt(s, x, y + 60, t('star1'), S_CAP) : new FmtLine(s, x, y + 60, S_CAP, 0.5, GLYPHS).set('starAt', { n: i === 1 ? s2 : s3 }), 140));
      if (on) {
        img.setScale(0);
        const sc = 92 / 64;
        s.tweens.add({ targets: img, scale: sc, delay: 250 + i * 260, duration: 260, ease: 'Back.easeOut', onStart: () => { if (this.closed) return; host.sfx('star', 0.55); if (d.newStars[i]) this.sparkle(x, y, [0xffd21f, 0xffffff, 0xff3e8a], 20); } });
      }
    }
    const lines: [string, Record<string, string | number>][] = [['cTricks', { n: d.tricks }], ['cStickers', { n: `${d.stickers}/${d.stickerTotal}` }], ['cCombo', { n: d.combo }], ['cBonus', { n: d.bonus }]];
    lines.forEach(([k, v], i) => this.content.add(fitWidth(new FmtLine(s, rx, top + (land ? 178 : 344) + i * (land ? 46 : 42), S_LINE, 0.5, GLYPHS).set(k, v), land ? 420 : 560)));
    if (d.newBest) {
      const rib = labelAt(s, land ? lx + 150 : W / 2 + 200, land ? top + 340 : top + 520, t('cNew'), S_RIB).setAngle(-8);
      this.content.add(rib);
      s.tweens.add({ targets: rib, scale: 1.1, duration: 380, yoyo: true, repeat: -1 });
    }
    this.content.add(labelAt(s, lx, top + (land ? 326 : 528), t('cScore'), S_CINK));
    const sc = new GlyphText(s, lx, top + (land ? 384 : 590), '0', S_SCORE, 0.5, GLYPHS);
    this.content.add(sc);
    const tw = { v: 0 };
    this.counters.push(tw);
    s.tweens.add({ targets: tw, v: d.score, duration: 900, delay: 900, ease: 'Cubic.easeOut', onUpdate: () => { if (!this.closed) sc.setText(String(Math.round(tw.v))); }, onComplete: () => { if (!this.closed) host.sfx('tick', 0.4); } });
    this.content.add(fitWidth(new FmtLine(s, land ? rx : lx, top + (land ? 372 : 650), S_CINK, 0.5, GLYPHS).set('cRun', { n: d.run }), land ? 420 : 560));
    if (d.note) this.content.add(fitWidth(labelAt(s, land ? rx : lx, top + (land ? 412 : 690), d.note, S_CINK), land ? 420 : 560));
    const by = cy + SH / 2 + 4;
    if (onMap) {
      this.button(W / 2 - 120, by, 200, 64, GREY, t('map'), () => { this.close(); onMap(); }, { size: 'S' });
      this.button(W / 2 + 110, by, 230, 70, PINK, t('next'), () => { this.close(); onNext(); });
      this.fi = 1;
    } else {
      this.button(W / 2, by, 240, 70, PINK, t('finishTour'), () => { this.close(); onNext(); });
      this.fi = 0;
    }
    this.showFocus();
  }
}

// ------------------------------------------------------------------ the coach

/** The first run's skate school: a small poster at the top for each move, SKIP; play goes on under it. */
export class CoachCard extends Panel {
  private body: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, host: ScreenHost, private onSkip: () => void) {
    super(scene, host, { block: false });
    const s = scene, C = LAYOUT().coach;
    this.content.add(themeCard(s, C.x, C.y, C.w, C.h));
    this.body = s.add.container(0, 0);
    this.content.add(this.body);
    this.button(C.x + C.w / 2 - 96, C.y + C.h / 2 - 38, 150, 56, GREY, t('skip'), () => this.finish(), { size: 'S' });
    this.root.setVisible(false);
  }

  /** Shows step `key` (lane, ollie, grind, trick, manual) or the closing line ('done'). */
  show(key: string): void {
    const s = this.scene, C = LAYOUT().coach, top = C.y - C.h / 2;
    this.body.removeAll(true);
    this.root.setVisible(true);
    const k = COACH_STEPS.indexOf(key);
    this.body.add(labelAt(s, C.x - C.w / 2 + 32, top + 30, t('coachTitle'), S_COACHCAP, 0));
    if (k >= 0) {
      for (let i = 0; i < COACH_STEPS.length; i++) this.body.add(s.add.image(C.x + C.w / 2 - 136 + i * 22, top + 32, 'ss-star').setDisplaySize(18, 18).setAlpha(i <= k ? 1 : 0.3));
      this.body.add(fitWidth(labelAt(s, C.x - C.w / 2 + 32, top + 68, t(`co_${key}_T`), S_COACHT, 0), C.w - 80));
      this.body.add(new Para(s, C.x - C.w / 2 + 32, top + 104, t(`co_${key}_${this.host.touch ? 't' : 'k'}`), S_COACH, coachTextW(), 0, 25));
    } else this.body.add(new Para(s, C.x - C.w / 2 + 32, top + 72, t('coachDone'), S_COACH, coachTextW(), 0, 25));
    this.body.setAlpha(0);
    s.tweens.add({ targets: this.body, alpha: 1, duration: 160 });
  }

  hide(): void { this.root.setVisible(false); }

  private finish(): void { if (this.closed) return; this.close(); this.onSkip(); }

  protected escape(): void { this.finish(); }
}
