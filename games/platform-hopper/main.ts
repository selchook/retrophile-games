import { launch, kenney, loadAudio, loadSfx, loadCharacter, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractLevels } from './demo';
import { HOPPER_THEME } from './theme';
import { HOPPER_INTRO } from './intro';

const P = 'platformer/png/';

launch({
  meta: meta as GameMeta,
  background: '#9ad7f5',
  physics: 'arcade',
  gravityY: 1800,
  preload(scene) {
    const l = scene.load;
    const img = (key: string, path: string) => l.image(key, kenney(P + path));
    // the player's chosen character: pc-stand, pc-walk1/2, pc-jump, pc-hit
    loadCharacter(l, { poses: ['stand', 'walk1', 'walk2', 'jump', 'hit'] });
    for (const [k, f] of [['g-mid', 'grassmid'], ['g-left', 'grassleft'], ['g-right', 'grassright'], ['g-single', 'grass'], ['g-center', 'grasscenter'],
      ['h-mid', 'grasshalf_mid'], ['h-left', 'grasshalf_left'], ['h-right', 'grasshalf_right'], ['h-single', 'grasshalf']]) img(k, `ground/grass/${f}.png`);
    img('spikes', 'tiles/spikes.png');
    img('spring', 'tiles/spring.png');
    img('sprung', 'tiles/sprung.png');
    img('lava-top', 'tiles/lavatop_low.png');
    img('flag-down', 'items/flagred_down.png');
    img('flag-1', 'items/flagred1.png');
    for (const c of ['blue', 'green', 'red', 'yellow']) img(`gem-${c}`, `items/gem${c}.png`);
    img('heart', 'hud/hudheart_full.png');
    img('heart-empty', 'hud/hudheart_empty.png');
    for (const [k, f] of [['e-slime', 'slimegreen'], ['e-slime-move', 'slimegreen_move'], ['e-slime-dead', 'slimegreen_dead'],
      ['e-snail', 'snail'], ['e-snail-move', 'snail_move'], ['e-snail-shell', 'snail_shell'], ['e-saw', 'saw'],
      ['e-fly', 'fly'], ['e-fly-2', 'fly_dead'], ['e-fly-dead', 'fly_move'], ['e-bee', 'bee'], ['e-bee-move', 'bee_move'], ['e-bee-dead', 'bee_dead']]) img(k, `enemies/${f}.png`);
    for (const [k, f] of [['bg-grass', 'colored_grass'], ['bg-land', 'colored_land'], ['bg-shroom', 'colored_shroom'], ['bg-desert', 'colored_desert']]) img(k, `backgrounds/${f}.png`);
    const J = 'oga/junkala-sfx/';
    const M = J + 'movement/jumping-and-landing/';
    loadAudio(l, 'jump', M + 'sfx-movement-jump3');
    loadAudio(l, 'jump2', M + 'sfx-movement-jump2');
    loadAudio(l, 'land', M + 'sfx-movement-jump13-landing');
    loadAudio(l, 'gem', J + 'general-sounds/coins/sfx-coin-double2');
    loadAudio(l, 'flagup', J + 'general-sounds/positive-sounds/sfx-sounds-powerup12');
    loadAudio(l, 'stomp', J + 'general-sounds/impacts/sfx-sounds-impact5');
    loadAudio(l, 'spring', M + 'sfx-movement-jump6');
    loadAudio(l, 'hurt', J + 'general-sounds/negative-sounds/sfx-sounds-damage1');
    loadAudio(l, 'fall', J + 'movement/falling-sounds/sfx-sounds-falling11');
    loadSfx(l, 'win', 'jingles/audio/8-bit_jingles/jingles_nes04');
    loadAudio(l, 'start', J + 'general-sounds/menu-sounds/sfx-menu-select5');
  },
  // the attract mode: a bot plays the real levels behind the menu (demo.ts)
  menuDecor: attractLevels,
  // a sunny meadow: a gem-gold PLAY, grass-topped ground-block buttons, a grass frame (theme.ts)
  menuTheme: HOPPER_THEME,
  // its own boot intro (intro.ts): a slime stomp, a gem arc and the goal flag
  intro: HOPPER_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first level's keys
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_run' },
    { keys: ['Space', 'Up'], label: 'kh_jump' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { gems: 'MÜCEVHER', collectAll: 'Tüm mücevherleri topla, sonra bayrağa koş!', flagUp: 'BAYRAK AÇIK!', kh_run: 'Koş', kh_jump: 'Zıpla' },
    en: { gems: 'GEMS', collectAll: 'Collect every gem, then run to the flag!', flagUp: 'FLAG IS UP!', kh_run: 'Run', kh_jump: 'Jump' },
  },
});
