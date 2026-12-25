import Phaser from 'phaser';
import { launch, loadAudio, loadQuickChat, net, steeringOption, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { TIMING_THEME } from './theme';
import { loadKit } from './kit';
import { makeSounds } from './audio';
import { loadEngine } from './engine';
import { loadMeta } from './meta';
import { NO_INPUT, Session } from './race';
import { circuit } from './circuits';
import { trackOf } from './track';
import { RaceView, newWorld } from './view';
import { TUNING } from './defs';

launch({
  meta: meta as GameMeta,
  jingles: 'action', // the result screen's victory and record jingles (src/core/jingles.ts)
  // on the road the engines are the music; the scene starts the screens' track itself
  music: { menu: 'title', play: false },
  background: '#17121f',
  physics: 'none',
  // Easy is an arcade race; Adaptive the simulation, its rivals set to the player (adapt.ts)
  difficulty: 'adaptive',
  // touch screens: arrows, a wheel or tilt (one choice for every driving game)
  menuOption: steeringOption,
  // analogue triggers and stick are read in the scene (padAxes); these are the buttons
  gamepad: { a: 'Space', b: 'KeyB', y: 'KeyC', lb: 'KeyQ', rb: 'KeyE', lt: null, rt: null, back: 'KeyR' },
  // desktop: the keys along the bottom of the first race and of the pause (src/core/key-help.ts)
  keyHelp: [
    { keys: ['Up', 'W'], label: 'kh_gas' },
    { keys: ['Down', 'S'], label: 'kh_brake' },
    { keys: ['Left Right', 'A D'], label: 'kh_steer' },
    { keys: ['Space'], label: 'kh_boost' },
    { keys: ['1 2 3 4'], label: 'kh_pit' },
    { keys: ['C'], label: 'kh_cam' },
    { keys: ['B'], label: 'kh_back' },
    { keys: ['R'], label: 'kh_recover' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  preload(scene) {
    const l = scene.load;
    loadKit(l); if (net.active) loadQuickChat(l);
    // the engines are recordings (engine.ts), the road and the weather are made in audio.ts; the short ones come from the packs
    loadEngine(l);
    const J = 'oga/junkala-sfx/', G = J + 'general-sounds/';
    loadAudio(l, 'up', G + 'positive-sounds/sfx-sounds-powerup4');
    loadAudio(l, 'lap', G + 'positive-sounds/sfx-sounds-powerup3');
    loadAudio(l, 'record', G + 'positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'finish', G + 'fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'fanfare', G + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'move', G + 'menu-sounds/sfx-menu-move1');
    loadAudio(l, 'start', G + 'menu-sounds/sfx-menu-select2');
    loadAudio(l, 'deny', G + 'negative-sounds/sfx-sounds-error2');
    l.once(Phaser.Loader.Events.COMPLETE, () => makeSounds(scene.game));
  },
  menuDecor(scene) {
    // the core paints the game's own screens under the boot screen in a solo game only; online here, while the players wait
    if (net.active) TIMING_THEME.prebake?.(scene);
    // behind the menu: a race at Saltwind Bay that never ends, the camera on the car in the middle of it
    const s = new Session({ track: trackOf(circuit('saltwind')), kind: 'race', laps: 999, team: loadMeta().team, tyre: 'medium', weather: 'dry', tune: TUNING.normal, seed: 21, brakeHelp: true, manual: false, playerName: '' });
    for (let i = 0; i < 60 * 9; i++) s.update(1 / 60, NO_INPUT);
    s.autopilot(true, 0.9);
    for (let i = 0; i < 60 * 7; i++) s.update(1 / 60, NO_INPUT);
    const world = newWorld(scene), view = new RaceView(world, scene, s, { low: true, quality: 0.8 });
    view.aid = 0; view.cam = 'far'; view.show = 'drive'; view.cut(); view.update(1 / 60);
    world.onFrame = (dt) => { const d = Math.min(dt, 0.05); s.update(d, NO_INPUT); s.drain(); view.update(d); view.keepPace(); };
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { world.onFrame = null; });
  },
  menuTheme: TIMING_THEME,
  scenes: [PlayScene],
  strings: STRINGS,
});
