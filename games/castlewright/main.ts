import Phaser from 'phaser';
import { launch, loadAudio, loadSfx, isLandscape, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { loadKit } from './kit';
import { CASTLE_THEME } from './menu';
import { View } from './view';
import { Island } from './rules';
import { bestMove } from './bot';
import { tune } from './defs';
import { ensureThumbs } from './art';

launch({
  meta: meta as GameMeta,
  jingles: 'epic', // the result screen's victory and record jingles (src/core/jingles.ts)
  background: '#1a0c04',
  physics: 'none',
  difficulty: true,
  music: { menu: 'title', play: 'level1' },
  // desktop: the keys along the bottom of the first island and of the pause (src/core/key-help.ts)
  keyHelp: [
    { keys: ['1 2 3', 'Tab'], label: 'kh_piece' },
    { keys: ['W A S D', 'Up Down Left Right'], label: 'kh_cursor' },
    { keys: ['Space', 'Enter'], label: 'kh_place' },
    { keys: ['Q E'], label: 'kh_turn' },
    { keys: ['Z'], label: 'kh_undo' },
    { keys: ['C'], label: 'kh_guide' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  preload(scene) {
    const l = scene.load;
    loadKit(l);
    const J = 'oga/junkala-sfx/';
    // the tray and the cursor
    loadSfx(l, 'pick', 'sfx-interface/audio/select_002');
    loadSfx(l, 'draw', 'sfx-interface/audio/pluck_001');
    loadAudio(l, 'move', J + 'general-sounds/menu-sounds/sfx-menu-move1');
    loadSfx(l, 'turn', 'sfx-foley/audio/woosh/woosh4');
    loadAudio(l, 'deny', J + 'general-sounds/negative-sounds/sfx-sounds-error2');
    loadSfx(l, 'undo', 'sfx-interface/audio/back_002');
    loadSfx(l, 'discard', 'sfx-interface/audio/drop_002');
    // building
    loadSfx(l, 'thunk', 'sfx-foley/audio/rocks/stonehit2');
    loadSfx(l, 'chink', 'sfx-impact/audio/impactmining_000');
    loadSfx(l, 'wood', 'sfx-impact/audio/impactwood_heavy_000');
    loadSfx(l, 'raise', 'sfx-foley/audio/rocks/stonedrag1');
    loadSfx(l, 'flag', 'sfx-impact/audio/impactsoft_medium_000');
    loadAudio(l, 'tick', J + 'general-sounds/coins/sfx-coin-single3');
    loadAudio(l, 'combo', J + 'general-sounds/positive-sounds/sfx-sounds-powerup4');
    // courtyards, the island's end, the screens
    loadSfx(l, 'bell', 'sfx-impact/audio/impactbell_heavy_000');
    loadAudio(l, 'court', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'fanfare', J + 'general-sounds/fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lose', J + 'general-sounds/negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'star', J + 'general-sounds/positive-sounds/sfx-sounds-powerup9');
    loadAudio(l, 'start', J + 'general-sounds/menu-sounds/sfx-menu-select2');
  },
  menuDecor(scene) {
    // behind the menu: a castle on Banner Bay, built by the autopilot, the camera circling it slowly
    const view = new View(scene, { quality: 0.8, decor: true });
    ensureThumbs(scene, view.world.renderer);
    const s = new Island(6, { ...tune(false), targetMul: 100 }, 11);
    view.build(s);
    for (let k = 0; k < 26 && s.state === 'play'; k++) { const m = bestMove(s); if (!m) break; s.play(m.slot, m.i); s.events.length = 0; }
    view.build(s);
    view.orbit = 0.06;
    view.zoom = 1.12;
    // low enough that the sky and the sea show above the island
    view.pitch = isLandscape() ? 0.5 : 0.62;
    view.world.onFrame = (dt) => view.sync(dt);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { view.world.onFrame = null; });
  },
  menuTheme: CASTLE_THEME,
  scenes: [PlayScene],
  strings: STRINGS,
});
