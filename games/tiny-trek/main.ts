import Phaser from 'phaser';
import { launch, loadAudio, loadSfx, isLandscape, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { loadKit } from './kit';
import { TINY_THEME } from './menu';
import { View } from './view';
import { Sim } from './sim';
import { placeSolution } from './bot';
import { LEVELS } from './levels';
import { STEP, tune } from './defs';
import { ensureThumbs } from './art';

/** The level that plays behind the menu. */
const MENU_LEVEL = 8;

launch({
  meta: meta as GameMeta,
  jingles: 'casual', // the result screen's victory and record jingles (src/core/jingles.ts)
  background: '#1a0a3a',
  physics: 'none',
  difficulty: true,
  // desktop: the keys along the bottom of the first level and of the pause (src/core/key-help.ts)
  keyHelp: [
    { keys: ['W A S D', 'Up Down Left Right'], label: 'kh_cursor' },
    { keys: ['1 2 3 4 5'], label: 'kh_piece' },
    { keys: ['R'], label: 'kh_turn' },
    { keys: ['Space', 'Enter'], label: 'kh_place' },
    { keys: ['G'], label: 'kh_go' },
    { keys: ['F'], label: 'kh_fast' },
    { keys: ['Q E'], label: 'kh_view' },
    { keys: ['Z'], label: 'kh_undo' },
    { keys: ['X'], label: 'kh_restart' },
    { keys: ['H'], label: 'kh_hint' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  // the pad during play: A places or picks up, B turns, X (J by default) is GO / fast forward, Y the
  // next helper, LB / RB turn the view, RT undo, LT restart, Back a hint (src/core/gamepad-map.ts)
  gamepad: { b: 'KeyR', y: 'Tab', lt: 'KeyX', rt: 'KeyZ', back: 'KeyH', ls: null, rs: null },
  ads: { continue: (play) => (play as PlayScene).revive() },
  preload(scene) {
    const l = scene.load;
    loadKit(l);
    const J = 'oga/junkala-sfx/';
    // the tray and the cursor
    loadSfx(l, 'pick', 'sfx-interface/audio/select_002');
    loadAudio(l, 'move', J + 'general-sounds/menu-sounds/sfx-menu-move1');
    loadSfx(l, 'turn', 'sfx-foley/audio/woosh/woosh4');
    loadAudio(l, 'deny', J + 'general-sounds/negative-sounds/sfx-sounds-error2');
    loadSfx(l, 'undo', 'sfx-interface/audio/back_002');
    loadSfx(l, 'place', 'sfx-interface/audio/drop_002');
    loadSfx(l, 'lift', 'sfx-interface/audio/pluck_001');
    loadSfx(l, 'hint', 'sfx-interface/audio/question_001');
    // the trekkers
    loadAudio(l, 'spawn', J + 'movement/portals-and-transitions/sfx-movement-portal2');
    loadAudio(l, 'boing', J + 'movement/jumping-and-landing/sfx-movement-jump3');
    loadAudio(l, 'climb', J + 'movement/climbing-ladder/sfx-movement-ladder1a');
    loadAudio(l, 'bonk', J + 'general-sounds/simple-bleeps/sfx-sounds-blip1');
    loadAudio(l, 'home', J + 'general-sounds/positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'door', J + 'movement/opening-doors/sfx-movement-dooropen1');
    loadAudio(l, 'bubble', J + 'general-sounds/high-pitched-sounds/sfx-sounds-high3');
    loadAudio(l, 'back', J + 'movement/portals-and-transitions/sfx-movement-portal3');
    loadAudio(l, 'coin', J + 'general-sounds/coins/sfx-coin-single1');
    loadAudio(l, 'star', J + 'general-sounds/positive-sounds/sfx-sounds-powerup9');
    loadAudio(l, 'key', J + 'general-sounds/positive-sounds/sfx-sounds-powerup5');
    loadSfx(l, 'click', 'sfx-interface/audio/switch_002');
    loadAudio(l, 'whirr', J + 'general-sounds/weird-sounds/sfx-sound-mechanicalnoise2');
    // the level's end, the screens
    loadAudio(l, 'go', J + 'general-sounds/positive-sounds/sfx-sounds-powerup1');
    loadAudio(l, 'enough', J + 'general-sounds/positive-sounds/sfx-sounds-powerup4');
    loadAudio(l, 'warn', J + 'general-sounds/simple-bleeps/sfx-sounds-blip3');
    loadAudio(l, 'fanfare', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'lose', J + 'general-sounds/negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'tick', J + 'general-sounds/coins/sfx-coin-single3');
    loadAudio(l, 'start', J + 'general-sounds/menu-sounds/sfx-menu-select2');
  },
  menuDecor(scene) {
    // behind the menu: the Button Gate level walked by its trekkers with the solution laid down, the
    // camera circling the island slowly
    const view = new View(scene, { quality: 0.8, decor: true });
    ensureThumbs(scene, view.world.renderer);
    let sim: Sim;
    let acc = 0, wait = 0;
    const fresh = () => {
      sim = new Sim(LEVELS[MENU_LEVEL - 1], tune(true));
      placeSolution(sim);
      view.build(sim);
      for (let k = 0; k < 9; k++) { sim.step(); sim.events.length = 0; }
      acc = 0;
      wait = 0;
    };
    fresh();
    view.orbit = 0.07;
    view.zoom = 1.05;
    view.pitch = isLandscape() ? 0.62 : 0.78;
    view.world.onFrame = (dt) => {
      if (sim.state === 'clear' || sim.state === 'fail') { wait += dt; if (wait > 2.5) fresh(); }
      else {
        acc += dt;
        let n = 0;
        while (acc >= STEP && n++ < 3) { acc -= STEP; sim.step(); view.apply(sim.events.splice(0)); }
        if (acc > STEP) acc = 0;
      }
      view.sync(dt, Math.min(1, acc / STEP), 1);
    };
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { view.world.onFrame = null; });
  },
  menuTheme: TINY_THEME,
  scenes: [PlayScene],
  strings: STRINGS,
});
