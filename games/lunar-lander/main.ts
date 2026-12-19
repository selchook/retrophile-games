import { launch, kenney, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { lunarDemo } from './demo';
import { LANDER_THEME } from './theme';
import { LANDER_INTRO } from './intro';

const SS = 'space-shooter/png/';

launch({
  meta: meta as GameMeta,
  background: '#05050c',
  preload(scene) {
    const l = scene.load;
    l.image('flame', kenney(SS + 'effects/fire13.png'));
    l.image('star', kenney(SS + 'effects/star1.png'));
    l.image('planet', kenney(SS + 'meteors/meteorgrey_big4.png'));
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'thrust', J + 'movement/vehicles/sfx-vehicle-plainloop');
    loadAudio(l, 'boom', J + 'explosions/medium-length/sfx-exp-medium3');
    loadSfx(l, 'crash', 'sfx-impact/audio/impactmetal_heavy_003');
    loadAudio(l, 'land', J + 'general-sounds/positive-sounds/sfx-sounds-powerup13');
    loadAudio(l, 'perfect', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'refuel', J + 'general-sounds/coins/sfx-coin-cluster3');
    loadAudio(l, 'warn', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop6');
    loadAudio(l, 'empty', J + 'weapons/out-of-ammo/sfx-wpn-noammo3');
    loadAudio(l, 'touch', J + 'movement/jumping-and-landing/sfx-movement-jump17-landing');
    loadAudio(l, 'ready', J + 'movement/portals-and-transitions/sfx-movement-portal5');
  },
  // the attract mode: an autopilot lands the real module behind the menu (demo.ts)
  menuDecor: lunarDemo,
  menuTheme: LANDER_THEME,
  // its own boot intro (intro.ts): the module burns down to a soft landing on the lit pad
  intro: LANDER_INTRO,
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_rotate' },
    { keys: ['Up', 'Space'], label: 'kh_thrust' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      fuel: 'YAKIT', hspeed: 'YATAY', vspeed: 'DİKEY', landed: 'İNİŞ BAŞARILI!', perfect: 'MÜKEMMEL!', crashed: 'KAZA!',
      tooFast: 'ÇOK HIZLI', tilted: 'EĞİK', noPad: 'PİST DEĞİL', lowFuel: 'YAKIT AZ!', noFuel: 'YAKIT BİTTİ', wind: 'RÜZGAR', fuelBonus: 'YAKIT',
      kh_rotate: 'Modülü döndür', kh_thrust: 'Motoru ateşle',
    },
    en: {
      fuel: 'FUEL', hspeed: 'H-SPEED', vspeed: 'V-SPEED', landed: 'TOUCHDOWN!', perfect: 'PERFECT!', crashed: 'CRASHED!',
      tooFast: 'TOO FAST', tilted: 'TILTED', noPad: 'NOT A PAD', lowFuel: 'LOW FUEL!', noFuel: 'OUT OF FUEL', wind: 'WIND', fuelBonus: 'FUEL',
      kh_rotate: 'Rotate the module', kh_thrust: 'Fire the engine',
    },
  },
});
