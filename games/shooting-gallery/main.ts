import { launch, kenney, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { galleryDemo } from './demo';
import { GALLERY_THEME } from './theme';
import { GALLERY_INTRO } from './intro';

const SG = 'shooting-gallery/png/';

launch({
  meta: meta as GameMeta,
  background: '#3a2416',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    for (const f of ['bg_wood', 'bg_blue', 'curtain', 'curtain_straight', 'curtain_top', 'grass1', 'grass2', 'water1', 'water2', 'tree_oak', 'tree_pine', 'cloud1', 'cloud2']) {
      l.image(f, kenney(SG + 'stall/' + f + '.png'));
    }
    for (const f of ['duck_brown', 'duck_white', 'duck_yellow', 'duck_target_brown', 'duck_target_white', 'duck_target_yellow', 'duck_back',
      'target_red1', 'target_red2', 'target_red3', 'target_colored', 'target_back', 'stick_wood', 'stick_metal', 'shot_brown_small', 'shot_grey_large', 'rifle']) {
      l.image(f, kenney(SG + 'objects/' + f + '.png'));
    }
    for (const f of ['crosshair_red_large', 'icon_bullet_gold_long', 'icon_bullet_empty_long']) l.image(f, kenney(SG + 'hud/' + f + '.png'));
    const J = 'oga/junkala-sfx/';
    const S = J + 'weapons/single-shot-sounds/';
    loadAudio(l, 'shot', S + 'sfx-weapon-singleshot8');
    loadAudio(l, 'shot2', S + 'sfx-weapon-singleshot13');
    loadAudio(l, 'shot3', S + 'sfx-weapon-singleshot17');
    loadSfx(l, 'ding', 'sfx-impact/audio/impactbell_heavy_001');
    loadSfx(l, 'ding2', 'sfx-impact/audio/impactbell_heavy_003');
    loadSfx(l, 'quack', 'sfx-impact/audio/impactplate_light_002');
    loadSfx(l, 'quack2', 'sfx-impact/audio/impactplate_light_004');
    loadSfx(l, 'miss', 'sfx-impact/audio/impactwood_light_001');
    loadSfx(l, 'miss2', 'sfx-impact/audio/impactwood_light_003');
    loadAudio(l, 'dry', J + 'weapons/out-of-ammo/sfx-wpn-noammo1');
    loadAudio(l, 'shell', J + 'weapons/out-of-ammo/sfx-wpn-reload');
    loadAudio(l, 'reloaded', J + 'movement/opening-doors/sfx-movement-dooropen2');
    loadAudio(l, 'combo', J + 'general-sounds/positive-sounds/sfx-sounds-powerup5');
    loadAudio(l, 'bonus', J + 'general-sounds/coins/sfx-coin-cluster5');
    loadAudio(l, 'quota', J + 'general-sounds/positive-sounds/sfx-sounds-powerup13');
    loadAudio(l, 'tick', J + 'general-sounds/high-pitched-sounds/sfx-sounds-high1');
    loadSfx(l, 'round', 'jingles/audio/8-bit_jingles/jingles_nes07');
    loadAudio(l, 'go', J + 'general-sounds/fanfares/sfx-sounds-fanfare2');
  },
  // the menu's live backdrop: an attract-mode bot plays a quiet round at the stall (demo.ts)
  menuDecor: galleryDemo,
  menuTheme: GALLERY_THEME,
  // its own boot intro (intro.ts): a tin duck, a bullseye and a gold duck knocked down
  intro: GALLERY_INTRO,
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_aim' },
    { keys: ['Space', 'Z'], label: 'kh_fire' },
    { keys: ['R', 'X'], label: 'kh_reload' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { round: 'TUR', roundN: 'TUR {n}', goal: 'Hedef: {n} puan', reload: 'DOLDUR', empty: 'BOŞ!', timeUp: 'SÜRE BİTTİ', roundClear: 'TUR TAMAM!', accuracy: 'İsabet bonusu +{n}', time: 'SÜRE', kh_aim: 'Nişangâhı taşı', kh_fire: 'Ateş et', kh_reload: 'Şarjörü doldur' },
    en: { round: 'ROUND', roundN: 'ROUND {n}', goal: 'Goal: {n} points', reload: 'RELOAD', empty: 'EMPTY!', timeUp: 'TIME UP', roundClear: 'ROUND CLEAR!', accuracy: 'Accuracy bonus +{n}', time: 'TIME', kh_aim: 'Move the crosshair', kh_fire: 'Fire', kh_reload: 'Reload' },
  },
});
