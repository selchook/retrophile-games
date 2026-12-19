import { launch, loadAudio, loadSfx, t, isLandscape, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { BoardView, Legend } from './board';
import { CELLS, RED, BLUE, chooseMove, openingMove, winPath } from './hex';
import { HEX_THEME } from './theme';
import { HEX_BRIDGE_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#0f1424',
  physics: 'none',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    const J = 'oga/junkala-sfx/general-sounds/';
    loadSfx(l, 'place', 'sfx-casino/audio/chiplay1');
    loadSfx(l, 'place2', 'sfx-casino/audio/chiplay3');
    loadSfx(l, 'clear', 'sfx-casino/audio/chipscollide3');
    loadAudio(l, 'swap', J + 'positive-sounds/sfx-sounds-powerup13');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'turn', J + 'simple-bleeps/sfx-sounds-blip7');
    loadAudio(l, 'chime', J + 'coins/sfx-coin-single2');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'win', J + 'fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative1');
  },
  // the live backdrop: two rivals play a real game on the real board, as a round looks in play
  // (the board and the legend where the Play scene puts them), opening mid-game and starting over
  // when a chain is complete. It sits under the theme's vignette (depth -100).
  menuDecor(scene) {
    const view = new BoardView(scene, undefined, -100);
    // the legend: beside the board in landscape; in portrait it would sit under the menu's bottom row
    if (isLandscape()) new Legend(scene, view.L, -100).setNames(t('you'), t('cpu'));
    const board = new Int8Array(CELLS);
    const lvl = { depth: 1, width: [10], noise: 0.35 };
    let moves = 0, wait = 0;
    const move = (animate: boolean): void => {
      const who = moves % 2 === 0 ? RED : BLUE;
      const i = moves === 0 ? openingMove(0) : chooseMove(board, who, lvl, 30);
      if (i < 0 || board[i]) return;
      board[i] = who; moves++;
      view.drop(i, who, () => {
        const path = winPath(board, who);
        if (path) { view.chain(path, 0xffd23f); wait = 4; }
      }, animate);
    };
    const reset = (fade: boolean): void => {
      view.clear(fade);
      board.fill(0); moves = 0;
      // open mid-game, so the first frame already looks like a round in play
      scene.time.delayedCall(fade ? 500 : 0, () => {
        for (let k = 0, n = 20 + Math.floor(Math.random() * 8); k < n && !wait; k++) move(false);
      });
    };
    reset(false);
    scene.time.addEvent({
      delay: 800, loop: true, callback: () => {
        if (wait > 0) { if (--wait === 0) reset(true); return; }
        move(true);
      },
    });
  },
  menuTheme: HEX_THEME,
  // its own boot intro (intro.ts): stones clink down until the last red one closes the bridge
  intro: HEX_BRIDGE_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_aim' },
    { keys: ['Space', 'Enter'], label: 'kh_place' },
    { keys: ['X'], label: 'kh_swap' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      aiTurn: 'RAKİP DÜŞÜNÜYOR', cpu: 'RAKİP', swapOr: 'OYNA YA DA DEĞİŞTİR', swapped: 'DEĞİŞTİ!',
      roundWin: 'KAZANDIN!', roundLose: 'KAYBETTİN',
      rival: 'Rakip: {name}', lv: 'Seviye {n}', streak: 'Seri: {n}',
      redGoal: 'üstten alta', blueGoal: 'soldan sağa',
      kh_aim: 'Altıgen seç', kh_place: 'Taş koy', kh_swap: 'Yer değiştir', touchHint: 'Dokun: nişan al · Tekrar dokun: taş koy',
      d0: 'Acemi', d1: 'Çırak', d2: 'Usta', d3: 'Zorlu', d4: 'Uzman', d5: 'Büyükusta',
    },
    en: {
      aiTurn: 'AI THINKING', cpu: 'CPU', swapOr: 'PLAY OR SWAP', swapped: 'SWAPPED!',
      roundWin: 'YOU WIN!', roundLose: 'YOU LOSE',
      rival: 'Rival: {name}', lv: 'Level {n}', streak: 'Streak: {n}',
      redGoal: 'top to bottom', blueGoal: 'left to right',
      kh_aim: 'Aim at a hex', kh_place: 'Place a stone', kh_swap: 'Swap', touchHint: 'Tap: aim · Tap again: place',
      d0: 'Rookie', d1: 'Apprentice', d2: 'Adept', d3: 'Tough', d4: 'Expert', d5: 'Grandmaster',
    },
  },
});
