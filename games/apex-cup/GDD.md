---
slug: apex-cup
title: { en: Apex Cup, tr: Viraj Kupası }
engine: phaser-3d
orientation: adaptive
structure: campaign
modes: [solo, online-2p]
win: Solo, finish the Gold Cup's fourth race (top place in the Gold standings is the champion's ending); online, finish ahead of the other player.
ends_when: Solo, the last entry is lost on a 4th place or the Gold Cup's standings are closed; online, both players are home (or 25 s after the first, or 300 s), or the opponent leaves.
won_flag: sometimes
levels: 12 circuits in 3 cups
session: 25–40 min for the whole championship (12 races of 30–60 s plus garage visits); an online race 1–2 min
score: Solo, place points and coins per race x cup multiplier, plus a trophy bonus per cup and 500 for the championship; online, place points and coins of the one race.
issues: 2
---

# Apex Cup — game design document

## Pitch

A top-down 3D racing championship in the spirit of Super Cars II: four small cars on twisty
circuits built from real track pieces, with ramps, bridges, figure-eight crossings, split routes,
sand and river jumps; nitro and a spring hop in the car, and a garage between races where the
prize money buys a faster car.

## Goal

One race: finish three laps in the top three. One run: get through Bronze, Silver and Gold
(four circuits each) without running out of entries, and take the most cup points in the Gold Cup
to be champion. Over many runs: a higher championship score.

## Core loop

Lights → race three laps (steer, brake, nitro, hop, grab coins and refills) → results (prize money,
cup points) → garage (upgrades, supplies) → next circuit; after every fourth circuit the cup's
standings and a trophy.

## Controls

- **Keyboard:** ← → / A D steer, ↑ / W gas, ↓ / S brake (held at a standstill: reverse), Space / Z
  nitro, X / Shift spring hop, R recover onto the track, Esc pause. The garage: arrows choose,
  Enter / Space buy, the GO RACE button starts. `keyHelp` in `main.ts` and `showKeyHelp` when the
  first race starts.
- **Touch:** the shared car steering (`steeringOption`: ARROWS, WHEEL, TILT) on the left thumb; on
  the right the pad's GAS (pedal), BRAKE (wide pedal), NITRO (bolt, shows the cans left) and HOP
  (jump icon, shows the springs left) buttons (`PEDALS`, `PlayScene.ts`). Tapping a garage board buys.
- **Gamepad:** the house mapping plus `gamepad: { rt: 'ArrowUp', lt: 'ArrowDown', y: 'KeyR' }` (`main.ts`): stick / D-pad steer (up gas, down brake), RT gas, LT brake, A nitro, B hop, Y recover, Start pauses; in the garage the stick chooses and A buys (`npm run test:gamepad` passes).

## Rules and mechanics

- **Cars** (`sim.ts`): arcade physics at 120 Hz sub-steps, grip from the car's spec x surface x tyre
  wear, 3 laps (`LAPS`). Road, kerb, grass (slow, dusty) and sand (`n` pieces, very slow); off the
  track's edge the cars hit a barrier (`wall` event, a shake). Ramps (`J`, `K±`) throw the car
  (`RAMP_KICK`); a crooked landing makes it wobble (grip x0.45). Water (`W`): a car that drops in
  is put back after `splash` seconds (1.2 Normal, 0.8 Easy). A car stuck 2.6 s or driving the wrong
  way 4 s is put back too; R does it on demand. Cars bump each other by mass.
- **Nitro:** 1.5 s (`NITRO_TIME`) of higher top speed and acceleration; the player carries
  `3 + turbo level` cans. **Hop:** a spring jump (`HOP_V` 6.2, 1.1 s cooldown), up to 4 springs.
- **Pickups** on the racing line: gold coins (cash 25 each, 2 points each when the race is passed),
  red nitro cans and green springs (refill one, picked up by any car).
- **Tyres** wear when the player's car slides (`sim.ts:269`); worn tyres grip up to 38% less. New
  tyres in the garage reset the wear.
- **Rivals** (`campaign.ts:RIVALS`): Kaan (bumps, quick on straights), Mila (nitro early and often,
  takes the bold route of a split), Viktor (clean line). Their pace rises each race
  (`rivalPace`: Normal 0.86 + 0.034 per race up to 1.25 of the stock top speed), their grip and
  mass each cup (`rivalSpec`); a soft rubber band keeps them within 0.93–1.07 of that pace.
- **Garage** (`panels.ts:GaragePanel`): engine (top speed, acceleration), tyres (grip, turn),
  turbo (nitro power, one more can), body (mass for bumps), four levels each, list prices in
  `campaign.ts` (Easy x0.7); supplies: new tyres 250, nitro can 160, spring 110.

## How a round ends

- **Loss, out of entries:** a 4th place costs one entry (`PlayScene.ts:734`); with none left the
  results' CONTINUE ends the run, "OUT OF ENTRIES", `win: false` (`PlayScene.ts:765`).
- **Win, champion:** the Gold Cup's standings close after its fourth race; first place in them is
  "CHAMPION!", any other rank "CHAMPIONSHIP OVER", both `win: true` (`PlayScene.ts:792`).
- **A race itself** ends when the player crosses the line (3.2 s for the others to come home), 3.2 s
  after the third rival is home while the player is still out (`LATE_WAIT`), or after 300 s
  (`MAX_RACE`) (`PlayScene.ts:598–607`). It never ends the run by itself; a 4th place sends the
  player back to the garage to run the same circuit again.
- **Online:** the host ends the race when both players are home + 1.6 s, 25 s after the first
  player is home, or at 300 s (`PlayScene.ts:590–595`), sends the finishing order to the guest and
  both screens call `endGame` with the same order (`PlayScene.ts:898`): ahead of the other player
  "YOU WIN" (`win: true`), behind "YOU LOSE". The opponent leaving ends the round for the one left
  with the core's notice, `win: true` (`src/core/ArcadeScene.ts:101`).
- Quitting from the pause menu (solo only; online has no pause). No continue is offered.

## Progression and difficulty

Twelve circuits, each harder than the last (`tracks.ts`): the Bronze Cup has loops, kickers and the
first sand; Silver adds figure-eight crossings, bridges over the road, a river jump and a split;
Gold mixes all of them. Rivals get faster every race and heavier every cup. The menu's Easy option
(`TUNING.easy`) gives 5 entries instead of 3, slower rivals (0.80 + 0.026, cap 1.08), a weaker
rubber band, no rival nitro at the start, cheaper garage prices and a shorter splash.

## Scoring and records

Per race passed (top three): 100 / 60 / 35 points for 1st / 2nd / 3rd plus 2 per coin, times the
cup multiplier (x1, x2, x3) (`campaign.ts:placeScore`). Per cup: a trophy bonus 300 / 150 / 75 for
rank 1–3 in the standings, times the multiplier; 500 more for the champion. A 4th place scores
nothing. Higher is better. Online the score is the race's place points (x1) plus coins.

## Modes

- **Solo:** the championship above, against three AI rivals.
- **Online (2 players + 2 bots):** one race on a Silver or Gold Cup circuit picked from `net.seed` (`PlayScene.ts:307`), four equal stock
  cars (2 nitro cans, 1 spring each, no garage, no tyre wear). The host simulates the whole race
  including both bots and sends 20 snapshots a second (`online.ts:packSnapshot`); the guest sends
  its steering, throttle and nitro/hop presses 20 times a second, predicts its own car and
  interpolates the others 110 ms behind. Nameplates show both players' names over their cars, a
  HUD chip shows the other player's place, and quick chat is on (`quickChat`). No pause online.

## Content

12 hand-planned circuits in `tracks.ts` (turtle plans of Racing Kit pieces built by `track.ts`), 3
cups, 3 venue looks (park, autumn, desert) decorated from the Nature Kit (`venue.ts`).

## Session length

A race is 3 laps of 9–20 s each (headless AI races in the dev checks: 28–63 s), so a
championship of 12 races plus results, garage and standings screens is about 25–40 minutes, longer
with retries.

## Presentation

3D (three.js through `@core/three`), modern style with the game's own menu theme (`theme.ts`:
Racing Sans One, chequered pit-board panels). Kenney Racing Kit for track, cars and props, Kenney
Nature Kit for trees and rocks, Juhani Junkala's retro effects for every sound (engine loop pitched
by speed, skids, beeps, bumps, splash, coins, fanfare). A high north-up chase camera with
look-ahead, a fly-in before the lights, skid marks, smoke, dust, nitro glow, a shake on hits.
The player's platform character is not used (the drivers are inside the cars).

## Open questions and issues

- Online the score shares the solo leaderboard but can only reach about 100 + coins, far below a
  championship score (`PlayScene.ts:895`); a separate online board would make it comparable.
- A run that reaches the Gold Cup's end always gets `win: true`, even ranked fourth in its standings
  (`PlayScene.ts:792`, "CHAMPIONSHIP OVER"): finishing the championship counts as completing it.
