---
slug: apex-cup
title: { en: Apex Cup, tr: Viraj Kupası }
engine: phaser-3d
orientation: landscape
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

A top-down 3D racing championship in the spirit of Super Cars II: four small vehicles on twisty
circuits built from real track pieces, with ramps, bridges, figure-eight crossings, split routes,
sand and river jumps; nitro cans and a drift that charges a boost in the car, and a garage between
races where the prize money buys a faster car.

## Goal

One race: finish three laps in the top three. One run: get through Bronze, Silver and Gold
(four circuits each) without running out of entries, and take the most cup points in the Gold Cup
to be champion. Over many runs: a higher championship score.

## Core loop

Lights → race three laps (steer, brake, drift the hairpins, fire nitro, grab coins and refills) → results (prize money,
cup points) → garage (upgrades, supplies, the vehicle) → next circuit; after every fourth circuit the cup's
standings and a trophy.

## Controls

- **Keyboard:** ← → / A D steer, ↑ / W gas, ↓ / S brake (held at a standstill: reverse), Space / Z
  nitro, Shift held to drift, R recover onto the track, Esc pause. The garage: arrows choose,
  Enter / Space buy, the GO RACE button starts, ← from GO RACE reaches VEHICLE; in the vehicle
  choice arrows browse, Enter picks, ↓ then Enter is DONE. `keyHelp` in `main.ts` and `showKeyHelp` when the
  first race starts.
- **Touch:** the shared car steering (`steeringOption`: ARROWS, WHEEL, TILT) on the left thumb; on
  the right the pad's GAS (pedal), BRAKE (wide pedal), NITRO (bolt, shows the cans left) and DRIFT
  (the house `dodge` icon in the DODGE colour, held) buttons (`PEDALS`, `PlayScene.ts:40`). Tapping a
  garage board buys.
- **Gamepad:** the house mapping plus `gamepad: { rt: 'ArrowUp', lt: 'ArrowDown', b: 'ShiftLeft', rb: 'ShiftLeft', y: 'KeyR' }` (`main.ts`): stick / D-pad steer (up gas, down brake), RT gas, LT brake, A nitro, B or RB held drift, Y recover, Start pauses; in the garage the stick chooses and A buys (`npm run test:gamepad` passes).

## Rules and mechanics

- **Cars** (`sim.ts`): arcade physics at 120 Hz sub-steps, grip from the car's spec x surface x tyre
  wear, 3 laps (`LAPS`). Road, kerb, grass (slow, dusty) and sand (`n` pieces, very slow); off the
  track's edge the cars hit a barrier (`wall` event, a shake). Ramps (the `J` kicker and the `U`
  river ramp) throw the car along the slope of their lip (`lipSlope`, `sim.ts:815`, x `RAMP_KICK`
  1.45); the landing squashes the car, kicks up dust, thuds and, from high up, shakes the camera; a
  crooked landing makes it wobble (grip x0.45). Water (`W`): a car that drops in
  is put back after `splash` seconds (1.2 Normal, 0.8 Easy). A car stuck 2.6 s or driving the wrong
  way 4 s is put back too; R does it on demand. Cars bump each other by mass.
- **Nitro:** 1.5 s (`NITRO_TIME`) of higher top speed and acceleration; the player carries
  `3 + turbo level` cans.
- **Drift** (`DRIFT`, `sim.ts:35`; `driftState` `sim.ts:263`, `slide` `sim.ts:466`): held above 7
  units/s while steering at least 30% into a bend, the rear steps out: the car turns up to 1.08x as
  tight, bleeds speed and drives at 60% power, with heavier tyre marks and smoke. Time held with the
  steering into the bend charges a boost: 0.6 s for tier 1 (blue sparks under the rear wheels),
  1.3 s for tier 2 (orange). Letting go fires it: 0.5 s / 0.85 s at up to 1.1x top speed and 1.55x
  acceleration, with a "DRIFT!" callout. Spoilt (no boost) by counter-steering hard (a 0.5 s
  wobble), by holding it past 3.4 s, or by a wall (`spoil` events; the wall also costs 14% of the
  speed). Drifting wears the tyres (0.03 a second at 12 units/s). Through a hairpin a good drift is
  quicker than braking (a headless lap of two hairpins: 21.1 s against 23.4 s); on wide bends it
  is slower. Rivals drift some hairpins: Mila 75% of them, Kaan 35%, Viktor 15%
  (`campaign.ts:RIVALS`).
- **Pickups** on the racing line: gold coins (cash 25 each, 2 points each when the race is passed)
  and red nitro cans (refill one, picked up by any car).
- **Tyres** wear when the player's car slides or drifts (`sim.ts:360`, `sim.ts:488`); worn tyres grip
  up to 38% less. New tyres in the garage reset the wear.
- **Vehicles** (`vehicles.ts`, owner request in 1.2): Kenney Car Kit 3.1 (`public/assets/kenney/car-kit-3`).
  The player drives one of five, picked in the garage's VEHICLE screen (`panels.ts:VehiclePanel`,
  opened by the VEHICLE button left of GO RACE): the open-wheel race car (`race`, the default),
  the red racer (`sedan-sports`), the futuristic racer (`race-future`), the tractor and the fire
  truck. The choice is stored in the browser (`apex-cup:vehicle`), so the next run starts with it,
  and swaps the player's model at once (`PlayScene.setVehicle`). It is a look only: every vehicle
  drives with the same `CarSpec` and the same collision box (`CAR_HALF_W` / `CAR_HALF_L`, `sim.ts:21`),
  so the leaderboard stays fair. Each model is scaled uniformly into the old race car's footprint
  (`FIT` 1.4 x 0.78, the fire truck 1.5 long; `kit.ts:carParts`): the tractor comes out shorter, the
  fire truck narrower. Wheels spin by their own radius and the front pair steers; skid marks, drift
  smoke and sparks sit under each model's own rear wheels and the nitro flame at its tail. Online
  the seats are fixed: the host's race car, the guest's futuristic racer, Kaan's and Mila's cars.
- **Rivals** (`campaign.ts:RIVALS`): Kaan (green hatchback; bumps, quick on straights), Mila
  (orange luxury SUV; nitro early and often, takes the bold route of a split, drifts), Viktor
  (police car; clean line). Their cars grow about as fast as a
  player's who spends the prize money (`rivalSpec`, `campaign.ts:101`): pace (`rivalPace`) Normal
  0.90 + 0.016 per race (1.08 of the stock top speed in the last race, cap 1.12), acceleration
  +1.2% and grip +0.1 (from 8.8) per race, mass +15% per cup; a soft rubber band keeps them within
  0.93–1.07 of that pace (the car's top speed leaves room for the band, `rivalDriverPace`).
- **Garage** (`panels.ts:GaragePanel`, `PER_LEVEL` `campaign.ts:71`): per level, engine +4% top speed
  and +4.5% acceleration, tyres +6% grip and +2% turn (and fresh tyres), turbo +0.04 nitro top
  speed, +0.15 nitro acceleration and one more can, body +15% mass for bumps; four levels each, list
  prices in `campaign.ts` (Easy x0.7); supplies: new tyres 250, nitro can 160.
- **Balance** (headless autopilot against the three rivals, 3 seeds each): on the Gold Cup's last
  circuit a stock car finishes 4th about 3.5 s behind, engine 4 alone 3rd, and a full upgrade path
  (engine 4, tyres 3, turbo 2, body 2) wins by about 1.3 s; a player who spends the prize money as
  it comes stays within about 1.5 s of the best rival in every race of the championship.

## How a round ends

- **Loss, out of entries:** a 4th place costs one entry (`PlayScene.ts:762`); with none left the
  results' CONTINUE ends the run, "OUT OF ENTRIES", `win: false` (`PlayScene.ts:793`).
- **Win, champion:** the Gold Cup's standings close after its fourth race; first place in them is
  "CHAMPION!", any other rank "CHAMPIONSHIP OVER", both `win: true` (`PlayScene.ts:820`).
- **A race itself** ends when the player crosses the line (3.2 s for the others to come home), 3.2 s
  after the third rival is home while the player is still out (`LATE_WAIT`), or after 300 s
  (`MAX_RACE`) (`PlayScene.ts:599–609`). It never ends the run by itself; a 4th place sends the
  player back to the garage to run the same circuit again.
- **Online:** the host ends the race when both players are home + 1.6 s, 25 s after the first
  player is home, or at 300 s (`PlayScene.ts:591–597`), sends the finishing order to the guest and
  both screens call `endGame` with the same order (`PlayScene.ts:946`): ahead of the other player
  "YOU WIN" (`win: true`), behind "YOU LOSE". The opponent leaving ends the round for the one left
  with the core's notice, `win: true` (`src/core/ArcadeScene.ts:101`).
- Quitting from the pause menu (solo only; online has no pause). No continue is offered.

## Progression and difficulty

Twelve circuits, each harder than the last (`tracks.ts`): the Bronze Cup has loops, kickers and the
first sand; Silver adds figure-eight crossings, bridges over the road, a river jump and a split;
Gold mixes all of them. Rivals get faster every race and heavier every cup. The menu's Easy option
(`TUNING.easy`) gives 5 entries instead of 3, slower rivals (0.85 + 0.014, cap 1.0), a weaker
rubber band, no rival nitro at the start, cheaper garage prices and a shorter splash.

## Scoring and records

Per race passed (top three): 100 / 60 / 35 points for 1st / 2nd / 3rd plus 2 per coin, times the
cup multiplier (x1, x2, x3) (`campaign.ts:placeScore`). Per cup: a trophy bonus 300 / 150 / 75 for
rank 1–3 in the standings, times the multiplier; 500 more for the champion. A 4th place scores
nothing. Higher is better. Online the score is the race's place points (x1) plus coins.

## Modes

- **Solo:** the championship above, against three AI rivals.
- **Online (2 players + 2 bots):** one race on a Silver or Gold Cup circuit picked from `net.seed` (`PlayScene.ts:307`), four equal stock
  cars (2 nitro cans each, no garage, no tyre wear). The host simulates the whole race
  including both bots and sends 20 snapshots a second (`online.ts:packSnapshot`); the guest sends
  its steering, throttle, nitro presses and the drift it holds 20 times a second (the host drives
  the guest's car with them), predicts its own car and
  interpolates the others 110 ms behind. Nameplates show both players' names over their cars, a
  HUD chip shows the other player's place, and quick chat is on (`quickChat`). No pause online.

## Content

5 player vehicles and 3 rival vehicles from Kenney Car Kit 3.1 (garage pictures rendered offline
by `render-cars.mjs`). 12 hand-planned circuits in `tracks.ts` (turtle plans of Racing Kit pieces built by `track.ts`), 3
cups, 3 venue looks (park, autumn, desert) decorated from the Nature Kit (`venue.ts`): grandstands,
pits, tents, billboards, the radar and light posts face the nearest road (`faceTrack`); rivers run
across the road under the water jumps, round-ended and stopped short of other roads, with an
animated surface (ripples and lapping foam in the shader, one time uniform) below a sandy bank;
kicker ramps get a solid wedge, yellow chevrons and a red and white lip (`dressRamp`), and only
low props stand where a car comes down.

## Session length

A race is 3 laps of 9–20 s each (headless AI races in the dev checks: 28–63 s), so a
championship of 12 races plus results, garage and standings screens is about 25–40 minutes, longer
with retries.

## Presentation

3D (three.js through `@core/three`), modern style with the game's own menu theme (`theme.ts`:
Racing Sans One, chequered pit-board panels). Kenney Racing Kit for track and props, Kenney Car
Kit 3.1 for the vehicles (textured with the kit's colour map), Kenney Nature Kit for trees and rocks, Juhani Junkala's retro effects for every sound (engine loop pitched
by speed, skids, beeps, bumps, splash, coins, fanfare). A high north-up chase camera with
look-ahead, a fly-in before the lights, skid marks, smoke, dust, nitro glow, a shake on hits.
The player's platform character is not used (the drivers are inside the cars).

## Open questions and issues

- Online the score shares the solo leaderboard but can only reach about 100 + coins, far below a
  championship score (`PlayScene.ts:943`); a separate online board would make it comparable.
- A run that reaches the Gold Cup's end always gets `win: true`, even ranked fourth in its standings
  (`PlayScene.ts:820`, "CHAMPIONSHIP OVER"): finishing the championship counts as completing it.
