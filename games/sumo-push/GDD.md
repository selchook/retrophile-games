---
slug: sumo-push
title: { en: Sumo Push, tr: Sumo Güreşi }
engine: phaser
orientation: adaptive
structure: match
modes: [vs-ai, online-2p]
win: Solo has none (matches go on against ever smarter rivals until one is lost); online, win the best-of-five match.
ends_when: Solo, the first lost match (MATCH LOST); online, one side reaches three bout wins or the opponent leaves.
won_flag: sometimes
levels: 6 rival ranks (Rookie to Yokozuna), the last repeating
session: 2–6 min solo (a best-of-five match is 30–90 s; most runs end on the 3rd–5th rival); about 1 min online
score: Solo, 100 × rival rank per bout won plus 5 per second under 20 s, and 300 × rank per match won.
issues: 0
---

# Sumo Push — game design document

## Pitch

Top-down sumo on a round clay ring: walk to build momentum, DASH to throw your weight, shove the rival
past the rope before the shrinking ring does it to you. Best of five bouts per match.

## Goal

Solo: beat as many rivals as possible; one lost match ends the run. Online: win the best-of-five
match. Many rounds: a higher best score.

## Core loop

1. 3-2-1 countdown, GO.
2. Circle and lean on the rival, keep the centre behind you.
3. Dash when lined up through the rival towards the rope; dodge or out-time their dash.
4. One wrestler slides out: the bout is scored; first to three bout wins takes the match.

## Controls

- **Touch:** a floating joystick on the screen (core `Controls`, `joystick: true`) and one round
  button on the right with the house dash icon (`buttonIcons: { A: 'dash' }`) and a cooldown ring round
  the wrestler (`PlayScene.ts:139`).
- **Keyboard:** arrows / WASD move; Space, Z or Enter dash (core A button). Esc / P pause (solo only).
  The keys are listed in `keyHelp` (`main.ts`): the menu's HOW TO PLAY card, the pause strip and a
  strip under the ring when play first starts (`showKeyHelp`).
- A dash goes in the held direction, or straight ahead when nothing is held.

## Rules and mechanics

Constants at `dohyo.ts:9–14` and `PlayScene.ts:11–15`; the movement, contact and AI are in `dohyo.ts`,
shared with the menu's backdrop bout:

- **Ring:** radius 300 px, shrinking from 5 s after GO at 6 px/s down to 150 px (reached after 30 s).
  A wrestler is out when its centre is more than `ring + 0.2 × 44` px from the middle; if both are
  out the one further out loses (`PlayScene.ts:369`).
- **Wrestlers:** radius 44 px, acceleration 2100 px/s², top walking speed 330 px/s, damping 4.2/s.
- **Dash:** 980 px/s for 0.22 s, then a 1.5 s cooldown. A dashing wrestler counts as 2.6× heavier in
  collisions, adds 240 px/s of extra shove and its dash ends on contact (`collide`,
  `dohyo.ts:137`). Restitution 1.35. The simulation runs 4 sub-steps per frame.
- **Dash advantage:** at GO the other side's dash needs 1 s to charge. The player has it in the first
  bout (online: the room's starter); afterwards the winner of the last bout keeps it
  (`PlayScene.ts:346`).
- **AI** (`rivalInput`, `dohyo.ts:160`): skill `s` from 0 to 1. Below 0.35 it walks straight at the
  player and dashes at random; from 0.35 it gets on the centre side to push outwards, stays off the
  rope, and dashes when lined up (more often with skill); from 0.5 it avoids dashes that would carry
  it out; from 0.6 it escape-dashes sideways along the rope. It re-decides every
  `(0.22 − 0.15·s) × think` seconds, with random wobble `(1 − s) × 0.5`, at `(0.7 + 0.3·s) × power` push.
- **Skill per rival** (`TUNING`, `PlayScene.ts:33`): Normal `0.25 + 0.15 × rank`, capped at 1
  (Rookie 0.25, Novice 0.40, Wrestler 0.55, Master 0.70, Champion 0.85, Yokozuna 1.0). Easy
  `0.15 + 0.075 × rank`, capped at 0.6, thinks 1.6× slower and pushes at 85%.

## How a round ends

- **Solo, a lost match:** `games/sumo-push/PlayScene.ts:259`,
  `endGame({ title: t('matchLost'), delay: 1600 })`, no `win`: "MATCH LOST" / "MAÇI KAYBETTİN".
  A won match never ends the run: it brings the next rival (`PlayScene.ts:263`). After Yokozuna the
  name stays Yokozuna and the skill stays at its cap, so solo has no win state.
- **Online, match decided:** `games/sumo-push/PlayScene.ts:253`,
  `endGame({ win, title: win ? 'YOU WIN!' : 'YOU LOSE', delay: 1600 })`, `win: true` for three bout
  wins.
- **Online, opponent leaves:** core, `win: true`, "Your opponent left" (`src/core/ArcadeScene.ts:95`).
- **Other:** quitting from the pause menu (solo). A bout cannot stall for long: the ring reaches its
  150 px minimum 30 s after GO.
- **Ads:** no `ads` entry in `main.ts`; no continue and no doubled reward.

## Progression and difficulty

Solo, within a run: each won match raises the rival rank and skill (above). The menu's Easy / Normal
toggle (`difficulty: true`) picks the tuning; Easy runs are practice and stay off the leaderboard.
Nothing but the best score is saved.

## Scoring and records

- Solo bout win: `100 × (rank + 1) + 5 × max(0, round(20 − bout seconds))` (`PlayScene.ts:227`).
- Solo match win: `300 × (rank + 1)` (`PlayScene.ts:263`).
- Online: the score is set to `100 × bouts won`, plus 300 for the match winner (`PlayScene.ts:250`).
- Higher is better. The HUD shows a chip per side with three pips for bout wins, the bout number and
  the rival's rank.

## Modes

- **Against the computer:** the ladder above.
- **Online, 2 players** (`"multiplayer": true`): one best-of-five match, no pause. The host simulates
  both wrestlers and sends snapshots about 20 times a second; the guest sends its input, predicts its
  own wrestler and draws the host's from snapshots interpolated 100 ms in the past. The guest's view
  is turned 180° so both players see themselves in red at the bottom.

## Content

One ring, six rival ranks. All art is drawn in code (`makeSumoTextures`, `dohyo.ts:23`): the two
wrestlers, the clay platform, the crowd.

## Presentation

- **Menu theme** (`theme.ts`, `SUMO_THEME`): Spicy Rice in a sumo hall. PLAY is red lacquer, the
  other buttons indigo banner cloth, each bound in the ring's straw rope; the rope runs round the
  screen with a purple roof tassel in each corner; the how-to is a banzuke sheet (cream washi, red
  rules, a seal); the logo carries the referee's gunbai fan. The pause and result cards use the same
  skin.
- **Live backdrop** (`demo.ts`, `attractBout`): two bots wrestle on the real dohyo with the game's
  own movement, contact, rival AI and shrinking ring; after a push-out they return to their marks.
  No sound, no score; it opens mid-bout and stops with the menu.
- **Orientation: adaptive** (1.3). Phones keep the portrait 720×1280 hall exactly as before: the
  scoreboard above the ring, the thumb controls below it. Desktops and tablets get landscape 1280×720:
  the world stays 720×1280 and a zoomed camera (`frame.ts`, `FieldFrame`) frames the dohyo and the
  crowd round it (`FIELD_REGION`, y 250–1150, `sides.ts`) at 0.8 in the middle. The scoreboard sits in
  the side panels (`PlayScene.ts:121–135`): YOU and the bout on the left, the rival's chip and name on
  the right, under the core HUD row; the key caps at the foot of the left panel (`PlayScene.ts:144`).
  The panels continue the hall (`paintSides`): plum tiers of crowd and the four fusa tassels of the
  roof. On a touch tablet the DASH cooldown ring is drawn round the button on the screen camera
  (`PlayScene.ts:413`). The menu's attract bout is framed the same way (`menuFieldCamera`, `demo.ts`).
  Ring size, speeds and the rival's tuning are unchanged, and the online guest's view too.

Since 1.3.2 the game opens with its own boot intro (`intro.ts`): the dohyo from above in the sumo hall with the crowd round it; the two round wrestlers crouch at their start lines, red rocks back, charges and bumps blue, who slides back over the straw rope and plops down outside the ring in a puff of dust, and red glows gold as the crowd bounces before the themed logo lands.

## Session length

A bout lasts 5–20 s plus a 1.7 s countdown and 2.1 s after the push-out; a match is 3–5 bouts,
30–90 s. Most Normal runs win 2–4 matches before losing one: 2–6 minutes.

## Presentation

2D, modern style, adaptive (portrait 720×1280 on phones, the ring framed in landscape 1280×720
elsewhere). Top-down drawn wrestlers in red and blue belts, a straw rope
that flashes while the ring shrinks, cooldown arcs, dust trails at speed, hit bursts and shake scaled
by impact, a spinning loser, cheers or boos. Kenney `sfx-impact` punches and `oga/junkala-sfx`;
the core's "boss" track during play. No platform character.

## Open questions and issues

None found.
