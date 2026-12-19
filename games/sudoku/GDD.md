---
slug: sudoku
title: { en: Sudoku, tr: Sudoku }
engine: phaser
orientation: adaptive
structure: puzzle-set
modes: [solo]
win: Solve the EXPERT puzzle at the top of the climb (1 to 4 generated puzzles, depending on the starting difficulty).
ends_when: The EXPERT puzzle is solved (win) or a puzzle gets its third mistake (loss).
won_flag: sometimes
levels: generated (4 difficulties; a run climbs from the chosen one to EXPERT)
session: 10–20 min per puzzle; a full climb from EASY about 40–60 min
score: 5 × mult per correct digit, 25 × mult per completed unit, plus a per-puzzle base and par-time bonus minus hint and mistake cuts.
issues: 0
---

# Sudoku — game design document

## Pitch

Classic 9×9 Sudoku with freshly generated, single-solution grids. Pick a starting difficulty and
climb: every solve moves you up one level until EXPERT, with notes, three hints and a clock.

## Goal

Within one run, solve each puzzle from the chosen difficulty up to and including EXPERT without
making three mistakes in any one of them, fast and without hints for a higher score. Across runs,
beat the best score and the best time per difficulty.

## Core loop

Select a cell → enter a digit (checked at once) or pencil a note → completed rows, columns and
boxes flash → the grid is full: SOLVED!, score bonus → the next difficulty is generated.

## Controls

- **Touch / mouse:** tap a cell, then a digit key (`PlayScene.ts:173-187`): portrait has the 5 + 4
  keys under the grid, landscape a 3 × 3 keypad in the side column. The tools row above the keys is
  three round house touch faces (`TouchFace`) with the game's own art (`board.ts`, `SudokuPad`): a
  pencil toggles notes (violet with a gold ring while on), an eraser clears a cell's notes, a bulb
  takes a hint (a gold badge shows the hints left; dimmed at 0).
- **Keyboard:** arrows / WASD move the selection (wrapping around), 1–9 (or numpad) enter a digit,
  N or Space toggles notes, H takes a hint, Backspace / Delete / 0 / X erases notes
  (`PlayScene.ts:189-216`). On the difficulty screen the arrows move the focus and Enter / Space
  picks, or 1–4 to pick directly. Esc or P pauses. The keys are listed in `keyHelp` (`main.ts:103-110`:
  the menu's HOW TO PLAY box and the pause strip) and shown once on desktop when the first puzzle
  starts (`showKeyHelp`, `PlayScene.ts:115`).
- **Gamepad:** house mapping (D-pad moves, A = Enter on the difficulty screen, Start pauses).

## Rules and mechanics

- **Difficulty screen** (inside the Play scene, `PlayScene.ts:80-117`): EASY 38 givens, MEDIUM 32,
  HARD 27, EXPERT 24 as four themed buttons (a column in portrait, 2 × 2 in landscape), each showing
  its clue count and best time (stored locally under `sudoku-time-<i>`).
- **Generation** (`generator.ts`): a random full grid by depth-first search, then cells removed in
  symmetric pairs and then singly while the puzzle keeps exactly one solution; up to 13 tries keep
  the sparsest. The result has at least the target number of givens, sometimes more.
- **Entering digits:** every digit is checked against the solution. A correct digit is placed
  (cyan) and removes that digit from the notes in its row, column and box. A wrong digit is not
  placed: it flashes red and counts as a mistake (`PlayScene.ts:232-248`, `:276-302`). Given and
  placed cells cannot be changed.
- **Notes:** with NOTES on, digits toggle pencil marks in a 3×3 layout.
- **Hints:** 3 per puzzle. A hint fills the selected empty cell, or, if a filled cell is selected,
  the empty cell with the fewest candidates. Hinted digits are gold and score nothing
  (`PlayScene.ts:304-323`).
- **Highlights:** the selected cell's row, column and box are shaded, and every copy of its digit
  lights up; each pad key shows how many of its digit are still missing and dims at 0.
- **Clock:** per puzzle, shown with "Puzzle n" and "MISTAKES m/3" (portrait: the second HUD row;
  landscape: atop the side column, `placeChips`, `PlayScene.ts:159-171`); it stops
  while paused and between puzzles.
- **Climb:** after a solve, 2.4 s of celebration, then the next difficulty (`PlayScene.ts:353-364`).
  Mistakes and hints reset per puzzle.

## How a round ends

- **Win:** solving the EXPERT puzzle calls `this.endGame({ win: true, title: t('allSolved') })` —
  `games/sudoku/PlayScene.ts:356`. The result screen shows "ALL SOLVED!" / "HEPSİ ÇÖZÜLDÜ!". It is
  reachable: every grid has a unique solution, and a player starting on EXPERT needs only one solve
  (one starting on EASY needs four).
- **Loss:** the third mistake in a puzzle reveals the missing digits in red and calls
  `this.endGame({ title: t('tooMany'), delay: 1600 })` — `games/sudoku/PlayScene.ts:300`
  ("3 MISTAKES!" / "3 HATA!", no win).
- **Other:** RETRY or MENU from the pause overlay. There is no time limit.
- **Ads:** no `ads` field in `main.ts`: no rewarded continue and no double-score offer.

## Progression and difficulty

The run climbs one difficulty per solve, from the starting choice to EXPERT (`DIFFS`,
`PlayScene.ts:11-16`):

| | Givens | Base | Par | Multiplier |
|---|---|---|---|---|
| EASY | 38 | 300 | 6:00 | ×1 |
| MEDIUM | 32 | 600 | 9:00 | ×2 |
| HARD | 27 | 1,000 | 13:00 | ×3 |
| EXPERT | 24 | 1,600 | 17:00 | ×4 |

There is no core Easy/Normal switch; the difficulty choice is made in the Play scene. Best times
per difficulty are kept in local storage.

## Scoring and records

- Correct digit: 5 × multiplier; each row, column or box it completes: 25 × multiplier
  (`PlayScene.ts:260`, `:266`). Hints score nothing.
- Solved puzzle: `max(50, base + (par − seconds) × multiplier − 15% of base per hint − 10% of base
  per mistake)` (`PlayScene.ts:325-332`).

Starting lower gives more puzzles and therefore more points. The running total is the score sent
to GHA_END and kept as best, also on a loss. Higher is better.

## Modes

Solo only.

## Content

Endless generated puzzles (`generator.ts`) at four target clue counts. No handcrafted content.

## Session length

One puzzle takes an average player roughly 5–10 min on EASY up to 15–25 min on EXPERT (par times
6–17 min); a full climb from EASY about 40–60 min, a straight EXPERT run 15–25 min.

## Presentation

Since 1.1.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/sudoku/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

2D, modern style (genres `puzzle`, `casual`): Fredoka digits (the grid names Press Start 2P, which
the modern style maps to Fredoka) on navy cells with lavender box lines, a violet selected cell in a
gold ring, cyan placed digits and gold hinted ones, in a dark slab with a violet glow over a room
ruled like grid paper. The grid and the pad are drawn by `board.ts` (`SudokuView`, `SudokuPad`),
shared by the Play scene and the menu's backdrop.

- **Adaptive** (`game.json`): portrait 720×1280 on phones (the grid under the HUD, the clock, puzzle
  and mistake chips on the HUD's second row, the tools row and the 5 + 4 keys under the grid) and
  landscape 1280×720 on desktops and tablets (the grid on the left, a side column with the chips,
  the tools row and a 3 × 3 keypad); `layout()` in `board.ts:39-52` holds both.
- **Menu theme** (`theme.ts`, `menuTheme` at `main.ts:101`): "a puzzle book at midnight": Fredoka
  title in white and lavender with a gold rim over a 3 × 3 box being solved (the emblem), buttons as
  grid tiles (a lavender box line, a faint cell line, pencil notes in a corner; PLAY violet, the
  rest indigo; hover and focus wear the gold selection ring), a strip of cells with shaded cells
  round the screen and a 3 × 3 box in each corner, the how-to on a sheet of grid paper with gold
  selection corners. The pause and result screens wear it, and the difficulty buttons use the same
  tiles in their own colours (`pieces`).
- **Live backdrop** (`menuDecor`, `main.ts:36-100`): a generated puzzle solving itself on the real
  grid: the selection jumps to a cell with the fewest candidates, sometimes pencils its candidates
  first, the digit lands with a burst and finished units flash; a solved grid bounces and a new one
  pops in. It opens half solved with a few pencil marks. The grid only, in both orientations: the pad
  and its buttons beside PLAY would read as menu buttons (portrait: behind the menu's bottom row).
- **Juice:** pop-in tweens, row/column/box flash waves, a red ghost digit and screen flash on
  mistakes, a burst on SOLVED!. Sounds from `oga/junkala-sfx` (menu moves, blips, errors, coins for
  completed units, a power-up for hints, a fanfare per solve). Core music. No platform character.

## Open questions and issues

None found.
