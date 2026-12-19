---
slug: merge-2048
title: { en: Merge 2048, tr: "2048" }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: Build a 2048 tile; the run then counts as won whether the player finishes there or keeps going.
ends_when: The board is full and no slide can move or merge a tile, or the player picks FINISH on the 2048 screen.
won_flag: sometimes
levels: endless
session: 5–20 min (a 2048 tile needs roughly 900–1000 moves; most runs lock up at 256–1024)
score: The sum of every merged tile's new value (classic 2048 scoring), undone moves subtracted.
issues: 0
---

# Merge 2048 — game design document

## Pitch

The classic sliding-number puzzle on a 4×4 grid: slide all tiles one way, equal numbers merge into
their sum, and a new small tile drops in after every move. Plan the board so it never locks up.

## Goal

In one round: reach the 2048 tile (a win), then optionally keep going for a higher score. Over many
rounds: a higher best score.

## Core loop

1. Look at the board and pick a direction.
2. Slide: every tile moves as far as it can; equal tiles that meet merge once.
3. Score the merges; a new 2 (90%) or 4 (10%) appears on a random empty cell.
4. Repeat until 2048 or until no move is left (an undo can rescue a locked board).

## Controls

- **Touch:** swipe anywhere at least 50 px; the longer axis decides the direction
  (`PlayScene.ts:94`). The undo button (a round touch face with the game's own arrow, the undos
  left in a chip beside it; above the board in portrait, in the side panel in landscape) takes back
  a move.
- **Keyboard:** arrow keys or WASD slide; Z, U or Backspace undo (`PlayScene.ts:71`). On the 2048
  screen, Enter continues. Esc / P pause (core). The keys are listed as key caps (`keyHelp` in
  `main.ts`) in the menu's HOW TO PLAY, on the pause screen and once at the first round on desktop
  (`showKeyHelp`).
- A swipe or key pressed while tiles are still animating (110 ms) is queued and played next.

## Rules and mechanics

- Grid 4×4, cells 150 px in portrait and 128 px in landscape. Two tiles at the start (`PlayScene.ts:77`).
- The slide rule lives in `logic.ts` (`slide`, `logic.ts:43`), shared with the menu's backdrop.
- A move that changes nothing is ignored with a bump sound and spawns no tile (`PlayScene.ts:113`).
- A tile merges at most once per move (a row of four 2s becomes two 4s).
- After each real move one tile spawns: 2 with 90% chance, 4 with 10% (`PlayScene.ts:89`).
- **Undo:** 3 per round (`UNDOS`, `PlayScene.ts:10`). Only the last move can be undone; after an
  undo the next undo needs a new move first (`PlayScene.ts:179`). The undo restores the board and the
  score as they were before the move.
- **Locked board** (`PlayScene.ts:157`): when no cell is empty and no neighbours are equal, and an
  undo is left, the game shows "No moves left! Undo?", pulses the UNDO button and waits 2.6 s; if the
  board is still locked it ends. Without an undo it ends at once.
- **2048 reached** (`PlayScene.ts:149`): the first time a 2048 tile appears, an overlay on the
  theme's card ("YOU MADE 2048!") offers CONTINUE or FINISH. The tile colours run out at 2048; bigger tiles are pale grey
  with dark text.

## How a round ends

- **Win, FINISH on the 2048 screen:** `games/merge-2048/PlayScene.ts:236`,
  `endGame({ win: true, delay: 200 })`. No title, so the result screen shows the core's
  "YOU WIN!" / "KAZANDIN!".
- **No moves left:** `games/merge-2048/PlayScene.ts:176`, `endGame({ win: this.reached, delay: 1300 })`.
  - Before 2048 was reached: `win: false`, title "GAME OVER" / "OYUN BİTTİ" (core default), after
    a red "NO MOVES!" on the board.
  - After CONTINUE on the 2048 screen: `win: true`, title "YOU WIN!".
- **Other:** quitting from the pause menu. There is no timer.
- A win is reachable but long: it takes a 2048 tile, about a thousand moves of careful play.
- **Ads:** no `ads` entry in `main.ts`; no continue and no doubled reward.

## Progression and difficulty

No levels and no difficulty option. The challenge grows by itself as the board fills with large
tiles. Nothing but the best score is kept between rounds.

## Scoring and records

- Each merge adds the new tile's value (two 8s merging score 16) (`logic.ts:56`, `PlayScene.ts:135`).
- An undo resets the score to its value before the undone move.
- The final score (higher is better) is sent in GHA_END and kept as the best. The MAX TILE chip (top
  of the screen in portrait, the side panel in landscape) shows the biggest tile so far; it is not part of the score.

## Modes

Solo only.

## Content

One 4×4 board; random spawns from the core `rng`. No hand-made content.

## Session length

Each move is about a second of thought plus 110 ms of animation. A typical run that locks at
512–1024 is 400–800 moves, about 5–15 minutes; a 2048 run is around 15–25 minutes.

## Presentation

2D, adaptive (`game.json` `"orientation": "adaptive"`, layouts in `board.ts` `layout()`):
- **Portrait 720×1280 (phones):** score and MAX TILE on the HUD's top row, the undo button and its
  chip above the board, the board in the middle, the GOAL chip and the how-to line under it.
- **Landscape 1280×720 (desktops, tablets):** the board on the left; a side panel on the right with
  MAX TILE, GOAL, the undo button and its chip, a ladder of the values 2 to 2048 as small tiles
  (lit up to the biggest tile so far), and the how-to line on touch screens (desktops get the key
  caps there at the first round).

The board (`board.ts`, `MergeView`) is painted once per orientation: a plum room with soft blooms
in the tile colours and a faint grid, the plum board with a violet rim and its empty cells. Tiles
are a generated rounded texture tinted per value (blue to violet up to 2048), title-font numbers.
A merge pops the tile with a particle burst; the merge sound rises in pitch with the biggest tile;
three merges in one move add a coin sound; 256 and up shake the screen, a new biggest tile from
128 flashes the screen. Fanfare and confetti at 2048. Sounds from `oga/junkala-sfx`. No platform
character.

**Menu** (`theme.ts`, `MERGE_THEME`): Baloo 2, buttons drawn as the game's tiles (a coloured face
on a darker lip with a gloss band; PLAY in the 2048 violet), a border of little tiles in the run of
values with a sparkling 2048 tile in each corner, the how-to on a plum board card with the tile
colours along its top, and a 2 × 2 cluster of tiles (2, 16, 128, 2048) behind the logo. The pause
and result screens and the 2048 screen wear it too. Behind the menu the real board plays itself
(`main.ts` `menuDecor`): a greedy corner bot (`logic.ts` `botMove`) slides every 0.6 s on the
Play scene's board, opening mid-game and starting a new board when it locks. The backdrop shows the
board only (`MergeView` with `panel` off): no side panel, chips or ladder, so nothing beside the
logo and PLAY reads as menu content.

Since 1.1.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/merge-2048/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
