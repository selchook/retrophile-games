import { launch, loadAudio, loc, upper, TouchFace, type GameMeta } from '@core';
import Phaser from 'phaser';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { PUZZLES } from './puzzles';
import { NonogramView, layout, modeIcons, EMPTY, FILLED, MARKED } from './board';
import { PIXEL_THEME } from './theme';

launch({
  meta: meta as GameMeta,
  background: '#1a1626',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'fill', J + 'simple-bleeps/sfx-sounds-blip5');
    loadAudio(l, 'mark', J + 'simple-bleeps/sfx-sounds-blip8');
    loadAudio(l, 'wrong', J + 'negative-sounds/sfx-sounds-error8');
    loadAudio(l, 'line', J + 'coins/sfx-coin-double3');
    loadAudio(l, 'solved', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'perfect', J + 'coins/sfx-coin-cluster8');
    loadAudio(l, 'reveal', J + 'positive-sounds/sfx-sounds-powerup14');
    loadAudio(l, 'toggle', J + 'buttons/sfx-sounds-button11');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'warn', J + 'high-pitched-sounds/sfx-sounds-high1');
    loadAudio(l, 'timeup', J + 'negative-sounds/sfx-sounds-negative2');
  },
  // the live backdrop: the real puzzles solving themselves, as a round looks in play (the clues and
  // the grid where the Play scene puts them; landscape also the FILL / MARK buttons): the bands
  // pick a line, its squares are painted one by one along it, now and then MARK mode crosses an
  // empty square, finished lines grey their clue and cross out the rest, and a solved grid bursts
  // into its picture with its name before the next one is built. It opens on an 8 x 8 picture part
  // solved and sits under the theme's vignette (depth -100). Portrait shows the puzzle only: the
  // buttons would sit behind the menu's bottom row.
  menuDecor(scene) {
    const L = layout();
    const view = new NonogramView(scene, L, -100);
    let fillBtn: TouchFace | null = null, markBtn: TouchFace | null = null, ring: Phaser.GameObjects.Arc | null = null;
    if (L.land) {
      modeIcons(scene);
      fillBtn = new TouchFace(scene, L.fill.x, L.fill.y, { texture: 'ng-fill', color: 0x1f8aa0, radius: L.modeR, depth: -95 }).setHeld(true);
      markBtn = new TouchFace(scene, L.mark.x, L.mark.y, { texture: 'ng-mark', color: 0x3a3450, radius: L.modeR, depth: -95 });
      ring = scene.add.circle(L.fill.x, L.fill.y, L.modeR + 9).setStrokeStyle(6, 0xffd23f).setDepth(-94);
    }
    const mode = (m: 'fill' | 'mark'): void => {
      if (!fillBtn || !markBtn || !ring) return;
      fillBtn.setColor(m === 'fill' ? 0x1f8aa0 : 0x3a3450).setHeld(m === 'fill');
      markBtn.setColor(m === 'mark' ? 0x8b5cff : 0x3a3450).setHeld(m === 'mark');
      ring.setPosition(m === 'fill' ? fillBtn.x : markBtn.x, L.fill.y);
    };
    let idx = 4, sol: boolean[][] = [], state: number[][] = [], rowDone: boolean[] = [], colDone: boolean[] = [];
    let queue: Array<[number, number, 'fill' | 'mark']> = [], wait = 0;
    const n = (): number => sol.length;
    const lineFull = (axis: 'r' | 'c', i: number): boolean => axis === 'r'
      ? sol[i].every((v, x) => !v || state[i][x] === FILLED)
      : sol.every((row, y) => !row[i] || state[y][i] === FILLED);
    const done = (axis: 'r' | 'c', i: number, quiet: boolean): void => {
      if (axis === 'r') rowDone[i] = true; else colDone[i] = true;
      for (let j = 0; j < n(); j++) {
        const [r, c] = axis === 'r' ? [i, j] : [j, i];
        if (state[r][c] === EMPTY) state[r][c] = MARKED;
      }
      view.drawMarks(state);
      view.lineDone(axis, i, sol, quiet);
    };
    const put = (r: number, c: number, act: 'fill' | 'mark', animate: boolean): void => {
      if (state[r][c] !== EMPTY) return;
      if (act === 'mark') { state[r][c] = MARKED; view.drawMarks(state); return; }
      state[r][c] = FILLED;
      if (animate) view.fill(r, c); else view.rects[r][c].setFillStyle(0x3ee6ff);
      if (!rowDone[r] && lineFull('r', r)) done('r', r, !animate);
      if (!colDone[c] && lineFull('c', c)) done('c', c, !animate);
    };
    /** The next line to work on: the one with the fewest squares still to paint, its cells in order. */
    const plan = (): void => {
      let best: Array<[number, number]> = [];
      for (const axis of ['r', 'c'] as const) for (let i = 0; i < n(); i++) {
        if (axis === 'r' ? rowDone[i] : colDone[i]) continue;
        const left: Array<[number, number]> = [];
        for (let j = 0; j < n(); j++) {
          const [r, c] = axis === 'r' ? [i, j] : [j, i];
          if (sol[r][c] && state[r][c] !== FILLED) left.push([r, c]);
        }
        if (left.length && (!best.length || left.length < best.length || (left.length === best.length && Math.random() < 0.3))) best = left;
      }
      queue = best.map(([r, c]) => [r, c, 'fill']);
      // now and then a cross first, on an empty square of the same line
      if (best.length && Math.random() < 0.4) {
        const [r0, c0] = best[0], horiz = best.every(([r]) => r === r0);
        for (let j = 0; j < n(); j++) {
          const [r, c] = horiz ? [r0, j] : [j, c0];
          if (!sol[r][c] && state[r][c] === EMPTY) { queue.unshift([r, c, 'mark']); break; }
        }
      }
    };
    const build = (opening: boolean): void => {
      const P = PUZZLES[idx];
      sol = P.rows.map((r) => [...r].map((c) => c !== '.'));
      view.build(P, sol);
      state = sol.map((r) => r.map(() => EMPTY));
      rowDone = new Array(n()).fill(false); colDone = new Array(n()).fill(false);
      for (let i = 0; i < n(); i++) {
        if (!sol[i].some(Boolean)) done('r', i, true);
        if (!sol.some((row) => row[i])) done('c', i, true);
      }
      queue = [];
      if (opening) {
        // open part solved: the short lines painted already
        for (let k = 0; k < 5; k++) { plan(); for (const [r, c, a] of queue) put(r, c, a, false); }
        queue = [];
      }
      mode('fill');
    };
    build(true);
    scene.time.addEvent({
      delay: 300, loop: true, callback: () => {
        if (wait > 0) {
          if (--wait === 0) { idx = (idx + 1) % PUZZLES.length; build(false); }
          return;
        }
        if (sol.every((row, r) => row.every((v, c) => !v || state[r][c] === FILLED))) {
          view.reveal(PUZZLES[idx], upper(loc(PUZZLES[idx].name)) + '!');
          wait = 9;
          return;
        }
        if (!queue.length) plan();
        const next = queue.shift();
        if (!next) return;
        const [r, c, a] = next;
        mode(a);
        view.cursor(r, c, true, false);
        put(r, c, a, true);
      },
    });
  },
  menuTheme: PIXEL_THEME,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_move' },
    { keys: ['Space', 'Enter'], label: 'kh_fill' },
    { keys: ['X'], label: 'kh_mark' },
    { keys: ['M', 'Tab'], label: 'kh_mode' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      puzzle: 'BULMACA {n}/{m}', solved: 'ÇÖZÜLDÜ!', mistake: 'HATA!', allDone: 'HEPSİ ÇÖZÜLDÜ!', perfect: 'HATASIZ! +300', mistakes: 'Hata', timeUp: 'SÜRE BİTTİ!',
      kh_move: 'Kare seç', kh_fill: 'Boya (basılı tut: sürükle)', kh_mark: 'X koy / kaldır', kh_mode: 'Boya / işaret modu',
    },
    en: {
      puzzle: 'PUZZLE {n}/{m}', solved: 'SOLVED!', mistake: 'MISTAKE!', allDone: 'ALL SOLVED!', perfect: 'PERFECT! +300', mistakes: 'Mistakes', timeUp: "TIME'S UP!",
      kh_move: 'Pick a square', kh_fill: 'Fill (hold: drag)', kh_mark: 'Cross on / off', kh_mode: 'Fill / mark mode',
    },
  },
});
