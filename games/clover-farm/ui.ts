// Clover Farm: the 2D parts drawn over the 3D farm: the market's order cards down the right side
// (barn boards like the HUD chips: the goods asked for, a tick when the barn holds them, the reward and a timer
// bar), the prompt over what USE would work on, the little bubbles over ready animals, buildings
// and visitors, and the theme's callouts and banners.
import Phaser from 'phaser';
import { txt, labelAt, fitWidth, hudChip, type HudChip } from '@core';
import type { Order } from './sim';
import { itemThumb, ICON } from './thumbs';
import { popStyle, bannerStyle } from './screens';

export const UI_DEPTH = 8000;

/**
 * A barn-board panel, the HUD chips' look (theme.ts HUD_SKIN): a plank of the farm's brown wood
 * with its grain, the barn's white trim set in and a dark edge. `tint` picks the board: the
 * default green-dark asks for the plain plank, the cart's brown a lighter one, grey a weathered one.
 */
export function glass(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r = 18, tint = 0x14200e, alpha = 0.72): Phaser.GameObjects.Graphics {
  void alpha;
  const wood = tint === 0x14200e ? 0x5c3a20 : tint === 0x2a2a2a ? 0x55504a : 0x7a4c26;
  const dark = Phaser.Display.Color.ValueToColor(wood).darken(28).color;
  const light = Phaser.Display.Color.ValueToColor(wood).lighten(14).color;
  g.fillStyle(0x000000, 0.3).fillRoundedRect(x, y + 5, w, h, r);
  g.fillStyle(wood, 0.96).fillRoundedRect(x, y, w, h, r);
  // grain: a few long lines along the board, and a lit top
  for (let i = 1; i < 6; i++) {
    const gy = y + (h * i) / 6 + ((i * 37) % 7) - 3;
    g.lineStyle(1.5, i % 2 ? dark : light, 0.35).lineBetween(x + r * 0.6, gy, x + w - r * 0.6, gy + ((i * 13) % 5) - 2);
  }
  g.fillStyle(0xfff0d2, 0.12).fillRoundedRect(x + 3, y + 3, w - 6, Math.min(h * 0.4, 34), { tl: r - 3, tr: r - 3, bl: 6, br: 6 });
  g.lineStyle(2, 0xfff8e0, 0.85).strokeRoundedRect(x + 4, y + 4, w - 8, h - 8, Math.max(3, r - 4));
  g.lineStyle(2, 0x1e0c04, 0.85).strokeRoundedRect(x, y, w, h, r);
  return g;
}

/** A callout that floats up and fades, in the theme's face. */
export function pop(scene: Phaser.Scene, x: number, y: number, s: string, color = 'gold', size = 30, body = false, depth = UI_DEPTH + 20): void {
  const img = labelAt(scene, x, y, s, popStyle(color, size, body)).setDepth(depth);
  fitWidth(img, scene.scale.width - 40);
  const m = 20;
  img.x = Phaser.Math.Clamp(x, img.displayWidth / 2 + m, scene.scale.width - img.displayWidth / 2 - m);
  img.setScale(img.scale * 0.6);
  scene.tweens.add({ targets: img, scale: img.scale / 0.6, duration: 160, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: img, y: y - 64, alpha: 0, delay: 420, duration: 680, ease: 'Cubic.easeOut', onComplete: () => img.destroy() });
}

/** A banner across the screen under the HUD. */
export function banner(scene: Phaser.Scene, s: string, fill: string[], y = 200, hold = 1700): Phaser.GameObjects.Image {
  const b = fitWidth(labelAt(scene, scene.scale.width / 2, y, s, bannerStyle(fill)), Math.min(scene.scale.width - 80, 900)).setDepth(UI_DEPTH + 10);
  const sc = b.scale;
  b.setScale(sc * 0.4);
  scene.tweens.add({ targets: b, scale: sc, duration: 300, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: b, alpha: 0, y: y - 30, delay: hold, duration: 400, onComplete: () => b.destroy() });
  return b;
}

// ------------------------------------------------------------------ the order cards

export const CARD = { w: 236, h: 66, gap: 8, slot: 50, max: 4 };

/** One order on the HUD: the goods asked for (a tick when the barn holds them), the reward and a timer bar. */
class OrderCard {
  readonly box: Phaser.GameObjects.Container;
  private bar: Phaser.GameObjects.Graphics;
  private ticks: Phaser.GameObjects.Image[] = [];
  private ready = false;
  private readyRing: Phaser.GameObjects.Graphics;
  baseX = 0;

  constructor(private scene: Phaser.Scene, readonly order: Order, x: number, y: number) {
    const { w, h, slot } = CARD;
    this.box = scene.add.container(x, y).setDepth(UI_DEPTH - 20);
    this.box.add(glass(scene.add.graphics(), -w / 2, -h / 2, w, h, 16, order.cart ? 0x3a2408 : 0x14200e));
    this.readyRing = scene.add.graphics();
    this.readyRing.lineStyle(3, 0x9dff7a, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 16);
    this.readyRing.setVisible(false);
    this.box.add(this.readyRing);
    const lines = order.lines.slice(0, 3);
    lines.forEach((l, i) => {
      const cx = -w / 2 + 10 + slot / 2 + i * (slot + 2);
      const plate = scene.add.graphics();
      plate.fillStyle(0xfff6e0, 0.92).fillRoundedRect(cx - slot / 2, -h / 2 + 6, slot, slot - 2, 10);
      const img = scene.add.image(cx, -h / 2 + 30, itemThumb(l.item)).setDisplaySize(44, 44);
      const n = txt(scene, cx + 14, -h / 2 + 46, '×' + l.qty, { size: 16, color: '#ffffff', strokeThickness: 4, stroke: '#2a1a08' });
      const tick = scene.add.image(cx + 17, -h / 2 + 12, ICON.check).setDisplaySize(20, 20).setVisible(false);
      this.box.add([plate, img, n, tick]);
      this.ticks.push(tick);
    });
    if (order.lines.length > 3) this.box.add(txt(scene, -w / 2 + 10 + 3 * (slot + 2) + 4, -6, '+', { size: 22, color: '#ffffff' }));
    // the reward on the right
    const rx = w / 2 - 36;
    if (order.cart) this.box.add(txt(scene, rx, -h / 2 + 4, '★', { size: 14, color: '#ffcf3f' }));
    this.box.add(scene.add.image(rx, -h / 2 + 20, ICON.coin).setDisplaySize(24, 24));
    this.box.add(txt(scene, rx, -h / 2 + 42, String(order.reward), { size: 19, color: '#ffe27a', strokeThickness: 4, stroke: '#2a1a08' }));
    this.bar = scene.add.graphics();
    this.box.add(this.bar);
    this.box.setScale(0.2).setAlpha(0);
    scene.tweens.add({ targets: this.box, scale: 1, alpha: 1, duration: 320, ease: 'Back.easeOut' });
  }

  update(have: (it: Order['lines'][number]['item']) => number): void {
    const o = this.order;
    const { w, h } = CARD;
    let all = true;
    o.lines.slice(0, 3).forEach((l, i) => {
      const ok = have(l.item) >= l.qty;
      if (!ok) all = false;
      if (ok !== this.ticks[i].visible) {
        this.ticks[i].setVisible(ok);
        if (ok) { this.ticks[i].setScale(0); this.scene.tweens.add({ targets: this.ticks[i], scaleX: 20 / 64, scaleY: 20 / 64, duration: 260, ease: 'Back.easeOut' }); }
      }
    });
    for (const l of o.lines.slice(3)) if (have(l.item) < l.qty) all = false;
    if (all !== this.ready) { this.ready = all; this.readyRing.setVisible(all); }
    const ratio = Math.max(0, o.time / o.max);
    const bw = w - 20, y0 = h / 2 - 9;
    this.bar.clear();
    this.bar.fillStyle(0x000000, 0.35).fillRoundedRect(-bw / 2, y0, bw, 5, 2.5);
    const col = ratio > 0.5 ? 0x5fd04a : ratio > 0.25 ? 0xf2b33a : 0xe2a02f;
    if (ratio > 0) this.bar.fillStyle(col, 1).fillRoundedRect(-bw / 2, y0, Math.max(5, bw * ratio), 5, 2.5);
  }

  leave(done: boolean): void {
    const g = this.scene.add.graphics();
    g.fillStyle(done ? 0x5fd04a : 0x8a8a7a, 0.45).fillRoundedRect(-CARD.w / 2, -CARD.h / 2, CARD.w, CARD.h, 16);
    this.box.add(g);
    this.scene.tweens.add({
      targets: this.box, x: this.box.x + (done ? 0 : 40), y: this.box.y + (done ? -30 : 0), alpha: 0, scale: done ? 1.1 : 0.9, duration: 420, delay: 120, ease: 'Quad.easeIn',
      onComplete: () => this.box.destroy(),
    });
  }
}

/** The market's order cards, stacked down the right side under the HUD buttons. */
export class OrderBoard {
  private cards = new Map<number, OrderCard>();
  private more: HudChip;
  visible = true;
  /** Cards shown at most (fewer on touch screens: the dog's button sits under them). */
  max = CARD.max;

  constructor(private scene: Phaser.Scene, private x: number, private y0: number) {
    // more orders than cards: a small chip under the last one
    this.more = hudChip(scene, x, y0, { text: '+1', height: 34, depth: UI_DEPTH - 20 }).setVisible(false);
  }

  sync(orders: Order[], dt: number, have: (it: Order['lines'][number]['item']) => number): void {
    const shown = orders.slice(0, this.max);
    for (const o of shown) if (!this.cards.has(o.id)) {
      const c = new OrderCard(this.scene, o, this.x, this.y0 + this.cards.size * (CARD.h + CARD.gap));
      c.baseX = this.x;
      this.cards.set(o.id, c);
    }
    for (const [id, c] of this.cards) if (!shown.some((o) => o.id === id)) { this.cards.delete(id); c.leave(false); }
    let i = 0;
    for (const c of this.cards.values()) {
      const ty = this.y0 + i * (CARD.h + CARD.gap);
      c.box.y += (ty - c.box.y) * Math.min(1, dt * 10);
      c.box.setVisible(this.visible);
      c.update(have);
      i++;
    }
    const extra = orders.length - shown.length;
    if (extra > 0) this.more.setText(`+${extra}`).setAnchor(this.x + CARD.w / 2, this.y0 + i * (CARD.h + CARD.gap) - CARD.h / 2 + 18, 'right');
    this.more.setVisible(this.visible && extra > 0);
  }

  /** An order left the board (filled: up and green). */
  remove(id: number, done: boolean): void {
    const c = this.cards.get(id);
    if (!c) return;
    this.cards.delete(id);
    c.leave(done);
  }

  pos(id: number): { x: number; y: number } | null {
    const c = this.cards.get(id);
    return c ? { x: c.box.x, y: c.box.y } : null;
  }

  clear(): void {
    for (const c of this.cards.values()) c.box.destroy();
    this.cards.clear();
  }
}

// ------------------------------------------------------------------ the prompt over the target

/** A small glass tag over what USE would work on: the action's word (and a picture). */
export class Prompt {
  readonly box: Phaser.GameObjects.Container;
  private bg: Phaser.GameObjects.Graphics;
  private text: Phaser.GameObjects.Text;
  private icon: Phaser.GameObjects.Image;
  private key = '';
  private shakeT = 0;
  private halfW = 60;

  constructor(private scene: Phaser.Scene) {
    this.bg = scene.add.graphics();
    this.text = txt(scene, 0, 0, '', { size: 22, color: '#ffffff', strokeThickness: 0 });
    this.icon = scene.add.image(0, 0, ICON.coin).setDisplaySize(34, 34).setVisible(false);
    this.box = scene.add.container(0, 0, [this.bg, this.icon, this.text]).setDepth(UI_DEPTH - 30).setVisible(false);
  }

  show(x: number, y: number, s: string, ok: boolean, icon: string | null, dt: number): void {
    const key = s + '|' + ok + '|' + icon;
    if (key !== this.key) {
      this.key = key;
      this.text.setText(s);
      const iw = icon ? 38 : 0;
      const w = this.text.width + 28 + iw, h = 42;
      this.halfW = w / 2;
      this.bg.clear();
      this.bg.fillStyle(0x000000, 0.2).fillRoundedRect(-w / 2, -h / 2 + 4, w, h, h / 2);
      this.bg.fillStyle(ok ? 0x1f6a3a : 0x3a3428, ok ? 0.88 : 0.75).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
      this.bg.lineStyle(2, ok ? 0xbfffb0 : 0xffffff, ok ? 0.8 : 0.3).strokeRoundedRect(-w / 2, -h / 2, w, h, h / 2);
      this.bg.fillTriangle(-8, h / 2 - 1, 8, h / 2 - 1, 0, h / 2 + 9);
      this.text.setX(iw / 2).setColor(ok ? '#ffffff' : '#e8dcc8');
      this.icon.setVisible(!!icon);
      if (icon) this.icon.setTexture(icon).setDisplaySize(34, 34).setX(-w / 2 + 14 + 17);
      if (!this.box.visible) { this.box.setScale(0.6); this.scene.tweens.add({ targets: this.box, scale: 1, duration: 160, ease: 'Back.easeOut' }); }
    }
    this.shakeT = Math.max(0, this.shakeT - dt);
    const m = this.halfW + 8;
    this.box.setVisible(true).setPosition(Phaser.Math.Clamp(x, m, this.scene.scale.width - m) + (this.shakeT > 0 ? Math.sin(this.shakeT * 60) * 6 : 0), Math.max(40, y));
  }

  deny(): void { this.shakeT = 0.3; }

  /** A screen point on the tag (with a little room round it for a finger). */
  contains(x: number, y: number): boolean {
    return this.box.visible && Math.abs(x - this.box.x) <= this.halfW + 10 && Math.abs(y - this.box.y) <= 32;
  }

  hide(): void { this.box.setVisible(false); this.key = ''; }
}

// ------------------------------------------------------------------ bubbles over the world

/** Round bubbles with a picture over things that need the farmer (pooled, placed every frame). */
export class Bubbles {
  private pool: { box: Phaser.GameObjects.Container; img: Phaser.GameObjects.Image; ring: Phaser.GameObjects.Arc; arc: Phaser.GameObjects.Graphics; n: Phaser.GameObjects.Text }[] = [];
  private n = 0;

  constructor(private scene: Phaser.Scene) {}

  begin(): void { this.n = 0; }

  /** A bubble; `progress` 0..1 draws a ring round it (a building at work), `count` a number badge. */
  put(x: number, y: number, icon: string, color = 0xffffff, scale = 1, progress = -1, count = 0): void {
    let b = this.pool[this.n];
    if (!b) {
      const ring = this.scene.add.circle(0, 0, 26, 0xffffff, 0.95).setStrokeStyle(3, 0x2a1a08, 0.6);
      const img = this.scene.add.image(0, -1, icon);
      const arc = this.scene.add.graphics();
      const n = txt(this.scene, 20, -20, '', { size: 18, color: '#ffffff', strokeThickness: 4, stroke: '#2a1a08' });
      const box = this.scene.add.container(0, 0, [ring, arc, img, n]).setDepth(UI_DEPTH - 40);
      b = { box, img, ring, arc, n };
      this.pool.push(b);
    }
    this.n++;
    if (b.img.texture.key !== icon) b.img.setTexture(icon);
    b.img.setDisplaySize(38, 38);
    b.ring.setFillStyle(color, 0.95);
    b.arc.clear();
    if (progress >= 0) {
      b.arc.lineStyle(5, 0x000000, 0.25).strokeCircle(0, 0, 29);
      b.arc.lineStyle(5, 0x5fd04a, 1).beginPath().arc(0, 0, 29, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, progress)).strokePath();
    }
    b.n.setText(count > 1 ? '×' + count : '');
    b.box.setVisible(true).setPosition(x, y).setScale(scale);
  }

  end(): void { for (let i = this.n; i < this.pool.length; i++) this.pool[i].box.setVisible(false); }
}
