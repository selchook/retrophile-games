import { launch, loadAudio, kenney, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { BUBBLE_COLORS, BOARD_BGS } from './board';
import { bubblePopDemo } from './demo';
import { BUBBLE_THEME } from './theme';
import { BUBBLE_INTRO } from './intro';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#141026',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    // the orange set is numbered one lower than the other colours (34 = outlined circle)
    BUBBLE_COLORS.forEach((c, i) => l.image(`b${i}`, kenney(`puzzle2/png/tiles_${c}/tile${c}_${c === 'orange' ? 34 : 35}.png`)));
    l.image('spark', kenney('puzzle2/png/particles_white/particlewhite_1.png'));
    // board: one platformer background per level, shooting-gallery wood frame
    BOARD_BGS.forEach((b, i) => l.image(`bg-${i}`, kenney(`platformer/png/backgrounds/${b}.png`)));
    l.image('wood', kenney('shooting-gallery/png/stall/bg_wood.png'));
    l.image('bolt', kenney('space-shooter/png/parts/turretbase_small.png'));
    // launcher: tower-defense steel mount, tanks barrel, space-shooter turret hub
    l.image('mount', kenney('tower-defense/png/default_size/towerdefense_tile180.png'));
    l.image('holder', kenney('tower-defense/png/default_size/towerdefense_tile182.png'));
    l.image('barrel', kenney('tanks/png/tanks/barrelblue_outline.png'));
    l.image('hub', kenney('space-shooter/png/parts/turretbase_big.png'));
    l.image('smoke', kenney('tanks/png/smoke/smokegrey2.png'));
    l.image('ammo', kenney('shooting-gallery/png/hud/icon_bullet_gold_short.png'));
    l.image('ammo-empty', kenney('shooting-gallery/png/hud/icon_bullet_empty_short.png'));
    loadAudio(l, 'cannon', J + 'weapons/cannon/sfx-wpn-cannon2');
    loadAudio(l, 'shoot1', J + 'movement/jumping-and-landing/sfx-movement-jump2');
    loadAudio(l, 'shoot2', J + 'movement/jumping-and-landing/sfx-movement-jump3');
    loadAudio(l, 'bounce', J + 'movement/jumping-and-landing/sfx-movement-jump14-landing');
    loadAudio(l, 'stick', J + 'movement/jumping-and-landing/sfx-movement-jump12-landing');
    loadAudio(l, 'pop', J + 'general-sounds/simple-bleeps/sfx-sounds-blip11');
    loadAudio(l, 'combo', J + 'general-sounds/positive-sounds/sfx-sounds-powerup11');
    loadAudio(l, 'drop', J + 'movement/falling-sounds/sfx-sounds-falling11');
    loadAudio(l, 'coins', J + 'general-sounds/coins/sfx-coin-cluster2');
    loadAudio(l, 'row', J + 'general-sounds/impacts/sfx-sounds-impact11');
    loadAudio(l, 'danger', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop7');
    loadAudio(l, 'swap', J + 'general-sounds/menu-sounds/sfx-menu-move5');
    loadAudio(l, 'level', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'lose', J + 'general-sounds/negative-sounds/sfx-sounds-negative2');
  },
  // the live backdrop: the real board playing itself (a simple bot, demo.ts), under the theme's vignette
  menuDecor: bubblePopDemo,
  menuTheme: BUBBLE_THEME,
  // its own boot intro (intro.ts): the cannon pops a green and a yellow group
  intro: BUBBLE_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_aim' },
    { keys: ['Space', 'Up'], label: 'kh_shoot' },
    { keys: ['X', 'Shift'], label: 'kh_swap' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      clear: 'TAHTA TEMİZ!', newRow: 'YENİ SIRA!', shots: 'ATIŞ',
      kh_aim: 'Nişan al', kh_shoot: 'Fırlat', kh_swap: 'Balonu değiştir',
    },
    en: {
      clear: 'BOARD CLEAR!', newRow: 'NEW ROW!', shots: 'SHOTS',
      kh_aim: 'Aim', kh_shoot: 'Shoot', kh_swap: 'Swap the bubble',
    },
  },
});
