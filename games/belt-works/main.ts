import Phaser from 'phaser';
import { launch, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { loadKit } from './kit';
import { FACTORY_THEME } from './theme';
import { View } from './view';
import { Board } from './board';
import { LEVELS } from './levels';

/** The levels that run behind the menu, one after the other (solved, on a loop). */
const MENU_LEVELS = [15, 11, 18];

launch({
  meta: meta as GameMeta,
  jingles: 'casual', // the result screen's victory and record jingles (src/core/jingles.ts)
  background: '#1c1d3c',
  physics: 'none',
  difficulty: true,
  // desktop: the keys along the bottom of the first level and of the pause (src/core/key-help.ts)
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_cursor' },
    { keys: ['Space'], label: 'kh_pen' },
    { keys: ['X'], label: 'kh_erase' },
    { keys: ['Z'], label: 'kh_undo' },
    { keys: ['R'], label: 'kh_clear' },
    { keys: ['H'], label: 'kh_hint' },
    { keys: ['Enter'], label: 'kh_run' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  ads: { continue: (play) => (play as PlayScene).revive() },
  preload(scene) {
    const l = scene.load;
    loadKit(l);
    const J = 'oga/junkala-sfx/';
    // drawing
    loadSfx(l, 'tap', 'sfx-interface/audio/click_002');
    loadSfx(l, 'lay', 'sfx-impact/audio/impactplate_light_001');
    loadSfx(l, 'undo', 'sfx-interface/audio/back_002');
    loadSfx(l, 'clear', 'sfx-interface/audio/close_002');
    loadAudio(l, 'hint', J + 'general-sounds/positive-sounds/sfx-sounds-powerup2');
    // the line running
    loadAudio(l, 'power', J + 'general-sounds/weird-sounds/sfx-sound-poweron');
    loadSfx(l, 'emit', 'sfx-impact/audio/impactmetal_light_002');
    loadAudio(l, 'paint', J + 'general-sounds/weird-sounds/sfx-sound-depressurizing');
    loadAudio(l, 'pack', J + 'general-sounds/weird-sounds/sfx-sound-mechanicalnoise3');
    loadAudio(l, 'scan', J + 'general-sounds/simple-bleeps/sfx-sounds-blip8');
    loadAudio(l, 'ding', J + 'general-sounds/coins/sfx-coin-single3');
    loadAudio(l, 'buzz', J + 'general-sounds/negative-sounds/sfx-sounds-error5');
    loadAudio(l, 'fail', J + 'general-sounds/weird-sounds/sfx-sound-shutdown1');
    // the screens and the level's end
    loadAudio(l, 'move', J + 'general-sounds/menu-sounds/sfx-menu-move1');
    loadAudio(l, 'deny', J + 'general-sounds/negative-sounds/sfx-sounds-error2');
    loadAudio(l, 'star', J + 'general-sounds/positive-sounds/sfx-sounds-powerup9');
    loadAudio(l, 'fanfare', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'lose', J + 'general-sounds/negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'tick', J + 'general-sounds/coins/sfx-coin-cluster3');
    loadAudio(l, 'start', J + 'general-sounds/menu-sounds/sfx-menu-select2');
  },
  menuDecor(scene) {
    // behind the menu: solved levels running on a loop, the camera swaying slowly over the floor
    const view = new View(scene, { quality: 0.8, decor: true });
    let i = 0;
    let wait = 0;
    const next = () => {
      const board = new Board(LEVELS[MENU_LEVELS[i++ % MENU_LEVELS.length] - 1]);
      board.solve();
      view.build(board);
      view.previewOn = false;
      view.refreshBelts(board);
      view.setPreview(board, [], board.dockStates([]));
      view.setRect({ x: 0, y: 0, w: scene.scale.width, h: scene.scale.height });
      view.startRun(board, board.outcome());
      view.stepRun(1.2);
      wait = 0;
    };
    next();
    view.world.onFrame = (dt) => {
      if (view.running) {
        for (const e of view.stepRun(dt)) if (e.k === 'done' || e.k === 'fail') wait = 2.2;
      } else if ((wait -= dt) <= 0) next();
      view.sync(dt);
    };
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { view.world.onFrame = null; });
  },
  menuTheme: FACTORY_THEME,
  scenes: [PlayScene],
  strings: STRINGS,
});
