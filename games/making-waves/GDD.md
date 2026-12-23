---
slug: making-waves
title: { en: Making Waves, tr: Dalga Dalga }
engine: phaser-3d
orientation: adaptive
structure: campaign
modes: [solo]
win: Have the highest total of the six after the fourth event of a regatta (first on the podium).
ends_when: Every regatta ends after its fourth event, at the ceremony; first place is the win, any other place a loss. No event can stop a regatta early.
won_flag: sometimes
levels: 3 harbours, 4 events in each
session: 6–8 min for a regatta, 60–100 s per event
score: Per event 600 / 480 / 390 / 310 / 240 / 180 for the place + up to 400 for the time or the trick score; at most 4000 per regatta.
issues: 3
---

# Making Waves — game design document

## Pitch

A day at the regatta. Four water sports in a row, each with its own craft and its own feel: a
speedboat that jumps, a wakeboard on a rope, a sailing boat that lives off the wind and an airboat
that slides. Five rivals, one cup, and three harbours with bigger and bigger waves.

## Goal

In an event: finish ahead of the rivals, and quickly (or with many tricks), for the most points. In
a regatta: the highest total after four events. Over many regattas: the podium in every harbour, all
ten race boats, better records.

## Core loop

1. The harbour screen (`screens.ts` `HarbourPanel`): pick one of the open harbours and the race boat.
2. An event card (`EventCard`): what the event wants and its buttons. START, 3 2 1 GO.
3. The event: the player holds the gas, steers and uses the event's buttons (on the wakeboard the tow
   boat sets the pace).
4. The results board (`ResultsBoard`): the event's order and points, the regatta's table, a record or
   a new boat. NEXT RACE.
5. After the fourth event the ceremony on the water, then the result screen.

## Controls

- **Touch:** the shared car steering (arrows, wheel or tilt, picked on the menu) on the left, the
  event's icon buttons on the right (`PlayScene.pad`): the green `gas` pedal in every event but the
  wakeboard; race `boost` (gives gas too) and `slide`, wakeboard `jump` and `special` (grab), sailing
  `sail` (the balloon sail), slalom `brake`.
- **Keyboard:** ← → or A D steer; ↑ or W is the gas (on the wakeboard it jumps); Space, Z or Enter is
  the first button; ↓, X or Shift the second;
  arrows and Enter work the boards; Esc pauses. Listed in `keyHelp` (`main.ts`) and shown along the
  bottom of the first event.
- **Gamepad:** the core mapping (stick, A, B, Start); not listed in `game.json` `controls`.

## Rules and mechanics

The numbers are in `defs.ts`, the courses in `course.ts`, the boats' physics in `craft.ts`; the
simulation runs in steps of about 1/60 s and knows nothing of the screen.

- **All boats:** go only while the gas is held (since 1.1). Without it a motor boat glides to a stop, a
  sailing boat's sail flaps and it slows; the brake held at rest backs a motor boat up slowly. After a
  few seconds without gas a tip says which key or pedal it is.
- **Collisions** (`craft.ts` `crash`, `course.ts` `solids`): the floats of the ropes, the slalom's
  buoys and the legs of the finish and checkpoint arches are solid for every boat, the rivals'
  included. A float is knocked aside and costs little speed, a buoy or a leg throws the boat back and
  turns it towards open water, with a sound, a splash and a rocking buoy or balloon. The race's arches
  stand on the straightest water near each quarter of the lap.
- Outside the buoy line the shallows slow them, and
  further out a push turns them back. Wrong way or far off for a while: put back on the centre line.
- **Speedboat race** (`Fleet`, 3 laps, six boats): yellow arrows give a free push; ramps throw the
  boat into the air, which fills the boost gauge, as does a real slide (SLIDE in a bend); BOOST burns
  it for a third more speed. Rivals far ahead ease off a little and rivals far behind push on
  (`rubber`). Boats bump, nobody sinks.
- **Wakeboard** (`wake.ts`, 2 laps behind a tow boat at a steady speed): hold JUMP to crouch and let
  go to pop: small on flat water, high on one of the two crests of the wake (POP), highest off a ramp.
  In the air steering spins, JUMP again flips, GRAB holds the board. The board must come down within
  42° of straight (62° on Easy) and not in the middle of a flip. A trick is worth its parts × 1.25
  when combined, × 1.2 off the wake, × 1.1 off a ramp, × the run multiplier (+0.2 per trick without a
  fall, at most ×2) and less when the same trick is repeated. Rings give 20. A fall or a buoy costs
  2.4 s (1.7 s) and the multiplier. Rivals' scores are drawn before the start and tick up with the run.
- **Sailing** (2 laps, six boats): speed comes from the angle to the wind (`polar`): almost nothing
  straight into it, best across it. The balloon sail helps from 102° off the wind and hurts closer to
  it. Dark gusts add up to a quarter more. The wind of each course is chosen so that most of the lap is
  open and one leg is a beat.
- **Airboat slalom** (1 lap, alone): pass every pair of buoys on the arrow's side; a gate missed adds
  3 s (2 s). The hull barely grips, so it is turned early and slowed before the gate. The rivals' runs
  are worked out before the start and the quickest is shown as a ghost.
- **An event always closes:** 25 s after the last rival is home (35 s after the slowest slalom time)
  the player is placed last with TIME'S UP (`fleet.ts:163`).
- **Difficulty** (`TUNING`): Easy slows the rivals to 92%, takes 30% off their trick scores, forgives
  more landings, makes misses and falls cheaper and starts the race with a fuller boost gauge.

## How a round ends

A round is one regatta. Its four events always run to their end (`PlayScene.showResults`,
`games/making-waves/PlayScene.ts:471`), then the ceremony decides (`ceremony`, `:505`). All endings
go through one call, `leavePodium` at `games/making-waves/PlayScene.ts:534`:
`endGame({ win: finalPlace === 1, title, board: harbour })`, on a tap or Enter, or by itself after
5.4 s.

| Ending | Condition | Title | `win` |
|---|---|---|---|
| Cup | highest total (the player ahead on equal points) | REGATTA CHAMPION! / REGATA ŞAMPİYONU! | true |
| Second | one rival has more | SECOND PLACE! / İKİNCİ OLDUN! | false |
| Third | two rivals have more | THIRD PLACE! / ÜÇÜNCÜ OLDUN! | false |
| Off the podium | fourth to sixth | REGATTA OVER / REGATA BİTTİ | false |

Leaving through the pause menu ends nothing: the regatta is dropped, medals won so far stay.

## Progression and difficulty

- **Harbours:** Sunny Bay (waves 0.42), Container Port (0.5, rivals +2.2%), Twilight Fjord (0.62,
  rivals +4.4%). A podium in one opens the next (`meta.ts` `isOpen`).
- **Boats:** each top-three place in an event is a medal; the ten race boats open at 0, 0, 2, 4, 6, 9,
  12, 16, 20 and 25 medals. They trade speed, acceleration and turning; the last ones are better all
  round. Only the speedboat race uses the chosen boat.
- **Balance targets** (headless bots, Normal): with the starting boat a decent pilot is second to
  fourth in the first harbour's race and fourth to sixth in the fjord's; the best boat wins most of
  them. A clean slalom wins, one missed gate drops about three places.
- Saved in the browser (`makingwaves:meta`): the best place per harbour, medals, boat, records, hints
  already shown. Easy counts for harbours, boats and medals, but not for the records.

## Scoring and records

- Per event: the place's points and up to 400 mark points, from the time (all of them at the course's
  par, none 22–26 s later, `PAR` in `fleet.ts`) or the trick score (all at 9000). The rivals are scored
  by the same table.
- The score is the total of four events, so at most 4000 (`scoring.maxScore`).
- **Leaderboards:** one per harbour (`platform.boards`): `sunny` (the default), `port`, `fjord`.
- Local records per harbour and event (time or tricks), shown as NEW RECORD! on the results board.

## Modes

Solo, Easy or Normal. No online play and no rewarded continue: a regatta has no fail state to
continue from.

## Content

- 12 courses (3 harbours × 4 events), laid from a small table of shapes and seeds.
- 10 speedboats, a sailing boat, an airboat, a tow boat; the player's own character and five rivals
  (Mina, Baran, Lola, Kaya, Juno), each with a form per sport.
- Kenney Watercraft Kit 2.1, Mini Characters, Nature Kit, Racing Kit, Holiday Kit and City Kit
  Industrial for the harbours.

## Session length

An event is 60–100 s plus its card and results; a regatta 6–8 minutes.

## Presentation

- A stylised sea drawn by one shader (swell, foam rings, sun glints) with three looks: noon, late
  afternoon, twilight. Wakes, spray and crests are recycled strips and particles.
- Menu theme: Sansita Swashed, glossy enamel buttons with a wave along the foot, a rope-and-buoy
  frame, a paper card with signal flags; the emblem is a boat jumping a wave. HUD chips, boards,
  shouts and the pause and result screens wear it too. A wave wipes the screen between events.
- The menu shows the sunny race being driven.

## Open questions and issues

1. The marks of the rivals in the slalom and on the wakeboard are fixed before the start: only the
   race and the sailing are run against each other (`fleet.ts` `runRivals`, `wake.ts:87`).
2. A regatta cannot be saved half way; leaving after the third event loses its points
   (`PlayScene.ts` `createGame`).
3. Medals can also be collected on Easy (`PlayScene.ts` `showResults`), so every boat can be opened
   there. Meant as a help for younger players.
