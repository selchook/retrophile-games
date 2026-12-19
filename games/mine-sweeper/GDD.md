---
slug: mine-sweeper
title: { en: Mine Sweeper, tr: Mayın Tarlası }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The countdown of the current field reaches zero (time drains normally and 15 s per mine hit).
won_flag: never
levels: endless (generated fields, 3 difficulty sizes)
session: 4–10 min (fields of 3–5 min on the clock; most runs clear 1–3 fields)
score: 5 × mult per opened square, −25 × mult per mine hit, 250 × mult × field + 2 × mult per second left per cleared field.
issues: 0
---

# Mine Sweeper — game design document

## Pitch

Classic Minesweeper against a countdown: read the numbers, flag the mines, open every safe square.
A mine does not end the run, it costs 15 seconds; the run ends when the clock hits zero.

## Goal

Clear field after field before the clock runs out. Each field has more mines and less time. Over many
rounds: a higher best score (one leaderboard for all difficulties) and a local best clear time for
every field layout (board size and mine count).

## Core loop

1. Choose EASY, MEDIUM or HARD on the in-scene difficulty screen.
2. First tap: mines are laid around it (never on or next to it) and the clock starts.
3. Deduce, flag, open; chord satisfied numbers to open many squares at once.
4. Field clear: bonus, "FIELD CLEAR!" band for 2.2 s, next field with more mines and less time.
5. Repeat until TIME'S UP.

## Controls

- **Touch:** tap opens a square; hold 380 ms plants or lifts a flag; dragging more than 36 px cancels
  the press. A round DIG / FLAG button (`TouchFace`: a pixel shovel on indigo, a pixel flag on red;
  under the field in portrait, in the side column in landscape) turns taps into flags (`toggleMode()`,
  `PlayScene.ts:292`).
- **Mouse:** left-click opens, right-click flags (context menu disabled).
- **Keyboard:** difficulty screen: 1 / 2 / 3, or the arrows / WASD and Space / Enter / Z. Field: arrows
  or WASD move a cursor the way the arrow points on screen (wrapping at the edges), Space / Enter / Z
  open, X / F flag, M / Tab toggle the mode. Esc or P pauses. The keys are listed in `keyHelp`
  (`main.ts:120`): the menu's HOW TO PLAY box, the pause strip, and once per browser when the first
  field starts (`showKeyHelp`, `PlayScene.ts:164`).
- Opening an already open number "chords" it (opens all unflagged neighbours when the flag count
  matches).

## Rules and mechanics

- **Difficulties** (`DIFFS`, `PlayScene.ts:11-15`):
  - EASY 8 × 10, 10 mines, 3:00, multiplier 1, +1 mine per field.
  - MEDIUM 8 × 12, 16 mines, 4:00, multiplier 2, +2 mines per field.
  - HARD 8 × 12, 22 mines, 5:00, multiplier 3, +2 mines per field.
- **Field n** (`buildBoard()`, `PlayScene.ts:174-175`): mines `min(floor(cells × 0.3), base + (n − 1) ×
  grow)`; time `max(55 % of base, base − 10 × (n − 1))` s.
- **Safe first tap:** mines are placed on the first reveal, excluding that square and its 8
  neighbours (`seed()`, `PlayScene.ts:208`). The clock only runs after this and while the field is in
  play.
- **Flood fill:** a zero opens its area outward with a staggered animation.
- **Mine hit** (`explode()`, `PlayScene.ts:371`): the square stays open and marked, −15 s
  (`PENALTY`), −25 × mult points, 0.9 s stun in which no square can be opened. A blown mine counts as a
  flag for chording and for the mine counter.
- **Wrong chord:** a chord with a wrong flag sets off the hidden mine (same penalty).
- **Field clear:** every non-mine square open (`checkWin()`, `PlayScene.ts:392`); remaining mines are
  flagged automatically. The clear band shows the clear time and either NEW BEST TIME! or the
  standing record for this field's layout (`PlayScene.ts:402-421`).
- HUD: field number in the centre slot, a clock chip (red in the last 10 s, ticking) and a mines-left
  chip (mines − flags − blown): the second HUD row in portrait, the top of the side column in
  landscape.

## How a round ends

- **Loss, time up:** the clock reaches zero in `updateGame()` (`PlayScene.ts:459`) or a mine penalty
  takes it to zero (`PlayScene.ts:388`). Both call `timeUp()`, which detonates every remaining mine
  and calls `endGame({ delay, title: t('timeUp') })` at `games/mine-sweeper/PlayScene.ts:443`. No `win`;
  the result screen shows **TIME'S UP!** / **SÜRE BİTTİ!**.
- **Win:** none. A cleared field always leads to the next one (`PlayScene.ts:425-426`); `win: true` is
  never passed. Hitting a mine is never fatal on its own.
- **Other:** Retry / Menu from the pause overlay abandon the run without GHA_END. Before the first tap
  of a field the clock is stopped, so a player who never taps never ends the round.
- **Ads:** `main.ts` has no `ads` block: no continue, no 2× reward.

## Progression and difficulty

- Mines rise per field until the 30 % density cap: EASY 24 mines at field 15, MEDIUM 28 at field 7,
  HARD 28 at field 4. Time falls 10 s per field to its floor: EASY 1:39 from field 10, MEDIUM 2:12
  from field 12, HARD 2:45 from field 15. After that every field is the same difficulty.
- The difficulty is chosen in the Play scene every run (it is not remembered). There is no core
  Easy / Normal switch.
- Saved across runs: the best score and, locally, a best clear time per field layout
  (`ms-best-<cols>x<rows>-<mines>`, `bestKey()`, `PlayScene.ts:23-25`), so a field with more mines
  never competes with an easier one. Fields of the same layout share a record whichever difficulty
  dealt them (MEDIUM's field 4 and HARD's field 1 are both 8 × 12 with 22 mines). The difficulty
  screen shows the record of each difficulty's first field (`PlayScene.ts:136`). Saves from before
  1.0.1 kept one time per difficulty (`ms-best-0..2`); field 1 nearly always set it, so it moves to
  that difficulty's first-field record if that is still empty (`migrateBestTimes()`,
  `PlayScene.ts:31-39`). The record key always uses the rules' size (8 × 10, 8 × 12), so the
  landscape layout, which shows the field on its side, shares the same records.
- Boards are random, not "no-guess" boards; late fields can require guesses, softened by the
  time-only mine penalty.

## Scoring and records

- Opened square: 5 × mult (flood fills score every square they open).
- Mine hit: −25 × mult (score floors at 0).
- Field clear: `250 × mult × field + 2 × mult × floor(seconds left)` (`PlayScene.ts:411`).
- The running total is the score in GHA_END and the best; higher is better. All three difficulties
  share one leaderboard; HARD's ×3 multiplier makes it the score difficulty.

## Modes

Solo only. EASY / MEDIUM / HARD are picked in the Play scene.

## Content

Generated minefields on three board sizes; no handcrafted content.

## Session length

About 4–10 minutes. Clearing an EASY field takes a typical player 1–2 minutes of its 3:00, so a run
lasts several fields; on HARD a typical player clears 1–2 fields of 3–5 minutes each. A run ends only
by the clock, so its length is bounded by the field times plus penalties.

## Presentation

Since 1.1.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/mine-sweeper/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

2D retro look (genre `retro`: Press Start 2P and Pixelify Sans). The field is drawn by `MineView`
(`board.ts:126`), shared by the Play scene and the menu: procedurally drawn indigo covers, dark opened
floor, numbers in Press Start 2P with classic per-number colours, a pixel flag and the pixel mine of
the logo's emblem, a Kenney onebit hourglass and bomb on the HUD chips. Juice: covers pop in
diagonally, flood fills ripple with small bursts, flags bounce in, mines shake the screen and flash
red, field clears fire confetti bursts, time up detonates every unflagged mine in sequence and shows
the flagged ones on green, defused squares. Sounds from `oga/junkala-sfx`. No platform character.

**Orientation:** adaptive (`layout()`, `board.ts:42`). Portrait 720 × 1280: the field under the HUD
(8 columns of 78–80 px squares), the DIG / FLAG button bottom right. Landscape 1280 × 720: the same field
laid on its side (10 or 12 columns × 8 rows of 75 or 69 px squares; the rules, neighbours and records
are unchanged) on the left, a side column with the clock and mines-left chips and the DIG / FLAG
button on the right. The difficulty screen is a column of three buttons in portrait and a row of three
in landscape; each shows the field size as it will appear, its mines and the best time.

**Menu:** its own theme (`theme.ts`, `SWEEPER_THEME`): "the classic field at night", indigo bevelled
covers, a mine-red primary button, gold trim, the Press Start 2P title, a 3 × 3 emblem (numbers, a
mine, a flag), a border of covers and opened squares with a red mine at each corner, and themed pause
and result cards. The live backdrop (`sweeperDecor()`, `main.ts:15`) is a real MEDIUM field (8 × 12,
16 mines) sweeping itself where the Play scene draws it: it opens mid-game, flags squares the numbers
prove are mines, opens the squares a full number clears, otherwise opens a safe square at the edge of
the open ground; a cleared field gets its last flags and a new one is dealt. The DIG / FLAG button
is left out of the menu: beside PLAY it would read as a menu button.

## Open questions and issues

None found.
