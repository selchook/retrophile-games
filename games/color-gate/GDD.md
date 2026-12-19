---
slug: color-gate
title: { en: Color Gate, tr: Renk Kapısı }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The ball crashes into a wrong colour or falls off the bottom of the screen for the third time.
won_flag: never
levels: endless (a new level every 5 gates)
session: 1–3 min (2–4 s per gate, most runs end on levels 3–6)
score: 10 × level per star, plus 25 × the new level each time five gates are passed.
issues: 0
---

# Color Gate — game design document

## Pitch

A tap-to-hop climber: a glowing ball hops up through spinning neon rings and sliding bars, and may
only pass through the part that matches its own colour. Colour orbs between the gates repaint it.

## Goal

In one run: climb through as many gates as possible on three lives. Over many runs: a higher score,
which grows with the level because stars and level-ups are both multiplied by it.

## Core loop

1. Tap to hop; gravity pulls the ball back down.
2. Hold the ball below a gate with small taps until the section in your colour turns or slides into line.
3. Hop through, collecting the star in or below the gate.
4. Fly through the colour orb above it, which gives the ball a new colour; read the next gate afresh.

## Controls

- **Touch / mouse:** tap anywhere except the pause button's top-right corner of the screen (`PlayScene.ts:89`);
  in landscape a tap on the side panels hops too.
- **Keyboard:** Space, ↑, W, Enter or Z hops; key-repeat is ignored, one press per hop
  (`PlayScene.ts:94`). Esc or P pauses. The menu's HOW TO PLAY card and the pause strip show the keys
  as key caps on desktop (`keyHelp`, `main.ts:33`); the first round on a desktop shows them once along
  the bottom (`showKeyHelp`, `PlayScene.ts:73`), otherwise the hint reads "Press Space to hop" there
  ("Tap to hop" on touch screens).
- No on-screen buttons.

## Rules and mechanics

- **Ball:** always centred horizontally; each hop sets the vertical speed to −650 px/s, gravity is
  1750 px/s² and the fall speed is capped at 1100 px/s (`gates.ts:12-13`). The camera only climbs.
  The field is always 720 × 1280 world units in both orientations (`frame.ts`), so the hop, the gate
  spacing and the gates seen ahead are the same on every device.
- **Colours:** cyan, magenta, yellow and purple. Every gate contains all four, so a matching section
  always comes round.
- **Gate kinds** (`gates.ts:76-80`), with `lvl = 1 + floor(gatesMade / 5)`:
  - `ring` (radius 175) from the start; the first gate is always a ring;
  - `bar` (one bar of colour sliding sideways) from level 2;
  - `double` (outer ring 215 plus a mirrored inner ring 158 that turns the other way; both show the same
    colour at the top and bottom) from level 3;
  - `bars` (two bars sliding in opposite directions) and `small` (radius 125, 1.35× spin) from level 4;
  - from level 6 doubles and small rings become more frequent.
- **Speeds:** ring spin `min(220, 62 + 13 × lvl)` °/s, bar slide `min(430, 130 + 26 × lvl)` px/s, random
  direction (`gates.ts:83-84`). From level 5, 40 % of rings wobble (speed pulses ±70 %).
- **Spacing:** `max(250, 340 − 9 × lvl)` px between gates (`gates.ts:91`).
- **Collision:** a ring is checked where the ball crosses its top and bottom; a bar where the ball
  crosses it. Any colour but the ball's is a crash (WRONG COLOUR!). Dropping more than one ball radius
  below the screen is a fall (YOU FELL!).
- **Colour orb:** halfway between two gates; it always picks a colour different from the current one.
- **Stars:** one per gate, at the gate's centre (below a single bar).
- **Lives:** three (`MAX_LIVES`). After a crash or a fall the ball respawns 70 px below the first gate
  not yet passed, keeping its colour, and waits for a tap; the first hop then gives 1.2 s of
  invulnerability, shown by blinking (`PlayScene.ts:113`, `:130`).

## How a round ends

- **Loss:** the third crash or fall: `endGame({ title: reason, delay: 1000 })` at
  `games/color-gate/PlayScene.ts:261`. The result heading is the reason of the last death:
  WRONG COLOUR! / YANLIŞ RENK! (`:157`, checked in `gates.ts:185` ring, `:190` bar) or YOU FELL! / DÜŞTÜN! (`PlayScene.ts:148`).
  `win` is never passed.
- **Win:** none. The climb is endless.
- **Other:** quitting from the pause menu.
- Rewarded ads: no `ads` block in `main.ts`, so no continue and no double-score offer.

## Progression and difficulty

Every five gates passed raises the level (banner, fanfare, white flash). The level adds gate kinds,
spin and slide speed and shortens the spacing; spin is capped from level 13, slide from level 12 and
spacing from level 10. No Easy/Normal switch, no saved progress.

## Scoring and records

- Star: 10 × the current level (`PlayScene.ts:185`).
- Level-up: 25 × the new level (`PlayScene.ts:232`).
- Passing a gate by itself scores nothing.
- The run total is the score sent in GHA_END and kept as the best; higher is better. A STARS chip on
  the second HUD row counts stars collected.

## Modes

Solo only.

## Content

Endless generated gates: random kind (weighted by level), random colour order, start angle and
direction. All in `PlayScene.ts`; neon art in `art.ts`.

## Session length

A gate takes 2–4 s for a careful player. An average run loses its three lives somewhere in levels
3–6 (10–30 gates), so 1–3 minutes.

## Presentation

2D, modern style. A night sky with two parallax star layers, neon arcs and bars drawn in `art.ts`, a
glowing ball with a particle trail, shock rings on passes and level-ups, a glass level banner in the
theme's face. The course (gate generation, turning and sliding, the colour under the ball) lives in
`gates.ts`, shared by the Play scene and the menu's backdrop. Kenney platformer star; Junkala hop,
coin, switch, fanfare and damage sounds, a Kenney glass shatter on a crash. No platform character.

- **Orientation:** adaptive (version 1.3). The hop height, gate spacing and the camera that keeps the
  ball 56 % down the 1280-unit field are tuned for a tall view, so both shapes show the same 720 × 1280
  field (`frame.ts`):
  - **Portrait (phones):** the field fills the screen, exactly as before: score, level and lives
    chips on the top row, the stars chip under the score.
  - **Landscape (desktops, tablets):** the main camera draws the same field scaled to the screen
    height (0.5625) in the middle; a second camera draws the screen-fixed pieces at full size
    (`framePlay`). The night sky and star layers continue dimmed on both sides, with a neon tube in the
    four gate colours down each edge of the field. The left panel holds the score, stars and level
    chips and a NEXT LEVEL card with a pip per gate of the level; the right panel the lives, pause and
    best chips and a YOUR COLOUR card (the ball in its colour over the four colours, the current one
    ringed) (`panels.ts`). The tap hint and the level banner sit on the screen camera at full size;
    the flashes cover the field only. Rules, speeds and difficulty are the same in both shapes.
- **Menu theme** (`theme.ts`, version 1.2): neon rings in a violet night, in Righteous. Buttons are neon
  gates: dark glass pills rimmed by a glowing tube (PLAY's tube runs through the four gate colours with
  the ring's gaps, the others glow purple); the track is a dark glass slot, the board a pane of the
  night. A neon tube broken into arcs of the four colours runs round the screen with a colour-switcher
  orb in each corner; the how-to is a night-glass card with a ring's arcs rising behind the text and a
  star on its top edge; the emblem is the four-colour ring with the ball hopping through it. Pause and
  result screens wear the same skin (the death reason in pink on the night card).
- **Menu backdrop** (`demo.ts`): attract mode. A bot hops through the real course, a few levels in
  (8 to 22 gates made, so bars, doubles and small rings are in the mix), drawn by `gates.ts` and
  `art.ts` where the Play scene puts them. Near the top of each hop it plays the next half second
  forward against the turning rings and sliding bars and hops only when its colour will meet its
  colour; it takes the stars and colour switchers on the way. A crash or a fall shatters the ball and a
  new course starts after 1.4 s (also after 60 gates). No sound, score, lives, best or platform calls;
  it sits in containers at depth -100 and stops with the menu. In landscape it keeps the 720 × 1280
  field, framed in the middle on a camera of its own under the transparent menu camera, with the
  dimmed night and the neon frame on both sides (`frameDemo`).

Since 1.3.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/color-gate/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
