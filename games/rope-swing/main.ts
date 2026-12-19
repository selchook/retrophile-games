import { launch, kenney, loadAudio, loadCharacter, Phaser, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractCave } from './demo';
import { ROPE_THEME } from './theme';
import { ROPE_SWING_INTRO } from './intro';

const J = 'oga/junkala-sfx/';
const M = J + 'movement/jumping-and-landing/';
const G = J + 'general-sounds/';

launch({
  meta: meta as GameMeta,
  background: '#1d2a3a',
  pixelArt: true,
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.spritesheet('pp', kenney('pixel-platformer/tilemap/tilemap_packed.png'), { frameWidth: 21, frameHeight: 21 });
    l.spritesheet('ppbg', kenney('pixel-platformer/backgrounds/backgrounds.png'), { frameWidth: 231, frameHeight: 63 });
    // The player's chosen character. The game samples nearest (pixelArt); the character is smooth
    // vector art scaled down, so its textures keep linear filtering.
    const poses = ['stand', 'jump', 'fall', 'walk1', 'walk2', 'hit', 'hang'] as const;
    loadCharacter(l, { poses });
    l.once('complete', () => {
      for (const pose of poses) scene.textures.get(`pc-${pose}`).setFilter(Phaser.Textures.FilterMode.LINEAR);
    });
    loadAudio(l, 'fire', M + 'sfx-movement-jump3');
    loadAudio(l, 'attach', G + 'impacts/sfx-sounds-impact9');
    loadAudio(l, 'release', M + 'sfx-movement-jump12');
    loadAudio(l, 'land', M + 'sfx-movement-jump12-landing');
    loadAudio(l, 'coin', G + 'coins/sfx-coin-single2');
    loadAudio(l, 'miss', G + 'negative-sounds/sfx-sounds-error6');
    loadAudio(l, 'spike', G + 'negative-sounds/sfx-sounds-damage2');
    loadAudio(l, 'fall', J + 'movement/falling-sounds/sfx-sounds-falling3');
    loadAudio(l, 'bonk', G + 'impacts/sfx-sounds-impact1');
    loadAudio(l, 'milestone', G + 'positive-sounds/sfx-sounds-powerup8');
  },
  // the attract mode: a bot plays a real run behind the menu (demo.ts)
  menuDecor: attractCave,
  // climbing gear: a rope-lashed coin-gold PLAY, ceiling-rock buttons, a rope frame (theme.ts)
  menuTheme: ROPE_THEME,
  // its own boot intro (intro.ts): the hero swinging over a pit for coins and landing on the next ledge
  intro: ROPE_SWING_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first run's keys
  keyHelp: [
    { keys: ['Space', 'Up', 'W'], label: 'kh_rope' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      coins: 'ALTIN', meters: '{n} m', fell: 'DÜŞTÜN!', spiked: 'DİKENE TAKILDIN!', faster: 'HIZLANIYOR!', topSpeed: 'SON SÜRAT!',
      tutorial: 'Basılı tut: ip at · Bırak: uç', miss: 'TUTMADI!',
      kh_rope: 'Basılı tut: ip at, sallan · Bırak: uç',
    },
    en: {
      coins: 'COINS', meters: '{n} m', fell: 'YOU FELL!', spiked: 'SPIKED!', faster: 'SPEEDING UP!', topSpeed: 'TOP SPEED!',
      tutorial: 'Hold: fire the rope · Release: fly', miss: 'MISSED!',
      kh_rope: 'Hold: fire the rope and swing · Release: fly',
    },
  },
});
