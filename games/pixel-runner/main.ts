import { launch, kenney, loadAudio, loadCharacter, Phaser, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractRun } from './demo';
import { RUNNER_THEME } from './theme';
import { RUNNER_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#bfe8ee',
  pixelArt: true,
  physics: 'none',
  // rewarded continue: one more life after a lost run (core ads, only while the platform has ads on)
  ads: { continue: (play) => (play as PlayScene).revive() },
  preload(scene) {
    const l = scene.load;
    l.spritesheet('pp', kenney('pixel-platformer/tilemap/tilemap_packed.png'), { frameWidth: 21, frameHeight: 21 });
    l.spritesheet('ppbg', kenney('pixel-platformer/backgrounds/backgrounds.png'), { frameWidth: 231, frameHeight: 63 });
    // The player's chosen character. The game draws with pixelArt (nearest) sampling; these are
    // smooth vector art scaled down, so they keep linear filtering.
    const poses = ['walk1', 'walk2', 'jump', 'hit'] as const;
    loadCharacter(l, { poses });
    l.once('complete', () => {
      for (const pose of poses) scene.textures.get(`pc-${pose}`).setFilter(Phaser.Textures.FilterMode.LINEAR);
    });
    const J = 'oga/junkala-sfx/';
    const M = J + 'movement/jumping-and-landing/';
    loadAudio(l, 'jump', M + 'sfx-movement-jump9');
    loadAudio(l, 'jump2', M + 'sfx-movement-jump12');
    loadAudio(l, 'coin', J + 'general-sounds/coins/sfx-coin-single3');
    loadAudio(l, 'coin10', J + 'general-sounds/coins/sfx-coin-double2');
    loadAudio(l, 'stomp', J + 'general-sounds/impacts/sfx-sounds-impact8');
    loadAudio(l, 'hurt', J + 'general-sounds/negative-sounds/sfx-sounds-damage1');
    loadAudio(l, 'fall', J + 'movement/falling-sounds/sfx-sounds-falling3');
    loadAudio(l, 'die', J + 'movement/falling-sounds/sfx-sounds-falling11');
    loadAudio(l, 'land', M + 'sfx-movement-jump12-landing');
    loadAudio(l, 'land2', M + 'sfx-movement-jump16-landing');
    loadAudio(l, 'milestone', J + 'general-sounds/positive-sounds/sfx-sounds-powerup8');
    loadAudio(l, 'faster', J + 'general-sounds/positive-sounds/sfx-sounds-powerup12');
  },
  // the attract mode: a bot runs the real generated run behind the menu (demo.ts)
  menuDecor: attractRun,
  // a pixel-platformer arcade cabinet: a gold bonus-block PLAY, grass-and-dirt block buttons (theme.ts)
  menuTheme: RUNNER_THEME,
  // its own boot intro (intro.ts): a leap through a coin arc, a hop over a slime, the checkpoint
  intro: RUNNER_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Space', 'Up'], label: 'kh_jump' },
    { keys: ['Down'], label: 'kh_drop' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { meters: '{n} m', stomp: 'EZDİN!', fell: 'DÜŞTÜN!', faster: 'HIZLANIYOR!', kh_jump: 'Zıpla · havada çift zıpla', kh_drop: 'Hızlı in' },
    en: { meters: '{n} m', stomp: 'STOMP!', fell: 'YOU FELL!', faster: 'SPEEDING UP!', kh_jump: 'Jump · double-jump in mid-air', kh_drop: 'Drop fast' },
  },
});
