---
slug: gomoku
title: { en: Five in a Row, tr: Beşli Taş }
engine: phaser
orientation: portrait
structure: match
modes: [vs-ai, online-2p]
win: Solo has no win (the run ends after three lost rounds); online, the player who first lines up five stones wins the single game.
ends_when: Solo, the third lost round; online, one game won, lost or drawn, or the opponent leaving or timing out.
won_flag: sometimes
levels: 6 AI rivals (3 in Easy), the last repeats until the run ends
session: 10–20 min solo (rounds of 2–4 min, a run of 4–8 rounds); 3–6 min online
score: Solo, per won round 100 × rival level + 5 per own move under 40 + 25 × streak, 25 per draw; online, 100 + 5 per own move under 60 for a win, 25 for a draw.
issues: 0
---

# Five in a Row — game design document

## Pitch

Free-style gomoku on a 15 × 15 wooden board: take turns placing black and white stones and be the
first to line up five. Solo, climb a ladder of six computer rivals with three lives; online, play a
friend.

## Goal

Solo: win as many rounds as possible, climbing from Rookie to Grandmaster, before losing three rounds.
Across runs: beat the best score (Normal runs only). Online: win the game.

## Core loop

Aim at an intersection → place a stone → read the rival's reply (marked with a red dot) → block its
open threes and fours while building your own double threat → five in a row ends the round → the
board clears and the next round starts with colours swapped.

## Controls

- **Touch:** tap an intersection to aim (a ghost stone appears), tap the same point again to place;
  tapping elsewhere only moves the aim (`games/gomoku/PlayScene.ts:106-116`).
- **Mouse:** hover to aim, click once to place.
- **Keyboard:** arrows or W A S D move the cursor (wrapping at the edges), Space / Enter / Z place
  (`PlayScene.ts:117-127`). Esc or P pauses solo games.
- A hint line under the board shows the touch or keyboard help.

## Rules and mechanics

- **Board:** 15 × 15 intersections, 44 px apart, with five star points (`ai.ts:2`,
  `PlayScene.ts:5-9`). Black moves first. Free rules: five or more in a row wins, no renju
  restrictions (`winLine`, `ai.ts:9-25`). A full board is a draw.
- **Colours:** solo, the player takes black in odd rounds and white in even rounds
  (`PlayScene.ts:201`). Online, the player who starts the round (`net.myTurnFirst`) plays black.
- **AI** (`ai.ts:150-199`): scores every empty point within two cells of a stone by the line shapes it
  makes for itself (attack × 1.1) and for the player (defence × `defW`). It always takes a winning
  five, blocks the player's five unless it blunders (chance `blunder / 2`), searches for a victory by
  continuous fours (VCF) to depth `vcf` with a 6,000-node budget, adds random noise, may pick one of
  its top five moves at random (chance `blunder`), and on the top two levels looks one reply ahead to
  avoid handing the player a double threat. It thinks for 0.38–0.65 s (`PlayScene.ts:225`).
- **Rival ladder** (`ai.ts:135-148`):
  - Normal: Rookie (noise 1.4, defence 0.35, blunder 30%), Apprentice (0.7, 0.65, 15%), Adept
    (0.3, 0.9, 5%), Tough (0.1, 1, 0, VCF 5), Expert (0.04, 1, 0, look-ahead, VCF 8), Grandmaster
    (0, 1, 0, look-ahead, VCF 12).
  - Easy: three levels with noise 2 / 1.6 / 1.2, defence 0.25–0.45, blunder 45–25%, no VCF.
- **Lives:** 3 in solo. A lost round costs a life and resets the streak; a draw costs nothing.
- **Online move clock** (`TurnClock`, `src/core/turn-clock.ts`; set up at `PlayScene.ts:86`): each
  move has 30 s, shown on both screens as a bar and seconds in a chip on the second HUD row (it ticks
  in the last 5 s of the player's own move). It starts when a turn begins (`setTurn`,
  `PlayScene.ts:215`), holds while a stone drops (`place`, `PlayScene.ts:269`) and hides when the
  game is decided (`finish`, `PlayScene.ts:315`), as the result banner takes its row. When it runs
  out on the mover's own screen, their game places a stone for them with the easiest computer level
  (Easy's first rival; a random empty point if that finds none) and sends it like any move
  (`autoMove`, `PlayScene.ts:241`). The waiting screen lets the clock run on; 10 s after it ran out
  with no move (the other game is not running, e.g. a frozen background tab) the waiting player wins
  (see How a round ends).

## How a round ends

A "round" here is one game on the board; the run (what the result screen ends) spans many rounds solo.

- **Solo, round won:** five in a row for the player → `finish()` adds points and promotes the rival
  one level, capped at the last (`games/gomoku/PlayScene.ts:331-337`); the board clears and the run
  continues.
- **Solo, round lost or drawn:** loss costs a life (`PlayScene.ts:338-341`); draw scores 25
  (`PlayScene.ts:342-345`). Also a draw when the AI finds no move (`PlayScene.ts:263`).
- **Solo, run over (loss):** lives reach 0 → `this.endGame({ delay: 2200 })`
  (`games/gomoku/PlayScene.ts:347`). Default title "GAME OVER" / "OYUN BİTTİ", `win` false. This is
  the only way a solo run ends, so a solo run never reports a win.
- **Online, one game:** `this.endGame({ win, title: draw ? t('draw') : win ? t('youWin') : t('youLose'),
  draw, delay: 2200 })` (`games/gomoku/PlayScene.ts:328`). `win: true` for the player who made five;
  titles "YOU WIN!", "YOU LOSE" or "DRAW". The host can offer a rematch.
- **Online, opponent leaves:** the core ends the game with `win: true` and the title "Your opponent
  left" (`src/core/ArcadeScene.ts:95`).
- **Online, opponent timed out:** no move comes `PEER_GRACE` (10 s) after the opponent's 30 s move
  clock ran out: the waiting screen's `TurnClock` calls the core's `claimTimeout()`
  (`src/core/ArcadeScene.ts:221`), which sends `__timeout` and ends with `win: true` and "Opponent
  timed out" / "Rakibin süresi doldu". The other game ends its round with `win: false` and "Your time
  ran out" / "Süren doldu" when the message reaches it (`src/core/ArcadeScene.ts:124`), e.g. when a
  frozen background tab comes back.
- **Other:** quitting from the pause menu (solo only).
- **Win reachable?** Only online. Solo is an endless ladder; Grandmaster repeats until three losses.
- **Ads:** no `ads` block in `main.ts`: no rewarded continue, no 2× reward.

## Progression and difficulty

Within a solo run each won round moves the rival up one step (six in Normal, three in Easy); the HUD
shows "Rival: <name>", the level number, lives and the win streak. Nothing persists between runs
except the best score. The menu's Easy / Normal toggle (`difficulty: true`) swaps the ladder
(`PlayScene.ts:49`).

## Scoring and records

- Solo won round: `100 × (level + 1) + 5 × max(0, 40 − own moves) + 25 × streak`
  (`PlayScene.ts:333`), so faster wins against higher rivals with a long streak pay most. Draw: 25.
- The run's total is the score sent in GHA_END; higher is better; Easy runs do not set the best.
- Online: a win scores `100 + 5 × max(0, 60 − own moves)`, a draw 25, a loss 0
  (`PlayScene.ts:322-327`); the platform keeps online match scores off the leaderboard.

## Modes

- **Solo vs AI:** the ladder above, Easy / Normal.
- **Online 2-player** (`"multiplayer": true`): one game per match, moves sent as `{ i, n }` messages
  with a move counter so stale messages after a rematch are dropped (`PlayScene.ts:12-13, 130-134,
  174-180`). No pause online; each move has a 30 s clock, and a player who leaves, or whose game stops answering
  10 s past the clock, hands the other a win. The rival chip shows the opponent's name.

## Content

One board; no handcrafted content. The AI levels are the only tuning tables (`ai.ts:135-148`).
Stones are drawn on canvases with radial gradients (`PlayScene.ts:140-155`).

## Session length

A gomoku round between an average player and the AI lasts 20–40 moves each, about 2–4 minutes. An
average player beats the first two or three rivals and then loses three rounds, so a run is about 4–8
rounds, 10–20 minutes. Online, one game is 3–6 minutes.

## Presentation

2D, modern style (strategy / puzzle / casual genres): a wooden board on a dark brown background,
glossy stones that drop in with a puff, a red last-move dot, a sweeping glow over the winning five,
shake and flashes on win or loss, a turn chip with the side to move. Sounds: Kenney `sfx-casino` chip
clicks for stones and `oga/junkala-sfx` blips, coins, fanfare and negative sounds. No platform
character.

## Open questions and issues

None found.
