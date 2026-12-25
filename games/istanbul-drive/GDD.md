---
slug: istanbul-drive
title: { en: Istanbul Drive, tr: Cadde Boyu }
engine: phaser-3d
orientation: landscape
structure: timed
modes: [solo]
win: The day's net earnings are at or over the goal of the driver's rank (₺500, 850, 1250 or 1750) at midnight.
ends_when: A working day ends at midnight (14 minutes of play), or when the job still running then is done, at most one game hour later. Free drive has no end; it is left through the pause menu.
won_flag: sometimes
levels: one real quarter of 9 km² (113 km of streets), 4 ranks, 5 cars
session: 14–15 min for a working day; free drive as long as one likes
score: The day's net earnings in lira, pay and tips minus fines and repairs, never below 0.
issues: 4
---

# Istanbul Drive — game design document

## Pitch

Drive a car that behaves like a car through the real streets of Istanbul's Bağdat Avenue and coast
road, take the jobs the neighbourhood offers, and be at the sea when the light turns gold.

## Goal

In a working day (08:00 to midnight): earn at least the goal of the driver's rank. Over many days: rise
from Rookie to Legend, buy all five cars, better the best day. In free drive: no goal, only the city.

## Core loop

1. The garage (`screens.ts`): pick or buy a car and its colour, start the day or set off freely.
2. Columns of light stand at the kerb, up to four at a time. Drive into one and stop: the job is taken.
3. Drive it the way the job wants: smoothly, in time, at a steady pace, or to a view in good light.
4. One to five stars, pay and tip; a row of good jobs pays more. Fines and repairs are taken off.
5. At midnight the day's account, then the result screen; the money goes to the wallet, the rank may rise.

## Controls

- **Keyboard:** ↑ or W gas, ↓ or S brake (held at a standstill: reverse), ← → or A D steer, Space
  handbrake, C camera, B look back, M map, H horn, R back on the road, Q / E gears (either one switches
  to manual), G automatic again, Esc or P pause. Listed in `keyHelp` (`main.ts`).
- **Touch:** the shared car steering (arrows, wheel or tilt, picked on the menu) on the left; pedals `gas`
  and `brake`, round `camera`, `horn` and `recover` on the right. A tap on the small map opens the big one.
- **Gamepad:** triggers are analogue gas and brake, the stick steers, A handbrake, B look back, X horn,
  Y camera, LB / RB gears, Back map, R3 back on the road, Start pause (`main.ts` `gamepad`).

## Rules and mechanics

The simulation (`drive.ts`, `traffic.ts`, `folk.ts`, `day.ts`, `law.ts`) knows nothing of the screen; the
checks in `tools/istanbul-drive/check-*.ts` play it without one.

- **The map** (`map.ts`, `public/assets/ayvago/istanbul-drive/map.bin`): the streets, one-way rules, speed
  limits, buildings, parks, shore, stations, crossings and piers between Fenerbahçe and Bostancı as
  OpenStreetMap has them, heights from SRTM. Bağdat Avenue is one way towards Kadıköy, the coast road
  one way towards Bostancı. Floors that the map does not know, trees, lamps and shops are filled in by rule.
  At the edge of the area a word, and after 4.5 s outside the car is put back; in the sea after 0.9 s.
- **The car** (`drive.ts`, 240 steps a second): a stiff body with six degrees of freedom on four wheels. Each
  wheel has its own spring, damper, brake and tyre; grip falls beyond the peak slip and is shared between
  steering and braking. Engine torque curve, clutch, gearbox, differentials, engine braking, stall-free
  idle. ABS, traction and stability control only in the three new cars. Weight moves under braking and in
  bends; the car can slide, lift a wheel and roll over. 13 kinds of ground with their own grip, dry and wet
  (asphalt 1.00 / 0.74, sand 0.50, grass 0.56 / 0.42), times each car's worth off the road.
- **The five cars** (`cars.ts`), the studio's own designs:

  | Car | Kind | Weight | Drive | Price | Best at |
  |---|---|---|---|---|---|
  | Leylak 1300 (1973) | retro saloon, 4 gears, no helpers | 1010 kg | rear | owned | regularity runs ×1.5 |
  | Kaçkar 4x4 (1998) | off-roader on a frame, 6 gears | 1880 kg | all four | ₺1,200 | photos ×1.6, sand and grass |
  | Poyraz GT (2025) | modern turbo saloon, 8 gears | 1540 kg | rear | ₺2,800 | every job a little |
  | Lodos X (2024) | diesel SUV, 8 gears | 2120 kg | all four | ₺4,500 | parcels ×1.45 |
  | Mehtap V12 (2025) | super-luxury limousine, 8 gears | 2480 kg | all four | ₺9,000 | passengers ×1.9 |

- **Damage** is to the car only: dents where it was hit, broken lamps, a bent wheel that pulls, less
  engine power. A diagram beside the instruments shows it. Beyond repair by the road (health under 10%)
  or on its roof for 4 s: the tow truck takes the car to the nearest of four workshops (₺250 and 45
  minutes). A workshop repairs for ₺20 to 260 and 15 minutes; stop in its column.
- **Traffic** (`traffic.ts`): saloons, taxis, vans, minibuses and buses keep lane and distance, indicate,
  stop at lights and for people, park at the kerb; somebody is at the wheel, and buses and minibuses carry people. Hit one and it slides away and stands with its hazards on.
- **People** (`folk.ts`): keep to the pavements (a divided street is crossed in two halves), stroll, talk, look at their phones, wait at the kerb, cross, sit on benches, open umbrellas in the rain. Nobody is ever hit: they jump aside
  in time and a hard rule keeps everybody outside the car's outline.
- **Street furniture** (`surface.ts`): cones, signs, benches, bollards and lamp posts give way when hit hard
  enough and stay down; trees and walls do not. The garden walls and fences in front of the houses
  (`fences.ts`) hold a car as they look; hedges only slow it down.
- **Hours and weather** (`look.ts`): light from morning to night, street lamps, 45% chance of one spell of
  rain in a day, wet roads with less grip and reflections.
- **Offers** (`day.ts` `stays`): up to four at a time. One goes to someone else after five hours of the day or
  when it is far behind, but never while it is the way's target or within 450 m of the car.
- **Jobs** (`day.ts`), pay before the car's factor:
  - *Passenger:* ₺70 + 0.14 a metre. Mood falls with hard braking, cornering or gas (over about
    0.45 g) and with every knock.
  - *Parcel:* ₺50 + 0.12 a metre + 25 a drop, one to three drops. Knocks break it, lateness costs.
  - *Regularity run:* ₺70 + 0.13 a metre, three to five gates to pass on time, early is as bad as late. The
    clock stands still at a red light.
  - *Photo:* ₺75, at ten views, each once a day. Judged by the light (best about 17:54) and the car's state.
- **Stars** pay 35, 65, 90, 100, 100% and tip 0, 0, 5, 22, 45%. From the second job in a row with four stars or
  more each adds 10%, up to 50%.
- **Fines** (`law.ts`, `day.ts`): red light 60, wrong way 50, speed camera (ten, on the map) 60 and more from
  9 km/h over the limit, felled furniture 25 each, people had to jump 40, crash 40.
- **Back on the road** (R) costs 7 minutes of the day.

## How a round ends

A working day ends in one place: the clock in `games/istanbul-drive/day.ts:101` (midnight with no job
running, or 01:00 at the latest) → `finish` at `games/istanbul-drive/PlayScene.ts:184` → the day's account
→ `endGame({ win, title })` at `games/istanbul-drive/PlayScene.ts:186` when the player presses OK.

| Condition at the end of the day | Title | `win` |
|---|---|---|
| net earnings reach the goal, the rank rises by one | RANK UP / RÜTBE ATLADIN | true |
| net earnings reach the goal, already Legend | GOAL REACHED / HEDEF TAMAM | true |
| net earnings under the goal | DAY OVER / GÜN BİTTİ | false |

Reaching the goal earlier ends nothing: a banner says so and the day goes on. Leaving through the pause menu
ends nothing either: the money earned so far stays in the wallet, the day is not counted and sends no score.
Free drive never ends. There is no rewarded continue.

## Progression and difficulty

- Four ranks with goals of ₺500, 850, 1250 and 1750; a day won raises the rank by one, a day lost lowers
  nothing. Better cars pay more for the job they suit, so the wallet is what makes the higher goals easy.
- No Easy / Normal switch: the choice of car, automatic or manual gears and the helpers of the new cars do that.
- Saved in the browser (`istanbuldrive:meta`, `meta.ts`): car, cars owned, colours, wallet, rank, days, best
  day, camera, gears, free drive's hour and sky, the hints already shown.
- **Balance** (`check-day.ts`, a test driver at the speed limit without traffic, twelve days per car): ₺765 to
  2,075 a day and 3 to 7 jobs.

## Scoring and records

The score is the day's net earnings (higher is better), one leaderboard. `scoring.maxScore` is 15,000. The
wallet is separate; the result screen's 2× reward adds to the wallet only, never to the score.

## Modes

Solo: a working day, or free drive with the hour (morning, noon, sunset, night) and the sky (clear, rain)
of the player's choice, no jobs, pay, fines or score, directions to any place on the map.

## Content

One hand-checked extract of the real map: 2,372 pieces of street (1,243 of them, 113 km, open to the
player's jobs), 9,275 buildings, 55 junctions with lights, 128 crossings, 23,000 trees, 3,700 lamps, 75 bus stops, 22 places
known by name, 10 photo views, 4 workshops, 10 speed cameras. Built by `tools/istanbul-drive/` from public
data. The area's mosques stand in their places as part of the city's architecture; they are not
entered, take no part in jobs and take no damage. Cars, shops and firms are invented; no real make, brand or shop is shown.

## Session length

`HOUR` = 52.5 s, so 08:00 to midnight takes 14 minutes, a little less with repairs, up to 53 s more with a job
still running.

## Presentation

3D (three.js), modern style, dressed as a classic dashboard: walnut, chrome, stitched leather and cream dials
(`theme.ts`, Sansita Swashed). Cars, traffic, people, trees, street furniture, facades and ground are the
studio's own work, modelled with Blender and painted by script. The cars have cut panel gaps, lamps with
depth behind their glass, leather, cloth, wood and carbon in the cabin and clocks and screens that work; paint and
glass mirror the street around them. The people's steps are worked out, not played back (`gait.ts`): a foot is set down and
stays where it is until it is lifted, and hips, knees, trunk and arms follow from that at any speed. Near houses get balconies, frames, porches and roofs of their own, near
roads cracks, patches, drains and tyre marks. Three cameras: behind, bonnet, driver's seat. Engines, tyres, wind, rain and the city are synthesised in `audio.ts`; short effects come from Juhani
Junkala's pack. Landscape on every device: a road needs width, and three mirrors, dials and pedals do not fit
an upright phone. On a slow device the picture gives up pixels, then shadows, the finer layers of every surface and
the nearest cars' full shapes, then some of the traffic (`pace.ts`, five steps); a browser that draws without a
graphics card starts at the last step. Streets, solid walls and rules are the same at every step.
It does not use the player's platform character.

## Open questions and issues

1. The balance was measured with a test driver without traffic, not with players: the goals of the two upper
   ranks may need a second look (`games/istanbul-drive/day.ts:19`).
2. The money of a day left through the pause menu stays in the wallet (`games/istanbul-drive/PlayScene.ts:165`):
   friendly to short visits, but a day can be left just before a loss.
3. Building heights are from the map where it has them and estimated elsewhere; a facade is a type, not a
   portrait of the real house.
4. The pad passes `scripts/gamepad-test.mjs`, but `gamepad` is not listed in `game.json` until it has been
   tried on a real pad.
