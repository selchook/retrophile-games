// Purple Sector: keeps the game quick on a slow device. The time between frames is watched; when half
// of the last ones took too long the picture gives something up: first a part of its pixels, then the
// sun's shadows (the soft patches under the cars stay) and more pixels. The step is kept for the visit.

/** What each step draws: a share of the full resolution, the sun's shadows, the finest car models further out. */
export const STEPS = [
  { scale: 1, shadows: true, fine: true },
  { scale: 0.78, shadows: true, fine: true },
  { scale: 0.64, shadows: false, fine: false },
  { scale: 0.5, shadows: false, fine: false },
] as const;

/** Slower than this (ms a frame) is too slow; phones that hold every game at 30 a second stay above it. */
const SLOW = 38, QUICK = 18.5;
// the menu's still is captured at full quality, however slow the machine that does it is
let level = 0, fixed = new URLSearchParams(location.search).has('menubackdrop'), ups = 0;

export const step = (): number => level;
/** Holds a step whatever the frames say (store art, tests). */
export function hold(l: number): void { level = l; fixed = true; }

export class Pace {
  private last = 0; private skip = 3; private gaps: number[] = []; private sum = 0;
  /** Once per drawn frame; true when the step has changed. */
  frame(now = performance.now()): boolean {
    const gap = now - this.last; this.last = now; if (fixed || document.hidden) return false;
    if (this.skip > 0) { this.skip--; return false; } // a new circuit's first frames build its shaders
    this.gaps.push(gap); this.sum += gap; const n = this.gaps.length;
    if (n < 4 || (n < 40 && this.sum < 2400)) return false;
    const mid = this.gaps.sort((a, b) => a - b)[n >> 1]; this.gaps = []; this.sum = 0; const old = level;
    if (mid > SLOW) level = Math.min(STEPS.length - 1, level + (mid > 150 ? 3 : mid > 75 ? 2 : 1));
    else if (mid < QUICK && level > 0 && ups < 2) { ups++; level--; } // a busy moment, not a slow device
    if (level !== old) this.skip = 3; return level !== old;
  }
}
