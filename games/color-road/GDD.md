---
slug: color-road
title: { en: Color Road, tr: Renk Yolu }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The ball rolls into a block of another colour (one hit, no lives).
won_flag: never
levels: endless
session: 1–3 min (a level every 12 rows, about 6–10 s each; speed caps at level 11)
score: 10 per own-colour block and 25 per gem (both × multiplier up to x5), 5 per gate, 50 × level per level-up.
issues: 0
---

# Color Road — game design document

## Pitch

A pseudo-3D rolling-ball runner: rows of coloured blocks rush at you down a synthwave road, and
your ball smashes through blocks of its own colour. Roll into any other colour and it is over.
Gates repaint the ball; split gates let you pick your next colour.

## Goal

Survive as many rows as possible and build the combo multiplier. Over many rounds: a higher best.

## Core loop

1. Read the next row (and any gate before it).
2. Steer into a lane holding your colour (or an empty lane, or a gem).
3. Smash through, extend the combo, raise the multiplier.
4. Pass a gate, take the new colour, repeat at a higher speed.

## Controls

- **Touch:** the house floating joystick anywhere on screen; analog, the further the push the faster
  the ball slides (`PlayScene.ts:45`, `PlayScene.ts:95`). The stick reads the screen, so in landscape
  it works on the side panels as well as over the road.
- **Keyboard:** ← → or A / D steer; Esc or P pauses. The menu's HOW TO PLAY card and the pause strip
  show the keys as key caps on desktop (`keyHelp`, `main.ts:29`); the first round on a desktop shows
  them once along the bottom (`showKeyHelp`, `PlayScene.ts:71`), otherwise the start hint has the
  keyboard wording there (the joystick wording on touch screens).
- **Gamepad:** house mapping (stick / d-pad steer).

## Rules and mechanics

- **Road:** pseudo-3D projection, the ball fixed at depth z = 1, things spawn out to z ≈ 10
  (`road.ts:12-26`). Half road width 290 px; the ball moves sideways at up to 1150 px/s.
- **Rows** (`road.ts:102-146`): 3 lanes (levels 1–2), 4 (levels 3–5) or 5 (level 6+).
  Each row places one block of every colour the ball can have at that point, so there is always a
  safe lane. Other cells are empty (chance `max(0.08, 0.5 − 0.07 × level)`, a quarter of those
  become gems), another block of an allowed colour (25% on levels 1–2, 12% later) or a block of a
  forbidden colour.
- **Resolution:** a row is judged at the instant it crosses the ball: the lane under the ball
  centre counts (`PlayScene.ts:112`). Own colour: smashed. Empty or gem: safe, but breaks the combo
  when the row had an own-colour block. Any other colour: death.
- **Colours:** 3 (levels 1–3), 4 (levels 4–6), 5 (level 7+) from a 6-colour palette; each colour
  has a symbol (circle, square, triangle, diamond, plus) for colour-blind players (`symbols.ts`).
- **Gates:** every 3–8 rows (first after 5–7), the next gap is `rnd(max(3, 6 − floor(level / 3)), 8)`
  rows (`road.ts:122`). A gate repaints the ball to a colour it does not have now. From level 4,
  40% of gates are split: left half one colour, right half another (`road.ts:112-115`,
  `PlayScene.ts:156`).
- **Lives:** none; one wrong block ends the run.

## How a round ends

- **Loss:** the ball is in a lane with a block of another colour when the row arrives:
  `endGame({ title: t('wrong'), delay: 1100 })` at `games/color-road/PlayScene.ts:194`. No `win`,
  so `win = false`; the result screen title is "WRONG COLOUR!" / "YANLIŞ RENK!".
- **Win:** none. The game is endless; levels go up every 12 rows forever.
- **Other:** quitting from the pause menu returns to the menu without a result screen.

Rewarded ads: no `ads` option in `main.ts`, so no continue and no 2× offer.

## Progression and difficulty

- Level up every 12 passed rows (`road.ts:21`, `PlayScene.ts:144`).
- Speed `min(7.2, 3.2 + 0.4 × (level − 1))` depth units per second, capped from level 11
  (`road.ts:160`). Row spacing grows a little with speed (2.5 → 3.7) so reaction time shrinks
  less than speed rises: about 0.78 s per row at level 1 and 0.51 s at the cap.
- More lanes (narrower targets), more colours, fewer empty lanes (floor 8% from level 6), more
  frequent and split gates.
- No menu difficulty option, no saved progress.

## Scoring and records

- Own-colour block: `10 × multiplier`; gem: `25 × multiplier` (`PlayScene.ts:133`, `PlayScene.ts:120`).
- The multiplier is `min(5, 1 + floor(combo / 8))`: +1 every 8 consecutive own-colour blocks;
  shown in a chip from x2 (in landscape also on the COMBO card with a pip per block towards the next). Skipping an own-colour block (empty lane or gem) resets it
  (`PlayScene.ts:147-152`), with "COMBO LOST" when the combo was 8+.
- Gate passed: 5. Level up: `50 × new level`.

The running total is the score sent to ayvago.com, higher is better.

## Modes

Solo only.

## Content

Fully generated rows and gates (`road.ts:102-146`); no handcrafted content. Palette and symbol
textures in `symbols.ts`.

## Session length

Level 1 lasts about 9–10 s (12 rows at 0.78 s), later levels 6–7 s. Most players miss a row by
level 5–9, i.e. after 1–2 minutes; a strong run past the speed cap lasts 3 minutes or more.

## Presentation

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/color-road/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

2D pseudo-3D drawn entirely with Phaser graphics: synthwave sky with a striped sun, neon kerbs,
extruded blocks with symbols, glowing gates. Modern style. The road (projection, row and gate
generation, rolling, the level's speed, every drawing) lives in `road.ts`, shared by the Play scene
and the menu's backdrop. Juice: smash bursts with rising pitch as the combo grows, squash on hits,
colour flash on gate switches, shake and a shatter on death, level banners in the theme's face.
Audio: Junkala impacts, coin, power-up and fanfare sounds, a Kenney glass shatter. No platform
character.

- **Orientation:** adaptive (version 1.2). The projection (horizon at 420, the ball at 1100), the lane
  widths and the row spacing that sets the reaction time are tuned for a tall field, so both shapes
  show the same 720 × 1280 field (`frame.ts`):
  - **Portrait (phones):** the field fills the screen, exactly as before: score, level and pause on
    the top row, the multiplier chip from x2 under the middle, the start hint at the foot of the road.
  - **Landscape (desktops, tablets):** the main camera draws the same field scaled to the screen
    height (0.5625) in the middle; a second camera draws the screen-fixed pieces at full size
    (`framePlay`). On both sides the synthwave night goes on: the dusk sky with stars down to the
    road's horizon, a neon grid on the plain that rolls with the road, and the pink and cyan kerb down
    each edge of the field. The left panel holds the score, level and multiplier chips and a YOUR
    COLOUR card (the ball in its colour and symbol); the right panel the best chip, the pause button
    and a COMBO card (the multiplier, a pip per block towards the next) (`panels.ts`). The start
    hint and the level banner sit on the screen camera at full size; the flashes cover the field
    only. Rules, speeds and difficulty are the same in both shapes.
- **Menu theme** (`theme.ts`, version 1.1): a synthwave highway at dusk in Racing Sans One. Buttons are
  the road's blocks seen head-on (front face in the colour, the lighter top face, a dark outline, the
  glint and the colour's symbol at both ends: PLAY is the neon pink circle block, the others the cyan diamond
  block); plates and tracks are asphalt with lane lines. The pink and cyan kerb runs round the screen
  with a striped sun in each corner; the how-to is a synthwave grid card with a glowing horizon and a
  sun on its top edge; the emblem is the sun setting over the road with a ball rolling at a row of
  blocks. Pause and result screens wear the same skin (the result title in pink on the grid card).
- **Menu backdrop** (`demo.ts`): attract mode. A bot rolls down the real road from level 3 to 6, drawn
  by `road.ts` where the Play scene draws it. It reads the next row, works out its colour there after
  any gate on the way (taking the side of a split gate whose colour has a lane), and steers like a
  thumb on the joystick into a lane of its own colour (else a gem or an empty lane). About one row in
  thirty it misreads and the ball shatters; a new road starts after 1.5 s (also after level 8). No
  sound, score, best or platform calls; it sits at depth -99 and below and stops with the menu. In
  landscape it keeps the 720 × 1280 field, framed in the middle on a camera of its own under the
  transparent menu camera, with the synthwave night and the kerb on both sides (`frameDemo`).

## Open questions and issues

None found.
