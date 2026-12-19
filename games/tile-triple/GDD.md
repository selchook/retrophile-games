---
slug: tile-triple
title: { en: Tile Triple, tr: Üçlü Taş }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The 7-slot tray fills with no triple in it (TRAY FULL!).
won_flag: never
levels: endless generated boards; the board rules stop growing at level 11
session: 5–15 min (a board takes 1–2 min; no clock, the run lasts until one bad pick too many)
score: 5 per pick, (30 + 10 × level) × combo (up to ×5) per triple, 200 × level per cleared board.
issues: 0
---

# Tile Triple — game design document

## Pitch

A layered match-three: animal tiles are stacked in a small pyramid, only uncovered tiles can be picked,
each pick goes to a seven-slot tray, and three of a kind vanish. Clear the board before the tray fills.

## Goal

Empty every board, level after level, without ever filling the tray; the run is endless and the aim is a
high score.

## Core loop

1. Look at the free tiles (covered tiles are drawn darker).
2. Pick one; it slides into the tray next to its twins (+5).
3. Three alike clear (+points, combo within 3.5 s).
4. Board empty → LEVEL CLEAR bonus, +1 undo and +1 shuffle, a bigger board.

## Controls

- **Touch / mouse:** tap a free tile; tap the round UNDO (curved arrow) and SHUFFLE (two arrows) faces;
  the counts left sit in chips under them (portrait: under the tray; landscape: right of the board).
- **Keyboard:** arrows move a cursor between free tiles, Space / Enter / Z picks, U / X / Backspace undo,
  S / C shuffle (`games/tile-triple/PlayScene.ts:206-223`). Esc / P pause. On desktops the keys are shown
  as key caps (`keyHelp`, `main.ts`) in the menu's HOW TO PLAY card and on the pause screen, and once at
  the first round (`showKeyHelp`, `PlayScene.ts:87`).
- **Gamepad:** house mapping (D-pad cursor, A picks, B = X undoes).

## Rules and mechanics

- **Tray:** 7 slots (`logic.ts:7`); a picked tile is inserted beside tiles of its type; the first
  three alike clear (`PlayScene.ts:285-322`). If the tray holds 7 after a pick, the run is lost.
- **Free tiles:** a tile is free when no tile on a higher layer overlaps it; a blocked pick shakes the
  tile.
- **Undo:** puts the most recent tile still in the tray back on the board. 3 at the start; **Shuffle:**
  re-deals the animals among the tiles still on the board, 2 at the start. Each cleared level adds one of
  each, capped at 5 (`PlayScene.ts:431-432`).
- **Board generation** (`generateLevel`, `logic.ts:32-78`, called from `PlayScene.ts:111`), level L:
  - base `min(5 + floor(L / 3), 7)` columns × `min(5 + floor(L / 2), 7)` rows, `min(2 + floor((L − 1) / 2), 5)`
    layers, each layer half a tile inside the one below, mirrored left-right;
  - tiles kept with chance `max(0.68, 0.9 − 0.02L)`, trimmed to a multiple of 3;
  - animal types: 3 on level 1, `min(3 + L, 12)` after (14 faces exist; 12 are ever used);
  - a random removal order of free tiles is generated first and types are assigned in shuffled windows of
    1–3 triples along it, so following that order never puts more than 6 tiles in the tray: every board is
    solvable from the start (a shuffle can change that).

## How a round ends

- **Loss:** `games/tile-triple/PlayScene.ts:412` — `endGame({ title: t('trayFull'), delay: 1200 })` from
  `lose()`, called when the tray reaches 7 tiles after a pick (`PlayScene.ts:317`). Title **TRAY FULL! /
  TEPSİ DOLDU!**, `win` false.
- **Win:** none; a cleared board leads to the next level (`levelClear`, `PlayScene.ts:415-435`).
- **Other:** pause menu RETRY / MENU.
- **Ads:** no `ads` option in `games/tile-triple/main.ts`.

There is no timer; a run ends only through a full tray.

## Progression and difficulty

Boards grow in base size (7 × 7 by level 6), layers (5 by level 7), animal kinds (12 by level 9) and type
windows (3 triples interleaved from level 6), and get sparser to level 11. From level 11 every board
follows the same rules. Undos and shuffles accumulate up to 5 each. No Easy mode; nothing carries between
runs.

## Scoring and records

+5 per pick (`PlayScene.ts:300`); per triple `(30 + 10 × level) × min(combo, 5)`, where the combo rises
when triples clear within 3.5 s of each other (`PlayScene.ts:349-352`); `200 × level` for an empty board
(`PlayScene.ts:419`). The run total is the GHA_END score and the best; higher is better.

## Modes

Solo only.

## Content

Generated boards; 14 Kenney round animal faces (`ANIMALS`, `logic.ts:6`) on a drawn tile face.

## Session length

A board of 30–80 tiles takes 1–2 minutes of careful picking. With free undos and shuffles, most players
lose somewhere in levels 5–10: 5–15 minutes.

## Presentation

2D, modern style, **adaptive orientation** (`game.json`): landscape 1280×720 on desktops and tablets,
portrait 720×1280 on phones (`?orient=` forces one). The layout lives in `board.ts` (`layout()`):
- **Portrait:** the tiles-left bar under the HUD, the board (88 × 96 px tiles), the tray, and the UNDO and
  SHUFFLE faces with their count chips at the bottom.
- **Landscape:** the board in the middle at 72 % size with the tray under it, a TILES LEFT chip and bar in
  the left column (and the first round's key caps on desktops), the UNDO and SHUFFLE faces with their
  chips in the right column.

The felt table, the tiles, the tray and their positions are drawn by `board.ts`, shared by the Play scene
and the menu's backdrop; the level generator and the cover rule are in `logic.ts`.

Green felt with a pool of light and a trail of paw prints, a wooden tray, cream tiles with a 6 px lift per
layer, tiles bouncing in on deal, bursts in each animal's colour, shake on triples, a pick tone that
climbs as the tray fills and a warning at six tiles, flashes on clear and loss. Kenney animals,
`oga/junkala-sfx` sounds. No platform character.

**Menu** (1.1): the game's own tiles as a theme (`theme.ts`): the title in Spicy Rice over three stacked
tiles (a chick on a frog and a pig), buttons drawn as coloured tiles on a wooden lip (PLAY orange, the rest
plum), the switches in the tray's wooden groove, a line of little cream tiles round the screen with a
chick tile in each corner, the how-to on a big cream tile; the pause and result screens wear the same card.
Behind the menu the real board plays itself (`main.ts` `menuDecor`): a bot takes a free tile every 0.7 s
(one completing a triple first, then the animal with the most free copies), triples clear in the tray,
and an emptied board or a full tray deals the next level (3 to 8). It opens with a third of the board
taken, plays no sound and touches no score.

Since 1.1.2 the game opens with its own boot intro (`intro.ts`): the green felt table with a pile of cream animal tiles over the wooden tray: three chick tiles hop off the pile into the tray beside a frog and a pig, the third makes a triple and they pop in a burst of yellow stars, then the logo lands.

## Open questions and issues

None found.
