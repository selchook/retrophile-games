// The menu's live backdrop: the real game playing itself. Real levels from the game's generator
// (logic.ts), drawn by the Play scene's own view (board.ts) where play draws them, and rolled by a
// simple bot that follows each level's solution slide by slide: the ball rolls, paints the lane it
// crosses, squashes against the wall; now and then it rolls a wrong way and takes it back, like a
// player using UNDO. A painted maze bulges in a wave and the next level comes in. It opens mid-way
// through level 9 and loops through levels 9 to 24. No HUD, no score, no sound, no platform calls;
// every depth sits under the menu's vignette (-50).
import Phaser from 'phaser';
import { generate, slide, DIRS, type Level } from './logic';
import { MazeView, boardArea, fitLevel } from './board';
import { makeSymbols, PALETTE } from './symbols';

const BASE = -160;
const FIRST = 9, LAST = 24;

export function paintRollDemo(scene: Phaser.Scene): void {
  makeSymbols(scene);
  const view = new MazeView(scene, BASE);
  const area = boardArea();
  let level = FIRST, lv!: Level, pos = 0, step = 0;
  let painted = new Set<number>();
  let alive = true;
  scene.events.once('shutdown', () => { alive = false; });

  const later = (ms: number, fn: () => void): void => { scene.time.delayedCall(ms, () => { if (alive) fn(); }); };

  /** Rolls the ball one slide like play does; `done` runs when it stops. */
  const roll = (d: number, done: (newly: number[]) => void): void => {
    const s = slide(lv, pos, d);
    const ball = view.ball!;
    if (!s.path.length) { done([]); return; }
    const [dx, dy] = DIRS[d];
    const to = view.cellXY(s.end);
    const newly: number[] = [];
    const mark = (c: number): void => {
      if (painted.has(c)) return;
      painted.add(c); newly.push(c); view.paintTile(c);
    };
    let k = 0;
    view.trail?.start();
    ball.setScale(dx ? 1.15 : 0.88, dy ? 1.15 : 0.88);
    scene.tweens.add({
      targets: ball, x: to.x, y: to.y, duration: 50 + s.path.length * 42, ease: 'Sine.easeIn',
      onUpdate: () => {
        while (k < s.path.length) {
          const c = view.cellXY(s.path[k]);
          const passed = dx > 0 ? ball.x >= c.x - 2 : dx < 0 ? ball.x <= c.x + 2 : dy > 0 ? ball.y >= c.y - 2 : ball.y <= c.y + 2;
          if (!passed) break;
          mark(s.path[k]); k++;
        }
      },
      onComplete: () => {
        if (!alive) return;
        s.path.forEach(mark);
        pos = s.end;
        view.trail?.stop();
        ball.setScale(dx ? 0.8 : 1.2, dy ? 0.8 : 1.2);
        scene.tweens.add({ targets: ball, scaleX: 1, scaleY: 1, duration: 120, ease: 'Back.easeOut' });
        done(newly);
      },
    });
  };

  /** One turn of the bot: sometimes a wrong slide and its undo, then the solution's next slide. */
  const turn = (): void => {
    if (step >= lv.walk.length || painted.size >= lv.floorCount) { cleared(); return; }
    const right = lv.walk[step];
    const wrong = [0, 1, 2, 3].filter((d) => d !== right && slide(lv, pos, d).path.length);
    if (step > 0 && wrong.length && Math.random() < 0.14) {
      const from = pos;
      roll(wrong[Math.floor(Math.random() * wrong.length)], (newly) => later(520, () => {
        // UNDO: the fresh paint lifts and the ball slides back
        newly.forEach((c) => { painted.delete(c); view.paintRects.get(c)?.setVisible(false); });
        pos = from;
        const { x, y } = view.cellXY(from);
        scene.tweens.add({ targets: view.ball!, x, y, duration: 140, ease: 'Cubic.easeOut', onComplete: () => later(380, turn) });
      }));
      return;
    }
    step++;
    roll(right, () => later(painted.size >= lv.floorCount ? 200 : 420 + Math.random() * 260, turn));
  };

  const cleared = (): void => {
    view.wave();
    later(1500, () => {
      scene.tweens.add({
        targets: view.board, alpha: 0, duration: 260,
        onComplete: () => { if (!alive) return; level = level >= LAST ? FIRST : level + 1; start(false); },
      });
    });
  };

  /** Lays a level out; `midway` paints the first part of its solution at once (the opening frame). */
  const start = (midway: boolean): void => {
    lv = fitLevel(generate(level), area);
    view.build(lv, (level - 1) % PALETTE.length, area, !midway);
    pos = lv.start; step = 0;
    painted = new Set([lv.start]);
    view.paintTile(lv.start, false);
    if (midway) {
      const n = Math.floor(lv.walk.length * 0.45);
      for (; step < n; step++) {
        const s = slide(lv, pos, lv.walk[step]);
        s.path.forEach((c) => { painted.add(c); view.paintTile(c, false); });
        pos = s.end;
      }
      const { x, y } = view.cellXY(pos);
      view.ball!.setPosition(x, y);
    }
    later(midway ? 500 : 900, turn);
  };

  start(true);
}
