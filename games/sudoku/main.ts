import { launch, loadAudio, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { generate, candidates, popcount, rowOf, colOf, boxOf } from './generator';
import { SudokuView, layout, unitsDone } from './board';
import { SUDOKU_THEME } from './theme';
import { SUDOKU_INTRO } from './intro';

const J = 'oga/junkala-sfx/general-sounds/';

launch({
  meta: meta as GameMeta,
  background: '#0e1024',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move1');
    loadAudio(l, 'place', J + 'simple-bleeps/sfx-sounds-blip9');
    loadAudio(l, 'note', J + 'simple-bleeps/sfx-sounds-blip2');
    loadAudio(l, 'toggle', J + 'menu-sounds/sfx-menu-select2');
    loadAudio(l, 'erase', J + 'interactions/sfx-sounds-interaction5');
    loadAudio(l, 'nope', J + 'negative-sounds/sfx-sounds-error1');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-damage1');
    loadAudio(l, 'fail', J + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'unit', J + 'coins/sfx-coin-double3');
    loadAudio(l, 'hint', J + 'positive-sounds/sfx-sounds-powerup4');
    loadAudio(l, 'solved', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'start', J + 'menu-sounds/sfx-menu-select4');
  },
  // the live backdrop: a real generated puzzle solving itself on the real grid, as a round looks in
  // play (the grid where the Play scene puts it): the selection
  // jumps to the cell with the fewest candidates, sometimes pencils its candidates in first, then
  // the digit lands, its key presses and finished rows, columns and boxes flash. A solved grid
  // bounces and the next puzzle pops in. It opens half solved and sits under the theme's vignette
  // (depth -100). The pad and its buttons are left out: beside PLAY they would read as menu
  // buttons, and in portrait they would sit behind the menu's bottom row.
  menuDecor(scene) {
    const L = layout();
    const view = new SudokuView(scene, L, -100);
    let solution: number[] = [], grid: number[] = [], given: boolean[] = [], notes: number[] = [];
    const hinted = new Array(81).fill(false);
    let sel = 40, target = -1, wait = 0;
    const paint = (): void => {
      view.paint({ grid, given, hinted, notes, sel });
    };
    /** The next cell a solver would fill: one of the empty cells with the fewest candidates. */
    const next = (): number => {
      let best: number[] = [], bc = 10;
      for (let i = 0; i < 81; i++) if (!grid[i]) {
        const c = popcount(candidates(grid, i));
        if (c < bc) { bc = c; best = [i]; } else if (c === bc) best.push(i);
      }
      return best.length ? best[Math.floor(Math.random() * best.length)] : -1;
    };
    const put = (i: number): void => {
      const d = solution[i];
      grid[i] = d;
      for (let k = 0; k < 81; k++) if (rowOf(k) === rowOf(i) || colOf(k) === colOf(i) || boxOf(k) === boxOf(i)) notes[k] &= ~(1 << d);
    };
    const reset = (opening: boolean): void => {
      const p = generate(30);
      solution = p.solution; grid = p.puzzle.slice(); given = grid.map((v) => v > 0); notes = new Array(81).fill(0);
      target = -1;
      if (opening) {
        // open half solved, with pencil marks in a few of the cells still open
        const open = grid.filter((v) => !v).length;
        for (let n = 0; n < open * 0.5; n++) put(next());
        const empty = grid.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0 && popcount(candidates(grid, i)) <= 3);
        for (const i of empty.slice(0, 7)) notes[i] = candidates(grid, i);
      }
      sel = next();
      paint();
      if (!opening) view.popIn();
    };
    reset(true);
    scene.time.addEvent({
      delay: 480, loop: true, callback: () => {
        if (wait > 0) { if (--wait === 0) reset(false); return; }
        if (target < 0) {
          target = next();
          if (target < 0) {
            view.bounce();
            view.wave(Array.from({ length: 81 }, (_, k) => k), sel, 0);
            wait = 6;
            return;
          }
          // sometimes the candidates go in as pencil marks first
          if (!notes[target] && popcount(candidates(grid, target)) > 1 && Math.random() < 0.35) notes[target] = candidates(grid, target);
          sel = target;
          paint();
          return;
        }
        const d = solution[target];
        put(target);
        paint();
        view.land(target, false);
        unitsDone(grid, target).forEach((u, n) => view.wave(u, target, n * 120));
        target = -1;
      },
    });
  },
  menuTheme: SUDOKU_THEME,
  // its own boot intro (intro.ts): the last digits of the middle box popping in
  intro: SUDOKU_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first puzzle's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_move' },
    { keys: ['1-9'], label: 'kh_digit' },
    { keys: ['N', 'Space'], label: 'kh_notes' },
    { keys: ['H'], label: 'kh_hint' },
    { keys: ['Del', 'X'], label: 'kh_erase' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      chooseDiff: 'ZORLUK SEÇ', easy: 'KOLAY', medium: 'ORTA', hard: 'ZOR', expert: 'UZMAN',
      clues: 'hazır rakam', bestTime: 'En iyi süre', puzzle: 'Bulmaca',
      runInfo: 'Her çözümden sonra bir üst zorluğa geçersin. Bir bulmacada 3 hata oyunu bitirir.',
      keysSelect: 'Oklarla seç · Enter ile başla · 1-4 hızlı seçim',
      mistakes: 'HATA', solved: 'ÇÖZÜLDÜ!', allSolved: 'HEPSİ ÇÖZÜLDÜ!', tooMany: '3 HATA!',
      kh_move: 'Hücre seç', kh_digit: 'Rakam yaz', kh_notes: 'Not aç / kapat', kh_hint: 'İpucu', kh_erase: 'Notları sil',
    },
    en: {
      chooseDiff: 'CHOOSE DIFFICULTY', easy: 'EASY', medium: 'MEDIUM', hard: 'HARD', expert: 'EXPERT',
      clues: 'clues', bestTime: 'Best time', puzzle: 'Puzzle',
      runInfo: 'Each solve moves you up one difficulty. 3 mistakes in a puzzle end the game.',
      keysSelect: 'Arrows choose · Enter starts · 1-4 quick pick',
      mistakes: 'MISTAKES', solved: 'SOLVED!', allSolved: 'ALL SOLVED!', tooMany: '3 MISTAKES!',
      kh_move: 'Pick a cell', kh_digit: 'Write a digit', kh_notes: 'Notes on / off', kh_hint: 'Hint', kh_erase: 'Erase notes',
    },
  },
});
