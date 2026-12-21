// Tiny Trek: the play HUD, the tray of helpers and the buttons, and every label the play scene
// shows, painted ahead in Boot under the Ayvago boot screen (prebakePlay).
//   Chips: the score (core, top left), the level (core flag badge), the hearts (core), the
//   trekkers home out of the number needed (a trekker's face and a row of pips, one per trekker),
//   and the clock.
//   Landscape (desktops and tablets): one row; the tray is a column of tiles on the right, under the
//   pause button, with the big GO / fast-forward button under it; the round buttons (turn the view
//   left / right, undo, restart, hint) sit along the bottom left. Portrait: the trekkers and the
//   clock on row two; the round buttons in a row above the tray, which runs along the bottom.
//   Every button is the house style (core TouchFace, a symbol, no words) and answers mouse and touch
//   alike: mouse players need them too.
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, labelAt, fitWidth, glyphAtlas, hudChip, TouchFace, HUD_ROW_Y, HUD_ROW2_Y, HUD_MARGIN, HUD_GAP,
  GlyphText, type Hud, type HudChip, type LabelStyle, type TouchIcon,
} from '@core';
import { PIECES, PIECE_COLOR, TURNS, type PieceKind } from './defs';
import { LEVELS } from './levels';
import { tileKey, tileSize, thumbKey, makeArt, type TileState } from './art';
import { INK } from './paint';

export const S_BANNER: LabelStyle = { size: 54, fill: ['#ffffff', '#ffe9a8', '#ffb84a'], stroke: INK, strokeWidth: 9 };
export const S_BIG: LabelStyle = { size: 62, fill: ['#ffffff', '#c8ffd8', '#4ad88a'], stroke: INK, strokeWidth: 10 };
export const S_LOSE: LabelStyle = { size: 56, fill: ['#ffffff', '#ffc8d8', '#ff6a8a'], stroke: INK, strokeWidth: 9 };
export const S_SUB: LabelStyle = { size: 28, color: '#fff6e6', stroke: INK, strokeWidth: 6 };
export const S_TOAST: LabelStyle = { size: 23, color: '#fff6e6', stroke: INK, strokeWidth: 6, body: true };
export const S_WARN: LabelStyle = { size: 24, color: '#ffd0a8', stroke: INK, strokeWidth: 6, body: true };
export const S_TILE: LabelStyle = { size: 19, color: '#2a1a4a', stroke: null, shadow: false };
export const S_KEY: LabelStyle = { size: 16, color: '#2a1a4a', stroke: null, shadow: false };
export const S_COUNT: LabelStyle = { size: 20, color: '#2a1a4a', stroke: null, shadow: false };
export const S_POP: LabelStyle = { size: 34, fill: ['#ffffff', '#fff0b0', '#ffc845'], stroke: INK, strokeWidth: 7 };
export const S_POPG: LabelStyle = { size: 30, fill: ['#ffffff', '#c8ffd8', '#5ae08a'], stroke: INK, strokeWidth: 7 };
export const POP_GLYPHS = '0123456789+-−×/';

const TOASTS = [
  't_tapPlace', 't_tapLift', 't_taken', 't_notLand', 't_notGap', 't_noWall', 't_pipe', 't_empty', 't_occupied', 't_undo', 't_nothing',
  't_fast', 't_slow', 't_restart', 't_hintLift', 't_hintDone', 't_bubble', 't_star', 't_key', 't_open', 'heartLost',
];

/** Paints the play scene's words ahead (Boot, under the boot screen). */
export function prebakePlay(scene: Phaser.Scene): void {
  makeArt(scene);
  LEVELS.forEach((_, k) => { const n = k + 1; labelTexture(scene, t('l' + n), S_BANNER); labelTexture(scene, t('levelN', { n }), S_SUB); });
  for (const k of ['offGo', 'enoughHome', 'allHome']) labelTexture(scene, t(k), S_BIG);
  for (const k of ['timeUp', 'loseHearts']) labelTexture(scene, t(k), S_LOSE);
  for (const k of TOASTS) labelTexture(scene, t(k), S_TOAST);
  labelTexture(scene, t('t_last'), S_WARN);
  for (const p of PIECES) { labelTexture(scene, t('p_' + p), S_TILE); labelTexture(scene, t('t_hint', { p: t('p_' + p) }), S_TOAST); }
  for (const f of new Set(LEVELS.map((l) => l.fresh).filter(Boolean))) labelTexture(scene, t('f_' + f), S_TOAST);
  for (const k of ['1', '2', '3', '4', '5']) labelTexture(scene, k, S_KEY);
  for (const o of [S_COUNT, S_POP, S_POPG]) glyphAtlas(scene, o, POP_GLYPHS);
}

// ------------------------------------------------------------------ the round buttons

/** A round button in the house style (core TouchFace): a symbol, no word. */
export class RoundButton {
  readonly face: TouchFace;
  private zone: Phaser.GameObjects.Zone;
  presses = 0;

  constructor(scene: Phaser.Scene, readonly x: number, readonly y: number, r: number, icon: TouchIcon, color?: number) {
    this.face = new TouchFace(scene, x, y, { icon, radius: r, depth: 9050, color });
    const R = r * 1.15;
    this.zone = scene.add.zone(x, y, R * 2, R * 2).setScrollFactor(0).setDepth(9060).setInteractive(new Phaser.Geom.Circle(R, R, R), Phaser.Geom.Circle.Contains);
    if (scene.sys.game.device.input.touch === false) this.zone.input!.cursor = 'pointer';
    this.zone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev?.stopPropagation?.();
      this.presses++;
      this.face.setHeld(true);
      scene.time.delayedCall(140, () => this.face.setHeld(false));
    });
  }

  take(): boolean { const n = this.presses > 0; this.presses = 0; return n; }
  setAvailable(v: boolean): void { this.face.setAvailable(v); }
  setIcon(icon: TouchIcon): void { this.face.setIcon(icon); }
  contains(x: number, y: number): boolean { return Math.hypot(x - this.x, y - this.y) < this.face.radius * 1.15; }

  setVisible(on: boolean): void {
    this.face.setVisible(on);
    if (on) this.zone.setInteractive(); else { this.zone.disableInteractive(); this.presses = 0; }
  }
}

// ------------------------------------------------------------------ the tray

interface TileView {
  root: Phaser.GameObjects.Container; face: Phaser.GameObjects.Image; band: Phaser.GameObjects.Rectangle; pic: Phaser.GameObjects.Image;
  name: Phaser.GameObjects.Image; count: GlyphText; chev: Phaser.GameObjects.Image; turn: Phaser.GameObjects.Image; kind: PieceKind; state: TileState; n: number;
}

/** The helpers of this level: a column on the right (landscape) or a row along the bottom (portrait). */
export class Tray {
  views: TileView[] = [];
  private land = isLandscape();
  onPick: ((slot: number) => void) | null = null;

  constructor(private scene: Phaser.Scene, private showKeys: boolean) {}

  /** The tiles for a level's helpers (in tray order). */
  setKinds(kinds: PieceKind[]): void {
    for (const v of this.views) v.root.destroy();
    this.views = [];
    const { w, h } = tileSize(), s = this.scene;
    kinds.forEach((kind, i) => {
      const face = s.add.image(0, 0, tileKey('up'));
      const band = s.add.rectangle(-w / 2 + 12, 0, 8, h - 34, PIECE_COLOR[kind], 0.95);
      const land = this.land;
      const pic = s.add.image(land ? -w / 2 + 48 : 0, land ? -4 : -14, s.textures.exists(thumbKey(kind)) ? thumbKey(kind) : '__DEFAULT').setDisplaySize(land ? 74 : 80, land ? 74 : 80);
      const name = fitWidth(labelAt(s, land ? w / 2 - 50 : 0, land ? 16 : h / 2 - 22, t('p_' + kind), S_TILE), land ? 82 : w - 16);
      const count = new GlyphText(s, land ? w / 2 - 50 : w / 2 - 22, land ? -14 : -h / 2 + 22, '×0', S_COUNT, 0.5, POP_GLYPHS);
      const chev = s.add.image(land ? -w / 2 + 48 : -w / 2 + 26, land ? 24 : -h / 2 + 26, 'tt-chev').setScale(0.62).setVisible(false);
      const turn = s.add.image(land ? -w / 2 + 20 : w / 2 - 18, land ? -h / 2 + 18 : h / 2 - 50, 'tt-turn').setVisible(false);
      const root = s.add.container(0, 0, [face, band, pic, name, count, chev, turn]).setDepth(9020).setScrollFactor(0);
      band.setVisible(false);
      if (this.showKeys) {
        root.add(s.add.image(-w / 2 + 20, -h / 2 + 18, 'tt-keycap'));
        root.add(labelAt(s, -w / 2 + 20, -h / 2 + 17, String(i + 1), S_KEY));
      }
      root.setSize(w, h).setInteractive({ useHandCursor: true });
      root.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => { ev?.stopPropagation?.(); this.onPick?.(i); });
      const p = this.slotPos(i, kinds.length);
      root.setPosition(p.x, p.y);
      this.views.push({ root, face, band, pic, name, count, chev, turn, kind, state: 'up', n: -1 });
    });
  }

  /** Where slot i of n rests. */
  slotPos(i: number, n = this.views.length): { x: number; y: number } {
    const W = this.scene.scale.width, H = this.scene.scale.height;
    const { w, h } = tileSize();
    if (this.land) return { x: W - w / 2 - 18, y: 150 + h / 2 + i * (h + 12) };
    const gap = 10, total = n * w + (n - 1) * gap;
    return { x: W / 2 - total / 2 + w / 2 + i * (w + gap), y: H - h / 2 - 22 };
  }

  /** Shows the counts: `sel` the chosen slot, `angle` the screen angle of the chosen arrow's way (radians, or null). */
  set(left: Record<PieceKind, number>, sel: number, angle: number | null): void {
    this.views.forEach((v, i) => {
      const n = left[v.kind];
      const st: TileState = n <= 0 ? 'off' : i === sel ? 'sel' : 'up';
      if (st !== v.state) { v.face.setTexture(tileKey(st)); v.pic.setAlpha(st === 'off' ? 0.45 : 1); v.state = st; }
      if (n !== v.n) {
        v.count.setText('×' + n);
        if (v.n >= 0) this.scene.tweens.add({ targets: v.root, scale: 1.08, duration: 80, yoyo: true });
        v.n = n;
      }
      const turnable = TURNS.has(v.kind);
      v.chev.setVisible(v.kind === 'arrow' && angle !== null && i === sel);
      if (angle !== null) v.chev.setRotation(angle);
      v.turn.setVisible(turnable && i === sel && n > 0);
      const p = this.slotPos(i);
      const lift = i === sel ? -10 : 0;
      if (!v.root.getData('anim')) { v.root.x = p.x + (this.land ? lift : 0); v.root.y = p.y + (this.land ? 0 : lift); }
    });
  }

  /** A tile wiggles (nothing left of it, or it cannot go there). */
  shake(slot: number): void {
    const v = this.views[slot];
    if (!v) return;
    v.root.setData('anim', true);
    const x0 = this.slotPos(slot).x;
    this.scene.tweens.add({ targets: v.root, x: { from: x0 - 6, to: x0 + 6 }, duration: 50, yoyo: true, repeat: 2, onComplete: () => { v.root.x = x0; v.root.setData('anim', false); } });
  }

  setVisible(on: boolean): void { for (const v of this.views) v.root.setVisible(on); }
}

// ------------------------------------------------------------------ the chips

export class PlayHud {
  readonly walkers: HudChip;
  readonly clock: HudChip;
  private pips: Phaser.GameObjects.Graphics;
  private land = isLandscape();
  private shown = { home: -1, need: -1, total: -1, sec: -1, low: false };
  private visible = true;

  constructor(private scene: Phaser.Scene, private hud: Hud) {
    this.pips = scene.add.graphics();
    this.pips.setData('chipWidth', 96);
    this.walkers = hudChip(scene, 0, HUD_ROW_Y, { icon: 'tt-alien', iconSize: 36, text: '0/0', items: [this.pips], minWidth: 210 });
    this.clock = hudChip(scene, 0, HUD_ROW_Y, { icon: 'tt-clock', iconSize: 32, text: '0:00', minWidth: 120 });
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.walkers.setVisible(v);
    this.clock.setVisible(v);
    this.hud.setVisible(v);
    this.shown = { home: -1, need: -1, total: -1, sec: -1, low: false };
  }

  update(home: number, need: number, total: number, seconds: number): void {
    if (!this.visible) return;
    const sh = this.shown;
    if (home !== sh.home || need !== sh.need || total !== sh.total) {
      const more = home > sh.home && sh.home >= 0;
      sh.home = home; sh.need = need; sh.total = total;
      // home out of the number needed; once that is met, out of all of them
      this.walkers.setText(home >= need ? `${home}/${total}` : `${home}/${need}`);
      this.pips.setData('chipWidth', Math.max(1, total) * 18 - 4);
      this.walkers.setTextColor(home >= need ? '#9dffb8' : '#ffffff');
      const g = this.pips.clear(), r = 7, gap = 18, x0 = -((total - 1) * gap) / 2;
      for (let k = 0; k < total; k++) {
        const x = x0 + k * gap;
        g.fillStyle(0x140a28, 0.85).fillCircle(x, 0, r + 1.5);
        g.fillStyle(k < home ? 0x7affa8 : k < need ? 0x6a5a98 : 0x4a3a78, 1).fillCircle(x, 0, r);
        if (k === need - 1) g.lineStyle(2, 0xffd84a, 1).strokeCircle(x, 0, r + 2.5);
      }
      this.walkers.layout();
      if (more) this.scene.tweens.add({ targets: this.walkers, scale: 1.1, duration: 100, yoyo: true });
    }
    const sec = Math.ceil(seconds);
    if (sec !== sh.sec) {
      sh.sec = sec;
      this.clock.setText(`${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`);
      const low = sec <= 10;
      this.clock.setTextColor(low ? '#ffb0a0' : '#ffffff');
      if (low && sec > 0) this.scene.tweens.add({ targets: this.clock, scale: 1.1, duration: 90, yoyo: true });
    }
    // layout: landscape after the score; portrait on row two
    if (this.land) {
      this.walkers.setAnchor(this.hud.scoreChip.right + HUD_GAP, HUD_ROW_Y, 'left');
      this.clock.setAnchor(this.walkers.right + HUD_GAP, HUD_ROW_Y, 'left');
    } else {
      this.walkers.setAnchor(HUD_MARGIN, HUD_ROW2_Y, 'left');
      this.clock.setAnchor(this.scene.scale.width - HUD_MARGIN, HUD_ROW2_Y, 'right');
    }
  }
}
