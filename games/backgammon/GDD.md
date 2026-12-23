---
slug: backgammon
title: { en: Backgammon, tr: Tavla }
engine: phaser
orientation: landscape
structure: match
modes: [vs-ai, online-2p]
win: Reach 5 match points first (a game is 1 point, a gammon / mars 2).
ends_when: One side reaches 5 match points, or the opponent leaves an online match or times out.
won_flag: sometimes
levels: one match to 5 points (3–9 games)
session: 15–30 min (a game of about 25 turns each takes 3–5 min; a match is 3–9 games)
score: 10 per hit and 2 per checker borne off (by the player), 100 per game won (250 for a gammon), plus 300 + 50 × the point margin for the match.
issues: 0
---

# Backgammon — game design document

## Pitch

Turkish-style tavla: fifteen checkers each, two dice, no doubling cube. Race your checkers round the
board, hit lone enemy checkers, build points, gather everything home and bear off first. A match runs
to 5 points against a computer that sharpens after every game you take from it, or against a friend
online.

## Goal

Win the match to 5 points: bear off all fifteen checkers first in each game, ideally before the
opponent bears off any (a gammon, "mars", worth 2). Over many matches: a higher score.

## Core loop

1. The dice roll on their own at the start of each turn.
2. Tap a checker with a green ring, then a glowing target (a cyan target uses both dice on one
   checker); repeat until the dice are used.
3. Press DONE (or UNDO steps first); the opponent plays.
4. When one side has borne off all fifteen, points are awarded and the winner opens the next game.

## Controls

- **Touch / mouse:** tap a checker, then its target; tapping the selected checker again sends it to its
  first target (`games/backgammon/PlayScene.ts:161`). UNDO and DONE are round touch faces with the
  game's own icons (an arrow back, a check mark), dimmed while they cannot be used: on the right-hand
  panel in landscape, under the board in portrait (`panelButton`, `PlayScene.ts:280-287`); a chat button
  top-left; tapping a name in the pill or a pip count opens that player's card
  (`PlayScene.ts:146`, `:233`, `:264`).
- **Keyboard** (`PlayScene.ts:162-170`): ← → or A / D cycle checkers or targets; Space, Enter, ↑, W
  or Z pick up, put down and confirm; ↓ or S deselect; X, Backspace or U undo; Tab or I opens the
  player card; C opens quick chat. Esc or P pauses solo; online has no pause. The main keys are listed
  in `keyHelp` (`main.ts`: the menu's HOW TO PLAY box and the pause strip) and shown once on desktop
  when play first starts (`showKeyHelp`).
- A turn with no legal move shows NO MOVES and passes after 1.3 s; a turn that bears off the last
  checker confirms itself (`PlayScene.ts:693-704`).

## Rules and mechanics

All rules are pure functions in `games/backgammon/rules.ts`:

- **Position:** each side counts its own points 24 → 1, bar = 25, borne off = 0; the standard start
  (2 on 24, 5 on 13, 3 on 8, 5 on 6) (`initial`, `rules.ts:15`).
- **Moves:** each die moves one checker; doubles are played four times (`diceList`). A point with two
  or more enemy checkers is closed; landing on a single enemy checker hits it to the bar. A checker on
  the bar must enter first. Bearing off needs every checker home; a die higher than needed bears off
  from the highest occupied point (`singleMoves`, `rules.ts:43`).
- **Forced use:** only moves that use as many dice as possible are legal, and if only one of two
  different dice can be played, it must be the larger (`legalSteps`, `rules.ts:104`).
- **Game result:** 1 point, or 2 when the loser has borne off nothing (mars / gammon). There is no
  triple backgammon and no doubling cube (`result`, `rules.ts:152`).
- **First game:** solo, an opening roll of one die each decides who starts (ties roll again); the
  starter then rolls fresh. Online, the core's round starter (`net.starter`) begins with no opening
  roll. After each game, its winner opens the next (`PlayScene.ts:1063-1069`).
- **The computer** (`chooseTurn`, `rules.ts`): enumerates every distinct end position of its turn,
  takes a winning one if there is one, otherwise the best heuristic value (pip race and checkers off;
  with contact: made points weighted toward the home board, primes, enemy checkers on the bar, own bar
  checkers, blot risk from a shot table) plus random noise.
- **Rival ladder:** Rookie, Amateur, Café Regular, Pro, Grandmaster with noise 16, 9, 5, 2, 0
  (`LEVELS`, `rules.ts`). It climbs one step after every game the player wins and never drops. **Easy**
  stops at Amateur (`EASY_TOP = 1`) and adds 8 noise; Easy matches are not ranked.
- **Online:** the mover rolls and sends the dice, then sends the whole turn as steps; the receiver
  checks it with `playTurn` and ignores an invalid turn (`PlayScene.ts:629`). Quick chat with house
  phrases both ways; solo, the computer "says" a few lines (hello, hits, slow play after 25 s).
- **Online turn clock** (`TurnClock`, `src/core/turn-clock.ts`; set up at `PlayScene.ts:153`): each
  turn (the roll plus every checker move, doubles' four included, until DONE) has 60 s, or the
  table's seconds per turn at a platform table (`net.table.turnSeconds`, protocol 2.7). It shows on
  both screens as a bar and seconds in a chip in the top-right corner (beside the scoreboard pill in
  landscape, above it in portrait)
  (it ticks in the last 5 s of the player's own turn). It starts when a turn begins on both screens
  (`beginTurn`, `PlayScene.ts:542`); the waiting screen starts it again when the mover's dice arrive
  (`PlayScene.ts:617`), so it never counts ahead of the mover's own clock. It runs on through the
  player's own checker moves and undo, and holds once the turn is sent or arrives, and when a game
  is decided (`PlayScene.ts:640`, `979`, `990`, `1019`). A turn with no legal move passes by itself
  after 1.3 s as before. When it runs out on the mover's own screen, their game plays the rest of
  the turn with random legal steps (all the dice that can be used, the larger die when only one
  can) and confirms it, which sends it like any turn (`autoTurn`, `PlayScene.ts:924`); if a checker
  is still landing it tries again 0.3 s later, never past that turn. The waiting screen lets the
  clock run on; 10 s after it ran out with no turn (the other game is not running, e.g. a frozen
  background tab) the waiting player wins (see How a round ends).

## How a round ends

- **Win / loss:** when either side reaches 5 match points, `gameWon` calls
  `this.endGame({ win: matchWin, title: matchWin ? t('youWin') : t('youLose'), delay: 3200 })` at
  `games/backgammon/PlayScene.ts:1060` ("YOU WIN!" with `win: true`, or "YOU LOSE"). The same line
  serves solo and online. Reachable by winning 3–5 games.
- **Online, opponent left:** at a two-seat platform table, `onSeatLeave` ends the match as a win for
  the one who stayed: `this.endGame({ win: true, title: t('peerLeft'), delay: 300 })` at
  `PlayScene.ts:213`; in an old-style room the core does the same at `src/core/ArcadeScene.ts:95`.
- **Online, opponent timed out:** no turn comes `PEER_GRACE` (10 s) after the opponent's turn clock
  ran out: the waiting screen's `TurnClock` calls the core's `claimTimeout()`
  (`src/core/ArcadeScene.ts:221`), which sends `__timeout` and ends the match with `win: true` and
  "Opponent timed out" / "Rakibin süresi doldu". The other game ends its round with `win: false`
  and "Your time ran out" / "Süren doldu" when the message reaches it
  (`src/core/ArcadeScene.ts:124`), e.g. when a frozen background tab comes back.
- No draw is possible. Quitting from the pause menu (solo) ends without a result screen.
- **Ads:** no `ads` block in `games/backgammon/main.ts`, so no continue and no 2× reward.

## Progression and difficulty

- Within a match the computer gets stronger after every game the player wins (up to Grandmaster on
  Normal, Amateur on Easy).
- Nothing carries over besides the best score and a recorded match result (`recordMatch`). The menu
  offers Easy / Normal.

## Scoring and records

- During play: +10 per hit and +2 per checker borne off by the player; UNDO takes them back
  (`stepPoints`, `PlayScene.ts:1089`).
- Per game won: +100 × points (+50 more for a gammon: 250).
- Match won: +300 + 50 × (my points − theirs) (`PlayScene.ts:1053`).
- A lost match keeps the points earned on the way. The total goes to GHA_END; higher is better.

## Modes

- **Against the computer,** Easy or Normal, one match to 5.
- **Online, two players** (`"multiplayer": 2`: a two-seat table in the ayvago.com lobby, no bots; old
  room links still work): the same match, with quick chat and a 60 s turn clock (the table's seconds
  at a table); a player who leaves, or whose game stops answering 10 s past the clock, loses.

## Content

One board and rule set; five rival levels. Board, checkers and dice are painted in code (`art.ts`); the board's
geometry in both shapes and the checker slots are in `board.ts`.

## Session length

A game lasts roughly 20–30 turns per side; with the dice and step animations (about 0.3 s a step) and a
few seconds of thought per player turn, a game takes 3–5 minutes. A match to 5 takes 3–9 games, so
about 15–30 minutes.

## Presentation

2D, modern style. **Landscape** 1280×720 on every device (`game.json`, since 1.5.1, owner request:
board games play landscape and full screen on phones too, the platform turns the phone or asks the
player to): the board on the left, a panel on the right with the match, both pip counts, the score,
UNDO and DONE; the scoreboard pill across the top. 1.5 was adaptive, and its portrait layout stays in
the code unused (`PORT` in `board.ts`; `isLandscape()` is always true now): 720×1280 with all 24
points across the width, 48 px points and 42 px checkers; the pill on a row of its own under the chat
and pause buttons; a walnut plaque under the board with my pips, the match and score, the opponent's
pips, and UNDO and DONE under it in the thumb's reach. Both geometries are in `board.ts` (`LAND`,
`PORT`, `setGeometry`), and the Play scene and the menu draw through them. A wooden board, checkers and
dice painted in code; Kenney game-icons on the UNDO and DONE touch faces; player cards with the
platform characters' front poses (the player's own character, the peer's or a random one for the
computer) and per-side stats (match points, games, gammons, hits, pips, borne off). Juice: dice
tumbles, sliding checkers, hit bursts and shakes, banners for games and the match, confetti bursts,
pulsing match dots. Sounds: Kenney `sfx-casino` (dice, chips) and `sfx-impact` (wood), `oga/junkala-sfx`
(menu, blips, power-up, fanfare, negative). No background music since 1.5.2 (owner request): the
menu and the board are quiet but for the sound effects (`music: { menu: false, play: false }` in
`main.ts`).

**Menu (1.5).** Its own theme (`theme.ts`, `TAVLA_THEME`): a mother-of-pearl tavla box, Berkshire Swash
in brass over şeşbeş (a six and a five) rolled in front of an ivory and an ebony checker, walnut
buttons with a pearl inlay (PLAY in the red of the points), checker knobs, a walnut band of pearl
lozenges round the screen with a pearl eight-pointed star at each corner, and the how-to on the board's
green felt in a walnut frame. Behind it two computer players play the real board (`DemoTable`,
`board.ts`): it opens on a game under way, rolls the dice, plays every turn checker by checker with the
game's own AI, and starts over when a game ends.

**In-game screens (1.5.6).** Play wears the same tavla box (`screens.ts`, painted under the boot
screen by the theme's `prebake`): the score panel beside the board sits on the theme's card (the
board's green felt in a walnut frame with pearl stars), with "MATCH TO 5", PIPS and SCORE painted in
Berkshire Swash and the pip counts and score set from painted digits; the names, the game number and
the turn in the scoreboard pill are in the HUD skin's face; the banner for a game or the match is the
theme's card with its line painted on it; the calls over the board (doubles, hit, no moves, who
starts, your turn, enter from the bar first) are painted labels that rise and fade; the checker counts
and dice sums are painted digits. The core's player card and quick chat open in the theme
(`openPlayerCard(..., { theme: true })`, `quickChat({ theme: true })`): the card on the felt with the
name and values in the display face and the rows in walnut grooves, the chat button on the HUD's
walnut face like the pause button, the phrases on walnut keys, the bubbles in ivory and brass.

**Result screen (1.6).** The tavla box lying open, solo and online (`resultBoard` in `theme.ts`,
`menuTheme.overlays.result`): points and checkers either side of a dark walnut plaque with the score,
the heading and the buttons on the wood. A win shows my ivory checkers holding the board and a double
six; a loss the ebony ones, a two and a one, and one ivory checker left behind. Online the plaque has the emblem and
the two players, with REMATCH and MENU for the host and the wait for the guest.

Since 1.5.5 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/backgammon/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
