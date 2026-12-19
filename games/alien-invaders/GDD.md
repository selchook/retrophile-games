---
slug: alien-invaders
title: { en: Alien Invaders, tr: Uzaylı İstilası }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The player loses the last life to bombs, or any alien marches down to the ship's line (instant loss).
won_flag: never
levels: endless
session: 3–8 min (a 40-alien fleet takes about 1–2 min to clear; most players lose three lives within 3–5 fleets)
score: Alien kills by row (50/25/15) times a level multiplier, plus 250 × level per cleared fleet, 5 per downed bomb and 100–300 per bounty ship (more the earlier it is hit).
issues: 0
---

# Alien Invaders — game design document

## Pitch

A fixed shooter with its own look: a 40-alien fleet marches side to side and steps down toward your
ship while dropping bombs. Hide behind crumbling hexagonal energy shields, shoot the fleet before it
lands, and snipe the bounty ship early for the biggest bonus.

## Goal

In one round: clear as many fleets (levels) as possible before losing three lives or being invaded.
Across rounds: beat the best score (Normal runs only; Easy runs are practice and do not count).

## Core loop

Slide under the fleet → fire one laser → duck under a shield while bombs fall → clear the fleet →
a new, faster fleet appears with fresh shields.

## Controls

- **Touch:** a floating joystick anywhere on the left half (push further to move faster) and the
  fire button on the right, the house FIRE icon (a crosshair on red; `Controls` with
  `joystick: true, buttons: ['A'], buttonIcons: { A: 'fire' }`, `games/alien-invaders/PlayScene.ts:84`). In landscape the fire button sits in the right
  panel under the BOUNTY board, outside the field.
- **Keyboard:** ← → or A / D move, Space / Z / Enter fire, Esc or P pauses. On desktop the keys
  are shown as key caps (`keyHelp` in `main.ts`): in the menu's HOW TO PLAY card, along the
  bottom of the pause screen and once over the first round (`showKeyHelp`, `PlayScene.ts:89`; in landscape under the right panel).
- **Gamepad:** house mapping (stick / d-pad move, A fires, Start pauses).

## Rules and mechanics

- **Field:** 720×1280 game units in both orientations (landscape frames the same field, see
  Presentation). Ship line at y 1110, shields at y 950, ground at y 1165
  (`field.ts:18`).
- **Ship:** moves at up to 480 px/s scaled by the stick or key axis (`PlayScene.ts:364`), clamped
  40 px from the edges. Only **one player shot** can be on screen at once, with a 0.12 s cooldown;
  the laser flies at 1050 px/s (`PlayScene.ts:226-232`).
- **Fleet:** 5 rows × 8 columns (`COLS = 8, ROWS = 5`), spaced 72 × 62 px. Top row is worth 50,
  the middle two 25, the bottom two 15 (`ROW_PTS`, `field.ts:15`). The fleet steps
  12 + min(6, level) px sideways per march step and drops 28 px and reverses when its outermost
  living alien would pass a wall (`PlayScene.ts:302-306`). Step interval is
  `(0.035 + 0.6 × alive/40) × speedUp × tune.march`, so a nearly empty fleet steps almost every
  frame; `speedUp = 1 − min(0.45, (level − 1) × 0.07) − 0.1 × late` (`PlayScene.ts:378-379`; `late` is
  the second-stage ramp below). The march plays the
  fleet's own four-step hop (low, high, middle, top; `MARCH_RATES`, `field.ts:20`).
- **Bombs:** dropped by the bottom-most alien of a random column every
  `(max(0.3, 1.25 − level × 0.1) − 0.08 × late) × (0.6–1.4)` s (`PlayScene.ts:384`). With probability
  `min(0.6, 0.15 + level × 0.07) + 0.15 × late` the shooter is the column nearest the player (aimed fire,
  `PlayScene.ts:334`). Bomb speed is `330 + min(10, level) × 25 + 80 × late` px/s (`PlayScene.ts:338`).
  A player shot can destroy a bomb for 5 points.
- **Shields** (`Bunker` in the code): 4 hexagonal energy cells, 15 × 10 cells of 8 px each, pointed
  at both ends, flat on top and below, no gap underneath (`shieldCells`, `art.ts:40`). A cell with an
  empty neighbour glows as rim, so every bite shows a bright edge. Shots erode a radius 1, bombs a
  radius 2 (70% chance per neighbour cell). Aliens that march into the shield band chew out every
  cell they overlap (`PlayScene.ts:310-320`; erosion `PlayScene.ts:163-189`). Shields are rebuilt
  every level.
- **Bounty ship:** appears every 15–25 s (first after 14–20 s) while at least 6 aliens are alive,
  crosses at y 135 at `170 + level × 10` px/s with a warbling alarm loop; a hit pays
  `100 + 50 × round(4 × share of its path still ahead)`: 300 as it enters, 100 as it leaves
  (`bountyValue`, `PlayScene.ts:346`; hit at `:409`, spawn at `:449`).
- **Getting hit:** a bomb on the ship costs one life, clears all bombs, freezes the fleet for 1.4 s,
  respawns the ship in the centre after 1.3 s with 1.5 s of blinking invulnerability
  (`PlayScene.ts:261-282`). A low-health alarm plays when one life remains.
- **Lives:** 3 in Normal, 5 in Easy (`TUNING`, `PlayScene.ts:23-26`).

## How a round ends

- **Loss, out of lives:** the last life is lost to a bomb → `this.endGame({ delay: 1200 })`
  (`games/alien-invaders/PlayScene.ts:269`). No `win`, no title: the result screen shows the
  default "GAME OVER" / "OYUN BİTTİ".
- **Loss, invaded:** any living alien's bottom reaches the ship line (`a.img.y + 20 >= PLAYER_Y − 24`)
  → `this.endGame({ title: t('invaded'), delay: 1200 })` (`games/alien-invaders/PlayScene.ts:294`,
  called from `:321`). Title "INVADED!" / "İSTİLA EDİLDİ!". Ends the run regardless of remaining lives.
- **Other:** quitting from the pause menu returns to the menu without a result.
- **Win:** none. The game is endless; `win: true` is never passed. Levels repeat forever.
- **Ads:** the definition has no `ads` block, so no rewarded continue and no 2× reward.

## Progression and difficulty

- Each cleared fleet starts the next level after 2.2 s with new shields and the fleet spawning
  28 px lower per level, capped at 6 steps (`PlayScene.ts:147`).
- The "difficulty level" `lvl = 1 + (level − 1) × ramp` drives march step size (cap at lvl 6),
  march speed-up (cap at lvl ≈ 7.4), bomb rate (floor 0.3 s at lvl ≈ 9.5), aimed-bomb chance
  (cap 60% at lvl 6.4), bomb speed (cap at lvl 10) and bounty ship speed (uncapped). This first stage is
  complete at lvl 10.
- **Second stage** past lvl 10: `late = 1 − e^(−(lvl − 10) / 12)` (`PlayScene.ts:134-136`) rises from 0
  toward 1 (0.39 at level 16, 0.63 at level 22, 0.86 at level 34 in Normal) and keeps pushing four
  knobs toward a hard ceiling: march speed-up 0.45 → 0.55 (step interval up to 18% shorter), bomb
  interval floor 0.3 → 0.22 s, aimed-bomb chance 60% → 75%, bomb speed 580 → 660 px/s. Step size
  and spawn height stay capped, so the fleet never starts closer than it does at level 7. Long runs
  keep getting harder while the growing score multiplier rewards them, but the ceiling keeps the
  game readable on a phone; levels 1–10 play exactly as before.
- **Easy / Normal** toggle on the menu (`difficulty: true` in `main.ts`). Easy: 5 lives,
  march 25% slower, bombs 40% rarer and 25% slower, ramp at half pace, and +1 life after every
  second cleared level up to 6 (`PlayScene.ts:251-255`).
- Nothing carries over between runs except the best score.

## Scoring and records

- Alien: row points (50 / 25 / 15) × `1 + floor((level − 1) / 3)` (×1 on levels 1–3, ×2 on 4–6,
  ×3 on 7–9 ..., `PlayScene.ts:236`).
- Level clear: 250 × level (`PlayScene.ts:247`).
- Downed bomb: 5. Bounty ship: 300, 250, 200, 150 or 100, falling as it crosses (the earlier the
  hit, the more it pays).
- The running score is the round score sent in GHA_END; higher is better. Easy runs do not set the
  best and are reported as Easy.

## Modes

Solo only, with Easy / Normal. No online or versus mode.

## Content

One fleet layout repeated every level (5 × 8, three Kenney alien types, two frames each) and one
shield shape. No handcrafted levels; the level number only changes speed, spawn height and the
score multiplier.

## Session length

The first fleet starts with a 0.6 s+ step interval and takes roughly 1–2 minutes to clear. With three
lives and aimed bombs ramping up, an average player lasts about 3–5 fleets: 3–8 minutes.

## Presentation

2D, retro style (the "retro" genre: pixel fonts and CRT overlay). Kenney `space-shooter` ship,
lasers, enemies and star field, Kenney `alien-ufo` for the bounty ship; a `BankedShip` that tilts
with engine flames and a trail. Juice: particle bursts on every kill and shield chip, screen shake
and red flash on hits, level banners. Sounds are Juhani Junkala's `oga/junkala-sfx` (lasers,
explosions, coins, fanfare, alarms) plus a Kenney `sfx-digital` tone for the march. Does not use the
player's platform character. Since 1.4.2 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/alien-invaders/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

The playfield (fleet grid and sprites, shield cells and drawing, stars, ground line, the ship) lives
in `field.ts` and is shared by the Play scene and the menu. The game's own pixel art (the watcher,
the crystal moth, the bounty ship and the shield) is in `art.ts`; none of it reproduces another
game's sprites, and the in-play aliens are Kenney art.

- **Orientation:** adaptive (`frame.ts`). The fleet's width, the march walls, the shield row and
  the bomb fall times are tuned for the tall field, so the field keeps its 720×1280 world in both
  shapes and only its framing changes:
  - **Portrait (phones):** the field is the screen, exactly as before; score, level flag and lives
    chips along the top, the fire button bottom right.
  - **Landscape (desktops, tablets):** the main camera shows the whole field at 0.5625 in a 405 px
    column in the middle of the 1280×720 screen (`FieldFrame`), and a second, unzoomed camera draws
    the screen-fixed pieces. Beside the field the cabinet (`sides.ts`, painted once in the theme's
    look): the alien marquee down both field edges and a CRT panel on each side. The left one
    holds the score chip, a LEVEL chip, the emblem and a shield row; the right one the lives chip,
    the BOUNTY board (a 2 × 2 grid of tiles: the top, middle and bottom rows' alien at this level's
    points, and the bounty ship's 100-300, `showLevel`) and, on touch screens, the fire button in
    its well (a shield row otherwise). The screen flash stays on the field (`fieldFlash`); sounds pan by the field's place
    on the screen.
  The march walls, speeds, bomb timing, reach and hit boxes are the same numbers in both shapes.
- **Menu theme** (`theme.ts`, `menuTheme` in `main.ts`): an arcade cabinet in attract mode. Press
  Start 2P (with the house's full-height Turkish İ, Ö, Ü), a phosphor-green pixel logo over an emblem
  of the game's one-eyed watcher above a hexagonal energy shield, hit by the laser base's shot; chunky cabinet keys with
  stepped pixel corners, hard bevels and scan lines (PLAY green, the rest violet, gold hover rim,
  green rim on the chosen switch segment); a marquee of the game's own marching pixel aliens (the one-eyed
  watcher, its pupil darting, and the crystal moth, its wings beating; `art.ts`) in the fleet's row
  colours with the ringed bounty ship in each corner; the how-to on a CRT screen in its bezel. The pause and
  result screens wear the same card and border; the HUD chips are little cabinet screens with a
  phosphor line.
- **Live backdrop** (`demo.ts`, `menuDecor`): the attract mode. A real fleet marches on the real
  playfield with the Play scene's march, bomb and shield rules, and a bot slides the laser base
  under the nearest bottom alien, sidesteps most of the bombs it sees and fires (and shoots the
  bounty ship when it crosses). It opens mid-level (a thinned fleet some steps down, chipped
  shields) and quietly deals a new fleet when the fleet is cleared, lands or the bot loses three
  ships. No sound, score, best or platform calls; everything sits at depth −110 to −95, under the
  menu's vignette, and stops with the menu. Landscape frames it like the Play scene (`menuFrame` in
  `frame.ts`: a field camera drawn before the menu's), with the sky and the alien marquee beside
  it and no panels.

## Open questions and issues

None found.
