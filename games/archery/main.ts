import { launch, kenney, loadAudio, loadSfx, loadCharacter, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { archeryDemo } from './demo';
import { ARCHERY_THEME } from './theme';
import { ARCHERY_INTRO } from './intro';

const SG = 'shooting-gallery/png/stall/';
const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#2a5d8a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    // the player's chosen character: pc-stand on the menu; in play side-on in hold1 (bow arm out),
    // with the character's own arm drawing the string
    loadCharacter(l, { poses: ['stand', 'hold1', 'arm', 'hand'] });
    l.image('cloud1', kenney(SG + 'cloud1.png'));
    l.image('cloud2', kenney(SG + 'cloud2.png'));
    l.image('tree_oak', kenney(SG + 'tree_oak.png'));
    l.image('tree_pine', kenney(SG + 'tree_pine.png'));
    loadSfx(l, 'creak', 'sfx-interface/audio/scratch_002');
    loadAudio(l, 'release', J + 'weapons/melee/sfx-wpn-dagger');
    loadAudio(l, 'whoosh', J + 'movement/jumping-and-landing/sfx-movement-jump3');
    loadSfx(l, 'thunk', 'sfx-impact/audio/impactplank_medium_001');
    loadSfx(l, 'ground', 'sfx-impact/audio/footstep_grass_002');
    loadAudio(l, 'bull', J + 'general-sounds/coins/sfx-coin-cluster5');
    loadAudio(l, 'miss', J + 'general-sounds/negative-sounds/sfx-sounds-error4');
    loadAudio(l, 'nock', J + 'general-sounds/interactions/sfx-sounds-interaction2');
    loadAudio(l, 'round', J + 'general-sounds/menu-sounds/sfx-menu-select3');
    loadAudio(l, 'pass', J + 'general-sounds/fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'fail', J + 'general-sounds/negative-sounds/sfx-sounds-negative1');
  },
  // the attract mode: a bot shoots the real range behind the menu (demo.ts, range.ts)
  menuDecor: archeryDemo,
  // a greenwood tournament: banner buttons, bunting round the screen, the score card (theme.ts)
  menuTheme: ARCHERY_THEME,
  // its own boot intro (intro.ts): the bow looses an arrow into the gold, then the logo
  intro: ARCHERY_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down', 'W S'], label: 'kh_aim' },
    { keys: ['Space', 'Z', 'Enter'], label: 'kh_draw' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      round: 'TUR', arrows: 'OK', roundPts: 'PUAN', needPts: 'Geçmek için {n} puan', moving: 'Hareketli hedef',
      wind: 'Rüzgâr', noWind: 'Rüzgâr yok', miss: 'ISKA', roundClear: 'TURU GEÇTİN!', roundFail: 'TURU GEÇEMEDİN',
      kh_aim: 'Yayı kaldır / indir', kh_draw: 'Basılı tut: ger, bırak: at',
    },
    en: {
      round: 'ROUND', arrows: 'ARROWS', roundPts: 'POINTS', needPts: '{n} points to pass', moving: 'Moving target',
      wind: 'Wind', noWind: 'No wind', miss: 'MISS', roundClear: 'ROUND CLEAR!', roundFail: 'ROUND FAILED',
      kh_aim: 'Raise / lower the bow', kh_draw: 'Hold to draw, let go to shoot',
    },
  },
});
