---
slug: axe-throw
title: { en: Axe Throw, tr: Balta Atışı }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The player loses the last of three lives by throwing an axe into one already in the log.
won_flag: never
levels: endless (a boss target every fifth stage)
session: 1.5–3 min (stages of 8–15 s, most runs end between stages 8 and 12)
score: 10 per stuck axe, 50 per apple, 20 × stage per cleared stage, 150 + 20 × stage per boss.
issues: 0
---

# Axe Throw — game design document

## Pitch

A one-button timing game: a log spins at the top of the screen and you throw axes up into it.
Every axe stays where it lands and turns with the log, so the free wood shrinks with each throw;
hit another axe and it bounces off with a clang.

## Goal

In one run: clear as many stages as possible before three clashes. Over many runs: a higher score,
which mostly means reaching later stages (the stage bonus grows with the stage number).

## Core loop

1. A stage starts: the log (or a boss target) pops in, the ammo chip under the score shows one gold
   axe per throw.
2. Watch the gap at the bottom of the log, tap to throw.
3. The axe sticks (points, wood burst) or clashes (life lost, axe gone).
4. When the column is empty the log bursts apart, the stage bonus is paid and the next stage starts.

## Controls

- **Touch / mouse:** tap anywhere except the pause button's top-right corner (`PlayScene.ts:40-43`).
- **Keyboard:** Space, ↑ or Z throws (`PlayScene.ts:44-46`); Esc or P pauses. On desktop the keys are
  listed as key caps (`keyHelp` in `games/axe-throw/main.ts`) in the menu's how-to card, along the
  pause screen and once along the bottom (in landscape on the left forest) when the first stage starts (`showKeyHelp`, `PlayScene.ts:48`).
- No on-screen buttons; one input only. Throws are ignored while an axe is in flight or a stage is
  changing (`busy`).

## Rules and mechanics

- **Log:** radius 150 px at the top of a 720×1280 board (the same world in both orientations). An axe flies up at 3000 px/s
  (`AXE_SPEED`, `games/axe-throw/field.ts:15`) and always hits the bottom point of the log, embedding 34 px.
- **Clash:** a new axe that lands within 0.24 rad (about 14°) of an axe already in the log clashes
  (`MIN_GAP`, `field.ts:14`): it spins away, costs one life, shakes and flashes the screen. The
  axe is lost but the stage goes on with the rest of the column.
- **Ammo per stage:** `min(11, 5 + floor(stage / 2))` (5 on stage 1, 11 from stage 12); a boss gets
  `min(12, 8 + stage / 5)` (9 on stage 5, 12 from stage 20) (`field.ts:149`).
- **Pre-stuck axes** (grey): `min(5, floor((stage − 1) × 0.7))`, so the first one appears on stage 3;
  a boss has `min(5, 2 + floor(stage / 10))` (`field.ts:158`). They are spaced at least 0.6 rad apart.
- **Spin speed:** `min(3.4, 1.5 + 0.09 × stage)` rad/s, ×1.15 on a boss (`field.ts:150`); the cap
  is reached around stage 22. Direction is random per stage.
- **Spin patterns** (`field.ts:151`, `:211-228`): stages 1–2 steady; 3–5 steady, wobble (speed
  swings ±75 %) or reverse (stops and turns every 2.2 s); from 6 wobble, reverse or jerk (fast 0.7 s,
  nearly still 0.7 s, normal 1 s, and reverses every 7.2 s). A boss is always reverse or jerk.
- **Apples:** 55 % of stages get 1–2 apples on the rim (a boss 90 %, 1–3) (`field.ts:170`). An axe
  landing within 0.28 rad of an apple slices it for 50 points.
- **Boss target:** every fifth stage the log is replaced by one of four painted Kenney shooting-gallery
  targets in turn, with a BOSS TARGET! banner, jingle and shake.
- **Lives:** three for the whole run, never refilled. A low-health alarm plays at one life left.

## How a round ends

- **Loss:** the third clash: `endGame({ delay: 1100 })` at `games/axe-throw/PlayScene.ts:144`. No
  `win` and no title, so the result screen shows the core "GAME OVER" heading.
- **Win:** none. The stages never end; the run only ends in a loss and `win: true` is never sent.
- **Other:** a clash on the last axe of a stage still clears the stage (`PlayScene.ts:168`); quitting
  from the pause menu leaves without a result.
- Rewarded ads: no `ads` block in `main.ts`, so no continue and no double-score offer.

## Progression and difficulty

Within a run, every stage adds speed, and every second stage one more axe; grey axes arrive from
stage 3, mixed patterns from stage 3 and only the harder patterns from stage 6; the boss every fifth
stage combines more ammo, pre-stuck axes, faster spin and a reverse or jerk pattern. All caps are
reached around stage 20–22 (11 axes, 5 pre-stuck, 3.4 rad/s), after which the stages stay equally
hard. No Easy/Normal switch, no saved progress.

## Scoring and records

- Stuck axe: 10 (`PlayScene.ts:105`). Apple: 50 (`PlayScene.ts:125`).
- Stage clear: 20 × stage; boss clear: 150 + 20 × stage (`PlayScene.ts:151`).
- The run total is the score sent in GHA_END and kept as the best; higher is better.

## Modes

Solo only.

## Content

Endless generated stages: random pre-stuck axe and apple positions, random pattern and direction.
Four boss target images cycle (stage 5, 10, 15, 20, then repeat). The stage set-up, the log and its
patterns live in `games/axe-throw/field.ts`, shared by the Play scene and the menu's attract mode.

## Session length

A stage takes about 1.5 s of intro, one throw per 0.5–1.5 s and about 1.1 s of break-up: 8–15 s.
Most players lose their third life somewhere between stages 8 and 12, so a run lasts roughly
1.5–3 minutes.

## Presentation

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/axe-throw/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

2D, modern style. The forest backdrop, log, axe and apple are drawn at runtime; Kenney Physics wood
debris, Shooting Gallery targets and trees. Sound: Junkala sword whooshes, Kenney wood impacts, a
metal clang on a clash, fanfares on clears and an NES jingle for bosses. No platform character.

**Orientation: adaptive** (portrait 720×1280 on phones, landscape 1280×720 on desktops and tablets;
`games/axe-throw/frame.ts`). The board is the same 720×1280 world in both, so the throw runs the
same 0.15 s up the same distance and the log, gaps and patterns are unchanged. Portrait shows it 1:1
exactly as before. Landscape frames the board from the top of the log's axes to the ground (y
70–1250) at the screen's height (zoom 0.61) in the middle; the main camera zooms and a second,
unzoomed camera draws the HUD, the pause button, the stage banners and the key caps. The forest runs
on beside the board (`forestWings` in `field.ts`: the same night sky and ground, fireflies, two rows
of trees; scenery only). The score and ammo chips sit over the left forest; the stage moves from the
HUD's top centre (which would cover the axes on top of the log) to a chip under the lives on the
right; the key caps sit on the left forest. A tap anywhere still throws.

**Menu.** A lumberjack-contest theme (`games/axe-throw/theme.ts`): Sancreek, a steel logo with an
ember glow over the spinning log with axes round its rim and an apple on top, buffalo-check flannel
buttons (lumberjack red or pine green) with a stitched seam and a leather tab, a frame of logs with
sawn ends in the corners, and the how-to chalked on a board of pine planks with an axe bitten into its
corner; the pause and result screens use the same board and buttons. Behind the menu runs an attract
mode (`games/axe-throw/demo.ts`): the real stage with a bot that throws when the spot the axe will
reach is clear (an apple coming round is worth a throw), now and then misjudges it and clangs, bursts
the cleared log and moves on; after three clashes or past stage 12 it starts over. It plays no sound
and never touches the score, the best or the platform. In landscape it is framed as in play: a field
camera under the menu's own (`frameMenuField` in `frame.ts`) with the forest on either side.

## Open questions and issues

None found.
