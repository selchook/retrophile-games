---
slug: shooting-gallery
title: { en: Shooting Gallery, tr: Atış Poligonu }
engine: phaser
orientation: landscape
structure: timed
modes: [solo]
win: none
ends_when: A 30-second round ends with the round's points below its goal (180, then +110 per round).
won_flag: never
levels: endless (30 s rounds with a rising goal)
session: 3–5 min (30 s rounds plus about 4 s between them; most runs end in round 5–8)
score: Target points (10–60) × hit-streak multiplier up to x4, plus hit percentage × round per cleared round.
issues: 0
---

# Shooting Gallery — game design document

## Pitch

A fairground shooting stall: three rows of tin ducks and targets slide past on sticks, and you
have 30 seconds and a six-shot rifle to reach each round's points goal.

## Goal

Meet the points goal of every 30-second round to keep playing; the run ends at the first round
that falls short. Over many rounds: a higher best score.

## Core loop

1. Read the goal on the ROUND screen, wait for GO!.
2. Aim at sliding ducks and targets and shoot; chain hits for the multiplier.
3. Reload (0.9 s) in quiet moments; hit gold ducks for +3 s.
4. Reach the goal before the clock stops; the next round has a higher goal and, up to round 8,
   faster rows.

## Controls

- **Touch:** tap a target to shoot at that spot (the crosshair jumps there); tap the wooden
  counter at the bottom (y ≥ 640) to reload (`PlayScene.ts:53-58`). No on-screen buttons: the whole
  stall is the trigger.
- **Mouse:** the crosshair follows the mouse; click to shoot, click the counter to reload.
- **Keyboard:** arrow keys or W A S D move the crosshair at 900 px/s; Space, Z or Enter fire;
  R, X or Shift reload; Esc or P pauses (`PlayScene.ts:184-190`). The keys are listed in the
  menu's HOW TO PLAY box and the pause strip, and shown briefly when play first starts (`keyHelp`
  in `main.ts`, `showKeyHelp` at `PlayScene.ts:61`).
- **Gamepad:** house mapping (stick aims, A fires, B reloads).

## Rules and mechanics

- **Stall:** 1280 × 720 landscape. Three rows (`stall.ts:62-66`): back row (y 300) of round
  targets moving right at 110 px/s, middle row (y 450) of ducks moving left at 150 px/s, front water
  row (y 590) of bobbing ducks moving right at 190 px/s. New items spawn every 220–250 px.
- **Items** (`stall.ts:16-30`): brown duck 10, white 15, yellow 20, target-painted ducks 30,
  gold duck 25 (7% of ducks, adds 3 s to the clock), red targets 20 / 25 / 30, bullseye 60
  (back row from round 2, chance `0.12 + 0.02 × min(round, 8)`, so 16% … 28%, moves 1.6× faster;
  `stall.ts:91`, `stall.ts:108`).
- **Shooting:** a shot hits the item in the nearest row whose circle (46% of its width) contains the
  crosshair and whose visible part (above the grass or water line) is under it
  (`stall.ts:111-122`). A hit flips the item and drops it; a miss leaves a hole and resets the
  streak.
- **Ammo:** 6 shots. Reload takes 0.9 s and refills progressively; an empty rifle reloads by itself
  0.25 s after the last shot, and a dry fire says "EMPTY!" and starts a reload
  (`PlayScene.ts:90-123`, `PlayScene.ts:193-200`).
- **Round clock:** 30 s, ticks in the last 5 s. Reaching the goal mid-round shows "ROUND CLEAR!" but
  the round keeps running until the clock hits zero.
- **Round 3+:** back-row targets pop down behind the grass every 2.5–5 s for about 1.1 s
  (`stall.ts:152-156`), and some sticks turn metal (cosmetic).

## How a round ends

- **Loss:** the clock reaches zero with the round's points below the goal:
  `endGame({ title: t('timeUp'), delay: 900 })` at `games/shooting-gallery/PlayScene.ts:177`.
  No `win`, so `win = false`; the result screen title is "TIME UP" / "SÜRE BİTTİ".
- **Win:** none. A met goal (`PlayScene.ts:155-173`) adds the accuracy bonus and starts the next
  round after 2 s; rounds never run out. The game is endless.
- **Other:** quitting from the pause menu returns to the menu without a result screen.

Rewarded ads: no `ads` option in `main.ts`, so no continue and no 2× offer.

## Progression and difficulty

- Goal per round: `180 + 110 × (round − 1)`: 180, 290, 400, 510 ... (`PlayScene.ts:65-67`).
- All rows move `1 + 0.14 × (min(round, 8) − 1)` times faster (`stall.ts:140`): ×1.14 in
  round 2 … ×1.98 from round 8 on (`TOP_ROUND`, `stall.ts:14`). The cap keeps the late rounds
  fair to aim at on a phone (the front ducks top out near 380 px/s, the bullseye near 350 px/s), and
  because items spawn by distance it also caps how many targets a round brings (about 100 in 30 s).
  From round 8 the goal is the only ramp: each round asks for 110 more points from the same
  stream of targets, so longer streaks and fewer misses carry the run.
- Bullseyes from round 2 (more each round up to round 8), pop-down back row from round 3.
- The round score resets each round; the clock and rifle are refilled. No menu difficulty, no saved
  progress.

## Scoring and records

- Hit: item points × `min(4, 1 + floor(streak / 4))`: x2 from the 4th hit in a row, x3 from the 8th,
  x4 from the 12th; a miss resets the streak (`PlayScene.ts:129-130`, `PlayScene.ts:117`).
- Cleared round: `round(hit% × 100) × round` accuracy bonus (`PlayScene.ts:156-157`); it counts
  toward the total score but not toward the next goal.

The run total is the score sent to ayvago.com, higher is better.

## Modes

Solo only.

## Content

One stall scene; items are random draws from the tables in `stall.ts:16-30`. The stall itself
(scenery, rows, spawning, hit test, knock-down) lives in `stall.ts`, shared by the Play scene and
the menu's attract mode. Art: the Kenney
Shooting Gallery pack (stall, curtains, water, ducks, targets, rifle, crosshair, bullet icons).

## Session length

Each round is 30 s plus about 4 s of banners. Round 1 (180 points) is easy; with the rows speeding
up to round 8 and the goal rising by 110, most players fall short somewhere in rounds 5–10, i.e.
after 3–6 minutes; streak shooters go further.

## Presentation

2D landscape, modern style. Kenney Shooting Gallery art with drifting clouds, scrolling water, a
rifle that tracks and recoils, flip-and-drop hit animation, bullet holes, bursts and small shake.
Audio: Junkala gunshots, reload and dry-fire sounds, Kenney bell and plate impacts for hits, a
ticking clock, NES jingle on a cleared round. HUD chips for SCORE, ROUND/TIME, the round's
points/goal and the magazine (RELOAD with a gold or empty shell per round, `PlayScene.ts:41-43`).
No platform character.

- **Orientation:** fixed landscape. The three rows run across a wide stall, and their speeds, the
  spawn gaps (220–250 px) and how long an item stays in reach are tuned for its 1280 px width; a
  portrait screen would cut each item's time in view roughly in half, so the game stays landscape.
- **Menu theme** (`theme.ts`, `menuTheme` in `main.ts`): a fairground shooting stall at night in
  Sancreek. A gold circus-type logo with a red rim over a duck on its stick in front of a bullseye,
  the red crosshair on the target's bullet hole; buttons are marquee signs ringed with warm light
  bulbs (PLAY the curtain's velvet red, the rest the counter's wood); a striped red-and-cream awning
  with a scalloped edge round the screen and a bullseye in each corner; the how-to is a cream prize
  poster tacked to a wooden board. The pause and result screens (title "TIME UP" / "SÜRE BİTTİ" on
  the lose overlay) and the HUD chips (small wooden plaques with a gold line) wear the same look.
- **Menu backdrop** (`demo.ts`, `menuDecor`): an attract mode. The real stall (`stall.ts`) at a
  round 2–4 already under way, its rows moving and spawning at that round's pace with bullseyes,
  metal sticks and pop-downs. A bot glides the crosshair to the best target in reach, leads it,
  fires and reloads after six shots; hits flip and drop as in play, misses leave a hole. Every 30 s
  the next round's pace takes over, and after round 6 it starts again at round 2. No sound, score,
  best or platform calls; everything sits below the menu's vignette and stops with the menu.

Since 1.1.2 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/shooting-gallery/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
