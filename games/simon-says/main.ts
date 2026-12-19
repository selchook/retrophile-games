import { launch, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { simonDemo } from './demo';
import { SIMON_THEME } from './theme';
import { SIMON_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#141018',
  physics: 'none',
  // No background music during rounds: the pad tones are the music and must stay clear.
  music: { play: false },
  preload(scene) {
    const l = scene.load;
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'buzz', J + 'negative-sounds/sfx-sounds-error5');
    loadAudio(l, 'round', J + 'positive-sounds/sfx-sounds-powerup13');
    loadAudio(l, 'perfect', J + 'coins/sfx-coin-double3');
    loadAudio(l, 'levelup', J + 'positive-sounds/sfx-sounds-powerup12');
    loadAudio(l, 'go', J + 'pause-sounds/sfx-sounds-pause4-in');
    loadAudio(l, 'hurry', J + 'alarms/low-health-alarms/sfx-lowhealth-alarmloop6');
    // fallback pad sounds when Web Audio synthesis is unavailable
    loadSfx(l, 'pad', 'sfx-digital/audio/tone1');
  },
  // the live backdrop: the real board playing a run by itself, silently (demo.ts), under the theme's vignette
  menuDecor: simonDemo,
  menuTheme: SIMON_THEME,
  // its own boot intro (intro.ts): the toy plays three notes and a hand taps them back
  intro: SIMON_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up', 'W', '1'], label: 'kh_green' },
    { keys: ['Right', 'D', '2'], label: 'kh_red' },
    { keys: ['Down', 'S', '3'], label: 'kh_blue' },
    { keys: ['Left', 'A', '4'], label: 'kh_yellow' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      watch: 'İZLE', yourTurn: 'SIRA SENDE', round: 'TUR', wrong: 'YANLIŞ!', tooSlow: 'GEÇ KALDIN!', speedUp: 'HIZLANIYOR!', perfect: 'MÜKEMMEL!',
      kh_green: 'Yeşil (üst)', kh_red: 'Kırmızı (sağ)', kh_blue: 'Mavi (alt)', kh_yellow: 'Sarı (sol)',
    },
    en: {
      watch: 'WATCH', yourTurn: 'YOUR TURN', round: 'ROUND', wrong: 'WRONG!', tooSlow: 'TOO SLOW!', speedUp: 'SPEED UP!', perfect: 'PERFECT!',
      kh_green: 'Green (top)', kh_red: 'Red (right)', kh_blue: 'Blue (bottom)', kh_yellow: 'Yellow (left)',
    },
  },
});
