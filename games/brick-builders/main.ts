import Phaser from 'phaser';
import { launch, loadAudio, loadSfx, isLandscape, type GameMeta } from '@core';
import { THREE } from '@core/three';
import meta from './game.json';
import { PlayScene, runStuds } from './PlayScene';
import { STRINGS } from './strings';
import { loadKit } from './kit';
import { BRICK_THEME } from './menu';
import { View } from './view';
import { Sim, NO_INPUT } from './sim';
import { LEVELS } from './levels';
import { TUNING, DT, noRanks } from './defs';
import { loadMeta, saveMeta, starter } from './meta';

launch({
  meta: meta as GameMeta,
  jingles: 'adventure', // the result screen's victory and record jingles (src/core/jingles.ts)
  background: '#7ec8f2',
  physics: 'none',
  difficulty: true,
  music: { menu: 'select', play: 'stage2' },
  // desktop: the keys on the first race and along the bottom of the pause (src/core/key-help.ts)
  keyHelp: [
    { keys: ['W A S D', 'Up Down Left Right'], label: 'kh_walk' },
    { keys: ['Space'], label: 'kh_dash' },
    { keys: ['X', 'Shift'], label: 'kh_drop' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  preload(scene) {
    const l = scene.load;
    loadKit(l);
    const J = 'oga/junkala-sfx/general-sounds/';
    // the bricks
    loadSfx(l, 'snap', 'sfx-impact/audio/impactplate_light_002');
    loadSfx(l, 'grab', 'sfx-interface/audio/pluck_001');
    loadSfx(l, 'drop', 'sfx-interface/audio/drop_002');
    loadSfx(l, 'pop', 'sfx-interface/audio/pluck_002');
    loadAudio(l, 'layer', J + 'positive-sounds/sfx-sounds-powerup11');
    // the builders
    loadSfx(l, 'dash', 'sfx-foley/audio/woosh/woosh2');
    loadAudio(l, 'fumble', J + 'negative-sounds/sfx-sounds-damage1');
    loadSfx(l, 'bump', 'sfx-impact/audio/impactsoft_medium_001');
    loadAudio(l, 'splash', 'oga/junkala-sfx/movement/jumping-and-landing/sfx-movement-jump12-landing');
    loadSfx(l, 'boing', 'sfx-impact/audio/impactsoft_heavy_000');
    // pick-ups
    loadAudio(l, 'stud', J + 'coins/sfx-coin-single2');
    loadAudio(l, 'gold', J + 'coins/sfx-coin-double3');
    loadAudio(l, 'power', J + 'positive-sounds/sfx-sounds-powerup9');
    loadAudio(l, 'tea', J + 'positive-sounds/sfx-sounds-powerup4');
    // the race
    loadAudio(l, 'count', J + 'simple-bleeps/sfx-sounds-blip4');
    loadAudio(l, 'go', J + 'positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'win', J + 'fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'warn', J + 'negative-sounds/sfx-sounds-error4');
    loadAudio(l, 'tip', J + 'menu-sounds/sfx-menu-move4');
    // screens
    loadAudio(l, 'deny', J + 'negative-sounds/sfx-sounds-error1');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'start', J + 'menu-sounds/sfx-menu-select2');
    loadAudio(l, 'star', J + 'coins/sfx-coin-single5');
    loadAudio(l, 'buy', J + 'coins/sfx-coin-cluster3');
    loadAudio(l, 'pick', J + 'menu-sounds/sfx-menu-select4');
  },
  menuDecor(scene) {
    // behind the menu: a cottage half built on its plot, your builder and a rival carrying bricks
    // from the hopper, which keeps popping them out, the camera slowly circling the island
    const view = new View(scene, { quality: 0.85 });
    const m = loadMeta();
    const hero = m.hero || starter();
    const level = { ...LEVELS[4], rivals: 1, hazards: [] };
    let sim: Sim;
    let resetT = 0;
    const fresh = () => {
      sim = new Sim(level, TUNING.normal, noRanks(), [hero, hero === 'b' ? 'e' : 'b'], { demo: true, seed: 7 });
      // the builds already half done
      for (const p of sim.plots) {
        const half = Math.floor(p.layers / 2);
        p.slots.forEach((s, k) => { if (s.l < half) { p.placed[k] = true; p.count++; } });
        p.layer = half;
      }
      view.build(sim);
      resetT = 0;
    };
    fresh();
    const land = isLandscape();
    // the island beside the title (landscape) or above PLAY (portrait), where the menu leaves room
    if (land) view.aim(1010, 300); else view.aim(360, 560);
    const look = new THREE.Vector3(0, 0.6, 1.2);
    const cam = (t: number) => {
      const a = t * 0.08 + 0.3;
      const r = land ? 13 : 17;
      return new THREE.Vector3(Math.sin(a) * r, land ? 8.5 : 11.5, Math.cos(a) * r).add(look);
    };
    view.freeCam(cam(0), look, true);
    view.warm();
    let time = 0, acc = 0;
    view.world.onFrame = (dt) => {
      time += dt;
      acc += Math.min(dt, 0.1);
      while (acc >= DT) {
        acc -= DT;
        sim.step(NO_INPUT);
        view.sync(sim, DT, sim.events.splice(0));
      }
      if (sim.winner >= 0 && (resetT += dt) > 4) fresh();
      view.freeCam(cam(time), look);
    };
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => view.dispose());
  },
  menuTheme: BRICK_THEME,
  ads: {
    continue: (play) => (play as PlayScene).revive(),
    double: {
      show: () => runStuds.n > 0,
      grant: () => { const m = loadMeta(); m.purse += runStuds.n; saveMeta(m); },
    },
  },
  scenes: [PlayScene],
  strings: STRINGS,
});
