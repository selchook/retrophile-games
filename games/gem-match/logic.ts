// The board's pure rules, shared by the Play scene and the menu's live backdrop (main.ts): finding
// the matched groups (and the special each makes) and finding a move. A grid is read through
// `colorAt(r, c)`: a gem's colour 0-5, -1 for a rainbow, anything below -1 for an empty cell.

export const COLS = 8, ROWS = 8;

export type Special = '' | 'h' | 'v' | 'bomb' | 'rainbow';
export interface Cell { r: number; c: number }
export interface Group { cells: string[]; special: Special; anchor: [number, number]; color: number }

/** Every matched group on the board: runs of 3+ merged when they share a cell (L / T shapes). */
export function findGroups(colorAt: (r: number, c: number) => number): Group[] {
  type Run = { cells: string[]; dir: 'h' | 'v'; color: number };
  const runs: Run[] = [];
  for (let r = 0; r < ROWS; r++) {
    let c = 0;
    while (c < COLS) {
      const col = colorAt(r, c);
      let e = c + 1;
      while (e < COLS && col >= 0 && colorAt(r, e) === col) e++;
      if (col >= 0 && e - c >= 3) runs.push({ cells: Array.from({ length: e - c }, (_, i) => `${r},${c + i}`), dir: 'h', color: col });
      c = e;
    }
  }
  for (let c = 0; c < COLS; c++) {
    let r = 0;
    while (r < ROWS) {
      const col = colorAt(r, c);
      let e = r + 1;
      while (e < ROWS && col >= 0 && colorAt(e, c) === col) e++;
      if (col >= 0 && e - r >= 3) runs.push({ cells: Array.from({ length: e - r }, (_, i) => `${r + i},${c}`), dir: 'v', color: col });
      r = e;
    }
  }
  // merge runs sharing a cell (L / T shapes)
  const groups: Array<{ runs: Run[]; cells: Set<string> }> = [];
  for (const run of runs) {
    const hits = groups.filter((g) => run.cells.some((k) => g.cells.has(k)));
    const merged = { runs: [run], cells: new Set(run.cells) };
    for (const h of hits) {
      h.runs.forEach((x) => merged.runs.push(x));
      h.cells.forEach((x) => merged.cells.add(x));
      groups.splice(groups.indexOf(h), 1);
    }
    groups.push(merged);
  }
  return groups.map((g) => {
    const longest = g.runs.reduce((a, b) => (b.cells.length > a.cells.length ? b : a));
    const hasH = g.runs.some((x) => x.dir === 'h'), hasV = g.runs.some((x) => x.dir === 'v');
    let special: Special = '';
    let anchorKey = longest.cells[Math.floor(longest.cells.length / 2)];
    if (longest.cells.length >= 5) special = 'rainbow';
    else if (hasH && hasV) {
      special = 'bomb';
      const h = g.runs.find((x) => x.dir === 'h')!, v = g.runs.find((x) => x.dir === 'v')!;
      anchorKey = h.cells.find((k) => v.cells.includes(k)) ?? anchorKey;
    } else if (longest.cells.length === 4) special = longest.dir;
    const [ar, ac] = anchorKey.split(',').map(Number);
    return { cells: [...g.cells], special, anchor: [ar, ac] as [number, number], color: longest.color };
  });
}

/**
 * Every swap of two neighbours that makes a match on a grid of colours (-1 a rainbow, which always
 * makes a move), first found first. `limit` stops after that many.
 */
export function findMoves(grid: number[][], limit = Infinity): Array<[Cell, Cell]> {
  const out: Array<[Cell, Cell]> = [];
  const at = (r: number, c: number): number => grid[r]?.[c] ?? -9;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    if (grid[r][c] === -1) { out.push([{ r, c }, { r, c: c < COLS - 1 ? c + 1 : c - 1 }]); if (out.length >= limit) return out; continue; }
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const r2 = r + dr, c2 = c + dc;
      if (r2 >= ROWS || c2 >= COLS) continue;
      const a = grid[r][c], b = grid[r2][c2];
      if (a < -1 || b < -1) continue;
      grid[r][c] = b; grid[r2][c2] = a;
      const ok = findGroups(at).length > 0;
      grid[r][c] = a; grid[r2][c2] = b;
      if (ok) { out.push([{ r, c }, { r: r2, c: c2 }]); if (out.length >= limit) return out; }
    }
  }
  return out;
}
