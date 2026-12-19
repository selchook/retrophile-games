import { launch, kenney, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { loadCast } from './cast';
import { mazeDemo } from './demo';
import { MAZE_THEME } from './theme';
import { MAZE_INTRO } from './intro';

const PL = 'platformer/png/';
const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#1a1626',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.image('brick', kenney(PL + 'tiles/brickgrey.png'));
    l.image('crate', kenney(PL + 'tiles/boxcrate_double.png'));
    l.image('bomb', kenney(PL + 'tiles/bomb.png'));
    loadCast(l);
    loadSfx(l, 'place', 'sfx-impact/audio/impactsoft_heavy_001');
    loadAudio(l, 'boom1', J + 'explosions/short/sfx-exp-short-hard2');
    loadAudio(l, 'boom2', J + 'explosions/short/sfx-exp-short-hard6');
    loadAudio(l, 'boom3', J + 'explosions/short/sfx-exp-short-hard11');
    loadSfx(l, 'crate', 'sfx-impact/audio/impactwood_heavy_002');
    loadAudio(l, 'power', J + 'general-sounds/positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'die', J + 'general-sounds/negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'botdie', J + 'death-screams/human/sfx-deathscream-human3');
    loadAudio(l, 'clear', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'start', J + 'general-sounds/menu-sounds/sfx-menu-select3');
  },
  // the attract mode: four bombers fight it out in a real maze behind the menu (demo.ts)
  menuDecor: mazeDemo,
  // a fuse-lit stone maze: tile buttons, a stone-pillar frame, the how-to on a dark slab (theme.ts)
  menuTheme: MAZE_THEME,
  // its own boot intro (intro.ts): a bomb by three crates, the blast cross, a power-up
  intro: MAZE_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_move' },
    { keys: ['Space', 'Z'], label: 'kh_bomb' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      bots: 'ROBOT', kh_move: 'Yürü', kh_bomb: 'Bomba bırak', pu_range: 'MENZİL+', pu_bomb: 'BOMBA+', pu_speed: 'HIZ+',
    },
    en: {
      bots: 'BOTS', kh_move: 'Walk', kh_bomb: 'Drop a bomb', pu_range: 'RANGE+', pu_bomb: 'BOMB+', pu_speed: 'SPEED+',
    },
  },
});
