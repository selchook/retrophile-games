---
slug: bug-blaster
title: { en: Bug Blaster, tr: Böcek Avcısı }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The player loses the last life to a centipede segment, the spider or a flea.
won_flag: never
levels: endless
session: 3–8 min (a wave takes 30–60 s; three lives plus an extra life every 6,000 points)
score: 100 per head, 10 per segment, 200 per flea, 300–900 per spider, 1 per mushroom, 5 per repaired mushroom, 50 × wave per cleared wave.
issues: 0
---

# Bug Blaster — game design document

## Pitch

A Centipede-style shooter: a centipede snakes down through a mushroom field toward your bug wand.
Every hit splits it into two centipedes and leaves a mushroom behind, while a spider and fleas raid
your strip at the bottom.

## Goal

In one round: clear as many waves as possible before the three lives run out. Across rounds: beat the
best score (Normal runs only).

## Core loop

Move around the bottom strip → the wand auto-fires one bolt at a time → cut the centipede into pieces
and pick off the heads → dodge or shoot the spider and fleas → a new, longer centipede enters.

## Controls

- **Touch:** a floating joystick that appears wherever the player touches (anywhere on screen,
  `Controls({ joystick: true })`, `games/bug-blaster/PlayScene.ts:69`). No buttons: firing is
  automatic.
- **Keyboard:** arrow keys or W A S D move in all four directions; Esc or P pauses. On desktop the
  keys are drawn as key caps (`keyHelp` in `main.ts`) on the menu's how-to card and the pause strip,
  and along the bottom of the first round (`showKeyHelp`, `PlayScene.ts:73`; in landscape under the right panel).
- **Gamepad:** house mapping (stick / d-pad move).

## Rules and mechanics

- **Field:** an 18 × 31 grid of 40 px cells on a 720×1280 field, the same in both orientations. The playfield starts at
  row 3; the player zone is rows 25–30, the bottom six rows (`field.ts:7-11`). The wand moves
  freely (560 px/s) inside the zone and is blocked by mushrooms (`field.ts:164-184`, `PlayScene.ts:282`).
- **Auto-fire:** one bolt on screen at a time, 0.07 s between bolts, 1700 px/s, swept in 14 px steps
  so it cannot skip a target (`PlayScene.ts:284-292, 356-398`).
- **Mushrooms:** 42 random mushrooms in the field and up to 5 in the player zone at the start (none in
  the four centre columns, `PlayScene.ts:60-64`). Each takes 4 hits and shows its damage.
- **Centipede:** steps one cell per grid tick (0.1 s at wave 1) and is drawn smoothly between ticks.
  It moves sideways until a wall or mushroom blocks it, then drops a row and reverses; at the bottom
  row it turns and climbs back up to the top of the zone, bouncing inside the zone from then on
  (`field.ts:125-146`). A hit segment becomes a mushroom and the body behind it becomes a new
  centipede with its own head (`PlayScene.ts:175-194`).
- **Length:** `min(16, 9 + wave)` segments (10 on wave 1). From wave 3, `min(4, floor((wave − 1)/2))`
  extra single heads join (`PlayScene.ts:153-159`).
- **Zone reinforcements:** while any centipede is in the player zone, a new single head crawls in
  from a side every `max(3, 7 − 0.4 × wave)` s (`PlayScene.ts:294-305`).
- **Spider:** first after 6 s, then 3–7 s after the last one leaves. It zigzags through the zone
  and the three rows above it at `120 + min(10, wave) × 12` px/s, changes vertical speed at random
  and eats mushrooms it crosses. Killed by one bolt: 900 points within 120 px of the wand, 600
  within 240 px, otherwise 300 (`PlayScene.ts:249-268, 307-325`).
- **Flea:** from wave 2, when fewer than `3 + wave` mushrooms remain in the zone, a flea may drop
  straight down at `420 + 20 × wave` px/s, planting a mushroom in 28% of the rows it passes. It takes
  two hits; the first speeds it up 1.8× (`PlayScene.ts:327-348, 379-389`).
- **Death:** touching a centipede segment (in or one row above the zone), the spider or a flea costs a
  life. All bugs are cleared, damaged mushrooms are repaired one by one (+5 each), a landing spot is
  cleared, and the wave restarts with a whole new centipede (`PlayScene.ts:204-247`).
- **Lives:** 3 in Normal, 5 in Easy; an extra life every 6,000 points (4,000 in Easy),
  `PlayScene.ts:128-137`.

## How a round ends

- **Loss:** the last life is lost → `this.endGame({ delay: 900 })`
  (`games/bug-blaster/PlayScene.ts:215`). Default title "GAME OVER" / "OYUN BİTTİ".
- **Other:** quitting from the pause menu returns to the menu without a result.
- **Win:** none. Waves continue forever; `win: true` is never passed.
- **Ads:** no `ads` block in `main.ts`: no rewarded continue, no 2× reward.

## Progression and difficulty

- A cleared wave pays 50 × wave and starts the next wave 0.6 s later in a new colour palette (six
  palettes cycle, `field.ts:13-20`, `PlayScene.ts:196-202`).
- Difficulty scales with `lvl = 1 + (wave − 1) × ramp`: step time `max(0.05, 0.1 − 0.006 × (lvl − 1))`
  (floor at wave ~9), length (cap 16 at wave 7), extra heads (cap 4 at wave 9), spider speed (cap at
  wave 10), flea speed and threshold (uncapped), zone reinforcement interval (floor 3 s at wave 10).
- **Easy / Normal** (`difficulty: true`): Easy has 5 lives, an extra life every 4,000, a 30% slower
  step, 25% slower spider and flea, and a ramp at half pace (`PlayScene.ts:15-18`).
- Nothing persists between runs except the best score.

## Scoring and records

Head 100, segment 10, flea 200, spider 300 / 600 / 900 by distance, mushroom destroyed by the player 1,
repaired mushroom after a death 5, wave clear 50 × wave. The running score is the round score sent in
GHA_END; higher is better; Easy runs do not set the best.

## Modes

Solo only, Easy / Normal.

## Content

No handcrafted levels: a random mushroom field per run that the centipede, fleas and spider keep
changing. All sprites (segments, mushrooms in four damage states, spider, flea, wand, bolt) are drawn
in code by `makeTextures` (`field.ts:32-103`).

## Session length

A wave takes roughly 30–60 s; an average player reaches wave 4–8 and earns one or two extra lives, so a
round lasts about 3–8 minutes.

## Presentation

2D, retro style (pixel fonts, CRT overlay), all art generated in code on a dark grid, six neon
palettes. Juice: bursts on every hit, shake on head kills and deaths, red flash on death, an
ascending repair chime. Sounds from `oga/junkala-sfx` (lasers, hits, impacts, alien screams, fanfare,
power-up). No platform character.

- **Orientation:** adaptive (`frame.ts`). The 18 × 31 grid, the six-row player zone, the
  centipede's step pace and the spider's and fleas' reach are tuned for the tall field, so the
  field keeps its 720×1280 world in both shapes and only its framing changes:
  - **Portrait (phones):** the field is the screen, exactly as before; score, wave and lives chips
    in the band above the grid.
  - **Landscape (desktops, tablets):** the main camera shows the field from y 96 (the flea's drop
    point, just above the grid) to y 1256 (`REGION`: the empty HUD band and bottom strip are left
    out) at 0.62 in a column in the middle of the 1280×720 screen (`FieldFrame`), and a second,
    unzoomed camera draws the screen-fixed pieces. Beside the field the night garden (`sides.ts`,
    painted once in the theme's look): the soil strip with grass tufts down both field edges and a
    grid panel in a violet bezel on each side. The left one holds the score chip, a WAVE chip, the
    centipede emblem and a row of mushrooms in the six wave colours; the right one the lives chip
    and a points table (head 100, segment 10, spider 300–900, flea 200, mushroom 1) whose creatures
    wear the current wave's colours, the spider at its foot. The touch stick works anywhere, the
    side panels included. The screen flash stays on the field (`fieldFlash`); sounds pan by the
    field's place on the screen.
  Speeds, step pace, reach and hit boxes are the same numbers in both shapes.
- **Menu theme** (`theme.ts`, `menuTheme` in `main.ts`): a night-garden arcade cabinet in Press
  Start 2P. A lime pixel logo with a pink rim over the pixel centipede curling round a red
  mushroom; buttons are mushroom caps (a pixel dome, cream spots, a cream rim over dark gills; PLAY
  red, the rest the spider's violet); a strip of night soil with grass tufts and little mushrooms
  in the six wave colours round the screen, the pixel spider in the corners; the how-to on a piece
  of the grid with the lit player zone at its foot. The pause and result screens and the HUD chips
  wear the same look.
- **Menu backdrop** (`demo.ts`, `menuDecor`): an attract mode. The real field (`field.ts`, shared
  with the Play scene: grid, sprites, palettes, the centipede's grid walk, the wand's movement)
  plays a wave 1–3 already under way; a bot moves the wand under the lowest centipede and away
  from the spider, fleas and segments in its row, and firing is automatic as in play. Cleared
  waves move on in the next palette; after three lost wands, or past wave 7, it starts over
  quietly. The demo wand and spider keep to the zone's upper rows, clear of the menu's bottom row.
  No sound, score, best or platform calls; everything sits below the menu's vignette and stops with
  the menu. Landscape frames it like the Play scene (`menuFrame` in `frame.ts`: a field camera
  drawn before the menu's), with the night soil and its strips beside it and no panels.

Since 1.3.2 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/bug-blaster/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
