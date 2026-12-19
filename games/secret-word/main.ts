import { launch, loadAudio, getLang, isLandscape, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { TRIES, chars, evaluate, pickAnswer, type Mark } from './logic';
import { WordBoard, dictFor } from './board';
import { SECRET_THEME } from './theme';
import { SECRET_WORD_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#1d3a5c',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    const G = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'type', G + 'simple-bleeps/sfx-sounds-blip1');
    loadAudio(l, 'del', G + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'invalid', G + 'negative-sounds/sfx-sounds-error3');
    loadAudio(l, 'flip', G + 'simple-bleeps/sfx-sounds-blip8');
    loadAudio(l, 'solve', G + 'fanfares/sfx-sounds-fanfare3');
    loadAudio(l, 'coins', G + 'coins/sfx-coin-cluster3');
    loadAudio(l, 'miss', G + 'negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'life', G + 'simple-damage-sounds/sfx-damage-hit5');
    loadAudio(l, 'joker', G + 'positive-sounds/sfx-sounds-powerup7');
    loadAudio(l, 'earn', G + 'high-pitched-sounds/sfx-sounds-high3');
    loadAudio(l, 'deny', G + 'menu-sounds/sfx-menu-move4');
    loadAudio(l, 'tick', G + 'simple-bleeps/sfx-sounds-blip10');
    loadAudio(l, 'grow', G + 'positive-sounds/sfx-sounds-powerup10');
  },
  // the live backdrop: a real word being cracked in the menu's language, as a round looks in play
  // (the board and, in landscape, the keyboard where the Play scene puts them): a guess is typed
  // letter by letter, its tiles flip to their marks, the keys take the colours, and every next
  // guess fits all the marks so far until the row turns green; then the next word. It opens with
  // two guesses on the board and sits under the theme's vignette (depth -100). The portrait menu
  // leaves the keyboard out (it would sit behind the bottom row). The menu is rebuilt on a
  // language change, so the words follow it.
  menuDecor(scene) {
    const view = new WordBoard(scene, undefined, -100, isLandscape());
    const dict = dictFor(getLang());
    const used = new Set<string>();
    const lens = [5, 5, 4, 5, 6].map((n) => Math.min(n, dict.maxLen));
    let word = 0, ans: string[] = [], row = 0, typing: string[] | null = null, step = 0, wait = 0, busy = false;
    let past: Array<{ g: string[]; m: Mark[] }> = [];
    const keyState = new Map<string, Mark>();
    const learn = (g: string[], m: Mark[]): void => {
      past.push({ g, m });
      g.forEach((ch, i) => { const p = keyState.get(ch); if (p === undefined || m[i] > p) keyState.set(ch, m[i]); });
    };
    // a guess that fits every mark so far (the answer always does)
    const guess = (): string[] => {
      const fits = (dict.answers.get(ans.length) ?? []).map(chars).filter((w) => past.every(({ g, m }) => evaluate(g, w).every((x, i) => x === m[i])));
      const pool = row < 2 ? fits.filter((w) => w.join('') !== ans.join('')) : fits;
      return (pool.length ? pool : [ans])[Math.floor(Math.random() * (pool.length || 1))];
    };
    const next = (pop: boolean): void => {
      ans = chars(pickAnswer(dict, lens[word++ % lens.length], used));
      view.build(ans.length, pop);
      row = 0; past = []; keyState.clear(); typing = null;
      view.refreshKeys(keyState);
    };
    next(false);
    // open mid-word: two guesses already marked
    for (let k = 0; k < 2; k++) {
      const g = guess(), m = evaluate(g, ans);
      g.forEach((ch, i) => view.paintTile(row, i, ch, m[i]));
      learn(g, m);
      row++;
    }
    view.refreshKeys(keyState);
    wait = 4;
    scene.time.addEvent({
      delay: 170, loop: true, callback: () => {
        if (busy) return;
        if (wait > 0) { wait--; return; }
        if (!typing) { typing = guess(); step = 0; }
        if (step < typing.length) { view.typed(row, step, typing[step]); step++; return; }
        const g = typing, m = evaluate(g, ans);
        busy = true;
        typing = null;
        view.flip(row, g, m, () => {}, () => {
          learn(g, m);
          view.refreshKeys(keyState, true);
          const solved = m.every((x) => x === 2);
          if (solved) view.bounce(row);
          row++;
          if (solved || row >= TRIES) {
            scene.time.delayedCall(1800, () => view.leave(() => { next(true); wait = 4; busy = false; }));
            return;
          }
          wait = 5;
          busy = false;
        });
      },
    });
  },
  menuTheme: SECRET_THEME,
  // its own boot intro (intro.ts): guess rows flipping to all green and the padlock opening, then the logo
  intro: SECRET_WORD_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['A–Z'], label: 'kh_type' },
    { keys: ['Enter'], label: 'kh_send' },
    { keys: ['Backspace'], label: 'kh_erase' },
    { keys: ['1'], label: 'kh_reveal' },
    { keys: ['2'], label: 'kh_drop' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      notInList: 'Listede yok', tooShort: 'Harf eksik',
      noJoker: 'Joker yok', nothingLeft: 'Açılacak harf kalmadı', newJoker: '+1 JOKER',
      wordWas: 'Gizli kelime:', timeUp: 'SÜRE DOLDU!', outOfTries: 'HAKLAR BİTTİ!',
      letters: '{n} HARFLİ KELİMELER!', solved1: 'Harika!', solved2: 'Süper!', solved3: 'Muhteşem!',
      lastLife: 'SON CAN!',
      kh_type: 'Harfleri yaz', kh_send: 'Tahmin et', kh_erase: 'Harf sil', kh_reveal: 'Harf aç', kh_drop: '5 harf at',
    },
    en: {
      notInList: 'Not in the list', tooShort: 'Not enough letters',
      noJoker: 'No jokers', nothingLeft: 'Nothing left to reveal', newJoker: '+1 JOKER',
      wordWas: 'The secret word:', timeUp: "TIME'S UP!", outOfTries: 'OUT OF TRIES!',
      letters: '{n}-LETTER WORDS!', solved1: 'Great!', solved2: 'Superb!', solved3: 'Amazing!',
      lastLife: 'LAST LIFE!',
      kh_type: 'Type the letters', kh_send: 'Guess', kh_erase: 'Delete a letter', kh_reveal: 'Reveal a letter', kh_drop: 'Drop 5 letters',
    },
  },
});
