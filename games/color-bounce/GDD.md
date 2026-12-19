---
slug: color-bounce
title: { en: Color Bounce, tr: Renkli Zıplama }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The ball lands on a colour that does not match its own (one wrong landing ends the run).
won_flag: never
levels: endless
session: 0.5–2 min (one landing per 0.95 s at first, 0.58 s from floor 44; most runs end between floors 15 and 60)
score: 10 points per bar landed on, plus 50 every 10 floors.
issues: 0
---

# Color Bounce — game design document

## Pitch

A ball hops up a tower of coloured bars on its own. You only change its colour while it flies, so it
lands on its own colour under the white marker. Quick, one-touch, and every new bar type asks a
slightly different question.

## Goal

In one round: climb as many floors as possible without one wrong landing. Over many rounds: beat the
best score (the floor count, in points).

## Core loop

1. The ball takes off for the next bar by itself; a white triangle marks where it will land.
2. Read the colour (and symbol) under the marker, which may be moving or shrinking.
3. Step the ball's colour left or right through the cycle until it matches.
4. Land, bounce, score; the next jump starts at once and is a little faster.

## Controls

- **Touch:** tap the left half of the screen for the previous colour, the right half for the next
  (`PlayScene.ts:83`). Taps in the top-right corner of the screen (the last 120 px, y < 130) are
  ignored so the pause button works. The half is read in field units (`toField`, `frame.ts`): in
  landscape a tap on a side panel counts as its half.
- **Keyboard:** ←, A, ↓, S = previous colour; →, D, ↑, W, Space, Z = next colour (`PlayScene.ts:89`).
  Esc / P pause (core). The menu's HOW TO PLAY card and the pause strip show these keys as key caps on desktop (`keyHelp`, `main.ts:29`), and the first round on a desktop shows them once along the bottom (`showKeyHelp`, `PlayScene.ts:74`); otherwise a two-line hint (touch or keyboard wording) pulses between the start pad and the colour strip until the first press.
- The first press of any of these starts the climb instead of changing colour (`PlayScene.ts:130`).
- Gamepad: the house mapping (A = Space = next colour).

## Rules and mechanics

- **Ball:** radius 26 px, drawn in its colour with the colour's symbol on it. Its flight from bar to
  bar is a fixed arc 165 px high, lasting `max(0.58, 0.95 − floor × 0.0085)` seconds
  (`tower.ts:47`, `PlayScene.ts:152`). The player never steers; only the colour changes.
- **Colours:** a cycle of 3 at the start, 4 from floor 18 and 5 from floor 45 (`tower.ts:39`,
  `PlayScene.ts:218`). Each colour has a symbol (circle, square, triangle, diamond, plus; `symbols.ts`). A strip
  at the bottom shows the cycle with the current colour enlarged; a "NEW COLOUR!" banner and a
  power-up sound announce a new one.
- **Bars** (230 px apart, 34 px thick, width `max(210, 330 − 2.2 × floor)`), placed at least 110 px
  sideways from the previous bar (`tower.ts:70`):
  - **pad:** the grey start bar (floor 0).
  - **solid:** one colour; the marker is up to 50 px off centre.
  - **split** (from floor 7): two colours side by side; from floor 30, 60% of split bars swing their
    border by 40–70 px (`tower.ts:96`). The marker is 28–60 px to one side of the border.
  - **strip** (from floor 13): 112 px segments of up to 4 colours sliding sideways at
    `min(260, 110 + 3 × floor)` px/s.
  - **fade** (from floor 22): a centre colour on a different edge colour. The centre shrinks while the
    ball flies to it, vanishing either mid-flight (45–70% of the flight) or after the landing
    (145–190% of it), 50/50 (`PlayScene.ts:156`).
  - After floor 7, a solid bar is followed by a non-solid one half of the time; from floor 32 strips
    and splits are weighted more.
- **Landing** (`PlayScene.ts:192`, `tower.ts:151`): forgiving; the ball matches when its colour is anywhere under its
  centre or 18 px either side. A match scores, squashes the ball and bar, and launches the next jump
  immediately. A mismatch shatters the ball.

## How a round ends

- **Loss (the only end):** the ball lands on a colour other than its own, or off the bar.
  `games/color-bounce/PlayScene.ts:253`, `endGame({ title: t('wrong'), delay: 1100 })`, no `win`.
  The result screen title is "WRONG COLOUR!" / "YANLIŞ RENK!".
- **Win:** none. The game is endless and has no win state; `win: true` is never passed.
- **Other:** quitting from the pause menu returns to the menu without a result screen.
- **Ads:** the definition (`main.ts`) has no `ads` entry, so no continue and no doubled reward.

## Progression and difficulty

All within a round; nothing is saved but the best score.

| Floor | Change |
|---|---|
| 0–6 | 3 colours, solid bars only |
| 7 | split bars |
| 13 | sliding strips |
| 18 | 4th colour |
| 22 | fading centres |
| 30 | split borders swing |
| 32 | more strips and splits |
| 44 | jumps reach their fastest, 0.58 s |
| 45 | 5th colour |

Bars also narrow from 330 px towards 210 px (reached at floor 55) and strips speed up to 260 px/s
(floor 50). There is no difficulty option and no Easy mode.

## Scoring and records

- +10 per bar landed on (`PlayScene.ts:207`).
- +50 bonus every 10th floor, with a "100 METRES"-style banner (`PlayScene.ts:226`).
- The round's score (higher is better) is sent in GHA_END and kept as the best. The HUD's right chip
  shows the floor ("FLOOR n" / "KAT n").

## Modes

Solo only.

## Content

Fully generated: the tower is built 8 bars ahead of the ball from the floor number with the core's
`rng` (`PlayScene.ts:188`, `tower.ts:62`); there are no hand-made levels.

## Session length

A run is one jump per 0.6–0.95 s, so floor 30 is about 25 s in and floor 60 about 45 s. One mistake
ends it, and the menu's Play restarts at once; a typical round is under a minute, a good one two.

## Presentation

2D, modern style, a 720×1280 field, drawn entirely with Phaser graphics (bars, ball, symbols,
starfield, a gradient sky whose hue drifts as the tower grows). The tower (bar generation, the
colour under a point, the landing footprint, bar / ball / sky drawing) lives in `tower.ts`, shared by
the Play scene and the menu's backdrop. Particle bursts on every landing, shake, red flash and glass
shatter on death, a fanfare every 10 floors; the "NEW COLOUR!" and "100 METRES" banners use the
theme's face (`symbols.ts`). Sounds from `oga/junkala-sfx` and Kenney `sfx-impact`; music from the
core. No platform character.

- **Orientation:** adaptive (version 1.2). The tower's bar spacing (235), the hop arc and the camera
  that follows the ball 820 down the field are tuned for a tall view, so both shapes show the same
  720 × 1280 field (`frame.ts`):
  - **Portrait (phones):** the field fills the screen, exactly as before: score, floor and pause on
    the top row, the hint and the colour strip (the cycle, the current colour large, an arrow at
    each end) at the bottom.
  - **Landscape (desktops, tablets):** the main camera draws the same field scaled to the screen
    height (0.5625) in the middle; a second camera draws the screen-fixed pieces at full size
    (`framePlay`). The dusk sky goes on at both sides with the same hue drift and its stars, with
    a dark rim down each edge of the field. The left panel holds the score chip and a CLIMB card
    (the height in metres and a pip per floor towards the next 100 m bonus); the right panel the
    floor chip, pause and a BALL COLOUR card holding the colour strip with its two arrows under it
    (`panels.ts`, `buildStrip`). The hint and the banners sit on the screen camera at full size, the
    banners over the field where they were; the flashes cover the field only. Rules, speeds and
    difficulty are the same in both shapes.
- **Menu theme** (`theme.ts`, version 1.1): a candy tower at dusk in Shrikhand. Buttons are tower
  bars (glossy, the white streak, the bars' offset drop shadow, white symbol studs: PLAY is the red
  circle bar, the others the blue square bar); plates and the track are the night panel and the grey
  start pad. A sliding strip of the five colours runs round the screen with a ball in each corner;
  the how-to is a dusk-glass card with the landing marker on its top edge and the colours along its
  foot; the emblem is the ball hopping in a dotted arc onto a split bar. Pause and result screens
  wear the same skin (loss title in coral on the dusk card).
- **Menu backdrop** (`demo.ts`): attract mode. A bot climbs the real tower from a random floor
  between 9 and 28 (split and sliding bars already in play), drawn by `tower.ts` where the Play
  scene draws it. It reads the colour under the marker, predicts strips and swinging splits for the
  moment of landing and steps the ball's colour one press at a time; about one jump in 25 it
  misreads, the ball shatters and a new tower starts after 1.5 s (also after floor 70). No sound,
  score, best or platform calls; bars sinking towards the bottom row fade out; it sits at depth
  -95 and below and stops with the menu. In landscape it keeps the 720 × 1280 field, framed in the
  middle on a camera of its own under the transparent menu camera, with the dusk sky on both sides
  (`frameDemo`).

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/color-bounce/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
