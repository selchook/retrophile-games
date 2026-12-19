import { launch, loadAudio, loadSfx, kenney, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractCourse } from './demo';
import { GATE_THEME } from './theme';
import { GATE_INTRO } from './intro';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#14111f',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.image('cg-star', kenney('platformer/png/items/star.png'));
    loadAudio(l, 'hop1', J + 'movement/jumping-and-landing/sfx-movement-jump1');
    loadAudio(l, 'hop2', J + 'movement/jumping-and-landing/sfx-movement-jump5');
    loadAudio(l, 'hop3', J + 'movement/jumping-and-landing/sfx-movement-jump10');
    loadAudio(l, 'star', J + 'general-sounds/coins/sfx-coin-double4');
    loadAudio(l, 'switch', J + 'general-sounds/positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'pass', J + 'general-sounds/simple-bleeps/sfx-sounds-blip6');
    loadAudio(l, 'level', J + 'general-sounds/fanfares/sfx-sounds-fanfare3');
    loadSfx(l, 'shatter', 'sfx-impact/audio/impactglass_heavy_001');
    loadAudio(l, 'die', J + 'general-sounds/negative-sounds/sfx-sounds-damage2');
    loadAudio(l, 'respawn', J + 'movement/portals-and-transitions/sfx-movement-portal5');
    loadAudio(l, 'low', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop5');
  },
  // the live backdrop: a bot hops through the real course behind the menu (demo.ts)
  menuDecor: attractCourse,
  // neon rings in a violet night: neon-tube buttons, a broken-ring frame, the ring emblem (theme.ts)
  menuTheme: GATE_THEME,
  // its own boot intro (intro.ts): the ball hopping through the spinning ring, a star and a colour orb, then the logo
  intro: GATE_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Space', 'Up', 'W'], label: 'kh_hop' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { tapHop: 'Zıplamak için dokun', keyHop: 'Zıplamak için Boşluk tuşuna bas', kh_hop: 'Zıpla', wrong: 'YANLIŞ RENK!', fell: 'DÜŞTÜN!', stars: 'YILDIZ',
      nextLevel: 'SONRAKİ SEVİYE', gatesPerLevel: 'Her {n} kapıda bir seviye atlarsın', yourColour: 'SENİN RENGİN', matchHint: 'Yalnızca bu renkteki bölümden geçebilirsin. Renkli küre rengini değiştirir.' },
    en: { tapHop: 'Tap to hop', keyHop: 'Press Space to hop', kh_hop: 'Hop', wrong: 'WRONG COLOUR!', fell: 'YOU FELL!', stars: 'STARS',
      nextLevel: 'NEXT LEVEL', gatesPerLevel: 'A new level every {n} gates', yourColour: 'YOUR COLOUR', matchHint: 'Pass only through this colour. The four-colour orb switches it.' },
  },
});
