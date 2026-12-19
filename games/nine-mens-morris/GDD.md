---
slug: nine-mens-morris
title: { en: Nine Men's Morris, tr: Dokuz Taş }
engine: phaser
orientation: adaptive
structure: match
modes: [vs-ai, online-2p]
win: Solo has none (a ladder of games until three are lost); online, leave the rival with two stones or no move.
ends_when: Solo, the third lost game; online, one game ends in a win, a loss, a 50-ply draw, the opponent leaving or timing out.
won_flag: sometimes
levels: 6 AI rivals on Normal (Rookie to Grandmaster), 3 on Easy
session: 10–30 min solo (2–4 min per game, a run of 5–10 games); 3–5 min online
score: Solo, 10 × rival level per capture, 100 × level + 15 per stone left + 25 × streak per win, 30 per draw.
issues: 0
---

# Nine Men's Morris — game design document

## Pitch

The classic mill game (dokuz taş): place nine stones each, slide them along the lines, fly when
down to three, and close mills to take the rival's stones. Solo it is a ladder of six ever stronger
computer rivals; online it is one game against a friend.

## Goal

Solo: win as many games as possible, climbing the rival ladder, before losing three. Online: win the
game. Many rounds: a higher best score.

## Core loop

1. Place a stone (first phase) or move one along a line (second phase), or fly (three stones left).
2. Close a mill (three in a row) and take a rival stone.
3. The rival answers; repeat until one side is down to two stones or cannot move.
4. Solo: next game against the next rival, colours swapped.

## Controls

- **Touch / mouse:** tap a point to place; tap your stone, then the target; after a mill, tap the
  rival stone to take. The mouse cursor follows the pointer (`BoardView.pointAt`, `board.ts`).
- **Keyboard:** arrows / WASD move between points, Space / Enter / Z act, X drops the selection
  (`PlayScene.ts:113`). Esc / P pause (solo only). The keys are listed in `keyHelp` (`main.ts`):
  key caps in the menu's HOW TO PLAY card on desktops, in the pause strip, and once along the foot
  of the first round (`showKeyHelp`, `PlayScene.ts:93`). Touch screens show a one-line touch hint
  instead.
- A prompt always says the next step ("Place a stone on an empty point" ...): under the board in
  portrait, between the two hands in the side column in landscape.

## Rules and mechanics

All rules are in `rules.ts`:

- 24 points, 16 mills (`MILLS`, `rules.ts:17`), 9 stones each (`STONES`).
- **Placing:** while a player has stones in hand they place on any empty point.
- **Moving:** once both hands are empty, a stone slides to an adjacent empty point.
- **Flying:** a player with no stones in hand and exactly 3 on the board may move any stone to any
  empty point (`flying`, `rules.ts:70`); "TIME TO FLY!" pops up.
- **Mill:** closing a mill removes one rival stone; stones in a mill are protected unless all rival
  stones are in mills (`removable`, `rules.ts:64`). A move that closes two mills still takes one.
- **End of a game** (`result`, `rules.ts:140`, checked for the side to move): fewer than 3 stones
  (hand + board) loses; no legal move in the moving phase loses; 50 plies in the moving phase with no
  capture is a draw (`DRAW_PLIES`). A hint "No capture soon means a draw" appears 10 plies before.
- **Colours:** the light stones move first. Solo: the player is light in odd games and dark in even
  ones (`PlayScene.ts:175`). Online: the room's starter is light.
- **AI** (`choose`, `rules.ts:195`): iterative-deepening negamax with alpha-beta, captures searched
  first, a time budget per level, run in a Web Worker (`ai-worker.ts`, `ai-client.ts`) with a
  main-thread fallback. Evaluation: material (120 per stone), mills and open two-in-a-rows, mobility.
  A "thinking" pause of 350–550 ms.

| Level | Name | Depth | Time | Noise (chance of a random top-4 move) |
|---|---|---|---|---|
| 1 | Rookie | 1 | 80 ms | 35% |
| 2 | Apprentice | 2 | 150 ms | 12% |
| 3 | Adept | 3 | 250 ms | 4% |
| 4 | Tough | 4 | 400 ms | 0 |
| 5 | Expert | 5 | 600 ms | 0 |
| 6 | Grandmaster | 7 | 700 ms | 0 |

Easy (`EASY_LEVELS`, `rules.ts:186`): three levels, depth 1 / 1 / 2 with 65% / 50% / 35% noise,
shown with the first three names.

## How a round ends

- **Solo, the third lost game:** `games/nine-mens-morris/PlayScene.ts:449`,
  `endGame({ delay: 2400 })`, no `win`, no title: the core's "GAME OVER" / "OYUN BİTTİ". Each lost
  game costs one of 3 lives (`PlayScene.ts:441`); a won game raises the rival one level (capped at
  the last); a draw costs nothing. Solo has no win state: the ladder caps at Grandmaster and games go
  on until the lives are gone.
- **Online, one game:** `games/nine-mens-morris/PlayScene.ts:430`,
  `endGame({ win, title: draw ? 'DRAW' : win ? 'YOU WIN!' : 'YOU LOSE', draw, delay: 2400 })`.
  `win: true` for the winner.
- **Online, the opponent leaves:** the core ends with `win: true` and "Your opponent left"
  (`src/core/ArcadeScene.ts:95`).
- **Online, the opponent times out:** no move comes `PEER_GRACE` (10 s) after the opponent's 30 s move
  clock ran out: the waiting screen calls the core's `claimTimeout()` (`PlayScene.ts:482`; core
  `src/core/ArcadeScene.ts:221`), which sends `__timeout` and ends with `win: true` and "Opponent
  timed out" / "Rakibin süresi doldu". The other game ends its round with `win: false` and "Your time
  ran out" / "Süren doldu" when the message reaches it (`src/core/ArcadeScene.ts:124`), e.g. when a
  frozen background tab comes back.
- **Other:** quitting from the pause menu (solo).
- **Ads:** no `ads` entry in `main.ts`; no continue and no doubled reward.

## Progression and difficulty

Solo, within a run: every win promotes the rival (Rookie → Grandmaster on Normal, three steps on
Easy), and the streak bonus grows; losses take lives. The menu's Easy / Normal toggle
(`difficulty: true`) picks the ladder; Easy runs are practice and not ranked. Nothing is saved
between runs except the best.

## Scoring and records

Solo (`PlayScene.ts:384`, `:436`): each capture `10 × level`; a won game `100 × level + 15 × own
stones left + 25 × streak`; a draw 30 (level = 1 for Rookie ... 6 for Grandmaster). Online the score
is set at the end: a win `100 + 10 × captures + 15 × stones left`, a draw 25, a loss 0. Higher is
better.

## Modes

- **Against the computer:** the ladder above, 3 lives.
- **Online, 2 players** (`"multiplayer": true`): one game; moves are sent as `{ f, t, x, n }`
  (from, to, captured point, move number) and checked against the rules on arrival.
- **Online move clock** (`MOVE_TIME`, `PlayScene.ts:11`; `updateMoveClock`, `PlayScene.ts:476`): each
  move has 30 s, shown on both screens as a bar and seconds in a chip (portrait: the second HUD row; landscape: the side column) (it ticks
  in the last 5 s of the player's own move). When it runs out on the mover's own screen, their game
  plays a random legal move for them and sends it like any move (`PlayScene.ts:506`); if a stone was
  already placed for a mill, it only picks a random rival stone to take. A player who stops moving
  cannot stall the game. The waiting screen lets the clock run on; 10 s after it ran out with no move
  (the other game is not running, e.g. a frozen background tab) the waiting player wins.

## Content

One board; no levels beyond the six AI settings.

## Session length

A game is 18 placements plus 10–40 moving plies; at 3–5 s per player move and under a second per AI
move that is 2–4 minutes. A Normal run usually wins 3–5 games before losing three: 15–30 minutes.

## Presentation

2D, modern style, adaptive (`"orientation": "adaptive"`): landscape 1280×720 on desktops and
tablets, portrait 720×1280 on phones (`?orient=portrait|landscape` forces one). The board's drawing
lives in `board.ts` (`BoardView`, `layout()`), shared by the Play scene and the menu's backdrop:

- **The room:** a walnut table with long grain under a warm lamp, the oak board on it (grain, bevel,
  a carved frame line, the inlaid lines and the 24 points) and two sunk trays for the stones in
  hand, painted once per orientation on a canvas (`room`, `board.ts`). Ivory and ebony stones are
  canvas-painted (`paintStone`).
- **Portrait:** HUD (score, level, lives; the rival and streak chips on the second row), the turn
  chip, the rival's name chip and hand, the board, the player's name chip and hand, the prompt and
  the touch hint.
- **Landscape:** the board on the left; a side column with the turn chip, the rival's name chip and
  tray, the prompt, the player's name chip and tray, the rival and streak chips, and the key caps
  (desktop, first round) or the touch hint at its foot. Banners show in the column.
- **Juice:** a turn chip with the stone's icon, mill glow and burst, capture shake, tumbling stones
  for the loser, banners per game. Kenney `sfx-casino` chip sounds and `oga/junkala-sfx`. No
  platform character.

**Menu** (`theme.ts`, `MORRIS_THEME`): Cinzel's carved capitals in ivory and brass over an emblem of
the oak board with a gold-lit mill of ivory stones; oiled cherry (PLAY) and walnut tiles with an
inlaid ivory line and brass pins; the switch in a sunk walnut groove; the how-to on a walnut panel
framed by the board's outer square and its eight points; an inlaid line with brass points round
the screen and a corner of the three squares in each corner. The pause and result screens wear the
same panel, buttons and frame. Behind the menu (`menuDecor`, `main.ts`) two AI rivals (depth 2,
30% noise) play a real game on the real board in the Play scene's layout, opening 13–16 plies in
and starting over when a game ends, under the theme's vignette (depth -100).

Since 1.2.2 the game opens with its own boot intro (`intro.ts`): the oak board on the walnut table under the tavern lamp, mid-game; an ivory stone lifts and slides along the inlaid line to close a mill on the top row, the mill flares gold, and a brass ring picks an ebony stone, which rises off the board in a puff of gold dust before the themed logo lands.

## Open questions and issues

None found.
