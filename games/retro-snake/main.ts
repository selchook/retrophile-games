import { launch, kenney, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { snakeDemo } from './demo';
import { SNAKE_THEME } from './theme';
import { SNAKE_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#0f1a12',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.spritesheet('onebit', kenney('onebit/tilesheet/colored_transparent_packed.png'), { frameWidth: 16, frameHeight: 16 });
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'eat', J + 'coins/sfx-coin-single2');
    loadAudio(l, 'bonus', J + 'coins/sfx-coin-cluster5');
    loadAudio(l, 'level', J + 'positive-sounds/sfx-sounds-powerup12');
    loadAudio(l, 'rock', J + 'impacts/sfx-sounds-impact11');
    loadAudio(l, 'die', 'oga/junkala-sfx/explosions/shortest/sfx-exp-shortest-hard5');
    loadAudio(l, 'crumble', J + 'impacts/sfx-sounds-impact3');
    loadAudio(l, 'turn', J + 'menu-sounds/sfx-menu-move3');
    loadAudio(l, 'mode', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'go', J + 'menu-sounds/sfx-menu-select2');
    loadAudio(l, 'spawn', J + 'pause-sounds/sfx-sounds-pause1-in');
    loadAudio(l, 'expire', J + 'pause-sounds/sfx-sounds-pause1-out');
  },
  // the attract mode: a bot plays the real field behind the menu (demo.ts)
  menuDecor: snakeDemo,
  menuTheme: SNAKE_THEME,
  // its own boot intro (intro.ts): the snake gulps an apple and snaps the golden crown, then the logo
  intro: SNAKE_INTRO,
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_turn' },
    { keys: ['Enter', 'Space'], label: 'kh_start' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { choose: 'MOD SEÇ', classic: 'KLASİK', walls: 'DUVARLI', classicInfo: 'Kenarlardan karşıya geçersin', wallsInfo: 'Kenarlar öldürür · puan x2', bonus: 'BONUS!', faster: 'HIZLANDIN!',
      length: 'BOY', speedUp: 'HIZ', kh_turn: 'Yılanı çevir', kh_start: 'Modu seç ve başla' },
    en: { choose: 'CHOOSE MODE', classic: 'CLASSIC', walls: 'WALLS', classicInfo: 'Wrap around the edges', wallsInfo: 'Edges kill · points x2', bonus: 'BONUS!', faster: 'FASTER!',
      length: 'LENGTH', speedUp: 'SPEED', kh_turn: 'Turn the snake', kh_start: 'Pick the mode and start' },
  },
});
