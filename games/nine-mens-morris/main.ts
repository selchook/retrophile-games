import { launch, loadAudio, loadSfx, t, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { BoardView } from './board';
import { newState, clone, apply, choose, count, result } from './rules';
import { MORRIS_THEME } from './theme';
import { MORRIS_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#1a1410',
  physics: 'none',
  difficulty: true,
  preload(scene) {
    const l = scene.load;
    const J = 'oga/junkala-sfx/general-sounds/';
    loadSfx(l, 'place', 'sfx-casino/audio/chiplay1');
    loadSfx(l, 'place2', 'sfx-casino/audio/chiplay3');
    loadSfx(l, 'pick', 'sfx-casino/audio/chipshandle2');
    loadSfx(l, 'clear', 'sfx-casino/audio/chipscollide3');
    loadAudio(l, 'mill', J + 'positive-sounds/sfx-sounds-powerup10');
    loadAudio(l, 'capture', J + 'impacts/sfx-sounds-impact8');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'turn', J + 'simple-bleeps/sfx-sounds-blip7');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'win', J + 'fanfares/sfx-sounds-fanfare2');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'draw', J + 'neutral-sounds/sfx-sound-neutral6');
  },
  // the live backdrop: two rivals play a real game on the real board, as a round looks in play
  // (the board, the hands and their chips where the Play scene puts them), opening mid-game and
  // starting over when a game ends. It sits under the theme's vignette (depth -100).
  menuDecor(scene) {
    const view = new BoardView(scene, undefined, -100);
    const lvl = { depth: 2, ms: 25, noise: 0.3 };
    let st = newState(), wait = 0;
    const names = (): void => view.setNames(`${t('you')} · ${count(st, 1)}`, `${t('cpu')} · ${count(st, 2)}`);
    const move = (animate: boolean): void => {
      const m = choose(clone(st), lvl);
      if (!m) return;
      const who = st.turn;
      apply(st, m);
      if (!animate) return;
      view.step(who, m.f, m.t, 320);
      if (m.x >= 0) scene.time.delayedCall(340, () => { view.glowMills(m.t, st.board); scene.time.delayedCall(380, () => { view.take(m.x); names(); }); });
      else scene.time.delayedCall(320, names);
    };
    const reset = (fade: boolean): void => {
      view.clear(fade);
      st = newState();
      // open mid-game, so the first frame already looks like a round in play: most stones
      // placed, a mill or two closed
      const plies = 13 + Math.floor(Math.random() * 4);
      for (let i = 0; i < plies && !result(st); i++) move(false);
      scene.time.delayedCall(fade ? 500 : 0, () => {
        view.setBoard(st.board);
        view.dealHands(st.hand, fade);
        names();
      });
    };
    reset(false);
    scene.time.addEvent({
      delay: 1100, loop: true, callback: () => {
        if (wait > 0) { if (--wait === 0) reset(true); return; }
        move(true);
        const r = result(st);
        if (r) { if (r !== 3) scene.time.delayedCall(800, () => view.tumble(st.board, 3 - r)); wait = 4; }
      },
    });
  },
  menuTheme: MORRIS_THEME,
  // its own boot intro (intro.ts): an ivory stone slides in to close a mill and takes an ebony stone
  intro: MORRIS_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_point' },
    { keys: ['Space', 'Enter'], label: 'kh_play' },
    { keys: ['X'], label: 'kh_drop' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      aiTurn: 'RAKİP DÜŞÜNÜYOR', cpu: 'RAKİP', mill: 'DEĞİRMEN!',
      roundWin: 'KAZANDIN!', roundLose: 'KAYBETTİN', roundDraw: 'BERABERE',
      rival: 'Rakip: {name}', lv: 'Seviye {n}', streak: 'Seri: {n}',
      pPlace: 'Boş bir noktaya taş koy', pPick: 'Oynatacağın taşı seç', pDest: 'Taşı komşu boş noktaya götür',
      pFlyPick: 'Üç taşın kaldı: uçacak taşı seç', pFly: 'İstediğin boş noktaya uç', pTake: 'Rakibin bir taşını al',
      flyNow: 'UÇMA ZAMANI!', drawSoon: 'Taş alınmazsa yakında berabere', rTwo: 'İki taş kaldı', rBlocked: 'Hamle kalmadı', rQuiet: 'Uzun süre taş alınmadı',
      kh_point: 'Nokta seç', kh_play: 'Taş koy / oynat', kh_drop: 'Seçimi bırak', touchHint: 'Noktaya dokun · Taşına, sonra hedefe dokun',
      d0: 'Acemi', d1: 'Çırak', d2: 'Usta', d3: 'Zorlu', d4: 'Uzman', d5: 'Büyükusta',
    },
    en: {
      aiTurn: 'AI THINKING', cpu: 'CPU', mill: 'MILL!',
      roundWin: 'YOU WIN!', roundLose: 'YOU LOSE', roundDraw: 'DRAW',
      rival: 'Rival: {name}', lv: 'Level {n}', streak: 'Streak: {n}',
      pPlace: 'Place a stone on an empty point', pPick: 'Pick a stone to move', pDest: 'Move it to a free neighbouring point',
      pFlyPick: 'Three stones left: pick one to fly', pFly: 'Fly to any empty point', pTake: "Take one of your rival's stones",
      flyNow: 'TIME TO FLY!', drawSoon: 'No capture soon means a draw', rTwo: 'Down to two stones', rBlocked: 'No moves left', rQuiet: 'No capture for too long',
      kh_point: 'Pick a point', kh_play: 'Place / move', kh_drop: 'Drop selection', touchHint: 'Tap a point · Tap your stone, then its target',
      d0: 'Rookie', d1: 'Apprentice', d2: 'Adept', d3: 'Tough', d4: 'Expert', d5: 'Grandmaster',
    },
  },
});
