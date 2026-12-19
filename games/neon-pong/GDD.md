---
slug: neon-pong
title: { en: Neon Paddle, tr: Neon Raket }
engine: phaser
orientation: adaptive
structure: match
modes: [vs-ai, online-2p]
win: Solo, win all five first-to-7 matches against a sharpening CPU (CHAMPION!); online, reach 7 first.
ends_when: Solo, the CPU reaches 7 in any match or the fifth match is won; online, either side reaches 7 or the opponent leaves.
won_flag: sometimes
levels: 5 matches (rounds) of first to 7
session: 6–12 min solo (a match is 1.5–2.5 min; five for the full ladder); about 2 min online
score: Solo, 5 + rally per return, 100 × round + 10 × rally per point won, 500 × round + 100 per CPU point short of 7 per match; online, the points won (0–7).
issues: 0
---

# Neon Paddle — game design document

## Pitch

A two-paddle ball duel stood on its end in neon: slide your paddle at the bottom of a tall table, angle the ball
off the paddle's edge, curve it with spin, and beat a CPU that gets sharper every match. Or play a friend
online.

## Goal

Solo: win five matches in a row (first to 7 each) to become CHAMPION; losing any match ends the run.
Score points for long rallies and lopsided wins. Online: be first to 7.

## Core loop

1. Serve from the centre (random angle ±28°) towards whoever lost the last point.
2. Slide under the ball; where it hits the paddle sets the return angle (up to 52°), paddle motion adds
   spin that curves the ball.
3. Each return speeds the ball 4.5 % up to the round's cap; get it past the CPU to score.
4. First to 7 wins the match; the next match starts against a stronger CPU.

## Controls

- **Touch:** put a finger anywhere below y 130 (table units) and slide; the paddle follows
  (`games/neon-pong/PlayScene.ts:110-116`). In landscape the finger or mouse maps through the
  table's zoom into table units (`frame.ts`, `toField`), so the paddle stays under it.
- **Mouse:** the paddle follows the pointer without clicking.
- **Keyboard:** ← → / A D slide at 820 px/s (`PlayScene.ts:170-181`). Esc / P pause (solo).
- **Gamepad:** house mapping (stick / D-pad).

## Rules and mechanics

- Table 720 wide between walls at x 24 and 696; player paddle at y 1110, CPU at y 210, paddles 170 × 40,
  ball radius 17 (`table.ts:8-9`). A ball past y 120 is the player's point, past y 1210 the CPU's.
- **Ball speed** (`PlayScene.ts:134-138,244-246`): serve at `500 + 40 × round` px/s, ×1.045 per paddle
  hit, capped at `850 + 80 × round` (×0.85 on Easy).
- **Spin:** paddle velocity / 1400 (clamped ±1) adds a sideways curve of 1100 px/s² × spin; it decays
  (e^−1.8t) and flips at half strength off a wall (`PlayScene.ts:211,218-220,238-240,250`).
- **CPU** (`PlayScene.ts:11-17,154-157,193-202`): per round, max speed 320 → 650 px/s, aim error ±175 → ±112
  px, reaction 0.4 → 0.1 s, and it starts tracking once the ball is within 560 → 1000 px. It predicts wall
  bounces but not spin; otherwise it drifts toward the ball's side.
- **Easy** (`PlayScene.ts:23-26`): the CPU climbs the table at half pace (tiers 1, 1, 2, 2, 3), 75 % speed,
  1.4× error, 1.6× reaction delay, 0.85× vision; the ball is 15 % slower.

## How a round ends

- **Solo, loss:** `games/neon-pong/PlayScene.ts:297` — `endGame({ delay: 900 })` when the CPU reaches 7 in
  any match. Default title **GAME OVER / OYUN BİTTİ**, `win` false.
- **Solo, win:** `PlayScene.ts:308` — `endGame({ win: true, title: t('champion'), delay: 1500 })` after
  winning match 5. Title **CHAMPION! / ŞAMPİYON!**.
- **Online:** `PlayScene.ts:432` — `endGame({ win, title: win ? YOU WIN! : YOU LOSE })` when either side
  reaches 7 (`finishOnline`, called from `:384` on the host and `:433` on the guest).
- **Online, opponent leaves:** core `src/core/ArcadeScene.ts:95`, `win: true`, "Your opponent left".
- **Other:** pause menu RETRY / MENU (solo).
- **Ads:** no `ads` option in `games/neon-pong/main.ts`.

A solo win is reachable: five match wins against the strongest CPU tier (650 px/s, ±112 px error).

## Progression and difficulty

Each solo match raises the CPU tier and the ball's serve and top speeds. The ladder ends after five
matches. The menu's Easy / Normal switch (`difficulty: true`) applies to solo only; Easy runs are
practice. Nothing carries between runs.

## Scoring and records

Solo (`PlayScene.ts:256,282,303-304`): each player return `5 + rally`; each point won
`100 × round + 10 × rally`; each match won `500 × round + 100 × (7 − CPU points)`. The total is the
GHA_END score and the best; higher is better. Online the score is set to the player's points, 0–7
(`PlayScene.ts:418`).

## Modes

- **Vs AI:** the five-match ladder.
- **Online 2 players** (`multiplayer: true`): one first-to-7 match at speed tier 2. The host simulates the
  ball and scoring and sends snapshots about 20 times a second; the guest sees the field mirrored with
  its own paddle at the bottom, predicts the ball between snapshots and blends; the remote paddle gets
  18 px of hit slack (`PlayScene.ts:30-33`). The round's starter serves first. No pause online.

## Content

One table; five CPU tiers in the `AI` table (`PlayScene.ts:11-17`).

## Session length

A first-to-7 match takes about 1.5–2.5 minutes (serves every 1 s, rallies of a few seconds). A run that
loses in match 2 or 3 is 3–6 minutes; the full ladder about 10–12 minutes.

## Presentation

2D, retro style (Press Start 2P), adaptive orientation. Neon grid and glowing walls, Kenney puzzle paddles and ball with additive
glows, a spark trail that turns pink with spin, hit bursts and paddle squash, flashes and shake on
points, pitch rising with the rally. Sounds from `oga/junkala-sfx`. No platform character.

- **Orientation:** adaptive (1.3). The table is the same 720 x 1280 field in both shapes, so the
  paddles' reach, the CPU's vision (560 → 1000 px down the table), the ball speeds and the online
  mirror do not change.
  - **Portrait (phones):** exactly as before: the table is the screen, the HUD chips above the grid.
  - **Landscape (desktops, tablets):** `FieldFrame` (`frame.ts`) zooms the main camera to ~0.6 and
    centres the table's region x 0–720, y 84–1280 (`sides.ts`, `FIELD_REGION`: the walls and both
    goal lines, without the portrait HUD band) on the 1280 x 720 screen; a second, unzoomed camera
    draws the screen-fixed HUD (score chip top-left, round chip and pause top-right, key help in the
    right panel). Beside the table the violet grid runs on and fades, the pink net dashes out of the
    table at its centre line and cyan pixel corners frame it (`sides.ts`, `paintSides`; hard edges,
    no blur). Popups, bursts and banners stay on the table and scale with it. The online guest's
    mirrored view is unchanged; only the framing differs.
- **Menu theme** (`theme.ts`, 1.2): a neon-table cabinet. Retro Press Start 2P, a pink NEON PADDLE logo
  with a cyan rim over a pixel emblem (two paddles and a ball), paddle-shaped buttons in cyan and pink
  with dark end caps, a dashed net border, a table-styled notes card and themed result overlays.
- **Attract mode** (`demo.ts`): behind the menu two CPU paddles (tiers 3 and 4 of the `AI` table) rally
  with the game's own ball physics, spin and trail; a missed ball re-serves after a moment. It never
  touches score, best, sounds or the platform. In landscape the demo's table sits in one container
  framed exactly like the Play scene's (`frame.ts`, `menuField`) on the same floor.
- **Shared drawing** (`table.ts`): the table, paddles, glows, ball, trail and the bounce prediction are
  shared by the Play scene and the demo, so both look the same.
- **Key help:** `keyHelp` in `main.ts` (← → / A D slide, Esc / P pause) shows in HOW TO PLAY and the pause
  strip; `showKeyHelp(this)` shows it once when play starts (`PlayScene.ts:124`; in landscape at the foot of the right panel).

Since 1.3.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/neon-pong/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

## Open questions and issues

None found.
