// Istanbul Drive: keeps the game quick on a slow device. The time between frames is watched; when half of the last ones
// took too long the picture gives something up: pixels, then the sun's shadows, how far one sees and the finer layers of
// every surface (stuff.ts, plain), then more pixels and some of the traffic. The step is kept for the visit.
import type { Reach } from './city';
import { REACH } from './city';

export const STEPS: readonly { scale: number; shadows: boolean; reach: Reach; crowd: number; /** Sides of the cars' mirror drawn a frame. */ mirror: number; /** Surfaces painted the plain way. */ plain: boolean; /** How sharp the road stays far ahead (anisotropy). */ sharp: number; /** Metres to the traffic's full and plain shapes; people change over nearer by. */ cars: [number, number]; /** How coarse the player's car and the shops get, metres (sparse.ts). */ grain: number }[] = [
  { scale: 1, shadows: true, reach: REACH.high, crowd: 1, mirror: 2, plain: false, sharp: 8, cars: [26, 62], grain: 0 },
  { scale: 0.82, shadows: true, reach: REACH.mid, crowd: 0.9, mirror: 1, plain: false, sharp: 8, cars: [26, 62], grain: 0 },
  { scale: 0.68, shadows: true, reach: REACH.low, crowd: 0.75, mirror: 0.5, plain: false, sharp: 4, cars: [18, 48], grain: 0 },
  { scale: 0.55, shadows: false, reach: REACH.low, crowd: 0.6, mirror: 0, plain: true, sharp: 2, cars: [12, 40], grain: 0.02 },
  { scale: 0.45, shadows: false, reach: REACH.least, crowd: 0.45, mirror: 0, plain: true, sharp: 1, cars: [7, 32], grain: 0.03 },
];
/** Slower than this (ms a frame) is too slow; phones that hold every game at 30 a second stay above it. */
const SLOW = 38, QUICK = 18.2;
let level = 0, ups = 0; let fixed = new URLSearchParams(location.search).has('menubackdrop');
export const step = (): number => level;
/** Where this device starts: phones and tablets a step down, a browser without a graphics card behind it (pictures worked out by the processor) at the last. */
export function start(touch: boolean, gl?: WebGLRenderingContext): void { if (level || fixed) return; const ext = gl?.getExtension('WEBGL_debug_renderer_info'), by = gl ? String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)) : ''; level = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(by) ? STEPS.length - 1 : touch ? 1 : 0; }
/** Holds a step whatever the frames say (store art, tests). */
export function hold(l: number): void { level = l; fixed = true; }

export class Pace {
  private last = 0; private skip = 3; private gaps: number[] = []; private sum = 0;
  /** Loading a new place is no reason to give anything up. */
  rest(): void { this.skip = 3; this.gaps = []; this.sum = 0; }
  /** Once per drawn frame; true when the step has changed. */
  frame(now = performance.now()): boolean {
    const gap = now - this.last; this.last = now; if (fixed || document.hidden) return false; if (this.skip > 0) { this.skip--; return false; }
    this.gaps.push(gap); this.sum += gap; const n = this.gaps.length, crawl = n === 2 && Math.min(this.gaps[0], gap) > 400; if (!crawl && (n < 4 || (n < 40 && this.sum < 2400))) return false;
    const mid = this.gaps.sort((a, b) => a - b)[n >> 1]; this.gaps = []; this.sum = 0; const old = level;
    if (mid > SLOW) level = Math.min(STEPS.length - 1, level + (crawl ? 4 : mid > 150 ? 3 : mid > 75 ? 2 : 1)); else if (mid < QUICK && level > 0 && ups < 2) { ups++; level--; }
    if (level !== old) this.skip = 3; return level !== old;
  }
}
