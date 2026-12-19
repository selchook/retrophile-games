---
slug: hex-merge
title: { en: Hex Merge, tr: Altıgen Birleştir }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: Every hex is filled and no bomb is in hand or waiting in NEXT with the swap unused.
won_flag: never
levels: endless (level up every 12 pieces)
session: 5–12 min (about 60–150 pieces at 3–5 s each before the 37-hex board fills)
score: Each dropped piece scores its number; merges score new number × 10 × group size × chain step; Supernova 1,000 × chain + 20 per cleared hex; bombs 5 × each cleared number.
issues: 0
---

# Hex Merge — game design document

## Pitch

A Threes-meets-Triple-Town puzzle on a 37-hex honeycomb: drop numbered hexes, and when three or more
equal numbers touch they merge into the next number. Chain merges multiply the points; three 7s set
off a Supernova.

## Goal

Keep the board open as long as possible and build big chains. Across rounds: beat the best score.

## Core loop

Look at the piece in hand and the NEXT piece → optionally swap them (once per turn) → drop the piece on
an empty hex → merges and chains resolve → every 12 pieces the level rises, bigger numbers appear,
and stones and bombs join → repeat until the board is full.

## Controls

- **Touch / mouse:** tap or click an empty hex to drop; tap either tray piece or the round SWAP
  button beside the tray (the house swap icon, dimmed once the turn's swap is used) to swap
  (`games/hex-merge/PlayScene.ts:63-75`). A tap that moved more than 30 px is ignored.
- **Keyboard:** arrows or W A S D move a highlight to the nearest hex in that direction; Space / Z /
  Enter drop; X or Shift swap (`PlayScene.ts:291-316`). Esc or P pauses. The keys are listed as key
  caps (`keyHelp` in `main.ts`) in the menu's HOW TO PLAY, on the pause screen and once at the first
  round on desktop (`showKeyHelp`).
- **Gamepad:** house mapping (d-pad moves, A drops, B swaps).

## Rules and mechanics

- **Board:** a flat-top hex board of radius 3 (37 cells): 60 px hexes centred at (360, 590) in
  portrait, 46 px hexes centred at (420, 396) in landscape (`board.ts` `layout()` and `makeCells`,
  `board.ts:58-88`).
- **Pieces:** values 1–7, plus BOMB and grey STONE (`board.ts:14-16`). The generator deals 1–3 on
  levels 1–2, up to 4 on levels 3–4, up to 5 from level 5, weighted 40 / 30 / 18 / 8 / 4
  (`gen`, `PlayScene.ts:84-91`). From level 2, after 8 pieces, any deal has a 5% chance to be a
  BOMB.
- **Swap:** once per turn the hand and NEXT piece trade places; a second try plays an error sound
  (`PlayScene.ts:131-142`).
- **Merge:** after a drop, the connected group of equal numbers through that hex is found; with 3 or
  more, every tile slides into the dropped hex, which becomes value + 1, and the check repeats from
  there as the next chain step (`resolve`, `PlayScene.ts:169-205`; the group search is `groupOf`, `board.ts`). Groups larger than 3 merge
  whole.
- **Supernova:** a merging group of 7s does not make an 8: the group and every neighbour hex are
  cleared (`PlayScene.ts:207-221`).
- **Stones:** from level 3, each level-up drops a stone on a random empty hex if at least 6 are empty
  (`PlayScene.ts:255-271`). A stone blocks its hex until a merging group touches it or a bomb hits it.
- **Bomb:** can be dropped on any hex, occupied or not, and clears it plus its six neighbours, stones
  included (`PlayScene.ts:223-235`).
- **Warning:** a low alarm sounds once when 3 or fewer hexes are empty.

## How a round ends

- **Loss, board full:** after a turn every hex is occupied and the hand is not a bomb and the NEXT piece
  is not a bomb → `this.endGame({ delay: 1800, title: t('boardFull') })`
  (`games/hex-merge/PlayScene.ts:286`, checked in `checkOver`, `:273-287`). Title "BOARD FULL!" /
  "TAHTA DOLU!", `win` false.
- **Other:** quitting from the pause menu.
- **Win:** none; the game is endless and only ends when the board fills.
- **Ads:** no `ads` block in `main.ts`: no rewarded continue, no 2× reward. No Easy / Normal toggle.

## Progression and difficulty

The level rises every 12 pieces (`PlayScene.ts:246`). Higher levels deal larger numbers (harder to
merge, as they need more build-up), add bombs from level 2 (help) and stones from level 3 (one per
level-up, the real pressure). Nothing persists between runs except the best score.

## Scoring and records

- Drop: the piece's number (`PlayScene.ts:158`).
- Merge: `new value × 10 × group size × chain step` (`PlayScene.ts:183`); three 2s make a 3 for 90.
- Supernova: `1000 × chain step + 20 × cleared hexes` (`PlayScene.ts:211`).
- Bomb: 5 × the number on each cleared tile (`PlayScene.ts:227`).
- The running score goes to GHA_END; higher is better. The MAX chip shows the highest tile built.

## Modes

Solo only.

## Content

One board; all pieces are generated. Hex tiles, slots and stones are drawn in code
(`makeHexTextures`, `board.ts:110`); the bomb icon is a Kenney `onebit` tile.

## Session length

An average player places roughly 60–150 pieces (5–12 levels) before the board locks up, at 3–5 s per
move: about 5–12 minutes.

## Presentation

2D, modern style, adaptive (`game.json` `"orientation": "adaptive"`, layouts in `board.ts` `layout()`):
- **Portrait 720×1280 (phones):** score, level and pause on the HUD's top row, MAX on the second, the
  board in the middle, the tray (hand, NEXT) under it with the SWAP button on its right, the bomb's
  hint under the tray, the round's messages above the board.
- **Landscape 1280×720 (desktops, tablets):** the board on the left; a side panel on the right with
  the round's messages at its top, MAX, the tray, the SWAP button and the bomb's hint.

The room (`board.ts` `room()`) is painted once per orientation: a violet night with nebula blooms
in the piece colours, a faint honeycomb and stars, a big pointy-top hex plate with a glowing violet
rim under the slots, the tray's glass box and, in landscape, the side panel. Seven bright tile
colours with numbers in the title font, a bobbing hand piece. Juice: drop puffs, merge slides and
pops, chain popups with increasing shake and pitch, a Supernova flash and burst cascade, falling-stone
bounce. Sounds: Kenney `sfx-casino` chip clicks and `sfx-impact` stone hits, `oga/junkala-sfx`
power-ups, explosions and alarms. No platform character. Since 1.1.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/hex-merge/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

**Menu** (`theme.ts`, `HEX_THEME`): Audiowide, long hex-capsule buttons (PLAY in the 6's pink) and
hex-tile knobs, a chain of little hexes round the screen with a supernova hex in each corner, the
how-to on a dark honeycomb card with the seven piece colours along its top, and a flower of hexes
(1 to 6 round a bursting 7) behind the logo; the pause and result screens wear it too. Behind the menu
the real board plays itself (`main.ts` `menuDecor`): a bot drops the hand piece every 0.9 s where it
merges or builds towards a merge, merges chain up and 7s go supernova as in play (no stones or bombs);
it opens mid-game and clears the board when few hexes are left. The backdrop shows the board only
(`room` with `panel` off): no tray, MAX chip or side panel in either orientation, so nothing beside
the logo and PLAY reads as menu content.

## Open questions and issues

None found.
