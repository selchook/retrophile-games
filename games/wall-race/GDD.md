---
slug: wall-race
title: { en: Wall Race, tr: Duvar Yarışı }
engine: phaser-3d
orientation: adaptive
structure: match
modes: [vs-ai, online-2p]
win: Your pawn reaches any square of the far edge before every other pawn reaches its own.
ends_when: A pawn reaches its goal edge (yours a win, anyone else's a loss), the 400-move limit (a draw), or online the opponent leaving or timing out.
won_flag: sometimes
levels: one 9×9 board; 2 players (10 walls each) or 4 players (5 walls each)
session: 3–6 min solo against the computer (2 players: 25–45 turns of 3–6 s), 6–10 min with 4 players
score: 20 per new row advanced, 15 per step a wall adds to rivals' shortest paths (max 60 a wall); a win adds 500 / 800, 40 / 60 per wall left and 10 per move under 30, less 50 per undo.
issues: 2
---

# Wall Race — game design document

## Pitch

A calm race across a 9×9 garden board: walk your pawn to the far edge, or plant two-square hedges in
the grooves to send the others the long way round. A hedge may never cut anyone off completely, so
every wall is a trade between running and building.

## Goal

One round: be the first pawn on the opposite edge. Over many rounds: a higher best score on the
2-player board (`duel`) and the 4-player board (`four`), kept apart because the scores do not compare
(`game.json` `platform.boards`).

## Core loop

Look at both paths → walk one square (or jump) **or** plant a hedge → the computer answers → repeat
until a pawn reaches its edge.

## Controls

- **Keyboard:** arrows / WASD move the cursor between the legal squares (pawn mode) or move the hedge
  ghost one groove (wall mode); Enter / Space confirms; Q / Tab / X switch between pawn and wall
  mode; R / K turn the hedge; Z undoes (solo only); H / J toggle the shortest-path hint; Esc pauses.
  The keys are listed in `keyHelp` (`games/wall-race/main.ts:18`) and shown once at the first round
  by `showKeyHelp` (`games/wall-race/PlayScene.ts:164`), stacked in the grass left of the board.
- **Mouse:** click a glowing square to move; click near a groove to pick up a hedge there; in wall
  mode the ghost follows the pointer, right click turns it and left click plants it
  (`PlayScene.ts` `tap()` / `hover()`).
- **Touch:** tap a glowing square to move. The house-icon buttons (`TouchFace`, a right column in
  landscape, a bottom row in portrait): the hedge toggle (the game's own hedge art with the walls-left
  count), SWAP (turn the hedge), DROP (plant it), UNDO (the house's curved undo arrow, solo only;
  `PlayScene.ts:309`) and MAP (shortest path).
  Touch is two-step: the first tap on a groove shows the ghost there, a second tap on the same spot
  turns it, DROP plants it.
- **Gamepad:** the core mapping gives A = Space (confirm), B = X (mode), Y = K (turn), LB = Q (mode),
  RT = Z (undo), X = J (path), Start = Esc.

## Rules and mechanics

All rules live in the pure engine `games/wall-race/rules.ts` (no Phaser), shared by the scene, the
AI, its Web Worker and the node check `games/wall-race/check-rules.mjs` (103 checks,
`npx tsx games/wall-race/check-rules.mjs`).

- **Board:** 9×9 squares; walls lie in the grooves, named by their midpoint (8×8 anchors), two
  squares long, horizontal or vertical (`rules.ts:5`).
- **Seats:** bottom (start (4,8), goal row 0), left ((0,4), goal column 8), top ((4,0), goal row 8),
  right ((8,4), goal column 0). Two players use bottom and top; four players play clockwise
  bottom → left → top → right. Solo, the player is always the bottom seat and moves first.
- **Walls per player:** 10 with two players, 5 with four.
- **A turn** is one pawn move or one wall (`Game.play`, `rules.ts:324`).
- **Pawn moves** (`Game.pawnMoves`, `rules.ts:152`): one square orthogonally, not through a wall;
  face to face with a pawn, straight over it when nothing (wall, edge or another pawn) is behind it;
  when the straight jump is blocked, diagonally to either side of that pawn unless a wall stands on
  that side or the square is taken. Jumps never chain.
- **Four-player edge cases** (all in `check-rules.mjs`): no jumping over two pawns in a row, the
  blocked straight jump opens the diagonals instead; a diagonal onto a third pawn is closed; a
  square reachable as a diagonal past two different neighbours is listed once; a pawn hemmed in by
  pawns with no square to go to must place a wall when it has a legal one, and passes (`PASS`) only
  when it has no legal move at all (`Game.mustPass`, `rules.ts:308`), shown as "{name} passes".
- **Wall legality** (`Game.wallCheck`, `rules.ts:209`): no walls left → refused ("No walls left");
  off the board → refused; overlapping a wall (same anchor or half over it) → refused; crossing a
  wall of the other direction at the same midpoint → refused; leaving **any** player (all four in
  the 4-player game, the placer included) without a path to their goal → refused. Paths are a BFS
  over walls only; pawns never block a path. The ghost turns red with the reason in a bubble.
- **The computer** (`games/wall-race/ai.ts`, run in a Web Worker `ai-worker.ts` with a main-thread
  fallback, `ai-client.ts`):
  - always takes a winning step at once (`chooseMove`, `ai.ts:297`);
  - **Normal, 2 players:** iterative-deepening negamax with alpha-beta to depth 3 over the pawn moves
    and up to 9 candidate walls (blockers of the opponent's next path steps and walls around its
    pawn) with a 900 ms budget; the evaluation is the path race (shortest-path difference ×100,
    walls in hand ×22, a tempo bonus, an exact verdict when neither side has walls). A penalty for
    stepping back onto a recently visited square stops back-and-forth play (`class Duel`,
    `ai.ts:73`). In node it takes 1–11 ms a move and beat Easy 12 of 12 games in the check script.
  - **Easy, 2 players:** walks the shortest path a third of the time; otherwise compares its steps
    with a few random walls (only once the player is 5 or fewer steps from the goal) with noise
    (`duelEasy`, `ai.ts:201`).
  - **4 players:** one ply against the leader: its own path against the nearest rival's (the one who
    would finish first) and the runner-up's, with a strong bonus for walls that slow a rival 2 or
    fewer steps from the goal; Easy adds noise and walks more often (`fourMove`, `ai.ts:231`).
  - A computer move shows after at least 650 ms (2 players) / 420 ms (4 players) so it reads as
    considered; a stale answer (after an undo or restart) is dropped.
- **Undo** (solo only, `PlayScene.ts:801`): takes back the player's last move and every computer
  reply after it; each undo costs 50 points of the win bonus (shown when used). Online there is no
  undo.

## How a round ends

- **Win:** the player's pawn reaches its goal edge. `beginTurn` sees `winner >= 0`
  (`games/wall-race/PlayScene.ts:625`) and `finish()` celebrates and calls
  `this.endGame({ win: true, … board: 'duel' | 'four', delay: 2600 })` at `PlayScene.ts:863`, after
  the win bonus pops up. Solo the result screen shows the core's win title; online "YOU WIN!".
- **Loss:** a computer's (or the online opponent's) pawn reaches its goal edge first: the same
  `endGame` at `PlayScene.ts:863` with `win: false` and the gentle title "{name} won this time" /
  "Bu sefer {name} kazandı" (online "YOU LOSE"), a soft sound and the other pawns sitting down.
- **Draw:** 400 moves (all players' turns together, `MAX_PLIES`, `rules.ts:24`) without a winner:
  `beginTurn` sees `drawn` (`PlayScene.ts:626`, `rules.ts:122`) and `finishDraw()` calls
  `this.endGame({ win: false, title: 'DRAW', draw: true })` at `PlayScene.ts:895` with "Move limit
  reached". It cannot happen against a computer that is racing; it is a guard against two players
  who only shuffle.
- **Online, opponent left:** the core ends the round as a win for the player who stayed:
  `endGame({ win: true, title: t('peerLeft') })` at `src/core/ArcadeScene.ts:101`.
- **Online, opponent timed out:** each turn has a 60 s clock (`TurnClock`); when the mover's clock
  runs out, their own game plays the shortest-path step for them (`autoMove`, `PlayScene.ts:710`).
  When no move arrives `PEER_GRACE` (10 s) after that, the waiting side claims the turn
  (`claimTimeout`, `src/core/ArcadeScene.ts:230`, a win, "Opponent timed out") and the stalled side
  ends with `win: false`, "Your time ran out" (`src/core/ArcadeScene.ts:130`).
- **Quit:** the pause menu's MENU leaves without a result. No continue (rewarded ad) is offered.

## Progression and difficulty

A single match per round, no levels. Difficulty comes from the menu: Easy | Normal (the core's
switch, `difficulty: true`) and the PLAYERS switch (2 PLAYERS against 1 bot | 4 PLAYERS against 3
bots, `games/wall-race/menu.ts`, the only place the player count is chosen; keys 2 and 4). Within a
round the game gets harder as the walls go down and the paths twist.

## Scoring and records

Constants in `SCORE` (`PlayScene.ts:27`):

- 20 points for each new row (or column) of progress towards the goal, counted once per row;
- a wall that lengthens rivals' shortest paths: 15 per step added, at most 60 per wall ("Nice wall!");
- on a win: 500 (2 players) / 800 (4 players), plus 40 / 60 per wall left, plus 10 per own move
  under 30, less 50 per undo (the penalty never takes the bonus below zero);
- a loss or a draw keeps the progress and wall points.

Higher is better. The score goes to the `duel` or `four` board (`endGame({ board })`); the scoring
cap for the platform is 2500 (`game.json` `platform.scoring`).

## Modes

- **Solo against the computer:** 2 players (you and Ada) or 4 players (you, Ada, Leo and Mila), Easy
  or Normal, undo allowed.
- **Online, 2 players** (`multiplayer: true`): the host is the bottom seat, the guest the top seat and
  sees the board turned round (the guest's arrows are mirrored to match the screen); the round's
  starter (`net.starter`) moves first. Every move travels as `{ m, n }` (move code, move number);
  each side checks the number and the legality, and a side that falls out of step asks the host
  for the whole position (`sq` / `sy`). Quick chat sits top left; there is no pause and no undo.
- **Online, 4 players:** not offered (the platform's rooms are two-seat for this game); the
  4-player game is played against three computers.

## Content

One 9×9 board; the scene builds it procedurally (`games/wall-race/board3d.ts`): a wooden tray,
stone tiles, mossy grooves, a goal strip in each player's colour on the edge they race to, each
player's unused hedges lined up beside their own edge, and Kenney Nature Kit plants around it.

## Session length

A 2-player game against Normal lasts 25–45 turns in the check script's games (Normal against Normal:
66 plies with 19 walls); with 3–6 s per human turn and under a second per computer turn that is about
3–6 minutes. Four players: up to about 110 plies, 6–10 minutes.

## Presentation

3D through `@core/three` in the modern style (Fredoka + Nunito, frosted HUD chips). The pawns are
Kenney Mini Characters: the player's own platform character (`playerCharacter3d`), the online
opponent's, and three Mini Characters for the computers, on discs in their seat colour (coral,
green, blue, gold); they walk, jump over pawns, cheer when they win and sit down when they lose.
Hedges fly from the owner's stock and drop into the groove with a squash, a thud and a leaf burst.
The menu shows a slowly orbiting garden board under the game's menu theme (`games/wall-race/theme.ts`,
`GARDEN_THEME`): the title in Baloo 2 (SIL OFL, covers Turkish) with a leaf-green gradient over an
emblem of a little garden board with a hedge wall and two pawns; PLAY and the chosen buttons are
clipped hedges, the others honey-wood planks, the switches (Easy | Normal and the PLAYERS switch in
`menu.ts`) sit in a dark wooden groove; the how-to is a sandstone card with a moss rim, which shows
the `keyHelp` key caps on desktops and the how-to text on touch screens; a low hedge with flowering
bushes in the corners runs round the screen. The pause and result screens wear the same look (the
stone card, a gold win heading, a soft brown loss heading, NEW BEST on a green ribbon); the HUD keeps
the core's frosted chips. Audio: Kenney Impact / Interface / Foley and Juhani
Junkala's effects (`oga/junkala-sfx`); music: the core's `select` theme on the menu and `ending`
during play. Adaptive: landscape on desktops and tablets (chips on the left, buttons on the right),
portrait on phones (chips on top, buttons along the bottom); the camera fits the board to the free
room in both.

Since 1.0.4 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/wall-race/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

- The move limit (400 plies, `rules.ts:24`) is never reached in normal play; it exists so a round
  between two people who keep walking back and forth still ends. The finale recipe stages it.
- In software WebGL (CI browsers) the scene runs at 5–10 fps and Phaser's capped frame delta slows
  game time, so the opening drop takes several real seconds before the first turn
  (`PlayScene.ts:162`); on real devices it is under a second.
