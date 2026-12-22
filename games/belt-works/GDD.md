---
slug: belt-works
title: { en: Belt Works, tr: Bant Atölyesi }
engine: phaser-3d
orientation: adaptive
structure: campaign
modes: [solo]
win: Ship level 18 in one run that started at level 1 without losing every heart.
ends_when: The last heart goes to a failed run of the line, or level 18's order-shipped card is closed (a win from level 1, a banked score from a later start).
won_flag: sometimes
levels: 18 hand-made floors in 3 halls of 6
session: 25–40 min for a full run, 1–2 min per level (drawing plus a 4–10 s run)
score: Per shipped level 400 + 200 per star + 200 for a first-run ship − 100 per hint (at least 100), summed over the run.
issues: 2
---

# Belt Works — game design document

## Pitch

A toy factory's floor seen from above: hoppers drop parts, loading doors want orders. Draw the
conveyor belts that carry every part through the painters, the packer and the scanners to the door
that ordered it, then press RUN and watch your line work, or jam.

## Goal

In a level: meet every loading door's order exactly (the right part, the right number, nothing
else) with as few belts as possible. Over a run: ship level after level up to the eighteenth without
running out of hearts. Over many runs: three stars on every level and a higher run score.

## Core loop

1. Read the floor: hoppers (a part and a count on their sign), doors (the order on their sign),
   machines, crossings, fixed belts, walls.
2. Draw belts. A dotted path shows where each hopper's parts will go; a green tick or a red cross
   marks where it ends; the door signs turn green when their order would be met.
3. RUN: the parts ride the belts for real (`view.ts` `startRun` / `stepRun`), the doors count up.
4. Shipped: stars, the level's score, the next level. Stopped: a heart goes and the plan comes back
   to be fixed.

## Controls

- **Touch and mouse:** drag on the floor to lay belts in the direction of the drag (a stroke starts
  on any floor cell, sliding back over it takes the belts back), tap a belt to erase it. The buttons
  (icons, `PlayScene.makeButtons`): RUN (`go`; fast-forward `auto` during a run), HINT (`hint`, with
  the hints left on a badge), UNDO (`undo`), CLEAR (`restart`). Landscape: a column on the right;
  portrait: a row along the bottom. On a phone in portrait a floor wider than it is deep is seen from
  its east side, its long side running down the screen (bigger cells for fingers; `View.turned`),
  and the arrow keys follow the screen.
- **Keyboard:** arrows / WASD move the cursor; Space puts the pen down or lifts it (arrows then draw);
  X / Backspace erase the belt under the cursor; Z undo; R clear; H hint; Enter / G run, and again to
  fast-forward; Esc pause (`PlayScene.keyDown`). The keys are listed in `keyHelp` (`main.ts`), shown
  along the bottom of the first level and in the pause strip.
- **Gamepad:** the core mapping (A = Space, the D-pad = arrows, Start = pause); not listed in
  `game.json` `controls`.

## Rules and mechanics

- **Floor:** a grid of up to 11×8 cells (`levels.ts`). Belts go on floor cells only; a cell holds one
  belt pointing N, E, S or W (`board.ts`).
- **Parts:** a colour (three bits: red 1, blue 2, yellow 4, so grey, red, blue, purple, yellow,
  orange, green, brown) and boxed or not (`defs.ts`).
- **Hopper:** sends its `n` parts out of its front, one every 0.85 s (`GAP`), hoppers staggered by
  0.42 s; parts move 2.4 cells/s (`SPEED`).
- **Painter:** takes a part in at its back only and adds its colour (red + yellow = orange, red + blue
  = purple, blue + yellow = green); a boxed part comes out unchanged, so paint before packing.
- **Packer:** puts the part in a box.
- **Scanner:** sends a part of its colour straight on and every other part out of its side.
- **Crossing:** a part goes straight over. **Fixed belt:** a belt the player cannot move or erase.
- **Loading door:** takes parts only from the side it faces; its order is a part and a count.
- **A run fails** (`Board.outcome`, decided before it is shown) at the first of: a part runs off a
  belt or the floor (spill), meets a wall, a hopper, a machine's side or a belt head-on, or a door
  from the wrong side (jam), goes round forever (loop), reaches a door that wants another part
  (wrong), or a door gets more (over) or, when every part has arrived, fewer (short) than it asked.
- **Hearts:** 3 (Easy 5). A failed run costs one (`PlayScene.failRun`). Shipping a level on its first
  run with three stars gives one back, up to the maximum (`PlayScene.finishLevel`).
- **Hints:** 3 per level. A hint lays the next three belts of the level's solution along the hoppers'
  paths, or takes up a belt that is in the way (`Board.hint`).

## How a round ends

- **Loss — THE LINE STOPPED:** a failed run on the last heart (`games/belt-works/PlayScene.ts:541`,
  `endGame` at `:547`, no `win`). A rewarded continue is offered: `revive()` (`:609`) gives one
  heart and puts the plan back on the floor.
- **Win — FACTORY OF THE YEAR!:** level 18 shipped in a run that started at level 1; NEXT on its
  order-shipped card (FINISH) ends the run with `win: true` (`PlayScene.ts:603`).
- **Banked — LAST ORDER SHIPPED!:** the same at the end of a run that started at a later level
  (`PlayScene.ts:603`, `banked: true`): the score is kept, `won: false`.
- **Quit:** the pause menu's MENU. There is no button that ends a run on purpose.

## Progression and difficulty

The three halls bring one idea at a time (`levels.ts`, `fresh`, a hint card on first play):
Assembly Hall (drawing, turns, a maze, merging two hoppers onto one belt, crossings, fixed belts),
Paint Shop (painters, mixing two colours, the packer, paint-then-pack, swapping two lines over two
crossings), Shipping Floor (scanners, sorting three colours with two scanners, one packer for two
lines, and a finale with every machine). Shipping a level unlocks the next on the factory map
(`meta.ts`, saved per browser); a run may start at any unlocked level. Easy (menu switch): 5 hearts
and hints cost no points; Easy runs are practice (core).

## Scoring and records

Per shipped level (`PlayScene.ts:583`): 400, plus 200 per star (3 stars at par or fewer belts, 2 at
up to par + 3, otherwise 1), plus 200 when it shipped on the first run, minus 100 per hint (not on
Easy), at least 100. The run's score is the sum, sent in GHA_END; higher is better. Each level is
counted once per run (a run only goes forward), so the most a run can earn is 18 × 1,200 = 21,600.
The map keeps each level's best stars and score.

## Modes

Solo only. Easy / Normal on the menu.

## Content

18 hand-made levels in `games/belt-works/levels.ts`, each with its solution (its belt count is the
par, 5 to 20). `npx tsx scripts/check-belt-works.ts` checks that every map parses, every solution
ships every order, an empty floor fails, the hints solve every level, and drawing, taking back and
undoing a stroke behave.

## Session length

A level takes 1–2 minutes for an average player (reading, drawing, a 4–10 s run, sometimes a fix);
a full run of 18 levels 25–40 minutes. Estimated from the solutions' run times (3.8–9.6 s) and
play-testing.

## Presentation

3D (three.js through `@core/three`), modern style, Kenney Factory Kit (conveyors, machines, the
scanner arch, hoppers, doors, robot arms, pipes) and the player's own Mini Character as the foreman
who cheers or shakes their head. The menu theme is a toy factory: enamelled steel buttons with hazard
strips, riveted indigo panels, work-order cards on a clipboard, a hazard-rail frame and Saira Stencil
One as the display face. Sounds: Kenney interface and impact sets, Juhani Junkala's effects.

## Open questions and issues

1. Two parts meeting on a crossing or a merge at the same moment pass through each other; collisions
   between parts are not simulated (`games/belt-works/board.ts:181`).
2. The tutorial's guided tasks show only on the first play of level 1 in a browser; a player who
   skips the goal card sees no tasks later (`games/belt-works/PlayScene.ts:253`).
