import { launch, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractTable } from './demo';
import { PINBALL_THEME } from './theme';
import { PINBALL_INTRO } from './intro';

const J = 'oga/junkala-sfx/';
const G = J + 'general-sounds/';

launch({
  meta: meta as GameMeta,
  background: '#0c0a1e',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    loadAudio(l, 'flip', G + 'impacts/sfx-sounds-impact5');
    loadAudio(l, 'flipdown', G + 'impacts/sfx-sounds-impact2');
    loadAudio(l, 'bumper1', G + 'simple-bleeps/sfx-sounds-blip7');
    loadAudio(l, 'bumper2', G + 'simple-bleeps/sfx-sounds-blip8');
    loadAudio(l, 'bumper3', G + 'simple-bleeps/sfx-sounds-blip9');
    loadAudio(l, 'sling', G + 'impacts/sfx-sounds-impact3');
    loadAudio(l, 'target', G + 'buttons/sfx-sounds-button6');
    loadAudio(l, 'bank', G + 'fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lane', G + 'coins/sfx-coin-single1');
    loadAudio(l, 'lanes', G + 'positive-sounds/sfx-sounds-powerup16');
    loadAudio(l, 'charge', J + 'weapons/out-of-ammo/sfx-wpn-reload');
    loadAudio(l, 'launch', G + 'impacts/sfx-sounds-impact12');
    loadAudio(l, 'drain', G + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'saved', G + 'positive-sounds/sfx-sounds-powerup3');
    loadAudio(l, 'nudge', G + 'impacts/sfx-sounds-impact14');
    loadAudio(l, 'wall', G + 'impacts/sfx-sounds-impact7');
    loadAudio(l, 'newball', G + 'menu-sounds/sfx-menu-select2');
    loadAudio(l, 'deny', G + 'negative-sounds/sfx-sounds-error1');
  },
  // the live backdrop: a bot works the real flippers on the real tables and physics (demo.ts)
  menuDecor: attractTable,
  // a pinball backbox: chrome-bezel backglass panels, chrome side rails, the dot-matrix how-to (theme.ts)
  menuTheme: PINBALL_THEME,
  // its own boot intro (intro.ts): the ball launched through the bumpers and flipped into the target bank
  intro: PINBALL_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left Z A'], label: 'kh_left' },
    { keys: ['Right / D'], label: 'kh_right' },
    { keys: ['Space Down S'], label: 'kh_launch' },
    { keys: ['Up X N'], label: 'kh_nudge' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      tableN: 'MASA {n}', target: 'HEDEF', tableClear: 'MASA TAMAM!', newTable: 'YENİ MASA AÇILDI!', round: 'TUR {n}', jackpot: 'JACKPOT!',
      pickTable: 'MASA SEÇ', locked: 'KİLİTLİ', pickHint: 'Bir masaya dokun ya da ↑↓ ve Enter',
      m_ramps: 'RAMPA', m_orbits: 'YÖRÜNGE', m_spinner: 'FIRILDAK', m_bumpers: 'TAMPON', m_lanes: 'AYVA', m_banks: 'HEDEF SETİ',
      m_saucer: 'KAPAN', m_vortex: 'GİRDAP', m_wormhole: 'SOLUCAN DELİĞİ', m_cannon: 'TOP ATAR',
      ball: 'TOP', ballSave: 'TOP KORUMA', saved: 'TOP KURTARILDI!', lost: 'TOP KAÇTI!',
      bank: 'HEDEFLER DÜŞTÜ!', multUp: 'ÇARPAN x{n}!', holdLaunch: 'Yay düğmesini ya da Boşluk\'u\nbasılı tut, sonra bırak',
      lastBall: 'SON TOP!',
      extraBall: 'EKSTRA TOP!', done: 'TAMAM', goalDone: '{g} TAMAM!',
      combo: 'KOMBO {n}!',
      ramp: 'RAMPA!', orbit: 'YÖRÜNGE!', rampCombo: 'RAMPA KOMBO!',
      tilt: 'TILT', danger: 'DİKKAT!', ballBonus: 'TOP BONUSU',
      kh_left: 'Sol paletler', kh_right: 'Sağ paletler', kh_launch: 'Basılı tut, bırak: fırlat', kh_nudge: 'Masayı salla',
    },
    en: {
      tableN: 'TABLE {n}', target: 'TARGET', tableClear: 'TABLE CLEAR!', newTable: 'NEW TABLE UNLOCKED!', round: 'ROUND {n}', jackpot: 'JACKPOT!',
      pickTable: 'PICK A TABLE', locked: 'LOCKED', pickHint: 'Tap a table, or ↑↓ and Enter',
      m_ramps: 'RAMPS', m_orbits: 'ORBITS', m_spinner: 'SPINNER', m_bumpers: 'BUMPERS', m_lanes: 'AYVA', m_banks: 'TARGET BANKS',
      m_saucer: 'SAUCER', m_vortex: 'VORTEX', m_wormhole: 'WORMHOLE', m_cannon: 'CANNON',
      ball: 'BALL', ballSave: 'BALL SAVE', saved: 'BALL SAVED!', lost: 'BALL LOST!',
      bank: 'TARGETS DOWN!', multUp: 'MULTIPLIER x{n}!', holdLaunch: 'Spring button or Space:\nhold, then release',
      lastBall: 'LAST BALL!',
      extraBall: 'EXTRA BALL!', done: 'DONE', goalDone: '{g} DONE!',
      combo: 'COMBO {n}!',
      ramp: 'RAMP!', orbit: 'ORBIT!', rampCombo: 'RAMP COMBO!',
      tilt: 'TILT', danger: 'DANGER!', ballBonus: 'BALL BONUS',
      kh_left: 'Left flippers', kh_right: 'Right flippers', kh_launch: 'Hold, release: launch', kh_nudge: 'Nudge the table',
    },
  },
});
