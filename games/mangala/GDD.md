---
slug: mangala
title: { en: Mangala, tr: Mangala }
engine: phaser
orientation: adaptive
structure: match
modes: [vs-ai, online-2p]
win: Solo has no win (the run ends after two lost games); online, more stones in your store than the opponent's when a side runs empty.
ends_when: Solo, the second lost game; online, one game won, lost or drawn, the opponent leaving or timing out.
won_flag: sometimes
levels: 6 AI rivals (3 in Easy), the last repeats until the run ends
session: 10–25 min solo (games of 3–5 min, a run of 3–6 games); 3–5 min online
score: 5 per stone that reaches the player's store, plus per won game 100 × rival level + 10 × margin + 25 × streak (50 for a draw); online a win adds 200 + 10 × margin.
issues: 0
---

# Mangala — game design document

## Pitch

The traditional Turkish mancala: sow the stones of one of your six pits counter-clockwise, land the
last stone in your store for another turn, make a rival pit even to grab it, and finish with more
stones than your opponent. Every stone is shown and sown one by one.

## Goal

Solo: win game after game against a computer rival that climbs from Rookie to Mangala Grandmaster,
before losing two games. Across runs: beat the best score (Normal runs only). Online: win the game.

## Core loop

Count the stones in your pits → pick a pit → the stones are sown one by one → a free turn, an even
capture or an empty-pit capture may follow → the rival replies → when one side runs out, stores are
compared → next game with the start swapped.

## Controls

- **Touch / mouse:** tap or click one of your six pits on the bottom row; tapping a rival pit shows
  "Not your pit" (`games/mangala/PlayScene.ts:80-87, 250-264`).
- **Keyboard:** ← → or A / D cycle between your pits that hold stones; Space / Enter / Z / ↑ / W sow
  the selected pit (`PlayScene.ts:88-100`). Esc or P pauses solo games.
- **Key help:** the menu's HOW TO PLAY box and the pause strip show the keys (`keyHelp`,
  `games/mangala/main.ts:78`); on desktop the key caps also show once when the first game starts
  (`showKeyHelp`, `PlayScene.ts:78`).
- Touch screens get a hint line ("tap one of your pits"); a short rules reminder sits under it
  (`PlayScene.ts:74-77`).

## Rules and mechanics

All rules are pure functions in `games/mangala/rules.ts`.

- **Board:** 14 cells: 6 pits and a store (hazine) per side; 4 stones per pit, 48 in all
  (`rules.ts:10-27`). Pit i faces pit 12 − i.
- **Sowing:** take every stone from a pit; the first goes back into the same pit and the rest go one
  per cell counter-clockwise, skipping the opponent's store. A pit with a single stone just moves it
  to the next cell (`rules.ts:63-84`).
- **Go again:** the last stone lands in your own store (`rules.ts:89`).
- **Even capture:** the last stone lands in an opponent pit that now holds an even number; all of it
  goes to your store (`rules.ts:90-93`).
- **Empty-pit capture:** the last stone lands in one of your own empty pits (now holding 1) while the
  opposite pit has stones; both go to your store (`rules.ts:94-100`).
- **Game end:** after any move, if either side's six pits are empty (the mover's side is checked
  first), the game is over and the side that ran out takes every stone left on the other side
  (`rules.ts:101-113`). More stones in store wins; 24–24 is a draw. If a side ever has no legal move
  on its turn, the game also ends (`PlayScene.ts:210`).
- **Colours / first move:** solo, the player opens odd games and the CPU even ones
  (`PlayScene.ts:200-201`); online, `net.starter` moves first and each player sees their own pits at the
  bottom.
- **Online move clock** (`TurnClock`, `src/core/turn-clock.ts`; set up at `PlayScene.ts:66`): each
  move has 30 s, shown on both screens as a bar and seconds in a chip on the second HUD row (it ticks
  in the last 5 s of the player's own move). It starts when a turn begins (`nextTurn`,
  `PlayScene.ts:219`, `:225`), including the extra turn after the last stone lands in the store, and
  holds while the stones are sown and captured (`move`, `PlayScene.ts:289`) and once the game is
  decided (`finish`, `PlayScene.ts:330`). When it runs out on the mover's own screen, their game sows
  a random pit that holds stones and sends it like any move (`autoMove`, `PlayScene.ts:266`). The
  waiting screen lets the clock run on; 10 s after it ran out with no move (the other game is not
  running, e.g. a frozen background tab) the waiting player wins (see How a round ends).
- **AI** (`rules.ts:119-180`): alpha-beta minimax over store difference × 10 plus stones on side, with a
  "slip" chance of playing a random legal pit. Normal ladder: Rookie (depth 1, slip 40%), Amateur
  (2, 20%), Café Champ (3, 10%), Tough (4, 4%), Master (6, 0), Mangala Grandmaster (8, 0). Easy:
  depth 1 / 1 / 2 with slips 60 / 45 / 35%. Thinks 0.45–0.8 s.
- **Lives:** 2 in solo. A lost game costs one and resets the streak; a draw costs nothing.

## How a round ends

- **Solo, game won / drawn / lost:** `finish()` compares the stores (`games/mangala/PlayScene.ts:327-367`).
  A win scores and promotes the rival (capped at the last level); a draw scores 50; a loss costs a
  life. The next game starts about 3 s later.
- **Solo, run over (loss):** lives reach 0 → `this.endGame({ delay: 2400 })`
  (`games/mangala/PlayScene.ts:359`). Default title "GAME OVER" / "OYUN BİTTİ", `win` false. This is
  the only way a solo run ends, so a solo run never reports a win.
- **Online, one game:** `this.endGame({ win, draw, title: draw ? t('draw') : win ? t('youWin') :
  t('youLose'), delay: 2400 })` (`games/mangala/PlayScene.ts:349`). `win: true` when the player's store
  holds more; titles "YOU WIN!", "YOU LOSE", "DRAW". The host can offer a rematch.
- **Online, opponent leaves:** the core ends with `win: true` and "Your opponent left"
  (`src/core/ArcadeScene.ts:95`).
- **Online, opponent timed out:** no move comes `PEER_GRACE` (10 s) after the opponent's 30 s move
  clock ran out: the waiting screen's `TurnClock` calls the core's `claimTimeout()`
  (`src/core/ArcadeScene.ts:221`), which sends `__timeout` and ends with `win: true` and "Opponent
  timed out" / "Rakibin süresi doldu". The other game ends its round with `win: false` and "Your time
  ran out" / "Süren doldu" when the message reaches it (`src/core/ArcadeScene.ts:124`), e.g. when a
  frozen background tab comes back.
- **Other:** quitting from the pause menu (solo only).
- **Win reachable?** Only online; solo is an endless ladder that ends at the second lost game.
- **Ads:** no `ads` block in `main.ts`: no rewarded continue, no 2× reward.

## Progression and difficulty

Each solo win moves the rival up one level (six in Normal, three in Easy); the HUD shows the rival's
name, level, lives and streak. Easy / Normal on the menu (`difficulty: true`) swaps the ladder
(`PlayScene.ts:43`). Nothing persists between runs except the best score.

## Scoring and records

- Every stone that reaches the player's store, by sowing, capture or the final sweep, scores 5
  (`gain`, `PlayScene.ts:310-317`).
- Solo won game: `100 × (level + 1) + 10 × (my store − theirs) + 25 × streak`; draw: 50
  (`PlayScene.ts:352-357`).
- Online win: `200 + 10 × margin` on top of the stone points (`PlayScene.ts:347`); the platform keeps
  online match scores off the leaderboard.
- The run's total is the score sent in GHA_END; higher is better; Easy runs do not set the best.

## Modes

- **Solo vs AI**, Easy / Normal.
- **Online 2-player** (`"multiplayer": true`): one game per match, moves sent as `{ p, n }` with a move
  counter, illegal or stale messages ignored (`PlayScene.ts:102-107, 241-248`). No pause online; each
  move has a 30 s clock. A player who leaves, or whose game stops answering 10 s past the clock, hands
  the other a win.

## Content

One board and starting position; the AI ladder is the only tuning table. Stones (six colours) and the
wooden board are drawn in code (`games/mangala/board.ts`: the canvas painters, the layouts and
`BoardView`, which the Play scene and the menu backdrop share).

## Session length

A game of mangala takes 20–40 sowings, about 3–5 minutes with the stone-by-stone animation. With two
lives an average player wins two to four games before the run ends: about 10–25 minutes. Online, one
game is 3–5 minutes.

## Presentation

2D, modern style: a carved wooden board on dark brown, coloured glass marbles dropped one at a time,
popups for GO AGAIN, EVEN, EMPTY PIT and SIDE CLEARED, flashes, bursts and shake on win or loss.

- **Orientation:** adaptive (`game.json`). Portrait 720 × 1280 (phones): the rival's name plate and
  the turn chip above the board, the player's plate, the hint and the rules under it, the rival and
  streak chips on the second HUD row. Landscape 1280 × 720 (desktops, tablets): the board on the
  left at 1.1 × scale and a side column on the right with both plates, the turn chip, the rival and
  streak chips (the online move clock under them) and the rules (`layout()`,
  `games/mangala/board.ts:52-65`).
- **Name plates:** a dark rounded plate per side with a rim and two marbles in the side's colour;
  the side to move is lit, the other dimmed (`namePlate`, `board.ts:238`).
- **Menu theme** (`MANGALA_THEME`, `games/mangala/theme.ts:226`): Turkish tile work in the board's
  walnut. Shrikhand titles; glazed turquoise and cobalt tiles with a cream line, dots and corner
  stars for buttons, tracks and chips; a walnut notes card with a cobalt tile band and star
  medallions; a tile-band frame border with medallion corners; the logo's emblem is a carved
  mangala board full of marbles under an eight-pointed star (`mangalaEmblem`, `theme.ts:172`).
  The pause and result overlays use the same walnut card and border.
- **Menu backdrop** (`menuDecor`, `games/mangala/main.ts:33`): the real board at depth −100 with
  both name plates, two depth-3 AIs (20% slips) playing each other through the same `BoardView`
  sowing as the Play scene. It opens 6–10 moves into a game, sows a move about every 0.9 s, and
  when a game ends it sweeps the stones away and deals a new one.
Sounds: Kenney `sfx-casino` chip sounds and `sfx-impact` glass for the store, `oga/junkala-sfx`
coins, power-ups, fanfare and negative sounds. No platform character.

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/mangala/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
