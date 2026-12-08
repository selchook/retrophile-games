---
slug: bomb-maze
title: { en: Bomb Maze, tr: Bomba Labirenti }
engine: phaser
orientation: portrait
structure: levels
modes: [solo]
win: none
ends_when: The player loses the last of three lives to a blast (their own or a bot's).
won_flag: never
levels: endless
session: 4–8 min (three lives, about 1–2 min per level, most runs end on level 3–5)
score: 10 per crate and 25 per power-up, 200 × level per bot caught in the player's fire, 500 × level per cleared level.
issues: 0
---

# Bomb Maze — game design document

## Pitch

A Bomberman-style maze duel: walk a grid of pillars and crates, drop bombs that blast in a cross,
grow your bomb count, range and speed from the crates, and blow up the computer bombers hunting
you. Every level sends one more, smarter bot.

## Goal

Clear each level by eliminating every bot, and go as many levels deep as possible on three lives.
Over many rounds: a higher best score.

## Core loop

1. Walk the corridors and drop a bomb next to crates or in a bot's line.
2. Step around a corner before the 2.3 s fuse runs out.
3. Collect the power-ups the broken crates leave.
4. When the last bot is gone, bank the level bonus and start a fresh, denser maze with more bots.

## Controls

- **Touch:** the house floating stick on the left half walks (via `StickDir`, with dead zone and axis
  lock); the round bomb button on the right (the house `bomb` icon through `buttonIcons`, no word; 70%
  opaque at rest, solid while held) drops a bomb (`PlayScene.ts:81-83`). A "Touch and drag: walk"
  hint sits near the stick (`PlayScene.ts:85-88`).
- **Keyboard:** arrow keys or W A S D walk; Space, Z or Enter drops a bomb; Esc or P pauses. The keys
  are listed as key caps (`keyHelp`, `main.ts:37-41`) in the menu's HOW TO PLAY card and the pause
  strip, and shown once along the bottom at the first round on a desktop (`showKeyHelp`,
  `PlayScene.ts:90`).
- **Gamepad:** the house mapping (stick / d-pad walk, A bombs, Start pauses).

## Rules and mechanics

- **Arena:** 13 × 15 cells of 52 px (`view.ts:10-11`, `art.ts:3`). The border and every
  even/even cell are indestructible pillars. Other cells are crates with probability
  `min(0.78, 0.6 + 0.03 × level)` (`PlayScene.ts:119`), except the spawn cells and their four
  neighbours.
- **Player:** starts at cell (1,1) as the character chosen on ayvago.com. Grid movement, can reverse
  mid-step. Starts with 1 bomb, range 2 and speed 3.6 cells/s (`PlayScene.ts:58-60`).
  1.5 s invulnerability at level start, 2.5 s after a respawn.
- **Bombs:** fuse 2.3 s, flame lasts 0.5 s (`view.ts:14-15`). The blast runs in four directions
  up to the range, stopped by pillars, by the first crate (which breaks) and by another bomb (which
  detonates at once: chain reaction). Bombs block movement for everyone. A blast also destroys any
  power-up lying in its path. The last 0.7 s the bomb flashes red.
- **Power-ups:** each broken crate drops one with chance 0.32, weighted range 2 : bomb 2 : speed 1
  (`PlayScene.ts:308-309`). RANGE+ (+1, max 7), BOMB+ (+1, max 6), SPEED+ (+0.5 cells/s, max 6.1)
  (`PlayScene.ts:232-234`). They persist for the whole run, also across lost lives and levels.
- **Bots:** the other platform characters, one per spawn corner/side. Count `min(6, 1 + level)`.
  Per level: speed `min(4.6, 2.5 + 0.25 × (level − 1))`, range `min(4, 1 + ceil(level / 2))`,
  bombs `min(3, 1 + floor((level − 1) / 2))` (`PlayScene.ts:137-142`). They wait 1.2 s at the start.
- **Bot AI** (`PlayScene.ts:335-378`, with the danger map, blast shapes and search in `brain.ts`): a danger map that predicts every blast including chains.
  Each think tick (`max(0.04, 0.42 − 0.06 × (level − 1))` s, jittered) a bot (1) flees any cell
  in a blast, (2) drops a bomb if the player is in its line (chance `min(0.95, 0.45 + 0.1 × level)`)
  or a crate is adjacent (40%), but only when an escape route exists, (3) hunts the player
  (chance `min(0.95, 0.35 + 0.12 × (level − 1))`), else heads for crates, else wanders.
  Bots die in any blast, including their own and each other's.
- **Lives:** 3. Respawn 1.6 s after a death on the first safe starting cell; the player's placed
  bombs counter resets.

## How a round ends

- **Loss:** the player is hit by flame with no lives left: `endGame({ title: t('gameOver'), delay: 1300 })`
  at `games/bomb-maze/PlayScene.ts:395`. No `win`, so `win = false`; the result screen shows
  "GAME OVER" / "OYUN BİTTİ".
- **Win:** none. Clearing a level (`PlayScene.ts:402`, `PlayScene.ts:418` → `levelClear()` at
  `PlayScene.ts:421`) shows "LEVEL CLEAR!" and builds the next level after 2.2 s. The levels never
  run out, so the game is endless and the result screen never gets `win: true`.
- **Other:** quitting from the pause menu returns to the menu without a result screen.

Rewarded ads: the definition (`main.ts`) has no `ads` option, so no continue and no 2× offer.

## Progression and difficulty

Within a run every level adds one bot (2 on level 1, capped at 6 from level 5), raises crate
density (cap 0.78 from level 6), and makes the bots faster (cap at level 9), longer-ranged
(cap 4 at level 5), carry more bombs (cap 3 at level 5), think faster (floor 0.04 s from about
level 7), and hunt and bomb more eagerly (caps at levels 5–6). From level 9 on, levels are the same
difficulty apart from the random maze. The player's power-ups grow with crates broken, which is the
counterweight. No menu difficulty option, no saved progress between runs.

## Scoring and records

- Crate broken by the player's bomb: 10 (`PlayScene.ts:307`).
- Power-up collected: 25 (`PlayScene.ts:239`).
- Bot killed by flame whose last owner on that cell is the player: 200 × level (`PlayScene.ts:400`).
  Bots blown up by bots score nothing.
- Level cleared: 500 × level (`PlayScene.ts:423`).

The running total is the round's score, higher is better, sent in GHA_END and kept as the best.

## Modes

Solo against computer bots only. No online mode, no difficulty toggle.

## Content

One generated layout rule: a fixed pillar grid plus randomly placed crates each level. Bot spawn
points are fixed (`view.ts:19`). The rules are in `PlayScene.ts`; the maze's layout and its pieces
(floor, pillars, crates, bombs, flames, power-ups, actors) in `view.ts`, the bots' danger map and
search in `brain.ts`, both shared with the menu's attract mode (`demo.ts`); textures for floor,
fire and power-up icons are drawn in `art.ts`; characters are loaded in `cast.ts`.

## Session length

Level 1 (two bots, sparse maze) takes about a minute; each later level 1–2 min as bots multiply.
With three lives and a lethal own-bomb rule, a typical player reaches level 3–5: about 4–8 minutes.

## Presentation

2D top-down, modern style, portrait 720 × 1280 (fixed: a real-time action game whose 13 × 15
maze fills the tall frame, with the touch stick and bomb button in the band under it; in landscape
the maze would have to shrink under the HUD rows). Kenney platformer tiles (grey brick pillars,
double crate, bomb) and the platform characters (front, walk, hit poses) for the player and the
bots; a yellow triangle marks the player. Juice: crate pop-in, fuse sparks, flame tiles, bursts,
screen shake and red flash on death, chip pulse on pickups. Audio: Kenney impact sounds, Junkala
explosions, power-up, death scream and fanfare.

- **Menu theme** (`theme.ts`, `main.ts:35`): a fuse-lit stone maze. Bungee capitals in flame
  colours over the emblem (a lit bomb on the blast's flame cross); buttons are chunky tiles with an
  ink outline and a hard bevel (PLAY red-hot with a lit bomb at its end, the rest the crates' wood
  with their corner braces); the switches run in a dark corridor of checkered grass; a wall of the
  grey stone pillars with a crate every few blocks frames the screen with a lit bomb in each
  corner; the how-to sits on a dark slab in a stone rim. The pause and result screens and the HUD
  chips (dark slabs in a stone rim) wear the same look.
- **Live backdrop** (`demo.ts`, `main.ts:33`): an attract mode. Four bombers (the player's
  character and three bots) fight it out in a real maze drawn by the Play scene's own pieces
  (`view.ts`) where it puts them, steered by the bots' own brain (`brain.ts`) with the nearest
  rival in place of the player. It opens mid-round (about half the crates gone, power-ups lying
  about) and deals a new maze quietly when one bomber is left (or after 70 s). No sound, score or
  platform calls; it sits under the menu's vignette and stops with the menu.

## Open questions and issues

None found.
