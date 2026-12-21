// Skate Street: a 3D street-skating lane runner. Three lanes, the board rolls on by itself; ollie
// over pallets and parked cars, grind rails, ledges and benches, fly off ramps with flips and grabs,
// manual between pieces and chain it all into combos. An eight-course tour through five districts,
// and an endless street that only ends when the boards run out.
import { launch, loadAudio, loadSfx, isLandscape, type GameMeta } from '@core';
import { playerCharacter3d } from '@core/three';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { loadKit } from './kit';
import { View } from './view';
import { Sim, NO_INPUT } from './sim';
import { Bot, SKILL } from './bot';
import { poseOf } from './rider';
import { STEP, TUNING } from './defs';
import { STREET_THEME } from './theme';

launch({
  meta: meta as GameMeta,
  background: '#1b1726',
  physics: 'none',
  difficulty: true,
  jingles: 'sports',
  keyHelp: [
    { keys: ['A D', 'Left Right'], label: 'kh_lane' },
    { keys: ['Space', 'W Up'], label: 'kh_ollie' },
    { keys: ['J', 'X'], label: 'kh_flip' },
    { keys: ['K'], label: 'kh_grab' },
    { keys: ['S', 'Down'], label: 'kh_manual' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  preload(scene) {
    const l = scene.load;
    loadKit(l);
    const I = 'sfx-impact/audio/', F = 'sfx-foley/audio/', J = 'oga/junkala-sfx/general-sounds/';
    loadSfx(l, 'roll-src', F + 'rocks/stonedrag3');
    loadSfx(l, 'ledge-src', F + 'rocks/stonedrag1');
    loadSfx(l, 'grind-src', F + 'swords/swordslide1');
    loadSfx(l, 'lane', F + 'woosh/woosh4');
    loadSfx(l, 'launch', F + 'woosh/woosh2');
    loadSfx(l, 'flip', F + 'woosh/woosh7');
    loadSfx(l, 'grab', F + 'woosh/woosh6');
    loadSfx(l, 'whoosh', F + 'woosh/woosh4');
    loadSfx(l, 'clank', F + 'plating/plateshit4');
    loadSfx(l, 'ledgeHit', F + 'rocks/stonehit2');
    loadSfx(l, 'pop', I + 'impactplank_medium_001');
    loadSfx(l, 'flick', I + 'impactwood_light_002');
    loadSfx(l, 'land', I + 'impactwood_medium_002');
    loadSfx(l, 'land2', I + 'impactwood_heavy_003');
    loadSfx(l, 'landWood', I + 'impactplank_medium_003');
    loadSfx(l, 'landMetal', I + 'impactmetal_light_002');
    loadSfx(l, 'push', I + 'footstep_concrete_002');
    loadSfx(l, 'crash', I + 'impactpunch_heavy_001');
    loadAudio(l, 'bail', J + 'simple-damage-sounds/sfx-damage-hit2');
    loadAudio(l, 'trick', J + 'simple-bleeps/sfx-sounds-blip3');
    loadAudio(l, 'sticker', J + 'coins/sfx-coin-single3');
    loadAudio(l, 'bank', J + 'coins/sfx-coin-single1');
    loadAudio(l, 'combo', J + 'coins/sfx-coin-double3');
    loadAudio(l, 'comboBig', J + 'coins/sfx-coin-cluster5');
    loadAudio(l, 'goal', J + 'fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'district', J + 'positive-sounds/sfx-sounds-powerup5');
    loadAudio(l, 'speedUp', J + 'simple-bleeps/sfx-sounds-blip9');
    loadAudio(l, 'revived', J + 'positive-sounds/sfx-sounds-powerup13');
    loadAudio(l, 'star', J + 'positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'lastBoard', J + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'tick', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move1');
    loadAudio(l, 'start', J + 'menu-sounds/sfx-menu-select2');
    loadAudio(l, 'deny', J + 'negative-sounds/sfx-sounds-error3');
  },
  menuDecor(scene) {
    // a live rider skates the endless street behind the menu (an easy bot, its board never runs out)
    let seed = 3;
    let sim = new Sim(0, TUNING.easy, seed, 99);
    let bot = new Bot(sim, SKILL.good, seed);
    const view = new View(scene, { menu: true, districtAt: (d) => sim.course.districtAt(d) });
    view.addRider(playerCharacter3d());
    // landscape: the rider at the right of PLAY; portrait: the picture moved up, the rider just over PLAY
    if (isLandscape()) { view.sideShift = -2.4; view.camDist = 1.15; }
    else { view.camDist = 1.05; view.shiftY = 0.34; }
    let acc = 0;
    view.world.onFrame = (dt) => {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        sim.step(STEP, sim.over ? NO_INPUT : bot.input(STEP));
        sim.events.length = 0;
        if (sim.over || sim.d > 1500) {
          seed++;
          sim = new Sim(0, TUNING.easy, seed, 99);
          bot = new Bot(sim, SKILL.good, seed);
          view.reset({ districtAt: (d) => sim.course.districtAt(d) });
        }
      }
      view.sync(sim, poseOf(sim), dt);
    };
  },
  menuTheme: STREET_THEME,
  ads: { continue: (scene) => (scene as PlayScene).revive() },
  scenes: [PlayScene],
  strings: STRINGS,
});
