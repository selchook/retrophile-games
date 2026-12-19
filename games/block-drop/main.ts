import { launch, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { blockDropDemo } from './demo';
import { BLOCK_DROP_THEME } from './theme';
import { BLOCK_DROP_INTRO } from './intro';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  music: { play: 'stage2' },
  background: '#100c24',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    // the pieces are the game's own candy gems, painted in code (art.ts); only sounds load here
    loadAudio(l, 'move', J + 'general-sounds/menu-sounds/sfx-menu-move4');
    loadAudio(l, 'rotate', J + 'general-sounds/menu-sounds/sfx-menu-move2');
    loadAudio(l, 'lock1', J + 'movement/jumping-and-landing/sfx-movement-jump15-landing');
    loadAudio(l, 'lock2', J + 'movement/jumping-and-landing/sfx-movement-jump18-landing');
    loadAudio(l, 'harddrop', J + 'general-sounds/impacts/sfx-sounds-impact8');
    loadAudio(l, 'stash', J + 'general-sounds/interactions/sfx-sounds-interaction7');
    loadAudio(l, 'line', J + 'general-sounds/positive-sounds/sfx-sounds-powerup5');
    loadAudio(l, 'quad', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'combo', J + 'general-sounds/coins/sfx-coin-double1');
    loadAudio(l, 'levelup', J + 'general-sounds/positive-sounds/sfx-sounds-powerup8');
    loadAudio(l, 'bad', J + 'general-sounds/negative-sounds/sfx-sounds-error14');
    loadAudio(l, 'danger', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop7');
    loadAudio(l, 'topout', J + 'movement/falling-sounds/sfx-sounds-falling1');
  },
  // the live backdrop: the real well playing itself (a simple bot, demo.ts), under the theme's vignette
  menuDecor: blockDropDemo,
  menuTheme: BLOCK_DROP_THEME,
  // its own boot intro (intro.ts): a T piece dropped into a double line clear, then the logo
  intro: BLOCK_DROP_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_move' },
    { keys: ['Down', 'S'], label: 'kh_soft' },
    { keys: ['Space'], label: 'kh_hard' },
    { keys: ['Up', 'X', 'Z'], label: 'kh_rotate' },
    { keys: ['C', 'Shift'], label: 'kh_stash' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      stash: 'SAKLA', next: 'SIRADAKİ', lines: 'SATIR', clear1: 'SATIR!', clear2: 'ÇİFT!', clear3: 'ÜÇLÜ!', quad: 'DÖRTLÜ!', streak: 'SERİ!', levelUp: 'SEVİYE ATLADIN!',
      kh_move: 'Kaydır', kh_soft: 'Yavaş indir', kh_hard: 'Hızlı bırak', kh_rotate: 'Döndür (Z: ters)', kh_stash: 'Sakla',
    },
    en: {
      stash: 'STASH', next: 'NEXT', lines: 'LINES', clear1: 'LINE!', clear2: 'DOUBLE!', clear3: 'TRIPLE!', quad: 'QUAD!', streak: 'STREAK!', levelUp: 'LEVEL UP!',
      kh_move: 'Move', kh_soft: 'Soft drop', kh_hard: 'Hard drop', kh_rotate: 'Rotate (Z: back)', kh_stash: 'Stash',
    },
  },
});
