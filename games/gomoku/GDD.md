---
slug: gomoku
title: { en: Five in a Row, tr: Beşli Taş }
engine: phaser
orientation: adaptive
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
  tapping elsewhere only moves the aim (`games/gomoku/PlayScene.ts:70-85`).
- **Mouse:** hover to aim, click once to place.
- **Keyboard:** arrows or W A S D move the cursor (wrapping at the edges), Space / Enter / Z place
  (`PlayScene.ts:86-96`). Esc or P pauses solo games.
- Touch screens show a hint line under the legend ("Tap: aim · Tap again: place").
- **Key help (desktop):** `keyHelp` in `games/gomoku/main.ts` lists the keys as key caps in the menu's
  HOW TO PLAY card and the pause strip; `showKeyHelp` shows them once along the bottom of the first
  round (`PlayScene.ts:67`; landscape: under the side column).

## Rules and mechanics

- **Board:** 15 × 15 intersections (44 px apart in portrait, 38 px in landscape), with five star
  points (`ai.ts:2`, `board.ts:13`). Black moves first. Free rules: five or more in a row wins, no renju
  restrictions (`winLine`, `ai.ts:9-25`). A full board is a draw.
- **Colours:** solo, the player takes black in odd rounds and white in even rounds
  (`PlayScene.ts:152`). Online, the player who starts the round (`net.myTurnFirst`) plays black.
- **AI** (`ai.ts:150-199`): scores every empty point within two cells of a stone by the line shapes it
  makes for itself (attack × 1.1) and for the player (defence × `defW`). It always takes a winning
  five, blocks the player's five unless it blunders (chance `blunder / 2`), searches for a victory by
  continuous fours (VCF) to depth `vcf` with a 6,000-node budget, adds random noise, may pick one of
  its top five moves at random (chance `blunder`), and on the top two levels looks one reply ahead to
  avoid handing the player a double threat. It thinks for 0.38–0.65 s (`PlayScene.ts:176`).
- **Rival ladder** (`ai.ts:135-148`):
  - Normal: Rookie (noise 1.4, defence 0.35, blunder 30%), Apprentice (0.7, 0.65, 15%), Adept
    (0.3, 0.9, 5%), Tough (0.1, 1, 0, VCF 5), Expert (0.04, 1, 0, look-ahead, VCF 8), Grandmaster
    (0, 1, 0, look-ahead, VCF 12).
  - Easy: three levels with noise 2 / 1.6 / 1.2, defence 0.25–0.45, blunder 45–25%, no VCF.
- **Lives:** 3 in solo. A lost round costs a life and resets the streak; a draw costs nothing.
- **Online move clock** (`TurnClock`, `src/core/turn-clock.ts`; set up at `PlayScene.ts:59`): each
  move has 30 s, shown on both screens as a bar and seconds in a chip on the second HUD row (it ticks
  in the last 5 s of the player's own move). It starts when a turn begins (`setTurn`,
  `PlayScene.ts:166`), holds while a stone drops (`place`, `PlayScene.ts:220`) and hides when the
  game is decided (`finish`, `PlayScene.ts:251`), as the result banner takes its row. When it runs
  out on the mover's own screen, their game places a stone for them with the easiest computer level
  (Easy's first rival; a random empty point if that finds none) and sends it like any move
  (`autoMove`, `PlayScene.ts:192`). The waiting screen lets the clock run on; 10 s after it ran out
  with no move (the other game is not running, e.g. a frozen background tab) the waiting player wins
  (see How a round ends).

## How a round ends

A "round" here is one game on the board; the run (what the result screen ends) spans many rounds solo.

- **Solo, round won:** five in a row for the player → `finish()` adds points and promotes the rival
  one level, capped at the last (`games/gomoku/PlayScene.ts:267-273`); the board clears and the run
  continues.
- **Solo, round lost or drawn:** loss costs a life (`PlayScene.ts:274-277`); draw scores 25
  (`PlayScene.ts:278-281`). Also a draw when the AI finds no move (`PlayScene.ts:214`).
- **Solo, run over (loss):** lives reach 0 → `this.endGame({ delay: 2200 })`
  (`games/gomoku/PlayScene.ts:283`). Default title "GAME OVER" / "OYUN BİTTİ", `win` false. This is
  the only way a solo run ends, so a solo run never reports a win.
- **Online, one game:** `this.endGame({ win, title: draw ? t('draw') : win ? t('youWin') : t('youLose'),
  draw, delay: 2200 })` (`games/gomoku/PlayScene.ts:264`). `win: true` for the player who made five;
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
(`PlayScene.ts:39`).

## Scoring and records

- Solo won round: `100 × (level + 1) + 5 × max(0, 40 − own moves) + 25 × streak`
  (`PlayScene.ts:269`), so faster wins against higher rivals with a long streak pay most. Draw: 25.
- The run's total is the score sent in GHA_END; higher is better; Easy runs do not set the best.
- Online: a win scores `100 + 5 × max(0, 60 − own moves)`, a draw 25, a loss 0
  (`PlayScene.ts:258-261`); the platform keeps online match scores off the leaderboard.

## Modes

- **Solo vs AI:** the ladder above, Easy / Normal.
- **Online 2-player** (`"multiplayer": true`): one game per match, moves sent as `{ i, n }` messages
  with a move counter so stale messages after a rematch are dropped (`PlayScene.ts:8, 98-104,
  124-130`). No pause online; each move has a 30 s clock, and a player who leaves, or whose game stops answering
  10 s past the clock, hands the other a win. The rival chip shows the opponent's name.

## Content

One board; no handcrafted content. The AI levels are the only tuning tables (`ai.ts:135-148`).
Stones are drawn on canvases with radial gradients (`board.ts:60-75`).

## Session length

A gomoku round between an average player and the AI lasts 20–40 moves each, about 2–4 minutes. An
average player beats the first two or three rivals and then loses three rounds, so a run is about 4–8
rounds, 10–20 minutes. Online, one game is 3–6 minutes.

## Presentation

2D, modern style (strategy / puzzle / casual genres), **adaptive** (`"orientation": "adaptive"`):
landscape 1280×720 on desktops and tablets, portrait 720×1280 on phones (`?orient=portrait|landscape`
forces one). The layouts are in `layout()` (`games/gomoku/board.ts:39`):
- **Portrait:** the HUD on top (score, level, lives; the rival and streak chips on the second row),
  the turn chip, the board and the legend card (who plays black and white) under it.
- **Landscape:** the board on the left; a side column on the right with the turn chip (the round
  banner shows there too), the legend card (two rows) and the rival and streak chips (online: the
  opponent and the move clock).

The board's drawing lives in `board.ts` (`BoardView`, `Legend`), shared by the Play scene and the
menu's backdrop: a room of dark stained planks under a warm glow, a kaya board with grain, a lighter
edge, its thickness and shadow, the ink grid and star points; glossy stones that drop in with a puff,
a red last-move dot, a sweeping glow over the winning five, shake and flashes on win or loss, a turn
chip with the side to move.

**Menu** (`games/gomoku/theme.ts`, `menuTheme` in `main.ts`): Spicy Rice; a warm gold logo with a red
rim over a corner of the board with five black stones in a row and a red seal; kaya wood plaque
buttons with a lacquer panel inlaid (PLAY seal red, the rest ink black) and a black and a white stone
at the ends, a gold glow on hover and a gold rim on the chosen switch segment; the switch in a dark
groove; the board's edge with grid ticks round the screen with a black and a white stone in each
corner; the how-to on rice paper between two wood rollers with a red seal. Behind it, a live game
(`menuDecor`): two computer rivals (the Normal ladder's third level) play on the real board in the
Play scene's layout, opening mid-game (20 stones in), the winning five glowing before the stones spin
away for a new game. The pause and result screens wear the same theme (dark ink text on the paper).

Sounds: Kenney `sfx-casino` chip clicks for stones and `oga/junkala-sfx` blips, coins, fanfare and
negative sounds. No platform character.

Since 1.2.2 the game opens with its own boot intro (`intro.ts`): stones drop in turn on the kaya board under the lantern, black builds an open four, white blocks one end and the fifth black stone lands on the other, a gold glow running along the five with a burst of sparks before the themed logo lands.

## Open questions and issues

None found.
