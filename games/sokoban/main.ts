import { launch, kenney, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { sokobanDemo } from './demo';
import { SOKOBAN_THEME } from './theme';
import { SOKOBAN_INTRO } from './intro';

const SK = 'sokoban/png/default_size/';

launch({
  meta: meta as GameMeta,
  background: '#1c1626',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    for (const b of ['block_05', 'block_06', 'block_07', 'block_08']) l.image(b, kenney(`${SK}blocks/${b}.png`));
    for (const g of ['ground_01', 'ground_03', 'ground_05', 'ground_06']) l.image(g, kenney(`${SK}ground/${g}.png`));
    l.image('sk-crate', kenney(`${SK}crates/crate_02.png`));
    l.image('sk-crate-on', kenney(`${SK}crates/crate_05.png`));
    l.image('sk-goal', kenney(`${SK}environment/environment_04.png`));
    l.image('sk-down', kenney(`${SK}player/player_01.png`));
    l.image('sk-up', kenney(`${SK}player/player_02.png`));
    l.image('sk-right', kenney(`${SK}player/player_11.png`));
    l.image('sk-left', kenney(`${SK}player/player_14.png`));
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'step1', J + 'movement/footsteps/sfx-movement-footsteps1a');
    loadAudio(l, 'step2', J + 'movement/footsteps/sfx-movement-footsteps1b');
    loadAudio(l, 'push1', J + 'general-sounds/impacts/sfx-sounds-impact2');
    loadAudio(l, 'push2', J + 'general-sounds/impacts/sfx-sounds-impact8');
    loadAudio(l, 'bump', J + 'general-sounds/simple-damage-sounds/sfx-damage-hit2');
    loadAudio(l, 'goal', J + 'general-sounds/coins/sfx-coin-double1');
    loadAudio(l, 'undo', J + 'general-sounds/pause-sounds/sfx-sounds-pause1-out');
    loadAudio(l, 'restart', J + 'general-sounds/pause-sounds/sfx-sounds-pause7-out');
    loadAudio(l, 'win', J + 'general-sounds/fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'star', J + 'general-sounds/coins/sfx-coin-single5');
    loadAudio(l, 'start', J + 'general-sounds/pause-sounds/sfx-sounds-pause3-in');
  },
  // a real level solving itself behind the menu (demo.ts), in the warehouse theme (theme.ts)
  menuDecor: sokobanDemo,
  menuTheme: SOKOBAN_THEME,
  // its own boot intro (intro.ts): the worker pushes both crates onto their targets
  intro: SOKOBAN_INTRO,
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_move' },
    { keys: ['Z', 'U', 'Backspace'], label: 'kh_undo' },
    { keys: ['R'], label: 'kh_restart' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    // PAR is İDEAL in Turkish: HEDEF already names the target squares
    tr: {
      par: 'İDEAL',
      kh_move: 'Yürü / it', kh_undo: 'Hamleyi geri al', kh_restart: 'Bölümü baştan oyna',
      runSaved: 'KAYITLI SEFER', runSavedNote: '{score} puanla {n}. bölümdesin',
      continueRun: 'DEVAM ET', newRun: 'YENİ SEFER',
    },
    en: {
      par: 'PAR',
      kh_move: 'Walk / push', kh_undo: 'Undo a move', kh_restart: 'Restart the level',
      runSaved: 'SAVED RUN', runSavedNote: 'Level {n} with {score} points',
      continueRun: 'CONTINUE', newRun: 'NEW RUN',
    },
  },
});
