// Istanbul Drive: the inner screens in the menu theme (theme.ts): walnut boards with stitched leather, enamel buttons,
// everything painted under the boot screen (prebakeScreens).
//   - The garage (after PLAY): the live car stands at the kerb beside the board; its numbers, its colours, buying it;
//     start the day or drive freely. One place per choice.
//   - Free drive: the hour and the weather, seen at once on the street behind.
//   - The map: the whole area to pan and zoom, names of streets and places, jobs, workshops, cameras; pick a place for
//     directions. The map data is OpenStreetMap's and the screen says so.
//   - The day's end: jobs, stars, income, fines, the goal, the rank.
// Touch: tap, drag, pinch. Keyboard and pad: the arrows move the focus, Enter presses, Escape goes back.
import Phaser from 'phaser';
import { t, bake, labelTexture, skinTexture, SKIN_PAD, bakeButton, bakeFmt, bakePara, glyphAtlas, themeCard, labelAt, fitWidth, GlyphText, FmtLine, Para, KitButton, pushModal, type LabelStyle } from '@core';
import { NORTH, pin, type Atlas, type View } from './atlas';
import { CARS, CAR_IDS, type CarId } from './cars';
import { RANKS, type Day } from './day';
import type { Guide } from './guide';
import { GLOVES, HERO_IDS } from './hero';
import type { HeroId } from './heroes';
import { ABC, Line, PIN_OF, S_CAP, S_NAME, S_NUM, S_SMALL, S_TEXT, cash, far, iconKey, named, pinKey } from './hud';
import { HOURS, PAINTS, type Meta } from './meta';
import { AVENUE, COAST } from './map';
import { GREEN, INK, KIND_COLOR, PAPER, PETROL, RED, SLATE, box, chromeFill, css, icon, plaque, shade, type Icon } from './paint';
import { spotAt, type Places, type Spot } from './places';

export const OVERLAY_DEPTH = 9400;
const flat = (size: number, color: string, body = false): LabelStyle => ({ size, color, stroke: null, shadow: false, body });
const S_TITLE: LabelStyle = { size: 42, fill: ['#ffffff', '#ffe6b6', '#e9a94a'], stroke: INK, strokeWidth: 7 }, S_HEAD = flat(20, '#f3c27a'), S_NOTE = flat(19, '#e9d9bb', true), S_BTN: LabelStyle = { size: 31 }, S_BTN2: LabelStyle = { size: 24 }, S_ROW = flat(22, PAPER, true), S_VAL = flat(26, PAPER), S_GOLD = flat(28, '#ffcf6b'), S_NET = flat(38, '#ffcf6b'), S_RANK: LabelStyle = { size: 30, fill: ['#fff7d8', '#ffd66b', '#f09a2c'], stroke: INK, strokeWidth: 7 };
const NUM = '0123456789 .,:+-−/₺%', PAD = 12;
interface Box { x: number; y: number; w: number; h: number }
const HUB: Box = { x: 334, y: 360, w: 612, h: 660 }, END: Box = { x: 640, y: 356, w: 640, h: 600 }, TAB = { w: 112, h: 92 }, FACE = { w: 76, h: 80 }, START = { w: 306, h: 80 }, SECOND = { w: 214, h: 66 }, DOT = 54, GLOVE = 64, CHIP = { w: 170, h: 84 }, BACK = 62;
/** How far the live picture moves to stand beside the garage's board (share of the screen). */
export const GARAGE_SHIFT = { x: 0.235, y: 0.02 };
export const screenCards = (): { w: number; h: number }[] => [{ w: END.w, h: END.h }];
/** What the bars in the garage show, 0 … 1: top speed, pull, grip, comfort, off the road (check-drive.ts measures them). */
const BARS: Record<CarId, [number, number, number, number, number]> = { leylak: [0.34, 0.16, 0.42, 0.72, 0.4], poyraz: [0.96, 0.84, 1, 0.55, 0.16], mehtap: [0.96, 0.97, 0.8, 1, 0.22], lodos: [0.84, 0.8, 0.74, 0.8, 0.68], kackar: [0.48, 0.52, 0.5, 0.6, 1] };
const STATS = ['st_speed', 'st_pull', 'st_grip', 'st_soft', 'st_land'] as const, SKY: Icon[] = ['dawn', 'sun', 'dusk', 'moon'];
const barKey = (s: Phaser.Scene, fill: boolean): string => bake(s, 'ist-stat-' + fill, 340, 16, (c) => { if (!fill) { c.fillStyle = 'rgba(8,4,2,.75)'; c.fill(box(0, 0, 340, 16, 8)); c.lineWidth = 1.5; c.strokeStyle = 'rgba(220,226,230,.5)'; c.stroke(box(0.75, 0.75, 338.5, 14.5, 7)); return; } const g = c.createLinearGradient(0, 0, 340, 0); g.addColorStop(0, '#b8651b'); g.addColorStop(1, '#ffcf6b'); c.fillStyle = g; c.fill(box(2, 2, 336, 12, 6)); c.fillStyle = 'rgba(255,255,255,.35)'; c.fill(box(4, 3, 332, 4, 2)); });
const dotKey = (s: Phaser.Scene, col: number, flake: number): string => bake(s, `ist-dot-${col}`, 40, 40, (c) => { const g = c.createRadialGradient(15, 12, 2, 20, 20, 19); g.addColorStop(0, css(shade(col, flake ? 0.75 : 0.5))); g.addColorStop(0.4, css(shade(col, 0.08))); g.addColorStop(1, css(shade(col, -0.45))); c.fillStyle = g; c.beginPath(); c.arc(20, 20, 16, 0, 7); c.fill(); });
const chipKey = (s: Phaser.Scene, w: number, h: number): string => bake(s, `ist-pl-${w}x${h}`, w + PAD * 2, h + PAD * 2, (c) => plaque(c, PAD, PAD, w, h, 14));
const ruleKey = (s: Phaser.Scene, w: number): string => bake(s, 'ist-rule-' + w, w, 4, (c) => { c.fillStyle = chromeFill(c, 0, 4); c.globalAlpha = 0.6; c.fillRect(0, 0, w, 3); });
/** A hand held up, bare or gloved. */
const gloveKey = (s: Phaser.Scene, k: number): string => bake(s, `ist-glove-${k}`, 44, 48, (c) => {
  const g = GLOVES[k], col = k ? g.dye : 0xdcab88, path = (w: number, style: string): void => { c.strokeStyle = style; c.fillStyle = style; c.lineCap = 'round'; c.lineJoin = 'round'; for (const [x0, y0, x1, y1, t] of [[14, 25, 11.5, 10, 6.2], [19.6, 23, 19, 5.5, 6.4], [25.4, 23, 26.6, 6.5, 6.2], [30.6, 26, 33.4, 11.5, 5.4], [14, 34, 5, 24.5, 6.4]]) { c.lineWidth = t + w; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); } c.lineWidth = w + 3; c.beginPath(); c.moveTo(12.6, 25); c.lineTo(32, 26); c.lineTo(31.5, 36); c.lineTo(29, 44); c.lineTo(16, 44); c.lineTo(13, 36); c.closePath(); c.stroke(); c.fill(); };
  path(3.2, 'rgba(10,8,6,.75)'); const f = c.createLinearGradient(6, 4, 38, 46); f.addColorStop(0, css(shade(col, k ? 0.34 : 0.25))); f.addColorStop(0.55, css(col)); f.addColorStop(1, css(shade(col, -0.3))); path(0, f as unknown as string); if (!k) return;
  const thread = css(g.thread); c.strokeStyle = thread; c.lineWidth = 1.1; c.setLineDash([2, 1.5]); c.beginPath(); c.ellipse(22.4, 32.5, 4.6, 5.6, 0, 0, 7); c.stroke(); c.beginPath(); c.moveTo(14.5, 40.6); c.lineTo(30.5, 40.6); c.stroke(); c.setLineDash([]); c.fillStyle = 'rgba(0,0,0,.55)'; c.beginPath(); c.ellipse(22.4, 32.5, 3.2, 4.2, 0, 0, 7); c.fill(); for (const [x, y] of [[13.6, 22], [19.6, 19.6], [25.6, 20], [31, 23]]) { c.beginPath(); c.arc(x, y, 1.35, 0, 7); c.fill(); } c.fillStyle = '#efe2c4'; c.beginPath(); c.arc(24.5, 43.4, 1.7, 0, 7); c.fill();
});
export const shotKey = (id: CarId): string => 'ist-shot-' + id, faceKey = (id: HeroId): string => 'ist-face-' + id;

// ------------------------------------------------------------------ painted ahead

export function prebakeScreens(s: Phaser.Scene): void {
  skinTexture(s, 'board', HUB.w, HUB.h); for (const c of screenCards()) themeCard(s, 0, 0, c.w, c.h).destroy();
  bakeButton(s, 'plate', TAB.w, TAB.h, SLATE, false, true); bakeButton(s, 'plate', FACE.w, FACE.h, SLATE, false, true); bakeButton(s, 'button', START.w, START.h, RED, true, true); for (const c of [PETROL, GREEN, SLATE, RED]) bakeButton(s, 'button', SECOND.w, SECOND.h, c, true, true); bakeButton(s, 'round', DOT, DOT, SLATE, false, true); bakeButton(s, 'round', GLOVE, GLOVE, SLATE, false, true); bakeButton(s, 'round', BACK, BACK, SLATE, false, true); for (const c of [SLATE, RED]) bakeButton(s, 'plate', CHIP.w, CHIP.h, c, false, true);
  const put = (st: LabelStyle, ...k: string[]): void => { for (const q of k) labelTexture(s, t(q), st); }; for (const id of CAR_IDS) { labelTexture(s, CARS[id].name, S_TITLE); bakePara(s, t('c_' + id), S_NOTE, 520); } put(S_TITLE, 'fTitle', 'mTitle'); put(S_BTN, 'gStart', 'fGo'); put(S_BTN2, 'gFree', 'gBuy', 'mGo', 'mStop', 'eOk', 'mMe'); put(S_HEAD, 'paint', 'fWhen', 'fSky'); put(S_ROW, ...STATS, 'gOwned', 'h0', 'h1', 'h2', 'h3', 'dry', 'wet', 'eJobs', 'eStars', 'eIn', 'eOut', 'eNet', 'eGoal', 'eWallet'); put(S_NAME, 'gWho', 'gGloves', 'rank0', 'rank1', 'rank2', 'rank3');
  for (const k of ['gHow', 'fHow']) bakePara(s, t(k), S_SMALL, 520); bakeFmt(s, 'yr', ['n'], S_CAP, ABC); bakeFmt(s, 'gGoal', ['n'], S_ROW, NUM); bakeFmt(s, 'gNeed', ['n'], S_NOTE); bakeFmt(s, 'eDay', ['n'], S_TITLE, NUM); bakeFmt(s, 'eRank', ['name'], S_RANK, ABC); for (const st of [S_VAL, S_GOLD, S_NET, S_NUM]) glyphAtlas(s, st, NUM);
  barKey(s, true); barKey(s, false); for (const id of CAR_IDS) for (const p of PAINTS[id]) dotKey(s, p.color, p.flake); GLOVES.forEach((_, k) => gloveKey(s, k)); chipKey(s, 214, 54); chipKey(s, 250, 54); chipKey(s, 128, 54); chipKey(s, 620, 92); chipKey(s, 200, 54); chipKey(s, 420, 34); ruleKey(s, 524); iconKey(s, 'lock', 24, '#ffcf6b'); iconKey(s, 'coin', 34, '#ffcf6b'); iconKey(s, 'star', 34, '#ffcf6b'); iconKey(s, 'left', 40); for (const k of [...SKY, 'rain', 'cloud'] as Icon[]) iconKey(s, k, 40, '#ffd97a'); iconKey(s, 'arrow', 34);
}

// ------------------------------------------------------------------ the panel frame

export interface ScreenHost { sfx(key: string, volume?: number): void; touch: boolean }
interface Place { btn: KitButton; x: number; y: number }

export class Panel {
  readonly root: Phaser.GameObjects.Container; protected body: Phaser.GameObjects.Container; protected spots: Place[] = []; protected fi = -1; closed = false; private release: () => void; /** Escape and the back button. */ protected back: (() => void) | null = null;
  constructor(protected s: Phaser.Scene, protected host: ScreenHost, dim: number) {
    this.root = s.add.container(0, 0).setScrollFactor(0).setDepth(OVERLAY_DEPTH); const sh = s.add.rectangle(0, 0, s.scale.width, s.scale.height, 0x0a0503, dim).setOrigin(0).setInteractive(); sh.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev?.stopPropagation?.()); this.body = s.add.container(0, 0); this.root.add([sh, this.body]).setAlpha(0); s.tweens.add({ targets: this.root, alpha: 1, duration: 150 }); this.release = pushModal(s);
  }
  protected put<T extends Phaser.GameObjects.GameObject>(o: T, to = this.body): T { to.add(o); return o; }
  protected label(x: number, y: number, text: string, st: LabelStyle, ax = 0.5, room = 0, to = this.body): Phaser.GameObjects.Image { const l = labelAt(this.s, x, y, text, st, ax); if (room) fitWidth(l, room); to.add(l); return l; }
  protected num(x: number, y: number, text: string, st: LabelStyle, ax: 0 | 0.5 | 1 = 0.5, to = this.body, chars = NUM): GlyphText { const g = new GlyphText(this.s, x, y, text, st, ax, chars); to.add(g); return g; }
  protected pic(x: number, y: number, key: string, to = this.body): Phaser.GameObjects.Image { const i = this.s.add.image(x, y, key); to.add(i); return i; }
  protected board(b: Box): void { this.pic(b.x, b.y + SKIN_PAD / 2, skinTexture(this.s, 'board', b.w, b.h)); }
  protected btn(x: number, y: number, o: { w: number; h: number; color?: number; label?: string; kind?: 'button' | 'plate' | 'round'; style?: LabelStyle; sfx?: string | null; on?: boolean; tapWhenOff?: boolean }, tap: () => void, to = this.body): KitButton { const b = new KitButton(this.s, x, y, { kind: 'button', color: RED, label: '', style: S_BTN2, sfx: 'ui-click', ...o }, () => { this.fi = this.spots.findIndex((q) => q.btn === b); this.showFocus(); tap(); }); to.add(b); this.spots.push({ btn: b, x, y }); return b; }
  protected backButton(x: number, y: number, tap: () => void): void { this.back = tap; const b = this.btn(x, y, { w: BACK, h: BACK, kind: 'round', color: SLATE }, tap); b.addContent(this.s.add.image(0, -1, iconKey(this.s, 'arrow', 34)).setAngle(-90)); b.setHit(90, 88); }
  protected focusOn(b: KitButton): void { this.fi = this.spots.findIndex((q) => q.btn === b); this.showFocus(); }
  protected showFocus(): void { if (!this.host.touch) this.spots.forEach((f, i) => f.btn.emit(i === this.fi ? 'pointerover' : 'pointerout')); }
  protected shake(o: Phaser.GameObjects.Components.Transform & Phaser.GameObjects.GameObject): void { this.s.tweens.killTweensOf(o); const x = this.spots.find((q) => (q.btn as unknown) === o)?.x ?? o.x; o.x = x; this.s.tweens.add({ targets: o, x: { from: x - 7, to: x }, duration: 260, ease: 'Elastic.easeOut' }); this.host.sfx('no', 0.5); }
  /** Keyboard and pad. True when the key was used. */
  key(code: string): boolean {
    if (this.closed) return false; const d = ({ ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] } as Record<string, [number, number]>)[code]; if (d) { this.move(d[0], d[1]); return true; }
    if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') { this.spots[this.fi]?.btn.emit('pointerup', { wasTouch: false }); return true; } if (code === 'Escape' && this.back) { this.host.sfx('ui-click', 0.5); this.back(); return true; } return false;
  }
  protected move(dx: number, dy: number): void { const f = this.spots[this.fi]; if (!f) { this.fi = 0; this.showFocus(); return; } let best = -1, q = Infinity; this.spots.forEach((o, i) => { if (i === this.fi || !o.btn.visible) return; const ax = (o.x - f.x) * dx + (o.y - f.y) * dy, side = Math.abs((o.x - f.x) * dy) + Math.abs((o.y - f.y) * dx); if (ax < 12) return; const v = ax + side * 2.1; if (v < q) { q = v; best = i; } }); if (best >= 0) { this.fi = best; this.showFocus(); this.host.sfx('move', 0.3); } }
  update(_dt: number): void { /* most screens stand still */ }
  close(): void {
    if (this.closed) return; this.closed = true; this.release(); const off = (o: Phaser.GameObjects.GameObject): void => { if (o.input) o.disableInteractive(); if (o instanceof Phaser.GameObjects.Container) o.list.forEach(off); }; off(this.root); this.s.tweens.getTweens().forEach((w) => { if ((w.targets ?? []).some((o) => this.holds(o as Phaser.GameObjects.GameObject))) w.stop(); }); this.s.tweens.add({ targets: this.root, alpha: 0, duration: 130, onComplete: () => this.root.destroy() });
  }
  private holds(o: Phaser.GameObjects.GameObject | null): boolean { for (let p = o; p; p = p.parentContainer) if (p === this.root) return true; return false; }
}

// ------------------------------------------------------------------ the garage

export interface HubActions { who(id: HeroId): void; /** Which gloves (hero.ts). */ gloves(k: number): void; car(id: CarId): void; paint(i: number): void; buy(id: CarId): boolean; day(): void; free(): void }
export class Garage extends Panel {
  private at: CarId; private tabs = new Map<CarId, { b: KitButton; tag: Phaser.GameObjects.Container }>(); private page: Phaser.GameObjects.Container; private purse: GlyphText; private start!: KitButton; private buy: KitButton | null = null; private bars: Phaser.GameObjects.Image[] = []; private fixed: number;
  constructor(s: Phaser.Scene, host: ScreenHost, private m: Meta, private act: HubActions) {
    super(s, host, 0); this.at = m.car; this.board(HUB); const x0 = 72; this.page = this.put(s.add.container(0, 0)); this.pic(x0 + 262, 430, ruleKey(s, 524));
    STATS.forEach((k, i) => { const y = 208 + i * 33; this.label(x0, y, t(k), S_ROW, 0, 164); this.pic(x0 + 354, y, barKey(s, false)); this.bars.push(this.pic(x0 + 184, y, barKey(s, true)).setOrigin(0, 0.5)); });
    this.start = this.btn(x0 + 153, 540, { ...START, label: t('gStart'), style: S_BTN, tapWhenOff: true }, () => { if (!this.m.owned.includes(this.at)) { if (this.buy) this.shake(this.buy); return; } this.act.day(); }); this.btn(x0 + 417, 540, { ...SECOND, color: PETROL, label: t('gFree'), tapWhenOff: true }, () => { if (!this.m.owned.includes(this.at)) { if (this.buy) this.shake(this.buy); return; } this.act.free(); }); this.put(new Para(s, x0 + 262, 622, t('gHow'), S_SMALL, 520, 0.5));
    // the purse and the rank over the street, the five cars under it
    this.pic(790, 52, chipKey(s, 214, 54)); this.pic(712, 52, iconKey(s, 'coin', 34, '#ffcf6b')); this.purse = this.num(738, 52, cash(m.wallet), S_NUM, 0); this.pic(1040, 52, chipKey(s, 250, 54)); this.pic(942, 52, iconKey(s, 'star', 34, '#ffcf6b')); this.label(968, 52, t('rank' + m.rank), S_NAME, 0, 170);
    CAR_IDS.forEach((id, i) => { const x = 722 + i * 119, b = this.btn(x, 640, { ...TAB, kind: 'plate', color: SLATE }, () => this.pick(id)), c = s.add.image(0, -8, shotKey(id)); c.setScale(94 / c.width); const tag = s.add.container(0, 28); b.addContent(c); b.addContent(tag); this.tabs.set(id, { b, tag }); });
    // who drives
    this.pic(1034, 126, chipKey(s, 128, 54)); this.label(1034, 126, t('gWho'), S_NAME, 0.5, 108); const faces = HERO_IDS.map((id, i) => { const b = this.btn(1146 + i * 86, 126, { ...FACE, kind: 'plate', color: SLATE }, () => { if (m.who === id) return; this.act.who(id); faces.forEach((q, j) => q.setLook(SLATE, HERO_IDS[j] === id)); }), c = s.add.image(0, FACE.h / 2 - 5, faceKey(id)).setOrigin(0.5, 1); c.setScale((FACE.h - 8) / c.height); b.addContent(c); b.setLook(SLATE, m.who === id); return b; });
    // what they wear on their hands
    this.pic(916, 552, chipKey(s, 128, 54)); this.label(916, 552, t('gGloves'), S_NAME, 0.5, 108); const gloves = GLOVES.map((_, k) => { const b = this.btn(1018 + k * 72, 552, { w: GLOVE, h: GLOVE, kind: 'round', color: SLATE, on: m.gloves === k }, () => { if (m.gloves === k) return; this.act.gloves(k); gloves.forEach((q, j) => q.setLook(SLATE, j === k)); }); b.setHit(72, 80); b.addContent(s.add.image(0, 0, gloveKey(s, k))); return b; });
    this.fixed = this.spots.length; this.show(); this.focusOn(this.start);
  }
  /** Up from the cars leads to what is done with the one in view: buy it, or start the day. */
  protected override move(dx: number, dy: number): void { const f = this.spots[this.fi]; if (dy < 0 && f && [...this.tabs.values()].some((q) => q.b === f.btn)) { this.focusOn(this.buy ?? this.start); this.host.sfx('move', 0.3); return; } super.move(dx, dy); }
  private pick(id: CarId): void { if (id === this.at) return; this.at = id; this.act.car(id); this.show(); this.focusOn(this.tabs.get(id)!.b); }
  /** The page of the car in view. */
  private show(): void {
    const s = this.s, id = this.at, c = CARS[id], m = this.m, own = m.owned.includes(id), p = this.page, x0 = 72; this.spots.length = this.fixed; p.removeAll(true); this.buy = null; this.label(x0, 74, c.name, S_TITLE, 0, 380, p); const y = new FmtLine(s, x0 + 524, 78, S_CAP, 1, ABC).set('yr', { n: c.year }); p.add(y); this.put(new Para(s, x0, 124, t('c_' + id), S_NOTE, 520, 0), p);
    this.bars.forEach((b, i) => { s.tweens.killTweensOf(b); s.tweens.add({ targets: b, scaleX: BARS[id][i], duration: 380, ease: 'Cubic.easeOut' }); });
    this.label(x0, 391, t('paint'), S_HEAD, 0, 130, p); PAINTS[id].forEach((q, i) => { const b = this.btn(x0 + 212 + i * 72, 391, { w: DOT, h: DOT, kind: 'round', color: SLATE, on: m.paint[id] === i }, () => { m.paint[id] = i; this.act.paint(i); this.show(); const at = this.spots[this.fixed + i]; if (at) this.focusOn(at.btn); }, p); b.setHit(70, 70); b.addContent(s.add.image(0, 0, dotKey(s, q.color, q.flake))); });
    if (own) p.add(new FmtLine(s, x0 + 262, 468, S_ROW, 0.5, NUM).set('gGoal', { n: cash(RANKS[m.rank].goal).slice(1) }));
    else { this.pic(x0 + 18, 470, iconKey(s, 'coin', 34, '#ffcf6b'), p); const enough = m.wallet >= c.price; this.num(x0 + 42, enough ? 470 : 457, cash(c.price), S_GOLD, 0, p); if (!enough) p.add(new FmtLine(s, x0 + 42, 484, S_NOTE, 0, NUM).set('gNeed', { n: cash(c.price - m.wallet).slice(1) })); this.buy = this.btn(x0 + 417, 470, { ...SECOND, color: GREEN, label: t('gBuy'), tapWhenOff: true, sfx: null }, () => { if (this.act.buy(id)) { this.host.sfx('buy', 0.7); this.show(); this.focusOn(this.start); } else this.shake(this.buy!); }, p); this.buy.setEnabled(enough); }
    this.start.setEnabled(own); this.purse.setText(cash(m.wallet)); this.tabs.forEach((q, k) => { q.b.setLook(SLATE, k === id); q.tag.removeAll(true); if (!m.owned.includes(k)) { const g = new GlyphText(s, 10, 0, cash(CARS[k].price), S_CAP, 0.5, NUM); q.tag.add([s.add.image(-g.textWidth / 2 - 5, -1, iconKey(s, 'lock', 24, '#ffcf6b')).setScale(0.8), g]); } });
  }
}

// ------------------------------------------------------------------ free drive

export class FreePanel extends Panel {
  constructor(s: Phaser.Scene, host: ScreenHost, m: Meta, act: { sky(hour: number, rain: boolean): void; go(): void; back(): void }) {
    super(s, host, 0); this.board(HUB); const x0 = 72, mid = x0 + 262; this.backButton(x0 + 24, 82, act.back); this.label(mid + 24, 82, t('fTitle'), S_TITLE, 0.5, 400); this.put(new Para(s, mid, 152, t('fHow'), S_SMALL, 520, 0.5)); this.label(x0, 214, t('fWhen'), S_HEAD, 0); this.label(x0, 432, t('fSky'), S_HEAD, 0);
    const hours: KitButton[] = [], skies: KitButton[] = [], paint = (): void => { hours.forEach((b, i) => b.setLook(i === m.hour ? RED : SLATE, i === m.hour)); skies.forEach((b, i) => b.setLook(m.rain === !!i ? RED : SLATE, m.rain === !!i)); act.sky(HOURS[m.hour], m.rain); };
    const chip = (x: number, y: number, key: string, ic: Icon, tap: () => void): KitButton => { const b = this.btn(x, y, { ...CHIP, kind: 'plate', color: SLATE }, () => { tap(); paint(); }); b.addContent(s.add.image(0, -15, iconKey(s, ic, 40, '#ffd97a'))); b.addContent(fitWidth(labelAt(s, 0, 22, t(key), S_ROW, 0.5), CHIP.w - 24)); return b; };
    SKY.forEach((ic, i) => hours.push(chip(x0 + 130 + (i % 2) * 264, 276 + Math.floor(i / 2) * 94, 'h' + i, ic, () => { m.hour = i; }))); (['dry', 'wet'] as const).forEach((k, i) => skies.push(chip(x0 + 130 + i * 264, 492, k, i ? 'rain' : 'sun', () => { m.rain = !!i; }))); const go = this.btn(mid, 604, { ...START, label: t('fGo'), style: S_BTN }, act.go); paint(); this.focusOn(go);
  }
}

// ------------------------------------------------------------------ the map

interface Dot { x: number; z: number; spot: Spot; kind: Icon; color: number; name: string; /** Always shown, or only from a scale on. */ from: number; offer?: boolean }
const HOODS: [number, number, string][] = [[-2520, -1960, 'KIZILTOPRAK'], [-1730, -1420, 'KALAMIŞ'], [-1640, -2120, 'FENERYOLU'], [-1020, -1330, 'SELAMİÇEŞME'], [-420, -1330, 'GÖZTEPE'], [-1050, -640, 'ÇİFTEHAVUZLAR'], [-300, -60, 'CADDEBOSTAN'], [520, -560, 'ERENKÖY'], [1010, 480, 'ŞAŞKINBAKKAL'], [1230, 880, 'SUADİYE'], [2230, 1130, 'BOSTANCI']];
export class MapScreen extends Panel {
  private v: View; private cv: Phaser.Textures.CanvasTexture; private dots: Dot[] = []; private sel: { spot: Spot; name: string } | null = null; private di = -1; private idle = 0; private fine = false; private card: Phaser.GameObjects.Container; private go: KitButton | null = null; private drag: { x: number; y: number; vx: number; vz: number; far: number } | null = null; private pinch = 0; private off: () => void;
  constructor(s: Phaser.Scene, host: ScreenHost, private atlas: Atlas, places: Places, private day: Day, private me: { x: number; z: number; yaw: number }, private fixed: boolean, private act: { to(sp: Spot | null): void; close(): void }) {
    super(s, host, 1); const W = s.scale.width, H = s.scale.height; this.cv = (s.textures.exists('ist-atlas') ? s.textures.get('ist-atlas') : s.textures.createCanvas('ist-atlas', W, H)) as Phaser.Textures.CanvasTexture; this.v = { x: me.x, z: me.z, k: 0.5, up: NORTH, w: W, h: H };
    const pic = this.pic(0, 0, 'ist-atlas').setOrigin(0).setInteractive(); s.input.addPointer(1);
    for (const o of day.job ? [] : day.offers) this.dots.push({ x: o.at.x, z: o.at.z, spot: o.at, kind: PIN_OF[o.kind], color: KIND_COLOR[o.kind], name: `${t('k_' + o.kind)}, ${cash(o.pay)}`, from: 0, offer: true }); if (day.target) this.dots.push({ x: day.target.x, z: day.target.z, spot: day.target, kind: 'pin', color: RED, name: named(day.target.name), from: 0, offer: true }); for (const p of places.known) this.dots.push({ x: p.x, z: p.z, spot: p, kind: 'pin', color: 0x8a5a2b, name: named(p.name), from: 0.2 }); for (const p of places.shops) this.dots.push({ x: p.x, z: p.z, spot: p, kind: 'shop', color: PETROL, name: t('shopHere'), from: 0 }); for (const c of places.cams) this.dots.push({ x: c.x, z: c.z, spot: c.spot, kind: 'cam', color: SLATE, name: t('camNote'), from: 0.42 });
    pic.on('pointerdown', (p: Phaser.Input.Pointer) => { this.drag = { x: p.x, y: p.y, vx: this.v.x, vz: this.v.z, far: 0 }; }); pic.on('wheel', (p: Phaser.Input.Pointer, _x: number, dy: number) => this.zoom(Math.exp(-dy * 0.0012), p.x, p.y));
    const move = (p: Phaser.Input.Pointer): void => { const d = this.drag, [a, b] = [s.input.pointer1, s.input.pointer2]; if (a?.isDown && b?.isDown) { const q = Math.hypot(a.x - b.x, a.y - b.y); if (this.pinch) this.zoom(q / this.pinch, (a.x + b.x) / 2, (a.y + b.y) / 2); this.pinch = q; this.drag = null; return; } if (!d || !p.isDown) return; d.far = Math.max(d.far, Math.hypot(p.x - d.x, p.y - d.y)); if (d.far < 8) return; this.look(d.vx - (p.x - d.x) / this.v.k, d.vz - (p.y - d.y) / this.v.k); };
    const up = (p: Phaser.Input.Pointer): void => { this.pinch = 0; const d = this.drag; this.drag = null; if (d && d.far < 8) this.tap(p.x, p.y); }; s.input.on('pointermove', move); s.input.on('pointerup', up); this.off = () => { s.input.off('pointermove', move); s.input.off('pointerup', up); };
    this.pic(172, 48, chipKey(s, 200, 54)); this.label(172, 48, t('mTitle'), S_NAME, 0.5, 170); this.pic(W - 226, H - 30, chipKey(s, 420, 34)); new Line(s, this.body, W - 226, H - 30, S_SMALL, 400, 0.5).set(t('mBy')); this.backButton(46, 48, act.close); this.card = this.put(s.add.container(0, 0)); const near = day.guide.to; if (near) this.sel = { spot: near, name: named(near.name) }; this.info(); this.paint(false);
  }
  private look(x: number, z: number): void { const v = this.v; v.x = Math.max(-2900, Math.min(2950, x)); v.z = Math.max(-3150, Math.min(1720, z)); this.idle = 0; this.fine = false; this.paint(true); }
  private zoom(f: number, px: number, py: number): void { const [x, z] = this.atlas.from(this.v, px, py), k = Math.max(0.16, Math.min(2.2, this.v.k * f)), v = this.v; if (Math.abs(k - v.k) < 1e-4) return; v.k = k; this.look(x - (px - v.w / 2) / k, z - (py - v.h / 2) / k); }
  private tap(px: number, py: number): void {
    let best: Dot | null = null, d0 = 34; for (const d of this.dots) { if (this.v.k < d.from) continue; const [x, y] = this.atlas.at(this.v, d.x, d.z), d1 = Math.hypot(x - px, y - 14 - py); if (d1 < d0 - (d.offer ? 0 : 4)) { d0 = d1; best = d; } } if (best) { this.choose(best); return; }
    if (this.fixed) return; const [x, z] = this.atlas.from(this.v, px, py), sp = this.atlas.map.inside(x, z) ? spotAt(this.day.net, x, z, undefined, 90) : null; if (!sp) return; this.sel = { spot: sp, name: named(sp.name) }; this.host.sfx('ui-click', 0.4); this.info(); this.paint(false);
  }
  private choose(d: Dot): void { this.di = this.dots.indexOf(d); this.sel = { spot: d.spot, name: d.name }; this.host.sfx('ui-click', 0.4); this.info(); this.paint(false); }
  /** The card of the place picked, with the button for directions. */
  private info(): void {
    const s = this.s, c = this.card, q = this.sel; c.removeAll(true); this.spots.length = 1; this.go = null; const y = 640; if (!q) { if (!this.fixed) { c.add(s.add.image(640, y + 20, chipKey(s, 200, 54))); this.label(640, y + 20, t('mPick'), S_NAME, 0.5, 170, c); } return; }
    c.add(s.add.image(600, y, chipKey(s, 620, 92))); c.add(s.add.image(330, y - 4, pinKey(s, 'pin', RED))); new Line(s, c, 368, y - 16, S_NAME, 300).set(q.name); new Line(s, c, 368, y + 18, S_TEXT, 300).set(far(Math.hypot(q.spot.x - this.me.x, q.spot.z - this.me.z)));
    if (!this.fixed) { const on = this.day.guide.to === q.spot; this.go = this.btn(788, y - 2, { ...SECOND, color: on ? SLATE : RED, label: t(on ? 'mStop' : 'mGo') }, () => this.act.to(on ? null : q.spot), c); this.focusOn(this.go); }
  }
  key(code: string): boolean {
    if (this.closed) return false; if (code === 'KeyM') { this.act.close(); return true; } if (code === 'KeyQ' || code === 'KeyE' || code === 'NumpadAdd' || code === 'NumpadSubtract' || code === 'Equal' || code === 'Minus') { this.zoom(code === 'KeyE' || code === 'NumpadAdd' || code === 'Equal' ? 1.35 : 1 / 1.35, 640, 360); return true; }
    const d = ({ ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] } as Record<string, [number, number]>)[code]; if (!d) return super.key(code);
    // from pin to pin
    const f = this.dots[this.di] ?? { x: this.v.x, z: this.v.z }; let best: Dot | null = null, q = Infinity; for (const o of this.dots) { if (o === f || o.kind === 'cam') continue; const ax = (o.x - f.x) * d[0] + (o.z - f.z) * d[1], side = Math.abs((o.x - f.x) * d[1]) + Math.abs((o.z - f.z) * d[0]); if (ax < 20) continue; const w = ax + side * 1.8; if (w < q) { q = w; best = o; } } if (best) { this.choose(best); const b = best; this.s.tweens.addCounter({ from: 0, to: 1, duration: 220, ease: 'Cubic.easeOut', onUpdate: (w) => { if (!this.closed) this.look(this.v.x + (b.x - this.v.x) * (w.getValue() ?? 1), this.v.z + (b.z - this.v.z) * (w.getValue() ?? 1)); } }); } return true;
  }
  update(dt: number): void { this.idle += dt; if (!this.fine && this.idle > 0.12) { this.fine = true; this.paint(false); } }
  private paint(quick: boolean): void {
    const c = this.cv.getContext(), v = this.v, a = this.atlas, g: Guide = this.day.guide; if (quick || v.k < 0.36) a.sketch(c, v); else a.draw(c, v); a.veil(c, v); if (g.way) a.way(c, v, g.pts, this.me); c.save(); c.setTransform(1, 0, 0, 1, 0, 0); if (!quick) this.names(c);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; for (const pass of [0, 1]) for (const d of this.dots) { if (v.k < d.from || !!d.offer !== !!pass) continue; const [x, y] = a.at(v, d.x, d.z); if (x < -30 || y < -30 || x > v.w + 30 || y > v.h + 30) continue; const on = this.sel?.spot === d.spot; pin(c, x, y - 14, on ? 21 : d.offer ? 17 : 12.5, d.kind, on ? RED : d.color); if (d.kind === 'pin' && v.k > 0.3 && !d.offer) this.word(c, d.name, x, y + 9, 14, '#5a2d12'); }
    const [mx, my] = a.at(v, this.me.x, this.me.z); c.translate(mx, my); c.rotate(Math.PI - this.me.yaw); c.shadowColor = 'rgba(0,0,0,.45)'; c.shadowBlur = 6; icon(c, 'me', 0, 0, 46, '#c22c1e', '#ffffff'); c.restore(); this.cv.refresh();
  }
  private word(c: CanvasRenderingContext2D, w: string, x: number, y: number, size: number, col: string, halo = 'rgba(255,250,238,.9)'): void { c.font = `800 ${size}px Nunito, sans-serif`; c.lineWidth = size * 0.28; c.strokeStyle = halo; c.strokeText(w, x, y); c.fillStyle = col; c.fillText(w, x, y); }
  /** Names of quarters, and of the streets that are long enough on the screen to carry one. */
  private names(c: CanvasRenderingContext2D): void {
    const v = this.v, a = this.atlas, m = a.map; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; if (v.k < 0.9) { c.save(); c.letterSpacing = '3px'; for (const [x, z, n] of HOODS) { const [px, py] = a.at(v, x, z); this.word(c, n, px, py, v.k < 0.3 ? 13 : 17, 'rgba(110,84,56,.95)', 'rgba(248,240,220,.7)'); } c.letterSpacing = '0px'; const [sx, sy] = a.at(v, 200, 1000); c.font = 'italic 800 24px Nunito, sans-serif'; c.fillStyle = 'rgba(38,98,120,.8)'; c.fillText('Marmara', sx, sy); c.restore(); }
    const used: [number, number, string][] = [], big = (n: string): boolean => n === AVENUE || COAST.includes(n), list = m.edges.filter((e) => e.name && (big(e.name) || v.k > 0.8)).sort((p, q) => +big(q.name) - +big(p.name) || q.len - p.len);
    for (const e of list) { const p = m.along(e, e.len / 2), [x, y] = a.at(v, p.x, p.z); if (x < 0 || y < 0 || x > v.w || y > v.h) continue; const main = big(e.name), size = main ? 15 : 12; c.font = `800 ${size}px Nunito, sans-serif`; const w = c.measureText(e.name).width; if (!main && e.len * v.k < w * 0.95) continue; if (used.some(([ux, uy, n]) => Math.hypot(ux - x, uy - y) < (n === e.name ? 330 : main ? 60 : 34))) continue; used.push([x, y, e.name]); let r = Math.atan2(p.tz, p.tx); if (r > Math.PI / 2) r -= Math.PI; if (r < -Math.PI / 2) r += Math.PI; c.save(); c.translate(x, y); c.rotate(r); this.word(c, e.name, 0, 0, size, main ? '#7c3b06' : '#5b4a35', 'rgba(255,252,244,.95)'); c.restore(); }
  }
  close(): void { this.off(); super.close(); }
}

// ------------------------------------------------------------------ the day's end

export class DayEnd extends Panel {
  constructor(s: Phaser.Scene, host: ScreenHost, d: Day, m: Meta, up: boolean, done: () => void) {
    super(s, host, 0.55); const x = END.x, w = END.w, top = END.y - END.h / 2, l = x - w / 2 + 62, r = x + w / 2 - 62; this.put(themeCard(s, x, END.y, w, END.h)); this.put(new FmtLine(s, x, top + 66, S_TITLE, 0.5, NUM).set('eDay', { n: m.days }));
    const avg = d.stars.length ? d.stars.reduce((a, b) => a + b, 0) / d.stars.length : 0, rows: [string, string][] = [['eJobs', String(d.done)], ['eIn', cash(d.income)], ['eOut', cash(-d.fines)], ['eGoal', cash(d.goal)]]; this.label(l, top + 170, t('eStars'), S_ROW, 0, 260); for (let i = 0; i < 5; i++) this.pic(r - 124 + i * 31, top + 170, iconKey(s, 'star', 26, i < Math.round(avg) ? '#ffcf6b' : 'rgba(255,240,215,.2)'));
    rows.forEach(([k, v], i) => { const y = top + 126 + (i + (i ? 1 : 0)) * 44; this.label(l, y, t(k), S_ROW, 0, 300); this.num(r, y, v, S_VAL, 1); }); this.pic(x, top + 326, ruleKey(s, 524)); this.label(l, top + 366, t('eNet'), S_ROW, 0, 260); const n = this.num(r, top + 366, cash(0), S_NET, 1), o = { v: 0 }; s.tweens.add({ targets: o, v: d.earned, duration: 900, delay: 250, ease: 'Cubic.easeOut', onUpdate: () => n.setText(cash(o.v)), onComplete: () => n.setText(cash(d.earned)) });
    this.label(l, top + 416, t('eWallet'), S_ROW, 0, 260); this.num(r, top + 416, cash(m.wallet), S_VAL, 1); if (up) { const k = new FmtLine(s, x, top + 466, S_RANK, 0.5, ABC).set('eRank', { name: t('rank' + m.rank) }); this.put(k); k.setScale(0.4); s.tweens.add({ targets: k, scale: Math.min(1, 520 / k.textWidth), delay: 700, duration: 380, ease: 'Back.easeOut' }); }
    const b = this.btn(x, top + END.h - 62, { ...SECOND, label: t('eOk') }, () => { this.close(); done(); }); this.back = () => { this.close(); done(); }; this.focusOn(b);
  }
}
