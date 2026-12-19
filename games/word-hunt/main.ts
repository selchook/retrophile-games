import Phaser from 'phaser';
import { launch, kenney, loadAudio, getLang, rng, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { THEMES, ALPHABET } from './words';
import { LEVELS, FOUND_COLORS, generate, type Cell } from './logic';
import { GridView } from './board';
import { HUNT_THEME } from './theme';
import { HUNT_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#14213d',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    l.image('tile', kenney('letter-tiles/png/blue/letter.png'));
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'tap', J + 'simple-bleeps/sfx-sounds-blip3');
    loadAudio(l, 'tick', J + 'menu-sounds/sfx-menu-move4');
    loadAudio(l, 'wrong', J + 'negative-sounds/sfx-sounds-error8');
    loadAudio(l, 'found', J + 'coins/sfx-coin-cluster3');
    loadAudio(l, 'clear', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'hint', J + 'high-pitched-sounds/sfx-sounds-high7');
    loadAudio(l, 'warn', J + 'simple-bleeps/sfx-sounds-blip10');
    loadAudio(l, 'timeup', J + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'start', J + 'pause-sounds/sfx-sounds-pause4-in');
  },
  // the live backdrop: a real level being solved, the grid where the Play scene puts it (the word
  // list is left out: its words would read as menu text beside the logo and the buttons), in the
  // menu's language: a selection sweeps across one hidden word after another and it is
  // highlighted; a cleared grid makes way for the next level on a new theme. It opens with part of
  // the words found and sits under the theme's vignette (depth -100). The menu is rebuilt on a
  // language change, so the words follow it.
  menuDecor(scene) {
    const view = new GridView(scene, undefined, -100, false);
    const lang = getLang();
    const order = rng.shuffle(THEMES.map((_, i) => i));
    let level = 4, round = 0, colour = 0, wait = 0, step = 0;
    let words: Array<{ cells: Cell[]; label: Phaser.GameObjects.Text; found: boolean }> = [];
    let target: (typeof words)[number] | null = null;
    const next = (): void => {
      const theme = THEMES[order[round++ % order.length]];
      const { grid, placed } = generate(LEVELS[level], theme[lang], ALPHABET[lang]);
      const labels = view.build(grid, placed.map((p) => p.text), lang);
      words = placed.map((p, i) => ({ cells: p.cells, label: labels[i], found: false }));
      target = null;
    };
    const find = (w: (typeof words)[number]): void => {
      w.found = true;
      view.found(w.label, w.cells, FOUND_COLORS[colour++ % FOUND_COLORS.length], false);
    };
    next();
    // open part solved: a few words already highlighted once the list has faded in
    scene.time.delayedCall(700, () => words.slice(0, 4).forEach(find));
    wait = 6;
    scene.time.addEvent({
      delay: 140, loop: true, callback: () => {
        if (wait > 0) {
          if (--wait === 0 && words.every((w) => w.found)) {
            level = level >= 7 ? 3 : level + 1;
            next();
            wait = 8;
          }
          return;
        }
        if (!target) {
          const open = words.filter((w) => !w.found);
          if (!open.length) { wait = 14; return; }
          target = open[Math.floor(Math.random() * open.length)];
          step = 1;
        }
        // the selection grows a letter a tick, as a finger drags it
        if (step <= target.cells.length) {
          view.select(target.cells[0], target.cells[step - 1]);
          step++;
          return;
        }
        view.select(null, null);
        find(target);
        target = null;
        wait = 5;
      },
    });
  },
  menuTheme: HUNT_THEME,
  // its own boot intro (intro.ts): a highlighter swipe finds a hidden word in the letter grid
  intro: HUNT_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_move' },
    { keys: ['Space', 'Enter'], label: 'kh_mark' },
    { keys: ['X'], label: 'kh_cancel' },
    { keys: ['H'], label: 'kh_hint' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      timeUp: 'SÜRE BİTTİ!', timeBonus: 'BONUS', allFound: 'HEPSİNİ BULDUN!',
      kh_move: 'İmleci gezdir', kh_mark: 'İlk / son harf', kh_cancel: 'Vazgeç', kh_hint: 'İpucu (-10 sn)',
    },
    en: {
      timeUp: "TIME'S UP!", timeBonus: 'BONUS', allFound: 'ALL FOUND!',
      kh_move: 'Move the cursor', kh_mark: 'First / last letter', kh_cancel: 'Cancel', kh_hint: 'Hint (-10 s)',
    },
  },
});
