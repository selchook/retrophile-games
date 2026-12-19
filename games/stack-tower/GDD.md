---
slug: stack-tower
title: { en: Stack Tower, tr: Kule Diz }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The third block that misses the tower completely ends the run (a rewarded continue gives one more life).
won_flag: never
levels: endless
session: 1–3 min (one floor every 1–2 s; most players reach 20–50 floors)
score: 10 per floor, 10 more per perfect in the current streak (up to 110 a floor), plus 50 × level at every 10th floor.
issues: 0
---

# Stack Tower — game design document

## Pitch

A one-button timing game: a block slides back and forth over the top of your tower and you drop it
with a tap. Whatever hangs over the edge is sliced off, so every sloppy drop makes the next block
narrower; perfect drops keep the width and, in a streak, win it back.

## Goal

In one round: build the tallest tower and the highest score before three complete misses end it.
Over many rounds: beat the best score.

## Core loop

1. A new block appears just off one side of the tower and slides across.
2. Tap when its edge lines up with the block below.
3. The overlap stays, the overhang falls away; a perfect drop keeps the full width.
4. The camera climbs, the next block slides faster.

## Controls

- **Touch / mouse:** tap or click anywhere to drop (the top-right 130 × 130 px corner is left to the
  pause button, `games/stack-tower/PlayScene.ts:86`).
- **Keyboard:** Space or Enter drops (key repeat ignored, `PlayScene.ts:90`); Esc or P pauses. On desktop
  the keys show as key caps in the menu's HOW TO PLAY card and along the bottom of the pause screen
  (`keyHelp`, `main.ts:31-34`), and once along the bottom when the first round starts (`showKeyHelp`,
  `PlayScene.ts:78`).
- A fresh block cannot be dropped for 0.35 s (`ARM_TIME`, `PlayScene.ts:17`), which stops double taps.

## Rules and mechanics

- **Blocks** are 56 px tall; the base plinth and the first block are 420 px wide (`START_W`, `MAX_W`).
- **Sliding:** the block moves between x = 360 ± 330 and bounces at those limits. It spawns on
  alternate sides (left on even floors, right on odd), just clear of the tower (`spawnNext`,
  `PlayScene.ts:113`).
- **Speed:** `min(860, 300 + 11 × floors) + 120 × late` px/s with
  `late = 1 − e^(−max(0, floors − 51) / 25)` (`PlayScene.ts:127`–`128`); from level 3 each block's speed
  is randomly ×0.85–1.18 so the rhythm cannot be memorised.
- **Drop** (`drop`, `PlayScene.ts:133`):
  - offset ≤ 9 px (`PERFECT`): a perfect drop. The block snaps onto the one below at full width and
    the streak grows. From the third perfect in a row (streak ≥ 3), each perfect also widens the block
    by 18 px (`GROW`) up to 420 px, with a "REGROW!" popup.
  - partial overlap: the streak resets, the new block is the overlap, the overhang tumbles away as a
    slice with a sword sound and a small shake.
  - no overlap: a miss (`miss`, `PlayScene.ts:226`). The block falls, the tower wobbles, −1 life.
- **Lives:** three (`MAX_LIVES`), never refilled during play.
- **Retry after a miss** (`retryFloor`, `PlayScene.ts:250`): the same floor again after 1.2 s. If the
  top block is narrower than 160 px (`MERCY_W`) it is rebuilt to 160 px first, so a retry is always
  fair.

## How a round ends

- **Loss:** the third complete miss: `this.endGame({ title: t('down'), delay: 1300 })` at
  `games/stack-tower/PlayScene.ts:243`. No `win`; the result screen's title is "TOWER DOWN!" /
  "KULE YIKILDI!".
- **Win:** none. The game is endless and only ends in the loss above (or by quitting from the pause
  menu, which shows no result screen).
- **Continue:** `ads: { continue }` is enabled (`games/stack-tower/main.ts:12`). On the result screen
  the player may watch a rewarded ad once per run (when the platform has ads on); `revive()`
  (`PlayScene.ts:275`) sets lives to 1, clears the streak and retries the same floor. No `double`.

## Progression and difficulty

- A new level every 10 floors (`FLOORS_PER_LEVEL`) with a banner, fanfare, white flash and a bonus.
- **Stage one:** the slide speed rises 11 px/s per floor up to 860 px/s at floor 51.
- **Stage two, from floor 52:** a slower rise toward a hard ceiling of 980 px/s (+5 px/s at floor 52,
  +76 at floor 76, +104 at floor 101), so the slider keeps speeding up every floor, as the guide says,
  without becoming impossible on a phone. Floors 1–51 are unchanged.
- Random per-block speed from level 3 (after floor 20).
- The perfect window stays 9 px on purpose (at 860–980 px/s a perfect is already a window of about
  ±10 ms); shrinking it would mostly take away the regrow, the only way back from a thin block.
- Width only shrinks by imprecision; the mercy rebuild after a miss keeps the game from becoming
  impossible.
- The sky fades from day blue through dusk to night over the first ~70 floors; stars fade in from
  floor 20 to 50.
- No difficulty option, nothing saved besides the best score.

## Scoring and records

- Each placed floor: 10 points.
- A perfect: 10 + 10 × min(streak, 10), so 20, 30 … up to 110 per floor (`PlayScene.ts:187`).
- Every 10th floor: 50 × the new level (100 at floor 10, 150 at floor 20 …, `PlayScene.ts:217`).
- The running total is the round's score (GHA_END and the best); higher is better. The HUD shows
  score, level, three lives and a big FLOOR chip.

## Modes

Solo only.

## Content

One endless tower; floor colours walk round the hue wheel. No handcrafted content.

## Session length

At 300–500 px/s a floor takes about 1–2 s including the camera move. A typical player loses three
blocks somewhere between floors 20 and 50 (where speed reaches 520–850 px/s and varies per block),
so a round lasts about 1–3 minutes.

## Presentation

Adaptive (`game.json` `"orientation": "adaptive"`): portrait 720×1280 on phones, landscape 1280×720 on
desktops and tablets (`isLandscape()`, decided once at boot).

- **The field is the same in both shapes** (`frame.ts`): a 720 px wide column, the width the game was
  tuned on. The slide limits (360 ± 330), the 420 px blocks, the speeds in px/s, the 9 px perfect
  window and the mercy rebuild are all measured in it. On a phone it fills the screen exactly as before
  (the phone screen, HUD and controls are unchanged). In landscape the main camera draws the same column
  at full size, centred on the screen (`framePlay`, `frame.ts:56`), and a second camera draws everything
  fixed to the screen (HUD, side panels, pause, key help) on top.
- **Why the shorter view is fair:** only the view's height changes (720 world px instead of 1280). The
  camera still holds the tower's top at 58% of the view (`PlayScene.ts:209`) and the ground, plinth,
  clouds, hint and level banner are placed from the view's height, so the sliding block's path, speed
  and timing are identical; the landscape view only shows fewer finished floors below the top (about 7
  instead of 13), which play never needs.
- **Landscape side panels** (`panels.ts`): the field's sky continues a shade darker on both sides,
  darkening and filling with stars as the tower climbs, a little town stands on the ground and sinks
  away with it as the camera climbs, and a column of rainbow blocks edges the field. The left panel
  holds the score chip and a LEVEL card (the level, ten pips for the floors of this level, the slider's
  speed bar, the rhythm: STEADY until level 3, RANDOM from it). The right panel holds the lives, a BEST
  chip and a STREAK card (the perfect streak, three pips to the regrow, the top block's width, the
  run's best streak). They only show what the run already does.
- **Menu:** the live backdrop fills the screen in both shapes (it centres on the screen's width).

**Menu** (`theme.ts`, `TOWER_THEME`): Russo One, a rainbow tower climbing a sunset sky. Every button is
one of the tower's blocks (dark frame, face, light top band, dark bottom band, as the Play scene draws
them): PLAY the coral of the first floors, the rest the violet of the floors near the stars; hover
glows white like a perfect drop's ring. The switches sit in a slot of night sky with stars, a run of
rainbow bricks frames the screen with a little three-block stack in each corner, the how-to is
written on a panel of the dusk-to-day sky with clouds, and a tower on a sunset disc, a block sliding
in and a trimmed slice falling, stands behind the logo. Pause and result screens wear the same card
and buttons. **Live backdrop** (`demo.ts`, `attractTower`): an attract mode with the Play scene's
blocks, colours, sky, stars, clouds and ground (`view.ts`), its slide speeds, 9 px perfect window,
regrowth and overhang slicing. A bot lets go a few px early or late most of the time (a trimmed slice
falls), lands a perfect now and then and rarely misses; after a miss or at 34 floors the tower fades
and a new one starts. The view climbs like the Play camera but keeps the top floor between the best
line and PLAY, where the menu leaves the sky open. It opens on a tower 9 floors high, never touches the
score, the best, the platform or the sound, sits at depth -100 and below under the theme's vignette
and stops with the menu.

**Play:** 2D, modern style, adaptive (the 720 px field framed in landscape, above). Everything is drawn in code (`view.ts`: blocks
with light and dark bevels, clouds, a star field, ground); no image assets. Juice: squash on landing,
dust bursts, falling slices, perfect rings, popups with the streak, rising pitch on perfect streaks,
shake and red flash on a miss, a white flash on level up. Sounds from `oga/junkala-sfx` (landings,
sword cut, coin, power-up, falling, explosion, fanfare). No platform character.

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/stack-tower/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
