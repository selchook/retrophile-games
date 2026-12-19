---
slug: whack-a-mole
title: { en: Whack-a-Mole, tr: Köstebek Avı }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: A 30 s round ends below its hit target (TIME'S UP), or the player hits a third bomb (GAME OVER).
won_flag: never
levels: endless 30 s rounds; the target rises to 50 by round 14, then holds
session: 2–5 min (4–8 rounds of 30 s plus about 3 s of banners each)
score: 10 per animal and 50 per golden animal times a streak multiplier up to x4, −20 per bomb, plus a round-clear bonus.
issues: 0
---

# Whack-a-Mole — game design document

## Pitch

The fairground game on a sunny meadow: nine holes, fourteen Kenney animals popping up for a moment,
and bombs with sparking fuses you must not touch. Hit the round's target in 30 seconds to move on.

## Goal

Clear as many 30-second rounds as possible; each round asks for four more hits than the last up to
round 8, then two more up to a target of 50 from round 14. Over many rounds the goal is a higher best
score.

## Core loop

1. Round banner: ROUND n and TARGET, then GO! after 1.3 s.
2. Hit animals as they pop up, skip the bombs, keep the streak going for a multiplier.
3. The round runs its full 30 s; at zero the target is checked.
4. Target met: ROUND CLEAR! with a bonus, 1.7 s pause, next round. Target missed: the game ends.

## Controls

- **Touch / mouse:** tap a hole or the animal above it (hit box 210 px wide, from 175 px above the
  hole to 70 px below, in field units). The mallet swings wherever you tap; the pause button corner
  is excluded. In landscape the pointer is mapped through the field's zoom (`FieldFrame.toField`,
  `PlayScene.ts:119-125`), so a tap lands on the hole under it.
- **Keyboard:** each hole has a key in grid layout: Q W E / A S D / Z X C, the numpad 7 8 9 / 4 5 6 /
  1 2 3 and the number keys 1–9 (top-left = 1). Or move a yellow ring with the arrow keys and hit with
  Space / Enter. Key repeats are ignored. Esc or P pauses. Key letters are drawn next to the holes on
  non-touch devices (landscape: at screen size beside each hole). On desktop the keys also show as key caps in the menu's HOW TO PLAY card and
  along the bottom of the pause screen (`keyHelp`, `main.ts:42-46`), and once along the bottom when
  the first round starts (`showKeyHelp`, `PlayScene.ts:144-147`; landscape: under the right sign).
- **Gamepad:** house mapping (D-pad moves the ring, A hits).

## Rules and mechanics

- **Board:** 3 × 3 holes at x 150 / 360 / 570, y 520 / 760 / 1000 (`XS`, `YS`, `view.ts:11-12`).
- **Round:** 30 s (`ROUND_TIME`, `PlayScene.ts:23`); target `10 + 4 × (round − 1)` hits up to round 8
  (38), then `min(50, 38 + 2 × (round − 8))` (`quotaFor`, `PlayScene.ts:25-30`, used at
  `PlayScene.ts:223`): 40, 42 … 50 from round 14. The round always runs to zero, even after the target is reached; the last 5 s
  tick with a rising pitch.
- **Spawning** (`pop()`, `PlayScene.ts:265`): every `max(0.32, 0.95 − 0.09 × (round − 1)) × 0.8–1.2` s
  one critter pops; from round 4 a second one pops with 25 % chance. At most
  `min(4, 1 + ceil(round / 2))` holes are occupied at once.
- **Kinds:** bomb with chance `min(0.3, 0.1 + 0.035 × (round − 1))`; otherwise a golden animal with
  8 % chance, else a normal animal (14 Kenney round animals, all equal).
- **Time up:** `max(0.5, 1.25 − 0.1 × (round − 1))` s × 0.85–1.15, × 0.7 for gold and × 1.4 for bombs
  (`PlayScene.ts:277`).
- **Hit:** an animal adds to the target count and scores; a bomb explodes: −1 life, −20 points,
  combo reset (`explode()`, `PlayScene.ts:343`).
- **Streak:** every hit adds to the combo; multiplier `min(4, 1 + floor(combo / 5))`
  (`PlayScene.ts:317`). Tapping an empty hole or letting an animal duck away unhit resets it; a bomb
  that hides by itself does not.
- **Lives:** 3 (`MAX_LIVES`), shown as HUD hearts, never restored.

## How a round ends

- **Loss, time up:** the 30 s run out with `hits < quota` → `endRound()` calls
  `endGame({ title: t('timeUp'), delay: 700 })` at `games/whack-a-mole/PlayScene.ts:260`. No `win`;
  the result screen shows **TIME'S UP!** / **SÜRE DOLDU!**.
- **Loss, bombs:** the third bomb is hit → `endGame({ delay: 900 })` at
  `games/whack-a-mole/PlayScene.ts:366`. No `win`, no title: **GAME OVER** / **OYUN BİTTİ**.
- **Win:** none. A cleared round always starts the next one (`PlayScene.ts:257`); `win: true` is never
  passed.
- **Other:** Retry / Menu in the pause overlay abandon the run without GHA_END.
- **Ads:** no `ads` block in `main.ts`: no continue and no 2× reward.

## Progression and difficulty

Within a run every round raises the target and tightens every knob: target +4 a round up to round 8,
then +2 a round up to 50 (round 14); spawn interval (floor 0.32 s from round 8, `PlayScene.ts:391`),
up time (floor 0.5 s from round 9), holes open at once (4 from round 5), bomb share (30 % from
round 7), double pops from round 4. From round 14 nothing changes: the hardest round asks for 50 of
the roughly 75 animals that pop up in its 30 s (about 94 spawn events × 1.25 pops, 70 % of them
animals), so a third is left as a margin for misses. A simulation of the spawn loop with a bot that
never touches bombs clears it every time when the bot reacts in 0.22 s (74 hits) or 0.32 s (70
hits), and 99 % of the time at 0.4 s reaction with 0.28 s between taps and 6 % whiffs (61 hits); a
slower player (0.5 s, 0.42 s, 10 % whiffs: 41 hits) ends around rounds 9–12. The run ends at the
player's skill, by a short round or the third bomb. Nothing carries across runs except the best score.
There is no Easy / Normal switch.

## Scoring and records

- Animal 10, golden animal 50, times the streak multiplier (x2 from the 5th hit in a row, x3 from the
  10th, x4 from the 15th).
- Bomb −20 (the score never goes below 0).
- Round clear bonus `50 × round + 20 × lives left` (`PlayScene.ts:247`).
- The final total is the score sent in GHA_END and kept as the best; higher is better.

## Modes

Solo only.

## Content

One meadow scene, 9 holes, 14 animal sprites, a bomb sprite. Rounds are generated from the formulas
above; there are no handcrafted levels.

## Session length

About 2–5 minutes. Rounds 1–5 (targets 10–26) are comfortable for most players; round 6–8 (targets
30–38 at up times near 0.6 s, with a quarter of pops being bombs) is where a typical run ends. Strong
players go on to rounds 9–14 (targets 40–50) and beyond, where only the three lives end the run. Each
round costs 30 s plus about 3 s of banners.

## Presentation

**Orientation: adaptive** (`frame.ts`). The garden is always 720 × 1280 game units: the holes,
the critters, the tap boxes, the pace and the up times are the same in both shapes.
- **Portrait (phones):** the garden is the screen, exactly as before.
- **Landscape (desktops, tablets):** the main camera shows the whole garden in a middle column at
  0.5625 (720 high), a second, unzoomed camera draws the screen-fixed pieces (`FieldFrame`). The sky,
  hedge, tree line and grass stripes run on to the screen's edges with a few flowers on the side
  lawns, and a white picket fence stands along each edge of the garden (`sides.ts`). Score left,
  hearts, time and pause right in the HUD row; under them two wooden garden signs: the left one
  carries the round, its target bar and count (portrait's row-2 chip) over the mole emblem, the
  right one what each critter is worth (animal 10, golden 50, bomb −20 and a life, the streak
  multiplier); the desktop key caps show under it. The ROUND / TARGET / GO! / ROUND CLEAR! banners
  and the key letters by the holes are drawn at screen size over the garden (`PlayScene.ts:209`),
  the flashes cover the garden only, and sounds pan by where they happen on the screen. The menu's
  attract mode is framed the same way, with the side lawns and the fences beside it (no signs).

**Menu** (`theme.ts`, `MOLE_THEME`): Spicy Rice, a garden fair's whacking booth. PLAY is the mallet's
red head with its yellow bands; the other buttons are patches of mown lawn in stripes on a rim of dug
earth; the switches sit in a dark hole slot, a white picket fence runs round the screen with a mole
peeking from a molehill in each corner, the how-to is painted on a wooden garden sign with nails, and
a mole popping from its hole under the falling mallet, stars flying, stands behind the logo. Pause
and result screens wear the same sign and buttons. **Live backdrop** (`demo.ts`, `attractGarden`): an
attract mode in the real garden (`view.ts`: the Play scene's scenery, holes, critter sprites, mallet,
sparks and leaves at the Play scene's places). Critters pop at round 4's pace (its pop rate, critters
up at once, up time and bomb odds) and a bot whacks them after a short reaction, leaving the bombs
alone and letting about one in six get away. It opens with critters up, never touches the score, the
best, the platform or the sound, sits at depth -100 and below under the theme's vignette and stops
with the menu.

**Play:** 2D, modern art style with Kenney animals (round set), Kenney foliage and particle sprites, a mallet
drawn at run time (`view.ts`); the result and HUD follow the house style (lives as hearts, a target bar chip,
time in the right slot; landscape: the target bar on the left sign). Juice: squash-and-stretch on hits, sparks and leaves, a soft screen flash,
shake and smoke on bombs, a whistle on GO!, rising ticks in the last 5 s. Sounds from
`oga/junkala-sfx`. Adaptive (see above); it does not use the player's platform character.

Since 1.2.2 the game opens with its own boot intro (`intro.ts`): the fair garden behind its picket fence, where moles peek up and duck, a golden mole pops out, the mallet winds up and thumps down on the rim beside it, stars and gold coins fly and the mole hops up grinning and ducks with a wink before the logo lands.

## Open questions and issues

None found.
