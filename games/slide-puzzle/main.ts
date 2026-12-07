import Phaser from 'phaser';
import { launch, loadAudio, rng, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { SlideView, layout } from './board';
import { SLIDE_THEME } from './theme';

/**
 * The menu's live backdrop: a real 4 x 4 tray where the Play scene draws it, solving itself. Each
 * round is shuffled by a random walk of the gap (as the game shuffles); the backdrop then plays the
 * walk back, one slide at a time, so every move is a real slide and the tray ends solved. It opens
 * part-way through, the last tile drops in at the end and a new shuffle follows.
 */
function slideDecor(scene: Phaser.Scene): void {
  const N = 4;
  const L = layout();
  const view = new SlideView(scene, L, -100);
  let grid: number[] = [], path: number[] = [];

  const adjacent = (pos: number): number[] => {
    const r = Math.floor(pos / N), c = pos % N, out: number[] = [];
    if (r > 0) out.push(pos - N);
    if (r < N - 1) out.push(pos + N);
    if (c > 0) out.push(pos - 1);
    if (c < N - 1) out.push(pos + 1);
    return out;
  };
  /** The gap moves to square q (the tile there slides into the old gap). */
  const move = (q: number, animate: boolean): void => {
    const gap = grid.indexOf(0), v = grid[q];
    grid[gap] = v; grid[q] = 0;
    if (animate) view.slideTo(v, gap, 160);
  };

  const deal = (): void => {
    grid = [...Array(N * N).keys()].map((i) => (i + 1) % (N * N));
    // the walk of the gap, its squares in order; undoing it solves the tray
    path = [N * N - 1];
    let prev = -1;
    for (let s = 0; s < 64; s++) {
      const gap = path[path.length - 1];
      const q = rng.pick(adjacent(gap).filter((x) => x !== prev));
      move(q, false); path.push(q); prev = gap;
    }
    // part-way through already: undo the first part of the walk before showing it
    for (let k = 0; k < 18; k++) { path.pop(); move(path[path.length - 1], false); }
    view.build(N, grid);
    view.goalLabel?.setVisible(false);
    view.markCorrect(grid, false);
  };

  deal();
  let rest = 0;
  scene.time.addEvent({
    delay: 420, loop: true, callback: () => {
      if (rest > 0) { rest--; if (!rest) deal(); return; }
      if (path.length > 1) {
        path.pop();
        move(path[path.length - 1], true);
        view.markCorrect(grid, true);
        return;
      }
      view.celebrate();
      rest = 7;
    },
  });
}

launch({
  meta: meta as GameMeta,
  background: '#121a2e',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    const S = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'slide1', S + 'impacts/sfx-sounds-impact6');
    loadAudio(l, 'slide2', S + 'impacts/sfx-sounds-impact7');
    loadAudio(l, 'bump', S + 'negative-sounds/sfx-sounds-error6');
    loadAudio(l, 'correct', S + 'simple-bleeps/sfx-sounds-blip11');
    loadAudio(l, 'shuffle', S + 'interactions/sfx-sounds-interaction15');
    loadAudio(l, 'place', S + 'impacts/sfx-sounds-impact5');
    loadAudio(l, 'solved', S + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'record', S + 'weird-sounds/sfx-sound-bling');
    loadAudio(l, 'pick', S + 'menu-sounds/sfx-menu-select1');
    loadAudio(l, 'move', S + 'menu-sounds/sfx-menu-move2');
  },
  menuDecor: slideDecor,
  menuTheme: SLIDE_THEME,
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_slide' },
    { keys: ['E', 'Enter'], label: 'kh_end' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      chooseSize: 'BOYUT SEÇ', bestMoves: 'En az hamle', bestTime: 'En iyi süre', none: '—', solved: 'ÇÖZÜLDÜ!',
      nextSize: 'Sıradaki: {n}', allSolved: 'HEPSİ ÇÖZÜLDÜ!', record: 'YENİ REKOR!', keysHint: '1-2-3 ya da oklar + Boşluk',
      runInfo: 'Seçtiğin boyuttan başla, 5×5 ile bitir', puzzle: 'BULMACA', goal: 'HEDEF', tiles: 'karo',
      kh_slide: 'Karoyu boşluğa it', kh_end: 'Oyunu bitir (iki kez)',
      endRun: 'OYUNU BİTİR', endConfirm: 'ONAY İÇİN TEKRAR', runEnded: 'PUANLAR KAYDEDİLDİ',
    },
    en: {
      chooseSize: 'CHOOSE SIZE', bestMoves: 'Fewest moves', bestTime: 'Best time', none: '—', solved: 'SOLVED!',
      nextSize: 'Next: {n}', allSolved: 'ALL SOLVED!', record: 'NEW RECORD!', keysHint: '1-2-3 or arrows + Space',
      runInfo: 'Start at any size, finish with 5×5', puzzle: 'PUZZLE', goal: 'GOAL', tiles: 'tiles',
      kh_slide: 'Push a tile into the gap', kh_end: 'End run (twice)',
      endRun: 'END RUN', endConfirm: 'AGAIN TO CONFIRM', runEnded: 'RUN BANKED',
    },
  },
});
