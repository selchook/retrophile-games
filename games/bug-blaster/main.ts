import { launch, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { bugDemo } from './demo';
import { BUG_THEME } from './theme';
import { BUG_BLASTER_INTRO } from './intro';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  difficulty: true,
  background: '#07060f',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    loadAudio(l, 'shoot1', J + 'weapons/lasers/sfx-wpn-laser8');
    loadAudio(l, 'shoot2', J + 'weapons/lasers/sfx-wpn-laser2');
    loadAudio(l, 'hit1', J + 'general-sounds/simple-damage-sounds/sfx-damage-hit2');
    loadAudio(l, 'hit2', J + 'general-sounds/simple-damage-sounds/sfx-damage-hit6');
    loadAudio(l, 'hit3', J + 'general-sounds/simple-damage-sounds/sfx-damage-hit9');
    loadAudio(l, 'head', J + 'explosions/shortest/sfx-exp-shortest-hard5');
    loadAudio(l, 'mush1', J + 'general-sounds/impacts/sfx-sounds-impact3');
    loadAudio(l, 'mush2', J + 'general-sounds/impacts/sfx-sounds-impact4');
    loadAudio(l, 'spider', J + 'death-screams/alien/sfx-deathscream-alien3');
    loadAudio(l, 'spiderIn', J + 'general-sounds/interactions/sfx-sounds-interaction5');
    loadAudio(l, 'flea', J + 'movement/falling-sounds/sfx-sounds-falling5');
    loadAudio(l, 'fleaKill', J + 'death-screams/alien/sfx-deathscream-alien6');
    loadAudio(l, 'die', J + 'explosions/short/sfx-exp-short-hard6');
    loadAudio(l, 'death', J + 'explosions/medium-length/sfx-exp-medium10');
    loadAudio(l, 'low', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop5');
    loadAudio(l, 'clear', J + 'general-sounds/fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'oneup', J + 'general-sounds/positive-sounds/sfx-sounds-powerup12');
    loadAudio(l, 'repair', J + 'general-sounds/coins/sfx-coin-single3');
  },
  // the attract mode: a bot plays the real game behind the menu (demo.ts)
  menuDecor: bugDemo,
  menuTheme: BUG_THEME,
  // its own boot intro (intro.ts): the wand splits the centipede, pops its head and zaps the spider
  intro: BUG_BLASTER_INTRO,
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_move' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { oneUp: '+1 CAN', waveN: 'DALGA {n}', repair: 'ONARIM', kh_move: 'Nişancıyı yönet (ateş otomatik)' },
    en: { oneUp: '1UP!', waveN: 'WAVE {n}', repair: 'REPAIR', kh_move: 'Move the wand (fires by itself)' },
  },
});
