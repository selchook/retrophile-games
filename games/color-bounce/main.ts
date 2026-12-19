import { launch, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractTower } from './demo';
import { BOUNCE_THEME } from './theme';
import { COLOR_BOUNCE_INTRO } from './intro';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#1a1230',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    loadAudio(l, 'jump1', J + 'movement/jumping-and-landing/sfx-movement-jump3');
    loadAudio(l, 'jump2', J + 'movement/jumping-and-landing/sfx-movement-jump8');
    loadAudio(l, 'bounce', J + 'general-sounds/simple-bleeps/sfx-sounds-blip4');
    loadAudio(l, 'switch', J + 'general-sounds/menu-sounds/sfx-menu-move3');
    loadAudio(l, 'newcol', J + 'general-sounds/positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'milestone', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'wrong', J + 'general-sounds/negative-sounds/sfx-sounds-damage2');
    loadSfx(l, 'shatter', 'sfx-impact/audio/impactglass_heavy_001');
  },
  // the live backdrop: a bot climbs the real tower behind the menu (demo.ts)
  menuDecor: attractTower,
  // the candy tower at dusk: bar buttons with symbol studs, a strip frame, the ball's hop (theme.ts)
  menuTheme: BOUNCE_THEME,
  // its own boot intro (intro.ts): the ball hopping up the dusk tower, swapping colour to match each bar
  intro: COLOR_BOUNCE_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left', 'A'], label: 'kh_prev' },
    { keys: ['Right', 'D', 'Space'], label: 'kh_next' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      hint: 'Topun rengini değiştirmek için sol / sağ yarıya dokun. Aynı renk ve şekle düş!',
      hintKeys: 'Topun rengini değiştirmek için sol / sağ oka bas. Aynı renk ve şekle düş!',
      kh_prev: 'Önceki renk', kh_next: 'Sonraki renk',
      wrong: 'YANLIŞ RENK!', newColour: 'YENİ RENK!', height: 'KAT', metres: 'METRE',
      climb: 'TIRMANIŞ', climbHint: 'Her 10 katta, yani her 100 metrede +50 puan.',
      ballColour: 'TOPUN RENGİ', stripHint: 'Sol taraf: önceki renk. Sağ taraf: sonraki renk.',
    },
    en: {
      hint: 'Tap the left / right half to change the ball colour. Land on the matching colour and symbol!',
      hintKeys: 'Press Left / Right to change the ball colour. Land on the matching colour and symbol!',
      kh_prev: 'Previous colour', kh_next: 'Next colour',
      wrong: 'WRONG COLOUR!', newColour: 'NEW COLOUR!', height: 'FLOOR', metres: 'METRES',
      climb: 'CLIMB', climbHint: '+50 points every 10 floors, every 100 metres.',
      ballColour: 'BALL COLOUR', stripHint: 'Left side: previous colour. Right side: next colour.',
    },
  },
});
