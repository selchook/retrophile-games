// The menu's live backdrop: an attract-mode run on the real board (board.ts; where the Play scene
// puts it in portrait, centred under the menu in landscape), with no sound. The board plays its
// sequence at the round's own tempo, then a pretend player taps it back at a human pace while the
// answer ring drains and refills; now and then it slips, the pads blink and the sequence replays,
// as in play. Each round adds a note; after round 13 a new run starts at round 4. It opens in
// round 5, half way through an answer. No HUD, no score, no platform calls; every depth sits under
// the menu's vignette (-50).
import Phaser from 'phaser';
import { SimonBoard, layout } from './board';

const BASE = -150;

export function simonDemo(scene: Phaser.Scene): void {
  // centred under the menu's column in landscape (play puts it left of the side column)
  const base = layout();
  const board = new SimonBoard(scene, base.land ? { ...base, cx: 640, cy: 380 } : base, BASE);
  const seq: number[] = [];
  let round = 0, pos = 0, answering = false, left = 1, max = 3;
  const rnd = (): number => Phaser.Math.Between(0, 3);
  const step = (): number => Math.max(170, 520 - round * 24);
  const later = (ms: number, fn: () => void): void => { scene.time.delayedCall(ms, fn); };

  const newRun = (start: number): void => {
    seq.length = 0;
    for (let i = 0; i < start; i++) seq.push(rnd());
    round = start;
    board.setRound(round);
  };

  /** The board plays the whole sequence, then the answer starts. */
  const show = (): void => {
    answering = false;
    board.ring.clear();
    const s = step();
    seq.forEach((pad, i) => later(500 + i * s * 1.5, () => board.flash(pad, s)));
    later(500 + seq.length * s * 1.5 + 100, () => answer(0));
  };

  /** The pretend player taps from note `from` on, a little slower than the board. */
  const answer = (from: number): void => {
    pos = from;
    answering = true;
    max = Math.max(1.8, 3.2 - round * 0.05);
    left = max;
    tap();
  };

  const tap = (): void => {
    later(Phaser.Math.Between(380, 720), () => {
      if (!answering) return;
      // a slip now and then (more often in long rounds): the pads blink and the sequence replays
      if (Math.random() < 0.015 * round) {
        answering = false;
        board.ring.clear();
        board.flash((seq[pos] + 1 + Phaser.Math.Between(0, 2)) % 4, 220);
        later(260, () => board.mistake());
        later(1500, show);
        return;
      }
      board.flash(seq[pos], 220);
      pos++;
      left = max;
      if (pos < seq.length) { tap(); return; }
      answering = false;
      board.ring.clear();
      later(300, () => scene.tweens.add({ targets: board.centerTxt, scale: 1.4, duration: 150, yoyo: true }));
      later(1200, () => {
        if (round >= 13) newRun(4);
        else { round++; seq.push(rnd()); board.setRound(round); }
        show();
      });
    });
  };

  const drain = (_t: number, delta: number): void => {
    if (!answering) return;
    left = Math.max(0.2, left - delta / 1000);
    board.drawRing(left / max);
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, drain);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, drain));

  // open in round 5, two notes into the answer, the last one still lit
  newRun(5);
  board.flash(seq[1], 220);
  answer(2);
  left = max * 0.7;
}
