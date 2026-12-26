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
levels: one real quarter of 9 km² (113 km of streets), 165 cafés, restaurants and shops to walk into, 4 ranks, 5 cars
session: 14–15 min for a working day; free drive as long as one likes
score: The day's net earnings in lira, pay and tips minus fines and repairs, never below 0.
issues: 4
---

# Istanbul Drive — game design document

## Pitch

Drive a car that behaves like a car through the real streets of Istanbul's Bağdat Avenue and coast
road, get out where the job asks for it, walk into the cafés and boutiques of the avenue, and be at the sea
when the light turns gold.

## Goal

In a working day (08:00 to midnight): earn at least the goal of the driver's rank. Over many days: rise
from Rookie to Legend, buy all five cars, better the best day. In free drive: no goal, only the city.

## Core loop

1. The garage (`screens.ts`): pick who drives (Deniz or Ada) and their leather gloves (none, black, tan or wine; free,
   only looks), pick or buy a car and its colour, start the day or set off freely. The driver stands beside the car,
   greets, holds both hands up when the gloves change, and gets in as the day begins.
2. Columns of light stand at the kerb, up to five at a time. Drive into one and stop: the job is taken.
3. Drive it the way the job wants: smoothly, in time, at a steady pace, or to a view in good light. For some of
   them stop, get out and walk: to the counter of a café, to a guest at a table, to somebody's front door.
4. One to five stars, pay and tip; a row of good jobs pays more. Fines and repairs are taken off.
5. At midnight the day's account, then the result screen; the money goes to the wallet, the rank may rise.

## Controls

- **Keyboard:** ↑ or W gas, ↓ or S brake (held at a standstill: reverse), ← → or A D steer, Space
  handbrake, C camera, B look back, M map, H horn, R back on the road, Q / E gears (either one switches
  to manual), G automatic again, F out of the car, Esc or P pause. On foot (`footpad.ts`): the arrows or WASD walk where
  the camera looks from, Shift runs, Space jumps, the mouse held down (or Q / E) looks about, F near the car gets in and
  before a bench sits down (F again, Space or a step gets up), R stands beside the car again. Listed in `keyHelp` (`main.ts`).
- **Touch:** the shared car steering (arrows, wheel or tilt, picked on the menu) on the left; pedals `gas`
  and `brake`, round `camera`, `horn` and `recover` on the right, and `walk` while the car stands. On foot a stick rises
  under the left thumb, the right half of the screen looks about, `dash` runs, `jump` jumps, and `drive` gets back in; before a
  bench the same button shows `sit`. A tap on the small map opens the big one.
- **Gamepad:** triggers are analogue gas and brake, the stick steers, A handbrake, B look back, X out of the car and
  back in, Y camera, LB / RB gears, L3 horn, Back map, R3 back on the road, Start pause (`main.ts` `gamepad`). On foot
  the left stick walks, the right one looks about, the right trigger runs, A jumps, X gets in or sits down.

## Rules and mechanics

The simulation (`drive.ts`, `traffic.ts`, `folk.ts`, `onfoot.ts`, `day.ts`, `law.ts`) knows nothing of the screen; the
checks in `tools/istanbul-drive/check-*.ts` play it without one.

- **The map** (`map.ts`, `public/assets/ayvago/istanbul-drive/map.bin`): the streets, one-way rules, speed
  limits, buildings, parks, shore, stations, crossings and piers between Fenerbahçe and Bostancı as
  OpenStreetMap has them, heights from SRTM. Road widths are estimates, so a house that would stand on the asphalt is
  cut back in line with the street (507 of them). Bağdat Avenue is one way towards Kadıköy, the coast road
  one way towards Bostancı. Floors that the map does not know, trees, lamps and shops are filled in by rule.
  At the edge of the area a word, and after 4.5 s outside the car is put back; in the sea after 0.9 s.
- **The car** (`drive.ts`, 240 steps a second): a stiff body with six degrees of freedom on four wheels. Each
  wheel has its own spring, damper, brake and tyre; grip falls beyond the peak slip and is shared between
  steering and braking. Engine torque curve, clutch, gearbox, differentials, engine braking, stall-free
  idle. ABS, traction and stability control in every car (gentler in the two old ones), and the front wheels never turn
  far past what their tyres can hold: a street corner taken at full lock slides about 5°, dry or wet. Weight moves
  under braking and in bends; the car can still slide on the handbrake, lift a wheel and roll over. 13 kinds of ground with their own grip, dry and wet
  (asphalt 1.00 / 0.74, sand 0.50, grass 0.56 / 0.42), times each car's worth off the road.
- **The five cars** (`cars.ts`), the studio's own designs:

  | Car | Kind | Weight | Drive | Price | Best at |
  |---|---|---|---|---|---|
  | Leylak 1300 (1973) | retro saloon, 4 gears, good modern tyres | 1010 kg | rear | owned | regularity runs ×1.5 |
  | Kaçkar 4x4 (1998) | off-roader on a frame, 6 gears | 1880 kg | all four | ₺1,200 | photos ×1.6, sand and grass |
  | Poyraz GT (2025) | modern turbo saloon, 8 gears | 1540 kg | rear | ₺2,800 | every job a little |
  | Lodos X (2024) | diesel SUV, 8 gears | 2120 kg | all four | ₺4,500 | parcels ×1.45 |
  | Mehtap V12 (2025) | super-luxury limousine, 8 gears | 2480 kg | all four | ₺9,000 | passengers ×1.9 |

- **The driver** (`driver.ts`, `hero.ts`, `heroes.ts`, `fingers.ts`): Deniz or Ada sits in the car in every view. Both hands turn the wheel, by
  pushing and pulling, and let go and take hold again when it turns far; every finger closes until it lies on the rim,
  the lever or the stalk, and loosens when the wheel runs back; the right one works the gear lever (or the
  selector), the left one the indicator and the horn; the feet go from pedal to pedal. The head looks into the
  bend, at the mirrors and over the shoulder when reversing, and the body leans and nods with the weight of the car.
- **Out of the car** (`outing.ts`, `boarding.ts`, `onfoot.ts`): the car stands and the door has room. A hand opens the door, the legs
  swing out over the sill, the driver ducks under the roof, stands up and pushes it shut; the other way round they take
  the handle, step in, sit down and pull it shut. Guests do the same on their side. On foot they gather speed and
  lose it (walk 1.55, jog 3.7, sprint 5.6 m/s while the breath lasts, 2.2 at most indoors), turn step by step, wider the
  faster they go, climb kerbs and steps, and are stopped by walls, tables, trees and cars. The camera follows over the
  shoulder and never looks through a wall; on a bench it comes round to the sitter's face.
- **A body with weight** (`onfoot.ts`, `gait.ts`): the player's body is moved by speeds and forces, not by a script.
  - *Jump:* off the ground at 2.75 m/s from a stand and 3.05 m/s at a run (some 40 to 47 cm high, a fifth less speed
    indoors), it flies as gravity has it, hardly steers in the air, and the knees take the landing: the harder, the deeper.
  - *Running into something:* what the wall, the table or the car takes of the speed goes through the body. From 1.9 m/s
    lost the chest gives and the arms fly; from 4.3 m/s (a sprint straight into a wall) it sits down hard, gets on one
    knee and up again after about 2.3 s. Nobody is hurt and nothing is lost by it but time.
  - *People:* a shoulder that brushes somebody pushes both; they step to the side they are on already, and say so when it
    was hard. People give way to a runner.
  - *Cars:* a slow one makes them step back with a hand up, one that comes faster than 8 m/s makes them roll out of its way
    (not with their hands full). No car ever hits anybody, the player included.
  - *Loose parts:* trunk, shoulders, arms and the hem of coats and skirts hang on springs: they lag behind a start, swing on
    after a stop, lean into a bend; a long sprint leaves them short of breath.
- **Benches:** any free bench by the road can be sat on, with empty hands. Pedestrians leave that bench alone meanwhile.
- **Houses of taste** (`venues.ts`, `venueview.ts`): 165 of the shop fronts on Bağdat Avenue are patisserie-cafés (43),
  restaurants (37), fashion houses (29), tailors (18), shoe and bag shops (20) and jewellers (18), under 32 invented
  names, each with its own front, lettering, colours, lamps and furnished room; 80 have a terrace. All can be walked
  into, at any hour. Guests sit and talk, waiters go round, the staff greet whoever comes in (`company.ts`, `manners.ts`).
- **Damage** is to the car only: dents where it was hit, broken lamps, a bent wheel that pulls, less
  engine power. A diagram beside the instruments shows it. Beyond repair by the road (health under 10%)
  or on its roof for 4 s: the tow truck takes the car to the nearest of four workshops (₺250 and 45
  minutes). A workshop repairs for ₺20 to 260 and 15 minutes; stop in its column.
- **Traffic** (`traffic.ts`): saloons, taxis, vans, minibuses and buses keep lane and distance, indicate,
  stop at lights and for people, park at the kerb; somebody is at the wheel, and buses and minibuses carry people. Hit one and it slides away and stands with its hazards on.
- **People** (`folk.ts`, `folkview.ts`): ten figures in clothes of many colours (a student in a fisherman's sweater with a backpack, a man with a beard
  and rolled sleeves, a business suit, an old gentleman in a flat cap, a woman in jeans, a dotted summer dress, a trouser suit, a
  grandmother in a long skirt, two runners), each with a face, a build, an age and a walk of their own. They keep to the pavements (a divided street is crossed in two halves), stroll, talk, look at their phones, wait at the kerb, cross, sit on benches, open umbrellas in the rain. Nobody is ever hit: they jump aside in time,
  the nimble ones in a roll, and a hard rule keeps everybody outside the car's outline.
- **Street furniture** (`surface.ts`): cones, signs, benches, bollards and lamp posts give way when hit hard
  enough and stay down; trees and walls do not. The garden walls and fences in front of the houses
  (`fences.ts`) hold a car as they look; hedges only slow it down.
- **Hours and weather** (`look.ts`): light from morning to night, street lamps, 45% chance of one spell of
  rain in a day, wet roads with less grip and reflections.
- **Offers** (`day.ts` `stays`): up to five at a time, two of them at most with a part on foot. One goes to someone else after five hours of the day or
  when it is far behind, but never while it is the way's target or within 450 m of the car.
- **Jobs** (`day.ts`), pay before the car's factor:
  - *Passenger:* ₺70 + 0.14 a metre. Mood falls with hard braking, cornering or gas (over about
    0.45 g) and with every knock.
  - *Parcel:* ₺50 + 0.12 a metre + 25 a drop, one to three drops. Knocks break it, lateness costs.
  - *Regularity run:* ₺70 + 0.13 a metre, three to five gates to pass on time, early is as bad as late. The
    clock stands still at a red light.
  - *Photo:* ₺75, at ten views, each once a day. Judged by the light (best about 17:54) and the car's state.
  - *Order (on foot):* ₺105 + 0.13 a metre. Collect it at the counter of a café or restaurant, carry it to the car, hand it
    over at a front door or, one time in three, at a shop's counter. Cared for like a parcel once it is in hand.
  - *Shopping run (on foot):* ₺165 + 0.13 a metre, between 09:30 and 21:00. Two shops of different kinds, then a door.
  - *VIP guest (on foot):* ₺125 + 0.15 a metre. Meet the guest at the table or in the shop, walk to the car together; they
    get in on their side. Then like a passenger, to another café or restaurant or to a known place.
  Things and people are really there: bags hang from the hands, boxes are held in both, both lie on the seat
  on the way (`cargo.ts`, `errand.ts`, `escort.ts`). A passenger's mood only counts while they sit in the car.
- **Stars** pay 35, 65, 90, 100, 100% and tip 0, 0, 5, 22, 45%. From the second job in a row with four stars or
  more each adds 10%, up to 50%.
- **Fines** (`law.ts`, `day.ts`): red light 60, wrong way 50, speed camera (ten, on the map) 60 and more from
  9 km/h over the limit, felled furniture 25 each, people had to jump 40, crash 40.
- **Back on the road** (R) costs 7 minutes of the day.

## How a round ends

A working day ends in one place: the clock in `games/istanbul-drive/day.ts:123` (midnight with no job
running, or 01:00 at the latest) → `finish` at `games/istanbul-drive/PlayScene.ts:227` → the day's account
→ `endGame({ win, title })` at `games/istanbul-drive/PlayScene.ts:229` when the player presses OK.

| Condition at the end of the day | Title | `win` |
|---|---|---|
| net earnings reach the goal, the rank rises by one | RANK UP / RÜTBE ATLADIN | true |
| net earnings reach the goal, already Legend | GOAL REACHED / HEDEF TAMAM | true |
| net earnings under the goal | DAY OVER / GÜN BİTTİ | false |

On foot at midnight the day ends the same way. Reaching the goal earlier ends nothing: a banner says so and the day goes on. Leaving through the pause menu
ends nothing either: the money earned so far stays in the wallet, the day is not counted and sends no score.
Free drive never ends. There is no rewarded continue.

## Progression and difficulty

- Four ranks with goals of ₺500, 850, 1250 and 1750; a day won raises the rank by one, a day lost lowers
  nothing. Better cars pay more for the job they suit, so the wallet is what makes the higher goals easy.
- No Easy / Normal switch: the choice of car, and automatic or manual gears do that.
- Saved in the browser (`istanbuldrive:meta`, `meta.ts`): who drives, their gloves, car, cars owned, colours, wallet, rank, days, best
  day, camera, gears, free drive's hour and sky, the hints already shown.
- **Balance** (`check-day.ts`, a test driver at the speed limit without traffic, who walks the walking jobs too, twelve
  days per car): ₺730 to 2,715 a day (₺1,295 to 2,065 in the middle, by the car) and 3 to 7 jobs.

## Scoring and records

The score is the day's net earnings (higher is better), one leaderboard. `scoring.maxScore` is 15,000. The
wallet is separate; the result screen's 2× reward adds to the wallet only, never to the score.

## Modes

Solo: a working day, or free drive with the hour (morning, noon, sunset, night) and the sky (clear, rain)
of the player's choice, no jobs, pay, fines or score, directions to any place on the map; the cafés and shops are
open to stroll into.

## Content

One hand-checked extract of the real map: 2,372 pieces of street (1,243 of them, 113 km, open to the
player's jobs), 9,275 buildings, 55 junctions with lights, 128 crossings, 23,000 trees, 3,700 lamps, 75 bus stops, 22 places
known by name, 10 photo views, 4 workshops, 10 speed cameras, 165 cafés, restaurants and shops with rooms to walk into. Built by `tools/istanbul-drive/` from public
data. The area's mosques stand in their places as part of the city's architecture; they are not
entered, take no part in jobs and take no damage. Cars, shops and firms are invented; no real make, brand or shop is shown.

## Session length

`HOUR` = 52.5 s, so 08:00 to midnight takes 14 minutes, a little less with repairs, up to 53 s more with a job
still running.

## Presentation

3D (three.js), modern style, dressed as a classic dashboard: walnut, chrome, stitched leather and cream dials
(`theme.ts`, Sansita Swashed). Cars, traffic, trees, street furniture, facades and ground are the
studio's own work, modelled with Blender and painted by script. The people, the two drivers included, are dressed by the studio's scripts
from the CC0 bodies, clothes, hair and skins of MakeHuman and its community, with bags, caps, gloves, dyes and patterns of our own. The cars have cut panel gaps, lamps with
depth behind their glass, leather, cloth, wood and carbon in the cabin and clocks and screens that work; paint and
glass mirror the street around them. The people move the way people were recorded (`clips.ts`, `motion.ts`: 19 movements of Quaternius' CC0 Universal Animation Library, from
standing, talking, walking, jogging and sprinting to sitting down, landing, rolling and getting up), and the game sets those movements on
the ground (`gait.ts`): a foot is set down and stays where it is until it is lifted, at any speed, on kerbs and steps, and hips and
knees follow from that; the driver's hands find the wheel, the lever, the door and what they carry in the same way. Near houses get balconies, frames, porches and roofs of their own, near
roads cracks, patches, drains and tyre marks. The avenue's houses of taste have carved, tiled or panelled fronts, raised letters, awnings,
chandeliers, cake counters, dressed figures and set tables, with the light of their lamps worked out beforehand. Four cameras: behind,
bonnet, driver's seat, and over the shoulder on foot. Engines, tyres, wind, rain and the city are synthesised in `audio.ts`; short effects come from Juhani
Junkala's pack. Landscape on every device: a road needs width, and three mirrors, dials and pedals do not fit
an upright phone. On a slow device the picture gives up pixels, then shadows, the finer layers of every surface and
the nearest cars' full shapes, then some of the traffic (`pace.ts`, five steps); a browser that draws without a
graphics card starts at the last step. Streets, solid walls and rules are the same at every step.
It does not use the player's platform character: the two drivers are figures of this game.

## Open questions and issues

1. The balance was measured with a test driver without traffic, not with players: the goals of the two upper
   ranks may need a second look (`games/istanbul-drive/day.ts:22`).
2. The money of a day left through the pause menu stays in the wallet (`games/istanbul-drive/PlayScene.ts:207`):
   friendly to short visits, but a day can be left just before a loss.
3. Building heights are from the map where it has them and estimated elsewhere; a facade is a type, not a
   portrait of the real house.
4. The pad passes `scripts/gamepad-test.mjs`, but `gamepad` is not listed in `game.json` until it has been
   tried on a real pad.
