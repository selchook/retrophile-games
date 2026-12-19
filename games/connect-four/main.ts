import { launch, kenney, loadAudio, loadSfx, t, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { Brain, COLS, ROWS, winLine } from './ai';
import { BoardView, Legend } from './board';
import { C4_THEME } from './theme';
import { C4_INTRO } from './intro';

const BG = 'boardgame/png/chips/';

launch({
  meta: meta as GameMeta,
  background: '#101a3a',
  physics: 'none',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    l.image('chip-p', kenney(BG + 'chipredwhite_border.png'));
    l.image('chip-ai', kenney(BG + 'chipwhite_border.png'));
    const J = 'oga/junkala-sfx/general-sounds/';
    loadSfx(l, 'drop1', 'sfx-casino/audio/chiplay1');
    loadSfx(l, 'drop2', 'sfx-casino/audio/chiplay2');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'turn', J + 'simple-bleeps/sfx-sounds-blip7');
    loadAudio(l, 'win', J + 'fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'draw', J + 'neutral-sounds/sfx-sound-neutral6');
    loadSfx(l, 'clear', 'sfx-casino/audio/chipscollide2');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-error3');
  },
  // the live backdrop: two computer rivals play a real game on the real board, as a round looks
  // in play (the board and the legend where the Play scene puts them); a won line pulses, the
  // chips tumble off and a new game starts. It sits under the theme's vignette (depth -100).
  menuDecor(scene) {
    const board = new BoardView(scene, undefined, -100);
    new Legend(scene, board.L, t('you'), t('cpu'), -100);
    const cells: number[] = new Array(COLS * ROWS).fill(0);
    let who = 1, wait = 0;
    const height = (c: number): number => { let h = 0; while (h < ROWS && cells[c * ROWS + h]) h++; return h; };
    // a fair, lively game: both look a few moves ahead and now and then play loose
    const pick = (): number => new Brain(cells).choose(who, 4, 0.18, 25);
    /** Plays one move; returns the winning line, [] for a full board, null while the game goes on. */
    const move = (animate: boolean): number[] | null => {
      const col = pick();
      if (col < 0) return [];
      const r = height(col), idx = col * ROWS + r, me = who;
      cells[idx] = me;
      if (animate) board.drop(col, r, me, () => undefined, false); else board.put(col, r, me);
      who = 3 - who;
      // the next side's chip waits over the column just played, as the player's hovers in play
      board.setHover(col, who);
      const line = winLine(cells, idx);
      return line ?? (cells.every((v) => v) ? [] : null);
    };
    const reset = (moves: number): void => {
      for (let tries = 0; tries < 8; tries++) {
        board.clear(false); cells.fill(0); who = 1;
        // open mid-game, so the first frame already looks like a round in play
        let ended = false;
        for (let i = 0; i < moves && !ended; i++) ended = move(false) !== null;
        if (!ended) return;
      }
    };
    reset(14);
    board.setHover(3, who);
    board.showHover(true);
    scene.time.addEvent({
      delay: 900, loop: true, callback: () => {
        if (wait > 0) {
          if (--wait === 0) { board.clear(); scene.time.delayedCall(700, () => { cells.fill(0); who = 1; board.showHover(true); }); }
          return;
        }
        const end = move(true);
        if (end) {
          board.showHover(false);
          if (end.length) scene.time.delayedCall(500, () => board.highlight(end));
          wait = 4;
        }
      },
    });
  },
  menuTheme: C4_THEME,
  // its own boot intro (intro.ts): the red chip dropping in for a diagonal four
  intro: C4_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_pick' },
    { keys: ['Space', 'Down'], label: 'kh_drop' },
    { keys: ['1 2 3 4 5 6 7'], label: 'kh_col' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      yourTurn: 'SENİN SIRAN', aiTurn: 'RAKİP DÜŞÜNÜYOR', you: 'SEN', cpu: 'RAKİP',
      roundWin: 'KAZANDIN!', roundLose: 'KAYBETTİN', roundDraw: 'BERABERE',
      rival: 'Rakip: {name}', streak: 'Seri: {n}',
      kh_pick: 'Sütun seç', kh_drop: 'Pulu bırak', kh_col: 'O sütuna bırak', touchHint: 'Pul bırakmak için bir sütuna dokun',
      d0: 'Acemi', d1: 'Kolay', d2: 'Orta', d3: 'Zorlu', d4: 'Zor', d5: 'Uzman', d6: 'Efsane',
      netMine: 'SIRA SENDE', netTheirs: 'RAKİBİN SIRASI',
    },
    en: {
      yourTurn: 'YOUR TURN', aiTurn: 'AI THINKING', you: 'YOU', cpu: 'CPU',
      roundWin: 'YOU WIN!', roundLose: 'YOU LOSE', roundDraw: 'DRAW',
      rival: 'Rival: {name}', streak: 'Streak: {n}',
      kh_pick: 'Pick a column', kh_drop: 'Drop the chip', kh_col: 'Drop in that column', touchHint: 'Tap a column to drop a chip',
      d0: 'Rookie', d1: 'Easy', d2: 'Medium', d3: 'Tough', d4: 'Hard', d5: 'Expert', d6: 'Legend',
      netMine: 'YOUR TURN', netTheirs: 'THEIR TURN',
    },
  },
});
