---
slug: purple-sector
title: { en: Purple Sector, tr: Mor Sektör }
engine: phaser-3d
orientation: landscape
structure: campaign
modes: [solo, online-2p]
win: Season, the most points after round 8 (champion); quick race, first place; hot laps, a lap under the circuit's purple time; online, ahead of the friend.
ends_when: A season ends after its eighth race, a quick race at the flag after 3, 5 or 8 laps or when a wheel comes off (Adaptive), hot laps after three laps, an online race when both are home or one is out.
won_flag: sometimes
levels: 8 circuits; a season of 8 rounds
session: 4–7 min for a quick race of 3 laps, 5 min for hot laps, 45–55 min for a whole season (saved after every round)
score: Season points × 100 × rivals' worth; quick race place × worth + places gained + clean race + lap pace; hot laps 10 000 × ideal lap / best lap. One leaderboard each.
issues: 5
---

# Purple Sector — game design document

## Pitch

Open-wheel racing with the ideas that make the real thing exciting (tyres, tow, pit stops, rain, a
purple sector on the timing screen) in a form anyone can pick up in one lap.

## Goal

In a race: finish ahead of eleven rivals. In a season: the most points after eight rounds. In hot
laps: a lap quicker than the circuit's purple time, then quicker than your own ghost. Over many runs:
the purple mark on all eight circuits, a title, better scores on three leaderboards. Online: finish ahead of
the friend, among ten computer rivals.

## Core loop

1. The garage (`screens.ts` `HubScreen`): season, quick race or hot laps; the team; the driving aids.
2. The mode's screen: the season's calendar and table, or the circuit with laps, weather and tyres.
3. Adaptive only: the car's set-up for this circuit (cornering, hybrid or straight), with the engineer's pick marked.
   Season only: one flying lap for the grid (or skip it and start last), then the grid with the tyre choice.
4. On the road: brake where the line turns red, get a tow, spend the battery on the straight, pass,
   look after the tyres, pit when the engineer or the sky says so.
5. The result, line by line; then the next round, or the result screen.

## Controls

- **Keyboard:** ↑ or W throttle, ↓ or S brake, ← → steer, Space boost, 1 2 3 4 call a pit stop
  for soft, medium, hard or rain tyres (the same key again cancels), F the engineer's choice, C the
  camera, B look back, R back on the road, Q gear up and A gear down (1.7, owner request; + and − do the same; the
  first press takes the box over, G gives it back to the automatic), Esc or P pause. A sits under Q, so A and D do
  not steer. Listed in `keyHelp` (`main.ts`) and shown beside the dash
  in the first race.
- **Touch:** the shared car steering (arrows, wheel or tilt, picked on the menu) on the left; pedals
  `gas` and `brake`, round `boost`, `camera` and `pit` on the right, and `gearup` / `geardown` while the garage's
  gears are set to manual. `pit` opens four tyre discs.
- **Online:** no pause; the pause button's corner holds the quick chat (T on the keyboard). While its panel is
  open the car is driven for the player at an easy pace.
- **Gamepad:** right and left trigger are analogue throttle and brake, the stick steers, A boost,
  B look back, X pit, Y camera, LB / RB gear down / up, Back recover, Start pause (`main.ts` `gamepad`). Not
  listed in `game.json` `controls`.

## Rules and mechanics

The numbers are in `defs.ts`, the circuits in `circuits.ts` and `track.ts`, the session in `race.ts`; the
simulation runs in steps of 1/60 s and knows nothing of the screen.

- **The car** (`CAR`): grip grows with speed (cornering `mu + aero · v²`, the same for brakes and
  traction), so fast bends are taken faster than they look and slow ones need real braking. About
  320 km/h at the end of the longest straights.
- **Aids** (the garage, saved): the racing line full, in the bends only, or off; it turns amber and red
  where the car is too fast. Brake help brakes for the bend ahead. Gears automatic or manual (keys, touch and
  gamepad).
- **Set-up** (`setup.ts`, 1.6, owner request; Adaptive and online, Easy drives the neutral car): three set-ups tuned for
  each circuit on its own. *Cornering* has more wing: more grip the faster the bend, 7% less tyre wear, the best car
  on a wet road, 9 to 23 km/h less at the end of the straight than the hybrid. *Straight* has less: 11 to 26 km/h
  more to pass with, more sliding, 10% more wear. *Hybrid* is the car between them. No set-up is best everywhere:
  good pilots gain 0.12 to 0.24 s a lap with Straight at Saltwind Bay, Copper Canyon and Tulip Fields and 0.17 to
  0.20 s with Cornering at Lantern City, Highmoor Pass and Crown Park; Pinewood Ring and Harbor Nine want the hybrid,
  every wet race wants wing. The screen before qualifying, a quick race, hot laps or the online start shows each
  set-up's wings, ride height, top speed and lap time and marks the engineer's pick (`setupAdvice`). A season's
  round is raced with the set-up it was qualified with. `check.ts` drives all three on every circuit and compares
  them with the numbers on the screen.
- **Start:** five lights, a wait of 0.4 to 1.8 s, lights out. The throttle opened more than 0.3 s too
  early spins the wheels (not in Easy); opened within about 0.3 s of the moment it is a great start: a
  little more traction and a quarter of the battery.
- **Tow** (`towOf`): up to 24% less drag within 48 m behind a car.
- **Wing** (`wingOf`): opens by itself on the marked straights, 15% less drag: in a race only within a
  second of the car ahead, from the second lap on and only on a dry road; alone on the road always.
- **Boost battery:** 6.5 s when full; filled by braking and very slowly on the road.
- **Tyres** (`TYRE`): soft (grip 1.035, wear 5.8% per km), medium (1.0, 3.4%), hard (0.972, 2.0%), rain
  (0.85 dry but 0.84 soaked, where the others fall to about 0.6). Grip fades slowly with wear and
  sharply in the last quarter.
- **Pit stop:** call it at any point of the lap; the car turns in by itself, the lane drives itself, the
  stop takes 4.4 s (`stop.ts`: 2.5 s before 1.6, longer so that the crew's work can be seen; the same for every car)
  and longer for repairs: 1.4 to 3 s for a new front wing, 1 to 3 s for a new rear wing, up to 4.5 s for bent suspension (`repair` in
  `damage.ts`). New tyres and a whole car. No stop on the last lap.
- **Weather:** dry, wet, rain that comes, rain that stops. A shower builds up (1.6, owner request; `soak` in `race.ts`):
  the sky darkens for 22 s, single drops fall, then steady rain, a downpour about three quarters of a minute after the
  first drop, and the road takes the water in slowly. The engineer announces the clouds, the first drops and the moment
  the road wants rain tyres. It dies away over half a minute. A drying road favours whoever changes first.
- **Contacts** (1.7, owner request; `body.ts`, `clash` in `race.ts`): every car, the rivals' too, is a body with mass
  and spin on four tyres. In a hit the two swap momentum at the point where they touch: speed, angle and the corner
  decide the push and the spin, nothing is won in it (`crash-check.ts` proves momentum and energy over 20,000 random
  hits). A hard one throws a car off its line: it is *adrift*, a free body whose tyres slide, bite again when it
  straightens and lose more on grass and gravel; it rocks on its springs, smokes, leaves four black lines and can
  meet a barrier or another car on the way. Barriers work the same, whichever end hits.
- **Getting back** (`rescue.ts`): a rival has no magic. Its driver steers into the slide, brakes when it cannot be
  caught, comes to a stop, looks for traffic, turns or backs out and drives back to the line; or the car is broken
  and stays where it stopped, retired. The others see it: they lift and go round. A retired car leaves the road only
  when nobody can see it.
- **Damage** (`damage.ts`), always to a car, never to a person; in Easy the player's car takes none, the rivals' do:
  1. *Front wing*: half, then all of it breaks off. Less grip, most of all in fast bends. *Rear wing* (1.7): a hard hit
     from behind, or a barrier met backwards, takes it off: the tail slides in fast bends and there is no wing to open
     on the straights.
  2. *Tyre*: a hard touch on a wheel can puncture it; it goes flat in about seven seconds, the car slows down
     and pulls to that side, and can limp to the pits.
  3. *Suspension*: bends by degrees. The steering wheel sits crooked, the car pulls and shakes; a long repair.
  4. *Wheel*: only a very hard hit on suspension that is already bent through (over 9 m/s at that corner). The
     wheel rolls away, the car coasts to a stop and is out of the race. Alone on the road (qualifying, hot laps)
     a wheel never comes off.
  The rivals break in the same way and retire too (about one in four races). A diagram of the car beside the dash
  shows what is broken, and the engineer says it.
- **Contacts, Easy:** arcade for the player's car only: it takes about half of a push, is never thrown off and never
  breaks, and bounces off walls. A rival that is hit slides, spins and may lose a part like in Adaptive.
- **Reverse:** holding the brake at a standstill rolls the car back; the tail goes to the side the wheel is turned to
  (1.6: it used to go the other way).
- A player's car that is stuck or faces the wrong way for 2.6 s, or gets nowhere for 6 s, is put back on the road.
- **Track limits:** all four wheels beyond the white line at speed. In a race every third warning adds
  3 s to the final time; in qualifying and hot laps the lap is deleted.
- **Rivals** (`ai` in `race.ts`): each uses a share of the car's grip between `tail` and `best` by skill,
  follows the racing line, uses tow, wing and battery, pulls out to pass by nerve, makes small mistakes,
  and stops for worn or wrong tyres or for damage. Their pace never changes during a race.
- **Timing:** three sectors a lap. Purple is the best of all, green the player's own best, yellow slower.
- **Difficulty** (`TUNING`, `adapt.ts`): two levels that are also two ways to race.
  - *Adaptive* (the default, simulation, ranked): full contacts and damage. The rivals start at 75–89.5% of the
    grip with 0.22 mistakes a minute; after each race their pace follows the player's place and best lap, between
    53–70% and 86–97% (`learn`, `tuneFor`). Only the rivals change: the car, the damage and the lap times are the
    same for everybody. The result shows the pace of the next race, 1 to 10.
  - *Easy* (arcade, not ranked): rivals at 60–73% with 0.5 mistakes, 5% more grip and 3% more power for the
    player, a start that never spins and no damage to the player's car.

## How a round ends

Solo endings go through one call, `over` at `games/purple-sector/PlayScene.ts:437`, which calls
`endGame({ win, title, board })` when the player presses CONTINUE on the last results panel
(`results`, `games/purple-sector/PlayScene.ts:411`). Online endings go through `overDuel` at
`games/purple-sector/PlayScene.ts:221`, or through the core when the friend leaves.

| Mode (board) | Condition | Title | `win` |
|---|---|---|---|
| Season (`season`) | most points after the eighth race (the player ahead on equal points) | CHAMPION! / ŞAMPİYON! | true |
| Season | any other place | SEASON OVER / SEZON BİTTİ | false |
| Quick race (`race`) | first at the flag, penalties counted | RACE WON! / YARIŞI KAZANDIN! | true |
| Quick race | second or third | PODIUM! / PODYUM! | false |
| Quick race | fourth to twelfth | RACE FINISHED / YARIŞ BİTTİ | false |
| Quick race | a wheel came off (Adaptive only) | OUT OF THE RACE / YARIŞ DIŞI KALDIN | false |
| Hot laps (`trial`) | the best valid lap beats the purple time | PURPLE LAP! / MOR TUR! | true |
| Hot laps | it does not, or no lap was valid (score 0) | LAPS DONE / TURLAR TAMAM | false |
| Online (`race`) | ahead of the friend in the final table; a retired car is behind | YOU WIN! / KAZANDIN! | true |
| Online | behind the friend | YOU LOSE / KAYBETTİN | false |
| Online | the friend left the room (core) | Opponent left / Rakip ayrıldı | true |

Rounds one to seven of a season are not endings: the result leads back to the calendar and the season is
saved. A round the player's car did not finish gives no points and the season goes on. Leaving through the
pause menu ends nothing: a race left is not counted and a season waits where it was.
There is no rewarded continue.

An online race closes (`settled` in `online.ts`) 3 s after both are home, 5 s after one of the two is out (the
other has won) or when the time of the second one runs out: 40 s and 8 s a lap after the first is home. The host
sends the table, so both screens show the same one.

## Progression and difficulty

- A season's rounds go from Pinewood Ring to Crown Park; its weather is drawn from the season's seed, wetter
  where it often rains (`skyOf` in `meta.ts`; never at Copper Canyon, one round in two at Harbor Nine).
- Every circuit, team and mode is open from the start. The teams differ in looks only.
- Saved in the browser (`purplesector:meta`): the season in hand (one for Adaptive, one for Easy), best hot lap
  and best place per circuit, the set-up last driven on each circuit, the garage's choices; the best lap's ghost per circuit
  (`purplesector:ghost:<id>`). Easy keeps no records and no ghosts.
- **Balance** (`check.ts`, the starting pace, three laps from eighth place): a pilot at 98% of the limit ends
  between first and ninth, one at 90% eighth to twelfth. With Adaptive (`balance.ts`, twenty races each) pilots
  from 79% to 99% all settle around the front half of the field within a few races. In Easy a steady keyboard
  player with brake help wins everywhere.

## Scoring and records

Higher is better on all three boards (`score.ts`, `meta.ts`).

- **Season:** 30, 24, 20, 17, 14, 12, 10, 8, 6, 4, 2, 1 points by place, +1 for the fastest lap and +1 for the
  front of the grid (for rivals too); each round × 100 × what its rivals are worth (`worth`: 0.7 for the slowest,
  1 at the start, 1.35 for the fastest). At most 34 560 (`scoring.maxScore`).
- **Quick race:** the place's points × 100 × 1 / 1.3 / 1.6 for 3 / 5 / 8 laps × the rivals' worth, 50 for every place gained
  from the eighth, 300 for a clean race (no hard knock, no damage, no track limits warning), up to 1000 for the best lap's pace
  (all at the ideal lap, none at 20% over). At most 8 330. Out of the race: only the lap pace counts.
- **Online race:** scored like a quick race on the same board, the rivals worth 0.95 (`DUEL_WORTH`).
- **Hot laps:** 10 000 × ideal lap / best valid lap. The purple time is 4.5% over the ideal lap.

## Modes

Solo, Easy or Adaptive, and online for two.

**Online race** (`room.ts`, `online.ts`; ayvago.com's rooms, a friend joins with the invite link): the host picks
circuit, laps and weather and starts; both pick their colours, tyres and set-up and see each other's colours and tyres
at once (the set-up stays a secret). The two
start seventh and eighth, in turns on a rematch, among ten computer rivals of one fixed pace (`TUNING.online`), with
the simulation's contacts and damage.
- Each player's car is computed on their own device, so the steering never lags. Twenty times a second the two games
  tell each other where their car is; the host's game drives the rivals and sends them ten times a second.
- A contact between the two players breaks at most the wing: with the delay of the line nobody loses a race to it.
- The friend's car carries their name, is cyan in the tower and on the map, and is followed by the cameras once the
  player is home. The grid waits until both circuits are loaded (at most 25 s).
- No pause, no season, no records or ghosts. The rivals' pace learns nothing from it.

## Content

Eight circuits, laid out by hand as control points in `circuits.ts` and smoothed in `track.ts`:

| Circuit | Length | Bends | Purple time | Character |
|---|---|---|---|---|
| Pinewood Ring / Çamlık Ringi | 4.1 km | 11 | 1:16.7 | fast forest track |
| Saltwind Bay / Tuzrüzgârı Koyu | 3.9 km | 11 | 1:18.0 | by the sea, plenty of braking |
| Copper Canyon / Bakır Kanyon | 4.5 km | 11 | 1:29.0 | red rocks, climbs and drops, never wet |
| Lantern City / Fener Şehri | 3.7 km | 13 | 1:23.6 | night, narrow streets, close walls |
| Highmoor Pass / Yayla Geçidi | 4.5 km | 13 | 1:23.6 | mountain road, flowing bends |
| Tulip Fields / Lale Ovası | 4.4 km | 7 | 1:18.9 | flat and very fast |
| Harbor Nine / Dokuzuncu Liman | 4.9 km | 16 | 1:37.1 | among containers, often wet |
| Crown Park / Taç Parkı | 4.5 km | 12 | 1:23.3 | autumn park, every kind of bend |

Six teams of two cars, twelve drivers (the player takes the second seat of the chosen team). All teams,
drivers, sponsors and circuits are invented; no real series, team, driver, brand or circuit is named or drawn.

## Session length

A lap takes 1:15 to 1:45, so a race of three laps is 4 to 5 minutes with its start, and 8 laps 11 to 14.
Hot laps are an out lap and three laps. A season is eight times a flying lap and a race.

## Presentation

- 3D (three.js) with the studio's own car (three levels of detail), trees, skies, ground and buildings
  (`docs/assets/purple-sector.txt`, `tools/purple-sector/`); terrain, kerbs, stands, pit buildings and the sights
  of each circuit are built in code (`land.ts`, `ground.ts`, `scenery.ts`, `stands.ts`, `sights.ts`).
- The car has the proportions of a real top-class open-wheeler since 1.2 (owner request; the published rules
  were the guide, no real team's car): a high, flat, square-shouldered deck from the dashboard to the front axle,
  a broad nose with a blunt tip 1.2 m ahead of it, a full-width front wing with tall endplates, and fins over the
  front tyres that steer with them (`cars.ts` `guards`). In the cockpit, painted head-rest wings and black padding
  run along both sides, a carbon cowl arches over the steering wheel and the footwell stays dark.
- Landscape on every device since 1.1.1 (owner request): ayvago.com asks a phone held upright to be turned
  and pauses the race meanwhile. On a phone the race tower shows seven rows round the player in larger
  letters (`hud.ts` `PHONE`).
- Four cameras (near, far, roll hoop, cockpit) and a trackside view after the flag. Phones draw fewer
  trees, simpler rivals and only the player's shadow.
- A pit stop is worked by people since 1.6 (owner request): three at each wheel (gun, old wheel off, new wheel on), a jack
  at either end, two on the fuel hose, one with the sign, one with an extinguisher, and two who bring the halves of a new
  front wing when it is broken. They run out of the garage as the car comes down the lane, kneel, lift it, change the
  wheels, fuel it, let it down and carry everything back. `crew.ts` is the choreography on the timeline of `stop.ts`,
  `rig.ts` works out every joint from what the hands hold and where the feet stand, `crewview.ts` draws them (two crews
  at once, three levels of detail), and `crew-check.ts` checks without a screen that hands reach, feet do not slide and
  nothing jumps. The figures are the studio's own (`tools/purple-sector/build-crew.py`). The chase cameras swing round to
  the side of the car for the stop; the garages behind have lit rooms.
- The driver is a whole person too: beside the car in the garage in overall, gloves, helmet and racing boots, and in the
  cockpit view a small picture from the footwell shows the boots on the brake and the throttle (`pilot.ts`; 1.6, owner
  request).
- Rain (1.6, `rain.ts`): streaks as long as a camera's shutter makes them, crowns and rings where drops hit the road,
  drops on the visor, the cars mirrored in the wet asphalt, rear lamps glowing in the spray.
- The cockpit camera keeps close to the steering wheel at any speed (1.6): it still leans with braking, throttle and
  bends, but no longer slides back.
- From the cockpit the driver's gloved hands hold the steering wheel and the arms follow it
  (`driver.ts`); the wheel's own display shows gear, speed, revs, clock, place, lap, battery, wing and tyre
  (`cars.ts` `display`), so the dash at the foot of the screen steps aside (`hud.ts` `cockpit`). The mirrors show the
  road behind on every device (1.7, owner request: phones had plain grey glass; `mirrors.ts`): a smaller picture every
  third frame on a phone, less often on a device that falls behind. From outside the glass reflects the sky.
- Every wheel follows the ground under it (1.7, `springs.ts`): over grass, gravel and kerbs each one rises and drops on
  its own and the body rolls and pitches after them. The fins over the front tyres are bolted to the wheel, so they
  move with it (they used to stand still).
- Six liveries, helmets, carbon and rubber are drawn by shaders and small painted sheets (`carskin.ts`).
- The stands are full of people since 1.5 (owner request): 9,000 to 12,000 on every circuit, in the stands, on
  grass banks and in the pit lane, from eight figures rendered from three sides in 21 moments
  (`tools/purple-sector/build-crowd.py`) that sit, clap, film, wave and jump. A car that comes by at speed brings
  them up, the start, a gained place and the flag excite everyone, a wave runs along the stands in quiet laps, and in
  the rain umbrellas open where there is no roof (`crowd.ts`, `stands.ts`; `view.ts` `excite`). About 270 cloth
  flags with the teams' and the game's own designs wave in hands, on poles and on the roofs (`flags.ts`); a marshal
  waves the chequered one at the line. No national flags.
- On the grid the steering wheel, the driver's hands and the front wheels already follow the player's input (1.5,
  `race.ts` `tick`); the car stands still until the lights go out.
- Behind the menu one car takes a slow lap of a circuit, another one on every visit (1.5, owner request;
  `menu.ts`, `game.json` `menuScenes`), seen by five calm cameras that keep it clear of the panels.
- A device that falls under about 26 frames a second gets a lighter picture by itself, in three steps
  (`pace.ts`): a softer picture first, then no sun shadows (the patches under the cars stay).
- A timing-screen theme in carbon and purple, Exo 2 for the display face; the race tower, sector strip,
  circuit map, dash and engineer's radio are the HUD (`hud.ts`).
- The engines are real since 1.4 (owner request): loops cut from a CC0 recording of racing V8s at 18,000 revs a
  minute (`tools/purple-sector/build-engine.py`), idling, at low, middle and high revs and with the throttle shut,
  played in step as one sound (`engine.ts`). A gear change cuts the ignition for 30 ms and lands with the recorded
  blow; on the way down each gear blips and the overrun cracks; the pit lane has its limiter. The player's own car and
  the three nearest others are heard, each from its place, with Doppler, duller from the front and from far, and
  darker inside the helmet. `node tools/purple-sector/listen.mjs <folder>` writes a race as sound files.
- The automatic box changes down later than it changed up (`defs.ts` `gearOf`), so it never hunts between two gears.
- Wind, kerbs, tyres, rain and the electric boost are synthesised in `audio.ts`; no music on the road, the title and
  selection tracks on the screens.
- The driver wears a helmet, so the platform character is not used.

## Open questions and issues

- The fastest Adaptive rivals drive at 97% of the grip. A pilot above that still wins most rounds; worth a look
  if the leaderboard bunches at the top (`games/purple-sector/adapt.ts` `HIGH`).
- RETRY from the pause in a season drives the same round again from the same grid
  (`games/purple-sector/PlayScene.ts:85`), so a patient player can polish every round. Accepted: a season is
  long, and a crash in the seventh round should not spoil it.
- Changing the difficulty on the menu changes which season is running; both are kept, but nothing on the
  calendar says which one is shown (`games/purple-sector/meta.ts` `seasonOf`).
- When one of two online players is out on the first lap, the other's race ends with it, also over 8 laps
  (`games/purple-sector/online.ts` `settled`). Accepted: nobody should watch for ten minutes.
- The online contact is felt on both screens by itself, so the two may see a light touch slightly differently
  (`games/purple-sector/race.ts` `clash`).
