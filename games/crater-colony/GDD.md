---
slug: crater-colony
title: { en: Crater Colony, tr: Krater Kolonisi }
engine: phaser-3d
orientation: adaptive
structure: campaign
modes: [solo]
win: Secure all 8 sectors in one run, the last being sector 8 (Polar Summit). Securing sector 8 without the rest of the campaign in that run banks the run's score with win = false.
ends_when: A sector's supplies run out below its target or no card in hand can be built anywhere (loss), or sector 8 is secured and FINISH pressed (a win after all 8 sectors in that run, otherwise banked).
won_flag: sometimes
levels: 8 hand-drawn crater sectors in 3 regions (7×7 to 9×9)
session: 1–3 min per sector (12–25 cards, one build every few seconds); 15–25 min for all 8
score: Per secured sector, rating × 10 + 25 per card left + 50 per star; each sector counts once per run, at its best (a replay adds only what beats that best).
issues: 0
---

# Crater Colony — game design document

## Pitch

A calm 3D building puzzle on the Moon: draw module cards from a short supply deck and build them
around your command base, where every module scores by its neighbours, until the colony's rating
reaches the sector's target.

## Goal

In one round (a run): secure sectors one after another from the sector map, banking each one's
score, until a sector is lost, the player ends the run, or sector 8 is secured; the run is a
victory only when it secured all 8 sectors. Over many rounds: unlock all 8 sectors, earn their
three stars and raise the best run.

## Core loop

1. Sector map: choose an unlocked sector (target, supplies, floor size and best shown; the live 3D
   base turns beside it), or open the module guide.
2. A short intro sweep (1.8 s, `PlayScene.ts:24`), then the hand of 3 cards (`defs.ts:217`).
3. Pick a card, move over a glowing legal cell: a ghost of the module, its own points and a + / −
   over each neighbour it changes; build it. Corridors link it, a card is drawn.
4. Repeat until the rating reaches the target (the sector is secured at once) or the run is lost.
5. Sector-secured card: stars, rating, cards left, score count-up; REPLAY or CONTINUE (FINISH on
   sector 8).

## Controls

- **Touch:** tap a card, tap a glowing cell (preview), tap the same cell again to build. Round
  buttons: two turn arrows (house LEFT / RIGHT icons) and the module guide (house TASKS icon)
  (`PlayScene.ts:104-106`). The cards are the game's own baked faces.
- **Mouse:** click a card; hovering the crater moves the preview (`PlayScene.ts:248`), a click on a
  legal cell builds at once (`PlayScene.ts:254`).
- **Keyboard** (`PlayScene.ts:270-290`): 1 / 2 / 3 pick a card, Tab or J cycles; arrows or W A S D
  move the cursor (screen-relative after a view turn); Space or Enter builds (and skips the intro);
  Q / E turn the view a quarter turn; C or K opens the module guide; Esc pauses. Listed in
  `keyHelp` (`main.ts:20`) and shown on first play (`showKeyHelp`, `PlayScene.ts:198`).
- **Gamepad** (house mapping, listed in `game.json`, `npm run test:gamepad` passes): D-pad / stick
  move the cursor, A builds, X (J) cycles the cards, Y (K) opens the module guide, LB / RB (Q / E)
  turn the view, Start pauses.

## Rules and mechanics

- **Board** (`rules.ts`, `defs.ts:67`): a square crater floor with the command base (HQ) in the
  middle. Ground is flat, rock (boulder), crater, crystal or ice. A module goes on flat, crystal or
  ice ground with nothing on it, no monorail track and no meteor mark, touching (4-neighbour) the
  HQ or any module (`rules.ts:162`).
- **Module values** (`RULE`, `defs.ts:27`; `valueOf`, `rules.ts:182`), 4-neighbour unless noted:
  - HQ 2. Habitat 2, +2 per Greenhouse, +1 per Habitat, −2 per Drill.
  - Greenhouse 1, +2 per Habitat, +3 on ice, +1 per ice cell next to it.
  - Generator 1, +1 per adjacent module that is not a Generator (the HQ counts).
  - Drill 1, +4 on crystal, +1 per crystal next to it.
  - Lab 1, +2 per Habitat, +3 per Comm Dish.
  - Comm Dish +1 per distinct module type in its 8 surrounding cells (the HQ counts).
  - Landing Pad 2, +1 per Drill; a supply rocket lands and shuffles 2 cards (the sector's own
    modules, weighted like its deck, never rover or pad) into the deck (`rules.ts:258-264`).
  - Monorail 1, +2 once linked. The next module may go 2–4 cells away from the station in a
    straight line, over rock and craters but not over modules or track; that builds the link and
    lays track on the cells between (`rules.ts:246-257`).
- **Rover** card: clears a boulder touching the base to flat ground; scores nothing.
- **Rating** is the sum of every module's value, recounted after each build (`rules.ts:268`).
- **Meteor showers** (`rules.ts:303`): at set turns in sectors 5, 7 and 8, 2–3 empty cells within
  two of the base are marked; after `fuse` more cards (2 on Normal, 3 on Easy) they turn into
  craters. Built cells are never hit.
- **Stars** (`rules.ts:337`): 1 for the target, 2 and 3 for at least `stars[0]` / `stars[1]` cards
  left (2 / 4 in sectors 1–4, 3 / 5 in 5–8).

## How a round ends

- **Loss, out of supplies:** after a build, the hand is empty below the target
  (`rules.ts:277`). The scene shows OUT OF SUPPLIES and calls `endGame({ title: loseDeck })`
  (`PlayScene.ts:448-458`), win = false, the run's banked score.
- **Loss, no room:** after a build, no card in the hand has a legal cell (`rules.ts:278`,
  `canPlay` `rules.ts:177`). NO ROOM TO BUILD, same `endGame` (`PlayScene.ts:458`).
- **Win:** sector 8 secured and FINISH pressed when every sector 1–8 was secured in this run
  (`runScore.clearedAll`, `PlayScene.ts:481`, `PlayScene.ts:489`): THE MOON IS HOME!,
  `endGame({ win: true })`.
- **Banked, final sector alone:** sector 8 secured and FINISH pressed without the full campaign in
  this run (`PlayScene.ts:489`): FINAL SECTOR BUILT!, `endGame({ banked: true })`.
- There is no button that ends a run on purpose (no END RUN: owner rule, 1.0.1 removed it from the
  sector map). Quitting from the pause menu is the core's. No continue (no rewarded ads).

## Progression and difficulty

- Each sector adds a module or a problem (`defs.ts:67-180`): 1 Landing Flats 7×7 (Habitats,
  target 40, 12 cards), 2 Dusty Rim 7×7 (Drill, 49, 14), 3 Crystal Field 8×8 (Lab, 60, 15),
  4 Boulder Ridge 8×8 (Comm Dish and rovers, 66, 19), 5 Echo Valley 8×8 (Landing Pad, first
  meteors, 89, 19), 6 Frost Hollow 9×9 (Monorail across a crevasse, 90, 22), 7 Shadow Crater 9×9
  (everything, three showers, 98, 23), 8 Polar Summit 9×9 (108, 25). Regions: Calm Basin (1–3),
  Boulder Highlands (4–5), Frost Pole (6–8).
- The deck is shuffled with a new seed every attempt.
- The sector map unlocks the next sector on a clear; progress and per-sector best stars and score
  are saved (`meta.ts`, `crater-colony:meta`).
- Menu difficulty (`TUNING`, `defs.ts:198`): Easy has targets × 0.85, +2 cards per deck, one cell
  fewer per shower (at least 1) and a fuse of 3.
- Headless check (`npx tsx games/crater-colony/balance.ts 300`): the greedy autopilot secures
  93–100% of sectors on Normal with 3.2–4.9 cards left, 98–100% on Easy with 6.6–9.1 left; random
  legal play clears sector 1 76% of the time and later sectors 0% on Normal, 3–25% on Easy.

## Scoring and records

Per secured sector: rating × 10 + 25 per card left + 50 per star (`SCORE`, `defs.ts:219`;
`PlayScene.ts:470`). The run total is the leaderboard score; higher is better. `RunScore`
(`runscore.ts`) counts each sector once per run at its best: a REPLAY adds only what beats the
sector's earlier result in the run (the card says "Already counted this run: +n").

## Modes

Solo only, Easy or Normal.

## Content

8 hand-drawn sector maps in `defs.ts:67-180`; 9 card types (8 modules and the rover); the module
guide (codex) explains each rule with its baked icon.

## Session length

A sector is 12–25 builds; with the preview a build takes 3–8 s, so 1–3 minutes per sector; a whole
campaign 15–25 minutes with map visits.

## Presentation

3D (three.js through `@core/three`) with the Kenney Space Kit (terrain, hangars, generators,
dishes, rockets, monorail, rover, astronauts) merged into vertex-coloured geometry (`kit.ts`), a
starfield and two planet sprites from the Kenney planets pack. Crew members bob along the
corridors as whole static models, the rover patrols, rockets land and lift off at pads, trains
shuttle on linked monorails and dishes turn. Modern style with its own menu theme
(Audiowide display face with a plain zero, hull skin, rail frame, painted colony emblem), themed sector map, module
guide and sector-secured card prebaked under the intro. Sounds from the Kenney casino, foley, impact and sci-fi packs
and oga/junkala-sfx. No platform character (the crew are Space Kit astronauts).

Since 1.0.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/crater-colony/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

- None open. (1.0.1: Audiowide's slashed zero read as "Ø" in a score of 0; the game now draws the
  font's own zero without the slash through `@core/fonts/audiowide-plain-zero`, imported in
  `menu.ts`.)
