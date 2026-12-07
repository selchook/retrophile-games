// Asks the AI worker for a move. Falls back to thinking on the main thread (with a smaller time
// budget) when workers are unavailable, fail to load or do not answer in time.
import { Game, type Snapshot, type Move } from './rules';
import { chooseMove, type Level } from './ai';

let worker: Worker | null = null;
let broken = false;
let seq = 0;
const waiting = new Map<number, { done: (m: Move) => void; local: () => Move; timer: number }>();

function getWorker(): Worker | null {
  if (worker || broken || typeof Worker === 'undefined') return worker;
  try {
    const w = new Worker(new URL('./ai-worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = (e: MessageEvent<{ id: number; r: Move }>) => {
      const job = waiting.get(e.data.id);
      if (!job) return;
      waiting.delete(e.data.id);
      clearTimeout(job.timer);
      job.done(e.data.r);
    };
    w.onerror = (e) => {
      e.preventDefault();
      broken = true;
      w.terminate();
      if (worker === w) worker = null;
      for (const [id, job] of waiting) { waiting.delete(id); clearTimeout(job.timer); job.done(job.local()); }
    };
    worker = w;
  } catch {
    broken = true;
  }
  return worker;
}

/** The computer's move for the player on turn in `snap` (resolves once; never rejects). */
export function think(snap: Snapshot, level: Level, seed: number, budget = 900): Promise<Move> {
  const local = () => chooseMove(Game.from(snap), level, 250, seed).move;
  const w = getWorker();
  if (!w) return new Promise((resolve) => setTimeout(() => resolve(local()), 0));
  return new Promise((resolve) => {
    const id = ++seq;
    const timer = window.setTimeout(() => {
      const job = waiting.get(id);
      if (!job) return;
      waiting.delete(id);
      job.done(job.local());
    }, budget + 2500);
    waiting.set(id, { done: resolve, local, timer });
    w.postMessage({ id, snap, level, budget, seed });
  });
}
