---
slug: simon-says
title: { en: Simon Says, tr: Simon Der Ki }
engine: phaser
orientation: adaptive
structure: endless
modes: [solo]
win: none
ends_when: The player makes a third mistake (wrong pad or the answer ring runs out).
won_flag: never
levels: endless
session: 1.5–3 min (about 10–14 rounds at the playback and answer times in PlayScene.ts)
score: 5 × round per new correct note, plus 20 × round per finished round and 10 × round more for a clean round.
issues: 0
---

# Simon Says — game design document

## Pitch

The classic electronic memory toy on a round four-pad board: watch the pads light up with their
tones, then play the same tune back. Every round adds one note and the board gets faster.

## Goal

In one round: survive as many sequences as possible before the third mistake. Over many rounds:
beat the best score; longer sequences pay more because every payout is multiplied by the round number.

## Core loop

1. WATCH: the board plays the whole sequence, one flash and tone per note.
2. YOUR TURN: repeat it from the first note, each press before the centre ring empties.
3. Finish the sequence: round bonus, the sequence grows by one random pad, repeat.
4. A mistake costs a life and the same sequence replays.

## Controls

- **Touch / mouse:** tap a coloured pad on the ring (taps on the centre disc or outside the ring
  are ignored, `SimonBoard.padAt`, `games/simon-says/board.ts:67`; `PlayScene.ts:44`). Pause button
  top right (core).
- **Keyboard:** ↑ / W / 1 green (top), → / D / 2 red (right), ↓ / S / 3 blue (bottom),
  ← / A / 4 yellow (left) (`PlayScene.ts:6`). Esc or P pauses. The keys are listed as key caps
  (`keyHelp`, `games/simon-says/main.ts:29`) in the menu's HOW TO PLAY card, along the bottom of the
  pause screen and, the first time a desktop browser plays, at the bottom of the play screen
  (`showKeyHelp`, `PlayScene.ts:53`); the old always-on "Keys: ↑ → ↓ ← or 1-4" line is gone.
- No on-screen touch buttons beyond the pads themselves.

## Rules and mechanics

- Four pads, each with a fixed synthesised square-wave tone (659, 440, 330, 554 Hz,
  `PlayScene.ts:5`), played through Phaser's Web Audio graph so the mute switch applies; a sampled
  tone is the fallback.
- The sequence starts empty; each round pushes one random pad (`PlayScene.ts:93`) and keeps the
  old notes.
- Playback: one note every `1.5 × step`, where `step = max(170, 520 − 24 × round)` ms
  (`PlayScene.ts:61-63`); full speed is reached in round 15. Presses during playback are ignored
  (state `show`).
- Answer timer: a ring in the centre empties over `timeMax = max(1.8, 3.2 − 0.05 × round)` seconds
  (`PlayScene.ts:117`) and refills after every correct press, so the limit is per note, not per
  sequence. At 35 % it turns red and an alarm sound plays once.
- A wrong pad (WRONG!) or an empty ring (TOO SLOW!) is a mistake (`PlayScene.ts:154-169`): one life
  lost, screen shake and red flash, then the same sequence replays after 1.3 s.
- Three lives for the whole run, never refilled.
- Every 5 rounds (rounds 6, 11, 16 ...) a SPEED UP! popup marks the tempo steps
  (`PlayScene.ts:96-99`); the tempo itself drops a little every round.
- No music during rounds (`main.ts:10`) so the pad tones stay clear.

## How a round ends

- **Loss:** the third mistake, by wrong pad or timeout: `endGame({ delay: 1200 })` at
  `games/simon-says/PlayScene.ts:166`. No `win`, no title, so the result screen shows the core
  "GAME OVER" heading.
- **Win:** none. The game is endless and only ends in a loss; `won_flag` is never true.
- **Other:** quitting from the pause menu (core) leaves without a result.
- Rewarded ads: the definition has no `ads` block, so no continue and no double-score offer.

## Progression and difficulty

- Within a run: the sequence length equals the round number; playback speeds up 24 ms per note per
  round until round 15; the per-note answer time drops 0.05 s per round from 3.15 s to the 1.8 s
  floor (round 28).
- No saved progress, no unlocks, no Easy/Normal switch (`difficulty` is not set in `main.ts`).

## Scoring and records

- Each correct press: `5 × round` points, paid only once per note per round (`paid` counter,
  `PlayScene.ts:132`): replaying after a mistake does not pay the earlier notes again.
- Finishing a sequence: `20 × round`, plus `10 × round` if the round had no mistake (PERFECT! popup
  from round 3).
- Example: a clean round 10 pays 500 + 200 + 100 = 800.
- The run's total is the score sent in GHA_END and kept as the best; higher is better.

## Modes

Solo only. No online play, no AI.

## Content

One board; the sequences are random (`Phaser.Math.Between(0, 3)` per round), nothing handcrafted.

## Session length

A run reaching round 12 spends about 40 s watching playback (sum of `n × 1.5 × step`), about 40 s
answering and about 25 s on the 1.2 s gaps and banners, plus three replays after mistakes: roughly
1.5–3 minutes for an average player who fails somewhere between rounds 8 and 15.

## Presentation

Since 1.1.3 the game opens on its own menu scene (the core's boot screen, `src/core/boot-screen.ts`): a still of the menu's backdrop (`public/games/simon-says/menu-backdrop-*.webp`) under the Ayvago Games lockup and the loading bar, then the live backdrop once loaded, with the menu coming in on top.

2D, retro style (the `retro` genre: Press Start 2P with the house's Turkish İ, Ö and Ü, Pixelify
Sans), drawn entirely with Phaser graphics (dark board, four arc pads that light up and scale, a
centre disc with the round number, a progress chip `3 / 7`). The board is `SimonBoard`
(`games/simon-says/board.ts`), shared by the Play scene and the menu. Sound: live synthesised pad
tones plus Junkala effects (error buzz, round and perfect jingles, a low-time alarm); menu music
only. No platform character.

- **Orientation (1.1):** adaptive. Portrait (phones) as before: the status line above the board,
  the progress chip under it. Landscape (desktops, tablets): the board on the left at 82% size and
  a panel of the toy's case on the right with the status line and the progress chip, the banners
  under it (`layout`, `board.ts:33`). Pad timing, tones and rules are the same in both.
- **Menu theme** (`games/simon-says/theme.ts`, 1.1): the electronic memory toy as an arcade
  cabinet. A gold pixel logo with a green rim over a pixel Simon board with its green pad lit;
  chunky pixel-pad buttons (PLAY the green pad, the rest the blue one) that light up in the pad's
  bright tone on hover; a rail of little pad lamps round the screen with a four-pad toy in each
  corner; the how-to, pause and result cards as panels of the dark case with a speaker grille.
- **Live backdrop** (`games/simon-says/demo.ts`): an attract-mode run on the real board (where play
  puts it in portrait, centred under the menu in landscape), silent. The board plays its sequence at
  the round's tempo, a pretend player taps it back with the answer ring draining, slips now and
  then (the pads blink, the sequence replays), and each round adds a note; after round 13 a new
  run starts at round 4. It opens in round 5 half way through an answer. No score or platform calls.

## Open questions and issues

None found.
