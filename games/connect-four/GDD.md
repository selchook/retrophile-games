---
slug: connect-four
title: { en: Four in a Row, tr: Dört Bağla }
engine: phaser
orientation: adaptive
structure: endless
modes: [vs-ai, online-2p]
win: Online only, by lining up four first; a solo run against the computer has no win and ends when the third round is lost.
ends_when: Solo, the third lost round; online, the first line of four, a full board (draw), the opponent leaving or timing out.
won_flag: sometimes
levels: endless
session: 5–10 min solo (rounds of about 1 min; most runs last 5–8 rounds), 1–2 min online
score: Solo, 100 × rival level + 10 per move under 22 + 25 × streak per won round and 25 per draw; online, 100 + the move bonus for a win, 25 for a draw, 0 for a loss.
issues: 0
---

# Four in a Row — game design document

## Pitch

The classic drop-four game on a 7 × 6 board. Solo, it is a run of rounds against a computer rival
that gets smarter with every round you win, until you have lost three; online, two players play one
game.

## Goal

- **Solo:** win as many rounds as possible, and quickly, while the rival climbs from Rookie to
  Legend; the score adds up over the run. Over many runs: beat the best score.
- **Online:** line up four before the opponent.

## Core loop

1. Wait for YOUR TURN; a chip bobs over the chosen column.
2. Pick a column and drop; the chip bounces down to the lowest free hole.
3. The rival answers (after 0.35–0.65 s of "AI THINKING").
4. A line of four or a full board ends the round; the board empties and the next round starts.

## Controls

- **Touch / mouse:** tap a column anywhere on the screen below y 110 to drop there; on desktop the
  hover chip follows the pointer (`games/connect-four/PlayScene.ts:74`–`84`). Touch screens show
  "Tap a column to drop a chip" under the legend.
- **Keyboard:** ← → or A / D pick a column (wrapping round), Space, Enter, ↓, S or Z drop, 1–7 drop
  straight into that column (`PlayScene.ts:85`–`98`). Esc or P pauses a solo game; online games have
  no pause.
- **Key help (desktop):** `keyHelp` in `games/connect-four/main.ts` lists the keys as key caps in the
  menu's HOW TO PLAY card and the pause strip; `showKeyHelp` shows them once along the bottom of the
  first round (`PlayScene.ts:72`; landscape: under the side column).
- A full column refuses the chip with an error sound and a shake.

## Rules and mechanics

- Board 7 columns × 6 rows; 69 possible four-in-a-row windows (`ai.ts:8`).
- Red (the player solo; the host online) and yellow (the computer solo; the guest online).
- **Solo turn order:** the player opens odd rounds, the computer even rounds (`startRound`,
  `PlayScene.ts:177`).
- **The computer** (`Brain.choose`, `games/connect-four/ai.ts`): with its level's random-move chance it
  plays any legal column; otherwise it takes an instant win, blocks an instant loss, then runs
  negamax with alpha-beta and iterative deepening (centre-first move order, a window-count evaluation
  plus a bonus for the centre column), with a 90 ms time budget per move.
- **Rival ladder** (`LEVELS`, `PlayScene.ts:7`), [search depth, random-move chance]:
  Rookie [1, 45 %], Easy [2, 25 %], Medium [3, 12 %], Tough [4, 5 %], Hard [5, 0], Expert [6, 0],
  Legend [9, 0]. Each won round moves one step up (capped at Legend); losses and draws leave it.
- **Easy difficulty** (`difficulty: true` in `main.ts`; `EASY_LEVELS`, `PlayScene.ts:9`): a three-step
  ladder [1, 60 %], [1, 45 %], [2, 35 %], shown with the names Rookie, Easy and Medium. Easy runs are
  practice and stay off the leaderboard.
- **Lives (solo):** 3; a lost round costs one and resets the streak. A draw costs nothing.
- **Online:** host = red, guest = yellow; each move is sent as `{ column, move number }` and applied on
  the other side when it is their turn (`takeRemote`, `PlayScene.ts:113`); both sides run the same
  rules and reach the same verdict. Who moves first follows the core rule: the host in the first
  game, then the previous game's winner (alternating after a draw) (`net.recordResult`,
  `src/core/net.ts`).
- **Online move clock** (`TurnClock`, `src/core/turn-clock.ts`; set up at `PlayScene.ts:62`): each
  move has 30 s, shown on both screens as a bar and seconds in a chip on the second HUD row (it ticks
  in the last 5 s of the player's own move). When it runs out on the mover's own screen, their game
  drops into a random open column (`autoDrop`, `PlayScene.ts:198`). The waiting screen lets the
  clock run on; 10 s after it ran out with no move (the other game is not running, e.g. a frozen
  background tab) the waiting player wins (see How a round ends).

## How a round ends

- **Solo, loss:** the third lost round ends the run: `this.endGame({ delay: 1600 })` at
  `games/connect-four/PlayScene.ts:270`. No `win`, no title: "GAME OVER" / "OYUN BİTTİ". This is the
  only end of a solo run; winning rounds never ends it, even at Legend.
- **Online, win / loss / draw:** the game ends at the first line of four or a full board:
  `this.endGame({ win, title, draw: winner === 0, delay: 1800 })` at `PlayScene.ts:298`, with the
  title "YOU WIN!" (`win: true`), "YOU LOSE" or "DRAW" (`win: false`).
- **Online, opponent left:** the core ends the match as a win for the player who stayed:
  `endGame({ win: true, title: t('peerLeft') })` at `src/core/ArcadeScene.ts:95` ("Your opponent
  left").
- **Online, opponent timed out:** no move comes `PEER_GRACE` (10 s) after the opponent's 30 s move
  clock ran out: the waiting screen's `TurnClock` calls the core's `claimTimeout()`
  (`src/core/ArcadeScene.ts:221`), which sends `__timeout` and ends with `win: true` and "Opponent
  timed out" / "Rakibin süresi doldu". The other game ends its round with `win: false` and "Your time
  ran out" / "Süren doldu" when the message reaches it (`src/core/ArcadeScene.ts:124`), e.g. when a
  frozen background tab comes back.
- **Unreachable path:** `aiMove` calls `finishRound(0, null)` (a draw) when the computer has no legal
  column (`PlayScene.ts:216`), but a full board is already caught after every drop
  (`PlayScene.ts:240`).
- **Win reachability:** solo, never (`won_flag` stays false); online, whenever the player wins.
- **Ads:** no `ads` block in `games/connect-four/main.ts`, so no continue and no 2× reward.

## Progression and difficulty

- Within a run, every won round promotes the rival one step: on Normal a player reaches Legend after
  six wins; on Easy the ladder tops out after two.
- The rival's name, the streak and the HUD level (the rival step + 1) show in chips.
- Nothing carries over between runs besides the best score. The menu offers Easy / Normal.

## Scoring and records

- **Solo won round** (`finishRound`, `PlayScene.ts:251`–`253`): 100 × (rival step + 1, the level just
  beaten) + 10 × max(0, 22 − the player's moves this round) + 25 × the streak after this win.
- **Solo draw:** +25. **Solo loss:** nothing.
- **Online:** the score is set, not added: 100 + the move bonus for a win, 25 for a draw, 0 for a loss
  (`PlayScene.ts:286`–`290`).
- The run's total (solo) or the set value (online) goes to GHA_END; higher is better.

## Modes

- **Against the computer** (solo menu PLAY), Easy or Normal, as above.
- **Online, two players** (`"multiplayer": true`): one game per match; rematches through the core's
  result screen. There is no pause online; each move has a 30 s clock. A player who leaves, or whose
  game stops answering 10 s past the clock, hands the other a win.

## Content

One board; no handcrafted content. The AI is in `games/connect-four/ai.ts`.

## Session length

A round takes about 15–25 moves at 1–3 s each, so about a minute. Most players beat the first three
or four rivals and lose three rounds from Tough onwards, so a solo run lasts about 5–8 rounds (5–10
minutes). An online game takes 1–2 minutes.

## Presentation

Since 1.2.4 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/connect-four/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

2D, modern style, **adaptive** (`"orientation": "adaptive"`): landscape 1280×720 on desktops and
tablets, portrait 720×1280 on phones (`?orient=portrait|landscape` forces one). The layouts are in
`layout()` (`games/connect-four/board.ts:42`):
- **Portrait:** the HUD on top (score, level, lives; the rival and streak chips on the second row),
  the turn chip, the hovering chip, the board (96 px holes) and the legend card (your chip and name
  vs the rival's) under it.
- **Landscape:** the board (80 px holes) on the left; a side column on the right with the turn chip,
  the legend card (two rows) and the rival and streak chips (online: the opponent and the move clock).

The board's drawing lives in `board.ts` (`BoardView`, `Legend`), shared by the Play scene and the
menu's backdrop: a painted blue toy room with faint chip rows, a glow and a table top, the blue
frame with its holes cut out and a moulded lip round each, two feet, Kenney boardgame chips (the
red-white chip; the white chip tinted yellow for the second side).

**Menu** (`games/connect-four/theme.ts`, `menuTheme` in `main.ts`): Baloo 2; a yellow logo with a red
rim and a blue extrusion over a little board emblem (a red four on the diagonal, a yellow chip
dropping in); moulded plastic buttons (PLAY red, the rest blue, a yellow rim on hover and on the
chosen switch segment) standing on a darker lip; the switch in a slot of the blue frame; a blue rail
with holes round the screen with a red chip in each corner; the how-to on a navy card under a row of
holes with a few chips. Behind it, a live game (`menuDecor`): two computer rivals (depth 4, 18 %
loose moves) play on the real board in the Play scene's layout, opening mid-game (14 moves in),
pulsing the winning four and tumbling the chips off for a new game. The pause and result screens
wear the same theme.

Juice: bouncing chip drops, dust bursts, the winning line pulsing with bursts, shakes and flashes on
wins and losses, a big round banner, chips tumbling off the board between rounds. Sounds: Kenney
`sfx-casino` chip sounds and `oga/junkala-sfx` (menu move, blip, fanfare, negative, neutral, error).
No platform character.

## Open questions and issues

None found.
