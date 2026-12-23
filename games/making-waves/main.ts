import Phaser from 'phaser';
import { launch, loadAudio, loadSfx, isLandscape, steeringOption, type GameMeta } from '@core';
import { World3D } from '@core/three';
import { SANSITA_SWASHED } from '@core/fonts/sansita-swashed';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { REGATTA_THEME } from './theme';
import { loadKit } from './kit';
import { makeSounds } from './audio';
import { loadMeta } from './meta';
import { EventView } from './view';
import { Fleet } from './fleet';
import { Pilot } from './pilots';
import { TUNING } from './defs';

launch({
  meta: meta as GameMeta,
  jingles: 'casual', // the result screen's victory and record jingles (src/core/jingles.ts)
  background: '#0b4f86',
  physics: 'none',
  difficulty: true,
  // touch screens: arrows, a wheel or tilt (one choice for every driving game)
  menuOption: steeringOption,
  // desktop: the keys along the bottom of the first event and of the pause (src/core/key-help.ts)
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_steer' },
    { keys: ['Up', 'W'], label: 'kh_gas' },
    { keys: ['Space'], label: 'kh_a' },
    { keys: ['Down', 'X'], label: 'kh_b' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  preload(scene) {
    const l = scene.load;
    loadKit(l);
    const J = 'oga/junkala-sfx/', G = J + 'general-sounds/';
    // running on: the motors (the water, the wind and the crowd are made in audio.ts)
    loadAudio(l, 'motor', J + 'movement/vehicles/sfx-vehicle-engineloop');
    loadAudio(l, 'fan', J + 'movement/vehicles/sfx-vehicle-plainloop');
    // on the water
    loadAudio(l, 'count', G + 'simple-bleeps/sfx-sounds-blip8');
    loadAudio(l, 'go', G + 'positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'launch', J + 'movement/jumping-and-landing/sfx-movement-jump14');
    loadAudio(l, 'hop', J + 'movement/jumping-and-landing/sfx-movement-jump8');
    loadAudio(l, 'flip', J + 'movement/jumping-and-landing/sfx-movement-jump17');
    loadAudio(l, 'pad', G + 'positive-sounds/sfx-sounds-powerup4');
    loadAudio(l, 'boost', G + 'positive-sounds/sfx-sounds-powerup16');
    loadSfx(l, 'bump', 'sfx-impact/audio/impactplank_medium_001');
    loadSfx(l, 'balloon', 'sfx-impact/audio/impactsoft_heavy_004');
    loadSfx(l, 'rope', 'sfx-impact/audio/impactsoft_heavy_001');
    loadSfx(l, 'sail', 'sfx-impact/audio/impactsoft_medium_002');
    loadAudio(l, 'gate', G + 'coins/sfx-coin-double3');
    loadAudio(l, 'ring', G + 'coins/sfx-coin-single3');
    loadAudio(l, 'miss', G + 'negative-sounds/sfx-sounds-error5');
    loadAudio(l, 'lap', G + 'positive-sounds/sfx-sounds-powerup3');
    loadAudio(l, 'trick', G + 'coins/sfx-coin-cluster3');
    loadAudio(l, 'trick2', G + 'positive-sounds/sfx-sounds-powerup9');
    loadAudio(l, 'fall', G + 'negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'finish', G + 'fanfares/sfx-sounds-fanfare3');
    // the screens
    loadAudio(l, 'move', G + 'menu-sounds/sfx-menu-move1');
    loadAudio(l, 'deny', G + 'negative-sounds/sfx-sounds-error2');
    loadAudio(l, 'start', G + 'menu-sounds/sfx-menu-select2');
    loadAudio(l, 'star', G + 'positive-sounds/sfx-sounds-powerup6');
    loadAudio(l, 'record', G + 'positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'fanfare', G + 'fanfares/sfx-sounds-fanfare1');
    l.once(Phaser.Loader.Events.COMPLETE, () => makeSounds(scene.game));
  },
  menuDecor(scene) {
    // behind the menu: a race in Sunny Bay that never ends, the camera sailing along with it
    const world = new World3D(scene, { fov: 60, far: 700, background: 0x9fdcff, quality: 0.8 });
    const fleet = new Fleet('sunny', 'race', loadMeta().boat, TUNING.normal, 11);
    const view = new EventView(world, 'sunny', 'race', { boat: loadMeta().boat, portrait: !isLandscape(), font: SANSITA_SWASHED, height: scene.scale.height, tags: false }, fleet, null);
    const pilot = new Pilot(fleet.me, 5, 0.9), crafts = fleet.entries.map((e) => e.craft);
    let t = 0;
    fleet.started = true;
    fleet.me.pace = 1.0;
    const step = (dt: number): void => {
      t += dt;
      view.intro(0.42 + Math.sin(t * 0.17) * 0.3);
      fleet.update(dt, pilot.think(dt, crafts));
      if (crafts.every((c) => c.prog > c.course.len)) for (const c of crafts) c.prog -= c.course.len;
    };
    for (let i = 0; i < 300; i++) step(1 / 60);
    world.onFrame = (dt) => { const d = Math.min(dt, 0.05); step(d); view.update(d); };
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { world.onFrame = null; });
  },
  menuTheme: REGATTA_THEME,
  scenes: [PlayScene],
  strings: STRINGS,
});
