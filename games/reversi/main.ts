import { launch, kenney, loadAudio, loadSfx, t, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { Brain, flips, legalMoves, count } from './ai';
import { BoardView, CountPanel } from './board';
import { REVERSI_THEME } from './theme';
import { REVERSI_INTRO } from './intro';

const BG = 'boardgame/png/chips/';

launch({
  meta: meta as GameMeta,
  background: '#0d2418',
  physics: 'none',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    l.image('disc-b', kenney(BG + 'chipblackwhite_border.png'));
    l.image('disc-w', kenney(BG + 'chipwhite_border.png'));
    const J = 'oga/junkala-sfx/general-sounds/';
    loadSfx(l, 'place', 'sfx-casino/audio/chiplay1');
    loadSfx(l, 'place2', 'sfx-casino/audio/chiplay3');
    loadSfx(l, 'flip', 'sfx-casino/audio/chipshandle2');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'turn', J + 'simple-bleeps/sfx-sounds-blip7');
    loadAudio(l, 'big', J + 'coins/sfx-coin-double3');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'pass', J + 'neutral-sounds/sfx-sound-neutral6');
    loadAudio(l, 'win', J + 'fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative1');
    loadSfx(l, 'clear', 'sfx-casino/audio/chipscollide3');
  },
  // the live backdrop: two computer rivals play a real game on the real board, as a round looks
  // in play (the board and the count card where the Play scene puts them): discs land and flip in
  // waves, and a finished board spins away for a new game. It sits under the theme's vignette
  // (depth -100).
  menuDecor(scene) {
    const view = new BoardView(scene, undefined, -100);
    const panel = new CountPanel(scene, view.L, -100);
    panel.setNames(t('cpu') + ' 1', t('cpu') + ' 2');
    const board: number[] = new Array(64).fill(0);
    let who = 1, wait = 0;
    const start = (): void => {
      view.clear(false); board.fill(0);
      for (const [i, p] of [[27, 2], [28, 1], [35, 1], [36, 2]]) { board[i] = p; view.put(i, p, false); }
      who = 1;
    };
    /** Plays one move for the side to move (a pass when it has none); false once neither can move. */
    const move = (animate: boolean): boolean => {
      if (!legalMoves(board, who).length) {
        who = 3 - who;
        if (!legalMoves(board, who).length) return false;
      }
      // a fair, lively game: both look a couple of moves ahead and now and then play loose
      const m = new Brain().choose(board, who, 3, 0.15, 20);
      if (m < 0) return false;
      const f = flips(board, m, who);
      board[m] = who; view.put(m, who, animate);
      for (const j of f) {
        board[j] = who;
        if (animate) {
          const dist = Math.max(Math.abs((j % 8) - (m % 8)), Math.abs(Math.floor(j / 8) - Math.floor(m / 8)));
          view.flip(j, who, 120 + dist * 90, undefined, false);
        } else view.put(j, who, false);
      }
      who = 3 - who;
      panel.set(count(board, 1), count(board, 2));
      return true;
    };
    // open mid-game, so the first frame already looks like a round in play
    start();
    for (let i = 0; i < 22; i++) move(false);
    panel.set(count(board, 1), count(board, 2));
    scene.time.addEvent({
      delay: 1000, loop: true, callback: () => {
        if (wait > 0) {
          if (--wait === 1) view.clear();
          if (wait === 0) { start(); panel.set(2, 2); }
          return;
        }
        if (!move(true)) wait = 5;
      },
    });
  },
  menuTheme: REVERSI_THEME,
  // its own boot intro (intro.ts): a black move turns six discs
  intro: REVERSI_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_pick' },
    { keys: ['Space', 'Enter'], label: 'kh_play' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      yourTurn: 'SENİN SIRAN', aiTurn: 'RAKİP DÜŞÜNÜYOR', pass: 'PAS!', you: 'SEN', cpu: 'RAKİP',
      roundWin: 'KAZANDIN!', roundLose: 'KAYBETTİN', roundDraw: 'BERABERE',
      rival: 'Rakip: {name}', streak: 'Seri: {n}',
      kh_pick: 'Kare seç', kh_play: 'Taşı koy', touchHint: 'Taş koymak için noktalı bir kareye dokun',
      d0: 'Acemi', d1: 'Kolay', d2: 'Orta', d3: 'Zor', d4: 'Uzman', d5: 'Efsane',
      netMine: 'SIRA SENDE', netTheirs: 'RAKİBİN SIRASI',
    },
    en: {
      yourTurn: 'YOUR TURN', aiTurn: 'AI THINKING', pass: 'PASS!', you: 'YOU', cpu: 'CPU',
      roundWin: 'YOU WIN!', roundLose: 'YOU LOSE', roundDraw: 'DRAW',
      rival: 'Rival: {name}', streak: 'Streak: {n}',
      kh_pick: 'Pick a square', kh_play: 'Place a disc', touchHint: 'Tap a dotted square to place a disc',
      d0: 'Rookie', d1: 'Easy', d2: 'Medium', d3: 'Hard', d4: 'Expert', d5: 'Legend',
      netMine: 'YOUR TURN', netTheirs: 'THEIR TURN',
    },
  },
});
