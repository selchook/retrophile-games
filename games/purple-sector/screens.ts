// Purple Sector: the inner screens, in the menu theme (theme.ts): carbon boards with the sector strip,
// leaning buttons, everything painted under the boot screen (prebakeScreens).
//   - The garage (after PLAY): season, quick race and hot lap as three cards; the team (the live car
//     stands beside the board) and the driving aids. One place per choice.
//   - The setup of a quick race or the hot laps: the eight circuits, the facts of the one picked, laps,
//     weather, tyres.
//   - The season: the calendar with each result, the standings, qualifying or straight to the race.
//   - The starting grid with the tyre choice; the race result; the hot laps' result; the final table.
// Each screen has a landscape and a portrait layout. Touch: tap. Keyboard and pad: the arrows move the
// focus to the nearest button that way, Enter presses, Escape goes back.
import Phaser from 'phaser';
import {
  t, isEasy, playerSkill, isLandscape, labelTexture, skinTexture, SKIN_PAD, bakeButton, bakeFmt, bakePara, glyphAtlas, themeCard, labelAt, labelWidth, fitWidth, GlyphText, FmtLine, Para, KitButton, net, pushModal, type LabelStyle,
} from '@core';
import { paceMark, worth } from './adapt';
import { makeArt } from './art';
import { CIRCUITS, FACTS, SEASON_ROUNDS, circuit, purpleTime, type CircuitId } from './circuits';
import { POINTS, TEAMS, TYRE, TYRES, gapText, lapText, rivals, type TeamId, type TyreId } from './defs';
import type { Room } from './room';
import { LAPS, SEASON_LAPS, WEATHERS, seasonOf, standings, type Meta, type Mode, type Season } from './meta';
import { GREEN, INK, PURPLE, RED, SLATE, TONE } from './paint';
import type { Tone, Weather } from './race';
import type { RaceScore } from './score';
import { SETUPS, setupAdvice, setupFacts, type SetupId } from './setup';

export const OVERLAY_DEPTH = 9400;
const flat = (size: number, color: string, body = false): LabelStyle => ({ size, color, stroke: null, shadow: false, body });
const S_TITLE: LabelStyle = { size: 44, fill: ['#ffffff', '#ead9ff', '#b57bff'], stroke: INK, strokeWidth: 8 };
const S_HEAD = flat(20, '#c79bff'), S_NAME = flat(34, '#ffffff'), S_MODE = flat(33, '#ffffff'), S_CARD = flat(17, '#ffffff'), S_NOTE = flat(20, '#d8cdf0', true), S_SMALL = flat(18, '#bfa8ea', true);
const S_VAL = flat(22, '#ffffff'), S_BIG = flat(28, '#ffd95a'), S_BTN: LabelStyle = { size: 32 }, S_BTN2: LabelStyle = { size: 24 }, S_ROW = flat(21, '#ffffff'), S_DIM = flat(19, '#cbbde8'), S_PT = flat(21, '#ffd95a'), S_ADV = flat(19, '#4be685', true), S_TOTAL = flat(40, '#ffd95a'), S_REC: LabelStyle = { size: 24, fill: ['#ffffff', '#e2c4ff', '#a45cff'], stroke: INK, strokeWidth: 6 };
const S_TONE: Record<Tone, LabelStyle> = { purple: flat(30, TONE.purple), green: flat(30, TONE.green), yellow: flat(30, TONE.yellow) };
const S_WON: LabelStyle = { size: 40, fill: ['#fff7d0', '#ffd95a', '#ff9d2e'], stroke: INK, strokeWidth: 8 }, S_LOST: LabelStyle = { size: 38, fill: ['#ffffff', '#ded3f2', '#a99bd0'], stroke: INK, strokeWidth: 8 };
const S_UP = flat(21, '#ff8d7a'), S_EASE = flat(21, '#4be685');
const GLYPHS = '0123456789:/.,+-−×→% ABCDEFGHIJKLMNOPQRSTUVWXYZ';

interface Box { x: number; y: number; w: number; h: number }
interface Layout { hub: Box; team: Box; setup: Box; season: Box; grid: Box; result: Box; trial: Box; final: Box }
const LAND: Layout = { hub: { x: 334, y: 360, w: 612, h: 652 }, team: { x: 952, y: 616, w: 540, h: 140 }, setup: { x: 597, y: 360, w: 1130, h: 660 }, season: { x: 597, y: 360, w: 1130, h: 660 }, grid: { x: 640, y: 356, w: 960, h: 640 }, result: { x: 640, y: 350, w: 1060, h: 636 }, trial: { x: 640, y: 340, w: 780, h: 560 }, final: { x: 640, y: 350, w: 780, h: 636 } };
const PORT: Layout = { hub: { x: 360, y: 962, w: 680, h: 588 }, team: { x: 360, y: 588, w: 680, h: 140 }, setup: { x: 360, y: 688, w: 690, h: 1130 }, season: { x: 360, y: 688, w: 690, h: 1130 }, grid: { x: 360, y: 640, w: 680, h: 1010 }, result: { x: 360, y: 640, w: 680, h: 1090 }, trial: { x: 360, y: 620, w: 660, h: 800 }, final: { x: 360, y: 640, w: 660, h: 900 } };
let now: Layout | null = null;
export const LAYOUT = (): Layout => (now ??= isLandscape() ? LAND : PORT);
/** How far the picture moves to stand beside the garage's board (share of the screen). */
export const GARAGE_SHIFT = (): { x: number; y: number } => (isLandscape() ? { x: 0.245, y: -0.06 } : { x: 0, y: -0.245 });
export const screenCards = (): { w: number; h: number }[] => { const L = LAYOUT(); return [L.grid, L.result, L.trial, L.final].map(({ w, h }) => ({ w, h })); };

const START = { w: 300, h: 78 }, SECOND = { w: 250, h: 58 }, BACK = 60;
const modeSize = (): { w: number; h: number } => (isLandscape() ? { w: 552, h: 122 } : { w: 620, h: 112 });
const aidSize = (): { w: number; h: number } => (isLandscape() ? { w: 176, h: 88 } : { w: 200, h: 88 });
const tileSize = (): { w: number; h: number } => (isLandscape() ? { w: 146, h: 140 } : { w: 154, h: 138 });
const roundSize = (): { w: number; h: number } => (isLandscape() ? { w: 149, h: 148 } : { w: 154, h: 148 });
const optW = (n: number): number => (isLandscape() ? (n === 3 ? 158 : 116) : n === 3 ? 162 : 119);
const OPT_H = 56;
const TRIM = { w: 344, h: 392 };

// ------------------------------------------------------------------ painted ahead

export function prebakeScreens(s: Phaser.Scene): void {
  makeArt(s);
  const L = LAYOUT();
  for (const b of [L.hub, L.team, L.setup]) skinTexture(s, 'board', b.w, b.h);
  for (const c of screenCards()) themeCard(s, 0, 0, c.w, c.h).destroy();
  const m = modeSize(), a = aidSize(), q = tileSize(), r = roundSize();
  bakeButton(s, 'plate', m.w, m.h, PURPLE, false, true); bakeButton(s, 'plate', a.w, a.h, SLATE, true, true);
  for (const c of [SLATE, PURPLE]) { bakeButton(s, 'plate', q.w, q.h, c, false, true); for (const n of [3, 4]) bakeButton(s, 'button', optW(n), OPT_H, c, true, true); }
  skinTexture(s, 'plate', r.w, r.h, 'up', SLATE); skinTexture(s, 'plate', r.w, r.h, 'on', PURPLE); skinTexture(s, 'plate', r.w, r.h, 'up', GREEN);
  bakeButton(s, 'button', START.w, START.h, PURPLE, true, true); bakeButton(s, 'button', SECOND.w, SECOND.h, SLATE, true, true); bakeButton(s, 'button', SECOND.w, SECOND.h, RED, false, true); bakeButton(s, 'round', BACK, BACK, SLATE, true, true);
  bakeButton(s, 'plate', TRIM.w, TRIM.h, SLATE, false, true); bakeButton(s, 'plate', TRIM.w, TRIM.h, PURPLE, false, true);
  const put = (st: LabelStyle, ...keys: string[]): void => { for (const k of keys) labelTexture(s, t(k), st); };
  put(S_TITLE, 'hub', 'mRace', 'mTrial', 'sTitle', 'gTitle', 'rTitle', 'rTrial', 'fTitle', 'xTitle'); put(S_MODE, 'mSeason', 'mRace', 'mTrial', ...SETUPS.map((q) => 'x_' + q)); put(S_SMALL, ...SETUPS.map((q) => 'xs_' + q), 'xFixed'); put(S_VAL, ...SETUPS.map((q) => 'xWet_' + q)); put(S_NOTE, 'xCorner', 'xStraight', 'xTyres', 'xWings', 'xRide', 'xTop', 'xLap', 'xWet');
  for (const q of ['cornering', 'hybrid', 'straight', 'wet', 'later']) bakePara(s, t('xw_' + q), S_NOTE, 700); put(S_NOTE, 'msSeason', 'msRace', 'msTrial', 'sSkip', 'cPurple', 'cBest', 'cPlace', 'rPlace', 'rGain', 'rClean', 'rPace', 'rFast', 'rPole', 'rPoints', 'rMid', 'rNoLap', 'fChamp', 'rBeat', 'gSky');
  put(S_HEAD, 'xRow', 'aLine', 'aBrake', 'aGears', 'team', 'oLaps', 'oWeather', 'oTyre', 'sTable', 'sNext', 'rTotal', 'rGap'); put(S_VAL, 'line0', 'line1', 'line2', 'help0', 'help1', 'gear0', 'gear1');
  if (net.active) { put(S_TITLE, 'duTitle'); put(S_HEAD, 'duDrivers'); put(S_SMALL, 'duRule'); put(S_NOTE, 'rGap2'); put(S_WON, 'youWin'); put(S_LOST, 'youLose'); for (const d of TEAMS) labelTexture(s, d.name, S_SMALL); bakeButton(s, 'plate', factW(), 58, SLATE, false, true); }
  put(S_BTN, 'bStart', 'bTrial', 'bGo', 'bQuali', 'bGrid'); put(S_BTN2, ...SETUPS.map((q) => 'x_' + q), 'bSkip', 'bNew', 'bSure', ...WEATHERS.map((w) => 'w_' + w)); put(S_ROW, 'you', 'rVoid'); put(S_REC, 'rRecord'); put(S_ADV, 'advice'); put(S_BIG, 'gPole'); put(S_SMALL, 'pEasy', 'pPace'); put(S_SMALL, 'rNext'); put(S_NOTE, 'rNone', 'rTempo'); put(S_DIM, 'rOut'); bakeFmt(s, 'pPoints', ['n', 'k'], S_SMALL, GLYPHS);
  for (const w of ['dry', 'wet', 'rainLater', 'dryLater']) labelTexture(s, t('w_' + w), S_VAL);
  for (const y of TYRES) { labelTexture(s, t('t_' + y), S_VAL); labelTexture(s, t('ts_' + y), S_SMALL); }
  for (const c of CIRCUITS) { labelTexture(s, t('c_' + c.id), S_CARD); labelTexture(s, t('c_' + c.id), S_NAME); bakePara(s, t('cs_' + c.id), S_NOTE, factW()); }
  for (const d of TEAMS) labelTexture(s, d.name, S_NAME);
  for (const d of rivals('quince').concat(rivals('violet'))) labelTexture(s, d.name, S_ROW);
  bakePara(s, t('tHow'), S_NOTE, factW()); bakeFmt(s, 'msRound', ['n'], S_NOTE, GLYPHS); bakeFmt(s, 'cInfo', ['km', 'n'], S_SMALL, GLYPHS); bakeFmt(s, 'sHow', ['n'], S_NOTE, GLYPHS); bakeFmt(s, 'gYou', ['n'], S_BIG, GLYPHS); bakeFmt(s, 'rLap', ['n'], S_ROW, GLYPHS); bakeFmt(s, 'rMiss', ['n'], S_NOTE, GLYPHS); bakeFmt(s, 'fNot', ['n'], S_NOTE, GLYPHS);
  for (const st of [S_CARD, S_ROW, S_DIM, S_PT, S_VAL, S_TOTAL, S_SMALL, S_BTN2, S_TONE.purple, S_TONE.green, S_TONE.yellow, S_UP, S_EASE]) glyphAtlas(s, st, GLYPHS);
}
const factW = (): number => (isLandscape() ? 420 : 310);

// ------------------------------------------------------------------ the panel frame

export interface ScreenHost { sfx(key: string, volume?: number): void; touch: boolean; pause(): void }
interface Spot { btn: KitButton; x: number; y: number }

export class Panel {
  readonly root: Phaser.GameObjects.Container; protected body: Phaser.GameObjects.Container; protected spots: Spot[] = []; protected fi = -1; closed = false; private release: () => void;
  /** Escape and the back button. */
  protected back: (() => void) | null = null;
  constructor(protected s: Phaser.Scene, protected host: ScreenHost, dim: number) {
    const { width, height } = s.scale; this.root = s.add.container(0, 0).setScrollFactor(0).setDepth(OVERLAY_DEPTH);
    const shade = s.add.rectangle(0, 0, width, height, 0x07040e, dim).setOrigin(0).setInteractive(); shade.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => ev?.stopPropagation?.());
    this.body = s.add.container(0, 0); this.root.add([shade, this.body]).setAlpha(0); s.tweens.add({ targets: this.root, alpha: 1, duration: 140 }); this.release = pushModal(s);
  }
  protected put<T extends Phaser.GameObjects.GameObject>(o: T, to = this.body): T { to.add(o); return o; }
  protected label(x: number, y: number, text: string, st: LabelStyle, ax = 0.5, room = 0, to = this.body): Phaser.GameObjects.Image { const l = labelAt(this.s, x, y, text, st, ax); if (room) fitWidth(l, room); to.add(l); return l; }
  protected num(x: number, y: number, text: string, st: LabelStyle, ax: 0 | 0.5 | 1 = 0.5, to = this.body): GlyphText { const g = new GlyphText(this.s, x, y, text, st, ax, GLYPHS); to.add(g); return g; }
  protected pic(x: number, y: number, key: string, h: number, to = this.body): Phaser.GameObjects.Image { const i = this.s.add.image(x, y, key); i.setScale(h / i.height); to.add(i); return i; }
  protected board(b: Box): void { this.put(this.s.add.image(b.x, b.y + SKIN_PAD / 2, skinTexture(this.s, 'board', b.w, b.h))); }
  protected btn(x: number, y: number, o: { w: number; h: number; color?: number; label?: string; kind?: 'button' | 'plate' | 'round'; style?: LabelStyle; sfx?: string | null; on?: boolean }, tap: () => void, to = this.body): KitButton {
    const b = new KitButton(this.s, x, y, { kind: 'button', color: PURPLE, label: '', style: S_BTN, sfx: 'ui-click', ...o }, () => { this.fi = this.spots.findIndex((q) => q.btn === b); this.showFocus(); tap(); });
    to.add(b); this.spots.push({ btn: b, x, y }); return b;
  }
  protected backButton(x: number, y: number, tap: () => void): void { this.back = tap; const b = this.btn(x, y, { w: BACK, h: BACK, kind: 'round', color: SLATE }, tap); b.addContent(this.s.add.image(-2, -2, 'ps-arrow').setFlipX(true)); b.setHit(88, 84); }
  protected focusOn(b: KitButton): void { this.fi = this.spots.findIndex((q) => q.btn === b); this.showFocus(); }
  protected showFocus(): void { if (!this.host.touch) this.spots.forEach((f, i) => f.btn.emit(i === this.fi ? 'pointerover' : 'pointerout')); }
  /** Keyboard and pad. True when the key was used. */
  key(code: string): boolean {
    if (this.closed) return false;
    const d = ({ ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1] } as Record<string, [number, number]>)[code];
    if (d) { this.move(d[0], d[1]); return true; }
    if (code === 'Enter' || code === 'Space' || code === 'NumpadEnter') { const f = this.spots[this.fi]; if (f) f.btn.emit('pointerup', { wasTouch: false }); return true; }
    if (code === 'Escape' && this.back) { this.host.sfx('ui-click', 0.5); this.back(); return true; }
    return false;
  }
  private move(dx: number, dy: number): void {
    const f = this.spots[this.fi]; if (!f) { this.fi = 0; this.showFocus(); return; }
    let best = -1, q = Infinity; this.spots.forEach((o, i) => { if (i === this.fi || !o.btn.enabled) return; const ax = (o.x - f.x) * dx + (o.y - f.y) * dy, side = Math.abs((o.x - f.x) * dy) + Math.abs((o.y - f.y) * dx); if (ax < 12) return; const v = ax + side * 2.1; if (v < q) { q = v; best = i; } });
    if (best >= 0) { this.fi = best; this.showFocus(); this.host.sfx('move', 0.3); }
  }
  close(): void {
    if (this.closed) return; this.closed = true; this.release();
    const off = (o: Phaser.GameObjects.GameObject): void => { if (o.input) o.disableInteractive(); if (o instanceof Phaser.GameObjects.Container) o.list.forEach(off); }; off(this.root);
    this.s.tweens.getTweens().forEach((tw) => { if ((tw.targets ?? []).some((o) => this.inside(o as Phaser.GameObjects.GameObject))) tw.stop(); });
    this.s.tweens.add({ targets: this.root, alpha: 0, duration: 120, onComplete: () => this.root.destroy() });
  }
  private inside(o: Phaser.GameObjects.GameObject | null): boolean { for (let p = o; p; p = p.parentContainer) if (p === this.root) return true; return false; }
  /** A line of a table: the plate, then its cells; it slides in. */
  protected row(x: number, y: number, w: number, me: boolean | 'peer', i: number, fill: (c: Phaser.GameObjects.Container) => void, h = 38, to = this.body): void {
    const c = this.s.add.container(x, y); c.add(this.s.add.nineslice(0, 0, me === 'peer' ? 'ps-row-peer' : me ? 'ps-row-me' : 'ps-row', undefined, w, h, 14, 14, 10, 10)); fill(c); to.add(c); c.setAlpha(0).x = x - 20; this.s.tweens.add({ targets: c, alpha: 1, x, delay: 40 + i * 30, duration: 170, ease: 'Cubic.easeOut' });
  }
  /** How fast the rivals are and what a place against them is worth (Adaptive), or that Easy is a calm arcade race; `ax` 0 from the left, 0.5 centred. */
  protected paceLine(x: number, y: number, ax: 0 | 0.5, room: number, to = this.body): void {
    if (isEasy()) { this.label(x, y, t('pEasy'), S_SMALL, ax, room, to); return; }
    const k = playerSkill(), cap = labelWidth(t('pPace'), S_SMALL) + 12, f = new FmtLine(this.s, 0, 0, S_SMALL, 0, GLYPHS).set('pPoints', { n: paceMark(k), k: worth(k).toFixed(2) }), all = cap + f.textWidth; f.setPosition(x - all * ax + cap, y); to.add(f); this.label(x - all * ax, y, t('pPace'), S_SMALL, 0, 0, to);
  }
  protected bar(c: Phaser.GameObjects.Container, x: number, color: string, h = 26): void { c.add(this.s.add.image(x, 0, 'ps-px').setDisplaySize(6, h).setTint(Phaser.Display.Color.HexStringToColor(color).color)); }
}

/** A row of buttons of which one is on. */
class Pick<T> {
  private b: KitButton[] = [];
  constructor(private all: readonly T[], private at: T, make: (v: T, i: number, tap: () => void) => KitButton, change: (v: T) => void) { all.forEach((v, i) => this.b.push(make(v, i, () => { this.at = v; this.paint(); change(v); }))); this.paint(); }
  /** Lights another one without calling back (online: the host's choice on the guest's screen). */
  show(v: T): void { if (v !== this.at) { this.at = v; this.paint(); } }
  private paint(): void { this.b.forEach((b, i) => { const on = this.all[i] === this.at; b.setLook(on ? PURPLE : SLATE, on); }); }
}

// ------------------------------------------------------------------ the garage

export interface HubActions { mode(m: Mode): void; team(id: TeamId): void; saved(): void }

export class HubScreen extends Panel {
  private plate: Phaser.GameObjects.Container; private aids: { b: KitButton; key: () => string }[] = [];
  constructor(s: Phaser.Scene, host: ScreenHost, private m: Meta, private act: HubActions) {
    super(s, host, 0);
    const L = LAYOUT(), H = L.hub, top = H.y - H.h / 2, land = isLandscape(), M = modeSize(), A = aidSize();
    this.board(H); if (land) this.label(H.x, top + 56, t('hub'), S_TITLE);
    const y0 = top + (land ? 160 : 92), step = M.h + 10, se = seasonOf(m), first: KitButton[] = [];
    (['season', 'race', 'trial'] as Mode[]).forEach((k, i) => {
      const b = this.btn(H.x, y0 + i * step, { ...M, kind: 'plate', color: PURPLE }, () => this.act.mode(k)); first.push(b);
      const name = { season: 'mSeason', race: 'mRace', trial: 'mTrial' }[k], x = -M.w / 2 + 118; const icon = s.add.image(-M.w / 2 + 62, -2, { season: 'ps-cup', race: 'ps-flag', trial: 'ps-clock' }[k]); icon.setScale((M.h * 0.58) / icon.height);
      b.addContent(icon, labelAt(s, x, -20, t(name), S_MODE, 0)); if (k === 'season' && se) b.addContent(new FmtLine(s, x, 20, S_NOTE, 0, GLYPHS).set('msRound', { n: se.round + 1 })); else b.addContent(fitWidth(labelAt(s, x, 20, t({ season: 'msSeason', race: 'msRace', trial: 'msTrial' }[k]), S_NOTE, 0), M.w - 210));
      if (k === 'trial') { const n = CIRCUITS.filter((c) => (m.lap[c.id] ?? 0) > 0 && m.lap[c.id]! < purpleTime(c.id)).length; b.addContent(s.add.image(M.w / 2 - 82, -2, n ? 'ps-badge' : 'ps-badge0').setDisplaySize(34, 34), new GlyphText(s, M.w / 2 - 58, -1, `${n}/8`, S_VAL, 0, GLYPHS)); }
      if (k === 'season' && m.titles) b.addContent(new GlyphText(s, M.w / 2 - 24, -1, `×${m.titles}`, S_VAL, 1, GLYPHS));
    });
    // the driving aids
    const list: [string, () => string, () => void][] = [['aLine', () => 'line' + m.line, () => { m.line = ((m.line + 2) % 3) as 0 | 1 | 2; }], ['aBrake', () => 'help' + (m.help ? 1 : 0), () => { m.help = !m.help; }]];
    list.push(['aGears', () => 'gear' + (m.manual ? 1 : 0), () => { m.manual = !m.manual; }]);
    const ay = top + H.h - A.h / 2 - 22, gap = 12, w = A.w * list.length + gap * (list.length - 1);
    list.forEach(([cap, key, turn], i) => { const b = this.btn(H.x - w / 2 + A.w / 2 + i * (A.w + gap), ay, { ...A, kind: 'plate', color: SLATE, style: S_VAL }, () => { turn(); b.setLabel(t(key()), 14); this.act.saved(); }); b.addContent(labelAt(s, 0, -20, t(cap), S_HEAD)); b.setLabel(t(key()), 14); this.aids.push({ b, key }); });
    // the team, under the car
    const T = L.team; this.board(T); this.plate = this.put(s.add.container(T.x, T.y));
    for (const d of [-1, 1]) { const b = this.btn(T.x + d * (T.w / 2 - 52), T.y, { w: BACK, h: BACK, kind: 'round', color: SLATE, sfx: null }, () => this.turn(d)); b.addContent(s.add.image(d * 2, -2, 'ps-arrow').setFlipX(d < 0)); b.setHit(92, 110); }
    this.drawTeam(); this.focusOn(first[Math.max(0, ['season', 'race', 'trial'].indexOf(m.mode))]);
  }
  private turn(d: number): void { const i = TEAMS.findIndex((q) => q.id === this.m.team); this.m.team = TEAMS[(i + d + TEAMS.length) % TEAMS.length].id; this.host.sfx('move', 0.4); this.drawTeam(); this.act.team(this.m.team); }
  private drawTeam(): void {
    const c = this.plate, s = this.s, d = TEAMS.find((q) => q.id === this.m.team)!, w = LAYOUT().team.w; c.removeAll(true);
    this.label(0, -30, t('team'), S_HEAD, 0.5, 0, c); this.label(0, 4, d.name, S_NAME, 0.5, w - 210, c); [d.main, d.second, d.third].forEach((q, i) => c.add(s.add.image((i - 1) * 64, 42, 'ps-px').setDisplaySize(58, 9).setTint(Phaser.Display.Color.HexStringToColor(q).color)));
  }
  key(code: string): boolean { if (!this.closed && code === 'Escape') { this.host.pause(); return true; } return super.key(code); }
}

// ------------------------------------------------------------------ quick race and hot laps: the setup

export class SetupScreen extends Panel {
  private tiles: KitButton[] = []; private info: Phaser.GameObjects.Container;
  constructor(s: Phaser.Scene, host: ScreenHost, private m: Meta, private trial: boolean, act: { back(): void; saved(): void; start(): void }) {
    super(s, host, 0.35);
    const B = LAYOUT().setup, left = B.x - B.w / 2, top = B.y - B.h / 2, land = isLandscape(), T = tileSize(), gap = 8;
    this.board(B); this.backButton(left + 56, top + 60, act.back); this.label(left + 104, top + 58, t(trial ? 'mTrial' : 'mRace'), S_TITLE, 0);
    const cols = 4, gw = cols * T.w + (cols - 1) * gap, gx = land ? left + 28 : B.x - gw / 2, gy = top + 106;
    CIRCUITS.forEach((c, i) => {
      const x = gx + T.w / 2 + (i % cols) * (T.w + gap), y = gy + T.h / 2 + Math.floor(i / cols) * (T.h + gap), b = this.btn(x, y, { ...T, kind: 'plate', color: SLATE, sfx: null }, () => { m.circuit = c.id; host.sfx('move', 0.4); act.saved(); this.draw(); });
      b.addContent(s.add.image(0, -16, 'ps-mini-' + c.id), fitWidth(labelAt(s, 0, T.h / 2 - 25, t('c_' + c.id), S_CARD), T.w - 14)); if ((m.lap[c.id] ?? 0) > 0 && m.lap[c.id]! < purpleTime(c.id)) b.addContent(s.add.image(T.w / 2 - 22, -T.h / 2 + 22, 'ps-badge').setDisplaySize(26, 26)); this.tiles.push(b);
    });
    this.info = this.put(s.add.container(0, 0));
    // the options
    const oy = gy + T.h * 2 + gap + (land ? 48 : 300), ox = land ? gx : left + 26, cw = land ? 104 : 116;
    if (!trial) {
      const line = <V,>(i: number, cap: string, all: readonly V[], at: V, face: (b: KitButton, v: V) => void, set: (v: V) => void): void => { const y = oy + i * (land ? 72 : 78), w = optW(all.length); this.label(ox, y, t(cap), S_HEAD, 0, cw - 8); new Pick<V>(all, at, (v, k, tap) => { const b = this.btn(ox + cw + w / 2 + k * (w + 6), y, { w, h: OPT_H, color: SLATE, style: S_BTN2 }, tap); face(b, v); return b; }, (v) => { set(v); act.saved(); this.draw(); }); };
      line(0, 'oLaps', LAPS, m.laps, (b, v) => b.addContent(new GlyphText(s, 0, -3, String(v), S_BTN2, 0.5, GLYPHS)), (v) => { m.laps = v; });
      line(1, 'oWeather', WEATHERS, m.weather, (b, v) => { const l = fitWidth(labelAt(s, 0, -3, t('w_' + v), S_BTN2, 0.5), optW(3) - 62); l.x = 18; b.addContent(s.add.image(-optW(3) / 2 + 30, -3, 'ps-w-' + v).setDisplaySize(34, 34), l); }, (v) => { m.weather = v; });
      line(2, 'oTyre', TYRES, m.tyre, (b, v) => b.addContent(s.add.image(0, -3, 'ps-t-' + v).setDisplaySize(42, 42)), (v) => { m.tyre = v; });
    } else this.put(new Para(s, land ? gx + gw / 2 : B.x, oy + (land ? 20 : 0), t('tHow'), S_NOTE, land ? 420 : 560, 0.5, 30));
    const go = this.btn(land ? B.x + B.w / 2 - 28 - factW() / 2 : B.x, top + B.h - 62, { ...START, label: t(trial ? 'bTrial' : 'bStart'), sfx: 'start' }, act.start); this.draw(); this.focusOn(go);
  }
  private draw(): void {
    const m = this.m, s = this.s, c = this.info, B = LAYOUT().setup, land = isLandscape(), id = m.circuit, f = FACTS[id], T = tileSize(); c.removeAll(true);
    this.tiles.forEach((b, i) => { const on = CIRCUITS[i].id === id; b.setLook(on ? PURPLE : SLATE, on); });
    const right = B.x + B.w / 2 - 28, cx = land ? right - factW() / 2 : B.x - 168, y0 = land ? B.y - B.h / 2 + 88 : B.y - B.h / 2 + 106 + T.h * 2 + 8 + 24, fx = land ? right - factW() : B.x + 14;
    c.add(s.add.image(cx, y0 + (land ? 74 : 104), 'ps-slot').setDisplaySize(land ? factW() : 318, land ? 178 : 218)); c.add(s.add.image(cx, y0 + (land ? 74 : 104), 'ps-map-' + id).setScale(land ? 0.84 : 0.98));
    let y = land ? y0 + 190 : y0 + 14; this.label(fx, y, t('c_' + id), S_NAME, 0, factW(), c); y += 32; const p = new Para(s, fx, y - 8, t('cs_' + id), S_NOTE, factW(), 0, 26); c.add(p); y += p.textHeight + 12;
    c.add(new FmtLine(s, fx, y, S_SMALL, 0, GLYPHS).set('cInfo', { km: (f.len / 1000).toFixed(1), n: f.bends })); y += 34;
    const line = (cap: string, v: string, st = S_VAL): void => { this.label(fx, y, t(cap), S_NOTE, 0, 190, c); this.num(fx + factW() - 6, y, v, st, 1, c); y += 31; };
    line('cPurple', lapText(purpleTime(id)), flat(22, TONE.purple)); line('cBest', lapText(m.lap[id] ?? 0)); if (!this.trial) { line('cPlace', m.place[id] ? String(m.place[id]) : '-'); this.paceLine(fx, y, 0, factW(), c); y += 31; if (land) { this.label(fx, y + 6, t('t_' + m.tyre), S_VAL, 0, 130, c); this.label(fx + factW() - 6, y + 6, t('ts_' + m.tyre), S_SMALL, 1, 270, c); } }
  }
}

// ------------------------------------------------------------------ the engineer's sheet: the car set up for the circuit

export interface TrimActions { back(): void; pick(v: SetupId): void; start(): void }

/** Three set-ups side by side, with what each gives on this circuit; the engineer's own choice has the tick and is the one lit. */
export class TrimScreen extends Panel {
  constructor(s: Phaser.Scene, host: ScreenHost, id: CircuitId, sky: Weather, at: SetupId, go: string, fixed: boolean, act: TrimActions) {
    super(s, host, 0.35);
    const B = LAYOUT().setup, left = B.x - B.w / 2, right = left + B.w, top = B.y - B.h / 2, advice = setupAdvice(id, sky), soaked = sky === 'wet' || sky === 'dryLater', { w, h } = TRIM, cy = top + 106 + h / 2, gap = (B.w - 56 - 3 * w) / 2;
    this.board(B); this.backButton(left + 56, top + 60, act.back); this.label(left + 104, top + 58, t('xTitle'), S_TITLE, 0); this.label(right - 84, top + 60, t('c_' + id), S_NAME, 1, 420); this.put(s.add.image(right - 50, top + 58, 'ps-w-' + sky).setDisplaySize(44, 44));
    const all = SETUPS.map((q) => setupFacts(id, q)), lit = (v: number): number => (v >= 0.66 ? GREEN : v >= 0.45 ? 0xffd34d : 0xff7a4a);
    new Pick<SetupId>(SETUPS, at, (q, i, tap) => {
      const f = all[i], b = this.btn(left + 28 + w / 2 + i * (w + gap), cy, { ...TRIM, kind: 'plate', color: SLATE, sfx: null }, () => { host.sfx('move', 0.4); tap(); }), L = -w / 2 + 26, R = w / 2 - 26, o: (Phaser.GameObjects.Image | GlyphText)[] = [s.add.image(0, -118, 'ps-set-' + q).setScale(0.94)];
      o.push(labelAt(s, L, -170, t('x_' + q), S_MODE, 0), fitWidth(labelAt(s, L, -56, t('xs_' + q), S_SMALL, 0), w - 52));
      ([['xCorner', f.corner], ['xStraight', f.straight], ['xTyres', f.tyres]] as [string, number][]).forEach(([cap, v], k) => { const y = -22 + k * 32, x = 24, room = R - x; o.push(fitWidth(labelAt(s, L, y, t(cap), S_NOTE, 0), 160), s.add.image(x, y, 'ps-px').setOrigin(0, 0.5).setDisplaySize(room, 13).setTint(0x120c1e).setAlpha(0.85), s.add.image(x + 2, y, 'ps-px').setOrigin(0, 0.5).setDisplaySize((room - 4) * Math.min(1, Math.max(0.06, v)), 9).setTint(lit(v))); });
      const line = (k: number, cap: string, v: Phaser.GameObjects.Image | GlyphText): void => { o.push(fitWidth(labelAt(s, L, 80 + k * 27, t(cap), S_NOTE, 0), 190), v); }, num = (k: number, v: string, st = S_VAL): GlyphText => new GlyphText(s, R, 81 + k * 27, v, st, 1, GLYPHS);
      line(0, 'xWings', num(0, `${f.front} / ${f.rear}`)); line(1, 'xRide', num(1, `${f.ride} MM`)); line(2, 'xTop', num(2, `${f.top} KM/H`));
      if (soaked) line(3, 'xWet', labelAt(s, R, 161, t('xWet_' + q), S_VAL, 1)); else line(3, 'xLap', num(3, f.lap === 0 ? '0.00' : `${f.lap > 0 ? '+' : '−'}${Math.abs(f.lap).toFixed(2)}`, f.lap < -0.02 ? S_EASE : f.lap > 0.05 ? S_UP : S_VAL));
      if (q === advice) o.push(s.add.image(R - 14, -170, 'ps-tick').setDisplaySize(32, 32)); b.addContent(...o); return b;
    }, (q) => act.pick(q));
    // the engineer's word
    const y = cy + h / 2 + 34, x = left + 34; this.put(s.add.image(x + 12, y, 'ps-tick').setDisplaySize(24, 24)); this.label(x + 32, y, `${t('advice')}: ${t('x_' + advice)}`, S_ADV, 0); this.put(new Para(s, x, y + 22, t('xw_' + (soaked ? 'wet' : sky === 'rainLater' && advice === 'hybrid' ? 'later' : advice)), S_NOTE, 700, 0, 27)); if (fixed) this.label(x, top + B.h - 30, t('xFixed'), S_SMALL, 0);
    this.focusOn(this.btn(right - 28 - START.w / 2, top + B.h - 62, { ...START, label: t(go), sfx: 'start' }, act.start));
  }
}

// ------------------------------------------------------------------ online: the room before the race

/** The host picks circuit, laps and weather and starts; the guest sees every choice live. Both pick their colours and tyres. */
export class RoomScreen extends Panel {
  private tiles: KitButton[] = []; private info: Phaser.GameObjects.Container; private laps: Pick<number>; private sky: Pick<Weather>; private go: KitButton | null = null; private ticks: Phaser.GameObjects.Image[] = [];
  constructor(s: Phaser.Scene, host: ScreenHost, private room: Room, private peer: string, act: { start(): void; colours(): void }) {
    super(s, host, 0.35);
    const B = LAYOUT().setup, left = B.x - B.w / 2, top = B.y - B.h / 2, T = tileSize(), gap = 8, m = room.sheet, mine = room.host, gx = left + 28, gy = top + 98, oy = gy + T.h * 2 + gap + 42, cw = 104;
    this.board(B); this.label(left + 30, top + 58, t('duTitle'), S_TITLE, 0); this.label(left + 30 + labelWidth(t('duTitle'), S_TITLE) + 26, top + 62, t('duRule'), S_SMALL, 0, B.w - 90 - labelWidth(t('duTitle'), S_TITLE));
    // the guest's copy of the host's buttons only shows what is chosen
    const make = (x: number, y: number, o: Parameters<RoomScreen['btn']>[2], tap: () => void, live: boolean): KitButton => { const b = this.btn(x, y, o, tap); if (!live) { b.disableInteractive(); this.spots.pop(); } return b; };
    CIRCUITS.forEach((c, i) => {
      const b = make(gx + T.w / 2 + (i % 4) * (T.w + gap), gy + T.h / 2 + Math.floor(i / 4) * (T.h + gap), { ...T, kind: 'plate', color: SLATE, sfx: null }, () => { m.circuit = c.id; host.sfx('move', 0.4); room.picked(); this.refresh(); }, mine);
      b.addContent(s.add.image(0, -16, 'ps-mini-' + c.id), fitWidth(labelAt(s, 0, T.h / 2 - 25, t('c_' + c.id), S_CARD), T.w - 14)); this.tiles.push(b);
    });
    const line = <V,>(i: number, cap: string, all: readonly V[], at: V, live: boolean, face: (b: KitButton, v: V) => void, set: (v: V) => void): Pick<V> => { const y = oy + i * 61, w = optW(all.length); this.label(gx, y, t(cap), S_HEAD, 0, cw - 8); return new Pick<V>(all, at, (v, k, tap) => { const b = make(gx + cw + w / 2 + k * (w + 6), y, { w, h: OPT_H, color: SLATE, style: S_BTN2 }, tap, live); face(b, v); return b; }, (v) => { set(v); room.picked(); this.refresh(); }); };
    this.laps = line<number>(0, 'oLaps', LAPS, m.laps, mine, (b, v) => b.addContent(new GlyphText(s, 0, -3, String(v), S_BTN2, 0.5, GLYPHS)), (v) => { m.laps = v as Meta['laps']; });
    this.sky = line<Weather>(1, 'oWeather', WEATHERS, m.weather, mine, (b, v) => { const l = fitWidth(labelAt(s, 0, -3, t('w_' + v), S_BTN2, 0.5), optW(3) - 62); l.x = 18; b.addContent(s.add.image(-optW(3) / 2 + 30, -3, 'ps-w-' + v).setDisplaySize(34, 34), l); }, (v) => { m.weather = v; });
    line<TyreId>(2, 'oTyre', TYRES, m.tyre, true, (b, v) => b.addContent(s.add.image(0, -3, 'ps-t-' + v).setDisplaySize(42, 42)), (v) => { m.tyre = v; });
    // the own car's set-up: the tick is the engineer's
    line<SetupId>(3, 'xRow', SETUPS, room.set, true, (b, v) => { const q = s.add.image(-optW(3) / 2 + 22, -3, 'ps-tick').setDisplaySize(20, 20); this.ticks.push(q); const l = fitWidth(labelAt(s, 0, -3, t('x_' + v), S_BTN2, 0.5), optW(3) - 62); l.x = 12; b.addContent(q, l); }, (v) => { room.set = v; });
    const cx = B.x + B.w / 2 - 28 - factW() / 2, me = this.btn(cx, top + 402, { w: factW(), h: 58, kind: 'plate', color: SLATE, sfx: null }, () => { host.sfx('move', 0.4); room.cycle(); act.colours(); this.refresh(); });
    this.info = this.put(s.add.container(0, 0)); if (mine) this.go = this.btn(cx, top + B.h - 62, { ...START, label: t('bStart'), sfx: 'start' }, act.start);
    this.refresh(); this.focusOn(this.go ?? me);
  }
  /** Shows the room as it is now (a choice here or on the other screen). */
  refresh(): void {
    if (this.closed) return; const s = this.s, r = this.room, m = r.sheet, c = this.info, B = LAYOUT().setup, top = B.y - B.h / 2, W = factW(), right = B.x + B.w / 2 - 28, fx = right - W, cx = right - W / 2, id = m.circuit, f = FACTS[id]; c.removeAll(true);
    this.tiles.forEach((b, i) => { const on = CIRCUITS[i].id === id; b.setLook(on ? PURPLE : SLATE, on); if (!r.host) b.setAlpha(on ? 1 : 0.55); }); this.laps.show(m.laps); this.sky.show(m.weather); const best = setupAdvice(id, m.weather); this.ticks.forEach((q, i) => q.setVisible(SETUPS[i] === best)); this.go?.setEnabled(r.ready);
    c.add(s.add.image(cx, top + 172, 'ps-slot').setDisplaySize(W, 164)); c.add(s.add.image(cx, top + 172, 'ps-map-' + id).setScale(0.78));
    this.label(fx, top + 280, t('c_' + id), S_NAME, 0, W, c); c.add(new FmtLine(s, fx, top + 312, S_SMALL, 0, GLYPHS).set('cInfo', { km: (f.len / 1000).toFixed(1), n: f.bends })); this.num(right - 6, top + 312, lapText(purpleTime(id)), flat(22, TONE.purple), 1, c); this.label(fx, top + 352, t('duDrivers'), S_HEAD, 0, 0, c);
    const row = (y: number, name: string, side: { team: TeamId; tyre: TyreId } | null, mine: boolean): void => {
      const q = s.add.container(cx, y); c.add(q); if (!mine) q.add(s.add.nineslice(0, 0, 'ps-row-peer', undefined, W, 54, 14, 14, 10, 10).setAlpha(side ? 1 : 0.5)); if (!side) { this.label(-W / 2 + 24, 0, t('duWait', { name }), S_NOTE, 0, W - 48, q); return; }
      const team = TEAMS.find((d) => d.id === side.team)!; this.bar(q, -W / 2 + 22, team.main, 34); this.label(-W / 2 + 36, -9, name, S_ROW, 0, 250, q); this.label(-W / 2 + 36, 14, team.name, S_SMALL, 0, 250, q); q.add(s.add.image(W / 2 - (mine ? 78 : 34), 0, 'ps-t-' + side.tyre).setDisplaySize(40, 40)); if (mine) q.add(s.add.image(W / 2 - 30, 0, 'ps-arrow').setDisplaySize(32, 32));
    };
    row(top + 399, t('you'), r.mine, true); row(top + 464, this.peer, r.theirs, false);
    this.label(cx, top + (r.host ? 520 : 556), t(r.host ? (r.ready ? 'duReady' : 'duWait') : 'duHost', { name: this.peer }), S_SMALL, 0.5, W, c);
  }
}

// ------------------------------------------------------------------ the season

export interface SeasonActions { back(): void; quali(): void; grid(): void; skip(): void; fresh(): void }

export class SeasonScreen extends Panel {
  private sure = false;
  constructor(s: Phaser.Scene, host: ScreenHost, se: Season, sky: Weather, act: SeasonActions) {
    super(s, host, 0.35);
    const B = LAYOUT().season, left = B.x - B.w / 2, top = B.y - B.h / 2, land = isLandscape(), T = roundSize(), gap = 8, gw = 4 * T.w + 3 * gap, gx = land ? left + 26 : B.x - gw / 2, gy = top + 104;
    this.board(B); this.backButton(left + 56, top + 60, act.back); this.label(left + 104, top + 58, t('sTitle'), S_TITLE, 0);
    CIRCUITS.forEach((c, i) => {
      const x = gx + T.w / 2 + (i % 4) * (T.w + gap), y = gy + T.h / 2 + Math.floor(i / 4) * (T.h + gap), done = i < se.round, here = i === se.round, q = this.put(s.add.container(x, y));
      q.add(s.add.image(0, SKIN_PAD / 2, skinTexture(s, 'plate', T.w, T.h, here ? 'on' : 'up', done ? GREEN : here ? PURPLE : SLATE))); q.add(s.add.image(8, -22, 'ps-mini-' + c.id).setScale(0.9).setAlpha(done ? 0.55 : 1)); this.num(-T.w / 2 + 20, -T.h / 2 + 20, String(i + 1), S_DIM, 0.5, q); this.label(4, 30, t('c_' + c.id), S_CARD, 0.5, T.w - 18, q);
      if (done) { this.num(4, 53, se.places[i] ? `P${se.places[i]}  +${POINTS[se.places[i] - 1]}` : '-  +0', S_PT, 0.5, q); } else if (here) q.add(s.add.image(4, 53, 'ps-w-' + sky).setDisplaySize(30, 30));
    });
    // the standings
    const rows = standings(se), rw = land ? 420 : B.w - 60, rh = land ? 40 : 31, tx = land ? B.x + B.w / 2 - 28 - rw / 2 : B.x, ty = land ? top + 60 : gy + T.h * 2 + gap + 30; this.label(land ? tx - rw / 2 + 6 : tx, ty, t('sTable'), S_HEAD, land ? 0 : 0.5);
    const names = [null, ...rivals(se.team)]; rows.forEach((r, i) => { const who = names[r.id], tm = who ? who.team : se.team; this.row(tx, ty + 38 + i * (rh + (land ? 2 : 1.5)), rw, r.id === 0, i, (c) => { this.num(-rw / 2 + 34, 1, String(i + 1), S_DIM, 1, c); this.bar(c, -rw / 2 + 48, TEAMS.find((q) => q.id === tm)!.main, rh - 12); this.label(-rw / 2 + 62, 0, who ? who.name : t('you'), S_ROW, 0, rw - 160, c); this.num(rw / 2 - 16, 1, String(r.points), S_PT, 1, c); }, rh); });
    // the round in hand
    const ix = land ? gx + gw / 2 : B.x, iy = land ? gy + T.h * 2 + gap + 34 : ty + 38 + 12 * (rh + 1.5) + 14, c = CIRCUITS[Math.min(se.round, SEASON_ROUNDS - 1)];
    const name = t('c_' + c.id), nw = labelWidth(name, S_NAME), box = this.put(s.add.container(ix, iy)); box.add(labelAt(s, -nw / 2 - 26, 0, name, S_NAME, 0)); box.add(s.add.image(nw / 2 + 4, 0, 'ps-w-' + sky).setDisplaySize(40, 40));
    this.put(new FmtLine(s, ix, iy + 34, S_NOTE, 0.5, GLYPHS).set('sHow', { n: SEASON_LAPS })); this.paceLine(ix, iy + 64, 0.5, 520);
    const by = top + B.h - 62, dx = land ? 158 : 160, main = this.btn(ix - dx + (land ? 0 : 0), by, { ...START, label: t(se.grid ? 'bGrid' : 'bQuali'), sfx: 'start' }, se.grid ? act.grid : act.quali);
    if (!se.grid) this.btn(ix + dx - 8, by, { ...SECOND, color: SLATE, label: t('bSkip'), style: S_BTN2 }, act.skip);
    // a new season asks twice
    const nb = this.btn(land ? tx - rw / 2 + rw - SECOND.w / 2 * 0.8 : B.x + B.w / 2 - 28 - SECOND.w * 0.4, land ? ty - 2 : top + 60, { ...SECOND, color: SLATE, label: t('bNew'), style: S_BTN2 }, () => { if (!this.sure) { this.sure = true; nb.setLook(RED, true); nb.setLabel(t('bSure')); return; } act.fresh(); }); nb.setScale(0.8); if (!se.round && !se.grid) nb.setVisible(false).enabled = false;
    this.focusOn(main);
  }
}

// ------------------------------------------------------------------ the starting grid

export interface GridRow { id: number; name: string | null; team: TeamId; time: number }

export class GridScreen extends Panel {
  constructor(s: Phaser.Scene, host: ScreenHost, rows: GridRow[], id: CircuitId, sky: Weather, advice: TyreId, tyre: TyreId, act: { tyre(v: TyreId): void; start(): void }) {
    super(s, host, 0.3);
    const B = LAYOUT().grid, top = B.y - B.h / 2, land = isLandscape(), mine = rows.findIndex((r) => r.id === 0) + 1, cw = land ? 440 : 308, rh = land ? 41 : 58;
    this.body.add(themeCard(s, B.x, B.y, B.w, B.h)); this.label(B.x, top + 58, t('gTitle'), S_TITLE, 0.5, B.w - 80);
    if (mine === 1) this.label(B.x, top + 104, t('gPole'), S_BIG); else this.put(new FmtLine(s, B.x, top + 104, S_BIG, 0.5, GLYPHS).set('gYou', { n: mine }));
    // two columns, the right one half a step back, as on the road
    rows.forEach((r, i) => { const x = B.x + (i % 2 ? 1 : -1) * (cw / 2 + 5), y = top + 158 + Math.floor(i / 2) * (rh + 4) + (i % 2 ? 12 : 0); this.row(x, y, cw, r.id === 0, i, (c) => { this.num(-cw / 2 + 36, 1, String(i + 1), S_PT, 1, c); this.bar(c, -cw / 2 + 50, TEAMS.find((q) => q.id === r.team)!.main, rh - 16); this.label(-cw / 2 + 64, land || !r.time ? 0 : -11, r.name ?? t('you'), S_ROW, 0, land ? 230 : cw - 80, c); if (r.time) this.num(land ? cw / 2 - 16 : -cw / 2 + 64, land ? 1 : 15, lapText(r.time), land ? S_DIM : flat(17, '#cbbde8'), land ? 1 : 0, c); }, rh); });
    const y = top + 158 + 6 * (rh + 4) + (land ? 28 : 40), sx = land ? B.x - 300 : B.x; 
    const g = this.put(s.add.container(sx, y)), gl = labelAt(s, 0, 0, t('gSky'), S_NOTE, 0), sw = labelWidth(t('gSky'), S_NOTE), vw = labelWidth(t('w_' + sky), S_VAL), all = sw + vw + 58; gl.x = -all / 2; g.add([gl, s.add.image(-all / 2 + sw + 26, 0, 'ps-w-' + sky).setDisplaySize(38, 38), labelAt(s, -all / 2 + sw + 54, 0, t('w_' + sky), S_VAL, 0)]);
    const tw = 86, ty = land ? y + 6 : y + 66, tx = land ? B.x + 120 : B.x, say = this.put(s.add.container(tx, ty + (land ? 46 : 54)));
    const tell = (v: TyreId): void => { say.removeAll(true); this.label(0, 0, `${t('ts_' + v)}${v === advice ? ` · ${t('advice')}` : ''}`, v === advice ? S_ADV : S_SMALL, 0.5, land ? 560 : B.w - 70, say); };
    new Pick<TyreId>(TYRES, tyre, (v, k, tap) => { const b = this.btn(tx + (k - 1.5) * (tw + 12) * (land ? 1.12 : 1.4), ty, { w: optW(4), h: OPT_H, color: SLATE }, tap); b.addContent(s.add.image(0, -3, 'ps-t-' + v).setDisplaySize(44, 44)); if (v === advice) b.addContent(s.add.image(optW(4) / 2 - 24, -12, 'ps-tick').setDisplaySize(22, 22)); return b; }, (v) => { act.tyre(v); tell(v); }); tell(tyre);
    if (!land) this.put(s.add.image(B.x, (ty + 70 + top + B.h - 100) / 2, 'ps-map-' + id).setScale(0.86));
    this.focusOn(this.btn(B.x, top + B.h - 54, { ...START, label: t('bStart'), sfx: 'start' }, act.start));
  }
}

// ------------------------------------------------------------------ the results

export interface FinishRow { id: number; name: string | null; team: TeamId; time: number; best: number; /** Out of the race. */ out: boolean; /** Online: the friend's car. */ peer?: boolean }
/** The rivals' pace 1..10 in this race and the next, and what it made the place worth. */
export interface Pace { was: number; now: number; worth: number }
/** Online: who was ahead, in one line, and by how much (s; 0 when one of the two did not finish). */
export interface DuelLine { win: boolean; line: string; gap: number }
export type Extra = ({ score: RaceScore; duel?: DuelLine } | { season: { place: number; points: number; fastest: boolean; pole: boolean; total: number } }) & { pace: Pace | null };

export class ResultScreen extends Panel {
  constructor(s: Phaser.Scene, host: ScreenHost, rows: FinishRow[], x: Extra, onNext: () => void) {
    super(s, host, 0.35);
    const B = LAYOUT().result, top = B.y - B.h / 2, land = isLandscape(), w = land ? 610 : B.w - 44, tx = land ? B.x - B.w / 2 + 28 + w / 2 : B.x, rh = land ? 37 : 42, fast = Math.min(...rows.map((r) => r.best));
    this.body.add(themeCard(s, B.x, B.y, B.w, B.h)); this.label(B.x, top + 56, t('rTitle'), S_TITLE, 0.5, B.w - 80);
    rows.forEach((r, i) => this.row(tx, top + 116 + i * (rh + 3), w, r.peer ? 'peer' : r.name === null, i, (c) => { this.num(-w / 2 + 38, 1, String(i + 1), S_PT, 1, c); this.bar(c, -w / 2 + 52, TEAMS.find((q) => q.id === r.team)!.main, rh - 12); this.label(-w / 2 + 66, 0, r.name ?? t('you'), S_ROW, 0, 190, c); if (r.out) this.label(w / 2 - 148, 0, t('rOut'), S_DIM, 1, 150, c); else this.num(w / 2 - 148, 1, i && isFinite(r.time) ? gapText(r.time - rows[0].time) : lapText(r.time), S_DIM, 1, c); this.num(w / 2 - 14, 1, lapText(r.best), r.best === fast ? flat(19, TONE.purple) : S_DIM, 1, c); }, rh));
    // the points, line by line
    const px = land ? B.x + B.w / 2 - 28 - 190 : B.x, pw = land ? 380 : B.w - 90; let y = land ? top + 128 : top + 116 + 12 * (rh + 3) + 26; const lines: [string, string][] = [];
    if ('score' in x && x.duel) { const q = x.duel, head = this.label(px, y - 4, t(q.win ? 'youWin' : 'youLose'), q.win ? S_WON : S_LOST, 0.5, pw); s.tweens.add({ targets: head, scale: { from: head.scale * 1.5, to: head.scale }, duration: 260, ease: 'Back.easeOut' }); this.label(px, y + 34, q.line, S_NOTE, 0.5, pw); y += 74; if (q.gap > 0) lines.push(['rGap2', gapText(q.gap).replace(/^\+/, '')]); }
    if ('score' in x) { const q = x.score; lines.push(['rPlace', '+' + q.place], ['rGain', '+' + q.gain], ['rClean', '+' + q.clean], ['rPace', '+' + q.pace]); } else { const q = x.season; if (q.place) lines.push(['rPlace', '+' + (q.points - (q.fastest ? 1 : 0) - (q.pole ? 1 : 0))]); else lines.push(['rNone', '']); if (q.fastest) lines.push(['rFast', '+1']); if (q.pole) lines.push(['rPole', '+1']); }
    if (x.pace) lines.push(['rTempo', `×${x.pace.worth.toFixed(2)}`]);
    lines.forEach(([k, v], i) => { this.row(px, y, pw, false, i + 12, (c) => { this.label(-pw / 2 + 18, 0, t(k), S_NOTE, 0, pw - 130, c); this.num(pw / 2 - 16, 1, v, S_ROW, 1, c); }, land ? 44 : 38); y += land ? 50 : 42; });
    const total = 'score' in x ? x.score.total : x.season.total; y += land ? 26 : 14; this.label(px, y, t('score' in x ? 'rTotal' : 'rMid'), 'score' in x ? S_HEAD : S_NOTE); y += land ? 42 : 34; this.num(px, y, String(total), S_TOTAL);
    if (x.pace && land) { const { was, now } = x.pace, c = this.put(s.add.container(px, y + 46)), a = labelAt(s, 0, 0, t('rNext'), S_SMALL, 0), aw = labelWidth(t('rNext'), S_SMALL), b = new GlyphText(s, 0, 1, now === was ? `${now}/10` : `${was} → ${now}`, now > was ? S_UP : now < was ? S_EASE : S_DIM, 0, GLYPHS), all = aw + 12 + b.textWidth; a.x = -all / 2; b.x = -all / 2 + aw + 12; c.add([a, b]); }
    this.focusOn(this.btn(land ? px : B.x, top + B.h - 54, { ...START, label: t('bGo') }, onNext));
  }
}

export interface LapRow { time: number; valid: boolean; tone: Tone }
export class TrialScreen extends Panel {
  constructor(s: Phaser.Scene, host: ScreenHost, id: CircuitId, laps: LapRow[], best: number, record: boolean, onNext: () => void) {
    super(s, host, 0.35);
    const B = LAYOUT().trial, top = B.y - B.h / 2, land = isLandscape(), w = B.w - 90, target = purpleTime(id);
    this.body.add(themeCard(s, B.x, B.y, B.w, B.h)); this.label(B.x, top + 60, t('rTrial'), S_TITLE); this.label(B.x, top + 108, t('c_' + id), S_VAL);
    const rh = land ? 58 : 76; laps.forEach((l, i) => this.row(B.x, top + 170 + i * (rh + 6), w, l.valid && l.time === best, i, (c) => { c.add(new FmtLine(s, -w / 2 + 28, 0, S_ROW, 0, GLYPHS).set('rLap', { n: i + 1 })); if (l.valid) this.num(w / 2 - 24, 1, lapText(l.time), S_TONE[l.time < target ? 'purple' : l.time === best ? 'green' : 'yellow'], 1, c); else this.label(w / 2 - 24, 0, t('rVoid'), S_ROW, 1, 200, c); }, rh));
    const y = top + 170 + 3 * (rh + 6) + (land ? 4 : 20); this.label(B.x - w / 2 + 28, y, t('cPurple'), S_NOTE, 0); this.num(B.x + w / 2 - 24, y, lapText(target), S_TONE.purple, 1);
    if (!isFinite(best) || !best) this.label(B.x, y + 46, t('rNoLap'), S_NOTE); else if (best < target) { this.pic(B.x - labelWidth(t('rBeat'), S_NOTE) / 2 - 30, y + 48, 'ps-badge', 40); this.label(B.x + 6, y + 48, t('rBeat'), S_NOTE); } else this.put(new FmtLine(s, B.x, y + 46, S_NOTE, 0.5, GLYPHS).set('rMiss', { n: (best - target).toFixed(3) }));
    if (record) { const r = this.label(B.x + w / 2 - 70, top + 128, t('rRecord'), S_REC).setAngle(-5); s.tweens.add({ targets: r, scale: 1.1, duration: 380, yoyo: true, repeat: -1 }); }
    this.focusOn(this.btn(B.x, top + B.h - 56, { ...START, label: t('bGo') }, onNext));
  }
}

export class FinalScreen extends Panel {
  constructor(s: Phaser.Scene, host: ScreenHost, se: Season, onNext: () => void) {
    super(s, host, 0.35);
    const B = LAYOUT().final, top = B.y - B.h / 2, land = isLandscape(), w = B.w - 70, rows = standings(se), mine = rows.findIndex((r) => r.id === 0) + 1, rh = land ? 32 : 46, names = [null, ...rivals(se.team)];
    this.body.add(themeCard(s, B.x, B.y, B.w, B.h)); this.label(B.x, top + 58, t('fTitle'), S_TITLE, 0.5, B.w - 80); if (mine === 1) { this.pic(B.x - w / 2 + 40, top + 62, 'ps-cup', 62); this.pic(B.x + w / 2 - 40, top + 62, 'ps-cup', 62); this.label(B.x, top + 104, t('fChamp'), S_NOTE, 0.5, w); } else this.put(new FmtLine(s, B.x, top + 104, S_NOTE, 0.5, GLYPHS).set('fNot', { n: mine }));
    rows.forEach((r, i) => { const who = names[r.id], tm = who ? who.team : se.team; this.row(B.x, top + 146 + i * (rh + 2), w, r.id === 0, i, (c) => { this.num(-w / 2 + 44, 1, String(i + 1), S_DIM, 1, c); this.bar(c, -w / 2 + 60, TEAMS.find((q) => q.id === tm)!.main, rh - 10); this.label(-w / 2 + 78, 0, who ? who.name : t('you'), S_ROW, 0, w - 200, c); this.num(w / 2 - 20, 1, String(r.points), S_PT, 1, c); }, rh); });
    this.focusOn(this.btn(B.x, top + B.h - 54, { ...START, label: t('bGo') }, onNext));
  }
}

/** The tyre the engineer picks for a race. */
export const adviceFor = (id: CircuitId, sky: Weather, laps: number): TyreId => (sky === 'wet' || sky === 'dryLater' ? 'rain' : (laps * FACTS[id].len * TYRE.soft.wear) / 1000 < 0.72 ? 'soft' : laps <= 5 ? 'medium' : circuit(id).tyre === 'soft' ? 'medium' : circuit(id).tyre);
