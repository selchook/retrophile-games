---
slug: couch-hop
title: { en: Couch Hop, tr: Koltuktan Koltuğa }
engine: phaser-3d
orientation: adaptive
structure: campaign
modes: [solo]
win: Clear room 12 (the Villa's Grand Hall) in a run that cleared rooms 1–11 before it, then press CELEBRATE! on its card.
ends_when: The hero touches the floor with no heart left (loss) or room 12 is cleared and its card closed with CELEBRATE! (win).
won_flag: sometimes
levels: 12 hand-made rooms in 3 homes of 4 (the Flat, the Family House, the Villa)
session: 1–2 min a room (pars 15–32 s plus the map and card); 15–25 min for a whole run of 12
score: Cookies 10 and teddies 100 in play; per clear 200 + 10 per second under par + 300 with no hot feet; each room counts once per run, at its best; 250 per heart left after the last room.
issues: 1
---

# Couch Hop — game design document

## Pitch

"The floor is hot!" as a cheerful 3D platformer: hop from the bed to the sofa, over the coffee table
and along the bookcases to the door where the family waits, without touching the glowing floor.

## Goal

In one round (a run): clear the twelve rooms of three homes in order, collecting the three teddies and
the cookies of each room, before the hearts run out. Over many rounds: find every teddy (the map shows
each room's teddies ever found) and raise each room's best and the best run.

## Core loop

1. Home map: pick the room to play (the next one is coral, cleared ones teal); it turns live beside
   the board (landscape) or above it (portrait), the hero idling on its bed.
2. HOP IN!: the camera sweeps from the door (the family waiting) to the hero on the bed
   (`PlayScene.ts:194`, 1.9 s, skippable).
3. Hop from perch to perch along the room, taking teddies and cookies, to the wooden landing with
   the doormat by the open door.
4. The family cheers (2.4 s), then the room-clear card: teddies, time against par, the score lines;
   REPLAY or NEXT ROOM (CELEBRATE! after room 12). NEXT ROOM goes back to the map.

## Controls

- **Keyboard:** WASD / arrows run, relative to the camera (up runs into the room); Space (also Z or
  Enter, the core's A) jumps, held for a higher jump; Esc / P pauses. Map: arrows pick a room,
  Enter starts it. Cards: arrows move the focus, Enter presses, N picks NEW RUN on the saved-run card.
- **Touch:** the core's floating stick anywhere on the screen (`Controls({ joystick: true })`,
  `PlayScene.ts:97`), the JUMP icon button bottom right (`hud.ts` `JumpButton`, the house `jump`
  icon on a `TouchFace`), held for a higher jump. Map and cards: tap.
- **Gamepad:** the core mapping: stick / D-pad run, A jumps (held: higher), Start pauses.

## Rules and mechanics

All in the fixed-step sim (`sim.ts`, 60 Hz), numbers in `defs.ts`:

- **Hero:** runs at 5.2 m/s (ground acceleration 42, air 20: full air control), jumps at 8.6 m/s
  under gravity 28 (about 1.3 m); letting go of jump while rising cuts the rise to 3.6 m/s (variable
  height). Coyote time 0.1 s after running off an edge, a jump pressed up to 0.13 s before landing is
  buffered. Steps up to 0.16 m are walked over.
- **Beds** throw the hero up at 10.6 m/s, or 13.4 m/s when jump is held (or pressed just before) as
  it lands (`sim.ts:420`). **Sofas and cushions** give back half the fall speed (up to 6 m/s) when
  landing hard, and a jump from them is 12% higher. **Rugs and floor pillows** are safe islands on
  the floor. **Cardboard boxes** shake when stood on and vanish after 0.6 s (Easy 0.95 s), coming
  back 3.2 s later once nobody is in their place. **Ottomans, rolling desk chairs and laundry
  baskets** slide to and fro on a track (pausing at each end) and carry the hero (Easy: 75% speed).
- **Hot feet:** touching the floor (`sim.ts:399`) costs a heart (`sim.ts:465`), the hero hops on the
  spot for 0.5 s, then is carried in a 0.75 s arc back to the last safe perch (not a mover or a box)
  and blinks for 1.1 s, during which another touch costs nothing.
- **Hearts:** Normal 3, Easy 5 (`defs.ts:28`), carried through the run; the first clear of a room in
  the run gives one back up to the maximum (`PlayScene.ts:395`).
- **Teddies and cookies:** three teddies and 7–13 cookies a room, some only reachable from a
  higher perch or a bounce.
- Every new piece is taught once by a toast the first time its room starts (`PlayScene.ts:234`):
  beds and sofas (room 1), rugs (2), boxes (3), ottomans (4), pillows (5), chairs (6), baskets (7).

## How a round ends

- **Loss:** the hero touches the floor with no heart left: after the 0.5 s hot-feet hop the sim
  sets `out` (`sim.ts:282`), the scene clears the saved run and calls
  `endGame({ title: OUT OF HEARTS })` (`PlayScene.ts:369`). No continue is offered.
- **Win:** room 12 is cleared (standing on its goal landing, `sim.ts:406` / `sim.ts:436`), its card
  shows CELEBRATE!, and pressing it (`PlayScene.ts:416`) adds 250 per heart left and calls
  `endGame({ win: true, title: ALL HOMES CLEARED! })` (`PlayScene.ts:431`). Room 12 can only be
  played after rooms 1–11 were cleared in the same run (the map opens rooms one at a time).
- **Other:** leaving through the pause menu (MENU or RETRY) ends the round with no result; a run
  saved after a cleared room is offered again on the next PLAY (SAVED RUN: CONTINUE / NEW RUN,
  `PlayScene.ts:124`). There is no END RUN button.

## Progression and difficulty

Rooms open in order; later rooms are wider and deeper with longer gaps, higher perches and more
moving and crumbling pieces (rooms 8–12 mix everything). Easy (menu toggle): 5 hearts, movers at
75%, boxes hold 0.95 s, par times ×1.35. The run is saved after every cleared room except the last.

## Scoring and records

Cookies 10 and teddies 100 as they are taken; a cleared room adds 200, 10 per second under par and
300 when no hot feet happened in it (`PlayScene.ts:383`). Within one run each room counts once, at
its best (`runscore.ts`): a replay adds only what beats that best. After room 12, 250 per heart left.
The run's score is the round's score (higher is better); each room's best score and the teddies ever
found are kept locally for the map.

## Modes

Solo only.

## Content

12 hand-laid rooms in `rooms.ts` (furniture pieces, teddies, cookies, the route the room check uses):

| Room | Home | Name | New |
|---|---|---|---|
| 1 | Flat | Bedroom | jump, beds, sofas |
| 2 | Flat | Living Room | rugs |
| 3 | Flat | Kitchen | cardboard boxes |
| 4 | Flat | Hallway | sliding ottoman |
| 5 | Family House | Kids' Room | bunk bed, floor pillows |
| 6 | Family House | Study | rolling desk chairs |
| 7 | Family House | Laundry Room | sliding baskets |
| 8 | Family House | Family Room | everything, a longer way |
| 9 | Villa | Guest Suite | bed to bed over wide gaps |
| 10 | Villa | Library | tall bookcases, chairs to ride |
| 11 | Villa | Grand Salon | long jumps, quick ottomans |
| 12 | Villa | Grand Hall | the last run to the front door |

`check-rooms.mjs` (`npx tsx games/couch-hop/check-rooms.mjs`) runs the autopilot (`bot.ts`) through
every room in Normal and Easy and requires a clear with all three teddies and no hot feet.

## Session length

The autopilot clears a room in 5–13 s; pars are about twice that plus a few seconds (15–32 s). A
player who learns a room takes 20–60 s, plus 10–20 s for the map and the card: about 15–25 minutes
for a full run.

## Presentation

3D (three.js through `@core/three`): rooms built from the Kenney Furniture Kit as one merged
vertex-coloured mesh per room, movers and boxes as their own meshes, a glowing animated floor shader
(orange swirls, slow bubbles), dust and sparkle puffs, a drop shadow under the hero. The hero is the
player's platform character as a Kenney Animated Characters Protagonists body and skin with its own
idle, walk, run, jump and crouch clips (clip speed follows the running speed); two other protagonists
wait at the door and cheer. Modern style with the Couch theme (Grandstander, tufted plum velvet
boards, cushion buttons, quilted cards, themed HUD chips). Sounds: Juhani Junkala's SFX and Kenney
impact/foley; music from the core.

Since 1.0.1 the game opens with its own boot intro (`intro.ts`): the cosy living room seen from the side, its floor glowing hot; the child bounces on the bed like a trampoline, sails onto the sofa (a cookie pops), leaps for a teddy in mid-air up onto the bookcase and hops through the open door onto the landing, cheering in a burst of stars before the themed logo lands.

## Open questions and issues

- The time bonus rewards speed while the teddies reward detours; a fast run that skips teddies can
  score close to a slow complete one in short rooms (`PlayScene.ts:383`). Worth watching in play data.
