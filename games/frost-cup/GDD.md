---
slug: frost-cup
title: { en: Frost Cup, tr: Ayaz Kupası }
engine: phaser-3d
orientation: adaptive
structure: match
modes: [vs-ai, online-2p]
win: Finish the five-event winter cup with the most points of the four athletes (CHAMPION!); online, end with a higher cup total than the other human.
ends_when: The podium ceremony after the fifth event, always; online also when the opponent leaves.
won_flag: sometimes
levels: 5 events in a fixed order (500 m speed skating, ski jump, bobsleigh, giant slalom, curling)
session: 5–7 min (five events of 25–60 s each, plus cards, result boards, the medal table and the ceremony)
score: The player's cup total, points per mark on a fixed curve plus 200/120/60 medal bonus and 150 per cup record.
issues: 0
---

# Frost Cup — game design document

## Pitch

A 3D winter cup: the player's own Ayvago character takes on three rivals in five snow and ice events,
each with its own two- or three-button trick, then climbs the snow podium in a medal ceremony. Online,
two players race the same cup side by side.

## Goal

In one cup: collect the most points across the five events and become CHAMPION. Over many cups: a higher
cup total (the leaderboard score), which rewards fast times, long jumps, close stones and cup records, not
just medals. Online: finish the cup with more points than the other human.

## Core loop

1. An event card names the event, shows its control hint (keys or touch) and the cup record; READY starts it
   (online: both players press READY, then the host starts the event for both).
2. Compete against a ghost or a rival lane: rhythm strokes, timed releases and balance, a push start and a
   steering line, gates, a weight bar and sweeping. The control hint stays over play for 10 s, or 7 s once
   the player has pressed a control, then fades (`PlayScene.ts`, `fadeHint`).
3. The results board shows every athlete's mark, points, medal and record bonus and the running total.
4. After five events: the medal table, then the podium ceremony and the result screen.

## Controls

Round touch buttons with house icons sit in the bottom corners and change per event (`events/*.ts`
`buttons()`, laid out by `layout.ts` for both orientations); on desktop the keys are shown on the menu's HOW
TO PLAY box and once when play starts (`keyHelp` in `main.ts:23-28`, `showKeyHelp`).

- **500 m speed skating:** LEFT / RIGHT strokes in turn (← → or A D) when the beat ring meets its mark; in
  the bends hold LEFT to lean and push with RIGHT.
- **Ski jump:** DROP (Space, ↓, S) held down the in-run and released at the lip; LEFT / RIGHT keep the
  balance in the air; DROP again just before landing for a telemark.
- **Bobsleigh:** LEFT / RIGHT in turn to push, JUMP (Space, ↑, W) to board, then LEFT / RIGHT steer onto the
  glowing line.
- **Giant slalom:** LEFT / RIGHT turn (A D, ← →); DROP (Space, ↓, S) held for the tuck on straights.
- **Curling:** LEFT / RIGHT or a drag aim; LAUNCH (Space, ↑, W) stops the weight bar and throws; the same
  button (now a stroke icon) or LEFT / RIGHT tapped in rhythm sweep.
- Space or Enter press READY / NEXT; Esc or P pauses (solo only). Online a chat bubble button opens quick
  chat.

## Rules and mechanics

- **Entrants** (`PlayScene.ts:166-191`): solo, the player's platform character as a rigged Kenney Mini
  Character plus three rivals with base form 0.06, 0.38 and 0.70 (0 = best day, 1 = off day); online, the
  player, the opponent (their platform character and name) and two rivals with base form 0.16 and 0.55. Each
  rival's form moves up to ±0.3 per event; its mark lies between the event's best and worst rival marks plus
  a little noise (`scoring.ts:74-87`). All rival marks are drawn once from a seeded generator (online the
  match seed, so both screens agree).
- **Starts:** the skating race starts on a gun after READY, SET and a 1.1–2.4 s wait (online the same
  seeded wait on both screens, `duel.ts:20-23`). A stroke before the gun is a false start: a warning the
  first time, a disqualification the second on Normal, always just a warning on Easy
  (`events/base.ts:153`). The other events start on a 3-2-1-GO countdown.
- **500 m speed skating** (`events/skate.ts`): two lanes on a 400 m oval; solo the player races rival 1 in
  the last pair, online the two humans race each other. Each stroke is judged against the beat (windows
  0.055 / 0.11 / 0.17 s, Easy 0.085 / 0.16 / 0.24 s): PERFECT, GOOD, OK or MISS; an early stroke costs 1.5 %
  speed, the same side twice is a stumble (× 0.9). Not leaning in a bend runs wide and loses speed. Over 80 s
  is DNF (`events/skate.ts:282`). Solo, a disqualified skater goes to the board at once
  (`events/skate.ts:320`).
- **Ski jump** (`events/jump.ts`, K 90 hill, HS 104): two jumps. The in-run speed builds while DROP is held
  (crouch), the take-off quality depends on how close to the lip it is released (windows 0.05 / 0.10 /
  0.18 s, Easy wider); a gust and the balance drift push the jumper over, LEFT / RIGHT correct it (|balance|
  over 0.82 at touch-down is a fall). DROP 0.05–0.40 s before touch-down (Easy 0.03–0.55 s) is a telemark.
  Points per jump: 60 + 2 per metre past K 90, plus the style sum of three of five judges (each 20 less the
  flight's wobble and the landing: telemark 0, good 1, flat 2.5, fall 9). The mark is the sum of both jumps.
- **Bobsleigh** (`events/bob.ts`, a 630 m chute): push with alternate taps (speed follows the tap rate up to
  6 taps/s, Easy 4.8), board after 6 m; not boarding by 42 m, or within 20 s of the start, boards late at 92 % speed
  (`events/bob.ts:242`). On the ice the sled
  swings up the walls in bends; staying on the glowing line keeps speed, hitting a wall keeps only 93 %
  (Easy 96 %). Splits at 150, 300 and 450 m against a ghost (solo rival 1's run, online the opponent). Over
  90 s is DNF (`events/bob.ts:260`).
- **Giant slalom** (`events/slalom.ts`): 18 gates; turning carves speed away, the tuck is faster but turns
  less. A missed gate adds 3 s (Easy 2 s); the nets at the sides bounce the skier back and cost 30 % speed. Over 100 s is DNF
  (`events/slalom.ts:145`).
- **Curling** (`events/curling.ts`): three stones at the house 38 m away. Aim, then stop the weight bar
  (period 1.5 s, Easy 2.3 s; the bar shows the band that reaches the house); the stone curls and sweeping
  in rhythm (useful 5.5 taps/s, Easy 4.5) carries it further. A stone short of the far hog line or past the
  back line scores 0; otherwise up to 10 points by its distance from the button. The mark is the closest
  stone × 3 + the next × 2 + the last (max 60). The throw goes by itself after 15 s.
- **Points per event** (`scoring.ts:25-35`): skating (60 − s) × 42, ski jump points × 3.9, bobsleigh
  (58 − s) × 38, slalom (62 − s) × 37, curling × 20, capped at 1,200 and never below 0. Medal bonus 200 /
  120 / 60 / 0; a cup record (skating 35.20 s, ski jump 262.0, bobsleigh 32.90 s, slalom 36.40 s, curling
  51.0) adds 150. A DNF or a disqualification scores 0 and no medal. Ties go to the player solo and to the
  seat order online (`scoring.ts:40-58`).

## How a round ends

- **Win (solo):** after the medal table and the podium, `endGame({ win: place === 0, title, delay: 300 })`
  at `games/frost-cup/PlayScene.ts:673`; first place gets `win: true` and CHAMPION! / ŞAMPİYON!.
- **Loss (solo):** the same call with `win: false` and the title YOU FINISHED 2nd / 3rd / 4th
  (`placeTitle`). The ceremony ends 6.5 s after it starts (`PlayScene.ts:675`), or earlier on a tap, Space
  or Enter once the title is up (`PlayScene.ts:676-678`; the tap only solo).
- **Online duel:** `endGame({ win, draw, title })` at `PlayScene.ts:672`: the human with the higher cup
  total wins (YOU WIN / YOU LOSE), equal totals are a DRAW; the computer rivals only take medals and points.
  If the opponent leaves, the core ends the match as a win with "Your opponent left"
  (`src/core/ArcadeScene.ts:101`).
- **Other:** quitting from the pause menu (solo). There is no early loss: a DNF or disqualification only
  zeroes that event.
- Reachability: a win is reachable on Normal. A clean run beats the best rival in most events (bobsleigh: a
  full push and the line give about 33.0 s against the best rival's 33.2–34.0 s; slalom with the tuck about
  36.3 s against 36.8–38.0 s; ski jump about 270 against 248–262). Easy rivals are much slower. Every cup
  reaches the result screen after all five events; online a silent opponent is waited for at most 25 s at
  READY and for their mark (`duel.ts:15`, `PlayScene.ts:727`); a guest who is READY after the host has
  already started gets the start at once (the host re-sends it, `duel.ts`).
- Rewarded ads: no `ads` block in `main.ts`, so no continue and no double-score offer.

## Progression and difficulty

The five events run in a fixed order; the rivals keep their base form across the cup. The Easy/Normal
switch (`difficulty: true`, solo only; online is always Normal) changes every event's tuning (`SKATE_TUNE`,
`JUMP_TUNE`, `BOB_TUNE`, `SLALOM_TUNE`, `CURL_TUNE` in `physics.ts`: wider timing windows, calmer wind,
slower weight bar, kinder walls and smaller gate penalties) and the rivals' marks (`RIVAL_FORM`). Easy runs
are practice and stay off the best and the leaderboard. Nothing is saved between cups.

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
  position and stroke, jump position and balance, sled position, skier position, curling stones), drawn on
  the other screen about 110 ms behind and interpolated (a ghost in the jump, bobsleigh and slalom, the
  other lane in skating, the next sheet in curling); `mk {e, m}` the sender's mark (null for none). The
  results wait for the opponent's mark up to 25 s. Quick chat and the opponent's name and character are
  shown.

## Content

Five handcrafted events (`events/skate.ts`, `jump.ts`, `bob.ts`, `slalom.ts`, `curling.ts`) in four 3D
venues built by `venue.ts`: an ice rink with the 400 m oval, three curling sheets, stands with a crowd and a
snow podium; a K 90 ski jump with its in-run tower, distance boards and outrun stands; a 630 m bobsleigh
chute through the forest; and a giant-slalom slope with 18 gates.

## Session length

Skating about 36–42 s, the ski jump two jumps of about 15 s, bobsleigh 33–37 s, slalom 36–42 s, curling
three stones of about 15 s; with cards, result boards, the medal table and the 6.5 s ceremony a cup takes
5–7 minutes.

## Presentation

3D (three.js through `@core/three`), modern style with a themed winter menu (`theme.ts`: ice-block buttons,
an icicle border, a snow crystal emblem behind the logo; the menu shows three skaters lapping the rink in
falling snow). Kenney Holiday Kit, Racing Kit and Nature Kit props, Mini Characters athletes posed per
event (skating, tuck, flight, telemark, push, sweep), Kenney medals, 3D snow spray and confetti, a crowd
with a synthesised crowd loop (`crowd-audio.ts`). Sound: Junkala gun, whistle, fanfares and ticks, Kenney
whooshes, snow steps, stone slides and knocks. Uses the player's platform character in 3D.

## Open questions and issues

None found.
