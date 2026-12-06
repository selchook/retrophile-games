// Runs the rival's Monte Carlo search off the main thread, so every level gets its whole budget
// (Grandmaster 1.5 s) while the board keeps animating; the frame-sliced search on the main thread
// could only reach about 680 ms within its wall-time cap, which flattened the top of the ladder.
import { Mcts, type State } from './rules';

interface Req { id: number; cells: number[]; macro: number[]; next: number; turn: 1 | 2; ms: number }

self.onmessage = (e: MessageEvent<Req>) => {
  const d = e.data;
  const s: State = { cells: Int8Array.from(d.cells), macro: Int8Array.from(d.macro), next: d.next, turn: d.turn, winner: 0 };
  const search = new Mcts(s);
  search.run(d.ms);
  self.postMessage({ id: d.id, r: search.best() });
};
