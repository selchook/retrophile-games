import { launch, kenney, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { pongDemo } from './demo';
import { PONG_THEME } from './theme';
import { PONG_INTRO } from './intro';

const P = 'puzzle2/png/';

launch({
  meta: meta as GameMeta,
  background: '#07041a',
  physics: 'none',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    l.image('paddle-me', kenney(P + 'paddles/paddle_05.png'));
    l.image('paddle-ai', kenney(P + 'paddles/paddle_01.png'));
    l.image('ball', kenney(P + 'balls/yellow/ballyellow_04.png'));
    l.image('glow', kenney(P + 'particles_white/particlewhite_4.png'));
    l.image('spark', kenney(P + 'particles_white/particlewhite_7.png'));
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'hit', J + 'simple-bleeps/sfx-sounds-blip9');
    loadAudio(l, 'hit2', J + 'simple-bleeps/sfx-sounds-blip4');
    loadAudio(l, 'wall', J + 'menu-sounds/sfx-menu-move1');
    loadAudio(l, 'goal', J + 'positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'miss', J + 'simple-damage-sounds/sfx-damage-hit2');
    loadAudio(l, 'serve', 'oga/junkala-sfx/movement/jumping-and-landing/sfx-movement-jump12');
    loadAudio(l, 'match', J + 'fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative2');
  },
  // the attract mode: two CPU paddles rally on the real table behind the menu (demo.ts)
  menuDecor: pongDemo,
  menuTheme: PONG_THEME,
  // its own boot intro (intro.ts): an angled return that beats the CPU
  intro: PONG_INTRO,
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_move' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { round: 'TUR', you: 'SEN', cpu: 'RAKİP', youPoint: 'SAYI!', cpuPoint: 'KAÇTI!', matchWon: 'MAÇI KAZANDIN!', rally: 'RALLİ', spin: 'FALSO!', champion: 'ŞAMPİYON!', firstTo: 'İLK 7', kh_move: 'Raketi kaydır' },
    en: { round: 'ROUND', you: 'YOU', cpu: 'CPU', youPoint: 'POINT!', cpuPoint: 'MISSED!', matchWon: 'MATCH WON!', rally: 'RALLY', spin: 'SPIN!', champion: 'CHAMPION!', firstTo: 'FIRST TO 7', kh_move: 'Slide the paddle' },
  },
});
