---
slug: fish-frenzy
title: { en: Fish Frenzy, tr: Balık Çılgınlığı }
engine: phaser
orientation: landscape
structure: endless
modes: [solo]
win: none
ends_when: The player is bitten by a bigger fish, a puffed pufferfish or a shark for the third time.
won_flag: never
levels: endless
session: 3–6 min (about 14 meals per level, roughly 40 s a level, three lives for the whole run)
score: Eaten fish (a quarter of their length, at least 5, times the level) plus a level-clear bonus.
issues: 0
---

# Fish Frenzy — game design document

## Pitch

A side-on reef full of fish of every size: eat anything clearly smaller than you, grow, and dodge
anything glowing red. Every level you shrink back to a small fish and the reef gets meaner.

## Goal

In one round: clear as many growth levels as possible and score as high as possible before the
third bite. Over many rounds: beat the best score. There is no final level and no win.

## Core loop

1. Swim towards fish smaller than you and touch them to eat them.
2. Each meal grows you and fills the GROWTH bar.
3. Keep away from red-glowing fish and sharks (a red `!` warns where a shark comes from).
4. Reach the target size: the level clears, the reef empties, you shrink back and the next level starts.

## Controls

- **Touch:** a floating joystick anywhere on the screen (`Controls` with `joystick: true`,
  `PlayScene.ts:51`); the swim speed scales with how far the stick is pushed.
- **Keyboard:** arrow keys or W A S D, eight directions. Esc / P pause (core). The keys are listed
  in `keyHelp` (`main.ts`): the menu's HOW TO PLAY card and the pause strip show them as key caps on
  desktop, and `showKeyHelp` shows them along the bottom when the first round starts
  (`PlayScene.ts:57`).
- **Gamepad:** house mapping (left stick / d-pad as arrows).

## Rules and mechanics

- **Sea:** the play band is y 70–640 of a 1280×720 landscape frame (`reef.ts:21-22`).
- **Player:** starts every level at a body length of 56 px (`START_SIZE`, `reef.ts:23`).
  Movement eases towards the stick with acceleration 9/s; top speed is
  `max(260, 380 - (size - 56) * 0.6)` px/s, so a grown fish is slower (`PlayScene.ts:96`).
- **Eating:** a fish whose effective size is under 92% of yours is eaten on contact
  (`PlayScene.ts:128`). You grow by 11% of the eaten fish's length, capped at the level target
  (`PlayScene.ts:149`).
- **BIGGER!:** when a meal makes you big enough to eat a fish that glowed red at you earlier, that
  fish sparkles green and "BIGGER!" / "BÜYÜDÜN!" rises over you with a power-up sound (at most once
  every 2.5 s; `outgrow`, `PlayScene.ts:158-172`).
- **Danger:** anything over 108% of your size glows red and bites on contact (`reef.ts:207`,
  `PlayScene.ts:129`). Fish between 92% and 108% pass harmlessly.
- **Bite:** costs one of 3 lives (`MAX_LIVES`, `reef.ts:24`), knocks you away at 700 px/s,
  shakes and flashes the screen and gives 2.2 s of blinking invulnerability (`PlayScene.ts:174-196`).
  Lives never come back.
- **Fish spawning:** at most `8 + min(level, 10)` non-shark fish (`PlayScene.ts:111`), one every
  `max(0.45, 1.3 - 0.08 × min(level, 10))` s ±30% (`PlayScene.ts:116`). A spawned fish is "bigger"
  (118–200% of your size) with chance `min(0.5, 0.3 + 0.03 × level)`, otherwise 35–85% of your size;
  lengths are clamped to 26–300 px (`reef.ts:117-120`). When fewer than three edible fish are
  around, the next spawn is forced small (`PlayScene.ts:113-115`). Fish speed is
  `150 - min(80, 0.3 × size)` px/s, +7% per level up to level 10 (×1.63), ±20% (`reef.ts:130`).
  Four species, same rules.
- **Level 2+:**
  - Pufferfish (18% of the small spawns) swim at 55 px/s and puff to 1.7× when you are within
    170 px, which usually makes them dangerous (`reef.ts:121`, `194-201`).
  - Small fish dodge vertically when you come within 170 px (`reef.ts:193`).
  - Sharks: a red `!` and "SHARK!" flash on one edge for 1.1 s, then a shark at least 230 px long
    (2.1× your size) crosses at `min(420, 250 + 18 × level)` px/s at your height ±80 px
    (`reef.ts:137-154`). Interval `max(5, 15 - 1.5 × level)` s ±20%; the first one 4 s into a
    level (`PlayScene.ts:122`, `218`).
- **Level 3+:** a shark steers towards your row for 1.6 s while it approaches (`reef.ts:152`, `185-188`).
- **Level clear:** collisions stop, everything flees at 700 px/s, and after 1.6 s the level goes up,
  the player shrinks back to 56 px and four small fish spawn (`PlayScene.ts:198-222`).

## How a round ends

- **Loss:** the third bite. The player turns into a fish skeleton and the round ends with the title
  "YOU GOT EATEN!" / "YEM OLDUN!", no `win` flag (`games/fish-frenzy/PlayScene.ts:194`).
- **Win:** none. This is the only `endGame` call; the game is endless and only ends in a loss.
- **Other:** quitting from the pause menu returns to the menu without a result screen.
- **Ads:** the definition has no `ads` block (`main.ts`), so no continue and no score doubling.

## Progression and difficulty

Within a run each level up to level 10 raises the growth target (`min(200, 120 + 16 × level)` plus
8 px for each level past 5: 136, 152, 168, 184, 200, then 208 … 240 at level 10,
`reef.ts:44-46`), the fish cap, the spawn rate, the share of big fish (up to 50% at level 7),
fish speed and shark speed and frequency (sharks every 5 s from level 7, at their top speed of
420 px/s from level 10). From level 10 on the reef stays at that level's numbers (`TOP_LEVEL`,
`reef.ts:25`); only the points per fish and the level bonus keep growing with the level. Pufferfish, fleeing fish and sharks join at level 2, chasing sharks at level 3. Nothing
carries over between runs except the best score. No Easy / Normal option.

## Scoring and records

- An eaten fish: `max(5, round(length / 4)) × level` (`PlayScene.ts:142`).
- Level clear: `150 × level + 50 × lives left` (`PlayScene.ts:200`).
- The score at the bite that ends the run is sent in GHA_END and kept as the best; higher is better.

## Modes

Solo only.

## Content

One reef scene with randomised decoration; no handcrafted levels. Levels are endless and only
change the numbers above.

## Session length

About 14 meals fill a level (each meal adds roughly 6–7% to your length; 56 → 136 px), so a level
takes 30–60 s. Most players lose their three lives somewhere between level 3 and level 6, when
sharks come every 6–10 s and half of the spawns are bigger fish: about 3–6 minutes.

## Presentation

2D, modern style (genres arcade / action / casual), landscape. Kenney fish pack tiles for fish,
pufferfish, bones, sand and coral; the shark is drawn in code (`reef.ts:49-66`). Gradient
water with light rays and bubble particles, red danger glows, banners, bursts, shake and soft
flashes. Sounds from Kenney interface drops and Junkala SFX (punches, alarms, fanfare). Core music.
No platform character.

- **Shared reef** (`reef.ts`): the scenery (`buildSea`) and the fish (`Reef`: spawning, sharks and
  their warning, every fish's swim, puff, chase and red glow, the level-clear scatter) are one module
  used by the Play scene and the menu's demo, so both draw the same reef by the same rules.
- **Menu theme** (`theme.ts`, `menuTheme` in `main.ts`): a sunny reef. Spicy Rice title in the
  orange of the player's fish with a pale-blue rim, over an emblem of the big orange fish chasing a
  little pink one through the reef. Buttons are glossy fish-scale capsules (PLAY orange, the rest
  teal) with a bubble highlight and rising bubbles, the switches sit in a sandy trench, a garland of
  scallop shells and pearls frames the screen with a starfish in each corner, the how-to sits on a
  sand card with ripples of light. The pause and result screens use the same card and buttons; the
  "YOU GOT EATEN!" title is red on the sand.
- **Live backdrop** (`demo.ts`, `menuDecor`): an attract mode. The real reef plays behind the menu
  at depth -300 and up (under the theme's vignette) with a bot in the orange fish: it swims for the
  nearest fish it can eat and turns away from red-glowing fish, puffers and a shark's row, grows,
  clears levels and sometimes gets bitten; after its third bite or past level 5 a new round starts
  at level 2-4. It opens mid-level, plays no sound, never touches the score, the best or the
  platform, and stops with the menu.
- **Orientation:** fixed landscape. The sea band (y 70-640), the swim speeds, fish speeds, spawn
  edges and shark crossings were tuned for a 1280-wide frame; a portrait frame would change how far
  sharks and fish travel and how much warning the player gets, so the game stays landscape.

Since 1.1.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/fish-frenzy/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
