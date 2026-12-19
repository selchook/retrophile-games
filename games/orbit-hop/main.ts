import { launch, loadAudio, kenney, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractOrbit } from './demo';
import { ORBIT_THEME } from './theme';
import { ORBIT_INTRO } from './intro';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#070614',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.image('oh-ship', kenney('space-shooter/png/playership1_blue.png'));
    l.image('oh-meteor1', kenney('space-shooter/png/meteors/meteorbrown_big1.png'));
    l.image('oh-meteor2', kenney('space-shooter/png/meteors/meteorgrey_big3.png'));
    loadAudio(l, 'launch', J + 'weapons/lasers/sfx-wpn-laser4');
    loadAudio(l, 'catch', J + 'general-sounds/positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'star', J + 'general-sounds/coins/sfx-coin-double4');
    loadAudio(l, 'level', J + 'general-sounds/fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'alarm', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop5');
    loadAudio(l, 'warn', J + 'general-sounds/simple-bleeps/sfx-sounds-blip9');
    loadAudio(l, 'boom', J + 'explosions/short/sfx-exp-short-hard4');
    loadAudio(l, 'lost', J + 'movement/falling-sounds/sfx-sounds-falling3');
  },
  // the live backdrop: a bot hops the real ship from planet to planet (demo.ts)
  menuDecor: attractOrbit,
  // a little solar system: planet-pill buttons, a dotted-orbit frame, the night-sky how-to card (theme.ts)
  menuTheme: ORBIT_THEME,
  // its own boot intro (intro.ts): the ship hops from the blue planet's orbit to the ringed one, then the logo
  intro: ORBIT_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Space', 'Up', 'W'], label: 'kh_launch' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      hint: 'Fırlamak için dokun ya da Boşluk tuşuna bas', planets: 'GEZEGEN', perfect: 'KUSURSUZ!', skip: 'ÇİFT ATLAYIŞ!', skip3: 'ÜÇLÜ ATLAYIŞ!', skipN: 'MEGA ATLAYIŞ! ×{n}',
      lost: 'UZAYDA KAYBOLDUN!', burned: 'YÖRÜNGE ÇÖKTÜ!', comet: 'KUYRUKLU YILDIZ!', kh_launch: 'Yörüngeden fırla',
      orbitSpeed: 'Yörünge hızı', comets: 'Kuyruklu yıldızlar', cometsOn: 'VAR', cometsOff: '{n}. seviyede', log: 'UÇUŞ KAYDI', starsLog: 'Yıldız', perfectLog: 'Kusursuz', hopLog: 'Rekor atlayış',
    },
    en: {
      hint: 'Tap or press Space to launch', planets: 'PLANETS', perfect: 'PERFECT!', skip: 'DOUBLE HOP!', skip3: 'TRIPLE HOP!', skipN: 'MEGA HOP! ×{n}',
      lost: 'LOST IN SPACE!', burned: 'ORBIT COLLAPSED!', comet: 'COMET HIT!', kh_launch: 'Launch off the orbit',
      orbitSpeed: 'Orbit speed', comets: 'Comets', cometsOn: 'ON', cometsOff: 'level {n}', log: 'FLIGHT LOG', starsLog: 'Stars', perfectLog: 'Perfect', hopLog: 'Longest hop',
    },
  },
});
