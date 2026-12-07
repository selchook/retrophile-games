// The menu's own parts: the PLAYERS switch (2 | 4, the one place the player count is chosen) and
// the live backdrop, a small garden board turning slowly with a few walls and two pawns on it.
import Phaser from 'phaser';
import { t, txt, storage, playSfx, net, isLandscape } from '@core';
import { World3D, THREE, playerCharacter3d } from '@core/three';
import { BoardView } from './board3d';
import { wallMove, sqOf } from './rules';

const KEY = 'players:wall-race';

/** The player count chosen on the menu: 2 (against one computer) or 4 (against three). */
export function chosenPlayers(): 2 | 4 {
  return storage.get<number>(KEY, 2) === 4 ? 4 : 2;
}

/** The PLAYERS switch, drawn like the core's Easy | Normal switch, centred on (x, y). */
export function playersSwitch(scene: Phaser.Scene, x: number, y0: number): void {
  const portrait = scene.scale.height > scene.scale.width;
  const y = y0 + (portrait ? 26 : 0);
  const SEG = 160, H = 80, W = SEG * 2;
  txt(scene, x, y - H / 2 - 20, t('playersTitle'), { title: true, size: 18, color: '#ffe27a' });
  scene.add.graphics()
    .fillStyle(0x000000, 0.28).fillRoundedRect(x - W / 2, y - H / 2 + 6, W, H, H / 2)
    .fillStyle(0x10261a, 0.78).fillRoundedRect(x - W / 2, y - H / 2, W, H, H / 2)
    .lineStyle(2, 0xffffff, 0.35).strokeRoundedRect(x - W / 2, y - H / 2, W, H, H / 2);
  const knob = scene.add.graphics({ x, y });
  const w = SEG - 12, h = H - 12;
  knob.fillStyle(0x8fdc6a, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  knob.fillStyle(0xffffff, 0.3).fillRoundedRect(-w / 2 + 6, -h / 2 + 4, w - 12, h * 0.4, { tl: h / 2 - 6, tr: h / 2 - 6, bl: 6, br: 6 });
  const segX = (n: 2 | 4) => (n === 2 ? x - SEG / 2 : x + SEG / 2);
  const labels = {
    2: txt(scene, segX(2), y - 9, t('players2'), { title: true, size: 19, strokeThickness: 0, shadow: false }),
    4: txt(scene, segX(4), y - 9, t('players4'), { title: true, size: 19, strokeThickness: 0, shadow: false }),
  };
  const subs = {
    2: txt(scene, segX(2), y + 16, t('bots1'), { size: 15, strokeThickness: 0, shadow: false }),
    4: txt(scene, segX(4), y + 16, t('bots3'), { size: 15, strokeThickness: 0, shadow: false }),
  };
  for (const n of [2, 4] as const) {
    if (labels[n].width > SEG - 18) labels[n].setScale((SEG - 18) / labels[n].width);
    if (subs[n].width > SEG - 18) subs[n].setScale((SEG - 18) / subs[n].width);
  }
  let cur = chosenPlayers();
  const show = (animate: boolean) => {
    scene.tweens.killTweensOf(knob);
    if (animate) scene.tweens.add({ targets: knob, x: segX(cur), duration: 180, ease: 'Back.easeOut' });
    else knob.x = segX(cur);
    for (const n of [2, 4] as const) {
      labels[n].setColor(n === cur ? '#12301c' : '#cfe8d4');
      subs[n].setColor(n === cur ? '#1f4a2c' : '#9fbfa8');
    }
    if (animate) scene.tweens.add({ targets: labels[cur], scale: { from: labels[cur].scale * 1.2, to: labels[cur].scale }, duration: 220, ease: 'Back.easeOut' });
  };
  const choose = (n: 2 | 4) => {
    if (n === cur || !scene.scene.isActive()) return;
    cur = n;
    storage.set(KEY, n);
    playSfx(scene, 'ui-click');
    show(true);
  };
  for (const n of [2, 4] as const) {
    scene.add.zone(segX(n), y, SEG, H + 10).setInteractive({ useHandCursor: true }).on('pointerup', () => choose(n));
  }
  // keys 2 and 4 (the core's Left / Right belong to the Easy | Normal switch)
  scene.input.keyboard?.on('keydown-TWO', () => choose(2));
  scene.input.keyboard?.on('keydown-FOUR', () => choose(4));
  scene.input.keyboard?.on('keydown-NUMPAD_TWO', () => choose(2));
  scene.input.keyboard?.on('keydown-NUMPAD_FOUR', () => choose(4));
  show(false);
}

/** Shown on the solo menu only (the online menu has its own layout and no switches). */
export const playersOption = { show: () => !net.active, build: playersSwitch };

/** The menu backdrop: the garden board, slowly turning, under a soft green veil. */
export function menuGarden(scene: Phaser.Scene): void {
  const land = isLandscape();
  const world = new World3D(scene, { fov: 36, near: 0.5, far: 120, quality: 0.7, shadows: false, background: 0x9fd4e6, fog: { color: 0x9fd4e6, near: 26, far: 60 } });
  world.addLights({ sky: 0xf4fbff, ground: 0x6c8f4a, ambient: 1.9, intensity: 1.5, sun: 0xfff0d8, dir: [-0.5, 1, 0.45], extent: 8 });
  const board = new BoardView(world, { seats: [0, 2], characters: [playerCharacter3d(), 'mini:character-female-b'], walls: 10, light: true });
  // a game in progress: a few walls and the pawns on their way
  const walls = [wallMove(3, 2, 0), wallMove(5, 4, 1), wallMove(2, 5, 0), wallMove(6, 1, 1)];
  board.syncTo([sqOf(4, 5), sqOf(3, 2)], walls, [0, 1, 0, 1], [8, 8]);
  board.pawns[0].face(Math.PI, true);
  board.pawns[1].face(0, true);
  // a veil keeps the menu text readable over the board
  const { width, height } = scene.scale;
  scene.add.rectangle(0, 0, width, height, 0x0c2214, 0.42).setOrigin(0).setDepth(-50);
  const t0 = performance.now();
  world.onFrame = (dt) => {
    const time = (performance.now() - t0) / 1000;
    board.update(dt);
    const a = time * 0.08 + 0.6;
    const r = land ? 15 : 19;
    world.camera.position.set(Math.sin(a) * r, land ? 9.5 : 13, Math.cos(a) * r);
    world.camera.lookAt(0, land ? -1 : 0, 0);
  };
  void THREE;
}
