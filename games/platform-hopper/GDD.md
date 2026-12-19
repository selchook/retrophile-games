---
slug: platform-hopper
title: { en: Platform Hopper, tr: Platform Zıpzıp }
engine: phaser
orientation: landscape
structure: levels
modes: [solo]
win: Clear all 10 levels (collect every gem, then touch the flag) before losing the third life.
ends_when: Level 10's flag is reached (win), or the third life is lost to a hazard, an enemy or a fall (loss).
won_flag: sometimes
levels: 10
session: 4–8 min (10 single-screen levels of 20–40 s plus banners; failed runs end sooner)
score: 100 per gem, 100 × stomp chain per stomp, 300 + 10 per second under 60 s per level, 1000 per life left at the end.
issues: 0
---

# Platform Hopper — game design document

## Pitch

A compact single-screen platformer of ten handmade levels, played by the character you picked on
ayvago.com: grab every gem, then touch the flag; stomp slimes, snails, flies and bees, dodge saws,
spikes and lava.

## Goal

Clear all ten levels with three lives for the whole game. Over many rounds: finish faster and with
more lives left for a higher best score.

## Core loop

1. Level banner (LEVEL n/10, "Collect every gem, then run to the flag!"); control returns after 0.7 s.
2. Run and jump across ledges collecting gems, stomping enemies.
3. Last gem raises the flag ("FLAG IS UP!").
4. Touch the flag: LEVEL CLEAR!, time bonus, next level after 1.7 s.

## Controls

- **Touch:** `Controls` with a floating stick on the left half (analog: a small push walks, a full
  push runs) and the jump button on the right, the house `jump` icon (an up arrow on a blue disc, 70%
  opaque at rest, solid while held; `buttonIcons: { A: 'jump' }`, `PlayScene.ts:73`); hold it for height.
- **Keyboard:** ← → / A D run; Space, Z, Enter, ↑ or W jump (held jump = higher, `PlayScene.ts:281`).
  Esc or P pauses. The keys are listed as key caps (`keyHelp`, `main.ts:53-57`) in the menu's HOW TO
  PLAY card and the pause strip, and along the bottom of the first level on a desktop
  (`showKeyHelp`, `PlayScene.ts:78`).
- **Gamepad:** house mapping (stick / D-pad run, A jumps).
- Pushing the stick up does not jump.

## Rules and mechanics

- **Physics** (`view.ts:10`): run speed 300 px/s with 2400 px/s² acceleration (70 % in the air),
  gravity 1800, jump −800 px/s, cut to −320 when jump is released early, spring −1290 (not cut),
  0.1 s coyote time, 0.13 s jump buffer.
- **Tiles:** 20 × 11 grid of 64 px tiles (`levels.ts`): ground, one-way platforms (jump through
  from below), spikes, lava, springs, gems, flag, start, and a 3-tile moving platform that slides 8
  tiles right and back at 110 px/s.
- **Enemies** (`spawnEnemy()`, `PlayScene.ts:159`; speeds `view.ts:21`):
  - slime (70 px/s) and snail (40 px/s) walk and turn at walls and ledges;
  - saw (140 px/s) patrols the same way, spins and cannot be stomped;
  - fly (120 px/s) flies ±4 tiles horizontally with a bob;
  - bee hovers up and down about 1.6 tiles.
- **Stomp:** landing on an enemy (falling > 50 px/s, feet within 22 px of its top) kills it and
  bounces the hero (−720 with jump held, −480 without); stomps chain until the hero touches the
  ground. Any other enemy contact kills the hero.
- **Death:** spikes, lava, a saw, a side hit, or falling below the screen. One life lost; the level
  reloads with all gems and enemies back (score already earned is kept).
- **Lives:** 3 for the whole game, never restored.
- **Flag:** only counts once every gem of the level is taken.

## How a round ends

- **Win:** the flag of level 10 is touched → `winLevel()` adds `lives × 1000` and calls
  `endGame({ win: true, delay: 300 })` at `games/platform-hopper/PlayScene.ts:255`. The result screen
  shows **YOU WIN!** / **KAZANDIN!**. Reachable: every level is clearable; the player must clear all
  ten levels while losing at most two lives.
- **Loss:** the third life is lost → `die()` calls `endGame({ delay: 0 })` at
  `games/platform-hopper/PlayScene.ts:233` after the 1.3 s fall animation. No title: **GAME OVER** /
  **OYUN BİTTİ**.
- **Other:** Retry / Menu from the pause overlay abandon the run without GHA_END. No time limit.
- **Ads:** `main.ts` has no `ads` block: no continue, no 2× reward.

## Progression and difficulty

Ten handmade levels, each introducing one idea (`levels.ts`): 1 first steps (no enemies), 2 spike
pits, 3 climb (jump-through platforms, a fly), 4 spring, 5 lava, 6 saw mill, 7 bee tower, 8 moving
platform over a 13-tile lava pit, 9 snail castle, 10 the gauntlet (spikes, lava, slime, saw, fly,
bee). The background changes every 3 levels (grass, land, shroom, desert). Nothing is saved between
runs except the best score; there is no Easy / Normal switch and no level select.

## Scoring and records

- Gem 100; stomp `100 × chain` (100, 200, 300 … in one airborne chain).
- Level clear `300 + 10 × max(0, round(60 − seconds on the level))` (`PlayScene.ts:243`).
- End bonus `1000 × lives left` on finishing level 10 (`PlayScene.ts:254`).
- The total is the GHA_END score and the best; higher is better. A won run always outscores a lost
  run that reached the same level, because of the end bonus.

## Modes

Solo only.

## Content

10 handcrafted ASCII levels in `games/platform-hopper/levels.ts` (20 × 11 tiles each), 2–4 gems per
level, Kenney Platformer art.

## Session length

About 4–8 minutes for a full run: each level takes 15–40 s plus about 3.4 s of banners, plus 1.3 s
per death. A failed run usually ends between levels 6 and 10, after 2–5 minutes.

## Presentation

Since 1.1.4 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/platform-hopper/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

2D modern style with Kenney Platformer Pack tiles, items, enemies and backgrounds. The hero is the
player's platform character (`loadCharacter`, poses stand / walk1 / walk2 / jump / hit), sized and
boxed like the original alien (`hero.ts`). Juice: dust bursts on jump and landing, gem bursts with a
rising pitch, flag pop, stomp shake and squash, red flash and fall-off spin on death, confetti and a
jingle on level clear. Sounds from `oga/junkala-sfx` and a Kenney jingle.

**Menu (1.1).** A themed menu (`theme.ts`, `main.ts:51`): a sunny meadow from the game's own tiles,
in Grandstander. PLAY is a cut blue gem (facets round a smooth table, a sparkle), the other buttons
are blocks of the levels' ground (a scalloped grass cap over zigzag dirt), hover glows in gem gold; a
strip of grass-topped ground runs round the screen with a gem in each corner, the how-to hangs on a
wooden signboard and the logo's emblem is the raised flag on a grass block with gems round it and a
slime. The pause and result screens wear the same signboard and blocks. Behind the menu runs an
attract mode (`demo.ts`, `main.ts:49`): a bot plays the real levels in turn from a random one (the
tiles, hazards, springs, gems, flag, moving platform and enemies drawn by `view.ts` at the Play
scene's places, lifted 128 px: the two empty rows under the HUD go off the top, so the ground shows
above the how-to card). It moves by the Play scene's numbers (run, acceleration, jump and cut, coyote
time, jump buffer, springs, stomps, the enemies' patrols) in a light fixed-step simulation of the
level's cells, no physics world, and searches it ahead (0.15 s moves, at most 10 ms a search) for a
route to the nearest gem that ends standing, then to the raised flag. It plays no sound, never
touches the score, the best or the platform, goes on to the next level after a clear or a fall and
stops with the menu. The level drawing, the enemies' textures and speeds and the movement numbers
live in `view.ts`, shared by both.

**Orientation.** Landscape only: every level is a hand-made 20 × 11 tile screen sized for the
1280×720 frame, with jumps and gaps tuned to it.

## Open questions and issues

None found. (The fly's animation and stomp textures in `main.ts:31` look swapped by name —
`e-fly-2` loads `fly_dead.png`, `e-fly-dead` loads `fly_move.png` — but the Kenney files themselves are
mislabelled: `fly_move.png` is the one with the X eye, so the game shows the right images.)
