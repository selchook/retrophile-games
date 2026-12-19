import { launch, kenney, loadAudio, loadSfx, rng, type GameMeta } from '@core';
import meta from './game.json';
import { PlayScene } from './PlayScene';
import { ANIMALS, CardTable, gridFor, type Card } from './board';
import { MEMORY_THEME } from './theme';
import { MEMORY_INTRO } from './intro';

launch({
  meta: meta as GameMeta,
  background: '#14243a',
  physics: 'none',
  preload(scene) {
    const l = scene.load;
    for (const a of ANIMALS) l.image('an-' + a, kenney(`animals/png/round/${a}.png`));
    loadSfx(l, 'flip', 'sfx-casino/audio/cardplace1');
    loadSfx(l, 'flipback', 'sfx-casino/audio/cardslide2');
    loadSfx(l, 'deal', 'sfx-casino/audio/cardfan1');
    loadSfx(l, 'shuffle', 'sfx-casino/audio/cardshuffle');
    const J = 'oga/junkala-sfx/general-sounds/';
    loadAudio(l, 'match', J + 'coins/sfx-coin-double1');
    loadAudio(l, 'theirMatch', J + 'neutral-sounds/sfx-sound-neutral2');
    loadAudio(l, 'miss', J + 'negative-sounds/sfx-sounds-error5');
    loadAudio(l, 'clear', J + 'fanfares/sfx-sounds-fanfare1');
    loadAudio(l, 'lose', J + 'negative-sounds/sfx-sounds-negative1');
    loadAudio(l, 'draw', J + 'neutral-sounds/sfx-sound-neutral6');
    loadAudio(l, 'timeup', J + 'negative-sounds/sfx-sounds-negative2');
    loadAudio(l, 'star', J + 'coins/sfx-coin-single3');
    loadAudio(l, 'tick', J + 'simple-bleeps/sfx-sounds-blip10');
    loadAudio(l, 'move', J + 'menu-sounds/sfx-menu-move2');
    loadAudio(l, 'turn', J + 'simple-bleeps/sfx-sounds-blip7');
  },
  // the live backdrop: a player with a good but imperfect memory plays a real board on the real
  // table, as a round looks in play (board.ts, the Play scene's layout): it remembers the faces it
  // has seen, now and then forgets one, misses and finds pairs; a cleared board spins, the cards
  // fly back to the deck and the next, bigger board deals. It opens mid-board with a few pairs
  // already found and sits under the theme's vignette (depth -100); silent.
  menuDecor(scene) {
    const table = new CardTable(scene, -100);
    let level = 2;
    let busy = 0;              // ticks to wait (a miss showing, a board being swept and dealt)
    let first: Card | null = null;
    const seen = new Map<Card, string>();
    const live = (): Card[] => table.cards.filter((c) => !c.done);
    const deal = (open: boolean): void => {
      const [cols, rows] = gridFor(level, false);
      const pairs = (cols * rows) / 2;
      const animals = rng.shuffle([...ANIMALS]).slice(0, pairs);
      table.deal(rng.shuffle([...animals, ...animals]), cols, rows, !open);
      seen.clear(); first = null;
      if (!open) { busy = 3; return; }
      // open mid-board: some pairs already found, a couple of faces remembered
      const found = rng.shuffle([...animals]).slice(0, Math.floor(pairs * 0.4));
      for (const c of table.cards) {
        if (!(found as string[]).includes(c.animal)) continue;
        c.done = true; table.flip(c, true, true); c.face.setTint(0xc8ffd0);
      }
      for (const c of rng.shuffle(live()).slice(0, 3)) seen.set(c, c.animal);
    };
    /** The next card to turn: the twin of a remembered face if it knows one, else an unseen card. */
    const choose = (): Card | undefined => {
      const pool = live().filter((c) => !c.up);
      if (first) {
        const twin = pool.find((c) => c !== first && seen.get(c) === first!.animal);
        if (twin && Math.random() < 0.85) return twin;
        const fresh = pool.filter((c) => !seen.has(c));
        return rng.pick(fresh.length ? fresh : pool);
      }
      const known = pool.find((c) => pool.some((d) => d !== c && seen.get(d) === c.animal && seen.get(c) === c.animal));
      if (known && Math.random() < 0.8) return known;
      const fresh = pool.filter((c) => !seen.has(c));
      return rng.pick(fresh.length ? fresh : pool);
    };
    deal(true);
    scene.time.addEvent({
      delay: 520, loop: true, callback: () => {
        if (busy > 0) { busy--; return; }
        const card = choose();
        if (!card) return;
        table.flip(card, true);
        seen.set(card, card.animal);
        if (Math.random() < 0.08) seen.delete(rng.pick([...seen.keys()]));   // a face slips its mind
        if (!first) { first = card; return; }
        const a = first, b = card;
        first = null;
        if (a.animal === b.animal) {
          a.done = b.done = true;
          scene.time.delayedCall(220, () => table.pair(a, b, true));
          if (!live().length) {
            // board cleared: spin, sweep back to the deck, deal the next size up
            busy = 1000;
            scene.time.delayedCall(700, () => table.spin());
            scene.time.delayedCall(2000, () => table.sweep(() => {
              level = level >= 5 ? 1 : level + 1;
              deal(false);
            }));
          }
          return;
        }
        busy = 2;
        scene.time.delayedCall(220, () => table.miss(a, b));
        scene.time.delayedCall(950, () => {
          for (const c of [a, b]) { c.face.clearTint(); table.flip(c, false); }
        });
      },
    });
  },
  menuTheme: MEMORY_THEME,
  // its own boot intro (intro.ts): a panda pair and a chick pair matched
  intro: MEMORY_INTRO,
  // the keyboard controls (desktop): the menu's how-to, the pause strip and the first round's keys
  keyHelp: [
    { keys: ['Up Down Left Right', 'W A S D'], label: 'kh_move' },
    { keys: ['Space', 'Enter'], label: 'kh_flip' },
    { keys: ['Esc'], label: 'kh_pause' },
  ],
  scenes: [PlayScene],
  strings: {
    tr: {
      memorize: 'EZBERLE!', pairs: 'ÇİFT', timeUp: 'SÜRE BİTTİ!', great: 'HARİKA!', timeBonus: 'Süre bonusu',
      starBonus: 'Yıldız bonusu', nextLevel: 'Sıradaki bölüm geliyor…',
      kh_move: 'Kart seç', kh_flip: 'Kartı çevir',
    },
    en: {
      memorize: 'MEMORIZE!', pairs: 'PAIRS', timeUp: "TIME'S UP!", great: 'GREAT!', timeBonus: 'Time bonus',
      starBonus: 'Star bonus', nextLevel: 'Next level coming up…',
      kh_move: 'Pick a card', kh_flip: 'Flip the card',
    },
  },
});
