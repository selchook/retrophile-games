import { launch, loadAudio, loadSfx, t, type GameMeta } from '@core';
import { World3D, THREE } from '@core/three';
import meta from './game.json';
import { PlayScene, CAM } from './PlayScene';
import { STRINGS } from './strings';
import { loadKit } from './kit';
import { buildFarm, setFill, setDayLight } from './world';
import { FarmView } from './view';
import { Sim } from './sim';
import { Bot } from './bot';
import { makeThumbs } from './thumbs';
import { FARM_THEME } from './theme';
import { prebakeScreens } from './screens';

launch({
  meta: meta as GameMeta,
  background: '#5e9a3c',
  physics: 'none',
  difficulty: true,
  // desktop: the keys on the first day and along the bottom of the pause (src/core/key-help.ts)
  keyHelp: [
    { keys: ['W A S D', 'Up Down Left Right'], label: 'kh_move' },
    { keys: ['Space', 'E'], label: 'kh_use' },
    { keys: ['Q', '1 2 3 4'], label: 'kh_seed' },
    { keys: ['F'], label: 'kh_dog' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  // a lost run may go on once after a rewarded ad: two hearts back, the same day goes on
  ads: { continue: (play) => (play as PlayScene).revive() },
  preload(scene) {
    const l = scene.load;
    loadKit(l);
    const J = 'oga/junkala-sfx/general-sounds/';
    loadSfx(l, 'step1', 'sfx-impact/audio/footstep_grass_000');
    loadSfx(l, 'step2', 'sfx-impact/audio/footstep_grass_002');
    loadSfx(l, 'plant', 'sfx-impact/audio/impactsoft_medium_000');
    loadSfx(l, 'water', 'sfx-interface/audio/drop_002');
    loadSfx(l, 'hay', 'sfx-impact/audio/impactplank_medium_000');
    loadSfx(l, 'whoosh', 'sfx-foley/audio/woosh/woosh2');
    loadSfx(l, 'bell', 'sfx-impact/audio/impactbell_heavy_000');
    loadAudio(l, 'harvest', J + 'interactions/sfx-sounds-interaction2');
    loadAudio(l, 'collect', J + 'positive-sounds/sfx-sounds-powerup4');
    loadAudio(l, 'deliver', J + 'interactions/sfx-sounds-interaction10');
    loadAudio(l, 'coin', J + 'coins/sfx-coin-double2');
    loadAudio(l, 'coins', J + 'coins/sfx-coin-cluster3');
    loadAudio(l, 'star', J + 'coins/sfx-coin-double4');
    loadAudio(l, 'order', J + 'interactions/sfx-sounds-interaction5');
    loadAudio(l, 'miss', J + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'wilt', J + 'neutral-sounds/sfx-sound-neutral3');
    loadAudio(l, 'ripe', J + 'simple-bleeps/sfx-sounds-blip2');
    loadAudio(l, 'alert', J + 'simple-bleeps/sfx-sounds-blip6');
    loadAudio(l, 'bark', J + 'high-pitched-sounds/sfx-sounds-high3');
    loadAudio(l, 'buy', J + 'positive-sounds/sfx-sounds-powerup3');
    loadAudio(l, 'dayStart', J + 'positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'fanfare', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
  },
  menuDecor(scene) {
    // a live farm behind the menu: the autopilot works it on day 4, the camera drifts over it
    const world = new World3D(scene, { fov: CAM.fov, near: 0.5, far: 170, background: 0xa9d8f0, fog: { color: 0xa9d8f0, near: 50, far: 120 } });
    const sun = world.addLights({ extent: 26, dir: [-0.5, 1, 0.5], intensity: 2.2, ambient: 1.6, sky: 0xeaf6ff, ground: 0x6a7a4a });
    const hemi = world.scene.children.find((o) => (o as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight;
    const farm = buildFarm(world.scene, t('market'));
    const sim = new Sim('normal', 41);
    for (const id of ['plots', 'plots', 'sprinkler', 'cow', 'alpaca'] as const) { sim.coins += 400; sim.buy(id); }
    while (sim.day < 4) { sim.startDay(); if (sim.day < 4) { sim.orders = []; sim.clock = sim.tune.dayLen; sim.update(0.001); } }
    const view = new FarmView(world.scene);
    // the order and upgrade pictures, made here so the first round starts at once
    makeThumbs(scene, world.renderer);
    const bot = new Bot(sim, 0.25);
    // start mid-morning: crops up, the animals out
    for (let i = 0; i < 900; i++) { sim.update(1 / 30, bot.update(1 / 30)); sim.events.length = 0; }
    for (let i = 0; i < 30; i++) view.update(1 / 30, sim, null);
    let time = 0;
    const focus = new THREE.Vector3();
    world.onFrame = (dt) => {
      time += dt;
      sim.update(dt, bot.update(dt));
      for (const ev of sim.events) if (ev.type === 'water') view.water(sim.plots[ev.plot]);
      sim.events.length = 0;
      // the day loops (never ends, never lost)
      sim.hearts = sim.tune.hearts;
      if (sim.clock > sim.tune.dayLen * 0.7) sim.clock = sim.tune.dayLen * 0.25;
      view.update(dt, sim, null);
      farm.blades.rotation[farm.bladesAxis] += dt * 0.9;
      setFill(farm.feedFill, sim.feed);
      setFill(farm.waterFill, sim.trough);
      focus.set(Math.sin(time * 0.06) * 7 - 1, 0, -1.5);
      setDayLight(world.scene, { hemi, sun }, 0.42, focus);
      world.camera.position.set(focus.x, 22, focus.z + 19);
      world.camera.lookAt(focus.x, 0, focus.z - 1);
    };
  },
  // barn boards, a ledger card, a split-rail fence and a red barn under a clover (theme.ts); the
  // day's cards, the summary and the shop in the same look (screens.ts paints them under the intro)
  menuTheme: { ...FARM_THEME, prebake: prebakeScreens },
  scenes: [PlayScene],
  strings: STRINGS,
});
