---
slug: hoop-shot
title: { en: Hoop Shot, tr: Basket Atışı }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: A round ends below its target (the last ball plays out or the shot clock reaches zero first).
won_flag: never
levels: endless rounds of 25 balls (5 racks of 5); the rules stop tightening at round 9
session: 3–6 min (a round is 46–62 s plus banners; most players reach rounds 4–6, a good shooter keeps going)
score: 100 per basket (200 money ball), +50 swish, streak and perfect-rack bonuses, 20 per second left on a passed round.
issues: 0
---

# Hoop Shot — game design document

## Pitch

A five-spot three-point contest seen through the shooter's eyes: time a swinging power meter, nudge
the aim, and watch the ball rattle the rim, kiss the glass or swish through. Make the target before the
buzzer to advance.

## Goal

Each round: reach the round's target points (made baskets, money balls count 2) from 25 balls before
the shot clock runs out. The run is endless; the aim over runs is a higher score.

## Core loop

1. A banner shows `ROUND n` and `Target: n points`; the camera stands at the left corner.
2. Pick up a ball (0.32 s), hold to charge: the meter swings up and down, release in the green band.
3. Slide or press ← → to aim; the aim sways ("nerves") while charging.
4. Five balls per spot, the fifth is the MONEY BALL; the camera walks to the next spot (1.05 s).
5. After the 25th ball (or the buzzer) the round passes or the run ends.

## Controls

- **Touch / mouse:** hold anywhere (except the pause corner, the top-right 120 × 130 px) to charge,
  slide sideways to aim (0.014° per px of the picture, ±6°; in landscape the slide is measured
  through the camera's zoom, so the same aim takes the same distance in picture units), lift to shoot
  (`games/hoop-shot/PlayScene.ts:217-231`).
- **Keyboard:** hold Space, ↑, W or Z to charge, release to shoot; ← → or A / D aim at 4°/s
  (`PlayScene.ts:209-216,433-435`). Esc / P pause.
- **Gamepad:** house mapping (A = Space charges, D-pad aims).

## Rules and mechanics

- **Spots** (`games/hoop-shot/sim.ts:32-40`): left corner, left wing, top of the key, right wing, right
  corner; 5 balls each; the 5th ball of every rack is a money ball worth 2 target points.
- **Shot:** launch at 52° with 13 rad/s backspin; speed = ideal speed × (1 + 0.0045 + (meter − 0.7) ×
  spread) (`sim.ts:155-174`), where the ideal speed carries the ball through the ring's centre. With the
  aim on the ring a ball goes in from about 0.3 % under to 1.2 % over that speed at every spot (a
  shorter one catches the front rim, a longer one still drops or banks in), so `MAKE_CENTRE` = 0.45 %
  (`sim.ts:162`) puts a meter of 0.7 in the middle of that window: it scores from about −0.75 % to
  +0.75 % around a perfect release. The meter is a triangle wave 0 → 1 → 0; the green band is
  ±`0.034 × 0.12 / spread` around 0.7 (`PlayScene.ts:514-516`), ±0.41 % of the speed, so all of it
  scores with the aim on. A 3D ball sim handles rim, backboard, net and floor bounces.
- **Round rules** (`PlayScene.ts:46-61`), round n, k = n − 1. Rounds 1–3 tighten fast; from round 4
  the clock, target and meter move one notch a round until round 9, then hold:
  - clock `k ≤ 2 ? 62 − 6k : max(46, 50 − (k − 2))` s: 62, 56, 50, 49, 48, 47, then 46 from round 7
  - target `k ≤ 2 ? 9 + 3k : min(21, 15 + (k − 2))`: 9, 12, 15, 16, 17, 18, 19, 20, then 21 from round 9
    (30 points are on offer)
  - meter period `k ≤ 2 ? 1.0 − 0.09k : max(0.72, 0.82 − 0.02(k − 2))` s: 1.0, 0.91, 0.82, 0.80, 0.78,
    0.76, 0.74, then 0.72 from round 8
  - spread `min(0.17, 0.12 + 0.025k)`: 0.12, 0.145, then 0.17 from round 3 (the green band narrows
    with it); aim sway `min(1.25, 0.35 + 0.45k)`°: 0.35, 0.8, then 1.25 from round 3.
- **Aiming help** (`PlayScene.ts:718-729`): the full arc for the first two spots of round 1, a short stub
  for the rest of round 1 and the first spot of round 2, nothing after. A rim marker turns green when
  the aim is within 0.6°.
- **Miss calls:** AIR BALL!, RIM OUT! (power right, aim off), SHORT! / LONG!.
- **Buzzer:** at 0 s the ball in hand is dropped and the round ends once the balls in the air land
  (`PlayScene.ts:380-386,502`).

## How a round ends

- **Loss:** `games/hoop-shot/PlayScene.ts:361` — `endGame({ title: timeLeft <= 0 ? t('timeUp') : t('out'),
  delay: 1500 })` when a round ends with points below the target. Title **TIME'S UP! / SÜRE BİTTİ!**
  if the clock ran out, otherwise **KNOCKED OUT! / ELENDİN!**; `win` false.
- **Win:** none. Passing a round (`PlayScene.ts:349-356`) shows YOU ADVANCE! and starts the next round;
  the run is endless and only ends in a loss.
- **Other:** pause menu RETRY / MENU.
- **Ads:** no `ads` option in `games/hoop-shot/main.ts`; no continue, no double.

## Progression and difficulty

Rounds 1–3 shorten the clock, raise the target, speed the meter, narrow the green band and add aim
sway quickly; the band and the sway stop at round 3 (spread 0.17, 1.25°). From round 4 the clock loses
a second, the target gains a point and the meter gets 0.02 s faster each round until the caps: 46 s
from round 7, a 0.72 s meter from round 8 and 21 of 30 points from round 9, after which every round is
the same.

The caps keep that round clearable (checked by playing whole rounds through `sim.ts` with the game's
clock, pickup and camera times, the meter, frame steps and the sway; every shooter aims at the green
middle, which is the middle of the make window): a near-perfect shooter (8 ms timing error, waits for a
green moment when the sway is small) averages 28.8 of 30 and always passes; a skilled one (16 ms)
averages 24 and passes 93 %; a competent one (25 ms) averages 17.5 and passes about 16 %. Rounds 4–8
pass 89 %, 73 %, 60 %, 35 % and 26 % of the time for the competent shooter (the skilled one 100 % to
round 6, then 97 %), rounds 1–3 100 %, 100 % and 96 %. The cap was 19 points until the owner raised it
to 21 so the hardest round stays a test for a skilled shooter (19: skilled 98 %, competent 37 %).
The green band is ±17 ms at the cap, inside a make window of about ±32 ms. Before the band was centred
(it sat on the short edge of the window, so its lowest part hit the front rim) the same shooters,
the competent one aiming at the green middle, passed the cap 100 %, 95 % and 9 %. The old caps (36 s, 26 points,
0.55 s meter, ±10 ms band, 2.2° sway, reached by rounds 5–7) left a perfect shooter about 13 of 30
points, so rounds 5+ could not be passed. Nothing carries over between runs; no Easy mode.

## Scoring and records

Per make (`PlayScene.ts:541-587`): 100 (200 money ball), +50 for a swish (no rim, no board), and from the
third make in a row +25 × (streak − 2), capped at +150. A perfect rack (5/5) adds 250. A passed round
adds 20 per second left (`PlayScene.ts:350`). The run total is the GHA_END score and the best; higher
is better. Target points (the 9–26 count) only decide passing, not the score.

## Modes

Solo only.

## Content

One arena (drawn in pseudo-3D by `view.ts`), five fixed spots; rounds generated from `roundRules`.

## Session length

A round lasts its clock (62 s down to 46 s) plus about 4 s of banners. Rounds 1–3 are generous with the
aiming arc and wide green band; most players fall in rounds 4–6, so a run is 3–6 minutes. A skilled
shooter can keep going, since the rounds stop getting harder at round 9.

## Presentation

**Orientation: adaptive** (portrait 720 × 1280 on phones, landscape 1280 × 720 on desktops and
tablets; `games/hoop-shot/frame.ts`). The camera's picture keeps its size in game units in both: the
same 720 × 1280 projection, focal length, spots, hoop, ball physics, meter, aim sway and round
targets. Portrait shows it 1:1 exactly as before. Landscape frames the picture from under the roof to
the rack (y 110–1280) at the screen's height (zoom 0.62) in the middle, and the arena is drawn wider
than the picture with the same camera (`WIDE_X0`–`WIDE_X1`, `arenaTexture` in `view.ts`), so the
stands, ad boards and court run on to the screen's edges: scenery only, the shot is the same. The
main camera zooms; a second, unzoomed camera draws the HUD (clock and rack dots left, the points
right), the spot name, the banners, the hint line and the power meter, which stands right of the
picture at full size. The hoop is drawn smaller on screen than in portrait (the whole picture is),
but every distance, speed and window the player times is the same.

**Menu** (`theme.ts`, `HOOP_THEME`): Bungee, a three-point night in the arena. The buttons are
basketball leather (PLAY: the ball's pebbled orange with its black seams) or the home team's plum
jersey with white and gold piping; the switches sit in the scoreboard's dark slot, the court's maple
with its painted sideline runs round the screen with a ball in each corner, the how-to is on the
coach's whiteboard (a faint X-and-O play, a clip on top, a marker tray) and a ball on fire on its arc
stands behind the orange logo. Pause and result screens wear the same card and buttons. **Live
backdrop** (`demo.ts`, `attractShootaround`): a bot shoots the real racks on the real court (the Play
scene's arena, lights, hoop, net, ball sprite and `stepBall` physics, from the Play scene's camera at
each spot): five balls near the green band from a spot (most go in, some rim out), then the camera
glides to the next spot, round the arc and back. It opens with a shot in the air, never touches the
score, the best, the platform or the sound, sits at depth -100 and below under the theme's vignette
and stops with the menu. In landscape it is framed as in play (`frameMenuField`: a court camera
under the menu's own, the arena drawn wide). On desktop the keys are listed as key caps in the menu's HOW TO PLAY card and
along the bottom of the pause screen (`keyHelp`, `main.ts:41-45`), and once over the court when the
first round starts (`showKeyHelp`, `PlayScene.ts:203`; in landscape on the stands left of the court).

**Play:** 2D with a hand-rolled 3D projection, modern style. The ball is the project owner's
basketball model, rendered by `tools/build-ball-sprite.mjs` into a 32-frame spin sheet (and a gold sheet
for the money ball) under the fixed highlight and rim shadow of `hs-shade`; in flight the sprite turns its
axis onto the spin axis the camera sees and steps through the sheet as fast as the ball spins, so a
shot's 13 rad/s backspin shows its face rolling back down towards the shooter (`view.ts:376-384`,
`PlayScene.ts:448-455`). Arena lights, beams and varnish
reflections, crowd camera flashes, a fiery trail on a hot streak, net stretch and sway, rim glow,
swish rings, bursts, screen flashes and shake; LED shot clock in a HUD chip with rack dots. Kenney
impact sounds and `oga/junkala-sfx`. No platform character.

Since 1.4.2 the game opens with its own boot intro (`intro.ts`): the arena on a three-point night from the shooter's spot: spotlights sweep the stands, the ball catches fire on its arc and drops clean through the rim, the net snaps, the crowd's cameras flash and gold sparks burst, then the logo lands.

## Open questions and issues

None found.
