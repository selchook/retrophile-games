---
slug: asteroid-storm
title: { en: Asteroid Storm, tr: Göktaşı Fırtınası }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The ship loses its last life (3 on Normal, 5 on Easy) to a rock, a UFO or a UFO shot.
won_flag: never
levels: endless (waves of 4 to 11 large rocks)
session: 3–6 min (a wave takes 30–60 s, most runs end on waves 5–8)
score: Rocks 20 / 50 / 100 by size, UFOs 200 or 1000, plus 100 × wave for each cleared wave.
issues: 0
---

# Asteroid Storm — game design document

## Pitch

The arcade classic: a small ship in a field of drifting rocks. Turn, thrust, coast and shoot; big
rocks split into faster pieces, everything wraps around the screen edges and UFOs bring bonus points.

## Goal

In one run: clear wave after wave before the last life is lost. Over many runs: a higher score, with
extra lives every 10,000 points (5,000 on Easy) keeping good runs going.

## Core loop

1. A wave of large rocks drifts in from the edges.
2. Turn and fire; each hit splits a rock (large → two medium → two small → dust).
3. Thrust in short bursts to dodge the faster debris; hyperspace out of a tight spot.
4. Screen empty and no UFO: WAVE CLEAR! bonus, the next wave starts 2.2 s later.

## Controls

- **Keyboard:** ← → or A / D turn (4.6 rad/s), ↑ or W thrusts, Space / Z / Enter fires (hold to
  auto-fire every 0.24 s), X or Shift jumps to hyperspace. Esc or P pauses. On desktop the keys
  are shown as key caps (`keyHelp` in `main.ts`): in the menu's HOW TO PLAY card, along the bottom
  of the pause screen and once over the first round (`showKeyHelp`, `PlayScene.ts:91`; in landscape under the right panel).
- **Touch:** a floating joystick on the left half points the ship where you push it (turning up to
  8 rad/s); pushed past 70 % and roughly lined up it also thrusts. On the right, the red house FIRE
  icon (a crosshair) fires and the blue DODGE icon (a swerving arrow) jumps to hyperspace (core
  `Controls` with `buttons: ['A', 'B'], buttonIcons: { A: 'fire', B: 'dodge' }`, `PlayScene.ts:82`). In landscape both buttons sit in the right panel under the points
  table, outside the field.
- Gamepad: core mapping (stick, A fires, B hyperspace).

## Rules and mechanics

- **Ship:** thrust 520 px/s², top speed 480 px/s, drag (speed × 0.55 per second), wraps at the edges.
- **Shots:** up to six in the air (`PlayScene.ts:231`), 820 px/s plus the ship's speed, 0.85 s life
  (`:236`); they wrap too.
- **Rocks:** radius 52 / 28 / 17. A wave spawns `min(3 + floor(lvl), 11)` large rocks along the edges,
  at least 260 px from the ship (`:182`). Speed `(60 + 45 × size + 9 × lvl) × random 0.7–1.3`
  (`:194`), so smaller pieces are faster.
- **UFOs:** from wave 2 (Easy: 3). The first comes after 18 s of play in that wave, then every
  `14–22 − min(6, wave)` s (`:436`). The big red one (200 points) fires in random directions every
  1.4 s. From wave 3 a small yellow one (1,000 points) appears with chance `min(0.75, 0.2 + 0.08 × wave)`
  (`:295`); it aims at the ship with a spread that tightens each wave and fires every
  `max(0.6, 1.2 − 0.05 × wave)` s. A UFO that touches a rock destroys both without score.
- **Hyperspace:** random position, speed zeroed, 0.6 s of cover, 3 s cooldown (`:240-243`).
- **Death:** touching a rock (the rock still breaks and scores, `:442`), a UFO (it dies and scores,
  `:444`) or a UFO shot. The ship respawns in the centre after 1.6 s with a shield (2.5 s; Easy 3.5 s).
- **Extra life:** every 10,000 points (Easy 5,000), EXTRA LIFE! banner. Checked after every rock or
  UFO destroyed (`checkExtraLife`, `PlayScene.ts:220`) and 1 s after a wave-clear bonus (`:462`).
- A heartbeat tone speeds up as the rocks thin out; a red vignette pulses on the last life.

## How a round ends

- **Loss:** the last life lost: `endGame({ delay: 1200 })` at `games/asteroid-storm/PlayScene.ts:278`.
  No `win` and no title: the result screen shows the core "GAME OVER" heading.
- **Win:** none. Waves never end.
- **Other:** quitting from the pause menu. A wave does not end while a UFO is still on screen; it
  follows once the UFO is shot or flies off.
- Rewarded ads: no `ads` block in `main.ts`, so no continue and no double-score offer.

## Progression and difficulty

- Within a run, `lvl = 1 + (wave − 1) × ramp` drives rock count (cap 11 from wave 8 on Normal) and
  rock speed (+9 px/s per wave, no cap). Small UFOs get more frequent and more accurate.
- **Easy / Normal** (`difficulty: true`, `TUNING` at `PlayScene.ts:19-22`): Easy has 5 lives, rocks at
  70 % speed, half the ramp, an extra life every 5,000, UFOs from wave 3 firing 1.6× slower, a 3.5 s
  shield. Easy runs are practice: the core keeps them off the best and the platform leaderboard.
- No saved progress.

## Scoring and records

- Large rock 20, medium 50, small 100 (`ROCK`, `field.ts:14-18`, paid at `PlayScene.ts:206`).
- Big UFO 200, small UFO 1,000 (`:312`).
- Wave clear: 100 × wave (`:458`).
- The run total is the score sent in GHA_END; the best counts Normal runs only. Higher is better.

## Modes

Solo, Easy or Normal.

## Content

Endless generated waves. Kenney Space Shooter ship, lasers, meteors (grey big/med/small), UFOs and
shield; nebula, planet and star layers drawn in `art.ts`. The drifting space, the rock table, the
edge wrap and the ship with its exhaust live in `field.ts`, shared by the Play scene and the menu.

## Session length

Wave 1 (4 rocks, 28 pieces in all) takes about 30 s; later waves with up to 11 big rocks take about
a minute. With 3 lives plus an extra one around 10,000 points an average player reaches wave 5–8:
3–6 minutes.

## Presentation

2D, retro style (the `retro` genre: Press Start 2P titles, Pixelify Sans body, CRT scanlines unless the platform draws its own).
Parallax nebula and stars, glow sprites with additive blending, rocks that break into cropped pieces,
dust and shock rings, a ribbon banner for waves, a hurt vignette. Junkala lasers, explosions, alarm
and portal sounds, a heartbeat tone. No platform character. The HUD chips are little vector
read-outs (the theme's `hud`).

- **Orientation:** adaptive (`frame.ts`). The wrap-around field's size sets how long rocks take
  to cross and how far a respawn is from the edges, so the field keeps its 720×1280 world in both
  shapes and only its framing changes:
  - **Portrait (phones):** the field is the screen, exactly as before; score, wave and lives chips
    along the top, the fire and hyperspace buttons bottom right.
  - **Landscape (desktops, tablets):** the main camera shows the whole field at 0.5625 in a 405 px
    column in the middle of the 1280×720 screen (`FieldFrame`), and a second, unzoomed camera draws
    the screen-fixed pieces. Objects that wrap leave and re-enter at the field's edges as before
    (the camera clips to the field). Beside the field the cabinet (`sides.ts`, painted once in the
    theme's look): the drift of rocks down both field edges and a vector-glass panel on each side.
    The left one holds the score chip, a WAVE chip and the storm emblem; the right one the lives
    chip, a points table (the three rock sizes, the big and the small UFO) and, on touch screens,
    the hyperspace and fire buttons side by side under it. The screen flash stays on the field
    (`fieldFlash`); sounds pan by the field's place on the screen.
  Speeds, spawn timing, reach and hit boxes are the same numbers in both shapes.
- **Menu theme** (`theme.ts`, `menuTheme` in `main.ts`): a vector-monitor cabinet. Press Start 2P
  (with the house's full-height Turkish İ, Ö, Ü), an ice-blue pixel logo with an orange rim over an
  emblem of a rock cracking under the blue ship's laser; long hexagonal plates with the vector
  monitor's double line (PLAY the ship's blue, the rest graphite, amber hover rim, cyan rim on the
  chosen switch segment); a drift of jagged pixel rocks round the screen with a boulder in each
  corner; the how-to on black glass between amber corner brackets. The pause and result screens
  wear the same card and border.
- **Live backdrop** (`demo.ts`, `menuDecor`): the attract mode. Real rocks with the Play scene's
  sizes, speeds and splits drift and wrap through the real space, the big UFO crosses and fires,
  and a bot flies the ship: it jumps through hyperspace (or turns away and burns) when a rock is
  about to hit, otherwise turns on the nearest rock with a little lead and fires, and thrusts back
  home when it drifts out. Its home is a little below the middle (the menu has PLAY in the middle).
  It opens mid-wave with some rocks already broken, loops waves 2–7 and starts over quietly after
  three lost ships. No sound, score, best or platform calls; everything sits at depth −120 to −95,
  under the menu's vignette, and stops with the menu. Landscape frames it like the Play scene
  (`menuFrame` in `frame.ts`: a field camera drawn before the menu's), with space and the drift of
  rocks beside it and no panels.

Since 1.4.2 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/asteroid-storm/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
