import { launch, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { paintRollDemo } from './demo';
import { PAINT_THEME } from './theme';
import { PAINT_INTRO } from './intro';

const J = 'oga/junkala-sfx/general-sounds/';

launch({
  meta: meta as GameMeta,
  background: '#17122b',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    loadAudio(l, 'roll', J + 'interactions/sfx-sounds-interaction5');
    loadAudio(l, 'stop', J + 'impacts/sfx-sounds-impact1');
    loadAudio(l, 'bump', J + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'paint', J + 'simple-bleeps/sfx-sounds-blip2');
    loadAudio(l, 'undo', J + 'menu-sounds/sfx-menu-move1');
    loadAudio(l, 'restart', J + 'interactions/sfx-sounds-interaction10');
    loadAudio(l, 'turn', J + 'menu-sounds/sfx-menu-move3');
    loadAudio(l, 'start', J + 'positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'clear', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'star', J + 'coins/sfx-coin-single3');
  },
  // the live backdrop: the real game rolling its own levels (demo.ts), as a round looks in play
  menuDecor: paintRollDemo,
  menuTheme: PAINT_THEME,
  // its own boot intro (intro.ts): the ball paints a maze yellow
  intro: PAINT_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first level's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_roll' },
    { keys: ['Enter', 'Space'], label: 'kh_pick' },
    { keys: ['Z', 'Backspace'], label: 'kh_undo' },
    { keys: ['R', 'X'], label: 'kh_restart' },
    { keys: ['L'], label: 'kh_levels' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      chooseLevel: 'BÖLÜM SEÇ', selectHint: 'Bir bölüme dokun ya da oklarla seçip Enter’a bas',
      par: 'HEDEF',
      timeBonus: 'SÜRE BONUSU', set: 'SERİ', setDone: 'SERİ TAMAM!', allClear: 'HEPSİ BOYANDI!',
      kh_roll: 'Topu yuvarla / bölüm seç', kh_pick: 'Seçili bölümü aç', kh_undo: 'Hamleyi geri al',
      kh_restart: 'Bölümü baştan başlat', kh_levels: 'Bölüm listesine dön',
    },
    en: {
      chooseLevel: 'CHOOSE LEVEL', selectHint: 'Tap a level, or pick one with the arrows and press Enter',
      par: 'PAR',
      timeBonus: 'TIME BONUS', set: 'SET', setDone: 'SET COMPLETE!', allClear: 'ALL PAINTED!',
      kh_roll: 'Roll the ball / pick a level', kh_pick: 'Open the picked level', kh_undo: 'Undo a move',
      kh_restart: 'Restart the level', kh_levels: 'Back to the level list',
    },
  },
});
