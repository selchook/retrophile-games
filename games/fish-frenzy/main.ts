import { launch, loadAudio, loadSfx, kenney, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { SPECIES } from './reef';
import { attractReef } from './demo';
import { REEF_THEME } from './theme';
import { FISH_FRENZY_INTRO } from './intro';

const F = 'fish/png/default_size/fishtile_';
const tile = (n: number) => kenney(`${F}${String(n).padStart(3, '0')}.png`);

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#0d3b66',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    for (const s of SPECIES) l.image(s.key, tile(s.tile));
    l.image('ff-player', tile(81));
    l.image('ff-puffer', tile(101));
    for (const n of [90, 92, 94]) l.image(`ff-bone${n}`, tile(n));
    for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9]) l.image(`ff-sand${n}`, tile(n));
    for (const n of [10, 11, 12, 14, 28, 29, 30, 32, 34, 48, 64, 65, 70, 47, 51, 82, 84, 86]) l.image(`ff-deco${n}`, tile(n));
    l.image('ff-bubble', tile(123));
    loadSfx(l, 'eat1', 'sfx-interface/audio/drop_001');
    loadSfx(l, 'eat2', 'sfx-interface/audio/drop_002');
    loadSfx(l, 'eat3', 'sfx-interface/audio/drop_003');
    loadSfx(l, 'eatbig', 'sfx-interface/audio/drop_004');
    loadAudio(l, 'chomp', J + 'weapons/melee/sfx-wpn-punch4');
    loadAudio(l, 'bite', J + 'weapons/melee/sfx-wpn-punch2');
    loadAudio(l, 'hurt', J + 'general-sounds/negative-sounds/sfx-sounds-damage3');
    loadAudio(l, 'sink', J + 'movement/falling-sounds/sfx-sounds-falling6');
    loadAudio(l, 'low', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop5');
    loadAudio(l, 'warn', J + 'general-sounds/alarms/alarms/sfx-alarm-loop6');
    loadAudio(l, 'puff', J + 'movement/jumping-and-landing/sfx-movement-jump4');
    loadAudio(l, 'level', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'grow', J + 'general-sounds/positive-sounds/sfx-sounds-powerup13');
  },
  // the live backdrop: a bot swims the orange fish through the real reef (demo.ts)
  menuDecor: attractReef,
  // a sunny reef: fish-scale capsule buttons, a shell garland, the sand how-to card (theme.ts)
  menuTheme: REEF_THEME,
  // its own boot intro (intro.ts): the orange fish gulping a yellow and a pink fish on the reef
  intro: FISH_FRENZY_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_swim' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { growth: 'BÜYÜME', shark: 'KÖPEKBALIĞI!', eaten: 'YEM OLDUN!', bigger: 'BÜYÜDÜN!', kh_swim: 'Yüz' },
    en: { growth: 'GROWTH', shark: 'SHARK!', eaten: 'YOU GOT EATEN!', bigger: 'BIGGER!', kh_swim: 'Swim' },
  },
});
