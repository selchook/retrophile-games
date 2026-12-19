---
slug: sea-battle
title: { en: Sea Battle, tr: Amiral Battı }
engine: phaser
orientation: adaptive
structure: match
modes: [vs-ai, online-2p]
win: Online only, sink the friend's whole fleet first; solo runs have no win.
ends_when: Solo, the rival sinks the player's fleet a second time; online, one fleet is sunk, the opponent leaves or times out.
won_flag: sometimes
levels: 5 rival ranks (Cadet to Admiral; 2 on Easy), then endless battles at the top rank
session: 3–5 min per battle; a solo run of 2–5 battles is 10–25 min
score: Solo, 10–50 per hit in a streak, 40 per sunk square, 300 × rank + 5 × accuracy % + 50 × streak per victory; online, a separate formula.
issues: 0
---

# Sea Battle — game design document

## Pitch

The pencil-and-paper classic (Amiral Battı) on two 10 × 10 seas: hide your five ships, then shell
the enemy sea square by square. A hit lets you fire again, so one good find can sink a whole ship
in a single turn.

## Goal

Solo: win battle after battle against rival admirals who aim better after every defeat, before two
lost battles end the run, for a high score. Online: sink the friend's fleet first.

## Core loop

1. DEPLOY YOUR FLEET: ships start in a random layout; drag, rotate or AUTO, then READY.
2. BATTLE!: the enemy sea takes the big grid, your fleet shrinks to a map below it (landscape: beside
   the enemy fleet list in the side column).
3. FIRE!: pick a square. Splash = miss, the turn passes; explosion = hit, fire again; SUNK! reveals the
   ship's outline and crosses it off the enemy fleet list.
4. The rival fires at your map the same way. The first fleet fully sunk loses.

## Controls

- **Deploying, touch / mouse:** drag a ship to move it (red tint where it does not fit, it snaps back),
  tap a ship to rotate it, tap open water to move the selected ship there; ROTATE, AUTO and READY buttons.
- **Deploying, keyboard:** arrows / WASD move the selected ship (jumping over others), R or Z rotates,
  Shift or Tab selects the next ship, X auto-places, Space or Enter is READY (`PlayScene.ts:94-104`).
- **Battle:** tap or click a square of the enemy sea to fire (mouse hover aims); arrows / WASD move the
  crosshair (wrapping), Space or Enter fires. Firing at a known square buzzes.
- Esc or P pauses a solo game; online games have no pause.
- **Key help:** the menu's HOW TO PLAY box and the pause strip show the keys (`keyHelp`,
  `games/sea-battle/main.ts:107`); on desktop the key caps also show along the bottom the first time
  a run starts on the browser (`showKeyHelp`, `PlayScene.ts:166`). A one-line hint under the
  placement buttons (touch: drag and tap; desktop: the placement keys) stays every deployment.

## Rules and mechanics

- **Fleet** (`fleet.ts:3`): Carrier 5, Battleship 4, Cruiser 3, Submarine 3, Destroyer 2, straight and
  non-overlapping. `randomFleet()` also keeps ships from touching in its first 150 attempts. Touching is
  allowed in manual placement.
- **Turns:** a hit or sink fires again; a miss passes the turn. Solo, the player fires first in odd
  battles (`PlayScene.ts:288`); online, the round's starter fires first.
- **Rival gunnery** (`fleet.ts:142-200`), rank 0–4: Cadet shoots at random and follows a hit only half
  the time; Sailor follows hits and extends lines of two; Captain adds parity hunting by the smallest
  ship left; Commodore and Admiral shoot by a probability density of every possible ship placement,
  the Admiral also on a checkerboard and with almost no noise. Easy stops at Sailor (`EASY_TOP = 1`) and
  fires 30 % of its shots at a random unknown square (`EASY_WILD`).
- **Ladder:** each victory promotes the rival one rank (capped); a defeat costs one of 2 lives and resets
  the streak. The player keeps their last layout into the next deployment.
- **Online:** both deploy at once against a 75 s clock (`PLACE_SECONDS`, `PlayScene.ts:6`); at 0 the
  fleet locks as it stands (`PlayScene.ts:192-205`). Each shot is sent to the owner, whose game answers
  hit / miss / sunk, so neither side ever holds the other's layout.
- **Online shot clock** (`TurnClock`, `src/core/turn-clock.ts`; set up at `PlayScene.ts:86`): each
  shot has 30 s, shown on both screens as a bar and seconds in a chip on the second HUD row, where the
  deployment clock sat (landscape: under the enemy fleet list) (it ticks in the last 5 s of the player's own shot). It starts whenever a turn
  begins on both screens, a hit's extra shot included (`setTurn`, `PlayScene.ts:320`), and holds while
  a shell is in the air or landing and once the battle is decided (`PlayScene.ts:337`, `455`, `581`).
  When it runs out on the shooter's own screen, their game fires at a random untried square
  (`autoFire`, `PlayScene.ts:561`) and sends the shot like any other. The waiting screen lets the
  clock run on; 10 s after it ran out with no shot (the other game is not running, e.g. a frozen
  background tab) the waiting player wins (see How a round ends). Two more waits are covered the
  same way: a shot whose answer has not come 40 s after it went out (`PlayScene.ts:622`–`625`), and
  a deployment where this side is READY and the rival's fleet has not come 85 s after the rival's
  deployment began (their own 75 s clock locks it; each game sends `plc` when its deployment starts,
  `PlayScene.ts:113`, `143`, `194`–`199`).
- When the CPU wins, its surviving ships surface on the enemy sea.

## How a round ends

- **Solo loss (run over):** the second lost battle: `endGame({ delay: 2600 })` at
  `games/sea-battle/PlayScene.ts:610`. No `win`, no title: "GAME OVER". Victories never end the run, so a
  solo run always ends in a loss.
- **Online:** the first fully sunk fleet: `endGame({ win, title, delay: 2400 })` at
  `games/sea-battle/PlayScene.ts:601`, `win: true` with YOU WIN! for the player who sank the other's fleet,
  YOU LOSE for the other. No draw is possible.
- **Online, opponent leaves:** the core ends the game with `win: true` and the "opponent left" title
  (`src/core/ArcadeScene.ts:95`).
- **Online, opponent timed out:** no shot comes `PEER_GRACE` (10 s) after the opponent's 30 s shot
  clock ran out (or no answer to this side's shot, or no fleet after deployment, as above): the
  waiting screen calls the core's `claimTimeout()` (`src/core/ArcadeScene.ts:221`; through
  `TurnClock`, or at `PlayScene.ts:198` and `624`), which sends `__timeout` and ends with `win: true`
  and "Opponent timed out" / "Rakibin süresi doldu". The other game ends its round with `win: false`
  and "Your time ran out" / "Süren doldu" when the message reaches it
  (`src/core/ArcadeScene.ts:124`), e.g. when a frozen background tab comes back.
- **Other:** quitting from the solo pause menu.
- Reachability: an online win is the normal outcome of a game for one of the two players; solo has no win.
- Rewarded ads: no `ads` block in `main.ts`, so no continue and no double-score offer.

## Progression and difficulty

The rival climbs one rank per victory (five ranks on Normal, two on Easy); the HUD shows the level,
the rank's name and the streak. Easy/Normal switch (`difficulty: true`); Easy runs are practice and
stay off the best and the leaderboard. Nothing is saved between runs.

## Scoring and records

- Solo, each hit: `10 × min(streak of hits, 5)` (10, 20, 30, 40, 50), the streak resetting on a miss
  (`PlayScene.ts:382`).
- Solo, each sunk ship: `40 × its length` (`PlayScene.ts:389`).
- Solo, victory: `300 × (rank + 1) + 5 × accuracy % + 50 × win streak` (`PlayScene.ts:606`).
- Online: the score is set at the end to `300 + 3 × accuracy %` on a win or `10 × hits` on a loss
  (`PlayScene.ts:600`).
- The total goes to GHA_END and the best (Normal solo runs only for the best); higher is better.

## Modes

- **Solo against the computer**, Easy or Normal, with the rank ladder above.
- **Online, two players** (`"multiplayer": true`): simultaneous deployment with a clock, then alternating
  fire with the hit-again rule and a 30 s shot clock; the opponent's name and the deployment clock,
  then the shot clock, in HUD chips. If the opponent leaves, or their game stops answering 10 s past
  a clock, you win.

## Content

One 10 × 10 sea and one fleet; ship sprites and the water are drawn on canvas (`games/sea-battle/sea.ts`:
the painters, the layouts and `SeaView`, which the Play scene and the menu backdrop share), layouts are
random or the player's own.

## Session length

A battle takes about 40–60 player shots and as many rival shots, at 1–3 s for the player and 0.5–1 s for
the rival, plus deployment: 3–5 minutes. An average solo player wins 1–3 battles before the second loss:
10–25 minutes.

## Presentation

2D, modern style. Drawn seas with glints, canvas-drawn grey hulls, arcing shells with glow, splash rings,
explosions with fire and smoke particles (Kenney Particle Pack), shake and flashes on a sink, a
VICTORY / FLEET SUNK banner with accuracy. Junkala sounds. No platform character.

- **Orientation:** adaptive (`game.json`). Portrait 720 × 1280 (phones): the big sea on top, the
  placement buttons and hint under it, then in battle your small sea beside the enemy fleet list; the
  rival and streak chips on the second HUD row. Landscape 1280 × 720 (desktops, tablets): the big sea
  on the left, a side column on the right with the turn chip, the rival and streak chips, the ROTATE /
  AUTO / READY row and the hint, then in battle your small sea beside the enemy fleet list and the
  online shot clock under them (`layout()`, `games/sea-battle/sea.ts:48`).
- **Chart room:** a deep-navy room with a faint plotting grid and a compass rose behind the seas.
- **Menu theme** (`SEA_THEME`, `games/sea-battle/theme.ts:275`): a warship's chart room. Saira Stencil
  One titles, white with a signal-red rim like a hull's stencils; riveted, brushed steel plates for
  buttons (PLAY signal red, the rest navy grey), a dark steel channel with a sonar trace for switches;
  a plotting-chart notes card (the game's grid, a compass rose) in a brass frame; a twisted-rope frame
  border with a brass ship's wheel in each corner; the logo's emblem is a brass porthole looking out on
  a warship under a red gun sight (`seaEmblem`, `theme.ts:206`). The pause and result overlays use the
  same card and border.
- **Menu backdrop** (`menuDecor`, `games/sea-battle/main.ts:43`): the real battle boards at depth −100,
  two rank-2 gunners (10% wild shots) firing at each other's random fleets through the same `SeaView`
  (shells, splashes, hit pegs, sunk ships and the crossed-off fleet list, without particle fires or
  sounds). It opens 26–40 shots into a battle, fires about once a second (a hit fires again), and when
  a fleet is sunk it deals a new battle.

Since 1.2.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/sea-battle/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
