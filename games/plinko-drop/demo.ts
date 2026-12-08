import Phaser from 'phaser';
import { warmText, fpopup } from './fasttext';
import { BoardView } from './board';
import { frameMenuField } from './frame';
import { Round, boardConfig, L, R, SLOT_W, FLOOR, type SimEvent } from './sim';

// The menu's live backdrop, an arcade cabinet's attract mode: the real board (board.ts and sim.ts:
// the Play scene's backdrop, pegs, bumpers, sliders, spinners, pockets, gate and dropper, running
// the real ball physics) with a bot at the dropper. For each ball it slides the dropper over a
// rich pocket (the jackpot, a fifty, the gate) with a little of its own taste, waits a beat and
// lets go; specials split, smash and ghost as in play. When the board is played out it drops away
// and the next one falls into place, round the seven board kinds. It opens with a board under way
// and balls already falling. No sound, score, best or platform calls; everything sits below the
// menu's vignette (depth -50) and stops with the menu.

const BASE = -200;

export function plinkoDemo(scene: Phaser.Scene): void {
  warmText(scene, [[20, true], [22, true], [24, true], [26, true], [28, true], [34, true]]);
  // landscape: the board framed as in play, on a field camera under the menu (frame.ts)
  frameMenuField(scene, '#140f2a');
  const view = new BoardView(scene, BASE);
  let n = 2 + Math.floor(Math.random() * 6);
  let r = new Round(boardConfig(n, 0, Math.random));
  let dropX = 360, targetX = 360, wait = 0.6, busy = false;

  /** The bot's pick: above a rich pocket (or the gate), a few px of its own taste. */
  const aim = (): void => {
    const best = r.slots
      .map((s, i) => ({ i, v: (s.kind === 'pts' ? s.value : s.kind === 'ball' ? 40 : -30) + (i === r.gateSlot ? 40 : 0) + Math.random() * 40 }))
      .sort((a, b) => b.v - a.v)[0];
    targetX = Phaser.Math.Clamp(L + SLOT_W * (best.i + 0.5) + (Math.random() - 0.5) * 120, L + 22, R - 22);
  };

  /** What the board does, without the score, the sound or the HUD. */
  const handle = (e: SimEvent, quiet = false): void => {
    switch (e.t) {
      case 'peg': case 'bump': view.pegHit(e.p); break;
      case 'gold': view.goldSpent(e.p); if (!quiet) fpopup(scene, e.p.x, e.p.y - 22, `+${e.pts}`, '#ffd23f', 22, BASE + 40); break;
      case 'smash': view.smash(e.p); break;
      case 'bar': view.barHit(e.bar); break;
      case 'spin': if (e.pts) view.spinHit(e.s); break;
      case 'split': view.split(e.b, e.kids); break;
      case 'extra': view.land(e.b, e.i); view.drawSlot(r, e.i); break;
      case 'land': {
        view.land(e.b, e.i);
        if (!quiet && e.slot.kind !== 'zero') {
          fpopup(scene, L + SLOT_W * (e.i + 0.5), FLOOR - 140, `+${e.pts}`, e.pts >= 100 ? '#ff9fd0' : '#ffd23f', e.pts >= 100 ? 34 : 26, BASE + 40);
        }
        break;
      }
      default: break;
    }
  };

  const step = (dt: number, quiet = false): void => {
    r.update(dt);
    if (r.events.length) for (const e of r.events.splice(0)) handle(e, quiet);
  };

  const drop = (): void => {
    const b = r.drop(dropX);
    if (!b) return;
    view.dropped(b);
    view.showHolder(r.queue[0]);
    view.regrowHolder();
  };

  const nextBoard = (): void => {
    busy = true;
    view.clear(() => {
      n = n >= 7 ? 1 : n + 1;
      r = new Round(boardConfig(n, 0, Math.random));
      view.build(r);
      view.showHolder(r.queue[0]);
      aim();
      wait = 1.4;
      busy = false;
    });
  };

  // open mid-board: three balls already dropped, two still falling
  view.build(r, false);
  for (let k = 0; k < 3; k++) {
    aim();
    dropX = targetX;
    const b = r.drop(dropX);
    if (b) view.addBall(b);
    for (let i = 0; i < (k < 2 ? 48 : 20); i++) step(1 / 60, true);
  }
  view.showHolder(r.queue[0]);
  aim();

  const update = (_t: number, delta: number): void => {
    const dt = Math.min(0.05, delta / 1000);
    if (!busy) {
      step(dt);
      // slide the dropper over the pick, then let go
      dropX += Phaser.Math.Clamp(targetX - dropX, -520 * dt, 520 * dt);
      wait -= dt;
      if (r.queue.length && wait <= 0 && Math.abs(targetX - dropX) < 2) {
        drop();
        aim();
        wait = 0.45 + Math.random() * 0.5;
      }
      if (r.done) nextBoard();
    }
    view.sync(r, dt, dropX, Math.abs(targetX - dropX) > 2, !busy);
  };

  scene.events.on(Phaser.Scenes.Events.UPDATE, update);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, update));
}
