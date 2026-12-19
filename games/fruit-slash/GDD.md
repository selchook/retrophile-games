---
slug: fruit-slash
title: { en: Fruit Slash, tr: Meyve Kes }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The blade touches a bomb, or three ordinary fruits fall uncut.
won_flag: never
levels: endless
session: 1–2 min (waves every 2.5–3 s; most runs end between waves 10 and 30)
score: 10 per fruit (ice 20, star 50), +40 for a random critical cut, plus 10 × n × (n − 2) for n ≥ 3 fruits in one swipe.
issues: 0
---

# Fruit Slash — game design document

## Pitch

Fruit is tossed up over a wooden chopping board; swipe a glowing blade through it to split it in
juicy halves. Cut several in one stroke for combos, never touch a bomb, and do not let three fruits
fall uncut.

## Goal

In one round: score as much as possible before a bomb or the third miss ends it. Over many rounds:
beat the best score.

## Core loop

1. A wave of fruit (and later bombs) is tossed up from below the screen.
2. Swipe fast through the fruit, ideally several at once near the top of their arc.
3. Avoid bombs; let nothing ordinary fall off the bottom.
4. The next wave comes sooner, fuller and faster.

## Controls

- **Touch / mouse:** press and swipe; the blade follows the finger while it is down
  (`games/fruit-slash/PlayScene.ts:87`–`104`). The blade only cuts while it moves at least 260 px/s
  (`MIN_SPEED`, in board px: in landscape the pointer is mapped through the board's 0.5625 zoom), so
  a slow drag cuts nothing (and is safe over bombs).
- **Keyboard:** arrows or W A S D move a visible blade at 1300 px/s; holding Space, Z or Enter slashes
  for up to 0.7 s (`KB_SLASH`), then it must be pressed again. While slashing, the keyboard blade cuts
  anything within 34 px extra reach, moving or not (`PlayScene.ts:192`, `:361`–`368`). Esc or P pauses. On desktop the keys show as key caps in
  the menu's HOW TO PLAY card and along the bottom of the pause screen (`keyHelp`, `main.ts:39-43`),
  and once along the bottom when the first round starts (`showKeyHelp`, `PlayScene.ts:113`); the
  opening hint then only says to swipe.

## Rules and mechanics

- **Physics:** gravity 1500 px/s² (`G`). Each item is launched from below the screen to an apex
  200–560 px from the top (240–480 in a frenzy) and drifts up to 260 px sideways, spinning.
- **Fruits** (`art.ts:17`–`26`): melon, orange, apple, lemon, kiwi, plum, 10 points each; the star
  fruit (50) from wave 4 with a 10 % chance per wave; the ice fruit (20) from wave 5 with a 12 % chance
  per wave when no slow-motion is running.
- **Ice fruit:** slows the game to 45 % speed for 4.5 s with a blue tint (`PlayScene.ts:245`).
- **Critical:** every cut except the ice fruit has a 10 % chance of +40 (`PlayScene.ts:231`).
- **Bombs** (dark, red glow, sparking fuse): from wave 3, each slot in a wave is a bomb with chance
  `min(0.3, 0.06 + 0.018 × wave) + 0.08 × late` (`PlayScene.ts:139`; `late` under Progression); every wave has at least one fruit.
- **Waves** (`launchWave`, `PlayScene.ts:133`):
  - normal: `min(8, 1 + floor(0.55 × wave))` items, launched together (0.06 s apart);
  - stream (40 % of waves from wave 3): launched one after another across the board, 0.16–0.34 s apart;
  - FRUIT FRENZY every 6th wave: `min(12, 5 + floor(wave / 3))` fruits, no bombs, with a banner.
  - The next wave starts once at least `max(0.3, 1 − 0.03 × wave)` s have passed and either nothing is
    left in the air or the wave's duration (`max(1, 2.8 − 0.07 × wave)` + launch spread) is over.
- **Global speed:** the whole simulation runs `1 + min(0.4, 0.018 × wave) + 0.15 × late` times faster
  (`PlayScene.ts:342`).
- **Misses:** an ordinary fruit that falls off the bottom is a miss (a red X, a sound and a small
  shake). Star and ice fruits and bombs never count. Three X marks sit in a chip in the HUD's right slot.

## How a round ends

- **Loss, bomb:** the blade touches a bomb: everything else on screen pops, a big flash and shake, then
  `this.endGame({ title: t('boom'), delay: 1500 })` at `games/fruit-slash/PlayScene.ts:283`
  ("BOOM!" / "BOMBA!").
- **Loss, misses:** the third missed fruit: `this.endGame({ title: t('tooManyMiss'), delay: 900 })` at
  `PlayScene.ts:301` ("3 FRUIT MISSED" / "3 MEYVE KAÇTI").
- **Win:** none; neither call passes `win`. The game is endless.
- **Ads:** no `ads` block in `games/fruit-slash/main.ts`, so no continue and no 2× reward.

## Progression and difficulty

- Wave by wave: more items (up to 8 at wave 13; frenzies up to 12), more bombs (30 % from wave 14),
  shorter pauses (floors at waves 24 and 26), a faster simulation (×1.4 at wave 23).
- **Stage two, from wave 24:** `late = 1 − e^(−(wave − 23) / 8)` (`PlayScene.ts:129`) rises from 0
  toward 1 (0.12 at wave 24, 0.63 at wave 31, 0.86 at wave 39) and pushes two knobs toward a hard
  ceiling: bomb chance 30 % → 38 % and simulation speed ×1.4 → ×1.55. Item counts stay capped (8, or
  12 in a frenzy) and every wave still has at least one fruit, so the board stays readable on a phone;
  the late game gets harder through faster tosses and more bombs to steer around. Waves 1–23 are
  unchanged.
- Waves 1–2 have no bombs; stars from wave 4, ice from wave 5.
- No difficulty option; nothing saved besides the best score.

## Scoring and records

- Each cut fruit: its points (10 / 20 / 50) + 40 on a critical.
- Combo: n ≥ 3 fruits in one stroke (a stroke ends on release or 0.26 s after its last cut) adds
  `10 × n × (n − 2)`: 30 for 3, 80 for 4, 150 for 5 (`endStroke`, `PlayScene.ts:203`).
- The running total is the score in GHA_END and the best; higher is better.

## Modes

Solo only.

## Content

Six fruit kinds plus star and ice fruit, all painted in code (`art.ts`); waves are generated.

## Session length

A wave lasts about 2.5–3 s. Most players miss three fruits or clip a bomb somewhere between waves 10
and 30, so a round lasts about 1–2 minutes.

## Presentation

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/fruit-slash/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

- **Orientation:** adaptive (version 1.2). The toss arcs (apexes 200–560 px from the top, landing
  120–600 px across), gravity, wave pacing and the miss rule are tuned for a tall board, so both
  shapes show the same 720 × 1280 board (`frame.ts`):
  - **Portrait (phones):** the board fills the screen, exactly as before: score, the miss chip and
    pause on the top row, the hint, banners and popups over the board.
  - **Landscape (desktops, tablets):** the main camera draws the same board scaled to the screen
    height (0.5625) in the middle; a second camera draws the screen-fixed pieces at full size
    (`framePlay`). Beside it the fruit bar's counter: dark wood laid crosswise with juice stains and
    citrus slices, and a steel blade edge with a cyan gleam down each side of the board. The left
    panel holds the score chip and a WAVE card (the wave number, a pip per wave towards the next
    fruit frenzy); the right panel the miss chip, pause, a SLICED card (fruit sliced, best combo) and
    a BONUS & BOMBS card naming the star, the ice fruit and the bomb (`panels.ts`). The pointer is
    mapped through the board's zoom (`toField`), so the blade cuts where the finger or mouse is; a
    swipe that starts on a side panel cuts once it reaches the board. The hint, banners, BOOM and
    the CRITICAL and combo popups sit on the screen camera at full size over their place on the
    board; the white flashes cover the board only (`boardFlash`). Rules, speeds and difficulty are
    the same in both shapes.

**Menu** (`theme.ts`, `SLASH_THEME`): Racing Sans One, a fruit bar's chopping station. PLAY is a slice
of watermelon (red flesh with black seeds over its white and green rind); the other buttons are
planks of the dark chopping board with a knife's cut and the blade's cyan glint; the switches sit in a
groove of the board, a polished steel blade edge with a cyan gleam runs round the screen with a citrus
slice in each corner, the how-to is written on a light maple cutting board with a handle hole and juice
stains, and a watermelon cut in two under the blade's streak stands behind the logo. Pause and result
screens wear the same card and buttons. **Live backdrop** (`demo.ts`, `attractBoard`): an attract mode
on the real board (`art.ts`: the Play scene's board, fruit, halves, splats, glows, fuses and blade
trail, with its gravity and toss arcs). Waves are thrown like the Play scene's around wave 8 (2–5
items, its bomb share, streams, a frenzy every sixth wave) at that wave's simulation speed, and a bot
swipes the blade through fruit near the top of their arcs, often two in one stroke, steering clear of
the bombs; missed fruit just fall away. It opens with a wave in the air, never touches the score, the
best, the platform or the sound, sits at depth -100 and below under the theme's vignette and stops
with the menu. In landscape it keeps the 720 × 1280 board, framed in the middle on a camera of its own
under the transparent menu camera, with the counter's wood and blade edges on both sides (`frameDemo`).

**Play:** 2D, modern style, a 720×1280 board. A wooden plank board drawn in code, fruit and halves
painted in code (`art.ts`), a three-layer glowing blade trail, Kenney platformer bomb and particle-pack glow,
dirt and scorch sprites. Juice: halves flying apart, juice splats that fade, slash streaks, bursts,
CRITICAL popups with a white flash, combo popups with shake, a big bomb explosion. Sounds: sword and
dagger swishes, explosions and power-ups from `oga/junkala-sfx`, Kenney `sfx-impact`, `sfx-digital`
(fuse) and `sfx-interface` (freeze). No platform character.

## Open questions and issues

None found.
