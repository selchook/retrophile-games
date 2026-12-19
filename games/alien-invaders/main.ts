import { launch, kenney, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { invadersDemo } from './demo';
import { INVADERS_THEME } from './theme';
import { INVADERS_INTRO } from './intro';

const SS = 'space-shooter/png/';
const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  difficulty: true,
  background: '#090814',
  preload(scene) {
    const l = scene.load;
    l.image('player', kenney(SS + 'playership3_green.png'));
    l.image('life', kenney(SS + 'ui/playerlife3_green.png'));
    l.image('shot', kenney(SS + 'lasers/laserblue01.png'));
    l.image('bomb', kenney(SS + 'lasers/laserred08.png'));
    l.image('star', kenney(SS + 'effects/star1.png'));
    // engine flames (tip pointing down) that follow the ship's bank
    l.image('flame1', kenney(SS + 'effects/fire14.png'));
    l.image('flame2', kenney(SS + 'effects/fire15.png'));
    for (const k of ['red1', 'red5', 'blue3', 'blue2', 'green2', 'green3']) l.image('alien-' + k, kenney(`${SS}enemies/enemy${k}.png`));
    l.image('mystery', kenney('alien-ufo/png/shippink.png'));
    loadAudio(l, 'shoot1', J + 'weapons/lasers/sfx-wpn-laser8');
    loadAudio(l, 'shoot2', J + 'weapons/lasers/sfx-wpn-laser2');
    loadAudio(l, 'kill1', J + 'explosions/shortest/sfx-exp-shortest-hard2');
    loadAudio(l, 'kill2', J + 'explosions/shortest/sfx-exp-shortest-hard9');
    loadAudio(l, 'kill3', J + 'explosions/shortest/sfx-exp-shortest-soft7');
    loadAudio(l, 'bomb', J + 'weapons/lasers/sfx-wpn-laser10');
    loadAudio(l, 'chip', J + 'general-sounds/simple-damage-sounds/sfx-damage-hit3');
    loadAudio(l, 'hurt', J + 'explosions/short/sfx-exp-short-hard4');
    loadAudio(l, 'death', J + 'explosions/medium-length/sfx-exp-medium3');
    loadAudio(l, 'low', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop5');
    loadSfx(l, 'march', 'sfx-digital/audio/tone1');
    loadAudio(l, 'ufo', J + 'general-sounds/alarms/alarms/sfx-alarm-loop4');
    loadAudio(l, 'ufo-kill', J + 'explosions/short/sfx-exp-short-hard1');
    loadAudio(l, 'ufo-coins', J + 'general-sounds/coins/sfx-coin-cluster3');
    loadAudio(l, 'clink', J + 'general-sounds/impacts/sfx-sounds-impact5');
    loadAudio(l, 'level', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
  },
  // the attract mode: a bot plays the real playfield behind the menu (demo.ts)
  menuDecor: invadersDemo,
  menuTheme: INVADERS_THEME,
  // its own boot intro (intro.ts): the fleet marching, a watcher popped, the bounty ship tagged
  intro: INVADERS_INTRO,
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_move' },
    { keys: ['Space', 'Z'], label: 'kh_fire' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { invaded: 'İSTİLA EDİLDİ!', mystery: 'ÖDÜL GEMİSİ!', bounty: 'ÖDÜL', oneUp: '+1 CAN', kh_move: 'Gemiyi kaydır', kh_fire: 'Ateş et' },
    en: { invaded: 'INVADED!', mystery: 'BOUNTY SHIP!', bounty: 'BOUNTY', oneUp: '1UP!', kh_move: 'Slide the ship', kh_fire: 'Fire' },
  },
});
