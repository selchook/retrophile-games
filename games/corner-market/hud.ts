// Corner Market: the play HUD, the shoppers' speech bubbles and every label the play scene shows,
// painted ahead in Boot under the Ayvago boot screen (prebakePlay).
//   Chips: the score (core, top left), the day (core flag badge), the hearts and the shop clock
//   (core right slot, the clock running from 9:00 to 18:00), the shoppers served out of the day's
//   shoppers and the day's takings. Landscape: one row; portrait: the two game chips on row two.
//   Bubbles: over a shopper who waits at an empty display (the good they want) or queues at the
//   till (a till), a ring round the bubble shows the patience left, red when it runs low; a star
//   badge marks a star shopper; a happy or sad face when they leave.
//   The carried boxes: a chip under the player's feet is not needed, the boxes are in their arms;
//   a small badge over the stack shows which good (view.ts).
import Phaser from 'phaser';
import {
  t, isLandscape, labelTexture, glyphAtlas, hudChip, HUD_ROW_Y, HUD_ROW2_Y, HUD_MARGIN, HUD_GAP,
  type Hud, type HudChip, type LabelStyle,
} from '@core';
import { DAYS, PRODUCTS, OPEN_HOUR, CLOSE_HOUR } from './defs';
import { DAY_COUNT } from './meta';
import { makeArt, productKey } from './art';
import { INK } from './paint';
import type { Sim, Shopper } from './sim';

export const S_BANNER: LabelStyle = { size: 58, fill: ['#ffffff', '#fff0c0', '#ffc84a'], stroke: INK, strokeWidth: 10 };
export const S_BIG: LabelStyle = { size: 62, fill: ['#ffffff', '#c8ffd0', '#4ad070'], stroke: INK, strokeWidth: 10 };
export const S_LOSE: LabelStyle = { size: 56, fill: ['#ffffff', '#ffd0c8', '#ff6a5a'], stroke: INK, strokeWidth: 9 };
export const S_SUB: LabelStyle = { size: 30, color: '#fff6e6', stroke: INK, strokeWidth: 6 };
export const S_TOAST: LabelStyle = { size: 23, color: '#fff6e6', stroke: INK, strokeWidth: 6, body: true };
export const S_WARN: LabelStyle = { size: 24, color: '#ffd0a8', stroke: INK, strokeWidth: 6, body: true };
export const S_POP: LabelStyle = { size: 32, fill: ['#ffffff', '#fff0b0', '#ffc845'], stroke: INK, strokeWidth: 7 };
export const S_POPG: LabelStyle = { size: 28, fill: ['#ffffff', '#c8ffd8', '#5ae08a'], stroke: INK, strokeWidth: 7 };
export const POP_GLYPHS = '0123456789+-−×/';

const TOASTS = [
  't_full', 't_swap', 't_shelfFull', 't_till', 't_spill', 't_slip', 't_vip', 'heartLost', 'closingBanner', 'tutDone',
];

/** Paints the play scene's words ahead (Boot, under the boot screen). */
export function prebakePlay(scene: Phaser.Scene): void {
  makeArt(scene);
  for (let n = 1; n <= DAY_COUNT; n++) {
    labelTexture(scene, t('d' + n), S_BANNER); labelTexture(scene, t('dayN', { n }), S_SUB);
    labelTexture(scene, t('goalLine', { n: DAYS[n - 1].customers }), S_SUB);
  }
  for (const k of ['openBanner', 'dayDone', 'perfectDay', 'rushBanner']) labelTexture(scene, t(k), S_BIG);
  for (const k of ['loseHearts', 'closingBanner']) labelTexture(scene, t(k), S_LOSE);
  for (const k of TOASTS) labelTexture(scene, t(k), S_TOAST);
  for (const p of PRODUCTS) {
    labelTexture(scene, t('t_want', { p: t('p_' + p) }), S_WARN);
    labelTexture(scene, t('t_wrong', { p: t('p_' + p) }), S_TOAST);
  }
  for (const f of new Set(DAYS.map((d) => d.fresh).filter(Boolean))) labelTexture(scene, t('f_' + f), S_TOAST);
  for (const o of [S_POP, S_POPG]) glyphAtlas(scene, o, POP_GLYPHS);
}

// ------------------------------------------------------------------ the chips

/** The shop clock for a share of the day: 9:00 at the start, 18:00 at closing (quarter hours). */
export function clockText(share: number): string {
  const mins = Math.floor((OPEN_HOUR * 60 + share * (CLOSE_HOUR - OPEN_HOUR) * 60) / 15) * 15;
  return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, '0')}`;
}

export class PlayHud {
  readonly served: HudChip;
  readonly takings: HudChip;
  private land = isLandscape();
  private shown = { served: -1, total: -1, money: -1, clock: '', closed: false };
  private visible = true;

  constructor(private scene: Phaser.Scene, private hud: Hud) {
    this.served = hudChip(scene, 0, HUD_ROW_Y, { icon: 'cm-shopper', iconSize: 34, text: '0/0', minWidth: 110 });
    this.takings = hudChip(scene, 0, HUD_ROW_Y, { icon: 'cm-coin', iconSize: 30, text: '0', minWidth: 104 });
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.served.setVisible(v);
    this.takings.setVisible(v);
    this.hud.setVisible(v);
    this.shown = { served: -1, total: -1, money: -1, clock: '', closed: false };
  }

  update(sim: Sim): void {
    if (!this.visible) return;
    const sh = this.shown;
    const served = sim.served + sim.sad;
    if (served !== sh.served || sim.total !== sh.total) {
      const more = served > sh.served && sh.served >= 0;
      sh.served = served; sh.total = sim.total;
      this.served.setText(`${served}/${sim.total}`);
      if (more) this.scene.tweens.add({ targets: this.served, scale: 1.1, duration: 100, yoyo: true });
    }
    const money = Math.round(sim.money);
    if (money !== sh.money) {
      const more = money > sh.money && sh.money >= 0;
      sh.money = money;
      this.takings.setText(String(money));
      if (more) this.scene.tweens.add({ targets: this.takings, scale: 1.12, duration: 110, yoyo: true });
    }
    const closed = sim.state !== 'open';
    const clock = closed ? clockText(1) : clockText(sim.dayShare);
    if (clock !== sh.clock || closed !== sh.closed) {
      sh.clock = clock;
      sh.closed = closed;
      this.hud.setRight(clock, 'cm-clock');
    }
    if (this.land) {
      this.served.setAnchor(this.hud.scoreChip.right + HUD_GAP, HUD_ROW_Y, 'left');
      this.takings.setAnchor(this.served.right + HUD_GAP, HUD_ROW_Y, 'left');
    } else {
      this.served.setAnchor(HUD_MARGIN, HUD_ROW2_Y, 'left');
      this.takings.setAnchor(this.served.right + HUD_GAP, HUD_ROW2_Y, 'left');
    }
  }
}

// ------------------------------------------------------------------ the shoppers' bubbles

interface Bubble {
  root: Phaser.GameObjects.Container;
  ring: Phaser.GameObjects.Graphics;
  pic: Phaser.GameObjects.Image;
  vip: Phaser.GameObjects.Image;
  key: string;
  ring0: number;
  shownAt: number;
}

/** What a shopper says over their head (null: nothing). */
function bubbleOf(s: Shopper): string | null {
  if (s.state === 'wait') return productKey(s.list[s.got.length]);
  if ((s.state === 'queue' || s.state === 'toQueue') && s.queue === 'reg' && s.patience < 0.8) return 'cm-till';
  if (s.state === 'happy') return 'cm-happy';
  if (s.state === 'sad') return 'cm-sad';
  if (s.state === 'leave' && s.t < 0.6) return s.patience <= 0 ? 'cm-sad' : 'cm-happy';
  return null;
}

export class Bubbles {
  private map = new Map<number, Bubble>();
  private pool: Bubble[] = [];
  visible = true;

  constructor(private scene: Phaser.Scene) {}

  private make(): Bubble {
    const s = this.scene;
    const bg = s.add.image(0, -50, 'cm-bubble').setScale(0.62);
    const ring = s.add.graphics();
    const pic = s.add.image(0, -56, 'cm-p-bread').setDisplaySize(40, 40);
    const vip = s.add.image(24, -76, 'cm-vip').setScale(0.5).setVisible(false);
    const root = s.add.container(0, 0, [bg, ring, pic, vip]).setDepth(8600).setScrollFactor(0);
    return { root, ring, pic, vip, key: '', ring0: -1, shownAt: 0 };
  }

  /** Places a bubble over every shopper who has something to say. */
  update(sim: Sim, headOf: (id: number) => { x: number; y: number; visible: boolean } | null): void {
    const seen = new Set<number>();
    if (this.visible) for (const s of sim.shoppers) {
      const k = bubbleOf(s);
      const star = s.vip && s.state !== 'out' && s.state !== 'gone';
      if (!k && !star) continue;
      const h = headOf(s.id);
      if (!h || !h.visible) continue;
      seen.add(s.id);
      let b = this.map.get(s.id);
      if (!b) {
        b = this.pool.pop() ?? this.make();
        b.key = '';
        b.ring0 = -1;
        this.map.set(s.id, b);
      }
      b.root.setVisible(true).setPosition(h.x, h.y);
      const showBubble = !!k;
      b.root.list[0].setData('on', showBubble);
      (b.root.list[0] as Phaser.GameObjects.Image).setVisible(showBubble);
      b.pic.setVisible(showBubble);
      b.vip.setVisible(star).setPosition(showBubble ? 24 : 0, showBubble ? -76 : -24);
      if (k && k !== b.key) {
        b.key = k;
        b.pic.setTexture(k).setDisplaySize(40, 40);
        b.root.setScale(0.5);
        this.scene.tweens.add({ targets: b.root, scale: 1, duration: 200, ease: 'Back.easeOut' });
      }
      if (!k) b.key = '';
      // the patience ring: while waiting or queueing
      const ringOn = showBubble && (s.state === 'wait' || s.state === 'queue' || s.state === 'toQueue');
      const pv = ringOn ? Math.round(Math.max(0, s.patience) * 40) / 40 : -1;
      if (pv !== b.ring0) {
        b.ring0 = pv;
        const g = b.ring.clear();
        if (ringOn) {
          const col = pv > 0.5 ? 0x4ad070 : pv > 0.25 ? 0xffc93a : 0xff4a3a;
          g.lineStyle(7, 0x2a1820, 0.85).beginPath().arc(0, -56, 31, 0, Math.PI * 2).strokePath();
          g.lineStyle(4.5, col, 1).beginPath().arc(0, -56, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pv).strokePath();
        }
      }
      // a nervous wobble when patience runs low
      b.pic.setAngle(ringOn && pv < 0.25 ? Math.sin(this.scene.time.now / 60) * 8 : 0);
    }
    for (const [id, b] of this.map) if (!seen.has(id)) { b.root.setVisible(false); this.map.delete(id); this.pool.push(b); }
  }

  clear(): void { for (const [, b] of this.map) { b.root.setVisible(false); this.pool.push(b); } this.map.clear(); }
}
