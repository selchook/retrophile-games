---
slug: purple-sector
title: { en: Purple Sector, tr: Mor Sektör }
engine: phaser-3d
orientation: landscape
structure: campaign
modes: [solo]
win: Season, the most points after round 8 (champion); quick race, first place; hot laps, a lap under the circuit's purple time.
ends_when: A season ends after its eighth race, a quick race at the flag after 3, 5 or 8 laps, hot laps after three laps. Nothing else ends a run.
won_flag: sometimes
levels: 8 circuits; a season of 8 rounds
session: 4–7 min for a quick race of 3 laps, 5 min for hot laps, 45–55 min for a whole season (saved after every round)
score: Season points × 100; quick race place + places gained + clean race + lap pace; hot laps 10 000 × ideal lap / best lap. One leaderboard each.
issues: 4
---

# Purple Sector — game design document

## Pitch

Open-wheel racing with the ideas that make the real thing exciting (tyres, tow, pit stops, rain, a
purple sector on the timing screen) in a form anyone can pick up in one lap.

## Goal

In a race: finish ahead of eleven rivals. In a season: the most points after eight rounds. In hot
laps: a lap quicker than the circuit's purple time, then quicker than your own ghost. Over many runs:
the purple mark on all eight circuits, a title, better scores on three leaderboards.

## Core loop

1. The garage (`screens.ts` `HubScreen`): season, quick race or hot laps; the team; the driving aids.
2. The mode's screen: the season's calendar and table, or the circuit with laps, weather and tyres.
3. Season only: one flying lap for the grid (or skip it and start last), then the grid with the tyre choice.
4. On the road: brake where the line turns red, get a tow, spend the battery on the straight, pass,
   look after the tyres, pit when the engineer or the sky says so.
5. The result, line by line; then the next round, or the result screen.

## Controls

- **Keyboard:** ↑ or W throttle, ↓ or S brake, ← → or A D steer, Space boost, 1 2 3 4 call a pit stop
  for soft, medium, hard or rain tyres (the same key again cancels), F the engineer's choice, C the
  camera, B look back, R back on the road, Q / E gears (manual only), Esc or P pause. Listed in
  `keyHelp` (`main.ts`) and shown beside the dash in the first race.
- **Touch:** the shared car steering (arrows, wheel or tilt, picked on the menu) on the left; pedals
  `gas` and `brake`, round `boost`, `camera` and `pit` on the right. `pit` opens four tyre discs.
- **Gamepad:** right and left trigger are analogue throttle and brake, the stick steers, A boost,
  B look back, X pit, Y camera, LB / RB gears, Back recover, Start pause (`main.ts` `gamepad`). Not
  listed in `game.json` `controls`.

## Rules and mechanics

The numbers are in `defs.ts`, the circuits in `circuits.ts` and `track.ts`, the session in `race.ts`; the
simulation runs in steps of 1/60 s and knows nothing of the screen.

- **The car** (`CAR`): grip grows with speed (cornering `mu + aero · v²`, the same for brakes and
  traction), so fast bends are taken faster than they look and slow ones need real braking. About
  320 km/h at the end of the longest straights.
- **Aids** (the garage, saved): the racing line full, in the bends only, or off; it turns amber and red
  where the car is too fast. Brake help brakes for the bend ahead. Gears automatic or manual (keyboard
  and gamepad; the automatic is always used on touch).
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
  stop takes 2.5 s and up to 2.2 s more for repairs. New tyres and a whole car. No stop on the last lap.
- **Weather:** dry, wet, rain that comes, rain that stops. A drying road favours whoever changes first.
- **Contacts:** cars push each other aside, walls slow the car and a hard hit damages it (up to 13% less
  grip and 10% more drag). A car that is stuck or faces the wrong way for 2.6 s is put back on the road.
- **Track limits:** all four wheels beyond the white line at speed. In a race every third warning adds
  3 s to the final time; in qualifying and hot laps the lap is deleted.
- **Rivals** (`ai` in `race.ts`): each uses a share of the car's grip between `tail` and `best` by skill,
  follows the racing line, uses tow, wing and battery, pulls out to pass by nerve, makes small mistakes,
  and stops for worn or wrong tyres. There is no rubber band.
- **Timing:** three sectors a lap. Purple is the best of all, green the player's own best, yellow slower.
- **Difficulty** (`TUNING`): Normal, rivals at 75–89.5% of the grip and 0.22 mistakes a minute. Easy,
  60–73% and 0.5, with 5% more grip and 3% more power for the player and a start that never spins.

## How a round ends

All endings go through one call, `over` at `games/purple-sector/PlayScene.ts:315`, which calls
`endGame({ win, title, board })` when the player presses CONTINUE on the last results panel
(`results`, `games/purple-sector/PlayScene.ts:295`).

| Mode (board) | Condition | Title | `win` |
|---|---|---|---|
| Season (`season`) | most points after the eighth race (the player ahead on equal points) | CHAMPION! / ŞAMPİYON! | true |
| Season | any other place | SEASON OVER / SEZON BİTTİ | false |
| Quick race (`race`) | first at the flag, penalties counted | RACE WON! / YARIŞI KAZANDIN! | true |
| Quick race | second or third | PODIUM! / PODYUM! | false |
| Quick race | fourth to twelfth | RACE FINISHED / YARIŞ BİTTİ | false |
| Hot laps (`trial`) | the best valid lap beats the purple time | PURPLE LAP! / MOR TUR! | true |
| Hot laps | it does not, or no lap was valid (score 0) | LAPS DONE / TURLAR TAMAM | false |

Rounds one to seven of a season are not endings: the result leads back to the calendar and the season is
saved. Leaving through the pause menu ends nothing: a race left is not counted and a season waits where it was.
There is no rewarded continue; no run has a fail state.

## Progression and difficulty

- A season's rounds go from Pinewood Ring to Crown Park; its weather is drawn from the season's seed, wetter
  where it often rains (`skyOf` in `meta.ts`; never at Copper Canyon, one round in two at Harbor Nine).
- Every circuit, team and mode is open from the start. The teams differ in looks only.
- Saved in the browser (`purplesector:meta`): the season in hand (one for Normal, one for Easy), best hot lap
  and best place per circuit, the garage's choices; the best lap's ghost per circuit
  (`purplesector:ghost:<id>`). Easy keeps no records and no ghosts.
- **Balance** (`check.ts`, Normal, three laps from eighth place): a pilot at 98% of the limit ends between
  first and ninth, one at 90% eighth to twelfth; a steady keyboard player with brake help ends on the
  podium. In Easy that keyboard player wins everywhere.

## Scoring and records

Higher is better on all three boards (`score.ts`, `meta.ts`).

- **Season:** 30, 24, 20, 17, 14, 12, 10, 8, 6, 4, 2, 1 points by place, +1 for the fastest lap and +1 for the
  front of the grid (for rivals too); × 100. At most 25 600 (`scoring.maxScore`).
- **Quick race:** the place's points × 100 × 1 / 1.3 / 1.6 for 3 / 5 / 8 laps, 50 for every place gained
  from the eighth, 300 for a clean race (no hard knock, no damage, no track limits warning), up to 1000 for the best lap's pace
  (all at the ideal lap, none at 20% over). At most 6 650.
- **Hot laps:** 10 000 × ideal lap / best valid lap. The purple time is 4.5% over the ideal lap.

## Modes

Solo, Easy or Normal. No online play.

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
  of each circuit are built in code (`land.ts`, `ground.ts`, `scenery.ts`, `sights.ts`).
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
- From the cockpit the driver's gloved hands hold the steering wheel and the arms follow it
  (`driver.ts`); the wheel's own display shows gear, speed, revs, clock, place, lap, battery, wing and tyre
  (`cars.ts` `display`), so the dash at the foot of the screen steps aside (`hud.ts` `cockpit`). On a computer
  at full quality the mirrors show the road behind (`mirrors.ts`); elsewhere the glass reflects the sky.
- Six liveries, helmets, carbon and rubber are drawn by shaders and small painted sheets (`carskin.ts`).
- A device that falls under about 26 frames a second gets a lighter picture by itself, in three steps
  (`pace.ts`): a softer picture first, then no sun shadows (the patches under the cars stay).
- A timing-screen theme in carbon and purple, Exo 2 for the display face; the race tower, sector strip,
  circuit map, dash and engineer's radio are the HUD (`hud.ts`).
- Engine, wind, kerbs, tyres and rain are synthesised in `audio.ts`; no music on the road, the title and
  selection tracks on the screens.
- The driver wears a helmet, so the platform character is not used.

## Open questions and issues

- The season has no rubber band, so a player who masters Normal wins most rounds; a harder third level is
  worth a thought if the leaderboard bunches at the top (`games/purple-sector/defs.ts` `TUNING`).
- RETRY from the pause in a season drives the same round again from the same grid
  (`games/purple-sector/PlayScene.ts:66`), so a patient player can polish every round. Accepted: a season is
  long, and a crash in the seventh round should not spoil it.
- Changing the difficulty on the menu changes which season is running; both are kept, but nothing on the
  calendar says which one is shown (`games/purple-sector/meta.ts` `seasonOf`).
- Two players in one race over the platform's rooms (as in Apex Cup) would suit the quick race; not built.
