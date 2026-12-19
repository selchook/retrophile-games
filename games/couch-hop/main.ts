import Phaser from 'phaser';
import { launch, loadAudio, loadSfx, type GameMeta } from '@core';
import { THREE } from '@core/three';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { loadKit } from './kit';
import { COUCH_THEME } from './menu';
import { View } from './view';
import { Sim, buildLevel, type Input } from './sim';
import { ROOMS } from './rooms';
import { TUNING } from './defs';
import { COUCH_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#2a2346',
  physics: 'none',
  difficulty: true,
  music: { menu: 'select', play: 'stage1' },
  // desktop: the keys on the first room and along the bottom of the pause (src/core/key-help.ts)
  keyHelp: [
    { keys: ['W A S D', 'Up Down Left Right'], label: 'kh_move' },
    { keys: ['Space'], label: 'kh_jump' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  preload(scene) {
    const l = scene.load;
    loadKit(l);
    const J = 'oga/junkala-sfx/';
    // the hero
    loadAudio(l, 'jump', J + 'movement/jumping-and-landing/sfx-movement-jump8');
    loadSfx(l, 'land', 'sfx-impact/audio/impactsoft_medium_001');
    loadAudio(l, 'bed', J + 'movement/jumping-and-landing/sfx-movement-jump12');
    loadSfx(l, 'soft', 'sfx-impact/audio/impactsoft_heavy_000');
    loadAudio(l, 'hot', J + 'general-sounds/weird-sounds/sfx-sound-vaporizing');
    loadSfx(l, 'hop', 'sfx-foley/audio/woosh/woosh4');
    loadAudio(l, 'safe', J + 'general-sounds/simple-bleeps/sfx-sounds-blip4');
    // the room
    loadSfx(l, 'creak', 'sfx-impact/audio/impactwood_light_002');
    loadSfx(l, 'crumble', 'sfx-impact/audio/impactplank_medium_003');
    loadSfx(l, 'back', 'sfx-impact/audio/impactsoft_medium_002');
    // pick-ups
    loadAudio(l, 'cookie', J + 'general-sounds/coins/sfx-coin-single3');
    loadAudio(l, 'teddy', J + 'general-sounds/positive-sounds/sfx-sounds-powerup9');
    loadAudio(l, 'heart', J + 'general-sounds/positive-sounds/sfx-sounds-powerup4');
    // the round
    loadAudio(l, 'clear', J + 'general-sounds/fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lose', J + 'general-sounds/negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'tip', J + 'general-sounds/menu-sounds/sfx-menu-move4');
    // screens
    loadAudio(l, 'deny', J + 'general-sounds/negative-sounds/sfx-sounds-error1');
    loadAudio(l, 'move', J + 'general-sounds/menu-sounds/sfx-menu-move2');
    loadAudio(l, 'start', J + 'general-sounds/menu-sounds/sfx-menu-select2');
    loadAudio(l, 'go', J + 'general-sounds/positive-sounds/sfx-sounds-powerup2');
  },
  menuDecor(scene) {
    // behind the menu: the living room, the hero on the sofa bouncing now and then, the camera
    // drifting round it
    const view = new View(scene, { quality: 0.85 });
    const sim = new Sim(buildLevel(ROOMS[1]), TUNING.normal, 3);
    sim.god = true;
    // no cookies floating in front of the sofa
    sim.s.cookies.fill(true);
    const sofa = sim.level.pieces.find((p) => p.def.m === 'loungeSofa') ?? sim.level.pieces.find((p) => p.kind === 'soft')!;
    const seat = sofa.solids.reduce((a, b) => (b.top < a.top ? b : a));
    const h = sim.hero;
    h.x = (seat.x0 + seat.x1) / 2; h.z = (seat.z0 + seat.z1) / 2 + 0.05; h.y = seat.top; h.face = 0;
    h.sx = h.x; h.sy = h.y; h.sz = h.z;
    view.build(sim);
    const look = new THREE.Vector3(h.x, h.y + 0.7, h.z);
    const land = scene.scale.width > scene.scale.height;
    const cam = (t: number) => {
      const a = Math.sin(t * 0.12) * 0.55;
      const r = land ? 6.4 : 9.6;
      return new THREE.Vector3(look.x + Math.sin(a) * r, look.y + (land ? 2.6 : 3.6), look.z + Math.cos(a) * r);
    };
    // the hero beside the title (landscape) or beside PLAY (portrait), where the menu leaves room
    if (land) view.aim(1060, 250); else view.aim(632, 650);
    view.freeCam(cam(0), look, true);
    view.warm();
    let time = 0, acc = 0, nextHop = 2.2;
    view.world.onFrame = (dt) => {
      time += dt;
      acc += Math.min(dt, 0.1);
      let pressed = false;
      if (time > nextHop) { pressed = true; nextHop = time + 2.6 + Math.random() * 1.6; }
      while (acc >= 1 / 60) {
        acc -= 1 / 60;
        const inp: Input = { x: 0, z: 0, jump: pressed, jumpPressed: pressed };
        pressed = false;
        sim.step(inp);
        // stay on the sofa
        h.x += ((seat.x0 + seat.x1) / 2 - h.x) * 0.1; h.z += ((seat.z0 + seat.z1) / 2 + 0.05 - h.z) * 0.1;
        h.vx = h.vz = 0;
        if (h.state !== 'play') { h.state = 'play'; h.y = seat.top; h.grounded = true; }
        view.sync(sim, 1 / 60, sim.events.splice(0));
      }
      h.face = Math.sin(time * 0.4) * 0.4;
      view.freeCam(cam(time), look);
    };
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => view.dispose());
  },
  menuTheme: COUCH_THEME,
  // its own boot intro (intro.ts): the child hops bed, sofa and bookcase to the door
  intro: COUCH_INTRO,
  scenes: [PlayScene],
  strings: STRINGS,
});
