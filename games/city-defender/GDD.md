---
slug: city-defender
title: { en: City Defender, tr: Şehir Savunması }
engine: phaser
orientation: portrait
structure: endless
modes: [solo]
win: none
ends_when: The last of the six cities is destroyed.
won_flag: never
levels: endless
session: 4–10 min (a wave lasts 30–60 s plus a ~4 s tally; most players lose their cities between waves 6 and 12)
score: Missiles destroyed (25 × wave multiplier × chain step), plus 5 per unused interceptor and 100 per standing city at each wave's tally.
issues: 0
---

# City Defender — game design document

## Pitch

Missile Command: enemy warheads streak down toward six cities, and you pick points in the sky where
your interceptors burst into fireballs. Catch several trails in one blast and set off chain
explosions.

## Goal

In one round: keep at least one city standing for as many waves as possible. Across rounds: beat the
best score (Normal runs only).

## Core loop

Watch the incoming trails → tap a point ahead of them → the nearest base launches an interceptor that
explodes there → fireballs and chains clear the sky → the wave's tally pays for spare ammo and cities
→ bases reload for the next, bigger wave.

## Controls

- **Touch / mouse:** tap or click anywhere in the sky; the interceptor explodes at that point. Taps
  below the city line aim 90 px above the ground. The mouse crosshair follows the pointer
  (`games/city-defender/PlayScene.ts:56-61`). No on-screen buttons.
- **Keyboard:** arrows or W A S D move the crosshair at 720 px/s; Space / Z / Enter (A) or
  X / Shift (B) fire at it (`PlayScene.ts:228-233`). Esc or P pauses. On desktop the keys are
  drawn as key caps (`keyHelp` in `main.ts`) on the menu's how-to card and the pause strip, and along
  the bottom of the first round (`showKeyHelp`, `PlayScene.ts:63`).
- **Gamepad:** stick moves the crosshair, A or B fires.

## Rules and mechanics

- **Ground:** y 1150 on the 720×1280 portrait screen. Three launch bases at x 70, 360, 650 and six
  cities at x 150–570 (`field.ts:9-11`, built by `buildWorld`, `field.ts:50-74`).
- **Bases:** 10 interceptors each per wave (14 in Easy), shown in a HUD chip under each base and turning LOW at
  3 and OUT at 0 (`PlayScene.ts:48-51, 87-92`). The base nearest to the target fires; the centre base's interceptors fly at
  1150 px/s, the outer ones at 820 px/s (`PlayScene.ts:111-126`, `field.ts:76-83`). A hit base is out (ammo 0) for the
  rest of the wave; all bases are rebuilt and reloaded at the start of the next wave
  (`PlayScene.ts:97-100`).
- **Blasts:** a player fireball grows to radius 78 (92 in Easy) in 0.32 s, holds 0.25 s and fades
  over 0.45 s. Any missile inside is destroyed and spawns its own 44 px fireball one chain step
  higher, so chains cascade (`PlayScene.ts:128-133, 271-290`, `field.ts:105-116`). Three kills by one fireball show
  "COMBO!".
- **Enemy missiles:** each wave sends `min(34, 8 + round(3 × wave))` missiles (11 on wave 1) in salvos
  of 1 to `min(4, 1 + floor(wave/2))`, every `max(0.9, 3.2 − 0.18 × wave) × (0.6–1.2)` s
  (`PlayScene.ts:103, 236-245`). Speed is `min(240, 66 + 13 × wave)` px/s ±15% (×0.7 in Easy). 72% of
  missiles aim at a city, the rest at any living site (`PlayScene.ts:136-142`).
- **Splitting:** from wave 3, a missile has a `min(35%, 8% + 3% × wave)` chance to split at a random
  height between y 300 and 650, adding two more warheads (three in all) (`PlayScene.ts:150, 263-267`).
- **Impact:** a missile reaching the ground blasts a small enemy fireball (it does not destroy other
  missiles) and ruins its target city or base (`PlayScene.ts:160-178`). A low-health alarm plays when
  one city is left.
- **Bonus cities:** one every 10,000 points (6,000 in Easy; Easy also starts with one spare). At the
  end of a wave's tally one ruin is rebuilt; extra bonus cities are banked (`PlayScene.ts:206-218`).

## How a round ends

- **Loss:** the last city is ruined → `this.endGame({ title: t('fallen'), delay: 1500 })`
  (`games/city-defender/PlayScene.ts:176`). Title "CITIES FALLEN" / "ŞEHİRLER DÜŞTÜ". Losing all
  bases does not end the round; the wave plays out with no ammo.
- **Other:** quitting from the pause menu returns to the menu without a result.
- **Win:** none. Waves continue forever; `win: true` is never passed.
- **Ads:** no `ads` block in `main.ts`: no rewarded continue, no 2× reward.

## Progression and difficulty

- A wave ends when every missile, interceptor and fireball is gone; the tally then counts leftover
  interceptors and standing cities, and the next wave starts about 2–4 s later (`PlayScene.ts:181-219,
  295`).
- The score multiplier is `min(6, 1 + floor((wave − 1)/2))`: x1 on waves 1–2, x2 on 3–4 ... x6 from
  wave 11 (`PlayScene.ts:66`), shown in the HUD's right chip.
- Difficulty scales with `lvl = 1 + (wave − 1) × ramp`: missile count (cap 34 at wave 9), salvo size
  (cap 4 at wave 6), salvo interval (floor at wave 13), speed (cap at wave 14), split chance (cap 35% at
  wave 9). Cities are never rebuilt for free, so damage accumulates.
- **Easy / Normal** (`difficulty: true`): Easy has 14 interceptors per base, radius 92 fireballs,
  missiles 30% slower, a ramp at half pace, one spare city from the start and a bonus city every 6,000
  points (`PlayScene.ts:14-17`).

## Scoring and records

- Destroyed missile: 25 × multiplier × (1 + chain step) (`PlayScene.ts:280`).
- Tally: 5 × multiplier per unused interceptor, 100 × multiplier per standing city
  (`PlayScene.ts:191, 200`).
- The running score is sent in GHA_END; higher is better; Easy runs do not set the best.

## Modes

Solo only, Easy / Normal.

## Content

One fixed ground layout (6 cities, 3 bases); waves are generated from the formulas above. Cities,
ruins and hills are drawn in code (`makeTextures`, `field.ts:23-43`).

## Session length

Wave 1 has 11 slow missiles and takes under a minute; by wave 9 a wave is 34+ fast missiles against 30
interceptors. An average player loses the last city between waves 6 and 12, about 4–10 minutes.

## Presentation

2D, retro style. Night-sky gradient with twinkling stars, Kenney `space-shooter` turrets, guns, laser
markers and warheads, a Kenney `shooting-gallery` crosshair, flickering multicolour fireballs, red
trails. Juice: shakes on impacts, red flash when a site falls, bursts, a coin-counting tally. Sounds
from `oga/junkala-sfx`. No platform character.

- **Orientation:** fixed portrait. The warheads' fall time, the salvo rhythm and the interceptors'
  reach are tuned for the tall sky over a 720 px ground with six cities; a landscape sky would be
  shorter and wider and change how long a player has to stop each warhead, so the game stays
  portrait.
- **Menu theme** (`theme.ts`, `menuTheme` in `main.ts`): a missile-defence command bunker in Press
  Start 2P, in olive gunmetal, steel and the amber of an old radar tube. A white-to-amber pixel logo
  with a red rim over a pixel skyline under a flickering blast, two warhead trails coming in and the
  interceptor's trail going up; buttons are chamfered console keys in steel bezels: PLAY the amber
  LAUNCH key lit from inside in a yellow-and-black hazard-striped bezel, the rest gunmetal with an
  amber lamp that lights on hover and on the chosen difficulty; a gunmetal rail with an amber range
  scale and hazard-striped plates round the screen with an amber radar scope in each corner; the
  how-to on an amber radar tube with range rings. The pause and result screens ("CITIES FALLEN"
  painted ahead) and the HUD chips (steel-bezelled read-outs with an amber scale) wear the same look.
- **Menu backdrop** (`demo.ts`, `menuDecor`): an attract mode. The real battlefield (`field.ts`,
  shared with the Play scene: sky, ground, bases, cities, trails and blasts) under a wave 4–7 already
  under way, with the Play scene's salvos, speeds, targets and splits. A bot glides the crosshair to
  the most urgent warhead no blast covers yet, leads it by the interceptor's flight time and fires
  from the nearest base with interceptors left; its blasts chain as in play. Cleared waves reload
  the bases; once every city is ruined it starts over quietly. No sound, score, best or platform
  calls; everything sits below the menu's vignette and stops with the menu.

## Open questions and issues

None found.
