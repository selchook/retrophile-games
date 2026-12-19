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
  lift to release (`PlayScene.ts:188-194`).
- **Keyboard:** hold Space, ↑, W, Z or Enter (`PlayScene.ts:82`). Esc / P pause. The keys show as key caps in the
  menu's how-to card and the pause strip (`keyHelp`, `main.ts:43-46`) and on desktop once when the first
  run starts (`showKeyHelp`, `PlayScene.ts:83`).
- **Gamepad:** house mapping (A = Space).

## Rules and mechanics

- **World:** 1280×720 landscape, Kenney pixel-platformer tiles at 3× (63 px tiles). Ground tops at
  two heights, ceilings at three heights (`view.ts:16-18`). The camera keeps the hero at x 420.
- **Start:** a 26-tile flat, safe stretch with a solid ceiling; the hero stands still for 0.9 s
  ("GO!" and a tutorial line), then runs (`PlayScene.ts:57-61`, `198-202`).
- **Running:** speed eases to `340 + 300 × d` px/s, where the difficulty `d = metres / 1600`
  clamped to 0–1 (`PlayScene.ts:88-90`, `215`).
- **Rope:** fired at 52° above horizontal, reaches up to 720 px (`view.ts:20-21`). It hooks the
  first ceiling it meets; then the rope reels in towards `max(140, min(0.8 × length, …))` so the
  swing clears the highest ground, the hero gets at least 1.15 × run speed along the swing, and a
  rope fired from the ground pops the hero up at 420 px/s (`view.ts:140-165`, `PlayScene.ts:140-151`). While hanging
  below the anchor the swing is pushed by `220 + 200 × d` px/s² (`view.ts:201-204`). With
  nothing in reach the rope drops with "MISSED!" and retries every 0.3 s while held
  (`PlayScene.ts:152-155`, `207-211`).
- **Release:** letting go while moving forward adds 5% speed (`view.ts:168-173`, `PlayScene.ts:212`).
- **Physics:** gravity 1900 px/s², top speed `1050 + 450 × d` px/s, simulated in 6 ms sub-steps
  (`view.ts:19`, `PlayScene.ts:216-217`, `view.ts:207`). One sub-step is
  `stepBody` (`view.ts:182-257`), the rules the menu's attract mode runs too.
- **Terrain generation** (`extendCourse`, `view.ts:82-122`, called from `PlayScene.ts:106-115`): pits of 2 to `3 + 8d` tiles; ledges of
  `max(3, 7 - 4d)` to `12 - 5d` tiles; ground spikes (2 to `2 + 5d` tiles) on a ledge of 5+ tiles with
  chance `0.2 + 0.45 d`; ceiling spikes (1–2 tiles) on low ceilings with chance `0.15 + 0.3 d` after
  the first 30 tiles; open ceiling patches (2–3 tiles, nothing to hook) only where the ground below
  is safe to run on.
- **Collisions:** small steps (under 34 px) are climbed; running into a taller ledge bounces the hero
  back at 25% speed (`view.ts:236-241`). The head bumps the ceiling.
- **Coins:** an arc over half of the pits, a row of three on 25% of spike-free ledges, and a high row
  above every spike strip (`view.ts:88-105`).

## How a round ends

Both deaths go through `die()` and its single `endGame` call
(`games/rope-swing/PlayScene.ts:183`), called when a physics sub-step reports an end
(`PlayScene.ts:264`), never with `win`:

- **Loss, pit:** the hero drops below y 800 (`view.ts:255`); title "YOU FELL!" / "DÜŞTÜN!".
- **Loss, spikes:** touching ground spikes (`view.ts:243-245`) or ceiling spikes
  (`view.ts:246-254`); title "SPIKED!" / "DİKENE TAKILDIN!".
- **Win:** none. The run is endless.
- **Other:** quitting from the pause menu.
- **Ads:** no `ads` block in `main.ts`; no continue, no score doubling.

## Progression and difficulty

The single difficulty value `d` rises linearly over the first 1600 m and then stays at 1: faster
running and swinging, wider pits, shorter ledges, more and longer spikes, more ceiling spikes and
open patches. A banner plays every 250 m: "250 m! SPEEDING UP!" up to 1500 m while the speed still
rises, "1750 m! TOP SPEED!" / "SON SÜRAT!" once it has stopped, and the distance alone ("2000 m!")
from then on (`PlayScene.ts:238-248`; full difficulty at `FULL_M`, `view.ts:28`). No Easy /
Normal option and no saved progress besides the best score.

## Scoring and records

`score = furthest metre reached + 10 × coins` (`PlayScene.ts:234-236`); 1 m = 50 px from the start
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
`hang` pose's own fist (`hangGrip`, `view.ts:40-44`). Two-layer parallax, dust on landing, bursts,
flashes and shake. The course's pieces (scenery, ledges, ceilings, coins, the rope) and the hero's
pose are drawn by `view.ts`, shared with the menu. Sounds from Junkala SFX. Core music.

Since 1.1.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/rope-swing/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Menu (1.1)

- **Theme** (`theme.ts`, `menuTheme` at `main.ts:41`): climbing gear in the cave, in Sancreek. PLAY
  is a coin-gold plate lashed with rope at both ends; the other buttons are slabs of the pale
  ceiling rock with their block seams and a rope lashing; a twisted rope frames the screen with
  the rope's iron hook ring in each corner; the how-to, pause and result cards are a dark cave slate
  lashed with rope; the emblem is a swing (a chunk of ceiling, the hooked rope, an arc of coins).
  The board colour (the plate under the Ayvago logo) is dark cave rock.
- **Live backdrop** (`demo.ts`, `menuDecor` at `main.ts:39`): an attract mode. A bot plays a real
  run with the player's character: the course comes from `extendCourse` and the hero moves by
  `hookRope`, `letGo` and `stepBody` in 6 ms sub-steps, the Play scene's own rules, at the
  difficulty of a run some 400 m in. Every 0.1 s the bot rates up to about 130 hold-and-release
  timings over the next 1.6 s on a copy of the hero and plays the best. The world is lifted 110 px
  and the hero kept at x 200 on screen (420 in play), so the swings show left of PLAY and above the
  how-to card. No score, best, platform message or sound; after a fall a new run starts quietly.
  Depth -100 and below; it stops with the menu.

## Orientation

Landscape only (1280×720), as before: the rope angle, swing reach, pit widths and run speeds are
tuned for a wide view of the course ahead, which a portrait screen would cut to a few metres.

## Open questions and issues

None found.
