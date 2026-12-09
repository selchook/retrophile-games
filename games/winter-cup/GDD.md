---
slug: winter-cup
title: { en: Ayvago Winter Cup, tr: Ayvago Kış Kupası }
engine: phaser-3d
orientation: adaptive
structure: match
modes: [vs-ai, online-2p]
win: Finish the five-event winter cup with the most points of the four athletes (CHAMPION!); online, end with a higher cup total than the other human.
ends_when: The podium ceremony after the fifth event, always; online also when the opponent leaves.
won_flag: sometimes
levels: 5 events in a fixed order (500 m speed skating, ski jump on a K90 and a K120 hill, two-run bobsleigh, two-run giant slalom, snowboard halfpipe)
session: 7–9 min (five events of 40–90 s each, plus cards, result boards, the medal table and the ceremony)
score: The player's cup total, points per mark on a fixed curve plus 200/120/60 medal bonus and 150 per cup record.
issues: 0
---

# Ayvago Winter Cup — game design document

## Pitch

A 3D winter cup: the player's own Ayvago character takes on three rivals in five snow and ice events,
each with its own two- or three-button trick, then climbs the snow podium in a medal ceremony. Online,
two players race the same cup side by side.

## Goal

In one cup: collect the most points across the five events and become CHAMPION. Over many cups: a higher
cup total (the leaderboard score), which rewards fast times, long jumps, big clean halfpipe runs and cup
records, not just medals. Online: finish the cup with more points than the other human.

## Core loop

1. An event card names the event, shows its control hint (keys or touch) and the cup record; READY starts it
   (online: both players press READY, then the host starts the event for both).
2. Compete against a ghost or a rival lane: rhythm strokes, a timed take-off and balance, a push start and a
   steering line, gates, and a pumped halfpipe with spins and grabs. Bobsleigh, slalom, the jump and the
   halfpipe have two runs each. The control hint stays over play for 10 s, or 7 s once the player has
   pressed a control, then fades (`PlayScene.ts:749`, `fadeHint`).
3. The results board shows every athlete's mark, points, medal and record bonus and the running total.
4. After five events: the medal table, then the podium ceremony and the result screen.

## Controls

Round touch buttons with house icons sit in the bottom corners and change per event (`events/*.ts`
`buttons()`, laid out by `layout.ts` for both orientations); on desktop the keys are shown on the menu's HOW
TO PLAY box and once when play starts (`keyHelp` in `main.ts:24-29`, `showKeyHelp`).

- **500 m speed skating:** LEFT / RIGHT strokes in turn (← → or A D) when the beat ring meets its mark; in
  the bends hold LEFT to lean and push with RIGHT.
- **Ski jump:** DROP (Space, ↓, S) held down the in-run and released at the lip; LEFT / RIGHT keep the
  balance in the air; DROP again just before landing for a telemark.
- **Bobsleigh:** LEFT / RIGHT in turn to push, JUMP (Space, ↑, W) to board, then LEFT / RIGHT steer onto the
  glowing line.
- **Giant slalom:** LEFT / RIGHT turn (A D, ← →); DROP (Space, ↓, S) held for the tuck on straights.
- **Snowboard halfpipe:** hold the side of the wall being ridden up (RIGHT on the right wall, LEFT on the
  left) to pump and let go on the way down; in the air keep holding the same side to grab, hold the other
  side to spin; let go before touching down.
- Space or Enter press READY / NEXT; Esc or P pauses (solo only). Online a chat bubble button opens quick
  chat.

## Rules and mechanics

- **Entrants** (`PlayScene.ts:170-193`): solo, the player's platform character as a rigged Kenney Mini
  Character plus three rivals with base form 0.06, 0.38 and 0.70 (0 = best day, 1 = off day); online, the
  player, the opponent (their platform character and name) and two rivals with base form 0.16 and 0.55. Each
  rival's form moves up to ±0.3 per event; its mark lies between the event's best and worst rival marks plus
  a little noise (`scoring.ts:88-101`). All rival marks are drawn once from a seeded generator (online the
  match seed, so both screens agree). The two-run events split a rival's total into two run times by a fixed
  share (`splitRuns`, `scoring.ts:65`), so every screen shows the same run times.
- **Starts:** the skating race starts on a gun after READY, SET and a 1.1–2.4 s wait (online the same
  seeded wait on both screens, `duel.ts:22-25`). A stroke before the gun is a false start: a warning the
  first time, a disqualification the second on Normal, always just a warning on Easy
  (`events/base.ts:163`). The other events start on a 3-2-1-GO countdown.
- **500 m speed skating** (`events/skate.ts`): two lanes on a 400 m oval; solo the player races rival 1 in
  the last pair, online the two humans race each other. Each stroke is judged against the beat (windows
  0.055 / 0.11 / 0.17 s, Easy 0.085 / 0.16 / 0.24 s): PERFECT, GOOD, OK or MISS; an early stroke costs 1.5 %
  speed, the same side twice is a stumble (× 0.9). Not leaning in a bend runs wide and loses speed. Over 80 s
  is DNF (`events/skate.ts:295`). After the line both skaters of the pair coast round their lane to a stop
  and stand or raise an arm; the board follows once the player has stopped.
- **Ski jump** (`events/jump.ts`, `physics.ts:222-225`): jump 1 on the K90 hill (HS 104, 2 points a metre),
  jump 2 on the bigger K120 hill above the lake (HS 137, 1.8 points a metre). The in-run speed builds while
  DROP is held (crouch), the take-off quality depends on how close to the lip it is released (windows
  0.05 / 0.10 / 0.18 s, Easy wider); the wind shown by the windsock and the wind chip and the balance drift
  push the jumper over, LEFT / RIGHT correct it (|balance| over 0.82 at touch-down is a fall,
  `events/jump.ts:423`). DROP 0.05–0.40 s before touch-down (Easy 0.03–0.55 s) is a telemark. Points per
  jump: 60 at the hill's K point plus or minus its metre value, plus the style sum of three of five judges
  (each 20 less the flight's wobble and the landing: telemark 0, good 1, flat 2.5, fall 9; the highest and
  lowest are dropped). The mark is the sum of both jumps.
- **Bobsleigh** (`events/bob.ts`, `physics.ts:466-485`): two runs, times added. Run 1 is a 630 m chute
  through the pines, run 2 an 754 m chute down the lake side, steeper with an S-combination, a 195° hairpin
  and a double S. Push with alternate taps (speed follows the tap rate up to 6 taps/s, Easy 4.8), board after
  6 m; not boarding by 42 m, or within 20 s of the start, boards late at 92 % speed (`events/bob.ts:305`,
  `383`). On the ice the sled swings up the walls in bends; staying on the glowing line keeps speed, hitting
  a wall keeps only 93 % (Easy 96 %). Splits at a quarter, half and three quarters against a ghost (solo
  rival 1's run, online the opponent on the same run). Past the line the sled brakes in the climbing
  run-out, the athlete climbs out and cheers. Over 90 s in a run is DNF (`events/bob.ts:331`).
- **Giant slalom** (`events/slalom.ts`, `physics.ts:636-667`): two runs on two courses of 21 gates each, the
  Pine Face and the Lake Run, times added. Turning carves speed away, the tuck is faster but turns less. A
  missed gate adds 3 s (Easy 2 s, `events/slalom.ts:204`); brushing a gate panel slaps it over, the nets at
  the sides bounce the skier back and cost 30 % speed. Past the line a hockey stop, then a wave or a cheer.
  Over 100 s in a run is DNF (`events/slalom.ts:205`).
- **Snowboard halfpipe** (`events/pipe.ts`, `physics.ts:733-884`): two runs down a 190 m pipe, the better
  run counts. Pumping (holding the side of the wall ridden up) adds speed until the hits reach about 8 m
  over the lip. In the air the held side picks the trick: the other side spins (180° for every half turn
  held, finished on its own once let go), the same side grabs. A landing 45° or more short of a half turn
  is a fall (`events/pipe.ts:331`), a landing still spinning, still grabbing or more than 18° short (Easy
  32°) is sketchy and keeps 55 %. A hit is worth its amplitude (2 a metre, at most 11) plus the spin (180°
  2, 360° 4, 540° 6, 720° 8, 900° 9.5, 1080° 11) plus a grab (2–4); a trick repeated in the same run is worth
  half. Five judges score the run from 0 to 100 (the hits' sum, halved after a fall) and the run's score is
  their average (`judgeRun`). A run ends at the bottom of the pipe (`events/pipe.ts:221`); there is no DNF.
- **Points per event** (`scoring.ts:26-35`): skating (60 − s) × 42, ski jump points × 3.9, bobsleigh
  (119 − total s) × 19, slalom (118 − total s) × 18.5, halfpipe best run × 11.5, capped at 1,200 and never
  below 0. Medal bonus 200 / 120 / 60 / 0; a cup record (skating 35.20 s, ski jump 265.0, bobsleigh 69.00 s,
  slalom 66.90 s, halfpipe 91.00) adds 150 (`scoring.ts:14`). A DNF or a disqualification scores 0 and no
  medal. Ties go to the player solo and to the seat order online (`scoring.ts:45-58`).

## How a round ends

- **Win (solo):** after the medal table and the podium, `endGame({ win: place === 0, title, delay: 300 })`
  at `games/winter-cup/PlayScene.ts:690`; first place gets `win: true` and CHAMPION! / ŞAMPİYON!.
- **Loss (solo):** the same call with `win: false` and the title YOU FINISHED 2nd / 3rd / 4th
  (`placeTitle`). The ceremony ends 6.5 s after it starts (`PlayScene.ts:692`), or earlier on a tap, Space
  or Enter once the title is up (`PlayScene.ts:693-695`; the tap only solo).
- **Online duel:** `endGame({ win, draw, title })` at `PlayScene.ts:689`: the human with the higher cup
  total wins (YOU WIN / YOU LOSE), equal totals are a DRAW; the computer rivals only take medals and points.
  If the opponent leaves, the core ends the match as a win with "Your opponent left"
  (`src/core/ArcadeScene.ts:101`).
- **Other:** quitting from the pause menu (solo). There is no early loss: a DNF, a disqualification or a
  fall only costs that event's points.
- Reachability: a win is reachable on Normal. A clean cup beats the best rival in every event (bobsleigh: a
  full push and the line give about 69.3 s against the best rival's 69.5–71.7 s; slalom with the tuck about
  66.8 s against 67.1–70.5 s; ski jump about 280 against 231–256; halfpipe about 89 against 73–86). Easy
  rivals are much slower. Every cup reaches the result screen after all five events; online a silent
  opponent is waited for at most 25 s at READY and for their mark (`duel.ts:17`, `PlayScene.ts:744`); a
  guest who is READY after the host has already started gets the start at once (the host re-sends it,
  `duel.ts:85`).
- Rewarded ads: no `ads` block in `main.ts`, so no continue and no double-score offer.

## Progression and difficulty

The five events run in a fixed order; within the jump, the bobsleigh and the slalom the second run is the
bigger or harder one (the K120 hill, the longer twistier chute, the steeper Lake Run). The rivals keep their
base form across the cup. The Easy/Normal switch (`difficulty: true`, solo only; online is always Normal)
changes every event's tuning (`SKATE_TUNE`, `JUMP_TUNE`, `BOB_TUNE`, `SLALOM_TUNE`, `PIPE_TUNE` in
`physics.ts`: wider timing windows, calmer wind, kinder walls, smaller gate penalties, a stronger pump and a
slower spin with more landing slack) and the rivals' marks (`RIVAL_FORM`). Easy runs are practice and stay
off the best and the leaderboard. Nothing is saved between cups.

## Scoring and records

The score is the player's cup total, set after every event: the sum of event points, medal bonuses and
record bonuses. The highest possible total is 7,750 (every event at the 1,200 cap with gold and a record);
`game.json` caps the platform score at 7,750 with a 60 s minimum duration. A strong Normal cup scores about
5,000–5,800. Higher is better.

## Modes

- Solo against three computer rivals, Easy or Normal.
- Online duel (`"multiplayer": true`, `duel.ts`): both players run the same cup with the same seeded rivals.
  Messages: `rd {e}` READY on event e; `go {e, d}` host to guest, event e starts with the gun wait d; `st {e,
  p}` the sender's athlete in event e about 13 times a second (each event sends a few numbers: lane
  position and stroke, jump position, balance and hill, sled position and run, skier position and run,
  rider position, height, spin, grab and run), drawn on the other screen about 110 ms behind and
  interpolated (a ghost on the same hill, run or course, the other lane in skating); `mk {e, m, r: 1}` the
  sender's first-run mark in a two-run event (the boards show it at once); `mk {e, m}` the sender's final
  mark (null for none). The results wait for the opponent's mark up to 25 s. Quick chat and the opponent's
  name and character are shown.

## Content

Five handcrafted events (`events/skate.ts`, `jump.ts`, `bob.ts`, `slalom.ts`, `pipe.ts`) in eight 3D
venues built by `venue.ts`, each with its own light (day, golden hour, afternoon, cold, dusk): an ice rink
with the 400 m oval, stands, villages of log cabins and a snow podium; a K90 hill above a village and a
K120 hill above a lake valley with shore cabins, a tent camp and a bridge, each with a judges' tower,
distance boards and a windsock; two bobsleigh chutes (630 m through the pines, 754 m along a lake); two
giant-slalom courses of 21 gates; and a halfpipe at dusk with floodlights, a judges' booth, deck crowds
and a village below. The dressing comes from the Kenney Holiday Kit and the Mini Forest (snow-capped and
cooled to winter colours), merged into one mesh per venue (`scenery.ts`).

## Session length

Skating about 36–42 s plus the coast to a stop, the ski jump two jumps of about 15 s, bobsleigh two runs of
33–38 s plus pushes and run-outs, slalom two runs of 32–38 s, the halfpipe two runs of about 23 s; with
cards, result boards, the medal table and the 6.5 s ceremony a cup takes 7–9 minutes.

## Presentation

3D (three.js through `@core/three`), modern style with a themed winter menu (`theme.ts`: ice-block buttons,
an icicle border, a snow crystal emblem behind the logo; the menu shows three skaters on speed skates
lapping the rink in falling snow). Kenney Holiday Kit, Mini Forest, Racing Kit and Nature Kit props, Mini
Characters athletes with skis, speed skates and a snowboard, posed per event (skating, tuck, flight,
telemark, push, ride, grab), Kenney medals, 3D snow spray, carving spray and confetti, gate flags that slap
over, judges' score cards, a crowd with a synthesised crowd loop (`crowd-audio.ts`). Sound: Junkala gun,
whistle, fanfares and ticks, Kenney whooshes, snow steps and knocks. Uses the player's platform character
in 3D.

## Open questions and issues

None found.
