---
slug: tiny-trek
title: { en: Tiny Trek, tr: Minik Yolculuk }
engine: phaser-3d
orientation: adaptive
structure: campaign
modes: [solo]
win: Clear all sixteen levels in one run that started on level 1.
ends_when: The last heart is lost to a clock that runs out with too few trekkers home, or level 16 is cleared (a win from level 1, a banked score from a later start).
won_flag: sometimes
levels: 16 hand-built levels in 2 worlds
session: 15–30 min for a full run, 1–2 min per level (planning plus a 7–12 s walk)
score: Per cleared level 100 per trekker home, 25 per coin, 150 for the star, 4 per second left and 60 per star, summed over the run.
issues: 2
---

# Tiny Trek — game design document

## Pitch

A calm 3D path puzzle on little islands floating in the sky: alien trekkers pop out of a pipe and
walk on their own, and you place arrows, springs, planks, ladders and stop blocks in their way,
with live footprints showing where the next one will go, to get enough of them home before the
clock runs out.

## Goal

In one level: get at least the number needed home before the clock runs out; every trekker home
and the level's star for three stars. In one run: clear every level from the one the run started
on to the sixteenth. Over many runs: three stars on every level and a higher run total (each
level's best stars and score are kept in `meta.ts`).

## Core loop

Island map → START → the level's name (1.7 s) → PLAN: the clock waits; pick a helper, point at a
tile, read the ghost and the footprints, place → GO: the trekkers leave the pipe every 1.5 s and
walk a tile every 0.5 s → adjust helpers while they walk, fast forward → enough home (the play
button turns into a crown that ends the level now) or everyone home → the clear card → the next
level.

## Controls

- **Mouse:** click a tray tile to pick a helper; hovering over the island moves the cursor, the
  ghost and the footprints; a click places, a click on a placed helper picks it up; drag turns the
  island, the wheel zooms (`PlayScene.ts:359-410`).
- **Touch:** tap a tray tile; the first tap on a tile shows the ghost and the footprints, a second
  tap on the same tile places (or picks up the helper there); tapping the chosen arrow or ladder
  tile turns it (or turns the placed one under the cursor); drag turns the island, two fingers
  pinch-zoom. Round buttons (TouchFace, house icons): turn the view (`left`, `right`), `undo`,
  `restart` (only once they set off), `hint`; the big green `go` button sends them off, then
  becomes fast forward (`auto`) and, once enough are home, `finish`.
- **Keyboard:** arrows / WASD move the cursor (following the turned view), 1–5 pick a helper, Tab
  the next, R turns, Space / Enter place or pick up, G (or J) go / fast forward / finish, F fast forward,
  Q / E turn the view, + / − zoom, Z undo, X / Backspace restart, H hint, Esc pause
  (`PlayScene.ts:411-440`). `keyHelp` in `main.ts`, `showKeyHelp` when a level's PLAN first opens.
- **Gamepad:** the game's own play mapping in `main.ts` (`gamepad`): D-pad / stick cursor, A place
  or pick up (Space), B turn (R), X go (J), Y next helper (Tab), LB / RB turn the view, RT undo,
  LT restart, Back hint, Start pause; on the map, cards and tutorial the core's menu mapping.

## Rules and mechanics

Rules in `sim.ts` (class `Sim`, a deterministic step simulation shared by the scene, the
footprints, the solver and the balance check), numbers in `defs.ts`.

- **Island:** a grid of columns 0–3 blocks high, gaps and water; trees, rocks and the pipe stand
  in the way. Map legend in `sim.ts` (`LevelDef.map`).
- **Walking (`Sim.move`, `sim.ts:410`):** a trekker steps onto the tile ahead at the same height
  or one lower; a wall (one or more higher), a drop of two or more, a gap, water, the edge, a tree,
  a rock, a stop block, a closed gate or a lock without the key turns it round (that takes the step). A conveyor under it
  carries it one tile along the belt.
- **Helpers:** arrow (turns every trekker that arrives on it its way; four ways), spring (a leap
  two tiles on over a gap or onto a block one higher, or one tile up to two higher, `Sim.leap`,
  `sim.ts:430`), plank (bridges a gap or water at the height of the lowest neighbour), ladder (at
  the foot of a wall one or two blocks high, leaning on it; climbs it), stop block (turns them
  round). Helpers go on free land (a plank on a gap or water), not on the pipe or in front of it
  (stop), and can be picked up any time except a plank someone stands on.
- **On arriving (`Sim.arrive`, `sim.ts:489`):** the home door takes the trekker in; spikes, a saw
  or a spring's leap into nothing (or down three or more blocks) pops it into a bubble that floats back to
  the pipe for 3.5 s (`Sim.bubble`, `sim.ts:456`) and it comes out again in turn; coins, the star
  and the key are picked up (a popped trekker drops the key back); a button opens the gates of its
  colour, sinks its spikes and brings its blocks for good; a lever flips its channel each time.
- **Footprints:** `predict()` runs a copy of the whole island for the next trekker (the others
  press buttons and carry keys too) and returns its steps and fate: home, a bubble, or a loop.
- **Undo** steps back placing, picking up and turning, without limit. **Restart** (while they
  walk) puts everyone back in the pipe with a fresh clock and keeps the helpers. **Hint** points
  at the next helper of the level's own solution (or at a helper to pick up); a hinted level gives
  two stars at most (`PlayScene.ts:514`).

## How a round ends

A round is the run: the levels from the one chosen on the map to level 16, with three hearts
(five on Easy).

- **Level cleared (continues the run):** every trekker is home (`sim.ts:378`), the clock runs out
  with enough home (`sim.ts:379`), or the player ends it with the crown once enough are home
  (`Sim.finish`, `sim.ts:511`, from `PlayScene.goPressed`, `PlayScene.ts:285`). "EVERYONE HOME!" or
  "ENOUGH HOME!", then the clear card after 2.6 s (`PlayScene.ts:750`, `finishLevel`
  `PlayScene.ts:688`); CONTINUE starts the next level.
- **Heart lost (continues the run):** the clock runs out with fewer home than needed
  (`sim.ts:379`); "TIME'S UP", a heart goes (`failLevel`, `PlayScene.ts:666`) and after 2.4 s the
  level starts again in PLAN with the helpers in place (`PlayScene.ts:751`).
- **Loss:** that happens on the last heart (`PlayScene.ts:674`): "OUT OF HEARTS", `endGame` after
  1.8 s (`PlayScene.ts:678`). A rewarded continue (`ads.continue`) gives one heart back and the
  same level again (`revive`, `PlayScene.ts:719`).
- **Win:** the clear card of level 16 in a run that started on level 1; COMPLETE ends it with
  `endGame({ win: true, title: "THE GRAND TREK IS DONE!" })` (`PlayScene.ts:713`).
- **Banked finish:** the same after a run that started on a later level:
  `endGame({ banked: true, title: "FINAL LEVEL DONE!" })` (`PlayScene.ts:713`), not a win.
- **Other:** leaving through the pause menu (MENU) or RETRY (the core's pause).

## Progression and difficulty

- Sixteen levels (`levels.ts`), one new idea at a time: 1 arrows, 3 stop block, 4 plank, 5 spring,
  6 ladder, 7 spikes and saws, 8 button gates (Meadow); 9 conveyors, 10 rising blocks, 11 key and
  lock, 12 levers, then 13–16 mix them (Snowy Peaks). Trekkers 3–5, needed 2–4, clocks 45–90 s,
  one to four helpers on the solution path.
- Clearing a level unlocks the next on the map; a run may start on any unlocked level (`meta.ts`).
- **Easy / Normal** (`TUNING` in `defs.ts`): Easy has 1.5× the time on every clock, one more of
  each helper a level gives and five hearts instead of three.
- Level 1 opens a skippable three-card tutorial (remembered); each new idea shows its hint line
  the first time.

## Scoring and records

Per cleared level: 100 per trekker home + 25 per coin + 150 for the star + 4 per whole second
left + 60 per star (`SCORE` in `defs.ts`, `PlayScene.ts:696`), added once when the level is
cleared; the run total is the score sent to ayvago.com, higher is better. Each level is scored
once per run, so the total has a finite maximum.

## Modes

Solo only.

## Content

Sixteen hand-built maps in `levels.ts`, each with its trekkers, number needed, clock, pipe way,
helpers and a solution that the balance check proves (every trekker home and the star).

## Session length

The solutions' walks take 7–12 s of 45–90 s clocks; planning a level takes a person a minute or
two, so a run of sixteen is about 15–30 minutes.

Balance (`npx tsx games/tiny-trek/balance.ts 300 --solve`): every level's own solution clears it
with every trekker home and the star on Normal and Easy; the solver needs 1–4 helpers (L1 1, L16
4); dropping the tray's helpers on random legal tiles clears 0–3% of levels on Normal and 0–10%
on Easy.

## Presentation

3D through `@core/three`: Kenney Platformer Kit 4.1 (grass and snow blocks with earthy sides and
dangling roots, trees, pines, flowers, rocks, the pipe, the home door that swings open, arrow
signs, springs, platforms, ladders, crates, conveyors, coins, the star, the key and lock, spikes,
saws, buttons, levers, poles, moving blocks, the five Oobi aliens with their own clips), Kenney
Mini Characters (the player's guide by the door, waving and cheering). Clouds drift round the
island, snow falls in the Snowy Peaks. Modern style, `TINY_THEME` (Cherry Bomb One, glossy toy
plastic and lilac pegboards, cream sticker cards, a bead-string frame with ringed planets, glossy
violet HUD capsules). Sounds from Junkala's retro effects and Kenney packs, the core's music and
the casual jingles.

## Open questions and issues

1. The clocks are gentle (a solution's walk takes 15–25% of the clock), so the clock rarely
   costs a heart once the path is right; it mostly ends levels left walking in circles.
2. Stars sit on or next to the solution path on most levels: three stars come with any clean
   solution, so they reward finding the path more than a detour.
