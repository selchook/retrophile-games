// Firefly Isle: the inner screens, in the menu theme (theme.ts): parchment cards and night-blue boards.
//   - The saved journey (after PLAY): CONTINUE or NEW RUN.
//   - The story card at the start of a new run: what happened and the three things to do.
//   - Talking to a camper: their words on a parchment strip along the bottom while the camera looks
//     at the two of them; a tap or any action key shows the whole line, then closes it.
//   - The island map (M, or a tap on the little map): where everything is, the campers' tasks, what
//     was found; a lit stone picked there carries the walker to it.
// Every screen is laid out for both orientations. Touch: tap. Keyboard and pad: arrows move, Enter
// presses, Esc closes. Everything but the spoken lines is painted under the boot screen.
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, skinTexture, SKIN_PAD, bakeButton, bakeFmt, glyphAtlas, themeCard, txt, wrapLines, bakePara, Para,
  labelAt, fitWidth, GlyphText, FmtLine, KitButton, pushModal, type LabelStyle,
} from '@core';
import { TASKS, type Isle, type TaskId } from './places';
import { MAP_PX, mapX } from './art';
import { AMBER, INK, LEAF, TEAL } from './paint';
import type { Sim, Save } from './sim';
import { SCORE, DAY_SECONDS } from './defs';

export const OVERLAY_DEPTH = 9400;
const RESUME = { w: 600, h: 360 };
interface Box { w: number; h: number; x: number; y: number }
interface Layout { story: Box; talk: Box; map: Box; pic: { x: number; y: number; size: number } }
const LAND: Layout = { story: { w: 860, h: 560, x: 640, y: 366 }, talk: { w: 940, h: 214, x: 640, y: 590 }, map: { w: 1120, h: 690, x: 580, y: 360 }, pic: { x: 338, y: 364, size: 600 } };
const PORT: Layout = { story: { w: 660, h: 820, x: 360, y: 660 }, talk: { w: 680, h: 310, x: 360, y: 1090 }, map: { w: 700, h: 1130, x: 360, y: 702 }, pic: { x: 360, y: 548, size: 640 } };
let now: Layout | null = null;
const L = (): Layout => (now ??= isLandscape() ? LAND : PORT);
export const screenCards = (): { w: number; h: number }[] => [RESUME, { w: L().story.w, h: L().story.h }, { w: L().talk.w, h: L().talk.h }];

const S_TITLE: LabelStyle = { size: 42, fill: ['#fffce6', '#ffe79a', '#ffb93a'], stroke: INK, strokeWidth: 8 };
const S_BTN: LabelStyle = { size: 27 };
const S_BTN_S: LabelStyle = { size: 22 };
const S_HEAD: LabelStyle = { size: 25, color: '#ffd98a', stroke: INK, strokeWidth: 5 };
const S_ROW: LabelStyle = { size: 21, color: '#f3f7ff', stroke: null, shadow: false, body: true };
const S_ROW_DIM: LabelStyle = { size: 21, color: '#a9c0d8', stroke: null, shadow: false, body: true };
const S_COUNT: LabelStyle = { size: 25, color: '#fff3c8', stroke: INK, strokeWidth: 5 };
const S_REGION: LabelStyle = { size: 17, color: '#fffbe8', stroke: '#2a4028', strokeWidth: 5 };
const S_TOAST: LabelStyle = { size: 23, color: '#ffffff', stroke: INK, strokeWidth: 6 };
const S_CTITLE: LabelStyle = { size: 38, color: '#9a4a12', stroke: null, shadow: false };
const S_CNAME: LabelStyle = { size: 27, color: '#fffdf0', stroke: INK, strokeWidth: 5 };
const S_CINK: LabelStyle = { size: 22, color: '#3c2a18', stroke: null, shadow: false, body: true };
const S_CSTEP: LabelStyle = { size: 25, color: '#3c2a18', stroke: null, shadow: false };
const S_CEND: LabelStyle = { size: 25, color: '#2f7a48', stroke: null, shadow: false };
const GLYPHS = '0123456789/.,: ·';
const NAMES = ['keeper', 'farmer', 'fisher', 'runner', 'ranger', 'pilot', 'cook'];
const STORY = ['story2', 'story3', 'story4'] as const;
const STORY_ICON = ['fi-fly', 'fi-stone-lit', 'fi-tree'];
const stepW = (): number => L().story.w - 200;

export function prebakeScreens(scene: Phaser.Scene): void {
  const l = L();
  skinTexture(scene, 'board', l.map.w, l.map.h);
  for (const [w, h, c] of [[420, 68, AMBER], [420, 68, TEAL], [300, 72, AMBER], [210, 62, AMBER], [210, 62, TEAL], [130, 54, LEAF]] as const) bakeButton(scene, 'button', w, h, c, true, true);
  for (const c of [AMBER, TEAL]) bakeButton(scene, 'round', 58, 58, c, true, true);
  for (const k of ['mapTitle']) labelTexture(scene, t(k), S_TITLE);
  for (const k of ['continueRun', 'newRun', 'startBtn', 'mapGo', 'mapClose', 'next']) { labelTexture(scene, t(k), S_BTN); labelTexture(scene, t(k), S_BTN_S); }
  for (const k of ['tasksTitle', 'foundTitle']) labelTexture(scene, t(k), S_HEAD);
  for (const k of TASKS) { labelTexture(scene, t('tk_' + k), S_ROW); labelTexture(scene, t('tk_' + k), S_ROW_DIM); }
  for (let r = 0; r < 7; r++) { labelTexture(scene, t('r' + r), S_REGION); labelTexture(scene, t('r' + r), S_ROW_DIM); }
  for (const k of ['mapHint', 'mapNone', 'm_noTravel', 'm_travelLocked']) labelTexture(scene, t(k), S_TOAST);
  for (const k of ['mapHint', 'mapNone']) labelTexture(scene, t(k), S_ROW_DIM);
  labelTexture(scene, t('runSaved'), S_CTITLE); labelTexture(scene, t('storyTitle'), S_CTITLE);
  bakeFmt(scene, 'runSavedNote', ['d', 'n', 'score'], S_CINK, GLYPHS);
  for (const k of STORY) bakePara(scene, t(k), S_CSTEP, stepW());
  labelTexture(scene, t('storyFree'), S_CEND);
  for (const n of NAMES) labelTexture(scene, t('n_' + n), S_CNAME);
  glyphAtlas(scene, S_COUNT, GLYPHS);
}

// ------------------------------------------------------------------ the panel frame

export interface ScreenHost { sfx(key: string, volume?: number): void; touch: boolean }
interface Focusable { btn: KitButton; x: number; y: number }

/** An overlay screen: a dim layer that takes the taps, an optional board, keyboard focus, toasts. */
export class Panel {
  readonly root: Phaser.GameObjects.Container;
  protected content: Phaser.GameObjects.Container;
  protected dim: Phaser.GameObjects.Rectangle;
  focus: Focusable[] = [];
  protected fi = -1;
  private toastImg: Phaser.GameObjects.Image | null = null;
  closed = false;
  private release: () => void;

  constructor(protected scene: Phaser.Scene, protected host: ScreenHost, o: { board?: Box; dim?: number } = {}) {
    const { width, height } = scene.scale;
    this.root = scene.add.container(0, 0).setScrollFactor(0).setDepth(OVERLAY_DEPTH);
    this.dim = scene.add.rectangle(0, 0, width, height, 0x061228, 1).setOrigin(0).setAlpha(o.dim ? o.dim : 0.001).setInteractive();
    this.dim.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev?.stopPropagation?.());
    this.root.add(this.dim);
    if (o.board) this.root.add(scene.add.image(o.board.x, o.board.y + SKIN_PAD / 2, skinTexture(scene, 'board', o.board.w, o.board.h)));
    this.content = scene.add.container(0, 0);
    this.root.add(this.content);
    this.root.setAlpha(0);
    scene.tweens.add({ targets: this.root, alpha: 1, duration: 150 });
    this.release = pushModal(scene);
  }

  protected add<T extends Phaser.GameObjects.GameObject>(o: T): T { this.content.add(o); return o; }
  protected icon(x: number, y: number, key: string, size: number): Phaser.GameObjects.Image { const im = this.scene.add.image(x, y, key); return this.add(im.setScale(size / Math.max(im.width, im.height))); }

  protected showFocus(): void { if (!this.host.touch) this.focus.forEach((f, i) => f.btn.emit(i === this.fi ? 'pointerover' : 'pointerout')); }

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
      if (along < 0.4) return;
      const score = d * (2 - along);
      if (score < bd) { bd = score; best = i; }
    });
    if (best >= 0) { this.fi = best; this.showFocus(); this.host.sfx('move', 0.3); }
  }

  /** Keyboard and pad: true when the key was used. */
  key(code: string): boolean {
    if (this.closed) return false;
    switch (code) {
      case 'ArrowLeft': case 'KeyA': this.moveFocus(-1, 0); return true;
      case 'ArrowRight': case 'KeyD': this.moveFocus(1, 0); return true;
      case 'ArrowUp': case 'KeyW': this.moveFocus(0, -1); return true;
      case 'ArrowDown': case 'KeyS': this.moveFocus(0, 1); return true;
      case 'Enter': case 'Space': case 'NumpadEnter': case 'KeyF': case 'KeyJ': this.focus[this.fi]?.btn.emit('pointerup', { wasTouch: false }); return true;
    }
    return false;
  }

  update(_dt: number): void { /* screens that move */ }

  protected say(text: string, x: number, y: number): void {
    this.toastImg?.destroy();
    const img = this.toastImg = labelAt(this.scene, x, y, text, S_TOAST);
    this.root.add(img);
    fitWidth(img, this.scene.scale.width - 60);
    const k = img.scale;
    img.setScale(k * 0.6);
    this.scene.tweens.add({ targets: img, scale: k, duration: 180, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: img, alpha: 0, delay: 1500, duration: 300, onComplete: () => { if (this.toastImg === img) this.toastImg = null; img.destroy(); } });
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.release();
    const off = (o: Phaser.GameObjects.GameObject): void => { if (o.input) o.disableInteractive(); if (o instanceof Phaser.GameObjects.Container) o.list.forEach(off); };
    off(this.root);
    const inside = (o: unknown): boolean => { for (let p = o as Phaser.GameObjects.GameObject | null; p; p = (p as Phaser.GameObjects.GameObject).parentContainer) if (p === this.root) return true; return false; };
    this.scene.tweens.getTweens().forEach((tw) => { if (tw.targets.some(inside)) tw.stop(); });
    this.scene.tweens.add({ targets: this.root, alpha: 0, duration: 130, onComplete: () => this.root.destroy() });
  }

  protected button(x: number, y: number, w: number, h: number, color: number, label: string, onTap: () => void, o: { small?: boolean; sfx?: string | null; tapWhenOff?: boolean } = {}): KitButton {
    const b = new KitButton(this.scene, x, y, { w, h, color, label, style: o.small ? S_BTN_S : S_BTN, sfx: o.sfx === undefined ? 'ui-click' : o.sfx, tapWhenOff: o.tapWhenOff }, onTap);
    this.add(b);
    this.focus.push({ btn: b, x, y });
    return b;
  }
}

// ------------------------------------------------------------------ the saved journey

/** The score a saved journey stands at. */
export const savedScore = (s: Save): number => s.flies.length * SCORE.firefly + s.acorns.length * SCORE.acorn + s.stones.length * SCORE.stone + s.friends.length * SCORE.friend + s.chests.length * SCORE.chest + s.regions.length * SCORE.region + s.tasks.filter((v) => v === 3).length * SCORE.task;

export class ResumeCard extends Panel {
  private done = false;
  constructor(scene: Phaser.Scene, host: ScreenHost, save: Save, private pick: (keep: boolean) => void) {
    super(scene, host, { dim: 0.5 });
    const x = scene.scale.width / 2, y = scene.scale.height / 2, top = y - RESUME.h / 2;
    this.add(themeCard(scene, x, y, RESUME.w, RESUME.h));
    this.add(fitWidth(labelAt(scene, x, top + 58, t('runSaved'), S_CTITLE), RESUME.w - 90));
    this.add(fitWidth(new FmtLine(scene, x, top + 108, S_CINK, 0.5, GLYPHS).set('runSavedNote', { d: Math.floor(save.time / DAY_SECONDS) + 1, n: save.stones.length, score: savedScore(save) }) as unknown as Phaser.GameObjects.Image, RESUME.w - 80));
    this.button(x, top + 184, 420, 68, AMBER, t('continueRun'), () => this.choose(true), { sfx: 'start' });
    this.button(x, top + 272, 420, 68, TEAL, t('newRun'), () => this.choose(false));
    this.fi = 0;
    this.showFocus();
  }
  override key(code: string): boolean { if (!this.closed && code === 'KeyN') { this.choose(false); return true; } return super.key(code); }
  choose(keep: boolean): void { if (this.done) return; this.done = true; this.close(); this.pick(keep); }
}

// ------------------------------------------------------------------ the story

export class StoryCard extends Panel {
  private done = false;
  constructor(scene: Phaser.Scene, host: ScreenHost, flies: number, days: number, private go: () => void) {
    super(scene, host, { dim: 0.32 });
    const { w, h, x, y } = L().story, top = y - h / 2, land = isLandscape();
    this.add(themeCard(scene, x, y, w, h));
    this.add(fitWidth(labelAt(scene, x, top + 62, t('storyTitle'), S_CTITLE), w - 120));
    const lead = this.add(txt(scene, x, top + (land ? 128 : 156), t('story1', { n: flies, d: days }), { size: 24, color: '#5a4028', wrap: w - 130 }).setOrigin(0.5).setAlign('center'));
    lead.setStroke('#000000', 0).setShadow(0, 0, '#000000', 0);
    const y0 = top + (land ? 216 : 280), gap = land ? 80 : 128;
    STORY.forEach((k, n) => {
      const yy = y0 + n * gap, ix = x - w / 2 + 96, im = this.icon(ix, yy, STORY_ICON[n], land ? 66 : 84), s0 = im.scale;
      const lines = wrapLines(t(k), S_CSTEP, stepW()).length;
      this.add(new Para(scene, ix + 62, yy - lines * 16, t(k), S_CSTEP, stepW(), 0, 32));
      im.setScale(0);
      scene.tweens.add({ targets: im, scale: s0, delay: 220 + n * 170, duration: 280, ease: 'Back.easeOut', onStart: () => { if (!this.closed) host.sfx('move', 0.35); } });
    });
    this.add(fitWidth(labelAt(scene, x, top + h - (land ? 128 : 192), t('storyFree'), S_CEND), w - 120));
    this.button(x, top + h - (land ? 62 : 104), 300, 72, AMBER, t('startBtn'), () => this.leave(), { sfx: 'start' });
    this.fi = 0;
    this.showFocus();
  }
  override key(code: string): boolean { if (!this.closed && code === 'Escape') { this.leave(); return true; } return super.key(code); }
  leave(): void { if (this.done) return; this.done = true; this.close(); this.go(); }
}

// ------------------------------------------------------------------ a talk

export class TalkCard extends Panel {
  private words: string[]; private shown = 0; private wait = 0; private text: Phaser.GameObjects.Text; private full: string; private done = false;
  constructor(scene: Phaser.Scene, host: ScreenHost, who: string, line: string, private after: () => void) {
    super(scene, host);
    const { w, h, x, y } = L().talk, top = y - h / 2, land = isLandscape();
    this.add(themeCard(scene, x, y, w, h));
    const name = labelAt(scene, x - w / 2 + 52, top + 6, t('n_' + who), S_CNAME, 0);
    const plate = this.add(scene.add.graphics());
    plate.fillStyle(0x0d2138, 1).fillRoundedRect(x - w / 2 + 28, top - 18, name.width + 28, 48, { tl: 20, tr: 6, br: 20, bl: 6 }).fillStyle(0x2a86a8, 1).fillRoundedRect(x - w / 2 + 31, top - 15, name.width + 22, 42, { tl: 17, tr: 4, br: 17, bl: 4 });
    this.add(name);
    this.full = t(line);
    this.text = this.add(txt(scene, x - w / 2 + 46, top + 46, this.full, { size: land ? 25 : 27, color: '#3c2a18', wrap: w - 92 }).setOrigin(0).setAlign('left').setLineSpacing(land ? 4 : 6));
    this.text.setStroke('#000000', 0).setShadow(0, 0, '#000000', 0);
    // keep the line breaks of the whole line while its words appear
    this.words = this.text.getWrappedText(this.full).join('\n').split(/(?<=[ \n])/);
    this.text.setWordWrapWidth(null).setText('');
    this.button(x + w / 2 - 96, y + h / 2 - 34, 130, 54, LEAF, t('next'), () => this.tap(), { small: true, sfx: null });
    this.dim.on('pointerup', () => this.tap());
    this.fi = 0;
    this.showFocus();
  }
  override update(dt: number): void {
    if (this.closed || this.shown >= this.words.length) return;
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = 0.055;
    this.shown++;
    this.text.setText(this.words.slice(0, this.shown).join(''));
    if (this.shown % 2) this.host.sfx('voice', 0.16);
  }
  tap(): void {
    if (this.done) return;
    if (this.shown < this.words.length) { this.shown = this.words.length; this.text.setText(this.words.join('')); return; }
    this.done = true; this.host.sfx('ui-click', 0.4); this.close(); this.after();
  }
  override key(code: string): boolean { if (this.closed) return false; if (['Enter', 'Space', 'NumpadEnter', 'KeyF', 'KeyJ', 'Escape', 'KeyX', 'KeyZ'].includes(code)) { this.tap(); return true; } return true; }
}

// ------------------------------------------------------------------ the map

export interface MapActions { travel(n: number): void; close(): void; canTravel(): boolean }

export class MapScreen extends Panel {
  private pins: (KitButton | null)[] = []; private sel = -1; private goBtn: KitButton; private me: Phaser.GameObjects.Image; private done = false; private tt = 0; private say0: [number, number];

  constructor(scene: Phaser.Scene, host: ScreenHost, private sim: Sim, private act: MapActions) {
    super(scene, host, { board: L().map, dim: 0.4 });
    const { map: B, pic } = L(), land = isLandscape(), is: Isle = sim.isle, k = pic.size / MAP_PX, px = (x: number): number => pic.x - pic.size / 2 + mapX(x) * k, py = (z: number): number => pic.y - pic.size / 2 + mapX(z) * k;
    this.say0 = [pic.x, pic.y + pic.size / 2 - 34];
    const edge = this.add(scene.add.graphics());
    edge.fillStyle(0x0d2138, 1).fillRoundedRect(pic.x - pic.size / 2 - 7, pic.y - pic.size / 2 - 7, pic.size + 14, pic.size + 14, 14).fillStyle(0xe8cd97, 1).fillRoundedRect(pic.x - pic.size / 2 - 4, pic.y - pic.size / 2 - 4, pic.size + 8, pic.size + 8, 11);
    this.add(scene.add.image(pic.x, pic.y, 'fi-map').setDisplaySize(pic.size, pic.size));
    // the places
    const names: [number, number][] = [];
    is.camps.forEach((c, r) => { names[r] = r === 6 ? [px(is.tree.x), py(is.tree.z) - 64] : [px(c.x), py(c.z)]; });
    for (const f of is.flies) if (!sim.flies.has(f.id) && sim.regions.has(f.region)) this.icon(px(f.x), py(f.z), 'fi-dot', 15).setAlpha(0.9);
    is.camps.forEach((c) => this.icon(px(c.x), py(c.z), 'fi-tent', 28));
    this.icon(px(is.tree.x), py(is.tree.z), 'fi-tree', 50);
    is.npcs.forEach((p) => { const s = p.task ? sim.tasks[p.task] : 3; if (s === 0 || s === 2) this.icon(px(p.x) + 14, py(p.z) - 22, s ? 'fi-give' : 'fi-ask', 30); });
    names.forEach(([x, y], r) => this.add(fitWidth(labelAt(scene, Phaser.Math.Clamp(x, pic.x - pic.size / 2 + 84, pic.x + pic.size / 2 - 84), y + 26, t('r' + r), S_REGION), 190)));
    is.stones.forEach((s, n) => {
      const lit = sim.stones.has(n), x = px(s.x), y = py(s.z);
      if (!lit) { const im = this.icon(x, y, 'fi-stone', 40); im.setInteractive(new Phaser.Geom.Circle(32, 32, 60), Phaser.Geom.Circle.Contains).on('pointerup', () => { host.sfx('deny', 0.4); this.say(t('m_travelLocked'), ...this.say0); }); this.pins.push(null); return; }
      const b = new KitButton(scene, x, y, { w: 58, h: 58, kind: 'round', color: TEAL, label: '', style: S_BTN_S, sfx: null }, () => { if (this.sel === n) this.go(); else this.pick(n); });
      b.addContent(scene.add.image(0, -3, 'fi-stone-lit').setDisplaySize(40, 40)).setHit(84, 84);
      this.add(b); this.pins.push(b); this.focus.push({ btn: b, x, y });
    });
    this.me = this.icon(px(sim.x), py(sim.z), 'fi-me', 30).setRotation(Math.PI - sim.yaw);
    // the column (or the foot): tasks, what was found, the buttons
    const cx0 = land ? 672 : B.x - B.w / 2 + 44, colW = land ? 420 : B.w - 88;
    const title = labelAt(scene, land ? cx0 + colW / 2 : B.x, land ? B.y - B.h / 2 + 58 : B.y - B.h / 2 + 52, t('mapTitle'), S_TITLE);
    this.add(fitWidth(title, colW));
    const ty = land ? 128 : pic.y + pic.size / 2 + 34;
    this.add(labelAt(scene, cx0, ty, t('tasksTitle'), S_HEAD, 0));
    TASKS.forEach((id: TaskId, n) => {
      const s = sim.tasks[id], col = land ? 0 : n % 2, row = land ? n : Math.floor(n / 2), x = cx0 + col * (colW / 2), y = ty + 40 + row * 38, npc = is.npcs.find((p) => p.task === id)!;
      this.icon(x + 14, y, s === 0 ? 'fi-ask' : s === 1 ? 'fi-leaf' : s === 2 ? 'fi-give' : 'fi-check', 28);
      this.add(fitWidth(labelAt(scene, x + 38, y, s ? t('tk_' + id) : t('r' + npc.region), s === 0 || s === 3 ? S_ROW_DIM : S_ROW, 0), (land ? colW : colW / 2) - 48));
    });
    const fy = land ? ty + 290 : ty + 170;
    this.add(labelAt(scene, cx0, fy, t('foundTitle'), S_HEAD, 0));
    const found: [string, number, number][] = [['fi-fly', sim.flies.size, is.flies.length], ['fi-acorn', sim.acorns.size, is.acorns.length], ['fi-chest', sim.chests.size, is.chests.length], ['fi-paw', sim.friends.size, is.friends.length]];
    found.forEach(([key, a, b], n) => { const x = cx0 + (land ? (n % 2) * 200 : n * (colW / 4)), y = fy + 44 + (land ? Math.floor(n / 2) * 46 : 0); this.icon(x + 18, y, key, 38); this.add(new GlyphText(scene, x + 44, y, `${a}/${b}`, S_COUNT, 0, GLYPHS)); });
    const any = sim.stones.size > 0, by = land ? B.y + B.h / 2 - 62 : B.y + B.h / 2 - 58, mid = land ? cx0 + colW / 2 : B.x;
    this.add(fitWidth(labelAt(scene, mid, by - 54, t(any ? 'mapHint' : 'mapNone'), S_ROW_DIM), colW));
    this.goBtn = this.button(mid - 112, by, 210, 62, AMBER, t('mapGo'), () => this.go(), { sfx: null, tapWhenOff: true });
    this.goBtn.setEnabled(false);
    this.button(mid + 112, by, 210, 62, TEAL, t('mapClose'), () => this.leave());
    this.fi = this.focus.length - 1;
    this.showFocus();
  }

  private pick(n: number): void { this.sel = n; this.pins.forEach((p, q) => p?.setLook(q === n ? AMBER : TEAL, q === n)); this.goBtn.setEnabled(true); this.host.sfx('move', 0.45); }
  private go(): void {
    if (this.done) return;
    if (this.sel < 0) { this.host.sfx('deny', 0.4); this.say(t(this.sim.stones.size ? 'mapHint' : 'mapNone'), ...this.say0); return; }
    if (!this.act.canTravel()) { this.host.sfx('deny', 0.4); this.say(t('m_noTravel'), ...this.say0); return; }
    this.done = true; this.close(); this.act.travel(this.sel);
  }
  leave(): void { if (this.done) return; this.done = true; this.close(); this.act.close(); }
  override update(dt: number): void { this.tt += dt; if (!this.closed) this.me.setAlpha(0.65 + 0.35 * Math.sin(this.tt * 6)); }
  override key(code: string): boolean { if (this.closed) return false; if (code === 'Escape' || code === 'KeyM' || code === 'KeyX') { this.leave(); return true; } return super.key(code); }
}
