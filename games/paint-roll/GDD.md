---
slug: paint-roll
title: { en: Paint Roll, tr: Boya Yuvarla }
engine: phaser
orientation: adaptive
structure: puzzle-set
modes: [solo]
win: Clear a set of five levels (or level 60).
ends_when: The fifth level of the set is cleared (SET COMPLETE!) or level 60 is cleared (ALL PAINTED!); there is no loss.
won_flag: always
levels: 60 generated levels, played in sets of 5
session: 3–8 min (five levels of 30–90 s each)
score: Per cleared level 100 per star + 20 x level number + 2 per second left on the bonus clock, summed over the set.
issues: 0
---

# Paint Roll — game design document

## Pitch

A sliding maze puzzle: the paint ball rolls until it hits a wall and colours every tile it crosses.
Plan the order of rolls so every floor tile gets painted, ideally within par for three stars.

## Goal

Within a round: clear five levels in a row (a SET) for the highest total. Over many rounds: unlock
all 60 levels, collect 180 stars and raise the best score.

## Core loop

1. Pick a level on CHOOSE LEVEL (inside the Play scene, after PLAY).
2. Roll the ball up, down, left or right; it slides to the next wall, painting its path.
3. Undo or restart freely until every floor tile is painted.
4. LEVEL CLEAR! panel with stars and points; the next level follows until the set has five.

## Controls

- **Touch:** a floating stick anywhere on the screen; a flick rolls the ball (`PlayScene.ts:93`).
  Three house-icon buttons (`TouchFace`, `PlayScene.ts:240-258`): UNDO (curved arrow), RESTART
  (the house's `restart` icon, an arrow round a play triangle) and LEVELS (map), in a row under
  the maze in portrait and a column right of it in landscape; mouse clicks work on them too. Tapping a level tile on the select screen starts it.
- **Keyboard** (`PlayScene.ts:289-313`): arrows or WASD roll; Z or Backspace undo; R or X restart;
  L opens the level list. On the select screen the arrows move the focus (±1, and ±4 rows in
  portrait or ±5 in landscape) and Enter, Space or Z start the level. Esc or P pauses. The keys are
  listed in the definition's `keyHelp` (`main.ts:30`: the menu's HOW TO PLAY card and the pause
  strip) and shown once per run when the first level opens (`showKeyHelp`, `PlayScene.ts:232`).
- **Gamepad:** the house mapping (d-pad rolls, A starts a level on the select screen).

## Rules and mechanics

- **Maze size** (`logic.ts:37-39`): interior `min(9, 4 + ceil(level / 3))` wide and
  `min(12, 5 + floor(level / 2))` tall before cropping; level 1 is 5 x 5, the maximum 9 x 12 is
  reached at level 14 (9 wide from level 13, 12 tall from level 14).
- **Generation** (`logic.ts:54-141`): each level is seeded by its number, so it is the same maze
  every time. A random walk of slides carves 50–64% of the interior from a random start, locking the
  stop cells so the walk replays exactly (at most 14 + 2 x level slides). The walk is replayed to
  verify it paints everything, and par is the shorter of the walk and a breadth-first solver's
  optimum (capped at 40,000 states, `logic.ts:159`). Every level is solvable.
- **Rolling:** the ball cannot stop mid-corridor; a roll with no free cell does nothing. Rolls made
  while sliding are queued.
- **Undo:** unlimited, restores position, paint and move count (`PlayScene.ts:374-386`).
  **Restart:** back to the start with 0 moves, but the bonus clock keeps running
  (`PlayScene.ts:388-401`).
- **Bonus clock** (`PlayScene.ts:222`): `20 + 0.6 x floor tiles + 2.5 x par` seconds; it only
  lowers the time bonus and never ends the level.
- **Stars** (`PlayScene.ts:406`): 3 at or under par, 2 up to `max(1, ceil(par / 4))` over par, 1
  otherwise. The best stars per level and the highest unlocked level are saved
  (`paint-roll:stars`, `paint-roll:max`).
- **Set:** five cleared levels; pips in a HUD chip fill one per clear. LEVELS mid-set keeps the set
  and the score; the next level picked continues it.

## How a round ends

Both ends are in `levelClear()`, 2.1 s after the clear panel (`PlayScene.ts:440-446`):

- **Win, last level:** clearing level 60 calls `endGame({ win: true, title: t('allClear') })` at
  `PlayScene.ts:445`. Title: ALL PAINTED! (HEPSİ BOYANDI!).
- **Win, set done:** the fifth clear of the set calls `endGame({ win: true, title: t('setDone') })`
  at `PlayScene.ts:446`. Title: SET COMPLETE! (SERİ TAMAM!).
- **Loss:** none; the bonus clock cannot fail a level.
- **Other:** leaving through the pause menu ends the run without a result screen or GHA_END; the
  stars and unlocks already earned are saved.

Every finished round is a win, reachable by any player who completes five puzzles. No rewarded ads:
the definition (`main.ts:9`) has no `ads`.

## Progression and difficulty

Mazes grow with the level number (wider every 3 levels, taller every 2, full size from level 14) and the
generator allows longer walks (14 + 2 x level slides), so par rises from a handful of rolls to well
over 20. Levels unlock one at a time by clearing the previous one. No difficulty option. Saved across
sessions: highest unlocked level, best stars per level, best score.

## Scoring and records

Per cleared level (`PlayScene.ts:406-408`): `stars x 100 + level x 20 + ceil(seconds left) x 2`.
The round score is the sum over the set (higher is better), sent in GHA_END and kept as the best. A
set started at a high level scores more than one on the first mazes.

## Modes

Solo only.

## Content

60 procedurally generated, seeded levels (`logic.ts`), 20 per page on the select screen (4 x 5
in portrait, 5 x 4 in landscape); paint colours cycle through the palette in `symbols.ts`.

## Session length

About 3–8 minutes: five levels, each 30–90 s for an average player (early mazes take seconds, late
ones a few minutes with undos).

## Presentation

2D, modern style, **adaptive**: landscape 1280 x 720 on desktops and tablets, portrait 720 x 1280
on phones. Purple maze walls, a white ball with a coloured trail, tiles that pop in paint colour, a
ripple across the board, burst, flash and shake on a clear, stars that pop with rising notes. Sounds
from Junkala's OGA effects, icons from Kenney. Does not use the platform character.

- **Layout** (`board.ts:20-26`): in portrait the maze fills a 660 x 880 area under three HUD rows
  (moves and par, the set's pips, the bonus clock) with the buttons in a row below; in landscape a
  940 x 552 area under two HUD rows (moves and par, the bonus clock in the middle, the set) with the
  buttons in a column on the right. A maze taller than it is wide lies on its side in landscape when
  that gives it bigger cells (`fitLevel`, `board.ts:48`; `transpose`, `board.ts:34`): the mirror
  image over the diagonal, so the same tiles, the same moves and the same par. The cell size is
  `min(92, area / maze)` px, so a full 11 x 14 maze gets 60 px cells in portrait and 50 px on its
  side in landscape.
- **Drawing** (`board.ts`, `MazeView`): the maze, paint tiles, ball and trail, shared by the Play
  scene and the menu backdrop.
- **Menu theme** (`theme.ts`): a painter's maze in the game's own violet wall blocks and six paints.
  Rubik Wet Paint (dripping paint, covers Turkish) for the logo, labels, the CHOOSE LEVEL heading, the
  level banner and the LEVEL CLEAR! card. Buttons are glossy paint tiles with paint running off their
  foot; round knobs are the game's ball; a row of wall blocks with paint-splash corners runs round
  the screen; the how-to, pause, result and level-clear cards are a stretch of floor framed in wall
  blocks with a six-colour painted lane along the foot; the emblem is a small painted maze with the
  ball rolling out of it.
- **Live backdrop** (`demo.ts`): the real game rolling itself behind the menu: real generated
  levels 9 to 24 laid out where play puts them, a bot that follows each level's solution slide by
  slide and now and then rolls a wrong way and undoes it, a clear wave, then the next level. It opens
  mid-way through level 9; no HUD, score, sound or platform calls.

Since 1.1.3 the game opens with its own boot intro (`intro.ts`): a small maze of the violet wall blocks: the white ball pops in and rolls slide after slide to the walls, painting every tile yellow, the clear wave bulges through the finished maze and six-colour paint splashes fly, then the logo lands.

## Open questions and issues

None found.
