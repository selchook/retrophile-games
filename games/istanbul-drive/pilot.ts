// Istanbul Drive: a plain driver that follows a way: for the tests, the menu's moving picture and the finale recipes.
import type { Car } from './drive';
import type { Net, Way } from './route';

export class Pilot {
  readonly pts: { x: number; z: number; leg: number }[]; private i = 0; private slow: Float32Array; miss = 0; gone = 0; done = false; /** Share of the speed limit it drives at. */ pace = 1;
  constructor(readonly net: Net, readonly way: Way, lane = 0) {
    const P = (this.pts = net.line(way, 3, lane)), n = P.length, v = (this.slow = new Float32Array(n)); // how fast each place can be taken
    for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 3)], b = P[i], c = P[Math.min(n - 1, i + 3)], h = Math.abs(Math.atan2((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x), (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z))), l = (Math.hypot(b.x - a.x, b.z - a.z) + Math.hypot(c.x - b.x, c.z - b.z)) / 2 || 1; v[i] = Math.min(net.edge(b.leg).speed / 3.6, Math.sqrt((3.2 * l) / Math.max(h, 1e-3))); } v[n - 1] = 0;
    for (let i = n - 2; i >= 0; i--) { const l = Math.hypot(P[i + 1].x - P[i].x, P[i + 1].z - P[i].z); v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * 2.6 * l)); }
  }
  start(c: Car): void { const p = this.pts[0], q = this.pts[2] ?? p; c.place(p.x, p.z, Math.atan2(q.x - p.x, q.z - p.z)); }
  /** Sets the pedals and the wheel for the next moment. */
  drive(c: Car, dt: number): void {
    const P = this.pts, x = c.p[0], z = c.p[2]; let best = Infinity; for (let k = this.i; k < Math.min(P.length, this.i + 5); k++) { const d = Math.hypot(P[k].x - x, P[k].z - z); if (d < best) { best = d; this.i = k; } } this.miss = best; this.gone += Math.abs(c.speed) * dt; if (this.i >= P.length - 2 && c.kmh < 4) this.done = true;
    const v = Math.max(0, c.speed), look = 4.5 + v * 0.55; let k = this.i, l = 0; while (k < P.length - 1 && l < look) { l += Math.hypot(P[k + 1].x - P[k].x, P[k + 1].z - P[k].z); k++; } const dx = P[k].x - x, dz = P[k].z - z, al = dx * c.L[0] + dz * c.L[2], af = dx * c.F[0] + dz * c.F[2], d2 = al * al + af * af || 1, s = c.spec, behind = af < 1.5 && l > 3, want = behind ? (al < 0 ? -1 : 1) * s.steer : Math.atan((s.base * 2 * al) / d2), hold = s.mu * (c.wet ? 1 - 0.26 * c.wet : 1), most = Math.min(s.steer, Math.atan((s.base * hold * 9.81 * 1.02) / Math.max(1, v * v)) + s.peakA * 0.95);
    c.pedals.steer = Math.max(-1, Math.min(1, -want / most)); const aim = Math.min(behind ? 3.2 : 99, this.slow[Math.min(P.length - 1, this.i + 1)] * this.pace), e = aim - v; c.pedals.gas = Math.max(0, Math.min(1, e * 0.35 + (aim > 1 ? 0.12 : 0))); c.pedals.brake = e < -0.6 ? Math.min(1, -e * 0.28) : aim < 0.6 ? 0.4 : 0; c.pedals.hand = 0;
  }
}
