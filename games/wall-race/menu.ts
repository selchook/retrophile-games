// The menu's own parts: the PLAYERS switch (2 | 4, the one place the player count is chosen) in
// the menu theme (theme.ts), and the live backdrop: a small garden board turning slowly with a few
// walls and two pawns on it.
import Phaser from 'phaser';
import { t, txt, storage, playSfx, net, isLandscape, menuTheme, skinImage, skinTexture, themeText, SKIN_PAD } from '@core';
import { World3D, THREE, playerCharacter3d } from '@core/three';
import { BoardView } from './board3d';
import { wallMove, sqOf } from './rules';

const KEY = 'players:wall-race';

/** The player count chosen on the menu: 2 (against one computer) or 4 (against three). */
export function chosenPlayers(): 2 | 4 {
  return storage.get<number>(KEY, 2) === 4 ? 4 : 2;
}

const SEG = 160, H = 80;
/** The themed switch is a little lower than the plain one, so in landscape it clears the how-to card. */
const TH = 74;

/**
 * The PLAYERS switch, centred on (x, y): in the menu theme (theme.ts) it is built from the same
 * skin pieces as the core's Easy | Normal switch (a sunk wooden groove, the chosen count raised
 * with a gold rim, the other sunk and dark), the labels in the theme's display face; without a
 * theme, the plain glass pill. Keys 2 and 4 (the core's Left / Right belong to Easy | Normal).
 */
export function playersSwitch(scene: Phaser.Scene, x: number, y0: number): void {
  const portrait = scene.scale.height > scene.scale.width;
  const themed = !!menuTheme();
  // landscape: the themed how-to card rises for the key caps, so the switch moves up to clear it
  const y = y0 + (portrait ? (themed ? 10 : 26) : themed ? -20 : 0);
  const segX = (n: 2 | 4) => (n === 2 ? x - SEG / 2 : x + SEG / 2);
  const view = themed ? themedSwitch(scene, x, y, segX) : plainSwitch(scene, x, y, segX);
  let cur = chosenPlayers();
  view.show(cur, false);
  const choose = (n: 2 | 4) => {
    if (n === cur || !scene.scene.isActive()) return;
    cur = n;
    storage.set(KEY, n);
    playSfx(scene, 'ui-click');
    view.show(cur, true);
  };
  for (const n of [2, 4] as const) {
    scene.add.zone(segX(n), y, SEG, H + 10).setInteractive({ useHandCursor: true }).on('pointerup', () => choose(n)).setDepth(4);
  }
  scene.input.keyboard?.on('keydown-TWO', () => choose(2));
  scene.input.keyboard?.on('keydown-FOUR', () => choose(4));
  scene.input.keyboard?.on('keydown-NUMPAD_TWO', () => choose(2));
  scene.input.keyboard?.on('keydown-NUMPAD_FOUR', () => choose(4));
}

interface SwitchView { show: (cur: 2 | 4, animate: boolean) => void }

/** Fits a text into a segment by scaling it down. */
function fit(o: Phaser.GameObjects.Text, max: number): Phaser.GameObjects.Text {
  if (o.width > max) o.setScale(max / o.width);
  return o;
}

/** The switch in the menu theme: the skin's track and its 'on' / 'off' pieces (theme.ts `pieces`). */
function themedSwitch(scene: Phaser.Scene, x: number, y: number, segX: (n: 2 | 4) => number): SwitchView {
  const P = menuTheme()!.palette;
  // no caption: the segments say it themselves (2 PLAYERS, against 1 bot), and the room above is
  // the Easy note's
  skinImage(scene, x, y, 'track', SEG * 2 + 16, TH + 14).setDepth(1);
  const w = SEG - 8, h = TH - 8;
  const keys = { on: skinTexture(scene, 'button', w, h, 'on'), off: skinTexture(scene, 'button', w, h, 'off') };
  const parts = ([2, 4] as const).map((n) => ({
    n,
    piece: scene.add.image(segX(n), y + SKIN_PAD / 2, keys.off).setDepth(2),
    label: fit(themeText(scene, segX(n), y - 9, t(n === 2 ? 'players2' : 'players4'), { size: 27 }), w - 18).setDepth(3),
    sub: fit(txt(scene, segX(n), y + 17, t(n === 2 ? 'bots1' : 'bots3'), { size: 16, strokeThickness: 0, shadow: false }), w - 18).setDepth(3),
  }));
  return {
    show: (cur, animate) => {
      for (const p of parts) {
        const on = p.n === cur, dy = on ? 0 : 3;
        p.piece.setTexture(on ? keys.on : keys.off).setY(y + SKIN_PAD / 2 + dy);
        p.label.setColor(on ? P.label : P.muted).setY(y - 9 + dy).setAlpha(on ? 1 : 0.85);
        p.sub.setColor(on ? '#fff6d8' : '#e3d2b0').setY(y + 17 + dy);
        if (on && animate) {
          const s = p.label.scale;
          scene.tweens.add({ targets: p.piece, scaleY: { from: 0.86, to: 1 }, duration: 240, ease: 'Back.easeOut' });
          scene.tweens.add({ targets: p.label, scale: { from: s * 1.2, to: s }, duration: 220, ease: 'Back.easeOut' });
        }
      }
    },
  };
}

/** The plain switch (a game without a theme): a glass pill with a green knob. */
function plainSwitch(scene: Phaser.Scene, x: number, y: number, segX: (n: 2 | 4) => number): SwitchView {
  const W = SEG * 2;
  txt(scene, x, y - H / 2 - 20, t('playersTitle'), { title: true, size: 18, color: '#ffe27a' });
  scene.add.graphics()
    .fillStyle(0x000000, 0.28).fillRoundedRect(x - W / 2, y - H / 2 + 6, W, H, H / 2)
    .fillStyle(0x10261a, 0.78).fillRoundedRect(x - W / 2, y - H / 2, W, H, H / 2)
    .lineStyle(2, 0xffffff, 0.35).strokeRoundedRect(x - W / 2, y - H / 2, W, H, H / 2);
  const knob = scene.add.graphics({ x, y });
  const w = SEG - 12, h = H - 12;
  knob.fillStyle(0x8fdc6a, 1).fillRoundedRect(-w / 2, -h / 2, w, h, h / 2);
  knob.fillStyle(0xffffff, 0.3).fillRoundedRect(-w / 2 + 6, -h / 2 + 4, w - 12, h * 0.4, { tl: h / 2 - 6, tr: h / 2 - 6, bl: 6, br: 6 });
  const parts = ([2, 4] as const).map((n) => ({
    n,
    label: fit(txt(scene, segX(n), y - 9, t(n === 2 ? 'players2' : 'players4'), { title: true, size: 19, strokeThickness: 0, shadow: false }), SEG - 18),
    sub: fit(txt(scene, segX(n), y + 16, t(n === 2 ? 'bots1' : 'bots3'), { size: 15, strokeThickness: 0, shadow: false }), SEG - 18),
  }));
  return {
    show: (cur, animate) => {
      scene.tweens.killTweensOf(knob);
      if (animate) scene.tweens.add({ targets: knob, x: segX(cur), duration: 180, ease: 'Back.easeOut' });
      else knob.x = segX(cur);
      for (const p of parts) {
        p.label.setColor(p.n === cur ? '#12301c' : '#cfe8d4');
        p.sub.setColor(p.n === cur ? '#1f4a2c' : '#9fbfa8');
      }
    },
  };
}

/** Shown on the solo menu only (the online menu has its own layout and no switches). */
export const playersOption = { show: () => !net.active, build: playersSwitch };

/** The menu backdrop: the garden board, slowly turning (the theme's vignette and dim keep the text readable). */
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
