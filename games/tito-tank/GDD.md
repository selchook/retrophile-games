---
slug: tito-tank
title: { en: Tito's Tank, tr: Tito'nun Tankı }
engine: phaser
orientation: landscape
structure: match
modes: [vs-ai, online-2p]
win: Win three rounds (destroy the rival tank three times) before the rival does.
ends_when: One side wins its third round (CHAMPION! or DEFEATED!; online YOU WIN! / YOU LOSE), or the online opponent leaves or times out.
won_flag: sometimes
levels: 5 terrain settings (rounds 1–5 of a first-to-3 match)
session: 5–10 min (3–5 rounds of 1–2 min each)
score: Solo, 400 + 150 × (round − 1) per kill (+300 for a first-shot kill), 40 per near miss, 1000 for the match; online always 0.
issues: 0
---

# Tito's Tank — game design document

## Pitch

A turn-based artillery duel rebuilt from the owner's own game: two tanks across a valley of
destructible hills, the player's Ayvago character standing in the hatch. Set the angle, charge the
power, read the wind and land one clean hit; first to three rounds is champion.

## Goal

One match: win three rounds before the rival (the computer or an online friend). Many matches: a
higher best score (solo).

## Core loop

1. Check the wind chip, which changes before every shot.
2. Aim the barrel, drive a little on your pad if useful.
3. Hold the fire button (or Space) to charge 10–100 power, release to shoot; the camera follows the shell.
4. The shell digs a crater; a hit within 40 px of a tank destroys it and ends the round.
5. The rival shoots back; new round with rougher, wider terrain.

## Controls

- **Touch:** drag on the battlefield and the barrel points at the finger; drag your own tank to drive;
  hold the round fire button (bottom right: the house `fire` icon, a crosshair, on a red `TouchFace`, 70% opaque
  at rest, solid while charging, dimmed when it is not your turn; `PlayScene.ts:770`) and release
  to shoot; the power ring around it fills while charging. Tap the minimap to look elsewhere in
  the valley.
- **Keyboard:** ↑ ↓ / W S aim (55°/s), ← → / A D drive (80 px/s, at most 42 px either side of the
  start pad), hold Space or Enter to charge and release to fire. Esc / P pause (solo only).
  The keys are listed as key caps (`keyHelp`, `main.ts:46-51`) in the menu's HOW TO PLAY card and
  the pause strip, and shown once along the bottom at the first round on a desktop (`showKeyHelp`,
  `PlayScene.ts:182`).
- The last shot's arc stays faint on screen with a mark on the power ring; a dotted aim guide of 7
  dots (11 on Easy) shows the launch direction.

## Rules and mechanics

Rules in `world.ts` (pure and deterministic, so both online screens compute the same flight):

- **World:** 3000 px wide valley of three summed sine waves, clamped between 230 and 640 px height;
  two flattened pads; 26–37 trees that fall when hit (`makeRound`, `world.ts:32`).
- **Terrain per round** (`LEVELS`, `world.ts:18`): hill amplitude 0.18 / 0.42 / 0.66 / 0.84 / 1.0 and
  tank separation 560–640 / 820–960 / 1120–1320 / 1450–1700 / 1800–2200 px for rounds 1–5.
- **Shell:** gravity 0.15 px/step² (60 steps/s), launch speed 0.245 × power; wind adds a horizontal
  push. A shell leaving the world (x < −150, x > 3150, y > 760) is a miss.
- **Impact:** a crater of radius 36 px; any tank within 40 px of the impact (`KILL`) is destroyed,
  including the shooter's own ("SELF-DESTRUCT!" gives the round to the rival). Tanks settle into the
  new ground. A miss within 130 px is "SO CLOSE!".
- **Wind** (`nextWind`, `PlayScene.ts:307`): random each shot, strength
  `(0.025 + 0.006 × min(round, 4)) × tune.wind` (half on Easy).
- **Turns:** solo, the player fires first in round 1 (`PlayScene.ts:183`); online the room's starter.
  The winner of a round starts the next (`PlayScene.ts:701`). Online turns have a 25 s clock, after which the tank fires
  by itself with the current charge or its last power (or 55) (`PlayScene.ts:938`); 10 s after the
  rival's clock ran out with no shot, the waiting player wins (`PlayScene.ts:937`).
- **AI** (`aiAim`, `world.ts:145`): searches angles 15–80° and power 18–100 for the shot landing
  nearest the target (35% of the time preferring a high lob), skips shots that would hit itself, then
  adds error: ±(1 + 7·spread)° and ±(1 + 12·spread) power, spread = 1 − skill. Skill
  (`TUNING`, `PlayScene.ts:32`): Normal `0.1 + 0.1 × round + 0.13 × shots this round`, capped at
  0.9; Easy `0.05 × round + 0.07 × shots`, capped at 0.55. So the CPU closes in with every shot.

## How a round ends

A "round" here is one tank destroyed (`destroyTank` → `roundOver`, `PlayScene.ts:659`, `:680`);
the match, which is the platform round, ends at three:

- **Solo, match won:** `games/tito-tank/PlayScene.ts:717`,
  `endGame({ win: true, title: t('champion') })`: "CHAMPION!" / "ŞAMPİYON!", +1000 points.
- **Solo, match lost:** same line, `win: false`, "DEFEATED!" / "YENİLDİN!".
- **Online, match decided:** `games/tito-tank/PlayScene.ts:714`,
  `endGame({ win: youWon, title: youWon ? 'YOU WIN!' : 'YOU LOSE' })`.
- **Online, opponent leaves:** core, `win: true`, "Your opponent left" (`src/core/ArcadeScene.ts:95`).
- **Online, opponent timed out:** no shot comes `PEER_GRACE` (10 s) after the rival's 25 s turn clock
  ran out: the waiting screen calls the core's `claimTimeout()` (`PlayScene.ts:937`; core
  `src/core/ArcadeScene.ts:221`), which sends `__timeout` and ends with `win: true` and "Opponent
  timed out" / "Rakibin süresi doldu". The other game ends its round with `win: false` and "Your time
  ran out" / "Süren doldu" when the message reaches it (`src/core/ArcadeScene.ts:124`), e.g. when a
  frozen background tab comes back.
- **Other:** quitting from the pause menu (solo). A round cannot stall online (25 s turn clock);
  solo the player's turn has no clock but the player is the only one who can stall it.
- A win is reachable in every match: it takes three kills before the CPU gets three.
- **Ads:** no `ads` entry in `main.ts`; no continue and no doubled reward.

## Progression and difficulty

Within a match the terrain grows rougher and wider every round (5 settings; a match lasts 3–5
rounds), the wind strengthens up to round 5, the sky moves from morning to night, and the CPU's skill
rises per round and per shot. The menu's Easy / Normal toggle (`difficulty: true`): weaker and
slower-learning CPU, half wind, longer aim guide; Easy games stay off the leaderboard. Nothing is
saved besides the best score.

## Scoring and records

Solo (`PlayScene.ts:603`, `:614`, `:716`): destroying the CPU tank `400 + 150 × round index`
(+300 when it was the player's first shot of the round); a near miss (< 130 px) +40; winning the
match +1000. A lost match keeps the points earned. Higher is better.

Online (`PlayScene.ts:684`, `:713`), like Sumo Push: the score is the match itself, 100 per round
(tank) the player won, +300 for winning the match (a 3–0 win scores 600, a 2–3 loss 200).

## Modes

- **Against the computer:** one first-to-3 match, Easy or Normal.
- **Online, 2 players** (`"multiplayer": true`): the same seeded valley and wind on both screens
  (`net.seed`); the aim is mirrored live (`aim` messages), and the shooter's landing spot is
  authoritative: the receiving screen bends the end of its own flight onto it (`applyRemoteFire`,
  `PlayScene.ts:505`).

## Content

Generated terrain per round from five settings, procedural sky themes (morning, afternoon, sunset,
dusk, night). Tanks, barrels, trees and shells drawn in `art.ts`; smoke from Kenney `tanks`.

## Session length

A turn is about 5–15 s for the player (aim, charge, a 2–4 s flight) and 2–3 s for the CPU; a round
takes 3–8 shots each, 1–2 minutes; a match of 3–5 rounds is 5–10 minutes.

## Presentation

2D, modern style, fixed landscape 1280×720 with a zooming world camera that follows the shell and a
separate UI camera. Destructible ground canvas, scorch in craters, falling trees, muzzle flash,
recoil, a flying barrel and a smoking wreck on a kill, confetti on a round win. Kenney `tanks` smoke
and dirt, `oga/junkala-sfx` sounds; the core's "stage2" track. The player's platform character stands
in their hatch (and the online opponent's character in theirs), with stand, action, hit and cheer
poses. The world's drawing (sky, ground, trees, tanks and commanders, smoke, blasts, the flying
barrel) lives in `view.ts`, shared by the Play scene and the menu's attract mode. Fixed landscape: a
side-on duel across a 3000 px world whose distances, zoom and camera are built for the wide frame.

- **Menu theme** (`theme.ts`): an artillery duel over sunny hills. Saira Stencil One (an army
  stencil) in sunset gold over the emblem (the teal tank lobbing a shell along a dotted arc into a
  setting sun); buttons are the tanks' painted hulls (slanted ends, the side's gradient, a rivet row
  and the white star: PLAY the coral tank, the rest the teal one); the switch runs in a strip of
  soil under grass; rolling hills frame the screen with a starred team badge in each corner; the
  how-to sits on a panel of the morning sky over two mountain ranges; the Ayvago logo on a starry
  night-navy plate. The pause and result screens wear it too.
- **Live backdrop** (`demo.ts`): an attract mode. Two computer gunners trade shots across a real
  round of the second round's spread (`world.ts`: hills, flight, craters and the CPU's own aim
  search; `view.ts`: the Play scene's drawing), framed as play frames it and centred on the duel,
  so the tanks stand at the screen's sides beside the menu's buttons. Each turns its barrel,
  charges (the power bar over the tank) and fires, sharper with every shot; craters, falling trees
  and the wreck's flying barrel as in play. It opens mid-round and deals a new round quietly when a
  tank is destroyed. No sound, score or platform calls; it stops with the menu.

Since 1.2.4 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/tito-tank/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
