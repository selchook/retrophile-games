---
slug: letter-loop
title: { en: Letter Loop, tr: Harf Çemberi }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The time bar of the current level runs out before every crossword word is found.
won_flag: never
levels: generated (one crossword per level, endless; wheel of 4 → 7 letters)
session: 5–12 min (levels of 50–100 s on the clock; most players clear 4–8 levels)
score: 10 per letter of a crossword word (x2 for the full base word) + streak bonus, 5 per letter for bonus and hint-completed words, a level-clear time bonus.
issues: 0
---

# Letter Loop — game design document

## Pitch

A word-wheel crossword against the clock: swipe across the letters on the wheel to spell words and
fill a small crossword before the time bar empties. Turkish players get Turkish puzzles, English
players English ones.

## Goal

Clear as many crosswords as possible in one run; each level gives a fresh clock that shrinks a little.
Over many rounds: a higher best score.

## Core loop

1. A crossword is generated from a base word; its letters sit shuffled on the wheel.
2. Swipe (or type) a word and release (or Enter).
3. A crossword word flies into its squares; any other real word is a bonus word (every 5th earns a
   hint); a wrong word breaks the streak.
4. All words found: LEVEL CLEAR!, time bonus, next level after about 2 s.
5. The clock runs out: the missing words turn red and the run ends.

## Controls

- **Touch / mouse:** press a letter, drag across the others, release to send; dragging back over the
  previous letter removes the last one. Round touch faces under the wheel: shuffle (left), hint (right,
  with a count badge); the bonus-word star between them shows progress toward the next hint.
- **Keyboard:** type the letters (in Turkish, C G I O S U also pick Ç Ğ İ Ö Ş Ü), Enter sends,
  Backspace removes a letter, Space shuffles, 1 or ? uses a hint. Esc pauses; P does not pause
  (`pauseOnP = false`) because it is a letter. The keys are shown as key caps (`keyHelp`, `main.ts`)
  in the menu's HOW TO PLAY card, on the pause strip and once over the first round on desktop
  (`showKeyHelp`).

## Rules and mechanics

- **Puzzle generation** (`makePuzzle()`, `logic.ts:173`): picks an unused base word of the level's
  length from the COMMON list (`src/words/en.ts`, `src/words/tr.ts`), needs at least `minWords`
  common sub-words of 3+ letters, and lays out up to `maxWords` greedily as a crossword (max 9 × 8
  cells, words must cross, no parallel touching). Every other accepted word (COMMON + EXTRA) that
  fits the letters becomes a bonus word.
- **Level shapes** (`shapeFor()`, `logic.ts:206`): level 1: 4 letters, 3–4 words; 2–3: 5 letters,
  4–5 words; 4–6: 6 letters, 5–7 words; 7–10: 6 letters, 6–8 words; 11+: 7 letters, 6–9 words. If no
  base fits, the shape shrinks; if the list runs out, used bases are allowed again.
- **Clock** (`PlayScene.ts:158`): `round((22 + 9 × words + 6 × (letters − 4)) × max(0.72, 1 −
  0.02 × (level − 1)))` s per level; it does not carry over. The last 10 s tick. The clock pauses
  during the level-clear sequence.
- **Words:** fewer than 3 letters → "At least 3 letters"; already found → "Already found" (no
  penalty); unknown → shake, streak reset. Wrong guesses cost no time.
- **Hints:** 3 at the start of a run, +1 for every 5 bonus words, carried across levels. A hint
  reveals the first hidden letter of the unfound word with the fewest hidden letters. A word whose
  every square is revealed (by hints or crossings) counts as found at half points (`autoComplete()`,
  `PlayScene.ts:292`).
- **Shuffle:** rearranges the wheel letters (free, unlimited).

## How a round ends

- **Loss, time up:** the time bar reaches zero → missing words are revealed in red and
  `endGame({ title: t('timeUp'), delay: 1400 })` at `games/letter-loop/PlayScene.ts:460`. No `win`;
  the result screen shows **TIME'S UP!** / **SÜRE BİTTİ!**.
- **Win:** none. A cleared level always leads to the next generated one (`PlayScene.ts:425`);
  `win: true` is never passed.
- **Other:** Retry / Menu from the pause overlay abandon the run without GHA_END.
- **Ads:** `main.ts` has no `ads` block: no continue, no 2× reward.

## Progression and difficulty

Within a run the wheel grows from 4 to 7 letters, crosswords grow from 3 to up to 9 words, and the
clock factor falls 2 % per level to 72 % at level 15. After level 15 the difficulty stays the same
(7-letter wheels, 6–9 words). Base words are not repeated within a run until the list is exhausted.
Nothing carries across runs except the best score; no Easy / Normal switch.

## Scoring and records

- Crossword word: `10 × length` (`× 2` when it uses every wheel letter, FULL WORD!) `+ 5 ×
  min(streak − 1, 5)` (`PlayScene.ts:267`).
- Bonus word: `5 × length`. Hint-completed word: `5 × length`.
- Level clear: `3 × seconds left + 20 × level` (`PlayScene.ts:405`).
- The total is the GHA_END score and the best; higher is better. English and Turkish runs share one
  leaderboard although their word lists differ.

## Modes

Solo only. The puzzle language follows the game language at the start of the run.

## Content

Two word lists written for the game: `src/words/en.ts` (COMMON answer words + EXTRA bonus-only words)
and `src/words/tr.ts`. Every crossword is generated at run time; there are no handcrafted levels.

## Session length

About 5–12 minutes: levels get 50–100 s on the clock (level 1 ≈ 58 s, a 6-letter level ≈ 90 s, a
7-letter level ≈ 95 s), and a typical player clears levels in 60–80 % of the time until the
6- and 7-letter wheels outpace them.

## Presentation

2D modern style (Fredoka / Nunito), adaptive (`game.json`): landscape 1280×720 on desktops and
tablets, portrait 720×1280 on phones (`?orient=portrait|landscape` forces one). The layouts are in
`layout()` (`board.ts:57`):

- **Portrait:** the HUD row (score, level, the clock with its time bar), the crossword on its glass
  panel, the word being spelled, the wheel, then the button row (shuffle, the bonus star with its
  count chip, the hint).
- **Landscape:** the HUD row across the top, the crossword on the left, and a column on the right
  with the word being spelled, the wheel and the button row under it; banners and popups sit in the
  wheel's empty middle.

The puzzle's drawing lives in `board.ts` (`LoopView`), shared by the Play scene and the menu's live
backdrop: a blue-violet gradient with floating lights, cream letter discs and rounded crossword
squares drawn at run time. Juice: letters fly from the preview into the squares, a line follows the
swipe, rising select blips, shake on wrong words, FULL WORD! and praise banners for streaks, a wave
and bursts across the grid on level clear. Sounds from `oga/junkala-sfx`. No platform character.

**Menu** (`theme.ts`, `LOOP_THEME`): the letter wheel at dusk. Shrikhand; a cream-to-peach logo
with an orange rim over an emblem of a five-letter wheel with a swipe line and a gold star; glossy
pill buttons (PLAY orange, the rest the shuffle button's blue) with a ring of tiny cream dots inside
the rim; a frosted violet groove for switches; a chain of cream discs linked by orange swipe strokes
round the screen with a little wheel in each corner; the how-to, pause and result screens on a
frosted dusk-glass card. Behind it a real level plays itself (`menuDecor`, `main.ts`) in the menu's
language: the swipe line links a word's letters one by one, the word flies into its cells, a filled
crossword waves and the next level comes up; it opens with two words in place and sits under the
theme's vignette. A language change rebuilds the menu, so the words follow it.

Since 1.1.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/letter-loop/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
