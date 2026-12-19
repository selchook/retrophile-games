import { launch, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { muncherDemo } from './demo';
import { MUNCHER_THEME } from './theme';
import { MUNCHER_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#0e0906',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'chip', J + 'coins/sfx-coin-single3');
    loadAudio(l, 'flare', J + 'positive-sounds/sfx-sounds-powerup6');
    loadAudio(l, 'wake', J + 'pause-sounds/sfx-sounds-pause1-out');
    loadAudio(l, 'bonk', J + 'impacts/sfx-sounds-impact5');
    loadAudio(l, 'find', J + 'coins/sfx-coin-cluster5');
    loadAudio(l, 'die', 'oga/junkala-sfx/death-screams/robot/sfx-deathscream-robot2');
    loadAudio(l, 'clear', J + 'fanfares/sfx-sounds-fanfare1');
    loadSfx(l, 'ready', 'jingles/audio/8-bit_jingles/jingles_nes00');
    loadAudio(l, 'life', J + 'fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'turn', J + 'menu-sounds/sfx-menu-move1');
  },
  // the attract mode: a bot plays the real mine behind the menu (demo.ts)
  menuDecor: muncherDemo,
  menuTheme: MUNCHER_THEME,
  // its own boot intro (intro.ts): the robot munches ore, grabs the glow crystal and turns the chase, then the logo
  intro: MUNCHER_INTRO,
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
