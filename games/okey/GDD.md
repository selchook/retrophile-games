---
slug: okey
title: { en: Okey, tr: Okey }
engine: phaser
orientation: landscape
structure: match
modes: [vs-ai, online-2p, online-4p]
win: Have the highest point total, alone or shared, after the last hand of the match (5 hands solo; 1–21 at an online table).
ends_when: The solo player or the host presses RESULTS after the last hand (any player at a refereed table); online, also a two-player room's opponent leaving.
won_flag: sometimes
levels: one match of 5 hands (solo); a table's setting online
session: 15–30 min (5 hands of 3–6 min each against bots)
score: The player's match points × 100; a won hand is 2 points, 4 with seven pairs, doubled when finished by throwing the okey.
issues: 0
---

# Okey — game design document

## Pitch

Classic Turkish coffee-house Okey: draw and throw tiles, arrange 14 of them into runs and sets (or
seven pairs), and finish by throwing your last tile. Play a five-hand match against three bots, or
sit at an online table with up to three friends. On ayvago.com an online table can be refereed by the
platform's server (protocol 2.10, platform ADR 0033): the server deals and plays the bots, and this game
only shows the table and sends the player's moves.

## Goal

Win the most points over the match's hands, ideally finishing with a spare okey (×2). Across matches:
a higher best (match points × 100, Normal only).

## Core loop

Draw from the middle pile or take the tile the left player just threw → rearrange the rack → throw
one tile onto your corner → when the 14 kept tiles are complete, finish (the crown) → hand results → next hand.

## Controls

- **Touch / mouse:** tap the middle pile or the left player's tile to draw (or drag it onto the
  rack); drag tiles to rearrange; select a tile and press THROW, or drag it onto your corner; FINISH
  appears when the hand is ready (also by dragging the last tile to the table centre). Sort runs /
  Sort pairs buttons; a quick-chat button top left. The four rack buttons are house touch icons on
  round faces, no words (`src/core/touch-icons.ts`): three rising tiles (sort runs), two alike tiles
  (sort pairs), a tile flying off (THROW) and a gold crown (FINISH); the turn hint names the crown
  when the hand can finish.
- **Keyboard:** ← → select a tile, Shift + ← → move it; 1 / Q draw from the middle, 2 / W take the left
  tile; Space / Enter draw, then throw; F finish; S / D sort runs / pairs; Tab / I player card; Enter
  presses NEXT HAND / RESULTS (`games/okey/PlayScene.ts:1128-1156, 1473, 1482`). Esc or P pauses solo games.
- **Key help (desktop):** the keys as key caps in the menu's HOW TO PLAY card and along the bottom of
  the pause screen (`keyHelp`, `games/okey/main.ts:65-73`), and once, the first round on a desktop,
  over the rack's lower shelf (`showKeyHelp`, `PlayScene.ts:324`).

## Rules and mechanics

Pure, seeded rules in `games/okey/logic.ts` (unit-tested in `logic.test.ts`): a verbatim copy of the
platform's `packages/shared/src/okey/rules.ts`, the original since platform ADR 0033, under one header
line; CI compares the two (`.github/workflows/ci.yml`, "Vendored adapter and Okey rules match the
platform"). Solo play, rooms and host-run tables compute the table from a shared seed and only actions
travel online; a refereed table runs the same rules on the platform's server.

- **Tiles:** 106: four colours × 1–13 × two copies plus two false jokers (`logic.ts:29-37`).
- **Deal:** a face-up indicator (never a false joker) decides the okey: same colour, next number, 13 → 1
  (`logic.ts:51-53, 64-82`). The dealer gets 15 tiles, the others 14; 48 stay in the middle pile.
  The dealer rotates from a seed-derived start each hand.
- **Wilds:** both okeys are wild; the false jokers play as the okey's own colour and number
  (`faceOf`, `logic.ts:91-96`).
- **Turn:** draw (middle pile or the previous player's last throw), then throw one tile; the dealer
  only throws on the first turn.
- **Finish:** throw the 15th tile while the other 14 form sets (3–4 of a number in different colours)
  and runs (3+ consecutive in one colour, 12-13-1 allowed), or seven pairs (`winKind`,
  `logic.ts:276-288`). When an okey is spare, the finishing throw always uses it, on every screen
  (`PlayScene.ts:660-672`, `findFinish`, `logic.ts:304-330`).
- **Points per hand:** 2, ×2 for seven pairs, ×2 for throwing the okey: 2, 4 or 8
  (`handPoints`, `logic.ts:342-344`; `endHand`, `PlayScene.ts:1258-1266`; a refereed table takes the
  referee's points). Only the winner scores.
- **Empty pile:** drawing from an empty middle pile ends the hand with no winner (`PlayScene.ts:646-651`).
- **Bots** (`logic.ts:353-436`; the choice of move, `botDraw` / `botThrow` in `games/okey/table.ts:156-177`,
  is shared by the Play scene and the menu's live table): value a hand by tiles in groups, near-groups, wilds and pairs. Normal
  (all online bots): low discard noise 0.2, takes a discard when it improves the hand by 1.5, always
  finishes with a spare okey. Easy (solo only): noise 2.5, edge 3, ignores a wanted discard 35% of the
  time, finishes with a spare okey only 10% of the time. Bots play after 0.65–1.15 s.
- **Turn clock:** online only, 30 s by default (a table sets 5–300 s); when it runs out the player's
  own game plays the move, and the host does so 5 s later for a throttled tab (`PlayScene.ts:46-52,
  2066-2113`). Solo has no clock; a bot may ask the player to hurry after 22 s. At a refereed table the
  clock is display only, counted from the view's `turnStartedAt` / `turnMs` on the server's clock as
  this device estimates it (`PlayScene.ts:1723-1726, 2075-2080`): the platform page claims an overdue
  turn 5 s past it and the server plays it (marked "time is up" on the player's screen); as a safety
  net the next present player's game claims it 4 s later still (`PlayScene.ts:2043-2053`).

## How a round ends

The round is a match of several hands.

- **Hand end:** a player finishes, or the middle pile runs out; a hand panel shows this hand's and the
  total points; the solo player (or the host) presses NEXT HAND, and RESULTS after the last hand
  (`PlayScene.ts:1459-1487`). At a refereed table any player presses it (the `next` act with the hand
  number, so a second press does nothing; `PlayScene.ts:1469-1474, 2024-2036`).
- **Match end (win or loss):** `this.endGame({ win, title, delay: 300 })`
  (`games/okey/PlayScene.ts:1503`; the title and win flag from `matchTitle`, `games/okey/screens.ts`); at a refereed table once the referee's view says `done`
  (`PlayScene.ts:1773-1776`). `win: true` when the player's total is the highest, alone or
  shared with others, and above 0. Titles: "YOU WON THE MATCH!" (alone on top), "Shared first place:
  <names>" / "Ortak birinci: <names>" (a shared first place, the player among them), "Nobody finished
  a hand" (every total 0) or "Winner: <names>".
- **Online two-player room, opponent leaves:** the core ends with `win: true`, "Your opponent left"
  (`src/core/ArcadeScene.ts:95`). At a table (protocol 2.7) a leaving player's seat is played by a bot
  and the match goes on (`PlayScene.ts:1602-1617`); at a refereed table the server plays it (the view
  marks it away).
- **Other:** quitting from the pause menu (solo only).
- **Win reachable?** Yes: win more points than each of the three bots over 5 hands. Against Normal
  bots this needs roughly two or more hand wins.
- **Ads:** no `ads` block in `main.ts`: no rewarded continue, no 2× reward.

## Progression and difficulty

No progression inside a match beyond the running totals; each hand is a fresh deal. The menu's Easy /
Normal toggle (`difficulty: true`) only weakens the solo bots; online tables always play Normal. Match
history and per-seat stats (hands won, okey finishes, pairs finishes, streak) are recorded with
`recordMatch` and shown on player cards.

## Scoring and records

The leaderboard score is the player's match points × 100 (`PlayScene.ts:1201, 1501`), so a single
match is worth 0 to 4,000 (five eight-point hands). Higher is better; Easy matches do not set the best.
Online match scores stay off the leaderboard.

## Modes

- **Solo vs 3 bots** (Ayşe, Mehmet, Zeynep), Easy / Normal, 5 hands.
- **Online room (2 players):** the two people plus two Normal bots.
- **Online table (`"multiplayer": 4`, protocol 2.7):** up to four people, bots fill empty seats and stand
  in for anyone who drops; the table sets hands per match (1–21) and seconds per turn. A returning
  player asks the host for the game so far and resumes (`main.ts:53-61`). Quick chat; the host's
  game plays bots and absent players; host hand-over is supported.
- **Refereed online table (protocol 2.10, `net.referee === 'okey'`; platform ADR 0033):** the platform's
  server deals, keeps every rack and the pile, checks each move and plays the bots and away seats. The
  game is a thin client (`PlayScene.ts:1672-2053`, state parsing in `games/okey/referee-view.ts`): the
  host's game sends `start` when the round begins (again after a finished match, for a rematch;
  `PlayScene.ts:1688-1714`), everyone waits for the first state ("Dealing the tiles…"); the player's
  draw, take, throw and finish go as `move` acts (a throw shows at once, the rest when the state
  comes; a refused move is drawn again from the latest state with a short word for "not your turn",
  "not finished" and connection problems; after an accepted move the next one waits until the
  screen shows the referee's state with it (the view and the player's rack arrive separately), so a
  quick second tap is not sent; `PlayScene.ts:1993-2021`). Each state's log plays out one
  move at a time (another seat's draw as a face-down tile, a take or throw with its tile;
  `PlayScene.ts:1742-1798, 1868-1909`), then the screen settles on the view: discards, counts, the
  pile, whose turn, scores, away seats, the winner's rack at the hand's end (`PlayScene.ts:1935-1966`).
  The player's own arrangement of the rack is kept; only tiles that came or went move
  (`PlayScene.ts:1968-1991`). A player whose menu opens during a match (a reload) sits straight down
  at it (`main.ts:40-52`). None of the old act / next / hello / sync messages are sent; quick chat
  still is. Tested with `node scripts/referee-harness.mjs --dev`, which runs the platform's own
  referee engine (`tools/okey-referee/`) in the bench's host page.

## Content

One rule set; deals are generated from a seed. Table felt, rack and tiles are painted in code
(`games/okey/art.ts`); the table's layout and drawing (pile, indicator, discard corners, the seats'
racks, the tiles' flights, the rack's sort) live in `games/okey/table.ts`, shared by the Play
scene and the menu.

## Session length

With bots thinking about 1 s and 48 tiles in the pile, a hand lasts 3–6 minutes; a five-hand solo
match is about 15–30 minutes. Online length depends on the table's settings.

## Presentation

2D, modern style (card / strategy / casual genres), **landscape only**: a green felt table, painted
tiles, four seats with portraits. The player's platform character is used for their own seat, and the
bots get the characters nobody chose (`PlayScene.ts:249-256`). Juice: drawn tiles arc across the
table, the okey finish gets a celebration, bursts and chips sounds, a pulsing turn ring and timer.
Sounds: Kenney `sfx-casino` and `sfx-interface`, plus `oga/junkala-sfx` fanfare and coins. No
background music on the menu or at the table (owner request, 1.7.0: `music: { menu: false, play:
false }`, `main.ts:13`); every sound effect stays. Since 1.7.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/okey/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

- **Why landscape only:** the player's rack holds 14 tiles a row (up to 15 with the drawn one) at a
  size that can be read and dragged, with four seats, four discard corners and the middle pile round
  it. On a 720-wide portrait screen a rack slot would be about 50 px (some 22 pt on a phone), too
  small to read and drag, and the seats would crowd the rack; the platform plays landscape games
  full-screen sideways on phones.
- **Menu theme** (`games/okey/theme.ts`, `OKEY_THEME`): the istaka and its tiles. Baloo 2 in tile
  ivory with a red rim over four fives (a set in the four tile colours) standing on a sliver of maple
  rack in the okey's gold glow; buttons are okey tiles lying on their side, an ivory body with a
  coloured enamel inlay (PLAY red, the rest blue) and the tile's circle at either end; switches sit in
  the rack's dark groove; a maple rail with the four colours' dots runs round the screen with a
  false-joker tile in each corner; the how-to, pause and result screens sit on a rack (maple round a
  dark shelf).
- **In-game screens in the theme** (1.7.0, `games/okey/screens.ts`): the rack's Sort runs / Sort
  pairs (blue), THROW (red; dimmed until a tile is picked, a tap then says so) and FINISH (gold,
  breathing) are round `TouchFace` keys (since 1.7.1, owner request; 1.7.0 had themed tile keys
  with words) with the house icons `runs`, `pairs`, `discard` and `finish`, 80 px across between the turn hint and the rack, the same on desktop and touch
  (`PlayScene.ts` `rackKey`; their icons drawn in the prebake); the hand panel and the okey
  finish banner sit on the theme's rack card, the panel's rows in the rack's dark groove (mine with
  a rim in my colour, the winner's lit in gold, a little crown on the leader's portrait, a BOT
  tile), its NEXT HAND / RESULTS a red tile key and the guest's "the host starts the next hand"
  line painted; the turn hint, the seats' name plates and the game's notices sit on a
  maple-rimmed groove; YOUR TURN and the okey's ×2 in painted gold. Every HUD chip (the scoreboard,
  the pile count and the indicator caption, the pause and chat buttons) is the same maple-rimmed
  groove (`OKEY_THEME.hud`), its names, scores and the hand counter painted (digits from glyph
  atlases). Everything is painted under the Ayvago intro in the current language
  (`prebakeOkey`, from `menuTheme.prebake`), and again at a round's start for what is missing (an
  online game's Boot paints no theme, or the language changed), so opening the hand panel or the
  banner adds no texture. The only live Text is a player's name at an online table (any text
  from the platform), set in Baloo 2 in the same colours. The solo result titles naming bots
  ("Winner: Ayşe", "Shared first place: You, Zeynep") are painted ahead too.
- **Rivals' racks** (1.8.0, `seatRack` in `table.ts`, `makeRivalRack` in `art.ts`): every rival has an
  istaka of their own in front of them, seen from behind: a sloping wooden back with the backs of
  their tiles standing over it in sorted groups. As many tiles stand on it as the hand holds (14, or 15 before a throw);
  drawn tiles fly to it and thrown ones from it. The seat across the table sits beside its rack.
- **Result screen** (1.8.0, `resultTable` in `theme.ts`, `menuTheme.overlays.result`): the table
  itself, solo and online: the heading on the rack's wood, the score (online: the players) on the felt
  between finished runs, a set and the glowing okey (a loss: a hand thrown over), the buttons on the istaka.
- **Player cards and quick chat in the theme** (1.7.4): a tap on a seat (Tab / I on the keyboard)
  opens the core player card on the theme's rack card (`openPlayerCard(..., { theme: true })`,
  `PlayScene.ts` `openCard`): the name in Baloo 2, this match's six rows and my all-time rows in
  the rack's dark groove, the headings in gold. The chat button wears the HUD's maple-rimmed
  groove, its panel sits on the rack card with every phrase on the theme's blue tile key
  (`quickChat({ theme: true })`), and the bubbles are ivory with a gold rim. Both cards (mine
  with the all-time rows, the others without) and the chat panel are painted in `prebakeOkey`.
- **Live backdrop** (`menuDecor`, `main.ts:36-39`; `DemoTable`, `table.ts:184-437`): four Normal
  bots play real hands on the Play scene's table, drawn by the same code where the Play scene puts
  it: the middle pile and indicator, the discard corners, the three seats' racks and the
  bottom seat's tiles face up on the rack, with the same flights. No avatars, names, chips or buttons,
  no sounds, no score, no platform calls. It opens on a hand under way (`table.ts:226-245`); a
  finished hand flies its last tile to the middle in a glow and a new hand is dealt, a drawn-out hand
  is dealt again (`table.ts:399-436`). At an online table the menu shows the still table only
  (`drawStillTable`, `table.ts:440-446`), so nothing plays moves while the platform's referee or the
  host owns the game; the table-rejoin code (`main.ts:40-61`) is unchanged.

## Open questions and issues

None found.
