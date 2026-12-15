// The menu's live backdrop: the sky with drifting clouds and a small floating island where the
// player's character strolls a loop that crosses a visual join (the low ring meets the raised
// walk on screen). Beside the menu in landscape, above the how-to in portrait.
import Phaser from 'phaser';
import { isLandscape } from '@core';
import { Builder, PALETTES } from './builder';
import { GeoCache, dirBetween, initialState, type Level } from './model';
import { IslandView } from './island';
import { Sky } from './sky';

/** The menu islet: a ring at height 0 whose far corner lines up with a walk two levels up. */
export function menuLevel(): Level {
  const b = new Builder(PALETTES[0]);
  const ring = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]];
  for (const [x, y] of ring) { b.add(x, y, 0); b.add(x, y, -1, { walk: false }); }
  b.add(1, 1, -1, { walk: false });
  b.add(1, 1, 0, { walk: false, tile: PALETTES[0].goal });
  b.add(0, 1, -2, { walk: false }); b.add(1, 1, -2, { walk: false }); b.add(1, 0, -2, { walk: false });
  // the raised walk: lines up with the ring's right corner on screen
  const high = [[3, 0], [4, 0], [4, -1], [4, -2], [3, -2]];
  for (const [u, v] of high) {
    const id = b.at(u, v, 2, { tile: PALETTES[0].alt });
    const [x, y] = b.blocks[id].pos;
    b.column(x, y, 1, 0);
  }
  b.setStart(b.id(0, 0, 0));
  b.setGoal(b.id(1, 1, 0));
  return b.finish(99, { name: { en: '', tr: '' }, chapter: 0, par: 0, solution: '', build: () => undefined });
}

export function menuIsland(scene: Phaser.Scene): void {
  const land = isLandscape();
  const { width: W, height: H } = scene.scale;
  const sky = new Sky(scene, 0, { front: false });
  const level = menuLevel();
  const island = new IslandView(scene, level, { knobs: false, heroScale: 0.56 });
  const box = island.bounds([], 0);
  // clear of the themed logo, PLAY and the how-to card: left of them in landscape, right of the
  // best score in portrait
  if (land) island.fit(box, { x: 24, y: 96, w: 300, h: 320 }, 0.62);
  else island.fit(box, { x: 478, y: 392, w: 220, h: 170 }, 0.5);
  island.root.setDepth(-500).setAlpha(land ? 1 : 0.9);
  const cache = new GeoCache(level);
  const geo = cache.of(initialState(level));
  island.refresh(geo);
  // a stroll: around the ring, onto the raised walk across the join and back
  const route = [[1, 0, 0], [2, 0, 0], [2, 1, 0], [2, 2, 0], [1, 2, 0], [0, 2, 0], [0, 1, 0], [0, 0, 0]]
    .map(([x, y, z]) => level.blocks.find((bb) => bb.pos[0] === x && bb.pos[1] === y && bb.pos[2] === z)!.id);
  const detour = geo.adj.get(route[1])?.find((n) => level.blocks[n].pos[2] === 2);
  let k = 0, frame = 0;
  let alive = true;
  const walk = async (): Promise<void> => {
    while (alive) {
      const from = island.heroBlock;
      let to = route[k % route.length];
      if (detour !== undefined && from === route[1] && k % 16 === 2) to = detour;
      else if (from === detour) to = route[1];
      else k++;
      const dir = dirBetween(geo, from, to);
      if (dir < 0) { island.snap([], 0, route[0], [], []); k = 0; continue; }
      const visual = level.blocks[from].pos[2] !== level.blocks[to].pos[2];
      await island.walk(from, to, dir, visual, 420, frame++);
      if (!alive) return;
      island.idle(dir);
      await new Promise((r) => scene.time.delayedCall(from === to ? 0 : 160, r));
    }
  };
  scene.time.delayedCall(900, () => { void walk(); });
  scene.tweens.add({ targets: island.root, y: island.root.y - 10, duration: 2600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  const tick = (_t: number, d: number) => { sky.update(d / 1000); island.update(d / 1000); };
  scene.events.on('update', tick);
  scene.events.once('shutdown', () => { alive = false; scene.events.off('update', tick); });
}
