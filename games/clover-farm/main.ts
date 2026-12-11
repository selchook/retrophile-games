import { launch, loadAudio, loadSfx, t, KitButton, type GameMeta } from '@core';
import { World3D, THREE } from '@core/three';
import meta from './game.json';
import { PlayScene, CAM, grantDouble, doubleOffered } from './PlayScene';
import { STRINGS } from './strings';
import { loadKit, STEP_SOUNDS } from './kit';
import { buildFarm, setFill, setDayLight } from './world';
import { FarmView } from './view';
import { Sim } from './sim';
import { Bot } from './bot';
import { makeThumbs } from './thumbs';
import { FARM_THEME, BARN } from './theme';
import { prebakeScreens } from './screens';
import { confirmPanel } from './panel';
import { hasFarm, clearFarm } from './save';
import { PENS, PARCELS } from './layout';

launch({
  meta: meta as GameMeta,
  background: '#5e9a3c',
  physics: 'none',
  // desktop: the keys on the first day and along the bottom of the pause (src/core/key-help.ts)
  keyHelp: [
    { keys: ['W A S D', 'Up Down Left Right'], label: 'kh_move' },
    { keys: ['Space', 'E'], label: 'kh_use' },
    { keys: ['Q', '1 - 7'], label: 'kh_seed' },
    { keys: ['F'], label: 'kh_dog' },
    { keys: ['B'], label: 'kh_shop' },
    { keys: ['T'], label: 'kh_tasks' },
    { keys: ['M'], label: 'kh_map' },
    { keys: ['P'], label: 'kh_paths' },
    { keys: ['C V', '+ -'], label: 'kh_camera' },
    { keys: ['H'], label: 'kh_home' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  // the pad: LT ends the day, RT opens the tasks (the rest is the core's map: Y opens the shop as K, Back the map as M)
  gamepad: { lt: 'KeyH', rt: 'KeyT' },
  // the result screen may offer the session's coins once more after a rewarded ad (to spend on
  // the farm; the score, the farm's value, does not change)
  ads: { double: { show: () => doubleOffered(), grant: () => grantDouble() } },
  preload(scene) {
    const l = scene.load;
    loadKit(l);
    const J = 'oga/junkala-sfx/general-sounds/';
    for (let k = 0; k < STEP_SOUNDS; k++) loadSfx(l, 'step' + k, 'sfx-impact/audio/footstep_grass_00' + k);
    loadSfx(l, 'splash', 'sfx-interface/audio/drop_002');
    loadSfx(l, 'plant', 'sfx-impact/audio/impactsoft_medium_000');
    loadSfx(l, 'hay', 'sfx-impact/audio/impactplank_medium_000');
    loadSfx(l, 'whoosh', 'sfx-foley/audio/woosh/woosh2');
    loadSfx(l, 'bell', 'sfx-impact/audio/impactbell_heavy_000');
    loadAudio(l, 'harvest', J + 'interactions/sfx-sounds-interaction2');
    loadAudio(l, 'collect', J + 'positive-sounds/sfx-sounds-powerup4');
    loadAudio(l, 'coin', J + 'coins/sfx-coin-double2');
    loadAudio(l, 'coins', J + 'coins/sfx-coin-cluster3');
    loadAudio(l, 'order', J + 'interactions/sfx-sounds-interaction5');
    loadAudio(l, 'miss', J + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'ripe', J + 'simple-bleeps/sfx-sounds-blip2');
    loadAudio(l, 'alert', J + 'simple-bleeps/sfx-sounds-blip6');
    loadAudio(l, 'buy', J + 'positive-sounds/sfx-sounds-powerup3');
    loadAudio(l, 'dayStart', J + 'positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'fanfare', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
  },
  menuDecor(scene) {
    // a live farm behind the menu: the autopilot works a farm of a few parcels, the camera drifts over it
    const world = new World3D(scene, { fov: CAM.fov, near: 0.5, far: 260, background: 0xa9d8f0, fog: { color: 0xa9d8f0, near: 50, far: 130 } });
    const sun = world.addLights({ extent: 26, dir: [-0.5, 1, 0.5], intensity: 2.2, ambient: 1.6, sky: 0xeaf6ff, ground: 0x6a7a4a });
    const hemi = world.scene.children.find((o) => (o as THREE.HemisphereLight).isHemisphereLight) as THREE.HemisphereLight;
    const farm = buildFarm(world.scene, t('market'));
    const sim = new Sim(null, 41);
    const bot = new Bot(sim, 0.25);
    sim.s.level = 7;
    for (const i of [0, 1]) { sim.s.coins += sim.parcelPrice(); sim.buyParcel(i); }
    for (let k = 0; k < 12; k++) { sim.s.coins += 900; bot.manage(); }
    sim.s.plotsOpen = 12;
    sim.s.penFood = sim.s.penFood.map(() => 10);
    sim.s.coopFood = 10;
    farm.clouds.set(sim.s.owned);
    const view = new FarmView(world.scene);
    // the order and shop pictures, made here so the first round starts at once
    makeThumbs(scene, world.renderer);
    // start mid-morning: crops up, the animals out
    for (let i = 0; i < 1200; i++) { sim.update(1 / 30, bot.update(1 / 30)); sim.events.length = 0; }
    view.settle(sim);
    let time = 0;
    const focus = new THREE.Vector3();
    world.onFrame = (dt) => {
      time += dt;
      sim.update(dt, bot.update(dt));
      sim.events.length = 0;
      // the farm never runs dry behind the menu
      if (sim.s.coins < 200) sim.s.coins += 200;
      view.update(dt, sim, null);
      farm.blades.rotation[farm.bladesAxis] += dt * 0.9;
      PENS.forEach((_, i) => setFill(farm.fills[i], sim.s.penFood[i] / 12));
      setFill(farm.fills[PENS.length], sim.s.coopFood / 12);
      farm.clouds.update(dt);
      focus.set(Math.sin(time * 0.05) * 12 + 4, 0, -2 + Math.cos(time * 0.04) * 4);
      setDayLight(world.scene, { hemi, sun }, 0.42, focus);
      world.camera.position.set(focus.x, 24, focus.z + 21);
      world.camera.lookAt(focus.x, 0, focus.z - 1);
    };
    void PARCELS;
  },
  // a fresh start, on the menu once a farm is saved (with a question first)
  menuOption: {
    show: () => hasFarm(),
    build(scene, x, y) {
      const b = new KitButton(scene, x, y, { w: 250, h: 70, color: BARN, label: t('newFarm'), style: { size: 26 } }, () => {
        confirmPanel(scene, {
          title: t('newFarmQ'), body: t('newFarmBody'), yes: t('newFarmYes'), no: t('no'), keys: () => true,
          onYes: () => { clearFarm(); b.destroy(); },
        });
      });
    },
  },
  // barn boards, a ledger card, a split-rail fence and a red barn under a clover (theme.ts); the
  // panels, the summary and the callouts in the same look (screens.ts paints them under the intro)
  menuTheme: { ...FARM_THEME, prebake: prebakeScreens },
  scenes: [PlayScene],
  strings: STRINGS,
});
