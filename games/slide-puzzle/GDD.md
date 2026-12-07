---
slug: slide-puzzle
title: { en: Slide Puzzle, tr: Kaydırmalı Bulmaca }
engine: phaser
orientation: adaptive
structure: puzzle-set
modes: [solo]
win: Solve the 5x5 board at the end of a run that started at 3x3, 4x4 or 5x5.
ends_when: The 5x5 puzzle is solved (win), or the player banks the run with END RUN after at least one solve (no loss).
won_flag: sometimes
levels: 3 sizes (3x3, 4x4, 5x5), each puzzle generated
session: 10–30 min from 3x3 (about 1–2, 4–8 and 8–20 min per size); 8–20 min from 5x5 alone
score: Per solve, base 500/1500/3000 x move efficiency (0.3–1.5) plus a per-second bonus under par time; summed over the run.
issues: 0
---

# Slide Puzzle — game design document

## Pitch

The classic sliding-number puzzle in three sizes. Slide scrambled tiles through a single gap until
they read 1, 2, 3 ... row by row; rainbow row colours and glowing correct tiles show progress.

## Goal

Finish a run: solve every board from the chosen starting size up to 5x5, in as few moves and as
little time as possible. Over many rounds: a higher best score, and the fewest moves and best time per
size, kept on the size screen.

## Core loop

1. Pick a starting size on CHOOSE SIZE (shown inside the Play scene after PLAY).
2. Slide tiles until the board is in order; the last number drops into the corner.
3. SOLVED! shows moves, time and a NEW RECORD! when a per-size record falls; points are added.
4. The next bigger size follows after 2.8 s, until 5x5 is solved.

## Controls

- **Touch / mouse:** tap a tile in the same row or column as the gap to slide it and every tile
  between it and the gap; or swipe on the board to push the tile next to the gap in that direction
  (`PlayScene.ts:197-202`).
- **Keyboard:** arrows or WASD push the tile next to the gap; on the size screen 1, 2 or 3 pick a
  size, the arrows move the focus and Space or Enter confirms (`PlayScene.ts:204-215`). Esc or P
  pauses. The keys are listed in `keyHelp` (`main.ts:89`): the menu's HOW TO PLAY box, the pause
  strip, and once per browser when the first puzzle starts (`showKeyHelp`, `PlayScene.ts:101`).
- **END RUN** (from the second puzzle of a run on): a slate tile button under the board (portrait)
  or at the foot of the side column (landscape), or E / Enter / Space on the keyboard (gamepad A).
  It must be pressed twice within 2.5 s (the first press turns it into AGAIN TO CONFIRM / ONAY İÇİN
  TEKRAR and lights its gold ring) (`PlayScene.ts:126-160`, `PlayScene.ts:217`).
- **Gamepad:** the house mapping (d-pad as arrows, A as Space).

## Rules and mechanics

- **Boards:** 3x3 (tiles 1–8), 4x4 (1–15), 5x5 (1–24) on a 640 px board (560 px in landscape); the gap starts anywhere and
  must end bottom-right.
- **Scramble** (`PlayScene.ts:107-118`): a random walk of the gap from the solved board, never
  undoing the previous step, 90 / 260 / 520 steps, repeated while the result is still solved. Every
  deal is therefore solvable.
- **Feedback:** tiles are tinted by the row they belong to; tiles in their home cell are fully opaque,
  others at 72%, with a blip when a tile becomes correct.
- **Moves and time:** every slid tile counts as a move; the timer runs while a puzzle is in play.
  The HUD shows MOVES in the centre chip and TIME on the right.
- **Run:** a run starts at the picked size and steps up one size after each solve; from 3x3 it is
  three puzzles, from 4x4 two, from 5x5 one.
- **Per-size records** (`PlayScene.ts:281-285`): fewest moves (`sp-moves-n`) and best time
  (`sp-time-n`) are stored locally and shown under each size button.

## How a round ends

- **Win (the only end):** solving the 5x5 puzzle shows ALL SOLVED! and calls
  `endGame({ win: true, delay: 2600, title: t('allSolved') })` at `PlayScene.ts:301`. The result
  screen title is ALL SOLVED! (HEPSİ ÇÖZÜLDÜ!).
- **Banked run:** once a puzzle of the run is solved, the next puzzle shows END RUN; confirming it
  calls `endGame({ banked: true, title: t('runEnded'), delay: 300 })` at `PlayScene.ts:152`: not a
  win (GHA_END `won: false`) but the points of the solved puzzles are kept and reported; the result
  title is RUN BANKED (PUANLAR KAYDEDİLDİ). Not offered on the first puzzle of a run (nothing to bank).
- **Loss:** none. There is no timer limit and no move limit.
- **Other:** the pause menu's retry or menu buttons leave the run without a result screen and without
  GHA_END, so no score is reported.

Every completed run is a win. It is always reachable, since every scramble is solvable; how long it
takes depends only on the player. No rewarded ads: the definition (`main.ts:69`) has no `ads`.

## Progression and difficulty

Difficulty is the board size, chosen on the size screen: 3x3 is a warm-up, 5x5 needs a few hundred
moves. Within a run the boards get bigger. Nothing unlocks; only the per-size records and the best
score are saved. No Easy/Normal option.

## Scoring and records

Per solve (`PlayScene.ts:286-287`):

- Efficiency `eff = clamp(2 x par / (moves + par), 0.3, 1.5)`, with par moves 40 / 120 / 260.
- Points `= base x eff + max(0, par time − seconds) x 5 x (n − 2)`, base 500 / 1500 / 3000, par time
  60 / 180 / 420 s, so 5, 10 or 15 points per second under par.

The run score is the sum over the run's solved puzzles (higher is better), reported in GHA_END and
kept as the best, whether the run is finished or banked with END RUN. A run from 3x3 earns three solves, so it scores more than a run that starts at 5x5.

## Modes

Solo only.

## Content

Three board sizes; every puzzle is generated by the scramble. Tiles are drawn in code, numbers in
Press Start 2P.

## Session length

From 3x3 a run takes roughly 10–30 minutes: about 1–2 minutes for 3x3, 4–8 for 4x4 and 8–20 for 5x5
for an average player (par times are 1, 3 and 7 minutes). A 5x5-only run is one long puzzle.

## Presentation

2D retro look (genre `retro`: Press Start 2P and Pixelify Sans). The tray is drawn by `SlideView`
(`board.ts:67`), shared by the Play scene and the menu: a night-navy room, the tray with its cyan neon
rim and faint slots, rainbow tiles (tinted by the row they belong to) with their numbers in Press
Start 2P. Juice: tiles pop in on a deal, glide on a slide, spark when they reach home, the last tile
bounces into the corner, every tile pulses with sparks, a green flash and a fanfare on each solve.
Sounds from Junkala's OGA effects. Does not use the platform character.

**Orientation:** adaptive (`layout()`, `board.ts:31`). Portrait 720 x 1280: the 640 px tray in the
middle, the puzzle chip (puzzle, size, fewest moves) and END RUN under it. Landscape 1280 x 720: a 560 px
tray on the left; the side column holds the puzzle chip, a GOAL card (the solved tray of the current
size in miniature) and END RUN. The size screen is a column of three tile buttons in portrait and a
row of three in landscape; each shows its tile count and the size's fewest moves and best time.

**Menu:** its own theme (`theme.ts`, `SLIDE_THEME`): "the arcade tile tray", rainbow tiles on night
navy with a cyan neon rim, chunky rounded tile buttons with a gloss strip and a little 2 x 2 tray (a
coral PLAY, blue for the rest) that sink when pressed, a Press Start 2P title over a 3 x 3 tray one
slide from solved, a border of rainbow tiles with gaps, the how-to and the pause and result cards in
an empty tray. The live backdrop (`slideDecor()`, `main.ts:14`) is a real 4 x 4 tray solving itself
where the Play scene draws it: it is shuffled by a random walk of the gap, as the game shuffles, and
the backdrop plays the walk back one slide at a time, opening part-way through; the last tile drops in
and a new shuffle follows. In landscape the GOAL card stands beside it.

## Open questions and issues

None found.
