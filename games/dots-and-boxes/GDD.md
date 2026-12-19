---
slug: dots-and-boxes
title: { en: Dots and Boxes, tr: Kutu Kapmaca }
engine: phaser
orientation: adaptive
structure: campaign
modes: [vs-ai, online-2p]
win: Solo, beating the last rival of the ladder (Master; Apprentice on Easy); online, taking more of the 25 boxes.
ends_when: Solo, the last rival beaten or the third lost round; online, the one round of 25 boxes ends, or the opponent leaves or times out.
won_flag: sometimes
levels: 5 AI rivals (3 on Easy); beating the last wins the run
session: 6–12 min solo (2 min a round, three lives); about 2 min online
score: Solo, 10 per box (+5 per earlier closing line in the turn) plus a win bonus per round; online, 10 per box.
issues: 0
---

# Dots and Boxes — game design document

## Pitch

The pencil-and-paper classic on a 6 × 6 grid of dots: join two dots per turn, close a box's fourth
side to claim it and move again, and outwit a ladder of computer rivals that learn the chain game.

## Goal

Solo: win as many rounds as possible against ever stronger rivals before losing three rounds, for a
high score. Online: take more of the 25 boxes than a friend.

## Core loop

1. Pick a free line (tap, or move the keyboard cursor).
2. If it closes a box, claim it and draw again; otherwise the turn passes.
3. Avoid drawing a box's third side; when only chains are left, sacrifice the shortest ones.
4. When all 25 boxes are taken the round is scored, the board clears and the next rival plays.

## Controls

- **Touch / mouse:** tap between two dots; the nearest free line within half a cell is drawn
  (`games/dots-and-boxes/PlayScene.ts:66-73`, `board.ts:160-175`). The mouse highlights it on hover.
  Touch screens show the hint under the score card (`PlayScene.ts:62`).
- **Keyboard:** arrows / WASD move a line cursor, X, Shift or Tab flips it between horizontal and
  vertical, Space, Enter or Z draws it (`PlayScene.ts:74-95`). Esc / P pause (solo only).
  Desktops show these keys as caps (`keyHelp`, `main.ts:65-70`): in the menu's HOW TO PLAY card,
  along the bottom of the pause screen, and once per browser at the first round's start
  (`showKeyHelp`, `PlayScene.ts:64`).
- **Gamepad:** house mapping (D-pad moves the cursor, A draws, B is X and flips).

## Rules and mechanics

- Board: 5 × 5 boxes, 6 × 6 dots, 60 lines (`games/dots-and-boxes/ai.ts:1-7`).
- Drawing a box's fourth side claims it (two at once if the line is shared) and gives another move
  (`PlayScene.ts:200-221`). The board is full when all 25 boxes are owned.
- Who starts: solo, the player starts odd rounds and the AI even rounds (`PlayScene.ts:145`); online,
  `net.myTurnFirst`.
- **AI rivals** (`ai.ts:98-112`), each a mix of: chance to take an available box (`take`), chance to
  play a safe line that gives no third side (`safe`), giving away as few boxes as possible (`minGive`),
  the double-dealing chain control (decline the last two boxes of a chain, `control`) and an exact
  search once few lines are left (`exact`):
  - Normal ladder: Rookie (take 0.6, safe 0.35), Easy (take 1, safe 0.8), Sly (always safe, minimises
    giveaways), Chainer (chain control, exact at ≤ 11 free lines), Master (exact at ≤ 16).
  - Easy ladder: Novice (0.45 / 0.25), Rookie (0.6 / 0.35), Apprentice (0.8 / 0.6).
- The AI waits 420–700 ms before a move, 260–420 ms for an extra move (`PlayScene.ts:166`).
- Lives: 3 in solo (`PlayScene.ts:38`); a lost round costs one.
- **Online move clock** (`TurnClock`, `src/core/turn-clock.ts`; set up at `PlayScene.ts:57`): each
  move has 30 s, shown on both screens as a bar and seconds in a chip (portrait: the second HUD row;
landscape: the side column under the opponent's name; it ticks
  in the last 5 s of the player's own move). It starts whenever a turn begins (`setTurn`,
  `PlayScene.ts:158`, `:164`), so a completed box gives the mover a fresh 30 s for the extra line; it
  holds while a line is drawn (`draw`, `PlayScene.ts:205`) and once the board is full
  (`finishRound`, `PlayScene.ts:246`). When it runs out on the mover's own screen, their game draws a
  random free line and sends it like any move (`autoLine`, `PlayScene.ts:180`). The waiting screen
  lets the clock run on; 10 s after it ran out with no move (the other game is not running, e.g. a
  frozen background tab) the waiting player wins (see How a round ends).

## How a round ends

- **Solo, win:** `games/dots-and-boxes/PlayScene.ts:273` — beating the last rival of the ladder
  (Master, or Apprentice on Easy) scores the round and calls `endGame({ win: true, title:
  t('champion'), delay: 2000 })`: **CHAMPION! / ŞAMPİYON!**. Any earlier won round raises the rival
  and play goes on.
- **Solo, loss:** `games/dots-and-boxes/PlayScene.ts:279` — `endGame({ delay: 2000 })` when lives reach
  0 after a lost round. No `win`, default title **GAME OVER / OYUN BİTTİ**. The in-game banner after
  every round shows YOU WIN! / YOU LOSE (`PlayScene.ts:253-259`).
- **Online:** `PlayScene.ts:264` — `endGame({ win, title, delay: 2000 })` after the single round:
  `win: true` with **YOU WIN! / KAZANDIN!** when the player has more boxes, otherwise **YOU LOSE /
  KAYBETTİN**. The online result screen offers a rematch.
- **No draws:** the board has 25 boxes (`ai.ts:5`), an odd number, so one side always has more and a
  round never ends level; the game has no draw banner or draw result.
- **Online, opponent leaves:** core `src/core/ArcadeScene.ts:95` — `endGame({ win: true, title: 'Your
  opponent left' })`.
- **Online, opponent timed out:** no move comes `PEER_GRACE` (10 s) after the opponent's 30 s move
  clock ran out: the waiting screen's `TurnClock` calls the core's `claimTimeout()`
  (`src/core/ArcadeScene.ts:221`), which sends `__timeout` and ends with `win: true` and "Opponent
  timed out" / "Rakibin süresi doldu". The other game ends its round with `win: false` and "Your time
  ran out" / "Süren doldu" when the message reaches it (`src/core/ArcadeScene.ts:124`), e.g. when a
  frozen background tab comes back.
- **Other:** pause menu RETRY / MENU in solo (no result screen).
- **Ads:** no `ads` option in `games/dots-and-boxes/main.ts`, so no continue or double.

The won flag is set by the solo champion ending and by an online win.

## Progression and difficulty

Each won round moves to the next rival (`PlayScene.ts:276`); beating Master (or Apprentice on Easy)
wins the run. Losses do not lower the rival. The menu's Easy / Normal switch
(`difficulty: true`, `main.ts:12`) picks the ladder; Easy runs are practice (no best, off the board).

## Scoring and records

- Solo, per box claimed by the player: `10 + 5 × (closing lines earlier in the same turn)`
  (`PlayScene.ts:232`), so a chain scores 10, 15, 20 ...
- Solo, per won round: `100 × rival level (1–5) + 10 × box margin + 25 × win streak`
  (`PlayScene.ts:269`). The streak resets on a lost round; drawn rounds cannot happen (25 boxes).
- Online: score = 10 × the player's boxes (`PlayScene.ts:263`).
- The run total is the GHA_END score and the best. Higher is better.

## Modes

- **Vs AI:** the ladder above, three lives.
- **Online 2 players** (game.json `multiplayer: true`): one round of 25 boxes through an ayvago.com
  room; moves are sent as `ln` messages with a move number so chains arrive in order
  (`PlayScene.ts:97-103,115-124`). No pause online; each move has a 30 s clock. A player who leaves,
  or whose game stops answering 10 s past the clock, hands the other the win.

## Content

One 5 × 5 board; 5 normal + 3 easy AI rivals defined in `games/dots-and-boxes/ai.ts`.

## Session length

A round has 60 lines, about 30 of them the player's at 2–4 s each plus the AI's short delays, so
1.5–2.5 min. A typical solo run beats Rookie and Easy, then loses three times around Sly or Chainer:
about 6–12 minutes. Online is one round.

## Presentation

2D, modern style, **adaptive** (game.json, since 1.2.0): portrait 720 × 1280 on phones with the
board under the HUD and the score card under the board; landscape 1280 × 720 on desktops and
tablets with the board on the left and a side column (turn chip, score card, rival and streak chips,
the touch hint or the first-time keys) on the right (`layout()`, `games/dots-and-boxes/board.ts`).
The board's drawing (`BoardView`, `ScorePanel` in `board.ts`) is shared by the Play scene and the
menu.

Neon look: cyan for the player (a ring mark), pink for the rival (a cross), glowing dots (Kenney
puzzle particle) on a dark glass board with a cyan rim over a navy room dotted like graph paper (one
canvas texture per orientation, `backdrop()` in `board.ts`), line draw tweens, box pops with rising
pitch along a chain, shake on long chains, flash and bursts at the round's end. Sounds from
`oga/junkala-sfx`. No platform character.

**Menu** (`games/dots-and-boxes/theme.ts`, `main.ts`): a menu theme in Righteous (OFL) — the logo
in cyan-white neon with a pink rim over a little board emblem (a cyan ring box, a pink cross box, a
line half drawn), glossy neon buttons (PLAY pink, the others indigo with a cyan rim), a sunk dotted
groove for the Easy / Normal switch, a row of dots and dashed line slots round the screen with a
claimed box in each corner, and the how-to on a dark glass card (the key caps on desktops, the text
on touch screens). Behind it a real game plays itself: two AI rivals (Chainer and Sly) draw on the
real board in the Play scene's layout, the score card counting, opening mid-game and restarting when
the board is full (`menuDecor`). The pause and result screens wear the same theme.

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/dots-and-boxes/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
