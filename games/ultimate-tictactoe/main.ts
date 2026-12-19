import { launch, loadAudio, loadSfx, t, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { newState, legal, play, winLine, tactical, Mcts, type State } from './rules';
import { BoardView, Legend, X_COL, O_COL } from './board';
import { UTTT_THEME } from './theme';
import { UTTT_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#12102a',
  physics: 'none',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'markX', J + 'interactions/sfx-sounds-interaction5');
    loadAudio(l, 'markO', J + 'interactions/sfx-sounds-interaction6');
    loadAudio(l, 'boardWin', J + 'positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'boardLose', J + 'negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'fill', J + 'neutral-sounds/sfx-sound-neutral3');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'turn', J + 'simple-bleeps/sfx-sounds-blip7');
    loadAudio(l, 'chime', J + 'coins/sfx-coin-single2');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'win', J + 'fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'draw', J + 'neutral-sounds/sfx-sound-neutral6');
    loadSfx(l, 'clear', 'sfx-casino/audio/chipscollide3');
  },
  // the live backdrop: two computer rivals play a real game on the real board, as a round looks
  // in play (the board, the glowing boards to play and the legend where the Play scene puts them);
  // won small boards get their big mark, a won game its line, then the marks spin away and a new
  // game starts. It sits under the theme's vignette (depth -100). Each move is a short search
  // (a winning move first, else about 12 ms of the game's own tree search) once a second.
  menuDecor(scene) {
    const view = new BoardView(scene, undefined, -100);
    const legend = new Legend(scene, view.L, -100);
    legend.nameX.setText(t('cpu') + ' 1'); legend.nameO.setText(t('cpu') + ' 2');
    let st: State = newState(), wait = 0;
    const counts = (): void => {
      let x = 0, o = 0;
      for (let b = 0; b < 9; b++) { if (st.macro[b] === 1) x++; else if (st.macro[b] === 2) o++; }
      legend.countX.setText(t('boards', { n: x })); legend.countO.setText(t('boards', { n: o }));
    };
    const glow = (): void => {
      const allowed = Array.from({ length: 9 }, (_, b) => !st.winner && !st.macro[b] && (st.next < 0 || st.next === b));
      view.showAllowed(allowed, st.turn === 1 ? X_COL : O_COL);
    };
    /** Plays one move; true when the game is over. */
    const move = (animate: boolean): boolean => {
      let m = tactical(st);
      if (m < 0) {
        const moves = legal(st);
        if (!moves.length) return true;
        // a few careless moves keep every game different
        if (Math.random() < 0.15) m = moves[(Math.random() * moves.length) | 0];
        else { const ai = new Mcts(st); ai.run(animate ? 12 : 4); m = ai.best(); }
      }
      const who = st.turn, b = (m / 9) | 0;
      const closed = play(st, m);
      if (animate) view.put(m, who, () => undefined);
      else { view.put(m, who); view.lastMark.setPosition(view.cx(m), view.cy(m)).setVisible(true); }
      if (closed) view.close(b, closed, animate);
      counts(); glow();
      return st.winner !== 0;
    };
    const reset = (moves: number): void => {
      for (let tries = 0; tries < 8; tries++) {
        view.clear(false); st = newState();
        // open mid-game, so the first frame already looks like a round in play
        let ended = false;
        for (let k = 0; k < moves && !ended; k++) ended = move(false);
        if (!ended) return;
      }
    };
    reset(22);
    counts(); glow();
    scene.time.addEvent({
      delay: 900, loop: true, callback: () => {
        if (wait > 0) {
          if (--wait === 1) view.clear();
          if (wait === 0) { st = newState(); counts(); glow(); }
          return;
        }
        if (move(true)) {
          const line = winLine(st);
          if (line) scene.time.delayedCall(400, () => view.winLine(line, st.winner === 1 ? X_COL : O_COL));
          wait = 5;
        }
      },
    });
  },
  menuTheme: UTTT_THEME,
  // its own boot intro (intro.ts): X takes the centre board and play jumps to the next
  intro: UTTT_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_aim' },
    { keys: ['Space', 'Enter'], label: 'kh_play' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      aiTurn: 'RAKİP DÜŞÜNÜYOR', cpu: 'RAKİP', anywhere: 'İSTEDİĞİN YERE',
      roundWin: 'KAZANDIN!', roundLose: 'KAYBETTİN', roundDraw: 'BERABERE',
      rival: 'Rakip: {name}', lv: 'Seviye {n}', streak: 'Seri: {n}', boards: 'Tahta: {n}',
      kh_aim: 'Kare seç', kh_play: 'İşaretini koy', touchHint: 'Parlayan tahtada bir kareye dokun',
      d0: 'Acemi', d1: 'Çırak', d2: 'Usta', d3: 'Zorlu', d4: 'Uzman', d5: 'Büyükusta',
    },
    en: {
      aiTurn: 'AI THINKING', cpu: 'CPU', anywhere: 'PLAY ANYWHERE',
      roundWin: 'YOU WIN!', roundLose: 'YOU LOSE', roundDraw: 'DRAW',
      rival: 'Rival: {name}', lv: 'Level {n}', streak: 'Streak: {n}', boards: 'Boards: {n}',
      kh_aim: 'Aim at a square', kh_play: 'Place your mark', touchHint: 'Tap a square on a glowing board',
      d0: 'Rookie', d1: 'Apprentice', d2: 'Adept', d3: 'Tough', d4: 'Expert', d5: 'Grandmaster',
    },
  },
});
