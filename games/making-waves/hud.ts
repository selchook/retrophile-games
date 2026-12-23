// Making Waves: the play HUD, the shouts and the hint line, painted ahead in Boot.
//   Chips: the regatta's points (core, top left); the place, the lap or gate and the clock; the boost
//   gauge (race), the wind dial (sailing), the trick score with its multiplier and the score to beat
//   (wakeboard), the gap to the ghost (slalom); a map of the course with everybody on it.
//   Landscape: one row on top, gauge or dial under the points, the map under the pause button.
//   Portrait: place, lap and clock on row two, the rest under them.
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, glyphAtlas, bakePara, wrapLines, hudChip, labelAt, fitWidth, GlyphText, hudRightEdge, labelWidth,
  HUD_CHIP_H, HUD_GAP, HUD_MARGIN, HUD_ROW2_Y, HUD_ROW_Y, type HudChip, type LabelStyle,
} from '@core';
import type { Course } from './course';
import { makeArt } from './art';
import { CORAL, INK, SUN } from './paint';
import { PLAYER_COLOR, RACE_LAPS, clamp, wrapPi, type EventKind } from './defs';

export const S_COUNT: LabelStyle = { size: 150, fill: ['#ffffff', '#fff2c0', '#ffc93a'], stroke: INK, strokeWidth: 18 };
export const S_SHOUT: LabelStyle = { size: 66, fill: ['#ffffff', '#dff6ff', '#6fd4ff'], stroke: INK, strokeWidth: 11 };
export const S_GOOD: LabelStyle = { size: 44, fill: ['#ffffff', '#d8ffd8', '#5fdc7a'], stroke: INK, strokeWidth: 9 };
export const S_BAD: LabelStyle = { size: 44, fill: ['#ffffff', '#ffd8cc', '#ff7a5a'], stroke: INK, strokeWidth: 9 };
export const S_TRICK: LabelStyle = { size: 40, fill: ['#ffffff', '#fff2c0', '#ffc93a'], stroke: INK, strokeWidth: 8 };
export const S_POINTS: LabelStyle = { size: 54, fill: ['#ffffff', '#fff2c0', '#ffc93a'], stroke: INK, strokeWidth: 9 };
export const S_SUB: LabelStyle = { size: 28, color: '#ffffff', stroke: INK, strokeWidth: 7 };
export const S_HINT: LabelStyle = { size: 24, color: '#ffffff', stroke: INK, strokeWidth: 6, body: true };
const NUM = '0123456789+-−×.:/';

export const HINTS = ['t_boost', 't_slide', 't_wakeHold', 't_wakeGo', 't_wakeSpin', 't_fallSpin', 't_fallFlip', 't_fallBuoy', 't_wind', 't_chuteUp', 't_chuteDown', 't_gate', 't_back', 't_gas', 't_gasKey', 't_sheet', 't_sheetKey'];
const hintW = (): number => (isLandscape() ? 720 : 600);

export function prebakePlay(scene: Phaser.Scene): void {
  makeArt(scene);
  for (const k of ['three', 'two', 'one', 'startNow']) labelTexture(scene, t(k), S_COUNT);
  for (let n = 2; n <= RACE_LAPS; n++) labelTexture(scene, t('lapN', { n }), S_SHOUT);
  for (const k of ['lastLap', 'finish', 'timeUp', 'cChampion', 'cSecond', 'cThird', 'cRest']) labelTexture(scene, t(k), S_SHOUT);
  for (const k of ['clean', 'bigAir']) labelTexture(scene, t(k), S_GOOD);
  for (const k of ['missed', 'splash']) labelTexture(scene, t(k), S_BAD);
  for (const k of ['spin', 'flip', 'flip2', 'grab', 'pop', 'air']) labelTexture(scene, t(k), S_TRICK);
  for (const k of ['cRestSub', 'cOpen_port', 'cOpen_fjord', 'cBoat']) labelTexture(scene, t(k), S_SUB);
  for (const k of HINTS) bakePara(scene, t(k), S_HINT, hintW());
  for (const s of [S_POINTS, S_TRICK, S_BAD, S_GOOD, S_SUB]) glyphAtlas(scene, s, NUM);
}

const MAP = { land: { w: 172, h: 124 }, port: { w: 142, h: 112 } };

export interface HudState {
  place: number; of: number; time: number;
  lap?: number; laps?: number; gate?: number; gates?: number; penalty?: number; gap?: number;
  gauge?: number; boosting?: boolean;
  score?: number; mult?: number; left?: number; target?: { name: string; score: number } | null;
  heading?: number; drive?: number; spin?: boolean; gust?: number;
}
export interface Dot { x: number; z: number; color: number; me?: boolean }

export class PlayHud {
  private land = isLandscape();
  private place: HudChip; private mid: HudChip; private clock: HudChip;
  private extra: HudChip | null = null;
  private map: HudChip | null = null; private mapBg!: Phaser.GameObjects.Graphics; private dots!: Phaser.GameObjects.Graphics;
  private xf = { k: 1, x0: 0, z0: 0 };
  private gauge: HudChip | null = null; private bar: Phaser.GameObjects.Graphics | null = null;
  private dial: HudChip | null = null; private needle: Phaser.GameObjects.Graphics | null = null;
  private last = { place: 0, mid: '', clock: '', extra: '' };
  private chips: HudChip[] = [];

  constructor(private scene: Phaser.Scene, readonly kind: EventKind, private course: Course) {
    const add = (c: HudChip): HudChip => { this.chips.push(c); return c; };
    this.place = add(hudChip(scene, 0, 0, { text: '6/6', size: 28, icon: 'mw-flag', iconSize: 28, minWidth: 104, color: '#ffe07a' }));
    this.mid = add(hudChip(scene, 0, 0, { text: ' ', size: 24, label: t(kind === 'wake' ? 'n_tricks' : kind === 'slalom' ? 'n_gate' : 'n_lap') }));
    this.clock = add(hudChip(scene, 0, 0, { text: '0:00.0', size: 24, icon: 'mw-clock', iconSize: 26, minWidth: 124 }));
    if (kind === 'slalom' || kind === 'wake') this.extra = add(hudChip(scene, 0, 0, { text: ' ', size: 22, color: '#ffffff', ...(kind === 'slalom' ? { label: t('n_ghost') } : { icon: 'mw-flag', iconSize: 24 }) }));
    if (kind === 'race') {
      this.bar = scene.add.graphics(); this.bar.setData('chipWidth', 176);
      this.gauge = add(hudChip(scene, 0, 0, { items: [this.bar], icon: 'mw-bolt', iconSize: 34, minWidth: 232 }));
    }
    if (kind === 'sail') {
      this.needle = scene.add.graphics(); this.needle.setData('chipWidth', 128);
      this.dial = add(hudChip(scene, 0, 0, { items: [this.needle], height: 146, minWidth: 146 }));
    }
    if (kind !== 'wake') {
      const m = this.land ? MAP.land : MAP.port;
      this.mapBg = scene.add.graphics(); this.mapBg.setData('chipWidth', m.w);
      this.map = add(hudChip(scene, 0, 0, { height: m.h + 16, items: [this.mapBg], minWidth: m.w + 18 }));
      this.dots = scene.add.graphics(); this.map.add(this.dots); this.map.setScrollFactor(0, 0, true);
      this.drawMap(m.w, m.h);
    }
    this.layout();
  }

  private drawMap(w: number, h: number): void {
    const pts = this.course.outline(6), g = this.mapBg, pad = 10;
    const xs = pts.map((p) => -p.x), zs = pts.map((p) => -p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
    const k = Math.min((w - pad * 2) / (x1 - x0), (h - pad * 2) / (z1 - z0));
    this.xf = { k, x0: -(x0 + x1) / 2 * k, z0: -(z0 + z1) / 2 * k };
    const draw = (lw: number, col: number, a: number): void => { g.lineStyle(lw, col, a); g.beginPath(); pts.forEach((_p, i) => { const x = this.xf.x0 + xs[i] * k, y = this.xf.z0 + zs[i] * k; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); g.strokePath(); };
    draw(9, 0x041c36, 0.6); draw(5.5, 0x7fdcff, 1);
    const p = this.course.at(0), nx = -Math.cos(p.h) , nz = Math.sin(p.h);
    g.lineStyle(4, 0xffffff, 1).lineBetween(this.xf.x0 + (-p.x - nx * 9) * k, this.xf.z0 + (-p.z - nz * 9) * k, this.xf.x0 + (-p.x + nx * 9) * k, this.xf.z0 + (-p.z + nz * 9) * k);
  }

  private layout(): void {
    const W = this.scene.scale.width, M = HUD_MARGIN, G = HUD_GAP;
    if (this.land) {
      const total = this.place.chipWidth + this.mid.chipWidth + this.clock.chipWidth + G * 2;
      let x = W / 2 - total / 2;
      for (const c of [this.place, this.mid, this.clock]) { c.setAnchor(x, HUD_ROW_Y, 'left'); x += c.chipWidth + G; }
      this.extra?.setAnchor(W / 2, HUD_ROW2_Y, 'center');
      this.gauge?.setAnchor(M, HUD_ROW2_Y, 'left');
      this.dial?.setAnchor(M, HUD_ROW2_Y - HUD_CHIP_H / 2 + 73, 'left');
      this.map?.setAnchor(W - M, HUD_ROW2_Y - HUD_CHIP_H / 2 + 12 + (MAP.land.h + 16) / 2, 'right');
    } else {
      this.place.setAnchor(M, HUD_ROW2_Y, 'left');
      this.mid.setAnchor(this.place.right + G, HUD_ROW2_Y, 'left');
      this.clock.setAnchor(this.kind === 'wake' ? this.mid.right + G : hudRightEdge(this.scene) - 4, this.kind === 'wake' ? HUD_ROW2_Y : HUD_ROW_Y, this.kind === 'wake' ? 'left' : 'right');
      const r3 = HUD_ROW2_Y + HUD_CHIP_H + G + 4;
      this.extra?.setAnchor(M, r3, 'left');
      this.gauge?.setAnchor(M, r3, 'left');
      this.dial?.setAnchor(M, r3 - HUD_CHIP_H / 2 + 73, 'left');
      this.map?.setAnchor(W - M, HUD_ROW2_Y - HUD_CHIP_H / 2 + 14 + (MAP.port.h + 16) / 2, 'right');
    }
  }

  setVisible(v: boolean): void { for (const c of this.chips) c.setVisible(v); }
  destroy(): void { for (const c of this.chips) c.destroy(); this.chips = []; }

  update(s: HudState, dots: Dot[], time: number): void {
    const L = this.last;
    let moved = false;
    if (s.place !== L.place) {
      this.place.setText(`${s.place}/${s.of}`).setTextColor(s.place === 1 ? '#ffe07a' : s.place <= 3 ? '#ffffff' : '#ffb4a0');
      if (L.place && s.place < L.place) this.scene.tweens.add({ targets: this.place, scale: { from: 1.22, to: 1 }, duration: 260, ease: 'Back.easeOut' });
      L.place = s.place; moved = true;
    }
    const mid = this.kind === 'wake' ? `${s.score}` + (s.mult! > 1.01 ? ` ×${s.mult!.toFixed(1)}` : '') : this.kind === 'slalom' ? `${s.gate}/${s.gates}` : `${s.lap}/${s.laps}`;
    if (mid !== L.mid) { this.mid.setText(mid); L.mid = mid; moved = true; }
    const d = Math.floor((this.kind === 'wake' ? s.left! : s.time) * 10), m = Math.floor(d / 600), clk = `${m}:${String(Math.floor((d % 600) / 10)).padStart(2, '0')}.${d % 10}`;
    if (clk !== L.clock) { this.clock.setText(clk); L.clock = clk; }
    if (this.extra) {
      const g = s.gap ?? 0, x = this.kind === 'slalom' ? (g > 0 ? '+' : '−') + Math.abs(g).toFixed(1) : s.target ? `${s.target.name} ${s.target.score}` : '';
      if (x !== L.extra) { this.extra.setText(x || ' ').setVisible(!!x); if (this.kind === 'slalom') this.extra.setTextColor(g > 0.05 ? '#ffb4a0' : '#a8ffb8'); L.extra = x; moved = true; }
    }
    if (moved) this.layout();
    if (this.bar) {
      const g = this.bar, w = 172, k = clamp(s.gauge ?? 0, 0, 1);
      g.clear().fillStyle(0x03142a, 0.8).fillRoundedRect(-w / 2, -10, w, 20, 10);
      if (k > 0.03) g.fillStyle(s.boosting ? 0xfff0a0 : k >= 0.25 ? CORAL : 0x8a9fb4, 1).fillRoundedRect(-w / 2 + 2, -8, Math.max(16, (w - 4) * k), 16, 8).fillStyle(0xffffff, 0.35).fillRoundedRect(-w / 2 + 6, -6, Math.max(6, (w - 12) * k), 4, 2);
      if (s.boosting) g.lineStyle(3, SUN, 0.6 + Math.sin(time * 20) * 0.4).strokeRoundedRect(-w / 2, -10, w, 20, 10);
    }
    if (this.needle) this.drawDial(s, time);
    if (this.map) {
      const g = this.dots.setPosition(this.mapBg.x, this.mapBg.y).clear(), k = this.xf.k;
      for (const o of dots) {
        const x = this.xf.x0 - o.x * k, y = this.xf.z0 - o.z * k, r = o.me ? 6.5 : 4.6;
        g.fillStyle(0x041c36, 1).fillCircle(x, y, r + 1.8).fillStyle(o.me ? PLAYER_COLOR : o.color, 1).fillCircle(x, y, r);
        if (o.me) g.lineStyle(2, 0xffffff, 1).strokeCircle(x, y, r + 1);
      }
    }
  }

  /** The wind dial, seen from the boat: it points up. Red: too close to the wind. Green: balloon sail. */
  private drawDial(s: HudState, time: number): void {
    const g = this.needle!.clear(), R = 60, wind = this.course.wind;
    // where the wind comes from, seen from the bow (0: dead ahead), clockwise
    const from = -wrapPi(wind - (s.heading ?? 0)), A = -Math.PI / 2 + from;
    const sector = (a: number, b: number, col: number, al: number): void => { g.fillStyle(col, al); g.slice(0, 0, R, A + a, A + b, false); g.fillPath(); };
    g.fillStyle(0x0b3d6a, 1).fillCircle(0, 0, R);
    const NG = 0.7, SP = (102 * Math.PI) / 180;
    sector(-NG, NG, 0xe5483a, 0.85);
    sector(SP, Math.PI * 2 - SP, 0x2fae6a, 0.8);
    g.lineStyle(3, 0xffffff, 0.9).strokeCircle(0, 0, R);
    // the wind's arrow, blowing in from the rim
    const c = Math.cos(A), q = Math.sin(A), puff = 3 * Math.sin(time * 5);
    const tip = 24 + puff, tail = R - 4 + puff * 0.3;
    g.lineStyle(9, 0x041c36, 1).lineBetween(c * tail, q * tail, c * (tip + 8), q * (tip + 8)).lineStyle(5, 0xffffff, 1).lineBetween(c * tail, q * tail, c * (tip + 8), q * (tip + 8));
    g.fillStyle(0x041c36, 1).fillTriangle(c * (tip - 6), q * (tip - 6), c * (tip + 14) - q * 13, q * (tip + 14) + c * 13, c * (tip + 14) + q * 13, q * (tip + 14) - c * 13);
    g.fillStyle(0xffffff, 1).fillTriangle(c * (tip - 1), q * (tip - 1), c * (tip + 12) - q * 9, q * (tip + 12) + c * 9, c * (tip + 12) + q * 9, q * (tip + 12) - c * 9);
    // the boat, bow up
    g.fillStyle(0x041c36, 1).fillEllipse(0, 1, 21, 42).fillStyle(SUN, 1).fillEllipse(0, 1, 15, 36).fillStyle(s.spin ? 0x2fae6a : 0xffffff, 1).fillCircle(0, s.spin ? -10 : 0, 5);
  }
}

// ------------------------------------------------------------------ the shouts and the hint line

export class Callouts {
  private hint: Phaser.GameObjects.Container | null = null;
  private hintKey = ''; private hintT = 0;
  private live = new Set<Phaser.GameObjects.Container>();
  constructor(private scene: Phaser.Scene) {}

  private y(k: number): number { return this.scene.scale.height * k; }

  /** A word that pops in the middle and fades. */
  shout(text: string, style: LabelStyle, o: { y?: number; hold?: number; sub?: string } = {}): Phaser.GameObjects.Container {
    const s = this.scene, W = s.scale.width, c = s.add.container(W / 2, o.y ?? this.y(isLandscape() ? 0.3 : 0.335)).setDepth(7000).setScrollFactor(0);
    c.add(fitWidth(labelAt(s, 0, 0, text, style), W - 90));
    if (o.sub) c.add(fitWidth(labelAt(s, 0, 56, o.sub, S_SUB), W - 80));
    this.pop(c, o.hold ?? 700);
    return c;
  }

  private pop(c: Phaser.GameObjects.Container, hold: number): void {
    const s = this.scene;
    // one at a time: a new shout pushes the last one out
    for (const o of this.live) { s.tweens.killTweensOf(o); s.tweens.add({ targets: o, alpha: 0, y: o.y - 46, scale: o.scale * 0.7, duration: 110, onComplete: () => { this.live.delete(o); o.destroy(); } }); }
    this.live.add(c);
    c.setScale(0.4);
    s.tweens.add({ targets: c, scale: 1, duration: 190, ease: 'Back.easeOut' });
    s.tweens.add({ targets: c, alpha: 0, y: c.y - 30, delay: 190 + hold, duration: 240, onComplete: () => { this.live.delete(c); c.destroy(); } });
  }

  /** Bad news in numbers under a shout (+3.0 s). */
  points(x: number, y: number, s: string): GlyphText { return new GlyphText(this.scene, x, y, s, S_BAD, 0.5, NUM); }

  /** A trick's name, piece by piece, with its points under it. */
  trick(parts: { n?: string; k: string }[], points: number, mult: number): void {
    const s = this.scene, W = s.scale.width, c = s.add.container(W / 2, this.y(isLandscape() ? 0.27 : 0.31)).setDepth(7000).setScrollFactor(0);
    const row = s.add.container(0, 0), bits: Phaser.GameObjects.GameObject[] = [];
    let x = 0;
    parts.forEach((p, i) => {
      if (i) { const plus = new GlyphText(s, x + 14, 1, '+', S_TRICK, 0.5, NUM); bits.push(plus); x += 34; }
      if (p.n) { const g = new GlyphText(s, x, 1, p.n, S_TRICK, 0, NUM); bits.push(g); x += g.textWidth + 12; }
      const l = labelAt(s, x, 0, t(p.k), S_TRICK, 0); bits.push(l); x += labelWidth(t(p.k), S_TRICK);
    });
    row.add(bits); row.x = -x / 2; c.add(row);
    if (x > W - 60) c.each((o: Phaser.GameObjects.Container) => { o.setScale((W - 60) / x); o.x *= (W - 60) / x; });
    c.add(new GlyphText(s, 0, 54, `+${points}` + (mult > 1.01 ? `×${mult.toFixed(1)}` : ''), S_POINTS, 0.5, NUM));
    this.pop(c, 900);
  }

  /** The hint line, low on the screen (portrait: over the pads); the same hint does not restart while it is up. */
  tip(key: string, sec = 3.2): void {
    if (this.hint && this.hintKey === key) { this.hintT = Math.max(this.hintT, sec * 0.5); return; }
    this.clearTip();
    const s = this.scene, W = s.scale.width, lines = wrapLines(t(key), S_HINT, hintW()), h = lines.length * 31;
    const c = s.add.container(W / 2, isLandscape() ? s.scale.height - 66 : s.scale.height - 244).setDepth(6900).setScrollFactor(0);
    lines.forEach((l, i) => c.add(labelAt(s, 0, -h / 2 + 15 + i * 31, l, S_HINT)));
    c.setAlpha(0);
    s.tweens.add({ targets: c, alpha: 1, duration: 160 });
    this.hint = c; this.hintKey = key; this.hintT = sec;
  }

  clearTip(): void { this.hint?.destroy(); this.hint = null; this.hintKey = ''; }
  update(dt: number): void { if (this.hint && (this.hintT -= dt) <= 0) this.clearTip(); }
  clear(): void { this.clearTip(); this.live.forEach((c) => { this.scene.tweens.killTweensOf(c); c.destroy(); }); this.live.clear(); }
}
