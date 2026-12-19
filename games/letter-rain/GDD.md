---
slug: letter-rain
title: { en: Letter Rain, tr: Harf Yağmuru }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: A falling letter lands on a column that is already full (BOARD FULL!).
won_flag: never
levels: endless
session: 5–10 min (level n needs 4 + n words; the rain reaches its top speed at level 11)
score: Word points (letter values × length bonus × 2 per gold × 10), combo bonus, and tiles cleared by bombs and stones.
issues: 0
---

# Letter Rain — game design document

## Pitch

Letters rain onto a 7 × 9 board; link neighbouring letters into words to pop them before a column
overflows. Gold letters double a word, bombs clear their neighbours, and cracked letters turn to
stone if you wait too long. Plays in Turkish or English.

## Goal

Keep the board from filling for as long as possible while scoring big words and combos; every level
speeds up the rain. Over many rounds: beat the best score.

## Core loop

1. Watch the next letter waiting above its column with a filling ring.
2. Trace a 3–8 letter word through neighbouring tiles (8 directions, each tile once).
3. Send it: the tiles pop, stones beside it crumble, bombs in it blow up, tiles above fall.
4. Fill the level bar (4 + level words), the rain speeds up, repeat.

## Controls

- **Touch / mouse:** drag across tiles and lift to send, or tap tiles in order and press SEND (or tap the
  word bubble). Tapping the last tile again takes it back; tapping beside the tiles clears the word.
  Round buttons: shuffle and hint, each with a count badge, beside SEND under the board in portrait
  and in the right-hand space in landscape (`PlayScene.ts:227-233`, `board.ts:43-63`).
- **Keyboard:** type letters (the game finds a matching path; in Turkish C G I O S U also match
  Ç Ğ İ Ö Ş Ü), Enter sends, Backspace deletes, Space shuffles, 1 or ? gives a hint
  (`PlayScene.ts:546-602`). Esc pauses; P does not (`pauseOnP = false`, `PlayScene.ts:85`) because it
  is a letter. The keys are listed in `keyHelp` (`main.ts`): the menu's HOW TO PLAY card and the
  pause strip show them as key caps on desktop, and `showKeyHelp` shows them along the bottom when the
  first round starts (`PlayScene.ts:179`).
- **Gamepad:** house mapping only (no letter entry).

## Rules and mechanics

- **Board:** 7 columns × 9 rows (`board.ts:11-12`). The start board has 3–4 letters per column,
  the best of up to 24 random fills by number of spellable words, with one gold tile
  (`PlayScene.ts:301-334`).
- **Rain:** one letter every `max(0.75, 2.8 × 0.87^(level-1))` s, 0.45× that while fewer than 16 tiles
  are on the board (`PlayScene.ts:38`, `1042-1043`). The target column is weighted towards emptier
  columns; a full target column shows LOOK OUT! with an alarm (`PlayScene.ts:374-420`).
- **Letter bag:** frequency-weighted letters steered to a 40% (TR) / 38% (EN) vowel share; rare letters
  (value 5+) never twice on the board, at most 7 of one vowel or 4 of one consonant (`letters.ts:63-94`).
- **Words:** 3–8 letters from the shared word lists `src/words/tr.ts` and `src/words/en.ts`
  (COMMON + EXTRA: about 5,400 Turkish and 10,400 English words). Shorter or unknown words are rejected
  ("At least 3 letters", "Not a word") and break the combo (`PlayScene.ts:680-705`).
- **Special tiles** (`PlayScene.ts:44-50`):
  - Gold: chance `min(9%, 3% + 0.6% per level)`; doubles the word per gold tile.
  - Bomb: 1.2% at level 1, then `min(7%, 2% + 0.7% per level above 2)`, at most two on the board; a
    word through it clears all 8 neighbours, chaining into other bombs. The first bomb is forced at
    level 2.
  - Cracked: from level 3, `min(12%, 3.5% + 1.2% per level above 3)`, at most three; a timer of
    `max(10, 21 - level)` s, then it hardens into stone (`PlayScene.ts:42`, `973-984`). The first
    one is forced at level 3.
  - Stone: no letter; breaks when a word passes next to it.
  - Each special is introduced once with a caption.
- **Helpers:** 2 shuffles and 2 hints at the start, at most 5 of each. A level up gives +1 shuffle; a
  word of 5+ letters gives +1 hint (`PlayScene.ts:28-30`, `778-786`, `870-877`). A shuffle rearranges
  the letters (stones stay), choosing the arrangement with the most words out of 10 tries; a hint
  highlights one of the three best words for 10 s.

## How a round ends

- **Loss:** the next letter drops onto a column that is already full: the tile smashes on top, the
  board greys out and the round ends with the title "BOARD FULL!" / "TAHTA DOLDU!", no `win` flag
  (`games/letter-rain/PlayScene.ts:473`, called from `drop()` at `PlayScene.ts:422-426`).
- **Win:** none. This is the only `endGame` call; levels are endless.
- **Other:** quitting from the pause menu.
- **Ads:** no `ads` block in `main.ts`; no continue, no score doubling.

## Progression and difficulty

Level n needs `4 + n` words (5, 6, 7 …, `PlayScene.ts:40`). Each level shortens the drop interval by
13% (2.8 s at level 1, 1.4 s at level 6, 0.75 s from level 11), raises the special-tile odds and
shortens the cracked timer (20 s → 10 s at level 11). No Easy / Normal option; nothing carries over
between runs. The word list follows the game language at the start of the round.

## Scoring and records

- A word: `round(Σ letter values × length multiplier × 2^golds × 10)`; length ×1 / 1.5 / 2 / 3 / 4 for
  3 / 4 / 5 / 6 / 7–8 letters (`PlayScene.ts:635-639`, `letters.ts:167-169`). Letter values run 1–8.
- Combo: a word within 6 s of the previous one adds `min(100%, 25% × (combo - 1))` of its points
  (`PlayScene.ts:714-716`).
- Extras: 30 per stone broken, and each tile a bomb clears adds its letter value × 10 (stones 30)
  (`PlayScene.ts:735-736`).
- The total is sent in GHA_END and kept as the best; higher is better.

## Modes

Solo only, in Turkish or English (the platform / menu language).

## Content

Two letter tables with values (`letters.ts:17-24`) and the shared TR / EN word lists (3–8 letters).
Boards are generated; no handcrafted puzzles.

## Session length

Levels 1–4 need 5–8 words each with a letter every 2.8–1.8 s; most players overflow somewhere around
levels 5–8, when letters fall every 1.6–1.2 s and cracked tiles pile up: about 5–10 minutes. Strong
players with long words and bombs can go much longer.

## Presentation

Since 1.1.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/letter-rain/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

2D, modern style (genres word / puzzle / arcade). **Adaptive** (`game.json` `"orientation":
"adaptive"`): portrait 720×1280 on phones, landscape 1280×720 on desktops and tablets
(`?orient=portrait|landscape` forces one). The 7 × 9 board, the rain's timing and every rule are the
same in both; only the layout changes (`geo()`, `board.ts:43-63`):

- **Portrait:** the board (92 px cells) under the HUD, the word bubble below it, then shuffle, SEND and
  hint along the bottom.
- **Landscape:** the board in the middle at two thirds the size (62 px cells), the word bubble and
  the first-round key caps in the left-hand space, SEND with shuffle and hint below it in the
  right-hand space.

All art is generated in code (`art.ts`: tiles per kind, column glows, buttons, chevron). The board
view (`board.ts`: the night sky with floating lights and faint drifting letters, the glass board with
its slots, the column glows, the tiles and the next tile above its column) is shared by the Play
scene and the menu. Squash-on-landing tiles, bursts, bomb shockwaves, shake, banners for combos,
praise and level ups. Junkala SFX. Core music. No platform character.

**Menu.** A themed menu (`theme.ts`, `menuTheme` in `main.ts`): letter tiles in a rainy night. Baloo 2
for the title, drawn like the cream tiles, with an emblem of a rain cloud raining letter tiles; every
button is a letter tile (a lip under the face, raindrops beaded on it, a value in its corner), PLAY
the gold tile with its star, the rest the shuffle blue; the switches sit in a strip of empty board
slots; a string of raindrops and little blank tiles frames the screen with a rain cloud in each
corner; the how-to is written on the board's night glass with drops running down it. The pause and
result screens wear the same card and border.

**Live backdrop** (`demo.ts`, `menuDecor`): an attract mode on the real board where the Play scene
puts it. The rain falls with the Play scene's timing, letter bag and special-tile odds; a bot finds
words with the game's own word finder in the current language's word list (`findWords`, `dictFor`),
spells one tile by tile, and the word pops, rises over the board and the tiles above fall. Bombs,
gold, cracked tiles and stones follow the game's rules; every few words the rain speeds up a level
(up to level 9), and when a column overflows the board greys out and a fresh one rains in. It opens
mid-round, plays no sound, never touches the score, the best or the platform, sits below the theme's
vignette and stops with the menu.

## Open questions and issues

None found.
