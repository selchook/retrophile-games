import { launch, kenney, loadAudio, loadSfx, t, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { BoardView, CountTray } from './board';
import { W, BL, DrawWatch, initial, choose, apply, count, isProgress } from './rules';
import { DAMA_THEME } from './theme';
import { TURKISH_DRAUGHTS_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#22140b',
  physics: 'none',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    l.image('pc-w', kenney('boardgame/png/pieces_white/piecewhite_border11.png'));
    l.image('pc-b', kenney('boardgame/png/pieces_black/pieceblack_border11.png'));
    const J = 'oga/junkala-sfx/general-sounds/';
    loadSfx(l, 'place', 'sfx-impact/audio/impactwood_light_000');
    loadSfx(l, 'place2', 'sfx-impact/audio/impactwood_light_003');
    loadSfx(l, 'pick', 'sfx-impact/audio/impactwood_light_002');
    loadSfx(l, 'jump', 'sfx-impact/audio/impactplank_medium_001');
    loadAudio(l, 'capture', J + 'impacts/sfx-sounds-impact8');
    loadAudio(l, 'king', J + 'positive-sounds/sfx-sounds-powerup12');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'turn', J + 'simple-bleeps/sfx-sounds-blip7');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'win', J + 'fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'draw', J + 'neutral-sounds/sfx-sound-neutral6');
    loadSfx(l, 'clear', 'sfx-casino/audio/chipscollide3');
  },
  // the live backdrop: two rivals play a real game on the real board, as a round looks in play
  // (the board and the piece tray where the Play scene puts them), a new game once one is over.
  // It opens mid-game and sits under the theme's vignette (depth -100).
  menuDecor(scene) {
    const view = new BoardView(scene, undefined, -100);
    const tray = new CountTray(scene, view.L, t('cpu'), -100);
    let board = initial(), side = W, plies = 0, wait = 0, busy = false;
    const draws = new DrawWatch();
    const left = (s: number): number => { const n = count(board, s); return n.men + n.kings; };
    /** One move by the side to play (depth 2, a few random moves); false when the game is over. */
    const move = (animate: boolean): boolean => {
      if (plies > 140 || draws.verdict(board, side)) return false;
      const m = choose(board, side, animate ? [2, 0.15] : [1, 0.5]);
      if (!m) return false;
      const progress = isProgress(board, m);
      const mover = side;
      if (!animate) {
        apply(board, m);
      } else {
        busy = true;
        const promote = apply(board, m);
        view.animate(m, mover, () => undefined, (sprite) => {
          if (promote) view.crown(sprite, mover === W ? 'pc-w' : 'pc-b');
          tray.set(left(W), left(BL));
          busy = false;
        });
      }
      draws.record(progress, board, -side);
      side = -side; plies++;
      return true;
    };
    const reset = (opening: number): void => {
      board = initial(); side = W; plies = 0;
      draws.reset(board, W);
      // open mid-game: a dozen quick moves each, so the first frame already looks like a round in play
      for (let i = 0; i < opening; i++) if (!move(false)) { board = initial(); side = W; plies = 0; draws.reset(board, W); }
      view.reset(board, opening === 0);
      tray.set(left(W), left(BL));
    };
    reset(22);
    scene.time.addEvent({
      delay: 1100, loop: true, callback: () => {
        if (busy) return;
        if (wait > 0) { if (--wait === 0) reset(0); return; }
        if (!move(true)) wait = 3;
      },
    });
  },
  menuTheme: DAMA_THEME,
  // its own boot intro (intro.ts): a white man taking three and crowned a dama, then the logo
  intro: TURKISH_DRAUGHTS_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_square' },
    { keys: ['Space', 'Enter'], label: 'kh_play' },
    { keys: ['X', 'Backspace'], label: 'kh_drop' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      yourTurn: 'SIRA SENDE', mustTake: 'TAŞ ALMAK ZORUNLU!', aiTurn: 'RAKİP DÜŞÜNÜYOR', cpu: 'RAKİP', dama: 'DAMA!',
      roundWin: 'KAZANDIN!', roundLose: 'KAYBETTİN', roundDraw: 'BERABERE',
      why_fifty: '50 HAMLEDİR İLERLEME YOK', why_repeat: 'AYNI KONUM 3. KEZ', why_damas: 'DAMAYA KARŞI DAMA',
      rival: 'Rakip: {name}', lv: 'Seviye {n}', streak: 'Seri: {n}',
      kh_square: 'Kare seç', kh_play: 'Taşı seç / oyna', kh_drop: 'Taşı bırak', touchHint: 'Taşa dokun, sonra gideceği kareye dokun',
      d0: 'Acemi', d1: 'Heveskâr', d2: 'Mahalle Ustası', d3: 'Zorlu', d4: 'Uzman', d5: 'Dama Ustası',
    },
    en: {
      yourTurn: 'YOUR TURN', mustTake: 'CAPTURE IS A MUST!', aiTurn: 'AI THINKING', cpu: 'CPU', dama: 'DAMA!',
      roundWin: 'YOU WIN!', roundLose: 'YOU LOSE', roundDraw: 'DRAW',
      why_fifty: 'NO PROGRESS IN 50 MOVES', why_repeat: 'SAME POSITION 3 TIMES', why_damas: 'DAMA AGAINST DAMA',
      rival: 'Rival: {name}', lv: 'Level {n}', streak: 'Streak: {n}',
      kh_square: 'Pick a square', kh_play: 'Select / play', kh_drop: 'Drop the piece', touchHint: 'Tap a piece, then tap where it goes',
      d0: 'Rookie', d1: 'Amateur', d2: 'Local Hero', d3: 'Tough', d4: 'Expert', d5: 'Dama Master',
    },
  },
});
