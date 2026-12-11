// Apex Cup: the track model. Pure math (no three.js), so the race simulation can also run headless
// in node for the balance and autopilot checks.
//
// Tracks are built from Kenney Racing Kit 2.0 road pieces by a turtle: each piece has ports (the
// middle of an open road edge, its outward heading and its height) measured from the GLB files
// (kit units: one tile = 1, pieces anchored at (-0.35, -0.65), extending +x and -z). A piece is
// rotated and moved so its entry port meets the turtle; the turtle then stands on its exit port.
// The builder records every placed mesh and produces the drivable model:
//   - paths: a dense centre-line polyline (world units) with the wall offsets either side, sand
//     zones, the surface height (ramps, bridges) and water gaps;
//   - the main path is the closed lap; a fork (a Y split rejoined by a Y merge) adds a second path
//     over the same stretch, mapped onto the main path's distance for the standings;
//   - pickups (coin rows, nitro cans) on the racing line, and free cells for the scenery.
// `checkTrack` asserts that consecutive pieces join without gaps, that nothing overlaps except
// deliberate crossings and bridges, and that the loop closes.

/** World units per kit tile. A race car (0.73 × 1.35) on a road 0.69 × TILE wide: about four abreast. */
export const TILE = 4;

// ---------------------------------------------------------------- pieces

type Port = { x: number; z: number; h: number; y: number };
interface PieceDef {
  /** GLB file in racing-kit. */
  model: string;
  ports: Record<string, Port>;
  /** Footprint in kit units (x0, z0, x1, z1) for the overlap check. */
  box: [number, number, number, number];
  /** Centre line from one port to another in local kit units: n points (x, z, y). */
  line?: (from: string, to: string) => Array<[number, number, number]>;
  /** The kit piece carries its own side walls (bridges): no extra barrier along it. */
  walled?: boolean;
}

const PI = Math.PI;
const P = (x: number, z: number, h: number, y = 0): Port => ({ x, z, h, y });

/** A straight line between two ports, sampled every ~0.1 tile, height linear. */
function straightLine(a: Port, b: Port): Array<[number, number, number]> {
  const n = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.1));
  const out: Array<[number, number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    out.push([a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k, a.y + (b.y - a.y) * k]);
  }
  return out;
}

/** A quarter arc round a pivot from port a to port b (radius = distance of a from the pivot). */
function arcLine(a: Port, b: Port, px: number, pz: number): Array<[number, number, number]> {
  const a0 = Math.atan2(a.z - pz, a.x - px), a1 = Math.atan2(b.z - pz, b.x - px);
  let d = a1 - a0;
  while (d > PI) d -= 2 * PI;
  while (d < -PI) d += 2 * PI;
  const r = Math.hypot(a.x - px, a.z - pz);
  const n = Math.max(6, Math.ceil((Math.abs(d) * r) / 0.06));
  const out: Array<[number, number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const t = a0 + (d * i) / n;
    out.push([px + Math.cos(t) * r, pz + Math.sin(t) * r, a.y]);
  }
  return out;
}

/** A smooth S-bend between two ports that face along z (roadCurved). */
function sBend(a: Port, b: Port): Array<[number, number, number]> {
  const n = 24;
  const out: Array<[number, number, number]> = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n, s = k * k * (3 - 2 * k);
    out.push([a.x + (b.x - a.x) * s, a.z + (b.z - a.z) * k, a.y]);
  }
  return out;
}

const byPorts = (ports: Record<string, Port>) => (from: string, to: string) => straightLine(ports[from], ports[to]);
const corner = (pivotX: number, ports: Record<string, Port>) => (from: string, to: string) => arcLine(ports[from], ports[to], pivotX, -0.65);

const STRAIGHT = { S: P(0.15, -0.65, 0), N: P(0.15, -1.65, PI) };
const LONG = { S: P(0.15, -0.65, 0), N: P(0.15, -2.65, PI) };

export const PIECES: Record<string, PieceDef> = {
  straight: { model: 'roadstraight', ports: STRAIGHT, box: [-0.35, -1.65, 0.65, -0.65] },
  arrow: { model: 'roadstraightarrow', ports: STRAIGHT, box: [-0.35, -1.65, 0.65, -0.65] },
  long: { model: 'roadstraightlong', ports: LONG, box: [-0.35, -2.65, 0.65, -0.65] },
  grid: { model: 'roadstartpositions', ports: LONG, box: [-0.35, -2.65, 0.65, -0.65] },
  // the start gantry's road runs 0.13 to the right of the other pieces' (measured from the GLB)
  start: { model: 'roadstart', ports: { S: P(0.28, -0.65, 0), N: P(0.28, -2.65, PI) }, box: [-0.22, -2.65, 0.78, -0.65] },
  small: { model: 'roadcornersmall', ports: { S: P(0.15, -0.65, 0), E: P(0.65, -1.15, PI / 2) }, box: [-0.35, -1.65, 0.65, -0.65] },
  large: { model: 'roadcornerlarge', ports: { S: P(0.15, -0.65, 0), E: P(1.65, -2.15, PI / 2) }, box: [-0.35, -2.65, 1.65, -0.65] },
  larger: { model: 'roadcornerlarger', ports: { S: P(0.15, -0.65, 0), E: P(2.65, -3.15, PI / 2) }, box: [-0.35, -3.65, 2.65, -0.65] },
  ramp: { model: 'roadramp', ports: { S: P(0.15, -0.65, 0, 0), N: P(0.15, -1.65, PI, 0.25) }, box: [-0.35, -1.65, 0.65, -0.65] },
  rampLong: { model: 'roadramplongwall', ports: { S: P(0.15, -0.65, 0, 0), N: P(0.15, -2.65, PI, 0.5) }, box: [-0.35, -2.65, 0.65, -0.65], walled: true },
  bridge: { model: 'roadstraightbridge', ports: { S: P(0.15, -0.65, 0, 0.5), N: P(0.15, -1.65, PI, 0.5) }, box: [-0.35, -1.65, 0.65, -0.65], walled: true },
  bridgeMid: { model: 'roadstraightbridgemid', ports: { S: P(0.15, -0.65, 0, 0.5), N: P(0.15, -1.65, PI, 0.5) }, box: [-0.35, -1.65, 0.65, -0.65], walled: true },
  crossing: {
    model: 'roadcrossing',
    ports: { S: P(0.65, 0.85, 0), N: P(0.65, -1.15, PI), W: P(-0.35, -0.15, -PI / 2), E: P(1.65, -0.15, PI / 2) },
    box: [-0.35, -1.15, 1.65, 0.85],
  },
  split: { model: 'roadsplit', ports: { S: P(0.15, -0.65, 0), L: P(-0.85, -2.65, PI), R: P(1.15, -2.65, PI) }, box: [-1.35, -2.65, 1.65, -0.65] },
  skew: { model: 'roadstraightskew', ports: { S: P(0.15, -0.65, 0), N: P(1.15, -2.65, PI) }, box: [-0.35, -2.65, 1.65, -0.65] },
  curved: { model: 'roadcurved', ports: { S: P(0.15, -0.65, 0), N: P(-0.35, -2.65, PI) }, box: [-0.85, -2.65, 0.65, -0.65] },
};
PIECES.straight.line = byPorts(PIECES.straight.ports);
PIECES.arrow.line = byPorts(PIECES.arrow.ports);
PIECES.long.line = byPorts(PIECES.long.ports);
PIECES.grid.line = byPorts(PIECES.grid.ports);
PIECES.start.line = byPorts(PIECES.start.ports);
PIECES.small.line = corner(0.65, PIECES.small.ports);
PIECES.large.line = corner(1.65, PIECES.large.ports);
PIECES.larger.line = corner(2.65, PIECES.larger.ports);
PIECES.ramp.line = byPorts(PIECES.ramp.ports);
PIECES.rampLong.line = byPorts(PIECES.rampLong.ports);
PIECES.bridge.line = byPorts(PIECES.bridge.ports);
PIECES.bridgeMid.line = byPorts(PIECES.bridgeMid.ports);
PIECES.crossing.line = byPorts(PIECES.crossing.ports);
PIECES.split.line = byPorts(PIECES.split.ports);
PIECES.skew.line = byPorts(PIECES.skew.ports);
PIECES.curved.line = (f, t) => { const p = PIECES.curved.ports; return f === 'S' ? sBend(p.S, p.N) : sBend(p.N, p.S); };

/** Corner radius (kit units) and the corner's outer decorations. */
const CORNER_R: Record<string, number> = { small: 0.5, large: 1.5, larger: 2.5 };
const CORNER_DECO: Record<string, { sand: string; wall: string; border: string; sandIn?: string; borderIn?: string }> = {
  small: { sand: 'roadcornersmallsand', wall: 'roadcornersmallwall', border: 'roadcornersmallborder' },
  large: { sand: 'roadcornerlargesand', wall: 'roadcornerlargewall', border: 'roadcornerlargeborder', borderIn: 'roadcornerlargeborderinner' },
  larger: { sand: 'roadcornerlargersand', wall: 'roadcornerlargerwall', border: 'roadcornerlargerborder', borderIn: 'roadcornerlargerborderinner' },
};
/** The sand run-off reaches 1.03 tiles past the corner's middle; its low wall stands there. */
const SAND_OUT = 1.03;

// ---------------------------------------------------------------- the built track

/** One sample of a centre line (world units). */
export interface Node {
  x: number;
  z: number;
  /** Road surface height. */
  y: number;
  /** Unit tangent (direction of travel). */
  tx: number;
  tz: number;
  /** Distance along this path from its start. */
  s: number;
  /** Wall offsets to the left and right of the centre (world units, positive). */
  wl: number;
  wr: number;
  /** Offsets past which the ground is sand (Infinity: none). */
  sandL: number;
  sandR: number;
  /** A water gap: no road here, a car that comes down on it splashes. */
  water: boolean;
  /** The piece kind under this sample (for the AI and the effects). */
  kind: string;
  /** Height of a bridge deck over this sample (a road passing under a bridge), else 0. */
  over: number;
}

export interface Path {
  nodes: Node[];
  length: number;
  closed: boolean;
}

/** A second route over a stretch of the main path (a Y split rejoined by a Y merge). */
export interface Fork {
  /** Main-path distance where the split starts and the merge ends. */
  from: number;
  to: number;
  path: Path;
}

export interface Placed {
  model: string;
  x: number;
  y: number;
  z: number;
  rot: number;
  /** Mirrored about the piece's road middle (local x = 0.15): x' = 0.3 - x. */
  mirror: boolean;
  /** Bridges (the deck the camera may look through). */
  bridge?: boolean;
  /** Placed by the builder for the corner run-off (sand, low walls, kerbs). */
  deco?: boolean;
  /** A long ramp driven downhill (the landing side of a water jump). */
  down?: boolean;
}

export type PickupKind = 'coin' | 'nitro';
export interface PickupSpot {
  kind: PickupKind;
  x: number;
  z: number;
  y: number;
  /** Main-path distance (for the AI). */
  s: number;
}

export interface BuiltTrack {
  def: TrackDef;
  main: Path;
  forks: Fork[];
  placed: Placed[];
  pickups: PickupSpot[];
  /** Occupied kit cells (key "i,j"), for the scenery. */
  cells: Set<string>;
  /** World bounds of the road. */
  min: { x: number; z: number };
  max: { x: number; z: number };
  /** Main-path distance of the start line. */
  startS: number;
  /** Problems found by checkTrack (empty when the track is sound). */
  problems: string[];
}

export interface TrackDef {
  id: string;
  name: { en: string; tr: string };
  /** Turtle program (see build). */
  plan: string;
  /** Scenery seed and look. */
  seed: number;
  theme: 'park' | 'desert' | 'autumn';
}

// ---------------------------------------------------------------- the turtle

interface Turtle { x: number; z: number; h: number; y: number }

/** Placement of a piece: world (kit units) = T + Rot(r) · local. */
interface Xform { tx: number; tz: number; r: number; ty: number; /** mirrored about the road's middle (x = 0.15) */ m?: boolean }

const rot = (x: number, z: number, r: number): [number, number] => [x * Math.cos(r) + z * Math.sin(r), -x * Math.sin(r) + z * Math.cos(r)];
/** Mirror about local x = MIRROR_X / 2 (the middle of a straight road). */
const MIRROR_X = 0.3;
const apply = (f: Xform, x: number, z: number): [number, number] => { const [a, b] = rot(f.m ? MIRROR_X - x : x, z, f.r); return [f.tx + a, f.tz + b]; };
const wrapA = (a: number) => { while (a > PI) a -= 2 * PI; while (a <= -PI) a += 2 * PI; return a; };

/** Where to put a piece so its port `inp` meets the turtle (travelling along t.h). */
function fit(def: PieceDef, inp: string, t: Turtle, m = false): Xform {
  const p = def.ports[inp];
  const ph = m ? -p.h : p.h;
  const r = wrapA(t.h + PI - ph);
  const [a, b] = rot(m ? MIRROR_X - p.x : p.x, p.z, r);
  return { tx: t.x - a, tz: t.z - b, r, ty: t.y - p.y, m };
}

function exitOf(def: PieceDef, out: string, f: Xform): Turtle {
  const p = def.ports[out];
  const [x, z] = apply(f, p.x, p.z);
  return { x, z, h: wrapA((f.m ? -p.h : p.h) + f.r), y: p.y + f.ty };
}

interface RawSample { x: number; z: number; y: number; wl: number; wr: number; sandL: number; sandR: number; water: boolean; kind: string }

/**
 * Builds a track from its plan. Tokens (space separated):
 *   S straight · A arrow straight · S2 long straight · G grid markings (2) · START the start gantry (2, the line at its middle)
 *   R / L small corner · R2 / L2 large · R3 / L3 larger; a trailing "s" adds the sand run-off and its wall outside
 *   J a kicker (short ramp, the car flies off its lip) · U long ramp up · D long ramp down · B bridge · BM bridge deck (over another road)
 *   W water gap (between U and D) · X crossing (placed on the first pass, driven through on the second)
 *   K+ / K- shift one lane right / left (skew, 2) · C+ / C- half a lane (S-bend, 2)
 *   F{ ... | ... } a split: two routes rejoined by a merge (the first route is the main path)
 *   $ a row of coins on the next piece · n a nitro can
 */
export function buildTrack(def: TrackDef): BuiltTrack {
  const placed: Placed[] = [];
  const problems: string[] = [];
  const crossings: Xform[] = [];
  const pickupsRaw: Array<{ kind: PickupKind; path: number; at: number; lane: number }> = [];
  const occupied: Array<{ box: [number, number, number, number]; f: Xform; tag: string; level: number }> = [];
  let t: Turtle = { x: 0, z: 0, h: PI, y: 0 };
  const start = { ...t };
  let startAt = -1;

  const tokens = tokenize(def.plan);
  const mainRaw: RawSample[] = [];
  const forksRaw: Array<{ fromIdx: number; toIdx: number; raw: RawSample[] }> = [];

  /** Appends a piece's centre line (local → world kit units) to `out`. */
  const addLine = (out: RawSample[], d: PieceDef, f: Xform, from: string, to: string, kind: string, wl: number, wr: number, sandL = Infinity, sandR = Infinity, water = false) => {
    const pts = d.line!(from, to);
    for (let i = out.length ? 1 : 0; i < pts.length; i++) {
      const [x, z] = apply(f, pts[i][0], pts[i][1]);
      out.push({ x, z, y: pts[i][2] + f.ty, wl, wr, sandL, sandR, water, kind });
    }
  };

  const place = (model: string, f: Xform, extra: Partial<Placed> = {}) => placed.push({ model, x: f.tx, y: f.ty, z: f.tz, rot: f.r, mirror: !!f.m, ...extra });

  /** Runs a token list onto `out`, starting from the current turtle. */
  const run = (list: Token[], out: RawSample[], pathNo: number) => {
    let pending: PickupKind[] = [];
    const firstOf = () => out.length;
    for (const tk of list) {
      if (typeof tk !== 'string') {
        // a fork: split, two routes, merge
        const split = PIECES.split;
        const fs = fit(split, 'S', t);
        place(split.model, fs);
        occupied.push({ box: split.box, f: fs, tag: 'split', level: t.y });
        const forkStart = out.length ? out.length - 1 : 0;
        const tL = exitOf(split, 'L', fs), tR = exitOf(split, 'R', fs);
        // main path: the left route; the right route is the fork's own path
        const rawB: RawSample[] = [];
        addLine(out, split, fs, 'S', 'L', 'split', 0.5, 0.5);
        addLine(rawB, split, fs, 'S', 'R', 'split', 0.5, 0.5);
        t = tL;
        run(tk.a, out, pathNo);
        const endA = { ...t };
        t = tR;
        run(tk.b, rawB, 100 + forksRaw.length);
        const endB = { ...t };
        // the merge is a split turned round: its L and R ports take the two routes
        const fm = fitMerge(split, endA, endB);
        if (!fm) problems.push(`fork routes do not meet a merge (${fmt(endA)} / ${fmt(endB)})`);
        else {
          place(split.model, fm);
          occupied.push({ box: split.box, f: fm, tag: 'merge', level: 0 });
          addLine(out, split, fm, 'R', 'S', 'merge', 0.5, 0.5);
          addLine(rawB, split, fm, 'L', 'S', 'merge', 0.5, 0.5);
          t = exitOf(split, 'S', fm);
        }
        forksRaw.push({ fromIdx: forkStart, toIdx: out.length - 1, raw: rawB });
        continue;
      }
      const m = /^(\$|n)$/.exec(tk);
      if (m) { pending.push(tk === '$' ? 'coin' : 'nitro'); continue; }
      const before = firstOf();
      const st = step(tk, out, pathNo);
      if (!st) { problems.push(`unknown token ${tk}`); continue; }
      if (tk === 'START') startAt = before + Math.floor((out.length - before) / 2);
      for (const k of pending) pickupsRaw.push({ kind: k, path: pathNo, at: Math.floor((before + out.length) / 2), lane: 0 });
      pending = [];
    }
  };

  /** One piece. Returns false for an unknown token. */
  const step = (tk: string, out: RawSample[], pathNo: number): boolean => {
    const simple: Record<string, string> = { S: 'straight', A: 'arrow', S2: 'long', G: 'grid', START: 'start', J: 'ramp', B: 'bridge', BM: 'bridgeMid', 'K+': 'skew', 'C-': 'curved' };
    const mirror: Record<string, string> = { 'K-': 'skew', 'C+': 'curved' };
    if (simple[tk] || mirror[tk]) {
      const key = simple[tk] ?? mirror[tk];
      const d = PIECES[key];
      // the skew and S-bend pieces only shift one way: the other way is the piece mirrored
      const f = fit(d, 'S', t, !!mirror[tk]);
      place(d.model, f, key === 'bridge' || key === 'bridgeMid' ? { bridge: true } : {});
      addLine(out, d, f, 'S', 'N', key, 0.5, 0.5);
      occupied.push({ box: d.box, f, tag: key, level: key === 'bridgeMid' ? 1 : t.y });
      t = exitOf(d, 'N', f);
      // a kicker ends in a drop: the road after it is back on the ground
      if (tk === 'J') t.y = 0;
      return true;
    }
    if (tk === 'U' || tk === 'D') {
      const d = PIECES.rampLong;
      if (tk === 'U') {
        const f = fit(d, 'S', t);
        place(d.model, f);
        addLine(out, d, f, 'S', 'N', 'rampUp', 0.5, 0.5);
        occupied.push({ box: d.box, f, tag: 'ramp', level: 0 });
        t = exitOf(d, 'N', f);
      } else {
        const f = fit(d, 'N', t);
        place(d.model, f, { down: true });
        addLine(out, d, f, 'N', 'S', 'rampDown', 0.5, 0.5);
        occupied.push({ box: d.box, f, tag: 'ramp', level: 0 });
        t = exitOf(d, 'S', f);
      }
      return true;
    }
    if (tk === 'W') {
      // one tile of water between two ramps: no piece, just the gap in the centre line
      const d = PIECES.straight;
      const f = fit(d, 'S', t);
      addLine(out, d, f, 'S', 'N', 'water', 0.5, 0.5, Infinity, Infinity, true);
      // the water is at ground level under the gap
      for (let i = out.length - 1; i >= 0 && out[i].kind === 'water'; i--) out[i].y = 0;
      placed.push({ model: '#water', x: f.tx, y: 0, z: f.tz, rot: f.r, mirror: false });
      occupied.push({ box: d.box, f, tag: 'water', level: 0 });
      t = exitOf(d, 'N', f);
      return true;
    }
    if (tk === 'X') {
      const d = PIECES.crossing;
      // the second pass: the turtle stands on a port of a crossing placed before
      for (const f of crossings) {
        for (const [name, opp] of [['S', 'N'], ['N', 'S'], ['W', 'E'], ['E', 'W']]) {
          const e = exitOf(d, name, f);
          if (Math.hypot(e.x - t.x, e.z - t.z) < 1e-3 && Math.abs(wrapA(e.h - (t.h + PI))) < 1e-3) {
            addLine(out, d, f, name, opp, 'crossing', 0.5, 0.5);
            t = exitOf(d, opp, f);
            return true;
          }
        }
      }
      const f = fit(d, 'S', t);
      crossings.push(f);
      place(d.model, f);
      addLine(out, d, f, 'S', 'N', 'crossing', 0.5, 0.5);
      occupied.push({ box: d.box, f, tag: 'crossing', level: 0 });
      t = exitOf(d, 'N', f);
      return true;
    }
    const cm = /^([RL])([23]?)(s?)$/.exec(tk);
    if (cm) {
      const key = cm[2] === '2' ? 'large' : cm[2] === '3' ? 'larger' : 'small';
      const d = PIECES[key];
      const right = cm[1] === 'R';
      const sand = cm[3] === 's';
      // the kit corner turns right from S to E; a left turn drives it from E to S
      const f = right ? fit(d, 'S', t) : fit(d, 'E', t);
      place(d.model, f);
      const deco = CORNER_DECO[key];
      if (sand) {
        place(deco.sand, { ...f, ty: f.ty + 0.003 }, { deco: true });
        place(deco.wall, f, { deco: true });
      } else {
        place(deco.border, f, { deco: true });
      }
      if (deco.borderIn) place(deco.borderIn, f, { deco: true });
      occupied.push({ box: d.box, f, tag: key, level: 0 });
      const outW = sand ? SAND_OUT : 0.5;
      // right turn: the outside is on the left
      if (right) addLine(out, d, f, 'S', 'E', key, outW, 0.5, sand ? 0.5 : Infinity, Infinity);
      else addLine(out, d, f, 'E', 'S', key, 0.5, outW, Infinity, sand ? 0.5 : Infinity);
      t = right ? exitOf(d, 'E', f) : exitOf(d, 'S', f);
      // the corner's outer run-off reaches past the tile: book it for the overlap check
      if (sand || true) {
        const R = CORNER_R[key], ext = sand ? SAND_OUT + 0.05 : 0.71;
        const px = d.box[2], pz = -0.65;
        occupied.push({ box: [px - R - ext, pz - R - ext, px, pz], f, tag: key + '-runoff', level: -1 });
      }
      return true;
    }
    return false;
  };

  run(tokens, mainRaw, 0);

  // ---- closing and overlap checks
  if (Math.hypot(t.x - start.x, t.z - start.z) > 1e-3 || Math.abs(wrapA(t.h - start.h)) > 1e-3 || Math.abs(t.y - start.y) > 1e-3) {
    problems.push(`loop does not close: ends at ${fmt(t)}, started at ${fmt(start)}`);
  }
  checkOverlaps(occupied, problems);

  // ---- to world units, paths with tangents and distances
  const toNodes = (raw: RawSample[], closed: boolean): Path => {
    // drop duplicate points (a piece's first point equals the last one of the piece before)
    const pts: RawSample[] = [];
    for (const r of raw) {
      const last = pts[pts.length - 1];
      if (last && Math.hypot(r.x - last.x, r.z - last.z) < 1e-4) {
        // keep the more permissive walls where two pieces meet
        last.wl = Math.max(last.wl, r.wl); last.wr = Math.max(last.wr, r.wr);
        continue;
      }
      pts.push({ ...r });
    }
    if (closed && pts.length > 1) {
      const a = pts[0], b = pts[pts.length - 1];
      if (Math.hypot(a.x - b.x, a.z - b.z) < 1e-3) pts.pop();
    }
    const nodes: Node[] = pts.map((p) => ({
      x: p.x * TILE, z: p.z * TILE, y: p.y * TILE, tx: 0, tz: 1, s: 0,
      wl: p.wl * TILE, wr: p.wr * TILE, sandL: p.sandL * TILE, sandR: p.sandR * TILE, water: p.water, kind: p.kind, over: 0,
    }));
    let s = 0;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      const nx = nodes[(i + 1) % nodes.length], pv = nodes[(i - 1 + nodes.length) % nodes.length];
      const a = closed || i > 0 ? pv : n, b = closed || i < nodes.length - 1 ? nx : n;
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      n.tx = dx / l; n.tz = dz / l;
      n.s = s;
      if (i < nodes.length - 1 || closed) s += Math.hypot(nx.x - n.x, nx.z - n.z);
    }
    return { nodes, length: s, closed };
  };

  // rotate the main loop so it starts at the start line
  if (startAt < 0) { problems.push('no START piece'); startAt = 0; }
  const main = toNodes(mainRaw, true);
  // map raw indices to node indices (duplicates were dropped): find nodes nearest to the raw points
  const nearestIdx = (path: Path, x: number, z: number): number => {
    let best = 0, bd = Infinity;
    path.nodes.forEach((n, i) => { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = i; } });
    return best;
  };
  const startNode = nearestIdx(main, mainRaw[startAt].x * TILE, mainRaw[startAt].z * TILE);
  const startS = main.nodes[startNode].s;

  const forks: Fork[] = forksRaw.map((fr) => {
    const path = toNodes(fr.raw, false);
    const from = main.nodes[nearestIdx(main, mainRaw[fr.fromIdx].x * TILE, mainRaw[fr.fromIdx].z * TILE)].s;
    const to = main.nodes[nearestIdx(main, mainRaw[fr.toIdx].x * TILE, mainRaw[fr.toIdx].z * TILE)].s;
    return { from, to, path };
  });

  // roads passing under a bridge deck: mark the samples (the camera fades the deck, cars pass under)
  const decks = placed.filter((p) => p.model === 'roadstraightbridgemid');
  for (const path of [main, ...forks.map((f) => f.path)]) {
    for (const n of path.nodes) {
      if (n.y > 0.1) continue;
      for (const dk of decks) {
        const [cx, cz] = apply({ tx: dk.x, tz: dk.z, r: dk.rot, ty: 0, m: dk.mirror }, 0.15, -1.15);
        if (Math.abs(n.x - cx * TILE) < TILE * 0.5 && Math.abs(n.z - cz * TILE) < TILE * 0.5) n.over = (dk.y + 0.383) * TILE;
      }
    }
  }

  // pickups: on the node where the token stood, in a lane
  const pickups: PickupSpot[] = [];
  for (const p of pickupsRaw) {
    const isMain = p.path === 0;
    const raw = isMain ? mainRaw : forksRaw[p.path - 100].raw;
    const r = raw[Math.min(raw.length - 1, p.at)];
    const path = isMain ? main : forks[p.path - 100].path;
    const i = nearestIdx(path, r.x * TILE, r.z * TILE);
    const n = path.nodes[i];
    const sMain = isMain ? n.s : forkToMain(forks[p.path - 100], n.s);
    if (p.kind === 'coin') {
      // a short row of coins along the line
      for (const k of [-1, 0, 1]) {
        const j = Math.max(0, Math.min(path.nodes.length - 1, i + k * 7));
        const m = path.nodes[j];
        pickups.push({ kind: 'coin', x: m.x, z: m.z, y: m.y, s: isMain ? m.s : forkToMain(forks[p.path - 100], m.s) });
      }
    } else pickups.push({ kind: p.kind, x: n.x, z: n.z, y: n.y, s: sMain });
  }

  // occupied cells for the scenery (kit cells around every piece, run-offs included)
  const cells = new Set<string>();
  for (const o of occupied) {
    const [x0, z0, x1, z1] = o.box;
    for (let x = x0 + 0.25; x < x1; x += 0.5) for (let z = z0 + 0.25; z < z1; z += 0.5) {
      const [wx, wz] = apply(o.f, x, z);
      cells.add(`${Math.floor(wx + 0.35)},${Math.floor(wz + 0.65)}`);
    }
  }
  const min = { x: Infinity, z: Infinity }, max = { x: -Infinity, z: -Infinity };
  for (const n of main.nodes) {
    min.x = Math.min(min.x, n.x); min.z = Math.min(min.z, n.z);
    max.x = Math.max(max.x, n.x); max.z = Math.max(max.z, n.z);
  }
  return { def, main, forks, placed, pickups, cells, min, max, startS, problems };
}

/** A fork path distance → main path distance (linear over the forked stretch). */
export function forkToMain(f: Fork, s: number): number {
  return f.from + (s / f.path.length) * (f.to - f.from);
}

/** The merge: a split piece turned round so its L and R ports take the two routes' ends. */
function fitMerge(d: PieceDef, a: Turtle, b: Turtle): Xform | null {
  // turned round, the piece's R port is on the left: it receives route A (travelling into the
  // piece, so the port faces back along a.h), its L port route B
  const L = d.ports.L, R = d.ports.R;
  const r = wrapA(a.h + PI - R.h);
  const [rx, rz] = rot(R.x, R.z, r);
  const f: Xform = { tx: a.x - rx, tz: a.z - rz, r, ty: a.y - R.y };
  const [lx, lz] = apply(f, L.x, L.z);
  if (Math.hypot(lx - b.x, lz - b.z) > 1e-3 || Math.abs(wrapA(b.h - a.h)) > 1e-3) return null;
  return f;
}

const fmt = (t: Turtle) => `(${t.x.toFixed(2)}, ${t.z.toFixed(2)}, ${((t.h * 180) / PI).toFixed(0)}°, y ${t.y})`;

/** Two pieces may share ground only as a crossing driven twice or a bridge deck over a road. */
function checkOverlaps(list: Array<{ box: [number, number, number, number]; f: Xform; tag: string; level: number }>, problems: string[]): void {
  // sample each footprint on a fine grid of points; a point inside two road footprints is an overlap
  const owner = new Map<string, number>();
  list.forEach((o, idx) => {
    if (o.level < 0) return;
    const [x0, z0, x1, z1] = o.box;
    for (let x = x0 + 0.125; x < x1; x += 0.25) for (let z = z0 + 0.125; z < z1; z += 0.25) {
      const [wx, wz] = apply(o.f, x, z);
      const key = `${Math.round(wx * 8)},${Math.round(wz * 8)}`;
      const prev = owner.get(key);
      if (prev !== undefined && prev !== idx) {
        const p = list[prev];
        const pair = [p.tag, o.tag].sort().join('+');
        const ok = pair === 'bridgeMid+straight' || pair === 'bridgeMid+long' || pair === 'arrow+bridgeMid';
        if (!ok) { problems.push(`overlap: ${p.tag} #${prev} and ${o.tag} #${idx} at (${wx.toFixed(2)}, ${wz.toFixed(2)})`); return; }
      }
      owner.set(key, idx);
    }
  });
  // run-offs must not cover another piece's road
  list.forEach((o) => {
    if (o.level >= 0) return;
    const [x0, z0, x1, z1] = o.box;
    for (let x = x0 + 0.125; x < x1; x += 0.25) for (let z = z0 + 0.125; z < z1; z += 0.25) {
      const [wx, wz] = apply(o.f, x, z);
      // only the part of the box outside the corner's own tile ring matters
      const lx = x - o.box[2], lz = z + 0.65;
      const R = Math.hypot(lx, lz);
      const key = `${Math.round(wx * 8)},${Math.round(wz * 8)}`;
      const own = owner.get(key);
      if (own === undefined) continue;
      const ownTag = list[own].tag;
      if (o.tag.startsWith(ownTag) && list[own].f === o.f) continue;
      const rc = o.tag.startsWith('small') ? 0.5 : o.tag.startsWith('larger') ? 2.5 : 1.5;
      if (R > rc + 0.5 && R < rc + (o.box[2] - o.box[0] - rc)) {
        problems.push(`run-off of ${o.tag} covers ${ownTag} at (${wx.toFixed(2)}, ${wz.toFixed(2)})`);
        return;
      }
    }
  });
}

// ---------------------------------------------------------------- plan tokens

type Token = string | { a: Token[]; b: Token[] };

function tokenize(plan: string): Token[] {
  const words = plan.replace(/([{}|])/g, ' $1 ').trim().split(/\s+/);
  let i = 0;
  const list = (stop: string[]): Token[] => {
    const out: Token[] = [];
    while (i < words.length && !stop.includes(words[i])) {
      const w = words[i++];
      if (w === 'F') {
        if (words[i++] !== '{') throw new Error('F needs {');
        const a = list(['|']);
        i++;
        const b = list(['}']);
        i++;
        out.push({ a, b });
      } else out.push(w);
    }
    return out;
  };
  return list([]);
}

// ---------------------------------------------------------------- queries

/** Where a car is on a path: segment index, the point, the lateral offset (positive = left). */
export interface Where {
  i: number;
  /** 0..1 along segment i → i+1. */
  u: number;
  s: number;
  d: number;
  x: number;
  z: number;
  y: number;
}

/**
 * Projects (x, z) on the path near segment `hint` (searching `back` segments behind and `ahead`
 * in front). The left normal of a tangent (tx, tz) is (tz, -tx)… in this game's heading convention
 * the right hand of a car travelling along +h is (-cos h, sin h), so "left" is (−tz, tx)·(-1).
 */
export function locate(path: Path, x: number, z: number, hint: number, back = 12, ahead = 16): Where {
  const ns = path.nodes, n = ns.length;
  let best: Where | null = null, bd = Infinity;
  const segs = path.closed ? n : n - 1;
  for (let k = -back; k <= ahead; k++) {
    let i = hint + k;
    if (path.closed) i = ((i % n) + n) % n;
    else if (i < 0 || i >= segs) continue;
    const a = ns[i], b = ns[(i + 1) % n];
    const ex = b.x - a.x, ez = b.z - a.z, l2 = ex * ex + ez * ez || 1;
    const u = Math.max(0, Math.min(1, ((x - a.x) * ex + (z - a.z) * ez) / l2));
    const px = a.x + ex * u, pz = a.z + ez * u;
    const dd = (x - px) ** 2 + (z - pz) ** 2;
    if (dd < bd) {
      bd = dd;
      const l = Math.sqrt(l2);
      // left normal of the segment direction (ex, ez): the car's left when facing along it
      const lx = ez / l, lz = -ex / l;
      const segLen = i === n - 1 && path.closed ? path.length - a.s : b.s - a.s;
      best = { i, u, s: a.s + segLen * u, d: (x - px) * lx + (z - pz) * lz, x: px, z: pz, y: a.y + (b.y - a.y) * u };
    }
  }
  // an open path (a fork) searched from past its last segment: look at the last one
  if (!best && !path.closed && (hint + ahead >= segs || hint - back < 0)) {
    const h = Math.max(0, Math.min(segs - 1, hint));
    if (h !== hint || back !== 0 || ahead !== 0) return locate(path, x, z, h, 0, 0);
  }
  return best!;
}

/** Full search (spawning, respawning). */
export function locateAll(path: Path, x: number, z: number): Where {
  let best: Where | null = null;
  for (let h = 0; h < path.nodes.length; h += 20) {
    const w = locate(path, x, z, h, 0, 20);
    if (!best || (w.x - x) ** 2 + (w.z - z) ** 2 < (best.x - x) ** 2 + (best.z - z) ** 2) best = w;
  }
  return best!;
}

/** The node at distance s along a path (wrapping on closed paths). */
export function nodeAt(path: Path, s: number): { i: number; u: number } {
  const L = path.length;
  if (path.closed) s = ((s % L) + L) % L;
  else s = Math.max(0, Math.min(L, s));
  const ns = path.nodes;
  // binary search on s
  let lo = 0, hi = ns.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (ns[mid].s <= s) lo = mid; else hi = mid - 1;
  }
  const a = ns[lo], b = ns[(lo + 1) % ns.length];
  const segLen = lo === ns.length - 1 ? (path.closed ? L - a.s : 1) : b.s - a.s;
  return { i: lo, u: segLen > 0 ? Math.min(1, (s - a.s) / segLen) : 0 };
}

/** A point at distance s, offset `d` to the left (world units). */
export function pointAt(path: Path, s: number, d = 0): { x: number; z: number; y: number; tx: number; tz: number } {
  const { i, u } = nodeAt(path, s);
  const ns = path.nodes, a = ns[i], b = ns[(i + 1) % ns.length];
  let tx = a.tx + (b.tx - a.tx) * u, tz = a.tz + (b.tz - a.tz) * u;
  const l = Math.hypot(tx, tz) || 1;
  tx /= l; tz /= l;
  const x = a.x + (b.x - a.x) * u, z = a.z + (b.z - a.z) * u;
  return { x: x + tz * d, z: z - tx * d, y: a.y + (b.y - a.y) * u, tx, tz };
}
