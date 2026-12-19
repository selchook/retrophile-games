import { launch, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { warmText } from './fasttext';
import { attractTable } from './demo';
import { HOCKEY_THEME } from './theme';
import { AIR_HOCKEY_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#070b1e',
  physics: 'none',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    loadSfx(l, 'hit', 'sfx-impact/audio/impactplate_light_001');
    loadSfx(l, 'hit2', 'sfx-impact/audio/impactplate_medium_002');
    loadSfx(l, 'wall', 'sfx-impact/audio/impactgeneric_light_001');
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'goal', J + 'positive-sounds/sfx-sounds-powerup8');
    loadAudio(l, 'concede', J + 'negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'serve', J + 'menu-sounds/sfx-menu-select4');
    loadAudio(l, 'matchPoint', J + 'high-pitched-sounds/sfx-sounds-high5');
    loadAudio(l, 'horn', J + 'alarms/alarms/sfx-alarm-loop3');
    loadAudio(l, 'tick', J + 'simple-bleeps/sfx-sounds-blip2');
    loadAudio(l, 'smash', J + 'impacts/sfx-sounds-impact3');
    loadAudio(l, 'pwSpawn', J + 'interactions/sfx-sounds-interaction5');
    loadAudio(l, 'pwGet', J + 'positive-sounds/sfx-sounds-powerup3');
    loadAudio(l, 'win', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'boom', 'oga/junkala-sfx/explosions/short/sfx-exp-short-hard2');
  },
  // the live backdrop: two bots rally on the real table behind the menu (demo.ts)
  menuDecor(scene) {
    warmText(scene, [[14, true], [15, true], [20, true], [22, true], [24, true], [26, true], [30, true], [64, true], [96, true]]);
    attractTable(scene);
  },
  // the neon air table: rail-framed buttons, a mallet smashing the puck behind the logo (theme.ts)
  menuTheme: HOCKEY_THEME,
  // its own boot intro (intro.ts): a smash, a bank off the rail and a goal on the neon table
  intro: AIR_HOCKEY_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first match's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_move' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      goal: 'GOL!', concede: 'GOL YEDİN!', firstTo: 'İLK 7', firstToWin: '7 GOLÜ ATAN KAZANIR', you: 'SEN', cpu: 'RAKİP',
      power: 'SERT ŞUT +{n}', bank: 'BANTTAN GOL! +60', matchPoint: 'MAÇ SAYISI', save: 'KURTARIŞ! +15',
      lvl: 'SEVİYE {n}', aiUp: 'RAKİP GÜÇLENDİ: SEVİYE {n}', replay: 'TEKRAR',
      pwBig: 'DEV RAKET!', pwFast: 'HIZLI PAK!', pwMulti: 'ÇİFT PAK!',
      kh_move: 'Raketi sür',
    },
    en: {
      goal: 'GOAL!', concede: 'CONCEDED!', firstTo: 'FIRST TO 7', firstToWin: 'FIRST TO 7 WINS', you: 'YOU', cpu: 'CPU',
      power: 'POWER SHOT +{n}', bank: 'BANK SHOT! +60', matchPoint: 'MATCH POINT', save: 'SAVE! +15',
      lvl: 'LEVEL {n}', aiUp: 'CPU LEVEL UP: {n}', replay: 'REPLAY',
      pwBig: 'BIG MALLET!', pwFast: 'FAST PUCK!', pwMulti: 'MULTI-PUCK!',
      kh_move: 'Move the mallet',
    },
  },
});
