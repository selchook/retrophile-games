// Making Waves: the inner screens, in the menu theme (theme.ts): boat-plank boards with a rope rail,
// stitched sailcloth cards.
//   - The harbour (after PLAY): the three harbours as postcards with the best place won in each, the
//     race boat with its three bars (the live boat bobs beside the board) and START.
//   - The event card: what the event is, three pictures of what to do and the controls (keys on a
//     desktop, the buttons' own icons on touch); LET'S GO.
//   - The results: the event's table and the regatta's standings, the medal, NEXT EVENT.
// Every screen reads its geometry from LAYOUT, chosen once at boot. Touch: tap. Keyboard and pad:
// arrows move, Enter presses. Everything is painted under the boot screen (prebakeScreens): opening a
// screen only places images and glyph numbers.
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, skinTexture, SKIN_PAD, bake, bakeButton, bakeFmt, bakePara, glyphAtlas, themeCard, touchIconTexture, TOUCH_COLORS,
  labelAt, fitWidth, GlyphText, FmtLine, Para, KitButton, pushModal, wrapLines, type LabelStyle, type TouchIcon,
} from '@core';
import { BOATS, EVENTS, HARBOURS, PLAYER_COLOR, RIVALS, TUNING, type BoatId, type EventKind, type HarbourId } from './defs';
import { hasBoat, isOpen, type Meta } from './meta';
import { POST, STEPS, makeArt } from './art';
import { CORAL, INK, OCEAN, SUN, css } from './paint';
import { clock } from './strings';
import type { Result } from './fleet';

export const OVERLAY_DEPTH = 9400;

interface Layout {
  harbour: { w: number; h: number; x: number; y: number };
  /** Where the live boat shows while the harbour screen is open (the picture's middle, from the screen's middle). */
  shift: { x: number; y: number };
  event: { w: number; h: number; x: number; y: number };
  result: { w: number; h: number; x: number; y: number };
}
const PORTRAIT: Layout = { harbour: { w: 690, h: 744, x: 360, y: 884 }, shift: { x: 0, y: -352 }, event: { w: 664, h: 850, x: 360, y: 640 }, result: { w: 672, h: 1010, x: 360, y: 640 } };
const LANDSCAPE: Layout = { harbour: { w: 640, h: 684, x: 340, y: 360 }, shift: { x: 330, y: 0 }, event: { w: 1010, h: 560, x: 640, y: 340 }, result: { w: 1060, h: 580, x: 640, y: 340 } };
let layoutNow: Layout | null = null;
export const LAYOUT = (): Layout => (layoutNow ??= isLandscape() ? LANDSCAPE : PORTRAIT);
export const screenCards = (): { w: number; h: number }[] => [LAYOUT().event, LAYOUT().result].map(({ w, h }) => ({ w, h }));

const LIGHT = '#f2faff';
export const S_TITLE: LabelStyle = { size: 50, fill: ['#ffffff', '#dff6ff', '#7fdcff'], stroke: INK, strokeWidth: 9 };
const S_HEAD: LabelStyle = { size: 26, color: '#ffe07a', stroke: INK, strokeWidth: 6 };
const S_NAME: LabelStyle = { size: 34, color: '#ffffff', stroke: INK, strokeWidth: 7 };
const S_CARD: LabelStyle = { size: 20, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_NOTE: LabelStyle = { size: 20, color: LIGHT, stroke: INK, strokeWidth: 4, body: true };
const S_WARN: LabelStyle = { size: 20, color: '#ffd9a0', stroke: INK, strokeWidth: 4, body: true };
const S_BTN: LabelStyle = { size: 32 };
const S_NUM: LabelStyle = { size: 26, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const S_TOAST: LabelStyle = { size: 26, color: '#ffffff', stroke: INK, strokeWidth: 7 };
// on sailcloth: ink
const S_CTITLE: LabelStyle = { size: 46, fill: ['#ff7a52', '#d23f22'], stroke: '#ffffff', strokeWidth: 8 };
const S_COF: LabelStyle = { size: 22, color: '#1f6fae', stroke: null, shadow: false };
const S_GOAL: LabelStyle = { size: 25, color: '#12304e', stroke: null, shadow: false };
const S_STEP: LabelStyle = { size: 20, color: '#12304e', stroke: null, shadow: false, body: true };
const S_KEY: LabelStyle = { size: 19, color: '#12304e', stroke: null, shadow: false };
const S_CNOTE: LabelStyle = { size: 19, color: '#1f6fae', stroke: null, shadow: false, body: true };
const S_ROW: LabelStyle = { size: 25, color: '#12304e', stroke: null, shadow: false };
const S_COL: LabelStyle = { size: 22, color: '#d23f22', stroke: null, shadow: false };
const S_PTS: LabelStyle = { size: 22, color: '#1f6fae', stroke: null, shadow: false };
const S_REC: LabelStyle = { size: 21, color: '#ffffff', stroke: INK, strokeWidth: 5 };
const GLYPHS = '0123456789:/.,+-−×% ';

const CARD_W = 196, CARD_H = 158;
const START = { w: 290, h: 74 }, NEXT = { w: 300, h: 72 };
const ARROW = 62;

const stepW = (): number => (isLandscape() ? 290 : 470);
const goalW = (): number => LAYOUT().event.w - (isLandscape() ? 330 : 96);
const stepText = (k: EventKind, i: number, miss: number): string => t(`s_${k}${i}`, k === 'slalom' && i === 2 ? { n: miss } : undefined);
const AUTO: Record<EventKind, string> = { race: 'auto', wake: 'autoTow', sail: 'autoWind', slalom: 'autoAir' };
/** The throttle and the two buttons of each event: what they do and their touch icon. */
export const ACTIONS: Record<EventKind, { gas?: [string, TouchIcon]; a?: [string, TouchIcon]; b?: [string, TouchIcon] }> = {
  race: { gas: ['c_gas', 'gas'], a: ['c_boost', 'boost'], b: ['c_slide', 'slide'] },
  wake: { a: ['c_jump', 'jump'], b: ['c_grab', 'special'] },
  sail: { gas: ['c_sheet', 'gas'], a: ['c_chute', 'sail'] },
  slalom: { gas: ['c_gas', 'gas'], b: ['c_brake', 'brake'] },
};

function keycap(scene: Phaser.Scene, key: string, w: number, draw: (c: CanvasRenderingContext2D) => void): void {
  bake(scene, key, w, 44, (c) => {
    c.fillStyle = INK; c.beginPath(); c.roundRect(0, 0, w, 44, 10); c.fill();
    c.fillStyle = '#c4d6e6'; c.beginPath(); c.roundRect(2.5, 2.5, w - 5, 38, 8); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.roundRect(2.5, 2.5, w - 5, 32, 8); c.fill();
    c.fillStyle = c.strokeStyle = INK; draw(c);
  });
}
const tri = (c: CanvasRenderingContext2D, x: number, y: number, a: number): void => { c.save(); c.translate(x, y); c.rotate(a); c.beginPath(); c.moveTo(-10, -2.5); c.lineTo(0, -2.5); c.lineTo(0, -9); c.lineTo(11, 0); c.lineTo(0, 9); c.lineTo(0, 2.5); c.lineTo(-10, 2.5); c.closePath(); c.fill(); c.restore(); };

export function prebakeScreens(scene: Phaser.Scene): void {
  makeArt(scene);
  const L = LAYOUT();
  skinTexture(scene, 'board', L.harbour.w, L.harbour.h);
  for (const c of screenCards()) themeCard(scene, 0, 0, c.w, c.h).destroy();
  labelTexture(scene, t('hTitle'), S_TITLE);
  for (const c of [OCEAN, SUN]) bakeButton(scene, 'button', CARD_W, CARD_H, c, true, true);
  bakeButton(scene, 'button', START.w, START.h, CORAL, true, true);
  bakeButton(scene, 'button', NEXT.w, NEXT.h, CORAL, true, true);
  bakeButton(scene, 'round', ARROW, ARROW, OCEAN, true, true);
  for (const k of ['start', 'go', 'rNext', 'rCup']) labelTexture(scene, t(k), S_BTN);
  for (const h of HARBOURS) {
    labelTexture(scene, t('hb_' + h.id), S_CARD);
    labelTexture(scene, t('hbs_' + h.id), S_NOTE);
    if (h.id !== 'sunny') labelTexture(scene, t('hbl_' + h.id), S_WARN), labelTexture(scene, t('hbl_' + h.id), S_TOAST);
  }
  labelTexture(scene, t('hWhat'), S_NOTE);
  labelTexture(scene, t('hBoat'), S_HEAD);
  for (const k of ['hSpeed', 'hAccel', 'hTurn']) labelTexture(scene, t(k), S_NOTE);
  bakeFmt(scene, 'hNeed', ['n'], S_WARN, GLYPHS);
  for (const b of BOATS) labelTexture(scene, t('bt_' + b.id), S_NAME);
  for (const k of EVENTS) {
    labelTexture(scene, t('ev_' + k), S_CTITLE);
    bakePara(scene, t('g_' + k), S_GOAL, goalW());
    for (const i of [1, 2, 3]) for (const m of new Set([TUNING.normal.miss, TUNING.easy.miss])) bakePara(scene, stepText(k, i, m), S_STEP, stepW());
    labelTexture(scene, t(AUTO[k]), S_CNOTE);
    for (const a of Object.values(ACTIONS[k])) { labelTexture(scene, t(a[0]), S_KEY); touchIconTexture(scene, a[1], 38); }
  }
  labelTexture(scene, t('c_steer'), S_KEY);
  bakeFmt(scene, 'evOf', ['n'], S_COF, GLYPHS);
  keycap(scene, 'mw-key-lr', 84, (c) => { tri(c, 24, 18, Math.PI); tri(c, 60, 18, 0); });
  keycap(scene, 'mw-key-up', 44, (c) => tri(c, 22, 17, -Math.PI / 2));
  keycap(scene, 'mw-key-down', 44, (c) => tri(c, 22, 17, Math.PI / 2));
  keycap(scene, 'mw-key-space', 122, (c) => { c.lineWidth = 3; c.lineJoin = 'round'; c.beginPath(); c.moveTo(34, 13); c.lineTo(34, 23); c.lineTo(88, 23); c.lineTo(88, 13); c.stroke(); });
  bake(scene, 'mw-disc', 64, 64, (c) => { c.fillStyle = '#ffffff'; c.beginPath(); c.arc(32, 32, 31, 0, 6.3); c.fill(); });
  bake(scene, 'mw-pip', 34, 18, (c) => { c.fillStyle = INK; c.beginPath(); c.roundRect(0, 0, 34, 18, 7); c.fill(); c.fillStyle = css(SUN); c.beginPath(); c.roundRect(2.5, 2.5, 29, 13, 5); c.fill(); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(6, 4, 22, 3); });
  bake(scene, 'mw-pip0', 34, 18, (c) => { c.fillStyle = 'rgba(3,20,42,0.75)'; c.beginPath(); c.roundRect(0, 0, 34, 18, 7); c.fill(); });
  bake(scene, 'mw-arrow', 40, 40, (c) => { c.lineCap = c.lineJoin = 'round'; for (const [w, s] of [[13, INK], [7, '#ffffff']] as [number, string][]) { c.lineWidth = w; c.strokeStyle = s; c.beginPath(); c.moveTo(14, 8); c.lineTo(27, 20); c.lineTo(14, 32); c.stroke(); } });
  for (const k of ['rTitle']) labelTexture(scene, t(k), S_CTITLE);
  labelTexture(scene, t('rStand'), S_COL);
  for (const k of EVENTS) labelTexture(scene, t('ev_' + k), S_COL);
  labelTexture(scene, t('rYou'), S_ROW);
  for (const r of RIVALS) labelTexture(scene, r.name, S_ROW);
  for (const k of ['rMedal1', 'rMedal2', 'rMedal3', 'rNo', 'cBoat']) labelTexture(scene, t(k), S_GOAL);
  labelTexture(scene, t('rRecord'), S_REC);
  for (const s of [S_NUM, S_NOTE, S_ROW, S_PTS]) glyphAtlas(scene, s, GLYPHS);
}

// ------------------------------------------------------------------ the panel frame

export interface ScreenHost { sfx(key: string, volume?: number): void; touch: boolean }
interface Focusable { btn: KitButton; x: number; y: number }

/** An overlay screen: an optional dim layer, an optional board, keyboard focus over its buttons, toasts. */
export class Panel {
  readonly root: Phaser.GameObjects.Container;
  protected content: Phaser.GameObjects.Container;
  protected focus: Focusable[] = [];
  protected fi = -1;
  private toastImg: Phaser.GameObjects.Image | null = null;
  closed = false;
  protected counters: object[] = [];
  private release: () => void;

  constructor(protected scene: Phaser.Scene, protected host: ScreenHost, dim: number) {
    const { width, height } = scene.scale;
    this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(OVERLAY_DEPTH);
    const shade = scene.add.rectangle(0, 0, width, height, 0x04182e, dim).setOrigin(0).setInteractive();
    shade.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev?.stopPropagation?.());
    this.root.add(shade);
    this.content = scene.add.container(0, 0);
    this.root.add(this.content);
    this.root.setAlpha(0);
    scene.tweens.add({ targets: this.root, alpha: 1, duration: 140 });
    this.release = pushModal(scene);
  }

  protected img(x: number, y: number, key: string, size: number): Phaser.GameObjects.Image {
    const i = this.scene.add.image(x, y, key);
    i.setScale(size / i.height);
    this.content.add(i);
    return i;
  }
  protected put<T extends Phaser.GameObjects.GameObject>(o: T): T { this.content.add(o); return o; }

  protected addFocus(btn: KitButton, x: number, y: number): KitButton { this.focus.push({ btn, x, y }); return btn; }
  protected showFocus(): void {
    if (this.host.touch) return;
    this.focus.forEach((f, i) => f.btn.emit(i === this.fi ? 'pointerover' : 'pointerout'));
  }

  /** Keyboard: true when the key was used. */
  key(code: string): boolean {
    if (this.closed) return false;
    if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') { this.focus[this.fi]?.btn.emit('pointerup', { wasTouch: false }); return true; }
    return false;
  }

  say(text: string, x: number, y: number): void {
    this.toastImg?.destroy();
    const img = (this.toastImg = fitWidth(labelAt(this.scene, x, y, text, S_TOAST), this.scene.scale.width - 60));
    this.root.add(img);
    this.scene.tweens.add({ targets: img, alpha: 0, delay: 1700, duration: 300, onComplete: () => { if (this.toastImg === img) this.toastImg = null; img.destroy(); } });
  }

  protected deny(b: Phaser.GameObjects.Container): void {
    const x0 = (b.getData('x0') as number | undefined) ?? b.x;
    b.setData('x0', x0);
    this.scene.tweens.killTweensOf(b);
    b.x = x0;
    this.scene.tweens.add({ targets: b, x: x0 + 6, duration: 40, yoyo: true, repeat: 2, onComplete: () => { b.x = x0; } });
    this.host.sfx('deny', 0.45);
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
    return (tw.targets ?? []).some((o) => inside(o) || this.counters.includes(o));
  }

  protected button(x: number, y: number, s: { w: number; h: number }, label: string, onTap: () => void, sfx: string | null = 'ui-click'): KitButton {
    const b = new KitButton(this.scene, x, y, { w: s.w, h: s.h, color: CORAL, label, style: S_BTN, sfx }, onTap);
    this.content.add(b);
    return this.addFocus(b, x, y);
  }
}

// ------------------------------------------------------------------ the harbour

export interface HarbourActions { harbour(id: HarbourId): void; boat(id: BoatId): void; start(): void }

export class HarbourScreen extends Panel {
  private cards: KitButton[] = [];
  private info: Phaser.GameObjects.Container;
  private boatBox: Phaser.GameObjects.Container;
  private startBtn: KitButton;
  private sel: HarbourId; private boat: number;
  private row = 0;

  constructor(scene: Phaser.Scene, host: ScreenHost, private meta: Meta, private act: HarbourActions) {
    super(scene, host, 0);
    const { w: W, h: H, x: X, y: Y } = LAYOUT().harbour, top = Y - H / 2, s = scene;
    this.sel = meta.last;
    this.boat = BOATS.findIndex((b) => b.id === meta.boat);
    this.content.add(s.add.image(X, Y + SKIN_PAD / 2, skinTexture(s, 'board', W, H)));
    this.put(labelAt(s, X - W / 2 + 46, top + 60, t('hTitle'), S_TITLE, 0));
    this.img(X + W / 2 - 108, top + 58, 'mw-medal1', 50);
    this.put(new GlyphText(s, X + W / 2 - 78, top + 61, String(meta.medals), S_NUM, 0, GLYPHS));
    this.put(fitWidth(labelAt(s, X - W / 2 + 48, top + 106, t('hWhat'), S_NOTE, 0), W - 96));
    HARBOURS.forEach((h, i) => {
      const x = X + (i - 1) * (CARD_W + 6), y = top + 214, open = isOpen(meta, h.id);
      const b = new KitButton(s, x, y, { w: CARD_W, h: CARD_H, color: OCEAN, label: '', style: S_BTN, sfx: null }, () => { this.row = 0; this.pick(h.id); });
      const post = s.add.image(0, -22, 'mw-post-' + h.id);
      post.setScale((CARD_W - 22) / POST.w);
      if (!open) post.setTint(0x66788c);
      b.addContent(post, fitWidth(labelAt(s, 0, 49, t('hb_' + h.id), S_CARD), CARD_W - 20));
      if (!open) b.addContent(s.add.image(0, -22, 'mw-lock').setDisplaySize(54, 54));
      else if (meta.place[h.id] > 0 && meta.place[h.id] <= 3) b.addContent(s.add.image(CARD_W / 2 - 34, -44, 'mw-medal' + meta.place[h.id]).setDisplaySize(50, 50));
      this.content.add(b);
      this.cards.push(b);
      this.addFocus(b, x, y);
    });
    this.info = this.put(s.add.container(0, 0));
    // the boat
    this.boatBox = this.put(s.add.container(0, 0));
    const by = top + (isLandscape() ? 440 : 470);
    for (const d of [-1, 1]) {
      const b = new KitButton(s, X + d * (W / 2 - 66), by + 40, { w: ARROW, h: ARROW, kind: 'round', color: OCEAN, label: '', style: S_BTN, sfx: null }, () => { this.row = 1; this.turnBoat(d); });
      b.addContent(s.add.image(d * 2, 0, 'mw-arrow').setFlipX(d < 0));
      b.setHit(84, 96);
      this.content.add(b);
      this.addFocus(b, b.x, b.y);
    }
    this.startBtn = this.button(X, Y + H / 2 - 60, START, t('start'), () => this.go(), 'start');
    this.row = 2;
    this.draw();
  }

  private pick(id: HarbourId): void {
    if (id === this.sel) { this.draw(); return; }
    this.sel = id;
    this.host.sfx('move', 0.35);
    if (isOpen(this.meta, id)) this.act.harbour(id);
    this.draw();
  }

  private turnBoat(d: number): void {
    this.boat = (this.boat + d + BOATS.length) % BOATS.length;
    this.host.sfx('move', 0.35);
    this.act.boat(BOATS[this.boat].id);
    this.draw();
  }

  private go(): void {
    const { x: X, y: Y, h: H } = LAYOUT().harbour, ty = Y + H / 2 - 118;
    if (!isOpen(this.meta, this.sel)) { this.deny(this.startBtn); this.say(t('hbl_' + this.sel), X, ty); return; }
    if (!hasBoat(this.meta, BOATS[this.boat])) { this.deny(this.startBtn); return; }
    this.meta.last = this.sel;
    this.meta.boat = BOATS[this.boat].id;
    this.close();
    this.act.start();
  }

  private draw(): void {
    const { w: W, h: H, x: X, y: Y } = LAYOUT().harbour, top = Y - H / 2, s = this.scene;
    this.cards.forEach((b, i) => b.setLook(HARBOURS[i].id === this.sel ? SUN : OCEAN, HARBOURS[i].id === this.sel));
    const I = this.info, B = this.boatBox, open = isOpen(this.meta, this.sel);
    I.removeAll(true); B.removeAll(true);
    I.add(fitWidth(labelAt(s, X, top + 318, t((open ? 'hbs_' : 'hbl_') + this.sel), open ? S_NOTE : S_WARN), W - 70));
    // the four events, in order
    const iy = top + (isLandscape() ? 362 : 372);
    EVENTS.forEach((k, i) => { const im = s.add.image(X + (i - 1.5) * 92, iy, 'mw-' + k).setDisplaySize(56, 56); I.add(im); if (i < 3) I.add(s.add.image(X + (i - 1) * 92, iy, 'mw-arrow').setDisplaySize(20, 20)); });
    const b = BOATS[this.boat], mine = hasBoat(this.meta, b), by = top + (isLandscape() ? 440 : 470);
    B.add(labelAt(s, X, by - 22, t('hBoat'), S_HEAD));
    B.add(fitWidth(labelAt(s, X, by + 16, t('bt_' + b.id), S_NAME), W - 300));
    if (mine) (['speed', 'accel', 'turn'] as const).forEach((k, i) => {
      const y = by + 54 + i * 28;
      B.add(labelAt(s, X - 24, y, t({ speed: 'hSpeed', accel: 'hAccel', turn: 'hTurn' }[k]), S_NOTE, 1));
      for (let n = 0; n < 5; n++) B.add(s.add.image(X + 4 + n * 38, y, n < b[k] ? 'mw-pip' : 'mw-pip0').setOrigin(0, 0.5));
    });
    else {
      B.add(s.add.image(X, by + 66, 'mw-lock').setDisplaySize(50, 50));
      B.add(new FmtLine(s, X, by + 108, S_WARN, 0.5, GLYPHS).set('hNeed', { n: b.medals - this.meta.medals }));
    }
    this.startBtn.setEnabled(open && mine);
    this.focusRow();
  }

  private focusRow(): void { this.fi = this.row === 0 ? HARBOURS.findIndex((h) => h.id === this.sel) : this.row === 2 ? this.focus.length - 1 : -1; this.showFocus(); }

  key(code: string): boolean {
    if (this.closed) return false;
    const d = code === 'ArrowLeft' || code === 'KeyA' ? -1 : code === 'ArrowRight' || code === 'KeyD' ? 1 : 0;
    if (d) {
      // left and right change the harbour on the top row, the boat anywhere else
      if (this.row === 0) { const i = HARBOURS.findIndex((h) => h.id === this.sel) + d; if (HARBOURS[i]) this.pick(HARBOURS[i].id); } else this.turnBoat(d);
      return true;
    }
    if (code === 'ArrowUp' || code === 'KeyW') { this.row = 0; this.focusRow(); this.host.sfx('move', 0.25); return true; }
    if (code === 'ArrowDown' || code === 'KeyS') { this.row = 2; this.focusRow(); this.host.sfx('move', 0.25); return true; }
    if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') { this.startBtn.emit('pointerup', { wasTouch: false }); if (!isOpen(this.meta, this.sel) || !hasBoat(this.meta, BOATS[this.boat])) this.host.sfx('deny', 0.45); return true; }
    return false;
  }
}

// ------------------------------------------------------------------ the event card

export class EventCard extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, k: EventKind, n: number, miss: number, onGo: () => void) {
    super(scene, host, 0.2);
    const s = scene, { w: W, h: H, x: X, y: Y } = LAYOUT().event, top = Y - H / 2, left = X - W / 2, land = isLandscape();
    this.content.add(themeCard(s, X, Y, W, H));
    const tx = land ? left + 210 : X, ax = land ? 0 : 0.5;
    const pic = this.img(land ? left + 118 : X, top + (land ? 126 : 74), 'mw-' + k, land ? 132 : 126);
    s.tweens.add({ targets: pic, angle: { from: -4, to: 4 }, duration: 1500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.put(new FmtLine(s, tx, top + (land ? 72 : 164), S_COF, ax as 0 | 0.5, GLYPHS).set('evOf', { n }));
    this.put(fitWidth(labelAt(s, tx, top + (land ? 112 : 206), t('ev_' + k), S_CTITLE, ax), W - (land ? 290 : 90)));
    this.put(new Para(s, tx, top + (land ? 144 : 242), t('g_' + k), S_GOAL, goalW(), ax as 0 | 0.5, 31));
    // three pictures of what to do
    STEPS[k].forEach((key, i) => {
      const text = stepText(k, i + 1, miss), lines = wrapLines(text, S_STEP, stepW()).length;
      if (land) {
        const x = X + (i - 1) * ((W - 70) / 3);
        this.img(x, top + 268, 'mw-' + key, 92);
        this.put(new Para(s, x, top + 326, text, S_STEP, stepW(), 0.5, 26));
      } else {
        const y = top + 372 + i * 100;
        this.img(left + 86, y, 'mw-' + key, 84);
        this.put(new Para(s, left + 144, y - (lines * 26) / 2, text, S_STEP, stepW(), 0, 26));
      }
    });
    // the controls: keys on a desktop, the touch buttons' icons on a phone
    const cy = top + (land ? 442 : 684), A = ACTIONS[k];
    const cells: { key: string; name: string; icon?: TouchIcon }[] = [{ key: 'mw-key-lr', name: t('c_steer') }];
    if (A.gas) cells.push({ key: 'mw-key-up', name: t(A.gas[0]), icon: A.gas[1] });
    if (A.a) cells.push({ key: 'mw-key-space', name: t(A.a[0]), icon: A.a[1] });
    if (A.b) cells.push({ key: 'mw-key-down', name: t(A.b[0]), icon: A.b[1] });
    const box = s.add.container(X, cy);
    let x = 0;
    for (const c of cells) {
      if (host.touch && c.icon) {
        const d = s.add.image(x + 25, 0, 'mw-disc').setDisplaySize(50, 50).setTint(TOUCH_COLORS[c.icon]), g = s.add.image(x + 25, 0, touchIconTexture(s, c.icon, 38));
        box.add([d, g]); x += 60;
      } else { const i = s.add.image(x, 0, c.key).setOrigin(0, 0.5); box.add(i); x += i.width + 10; }
      const l = labelAt(s, x, 0, c.name, S_KEY, 0); box.add(l); x += l.width + 16;
    }
    const wide = x - 16, room = W - 70, q = Math.min(1, room / wide);
    box.setScale(q); box.x = X - (wide * q) / 2;
    this.content.add(box);
    this.put(fitWidth(labelAt(s, X, cy + 44, t(AUTO[k]), S_CNOTE), W - 80));
    this.button(X, Y + H / 2 - 6, START, t('go'), () => { this.close(); onGo(); }, 'start');
    this.fi = 0;
    this.showFocus();
  }
}

// ------------------------------------------------------------------ the results

export interface BoardData {
  kind: EventKind;
  rows: Result[];
  /** Total points per entry (-1 the player), this event included. */
  totals: { who: number; points: number }[];
  record: boolean;
  newBoat: BoatId | null;
  last: boolean;
}

export class ResultsBoard extends Panel {
  constructor(scene: Phaser.Scene, host: ScreenHost, d: BoardData, onNext: () => void) {
    super(scene, host, 0.28);
    const s = scene, { w: W, h: H, x: X, y: Y } = LAYOUT().result, top = Y - H / 2, land = isLandscape();
    this.content.add(themeCard(s, X, Y, W, H));
    const me = d.rows.find((r) => r.who < 0)!, col = land ? W / 2 - 54 : W - 84;
    const lx = land ? X - W / 4 + 2 : X, rx = land ? X + W / 4 - 2 : X, step = land ? 49 : 46;
    this.put(fitWidth(labelAt(s, X, top + 66, t('rTitle'), S_CTITLE), W - 100));
    const head = top + (land ? 118 : 118);
    this.put(fitWidth(labelAt(s, lx, head, t('ev_' + d.kind), S_COL), col));
    d.rows.forEach((r, i) => this.row(lx, head + 38 + i * step, col, i + 1, r.who, d.kind === 'wake' ? String(r.value) : clock(r.value), '+' + r.points, i));
    const h2 = land ? head : head + 38 + 6 * step + 22;
    this.put(fitWidth(labelAt(s, rx, h2, t('rStand'), S_COL), col));
    d.totals.forEach((r, i) => this.row(rx, h2 + 38 + i * step, col, i + 1, r.who, '', String(r.points), i + 6));
    // the medal, the record, a new boat
    const my = top + H - (land ? 96 : 104);
    const line = s.add.container(X, my);
    let x = 0;
    if (me.place <= 3) { const m = s.add.image(24, 0, 'mw-medal' + me.place).setDisplaySize(60, 60); line.add(m); x = 60; const sc = m.scale; m.setScale(0); s.tweens.add({ targets: m, scale: sc, delay: 750, duration: 340, ease: 'Back.easeOut', onStart: () => host.sfx('star', 0.6) }); }
    const l = labelAt(s, x, 0, t(me.place <= 3 ? 'rMedal' + me.place : 'rNo'), S_GOAL, 0); line.add(l); x += l.width;
    if (d.newBoat) { const b = labelAt(s, x + 26, 0, t('cBoat'), S_GOAL, 0); line.add(b); x += 26 + b.width; }
    const q = Math.min(1, (W - 80) / x); line.setScale(q).setX(X - (x * q) / 2);
    this.content.add(line);
    if (d.record) { const r = this.put(labelAt(s, lx + col / 2 - 50, head - 6, t('rRecord'), S_REC)).setAngle(-6); s.tweens.add({ targets: r, scale: 1.12, duration: 380, yoyo: true, repeat: -1 }); }
    this.button(X, Y + H / 2 - 6, NEXT, t(d.last ? 'rCup' : 'rNext'), () => { this.close(); onNext(); });
    this.fi = 0;
    this.showFocus();
  }

  private row(x: number, y: number, w: number, place: number, who: number, value: string, pts: string, i: number): void {
    const s = this.scene, c = s.add.container(x, y), me = who < 0;
    c.add(s.add.nineslice(0, 0, me ? 'mw-row-me' : 'mw-row', undefined, w, 42, 14, 14, 12, 12));
    if (place <= 3) c.add(s.add.image(-w / 2 + 28, 0, 'mw-medal' + place).setDisplaySize(38, 38));
    else c.add(new GlyphText(s, -w / 2 + 28, 1, String(place), S_ROW, 0.5, GLYPHS));
    c.add(s.add.image(-w / 2 + 66, 0, 'mw-disc').setDisplaySize(20, 20).setTint(me ? PLAYER_COLOR : RIVALS[who].color));
    c.add(labelAt(s, -w / 2 + 86, 0, me ? t('rYou') : RIVALS[who].name, S_ROW, 0));
    if (value) c.add(new GlyphText(s, w / 2 - 88, 1, value, S_ROW, 1, GLYPHS));
    c.add(new GlyphText(s, w / 2 - 14, 1, pts, S_PTS, 1, GLYPHS));
    this.content.add(c);
    c.setAlpha(0); c.x = x - 24;
    s.tweens.add({ targets: c, alpha: 1, x, delay: 60 + i * 55, duration: 200, ease: 'Cubic.easeOut' });
  }
}
