// Purple Sector: the play HUD, painted ahead in Boot, every readout on a carbon plate of the theme:
//   the timing tower (place, driver, tyre, gap; the qualifying times; the hot laps), the timing box
//   (place, lap, clock, best, the three sectors in their colours), the circuit's map with everybody on
//   it, the dash (revs, gear, speed, pedals, tyre and its wear, battery, wing, a pit call), the car seen
//   from above with what is broken (Adaptive and online), and, when they
//   matter, the start lights, a sector's time, the engineer on the radio and the shouts.
//   Landscape: tower left, box on top, map under the pause button, dash at the foot. Portrait: box on
//   top, a tower of six and the map under it, the dash over the pedals.
import Phaser from 'phaser';
import { t, isLandscape, isPhone, bake, bakePara, labelAt, fitWidth, labelTexture, glyphAtlas, GlyphText, labelWidth, wrapLines, type LabelStyle } from '@core';
import { makeArt } from './art';
import { GREEN, INK, LILAC, PURPLE, RED, TONE, YELLOW, css, lean, mapPath, plate, sectorStrip, weave } from './paint';
import { FIELD, KMH, TEAMS, clamp, damp, gapText, lapText, type TyreId } from './defs';
import { TAIL_GONE, flat as airless, sideOf, wingGone } from './damage';
import type { CircuitDef } from './circuits';
import type { Car, Session, Tone } from './race';

const ALNUM = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZÇ+−-:./ ', NUM = '0123456789+−-:./NR ';
const flat = (size: number, color: string): LabelStyle => ({ size, color, stroke: null, shadow: false });
export const S_SHOUT: LabelStyle = { size: 60, fill: ['#ffffff', '#ead9ff', '#b57bff'], stroke: INK, strokeWidth: 11 };
export const S_GO: LabelStyle = { size: 92, fill: ['#ffffff', '#d2ffe0', '#2fd36b'], stroke: INK, strokeWidth: 14 };
export const S_BAD: LabelStyle = { size: 40, fill: ['#ffffff', '#ffd2d8', '#ff6a78'], stroke: INK, strokeWidth: 9 };
export const S_PURPLE: LabelStyle = { size: 46, fill: ['#ffffff', '#e2c4ff', '#a45cff'], stroke: INK, strokeWidth: 9 };
export const S_WORD: LabelStyle = { size: 25, color: '#ffffff', stroke: null, shadow: false, body: true };
/** The circuit's name on the curtain between two worlds. */
export const S_WIPE: LabelStyle = { size: 44, fill: ['#ffffff', '#ead9ff', '#b57bff'], stroke: INK, strokeWidth: 9 };
/** Online: the friend's name over their car. */
export const S_TAG: LabelStyle = { size: 22, color: '#bff4ff', stroke: INK, strokeWidth: 6 };
/** The quick chat's button (online: in the pause button's corner). */
export const CHAT_SIZE = 76;
/** Pit calls on the keyboard: soft, medium, hard, rain. */
export const PIT_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];
const S_CAP = flat(17, '#bfa8ea'), S_TIME = flat(34, '#ffffff'), S_BEST = flat(26, '#d9c8ff'), S_PLACE = flat(38, '#ffd95a'), S_GEAR = flat(66, '#ffffff'), S_SPEED = flat(40, '#ffffff'), S_UNIT = flat(15, '#bfa8ea');
const S_TONE: Record<Tone, LabelStyle> = { purple: flat(25, TONE.purple), green: flat(25, TONE.green), yellow: flat(25, TONE.yellow) };
/** A phone's screen is small in either shape: fewer rows of the tower, in larger letters. */
const big = (): boolean => !isLandscape() || isPhone();
const S_ROW = (): LabelStyle => flat(big() ? 22 : 17, '#ffffff');
const S_WING = flat(16, '#ffffff'), S_PIT = flat(22, '#ffffff');

export const TALK = ['eLights', 'eGood', 'eBad', 'eFast', 'eLast', 'eNose1', 'eNose2', 'eTail', 'eFlat', 'eBent', 'eFix', 'eFixKey', 'eWheel', 'eVoid', 'eTyres', 'eRain', 'eTyresKey', 'eRainKey', 'eDry', 'ePit', 'ePitOff', 'ePitIn', 'ePitOut', 'ePitLate', 'eRecover', 'eWing', 'eBoost', 'eWall', 'eWrong', 'eDone', 'ready'];
const talkW = (): number => (isLandscape() ? 560 : 540);

export function prebakePlay(s: Phaser.Scene): void {
  makeArt(s); curtainKey(s);
  labelTexture(s, t('go'), S_GO);
  for (const k of ['lastLap', 'flag']) labelTexture(s, t(k), S_SHOUT);
  for (const k of ['purple', 'purpleLap']) labelTexture(s, t(k), S_PURPLE);
  for (const k of ['voided', 'retired']) labelTexture(s, t(k), S_BAD);
  for (const k of ['hLap', 'hPos', 'hBest', 'hSector']) labelTexture(s, t(k), S_CAP);
  labelTexture(s, t('hKmh'), S_UNIT); labelTexture(s, t('hWing'), S_WING); labelTexture(s, t('hPit'), S_PIT);
  for (const k of TALK) bakePara(s, t(k), S_WORD, talkW());
  for (const q of [S_CAP, S_TIME, S_BEST, S_PLACE, S_GEAR, S_SPEED, S_TONE.purple, S_TONE.green, S_TONE.yellow]) glyphAtlas(s, q, NUM);
  glyphAtlas(s, S_ROW(), ALNUM);
  const g = geo(); board(s, g.box.w, g.box.h); board(s, g.tower.w, towerH(g.tower.rows)); board(s, g.tower.w, towerH(TRIAL_ROWS)); board(s, g.map.w, g.map.h); board(s, DASH_W, DASH_H, 16); board(s, 300, 42); board(s, CAR_W, CAR_H, 14); carPlan(s); if (isLandscape()) for (const q of [false, true]) { const r = pedalRect(q); rim(s, r.w, r.h); }
}

// ------------------------------------------------------------------ geometry

const DASH_W = 412, DASH_H = 112, HEAD = 34, CAR_W = 74, CAR_H = 112;
interface Geo { box: { x: number; y: number; w: number; h: number }; tower: { x: number; y: number; w: number; rows: number }; map: { x: number; y: number; w: number; h: number }; dash: { x: number; y: number }; car: { x: number; y: number }; pop: { x: number; y: number }; talk: { x: number; y: number }; shout: number; lights: number }
const LAND: Geo = { box: { x: 640, y: 50, w: 470, h: 72 }, tower: { x: 14, y: 14, w: 204, rows: FIELD }, map: { x: 1266, y: 104, w: 176, h: 132 }, dash: { x: 640, y: 650 }, car: { x: 893, y: 650 }, pop: { x: 640, y: 112 }, talk: { x: 640, y: 166 }, shout: 262, lights: 206 };
const PORT: Geo = { box: { x: 310, y: 58, w: 590, h: 84 }, tower: { x: 14, y: 112, w: 226, rows: 6 }, map: { x: 706, y: 122, w: 166, h: 136 }, dash: { x: 360, y: 962 }, car: { x: 668, y: 440 }, pop: { x: 390, y: 136 }, talk: { x: 360, y: 372 }, shout: 460, lights: 460 };
const PHONE: Geo = { ...LAND, tower: { ...LAND.tower, w: 226, rows: 7 } };
const geo = (): Geo => (isLandscape() ? (isPhone() ? PHONE : LAND) : PORT);
const rowH = (): number => (big() ? 30 : 23);
const towerH = (n: number): number => HEAD + n * rowH() + 8;
const PAD = 10;
/** The picture from the footwell: bottom left, on touch screens above the steering. */
export const pedalRect = (touch: boolean): { x: number; y: number; w: number; h: number } => (touch ? { x: 14, y: 346, w: 178, h: 128 } : { x: 14, y: 548, w: 220, h: 158 });
function rim(s: Phaser.Scene, w: number, h: number): string { return bake(s, `ps-rim-${w}x${h}`, w + PAD * 2, h + PAD * 2, (c) => { plate(c, PAD, PAD, w, h, 12); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; const x = PAD + 4, y = PAD + 4, a = w - 8, b = h - 8, q = 10; c.beginPath(); c.moveTo(x + q, y); c.lineTo(x + a, y); c.lineTo(x + a, y + b - q); c.lineTo(x + a - q, y + b); c.lineTo(x, y + b); c.lineTo(x, y + q); c.closePath(); c.fill(); }); }
/** The tower on hot laps: three laps, the purple time and the best. */
const TRIAL_ROWS = 5;
function board(s: Phaser.Scene, w: number, h: number, cut = 12): string { return bake(s, `ps-plate-${w}x${h}`, w + PAD * 2, h + PAD * 2, (c) => plate(c, PAD, PAD, w, h, cut)); }
const DEPTH = 9000;

// ------------------------------------------------------------------ the tower

export interface TowerRow { id: number; code: string; color: string; value: string; tyre?: TyreId; me?: boolean; /** Online: the friend. */ peer?: boolean }

class Tower {
  readonly root: Phaser.GameObjects.Container;
  private rows = new Map<number, { c: Phaser.GameObjects.Container; place: GlyphText; code: GlyphText; value: GlyphText; tyre: Phaser.GameObjects.Image; y: number }>();
  private order: number[] = []; private from = 0; private sky: Phaser.GameObjects.Image; private head: GlyphText; private list: Phaser.GameObjects.Container; private mark: Phaser.GameObjects.Image; private mark2: Phaser.GameObjects.Image; private meId = 0; private peerId = -1;
  constructor(private s: Phaser.Scene, private w: number, private n: number, x: number, y: number, caption: string) {
    const h = towerH(n);
    this.root = s.add.container(x, y).setDepth(DEPTH);
    this.root.add(s.add.image(-PAD, -PAD, board(s, w, h)).setOrigin(0));
    this.sky = s.add.image(w - 22, HEAD / 2 + 3, 'ps-w-dry').setDisplaySize(28, 28);
    const cap = labelAt(s, 14, HEAD / 2 + 4, caption, S_CAP, 0);
    this.head = new GlyphText(s, 14 + labelWidth(caption, S_CAP) + 9, HEAD / 2 + 4, '', S_CAP, 0, NUM);
    const strip = (key: string): Phaser.GameObjects.Image => s.add.nineslice(w / 2, 0, key, undefined, w - 8, rowH() + 2, 12, 12, 8, 8) as unknown as Phaser.GameObjects.Image; this.mark = strip('ps-row-me'); this.mark2 = strip('ps-row-peer');
    this.list = s.add.container(0, HEAD);
    this.root.add([this.sky, cap, this.head, this.list]); this.list.add([this.mark, this.mark2]); this.mark.setVisible(false); this.mark2.setVisible(false);
  }
  weather(key: string): void { if (this.sky.texture.key !== key) this.sky.setTexture(key).setDisplaySize(28, 28); }
  title(v: string): void { this.head.setText(v); }
  set(rows: TowerRow[]): void {
    const s = this.s, st = S_ROW(), first = this.order.length === 0, mine = rows.findIndex((r) => r.me);
    this.from = rows.length <= this.n ? 0 : clamp(mine - Math.floor(this.n / 2), 0, rows.length - this.n);
    this.order = rows.map((r) => r.id);
    rows.forEach((r, i) => {
      let q = this.rows.get(r.id);
      if (!q) {
        const c = s.add.container(0, 0), px = big() ? 1.25 : 1;
        const place = new GlyphText(s, 30 * px, 0, '', st, 1, ALNUM), code = new GlyphText(s, 48 * px, 0, r.code, st, 0, ALNUM), value = new GlyphText(s, this.w - 12, 0, '', st, 1, ALNUM);
        const bar = s.add.image(39 * px, 0, 'ps-px').setDisplaySize(5, rowH() - 6).setTint(Phaser.Display.Color.HexStringToColor(r.color).color), tyre = s.add.image(102 * px, 0, 'ps-ts-soft').setDisplaySize(rowH() - 6, rowH() - 6).setVisible(false);
        c.add([place, bar, code, tyre, value]); this.list.add(c); this.rows.set(r.id, q = { c, place, code, value, tyre, y: (i - this.from + 0.5) * rowH() });
      }
      q.place.setText(String(i + 1)); q.code.setText(r.code); q.value.setText(r.value); q.tyre.setVisible(!!r.tyre); if (r.tyre) q.tyre.setTexture('ps-ts-' + r.tyre);
      if (r.me) { this.meId = r.id; this.mark.setVisible(true); } if (r.peer) this.peerId = r.id;
      if (first) { q.y = (i - this.from + 0.5) * rowH(); }
    });
    this.update(first ? 1 : 0);
  }
  update(dt: number): void {
    this.order.forEach((id, i) => { const q = this.rows.get(id)!, want = (i - this.from + 0.5) * rowH(); q.y = damp(q.y, want, 12, dt); q.c.y = q.y; const k = clamp(Math.min(q.y / rowH(), this.n - q.y / rowH()) + 0.5, 0, 1); q.c.setAlpha(k).setVisible(k > 0.02); if (id === this.meId) this.mark.y = q.y; if (id === this.peerId) this.mark2.setVisible(k > 0.5).y = q.y; });
  }
}

// ------------------------------------------------------------------ the HUD

export class PlayHud {
  private g = geo(); private tower: Tower; private parts: Phaser.GameObjects.Container[] = [];
  private place: GlyphText; private lap: GlyphText; private clock: GlyphText; private best: GlyphText; private sec: Phaser.GameObjects.Image[] = [];
  private dots: Phaser.GameObjects.Graphics; private xf: { k: number; x: number; z: number };
  private live: Phaser.GameObjects.Graphics; private gear: GlyphText; private speed: GlyphText; private tyre: Phaser.GameObjects.Image; private wing: Phaser.GameObjects.Image; private pit: Phaser.GameObjects.Container; private pitTyre: Phaser.GameObjects.Image; private pitT = 0;
  private hurt: Phaser.GameObjects.Graphics | null = null; private hurtBox: Phaser.GameObjects.Container | null = null; private was = 0; private hurtT = 0;
  private lights: Phaser.GameObjects.Container | null = null; private lamps: Phaser.GameObjects.Image[] = [];
  private pop: Phaser.GameObjects.Container | null = null; private popT = 0; private secT = 0;
  private towerT = 0; private lastPlace = 0;
  /** Rows of the tower outside a race (qualifying times, hot laps). */
  extra: (() => TowerRow[]) | null = null;

  constructor(private s: Phaser.Scene, private ss: Session, private bestLap: number) {
    const g = this.g, race = ss.o.kind === 'race', add = (x: number, y: number): Phaser.GameObjects.Container => { const c = s.add.container(x, y).setDepth(DEPTH); this.parts.push(c); return c; };
    this.tower = new Tower(s, g.tower.w, ss.o.kind === 'trial' ? TRIAL_ROWS : g.tower.rows, g.tower.x, g.tower.y, t(ss.o.kind === 'trial' ? 'hLap' : ss.o.kind === 'quali' ? 'hBest' : 'hLap')); this.parts.push(this.tower.root);
    // the timing box
    const b = add(g.box.x, g.box.y), { w, h } = g.box, land = isLandscape(), top = -h / 2 + (land ? 17 : 20), mid = h / 2 - (land ? 31 : 36), c1 = -w / 2 + 22, c2 = -w / 2 + (land ? 132 : 158), c3 = w / 2 - (land ? 150 : 178);
    b.add(s.add.image(0, 0, board(s, w, h)));
    const cap1 = labelAt(s, c1, top, t(race ? 'hPos' : 'hLap'), S_CAP, 0), cap2 = labelAt(s, c2, top, t(race ? 'hLap' : 'hBest'), S_CAP, 0), cap3 = labelAt(s, c3, top, t('hBest'), S_CAP, 0); cap2.setVisible(race);
    this.place = new GlyphText(s, c1, mid, '', S_PLACE, 0, NUM); this.lap = new GlyphText(s, c2 + labelWidth(t('hLap'), S_CAP) + 9, top, '', S_CAP, 0, NUM); this.clock = new GlyphText(s, c2, mid, '', S_TIME, 0, NUM); this.best = new GlyphText(s, c3, mid + 1, '', S_BEST, 0, NUM);
    b.add([cap1, cap2, cap3, this.place, this.lap, this.clock, this.best]);
    for (const x of [c2 - 14, c3 - 14]) b.add(s.add.image(x, -2, 'ps-px').setDisplaySize(2, h - 28).setTint(LILAC).setAlpha(0.3));
    const sw = (w - 44) / 3; for (let i = 0; i < 3; i++) { const q = s.add.image(-w / 2 + 16 + (sw + 6) * i + sw / 2, h / 2 - 9, 'ps-px').setDisplaySize(sw, 6); this.sec.push(q); b.add(q); }
    // the map
    const m = add(g.map.x - g.map.w / 2, g.map.y + g.map.h / 2), d = ss.track.def; m.add(s.add.image(0, 0, board(s, g.map.w, g.map.h))); m.add(s.add.image(0, 0, miniMap(s, d, g.map.w, g.map.h)));
    this.xf = mapXf(d, g.map.w, g.map.h); this.dots = s.add.graphics(); m.add(this.dots);
    // the dash
    const q = add(g.dash.x, g.dash.y); q.add(s.add.image(0, 0, board(s, DASH_W, DASH_H, 16)));
    this.live = s.add.graphics(); this.gear = new GlyphText(s, 0, 17, 'N', S_GEAR, 0.5, NUM); this.speed = new GlyphText(s, -72, 6, '0', S_SPEED, 1, NUM); this.tyre = s.add.image(96, 14, 'ps-t-medium').setDisplaySize(50, 50); this.wing = labelAt(s, 163, 33, t('hWing'), S_WING);
    fitWidth(this.wing, 64); q.add([this.live, this.gear, this.speed, labelAt(s, -74, 37, t('hKmh'), S_UNIT, 1), this.tyre, s.add.image(140, 3, 'ps-bolt').setDisplaySize(20, 20), this.wing]);
    this.pit = s.add.container(0, -DASH_H / 2 - 28).setVisible(false); this.pitTyre = s.add.image(46, 0, 'ps-t-medium').setDisplaySize(36, 36); this.pit.add([s.add.image(0, 0, board(s, 150, 44)), labelAt(s, -20, 1, t('hPit'), S_PIT), this.pitTyre]); q.add(this.pit);
    this.foot = (q.list as typeof this.foot).filter((o) => o !== this.pit);
    if (ss.o.tune.sim) { const k = this.hurtBox = add(g.car.x, g.car.y); this.hurt = s.add.graphics(); k.add([s.add.image(0, 0, board(s, CAR_W, CAR_H, 14)), s.add.image(0, 2, carPlan(s)), this.hurt]); }
    if (ss.phase === 'grid') { const l = this.lights = s.add.container(this.s.scale.width / 2, g.lights).setDepth(DEPTH); l.add(s.add.image(0, 2, 'ps-lights')); for (let i = 0; i < 5; i++) { const o = s.add.image((i - 2) * 74, 0, 'ps-lamp0'); this.lamps.push(o); l.add(o); } }
    for (const p of this.parts) p.setScrollFactor(0, 0, true); this.lights?.setScrollFactor(0, 0, true);
    this.clearSectors(); this.update(0);
  }

  /** From the cockpit the steering wheel's own display says it all: only a pit call stays of the dash. */
  cockpit(on: boolean): void { if (on !== this.bare) { this.bare = on; for (const o of this.foot) o.setVisible(!on); } }
  /** The frame round the picture from the footwell. */
  feet(on: boolean, touch: boolean): void { if (on === !!this.rim?.visible) return; if (!this.rim) { const r = pedalRect(touch); this.rim = this.s.add.image(r.x + r.w / 2, r.y + r.h / 2, rim(this.s, r.w, r.h)).setDepth(DEPTH - 1).setScrollFactor(0); } this.rim.setVisible(on); }
  private rim: Phaser.GameObjects.Image | null = null;
  private bare = false; private foot: (Phaser.GameObjects.GameObject & { setVisible(v: boolean): unknown })[] = [];

  setVisible(v: boolean): void { for (const p of this.parts) p.setVisible(v); this.lights?.setVisible(v); this.pop?.setVisible(v); }
  destroy(): void { for (const p of this.parts) p.destroy(); this.parts = []; this.lights?.destroy(); this.lights = null; this.pop?.destroy(); this.pop = null; }

  light(n: number): void { this.lamps.forEach((l, i) => l.setTexture(i < n ? 'ps-lamp1' : 'ps-lamp0')); }
  lightsOut(): void { const l = this.lights; if (!l) return; this.light(0); this.lights = null; this.s.tweens.add({ targets: l, y: l.y - 60, alpha: 0, delay: 120, duration: 220, onComplete: () => l.destroy() }); }

  private clearSectors(): void { for (const q of this.sec) q.setTint(0x4a3f63).setAlpha(0.8); }
  /** A sector's time: its bar takes the colour, its time and gap show under the box. */
  sector(i: number, tone: Tone, time: number, gap: number): void {
    if (i === 0 || this.secT > 0) { this.clearSectors(); this.secT = 0; }
    this.sec[i].setTint(tone === 'purple' ? 0xb067ff : tone === 'green' ? GREEN : YELLOW).setAlpha(1); if (i === 2) this.secT = 5;
    this.popup(t('hSector'), String(i + 1), tone, time, gap);
  }
  lapDone(tone: Tone, time: number, gap: number, valid: boolean): void { if (valid) this.popup(t('hLap'), '', tone, time, gap); }
  private popup(cap: string, n: string, tone: Tone, time: number, gap: number): void {
    this.pop?.destroy(); const s = this.s, g = this.g.pop, c = this.pop = s.add.container(g.x, g.y).setDepth(DEPTH - 1), st = S_TONE[tone];
    const l = labelAt(s, 0, 1, cap, S_CAP, 0), a = new GlyphText(s, 0, 1, n, S_CAP, 0, NUM), b = new GlyphText(s, 0, 1, lapText(time).replace(/^0:/, ''), st, 0, NUM), q = new GlyphText(s, 0, 1, isFinite(gap) && gap !== 0 && Math.abs(gap) < 60 ? gapText(gap) : '', st, 0, NUM);
    const parts: [Phaser.GameObjects.Image | GlyphText, number][] = [[l, labelWidth(cap, S_CAP)], [a, a.textWidth], [b, b.textWidth], [q, q.textWidth]], total = parts.reduce((v, [, k]) => v + (k ? k + 12 : 0), -12); let x = -total / 2;
    c.add(s.add.image(0, 0, board(s, 300, 42)).setScale(Math.max(0.7, (total + 36) / 300), 1)); for (const [o, k] of parts) { if (!k) continue; o.x = x; x += k + 12; c.add(o); }
    c.setScrollFactor(0, 0, true).setAlpha(0); s.tweens.add({ targets: c, alpha: 1, y: { from: g.y - 14, to: g.y }, duration: 150 }); this.popT = 2.6;
  }

  update(dt: number): void {
    const s = this.ss, c = s.me, race = s.o.kind === 'race';
    if (this.secT > 0 && (this.secT -= dt) <= 0) this.clearSectors();
    if (this.pop && (this.popT -= dt) <= 0) { const p = this.pop; this.pop = null; this.s.tweens.add({ targets: p, alpha: 0, duration: 200, onComplete: () => p.destroy() }); }
    // the box
    const lap = clamp(c.laps + 1, 1, s.o.laps); if (race) this.lap.setText(`${lap}/${s.o.laps}`);
    if (race) { if (s.place !== this.lastPlace) { this.place.setText(String(s.place)); if (this.lastPlace > s.place) this.s.tweens.add({ targets: this.place, scale: { from: 1.5, to: 1 }, duration: 320, ease: 'Back.easeOut' }); this.lastPlace = s.place; } } else this.place.setText(c.laps < 0 ? '-' : `${lap}/${s.o.laps}`);
    this.clock.setText(c.done ? lapText(race ? c.done : c.last) : c.laps < 0 && !race ? '-:--.-' : lapText(Math.max(0.001, s.time - (c.laps < 0 ? 0 : c.lapStart)), 1));
    const best = Math.min(c.best, race ? Infinity : this.bestLap || Infinity); this.best.setText(isFinite(best) ? lapText(best) : '-:--.---');
    // the tower, four times a second
    this.tower.update(dt);
    if ((this.towerT -= dt) <= 0) {
      this.towerT = 0.25; this.tower.weather(s.rain > 0.4 ? 'ps-w-wet' : s.o.weather === 'rainLater' ? 'ps-w-rainLater' : 'ps-w-dry'); if (race) this.tower.title(`${Math.min(s.o.laps, Math.max(1, (s.order[0]?.laps ?? 0) + 1))}/${s.o.laps}`);
      this.tower.set(race ? s.order.map((o, i) => ({ id: o.id, code: o.human ? t('hYou') : o.who.code, color: TEAMS[o.team].main, tyre: o.tyre, me: o.human, peer: o === s.peer, value: o.out ? t('hOut') : o.mode === 'pit' ? 'PIT' : i === 0 || s.time < 3 ? '' : gapShort(s.gap(s.order[i - 1], o)) })) : this.extra?.() ?? []);
    }
    // the map
    const g = this.dots.clear(), M = this.xf; for (let i = s.cars.length - 1; i >= 0; i--) { const o = s.cars[i]; if (o.gone) continue; const x = o.x * M.k + M.x, y = o.z * M.k + M.z, peer = o === s.peer, r = o.human || peer ? 5.6 : 4; g.fillStyle(0x07040e, 1).fillCircle(x, y, r + 1.6).fillStyle(o.human ? 0xffffff : peer ? 0x7ae8ff : TINT[o.team], 1).fillCircle(x, y, r); if (o.human) g.fillStyle(PURPLE, 1).fillCircle(x, y, r - 2.2); }
    this.dash(c, dt); this.plan(c, dt);
  }

  /** The car from above: what is whole is calm, what is damaged yellow, what is broken red. */
  private plan(c: Car, dt: number): void {
    const g = this.hurt, box = this.hurtBox; if (!g || !box) return; g.clear(); const p = c.parts, bad = c.damage;
    if (bad > this.was + 0.04) { this.hurtT = 1.6; this.s.tweens.add({ targets: box, scale: { from: 1.25, to: 1 }, duration: 360, ease: 'Back.easeOut' }); } this.was = bad; this.hurtT = Math.max(0, this.hurtT - dt);
    const blink = this.hurtT > 0 && Math.sin(this.hurtT * 22) > 0.2, tone = (q: number): number => (blink && q > 0.02 ? 0xffffff : q < 0.02 ? CALM : q < 0.4 ? YELLOW : RED), n = wingGone(p);
    // the wing in two halves, then the wheels where they stand: bent ones turned, a missing one an empty outline
    for (const sd of [1, -1]) { const x = sd > 0 ? -25 : 4, off = n === 2 || (n === 1 && p.side === sd); if (off) g.lineStyle(1.5, RED, 0.9).strokeRoundedRect(x, -43, 21, 6, 2); else g.fillStyle(tone(n ? 0.02 : p.wing * 0.9), 1).fillRoundedRect(x, -43, 21, 6, 2); }
    if (p.tail >= TAIL_GONE) g.lineStyle(1.5, RED, 0.9).strokeRoundedRect(-16, 38, 32, 6, 2); else g.fillStyle(tone(p.tail * 0.9), 1).fillRoundedRect(-16, 38, 32, 6, 2);
    for (let i = 0; i < 4; i++) {
      const sd = sideOf(i), x = -sd * 21, y = i < 2 ? -23 : 29, w = i < 2 ? 9 : 11, h = 21, q = Math.max(p.air[i], p.bent[i]), a = p.bent[i] * 0.5 * -sd;
      const at = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([u, v]) => new Phaser.Math.Vector2(x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)));
      if (p.lost === i) g.lineStyle(1.5, RED, 0.9).strokePoints(at, true, true); else g.fillStyle(tone(p.air[i] > 0 ? 1 : q), 1).fillPoints(at, true, true);
    }
    if (airless(p) > 0) { const r = 0.5 + 0.5 * Math.sin(performance.now() * 0.008); g.lineStyle(2.5, RED, r).strokeRoundedRect(-CAR_W / 2 + 4, -CAR_H / 2 + 6, CAR_W - 8, CAR_H - 10, 8); }
  }

  private dash(c: Car, dt: number): void {
    const g = this.live.clear(), rev = clamp((c.rpm - 0.45) / 0.55, 0, 1), n = Math.round(rev * 13);
    for (let i = 0; i < 12; i++) g.fillStyle(i < n ? (i < 5 ? GREEN : i < 9 ? RED : 0xb067ff) : 0x2a2338, 1).fillRoundedRect(-162 + i * 27.2, -46, 23, 11, 3);
    // pedals beside the gear
    for (const [x, v, col] of [[-50, c.brake, RED], [42, c.gas, GREEN]] as const) { g.fillStyle(0x07040e, 0.9).fillRoundedRect(x, -20, 9, 64, 3); const h = 62 * clamp(v, 0, 1); if (h > 1) g.fillStyle(col, 1).fillRect(x + 1.5, 43 - h, 6, h); }
    // the tyre's life round its disc
    const left = 1 - c.wear, a0 = -Math.PI / 2; g.lineStyle(5, 0x07040e, 0.9).beginPath().arc(96, 14, 29, 0, 6.3).strokePath(); g.lineStyle(4, left > 0.45 ? GREEN : left > 0.22 ? YELLOW : RED, 1).beginPath().arc(96, 14, 29, a0, a0 + Math.PI * 2 * Math.max(0.02, left)).strokePath();
    // battery and wing
    g.fillStyle(0x07040e, 0.9).fillRoundedRect(154, -5, 42, 16, 4); g.fillStyle(c.boosting ? 0xffffff : c.battery > 0.2 ? 0xb067ff : RED, 1).fillRect(156, -3, 38 * clamp(c.battery, 0, 1), 12);
    g.fillStyle(c.wing ? GREEN : 0x2a2338, 1).fillRoundedRect(130, 22, 66, 22, 5); this.wing.setAlpha(c.wing ? 1 : 0.55);
    this.gear.setText(c.gear < 0 ? 'R' : c.mode === 'hold' ? 'N' : String(c.gear + 1)); this.speed.setText(String(Math.round(Math.abs(c.v) * KMH)));
    const k = 'ps-t-' + c.tyre; if (this.tyre.texture.key !== k) this.tyre.setTexture(k).setDisplaySize(50, 50);
    this.pit.setVisible(c.pitCall); if (c.pitCall) { this.pitT += dt; this.pit.setAlpha(0.72 + 0.28 * Math.sin(this.pitT * 7)); const p = 'ps-t-' + c.pitTyre; if (this.pitTyre.texture.key !== p) this.pitTyre.setTexture(p).setDisplaySize(36, 36); }
  }
}
const CALM = 0x9d8bc4;
/** The body of the car from above, without its wheels and its wings. */
function carPlan(s: Phaser.Scene): string {
  return bake(s, 'ps-carplan', CAR_W, CAR_H, (c) => {
    c.translate(CAR_W / 2, CAR_H / 2 - 2); c.fillStyle = '#6b5a92'; c.strokeStyle = '#6b5a92'; c.lineWidth = 2;
    for (const y of [-26, -20, 26, 32]) { c.beginPath(); c.moveTo(-20, y); c.lineTo(20, y); c.stroke(); }
    c.beginPath(); c.moveTo(-2.5, -44); c.lineTo(2.5, -44); c.lineTo(5, -14); c.lineTo(12, -6); c.lineTo(13, 14); c.lineTo(6, 34); c.lineTo(-6, 34); c.lineTo(-13, 14); c.lineTo(-12, -6); c.lineTo(-5, -14); c.closePath(); c.fill();
    c.fillStyle = '#1a1326'; c.beginPath(); c.ellipse(0, -4, 4, 7, 0, 0, 7); c.fill();
  });
}
const TINT = TEAMS.map((q) => Phaser.Display.Color.HexStringToColor(q.main).color);
const gapShort = (v: number): string => (v > 99 ? '+99' : `+${v.toFixed(v >= 10 ? 1 : 2)}`);

/** The plan's coordinates (metres) to the map plate's. */
function mapXf(d: CircuitDef, w: number, h: number): { k: number; x: number; z: number } {
  const xs = d.p.map((q) => q[0] * 10), zs = d.p.map((q) => q[1] * 10), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = mapPath(d, 0, 0, w - 34, h - 34).k;
  return { k, x: (-(x0 + x1) / 2) * k, z: (-(z0 + z1) / 2) * k };
}
function miniMap(s: Phaser.Scene, d: CircuitDef, w: number, h: number): string {
  return bake(s, `ps-hudmap-${d.id}-${w}`, w, h, (c) => { const m = mapPath(d, 17, 17, w - 34, h - 34), [x, y, ux, uz] = m.start; c.lineJoin = 'round'; c.lineWidth = 8; c.strokeStyle = 'rgba(0,0,0,0.7)'; c.stroke(m.path); c.lineWidth = 4.2; c.strokeStyle = '#cfc3ea'; c.stroke(m.path); c.lineWidth = 3.4; c.strokeStyle = css(PURPLE); c.beginPath(); c.moveTo(x - uz * 8, y + ux * 8); c.lineTo(x + uz * 8, y - ux * 8); c.stroke(); });
}

// ------------------------------------------------------------------ the radio and the shouts

export class Radio {
  private line: Phaser.GameObjects.Container | null = null; private key = ''; private left = 0; private rank = 0;
  private live = new Set<Phaser.GameObjects.Container>();
  /** While the start lights hang in the middle, the line sits above them. */
  lights = false;
  constructor(private s: Phaser.Scene) {}
  /** The engineer speaks: a higher rank talks over a lower one. */
  say(key: string, vars?: Record<string, string | number>, rank = 1, sec = 3.4): boolean {
    const id = key + JSON.stringify(vars ?? ''); if (this.line && (this.key === id || rank < this.rank)) return false; this.clearLine(true);
    const s = this.s, g = geo().talk, text = t(key, vars), lines = wrapLines(text, S_WORD, talkW()), lh = 31, labels = lines.map((l, i) => labelAt(s, 0, (i - (lines.length - 1) / 2) * lh, l, S_WORD, 0)), w = Math.ceil((Math.max(...lines.map((l) => labelWidth(l, S_WORD))) + 92) / 40) * 40, h = 20 + lines.length * lh, c = s.add.container(g.x, (this.lights && isLandscape() ? 116 : g.y) + (h - 51) / 2).setDepth(8900);
    c.add([s.add.image(0, 0, board(s, w, h)), s.add.image(-w / 2 + 34, 0, 'ps-radio').setDisplaySize(36, 36)]); labels.forEach((l) => { l.x = -w / 2 + 62; }); c.add(labels);
    c.setScrollFactor(0, 0, true).setAlpha(0); s.tweens.add({ targets: c, alpha: 1, x: { from: g.x - 24, to: g.x }, duration: 160, ease: 'Cubic.easeOut' });
    this.line = c; this.key = id; this.left = sec; this.rank = rank; return true;
  }
  private clearLine(now = false): void { const c = this.line; if (!c) return; this.line = null; this.rank = 0; if (now) { this.s.tweens.killTweensOf(c); c.destroy(); } else this.s.tweens.add({ targets: c, alpha: 0, duration: 200, onComplete: () => c.destroy() }); }
  shout(text: string, st: LabelStyle, hold = 800, y = geo().shout): void {
    const s = this.s, W = s.scale.width, c = s.add.container(W / 2, y).setDepth(7000); c.add(fitWidth(labelAt(s, 0, 0, text, st), W - 80)); c.setScrollFactor(0, 0, true);
    for (const o of this.live) { s.tweens.killTweensOf(o); s.tweens.add({ targets: o, alpha: 0, y: o.y - 40, duration: 110, onComplete: () => { this.live.delete(o); o.destroy(); } }); }
    this.live.add(c); c.setScale(0.5); s.tweens.add({ targets: c, scale: 1, duration: 190, ease: 'Back.easeOut' });
    s.tweens.add({ targets: c, alpha: 0, y: y - 26, delay: 190 + hold, duration: 240, onComplete: () => { this.live.delete(c); c.destroy(); } });
  }
  update(dt: number): void { if (this.line && (this.left -= dt) <= 0) this.clearLine(); }
  clear(): void { this.clearLine(true); this.live.forEach((c) => { this.s.tweens.killTweensOf(c); c.destroy(); }); this.live.clear(); }
}

// ------------------------------------------------------------------ the curtain between screens

/** The curtain between two worlds: carbon with leaning edges and the three sector colours. */
export function curtainKey(s: Phaser.Scene): string {
  const { width: W, height: H } = s.scale, w = Math.round(W * 1.3) + H * 0.3, k = H * 0.15;
  return bake(s, `ps-curtain-${W}`, w, H, (c) => {
    const p = lean(0, 0, w, H, k * 2, 0); c.fillStyle = css(PURPLE); c.fill(p); const q = lean(16, 0, w - 32, H, k * 2, 0); c.save(); c.clip(q); const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1d1629'); g.addColorStop(1, '#0c0814'); c.fillStyle = g; c.fillRect(0, 0, w, H); weave(c, 0, 0, w, H, 0.03); sectorStrip(c, w * 0.3, H * 0.86, w * 0.4, 6); c.restore();
  });
}
