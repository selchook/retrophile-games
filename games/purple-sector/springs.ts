// Purple Sector: a car on its springs, for the eye. Every wheel follows the ground under it (ridges of a
// kerb, tufts, gravel in waves) and the body rides on the four of them a little later, so over rough
// ground the wheels work up and down beside a calmer car. What is bolted to a wheel (the fins over the
// front tyres) goes with the wheel. Thrown up by a hit, the wheels hang down as far as the arms let them.
import { smooth, wrapPi } from './defs';
import type { Car } from './race';
import type { Track } from './track';

const FRONT = 1.72, REAR = -1.62, HALF = 0.79, DROOP = 0.05, STIFF = 560, DAMP = 17;

/** How far above the smooth road the ground is at a place of the lap, in metres. */
export function rough(tr: Track, s: number, d: number): number {
  const over = Math.abs(d) - tr.hw; if (over < -0.2) return 0.0012 * Math.sin(s * 0.9 + d);
  const trap = tr.def.trap, out = smooth(0.1, 0.9, over), high = trap === 'gravel' ? 0.027 : trap === 'grass' ? 0.021 : 0.004, wave = Math.sin(s * 1.9 + Math.sin(d * 1.7) * 2) * 0.5 + Math.sin(s * 3.3 + d * 2.9) * 0.3 + Math.sin(s * 0.8 - d * 1.3) * 0.4 + Math.sin(s * 0.43 + d * 0.5) * 0.75;
  return high * out * wave + (over < 1.15 && tr.read(d > 0 ? tr.kerbL : tr.kerbR, s) > 0.3 ? 0.011 * Math.abs(Math.sin(s * 2.6)) * smooth(-0.2, 0.05, over) * (1 - smooth(0.95, 1.15, over)) : 0);
}

export class Springs {
  /** Each wheel over the road (front left, front right, rear left, rear right). */
  readonly wheel = [0, 0, 0, 0];
  /** The body over the road, its nose and its left side up (radians): the shocks of a hit included. */
  heave = 0; nose = 0; side = 0;
  private h = 0; private hv = 0; private n = 0; private nv = 0; private r = 0; private rv = 0;

  /** `live`: near enough to see it. */
  step(c: Car, tr: Track, dt: number, live: boolean): void {
    const b = c.bob, w = this.wheel; if (!live) { w.fill(b.up); this.h = this.hv = this.n = this.nv = this.r = this.rv = 0; this.heave = b.up; this.nose = b.pitch; this.side = b.roll; return; }
    const e = wrapPi(c.h - tr.heading(c.s)), ce = Math.cos(e), se = Math.sin(e), k = 1 - Math.exp(-48 * dt); let g0 = 0, g1 = 0, g2 = 0;
    for (let i = 0; i < 4; i++) {
      const l = i < 2 ? FRONT : REAR, q = i % 2 ? -HALF : HALF, g = c.mode === 'pit' || c.mode === 'hold' ? 0 : rough(tr, c.s + l * ce - q * se, c.d + l * se + q * ce), hung = b.up + this.h + q * (this.r + b.roll) + l * (this.n + b.pitch) - DROOP;
      w[i] += (Math.max(g, hung) - w[i]) * k; g0 += g / 4; g1 += (i < 2 ? g : -g) / 2; g2 += (i % 2 ? -g : g) / 2;
    }
    const n = Math.max(1, Math.ceil(dt / 0.02)), t = dt / n, nose = g1 / (FRONT - REAR), side = g2 / (2 * HALF);
    for (let i = 0; i < n; i++) { this.hv += ((g0 - this.h) * STIFF - this.hv * DAMP) * t; this.h += this.hv * t; this.nv += ((nose - this.n) * STIFF - this.nv * DAMP) * t; this.n += this.nv * t; this.rv += ((side - this.r) * STIFF - this.rv * DAMP) * t; this.r += this.rv * t; }
    this.heave = this.h + b.up; this.nose = this.n + b.pitch; this.side = this.r + b.roll;
  }
}
