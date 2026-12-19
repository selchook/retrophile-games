import { launch, loadAudio, loadSfx, isLandscape, peerCharacter, type GameMeta } from '@core';
import { World3D, THREE, loadKenney3d, loadCharacter3d, playerCharacter3d, miniKey, CHARACTER_MODELS } from '@core/three';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { CORRIDOR_THEME } from './theme';
import { Kit, RoomView, Twin } from './view';
import { parseRoom } from './sim';
import { CORRIDOR_INTRO } from './intro';

/** The menu's little room: the twins either side of a lit crystal, turning slowly. */
const MENU_ROOM = [
  '#####',
  '#>.C#',
  '#1.2#',
  '#####',
];

launch({
  meta: meta as GameMeta,
  background: '#c9d3ef',
  physics: 'none',
  // calm tracks: the stage-select tune on the menu, the gentle ending theme in the rooms
  music: { menu: 'select', play: 'ending' },
  // desktop: the keys on the first room and along the bottom of the pause (src/core/key-help.ts)
  keyHelp: [
    { keys: ['Left Right Up Down', 'W A S D'], label: 'kh_move' },
    { keys: ['Space', 'E'], label: 'kh_use' },
    { keys: ['Q', 'Tab'], label: 'kh_swap' },
    { keys: ['Z'], label: 'kh_undo' },
    { keys: ['R'], label: 'kh_reset' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  preload(scene) {
    const l = scene.load;
    // the twins: the player's own character and the partner's (online: the other player's)
    loadCharacter3d(l);
    loadCharacter3d(l, peerCharacter());
    loadKenney3d(l, 'crate', 'platformer-kit', 'crate');
    loadKenney3d(l, 'lever', 'platformer-kit', 'lever');
    loadKenney3d(l, 'jewel', 'platformer-kit', 'jewel');
    loadKenney3d(l, 'plant', 'nature-kit', 'plant_bushDetailed');
    loadKenney3d(l, 'bush', 'nature-kit', 'plant_bush');
    loadKenney3d(l, 'flowerA', 'nature-kit', 'flower_redA');
    loadKenney3d(l, 'flowerB', 'nature-kit', 'flower_yellowA');
    loadKenney3d(l, 'pot', 'nature-kit', 'pot_large');
    for (let i = 0; i < 4; i++) loadSfx(l, 'step' + i, `sfx-impact/audio/footstep_carpet_00${i}`);
    loadSfx(l, 'push', 'sfx-impact/audio/impactplank_medium_000');
    loadSfx(l, 'bump', 'sfx-impact/audio/impactsoft_medium_000');
    loadSfx(l, 'drop', 'sfx-impact/audio/impactsoft_heavy_000');
    loadSfx(l, 'plate', 'sfx-interface/audio/toggle_001');
    loadSfx(l, 'plateOff', 'sfx-interface/audio/toggle_002');
    loadSfx(l, 'door', 'sfx-interface/audio/maximize_003');
    loadSfx(l, 'doorClose', 'sfx-interface/audio/minimize_003');
    loadSfx(l, 'lever', 'sfx-interface/audio/switch_002');
    loadSfx(l, 'mirror', 'sfx-impact/audio/impactglass_light_001');
    loadSfx(l, 'crystal', 'sfx-impact/audio/impactbell_heavy_000');
    loadSfx(l, 'chime', 'sfx-interface/audio/glass_002');
    loadSfx(l, 'undo', 'sfx-interface/audio/back_002');
    loadSfx(l, 'swap', 'sfx-interface/audio/select_003');
    loadSfx(l, 'exit', 'sfx-interface/audio/confirmation_002');
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'reset', J + 'movement/portals-and-transitions/sfx-movement-portal2');
    loadAudio(l, 'whoosh', J + 'movement/portals-and-transitions/sfx-movement-portal1');
    loadAudio(l, 'clear', J + 'general-sounds/positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'star', J + 'general-sounds/coins/sfx-coin-single5');
    loadAudio(l, 'fanfare', J + 'general-sounds/fanfares/sfx-sounds-fanfare2');
  },
  menuDecor(scene) {
    // a tiny room turning slowly: in portrait above the logo, in landscape beside it
    const world = new World3D(scene, { background: null, shadows: true, fov: 34 });
    world.addLights({ sky: 0xf4eeff, ground: 0x9c8fb8, ambient: 1.9, intensity: 1.6, sun: 0xfff1dc, dir: [-0.45, 1, 0.55], extent: 5 });
    const kit = new Kit();
    scene.events.once('shutdown', () => kit.dispose());
    const room = parseRoom({ grid: MENU_ROOM });
    const view = new RoomView(kit, room, 99, new THREE.Vector3(), room.start);
    const twins = [new Twin(kit, playerCharacter3d(), 0), new Twin(kit, miniKey(CHARACTER_MODELS[peerCharacter()]), 1)];
    twins.forEach((tw, k) => { tw.place(view.local(room.start.tw[k]), 2); view.group.add(tw.root); });
    const stage = new THREE.Group();
    stage.add(view.group);
    world.scene.add(stage);
    if (isLandscape()) {
      // right of the logo and PLAY, above the how-to card
      stage.scale.setScalar(0.5);
      stage.position.set(3.7, 1.25, 0);
      world.camera.position.set(0, 6, 9.5);
      world.camera.lookAt(0, 0.6, 0);
    } else {
      // portrait: in the free band above the logo
      stage.scale.setScalar(0.4);
      stage.position.set(0, 2.75, -1);
      world.camera.position.set(0, 5, 12.5);
      world.camera.lookAt(0, 0, 0);
    }
    let clock = 0;
    world.onFrame = (dt) => {
      clock += dt;
      stage.rotation.y = Math.sin(clock * 0.35) * 0.5;
      view.update(dt);
      twins.forEach((tw) => tw.update(dt));
    };
  },
  menuTheme: CORRIDOR_THEME,
  // its own boot intro (intro.ts): a crate on the plate, the door, both twins home
  intro: CORRIDOR_INTRO,
  scenes: [PlayScene],
  strings: STRINGS,
});
