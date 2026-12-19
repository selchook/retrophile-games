import { launch, loadAudio, loadCharacter, kenney, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractMeadow } from './demo';
import { COIN_THEME } from './theme';
import { COIN_INTRO } from './intro';

const P = 'platformer/png/';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#2c5d8a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.image('cc-bg', kenney(P + 'backgrounds/colored_grass.png'));
    l.image('cc-grass', kenney(P + 'ground/grass/grass.png'));
    // the hero is the player's chosen character
    loadCharacter(l, { prefix: 'cc-hero', poses: ['front', 'walk1', 'walk2', 'hit'] });
    for (const c of ['gold', 'silver', 'bronze']) l.image('cc-coin-' + c, kenney(`${P}items/coin${c}.png`));
    for (const c of ['blue', 'green', 'red', 'yellow']) l.image('cc-gem-' + c, kenney(`${P}items/gem${c}.png`));
    l.image('cc-star', kenney(P + 'items/star.png'));
    l.image('cc-bomb', kenney(P + 'tiles/bomb.png'));
    l.image('cc-heart', kenney(P + 'hud/hudheart_full.png'));
    l.image('cc-heart-empty', kenney(P + 'hud/hudheart_empty.png'));
    l.image('cc-spark', kenney('particles/png_transparent/star_06.png'));
    l.image('cc-smoke', kenney('particles/png_transparent/smoke_01.png'));
    loadAudio(l, 'coin', J + 'general-sounds/coins/sfx-coin-single2');
    loadAudio(l, 'gem', J + 'general-sounds/weird-sounds/sfx-sound-bling');
    loadAudio(l, 'heart', J + 'general-sounds/positive-sounds/sfx-sounds-powerup9');
    loadAudio(l, 'magnet', J + 'general-sounds/positive-sounds/sfx-sounds-powerup1');
    loadAudio(l, 'combo', J + 'general-sounds/coins/sfx-coin-cluster5');
    loadAudio(l, 'thud', J + 'movement/jumping-and-landing/sfx-movement-jump10-landing');
    loadAudio(l, 'broken', J + 'general-sounds/negative-sounds/sfx-sounds-damage3');
    loadAudio(l, 'boom', J + 'explosions/short/sfx-exp-short-hard9');
    loadAudio(l, 'boomFar', J + 'explosions/shortest/sfx-exp-shortest-hard7');
    loadAudio(l, 'hurt', J + 'death-screams/human/sfx-deathscream-human5');
    loadAudio(l, 'death', J + 'death-screams/human/sfx-deathscream-human1');
    loadAudio(l, 'low', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop5');
    loadAudio(l, 'level', J + 'general-sounds/fanfares/sfx-sounds-fanfare3');
  },
  // the live backdrop: a bot runs the player's character under the real rain behind the menu (demo.ts)
  menuDecor: attractMeadow,
  // a treasure picnic: a gold-coin PLAY, meadow-ground buttons, a wicker frame, the picnic cloth (theme.ts)
  menuTheme: COIN_THEME,
  // its own boot intro (intro.ts): coins and a gem caught in the basket, a bomb dodged
  intro: COIN_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_run' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { magnet: 'MIKNATIS!', life: '+1 CAN', boom: 'BUM!', stickHint: 'Joystick ile koş', kh_run: 'Sağa sola koş', bombs: 'BOMBA YAĞMURU!', nextLevel: 'SONRAKİ BÖLÜM', lgTitle: 'YAKALA', lgMagnet: 'Mıknatıs', lgLife: '+1 can', lgBomb: 'Yakalama!' },
    en: { magnet: 'MAGNET!', life: '+1 LIFE', boom: 'BOOM!', stickHint: 'Run with the joystick', kh_run: 'Run left and right', bombs: 'BOMB RAIN!', nextLevel: 'NEXT LEVEL', lgTitle: 'CATCH', lgMagnet: 'Magnet', lgLife: '+1 life', lgBomb: "Don't catch!" },
  },
});
