---
slug: paradox-isles
title: { en: Paradox Isles, tr: Paradoks Adaları }
engine: phaser
orientation: adaptive
structure: puzzle-set
modes: [solo]
win: Clear island 25 (Ember Crown). Clearing the last island of chapters 1–4 banks the campaign total with win = false.
ends_when: Clearing the last island of a chapter (5, 10, 15, 20 banked; 25 the win), first time or replay; there is no loss.
won_flag: sometimes
levels: 25 hand-built islands in 5 chapters
session: 5–15 min per chapter (islands of 30 s–3 min; the whole set about 45 min for a first-time player)
score: The campaign total, saved: every island at its best result (400 + 50 per island index + 150 per gem + up to 400 for moves vs par, halved after a hint); a replay raises only that island's best; 42500 at most.
issues: 1
---

# Paradox Isles — game design document

## Pitch

A calm impossible-geometry puzzle game on floating sky islands: wherever two walkways line up on the
screen they are joined, so you turn cranks, slide pillars, press plates, carry keys, climb ladders
and lead a step-copying stone totem until the picture makes a path to the glowing pad.

## Goal

In one island: walk the hero from the start to the glowing goal pad, ideally picking up both gems
within the par move count. Over a chapter: clear its five islands (each opens the next); the
chapter's last island ends the session on the result screen with the campaign total. Over the
campaign: all 25 islands (island 25 wins), three stars on every island and every island's best
result in the saved total.

## Core loop

Look at the island → spot a seam where two tops meet on screen → move a mechanism to make (or
break) a join → walk across → collect gems → reach the pad → clear panel → next island (or, after a
chapter's last island, the result screen and then the map again with RETRY).

## Controls

- **Touch / mouse:** tap a top and the hero walks the shortest joined path there, ladders included
  (`PlayScene.ts:707`, `PlayScene.ts:722`); tap a crank knob to turn it one step; drag a pillar knob
  along its axis to slide it notch by notch (`PlayScene.ts:642-705`). A pillar knob sits on the middle of its handle
  block's side that shows the most, so it moves to the other side when a neighbour hides one. A crank knob reaches over the tops beside its
  block: a press nearer the centre of a standable top than the knob's centre walks
  (`PlayScene.ts:666`). Four round `TouchFace` buttons (icons map,
  restart, hint, undo; a column at the right in landscape, a row at the bottom in portrait,
  `PlayScene.ts:107`). On the map, tap an island.
- **Keyboard:** arrows / WASD step along the iso diagonals (Up = up-right, Right = down-right,
  Down = down-left, Left = up-left, `PlayScene.ts:742-786`; a ladder is climbed with the key of its
  screen direction); Space / Enter uses the selected handle (turns a crank, grabs a pillar, then the
  arrows slide it and X lets go); Q / E / Tab pick another handle; Z / U / Backspace / J undo;
  R restart; H / K hint; M map. On the map the arrows pick an island (along a chapter: down a
  column in landscape, along a row in portrait; across: the next chapter), Q / E jump a chapter and
  Enter / Space play it (`mapui.ts:157`). On the clear panel Enter / Space / N next, R replay, M map;
  on a chapter's last island Enter / Space / N continue to the result. Esc / P pause.
- **Gamepad:** the core mapping turns the pad into these keys: D-pad / left stick step (and pick an
  island on the map), A uses the selected handle (Space; Enter on the menu and result screens), B lets
  go of a pillar (X), X or RT undo (J / Z), Y hint (K), LB / RB pick a handle (Q / E; on the map
  they jump a chapter), Back opens the map (M), Start pauses (Esc). The game maps LT to R, restart
  (`gamepad: { lt: 'KeyR' }` in `main.ts`). `npm run test:gamepad` passes and `gamepad` is listed in
  `game.json` controls.

## Rules and mechanics

All rules are pure functions in `model.ts`; the scene only animates them.

- **Projection.** Blocks are unit cubes on an integer grid drawn in a 2:1 isometric view
  (`model.ts` `project`). The view axis is (1,1,1): a block at (x,y,z) covers screen cell
  (x−z, y−z), and nearer blocks (larger x+y+z) hide farther ones, half-cell by half-cell.
- **Standing and joins.** A top is standable when it is a walkable block with nothing on top and at
  least one half of its top visible. Two standable tops are joined when they sit in screen-adjacent
  cells and the halves on their shared edge both show their tops (`model.ts:325-380`). A join that
  is not a real same-height neighbour is a **visual join**: the hero crosses it as if it were flat
  ground and a seam sparkle marks it. Moving down-screen needs the next top to be at least as high;
  real stairs never join.
- **Cranks (rotors).** A handle turns a group of blocks 90° about x, y or z around a pivot, 2 or 4
  steps in a cycle. A flat z-turn carries the hero along; an x/y-turn (a toppling tower) is refused
  while the hero stands on it ("carried", `model.ts:565`). A turn that would overlap another block
  or the hero is refused ("blocked", `model.ts:573`).
- **Island turn.** On the Frost islands (and islands 20 and 25) a compass handle turns the whole
  island (hero included) a quarter turn about z, which changes every visual join and which sides
  face the viewer. Islands 14, 15 and 20 open already turned half way round and island 25 three
  quarters (`worldTurn({ start })`, `levels.ts`), the view in which the hero's start top is in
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
  (`model.ts:549`). Checked after every step and every mechanism move.
- **Ladders (Lagoon).** A ladder hangs on one side of a block, from its top down `len` blocks
  (`model.ts:382-407`). It joins the block's top with whatever standable top the screen shows at the
  ladder's foot (the cell of the block one step out and `len` down): the real block there, or any
  top that only lines up with it (a visual ladder, island 17). It counts only while its side faces
  the viewer (+x or +y after its crank, pillar or the island turn; `ladderDir`, `model.ts:246`), its
  climbing space is empty and the edges it meets show on both tops. The hero climbs it with his
  back to the viewer (`climb1` / `climb2`); the key of its screen direction climbs it too.
- **Totem (Ember).** A column of two blocks with a painted face standing on a set of floor tops
  (`model.ts:491-512`). Whenever the hero takes a real step (same height, a neighbouring top) on the
  totem's floor plane, the totem takes the same step if the floor top there exists and nothing
  blocks it; otherwise it stays, which is how the player changes where it stands. Visual joins and
  ladders are not copied. It presses plates like the hero (a toggle flips when it arrives, a hold
  plate holds while it stands there), its head is a walkable top (a stepping stone, a missing
  piece of a walkway), and on islands 24 and 25 it carries a ladder. Island 23 has two totems.
- **Gems.** Two per island, collected by walking onto their top.
- **Undo / restart / hint.** Undo is unlimited and also takes back the move count; restart rebuilds
  the island; the hint solves from the current state and lights the next tiles or the handle to use
  (`PlayScene.ts:587`), halving that island's move bonus.
- **No fail state.** There are no hazards, timers or lives: a stuck player undoes, restarts or asks
  for a hint.

## How a round ends

A session (one PLAY or RETRY) ends only on a chapter's last island. Clearing it shows the clear
card with CHAPTER COMPLETE and one button (CONTINUE, FINISH on island 25); the button, Enter or a
4.2 s timer call `finishChapter()` (`PlayScene.ts:570`). The result screen shows the campaign total.

- **Win, all isles restored:** island 25 cleared: `endGame({ win: true, title: t('winTitle') })` at
  `PlayScene.ts:577`. Title: ALL ISLES RESTORED! (TÜM ADALAR TAMAM!).
- **Banked, chapter complete:** island 5, 10, 15 or 20 cleared (first time or replay):
  `endGame({ banked: true, title: t('chDone1'…'chDone4') })` at `PlayScene.ts:578`. Titles:
  MEADOW / DUNES / FROST / LAGOON COMPLETE! (ÇAYIR / KUMULLAR / AYAZ / LAGÜN TAMAMLANDI!). GHA_END
  sends `won: false`; the result screen is dressed like a win.
- **Loss:** none; the game has no fail state.
- **Continue:** no rewarded ads (`ads` is not set in `main.ts`).
- **Other:** quitting from the pause menu, or leaving the page, ends the session without a result
  screen; the platform still records the campaign total of the open run (the game reports it with
  GHA_SCORE whenever it changes, `PlayScene.ts:840`, and the manifest says
  `scoring.submit: 'progress'`).

After a chapter's result, RETRY opens the map with the next island picked (`resumePick`,
`PlayScene.ts:575`). A win needs island 25 unlocked (every earlier island cleared at some point;
progress is saved).

## Progression and difficulty

Islands unlock in order: an island opens once the one before it has been cleared in any run
(`progress.ts` `unlocked`). Stars and best points are saved in the core storage
(`paradox-isles:progress`). Each chapter adds a mechanism and each island combines more of them:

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
| 16 | Sea Ladder / Deniz Merdiveni | Lagoon | ladders up and down a cliff | 16 |
| 17 | Hanging Ladder / Asılı Merdiven | Lagoon | a ladder over the void lands on the path it lines up with | 18 |
| 18 | Turning Ladder / Dönen Merdiven | Lagoon | a crank turns the tower: its ladder and arm swing round | 22 |
| 19 | Tide Pillar / Gelgit Sütunu | Lagoon | a ladder on a pillar: each height lands somewhere else | 22 |
| 20 | Lighthouse / Deniz Feneri | Lagoon | island turn brings back-side ladders round + key and lock | 18 |
| 21 | Stone Friend / Taş Dost | Ember | the totem copies your steps onto a hold plate | 11 |
| 22 | Totem Bridge / Totem Köprüsü | Ember | the totem's head fills a gap in a high walk + ladder | 13 |
| 23 | Twin Totems / İkiz Totemler | Ember | two totems: one holds the bridge plate, one fills the gap | 20 |
| 24 | Climbing Totem / Tırmanan Totem | Ember | the totem carries a ladder; key and lock | 17 |
| 25 | Ember Crown / Kor Tacı | Ember | totem ladder + key + lock + island turn + far cove | 25 |

A chapter's first island is gentler (it teaches the new idea alone); the last ones combine it with
the older mechanisms. Island 25's goal alone takes 15 moves; both gems need the totem.

Par is the fewest steps and handle clicks that collect both gems and reach the pad, found by the
solver and stored with the level.

## Scoring and records

Per clear (`progress.ts:50`): island 400 + 50 × index (0-based), gems 150 each, moves
round(400 × min(1, par / moves)), halved when a hint was used on that attempt. Stars
(`progress.ts:59`): 1 for the clear, 2 with both gems, 3 with both gems within par and no hint.

The score is the **campaign total**: the sum of every island's best points, saved with the stars
(`recordClear`, `progress.ts:64`; `campaignTotal`). A replay raises an island's best only when it
beats it, so the total only rises and is finite: 42500 at most (every island at full marks,
`levelMax`, `progress.ts:16`). The HUD's score chip shows it from the moment the map opens
(`PlayScene.ts:86`); it is the score of every result screen and of GHA_END, and the game also
reports it with GHA_SCORE whenever it changes (`PlayScene.ts:840`), so the platform judges only
what a session added (its ADR 0036, `scoring.submit: 'progress'` in `game.json`).

Saves from 1.0 kept only stars: an island cleared there counts what its stars prove until it is
replayed (`pointsFromStars`, `progress.ts:23`): 1 star the clear points, 2 stars the clear and
both gems, 3 stars full marks.

## Modes

Solo only.

## Content

25 hand-built islands in `levels.ts`, built with the small builder in `builder.ts` (five chapter
palettes of Kenney isometric blocks; Lagoon and Ember use the abstract tiles, and Ember's totem the
carved puzzle blocks). `npx tsx games/paradox-isles/check-levels.mjs` solves every island, checks every gem is reachable and that the stored par and
solution are current (`--write` refreshes them).

## Session length

A full set at par is 424 moves; with thinking, undos and animations a first-time player needs
roughly 45 minutes, a returning player 20 minutes; one chapter (one session) 5–15 minutes.
Single islands take 30 s to 3 min.

## Presentation

2D Phaser, modern style (Fredoka + Nunito). Kenney isometric blocks (voxel, platformer and abstract
tiles) on a soft sky gradient per chapter (Meadow blue, Dunes sunset, Frost twilight, Lagoon sea
blue, Ember indigo dusk) with drifting clouds and distant islets. The player's platform character walks with its own poses (walk, walk-up, climb1 / climb2 on
ladders, fall when it drops onto a new island, cheer1 / cheer2 on the pad). Ladders are painted
rails and rungs on the block's side; the totem's head has two painted eyes that blink, and it hops
along beside the hero. Islands rise in with a staggered tween; cranks rumble
with eased turns and a small shake; seams sparkle; gems burst. Sounds: Kenney impact and footstep
sounds plus Juhani Junkala's effects for every action; calm music from the core (`select` on the
menu, `ending` on the islands).

Menu theme (`theme.ts`, new-game skill §7f): Cinzel (SIL OFL, bundled in `src/core/fonts`) for the
logo, headings and labels; a palette from the dawn sky and the blocks (apricot PLAY, sky-blue
buttons, dusk boards); the logo's emblem is an impossible triangle of cubes painted on canvas (a
Meadow, a Dunes and a Frost bar closing on a glowing pad); sky-stone buttons on an isometric side,
a cloud card for the how-to, a bead-and-cube frame. The pause and result screens, the island map
(`mapui.ts`: five cloud cards, side by side in landscape and stacked in portrait, chapter-coloured
stone pebbles) and the island-clear card (`clear.ts`)
wear it; all of their textures are painted under the Ayvago intro (`prebakeMap`, `prebakeClear`).

## Open questions and issues

- A returning player's first session reports the whole saved total; with `scoring.submit:
  'progress'` the platform judges only the gain over the player's best on the board, but a player
  whose 1.0 save has stars and no board entry yet is judged on the whole derived total once
  (`progress.ts:23`, the platform's ADR 0036 "Consequences").
