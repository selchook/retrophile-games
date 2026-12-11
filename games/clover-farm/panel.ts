// Clover Farm: the panels over the farm, in the menu theme. A Panel is a plank board (or a ledger
// card) with a title, a close button, optional tabs and focusable tiles and buttons: taps work on
// touch and mouse, and the arrow keys (the pad's stick and d-pad) move a sunflower focus ring to
// the nearest piece in that direction, Enter / Space presses it, Q / E change the tab and Esc
// closes the panel (it counts as a modal: Esc does not pause meanwhile). The farm keeps working
// behind it. The panels themselves (shop, building, market, seeds, tasks, land, the day's summary
// and the confirmations) are built by the functions below from the simulation's state, and rebuilt
// when that state changes.
import Phaser from 'phaser';
import {
  t, labelAt, fitWidth, GlyphText, FmtLine, KitButton, skinImage, themeCard, pushModal, burst,
} from '@core';
import {
  ANIMALS, BUILDINGS, DECOR, DUCK, PATH_PRICE, UPGRADES, VALUE, CROPS, TREES, CROP_IDS, TREE_IDS, ANIMAL_KINDS, BUILDING_KINDS, DECOR_KINDS, UPGRADE_IDS, START, ITEM_IDS,
  bSpeed, bQueue, bUpgradeCost, charmBonus, type ItemId, type BuildingKind, type AnimalKind, type DecorKind, type UpgradeId, type Recipe,
} from './defs';
import { PARCELS, PLOTS, TREE_SLOTS, LOTS, DECOR_SLOTS, PENS } from './layout';
import type { Sim, Why, Order } from './sim';
import { goalSubject, type Goal } from './goals';
import { itemThumb, animalThumb, buildingThumb, decorThumb, DUCK_THUMB, upgradeThumb, LAND_THUMB, PATH_THUMB, ICON } from './thumbs';
import * as SCR from './screens';
import { PANEL, TILE, SUMMARY, CONFIRM, BARN, MEADOW, WOOD, SUN } from './theme';
import { UI_DEPTH } from './ui';

export const PANEL_DEPTH = 9650;

type Obj = Phaser.GameObjects.GameObject & Phaser.GameObjects.Components.Transform;

interface Focusable { x: number; y: number; w: number; h: number; act: () => void; round?: boolean }

export interface PanelOptions {
  w: number;
  h: number;
  /** The plank board (default) or the ledger card. */
  card?: boolean;
  title?: string;
  tabs?: string[];
  tab?: number;
  /** Draws the panel's content (called again on every refresh). */
  draw: (p: Panel) => void;
  /** A signature of the state the panel shows: when it changes, the panel is rebuilt. */
  sig?: () => string;
  /** Called every frame (live bars). */
  tick?: (p: Panel, dt: number) => void;
  onClose?: () => void;
  /** No close button (the summary and confirmations have their own). */
  noClose?: boolean;
  /** What Esc does on a panel without a close button. */
  onEscape?: () => void;
}

export class Panel {
  readonly scene: Phaser.Scene;
  readonly root: Phaser.GameObjects.Container;
  body!: Phaser.GameObjects.Container;
  private dim: Phaser.GameObjects.Rectangle;
  private ring: Phaser.GameObjects.Graphics;
  private items: Focusable[] = [];
  focus = 0;
  tab: number;
  closed = false;
  private release: () => void;
  private lastSig = '';
  /** Live pieces a panel's tick redraws. */
  live: Record<string, Phaser.GameObjects.Graphics> = {};

  constructor(scene: Phaser.Scene, readonly o: PanelOptions, readonly keys: () => boolean) {
    this.scene = scene;
    this.tab = o.tab ?? 0;
    const { width, height } = scene.scale;
    this.dim = scene.add.rectangle(0, 0, width, height, 0x10200a, 0.5).setOrigin(0).setDepth(PANEL_DEPTH).setInteractive();
    this.dim.on('pointerup', (p: Phaser.Input.Pointer) => {
      // a tap outside the board closes it
      const b = this.bounds();
      if (!this.o.noClose && (p.x < b.x0 || p.x > b.x1 || p.y < b.y0 || p.y > b.y1)) this.close();
    });
    this.root = scene.add.container(width / 2, height / 2 + 8).setDepth(PANEL_DEPTH + 1);
    this.root.add(o.card ? themeCard(scene, 0, 0, o.w, o.h) : skinImage(scene, 0, 0, 'board', o.w, o.h, 'up', WOOD));
    this.ring = scene.add.graphics();
    this.release = pushModal(scene);
    this.refresh();
    this.root.setScale(0.9).setAlpha(0);
    scene.tweens.add({ targets: this.root, scale: 1, alpha: 1, duration: 180, ease: 'Back.easeOut' });
  }

  private bounds(): { x0: number; x1: number; y0: number; y1: number } {
    return { x0: this.root.x - this.o.w / 2, x1: this.root.x + this.o.w / 2, y0: this.root.y - this.o.h / 2, y1: this.root.y + this.o.h / 2 };
  }

  get top(): number { return -this.o.h / 2; }
  get left(): number { return -this.o.w / 2; }

  /** Rebuilds the content (keeps the focus where it was, as far as it can). */
  refresh(): void {
    if (this.closed) return;
    // the focus ring outlives the body it sits in
    if (this.body) { this.body.remove(this.ring, false); this.body.destroy(true); }
    this.items = [];
    this.live = {};
    this.body = this.scene.add.container(0, 0);
    this.root.add(this.body);
    const o = this.o;
    if (o.title) {
      const ty = this.top + 48;
      this.add(fitWidth(labelAt(this.scene, 0, ty, o.title, o.card ? SCR.SUM_TITLE : SCR.PANEL_TITLE), o.w - 340));
    }
    if (o.tabs) {
      const n = o.tabs.length, w = SCR.TAB.w, gap = 10, x0 = -((n - 1) * (w + gap)) / 2, y = this.top + 116;
      o.tabs.forEach((s, i) => {
        const b = new KitButton(this.scene, x0 + i * (w + gap), y, { w, h: SCR.TAB.h, color: i === this.tab ? MEADOW : WOOD, label: s, style: SCR.TAB_LABEL, on: i === this.tab, sfx: null }, () => this.setTab(i));
        this.add(b);
        this.focusable(b.x, b.y, w, SCR.TAB.h, () => this.setTab(i));
      });
    }
    o.draw(this);
    if (!o.noClose) {
      const cx = this.o.w / 2 - 44, cy = this.top + 44;
      const x = new KitButton(this.scene, cx, cy, { w: SCR.CLOSE, h: SCR.CLOSE, color: BARN, label: '✕', style: { size: 30 } }, () => this.close());
      this.add(x);
    }
    this.body.add(this.ring);
    this.focus = Math.min(this.focus, this.items.length - 1);
    this.drawRing();
    this.lastSig = o.sig?.() ?? '';
  }

  add(...objs: Obj[]): void { this.body.add(objs); }

  /** Registers a piece the keys can reach (body coordinates, its centre). */
  focusable(x: number, y: number, w: number, h: number, act: () => void, round = false): number {
    this.items.push({ x, y, w, h, act, round });
    return this.items.length - 1;
  }

  setTab(i: number): void {
    if (!this.o.tabs || i === this.tab) return;
    this.tab = (i + this.o.tabs.length) % this.o.tabs.length;
    this.focus = 0;
    (this.scene as unknown as { sfx(k: string, c?: object): void }).sfx('move', { volume: 0.4 });
    this.refresh();
    // keep the focus on the tab row
    this.focus = this.tab;
    this.drawRing();
  }

  private drawRing(): void {
    this.ring.clear();
    const f = this.items[this.focus];
    if (!f || !this.keys()) return;
    this.ring.lineStyle(5, SUN, 1);
    if (f.round) this.ring.strokeCircle(f.x, f.y, f.w / 2 + 6);
    else this.ring.strokeRoundedRect(f.x - f.w / 2 - 6, f.y - f.h / 2 - 6, f.w + 12, f.h + 12, 18);
  }

  /** A key from the keyboard (or the pad): true when the panel used it. */
  key(k: string): boolean {
    if (this.closed) return false;
    if (k === 'escape') {
      if (this.o.onEscape) { this.close(); this.o.onEscape(); } else if (!this.o.noClose) this.close();
      return true;
    }
    const dirs: Record<string, [number, number]> = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
    const d = dirs[k];
    if (d) { this.move(d[0], d[1]); return true; }
    if (k === 'enter' || k === ' ' || (k === 'e' && !this.o.tabs)) { this.items[this.focus]?.act(); return true; }
    if (k === 'q' && this.o.tabs) { this.setTab(this.tab - 1); return true; }
    if ((k === 'e' || k === 'tab') && this.o.tabs) { this.setTab(this.tab + 1); return true; }
    return true;
  }

  private move(dx: number, dy: number): void {
    const c = this.items[this.focus];
    if (!c) { this.focus = 0; this.drawRing(); return; }
    let best = -1, bs = Infinity;
    this.items.forEach((f, i) => {
      if (i === this.focus) return;
      const vx = f.x - c.x, vy = f.y - c.y;
      const along = vx * dx + vy * dy;
      if (along <= 4) return;
      const across = Math.abs(vx * dy - vy * dx);
      const score = along + across * 2.2;
      if (score < bs) { bs = score; best = i; }
    });
    if (best >= 0) { this.focus = best; (this.scene as unknown as { sfx(k: string, c?: object): void }).sfx('move', { volume: 0.3 }); }
    this.drawRing();
  }

  /** Points the focus at the piece under the mouse. */
  hover(i: number): void { if (this.focus !== i) { this.focus = i; this.drawRing(); } }

  update(dt: number): void {
    if (this.closed) return;
    if (this.o.sig) { const s = this.o.sig(); if (s !== this.lastSig) this.refresh(); }
    this.o.tick?.(this, dt);
  }

  /** A point of the body in screen coordinates. */
  screen(x: number, y: number): { x: number; y: number } { return { x: this.root.x + x * this.root.scaleX, y: this.root.y + y * this.root.scaleY }; }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    this.release();
    this.dim.destroy();
    this.scene.tweens.add({ targets: this.root, scale: 0.92, alpha: 0, duration: 140, onComplete: () => this.root.destroy(true) });
    this.o.onClose?.();
  }

  // ------------------------------------------------------------------ building blocks

  /** A shop tile: a picture, a name, a note and a price plate; tapping it calls `act`. */
  tile(x: number, y: number, o: { thumb: string; name: string; note?: string; icons?: string[]; noteKey?: [string, Record<string, string | number>]; price?: number | null; lock?: number; tag?: string; state: 'can' | 'poor' | 'off' | 'done'; count?: number; act: () => void; w?: number; h?: number }): void {
    const w = o.w ?? TILE.w, h = o.h ?? TILE.h, s = this.scene;
    const i = this.items.length;
    const plate = skinImage(s, x, y, 'plate', w, h, this.focus === i && this.keys() ? 'on' : 'up', o.state === 'off' ? SCR.TILE_COLOR.off : SCR.TILE_COLOR.can);
    const img = s.add.image(x, y - h / 2 + 62, o.thumb).setDisplaySize(104, 104);
    if (o.state === 'off') img.setAlpha(0.55);
    const name = fitWidth(labelAt(s, x, y + h / 2 - 84, o.name, SCR.TILE_NAME), w - 16);
    this.add(plate, img, name);
    if (o.note) this.add(fitWidth(labelAt(s, x, y + h / 2 - 58, o.note, SCR.TILE_NOTE), w - 14));
    else if (o.icons) {
      // what it makes, as small pictures (names would not fit)
      const n = o.icons.length, sz = Math.min(30, (w - 20) / n - 2);
      o.icons.forEach((k, j) => this.add(s.add.image(x + (j - (n - 1) / 2) * (sz + 2), y + h / 2 - 58, k).setDisplaySize(sz, sz)));
    }
    else if (o.noteKey) { const f = new FmtLine(s, x, y + h / 2 - 58, SCR.TILE_NOTE).set(o.noteKey[0], o.noteKey[1]); fitWidth(f as unknown as Phaser.GameObjects.Image, w - 14); this.add(f); }
    if (o.count) this.add(new GlyphText(s, x + w / 2 - 18, y - h / 2 + 22, '×' + o.count, SCR.COUNT, 1));
    const py = y + h / 2 - 26;
    if (o.lock) {
      this.add(skinImage(s, x, py, 'plate', SCR.PRICE.w, SCR.PRICE.h, 'up', SCR.PRICE_COLOR.locked), s.add.image(x - 40, py - 2, ICON.lock).setDisplaySize(26, 26));
      this.add(new FmtLine(s, x + 12, py - 2, SCR.PRICE_STYLE).set('lvN', { n: o.lock }));
    } else if (o.tag) {
      this.add(skinImage(s, x, py, 'plate', SCR.PRICE.w, SCR.PRICE.h, 'up', SCR.PRICE_COLOR.done));
      this.add(fitWidth(labelAt(s, x, py - 2, o.tag, SCR.PRICE_STYLE), SCR.PRICE.w - 14));
    } else if (o.price !== undefined && o.price !== null) {
      const col = o.state === 'can' ? SCR.PRICE_COLOR.can : SCR.PRICE_COLOR.poor;
      this.add(skinImage(s, x, py, 'plate', SCR.PRICE.w, SCR.PRICE.h, 'up', col));
      const n = new GlyphText(s, x + 14, py - 2, String(o.price), SCR.PRICE_STYLE, 0.5);
      this.add(s.add.image(x + 14 - n.textWidth / 2 - 18, py - 2, ICON.coin).setDisplaySize(26, 26), n);
    }
    const zone = s.add.zone(x, y, w, h).setInteractive({ useHandCursor: true });
    zone.on('pointerup', (p: Phaser.Input.Pointer) => { if (p.getDistance() < 30) o.act(); });
    zone.on('pointerover', (p: Phaser.Input.Pointer) => { if (!p.wasTouch) this.hover(i); });
    this.add(zone);
    this.focusable(x, y, w, h, o.act);
  }

  /** A themed button with a label (and an optional icon or number after it). */
  button(x: number, y: number, w: number, h: number, color: number, label: string, act: () => void, o: { enabled?: boolean; price?: number; icon?: string; size?: number } = {}): KitButton {
    const s = this.scene;
    const b = new KitButton(s, x, y, { w, h, color, label: o.price !== undefined || o.icon ? '' : label, style: { size: o.size ?? SCR.BTN_LABEL.size }, tapWhenOff: true }, act);
    if (o.price !== undefined || o.icon) {
      const lb = labelAt(s, 0, 0, label, { size: o.size ?? 24 });
      const n = o.price !== undefined ? new GlyphText(s, 0, 0, String(o.price), SCR.PRICE_STYLE, 0) : null;
      const ic = s.add.image(0, 0, o.icon ?? ICON.coin).setDisplaySize(28, 28);
      const tw = lb.width + 10 + 30 + (n ? 4 + n.textWidth : 0);
      let cx = -tw / 2;
      lb.setX(cx + lb.width / 2); cx += lb.width + 10;
      ic.setX(cx + 14); cx += 34;
      if (n) n.setX(cx);
      if (tw > w - 20) { const k = (w - 20) / tw; for (const q of [lb, ic, n]) if (q) { q.setScale(q.scaleX * k, q.scaleY * k); q.x *= k; } }
      b.addContent(lb, ic, ...(n ? [n] : []));
    }
    if (o.enabled === false) { b.enabled = false; b.face.setTexture(b.face.texture.key); b.setAlpha(0.6); }
    this.add(b);
    this.focusable(x, y, w, h, act);
    return b;
  }

  /** A line of plain text in the body (a note). */
  text(x: number, y: number, s: string, style = SCR.BODY, maxW = 600, ax = 0.5): Phaser.GameObjects.Image {
    const l = fitWidth(labelAt(this.scene, x, y, s, style, ax), maxW);
    this.add(l);
    return l;
  }
}

// ------------------------------------------------------------------ the panels

/** What the panels need from the Play scene. */
export interface PanelHost {
  scene: Phaser.Scene;
  sim: Sim;
  keys(): boolean;
  sfx(key: string, cfg?: { volume?: number; rate?: number }): void;
  /** A purchase went through at a point on screen (juice). */
  bought(x: number, y: number): void;
  /** A refusal: why (pops a callout at a point on screen). */
  refuse(why: Why | 'goal', x: number, y: number): void;
  openLand(i: number): void;
  openMap(): void;
  /** Closes the shop and lets the farmer lay and dig up paths. */
  editPaths(): void;
  /** A seed was chosen in the seed window. */
  seedPicked(): void;
  /** A goal's reward was claimed at a point on screen (coins fly to the wallet). */
  goalClaimed(x: number, y: number, coins: number): void;
  newFarm(): void;
  /** A building or decor slot the shop was opened from (it builds there). */
  lot: number | null;
  slot: number | null;
  closed(): void;
}

const why2state = (w: Why | 'goal'): 'can' | 'poor' | 'off' => (w === null ? 'can' : w === 'poor' ? 'poor' : 'off');

function tileXY(p: Panel, i: number, cols = TILE.cols, w = TILE.w, h = TILE.h, y0 = p.top + 168): { x: number; y: number } {
  const col = i % cols, row = Math.floor(i / cols);
  const total = cols * w + (cols - 1) * TILE.gap;
  return { x: -total / 2 + w / 2 + col * (w + TILE.gap), y: y0 + h / 2 + row * (h + TILE.gap) };
}

/** The wallet top-left of a board. */
function wallet(p: Panel, sim: Sim): void {
  const x = p.left + 40, y = p.top + 46;
  p.add(p.scene.add.image(x + 16, y, ICON.coin).setDisplaySize(34, 34), new GlyphText(p.scene, x + 40, y, String(sim.coins), SCR.WALLET, 0));
}

export const SHOP_TABS = ['tabAnimals', 'tabBuildings', 'tabDecor', 'tabLand', 'tabFarm'] as const;

/** The farm shop: animals, buildings, decor, land and the farm's upgrades. */
export function shopPanel(h: PanelHost, tab = 0): Panel {
  const sim = h.sim;
  const sig = () => `${sim.coins}|${sim.level}|${sim.s.animals.length}|${sim.s.buildings.map((b) => b?.kind ?? '').join()}|${sim.s.decor.join()}|${sim.s.ducks}|${sim.s.owned.join()}|${Object.values(sim.s.up).join()}`;
  return new Panel(h.scene, {
    w: PANEL.w, h: PANEL.h, title: t('shopTitle'), tabs: SHOP_TABS.map((k) => t(k)), tab, sig, onClose: () => h.closed(),
    draw: (p) => {
      wallet(p, sim);
      const at = (i: number) => tileXY(p, i);
      const done = (x: number, y: number) => { const s = p.screen(x, y); h.bought(s.x, s.y); };
      const refuse = (w: Why, x: number, y: number) => { const s = p.screen(x, y); h.refuse(w, s.x, s.y); };
      if (p.tab === 0) ANIMAL_KINDS.forEach((k, i) => {
        const d = ANIMALS[k], why = sim.animalWhy(k), { x, y } = at(i);
        const n = sim.s.animals.filter((a) => a.kind === k).length;
        p.tile(x, y, {
          thumb: animalThumb(k), name: t('a_' + k), count: n,
          ...(why === 'room' ? { note: t(d.home === 'coop' ? 'coopFull' : 'penFull') } : { note: t('makesEvery', { item: t('i_' + d.product), s: d.period }) }),
          price: d.price, lock: why === 'level' ? d.level : undefined, state: why2state(why),
          act: () => { if (sim.buyAnimal(k)) done(x, y); else refuse(sim.animalWhy(k), x, y); },
        });
      });
      if (p.tab === 1) BUILDING_KINDS.forEach((k, i) => {
        const d = BUILDINGS[k], { x, y } = at(i);
        const lot = h.lot !== null && !sim.s.buildings[h.lot] ? h.lot : sim.freeLot();
        const why = sim.buildingWhy(k, lot ?? -1);
        const n = sim.s.buildings.filter((b) => b?.kind === k).length;
        const outs = [...new Set(d.recipes.map((r) => r.out))].map((o) => itemThumb(o));
        p.tile(x, y, {
          thumb: buildingThumb(k), name: t('b_' + k), count: n, ...(why === 'lot' && d.level <= sim.level ? { note: t('needLot') } : { icons: outs }),
          price: d.price, lock: why === 'level' ? d.level : undefined, state: why2state(why),
          act: () => {
            const l = h.lot !== null && !sim.s.buildings[h.lot] ? h.lot : sim.freeLot();
            if (l !== null && sim.buyBuilding(k, l)) { done(x, y); p.close(); } else refuse(sim.buildingWhy(k, l ?? -1), x, y);
          },
        });
      });
      if (p.tab === 2) DECOR_KINDS.forEach((k, i) => {
        const d = DECOR[k], { x, y } = at(i);
        const slot = h.slot !== null && !sim.s.decor[h.slot] ? h.slot : sim.freeDecor();
        const why = sim.decorWhy(k, slot ?? -1);
        p.tile(x, y, {
          thumb: decorThumb(k), name: t('d_' + k), noteKey: ['charmN', { n: d.charm }], count: sim.s.decor.filter((q) => q === k).length,
          price: d.price, lock: why === 'level' ? d.level : undefined, state: why2state(why),
          act: () => {
            const sl = h.slot !== null && !sim.s.decor[h.slot] ? h.slot : sim.freeDecor();
            if (sl !== null && sim.buyDecor(k, sl)) { done(x, y); if (h.slot !== null) p.close(); } else refuse(sim.decorWhy(k, sl ?? -1), x, y);
          },
        });
      });
      // the last decor tile: ducks for the home pond
      if (p.tab === 2) {
        const why = sim.duckWhy(), { x, y } = at(DECOR_KINDS.length);
        p.tile(x, y, {
          thumb: DUCK_THUMB, name: t('d_duck'), noteKey: ['charmN', { n: DUCK.charm }], count: sim.s.ducks,
          price: why === 'max' ? null : DUCK.price, tag: why === 'max' ? t('maxed') : undefined, lock: why === 'level' ? DUCK.level : undefined,
          state: why === 'max' ? 'done' : why2state(why),
          act: () => { if (sim.buyDuck()) done(x, y); else refuse(sim.duckWhy(), x, y); },
        });
      }
      if (p.tab === 3) PARCELS.forEach((q, i) => {
        const why = sim.parcelWhy(i), { x, y } = at(i);
        p.tile(x, y, {
          thumb: LAND_THUMB, name: t('land_' + q.theme), note: why === 'far' ? t('needNext') : landNote(i),
          price: why === 'owned' ? null : sim.parcelPrice(), tag: why === 'owned' ? t('owned') : undefined,
          state: why === 'owned' ? 'done' : why === 'far' ? 'off' : why2state(why),
          act: () => { if (why === 'owned') return; p.close(); h.openLand(i); },
        });
      });
      if (p.tab === 4) {
        UPGRADE_IDS.forEach((k, i) => {
          const why = sim.upgradeWhy(k), cost = sim.upgradeCost(k), { x, y } = at(i);
          p.tile(x, y, {
            thumb: upgradeThumb(k), name: t('u_' + k), noteKey: upgradeNote(sim, k),
            price: cost, tag: why === 'max' ? t('maxed') : undefined, lock: why === 'level' ? UPGRADES[k].level : undefined,
            state: why === 'max' ? 'done' : why2state(why),
            act: () => { if (sim.buyUpgrade(k)) done(x, y); else refuse(sim.upgradeWhy(k), x, y); },
          });
        });
        // the farm at a glance, and a fresh start
        const { x, y } = at(4);
        const bx = x + TILE.w / 2 + TILE.gap / 2 + TILE.w / 2 + 6;
        const sx = bx - TILE.w / 2 - 10;
        p.text(sx - 60, y - 70, t('farmStats'), SCR.TILE_NAME, 400, 0);
        const rows: [string, string | number][] = [['st_value', sim.value], ['st_level', sim.level], ['st_charm', '+' + Math.round(charmBonus(sim.charm) * 100) + '%'], ['st_land', `${sim.ownedCount + 1}/${PARCELS.length + 1}`]];
        rows.forEach(([k, v], j) => {
          p.text(sx - 60, y - 30 + j * 30, t(k), SCR.TILE_NOTE, 260, 0);
          p.add(new GlyphText(p.scene, sx + 166, y - 30 + j * 30, String(v), SCR.COUNT, 1));
        });
        p.button(at(5).x + 10, y + 140, 240, 60, BARN, t('newFarm'), () => { p.close(); h.newFarm(); }, { size: 22 });
        // the paths: laid (a coin a cell) and dug up on the farm itself
        const pt = at(6);
        p.tile(pt.x, pt.y, { thumb: PATH_THUMB, name: t('paths'), note: t('pathsNote', { n: PATH_PRICE }), price: PATH_PRICE, state: sim.coins >= PATH_PRICE ? 'can' : 'poor', act: () => { p.close(); h.editPaths(); } });
      }
    },
  }, () => h.keys());
}

/** What a parcel holds: its plots, trees, lot, pen and decor spots. */
export function landNote(i: number): string {
  const plots = PLOTS.filter((q) => q.parcel === i).length, trees = TREE_SLOTS.filter((q) => q.parcel === i).length;
  const lots = LOTS.filter((q) => q.parcel === i).length, pen = PENS.find((q) => q.parcel === i);
  const out: string[] = [];
  if (plots) out.push(t('hasPlots', { n: plots }));
  if (trees) out.push(t('hasTrees', { n: trees }));
  if (pen) out.push(t('hasPen', { n: pen.cap }));
  if (lots) out.push(t('hasLot'));
  return out.join(' · ');
}

function upgradeNote(sim: Sim, k: UpgradeId): [string, Record<string, string | number>] {
  const lv = sim.s.up[k];
  if (k === 'plots') return ['plotsNote', { n: sim.s.plotsOpen }];
  if (k === 'barn') return ['barnNote', { a: sim.storeCap, b: sim.storeCap + START.barnStep }];
  if (k === 'coop') return ['coopNote', { a: sim.coopCap, b: sim.coopCap + START.coopStep }];
  return ['bootsNote', { n: Math.round((1 + (lv + 1) * START.speedStep) * 100) }];
}

/** Seconds as m:ss. */
function clock(sec: number): string {
  const n = Math.max(0, Math.round(sec));
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
}

/** A row of goods with how many the barn has of each (green when enough). */
function goodsRow(p: Panel, sim: Sim, x: number, y: number, list: [ItemId, number][], size = 56): number {
  let cx = x;
  for (const [it, n] of list) {
    const have = sim.has(it);
    p.add(p.scene.add.image(cx + size / 2, y - 6, itemThumb(it)).setDisplaySize(size, size));
    const st = { ...SCR.COUNT, color: have >= n ? '#b8ff9a' : '#ffb0a0' };
    p.add(new GlyphText(p.scene, cx + size / 2, y + size / 2 + 2, `${Math.min(have, n)}/${n}`, st, 0.5));
    cx += size + 18;
  }
  return cx;
}

/** A production building: its recipes, its queue, the goods it made and its upgrade. */
export function buildingPanel(h: PanelHost, lot: number): Panel {
  const sim = h.sim;
  const b = () => sim.s.buildings[lot]!;
  const sig = () => { const q = b(); return `${q.lv}|${q.queue.length}|${q.done.length}|${sim.coins}|${sim.stored}|${q.queue.map((x) => x.r).join()}|${sim.level}`; };
  return new Panel(h.scene, {
    w: PANEL.w, h: PANEL.h, title: `${t('b_' + b().kind)} · ${t('lvN', { n: b().lv })}`, sig, onClose: () => h.closed(),
    draw: (p) => {
      const q = b(), d = BUILDINGS[q.kind], s = p.scene;
      wallet(p, sim);
      // left: the picture, the level and the upgrade
      const lx = p.left + 200;
      p.add(s.add.image(lx, p.top + 220, buildingThumb(q.kind)).setDisplaySize(220, 220));
      p.add(new FmtLine(s, lx, p.top + 350, SCR.BODY).set('speedNote', { n: Math.round(bSpeed(q.lv) * 100) }));
      p.add(new FmtLine(s, lx, p.top + 384, SCR.BODY).set('queueNote', { n: bQueue(q.lv) }));
      const cost = bUpgradeCost(q.kind, q.lv);
      p.button(lx, p.top + 450, 300, 70, MEADOW, t('upgrade'), () => {
        const at = p.screen(lx, p.top + 450);
        if (sim.upgradeBuilding(lot)) h.bought(at.x, at.y); else h.refuse('poor', at.x, at.y);
      }, { price: cost, enabled: cost <= sim.coins });
      // right: the recipes
      const rx = p.left + 400;
      d.recipes.forEach((r: Recipe, i) => {
        const y = p.top + 140 + i * 118;
        p.add(skinImage(s, rx + 350, y, 'plate', 700, 106, 'up', SCR.ROW_COLOR));
        if (r.level > sim.level) {
          p.add(s.add.image(rx + 60, y, itemThumb(r.out)).setDisplaySize(72, 72).setAlpha(0.5));
          p.add(s.add.image(rx + 140, y, ICON.lock).setDisplaySize(36, 36));
          p.add(new FmtLine(s, rx + 180, y, SCR.BODY, 0).set('unlockAt', { n: r.level }));
          return;
        }
        const end = goodsRow(p, sim, rx + 20, y - 8, r.in, 54);
        p.text(end + 12, y - 8, '→', SCR.BIG_NUM, 60, 0);
        p.add(s.add.image(end + 80, y - 10, itemThumb(r.out)).setDisplaySize(70, 70));
        if (r.n > 1) p.add(new GlyphText(s, end + 108, y + 22, '×' + r.n, SCR.COUNT, 0.5));
        p.add(s.add.image(end + 142, y - 10, ICON.clock).setDisplaySize(26, 26));
        p.add(new GlyphText(s, end + 158, y - 10, clock(r.time / bSpeed(q.lv)), SCR.COUNT, 0));
        const why = sim.queueWhy(lot, r);
        p.button(rx + 610, y, 150, 64, why === null ? MEADOW : BARN, t('make'), () => {
          const at = p.screen(rx + 610, y);
          if (sim.queue(lot, r.id)) { h.sfx('plant', { volume: 0.5 }); burst(s, at.x, at.y, [0xffcf3f, 0xffffff], 10, 200); }
          else h.refuse(sim.queueWhy(lot, r), at.x, at.y);
        }, { size: 24 });
      });
      // the queue along the bottom
      const qy = p.top + 520, n = bQueue(q.lv), slot = 74;
      const qx0 = rx + 20;
      p.text(qx0, qy - 62, t('queue'), SCR.TILE_NAME, 300, 0);
      for (let k = 0; k < n; k++) {
        const x = qx0 + slot / 2 + k * (slot + 8);
        const g = s.add.graphics();
        g.fillStyle(0x000000, 0.25).fillRoundedRect(x - slot / 2, qy - slot / 2, slot, slot, 14);
        g.lineStyle(2, 0xfff4dc, 0.4).strokeRoundedRect(x - slot / 2, qy - slot / 2, slot, slot, 14);
        p.add(g);
        const job = q.queue[k];
        if (job) {
          const out = d.recipes.find((rr) => rr.id === job.r)!.out;
          p.add(s.add.image(x, qy, itemThumb(out)).setDisplaySize(58, 58).setAlpha(k === 0 ? 1 : 0.6));
          if (k === 0) { const bar = s.add.graphics({ x, y: qy + slot / 2 + 12 }); p.add(bar); p.live.bar = bar; }
        }
      }
      if (q.done.length) {
        const x = p.left + PANEL.w - 150;
        p.text(x, qy - 62, t('readyN', { n: q.done.length }), SCR.TILE_NAME, 220);
        p.button(x, qy, 220, 64, MEADOW, t('collect'), () => {
          const at = p.screen(x, qy);
          if (sim.collectLot(lot)) h.bought(at.x, at.y); else h.refuse('room', at.x, at.y);
        }, { size: 24 });
      }
    },
    tick: (p) => {
      const bar = p.live.bar;
      if (!bar) return;
      const q = b(), job = q.queue[0];
      bar.clear();
      if (!job) return;
      const r = BUILDINGS[q.kind].recipes.find((rr) => rr.id === job.r)!;
      const total = r.time / bSpeed(q.lv), k = 1 - Math.max(0, job.t) / total;
      bar.fillStyle(0x000000, 0.4).fillRoundedRect(-36, -5, 72, 10, 5);
      bar.fillStyle(0x5fd04a, 1).fillRoundedRect(-36, -5, Math.max(10, 72 * k), 10, 5);
    },
  }, () => h.keys());
}

/** The market stall: the orders to fill, and extras to sell. */
export function marketPanel(h: PanelHost, tab = 0): Panel {
  const sim = h.sim;
  const sig = () => `${sim.s.orders.map((o) => o.id).join()}|${JSON.stringify(sim.s.store)}|${sim.coins}`;
  return new Panel(h.scene, {
    w: PANEL.w, h: PANEL.h, title: t('marketTitle'), tabs: [t('tabOrders'), t('tabSell')], tab, sig, onClose: () => h.closed(),
    draw: (p) => {
      const s = p.scene;
      wallet(p, sim);
      // the barn's fill, top right by the close button
      const bx = p.left + PANEL.w - 250, by = p.top + 46;
      p.add(s.add.image(bx, by, ICON.barn).setDisplaySize(34, 34), new GlyphText(s, bx + 24, by, `${sim.stored}/${sim.storeCap}`, SCR.WALLET, 0));
      if (p.tab === 0) orderCards(p, h, true);
      else {
        const items = ITEM_IDS.filter((it) => sim.has(it) > 0);
        if (!items.length) p.text(0, 0, t('barnEmpty'), SCR.BODY, 700);
        const cols = 8, w = 124, hh = 150;
        items.forEach((it, i) => {
          const { x, y } = tileXY(p, i, cols, w, hh);
          const idx = p.focusable(x, y, w, hh, () => sell());
          const plate = skinImage(s, x, y, 'plate', w, hh, 'up', SCR.ROW_COLOR);
          p.add(plate, s.add.image(x, y - 22, itemThumb(it)).setDisplaySize(84, 84), new GlyphText(s, x + w / 2 - 12, y - hh / 2 + 18, '×' + sim.has(it), SCR.COUNT, 1));
          const pr = new GlyphText(s, x + 12, y + 46, '+' + sim.sellPrice(it), SCR.PRICE_STYLE, 0.5);
          p.add(s.add.image(x + 12 - pr.textWidth / 2 - 16, y + 46, ICON.coin).setDisplaySize(24, 24), pr);
          const sell = () => { if (sim.sell(it, 1)) { const at = p.screen(x, y); h.sfx('coin', { volume: 0.45 }); burst(s, at.x, at.y, [0xffcf3f], 6, 160); } };
          const zone = s.add.zone(x, y, w, hh).setInteractive({ useHandCursor: true });
          zone.on('pointerup', (q: Phaser.Input.Pointer) => { if (q.getDistance() < 30) sell(); });
          zone.on('pointerover', (q: Phaser.Input.Pointer) => { if (!q.wasTouch) p.hover(idx); });
          p.add(zone);
        });
        p.text(0, p.top + PANEL.h - 40, t('sellNote', { n: Math.round(50) }), SCR.TILE_NOTE, 900);
      }
    },
    tick: (p) => { if (p.tab === 0) orderBars(p, sim); },
  }, () => h.keys());
}

/**
 * The orders as two columns of cards: the goods with how many the barn has, the reward and the
 * time left; at the stall (`deliver`) each has DELIVER, elsewhere (the task board) only its skip.
 */
function orderCards(p: Panel, h: PanelHost, deliver: boolean): void {
  const sim = h.sim, s = p.scene, orders = sim.s.orders;
  if (!orders.length) p.text(0, 0, t('noOrders'), SCR.BODY, 700);
  orders.slice(0, 6).forEach((o: Order, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    const w = 530, hh = 132, x = (col ? 1 : -1) * (w / 2 + 8), y = p.top + 168 + hh / 2 + row * (hh + 10);
    const can = sim.canFill(o);
    p.add(skinImage(s, x, y, 'plate', w, hh, 'up', o.cart ? 0x9a6a1e : SCR.ROW_COLOR));
    if (o.cart) p.add(s.add.image(x - w / 2 + 28, y - hh / 2 + 22, ICON.star).setDisplaySize(30, 30));
    goodsRow(p, sim, x - w / 2 + 22, y - 16, o.lines.map((l) => [l.item, l.qty] as [ItemId, number]), 52);
    // the reward
    const rx = x + w / 2 - 210;
    p.add(s.add.image(rx, y - 30, ICON.coin).setDisplaySize(30, 30), new GlyphText(s, rx + 20, y - 30, String(o.reward), SCR.WALLET, 0));
    p.add(s.add.image(rx + 104, y - 30, ICON.star).setDisplaySize(26, 26), new GlyphText(s, rx + 122, y - 30, String(o.xp), SCR.COUNT, 0));
    if (deliver) {
      p.button(x + w / 2 - 150, y + 26, 170, 58, can ? MEADOW : 0x6a6a5a, t('deliver'), () => {
        const at = p.screen(x + w / 2 - 150, y + 26);
        if (!sim.deliver(o.id)) h.refuse('poor', at.x, at.y);
      }, { size: 22 });
    } else if (can) {
      // ready: the barn holds it all
      p.add(s.add.image(x + w / 2 - 150, y + 26, ICON.check).setDisplaySize(44, 44));
    }
    p.button(x + w / 2 - 36, y + 26, 54, 58, BARN, '✕', () => { sim.skip(o.id); h.sfx('whoosh', { volume: 0.4 }); }, { size: 20 });
    const bar = s.add.graphics({ x: x - w / 2 + 22, y: y + hh / 2 - 16 });
    p.add(bar);
    p.live['o' + o.id] = bar;
  });
}

/** The orders' time bars (every frame). */
function orderBars(p: Panel, sim: Sim): void {
  for (const o of sim.s.orders) {
    const bar = p.live['o' + o.id];
    if (!bar) continue;
    const k = Math.max(0, o.time / o.max);
    bar.clear();
    bar.fillStyle(0x000000, 0.35).fillRoundedRect(0, -4, 220, 8, 4);
    bar.fillStyle(k > 0.5 ? 0x5fd04a : k > 0.25 ? 0xf2b33a : 0xe2a02f, 1).fillRoundedRect(0, -4, Math.max(8, 220 * k), 8, 4);
  }
}

/** A bar of n / of, drawn into a panel at (x, y) left edge, w wide. */
function progressBar(p: Panel, x: number, y: number, w: number, n: number, of: number, done: boolean): void {
  const g = p.scene.add.graphics();
  const k = Math.max(0, Math.min(1, n / of)), hh = 18;
  g.fillStyle(0x000000, 0.35).fillRoundedRect(x, y - hh / 2, w, hh, hh / 2);
  if (k > 0) g.fillStyle(done ? 0x7ee05a : 0xf2c23a, 1).fillRoundedRect(x, y - hh / 2, Math.max(hh, w * k), hh, hh / 2);
  g.lineStyle(2, 0xfff4dc, 0.45).strokeRoundedRect(x, y - hh / 2, w, hh, hh / 2);
  p.add(g, new GlyphText(p.scene, x + w + 14, y, `${n}/${of}`, SCR.COUNT, 0));
}

/** The seed window: every crop with its growing time, harvest and seed price, and the saplings. */
export function seedPanel(h: PanelHost): Panel {
  const sim = h.sim;
  const sig = () => `${sim.coins}|${sim.level}|${sim.s.seed}|${sim.s.tree}|${sim.has('fertiliser')}`;
  return new Panel(h.scene, {
    w: PANEL.w, h: PANEL.h, title: t('seedTitle'), sig, onClose: () => h.closed(),
    draw: (p) => {
      const s = p.scene;
      wallet(p, sim);
      if (h.keys()) p.text(p.left + PANEL.w - 250, p.top + 46, t('seedKeys'), SCR.TILE_NOTE, 200);
      // the crops, in the order they unlock (the number is their key)
      const w = SCR.SEED_CARD.w, hh = SCR.SEED_CARD.h, gap = 10, n = CROP_IDS.length, x0 = -((n - 1) * (w + gap)) / 2, y = p.top + 100 + hh / 2;
      CROP_IDS.forEach((c, i) => {
        const d = CROPS[c], x = x0 + i * (w + gap), lock = d.level > sim.level, on = sim.s.seed === c;
        const idx = p.focusable(x, y, w, hh, () => pick());
        p.add(skinImage(s, x, y, 'plate', w, hh, on ? 'on' : 'up', lock ? SCR.TILE_COLOR.off : on ? SCR.SEED_ON : SCR.TILE_COLOR.can));
        if (on) {
          const ring = s.add.graphics();
          ring.lineStyle(4, SUN, 1).strokeRoundedRect(x - w / 2 + 3, y - hh / 2 + 3, w - 6, hh - 6, 16);
          p.add(ring);
        }
        p.add(new GlyphText(s, x - w / 2 + 16, y - hh / 2 + 20, String(i + 1), SCR.COUNT, 0.5).setAlpha(0.75));
        p.add(s.add.image(x, y - hh / 2 + 76, itemThumb(c)).setDisplaySize(100, 100).setAlpha(lock ? 0.5 : 1));
        p.add(fitWidth(labelAt(s, x, y - 2, t('i_' + c), SCR.TILE_NAME), w - 14));
        // growing time and what a harvest brings
        const ly = y + 34, ly2 = y + 66;
        p.add(s.add.image(x - 36, ly, ICON.clock).setDisplaySize(24, 24), new GlyphText(s, x - 20, ly, clock(d.grow), SCR.COUNT, 0));
        p.add(s.add.image(x - 36, ly2, itemThumb(c)).setDisplaySize(28, 28), new GlyphText(s, x - 20, ly2, `×${d.yield}`, SCR.COUNT, 0));
        p.add(s.add.image(x + 24, ly2, ICON.coin).setDisplaySize(22, 22), new GlyphText(s, x + 38, ly2, String(VALUE[c]), SCR.COUNT, 0));
        // the plate: locked, chosen, free or the seeds' price
        const py = y + hh / 2 - 28, pw = w - 20;
        if (lock) {
          p.add(skinImage(s, x, py, 'plate', pw, SCR.PRICE.h, 'up', SCR.PRICE_COLOR.locked), s.add.image(x - 40, py - 2, ICON.lock).setDisplaySize(24, 24));
          p.add(new FmtLine(s, x + 12, py - 2, SCR.PRICE_STYLE).set('lvN', { n: d.level }));
        } else if (on) {
          p.add(skinImage(s, x, py, 'plate', pw, SCR.PRICE.h, 'up', SCR.PRICE_COLOR.done));
          p.add(fitWidth(labelAt(s, x, py - 2, t('seedOn'), SCR.PRICE_STYLE), pw - 12));
        } else if (d.seed === 0) {
          p.add(skinImage(s, x, py, 'plate', pw, SCR.PRICE.h, 'up', SCR.PRICE_COLOR.can));
          p.add(fitWidth(labelAt(s, x, py - 2, t('seedFree'), SCR.PRICE_STYLE), pw - 12));
        } else {
          p.add(skinImage(s, x, py, 'plate', pw, SCR.PRICE.h, 'up', sim.coins >= d.seed ? SCR.PRICE_COLOR.can : SCR.PRICE_COLOR.poor));
          const num = new GlyphText(s, x + 12, py - 2, String(d.seed), SCR.PRICE_STYLE, 0.5);
          p.add(s.add.image(x + 12 - num.textWidth / 2 - 16, py - 2, ICON.coin).setDisplaySize(24, 24), num);
        }
        const pick = () => {
          const at = p.screen(x, y);
          if (lock) { h.refuse('level', at.x, at.y); return; }
          sim.setSeed(c);
          h.sfx('move', { volume: 0.5 });
          h.seedPicked();
          p.close();
        };
        const zone = s.add.zone(x, y, w, hh).setInteractive({ useHandCursor: true });
        zone.on('pointerup', (q: Phaser.Input.Pointer) => { if (q.getDistance() < 30) pick(); });
        zone.on('pointerover', (q: Phaser.Input.Pointer) => { if (!q.wasTouch) p.hover(idx); });
        p.add(zone);
      });
      // the saplings for the tree spots (from their level)
      const sy = p.top + 100 + hh + 34;
      const trees = TREE_IDS.some((k) => TREES[k].level <= sim.level) ? TREE_IDS : [];
      if (!trees.length) {
        p.add(s.add.image(-200, sy + 46, itemThumb('apple')).setDisplaySize(60, 60).setAlpha(0.6));
        p.add(new FmtLine(s, -160, sy + 46, SCR.BODY, 0).set('p_treeLater', { n: Math.min(...TREE_IDS.map((k) => TREES[k].level)) }));
      } else {
        p.text(p.left + 60, sy, t('saplings'), SCR.TILE_NAME, 300, 0);
        const tw = 330, th = 92;
        trees.forEach((k, i) => {
          const d = TREES[k], x = p.left + 60 + tw / 2 + i * (tw + 14), y2 = sy + 56, on = sim.s.tree === k, lock = d.level > sim.level;
          const idx = p.focusable(x, y2, tw, th, () => pickTree());
          p.add(skinImage(s, x, y2, 'plate', tw, th, on ? 'on' : 'up', lock ? SCR.TILE_COLOR.off : on ? SCR.SEED_ON : SCR.TILE_COLOR.can));
          if (on) { const ring = s.add.graphics(); ring.lineStyle(4, SUN, 1).strokeRoundedRect(x - tw / 2 + 3, y2 - th / 2 + 3, tw - 6, th - 6, 16); p.add(ring); }
          p.add(s.add.image(x - tw / 2 + 46, y2, itemThumb(k)).setDisplaySize(64, 64));
          p.add(fitWidth(labelAt(s, x - tw / 2 + 90, y2 - 18, t('i_' + k), SCR.TILE_NAME, 0), 150));
          p.add(s.add.image(x - tw / 2 + 100, y2 + 18, ICON.clock).setDisplaySize(22, 22), new GlyphText(s, x - tw / 2 + 116, y2 + 18, clock(d.period), SCR.COUNT, 0));
          p.add(new GlyphText(s, x - tw / 2 + 186, y2 + 18, `×${d.yield}`, SCR.COUNT, 0));
          const px = x + tw / 2 - 64;
          if (lock) {
            p.add(skinImage(s, px, y2, 'plate', 104, 40, 'up', SCR.PRICE_COLOR.locked), s.add.image(px - 30, y2 - 2, ICON.lock).setDisplaySize(22, 22));
            p.add(new FmtLine(s, px + 12, y2 - 2, SCR.PRICE_STYLE).set('lvN', { n: d.level }));
          } else if (on) { p.add(skinImage(s, px, y2, 'plate', 104, 40, 'up', SCR.PRICE_COLOR.done)); p.add(fitWidth(labelAt(s, px, y2 - 2, t('seedOn'), SCR.PRICE_STYLE), 94)); }
          else {
            p.add(skinImage(s, px, y2, 'plate', 104, 40, 'up', sim.coins >= d.sapling ? SCR.PRICE_COLOR.can : SCR.PRICE_COLOR.poor));
            const num = new GlyphText(s, px + 12, y2 - 2, String(d.sapling), SCR.PRICE_STYLE, 0.5);
            p.add(s.add.image(px + 12 - num.textWidth / 2 - 16, y2 - 2, ICON.coin).setDisplaySize(22, 22), num);
          }
          const pickTree = () => {
            if (lock) { const at = p.screen(x, y2); h.refuse('level', at.x, at.y); return; }
            sim.setTree(k); h.sfx('move', { volume: 0.5 }); p.close();
          };
          const zone = s.add.zone(x, y2, tw, th).setInteractive({ useHandCursor: true });
          zone.on('pointerup', (q: Phaser.Input.Pointer) => { if (q.getDistance() < 30) pickTree(); });
          zone.on('pointerover', (q: Phaser.Input.Pointer) => { if (!q.wasTouch) p.hover(idx); });
          p.add(zone);
        });
      }
      // the footer: what fertiliser does, and how much the barn holds
      const fy = p.top + PANEL.h - 44;
      const note = p.text(28, fy, t('seedFert'), SCR.TILE_NOTE, 860);
      const ix = 28 - note.displayWidth / 2 - 60;
      p.add(s.add.image(ix, fy, itemThumb('fertiliser')).setDisplaySize(44, 44), new GlyphText(s, ix + 18, fy + 14, '×' + sim.has('fertiliser'), SCR.COUNT, 0));
    },
  }, () => h.keys());
}

export const TASK_TABS = ['tabGoals', 'tabOrders'] as const;


/** The task board: the goals (claim their rewards) and the orders waiting at the stall. */
export function taskPanel(h: PanelHost, tab = 0): Panel {
  const sim = h.sim;
  const sig = () => `${sim.s.goals.active.map((g) => g.id + ':' + sim.goalProgress(g)).join()}|${sim.s.orders.map((o) => o.id + (sim.canFill(o) ? '+' : '')).join()}|${sim.coins}`;
  return new Panel(h.scene, {
    w: PANEL.w, h: PANEL.h, title: t('tasksTitle'), tabs: TASK_TABS.map((k) => t(k)), tab, sig, onClose: () => h.closed(),
    draw: (p) => {
      const s = p.scene;
      wallet(p, sim);
      if (p.tab === 1) {
        orderCards(p, h, false);
        p.text(0, p.top + PANEL.h - 40, t('ordersAtStall'), SCR.TILE_NOTE, 900);
        return;
      }
      const done = sim.s.goals.claimed;
      if (done) {
        const bx = p.left + PANEL.w - 260, by = p.top + 46;
        p.add(s.add.image(bx, by, ICON.check).setDisplaySize(32, 32));
        p.add(fitWidth(labelAt(s, bx + 22, by, t('goalsDone', { n: done }), SCR.TILE_NOTE, 0), 150));
      }
      const w = SCR.GOAL_ROW.w, hh = SCR.GOAL_ROW.h;
      sim.s.goals.active.forEach((g: Goal, i) => {
        const y = p.top + 168 + hh / 2 + i * (hh + 12), x = 0;
        const n = sim.goalProgress(g), ok = n >= g.n;
        p.add(skinImage(s, x, y, 'plate', w, hh, 'up', ok ? SCR.SEED_ON : SCR.ROW_COLOR));
        const { kind, id } = goalSubject(g.key);
        // the picture: the item, animal, building ... or a symbol
        const tx = x - w / 2 + 70;
        p.add(s.add.image(tx, y, goalThumb(kind, id)).setDisplaySize(88, 88));
        if (ok) p.add(s.add.image(tx + 34, y + 32, ICON.check).setDisplaySize(36, 36));
        const title = t('g_' + kind) + (id ? ' · ' + t(subjectKey(kind) + id) : '');
        p.add(fitWidth(labelAt(s, tx + 70, y - 24, title, { ...SCR.TILE_NAME, size: 26 }, 0), 520));
        progressBar(p, tx + 70, y + 24, 420, n, g.n, ok);
        // the reward and CLAIM
        const rx = x + w / 2 - 380;
        p.add(s.add.image(rx, y, ICON.coin).setDisplaySize(32, 32), new GlyphText(s, rx + 22, y, String(g.coins), SCR.WALLET, 0));
        p.add(s.add.image(rx + 104, y, ICON.star).setDisplaySize(28, 28), new GlyphText(s, rx + 124, y, String(g.xp), SCR.WALLET, 0));
        const bx = x + w / 2 - 110;
        const b = p.button(bx, y, 170, 64, ok ? SCR.CLAIM_COLOR : 0x6a6a5a, t('claim'), () => {
          const at = p.screen(bx, y);
          if (sim.claimGoal(g.id)) { h.sfx('coin', { volume: 0.6 }); burst(s, at.x, at.y, [0xffcf3f, 0x9dff7a, 0xffffff], 18, 260); h.goalClaimed(at.x, at.y, g.coins); }
          else h.refuse('goal', at.x, at.y);
        }, { size: 24 });
        if (ok) s.tweens.add({ targets: b, scale: 1.06, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      });
      p.text(0, p.top + PANEL.h - 40, t('goalsNote'), SCR.TILE_NOTE, 900);
    },
    tick: (p) => { if (p.tab === 1) orderBars(p, sim); },
  }, () => h.keys());
}

function subjectKey(kind: string): string {
  return kind === 'animal' ? 'a_' : kind === 'build' ? 'b_' : kind === 'upgrade' ? 'u_' : 'i_';
}

function goalThumb(kind: string, id: string | null): string {
  if (id) {
    if (kind === 'animal') return animalThumb(id as AnimalKind);
    if (kind === 'build') return buildingThumb(id as BuildingKind);
    if (kind === 'upgrade') return upgradeThumb(id as UpgradeId);
    return itemThumb(id as ItemId);
  }
  if (kind === 'land') return LAND_THUMB;
  if (kind === 'decor') return decorThumb('flowerBed');
  if (kind === 'order') return ICON.heart;
  if (kind === 'sell') return ICON.coin;
  if (kind === 'shoo') return ICON.paw;
  if (kind === 'plant') return itemThumb('wheat');
  return ICON.star;
}

/** Buying a parcel: what it holds, its price, BUY. */
export function landPanel(h: PanelHost, i: number): Panel {
  const sim = h.sim, q = PARCELS[i];
  return new Panel(h.scene, {
    w: CONFIRM.w, h: CONFIRM.h + 40, card: true, title: t('land_' + q.theme), sig: () => `${sim.coins}|${sim.s.owned.join()}`, onClose: () => h.closed(),
    draw: (p) => {
      const s = p.scene;
      p.add(s.add.image(-200, p.top + 190, LAND_THUMB).setDisplaySize(170, 170));
      p.text(-90, p.top + 140, landNote(i), SCR.SUM_ROW, 400, 0);
      const why = sim.parcelWhy(i);
      if (why === 'far') p.text(-90, p.top + 190, t('needNext'), SCR.SUM_ROW, 400, 0);
      else if (why !== 'owned') {
        p.add(s.add.image(-74, p.top + 196, ICON.coin).setDisplaySize(36, 36), new GlyphText(s, -50, p.top + 196, String(sim.parcelPrice()), SCR.sumValue(SCR.VALUE_COLORS.gold), 0));
      }
      const y = p.top + CONFIRM.h - 40;
      p.button(-150, y, 240, 72, 0x6a6a5a, t('no'), () => p.close(), { size: 26 });
      p.button(130, y, 280, 72, MEADOW, t('buy'), () => {
        const at = p.screen(130, y);
        if (sim.buyParcel(i)) { p.close(); } else h.refuse(sim.parcelWhy(i), at.x, at.y);
      }, { enabled: why === null, size: 28 });
      p.focus = p.focus || 2;
    },
  }, () => h.keys());
}

/** The day's summary on the ledger: keep farming, or end the day (the result screen). */
export function summaryPanel(scene: Phaser.Scene, o: { day: number; earned: number; orders: number; levels: number; value: number; keys: () => boolean; keep: () => void; end: () => void }): Panel {
  return new Panel(scene, {
    w: SUMMARY.w, h: SUMMARY.h, card: true, noClose: true, title: t('dayDone', { n: o.day }), onEscape: o.keep,
    draw: (p) => {
      const V = SCR.VALUE_COLORS;
      const rows: [string, string, string][] = [
        ['s_earned', '+' + o.earned, V.gold], ['s_orders', String(o.orders), V.plain], ['s_level', '+' + o.levels, o.levels ? V.good : V.plain],
      ];
      rows.forEach(([k, v, c], i) => {
        const y = p.top + 140 + i * 54;
        p.text(-300, y, t(k), SCR.SUM_ROW, 380, 0);
        p.add(new GlyphText(p.scene, 300, y, v, SCR.sumValue(c), 1));
      });
      const vy = p.top + 330;
      p.add(p.scene.add.image(-140, vy, ICON.value).setDisplaySize(64, 64));
      p.text(-96, vy - 22, t('s_value'), SCR.SUM_ROW, 400, 0);
      p.add(new GlyphText(p.scene, -96, vy + 16, String(o.value), { ...SCR.sumValue(V.gold), size: 40 }, 0));
      const y = p.top + SUMMARY.h - 70;
      p.button(-180, y, 300, 76, MEADOW, t('keepFarming'), () => { p.close(); o.keep(); }, { size: 24 });
      p.button(170, y, 300, 76, BARN, t('endDay'), () => { p.close(); o.end(); }, { size: 26 });
      p.focus = 1;
    },
  }, o.keys);
}

/** A yes / no question on the ledger (a new farm). */
export function confirmPanel(scene: Phaser.Scene, o: { title: string; body: string; yes: string; no: string; keys: () => boolean; onYes: () => void; onNo?: () => void }): Panel {
  return new Panel(scene, {
    w: CONFIRM.w, h: CONFIRM.h, card: true, noClose: true, title: o.title, onEscape: () => o.onNo?.(),
    draw: (p) => {
      const lines = o.body.split('\n');
      lines.forEach((l, i) => p.text(0, p.top + 140 + i * 40, l, SCR.SUM_ROW, CONFIRM.w - 90));
      const y = p.top + CONFIRM.h - 70;
      p.button(-150, y, 250, 76, MEADOW, o.no, () => { p.close(); o.onNo?.(); }, { size: 26 });
      p.button(150, y, 250, 76, BARN, o.yes, () => { p.close(); o.onYes(); }, { size: 26 });
      p.focus = 0;
    },
  }, o.keys);
}

