import { launch, loadAudio, kenney, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractCave } from './demo';
import { CAVE_THEME } from './theme';
import { COPTER_INTRO } from './intro';

const TP = 'tappy-plane/png/';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#120c0a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    for (const k of ['rock', 'rockdown', 'rockgrass', 'rockgrassdown', 'rockice', 'rockicedown', 'rocksnow', 'rocksnowdown', 'stargold', 'puffsmall', 'pufflarge']) {
      l.image(k, kenney(TP + k + '.png'));
    }
    loadAudio(l, 'star1', J + 'general-sounds/coins/sfx-coin-double3');
    loadAudio(l, 'star2', J + 'general-sounds/coins/sfx-coin-double4');
    loadAudio(l, 'hit', J + 'explosions/short/sfx-exp-short-hard3');
    loadAudio(l, 'low', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop5');
    loadAudio(l, 'crash', J + 'explosions/medium-length/sfx-exp-medium1');
    loadAudio(l, 'zone', J + 'general-sounds/fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'start', J + 'general-sounds/weird-sounds/sfx-sound-poweron');
    loadAudio(l, 'blip', J + 'general-sounds/high-pitched-sounds/sfx-sounds-high3');
    loadAudio(l, 'rotor', J + 'movement/vehicles/sfx-vehicle-helicopterloop1');
  },
  // the live backdrop: a bot flies the real helicopter through the real cave (demo.ts)
  menuDecor: attractCave,
  // a lantern-lit mine: bolted plates with hazard stripes, a timber frame, the rock-slab how-to (theme.ts)
  menuTheme: CAVE_THEME,
  // its own boot intro (intro.ts): the helicopter climbing over a spike and snapping up stars
  intro: COPTER_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Space', 'Up', 'W'], label: 'kh_climb' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { hold: 'YÜKSELMEK İÇİN BASILI TUT', zone: 'BÖLGE', zoneN: 'BÖLGE {n}', kh_climb: 'Basılı tut: yüksel',
      dist: 'MESAFE', zones: 'BÖLGELER', zone0: 'KİL', zone1: 'YOSUN', zone2: 'BUZ', zone3: 'KAR', zone4: 'LAV', zoneBonus: 'Her 400 m: +100 puan', flight: 'UÇUŞ', speed: 'HIZ', stars: 'YILDIZ', bonus: 'EK PUAN' },
    en: { hold: 'HOLD TO FLY UP', zone: 'ZONE', zoneN: 'ZONE {n}', kh_climb: 'Hold to climb',
      dist: 'DIST', zones: 'ZONES', zone0: 'CLAY', zone1: 'MOSS', zone2: 'ICE', zone3: 'SNOW', zone4: 'LAVA', zoneBonus: 'Every 400 m: +100 points', flight: 'FLIGHT', speed: 'SPEED', stars: 'STARS', bonus: 'BONUS' },
  },
});
