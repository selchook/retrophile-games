import { launch, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractTower } from './demo';
import { TOWER_THEME } from './theme';
import { TOWER_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#1b1830',
  physics: 'none',
  // rewarded continue: one more life after the tower falls (core ads, only while the platform has ads on)
  ads: { continue: (play) => (play as PlayScene).revive() },
  preload(scene) {
    const l = scene.load;
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'place1', J + 'movement/jumping-and-landing/sfx-movement-jump13-landing');
    loadAudio(l, 'place2', J + 'movement/jumping-and-landing/sfx-movement-jump16-landing');
    loadAudio(l, 'place3', J + 'movement/jumping-and-landing/sfx-movement-jump17-landing');
    loadAudio(l, 'cut', J + 'weapons/melee/sfx-wpn-sword1');
    loadAudio(l, 'perfect', J + 'general-sounds/coins/sfx-coin-single4');
    loadAudio(l, 'grow', J + 'general-sounds/positive-sounds/sfx-sounds-powerup5');
    loadAudio(l, 'miss', J + 'movement/falling-sounds/sfx-sounds-falling11');
    loadAudio(l, 'crash', J + 'explosions/shortest/sfx-exp-shortest-hard7');
    loadAudio(l, 'level', J + 'general-sounds/fanfares/sfx-sounds-fanfare3');
  },
  // the live backdrop: a bot stacks the real tower behind the menu (demo.ts)
  menuDecor: attractTower,
  // a rainbow tower in a sunset sky: block buttons, a brick frame, the sky how-to card (theme.ts)
  menuTheme: TOWER_THEME,
  // its own boot intro (intro.ts): an overhang sliced off, then a perfect drop on the rainbow tower, then the logo
  intro: TOWER_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Space', 'Enter'], label: 'kh_drop' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { perfect: 'KUSURSUZ!', grow: 'BÜYÜDÜ!', floor: 'KAT', tapDrop: 'Bırakmak için dokun', down: 'KULE YIKILDI!', kh_drop: 'Bloğu bırak',
      // the landscape side panels (panels.ts)
      nextLevel: 'Sonraki seviye', slideSpeed: 'Kayma hızı', rhythm: 'Ritim', rhythmSteady: 'SABİT', rhythmRandom: 'DEĞİŞKEN',
      randomFrom: '{n}. seviyeden itibaren değişir', streak: 'SERİ', regrowHint: 'Üst üste 3 kusursuz bırakış bloğu büyütür',
      blockWidth: 'Blok eni', bestStreak: 'En iyi seri' },
    en: { perfect: 'PERFECT!', grow: 'REGROW!', floor: 'FLOOR', tapDrop: 'Tap to drop', down: 'TOWER DOWN!', kh_drop: 'Drop the block',
      nextLevel: 'Next level', slideSpeed: 'Slider speed', rhythm: 'Rhythm', rhythmSteady: 'STEADY', rhythmRandom: 'RANDOM',
      randomFrom: 'random from level {n}', streak: 'STREAK', regrowHint: '3 perfect drops in a row regrow the block',
      blockWidth: 'Block width', bestStreak: 'Best streak' },
  },
});
