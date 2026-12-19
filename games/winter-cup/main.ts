import { launch, loadAudio, loadSfx, kenney, t, loadQuickChat, type GameMeta } from '@core';
import { World3D, loadKenney3d, THREE } from '@core/three';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { Athlete } from './athlete';
import { loadCast, playerKey, pickRivals } from './cast';
import { Venues, TEAM_COLORS } from './venue';
import { loadScenery } from './scenery';
import { Snowfall } from './fx3d';
import { makeCrowdSounds } from './crowd-audio';
import { ovalAt, inBend } from './physics';
import { FROST_THEME } from './theme';
import { WINTER_INTRO } from './intro';

/** One lap of the oval (m). */
const LAP = 220 + 2 * Math.PI * 29;

launch({
  meta: meta as GameMeta,
  background: '#16325c',
  physics: 'none',
  difficulty: true,
  // desktop: the keys as caps (pause strip, the menu's how-to, the first event's start)
  keyHelp: [
    { keys: ['A D', 'Left Right'], label: 'kh_lr' },
    { keys: ['Space'], label: 'kh_action' },
    { keys: ['S', 'Down'], label: 'kh_tuck' },
    { keys: ['W', 'Up'], label: 'kh_aim' },
    { keys: ['Shift', 'X'], label: 'kh_breathe' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  music: { menu: 'title', play: 'level2' },
  preload(scene) {
    const l = scene.load;
    // rigged 3D athletes (Kenney Mini Characters): the player's model, the online opponent's,
    // every male rival and the starter
    loadCast(l);
    for (const [key, name] of [['light', 'lightPostLarge'], ['flagRed', 'flagRed'], ['flagGreen', 'flagGreen'], ['towerRed', 'bannerTowerRed'], ['towerGreen', 'bannerTowerGreen'], ['fence', 'fenceStraight']]) {
      loadKenney3d(l, key, 'racing-kit', name);
    }
    for (const [key, name] of [['snowman', 'snowman-hat'], ['lantern', 'lantern'], ['sledKit', 'sled'], ['pile', 'snow-pile'], ['treeA', 'tree-snow-a'], ['treeB', 'tree-snow-b'], ['treeC', 'tree-snow-c']]) {
      loadKenney3d(l, key, 'holiday-kit', name);
    }
    l.image('medal-gold', kenney('medals/png/shaded_medal4.png'));
    l.image('medal-silver', kenney('medals/png/shaded_medal3.png'));
    l.image('medal-bronze', kenney('medals/png/shaded_medal2.png'));
    // the venues' winter dressing: Holiday Kit cabins, benches, lanterns, rocks; Mini Forest pines
    loadScenery(l);
    loadQuickChat(l);
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'gun', J + 'weapons/single-shot-sounds/sfx-weapon-singleshot3');
    loadAudio(l, 'whistle', J + 'general-sounds/weird-sounds/sfx-sound-refereewhistle');
    loadAudio(l, 'jump', J + 'movement/jumping-and-landing/sfx-movement-jump10');
    loadAudio(l, 'land', J + 'movement/jumping-and-landing/sfx-movement-jump10-landing');
    loadAudio(l, 'finish', J + 'general-sounds/positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'go', J + 'general-sounds/positive-sounds/sfx-sounds-powerup1');
    loadAudio(l, 'gold', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'podium', J + 'general-sounds/fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'medal', J + 'general-sounds/coins/sfx-coin-double2');
    loadAudio(l, 'record', J + 'general-sounds/positive-sounds/sfx-sounds-powerup4');
    loadAudio(l, 'lose', J + 'general-sounds/negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'tick', J + 'general-sounds/menu-sounds/sfx-menu-move2');
    loadAudio(l, 'warn', J + 'general-sounds/simple-bleeps/sfx-sounds-blip9');
    loadAudio(l, 'clear', J + 'general-sounds/coins/sfx-coin-single2');
    loadAudio(l, 'stumble', J + 'general-sounds/simple-damage-sounds/sfx-damage-hit3');
    loadAudio(l, 'missbeat', J + 'general-sounds/negative-sounds/sfx-sounds-error2');
    loadSfx(l, 'swish', 'sfx-foley/audio/woosh/woosh2');
    loadSfx(l, 'wind', 'sfx-foley/audio/woosh/woosh6');
    loadSfx(l, 'knock', 'sfx-foley/audio/rocks/stonehit2');
    loadSfx(l, 'brush', 'sfx-impact/audio/footstep_snow_001');
    loadSfx(l, 'step', 'sfx-impact/audio/footstep_snow_003');
    loadSfx(l, 'wall', 'sfx-impact/audio/impactsoft_heavy_001');
    loadSfx(l, 'thud', 'sfx-impact/audio/impactsoft_heavy_003');
    // the laser biathlon: a soft electronic shot, a metallic clink on a hit, a dull tick on a miss
    loadAudio(l, 'pew', J + 'weapons/lasers/sfx-wpn-laser8');
    loadSfx(l, 'clink', 'sfx-impact/audio/impactplate_light_001');
    loadSfx(l, 'dud', 'sfx-impact/audio/impactsoft_medium_000');
  },
  menuDecor(scene) {
    makeCrowdSounds(scene.game);
    // the rink under falling snow: three skaters lapping the oval, the player first
    const world = new World3D(scene, { background: 0xbcd8f0, fog: { color: 0xd6e7f6, near: 60, far: 320 }, fov: 44, far: 1300 });
    world.addLights({ sky: 0xeaf4ff, ground: 0xaebfd6, ambient: 1.8, intensity: 2.3, extent: 40, dir: [-0.5, 1, 0.45] });
    const v = new Venues(world, t('cup'));
    v.use(v.rink);
    scene.events.once('shutdown', () => v.rink.mirror.dispose());
    const snow = new Snowfall(world.scene, 1100, new THREE.Vector3(24, 12, 24), 0.14);
    const keys = [playerKey(), ...pickRivals(2).map((r) => r.key)];
    const skaters = keys.map((key, i) => {
      const a = new Athlete(key, TEAM_COLORS[i]);
      a.wearSkates(true);
      a.setPose('skate', 'static');
      a.pitch = 0.72;
      v.rink.group.add(a.root);
      return { a, s: 60 - i * 3.5, lane: i % 2 ? 1.6 : -1.6, v: 12.5, k: i * 1.7 };
    });
    scene.events.once('shutdown', () => skaters.forEach((k) => k.a.dispose()));
    // a tracking shot from the infield: landscape keeps the skaters left of the logo, portrait
    // in the band between the logo and PLAY (the camera looks down in front of them)
    const land = scene.scale.width > scene.scale.height;
    const camAt = (lead: number) => {
      const c = ovalAt(lead + (land ? 2 : 0), land ? -20 : -24), l = ovalAt(lead - (land ? 13 : 0), land ? -4 : -9);
      world.camera.position.set(c.x, land ? 4 : 5, c.z);
      world.camera.lookAt(l.x, land ? -1.2 : 0, l.z);
      world.followSun(world.camera.position);
      v.sky.position.copy(world.camera.position);
    };
    camAt(skaters[0].s);
    let lead = skaters[0].s;
    world.onFrame = (dt) => {
      const time = performance.now() / 1000;
      for (const c of v.crowds) c.crowd.update(dt, time);
      for (const k of skaters) {
        k.s = (k.s + (k.v + Math.sin(time * 0.5 + k.k) * 0.6) * dt) % LAP;
        const p = ovalAt(k.s, k.lane);
        k.a.root.position.set(p.x, 0, p.z);
        k.a.face(p.a);
        const bend = inBend(k.s);
        k.a.phase = bend ? -Math.PI / 2 : Math.sin(time * Math.PI / 0.6 + k.s) > 0 ? Math.PI / 2 : -Math.PI / 2;
        k.a.amount = 0.3 + 0.7 * Math.abs(Math.sin(time * Math.PI / (bend ? 0.45 : 0.6) + k.s));
        k.a.roll += ((bend ? 0.38 : 0) - k.a.roll) * Math.min(1, dt * 5);
        k.a.update(dt);
      }
      // the camera eases after the group (the middle skater), smoothing the bends
      const mid = skaters[1].s;
      const d = ((((mid - lead) % LAP) + LAP * 1.5) % LAP) - LAP / 2;
      lead += d * Math.min(1, dt * 2);
      lead %= LAP;
      camAt(lead);
      snow.update(dt, time, world.camera.position, 0.5);
    };
  },
  // ice blocks under snow, a frame of icicles, an ice crystal behind the logo (theme.ts)
  menuTheme: FROST_THEME,
  // its own boot intro (intro.ts): a ski jumper flies and lands a telemark
  intro: WINTER_INTRO,
  scenes: [PlayScene],
  strings: STRINGS,
});
