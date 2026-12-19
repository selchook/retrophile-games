import { launch, kenney, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { arenaDemo } from './demo';
import { ARENA_THEME } from './theme';
import { TANK_INTRO } from './intro';

const T = 'tanks/png/';
const SS = 'space-shooter/png/';

launch({
  meta: meta as GameMeta,
  background: '#2a2416',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    for (const c of ['blue', 'green', 'red', 'black', 'beige']) {
      l.image(`tank-${c}`, kenney(`${T}tanks/tank${c}.png`));
      l.image(`barrel-${c}`, kenney(`${T}tanks/barrel${c}.png`));
    }
    l.image('bullet-p', kenney(T + 'bullets/bulletblue.png'));
    l.image('bullet-e', kenney(T + 'bullets/bulletred.png'));
    l.image('ground', kenney(T + 'environment/sand.png'));
    l.image('dirt', kenney(T + 'environment/dirt.png'));
    l.image('tracks', kenney(T + 'tanks/trackssmall.png'));
    l.image('sandbag', kenney(T + 'obstacles/sandbagbrown.png'));
    l.image('barrel-red', kenney(T + 'obstacles/barrelred_up.png'));
    l.image('oil', kenney(T + 'obstacles/oil.png'));
    l.image('tree', kenney(T + 'environment/treesmall.png'));
    l.image('crate', kenney('sokoban/png/default_size/crates/crate_02.png'));
    for (let i = 0; i < 6; i++) l.image(`smoke${i}`, kenney(`${T}smoke/smokeorange${i}.png`));
    l.image('smokeg', kenney(T + 'smoke/smokegrey2.png'));
    l.image('pu-rapid', kenney(SS + 'power-ups/powerupred_bolt.png'));
    l.image('pu-triple', kenney(SS + 'power-ups/powerupyellow_star.png'));
    l.image('pu-shield', kenney(SS + 'power-ups/powerupblue_shield.png'));
    l.image('pu-repair', kenney(SS + 'power-ups/pill_green.png'));
    l.image('shield', kenney(SS + 'effects/shield2.png'));
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'fire', J + 'weapons/cannon/sfx-wpn-cannon4');
    loadAudio(l, 'efire', J + 'weapons/single-shot-sounds/sfx-weapon-singleshot3');
    loadAudio(l, 'boom1', J + 'explosions/short/sfx-exp-short-hard2');
    loadAudio(l, 'boom2', J + 'explosions/short/sfx-exp-short-hard4');
    loadAudio(l, 'boom3', J + 'explosions/short/sfx-exp-short-hard12');
    loadAudio(l, 'pop', J + 'explosions/shortest/sfx-exp-shortest-soft7');
    loadAudio(l, 'die', J + 'explosions/medium-length/sfx-exp-medium1');
    loadAudio(l, 'clang1', J + 'general-sounds/simple-damage-sounds/sfx-damage-hit10');
    loadAudio(l, 'clang2', J + 'general-sounds/simple-damage-sounds/sfx-damage-hit7');
    loadAudio(l, 'thud', J + 'general-sounds/impacts/sfx-sounds-impact3');
    loadAudio(l, 'wood', J + 'general-sounds/impacts/sfx-sounds-impact8');
    loadAudio(l, 'crate', J + 'general-sounds/impacts/sfx-sounds-impact11');
    loadAudio(l, 'shieldhit', J + 'general-sounds/impacts/sfx-sounds-impact13');
    loadAudio(l, 'power', J + 'general-sounds/positive-sounds/sfx-sounds-powerup13');
    loadAudio(l, 'repair', J + 'general-sounds/positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'hurt', J + 'general-sounds/negative-sounds/sfx-sounds-damage3');
    loadAudio(l, 'lowhp', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop6');
    loadAudio(l, 'wave', J + 'general-sounds/alarms/alarms/sfx-alarm-loop5');
    loadAudio(l, 'clear', J + 'general-sounds/fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'perfect', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
  },
  // the attract mode: a bot drives the blue tank against a wave in the real arena (demo.ts)
  menuDecor: arenaDemo,
  // a desert war-games cabinet: armour-plate keys, a tread frame, the how-to on a map board (theme.ts)
  menuTheme: ARENA_THEME,
  // its own boot intro (intro.ts): a barrel shelled, the red tank sent spinning, a star scooped up
  intro: TANK_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_drive' },
    { keys: ['Space', 'Z'], label: 'kh_fire' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { perfect: 'KUSURSUZ!', waveClear: 'DALGA TAMAM', rapid: 'HIZLI ATIŞ', triple: 'ÜÇLÜ ATIŞ', shieldOn: 'KALKAN', repair: 'TAMİR', kh_drive: 'Tankı sür', kh_fire: 'Ateş et (namlu kilitlenir)' },
    en: { perfect: 'PERFECT!', waveClear: 'WAVE CLEAR', rapid: 'RAPID FIRE', triple: 'TRIPLE SHOT', shieldOn: 'SHIELD', repair: 'REPAIR', kh_drive: 'Drive', kh_fire: 'Fire (the turret locks on)' },
  },
});
