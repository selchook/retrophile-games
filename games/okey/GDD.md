---
slug: okey
title: { en: Okey, tr: Okey }
engine: phaser
orientation: landscape
structure: match
modes: [vs-ai, online-2p, online-4p]
win: Have the highest point total, alone or shared, after the last hand of the match (5 hands solo; 1–21 at an online table).
ends_when: The solo player or the host presses RESULTS after the last hand (any player at a refereed table); online, also a two-player room's opponent leaving.
won_flag: sometimes
levels: one match of 5 hands (solo); a table's setting online
session: 15–30 min (5 hands of 3–6 min each against bots)
score: The player's match points × 100; a won hand is 2 points, 4 with seven pairs, doubled when finished by throwing the okey.
issues: 0
---

# Okey — game design document

## Pitch

Classic Turkish coffee-house Okey: draw and throw tiles, arrange 14 of them into runs and sets (or
seven pairs), and finish by throwing your last tile. Play a five-hand match against three bots, or
sit at an online table with up to three friends. On ayvago.com an online table can be refereed by the
platform's server (protocol 2.10, platform ADR 0033): the server deals and plays the bots, and this game
only shows the table and sends the player's moves.

## Goal

Win the most points over the match's hands, ideally finishing with a spare okey (×2). Across matches:
a higher best (match points × 100, Normal only).

## Core loop

Draw from the middle pile or take the tile the left player just threw → rearrange the rack → throw
one tile onto your corner → when the 14 kept tiles are complete, FINISH → hand results → next hand.

## Controls

- **Touch / mouse:** tap the middle pile or the left player's tile to draw (or drag it onto the
  rack); drag tiles to rearrange; select a tile and press THROW, or drag it onto your corner; FINISH
  appears when the hand is ready (also by dragging the last tile to the table centre). Sort runs /
  Sort pairs buttons; a quick-chat button top left.
- **Keyboard:** ← → select a tile, Shift + ← → move it; 1 / Q draw from the middle, 2 / W take the left
  tile; Space / Enter draw, then throw; F finish; S / D sort runs / pairs; Tab / I player card; Enter
  presses NEXT HAND / RESULTS (`games/okey/PlayScene.ts:1072-1100, 1379, 1389`). Esc or P pauses solo games.

## Rules and mechanics

Pure, seeded rules in `games/okey/logic.ts` (unit-tested in `logic.test.ts`): a verbatim copy of the
platform's `packages/shared/src/okey/rules.ts`, the original since platform ADR 0033, under one header
line; CI compares the two (`.github/workflows/ci.yml`, "Vendored adapter and Okey rules match the
platform"). Solo play, rooms and host-run tables compute the table from a shared seed and only actions
travel online; a refereed table runs the same rules on the platform's server.

- **Tiles:** 106: four colours × 1–13 × two copies plus two false jokers (`logic.ts:29-37`).
- **Deal:** a face-up indicator (never a false joker) decides the okey: same colour, next number, 13 → 1
  (`logic.ts:51-53, 64-82`). The dealer gets 15 tiles, the others 14; 48 stay in the middle pile.
  The dealer rotates from a seed-derived start each hand.
- **Wilds:** both okeys are wild; the false jokers play as the okey's own colour and number
  (`faceOf`, `logic.ts:91-96`).
- **Turn:** draw (middle pile or the previous player's last throw), then throw one tile; the dealer
  only throws on the first turn.
- **Finish:** throw the 15th tile while the other 14 form sets (3–4 of a number in different colours)
  and runs (3+ consecutive in one colour, 12-13-1 allowed), or seven pairs (`winKind`,
  `logic.ts:276-288`). When an okey is spare, the finishing throw always uses it, on every screen
  (`PlayScene.ts:627-636`, `findFinish`, `logic.ts:304-330`).
- **Points per hand:** 2, ×2 for seven pairs, ×2 for throwing the okey: 2, 4 or 8
  (`handPoints`, `logic.ts:342-344`; `endHand`, `PlayScene.ts:1185-1193`; a refereed table takes the
  referee's points). Only the winner scores.
- **Empty pile:** drawing from an empty middle pile ends the hand with no winner (`PlayScene.ts:613-617`).
- **Bots** (`logic.ts:353-436`): value a hand by tiles in groups, near-groups, wilds and pairs. Normal
  (all online bots): low discard noise 0.2, takes a discard when it improves the hand by 1.5, always
  finishes with a spare okey. Easy (solo only): noise 2.5, edge 3, ignores a wanted discard 35% of the
  time, finishes with a spare okey only 10% of the time. Bots play after 0.65–1.15 s.
- **Turn clock:** online only, 30 s by default (a table sets 5–300 s); when it runs out the player's
  own game plays the move, and the host does so 5 s later for a throttled tab (`PlayScene.ts:46-49,
  1967-2014`). Solo has no clock; a bot may ask the player to hurry after 22 s. At a refereed table the
  clock is display only, counted from the view's `turnStartedAt` / `turnMs` on the server's clock as
  this device estimates it (`PlayScene.ts:1635-1637, 1986-1990`): the platform page claims an overdue
  turn 5 s past it and the server plays it (marked "time is up" on the player's screen); as a safety
  net the next present player's game claims it 4 s later still (`PlayScene.ts:1954-1964`).

## How a round ends

The round is a match of several hands.

- **Hand end:** a player finishes, or the middle pile runs out; a hand panel shows this hand's and the
  total points; the solo player (or the host) presses NEXT HAND, and RESULTS after the last hand
  (`PlayScene.ts:1367-1394`). At a refereed table any player presses it (the `next` act with the hand
  number, so a second press does nothing; `PlayScene.ts:1374-1380, 1935-1947`).
- **Match end (win or loss):** `this.endGame({ win, title, delay: 300 })`
  (`games/okey/PlayScene.ts:1414`); at a refereed table once the referee's view says `done`
  (`PlayScene.ts:1684-1687`). `win: true` when the player's total is the highest, alone or
  shared with others, and above 0. Titles: "YOU WON THE MATCH!" (alone on top), "Shared first place:
  <names>" / "Ortak birinci: <names>" (a shared first place, the player among them), "Nobody finished
  a hand" (every total 0) or "Winner: <names>".
- **Online two-player room, opponent leaves:** the core ends with `win: true`, "Your opponent left"
  (`src/core/ArcadeScene.ts:95`). At a table (protocol 2.7) a leaving player's seat is played by a bot
  and the match goes on (`PlayScene.ts:1513-1528`); at a refereed table the server plays it (the view
  marks it away).
- **Other:** quitting from the pause menu (solo only).
- **Win reachable?** Yes: win more points than each of the three bots over 5 hands. Against Normal
  bots this needs roughly two or more hand wins.
- **Ads:** no `ads` block in `main.ts`: no rewarded continue, no 2× reward.

## Progression and difficulty

No progression inside a match beyond the running totals; each hand is a fresh deal. The menu's Easy /
Normal toggle (`difficulty: true`) only weakens the solo bots; online tables always play Normal. Match
history and per-seat stats (hands won, okey finishes, pairs finishes, streak) are recorded with
`recordMatch` and shown on player cards.

## Scoring and records

The leaderboard score is the player's match points × 100 (`PlayScene.ts:1151, 1410`), so a single
match is worth 0 to 4,000 (five eight-point hands). Higher is better; Easy matches do not set the best.
Online match scores stay off the leaderboard.

## Modes

- **Solo vs 3 bots** (Ayşe, Mehmet, Zeynep), Easy / Normal, 5 hands.
- **Online room (2 players):** the two people plus two Normal bots.
- **Online table (`"multiplayer": 4`, protocol 2.7):** up to four people, bots fill empty seats and stand
  in for anyone who drops; the table sets hands per match (1–21) and seconds per turn. A returning
  player asks the host for the game so far and resumes (`main.ts:73-81`). Quick chat; the host's
  game plays bots and absent players; host hand-over is supported.
- **Refereed online table (protocol 2.10, `net.referee === 'okey'`; platform ADR 0033):** the platform's
  server deals, keeps every rack and the pile, checks each move and plays the bots and away seats. The
  game is a thin client (`PlayScene.ts:1574-1964`, state parsing in `games/okey/referee-view.ts`): the
  host's game sends `start` when the round begins (again after a finished match, for a rematch;
  `PlayScene.ts:1599-1625`), everyone waits for the first state ("Dealing the tiles…"); the player's
  draw, take, throw and finish go as `move` acts (a throw shows at once, the rest when the state
  comes; a refused move is drawn again from the latest state with a short word for "not your turn",
  "not finished" and connection problems; after an accepted move the next one waits until the
  screen shows the referee's state with it (the view and the player's rack arrive separately), so a
  quick second tap is not sent; `PlayScene.ts:1904-1932`). Each state's log plays out one
  move at a time (another seat's draw as a face-down tile, a take or throw with its tile;
  `PlayScene.ts:1653-1707, 1779-1819`), then the screen settles on the view: discards, counts, the
  pile, whose turn, scores, away seats, the winner's rack at the hand's end (`PlayScene.ts:1846-1873`).
  The player's own arrangement of the rack is kept; only tiles that came or went move
  (`PlayScene.ts:1879-1901`). A player whose menu opens during a match (a reload) sits straight down
  at it (`main.ts:59-72`). None of the old act / next / hello / sync messages are sent; quick chat
  still is. Tested with `node scripts/referee-harness.mjs --dev`, which runs the platform's own
  referee engine (`tools/okey-referee/`) in the bench's host page.

## Content

One rule set; deals are generated from a seed. Table felt, rack and tiles are painted in code
(`games/okey/art.ts`).

## Session length

With bots thinking about 1 s and 48 tiles in the pile, a hand lasts 3–6 minutes; a five-hand solo
match is about 15–30 minutes. Online length depends on the table's settings.

## Presentation

2D, modern style (card / strategy / casual genres) in landscape only: a green felt table, painted
tiles, four seats with portraits. The player's platform character is used for their own seat, and the
bots get the characters nobody chose (`PlayScene.ts:245-253`). Juice: drawn tiles arc across the
table, the okey finish gets a celebration, bursts and chips sounds, a pulsing turn ring and timer.
Sounds: Kenney `sfx-casino` and `sfx-interface`, plus `oga/junkala-sfx` fanfare and coins.

## Open questions and issues

None found.
