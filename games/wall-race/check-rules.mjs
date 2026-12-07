// Wall Race rules and AI checks (a dev tool, not bundled): every pawn-move case (steps, the
// face-to-face jump, the diagonal side steps behind a wall, at the board's edge and behind a second
// pawn), wall overlap and crossing, the board's edge, the path rule for two and four players,
// passing, winning, undo, then random games (invariants) and AI matches (legal moves only, speed,
// no back-and-forth loops, Normal beating Easy).
// Run: npx tsx games/wall-race/check-rules.mjs [--quick]
import { Game, PASS, SQ, MAX_PLIES, sqOf, sqX, sqY, wallMove, isWallMove } from './rules.ts';
import { chooseMove, pathStep } from './ai.ts';

const quick = process.argv.includes('--quick');
let failed = 0, passed = 0;
const ok = (cond, name) => {
  if (cond) passed++;
  else { failed++; console.log('FAIL', name); }
};
const sq = (x, y) => sqOf(x, y);
const H = (x, y) => wallMove(x, y, 0);
const V = (x, y) => wallMove(x, y, 1);
const set = (a, b) => JSON.stringify([...a].sort((x, y) => x - y)) === JSON.stringify([...b].sort((x, y) => x - y));
const name = (s) => `(${sqX(s)},${sqY(s)})`;
/** A game with pawns at the given squares (player order) and walls placed directly. */
function setup(players, pos, walls = [], turn = 0) {
  const g = new Game(players, turn);
  g.pos = pos.slice();
  for (const m of walls) {
    const p = g.turn;
    g.walls[p] = 99;
    if (g.wallCheck(m, p) !== 'ok') throw new Error('setup wall rejected: ' + m + ' ' + g.wallCheck(m, p));
    g.play(m);
    g.turn = p;
    g.walls[p] = players === 4 ? 5 : 10;
    g.hist.length = 0;
    g.ply = 0;
  }
  g.turn = turn;
  return g;
}
const moves = (g, p) => g.pawnMoves(p);

// ---------------------------------------------------------------- start
{
  const g = new Game(2);
  ok(g.pos[0] === sq(4, 8) && g.pos[1] === sq(4, 0), '2p: pawns start at the centre of their own edges');
  ok(g.walls[0] === 10 && g.walls[1] === 10, '2p: 10 walls each');
  ok(set(moves(g, 0), [sq(4, 7), sq(3, 8), sq(5, 8)]), '2p: opening steps of the bottom pawn');
  ok(g.dist(0) === 8 && g.dist(1) === 8, '2p: 8 steps to the goal at the start');
  const f = new Game(4);
  ok(f.pos.join() === [sq(4, 8), sq(0, 4), sq(4, 0), sq(8, 4)].join(), '4p: pawns at the centre of all four edges');
  ok(f.walls.every((w) => w === 5), '4p: 5 walls each');
  ok([0, 1, 2, 3].every((i) => f.dist(i) === 8), '4p: every pawn is 8 steps from the opposite edge');
  ok(set(moves(f, 1), [sq(1, 4), sq(0, 3), sq(0, 5)]), '4p: the left pawn cannot step off the board');
  f.play(sq(4, 7)); ok(f.turn === 1, '4p: play passes clockwise (bottom -> left)');
  f.play(sq(1, 4)); ok(f.turn === 2, '4p: left -> top');
  f.play(sq(4, 1)); ok(f.turn === 3, '4p: top -> right');
  f.play(sq(7, 4)); ok(f.turn === 0, '4p: right -> bottom');
}

// ---------------------------------------------------------------- steps and walls
{
  const g = setup(2, [sq(4, 6), sq(0, 0)], [H(3, 5)]);
  ok(set(moves(g, 0), [sq(3, 6), sq(5, 6), sq(4, 7)]), 'a wall in front stops the step up');
  const g2 = setup(2, [sq(4, 6), sq(0, 0)], [V(4, 5)]);
  ok(set(moves(g2, 0), [sq(3, 6), sq(4, 5), sq(4, 7)]), 'a wall at the side stops the step right');
  const g3 = setup(2, [sq(4, 6), sq(0, 0)], [V(3, 6)]);
  ok(set(moves(g3, 0), [sq(4, 5), sq(5, 6), sq(4, 7)]), 'a wall covers both squares it spans (lower half of a vertical wall)');
  const g4 = setup(2, [sq(0, 8), sq(8, 0)]);
  ok(set(moves(g4, 0), [sq(0, 7), sq(1, 8)]), 'corner: only two steps, never off the board');
}

// ---------------------------------------------------------------- jumps
{
  // straight jump
  const g = setup(2, [sq(4, 5), sq(4, 4)]);
  ok(set(moves(g, 0), [sq(4, 3), sq(3, 5), sq(5, 5), sq(4, 6)]), 'face to face: straight jump over the pawn');
  ok(!moves(g, 0).includes(sq(4, 4)), 'never onto another pawn');
  // jump in every direction
  const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (const [dx, dy] of dirs) {
    const j = setup(2, [sq(4, 4), sq(4 + dx, 4 + dy)]);
    ok(moves(j, 0).includes(sq(4 + 2 * dx, 4 + 2 * dy)), `straight jump works ${dx},${dy}`);
  }
  // wall behind the other pawn -> diagonals
  const w = setup(2, [sq(4, 5), sq(4, 4)], [H(3, 3)]);
  ok(set(moves(w, 0), [sq(3, 4), sq(5, 4), sq(3, 5), sq(5, 5), sq(4, 6)]), 'wall behind: diagonal steps to both sides');
  ok(!moves(w, 0).includes(sq(4, 3)), 'wall behind: no straight jump');
  // wall behind and a wall at one side
  const w2 = setup(2, [sq(4, 5), sq(4, 4)], [H(3, 3), V(4, 3)]);
  ok(set(moves(w2, 0), [sq(3, 4), sq(3, 5), sq(5, 5), sq(4, 6)]), 'wall behind + wall on the right side: only the left diagonal');
  const w3 = setup(2, [sq(4, 5), sq(4, 4)], [H(3, 3), V(4, 3), V(3, 4)]);
  ok(set(moves(w3, 0), [sq(5, 5), sq(4, 6)]), 'walls behind and on both sides: no jump at all');
  // a wall between the two pawns: they are not face to face
  const w4 = setup(2, [sq(4, 5), sq(4, 4)], [H(3, 4)]);
  ok(set(moves(w4, 0), [sq(3, 5), sq(5, 5), sq(4, 6)]), 'a wall between the pawns: no jump, no step');
  // the board's edge behind the other pawn -> diagonals (here onto the goal row)
  const e = setup(2, [sq(4, 1), sq(4, 0)]);
  ok(set(moves(e, 0), [sq(3, 0), sq(5, 0), sq(3, 1), sq(5, 1), sq(4, 2)]), 'edge behind: diagonal steps');
  const c = setup(2, [sq(0, 1), sq(0, 0)]);
  ok(set(moves(c, 0), [sq(1, 0), sq(1, 1), sq(0, 2)]), 'edge behind in the corner: the one diagonal on the board');
  const side = setup(2, [sq(1, 4), sq(0, 4)]);
  ok(set(moves(side, 0), [sq(0, 3), sq(0, 5), sq(1, 3), sq(1, 5), sq(2, 4)]), 'side edge behind: diagonals up and down');
  // horizontal face to face with a wall behind
  const hz = setup(2, [sq(3, 4), sq(4, 4)], [V(4, 3)]);
  ok(set(moves(hz, 0), [sq(4, 3), sq(4, 5), sq(2, 4), sq(3, 3), sq(3, 5)]), 'sideways face to face, wall behind: diagonals up and down');
  // the jumped player's own moves mirror it
  const back = setup(2, [sq(4, 5), sq(4, 4)], [], 1);
  ok(moves(back, 1).includes(sq(4, 6)), 'the other pawn can jump back the same way');
}

// ---------------------------------------------------------------- four players: two pawns
{
  // three pawns in a line: no jumping over two, so the side steps open instead
  const g = setup(4, [sq(4, 6), sq(4, 5), sq(4, 4), sq(8, 8)]);
  const m = moves(g, 0);
  ok(!m.includes(sq(4, 4)) && !m.includes(sq(4, 3)), '4p: never over two pawns');
  ok(set(m, [sq(3, 5), sq(5, 5), sq(3, 6), sq(5, 6), sq(4, 7)]), '4p: a pawn behind the pawn blocks the jump like a wall: diagonals');
  // diagonal onto a pawn is not allowed
  const d = setup(4, [sq(4, 6), sq(4, 5), sq(4, 4), sq(5, 5)]);
  ok(set(moves(d, 0), [sq(3, 5), sq(3, 6), sq(5, 6), sq(4, 7)]), '4p: the diagonal onto a third pawn is closed (no second jump)');
  // diagonal target reachable via two neighbours is listed once
  const two = setup(4, [sq(4, 4), sq(4, 3), sq(5, 4), sq(0, 0)], [H(3, 2), V(5, 3)]);
  const tm = moves(two, 0);
  ok(tm.filter((s) => s === sq(5, 3)).length === 1, '4p: a diagonal reached past two neighbours is listed once');
  ok(set(tm, [sq(3, 3), sq(5, 3), sq(5, 5), sq(3, 4), sq(4, 5)]), '4p: pawns on two sides, walls behind both');
  // two pawns at different sides, straight jumps both ways
  const s2 = setup(4, [sq(4, 4), sq(3, 4), sq(5, 4), sq(0, 0)]);
  ok(set(moves(s2, 0), [sq(2, 4), sq(6, 4), sq(4, 3), sq(4, 5)]), '4p: jumps over neighbours on both sides');
  // edge + pawn: diagonal at the edge only one way
  const ce = setup(4, [sq(1, 8), sq(0, 8), sq(8, 0), sq(7, 0)]);
  ok(set(moves(ce, 0), [sq(0, 7), sq(1, 7), sq(2, 8)]), '4p: pawn against the corner: one diagonal');
  // no moves at all -> pass (only without walls); with walls in hand a wall must be placed
  const box = setup(4, [sq(4, 8), sq(3, 8), sq(6, 8), sq(5, 8)], [H(3, 7), H(5, 7), V(2, 7)]);
  ok(moves(box, 0).length === 0, '4p: a pawn hemmed in by walls and pawns has no pawn move');
  ok(box.dist(0) < 99, '4p: ... but still a path (pawns never cut a path)');
  ok(!box.mustPass() && !box.isLegal(PASS), '4p: with walls in hand it must place a wall, no pass');
  box.walls[0] = 0;
  ok(box.mustPass() && box.isLegal(PASS) && box.legalMoves().length === 0, '4p: with no walls left the hemmed-in pawn passes');
  box.play(PASS);
  ok(box.turn === 1 && box.pos[0] === sq(4, 8), '4p: a pass hands the turn on');
  box.undo();
  ok(box.turn === 0, '4p: a pass can be undone');
}

// ---------------------------------------------------------------- wall fit: overlap, crossing, edge
{
  const g = setup(2, [sq(4, 8), sq(4, 0)], [H(3, 3)]);
  ok(g.wallCheck(H(3, 3)) === 'overlap', 'same wall again: overlap');
  ok(g.wallCheck(H(2, 3)) === 'overlap', 'half over it from the left: overlap');
  ok(g.wallCheck(H(4, 3)) === 'overlap', 'half over it from the right: overlap');
  ok(g.wallCheck(H(5, 3)) === 'ok', 'end to end in the same groove: fine');
  ok(g.wallCheck(H(1, 3)) === 'ok', 'end to end on the other side: fine');
  ok(g.wallCheck(V(3, 3)) === 'cross', 'crossing at the same midpoint: not allowed');
  ok(g.wallCheck(V(3, 2)) === 'ok', 'a T against its middle from above: fine');
  ok(g.wallCheck(V(3, 4)) === 'ok', 'a T against its middle from below: fine');
  ok(g.wallCheck(V(2, 3)) === 'ok', 'a vertical wall through its left end groove: fine');
  ok(g.wallCheck(H(3, 2)) === 'ok' && g.wallCheck(H(3, 4)) === 'ok', 'parallel in the next groove: fine');
  const v = setup(2, [sq(4, 8), sq(4, 0)], [V(5, 4)]);
  ok(v.wallCheck(V(5, 3)) === 'overlap' && v.wallCheck(V(5, 5)) === 'overlap' && v.wallCheck(V(5, 4)) === 'overlap', 'vertical overlaps');
  ok(v.wallCheck(V(5, 2)) === 'ok' && v.wallCheck(V(5, 6)) === 'ok', 'vertical end to end: fine');
  ok(v.wallCheck(H(5, 4)) === 'cross', 'horizontal across a vertical: crossing');
  // the edge of the board
  ok(g.wallCheck(H(0, 0)) === 'ok' && g.wallCheck(V(7, 7)) === 'ok' && g.wallCheck(H(7, 0)) === 'ok', 'walls at the board edge fit');
  ok(g.wallCheck(SQ + 128) === 'bounds' && g.wallCheck(SQ - 1) === 'bounds' && g.wallCheck(500) === 'bounds' && g.wallCheck(1.5 + SQ) === 'bounds', 'off-board wall codes: bounds');
  ok(!g.isLegal(-5) && !g.isLegal(81 + 128) && !g.isLegal(sq(0, 0)) && !g.isLegal(NaN), 'garbage moves are not legal');
  // the encoding round-trips
  let rt = true;
  for (let m = SQ; m < SQ + 128; m++) { const w = wallMove(...Object.values({ x: (m - SQ) % 64 % 8, y: Math.floor((m - SQ) % 64 / 8), o: m - SQ >= 64 ? 1 : 0 })); if (w !== m) rt = false; }
  ok(rt, 'wall codes round-trip');
  // no walls left
  const n = new Game(2);
  n.walls[0] = 0;
  ok(n.wallCheck(H(3, 3)) === 'none' && n.legalMoves().every((m) => !isWallMove(m)), 'no walls left: only pawn moves');
  // a wall placed counts down
  const c = new Game(2);
  c.play(H(0, 0));
  ok(c.walls[0] === 9 && c.placed.length === 1 && c.turn === 1, 'placing a wall uses one and passes the turn');
  // 20 walls in a 2p game: each placement legal, then none left
  const full = new Game(2);
  let placed = 0;
  for (let y = 0; y < 8 && placed < 20; y += 2) for (let x = 0; x < 8 && placed < 20; x += 2) {
    const m = wallMove(x, y, 1);
    if (full.wallCheck(m) === 'ok') { full.play(m); placed++; }
  }
  ok(full.walls[0] + full.walls[1] === 20 - placed, 'the wall counts follow the walls placed');
}

// ---------------------------------------------------------------- the path rule
{
  // two players: a fence along the groove between rows 3 and 4, open only at column 0
  const g = setup(2, [sq(4, 8), sq(4, 0)], [H(1, 3), H(3, 3), H(5, 3), H(7, 3), V(0, 3)]);
  ok(g.dist(0) < 99 && g.dist(1) < 99, '2p: the fence leaves a gap');
  ok(g.wallCheck(H(0, 4)) === 'block', '2p: closing the last gap would cut both paths: block');
  g.turn = 1;
  ok(g.wallCheck(H(0, 4), 1) === 'block', '2p: the same for the other player');
  // a wall that cuts only the player placing it is just as illegal
  const self = setup(2, [sq(0, 8), sq(8, 0)], [V(0, 7)]);
  ok(self.dist(0) === 8, 'own corner: the pawn can still walk up column 0');
  ok(self.wallCheck(H(0, 6), 0) === 'block', 'a wall that cuts the placer\'s own path is a block');
  self.turn = 1;
  ok(self.wallCheck(H(0, 6), 1) === 'block', '... and the same wall from the opponent cuts the opponent: block');
  ok(self.wallCheck(H(0, 5), 1) === 'ok', 'a box with one exit left is fine');
  // pawns never count for the path rule
  const pawnsOnly = setup(2, [sq(4, 8), sq(0, 3)], [H(1, 3), H(3, 3), H(5, 3), H(7, 3)]);
  ok(pawnsOnly.wallCheck(V(0, 2)) === 'ok', 'a pawn standing in the only gap does not count as a block');
  // four players: a box round the right pawn's start cuts only that player
  const walls = [H(7, 2), H(7, 4)];
  const f = setup(4, [sq(4, 8), sq(0, 4), sq(4, 0), sq(8, 4)], walls);
  ok(f.wallCheck(V(7, 3)) === 'block', '4p: a wall that cuts any one player (here the right pawn) is a block');
  const two = setup(2, [sq(4, 8), sq(4, 0)], walls);
  ok(two.wallCheck(V(7, 3)) === 'ok', '2p: the same wall is fine with nobody inside');
  // 4p: the left pawn's goal column is still reachable inside that box
  const f2 = setup(4, [sq(4, 8), sq(0, 4), sq(4, 0), sq(3, 0)], walls);
  ok(f2.wallCheck(V(7, 3)) === 'ok', '4p: a box on the right column does not cut the left pawn (other goal squares stay open)');
  // 4p: the block applies to the player placing it too (player 1 boxes itself in)
  const f3 = setup(4, [sq(4, 8), sq(0, 4), sq(4, 0), sq(8, 4)], [V(0, 3), H(0, 2)], 1);
  ok(f3.wallCheck(H(0, 4), 1) === 'block', '4p: a wall that cuts the placer\'s own path is a block');
  // the reason order: overlap before block
  ok(g.wallCheck(H(0, 3)) === 'overlap', 'an overlapping wall reports overlap, not block');
}

// ---------------------------------------------------------------- winning, undo, limits
{
  const g = setup(2, [sq(4, 1), sq(8, 8)]);
  ok(!g.over, 'not over yet');
  g.play(sq(4, 0));
  ok(g.winner === 0 && g.over && !g.isLegal(sq(4, 1)), 'reaching the far row wins and ends the game');
  g.undo();
  ok(g.winner === -1 && g.pos[0] === sq(4, 1) && g.turn === 0, 'undo takes the winning step back');
  const j = setup(2, [sq(4, 1), sq(4, 0)]);
  j.play(sq(5, 0));
  ok(j.winner === 0, 'a diagonal side step onto the goal row wins');
  const f = setup(4, [sq(4, 8), sq(7, 3), sq(4, 0), sq(8, 8)], [], 1);
  f.play(sq(8, 3));
  ok(f.winner === 1, '4p: the left pawn wins on the right column');
  const r = setup(4, [sq(4, 8), sq(7, 3), sq(4, 0), sq(1, 6)], [], 3);
  r.play(sq(0, 6));
  ok(r.winner === 3, '4p: the right pawn wins on the left column');
  // opponent's goal line does not count
  const other = setup(2, [sq(4, 7), sq(0, 0)]);
  other.play(sq(4, 8));
  ok(other.winner === -1, 'stepping onto your own start row is not a win');
  // undo restores walls and counts
  const u = new Game(2);
  u.play(H(3, 3)); u.play(V(4, 4)); u.play(sq(4, 7));
  u.undo(); u.undo(); u.undo();
  ok(u.placed.length === 0 && u.walls[0] === 10 && u.walls[1] === 10 && u.h.every((x) => !x) && u.v.every((x) => !x) && u.bS.every((x) => !x) && u.bE.every((x) => !x) && u.turn === 0 && u.ply === 0, 'undo restores the board');
  const d = new Game(2);
  d.ply = MAX_PLIES;
  ok(d.drawn && d.over, 'the move limit ends a game level');
  // snapshot round trip
  const s = new Game(4);
  s.play(H(2, 2)); s.play(sq(1, 4)); s.play(V(5, 5));
  const c = Game.from(s.snapshot());
  ok(JSON.stringify(c.snapshot()) === JSON.stringify(s.snapshot()) && c.bS.join() === s.bS.join() && c.bE.join() === s.bE.join(), 'snapshot round trip');
}

// ---------------------------------------------------------------- the path hint
{
  const g = new Game(2);
  const p = g.path(0);
  ok(p.length === 8 && p[7] === sq(4, 0), 'path: straight up from the start');
  g.play(H(3, 3)); g.play(H(5, 3));
  const p2 = g.path(0);
  ok(p2.length === g.dist(0) && sqY(p2[p2.length - 1]) === 0, 'path length equals the distance and ends on the goal');
}

// ---------------------------------------------------------------- random games: invariants
{
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  let games = 0, bad = 0, wallsPlaced = 0, maxBranch = 0;
  for (let i = 0; i < (quick ? 30 : 160); i++) {
    const players = i % 3 === 0 ? 4 : 2;
    const g = new Game(players, i % players);
    const start = JSON.stringify(g.snapshot());
    while (!g.over) {
      const ms = g.legalMoves();
      maxBranch = Math.max(maxBranch, ms.length);
      let m;
      if (!ms.length) { if (!g.mustPass()) { bad++; break; } m = PASS; }
      else m = rnd() < 0.35 && ms.some(isWallMove) ? ms.filter(isWallMove)[Math.floor(rnd() * ms.filter(isWallMove).length)] : ms[Math.floor(rnd() * ms.length)];
      if (!g.isLegal(m)) { bad++; break; }
      g.play(m);
      if (isWallMove(m)) wallsPlaced++;
      for (let p = 0; p < g.players; p++) if (g.dist(p) >= 99) bad++;
      if (g.walls.some((w) => w < 0)) bad++;
    }
    // undo the whole game
    while (g.hist.length) g.undo();
    if (JSON.stringify({ ...g.snapshot(), trail: [] }) !== JSON.stringify({ ...JSON.parse(start), trail: [] }) || g.bS.some((x) => x) || g.bE.some((x) => x)) bad++;
    games++;
  }
  ok(bad === 0, `random games keep every path open, never go below zero walls and undo cleanly (${games} games, ${wallsPlaced} walls)`);
  console.log(`  random: ${games} games, ${wallsPlaced} walls placed, at most ${maxBranch} legal moves in a position`);
}

// ---------------------------------------------------------------- AI
function match(players, levels, first, seed, budget = 900) {
  const g = new Game(players, first);
  let maxMs = 0, total = 0, n = 0, illegal = 0, shuffles = 0, depthSum = 0, depthN = 0;
  while (!g.over) {
    const p = g.turn;
    const r = chooseMove(g, levels[p], budget, seed + g.ply * 7);
    maxMs = Math.max(maxMs, r.ms); total += r.ms; n++;
    if (levels[p] === 'normal' && players === 2) { depthSum += r.depth; depthN++; }
    if (!g.isLegal(r.move)) { illegal++; g.play(pathStep(g)); continue; }
    // back and forth: the pawn returns to where it was two of its own moves ago, and is no closer
    const before = g.dist(p);
    const trail = g.trail[p];
    if (!isWallMove(r.move) && r.move !== PASS && trail.length >= 2 && trail[trail.length - 2] === r.move && g.dist(p, r.move) >= before) shuffles++;
    g.play(r.move);
  }
  return { winner: g.winner, plies: g.ply, maxMs, avgMs: total / Math.max(1, n), illegal, shuffles, walls: g.placed.length, depth: depthN ? depthSum / depthN : 0, drawn: g.drawn };
}

{
  const rounds = quick ? 4 : 12;
  let normalWins = 0, illegal = 0, shuffles = 0, maxMs = 0, longest = 0, draws = 0, avg = 0, depth = 0;
  for (let i = 0; i < rounds; i++) {
    const normalSeat = i % 2;
    const lv = normalSeat === 0 ? ['normal', 'easy'] : ['easy', 'normal'];
    const r = match(2, lv, i % 2, 1000 + i * 31);
    if (r.winner === normalSeat) normalWins++;
    illegal += r.illegal; shuffles += r.shuffles; maxMs = Math.max(maxMs, r.maxMs); longest = Math.max(longest, r.plies); avg += r.avgMs; depth += r.depth;
    if (r.drawn) draws++;
  }
  console.log(`  2p Normal vs Easy: Normal won ${normalWins}/${rounds}, longest ${longest} plies, slowest move ${maxMs} ms, average ${(avg / rounds).toFixed(1)} ms, Normal depth ${(depth / rounds).toFixed(2)}, ${shuffles} back-and-forth moves, ${draws} draws`);
  ok(illegal === 0, 'AI: only legal moves (2p)');
  ok(normalWins >= Math.ceil(rounds * 0.75), 'AI: Normal beats Easy most of the time');
  ok(draws === 0 && longest < MAX_PLIES, 'AI: every 2p game finishes');
  ok(shuffles <= rounds, 'AI: (almost) no back-and-forth moves');
  ok(maxMs < 2500, 'AI: no 2p move takes long (node; the game runs it in a worker with a 900 ms budget)');
  // Normal vs Normal finishes
  const nn = match(2, ['normal', 'normal'], 0, 77);
  console.log(`  2p Normal vs Normal: winner ${nn.winner}, ${nn.plies} plies, ${nn.walls} walls, slowest ${nn.maxMs} ms, ${nn.shuffles} back-and-forth`);
  ok(nn.illegal === 0 && !nn.drawn, 'AI: Normal vs Normal ends with a winner');
  // four players
  let fIllegal = 0, fLongest = 0, fMax = 0, fDraws = 0, fShuffles = 0;
  const wins = [0, 0, 0, 0];
  for (let i = 0; i < (quick ? 4 : 12); i++) {
    const r = match(4, i % 2 ? ['normal', 'normal', 'normal', 'normal'] : ['easy', 'normal', 'easy', 'normal'], i % 4, 500 + i);
    fIllegal += r.illegal; fLongest = Math.max(fLongest, r.plies); fMax = Math.max(fMax, r.maxMs); fShuffles += r.shuffles;
    if (r.drawn) fDraws++; else wins[r.winner]++;
  }
  console.log(`  4p CPU games: wins by seat ${wins.join('/')}, longest ${fLongest} plies, slowest move ${fMax} ms, ${fShuffles} back-and-forth, ${fDraws} draws`);
  ok(fIllegal === 0, 'AI: only legal moves (4p)');
  ok(fDraws === 0, 'AI: every 4p game finishes');
  ok(fMax < 300, 'AI: 4p moves are quick');
  // the AI walls a player about to win
  const g = setup(2, [sq(4, 1), sq(4, 4)], [], 1);
  const r = chooseMove(g, 'normal', 900, 3);
  ok(isWallMove(r.move), 'AI: walls a player one step from the goal');
  // the AI takes a winning step
  const w = setup(2, [sq(0, 0), sq(4, 7)], [], 1);
  ok(chooseMove(w, 'normal').move === sq(4, 8) && chooseMove(w, 'easy').move === sq(4, 8), 'AI: takes the winning step');
  // a 4p CPU blocks the human who is about to win
  const f = setup(4, [sq(4, 1), sq(1, 4), sq(4, 6), sq(7, 4)], [], 1);
  const fm = chooseMove(f, 'normal');
  ok(isWallMove(fm.move), '4p AI: walls the leader one step from the goal');
}

console.log(`${failed ? 'FAIL' : 'PASS'}  wall-race rules: ${passed} checks passed${failed ? `, ${failed} failed` : ''}`);
process.exit(failed ? 1 : 0);
