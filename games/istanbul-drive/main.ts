import Phaser from 'phaser';
import { asset, launch, loadAudio, loadSfx, steeringOption, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { makeEngine, makeSounds } from './audio';
import { CARS, CAR_IDS } from './cars';
import { loadCar } from './carview';
import { MENU_SPOT, menuStreet } from './menu';
import { HERO_IDS, loadGloves, loadHero } from './hero';
import { loadMeta } from './meta';
import { faceKey, shotKey } from './screens';
import { STRINGS } from './strings';
import { loadStuff } from './stuff';
import { DASH_THEME } from './theme';

launch({
  meta: meta as GameMeta,
  jingles: 'action', // the result screen's victory and record jingles (src/core/jingles.ts)
  // on the road the engine is the music; the scene starts the garage's track itself
  music: { menu: 'title', play: false },
  background: '#1a120d',
  physics: 'none',
  // touch screens: arrows, a wheel or tilt (one choice for every driving game)
  menuOption: steeringOption,
  // analogue triggers and stick are read in the scene (padAxes); these are the buttons (X stays J: out of the car, back in)
  gamepad: { a: 'Space', b: 'KeyB', y: 'KeyC', ls: 'KeyH', lb: 'KeyQ', rb: 'KeyE', lt: null, rt: null, back: 'KeyM', rs: 'KeyR' },
  keyHelp: [
    { keys: ['Up', 'W'], label: 'kh_gas' },
    { keys: ['Down', 'S'], label: 'kh_brake' },
    { keys: ['Left Right', 'A D'], label: 'kh_steer' },
    { keys: ['Space'], label: 'kh_hand' },
    { keys: ['C'], label: 'kh_cam' },
    { keys: ['M'], label: 'kh_map' },
    { keys: ['H'], label: 'kh_horn' },
    { keys: ['F'], label: 'kh_foot' },
    { keys: ['Shift'], label: 'kh_run' },
    { keys: ['R'], label: 'kh_fix' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  // the day's earnings once more, never the score
  ads: { double: { grant: (scene) => (scene as PlayScene).again(), show: (run) => run.score > 0 } },
  preload(scene) {
    const l = scene.load, m = loadMeta(); loadStuff(l); loadCar(l, 'leylak'); loadCar(l, m.car); loadHero(l, m.who); if (m.gloves) loadGloves(l); // the garage loads the others when they are looked at
    for (const id of CAR_IDS) l.image(shotKey(id), asset(`ayvago/istanbul-drive/shot-${id}.webp`)); for (const id of HERO_IDS) l.image(faceKey(id), asset(`ayvago/istanbul-drive/face-${id}.webp`));
    // the engines, the road and the city are made in audio.ts; the short ones come from the packs
    const G = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'up', G + 'positive-sounds/sfx-sounds-powerup4'); loadAudio(l, 'record', G + 'positive-sounds/sfx-sounds-powerup10'); loadAudio(l, 'buy', G + 'fanfares/sfx-sounds-fanfare3'); loadAudio(l, 'fanfare', G + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'move', G + 'menu-sounds/sfx-menu-move1'); loadAudio(l, 'start', G + 'menu-sounds/sfx-menu-select2'); loadAudio(l, 'deny', G + 'negative-sounds/sfx-sounds-error2'); loadAudio(l, 'no', G + 'negative-sounds/sfx-sounds-error1');
    for (let i = 0; i < 4; i++) { loadSfx(l, 'ist-step' + i, `sfx-impact/audio/footstep_concrete_00${i}`); loadSfx(l, 'ist-floor' + i, `sfx-impact/audio/footstep_wood_00${i}`); }
    loadSfx(l, 'ist-thud', 'sfx-impact/audio/impactsoft_heavy_001'); loadSfx(l, 'ist-brush', 'sfx-impact/audio/impactsoft_medium_002');
    l.once(Phaser.Loader.Events.COMPLETE, () => { makeSounds(scene.game); makeEngine(scene.game, CARS[m.car].tone); });
  },
  menuDecor: (scene) => { menuStreet(scene, MENU_SPOT); },
  menuTheme: DASH_THEME,
  scenes: [PlayScene],
  strings: STRINGS,
});
