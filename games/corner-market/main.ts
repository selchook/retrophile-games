import Phaser from 'phaser';
import { launch, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { loadKit } from './kit';
import { MARKET_THEME } from './theme';
import { View } from './view';
import { Sim } from './sim';
import { Bot } from './bot';
import { DAYS, STEP, tune, noUpgrades } from './defs';

/** The day that plays behind the menu (a busy one, every good on sale, the helper and the self-checkout bought). */
const MENU_DAY = 7;

launch({
  meta: meta as GameMeta,
  jingles: 'casual', // the result screen's victory and record jingles (src/core/jingles.ts)
  background: '#3a1a1a',
  physics: 'none',
  difficulty: true,
  // desktop: the keys along the bottom of the first day and of the pause (src/core/key-help.ts)
  keyHelp: [
    { keys: ['W A S D', 'Up Down Left Right'], label: 'kh_move' },
    { keys: ['Space', 'Shift'], label: 'kh_dash' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  ads: { continue: (play) => (play as PlayScene).revive() },
  preload(scene) {
    const l = scene.load;
    loadKit(l);
    const J = 'oga/junkala-sfx/';
    // the shop floor
    loadSfx(l, 'pick', 'sfx-interface/audio/select_002');
    loadSfx(l, 'put', 'sfx-interface/audio/drop_002');
    loadSfx(l, 'swap', 'sfx-interface/audio/switch_002');
    loadSfx(l, 'take', 'sfx-interface/audio/pluck_001');
    loadAudio(l, 'beep', J + 'general-sounds/simple-bleeps/sfx-sounds-blip8');
    loadAudio(l, 'coin', J + 'general-sounds/coins/sfx-coin-double2');
    loadAudio(l, 'cash', J + 'general-sounds/coins/sfx-coin-cluster3');
    loadAudio(l, 'bell', J + 'general-sounds/simple-bleeps/sfx-sounds-blip6');
    loadAudio(l, 'vip', J + 'general-sounds/positive-sounds/sfx-sounds-powerup5');
    loadAudio(l, 'warn', J + 'general-sounds/simple-bleeps/sfx-sounds-blip3');
    loadAudio(l, 'sad', J + 'general-sounds/negative-sounds/sfx-sounds-negative1');
    loadSfx(l, 'dash', 'sfx-foley/audio/woosh/woosh4');
    loadAudio(l, 'splash', J + 'general-sounds/weird-sounds/sfx-sound-mechanicalnoise2');
    loadAudio(l, 'slip', J + 'movement/jumping-and-landing/sfx-movement-jump3');
    loadAudio(l, 'wipe', J + 'general-sounds/positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'rush', J + 'general-sounds/positive-sounds/sfx-sounds-powerup4');
    loadAudio(l, 'closing', J + 'general-sounds/positive-sounds/sfx-sounds-powerup1');
    // the screens and the day's end
    loadAudio(l, 'move', J + 'general-sounds/menu-sounds/sfx-menu-move1');
    loadAudio(l, 'deny', J + 'general-sounds/negative-sounds/sfx-sounds-error2');
    loadAudio(l, 'buy', J + 'general-sounds/coins/sfx-coin-cluster5');
    loadAudio(l, 'star', J + 'general-sounds/positive-sounds/sfx-sounds-powerup9');
    loadAudio(l, 'fanfare', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'lose', J + 'general-sounds/negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'tick', J + 'general-sounds/coins/sfx-coin-single3');
    loadAudio(l, 'start', J + 'general-sounds/menu-sounds/sfx-menu-select2');
  },
  menuDecor(scene) {
    // behind the menu: a busy day minded by the autopilot, the camera swaying slowly over the shop
    const view = new View(scene, { quality: 0.8, decor: true });
    const up = { ...noUpgrades(), helper: 1, selfcheck: 1, toys: 1, shelves: 1 };
    let sim: Sim, bot: Bot;
    let acc = 0;
    const fresh = () => {
      sim = new Sim(DAYS[MENU_DAY - 1], tune(true), up, MENU_DAY);
      bot = new Bot(0.9);
      view.build(sim);
      for (let k = 0; k < 600; k++) { sim.input = bot.drive(sim, STEP); sim.step(); }
      sim.events.length = 0;
      acc = 0;
    };
    fresh();
    view.world.onFrame = (dt) => {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n++ < 3) { acc -= STEP; sim.input = bot.drive(sim, STEP); sim.step(); view.apply(sim.events.splice(0)); }
      if (acc > STEP) acc = 0;
      if (sim.state === 'done') fresh();
      view.sync(dt);
    };
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { view.world.onFrame = null; });
  },
  menuTheme: MARKET_THEME,
  scenes: [PlayScene],
  strings: STRINGS,
});
