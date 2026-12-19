---
slug: water-sort
title: { en: Water Sort, tr: Su Sıralama }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: A level's clock runs out, or no useful pour is left after both helps (undos and the extra tube) are spent.
won_flag: never
levels: endless generated levels; 10 colours from level 14, the clock stops shrinking at level 20
session: 5–15 min (53 s for level 1 up to about 110 s a level; most runs end between levels 8 and 16)
score: Per cleared level (100 + 50 × level + 5 per second left + 30 per move under par) × multiplier (up to ×5 for clean clears).
issues: 0
---

# Water Sort — game design document

## Pitch

A pouring puzzle against the clock: pour coloured water between glass tubes until every tube holds four
layers of one colour. Each colour also carries a white symbol, so it can be solved by shape alone.

## Goal

Clear level after level before the clock runs out; clean clears (no undo, no extra tube) build a score
multiplier. The run is endless; the aim is a high score.

## Core loop

1. A new set of tubes appears with the level's clock, PAR and multiplier on the HUD.
2. Lift a tube, pour it onto a matching top or into an empty tube.
3. A tube with four layers of one colour is corked.
4. All sorted → LEVEL CLEAR with bonuses → next level with one more colour every second level.

## Controls

- **Touch / mouse:** tap a tube to lift it, tap another to pour; tap empty space to put it back. Two
  round buttons, an undo arrow and a tube with a plus, each with a chip of how many are left: under the
  tubes in portrait, in the side panel in landscape (`games/water-sort/PlayScene.ts:76-90`).
- **Keyboard:** arrows / WASD move a yellow frame between tubes, Space / Enter lift and pour, Z / U /
  Backspace undo, X / T add the extra tube (`PlayScene.ts:92-108`); the keys show once at the start
  (`PlayScene.ts:82`) and in the menu's how-to. Esc / P pause.
- **Gamepad:** house mapping (D-pad frame, A pours, B = X adds the tube).

## Rules and mechanics

From `games/water-sort/logic.ts`:

- Tubes hold 4 layers (`CAP`). A pour moves the whole single-colour run from the top of the source, as
  much as fits, onto an empty tube or a matching top (`logic.ts:22-36`).
- **Levels** (`logic.ts:121-123`): `min(10, 3 + floor(level / 2))` colours (3 on level 1, 10 from level 14)
  plus 2 empty tubes.
- **Generation** (`logic.ts:130-148`): shuffle the layers into the tubes; reject starts with a run of 3+ on
  top or fewer than 1.5 × colours required pours; accept the first a DFS solver (60 000-node budget)
  solves. After 40 failed tries a reverse-pour scramble of the solved state is used, which is always
  solvable.
- **Par** = `ceil(lower bound × 1.3) + 2` pours (`PlayScene.ts:120`).
- **Clock** = `colours × max(8, 13 − 0.25 × level) + 15` s (`PlayScene.ts:121`): 53 s on level 1, about
  110 s on level 14, 95 s from level 20. Under 10 s it ticks and shows HURRY UP!.
- **Helps per level:** 3 undos and 1 extra empty tube; both refill every level (`PlayScene.ts:118`).
- **Stuck** (`PlayScene.ts:337-345`): when no useful pour exists, the game prompts "No moves left! Undo or
  add a tube." while a help is left; with none left the run ends.

## How a round ends

Both endings go through `fail()` → `games/water-sort/PlayScene.ts:463` `endGame({ title, delay: 1100 })`,
`win` false:

- **Time up:** `PlayScene.ts:500-503` — the level's clock reaches 0; title **TIME'S UP! / SÜRE BİTTİ!**.
- **Stuck:** `PlayScene.ts:344` — no useful pour, no undos left and the extra tube used; title **STUCK! /
  SIKIŞTIN!**.
- **Win:** none; a solved level leads to the next (`levelClear`, `PlayScene.ts:415-454`).
- **Other:** pause menu RETRY / MENU.
- **Ads:** no `ads` option in `games/water-sort/main.ts`.

## Progression and difficulty

One more colour every second level up to 10 (12 tubes) at level 14; the time per colour shrinks from
12.75 s to 8 s by level 20, after which levels stay the same size and length. Every level is solvable at
the start. No Easy mode; nothing carries between runs except the best score.

## Scoring and records

Per cleared level (`PlayScene.ts:415-424`): `(100 + 50 × level + 5 × seconds left + 30 × max(0, par −
moves)) × multiplier`. The multiplier rises by one (to ×5) after a clean clear (no undo, no extra tube)
and drops to ×1 after a helped one. The run total is the GHA_END score and the best; higher is better.

## Modes

Solo only.

## Content

Generated levels (`logic.ts`, no Phaser, testable in node); tubes, liquid and symbols drawn in `art.ts`;
the room, racks, layout and the pour shared by play and the menu in `board.ts`.

## Session length

Levels 1–6 take 30–60 s each; from level 10 a level uses most of its 90–110 s. Most players run out of
time or helps between levels 8 and 16: 5–15 minutes.

## Presentation

2D, modern style, adaptive (`board.ts` `layout()`): portrait 720 × 1280 has the readouts across the top
(moves · par · multiplier, the time bar), the tubes in one or two rows in the middle and the helps at the
bottom; landscape 1280 × 720 has the tubes on the left (one row up to seven) and a frosted glass side
panel on the right with the readouts, the helps and the hints. Gradient backdrop with rising bubbles,
glass tubes standing in wooden racks, a pouring stream with a splash, corks popping on finished tubes,
bursts and shake on clears, a red flash and tilting tubes on a loss, a time bar chip. Sounds from
`oga/junkala-sfx` and Kenney interface drops. No platform character. Since 1.1.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/water-sort/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

**Menu.** The game's own theme (`theme.ts`): Grandstander, glass vials of coloured water for buttons
(PLAY cyan, the others pink), round flasks for knobs, a glass pipe of coloured water round the screen
with bubbling orbs in the corners, a frosted glass card with a tube of four colours, and a tube pouring
into another as the logo's emblem. Behind it the real bench sorts itself (`main.ts` `menuDecor`): a five
or six colour level opens a third solved and the solver's next pour plays every second; a sorted bench
deals a new level. The pause and result screens wear the same theme.

## Open questions and issues

None found.
