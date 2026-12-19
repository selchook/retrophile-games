import { launch, kenney, loadAudio, loadSfx, loadCharacter, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractCorridor } from './demo';
import { JETPACK_THEME } from './theme';
import { JETPACK_INTRO } from './intro';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#0d1020',
  physics: 'none',
  // rewarded continue: get up and fly on after a crash (core ads, only while the platform has ads on)
  ads: { continue: (play) => (play as PlayScene).revive() },
  preload(scene) {
    const l = scene.load;
    // the player's chosen character: pc-walk1/2 (running), pc-jump (thrusting), pc-fall (dropping), pc-hit (crash)
    loadCharacter(l, { poses: ['walk1', 'walk2', 'jump', 'fall', 'hit'] });
    l.image('coin', kenney('platformer/png/items/coingold.png'));
    l.image('gem', kenney('platformer/png/items/gemblue.png'));
    loadAudio(l, 'jet', J + 'movement/vehicles/sfx-vehicle-engineloop');
    loadAudio(l, 'thrust', J + 'movement/jumping-and-landing/sfx-movement-jump12');
    loadAudio(l, 'land', J + 'movement/jumping-and-landing/sfx-movement-jump12-landing');
    loadAudio(l, 'coin', J + 'general-sounds/coins/sfx-coin-single2');
    loadAudio(l, 'zap', J + 'general-sounds/weird-sounds/sfx-sound-vaporizing');
    loadAudio(l, 'boom', J + 'explosions/medium-length/sfx-exp-medium4');
    loadAudio(l, 'alarm', J + 'general-sounds/high-pitched-sounds/sfx-sounds-high3');
    loadSfx(l, 'beep', 'sfx-interface/audio/tick_002');
    loadAudio(l, 'launch', J + 'weapons/grenade-whistles/sfx-wpn-missilelaunch');
    loadAudio(l, 'shield', J + 'general-sounds/positive-sounds/sfx-sounds-powerup13');
    loadAudio(l, 'pop', J + 'general-sounds/impacts/sfx-sounds-impact13');
    loadAudio(l, 'milestone', J + 'general-sounds/fanfares/sfx-sounds-fanfare3');
  },
  // the attract mode: a bot flies the real corridor behind the menu (demo.ts)
  menuDecor: attractCorridor,
  // the lab corridor: a hazard-plate PLAY, steel wall-panel buttons, hazard tape, the lab monitor (theme.ts)
  menuTheme: JETPACK_THEME,
  // its own boot intro (intro.ts): the jetpack hero lifts off over a zapper through a coin arc
  intro: JETPACK_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Space', 'Up'], label: 'kh_fly' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      startHint: 'Uçmak için basılı tut, düşmek için bırak!',
      coins: 'ALTIN', crashed: 'ÇARPTIN!', shield: 'KALKAN', kh_fly: 'Basılı tut: uç',
    },
    en: {
      startHint: 'Hold to fly, let go to drop!',
      coins: 'COINS', crashed: 'CRASHED!', shield: 'SHIELD', kh_fly: 'Hold to fly',
    },
  },
});
