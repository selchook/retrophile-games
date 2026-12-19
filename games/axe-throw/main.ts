import { launch, loadAudio, loadSfx, kenney, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { axeDemo } from './demo';
import { AXE_THEME } from './theme';
import { AXE_INTRO } from './intro';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#15201a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    for (const n of [1, 2, 3]) l.image('debris' + n, kenney(`physics/png/debris/debriswood_${n}.png`));
    for (const k of ['target_colored', 'target_red1', 'target_red2', 'target_red3']) l.image(k, kenney(`shooting-gallery/png/objects/${k}.png`));
    l.image('pine', kenney('shooting-gallery/png/stall/tree_pine.png'));
    l.image('oak', kenney('shooting-gallery/png/stall/tree_oak.png'));
    loadAudio(l, 'throw1', J + 'weapons/melee/sfx-wpn-sword1');
    loadAudio(l, 'throw2', J + 'weapons/melee/sfx-wpn-sword2');
    loadAudio(l, 'throw3', J + 'weapons/melee/sfx-wpn-sword3');
    loadSfx(l, 'thunk0', 'sfx-impact/audio/impactwood_heavy_000');
    loadSfx(l, 'thunk1', 'sfx-impact/audio/impactwood_heavy_001');
    loadSfx(l, 'thunk2', 'sfx-impact/audio/impactwood_heavy_002');
    loadSfx(l, 'clang', 'sfx-impact/audio/impactmetal_heavy_000');
    loadAudio(l, 'hurt', J + 'general-sounds/negative-sounds/sfx-sounds-damage1');
    loadAudio(l, 'low', J + 'general-sounds/alarms/low-health-alarms/sfx-lowhealth-alarmloop6');
    loadSfx(l, 'plate', 'sfx-impact/audio/impactplate_heavy_001');
    loadSfx(l, 'apple', 'sfx-impact/audio/impactsoft_heavy_000');
    loadAudio(l, 'bonus', J + 'general-sounds/coins/sfx-coin-double2');
    loadSfx(l, 'shatter', 'sfx-impact/audio/impactplank_medium_002');
    loadAudio(l, 'crunch', J + 'explosions/shortest/sfx-exp-shortest-soft4');
    loadAudio(l, 'clear', J + 'general-sounds/fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'stage', J + 'general-sounds/menu-sounds/sfx-menu-select2');
    loadSfx(l, 'boss', 'jingles/audio/8-bit_jingles/jingles_nes10');
  },
  // the attract mode: a bot throws at the real log behind the menu (demo.ts, field.ts)
  menuDecor: axeDemo,
  // a lumberjack contest at night: flannel buttons, a frame of logs, the pine chalk board (theme.ts)
  menuTheme: AXE_THEME,
  // its own boot intro (intro.ts): axes thunk into the spinning log, one slices the apple
  intro: AXE_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first stage's keys
  keyHelp: [
    { keys: ['Space', 'Up', 'Z'], label: 'kh_throw' },
    { keys: ['Esc', 'P'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: { stage: 'AŞAMA', stageN: 'AŞAMA {n}', boss: 'DEV HEDEF!', bossDown: 'DEV HEDEF YENİLDİ!', clear: 'TEMİZ!', apple: 'ELMA!', kh_throw: 'Balta fırlat' },
    en: { stage: 'STAGE', stageN: 'STAGE {n}', boss: 'BOSS TARGET!', bossDown: 'BOSS DEFEATED!', clear: 'CLEAR!', apple: 'APPLE!', kh_throw: 'Throw an axe' },
  },
});
