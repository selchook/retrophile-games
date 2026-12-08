import Phaser from 'phaser';
import { isLandscape } from '@core';

// Adaptive orientation for a portrait field (game units never change). Portrait: the field is the
// screen, as before. Landscape: the main camera zooms out and centres a region of the 720 × 1280
// field in the 1280 × 720 screen, and a second, unzoomed camera draws everything fixed to the screen
// (HUD chips, the pause button, the key help, flashes) on top. Objects with scroll factor 0 belong
// to the screen camera, all others to the field camera; `world(obj)` keeps a fixed object on the
// field. The space beside the field is painted by the game (`backdrop`).

export interface Rect { x: number; y: number; w: number; h: number }

/** Where `region` (field units) lands on a `sw` × `sh` landscape screen, fitted to its height. */
export function fitRegion(region: Rect, sw: number, sh: number): { zoom: number; screen: Rect } {
  const zoom = Math.min(sh / region.h, sw / region.w);
  const w = region.w * zoom, h = region.h * zoom;
  return { zoom, screen: { x: (sw - w) / 2, y: (sh - h) / 2, w, h } };
}

export class FieldFrame {
  readonly land: boolean;
  readonly zoom: number;
  /** The framed region on the screen (portrait: the region itself). */
  readonly screen: Rect;
  readonly ui: Phaser.Cameras.Scene2D.Camera | null = null;
  private routed = new WeakSet<object>();

  constructor(private scene: Phaser.Scene, readonly region: Rect) {
    const { width, height } = scene.scale;
    this.land = isLandscape() && width > height;
    if (!this.land) { this.zoom = 1; this.screen = { ...region }; return; }
    const fit = fitRegion(region, width, height);
    this.zoom = fit.zoom;
    this.screen = fit.screen;
    scene.cameras.main.setZoom(this.zoom).centerOn(region.x + region.w / 2, region.y + region.h / 2);
    this.ui = scene.cameras.add(0, 0, width, height).setName('screen');
    scene.events.on(Phaser.Scenes.Events.PRE_RENDER, this.route, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.PRE_RENDER, this.route, this));
  }

  /** A pointer's position in field units. */
  toField(p: { x: number; y: number }): { x: number; y: number } {
    if (!this.land) return { x: p.x, y: p.y };
    const v = this.scene.cameras.main.getWorldPoint(p.x, p.y);
    return { x: v.x, y: v.y };
  }

  /** A screen point (px) for a field point (landscape: through the zoom). */
  toScreen(x: number, y: number): { x: number; y: number } {
    if (!this.land) return { x, y };
    return {
      x: this.screen.x + (x - this.region.x) * this.zoom,
      y: this.screen.y + (y - this.region.y) * this.zoom,
    };
  }

  /** Keeps a screen-fixed object on the field camera. */
  world<T extends Phaser.GameObjects.GameObject>(o: T): T {
    o.setData('field', true);
    return o;
  }

  /**
   * Landscape: a full-screen picture behind the field (the side panels), painted once into a
   * canvas texture by `paint` and shown by the field camera at the screen's own resolution.
   */
  backdrop(key: string, paint: (c: CanvasRenderingContext2D, w: number, h: number, field: Rect) => void, depth = -1000): Phaser.GameObjects.Image | null {
    if (!this.land) return null;
    const { width, height } = this.scene.scale;
    if (!this.scene.textures.exists(key)) {
      const tex = this.scene.textures.createCanvas(key, width, height);
      if (!tex) return null;
      paint(tex.getContext(), width, height, this.screen);
      tex.refresh();
    }
    const cx = this.region.x + this.region.w / 2, cy = this.region.y + this.region.h / 2;
    return this.scene.add.image(cx, cy, key).setScale(1 / this.zoom).setDepth(depth);
  }

  /** Screen-fixed objects (scroll factor 0) go to the screen camera, the rest to the field. */
  private route(): void {
    if (!this.ui) return;
    const main = this.scene.cameras.main;
    for (const o of this.scene.children.list) {
      if (this.routed.has(o)) continue;
      this.routed.add(o);
      const sf = (o as unknown as { scrollFactorX?: number }).scrollFactorX ?? 1;
      if (sf === 0 && !o.getData?.('field')) main.ignore(o);
      else this.ui.ignore(o);
    }
  }
}

/**
 * The menu's live backdrop in landscape: a container holding the field at the same framing as the
 * Play scene (portrait: unscaled at the origin). Returns the container and the fit.
 */
export function menuField(scene: Phaser.Scene, region: Rect, depth: number): { root: Phaser.GameObjects.Container; zoom: number; screen: Rect; land: boolean } {
  const { width, height } = scene.scale;
  const land = isLandscape() && width > height;
  const root = scene.add.container(0, 0).setDepth(depth);
  if (!land) return { root, zoom: 1, screen: { ...region }, land };
  const { zoom, screen } = fitRegion(region, width, height);
  root.setScale(zoom).setPosition(screen.x - region.x * zoom, screen.y - region.y * zoom);
  return { root, zoom, screen, land };
}

/** Puts every object the menu backdrop created after `mark` into `root`, in depth order. */
export function adoptInto(scene: Phaser.Scene, root: Phaser.GameObjects.Container, mark: number): void {
  const fresh = scene.children.list.slice(mark).filter((o) => o !== root);
  fresh.sort((a, b) => ((a as unknown as { depth: number }).depth ?? 0) - ((b as unknown as { depth: number }).depth ?? 0));
  for (const o of fresh) root.add(o);
}

/**
 * The menu's live backdrop in landscape when it keeps creating objects (bricks, balls, sparks): a
 * second camera, zoomed and centred like the Play scene's field and drawn before the menu's own
 * camera, shows every object below depth `below`; the menu's camera shows the rest and lets the
 * field show through (its background colour moves to the field camera). Portrait: nothing changes.
 */
export function menuFieldCamera(scene: Phaser.Scene, region: Rect, below: number): { land: boolean; zoom: number; screen: Rect } {
  const { width, height } = scene.scale;
  const land = isLandscape() && width > height;
  if (!land) return { land, zoom: 1, screen: { ...region } };
  const { zoom, screen } = fitRegion(region, width, height);
  const main = scene.cameras.main;
  const cam = scene.cameras.add(0, 0, width, height).setName('field');
  cam.setZoom(zoom).centerOn(region.x + region.w / 2, region.y + region.h / 2);
  const bg = main.backgroundColor;
  cam.setBackgroundColor({ r: bg.red, g: bg.green, b: bg.blue, a: bg.alpha });
  main.setBackgroundColor('rgba(0,0,0,0)');
  const list = scene.cameras.cameras;
  list.splice(list.indexOf(cam), 1);
  list.unshift(cam);
  const routed = new WeakSet<object>();
  const route = (): void => {
    for (const o of scene.children.list) {
      if (routed.has(o)) continue;
      routed.add(o);
      const d = (o as unknown as { depth?: number }).depth ?? 0;
      if (d < below) main.ignore(o); else cam.ignore(o);
    }
  };
  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, route);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.PRE_RENDER, route));
  return { land, zoom, screen };
}
