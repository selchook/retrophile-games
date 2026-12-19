---
slug: penalty-kick
title: { en: Penalty Kick, tr: Penaltı Atışı }
engine: phaser
orientation: adaptive
structure: campaign
modes: [vs-ai, online-2p]
win: Solo, win three shoot-outs (quarter-final, semi-final, final); online, win the single shoot-out.
ends_when: Solo, the player loses a shoot-out or wins the final; online, the shoot-out is decided or the opponent leaves or times out.
won_flag: sometimes
levels: 3 matches (quarter-final, semi-final, final)
session: 3–4 min for a full cup (each shoot-out about 1 min); about 1–1.5 min online
score: Goals 100 (200 top corner), saves 150, rival misses 50, 300 × match per match won (solo).
issues: 0
---

# Penalty Kick — game design document

## Pitch

A penalty shoot-out cup seen from behind the spot: swipe to curl your shot past the keeper with
your own ayvago.com character, then go in goal and dive to stop the rival's kicks. Three knockout
matches to the trophy, or one shoot-out online against a friend.

## Goal

Solo: win the quarter-final, semi-final and final shoot-outs against three rival characters to be
crowned champion. Online: win the shoot-out. Over many rounds: a higher best score.

## Core loop

1. TAKE YOUR SHOT!: swipe toward the goal (side, height and curl from the swipe) or tap the goal.
2. Watch the keeper guess; goal, save, post, wide or over.
3. SAVE IT!: during the rival's run-up move the keeper toward the expected spot, keep correcting.
4. Alternate five kicks each, then sudden death; win and the next round's rival is sharper.

## Controls

- **Touch / mouse (shooting):** swipe from anywhere toward the goal: direction picks the side,
  length the height, swipe speed the power (faster is quicker but scatters more), and the bend of the
  path the curl (`PlayScene.ts:193-253`, `PlayScene.ts:260-266`). A tap on or near the goal shoots
  at that spot.
- **Touch / mouse (keeping):** tap or swipe anywhere; on the goal the finger maps 1:1 onto the goal
  mouth, elsewhere the pitch's width maps onto the goal width (`PlayScene.ts:41-48`).
- **Landscape:** every touch or click is read as the point of the pitch under it, through the
  camera's zoom (`PlayScene.ts:193`), so swipe lengths, swipe speed, curl and the keeper's reach are
  the same in pitch units as in portrait.
- **Keyboard:** shooting: arrows or W A S D move the reticle, X cycles curl off / right / left,
  Space or Z shoots. Keeping: arrows or W A S D move the keeper. Online keeping: arrows pick one of
  six dive zones, Space, Z or Enter confirms. Esc or P pauses (solo only). On desktop the keys are
  listed as key caps in the menu's HOW TO PLAY card and along the bottom of the pause screen
  (`keyHelp`, `main.ts:37-42`), and once when the first round starts: on the grass above the ball
  in portrait, on the stands right of the pitch in landscape (`showKeyHelp`, `PlayScene.ts:156`).
- **Gamepad:** house mapping.

## Rules and mechanics

- **Goal:** x 110–610, y 330–560 on a 720 × 1280 portrait pitch; ball on the spot at (360, 1060)
  (`view.ts:9-19`).
- **Outcome** (`PlayScene.ts:664-670`; online the same rule in `kickOutcome`, `view.ts:33`): hitting near a post or the bar is POST (a miss); outside the
  goal is WIDE or OVER THE BAR; inside, the keeper saves when the ball passes within 58 px of the
  keeper's body segment (tilted with the dive), else GOAL.
- **Your shot:** flight time `T = 0.95 − 0.45 × speed` s (keyboard uses speed 0.68), random scatter of
  12–42 px (18 px from the keyboard, 20 px for a tap); curl bends the path up to 120 px sideways.
- **AI keeper** (`PlayScene.ts:484-487`, `PlayScene.ts:566-574`): per match m = 0, 1, 2: reaction delay
  `max(0.1, 0.32 − 0.08m)` s, guess noise `max(35, 120 − 35m)` px (curl adds up to 60 px), dive speed
  `1000 + 260m`, chance to guess the wrong side `max(0.08, 0.28 − 0.08m)`.
- **AI kicker** (`PlayScene.ts:533-544`): corner chance `0.35 + 0.15m`, deliberate miss chance
  `max(0.04, 0.14 − 0.04m)`, flight time `max(0.5, 0.85 − 0.12m) + 0–0.1` s, curl growing with m.
- **Shoot-out** (`PlayScene.ts:698-708`): five kicks a side, you always shoot first in solo; it stops
  as soon as one side cannot be caught. Level after five each: sudden death, one kick each until the
  pair differs.
- **Rivals:** match 1 is the platform's peer character, later matches the other platform characters,
  loaded on demand (`PlayScene.ts:393-410`).
- **Online:** each kick both players choose at the same time within 10 s (automatic pick when the
  clock runs out): the shooter aims, the keeper picks one of six zones (3 × 2). The kick plays once
  both picks are in; both screens compute the same outcome. The round's starter takes the even
  kicks. The HUD and pause are off online; a head chip shows the kick count. With a pick sent, the
  waiting screen keeps counting; 10 s after the rival's clock ran out with no pick, it wins.

## How a round ends

- **Loss (solo):** a shoot-out is lost: `endGame({ title: t('out'), delay: 400 })` at
  `games/penalty-kick/PlayScene.ts:713`. `win = false`, title "KNOCKED OUT!" / "ELENDİN!".
- **Win (solo):** the final (match 3) is won: `endGame({ win: true, title: t('champion'), delay: 1600 })`
  at `games/penalty-kick/PlayScene.ts:720`. Title "CHAMPIONS!" / "ŞAMPİYON!". Reachable: the player
  must win all three shoot-outs; there is no draw.
- **Online:** the shoot-out is decided: `endGame({ win, title: win ? t('youWin') : t('youLose'), delay: 1600 })`
  at `games/penalty-kick/PlayScene.ts:991`, `win: true` for the winner ("YOU WIN!" / "YOU LOSE").
- **Online, opponent leaves:** the core ends the match as a win, title "Your opponent left" / "Rakip ayrıldı"
  (`src/core/ArcadeScene.ts:95`).
- **Online, opponent timed out:** this side's pick is in and no pick comes `PEER_GRACE` (10 s) after
  the 10 s choice clock ran out: the waiting screen calls the core's `claimTimeout()`
  (`PlayScene.ts:1028`; core `src/core/ArcadeScene.ts:221`), which sends `__timeout` and ends with
  `win: true` and "Opponent timed out" / "Rakibin süresi doldu". The other game ends its round with
  `win: false` and "Your time ran out" / "Süren doldu" when the message reaches it
  (`src/core/ArcadeScene.ts:124`), e.g. when a frozen background tab comes back.
- **Other:** quitting from the pause menu (solo) returns to the menu without a result screen.

Rewarded ads: no `ads` option in `main.ts`, so no continue and no 2× offer.

## Progression and difficulty

Within a cup the rival's keeper reacts sooner, guesses more accurately, moves faster and guesses the
wrong side less; their kicker goes for the corners more, misses less, shoots faster and curls more.
Nothing is saved between runs; no menu difficulty option. Online has no difficulty scaling.

## Scoring and records

- Your goal: 100, or 200 in a top corner (within 80 px of the bar and 90 px of a post).
- Your save as keeper: 150. A rival kick that goes wide, over or hits the post: 50, solo
  and online alike (`PlayScene.ts:692`, `PlayScene.ts:972`).
- Match won: 300 × match number (solo).

A full cup with no misses scores roughly 3,000–4,500. The total is the score sent to ayvago.com,
higher is better; the result screen also reports `win` (true for a champion or an online win).

## Modes

- **Solo cup** against the computer: three matches, one difficulty curve.
- **Online, two players** (`"multiplayer": true`): one shoot-out with simultaneous picks; rematches
  through the core's online result screen.

## Content

One stadium painted into a canvas texture (crowd, ad boards, pitch), a vector ball, the five platform
characters in their own poses (back, walk-up, back-kick, cheer, jump, hang, duck, fall).

## Session length

A kick cycle takes about 4–5 s with banners; a shoot-out of up to 10 kicks plus sudden death takes
about a minute. A full cup is 3–4 min; an early knock-out ends after 1 min.

## Presentation

Since 1.4.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/penalty-kick/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

**Orientation: adaptive** (`frame.ts`). Phones play in portrait exactly as before: the 720 x 1280
view stands behind the spot looking down the pitch at the goal, 1:1. Desktops and tablets play in
landscape (1280 x 720), which keeps the same pitch and the same camera picture, so the goal, the
spot, swipe lengths, flight times and the keeper's reach are unchanged in game units: the main
camera frames it from just above the stands to the kicker's feet (`VIEW`, y -20 to 1220) at the
screen's height in the middle (zoom 0.58), and the stadium is painted wider with the same
perspective (`view.ts`, `WIDE_X0` / `WIDE_X1`, `addStadium`), so the stands, ad boards and grass run
on to the screen's edges (scenery only; the crowd flashes and confetti spread over it). A second,
unzoomed camera draws the HUD, the YOU / THEM chips (centred), the banner, curl and pick clock (over
the same spots of the pitch) and the hint (on the grass left of the pitch); the key caps sit right of
it. The goal punch-in zooms from the camera's own zoom. The menu's attract mode is framed the same
way (`frameMenuField`), the menu itself is the core's landscape menu.

**Menu** (`theme.ts`, `PENALTY_THEME`): Russo One, a cup night under the floodlights. The buttons
are the stadium's LED ad boards (a dark housing, a glossy face with a fine LED grid, PLAY on the red
board, the rest blue, a ball at each end of the wide ones), the switches sit in the boards' dark
rail, a strip of goal net runs round the screen with a corner flag in each corner, the how-to is on
the stadium's big screen (a navy LED panel framed in white like a goal, grass along its foot) and a
ball bulging the net of a little goal stands behind the green logo. Pause and result screens wear
the same card and boards. **Live backdrop** (`demo.ts`, `attractShootout`): an endless shoot-out on
the real pitch (`view.ts`: the Play scene's stadium, goal, net and ball, at the Play scene's place):
your character and the rival take turns to run up and shoot in their back-view poses and to dive in
goal, and the Play scene's keeper rule (`kickOutcome`) decides each kick. It opens with a run-up
under way, never touches the score, the best, the platform or the sound, sits at depth -100 under
the theme's vignette and stops with the menu. The pitch's drawing and the pure kick rules moved from
`PlayScene.ts` to `view.ts` (shared by both); the rules are unchanged.

**Play:** 2D, portrait on phones and landscape elsewhere, modern style. Drawn stadium and net that bulges on goals, the player's character as
kicker (seen from behind) and keeper, confetti, crowd flashes, camera zoom on goals, screen shake.
Audio: Kenney impact sounds (kick, net, save, post, footsteps), Junkala whistle, goal and boo sounds.
Uses the player's platform character, and the online opponent's character.

## Open questions and issues

None found.
