// The menu's live backdrop: a real level being solved, drawn by the Play scene's own room code
// (board.ts). A level from the middle of the set opens with half of its shortest solution already
// played; the worker then walks and pushes the rest, one step every 0.26 s (a crate on a target
// turns green, as in play), the solved room hops once, fades and the next level drops in. No HUD,
// no buttons, no sound, no core particles, no score; under the theme's vignette (depth -140 up).
import Phaser from 'phaser';
import { LEVELS } from './levels';
import { SOLUTIONS } from './solutions';
import { DIRS, LETTER, key, layout, parseLevel, fitRoom, drawRoom, drawWall, type Fit, type RoomView } from './board';

/** Levels with a few crates and a solution long enough to watch (0-based). */
const SHOW = [6, 7, 8, 10, 11, 12, 13, 15, 16, 17, 18, 19];

export function sokobanDemo(scene: Phaser.Scene): void {
  // centred under the menu's column in landscape (play puts it left of the side panel)
  const base = layout();
  const L = base.land ? { ...base, cx: base.sw / 2, cy: 372, maxH: 540, maxTile: 76 } : { ...base, cy: 610, maxTile: 84 };
  drawWall(scene, L, -140);
  let pick = Math.floor(Math.random() * SHOW.length);
  let view: RoomView | null = null;
  let fit: Fit;
  let goals = new Set<string>();
  let pr = 0, pc = 0, moves = '', at = 0, timer: Phaser.Time.TimerEvent | null = null;

  const X = (c: number): number => fit.ox + c * fit.tile + fit.tile / 2;
  const Y = (r: number): number => fit.oy + r * fit.tile + fit.tile / 2;

  /** One step of the solution; `quick` places everything at once (the opening's replay). */
  const step = (quick: boolean): void => {
    const d = LETTER[moves[at++]];
    const [dr, dc] = DIRS[d];
    const nr = pr + dr, nc = pc + dc, nk = key(nr, nc);
    const v = view!;
    v.player.setTexture(`sk-${d}`);
    const box = v.boxes.get(nk);
    if (box) {
      const bk = key(nr + dr, nc + dc);
      v.boxes.delete(nk); v.boxes.set(bk, box);
      const on = goals.has(bk);
      if (quick) { box.setPosition(X(nc + dc), Y(nr + dr)).setTexture(on ? 'sk-crate-on' : 'sk-crate'); }
      else {
        scene.tweens.add({
          targets: box, x: X(nc + dc), y: Y(nr + dr), duration: 120,
          onComplete: () => {
            const was = box.texture.key === 'sk-crate-on';
            box.setTexture(on ? 'sk-crate-on' : 'sk-crate');
            if (on && !was) scene.tweens.add({ targets: box, scale: box.scale * 1.15, duration: 90, yoyo: true });
          },
        });
      }
    }
    pr = nr; pc = nc;
    if (quick) v.player.setPosition(X(pc), Y(pr));
    else scene.tweens.add({ targets: v.player, x: X(pc), y: Y(pr), duration: 120 });
  };

  const solved = (): void => {
    const v = view!;
    scene.tweens.add({ targets: [...v.boxes.values()], scale: `*=1.12`, duration: 140, yoyo: true, repeat: 1 });
    scene.tweens.add({ targets: v.player, y: v.player.y - fit.tile * 0.3, duration: 160, yoyo: true, repeat: 1, ease: 'Quad.easeOut' });
    scene.time.delayedCall(1500, () => {
      scene.tweens.add({ targets: v.container, alpha: 0, duration: 400, onComplete: () => deal(false) });
    });
  };

  const deal = (opening: boolean): void => {
    timer?.remove();
    view?.container.destroy();
    pick = (pick + 1) % SHOW.length;
    const lv = SHOW[pick];
    const room = parseLevel(LEVELS[lv].map);
    fit = fitRoom(L, room.rows, room.cols);
    goals = room.goals; pr = room.pr; pc = room.pc;
    view = drawRoom(scene, room, fit, lv);
    // a little dimmed, so the room stays behind the menu's buttons
    view.container.setDepth(-120);
    const shown = 0.78;
    moves = SOLUTIONS[lv]; at = 0;
    // open mid-game: the first half of the solution already played
    if (opening) { view.container.setAlpha(shown); while (at < Math.floor(moves.length / 2)) step(true); }
    else {
      view.container.setAlpha(0).setY(-30);
      scene.tweens.add({ targets: view.container, alpha: shown, y: 0, duration: 350, ease: 'Back.easeOut' });
    }
    const walk = (): void => {
      timer = scene.time.addEvent({
        delay: 260, loop: true,
        callback: () => {
          if (at >= moves.length) { timer?.remove(); timer = null; solved(); return; }
          step(false);
        },
      });
    };
    if (opening) walk();
    else timer = scene.time.delayedCall(700, walk);
  };
  deal(true);
}
