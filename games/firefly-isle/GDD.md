---
slug: firefly-isle
title: { en: Firefly Isle, tr: Ateşböceği Adası }
engine: phaser-3d
orientation: adaptive
structure: campaign
modes: [solo]
win: Light all six lantern stones (5 fireflies each), then the Great Lantern Tree on the peak (12 more).
ends_when: The Great Tree is lit (a win), the last heart is lost, or the last festival day passes.
won_flag: sometimes
levels: 1 open island of 7 regions, 6 stones, 6 tasks
session: 20–40 min for a whole journey, saved as it goes and played in any number of sittings
score: Everything found, lit and finished on the island, plus the days and hearts to spare at the tree.
issues: 0
---

# Firefly Isle — game design document

## Pitch

An open-world 3D adventure on one big island made of the Kenney Nature Kit: walk, jump, swim,
glide, ride and paddle wherever you like to gather the fireflies a storm has scattered, and light
the lanterns again in time for the festival. Nobody to fight, always something to find on the next
ridge.

## Goal

In one journey: gather fireflies, light the six lantern stones round the island in any order, then
bring twelve more fireflies to the Great Lantern Tree on Lantern Peak before the eighth day is over.
Over many journeys: a higher score by finding more of the island and by lighting the tree with days
and hearts to spare.

## Core loop

1. Look round from a high place or on the map: a glow, a blue beam, a smoking camp, a swirl of air.
2. Get there your own way (path, ledges, water, leaf, horse, canoe).
3. Gather what is there: fireflies, an acorn, a chest, an animal friend, a camper's task.
4. With five fireflies, light the next stone: hearts full, longer breath, a new place to travel to.
5. With all six lit, take twelve fireflies up the peak.

## Controls

- **Keyboard:** WASD or the arrows move; Space / Z / Enter jumps,
  once more in the air opens or folds the leaf, held it glides on; Shift / X runs; F or J uses what
  the prompt names (talk, light, open, rest, ride, board, get off); Q / E turn the camera, C / K puts it behind the walker, M the map, Esc or P pauses. Cards and the map take
  the arrows, Enter and Esc.
- **Mouse:** drag to look round; click the little map.
- **Touch:** the floating stick on the left half (how far it is pushed sets the pace), the jump
  button (house `jump` icon), a run switch (`dash`: a tap turns it on, letting the stick go turns it
  off) and a use button (`use`, bright when there is something to use); drag on the right half to
  look round, tap the little map to open the big one.
- **Gamepad:** left stick (analogue), right stick for the camera, A jump, B run, X use, Y centre the
  camera, LB / RB turn it, Back the map, Start pauses.

## Rules and mechanics

Rules are a pure 60 Hz simulation (`sim.ts`) over a world made once from a fixed seed (`world.ts`,
`places.ts`), so every journey plays the same island. The numbers are in `defs.ts`.

- **The island:** 112 × 112 cells of 4 m on 2 m terraces, 448 m across: six regions (Sunny Meadow,
  Palm Shore, Amber Wood, Whispering Pines, Red Canyon, Mushroom Marsh) round Lantern Peak, a river
  with bridges, ponds, seven islets, ten paths that can all simply be walked. Walking pace up to
  3.2 m/s with a light stick, 7 at full stick, 10.2 running.
- **Breath (stamina):** 100, +10 for every golden acorn and every lit stone. Swimming costs 7.5 a
  second, running 9; it comes back at 42 a second on firm ground. Out of breath while running: the
  walker walks. Out of breath in the water: the waves carry them back to the last firm ground for one
  heart.
- **Walls and ledges:** nobody climbs walls. Walking against a ledge of one half-level (2 m, `mantle`
  2.35) hops up it, on foot or on a horse; in the air a lip up to 1.2 m over the feet (`grab`) is
  still made. Anything higher (4 m and more) only stops the walker, jump or no jump, and says once
  that a way round is needed. 24 flights of two to four such ledges
  (`World.hewSteps`), worn like the paths, lead up to the places the paths do not reach.
- **The leaf:** the first lit stone gives it. A second jump in the air opens it: 9.6 m/s forward,
  sinking 2.1 m/s; eight warm winds (white swirls) lift it up to 34 m.
- **Rides:** four canoes at the shore (9.5 m/s, no breath needed) and four horses (12.6 m/s, 15.5
  running; they jump and take ledges but do not swim). They stay where they are left.
- **Giant mushrooms** throw the walker 7 m up.
- **Fireflies:** 79. 29 along the paths, 25 on high ground, 13 over people's heads (jump), 12 over
  water. The lantern holds what is found and not yet given.
- **Lantern stones:** six, one per region below the peak. Lighting one costs 5 fireflies, fills
  hearts and breath, and opens it for travel from the map. Travel works from anywhere on foot
  between lit stones and takes no time.
- **Golden acorns:** 12 (+10 breath each). **Chests:** 10; three hold a heart more, the others two
  fireflies.
- **Animal friends:** a sheep, a donkey, a fox, a deer, an alpaca and a cow. They run from anybody
  faster than 4.4 m/s within 7.5 m; to somebody who stands still within 13 m they walk up, and after
  1.6 s side by side they are friends (one firefly).
- **Campers' tasks** (three fireflies each): Farmer Poppy's five pumpkins, Cook Nutmeg's five blue
  mushrooms, Ranger Juniper's dog Hazel (found, she follows; bring her home), and three ring courses
  against the clock: Fisher Reed's canoe course (10 rings, 35 s), Runner Bolt's forest run (9 rings,
  21 s) and Glider Gale's leaf flight (6 rings, 17 s). A course can be tried again from its first
  ring as often as wanted.
- **Hearts:** three. A fall of more than 12.5 m onto firm ground costs one (two beyond 23.7 m; none
  into water, on a giant mushroom or under the leaf), so do the bees of four hives (they mind only
  people who run past within 5 m or touch the tree; water or 24 m of distance shakes them off), the
  rockfalls (below), and drowning. Cacti push away and cost breath, not hearts. Resting at a camp,
  lighting a stone and heart chests fill them all.
- **Rockfalls** (`rocks.ts`, `SLIDES` in `layout.ts`): above four stretches of path (the canyon
  camp's way down and three sides of the peak) loose rock lies on the edge of the cliff. While the
  walker is within 72 m a rock comes loose every 5 to 22 s, mostly after 6 to 12; one in four is
  followed by a second 1.1 to 2.8 s later, one in six is only a trickle of pebbles. It trembles for
  1.3 to 2 s while pebbles run over the edge, rolls to the lip, tips over, falls and bounces, then
  follows the gully: the slopes speed it up (9 m/s at most), flat ground slows it down, every edge
  is another drop. It bursts against a cliff, a tree or the rocks at the end, or comes to rest and
  crumbles after 5 to 10 s. Radius 0.7 to 1.2 m, more small ones than large. A rock on the move
  costs a heart and throws the walker (and a rider off the horse) aside; one at rest is only in the
  way. A sign at the edge of the screen shows where one comes from until it is in view. The times
  come from a seeded stream, so a run can be replayed.
- **Camps:** seven. Resting fills hearts and breath, saves, and passes 11 s of the day.
- **The clock:** a day is 225 s: 165 s from six in the morning to eight in the evening, then a night
  of 60 s. The journey starts at 08:33 on day 1. The last day is announced at its dawn.
- **Saving** (`meta.ts`): one journey per difficulty, kept in the browser at every camp, stone, task,
  chest, acorn, friend, region and dawn and every 12 s on firm ground. PLAY then offers CONTINUE or NEW RUN.
  It is cleared when the journey ends.

## How a round ends

- **Win:** USE at the Great Lantern Tree with all six stones lit and 12 fireflies in the lantern
  (`sim.ts:507`) starts the festival: the tree lights up from its foot, night falls, the days and
  hearts to spare are counted, and after 9 s the run ends with "THE ISLE IS AGLOW!" / "ADA IŞIL
  IŞIL!" and `win: true` (`PlayScene.ts:436`).
- **Loss, hearts:** the last heart is lost to a fall, bees, a boulder or the water (`sim.ts:570`):
  "OUT OF HEARTS" / "KALPLERİN BİTTİ", `win: false` (`PlayScene.ts:390`). A rewarded continue is
  offered (`main.ts:30`, `revive()`): back at the last camp with every heart.
- **Loss, days:** the last day (8 on Normal, 14 on Easy) passes with the tree dark (`sim.ts:681`):
  "FESTIVAL NIGHT HAS PASSED" / "ŞENLİK GECESİ GEÇTİ", `win: false` (`PlayScene.ts:390`). No continue (`canContinue()`).
- **Other:** leaving through the pause menu keeps the journey saved; it goes on from there next time.

## Progression and difficulty

The island is open from the start; what grows is the walker. The leaf comes with the first stone,
breath nearly triples over a full journey (100 to 280 with everything found), and each lit stone is one more
place to travel to. The near regions (meadow, palms) are low and gentle, the canyon and the pines
steep, the peak is the longest way up, has the most fireflies on ledges and three of the four rockfalls. Easy (`TUNING` in
`defs.ts`): 14 days instead of 8, five hearts instead of three, falls hurt from 18 m instead of 12.5,
bees 18% slower. Easy journeys are practice (not ranked) and have their own save.

First-time messages explain a move when it first happens (a wall that is too high, swimming, the horse, bees, loose rock ...),
once per browser. The goal line at the top and the markers in the world and on the map always say what
to do next; the nearest unlit stone is marked once five fireflies are in the lantern.

## Scoring and records

Firefly 50 (found in the world), golden acorn 150, lantern stone 800, animal friend 200, task 500,
chest 200, region discovered 100, the Great Tree 3000; at the tree 400 for each whole day to spare and
150 for each heart left (`SCORE` in `defs.ts`). Each thing counts once, so the most a journey can score
is about 24 000 (`platform.scoring.maxScore` 25 000). Higher is better; the run's score is what a saved
journey has gathered so far (`Sim.count`), sent in GHA_END when it ends.

## Modes

Solo only, Easy or Normal from the menu.

## Content

One handmade-by-seed island (`world.ts`: land, water, paths; `places.ts`: camps, stones, finds,
courses, plants; about 5 300 props), 7 regions, 7 campers, 6 tasks, 79 fireflies, 12 acorns, 10
chests, 6 friends, 4 horses, 4 canoes, 8 warm winds. `check.ts` proves that every one of them can be
reached from the beach without climbing a wall and lets the autopilot (`bot.ts`) play a whole journey.

## Session length

The autopilot, which knows where everything is, lights the tree after 1.8 days (about 7 minutes of
play) with 43 fireflies. A player who explores needs four to eight days of 225 s: 15 to 30 minutes of
walking, more with cards, map and courses. The save lets a journey run over many short sittings.

## Presentation

3D with three.js through `@core/three`: the Kenney Nature Kit for the land, plants, rocks, bridges,
tents, canoes and the lantern stones, the treasure chest from the Pirate Kit, Kenney Mini Characters for the
campers, the player's own platform character as the walker with its own clips, animals by Quaternius
(all CC0). Terrain and plants are baked into chunks that stream in round the walker; plants near the
camera thin out so the walker is never hidden. Where a high wall is right behind the walker
the camera comes in before it, and swings along it to the open side while the walker stands. Sky, light, sea and fog follow the hour, fireflies
glow brighter and the crickets start at night. Modern style with a storybook theme (Ribeye, painted-paper
cards, twig frame with leaves, lacquered-wood HUD chips, a firefly-jar emblem), an illustrated island
map, themed resume, story and talk cards, all prebaked. Sea, river, wind, fire, birds and crickets are
synthesised loops that follow the place; the music is the calm `ending` track.

## Open questions and issues

None found.
