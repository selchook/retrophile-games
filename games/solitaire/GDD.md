---
slug: solitaire
title: { en: Solitaire, tr: Solitaire }
engine: phaser
orientation: adaptive
structure: match
modes: [solo]
win: Move all 52 cards to the four foundations.
ends_when: All foundations are full (win), no useful move or draw remains (NO MOVES LEFT), or the player confirms give up (the flag button).
won_flag: sometimes
levels: generated (one random Klondike deal per round)
session: 5–10 min (a deal is about 100–150 moves; the time bonus runs out at 12.5 min)
score: 10 per card to a foundation, 5 per waste-to-column and per card turned up, −15 off a foundation, −50 per new pass, −5 per hint, 500 + time bonus on a win.
issues: 0
---

# Solitaire — game design document

## Pitch

Classic Klondike patience: build each suit from Ace to King on the foundations. Tap a
card and it jumps to its best legal spot, so the game is about choosing the move, not dragging.

## Goal

Solve the deal: all 52 cards on the four foundations, fast enough to keep most of the time bonus.
Over many rounds: a higher best score.

## Core loop

1. Look for a useful move (reveal a hidden card, send a card up, free a column for a King).
2. Tap or drag to play it; draw from the stock when nothing is left.
3. Use hint or undo when stuck; auto finish once every card is face up and the rest is mechanical.
4. The deal ends solved, stuck or given up.

## Controls

- **Touch / mouse:** tap a card to send it to its best spot, or drag it to a chosen pile; tap the
  stock to draw. Round icon buttons in the house style (`TouchFace` with the house icons `undo`,
  `hint`, `auto` and `giveup`, `iconButton()`, `PlayScene.ts:531-539`; the bottom row in portrait;
  undo under the stock and hint over give up under the foundations in landscape): undo (a curved
  arrow), hint (a bulb; replaced by auto finish, a fast-forward on a glowing gold halo, when it is
  ready), give up (a flag; tap twice within 3 s: the first tap shows a SURE? / EMİN MİSİN? tag beside
  it and a breathing red ring, `showGiveTip()`, `PlayScene.ts:545-558`).
- **Keyboard** (`PlayScene.ts:98-109`): ← → choose the waste or a column, ↑ ↓ choose how many cards
  of a column to take, Enter or Z plays them, 1–7 send them to that column, Space draws, X or Backspace
  undoes, H hints, A auto-finishes, N gives up. Esc or P pauses. The main keys are listed in `keyHelp`
  (`main.ts:95-101`: the menu's HOW TO PLAY box and the pause strip) and shown once on desktop when
  play first starts (`showKeyHelp`, `PlayScene.ts:92`).
- **Gamepad:** the house mapping (d-pad as arrows, A as Space draws, B as X undoes).

## Rules and mechanics

- **Deal** (`deal()`, `games/solitaire/table.ts:209`, called at `PlayScene.ts:86`): a uniform random shuffle; seven columns of 1–7 cards with the top card
  face up, 24 cards in the stock. Not every deal is winnable.
- **Tableau:** down in rank, alternating colours; face-up runs move together; only a King (or a run
  starting with one) fills an empty column. Uncovering a face-down card turns it up.
- **Foundations:** one per suit, Ace to King. Cards may be taken back from a foundation (−15).
- **Stock:** draw one at a time; three passes in total (`MAX_PASSES = 3`, `table.ts:16`). Turning
  the waste back costs 50. The chip beside the stock shows Pass n/3; after the third pass the stock
  slot shows an X.
- **Undo:** up to 300 steps (`PlayScene.ts:311-312`); it restores cards, score, passes and the move count,
  except that hint penalties paid since that step stay paid (`PlayScene.ts:326`).
- **Hint** (`PlayScene.ts:587-617`): highlights the highest-weighted useful move (foundation plays
  first, then moves that reveal hidden cards, then moves that free a card for a foundation or empty a
  column), or the stock when only a draw helps; with the stock spent and no such move, the first step
  of the chain `progressMove()` finds (below). Costs 5 points while the score is above 0, and undo does
  not refund it (`hintPen`, `PlayScene.ts:605`).
- **Auto finish** (`PlayScene.ts:291-307`, `:423-462`): offered when every tableau card is face up and a
  simulation of foundation moves and draws alone completes the deal; it then plays the lowest fitting
  card every 90–130 ms.
- **Stuck detection** (`PlayScene.ts:419`): after every action, if auto finish is not ready, no draw
  is possible, `usefulMoves()` is empty and `progressMove()` (`PlayScene.ts:220-288`) finds no way
  forward, the deal ends. `progressMove()` searches up to 4,000 positions reachable by any legal move
  (shuffling runs between columns, taking cards back off the foundations) for one that turns up a
  hidden card, plays the waste card or puts more cards on the foundations than now; so a deal only
  ends when no chain of moves can make progress (within that bound).

## How a round ends

- **Win:** all four foundations hold 13 cards (`PlayScene.ts:417`). `win()` adds 500 +
  max(0, 1500 − 2 x seconds), plays the bouncing-cards cascade and calls
  `endGame({ win: true, title: t('solved'), delay: 5200 })` at `PlayScene.ts:497`. Title: SOLVED!
  (TEBRİKLER!).
- **Loss, stuck:** `stuck()` calls `endGame({ title: t('noMoves'), delay: 1900 })` at
  `PlayScene.ts:524`, `win: false`. Title: NO MOVES LEFT.
- **Loss, give up:** the second tap on the give-up flag (or N) sweeps the cards together and calls
  `endGame({ title: t('gaveUp'), delay: 1200 })` at `PlayScene.ts:584`, `win: false`. Title: YOU GAVE UP.
- **Other:** retry or menu from pause leave without a result screen.

A win is reachable on deals that are solvable with draw-one and three passes, which is most but not
all random deals; the player must clear the whole deck. No rewarded ads: the definition (`main.ts:6`)
has no `ads`.

## Progression and difficulty

Each round is a fresh random deal; nothing ramps within or across rounds, and there is no difficulty
option. The only saved value is the best score.

## Scoring and records

Per action (`PlayScene.ts:371-379`): +10 for a card to a foundation, +5 for waste to a column, +5 for
each card turned face up, −15 for a card taken off a foundation, −50 for each new pass
(`PlayScene.ts:357`), −5 per hint (not refunded by undo). A win adds 500 + max(0, round(1500 − 2 x seconds))
(`PlayScene.ts:469`). The score never drops below 0 (`src/core/ArcadeScene.ts:155`). A solved deal
scores roughly 520 for the cards plus 500–2000. The final score (higher is better) is reported in
GHA_END on every ending, won or not, and kept as the best.

## Modes

Solo only.

## Content

One standard 52-card deck; cards, felt and slots are painted at run time (`art.ts`); the table's
geometry, card objects and deal are in `table.ts`. Every deal is a
fresh shuffle.

## Session length

About 5–10 minutes: a solved deal is roughly 100–150 moves and draws at a few seconds each; the time
bonus reaches 0 at 750 s (12.5 min). Stuck deals end sooner.

## Presentation

2D, modern style, green felt with painted cards. **Adaptive** (`game.json`): portrait 720×1280 on
phones keeps the classic stack (stock, waste and foundations on top, seven columns, a bottom row of
buttons); landscape 1280×720 on desktops and tablets puts the stock and waste in a left column, the
seven columns in the middle and the foundations in a 2×2 block on the right with the buttons under
them (`geometry()`, `table.ts:53`). The Play scene and the menu lay cards out through the same
`Table` class (`table.ts:83`). Glow rings on hints and selections, sparkles and stars on foundation
plays, a rising chime as the foundations fill, a shake when a suit completes, and the classic
bouncing-card win cascade with trails. Card sounds from Kenney casino, cues from Junkala's OGA
effects. Does not use the platform character.

**Menu (1.2).** Its own theme (`theme.ts`, `SOLITAIRE_THEME`): a card-room table in Lobster, buttons of
green baize with a gold stitched seam in a mahogany rail (round switches as poker chips), a fanned
hand of four aces behind the logo, a mahogany rail with suit pips and gold spade medallions round the
screen, and the how-to on a big cream playing card. Behind it the real table plays itself
(`menuDecor`, `main.ts:40-92`): it sends cards to the foundations, moves runs that turn hidden cards
up, plays the waste and draws; a solved or stuck deal is followed by a fresh one. It opens 40 moves
in, in a layer under the theme's vignette.

Since 1.2.4 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/solitaire/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
