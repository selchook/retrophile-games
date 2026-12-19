---
slug: maze-muncher
title: { en: Maze Muncher, tr: Labirent Yiyici }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: A cave creature catches the digger robot when no lives are left (3 lives, +1 at 10,000 points).
won_flag: never
levels: endless (one mine, refilled with ore every level)
session: 5–10 min (about 1.5–2 min per mine, most runs end on level 3–6)
score: Ore 10, glow crystals 50, creatures 200–1,600 per scare, finds 100–5,000, 250 × level per cleared mine.
issues: 0
---

# Maze Muncher — game design document

## Pitch

A maze chase in a mine: steer a little digger robot through timbered tunnels collecting every ore
crystal while four cave creatures with different hunting minds close in, then flare a glow crystal
and turn the hunt around.

## Goal

Clear the mine of all 146 ore crystals and 4 glow crystals, again and again as the creatures speed
up. Over many rounds: a higher best score.

## Core loop

1. Steer through the tunnels collecting ore; queue the next turn before a junction.
2. Read the four creatures and avoid being cornered.
3. Collect a glow crystal: the creatures curl up into stone; bump them for the doubling chain.
4. Grab the bonus find when it appears; clear the mine, next level is faster.

## Controls

- **Touch:** the house floating stick anywhere on screen; the held direction waits as the next turn
  (`PlayScene.ts:146-168`). A "Touch and drag to steer" hint shows on touch devices (under the mine
  in portrait, in the left side panel in landscape).
- **Keyboard:** arrow keys or W A S D. The opposite direction reverses at once, even mid-tunnel
  (`PlayScene.ts:170-175`). Esc or P pauses. Desktop shows the keys as key caps (`keyHelp` in
  `main.ts`): in the menu's HOW TO PLAY card, along the bottom of the pause screen and once over the
  first round (`showKeyHelp`).
- **Gamepad:** house mapping (d-pad / stick).

## Rules and mechanics

- **Mine:** one handmade 19 × 21 board of its own (`MAZE`, `maze.ts:24-46`; version 1.3), 36 px
  tiles in portrait and 30 px in landscape (`setLayout()`, `maze.ts:73`; every speed is in tiles per
  second, so the tile size does not change the difficulty). It is no mirror image: a half turn about
  the centre maps every tunnel onto another, so the two halves play alike without looking alike.
  - **Den:** a lift cage off centre on the left (creatures inside at (3–5, 9)), behind a striped gate
    at (4, 8) the robot cannot pass; the creatures come out at (4, 7), a crossing with ways left,
    right and up (`DOOR`, `OUTSIDE`, `HOUSE_Y`, `HOMES`, `maze.ts:51-52`). Its twin bottom right is a
    solid rock pillar.
  - **Shafts:** three timbered shafts drop through the middle (columns 7, 9 and 11), joined by short
    drifts; the bonus find appears at (9, 10), where the middle shaft meets the centre drift
    (`FIND_CELL`, `maze.ts:55`).
  - **Rails:** two short wrap-around rail tunnels, rows 4 and 16 (`TUNNEL_ROWS`, `maze.ts:49`): the
    rail tiles (`=`) are columns 0–3 and 15–18 of those rows, and a creature moving along them
    crawls at 3 tiles/s (`onRails()`, `maze.ts:373`).
  - **Numbers:** 146 ore chips and 4 glow crystals, one per quarter, at (5, 1), (17, 6), (1, 14) and
    (13, 19); 169 open tiles, 18 independent loops, no dead ends; the robot starts 16 steps from the
    den's exit (1.2's board: 146 chips, 4 crystals, 21 loops, 14 steps, one rail tunnel on row 9).
- **Digger robot:** starts at (14, 13) under the rock pillar (`START`, `maze.ts:54`); speed
  `min(8.4, 6 + 0.3 × (level − 1))` tiles/s, +0.4 while the creatures panic (`PlayScene.ts:226`).
  Lives: 3, plus one extra life once at 10,000 points (`PlayScene.ts:269`).
- **Creatures** (`PlayScene.ts:196-246`, targets in `creatureTarget()`, `maze.ts:412`), each with its
  own target rule:
  - Bat (violet): targets the robot; starts outside the den. With fewer than 20 crystals left it
    never scatters and is 10% faster.
  - Spider (lime): four tiles ahead of the robot's facing.
  - Beetle (cobalt): the point mirrored through two tiles ahead of the robot from the bat's position.
  - Worm (pale): chases while more than 6 tiles away, else heads for its corner.
  - Release from the den after 0 s (the bat is outside), 1 s, `max(1.5, 5 − 0.5 × level)` s and
    `max(2.5, 9 − level)` s.
  - Speed `min(8.6, 5.5 + 0.38 × (level − 1))` tiles/s; 3 on the rails and in the den; a stunned
    pebble rolls home at 13.
  - Scatter/chase schedule in seconds: level 1 `[7,20,7,20,5,20,5]`, levels 2–4 `[7,20,7,20,5,40,1]`,
    level 5+ `[5,20,5,20,5,40,1]`, then chase forever. Every switch reverses the creatures. The timer
    pauses while they panic.
- **Glow crystal:** the creatures curl up into grey stone balls for `max(1.5, 7 − 0.7 × level)` s
  (6.3 s on level 1, 1.5 s from level 8) (`PlayScene.ts:263`), reverse, wander randomly and slow to
  `3.4 + 0.05 × level`. In the last 2 s they flash back to their own colours (waking). A curled
  creature bumped is stunned: a pebble with dizzy stars rolls back to the den and it comes out
  normal.
- **Bonus finds:** after 50 and 120 crystals collected in a level, for 9 s, worth
  100 / 300 / 500 / 700 / 1,000 / 2,000 / 3,000 / 5,000 by level (5,000 from level 8); one find
  per level: lantern, pickaxe, dynamite, ruby, gold nugget, cart of ore, diamond, golden idol
  (`PlayScene.ts:9`, `art.ts:482`, `PlayScene.ts:276`, `PlayScene.ts:380`).
- **Death:** a creature that is not curled up on the same tile or within 0.65 tiles costs a life;
  everyone returns to the start, collected ore stays collected (`PlayScene.ts:298-316`).

## How a round ends

- **Loss:** the robot is caught with no lives left: after the 1.4 s break-down animation,
  `endGame()` at `games/maze-muncher/PlayScene.ts:312`. No `win`, so `win = false`; the title is
  "GAME OVER" / "OYUN BİTTİ".
- **Win:** none. Clearing the mine (`levelClear()`, `PlayScene.ts:286`) only makes the ore veins in
  the rock blaze and refills the same mine for the next level (`PlayScene.ts:345-350`). The game is
  endless.
- **Other:** quitting from the pause menu returns to the menu without a result screen.

Rewarded ads: no `ads` option in `main.ts`, so no continue and no 2× offer.

## Progression and difficulty

Each level: the robot gains 0.3 tiles/s (cap 8.4 at level 9), the creatures 0.38 (cap 8.6 at
level 9), so the creatures match the robot around level 8 and are faster from level 9; the scare
shrinks by 0.7 s down to 1.5 s at level 8; late creatures leave the den sooner; the scatter phases
get shorter from level 2 and level 5. From level 9 every mine plays the same. No menu difficulty, no
saved progress. The finds of the last six levels sit bottom right (a column in the right side panel
in landscape).

## Scoring and records

- Ore crystal 10, glow crystal 50 (`PlayScene.ts:253`, `PlayScene.ts:259`).
- Creatures stunned in one scare: 200, 400, 800, 1,600 (`PlayScene.ts:320`).
- Finds: see above. Mine clear: 250 × level (`PlayScene.ts:295`).

The running total is the score sent to ayvago.com, higher is better.

## Modes

Solo only, one difficulty.

## Content

One handcrafted mine in `maze.ts:24-46`: 146 ore crystals and 4 glow crystals. All art is pixel art
drawn in code (`art.ts`: 16 × 16 letter grids painted on canvases at the tile size): the robot, the
four creatures (two frames each), their curled-stone form, the stunned pebble, the crystals and the
eight finds.

## Session length

At 6 tiles/s with creature detours a mine takes about 1.5–2 min. With three lives (four after
10,000 points) most players fall between levels 3 and 6, so a run is about 5–10 min.

## Presentation

2D top-down, retro arcade look in a mine (version 1.2 gave the game a look of its own, 1.3 a layout
of its own): brown rock of rounded boulders with teal ore veins, timber shoring along every tunnel
face with posts and nails, gravel floor, rails through the two wrap-around tunnels, a straw-floored
lift cage of a den behind a yellow-and-black gate. The
player is an orange digger robot with a turning drill, a glass cab and a head lamp that throws a warm
light ahead; the creatures are a violet bat, a lime spider, a cobalt beetle and a pale worm; ore
chips are small teal crystals, glow crystals pulse in their own light. Retro genre, so Press Start
2P / Pixelify Sans and scanlines. The mine, its layout on screen, textures, the robot's and
creatures' drawing, grid movement and the creatures' targets live in `maze.ts` (art in `art.ts`),
shared by the Play scene and the menu. Juice: a crystal flash and sparks on a glow crystal, bursts
and shake when creatures are stunned, rising pitch for chained stuns, blazing ore veins on a clear,
the robot spinning and flickering grey as it breaks down. Audio: Junkala effects (a crystal tink
per ore, a power-up flare, a stone bonk, coins for finds, a robot break-down, fanfares), a Kenney NES
jingle on READY. No platform character.

- **Orientation:** adaptive. The near-square mine fits both shapes with the same tiles: portrait
  720 × 1280 on phones (36 px tiles under the HUD, the level finds bottom right), landscape
  1280 × 720 on desktops and tablets (30 px tiles in the middle, the level finds in the right side
  panel, the touch hint in the left one). `?orient=portrait|landscape` forces one.
- **Menu theme** (`theme.ts`): a mining cabinet. Press Start 2P with the house's Turkish capitals, a
  teal crystal pixel logo with an amber rim over the robot in a timbered tunnel with ore and a glow
  crystal ahead and the bat curled into stone behind; buttons that are slate slabs in timber frames
  with nails (big ones stage a chase: the robot on the left, the bat on the right), a mine-cart track
  round the screen with a timber post and a crystal in each corner, the how-to on a slate board with
  a lantern in each top corner. The pause and result screens and the HUD chips (slate in timber) wear
  it too; the Ayvago logo plate is dark.
- **Menu backdrop** (`demo.ts`): attract mode. The real mine in the Play scene's layout, played by a
  bot that takes the nearest ore by a path clear of the creatures, runs when cornered and hunts
  curled creatures after a glow crystal; the creatures use the game's own targets, scatter/chase
  timing and grid movement. It opens mid-level (about half the ore gone, the creatures out) and deals
  a new mine quietly after three lost lives or a clear. No sound, score or platform calls; it stops
  with the menu.

Since 1.3.1 the game opens with its own boot intro (`intro.ts`): a stretch of timbered tunnels, where the digger robot munches a row of ore with the bat and the spider on its tracks, grabs the glow crystal, and the teal flash curls every creature into a trembling stone ball as the robot turns round, before the logo lands.

## Open questions and issues

None found.
