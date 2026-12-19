---
slug: sokoban
title: { en: Box Pusher, tr: Kutu İtici }
engine: phaser
orientation: adaptive
structure: levels
modes: [solo]
win: Push every crate onto a target in all 20 levels of one run (saved after every level cleared).
ends_when: The last crate of level 20 lands on its target (win); there is no loss.
won_flag: always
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
  300 ms and then every 170 ms (`StickDir(this.controls, 300, 170)`, `PlayScene.ts:49-47`). Two round
  touch faces act on press: UNDO (the house's curved arrow) and RESTART (the house's `restart` icon, an arrow
  going round a play triangle) (`PlayScene.ts:86-69`): at the bottom
  right in portrait, side by side in the right-hand column in landscape (`board.ts:41-59`).
- **Keyboard:** arrows / WASD step; Z, U or Backspace undo; R restarts the level
  (`PlayScene.ts:148-138`). Esc / P pause. On desktop the keys show in
  the menu's HOW TO PLAY box and once when play starts (`main.ts` `keyHelp`, `PlayScene.ts:53`).
- **Walking hint** (touch only): "Touch and drag: walk" at the bottom left in portrait, level with
  UNDO and RESTART, and under them in the side column in landscape (`PlayScene.ts:88-72`).
- **Gamepad:** house mapping (d-pad as arrows).

## Rules and mechanics

- Grid maps: `#` wall, `.` goal, `$` crate, `*` crate on goal, `@` player, `+` player on goal
  (`levels.ts`, read by `parseLevel` in `board.ts`). Tiles scale to fit a 680 × 800 area in portrait
  or 780 × 580 in landscape, at most 92 px (`fitRoom`, `board.ts:99`).
- Walking into a crate pushes it one square if the square behind is free (no wall, no crate);
  otherwise the player bumps (`PlayScene.ts:166-154`). A step takes 110 ms; up to two keyboard steps
  are queued.
- Every step counts as a move, pushes included. Undo is unlimited, restores one step and takes one
  off the move counter (`PlayScene.ts:200-197`). Restart reloads the level and its counter.
- A crate on a target changes texture with a burst and sound.
- The HUD shows LEVEL n/20 and a chip "MOVES n · PAR p" ("HAMLE n · İDEAL p" in Turkish, as HEDEF
  already names the target squares), orange once over par (`PlayScene.ts:93-80`).
- No clock, no lives, no deadlock detection: a stuck crate is fixed with undo or restart.
- Look changes every five levels (four wall / floor themes, `board.ts:12-19`).

## How a round ends

- **Win:** solving level 20 ends the round after the 1.9 s star display with `win: true` and the
  default title "YOU WIN!" / "KAZANDIN!" (`games/sokoban/PlayScene.ts:243`). Reachable: every
  level is solvable (checked again for this document with a BFS solver: all 20 pars equal the
  optimal move count). The run is saved after every level, so it may be spread over several visits.
- **Loss:** none. There is no fail state.
- **Other:** quitting from the pause menu shows no result screen and sends no score. The END RUN
  button that banked a partial run was removed (owner rule, 2026-12: a run is never ended on purpose
  to bank its score), so a run ends only with level 20.
- **Ads:** no `ads` block in `main.ts`; no continue, no score doubling.

## Progression and difficulty

Twenty levels in fixed order, from a three-move corridor (par 3) to rooms with up to seven crates
and pars of 44 (`levels.ts`). Pars: 3, 5, 8, 9, 12, 12, 14, 15, 16, 18, 22, 28, 29, 30, 34, 36, 36,
39, 44, 44. No Easy / Normal option.

**Saved run (1.2.0, owner request).** A run is all twenty levels, so after every level cleared the
run is saved in the browser: the next level and the score so far (`resume.ts`, `saveRun` in
`PlayScene.ts` `checkWin`; storage key `sokoban:run`). The next PLAY loads that level behind a card
in the warehouse theme, SAVED RUN / KAYITLI SEFER with "Level n with s points": CONTINUE / DEVAM ET
(Enter, Space, the pad's A) plays on with the saved score, NEW RUN / YENİ SEFER (N) clears the save
and starts at level 1 with 0 points. Play waits while the card is up. Clearing level 20 clears the
save before the result screen. The card's pieces are painted under the intro (`prebakeResume`,
`SOKOBAN_THEME.prebake` and `cards`).

## Scoring and records

- Per cleared level: `100 + 10 × levelNumber + round(400 × min(1, par / moves))`
  (`PlayScene.ts:223`).
- Stars (display only): 3 at par or better, 2 up to `ceil(1.5 × par)`, 1 otherwise (`PlayScene.ts:222`).
- The run total is sent in GHA_END and kept as the best when the run ends with level 20; higher is
  better. Maximum 12,100.

## Modes

Solo only.

## Content

20 handmade levels with pars in `games/sokoban/levels.ts`; level 15 has seven crates, the rest one to
four.

## Session length

The pars add up to 469 moves; with planning, dead ends and undos an average player needs 1–2 minutes
per early level and several minutes for levels 12–20, so a full run takes roughly 25–45 minutes.

## Presentation

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/sokoban/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

2D, retro style (genre `retro`: Press Start 2P / Pixelify Sans, scanlines), adaptive: portrait
720×1280 on phones (the room in the middle, MOVES · PAR on the HUD's second row, the walking hint,
UNDO and RESTART along the bottom) and landscape 1280×720 on desktops and tablets (the room on the left, a
right-hand column with MOVES · PAR, UNDO and RESTART and the walking hint); both in
`board.ts:41-59`. Kenney Sokoban pack (walls, floors, crates, goal marker, four-direction worker) on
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

- None open. (1.2.0: a run that stopped before level 20 posted no score once END RUN was gone; the
  run is now saved after every level and picked up with CONTINUE.)
