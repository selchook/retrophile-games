import { launch, loadAudio, loadSfx, t, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { N, LEVELS, choose, winLine } from './ai';
import { BoardView, Legend } from './board';
import { GOMOKU_THEME } from './theme';
import { GOMOKU_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#1c140c',
  physics: 'none',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    const J = 'oga/junkala-sfx/general-sounds/';
    loadSfx(l, 'place', 'sfx-casino/audio/chiplay1');
    loadSfx(l, 'place2', 'sfx-casino/audio/chiplay3');
    loadSfx(l, 'clear', 'sfx-casino/audio/chipscollide3');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'turn', J + 'simple-bleeps/sfx-sounds-blip7');
    loadAudio(l, 'chime', J + 'coins/sfx-coin-single2');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'win', J + 'fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'draw', J + 'neutral-sounds/sfx-sound-neutral6');
  },
  // the live backdrop: two computer rivals play a real game on the real board, as a round looks
  // in play (the board and the legend where the Play scene puts them); a won five glows, the stones
  // spin away and a new game starts. It sits under the theme's vignette (depth -100).
  menuDecor(scene) {
    const view = new BoardView(scene, undefined, -100);
    new Legend(scene, view.L, -100).set(t('cpu') + ' 1', t('cpu') + ' 2');
    const board: number[] = new Array(N * N).fill(0);
    let who = 1, wait = 0;
    // a fair, lively game between two mid-ladder rivals (no forcing search: cheap per move)
    const level = LEVELS[2];
    /** Plays one move; returns the winning five, [] for a full board, null while the game goes on. */
    const move = (animate: boolean): number[] | null => {
      const i = board.some((v) => v) ? choose(board, who, level) : (N * N - 1) / 2;
      if (i < 0 || board[i]) return [];
      const me = who;
      board[i] = me;
      if (animate) view.place(i, me, () => undefined);
      else { view.put(i, me); view.lastMark.setPosition(view.px(i), view.py(i)).setVisible(true); }
      who = 3 - who;
      return winLine(board, i) ?? (board.every((v) => v) ? [] : null);
    };
    const reset = (moves: number): void => {
      for (let tries = 0; tries < 8; tries++) {
        view.clear(false); board.fill(0); who = 1;
        // open mid-game, so the first frame already looks like a round in play
        let ended = false;
        for (let k = 0; k < moves && !ended; k++) ended = move(false) !== null;
        if (!ended) return;
      }
    };
    reset(20);
    scene.time.addEvent({
      delay: 950, loop: true, callback: () => {
        if (wait > 0) {
          if (--wait === 1) view.clear();
          if (wait === 0) { board.fill(0); who = 1; }
          return;
        }
        const end = move(true);
        if (end) {
          if (end.length) scene.time.delayedCall(300, () => view.celebrate(end, 0xffd23f));
          wait = 5;
        }
      },
    });
  },
  menuTheme: GOMOKU_THEME,
  // its own boot intro (intro.ts): stones drop on the kaya board until five in a row glow
  intro: GOMOKU_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_aim' },
    { keys: ['Space', 'Enter'], label: 'kh_place' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      yourTurn: 'SIRA SENDE', aiTurn: 'RAKİP DÜŞÜNÜYOR', cpu: 'RAKİP',
      roundWin: 'KAZANDIN!', roundLose: 'KAYBETTİN', roundDraw: 'BERABERE',
      rival: 'Rakip: {name}', lv: 'Seviye {n}', streak: 'Seri: {n}',
      kh_aim: 'Kesişim seç', kh_place: 'Taş koy', touchHint: 'Dokun: nişan al · Tekrar dokun: taş koy',
      d0: 'Acemi', d1: 'Çırak', d2: 'Usta', d3: 'Zorlu', d4: 'Uzman', d5: 'Büyükusta',
    },
    en: {
      yourTurn: 'YOUR TURN', aiTurn: 'AI THINKING', cpu: 'CPU',
      roundWin: 'YOU WIN!', roundLose: 'YOU LOSE', roundDraw: 'DRAW',
      rival: 'Rival: {name}', lv: 'Level {n}', streak: 'Streak: {n}',
      kh_aim: 'Aim at a point', kh_place: 'Place a stone', touchHint: 'Tap: aim · Tap again: place',
      d0: 'Rookie', d1: 'Apprentice', d2: 'Adept', d3: 'Tough', d4: 'Expert', d5: 'Grandmaster',
    },
  },
});
