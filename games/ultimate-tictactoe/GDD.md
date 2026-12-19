---
slug: ultimate-tictactoe
title: { en: Ultimate Tic-Tac-Toe, tr: Süper XOX }
engine: phaser
orientation: adaptive
structure: endless
modes: [vs-ai, online-2p]
win: Solo has none (rounds repeat until 3 lives are lost); online, three small boards in a line.
ends_when: Solo, the third lost round; online, one round (win, loss or draw), the opponent leaving or timing out.
won_flag: sometimes
levels: endless (rival ladder of 6 levels, 3 on Easy)
session: 6–15 min solo (a round is 40–60 moves, 1.5–3 min; three lost rounds end it); 2–4 min online
score: Solo, 100 x level + 5 per move under 40 + 25 x streak per round won, 10 x level per small board, 30 per draw; online, 100 + move bonus for a win, 25 for a draw.
issues: 0
---

# Ultimate Tic-Tac-Toe — game design document

## Pitch

Nine tic-tac-toe boards inside a big one: the square you take decides which small board your opponent
must play next. Win three small boards in a line to take the round, against a computer rival that
gets stronger with every win, or a friend online.

## Goal

Solo: win as many rounds as possible against a climbing rival (Rookie to Grandmaster) before losing
three rounds. Online: win the single round. Over many rounds: a higher best score.

## Core loop

1. Find the glowing board you are sent to (or PLAY ANYWHERE).
2. Place your mark; its position sends the opponent to the matching board.
3. Three in a row wins a small board; three small boards in a line win the round.
4. Solo: next round with sides swapped and, after a win, a stronger rival.

## Controls

- **Touch / mouse:** tap an empty square on a glowing board; with a mouse, hovering shows a ghost
  mark (`PlayScene.ts:78-88`, `:137-145`).
- **Keyboard:** arrows or WASD move the cursor, Space, Enter or Z play (`PlayScene.ts:89-95`).
  Esc or P pauses (solo).
- **Gamepad:** the house mapping (d-pad moves, A plays).
- Touch screens show a hint line under the legend ("Tap a square on a glowing board").
- **Key help (desktop):** `keyHelp` in `games/ultimate-tictactoe/main.ts:95` lists the keys as key
  caps in the menu's HOW TO PLAY card and the pause strip; `showKeyHelp` shows them once along the
  bottom of the first round (`PlayScene.ts:76`; landscape: under the side column).

## Rules and mechanics

- **Board** (`board.ts:41`, `layout()`): a 3x3 grid of small boards with 3x3 cells each (portrait:
  222 px small boards with 74 px cells; landscape: 186 px boards with 62 px cells).
- **Sending rule** (`rules.ts:74`): after a move in cell c, the next player must play in small board
  c; if that board is closed (won or full), they may play in any open board.
- **Small boards:** three in a row claims the board; a full board without a line is closed for
  nobody and can block big lines.
- **Round result** (`rules.ts:61-72`): three claimed boards in a line win; when every board is closed
  with no line the round is a draw.
- **Sides (solo):** odd rounds you are X and move first, even rounds O and the rival opens
  (`PlayScene.ts:184`). Online, the round's starter is X.
- **Online move clock** (`TurnClock`, `src/core/turn-clock.ts`; set up at `PlayScene.ts:69`): each
  move has 30 s, shown on both screens as a bar and seconds in a chip on the second HUD row (landscape: under
  the rival in the side column; it ticks
  in the last 5 s of the player's own move). It starts when a turn begins (`setTurn`,
  `PlayScene.ts:211`, `:217`), holds while a mark is placed and a small board closes (`place`,
  `PlayScene.ts:305`) and hides once the round is decided, where the round banner takes its row
  (`finish`, `PlayScene.ts:339`). When it runs out on the mover's own screen, their game marks a
  random legal cell (inside the board they were sent to, or any open board when sent to a closed
  one) and sends it like any move (`autoMove`, `PlayScene.ts:254`). The waiting screen lets the
  clock run on; 10 s after it ran out with no move (the other game is not running, e.g. a frozen
  background tab) the waiting player wins (see How a round ends).
- **Rival AI** (`rules.ts:99-113`, `PlayScene.ts:273-300`, `:393-404`): Monte Carlo tree search run
  in a Web Worker (`ai-worker.ts`, `ai-client.ts`, the Nine Men's Morris client) for the level's whole
  budget, off the frame, so every level really searches its time. It first takes any move that wins
  the round outright (`tactical`), then the search's best move, and with a level's "slip" chance
  plays a random legal move instead. Levels (search ms / slip): Rookie 60 / 30%, Apprentice 160 / 12%,
  Adept 350 / 4%, Tough 650 / 0, Expert 1000 / 0, Grandmaster 1500 / 0. Easy uses its own ladder:
  25 / 50%, 40 / 40%, 80 / 30%. The AI always waits at least 450 ms (`AI_MIN_MS`). Fallback when a
  worker cannot load or answer (within the budget + 2 s): the old main-thread search in 12 ms slices
  per frame, stopped at 950 ms of wall time (`AI_WALL_MS`), which cuts Expert and Grandmaster short.
- **Lives (solo):** 3; a lost round costs one, a draw costs nothing. A win raises the rival one level
  (capped at the top of the ladder) and the streak by one; a loss resets the streak.

## How a round ends

- **Solo loss (the only solo end):** losing the third round calls `endGame({ delay: 2200 })` at
  `PlayScene.ts:381` without `win`; the result screen shows the default GAME OVER. Won and drawn
  rounds do not end the session.
- **Online win / loss / draw:** every online round ends the match after one round with
  `endGame({ win, title, draw, delay: 2200 })` at `PlayScene.ts:362`: `win: true` and YOU WIN! when
  your line completes, YOU LOSE for the opponent's, DRAW when every board closes without a line.
  The host can then call a rematch.
- **Online, opponent leaves:** the core ends the match as a win titled "Your opponent left"
  (`src/core/ArcadeScene.ts:95`).
- **Online, opponent timed out:** no move comes `PEER_GRACE` (10 s) after the opponent's 30 s move
  clock ran out: the waiting screen's `TurnClock` calls the core's `claimTimeout()`
  (`src/core/ArcadeScene.ts:221`), which sends `__timeout` and ends with `win: true` and "Opponent
  timed out" / "Rakibin süresi doldu". The other game ends its round with `win: false` and "Your time
  ran out" / "Süren doldu" when the message reaches it (`src/core/ArcadeScene.ts:124`), e.g. when a
  frozen background tab comes back.
- **Other:** quitting from the pause menu (solo).

Solo has no win state: it is endless and always ends in a loss (`win: false`), so `won_flag` is only
true for online wins. No rewarded ads: the definition (`main.ts:8`) has no `ads`.

## Progression and difficulty

Within a solo session the rival climbs one level per round you win, from Rookie (level 1) to
Grandmaster (level 6), and stays there; losses do not lower it. The menu offers Easy and Normal
(`difficulty: true`, `main.ts:12`); Easy uses a 3-level ladder of weak, careless rivals and is not
ranked. Nothing carries over between sessions except the best score.

## Scoring and records

Solo (`PlayScene.ts:329`, `:366`, `:377`):

- Each small board you claim: 10 x rival level.
- Each round you win: 100 x rival level + 5 x max(0, 40 − your moves) + 25 x streak.
- Each drawn round: 30.

The session total (higher is better) is reported in GHA_END and kept as the best. Online the score is
set to 100 + 5 per move under 40 for a win, 25 for a draw, 0 for a loss (`PlayScene.ts:356-359`);
online results stay off the leaderboards.

## Modes

- **Solo vs the rival:** Easy or Normal, endless rounds, 3 lives.
- **Online 2 players:** one round per match; moves are sent as messages (`PlayScene.ts:98`,
  `:249`); each move has a 30 s clock; the HUD shows the opponent's name; the host offers a rematch.
  A player who leaves, or whose game stops answering 10 s past the clock, hands the other a win.

## Content

One board, generated play; rules and the AI in `rules.ts`, the board's drawing in `board.ts`, the
menu theme in `theme.ts`. Marks drawn in code.

## Session length

A round is about 40–60 moves, 1.5–3 minutes including the rival's thinking (up to about 1 s a move).
A solo session lasts until three rounds are lost, typically 4–7 rounds, so about 6–15 minutes.
An online match is one round, 2–4 minutes.

## Presentation

2D, modern style (strategy / puzzle genres), **adaptive** (`"orientation": "adaptive"`): landscape
1280×720 on desktops and tablets, portrait 720×1280 on phones (`?orient=portrait|landscape` forces
one). The layouts are in `layout()` (`games/ultimate-tictactoe/board.ts:41`):
- **Portrait:** the HUD on top (score, level, lives; the rival and streak chips on the second row),
  the turn chip, the big board across the width and the legend card (who plays X and O, boards won)
  under it.
- **Landscape:** the big board on the left; a side column on the right with the turn chip (the round
  banner shows there too), the legend card (two rows) and the rival and streak chips (online: the
  opponent and the move clock).

The board's drawing lives in `board.ts` (`BoardView`, `Legend`), shared by the Play scene and the
menu's backdrop: a violet room with faint X marks, the big board with gold lines between nine small
boards, pink X and cyan O marks drawn in code that pop in, glowing frames round the boards that may
be played (in the mover's colour), a white frame on the last move, big marks stamped on claimed
boards with bursts and shake, a line across the big grid for the round win, green or red flashes.
Status, rival and streak in HUD chips; "AI THINKING" with animated dots.

**Menu** (`games/ultimate-tictactoe/theme.ts`, `menuTheme` in `main.ts:93`): Bungee; a white-violet
logo with a gold rim over a tiny ultimate board (the centre board glowing gold, a won X and a won O);
chunky bevelled tiles with a 3x3 grid etched faintly into their face (PLAY gold, the rest the board's
violet), a gold rim and glow on hover and on the chosen switch segment; the switch in a sunk violet
tray; a row of pink X and cyan O marks round the screen with a little won board in each corner; the
how-to on the big board's violet panel. Behind it, a live game (`menuDecor`, `main.ts:35`): two
computer rivals (a winning move first, else about 12 ms of the game's own tree search, now and then
a careless move) play on the real board in the Play scene's layout, opening mid-game (22 marks in),
the allowed boards glowing and the boards-won counts in the legend; a won game draws its line before
the marks spin away for a new game. The pause and result screens wear the same theme.

Sounds: `oga/junkala-sfx` blips, power-ups, coins, fanfare and negative sounds, and a Kenney
`sfx-casino` chip clatter when the board clears. Does not use the platform character.

Since 1.2.2 the game opens with its own boot intro (`intro.ts`): the board of boards in its violet night room, mid-match; pink X completes a diagonal on the glowing centre board, a big X stamps over it with a burst, and a gold spark carries play to the board that move sends the rival to, where cyan O answers and sends play on again before the themed logo lands.

## Open questions and issues

None found.
