import { launch, kenney, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { pipeDemo } from './demo';
import { PIPE_THEME } from './theme';
import { PIPE_INTRO } from './intro';

const P = 'puzzle2/png/pipes/';

launch({
  meta: meta as GameMeta,
  background: '#16202b',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    // empty grey / empty green / water-filled green: elbow, straight, tee, cross
    const ids: Record<string, [string, string, string, string]> = {
      grey: ['01', '03', '05', '06'], green: ['01', '03', '05', '06'], water: ['07', '09', '11', '12'],
    };
    for (const [set, list] of Object.entries(ids)) {
      const folder = set === 'grey' ? 'grey/pipegrey_' : 'green/pipegreen_';
      ['elbow', 'straight', 'tee', 'cross'].forEach((kind, i) => l.image(`pf-${set}-${kind}`, kenney(`${P}${folder}${list[i]}.png`)));
    }
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'rotate', J + 'movement/opening-doors/sfx-movement-dooropen3');
    loadAudio(l, 'rotate2', J + 'movement/opening-doors/sfx-movement-dooropen4');
    loadAudio(l, 'rotate3', J + 'movement/opening-doors/sfx-movement-dooropen1');
    loadAudio(l, 'locked', J + 'general-sounds/negative-sounds/sfx-sounds-error7');
    loadAudio(l, 'link', J + 'general-sounds/coins/sfx-coin-double4');
    loadAudio(l, 'flow', J + 'general-sounds/weird-sounds/sfx-sound-noise');
    loadAudio(l, 'fill', J + 'movement/jumping-and-landing/sfx-movement-jump4');
    loadAudio(l, 'leak', J + 'explosions/shortest/sfx-exp-shortest-soft2');
    loadAudio(l, 'win', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'fail', J + 'general-sounds/negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'tick', J + 'general-sounds/high-pitched-sounds/sfx-sounds-high1');
    loadAudio(l, 'move', J + 'general-sounds/menu-sounds/sfx-menu-move3');
  },
  // the live backdrop: the real grid solving itself (demo.ts)
  menuDecor: pipeDemo,
  menuTheme: PIPE_THEME,
  // its own boot intro (intro.ts): a crooked elbow turned, the valve opened, water running to the drain, then the logo
  intro: PIPE_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_move' },
    { keys: ['Space', 'Z'], label: 'kh_turn' },
    { keys: ['X'], label: 'kh_back' },
    { keys: ['F', 'Enter'], label: 'kh_flow' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      flowIn: 'SU GELİYOR: {s}', flowing: 'SU AKIYOR!', connected: 'BAĞLANDI!', leak: 'SIZINTI!',
      drained: 'TAMAM!', blocked: 'SU TIKANDI!', earlyBonus: 'ERKEN BONUSU', pipes: 'BORU',
      earlyPending: 'GİDERE VARINCA +{n} ERKEN BONUSU', earlyLost: 'ERKEN BONUSU KAÇTI',
      kh_move: 'Boru seç', kh_turn: 'Saat yönünde çevir', kh_back: 'Ters yöne çevir', kh_flow: 'Suyu hemen aç (bonus)',
    },
    en: {
      flowIn: 'WATER IN: {s}', flowing: 'WATER FLOWING!', connected: 'CONNECTED!', leak: 'LEAK!',
      drained: 'DONE!', blocked: 'WATER BLOCKED!', earlyBonus: 'EARLY BONUS', pipes: 'PIPES',
      earlyPending: 'EARLY BONUS +{n} AT THE DRAIN', earlyLost: 'EARLY BONUS LOST',
      kh_move: 'Pick a pipe', kh_turn: 'Turn clockwise', kh_back: 'Turn back', kh_flow: 'Open the water now (bonus)',
    },
  },
});
