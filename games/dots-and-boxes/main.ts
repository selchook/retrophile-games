import { launch, kenney, loadAudio, t, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { LINES, BOXES, LEVELS, choose, completes } from './ai';
import { BoardView, ScorePanel } from './board';
import { DOTS_THEME } from './theme';
import { DOTS_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#0f1029',
  physics: 'none',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    l.image('glow', kenney('puzzle2/png/particles_white/particlewhite_4.png'));
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'line', J + 'menu-sounds/sfx-menu-select2');
    loadAudio(l, 'box', J + 'coins/sfx-coin-single3');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'turn', J + 'simple-bleeps/sfx-sounds-blip7');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'clear', 'oga/junkala-sfx/movement/portals-and-transitions/sfx-movement-portal2');
    loadAudio(l, 'win', J + 'fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative1');
  },
  // the live backdrop: two rivals play a real game on the real board, as a round looks in play
  // (the board and the score card where the Play scene puts them), restarting when the board is
  // full. It sits under the theme's vignette (depth -100).
  menuDecor(scene) {
    const board = new BoardView(scene, undefined, -100);
    const panel = new ScorePanel(scene, board.L, t('cpu'), -100);
    const lines = new Uint8Array(LINES);
    const owner: number[] = new Array(BOXES).fill(0);
    const sides = [LEVELS[3], LEVELS[2]];
    let who = 1, wait = 0;
    const move = (animate: boolean): void => {
      const l = choose(lines, sides[who - 1]);
      if (l < 0) return;
      const done = completes(lines, l);
      lines[l] = 1;
      board.line(l, who, animate);
      for (const [k, b] of done.entries()) { owner[b] = who; board.claim(b, who, k, animate); }
      if (!done.length) who = 3 - who;
      panel.set(owner.filter((o) => o === 1).length, owner.filter((o) => o === 2).length);
    };
    const reset = (moves: number): void => {
      board.clear(moves === 0);
      lines.fill(0); owner.fill(0); who = 1;
      // open mid-game, so the first frame already looks like a round in play: lines on the board
      // and a few boxes claimed on each side
      for (let i = 0; i < moves || (owner.filter((o) => o).length < 7 && lines.filter((v) => v).length < 50); i++) move(false);
      panel.set(owner.filter((o) => o === 1).length, owner.filter((o) => o === 2).length);
    };
    reset(26);
    scene.time.addEvent({
      delay: 650, loop: true, callback: () => {
        if (wait > 0) { if (--wait === 0) reset(0); return; }
        move(true);
        if (owner.every((o) => o)) wait = 4;
      },
    });
  },
  menuTheme: DOTS_THEME,
  // its own boot intro (intro.ts): neon lines drawn in turn, one closes a chain of boxes
  intro: DOTS_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_pick' },
    { keys: ['X', 'Tab'], label: 'kh_flip' },
    { keys: ['Space', 'Enter'], label: 'kh_draw' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      yourTurn: 'SIRA SENDE', again: 'BİR DAHA!', aiTurn: 'RAKİP DÜŞÜNÜYOR', cpu: 'RAKİP',
      roundWin: 'KAZANDIN!', roundLose: 'KAYBETTİN', champion: 'ŞAMPİYON!',
      rival: 'Rakip: {name}', lv: 'Seviye {n}', streak: 'Seri: {n}',
      kh_pick: 'Çizgi seç', kh_flip: 'Yatay / dikey', kh_draw: 'Çiz', touchHint: 'İki noktanın arasına dokun: çizgi çiz',
      d0: 'Acemi', d1: 'Kolay', d2: 'Kurnaz', d3: 'Zincirci', d4: 'Usta',
      // the Easy ladder: its first rival is weaker than Acemi, the second plays like Acemi, the third sits below Kolay
      e0: 'Çaylak', e1: 'Acemi', e2: 'Çırak',
    },
    en: {
      yourTurn: 'YOUR TURN', again: 'GO AGAIN!', aiTurn: 'AI THINKING', cpu: 'CPU',
      roundWin: 'YOU WIN!', roundLose: 'YOU LOSE', champion: 'CHAMPION!',
      rival: 'Rival: {name}', lv: 'Level {n}', streak: 'Streak: {n}',
      kh_pick: 'Pick a line', kh_flip: 'Across / down', kh_draw: 'Draw', touchHint: 'Tap between two dots to draw a line',
      d0: 'Rookie', d1: 'Easy', d2: 'Sly', d3: 'Chainer', d4: 'Master',
      // the Easy ladder: its first rival is weaker than Rookie, the second plays like Rookie, the third sits below Easy
      e0: 'Novice', e1: 'Rookie', e2: 'Apprentice',
    },
  },
});
