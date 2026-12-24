import Phaser from 'phaser';
import { launch, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { STORYBOOK_THEME } from './theme';
import { loadKit } from './kit';
import { makeSounds } from './audio';
import { backdrop } from './backdrop';

launch({
  meta: meta as GameMeta,
  jingles: 'adventure', // the result screen's victory and record jingles (src/core/jingles.ts)
  music: { menu: 'select', play: 'ending' }, // the calm tracks: a long, quiet walk
  background: '#12284a',
  physics: 'none',
  difficulty: true,
  // desktop: the keys along the bottom of the first run and of the pause (src/core/key-help.ts)
  keyHelp: [
    { keys: ['W A S D', 'Left Up Down Right'], label: 'kh_move' },
    { keys: ['Space'], label: 'kh_jump' },
    { keys: ['Shift'], label: 'kh_run' },
    { keys: ['F'], label: 'kh_use' },
    { keys: ['Q E'], label: 'kh_cam' },
    { keys: ['M'], label: 'kh_map' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  // rewarded continue: back at the last camp with every heart (core ads, only while the platform has ads on);
  // not once the last festival day has passed
  ads: { continue: (play) => (play as PlayScene).revive(), canContinue: (play) => (play as PlayScene).canContinue() },
  preload(scene) {
    const l = scene.load;
    loadKit(l);
    const J = 'oga/junkala-sfx/', G = J + 'general-sounds/', I = 'sfx-impact/audio/';
    // walking about (the sea, the wind, the fire, the birds and the firefly's bell are made in audio.ts)
    for (const [k, f] of [['step-grass', 'footstep_grass_001'], ['step-stone', 'footstep_concrete_002'], ['step-wood', 'footstep_wood_001'], ['step-sand', 'footstep_snow_002'], ['step-wet', 'footstep_carpet_003'],
      ['land', 'impactsoft_medium_001'], ['thud', 'impactsoft_heavy_002'], ['crack', 'impactmining_002'], ['plank', 'impactplank_medium_002'], ['mount', 'impactsoft_heavy_003'], ['leaf', 'footstep_snow_004']] as const) loadSfx(l, k, I + f);
    loadAudio(l, 'jump', J + 'movement/jumping-and-landing/sfx-movement-jump8');
    loadAudio(l, 'bounce', J + 'movement/jumping-and-landing/sfx-movement-jump14');
    loadAudio(l, 'tired', G + 'negative-sounds/sfx-sounds-error5');
    loadAudio(l, 'hurt', G + 'negative-sounds/sfx-sounds-damage1');
    // finds
    loadAudio(l, 'acorn', G + 'coins/sfx-coin-cluster3');
    loadAudio(l, 'chest', J + 'movement/opening-doors/sfx-movement-dooropen2');
    loadAudio(l, 'coins', G + 'coins/sfx-coin-cluster5');
    loadAudio(l, 'item', G + 'coins/sfx-coin-double3');
    loadAudio(l, 'stone', G + 'positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'tree', G + 'fanfares/sfx-sounds-fanfare1');
    loadSfx(l, 'spark', I + 'impactglass_light_002');
    loadAudio(l, 'friend', G + 'positive-sounds/sfx-sounds-powerup6');
    loadSfx(l, 'scared', I + 'footstep_grass_003');
    loadAudio(l, 'place', G + 'positive-sounds/sfx-sounds-powerup3');
    loadAudio(l, 'task', G + 'fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'gate', G + 'coins/sfx-coin-single3');
    loadAudio(l, 'late', G + 'negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'lost', G + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'rest', G + 'positive-sounds/sfx-sounds-powerup4');
    loadAudio(l, 'dusk', G + 'neutral-sounds/sfx-sound-neutral5');
    loadAudio(l, 'travel', J + 'movement/portals-and-transitions/sfx-movement-portal1');
    // the screens
    loadAudio(l, 'move', G + 'menu-sounds/sfx-menu-move1');
    loadAudio(l, 'deny', G + 'negative-sounds/sfx-sounds-error2');
    loadAudio(l, 'start', G + 'menu-sounds/sfx-menu-select2');
    loadAudio(l, 'talk', G + 'simple-bleeps/sfx-sounds-blip4');
    loadAudio(l, 'voice', G + 'simple-bleeps/sfx-sounds-blip2');
    loadSfx(l, 'page', 'sfx-casino/audio/cardfan1');
    l.once(Phaser.Loader.Events.COMPLETE, () => makeSounds(scene.game));
  },
  menuDecor(scene) {
    const v = backdrop(scene);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { v.w3.onFrame = null; });
  },
  menuTheme: STORYBOOK_THEME,
  scenes: [PlayScene],
  strings: STRINGS,
});
