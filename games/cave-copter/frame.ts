import Phaser from 'phaser';
import { isLandscape } from '@core';

// The field is always the 720 x 1280 portrait world the game was tuned on (scroll speed, spacing,
// gap sizes and look-ahead are measured in it). On a phone (portrait) it fills the screen
// as before. In landscape (desktops, tablets) it is framed: the main camera draws the field, scaled
// to the screen height (0.5625) and centred, and a second camera draws everything fixed to the
// screen (the HUD, the side panels, the pause button, the scanlines) on top, unscaled.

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
 * (scroll factor 0, the core's HUD, pause button and scanlines) or tagged `ui` go to the screen
 * camera; everything else (and anything tagged `field`) is the field.
 */
export function framePlay(scene: Phaser.Scene): FieldFrame {
  const main = scene.cameras.main;
  const { width: W, height: H } = scene.scale;
  if (!isLandscape()) return { land: false, zoom: 1, x: 0, y: 0, w: W, h: H, field: main, ui: null };
  const r = rect(scene);
  main.setViewport(r.x, 0, r.w, r.h).setZoom(r.zoom).setOrigin(0, 0).setScroll(0, 0);
  const ui = scene.cameras.add(0, 0, W, H).setName('ui');
  router(scene, main, ui, (o) => !o.getData?.('ui') && (!!o.getData?.('field') || (o.scrollFactorX ?? 1) !== 0));
  return { land: true, zoom: r.zoom, x: r.x, y: 0, w: r.w, h: r.h, field: main, ui };
}

/**
 * Menu backdrop (landscape): a camera of its own for the attract flight, drawn under the menu's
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

export interface PanelLook {
  /** Texture tiled over each side panel (tinted), scaled to the screen height. */
  key: string;
  tint: number;
  alpha?: number;
  /** A colour under the tiles (when the texture has holes). */
  under?: number;
  /** The tile texture's height (it is scaled to fill the screen height). */
  tileH: number;
  /** The frame round the field: outer and inner colours, and the shade colour towards it. */
  ink: number;
  trim: number;
  shade: number;
}

/**
 * The landscape side panels' backdrop, on the screen camera: the game's own backdrop texture,
 * dimmed so it reads as outside the field, and a frame round the field. Returns the two strips
 * (scroll them with `tilePositionX`).
 */
export function sidePanels(scene: Phaser.Scene, f: FieldFrame, depth: number, look: PanelLook): Phaser.GameObjects.TileSprite[] {
  const { width: W, height: H } = scene.scale;
  const strips: Phaser.GameObjects.TileSprite[] = [];
  for (const [x, w] of [[0, f.x], [f.x + f.w, W - f.x - f.w]]) {
    if (look.under !== undefined) scene.add.rectangle(x, 0, w, H, look.under).setOrigin(0).setScrollFactor(0).setDepth(depth).setData('ui', true);
    const s = scene.add.tileSprite(x, 0, w, H, look.key).setOrigin(0).setScrollFactor(0).setDepth(depth).setTint(look.tint).setAlpha(look.alpha ?? 1).setData('ui', true);
    s.tileScaleX = s.tileScaleY = H / look.tileH;
    s.tilePositionX = x / s.tileScaleX;
    strips.push(s);
  }
  const g = scene.add.graphics().setScrollFactor(0).setDepth(depth + 1).setData('ui', true);
  // a soft shade towards the field, then the frame: ink, trim, ink
  for (let i = 0; i < 6; i++) {
    g.fillStyle(look.shade, 0.07 * (6 - i));
    g.fillRect(f.x - 14 - i * 10, 0, 10, H);
    g.fillRect(f.x + f.w + 4 + i * 10, 0, 10, H);
  }
  g.fillStyle(look.ink, 1).fillRect(f.x - 10, 0, 10, H).fillRect(f.x + f.w, 0, 10, H);
  g.fillStyle(look.trim, 1).fillRect(f.x - 7, 0, 4, H).fillRect(f.x + f.w + 3, 0, 4, H);
  return strips;
}
