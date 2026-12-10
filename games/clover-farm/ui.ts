// Clover Farm: the 2D parts drawn over the 3D farm: the market's order cards (frosted glass, the
// produce asked for with ticks, a timer bar and the reward), the prompt over what USE would work
// on, the little bubbles over ready animals and thirsty plots, stars, and the theme's callouts.
import Phaser from 'phaser';
import { txt, labelAt, fitWidth } from '@core';
import type { Order } from './sim';
import { itemThumb, ICON } from './thumbs';
import { popStyle, bannerStyle } from './screens';

export const UI_DEPTH = 8000;

/** A frosted glass panel (the modern style's look). */
export function glass(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, r = 18, tint = 0x14200e, alpha = 0.72): Phaser.GameObjects.Graphics {
  g.fillStyle(0x000000, 0.22).fillRoundedRect(x, y + 5, w, h, r);
  g.fillStyle(tint, alpha).fillRoundedRect(x, y, w, h, r);
  g.fillStyle(0xffffff, 0.09).fillRoundedRect(x + 4, y + 3, w - 8, Math.min(h * 0.42, 40), { tl: r - 3, tr: r - 3, bl: 6, br: 6 });
  g.lineStyle(2, 0xffffff, 0.32).strokeRoundedRect(x, y, w, h, r);
  return g;
}

export function drawStar(g: Phaser.GameObjects.Graphics, x: number, y: number, r: number, filled: boolean): void {
  const pts: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.46 : r;
    pts.push(new Phaser.Math.Vector2(x + Math.cos(a) * rr, y + Math.sin(a) * rr));
  }
  g.fillStyle(0x000000, 0.25).fillPoints(pts.map((p) => new Phaser.Math.Vector2(p.x, p.y + 4)), true);
  g.fillStyle(filled ? 0xffcf3f : 0xd8ccb0, 1).fillPoints(pts, true);
  g.lineStyle(3, filled ? 0x9a5a08 : 0xa89a7a, 1).strokePoints(pts, true, true);
}

/** A callout that floats up and fades, in the theme's face. */
export function pop(scene: Phaser.Scene, x: number, y: number, s: string, color = 'gold', size = 30, body = false, depth = UI_DEPTH + 20): void {
  const img = labelAt(scene, x, y, s, popStyle(color, size, body)).setDepth(depth);
  fitWidth(img, scene.scale.width - 40);
  const m = 20;
  img.x = Phaser.Math.Clamp(x, img.displayWidth / 2 + m, scene.scale.width - img.displayWidth / 2 - m);
  img.setScale(img.scale * 0.6);
  scene.tweens.add({ targets: img, scale: img.scale / 0.6, duration: 160, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: img, y: y - 64, alpha: 0, delay: 380, duration: 640, ease: 'Cubic.easeOut', onComplete: () => img.destroy() });
}

/** A banner across the screen under the HUD. */
export function banner(scene: Phaser.Scene, s: string, fill: string[], y = 200): void {
  const b = fitWidth(labelAt(scene, scene.scale.width / 2, y, s, bannerStyle(fill)), Math.min(scene.scale.width - 80, 900)).setDepth(UI_DEPTH + 10);
  const sc = b.scale;
  b.setScale(sc * 0.4);
  scene.tweens.add({ targets: b, scale: sc, duration: 300, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: b, alpha: 0, y: y - 30, delay: 1700, duration: 400, onComplete: () => b.destroy() });
}

// ------------------------------------------------------------------ the order cards

export const CARD = { w: 300, h: 84, gap: 8, slot: 64 };

/** One order: the produce asked for (a tick once it is all in), the reward and a timer bar. */
class OrderCard {
  readonly box: Phaser.GameObjects.Container;
  private bar: Phaser.GameObjects.Graphics;
  private counts: Phaser.GameObjects.Text[] = [];
  private icons: Phaser.GameObjects.Image[] = [];
  private ticks: Phaser.GameObjects.Graphics[] = [];
  private got: number[] = [];
  y = 0;
  leaving = false;

  constructor(private scene: Phaser.Scene, readonly order: Order, x: number, y: number) {
    const { w, h, slot } = CARD;
    this.y = y;
    this.box = scene.add.container(x, y).setDepth(UI_DEPTH - 20);
    const bg = glass(scene.add.graphics(), -w / 2, -h / 2, w, h);
    this.box.add(bg);
    order.lines.forEach((l, i) => {
      const cx = -w / 2 + 14 + slot / 2 + i * slot;
      const plate = scene.add.graphics();
      plate.fillStyle(0xfff6e0, 0.92).fillRoundedRect(cx - 26, -h / 2 + 8, 52, 50, 12);
      const img = scene.add.image(cx, -h / 2 + 32, itemThumb(l.item)).setDisplaySize(50, 50);
      const n = txt(scene, cx + 18, -h / 2 + 50, `${l.got}/${l.qty}`, { size: 18, color: '#ffffff', strokeThickness: 4, stroke: '#2a1a08' });
      const tick = scene.add.graphics({ x: cx + 18, y: -h / 2 + 14 });
      tick.fillStyle(0x2fae5a, 1).fillCircle(0, 0, 11).lineStyle(4, 0xffffff, 1);
      tick.beginPath(); tick.moveTo(-5, 0); tick.lineTo(-1, 4); tick.lineTo(6, -4); tick.strokePath();
      tick.setVisible(false);
      this.box.add([plate, img, n, tick]);
      this.icons.push(img); this.counts.push(n); this.ticks.push(tick); this.got.push(l.got);
    });
    // the reward on the right
    const rx = w / 2 - 40;
    this.box.add(scene.add.image(rx, -h / 2 + 22, ICON.coin).setDisplaySize(28, 28));
    this.box.add(txt(scene, rx, -h / 2 + 50, String(order.reward), { size: 22, color: '#ffe27a', strokeThickness: 4, stroke: '#2a1a08' }));
    this.bar = scene.add.graphics();
    this.box.add(this.bar);
    this.box.setScale(0.2).setAlpha(0);
    scene.tweens.add({ targets: this.box, scale: 1, alpha: 1, duration: 320, ease: 'Back.easeOut' });
  }

  update(time: number, flashT: number): void {
    const o = this.order;
    const { w, h } = CARD;
    o.lines.forEach((l, i) => {
      if (l.got !== this.got[i]) {
        this.got[i] = l.got;
        this.counts[i].setText(`${l.got}/${l.qty}`);
        this.scene.tweens.add({ targets: this.icons[i], scale: this.icons[i].scale * 1.25, duration: 120, yoyo: true });
        if (l.got >= l.qty) {
          this.ticks[i].setVisible(true).setScale(0);
          this.scene.tweens.add({ targets: this.ticks[i], scale: 1, duration: 260, ease: 'Back.easeOut' });
        }
      }
    });
    const ratio = Math.max(0, o.time / o.max);
    const low = ratio < 0.25;
    this.box.x = this.baseX + (low ? Math.sin(time * 38) * 2.5 : 0);
    const bw = w - 28, y0 = h / 2 - 15;
    this.bar.clear();
    this.bar.fillStyle(0x000000, 0.35).fillRoundedRect(-bw / 2, y0, bw, 9, 4);
    const col = ratio > 0.5 ? 0x5fd04a : ratio > 0.25 ? 0xf2b33a : 0xe2412f;
    if (ratio > 0) this.bar.fillStyle(col, 1).fillRoundedRect(-bw / 2, y0, Math.max(9, bw * ratio), 9, 4);
    if (flashT > 0) this.bar.lineStyle(3, 0xffffff, flashT).strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
  }

  baseX = 0;

  /** Floats away: filled (up, green) or missed (down, red). */
  leave(done: boolean): void {
    this.leaving = true;
    const g = this.scene.add.graphics();
    g.fillStyle(done ? 0x5fd04a : 0xe2412f, 0.45).fillRoundedRect(-CARD.w / 2, -CARD.h / 2, CARD.w, CARD.h, 18);
    this.box.add(g);
    this.scene.tweens.add({
      targets: this.box, x: this.box.x + (done ? 0 : 40), y: this.box.y + (done ? -30 : 30), alpha: 0, scale: done ? 1.1 : 0.9, duration: 420, delay: 120, ease: 'Quad.easeIn',
      onComplete: () => this.box.destroy(),
    });
  }
}

/** The market's order cards, stacked down the right side under the HUD. */
export class OrderBoard {
  private cards = new Map<number, OrderCard>();
  private flash = 0;

  constructor(private scene: Phaser.Scene, private x: number, private y0: number) {}

  /** Adds cards for new orders, removes the ones that left, slides the rest into place. */
  sync(orders: Order[], time: number, dt: number): void {
    this.flash = Math.max(0, this.flash - dt * 2);
    for (const o of orders) if (!this.cards.has(o.id)) {
      const c = new OrderCard(this.scene, o, this.x, this.y0 + this.cards.size * (CARD.h + CARD.gap));
      c.baseX = this.x;
      this.cards.set(o.id, c);
    }
    // orders closed with the day (no penalty): their cards fade
    for (const [id, c] of this.cards) if (!orders.some((o) => o.id === id)) { this.cards.delete(id); c.leave(true); }
    let i = 0;
    for (const c of this.cards.values()) {
      const ty = this.y0 + i * (CARD.h + CARD.gap);
      c.box.y += (ty - c.box.y) * Math.min(1, dt * 10);
      c.update(time, this.flash);
      i++;
    }
  }

  /** An order left the board. */
  remove(id: number, done: boolean): void {
    const c = this.cards.get(id);
    if (!c) return;
    this.cards.delete(id);
    c.leave(done);
  }

  /** Where an order's card sits (for coins flying out of it). */
  pos(id: number): { x: number; y: number } | null {
    const c = this.cards.get(id);
    return c ? { x: c.box.x, y: c.box.y } : null;
  }

  pulse(): void { this.flash = 1; }

  clear(): void {
    for (const c of this.cards.values()) c.box.destroy();
    this.cards.clear();
  }
}

// ------------------------------------------------------------------ the prompt over the target

/** A small glass tag over what USE would work on: the action's word (and a seed's picture). */
export class Prompt {
  readonly box: Phaser.GameObjects.Container;
  private bg: Phaser.GameObjects.Graphics;
  private text: Phaser.GameObjects.Text;
  private icon: Phaser.GameObjects.Image;
  private key = '';
  private shakeT = 0;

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
    this.box.setVisible(true).setPosition(x + (this.shakeT > 0 ? Math.sin(this.shakeT * 60) * 6 : 0), y);
  }

  /** A refused USE: the tag shakes. */
  deny(): void { this.shakeT = 0.3; }

  hide(): void { this.box.setVisible(false); this.key = ''; }
}

// ------------------------------------------------------------------ bubbles over the world

/** Round bubbles with a picture over things that need the farmer (pooled, placed every frame). */
export class Bubbles {
  private pool: { box: Phaser.GameObjects.Container; img: Phaser.GameObjects.Image; ring: Phaser.GameObjects.Arc }[] = [];
  private n = 0;

  constructor(private scene: Phaser.Scene) {}

  begin(): void { this.n = 0; }

  put(x: number, y: number, icon: string, color = 0xffffff, scale = 1): void {
    let b = this.pool[this.n];
    if (!b) {
      const ring = this.scene.add.circle(0, 0, 26, 0xffffff, 0.95).setStrokeStyle(3, 0x2a1a08, 0.6);
      const img = this.scene.add.image(0, -1, icon);
      const box = this.scene.add.container(0, 0, [ring, img]).setDepth(UI_DEPTH - 40);
      b = { box, img, ring };
      this.pool.push(b);
    }
    this.n++;
    if (b.img.texture.key !== icon) b.img.setTexture(icon);
    b.img.setDisplaySize(38, 38);
    b.ring.setFillStyle(color, 0.95);
    b.box.setVisible(true).setPosition(x, y).setScale(scale);
  }

  end(): void { for (let i = this.n; i < this.pool.length; i++) this.pool[i].box.setVisible(false); }
}
