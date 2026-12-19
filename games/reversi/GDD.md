---
slug: reversi
title: { en: Reversi, tr: Reversi }
engine: phaser
orientation: adaptive
structure: match
modes: [vs-ai, online-2p]
win: Online only, end a game with more discs than the opponent; solo runs have no win.
ends_when: Solo, the player loses a second round to the computer; online, the board is decided or the opponent leaves or times out.
won_flag: sometimes
levels: 6 computer rivals (Rookie to Legend; 3 on Easy), then endless rounds at the top level
session: 2–4 min per game; a solo run of 3–6 games is 8–20 min
score: Solo, 2 per flipped disc plus round bonuses (150 × rival level + 10 × margin + 50 × streak); online, the disc count.
issues: 0
---

# Reversi — game design document

## Pitch

Classic Othello on an 8 × 8 board: place a disc to trap a line of the opponent's discs and flip
them to your colour. Solo you climb a ladder of ever stronger computer rivals; online you play a
friend.

## Goal

Solo: win as many rounds in a row as possible against a rival that gets stronger after every win,
before two lost rounds end the run, for a high score. Online: end the game with more discs.

## Core loop

1. YOUR TURN: the legal squares are marked with pulsing dots.
2. Place a disc; the trapped lines flip in a wave outward from it.
3. The rival answers (AI THINKING, 0.4–0.7 s) or the friend moves.
4. No legal move: PASS!. Neither side can move: discs are counted, a banner shows the result,
   and solo play starts the next round.

## Controls

- **Touch / mouse:** tap a square. Solo, a tap on an illegal square buzzes and wiggles the cursor.
  Online, it jumps the cursor to the nearest legal square and a second tap plays it
  (`PlayScene.ts:202-214`). Touch screens show "Tap a dotted square to place a disc" under the
  count card.
- **Keyboard:** arrows or WASD move a cursor (wrapping at the edges), Space, Enter or Z plays it
  (`PlayScene.ts:85-89`). Esc or P pauses a solo game (online games have no pause).
- **Key help (desktop):** `keyHelp` in `games/reversi/main.ts` lists the keys as key caps in the menu's
  HOW TO PLAY card and the pause strip; `showKeyHelp` shows them once along the bottom of the first
  round (`PlayScene.ts:71`; landscape: under the side column).

## Rules and mechanics

- Standard Reversi: start with four discs in the centre, black moves first, a move must flip at least
  one disc in any of the eight directions, a side with no move passes, the game ends when neither can
  move, most discs wins (`ai.ts` holds the rules).
- **Solo colours:** the player takes black and opens odd rounds; in even rounds the computer takes
  black and opens (`PlayScene.ts:159`).
- **Computer rivals** (`PlayScene.ts:6-8`): Normal ladder of six, as [search depth, chance of a
  random move]: Rookie [1, 40 %], Easy [2, 15 %], Medium 3, Hard 4, Expert 5, Legend 7. Easy ladder of
  three: [1, 65 %], [1, 50 %], [2, 40 %]. The AI (`ai.ts`) is an alpha-beta search with iterative
  deepening and a hard 80 ms budget per move, evaluated by a positional weight table plus mobility, and
  pure disc count in the last 10 empties.
- **Ladder:** each won round moves the rival up one level (capped at the last); a loss costs one of
  2 lives and resets the streak; a draw changes nothing but pays 50.
- **Online:** one game. The round's starter plays black (`net.myTurnFirst`); both screens apply the
  same moves (numbered, so stale messages after a rematch are dropped).
- **Online move clock** (`TurnClock`, `src/core/turn-clock.ts`; set up at `PlayScene.ts:63`): each
  move has 30 s, shown on both screens as a bar and seconds in a chip on the second HUD row (it ticks
  in the last 5 s of the player's own move). It restarts at every turn (`nextTurn`,
  `PlayScene.ts:181`), so a player who moves again after the other's pass gets a fresh 30 s; it holds
  during a pass (`PlayScene.ts:175`), while the discs flip (`play`, `PlayScene.ts:251`) and once the
  game is decided (`finishRound`, `PlayScene.ts:288`). When it runs out on the mover's own screen,
  their game plays a random legal square for them and sends it like any move (`autoMove`,
  `PlayScene.ts:226`). The waiting screen lets the clock run on; 10 s after it ran out with no move
  (the other game is not running, e.g. a frozen background tab) the waiting player wins (see How a
  round ends).

## How a round ends

- **Solo loss (run over):** the second lost round: `endGame({ delay: 1800 })` at
  `games/reversi/PlayScene.ts:313`. No `win`, no title: the result screen shows "GAME OVER". Won and
  drawn rounds never end the run, so a solo run always ends in a loss and `win` is never true.
- **Online:** when neither side can move, `endGame({ win, title, draw, delay: 2000 })` at
  `games/reversi/PlayScene.ts:341`: `win: true` with YOU WIN! when the player has more discs, YOU LOSE
  when fewer, DRAW when equal (`draw: true`).
- **Online, opponent leaves:** the core ends the game with `win: true` and the "opponent left" title
  (`src/core/ArcadeScene.ts:95`).
- **Online, opponent timed out:** no move comes `PEER_GRACE` (10 s) after the opponent's 30 s move
  clock ran out: the waiting screen's `TurnClock` calls the core's `claimTimeout()`
  (`src/core/ArcadeScene.ts:221`), which sends `__timeout` and ends with `win: true` and "Opponent
  timed out" / "Rakibin süresi doldu". The other game ends its round with `win: false` and "Your time
  ran out" / "Süren doldu" when the message reaches it (`src/core/ArcadeScene.ts:124`), e.g. when a
  frozen background tab comes back.
- **Other:** quitting from the solo pause menu.
- Reachability: an online win only needs a better disc count than a friend. A solo run has no win;
  reaching Legend (five straight wins on Normal) only keeps the run going.
- Rewarded ads: no `ads` block in `main.ts`, so no continue and no double-score offer.

## Progression and difficulty

Within a solo run the rival climbs one level per won round (Rookie → Legend on Normal, three levels
on Easy); the HUD shows the level, the rival's name and the streak. Easy/Normal switch
(`difficulty: true`); Easy runs are practice and stay off the best and the leaderboard. Nothing is
saved between runs.

## Scoring and records

- Solo, each player move: 2 × discs flipped (`PlayScene.ts:222`).
- Solo, won round: `150 × (level + 1) + 10 × disc margin + 50 × streak` (`PlayScene.ts:298`), where
  `level + 1` is the beaten rival's number (1–6). Draw: 50.
- Online: the score is set to the player's final disc count (`PlayScene.ts:328`).
- The total goes to GHA_END and the best (solo Normal only for the best); higher is better.

## Modes

- **Solo against the computer**, Easy or Normal, with the ladder above.
- **Online, two players** (`"multiplayer": true`): one game, no pause, no lives HUD; the opponent's
  name is shown in a chip. Each move has a 30 s clock; a player who leaves, or whose game stops
  answering 10 s past the clock, hands the other a win. Rematch starters follow the core rule: the previous winner starts, a draw
  swaps the starter.

## Content

One 8 × 8 board; no handcrafted content. Kenney Boardgame Pack chips for the discs.

## Session length

A game has about 60 moves; the player makes about 30 at 2–5 s, the AI 30 at 0.5–0.8 s, plus the flip
animations: 2–4 minutes. An average solo player wins 1–4 rounds before losing two: 8–20 minutes per run.

## Presentation

2D, modern style, **adaptive** (`"orientation": "adaptive"`): landscape 1280×720 on desktops and
tablets, portrait 720×1280 on phones (`?orient=portrait|landscape` forces one). The layouts are in
`layout()` (`games/reversi/board.ts:34`):
- **Portrait:** the HUD on top (score, level, lives; the rival and streak chips on the second row),
  the turn chip, the board (82 px squares) and the disc-count card under it.
- **Landscape:** the board (70 px squares) on the left; a side column on the right with the turn chip,
  the count card (black over white) and the rival and streak chips (online: the opponent and the
  move clock).

The board's drawing lives in `board.ts` (`BoardView`, `CountPanel`), shared by the Play scene and the
menu's backdrop: a dark green club room with faint diamonds under a warm lamp, a walnut frame with
grain and brass corner caps, green felt with fibres, the grid and its four star points, Kenney chips
as discs, a flip animation that ripples outward with rising pitch, a shake on flips of five or more,
confetti bursts on a win.

**Menu** (`games/reversi/theme.ts`, `menuTheme` in `main.ts`): Cinzel; an ivory logo with a brass rim
and a black extrusion over the four opening discs on felt (one turning over); lacquered disc buttons
(PLAY emerald, the rest black) with a brass inlay, standing on a disc's white-over-black edge, a brass
glow on hover and a brass rim on the chosen switch segment; the switch in a walnut slot lined with
felt; a walnut rail with brass studs round the screen with a pair of discs in each corner; the how-to
on a felt card in a walnut frame with brass corner brackets. Behind it, a live game (`menuDecor`): two
computer rivals (depth 3, 15 % loose moves) play on the real board in the Play scene's layout,
opening mid-game (22 moves in), flipping in waves, and a finished board spins away for a new game.
The pause and result screens wear the same theme.

Sounds: Kenney casino chip sounds and Junkala blips and fanfares. No platform character.

Since 1.2.2 the game opens with its own boot intro (`intro.ts`): the walnut board on green felt under a warm lamp, mid-game: a brass cursor picks a square, a black disc drops on it and six white discs turn over in waves along three lines while the disc-count stacks change and brass sparks fly, then the logo lands.

## Open questions and issues

None found.
