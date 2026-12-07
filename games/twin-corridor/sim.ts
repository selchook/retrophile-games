// Twin Corridor's rules: a pure grid simulation with no Phaser or three.js in it, so the host,
// solo play, the room checker (check-rooms.mjs) and the view all run the very same code.
//
// A room is a grid of tiles (rooms.ts). Two twins step one cell at a time; a step into a block
// pushes it one cell when the cell behind it is free. Pressure plates hold their channel's doors
// open while a twin or a block stands on one of them; a lever flips the rose and teal gates;
// emitters shoot a beam that rotatable mirrors turn by 90 degrees, and a crystal the beam reaches
// lights up and opens the crystal doors. Nothing ever closes on someone: a door or gate with a
// twin or a block in it stays open until the tile is free. The room is solved when both twins
// stand on the exit tiles.

/** 0 up (-row), 1 right (+col), 2 down (+row), 3 left (-col). */
export type Dir = 0 | 1 | 2 | 3;
export const DR = [-1, 0, 1, 0] as const;
export const DC = [0, 1, 0, -1] as const;

/** Tile kinds. */
export const K = {
  Void: 0, Wall: 1, Floor: 2, Exit: 3, Plate: 4, Door: 5, Rose: 6, Teal: 7, Lever: 8, Emitter: 9, Mirror: 10, Crystal: 11, XDoor: 12,
} as const;
export type Kind = (typeof K)[keyof typeof K];

export interface RoomDef {
  /** Rows top to bottom; see the legend in rooms.ts. */
  grid: string[];
  name: { en: string; tr: string };
  /** A one-line nudge shown when the room opens (teaching rooms). */
  hint?: { en: string; tr: string };
  /** Fewest actions (steps, pushes and uses of both twins) that solve it, from check-rooms.mjs. */
  par: number;
  /** A shortest solution (check-rooms.mjs): `a`/`b` twin, then U R D L to step, u r d l to use towards. */
  sol: string;
  /** What the room cannot be solved without (check-rooms.mjs walls it in and expects no solution). */
  needs?: ('lever' | 'block')[];
}

export interface Room {
  w: number;
  h: number;
  kind: Uint8Array;
  /** Plate and door channel: 0 for p/P, 1 for q/Q. */
  chan: Uint8Array;
  /** Emitter direction by cell. */
  emitDir: Map<number, Dir>;
  /** Mirror cells in reading order; the state's `mir` holds their turn by this index. */
  mirrors: number[];
  mirrorSlot: Map<number, number>;
  crystals: number[];
  exits: number[];
  start: State;
}

export interface State {
  /** The two twins' cells. */
  tw: [number, number];
  /** The way each twin faces. */
  face: [Dir, Dir];
  /** Block cells (order kept, so each block keeps its own model). */
  blocks: number[];
  /** Colour of the lever: 0 rose gates down / teal up, 1 the other way round. */
  col: 0 | 1;
  /** Each mirror's turn: 0 is '/', 1 is '\'. */
  mir: number[];
  /** Actions taken in this room (steps, pushes, uses). */
  steps: number;
}

const LEGEND: Record<string, Kind> = {
  '#': K.Wall, ' ': K.Void, '.': K.Floor, E: K.Exit, '1': K.Floor, '2': K.Floor, o: K.Floor,
  p: K.Plate, q: K.Plate, P: K.Door, Q: K.Door, R: K.Rose, T: K.Teal, L: K.Lever,
  '>': K.Emitter, '<': K.Emitter, '^': K.Emitter, v: K.Emitter, '/': K.Mirror, '\\': K.Mirror,
  C: K.Crystal, X: K.XDoor,
};

export function parseRoom(def: Pick<RoomDef, 'grid'>): Room {
  const h = def.grid.length;
  const w = Math.max(...def.grid.map((r) => r.length));
  const n = w * h;
  const kind = new Uint8Array(n);
  const chan = new Uint8Array(n);
  const emitDir = new Map<number, Dir>();
  const mirrors: number[] = [];
  const mirrorSlot = new Map<number, number>();
  const crystals: number[] = [];
  const exits: number[] = [];
  const tw: [number, number] = [-1, -1];
  const blocks: number[] = [];
  const mir: number[] = [];
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const ch = def.grid[r][c] ?? ' ';
      const i = r * w + c;
      const k = LEGEND[ch];
      if (k === undefined) throw new Error(`room: unknown tile "${ch}"`);
      kind[i] = k;
      if (ch === 'q' || ch === 'Q') chan[i] = 1;
      if (ch === '1') tw[0] = i;
      if (ch === '2') tw[1] = i;
      if (ch === 'o') blocks.push(i);
      if (k === K.Exit) exits.push(i);
      if (k === K.Crystal) crystals.push(i);
      if (k === K.Emitter) emitDir.set(i, ({ '^': 0, '>': 1, v: 2, '<': 3 } as Record<string, Dir>)[ch]);
      if (k === K.Mirror) {
        mirrorSlot.set(i, mirrors.length);
        mirrors.push(i);
        mir.push(ch === '/' ? 0 : 1);
      }
    }
  }
  if (tw[0] < 0 || tw[1] < 0) throw new Error('room: both twins need a start');
  return {
    w, h, kind, chan, emitDir, mirrors, mirrorSlot, crystals, exits,
    start: { tw, face: [0, 0], blocks, col: 0, mir, steps: 0 },
  };
}

export const cloneState = (s: State): State => ({
  tw: [s.tw[0], s.tw[1]], face: [s.face[0], s.face[1]], blocks: s.blocks.slice(), col: s.col, mir: s.mir.slice(), steps: s.steps,
});

/** The cell next to `i` towards `d`, or -1 off the grid. */
export function next(room: Room, i: number, d: Dir): number {
  const r = Math.floor(i / room.w) + DR[d], c = (i % room.w) + DC[d];
  return r < 0 || c < 0 || r >= room.h || c >= room.w ? -1 : r * room.w + c;
}

/** Everything that follows from a state: plates, doors, gates, the beams and the crystals. */
export interface Derived {
  occupied: Set<number>;
  pressed: Set<number>;
  /** Channel p and q held. */
  chanOn: [boolean, boolean];
  /** Open doors, gates and crystal doors (lowered into the floor). */
  open: Set<number>;
  /** Beam paths: the cells each beam crosses, from the emitter out, with where it stops. */
  beams: { cells: number[]; end: number; endDir: Dir }[];
  lit: Set<number>;
  allLit: boolean;
  solved: boolean;
}

export function derive(room: Room, s: State): Derived {
  const occupied = new Set<number>([s.tw[0], s.tw[1], ...s.blocks]);
  const pressed = new Set<number>();
  const chanOn: [boolean, boolean] = [false, false];
  for (const i of occupied) {
    if (room.kind[i] === K.Plate) {
      pressed.add(i);
      chanOn[room.chan[i]] = true;
    }
  }
  const open = new Set<number>();
  for (let i = 0; i < room.kind.length; i++) {
    const k = room.kind[i];
    if (k === K.Door && (chanOn[room.chan[i]] || occupied.has(i))) open.add(i);
    else if (k === K.Rose && (s.col === 0 || occupied.has(i))) open.add(i);
    else if (k === K.Teal && (s.col === 1 || occupied.has(i))) open.add(i);
  }
  // beams: crystal doors count as closed for the light, so the light never depends on itself
  const blocks = new Set(s.blocks);
  const lit = new Set<number>();
  const beams: Derived['beams'] = [];
  for (const [e, d0] of room.emitDir) {
    let d: Dir = d0, i = e;
    const cells: number[] = [];
    for (let guard = 0; guard < 200; guard++) {
      const n = next(room, i, d);
      if (n < 0) break;
      const k = room.kind[n];
      if (k === K.Mirror) {
        const m = s.mir[room.mirrorSlot.get(n)!];
        // '/' turns right-going light up, '\' turns it down
        d = (m === 0 ? [1, 0, 3, 2] : [3, 2, 1, 0])[d] as Dir;
        cells.push(n);
        i = n;
        continue;
      }
      if (k === K.Crystal) { lit.add(n); i = n; break; }
      if (blocks.has(n) || k === K.Wall || k === K.Void || k === K.Lever || k === K.Emitter || k === K.XDoor) break;
      if ((k === K.Door || k === K.Rose || k === K.Teal) && !open.has(n)) break;
      cells.push(n);
      i = n;
    }
    beams.push({ cells, end: i, endDir: d });
  }
  const allLit = room.crystals.length > 0 && room.crystals.every((c) => lit.has(c));
  if (allLit) for (let i = 0; i < room.kind.length; i++) if (room.kind[i] === K.XDoor) open.add(i);
  for (let i = 0; i < room.kind.length; i++) if (room.kind[i] === K.XDoor && occupied.has(i)) open.add(i);
  const solved = room.exits.includes(s.tw[0]) && room.exits.includes(s.tw[1]);
  return { occupied, pressed, chanOn, open, beams, lit, allLit, solved };
}

/** A tile a twin may stand on, given what is open. */
function walkable(room: Room, d: Derived, i: number): boolean {
  const k = room.kind[i];
  if (k === K.Floor || k === K.Exit || k === K.Plate) return true;
  if (k === K.Door || k === K.Rose || k === K.Teal || k === K.XDoor) return d.open.has(i);
  return false;
}

/** A tile a block may be pushed onto: like a twin's, but never onto an exit. */
function blockable(room: Room, d: Derived, i: number): boolean {
  return room.kind[i] !== K.Exit && walkable(room, d, i);
}

export const isInteractive = (room: Room, i: number): boolean => i >= 0 && (room.kind[i] === K.Lever || room.kind[i] === K.Mirror);

export type Outcome = 'step' | 'push' | 'bump' | 'use' | 'none';

/**
 * Twin `who` steps towards `dir` (pushing a block in the way). Changes `s` in place and returns
 * what happened; a bump (wall, closed door, the other twin) only turns the twin to face it.
 */
export function move(room: Room, s: State, who: 0 | 1, dir: Dir, d = derive(room, s)): Outcome {
  s.face[who] = dir;
  const n = next(room, s.tw[who], dir);
  if (n < 0 || n === s.tw[1 - who] || !walkable(room, d, n)) return 'bump';
  const b = s.blocks.indexOf(n);
  if (b >= 0) {
    const m = next(room, n, dir);
    if (m < 0 || m === s.tw[0] || m === s.tw[1] || s.blocks.includes(m) || !blockable(room, d, m)) return 'bump';
    s.blocks[b] = m;
    s.tw[who] = n;
    s.steps++;
    return 'push';
  }
  s.tw[who] = n;
  s.steps++;
  return 'step';
}

/** The lever or mirror twin `who` would work: the one it faces, else the first one next to it. */
export function useTarget(room: Room, s: State, who: 0 | 1): number {
  const ahead = next(room, s.tw[who], s.face[who]);
  if (isInteractive(room, ahead)) return ahead;
  for (const d of [0, 1, 2, 3] as Dir[]) {
    const n = next(room, s.tw[who], d);
    if (isInteractive(room, n)) return n;
  }
  return -1;
}

/** Works the lever or mirror at `target` (from useTarget): flips the gates or turns the mirror. */
export function useAt(room: Room, s: State, target: number): Outcome {
  if (target < 0) return 'none';
  if (room.kind[target] === K.Lever) s.col = s.col ? 0 : 1;
  else {
    const slot = room.mirrorSlot.get(target)!;
    s.mir[slot] = s.mir[slot] ? 0 : 1;
  }
  s.steps++;
  return 'use';
}

/** Twin `who` uses what it faces (or what stands next to it). */
export function use(room: Room, s: State, who: 0 | 1): Outcome {
  const target = useTarget(room, s, who);
  if (target >= 0) {
    // turn to what is being worked
    for (const d of [0, 1, 2, 3] as Dir[]) if (next(room, s.tw[who], d) === target) s.face[who] = d;
  }
  return useAt(room, s, target);
}

/** One action of a solution string token: 'aU' steps twin A up, 'bl' makes twin B use towards the left. */
export function applyToken(room: Room, s: State, tok: string): Outcome {
  const who = tok[0] === 'a' ? 0 : 1;
  const ch = tok[1];
  const up = 'URDL'.indexOf(ch), low = 'urdl'.indexOf(ch);
  if (up >= 0) return move(room, s, who, up as Dir);
  s.face[who] = low as Dir;
  return use(room, s, who);
}

/** Room score: 100 for solving it, +50 within 1.5 x par, +50 more at par or better. */
export function roomScore(par: number, steps: number): { points: number; stars: 1 | 2 | 3 } {
  const stars = steps <= par ? 3 : steps <= Math.ceil(par * 1.5) ? 2 : 1;
  return { points: 100 + (stars - 1) * 50, stars };
}

/** A compact key for a state (positions only; the step count is not part of it). */
export function stateKey(s: State): string {
  let mirBits = 0;
  for (let k = 0; k < s.mir.length; k++) if (s.mir[k]) mirBits |= 1 << k;
  const blocks = s.blocks.length > 1 ? s.blocks.slice().sort((x, y) => x - y) : s.blocks;
  return String.fromCharCode(s.tw[0], s.tw[1], s.col * 4096 + mirBits, ...blocks);
}

/**
 * Breadth-first search for the fewest actions that solve a room (check-rooms.mjs). Returns the
 * tokens of one shortest solution, or null.
 */
export function solve(room: Room, limit = 8_000_000): string[] | null {
  const start = cloneState(room.start);
  const ids = new Map<string, number>();
  const parent: number[] = [-1];
  const via: string[] = [''];
  ids.set(stateKey(start), 0);
  let frontier: { s: State; id: number }[] = [{ s: start, id: 0 }];
  while (frontier.length && ids.size < limit) {
    const nextFrontier: { s: State; id: number }[] = [];
    for (const { s, id } of frontier) {
      const d = derive(room, s);
      for (const who of [0, 1] as const) {
        for (const dir of [0, 1, 2, 3] as Dir[]) {
          for (const useIt of [false, true]) {
            const target = next(room, s.tw[who], dir);
            if (useIt && !isInteractive(room, target)) continue;
            const t = cloneState(s);
            const out = useIt ? useAt(room, t, target) : move(room, t, who, dir, d);
            if (out === 'bump' || out === 'none') continue;
            const nk = stateKey(t);
            if (ids.has(nk)) continue;
            const nid = parent.length;
            ids.set(nk, nid);
            parent.push(id);
            via.push((who ? 'b' : 'a') + (useIt ? 'urdl' : 'URDL')[dir]);
            if (room.exits.includes(t.tw[0]) && room.exits.includes(t.tw[1])) {
              const path: string[] = [];
              for (let at = nid; at > 0; at = parent[at]) path.push(via[at]);
              return path.reverse();
            }
            nextFrontier.push({ s: t, id: nid });
          }
        }
      }
    }
    frontier = nextFrontier;
  }
  return null;
}
