import { launch, kenney, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene, ANIMALS } from './PlayScene';
import { attractGarden } from './demo';
import { MOLE_THEME } from './theme';
import { MOLE_INTRO } from './intro';

const F = 'foliage/png/default_size/';

launch({
  meta: meta as GameMeta,
  background: '#3f7d3a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    for (const a of ANIMALS) l.image('wm-' + a, kenney(`animals/png/round/${a}.png`));
    l.image('wm-bomb', kenney('platformer/png/tiles/bomb.png'));
    l.image('wm-spark', kenney('particles/png_transparent/star_06.png'));
    l.image('wm-smoke', kenney('particles/png_transparent/smoke_01.png'));
    for (const n of ['001', '003', '007', '010', '038', '041', '049', '050', '051', '053', '062']) l.image('wm-f' + n, kenney(`${F}foliagepack_${n}.png`));
    l.image('wm-leaf', kenney(`${F}leaves/foliagepack_leaves_007.png`));
    const J = 'oga/junkala-sfx/';
    loadAudio(l, 'whack1', J + 'weapons/melee/sfx-wpn-punch1');
    loadAudio(l, 'whack2', J + 'weapons/melee/sfx-wpn-punch2');
    loadAudio(l, 'whack3', J + 'weapons/melee/sfx-wpn-punch3');
    loadAudio(l, 'swish', J + 'weapons/melee/sfx-wpn-sword2');
    loadAudio(l, 'pop1', J + 'movement/jumping-and-landing/sfx-movement-jump1');
    loadAudio(l, 'pop2', J + 'movement/jumping-and-landing/sfx-movement-jump5');
    loadAudio(l, 'gold', J + 'general-sounds/coins/sfx-coin-double3');
    loadAudio(l, 'combo', J + 'general-sounds/positive-sounds/sfx-sounds-powerup15');
    loadAudio(l, 'quota', J + 'general-sounds/positive-sounds/sfx-sounds-powerup8');
    loadAudio(l, 'boom', J + 'explosions/short/sfx-exp-short-hard5');
    loadAudio(l, 'hurt', J + 'general-sounds/negative-sounds/sfx-sounds-damage3');
    loadAudio(l, 'tick', J + 'general-sounds/simple-bleeps/sfx-sounds-blip6');
    loadAudio(l, 'clear', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'go', J + 'general-sounds/weird-sounds/sfx-sound-refereewhistle');
  },
  // the live backdrop: critters pop up in the real garden and a bot whacks them behind the menu (demo.ts)
  menuDecor: attractGarden,
  // a garden fair's whacking booth: a mallet-head PLAY, lawn buttons, a picket fence, the garden sign (theme.ts)
  menuTheme: MOLE_THEME,
  // its own boot intro (intro.ts): the mallet thumps beside a golden mole, stars and coins fly, then the logo
  intro: MOLE_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Q W E', 'A S D', 'Z X C', '1–9'], label: 'kh_hole' },
    { keys: ['Up Down Left Right', 'Space'], label: 'kh_ring' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { round: 'TUR', roundClear: 'TUR TAMAM!', timeUp: 'SÜRE DOLDU!', boom: 'BUM!', target: 'HEDEF', bonus: 'BONUS', kh_hole: 'O deliğe vur', kh_ring: 'Halkayı taşı, vur', lgBomb: '−20, −1 can', lgCombo: '5 seri vuruş: ×2' },
    en: { round: 'ROUND', roundClear: 'ROUND CLEAR!', timeUp: "TIME'S UP!", boom: 'BOOM!', target: 'TARGET', bonus: 'BONUS', kh_hole: 'Whack that hole', kh_ring: 'Move the ring, whack', lgBomb: '−20, −1 life', lgCombo: '5 in a row: ×2' },
  },
});
