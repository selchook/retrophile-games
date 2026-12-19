---
slug: bubble-pop
title: { en: Bubble Pop, tr: Balon Patlat }
engine: phaser
orientation: adaptive
structure: levels
modes: [solo]
win: none
ends_when: A non-popping bubble sticks on row 15 or lower, or a new row pushes bubbles past it.
won_flag: never
levels: endless (board cleared = next level; the ramp tops out at level 6)
session: 4–8 min (one level is roughly 20–40 shots; most players reach level 3–5)
score: 10 x level per popped bubble, 25 x level per dropped bubble, 500 x level per cleared board.
issues: 0
---

# Bubble Pop — game design document

## Pitch

A classic bubble shooter in a wooden frame: aim the cannon, bank shots off the walls, pop groups of
three or more of a colour and drop whole clusters before the ceiling pushes the bubbles down to the
red line.

## Goal

Clear board after board for ever-larger bonuses until the bubbles reach the danger line. Over many
rounds: a higher best score.

## Core loop

1. Aim (a dotted guide shows the path, wall bounces and the landing ring).
2. Fire; the bubble sticks to the first bubble or the ceiling it touches.
3. Three or more of one colour pop; bubbles no longer connected to the ceiling fall.
4. Misses use up the SHOTS budget; when it is empty a new row drops.
5. Empty the board, collect the bonus, start the next level.

## Controls

- **Touch / mouse:** touch above the cannon and drag to aim, release to fire (`PlayScene.ts:63`).
  Tap the next bubble in the holder left of the cannon to swap (`PlayScene.ts:62`). In landscape the
  pointer maps through the board's zoom into board units (`FieldFrame.toField`, `frame.ts`), so a drag
  aims at the same board spot in both shapes; on a touch screen in landscape a SWAP button (the
  house swap icon) also sits in the left panel, level with the holder (`PlayScene.ts:52-56`).
- **Keyboard:** ← → or A / D turn the cannon (1.8 rad/s, clamped between 0.12 rad of horizontal on
  each side), Space, Enter, Z or ↑ fires, X or Shift swaps (`PlayScene.ts:263-266`). Esc or P pauses. The keys
  are listed as key caps (`keyHelp`, `games/bubble-pop/main.ts:50`) in the menu's HOW TO PLAY card,
  along the bottom of the pause screen and, the first time a desktop browser plays, over the field
  above the cannon (`showKeyHelp`, `PlayScene.ts:78`; landscape: at the foot of the left panel).
- **Gamepad:** the house mapping (stick turns, A fires, B swaps).

## Rules and mechanics

- **Board** (`games/bubble-pop/board.ts:16-36`): hex grid, bubble radius 32, 10 cells on even rows and 9 on shifted
  rows, walls at x 40 and 680, ceiling at y 144. The danger line is drawn at row 15 (`MAXR`).
- **Shot:** 1500 px/s, sub-stepped at 8 px, bounces off the side walls, sticks when it reaches the
  ceiling or comes within 54 px of a bubble, then snaps to the nearest empty attached cell.
- **Pops:** a connected same-colour group of 3+ including the new bubble pops; then every bubble no
  longer connected to row 0 falls (`dropFloating`, `PlayScene.ts:351`; `Field.takeFloating`,
  `board.ts:134`).
- **Cannon colours:** the loaded and next bubbles are always picked from colours still on the board;
  when a colour is wiped out, the loaded bubbles are re-rolled (`PlayScene.ts:367-368`).
- **Shots budget** (`PlayScene.ts:370-373`): only shots that pop nothing count as misses. After
  `shotsPerRow` misses a new row is added at the top (80% from present colours) and everything moves
  down one row; the counter resets. The SHOTS chip shows the bullets left. The new row slides down
  into row 0 (`PlayScene.ts:387`; before 1.1 its bubbles were drawn above the ceiling until the next
  row, a display bug only: collisions always used the grid positions).
- **Level setup** (`PlayScene.ts:176-179`): colours `min(6, 3 + ceil(level / 2))`, misses per row
  `max(3, 8 − level)`, starting rows `min(10, 4 + level)`. Level 1: 4 colours, 7 misses, 5 rows.
  Starting colours copy a neighbour 45% of the time, so small groups are common.

## How a round ends

Both end paths go through `lose()` (`PlayScene.ts:423-430`), which fades the board and calls
`endGame({ delay: 900 })` at `PlayScene.ts:429` without `win`, so the result screen shows the default
GAME OVER.

- **Loss, stuck too low:** a shot that does not pop sticks on row 15 or below (`PlayScene.ts:323`).
  A shot that pops a group there is safe.
- **Loss, pushed down:** a new row leaves any bubble on row 15 or below (`PlayScene.ts:401`, 260 ms
  later).
- **Other:** quitting from the pause menu.

There is no win: clearing a board only starts the next level, so the game is endless and every round
ends in a loss. No rewarded ads: the definition (`main.ts:7`) has no `ads`.

## Progression and difficulty

Each cleared board advances one level with a new background (six Kenney platformer backgrounds,
cycled). Per level: one more starting row (up to 10 at level 6), one fewer miss before a new row
(down to 3 at level 5) and a fifth colour at level 3, a sixth at level 5. From level 6 nothing gets
harder: 6 colours, 3 misses, 10 rows; only the level multiplier on points keeps growing. No difficulty
menu; nothing carries over except the best.

## Scoring and records

- Popped bubble: 10 x level (`PlayScene.ts:314`).
- Dropped bubble: 25 x level (`PlayScene.ts:318`).
- Board clear: 500 x level (`PlayScene.ts:406`).

The final score (higher is better) is sent in GHA_END and kept as the best.

## Modes

Solo only.

## Content

Procedural boards: the layout and colours of every level are random within the per-level rules
above. Six board backgrounds (`board.ts:38`).

## Session length

About 4–8 minutes. A board takes roughly 20–40 shots of 2–4 s; level 1 is gentle (7 misses per row),
and by levels 4–5 (3–4 misses per row, 5–6 colours) most rounds end.

## Presentation

2D, modern style, adaptive (portrait on phones, landscape on desktops and tablets). Bubbles are Kenney puzzle2 round tiles in six colours, board
backgrounds from Kenney platformer, a launcher built from tower-defense, tanks and space-shooter
parts. The board, its frame, the cannon and the hex grid's rules live in `games/bubble-pop/board.ts`
(`Field`, `BoardFrame`, `Launcher`), shared by the Play scene and the menu. Pop bursts with rising
pitch, falling bubbles with coin sounds, shake on big drops and new rows, a red flash on loss,
confetti on BOARD CLEAR!. Sounds from Junkala's OGA effects and Kenney. Does not use the platform
character.

- **Menu theme** (`games/bubble-pop/theme.ts`, 1.1): a fairground bubble booth. Spicy Rice; a
  pink bubble-letter logo with a gold rim over a hanging cluster of bubbles with one popping and a
  little cannon's dotted shot; glossy bubble-capsule buttons (PLAY raspberry, the rest blue) with a
  shine and a darker ring, gold on hover; a rail of booth wood round the screen with a cluster of
  three bubbles in each corner; the how-to, pause and result cards in a wooden frame round a dark
  violet pane with a bubble on each corner.
- **Live backdrop** (`games/bubble-pop/demo.ts`): an attract-mode round on the real board, where
  play puts it, under the theme's vignette. A bot traces a fan of angles through the real wall
  bounces, aims where the loaded colour pops the biggest group (or lands beside its colour), swings
  the cannon with the dotted guide showing and fires; groups pop, cut-off bubbles fall, five misses
  bring a new row, a cleared board deals the next level's background and a bubble past the danger
  line deals a new board. It opens on a level-3 board a few shots in. No score, sound, particles
  or platform calls.
- **Orientation** (1.2): adaptive. The board never changes size in game units: the 720 × 1280
  field (wooden frame, ten-wide hex grid, fifteen rows to the danger line, the cannon deck) is the
  same in both shapes, so speeds, bank shots and the shots budget are identical.
  - *Portrait (phones):* the field is the screen, exactly as before 1.2: score, level badge and
    pause in the top band, NEXT under the holder and the SHOTS chip right of the cannon.
  - *Landscape (desktops and tablets):* the whole field is framed in the middle at 0.5625 by the
    main camera (`frame.ts`, `FieldFrame`), the level badge in the field's own top band, and a
    second camera draws the screen-fixed HUD on top. The score sits at the top of the left panel,
    the SHOTS chip with its caption in the right panel level with the cannon, the keys at the foot of
    the left panel and, on touch screens, a SWAP button in the left panel. The NEXT caption, the
    BOARD CLEAR! banner and the score / NEW ROW! popups keep their portrait screen size (drawn
    against the zoom or on the screen camera). The board's own flash covers only the board.
    Behind the screen a booth painting (`paintBooth`, `board.ts`): a deep violet night with soft
    glossy bubbles in the side panels.
  - *Menu:* the live backdrop is framed the same way by a camera of its own (`menuFieldCamera`,
    `frame.ts`), with the same booth behind it; in portrait it is unchanged.

Since 1.2.2 the game opens with its own boot intro (`intro.ts`): the fairground bubble booth over the green hills; the cannon swings to aim, the dotted guide shows the way and a green bubble flies up beside two greens, all three popping in sparks while the bubbles hanging under them drop away, then the yellow comes next and pops a yellow group before the themed logo lands.

## Open questions and issues

None found.
