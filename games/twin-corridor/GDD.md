---
slug: twin-corridor
title: { en: Twin Corridor, tr: İkiz Koridor }
engine: phaser-3d         # phaser | phaser-3d | unity
orientation: adaptive     # adaptive | portrait | landscape
structure: puzzle-set     # endless | levels | campaign | match | puzzle-set | timed | sandbox
modes: [solo, online-2p]  # any of: solo, vs-ai, local-2p, online-2p, online-4p
win: Both twins reach the exit of room 22, the last room of the corridor.
ends_when: Room 22 is solved (win), or the online partner leaves (win online).
won_flag: always          # never | sometimes | always: when the result screen gets win = true
levels: 22 handcrafted rooms
session: 25–40 min for the whole corridor (22 rooms, par 12–48 steps each, about 1–2 min a room); a sitting is often a few rooms, the run is saved
score: 100 per solved room, +50 at or under 1.5x par steps, +50 more at or under par (100–200 a room, 4400 max).
issues: 2                 # how many entries "Open questions and issues" lists
---

# Twin Corridor — game design document

## Pitch

A calm 3D puzzle walk for two: twins cross a corridor of 22 small rooms together, holding doors
open for each other, pushing crates, flipping colour gates and turning mirrors until a beam of light
wakes the crystal. Play both twins alone, or one each with a friend online. Nothing can go wrong for
good: every step can be undone.

## Goal

Bring both twins onto the room's two exit tiles in each room, in as few steps as the room's par
(the shortest solution, found by a solver), and walk the whole corridor to room 22. Over many runs:
the best score, which needs three stars in every room.

## Core loop

Read the room → step one twin, swap, step the other → hold a door, push a crate, pull a lever, turn
a mirror → both twins on the exit → stars and points → the twins walk through the arch into the
next room.

## Controls

- **Keyboard:** arrows / WASD walk the active twin (walking into a crate pushes it), Space / E uses
  the lever or mirror the twin faces, Q / Tab swaps twins (solo), Z undoes a step, R resets the room,
  Esc pauses (solo). The menu's HOW TO PLAY box and `showKeyHelp` show the same keys
  (`games/twin-corridor/main.ts`, `keyHelp`).
- **Touch:** drag on the left half of the screen for a step at a time (`StickDir`); house icons on
  the right: USE (a hand) and SWAP (two arrows, solo only), and UNDO (the house's curved undo arrow,
  `PlayScene.ts:606`): tap to undo, hold 0.65 s to reset the room, with a filling ring (`PlayScene.ts:51`, `:613`, `:700`). The twin chip
  in the HUD also swaps on a tap. Online, a quick-chat button takes the SWAP button's place
  (`PlayScene.ts:629`).
- **Gamepad:** the house mapping (stick / d-pad walk, A uses, Start pauses).

## Rules and mechanics

All rules are pure functions in `sim.ts`; the scene and the views only draw what they return.

- **Grid and twins.** Rooms are 8–12 cells wide and 6–11 deep (walls included). The twins (peach and mint) walk one
  cell a step; a twin cannot walk into a wall, the other twin, a closed door or gate, a lever,
  emitter, mirror or crystal. Walking into a wall turns the twin and costs nothing (a bump).
- **Crates.** A twin walking into a crate pushes it one cell if the cell beyond is free floor
  (not a wall, twin, crate, closed door or an exit tile). Crates are never pulled.
- **Pressure plates and doors** (two channels, amber and periwinkle). A door is open while any
  plate of its channel is held by a twin or a crate, and never closes on someone standing in it.
- **Colour gates.** A lever (USE while facing it) flips the room's colour: rose gates are open in
  one colour, teal gates in the other. A gate never closes on a twin standing in it.
- **Light.** An emitter sends a beam straight on; a mirror (USE while facing it) turns between `/`
  and `\` and bends the beam 90°. Walls, crates, levers, closed doors and gates, emitters and crystal
  doors stop it. A crystal hit by a beam lights; when every crystal of the room is lit, the crystal
  doors (lilac glass) open.
- **Solved.** When both twins stand on the two exit tiles the room is solved (`sim.ts`, `derive`).
- **Undo and reset.** Every move that changes the state is pushed to a history; undo pops it, reset
  rebuilds the room (and can itself be undone). The step count rolls back with undo
  (`PlayScene.ts:254`, `:258`).
- **No failure.** There are no lives, timers or hazards; a room can always be undone or reset.

## How a round ends

- **Win, the corridor is done:** both twins reach the exit of room 22. `roomSolved` scores it
  (`games/twin-corridor/PlayScene.ts:270`), `advance` sees it was the last room
  (`PlayScene.ts:281`) and `finish` ends the round with "CORRIDOR DONE!" / "KORİDOR TAMAM!",
  `win: true` (`PlayScene.ts:298`). Online the host does this and the guest, getting the final state
  (`w.d`), ends its own round the same way (`PlayScene.ts:344`).
- **Online partner leaves:** the core reports a peer leaving; the game keeps it a win but under the
  title "Your partner left the game" / "Ortağın oyundan ayrıldı" (`PlayScene.ts:366`), because the
  online result screen knows only win (calm) or loss (a red title and a game-over jingle), and
  online scores do not reach the leaderboards.
- **Pause → MENU (solo):** the core's pause menu stops the round without a result screen and without
  GHA_END (`src/core/scenes.ts:450`). The run is saved at the start of every room
  (`PlayScene.ts:226`); the next PLAY offers CONTINUE · ROOM n or NEW RUN. The solo END RUN button
  that banked a partial run was removed (owner rule, 2026-12: a run is never ended on purpose to bank
  its score); a solo run ends only with room 22, and the save carries it across sittings.

There is no loss and no continue (rewarded ad) offer. A won run clears the save
(`PlayScene.ts:368`).

## Progression and difficulty

A handcrafted curve over 22 rooms (`rooms.ts`): rooms 1–2 walking; 3–4 crates; 5–8 plates and doors,
with a crate holding a plate; 9–12 colour gates and levers, combined with crates; 13–17 light,
mirrors and crystals, crates as beam blockers and a beam relayed through a held doorway; 18–22 every
mechanic together (pars 30–48). Several rooms carry a `needs` list ('lever', 'block'): a checker
(`check-rooms.mjs`) proves they cannot be solved without that mechanic. Short hints introduce each
new idea. Progress is saved per room in local storage (`twin-corridor:run`).

## Scoring and records

Per room (`sim.ts:276`, `roomScore`): 100 points, +50 for at most ceil(1.5 × par) steps (2 stars),
+50 more for at most par steps (3 stars). Never negative. Steps are both twins' moves, pushes and
uses; bumps, swaps, undo and reset are free, and undo gives the step back. The round's score is the
total over the rooms solved (max 22 × 200 = 4400), sent in GHA_END; higher is better.

## Modes

- **Solo:** one player swaps between the twins (Q / Tab, the SWAP button or the twin chip).
- **Online co-op (2 players):** each player is one twin (the host peach, the guest mint), shown with
  each player's own platform character. The host runs the rules: the guest sends its presses
  (`'in'`), the host applies them and broadcasts the whole compact state (`'st'`: room, both twins,
  facings, crates, colour, mirrors, steps, a sequence number, a sound/fx cue) after every change and
  as a heartbeat every 1.2 s; a guest that joins late asks with `'hi'` (`PlayScene.ts:152`). Both
  screens draw only from that state, so they always agree. Online there is no pause and no
  save; undo and reset work for both players. Every co-op room can also be solved solo, since a solo
  player controls both twins.

## Content

22 rooms in `games/twin-corridor/rooms.ts`, each with an EN / TR name, an optional hint, a par and a
stored shortest solution, written by `node games/twin-corridor/check-rooms.mjs --write` (a BFS over
the full state, run through tsx). The checker also replays every solution and proves each `needs`
entry.

| # | Room (EN / TR) | Par | Mechanic |
|---|---|---|---|
| 1 | Two of Us / İkimiz | 12 | walking to the exit |
| 2 | Separate Ways / Ayrı Yollar | 20 | two paths |
| 3 | A Gentle Push / Hafif Bir İtiş | 18 | pushing crates |
| 4 | Crate Shuffle / Sandık Sırası | 21 | crate order, undo hint |
| 5 | Hold the Door / Kapıyı Tut | 13 | plate and door, twins take turns |
| 6 | Heavy Friend / Ağır Dost | 15 | a crate holds the plate |
| 7 | Relay / Bayrak Yarışı | 22 | two plate channels |
| 8 | Through the Gap / Aradan Geçir | 26 | crate through a held door |
| 9 | Two Colours / İki Renk | 15 | lever, rose and teal gates |
| 10 | Wait for Me / Beni Bekle | 17 | a gate held open by standing in it |
| 11 | Gate and Crate / Kapı ve Sandık | 23 | lever and crate |
| 12 | Colour Lock / Renkli Kilit | 29 | lever and crate, longer |
| 13 | First Light / İlk Işık | 17 | one mirror, one crystal |
| 14 | Bend the Light / Işığı Bük | 20 | two mirrors |
| 15 | Shadow Crate / Gölge Sandık | 16 | a crate blocks the beam |
| 16 | Light Through the Door / Kapıdan Geçen Işık | 18 | a beam through a held doorway |
| 17 | Twin Crystals / İkiz Kristaller | 24 | two crystals |
| 18 | Colour of Light / Işığın Rengi | 30 | lever gates the beam |
| 19 | Patience / Sabır | 38 | lever and crate |
| 20 | Hall of Mirrors / Aynalı Salon | 29 | three mirrors |
| 21 | Two Lights / İki Işık | 34 | lever, crate and light |
| 22 | Last Light / Son Işık | 48 | everything together |

## Session length

About 1–2 minutes a room for an average player (pars 12–48 steps, a few undos), so 25–40 minutes
for the whole corridor. Most sittings play a few rooms; the run continues from its saved room.

## Presentation

3D (`@core/three`, World3D) in a soft pastel modern style: lilac wall blocks, a cream checker floor,
mint exit pads under an arch, sinking door panels, a Kenney platformer-kit lever, crates and jewel,
nature-kit plants on the wall tops. The camera looks down at 48° and frames each room for the
orientation (landscape beside the touch buttons, portrait above them); the next room waits beyond
the arch and the camera pans to it. The twins are rigged Kenney Mini Characters: the player's
platform character and a partner (online: each player's own), with idle, walk, push, interact and
cheer clips, a coloured ring and a marker over the active twin. Juice: footstep dust, sparkles on
plates and crystals, a glowing beam, star banner and confetti on a solved room. Sounds from Kenney
packs and Juhani Junkala's effects, calm music (`select` on the menu, `ending` in play), no harsh
fail sounds. Font Baloo 2 (Turkish covered).

Since 1.0.5 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/twin-corridor/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

- The online result screen shows "Opponent: <name>" ("Rakip") from the core, wording made for
  versus games; a co-op game cannot change it (`src/core/scenes.ts:773`).
- The online partner leaving is reported as a win (`PlayScene.ts:366`) only because the core's online
  result screen has no calm banked look; a banked state there would read better.
