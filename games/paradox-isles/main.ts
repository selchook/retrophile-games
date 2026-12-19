import { launch, kenney, loadAudio, loadCharacter, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { STRINGS } from './strings';
import { makeArt } from './art';
import { menuIsland } from './menu';
import { PARADOX_THEME } from './theme';
import { PARADOX_INTRO } from './intro';

const ISO = 'isometric-blocks/spritesheet/alltiles_sheet';

launch({
  meta: meta as GameMeta,
  background: '#9fd0f0',
  physics: 'none',
  // calm music: the stage-select tune on the menu, the gentle ending theme on the islands
  music: { menu: 'select', play: 'ending' },
  keyHelp: [
    { keys: ['Up Right Down Left', 'W D S A'], label: 'kh_move' },
    { keys: ['Space', 'Enter'], label: 'kh_use' },
    { keys: ['Q E'], label: 'kh_cycle' },
    { keys: ['Z'], label: 'kh_undo' },
    { keys: ['R'], label: 'kh_restart' },
    { keys: ['H'], label: 'kh_hint' },
    { keys: ['M'], label: 'kh_map' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  preload(scene) {
    const l = scene.load;
    l.atlasXML('iso', kenney(`${ISO}.png`), kenney(`${ISO}.xml`));
    loadCharacter(l, { poses: ['stand', 'front', 'back', 'walk1', 'walk2', 'walkup1', 'walkup2', 'walkdown1', 'walkdown2', 'cheer1', 'cheer2', 'fall', 'jump', 'climb1', 'climb2'] });
    const I = 'platformer/png/items/';
    l.image('pi-gem-green', kenney(I + 'gemgreen.png'));
    l.image('pi-gem-yellow', kenney(I + 'gemyellow.png'));
    l.image('pi-gem-blue', kenney(I + 'gemblue.png'));
    l.image('pi-gem-red', kenney(I + 'gemred.png'));
    // Canyon's amethyst, Blossom's rose diamond, Starlight's star gem
    l.image('pi-gem-purple', kenney('puzzle/png/element_purple_diamond_glossy.png'));
    l.image('pi-gem-rose', kenney('puzzle/png/element_red_diamond_glossy.png'));
    l.image('pi-gem-star', kenney('physics/png/other/stardiamond.png'));
    for (const c of ['yellow', 'green', 'blue']) l.image(`pi-key-${c}`, kenney(`${I}key${c}.png`));
    l.image('pi-key-orange', kenney(I + 'keyred.png'));
    l.image('pi-star', kenney(I + 'star.png'));
    // footsteps per chapter: grass, sand (concrete), snow, the Lagoon's boards, the Ember's stone,
    // the Canyon's rock, the Blossom's soft petals (carpet), the Starlight's stone bricks; ladder
    // rungs; the totem's heavy stone step
    loadSfx(l, 'step0', 'sfx-impact/audio/footstep_grass_002');
    loadSfx(l, 'step1', 'sfx-impact/audio/footstep_concrete_001');
    loadSfx(l, 'step2', 'sfx-impact/audio/footstep_snow_001');
    loadSfx(l, 'step3', 'sfx-impact/audio/footstep_wood_001');
    loadSfx(l, 'step4', 'sfx-impact/audio/footstep_concrete_003');
    loadSfx(l, 'step5', 'sfx-impact/audio/footstep_concrete_000');
    loadSfx(l, 'step6', 'sfx-impact/audio/footstep_carpet_001');
    loadSfx(l, 'step7', 'sfx-impact/audio/footstep_concrete_004');
    loadSfx(l, 'bell', 'sfx-impact/audio/impactbell_heavy_001');
    loadSfx(l, 'climb', 'sfx-impact/audio/footstep_wood_003');
    loadSfx(l, 'totem', 'sfx-foley/audio/rocks/stonehit2');
    loadSfx(l, 'rumble', 'sfx-foley/audio/rocks/stonedrag1');
    loadSfx(l, 'slide', 'sfx-foley/audio/rocks/stonedrag3');
    loadSfx(l, 'thud', 'sfx-impact/audio/impactmining_001');
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'crank', J + 'general-sounds/interactions/sfx-sounds-interaction5');
    loadAudio(l, 'turn', J + 'movement/portals-and-transitions/sfx-movement-portal5');
    loadAudio(l, 'gem', J + 'general-sounds/coins/sfx-coin-double3');
    loadAudio(l, 'key', J + 'general-sounds/positive-sounds/sfx-sounds-powerup4');
    loadAudio(l, 'unlock', J + 'movement/opening-doors/sfx-movement-dooropen2');
    loadAudio(l, 'plateOn', J + 'general-sounds/buttons/sfx-sounds-button6');
    loadAudio(l, 'plateOff', J + 'general-sounds/buttons/sfx-sounds-button7');
    loadAudio(l, 'chime', J + 'general-sounds/high-pitched-sounds/sfx-sounds-high3');
    loadAudio(l, 'seam', J + 'general-sounds/high-pitched-sounds/sfx-sounds-high1');
    loadAudio(l, 'nope', J + 'general-sounds/negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'bump', J + 'general-sounds/simple-bleeps/sfx-sounds-blip1');
    loadAudio(l, 'undo', J + 'general-sounds/menu-sounds/sfx-menu-move2');
    loadAudio(l, 'restart', J + 'movement/portals-and-transitions/sfx-movement-portal2');
    loadAudio(l, 'rise', J + 'movement/portals-and-transitions/sfx-movement-portal1');
    loadAudio(l, 'land', J + 'movement/jumping-and-landing/sfx-movement-jump9-landing');
    loadAudio(l, 'hint', J + 'general-sounds/interactions/sfx-sounds-interaction12');
    loadAudio(l, 'tap', J + 'general-sounds/menu-sounds/sfx-menu-move1');
    loadAudio(l, 'select', J + 'general-sounds/menu-sounds/sfx-menu-select2');
    loadAudio(l, 'clear', J + 'general-sounds/fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'star', J + 'general-sounds/coins/sfx-coin-single5');
    loadAudio(l, 'bank', J + 'general-sounds/positive-sounds/sfx-sounds-powerup2');
    // the moon gates, the sun-and-moon dial, a sail filling, and the chapter fanfare (a bright
    // major sting played as a cadence, chapter.ts)
    loadAudio(l, 'gate', J + 'movement/portals-and-transitions/sfx-movement-portal3');
    loadAudio(l, 'phase', J + 'general-sounds/high-pitched-sounds/sfx-sounds-high5');
    loadAudio(l, 'sail', J + 'movement/portals-and-transitions/sfx-movement-portal6');
    loadAudio(l, 'fanfare', J + 'general-sounds/fanfares/sfx-sounds-fanfare3');
    l.once('complete', () => makeArt(scene));
  },
  // the pad's LT restarts the island (R on the keyboard); the core mapping covers the rest
  gamepad: { lt: 'KeyR' },
  menuDecor: menuIsland,
  // the game's own logo, emblem, sky-stone buttons and frame; the pause, the result, the map and
  // the island-clear card wear it too (theme.ts)
  menuTheme: PARADOX_THEME,
  // its own boot intro (intro.ts): a bridge turns into an impossible join, the hero walks to the pad
  intro: PARADOX_INTRO,
  scenes: [PlayScene],
  strings: STRINGS,
});
