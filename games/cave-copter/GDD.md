---
slug: cave-copter
title: { en: Cave Copter, tr: Mağara Helikopteri }
engine: phaser
orientation: portrait
structure: endless
modes: [solo]
win: none
ends_when: The helicopter takes its third bump against a wall or rock spike.
won_flag: never
levels: endless
session: 30–90 s (speed 300→640 px/s; 1,000 m takes about 28 s)
score: One point per metre flown, +25 per star, +100 per new 400 m zone.
issues: 0
---

# Cave Copter — game design document

## Pitch

A one-button helicopter flight through an endless, winding cave. Hold to climb, let go to sink, and
thread the copter past the walls and rock spikes as the tunnel narrows and speeds up.

## Goal

Fly as far as possible in one run. Over many runs, beat the best score (metres plus bonuses).

## Core loop

Hold / release to set height → follow the tunnel's bends → slip past a spike on its free side →
grab stars on the way → survive into the next zone.

## Controls

- **Touch:** hold a finger anywhere on the screen to climb, lift it to drop. The top-right
  130×130 px corner (pause button) does not count as a press (`PlayScene.ts:121-124`). There are no
  on-screen buttons; `Controls` is built without a joystick or buttons (`PlayScene.ts:120`).
- **Keyboard:** Space, Z or Enter (the `Controls` A button) or ↑ / W hold to climb
  (`PlayScene.ts:243`). Esc or P pauses.
- **Gamepad:** house mapping (A = Space climbs, Start pauses).

## Rules and mechanics

- **Field:** fixed portrait 720×1280. The helicopter sits at screen x = 180 and the cave scrolls
  past it. The cave is built from 24 px slices, each with a ceiling and floor height
  (`PlayScene.ts:159-205`). The ceiling never rises above y = 110 (HUD band).
- **Start:** the copter hovers with "HOLD TO FLY UP" until the first press (`PlayScene.ts:247-257`).
- **Flight physics:** holding accelerates upward at 2,100 px/s², releasing pulls down at 1,500 px/s²;
  vertical speed is clamped to −620…+720 px/s (`PlayScene.ts:260-262`). The copter tilts with its
  vertical speed.
- **Cave shape:** the gap starts at 820 px and eases towards `max(minGap, 820 − 0.035·x)` where
  `minGap = max(280, 340 − 0.001·x)` (x in px). The centre line picks a new random target every
  8–22 slices and moves towards it at most `min(26, 9 + 0.0012·x)` px per slice, so bends get
  steeper. Each wall point gets ±8 px of jag.
- **Rock spikes:** from the ceiling or floor (50/50), one every `max(380, 1000 − 0.02·x)` + 0–300 px.
  Height is 30–52% of the local room, at least 120 px, but never more than the room minus 230 px,
  so a spike always leaves 230 px free beside it (`SPIKE_CLEAR`, `PlayScene.ts:9`). Below a 350 px
  room the spikes get shorter (about 110 px in a 340 px tunnel, 70 px in a 300 px one), and one that
  would be under 60 px is not placed (`SPIKE_MIN`, `PlayScene.ts:10`; `PlayScene.ts:178-193`): they
  thin out from about 4,000 m, and once the tunnel is at its 280 px floor (6,000 m) only about one
  spike in ten is tall enough to be placed. Collision is a triangle 62% of the 86 px drawn width.
- **Stars:** one every 500–900 px, at mid-tunnel ±60 px, skipped if a spike is within 120 px.
  Pickup radius 52 px; +25 points (`PlayScene.ts:195-204`, `:315-323`).
- **Hits:** seven sample points on the copter outline (rotated with it) are tested against the
  walls and spikes every frame (`PlayScene.ts:330-343`). A hit costs one of 3 HP, flashes and shakes
  the screen and knocks the copter away from the surface (vy 260 down from the ceiling, −420 up from
  the floor). For 2.2 s after a hit the copter blinks, cannot be hurt, and the walls push it back
  (40 px margin) instead of hurting it (`PlayScene.ts:215-226`, `:263-269`). At 1 HP a low-health
  alarm plays once.
- **Zones:** every 4,000 px (400 m) a new zone starts: a "ZONE n" banner, a fanfare, +100 points and
  a new palette. Five biomes cycle: brown rock, mossy green, ice, snow, red/lava
  (`PlayScene.ts:16-22`, `:284-297`).

## How a round ends

- **Win:** none. The game has no win condition; `endGame` is never called with `win: true`.
- **Loss:** the third hit (HP reaches 0) calls `crash()`, which plays the crash animation and
  calls `this.endGame({ delay: 1000 })` — `games/cave-copter/PlayScene.ts:238`. No `win`, no title,
  so the result screen shows the core "GAME OVER" / "OYUN BİTTİ".
- **Other:** quitting from the pause menu (MENU or RETRY) leaves without a result screen. There is
  no timer.
- **Ads:** the game definition has no `ads` field (`main.ts`), so no rewarded continue and no
  double-score offer.

## Progression and difficulty

All within a run, driven by distance x (px); nothing carries across runs except the best score.

| Parameter | Start | Ramp | Reaches limit |
|---|---|---|---|
| Scroll speed | 300 px/s | +0.012 per px | 640 px/s at ~2,830 m |
| Tunnel gap | 820 px | −0.035 per px | ~340 px at ~1,370 m, then 280 px at 6,000 m |
| Max bend per slice | 9 px | +0.0012 per px | 26 px at ~1,420 m |
| Spike spacing | 1,000–1,300 px | −0.02 per px | 380–680 px at 3,100 m |
| Spike height | 30–52% of the room, ≥ 120 px | shorter once the room is under 350 px | about 1 in 10 placed at 6,000 m |

There is no Easy/Normal switch (no `difficulty` in the definition) and no menu option.

## Scoring and records

Score = `floor(distance px / 10)` metres + bonus, where bonus is +25 per star and +100 per new zone
(`PlayScene.ts:288-289`, `:300-304`, `:316-317`). The HUD centre shows metres, the score chip shows
the total, the lives chip shows HP. Higher is better; the final score goes to GHA_END and the best.

## Modes

Solo only.

## Content

One endless procedural cave (`genSlice` in `PlayScene.ts`), seeded by the core `rng`; five colour
biomes cycling every 400 m. The helicopter, rotor and parallax back-rock layer are drawn in code
(`makeTextures`, `PlayScene.ts:24-57`); spikes, stars and puffs are Kenney Tappy Plane sprites.

## Session length

An average run lasts about 30–90 s. Estimate: speed is `300 + 0.012x` px/s, so 1,000 m takes about
28 s and 2,000 m about 48 s; with only three bumps and a tunnel down to ~340 px by 1,370 m, most
runs end between 500 and 2,500 m.

## Presentation

2D, retro style (genres include `retro`: Press Start 2P / Pixelify Sans, scanlines), fixed portrait.
Kenney Tappy Plane rock and star art (`kenney/tappy-plane`), code-drawn helicopter and cave walls
with an edge line per biome, a tinted parallax layer, exhaust puffs while climbing. Sounds from
`oga/junkala-sfx`: coins for stars, explosions for hits and the crash, a fanfare per zone, a looping
helicopter rotor whose pitch rises under thrust, a low-health alarm. Core music. No platform
character.

## Open questions and issues

None found.
