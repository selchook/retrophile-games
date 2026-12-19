import Phaser from 'phaser';
import { launch, loadAudio, kenney, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { BlastView } from './board';
import { N, BLOCK_TILES, botPick, fullLinesOn, randomShape, type Shape } from './logic';
import { BLAST_THEME } from './theme';
import { BLAST_INTRO } from './intro';

const J = 'oga/junkala-sfx/';

launch({
  meta: meta as GameMeta,
  background: '#12102a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    BLOCK_TILES.forEach((f, i) => l.image(`blk${i}`, kenney(`puzzle2/png/${f}`)));
    loadAudio(l, 'pick', J + 'general-sounds/interactions/sfx-sounds-interaction1');
    loadAudio(l, 'nudge', J + 'general-sounds/menu-sounds/sfx-menu-move3');
    loadAudio(l, 'back', J + 'general-sounds/menu-sounds/sfx-menu-move1');
    loadAudio(l, 'place1', J + 'movement/jumping-and-landing/sfx-movement-jump12-landing');
    loadAudio(l, 'place2', J + 'movement/jumping-and-landing/sfx-movement-jump13-landing');
    loadAudio(l, 'place3', J + 'movement/jumping-and-landing/sfx-movement-jump16-landing');
    loadAudio(l, 'bad', J + 'general-sounds/negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'clear1', J + 'general-sounds/positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'clear2', J + 'general-sounds/positive-sounds/sfx-sounds-powerup11');
    loadAudio(l, 'clear3', J + 'general-sounds/positive-sounds/sfx-sounds-powerup18');
    loadAudio(l, 'combo', J + 'general-sounds/fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'wipe', J + 'general-sounds/fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'level', J + 'general-sounds/positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'refill', J + 'general-sounds/interactions/sfx-sounds-interaction10');
    loadAudio(l, 'stuck', J + 'general-sounds/negative-sounds/sfx-sounds-negative2');
  },
  // the live backdrop: the real board playing itself, as a round looks in play (the board where the
  // Play scene puts it; no tray, so nothing reads as menu content): a bot deals itself three pieces
  // and drops one every 0.8 s where it clears the most lines, else where it packs tightest; full
  // lines blast with their beam, a board with no room fades and starts over. It opens mid-game and
  // sits under the theme's vignette (depth -100).
  menuDecor(scene) {
    const view = new BlastView(scene, -100, false);
    const L = view.L;
    const board: number[][] = Array.from({ length: N }, () => new Array<number>(N).fill(-1));
    const tiles: (Phaser.GameObjects.Image | null)[][] = Array.from({ length: N }, () => new Array<Phaser.GameObjects.Image | null>(N).fill(null));
    let tray: Array<{ shape: Shape; color: number } | null> = [null, null, null];
    let busy = false;
    const deal = (): void => {
      tray = [0, 1, 2].map(() => {
        const shape = randomShape(3), color = Math.floor(Math.random() * BLOCK_TILES.length);
        return { shape, color };
      });
    };
    const settle = (shape: Shape, color: number, r: number, c: number, animate: boolean): void => {
      for (const [x, y] of shape) { board[r + y][c + x] = color; tiles[r + y][c + x] = view.block(r + y, c + x, color, animate); }
      const { rows, cols } = fullLinesOn(board, null, 0, 0);
      if (!rows.length && !cols.length) return;
      if (animate) view.clearLines(rows, cols, color, board, tiles, false);
      else {
        for (const rr of rows) for (let k = 0; k < N; k++) { tiles[rr][k]?.destroy(); tiles[rr][k] = null; board[rr][k] = -1; }
        for (const cc of cols) for (let k = 0; k < N; k++) { tiles[k][cc]?.destroy(); tiles[k][cc] = null; board[k][cc] = -1; }
      }
    };
    const reset = (): void => {
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { tiles[r][c]?.destroy(); tiles[r][c] = null; board[r][c] = -1; }
      // open mid-game: a dozen pieces already set
      for (let k = 0; k < 12; k++) {
        const shape = randomShape(3);
        const pick = botPick(board, [shape]);
        if (pick) settle(shape, Math.floor(Math.random() * BLOCK_TILES.length), pick.r, pick.c, false);
      }
      deal();
    };
    reset();
    scene.time.addEvent({
      delay: 800, loop: true, callback: () => {
        if (busy) return;
        const pick = botPick(board, tray.map((t) => t?.shape ?? null));
        if (!pick) {
          busy = true;
          for (const row of tiles) for (const img of row) if (img) scene.tweens.add({ targets: img, alpha: 0, duration: 400 });
          scene.time.delayedCall(700, () => { reset(); busy = false; });
          return;
        }
        const t = tray[pick.i]!;
        tray[pick.i] = null;
        busy = true;
        // the piece drops onto its spot from just above it
        const box = view.piece(t.shape, t.color, 0);
        const x = L.left + pick.c * L.cell, y = L.top + pick.r * L.cell;
        box.setPosition(x, y - 60).setScale(1).setAlpha(0);
        scene.tweens.add({
          targets: box, y, alpha: 1, duration: 240, ease: 'Quad.easeIn',
          onComplete: () => {
            box.destroy();
            settle(t.shape, t.color, pick.r, pick.c, true);
            const w = Math.max(...t.shape.map((q) => q[0])) + 1, h = Math.max(...t.shape.map((q) => q[1])) + 1;
            view.ring(L.left + (pick.c + w / 2) * L.cell, L.top + (pick.r + h / 2) * L.cell, t.color, Math.max(w, h));
            if (tray.every((x) => !x)) deal();
            busy = false;
          },
        });
      },
    });
  },
  menuTheme: BLAST_THEME,
  // its own boot intro (intro.ts): an L piece dropped in, a row and a column blasting, then the logo
  intro: BLAST_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['X', 'Tab'], label: 'kh_pick' },
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_move' },
    { keys: ['Space', 'Enter'], label: 'kh_place' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      good: 'GÜZEL!', great: 'HARİKA!', amazing: 'MUHTEŞEM!', noFit: 'YER KALMADI!',
      kh_pick: 'Parça seç', kh_move: 'Parçayı taşı', kh_place: 'Yerleştir',
    },
    en: {
      good: 'NICE!', great: 'GREAT!', amazing: 'AMAZING!', noFit: 'NO ROOM LEFT!',
      kh_pick: 'Pick a piece', kh_move: 'Move it', kh_place: 'Place it',
    },
  },
});
