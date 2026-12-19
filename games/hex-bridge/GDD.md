---
slug: hex-bridge
title: { en: Hex, tr: Hex Köprüsü }
engine: phaser
orientation: adaptive
structure: match
modes: [vs-ai, online-2p]
win: Online only, link your two edges first; solo runs have no win.
ends_when: Solo, the player loses a third round to the computer; online, one side links its edges or the opponent leaves or times out.
won_flag: sometimes
levels: 6 computer rivals (Rookie to Grandmaster; 3 on Easy), then endless rounds at the top level
session: 1.5–3 min per game; a solo run of 4–8 games is 8–20 min
score: Solo, per won round 100 × rival level + 4 per stone under 60 + 25 × streak (+25 after a swap as blue); online, the same base on a win.
issues: 0
---

# Hex — game design document

## Pitch

The classic connection game on an 11 × 11 rhombus of hexagons: red joins top to bottom, blue
joins left to right, and the first unbroken chain wins. There are no draws, and the swap rule
keeps the first move fair.

## Goal

Solo: beat a ladder of computer rivals that look deeper after every win, as many rounds in a row as
possible before three losses, for a high score. Online: connect your edges before your friend does.

## Core loop

1. Check your colour and goal in the legend (under the board in portrait, beside it in landscape) (red: top to bottom, blue: left to right).
2. Aim at an empty hexagon and place a stone; stones never move.
3. The rival answers after a 0.35–0.55 s "thinking" pause (the search runs in a Web Worker).
4. When a chain links two edges, its path lights up with chimes, the banner shows the result, and
   solo play clears the board for the next round.

## Controls

- **Touch:** the first tap aims (cursor and a ghost stone), a second tap on the same cell places it
  (`PlayScene.ts:85-104`). The swap button (the house SWAP icon on a round face, `TouchFace`)
  appears when the swap is offered.
- **Mouse:** hover aims, one click places; click the swap button to swap.
- **Keyboard:** arrows or WASD move the cursor (clamped at the edges; left/right along r, up/down
  along c in both layouts), Space, Enter or Z places, X swaps (`PlayScene.ts:106-114`). Esc or P
  pauses a solo game; online games have no pause. The keys are listed in `keyHelp` (`main.ts`): key
  caps in the menu's HOW TO PLAY card on desktops, in the pause strip, and once under the board in
  the first round (`showKeyHelp`, `PlayScene.ts:78`). Touch screens show a one-line hint instead.

## Rules and mechanics

- **Board:** 121 cells, flat-top hexes drawn as an upright rhombus in portrait, pointy-top hexes as a
  lying rhombus in landscape (the same board turned 30°; red still joins top and bottom). Red moves first.
- **Win test:** after every stone, `winPath()` (`hex.ts`) looks for a chain of the mover's colour
  between its two edges; the found path is drawn and celebrated.
- **Swap rule:** after red's first stone, blue may SWAP instead of playing: the stone is mirrored across
  the long diagonal, (r, c) → (c, r), and becomes blue; red moves again (`PlayScene.ts:259-276`).
- **Solo colours:** the player is red and opens in odd rounds, blue in even rounds (`PlayScene.ts:158`).
- **Computer rivals** (`hex.ts:160-172`): Normal ladder of six as depth / candidate width / chance of
  a weaker move: Rookie 1/8/45 %, Apprentice 1/12/15 %, Adept 2/10-8/5 %, Tough 2/16-12, Expert
  3/16-12-9, Grandmaster 4/18-12-9-7. Easy ladder of three, all depth 1 with 70 %, 55 % and 45 % weaker
  moves from a wider pool. Search budget 600 ms per move, with a main-thread fallback if the worker fails.
  As red, levels 1–2 open in the centre area and higher levels near their own edge; as blue, the AI
  swaps central openings (always from level 3, half the time below).
- **Ladder:** each won round moves the rival up a level (capped); a lost round costs one of 3 lives and
  resets the streak.
- **Online:** one game; the round's starter is red (`net.myTurnFirst`); moves and the swap are sent with
  a move number so stale messages are dropped.
- **Online move clock** (`TurnClock`, `src/core/turn-clock.ts`; set up at `PlayScene.ts:68`): each
  move has 30 s, shown on both screens as a bar and seconds in a chip (portrait: the second HUD row; landscape: the side column) (it ticks
  in the last 5 s of the player's own move). It restarts at every turn (`setTurn`, `PlayScene.ts:172`),
  blue's swap turn included, and after a swap red, who moves again, gets a fresh 30 s; it holds while
  a stone drops (`place`, `PlayScene.ts:281`), while the swapped stone moves (`doSwap`,
  `PlayScene.ts:263`) and once the game is decided (`finish`, `PlayScene.ts:304`). When it runs out on
  the mover's own screen, their game places a stone on a random empty cell for them (never the swap)
  and sends it like any move (`autoMove`, `PlayScene.ts:214`). The waiting screen lets the clock run
  on; 10 s after it ran out with no move (the other game is not running, e.g. a frozen background tab)
  the waiting player wins (see How a round ends).

## How a round ends

- **Solo loss (run over):** the third lost round: `endGame({ delay: 2400 })` at
  `games/hex-bridge/PlayScene.ts:336`. No `win`, no title: "GAME OVER". Won rounds never end the run,
  so a solo run always ends in a loss.
- **Online:** the first chain ends the game: `endGame({ win, title, delay: 2400 })` at
  `games/hex-bridge/PlayScene.ts:320`, `win: true` with YOU WIN! for the player whose chain it is,
  otherwise YOU LOSE. Hex has no draw.
- **Online, opponent leaves:** the core ends the game with `win: true` and the "opponent left" title
  (`src/core/ArcadeScene.ts:95`).
- **Online, opponent timed out:** no move comes `PEER_GRACE` (10 s) after the opponent's 30 s move
  clock ran out: the waiting screen's `TurnClock` calls the core's `claimTimeout()`
  (`src/core/ArcadeScene.ts:221`), which sends `__timeout` and ends with `win: true` and "Opponent
  timed out" / "Rakibin süresi doldu". The other game ends its round with `win: false` and "Your time
  ran out" / "Süren doldu" when the message reaches it (`src/core/ArcadeScene.ts:124`), e.g. when a
  frozen background tab comes back.
- **Other:** quitting from the solo pause menu.
- Reachability: an online win needs only to out-connect a friend; solo has no win at all.
- Rewarded ads: no `ads` block in `main.ts`, so no continue and no double-score offer.

## Progression and difficulty

Within a solo run the rival climbs one level per won round (six on Normal, three on Easy); the HUD
shows the level, the rival's name and the streak, and the board alternates the player's colour.
Easy/Normal switch (`difficulty: true`); Easy runs are practice and stay off the best and the
leaderboard. Nothing is saved between runs.

## Scoring and records

- Solo, won round: `100 × (level + 1) + 4 × max(0, 60 − own stones) + 25 × streak`, plus 25 if the
  player swapped as blue (`PlayScene.ts:325`). Lost rounds score nothing; no points per move.
- Online: a win sets the score to `100 + 4 × max(0, 60 − own stones)` (`PlayScene.ts:317`); a loss
  scores 0.
- The total goes to GHA_END and the best (Normal solo runs only for the best); higher is better.

## Modes

- **Solo against the computer**, Easy or Normal, with the ladder above.
- **Online, two players** (`"multiplayer": true`): one game, no pause, no lives HUD, the opponent's
  name in a chip. Each move has a 30 s clock; a player who leaves, or whose game stops answering 10 s
  past the clock, hands the other a win. Rematch starters follow the core rule: the previous winner starts.

## Content

One 11 × 11 board; no handcrafted content. Stones are canvas-drawn gradients.

## Session length

A game ends after roughly 20–35 stones per side; the player spends 2–5 s per stone and the AI under a
second: 1.5–3 minutes. An average solo player wins 1–5 rounds before the third loss: 8–20 minutes.

## Presentation

2D, modern style, adaptive (`"orientation": "adaptive"`): landscape 1280×720 on desktops and
tablets, portrait 720×1280 on phones (`?orient=portrait|landscape` forces one). The board's drawing
lives in `board.ts` (`BoardView`, `Legend`, `layout()`), shared by the Play scene and the menu's
backdrop:

- **The room:** a navy night with a faint honeycomb, red and blue light from the board's edges, the
  board of glass cells with glowing red and blue edges and the legend's card, painted once per
  orientation on a canvas (`room`, `board.ts`). Stones are canvas-painted glass gems.
- **Portrait:** HUD (score, level, lives; the rival and streak chips on the second row), the turn
  chip, the upright board (the swap button in its empty top-right corner), the legend card and the
  touch hint.
- **Landscape:** the lying board on the left (the key caps under it on desktop's first round); a
  side column with the turn chip, the swap button, the legend card (two rows) and the rival and
  streak chips. Banners show in the column.
- **Juice:** stones that drop in, a last-move dot, the swap's flight and burst, the winning path lit
  with rising chimes, banners, flashes and shake. Kenney casino chip sounds, Junkala blips, coins
  and fanfares. No platform character.

**Menu** (`theme.ts`, `HEX_THEME`): Russo One in white and ice blue with a red rim over an emblem of
a little 5 × 5 board with a red chain bridging it; buttons cut like long hexagons (hex plates) of
coloured glass, PLAY red, the rest steel blue; the switch in a sunk honeycomb groove; the how-to on
a dark glass card whose top and bottom edges are red and sides blue, like the board; a row of small
glass hexes round the screen with a red and a blue gem in each corner. The pause and result screens
wear the same card, buttons and frame. Behind the menu (`menuDecor`, `main.ts`) two AI rivals
(depth 1, 35% noise) play a real game on the real board in the Play scene's layout, opening 20–27
stones in and starting over after a chain wins, under the theme's vignette (depth -100).

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/hex-bridge/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
