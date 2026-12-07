// Runs the Wall Race AI off the main thread, so the garden keeps animating while a computer
// player thinks (the two-player search can take a few hundred milliseconds on an old phone).
import { Game, type Snapshot } from './rules';
import { chooseMove, type Level } from './ai';

interface Req { id: number; snap: Snapshot; level: Level; budget: number; seed: number }

self.onmessage = (e: MessageEvent<Req>) => {
  const d = e.data;
  const r = chooseMove(Game.from(d.snap), d.level, d.budget, d.seed);
  self.postMessage({ id: d.id, r: r.move });
};
