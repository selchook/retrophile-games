// Apex Cup's GARAGE on the menu (1.3): a button in the menu's option slot opens the same garage
// window as between races (panels.ts GaragePanel), outside a run: the vehicles and the upgrades
// with the wallet, a DONE button instead of the supplies and GO RACE. It is a scene of its own
// ('Garage') launched over the paused menu, as Kickflip Park's garage is; closing it resumes the
// menu, which restarts when the vehicle changed so its turntable shows the new one.
//
// The slot: the core menu has one `menuOption` slot (the driving games' STEERING switch, touch
// screens only). This option shows on every device: on a desktop the slot holds the GARAGE
// button (right of PLAY, under the Easy | Normal switch); on a touch screen it holds the STEERING
// switch as before and the GARAGE button goes under PLAY. G (and the pad's Y) opens it too.
import { Phaser, t, touchScreen, steeringMenu, isLandscape, SkinButton } from '@core';
import { money } from './strings';
import { GaragePanel, BLUE } from './panels';
import { cash } from './progress';
import { chosenVehicle, iconKey } from './vehicles';

/** The GARAGE button: a wide one in the option slot (desktops), a lower one under PLAY (touch). */
const BTN = { slot: { w: 366, h: 74 }, under: { w: 380, h: 62 } };
/** Its faces, painted under the intro (the theme's `pieces`). */
export const GARAGE_PIECES = [
  { kind: 'button' as const, w: BTN.slot.w, h: BTN.slot.h, color: BLUE },
  { kind: 'button' as const, w: BTN.under.w, h: BTN.under.h, color: BLUE },
];

export class GarageScene extends Phaser.Scene {
  private from = 'Menu';
  private vehicle = '';
  private closed = false;
  /** The open panel (a test hook). */
  panel: GaragePanel | null = null;

  constructor() { super('Garage'); }

  create(data: { from?: string }): void {
    this.from = data?.from ?? 'Menu';
    this.closed = false;
    this.vehicle = chosenVehicle().id;
    // the page blocks the menu under it
    this.add.zone(0, 0, this.scale.width, this.scale.height).setOrigin(0).setInteractive();
    this.panel = new GaragePanel(this, { touch: touchScreen(this), run: null, onClose: () => this.close() });
  }

  /** DONE / Esc: back to the menu (restarted when the vehicle changed, for its turntable). */
  private close(): void {
    if (this.closed) return;
    this.closed = true;
    this.panel = null;
    const menu = this.scene.get(this.from);
    const changed = chosenVehicle().id !== this.vehicle;
    this.scene.stop();
    this.scene.resume(this.from);
    if (changed) menu.scene.restart();
    else menu.events.emit('garage-closed');
  }
}

/** Opens the garage over the menu. */
function openGarage(scene: Phaser.Scene): void {
  if (!scene.scene.isActive() || scene.scene.isActive('Garage')) return;
  scene.scene.pause();
  scene.scene.launch('Garage', { from: scene.scene.key });
}

/** The GARAGE button: the player's vehicle on the left, the label and the wallet on the right. */
function garageButton(scene: Phaser.Scene, x: number, y: number, w: number, h: number): void {
  const btn = new SkinButton(scene, x, y, t('garage'), () => openGarage(scene), { width: w, height: h, size: h >= 70 ? 36 : 32, color: BLUE });
  const pic = scene.add.image(-w / 2 + 70, -2, iconKey(chosenVehicle().model)).setScale(h >= 70 ? 0.38 : 0.34);
  btn.addAt(pic, 1);
  const shift = 52;
  const refresh = () => {
    btn.setSub(money(cash()), { size: h >= 70 ? 20 : 18, color: '#ffe680' });
    btn.fitLabel(w - 2 * shift - 40);
    btn.label.x = shift;
    if (btn.sub) btn.sub.x = shift;
  };
  refresh();
  scene.events.on('garage-closed', refresh);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off('garage-closed', refresh));
}

/**
 * The menu's option: the GARAGE button on every device, and on touch screens the shared STEERING
 * switch in the slot as every driving game has it (one place per choice: the vehicle is chosen in
 * the garage only).
 */
export const garageOption = {
  show: () => true,
  build(scene: Phaser.Scene, x: number, y: number): void {
    const land = isLandscape();
    if (touchScreen(scene)) {
      steeringMenu(scene, x, y);
      // under PLAY, above the how-to card (landscape: PLAY stands left of the switches)
      const { width, height } = scene.scale;
      if (land) garageButton(scene, width / 2 - 180, height * 0.485 + 94, BTN.under.w, BTN.under.h);
      else garageButton(scene, width / 2, y + 140, BTN.under.w, BTN.under.h);
    } else garageButton(scene, x, y - 8, BTN.slot.w, BTN.slot.h);
    const kb = scene.input.keyboard;
    const open = () => openGarage(scene);
    kb?.on('keydown-G', open);
    // the pad's Y on a screen (src/core/gamepad.ts)
    kb?.on('keydown-K', open);
  },
};
