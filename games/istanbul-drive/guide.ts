// Istanbul Drive: the way to where the player wants to go, kept up to date while they drive: how far, which turn comes
// next, a new way when they leave the old one. Pure, no view.
import type { Edge } from './map';
import { lanesOf } from './lanes';
import type { Spot } from './places';
import type { Net, Way } from './route';

export type TurnKind = 'left' | 'right' | 'round' | 'ahead' | 'arrive';
export interface Turn { kind: TurnKind; dist: number; /** The street after the turn. */ name: string }

export class Guide {
  to: Spot | null = null; way: Way | null = null; /** Metres and seconds left. */ left = 0; time = 0; turn: Turn | null = null; /** Points of the way still ahead. */ pts: { x: number; z: number }[] = []; /** Counts the ways found, for whoever draws them. */ fresh = 0; private i = 0; private lost = 0; private wait = 0; private at = 0;
  constructor(readonly net: Net) {}
  set(to: Spot | null, x = 0, z = 0, yaw = 0): void { this.to = to; this.way = null; this.turn = null; this.pts = []; this.left = this.time = 0; this.fresh++; if (to) this.find(x, z, yaw); }
  private find(x: number, z: number, yaw: number): void {
    this.lost = 0; const to = this.to!, h = this.net.map.nearest(x, z, 120, (e) => e.net); if (!h) return; const p = this.net.map.along(h.e, h.s), d = Math.sin(yaw) * p.tx + Math.cos(yaw) * p.tz >= 0 ? 1 : -1; this.way = this.net.way(h.e, h.s, lanesOf(h.e, d) ? d : 0, to.e, to.s); this.i = 0; this.at = h.s; this.pts = this.way ? this.net.line(this.way, 5) : []; this.fresh++; this.sum();
  }
  private sum(): void {
    const w = this.way; if (!w) { this.left = 0; this.turn = null; return; } const net = this.net, L = w.legs, last = L.length - 1; let left = 0, turn: Turn | null = null;
    for (let k = this.i; k <= last; k++) {
      const e = net.edge(L[k]), d = net.dir(L[k]), a = k === this.i ? this.at : d > 0 ? 0 : e.len, b = k === last ? w.s1 : d > 0 ? e.len : 0; left += Math.max(0, (b - a) * d); if (turn || k === last) continue;
      const bend = net.bend(L[k], L[k + 1]), node = net.map.nodes[d > 0 ? e.b : e.a], open = node.edges.filter((i) => net.map.edges[i].net).length > 2, o: Edge = net.edge(L[k + 1]); if (Math.abs(bend) > 2.5) turn = { kind: 'round', dist: left, name: o.name }; else if (Math.abs(bend) > 0.5 && open) turn = { kind: bend > 0 ? 'right' : 'left', dist: left, name: o.name };
    }
    this.left = left; this.time = w.time * (left / Math.max(1, w.len)); this.turn = turn ?? { kind: left < 130 ? 'arrive' : 'ahead', dist: left, name: this.to!.name.tr };
  }
  update(dt: number, x: number, z: number, yaw: number): void {
    if (!this.to) return; this.wait -= dt; if (this.wait > 0) return; this.wait = 0.1; const w = this.way; if (!w) { this.lost += 0.1; if (this.lost > 1) this.find(x, z, yaw); return; }
    let best = -1, far = 3.5, s = 0; for (let k = this.i; k < Math.min(w.legs.length, this.i + 4); k++) { const e = this.net.edge(w.legs[k]), h = this.net.map.nearest(x, z, 26, (o) => o === e); if (!h) continue; const d = Math.abs(h.off) - e.w / 2; if (d < far - (k > this.i ? 0.4 : 0)) { far = Math.max(d, -1); best = k; s = h.s; } }
    if (best < 0) { this.lost += 0.1; if (this.lost > 0.9) this.find(x, z, yaw); return; }
    // the wrong way along the way: turning round is up to the net
    const e = this.net.edge(w.legs[best]), p = this.net.map.along(e, s), along = (Math.sin(yaw) * p.tx + Math.cos(yaw) * p.tz) * this.net.dir(w.legs[best]); if (along < -0.5 && this.left > 30) { this.lost += 0.1; if (this.lost > 1.2) { this.find(x, z, yaw); return; } } else this.lost = 0;
    this.i = best; this.at = s; while (this.pts.length > 2) { const a = this.pts[0], b = this.pts[1]; if (Math.hypot(b.x - x, b.z - z) <= Math.hypot(a.x - x, a.z - z) || (b.x - a.x) * (x - a.x) + (b.z - a.z) * (z - a.z) > (b.x - a.x) ** 2 + (b.z - a.z) ** 2) this.pts.shift(); else break; } this.sum();
  }
  /** Which side to signal: the next turn within a hundred metres or so. */
  signal(speed: number): number { const t = this.turn; if (!t || t.dist > 22 + speed * 3.2) return 0; return t.kind === 'right' ? 1 : t.kind === 'left' || t.kind === 'round' ? -1 : 0; }
}
