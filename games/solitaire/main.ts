import { launch, loadAudio, loadSfx, rng, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { Table, deal, STOCK, WASTE, F0, T0, MAX_PASSES, suitOf, rankOf, isRed, type TableState } from './table';
import { SOLITAIRE_THEME } from './theme';
import { SOLITAIRE_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#0f3d26',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    // the cards and the table are painted at run time (art.ts); only sounds load here.
    // Physical card sounds are Kenney casino; cues and stings come from the Junkala pack.
    loadSfx(l, 'place1', 'sfx-casino/audio/cardplace1');
    loadSfx(l, 'place2', 'sfx-casino/audio/cardplace3');
    loadSfx(l, 'place3', 'sfx-casino/audio/cardplace4');
    loadSfx(l, 'flip1', 'sfx-casino/audio/cardslide5');
    loadSfx(l, 'flip2', 'sfx-casino/audio/cardslide6');
    loadSfx(l, 'shuffle', 'sfx-casino/audio/cardshuffle');
    loadSfx(l, 'recycle', 'sfx-casino/audio/cardshove2');
    loadSfx(l, 'fan', 'sfx-casino/audio/cardfan2');
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'found', J + 'coins/sfx-coin-single1');
    loadAudio(l, 'suit', J + 'coins/sfx-coin-cluster3');
    loadAudio(l, 'reveal', J + 'high-pitched-sounds/sfx-sounds-high6');
    loadAudio(l, 'hint', J + 'high-pitched-sounds/sfx-sounds-high2');
    loadAudio(l, 'ready', J + 'positive-sounds/sfx-sounds-powerup2');
    loadAudio(l, 'cursor', J + 'menu-sounds/sfx-menu-move3');
    loadAudio(l, 'error', J + 'negative-sounds/sfx-sounds-error6');
    loadAudio(l, 'undo', J + 'pause-sounds/sfx-sounds-pause2-out');
    loadAudio(l, 'stuck', J + 'negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'win', J + 'fanfares/sfx-sounds-fanfare1');
  },
  // the live backdrop: the real table playing itself, as a round looks in play (the felt, the
  // piles and the cards where the Play scene puts them): it plays a card up to its foundation when
  // one fits, moves a run to turn a hidden card up, plays the waste card to a column, else turns the
  // stock, and deals again when the deal is solved or stuck. It opens forty moves into a deal and
  // sits under the theme's vignette (a layer at depth -100).
  menuDecor(scene) {
    const layer = scene.add.layer().setDepth(-100);
    let st: TableState = deal(rng.shuffle([...Array(52).keys()]));
    const table = new Table(scene, () => st, layer);
    let wait = 0, idle = 0;
    const top = (p: number[]): number | undefined => p[p.length - 1];
    const fitsFound = (id: number): boolean => rankOf(id) === st.piles[F0 + suitOf(id)].length + 1;
    const fitsTab = (id: number, c: number): boolean => {
      const p = st.piles[T0 + c], t = top(p);
      return t === undefined ? rankOf(id) === 13 : st.up[t] && isRed(t) !== isRed(id) && rankOf(t) === rankOf(id) + 1;
    };
    const move = (from: number, index: number, to: number): void => {
      st.piles[to].push(...st.piles[from].splice(index));
      const left = st.piles[from], t = top(left);
      if (from >= T0 && t !== undefined) st.up[t] = true;
    };
    /** One move of the demo; false when the deal is over (solved, or stuck going round the stock). */
    const step = (): boolean => {
      if (st.piles.slice(F0, T0).every((p) => p.length === 13)) return false;
      for (const p of [WASTE, ...[0, 1, 2, 3, 4, 5, 6].map((c) => T0 + c)]) {
        const t = top(st.piles[p]);
        if (t !== undefined && st.up[t] && fitsFound(t)) { move(p, st.piles[p].length - 1, F0 + suitOf(t)); idle = 0; return true; }
      }
      for (let c = 0; c < 7; c++) {
        const p = st.piles[T0 + c], i = p.findIndex((id) => st.up[id]);
        if (i <= 0) continue;
        for (let d = 0; d < 7; d++) if (d !== c && fitsTab(p[i], d)) { move(T0 + c, i, T0 + d); idle = 0; return true; }
      }
      const w = top(st.piles[WASTE]);
      if (w !== undefined) for (let d = 0; d < 7; d++) if (fitsTab(w, d)) { move(WASTE, st.piles[WASTE].length - 1, T0 + d); idle = 0; return true; }
      if (++idle > 30) return false;
      if (st.piles[STOCK].length) { const id = st.piles[STOCK].pop()!; st.up[id] = true; st.piles[WASTE].push(id); return true; }
      if (!st.piles[WASTE].length) return false;
      st.piles[STOCK] = st.piles[WASTE].reverse().map((id) => { st.up[id] = false; return id; });
      st.piles[WASTE] = [];
      st.passes = Math.min(MAX_PASSES, st.passes + 1);
      return true;
    };
    const reset = (opening: number): void => {
      st = deal(rng.shuffle([...Array(52).keys()]));
      idle = 0;
      for (let i = 0; i < opening; i++) step();
      table.layout(opening ? { dur: 0 } : { deal: true });
    };
    reset(40);
    scene.time.addEvent({
      delay: 600, loop: true, callback: () => {
        if (wait > 0) { if (--wait === 0) reset(0); return; }
        if (step()) table.layout({ dur: 260 });
        else wait = 5;
      },
    });
  },
  menuTheme: SOLITAIRE_THEME,
  // its own boot intro (intro.ts): a Klondike deal, the ace and two of hearts flying home
  intro: SOLITAIRE_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Left Right Up Down'], label: 'kh_pick' },
    { keys: ['Enter'], label: 'kh_play' },
    { keys: ['Space'], label: 'kh_draw' },
    { keys: ['X', 'H'], label: 'kh_tools' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      undo: 'GERİ AL', hint: 'İPUCU', auto: 'OTOMATİK BİTİR', giveUp: 'PES ET', sure: 'EMİN MİSİN?',
      noMoves: 'HAMLE KALMADI', solved: 'TEBRİKLER!', gaveUp: 'PES ETTİN',
      cards: 'kart', passN: 'Tur {n}/{m}', noUseful: 'Yararlı hamle yok',
      timeBonus: 'Süre {t} · bonus +{n}',
      kh_pick: 'Kart seç', kh_play: 'Oyna', kh_draw: 'Kart çek', kh_tools: 'Geri al · İpucu',
    },
    en: {
      undo: 'UNDO', hint: 'HINT', auto: 'AUTO FINISH', giveUp: 'GIVE UP', sure: 'SURE?',
      noMoves: 'NO MOVES LEFT', solved: 'SOLVED!', gaveUp: 'YOU GAVE UP',
      cards: 'cards', passN: 'Pass {n}/{m}', noUseful: 'No useful move',
      timeBonus: 'Time {t} · bonus +{n}',
      kh_pick: 'Pick a card', kh_play: 'Play it', kh_draw: 'Draw', kh_tools: 'Undo · Hint',
    },
  },
});
