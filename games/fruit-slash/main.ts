import { launch, kenney, loadAudio, loadSfx, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { attractBoard } from './demo';
import { SLASH_THEME } from './theme';
import { FRUIT_SLASH_INTRO } from './intro';

const P = 'particles/png_transparent/';
const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#24140a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.image('bomb', kenney('platformer/png/tiles/bomb.png'));
    l.image('glow', kenney(P + 'light_01.png'));
    l.image('splat', kenney(P + 'dirt_01.png'));
    l.image('scorch', kenney(P + 'scorch_01.png'));
    loadAudio(l, 'slice1', J + 'weapons/melee/sfx-wpn-sword1');
    loadAudio(l, 'slice2', J + 'weapons/melee/sfx-wpn-sword2');
    loadAudio(l, 'slice3', J + 'weapons/melee/sfx-wpn-sword3');
    loadAudio(l, 'swish', J + 'weapons/melee/sfx-wpn-dagger');
    loadSfx(l, 'squish', 'sfx-impact/audio/impactsoft_medium_002');
    loadSfx(l, 'toss', 'sfx-impact/audio/impactsoft_medium_000');
    loadSfx(l, 'fuse', 'sfx-digital/audio/lowrandom');
    loadAudio(l, 'boom', J + 'explosions/long/sfx-exp-long3');
    loadAudio(l, 'miss', J + 'general-sounds/negative-sounds/sfx-sounds-damage3');
    loadAudio(l, 'combo', J + 'general-sounds/coins/sfx-coin-cluster3');
    loadAudio(l, 'crit', J + 'general-sounds/positive-sounds/sfx-sounds-powerup9');
    loadAudio(l, 'star', J + 'general-sounds/positive-sounds/sfx-sounds-powerup16');
    loadSfx(l, 'freeze', 'sfx-interface/audio/glass_002');
  },
  // the live backdrop: a bot slices the real fruit tossed over the board behind the menu (demo.ts)
  menuDecor: attractBoard,
  // a fruit bar's chopping station: a watermelon PLAY, board planks, a blade edge, the maple board (theme.ts)
  menuTheme: SLASH_THEME,
  // its own boot intro (intro.ts): three fruit cut in one stroke, then the logo
  intro: FRUIT_SLASH_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_blade' },
    { keys: ['Space'], label: 'kh_slash' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      startHint: 'Meyveleri kaydırarak kes, bombalara dokunma!',
      kh_blade: 'Bıçağı taşı', kh_slash: 'Basılı tut, kes',
      critical: 'KRİTİK!', boom: 'BOMBA!', tooManyMiss: '3 MEYVE KAÇTI', frenzy: 'MEYVE YAĞMURU!', freeze: 'ZAMAN YAVAŞLADI!',
      waveTitle: 'DALGA', frenzyHint: 'Her 6. dalga meyve yağmuru: bomba yok!',
      slicedTitle: 'KESİLEN', bestCombo: 'En iyi kombo', comboHint: 'Tek hamlede 3+ meyve: kombo!',
      specialsTitle: 'BONUS VE BOMBA', starInfo: '+50 puan', iceInfo: 'Zamanı yavaşlatır', bombInfo: 'Oyunu bitirir!',
    },
    en: {
      startHint: 'Swipe to slice the fruit, never the bombs!',
      kh_blade: 'Move the blade', kh_slash: 'Hold to slash',
      critical: 'CRITICAL!', boom: 'BOOM!', tooManyMiss: '3 FRUIT MISSED', frenzy: 'FRUIT FRENZY!', freeze: 'SLOW MOTION!',
      waveTitle: 'WAVE', frenzyHint: 'Every 6th wave is a fruit frenzy: no bombs!',
      slicedTitle: 'SLICED', bestCombo: 'Best combo', comboHint: '3+ fruit in one swipe: combo!',
      specialsTitle: 'BONUS & BOMBS', starInfo: '+50 points', iceInfo: 'Slows time down', bombInfo: 'Ends the run!',
    },
  },
});
