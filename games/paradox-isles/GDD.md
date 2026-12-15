---
slug: paradox-isles
title: { en: Paradox Isles, tr: Paradoks Adaları }
engine: phaser
orientation: adaptive
structure: puzzle-set
modes: [solo]
win: Clear island 15 (Paradox Peak). END RUN on the island map banks the run's score with win = false.
ends_when: Clearing island 15, or pressing END RUN twice on the island map once the run has points; there is no loss.
won_flag: sometimes
levels: 15 hand-built islands in 3 chapters
session: 10–30 min per run (islands of 30 s–3 min; the whole set about 25 min for a first-time player)
score: Per island 400 + 50 per island index + 150 per gem + up to 400 for moves vs par (halved after a hint); each island counts once per run, at its best (a replay adds only what beats it); 21750 at most.
issues: 1
---

# Paradox Isles — game design document

## Pitch

A calm impossible-geometry puzzle game on floating sky islands: wherever two walkways line up on the
screen they are joined, so you turn cranks, slide pillars, press plates and carry keys until the
picture makes a path to the glowing pad.

## Goal

In one island: walk the hero from the start to the glowing goal pad, ideally picking up both gems
within the par move count. Over a run: clear islands (each opens the next) for points, finishing
with island 15, or bank the score earlier. Over many runs: three stars on every island (saved) and a
higher run score.

## Core loop

Look at the island → spot a seam where two tops meet on screen → move a mechanism to make (or
break) a join → walk across → collect gems → reach the pad → clear panel → next island.

## Controls

- **Touch / mouse:** tap a top and the hero walks the shortest joined path there (`PlayScene.ts:706`,
  `PlayScene.ts:721`); tap a crank knob to turn it one step; drag a pillar knob along its axis to
  slide it notch by notch (`PlayScene.ts:641-704`). A pillar knob sits on the middle of its handle
  block's side that shows the most, so it moves to the other side when a neighbour hides one. A crank knob reaches over the tops beside its
  block: a press nearer the centre of a standable top than the knob's centre walks
  (`PlayScene.ts:665`). Four round `TouchFace` buttons (icons map,
  restart, hint, undo; a column at the right in landscape, a row at the bottom in portrait,
  `PlayScene.ts:109`).
- **Keyboard:** arrows / WASD step along the iso diagonals (Up = up-right, Right = down-right,
  Down = down-left, Left = up-left, `PlayScene.ts:741-771`); Space / Enter uses the selected handle
  (turns a crank, grabs a pillar, then the arrows slide it and X lets go); Q / E / Tab pick another
  handle; Z / U / Backspace / J undo; R restart; H / K hint; M map. On the map the arrows pick an
  island, Enter / Space play it and E is END RUN. On the clear panel Enter / Space / N next,
  R replay, M map. Esc / P pause.
- **Gamepad:** the core mapping turns the pad into these keys: D-pad / left stick step (and pick an
  island on the map), A uses the selected handle (Space; Enter on the menu and result screens), B lets
  go of a pillar (X), X or RT undo (J / Z), Y hint (K), LB / RB pick a handle (Q / E; RB twice on the
  map is END RUN), Back opens the map (M), Start pauses (Esc). The game maps LT to R, restart
  (`gamepad: { lt: 'KeyR' }` in `main.ts`). `npm run test:gamepad` passes and `gamepad` is listed in
  `game.json` controls.

## Rules and mechanics

All rules are pure functions in `model.ts`; the scene only animates them.

- **Projection.** Blocks are unit cubes on an integer grid drawn in a 2:1 isometric view
  (`model.ts` `project`). The view axis is (1,1,1): a block at (x,y,z) covers screen cell
  (x−z, y−z), and nearer blocks (larger x+y+z) hide farther ones, half-cell by half-cell.
- **Standing and joins.** A top is standable when it is a walkable block with nothing on top and at
  least one half of its top visible. Two standable tops are joined when they sit in screen-adjacent
  cells and the halves on their shared edge both show their tops (`model.ts:240-300`). A join that
  is not a real same-height neighbour is a **visual join**: the hero crosses it as if it were flat
  ground and a seam sparkle marks it. Moving down-screen needs the next top to be at least as high;
  real stairs never join.
- **Cranks (rotors).** A handle turns a group of blocks 90° about x, y or z around a pivot, 2 or 4
  steps in a cycle. A flat z-turn carries the hero along; an x/y-turn (a toppling tower) is refused
  while the hero stands on it ("carried", `model.ts:419`). A turn that would overlap another block
  or the hero is refused ("blocked", `model.ts:429`).
- **Island turn.** On the Frost islands a compass handle turns the whole island (hero included) a
  quarter turn about z, which changes every visual join. Islands 14 and 15 open already turned half
  way round (`worldTurn({ start: 2 })`, `levels.ts`), the view in which the hero's start top is in
  plain sight; in their other views a nearer block can hide it.
- **Hidden hero.** When the view hides the top the hero stands on (only possible after an island
  turn), a soft white silhouette of the hero is drawn over the island, so the player still sees
  where he is (`island.ts`, `heroGhost`).
- **Pillars (sliders).** A group slides along one axis between a min and max notch; the hero rides
  it when standing on it.
- **Pressure plates.** A toggle plate flips a handle-less mechanism each time it is stepped on; a
  hold plate keeps it in its second position only while the hero stands there.
- **Keys and locks.** Walking onto a key picks it up; a lock block of the same colour opens (sinks
  away) as soon as the hero holding the key stands beside it, at its height or one below
  (`model.ts:394`). Checked after every step and every mechanism move.
- **Gems.** Two per island, collected by walking onto their top.
- **Undo / restart / hint.** Undo is unlimited and also takes back the move count; restart rebuilds
  the island; the hint solves from the current state and lights the next tiles or the handle to use
  (`PlayScene.ts:586`), halving that island's move bonus.
- **No fail state.** There are no hazards, timers or lives: a stuck player undoes, restarts or asks
  for a hint.

## How a round ends

- **Win, all isles restored:** clearing island 15 shows the clear panel with FINISH; the button,
  Enter or a 3.6 s timer call `finishRun()`, which calls
  `endGame({ win: true, title: t('winTitle') })` at `PlayScene.ts:577`. Title: ALL ISLES
  RESTORED! (TÜM ADALAR TAMAM!).
- **Banked, end run:** END RUN on the island map, pressed twice within 2.5 s (`mapui.ts:126-133`),
  calls `endGame({ banked: true, title: t('runBanked') })` at `PlayScene.ts:144`. Title: RUN BANKED
  (PUANLAR KAYDEDİLDİ). GHA_END sends `won: false`; the result screen is dressed like a win. It is
  refused with a toast until the run has scored (`mapui.ts:127`, `canEnd` at `PlayScene.ts:135`).
- **Loss:** none; the game has no fail state.
- **Continue:** no rewarded ads (`ads` is not set in `main.ts`).
- **Other:** quitting from the pause menu leaves without a result.

A win needs island 15 unlocked (every earlier island cleared at some point; progress is saved across
runs) and cleared in this run.

## Progression and difficulty

Islands unlock in order: an island opens once the one before it has been cleared in any run
(`progress.ts` `unlocked`). Stars are saved in the core storage (`paradox-isles:progress`). Each
chapter adds a mechanism and each island combines more of them:

| # | Island (EN / TR) | Chapter | New idea | Par |
|---|---|---|---|---|
| 1 | First Steps / İlk Adımlar | Meadow | walking, gems | 17 |
| 2 | Line of Sight / Göz Yanılması | Meadow | the visual join | 12 |
| 3 | Turning Bridge / Dönen Köprü | Meadow | z-crank | 17 |
| 4 | Toppling Tower / Devrilen Kule | Meadow | tipping a tower (y-crank) | 17 |
| 5 | Twin Cranks / İkiz Kollar | Meadow | two cranks, riding a bridge | 16 |
| 6 | Rising Pillar / Yükselen Sütun | Dunes | pillar | 12 |
| 7 | Sand Lift / Kum Asansörü | Dunes | a raised pillar top lines up far behind | 12 |
| 8 | Hidden Stair / Gizli Merdiven | Dunes | toggle plate | 15 |
| 9 | Hold Fast / Sıkı Bas | Dunes | hold plate swinging an arm | 14 |
| 10 | Dune Gate / Kumul Kapısı | Dunes | pillar, plate-raised bridge, 4-step crank | 23 |
| 11 | First Key / İlk Anahtar | Frost | key and lock | 16 |
| 12 | Frozen Lock / Donmuş Kilit | Frost | pillar + key | 20 |
| 13 | Turning Isle / Dönen Ada | Frost | whole-island turn | 12 |
| 14 | North Wind / Poyraz | Frost | turn + pillar | 17 |
| 15 | Paradox Peak / Paradoks Zirvesi | Frost | turn + pillar + key | 22 |

Par is the fewest steps and handle clicks that collect both gems and reach the pad, found by the
solver and stored with the level.

## Scoring and records

Per clear (`progress.ts:25`): island 400 + 50 × index (0-based), gems 150 each, moves
round(400 × min(1, par / moves)), halved when a hint was used on that attempt. Stars
(`progress.ts:34`): 1 for the clear, 2 with both gems, 3 with both gems within par and no hint.
The run score is the sum of each island's best result within the run (`RunScore`, `progress.ts:42`):
a replay adds only what beats the earlier result, so the score is finite: 21750 at most (every island
at full marks). Higher is better; it is the score sent in GHA_END.

## Modes

Solo only.

## Content

15 hand-built islands in `levels.ts`, built with the small builder in `builder.ts` (three chapter
palettes of Kenney isometric blocks). `npx tsx games/paradox-isles/check-levels.mjs` solves every island, checks every gem is reachable and that the stored par and
solution are current (`--write` refreshes them).

## Session length

A full set at par is 242 moves; with thinking, undos and animations a first-time player needs
roughly 25 minutes, a returning player 10 minutes. Single islands take 30 s to 3 min.

## Presentation

2D Phaser, modern style (Fredoka + Nunito). Kenney isometric blocks (voxel, platformer and abstract
tiles) on a soft sky gradient per chapter (Meadow blue, Dunes sunset, Frost twilight) with drifting
clouds and distant islets. The player's platform character walks with its own poses (walk, walk-up,
fall when it drops onto a new island, cheer1 / cheer2 on the pad). Islands rise in with a staggered tween; cranks rumble
with eased turns and a small shake; seams sparkle; gems burst. Sounds: Kenney impact and footstep
sounds plus Juhani Junkala's effects for every action; calm music from the core (`select` on the
menu, `ending` on the islands).

Menu theme (`theme.ts`, new-game skill §7f): Cinzel (SIL OFL, bundled in `src/core/fonts`) for the
logo, headings and labels; a palette from the dawn sky and the blocks (apricot PLAY, sky-blue
buttons, dusk boards); the logo's emblem is an impossible triangle of cubes painted on canvas (a
Meadow, a Dunes and a Frost bar closing on a glowing pad); sky-stone buttons on an isometric side,
a cloud card for the how-to, a bead-and-cube frame. The pause and result screens, the island map
(`mapui.ts`: cloud cards, chapter-coloured stone pebbles) and the island-clear card (`clear.ts`)
wear it; all of their textures are painted under the Ayvago intro (`prebakeMap`, `prebakeClear`).

## Open questions and issues

- The run score resets on every PLAY while stars persist, so a player who already unlocked all
  islands can replay only the late, higher-value islands; the max stays 21750 either way
  (`PlayScene.ts:76`).
