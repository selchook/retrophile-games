import Phaser from 'phaser';
import { isLandscape } from '@core';

// How the court shows in each shape. The view keeps its size in game units (the camera's 720 × 1280
// picture, the same projection and focal length) in both. Portrait shows it 1:1 as it always did.
// Landscape frames that picture from just under the roof to the rack (VIEW) at the screen's height,
// centred, and the arena is drawn wider than the picture (view.ts WIDE_X0 / WIDE_X1), so the stands
// and the court run on to the screen's edges with the same camera; everything fixed to the screen
// is drawn unzoomed by another camera.
//   Play scene: the main camera zooms; a second camera draws the objects with scroll factor 0 (the
//   HUD, the pause button, banners, key caps) on top.
//   Menu: the core's menu keeps the main camera; a field camera under it draws the attract mode
//   (everything below the menu's vignette, depth < -50).

/** The picture rectangle landscape shows at the screen's full height: under the roof to the rack. */
export const VIEW = { x: 0, y: 110, w: 720, h: 1170 };

/** Screen px per world unit in landscape. */
export const LAND_ZOOM = 720 / VIEW.h;

export class FieldFrame {
  readonly land: boolean;
  /** Screen px per world unit (1 in portrait). */
  readonly zoom: number;
  private ui: Phaser.Cameras.Scene2D.Camera | null = null;
  private readonly routed = new WeakSet<Phaser.GameObjects.GameObject>();

  constructor(private readonly scene: Phaser.Scene) {
    this.land = isLandscape();
    if (!this.land) { this.zoom = 1; return; }
    const { width, height } = scene.scale;
    this.zoom = LAND_ZOOM;
    scene.cameras.main.setZoom(this.zoom).centerOn(VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2);
    this.ui = scene.cameras.add(0, 0, width, height).setName('screen');
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.route, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.route, this));
  }

  /** Screen point of a world point (the same point in portrait). */
  toScreen(wx: number, wy: number): { x: number; y: number } {
    if (!this.land) return { x: wx, y: wy };
    const { width, height } = this.scene.scale;
    return { x: (wx - VIEW.x - VIEW.w / 2) * this.zoom + width / 2, y: (wy - VIEW.y - VIEW.h / 2) * this.zoom + height / 2 };
  }

  /** Every new object to its camera: screen-fixed ones to the screen camera, the rest to the field's. */
  route(): void {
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
 * The menu's attract mode in landscape: a field camera framed like the Play scene's, rendered under
 * the core's main camera (which turns transparent and keeps the menu). Objects below the vignette
 * (depth < -50) go to the field camera, the rest stay with the menu. Nothing in portrait.
 */
export function frameMenuField(scene: Phaser.Scene, background: string): void {
  if (!isLandscape()) return;
  const { width, height } = scene.scale;
  const main = scene.cameras.main;
  const field = scene.cameras.add(0, 0, width, height).setName('field').setZoom(LAND_ZOOM)
    .centerOn(VIEW.x + VIEW.w / 2, VIEW.y + VIEW.h / 2).setBackgroundColor(background);
  // render the field first, the menu on top
  const list = scene.cameras.cameras;
  list.splice(list.indexOf(field), 1);
  list.unshift(field);
  main.setBackgroundColor('rgba(0,0,0,0)');
  const routed = new WeakSet<Phaser.GameObjects.GameObject>();
  const route = (): void => {
    for (const o of scene.children.list) {
      if (routed.has(o)) continue;
      routed.add(o);
      const depth = (o as unknown as { depth?: number }).depth ?? 0;
      if (depth < -50) main.ignore(o);
      else field.ignore(o);
    }
  };
  route();
  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, route);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, route));
}
