import Phaser from 'phaser';
import { isLandscape } from '@core';

// How the Play scene shows the moon in each shape. The field keeps its world size (720 wide, the
// sky down to the rock) in both. Portrait shows it 1:1 as it always did. Landscape frames the
// part of the world where the module flies (WORLD_VIEW) at the screen's height: the main camera
// zooms out on the field (the moon's crater walls fill the sides, view.ts) and a second camera
// draws everything fixed to the screen (the HUD, the pause button, the touch controls, banners)
// unzoomed on top. Objects with scroll factor 0 belong to the screen camera, everything else to
// the field's.

/** The world rectangle landscape shows at the screen's full height. */
export const WORLD_VIEW = { x: 0, y: 60, w: 720, h: 1000 };

export class FieldFrame {
  readonly land: boolean;
  /** Screen px per world unit (1 in portrait). */
  readonly zoom: number;
  private ui: Phaser.Cameras.Scene2D.Camera | null = null;
  private readonly routed = new WeakSet<Phaser.GameObjects.GameObject>();
  private readonly cx: number;
  private readonly cy: number;

  constructor(private readonly scene: Phaser.Scene) {
    this.land = isLandscape();
    const { width, height } = scene.scale;
    if (!this.land) { this.zoom = 1; this.cx = width / 2; this.cy = height / 2; return; }
    this.zoom = height / WORLD_VIEW.h;
    this.cx = WORLD_VIEW.x + WORLD_VIEW.w / 2;
    this.cy = WORLD_VIEW.y + WORLD_VIEW.h / 2;
    scene.cameras.main.setZoom(this.zoom).centerOn(this.cx, this.cy);
    this.ui = scene.cameras.add(0, 0, width, height).setName('screen');
    scene.events.on(Phaser.Scenes.Events.POST_UPDATE, this.route, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.POST_UPDATE, this.route, this));
  }

  /** Screen point of a world point (the same point in portrait). */
  toScreen(wx: number, wy: number): { x: number; y: number } {
    const { width, height } = this.scene.scale;
    return { x: (wx - this.cx) * this.zoom + width / 2, y: (wy - this.cy) * this.zoom + height / 2 };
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
