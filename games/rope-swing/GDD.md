---
slug: rope-swing
title: { en: Rope Swing, tr: İp Salıncağı }
engine: phaser
orientation: landscape
structure: endless
modes: [solo]
win: none
ends_when: The hero falls into a pit or touches a spike on the ground or the ceiling.
won_flag: never
levels: endless
session: 0.5–3 min (the run speed is 340–640 px/s, 50 px = 1 m; full difficulty at 1600 m)
score: Metres run (furthest point) plus 10 per coin.
issues: 0
---

# Rope Swing — game design document

## Pitch

A one-button cave runner: your ayvago.com character runs on its own, and you hold to fire a rope at
the ceiling, swing over pits and spikes, and let go at the right moment to fly to the next ledge.

## Goal

Get as far as possible and collect coins; one mistake ends the run. Over many rounds: beat the best
score (metres + coins × 10).

## Core loop

1. Run along a ledge.
2. Before a pit or spikes, hold: the rope fires forward and up at a fixed 52° and hooks the ceiling.
3. Swing, release on the rising forward arc, fly.
4. Land, or hook again in mid-air to chain swings.

## Controls

- **Touch:** hold anywhere (except the pause corner, top-right 130 px) to fire the rope and swing,
  lift to release (`PlayScene.ts:314-320`).
- **Keyboard:** hold Space, ↑, W, Z or Enter (`PlayScene.ts:118`). Esc / P pause.
- **Gamepad:** house mapping (A = Space).

## Rules and mechanics

- **World:** 1280×720 landscape, Kenney pixel-platformer tiles at 3× (63 px tiles). Ground tops at
  two heights, ceilings at three heights (`PlayScene.ts:13-15`). The camera keeps the hero at x 420.
- **Start:** a 26-tile flat, safe stretch with a solid ceiling; the hero stands still for 0.9 s
  ("GO!" and a tutorial line), then runs (`PlayScene.ts:93-97`, `325-328`).
- **Running:** speed eases to `340 + 300 × d` px/s, where the difficulty `d = metres / 1600`
  clamped to 0–1 (`PlayScene.ts:123-125`, `341`).
- **Rope:** fired at 52° above horizontal, reaches up to 720 px (`PlayScene.ts:17-18`). It hooks the
  first ceiling it meets; then the rope reels in towards `max(140, min(0.8 × length, …))` so the
  swing clears the highest ground, the hero gets at least 1.15 × run speed along the swing, and a
  rope fired from the ground pops the hero up at 420 px/s (`PlayScene.ts:242-272`). While hanging
  below the anchor the swing is pushed by `220 + 200 × d` px/s² (`PlayScene.ts:403-406`). With
  nothing in reach the rope drops with "MISSED!" and retries every 0.3 s while held
  (`PlayScene.ts:275-278`, `334-337`).
- **Release:** letting go while moving forward adds 5% speed (`PlayScene.ts:284`).
- **Physics:** gravity 1900 px/s², top speed `1050 + 450 × d` px/s, simulated in 6 ms sub-steps
  (`PlayScene.ts:16`, `342-343`, `409`).
- **Terrain generation** (`PlayScene.ts:164-207`): pits of 2 to `3 + 8d` tiles; ledges of
  `max(3, 7 - 4d)` to `12 - 5d` tiles; ground spikes (2 to `2 + 5d` tiles) on a ledge of 5+ tiles with
  chance `0.2 + 0.45 d`; ceiling spikes (1–2 tiles) on low ceilings with chance `0.15 + 0.3 d` after
  the first 30 tiles; open ceiling patches (2–3 tiles, nothing to hook) only where the ground below
  is safe to run on.
- **Collisions:** small steps (under 34 px) are climbed; running into a taller ledge bounces the hero
  back at 25% speed (`PlayScene.ts:437-443`). The head bumps the ceiling.
- **Coins:** an arc over half of the pits, a row of three on 25% of spike-free ledges, and a high row
  above every spike strip (`PlayScene.ts:172-189`).

## How a round ends

Both deaths go through `die()` and its single `endGame` call
(`games/rope-swing/PlayScene.ts:309`), never with `win`:

- **Loss, pit:** the hero drops below y 800 (`PlayScene.ts:461`); title "YOU FELL!" / "DÜŞTÜN!".
- **Loss, spikes:** touching ground spikes (`PlayScene.ts:447-450`) or ceiling spikes
  (`PlayScene.ts:453-459`); title "SPIKED!" / "DİKENE TAKILDIN!".
- **Win:** none. The run is endless.
- **Other:** quitting from the pause menu.
- **Ads:** no `ads` block in `main.ts`; no continue, no score doubling.

## Progression and difficulty

The single difficulty value `d` rises linearly over the first 1600 m and then stays at 1: faster
running and swinging, wider pits, shorter ledges, more and longer spikes, more ceiling spikes and
open patches. A banner plays every 250 m: "250 m! SPEEDING UP!" up to 1500 m while the speed still
rises, "1750 m! TOP SPEED!" / "SON SÜRAT!" once it has stopped, and the distance alone ("2000 m!")
from then on (`PlayScene.ts:364-374`; full difficulty at `FULL_M`, `PlayScene.ts:25`). No Easy /
Normal option and no saved progress besides the best score.

## Scoring and records

`score = furthest metre reached + 10 × coins` (`PlayScene.ts:360-362`); 1 m = 50 px from the start
point. The HUD shows metres in the centre and COINS on the right. The final score is sent in GHA_END
and kept as the best; higher is better.

## Modes

Solo only.

## Content

One endless, procedurally generated cave (`generate()`); no handcrafted sections besides the safe
opening stretch.

## Session length

At 340–640 px/s the hero covers roughly 7–13 m per second. New players usually die within the first
200–500 m (under a minute); reaching full difficulty at 1600 m takes about 2.5–3 minutes.

## Presentation

2D, modern-style UI (genres arcade / action) over pixel art: Kenney pixel-platformer tiles and
backgrounds with nearest filtering (`pixelArt: true`); the hero is the player's platform character
(poses stand, walk1/2, jump, fall, hang, hit), drawn with linear filtering and hanging by the
`hang` pose's own fist (`hangGrip`). Two-layer parallax, dust on landing, bursts, flashes and shake.
Sounds from Junkala SFX. Core music.

## Open questions and issues

None found.
