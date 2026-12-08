import Phaser from 'phaser';
import { flash, isLandscape } from '@core';

// Adaptive orientation for a portrait field whose size is part of the rules. The field is always
// FW × FH game units. Portrait (phones): the field is the screen, exactly as before, and nothing
// here does anything. Landscape (desktops, tablets): the main camera becomes the field camera, a
// viewport in the middle of the screen that shows the field's VIEW (its full width and every row
// of play, from the hedge to the timer bar; the empty bands above and below, where portrait keeps
// the HUD and the touch hint, are left out) at VIEW-to-screen-height zoom (0.72), and a second,
// unzoomed camera draws everything fixed to the screen (the HUD chips, the pause button, the touch
// stick, the side panels) over it. Objects with scroll factor 0 belong to
// the screen camera, all others to the field camera. The menu's attract mode is framed the same
// way by `menuFrame`.

export const FW = 720;
export const FH = 1280;
/** The part of the field landscape shows: all 720 px of width, y 84–1084 (rows 0–12 and the timer bar). */
export const VIEW = { x: 0, y: 84, w: FW, h: 1000 };

export interface Rect { x: number; y: number; w: number; h: number }

/** Where the field's VIEW sits on a `sw` × `sh` landscape screen, fitted to the height. */
export function fieldFit(sw: number, sh: number): { zoom: number; screen: Rect } {
  const zoom = sh / VIEW.h;
  const w = Math.round(VIEW.w * zoom);
  return { zoom, screen: { x: Math.round((sw - w) / 2), y: 0, w, h: sh } };
}

/** True when this run frames the field (landscape). */
export function framed(scene: Phaser.Scene): boolean {
  return isLandscape() && scene.scale.width > scene.scale.height;
}

/**
 * The core's screen flash, kept to the field in landscape (the core's would cover only a corner of
 * the screen camera there). Portrait: the core's own flash, unchanged.
 */
export function fieldFlash(scene: Phaser.Scene, color = 0xffffff, duration = 120, alpha = 0.45): void {
  if (!framed(scene)) { flash(scene, color, duration, alpha); return; }
  const overlay = scene.add.rectangle(0, 0, FW, FH, color, alpha).setOrigin(0).setDepth(9000);
  scene.tweens.add({ targets: overlay, alpha: 0, duration: Math.max(duration, 80), onComplete: () => overlay.destroy() });
}

/**
 * Paints the side panels once into a full-screen canvas texture with the field's rectangle left
 * clear, and shows it (screen-fixed, `depth`). Landscape only.
 */
export function sidePanels(
  scene: Phaser.Scene, key: string, screen: Rect, depth: number,
  paint: (c: CanvasRenderingContext2D, w: number, h: number, f: Rect) => void,
): Phaser.GameObjects.Image {
  const { width, height } = scene.scale;
  if (!scene.textures.exists(key)) {
    const tex = scene.textures.createCanvas(key, width, height)!;
    const c = tex.getContext();
    paint(c, width, height, screen);
    c.clearRect(screen.x, screen.y, screen.w, screen.h);
    tex.refresh();
  }
  return scene.add.image(0, 0, key).setOrigin(0).setScrollFactor(0).setDepth(depth);
}

export class FieldFrame {
  readonly land: boolean;
  readonly zoom: number;
  /** The field's rectangle on the screen (portrait: the whole screen). */
  readonly screen: Rect;
  readonly ui: Phaser.Cameras.Scene2D.Camera | null = null;
  private routed = new WeakSet<object>();

  constructor(private scene: Phaser.Scene) {
    this.land = framed(scene);
    if (!this.land) { this.zoom = 1; this.screen = { x: 0, y: 0, w: FW, h: FH }; return; }
    const { width, height } = scene.scale;
    const fit = fieldFit(width, height);
    this.zoom = fit.zoom;
    this.screen = fit.screen;
    const s = fit.screen;
    scene.cameras.main.setViewport(s.x, s.y, s.w, s.h).setZoom(this.zoom).centerOn(VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2);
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

  /** A field x on the screen (px), for stereo panning and screen-size banners. */
  screenX(x: number): number {
    return this.land ? this.screen.x + (x - VIEW.x) * this.zoom : x;
  }

  /** A field y on the screen (px). */
  screenY(y: number): number {
    return this.land ? this.screen.y + (y - VIEW.y) * this.zoom : y;
  }

  /** Landscape: the right panel's left edge and width (px). */
  get rightPanel(): { x: number; w: number } {
    const x = this.screen.x + this.screen.w;
    return { x, w: this.scene.scale.width - x };
  }

  /** Screen-fixed objects (scroll factor 0) go to the screen camera, the rest to the field. */
  private route(): void {
    if (!this.ui) return;
    const main = this.scene.cameras.main;
    for (const o of this.scene.children.list) {
      if (this.routed.has(o)) continue;
      this.routed.add(o);
      const sf = (o as unknown as { scrollFactorX?: number }).scrollFactorX ?? 1;
      if (sf === 0) main.ignore(o);
      else this.ui.ignore(o);
    }
  }
}

/**
 * The menu's attract mode in landscape: a field camera in the middle of the screen, drawn before
 * the menu's own camera, shows every object below depth `below` (the backdrop's); the menu's
 * camera draws the rest (vignette, frame, logo, buttons) over it. Portrait: does nothing.
 */
export function menuFrame(scene: Phaser.Scene, below = -50): { land: boolean; screen: Rect; zoom: number } {
  if (!framed(scene)) return { land: false, screen: { x: 0, y: 0, w: FW, h: FH }, zoom: 1 };
  const { width, height } = scene.scale;
  const { zoom, screen } = fieldFit(width, height);
  const main = scene.cameras.main;
  const field = scene.cameras.add(screen.x, screen.y, screen.w, screen.h).setZoom(zoom).centerOn(VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2).setName('field');
  field.setBackgroundColor(main.backgroundColor.rgba);
  field.inputEnabled = false;
  main.setBackgroundColor('rgba(0,0,0,0)');
  // the field camera renders first, under the menu
  const list = scene.cameras.cameras;
  list.splice(list.indexOf(field), 1);
  list.unshift(field);
  const routed = new WeakSet<object>();
  const route = (): void => {
    for (const o of scene.children.list) {
      if (routed.has(o)) continue;
      routed.add(o);
      const d = (o as unknown as { depth?: number }).depth ?? 0;
      if (d < below && !o.getData?.('screen')) main.ignore(o);
      else field.ignore(o);
    }
  };
  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, route);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.PRE_RENDER, route));
  return { land: true, screen, zoom };
}
