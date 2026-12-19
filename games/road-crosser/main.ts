import { launch, kenney, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractRoad } from './demo';
import { ROAD_THEME } from './theme';
import { ROAD_INTRO } from './intro';

const CARS = 'racing/png/cars/';

launch({
  meta: meta as GameMeta,
  background: '#16331d',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.image('frog', kenney('animals/png/round/frog.png'));
    l.image('hippo', kenney('animals/png/round/hippo.png'));
    l.image('chick', kenney('animals/png/round/chick.png'));
    l.image('tree', kenney('racing/png/objects/tree_small.png'));
    for (const c of ['black', 'blue', 'green', 'red', 'yellow']) {
      l.image(`car-${c}`, kenney(`${CARS}car_${c}_small_1.png`));
      l.image(`car2-${c}`, kenney(`${CARS}car_${c}_small_3.png`));
      l.image(`truck-${c}`, kenney(`${CARS}car_${c}_5.png`));
    }
    for (const c of ['blue', 'yellow', 'red']) l.image(`moto-${c}`, kenney(`racing/png/motorcycles/motorcycle_${c}.png`));
    const J = 'oga/junkala-sfx/';
    const M = J + 'movement/jumping-and-landing/';
    loadAudio(l, 'hop', M + 'sfx-movement-jump10');
    loadAudio(l, 'hop2', M + 'sfx-movement-jump5');
    loadAudio(l, 'log', M + 'sfx-movement-jump10-landing');
    loadAudio(l, 'whoosh', J + 'weapons/melee/sfx-wpn-sword1');
    loadAudio(l, 'splat', J + 'explosions/shortest/sfx-exp-shortest-hard8');
    loadAudio(l, 'splash', J + 'explosions/short/sfx-exp-short-soft2');
    loadAudio(l, 'bonk', J + 'general-sounds/impacts/sfx-sounds-impact12');
    loadAudio(l, 'timeout', J + 'general-sounds/negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'home', J + 'general-sounds/positive-sounds/sfx-sounds-powerup13');
    loadAudio(l, 'bonus', J + 'general-sounds/coins/sfx-coin-cluster5');
    loadAudio(l, 'chick', J + 'general-sounds/high-pitched-sounds/sfx-sounds-high2');
    loadSfx(l, 'level', 'jingles/audio/8-bit_jingles/jingles_nes03');
    loadAudio(l, 'tick', J + 'general-sounds/high-pitched-sounds/sfx-sounds-high1');
    loadAudio(l, 'honk', J + 'general-sounds/alarms/alarms/sfx-alarm-loop6');
  },
  // the live backdrop: a bot hops the frog through the real traffic and river (demo.ts)
  menuDecor: attractRoad,
  // a roadside arcade cabinet: pixel road-sign buttons, a zebra-crossing frame, the asphalt how-to card (theme.ts)
  menuTheme: ROAD_THEME,
  // its own boot intro (intro.ts): the frog hops the road and rides a log home
  intro: ROAD_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_hop' },
    { keys: ['Space'], label: 'kh_forward' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { home: 'YUVA!', rescue: 'CİVCİV KURTARILDI!', timeUp: 'SÜRE BİTTİ!', fastTraffic: 'TRAFİK HIZLANDI!', kh_hop: 'Zıpla', kh_forward: 'İleri zıpla', homes: 'YUVALAR' },
    en: { home: 'HOME!', rescue: 'CHICK RESCUED!', timeUp: "TIME'S UP!", fastTraffic: 'TRAFFIC SPEEDS UP!', kh_hop: 'Hop', kh_forward: 'Hop forward', homes: 'HOMES' },
  },
});
