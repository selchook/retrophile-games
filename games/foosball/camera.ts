// The two camera views and the menu switch that picks one.
//
// - 'goal': behind the player's own goal, looking down the table (the original view). The rods
//   run left–right on screen: ←/→ slide, ↑/↓ switch rods.
// - 'tv': a broadcast camera on the long side of the table, the player's goal on the left, slightly
//   raised and angled, gently panning with the ball. The rods run up–down on screen: ↑/↓ slide,
//   ←/→ switch rods.
//
// The choice is remembered per orientation (core storage), so a phone and a desktop keep their own.
// Defaults: TV in landscape (the long table fills a wide screen), behind the goal in portrait (the
// table runs up the tall screen). The menu offers CAMERA: GOAL | TV in the core's option slot, and
// C or the camera touch button switches during a match.
import Phaser from 'phaser';
import { t, storage, playSfx, isLandscape, keyHelpShown, skinImage, skinTexture, themeText, menuTheme, SKIN_PAD, txt, type KeyHelpRow, type SkinKind, type SkinState } from '@core';

export type CamView = 'goal' | 'tv';
export const CAM_VIEWS: CamView[] = ['goal', 'tv'];

const key = (): string => `foosball:camera:${isLandscape() ? 'land' : 'port'}`;

/** The view this device plays in: the stored choice, or the orientation's default. */
export function camView(): CamView {
  const v = storage.get<string>(key(), isLandscape() ? 'tv' : 'goal');
  return v === 'tv' || v === 'goal' ? v : isLandscape() ? 'tv' : 'goal';
}

export function setCamView(v: CamView): void {
  storage.set(key(), v);
}

/** The keyboard controls for the chosen view (read by the core every time it draws them). */
export function keyRows(): KeyHelpRow[] {
  const tv = camView() === 'tv';
  const across = ['A D', 'Left Right'], along = ['W S', 'Up Down'];
  return [
    { keys: tv ? along : across, label: 'kh_slide' },
    { keys: ['Space'], label: 'kh_kick' },
    { keys: tv ? across : along, label: 'kh_rod' },
    { keys: ['C'], label: 'kh_cam' },
    { keys: ['Esc'], label: 'kh_pause' },
  ];
}

// ---------------------------------------------------------------- the menu switch
// Portrait: the same pieces and size as the core's Easy | Normal switch above it (painted under
// the intro already), a little lower to clear its Easy note. Landscape: a slimmer switch, so it
// fits between that note and the how-to card (which rises on desktops to show the key caps).
const SIZE = { port: { seg: 160, h: 80, dy: 26, title: 22 }, land: { seg: 140, h: 64, dy: -19, title: 17 } };

/** The slim switch's pieces (theme.ts `pieces`), painted under the Ayvago intro. */
export const CAM_PIECES: Array<{ kind: SkinKind; w: number; h: number; states?: SkinState[] }> = [
  { kind: 'track', w: SIZE.land.seg * 2 + 16, h: SIZE.land.h + 14 },
  { kind: 'button', w: SIZE.land.seg - 8, h: SIZE.land.h - 8, states: ['on', 'off'] },
];

/** CAMERA: GOAL | TV, centred on (x, y). */
export function cameraMenu(scene: Phaser.Scene, x: number, y0: number): void {
  const land = scene.scale.width > scene.scale.height;
  const { seg: SEG, h: H, dy, title } = SIZE[land ? 'land' : 'port'];
  const y = y0 + dy;
  const theme = menuTheme();
  const segX = (i: number) => x - SEG / 2 + SEG * i;
  let cur = camView();
  let show: (animate: boolean) => void;
  if (theme) {
    const P = theme.palette;
    themeText(scene, x, y - H / 2 - title, t('camTitle'), { size: land ? 21 : 24, color: P.accent }).setDepth(3);
    skinImage(scene, x, y, 'track', SEG * 2 + 16, H + 14).setDepth(1);
    const w = SEG - 8, h = H - 8;
    const keys = { on: skinTexture(scene, 'button', w, h, 'on'), off: skinTexture(scene, 'button', w, h, 'off') };
    const planks = CAM_VIEWS.map((_, i) => scene.add.image(segX(i), y + SKIN_PAD / 2, keys.off).setDepth(2));
    const labels = CAM_VIEWS.map((v, i) => {
      const l = themeText(scene, segX(i), y, t(`cam_${v}`), { size: land ? 26 : 30 }).setDepth(3);
      if (l.width > w - 20) l.setScale((w - 20) / l.width);
      return l;
    });
    show = (animate) => {
      CAM_VIEWS.forEach((v, i) => {
        const on = v === cur;
        planks[i].setTexture(on ? keys.on : keys.off).setY(y + SKIN_PAD / 2 + (on ? 0 : 3));
        labels[i].setColor(on ? P.label : P.muted).setY(y + (on ? 0 : 3)).setAlpha(on ? 1 : 0.85);
      });
      if (animate) {
        const i = CAM_VIEWS.indexOf(cur), s = labels[i].scale;
        scene.tweens.add({ targets: planks[i], scaleY: { from: 0.86, to: 1 }, duration: 240, ease: 'Back.easeOut' });
        scene.tweens.add({ targets: labels[i], scale: { from: s * 1.25, to: s }, duration: 220, ease: 'Back.easeOut' });
      }
    };
  } else {
    // (the game always has its theme; a plain switch keeps the slot usable without one)
    txt(scene, x, y - H / 2 - 22, t('camTitle'), { title: true, size: 18, color: '#ffd23f' });
    const labels = CAM_VIEWS.map((v, i) => txt(scene, segX(i), y, t(`cam_${v}`), { title: true, size: 22 }));
    show = () => CAM_VIEWS.forEach((v, i) => labels[i].setColor(v === cur ? '#ffd23f' : '#ffffff'));
  }
  show(false);
  const choose = (v: CamView) => {
    if (v === cur || !scene.scene.isActive()) return;
    cur = v;
    setCamView(v);
    playSfx(scene, 'ui-click');
    show(true);
    // desktop: the how-to card lists the keys, which follow the camera; draw the menu again
    if (keyHelpShown(scene)) scene.time.delayedCall(200, () => { if (scene.scene.isActive()) scene.scene.restart(); });
  };
  CAM_VIEWS.forEach((v, i) => {
    scene.add.zone(segX(i), y, SEG, H).setInteractive({ useHandCursor: true }).on('pointerup', () => choose(v));
  });
  scene.input.keyboard?.on('keydown-C', () => choose(cur === 'tv' ? 'goal' : 'tv'));
}

/** The game's menu slot: `menuOption: cameraOption` (every device). */
export const cameraOption = { build: cameraMenu };
