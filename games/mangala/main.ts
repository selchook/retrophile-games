import { launch, loadAudio, loadSfx, t, upper, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { BoardView, namePlate } from './board';
import { initial, legal, play, choose, other, type Board, type Side } from './rules';
import { MANGALA_THEME } from './theme';
import { MANGALA_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#1d120b',
  physics: 'none',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    const J = 'oga/junkala-sfx/general-sounds/';
    loadSfx(l, 'pick', 'sfx-casino/audio/chipshandle2');
    loadSfx(l, 'drop', 'sfx-casino/audio/chiplay1');
    loadSfx(l, 'store', 'sfx-impact/audio/impactglass_light_001');
    loadSfx(l, 'clear', 'sfx-casino/audio/chipscollide3');
    loadAudio(l, 'capture', J + 'coins/sfx-coin-cluster3');
    loadAudio(l, 'steal', J + 'negative-sounds/sfx-sounds-damage1');
    loadAudio(l, 'again', J + 'positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'turn', J + 'simple-bleeps/sfx-sounds-blip7');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'win', J + 'fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'draw', J + 'neutral-sounds/sfx-sound-neutral6');
  },
  // the live backdrop: two rivals play a real game on the real board, as a round looks in play
  // (the board and the name plates where the Play scene puts them), opening a few moves in and
  // starting over when a game ends. It sits under the theme's vignette (depth -100).
  menuDecor(scene) {
    const view = new BoardView(scene, undefined, -100);
    const L = view.L;
    const plates = [namePlate(scene, L.col, L.plateMeY, L.plateW, t('you'), 0xff7a4a, -98), namePlate(scene, L.col, L.plateThemY, L.plateW, upper(t('cpu')), 0x3ee6ff, -98)];
    const lvl = { depth: 3, slip: 0.2 };
    const labels = { capture: (kind: 'even' | 'empty') => (kind === 'even' ? t('even') : t('emptyPit')), sweep: t('sweep') };
    let board: Board = initial(), side: Side = 0, busy = false, wait = 0;
    const lit = (): void => plates.forEach((p, k) => p.setAlpha(k === side ? 1 : 0.55));
    const reset = (animate: boolean): void => {
      board = initial(); side = 0;
      // open a few moves in, so the first frame already looks like a game in play
      for (let k = 0, n = 6 + Math.floor(Math.random() * 5); k < n; k++) {
        const r = play(board, side, choose(board, side, lvl));
        if (r.over) break;
        board = r.board;
        if (!r.again) side = other(side);
      }
      view.resetStones(board, animate);
      lit();
    };
    reset(false);
    scene.time.addEvent({
      delay: 900, loop: true, callback: () => {
        if (wait > 0) {
          if (--wait === 1) view.sweepAway();
          if (wait === 0) reset(true);
          return;
        }
        if (busy) return;
        if (!legal(board, side).length) { wait = 4; return; }
        const pit = choose(board, side, lvl), r = play(board, side, pit);
        busy = true;
        view.sow(side, pit, r, labels, () => {
          busy = false;
          board = r.board;
          view.syncSprites(board);
          if (r.over) { wait = 4; return; }
          if (!r.again) side = other(side);
          lit();
        });
      },
    });
  },
  menuTheme: MANGALA_THEME,
  // its own boot intro (intro.ts): a pit sown stone by stone, the last into the store for another turn
  intro: MANGALA_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left Right', 'A D'], label: 'kh_pit' },
    { keys: ['Space', 'Enter', 'Up'], label: 'kh_sow' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      aiTurn: 'RAKİP DÜŞÜNÜYOR', cpu: 'BİLGİSAYAR', again: 'BİR DAHA!', even: 'ÇİFT!', emptyPit: 'BOŞ KUYU!', sweep: 'TAŞLAR BİTTİ!',
      notYours: 'Senin kuyun değil', roundWin: 'KAZANDIN!', roundLose: 'KAYBETTİN', roundDraw: 'BERABERE',
      rival: 'Rakip: {name}', lv: 'Seviye {n}', streak: 'Seri: {n}',
      kh_pit: 'Kuyu seç', kh_sow: 'Taşları dağıt', touchHint: 'Alttaki kuyularından birine dokun, taşlar sağa doğru dağılır',
      rules: 'Son taş hazinene düşerse tekrar oynarsın. Rakip kuyuyu çift yaparsan oradaki taşları alırsın.',
      d0: 'Çaylak', d1: 'Heveskâr', d2: 'Kahvehane Ustası', d3: 'Zorlu', d4: 'Üstat', d5: 'Mangala Ustası',
    },
    en: {
      aiTurn: 'CPU THINKING', cpu: 'CPU', again: 'GO AGAIN!', even: 'EVEN!', emptyPit: 'EMPTY PIT!', sweep: 'SIDE CLEARED!',
      notYours: 'Not your pit', roundWin: 'YOU WIN!', roundLose: 'YOU LOSE', roundDraw: 'DRAW',
      rival: 'Rival: {name}', lv: 'Level {n}', streak: 'Streak: {n}',
      kh_pit: 'Pick a pit', kh_sow: 'Sow the stones', touchHint: 'Tap one of your pits at the bottom; the stones are sown to the right',
      rules: 'Last stone in your store: play again. Make a rival pit even and you take its stones.',
      d0: 'Rookie', d1: 'Amateur', d2: 'Café Champ', d3: 'Tough', d4: 'Master', d5: 'Mangala Grandmaster',
    },
  },
});
