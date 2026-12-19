import { launch, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { LightsView, cross, scramble, sizeOf } from './board';
import { LIGHTS_THEME } from './theme';
import { LIGHTS_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#0a0b1c',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'toggle', J + 'buttons/sfx-sounds-button6');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'hint', J + 'pause-sounds/sfx-sounds-pause4-in');
    loadAudio(l, 'warn', J + 'alarms/low-health-alarms/sfx-lowhealth-alarmloop6');
    loadAudio(l, 'solved', J + 'positive-sounds/sfx-sounds-powerup13');
    loadAudio(l, 'perfect', J + 'coins/sfx-coin-cluster8');
    loadAudio(l, 'fail', J + 'negative-sounds/sfx-sounds-negative2');
  },
  // the live backdrop: the real board solving itself, as a round looks in play (the board where
  // the Play scene puts it): the cursor walks to a light the solution still needs and presses it,
  // a solved board spins and the next, larger one comes up, from 4 x 4 to 6 x 6 and round again.
  // It opens on a 5 x 5 board part solved and sits under the theme's vignette (depth -100).
  menuDecor(scene) {
    const view = new LightsView(scene, undefined, -100);
    let level = 6, on: boolean[] = [], need: boolean[] = [], target = -1, wait = 0, cur = 0;
    const next = (): void => {
      const n = sizeOf(level);
      ({ on, need } = scramble(n, level));
      view.build(n, on);
      cur = Math.floor((n * n) / 2);
      view.cursor(cur, true);
      target = -1;
    };
    const press = (i: number): void => {
      const list = cross(view.n, i);
      for (const j of list) on[j] = !on[j];
      need[i] = !need[i];
      view.flip(list, on);
    };
    next();
    // open part solved: a few of the solution's cells already pressed
    for (const i of need.map((v, i) => (v ? i : -1)).filter((i) => i >= 0).slice(0, 2)) press(i);
    scene.time.addEvent({
      delay: 520, loop: true, callback: () => {
        if (wait > 0) {
          if (--wait === 0) { level = level >= 12 ? 3 : level + 1; next(); }
          return;
        }
        if (target < 0) {
          const opts = need.map((v, i) => (v ? i : -1)).filter((i) => i >= 0);
          if (!opts.length) { view.spin(); view.cursorBox.setVisible(false); wait = 4; return; }
          target = opts[Math.floor(Math.random() * opts.length)];
          // the cursor steps there one square at a time, as the arrows move it
        }
        if (cur !== target) {
          const n = view.n, r = Math.floor(cur / n), c = cur % n, tr = Math.floor(target / n), tc = target % n;
          cur = c !== tc ? cur + Math.sign(tc - c) : cur + Math.sign(tr - r) * n;
          view.cursor(cur, true);
          return;
        }
        press(target);
        target = -1;
      },
    });
  },
  menuTheme: LIGHTS_THEME,
  // its own boot intro (intro.ts): the cursor putting the last lamps out
  intro: LIGHTS_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_pick' },
    { keys: ['Space', 'Enter'], label: 'kh_press' },
    { keys: ['X', 'H'], label: 'kh_hint' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      hint: 'İPUCU', solved: 'KARANLIK!', outOfMoves: 'HAMLE BİTTİ!', par: 'HEDEF', perfect: 'KUSURSUZ!',
      kh_pick: 'Lamba seç', kh_press: 'Bas', kh_hint: 'İpucu (-25)',
    },
    en: {
      hint: 'HINT', solved: 'LIGHTS OUT!', outOfMoves: 'OUT OF MOVES!', par: 'PAR', perfect: 'PERFECT!',
      kh_pick: 'Pick a light', kh_press: 'Press', kh_hint: 'Hint (-25)',
    },
  },
});
