import { launch, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractRoad } from './demo';
import { ROAD_THEME } from './theme';
import { COLOR_ROAD_INTRO } from './intro';

const J = 'oga/junkala-sfx/general-sounds/';

launch({
  meta: meta as GameMeta,
  background: '#120c2a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    loadAudio(l, 'smash', J + 'impacts/sfx-sounds-impact3');
    loadAudio(l, 'gem', J + 'coins/sfx-coin-double4');
    loadAudio(l, 'combo', J + 'positive-sounds/sfx-sounds-powerup4');
    loadAudio(l, 'switch', J + 'positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'pass', J + 'simple-bleeps/sfx-sounds-blip6');
    loadAudio(l, 'level', J + 'fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'wrong', J + 'negative-sounds/sfx-sounds-damage2');
    loadSfx(l, 'shatter', 'sfx-impact/audio/impactglass_heavy_001');
  },
  // the live backdrop: a bot rolls down the real road behind the menu (demo.ts)
  menuDecor: attractRoad,
  // a synthwave highway: block buttons, a kerb frame, the sun setting over the road (theme.ts)
  menuTheme: ROAD_THEME,
  // its own boot intro (intro.ts): the ball smashing its colour, through a gate, then the logo
  intro: COLOR_ROAD_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_steer' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      hint: 'Joystick ya da ok tuşlarıyla sağa sola git. Sadece kendi rengindeki bloklara çarp!',
      hintKeys: 'Sol / sağ ok tuşlarıyla sağa sola git. Sadece kendi rengindeki bloklara çarp!',
      kh_steer: 'Sağa sola git',
      wrong: 'YANLIŞ RENK!', comboLost: 'KOMBO BİTTİ',
      yourColour: 'SENİN RENGİN', colourHint: 'Yalnızca bu renk ve şekildeki blokları parçala. Renk kapıları rengini değiştirir.',
      comboTitle: 'KOMBO', comboHint: 'Art arda her 8 blokta çarpan bir artar (en çok x5).',
    },
    en: {
      hint: 'Steer with the joystick or the arrow keys. Hit only blocks of your own colour!',
      hintKeys: 'Steer with Left / Right. Hit only blocks of your own colour!',
      kh_steer: 'Steer',
      wrong: 'WRONG COLOUR!', comboLost: 'COMBO LOST',
      yourColour: 'YOUR COLOUR', colourHint: 'Smash only blocks with this colour and symbol. Colour gates switch it.',
      comboTitle: 'COMBO', comboHint: 'Every 8 blocks in a row raise the multiplier by one (up to x5).',
    },
  },
});
