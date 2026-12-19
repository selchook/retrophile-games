---
slug: clover-farm
title: { en: Clover Farm, tr: Yonca Çiftliği }
engine: phaser-3d
orientation: landscape
structure: sandbox
modes: [solo]
win: none (an endless farm); the platform records the last Farm Value when the player leaves.
ends_when: Never in the game; the player leaves (quit, a new visit, closing the page) and the platform records the last Farm Value sent (scoring.submit progress); the farm is saved and carries on next visit.
won_flag: never
levels: endless (player level from XP; unlocks run to level 14, twelve parcels of land)
session: 5–20 min (the player chooses when to leave; first goals such as the feed mill take about 5 min)
score: Farm Value, every coin the farm has ever earned plus every coin put into land, animals, buildings, decor and upgrades; it never goes down.
issues: 1
---

# Clover Farm — game design document

## Pitch

A cosy, endless 3D farm tycoon: walk your farmer round the farm to plant, harvest, collect and craft,
fill the market's orders and grow a small field into a farm of thirteen fields of land.

## Goal

There is no win, no loss and no end of a round. The player works the farm as long as they like; the
farm's value is the score, sent to the platform whenever it changes, and the platform records the last
one when the player leaves. Over many visits the same saved farm grows: more land, animals, buildings
and decor, and a higher Farm Value on the leaderboard.

## Core loop

plant and collect → turn goods into products in the buildings → deliver orders at the market stall and
claim the goals on the task board → spend the coins on animals, buildings, decor, upgrades and land →
level up and unlock more → buy more land.

## Controls

- **Keyboard:** WASD / arrows walk; Space or E uses (held beside an animal to milk, shear or collect);
  Q or X opens the seed window, 1–7 pick a seed at once; F or J sends the dog; B, K or Tab opens the
  shop; T the task board; M the map; P the paths' editor; Esc pauses
  (`PlayScene.ts:430-451`). C and V turn the camera 45°,
  a drag with the middle mouse button turns it freely, and the mouse wheel or + / − draw it in and out
  (`PlayScene.ts:385-430`, `508-520`). In the paths' editor Space or E
  held lays or digs, Q, X or Tab changes the tool, 1 and 2 pick one, and P, Enter or F closes it
  (`PlayScene.ts:940-946`). In a panel the arrows move a focus ring, Enter /
  Space press, Q / E / Tab change the tab and Esc closes (`panel.ts`).
- **Touch:** the left half is a stick; the hand button (A) uses, the arrows button (B) opens the seed
  window, the dog button sends the dog (`PlayScene.ts:375-382`); the camera button beside the pause button, a
  round piece of the same HUD glass (it turns the camera 90° a tap), and the round map, shop and tasks
  buttons under them (a red badge on the tasks counts the goals ready to claim) and a tap on the seed chip, which also opens the seed window
  (`PlayScene.ts:284-312`, the chip's tap read on `pointerup`, `PlayScene.ts:424-427`). The tag over the target ("Bina kur", "Hasat et", "Sağ (basılı tut)" …) works like
  the hand button: a tap uses it, a hold keeps using it (`PlayScene.ts:396-398`, `ui.ts` `Prompt.contains`). Two
  fingers that land together off the buttons pinch the camera nearer or further (`PlayScene.ts:385-430`). On the map, a tap on land for sale opens it.
  In the paths' editor the hand button held lays or digs, the arrows button changes the tool, and the
  LAY, DIG UP and DONE buttons sit at the bottom.
- **Gamepad:** the house mapping (A uses, B opens the seed window, X sends the dog, Y opens the shop,
  Back the map, LB the seed window, RB uses) plus RT opens the task board (`main.ts`,
  `gamepad: { rt: 'KeyT' }`). In the paths'
  editor A held lays or digs, B changes the tool and X closes it.

## Rules and mechanics

All rules live in the simulation (`sim.ts`), the numbers in `defs.ts`.

- **Crops** (`defs.ts` `CROPS`): wheat (30 s, free seed, level 1), carrot (45 s, level 2), corn (70 s,
  level 3), pumpkin (110 s, level 5), tomato (90 s, level 7), cabbage (140 s, level 9), melon (220 s,
  level 12). The seed window (`panel.ts:635`) shows each crop's growing time, harvest, value and seed
  price, the saplings for the tree spots and what fertiliser does; a pick there or a number key sets the
  seed the farmer plants (`PlayScene.ts:489`, `sim.ts:741-753`). Each harvest gives 2; a plot planted while the barn holds fertiliser uses one, grows twice as
  fast and gives twice as much. Six home plots are open at the start, the plots upgrade opens the other six;
  parcels add more plots. Fruit trees: apple (level 10) and orange (level 13) saplings on tree spots in the
  parcels, 3 fruit each harvest.
- **Animals** (`ANIMALS`): hens in the hen house (eggs, 4 places, +2 per upgrade), and cow (milk), sheep,
  alpaca and llama (wool), donkey, horse and bull (fertiliser) in five pens. Every product eats one unit
  of its pen's or the hen house's feeder: feed fills 3 units, wheat 1 (`FEED_UNITS`). A new farm has two
  hens and a cow (`sim.ts:203`).
- **Buildings** (`BUILDINGS`, on 14 lots): feed mill (feed from corn or wheat), mill (flour), bakery
  (bread, pumpkin pie, cake), dairy (butter, cheese), weaving shed (yarn, sweater), fruit press (juice,
  jam). Each has a queue of 2 + level jobs (at most 8) and works 20 % faster per level (`bSpeed`,
  `bQueue`, `bUpgradeCost`).
- **Barn:** every good is stored in the barn (40 places, +30 per upgrade). A full barn stops harvests and
  collections.
- **Orders:** 3 to 6 orders by level (`orderSlots`), each 4–7 minutes; an expired order is replaced with
  no penalty (`sim.ts:1112-1130`). From level 6 a delivery truck brings a special order every 5–8 minutes
  (three or four lines, 1.6× the coins, 2.5× the XP, 10 minutes). Rewards are the goods' value × 1.6,
  plus the charm bonus. Surplus goods sell at the stall for half their value. Orders are delivered at the
  stall; the task board's ORDERS tab shows them anywhere, with a tick on the ones the barn can fill
  (`panel.ts:582`).
- **Goals** (`goals.ts`, `sim.ts:769-840`): the task board (T, the tasks button or RT; `panel.ts:743`)
  holds three goals at a time, each paying coins and XP once claimed (CLAIM). The first 29 follow the
  farm's growth in order, each from its level (`GOALS`: plant, harvest wheat, eggs, the first orders, the
  plots upgrade, four hens, the feed mill, the first parcel ... up to the fruit press and apples); after
  them, and whenever the next one waits for a higher level, a goal is made up from what the farm can do
  now (`madeGoal`: a harvest, a collection, a product, orders, stall sales or shooed visitors, larger and
  better paid with the level), so they never run out. A tally goal counts from when it came (the farm
  keeps every tally in `count`); a holding goal (a building, land, animals, decor, an upgrade) looks at
  the farm as it is, and one already met is skipped. A goal that is done shows a banner once a session
  and the badge on the tasks button. Saves from before the goals start with an empty board and fill it
  (`save.ts:100-110`).
- **Decor** (11 kinds, `DECOR`): charm points; each adds 1 % to every order's coins, at most 50 %
  (`charmBonus`).
- **Ducks** (`DUCK`, from level 3): bought one at a time, up to 4, in the shop's decor tab or by
  walking up to the home pond (`sim.ts:402-416`); each swims its own lane on the pond and adds 1
  charm. Saves from before the ducks start with none (`save.ts:76`).
- **Paths** (`paths.ts`): the farm's paths are cells of half a metre on a grid over the whole map. The
  shop's farm tab (PATHS; `panel.ts:412`) or P opens the editor (`PlayScene.ts:920-970`):
  the farmer walks as ever, and while USE is held a brush of 2 × 2 cells under their feet lays the path
  (LAY) or digs it up (DIG UP) (`PlayScene.ts:996-1025`, `sim.ts:412-430`). A path goes only on owned land,
  never over a field, a pen, a building lot, a decor or tree spot, the water, a building or the hen yard
  (`pathBlocked`); there the brush turns red and nothing changes. Each new cell costs 1 coin
  (`PATH_PRICE`, `defs.ts:213`; spent, not an asset, so the Farm Value does not change); without the
  coin the brush turns red and says so, and digging up is free and pays nothing back. Paths change no
  rule; the grass tufts under a new path go. A farm that never changed its paths keeps the first ones
  (the save holds null); one that did saves its cells (`save.ts:78`).
- **Land:** twelve parcels around the home farm (meadow, stream, flowers, orchard, lake, forest, hill,
  birches, rocks, pines, autumn, riverside; `layout.ts`). Only a parcel next to owned land can be bought;
  each costs 300 × 1.75^(parcels owned) (`parcelPrice`). Bought land rolls its clouds away and adds plots,
  tree spots, lots, pens or decor spots.
- **Visitors:** from level 3 foxes nibble crops, from level 5 deer raid the pen feeders
  (`sim.ts:1002-1020`). Walking up to them or sending the dog shoos them for a small coin and XP bonus.
  The dog runs off without a sound.
- **Upgrades** (`UPGRADES`): plots, barn, hen house and boots (walking speed).
- **Saving and offline time** (`save.ts`): the farm is saved every 20 s, on pause, when the page hides
  and when the scene shuts down (`PlayScene.ts:266`). On return the farm catches up for the time away, at most 2 hours (`OFFLINE_CAP`,
  `save.ts:120`, `sim.ts:888`).

## How a round ends

- **None in the game.** The game never calls `endGame`: there is no result screen. Every frame the Farm
  Value, when it has changed, goes to the platform as GHA_SCORE (`sdk.progress`, `PlayScene.ts:607`), and
  `game.json` declares `platform.scoring.submit: 'progress'`. ayvago.com keeps the last value of the open
  run and records it when the player leaves the game page, closes the tab, replays or starts a new
  run (the platform's ADR 0036); a run with no value sent is dropped.
- **Loss:** none. Nothing on the farm fails: orders expire without a penalty and wheat seed is free, so the
  farm can always earn again.
- **Other:** quitting from the pause menu or RETRY there leaves the round; the farm is saved on shutdown
  (`PlayScene.ts:266`) and the platform records the last value sent. There are no rewarded ads (no result
  screen to offer them).

## Progression and difficulty

The player level rises with XP from every harvest, product, order, goal and purchase (`xpNeed`: 15 + 20 ×
(level − 1)^1.5). Levels unlock crops, animals, buildings, recipes, decor and upgrades up to level 14
(a banner and an unlock card say what is new). Orders grow with the level: more lines, larger amounts and
more of the crafted goods. Land gets dearer with every parcel. Progress is kept across rounds in the saved
farm; the menu's New farm button (with a confirmation) starts again.

## Scoring and records

The score is the Farm Value (`sim.ts:213`): every coin ever earned (orders, goals, stall sales, shooed visitors)
plus every coin spent on assets (land, animals, buildings, decor, upgrades). Spending moves coins from one
part to the other, so the value never drops. Higher is better; it is sent as GHA_SCORE whenever it changes, and the platform records the last one
when the player leaves (`scoring.submit: 'progress'`).

## Modes

Solo only; one endless farm.

## Content

7 crops, 2 fruit trees, 8 animal kinds, 6 buildings with 12 recipes, 15 goods besides crops and fruit,
11 decorations, up to 4 ducks on the pond, 4 upgrades and 12 parcels (each with its own scenery), all in `defs.ts` and `layout.ts`; paths the player lays and digs up anywhere on owned land (`paths.ts`); 29 listed goals and endless made-up ones (`goals.ts`).

## Session length

The player chooses. A first session (wheat, eggs and milk to the feed mill and the first parcel) takes
5–10 minutes; later visits, with queues to fill and land to buy, 10–20 minutes.

## Presentation

3D through `@core/three`: Quaternius farm buildings, animated animals and nature pack; Kenney nature,
hexagon (the country around the map), food and car kits and the player's mini character; the hen is
mess110's CC0 chicken. Modern style with a barn-board menu theme, plank panels and frosted HUD chips.
The play camera follows the farmer from behind and above, looking north at first; the player turns it
all the way round and draws it from 0.6 to 1.5 times its distance, the stick and the keys walk the way
they point on the screen, and the turn and distance are kept between sessions (`PlayScene.ts:493-560`).
The map view always looks north. Where a building or a tree hides the farmer, their blue silhouette
shows through (`kit.ts:517-537`); the clouds over the parcels for sale keep low on the side away from
the camera (`world.ts:758-762`), and the far country is built round every side a turned camera can see
(`world.ts:476-479`).
Juhani Junkala's CC0 sound effects and the core's music.

Since 2.0.4 the game opens with its own boot intro (`intro.ts`): the sunny barnyard with the red barn, the split-rail fence and a pecking hen: seedlings pop up across the tilled field, grow into swaying golden wheat and are harvested into gold coins that fly up into a burst of coins and clovers, then the logo lands.

## Open questions and issues

- The shop's land tab and the map both sell land; only parcels next to owned land are for sale, so a
  player saving for a far parcel must buy the ones between (`sim.ts:458`).
