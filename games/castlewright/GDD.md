---
slug: castlewright
title: { en: Castlewright, tr: Kale Mimarı }
engine: phaser-3d
orientation: adaptive
structure: campaign
modes: [solo]
win: Build all ten islands in one run that set sail from island 1.
ends_when: The tenth island is built (a win from island 1, a banked score from a later start), or an island runs out of pieces or places before its target.
won_flag: sometimes
levels: 10 hand-drawn islands
session: 20–35 min for a full run, 2–3 min per island (15–35 placements at a few seconds each)
score: Per built island 10 per castle point, 25 per piece left over and 50 per star, summed over the run.
issues: 2
---

# Castlewright — game design document

## Pitch

A calm 3D castle-building puzzle: place walls, towers, gates, a keep, cottages, bridges and
banners from a short deck on a small island, score by what stands next to what, and close rings
of wall into golden courtyards to reach the island's target before the deck runs out.

## Goal

In one island: reach the target castle score with as many pieces left over as possible (stars).
In one run: build every island from the one you set sail from to the tenth. Over many runs: a
higher run total, three stars on every island (kept per island in `meta.ts`).

## Core loop

Pick one of the three pieces in the tray → point at a cell and read the live preview (the piece's
own points, the change to each neighbour, the courtyard it would close, the new total) → place →
the tray refills from the deck → close a ring for a courtyard → reach the target → the clear card
→ the next island.

## Controls

- **Mouse:** click a tray tile to pick; the pointer over the island moves the ghost; click places.
- **Touch:** tap a tray tile; the first tap on a cell shows the ghost and its points, a second tap
  on the same cell places it; or keep the finger on the island, slide the ghost and lift to place
  (`PlayScene.ts:297-316`). Round buttons (TouchFace, house icons): turn left / right
  (`left`, `right`), undo (`undo`, with a count badge) and the piece guide (`tasks`).
- **Keyboard:** 1 / 2 / 3 pick a piece, Tab (or J) the next playable one, arrows / WASD move the
  cursor, Space / Enter place, Q / E turn the view 90°, Z (Backspace, L) undo, C (K) the piece
  guide, Esc pause (`PlayScene.ts:318-340`). `keyHelp` in `main.ts`, `showKeyHelp` on the first play.
- **Gamepad:** the core mapping, which lands on the keys above: D-pad moves the cursor, A places,
  X the next piece, Y the piece guide, LB / RB turn the view, LT / RT undo, Start pauses.

## Rules and mechanics

Rules in `rules.ts` (class `Island`), numbers in `defs.ts` (`RULE`).

- **Ground:** grass, hills, trees and water; rocks are cliffs that block like a wall. Trees and
  rocks cannot be built on.
- **Pieces and legal cells:** wall on grass; tower on grass or a hill, or on a tower below level 3
  (adds a level); gate on grass with ring pieces or rocks on both sides along x or z; keep and
  cottage on grass or a hill; bridge on water only; banner on a tower without one.
- **Scoring (`RULE`):**
  - wall: +1 per linked neighbour (wall, tower, gate, bridge);
  - tower: +3 per linked neighbour, +2 on a ring corner, −3 per neighbouring tower, +4 per extra
    level (max 3), +2 on a hill;
  - gate: 8, +4 when it opens into a courtyard;
  - keep: 3, +2 per tower and +1 per wall or gate in the 5×5 square round it, +6 inside a
    courtyard, +2 on a hill;
  - cottage: 1, +2 per neighbouring cottage, +2 beside the keep, +3 inside a courtyard;
  - bridge: 2, +2 per linked neighbour;
  - banner: 4, +1 per tower on the island, +1 per extra level of its tower.
- **Courtyards:** a flood fill (8-neighbour) from the island's border through every non-barrier
  cell; cells it cannot reach are enclosed. Each enclosed cell is worth 6, each separate enclosed
  region another 8 (`Island.total`, `rules.ts:257`). Closing one fires the courtyard banner
  ("COURTYARD!" / "AVLU TAMAM!", "FIRST COURTYARD!" the first time), bell, flash, particles, and the
  builder (the player's Mini Character) walks over and cheers.
- **Discards:** when no tray piece fits anywhere, the first is set aside and a new one is drawn
  while the deck lasts (`rules.ts:351-361`).
- **Undo:** one per island on Normal, three on Easy: the last placement and the tray / deck are
  restored (`rules.ts:388`).
- **Deck:** a seeded shuffle; the first tray always holds a wall and no banner comes in the first
  four pieces.

## How a round ends

A round is the run: the islands from the one chosen on the chart to island 10.

- **Island built (continues the run):** the castle score reaches the target (`rules.ts:339-344`);
  "TARGET REACHED!", then the clear card after 2.6 s (`PlayScene.ts:616`, `finishIsland`
  `PlayScene.ts:569`). CONTINUE starts the next island.
- **Win:** the clear card of island 10 in a run that started on island 1; COMPLETE ends it with
  `endGame({ win: true, title: "THE KINGDOM STANDS!" })` (`PlayScene.ts:593`).
- **Banked finish:** the same after a run that started on a later island:
  `endGame({ banked: true, title: "FINAL ISLAND BUILT!" })` (`PlayScene.ts:593`), not a win.
- **Loss, out of pieces:** every piece is placed and the target is not reached (`rules.ts:360`);
  "OUT OF PIECES", `endGame` after 1.7 s (`PlayScene.lose`, `PlayScene.ts:556-566`).
- **Loss, no place left:** pieces remain but none of them fits anywhere and the deck is empty
  (`rules.ts:354`); "NO PLACE LEFT", same path.
- **Other:** leaving through the pause menu (MENU) or RETRY (the core's pause).

No continue is offered (no `ads` option); the core's interstitials only.

## Progression and difficulty

- Ten islands (`defs.ts` `ISLANDS`): 7×7 (1–2), 8×8 (3–4), 9×9 (5–7), 10×10 (8–10); a new piece on
  each of islands 1–6 (wall + tower, cottage, gate, keep, bridge, banner), more rocks, water and
  hills later. Targets 56, 78, 100, 135, 165, 200, 215, 240, 250, 275; decks 13 to 35 pieces.
- Star thresholds (pieces left over for 2 / 3 stars): [1, 2], [2, 4], [1, 3], [2, 4], then [3, 5].
- Building an island unlocks the next on the chart; a run may start on any unlocked island
  (`meta.ts`, saved progress and per-island best stars and score).
- **Easy / Normal** (`TUNING`): targets ×0.85, two extra ring pieces (wall, tower) per deck, three
  undos instead of one.
- The first island opens a skippable three-step tutorial (the coach); a hint suggests a ring when
  no courtyard is closed by the fifth piece of islands 1–2.

## Scoring and records

Per built island: castle points × 10 + pieces left × 25 + stars × 50 (`SCORE`,
`PlayScene.ts:576`), added to the run score; the run total is the score sent to ayvago.com, higher
is better. The castle score stops at the clear, so the run total has a finite maximum.

## Modes

Solo only.

## Content

Ten hand-drawn island maps in `defs.ts` (`.` grass, `h` hill, `T`/`t` tree, `R` rock, `~` water),
each with its deck, target, stars and sky (dawn to dusk).

## Session length

The bot balance check (`balance.ts`) places 15–35 pieces per island; a person takes a few seconds
per piece with the preview, about 2–3 minutes an island and 20–35 minutes for all ten.

Balance (`npx tsx games/castlewright/balance.ts 60`, Normal / Easy clear rates): the ring-planning
autopilot clears 97–100% of every island on both (all ten in one run 96.7%), leaving 1–7 pieces
(Normal) and 1–10 (Easy); the greedy player with no plan clears 0–73% on Normal and 12–100% on
Easy; random play never clears.

## Presentation

3D through `@core/three`: Kenney Castle Kit (walls auto-tiled into corners and T-junctions,
towers stacked from drums, gate arch, keep, flags, bridge, rocks, trees), Kenney Fantasy Town Kit
(cottage walls, roofs and chimneys), Kenney Mini Characters (the player's builder and villagers). Modern
style, `CASTLE_THEME` (MedievalSharp, royal enamel and sandstone, parchment cards, masonry frame
with turret corners, enamel HUD chips). Sounds from Junkala's retro effects and Kenney packs,
the core's music and the epic jingles.

## Open questions and issues

1. The autopilot often closes its first ring with its last pieces on islands 1 and 3, so a
   strong player there earns one or two stars more often than three (`defs.ts` stars).
2. The greedy player clears island 3 on Easy only about half the time: courtyards are needed
   from the third island on, even on Easy.
