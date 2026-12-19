---
slug: lights-out
title: { en: Lights Out, tr: Işıkları Söndür }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The player runs out of moves on a board for the third time (three lives).
won_flag: never
levels: endless, generated (3×3 on levels 1–2, 4×4 on 3–4, 5×5 on 5–8, 6×6 from 9)
session: 5–15 min (a board takes 20–90 s; an average player reaches level 8–14)
score: Per solved board 100 × level + 20 per move left + 250 for solving in par or fewer; −25 per hint (what a score under 25 cannot pay comes off the next solved board).
issues: 0
---

# Lights Out — game design document

## Pitch

The classic switch puzzle: pressing a lamp flips it and its four neighbours. Switch the whole board
dark within the move limit; the boards grow and scramble more lamps every level.

## Goal

Clear as many boards as possible with three lives, ideally in par (the number of presses the board
was built with). Across rounds: beat the best score.

## Core loop

Read the lit pattern → press a lamp (it and its orthogonal neighbours flip) → watch the moves counter
→ board dark: points and the next, bigger board; out of moves: lose a life and get a fresh board of
the same level.

## Controls

- **Touch / mouse:** tap a lamp to press it (`games/lights-out/PlayScene.ts:53-59`); the round hint
  button (a house `TouchFace` with the game's own light-bulb art: under the board in portrait, in the
  side column in landscape) shows one solution lamp (`PlayScene.ts:43-48`).
- **Keyboard:** arrows or W A S D move a cursor that wraps around the edges; Space / Z / Enter press;
  X or H hint (`PlayScene.ts:67-83`). Esc or P pauses. The keys are listed in `keyHelp`
  (`main.ts:71-76`: the menu's HOW TO PLAY box and the pause strip) and shown once on desktop when play
  first starts (`showKeyHelp`, `PlayScene.ts:51`).
- **Gamepad:** house mapping (d-pad, A presses, B hints via X).

## Rules and mechanics

- **Board:** a square of n × n lamps (600 px in portrait, 552 px in landscape); n = 3 on levels 1–2,
  4 on 3–4, 5 on 5–8, 6 from level 9 (`sizeOf`, `games/lights-out/board.ts:238`).
- **Generation:** starting from a dark board, `k = min(n² − 2, 2 + ceil(0.9 × level))` distinct lamps are
  pressed at random; if the result is already dark one press is undone. The pressed set is stored as
  the solution (`need`), so every board is solvable (`scramble`, `board.ts:244-252`; called at
  `PlayScene.ts:94`).
- **Par and moves:** par = the size of that pressed set; the move limit is `2 × par + 2`
  (`PlayScene.ts:95-96`). The MOVES chip counts down and turns red at 2; a warning sounds with two
  or fewer left.
- **Press:** flips the lamp and its up / down / left / right neighbours and toggles the lamp in the
  solution set, so the hint always points at a lamp that still belongs to a valid solution
  (`PlayScene.ts:119-135`).
- **Hint:** rings the lamp under the cursor if it is in the solution, otherwise a random solution lamp;
  costs 25 points (`PlayScene.ts:137-151`).
- **Lives:** 3. Running out of moves with any lamp lit costs one and builds a new random board of the
  same level (`PlayScene.ts:184-197`).

## How a round ends

- **Loss:** the third time the move limit is reached with a lamp still lit →
  `this.endGame({ delay: 1200 })` (`games/lights-out/PlayScene.ts:192`). Default title "GAME OVER" /
  "OYUN BİTTİ" ("OUT OF MOVES!" shows above the board in portrait, in the side column in landscape), `win` false.
- **Other:** quitting from the pause menu.
- **Win:** none. Solving a board only advances to the next level; levels never run out.
- **Ads:** no `ads` block in `main.ts`: no rewarded continue, no 2× reward. No Easy / Normal toggle.

## Progression and difficulty

The board size steps up at levels 3, 5 and 9, and the scramble count grows by about 0.9 per level, so
6×6 boards get denser until `k` reaches 34 presses (level ~36). Nothing persists between runs except
the best score.

## Scoring and records

- Solved board: `100 × level + 20 × moves left + 250 if moves ≤ par` (`PlayScene.ts:162`). "PERFECT!"
  is shown (with a coin sound) only when par is met without a hint.
- Hint: −25 (`PlayScene.ts:148`). The core never lets the score go below 0
  (`src/core/ArcadeScene.ts:155`), so the part of a hint's 25 that the score cannot pay is kept as a
  debt (`hintDebt`) and taken off the next solved board's points (`PlayScene.ts:162-164`); every hint
  costs the full 25. A new run starts with no debt.
- The running score goes to GHA_END; higher is better.

## Modes

Solo only.

## Content

No handcrafted puzzles: every board is generated at random by the reverse-scramble above. Lamps and
glows are drawn in code (`makeLightTextures`, `board.ts:37-68`).

## Session length

Early 3×3 boards take 10–20 s; 5×5 and 6×6 boards with 8–15 scrambled lamps take a minute or more for
an average player, who usually loses three lives somewhere between levels 8 and 14: about 5–15
minutes.

## Presentation

Since 1.1.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/lights-out/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

2D, retro genre (Press Start 2P titles) with amber glowing lamps on dark glass tiles inside a cyan
chamfered panel over a dim pixel grid. **Adaptive** (`game.json`): portrait 720×1280 on phones (the
board centred, MOVES and PAR on the HUD's second row, the hint button under the board) and landscape
1280×720 on desktops and tablets (the board on the left, a console panel on the right with the MOVES
and PAR chips, the round's message and the hint button); `layout()` in `board.ts:31-34` holds both,
and the Play scene and the menu draw the board through the same `LightsView` (`board.ts`).
Juice: lamps pop and glow, sparks when a lamp goes dark, a click whose pitch rises as the board
darkens, a spinning celebration on solve, shake and red flash when out of moves. Sounds are all
`oga/junkala-sfx`. No platform character.

**Menu (1.1).** Its own theme (`theme.ts`, `LIGHTS_THEME`): an arcade switchboard at night in the game's
pixel font (with the house's full-height Turkish İ, Ö and Ü in front of it), chunky bevelled pixel keys
(PLAY a lit amber key), a marquee of little bulbs round the screen, the how-to on the board's dark
panel, and a 3×3 board with a lit cross as the logo's emblem. Behind it the real board solves itself
(`menuDecor`, `main.ts:26-69`): a cursor walks to a lamp the solution still needs and presses it, a
solved board spins and the next level comes up (levels 3 to 12, round again); it opens on a 5×5 board
part solved, under the theme's vignette.

## Open questions and issues

None found.
