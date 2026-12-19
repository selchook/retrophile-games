import { launch, loadAudio, getLang, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { makePuzzle, shapeFor, type Puzzle } from './logic';
import { LoopView, dictFor, GOOD, type WheelLetter } from './board';
import { LOOP_THEME } from './theme';
import { LOOP_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#2a3270',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'sel', J + 'simple-bleeps/sfx-sounds-blip3');
    loadAudio(l, 'found', J + 'coins/sfx-coin-cluster3');
    loadAudio(l, 'bonus', J + 'coins/sfx-coin-double2');
    loadAudio(l, 'dup', J + 'menu-sounds/sfx-menu-move4');
    loadAudio(l, 'wrong', J + 'negative-sounds/sfx-sounds-error8');
    loadAudio(l, 'hint', J + 'high-pitched-sounds/sfx-sounds-high7');
    loadAudio(l, 'shuffle', J + 'menu-sounds/sfx-menu-select2');
    loadAudio(l, 'clear', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'tick', J + 'simple-bleeps/sfx-sounds-blip10');
    loadAudio(l, 'timeup', J + 'negative-sounds/sfx-sounds-negative1');
  },
  // the live backdrop: a real level being solved in the menu's language, as a round looks in play
  // (the crossword and the wheel where the Play scene puts them): the swipe line links a word's
  // letters one by one, the word flies into its cells, and a filled crossword makes way for the
  // next level. It opens with two words in place and sits under the theme's vignette (depth -100).
  // The menu is rebuilt on a language change, so the words follow it.
  menuDecor(scene) {
    const view = new LoopView(scene, undefined, -100);
    const dict = dictFor(getLang());
    const used = new Set<string>();
    let level = 4, puzzle!: Puzzle, found: boolean[] = [];
    let target = -1, path: WheelLetter[] = [], step = 0, wait = 0;
    const next = (pop = true): void => {
      puzzle = makePuzzle(dict, shapeFor(level), used, Math.random) ?? makePuzzle(dict, shapeFor(3), new Set(), Math.random)!;
      view.buildGrid(puzzle, pop);
      view.buildWheel(puzzle.letters);
      found = puzzle.words.map(() => false);
      target = -1;
    };
    // a word counts as found once every one of its cells shows
    const settle = (): void => {
      puzzle.words.forEach((_, i) => {
        if (!found[i] && view.keys[i].every((k) => view.cells.get(k)!.shown)) { found[i] = true; view.pulse(view.keys[i]); }
      });
    };
    // open part solved: the first level stands at once with two words in place
    next(false);
    [0, 1].forEach((i) => { if (view.keys[i]) { view.keys[i].forEach((k) => view.reveal(k, GOOD, false)); found[i] = true; } });
    wait = 5;
    scene.time.addEvent({
      delay: 230, loop: true, callback: () => {
        if (wait > 0) {
          if (--wait === 0 && found.every(Boolean)) {
            level = level >= 9 ? 3 : level + 1;
            next();
            wait = 6;
          }
          return;
        }
        if (target < 0) {
          const open = found.map((f, i) => (f ? -1 : i)).filter((i) => i >= 0);
          if (!open.length) { view.wave(false); wait = 12; return; }
          target = open[Math.floor(Math.random() * open.length)];
          // the wheel letters that spell it, each used once
          const free = [...view.letters];
          path = [...puzzle.words[target].word].map((ch) => free.splice(free.findIndex((l) => l.ch === ch), 1)[0]);
          step = 0;
        }
        const word = puzzle.words[target].word;
        if (step < path.length) {
          view.press(path[step]);
          step++;
          view.drawLine(path.slice(0, step), null);
          view.setPreview(word.slice(0, step));
          return;
        }
        // let go: the word flies into the crossword
        view.lineG.clear();
        view.setPreview(word, GOOD);
        view.flyWord(word, view.keys[target], false, settle);
        found[target] = true;
        const done = path;
        scene.time.delayedCall(260, () => { done.forEach((l) => view.release(l)); view.setPreview(''); });
        target = -1;
        wait = 6;
      },
    });
  },
  menuTheme: LOOP_THEME,
  // its own boot intro (intro.ts): a swipe across the wheel filling a crossword word, then the logo
  intro: LOOP_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['A–Z'], label: 'kh_type' },
    { keys: ['Enter'], label: 'kh_send' },
    { keys: ['Backspace'], label: 'kh_erase' },
    { keys: ['Space'], label: 'kh_shuffle' },
    { keys: ['1'], label: 'kh_hint' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      bonus: 'Bonus', bonusWord: 'BONUS KELİME!', already: 'Zaten bulundu', tooShort: 'En az 3 harf',
      newHint: '+1 İPUCU', fullWord: 'TAM KELİME!', praise1: 'Harika!', praise2: 'Süper!', praise3: 'Muhteşem!',
      levelClear: 'BÖLÜM TAMAM!', timeBonus: 'Süre bonusu', timeUp: 'SÜRE BİTTİ!',
      kh_type: 'Harfleri yaz', kh_send: 'Gönder', kh_erase: 'Harf sil', kh_shuffle: 'Karıştır', kh_hint: 'İpucu',
    },
    en: {
      bonus: 'Bonus', bonusWord: 'BONUS WORD!', already: 'Already found', tooShort: 'At least 3 letters',
      newHint: '+1 HINT', fullWord: 'FULL WORD!', praise1: 'Great!', praise2: 'Superb!', praise3: 'Amazing!',
      levelClear: 'LEVEL CLEAR!', timeBonus: 'Time bonus', timeUp: "TIME'S UP!",
      kh_type: 'Type the letters', kh_send: 'Send', kh_erase: 'Delete a letter', kh_shuffle: 'Shuffle', kh_hint: 'Hint',
    },
  },
});
