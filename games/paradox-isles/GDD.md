---
slug: paradox-isles
title: { en: Paradox Isles, tr: Paradoks Adaları }
engine: phaser
orientation: adaptive
structure: puzzle-set
modes: [solo]
win: Clear island 40 (Starlight Crown), the last island of the campaign.
ends_when: Clearing island 40 (first time or replay); chapters 1–7 end on an in-game chapter-complete panel and the session goes on; there is no loss.
won_flag: always
levels: 40 hand-built islands in 8 chapters
session: open-ended; 5–15 min per chapter (islands of 30 s–4 min; the whole set about 90 min for a first-time player)
score: The campaign total, saved: every island at its best result (400 + 50 per island index + 150 per gem + up to 400 for moves vs par, halved after a hint); a replay raises only that island's best; 83000 at most.
issues: 1
---

# Paradox Isles — game design document

## Pitch

A calm impossible-geometry puzzle game on floating sky islands: wherever two walkways line up on the
screen they are joined, so you turn cranks, slide pillars, press plates, carry keys, climb ladders,
lead a step-copying stone totem, sail rafts on rails, swap sun and moon stones and step through moon
gates until the picture makes a path to the glowing pad.

## Goal

In one island: walk the hero from the start to the glowing goal pad, ideally picking up both gems
within the par move count. Over a chapter: clear its five islands (each opens the next); the
chapter's last island opens the chapter-complete panel (its stars, the campaign total, REPLAY and
CONTINUE). Over the campaign: all 40 islands (island 40 wins), three stars on every island and
every island's best result in the saved total.

## Core loop

Look at the island → spot a seam where two tops meet on screen → move a mechanism to make (or
break) a join → walk across → collect gems → reach the pad → clear panel → next island (after a
chapter's last island the chapter-complete panel, then the next chapter or the chapter again; after
island 40 the result screen).

## Controls

- **Touch / mouse:** tap a top and the hero walks the shortest joined path there, ladders included
  (`PlayScene.ts:786`, `PlayScene.ts:819`); tap a crank knob, a raft's wheel or the sun-and-moon dial
  to turn it one step; drag a pillar knob along its axis to slide it notch by notch
  (`PlayScene.ts:739-818`). A pillar knob sits on the middle of its handle
  block's side that shows the most, so it moves to the other side when a neighbour hides one. A crank knob reaches over the tops beside its
  block: a press nearer the centre of a standable top than the knob's centre walks
  (`PlayScene.ts:763`). Four round `TouchFace` buttons (icons map,
  restart, hint, undo; a column at the right in landscape, a row at the bottom in portrait,
  `PlayScene.ts:117`). On the map, tap an island; swipe sideways or tap the round arrow buttons to
  turn the page (two pages of four chapters, `mapui.ts:186`). On the chapter-complete panel, tap
  REPLAY or CONTINUE.
- **Keyboard:** arrows / WASD step along the iso diagonals (Up = up-right, Right = down-right,
  Down = down-left, Left = up-left, `PlayScene.ts:863-872`; a ladder is climbed and a moon gate
  entered with the key of its screen direction); Space / Enter uses the selected handle (turns a crank, grabs a pillar, then the
  arrows slide it and X lets go); Q / E / Tab pick another handle; Z / U / Backspace / J undo;
  R restart; H / K hint; M map. On the map the arrows pick an island (along a chapter: down a
  column in landscape, along a row in portrait; across: the next chapter, turning the page at its
  edge), Q / E jump a chapter (across pages), PageUp / PageDown turn the page and Enter / Space play
  the picked island (`mapui.ts:249`). On the clear panel Enter / Space / N next, R replay, M map
  (on a chapter's last island next opens the chapter-complete panel). On the chapter-complete panel
  Left / Right / Q / E / Tab move the focus between REPLAY and CONTINUE (CONTINUE first), Enter /
  Space press it, N continue, R replay, M map (`PlayScene.ts:843-851`). Esc / P pause.
- **Gamepad:** the core mapping turns the pad into these keys: D-pad / left stick step (and pick an
  island on the map), A uses the selected handle (Space; Enter on the menu and result screens), B lets
  go of a pillar (X), X or RT undo (J / Z), Y hint (K), LB / RB pick a handle (Q / E; on the map
  they jump a chapter; on the chapter panel they move the focus), Back opens the map (M), Start
  pauses (Esc). The game maps LT to R, restart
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
  while the hero stands on it ("carried", `model.ts:699`). A turn that would overlap another block
  or the hero is refused ("blocked", `model.ts:716`).
- **Island turn.** On the Frost islands (and islands 20, 25 and 37) a compass handle turns the whole
  island (hero included) a quarter turn about z, which changes every visual join and which sides
  face the viewer. Islands 14, 15 and 20 open already turned half way round and island 25 three
  quarters (`worldTurn({ start })`, `levels.ts`), the view in which the hero's start top is in
  plain sight; in their other views a nearer block can hide it.
- **Hidden hero.** When the view hides the top the hero stands on (only possible after an island
  turn), a soft white silhouette of the hero is drawn over the island, so the player still sees
  where he is (`island.ts`, `heroGhost`).
- **Pillars (sliders).** A group slides along one axis between a min and max notch; the hero rides
  it when standing on it.
- **Pressure plates.** A toggle plate flips a mechanism each time it is stepped on; a hold plate
  keeps it in its second position only while the hero (or a totem) stands there. Several plates may
  drive one mechanism: every toggle plate that is on flips it once and a held hold plate once more
  (`applyPlates`, `model.ts:574`); a handle on a plate-driven mechanism (island 38's dial) counts as
  one more toggle.
- **Keys and locks.** Walking onto a key picks it up; a lock block of the same colour opens (sinks
  away) as soon as the hero holding the key stands beside it, at its height or one below
  (`openLocks`, `model.ts:674`). Checked after every step and every mechanism move.
- **Ladders (Lagoon).** A ladder hangs on one side of a block, from its top down `len` blocks
  (`model.ts:472-494`). It joins the block's top with whatever standable top the screen shows at the
  ladder's foot (the cell of the block one step out and `len` down): the real block there, or any
  top that only lines up with it (a visual ladder, island 17). It counts only while its side faces
  the viewer (+x or +y after its crank, pillar, raft or the island turn; `ladderDir`, `model.ts:323`), its
  climbing space is empty and the edges it meets show on both tops. The hero climbs it with his
  back to the viewer (`climb1` / `climb2`); the key of its screen direction climbs it too.
- **Totem (Ember).** A column of two blocks with a painted face standing on a set of floor tops
  (`model.ts:625-645`). Whenever the hero takes a real step (same height, a neighbouring top) on the
  totem's floor plane, the totem takes the same step if the floor top there exists and nothing
  blocks it; otherwise it stays, which is how the player changes where it stands. Visual joins and
  ladders are not copied. It presses plates like the hero (a toggle flips when it arrives, a hold
  plate holds while it stands there), its head is a walkable top (a stepping stone, a missing
  piece of a walkway), and on islands 24 and 25 it carries a ladder. Island 23 has two totems;
  islands 27, 33, 38 and 40 bring it back to hold the plate of a newer mechanism.
- **Rafts on rails (Canyon).** A group of blocks carried along a list of stops on a rail of brass
  beads (`TrackDef`, `model.ts:122`; `trackOffset`, `model.ts:271`). A loop raft goes round one stop
  per click of its wheel (islands 28, 29, 39); an open raft sails from one end of its rail to the
  other, sent by a sail plate on the raft itself (it leaves as soon as someone steps on it) and called
  back by a bell plate on the shore (islands 26, 30, 34) or by a totem's plate (27, 40). The hero rides
  it, ladders and gates on it go with it, and an open raft moves only when every stop between its ends
  is clear (`sweepClear`, `model.ts:602`).
- **Sun and moon stones (Blossom).** Two layers of blocks of which only one is there at a time
  (`PhaseDef`, `model.ts:132`): sun stones by day (value 0), moon stones by night (1). A dial turns day
  into night and back, or a plate does (island 33's totem holds the night). The absent layer is drawn
  as faint glass, so the player sees what the swap will bring. A swap is refused when a stone would
  appear where the hero stands.
- **Moon gates (Starlight).** Pairs of stone arches (`DoorDef`, `model.ts:145`; joins in `geometry`,
  `model.ts:497`): stepping into one brings the hero out of its twin, but only while the screen shows
  both of their tops; an arch hidden behind a nearer block, sunk with a sun or moon stone, or turned
  away by the island turn is shut and its glow goes out. The gate is entered with the arrow key of the
  direction it faces. Island 39's gate rides a raft.
- **Gems.** Two per island, collected by walking onto their top.
- **Undo / restart / hint.** Undo is unlimited and also takes back the move count; restart rebuilds
  the island; the hint solves from the current state and lights the next tiles or the handle to use
  (`PlayScene.ts:684`), halving that island's move bonus.
- **No fail state.** There are no hazards, timers or lives: a stuck player undoes, restarts or asks
  for a hint.

## How a round ends

A session (one PLAY or RETRY) ends only on island 40, the last island of all. Clearing it shows
the clear card with CHAPTER COMPLETE and one button (FINISH); the button, Enter or a 4.2 s timer
call `finishChapter()` (`PlayScene.ts:619`). The result screen shows the campaign total.

- **Win, all isles restored:** island 40 cleared (first time or replay):
  `endGame({ win: true, title: t('winTitle'), delay: 300 })` at `PlayScene.ts:624`. Title: ALL ISLES
  RESTORED! (TÜM ADALAR TAMAM!).
- **Loss:** none; the game has no fail state.
- **Continue:** no rewarded ads (`ads` is not set in `main.ts`).
- **Other:** quitting from the pause menu, or leaving the page, ends the session without a result
  screen; the platform still records the campaign total of the open run (the game reports it with
  GHA_SCORE whenever it changes, `PlayScene.ts:948`, and the manifest says
  `scoring.submit: 'progress'`).

Not an ending: clearing the last island of chapters 1–7 (islands 5, 10, … 35) shows the
chapter-complete panel (`showChapter`, `PlayScene.ts:633`; `chapter.ts`) in place of the clear card
after its button or timer: the heading (MEADOW … BLOSSOM COMPLETE! / ÇAYIR … BAHAR TAMAMLANDI!),
the chapter's stars out of 15, its five islands with their stars, the campaign total and the next
chapter's name, confetti in the chapter's colours and a rising fanfare over the lowered music.
REPLAY opens the chapter's first island, CONTINUE the next chapter's first (`leaveChapter`,
`PlayScene.ts:665`); the session goes on and no GHA_END is sent (the total already reached the
platform with GHA_SCORE).

After the win, RETRY opens the map with island 40 picked (`resumePick`, `PlayScene.ts:622`). A win
needs island 40 unlocked (every earlier island cleared at some point; progress is saved).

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
| 26 | Canyon Ferry / Kanyon Salı | Canyon | a raft on rails: the sail sends it, the bell on the rim calls it back | 18 |
| 27 | Stone Pilot / Taş Kılavuz | Canyon | the totem walks a lane beside the raft onto the plate that sends it | 13 |
| 28 | Rail Wheel / Ray Çarkı | Canyon | a wheel takes the raft round a loop; it carries a ladder to every stop | 21 |
| 29 | Conveyor / Taşıyıcı | Canyon | a conveyor loop, out low and back high: each stop lines up another path | 24 |
| 30 | Canyon Crown / Kanyon Tacı | Canyon | raft + bell + the ladder it carries + key and lock | 24 |
| 31 | Day and Night / Gece ve Gündüz | Blossom | sun and moon stones swapped by a dial | 25 |
| 32 | Two Depths / İki Derinlik | Blossom | a stone near by night and far by day, each lining up other paths + ladder | 14 |
| 33 | Night Watch / Gece Nöbeti | Blossom | the moon bridge stands while the totem holds its plate | 22 |
| 34 | Moon Ferry / Ay Salı | Blossom | moon stones bar the raft's rail by night but bridge the gap | 28 |
| 35 | Moon Tower / Ay Kulesi | Blossom | pillar + ladder: climb by day, descend by night | 30 |
| 36 | Moon Gates / Ay Kapıları | Starlight | moon gates; a crank swings one tower's gate round | 19 |
| 37 | Turning Gates / Dönen Kapılar | Starlight | the island turn: a gate hidden in one view is open in another | 13 |
| 38 | Night Gate / Gece Kapısı | Starlight | a gate on a moon stone: the totem holds the night, a dial gives back the day | 16 |
| 39 | Gate Ferry / Kapı Salı | Starlight | a gate rides a loop raft: step in at home, out wherever the raft is | 26 |
| 40 | Starlight Crown / Yıldız Tacı | Starlight | the finale: night bridge, the totem that sends the raft, ladder, key and lock, a gate a sun stone hides | 27 |

A chapter's first island is gentler (it teaches the new idea alone); the last ones combine it with
the older mechanisms. Island 25's goal alone takes 15 moves; both gems need the totem. Island 40
uses most of the campaign's ideas at once: a dial (sun and moon stones), the totem on a hold plate
sending a two-block raft, a ladder down to a cove barred by a moon stone at night, a key and its
lock, and a pair of moon gates of which a sun stone hides one by day.

Par is the fewest steps and handle clicks that collect both gems and reach the pad, found by the
solver and stored with the level.

## Scoring and records

Per clear (`progress.ts:50`): island 400 + 50 × index (0-based), gems 150 each, moves
round(400 × min(1, par / moves)), halved when a hint was used on that attempt. Stars
(`progress.ts:59`): 1 for the clear, 2 with both gems, 3 with both gems within par and no hint.

The score is the **campaign total**: the sum of every island's best points, saved with the stars
(`recordClear`, `progress.ts:64`; `campaignTotal`). A replay raises an island's best only when it
beats it, so the total only rises and is finite: 83000 at most (every island at full marks,
`levelMax`, `progress.ts:16`). The HUD's score chip shows it from the moment the map opens
(`PlayScene.ts:92`); it is the score shown on the chapter-complete panel, the result screen and
GHA_END, and the game also reports it with GHA_SCORE whenever it changes (`PlayScene.ts:948`), so the platform judges only
what a session added (its ADR 0036, `scoring.submit: 'progress'` in `game.json`).

Saves from 1.0 kept only stars: an island cleared there counts what its stars prove until it is
replayed (`pointsFromStars`, `progress.ts:23`): 1 star the clear points, 2 stars the clear and
both gems, 3 stars full marks.

## Modes

Solo only.

## Content

40 hand-built islands in `levels.ts`, built with the small builder in `builder.ts` (eight chapter
palettes of Kenney isometric blocks; Lagoon, Ember and Starlight use the abstract tiles, Canyon red
sandstone voxels with brass rafts, Blossom pink platformer stones with sun and moon stones, and the
totem the carved puzzle blocks). `npx tsx games/paradox-isles/check-levels.mjs` solves every island, checks every gem is reachable and that the stored par and
solution are current (`--write` refreshes them).

## Session length

A full set at par is 744 moves; with thinking, undos and animations a first-time player needs
roughly 90 minutes, a returning player 40 minutes; one chapter 5–15 minutes. A session lasts until
the player leaves or wins at island 40. Single islands take 30 s to 4 min.

## Presentation

2D Phaser, modern style (Fredoka + Nunito). Kenney isometric blocks (voxel, platformer and abstract
tiles) on a soft sky gradient per chapter (Meadow blue, Dunes sunset, Frost twilight, Lagoon sea
blue, Ember indigo dusk, Canyon apricot afternoon, Blossom pink dawn, Starlight night with twinkling
stars) with drifting clouds and distant islets. Each chapter has its own gem (Canyon purple, Blossom
rose, Starlight star diamond), accent colour and footstep sound. The player's platform character walks with its own poses (walk, walk-up, climb1 / climb2 on
ladders, fall when it drops onto a new island, cheer1 / cheer2 on the pad). Ladders are painted
rails and rungs on the block's side; the totem's head has two painted eyes that blink, and it hops
along beside the hero. Rafts glide on rails of brass beads (a sail billows, a bell swings when
stepped on, a wheel spins); sun and moon stones cross-fade with a flash of the chapter's accent and
the absent layer shows as faint glass; moon gates glow while open, and the hero fades into one arch
and out of its twin. Islands rise in with a staggered tween; cranks rumble
with eased turns and a small shake; seams sparkle; gems burst. Sounds: Kenney impact and footstep
sounds plus Juhani Junkala's effects for every action; calm music from the core (`select` on the
menu, `ending` on the islands). The chapter-complete jingle is Junkala's `fanfare3` played up an
I–IV–V–I cadence (rates 1, 4/3, 3/2, 2) with a star chime, over the ducked music (`chapterJingle`,
`chapter.ts:154`).

Menu theme (`theme.ts`, new-game skill §7f): Cinzel (SIL OFL, bundled in `src/core/fonts`) for the
logo, headings and labels; a palette from the dawn sky and the blocks (apricot PLAY, sky-blue
buttons, dusk boards); the logo's emblem is an impossible triangle of cubes painted on canvas (a
Meadow, a Dunes and a Frost bar closing on a glowing pad); sky-stone buttons on an isometric side,
a cloud card for the how-to, a bead-and-cube frame. The pause and result screens, the island map
(`mapui.ts`: two pages of four cloud cards, side by side in landscape and stacked in portrait, with
themed round arrow buttons, page dots and chapter-coloured stone pebbles), the island-clear card
(`clear.ts`) and the chapter-complete panel (`chapter.ts`) wear it; all of their textures are
painted under the Ayvago intro (`prebakeMap`, `prebakeClear`, `prebakeChapter`).

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/paradox-isles/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

- A returning player's first session reports the whole saved total; with `scoring.submit:
  'progress'` the platform judges only the gain over the player's best on the board, but a player
  whose 1.0 save has stars and no board entry yet is judged on the whole derived total once
  (`progress.ts:23`, the platform's ADR 0036 "Consequences").
