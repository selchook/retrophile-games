import { launch, kenney, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { cyclesDemo } from './demo';
import { CYCLES_THEME } from './theme';
import { CYCLES_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#05040f',
  physics: 'none',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    l.image('glow', kenney('particles/png_transparent/circle_05.png'));
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'steer', J + 'general-sounds/menu-sounds/sfx-menu-move1');
    loadAudio(l, 'count', J + 'general-sounds/simple-bleeps/sfx-sounds-blip10');
    loadAudio(l, 'go', J + 'general-sounds/positive-sounds/sfx-sounds-powerup13');
    loadAudio(l, 'crash', J + 'explosions/short/sfx-exp-short-hard8');
    loadAudio(l, 'point', J + 'general-sounds/coins/sfx-coin-double3');
    loadAudio(l, 'draw', J + 'general-sounds/neutral-sounds/sfx-sound-neutral6');
    loadAudio(l, 'next', J + 'movement/portals-and-transitions/sfx-movement-portal5');
    loadAudio(l, 'win', J + 'general-sounds/fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'lose', J + 'general-sounds/negative-sounds/sfx-sounds-negative2');
  },
  // the attract mode: two rival brains duel on the real arena behind the menu (demo.ts)
  menuDecor: cyclesDemo,
  menuTheme: CYCLES_THEME,
  // its own boot intro (intro.ts): the cyan bike walls in its rival
  intro: CYCLES_INTRO,
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_steer' },
    { keys: ['Z X', 'Q E'], label: 'kh_turn' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      round: 'TUR', left: 'SOL', right: 'SAĞ', c3: '3', c2: '2', c1: '1', go: 'BAŞLA!',
      roundWin: 'TURU ALDIN!', roundLose: 'ÇARPTIN!', bothCrash: 'İKİNİZ DE ÇARPTINIZ',
      matchWon: 'MAÇI KAZANDIN!', nextRival: 'SIRADAKİ RAKİP: {name}', champion: 'ŞAMPİYON!',
      kh_steer: 'Yön ver', kh_turn: 'Sola / sağa dön',
      touchHint: 'Ekrana bas ve sürükle: çıkan kumanda kolu yön verir',
      r0: 'Çaylak', r1: 'Gezgin', r2: 'Avcı', r3: 'Kesici', r4: 'Hayalet',
    },
    en: {
      round: 'ROUND', left: 'LEFT', right: 'RIGHT', c3: '3', c2: '2', c1: '1', go: 'GO!',
      roundWin: 'ROUND WON!', roundLose: 'CRASHED!', bothCrash: 'BOTH CRASHED',
      matchWon: 'MATCH WON!', nextRival: 'NEXT RIVAL: {name}', champion: 'CHAMPION!',
      kh_steer: 'Steer', kh_turn: 'Turn left / right',
      touchHint: 'Touch and drag anywhere: the stick steers',
      r0: 'Rookie', r1: 'Drifter', r2: 'Hunter', r3: 'Cutter', r4: 'Ghost',
    },
  },
});
