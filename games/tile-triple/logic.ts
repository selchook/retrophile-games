// The board's rules, shared by the Play scene and the menu's live backdrop (main.ts): the level
// spec, the generator of a solvable board, and which tiles cover which.
import { rng } from '@core';

/** Animal faces in the order new levels introduce them (most distinct first). */
export const ANIMALS = ['chick', 'frog', 'pig', 'panda', 'parrot', 'hippo', 'monkey', 'penguin', 'cow', 'elephant', 'crocodile', 'giraffe', 'chicken', 'zebra'];
export const TRAY_SLOTS = 7;

export interface Pos { gx: number; gy: number; layer: number }

export function levelSpec(L: number): { cols: number; rows: number; layers: number; types: number; window: number; keep: number } {
  return {
    cols: Math.min(5 + Math.floor(L / 3), 7),
    rows: Math.min(5 + Math.floor(L / 2), 7),
    layers: Math.min(2 + Math.floor((L - 1) / 2), 5),
    types: L === 1 ? 3 : Math.min(3 + L, 12),
    window: L <= 2 ? 1 : L <= 5 ? 2 : 3,
    keep: Math.max(0.68, 0.9 - L * 0.02),
  };
}

/** Whether two tiles' footprints overlap (positions in half-tile units). */
export function overlaps(a: { gx: number; gy: number }, b: { gx: number; gy: number }): boolean {
  return Math.abs(a.gx - b.gx) < 2 && Math.abs(a.gy - b.gy) < 2;
}

/**
 * A board of level L: tile positions (a pyramid, each layer half a tile inside the one below,
 * mirrored left-right) and their animal types. Types are dealt in shuffled windows along a random
 * order of free tiles, so following that order never puts more than 6 tiles in the tray.
 */
export function generateLevel(L: number): { pos: Pos[]; types: number[]; layers: number } {
  const S = levelSpec(L);
  const pos: Pos[] = [];
  for (let layer = 0; layer < S.layers; layer++) {
    // pyramid: every layer sits half a tile inside the one below
    const cols = S.cols - layer, rows = S.rows - layer;
    if (cols < 1 || rows < 1) break;
    const ox = layer, oy = layer;
    const keep = layer === 0 ? Math.min(1, S.keep + 0.05) : S.keep;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < Math.ceil(cols / 2); c++) {
        if (!rng.chance(keep)) continue;
        pos.push({ gx: ox + c * 2, gy: oy + r * 2, layer });
        const mirror = cols - 1 - c;
        if (mirror !== c) pos.push({ gx: ox + mirror * 2, gy: oy + r * 2, layer });
      }
    }
  }
  // trim the top-most tiles until the count is a multiple of 3
  pos.sort((a, b) => a.layer - b.layer);
  while (pos.length % 3 !== 0) pos.splice(pos.length - 1 - rng.int(0, Math.min(3, pos.length - 1)), 1);

  // removal order: repeatedly take a random free tile, so a solution always exists
  const order: number[] = [];
  const alive = pos.map(() => true);
  for (let k = 0; k < pos.length; k++) {
    const free = pos.map((_, i) => i).filter((i) => alive[i] && !pos.some((q, j) => alive[j] && q.layer > pos[i].layer && overlaps(q, pos[i])));
    const pick = rng.pick(free);
    alive[pick] = false;
    order.push(pick);
  }
  // assign types in shuffled windows of `window` triples along that order
  const types: number[] = new Array(pos.length).fill(0);
  const pool = Array.from({ length: S.types }, (_, i) => i);
  let bag: number[] = [];
  for (let w = 0; w < order.length; w += S.window * 3) {
    const chunk = order.slice(w, w + S.window * 3);
    const kinds: number[] = [];
    for (let k = 0; k < chunk.length / 3; k++) {
      if (!bag.length) bag = rng.shuffle([...pool]);
      kinds.push(bag.pop()!);
    }
    const seq = rng.shuffle(kinds.flatMap((k) => [k, k, k]));
    chunk.forEach((idx, i) => { types[idx] = seq[i]; });
  }
  return { pos, types, layers: S.layers };
}
