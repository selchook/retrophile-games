// The menu's live backdrop: the real grid solving itself, as a round looks in play (the grid, the
// tank and the drain where the Play scene puts them; no countdown or button, so nothing reads as
// menu content). A grid of level 2 to 5 opens half laid; a plumber bot turns the next wrong pipe
// along the route every 0.4 s (linked pipes turn green as in play), then opens the water, which
// runs through every linked pipe step by step and into the drain; the grid then fades and a new
// one pops in. No sound, no core particles, no score; under the theme's vignette (depth -140 up).
import Phaser from 'phaser';
import { DIRS, OPP, BASE, S, rot, generate, neighbor, type Grid } from './logic';
import { UNIT, layout, geom, cellXY, drawRoom, drawPanel, drawEnds, makePipe, type PipeView, type Geom } from './board';

export function pipeDemo(scene: Phaser.Scene): void {
  // centred under the menu's column in landscape (play puts it left of the side panel)
  const base = layout();
  const L = base.land ? { ...base, cx: base.sw / 2, cy: 380 } : base;
  drawRoom(scene, L, -140);
  const layer = scene.add.container(0, 0).setDepth(-120);
  let grid: Grid, G: Geom, pipes: PipeView[] = [], r: number[] = [], filled: boolean[] = [];
  let ends: ReturnType<typeof drawEnds>;
  let phase: 'build' | 'flow' | 'wait' = 'wait';
  let level = 1 + Math.floor(Math.random() * 3);
  const mask = (i: number): number => rot(BASE[grid.kinds[i]], r[i]);
  const drainExit = (i: number, d: number): boolean => d === S && i === (grid.rows - 1) * grid.cols + grid.cd;
  const scale = (): number => (G.cell - 2) / UNIT;

  /** Pipes reachable from the source turn green (as in play). */
  const refresh = (): void => {
    const seen = new Set<number>();
    let done = false;
    if (mask(grid.cs) & 1) {
      const q = [grid.cs];
      seen.add(grid.cs);
      while (q.length) {
        const i = q.shift()!;
        for (const d of DIRS) {
          if (!(mask(i) & d)) continue;
          if (drainExit(i, d)) { done = true; continue; }
          const j = neighbor(grid.cols, grid.rows, i, d);
          if (j < 0 || seen.has(j) || !(mask(j) & OPP[d])) continue;
          seen.add(j); q.push(j);
        }
      }
    }
    pipes.forEach((p, i) => { p.green.setVisible(seen.has(i) || filled[i]); p.grey.setVisible(!seen.has(i) && !filled[i]); });
    ends.drnStub.setTexture(done ? 'pf-green-straight' : 'pf-grey-straight');
  };

  const deal = (opening: boolean): void => {
    layer.removeAll(true);
    level = level >= 5 ? 2 : level + 1;
    grid = generate(level);
    G = geom(L, grid.cols, grid.rows);
    layer.add(drawPanel(scene, G));
    ends = drawEnds(scene, G, grid.cs, grid.cd);
    layer.add(ends.objs);
    r = [...grid.rots];
    filled = r.map(() => false);
    // open mid-game: the first half of the route already laid
    if (opening) for (const i of grid.path.slice(0, Math.floor(grid.path.length / 2))) r[i] = grid.solution[i];
    pipes = grid.kinds.map((kind, i) => {
      const { x, y } = cellXY(G, i);
      const p = makePipe(scene, x, y, kind, r[i]);
      layer.add(p.c);
      if (opening) p.c.setScale(scale());
      else {
        p.c.setScale(0);
        scene.tweens.add({ targets: p.c, scale: scale(), duration: 260, delay: (i % grid.cols + Math.floor(i / grid.cols)) * 25, ease: 'Back.easeOut' });
      }
      return p;
    });
    refresh();
    phase = 'wait';
    scene.time.delayedCall(opening ? 300 : 1000, () => { phase = 'build'; });
  };

  const turn = (i: number): void => {
    r[i] = (r[i] + 1) % 4;
    const c = pipes[i].c, s = scale();
    scene.tweens.killTweensOf(c);
    c.setScale(s);
    scene.tweens.add({ targets: c, angle: c.angle + 90, duration: 120, ease: 'Back.easeOut', onComplete: () => c.setAngle(r[i] * 90) });
    scene.tweens.add({ targets: c, scale: s * 0.9, duration: 60, yoyo: true });
    refresh();
  };

  const fill = (i: number): void => {
    filled[i] = true;
    const p = pipes[i];
    p.green.setVisible(true); p.grey.setVisible(false);
    scene.tweens.add({ targets: p.water, alpha: 1, duration: 300 });
    scene.tweens.add({ targets: p.c, scale: scale() * 1.1, duration: 120, yoyo: true });
  };

  /** One step of the water: every pipe linked to a full one fills; the drain ends the run. */
  const flowStep = (): void => {
    if (!filled[grid.cs]) { fill(grid.cs); return; }
    const add = new Set<number>();
    let drained = false;
    filled.forEach((f, i) => {
      if (!f) return;
      for (const d of DIRS) {
        if (!(mask(i) & d)) continue;
        if (drainExit(i, d)) { drained = true; continue; }
        const j = neighbor(grid.cols, grid.rows, i, d);
        if (j >= 0 && !filled[j] && mask(j) & OPP[d]) add.add(j);
      }
    });
    if (drained || !add.size) {
      phase = 'wait';
      if (drained) ends.drnStub.setTexture('pf-water-straight');
      scene.time.delayedCall(1400, () => {
        scene.tweens.add({ targets: layer, alpha: 0, duration: 400, onComplete: () => { deal(false); layer.setAlpha(1); } });
      });
      return;
    }
    add.forEach(fill);
  };

  deal(true);
  scene.time.addEvent({
    delay: 420, loop: true, callback: () => {
      if (phase === 'build') {
        const wrong = grid.path.find((i) => r[i] !== grid.solution[i]);
        if (wrong === undefined) {
          // laid: the water opens
          phase = 'flow';
          ends.srcStub.setTexture('pf-water-straight');
          return;
        }
        turn(wrong);
      } else if (phase === 'flow') flowStep();
    },
  });
}
