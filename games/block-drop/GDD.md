---
slug: block-drop
title: { en: Block Drop, tr: Blok Düşür }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: A new piece cannot spawn, or a piece locks entirely above the visible well (top-out).
won_flag: never
levels: endless
session: 4–10 min (about 10 lines per level; casual players top out around levels 4–8)
score: Line clears (100 / 300 / 500 / 800 × level), back-to-back quads ×1.5, combos 50 × combo × level, 1 point per soft-dropped row and 2 per hard-dropped row.
issues: 0
---

# Block Drop — game design document

## Pitch

A modern-rules falling-block puzzle: seven kinds of pieces drop into a 10 × 20 well, you slide and
rotate them into place, and every full row disappears. Clear four rows at once for a QUAD and keep
going as the pieces fall faster every 10 lines.

## Goal

In one round: clear as many lines and score as much as possible before the stack reaches the top.
Over many rounds: beat the best score. There is no final level.

## Core loop

1. A piece appears at the top; the ghost and a lane of light show where it will land.
2. Move, rotate, hold or soft-drop it; hard-drop when it is placed.
3. Full rows flash and clear; the stack above drops.
4. The next piece comes from a 7-bag; every 10 lines the level and the speed rise.

## Controls

- **Keyboard** (`games/block-drop/PlayScene.ts:155`): ← → or A / D move (auto-repeat after 0.17 s,
  then every 0.05 s), ↓ or S soft-drop (every 0.035 s), ↑, W or X rotate clockwise, Z or Q
  anticlockwise, Space hard-drop, C or Shift hold. Esc or P pauses. The same keys are listed as key
  caps (`keyHelp`, `games/block-drop/main.ts:37`) in the menu's HOW TO PLAY card, along the bottom of
  the pause screen and, the first time a desktop browser plays, under the well
  (`showKeyHelp`, `PlayScene.ts:92`; landscape: at the foot of the left panel).
- **Touch buttons** (`buildButtons`, `PlayScene.ts:120`; touch devices only): six round house touch
  faces (`TouchFace`, `PlayScene.ts:136`) under the well (landscape: left, right and soft drop at the foot of
  the left panel, hold, hard drop and rotate at the foot of the right one), each a symbol, no word: left and right (the
  house arrows), soft drop (the house arrow turned down; left, right and down are held, with
  auto-repeat), hold (the house `swap` icon), hard drop (the house `drop` icon) and rotate clockwise
  (the house round arrow); 70% opaque at rest and solid while held. Each has a tap area the width of
  its column. Tapping the HOLD box in the side panel also holds. A desktop without touch shows no
  buttons and plays by keyboard (or the board gestures with a mouse).
- **Board gestures** (`bindGestures`, `PlayScene.ts:178`): drag sideways to move (one column per 37 px),
  drag down to soft-drop, tap to rotate, flick down (< 260 ms, > 110 px) to hard-drop, flick up
  (< 300 ms, > 90 px) to hold. Distances are in field units: in landscape the pointer maps through
  the well's zoom first (`FieldFrame.toField`, `frame.ts`), so a gesture covers the same cells in both
  shapes, and a touch beside the well (the panels) starts no gesture.
- **Gamepad** (core default map): D-pad / left stick move, A = Space (hard drop), B = X (rotate),
  LB = Q and RT = Z (rotate back), left-stick click = C (hold), Start pauses.

## Rules and mechanics

- **Well:** 10 columns × 22 rows, the top 2 hidden spawn rows (`games/block-drop/board.ts:8`).
- **Pieces:** I, J, L, O, S, T, Z from a shuffled 7-bag (`fromBag`); the NEXT panel shows three ahead.
- **Spawn:** column 3, dropped one row at once when there is room (`spawn`, `PlayScene.ts:220`).
- **Rotation:** SRS wall kicks with the I piece's own table (`KICKS`, `KICKS_I`, `srsRotate`,
  `board.ts:43`–`91`); a failed rotation plays an error sound.
- **Gravity:** `max(0.03 − 0.015 × late, (0.8 − 0.007 × (level − 1))^(level − 1))` s per row
  (`gravity`, `PlayScene.ts:524`): 1 s at level 1, about 0.043 s at level 11, 0.03 s at level 12,
  then a floor that eases toward 0.015 s (`late`, below).
- **Lock delay:** `0.5 − 0.2 × late` s on the ground (`lockDelay`, `PlayScene.ts:529`; 0.5 s up to
  level 12; the piece pulses); moving or rotating resets it up to 15 times (`touchLock`,
  `PlayScene.ts:313`; lock at `:574`).
- **Hold:** swap the falling piece with the stored one, once per piece (greyed out until the next lock).
- **Line clear:** 0.28 s animation with beams and shards, then the rows collapse with a bounce.
- **Danger:** when the stack is 16 or more rows high an alarm sounds once and the top of the well
  glows red until it drops to 13 rows or lower (`checkDanger`, `PlayScene.ts:428`).

## How a round ends

Both paths call `gameOver()`, which ends the round with
`this.endGame({ delay: 900 })` at `games/block-drop/PlayScene.ts:444` (no `win`, no title: the result
screen shows "GAME OVER" / "OYUN BİTTİ"):

- **Loss, block-out:** the next piece does not fit at its spawn position (`PlayScene.ts:225`–`229`).
- **Loss, lock-out:** a piece locks with every cell in the two hidden rows (`PlayScene.ts:341`).
- **Win:** none. The game is endless and ends only in a top-out (or by quitting from the pause menu).
- **Ads:** no `ads` block in `games/block-drop/main.ts`, so no continue and no 2× reward.

## Progression and difficulty

- Level = `floor(lines / 10) + 1` (`PlayScene.ts:402`). Each level speeds up gravity, shows "LEVEL UP!",
  flashes and moves the backdrop and well rim to the next of five colour themes (`art.ts:40`).
- **Stage one, levels 1–12:** only gravity ramps, from 1 s a row to 0.03 s a row at level 12 (a piece
  crosses the well in about 0.6 s); lock delay stays 0.5 s.
- **Stage two, from level 13:** `late = 1 − e^(−(level − 12) / 8)` (`PlayScene.ts:520`) rises from 0
  toward 1 (0.12 at level 13, 0.63 at level 20, 0.86 at level 28). It lowers the gravity floor toward
  0.015 s a row (0.021 s at level 20) and shortens the lock delay toward 0.3 s (0.37 s at level 20).
  The ceiling is bounded on purpose: with 15 lock resets and a 0.3 s lock, sliding and spinning a
  piece on the stack stays possible on touch buttons, so high levels keep getting harder without
  turning into instant locks. Levels 1–12 are unchanged.
- No difficulty option, no saved progress besides the best score.

## Scoring and records

- One piece clearing 1 / 2 / 3 / 4 rows: 100 / 300 / 500 / 800 × level (`scoreLines`,
  `PlayScene.ts:359`), shown as SINGLE / DOUBLE / TRIPLE / QUAD.
- Back to back: a QUAD right after a QUAD scores ×1.5.
- Combo: consecutive pieces that each clear lines add 50 × combo × level (the combo is 0 on the first
  clear, 1 on the second …); a piece that clears nothing resets it.
- Soft drop: 1 point per row; hard drop: 2 points per row.
- The running total is the score in GHA_END and the best; higher is better. The HUD shows score,
  level and a LINES chip in the side panel.

## Modes

Solo only.

## Content

One well; no puzzles or handcrafted levels. Five colour themes cycle with the level.

## Session length

Level 1 drops a row per second and players hard-drop most pieces, so a level of 10 lines takes about
1 minute early on. Casual players usually top out between levels 4 and 8 (gravity 0.4–0.15 s a
row), so a round lasts about 4–10 minutes; good players go much longer.

## Presentation

2D, retro style (genre `retro`: Press Start 2P with the house's Turkish İ, Ö and Ü, Pixelify Sans),
adaptive: portrait 720×1280 on phones, landscape 1280×720 on desktops and tablets. Kenney puzzle-pack glossy squares (grey tinted for J and L, a purple cube
for T) and a star particle; the backdrop, well, rim, glass panels, beams and shards are painted in
code (`art.ts`). The well, the stack and the falling piece are drawn by `WellView`
(`games/block-drop/board.ts:113`), shared by the Play scene and the menu. Juice: ghost piece with
outline, light lanes, hard-drop trails and dust, line beams and tumbling shards, ribbons for QUAD /
combos, shake and flashes, a red danger glow, colour themes per level. Sounds from
`oga/junkala-sfx`; music slot `play: 'stage2'`. No platform character.

- **Menu theme** (`games/block-drop/theme.ts`, 1.2): a falling-block arcade cabinet at night. The
  logo is a gold pixel title with a violet rim over an emblem of a T piece dropping onto a stack whose
  full row flashes; the buttons are rows of bevelled glossy blocks (PLAY red, the rest violet) on a
  hard drop, gold-outlined on hover; a row of pink and cyan cabinet lights runs round the screen with a
  five-block bracket in each corner; the how-to, pause and result cards are panels of the dark well
  with a strip of the seven piece colours at their foot.
- **Live backdrop** (`games/block-drop/demo.ts`): an attract-mode round in the real well, centred
  on the screen (play puts it left of the side panel, which the menu does not show), under the
  theme's vignette. A bot scores every rotation and column of each piece (height, holes,
  bumpiness, lines), turns and slides it, lets it fall row by row or hard-drops it; rows clear with
  play's beams and shards. It opens on a stack nine to eleven rows high, plays loosely while the
  stack is low and carefully when it is high; a top-out greys the stack and a new round starts in
  the next colour theme. No score, sound or platform calls.
- **Orientation** (1.3): adaptive. The well never changes in game units (10 × 22 cells of 46,
  the same gravity, lock delay and gesture distances), so the play is identical in both shapes.
  - *Portrait (phones):* the field is the screen, exactly as before 1.3: the well on the left, HOLD,
    NEXT and the LINES chip in the side panel right of it, the six touch buttons under the well.
  - *Landscape (desktops and tablets):* the main camera frames the well with its rim and a band
    above it for the level badge (`wellRegion`, `board.ts`; 520 × 1080 field units) at 2/3 in the
    middle of the screen (`frame.ts`, `FieldFrame`), and a second camera draws the screen-fixed
    pieces on top: the score top left, HOLD in the left panel, NEXT with the LINES chip in the right
    one, the touch buttons (touch screens only) at the foot of both panels, the keys at the foot of
    the left one. The level's night backdrop is painted at the screen's size behind everything
    (`frameBackdrop`, `board.ts`). The line-clear banners keep their portrait screen size (scaled
    against the zoom, inside the well) and the score and LEVEL UP! popups are drawn on the screen
    camera over their field point.
  - *Menu:* the live backdrop is framed the same way by a camera of its own (`menuFieldCamera`,
    `frame.ts`), the night filling the screen; in portrait it is unchanged.

## Open questions and issues

None found.
