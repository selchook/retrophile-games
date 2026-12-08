---
slug: tappy-plane
title: { en: Tappy Plane, tr: Pıt Pıt Uçak }
engine: phaser
orientation: portrait
structure: endless
modes: [solo]
win: none
ends_when: The plane touches a rock, the ground or the ceiling (one life).
won_flag: never
levels: endless
session: 20–60 s (1.7 s per gap at the start, 1 s at full speed; most runs end at 10–30 gaps)
score: 10 per gap passed, +25 per star, +50 / +100 / +250 medal bonuses at 10 / 25 / 50 gaps.
issues: 0
---

# Tappy Plane — game design document

## Pitch

A one-tap flier: every tap lifts a little red propeller plane, gravity pulls it back down, and you
thread it through the gap between pairs of rock spires for as long as you can.

## Goal

Pass as many gaps as possible in one flight and collect the bronze, silver and gold medals on the
way. Over many runs, beat the best score.

## Core loop

Tap to flap → read the next gap's height → fall and flap into it → pass (+10) → maybe grab the star
between gaps → repeat, a little faster and tighter each time.

## Controls

- **Touch:** tap anywhere to flap; the top-right 130×130 px corner is left to the pause button
  (`PlayScene.ts:44-47`). No on-screen buttons.
- **Keyboard:** Space, ↑, W, Z or Enter flaps; key repeat is ignored, so every flap is a new press
  (`PlayScene.ts:48-51`). Esc or P pauses. On desktop the keys are drawn as key caps
  (`keyHelp`, `main.ts:46-49`) in the menu's how-to card and the pause strip, and along the bottom of
  the first round (`showKeyHelp`, `PlayScene.ts:53`).
- **Gamepad:** house mapping (A = Space flaps, Start pauses).

## Rules and mechanics

- **Field:** fixed portrait 720×1280. A 110 px ground strip at the bottom and a mirrored ceiling
  strip at the top; 74 px of each is solid (`EDGE`).
- **Get ready:** the plane bobs at 45% height with "GET READY / Tap to fly" until the first tap
  (`PlayScene.ts:32-39`, `:157-160`). The world scrolls at 140 px/s but nothing spawns.
- **Plane physics:** gravity 2,050 px/s², fall speed capped at 950 px/s; a flap sets the vertical
  speed to −700 px/s (it does not add) (`world.ts:32-33`, `PlayScene.ts:66`, `world.ts:150-156`). The nose tilts from
  −28° to 75° with vertical speed. Collision body: a 27 px circle.
- **Rock pairs:** one pair every 470 px (`SPACING`), 150 px wide, gap centre random between the
  edges with a 70 px margin (`world.ts:99-118`). Rock collision uses two triangles matching the
  spire art (`world.ts:134-142`).
- **Moving gaps:** from 18 gaps on, a new pair moves with chance `min(0.7, 0.25 + 0.02·(gaps−18))`;
  it swings up and down (period ~3.5 s) with amplitude `min(room + 40, 60 + 2.5·(gaps−18))` px
  (`world.ts:104-105`, `:127-131`).
- **Stars:** 45% of pairs spawn a star halfway to the next pair at a random height; pickup radius
  55 px, +25 (`world.ts:112-115`, `PlayScene.ts:185-196`).
- **Passing:** once a pair's centre is 75 px behind the plane it counts as passed: +10 and the GAPS
  counter goes up (`PlayScene.ts:83-91`).
- **Medals:** at exactly 10, 25 and 50 gaps a bronze, silver or gold medal pops up with +50, +100 or
  +250 (`world.ts:27`, `PlayScene.ts:93-103`).
- **Biomes:** every 12 gaps the ground, ceiling, rock art and sky tint change: grass → dirt → snow →
  ice → grass (`world.ts:21-26`, `PlayScene.ts:105-111`).
- **Lives:** one. Any contact ends the flight.

## How a round ends

- **Win:** none. The game is endless and `endGame` never passes `win: true`.
- **Loss:** touching a rock (`PlayScene.ts:177`) or the ground / ceiling band (`PlayScene.ts:198`)
  calls `crash()`, which calls `this.endGame({ delay: 1100, title: t('crashed') })` —
  `games/tappy-plane/PlayScene.ts:124`. The result screen heading is "CRASHED!" / "ÇAKILDIN!".
- **Other:** RETRY or MENU from the pause overlay; no timer.
- **Ads:** `ads: { continue }` is enabled (`main.ts:16`). Once per run, while the platform has ads on,
  the result screen offers a rewarded continue; `revive()` (`PlayScene.ts:131-148`) puts the plane
  back at 45% height, clears the rocks from 150 px behind to 360 px ahead of it and waits in
  "Tap to fly". No double-score offer.

## Progression and difficulty

Within a run, by gaps passed:

| Parameter | Start | Ramp | Limit |
|---|---|---|---|
| Scroll speed (`world.ts:41`) | 280 px/s | +4.5 per gap | 470 px/s from gap 43 |
| Gap height (`world.ts:43`) | 400 px | −4 per gap | 265 px from gap 34 |
| Moving-gap chance | 0 | 25% at 18, +2% per gap | 70% from gap 41 |
| Moving-gap amplitude | — | 60 px at 18, +2.5 per gap | limited by the room |

No Easy/Normal switch, no unlocks; only the best score carries over.

## Scoring and records

+10 per gap, +25 per star, medal bonuses +50 / +100 / +250 at 10 / 25 / 50 gaps. The HUD shows the
score chip and "GAPS n" in the centre chip. The final score is sent in GHA_END and kept as the best;
higher is better.

## Modes

Solo only.

## Content

One endless, randomly generated course (core `rng`), four biomes cycling every 12 gaps, three
medals. All art is the Kenney Tappy Plane pack (`kenney/tappy-plane`: background, ground strips,
rock spires, red plane animation frames, puffs, star, tap hint, medals).

## Session length

About 20–60 s. At the start a gap comes every 470 / 280 ≈ 1.7 s, at full speed every 1.0 s; a new
player usually crashes within 10–30 gaps (bronze to silver).

## Presentation

2D, retro style (genres include `retro`), fixed portrait. Kenney Tappy Plane art, propeller
animation at 18 fps, smoke puffs, bursts, shake and a red flash on the crash, a white flash per
biome change. Sounds from `oga/junkala-sfx` (jumps for flaps, coins for gaps and stars, an
explosion and a falling sound for the crash, a portal sound for biomes) and a Kenney 8-bit jingle
for medals. Music: the core's `level1` track during play (`main.ts:12`). No platform character.

The world (sky, ground and ceiling strips, spires, stars, plane, puffs, the flight numbers and the
collision) lives in `world.ts`, shared by the Play scene and the menu's attract mode.

- **Menu theme** (`theme.ts`, `main.ts:44`): a sunny airshow in the retro look (Press Start 2P with
  the house's Turkish İ, Ö, Ü). Riveted fuselage-panel buttons with stepped pixel corners and hard
  bevels (PLAY the plane's red with a pixel-plane decal, the rest grass green), earth slots under a
  grass line for the switches, a frame of airshow pennants with a gold medal in each corner, the
  how-to on the pack's parchment panel, and a pixel plane threading two spires as the logo's
  emblem. The pause and result screens use the parchment card (red CRASHED! heading); the HUD chips
  are little parchment plates, the pause button a red panel.
- **Live backdrop** (`demo.ts`, `main.ts:42`): attract mode. A bot flies the real plane through
  real rock pairs with the Play scene's gravity, flap, speed ramp, gap sizes, moving gaps and
  collision: it flaps whenever the plane would sink below its aim in the next gap and now and then
  misjudges one and crashes; a new flight then starts quietly 4–16 gaps into the course. It opens
  mid-flight, sits at depth −200…−160 under the theme's vignette, never touches the score, best,
  sound or platform, and stops with the menu.
- **Orientation:** stays portrait. The gap heights, spacing, flap strength and speed ramp are tuned
  for the tall 720×1280 field; a landscape field would change how much warning a gap gives.

## Open questions and issues

None found.
