---
slug: foosball
title: { en: Foosball, tr: Langırt }
engine: phaser-3d
orientation: adaptive
structure: match
modes: [vs-ai, online-2p]
win: Score 5 goals before the opponent does.
ends_when: Either side reaches 5 goals (online also when the opponent leaves).
won_flag: sometimes
levels: 1 match (first to 5), CPU levels 1–5
session: 3–5 min (5 to 9 goals, each a 15–35 s rally plus about 3.5 s of goal show and serve)
score: Solo, 100 per goal plus 25 per CPU level above 1, power or long-shot bonuses, 15 per save (10 at most) and 500 + 100 per goal short of 5 for the win; online, your goals.
issues: 1
---

# Foosball — game design document

## Pitch

A bright toy foosball table in 3D. You work the red team's rods, watching either from behind your
own goal or through a TV camera on the long side of the table: slide them across, spin them to
kick, and bang the ball past the blue goalkeeper. The computer (or a friend online) works the blue
rods from the other end. First to 5 goals wins.

## Goal

Win the match 5 goals to fewer, earning as many points as possible on the way (goals against a
stronger CPU, hard shots, long shots and saves pay more). Over many rounds: a higher best score on
Normal.

## Core loop

1. The ball drops onto the centre spot and rolls toward the midfield of the team that conceded
   (the player at the start).
2. The game picks the two rods best placed for the ball; slide them so a man lines up with it.
3. Tap to flick it on, or hold to wind up and let go for a hard shot; block the other team's shots.
4. A goal lights the lamps, throws confetti, the crowd cheers and the next serve comes in about
   3.5 s; repeat until someone has 5.

## Controls

The controls follow the camera view (next section), so a slide always moves the men along the
rods as the screen shows them and a rod switch always moves along the table.

- **Keyboard, behind the goal** (the rods run across the screen): ←/→ or A/D slide the steered rods
  (up to 8.5 table units/s with 40 units/s² acceleration, `PlayScene.ts:20-21`); ↑/↓ or W/S switch
  to the rod in front or behind.
- **Keyboard, TV view** (the rods run up and down the screen, your goal on the left): ↑/↓ or W/S
  slide the rods, →/D switches to the rod in front (toward the other goal on the right), ←/A to the
  one behind. The keys are read per view in `readPad()` and `rodKey` (`PlayScene.ts:400-421`,
  `:288-292`).
- **Both views:** Space (or Z / Enter) kicks: a tap is a flick, holding winds up a stronger shot
  (full power after 0.55 s, `sim.ts:47`). C switches the camera (`PlayScene.ts:293`). Esc or P
  pauses (solo only). The keys for the chosen view show on the first round (`showKeyHelp`,
  `PlayScene.ts:183`), in the pause strip and in the menu's HOW TO PLAY card: `keyHelp` is a getter
  that returns the rows for the current view (`main.ts:85`, `camera.ts:32-43`), and switching the
  camera redraws those keys in place (`refreshKeyHelp` in `src/core/key-help.ts`: the menu card
  without restarting the menu, which keeps its background match running; the first-round hint
  in play, `PlayScene.ts:367`).
- **Touch:** drag anywhere on the table (below the HUD) to slide: sideways behind the goal, up and
  down in the TV view; the rods follow the finger relative to where it went down
  (`PlayScene.ts:310-321`). A quick tap on the table is a flick. The KICK button (a flying ball,
  bottom right, `PlayScene.ts:302`) kicks while held, with a power ring around it; the SWAP button
  above it moves the selection one rod forward (from the attack it wraps to the goalkeeper). The
  camera button (the house camera icon, under the pause button, `PlayScene.ts:299`) switches the
  view; it shows on every device, so a desktop player can click it as well as press C. A slide track shows where the men stand: along the bottom behind the goal, upright at the
  bottom left in the TV view (`PlayScene.ts:338-348`).
- **Gamepad:** the house mapping (d-pad / stick as arrows, A as Space, Start pauses), so the d-pad
  follows the view like the arrow keys.

## Camera views

Two views (`camera.ts`), placed in `placeCamera()` (`PlayScene.ts:709-763`):

- **Behind the goal** (`goal`): behind your own goal, tilted down the table, steeper in portrait
  so the table runs up the tall screen. It drifts a little with the ball.
- **TV** (`tv`): a broadcast camera on the long side of the table, on your handles' side, so your
  goal is on the left and the other on the right. It is raised and angled down (about 12.5 units
  up and 11 out in landscape) and pans slowly along the table after the ball (eased at about 1.1/s,
  at most 0.7 units in landscape, where the whole table shows; up to 1.6 in portrait, where the
  goal ends sit at the screen edges and the pan brings the goal at the ball's end into view). No
  roll or zoom, to keep it calm.
- **TV near side** (`camNear`, `PlayScene.ts:740-749`): a ball on the camera's own half of the
  table would hide under the near wall and the handles, so as the ball crosses toward the near
  touchline the camera rises (up to 5 units in landscape, 6 in portrait), steps back a little and
  looks further down, eased in (about 1.6/s) and out again more slowly (0.9/s) as the ball goes
  back; on the far half it does not move.
- **Switching** (`switchCam()`, `PlayScene.ts:351-372`): C or the camera button; the camera glides
  to the other pose in 0.7 s (`CAM_GLIDE`, `PlayScene.ts:23`), a label names the view, and the
  rods stay where they are (the screen-relative slide value flips sign with the view).
- **Choice and defaults:** the menu offers CAMERA / KAMERA: GOAL | TV (KALE | TV) in the core's
  option slot (`menuOption: cameraOption`, `main.ts:82`; `camera.ts:57-112`), on every device (C
  on the menu switches it too). The choice is stored per orientation (`foosball:camera:land` / `:port`,
  `camera.ts:20-29`). Defaults: **TV in landscape** (desktops and tablets: the long table fills
  the wide screen) and **behind the goal in portrait** (phones: the table runs up the tall screen).
  TV is offered in portrait as well, framed for it: a higher, more distant camera (24 up, 17 out)
  lays the table across the middle of the screen, the HUD above it and the slide track, SWAP and
  KICK below it; the men are smaller than behind the goal, which is why it is not the default.
- **Online:** each player sees their own goal at the bottom (behind the goal) or on the left (TV):
  the guest's camera stands behind the other goal or on the other long side, and its input is
  mirrored to match (`PlayScene.ts:419`). The online menu has no option slot, so online players
  use their stored choice and switch with C or the button.
- The goal nudge (`camPush`) pushes the camera toward the goal scored in, along the table in both
  views; shakes work the same in both. The orange arrows sit on both side rails (`view3d.ts:484-493`),
  which the TV camera sees from above, near and far.

## Rules and mechanics

- **Table** (`sim.ts:15-38`): the playfield is 6.8 x 12 units (half width 3.4, half length 6), goal
  mouths 2 units wide and 0.8 deep, ball radius 0.17. Each side has four rods: goalkeeper (1 man,
  z 5.25), defence (2, z 3.75), midfield (5, z 0.75) and attack (3, z -2.25); the other team's rods
  are the mirror image, so the rods interleave down the table. Each rod slides a limited distance
  (`ROLE_TRAVEL`), so the men cover the width between them without reaching the walls.
- **Rod selection** (`sim.ts:188-202`): the steered pair is the rod whose feet reach the ball (best
  with the ball a little in front) and the rod behind it. The choice sticks until another rod is
  clearly better. A manual switch holds until the automatic pick changes. Rods the player does not
  steer follow the same line at half speed. The steered rods glow, with orange arrows on both rails.
- **Kicks** (`sim.ts:280-310`, `:455-470`): holding winds the men back 0.22–0.8 rad. Letting go
  swings them forward at 13–24 rad/s. A ball that lies just behind the rod is played with a loop:
  the feet lift over the top and sweep it forward. A foot that meets the ball while swinging forward
  kicks it at 8.5–17 units/s, depending on the foot's speed. The angle comes from where the ball hits
  the foot (up to 0.42 of the speed sideways) and from the rod's own slide (0.45 of the slide speed).
  One kick per swing; a still or slow foot blocks with a 0.38 bounce.
- **Ball** (`sim.ts:55-62`): sub-stepped 400 times a second. Exponential drag 0.32/s plus rolling
  resistance 0.55 units/s², side walls bounce at 0.72, the posts click. The raised edges and the
  dished corners near the goals push a slow ball back into play. A scored ball stays in the net
  (`sim.ts:394`).
- **Stalls** (`sim.ts:491-512`): a ball slower than 0.7 units/s, with no rod winding up next to it,
  gets a knock on the table after 4.5 s (A LITTLE NUDGE) and is served again after 9 s (NEW SERVE,
  `PlayScene.ts:688`).
- **CPU** (`ai.ts`): plays through the same input a player has (where its men stand, hold, release).
  It reads the ball every 0.24–0.11 s (Normal), lines up with 0.5–0.1 units of error, slides at
  55–97% speed, winds up slow balls into hard shots (10–70% of the time) and aims for the side of
  the goal the keeper leaves open (15–80%), all set by its skill (`PlayScene.ts:548-558`).
- **CPU level** (`PlayScene.ts:497`): `1 + your goals + floor(CPU goals / 2)`, capped at 5, shown in
  the CPU LEVEL chip. A level-up is called out before the next serve.
- **Easy** (`PlayScene.ts:28-31`): the CPU's skill tops out at 0.45 of the ramp. It reads the ball
  35% later, lines up with 50% more error and slides at 85% speed.

## How a round ends

The only end path in the game's own code is `finish()` (`PlayScene.ts:528-544`), called when either
side reaches 5 goals: from `scored()` (`PlayScene.ts:502`, solo and online host), and on the online
guest from the snapshot handler (`PlayScene.ts:832`). A goal is the ball crossing into a goal box
(`sim.ts:390`) on the host. `finish()` plays a fanfare or a soft tune and a banner. After 2.1 s it
calls `endGame({ win, title })` (`PlayScene.ts:542`).

- **Win:** you reach 5 goals first. `win: true`. Solo: the default title YOU WIN!, after +500 and
  +100 for every goal the CPU is short of 5. Online: YOU WIN!.
- **Loss:** the opponent reaches 5 first. `win: false`. Solo: NOT THIS TIME; online: YOU LOSE.
- **Other:** online, the opponent leaving ends the match as a win for you with the title "Your
  opponent left" (`src/core/ArcadeScene.ts:101`). Quitting from the pause menu (solo only) returns to
  the menu without a result screen. There is no draw and no time limit.

A win is reachable on both difficulties: your fifth goal always comes against the level-5 CPU. No
rewarded ads (`main.ts` has no `ads`), so no continue and no double.

## Progression and difficulty

Within a match the CPU climbs from level 1 to 5, one level per goal you score and one per two it
scores. The menu offers Easy and Normal (`difficulty: true`, `main.ts:55`); Easy runs are practice
and do not count for the best. Nothing else is saved between matches.

## Scoring and records

Solo (`PlayScene.ts:486-493`, `:532`, `:665`):

- Goal: 100 + 25 x (CPU level − 1).
- Power bonus: (ball speed − 9) x 6, at most 50 (POWER SHOT +n callout from 15).
- Long shot: +50 instead, when the goal came straight off your goalkeeper or defence (LONG SHOT).
- Save: +15 when your goalkeeper or defence stops a CPU shot faster than 7 units/s rolling toward
  your goal, at most 10 per match.
- Win: +500 + 100 for every goal the CPU is short of 5.

The round's score (higher is better, never negative) goes to GHA_END and the local best; a lost
match still reports the points earned. Online the score is your goal count (`PlayScene.ts:499`,
`:830`).

## Modes

- **Solo vs CPU:** Easy or Normal; the player is red and defends the near goal (the left one in
  the TV view).
- **Online 2 players:** the host is red, the guest blue; each sees their own goal at the bottom, or
  on the left in the TV view (the guest's camera stands behind the other goal or on the other long
  side). The host runs the ball, the goals and the
  serves and sends a snapshot about 20 times a second. The guest steers its own rods locally and
  sends where they are about 20 times a second. Kick releases go out at once both ways, and the
  guest predicts the ball between snapshots. The first serve goes to the round's starter. First to
  5, no CPU levels; quick chat in the top-left. A leaver hands the other player the win.

## Content

One table, built in code (`view3d.ts`): a wooden cabinet on legs, felt with pitch lines, chrome
rods with team-coloured grips, 22 toy figures with mixed hair colours, goal boxes with nets, corner
lamps. No levels or maps.

## Session length

About 3–5 minutes. A match is 5 to 9 goals. Headless CPU-against-CPU matches scored about every
15–35 s of live play, and every goal adds 2.3 s of goal show plus a 1.15 s serve
(`PlayScene.ts:16-19`).

## Presentation

3D (three.js through `@core/three`), modern style, everything modelled in code: warm toy colours,
a rug and soft lights, a ball that rolls with a shadow and a speed trail. Rods spin when they kick
and the men squash on contact. Kicks throw rings; goals light the lamps, nudge the camera and throw
confetti while the crowd cheers and claps (synthesised in `sounds.ts`), and the ball rumbles as it
rolls. Kick, wall and post sounds come from Kenney's impact sounds; whistle, goal, fanfare and lose
come from Juhani Junkala's effects. Music is the house `stage1` track. It does not use the platform
character (the figures are toy pegs).

Behind the menu two CPU teams play a friendly match while the camera circles the table
(`main.ts:15`). That backdrop is drawn cheaply, at 70% resolution with no shadows and no
reflections, so the menu stays quick to answer on slow devices. The cabinet's fixed boxes are merged
into a few meshes per material (`view3d.ts:339-414`), and the goal lamps' glows are hidden while dark.

Since 1.0.4 the game opens with its own boot intro (`intro.ts`): the toy table from above in the games room (sideways in landscape, upright on a phone), the red striker meeting a pass and kicking it past the blue backs and a wrong-footed keeper into the net, confetti and a red bead sliding along the score wire, then the Foosball logo.

## Open questions and issues

- The CPU's rods slide at up to 97% of a player's speed at level 5 on Normal, and it never tires. In
  headless tests it wins most long rallies against a passive defence; a designer may want to check
  that a new player can reach the fifth goal on Normal (`PlayScene.ts:548-558`).
