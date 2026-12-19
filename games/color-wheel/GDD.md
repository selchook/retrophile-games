---
slug: color-wheel
title: { en: Color Wheel, tr: Renk Çarkı }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The first dot that strikes a segment of another colour ends the run.
won_flag: never
levels: endless
session: 1–3 min (waves of 11, 14, 17 … dots at about 15 s a wave; most players fall in waves 4–8)
score: 10 per matched dot and 30 per rainbow dot, times the streak multiplier (x1–x8), plus 50 × the wave number per cleared wave.
issues: 0
---

# Color Wheel — game design document

## Pitch

A ring of coloured segments sits in the middle of the screen and coloured dots fly at it from every
side. Turn the ring so each dot strikes the segment of its own colour; one wrong colour and the ring
shatters.

## Goal

In one round: survive as many waves as possible and build the streak multiplier. Over many rounds:
beat the best score. There is no final wave.

## Core loop

1. A dot spawns at the edge of the play area and flies straight at the ring; a faint line and a mark
   on the ring edge show where it will land.
2. Turn the ring one segment at a time (or drag it) to put the matching colour there.
3. The dot hits, scores and raises the streak; every 5 hits in a row raise the multiplier.
4. Clear the wave for a bonus; the next wave is longer and faster.

## Controls

- **Touch / mouse:** tap the left half of the screen to turn the ring one segment anticlockwise, the
  right half to turn it clockwise (the step happens on pointer-down). Moving the finger more than
  26 px turns the tap into a drag: the step is undone and the ring follows the finger round the
  centre, snapping to the nearest segment on release (`games/color-wheel/PlayScene.ts:102`–`141`).
  Two curved arrows at the bottom show which way each half turns. The top-right corner is kept for
  the pause button. The side, the drag angle and the distance from the centre are read in field
  units (`toField`, `frame.ts`), so in landscape a tap on the left panel counts as the left half and
  a drag round the framed ring turns it exactly as on a phone; the 26 px drag threshold stays in
  screen pixels.
- **Keyboard:** ← or A one step anticlockwise, → or D one step clockwise; Esc or P pauses
  (`games/color-wheel/PlayScene.ts:81`–`82`). The keys are listed in the definition's `keyHelp`
  (`games/color-wheel/main.ts:30`), shown in the menu's HOW TO PLAY box and the pause strip, and as key
  caps when play first starts (`showKeyHelp`, `PlayScene.ts:52`); on desktop the bottom hint then
  reads "Turn the wheel with Left / Right" instead of the tap hint.

## Rules and mechanics

- **The ring** (centre 360, 720; radius 124, band 50 px) has 4 segments in waves 1–3, 5 in waves 4–6
  and 6 from wave 7 (`planWave`, `games/color-wheel/wheel.ts:116`). Each time it grows, its colours are shuffled and
  the rotation resets, with a "NEW COLOUR!" banner.
- **Colours** carry a symbol each (red circle, blue square, yellow triangle, green diamond, purple
  plus, cyan star; `games/color-wheel/symbols.ts`), on the ring and on the dots.
- **Dots** (radius 26) fly in along a fixed angle at a speed that brings every dot to the ring in the
  wave's travel time. A dot lands on the segment under its angle at the moment it arrives
  (`resolve`, `PlayScene.ts:178`).
- **Rainbow dots** (7 % of single dots from wave 3) match any segment and are worth 30 instead of 10.
- **Pairs:** from wave 5 some dots come two at once from two segment directions; their colours always
  fit one ring position (`wheel.ts:145`–`157`). Chance per dot `min(0.3, 0.06 × (wave − 4)) + 0.1 × late`.
- **Fairness:** the wave planner spaces arrivals so that two consecutive dots needing different ring
  positions are at least 0.16 s + 0.15 s per step apart (`MIN_GAP`, `TURN_TIME`, `wheel.ts:17`–`18`),
  so a wave can always be matched by tapping.
- **Per wave** (`wheel.ts:125`–`130`; `late` is the second-stage ramp under Progression):
  - dots: `8 + 3 × wave` (11, 14, 17 …);
  - travel time: `max(1.05, 2.35 − 0.13 × (wave − 1)) − 0.2 × late` s;
  - base gap between arrivals: `max(0.32, 0.85 − 0.06 × (wave − 1)) − 0.06 × late` s, each ×0.85–1.45
    (pairs 1.9×), never below the fairness spacing above.
- **Wrong colour:** the run ends at once (see below).

## How a round ends

- **Loss:** a non-rainbow dot strikes a segment of another colour: `lose()` calls
  `this.endGame({ title: t('wrong'), delay: 1100 })` at `games/color-wheel/PlayScene.ts:240`. No `win`;
  the result screen's title is "WRONG COLOUR!" / "YANLIŞ RENK!".
- **Win:** none. Waves never run out; the only end is the first mistake (or quitting from the pause
  menu, which shows no result screen).
- **Ads:** no `ads` block in `games/color-wheel/main.ts`, so no continue and no 2× reward.

## Progression and difficulty

- Within a round, wave by wave: more dots, shorter travel time, tighter gaps, a 5th colour at wave 4,
  a 6th at wave 7, rainbow dots from wave 3, pairs from wave 5.
- Stage-one caps: pair chance 30 % at wave 9, gap 0.32 s at wave 10, travel time 1.05 s at wave 11.
- **Stage two, from wave 12:** `late = 1 − e^(−(wave − 11) / 6)` (`wheel.ts:125`) rises from 0
  toward 1 (0.15 at wave 12, 0.63 at wave 17, 0.86 at wave 23) and eases three knobs toward a hard
  ceiling: travel time 1.05 → 0.85 s, base gap 0.32 → 0.26 s, pair chance 30 % → 40 %. The fairness
  planner (`MIN_GAP` + `TURN_TIME` per ring step) still spaces every pair of arrivals, so the waves stay
  solvable by tapping; 0.85 s is still enough to read a dot's guide line on a phone. The number of dots
  per wave keeps growing too. Waves 1–11 are unchanged.
- One mistake ends the run, so there are no lives to manage.
- No difficulty option and nothing saved besides the best score.

## Scoring and records

- A matched dot: 10 × multiplier; a rainbow dot: 30 × multiplier.
- Multiplier `min(8, 1 + floor(streak / 5))` (`PlayScene.ts:206`), shown in the centre of the ring
  (yellow, green from x3, pink from x5). The streak never resets during a run, because a miss ends it.
- A cleared wave: 50 × the wave number (`waveClear`, `PlayScene.ts:219`).
- The running total is the score sent in GHA_END and kept as the best; higher is better. The HUD shows
  the score and "WAVE n" in the right slot.

## Modes

Solo only.

## Content

No handcrafted waves: each wave is generated from the formulas above with the shared `rng`.

## Session length

Wave 1 takes about 15 s (11 dots roughly a second apart, plus the travel time and a 1.3 s pause after
clearing); later waves have more dots arriving faster, so each wave stays around 15–20 s. Most
players miss once the fifth colour and the pairs arrive (waves 4–8), giving rounds of about 1–3 min.

## Presentation

- **Orientation:** adaptive (version 1.2). The dots' travel distance, speeds and the fairness spacing
  are tuned to the tall field's distance from its edges to the ring, so both shapes show the same
  720 × 1280 field (`frame.ts`):
  - **Portrait (phones):** the field fills the screen, exactly as before: score, wave and pause on
    the top row, the hint and the two turn arrows at the bottom.
  - **Landscape (desktops, tablets):** the main camera draws the same field scaled to the screen
    height (0.5625) in the middle; a second camera draws the screen-fixed pieces at full size
    (`framePlay`). The deep violet and the turning rays in the ring's colours carry on from the
    wheel's centre into both sides, with a dark rim down each edge of the field. The left panel holds
    the score chip and a STREAK card (the multiplier, a pip per hit towards the next, the best
    streak); the right panel the wave chip, pause and a COLOURS card (the ring's colours with their
    symbols); the turn arrows sit large under the two cards (`panels.ts`). The hint and the wave
    banners sit on the screen camera at full size, the banners over the field where they were; the
    flashes cover the field only. Rules, speeds and difficulty are the same in both shapes.
- **Style:** 2D, modern style, everything drawn in code: the segmented ring with symbols, dots with
  highlights, guide lines and impact marks, slowly turning background rays in the ring colours. The
  ring, dots and background are one view class (`games/color-wheel/wheel.ts`) shared by play and the
  menu backdrop.
- **Menu theme** (`WHEEL_THEME`, `games/color-wheel/theme.ts`): a prize-wheel arcade look in Bungee:
  green and purple, buttons drawn as curved segments of a colour ring (PLAY the green segment,
  the others purple), purple-tinted cards rimmed in purple, a frame of dots on dashed
  guide lines with a small wheel in each corner, a ray-burst notes card, and a logo emblem of a
  segmented wheel with its "x2" multiplier.
- **Attract mode** (`menuDecor`, `games/color-wheel/demo.ts`): behind the menu a bot plays the real
  wheel (waves 4–8): it taps toward the colour of the next dot to arrive, slips now and then, and the
  ring shatters and a fresh wheel starts. Silent, below the menu, no score or platform calls. In
  landscape it keeps the 720 × 1280 field, framed in the middle on a camera of its own under the
  transparent menu camera, with the night and its turning rays on both sides (`frameDemo`).
- **Juice:** ring kick and white segment flash on each hit, bursts, combo popups, rising hit pitch
  with the streak, a shatter with shake and red flash on a miss. Sounds from `oga/junkala-sfx` (menu
  move, coins, power-ups, blip, fanfare, damage) and Kenney `sfx-impact` (glass). No platform
  character.

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/color-wheel/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
