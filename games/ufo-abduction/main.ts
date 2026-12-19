import { launch, kenney, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { ANIMALS } from './field';
import { ufoDemo } from './demo';
import { UFO_THEME } from './theme';
import { UFO_INTRO } from './intro';

const UFO = 'alien-ufo/png/';

launch({
  meta: meta as GameMeta,
  background: '#120f2b',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.image('ufo0', kenney(UFO + 'shipgreen.png'));
    l.image('ufo1', kenney(UFO + 'shipgreen_damage1.png'));
    l.image('ufo2', kenney(UFO + 'shipgreen_damage2.png'));
    l.image('boom', kenney(UFO + 'laserpink_burst.png'));
    l.image('gburst', kenney(UFO + 'lasergreen_groundburst.png'));
    for (const a of ANIMALS) l.image('an-' + a.k, kenney(`animals/png/round/${a.k}.png`));
    for (const n of [1, 2, 3]) l.image('plane' + n, kenney(`tappy-plane/png/planes/planered${n}.png`));
    l.image('puff', kenney('tappy-plane/png/puffsmall.png'));
    l.image('grass', kenney('platformer/png/ground/grass/grassmid.png'));
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'beam', J + 'weapons/lasers/sfx-wpn-laser3');
    loadAudio(l, 'grab', J + 'general-sounds/positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'golden', J + 'general-sounds/coins/sfx-coin-cluster1');
    loadAudio(l, 'combo', J + 'general-sounds/positive-sounds/sfx-sounds-powerup6');
    loadAudio(l, 'launch', J + 'weapons/grenade-whistles/sfx-wpn-missilelaunch');
    loadAudio(l, 'warn', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop7');
    loadAudio(l, 'warnplane', J + 'general-sounds/weird-sounds/sfx-sound-nagger1');
    loadAudio(l, 'jet', J + 'movement/vehicles/sfx-vehicle-plainloop');
    loadAudio(l, 'boom', J + 'explosions/shortest/sfx-exp-shortest-hard1');
    loadAudio(l, 'fizzle', J + 'explosions/shortest/sfx-exp-shortest-soft5');
    loadAudio(l, 'hurt', J + 'general-sounds/negative-sounds/sfx-sounds-damage1');
    loadAudio(l, 'die', J + 'explosions/long/sfx-exp-long1');
    loadAudio(l, 'bonk', J + 'movement/jumping-and-landing/sfx-movement-jump9-landing');
    loadAudio(l, 'overheat', J + 'general-sounds/weird-sounds/sfx-sound-vaporizing');
    loadAudio(l, 'ready', J + 'general-sounds/pause-sounds/sfx-sounds-pause3-in');
    loadSfx(l, 'level', 'jingles/audio/8-bit_jingles/jingles_nes05');
  },
  // the attract mode: a bot flies the saucer behind the menu (demo.ts)
  menuDecor: ufoDemo,
  menuTheme: UFO_THEME,
  // its own boot intro (intro.ts): the saucer beaming up a giggling cow
  intro: UFO_INTRO,
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_fly' },
    { keys: ['Space', 'Z'], label: 'kh_beam' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { energy: 'ENERJİ', levelUp: 'SEVİYE {n}', overheat: 'AŞIRI ISINDI!', goal: 'Hedef: {n} hayvan', repaired: 'ONARILDI +1', caught: 'KAÇIRILAN', kh_fly: 'Daireyi uçur', kh_beam: 'Işın (basılı tut)', points: 'PUANLAR', golden: 'Altın: ×3 puan' },
    en: { energy: 'ENERGY', levelUp: 'LEVEL {n}', overheat: 'OVERHEATED!', goal: 'Goal: {n} animals', repaired: 'REPAIRED +1', caught: 'CAUGHT', kh_fly: 'Fly the saucer', kh_beam: 'Beam (hold)', points: 'POINTS', golden: 'Golden: ×3 points' },
  },
});
