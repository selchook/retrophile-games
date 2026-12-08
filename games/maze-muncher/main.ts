import { launch, kenney, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { muncherDemo } from './demo';
import { MUNCHER_THEME } from './theme';

launch({
  meta: meta as GameMeta,
  background: '#07071a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.spritesheet('onebit', kenney('onebit/tilesheet/colored_transparent_packed.png'), { frameWidth: 16, frameHeight: 16 });
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'waka', J + 'simple-bleeps/sfx-sounds-blip11');
    loadAudio(l, 'waka2', J + 'simple-bleeps/sfx-sounds-blip3');
    loadAudio(l, 'pellet', J + 'positive-sounds/sfx-sounds-powerup6');
    loadAudio(l, 'unfright', J + 'pause-sounds/sfx-sounds-pause1-out');
    loadAudio(l, 'eatghost', J + 'positive-sounds/sfx-sounds-powerup5');
    loadAudio(l, 'fruit', J + 'coins/sfx-coin-cluster5');
    loadAudio(l, 'die', 'oga/junkala-sfx/movement/falling-sounds/sfx-sounds-falling1');
    loadAudio(l, 'clear', J + 'fanfares/sfx-sounds-fanfare1');
    loadSfx(l, 'ready', 'jingles/audio/8-bit_jingles/jingles_nes00');
    loadAudio(l, 'life', J + 'fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'turn', J + 'menu-sounds/sfx-menu-move1');
  },
  // the attract mode: a bot plays the real maze behind the menu (demo.ts)
  menuDecor: muncherDemo,
  menuTheme: MUNCHER_THEME,
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_steer' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { ready: 'HAZIR!', extraLife: 'EKSTRA CAN!', allClear: 'TEMİZLENDİ!', kh_steer: 'Yön ver' },
    en: { ready: 'READY!', extraLife: 'EXTRA LIFE!', allClear: 'ALL CLEAR!', kh_steer: 'Steer' },
  },
});
