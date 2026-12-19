---
slug: brick-builders
title: { en: Brick Builders, tr: Tuğla Ustaları }
engine: phaser-3d
orientation: adaptive
structure: campaign
modes: [vs-ai]
win: Win race 15 (the Castle) in a run that won races 1–14 before it, then press CELEBRATE! on its summary.
ends_when: A rival finishes its build first while you are on your last heart (loss), or race 15 is won and its summary closed with CELEBRATE! (a win if all 15 races were won in this run, else the run is banked).
won_flag: sometimes
levels: 15 hand-made blueprints in 3 worlds of 5 (Garden, Beach, Toy Town)
session: 30–120 s a race (pars 28–114 s plus the map, card and summary); 25–35 min for a whole run of 15
score: Bricks 10, layers 25, silver studs 5 and gold studs 20 in play; per win 150 + 15 per race after the first + 5 per second under par; each race counts once per run, at its best.
issues: 2
---

# Brick Builders — game design document

## Pitch

A cheerful 3D build race with toy bricks: a hopper in the middle of a floating island of studs pops
out loose bricks, and you race rival builders to carry them one at a time to your plot and finish
your blueprint first.

## Goal

In one round (a run): win the fifteen build races of three worlds, from a garden bench to a castle,
before your hearts run out. Over many rounds: earn three stars on every race, fill the purse with
studs, hire all eighteen builders and max the four workshop upgrades.

## Core loop

Map → pick a race → race card (your rivals, bricks, pars, hazards) → 3-2-1 GO → walk over a brick to
grab it → carry it to your plot → it snaps into the glowing layer → layer after layer → the first
finished build wins → summary (stars, score lines, studs) → map.

## Controls

- **Touch:** a floating stick anywhere on the left to walk; DASH (the house dash icon, its recharge
  drawn as a ring round it) and DROP (the house drop icon, dimmed while empty-handed) bottom right.
  Inner screens: tap.
- **Keyboard:** WASD / arrows walk, Space dashes, X or Shift drops the carried brick, Esc pauses.
  Inner screens: arrows move the focus, Enter presses, Esc goes back, Tab / Q / E switch the shop's
  tabs. The keys show once per run when the first race starts (`showKeyHelp`) and along the pause.
- **Gamepad:** the house mapping (A dashes, B drops, Start pauses); `npm run test:gamepad` passes.

## Rules and mechanics

- **The island** (`games/brick-builders/sim.ts`): a rounded cross of studded plates, 52 studs across.
  Your plot is in front (south), the rivals' plots west, east and north (1–3 rivals by race,
  `levels.ts` `RIVALS`). Each plot is 12×12 studs; the hopper stands in the middle.
- **Blueprints** (`levels.ts`): 10–53 bricks in 3–11 layers; the active layer pulses as translucent
  ghosts on your plot, the layers above it are faint. A layer opens only when the one below is done.
- **Carrying:** walk over a loose brick to grab it (a short pick-up), one at a time; you walk at 92%
  speed while carrying. Reach your plot with a brick that fits the active layer and it flies into the
  nearest matching ghost and snaps in (10 points). A brick that fits nowhere flashes your ghosts and
  shows a hint; DROP tosses it away (it cannot be grabbed again for 1.4 s).
- **The hopper** (`sim.ts` `spawnBrick`): every 0.37–0.69 s (fewer rivals, slower) it launches one
  brick some builder still needs and nobody has on the field, chosen by weight (yours ×1.15 on
  Normal, ×1.7 on Easy, +0.22 per Hopper Luck rank), landing on that builder's side. Studs every
  3–5 s (20% gold), at most 7 on the ground; a power-up every 11–16 s from race 2.
- **Dash:** 0.32 s at ×2.15 speed, 2.6 s recharge (−0.45 s per Dash rank).
- **Power-ups** (bubbles, you only): Sneakers (8 s, ×1.35 speed), Magnet (8 s + 2 s per rank, pulls
  the bricks you need from 3.2 m), Tea Break (from race 4: every rival sits down for 4.5 s).
- **Hazards** (`levels.ts` `garden`, `beach`, `toy`): puddles slow you to 55% (race 3+); sprinklers'
  sweeping jets make a carrier fumble (race 4+); bouncing beach balls knock the brick out of a
  carrier's hands (Beach, 1–3); wind-up toy cars drive loops and do the same (Toy Town, 1–2);
  conveyor strips carry builders and loose bricks (race 12+). A fumble drops the brick, stuns for
  0.6 s (0.45 s on Easy) and gives 1.3 s of safety.
- **Rivals** (`sim.ts` `ai`, `route`): each picks the nearest needed brick it can reach first, walks
  round the hopper and the plots by waypoints, dashes now and then and delivers; their speed and
  reaction ramp from race 1 to race 15 (`defs.ts` `rivalAt`: Normal 60%→88% of your base speed).
  Rivals take only bricks their build needs.

## How a round ends

- **A race ends** when the first builder snaps the last brick of its blueprint
  (`games/brick-builders/sim.ts:674`, handled at `games/brick-builders/PlayScene.ts:352` →
  `finish` at `PlayScene.ts:406`). After 2.8 s of cheers and sulks `afterRace` runs
  (`PlayScene.ts:441`).
- **Race lost:** a heart is taken (`PlayScene.ts:449`) and the summary offers TRY AGAIN or MAP.
- **Loss (run over):** the lost race took the last heart: `endGame({ title: OUT OF HEARTS })`
  (`PlayScene.ts:459`), `win: false`. A rewarded continue is offered: it gives one heart back and
  returns to the map (`PlayScene.ts:527`, `main.ts` `ads.continue`).
- **Win:** race 15 (the Castle) won and its summary closed with CELEBRATE! in a run that won races
  1–14 too: `endGame({ win: true, title: EVERYTHING BUILT! })` (`PlayScene.ts:523`).
- **Banked:** race 15 won in a run that skipped races (they were unlocked in an earlier run):
  `endGame({ banked: true, title: CASTLE COMPLETE! })` (`PlayScene.ts:523`), `win: false`.
- **Other:** quitting from the pause menu. There is no button that ends a run on purpose.

## Progression and difficulty

- Races unlock in order and stay unlocked between runs (`PlayScene.ts:480`); any unlocked race can be
  played from the map, and a run's score counts each race once, at its best.
- Within the campaign: more bricks and layers, more rivals (1 → 3), a faster hopper, faster and
  quicker rivals, and new hazards per world (see Rules).
- Hearts: 3 on Normal, 5 on Easy (`defs.ts` `TUNING`). Easy also slows the rivals, favours you at the
  hopper, shortens fumbles and stretches the pars by 20%. Easy runs are practice (not ranked).
- Persistent between runs (`meta.ts`): unlocks, best stars and score per race, the stud purse, the
  hired builders and the chosen hero, workshop ranks, the hints already shown.
- **Shop:** CREW — 18 blocky builders (80–300 studs); the one you pick is your hero (your platform
  character maps to a starter builder: `meta.ts` `STARTER`); WORKSHOP — Quick Feet (+6% speed),
  Dash (−0.45 s recharge), Hopper Luck (+0.22 share), Strong Magnet (+2 s), three ranks each at
  60 / 140 / 260 studs.

## Scoring and records

- In a race: bricks 10, finished layers 25, silver studs 5, gold studs 20.
- On a win: 150 + 15 × (race − 1), plus 5 per second under par.
- Stars: 1 for a win, 2 under par, 3 under the gold par (`PlayScene.ts:470`).
- Studs to the purse: 1 per silver, 5 per gold, plus 6 + 4 per star on a win (kept on a loss too).
- The run's score (sent to ayvago.com in GHA_END; higher is better) is the sum of each race's best
  points in this run (`runscore.ts`): a replay adds only what beats the earlier attempt.

## Modes

Solo against 1–3 computer builders. Easy or Normal on the menu.

## Content

15 hand-made blueprints (`games/brick-builders/levels.ts`): Garden Bench, Flower Bed, Doghouse, Apple
Tree, Cottage (Garden); Sandcastle, Beach Hut, Lifeguard Tower, Sailboat, Lighthouse (Beach); Toy
Shop, Fire Station, Windmill, Bridge, Castle (Toy Town). 18 builders with rendered portraits
(`public/assets/kenney/blocky-characters/portraits/`, made by `games/brick-builders/render-portraits.mjs`).

## Session length

The autopilot's median race (`balance.ts`, Normal) runs from 19 s (race 1) to 76 s (race 15); the
pars are 1.5× that. With the map, card and summary a race takes 1–2.5 min; a full run of 15 races
25–35 min.

## Presentation

3D (`@core/three`) in the modern style: Kenney Brick Kit bricks recoloured per instance through a
UV offset into the kit's colour atlas, Kenney Blocky Characters with their own clips (pick-up,
holding-both carry, sit, cheer). Toy palette, a Bungee logo with a brick-stack emblem, brick-wall
frame, studded baseplate boards and blue brick HUD chips (`menu.ts`). The menu shows a live diorama:
two builders finishing half-built cottages while the hopper pops out bricks. Sounds from Juhani
Junkala's CC0 effects and Kenney's impact / interface / foley packs; the core's music.

## Open questions and issues

- A race unlocked in an earlier run can be played first in a new run, so the run's score can climb
  by replaying the late, high-value races only; only the all-15 run is a win
  (`PlayScene.ts:518`).
- Loose bricks a builder has dropped stay on the field until someone takes them; the hopper keeps
  the field under 3 + 2 × builders bricks (`sim.ts` `spawnBrick`), so a field full of unwanted
  bricks can slow the next spawn until someone clears them.
