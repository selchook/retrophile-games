---
slug: ufo-abduction
title: { en: UFO Abduction, tr: UFO Kaçırma }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The saucer takes its third hit from a missile or a plane.
won_flag: never
levels: endless (quota of 5 + 2 × level animals per level)
session: 2–5 min (levels of 30–60 s, most runs end on levels 4–6)
score: Animal value (×3 golden) × combo up to ×5 per abduction, plus 100 × level per completed level.
issues: 0
---

# UFO Abduction — game design document

## Pitch

Fly a flying saucer over a farm at night and lift animals into it with a tractor beam, while the
farmers fire homing missiles and send planes after you.

## Goal

In one run: meet each level's animal quota and survive as many levels as possible. Over many runs:
a higher score, driven by heavy animals, golden animals and quick combos.

## Core loop

1. Fly over an animal walking on the ground.
2. Hold the beam: the saucer slows, energy drains, the animal rises.
3. It reaches the ship: points, combo if quick; let go to recharge.
4. Dodge the missiles and planes announced by warnings; fill the quota to level up.

## Controls

- **Touch:** a floating joystick on the left half flies the saucer; hold the beam button on the right
  to beam (core `Controls` with `joystick: true, buttons: ['A']` and the house `collect` icon, an
  arrow into a tray, `PlayScene.ts:63`). The stick and the button are screen controls, so they work
  the same in landscape: the stick anywhere on the left half of the screen, the button low in the
  right side panel, beside the field.
- **Keyboard:** arrows or WASD fly; hold Space, Z or Enter to beam. Esc or P pauses. On desktop the
  keys are drawn as key caps (`keyHelp` in `main.ts`) on the menu's how-to card and the pause strip,
  and along the bottom of the first round (`showKeyHelp`, `PlayScene.ts:77-80`; landscape: under the right pane).
- Gamepad: the stick and A through the core mapping.

## Rules and mechanics

- **Saucer:** moves in a band between y 190 and 700 on a 720×1280 board, 470 px/s, 250 px/s while
  beaming (`PlayScene.ts:270`). Three hit points, shown as lives; the sprite shows damage.
- **Beam and energy:** beaming drains `15 + level` energy per second (`PlayScene.ts:261`); otherwise
  it recharges 22 per second (`:267`). At 0 the beam is OVERHEATED and locked until the bar is back
  to 30 (`:256`). The beam is a cone from the saucer to the ground.
- **Animals:** nine kinds with points and weight (`field.ts:11-21`): chick 10, chicken 15, pig 25,
  cow 40 from level 1; rabbit 20 and duck 15 from level 2; goat 30 and horse 45 from level 3; elephant
  90 from level 4. They walk at `45–85 + 7 × level` px/s, turn at random and leave the field at the
  edges. Up to `min(4 + level, 9)` are on the field at once (`PlayScene.ts:296`).
- **Lifting:** an animal in the beam rises at `470 / weight` px/s and is pulled toward the centre
  (`field.ts:150-181`); it is abducted when it reaches the saucer. If the beam slips off, or the saucer is hit,
  it falls back and walks on.
- **Golden animals:** from level 2, 8 % of spawns (`field.ts:112`); triple points and a full energy refill.
- **Combo:** each abduction within 2.5 s of the last raises the multiplier by one, up to ×5 (`PlayScene.ts:176`).
- **Missiles:** a red warning sign flashes on the ground within ±260 px of the saucer, then a missile
  launches 0.95 s later at `330 + 22 × level` px/s (`PlayScene.ts:222`). It homes in (turn rate `0.9 + 0.18 × level`
  rad/s) only while it is below the saucer (`field.ts:185-197`), and fizzles after 5 s. Interval
  `max(0.9, 3.4 − 0.32 × level)` s ±30 % (`PlayScene.ts:319`); from level 4 a 30 % chance of a second missile.
- **Planes:** from level 2, after a yellow arrow flashes at the edge, a plane crosses at the saucer's
  height ±110 px at `520 + 35 × level` px/s (`PlayScene.ts:242`); interval `max(2.2, 8 − 0.7 × level)` s ±25 % (`:323`).
- **Hits:** a missile or plane hit costs one hit point and gives 1.8 s of invulnerability (`PlayScene.ts:145`).
- **Level up:** at the quota `5 + 2 × level` (7, 9, 11 ...) (`PlayScene.ts:111-113`): +100 × level, all missiles are
  cleared, the next missile waits 2.5 s, and one hit point is repaired (REPAIRED +1) if damaged (`PlayScene.ts:193-211`).

## How a round ends

- **Loss:** the saucer's third hit: `endGame({ delay: 1200 })` at `games/ufo-abduction/PlayScene.ts:162`.
  No `win` and no title, so the result screen shows the core "GAME OVER" heading.
- **Win:** none. Levels never end; the run only ends in a loss.
- **Other:** quitting from the pause menu.
- Rewarded ads: no `ads` block in `main.ts`, so no continue and no double-score offer.

## Progression and difficulty

Each level raises the quota by 2, the animal count and walking speed, the beam's drain, missile
speed, turn rate and frequency (floor 0.9 s at level 8), and plane speed and frequency (floor 2.2 s at
level 9). New animals arrive on levels 2, 3 and 4, planes on level 2, double missiles on level 4.
The level-up repair keeps a skilled player alive. No Easy/Normal switch, no saved progress.

## Scoring and records

- Abduction: `animal points × (3 if golden) × combo` (`PlayScene.ts:178`). A cow at ×5 is 200; a golden
  elephant at ×5 is 1350.
- Level complete: 100 × the level just finished (`PlayScene.ts:194`).
- The run total is the score sent in GHA_END and kept as the best; higher is better.

## Modes

Solo only.

## Content

Endless generated levels; random animal spawns, missile and plane timing. Nine Kenney animals.

## Session length

Level 1 needs 7 animals at roughly 4–6 s each, later quotas of 9–13 take 45–60 s with hazards in the
way. An average player loses the third hit around levels 4–6 (the repair on every level-up stretches
runs), so 2–5 minutes.

## Presentation

Since 1.2.2 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/ufo-abduction/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

2D, modern style. A drawn night sky with moon, hills and barn; Kenney Alien UFO saucer (with damage
frames), Animals (round), Tappy Plane planes and smoke, Platformer grass. A drawn missile, warning
sign and arrow. Junkala laser, coin, alarm, missile and explosion sounds, an NES jingle on level-up.
HUD chips for CAUGHT x/quota and ENERGY. No platform character.

- **Orientation: adaptive** (`frame.ts`). The farm is always 720 × 1280 game units: the saucer's
  flight band (y 190–700) over the tall drop to the grass sets how long a lift takes, how far a
  missile climbs before it reaches the saucer and how much warning a plane's arrow gives, so both
  shapes fly the same field.
  - Portrait (phones): the farm is the screen, exactly as before.
  - Landscape (desktops, tablets): the main camera shows the whole farm in a middle column at
    0.5625 (720 high), a second, unzoomed camera draws the screen-fixed pieces (`FieldFrame`). The
    night sky, its stars, the far hills and the grass run on to the screen's edges and a band of the
    saucer's riveted hull with chasing lights runs down each edge of the farm (`sides.ts`). Left:
    score, level and CAUGHT chips over a pane of night sky listing what each animal is worth (the
    ones not out yet at the level dimmed) and the golden ×3; right: hearts, pause and the ENERGY
    chip over a pane with the saucer emblem, the beam button (touch) or the key caps (desktop) under
    it. The level banner shows at screen size over the farm (`PlayScene.ts:127`), the flashes cover
    the farm only and sounds pan by where they happen on the screen. The menu's attract mode is
    framed the same way, with the night farm and the hull bands beside it (no panes).
- **Menu theme** (`theme.ts`, `menuTheme` in `main.ts`): a 1950s drive-in B-movie poster in Lobster.
  A mint-green script logo with a moon-cream rim over the saucer beaming a cow up in front of the
  moon; buttons are saucer hulls (a polished pill, a glass gleam, running lights along the rim; PLAY
  the beam's green, the rest violet); a band of riveted hull with chasing lights round the screen
  with a little beaming saucer in each corner; the how-to on a pane of night sky with the moon and a
  beam from above. The pause and result screens and the HUD chips wear the same look.
- **Menu backdrop** (`demo.ts`, `menuDecor`): an attract mode. The real farm (`field.ts`, shared
  with the Play scene: sky, grass, animals and how they walk, lift and fall, the beam, the homing
  missiles) at a level 2–4 already under way, with the Play scene's spawn counts, warning markers,
  arrows, speeds and timings. A bot hovers over the best animal in reach and holds the beam while the
  energy lasts, slides away from rising missiles and leaves a plane's row; levels go up on the quota.
  After the third hit the saucer blows up and a new run starts quietly. No sound, score, best or
  platform calls; everything sits below the menu's vignette and stops with the menu.

## Open questions and issues

None found.
