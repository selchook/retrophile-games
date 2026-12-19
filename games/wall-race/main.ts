import { launch, loadAudio, loadSfx, loadQuickChat, peerCharacter, type GameMeta } from '@core';
import { loadCharacter3d, loadMiniCharacter, loadKenney3d } from '@core/three';
import meta from './game.json';
import { PlayScene, CPU_MODELS, DECOR_MODELS } from './PlayScene';
import { STRINGS } from './strings';
import { menuGarden, playersOption } from './menu';
import { GARDEN_THEME } from './theme';
import { WALL_RACE_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#1d3a26',
  physics: 'none',
  difficulty: true,
  // the one place the player count is chosen: 2 (against one computer) or 4 (against three)
  menuOption: playersOption,
  // calm tunes: the stage-select theme on the menu, the gentle ending theme in the garden
  music: { menu: 'select', play: 'ending' },
  // desktop: the keys on the first round and along the bottom of the pause (src/core/key-help.ts)
  keyHelp: [
    { keys: ['Left Right Up Down', 'W A S D'], label: 'kh_cursor' },
    { keys: ['Enter', 'Space'], label: 'kh_confirm' },
    { keys: ['Q', 'Tab'], label: 'kh_mode' },
    { keys: ['R'], label: 'kh_rotate' },
    { keys: ['Z'], label: 'kh_undo' },
    { keys: ['H'], label: 'kh_path' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  preload(scene) {
    const l = scene.load;
    // the pawns: the player's own character, the online opponent's, and the computer players
    loadCharacter3d(l);
    loadCharacter3d(l, peerCharacter());
    for (const name of CPU_MODELS) loadMiniCharacter(l, name);
    for (const name of DECOR_MODELS) loadKenney3d(l, 'nk:' + name, 'nature-kit', name);
    const I = 'sfx-impact/audio/';
    loadSfx(l, 'step', I + 'footstep_grass_001');
    loadSfx(l, 'land', I + 'footstep_grass_004');
    loadSfx(l, 'rustle', I + 'footstep_grass_003');
    loadSfx(l, 'thud', I + 'impactplank_medium_002');
    const U = 'sfx-interface/audio/';
    loadSfx(l, 'move', U + 'tick_002');
    loadSfx(l, 'tick', U + 'tick_004');
    loadSfx(l, 'switch', U + 'switch_002');
    loadSfx(l, 'rotate', U + 'toggle_002');
    loadSfx(l, 'chime', U + 'glass_002');
    loadSfx(l, 'undo', U + 'back_002');
    loadSfx(l, 'nope', U + 'error_004');
    loadSfx(l, 'lift', 'sfx-foley/audio/woosh/woosh2');
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'jump', J + 'movement/jumping-and-landing/sfx-movement-jump3');
    loadAudio(l, 'turn', J + 'general-sounds/simple-bleeps/sfx-sounds-blip7');
    loadAudio(l, 'coin', J + 'general-sounds/coins/sfx-coin-single2');
    loadAudio(l, 'whoosh', J + 'movement/portals-and-transitions/sfx-movement-portal1');
    loadAudio(l, 'fanfare', J + 'general-sounds/fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'gentle', J + 'general-sounds/neutral-sounds/sfx-sound-neutral6');
    loadQuickChat(l);
  },
  menuDecor: menuGarden,
  // the garden look on the menu, the pause and the result screens: Baloo 2, hedge and honey-wood
  // buttons, a stone how-to card (the key caps on desktops), a hedge round the screen
  menuTheme: GARDEN_THEME,
  // its own boot intro (intro.ts): a hedge blocks the blue pawn while the coral one races home
  intro: WALL_RACE_INTRO,
  scenes: [PlayScene],
  strings: STRINGS,
});
