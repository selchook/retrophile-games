// Istanbul Drive: the ground as somebody on foot finds it, and what stands in their way: the street with its kerbs, and the houses of
// taste with their floors, terraces and steps, furniture and doors. Pure data, no view.
import type { Post, Solids, Surface } from './surface';
import { toMap, toVenue, type Venue } from './venues';

/** The measures of the steps before a front (tools/istanbul-drive/venue/rooms.py). */
const RISE = 0.155, TREAD = 0.33, WALL = 5;
export class Floors {
  private near = new Map<number, Venue[]>(); private posts: Post[] = [];
  constructor(readonly surf: Surface, readonly solids: Solids, readonly venues: readonly Venue[]) { for (const v of venues) for (const a of [-7, -3.5, 0, 3.5, 7]) for (const b of [-9, -4.5, 0, 4.5, 8]) { const [x, z] = toMap(v, a, b), k = this.key(x, z), l = this.near.get(k); if (!l) this.near.set(k, [v]); else if (!l.includes(v)) l.push(v); } }
  private key(x: number, z: number): number { return (Math.floor(x / 20) + 1000) * 4096 + Math.floor(z / 20) + 1000; }
  /** The venues that may reach to a point. */
  at(x: number, z: number): readonly Venue[] { return this.near.get(this.key(x, z)) ?? []; }
  /** The venue one stands in (its room) or on (its terrace), if any. */
  inside(x: number, z: number, terrace = false): Venue | null { for (const v of this.at(x, z)) { const [a, b] = toVenue(v, x, z), w = v.plan.w / 2; if (Math.abs(a) < w && b > -v.plan.d - 0.3 && b < (terrace ? v.plan.t : 0)) return v; } return null; }
  /** How high one stands at a point. */
  height(x: number, z: number): number {
    for (const v of this.at(x, z)) {
      const [a, b] = toVenue(v, x, z), p = v.plan, w = p.w / 2; if (Math.abs(a) > w + 0.2 || b < -p.d - 0.3 || b > 6.5) continue; if (b <= 0.02) return v.y; let from = 0, lo = 0, hi = 0;
      if (p.t && p.gap) { if (b < p.t + 0.03) return v.y - 0.01; from = p.t; lo = p.gap[0] - 0.1; hi = p.gap[1] + 0.1; } else if (p.step) { const m = (p.door[0] + p.door[1]) / 2; lo = m - p.step[0]; hi = m + p.step[0]; from = p.step[1]; if (b < from && a > lo && a < hi) return Math.max(this.surf.height(x, z), v.y - 0.012); } else continue;
      if (a < lo || a > hi) continue; const n = Math.floor((b - from) / TREAD); return Math.max(this.surf.height(x, z), v.y - 0.013 - RISE * (n + 1));
    }
    return this.surf.height(x, z);
  }
  readonly ground = (x: number, z: number): number => this.height(x, z);
  /** Pushes a round body out of whatever stands there; true when something did. shut: doors that do not let anybody through (none). */
  push(p: { x: number; z: number }, r: number): boolean {
    let hit = false; const out = (x: number, z: number): void => { p.x += x; p.z += z; hit = true; };
    for (let turn = 0; turn < 2; turn++) {
      let room = false; for (const v of this.at(p.x, p.z)) { const [a, b] = toVenue(v, p.x, p.z), q = v.plan, w = q.w / 2; if (Math.abs(a) > w + 0.7 || b < -q.d - 0.7 || b > (q.t || 2.2) + 0.7) continue; if (Math.abs(a) < w + 0.35 && b > -q.d - 0.3 && b < 0.45) room = true;
        const box = (x0: number, z0: number, x1: number, z1: number): void => { const [a1, b1] = toVenue(v, p.x, p.z), nx = Math.max(x0, Math.min(x1, a1)), nz = Math.max(z0, Math.min(z1, b1)); let dx = a1 - nx, dz = b1 - nz, d = Math.hypot(dx, dz), k = r - d; if (k <= 0) return; if (d < 1e-6) { const s = [a1 - x0, x1 - a1, b1 - z0, z1 - b1], i = s.indexOf(Math.min(...s)); dx = i === 0 ? -1 : i === 1 ? 1 : 0; dz = i === 2 ? -1 : i === 3 ? 1 : 0; k = r + s[i]; d = 1; } const [X, Z] = toMap(v, nx + (dx / d) * (d > 0 && k < r ? r : k), nz + (dz / d) * (d > 0 && k < r ? r : k)); out(X - p.x, Z - p.z); };
        const [d0, d1, dz] = q.door, back = Math.min(-0.22, dz - 0.12); box(-w, back, d0 - 0.02, 0.05); box(d1 + 0.02, back, w, 0.05); for (const s of q.solid) if (s[5] > 0.36) box(s[1], s[2], s[3], s[4]);
        if (q.t && q.gap) { box(-w, q.t - 0.2, q.gap[0], q.t + 0.03); box(q.gap[1], q.t - 0.2, w, q.t + 0.03); box(-w - 0.02, 0, -w + 0.14, q.t); box(w - 0.14, 0, w + 0.02, q.t); }
      }
      for (const w of this.solids.wallsAt(p.x, p.z)) { if (w.h === 1 || (room && w.h > WALL)) continue; const ex = w.bx - w.ax, ez = w.bz - w.az, l = ex * ex + ez * ez, t = Math.max(0, Math.min(1, ((p.x - w.ax) * ex + (p.z - w.az) * ez) / l)), dx = p.x - w.ax - ex * t, dz = p.z - w.az - ez * t, d = Math.hypot(dx, dz), side = dx * w.nx + dz * w.nz; if (d > r + 0.3 || (side < 0 && w.h < WALL)) continue; if (side < 0) { if (d < 0.3) out(w.nx * (r + d), w.nz * (r + d)); } else if (d < r) out((d > 1e-6 ? dx / d : w.nx) * (r - d), (d > 1e-6 ? dz / d : w.nz) * (r - d)); }
      for (const o of this.solids.postsNear(p.x, p.z, r, this.posts)) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz) || 1e-3, k = r + o.r - d; if (k > 0) out((dx / d) * k, (dz / d) * k); }
    }
    return hit;
  }
  /** How far one sees from a to b (0 ... 1) at a height: houses, the walls and tall things of a venue. */
  sight(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
    const v = this.inside(ax, az), n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.12); if (!v) { let k = this.solids.sight(ax, az, bx, bz); for (let i = 1; i <= n && i / n < k; i++) { const t = i / n, x = ax + (bx - ax) * t, z = az + (bz - az) * t, y = ay + (by - ay) * t; for (const o of this.solids.postsNear(x, z, 0.14, this.posts)) if (o.kind === 0 && y > this.surf.height(o.x, o.z) + 0.2) return (i - 1) / n; if (this.inside(x, z)) k = Math.min(k, (i - 1) / n); } return k; }
    const q = v.plan, w = q.w / 2 - 0.12, tall = q.solid.filter((s) => !s[0] && s[5] > 0.9); for (let i = 1; i <= n; i++) { const t = i / n, [a, b] = toVenue(v, ax + (bx - ax) * t, az + (bz - az) * t), y = ay + (by - ay) * t - v.y; if (Math.abs(a) > w || b < -q.d + 0.12 || y > 3.15 || (b > q.door[2] - 0.22 && !(a > q.door[0] + 0.15 && a < q.door[1] - 0.15)) || tall.some((s) => y < s[5] + 0.1 && a > s[1] - 0.1 && a < s[3] + 0.1 && b > s[2] - 0.1 && b < s[4] + 0.1)) return (i - 1) / n; } return 1;
  }
}
