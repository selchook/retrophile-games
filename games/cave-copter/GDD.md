---
slug: cave-copter
title: { en: Cave Copter, tr: Mağara Helikopteri }
engine: phaser
orientation: adaptive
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
  130×130 px corner (pause button) does not count as a press (`PlayScene.ts:62-65`); in landscape the side panels count
  too. There are no on-screen buttons; `Controls` is built without a joystick or buttons (`PlayScene.ts:59`).
- **Keyboard:** Space, Z or Enter (the `Controls` A button) or ↑ / W hold to climb
  (`PlayScene.ts:139`). Esc or P pauses. On desktop the keys are drawn as key caps (`keyHelp`,
  `main.ts:35-38`) in the menu's how-to card and the pause strip, and along the bottom of the first
  round (`showKeyHelp`, `PlayScene.ts:71`).
- **Gamepad:** house mapping (A = Space climbs, Start pauses).

## Rules and mechanics

- **Field:** 720×1280 world units in both orientations (`cave.ts:9`). The helicopter sits at screen x = 180 and the cave scrolls
  past it. The cave is built from 24 px slices, each with a ceiling and floor height
  (`cave.ts:132-180`, generated ahead of the scroll in `Cave.scrollTo`). The ceiling never rises above y = 110 (HUD band).
- **Start:** the copter hovers with "HOLD TO FLY UP" until the first press (`PlayScene.ts:143-153`).
- **Flight physics:** holding accelerates upward at 2,100 px/s², releasing pulls down at 1,500 px/s²;
  vertical speed is clamped to −620…+720 px/s (`cave.ts:30`, `PlayScene.ts:156-157`). The copter tilts with its
  vertical speed.
- **Cave shape:** the gap starts at 820 px and eases towards `max(minGap, 820 − 0.035·x)` where
  `minGap = max(280, 340 − 0.001·x)` (x in px). The centre line picks a new random target every
  8–22 slices and moves towards it at most `min(26, 9 + 0.0012·x)` px per slice, so bends get
  steeper. Each wall point gets ±8 px of jag.
- **Rock spikes:** from the ceiling or floor (50/50), one every `max(380, 1000 − 0.02·x)` + 0–300 px.
  Height is 30–52% of the local room, at least 120 px, but never more than the room minus 230 px,
  so a spike always leaves 230 px free beside it (`SPIKE_CLEAR`, `cave.ts:14`). Below a 350 px
  room the spikes get shorter (about 110 px in a 340 px tunnel, 70 px in a 300 px one), and one that
  would be under 60 px is not placed (`SPIKE_MIN`, `cave.ts:15`; `cave.ts:150-166`): they
  thin out from about 4,000 m, and once the tunnel is at its 280 px floor (6,000 m) only about one
  spike in ten is tall enough to be placed. Collision is a triangle 62% of the 86 px drawn width.
- **Stars:** one every 500–900 px, at mid-tunnel ±60 px, skipped if a spike is within 120 px.
  Pickup radius 52 px; +25 points (`cave.ts:168-177`, `PlayScene.ts:204-218`).
- **Hits:** seven sample points on the copter outline (rotated with it) are tested against the
  walls and spikes every frame (`cave.ts:203-217`, `PlayScene.ts:222-225`). A hit costs one of 3 HP, flashes and shakes
  the screen and knocks the copter away from the surface (vy 260 down from the ceiling, −420 up from
  the floor). For 2.2 s after a hit the copter blinks, cannot be hurt, and the walls push it back
  (40 px margin) instead of hurting it (`PlayScene.ts:111-122`, `:160-165`). At 1 HP a low-health
  alarm plays once.
- **Zones:** every 4,000 px (400 m) a new zone starts: a "ZONE n" banner, a fanfare, +100 points and
  a new palette. Five biomes cycle: brown rock, mossy green, ice, snow, red/lava
  (`cave.ts:21-27`, `PlayScene.ts:177-192`).

## How a round ends

- **Win:** none. The game has no win condition; `endGame` is never called with `win: true`.
- **Loss:** the third hit (HP reaches 0) calls `crash()`, which plays the crash animation and
  calls `this.endGame({ delay: 1000 })` — `games/cave-copter/PlayScene.ts:134`. No `win`, no title,
  so the result screen shows the core "GAME OVER" / "OYUN BİTTİ".
- **Other:** quitting from the pause menu (MENU or RETRY) leaves without a result screen. There is
  no timer.
- **Ads:** the game definition has no `ads` field (`main.ts`), so no rewarded continue and no
  double-score offer.

## Progression and difficulty

All within a run, driven by distance x (px); nothing carries across runs except the best score.

| Parameter | Start | Ramp | Reaches limit |
|---|---|---|---|
| Scroll speed (`cave.ts:32`) | 300 px/s | +0.012 per px | 640 px/s at ~2,830 m |
| Tunnel gap | 820 px | −0.035 per px | ~340 px at ~1,370 m, then 280 px at 6,000 m |
| Max bend per slice | 9 px | +0.0012 per px | 26 px at ~1,420 m |
| Spike spacing | 1,000–1,300 px | −0.02 per px | 380–680 px at 3,100 m |
| Spike height | 30–52% of the room, ≥ 120 px | shorter once the room is under 350 px | about 1 in 10 placed at 6,000 m |

There is no Easy/Normal switch (no `difficulty` in the definition) and no menu option.

## Scoring and records

Score = `floor(distance px / 10)` metres + bonus, where bonus is +25 per star and +100 per new zone
(`PlayScene.ts:183`, `:195-198`, `:208`). The HUD centre shows metres (in landscape the left panel's DIST chip), the score chip shows
the total, the lives chip shows HP. Higher is better; the final score goes to GHA_END and the best.

## Modes

Solo only.

## Content

One endless procedural cave (`genSlice` in `cave.ts`), seeded by the core `rng`; five colour
biomes cycling every 400 m. The helicopter, rotor and parallax back-rock layer are drawn in code
(`makeTextures`, `cave.ts:36-67`); spikes, stars and puffs are Kenney Tappy Plane sprites.

## Session length

An average run lasts about 30–90 s. Estimate: speed is `300 + 0.012x` px/s, so 1,000 m takes about
28 s and 2,000 m about 48 s; with only three bumps and a tunnel down to ~340 px by 1,370 m, most
runs end between 500 and 2,500 m.

## Presentation

2D, retro style (genres include `retro`: Press Start 2P / Pixelify Sans, scanlines), adaptive (portrait on phones, landscape on desktops and tablets; see Orientation).
Kenney Tappy Plane rock and star art (`kenney/tappy-plane`), code-drawn helicopter and cave walls
with an edge line per biome, a tinted parallax layer, exhaust puffs while climbing. Sounds from
`oga/junkala-sfx`: coins for stars, explosions for hits and the crash, a fanfare per zone, a looping
helicopter rotor whose pitch rises under thrust, a low-health alarm. Core music. No platform
character. Since 1.2.2 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/cave-copter/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

The cave (generator, walls, spikes, stars, zone colours, back rocks, helicopter and its collision
outline) lives in `cave.ts`, shared by the Play scene and the menu's attract mode.

- **Menu theme** (`theme.ts`, `main.ts:33`): a lantern-lit mine shaft in the retro look (Press
  Start 2P with the house's Turkish İ, Ö, Ü). Bolted mine plates with stepped pixel corners and hard
  bevels (PLAY ember orange, the rest dark rock; the wide keys carry hazard stripes), a groove of
  cave with an ember line for the switches, timber props with nails round the screen and a glowing
  lantern in each corner, the how-to on a slab of cave rock, and a pixel helicopter flying out
  between stalactites and stalagmites as the logo's emblem. The pause and result screens use the
  slab (ember GAME OVER heading); the HUD chips are little rock slabs with an ember line.
- **Live backdrop** (`demo.ts`, `main.ts:31`): attract mode. A bot flies the real helicopter through
  the real cave with the Play scene's lift, sink, speed ramp, generator and collision: it aims for
  the tunnel's middle a little ahead, or for the free side of a coming spike, and holds whenever the
  copter would sink below that line; now and then it drifts off the line and scrapes a wall, and a
  new flight starts quietly somewhere in the first five zones. It opens mid-cave, sits at depth
  −200…−180 under the theme's vignette, never touches the score, best, sound or platform, and stops
  with the menu.
- **Orientation:** adaptive since 1.2 (owner request). The tunnel gap (820 → 280 px), the ceiling
  band, the spike spacing and the scroll speed are tuned for the tall 720×1280 field, so the field
  never changes shape: the cave is generated and tested in `cave.ts`'s `W` × `H` in both shapes, and
  the copter sees the same 540 px ahead.
  - **Portrait (phones):** the field fills the screen exactly as before 1.2 (same HUD, same menu).
  - **Landscape (desktops, tablets):** the cave is framed (`frame.ts` `framePlay`): the main camera
    draws it scaled to the screen height (0.5625, 405×720 px) in the middle with an ink-and-ember
    frame; a second camera draws everything fixed to the screen (HUD chips, hearts, pause button,
    scanlines, key help) unscaled. Hit, crash and zone flashes are drawn inside the cave
    (`PlayScene.ts:101-105`). The side panels (`panels.ts`) stand on the cave's back rocks in the
    zone's colours, drifting with the scroll: on the left the score and DIST chips and the zone card
    (clay, moss, ice, snow, lava: the current zone marked, a bar filling towards the next +100); on
    the right the hearts, the BEST chip and the flight card (speed in m/s with a bar to the top
    speed, stars picked up, bonus so far). They only show what the run already tracks.
  - **Menu backdrop (landscape):** the attract flight keeps the same field on a camera of its own
    (`frame.ts` `frameDemo`), drawn under the menu's camera in the middle, the back rocks continuing
    dimmed on both sides.

## Open questions and issues

None found.
