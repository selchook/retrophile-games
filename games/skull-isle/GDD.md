---
slug: skull-isle
title: { en: Skull Isle, tr: Kurukafa Adası }
engine: phaser-3d
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The hero's health reaches 0 on an island or in the water with no Second Wind left.
won_flag: never
levels: 5 islands (2 bosses) repeated in ever harder laps, with a sea voyage between each
session: 5–30 min (an island takes 2–3 min and a voyage about 45–60 s; most runs end on islands 2–6, strong upgraded runs reach the third lap)
score: Foe kills (foe score × combo up to ×2 × lap bonus), 5 per gold coin, 300 × island number per island cleared, 2,500 per boss, plus chests, islets and sunk ships.
issues: 0
---

# Skull Isle — game design document

## Pitch

A 3D pirate roguelite in two halves: brawl through island after island of skeleton crews with three
sword combos, rolls, a pistol and powder kegs, then take the helm and trade broadsides at sea on the
way to the next island. Beat the Kraken and Captain Bonebeard, then sail the islands again on a
tougher lap.

## Goal

In one run: plunder as many islands as possible and beat the bosses before the hero falls. Across
runs: earn doubloons and Black Pearls to buy lasting Treasure Map nodes and Armoury ranks, free
Captain Barbarossa, and beat the best score (Normal runs only).

## Core loop

Island: waves of skeletons rise from the sand → fight with the three combos, rolls out of red
telegraphs, special and kegs → collect gold and power-ups → island plundered → Dock Shop (crew and
ship upgrades, patch-up, repair) → draft one of three boons (rarer after a boss, one reroll) → pick a
route (Calm or Stormy) → sail: steer, set the sails, fire broadsides, salvage floating loot → dock and
land on the next island. Between runs: the Treasure Map and the Armoury.

## Controls

- **Touch:** drag on the left half to walk (or steer at sea); round the right thumb the attack (sword),
  dodge, special (star) and keg buttons, drawn with the house touch faces; holding the sword fills a
  charge ring round it (gold when the cleave is full). At sea the attack button fires the cannons and
  a sail lever appears on the right edge.
- **Keyboard:** WASD / arrows move; J or Space attack (a press is a tap, holding J after two hits
  charges the cleave, `games/skull-isle/PlayScene.ts:336-357`); K or Shift dodge; L special; E throws
  a keg. At sea A/D or ←/→ steer, W/S or ↑/↓ set the sails, J / Space fire, K evade. In the draft 1–3
  or arrows and Enter pick, R rerolls. Esc pauses. The desktop key help shows on the first island and
  under the pause (`keyHelp`, `main.ts:33-40`).
- **Menu:** the hero selector (H cycles) and the Treasure Map (M) sit in a row under the difficulty
  switch (`main.ts:164-177`); the map's ARMOURY plank (R) opens the Armoury (`board.ts:192`, `:204`).

## Rules and mechanics

The game is a pure, seeded 60 Hz simulation (`sim.ts`, `voyage.ts`, `defs.ts`, `upgrades.ts`) drawn by
three.js (`view.ts`, `seaview.ts`) under a Phaser HUD.

- **Heroes** (`defs.ts:88-94`): Anne (100 HP, 1.18× damage, slower swings), Henry (105 HP, +30% gold),
  Mako (90 HP, 1.2× attack speed), Sharky (92 HP, 1.16× speed, 25% faster dodge), Barbarossa (130 HP,
  +25% special charge, 10 s of Ernest the parrot on every island). Barbarossa is freed by beating the
  Kraken once or bought for 40 doubloons (`upgrades.ts:137`, `meta.ts:88-109`). Every hero has the
  same three combos; their stats change how each one plays.
- **Combat** (`defs.ts:100-168`, `sim.ts:736-798`): base 14 damage, 5% crit. The three combos (new-game
  skill §7g) chain only in combat: a hostile foe within 6.5 units, a telegraph winding up, a boss, or
  a blow dealt or taken in the last 2.5 s (`sim.ts:353-368`). Out of combat ATTACK is one clean swing.
  - **A, Spinning Cutlass** (tap, tap, tap): sword, punch, then a spinning finisher all round; the
    shop's Combo upgrade lengthens the chain to 4 and 5 hits.
  - **B, Keel Splitter** (tap, tap, hold): holding ATTACK after the second hit winds up a charge
    (0.4 s to full, lets fly by itself at 1.1 s); while it charges the hero takes half damage and does
    not flinch (`sim.ts:1194`). Released, it cleaves ahead (2.6× damage, 1.5× against guarded foes:
    brutes, tentacles, the Kraken and the captain, `sim.ts:1043`) and sends a 7-unit shockwave lane
    along the sand. Let go early and the tap chain goes on.
  - **C, Boarding Lunge** (attack in a roll's last part or within 0.35 s after it): a 3.4-unit dash
    through every foe in the way that throws the light ones into the air (1.7× damage).
  The dodge roll has 0.3 s of invulnerability and a 0.85 s cooldown. Hits fill the special meter: one
  pip fires a pistol shot, two pips call a cannon barrage (from the third island, or from the start
  with the Cannon Drill node). Kegs (up to 3) are thrown and explode after a fuse. Burning foes take
  damage over time; burns do not feed the combo or the special meter.
- **Teaching the combos:** the training island has five steps, the fourth (`heavy`) a 400 HP dummy to
  cleave or lunge (`PlayScene.ts:1139-1192`); in a run a hint shows at the first brute (combo B) and at
  the first roll in a fight (combo C) until the player has landed that finisher (`PlayScene.ts:717`,
  `:830`); the Armoury's COMBOS page lists all three with their inputs.
- **Telegraphs:** every attack that can hurt the player is shown first on the ground as a red circle,
  lane or cone that fills up (`sim.ts:9-11`); Easy lengthens them by 30%.
- **Combo counter:** hits in a row without being hurt multiply kill scores by `1 + min(combo, 60)/60`
  (`sim.ts:1259`); taking damage resets it.
- **Foes** (`defs.ts:191-202`): skeleton, runner, thrower (skulls), brute (poise, 210 HP), tentacles
  from the water, sharks in the shallows, Kraken arms and head (1,150 HP), Captain Bonebeard (1,150
  HP, his ship's cannons first), hunter sharks for swimmers. Elites (2.5× gold, a Black Pearl) appear
  from island 4.
- **Islands** (`defs.ts:223-233`): Sandy Cove (3 waves, sharks), Skeleton Docks (3 waves, tentacles,
  barrels), Kraken Bay (2 waves + the Kraken), Cursed Village (3 waves, brutes, barrels, cannon fire),
  Bone Reef (2 waves + Captain Bonebeard, sharks, tentacles, rising tide pools). After the fifth the
  list repeats; island k plays at level k and lap `floor(k/5)` (`defs.ts:232-233`).
- **Waves** (`sim.ts:435-448`): a threat budget of `(7 + 4.5 × k + 2.5 × wave) × count × (1 + 0.25 × lap)`;
  on-screen cap `5 + 1.2 × k + 1.5 × wave` (3–20). Foe HP `(1 + 0.3k)(1 + 0.5 lap)`, damage
  `(1 + 0.22k)(1 + 0.25 lap)` (`sim.ts:456-465`). A chest after wave 2 and sometimes after others.
- **Power-ups** (`defs.ts:237-241`): rum 8 s, parrot 15 s, shield 12 s / 3 hits, double gold 15 s, fury
  10 s, keg, fish (+25 HP). Brutes and elites drop one 40% of the time, sharks always a fish.
- **Hidden islets:** gulls mark an islet offshore with a treasure chest (and a Black Pearl,
  `sim.ts:1350-1356`); the hero swims there (slower, no attacks) while hunter sharks circle; a current
  pushes far swimmers back (`defs.ts:302`).
- **Dock Shop** (`upgrades.ts:14-43`): crew upgrades HP (5 levels), damage (5), combo (2), dodge (3),
  charge (3), magnet (3), crit (3); ship upgrades hull (4), cannon (4), sails (3), salvage net (3),
  figurehead (3), strong swimmer (3); a patch-up (40% HP, once) and the shipwright (50% hull, once).
- **Boon draft** (`upgrades.ts:79-103`, `sim.ts:2258-2312`, `shop.ts:733`): after every island's shop,
  pick 1 of 3 boons the run does not have yet, each drawn at a rarity (common 60 / rare 30 / epic 9 /
  legendary 1; after a boss island 15 / 40 / 33 / 12), with one reroll per draft. 26 boons: 10 common
  (Ironclad, Cursed Gold, Ernest, Rum Runner, Quickdraw, Iron Will, Hearty Stew, Sharp Eye, Brine
  Blade, Plunderer), 9 rare (Vampire Cutlass, Powder Master, Whirlwind, Tidal Cleave, Boarding Party,
  Deadeye, Chain Kegs, Grog Shield, Treasure Nose), 5 epic (Thunder Combo, Maelstrom, Grapeshot, Full
  Broadside, Blood Rage) and 2 legendary (Second Wind, Storm Fury). Many change a move rather than a
  number: a longer, wider cleave lane, a lunge that cannot be touched, a burning spin, bomblets from
  every keg, a pistol fan, a shield at every wave, Cutlass Fury on every finisher that lands. The run's
  boons show in a HUD chip (count) and beside the pause card (`PlayScene.ts:263-267`,
  `armoury.ts:443`).
- **Voyages** (`voyage.ts`, `defs.ts:252-292`): a 265-unit (calm) or 300-unit (stormy) sea lane at
  about 6.2 units/s; three sail settings; auto-aimed broadsides from the side facing the nearest foe;
  a quick evade. Rowboats, sloops, Kraken tentacles, sharks and rocks; a ghost ship (640 HP, 2 Black
  Pearls when sunk, `voyage.ts:839`) on stormy legs to island 4 and later (`voyage.ts:148`). Sea
  power-ups: wind, chain shot, mermaid (hull repair), fire, spyglass. The hull carries over between
  legs; setting sail restores 35% HP (`sim.ts:2321-2329`).
- **Sinking:** a sunk ship costs 25% of the run's gold (10% Easy), the hero swims to the beach among
  sharks and loses 15% of max HP (5% Easy); the ship is salvaged at 40% hull (`sim.ts:2364-2391`).
- **Second Wind:** the boon or the Treasure Map node revives once at 40% HP (`sim.ts:1205-1211`).
- **First run:** a short training island (`PlayScene.ts:221-222`).

## How a round ends

- **Loss:** the hero's HP reaches 0 with no Second Wind → phase `dead` → after 2.4 s `sim.over`
  (`sim.ts:587`) → the scene banks the doubloons and Black Pearls, shows a parchment summary (islands,
  foes, gold, what felled the hero, doubloons and pearls earned) and calls `this.endGame({ win: false,
  title: t('defeated'), delay: 0 })` (`games/skull-isle/PlayScene.ts:1368`, from `finish()` at
  `:1365`, called at `:644`). Title "DEFEATED" / "YENİLDİN".
- **Other:** quitting from the pause menu; doubloons and pearls are still banked if at least one island
  was cleared (`PlayScene.ts:273-275`). Sinking at sea does not end the run.
- **Win:** none. The run is endless; `win: true` is never passed. Beating Captain Bonebeard on island 5
  only starts lap 2.
- **Ads:** no `ads` block in `main.ts`: no rewarded continue, no 2× reward.

## Progression and difficulty

- Within a run: every island raises the level (budget, cap, foe HP and damage, elites, shark and
  barrel rates); every lap of five adds +50% foe HP, +25% damage and +25% foes, and raises the
  rewards. The player grows through the shop, a boon after every island and power-ups.
- Across runs (`meta.ts`, stored locally): doubloons = gold / 40 + kills / 15 + 3 per island + 8 per
  boss + hidden treasure (halved in Easy, `upgrades.ts:243-247`). The Treasure Map has two trails of
  five nodes (8–26 doubloons each): Hardy, Whetstone, Nimble, Gunpowder, Second Wind; Sea Legs, Lucky
  Coin, Loot Hook, Powder Monkey, Cannon Drill (`upgrades.ts:119-133`).
- **The Armoury** (`armoury.ts:169`, `upgrades.ts:105-115`, `meta.ts:72-86`): three lasting ranks for
  each finisher (Spinning Cutlass, Keel Splitter, Boarding Lunge) and skill (Pistol Shot, Cannon
  Barrage, Powder Keg). Rank I (12 doubloons) adds 25% damage; ranks II (20 doubloons + 2 Black
  Pearls) and III (30 + 4) change the move: the spin pulls foes in, then spins twice; the cleave's lane
  burns, then runs longer and stuns; the lunge dashes further and throws brutes, then strikes again
  where it lands; the pistol fires a fan of three, then stuns; the barrage drops four more shells, then
  leaves fires; the keg sets the sand burning, then drags foes in before it blows (`sim.ts:903-1052`,
  `:1129-1180`, `:2014-2018`). Black Pearls come from elites (1), bosses (3), hidden islets (1) and
  the ghost ship (2).
- Headless balance (`balance.ts`, Normal, 8 runs each): a casual bot with nothing bought clears about
  2 islands and a good one 4.5; with the whole Treasure Map a good bot reaches about island 11 in 28
  minutes, and with every rank as well about island 15.
- **Easy / Normal** (`difficulty: true`, `defs.ts:66-69`): Easy has 25% more HP, 10% slower and 12%
  fewer foes, 30% longer telegraphs, 14% less damage, a 1.7× magnet, 30% sturdier hull, gentler seas
  and sinkings, and half the doubloons.

## Scoring and records

Kill: foe score (50–3,500) × combo multiplier × (1 + 0.5 × lap) (`sim.ts:1270`); gold coin: 5
(`sim.ts:343`); island plundered: `300 × (k + 1) × (1 + 0.5 × lap)` (`sim.ts:642`); boss:
`2500 × (1 + lap)` (`sim.ts:1290`); chests 100 / 400 and sea kills add more. The sim's score is the
round score in GHA_END; higher is better; Easy runs do not set the best.

## Modes

Solo only, Easy / Normal. The menu backdrop is the autopilot (`bot.ts`) raiding Sandy Cove live.

## Content

Five handcrafted island definitions with generated layouts (`island.ts`), two bosses, a ghost ship,
three combos, seven crew and six ship upgrades, 26 boons in four rarities, ten Treasure Map nodes,
eighteen Armoury ranks, five heroes, a training island. 3D art from the Quaternius Pirate Kit and a
few Kenney Pirate Kit models (`kit.ts`).

## Session length

An island of two or three waves takes about 2–3 minutes, a voyage 45–60 s. A new player usually falls
on island 2 to 6 (the Kraken on island 3 is the first wall); a stronger, upgraded player reaches the
second or third lap. A run is about 5–30 minutes (the headless `balance.ts` reports run lengths per
skill and upgrade set).

## Presentation

3D (three.js through `@core/three`) with an adaptive HUD for landscape and portrait, the game's own
pirate menu theme (wood, rope, parchment, Pirata One logo font). Juice: hit-stop, slow motion on boss
kills and death, damage numbers, shake, flashes, telegraph rings, a coloured ring and glow for each
finisher, the cleave's shockwave lane, burning foes, screen-edge arrows to off-screen foes. Sounds
from `oga/junkala-sfx` and Kenney `sfx-impact`, `sfx-foley`, `sfx-interface`; the owner's two
shanties as menu and sea music. Uses its own five pirates, not the player's platform character.

Since 1.4.2 the game opens with its own boot intro (`intro.ts`): a golden-hour sea before Skull Isle with its skull rock and palms; the crew's ship sails in rocking on the swell, its bow cannon fires twice at a floating target keg, which bursts in a splash of planks and doubloons, and the treasure chest on the beach springs open in a gold glow before the themed logo lands.

## Open questions and issues

None found.
