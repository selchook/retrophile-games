---
slug: sokoban
title: { en: Box Pusher, tr: Kutu İtici }
engine: phaser
orientation: adaptive
structure: levels
modes: [solo]
win: Push every crate onto a target in all 20 levels in one sitting (END RUN banks a partial run, not a win).
ends_when: The last crate of level 20 lands on its target (win), or the player banks the run with END RUN after clearing a level; there is no loss.
won_flag: sometimes
levels: 20
session: 25–45 min for a full run (par totals 469 moves; a single level takes 30 s to 4 min)
score: Per level 100 + 10 × level number + up to 400 for staying near par, summed over the run.
issues: 0
---

# Box Pusher — game design document

## Pitch

Classic Sokoban in 20 handmade, solver-checked levels: walk a warehouse worker around a walled
room and push every crate onto a target, in as few moves as possible.

## Goal

In one round: clear all 20 levels in order; each level pays more the closer you stay to its par.
Over many rounds: a higher total (a full run at par every time scores 12,100).

## Core loop

1. Look at the room, plan which crate goes to which target.
2. Walk and push (push only, one crate at a time).
3. Undo or restart when a crate gets stuck.
4. Last crate on target: stars, points, next level.

## Controls

- **Touch:** a floating stick anywhere on the screen; a push takes one step, holding repeats after
  300 ms and then every 170 ms (`StickDir(this.controls, 300, 170)`, `PlayScene.ts:51-52`). Two round
  touch faces act on press: UNDO (the house's curved arrow) and RESTART (an arrow going round, drawn in
  `board.ts` `restartArt`, as the house set has no restart icon) (`PlayScene.ts:73-74`): at the bottom
  right in portrait, side by side in the right-hand column in landscape (`board.ts:42-60`).
- **Keyboard:** arrows / WASD step; Z, U or Backspace undo; R restarts the level
  (`PlayScene.ts:164-173`); E, Enter or Space is END RUN. Esc / P pause. On desktop the keys show in
  the menu's HOW TO PLAY box and once when play starts (`main.ts` `keyHelp`, `PlayScene.ts:55`).
- **END RUN** (once a level of the run is cleared): a grey button at the bottom left in portrait,
  under UNDO and RESTART in landscape (`PlayScene.ts:81-108`). It must be pressed twice within 2.5 s; the first press turns it into
  AGAIN TO CONFIRM / ONAY İÇİN TEKRAR. On touch the walking hint moves above it.
- **Gamepad:** house mapping (d-pad as arrows).

## Rules and mechanics

- Grid maps: `#` wall, `.` goal, `$` crate, `*` crate on goal, `@` player, `+` player on goal
  (`levels.ts`, read by `parseLevel` in `board.ts`). Tiles scale to fit a 680 × 800 area in portrait
  or 780 × 580 in landscape, at most 92 px (`fitRoom`, `board.ts:100`).
- Walking into a crate pushes it one square if the square behind is free (no wall, no crate);
  otherwise the player bumps (`PlayScene.ts:183-189`). A step takes 110 ms; up to two keyboard steps
  are queued.
- Every step counts as a move, pushes included. Undo is unlimited, restores one step and takes one
  off the move counter (`PlayScene.ts:217-232`). Restart reloads the level and its counter.
- A crate on a target changes texture with a burst and sound.
- The HUD shows LEVEL n/20 and a chip "MOVES n · PAR p" ("HAMLE n · İDEAL p" in Turkish, as HEDEF
  already names the target squares), orange once over par (`PlayScene.ts:110-115`).
- No clock, no lives, no deadlock detection: a stuck crate is fixed with undo or restart.
- Look changes every five levels (four wall / floor themes, `board.ts:12-19`).

## How a round ends

- **Win:** solving level 20 ends the round after the 1.9 s star display with `win: true` and the
  default title "YOU WIN!" / "KAZANDIN!" (`games/sokoban/PlayScene.ts:260`). Reachable: every
  level is solvable (checked again for this document with a BFS solver: all 20 pars equal the
  optimal move count), but the player must solve all 20 in one sitting.
- **Banked run:** once a level is cleared, END RUN (pressed twice) ends the round with
  `endGame({ banked: true, title: t('runEnded'), delay: 300 })` at `games/sokoban/PlayScene.ts:107`:
  not a win (GHA_END `won: false`), but the points of the cleared levels are kept and reported;
  title "RUN BANKED" / "PUANLAR KAYDEDİLDİ".
- **Loss:** none. There is no fail state.
- **Other:** quitting from the pause menu shows no result screen and sends no score.
- **Ads:** no `ads` block in `main.ts`; no continue, no score doubling.

## Progression and difficulty

Twenty levels in fixed order, from a three-move corridor (par 3) to rooms with up to seven crates
and pars of 44 (`levels.ts`). Pars: 3, 5, 8, 9, 12, 12, 14, 15, 16, 18, 22, 28, 29, 30, 34, 36, 36,
39, 44, 44. Every round starts at level 1 (`PlayScene.ts:42`); nothing is saved between rounds
besides the best score. No Easy / Normal option.

## Scoring and records

- Per cleared level: `100 + 10 × levelNumber + round(400 × min(1, par / moves))`
  (`PlayScene.ts:240`).
- Stars (display only): 3 at par or better, 2 up to `ceil(1.5 × par)`, 1 otherwise (`PlayScene.ts:239`).
- The run total is sent in GHA_END and kept as the best, for a full run or one banked with END RUN;
  higher is better. Maximum 12,100.

## Modes

Solo only.

## Content

20 handmade levels with pars in `games/sokoban/levels.ts`; level 15 has seven crates, the rest one to
four.

## Session length

The pars add up to 469 moves; with planning, dead ends and undos an average player needs 1–2 minutes
per early level and several minutes for levels 12–20, so a full run takes roughly 25–45 minutes.

## Presentation

2D, retro style (genre `retro`: Press Start 2P / Pixelify Sans, scanlines), adaptive: portrait
720×1280 on phones (the room in the middle, MOVES · PAR on the HUD's second row, END RUN, UNDO and
RESTART along the bottom) and landscape 1280×720 on desktops and tablets (the room on the left, a
right-hand column with MOVES · PAR, UNDO and RESTART, END RUN and the walking hint); both in
`board.ts:42-60`. Kenney Sokoban pack (walls, floors, crates, goal marker, four-direction worker) on
a dark plum brick wall painted in hard pixels (`board.ts` `drawWall`). Drop-in board animation,
crate bursts, flash and shake on level clear, star tweens. Junkala SFX for steps, pushes, bumps,
goals and fanfare. Core music. No platform character.

**Menu.** Its own theme (`theme.ts`), retro like the game: Press Start 2P with the house's
full-height Turkish İ, Ö and Ü, a pixel logo in wood tones over a crate being pushed onto its red
target, buttons drawn as pixel crates (a nailed frame round planks; PLAY the green crate on a
target, the rest wood; gold outline on hover), a course of red bricks round the screen with a crate
in each corner, and the how-to on dark warehouse floor in a brick frame. Behind it a live backdrop
(`demo.ts`): a level from the middle of the set, drawn by the same `board.ts` code, opens with half
of its shortest solution played (`solutions.ts`, found by a breadth-first solver and equal to the
pars), the worker walks and pushes the rest one step every 0.26 s, the solved room hops and the
next level drops in; no sound, no score.

## Open questions and issues

None found.
