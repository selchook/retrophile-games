import { launch, loadAudio, kenney, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { defenderDemo } from './demo';
import { DEFENDER_THEME } from './theme';
import { DEFENDER_INTRO } from './intro';

const SS = 'space-shooter/png/';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  difficulty: true,
  background: '#0a0718',
  preload(scene) {
    const l = scene.load;
    l.image('crosshair', kenney('shooting-gallery/png/hud/crosshair_white_large.png'));
    l.image('marker', kenney(SS + 'lasers/laserblue10.png'));
    l.image('turret', kenney(SS + 'parts/turretbase_big.png'));
    l.image('gun', kenney(SS + 'parts/gun09.png'));
    l.image('star', kenney(SS + 'effects/star1.png'));
    l.image('warhead', kenney(SS + 'lasers/laserred08.png'));
    loadAudio(l, 'launch', J + 'weapons/grenade-whistles/sfx-wpn-missilelaunch');
    loadAudio(l, 'boom1', J + 'explosions/shortest/sfx-exp-shortest-soft1');
    loadAudio(l, 'boom2', J + 'explosions/shortest/sfx-exp-shortest-soft2');
    loadAudio(l, 'boom3', J + 'explosions/shortest/sfx-exp-shortest-soft6');
    loadAudio(l, 'pop', J + 'general-sounds/simple-damage-sounds/sfx-damage-hit7');
    loadAudio(l, 'combo', J + 'general-sounds/positive-sounds/sfx-sounds-powerup6');
    loadAudio(l, 'impact', J + 'explosions/short/sfx-exp-short-hard2');
    loadAudio(l, 'ruin', J + 'explosions/medium-length/sfx-exp-medium5');
    loadAudio(l, 'fallen', J + 'explosions/long/sfx-exp-long2');
    loadAudio(l, 'low', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop5');
    loadAudio(l, 'empty', J + 'weapons/out-of-ammo/sfx-wpn-noammo1');
    loadAudio(l, 'tally', J + 'general-sounds/coins/sfx-coin-single4');
    loadAudio(l, 'tallyCity', J + 'general-sounds/coins/sfx-coin-double6');
    loadAudio(l, 'clear', J + 'general-sounds/fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'wave', J + 'general-sounds/alarms/alarms/sfx-alarm-loop1');
    loadAudio(l, 'bonus', J + 'general-sounds/positive-sounds/sfx-sounds-powerup16');
    loadAudio(l, 'split', J + 'weapons/lasers/sfx-wpn-laser4');
  },
  // the attract mode: a bot defends the cities behind the menu (demo.ts)
  menuDecor: defenderDemo,
  menuTheme: DEFENDER_THEME,
  // its own boot intro (intro.ts): interceptors burst the warheads over the cities, then the logo
  intro: DEFENDER_INTRO,
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_aim' },
    { keys: ['Space', 'Z'], label: 'kh_fire' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { cities: 'ŞEHİR', ammo: 'MERMİ', bonusCity: 'BONUS ŞEHİR!', out: 'BİTTİ', low: 'AZ', fallen: 'ŞEHİRLER DÜŞTÜ', kh_aim: 'Nişangâhı taşı', kh_fire: 'Önleyici füze at' },
    en: { cities: 'CITIES', ammo: 'AMMO', bonusCity: 'BONUS CITY!', out: 'OUT', low: 'LOW', fallen: 'CITIES FALLEN', kh_aim: 'Move the crosshair', kh_fire: 'Launch an interceptor' },
  },
});
