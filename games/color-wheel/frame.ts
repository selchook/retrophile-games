import Phaser from 'phaser';
import { isLandscape } from '@core';

// The field is always the 720 x 1280 portrait world the game was tuned on (the ring, the dot speeds,
// the distance the dots fly in from and the reaction time are measured in it). On a phone (portrait)
// it fills the screen as before. In landscape (desktops, tablets) it is framed: the main camera
// draws the field, scaled to the screen height (0.5625) and centred, and a second camera draws
// everything fixed to the screen (the HUD, the side panels, the pause button, the scanlines) on
// top, unscaled.

export const FW = 720;
export const FH = 1280;

export interface FieldFrame {
  land: boolean;
  /** Field-to-screen scale (1 in portrait). */
  zoom: number;
  /** The field's rectangle on screen. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** The camera that draws the field (the main camera in play, its own camera in the menu). */
  field: Phaser.Cameras.Scene2D.Camera;
  /** The screen camera (landscape only). */
  ui: Phaser.Cameras.Scene2D.Camera | null;
}

type Obj = Phaser.GameObjects.GameObject & { scrollFactorX?: number; depth?: number };

/** Sends each new display-list object to one camera: `isField(o)` to the field's, the rest to the other. */
function router(scene: Phaser.Scene, field: Phaser.Cameras.Scene2D.Camera, screen: Phaser.Cameras.Scene2D.Camera, isField: (o: Obj) => boolean): void {
  const seen = new WeakSet<object>();
  const route = (): void => {
    for (const o of scene.children.list as Obj[]) {
      if (seen.has(o)) continue;
      seen.add(o);
      if (isField(o)) screen.ignore(o);
      else field.ignore(o);
    }
  };
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, route);
  scene.events.once(Phaser.Scenes.Events.CREATE, route);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, route));
}

function rect(scene: Phaser.Scene): { zoom: number; x: number; w: number; h: number } {
  const { width: W, height: H } = scene.scale;
  const zoom = H / FH;
  const w = Math.round(FW * zoom);
  return { zoom, x: Math.round((W - w) / 2), w, h: H };
}

/**
 * Play scene: the main camera becomes the field camera (landscape). Objects fixed to the screen
 * (scroll factor 0: the core's HUD, pause button and scanlines) or tagged `ui` go to the screen
 * camera; everything else (and anything tagged `field`) is the field.
 */
export function framePlay(scene: Phaser.Scene): FieldFrame {
  const main = scene.cameras.main;
  const { width: W, height: H } = scene.scale;
  if (!isLandscape()) return { land: false, zoom: 1, x: 0, y: 0, w: W, h: H, field: main, ui: null };
  const r = rect(scene);
  main.setViewport(r.x, 0, r.w, r.h).setZoom(r.zoom).setOrigin(0, 0);
  const ui = scene.cameras.add(0, 0, W, H).setName('ui');
  router(scene, main, ui, (o) => !o.getData?.('ui') && (!!o.getData?.('field') || (o.scrollFactorX ?? 1) !== 0));
  return { land: true, zoom: r.zoom, x: r.x, y: 0, w: r.w, h: r.h, field: main, ui };
}

/**
 * Menu backdrop (landscape): a camera of its own for the attract run, drawn under the menu's
 * camera, which turns transparent. The demo's objects sit at depth `lo`..`hi`; everything else
 * (the menu, and pieces tagged `ui`) stays on the menu's camera.
 */
export function frameDemo(scene: Phaser.Scene, lo: number, hi: number, bg: string): FieldFrame {
  const main = scene.cameras.main;
  const { width: W, height: H } = scene.scale;
  if (!isLandscape()) return { land: false, zoom: 1, x: 0, y: 0, w: W, h: H, field: main, ui: null };
  const r = rect(scene);
  const cam = scene.cameras.add(r.x, 0, r.w, r.h).setZoom(r.zoom).setOrigin(0, 0).setScroll(0, 0).setName('field');
  cam.setBackgroundColor(bg);
  // drawn first, under the menu
  const list = scene.cameras.cameras;
  list.splice(list.indexOf(cam), 1);
  list.unshift(cam);
  main.setBackgroundColor('rgba(0,0,0,0)');
  router(scene, cam, main, (o) => !o.getData?.('ui') && (o.depth ?? 0) >= lo && (o.depth ?? 0) <= hi);
  return { land: true, zoom: r.zoom, x: r.x, y: 0, w: r.w, h: r.h, field: cam, ui: main };
}

/** A pointer's position in field units (the framed field in landscape, the screen in portrait). */
export function toField(f: FieldFrame, p: { x: number; y: number }): { x: number; y: number } {
  return { x: (p.x - f.x) / f.zoom + f.field.scrollX, y: (p.y - f.y) / f.zoom + f.field.scrollY };
}
