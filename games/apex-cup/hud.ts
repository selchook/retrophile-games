// Apex Cup: the race HUD. Every readout sits in a core chip (hudChip): the place in the race, the
// lap, the cash, the nitro and spring stock (desktop; the touch buttons carry their own counts),
// the online rival, and a minimap of the circuit with a dot per car. Landscape puts them in one row
// under the score; portrait stacks them in two rows. The small icons are painted once (in Boot).
import { Phaser, hudChip, HudChip, Hud, HUD_ROW_Y, HUD_ROW2_Y, HUD_CHIP_H, HUD_MARGIN, HUD_GAP, hudRightEdge, t, isLandscape } from '@core';
import type { BuiltTrack } from './track';
import type { Car } from './sim';
import { ordinal, money } from './strings';

export const ICON = { coin: 'ac-i-coin', nitro: 'ac-i-nitro', hop: 'ac-i-hop', flag: 'ac-i-flag', cup: 'ac-i-cup' };

/** Paints the HUD icons (64 px canvases) once. */
export function paintHudIcons(scene: Phaser.Scene): void {
  const make = (key: string, draw: (c: CanvasRenderingContext2D) => void) => {
    if (scene.textures.exists(key)) return;
    const tex = scene.textures.createCanvas(key, 64, 64)!;
    const c = tex.getContext();
    c.lineJoin = 'round';
    draw(c);
    tex.refresh();
  };
  make(ICON.coin, (c) => {
    const g = c.createRadialGradient(26, 24, 4, 32, 32, 28);
    g.addColorStop(0, '#fff3a8'); g.addColorStop(0.6, '#ffc83a'); g.addColorStop(1, '#c98a12');
    c.fillStyle = g; c.beginPath(); c.arc(32, 32, 26, 0, Math.PI * 2); c.fill();
    c.lineWidth = 4; c.strokeStyle = '#8a5a08'; c.stroke();
    c.fillStyle = '#8a5a08'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('$', 32, 34);
  });
  make(ICON.nitro, (c) => {
    c.fillStyle = '#e8554f'; c.strokeStyle = '#5a1410'; c.lineWidth = 4;
    c.beginPath(); c.roundRect(16, 14, 32, 44, 9); c.fill(); c.stroke();
    c.fillStyle = '#9aa3ad'; c.fillRect(25, 5, 14, 10); c.strokeRect(25, 5, 14, 10);
    c.fillStyle = '#ffd23f'; c.beginPath(); c.moveTo(36, 20); c.lineTo(24, 38); c.lineTo(32, 38); c.lineTo(28, 52); c.lineTo(41, 32); c.lineTo(33, 32); c.closePath(); c.fill();
  });
  make(ICON.hop, (c) => {
    c.strokeStyle = '#3fc46a'; c.lineWidth = 6; c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i <= 5; i++) { const y = 50 - i * 8; c.moveTo(14, y); c.lineTo(50, y - 4); }
    c.stroke();
    c.fillStyle = '#e9eef3'; c.strokeStyle = '#2a3340'; c.lineWidth = 3;
    c.beginPath(); c.roundRect(10, 52, 44, 8, 3); c.fill(); c.stroke();
    c.beginPath(); c.roundRect(10, 4, 44, 8, 3); c.fill(); c.stroke();
  });
  make(ICON.flag, (c) => {
    c.fillStyle = '#d8dde3'; c.fillRect(10, 6, 5, 54);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      c.fillStyle = (i + j) % 2 ? '#111' : '#f4f4f4';
      c.fillRect(15 + i * 10, 8 + j * 10, 10, 10);
    }
    c.strokeStyle = '#111'; c.lineWidth = 2; c.strokeRect(15, 8, 40, 30);
  });
  make(ICON.cup, (c) => {
    const g = c.createLinearGradient(0, 8, 0, 50);
    g.addColorStop(0, '#fff3a8'); g.addColorStop(1, '#d99a12');
    c.fillStyle = g; c.strokeStyle = '#7a4a06'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(16, 8); c.lineTo(48, 8); c.lineTo(44, 30); c.quadraticCurveTo(32, 42, 20, 30); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.arc(14, 18, 7, Math.PI * 0.5, Math.PI * 1.5); c.stroke();
    c.beginPath(); c.arc(50, 18, 7, -Math.PI * 0.5, Math.PI * 0.5); c.stroke();
    c.fillRect(28, 38, 8, 10); c.fillRect(20, 48, 24, 8); c.strokeRect(20, 48, 24, 8);
  });
}

const MAP = { landscape: { w: 168, h: 118 }, portrait: { w: 150, h: 112 } };

export class RaceHud {
  readonly pos: HudChip;
  readonly lap: HudChip;
  readonly cash: HudChip;
  readonly nitro: HudChip;
  readonly hop: HudChip;
  readonly rival: HudChip | null;
  private map: HudChip;
  private mapBg: Phaser.GameObjects.Graphics;
  private dots: Phaser.GameObjects.Graphics;
  private xf = { x0: 0, z0: 0, k: 1, w: 0, h: 0 };
  private shown = { pos: -1, lap: -1, laps: -1, cash: -1, nitro: -1, hop: -1, rival: '' };

  private land = isLandscape();

  constructor(private scene: Phaser.Scene, private o: { touch: boolean; online: boolean; rivalName?: string; hud: Hud | null }) {
    const land = this.land;
    this.pos = hudChip(scene, 0, 0, { text: '1/4', size: 28, icon: ICON.flag, iconSize: 28, minWidth: 100, color: '#ffe066' });
    this.lap = hudChip(scene, 0, 0, { text: ' ', size: 24 });
    this.cash = hudChip(scene, 0, 0, { text: '$0', size: 24, icon: ICON.coin, iconSize: 28, color: '#ffe9a0' });
    this.nitro = hudChip(scene, 0, 0, { text: '0', size: 24, icon: ICON.nitro, iconSize: 30 });
    this.hop = hudChip(scene, 0, 0, { text: '0', size: 24, icon: ICON.hop, iconSize: 28 });
    this.rival = o.online ? hudChip(scene, 0, 0, { text: o.rivalName ?? ' ', size: 22, color: '#bfe3ff' }) : null;
    this.cash.setVisible(!o.online);
    // the stock chips are for keyboards: the touch buttons show their own counts
    this.nitro.setVisible(!o.touch);
    this.hop.setVisible(!o.touch);
    const m = MAP[land ? 'landscape' : 'portrait'];
    this.mapBg = scene.add.graphics();
    this.mapBg.setData('chipWidth', m.w);
    this.map = hudChip(scene, 0, 0, { height: m.h + 14, items: [this.mapBg], minWidth: m.w + 16 });
    this.dots = scene.add.graphics();
    this.map.add(this.dots);
    this.map.setScrollFactor(0, 0, true);
    this.xf.w = m.w; this.xf.h = m.h;
    this.layout();
  }

  /** Places the chips around the core's score and lives (call again after the lives change). */
  layout(): void {
    const s = this.scene, W = s.scale.width, M = HUD_MARGIN, G = HUD_GAP;
    const hud = this.o.hud;
    const rowA = HUD_ROW_Y, rowB = HUD_ROW2_Y;
    const mh = this.xf.h + 14;
    if (this.land) {
      // top row: score … place + lap in the middle … cash, entries, pause; under the pause: the map
      this.pos.setAnchor(W / 2 - G / 2, rowA, 'right');
      this.lap.setAnchor(W / 2 + G / 2, rowA, 'left');
      const livesL = hud && hud.livesChip.visible ? hud.livesChip.left - G : hudRightEdge(s);
      this.cash.setAnchor(livesL, rowA, 'right');
      this.map.setAnchor(W - M, rowB - HUD_CHIP_H / 2 + mh / 2, 'right');
      this.nitro.setAnchor(M, rowB, 'left');
      this.hop.setAnchor(M + this.nitro.chipWidth + G, rowB, 'left');
      if (this.rival) this.rival.setAnchor(W / 2, rowB, 'center');
    } else {
      // portrait: row 1 is the core's (score, entries, pause); row 2: place, lap … cash; the map under the cash
      this.pos.setAnchor(M, rowB, 'left');
      this.lap.setAnchor(M + this.pos.chipWidth + G, rowB, 'left');
      this.cash.setAnchor(W - M, rowB, 'right');
      const mapTop = rowB + HUD_CHIP_H / 2 + G;
      this.map.setAnchor(W - M, this.o.online ? rowB - HUD_CHIP_H / 2 + mh / 2 : mapTop + mh / 2, 'right');
      const row3 = rowB + HUD_CHIP_H + G;
      this.nitro.setAnchor(M, row3, 'left');
      this.hop.setAnchor(M + this.nitro.chipWidth + G, row3, 'left');
      if (this.rival) this.rival.setAnchor(M, this.o.touch ? row3 : row3 + HUD_CHIP_H + G, 'left');
    }
    this.dots.setPosition(this.mapBg.x, this.mapBg.y);
  }

  /** Draws the circuit into the map once per race. */
  setTrack(tr: BuiltTrack): void {
    const ns = tr.main.nodes;
    const pad = 8;
    const spanX = tr.max.x - tr.min.x || 1, spanZ = tr.max.z - tr.min.z || 1;
    const k = Math.min((this.xf.w - pad * 2) / spanX, (this.xf.h - pad * 2) / spanZ);
    this.xf.k = k;
    this.xf.x0 = -this.xf.w / 2 + (this.xf.w - spanX * k) / 2 - tr.min.x * k;
    this.xf.z0 = -this.xf.h / 2 + (this.xf.h - spanZ * k) / 2 - tr.min.z * k;
    const g = this.mapBg;
    g.clear();
    const draw = (pts: { x: number; z: number }[], closed: boolean, w: number, col: number, a: number) => {
      g.lineStyle(w, col, a);
      g.beginPath();
      pts.forEach((p, i) => { const x = this.xf.x0 + p.x * k, y = this.xf.z0 + p.z * k; if (i) g.lineTo(x, y); else g.moveTo(x, y); });
      if (closed) g.closePath();
      g.strokePath();
    };
    draw(ns, true, 7, 0x000000, 0.35);
    for (const f of tr.forks) draw(f.path.nodes, false, 7, 0x000000, 0.35);
    draw(ns, true, 4, 0xe9eef3, 0.95);
    for (const f of tr.forks) draw(f.path.nodes, false, 4, 0xe9eef3, 0.95);
    // the start line
    const s0 = ns.reduce((b, n) => (Math.abs(n.s - tr.startS) < Math.abs(b.s - tr.startS) ? n : b), ns[0]);
    g.fillStyle(0xff4a3a, 1).fillCircle(this.xf.x0 + s0.x * k, this.xf.z0 + s0.z * k, 3.5);
  }

  /** The dots: rivals in their colours, the player last and larger, with a white ring. */
  update(cars: Car[], colors: number[], me: Car, peer: Car | null): void {
    const g = this.dots;
    g.clear();
    const k = this.xf.k;
    for (const c of cars) {
      if (c === me) continue;
      const x = this.xf.x0 + c.x * k, y = this.xf.z0 + c.z * k;
      g.fillStyle(0x000000, 0.5).fillCircle(x, y + 1, 5);
      g.fillStyle(colors[c.id], 1).fillCircle(x, y, c === peer ? 5 : 4);
    }
    const x = this.xf.x0 + me.x * k, y = this.xf.z0 + me.z * k;
    g.fillStyle(0xffffff, 1).fillCircle(x, y, 6.5);
    g.fillStyle(colors[me.id], 1).fillCircle(x, y, 4.5);
  }

  setPlace(p: number, n: number): void {
    if (p === this.shown.pos) return;
    const up = this.shown.pos > 0 && p < this.shown.pos;
    this.shown.pos = p;
    this.pos.setText(t('posOf', { p: ordinal(p), n }));
    this.pos.setTextColor(p === 1 ? '#ffe066' : p <= 3 ? '#ffffff' : '#ff9a8a');
    if (!this.land) this.lap.setAnchor(HUD_MARGIN + this.pos.chipWidth + HUD_GAP, this.lap.y, 'left');
    if (up) this.scene.tweens.add({ targets: this.pos, scale: { from: 1.25, to: 1 }, duration: 260, ease: 'Back.easeOut' });
  }

  setLap(lap: number, laps: number): void {
    if (lap === this.shown.lap && laps === this.shown.laps) return;
    this.shown.lap = lap; this.shown.laps = laps;
    this.lap.setText(t('lapOf', { n: lap, m: laps }));
    this.lap.setTextColor(lap === laps ? '#ffd23f' : '#ffffff');
  }

  setCash(n: number): void {
    if (n === this.shown.cash) return;
    const more = this.shown.cash >= 0 && n > this.shown.cash;
    this.shown.cash = n;
    this.cash.setText(money(n));
    if (more) this.scene.tweens.add({ targets: this.cash, scale: { from: 1.15, to: 1 }, duration: 200 });
  }

  setStock(nitro: number, hop: number): void {
    if (nitro !== this.shown.nitro) { this.shown.nitro = nitro; this.nitro.setText(String(nitro)).setAlpha(nitro ? 1 : 0.55); }
    if (hop !== this.shown.hop) { this.shown.hop = hop; this.hop.setText(String(hop)).setAlpha(hop ? 1 : 0.55); }
  }

  setRival(s: string): void {
    if (!this.rival || s === this.shown.rival) return;
    this.shown.rival = s;
    this.rival.setText(s);
  }

  setVisible(v: boolean): void {
    for (const c of [this.pos, this.lap, this.map, this.rival]) c?.setVisible(v);
    this.cash.setVisible(v && !this.o.online);
    this.nitro.setVisible(v && !this.o.touch);
    this.hop.setVisible(v && !this.o.touch);
  }

  destroy(): void {
    for (const c of [this.pos, this.lap, this.cash, this.nitro, this.hop, this.map, this.rival]) c?.destroy();
  }

  /** The map chip's left edge and bottom (for placing other things clear of it). */
  get mapBox(): { left: number; bottom: number } {
    return { left: this.map.left, bottom: this.map.y + (this.xf.h + 14) / 2 };
  }
}
