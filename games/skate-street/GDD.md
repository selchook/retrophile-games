---
slug: skate-street
title: { en: Skate Street, tr: Kaykay Sokağı }
engine: phaser-3d
orientation: adaptive
structure: campaign
modes: [solo]
win: Clear course 8 in a tour run that started on course 1.
ends_when: The last board is lost in a bail (tour or endless), or course 8's clear card is closed (FINISH TOUR).
won_flag: sometimes
levels: 8 courses in 5 districts + an endless street
session: 1–9 min (a course is 61–65 s on Normal, 74–78 s on Easy; a full tour about 9 min)
score: Tour, each course once at its best in the run (banked combos, stickers, finish bonus); endless, the same plus 1 per metre.
issues: 2
---

# Skate Street — game design document

## Pitch

A 3D street-skating run: the board rolls on by itself down a three-lane street and you pick the
line, ollie over what is in the way, grind rails, ledges and benches, fly off ramps with flips and
grabs and keep a combo alive with manuals between the pieces.

## Goal

In one course: reach the finish arch with boards left and as big a score as possible (1–3 stars).
Over a tour run: clear the courses from the start course to course 8 without losing every board;
from course 1 that wins the tour. On the endless street: get as far and score as much as possible
before the boards run out. Over many runs: stars and bests per course, a best tour and endless score.

## Core loop

Read the street ahead → change lanes / ollie / pick a rail or ramp → trick (grind, flip, grab,
manual) → land clean → roll half a second to bank the combo (or manual on to the next piece) →
collect stickers → reach the finish.

## Controls

- **Keyboard:** ←/→ or A/D switch lanes; Space, ↑ or W ollie; J or X flips the board in the air;
  hold K to grab; hold ↓ or S to manual; Esc or P pauses. The keys are listed in `keyHelp`
  (`games/skate-street/main.ts:24`) and shown once when the first ride starts (`showKeyHelp`).
- **Touch:** the core floating stick anywhere on the screen (`Controls({ joystick: true })`): one
  flick left or right is one lane, up ollies, down holds a manual. On the right, house icon buttons
  (`TouchPad` in `games/skate-street/hud.ts`): JUMP (ollie), SPECIAL (flip), USE as a hand (grab,
  held) and MANUAL (held); each follows its own finger.
- **Gamepad:** the core mapping (A = Space ollie, B = X flip, X = J flip, Y = K grab, stick / D-pad
  = arrows: left / right lanes, up ollie, down manual, Start pauses). Not listed in `game.json`
  `controls` (not run through the gamepad test yet).
- **Screens:** the street map, the course-clear card and the coach take arrows, Enter / Space and
  Esc, and taps.

## Rules and mechanics

All rules are in the fixed-step simulation `games/skate-street/sim.ts` (1/60 s steps, no browser),
which the play scene, the autopilot (`bot.ts`) and the balance check (`balance.ts`) all run.

- **Rolling:** the board moves forward by itself. Speed on a course: `v0 + vPerCourse·(n−1) +
  vRise·progress` (Normal 9.6 m/s at course 1, +0.42 per course, +2.8 over a course; Easy 8.4,
  +0.3, +1.8; `defs.ts:46`). Three lanes 2.2 m apart; a lane change takes about 0.17 s.
- **Ollie:** 8.2 m/s up, gravity 26 m/s² (about 0.63 s in the air). An ollie over something scores
  15 but adds nothing to the multiplier.
- **Obstacles** (`course.ts`): pallets, steps, pads and wooden decks can be landed on; fences,
  parked cars and slow riders (a skater and a scooter that roll the same way) are walls. Running
  into the front of anything not landable, or a wall at body height, is a bail. Coming down a hair
  short of a piece's edge (under 0.3 m below its top) catches it (`sim.ts`, stepAir).
- **Grinds:** rails (50-50, 75), high rails (smith, 110), ledges (boardslide, 85) and benches (bench
  grind, 80), plus 38 points per metre ground. A grind locks when the board comes down on the
  piece or pops onto its start; ollie or a lane change jumps off.
- **Ramps:** kickers and quarter pipes launch the rider (3.5 + 0.55·speed m/s, quarter 3 + 0.8·v);
  ollie on the ramp pops harder (+1.8). Air longer than 0.45 s off a ramp adds Big Air (60 + 110/s).
- **Air tricks:** the flip button cycles kickflip (100, 0.4 s), heelflip (110), shove-it (80, 0.34 s)
  and 360 flip (220, 0.58 s) through a combo; a grab (indy, melon, tail grab) is held with the grab
  button and grows 14 points per tenth of a second past 0.2 s. Landing while a flip still has more
  than the landing window to turn (Normal 0.07 s, Easy 0.17 s) is a bail ("landed mid-flip").
- **Manual:** held on the ground or as you land: 50 + 70/s, at most 3.2 s (Easy 4.6 s); the combo
  does not bank while you manual, so it carries on to the next piece.
- **Combo:** every trick adds its points (a repeat of the same trick is worth 0.6× each time, down
  to 0.2×); the multiplier is the number of different tricks in it (ollie excluded), up to ×10. It
  is banked into the score after 0.5 s rolling on the ground (Easy 0.75 s).
- **Stickers:** 100 each, on the street, over ramps and along rails.
- **Bail:** the combo is lost and one board with it; the rider tumbles for 1.3 s, then rides on
  with the pieces ahead cleared for 26 m and 1.9 s of invulnerability. In the first ride's skate
  school a bail costs no board (`PlayScene.ts:525`).
- **Finish:** crossing the course's end adds 1000 + 300 per board in hand.
- **Boards:** 3 on Normal, 5 on Easy at the start of a run; a cleared course gives one back, up to
  that number (`PlayScene.ts:608`). Boards carry from course to course in a tour run.

## How a round ends

- **Win:** course 8 is cleared in a tour run that started on course 1; its clear card shows FINISH
  TOUR, which ends the run with "THE STREETS ARE YOURS!", `win: true`
  (`games/skate-street/PlayScene.ts:619`, `PlayScene.ts:629`).
- **Banked:** course 8 is cleared in a tour run that started on a later course: FINISH TOUR ends it
  with "TOUR COMPLETE", `banked: true` (not a win; `PlayScene.ts:630`).
- **Loss (tour):** the last board goes in a bail (`sim.ts:484`); once the tumble is over the
  simulation sets `over` (`sim.ts:495`) and the scene ends the run with "OUT OF BOARDS"
  (`PlayScene.ts:385`, `PlayScene.ts:649`).
- **Loss (endless):** the same, with "END OF THE ROAD" (`PlayScene.ts:646`). **The endless street
  cannot be won:** it has no finish line and only ends when the boards run out.
- **Other:** leaving through the pause menu. A rewarded continue (opt-in on the result screen) gives
  one board back and the ride goes on (`PlayScene.ts:658`, `sim.ts:520`).

Every run carries its leaderboard: `board: 'tour'` or `'endless'` (`PlayScene.ts:653`).

## Progression and difficulty

- **Tour:** 8 courses (`defs.ts`, `COURSES`), each of 18–19 sections from `sections.ts` laid in a
  fixed order with two empty rows between them. Later courses start faster (+0.42 m/s each on
  Normal) and use harder sections (cars across lanes, gauntlets, slow riders, high rails, big lines).
  Clearing a course opens the next on the map (`meta.unlocked`). A run starts on any open course
  and continues course by course to 8; between courses the map shows only this run's courses (the
  next one, or a replay of one already cleared in the run).
- **Endless:** sections drawn from three tiers that open at 700 m and 1800 m; the district changes
  every 520 m (plaza, boardwalk, schoolyard, freight yard, night street); the speed ramps from 9.6
  to 16.5 m/s over 3200 m (Easy 8.4 to 13.5 over 4200 m).
- **Easy / Normal** (`difficulty: true`, one `TUNING` table in `defs.ts:45`): Easy has 5 boards, a
  slower start and ramp, a wider flip landing window, a smaller hit box, an easier rail snap, longer
  manuals and a longer banking grace.

## Scoring and records

- Course points: banked combos, stickers (100) and the finish bonus (1000 + 300 per board).
- **Tour score** (sent to the `tour` board): each course of the run counts once, at the best this
  run rode it; a replay of a course in the same run only adds what beats that best
  (`PlayScene.runScore`). Stars per course: 1 for the finish, 2 and 3 at the course's thresholds
  (`defs.ts`, 15 000–24 500 and 30 000–34 000).
- **Endless score** (the `endless` board): banked combos, stickers and 1 per metre.
- Higher is better. Saved locally (`meta.ts`): open courses, stars and best per course, the endless
  best and longest ride, the last course and mode, whether the skate school was seen.

## Modes

Solo only. TOUR and ENDLESS, chosen on the street map after PLAY (the only place). Two leaderboards
(`game.json` `platform.boards`: `tour`, the default, and `endless`).

## Content

- 8 hand-built courses (`defs.ts` `COURSES`), 35 sections of 3-lane rows (`sections.ts`).
- 5 districts with their own sky, fog, light, street surface and side dressing (`defs.ts`
  `DISTRICTS`, `street.ts`).
- Balance (`npx tsx games/skate-street/balance.ts 20`): on every course and both difficulties the
  good bot finishes 100% with 3 stars (Normal 48 000–68 000 points), a casual bot finishes 100% with
  1–2 stars (14 000–25 000), random input finishes none. Endless (`--endless`): the good bot rides
  about 4.5 km on Normal and 11 km on Easy, the casual bot about 3.5 km and 7.5 km, random input
  150–210 m.

## Session length

A course takes 61–65 s on Normal and 74–78 s on Easy (course length ~690–760 m at the speeds above,
from `balance.ts`); a full tour from course 1 is about 9 minutes plus the cards. An endless run is
typically 2–6 minutes.

## Presentation

3D (`@core/three`), modern style. Kenney Mini Skate 2.0 for every skate piece, the parked car, the
scooter and the skate clips; Kenney City Kit (commercial, suburban, industrial, roads) and Nature Kit
for the street sides; Mini Characters as passers-by who cheer big combos and the finish; the
player's platform character as the rider. Own menu theme (`theme.ts`): Bangers (SIL OFL), a
spray-paint skin, concrete boards, poster cards, an asphalt frame with road markings and stickers in
the corners, asphalt HUD chips; themed street map, course-clear card and skate school coach. A live
rider cruising the endless street behind the menu. Juice: grind sparks, landing dust, confetti,
speed lines, slow motion on big landings, camera shake and a red flash on bails, praise words,
points flying from the rider. Sound: rolling and grind loops cut from Kenney Foley (pitch by
speed), Kenney impacts per landing surface, Juhani Junkala's effects for stickers, combos, the
finish and the UI, a synthesized crowd cheer.

## Open questions and issues

- The good autopilot chains very long combos with manuals (one bank in several hundred metres), so
  its scores are far above the three-star thresholds; the thresholds are set from the casual bot
  and are a guess for human play (`defs.ts`, `COURSES[].stars`).
- Endless on Normal: at the 16.5 m/s top speed even the good bot loses its boards in the gauntlet
  section (fences across two lanes) after about 3–4.5 km; that is the intended wall, but it may
  feel abrupt (`defs.ts` `ENDLESS_TIERS`, `sections.ts` `gauntlet`).
