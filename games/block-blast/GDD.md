---
slug: block-blast
title: { en: Block Burst, tr: Blok Patlaması }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: None of the pieces left in the tray fits anywhere on the board.
won_flag: never
levels: endless
session: 5–10 min (roughly 60–150 placements at a few seconds each, no clock)
score: 1 per placed block, 100/300/600/1000 for 1–4 lines at once times the combo, 1000 for emptying the board.
issues: 0
---

# Block Burst — game design document

## Pitch

A calm block-fitting puzzle: drop three pieces onto an 8x8 board, fill rows and columns to make them
burst, and keep going until nothing fits. No gravity, no timer; the only pressure is space.

## Goal

Score as many points as possible before the board jams. Over many rounds: beat the best score.

## Core loop

1. Three pieces are dealt into the tray.
2. Drag one onto the board; full rows and columns burst.
3. When all three are placed, a new set of three is dealt.
4. Repeat until none of the pieces still in the tray fits.

## Controls

- **Touch / mouse:** press a piece in the tray, drag it over the board (a mouse holds it by its middle;
  on touch it floats above the finger, by at most 70 px and only as far as still reaches the bottom
  row: 24 px in landscape, `PlayScene.ts:154`; a ghost shows where it lands and the lines it would
  complete light up), lift to place. A drop on
  occupied or off-board squares slides the piece back to the tray.
- **Keyboard:** X, Shift or Tab cycles the selected tray piece (`PlayScene.ts:170`), arrows or WASD
  move it over the board, Space, Enter or Z places it (`PlayScene.ts:184`). Esc or P pauses. The keys
  are listed as key caps (`keyHelp` in `main.ts`) in the menu's HOW TO PLAY, on the pause screen and
  once at the first round on desktop (`showKeyHelp`).
- **Gamepad:** the house mapping (A = Space places, the d-pad moves).

## Rules and mechanics

- **Board:** 8 x 8 cells of 78 px in portrait, 70 px in landscape (`board.ts` `layout()`). A cell is empty or holds one block.
- **Pieces** (`logic.ts:32-46`): one block; bars of 2, 3, 4 and 5 (both directions); 2x2 and
  3x3 squares; 2x3 and 3x2 slabs; small corners (3 blocks, four rotations); large corners (5 blocks,
  four rotations); T (four rotations); L (four rotations); S and Z (two rotations each). Each rotation
  is its own pool entry; pieces cannot be rotated by the player.
- **Piece weights:** each pool entry has an early and a late weight, blended by
  `k = min(1, (level − 1) / 6)` (`logic.ts:70`). Single blocks and 2-bars fall from weight 3 to 1;
  5-bars rise from 0.5 to 2, 3x3 squares from 0.4 to 1.6, large corners from 0.4 to 1.4, slabs from 0.6
  to 1.5. The blend is complete at level 7.
- **Dealing** (`PlayScene.ts:99-113`): a new set comes only when the tray is empty. The game draws up
  to 12 sets of three and keeps the first that contains at least one piece that fits somewhere.
- **Line clears:** after a placement every full row and column is cleared together (crossing lines
  share cells). Nothing falls afterwards.
- **Combo** (`PlayScene.ts:252-271`): each placement that clears a line adds 1 to the combo and
  resets the miss counter; the combo drops to 0 on the third placement in a row without a clear.
  COMBO xN is shown above the board from x2.
- **Dimming:** after every placement, tray pieces that fit nowhere are drawn at 35% alpha.

## How a round ends

- **Loss (the only end):** `checkStuck()` (`PlayScene.ts:299-317`) runs 50 ms after a placement
  (420 ms after a clear). When the tray still holds pieces and none of them fits anywhere, the board
  dims, NO ROOM LEFT! appears and `endGame({ delay: 1400 })` is called at `PlayScene.ts:316` without
  `win`, so the result screen shows the default GAME OVER.
- **Other:** quitting from the pause menu. There is no timer and no win condition: the game is
  endless and only ends in a loss. No rewarded ads: the definition (`main.ts:11`) has no `ads`.

## Progression and difficulty

The level is `1 + floor(score / 1500)` (`PlayScene.ts:273`) and is shown in the HUD level chip. The
only effect of the level is the piece mix: big pieces (5-bars, 3x3, large corners, slabs) become
about three to four times more common by level 7 (9,000 points) while single blocks and 2-bars get
three times rarer. The deal guarantees one piece that fits only per set, not that the set can be
fully placed. There is no difficulty menu and nothing carries over between rounds except the best.

## Scoring and records

- 1 point per block placed (`PlayScene.ts:248`).
- Lines: `(100 x lines + 50 x lines x (lines − 1)) x combo`: 100, 300, 600, 1000 for 1–4 lines,
  times the current combo (`PlayScene.ts:256`). Callouts NICE!, GREAT!, AMAZING! for 1, 2, 3+ lines.
- Emptying the whole board: +1000, not multiplied (`PlayScene.ts:295`).

The final score (higher is better) is sent in GHA_END and kept as the local best.

## Modes

Solo only.

## Content

One 8x8 board and a pool of 33 piece entries (counting rotations) defined in `logic.ts:32-46`.
Block art from Kenney puzzle2 (six colours), backdrop drawn in code (`art.ts`).

## Session length

About 5–10 minutes. With no clock, the round length is set by the player's thinking time; an average
player places roughly 60–150 pieces (score in the low thousands, levels 2–5) at a few seconds each.

## Presentation

2D, modern style, adaptive (`game.json` `"orientation": "adaptive"`, layouts in `board.ts` `layout()`):
- **Portrait 720×1280 (phones):** the board at the top, the tray of three slots in a row under it.
- **Landscape 1280×720 (desktops, tablets):** the board on the left, the tray as a column of three
  slots on the right; the combo badge above the board in both.

Kenney puzzle2 block tiles on a dark violet backdrop with a frosted-glass board (`board.ts`
`BlastView`, `art.ts`) and a few big blocks drifting behind. Placement rings, light beams along cleared lines, particle bursts, small screen shakes,
glass-pill banners and a green flash on a board wipe. Sounds from Junkala's OGA effects (landings,
power-ups, fanfares). Does not use the platform character.

**Menu** (`theme.ts`, `BLAST_THEME`): Bungee, buttons drawn as the game's bevelled blocks (PLAY a
green block), a row of little blocks in the six colours round the screen with an L piece in each
corner, the how-to on a frosted glass card, and a little board with a full row blasting in a beam
behind the logo; the pause and result screens wear it too. Behind the menu the real board plays itself
(`main.ts` `menuDecor`): a bot (`logic.ts` `botPick`) deals itself three pieces and drops one every
0.8 s where it clears the most lines, else where it packs tightest; it opens mid-game and starts over
when nothing fits. The backdrop shows the board only (`BlastView` with `panel` off): no tray or slots,
so nothing beside the logo and PLAY reads as menu content.

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/block-blast/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
