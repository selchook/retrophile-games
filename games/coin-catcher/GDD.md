---
slug: coin-catcher
title: { en: Coin Catcher, tr: Altın Avcısı }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The player catches a bomb with the last of three lives.
won_flag: never
levels: endless
session: 2–4 min (about 20–30 s per level at 15 catches a level; most players lose the third life between levels 5 and 10)
score: Coin, gem and star values (5 / 10 / 20 / 50 / 25) times the combo multiplier (x1–x5).
issues: 0
---

# Coin Catcher — game design document

## Pitch

Your ayvago.com character runs along a meadow with a basket on their head while coins, gems and
bombs rain from the sky. Catch the valuables, let the bombs fall, and keep a catch streak alive for a
score multiplier up to x5.

## Goal

In one round: score as much as possible before three caught bombs end the run. Over many rounds:
beat the stored best score. There is no level target and no win.

## Core loop

1. Watch what is falling and where.
2. Run left or right to put the basket under coins and gems.
3. Step away from bombs and let them burst on the ground.
4. Keep the streak going to raise the multiplier; every 15 catches the level rises and the rain gets
   faster, denser and more dangerous.

## Controls

- **Touch:** a floating joystick anywhere on the screen (`Controls` with `joystick: true`,
  `games/coin-catcher/PlayScene.ts:81`), read as a horizontal axis only. A hint "Run with the
  joystick" shows for about 2 s at the start. In landscape the stick works anywhere on the screen,
  the side panels included.
- **Keyboard:** ← → or A / D; Esc or P pauses (core). On desktop the keys show as key caps in the
  menu's HOW TO PLAY card and along the bottom of the pause screen (`keyHelp`, `main.ts:48-51`), and
  once over the meadow when the first round starts (`showKeyHelp`, `PlayScene.ts:91`; landscape: over the field above the hero).
- **Speed curve:** `sign(axis) × |axis|^0.7 × 820` px/s (`RUN_SPEED`, `view.ts:20`; `PlayScene.ts:206`), so a half push already
  runs at about 500 px/s and a full push sprints at 820 px/s. The hero is clamped 70 px from each
  edge of the 720 px wide field (the screen in portrait; framed in landscape, see Presentation).

## Rules and mechanics

- **The hero** is the player's platform character (`loadCharacter`, poses `front`, `walk1`, `walk2`,
  `hit`), 135 px tall, standing on the ground at y 1168. The basket rides 165 px above the feet and
  tilts with speed. The catch zone is the basket's width (150 px) plus 6 px on each side, in a 94 px
  tall band at the rim (`PlayScene.ts:239`).
- **Falling items** (`spawn`, `PlayScene.ts:161`), picked in this order each spawn:
  - bomb: chance `min(0.4, 0.12 + 0.03 × (level − 1)) + 0.1 × late` (`late` under Progression);
  - heart: 1.5 %, only while the player is missing a life;
  - star: 2.5 %;
  - gem (blue, green, red or yellow): `0.08 + 0.01 × level`;
  - otherwise a coin: bronze, bronze, silver, silver or gold (bronze and silver twice as likely as gold).
- **Values:** bronze 5, silver 10, gold 20, gem 50, star 25, heart and bomb 0.
- **Fall speed:** `min(760, 250 + 42 × (level − 1)) + 120 × late` px/s (`PlayScene.ts:177`), each item
  ×0.88–1.15. Stars and hearts fall at 75 % of that. Gems and stars sway sideways (40–90 px/s
  amplitude); from level 4, `40 % + 20 % × late` of bombs sway too.
- **Spawn interval:** `max(0.3, 0.95 − 0.07 × (level − 1))` s, ×0.8–1.2 random (`PlayScene.ts:223`).
- **Catching a coin, gem or star:** adds `value × multiplier`, raises the combo by one and counts as a
  catch toward the next level. The coin sound rises in pitch with the combo (up to 20).
- **Star:** also turns on the MAGNET for 7 s (`PlayScene.ts:273`): every non-bomb item up to 520 px
  above the basket is pulled sideways toward it at up to 600 px/s. A pink ring shows round the basket
  and blinks in the last 1.5 s.
- **Heart:** +1 life (max 3), no score, no combo, no catch count (`PlayScene.ts:264`).
- **Catching a bomb:** −1 life, the combo resets to 0, a big shake, red flash and a "BOOM!" popup
  (`explode`, `PlayScene.ts:315`). A low-health alarm plays when one life is left.
- **A bomb landing on the grass** bursts harmlessly (a small shake only).
- **A coin or gem landing on the grass** resets the combo (with a "COMBO 0" popup and a sound when
  the combo was at least 5). Missed stars and hearts do not break the combo (`PlayScene.ts:305`).
- **Bomb rain** (`bombRain`, `PlayScene.ts:184`): from level 3, every `max(9, 18 − level) − 2 × late` s a
  "BOMB RAIN!" banner shows and 0.7 s later six items fall in an evenly spaced row: five bombs and
  one gold coin in the single safe gap.

## How a round ends

- **Loss:** the third caught bomb (lives reach 0; hearts can restore lives, so it may take more) ends
  the run: `this.endGame({ delay: 1000 })` at `games/coin-catcher/PlayScene.ts:337`. No `win`, no
  title, so the result screen shows the core's "GAME OVER" / "OYUN BİTTİ".
- **Win:** none. This is an endless game; the only way a round ends is the loss above (or quitting
  from the pause menu, which does not reach the result screen).
- **Ads:** the game's definition (`games/coin-catcher/main.ts`) has no `ads` block, so neither a
  rewarded continue nor a 2× reward is offered.

## Progression and difficulty

- A new level every 15 catches (`CATCHES_PER_LEVEL`, `PlayScene.ts:23`), with a "LEVEL n" banner and
  fanfare. Hearts do not count as catches.
- Per level: fall speed +42 px/s, spawn interval −0.07 s, bomb chance +3 points, gem chance +1 point.
- Bomb rain from level 3 (every 15 s at level 3, down to every 9 s from level 9); swaying bombs from
  level 4.
- Stage-one caps: spawn interval reaches 0.3 s at level 11, bomb chance 40 % at level 11, fall speed
  760 px/s at level 13; bomb rain interval 9 s from level 9.
- **Stage two, from level 14:** `late = 1 − e^(−(level − 13) / 6)` (`PlayScene.ts:156`) rises from 0
  toward 1 (0.15 at level 14, 0.63 at level 19, 0.86 at level 25) and pushes four knobs toward a hard
  ceiling: fall speed 760 → 880 px/s, bomb chance 40 % → 50 %, swaying bombs 40 % → 60 % and the bomb
  rain every 9 → 7 s. The spawn interval stays at 0.3 s, so the coin flow (and the score rate) does
  not inflate; the pressure comes from more, faster and less predictable bombs. At 880 px/s an item
  still takes about 1.2 s to reach the basket, and a full sprint crosses the 720 px field in under a second, so the
  ceiling stays fair on a phone. Levels 1–13 are unchanged.
- No difficulty option, no saved progress besides the best score.

## Scoring and records

- Each catch scores `value × multiplier`. The multiplier is `min(5, 1 + floor(combo / 5))`
  (`PlayScene.ts:139`): x2 after 5 catches in a row, x5 from 20. It shows in a COMBO chip on the second
  HUD row (right) when above x1.
- The round's score (sent in GHA_END and kept as the best) is the running total; higher is better.
- HUD: score, three hearts, level (core `Hud`), the combo chip. Landscape: the level in its own
  chip under the score (`PlayScene.ts:104`), and the left board shows the catches toward the next
  level as a bar.

## Modes

Solo only. No AI, no online play, no difficulty choice.

## Content

One meadow scene (Kenney platformer background and grass). No handcrafted levels; the level number
only drives the formulas above.

## Session length

At level 1 an item falls about every 0.95 s and roughly 85 % of items are catchable, so a player who
catches most things levels up about every 18–25 s. Bombs are only dangerous when caught; most players
lose lives once bomb rains and 30–40 % bomb rates arrive (levels 5–10). Estimate: 2–4 minutes; a
strong player can go much longer, though past level 13 the second-stage ramp keeps closing in.

## Presentation

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/coin-catcher/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

**Orientation: adaptive** (`frame.ts`). The field is always 720 × 1280 game units: the rain falls
across a 720 px field the hero sprints in under a second, and the spawn pace, fall speeds and the
bomb-rain gaps were tuned for that width and the 1.2 s drop, so both shapes play the same field.
- **Portrait (phones):** the field is the screen, exactly as before.
- **Landscape (desktops, tablets):** the main camera shows the whole field in a middle column at
  0.5625 (720 high); a second, unzoomed camera draws the screen-fixed pieces (`FieldFrame`). Beside
  the field the meadow runs on to the screen's edges (the field's own picture, mirrored copies, the
  grass strip and dirt carried on) with a twisted wicker band down each edge of the field, where the
  hero stops (`sides.ts`). The HUD chips sit over the side meadow (score and level left, hearts,
  combo and pause right) above two wicker boards with the picnic cloth: the left one shows the
  catches toward the next level and the basket emblem, the right one what each item is worth. The
  "LEVEL n" and "BOMB RAIN!" banners and the touch hint are drawn at screen size over the field
  (`PlayScene.ts:345`), the red and pink flashes cover the field only, and sounds pan by where they
  happen on the screen. The menu's attract mode is framed the same way, with the meadow and the
  wicker bands beside it (no boards).

**Menu** (`theme.ts`, `COIN_THEME`): Shrikhand, a treasure picnic on the meadow. PLAY is a gold coin
with a milled rim, a shine and a gem at each end; the other buttons are blocks of the meadow's ground
(a wavy grass cap over pebbled dirt, as along the bottom of the field); the switches sit in a slot of
the basket's wicker, a twisted wicker band runs round the screen with a gold coin in each corner, the
how-to is written on the basket's gingham picnic cloth and a wicker basket brimming with coins and
gems, coins tumbling into it, stands behind the gold logo. Pause and result screens wear the same
cloth card and buttons. **Live backdrop** (`demo.ts`, `attractMeadow`): an attract mode on the real
meadow (`view.ts`: the Play scene's field, basket, item sprites and the player's character with its
poses, at the Play scene's places). A bot runs under a level-5 rain (the Play scene's level-5 bomb
odds, fall speed and spawn pace, the same catch and landing checks), chasing the soonest reachable
valuable and stepping away from bombs about to land; it catches a bomb now and then, and after the
third the rain clears and starts again. Stars turn on the magnet as in play. It opens mid-rain, never
touches the score, the best, the platform or the sound, sits at depth -100 and below under the theme's
vignette and stops with the menu.

**Play:** 2D, modern style, adaptive (the 720×1280 field; framed in landscape). Kenney platformer-pack art (coloured grass backdrop,
coins, gems, star, bomb tile, hearts) and particle-pack sparks and smoke; the basket is drawn in code
(`view.ts`). Juice: spinning coins, basket squash on each catch, spark bursts, smoke and fire bursts for bombs,
screen shake, soft red and pink flashes, popups. Sounds from `oga/junkala-sfx` (coin, bling,
power-ups, explosions, screams, low-health alarm, fanfare). Uses the player's platform character as
the hero, in play and in the menu's attract mode.

## Open questions and issues

None found.
