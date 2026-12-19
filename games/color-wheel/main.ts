import { launch, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractWheel } from './demo';
import { WHEEL_THEME } from './theme';
import { WHEEL_INTRO } from './intro';

const J = 'oga/junkala-sfx/general-sounds/';

launch({
  meta: meta as GameMeta,
  background: '#15112a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    loadAudio(l, 'turn', J + 'menu-sounds/sfx-menu-move3');
    loadAudio(l, 'hit', J + 'coins/sfx-coin-single2');
    loadAudio(l, 'rainbow', J + 'coins/sfx-coin-double4');
    loadAudio(l, 'combo', J + 'positive-sounds/sfx-sounds-powerup4');
    loadAudio(l, 'newcol', J + 'positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'wave', J + 'simple-bleeps/sfx-sounds-blip6');
    loadAudio(l, 'clear', J + 'fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'wrong', J + 'negative-sounds/sfx-sounds-damage2');
    loadSfx(l, 'shatter', 'sfx-impact/audio/impactglass_heavy_001');
  },
  // the live backdrop: a bot plays the real waves behind the menu (demo.ts)
  menuDecor: attractWheel,
  // the wheel in a storm of dots: ring-segment buttons, a frame of incoming dots (theme.ts)
  menuTheme: WHEEL_THEME,
  // its own boot intro (intro.ts): the ring snapping round to catch its dots
  intro: WHEEL_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left', 'A'], label: 'kh_left' },
    { keys: ['Right', 'D'], label: 'kh_right' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      hint: 'Sol / sağ yarıya dokun, sürükle ya da ok tuşlarını kullan',
      hintKeys: 'Çarkı sol / sağ ok tuşlarıyla çevir',
      kh_left: 'Çarkı sola çevir', kh_right: 'Çarkı sağa çevir',
      wrong: 'YANLIŞ RENK!', newColour: 'YENİ RENK!', waveClear: 'DALGA TAMAM',
      streak: 'SERİ', streakHint: 'Art arda her 5 isabette çarpan bir artar (en çok x8).', bestStreak: 'EN UZUN SERİ',
      colours: 'RENKLER', coloursHint: 'Her nokta kendi rengine çarpmalı. 4. ve 7. dalgada çarka yeni renk eklenir.',
    },
    en: {
      hint: 'Tap the left / right half, drag or use the arrow keys',
      hintKeys: 'Turn the wheel with Left / Right',
      kh_left: 'Turn the wheel left', kh_right: 'Turn the wheel right',
      wrong: 'WRONG COLOUR!', newColour: 'NEW COLOUR!', waveClear: 'WAVE CLEAR',
      streak: 'STREAK', streakHint: 'Every 5 hits in a row raise the multiplier by one (up to x8).', bestStreak: 'BEST STREAK',
      colours: 'COLOURS', coloursHint: 'Every dot must hit its own colour. The wheel gains a colour at waves 4 and 7.',
    },
  },
});
