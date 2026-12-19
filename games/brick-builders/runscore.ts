// Brick Builders: a run's score is earned once: within one run each race counts once, at the player's best
// result for it, so a replay adds only what beats that best (and nothing while it is still behind).
// Pure, no Phaser: the play scene feeds it the race's points and adds what it returns.

export class RunScore {
  private best = new Map<number, number>();
  private stage = 0;
  private prev = 0;
  private earned = 0;
  private done = new Set<number>();

  /** A new run: nothing counted yet. */
  reset(): void { this.best.clear(); this.done.clear(); this.stage = 0; this.prev = 0; this.earned = 0; }

  /** Race `n` starts: what it already counted in this run stays counted. */
  begin(n: number): void {
    this.stage = n;
    this.prev = this.best.get(n) ?? 0;
    this.earned = 0;
  }

  /** Points earned in the current race; returns how many of them the run's score gains now. */
  add(points: number): number {
    if (points <= 0) return 0;
    const before = Math.max(this.earned, this.prev);
    this.earned += points;
    const after = Math.max(this.earned, this.prev);
    this.best.set(this.stage, after);
    return after - before;
  }

  /** What the current race has added to the run's score so far. */
  get gained(): number { return Math.max(0, this.earned - this.prev); }

  /** The race was already counted earlier in this run (its points only count above that best). */
  get replay(): boolean { return this.prev > 0; }

  /** The sum the run's score is made of: every race once, at its best. */
  get total(): number { let s = 0; for (const v of this.best.values()) s += v; return s; }

  /** The current race was cleared in this run. */
  clear(): void { this.done.add(this.stage); }

  /** What a saved run keeps: each race's best and the cleared races. */
  save(): { best: [number, number][]; done: number[] } { return { best: [...this.best], done: [...this.done] }; }

  /** Picks a saved run up again. */
  restore(s: { best?: [number, number][]; done?: number[] }): void {
    this.reset();
    for (const [n, v] of s.best ?? []) if (Number.isFinite(n) && Number.isFinite(v) && v >= 0) this.best.set(n, v);
    for (const n of s.done ?? []) if (Number.isFinite(n)) this.done.add(n);
  }

  /** Race `n` was cleared in this run. */
  cleared(n: number): boolean { return this.done.has(n); }

  /** Races 1..`count` were all cleared in this run (the whole campaign in one run: the only victory). */
  clearedAll(count: number): boolean {
    for (let n = 1; n <= count; n++) if (!this.done.has(n)) return false;
    return true;
  }
}
