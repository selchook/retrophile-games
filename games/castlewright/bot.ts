// Castlewright: the autopilot. It plays like a careful builder: it picks a ring to close (a
// rectangle whose border it can fill with the walls, towers, gates and bridges still to come, rocks
// and pieces already standing counting for free), puts ring pieces on that border (towers on its
// corners and hills, a gate mid-side, bridges over its water), cottages and the keep inside, banners
// on the tallest towers, and otherwise takes the placement that scores most now. The menu's
// backdrop, the store art, the finale and the balance check (balance.ts) use it; `randomMove` plays
// a random piece on a random legal cell (the "no plan" player of the balance check).
import { Island, N4 } from './rules';
import { RULE, LINK, type PieceId } from './defs';

export interface Move { slot: number; i: number; piece: PieceId; value: number }

export interface Plan {
  /** The ring's border cells still to fill, and the whole border. */
  need: number[];
  border: Set<number>;
  corners: Set<number>;
  inner: Set<number>;
  value: number;
}

/** The best ring to work on now, or null. */
export function planRing(s: Island): Plan | null {
  const n = s.size, rem = s.remaining();
  const ringPieces = rem.wall + rem.tower + rem.gate;
  let best: Plan | null = null;
  for (let y0 = 0; y0 < n; y0++) for (let x0 = 0; x0 < n; x0++) for (let y1 = y0 + 2; y1 < n; y1++) for (let x1 = x0 + 2; x1 < n; x1++) {
    const w = x1 - x0 + 1, h = y1 - y0 + 1;
    if (w * h > 42) continue;
    let land = 0, hill = 0, water = 0, ok = true;
    const need: number[] = [], border = new Set<number>(), corners = new Set<number>(), inner = new Set<number>();
    for (let y = y0; y <= y1 && ok; y++) for (let x = x0; x <= x1; x++) {
      const i = s.idx(x, y), k = s.cells[i];
      const edge = x === x0 || x === x1 || y === y0 || y === y1;
      if (!edge) {
        if (!s.barrier(k) && !s.enc[i]) inner.add(i);
        continue;
      }
      border.add(i);
      if ((x === x0 || x === x1) && (y === y0 || y === y1)) corners.add(i);
      if (s.barrier(k)) continue;
      if (k.piece) { ok = false; break; }
      if (k.g === 'grass') land++;
      else if (k.g === 'hill') hill++;
      else if (k.g === 'water') water++;
      else { ok = false; break; }
      need.push(i);
    }
    if (!ok || !inner.size || !need.length) continue;
    if (land + hill > ringPieces || hill > rem.tower || water > rem.bridge) continue;
    const fill = Math.min(inner.size, rem.cottage + rem.keep);
    const value = inner.size * RULE.court * 1.6 + fill * 5 - need.length * 3.2;
    if (!best || value > best.value) best = { need, border, corners, inner, value };
  }
  return best && best.value > 0 ? best : null;
}

export function bestMove(s: Island, plan: Plan | null = planRing(s)): Move | null {
  let best: Move | null = null;
  const seen = new Set<PieceId>();
  const needSet = new Set(plan?.need ?? []);
  // towers the plan's hills still need (walls cannot stand on a hill)
  const hills = plan ? plan.need.filter((i) => s.cells[i].g === 'hill').length : 0;
  const towersLeft = s.remaining().tower;
  s.tray.forEach((piece, slot) => {
    if (seen.has(piece)) return;
    seen.add(piece);
    for (const i of s.legalCells(piece)) {
      const p = s.preview(piece, i);
      if (!p) continue;
      let v = p.gain;
      const k = s.cells[i];
      if (LINK.has(piece) && plan) {
        if (needSet.has(i)) {
          v += 9;
          if (piece === 'tower') v += k.g === 'hill' ? 6 : plan.corners.has(i) ? 3 : -2;
          if (piece === 'wall' && plan.corners.has(i)) v -= 1;
        } else if (plan.inner.has(i)) v -= 8;
        if (piece === 'tower' && hills > 0 && k.g !== 'hill' && towersLeft <= hills) v -= 30;
      }
      if ((piece === 'cottage' || piece === 'keep')) {
        if (s.enc[i]) v += 2;
        else if (plan?.inner.has(i)) v += 3;
        else if (plan?.border.has(i)) v -= 10;
      }
      if (piece === 'tower' && k.piece === 'tower') v += 0.5;
      // a small pull towards keeping the rest of the island open
      v -= 0.05 * openAround(s, i);
      if (!best || v > best.value + 1e-9) best = { slot, i, piece, value: v };
    }
  });
  return best;
}

export function randomMove(s: Island, rnd: () => number = Math.random): Move | null {
  const opts: Move[] = [];
  s.tray.forEach((piece, slot) => { for (const i of s.legalCells(piece)) opts.push({ slot, i, piece, value: 0 }); });
  return opts.length ? opts[Math.floor(rnd() * opts.length)] : null;
}

/** Only what scores most now (no plan): the balance check's middle player. */
export function greedyMove(s: Island): Move | null {
  let best: Move | null = null;
  s.tray.forEach((piece, slot) => {
    for (const i of s.legalCells(piece)) {
      const p = s.preview(piece, i);
      if (p && (!best || p.gain > best.value)) best = { slot, i, piece, value: p.gain };
    }
  });
  return best;
}

function openAround(s: Island, i: number): number {
  const c = s.col(i), r = s.row(i);
  let n = 0;
  for (const [dc, dr] of N4) { const k = s.cell(c + dc, r + dr); if (k && !k.piece && k.g === 'grass') n++; }
  return n;
}

/** Plays a whole island; returns it at its end. */
export function playOut(s: Island, pick: (s: Island) => Move | null = bestMove): Island {
  let guard = 200;
  while (s.state === 'play' && guard-- > 0) {
    const m = pick(s);
    if (!m) break;
    s.play(m.slot, m.i);
    s.events.length = 0;
  }
  return s;
}
