---
slug: sky-jumper
title: { en: Sky Jumper, tr: Gök Zıplayıcı }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The hero drops below the bottom of the screen (YOU FELL!) or touches a monster any way but a stomp (CAUGHT!).
won_flag: never
levels: endless
session: 1–3 min (about 13–15 m of height per second of bouncing; most runs end between 500 and 2000 m)
score: Metres climbed, plus 20 per carrot, 100 per golden carrot, 50 per monster and 50 per 500 m mark.
issues: 0
---

# Sky Jumper — game design document

## Pitch

A Doodle Jump-style climber with the player's own Ayvago character: it bounces by itself, you only
steer left and right, wrapping round the screen edges, from grassy hills up into a starry night.

## Goal

One round: climb as high as possible and collect bonuses on the way. Many rounds: a higher best score.

## Core loop

1. Bounce off a platform automatically.
2. Steer while rising and falling to come down on the next solid platform.
3. Grab carrots, springs and jetpacks; stomp or avoid monsters.
4. Keep climbing until a miss drops you off the screen.

## Controls

- **Touch:** a floating joystick anywhere on the screen (core `Controls` with `joystick: true`;
  in landscape the side panels count too); sideways speed scales with how far it is pushed
  (`PlayScene.ts:66`, `:126`).
- **Keyboard:** ← → or A / D. Esc / P pause (core). On desktop the keys are drawn as key caps
  (`keyHelp`, `main.ts:56-59`) in the menu's how-to card and the pause strip, and along the bottom
  of the first round (`showKeyHelp`, `PlayScene.ts:71`).
- A hint ("Steer with the joystick" or "< Arrow keys >") shows for 2.2 s at the start.

## Rules and mechanics

- **Hero:** the platform character (`loadCharacter`, poses `jump`, `fall`, `hit`), 88 px tall. Gravity
  1850 px/s², bounce speed 1060 px/s (about a 303 px / 30 m hop), max fall 1300 px/s, sideways
  speed up to 620 px/s with smoothing (`course.ts:34-37`). Leaving one side of the screen enters the
  other. Height is counted at 10 px per metre.
- **Start:** the ground bounces the hero back up until it has climbed 60 m (`PlayScene.ts:150`).
- **Platforms** (`generate`, `course.ts:99`): one per step, gap `110+90d` to `160+110d` px, where
  `d` rises from 0 to 1 over the first 3000 m (`course.ts:89`).
  - normal: bounce.
  - moving (wood): `12% + 38%·d` of steps; slide at 90 to `120+160d` px/s, bouncing off the sides.
  - breaking (cracked): extra decoys between steps, `15% + 30%·d` of steps; they crumble and give no
    bounce. The main path never relies on them.
  - The look changes every 700 m: grass, sand, stone, snow, cake (`BIOMES`).
- **Items on a step's platform:**
  - spring, 8%: bounce at 1750 px/s with a spin (`SPRING_V`).
  - jetpack, `1.2% + 2%·d`, only above 300 m: 2.6 s of flight at 1500 px/s, then 700 px/s; it smashes
    any monster it hits, spiked balls included (`PlayScene.ts:191`).
  - carrot, 22% (15% of them golden): +20 / +100.
- **Monsters** above 150 m, `4% + 10%·d` per step (`course.ts:127`): flyman (sways ±110 px),
  wingman (crosses the whole screen), spiked ball (static, spinning). Falling onto a flyman or wingman
  from above stomps it (+50, a 1.1× bounce); any other touch, and any touch of a spiked ball, is
  CAUGHT!.
- **Sky:** day blue to deep night over 4000 m; stars fade in from 1500 m.

## How a round ends

- **Loss, fell:** the hero drops 60 px below the bottom of the view.
  `games/sky-jumper/PlayScene.ts:241` calls `die('fell')`, which ends at `PlayScene.ts:117` with
  `endGame({ delay: 1200, title: t('fell') })`: "YOU FELL!" / "DÜŞTÜN!".
- **Loss, caught:** a monster touch that is not a stomp, `PlayScene.ts:195` → `die('ouch')` →
  `PlayScene.ts:117`: "CAUGHT!" / "YAKALANDIN!".
- **Win:** none; the climb is endless and `win: true` is never passed.
- **Other:** quitting from the pause menu.
- **Ads:** no `ads` entry in `main.ts`; no continue and no doubled reward.

## Progression and difficulty

All inside a round, ramped by height through `d` (0 at the ground, 1 at 3000 m): wider gaps (up to
270 px against a 303 px hop, so late jumps are tight but always possible), more and faster moving
platforms, more cracked decoys, more monsters. No difficulty option, no saved progress besides the
best score.

## Scoring and records

Score = metres climbed (highest point) + bonus (`PlayScene.ts:91`). Bonus: carrot 20, golden carrot
100, monster 50 (stomp or jetpack), every 500 m mark 50 with a banner. Higher is better; the HUD
shows the score and the metres in the centre chip (in landscape the left panel's ALT chip).

## Modes

Solo only.

## Content

Endless, generated just above the camera with the core `rng` (one platform-type roll uses
`Math.random`). Art from Kenney `jumper` (backgrounds, five ground sets, items, enemies).

## Session length

A bounce takes about a second and gains 11–27 m, so 1000 m is a little over a minute. Most runs end
between 500 and 2000 m: 1–3 minutes.

## Presentation

2D, adaptive (portrait on phones, landscape on desktops and tablets; see Orientation), a 720×1280 field, Kenney Jumper pack art over parallax hills, a sky that darkens with height and
a starfield. Squash on every bounce, spring spin, jetpack flames, crumbling platforms, bursts and
popups, shake and a red flash on death. Sounds from `oga/junkala-sfx`. Uses the player's platform
character with its own jump, fall and hit poses.

The course (bounce numbers, sky colours, hills, platform / item / monster generation, platform and
monster motion, clean-up) lives in `course.ts`, shared by the Play scene and the menu's attract
mode.

- **Menu theme** (`theme.ts`, `main.ts:54`): a breezy morning sky in Grandstander. Every button is a
  floating platform (a cap in its colour with a wavy edge over a tapering soil body): PLAY a grass
  platform, the rest sky-ice ones; the switches sit in a slot of night sky with stars, puffy clouds
  run round the screen with a spring in each corner, the how-to is written on a big cloud with a
  carrot and a golden carrot, and a golden carrot leaping off a spring on a grass platform is the
  logo's emblem. The pause and result screens use the cloud card (red YOU FELL! / CAUGHT!
  headings); the HUD chips are little clouds, the pause button a sky-blue puff.
- **Live backdrop** (`demo.ts`, `main.ts:52`): attract mode. A bot climbs the real course with the
  player's character, using the Play scene's gravity, bounce, spring, steering speed, landing rule,
  monsters and items: after every bounce it picks the best solid platform it can reach and steers
  for it, rides springs and jetpacks, grabs carrots and now and then misses a step or meets a
  monster. A new climb starts quietly at 100–1,700 m after a fall, a catch or 900 m of climbing. The
  course scrolls in a container (the menu's camera stays still); it sits at depth −240…−180 under
  the theme's vignette, never touches the score, best, sound or platform, and stops with the menu.
- **Orientation:** adaptive since 1.2 (owner request). The platform gaps, the 303 px hop, the
  steering speed and the screen wrap are tuned for the narrow 720 px column and the 1280 px view
  (how far ahead the next platforms show, how far the hero may drop before it is lost), so the field
  never changes shape: the course, the wrap and the view use `frame.ts`'s 720 × 1280 (`FW` / `FH`)
  in both shapes.
  - **Portrait (phones):** the field fills the screen exactly as before 1.2 (same HUD, joystick, menu).
  - **Landscape (desktops, tablets):** the sky is framed (`frame.ts` `framePlay`): the main camera,
    still scrolling upward with the hero, draws it scaled to the screen height (0.5625, 405×720 px)
    in the middle with a navy-and-white frame; a second camera draws everything fixed to the screen
    (HUD chips, pause button, the joystick, the steering hint, key help) unscaled. The starfield is
    part of the field; the fall and jetpack flashes are drawn inside it (`PlayScene.ts:95-99`). The
    side panels (`panels.ts`) are the same sky, a shade deeper, darkening with the altitude, with
    its stars and slow clouds: on the left the score and ALT chips and the next-mark card (the next
    500 m mark, a gauge of the climb towards it, its +50); on the right the BEST chip and the bonus
    card (carrot +20, golden carrot +100, monster +50, the jetpack's burn left while it flies). They
    only show what the run already tracks. The joystick works anywhere on the screen.
  - **Menu backdrop (landscape):** the attract climb keeps the same field on a camera of its own
    (`frame.ts` `frameDemo`), drawn under the menu's camera in the middle, the deeper sky on both
    sides.

Since 1.2.2 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/sky-jumper/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
