// Castlewright: the play HUD, the tray of pieces and the buttons, and every label the play scene
// shows, painted ahead in Boot under the Ayvago boot screen (prebakePlay).
//   Chips: the score (core, top left), the island (core level badge), the castle score with a bar
//   to the target that shows, while a piece is previewed, what it would add (light) or take away
//   (red); the pieces still to come (tray and deck).
//   Landscape (desktops and tablets): one row, the castle score after the score, the pieces at the
//   right; the tray is a column of three tiles on the right, under the pause button; the round
//   buttons (turn left / right, undo, guide) sit along the bottom left. Portrait: the pieces on the
//   right of the top row, the castle score on row two; the tray is a row along the bottom with the
//   round buttons above its two ends.
//   The round buttons are the house style (core TouchFace, symbols, no words) and answer mouse and
//   touch alike: mouse players need undo and the turns too.
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, labelAt, fitWidth, glyphAtlas, hudChip, TouchFace, HUD_ROW_Y, HUD_ROW2_Y, HUD_MARGIN, HUD_GAP, hudRightEdge,
  GlyphText, type Hud, type HudChip, type LabelStyle, type TouchIcon,
} from '@core';
import { PIECE_IDS, PIECE_COLOR, ISLAND_COUNT, type PieceId } from './defs';
import { tileKey, tileSize, thumbKey, makeArt, type TileState } from './art';
import { INK } from './paint';
import type { Island } from './rules';

export const S_BANNER: LabelStyle = { size: 52, fill: ['#fffaf0', '#ffe8b8', '#f6b868'], stroke: INK, strokeWidth: 8 };
export const S_BIG: LabelStyle = { size: 64, fill: ['#ffffff', '#fff0b0', '#ffb84a'], stroke: INK, strokeWidth: 10 };
export const S_COURT: LabelStyle = { size: 60, fill: ['#ffffff', '#ffe8a0', '#f6a83a'], stroke: INK, strokeWidth: 10 };
export const S_LOSE: LabelStyle = { size: 56, fill: ['#ffffff', '#ffc0b0', '#ff6a50'], stroke: INK, strokeWidth: 9 };
export const S_SUB: LabelStyle = { size: 28, color: '#fff4dc', stroke: INK, strokeWidth: 6 };
export const S_TOAST: LabelStyle = { size: 23, color: '#fff4dc', stroke: INK, strokeWidth: 6, body: true };
export const S_WARN: LabelStyle = { size: 24, color: '#ffc8a0', stroke: INK, strokeWidth: 6, body: true };
export const S_TILE: LabelStyle = { size: 20, color: '#fff4dc', stroke: INK, strokeWidth: 4 };
export const S_KEY: LabelStyle = { size: 16, color: '#3a1e10', stroke: null, shadow: false };
export const S_PLUS: LabelStyle = { size: 30, color: '#9dffb0', stroke: INK, strokeWidth: 6 };
export const S_MINUS: LabelStyle = { size: 30, color: '#ff9a8a', stroke: INK, strokeWidth: 6 };
export const S_OWN: LabelStyle = { size: 44, fill: ['#ffffff', '#fff0b0', '#ffc845'], stroke: INK, strokeWidth: 8 };
export const S_TOTAL: LabelStyle = { size: 26, color: '#ffffff', stroke: INK, strokeWidth: 6 };
export const S_BADGE: LabelStyle = { size: 18, color: '#3a1e10', stroke: null, shadow: false };
export const POP_GLYPHS = '0123456789+-−×=';

const TOASTS = [
  't_again', 't_banner', 't_gate', 't_water', 't_noWater', 't_hill', 't_tree', 't_rock', 't_tall', 't_taken', 't_raise',
  't_undo', 't_noUndo', 't_nothing', 't_lastPieces', 'h_ring',
];

/** Paints the play scene's words ahead (Boot, under the boot screen). */
export function prebakePlay(scene: Phaser.Scene): void {
  makeArt(scene);
  for (let n = 1; n <= ISLAND_COUNT; n++) { labelTexture(scene, t('i' + n), S_BANNER); labelTexture(scene, t('islandN', { n }), S_SUB); }
  labelTexture(scene, t('targetReached'), S_BIG);
  for (const k of ['courtyard', 'firstCourt']) labelTexture(scene, t(k), S_COURT);
  for (const k of ['loseDeck', 'loseStuck']) labelTexture(scene, t(k), S_LOSE);
  for (const k of TOASTS) labelTexture(scene, t(k), S_TOAST);
  for (const k of ['t_lastPieces', 't_noUndo']) labelTexture(scene, t(k), S_WARN);
  for (const p of PIECE_IDS) {
    labelTexture(scene, t('p_' + p), S_TILE);
    labelTexture(scene, t('h_new', { p: t('p_' + p) }), S_TOAST);
    labelTexture(scene, t('t_discard', { p: t('p_' + p) }), S_WARN);
  }
  for (const k of ['1', '2', '3']) labelTexture(scene, k, S_KEY);
  for (const o of [S_PLUS, S_MINUS, S_OWN, S_TOTAL, S_BADGE]) glyphAtlas(scene, o, POP_GLYPHS);
}

// ------------------------------------------------------------------ the round buttons

/** A round button in the house style (core TouchFace): a symbol, no word. */
export class RoundButton {
  readonly face: TouchFace;
  private zone: Phaser.GameObjects.Zone;
  private badge: Phaser.GameObjects.Container | null = null;
  private badgeText: GlyphText | null = null;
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

  /** A small gold count on the button's shoulder (undos left). */
  setCount(scene: Phaser.Scene, n: number | null): void {
    if (n === null) { this.badge?.setVisible(false); return; }
    if (!this.badge) {
      this.badgeText = new GlyphText(scene, 0, 1, String(n), S_BADGE, 0.5, POP_GLYPHS);
      this.badge = scene.add.container(this.x + 30, this.y - 30, [scene.add.image(0, 0, 'cw-badge'), this.badgeText]).setDepth(9070).setScrollFactor(0);
    }
    this.badgeText!.setText(String(n));
    this.badge.setVisible(this.face.root.visible);
  }

  take(): boolean { const n = this.presses > 0; this.presses = 0; return n; }

  setAvailable(v: boolean): void { this.face.setAvailable(v); }

  setVisible(on: boolean): void {
    this.face.setVisible(on);
    this.badge?.setVisible(on && this.badge.visible);
    if (on) this.zone.setInteractive(); else { this.zone.disableInteractive(); this.presses = 0; }
  }
}

// ------------------------------------------------------------------ the tray

interface TileView { root: Phaser.GameObjects.Container; face: Phaser.GameObjects.Image; band: Phaser.GameObjects.Rectangle; pic: Phaser.GameObjects.Image; name: Phaser.GameObjects.Image; piece: PieceId | null; state: TileState }

/** The three pieces: a column on the right (landscape) or a row along the bottom (portrait). */
export class Tray {
  readonly views: TileView[] = [];
  private land = isLandscape();
  onPick: ((slot: number) => void) | null = null;

  constructor(private scene: Phaser.Scene, showKeys: boolean) {
    const { w, h } = tileSize();
    for (let i = 0; i < 3; i++) {
      const p = this.slotPos(i);
      const face = scene.add.image(0, 0, tileKey('up'));
      const band = scene.add.rectangle(0, -h / 2 + 10, w - 60, 6, 0xffffff, 0.9);
      const pic = scene.add.image(0, -10, '__DEFAULT');
      const name = scene.add.image(0, h / 2 - 19, '__DEFAULT');
      const root = scene.add.container(p.x, p.y, [face, band, pic, name]).setDepth(9020).setScrollFactor(0);
      if (showKeys) {
        root.add(scene.add.image(-w / 2 + 20, -h / 2 + 20, 'cw-keycap'));
        root.add(labelAt(scene, -w / 2 + 20, -h / 2 + 19, String(i + 1), S_KEY));
      }
      root.setSize(w, h).setInteractive({ useHandCursor: true });
      root.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => { ev?.stopPropagation?.(); this.onPick?.(i); });
      this.views.push({ root, face, band, pic, name, piece: null, state: 'up' });
    }
  }

  /** Where slot i rests. */
  slotPos(i: number): { x: number; y: number } {
    const W = this.scene.scale.width, H = this.scene.scale.height;
    const { w, h } = tileSize();
    return this.land ? { x: W - w / 2 - 22, y: 222 + i * (h + 18) } : { x: W / 2 + (i - 1) * (w + 14), y: H - h / 2 - 20 };
  }

  /** Shows the tray: `sel` the chosen slot, `playable[i]` whether that piece fits anywhere. */
  set(tray: PieceId[], sel: number, playable: boolean[]): void {
    const { w, h } = tileSize();
    this.views.forEach((v, i) => {
      const piece = tray[i] ?? null;
      v.root.setVisible(piece !== null);
      if (piece === null) { v.piece = null; return; }
      const st: TileState = !playable[i] ? 'off' : i === sel ? 'sel' : 'up';
      if (piece !== v.piece || st !== v.state) {
        v.face.setTexture(tileKey(st));
        if (this.scene.textures.exists(thumbKey(piece))) v.pic.setTexture(thumbKey(piece)).setDisplaySize(h - 44, h - 44);
        v.pic.setAlpha(st === 'off' ? 0.45 : 1);
        if (piece !== v.piece) { v.name.setTexture(labelTexture(this.scene, t('p_' + piece), S_TILE)); v.name.setScale(1); fitWidth(v.name, w - 20); }
        v.band.setFillStyle(PIECE_COLOR[piece], st === 'off' ? 0.3 : 0.95);
        v.piece = piece; v.state = st;
      }
      const p = this.slotPos(i);
      const lift = i === sel ? (this.land ? -14 : -16) : 0;
      if (!v.root.getData('anim')) { v.root.x = p.x + (this.land ? lift : 0); v.root.y = p.y + (this.land ? 0 : lift); }
    });
  }

  /** A newly drawn piece slides in from the pieces chip. */
  dealt(slot: number, from: { x: number; y: number }): void {
    const v = this.views[slot];
    if (!v) return;
    const p = this.slotPos(slot);
    v.root.setData('anim', true);
    v.root.setPosition(from.x, from.y).setScale(0.3).setAlpha(0.2);
    this.scene.tweens.add({ targets: v.root, x: p.x, y: p.y, scale: 1, alpha: 1, duration: 380, ease: 'Back.easeOut', onComplete: () => v.root.setData('anim', false) });
  }

  /** A set-aside piece tumbles out of its slot. */
  shake(slot: number): void {
    const v = this.views[slot];
    if (!v) return;
    this.scene.tweens.add({ targets: v.root, angle: { from: -6, to: 6 }, duration: 60, yoyo: true, repeat: 3, onComplete: () => v.root.setAngle(0) });
  }

  setVisible(on: boolean): void { for (const v of this.views) v.root.setVisible(on && v.piece !== null); }
}

// ------------------------------------------------------------------ the chips

const BAR_W = 170, BAR_H = 14;

export class PlayHud {
  readonly target: HudChip;
  readonly pieces: HudChip;
  private bar: Phaser.GameObjects.Graphics;
  private land = isLandscape();
  private shown = { p: -1, t: -1, gain: 0, left: -1 };
  private visible = true;

  constructor(private scene: Phaser.Scene, private hud: Hud) {
    this.bar = scene.add.graphics();
    this.bar.setData('chipWidth', BAR_W);
    this.target = hudChip(scene, 0, HUD_ROW_Y, { icon: 'cw-target', iconSize: 34, text: '0/0', items: [this.bar], minWidth: BAR_W + 150 });
    this.pieces = hudChip(scene, hudRightEdge(scene), HUD_ROW_Y, { align: 'right', icon: 'cw-blocks', iconSize: 34, text: '0', minWidth: 86 });
  }

  setVisible(v: boolean): void {
    this.visible = v;
    for (const c of [this.target, this.pieces]) c.setVisible(v);
    this.hud.setVisible(v);
    this.shown = { p: -1, t: -1, gain: 0, left: -1 };
  }

  /** `gain`: the previewed placement's change (0 when none). */
  update(s: Island, gain: number): void {
    if (!this.visible) return;
    const sh = this.shown;
    if (s.points !== sh.p || s.target !== sh.t || gain !== sh.gain) {
      const more = s.points > sh.p && sh.p >= 0;
      sh.p = s.points; sh.t = s.target; sh.gain = gain;
      this.target.setText(`${s.points}/${s.target}`);
      const g = this.bar.clear(), x0 = -BAR_W / 2, k = Math.min(1, s.points / s.target);
      g.fillStyle(0x140a04, 0.8).fillRoundedRect(x0, -BAR_H / 2, BAR_W, BAR_H, 6);
      if (k > 0) g.fillStyle(k >= 1 ? 0x6aff8a : 0xffc845, 1).fillRoundedRect(x0 + 1, -BAR_H / 2 + 1, Math.max(4, (BAR_W - 2) * k), BAR_H - 2, 5);
      if (gain > 0) {
        const k2 = Math.min(1, (s.points + gain) / s.target);
        g.fillStyle(0xfff4c0, 0.8).fillRect(x0 + 1 + (BAR_W - 2) * k, -BAR_H / 2 + 2, Math.max(2, (BAR_W - 2) * (k2 - k)), BAR_H - 4);
      } else if (gain < 0) {
        const k2 = Math.max(0, (s.points + gain) / s.target);
        g.fillStyle(0xff5a5a, 0.85).fillRect(x0 + 1 + (BAR_W - 2) * k2, -BAR_H / 2 + 2, Math.max(2, (BAR_W - 2) * (k - k2)), BAR_H - 4);
      }
      g.fillStyle(0xffffff, 0.25).fillRoundedRect(x0 + 3, -BAR_H / 2 + 2, Math.max(2, (BAR_W - 6) * k), 3, 2);
      g.lineStyle(2, 0xffd36a, 0.9).strokeRoundedRect(x0, -BAR_H / 2, BAR_W, BAR_H, 6);
      if (more) this.scene.tweens.add({ targets: this.target, scale: 1.08, duration: 90, yoyo: true });
    }
    const left = s.left;
    if (left !== sh.left) {
      const pulse = sh.left >= 0;
      sh.left = left;
      this.pieces.setText(String(left));
      this.pieces.setTextColor(left <= 3 ? '#ffb08a' : '#fff4dc');
      if (pulse) this.scene.tweens.add({ targets: this.pieces, scale: 1.12, duration: 90, yoyo: true });
    }
    // layout: landscape: the castle score after the score; portrait: it starts row two
    this.target.setAnchor(this.land ? this.hud.scoreChip.right + HUD_GAP : HUD_MARGIN, this.land ? HUD_ROW_Y : HUD_ROW2_Y, 'left');
    this.pieces.setAnchor(hudRightEdge(this.scene), HUD_ROW_Y, 'right');
  }
}
