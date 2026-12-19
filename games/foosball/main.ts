import Phaser from 'phaser';
import { launch, loadAudio, loadSfx, loadQuickChat, type GameMeta } from '@core';
import { World3D } from '@core/three';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { makeSounds } from './sounds';
import { Sim } from './sim';
import { FoosAI, type AiSkill } from './ai';
import { TableView, lightRoom } from './view3d';
import { FOOS_THEME } from './theme';
import { cameraOption, keyRows } from './camera';
import { FOOS_INTRO } from './intro';

/** Behind the menu: two CPU teams play a friendly match while the camera circles the table. */
function menuTable(scene: Phaser.Scene): void {
  makeSounds(scene.game);
  // A backdrop under the menu panels, so it is drawn cheaply: 70% resolution, no shadows and no
  // reflections. A heavy menu delays the tap on PLAY on slow devices.
  const world = new World3D(scene, { fov: 38, near: 0.5, far: 140, quality: 0.7, shadows: false, background: 0xf6dfbb, fog: { color: 0xf6dfbb, near: 40, far: 95 } });
  lightRoom(world);
  const sim = new Sim();
  const view = new TableView(world, sim);
  const ai = [new FoosAI(0), new FoosAI(1)];
  const skill: AiSkill = { skill: 0.5, react: 0.2, noise: 0.3, speed: 0.75, power: 0.4, aim: 0.5 };
  sim.teams[0].speed = sim.teams[1].speed = skill.speed;
  let serveT = 0.8;
  sim.serveAt(0, 0);
  const land = scene.scale.width > scene.scale.height;
  const t0 = performance.now();
  world.onFrame = (dt) => {
    if (dt <= 0) return;
    if (sim.held) {
      serveT -= dt;
      view.drop = Math.max(0, serveT) * 3;
      if (serveT <= 0) { view.drop = 0; sim.release((Math.random() - 0.5) * 1.2, Math.random() < 0.5 ? 1.4 : -1.4); }
    }
    sim.step(dt, [ai[0].update(sim, dt, skill), ai[1].update(sim, dt, skill)]);
    for (const e of sim.events) {
      if (e.type === 'goal' || e.type === 'stall') { sim.serveAt(0, 0); serveT = 1.2; }
      if (e.type === 'goal') view.goal(e.team === 0 ? 1 : 0, e.team);
    }
    view.update(sim, dt, { steer: [false, false] });
    const time = (performance.now() - t0) / 1000;
    const a = time * 0.07 + 0.5;
    const r = land ? 17 : 22;
    world.camera.position.set(Math.sin(a) * r, land ? 10 : 15, Math.cos(a) * r);
    world.camera.lookAt(0, land ? -1.4 : -0.5, 0);
  };
}

launch({
  meta: meta as GameMeta,
  background: '#f6dfbb',
  physics: 'none',
  difficulty: true,
  music: { play: 'stage1' },
  preload(scene) {
    const l = scene.load;
    const I = 'sfx-impact/audio/';
    loadSfx(l, 'kick', I + 'impactwood_medium_002');
    loadSfx(l, 'kickHard', I + 'impactwood_heavy_001');
    loadSfx(l, 'block', I + 'impactwood_light_002');
    loadSfx(l, 'wall', I + 'impactplank_medium_001');
    loadSfx(l, 'post', I + 'impactmetal_light_002');
    loadSfx(l, 'stop', I + 'impactsoft_medium_001');
    loadSfx(l, 'nudge', I + 'impactsoft_heavy_002');
    loadSfx(l, 'net', I + 'impactsoft_heavy_000');
    loadSfx(l, 'drop', I + 'impactwood_light_000');
    loadSfx(l, 'switch', 'sfx-interface/audio/click_002');
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'whistle', J + 'weird-sounds/sfx-sound-refereewhistle');
    loadAudio(l, 'goal', J + 'positive-sounds/sfx-sounds-powerup8');
    loadAudio(l, 'concede', J + 'neutral-sounds/sfx-sound-neutral2');
    loadAudio(l, 'fanfare', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'lose', J + 'neutral-sounds/sfx-sound-neutral7');
    loadQuickChat(l);
  },
  menuDecor: menuTable,
  // varnished table wood, green felt, a ball and a toy player behind the logo (theme.ts)
  menuTheme: FOOS_THEME,
  // its own boot intro (intro.ts): the red striker's goal past a fooled keeper, confetti, then the logo
  intro: FOOS_INTRO,
  // the camera: behind your goal or the TV view from the long side (camera.ts), in the menu's option slot
  menuOption: cameraOption,
  // desktop: the keys on the first match and along the bottom of the pause (src/core/key-help.ts).
  // A getter: the slide and rod keys follow the chosen camera (camera.ts keyRows).
  get keyHelp() { return keyRows(); },
  scenes: [PlayScene],
  strings: STRINGS,
});
