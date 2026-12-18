// Couch Hop: the inner screens, in the menu theme (menu.ts): tufted plum velvet boards in a wooden
// frame, cushion buttons, cream quilted cards.
//   - The home map (after PLAY and between rooms): the three homes as rows of four room pins, the
//     teddies found in this run under each cleared room, a padlock on rooms not reached yet; the
//     chosen room's name, home, par time and best; HOP IN!. The chosen room turns live beside the
//     board (landscape: the board on the left, the room on the right) or above it (portrait).
//   - The room-clear card: the three teddies popping in, the lines that make the room's score
//     (room, teddies, cookies, time bonus, no hot feet), the score counting up, NEW BEST; REPLAY
//     and NEXT ROOM (CELEBRATE! after the last room).
//   - The saved-run card on the next PLAY: CONTINUE or NEW RUN.
// The game is adaptive: every screen reads its geometry from LAYOUT, chosen once at boot. Touch: tap.
// Keyboard and pad: arrows move, Enter presses, Esc goes back. Everything is painted under the Ayvago
// intro (prebakeScreens): opening a screen only places images and glyph numbers.
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, skinTexture, SKIN_PAD, bakeButton, bakeFmt, glyphAtlas, themeCard,
  labelAt, fitWidth, GlyphText, FmtLine, KitButton, pushModal, type LabelStyle,
} from '@core';
import { ROOMS, ROOM_COUNT, HOMES, homeOf } from './rooms';
import { teddyBits, type Meta, type RunSave } from './meta';
import { makeArt, roomLabel } from './hud';
import { INK, CORAL, TEAL, MUSTARD } from './paint';

export const OVERLAY_DEPTH = 9400;

interface Layout {
  map: { w: number; h: number; x: number; y: number };
  sum: { w: number; h: number };
}
const PORTRAIT: Layout = { map: { w: 690, h: 790, x: 360, y: 850 }, sum: { w: 640, h: 760 } };
// landscape: the board on the left (the room turns on the right), the clear card wide and low
const LANDSCAPE: Layout = { map: { w: 660, h: 690, x: 350, y: 362 }, sum: { w: 940, h: 470 } };
let layoutNow: Layout | null = null;
export const LAYOUT = (): Layout => (layoutNow ??= isLandscape() ? LANDSCAPE : PORTRAIT);
export const RESUME = { w: 560, h: 340 };
/** The themed cards the core paints ahead: the room-clear card in this orientation and the saved-run card. */
export const screenCards = (): { w: number; h: number }[] => [LAYOUT().sum, RESUME];

const CREAM = '#fff4e4';
export const S_TITLE: LabelStyle = { size: 42, fill: ['#fffbe0', '#ffd860', '#ff9a3a'], stroke: INK, strokeWidth: 8 };
const S_BTN: LabelStyle = { size: 26 };
const S_BTN_S: LabelStyle = { size: 21 };
const S_HOME: LabelStyle = { size: 22, color: '#ffd27a', stroke: INK, strokeWidth: 5 };
const S_INK: LabelStyle = { size: 20, color: CREAM, stroke: null, shadow: false, body: true };
const S_NAME: LabelStyle = { size: 30, color: '#ffffff', stroke: INK, strokeWidth: 6 };
const S_PIN: LabelStyle = { size: 28, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_PURSE: LabelStyle = { size: 28, color: '#ffd860', stroke: INK, strokeWidth: 6 };
const S_SCORE: LabelStyle = { size: 56, fill: ['#ffffff', '#ffe08a', '#ff9a3a'], stroke: INK, strokeWidth: 8 };
const S_TOAST: LabelStyle = { size: 22, color: '#ffffff', stroke: INK, strokeWidth: 6 };
const S_RIB: LabelStyle = { size: 24, color: '#ffffff', stroke: INK, strokeWidth: 5 };
// the cards are cream: dark ink
const S_LINE: LabelStyle = { size: 24, color: '#3a1c30', stroke: null, shadow: false };
const S_CNAME: LabelStyle = { size: 28, color: '#a83c22', stroke: null, shadow: false };
const S_CINK: LabelStyle = { size: 20, color: '#3a1c30', stroke: null, shadow: false, body: true };
const S_CTITLE: LabelStyle = { size: 34, color: '#a83c22', stroke: null, shadow: false };
const GLYPHS = '0123456789:/.,+-−×★ s';
const BTN_SIZES: [number, number, number][] = [[220, 68, CORAL], [180, 60, TEAL], [240, 66, CORAL], [400, 66, CORAL], [400, 66, TEAL]];

export const roomName = (n: number): string => t('r' + n);

export function prebakeScreens(scene: Phaser.Scene): void {
  makeArt(scene);
  const L = LAYOUT();
  skinTexture(scene, 'board', L.map.w, L.map.h);
  for (const c of screenCards()) themeCard(scene, 0, 0, c.w, c.h).destroy();
  for (const k of ['mapTitle', 'clearTitle']) labelTexture(scene, t(k), S_TITLE);
  for (const [w, h, c] of BTN_SIZES) bakeButton(scene, 'button', w, h, c, true, true);
  bakeButton(scene, 'round', 78, 78, TEAL, true, true);
  bakeButton(scene, 'round', 78, 78, CORAL, true, true);
  bakeButton(scene, 'round', 78, 78, MUSTARD, true, true);
  for (const k of ['goBtn', 'replay', 'nextRoom', 'celebrate', 'continueRun', 'newRun']) { labelTexture(scene, t(k), S_BTN); labelTexture(scene, t(k), S_BTN_S); }
  for (const k of ['mLocked', 'mDone']) labelTexture(scene, t(k), S_TOAST);
  for (const h of HOMES) labelTexture(scene, t('h_' + h), S_HOME);
  for (let n = 1; n <= ROOM_COUNT; n++) { labelTexture(scene, roomName(n), S_NAME); labelTexture(scene, roomLabel(n), S_HOME); labelTexture(scene, String(n), S_PIN); labelTexture(scene, roomName(n), S_CNAME); }
  for (const k of ['mPar', 'mBest']) bakeFmt(scene, k, ['n'], S_INK, GLYPHS);
  labelTexture(scene, t('mRun'), S_INK);
  labelTexture(scene, t('mNew'), S_TOAST);
  bakeFmt(scene, 'cTime', ['n', 'p'], S_LINE, GLYPHS);
  for (const k of ['cTeddies', 'cCookies', 'cRoom', 'cSpeed', 'cCool']) bakeFmt(scene, k, ['n'], S_LINE, GLYPHS);
  bakeFmt(scene, 'cCounted', ['n'], S_CINK, GLYPHS);
  labelTexture(scene, t('cScore'), S_CINK);
  labelTexture(scene, t('cBest'), S_RIB);
  labelTexture(scene, t('runSaved'), S_CTITLE);
  bakeFmt(scene, 'runSavedNote', ['n', 'score'], S_CINK, GLYPHS);
  for (const o of [S_PURSE, S_SCORE, S_INK, S_LINE]) glyphAtlas(scene, o, GLYPHS);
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

  constructor(protected scene: Phaser.Scene, protected host: ScreenHost, o: { board?: [number, number, number, number]; title?: string; titleY?: number; titleX?: number; dim?: number } = {}) {
    const { width, height } = scene.scale;
    this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(OVERLAY_DEPTH);
    const dim = scene.add.rectangle(0, 0, width, height, 0x1a0c1e, o.dim ?? 0.45).setOrigin(0).setInteractive();
    dim.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev?.stopPropagation?.());
    this.root.add(dim);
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
    }
    return false;
  }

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
    const em = this.scene.add.particles(x, y, 'ch-spark', {
      speed: { min: 120, max: 380 }, angle: { min: 0, max: 360 }, scale: { start: 0.9, end: 0 }, alpha: { start: 1, end: 0 },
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

// ------------------------------------------------------------------ the home map

export interface MapRun {
  /** The furthest room this run may play (the next one to clear). */
  next: number;
  /** Teddy bits found in this run, per room (index n - 1). */
  teddies: number[];
  cleared: (n: number) => boolean;
  score: number;
  /** The par times' factor (Easy is more relaxed). */
  parK: number;
}

export interface MapActions {
  select(n: number): void;
  play(n: number): void;
}

export class MapScreen extends Panel {
  private sel: number;
  private pins: KitButton[] = [];
  private info: Phaser.GameObjects.Container;
  private playBtn: KitButton;

  constructor(scene: Phaser.Scene, host: ScreenHost, private meta: Meta, private run: MapRun, sel: number, private act: MapActions) {
    const { w: MW, h: MH, x: MX, y: MY } = LAYOUT().map;
    super(scene, host, { board: [MW, MH, MX, MY], title: t('mapTitle'), titleX: MX, titleY: MY - MH / 2 + 64, dim: 0 });
    const s = scene;
    this.sel = sel;
    const top = MY - MH / 2;
    // the run's score and the teddies found in it
    this.content.add(labelAt(s, MX - MW / 2 + 48, top + 118, t('mRun'), S_INK, 0));
    this.content.add(new GlyphText(s, MX - MW / 2 + 160, top + 118, String(run.score), S_PURSE, 0, GLYPHS));
    const found = run.teddies.reduce((a, b) => a + teddyBits(b), 0);
    this.content.add(icon(s, MX + MW / 2 - 150, top + 116, 'ch-teddy', 40));
    this.content.add(new GlyphText(s, MX + MW / 2 - 48, top + 118, `${found}/${ROOM_COUNT * 3}`, S_PURSE, 1, GLYPHS));
    // three homes, four rooms each
    const rowY = (h: number) => top + 196 + h * 132;
    const pinX = (k: number) => MX - MW / 2 + 220 + k * 112;
    HOMES.forEach((home, h) => {
      const y = rowY(h);
      this.content.add(fitWidth(labelAt(s, MX - MW / 2 + 40, y - 2, t('h_' + home), S_HOME, 0), 150));
      for (let k = 0; k < 3; k++) for (let d = 1; d < 5; d++) this.content.add(s.add.image(pinX(k) + d * 22.4, y, 'ch-dot').setAlpha(0.75));
    });
    for (let n = 1; n <= ROOM_COUNT; n++) {
      const h = Math.floor((n - 1) / 4), k = (n - 1) % 4;
      const x = pinX(k), y = rowY(h);
      const open = n <= run.next;
      const done = run.cleared(n);
      const b = new KitButton(s, x, y, { w: 78, h: 78, kind: 'round', color: done ? TEAL : n === run.next ? CORAL : MUSTARD, label: open ? String(n) : '', style: S_PIN, sfx: null, tapWhenOff: true }, () => {
        if (!open) { this.deny(b, t('mLocked'), MX, MY + MH / 2 - 26); return; }
        if (n === this.sel) this.act.play(n); else this.pick(n);
      });
      b.setEnabled(open);
      if (!open) b.addContent(s.add.image(0, -2, 'ch-lock').setDisplaySize(36, 36));
      this.content.add(b);
      this.pins.push(b);
      const bits = run.teddies[n - 1] ?? 0;
      for (let q = 0; q < 3; q++) this.content.add(icon(s, x + (q - 1) * 22, y + 50, bits & (1 << q) ? 'ch-teddy' : 'ch-teddy-dim', 24));
    }
    this.info = s.add.container(0, 0);
    this.content.add(this.info);
    const by = MY + MH / 2 - 76;
    this.playBtn = this.button(MX + MW / 2 - 150, by, 220, 68, CORAL, t('goBtn'), () => this.act.play(this.sel), { sfx: 'start' });
    this.fi = 0;
    this.showFocus();
    this.pick(sel, true);
  }

  private pick(n: number, first = false): void {
    n = Math.max(1, Math.min(this.run.next, n));
    this.sel = n;
    this.pins.forEach((p, i) => {
      const m = i + 1;
      const col = this.run.cleared(m) ? TEAL : m === this.run.next ? CORAL : MUSTARD;
      p.setLook(col, m === n);
    });
    this.drawInfo();
    if (!first) this.host.sfx('move', 0.3);
    this.act.select(n);
  }

  private drawInfo(): void {
    const { w: MW, h: MH, x: MX, y: MY } = LAYOUT().map;
    const s = this.scene, I = this.info, n = this.sel;
    I.removeAll(true);
    const lx = MX - MW / 2 + 44;
    const y = MY + MH / 2 - 140;
    I.add(labelAt(s, lx, y - 22, roomLabel(n), S_HOME, 0));
    I.add(fitWidth(labelAt(s, lx, y + 14, roomName(n), S_NAME, 0), MW - 340));
    I.add(new FmtLine(s, lx, y + 58, S_INK, 0, GLYPHS).set('mPar', { n: Math.round(ROOMS[n - 1].par * this.run.parK) }));
    const b = this.meta.best[n - 1];
    if (b.score > 0) I.add(new FmtLine(s, lx + 200, y + 58, S_INK, 0, GLYPHS).set('mBest', { n: b.score }));
    if (this.run.cleared(n)) I.add(labelAt(s, MX + MW / 2 - 150, y - 20, t('mDone'), S_TOAST));
  }

  key(code: string): boolean {
    if (this.closed) return false;
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.pick(this.sel - 1); return true;
      case 'ArrowRight': case 'KeyD': this.pick(this.sel + 1); return true;
      case 'ArrowUp': case 'KeyW': this.pick(this.sel - 4); return true;
      case 'ArrowDown': case 'KeyS': this.pick(this.sel + 4); return true;
      case 'Enter': case 'Space': case 'NumpadEnter': this.playBtn.emit('pointerup', { wasTouch: false }); return true;
    }
    return false;
  }
}

// ------------------------------------------------------------------ the room-clear card

export interface ClearData {
  n: number;
  /** Which teddies (index) were found, and which are new to this room's best. */
  got: boolean[];
  fresh: boolean[];
  time: number;
  par: number;
  lines: { key: string; n: number | string; p?: string }[];
  score: number;
  newBest: boolean;
  /** A replay: what it added to the run (each room counts once, at its best). */
  counted?: number;
  last: boolean;
}

export class ClearScreen extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, d: ClearData, onReplay: () => void, onNext: () => void) {
    super(scene, host, { dim: 0.3 });
    const s = scene, W = s.scale.width, H = s.scale.height;
    const { w: SW, h: SH } = LAYOUT().sum;
    const land = SW > SH;
    const cy = land ? H / 2 + 10 : H / 2 + 10;
    this.content.add(themeCard(s, W / 2, cy, SW, SH));
    const top = cy - SH / 2;
    const lx = land ? W / 2 - 230 : W / 2, rx = land ? W / 2 + 210 : W / 2;
    this.content.add(fitWidth(labelAt(s, W / 2, top - 6, t('clearTitle'), S_TITLE), 560));
    this.content.add(fitWidth(labelAt(s, W / 2, top + (land ? 64 : 70), roomName(d.n), S_CNAME), 480));
    for (let i = 0; i < 3; i++) {
      const on = d.got[i];
      const x = lx + (i - 1) * (land ? 120 : 140), y = top + (land ? 150 : 178);
      const img = icon(s, x, y, on ? 'ch-teddy' : 'ch-teddy-dim', 104);
      this.content.add(img);
      if (on) {
        img.setScale(0);
        const sc = 104 / 96;
        s.tweens.add({ targets: img, scale: sc, delay: 250 + i * 240, duration: 260, ease: 'Back.easeOut', onStart: () => { if (this.closed) return; host.sfx('teddy', 0.5); if (d.fresh[i]) this.sparkle(x, y, [0xffd860, 0xffffff], 18); } });
      }
    }
    // the lines that make the room's score
    const ly0 = top + (land ? 112 : 300), step = land ? 46 : 42;
    d.lines.forEach((ln, i) => {
      const line = new FmtLine(s, rx, ly0 + i * step, S_LINE, 0.5, GLYPHS).set(ln.key, ln.p !== undefined ? { n: ln.n, p: ln.p } : { n: ln.n });
      this.content.add(fitWidth(line as unknown as Phaser.GameObjects.Image, land ? 400 : 560));
      line.setAlpha(0);
      s.tweens.add({ targets: line, alpha: 1, delay: 700 + i * 110, duration: 160 });
    });
    if (d.newBest) {
      const scY0 = land ? top + 248 : top + 300 + d.lines.length * step + 24;
      const rib = labelAt(s, land ? lx : W / 2 + 190, land ? top + 372 : scY0 + 40, t('cBest'), S_RIB).setAngle(-6);
      this.content.add(rib);
      s.tweens.add({ targets: rib, scale: 1.1, duration: 380, yoyo: true, repeat: -1 });
    }
    const scY = land ? top + 248 : top + 300 + d.lines.length * step + 24;
    this.content.add(labelAt(s, lx, scY, t('cScore'), S_CINK));
    const sc = new GlyphText(s, lx, scY + 52, '0', S_SCORE, 0.5, GLYPHS);
    this.content.add(sc);
    const tw = { v: 0 };
    this.counters.push(tw);
    s.tweens.add({ targets: tw, v: d.score, duration: 900, delay: 1100, ease: 'Cubic.easeOut', onUpdate: () => { if (!this.closed) sc.setText(String(Math.round(tw.v))); } });
    if (d.counted !== undefined) this.content.add(fitWidth(new FmtLine(s, lx, scY + (land ? 162 : 104), S_CINK, 0.5, GLYPHS).set('cCounted', { n: d.counted }) as unknown as Phaser.GameObjects.Image, land ? 400 : 560));
    const by = cy + SH / 2 + 4;
    this.button(W / 2 - 130, by, 180, 60, TEAL, t('replay'), () => { this.close(); onReplay(); }, { size: 'S' });
    this.button(W / 2 + 130, by, 240, 66, CORAL, t(d.last ? 'celebrate' : 'nextRoom'), () => { this.close(); onNext(); });
    this.fi = 1;
    this.showFocus();
  }
}

// ------------------------------------------------------------------ the saved run

/** CONTINUE / NEW RUN over the map; `pick(true)` continues. Enter / Space continue, N starts anew. */
export class ResumeCard extends Panel {
  private done = false;
  constructor(scene: Phaser.Scene, host: ScreenHost, save: RunSave, private pick: (keep: boolean) => void) {
    super(scene, host, { dim: 0.55 });
    const s = scene, W = s.scale.width, H = s.scale.height;
    const cy = H / 2, top = cy - RESUME.h / 2;
    this.content.add(themeCard(s, W / 2, cy, RESUME.w, RESUME.h));
    this.content.add(fitWidth(labelAt(s, W / 2, top + 56, t('runSaved'), S_CTITLE), RESUME.w - 60));
    this.content.add(new FmtLine(s, W / 2, top + 106, S_CINK, 0.5, GLYPHS).set('runSavedNote', { n: save.next, score: save.score }));
    this.button(W / 2, top + 182, 400, 66, CORAL, t('continueRun'), () => this.choose(true));
    this.button(W / 2, top + 264, 400, 66, TEAL, t('newRun'), () => this.choose(false));
    this.fi = 0;
    this.showFocus();
  }

  key(code: string): boolean {
    if (this.closed) return false;
    if (code === 'KeyN') { this.choose(false); return true; }
    return super.key(code);
  }

  choose(keep: boolean): void {
    if (this.done) return;
    this.done = true;
    this.close();
    this.pick(keep);
  }
}
