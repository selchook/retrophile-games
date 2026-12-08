import Phaser from 'phaser';
import { isLandscape } from '@core';

// The tower's field is the 720 px wide column the game was tuned on: the slide limits (360 ± 330),
// the block widths, the speeds in px/s and the mercy rebuild are all measured in it. On a phone
// (portrait) it fills the 720 x 1280 screen as before. In landscape (desktops, tablets) the main
// camera draws the same 720 px wide column at full size, centred on the 1280 x 720 screen, and only
// the view is shorter (720 px instead of 1280): the camera still holds the tower's top at 58% of the
// view, so the sliding block, its speed and its path are the same; fewer finished floors show
// below. A second camera draws everything fixed to the screen (the HUD, the side panels, the pause
// button) on top.

export const FW = 720;

export interface FieldFrame {
  land: boolean;
  /** The field's rectangle on screen (x, width, height); its view is FW x h world px. */
  x: number;
  w: number;
  h: number;
  /** The camera that draws the field (the main camera). */
  field: Phaser.Cameras.Scene2D.Camera;
  /** The screen camera (landscape only). */
  ui: Phaser.Cameras.Scene2D.Camera | null;
}

type Obj = Phaser.GameObjects.GameObject & { scrollFactorX?: number };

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

/**
 * Play scene: in landscape the main camera becomes the field camera, a 720 px wide window in the
 * middle of the screen at full scale. Objects fixed to the screen (scroll factor 0: the core's HUD,
 * pause button and key help) or tagged `ui` go to the screen camera; everything else (and anything
 * tagged `field`) is the field.
 */
export function framePlay(scene: Phaser.Scene): FieldFrame {
  const main = scene.cameras.main;
  const { width: W, height: H } = scene.scale;
  if (!isLandscape()) return { land: false, x: 0, w: W, h: H, field: main, ui: null };
  const x = Math.round((W - FW) / 2);
  main.setViewport(x, 0, FW, H).setScroll(0, 0);
  const ui = scene.cameras.add(0, 0, W, H).setName('ui');
  router(scene, main, ui, (o) => !o.getData?.('ui') && (!!o.getData?.('field') || (o.scrollFactorX ?? 1) !== 0));
  return { land: true, x, w: FW, h: H, field: main, ui };
}
