import { launch, kenney, loadAudio, steeringOption, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { TRAFFIC } from './highway';
import { attractRoad } from './demo';
import { RACER_THEME } from './theme';
import { warmText } from './fasttext';
import { TRAFFIC_RACER_INTRO } from './intro';

const RC = 'racing/png/';

launch({
  meta: meta as GameMeta,
  background: '#1d2b1a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.image('player', kenney(RC + 'cars/car_red_1.png'));
    for (const k of TRAFFIC) l.image(k, kenney(`${RC}${k.startsWith('motorcycle') ? 'motorcycles' : 'cars'}/${k}.png`));
    l.image('grass', kenney(RC + 'tiles/grass/land_grass11.png'));
    l.image('tree', kenney(RC + 'objects/tree_small.png'));
    l.image('cone', kenney(RC + 'objects/cone_straight.png'));
    l.image('barrel', kenney(RC + 'objects/barrel_red.png'));
    l.image('oil', kenney(RC + 'objects/oil.png'));
    l.image('tires', kenney(RC + 'objects/tires_white.png'));
    l.image('coin', kenney('platformer/png/items/coingold.png'));
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'beep', J + 'general-sounds/simple-bleeps/sfx-sounds-blip2');
    loadAudio(l, 'coin1', J + 'general-sounds/coins/sfx-coin-single2');
    loadAudio(l, 'coin2', J + 'general-sounds/coins/sfx-coin-single4');
    loadAudio(l, 'crash', J + 'explosions/short/sfx-exp-short-hard3');
    loadAudio(l, 'wreck', J + 'explosions/medium-length/sfx-exp-medium8');
    loadAudio(l, 'bump', J + 'general-sounds/impacts/sfx-sounds-impact12');
    loadAudio(l, 'near', J + 'general-sounds/high-pitched-sounds/sfx-sounds-high4');
    loadAudio(l, 'fuel', J + 'general-sounds/positive-sounds/sfx-sounds-powerup14');
    loadAudio(l, 'level', J + 'general-sounds/fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'low', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop1');
    loadAudio(l, 'skid', J + 'movement/vehicles/sfx-vehicle-breaks');
    loadAudio(l, 'empty', J + 'general-sounds/weird-sounds/sfx-sound-shutdown1');
    loadAudio(l, 'engine', J + 'movement/vehicles/sfx-vehicle-carloop2');
    loadAudio(l, 'boost', J + 'movement/portals-and-transitions/sfx-movement-portal3');
  },
  menuDecor(scene) {
    warmText(scene, [[16, true], [18, true], [20, true], [22, true], [26, true], [28, true], [40, true], [44, true], [48, true], [56, true], [72, true], [24, false]]);
    // the live backdrop: a bot drives the real car down the real highway and its traffic (demo.ts)
    attractRoad(scene);
  },
  // the motorway: sign buttons, an asphalt switch track, hazard stripes and cones, the
  // how-to on a blue information sign (theme.ts)
  menuTheme: RACER_THEME,
  // its own boot intro (intro.ts): the red car weaving through traffic, grabbing fuel and boosting
  intro: TRAFFIC_RACER_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_steer' },
    { keys: ['Up W', 'Space'], label: 'kh_boost' },
    { keys: ['Down S'], label: 'kh_brake' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  difficulty: true,
  menuOption: steeringOption,
  scenes: [PlayScene],
  strings: {
    tr: {
      level: 'SEVİYE', near: 'KIL PAYI!', fuel: 'BENZİN', fuelUp: '+BENZİN', lowFuel: 'BENZİN AZ!', outOfFuel: 'BENZİN BİTTİ!', crash: 'KAZA!',
      kmh: 'KM/SA', km: 'KM', oil: 'YAĞ!', go: 'GAZLA!', combo: 'KOMBO',
      kh_steer: 'Direksiyon', kh_boost: 'Turbo', kh_brake: 'Fren', nextLevel: 'SONRAKİ SEVİYE',
    },
    en: {
      level: 'LEVEL', near: 'NEAR MISS!', fuel: 'FUEL', fuelUp: '+FUEL', lowFuel: 'LOW FUEL!', outOfFuel: 'OUT OF FUEL!', crash: 'CRASH!',
      kmh: 'KM/H', km: 'KM', oil: 'OIL!', go: 'GO!', combo: 'COMBO',
      kh_steer: 'Steer', kh_boost: 'Boost', kh_brake: 'Brake', nextLevel: 'NEXT LEVEL',
    },
  },
});
