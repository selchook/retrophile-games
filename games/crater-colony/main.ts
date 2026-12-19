import Phaser from 'phaser';
import { launch, loadAudio, loadSfx, kenney, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { loadKit } from './kit';
import { COLONY_THEME } from './menu';
import { View } from './view';
import { Colony } from './rules';
import { bestMove } from './bot';
import { tune } from './defs';
import { CRATER_COLONY_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#05070f',
  physics: 'none',
  difficulty: true,
  music: { menu: 'select', play: 'stage1' },
  // desktop: the keys along the bottom of the first sector and of the pause (src/core/key-help.ts)
  keyHelp: [
    { keys: ['1 2 3', 'Tab'], label: 'kh_card' },
    { keys: ['W A S D', 'Up Down Left Right'], label: 'kh_cursor' },
    { keys: ['Space', 'Enter'], label: 'kh_build' },
    { keys: ['Q E'], label: 'kh_turn' },
    { keys: ['C'], label: 'kh_guide' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  preload(scene) {
    const l = scene.load;
    loadKit(l);
    l.image('cc-planet-earth', kenney('planets/planets/planet03.png'));
    l.image('cc-planet-violet', kenney('planets/planets/planet09.png'));
    const J = 'oga/junkala-sfx/';
    // cards and the cursor
    loadSfx(l, 'pick', 'sfx-casino/audio/cardslide1');
    loadSfx(l, 'draw', 'sfx-casino/audio/cardplace2');
    loadAudio(l, 'move', J + 'general-sounds/menu-sounds/sfx-menu-move1');
    loadSfx(l, 'turn', 'sfx-foley/audio/woosh/woosh4');
    loadAudio(l, 'deny', J + 'general-sounds/negative-sounds/sfx-sounds-error2');
    // building
    loadSfx(l, 'build', 'sfx-impact/audio/impactmetal_heavy_001');
    loadSfx(l, 'power', 'sfx-sci-fi/audio/forcefield_000');
    loadAudio(l, 'tick', J + 'general-sounds/coins/sfx-coin-single3');
    loadAudio(l, 'rail', J + 'movement/portals-and-transitions/sfx-movement-portal3');
    loadSfx(l, 'rover', 'sfx-foley/audio/rocks/stonedrag1');
    loadSfx(l, 'crumble', 'sfx-foley/audio/rocks/stonehit2');
    loadAudio(l, 'rocket', J + 'movement/vehicles/sfx-vehicle-breaks');
    loadSfx(l, 'touchdown', 'sfx-impact/audio/impactmetal_heavy_003');
    // meteors
    loadAudio(l, 'alarm', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop2');
    loadAudio(l, 'impact', J + 'explosions/short/sfx-exp-short-soft6');
    // the sector's end, the screens
    loadAudio(l, 'fanfare', J + 'general-sounds/fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lose', J + 'general-sounds/negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'star', J + 'general-sounds/positive-sounds/sfx-sounds-powerup9');
    loadAudio(l, 'start', J + 'general-sounds/menu-sounds/sfx-menu-select2');
  },
  menuDecor(scene) {
    // behind the menu: a finished colony on the Shadow Crater's floor, the camera orbiting it
    const view = new View(scene, { quality: 0.8, decor: true });
    const s = new Colony(7, tune(false), 7);
    for (let k = 0; k < 18 && s.state === 'play'; k++) { const m = bestMove(s); if (!m) break; s.play(m.slot, m.i); s.events.length = 0; }
    view.build(s);
    view.orbit = 0.07;
    view.zoom = 1.25;
    // low enough that the starry sky and the planets show above the crater's rim
    view.pitch = scene.scale.width > scene.scale.height ? 0.22 : 0.42;
    view.world.onFrame = (dt) => view.sync(dt);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { view.world.onFrame = null; });
  },
  menuTheme: COLONY_THEME,
  // its own boot intro (intro.ts): module cards build a dome and a greenhouse, then the colony lights up
  intro: CRATER_COLONY_INTRO,
  scenes: [PlayScene],
  strings: STRINGS,
});
