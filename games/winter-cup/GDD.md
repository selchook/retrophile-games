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
levels: 5 events in a fixed order (500 m speed skating, ski jump on a K90 and a K120 hill, two-run bobsleigh, two-run giant slalom, laser biathlon with a prone and a standing bout)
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
cup total (the leaderboard score), which rewards fast times, long jumps, clean shooting at the range and
cup records, not just medals. Online: finish the cup with more points than the other human.

## Core loop

1. An event card names the event, shows its control hint (keys or touch) and the cup record; READY starts it
   (online: both players press READY, then the host starts the event for both).
2. Compete against a ghost or a rival lane: rhythm strokes, a timed take-off and balance, a push start and a
   steering line, gates, and a biathlon mass start with skating pushes, a heart rate and two shooting
   bouts in a scope. Bobsleigh, slalom and the jump have two runs each. The control hint stays over play
   for 10 s, or 7 s once the player has pressed a control, then fades (`PlayScene.ts:816`, `fadeHint`); the
   biathlon swaps in an aiming hint at its first bout and fades it when the bout ends
   (`PlayScene.ts:300-311`, `eventHint` / `endHint`).
3. The results board shows every athlete's mark, points, medal and record bonus and the running total.
4. After five events: the medal table, then the podium ceremony and the result screen.

## Controls

Round touch buttons with house icons sit in the bottom corners and change per event (`events/*.ts`
`buttons()`, laid out by `layout.ts` for both orientations); on desktop the keys are shown on the menu's HOW
TO PLAY box and once when play starts (`keyHelp` in `main.ts:24-31`, `showKeyHelp`).

- **500 m speed skating:** LEFT / RIGHT strokes in turn (← → or A D) when the beat ring meets its mark; in
  the bends hold LEFT to lean and push with RIGHT.
- **Ski jump:** DROP (Space, ↓, S) held down the in-run and released at the lip; LEFT / RIGHT keep the
  balance in the air; DROP again just before landing for a telemark.
- **Bobsleigh:** LEFT / RIGHT in turn to push, JUMP (Space, ↑, W) to board, then LEFT / RIGHT steer onto the
  glowing line.
- **Giant slalom:** LEFT / RIGHT turn (A D, ← →); DROP (Space, ↓, S) held for the tuck on straights.
- **Laser biathlon:** skiing, LEFT / RIGHT in turn (← → or A D) as each glide ends (the glide meter's
  mark), DROP held (↓ or S) to tuck on the descents. At the range, the arrows or W A S D (touch: drag
  anywhere) move the sight, BREATHE held (Shift or X) steadies it for a few seconds, FIRE (Space or Enter)
  shoots.
- Space or Enter press READY / NEXT; Esc or P pauses (solo only). Online a chat bubble button opens quick
  chat.

## Rules and mechanics

- **Entrants** (`PlayScene.ts:65-66`, `186-199`): solo, the player's platform character as a rigged Kenney Mini
  Character plus three rivals with base form 0.06, 0.38 and 0.70 (0 = best day, 1 = off day); online, the
  player, the opponent (their platform character and name) and two rivals with base form 0.16 and 0.55. Each
  rival's form moves up to ±0.3 per event; its mark lies between the event's best and worst rival marks plus
  a little noise (`scoring.ts:113-118`). All rival marks are drawn once from a seeded generator (online the
  match seed, so both screens agree). The two-run events split a rival's total into two run times by a fixed
  share (`splitRuns`, `scoring.ts:66`), so every screen shows the same run times.
- **Starts:** the skating race starts on the start signal after READY, SET and a 1.1–2.4 s wait (online the same
  seeded wait on both screens, `duel.ts:23-26`). A stroke before the signal is a false start: a warning the
  first time, a disqualification the second on Normal, always just a warning on Easy
  (`events/base.ts:166-174`). The other events start on a 3-2-1-GO countdown.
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
- **Laser biathlon** (`events/biathlon.ts`, `biathlon.ts`): a mass start of all four athletes (online the
  two humans and two rivals) on a stadium course: a 262 m lap with a climb, a descent and the lane into
  the range, five shots prone, a 266 m lap, five shots standing, then a 100 m home stretch to the finish.
  Each push is judged against the glide (0.5 s on the flat, 0.38 s on the steepest climb, 0.4 s on Easy): on
  the rhythm (85–115 %) a full push, earlier ones lose fast, later ones a little, the same ski twice
  keeps 30 % (`xcPush`, `biathlon.ts`). Quick pushes and climbs raise the heart rate; past the red line
  (184 bpm, Easy 190) pushes keep 70 %. At the range the sight sways with the heart rate (more standing),
  kicks on every heartbeat, and calms while BREATHE is held (3.5 s of breath, Easy 4.5 s; held longer it
  shakes). A shot hits when the sight's centre is within the disc's radius (prone 4.8 cm, standing 7.9
  cm; Easy 5.6 / 8.9 cm, `discHit`); a hit disc turns white. Every miss is a penalty loop round the
  sign beside the range on the next leg (about 4.5 s each). The mark is the race time with the loops; the results board shows
  the hits out of ten under it (`noteOf`, `scoring.ts:86-90`). Over 240 s is DNF
  (`events/biathlon.ts:468`). The rivals ski and shoot the same course with their marks and misses
  drawn at the start (`rivalMisses`); past the finish everyone runs out and the winner cheers.
- **Points per event** (`scoring.ts:27-35`): skating (60 − s) × 42, ski jump points × 3.9, bobsleigh
  (119 − total s) × 19, slalom (118 − total s) × 18.5, biathlon (155 − s) × 13.4, capped at 1,200 and never
  below 0. Medal bonus 200 / 120 / 60 / 0; a cup record (skating 35.20 s, ski jump 265.0, bobsleigh 69.00 s,
  slalom 66.90 s, biathlon 76.00 s) adds 150 (`scoring.ts:15`). A DNF or a disqualification scores 0 and no
  medal. Ties go to the player solo and to the seat order online (`scoring.ts:43-58`).

## How a round ends

- **Win (solo):** after the medal table and the podium, `endGame({ win: place === 0, title, delay: 300 })`
  at `games/winter-cup/PlayScene.ts:745`; first place gets `win: true` and CHAMPION! / ŞAMPİYON!.
- **Loss (solo):** the same call with `win: false` and the title YOU FINISHED 2nd / 3rd / 4th
  (`placeTitle`). The ceremony ends 6.5 s after it starts (`PlayScene.ts:747`), or earlier on a tap, Space
  or Enter once the title is up (`PlayScene.ts:748-750`; the tap only solo).
- **Online duel:** `endGame({ win, draw, title })` at `PlayScene.ts:744`: the human with the higher cup
  total wins (YOU WIN / YOU LOSE), equal totals are a DRAW; the computer rivals only take medals and points.
  If the opponent leaves, the core ends the match as a win with "Your opponent left"
  (`src/core/ArcadeScene.ts:101`).
- **Other:** quitting from the pause menu (solo). There is no early loss: a DNF, a disqualification or a
  fall only costs that event's points.
- Reachability: a win is reachable on Normal. A clean cup beats the best rival in every event (bobsleigh: a
  full push and the line give about 69.3 s against the best rival's 69.5–71.7 s; slalom with the tuck about
  66.8 s against 67.1–70.5 s; ski jump about 280 against 231–256; biathlon: clean shooting and a steady
  rhythm about 73–78 s against the best rival's 79–82 s, two misses about 82 s). Easy rivals are much
  slower. Every cup reaches the result screen after all five events; online a silent opponent is waited
  for at most 25 s at READY and for their mark (`duel.ts:18`, `PlayScene.ts:808-811`; the biathlon's own
  finish wait `events/biathlon.ts:876`); a guest who is READY after the host has already started gets the
  start at once (the host re-sends it, `duel.ts:92`).
- Rewarded ads: no `ads` block in `main.ts`, so no continue and no double-score offer.

## Progression and difficulty

The five events run in a fixed order; within the jump, the bobsleigh and the slalom the second run is the
bigger or harder one (the K120 hill, the longer twistier chute, the steeper Lake Run); the biathlon's
standing bout sways more than the prone one. The rivals keep their
base form across the cup. The Easy/Normal switch (`difficulty: true`, solo only; online is always Normal)
changes every event's tuning (`SKATE_TUNE`, `JUMP_TUNE`, `BOB_TUNE`, `SLALOM_TUNE` in `physics.ts`,
`XC_TUNE` in `biathlon.ts`: wider timing windows, calmer wind, kinder walls, smaller gate penalties, a
longer glide window, a higher red line, less sway, bigger discs and a longer breath) and the rivals' marks (`RIVAL_FORM`). Easy runs are practice and stay
off the best and the leaderboard. Nothing is saved between cups.

## Scoring and records

The score is the player's cup total, set after every event: the sum of event points, medal bonuses and
record bonuses. The highest possible total is 7,750 (every event at the 1,200 cap with gold and a record);
`game.json` caps the platform score at 7,750 with a 60 s minimum duration. A strong Normal cup scores about
5,000–5,800. Higher is better.

## Modes

- Solo against three computer rivals, Easy or Normal.
- Online duel (`"multiplayer": true`, `duel.ts`): both players run the same cup with the same seeded rivals.
  Messages: `rd {e}` READY on event e; `go {e, d}` host to guest, event e starts with the signal wait d; `st {e,
  p}` the sender's athlete in event e about 13 times a second (each event sends a few numbers: lane
  position and stroke, jump position, balance and hill, sled position and run, skier position and run,
  biathlete position, heading, mode (skiing, tuck, prone, standing, finished), stride, plate hits, bout
and course progress), drawn on the other screen about 110 ms behind and
  interpolated (a ghost on the same hill, run or course, the other lane in skating); `mk {e, m, r: 1}` the
  sender's first-run mark in a two-run event (the boards show it at once; the biathlon sends its time
  after the prone bout with that bout's misses in `x`); `mk {e, m, x}` the sender's final mark (null for
  none) with its extras (the biathlon's misses per bout). The results wait for the opponent's mark up to 25 s. Quick chat and the opponent's
  name and character are shown.

## Content

Five handcrafted events (`events/skate.ts`, `jump.ts`, `bob.ts`, `slalom.ts`, `biathlon.ts`) in eight
3D venues built by `venue.ts` and `venue-range.ts`, each with its own light (day, golden hour,
afternoon, cold, crisp): an ice rink
with the 400 m oval, stands, villages of log cabins and a snow podium; a K90 hill above a village and a
K120 hill above a lake valley with shore cabins, a tent camp and a bridge, each with a judges' tower,
distance boards and a windsock; two bobsleigh chutes (630 m through the pines, 754 m along a lake); two
giant-slalom courses of 21 gates; and a biathlon stadium in a forest valley under a crisp blue sky: a
shooting range of ten numbered lanes with mats, rails and five-disc target plates under the cup's banner,
wind flags, a penalty loop with its sign, a corduroy stadium floor, two stands at the finish with its
arch and towers, a standing crowd, cabins, tents and snowmen. Every prop stands on the snow: kit props are
put on the lowest ground under their feet and sunk a little, and `__fc.groundCheck()` casts rays down
onto each venue's ground and reports any gap (`groundReport`, `ground.ts`). The dressing comes from the Kenney Holiday Kit and the Mini Forest (snow-capped and
cooled to winter colours), merged into one mesh per venue (`scenery.ts`).

## Session length

Skating about 36–42 s plus the coast to a stop, the ski jump two jumps of about 15 s, bobsleigh two runs of
33–38 s plus pushes and run-outs, slalom two runs of 32–38 s, the biathlon 75–90 s; with
cards, result boards, the medal table and the 6.5 s ceremony a cup takes 7–9 minutes.

## Presentation

3D (three.js through `@core/three`), modern style with a themed winter menu (`theme.ts`: ice-block buttons,
an icicle border, a snow crystal emblem behind the logo; the menu shows three skaters on speed skates
lapping the rink in falling snow). Kenney Holiday Kit, Mini Forest, Racing Kit and Nature Kit props, Mini
Characters athletes with skis, speed skates, ski poles and a laser rifle built from simple shapes, posed
per event (skating, tuck, flight, telemark, push, skating stride, prone and standing aim), a scope view
with a swaying sight, target discs that flip white, Kenney medals, 3D snow spray, carving spray and confetti, gate flags that slap
over, judges' score cards, a crowd with a synthesised crowd loop (`crowd-audio.ts`). Sound: Junkala start
signal, whistle, fanfares, ticks and a soft laser pew, Kenney whooshes, snow steps and knocks, a metallic
clink for a hit and a dull tick for a miss. Uses the player's platform character
in 3D.

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/winter-cup/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
