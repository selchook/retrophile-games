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

A bright toy foosball table in 3D. You stand behind your own goal and work the red team's rods:
slide them across, spin them to kick, and bang the ball past the blue goalkeeper. The computer (or a
friend online) works the blue rods from the other end. First to 5 goals wins.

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

- **Keyboard:** ←/→ or A/D slide the steered rods (up to 8.5 table units/s with 40 units/s²
  acceleration, `PlayScene.ts:20-21`), Space (or Z / Enter) kicks: a tap is a flick, holding winds
  up a stronger shot (full power after 0.55 s, `sim.ts:47`). ↑/↓ or W/S switch to the rod in front
  or behind. Esc or P pauses (solo only). The keys show on the first round (`showKeyHelp`,
  `PlayScene.ts:161`) and on the pause screen.
- **Touch:** drag anywhere on the table (below the HUD) to slide: the rods follow the finger
  relative to where it went down. A quick tap on the table is a flick. The KICK button (a flying
  ball, bottom right, `PlayScene.ts:273`) kicks while held, with a power ring around it; the SWAP
  button above it moves the selection one rod forward (from the attack it wraps to the goalkeeper).
  A slide track along the bottom shows where the men stand.
- **Gamepad:** the house mapping (d-pad / stick as arrows, A as Space, Start pauses).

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
  `PlayScene.ts:597`).
- **CPU** (`ai.ts`): plays through the same input a player has (where its men stand, hold, release).
  It reads the ball every 0.24–0.11 s (Normal), lines up with 0.5–0.1 units of error, slides at
  55–97% speed, winds up slow balls into hard shots (10–70% of the time) and aims for the side of
  the goal the keeper leaves open (15–80%), all set by its skill (`PlayScene.ts:462-472`).
- **CPU level** (`PlayScene.ts:411`): `1 + your goals + floor(CPU goals / 2)`, capped at 5, shown in
  the CPU LEVEL chip. A level-up is called out before the next serve.
- **Easy** (`PlayScene.ts:26-29`): the CPU's skill tops out at 0.45 of the ramp. It reads the ball
  35% later, lines up with 50% more error and slides at 85% speed.

## How a round ends

The only end path in the game's own code is `finish()` (`PlayScene.ts:442-458`), called when either
side reaches 5 goals: from `scored()` (`PlayScene.ts:416`, solo and online host), and on the online
guest from the snapshot handler (`PlayScene.ts:710`). A goal is the ball crossing into a goal box
(`sim.ts:390`) on the host. `finish()` plays a fanfare or a soft tune and a banner. After 2.1 s it
calls `endGame({ win, title })` (`PlayScene.ts:456`).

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
scores. The menu offers Easy and Normal (`difficulty: true`, `main.ts:54`); Easy runs are practice
and do not count for the best. Nothing else is saved between matches.

## Scoring and records

Solo (`PlayScene.ts:400-407`, `:446`, `:574`):

- Goal: 100 + 25 x (CPU level − 1).
- Power bonus: (ball speed − 9) x 6, at most 50 (POWER SHOT +n callout from 15).
- Long shot: +50 instead, when the goal came straight off your goalkeeper or defence (LONG SHOT).
- Save: +15 when your goalkeeper or defence stops a CPU shot faster than 7 units/s rolling toward
  your goal, at most 10 per match.
- Win: +500 + 100 for every goal the CPU is short of 5.

The round's score (higher is better, never negative) goes to GHA_END and the local best; a lost
match still reports the points earned. Online the score is your goal count (`PlayScene.ts:413`,
`:708`).

## Modes

- **Solo vs CPU:** Easy or Normal; the player is red and defends the near goal.
- **Online 2 players:** the host is red, the guest blue; each sees their own goal at the bottom
  (the guest's camera stands behind the other goal). The host runs the ball, the goals and the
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
(`PlayScene.ts:15-18`).

## Presentation

3D (three.js through `@core/three`), modern style, everything modelled in code: warm toy colours,
a rug and soft lights, a ball that rolls with a shadow and a speed trail. Rods spin when they kick
and the men squash on contact. Kicks throw rings; goals light the lamps, nudge the camera and throw
confetti while the crowd cheers and claps (synthesised in `sounds.ts`), and the ball rumbles as it
rolls. Kick, wall and post sounds come from Kenney's impact sounds; whistle, goal, fanfare and lose
come from Juhani Junkala's effects. Music is the house `stage1` track. It does not use the platform
character (the figures are toy pegs).

Behind the menu two CPU teams play a friendly match while the camera circles the table
(`main.ts:14`). That backdrop is drawn cheaply, at 70% resolution with no shadows and no
reflections, so the menu stays quick to answer on slow devices. The cabinet's fixed boxes are merged
into a few meshes per material (`view3d.ts:339-414`), and the goal lamps' glows are hidden while dark.

## Open questions and issues

- The CPU's rods slide at up to 97% of a player's speed at level 5 on Normal, and it never tires. In
  headless tests it wins most long rallies against a passive defence; a designer may want to check
  that a new player can reach the fifth goal on Normal (`PlayScene.ts:462-472`).
