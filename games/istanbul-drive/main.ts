import { launch, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { loadStuff } from './stuff';
import { loadCar } from './carview';
import { CAR_IDS } from './cars';

launch({
  meta: meta as GameMeta,
  background: '#0e0d12',
  preload(scene) {
    loadStuff(scene.load); for (const id of CAR_IDS) loadCar(scene.load, id);
    loadSfx(scene.load, 'blip', 'sfx-digital/audio/pepsound1');
  },
  // Keyboard controls as key caps on desktop (required in 3D games, src/core/key-help.ts): the
  // menu's HOW TO PLAY box and the pause strip show them; PlayScene calls showKeyHelp(this) once
  // play starts. Labels are string keys (TR + EN); kh_pause is a core string.
  // keyHelp: [
  //   { keys: ['A D', 'Left Right'], label: 'kh_move' },
  //   { keys: ['Space'], label: 'kh_jump' },
  //   { keys: ['Esc'], label: 'kh_pause' },
  // ],
  scenes: [PlayScene],
  strings: { tr: {}, en: {} },
});
