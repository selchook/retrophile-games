// Crater Colony: the play HUD, the hand of cards and the touch buttons, and every label the play
// scene shows, painted ahead in Boot under the Ayvago intro (prebakePlay).
//   Chips: the score (core, top left), the sector (core level badge), the colony rating with a bar
//   that shows the target and, while a card is previewed, what the play would add (light) or take
//   away (red); the supply deck (cards left in it); a meteor chip with the cards left before the
//   strike while a shower is marked; a monorail chip while a station waits to reach out.
//   Landscape (desktops and tablets): one row, the rating after the score, the deck at the right;
//   the hand is a column of three cards on the right, under the pause button. Portrait: the deck on
//   the right of the top row, the rating on row two; the hand is a row along the bottom.
//   Touch (any orientation): house-style buttons (core TouchFace, symbols, no words): turn the view
//   left and right, and the module guide.
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, labelAt, fitWidth, glyphAtlas, hudChip, TouchFace, HUD_ROW_Y, HUD_ROW2_Y, HUD_MARGIN, HUD_GAP, hudRightEdge,
  type Hud, type HudChip, type LabelStyle, type TouchIcon,
} from '@core';
import { CARD_IDS, SECTOR_COUNT, type CardId } from './defs';
import { cardKey, cardSize, makeArt, iconKey, type CardState } from './art';
import { INK } from './paint';
import type { Colony } from './rules';

export const S_BANNER: LabelStyle = { size: 50, fill: ['#ffffff', '#c8f6ff', '#5fd8f0'], stroke: INK, strokeWidth: 8 };
export const S_BIG: LabelStyle = { size: 62, fill: ['#ffffff', '#fff0b0', '#ffb84a'], stroke: INK, strokeWidth: 10 };
export const S_LOSE: LabelStyle = { size: 54, fill: ['#ffffff', '#ffc0b0', '#ff6a50'], stroke: INK, strokeWidth: 9 };
export const S_SUB: LabelStyle = { size: 26, color: '#dff6ff', stroke: INK, strokeWidth: 6 };
export const S_TOAST: LabelStyle = { size: 22, color: '#eaf8ff', stroke: INK, strokeWidth: 6, body: true };
export const S_WARN: LabelStyle = { size: 24, color: '#ffb08a', stroke: INK, strokeWidth: 6, body: true };
export const S_CARD: LabelStyle = { size: 18, color: '#ffffff', stroke: INK, strokeWidth: 4 };
export const S_KEY: LabelStyle = { size: 16, color: '#0a1322', stroke: null, shadow: false };
export const S_PLUS: LabelStyle = { size: 30, color: '#8dffaa', stroke: INK, strokeWidth: 6 };
export const S_MINUS: LabelStyle = { size: 30, color: '#ff8a8a', stroke: INK, strokeWidth: 6 };
export const S_OWN: LabelStyle = { size: 42, fill: ['#ffffff', '#c8f6ff', '#5fd8f0'], stroke: INK, strokeWidth: 8 };
export const S_FUSE: LabelStyle = { size: 30, color: '#ffd0c0', stroke: '#5a0a0a', strokeWidth: 6 };
export const POP_GLYPHS = '0123456789+-−×';

const TOASTS = ['t_pick', 't_again', 't_touch', 't_ground', 't_noRock', 't_warned', 't_strike', 't_rocket', 't_railReady', 't_railLink', 't_rover', 't_lastCards', 'h_start'];

/** Paints the play scene's words ahead (Boot, under the intro). */
export function prebakePlay(scene: Phaser.Scene): void {
  makeArt(scene);
  for (let n = 1; n <= SECTOR_COUNT; n++) { labelTexture(scene, t('s' + n), S_BANNER); labelTexture(scene, t('sectorN', { n }), S_SUB); }
  for (const k of ['targetReached']) labelTexture(scene, t(k), S_BIG);
  for (const k of ['loseDeck', 'loseRoom']) labelTexture(scene, t(k), S_LOSE);
  for (const k of TOASTS) labelTexture(scene, t(k), S_TOAST);
  for (const k of ['t_meteor', 't_strike', 't_lastCards']) labelTexture(scene, t(k), S_WARN);
  for (const c of CARD_IDS) { labelTexture(scene, t('m_' + c), S_CARD); labelTexture(scene, t('h_new', { m: t('m_' + c) }), S_TOAST); }
  for (const k of ['1', '2', '3']) labelTexture(scene, k, S_KEY);
  for (const o of [S_PLUS, S_MINUS, S_OWN, S_FUSE]) glyphAtlas(scene, o, POP_GLYPHS);
  bakeKeyCap(scene);
}

/** The small key cap behind a card's number (desktop). */
function bakeKeyCap(scene: Phaser.Scene): void {
  if (scene.textures.exists('cc-keycap')) return;
  const g = scene.make.graphics({}, false);
  g.fillStyle(0x0a1322, 0.9).fillRoundedRect(0, 2, 26, 26, 6);
  g.fillStyle(0xeaf8ff, 1).fillRoundedRect(0, 0, 26, 24, 6);
  g.generateTexture('cc-keycap', 26, 28);
  g.destroy();
}

// ------------------------------------------------------------------ the touch buttons

/** A round button in the house style (core TouchFace): a symbol, no word. */
export class RoundButton {
  readonly face: TouchFace;
  private zone: Phaser.GameObjects.Zone;
  presses = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, r: number, icon: TouchIcon) {
    this.face = new TouchFace(scene, x, y, { icon, radius: r, depth: 9050 });
    const R = r * 1.15;
    this.zone = scene.add.zone(x, y, R * 2, R * 2).setScrollFactor(0).setDepth(9060).setInteractive(new Phaser.Geom.Circle(R, R, R), Phaser.Geom.Circle.Contains);
    this.zone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => {
      ev?.stopPropagation?.();
      this.presses++;
      this.face.setHeld(true);
      scene.time.delayedCall(140, () => this.face.setHeld(false));
    });
  }

  take(): boolean { const n = this.presses > 0; this.presses = 0; return n; }

  setVisible(on: boolean): void {
    this.face.setVisible(on);
    if (on) this.zone.setInteractive(); else { this.zone.disableInteractive(); this.presses = 0; }
  }
}

// ------------------------------------------------------------------ the hand

interface CardView { root: Phaser.GameObjects.Container; face: Phaser.GameObjects.Image; name: Phaser.GameObjects.Image; card: CardId | null; state: CardState }

/** The three cards: a column on the right (landscape) or a row along the bottom (portrait). */
export class Hand {
  readonly views: CardView[] = [];
  private land = isLandscape();
  onPick: ((slot: number) => void) | null = null;

  constructor(private scene: Phaser.Scene, private showKeys: boolean) {
    const { w, h } = cardSize();
    for (let i = 0; i < 3; i++) {
      const p = this.slotPos(i);
      const face = scene.add.image(0, 0, '__DEFAULT');
      const name = scene.add.image(0, h / 2 - 20, '__DEFAULT');
      const root = scene.add.container(p.x, p.y, [face, name]).setDepth(9020).setScrollFactor(0);
      if (showKeys) {
        root.add(scene.add.image(-w / 2 + 20, -h / 2 + 20, 'cc-keycap'));
        root.add(labelAt(scene, -w / 2 + 20, -h / 2 + 19, String(i + 1), S_KEY));
      }
      root.setSize(w, h).setInteractive({ useHandCursor: true });
      root.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => { ev?.stopPropagation?.(); this.onPick?.(i); });
      this.views.push({ root, face, name, card: null, state: 'up' });
    }
  }

  /** Where slot i rests. */
  slotPos(i: number): { x: number; y: number } {
    const W = this.scene.scale.width, H = this.scene.scale.height;
    const { w, h } = cardSize();
    return this.land ? { x: W - w / 2 - 22, y: 220 + i * (h + 22) } : { x: W / 2 + (i - 1) * (w + 14), y: H - h / 2 - 22 };
  }

  /** Shows the hand: `sel` the chosen slot, `playable[i]` whether that card has a cell anywhere. */
  set(hand: CardId[], sel: number, playable: boolean[]): void {
    const { w, h } = cardSize();
    this.views.forEach((v, i) => {
      const card = hand[i] ?? null;
      v.root.setVisible(card !== null);
      if (card === null) { v.card = null; return; }
      const st: CardState = !playable[i] ? 'off' : i === sel ? 'sel' : 'up';
      if (card !== v.card || st !== v.state) {
        v.face.setTexture(cardKey(card, st));
        if (card !== v.card) { v.name.setTexture(labelTexture(this.scene, t('m_' + card), S_CARD)); v.name.setScale(1); fitWidth(v.name, w - 20); }
        v.card = card; v.state = st;
      }
      const p = this.slotPos(i);
      const lift = i === sel ? (this.land ? -14 : -18) : 0;
      if (!v.root.getData('anim')) { v.root.x = p.x + (this.land ? lift : 0); v.root.y = p.y + (this.land ? 0 : lift); }
      void h;
    });
  }

  /** A newly drawn card slides in from the deck. */
  dealt(slot: number, from: { x: number; y: number }): void {
    const v = this.views[slot];
    if (!v) return;
    const p = this.slotPos(slot);
    v.root.setData('anim', true);
    v.root.setPosition(from.x, from.y).setScale(0.3).setAlpha(0.2);
    this.scene.tweens.add({ targets: v.root, x: p.x, y: p.y, scale: 1, alpha: 1, duration: 380, ease: 'Back.easeOut', onComplete: () => v.root.setData('anim', false) });
  }

  setVisible(on: boolean): void { for (const v of this.views) v.root.setVisible(on && v.card !== null); }
}

// ------------------------------------------------------------------ the chips

const BAR_W = 170, BAR_H = 14;

export class PlayHud {
  readonly rating: HudChip;
  readonly deck: HudChip;
  private meteor: HudChip;
  private rail: HudChip;
  private bar: Phaser.GameObjects.Graphics;
  private land = isLandscape();
  private shown = { r: -1, t: -1, gain: 0, deck: -1, fuse: -1, rail: false };
  private visible = true;

  constructor(private scene: Phaser.Scene, private hud: Hud) {
    this.bar = scene.add.graphics();
    this.bar.setData('chipWidth', BAR_W);
    this.rating = hudChip(scene, 0, HUD_ROW_Y, { icon: 'cc-rating', iconSize: 32, text: '0/0', items: [this.bar], minWidth: BAR_W + 140 });
    this.deck = hudChip(scene, hudRightEdge(scene), HUD_ROW_Y, { align: 'right', icon: 'cc-cardback', iconSize: 34, text: '0', minWidth: 86 });
    this.meteor = hudChip(scene, 0, HUD_ROW2_Y, { icon: 'cc-meteor', iconSize: 32, text: '0', minWidth: 78, color: '#ffb08a' });
    this.rail = hudChip(scene, 0, HUD_ROW2_Y, { icon: iconKey('rail'), iconSize: 34, text: '4', minWidth: 78, color: '#7fe8ff' });
    this.meteor.setVisible(false);
    this.rail.setVisible(false);
  }

  setVisible(v: boolean): void {
    this.visible = v;
    for (const c of [this.rating, this.deck]) c.setVisible(v);
    if (!v) { this.meteor.setVisible(false); this.rail.setVisible(false); }
    this.hud.setVisible(v);
    this.shown = { r: -1, t: -1, gain: 0, deck: -1, fuse: -1, rail: false };
  }

  /** `gain`: the previewed play's rating change (0 when none). */
  update(s: Colony, gain: number, time: number): void {
    if (!this.visible) return;
    const sh = this.shown;
    if (s.rating !== sh.r || s.target !== sh.t || gain !== sh.gain) {
      const more = s.rating > sh.r && sh.r >= 0;
      sh.r = s.rating; sh.t = s.target; sh.gain = gain;
      this.rating.setText(`${s.rating}/${s.target}`);
      const g = this.bar.clear(), x0 = -BAR_W / 2, k = Math.min(1, s.rating / s.target);
      g.fillStyle(0x03060c, 0.85).fillRoundedRect(x0, -BAR_H / 2, BAR_W, BAR_H, 6);
      if (k > 0) g.fillStyle(k >= 1 ? 0x5aff8a : 0x4ae8ff, 1).fillRoundedRect(x0 + 1, -BAR_H / 2 + 1, Math.max(4, (BAR_W - 2) * k), BAR_H - 2, 5);
      if (gain > 0) {
        const k2 = Math.min(1, (s.rating + gain) / s.target);
        g.fillStyle(0xc8fff0, 0.75).fillRect(x0 + 1 + (BAR_W - 2) * k, -BAR_H / 2 + 2, Math.max(2, (BAR_W - 2) * (k2 - k)), BAR_H - 4);
      } else if (gain < 0) {
        const k2 = Math.max(0, (s.rating + gain) / s.target);
        g.fillStyle(0xff5a5a, 0.85).fillRect(x0 + 1 + (BAR_W - 2) * k2, -BAR_H / 2 + 2, Math.max(2, (BAR_W - 2) * (k - k2)), BAR_H - 4);
      }
      g.fillStyle(0xffffff, 0.2).fillRoundedRect(x0 + 3, -BAR_H / 2 + 2, Math.max(2, (BAR_W - 6) * k), 3, 2);
      g.lineStyle(2, 0x7fe8ff, 0.8).strokeRoundedRect(x0, -BAR_H / 2, BAR_W, BAR_H, 6);
      if (more) this.scene.tweens.add({ targets: this.rating, scale: 1.08, duration: 90, yoyo: true });
    }
    const left = s.deck.length;
    if (left !== sh.deck) {
      const pulse = sh.deck >= 0;
      sh.deck = left;
      this.deck.setText(String(left));
      this.deck.setTextColor(left <= 2 ? '#ffb08a' : '#eaf8ff');
      if (pulse) this.scene.tweens.add({ targets: this.deck, scale: 1.12, duration: 90, yoyo: true });
    }
    // layout: landscape: the rating after the score; portrait: the rating starts row two
    const row = this.land ? HUD_ROW_Y : HUD_ROW2_Y;
    this.rating.setAnchor(this.land ? this.hud.scoreChip.right + HUD_GAP : HUD_MARGIN, row, 'left');
    this.deck.setAnchor(hudRightEdge(this.scene), HUD_ROW_Y, 'right');
    // the meteor and monorail chips: on row two (landscape: under the score, the top row holds
    // the sector badge; portrait: after the rating)
    const row2 = HUD_ROW2_Y;
    let x = this.land ? HUD_MARGIN : this.rating.right + HUD_GAP;
    let fuse = 99;
    for (const k of s.cells) if (k.warn > 0) fuse = Math.min(fuse, k.warn);
    const showM = fuse < 99;
    if (fuse !== sh.fuse) { sh.fuse = fuse; if (showM) this.meteor.setText(String(fuse)); }
    this.meteor.setVisible(showM);
    if (showM) {
      this.meteor.setAnchor(x, row2, 'left');
      this.meteor.setScale(1 + Math.max(0, Math.sin(time / 140)) * 0.06);
      x = this.meteor.right + HUD_GAP;
    }
    const showR = s.reach !== null;
    this.rail.setVisible(showR);
    if (showR) this.rail.setAnchor(x, row2, 'left');
  }
}
