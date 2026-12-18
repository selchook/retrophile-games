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
issues: 3
---

# Apex Cup — game design document

## Pitch

A top-down 3D racing championship in the spirit of Super Cars II: four small vehicles on twisty
circuits built from real track pieces, with ramps, bridges, figure-eight crossings, split routes,
sand and river jumps; nitro cans and a drift that charges a boost in the car, and a garage (on the
menu and between races) where the prize money, kept from championship to championship, buys a faster
car and new looks.

## Goal

One race: finish three laps in the top three. One run: get through Bronze, Silver and Gold
(four circuits each) without running out of entries, and take the most cup points in the Gold Cup
to be champion. Over many runs: a higher championship score, and a garage that grows (all four
upgrades maxed, all five vehicles owned).

## Core loop

Lights → race three laps (steer, brake, drift the hairpins, fire nitro, grab coins and refills) → results (prize money,
cup points, cash into the wallet) → garage (upgrades, vehicles, supplies) → next circuit; after every
fourth circuit the cup's standings and a trophy. Between runs: the menu's GARAGE spends the wallet on
upgrades and vehicles, and the next championship starts with them.

## Controls

- **Keyboard:** ← → / A D steer, ↑ / W gas, ↓ / S brake (held at a standstill: reverse), Space / Z
  nitro, Shift held to drift, R recover onto the track, Esc pause. The garage: the arrows move
  along a row and to the nearest stop in the row above or below (vehicles, upgrades, then supplies
  and GO RACE or DONE; `GaragePanel.key`, `panels.ts`), Enter / Space buys, picks or presses; on the
  menu G opens the garage and Esc closes it. `keyHelp` in `main.ts` and `showKeyHelp` when the
  first race starts.
- **Touch:** the shared car steering (`steeringOption`: ARROWS, WHEEL, TILT) on the left thumb; on
  the right the pad's GAS (pedal), BRAKE (wide pedal), NITRO (bolt, shows the cans left) and DRIFT
  (the house `dodge` icon in the DODGE colour, held) buttons (`PEDALS`, `PlayScene.ts:40`). In the
  garage a tap on an owned vehicle's tile picks it, a locked one is bought with its price button,
  an upgrade or supply with its BUY button. The menu's GARAGE button sits under PLAY on touch screens
  (the STEERING switch keeps the option slot).
- **Gamepad:** the house mapping plus `gamepad: { rt: 'ArrowUp', lt: 'ArrowDown', b: 'ShiftLeft', rb: 'ShiftLeft', y: 'KeyR' }` (`main.ts`): stick / D-pad steer (up gas, down brake), RT gas, LT brake, A nitro, B or RB held drift, Y recover, Start pauses; in the garage the stick chooses and A buys (`npm run test:gamepad` passes); on the menu Y opens
  the garage (it arrives as K, `garage-menu.ts`) and B closes it.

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
  `nitroCap` cans: 3 stock, 3 + ⌈2/3 × turbo level⌉ (4, 5, 5, 6, 7, 7 for levels 1–6).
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
- **Vehicles** (`vehicles.ts`): Kenney Car Kit 3.1 (`public/assets/kenney/car-kit-3`). Five for
  the player, in the garage's vehicle strip (`panels.ts:GaragePanel`): the open-wheel race car
  (`race`, free and owned from the start), the red racer (`sedan-sports`, $2,500), the futuristic
  racer (`race-future`, $4,500), the tractor ($6,500) and the fire truck ($9,000): 22,500 for all
  four. Bought once with the wallet and kept (`apex-cup:owned`); buying one also picks it. An owned
  one is picked with a tap on its tile; the choice is kept (`apex-cup:vehicle`) and swaps the
  player's model at once between races (`PlayScene.setVehicle`); on the menu the turntable shows it
  when the garage closes. Vehicles are a look only (owner decision for 1.3): every vehicle drives
  with the same `CarSpec` and the same collision box (`CAR_HALF_W` / `CAR_HALF_L`, `sim.ts:21`), so
  the leaderboard stays fair; the garage says so above the strip. Migration: a player whose 1.2 pick
  (when every vehicle was free) is not the race car is granted that vehicle the first time 1.3 reads
  the garage (`ownedVehicles`), so nobody loses their pick. Each model is scaled uniformly into the
  old race car's footprint (`FIT` 1.4 x 0.78, the fire truck 1.5 long; `kit.ts:carParts`): the
  tractor comes out shorter, the fire truck narrower. Wheels spin by their own radius and the front
  pair steers; skid marks, drift smoke and sparks sit under each model's own rear wheels and the
  nitro flame at its tail. Online the seats are fixed: the host's race car, the guest's futuristic
  racer, Kaan's and Mila's cars.
- **Rivals** (`campaign.ts:RIVALS`): Kaan (green hatchback; bumps, quick on straights), Mila
  (orange luxury SUV; nitro early and often, takes the bold route of a split, drifts), Viktor
  (police car; clean line). Their cars grow race by race through every championship, the same in
  every run whatever the player owns (`rivalSpec`, `campaign.ts:119`): pace (`rivalPace`) Normal
  0.90 + 0.016 per race (1.08 of the stock top speed in the last race, cap 1.12), acceleration
  +1.2% and grip +0.1 (from 8.8) per race, mass +15% per cup; a soft rubber band keeps them within
  0.93–1.07 of that pace (the car's top speed leaves room for the band, `rivalDriverPace`).
- **Garage** (`panels.ts:GaragePanel`, one window since 1.3): the vehicle strip on top, the four
  upgrade boards under it, and between races the two supplies beside GO RACE; from the menu's
  GARAGE button (`garage-menu.ts`: the `Garage` scene over the paused menu) the same window without
  supplies and with DONE. It shows the wallet (CASH). Per level (`PER_LEVEL`, `campaign.ts:86`;
  4/6 of the 1.2 step, so level 6 is the 1.2 car at level 4): engine +2.67% top speed and +3%
  acceleration, tyres +4% grip and +1.33% turn (and fresh tyres during a run), turbo +0.027 nitro
  top speed, +0.1 nitro acceleration and more cans, body +10% mass for bumps; six levels each
  (`MAX_LEVEL`).
- **Economy** (1.3, `progress.ts`): the wallet (`apex-cup:cash`), the upgrade levels
  (`apex-cup:levels`) and the vehicles (`apex-cup:owned`) are kept in the browser and survive new
  runs and reloads; `newRun` only resets the run's entries, cup points, trophies, nitro (2) and
  tyre wear (0). Solo races pay their prize money and coin cash into the wallet
  (`PlayScene.finalize`); the race HUD shows the wallet plus this race's coins. Online races use the
  stock car for everyone and pay nothing. Prices are the same in Easy and Normal (the levels are
  kept for both); an Easy race pays 60% (`TUNING.easy.earn`, prize and coins, rounded).

  | Level | 1 | 2 | 3 | 4 | 5 | 6 | Total |
  |---|---|---|---|---|---|---|---|
  | Engine | 600 | 1,500 | 3,200 | 6,200 | 11,000 | 17,500 | 40,000 |
  | Tyres | 400 | 1,000 | 2,300 | 4,500 | 7,800 | 12,500 | 28,500 |
  | Turbo | 500 | 1,200 | 2,700 | 5,200 | 9,000 | 14,000 | 32,600 |
  | Body | 300 | 800 | 1,900 | 3,600 | 6,400 | 10,400 | 23,400 |

  All four maxed: 124,500; with the four vehicles: 147,000. A won championship pays 22,080 in prizes
  (1,200 / 1,800 / 2,520 per Bronze / Silver / Gold win, `PRIZE` x `PRIZE_FACTOR`, four races
  each) plus about 2,000–4,000 in coins (25 each; a race has two or three rows of three coins
  that come back after 9 s), so maxing the upgrades takes about five good championships, everything
  about six (Easy: about nine). The first levels are cheap so a new player's money goes a long way
  in the Bronze Cup. Supplies are run consumables, bought between races only: new tyres 250, a
  nitro can 160 (Easy x0.7, `TUNING.easy.supply`: cheaper consumables for practice runs, and they
  cannot carry over into Normal).
- **Balance** (a headless autopilot at 92% pace against the three rivals, 3 seeds each; the
  1.2 numbers still hold for the same car since the rival curves and a level-6 car are unchanged):
  on race 1 a fresh level-0 car places 4th, 1st and 2nd (within ±0.7 s of the best rival), so the
  first race is winnable; on the Gold Cup's last circuit a stock car finishes 4th or 3rd about 5 s
  behind and a fully maxed car wins by 0.2–1.4 s (2–3 s on the other Gold circuits), so the end
  stays a race. A simulated career (the autopilot buying the cheapest next level after every
  race) runs out of entries in its first championship around the Silver Cup, wins every later one,
  and has all four upgrades maxed after its sixth (Easy: ninth).

## How a round ends

- **Loss, out of entries:** a 4th place costs one entry (`PlayScene.ts:772`); with none left the
  results' CONTINUE ends the run, "OUT OF ENTRIES", `win: false` (`PlayScene.ts:803`).
- **Win, champion:** the Gold Cup's standings close after its fourth race; first place in them is
  "CHAMPION!", any other rank "CHAMPIONSHIP OVER", both `win: true` (`PlayScene.ts:830`).
- **A race itself** ends when the player crosses the line (3.2 s for the others to come home), 3.2 s
  after the third rival is home while the player is still out (`LATE_WAIT`), or after 300 s
  (`MAX_RACE`) (`PlayScene.ts:607–616`). It never ends the run by itself; a 4th place sends the
  player back to the garage to run the same circuit again.
- **Online:** the host ends the race when both players are home + 1.6 s, 25 s after the first
  player is home, or at 300 s (`PlayScene.ts:598–604`), sends the finishing order to the guest and
  both screens call `endGame` with the same order (`PlayScene.ts:943`): ahead of the other player
  "YOU WIN" (`win: true`), behind "YOU LOSE". The opponent leaving ends the round for the one left
  with the core's notice, `win: true` (`src/core/ArcadeScene.ts:101`).
- Quitting from the pause menu (solo only; online has no pause). No continue is offered.

## Progression and difficulty

Twelve circuits, each harder than the last (`tracks.ts`): the Bronze Cup has loops, kickers and the
first sand; Silver adds figure-eight crossings, bridges over the road, a river jump and a split;
Gold mixes all of them. Rivals get faster every race and heavier every cup. The menu's Easy option
(`TUNING.easy`) gives 5 entries instead of 3, slower rivals (0.85 + 0.014, cap 1.0), a weaker
rubber band, no rival nitro at the start, cheaper supplies and a shorter splash, but its races pay
60% of the money (the garage's prices are the same). Across runs the garage is the progression:
the wallet, the upgrade levels and the vehicles are kept (Economy above).

## Scoring and records

Per race passed (top three): 100 / 60 / 35 points for 1st / 2nd / 3rd plus 2 per coin, times the
cup multiplier (x1, x2, x3) (`campaign.ts:placeScore`). Per cup: a trophy bonus 300 / 150 / 75 for
rank 1–3 in the standings, times the multiplier; 500 more for the champion. A 4th place scores
nothing. Higher is better. Online the score is the race's place points (x1) plus coins.

## Modes

- **Solo:** the championship above, against three AI rivals.
- **Online (2 players + 2 bots):** one race on a Silver or Gold Cup circuit picked from `net.seed` (`PlayScene.ts:314`), four equal stock
  cars (2 nitro cans each, no garage, no tyre wear, nothing paid into the wallet). The host simulates the whole race
  including both bots and sends 20 snapshots a second (`online.ts:packSnapshot`); the guest sends
  its steering, throttle, nitro presses and the drift it holds 20 times a second (the host drives
  the guest's car with them), predicts its own car and
  interpolates the others 110 ms behind. Nameplates show both players' names over their cars, a
  HUD chip shows the other player's place, and quick chat is on (`quickChat`). No pause online.

## Content

5 player vehicles and 3 rival vehicles from Kenney Car Kit 3.1 (garage pictures rendered offline
by `render-cars.mjs`). 12 hand-planned circuits in `tracks.ts` (turtle plans of Racing Kit pieces built by `track.ts`), 3
cups, 3 venue looks (park, autumn, desert) decorated from the Nature Kit (`venue.ts`): grandstands,
pits, tents, billboards, the radar and light posts face the nearest road (`faceTrack`; the start's
grandstands and pits face the start straight) and are placed by their real footprint against every
road's barriers (`settle`): a grandstand backs away until a strip of grass about a car length wide
lies before the barrier, any other building only clears the barrier, a building with no room is
left out, and trees keep out of every building; rivers run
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
look-ahead, a fly-in before the lights, skid marks, smoke, dust, nitro glow, a shake on hits; since
1.3.3 it sits 15% closer (`VIEW_SCALE`, `PlayScene.ts`), so the road and the cars look larger in
the same proportion while the driving is unchanged, and it zooms with the road ahead
(`zoomTarget`, `ZOOM`): the sharpest turn of the player's path in the next 9–30 m brings it in to
0.88 of that distance, a straight at speed takes it out to 1.12, easing over about a second. The game opens with its own boot intro
(`intro.ts`, through the core's `intro` hook) instead of the Ayvago brand intro: the Ayvago Games
lockup in the middle, settling at the foot; the start lights over a grid of four cars, lights out,
a launch in tyre smoke; the Apex Cup logo with a shine (5.3 s, skippable by a tap or a key), with
the core's loading bar and percentage under the lockup; when loading takes longer, the last frame
waits with the bar.
The player's platform character is not used (the drivers are inside the cars). Versions: 1.1
drift, 1.1.1 landscape on every device, 1.2 Car Kit vehicles, 1.3 one garage window (vehicles and
upgrades together, also on the menu) and a lasting wallet, upgrades and vehicles, 1.3.3 its own
intro and a closer, dynamic camera.

## Open questions and issues

- Online the score shares the solo leaderboard but can only reach about 100 + coins, far below a
  championship score (`PlayScene.ts:940`); a separate online board would make it comparable.
- A run that reaches the Gold Cup's end always gets `win: true`, even ranked fourth in its standings
  (`PlayScene.ts:830`, "CHAMPIONSHIP OVER"): finishing the championship counts as completing it.
- Since 1.3 the upgrades are kept, so the leaderboard rewards players who have raced longer: a
  maxed car wins the Gold circuits by 2–3 s in the headless check, a new player's first run rarely
  reaches the Gold Cup. If late championships feel too easy, the rivals' pace could follow the
  player's upgrade levels (`rivalSpec`, `campaign.ts:119`); if first runs feel too hard, the first
  levels could be cheaper still (`LIST_PRICE`, `campaign.ts:65`).
